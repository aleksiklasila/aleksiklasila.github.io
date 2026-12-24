//! The computer's teams (src/ai/ai.js): one chain on the helpers' own lane
//! (SIM_LANE_AI, the last in line) once a second, for all of them at once.
//! What it reads is there already: the acquisition tier's snapshot of the
//! units (acq.*, taken a moment before), the tiles' structure words, the area
//! graph and the cover. The tick posts it and takes the finished orders, a few
//! a tick; nothing of it runs there.
//!
//!   k_ai_tiles   per tile its structure's type and owner, packed (between
//!                two ticks: the live tables are read here only)
//!   k_ai_census  per job of slots: units and strength by region and player,
//!                the AIs' units by type, and their fighters listed
//!   k_ai_region  a row of regions: the jobs' sums, its tiles' structures
//!   k_ai_think   an AI: its state and the snapshot -> its new state, its
//!                orders, its units of each order (by id)
//!
//! Integers only, sums and sorted lists: the same on every peer whatever its
//! slots' order, its helpers or its chunks.
//!
//! Arrays (all kernels the same list, ai.js _AI_W):
//!  0 acq.x f32 px   1 acq.y   2 acq.own i8   3 acq.flags u8 (1 dead 2 absent)
//!  4 acq.cmd u8   5 acq.id i32   6 acq.upt i16   7 ?sl.sfree u8
//!  8 st.code u8   9 st.own i32   10 st.uc u8   11 st.brain u32
//! 12 ai.tt u8 (type + 1, 0 nothing, 255 an energy mine, 250 a star's)   13 ai.to u8 (255 none; owner | 64 a site)
//! 14 ai.uty u8 per unit type (0 none 1 worker 2 fighter 3 king, 4 builder 5 healer
//!    6 collector)   15 ai.utv i32 its strength
//! 16 ai.part i32 [job][region][player][RF]   17 ai.reg i32 [region][player][RF]
//! 18 ai.rst i32 [region][player][2] (structures, a tile)
//! 19 ai.lid i32 the AIs' fighters' and those workers' ids per job from its first slot   20 ai.lrg i32 (ai << 24 |
//!    idle << 23 | 0 a fighter, 1 builder, 2 healer, 3 collector << 16 | region)
//! 21 ai.lcn i32 [job][LC]: 0 listed, 1.. per AI, from 16 [ai][64] its units by type, then those without an order
//! 22 vis.nbOff 23 vis.nb 24 vis.cellOff 25 vis.cells 26 vis.areaGrid 27 cell.type u8 28 acq.cover u8 [player][area]
//! 29 ai.ord i32 [ai][A + 1]: count, its areas nearest first   30 ai.ods i32 [ai][A] their steps by area
//! 31 ai.in i32 [ai][112]   32 ai.st i32 [ai][64]   33 ai.out i32 [ai][OUT]
//! 34 ai.ids i32 [slots]   35 ai.tmp i32 [slots]
//! 36 ai.rc f32 [stat][16] R per level   37 ai.rw i32 [stat][4]: class, gain, unit type or -1, top level
//! 38 ai.rl u8 [ai][stat]   39 ai.wk i32 [ai][...]   40 ai.kt i32: structure types + 1 by use
//! P: 0 slots 1 per job 2 players 3 map w 4 map h 5 region size 6 regions w 7 regions h 8 census jobs
//!  9 tile px 10 AIs 11 areas 12 tiles a job 13 CMD_IDLE 14 floor 15 slabs 16 most pop 17 stats 18 arena
//!  19 20 21 the zone (x, y, r tiles; r < 0 none) 22 most structures 23 work words an AI 24 stats' top
//!  25 1 a building goes only beside a finished one (things_utils.js buildModeAllows)
//!
//! A module of its own (node wasm/build.cjs --ai -> src/ai/ai_wasm.js), over the simulation's memory: a match
//! without the computer's teams never loads it, and the base game's kernels are not built again for a change here.
#![no_std]
#![allow(clippy::missing_safety_doc)]
use core::arch::wasm32::*;

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }

/// A call's arrays and numbers (the simulation's argument block, ../src/k.rs K).
struct K { w: *const i32, f: *const f64 }
impl K {
    #[inline(always)]
    unsafe fn new(a: *const i32) -> K { K { w: a.add(512), f: (a as usize + 4096) as *const f64 } }
    #[inline(always)]
    unsafe fn p<T>(&self, i: usize) -> *mut T { *self.w.add(i) as u32 as usize as *mut T }
    #[inline(always)]
    unsafe fn i(&self, i: usize) -> i32 { *self.f.add(i) as i32 }
}

const RF: usize = 4; // fighters, strength, their x and y (tiles) summed
const LC: usize = 16 + 8 * 64;
const S: usize = 96;
const IN: usize = 128;
const OUT: usize = 8192;
const OUT_LIST: usize = 640; // tiles, from this word
const MAX_ORDERS: i32 = 89;

#[inline(always)]
unsafe fn g<T: Copy>(p: *const T, i: usize) -> T { *p.add(i) }
#[inline(always)]
unsafe fn s<T>(p: *mut T, i: usize, v: T) { *p.add(i) = v; }
#[inline(always)]
fn div(a: i32, b: i32) -> i32 { if b <= 0 { 0 } else { a.wrapping_div(b) } }
#[inline(always)]
fn div64(a: i64, b: i32) -> i32 { if b <= 0 { 0 } else { a.wrapping_div(b as i64) as i32 } }

#[no_mangle]
pub unsafe extern "C" fn k_ai_tiles(a: u32, chunk: i32) {
    let k = K::new(a as usize as *const i32);
    let (code, own, uc, brain, tt, to) = (k.p::<u8>(8), k.p::<i32>(9), k.p::<u8>(10), k.p::<u32>(11), k.p::<u8>(12), k.p::<u8>(13));
    let n = (k.i(3) * k.i(4)) as usize;
    let per = k.i(12) as usize;
    let mut t = chunk as usize * per;
    let e = (t + per).min(n);
    let z = u8x16_splat(0);
    while t < e {
        // (Sixteen free tiles at once: most of a map.)
        if t + 16 <= e {
            let c = v128_load(code.add(t) as *const v128);
            if !v128_any_true(c) {
                v128_store(tt.add(t) as *mut v128, z);
                v128_store(to.add(t) as *mut v128, u8x16_splat(255));
                t += 16;
                continue;
            }
        }
        let m = (t + 16).min(e);
        while t < m {
            let c = g(code, t);
            if c == 0 { s(tt, t, 0); s(to, t, 255); }
            else if c >= 0x66 { s(tt, t, if c == 0x66 { 255 } else { 250 }); s(to, t, 255); }
            else {
                let ty = g(brain, t) & 0xffff;
                let o = g(own, t);
                s(tt, t, if ty == 0 || ty > 254 { 254 } else { ty as u8 });
                s(to, t, if o < 0 || o > 60 { 254 } else { o as u8 | if g(uc, t) != 0 { 64 } else { 0 } });
            }
            t += 1;
        }
    }
}

#[no_mangle]
pub unsafe extern "C" fn k_ai_census(a: u32, chunk: i32) {
    let k = K::new(a as usize as *const i32);
    let (x, y, own, fl, cmd, id, upt, sfree) = (k.p::<f32>(0), k.p::<f32>(1), k.p::<u8>(2), k.p::<u8>(3), k.p::<u8>(4), k.p::<i32>(5), k.p::<i16>(6), k.p::<u8>(7));
    let (uty, utv, inp) = (k.p::<u8>(14), k.p::<i32>(15), k.p::<i32>(31));
    let (n, per, np, rs, rw, rh, nai) = (k.i(0) as usize, k.i(1) as usize, k.i(2) as usize, k.i(5), k.i(6), k.i(7), k.i(10) as usize);
    let (tile, idle, slabs) = (k.i(9), k.i(13) as u8, k.i(15).max(0) as usize);
    let s0 = chunk as usize * per;
    let s1 = (s0 + per).min(n);
    let part = k.p::<i32>(16).add(chunk as usize * (rw * rh) as usize * np * RF);
    let cn = k.p::<i32>(21).add(chunk as usize * LC);
    core::ptr::write_bytes(part, 0, (rw * rh) as usize * np * RF);
    core::ptr::write_bytes(cn, 0, LC);
    let (lid, lrg) = (k.p::<i32>(19), k.p::<i32>(20));
    // (An owner's AI, + 1.)
    let mut ai_of = [0u8; 64];
    for i in 0..nai { let p = g(inp, i * IN) as usize; if p < 64 { *ai_of.as_mut_ptr().add(p) = i as u8 + 1; } }
    let aof = ai_of.as_ptr();
    let inv = f32x4_splat(1.0 / (rs * tile) as f32);
    let (wm, hm, rwv) = (i32x4_splat(rw - 1), i32x4_splat(rh - 1), i32x4_splat(rw));
    let ti = 1.0 / tile as f32;
    let mut m = s0;
    let mut q = s0;
    let three = u8x16_splat(3);
    while q < s1 {
        if (q & 63) == 0 && !sfree.is_null() && (q >> 6) < slabs && g(sfree, q >> 6) >= 64 { q += 64; continue; }
        // (Sixteen slots: the live ones' bits.)
        let mut bits = if q + 16 <= s1 {
            let f = v128_load(fl.add(q) as *const v128);
            u8x16_bitmask(u8x16_eq(v128_and(f, three), u8x16_splat(0))) as u32
        } else {
            let mut b = 0u32;
            for i in 0..s1 - q { if g(fl, q + i) & 3 == 0 { b |= 1 << i; } }
            b
        };
        let mut i = 0usize;
        while bits != 0 {
            let four = bits & 15;
            if four != 0 && q + i + 4 <= n {
                let fx = i32x4_trunc_sat_f32x4(f32x4_mul(v128_load(x.add(q + i) as *const v128), inv));
                let fy = i32x4_trunc_sat_f32x4(f32x4_mul(v128_load(y.add(q + i) as *const v128), inv));
                let z = i32x4_splat(0);
                let r4 = i32x4_add(i32x4_mul(i32x4_max(z, i32x4_min(fy, hm)), rwv), i32x4_max(z, i32x4_min(fx, wm)));
                let mut r = [0i32; 4];
                v128_store(r.as_mut_ptr() as *mut v128, r4);
                let mut b = four;
                while b != 0 {
                    let j = b.trailing_zeros() as usize;
                    b &= b - 1;
                    let u = q + i + j;
                    let o = g(own, u) as usize;
                    if o >= np { continue; }
                    let ty = (g(upt, u) as usize) & 31;
                    let kind = g(uty, ty);
                    let ai = g(aof, o & 63) as usize;
                    if ai != 0 { let c = cn.add(16 + (ai - 1) * 64 + ty); *c += 1; if g(cmd, u) == idle { *c.add(32) += 1; } }
                    let rg = g(r.as_ptr(), j);
                    let w = part.add((rg as usize * np + o) * RF);
                    if kind != 2 {
                        *w.add(1) += 1;
                        if ai != 0 && kind >= 4 {
                            s(lid, m, g(id, u));
                            s(lrg, m, ((ai as i32 - 1) << 24) | (if g(cmd, u) == idle { 1 << 23 } else { 0 }) | (kind as i32 - 3) << 16 | rg);
                            m += 1;
                            *cn.add(ai) += 1;
                        }
                        continue;
                    }
                    *w += 1;
                    *w.add(1) += g(utv, ty);
                    *w.add(2) += (g(x, u) * ti) as i32;
                    *w.add(3) += (g(y, u) * ti) as i32;
                    if ai != 0 {
                        s(lid, m, g(id, u));
                        s(lrg, m, ((ai as i32 - 1) << 24) | (if g(cmd, u) == idle { 1 << 23 } else { 0 }) | rg);
                        m += 1;
                        *cn.add(ai) += 1;
                    }
                }
            }
            bits >>= 4;
            i += 4;
        }
        q += 16;
    }
    s(cn, 0, (m - s0) as i32);
}

#[no_mangle]
pub unsafe extern "C" fn k_ai_region(a: u32, chunk: i32) {
    let k = K::new(a as usize as *const i32);
    let (np, w, h, rs, rw, rh, jobs) = (k.i(2) as usize, k.i(3), k.i(4), k.i(5), k.i(6), k.i(7), k.i(8) as usize);
    let (tt, to) = (k.p::<u8>(12), k.p::<u8>(13));
    let rn = (rw * rh) as usize * np * RF;
    let row = rw as usize * np * RF;
    let at = chunk as usize * row;
    let (part, reg) = (k.p::<i32>(16).add(at), k.p::<i32>(17).add(at));
    core::ptr::write_bytes(reg, 0, row);
    for j in 0..jobs {
        let p = part.add(j * rn);
        let mut i = 0;
        while i < row {
            v128_store(reg.add(i) as *mut v128, i32x4_add(v128_load(reg.add(i) as *const v128), v128_load(p.add(i) as *const v128)));
            i += 4;
        }
    }
    let rst = k.p::<i32>(18).add(chunk as usize * rw as usize * np * 2);
    core::ptr::write_bytes(rst, 0, rw as usize * np * 2);
    let none = u8x16_splat(0);
    let y1 = ((chunk + 1) * rs).min(h);
    let mut y = chunk * rs;
    while y < y1 {
        let mut x = 0i32;
        while x < w {
            let t = (y * w + x) as usize;
            if x + 16 <= w && !v128_any_true(v128_xor(v128_load(tt.add(t) as *const v128), none)) { x += 16; continue; }
            let xe = (x + 16).min(w);
            while x < xe {
                let t = (y * w + x) as usize;
                let o = (g(to, t) & 63) as usize;
                if g(tt, t) != 0 && g(to, t) < 128 && o < np {
                    let c = rst.add(((div(x, rs).min(rw - 1)) as usize * np + o) * 2);
                    *c += 1;
                    *c.add(1) = t as i32;
                }
                x += 1;
            }
        }
        y += 1;
    }
}

// ---- an AI's second ----
// Its input words (ai.in): 0 its player, 1 pop, 2 pop cap, 3 R, 4 1 energy not in debt, 5 its king's home tile, 6 the
// areas' order to be made, 7 the structures it has, 8 its energy (thousands), 16.. each player's home tile (-1 gone), 39 1 grows and never
// attacks (tests), 40.. how it plays (ai.js AI_WAY).
// Its state (ai.st): 0 its chance's seed, 1 seconds, 2 attacks begun, 3 the army's aim (region, -1 none), 4 since when,
// 5..7 its fighters' unit types, 8 the ring's next place, 9..16 the ring: tiles (+ 1) that would not build, 17 the
// region it defends (-1 none), 18 since when, 19 the foe it goes for, 22 1 on its way back, 23 its fighters'
// boost steps, 24 since when, 25 1 late, 26 the region where its people gather, 27 when
// it last opened a portal, 32..55 where workers were sent (workers), 56..63 its portals' tiles (+ 1), 28, 29 its turrets'
// types (+ 1), 30 its share of space; 64..95 where its groups were sent (army): defence 3, attacks 2, raids 4, [region + 1,
// since] each.
struct Ai {
    k: K, i: usize, me: usize, np: usize, w: i32, rs: i32, rw: i32, rh: i32,
    inp: *const i32, st: *mut i32, out: *mut i32, no: i32, nl: usize,
    reg: *const i32, rst: *const i32,
}
impl Ai {
    // The most people it may be now: its share of the match's most (ai.in 106), and so many more a minute (120, 121).
    #[inline(always)]
    unsafe fn most(&self) -> i32 {
        let (w, sec) = (self.inp.add(40), g(self.st, 1) as i64);
        let all = div(self.k.i(16), 100) * g(w, 66);
        if g(w, 80) <= 0 { return all; }
        all.min((24 + g(w, 80) as i64 * sec / 60 + g(w, 81) as i64 * sec * sec / 14400).min(1 << 30) as i32)
    }
    // Whether somebody it goes for first stands there (ai.in 32, a bit a player; 0 nobody in particular).
    #[inline(always)]
    unsafe fn liked(&self, r: usize) -> bool {
        let m = g(self.inp, 32);
        if m == 0 { return false; }
        for p in 0..self.np.min(31) { if m & (1 << p) != 0 && (g(self.rst, (r * self.np + p) * 2) > 0 || g(self.reg, (r * self.np + p) * RF) > 0) { return true; } }
        false
    }
    #[inline(always)]
    unsafe fn order(&mut self, op: i32, a: i32, b: i32, c: i32, d: i32) {
        if self.no >= MAX_ORDERS { return; }
        let o = self.out.add(S + 1 + self.no as usize * 5 - 1);
        s(o, 1, op); s(o, 2, a); s(o, 3, b); s(o, 4, c); s(o, 5, d);
        self.no += 1;
    }
    // The enemies' [fighters, strength] and structures in a region.
    #[inline(always)]
    unsafe fn foe(&self, r: usize) -> (i32, i32, i32) {
        let (mut n, mut v, mut b) = (0, 0, 0);
        for p in 0..self.np {
            if p == self.me || g(self.inp, 16 + (p & 15)) < 0 { continue; }
            let q = self.reg.add((r * self.np + p) * RF);
            n += *q; v += *q.add(1);
            b += g(self.rst, (r * self.np + p) * 2);
        }
        (n, v, b)
    }
    #[inline(always)]
    unsafe fn own(&self, r: usize) -> (i32, i32, i32) {
        let q = self.reg.add((r * self.np + self.me) * RF);
        (*q, *q.add(1), g(self.rst, (r * self.np + self.me) * 2))
    }
    #[inline(always)]
    fn rdist(&self, a: i32, b: i32) -> i32 {
        let (ax, ay, bx, by) = (a % self.rw.max(1), div(a, self.rw), b % self.rw.max(1), div(b, self.rw));
        (ax - bx).abs().max((ay - by).abs())
    }
    #[inline(always)]
    fn region_of(&self, t: i32) -> i32 {
        let (x, y) = (t % self.w.max(1), div(t, self.w));
        div(y, self.rs).min(self.rh - 1) * self.rw + div(x, self.rs).min(self.rw - 1)
    }
    // A tile to aim at in a region: a player's fighters' middle there, else a building of theirs, else its middle.
    unsafe fn aim(&self, r: usize) -> i32 {
        let (mut n, mut x, mut y, mut t) = (0, 0, 0, -1);
        for p in 0..self.np {
            if p == self.me || g(self.inp, 16 + (p & 15)) < 0 { continue; }
            let q = self.reg.add((r * self.np + p) * RF);
            n += *q; x += *q.add(2); y += *q.add(3);
            let b = self.rst.add((r * self.np + p) * 2);
            if *b > 0 { t = *b.add(1); }
        }
        if n > 0 { return div(y, n) * self.w + div(x, n); }
        if t >= 0 { return t; }
        let rr = r as i32;
        (div(rr, self.rw) * self.rs + self.rs / 2) * self.w + (rr % self.rw.max(1)) * self.rs + self.rs / 2
    }
}

/// The areas around an AI's home, nearest first, by steps over the floor (once a match).
unsafe fn areas_order(k: &K, i: usize, home: i32) {
    let na = k.i(11) as usize;
    let (co, cl, ag, ct, w, h) = (k.p::<i32>(24), k.p::<i32>(25), k.p::<i32>(26), k.p::<u8>(27), k.i(3), k.i(4));
    let ord = k.p::<i32>(29).add(i * (na + 1));
    let ods = k.p::<i32>(30).add(i * na);
    let floor = k.i(14) as u8;
    for a in 0..na { s(ods, a, -1); }
    s(ord, 0, 0);
    let from = if home >= 0 { g(ag, home as usize) } else { -1 };
    if from < 0 || from as usize >= na { return; }
    let q8 = ord.add(1);
    s(q8, 0, from); s(ods, from as usize, 0);
    let (mut head, mut tail) = (0usize, 1usize);
    while head < tail {
        let a = g(q8, head) as usize;
        head += 1;
        // (By its tiles' eight neighbours: some ways go corner to corner, where the areas' own graph has no edge.)
        for e in g(co, a)..g(co, a + 1) {
            let t = g(cl, e as usize);
            let (tx, ty) = (t % w.max(1), div(t, w));
            for y in (ty - 1).max(0)..(ty + 2).min(h) { for q in (tx - 1).max(0)..(tx + 2).min(w) {
                let v = (y * w + q) as usize;
                let b = g(ag, v);
                if b < 0 || b as usize >= na || g(ct, v) != floor || g(ods, b as usize) >= 0 { continue; }
                s(ods, b as usize, g(ods, a) + 1);
                s(q8, tail, b); tail += 1;
            } }
        }
    }
    s(ord, 0, tail as i32);
}

/// Ids ascending (11 bits a pass, only the passes their largest needs).
unsafe fn sort_ids(a: *mut i32, tmp: *mut i32, n: usize) {
    if n < 2 { return; }
    let mut most = 0u32;
    for i in 0..n { most |= g(a, i) as u32; }
    let (mut from, mut to, mut sh) = (a, tmp, 0u32);
    let mut cnt = [0u32; 2048];
    let c = cnt.as_mut_ptr();
    while sh < 32 && (most >> sh) != 0 {
        for i in 0..2048 { s(c, i, 0); }
        for i in 0..n { *c.add(((g(from, i) as u32 >> sh) & 2047) as usize) += 1; }
        let mut t = 0u32;
        for i in 0..2048 { let v = g(c, i); s(c, i, t); t += v; }
        for i in 0..n { let v = g(from, i); let b = c.add(((v as u32 >> sh) & 2047) as usize); s(to, *b as usize, v); *b += 1; }
        core::mem::swap(&mut from, &mut to);
        sh += 11;
    }
    if from != a { core::ptr::copy_nonoverlapping(from, a, n); }
}

#[no_mangle]
pub unsafe extern "C" fn k_ai_think(a: u32, chunk: i32) {
    let k = K::new(a as usize as *const i32);
    let i = chunk as usize;
    let inp = k.p::<i32>(31).add(i * IN) as *const i32;
    let (st0, out) = (k.p::<i32>(32).add(i * S), k.p::<i32>(33).add(i * OUT));
    core::ptr::copy_nonoverlapping(st0 as *const i32, out, S);
    s(out, S, 0);
    let me = g(inp, 0);
    if me < 0 { return; }
    let mut x = Ai { i, me: me as usize, np: k.i(2) as usize, w: k.i(3), rs: k.i(5), rw: k.i(6), rh: k.i(7), inp, st: out, out, no: 0, nl: OUT_LIST,
        reg: k.p::<i32>(17), rst: k.p::<i32>(18), k };
    if g(inp, 6) != 0 { areas_order(&x.k, i, g(inp, 5)); }
    *x.st.add(1) += 1;
    // (Its fighters' region marks: [1] all of this order, [2] those without an order; two orders at most.)
    let rn = (x.rw * x.rh) as usize;
    let mark = x.k.p::<i32>(39).add(i * x.k.i(23) as usize);
    for r in 0..rn { s(mark, r, 0); }
    let mut sends = [(-1i32, 0i32); 3];
    // (It thinks every so many seconds: ai.in 105. Between them nothing at all.)
    let every = g(inp, 40 + 65).max(1);
    if x.k.i(18) != 1 && (g(x.st, 1) + me) % every != 0 { return; }
    let aims = if x.k.i(18) == 1 { arena(&mut x, mark, rn) } else {
        let wk = mark.add(rn * WM);
        let mut units = [0i32; 64];
        let u = units.as_mut_ptr();
        let cn = x.k.p::<i32>(21);
        for j in 0..x.k.i(8) as usize { for t in 0..64 { *u.add(t) += g(cn, j * LC + 16 + i * 64 + t); } }
        for r in rn..rn * WM { s(mark, r, 0); }
        scan(&mut x, rn);
        base(&mut x, wk, u, mark.add(rn), rn);
        workers(&mut x, mark.add(rn), rn, &mut sends);
        research(&mut x, u);
        army(&mut x, mark, rn, u)
    };
    // Each order's units: those marked, by id.
    let cn = x.k.p::<i32>(21);
    let (lid, lrg, per, jobs) = (x.k.p::<i32>(19), x.k.p::<i32>(20), x.k.i(1) as usize, x.k.i(8) as usize);
    let mut at = 0usize;
    for j in 0..jobs { for e in 0..i { at += g(cn, j * LC + 1 + e) as usize; } }
    for (o, &Aim { tile, op, most }) in aims.iter().enumerate() {
        if tile < 0 { continue; }
        let ids = x.k.p::<i32>(34).add(at);
        let (all, idle) = (1 << (2 * o), 2 << (2 * o));
        let mut n = 0usize;
        for j in 0..jobs {
            let b = j * per;
            for e in 0..g(cn, j * LC) as usize {
                let v = g(lrg, b + e);
                if (v >> 24) as usize != i || (v >> 16) & 7 != 0 { continue; }
                let m = g(mark, (v & 0xffff) as usize);
                if (m & all) != 0 || ((m & idle) != 0 && (v & (1 << 23)) != 0) { s(ids, n, g(lid, b + e)); n += 1; }
            }
        }
        if n == 0 { continue; }
        sort_ids(ids, x.k.p::<i32>(35).add(at), n);
        // (A raid: some of them.)
        if most > 0 { n = n.min(most as usize); }
        // (A large army in parts, a tick each: no tick takes on all of it.)
        let part = 4096.max(n / 24 + 1);
        let mut e = 0;
        while e < n { let m = part.min(n - e); x.order(op, tile, (at + e) as i32, m as i32, 0); e += m; }
        at += n;
    }
    // The idle workers sent on (workers): of those in the marked regions as many as are missing, the first by id.
    for c in 0..3usize {
        let (tile, most) = sends[c];
        if tile < 0 || most <= 0 { continue; }
        let (ids, wm) = (x.k.p::<i32>(34).add(at), mark.add(rn * (WM - 1)));
        let mut n = 0usize;
        for j in 0..jobs {
            let b = j * per;
            for e in 0..g(cn, j * LC) as usize {
                let v = g(lrg, b + e);
                if v >> 16 == ((i as i32) << 8 | 1 << 7 | (c as i32 + 1)) && g(wm, (v & 0xffff) as usize) & (1 << c) != 0 { s(ids, n, g(lid, b + e)); n += 1; }
            }
        }
        if n == 0 { continue; }
        sort_ids(ids, x.k.p::<i32>(35).add(at), n);
        x.order(5, tile, at as i32, (n as i32).min(most), 0);
        at += n;
    }
    // (Too many workers for the room there is, once it is full: some of the idle ones go, and fighters take their place.)
    let c = g(x.st, 31);
    if c > 0 && x.k.i(18) != 1 {
        let (kind, most) = (c >> 16, c & 0xffff);
        let ids = x.k.p::<i32>(34).add(at);
        let mut n = 0usize;
        for j in 0..jobs { let b = j * per; for e in 0..g(cn, j * LC) as usize { if g(lrg, b + e) >> 16 == ((i as i32) << 8 | 1 << 7 | kind) { s(ids, n, g(lid, b + e)); n += 1; } } }
        if n > 0 { sort_ids(ids, x.k.p::<i32>(35).add(at), n); x.order(7, 0, at as i32, (n as i32).min(most), 0); }
    }
    s(out, S, x.no);
}

// ---- idle workers go where work is ----
// A worker looks for work about two areas around it, no farther: whoever finds none there waits for good. So for each
// kind of worker, what there is for them to do by region beside who is there; the place that misses the most of them
// gets the nearest that have nothing to do. By region, from w on: [3] the work, [3] who is there, [3] of those idle, [1]
// the regions they are taken from (a bit a kind).
const WM: usize = 11; // (an AI's words by region: the army's marks, then those ten)
unsafe fn workers(x: &mut Ai, w: *mut i32, rn: usize, sends: &mut [(i32, i32); 3]) {
    let (cn, lrg, per, jobs) = (x.k.p::<i32>(21), x.k.p::<i32>(20), x.k.i(1) as usize, x.k.i(8) as usize);
    for j in 0..jobs { for e in 0..g(cn, j * LC) as usize {
        let v = g(lrg, j * per + e);
        let c = ((v >> 16) & 7) as usize;
        if (v >> 24) as usize != x.i || c == 0 || c > 3 { continue; }
        let r = (v & 0xffff) as usize;
        *w.add(rn * (2 + c) + r) += 1;
        if v & (1 << 23) != 0 { *w.add(rn * (5 + c) + r) += 1; }
    } }
    let sec = g(x.st, 1);
    if g(x.inp, 40 + 62) == 0 { return; }
    for c in 0..3usize {
        // (Where some were sent a moment ago: they are on their way. Four places, [region + 1, until] each.)
        let mem = x.st.add(32 + c * 8);
        let (mut to, mut most) = (-1i32, 0);
        // (A few at the start are never far from anything: walking them about only takes their time.)
        let mut all = 0;
        for r in 0..rn { all += g(w, (3 + c) * rn + r); }
        if all < 12 { continue; }
        for r in 0..rn {
            if g(w, c * rn + r) == 0 { continue; }
            let mut on = false;
            for i in 0..4 { if g(mem, i * 2) == r as i32 + 1 && g(mem, i * 2 + 1) > sec { on = true; } }
            if on { continue; }
            // (Builders at work go on to what is near; a building's healer and a tree's collector are its own.)
            let miss = g(w, c * rn + r) - if c == 0 { 2 * g(w, 6 * rn + r) } else { g(w, (3 + c) * rn + r) };
            if miss > most { most = miss; to = r as i32; }
        }
        if to < 0 { continue; }
        let mut left = most;
        let mut far = 0;
        for _ in 0..12 {
            if left <= 0 { break; }
            let (mut from, mut near) = (-1i32, i32::MAX);
            for r in 0..rn {
                let n = g(w, (6 + c) * rn + r);
                if n == 0 || g(w, 9 * rn + r) & (1 << c) != 0 { continue; }
                let d = x.rdist(r as i32, to);
                if d < (if c == 0 { 1 } else { 2 }) || g(w, c * rn + r) > if c == 0 { 0 } else { g(w, (3 + c) * rn + r) } { continue; }
                if d < near { near = d; from = r as i32; }
            }
            if from < 0 { break; }
            *w.add(9 * rn + from as usize) |= 1 << c;
            left -= g(w, (6 + c) * rn + from as usize); far = near;
        }
        if left == most { continue; }
        let mut spot = g(x.rst, (to as usize * x.np + x.me) * 2 + 1);
        if spot < 0 { spot = 0; }
        sends[c] = (spot, most);
        let mut slot = 0;
        for i in 1..4 { if g(mem, i * 2 + 1) < g(mem, slot * 2 + 1) { slot = i; } }
        s(mem, slot * 2, to + 1); s(mem, slot * 2 + 1, sec + 4 + 5 * far);
    }
}

// An area's words (rec): 0 its kind here (-1 empty, -2 not to be used), 1 free tiles, 2 the kinds it stands beside (bits), 3 its
// tiles looked at for this second's places, 4..6 steps to a healer spawner, a builder spawner, a watch tower, 7 one here,
// 8 steps to a collectors' spawner, 9 one where an energy mine is, 10 steps to that.
const RW: usize = 11;
const NK: usize = 12; // kinds of buildings it tells apart
/// Steps from every area to the nearest one of a kind (rec[+at]; 99 none near), by the areas' neighbours.
unsafe fn steps_to(rec: *mut i32, at: usize, word: usize, is: i32, ord: *const i32, n: usize, nbo: *const i32, nb: *const i32, na: usize, q: *mut i32) {
    let (mut head, mut tail) = (0usize, 0usize);
    for i in 0..n {
        let a = g(ord, 1 + i) as usize;
        let here = g(rec, a * RW + word) == is;
        s(rec, a * RW + at, if here { 0 } else { 99 });
        if here { s(q, tail, a as i32); tail += 1; }
    }
    while head < tail {
        let a = g(q, head) as usize;
        head += 1;
        let d = g(rec, a * RW + at) + 1;
        if d > 8 { break; }
        for e in g(nbo, a)..g(nbo, a + 1) {
            let b = g(nb, e as usize);
            if b < 0 || b as usize >= na { continue; }
            let r = rec.add(b as usize * RW + at);
            if *r <= d || *r != 99 { continue; }
            *r = d; s(q, tail, b); tail += 1;
        }
    }
}
// ---- what stands, what is built next, what is trained ----
// Uses of ai.kt: 0 house, 1 healer spawner, 2 builder spawner, 3 lab, 4 a tower, 5 its fighters' barracks (by ai.st 5..7,
// from kt[32 + unit type]).
unsafe fn base(x: &mut Ai, wk: *mut i32, u: *const i32, work: *mut i32, rn: usize) {
    let k = &x.k;
    let na = k.i(11) as usize;
    let (tt, to, co, cl, ct) = (k.p::<u8>(12), k.p::<u8>(13), k.p::<i32>(24), k.p::<i32>(25), k.p::<u8>(27));
    let (nbo, nb, cover) = (k.p::<i32>(22), k.p::<i32>(23), k.p::<u8>(28).add(x.me * na));
    let ord = k.p::<i32>(29).add(x.i * (na + 1)) as *const i32;
    let ods = k.p::<i32>(30).add(x.i * na) as *const i32;
    let kt = k.p::<i32>(40);
    let (floor, me) = (k.i(14) as u8, x.me as u8);
    let way = x.inp.add(40);
    // (Its share of the people there may be.)
    let most = x.most();
    let (pop, cap) = (g(x.inp, 1), g(x.inp, 2).min(most));
    let mut kind = [0i32; NK];
    let kd = kind.as_mut_ptr();
    for i in 0..5 { s(kd, i, g(kt, i)); }
    for i in 0..3 { let f = g(x.st, 5 + i); s(kd, 5 + i, if f >= 0 { g(kt, 32 + (f & 31) as usize) } else { -1 }); }
    s(kd, 8, g(kt, 5)); s(kd, 9, g(kt, 6));
    for i in 0..2 { s(kd, 10 + i, if g(way, 69) > 0 && g(x.st, 28 + i) > 0 { g(x.st, 28 + i) } else { -1 }); }
    // By kind: finished, being built.
    let (mut done, mut site) = ([0i32; NK], [0i32; NK]);
    let (dn, sn) = (done.as_mut_ptr(), site.as_mut_ptr());
    let rec = wk;
    let n = g(ord, 0) as usize;
    // Its producers' tiles, from this one on in turn, by kind.
    let turn = g(x.st, 1);
    let (mut lists, mut ln) = ([0usize; NK], [0i32; NK]);
    let (ls, lc) = (lists.as_mut_ptr(), ln.as_mut_ptr());
    const LM: usize = 1024;
    for i in 1..9 { s(ls, i, x.nl); if i != 4 { x.nl += LM; } }
    for p in 56..64 { s(x.st, p, 0); }
    let (f3, o3, far) = (map(x, 0, rn), map(x, 1, rn), map(x, 6, rn));
    // (Nothing is put up where the foe is the stronger: it would only be lost.)
    let hr = if g(x.inp, 5) >= 0 { x.region_of(g(x.inp, 5)) } else { 0 };
    // (One that only defends keeps away from others' buildings.)
    let hot = |r: usize| -> bool { g(f3, r) > 300 && g(f3, r) > g(o3, r) * 2 };
    let (mut sites, mut mines) = (0, 0);
    for q in 0..n {
        let a = g(ord, 1 + q) as usize;
        let (mut mine, mut free, mut other, mut watch, mut gold) = (-1i32, 0i32, false, 0, 0);
        for e in g(co, a)..g(co, a + 1) {
            let t = g(cl, e as usize) as usize;
            let (ty, o) = (g(tt, t), g(to, t));
            if ty == 0 { if g(ct, t) == floor { free += 1; } continue; }
            if ty == 255 { gold = 1; let rg = x.region_of(t as i32) as usize; if x.own(rg).2 > 0 { mines += 1; *work.add(2 * rn + rg) += 1; } continue; }
            if ty == 250 { continue; }
            if o & 191 != me { other = true; continue; }
            let mut kk = NK;
            for i in 0..NK { if g(kd, i) == ty as i32 { kk = i; break; } }
            if kk == NK { for p in 0..8 { if g(kt, 8 + p) == ty as i32 { s(x.st, 56 + p, t as i32 + 1); if o & 64 != 0 { *work.add(x.region_of(t as i32) as usize) += 12; } } } if mine < 0 { mine = NK as i32; } if o & 64 != 0 { sites += 1; } continue; }
            if kk == 4 { watch = 1; } else if mine < 0 || mine == NK as i32 { mine = kk as i32; }
            let rg = x.region_of(t as i32) as usize;
            if o & 64 != 0 { *sn.add(kk) += 1; sites += 1; *work.add(rg) += 1; continue; }
            if kk == 9 { *work.add(2 * rn + rg) += 1; } else if kk != 0 && kk != 4 { *work.add(rn + rg) += 1; }
            *dn.add(kk) += 1;
            if kk != 0 && kk != 4 && kk < 9 {
                // (More than the list holds: each second others.)
                let c = g(lc, kk);
                let at = if (c as usize) < LM { c } else { ((c as u32).wrapping_mul(2654435761).wrapping_add(turn as u32 * 40503) >> 16) as i32 % (LM as i32) };
                s(x.out, g(ls, kk) + at as usize, t as i32);
                s(lc, kk, c + 1);
            }
        }
        let r = rec.add(a * RW);
        let rg = x.region_of(g(cl, g(co, a) as usize)) as usize;
        s(r, 0, if other || g(cover, a) == 0 || hot(rg) || (g(way, 68) <= 0 && mine < 0 && g(far, rg) <= 2 && x.rdist(rg as i32, hr) > 1) { -2 } else { mine });
        s(r, 1, free);
        s(r, 2, 0);
        s(r, 3, 0);
        s(r, 7, watch); s(r, 9, gold);
    }
    for q in 0..n {
        let a = g(ord, 1 + q) as usize;
        let m = g(rec, a * RW);
        if !(0..NK as i32).contains(&m) { continue; }
        for e in g(nbo, a)..g(nbo, a + 1) { let b = g(nb, e as usize); if b >= 0 && (b as usize) < na { *rec.add(b as usize * RW + 2) |= 1 << m; } }
    }
    let left = k.i(22).min(most.saturating_add(most / 2).saturating_add(24)) - g(x.inp, 7);
    let builders = g(u, g(kt, 18) as usize & 31);
    let mut places = (g(way, 0) + ((g(way, 1) * builders) >> 4) - sites).min(g(way, 79)).min(left);
    // Healers fetch what they feed at the nearest healer spawner, builders at a builder spawner: how far each area has it.
    // (Areas never reached from home keep 99.)
    for a in 0..na { if g(ods, a) < 0 { s(rec, a * RW + 4, 98); s(rec, a * RW + 5, 98); s(rec, a * RW + 6, 98); s(rec, a * RW + 8, 98); s(rec, a * RW + 10, 98); } }
    let queue = rec.add(na * RW);
    if places > 0 {
        steps_to(rec, 4, 0, 1, ord, n, nbo, nb, na, queue);
        steps_to(rec, 5, 0, 2, ord, n, nbo, nb, na, queue);
        steps_to(rec, 6, 7, 1, ord, n, nbo, nb, na, queue);
        steps_to(rec, 8, 0, 8, ord, n, nbo, nb, na, queue);
        if g(way, 58) < 100000 { steps_to(rec, 10, 9, 1, ord, n, nbo, nb, na, queue); }
    }
    let have = |i: usize| -> i32 { g(dn, i) + g(sn, i) };
    let healers = g(u, g(kt, 17) as usize & 31);
    let searchers = g(u, g(kt, 19) as usize & 31);
    let bars = g(dn, 5) + g(dn, 6) + g(dn, 7);
    let makers = bars + g(dn, 1) + g(dn, 2) + g(dn, 3);
    // ---- buildings ----
    let grown = cap >= most;
    let mut more = [0i32; NK];
    let mo = more.as_mut_ptr();
    // (Room to spare: no more of them, their levels bring the rest.)
    let want_house = if grown || pop.saturating_mul(16) < cap.saturating_mul(g(way, 30)) { 0 } else if pop.saturating_mul(16) > cap.saturating_mul(g(way, 2)) { g(way, 3) } else { g(way, 4) };
    // One healer feeds a building and one builder puts one up: more of them only while few stand idle.
    let more_of = |have: i32, ty: usize, least: i32, idle: i32, most: i32| -> i32 {
        let still = g(u, 32 + (ty & 31));
        let w = if still * 16 > have * idle + 64 { have } else { have + 1 + have / 4 };
        w.max(least).min(cap / 16 * most).max(3)
    };
    // (Full: the rest of the room is for those who fight.)
    let done_growing = cap >= most || left <= 0;
    let crew = |w: i32, part: i32| -> i32 { if done_growing { w.min(cap / 16 * g(way, 76) / 10 * part).max(3) } else { w } };
    let bs = g(sn, 0) + g(sn, 1) + g(sn, 2) + g(sn, 3) + g(sn, 5) + g(sn, 6) + g(sn, 7) + g(sn, 8) + g(sn, 9);
    let want_b = more_of(builders, g(kt, 18) as usize, g(way, 14) + ((bs * g(way, 16)) >> 4), g(way, 15), g(way, 17));
    let want_b = crew(want_b, 4);
    let want_h = more_of(healers, g(kt, 17) as usize, g(way, 18) + ((makers * g(way, 21)) >> 4), g(way, 19), g(way, 20));
    let want_h = crew(want_h, 6);
    let want_r = (g(dn, 3) + g(dn, 3) / 4).min(cap / 16 * g(way, 22));
    // Late, when its barracks bring people by themselves: collectors, for the mines in reach first and then for trees of
    // their own (worth less until they are grown), one each.
    let late = bars >= g(way, 58) || (grown && pop * 10 >= cap * 7) || (g(way, 77) > 0 && pop >= g(way, 77));
    let collectors = g(u, g(kt, 20) as usize & 31);
    let want_c = if late { (g(dn, 9) + mines + 4).min(cap / 16 * 4) } else { 0 };
    // (Where only beside a finished building may be built: the tiles that have one around.)
    let (must, mw, mh) = (k.i(25) == 1, k.i(3), k.i(4));
    let may = |t: i32, beside: bool| -> bool {
        if !beside { return true; }
        let (tx, ty) = (t % mw.max(1), div(t, mw));
        for y in (ty - 1).max(0)..(ty + 2).min(mh) { for x in (tx - 1).max(0)..(tx + 2).min(mw) {
            let q = (y * mw + x) as usize;
            if g(to, q) == me && g(tt, q) != 255 && g(tt, q) != 0 { return true; }
        } }
        false
    };
    // Turrets are walls: two by two with two free tiles between, and none where the way is narrow, so that its own army
    // always gets through.
    let open = |t: i32| -> bool {
        let (tx, ty) = (t % mw.max(1), div(t, mw));
        if tx & 2 != 0 || ty & 2 != 0 { return false; }
        for (dx, dy) in [(1, 0), (0, 1)] {
            let mut run = 1;
            for w in [-1, 1] {
                for i in 1..6 {
                    let (x, y) = (tx + dx * w * i, ty + dy * w * i);
                    if x < 0 || y < 0 || x >= mw || y >= mh { break; }
                    let q = (y * mw + x) as usize;
                    if g(ct, q) != floor && (g(tt, q) == 0 || g(tt, q) == 255) { break; }
                    run += 1;
                }
            }
            if run < 6 { return false; }
        }
        true
    };
    let any = |a: usize, beside: bool| -> bool {
        if !beside { return true; }
        for e in g(co, a)..g(co, a + 1) { let t = g(cl, e as usize); if g(tt, t as usize) == 0 && g(ct, t as usize) == floor && may(t, true) { return true; } }
        false
    };
    // A watch tower sees far and costs next to nothing: one where none is near, nearest home first, so that there is always
    // ground to build on and time to see who comes.
    let first = have(4) == 0;
    if places > 0 && (first || builders > 1) && g(kd, 4) >= 0 {
        for q in 0..n {
            let a = g(ord, 1 + q) as usize;
            let r = rec.add(a * RW);
            if g(r, 6) < g(way, 56) || g(r, 1) <= 0 || g(r, 0) == -2 || g(ods, a) < if first { 1 } else { 2 } { continue; }
            let c0 = g(co, a);
            if x.foe(x.region_of(g(cl, c0 as usize)) as usize).0 > 0 { continue; }
            let mut at = -1;
            for e in c0..g(co, a + 1) {
                let t = g(cl, e as usize);
                if g(tt, t as usize) != 0 || g(ct, t as usize) != floor { continue; }
                let mut bad = false;
                for b in 9..17 { if g(x.st, b) == t + 1 { bad = true; } }
                if !bad && may(t, must) { at = t; }
            }
            if at < 0 { continue; }
            s(x.out, x.nl, at); x.nl += 1; places -= 1;
            x.order(1, g(kd, 4) - 1, x.nl as i32 - 1, 1, 0);
            break;
        }
    }
    // Turrets behind the front: more of them while somebody comes, most for one who defends (a share of all it builds).
    // (Before it has grown some only while somebody comes: they make nobody.)
    let turrets = if g(way, 69) <= 0 { 0 } else if g(x.st, 17) >= 0 || g(x.st, 22) != 0 { g(way, 69) * 2 } else if pop < g(way, 82).min(most / 3) { 0 } else { g(way, 69) };
    let reach = if g(way, 78) < 100 && n > 0 { (g(ods, g(ord, n) as usize) * g(way, 78) / 100).max(4) } else { i32::MAX };
    // Close together by its own choice too: builders walk less, and like stands beside like.
    let mut beside = must || g(way, 57) != 0;
    while places > 0 {
        let hv = |i: usize| -> i32 { have(i) + g(mo, i) };
        let nb3 = hv(5) + hv(6) + hv(7);
        // What is short most, by its share (what a player does: houses, workers, a lab, then what fights).
        let kk = if hv(0) < g(way, 5) && !grown { 0 } else if hv(1) < g(way, 6) { 1 } else if hv(3) < g(way, 7) && g(kd, 3) >= 0 { 3 } else if hv(2) < g(way, 8) { 2 } else if nb3 < 2 && g(kd, 5) >= 0 { 5 } else {
            let (mut best, mut low) = (0usize, i32::MAX);
            let share = [want_house, if healers >= want_h { 0 } else { g(way, 9) }, if builders >= want_b { 0 } else { g(way, 10) }, if hv(3) >= g(way, 12) { 0 } else { g(way, 11) }, 0, g(way, 13), 0, 0, if late && hv(8) * 5 < want_c - collectors { g(way, 59) } else { 0 }, if late && mines < 24 { g(way, 60) } else { 0 }, if g(kd, 11) < 0 { turrets } else { turrets / 2 }, turrets / 2];
            for (i, &w) in share.iter().enumerate() {
                if w == 0 || (i != 5 && g(kd, i) < 0) { continue; }
                let v = div((if i == 5 { nb3 } else { hv(i) }) * 64, w);
                if v < low { low = v; best = i; }
            }
            if best == 5 {
                // (Each of its fighters' barracks in turn, an area of one before the next.)
                let (mut b, mut l) = (5usize, i32::MAX);
                for i in 5..8 { if g(kd, i) >= 0 { let v = div(hv(i), 10); if v < l { l = v; b = i; } } }
                b
            } else { best }
        };
        if g(kd, kk) < 0 { break; }
        // Where: an area of that kind with room, else a new one, near home and beside its like.
        let (mut at, mut low) = (-1i32, i32::MAX);
        for q in 0..n {
            let a = g(ord, 1 + q) as usize;
            let r = rec.add(a * RW);
            let (m, free, by) = (g(r, 0), g(r, 1), g(r, 2));
            if free <= 0 || m == -2 || (m >= 0 && m != kk as i32) { continue; }
            let d = g(ods, a);
            if (kk < 10 && low != i32::MAX && d * 4 - 64 > low) || d > reach { break; }
            let cells = g(co, a + 1) - g(co, a);
            if m < 0 && (cells < 4 || free * 10 < cells * 6) { continue; }
            // (Like beside like, for their levels; but the workers' spawners in between the rest, each where none is near.)
            let mixed = kk == 1 || kk == 2 || kk == 8;
            let far8 = |i: usize| -> i32 { g(r, i).min(g(way, 52)) };
            let v = d * 4 - if m >= 0 { 64 } else if !mixed && by & (1 << kk) != 0 { g(way, 51) } else { 0 }
                + if (5..8).contains(&kk) { far8(4) * g(way, 53) + far8(5) } else if kk == 1 { -far8(4) * g(way, 54) - if by & 0xe0 != 0 { g(way, 55) } else { 0 } } else if kk == 2 { -far8(5) * g(way, 54) } else if kk == 8 { -far8(8) * g(way, 54) + if mines >= 24 { far8(10) * 8 } else { 0 } } else if kk == 9 { far8(8) * 4 } else if kk >= 10 { let rg = x.region_of(g(cl, g(co, a) as usize)); let at = g(x.st, 17); if at >= 0 { (rg % x.rw.max(1) - at % x.rw.max(1)).abs().max((div(rg, x.rw) - div(at, x.rw)).abs()) * 160 } else { g(far, rg as usize).min(40) * 24 - d * 3 } } else { 0 };
            if v < low && any(a, beside) { low = v; at = a as i32; }
        }
        // (By choice only as long as there is such a place.)
        if at < 0 && beside && !must { beside = false; continue; }
        if at < 0 { if want_house > 0 && kk == 0 { s(kd, 0, -1); if hv(1) < 2 { continue; } } break; }
        let r = rec.add(at as usize * RW);
        if g(r, 0) < 0 {
            // (The enemy stands there.)
            let rg = x.region_of(g(cl, g(co, at as usize) as usize)) as usize;
            if x.foe(rg).0 > 0 && hot(rg) { s(r, 0, -2); continue; }
            for e in g(nbo, at as usize)..g(nbo, at as usize + 1) { let b = g(nb, e as usize); if b >= 0 && (b as usize) < na { *rec.add(b as usize * RW + 2) |= 1 << kk; } }
        }
        s(r, 0, kk as i32);
        let mut put = 0;
        let from = x.nl;
        for e in g(co, at as usize) + g(r, 3)..g(co, at as usize + 1) {
            if places <= 0 || x.nl >= OUT { break; }
            *r.add(3) += 1;
            let t = g(cl, e as usize);
            if g(tt, t as usize) != 0 || g(ct, t as usize) != floor { continue; }
            let mut bad = false;
            for b in 9..17 { if g(x.st, b) == t + 1 { bad = true; } }
            *r.add(1) -= 1;
            if bad || !may(t, beside && kk < 10) || (kk >= 10 && !open(t)) { continue; }
            s(x.out, x.nl, t); x.nl += 1;
            // (Work already: whoever is free sets out now.)
            *work.add(x.region_of(t) as usize) += 1;
            put += 1; places -= 1;
        }
        *mo.add(kk) += put.max(1);
        if put > 0 { let ty = g(kd, kk) - 1; x.order(1, ty, from as i32, put, 0); } else { places -= 1; }
        if x.nl >= OUT || x.no > 70 { break; }
    }
    // ---- training ----
    // Builders and healers first: they put up and feed all the rest.
    let room = cap - pop;
    let per = |want: i32, have: i32, by: i32| -> i32 { if room <= 0 || have >= want || by <= 0 { 0 } else { (div(want - have + by - 1, by)).clamp(1, g(way, 64).max(1)) } };
    let qs = [(1usize, per(want_h, healers, g(dn, 1)), 1), (2, per(want_b, builders, g(dn, 2)), 1), (3, per(want_r, searchers, g(dn, 3)), 1), (8, per(want_c, collectors, g(dn, 8)), 1)];
    for &(i, want, worker) in qs.iter() { if g(dn, i) > 0 { x.order(2, worker, g(ls, i) as i32, g(lc, i).min(LM as i32), want); } }
    // (Fighters: the room its workers wanted do not need, and some at once whatever they want when someone is at the door.)
    let workers = healers + builders + searchers + collectors;
    let keep = (want_b + want_h + want_r + want_c).min(cap / 16 * g(way, 23)).max(workers);
    let mut spare = cap - keep - (pop - workers);
    if g(x.st, 17) >= 0 { spare = spare.max(room); }
    // (At the most people and too many of them workers: idle ones make room, some a second.)
    s(x.st, 31, 0);
    if pop * 100 >= most * 97 && cap >= most && g(way, 80) <= 0 {
        for (c, have, want) in [(1, builders, want_b), (2, healers, want_h)] { if have > want + want / 4 + 8 { s(x.st, 31, c << 16 | (have - want).min(48)); } }
    }
    let each = if spare <= 0 || room <= 0 { 0 } else { div(spare + bars - 1, bars).clamp(1, g(way, 64).max(1)) };
    for i in 5..8 { if g(dn, i) > 0 { x.order(2, 0, g(ls, i) as i32, g(lc, i).min(LM as i32), each); } }
    s(x.st, 25, late as i32);
    // Boosts, while there is energy for them: a step more now and then, one less as it runs low; each kind of fighter in turn.
    let (e, step, sec) = (g(x.inp, 8), g(x.st, 23), g(x.st, 1));
    let next = if e > (pop / 8 + 20) << step { (step + 1).min(4) } else if e <= 0 { (step - 1).max(0) } else { step };
    if late && next != step && sec - g(x.st, 24) >= 15 {
        s(x.st, 23, next); s(x.st, 24, sec);
        for i in 0..3 { let f = g(x.st, 5 + i); if f >= 0 { x.order(6, f, next, 0, 0); } }
    }
}

// ---- research: the most for its R ----
unsafe fn research(x: &mut Ai, u: *const i32) {
    let k = &x.k;
    let (ns, top) = (k.i(17) as usize, k.i(24));
    let (rc, rw, rl) = (k.p::<f32>(36), k.p::<i32>(37), k.p::<u8>(38).add(x.i * ns));
    let (pop, most, mut r) = (g(x.inp, 1), k.i(16), g(x.inp, 3) as f32);
    if ns == 0 || r <= 0.0 { return; }
    // By class: 0 room, 1 researchers, 2 builders, 3 healers, 4 what fighters do, 5 their level, 6 upkeep, 7 workers'
    // training, 8 fighters' health (each then takes as much more to train), 9 workers' pace. Until it is grown, and after.
    let way = x.inp.add(40);
    let wp = way.add(if pop.saturating_mul(10) >= most.saturating_mul(7) { 41 } else { 31 });
    let mut buys = 0;
    let mut upi = [-1i32; 12];
    while buys < 12 {
        let (mut best, mut bv, mut bc) = (-1i32, 0.0f32, 0.0f32);
        let (mut near, mut cv, mut nc) = (-1i32, 0.0f32, 0.0f32);
        for i in 0..ns {
            let q = rw.add(i * 4);
            let (c, gain, ut) = (*q, *q.add(1), *q.add(2));
            if !(0..11).contains(&c) || gain <= 0 || (c == 10 && g(x.st, 25) == 0) { continue; }
            let mut l = g(rl, i) as i32;
            for j in 0..buys { if g(upi.as_ptr(), j) == i as i32 { l += 1; } }
            if l >= top.min(*q.add(3)) { continue; }
            let mut v = (if c == 10 { g(way, 61) } else { g(wp, c as usize) } * gain) as f32;
            // (A fighter's by how many it has of them, and its three first.)
            if ut >= 0 {
                let mine = ut == g(x.st, 5) || ut == g(x.st, 6) || ut == g(x.st, 7);
                if !mine { continue; }
                v *= (8 + g(u, ut as usize & 31)) as f32 / (24 + pop) as f32;
            }
            let cost = g(rc, i * 16 + l as usize);
            if !(cost > 0.0) { continue; }
            let val = v / cost;
            if val > bv { bv = val; best = i as i32; bc = cost; }
            if val > cv && cost * 6.0 <= r { cv = val; near = i as i32; nc = cost; }
        }
        // (The best one not to be had yet: saved for, but for small change.)
        if best >= 0 && bc > r { best = near; bc = nc; }
        if best < 0 { return; }
        r -= bc;
        s(upi.as_mut_ptr(), buys, best);
        x.order(3, best, 0, 0, 0);
        buys += 1;
    }
}

// ---- the land, by region ----
// Its maps of the second (after an AI's other work words): 0 the foes' strength around (3 x 3), 1 its own around, 2 the
// foes' fighters there, 3 their buildings there, 4 1 its land (more of its buildings than of theirs, or home), 5 who of its own is
// taken for what (army), 6 steps to the nearest foe, 7 a distance of use to whoever asks.
unsafe fn map(x: &Ai, m: usize, rn: usize) -> *mut i32 { x.k.p::<i32>(39).add(x.i * x.k.i(23) as usize + WM * rn + RW * x.k.i(11) as usize + x.k.i(11) as usize + 64 + m * rn) }
/// Steps of regions to the nearest one with d 0 (two passes over the grid).
unsafe fn spread(d: *mut i32, rw: i32, rh: i32) {
    for y in 0..rh { for x in 0..rw {
        let p = (y * rw + x) as usize;
        let mut v = g(d, p);
        if x > 0 { v = v.min(g(d, p - 1) + 1); }
        if y > 0 { let u = p - rw as usize; v = v.min(g(d, u) + 1); if x > 0 { v = v.min(g(d, u - 1) + 1); } if x + 1 < rw { v = v.min(g(d, u + 1) + 1); } }
        s(d, p, v);
    } }
    for y in (0..rh).rev() { for x in (0..rw).rev() {
        let p = (y * rw + x) as usize;
        let mut v = g(d, p);
        if x + 1 < rw { v = v.min(g(d, p + 1) + 1); }
        if y + 1 < rh { let u = p + rw as usize; v = v.min(g(d, u) + 1); if x > 0 { v = v.min(g(d, u - 1) + 1); } if x + 1 < rw { v = v.min(g(d, u + 1) + 1); } }
        s(d, p, v);
    } }
}
unsafe fn scan(x: &mut Ai, rn: usize) {
    let (f3, o3, fnn, fb, land, taken, far, tmp) = (map(x, 0, rn), map(x, 1, rn), map(x, 2, rn), map(x, 3, rn), map(x, 4, rn), map(x, 5, rn), map(x, 6, rn), map(x, 7, rn));
    let home = g(x.inp, 5);
    let hr = if home >= 0 { x.region_of(home) } else { -99 };
    for r in 0..rn { let f = x.foe(r); s(fnn, r, f.0); s(fb, r, f.2); s(tmp, r, f.1); s(taken, r, 0); s(far, r, if f.2 > 0 || f.0 > 0 { 0 } else { 999 }); }
    for y in 0..x.rh { for q in 0..x.rw {
        let r = (y * x.rw + q) as usize;
        let (mut f, mut o, mut b) = (0, 0, 0);
        for v in (y - 1).max(0)..(y + 2).min(x.rh) { for u in (q - 1).max(0)..(q + 2).min(x.rw) {
            let p = (v * x.rw + u) as usize;
            let w = x.own(p);
            f += g(tmp, p); o += w.1; b += w.2;
        } }
        s(f3, r, f); s(o3, r, o);
        s(land, r, if (b > 0 && b >= g(fb, r)) || (hr >= 0 && x.rdist(r as i32, hr) <= 1) { 1 } else { 0 });
    } }
    spread(far, x.rw, x.rh);
}

// ---- the army ----
// By regions: its fighters of a region go together. First whoever comes to its land is met, by as many as it takes from the
// nearest on. Of the rest those who are out against more than they can stand come back; those at home wait in front until
// they are enough. Then the attacks: where it is worth the most for the way and what stands around there is less than it
// has to send: so a strong front is left for a weaker side, a second group goes for another place when there are enough for
// both, and what is weak or alone (a watch tower at the edge, somebody who does nothing) gets a raid of a few.
#[derive(Clone, Copy)]
struct Aim { tile: i32, op: i32, most: i32 }
const AIMS: usize = 11; // 0..2 defence, 3 the wait in front, 4, 5 attacks, 6 back, 7..10 raids
type Aims = [Aim; AIMS];
#[inline(never)]
unsafe fn no_aims() -> Aims {
    let mut a: Aims = core::mem::zeroed();
    let p = a.as_mut_ptr();
    for i in 0..AIMS { (*p.add(i)).tile = -1; (*p.add(i)).op = 4; }
    a
}
/// Fighters not taken yet, nearest to region t first, until their strength is `need`: taken as `what`. Their strength.
unsafe fn gather(x: &Ai, taken: *mut i32, t: i32, need: i64, most: i32, what: i32, home_too: bool, land: *const i32) -> i64 {
    let (tx, ty) = (t % x.rw.max(1), div(t, x.rw));
    let mut sum = 0i64;
    for d in 0..=most.min(x.rw.max(x.rh)) {
        for y in (ty - d).max(0)..(ty + d + 1).min(x.rh) {
            let edge = (y - ty).abs() == d;
            let mut q = (tx - d).max(0);
            while q < (tx + d + 1).min(x.rw) {
                if !edge && (q - tx).abs() != d { q = if q < tx + d { tx + d } else { q + 1 }; continue; }
                let r = (y * x.rw + q) as usize;
                q += 1;
                if g(taken, r) != 0 || (!home_too && g(land, r) != 0) { continue; }
                let (n, v, _) = x.own(r);
                if n <= 0 { continue; }
                s(taken, r, what); sum += v as i64;
            }
        }
        if d >= 1 && sum >= need { break; }
    }
    sum
}
unsafe fn army(x: &mut Ai, mark: *mut i32, rn: usize, _u: *const i32) -> Aims {
    let mut aims: Aims = no_aims();
    let ap = aims.as_mut_ptr();
    let home = g(x.inp, 5);
    if home < 0 { return aims; }
    let hr = x.region_of(home);
    let (sec, way) = (g(x.st, 1), x.inp.add(40));
    let most = x.most();
    let (pop, cap) = (g(x.inp, 1), g(x.inp, 2).min(most));
    let (f3, o3, fnn, fb, land, taken, far, near) = (map(x, 0, rn), map(x, 1, rn), map(x, 2, rn), map(x, 3, rn), map(x, 4, rn), map(x, 5, rn), map(x, 6, rn), map(x, 7, rn));
    let st = x.st;
    // (Where a group was sent, by its place: new when that changes, and told all again now and then.)
    let sent = |slot: usize, r: i32, again: i32| -> bool {
        let p = 64 + slot * 2;
        let was = g(st, p) - 1;
        let new = was < 0 || x.rdist(was, r) > 1 || sec - g(st, p + 1) >= again;
        if new { s(st, p, r + 1); s(st, p + 1, sec); }
        new
    };
    let mut told = [0i32; AIMS]; // (1 a place is new: all go; 2 only who stands idle)
    let tp = told.as_mut_ptr();
    // ---- who comes to its land ----
    let mut landed = 0i64;
    for r in 0..rn { if g(land, r) != 0 { landed += x.own(r).1 as i64; } }
    let mut hurt = false;
    for k in 0..3usize {
        let (mut at, mut tv) = (-1i32, 0);
        for r in 0..rn {
            if g(land, r) == 0 || g(fnn, r) == 0 || g(f3, r) <= tv { continue; }
            let mut apart = true;
            for j in 0..k { let p = g(st, 64 + j * 2) - 1; if g(tp, j) != 0 && x.rdist(p, r as i32) <= 2 { apart = false; } }
            if apart { tv = g(f3, r); at = r as i32; }
        }
        if at < 0 { for j in k..3 { s(st, 64 + j * 2, 0); } break; }
        let need = tv as i64 * g(way, 74) as i64 / 16 + 40;
        // (More than who is at home can meet: from everywhere.)
        let lost = landed < need;
        hurt |= lost;
        gather(x, taken, at, need, if lost { 99 } else { 3 }, k as i32 + 1, true, land);
        s(tp, k, if sent(k, at, 5) { 1 } else { 2 });
        s(ap, k, Aim { tile: x.aim(at as usize), op: 4, most: 0 });
    }
    s(st, 17, if g(tp, 0) != 0 { g(st, 64) - 1 } else { -1 });
    // ---- in front: at its buildings nearest to a foe ----
    let (mut front, mut fd) = (hr, i32::MAX);
    for r in 0..rn { if x.own(r).2 > 3 { let d = g(far, r) * 64 + x.rdist(r as i32, hr) - if g(st, 26) == r as i32 { 40 } else { 0 }; if d < fd { fd = d; front = r as i32; } } }
    s(st, 26, front);
    let ft = g(x.rst, (front as usize * x.np + x.me) * 2 + 1);
    let ft = if x.own(front as usize).2 > 0 { ft } else { home };
    // ---- who is out ----
    let (mut an, mut hn, mut hv, mut w, mut back) = (0, 0, 0i64, 0i64, false);
    let (mut body, mut bn) = (-1i32, 0);
    for r in 0..rn {
        let (n, v, _) = x.own(r);
        if n <= 0 || g(taken, r) != 0 { continue; }
        if g(land, r) != 0 { hn += n; hv += v as i64; continue; }
        // (Against far more than stand there: back, until they are enough.)
        if g(f3, r) as i64 * g(way, 29) as i64 > g(o3, r) as i64 * 16 { s(taken, r, 7); back = true; continue; }
        an += n; w += v as i64;
        if n > bn { bn = n; body = r as i32; }
    }
    if back { s(ap, 6, Aim { tile: ft, op: 5, most: 0 }); s(tp, 6, if sent(9, front, 5) { 1 } else { 2 }); }
    s(st, 22, back as i32);
    // Whether those at home go: enough of them together, or full, or to those who are out already.
    let mut foes = i64::MAX;
    for p in 0..x.np {
        if p == x.me || g(x.inp, 16 + (p & 15)) < 0 { continue; }
        let mut v = 0i64;
        for r in 0..rn { v += g(x.reg, (r * x.np + p) * RF + 1) as i64; }
        foes = foes.min(v);
    }
    let period = g(way, 75);
    let calm = sec < g(way, 67) || (period > 0 && sec % period > period / 3);
    let full = pop * 100 >= cap * 92 && cap * 10 >= most * 9;
    let wave = g(st, 2);
    let (n0, more) = (g(way, 24) + g(way, 25) * wave.min(12), g(way, 27) + ((pop * g(way, 28)) >> 8));
    let go = !calm && !hurt && ((hn >= n0 && hv * 16 > foes * g(way, 26) as i64) || (full && hn > 24) || (an > 0 && hn >= more));
    if !go { for r in 0..rn { if g(land, r) != 0 && g(taken, r) == 0 && x.own(r).0 > 0 { s(taken, r, 4); } } } else { w += hv; if body < 0 || hn > bn * 2 { body = front; } }
    s(ap, 3, Aim { tile: ft, op: 4, most: 0 });
    s(tp, 3, 2);
    // (Tests: one that only grows.)
    let out = g(x.inp, 39) & 1 == 0 && !calm && !hurt;
    // ---- attacks ----
    let dl = near;
    for r in 0..rn { s(dl, r, if g(land, r) != 0 { 0 } else { 999 }); }
    if g(way, 68) < 99 { spread(dl, x.rw, x.rh); }
    let roam = |r: usize| -> bool { g(way, 68) >= 99 || g(dl, r) <= g(way, 68) };
    if out && w > 0 && body >= 0 {
        let mut left = w;
        let mut tried = [-1i32; 6];
        let (mut slot, mut nt) = (0usize, 0usize);
        let groups = if g(way, 68) <= 0 { 0 } else { g(way, 70).min(2).max(full as i32) as usize };
        while slot < groups && nt < 6 {
            let (mut to, mut best) = (-1i32, 0i32);
            for r in 0..rn {
                if g(fb, r) == 0 && g(fnn, r) == 0 || !roam(r) || (g(land, r) != 0 && g(fnn, r) > 0) { continue; }
                let mut other = false;
                for t in 0..nt { if x.rdist(g(tried.as_ptr(), t), r as i32) <= if slot > 0 { 2 } else { 1 } { other = true; } }
                if other { continue; }
                let d = x.rdist(body, r as i32);
                let v = div((x.foe(r).1.min(4000) + 24 * g(fb, r).min(40) + 12 * g(fnn, r).min(100) + 40) * 16, 1 + d * d);
                let v = if g(st, 70 + slot * 2) == r as i32 + 1 { v + v / 2 } else { v };
                let v = if x.liked(r) { v * 6 } else { v };
                if v > best { best = v; to = r as i32; }
            }
            if to < 0 { break; }
            s(tried.as_mut_ptr(), nt, to); nt += 1;
            let need = g(f3, to as usize) as i64 * g(way, 73) as i64 / 16;
            if left < need || (slot > 0 && (left < 1200 || left < need * 2)) { continue; }
            // (The first with more than half of all when there may be a second; the last one with all the rest.)
            let want = if slot == 0 && g(way, 70) > 1 { (need * 2).max(w * 6 / 10) } else { i64::MAX };
            left -= gather(x, taken, to, want, 99, 5 + slot as i32, go, land);
            s(tp, 4 + slot, if sent(3 + slot, to, 20) { 1 } else { 2 });
            s(ap, 4 + slot, Aim { tile: x.aim(to as usize), op: 4, most: 0 });
            if slot == 0 { s(st, 3, to); }
            slot += 1;
            if left <= 0 { break; }
        }
        if slot == 0 { s(st, 3, -1); }
        // (Nobody is left behind.)
        for r in 0..rn { if g(taken, r) == 0 && x.own(r).0 > 0 { s(taken, r, if slot > 0 { 5 } else { 4 }); } }
        for j in slot..2 { s(st, 70 + j * 2, 0); }
        if go && an == 0 && slot > 0 { *st.add(2) += 1; }
        if bn >= 6 && g(way, 63) != 0 { portals(x, home, body); }
    } else { s(st, 3, -1); for r in 0..rn { if g(taken, r) == 0 && x.own(r).0 > 0 { s(taken, r, 4); } } }
    // ---- raids ----
    // (Each a few of a region's many, told once; another place only when that one is done or they had their time.)
    if out {
        let all = pop.max(1);
        for k in 0..4usize {
            let p = 64 + (5 + k) * 2;
            let at = g(st, p) - 1;
            if at >= 0 && (g(fb, at as usize) == 0 && g(fnn, at as usize) == 0 || sec - g(st, p + 1) > 30) { s(st, p, 0); }
        }
        for k in 0..g(way, 71).min(4) as usize {
            let p = 64 + (5 + k) * 2;
            if g(st, p) > 0 { continue; }
            let least = g(way, 72);
            for r in 0..rn { s(near, r, if x.own(r).0 >= least + least / 2 && g(taken, r) != 7 { 0 } else { 999 }); }
            spread(near, x.rw, x.rh);
            let (mut to, mut best) = (-1i32, 0i32);
            for r in 0..rn {
                if (g(fb, r) == 0 && g(fnn, r) == 0) || g(near, r) > 90 || (g(far, r) == 0 && g(f3, r) > all * 2) { continue; }
                if g(way, 68) < 99 && g(land, r) == 0 && x.rdist(front, r as i32) > g(way, 68) + 2 { continue; }
                let mut other = false;
                for j in 0..4 { let q = g(st, 64 + (5 + j) * 2) - 1; if q >= 0 && x.rdist(q, r as i32) <= 2 { other = true; } }
                for j in 0..2 { let q = g(st, 70 + j * 2) - 1; if q >= 0 && x.rdist(q, r as i32) <= 1 { other = true; } }
                if other { continue; }
                let v = div((40 + g(fb, r).min(30) * 8) * 64, (4 + g(near, r)) * (16 + div(g(f3, r), 16)));
                let v = if x.liked(r) { v * 6 } else { v };
                if v > best { best = v; to = r as i32; }
            }
            if to < 0 { break; }
            // Whose: the nearest who have enough.
            let (mut from, mut fd) = (-1i32, i32::MAX);
            for r in 0..rn { if g(near, r) == 0 { let d = x.rdist(r as i32, to); if d < fd { fd = d; from = r as i32; } } }
            if from < 0 { break; }
            let (n, v, _) = x.own(from as usize);
            let count = (div(g(f3, to as usize) * 2, div(v, n).max(1)) + least).min(n);
            if v < g(f3, to as usize) { s(st, p, to + 1); s(st, p + 1, sec - 20); continue; }
            s(st, p, to + 1); s(st, p + 1, sec);
            s(ap, 7 + k, Aim { tile: x.aim(to as usize), op: 4, most: count });
            *mark.add(from as usize) |= 1 << (2 * (7 + k));
        }
    }
    for r in 0..rn {
        let t = g(taken, r);
        if t <= 0 { continue; }
        let o = t as usize - 1;
        // (Who waits there already stays.)
        if o == 3 && x.rdist(r as i32, front) == 0 { continue; }
        *mark.add(r) |= if g(tp, o) == 1 { 1 } else { 2 } << (2 * o);
    }
    aims
}

// ---- portals: whoever comes after the army need not walk ----
// A pair of clouds (four a player): one end where its people gather, the other where its army holds ground far out. The
// idle builders are sent to the sites like to any other.
unsafe fn portals(x: &mut Ai, home: i32, at: i32) {
    let sec = g(x.st, 1);
    if sec - g(x.st, 27) < 6 || x.own(at as usize).0 < 5 || x.foe(at as usize).0 > 0 || x.foe(at as usize).2 > 0 { return; }
    let from = if g(x.st, 26) >= 0 { g(x.st, 26) } else { x.region_of(home) };
    if x.rdist(from, at) < 4 { return; }
    let kt = x.k.p::<i32>(40);
    let mut free = -1i32;
    for p in 0..4i32 {
        let (a, b) = (g(x.st, 56 + 2 * p as usize), g(x.st, 57 + 2 * p as usize));
        if g(kt, 8 + 2 * p as usize) < 0 { continue; }
        // (One is there already, or on its way.)
        if b > 0 && x.rdist(x.region_of(b - 1), at) < 4 {
            if a > 0 { return; }
            free = p; break;
        }
        if b == 0 && free < 0 { free = p; }
    }
    if free < 0 { return; }
    let p = free as usize;
    for (end, r) in [(1usize, at), (0, from)] {
        if g(x.st, 56 + 2 * p + end) > 0 { continue; }
        let t = open_tile(x, r);
        if t < 0 || x.nl >= OUT { return; }
        s(x.out, x.nl, t); x.nl += 1;
        x.order(1, g(kt, 8 + 2 * p + end) - 1, x.nl as i32 - 1, 1, 0);
        s(x.st, 27, sec);
    }
}
// A free floor tile of a region, seen by it, in an area with nobody else's building; from its middle on. -1 none.
unsafe fn open_tile(x: &Ai, r: i32) -> i32 {
    let k = &x.k;
    let (tt, to, ct, ag, cover, h) = (k.p::<u8>(12), k.p::<u8>(13), k.p::<u8>(27), k.p::<i32>(26), k.p::<u8>(28).add(x.me * k.i(11) as usize), k.i(4));
    let (co, cl) = (k.p::<i32>(24), k.p::<i32>(25));
    let (cx, cy) = ((r % x.rw.max(1)) * x.rs + x.rs / 2, div(r, x.rw) * x.rs + x.rs / 2);
    for d in 0..x.rs { for y in (cy - d).max(0)..(cy + d + 1).min(h) { for q in (cx - d).max(0)..(cx + d + 1).min(x.w) {
        if (y - cy).abs().max((q - cx).abs()) != d { continue; }
        let t = (y * x.w + q) as usize;
        if g(tt, t) != 0 || g(ct, t) != k.i(14) as u8 { continue; }
        let a = g(ag, t);
        if a < 0 || g(cover, a as usize) == 0 { continue; }
        let mut alone = true;
        for e in g(co, a as usize)..g(co, a as usize + 1) { let c = g(cl, e as usize) as usize; if g(tt, c) != 0 && g(to, c) != 255 && g(to, c) & 191 != x.me as u8 { alone = false; } }
        for b in 9..17 { if g(x.st, b) == t as i32 + 1 { alone = false; } }
        if alone { return t as i32; }
    } } }
    -1
}

// ---- the arena: one army, together ----
unsafe fn arena(x: &mut Ai, mark: *mut i32, rn: usize) -> Aims {
    let mut aims: Aims = no_aims();
    let (mut n, mut sx, mut sy) = (0, 0i64, 0i64);
    for r in 0..rn { let q = x.reg.add((r * x.np + x.me) * RF); n += *q; sx += *q.add(2) as i64; sy += *q.add(3) as i64; }
    if n == 0 { return aims; }
    let cr = x.region_of(div64(sy, n) * x.w + div64(sx, n));
    let (mut to, mut best) = (-1i32, 0i32);
    for r in 0..rn {
        let (fnn, fv, _) = x.foe(r);
        if fnn == 0 { continue; }
        let v = div(fv.min(60000) * 16, 4 + x.rdist(cr, r as i32));
        if v > best { best = v; to = r as i32; }
    }
    if to < 0 { return aims; }
    let sec = g(x.st, 1);
    let turn = g(x.st, 3) != to || sec - g(x.st, 4) >= 4;
    if turn { s(x.st, 3, to); s(x.st, 4, sec); }
    aims[0] = Aim { tile: x.aim(to as usize), op: 4, most: 0 };
    for r in 0..rn { s(mark, r, if turn { 1 } else { 2 }); }
    aims
}

/// Queues only grow by its orders: what is taken off takes what the healers brought for the front with it. Per tile [0][i] of
/// a spawner or barrack its count [1][i] raised to its queue's length now (by st.ctab [3], st.rrow [4] and spr.cls [2]: 16
/// words a class, 0 rows, 1 its tag, 7 its queues' lengths). P: [0] count, [4] classes, [5] tiles.
#[no_mangle]
pub unsafe extern "C" fn k_ai_queues(a: u32, _chunk: i32) {
    let k = K::new(a as usize as *const i32);
    let (tiles, counts, cls, ctab, rrow) = (k.p::<i32>(0), k.p::<i32>(1), k.p::<i32>(2), k.p::<u8>(3), k.p::<i32>(4));
    for i in 0..k.i(0).max(0) as usize {
        let t = g(tiles, i);
        if t < 0 || t >= k.i(5) { continue; }
        let (tag, r) = (g(ctab, t as usize) as i32, g(rrow, t as usize));
        if tag == 0 || r < 0 { continue; }
        for j in 0..k.i(4).max(0) as usize {
            if g(cls, j * 16 + 1) != tag || r >= g(cls, j * 16) { continue; }
            let q = g(g(cls, j * 16 + 7) as u32 as usize as *const i8, r as usize) as i32;
            if q > g(counts, i) { s(counts, i, q); }
            break;
        }
    }
}
