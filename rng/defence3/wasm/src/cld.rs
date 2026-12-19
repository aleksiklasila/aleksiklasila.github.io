//! Cloud portals: fixed extra links of the navigation. A team's two portals
//! of a pair join the tiles beside them: a unit that steps up to one comes
//! out beside the other. At most 8 portals a player (4 pairs): one vector.
//!
//! - The links are part of a navigation build (navg.rs links_alloc, k_cld_link:
//!   the build's last stages, on its background lane; a portal built or lost
//!   asks for a build as a wall does): per player with a working pair what it
//!   costs to walk from each of its portals to every exit node (8 x u16 a
//!   node), and from entering any portal to coming out at any other. A map
//!   without a pair: no memory, no work.
//! - The choice (route_to): a unit's way, on foot or by a portal, is made by
//!   its first look at it (mv.rs via_route, on the helpers): a few vector adds
//!   and a walk over the atlas's exits no longer than the portal's way. Its
//!   state is unit.mvReady: 0 not chosen, else -1 - (the links' stamp << 4 |
//!   portal, 8 on foot); by a portal, unit.mvDest is the tile beside it.
//! - The jump: a job of the occupancy stage (mv.rs mv_portals) once the blocks
//!   round the portals are done, beside the stage's others.
use super::*;
use crate::atlas::{Atl, ExitCache};

#[inline(always)]
unsafe fn g<T: Copy>(p: *const T, i: usize) -> T {
    *p.add(i)
}
#[inline(always)]
unsafe fn s<T>(p: *mut T, i: usize, v: T) {
    *p.add(i) = v;
}

pub const OWNERS: usize = 16;
/// The word of the atlas's header with the links' address (0: no working pair).
pub const ATL_LINK: usize = 21;
// The links' head: [0] players with a pair, [1..12) arrays' addresses (atlas, walls, partL, partB, partComp, nodeTile,
// nodePair, nodeBase, nodePart, fields, cost), [12] W, [13] H, [14] the cluster's shift, [15] nodes, [16] the nodes'
// costs (players x nodes x 8 u16).
pub const LH: usize = 32;
// A player's part: [0] its place among the costs + 1 (0: no pair), [1] its stamp, [8..16) the portals' tiles (pair * 2 +
// end; -1), [16..48) their open sides (N, S, W, E), [48..80) the sides' parts, [80..112) the costs in at a, out at b: a
// vector a b, its lanes a.
pub const OW: usize = 128;
const TILE0: usize = 8;
const SIDE0: usize = 16;
const PART0: usize = 48;
const COST0: usize = 80;
pub const LINK_WORDS: usize = LH + OWNERS * OW;
/// No way (the u16 costs saturate at it).
const NONE: u32 = 0xffff;
/// Going through, and how much less than walking a portal's way must cost (tiles in the open).
const JUMP: u32 = 2;
const MARGIN: u32 = 6;
/// What going straight back in at the portal just come out of costs more: only where little else leads on (its other
/// side, behind a wall). Without it a unit put down on a portal's far side could find in and out again shorter than
/// the steps round it, and again.
const BACK: u32 = 64;
/// unit.mvReady of a unit just out at portal b (a stamp no links have: it chooses at its next look).
#[inline(always)]
pub fn came_out(b: i32) -> i32 { -1 - (2 << 4 | (b & 7)) }
/// The portal unit.mvReady says it just came out of (-1 none).
#[inline(always)]
pub fn came(r: i32) -> i32 { if r < 0 && !r >> 4 == 2 { !r & 7 } else { -1 } }
/// BACK in portal b's lane (b < 0: in none).
#[inline(always)]
fn back(b: i32) -> v128 { v128_and(u16x8_eq(u16x8(0, 1, 2, 3, 4, 5, 6, 7), u16x8_splat(b as u16)), u16x8_splat(BACK as u16)) }
/// The portal of a choice on foot.
pub const FOOT: i32 = 8;

#[inline(always)]
unsafe fn hmin(v: v128) -> u32 {
    let v = u16x8_min(v, i16x8_shuffle::<4, 5, 6, 7, 0, 1, 2, 3>(v, v));
    let v = u16x8_min(v, i16x8_shuffle::<2, 3, 0, 1, 4, 5, 6, 7>(v, v));
    let v = u16x8_min(v, i16x8_shuffle::<1, 0, 2, 3, 4, 5, 6, 7>(v, v));
    u16x8_extract_lane::<0>(v) as u32
}

/// A build's links.
pub struct Links {
    h: *const i32,
    a: Atl,
    pl: *const u16,
    pb: *const i32,
    pc: *const i32,
    nt: *const i32,
    np: *const i32,
    nb: *const i32,
    npart: *const i32,
    fields: *const u16,
    cost: *const u8,
    pub w: i32,
    pub hh: i32,
    cs: i32,
    k: usize,
    d: *const v128,
}
impl Links {
    /// From the atlas's word ATL_LINK (not 0).
    pub unsafe fn load(link: i32, xc: *mut ExitCache) -> Option<Links> {
        let h = waddr(link as u32) as *const i32;
        let q = |i: usize| waddr(g(h, i) as u32);
        let mut a = Atl::from(q(1) as *const i32)?;
        a.exit_cache = xc;
        let cost = g(h, 11);
        Some(Links {
            h, a, pl: q(3) as *const u16, pb: q(4) as *const i32, pc: q(5) as *const i32, nt: q(6) as *const i32, np: q(7) as *const i32, nb: q(8) as *const i32,
            npart: q(9) as *const i32, fields: q(10) as *const u16, cost: if cost == 0 { core::ptr::null() } else { waddr(cost as u32) as *const u8 },
            w: g(h, 12), hh: g(h, 13), cs: g(h, 14), k: g(h, 15) as usize, d: q(16) as *const v128,
        })
    }
    /// A tile's part (-1 a wall), its cluster, its place in the cluster.
    #[inline(always)]
    unsafe fn part(&self, t: i32) -> (i32, usize, usize) {
        let l = g(self.pl, t as usize);
        if l == 0xFFFF { return (-1, 0, 0); }
        let (x, y) = (irem(t, self.w), idiv(t, self.w));
        let cf = ((y >> self.cs) * self.a.cw + (x >> self.cs)) as usize;
        let m = self.a.c - 1;
        (g(self.pb, cf) + l as i32, cf, ((y & m) * self.a.c + (x & m)) as usize)
    }
    #[inline(always)]
    pub unsafe fn comp(&self, t: i32) -> i32 {
        if t < 0 || t >= self.w * self.hh { return -1; }
        let p = self.part(t).0;
        if p < 0 { -1 } else { g(self.pc, p as usize) }
    }
    #[inline(always)]
    unsafe fn own(&self, o: i32) -> *const i32 { owner(self.h, o) }
    #[inline(always)]
    fn manh(&self, a: i32, b: i32) -> u32 {
        ((irem(a, self.w) - irem(b, self.w)).abs() + (idiv(a, self.w) - idiv(b, self.w)).abs()) as u32
    }
    /// What walking between tile t and each portal of player part q costs (8 x u16): by the exits of its part, and
    /// straight where a portal's side is in it.
    unsafe fn dist(&self, q: *const i32, t: i32) -> v128 {
        let mut v = u16x8_splat(0xffff);
        let (p, cf, lo) = self.part(t);
        if p < 0 { return v; }
        let cc = (self.a.c * self.a.c) as usize;
        let d = self.d.add((g(q, 0) - 1) as usize * self.k);
        for n in g(self.nb, cf) as usize..g(self.nb, cf + 1) as usize {
            if g(self.npart, n) != p { continue; }
            let f = g(self.fields, n * cc + lo);
            if f != 0xffff { v = u16x8_min(v, u16x8_add_sat(v128_load(d.add(n)), u16x8_splat(f))); }
        }
        // (The portals beside this part: rare; their sides' parts compared as vectors.)
        let ps = i32x4_splat(p);
        for a in 0..8 {
            if !v128_any_true(i32x4_eq(v128_load(q.add(PART0 + a * 4) as *const v128), ps)) { continue; }
            let mut b = NONE;
            for i in a * 4..a * 4 + 4 {
                if g(q, PART0 + i) != p { continue; }
                let st = g(q, SIDE0 + i);
                let l = if st == t { 0 } else { self.a.local_len(self.w, t, st, self.cost) };
                if l < b { b = l; }
            }
            if b < NONE {
                let mut x = [0xffffu16; 8];
                *x.get_unchecked_mut(a) = b as u16;
                v = u16x8_min(v, v128_load(x.as_ptr() as *const v128));
            }
        }
        v
    }
    /// What the way on foot between two tiles costs, up to lim (NONE: no way, or more).
    unsafe fn walk(&self, from: i32, to: i32, lim: u32) -> u32 {
        if from == to { return 0; }
        let dp = self.part(to).0;
        if dp < 0 { return NONE; }
        let cc = (self.a.c * self.a.c) as usize;
        let (mut t, mut acc) = (from, 0u32);
        for _ in 0..16 * (self.w + self.hh) {
            if acc + self.manh(t, to) > lim { return NONE; }
            let (sp, cf, lo) = self.part(t);
            if sp < 0 { return NONE; }
            if sp == dp {
                let l = self.a.local_len(self.w, t, to, self.cost);
                return if l >= NONE { NONE } else { acc + l };
            }
            let n = self.a.exit(sp, dp, cf, lo, cc, self.fields, self.np);
            if n < 0 { return NONE; }
            let j = g(self.np, n as usize);
            if j < 0 { return NONE; }
            acc += g(self.fields, n as usize * cc + lo) as u32;
            t = g(self.nt, j as usize);
            acc += if self.cost.is_null() { 1 } else { g(self.cost, t as usize) as u32 };
        }
        NONE
    }
    /// For each portal what going in there costs to tile `to`, after what dt says it costs to get there.
    #[inline(always)]
    unsafe fn through(&self, q: *const i32, dt: v128, dd: v128) -> v128 {
        let e = q.add(COST0) as *const v128;
        let mut r = u16x8_splat(0xffff);
        macro_rules! col { ($b:literal) => { r = u16x8_min(r, u16x8_add_sat(v128_load(e.add($b)), i16x8_shuffle::<$b, $b, $b, $b, $b, $b, $b, $b>(dd, dd))); }; }
        col!(0); col!(1); col!(2); col!(3); col!(4); col!(5); col!(6); col!(7);
        u16x8_add_sat(r, dt)
    }
    /// The portal to take from tile t to tile dest (FOOT: on foot, or no way at all), just out at portal cm (-1 none).
    unsafe fn choose(&self, q: *const i32, t: i32, dest: i32, cm: i32) -> i32 {
        let (ct, cd) = (self.comp(t), self.comp(dest));
        if ct < 0 || cd < 0 { return FOOT; }
        let (dt, dd) = (self.dist(q, t), self.dist(q, dest));
        let p = u16x8_add_sat(self.through(q, dt, dd), back(cm));
        let best = hmin(p);
        if best >= NONE { return FOOT; }
        let a = (u16x8_bitmask(u16x8_eq(p, u16x8_splat(best as u16))) as u32).trailing_zeros() as i32;
        if ct != cd { return a; }
        // (Walking is at most a walk to any portal and on from there, in the same costs as the portals' way: what came
        // out at one never goes back in. It goes first: four instructions.)
        if hmin(u16x8_add_sat(dt, dd)) < best + MARGIN { return FOOT; }
        // (Walking is at least as far as its two ends are apart from any portal: most choices end here.)
        let gap = v128_andnot(v128_or(u16x8_sub_sat(dt, dd), u16x8_sub_sat(dd, dt)), v128_or(u16x8_eq(dt, u16x8_splat(0xffff)), u16x8_eq(dd, u16x8_splat(0xffff))));
        let far = NONE - hmin(v128_xor(gap, u16x8_splat(0xffff)));
        if far >= best + MARGIN { return a; }
        if self.walk(t, dest, best + MARGIN) >= best + MARGIN { a } else { FOOT }
    }
    /// Portal a's open side of tile t's component nearest to t (-1 none).
    unsafe fn side_near(&self, q: *const i32, a: usize, c: i32, t: i32) -> i32 {
        let (mut best, mut bd) = (-1, u32::MAX);
        for i in a * 4..a * 4 + 4 {
            let p = g(q, PART0 + i);
            if p < 0 || g(self.pc, p as usize) != c { continue; }
            let d = self.manh(g(q, SIDE0 + i), t);
            if d < bd { bd = d; best = g(q, SIDE0 + i); }
        }
        best
    }
    /// For a unit coming out at portal b on its way to tile dest: the side to stand at and its component (-1: none).
    pub unsafe fn out_side(&self, o: i32, b: usize, dest: i32) -> (i32, i32) {
        let q = self.own(o);
        if g(q, 0) == 0 || g(q, TILE0 + b) < 0 { return (-1, -1); }
        let cd = self.comp(dest);
        let dd = self.dist(q, dest);
        let (mut r, mut bd) = ((-1, -1), u32::MAX);
        for i in b * 4..b * 4 + 4 {
            let p = g(q, PART0 + i);
            if p < 0 { continue; }
            let (st, c) = (g(q, SIDE0 + i), g(self.pc, p as usize));
            // (On its destination's ground, else by the next portal.)
            let d = if c == cd { self.manh(st, dest) } else { (1 << 20) + hmin(u16x8_add_sat(self.through(q, self.dist(q, st), dd), back(b as i32))) };
            if d < bd && d != (1 << 20) + NONE { bd = d; r = (st, c); }
        }
        r
    }
}
/// A player's part of the links at h.
#[inline(always)]
unsafe fn owner(h: *const i32, o: i32) -> *const i32 { h.add(LH + (o.max(0) as usize & (OWNERS - 1)) * OW) }
/// The stamp of player o's links (not 0), 0: no working pair. link: the atlas's word.
#[inline(always)]
pub unsafe fn stamp(link: i32, o: i32) -> i32 {
    if link == 0 || o < 0 || o as usize >= OWNERS { return 0; }
    let q = owner(waddr(link as u32) as *const i32, o);
    if g(q, 0) == 0 { 0 } else { g(q, 1) }
}
/// Portal a's tile (-1 none).
#[inline(always)]
pub unsafe fn portal(link: i32, o: i32, a: i32) -> i32 { g(owner(waddr(link as u32) as *const i32, o), TILE0 + (a & 7) as usize) }
/// Whether tile t is on the ground beside portal a (a wall between them: no).
pub unsafe fn beside(link: i32, o: i32, a: i32, t: i32) -> bool {
    let h = waddr(link as u32) as *const i32;
    let (w, cs) = (g(h, 12), g(h, 14));
    let pt = g(owner(h, o), TILE0 + (a & 7) as usize);
    if pt < 0 || t < 0 || t >= w * g(h, 13) { return false; }
    let (x, y) = (irem(t, w), idiv(t, w));
    if (x - irem(pt, w)).abs() > 1 || (y - idiv(pt, w)).abs() > 1 { return false; }
    let l = g(waddr(g(h, 3) as u32) as *const u16, t as usize);
    if l == 0xffff { return true; }
    let (pb, pc) = (waddr(g(h, 4) as u32) as *const i32, waddr(g(h, 5) as u32) as *const i32);
    let c = g(pc, (g(pb, ((y >> cs) * ((w + (1 << cs) - 1) >> cs) + (x >> cs)) as usize) + l as i32) as usize);
    let q = owner(h, o).add(PART0 + (a & 7) as usize * 4);
    (0..4).any(|i| g(q, i) >= 0 && g(pc, g(q, i) as usize) == c)
}
/// Whether player o's portals join components ca and cb of the links' build.
pub unsafe fn joined(link: i32, o: i32, ca: i32, cb: i32) -> bool {
    if stamp(link, o) == 0 || ca < 0 || cb < 0 { return false; }
    let h = waddr(link as u32) as *const i32;
    let (q, pc) = (owner(h, o), waddr(g(h, 5) as u32) as *const i32);
    let has = |a: usize, c: i32| (a * 4..a * 4 + 4).any(|i| g(q, PART0 + i) >= 0 && g(pc, g(q, PART0 + i) as usize) == c);
    for a in 0..8 {
        if !has(a, ca) { continue; }
        for b in 0..8 { if g(q.add(COST0 + b * 4) as *const u16, a) != 0xffff && has(b, cb) { return true; } }
    }
    false
}
/// For JavaScript (flownav.js navReachable): joined.
#[no_mangle]
pub unsafe extern "C" fn cld_joined(link: i32, o: i32, ca: i32, cb: i32) -> i32 { joined(link, o, ca, cb) as i32 }
/// For JavaScript (the path shown, the tests): the portal from tile t to tile dest for player o (-1 on foot); cm: 1 +
/// the portal just come out of, 0 none.
#[no_mangle]
pub unsafe extern "C" fn cld_choice(link: i32, o: i32, t: i32, dest: i32, cm: i32) -> i32 {
    if stamp(link, o) == 0 { return -1; }
    match Links::load(link, core::ptr::null_mut()) {
        Some(l) => { let a = l.choose(l.own(o), t, dest, cm - 1); if a == FOOT { -1 } else { a } }
        None => -1,
    }
}

/// For the tests: what the way from tile t to tile dest costs by player o's portals (high half) and on foot (low half),
/// 0xffff none.
#[no_mangle]
pub unsafe extern "C" fn cld_costs(link: i32, o: i32, t: i32, dest: i32) -> i32 {
    if stamp(link, o) == 0 { return -1; }
    match Links::load(link, core::ptr::null_mut()) {
        Some(l) => {
            let q = l.own(o);
            ((hmin(l.through(q, l.dist(q, t), l.dist(q, dest))) << 16) | l.walk(t, dest, NONE)) as i32
        }
        None => -1,
    }
}

/// The choices a job made last: by block component, destination and player (a crowd stands together and goes one way).
pub const CACHE: usize = 32;
pub type Cache = [[i32; 4]; CACHE];
/// The way of player o's unit at tile t to tile dest: the portal (FOOT on foot) and the tile beside it. Chosen for the
/// unit's 8x8 block's component by its first tile, so a crowd takes one way and the choice is worked out once.
pub unsafe fn route_to(link: i32, xc: *mut ExitCache, cache: *mut [i32; 4], salt: i32, o: i32, t: i32, dest: i32, cm: i32) -> (i32, i32) {
    let l = match Links::load(link, xc) { Some(l) => l, None => return (FOOT, dest) };
    let (w, h) = (l.w, l.hh);
    let mut t = t;
    // (On a wall (a building put down under it): from its first open side.)
    if l.comp(t) < 0 {
        let (x, y) = (irem(t, w), idiv(t, w));
        t = if y > 0 && l.comp(t - w) >= 0 { t - w } else if y + 1 < h && l.comp(t + w) >= 0 { t + w }
            else if x > 0 && l.comp(t - 1) >= 0 { t - 1 } else if x + 1 < w && l.comp(t + 1) >= 0 { t + 1 } else { return (FOOT, dest); };
    }
    let q = l.own(o);
    let (bi, lb) = l.a.block_at(w, irem(t, w), idiv(t, w));
    let (c1, c2) = ((bi << 8 | lb as i32) + 1, (cm + 1) << 8 | (o << 4) | salt);
    let hh = ((c1 as u32).wrapping_mul(0x9E37_79B1) ^ (dest as u32).wrapping_mul(0x85EB_CA77)).wrapping_add(c2 as u32);
    let e = &mut *cache.add(((hh ^ (hh >> 13)) as usize) & (CACHE - 1));
    if e[0] != c1 || e[1] != dest || e[2] != c2 {
        let rep = l.a.block_first(w, h, irem(bi, l.a.bw), idiv(bi, l.a.bw), lb);
        e[0] = c1;
        e[1] = dest;
        e[2] = c2;
        e[3] = l.choose(q, if rep >= 0 { rep } else { t }, dest, cm);
    }
    let a = e[3];
    if a == FOOT { return (FOOT, dest); }
    let sd = l.side_near(q, a as usize, l.comp(t), t);
    if sd < 0 { (FOOT, dest) } else { (a, sd) }
}

/// The working portals (built, both ends there) by player and pair * 2 + end, -1 none: what a build's links are made
/// for. At a portal's event, not every tick. Arrays: [0] the cloud tiles (tile order), [1] st.code, [2] st.brain, [3]
/// st.own, [4] st.uc, [5] by type: 1 + pair * 2 + end (0 no cloud), [6] out. P: [0] tiles, [1] types.
#[no_mangle]
pub unsafe extern "C" fn k_cld_portals(a: u32, _chunk: i32) {
    let k = super::k::K::new(waddr(a) as *const i32);
    let (tl, code, brain, own, uc, cls, out) = (k.p::<i32>(0), k.p::<u8>(1), k.p::<i32>(2), k.p::<i32>(3), k.p::<u8>(4), k.p::<u8>(5), k.p::<i32>(6));
    let nty = k.i(1);
    for i in 0..OWNERS * 8 { s(out, i, -1); }
    for i in 0..k.i(0).max(0) as usize {
        let t = g(tl, i);
        if t < 0 { continue; }
        let tu = t as usize;
        if g(code, tu) != 0x22 || g(uc, tu) != 0 { continue; }
        let (ty, o) = ((g(brain, tu) & 0xffff) - 1, g(own, tu));
        if ty < 0 || ty >= nty || o < 0 || o as usize >= OWNERS { continue; }
        let c = g(cls, ty as usize) as usize;
        if c == 0 || c > 8 { continue; }
        let q = out.add(o as usize * 8 + c - 1);
        if *q < 0 { *q = t; }
    }
    for i in 0..OWNERS * 4 { if g(out, i * 2) < 0 || g(out, i * 2 + 1) < 0 { s(out, i * 2, -1); s(out, i * 2 + 1, -1); } }
}

/// The links' stage (flownav.js, a job a player with a pair, chunk its place): h the links' head.
pub unsafe fn link_job(h: *mut i32, adjs: *const i32, adja: *const i32, adjc: *const i32, chunk: i32, sc: *mut i32, words: usize) {
    if chunk >= g(h, 0) { return; }
    let mut o = 0;
    while o < OWNERS as i32 && g(owner(h, o), 0) != chunk + 1 { o += 1; }
    if o as usize == OWNERS { return; }
    let q = owner(h, o) as *mut i32;
    let l = match Links::load_raw(h) { Some(l) => l, None => return };
    let (w, hh, k) = (l.w, l.hh, l.k);
    let d = l.d.add(chunk as usize * k) as *mut v128;
    let inf = u16x8_splat(0xffff);
    for n in 0..k { v128_store(d.add(n), inf); }
    for a in 0..8 {
        let t = g(q, TILE0 + a);
        for i in 0..4 { s(q, SIDE0 + a * 4 + i, -1); s(q, PART0 + a * 4 + i, -1); }
        if t < 0 { continue; }
        let (x, y) = (irem(t, w), idiv(t, w));
        // (N, S, W, E, written out: a table would be a data segment.)
        let put = |i: usize, ok: bool, st: i32| {
            if !ok { return; }
            let p = l.part(st).0;
            if p >= 0 { s(q, SIDE0 + a * 4 + i, st); s(q, PART0 + a * 4 + i, p); }
        };
        put(0, y > 0, t - w);
        put(1, y + 1 < hh, t + w);
        put(2, x > 0, t - 1);
        put(3, x + 1 < w, t + 1);
    }
    // Every portal's way to every exit node, the eight at once: a queue of nodes whose costs fell (the least costs are
    // the same in any order).
    if k > 0 && words >= k + k / 4 + 16 {
        *sc = 0;
        let queue = sc.add(8);
        let inq = queue.add(k) as *mut u8;
        core::ptr::write_bytes(inq, 0, k);
        let (mut head, mut len) = (0usize, 0usize);
        let cc = (l.a.c * l.a.c) as usize;
        for a in 0..8 { for i in a * 4..a * 4 + 4 {
            let p = g(q, PART0 + i);
            if p < 0 { continue; }
            let (_, cf, lo) = l.part(g(q, SIDE0 + i));
            for n in g(l.nb, cf) as usize..g(l.nb, cf + 1) as usize {
                let f = g(l.fields, n * cc + lo);
                let e = (d.add(n) as *mut u16).add(a);
                if g(l.npart, n) != p || f >= *e { continue; }
                *e = f;
                if g(inq, n) == 0 { s(inq, n, 1); let mut z = head + len; if z >= k { z -= k; } s(queue, z, n as i32); len += 1; }
            }
        } }
        while len > 0 {
            let n = g(queue, head) as usize;
            head += 1;
            if head == k { head = 0; }
            len -= 1;
            s(inq, n, 0);
            let v = v128_load(d.add(n));
            for e in g(adjs, n) as usize..g(adjs, n + 1) as usize {
                let j = g(adja, e) as usize;
                let old = v128_load(d.add(j));
                let nw = u16x8_min(old, u16x8_add_sat(v, u16x8_splat(g(adjc, e) as u16)));
                if !v128_any_true(v128_xor(nw, old)) { continue; }
                v128_store(d.add(j), nw);
                if g(inq, j) == 0 { s(inq, j, 1); let mut z = head + len; if z >= k { z -= k; } s(queue, z, j as i32); len += 1; }
            }
        }
    }
    // Out at c, walked to d, out at its partner; then every chain of them.
    let mut m = [NONE; 64];
    for c in 0..8usize {
        if g(q, TILE0 + c) < 0 { continue; }
        let mut v = inf;
        for i in c * 4..c * 4 + 4 { if g(q, PART0 + i) >= 0 { v = u16x8_min(v, l.dist(q, g(q, SIDE0 + i))); } }
        let mut x = [0u16; 8];
        v128_store(x.as_mut_ptr() as *mut v128, v);
        *x.get_unchecked_mut(c) = BACK as u16;
        for e in 0..8usize { if g(q, TILE0 + e) >= 0 && (*x.get_unchecked(e) as u32) < NONE { *m.get_unchecked_mut(c * 8 + (e ^ 1)) = *x.get_unchecked(e) as u32 + JUMP; } }
        *m.get_unchecked_mut(c * 8 + c) = 0;
    }
    for v in 0..8usize { for c in 0..8usize { for e in 0..8usize {
        let x = *m.get_unchecked(c * 8 + v) + *m.get_unchecked(v * 8 + e);
        if x < *m.get_unchecked(c * 8 + e) { *m.get_unchecked_mut(c * 8 + e) = x; }
    } } }
    let ec = q.add(COST0) as *mut u16;
    let mut z = 0x811C_9DC5u32;
    for b in 0..8usize { for a in 0..8usize {
        let v = if g(q, TILE0 + a) < 0 || g(q, TILE0 + b) < 0 { NONE } else { (*m.get_unchecked((a ^ 1) * 8 + b) + JUMP).min(NONE) };
        s(ec, b * 8 + a, v as u16);
        z = (z ^ v).wrapping_mul(0x0100_0193);
    } }
    for i in TILE0..SIDE0 + 32 { z = (z ^ g(q, i) as u32).wrapping_mul(0x0100_0193); }
    // (The stamp: 26 bits, not 0: units choose again when it is another.)
    s(q, 1, (((z ^ (z >> 15)) & 0x3ff_ffff) | 1) as i32);
}
impl Links {
    unsafe fn load_raw(h: *const i32) -> Option<Links> {
        #[cfg(target_arch = "wasm64")]
        { Links::load((h as usize >> 2) as i32, core::ptr::null_mut()) }
        #[cfg(not(target_arch = "wasm64"))]
        { Links::load(h as usize as i32, core::ptr::null_mut()) }
    }
}
/// The occupancy blocks the portals' job waits for and takes its walkers from: out [0] how many, then the blocks
/// (ascending). Arrays: [0], [1] the ground's and the builders' portals (k_cld_portals' form; null none), [2] out, [3] a
/// byte a block (scratch). P: [0] W, [1] tiles a block, [2] blocks across, [3] down.
#[no_mangle]
pub unsafe extern "C" fn k_cld_blocks(a: u32, _chunk: i32) {
    let k = super::k::K::new(waddr(a) as *const i32);
    let (out, mark) = (k.p::<i32>(2), k.p::<u8>(3));
    let (w, bt, bw, bh) = (k.i(0), k.i(1), k.i(2), k.i(3));
    core::ptr::write_bytes(mark, 0, (bw * bh).max(0) as usize);
    for p in 0..2 {
        let r = k.p::<i32>(p);
        if r.is_null() { continue; }
        for i in 0..OWNERS * 8 {
            let t = g(r, i);
            if t < 0 { continue; }
            // (A jump's reach: the units beside it and their free places, 7 tiles; those blocks' neighbours write there.)
            let (x, y) = (irem(t, w), idiv(t, w));
            for by in (idiv((y - 7).max(0), bt) - 1).max(0)..=(idiv(y + 7, bt) + 1).min(bh - 1) {
                for bx in (idiv((x - 7).max(0), bt) - 1).max(0)..=(idiv(x + 7, bt) + 1).min(bw - 1) { s(mark, (by * bw + bx) as usize, 1); }
            }
        }
    }
    let mut n = 0usize;
    for j in 0..(bw * bh).max(0) as usize { if g(mark, j) != 0 { n += 1; s(out, n, j as i32); } }
    s(out, 0, n as i32);
}
