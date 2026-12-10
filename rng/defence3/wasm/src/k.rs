//! Kernels ported from JavaScript (src/sim/sim_parallel.js and others): Rust
//! only, written for speed (native integer / f32 arithmetic), deterministic.
//!
//! Calling convention (sim_parallel.js _simRust): the thread's argument
//! block holds the kernel's array addresses as 32-bit words from word 512
//! (in the order of its _simWK name list; 0 for an unbound optional one)
//! and its params P as doubles at byte 4096. Each kernel takes (block,
//! chunk).
use super::*;

/// Two independent fixed-point stockpiles per player. Exact integer sums
/// within JavaScript's existing safe-integer range; f32 would lose credits.
/// One f64x2 operation updates both resources, preserving per-resource order
/// and the maximum reached between deposits and spends.
#[no_mangle]
pub unsafe extern "C" fn resource_reduce(data:u32,n:i32,state:u32) {
    let data=waddr(data) as *const f64;let state=waddr(state) as *mut f64;
    let mut balance=v128_load(state as *const v128);
    let mut peak=v128_load(state.add(2) as *const v128);
    for i in 0..n.max(0) as usize {
        balance=f64x2_add(balance,v128_load(data.add(i*2) as *const v128));
        peak=f64x2_max(peak,balance);
    }
    v128_store(state as *mut v128,balance);v128_store(state.add(2) as *mut v128,peak);
}

pub struct K {
    w: *const i32,
    f: *const f64,
}

/// Publish linked range/vision columns in the existing shared stat table.
/// JS resolves research/boost sources into integer area steps first. No
/// temporary rows or heap allocations; supports both SoA and padded AoS.
#[no_mangle]
pub unsafe extern "C" fn k_stat_ranges(a: u32, _chunk: i32) {
    let k = K::new(waddr(a) as *const i32);
    let data = k.p::<f32>(0);
    let stride = k.i(1) as usize;
    let col = k.i(2) as usize;
    let own = k.i(3) as usize * col;
    let range = k.i(4) as usize * col;
    let pixels = k.i(5) as usize * col;
    let area = k.i(6) as usize * col;
    let vision = k.i(7) as usize * col;
    for level in 1..=k.i(0).max(0) as usize {
        let row = data.add(level * stride);
        let r = *row.add(range) as f64;
        let o = *row.add(own) as f64;
        let v = if k.i(9) != 0 { o } else { o.max(r) };
        *row.add(pixels) = (r * 5.0 * k.f(10)) as f32;
        *row.add(area) = v as f32;
        *row.add(vision) = (if k.i(8) != 0 { v.max(0.6) * 5.0 } else { v }) as f32;
    }
}
impl K {
    #[inline(always)]
    pub unsafe fn new(a: *const i32) -> K {
        K { w: a.add(512), f: (a as usize + 4096) as *const f64 }
    }
    /// Array i's address as a typed pointer (null when unbound).
    #[inline(always)]
    pub unsafe fn p<T>(&self, i: usize) -> *mut T {
        waddr(*self.w.add(i) as u32) as *mut T
    }
    #[inline(always)]
    pub unsafe fn f(&self, i: usize) -> f64 {
        *self.f.add(i)
    }
    /// Array i's argument word as passed (for kernels taking encoded addresses).
    #[inline(always)]
    pub unsafe fn raw(&self, i: usize) -> u32 {
        *self.w.add(i) as u32
    }
    /// P[i] as an integer (`| 0`-like for the values passed: whole numbers).
    #[inline(always)]
    pub unsafe fn i(&self, i: usize) -> i32 {
        *self.f.add(i) as i32
    }
}

#[inline(always)]
unsafe fn g<T: Copy>(p: *const T, i: usize) -> T {
    *p.add(i)
}
#[inline(always)]
unsafe fn s<T>(p: *mut T, i: usize, v: T) {
    *p.add(i) = v;
}
/// Unit positions are Int32 eighths of a pixel (lib.rs Q8): their tile by a
/// shift when a tile is a power of two of eighths, else by a division.
#[derive(Clone, Copy)]
pub struct TileQ {
    sh: i32,
    tq: i32,
}
impl TileQ {
    #[inline(always)]
    pub fn new(tile: f64) -> TileQ {
        let tq = to_i32(tile * 8.0).max(1);
        TileQ { sh: if (tq & (tq - 1)) == 0 { tq.trailing_zeros() as i32 } else { -1 }, tq }
    }
    /// floor(v / (tile * 8)).
    #[inline(always)]
    pub fn of(&self, v: i32) -> i32 {
        if self.sh >= 0 { v >> self.sh } else { let d = v.wrapping_div(self.tq); if (v % self.tq) < 0 { d - 1 } else { d } }
    }
    #[inline(always)]
    pub unsafe fn of4(&self, v: v128) -> v128 {
        if self.sh >= 0 {
            i32x4_shr(v, self.sh as u32)
        } else {
            i32x4_trunc_sat_f32x4(f32x4_floor(f32x4_div(f32x4_convert_i32x4(v), f32x4_splat(self.tq as f32))))
        }
    }
}
/// Eighths as pixels.
#[inline(always)]
fn pxf(v: i32) -> f32 {
    v as f32 * 0.125
}

#[inline(always)]
pub(crate) fn job_range(chunk: i32, per: i32, n: i32) -> (usize, usize) { job(chunk, per, n) }
#[inline(always)]
fn job(chunk: i32, per: i32, n: i32) -> (usize, usize) {
    let a = (chunk.max(0) as i64 * per.max(0) as i64).min(n.max(0) as i64) as usize;
    let b = (a as i64 + per.max(0) as i64).min(n.max(0) as i64) as usize;
    (a, b)
}

// =====================================================================
// THE UNIT INDEX (chunk.js spatialIndexPrebuild / _spatialIndexRebuildParallel)
// =====================================================================

/// SIM_KERNEL_INDEX_KEYS: per units index its chunk (every unit not dead, by
/// the tile it stands on, clamped to the map; else nChunks) and that tile's
/// area (none: A). A units index without a slot sets ix.bad.
/// Arrays: ix.slots, unit.x, unit.y, unit.dead, ix.agrid, ix.keys, ix.areas, ix.bad.
/// P: [0] units, [1] per job, [2] chunks, [3] areas, [9] tile, [10] W, [11] H,
/// [12] chunk size, [13] chunks across.
#[no_mangle]
pub unsafe extern "C" fn k_ix_keys(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (sl, xs, ys, dead, ag) = (k.p::<i32>(0), k.p::<i32>(1), k.p::<i32>(2), k.p::<u8>(3), k.p::<i32>(4));
    let (keys, areas, bad) = (k.p::<i32>(5), k.p::<i32>(6), k.p::<i32>(7));
    // (Per row its key and slot packed, key high ([8]: the index's radix
    // passes carry them, k_ixr_*; null: none).)
    let pk = k.p::<u64>(8);
    let (n, per, nch, na) = (k.i(0), k.i(1), k.i(2), k.i(3));
    let tq = TileQ::new(k.f(9));
    let (gw, gh, cs, cw) = (k.i(10), k.i(11), k.i(12), k.i(13));
    let (i0, i1) = job(chunk, per, n);
    for i in i0..i1 {
        let si = g(sl, i);
        if si < 0 {
            s(keys, i, nch);
            if !areas.is_null(){s(areas, i, na);}
            s(bad, 0, 1);
            continue;
        }
        let su = si as usize;
        if g(dead, su) != 0 {
            s(keys, i, nch);
            if !pk.is_null() { s(pk, i, ((nch as u32 as u64) << 32) | si as u32 as u64); }
            if !areas.is_null(){s(areas, i, na);}
            continue;
        }
        let gx = tq.of(g(xs, su)).max(0).min(gw - 1);
        let gy = tq.of(g(ys, su)).max(0).min(gh - 1);
        let key = if cs == 1 { gy * gw + gx } else { idiv(gy, cs) * cw + idiv(gx, cs) };
        let key = if key >= 0 && key < nch { key } else { nch };
        s(keys, i, key);
        if !pk.is_null() { s(pk, i, ((key as u32 as u64) << 32) | si as u32 as u64); }
        if !areas.is_null(){
            let ar = g(ag, (gy * gw + gx) as usize);
            s(areas, i, if ar >= 0 && ar < na { ar } else { na });
        }
    }
}

#[inline(always)]
pub(crate) fn floorf(v: f32) -> f32 {
    let t = v as i32 as f32;
    if v.is_nan() { v } else if t > v { t - 1.0 } else { t }
}

/// The first position in [lo, hi) whose key is at least kk (keys sorted).
#[inline(always)]
unsafe fn lb_i32(v: *const i32, mut lo: usize, mut hi: usize, kk: i32) -> usize {
    while lo < hi {
        let m = (lo + hi) >> 1;
        if *v.add(m) < kk { lo = m + 1; } else { hi = m; }
    }
    lo
}
#[inline(always)]
unsafe fn lb_u64(v: *const u64, mut lo: usize, mut hi: usize, kk: u64) -> usize {
    while lo < hi {
        let m = (lo + hi) >> 1;
        if *v.add(m) < kk { lo = m + 1; } else { hi = m; }
    }
    lo
}
/// SIM_KERNEL_IXR_HIST (a pass of the index's stable radix sort, per
/// partition of P[1] entries): the 8-bit digit counts of the packed entries'
/// keys (k_ix_keys pk: key high, slot low) at ix.rhist[part * 256..].
/// Arrays: ix.pkA, ix.pkB, ix.rhist. P: [0] entries, [1] partition, [2]
/// shift (of the key), [4] flip (input B).
#[no_mangle]
pub unsafe extern "C" fn k_ixr_hist(a: u32, chunk: i32) {
    let k = K::new(waddr(a) as *const i32);
    let (pa, pb, hist) = (k.p::<u64>(0), k.p::<u64>(1), k.p::<i32>(2));
    let shift = 32 + (k.i(2) & 31) as u32;
    let input = if k.i(4) != 0 { pb } else { pa };
    let hh = hist.add(chunk as usize * 256);
    let mut h = [0i32; 256];
    let (i0, i1) = job(chunk, k.i(1), k.i(0));
    for i in i0..i1 {
        let d = ((g(input, i) >> shift) & 255) as usize;
        *h.get_unchecked_mut(d) += 1;
    }
    for d in 0..256 { s(hh, d, *h.get_unchecked(d)); }
}

/// SIM_KERNEL_IXR_SCATTER: a partition's packed entries to their cursors
/// (ix.rhist after SIM_KERNEL_IXR_PREFIX), in order: stable. Arrays and P as
/// IXR_HIST; output the other array.
#[no_mangle]
pub unsafe extern "C" fn k_ixr_scatter(a: u32, chunk: i32) {
    let k = K::new(waddr(a) as *const i32);
    let (pa, pb, hist) = (k.p::<u64>(0), k.p::<u64>(1), k.p::<i32>(2));
    let shift = 32 + (k.i(2) & 31) as u32;
    let (input, output) = if k.i(4) != 0 { (pb, pa) } else { (pa, pb) };
    let hh = hist.add(chunk as usize * 256);
    let mut cur = [0i32; 256];
    for d in 0..256 { *cur.get_unchecked_mut(d) = g(hh, d); }
    let (i0, i1) = job(chunk, k.i(1), k.i(0));
    for i in i0..i1 {
        let v = g(input, i);
        let d = ((v >> shift) & 255) as usize;
        let at = *cur.get_unchecked(d);
        *cur.get_unchecked_mut(d) = at + 1;
        s(output, at as usize, v);
    }
}

/// SIM_KERNEL_INDEX_BUILD (blocks of positions): the index from the packed
/// entries sorted by key (k_ix_keys, k_ixr_*; the rows are by id ascending
/// and the sort stable: a key's entries are by id). A job takes the runs (a
/// key's positions) that start in its block, whole: their entries (slot,
/// key), the key's start, stamp and count, and (P[16] 1) the tile's owner
/// bits; the first position past the valid keys into ix.listed[0] (kept at
/// the entries' count when there is none). P[17] 1: the entries' ids too
/// (ix.eid, the builds by changes read them).
/// Arrays: [0] the sorted entries, sep.eslot, sep.ekey, ix.start, ix.stamp,
/// ix.listed, ix.cnt, unit.owner, ix.omask, ix.eid, unit.id.
/// P: [0] entries, [1] per job, [2] chunks, [15] epoch, [16] masks, [17] ids.
#[no_mangle]
pub unsafe extern "C" fn k_ix_build(a: u32, chunk: i32) {
    let k = K::new(waddr(a) as *const i32);
    let (pk, es, ek, start, stamp, listed, cnt) = (k.p::<u64>(0), k.p::<i32>(1), k.p::<i32>(2), k.p::<i32>(3), k.p::<i32>(4), k.p::<i32>(5), k.p::<i32>(6));
    let (own, msk, eid, uid) = (k.p::<i8>(7), k.p::<u8>(8), k.p::<i32>(9), k.p::<i32>(10));
    let (n, lim, ep) = (k.i(0).max(0) as usize, k.i(2), k.i(15));
    let masks = k.i(16) == 1 && !msk.is_null() && !own.is_null();
    let ids = k.i(17) == 1 && !eid.is_null() && !uid.is_null();
    let (i0, i1) = job(chunk, k.i(1), n as i32);
    let key_at = |p: usize| -> i32 { (g(pk, p) >> 32) as u32 as i32 };
    let mut p = i0;
    // (A run from the block before: its starter's.)
    if p > 0 && p < i1 { let k0 = key_at(p - 1); while p < i1 && key_at(p) == k0 { p += 1; } }
    while p < i1 {
        let kk = key_at(p);
        // (Past the valid keys (one key, the chunks' count): sorted last.)
        if kk >= lim || kk < 0 { s(listed, 0, p as i32); break; }
        let mut e = p;
        let mut m = 0u32;
        while e < n {
            let v = g(pk, e);
            if (v >> 32) as u32 as i32 != kk { break; }
            let sv = v as u32 as i32;
            s(es, e, sv);
            s(ek, e, kk);
            if masks { let o = g(own, sv as usize) as i32; m |= if o >= 0 && o < 8 { 1 << o } else { 0xFF }; }
            if ids { s(eid, e, g(uid, sv as usize)); }
            e += 1;
        }
        s(start, kk as usize, p as i32);
        s(stamp, kk as usize, ep);
        s(cnt, kk as usize, (e - p) as i32);
        if masks { s(msk, kk as usize, m as u8); }
        p = e;
    }
}

/// SIM_KERNEL_TILE_OWNERS: per tile of the unit index its owners' bits
/// (ix.omask: bit p for player p, 0xFF for owners past 7). A job owns the
/// runs that start in its range. Arrays: sep.eslot, sep.ekey, unit.owner,
/// ix.omask, ix.listed. P: [0] entries, [1] per job, [2] 1: ix.listed[0].
#[no_mangle]
pub unsafe extern "C" fn k_tile_owners(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (es, ek, own, msk, listed) = (k.p::<i32>(0), k.p::<i32>(1), k.p::<i8>(2), k.p::<u8>(3), k.p::<i32>(4));
    let n = if k.i(2) == 1 { g(listed, 0) } else { k.i(0) };
    let nu = n.max(0) as usize;
    let (e0, e1) = job(chunk, k.i(1), n);
    for e in e0..e1 {
        let kk = g(ek, e);
        if e > 0 && g(ek, e - 1) == kk {
            continue;
        }
        let mut m = 0u32;
        let mut gi = e;
        while gi < nu && g(ek, gi) == kk {
            let q = g(es, gi);
            if q >= 0 {
                let o = g(own, q as usize) as i32;
                m |= if o >= 0 && o < 8 { 1 << o } else { 0xFF };
            }
            gi += 1;
        }
        s(msk, kk as usize, m as u8);
    }
}

// ---- The index by its changes (SIM_KERNEL_IXD_*; chunk.js spatialIndexPrebuild) ----
// The same index as a full build (entries by (chunk, units index), units ids
// rising with the units index), made from the last one: per slot the key, id
// and owner it is listed with (ixd.k: -1 none), a scan of the slots for those
// that differ now (a chunk of their own, alive or not, another unit), their
// old entries struck and their new ones sorted in by bands of chunks in one
// streaming pass, which writes the chunk ranges too (FILL and RUNS's work).
// Per tick ~1% of units change chunks: no pass over the entries reads another
// array at random.
// Arrays: 0 unit.live, 1 unit.dead, 2 unit.x, 3 unit.y, 4 unit.id,
// 5 unit.owner, 6 ixd.k, 7 ixd.id, 8 ixd.own, 9 sep.eslot, 10 sep.ekey,
// 11 ix.eid, 12 ix.start, 13 ix.cnt, 14 ix.stamp, 15 ixd.gone (per last
// entry), 16 ixd.dirty (per slot: each scan job's at its base), 17 ixd.plan,
// 18 ixd.ik (u64 (chunk << 32 | id) per insert), 19 ixd.is (its slot),
// 20 ixd.es2, 21 ixd.ek2, 22 ixd.eid2 (the new entries), 23 ix.listed,
// 24 ix.omask (optional), 25 ixd.touch (chunks whose owners to redo).
// P: [0] slots, [1] slots a scan job UJ, [2] chunks, [3] last entries,
// [4] epoch, [5] last epoch, [6] tile, [7] W, [8] H, [9] bands B,
// [10] chunks a band KB, [11] scan jobs J, [12] owner masks (1), [13]
// entries a copy job, [14] chunk size, [15] chunks across, [16] room for
// inserts (ixd.ik / ixd.is; ixd.touch twice that).
// ixd.plan: dirty[J], then m (inserts), new entries, touched, bad, then
// oldP[B + 1], insQ[B + 1], outO[B + 1], removed[B].
struct Ixd {
    n: usize,
    uj: usize,
    nch: i32,
    prev: usize,
    ep: i32,
    pep: i32,
    b: usize,
    kb: i32,
    j: usize,
}
#[inline(always)]
unsafe fn ixd(k: &K) -> Ixd {
    Ixd { n: k.i(0).max(0) as usize, uj: k.i(1).max(1) as usize, nch: k.i(2), prev: k.i(3).max(0) as usize, ep: k.i(4), pep: k.i(5),
        b: k.i(9).max(1) as usize, kb: k.i(10).max(1), j: k.i(11).max(0) as usize }
}
/// A slot's chunk now (-1: not listed: not in use or dead).
#[inline(always)]
unsafe fn ixd_key(k: &K, tq: &TileQ, sv: usize) -> i32 {
    let (live, dead, xs, ys) = (k.p::<u8>(0), k.p::<u8>(1), k.p::<i32>(2), k.p::<i32>(3));
    if g(live, sv) == 0 || g(dead, sv) != 0 {
        return -1;
    }
    let (gw, gh, cs, cw) = (k.i(7), k.i(8), k.i(14), k.i(15));
    let gx = tq.of(g(xs, sv)).max(0).min(gw - 1);
    let gy = tq.of(g(ys, sv)).max(0).min(gh - 1);
    let key = if cs == 1 { gy * gw + gx } else { idiv(gy, cs) * cw + idiv(gx, cs) };
    if key >= 0 && key < k.i(2) { key } else { -1 }
}
/// SIM_KERNEL_IXD_SCAN: block `chunk` of slots: those listed otherwise than
/// they are now (chunk, unit, owner), at ixd.dirty[block * UJ..]; the count.
#[no_mangle]
pub unsafe extern "C" fn k_ixd_scan(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let m = ixd(&k);
    let jb = chunk.max(0) as usize;
    if jb >= m.j {
        return;
    }
    let (uid, own, ik, iid, iown, dirty, plan) = (k.p::<i32>(4), k.p::<i8>(5), k.p::<i32>(6), k.p::<i32>(7), k.p::<i8>(8), k.p::<i32>(16), k.p::<i32>(17));
    let tq = TileQ::new(k.f(6));
    let s0 = (jb * m.uj).min(m.n);
    let s1 = (s0 + m.uj).min(m.n);
    let mut c = 0usize;
    for sv in s0..s1 {
        let key = ixd_key(&k, &tq, sv);
        let was = g(ik, sv);
        if key != was || (key >= 0 && (g(uid, sv) != g(iid, sv) || g(own, sv) != g(iown, sv))) {
            s(dirty, s0 + c, sv as i32);
            c += 1;
        }
    }
    s(plan, jb, c as i32);
}
/// Heapsort of u64 keys (distinct) with an i32 payload each.
unsafe fn heapsort_u64_with(v: *mut u64, w: *mut i32, n: usize) {
    if n < 2 {
        return;
    }
    let sift = |v: *mut u64, w: *mut i32, mut root: usize, end: usize| {
        loop {
            let mut c = 2 * root + 1;
            if c >= end {
                break;
            }
            if c + 1 < end && *v.add(c + 1) > *v.add(c) {
                c += 1;
            }
            if *v.add(root) >= *v.add(c) {
                break;
            }
            core::ptr::swap(v.add(root), v.add(c));
            core::ptr::swap(w.add(root), w.add(c));
            root = c;
        }
    };
    let mut i = n / 2;
    while i > 0 {
        i -= 1;
        sift(v, w, i, n);
    }
    let mut end = n;
    while end > 1 {
        end -= 1;
        core::ptr::swap(v, v.add(end));
        core::ptr::swap(w, w.add(end));
        sift(v, w, 0, end);
    }
}
/// The same sort by an LSD radix (11 bits a pass, only the key bits in use:
/// the unit id below, the chunk above), through scratch arrays of the same
/// size; the keys are distinct, so the order is the one the heapsort gives.
unsafe fn radix_sort_u64_with(v: *mut u64, w: *mut i32, tv: *mut u64, tw: *mut i32, n: usize) {
    if n < 2 {
        return;
    }
    let (mut lo_or, mut hi_or) = (0u32, 0u32);
    for i in 0..n {
        let x = *v.add(i);
        lo_or |= x as u32;
        hi_or |= (x >> 32) as u32;
    }
    let (lo_bits, hi_bits) = (32 - lo_or.leading_zeros(), 32 - hi_or.leading_zeros());
    let (mut src_v, mut src_w, mut dst_v, mut dst_w) = (v, w, tv, tw);
    let mut counts = [0u32; 2048];
    let mut shift = 0u32;
    while shift < lo_bits + hi_bits {
        // (The id's bits first, then the chunk's, at bit 32 and up.)
        let sh = if shift < lo_bits { shift } else { 32 + (shift - lo_bits) };
        let width = if shift < lo_bits { (lo_bits - shift).min(11) } else { (lo_bits + hi_bits - shift).min(11) };
        let mask = (1u64 << width) - 1;
        for c in counts.iter_mut().take(1usize << width) {
            *c = 0;
        }
        for i in 0..n {
            *counts.get_unchecked_mut(((*src_v.add(i) >> sh) & mask) as usize) += 1;
        }
        let mut acc = 0u32;
        for c in counts.iter_mut().take(1usize << width) {
            let t = *c;
            *c = acc;
            acc += t;
        }
        for i in 0..n {
            let x = *src_v.add(i);
            let d = ((x >> sh) & mask) as usize;
            let p = *counts.get_unchecked(d) as usize;
            *counts.get_unchecked_mut(d) += 1;
            *dst_v.add(p) = x;
            *dst_w.add(p) = *src_w.add(i);
        }
        core::mem::swap(&mut src_v, &mut dst_v);
        core::mem::swap(&mut src_w, &mut dst_w);
        shift += width;
    }
    if src_v != v {
        core::ptr::copy_nonoverlapping(src_v, v, n);
        core::ptr::copy_nonoverlapping(src_w, w, n);
    }
}
/// SIM_KERNEL_IXD_APPLY (one job): the changed slots' old entries struck
/// (ixd.gone stamped), their new ones sorted (ixd.ik / ixd.is), the slots'
/// listing updated, the chunks touched listed; each band's place.
#[no_mangle]
pub unsafe extern "C" fn k_ixd_apply(a: u32, _chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let m = ixd(&k);
    let (uid, own, ik, iid, iown) = (k.p::<i32>(4), k.p::<i8>(5), k.p::<i32>(6), k.p::<i32>(7), k.p::<i8>(8));
    let (es, ek, start, cnt, stamp, gone, dirty, plan) = (k.p::<i32>(9), k.p::<i32>(10), k.p::<i32>(12), k.p::<i32>(13), k.p::<i32>(14), k.p::<i32>(15), k.p::<i32>(16), k.p::<i32>(17));
    let (ins_k, ins_s, listed, touch) = (k.p::<u64>(18), k.p::<i32>(19), k.p::<i32>(23), k.p::<i32>(25));
    let tq = TileQ::new(k.f(6));
    let (j, bn) = (m.j, m.b);
    let (o_m, o_new, o_touch, o_bad) = (j, j + 1, j + 2, j + 3);
    let (o_old, o_ins, o_out, o_rem) = (j + 4, j + 5 + bn, j + 6 + 2 * bn, j + 7 + 3 * bn);
    for b in 0..bn {
        s(plan, o_rem + b, 0);
    }
    let (mut mi, mut t, mut bad) = (0usize, 0usize, 0i32);
    // (Inserts and touched chunks have room for P[16] and twice that: more
    // changes than that, a full build instead.)
    let room = k.i(16).max(0) as usize;
    let mut total = 0usize;
    for jb in 0..j {
        total += g(plan, jb).max(0) as usize;
    }
    if total > room {
        s(plan, o_bad, 1);
        s(plan, o_new, 0);
        s(plan, o_touch, 0);
        s(plan, o_m, 0);
        for b in 0..=bn {
            s(plan, o_old + b, 0);
            s(plan, o_ins + b, 0);
            s(plan, o_out + b, 0);
        }
        return;
    }
    for jb in 0..j {
        let base = jb * m.uj;
        for c in 0..g(plan, jb).max(0) as usize {
            let sv = g(dirty, base + c) as usize;
            let was = g(ik, sv);
            if was >= 0 {
                let mut found = false;
                if was < m.nch && g(stamp, was as usize) == m.pep {
                    let p0 = g(start, was as usize).max(0) as usize;
                    let p1 = (p0 + g(cnt, was as usize).max(0) as usize).min(m.prev);
                    for p in p0..p1 {
                        if g(es, p) == sv as i32 {
                            s(gone, p, m.ep);
                            found = true;
                            break;
                        }
                    }
                }
                if found {
                    let b = ((was / m.kb) as usize).min(bn - 1);
                    s(plan, o_rem + b, g(plan, o_rem + b) + 1);
                    s(touch, t, was);
                    t += 1;
                } else {
                    bad = 1;
                }
            }
            let key = ixd_key(&k, &tq, sv);
            if key >= 0 {
                s(ins_k, mi, ((key as u32 as u64) << 32) | g(uid, sv) as u32 as u64);
                s(ins_s, mi, sv as i32);
                mi += 1;
                s(touch, t, key);
                t += 1;
            }
            s(ik, sv, key);
            s(iid, sv, g(uid, sv));
            s(iown, sv, g(own, sv));
        }
    }
    let (tmp_k, tmp_s) = (k.p::<u64>(26), k.p::<i32>(27));
    if !tmp_k.is_null() && !tmp_s.is_null() {
        radix_sort_u64_with(ins_k, ins_s, tmp_k, tmp_s, mi);
    } else {
        heapsort_u64_with(ins_k, ins_s, mi);
    }
    // (Each band: its last entries, inserts, place.)
    let mut acc = 0i32;
    for b in 0..=bn {
        let k0 = (b as i64 * m.kb as i64).min(m.nch as i64) as i32;
        let p = lb_i32(ek, 0, m.prev, k0);
        let q = lb_u64(ins_k, 0, mi, (k0 as u32 as u64) << 32);
        s(plan, o_old + b, p as i32);
        s(plan, o_ins + b, q as i32);
        if b > 0 {
            acc += (p as i32 - g(plan, o_old + b - 1)) - g(plan, o_rem + b - 1) + (q as i32 - g(plan, o_ins + b - 1));
        }
        s(plan, o_out + b, acc);
    }
    s(plan, o_m, mi as i32);
    s(plan, o_new, acc);
    s(plan, o_touch, t as i32);
    s(plan, o_bad, bad);
    s(listed, 0, acc);
}
/// SIM_KERNEL_IXD_MERGE: band `chunk`: its last entries not struck and its
/// inserts, by (chunk, id), into ixd.es2 / ek2 / eid2 at its place; each of
/// its chunks' range (ix.start, ix.cnt, ix.stamp).
#[no_mangle]
pub unsafe extern "C" fn k_ixd_merge(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let m = ixd(&k);
    let b = chunk.max(0) as usize;
    if b >= m.b {
        return;
    }
    let (es, ek, eid, start, cnt, stamp, gone, plan) = (k.p::<i32>(9), k.p::<i32>(10), k.p::<i32>(11), k.p::<i32>(12), k.p::<i32>(13), k.p::<i32>(14), k.p::<i32>(15), k.p::<i32>(17));
    let (ins_k, ins_s, es2, ek2, eid2) = (k.p::<u64>(18), k.p::<i32>(19), k.p::<i32>(20), k.p::<i32>(21), k.p::<i32>(22));
    let (j, bn) = (m.j, m.b);
    let (o_old, o_ins, o_out) = (j + 4, j + 5 + bn, j + 6 + 2 * bn);
    let (mut p, pe) = (g(plan, o_old + b) as usize, g(plan, o_old + b + 1) as usize);
    let (mut q, qe) = (g(plan, o_ins + b) as usize, g(plan, o_ins + b + 1) as usize);
    let mut o = g(plan, o_out + b) as usize;
    let mut last = -1i32;
    loop {
        while p < pe && g(gone, p) == m.ep {
            p += 1;
        }
        let (sv, key, id);
        if p < pe && (q >= qe || (((g(ek, p) as u32 as u64) << 32) | g(eid, p) as u32 as u64) < g(ins_k, q)) {
            sv = g(es, p);
            key = g(ek, p);
            id = g(eid, p);
            p += 1;
        } else if q < qe {
            let v = g(ins_k, q);
            sv = g(ins_s, q);
            key = (v >> 32) as i32;
            id = (v & 0xFFFF_FFFF) as u32 as i32;
            q += 1;
        } else {
            break;
        }
        s(es2, o, sv);
        s(ek2, o, key);
        s(eid2, o, id);
        if key != last {
            if last >= 0 {
                s(cnt, last as usize, o as i32 - g(start, last as usize));
            }
            s(start, key as usize, o as i32);
            s(stamp, key as usize, m.ep);
            last = key;
        }
        o += 1;
    }
    if last >= 0 {
        s(cnt, last as usize, o as i32 - g(start, last as usize));
    }
}
/// SIM_KERNEL_IXD_COPY: block `chunk` of the new entries into place
/// (sep.eslot, sep.ekey, ix.eid: what the queries and kernels read).
#[no_mangle]
pub unsafe extern "C" fn k_ixd_copy(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let m = ixd(&k);
    let (es, ek, eid, plan, es2, ek2, eid2) = (k.p::<i32>(9), k.p::<i32>(10), k.p::<i32>(11), k.p::<i32>(17), k.p::<i32>(20), k.p::<i32>(21), k.p::<i32>(22));
    let n = g(plan, m.j + 1);
    let (e0, e1) = job(chunk, k.i(13), n);
    if e1 > e0 {
        core::ptr::copy_nonoverlapping(es2.add(e0), es.add(e0), e1 - e0);
        core::ptr::copy_nonoverlapping(ek2.add(e0), ek.add(e0), e1 - e0);
        core::ptr::copy_nonoverlapping(eid2.add(e0), eid.add(e0), e1 - e0);
    }
}
/// SIM_KERNEL_IXD_OWNERS (one job): the owner bits (ix.omask) of the chunks
/// the changes touched, from the new entries (as k_tile_owners).
#[no_mangle]
pub unsafe extern "C" fn k_ixd_owners(a: u32, _chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let m = ixd(&k);
    let (own, es, start, cnt, stamp, plan, msk, touch) = (k.p::<i8>(5), k.p::<i32>(9), k.p::<i32>(12), k.p::<i32>(13), k.p::<i32>(14), k.p::<i32>(17), k.p::<u8>(24), k.p::<i32>(25));
    if msk.is_null() {
        return;
    }
    // (A chunk is listed once a change: redone once, its mask the same.)
    let done = k.p::<i32>(28);
    if !done.is_null() {
        core::ptr::write_bytes(done, 0, m.nch.max(0) as usize);
    }
    for t in 0..g(plan, m.j + 2).max(0) as usize {
        let kk = g(touch, t);
        if kk < 0 || kk >= m.nch || g(stamp, kk as usize) != m.ep {
            continue;
        }
        if !done.is_null() {
            if g(done, kk as usize) != 0 {
                continue;
            }
            s(done, kk as usize, 1);
        }
        let p0 = g(start, kk as usize).max(0) as usize;
        let p1 = p0 + g(cnt, kk as usize).max(0) as usize;
        let mut mm = 0u32;
        for p in p0..p1 {
            let q = g(es, p);
            if q >= 0 {
                let o = g(own, q as usize) as i32;
                mm |= if o >= 0 && o < 8 { 1 << o } else { 0xFF };
            }
        }
        s(msk, kk as usize, mm as u8);
    }
}
/// SIM_KERNEL_PV_MARKS: block `chunk` of slots (P[1] a block, P[0] slots):
/// a slot whose visible state changed since its last mark (made or gone,
/// moved this tick (x, y against the tick-start x0, y0: prevX holds a
/// stopped unit's last step), its energy, owner, command or level changed, an attack
/// flash, a status or attack timer, a fire target) gets the tick (P[2]) in
/// unit.pvAt and its values in pvId / pvE / pvO / pvC / pvL. Arrays: unit.live,
/// dead, id, x, y, x0, y0, energy, owner, commandState, effectiveLevel,
/// attackFlash, stIx, tmOn, cmMode, pvAt, pvE, pvO, pvC, pvL, pvId, vx, vy,
/// pvV (bit 0 a velocity, bit 1 an attack flash at the mark: their ends are
/// changes too), ?unit.mvTgX, ?unit.mvTgY, ?unit.pvOD: with them, the
/// slot's order destination for the presentation (unit.pvOD, the reader's
/// frame orderDest: (tile + 1) of its issued target while it moves, its
/// negative while it attack-moves, 0 else; P[3] grid width, P[4] tile), a
/// change of it a change too (the JavaScript's metadata pass over every unit
/// showed an army's new orders tens of seconds late at millions of units).
#[no_mangle]
pub unsafe extern "C" fn k_pv_marks(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (live, dead, id, xs, ys, pxs, pys) = (k.p::<u8>(0), k.p::<u8>(1), k.p::<i32>(2), k.p::<i32>(3), k.p::<i32>(4), k.p::<i32>(5), k.p::<i32>(6));
    let (en, own, cmd, lvl, fl, st, tm, cm) = (k.p::<f32>(7), k.p::<i8>(8), k.p::<u8>(9), k.p::<i8>(10), k.p::<u8>(11), k.p::<i32>(12), k.p::<u8>(13), k.p::<u8>(14));
    // (unit.pvS: a signature of what it showed at its last mark (id, energy, owner, command, level), bit 31 whether it moved
    // then; its values are only compared: 4 bytes a slot instead of six columns' 13.)
    let (at, sg) = (k.p::<i32>(15), k.p::<u32>(16));
    let (vxs, vys) = (k.p::<f32>(21), k.p::<f32>(22));
    let (tgx, tgy, od) = (k.p::<f32>(24), k.p::<f32>(25), k.p::<i32>(26));
    let (gw, itile) = (k.i(3), 1.0f32 / (k.i(4).max(1) as f32));
    let dest = !tgx.is_null() && !tgy.is_null() && !od.is_null();
    let tick = k.i(2);
    let (s0, s1) = job(chunk, k.i(1), k.i(0));
    // (A slot without a live unit: its signature's low 31 bits are those of id -1 alone, and nothing else counts: sixteen
    // such slots whose marks already hold it are passed over by reading live, dead and pvS only (6 bytes a slot, not ~30).)
    let empty31 = { let mut h = (-1i32) as u32 ^ 0x9e37_79b9; h ^= h >> 16; h = h.wrapping_mul(0x7feb352d); h ^= h >> 15; h = h.wrapping_mul(0x846ca68b); (h ^ (h >> 16)) & 0x7fff_ffff };
    let (e31, m31, z16) = (u32x4_splat(empty31), u32x4_splat(0x7fff_ffff), i8x16_splat(0));
    let mut sv = s0;
    while sv < s1 {
        if sv & 15 == 0 && sv + 16 <= s1 {
            let al = v128_andnot(i8x16_ne(v128_load(live.add(sv) as *const v128), z16), i8x16_ne(v128_load(dead.add(sv) as *const v128), z16));
            if !v128_any_true(al) {
                let p = sg.add(sv) as *const v128;
                let same = v128_and(v128_and(i32x4_eq(v128_and(v128_load(p), m31), e31), i32x4_eq(v128_and(v128_load(p.add(1)), m31), e31)),
                    v128_and(i32x4_eq(v128_and(v128_load(p.add(2)), m31), e31), i32x4_eq(v128_and(v128_load(p.add(3)), m31), e31)));
                if i32x4_all_true(same) { sv += 16; continue; }
            }
        }
        // Four slots at once: the signatures (the same mixing in i32 lanes), the change tests as masks; the order
        // destination's code and the writes per lane.
        if sv & 3 == 0 && sv + 4 <= s1 {
            let u8x4 = |p: *const u8| u32x4_extend_low_u16x8(u16x8_extend_low_u8x16(v128_load32_zero(p as *const u32)));
            let fin4 = |mut h: v128| { h = v128_xor(h, u32x4_shr(h, 16)); h = i32x4_mul(h, u32x4_splat(0x7feb352d)); h = v128_xor(h, u32x4_shr(h, 15));
                h = i32x4_mul(h, u32x4_splat(0x846ca68b)); v128_xor(h, u32x4_shr(h, 16)) };
            let z = i32x4_splat(0);
            let alive4 = v128_andnot(i32x4_ne(u8x4(live.add(sv)), z), i32x4_ne(u8x4(dead.add(sv)), z));
            let idv4 = v128_bitselect(v128_load(id.add(sv) as *const v128), i32x4_splat(-1), alive4);
            let vxz = f32x4_ne(v128_load(vxs.add(sv) as *const v128), f32x4_splat(0.0));
            let vyz = f32x4_ne(v128_load(vys.add(sv) as *const v128), f32x4_splat(0.0));
            let flz = i32x4_ne(u8x4(fl.add(sv)), z);
            let velany = v128_or(v128_or(vxz, vyz), flz);
            let mut h = fin4(v128_xor(idv4, u32x4_splat(0x9e37_79b9)));
            let h1 = fin4(v128_xor(h, v128_load(en.add(sv) as *const v128)));
            // (Owner as an unsigned byte, the command, the level as a sign-extended 16-bit value.)
            let lv = i32x4_extend_low_i16x8(i16x8_extend_low_i8x16(v128_load32_zero(lvl.add(sv) as *const u32)));
            let ocl = v128_or(v128_or(u8x4(own.add(sv) as *const u8), i32x4_shl(u8x4(cmd.add(sv)), 8)), i32x4_shl(v128_and(lv, i32x4_splat(0xFFFF)), 16));
            let h2 = fin4(v128_xor(h1, ocl));
            h = v128_bitselect(h2, h, alive4);
            let sig4 = v128_or(v128_and(h, u32x4_splat(0x7fff_ffff)), v128_and(velany, u32x4_splat(0x8000_0000)));
            let old4 = v128_load(sg.add(sv) as *const v128);
            let moved = v128_or(i32x4_ne(v128_load(xs.add(sv) as *const v128), v128_load(pxs.add(sv) as *const v128)),
                i32x4_ne(v128_load(ys.add(sv) as *const v128), v128_load(pys.add(sv) as *const v128)));
            let busy = v128_or(v128_or(moved, i32x4_ne(v128_load(st.add(sv) as *const v128), z)),
                v128_or(i32x4_ne(u8x4(tm.add(sv)), z), i32x4_ne(v128_and(u8x4(cm.add(sv)), i32x4_splat(4)), z)));
            let busy = v128_or(v128_or(busy, velany), i32x4_ne(u32x4_shr(old4, 31), z));
            let ch4 = v128_or(i32x4_ne(v128_and(v128_xor(sig4, old4), u32x4_splat(0x7fff_ffff)), z), v128_and(alive4, busy));
            let (chm, alm) = (i32x4_bitmask(ch4), i32x4_bitmask(alive4));
            let sigs: [u32; 4] = core::mem::transmute(sig4);
            for l in 0..4usize {
                let q = sv + l;
                let mut changed = chm & (1 << l) != 0;
                if dest && alm & (1 << l) != 0 {
                    let c = g(cmd, q);
                    let (x, y) = (g(tgx, q), g(tgy, q));
                    let code = if (c == 1 || c == 2) && x == x && y == y && x >= 0.0 && y >= 0.0 {
                        let t = floorf(y * itile) as i32 * gw + floorf(x * itile) as i32 + 1;
                        if c == 2 { -t } else { t }
                    } else {
                        0
                    };
                    if code != g(od, q) {
                        s(od, q, code);
                        changed = true;
                    }
                }
                if changed {
                    s(at, q, tick);
                    s(sg, q, sigs[l]);
                }
            }
            sv += 4;
            continue;
        }
        let sv_ = sv;
        sv += 1;
        let sv = sv_;
        let alive = g(live, sv) != 0 && g(dead, sv) == 0;
        let idv = if alive { g(id, sv) } else { -1 };
        let lv = g(lvl, sv);
        let li: i16 = lv as i16;
        let vel = (g(vxs, sv) != 0.0 || g(vys, sv) != 0.0) as u8 | (((g(fl, sv) != 0) as u8) << 1);
        let fin = |mut h: u32| { h ^= h >> 16; h = h.wrapping_mul(0x7feb352d); h ^= h >> 15; h = h.wrapping_mul(0x846ca68b); h ^ (h >> 16) };
        let mut h = fin(idv as u32 ^ 0x9e37_79b9);
        if alive {
            h = fin(h ^ g(en, sv).to_bits());
            h = fin(h ^ (g(own, sv) as u8 as u32 | (g(cmd, sv) as u32) << 8 | (li as u16 as u32) << 16));
        }
        let sig = (h & 0x7fff_ffff) | ((vel != 0) as u32) << 31;
        let old = g(sg, sv);
        let mut changed = (sig ^ old) & 0x7fff_ffff != 0
            || (alive && (g(xs, sv) != g(pxs, sv) || g(ys, sv) != g(pys, sv) || g(st, sv) != 0 || g(tm, sv) != 0 || (g(cm, sv) & 4) != 0
                || vel != 0 || old >> 31 != 0));
        if dest && alive {
            let c = g(cmd, sv);
            let (x, y) = (g(tgx, sv), g(tgy, sv));
            let code = if (c == 1 || c == 2) && x == x && y == y && x >= 0.0 && y >= 0.0 {
                let t = floorf(y * itile) as i32 * gw + floorf(x * itile) as i32 + 1;
                if c == 2 { -t } else { t }
            } else {
                0
            };
            if code != g(od, sv) {
                s(od, sv, code);
                changed = true;
            }
        }
        if changed {
            s(at, sv, tick);
            s(sg, sv, sig);
        }
    }
}
/// SIM_KERNEL_IXD_INIT: after a full build, the slots' listing from its
/// entries: P[12] 0: block `chunk` of slots (UJ a block) cleared (-1);
/// 1: block `chunk` of entries (ix.listed[0] of them, UJ a block) recorded
/// at their slots.
#[no_mangle]
pub unsafe extern "C" fn k_ixd_init(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let m = ixd(&k);
    let (own, ik, iid, iown, es, ek, eid, listed) = (k.p::<i8>(5), k.p::<i32>(6), k.p::<i32>(7), k.p::<i8>(8), k.p::<i32>(9), k.p::<i32>(10), k.p::<i32>(11), k.p::<i32>(23));
    if k.i(12) == 0 {
        let (s0, s1) = job(chunk, m.uj as i32, m.n as i32);
        for sv in s0..s1 {
            s(ik, sv, -1);
        }
        return;
    }
    let (e0, e1) = job(chunk, m.uj as i32, g(listed, 0));
    for p in e0..e1 {
        let sv = g(es, p);
        if sv < 0 {
            continue;
        }
        let su = sv as usize;
        s(ik, su, g(ek, p));
        s(iid, su, g(eid, p));
        s(iown, su, g(own, su));
    }
}

#[inline(always)]
unsafe fn atomic_add(p: *mut i32, i: usize, v: i32) {
    (*(p.add(i) as *const core::sync::atomic::AtomicI32)).fetch_add(v, core::sync::atomic::Ordering::Relaxed);
}

/// SIM_KERNEL_SP_COUNTS: the movement and separation kernels' chunk moves
/// (unit.spMvOwn: owner + 1, from spMvOld to spMvNew) into the counts: the
/// owner's total per chunk (ix.complex), per 8x8 block (ix.bcount, the
/// moves between blocks) and its type's per type block (spatial.types).
/// Atomic integer adds (chunks are shared between slots).
/// Arrays: unit.spMvOld, unit.spMvNew, unit.spMvOwn, unit.spType, ix.complex,
/// ix.bcount, spatial.types. P: [0] slots, [1] per job, [2] players, [3]
/// stride per chunk, [4] stride per player, [5] chunks wide, [6] blocks
/// wide, [7] block size, [8] unit types, [9] type blocks wide, [10] type
/// block size, [11] ix.bcount's length.
#[no_mangle]
pub unsafe extern "C" fn k_sp_counts(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (mvo, mvn, mvw, spty, cx, bcn, tc) = (k.p::<i32>(0), k.p::<i32>(1), k.p::<i8>(2), k.p::<i16>(3), k.p::<i32>(4), k.p::<i32>(5), k.p::<i32>(6));
    let (np, sc, sp, cw, bw, bs, nt, tw, tb) = (k.i(2), k.i(3), k.i(4), k.i(5), k.i(6), k.i(7), k.i(8), k.i(9), k.i(10));
    let nb = k.i(11);
    let ts = np * nt;
    let (s0, s1) = job(chunk, k.i(1), k.i(0));
    // (Sixteen slots at a time without a move: the common case.)
    let mut q = s0;
    while q < s1 {
        if q + 16 <= s1 && !v128_any_true(v128_load(mvw.add(q) as *const v128)) {
            q += 16;
            continue;
        }
        let w = g(mvw, q) as i32;
        if w == 0 {
            q += 1;
            continue;
        }
        s(mvw, q, 0);
        let owner = w - 1;
        if !(owner < np) {
            q += 1;
            continue;
        }
        let ty = g(spty, q) as i32;
        let (ko, kn) = (g(mvo, q), g(mvn, q));
        atomic_add(cx, (ko * sc + owner * sp) as usize, -1);
        atomic_add(cx, (kn * sc + owner * sp) as usize, 1);
        let (oy, ny) = (idiv(ko, cw), idiv(kn, cw));
        let (ox, nx) = (ko - oy * cw, kn - ny * cw);
        let bo = (idiv(oy, bs) * bw + idiv(ox, bs)) * np + owner;
        let bn = (idiv(ny, bs) * bw + idiv(nx, bs)) * np + owner;
        if bo != bn {
            if bo >= 0 && bo < nb { atomic_add(bcn, bo as usize, -1); }
            if bn >= 0 && bn < nb { atomic_add(bcn, bn as usize, 1); }
        }
        if ty >= 0 {
            let to = (idiv(oy, tb) * tw + idiv(ox, tb)) * ts + owner * nt + ty;
            let tn = (idiv(ny, tb) * tw + idiv(nx, tb)) * ts + owner * nt + ty;
            if to != tn {
                atomic_add(tc, to as usize, -1);
                atomic_add(tc, tn as usize, 1);
            }
        }
        q += 1;
    }
}

/// SIM_KERNEL_STATUS (unit.js statusPrepassRun): per slot holding a unit
/// (unit.live) its tick-start position (x0, y0; with P[4] 1 also the
/// separation's radius, layer and dead), then, alive, its status effects
/// counted down and their damage dealt (units with a status record only:
/// unit.stIx, the fields below by record, lib.rs st_take), death at no
/// energy, its attack timers counted down (tmOn units only). Events (in its
/// record: unit.stEv 1 damage reported, unit.stDt the amount; 2 its watch
/// ended; 4 died): damage over time summed in unit.stAc and reported every P[3]
/// ticks by id or at death, what the unit lost (no more than it had) into
/// its owner's shrine count (st.shr[chunk * P[5] + owner], fixed point
/// P[6]); listed (st.list[chunk * P[1]..], how many at st.count[chunk]):
/// the job's units whose watch ended, and the first P[7] reporting damage
/// (their looks); the rest's events not written. A record whose timers are
/// out, its damage reported and nothing shown goes back to the pool (st.hdr,
/// st.free), its fields zeroed: its tick damages too, which a later status
/// starts from anew.
/// Arrays (in order): unit.live, unit.dead, unit.energy, unit.attackTimer,
/// unit.attackFlash, unit.stTh, unit.stBu, unit.stBd, unit.stPo, unit.stPd,
/// unit.stFr, unit.stId, unit.stWe, unit.stSa, unit.stWa, unit.stEv,
/// unit.stDt, st.count, unit.x, unit.y, unit.x0, unit.y0,
/// unit.workerTransferCooldown, unit.stAc, unit.id, unit.sepD0, unit.sepR0,
/// unit.sepL0, unit.collisionR, unit.r, unit.sepLayer, unit.stIx,
/// unit.tmOn, ?st.list, unit.owner, st.shr, ?unit.atkL, ?unit.wtcL, st.hdr,
/// st.free. P: [0]
/// slots, [1] per job, [2] tick, [3] report period, [4] 1: the separation's
/// copy, [5] owners (shr stride), [6] fixed-point scale, [7] looks a job,
/// [8] the step's base ticks (simDk: timers count them down, damage over
/// time is dealt for those its effect ran; an attack timer running out
/// leaves its carry, unit.atkL, the base ticks the unit stood ready before
/// the step's end, for the shots of its next attack (mv.rs fire); the
/// transfer cooldown's carry, unit.wtcL, comes off its next count down).
/// By slot (a job: P[1] consecutive slots; the list holds slots: what it
/// lists is order-free, the shrine shares are sums): the tick-start copies
/// in bulk (positions, and the separation's dead / radius / layer), then
/// sixteen slots at a time past those with nothing running (no status or
/// attack timer, no damage carried, alive or dead already).
/// Lane l of a u32x4 (l < 4).
#[inline(always)]
fn u32x4_extract_lane_dyn(v: v128, l: usize) -> u32 {
    match l { 0 => u32x4_extract_lane::<0>(v), 1 => u32x4_extract_lane::<1>(v), 2 => u32x4_extract_lane::<2>(v), _ => u32x4_extract_lane::<3>(v) }
}
#[no_mangle]
pub unsafe extern "C" fn k_status(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let live = k.p::<u8>(0);
    let dead = k.p::<u8>(1);
    let en = k.p::<f32>(2);
    let at = k.p::<f32>(3);
    let af = k.p::<u8>(4);
    let th = k.p::<u16>(5);
    let bu = k.p::<u16>(6);
    let bd = k.p::<f32>(7);
    let po = k.p::<u16>(8);
    let pd = k.p::<f32>(9);
    let fr = k.p::<u16>(10);
    let idm = k.p::<f32>(11);
    let we = k.p::<u16>(12);
    let sa = k.p::<u16>(13);
    let wa = k.p::<u16>(14);
    let ev_ = k.p::<u8>(15);
    let dotp = k.p::<f32>(16);
    let cnt = k.p::<i32>(17);
    let (xs, ys, x0, y0) = (k.p::<i32>(18), k.p::<i32>(19), k.p::<i32>(20), k.p::<i32>(21));
    let wtc = k.p::<u16>(22);
    let acc_ = k.p::<f32>(23);
    let uid = k.p::<i32>(24);
    let (sd0, sr0, sl0, cr, rad, lay) = (k.p::<u8>(25), k.p::<f32>(26), k.p::<u8>(27), k.p::<f32>(28), k.p::<f32>(29), k.p::<u8>(30));
    let (on, ton, list) = (k.p::<i32>(31), k.p::<u8>(32), k.p::<i32>(33));
    let (hdr, fre) = (k.p::<i32>(38), k.p::<i32>(39));
    let (own, shr) = (k.p::<i8>(34), k.p::<f64>(35));
    let (atl, wtl) = (k.p::<u8>(36), k.p::<u8>(37));
    let dk = k.i(8).max(1).min(64);
    let (dku, dkf) = (dk as u16, dk as f32);
    let no = k.i(5).max(0) as usize;
    let scale = k.f(6);
    let looks = k.i(7).max(0) as usize;
    let sh = chunk.max(0) as usize * no;
    for o in 0..no {
        s(shr, sh + o, 0.0);
    }
    let mut nl = 0usize;
    let t = k.i(2);
    let per = k.i(3).max(1);
    let sep_copy = k.i(4) == 1;
    let (i0, i1) = job(chunk, k.i(1), k.i(0));
    // The tick-start copies, in bulk (by runs of slabs with units: [40]
    // sl.sfree, P[9] its slabs; an empty slab's slots hold no unit).
    let (sfree, slabs) = (k.p::<u8>(40), k.i(9).max(0) as usize);
    let mut copy = |i0: usize, i1: usize| {
        let n = i1 - i0;
        core::ptr::copy_nonoverlapping(xs.add(i0), x0.add(i0), n);
        core::ptr::copy_nonoverlapping(ys.add(i0), y0.add(i0), n);
        if sep_copy {
            core::ptr::copy_nonoverlapping(lay.add(i0), sl0.add(i0), n);
            core::ptr::copy_nonoverlapping(dead.add(i0), sd0.add(i0), n);
            // Separation covers both the collision radius and visible body.
            let (z, tenth) = (f32x4_splat(0.0), f32x4_splat(0.1));
            let mut q = i0;
            while q + 4 <= i1 {
                let c = v128_load(cr.add(q) as *const v128);
                let r0 = v128_load(rad.add(q) as *const v128);
                let ct = v128_and(f32x4_ne(c, z), f32x4_eq(c, c));
                let rt = v128_and(f32x4_ne(r0, z), f32x4_eq(r0, r0));
                let r = f32x4_max(v128_bitselect(c, tenth, ct), v128_bitselect(r0, tenth, rt));
                v128_store(sr0.add(q) as *mut v128, v128_bitselect(r, tenth, f32x4_gt(r, tenth)));
                q += 4;
            }
            while q < i1 {
                let c = g(cr, q);
                let r = if c != 0.0 && c == c { c } else { let r0 = g(rad, q); if r0 != 0.0 && r0 == r0 { r0 } else { 0.1 } };
                s(sr0, q, r.max(g(rad, q)).max(0.1));
                q += 1;
            }
        }
    };
    if i1 > i0 {
        if sfree.is_null() || slabs == 0 { copy(i0, i1); } else { slab_runs(sfree, slabs, i0, i1, |r0, r1, empty| if !empty { copy(r0, r1); }); }
    }
    let mut n = 0usize;
    let zero16 = i8x16_splat(0);
    let mut q = i0;
    while q < i1 {
        // (Sixteen with no status record and no attack timer running, each
        // alive with energy, dead already, or no unit's: nothing to do.)
        if q + 16 <= i1 {
            let rs = v128_or(v128_or(v128_load(on.add(q) as *const v128), v128_load(on.add(q + 4) as *const v128)),
                v128_or(v128_load(on.add(q + 8) as *const v128), v128_load(on.add(q + 12) as *const v128)));
            let busy = v128_or(rs, v128_load(ton.add(q) as *const v128));
            if !v128_any_true(busy) {
                let lv = v128_load(live.add(q) as *const v128);
                let dd = v128_load(dead.add(q) as *const v128);
                let alive = v128_andnot(i8x16_ne(lv, zero16), i8x16_ne(dd, zero16));
                let am = i8x16_bitmask(alive) as u32;
                let mut quiet = true;
                let mut gq = 0usize;
                while gq < 4 && quiet {
                    let b4 = (am >> (gq * 4)) & 15;
                    if b4 != 0 {
                        let e4 = v128_load(en.add(q + gq * 4) as *const v128);
                        let mk = i32x4_ne(v128_and(i32x4_splat(b4 as i32), i32x4(1, 2, 4, 8)), i32x4_splat(0));
                        let bad = v128_and(mk, v128_not(f32x4_gt(e4, f32x4_splat(0.0))));
                        if v128_any_true(bad) {
                            quiet = false;
                        }
                    }
                    gq += 1;
                }
                if quiet {
                    q += 16;
                    continue;
                }
            }
        }
        // (Four with no status record and no transfer cooldown: alive ones with no energy fall (their event, 4, is
        // not listed: no record), the others' attack timers and flashes counted down, as below, lane by lane.)
        if q + 4 <= i1 && !v128_any_true(v128_load(on.add(q) as *const v128)) && (wtc.add(q) as *const u64).read_unaligned() == 0 {
            let ld = |p: *const u8| u32x4_extend_low_u16x8(u16x8_extend_low_u8x16(v128_load32_zero(p.add(q) as *const u32)));
            let z = i32x4_splat(0);
            let alive = v128_andnot(i32x4_ne(ld(live), z), i32x4_ne(ld(dead), z));
            let e4 = v128_load(en.add(q) as *const v128);
            let le0 = f32x4_le(e4, f32x4_splat(0.0));
            let die = v128_and(alive, le0);
            let act = v128_and(v128_andnot(alive, le0), i32x4_ne(ld(ton), z));
            let (dm, am) = (i32x4_bitmask(die) as u32, i32x4_bitmask(act) as u32);
            if dm != 0 {
                for l in 0..4 { if dm & (1 << l) != 0 { s(dead, q + l, 1); } }
            }
            if am != 0 {
                let a0 = v128_load(at.add(q) as *const v128);
                let pos = f32x4_gt(a0, f32x4_splat(0.0));
                let a1 = f32x4_sub(a0, f32x4_splat(dkf));
                let an = v128_bitselect(a1, a0, v128_and(act, pos));
                v128_store(at.add(q) as *mut v128, an);
                let f0 = ld(af);
                let fd = u32x4_min(f0, u32x4_splat(dk.min(255) as u32));
                let fnew = v128_bitselect(i32x4_sub(f0, fd), f0, act);
                let mut keep = i32x4_bitmask(v128_or(f32x4_gt(an, f32x4_splat(0.0)), i32x4_gt(fnew, z))) as u32;
                for l in 0..4 {
                    if am & (1 << l) == 0 { continue; }
                    let s_ = q + l;
                    s(af, s_, u32x4_extract_lane_dyn(fnew, l) as u8);
                    if dk > 1 && !atl.is_null() {
                        let a = g(at, s_);
                        if u32x4_extract_lane_dyn(pos, l) != 0 {
                            if a <= 0.0 { s(atl, s_, (-a).min((dk - 1) as f32) as u8); keep |= 1 << l; }
                        } else {
                            s(atl, s_, (dk - 1) as u8);
                        }
                    }
                    if keep & (1 << l) == 0 { s(ton, s_, 0); }
                }
            }
            q += 4;
            continue;
        }
        let s_ = q;
        q += 1;
        if g(live, s_) == 0 || g(dead, s_) != 0 {
            continue;
        }
        let mut ev = 0u8;
        let mut dot = 0.0f32;
        // (Its status record: 0 none, the zeros' record.)
        let r = g(on, s_) as usize;
        if r != 0 {
            let mut e = g(en, s_);
            // (A timer's base ticks this step: dk at most, those it had.)
            let th0 = g(th, r);
            if th0 > 0 { s(th, r, th0 - th0.min(dku)); }
            let b0 = g(bu, r);
            if b0 > 0 {
                let n = b0.min(dku);
                s(bu, r, b0 - n);
                let d = g(bd, r);
                if d > 0.0 { let d = if n > 1 { d * n as f32 } else { d }; e -= d; dot += d; ev = 1; }
            }
            let p0 = g(po, r);
            if p0 > 0 {
                let n = p0.min(dku);
                s(po, r, p0 - n);
                let d = g(pd, r);
                if d > 0.0 { let d = if n > 1 { d * n as f32 } else { d }; e -= d; dot += d; ev = 1; }
            }
            // A visual report can retain an otherwise expired status record.
            // Its old damage must not survive until a weaker status starts:
            // report budgets and record allocation differ between peers.
            if b0 <= dku { s(bd, r, 0.0); }
            if p0 <= dku { s(pd, r, 0.0); }
            let (f0, w0) = (g(fr, r), g(we, r));
            if f0 > 0 && w0 > 0 && g(idm, r) > 0.0 {
                let n = f0.min(w0).min(dku);
                let d = if n > 1 { g(idm, r) * 1.5 * n as f32 } else { g(idm, r) * 1.5 };
                e -= d; dot += d; ev = 1;
            }
            if f0 > 0 { s(fr, r, f0 - f0.min(dku)); }
            if f0 <= dku { s(idm, r, 0.0); }
            if w0 > 0 { s(we, r, w0 - w0.min(dku)); }
            let sa0 = g(sa, r);
            if sa0 > 0 { s(sa, r, sa0 - sa0.min(dku)); }
            let wa0 = g(wa, r);
            if wa0 > 0 {
                let w = wa0 - wa0.min(dku);
                s(wa, r, w);
                if w <= 0 { ev |= 2; }
            }
            s(en, s_, e);
        }
        if g(en, s_) <= 0.0 {
            s(dead, s_, 1);
            ev |= 4;
        } else if g(ton, s_) != 0 {
            let a0 = g(at, s_);
            // (Ran out this step: visited at the next too, whose carry is then all of it.)
            let mut ran = false;
            if a0 > 0.0 {
                let a = a0 - dkf;
                s(at, s_, a);
                // (Ran out this step: the base ticks it stood ready since.)
                if dk > 1 && a <= 0.0 && !atl.is_null() {
                    s(atl, s_, (-a).min((dk - 1) as f32) as u8);
                    ran = true;
                }
            } else if dk > 1 && !atl.is_null() {
                // (Ready since before this step, its last attack's or the last step's: all of it, mv.rs fire.)
                s(atl, s_, (dk - 1) as u8);
            }
            let f0 = g(af, s_);
            if f0 > 0 { s(af, s_, f0 - f0.min(dk.min(255) as u8)); }
            let w0 = g(wtc, s_);
            if w0 > 0 {
                if dk > 1 && !wtl.is_null() {
                    let dec = dku + g(wtl, s_) as u16;
                    if w0 <= dec {
                        s(wtl, s_, (dec - w0).min(dku - 1) as u8);
                        s(wtc, s_, 0);
                    } else {
                        s(wtl, s_, 0);
                        s(wtc, s_, w0 - dec);
                    }
                } else {
                    s(wtc, s_, w0 - w0.min(dku));
                }
            }
            if !(ran || g(at, s_) > 0.0 || g(af, s_) > 0 || g(wtc, s_) > 0) {
                s(ton, s_, 0);
            }
        }
        // (Damage held back: only with a record, so r is one where written.)
        let acc = g(acc_, r) + dot;
        ev &= !1;
        if acc > 0.0 && ((ev & 4) != 0 || (if per > 0 { (t as i64 + g(uid, s_) as i64).rem_euclid(per as i64) } else { 0 }) < dk as i64) {
            ev |= 1;
            dot = acc;
            s(acc_, r, 0.0);
        } else if dot != 0.0 {
            s(acc_, r, acc);
        }
        if ev & 1 != 0 {
            // (shrineDamageTaken: the energy after, the amount past it not.)
            let after = g(en, s_) as f64;
            let lost = if after < 0.0 { dot as f64 + after } else { dot as f64 };
            let o = g(own, s_) as i32;
            if lost > 0.0 && o >= 0 && (o as usize) < no {
                *shr.add(sh + o as usize) += round_half_up(lost * scale);
            }
        }
        let shown = ev & 2 != 0 || (ev & 1 != 0 && nl < looks);
        if shown {
            if ev & 2 == 0 {
                nl += 1;
            }
            // (Shown: a watch ended or damage reported, so it has a record,
            // kept until the next pass, where this is read first.)
            s(ev_, r, ev);
            s(dotp, r, dot);
            if !list.is_null() {
                s(list, i0 + n, s_ as i32);
            }
            n += 1;
        } else if r != 0 && g(dead, s_) == 0 && g(acc_, r) == 0.0
            && !(g(th, r) > 0 || g(bu, r) > 0 || g(po, r) > 0 || g(fr, r) > 0 || g(we, r) > 0 || g(sa, r) > 0 || g(wa, r) > 0) {
            // (All out, its damage reported, nothing to show: the record
            // back, and its tick damages with it, which a later status starts
            // from anew.)
            s(bd, r, 0.0);
            s(pd, r, 0.0);
            s(idm, r, 0.0);
            s(dotp, r, 0.0);
            s(ev_, r, 0);
            s(on, s_, 0);
            st_give(hdr, fre, r as i32);
        }
    }
    s(cnt, chunk as usize, n as i32);
}

/// SIM_KERNEL_DEAD_MARK: after the unit events, live units whose energy ran
/// out (damage over time, a mine, a ram's recoil) are dead now, where they
/// stood before this tick's step (the movement kernel's prevX / prevY when it
/// wrote them: output not 0). Arrays: unit.mvOut, unit.energy, unit.dead,
/// unit.x, unit.y, unit.prevX, unit.prevY, unit.live. P: [0] slots, [1] per job.
#[no_mangle]
pub unsafe extern "C" fn k_dead_mark(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (out, en, dead, xs, ys, px, py, live) = (k.p::<u8>(0), k.p::<f32>(1), k.p::<u8>(2), k.p::<i32>(3), k.p::<i32>(4), k.p::<i32>(5), k.p::<i32>(6), k.p::<u8>(7));
    let (s0, s1) = job(chunk, k.i(1), k.i(0));
    let fz = f32x4_splat(0.0);
    let mut q = s0;
    while q < s1 {
        // (Four at once with none to mark: energy left, dead already or no unit
        // (a released slot keeps its last energy: no unit there).)
        if q + 4 <= s1 {
            let ld = |p: *const u8| u32x4_extend_low_u16x8(u16x8_extend_low_u8x16(v128_load32_zero(p as *const u32)));
            let out_e = v128_not(f32x4_gt(v128_load(en.add(q) as *const v128), fz));
            let alive = v128_and(i32x4_eq(ld(dead.add(q)), i32x4_splat(0)), i32x4_ne(ld(live.add(q)), i32x4_splat(0)));
            if !v128_any_true(v128_and(out_e, alive)) {
                q += 4;
                continue;
            }
        }
        if !(g(en, q) > 0.0) && g(dead, q) == 0 && g(live, q) != 0 {
            s(dead, q, 1);
            if g(out, q) != 0 {
                s(xs, q, g(px, q));
                s(ys, q, g(py, q));
            }
        }
        q += 1;
    }
}

/// SIM_KERNEL_BLOCK (sim_parallel.js simRustParallel): a direct-call
/// kernel on the helpers, its arguments in one heap block (K's layout) that
/// every helper reads: array [0] the block (blk.args), P[0] which kernel.
#[no_mangle]
pub unsafe extern "C" fn k_block(a: u32, chunk: i32) {
    let k = K::new(waddr(a) as *const i32);
    let b = k.raw(0);
    match k.i(0) {
        1 => super::wsw::k_wsw_set(b, chunk),
        // (The mover table's sync, mvt.rs.)
        4 => super::mvt::mvt_sync_scan(b, chunk),
        5 => super::mvt::mvt_sync_apply(b, chunk),
        // (Structure rows cleared, a job a column: uix.rs.)
        6 => super::uix::k_rows_fill(b, chunk),
        // (A relayout's index entries renamed, shares: tch.rs.)
        8 => super::tch::k_ixd_relayout(b, chunk),
        // (A move order's workers, a chunk of the list a job: ord.rs k_order_workers, P[25] > 0.)
        9 => super::ord::k_order_workers(b, chunk),
        // (A unit command's per-unit writes, a chunk of its ids a job: uix.rs k_unit_cmd_par.)
        10 => super::uix::k_unit_cmd_par(b, chunk),
        // (The retire pass's slot release, the presentation's structure rows: nfs.rs.)
        11 => super::nfs::k_retire_release_par(b, chunk),
        12 => super::nfs::k_meta_structs_par(b, chunk),
        // (The beams' tiles with something there, a chunk of the order a job: tfx.rs.)
        13 => super::tfx::k_beam_scan(b, chunk),
        // (The towers' decisions, a chunk of the due towers a job (the area queries with this thread's context): tower.rs.)
        14 => super::tower::k_tower_decide(b, waddr(a) as *const i32, chunk),
        // (A snapshot's unit block: gather, scatter and base64 by chunks, snap_units.rs.)
        15 => super::snap_units::k_ub_gather(b, chunk),
        16 => super::snap_units::k_ub_scatter(b, chunk),
        17 => super::snap_units::k_b64_enc(b, chunk),
        18 => super::snap_units::k_b64_dec(b, chunk),
        19 => super::snap_units::k_ub_births_par(b, chunk),
        _ => {}
    }
}

/// SIM_KERNEL_UNIT_EVENTS_SPLIT (unit.js unitEventsRun): the sorted events
/// (ev.sorted, P[0] of them) split, a chunk of P[1] a job: those of units
/// gone or dead dropped; where a unit the movement kernel did not move stood
/// (prevX, prevY = x, y); the worker kernel's (P[2]: it takes them; a
/// worker's state, no floor event, a stats row) into the chunk's first half
/// of ev.split as events, the others (the JavaScript's) into its second half
/// as their index in the sorted list; how many at ev.splitCnt[chunk * 16],
/// [+ 1]. Arrays: ev.sorted, unit.live, unit.dead, unit.mvOut, unit.x,
/// unit.y, unit.prevX, unit.prevY, unit.wkS, unit.statRow, ev.split,
/// ev.splitCnt. P: [0] events, [1] per job, [2] worker kernel on, [3] the
/// last worker state code.
#[no_mangle]
pub unsafe extern "C" fn k_unit_events_split(a: u32, chunk: i32) {
    let k = K::new(waddr(a) as *const i32);
    let (ev, live, dead, out, x, y, px, py) = (k.p::<i32>(0), k.p::<u8>(1), k.p::<u8>(2), k.p::<u8>(3), k.p::<i32>(4), k.p::<i32>(5), k.p::<i32>(6), k.p::<i32>(7));
    let (wks, srow, split, cnt) = (k.p::<u32>(8), k.p::<i16>(9), k.p::<i32>(10), k.p::<i32>(11));
    let per = k.i(1).max(1) as usize;
    let (i0, i1) = job(chunk, per as i32, k.i(0));
    let (wai, last) = (k.i(2) != 0, k.i(3).max(0) as u32);
    let base = chunk.max(0) as usize * per * 2;
    let (mut nw, mut nr) = (0usize, 0usize);
    for i in i0..i1 {
        let e = g(ev, i);
        if e < 0 { continue; }
        let q = (e >> 3) as usize;
        if g(live, q) == 0 || g(dead, q) != 0 { continue; }
        if g(out, q) == 0 { s(px, q, g(x, q)); s(py, q, g(y, q)); }
        let st = g(wks, q) & 31;
        if wai && st >= 1 && st <= last && (e & 7) != 1 && g(srow, q) >= 0 { s(split, base + nw, e); nw += 1; }
        else { s(split, base + per + nr, i as i32); nr += 1; }
    }
    s(cnt, chunk as usize * 16, nw as i32);
    s(cnt, chunk as usize * 16 + 1, nr as i32);
}

/// SIM_KERNEL_UNIT_EVENTS: per slot chunk of P[1], the live units (alive,
/// with energy) the movement kernel left to the main thread this tick: an
/// event (unit.mvEv, cleared here) or no output (a worker's: its AI), as
/// slot * 8 + event at ev.list[chunk * P[1]..], how many at ev.cnt[chunk].
/// Arrays: unit.mvOut, unit.mvEv, unit.live, unit.dead, unit.energy, ev.list,
/// ev.cnt. P: [0] slots, [1] per job.
#[no_mangle]
pub unsafe extern "C" fn k_unit_events(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (out, ev, live, dead, en, list, cnt) = (k.p::<u8>(0), k.p::<u8>(1), k.p::<u8>(2), k.p::<u8>(3), k.p::<f32>(4), k.p::<i32>(5), k.p::<i32>(6));
    let (s0, s1) = job(chunk, k.i(1), k.i(0));
    let base = chunk.max(0) as usize * k.i(1).max(0) as usize;
    let zero = i8x16_splat(0);
    let mut n = 0usize;
    let mut q = s0;
    while q < s1 {
        let mut bits = 0xFFFFu32;
        let len = (s1 - q).min(16);
        if len == 16 {
            // (Sixteen at once: an event, or no output, of a live unit not dead.)
            let e = v128_load(ev.add(q) as *const v128);
            let o = v128_load(out.add(q) as *const v128);
            let c = v128_and(v128_or(i8x16_ne(e, zero), i8x16_eq(o, zero)),
                v128_andnot(i8x16_ne(v128_load(live.add(q) as *const v128), zero), i8x16_ne(v128_load(dead.add(q) as *const v128), zero)));
            bits = i8x16_bitmask(c) as u32;
        }
        while bits != 0 {
            let l = bits.trailing_zeros() as usize;
            bits &= bits - 1;
            if l >= len {
                break;
            }
            let u = q + l;
            let e = g(ev, u);
            if e != 0 {
                s(ev, u, 0);
            }
            if (e == 0 && g(out, u) != 0) || g(live, u) == 0 || g(dead, u) != 0 || !(g(en, u) > 0.0) {
                continue;
            }
            s(list, base + n, (u as i32) * 8 + e as i32);
            n += 1;
        }
        q += 16;
    }
    s(cnt, chunk as usize * 16, n as i32);
}

/// Compact event jobs and stable radix-sort their exact 52-bit (hash, id)
/// keys. Five 11-bit passes replace object accessor reads and JS comparator
/// calls. Scratch is proportional to emitted events, not the unit capacity.
#[no_mangle]
pub unsafe extern "C" fn k_unit_event_sort(a:u32,_chunk:i32) {
    let k=K::new(waddr(a) as *const i32);
    let (list,cnt,id,live)=(k.p::<i32>(0),k.p::<i32>(1),k.p::<i32>(2),k.p::<u8>(3));
    let (mut out,mut tmp)=(k.p::<i32>(4),k.p::<i32>(5));
    let (mut keys,mut kt)=(k.p::<u64>(6),k.p::<u64>(7));
    let mut n=0usize;let tick=k.i(2) as u32;
    for c in 0..k.i(3) as usize {
        for i in 0..*cnt.add(c*16) as usize {
            let e=*list.add(c*k.i(1) as usize+i);let s=(e>>3) as usize;
            if *live.add(s)==0 {continue;}
            let uid=*id.add(s) as u32;
            let mut h=(tick^0x2545f491).wrapping_mul(0x9e3779b1)^uid.wrapping_add(0x632be5ab).wrapping_mul(0x85ebca6b);
            h=(h^(h>>15)).wrapping_mul(0xc2b2ae35);h^=h>>13;
            *keys.add(n)=((h>>11) as u64)<<31 | (uid&0x7fffffff) as u64;
            *out.add(n)=e;n+=1;
        }
    }
    for pass in 0..5 {
        let shift=pass*11;let mut counts=[0usize;2048];
        for i in 0..n {counts[((*keys.add(i)>>shift)&2047) as usize]+=1;}
        let mut sum=0;for c in counts.iter_mut(){let v=*c;*c=sum;sum+=v;}
        for i in 0..n {let key=*keys.add(i);let b=((key>>shift)&2047) as usize;let o=counts[b];counts[b]+=1;*kt.add(o)=key;*tmp.add(o)=*out.add(i);}
        core::mem::swap(&mut out,&mut tmp);core::mem::swap(&mut keys,&mut kt);
    }
    // An odd number of passes leaves the result in the temporary buffers.
    core::ptr::copy_nonoverlapping(out,k.p::<i32>(4),n);
    *cnt.add(k.i(3) as usize*16)=n as i32;
}

/// SIM_KERNEL_UNIT_RETIRE: the tick's end: movement outputs cleared (slots
/// of the job's range), the units-array indices of dead units (or without a
/// slot) listed at retire.list[chunk * P[1]..], how many at
/// retire.count[chunk]. Arrays: ix.slots, unit.dead, unit.mvOut,
/// retire.list, retire.count. P: [0] units, [1] block size, [2] slots.
#[no_mangle]
pub unsafe extern "C" fn k_unit_retire(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (sl, dead, out, list, cnt) = (k.p::<i32>(0), k.p::<u8>(1), k.p::<u8>(2), k.p::<i32>(3), k.p::<i32>(4));
    let (o0, o1) = job(chunk, k.i(1), k.i(2));
    if o1 > o0 {
        core::ptr::write_bytes(out.add(o0), 0, o1 - o0);
    }
    let (i0, i1) = job(chunk, k.i(1), k.i(0));
    let mut n = 0usize;
    let start = chunk.max(0) as usize * k.i(1).max(0) as usize;
    for i in i0..i1 {
        let sv = g(sl, i);
        if sv < 0 || g(dead, sv as usize) != 0 {
            s(list, start + n, i as i32);
            n += 1;
        }
    }
    s(cnt, chunk as usize, n as i32);
}


/// SIM_KERNEL_COMBAT_COMMIT: the combat brain's instructions into the
/// units' columns at the commit tick (the same unit, alive; 255: none).
/// Arrays: acq.bm, acq.bt, acq.btid, acq.id, unit.id, unit.dead,
/// unit.cmMode, unit.cmT, unit.cmTId. P: [0] slots, [1] per job.
#[no_mangle]
pub unsafe extern "C" fn k_combat_commit(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (bm, bt, btid, sid, id, dead, cm, ct, ctid) = (k.p::<u8>(0), k.p::<i32>(1), k.p::<i32>(2), k.p::<i32>(3), k.p::<i32>(4), k.p::<u8>(5),
        k.p::<u8>(6), k.p::<i32>(7), k.p::<i32>(8));
    let (outa, tid, bf) = (k.p::<i32>(9), k.p::<i32>(10), k.p::<u8>(11));
    let (s0, s1) = job(chunk, k.i(1), k.i(0));
    // (Lazy fallbacks, acq_sample.rs lazy_fallback: [12..18] the snapshot's x, y, owner, flags, range, ctid, rk, [19..23]
    // the records, offsets, entries, area grid, area reach header; P[16..23].)
    let lz = super::acq_sample::LazyFb::from(&k, a, 12, 13, 14, 15, 16, 3, 17, 18, 19, 20, 21, 22, 23, 24);
    for q in s0..s1 {
        let m = g(bm, q);
        if m == 255 || g(id, q) != g(sid, q) || g(dead, q) != 0 {
            continue;
        }
        let (m, t, tid) = brain_pick_lazy(m, g(bt, q), g(btid, q), q, id, dead, outa, tid, bf, lz.as_ref());
        s(cm, q, m);
        s(ct, q, if m != 0 { t } else { -1 });
        s(ctid, q, if m != 0 { tid } else { 0 });
    }
}
/// brain_pick with the lazy fallback: a unit keeping its target had no unit answer at the scan (acq.out -3): when that
/// target fell, its fallback is made now (acq_sample.rs lazy_fallback: the scan's answer and the brain's word on it).
#[inline(always)]
unsafe fn brain_pick_lazy(m: u8, t: i32, tid: i32, q: usize, id: *const i32, dead: *const u8, outa: *const i32, otid: *const i32, bf: *const u8,
    lz: Option<&super::acq_sample::LazyFb>) -> (u8, i32, i32) {
    if let Some(l) = lz {
        let ov = g(outa, q);
        if ov <= -3 {
            if m == 0 || m == 255 || (m & 48) != 0 || t < 0 || (g(dead, t as usize) == 0 && g(id, t as usize) == tid) {
                return (m, t, tid);
            }
            // (Moved by the relayout since the scan (acq.out -3 - its slot then): its snapshot columns are not at this
            // slot; no fallback, it waits for the next run as a unit with none.)
            if (-3 - ov) as usize != q { return (m, t, tid); }
            let (f, o, ot) = super::acq_sample::lazy_fallback(l, q, t);
            if f == 0 || o < 0 || g(dead, o as usize) != 0 || g(id, o as usize) != ot {
                return (m, t, tid);
            }
            return (f, o, ot);
        }
    }
    brain_pick(m, t, tid, q, id, dead, outa, otid, bf)
}
/// The brain's instruction (m, its target t, id tid) as committed: a unit target that fell since the snapshot
/// (dead, or another unit in its slot) gives way to the fallback (acq.bf: the scan's answer acq.out / acq.tid, judged
/// by the brain) while that one stands; else as it is (the unit waits for the next word, mv.rs CM_WAIT).
#[inline(always)]
unsafe fn brain_pick(m: u8, t: i32, tid: i32, q: usize, id: *const i32, dead: *const u8, outa: *const i32, otid: *const i32, bf: *const u8) -> (u8, i32, i32) {
    if m == 0 || m == 255 || (m & 48) != 0 || t < 0 || bf.is_null() || (g(dead, t as usize) == 0 && g(id, t as usize) == tid) {
        return (m, t, tid);
    }
    let f = g(bf, q);
    let o = g(outa, q);
    if f == 0 || o < 0 || g(dead, o as usize) != 0 || g(id, o as usize) != g(otid, q) {
        return (m, t, tid);
    }
    (f, o, g(otid, q))
}

/// Whether two route ends (tiles, -1 none) are of one crowd: within
/// CROWD_END_TILES of each other (an end unknown: any crowd).
const CROWD_END_TILES: i32 = 3;
/// An attack-mover's destination is contested with a hostile unit within this many tiles of it (k_combat_scan).
const CONTEST_TILES: i32 = 6;
#[inline(always)]
fn same_end(a: i32, b: i32, gw: i32) -> bool {
    if a < 0 || b < 0 {
        return a < 0;
    }
    let (ay, by) = (idiv(a, gw), idiv(b, gw));
    (a - ay * gw - (b - by * gw)).abs() <= CROWD_END_TILES && (ay - by).abs() <= CROWD_END_TILES
}

/// SIM_KERNEL_COMBAT_SCAN (the crowd flags, unit.js combatScanRun): for
/// moving or attack-moving units near a group's destination or waiting
/// (mvNavLD not -1), whether an idle or waiting (mvNavLD <= -2) unit of its
/// owner stands in its chunk or one beside it (unit.cwNear), stamped with
/// the tick (unit.cwTick); 3 an attack-mover with a hostile unit there (in a
/// fight: never arrived by being held up, mv.rs boxed_near). (No count of the units there: the movement
/// kernel's crowd arrival is by being held up, mv.rs boxed_near.) Arrays: unit.mvOut, unit.commandState,
/// unit.dead, unit.x, unit.y, unit.owner, unit.sepKey, sep.rs, sep.rc,
/// sep.rstamp, sep.eslot, unit.cwNear, unit.cwTick,
/// unit.mvNavLD, unit.rtEnd, ix.omask (an idle or waiting unit counts only with its
/// route's end by this one's: its own destination's crowd). P: [0] slots, [1] per job, [2] tick, [3] chunks wide,
/// [4] high, [5] tile, [6] epoch, [8] CMD_IDLE, [9] CMD_ATTACK_MOVING,
/// [13] absent key, [14] chunk size, [17] CMD_MOVING.
#[no_mangle]
pub unsafe extern "C" fn k_combat_scan(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (out, cmd, dead, xs, ys, own, sep) = (k.p::<u8>(0), k.p::<u8>(1), k.p::<u8>(2), k.p::<i32>(3), k.p::<i32>(4), k.p::<i8>(5), k.p::<u32>(6));
    let (rs, rc, rst, es) = (k.p::<i32>(7), k.p::<i32>(8), k.p::<i32>(9), k.p::<i32>(10));
    let (cwn, cwt, nld) = (k.p::<u8>(11), k.p::<i32>(12), k.p::<f32>(13));
    // (Route ends: a crowd of its own destination's, within CROWD_END_TILES
    // of its end; P[15] the grid's width.)
    let (rte, gw) = (k.p::<i32>(14), k.i(15).max(1));
    // (Owners per chunk (ix.omask, bit p: k_tile_owners), valid where the index's stamp is this pass's.)
    let omask = k.p::<u8>(15);
    let csz = (k.f(14) as i32).max(1);
    let (t, cw, ch, ep) = (k.i(2), k.i(3), k.i(4), k.i(6));
    let (cmd_idle, cmd_am, cmd_move) = (k.i(8) as u8, k.i(9) as u8, k.i(17) as u8);
    let absent = k.f(13) as u32;
    let icws = (1.0 / (k.f(5) * k.f(14) * 8.0)) as f32;
    let (s0, s1) = job(chunk, k.i(1), k.i(0));
    let zero = i32x4_splat(0);
    let (vm, va) = (i32x4_splat(cmd_move as i32), i32x4_splat(cmd_am as i32));
    let mut q4 = s0;
    while q4 < s1 {
        // (Four at a time: none a moving or attack-moving unit the kernel
        // left, alive and indexed, waiting by its group's look: none here.)
        if q4 + 4 <= s1 {
            let o = u32x4_extend_low_u16x8(u16x8_extend_low_u8x16(v128_load32_zero(out.add(q4) as *const u32)));
            let d = u32x4_extend_low_u16x8(u16x8_extend_low_u8x16(v128_load32_zero(dead.add(q4) as *const u32)));
            let c = u32x4_extend_low_u16x8(u16x8_extend_low_u8x16(v128_load32_zero(cmd.add(q4) as *const u32)));
            let ok = v128_and(v128_and(i32x4_eq(o, zero), i32x4_eq(d, zero)), v128_or(i32x4_eq(c, vm), i32x4_eq(c, va)));
            let ok = v128_and(ok, v128_and(v128_not(i32x4_eq(v128_load(sep.add(q4) as *const v128), i32x4_splat(absent as i32))), f32x4_ne(v128_load(nld.add(q4) as *const v128), f32x4_splat(-1.0))));
            if !v128_any_true(ok) {
                q4 += 4;
                continue;
            }
        }
        let q = q4;
        q4 += 1;
        if g(out, q) != 0 || g(dead, q) != 0 || g(sep, q) == absent {
            continue;
        }
        let c = g(cmd, q);
        if !((c == cmd_move || c == cmd_am) && g(nld, q) != -1.0) {
            continue;
        }
        let o = g(own, q);
        let gx = floorf(g(xs, q) as f32 * icws) as i32;
        let gy = floorf(g(ys, q) as f32 * icws) as i32;
        let mut near = 0u8;
        // (An attack-mover with a hostile unit in these chunks is in a fight: 3, never arrived by being held up
        // there (mv.rs boxed_near). Held by the enemy's front at a shared point, its crowd arrived one by one beside
        // the first arrived and stood idle out of its reach: two armies sent at one point stopped short of each
        // other.)
        let am = c == cmd_am;
        let mut hostile = false;
        'scan: for ty in (gy - 1)..=(gy + 1) {
            if ty < 0 || ty >= ch {
                continue;
            }
            for tx in (gx - 1)..=(gx + 1) {
                if tx < 0 || tx >= cw {
                    continue;
                }
                let kk = (ty * cw + tx) as usize;
                if g(rst, kk) != ep {
                    continue;
                }
                let n = g(rc, kk);
                let e0 = g(rs, kk);
                for e in e0..e0 + n {
                    let u = g(es, e as usize);
                    if u >= 0 && u as usize != q {
                        let uu = u as usize;
                        if g(dead, uu) != 0 {
                            continue;
                        }
                        if g(own, uu) != o {
                            if am {
                                hostile = true;
                                break 'scan;
                            }
                            continue;
                        }
                        // (1 a waiting one, 2 an idle (arrived) one: looked
                        // for on until one is; an attack-mover's on for a hostile one.)
                        if near != 2 && same_end(g(rte, q), g(rte, uu), gw) {
                            if g(cmd, uu) == cmd_idle {
                                near = 2;
                                if !am {
                                    break 'scan;
                                }
                            } else if g(nld, uu) <= -2.0 {
                                near = 1;
                            }
                        }
                    }
                }
            }
        }
        // (Its destination contested: a hostile unit within CONTEST_TILES of its route's end, where its crowd would
        // stand. Checked only where boxed_near could arrive it: beside an arrived one, or within 3 tiles of its end.
        // Two armies sent at one point fight at range with the point between their fronts: the ranks nearest it,
        // held up by their own front, arrived, the rest beside them, and stood idle out of reach once the front fell.)
        if am && !hostile {
            let e = g(rte, q);
            if e >= 0 {
                let (ey, ex) = (idiv(e, gw), e - idiv(e, gw) * gw);
                let ux = floorf(g(xs, q) as f32 * icws * csz as f32) as i32;
                let uy = floorf(g(ys, q) as f32 * icws * csz as f32) as i32;
                if near == 2 || ((ux - ex).abs() <= 3 && (uy - ey).abs() <= 3) {
                    let r = (CONTEST_TILES + csz - 1) / csz;
                    let (cx, cy) = (ex / csz, ey / csz);
                    let other = !(1u32 << (o as u32 & 7)) as u8;
                    'dest: for ty in (cy - r).max(0)..=(cy + r).min(ch - 1) {
                        for tx in (cx - r).max(0)..=(cx + r).min(cw - 1) {
                            let kk = (ty * cw + tx) as usize;
                            if g(rst, kk) == ep && g(rc, kk) > 0 && (g(omask, kk) & other) != 0 {
                                hostile = true;
                                break 'dest;
                            }
                        }
                    }
                }
            }
        }
        s(cwn, q, if hostile { 3 } else { near });
        s(cwt, q, t);
    }
}

/// Slots s0..s1 as runs of whole slabs (64 slots) empty or not by the
/// allocator's free counts (sl.sfree: 64 an empty slab), the job's ends
/// partial: f(run start, run end, empty). Empty slabs hold no unit (nothing
/// lives there, nothing is listed by the index): a pass over every slot
/// skips their columns.
#[inline(always)]
pub(crate) unsafe fn slab_runs(sfree: *const u8, slabs: usize, s0: usize, s1: usize, mut f: impl FnMut(usize, usize, bool)) {
    let mut q = s0;
    while q < s1 {
        let sl = q >> 6;
        let empty = sl < slabs && g(sfree, sl) >= 64;
        let mut e = ((sl + 1) << 6).min(s1);
        while e < s1 {
            let n = e >> 6;
            if (n < slabs && g(sfree, n) >= 64) != empty { break; }
            e = ((n + 1) << 6).min(s1);
        }
        f(q, e, empty);
        q = e;
    }
}

/// SIM_KERNEL_ACQ_SNAP: the acquisition tier's snapshot per slot (positions
/// at the pass's start, owner, command, aggro range, id; flags 1 dead, 2
/// absent from the index, 4 attacking a unit (no structure target), 8 a
/// worker or no damage, 16 the brain's command P[5] with damage (P[4] 1), 32
/// holding position (unit.holdF);
/// the brain's instruction and range steps), the results cleared (-2: not
/// looked for; live units -1 / 0 / -1). Arrays: unit.x0, unit.y0,
/// unit.owner, unit.dead, unit.sepKey, unit.commandState, unit.cbRange,
/// unit.id, unit.acqB, acq.tid, acq.sout, acq.x, acq.y, acq.own, acq.flags,
/// acq.cmd, acq.rng, acq.id, acq.out, unit.cmMode, unit.cmT, unit.cmTId,
/// unit.isWk, unit.atkDmg, unit.mvRangeK, acq.cm, acq.ct, acq.ctid, acq.rk.
/// P: [0] slots, [1] per job, [2] absent key, [3] CMD_ATTACKING, [4], [5].
/// (Arrays [48] sl.sfree, P[8] its slabs: an empty slab's slots only
/// marked (dead, absent, not looked for: nothing reads the rest of an
/// empty slot), not copied: ~a quarter of the slots in a battle's wake.)
#[no_mangle]
pub unsafe extern "C" fn k_acq_snap(a: u32, chunk: i32) {
    let k = K::new(waddr(a) as *const i32);
    let (s0, s1) = job(chunk, k.i(1), k.i(0));
    if s1 <= s0 {
        return;
    }
    let (sfree, slabs) = (k.p::<u8>(48), k.i(8).max(0) as usize);
    // (The last run's answers committed first, slot by slot, in the same pass (they read the snapshot this
    // rewrites: acq.out / id / rng / sout, the brain's acq.bm / bt / btid): P[9] the slots the last snapshot
    // had (0: no commit), P[10] 1 the brain's too, P[11] the tick. By sub-blocks the cache holds.)
    let (nc, brain_c, tick) = (k.i(9).max(0) as usize, k.i(10) == 1, k.i(11));
    let (sf, outa) = (k.p::<u8>(14), k.p::<i32>(18));
    let mut run = |r0: usize, r1: usize, empty: bool| {
        let mut b0 = r0;
        while b0 < r1 {
            let b1 = (b0 + 1024).min(r1);
            if b0 < nc { acq_commit_range(&k, b0, b1.min(nc), brain_c, tick); }
            if empty { for q in b0..b1 { s(sf, q, 3); s(outa, q, -2); } } else { acq_snap_range(&k, b0, b1); }
            b0 = b1;
        }
    };
    if sfree.is_null() || slabs == 0 {
        run(s0, s1, false);
        return;
    }
    slab_runs(sfree, slabs, s0, s1, |r0, r1, empty| run(r0, r1, empty));
}
/// The combat brain's instructions into the units' columns (k_combat_commit as it was: the same unit still in the slot),
/// for slots s0..s1 of the last snapshot.
/// Arrays (k_acq_snap's): [7] unit.id, [3] unit.dead, [17] acq.id, [18] acq.out,
/// [19] / [20] / [21] unit.cmMode / cmT / cmTId, [52] acq.bm,
/// [53] acq.bt, [54] acq.btid.
#[inline(always)]
unsafe fn acq_commit_range(k: &K, s0: usize, s1: usize, brain: bool, tick: i32) {
    let (id, dead, si, outa) = (k.p::<i32>(7), k.p::<u8>(3), k.p::<i32>(17), k.p::<i32>(18));
    let (cm, ct, ctid) = (k.p::<u8>(19), k.p::<i32>(20), k.p::<i32>(21));
    let (bm, bt, btid) = (k.p::<u8>(52), k.p::<i32>(53), k.p::<i32>(54));
    // (Lazy fallbacks: the snapshot's own columns (this block's, not rewritten yet), [56..60] records, offsets, entries,
    // area grid, area reach header.)
    let lz = super::acq_sample::LazyFb::from(k, k.w.sub(512), 11, 12, 13, 14, 16, 17, 27, 28, 56, 57, 58, 59, 60, 61);
    let _ = tick;
    for q in s0..s1 {
        if g(id, q) != g(si, q) { continue; }
        if brain {
            let m = g(bm, q);
            if m != 255 && g(dead, q) == 0 {
                let (m, t, tid) = brain_pick_lazy(m, g(bt, q), g(btid, q), q, id, dead, outa, k.p::<i32>(9), k.p::<u8>(55), lz.as_ref());
                s(cm, q, m);
                s(ct, q, if m != 0 { t } else { -1 });
                s(ctid, q, if m != 0 { tid } else { 0 });
            }
        }
    }
}
unsafe fn acq_snap_range(k: &K, s0: usize, s1: usize) {
    let (x0, y0, own, dead, sep, cmd, rng, id, acqb) = (k.p::<i32>(0), k.p::<i32>(1), k.p::<i8>(2), k.p::<u8>(3), k.p::<u32>(4), k.p::<u8>(5),
        k.p::<f32>(6), k.p::<i32>(7), k.p::<u8>(8));
    let (tid, sout, sx, sy, so, sf, sc, sr, si, outa) = (k.p::<i32>(9), k.p::<i32>(10), k.p::<f32>(11), k.p::<f32>(12), k.p::<i8>(13), k.p::<u8>(14),
        k.p::<u8>(15), k.p::<f32>(16), k.p::<i32>(17), k.p::<i32>(18));
    let (ucm, uct, uctid, uwk, admg, rangek) = (k.p::<u8>(19), k.p::<i32>(20), k.p::<i32>(21), k.p::<u8>(22), k.p::<f32>(23), k.p::<u8>(24));
    let (scm, sct, sctid, srk) = (k.p::<u8>(25), k.p::<i32>(26), k.p::<i32>(27), k.p::<u8>(28));
    let rows=k.p::<i16>(29);let hot=k.p::<f32>(30);
    let holdf = k.p::<u8>(31);
    // (An attack order's target: its unit's slot and id, or its structure's tile.)
    let (tus, tuid, tbt) = (k.p::<i32>(32), k.p::<i32>(33), k.p::<i32>(34));
    let absent = k.f(2) as u32;
    let cmd_atk = k.i(3) as u8;
    let brain = k.i(4) == 1;
    let brain_cmd = k.i(5) as u8;
    // (Bulk: the copies as they are; then four slots a lane for the
    // positions in pixels, the flags and the cleared results.)
    let n = s1 - s0;
    core::ptr::copy_nonoverlapping(own.add(s0), so.add(s0), n);
    core::ptr::copy_nonoverlapping(cmd.add(s0), sc.add(s0), n);

    core::ptr::copy_nonoverlapping(id.add(s0), si.add(s0), n);
    core::ptr::copy_nonoverlapping(ucm.add(s0), scm.add(s0), n);
    core::ptr::copy_nonoverlapping(uct.add(s0), sct.add(s0), n);
    core::ptr::copy_nonoverlapping(uctid.add(s0), sctid.add(s0), n);
    core::ptr::copy_nonoverlapping(rangek.add(s0), srk.add(s0), n);
    let zero = i32x4_splat(0);
    let (fa, fz) = (i32x4_splat(absent as i32), f32x4_splat(0.0));
    let (ca, cb) = (i32x4_splat(cmd_atk as i32), i32x4_splat(brain_cmd as i32));
    let mut q = s0;
    while q + 4 <= s1 {
        let (rangev,damagev)=flat_stats4(rows,hot,q);
        v128_store(sr.add(q) as *mut v128, rangev);
        v128_store(sx.add(q) as *mut v128, px4k(v128_load(x0.add(q) as *const v128)));
        v128_store(sy.add(q) as *mut v128, px4k(v128_load(y0.add(q) as *const v128)));
        let c = u32x4_extend_low_u16x8(u16x8_extend_low_u8x16(v128_load32_zero(cmd.add(q) as *const u32)));
        let d = i32x4_ne(u32x4_extend_low_u16x8(u16x8_extend_low_u8x16(v128_load32_zero(dead.add(q) as *const u32))), zero);
        let ab = i32x4_eq(v128_load(sep.add(q) as *const v128), fa);
        let ac = i32x4_eq(u32x4_extend_low_u16x8(u16x8_extend_low_u8x16(v128_load32_zero(acqb.add(q) as *const u32))), zero);
        let wk = i32x4_ne(u32x4_extend_low_u16x8(u16x8_extend_low_u8x16(v128_load32_zero(uwk.add(q) as *const u32))), zero);
        let dmg = f32x4_gt(damagev, fz);
        let mut f = v128_and(d, i32x4_splat(1));
        f = v128_or(f, v128_and(ab, i32x4_splat(2)));
        f = v128_or(f, v128_and(v128_and(i32x4_eq(c, ca), ac), i32x4_splat(4)));
        f = v128_or(f, v128_and(v128_or(wk, v128_not(dmg)), i32x4_splat(8)));
        let hd = i32x4_ne(u32x4_extend_low_u16x8(u16x8_extend_low_u8x16(v128_load32_zero(holdf.add(q) as *const u32))), zero);
        f = v128_or(f, v128_and(hd, i32x4_splat(32)));
        if brain {
            f = v128_or(f, v128_and(v128_andnot(v128_and(i32x4_eq(c, cb), dmg), wk), i32x4_splat(16)));
        }
        let fb = i8x16_narrow_i16x8(i16x8_narrow_i32x4(f, f), i16x8_narrow_i32x4(f, f));
        (sf.add(q) as *mut u32).write_unaligned(i32x4_extract_lane::<0>(fb) as u32);
        // (Results cleared: -2 dead (not looked for), else -1 / 0 / -1.)
        v128_store(outa.add(q) as *mut v128, v128_bitselect(i32x4_splat(-2), i32x4_splat(-1), d));
        let tv = v128_load(tid.add(q) as *const v128);
        v128_store(tid.add(q) as *mut v128, v128_bitselect(tv, zero, d));
        let sv = v128_load(sout.add(q) as *const v128);
        v128_store(sout.add(q) as *mut v128, v128_bitselect(sv, i32x4_splat(-1), d));
        q += 4;
    }
    while q < s1 {
        s(sr,q,flat_stat(rows,hot,q,3));
        let c = g(cmd, q);
        let d = g(dead, q);
        s(sx, q, pxf(g(x0, q)));
        s(sy, q, pxf(g(y0, q)));
        s(outa, q, -2);
        let wk = g(uwk, q) != 0;
        let dmg = flat_stat(rows,hot,q,5) > 0.0;
        let f = (if d != 0 { 1 } else { 0 }) | (if g(sep, q) == absent { 2 } else { 0 }) | (if c == cmd_atk && g(acqb, q) == 0 { 4 } else { 0 })
            | (if wk || !dmg { 8 } else { 0 }) | (if brain && c == brain_cmd && !wk && dmg { 16 } else { 0 }) | (if g(holdf, q) != 0 { 32 } else { 0 });
        s(sf, q, f);
        if d == 0 {
            s(outa, q, -1);
            s(tid, q, 0);
            s(sout, q, -1);
        }
        q += 1;
    }
    // The towers' look at a unit (tower.rs k_tower_acq), copied: its type
    // [35] -> [45], its status record [37] -> [46], its watch team [44] ->
    // [47] (the records themselves: unit.js _acqPost copies them).
    let (upt, stix, wteam, oup, ost, owt) = (k.p::<i16>(35), k.p::<i32>(37), k.p::<i8>(44), k.p::<i16>(45), k.p::<i32>(46), k.p::<i8>(47));
    if !upt.is_null() && !oup.is_null() { core::ptr::copy_nonoverlapping(upt.add(s0), oup.add(s0), n); }
    if !stix.is_null() && !ost.is_null() { core::ptr::copy_nonoverlapping(stix.add(s0), ost.add(s0), n); }
    if !wteam.is_null() && !owt.is_null() { core::ptr::copy_nonoverlapping(wteam.add(s0), owt.add(s0), n); }
    // An attack order's target as the brain's instruction target (cm 32, a
    // structure's 48): the brain says only whether it is in range.
    if !tus.is_null() && !tuid.is_null() && !tbt.is_null() {
        for q in s0..s1 {
            if g(cmd, q) != cmd_atk {
                continue;
            }
            let id = g(tuid, q);
            if id != 0 {
                s(scm, q, 32);
                s(sct, q, g(tus, q));
                s(sctid, q, id);
            } else if g(tbt, q) >= 0 {
                s(scm, q, 48);
                s(sct, q, g(tbt, q));
                s(sctid, q, 0);
            } else {
                s(scm, q, 0);
            }
        }
    }
}

/// Four positions in eighths as f32 pixels.
#[inline(always)]
fn px4k(v: v128) -> v128 {
    f32x4_mul(f32x4_convert_i32x4(v), f32x4_splat(0.125))
}

/// stackCountToLevel: floor(log2(max(1, stacks))) + 1, clamped to 1..max.
#[inline(always)]
/// unit.js stackCountToLevel of a double (floor(log2) + 1, clamped).
fn stack_level_f64(st: f64, maxl: i32) -> i32 {
    let v = if st >= 1.0 { floor(st) } else { 1.0 };
    let k = if v == f64::INFINITY { 1024 } else { ((v.to_bits() >> 52) & 0x7ff) as i32 - 1023 };
    (k + 1).max(1).min(maxl.max(1))
}
pub(crate) fn stack_level(st: f32, maxl: i32) -> i32 {
    let v = if st >= 1.0 && st < 4.0e9 { st as u32 } else if st >= 4.0e9 { u32::MAX } else { 1 };
    let k = 31 - v.leading_zeros() as i32;
    (k + 1).max(1).min(maxl.max(1))
}

/// SIM_KERNEL_EFF_AREA_HIST: the effective levels' counts, a snapshot of the
/// units a lane (owner * unit types + type) has in each area: mode 0 clears
/// the P[1] entries of its job (eff.areaHist, areas * lanes), mode 1 counts
/// the live, indexed units of its job's slots (atomic adds: areas are shared
/// between slots). The unit's area is the index's (unit.spArea, less than 0:
/// none), its owner and type the index's too (unit.spOwner, unit.spType).
/// Arrays: unit.live, unit.dead, unit.spOwner, unit.spType, unit.spArea,
/// eff.areaHist. P: [0] slots (mode 1) or entries (mode 0), [1] per job, [2]
/// lanes, [3] areas, [4] unit types, [5] players, [6] mode.
#[no_mangle]
pub unsafe extern "C" fn k_eff_area_hist(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (live, dead, own, ty, area, hist) = (k.p::<u8>(0), k.p::<u8>(1), k.p::<i8>(2), k.p::<i16>(3), k.p::<i32>(4), k.p::<i32>(5));
    // ([6] eff.histList: a slot's key + 1 as the count took it (0 none): the next period zeroes those.)
    let list = k.p::<i32>(6);
    let (n, per, lanes, na, nt, np, mode) = (k.i(0), k.i(1), k.i(2), k.i(3), k.i(4), k.i(5), k.i(6));
    let (s0, s1) = job(chunk, per, n);
    if mode == 0 {
        core::ptr::write_bytes(hist.add(s0), 0, s1 - s0);
        return;
    }
    if mode == 2 {
        // (The slots P[0] of the last count: their keys zeroed.)
        for q in s0..s1 { let e = *list.add(q); if e > 0 { *hist.add((e - 1) as usize) = 0; } }
        return;
    }
    for q in s0..s1 {
        let mut e = 0i32;
        if g(live, q) != 0 && g(dead, q) == 0 {
            let (o, t, ar) = (g(own, q) as i32, g(ty, q) as i32, g(area, q));
            if !(o < 0 || o >= np || t < 0 || t >= nt || ar < 0 || ar >= na) {
                let key = (ar as i64 * lanes as i64 + (o * nt + t) as i64) as usize;
                atomic_add(hist, key, 1);
                e = key as i32 + 1;
            }
        }
        if !list.is_null() { *list.add(q) = e; }
    }
}

/// SIM_KERNEL_EFF_UNITS (things_utils.js recalculateUnitEffectiveStats): for
/// its share (entry j: units index P[3] + j * P[2]; the caller's a contiguous run, P[2] 1) from the
/// columns: base stacks and level, the same-owner same-type count over its
/// window of the type block counts, effective stacks and (sticky) level.
/// eff.flag[j]: 0 done, 1 done with a new effective level (the caller
/// applies its tables), 2 for the caller (no slot, base tables to make, no
/// window or count, behind its stat tables without its entries here), 3
/// nothing (dead, taken), 5 done behind its stat tables (6: with another
/// vision range): the caller gives it the base tables and maxEnergy.
/// A unit behind its stat tables (unit.esVer not its (owner, type)'s
/// version) is taken here when its place in the share is before P[23] (the
/// caller's: the units behind that its cap takes, in the share's order, so
/// which path takes one decides nothing) and both its
/// base entry (eff.bVer: its (owner, type, base level)'s base tables of this
/// version, their window radius eff.bRad and maxEnergy eff.bMaxE, which the
/// JavaScript's full path notes) and its new level's row are of this
/// version: the full path's result, from them.
/// Upkeep bins (P[12] players, P[13] levels + 1) moved with atomic adds.
/// Arrays: ix.slots, unit.dead, unit.esOk, unit.esRad, unit.esType,
/// unit.esTaken, unit.stackCount, unit.unitLevel, unit.baseLevel,
/// unit.effectiveStacks, unit.effectiveLevel, unit._lastAppliedEffectiveLevel,
/// unit.x, unit.y, unit.owner, spatial.types, eff.flag, ?unit.upT,
/// ?unit.upB, ?upk.h, ?eff.tver, unit.esVer (... the row arrays, 22-62),
/// ?eff.bVer, ?eff.bRad, ?eff.bMaxE (63-65), ?area.nb, ?eff.bcnt, unit.stIx,
/// unit.bsRow, ?eff.bRow, unit.jMaxE (69-71: a unit taken behind gets its
/// base entry's row and maxEnergy).
/// P: [0] entries, [1] per job, [2] step, [3] phase, [4] chunk px, [5]/[6]
/// chunks wide/high, [7] stride per block, [8] types, [9] players, [10] max
/// level, [11] stamp, [12]/[13] upkeep, [14] types per version row, [15]/[16]
/// type blocks wide / their size, [17] upk.h length, [23] the share place before which behind units are taken here.
#[no_mangle]
pub unsafe extern "C" fn k_eff_units(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    // (esRad u8, esType i8; the levels i8, 0 not set.)
    let (sl, dead, ok, rad, typ, taken) = (k.p::<i32>(0), k.p::<u8>(1), k.p::<u8>(2), k.p::<u8>(3), k.p::<i8>(4), k.p::<i32>(5));
    let (stk, ulv, blv, esk, elv, last) = (k.p::<f32>(6), k.p::<i8>(7), k.p::<i8>(8), k.p::<f32>(9), k.p::<i8>(10), k.p::<i8>(11));
    let (spa, aoff, own, data, fl) = (k.p::<i32>(12), k.p::<i32>(13), k.p::<i8>(14), k.p::<i32>(15), k.p::<u8>(16));
    let anb = k.p::<i32>(66);
    let (ut, ub, uh, tv, ev) = (k.p::<i16>(17), k.p::<i32>(18), k.p::<i32>(19), k.p::<i32>(20), k.p::<i32>(21));
    let (step, phase) = (k.i(2).max(0) as usize, k.i(3).max(0) as usize);
    let (na, lanes, nt, players, maxl, stamp) = (k.i(5), k.i(6), k.i(8), k.i(9), k.i(10), k.i(11));
    let (unp, ul1, ntv, uhn) = (k.i(12), k.i(13), k.i(14), k.i(17));
    // (The breadth first search of a range past one area step: stamps by epoch in the thread's scratch, queue after.)
    let (bsc, bsw) = scratch(a);
    let nau = na.max(0) as usize;
    let have_bfs = !aoff.is_null() && !anb.is_null() && !bsc.is_null() && 4 + 2 * nau <= bsw;
    let (bst, bqq) = (bsc.add(4), bsc.add(4 + nau));
    if have_bfs && (*bsc != TAG_EFF || *bsc.add(2) != na) {
        for i in 0..nau {
            s(bst, i, 0);
        }
        *bsc = TAG_EFF;
        *bsc.add(1) = 0;
        *bsc.add(2) = na;
    }
    let (j0, j1) = job(chunk, k.i(1), k.i(0));
    // (A unit whose kernel fields are not set yet: its type by its upkeep type, unit.upT, through eff.upTy [72].)
    let upty = k.p::<i8>(72);
    // Mode 1 (P[24]): only the units of the job behind their stat tables counted (eff.bcnt[chunk]): the caller finds the share
    // place its cap falls at from the sums, in the job it falls in.
    if k.i(24) == 1 {
        let bc = k.p::<i32>(67);
        let mut cnt = 0i32;
        for j in j0..j1 {
            let sv = g(sl, phase + j * step);
            if sv < 0 {
                continue;
            }
            let q = sv as usize;
            let o = g(own, q) as i32;
            if g(ok, q) == 0 || tv.is_null() || ntv == 0 || !(o >= 0 && o < players) || g(ev, q) != g(tv, (o * ntv + g(typ, q) as i32) as usize) {
                cnt += 1;
            }
        }
        s(bc, chunk as usize, cnt);
        return;
    }
    for j in j0..j1 {
        let sv = g(sl, phase + j * step);
        if sv < 0 {
            s(fl, j, 2);
            continue;
        }
        let q = sv as usize;
        if g(dead, q) != 0 || g(taken, q) == stamp {
            s(fl, j, 3);
            continue;
        }
        let sc = g(stk, q);
        let o = g(own, q) as i32;
        if !(sc >= 1.0 && sc < f32::INFINITY) || !(o >= 0 && o < players) {
            s(fl, j, 2);
            continue;
        }
        // (Its kernel fields unset: its type from its upkeep type.)
        if g(ok, q) == 0 {
            let t = if ut.is_null() { -1 } else { g(ut, q) as i32 };
            let ty0 = if t >= 0 && !upty.is_null() { g(upty, t as usize) as i32 } else { -1 };
            if !(ty0 >= 0 && ty0 < nt) { s(fl, j, 2); continue; }
            s(typ, q, ty0 as i8); s(ok, q, 1);
        }
        let base = floorf(sc);
        let bl = stack_level(base, maxl);
        let ty = g(typ, q) as i32;
        // (A new base level (its stacks changed): its base entry from the
        // table: maxEnergy, the energy within it, its window, its base row and
        // version; its effective tables are made below in any case.)
        let rebase = g(blv, q) as i32 != bl;
        if rebase {
            let bi = (((o * nt + ty) * (maxl + 1)) + bl) as usize;
            let (bv, brd, bmx, bro) = (k.p::<i32>(63), k.p::<i32>(64), k.p::<f32>(65), k.p::<i32>(70));
            if bv.is_null() || brd.is_null() || bmx.is_null() || !(ty >= 0 && ty < nt && bl >= 1 && bl <= maxl) { s(fl, j, 2); continue; }
            let mx = g(bmx, bi);
            let (maxe, en) = (k.p::<f32>(52), k.p::<f32>(51));
            s(maxe, q, mx); s(k.p::<f32>(71), q, mx);
            let e = floorf(g(en, q));
            s(en, q, if e != e { mx.max(1.0) } else { e.min(mx).max(1.0) });
            s(blv, q, bl as i8);
            s(rad, q, g(brd, bi) as u8);
            if !bro.is_null() { s(k.p::<i16>(69), q, g(bro, bi) as i16); }
            if !tv.is_null() && ntv != 0 { s(ev, q, g(tv, (o * ntv + ty) as usize)); }
        }
        s(stk, q, base);
        s(ulv, q, bl as i8);
        // (Behind: its base entry's version, index and radius.)
        let mut behind: Option<(i32, usize)> = None;
        let mut r = g(rad, q) as i32;
        if !tv.is_null() && ntv != 0 {
            let cur = g(tv, (o * ntv + ty) as usize);
            if g(ev, q) != cur {
                let bv = k.p::<i32>(63);
                if (j as i32) >= k.i(23) || bv.is_null() || !(ty >= 0 && ty < nt && bl <= maxl) {
                    s(fl, j, 2);
                    continue;
                }
                let bi = (((o * nt + ty) * (maxl + 1)) + bl) as usize;
                if g(bv, bi) != cur {
                    s(fl, j, 2);
                    continue;
                }
                // (Its base row: none (the rows were dropped), the JavaScript's.)
                let bro = k.p::<i32>(70);
                if bro.is_null() || g(bro, bi) < 0 {
                    s(fl, j, 2);
                    continue;
                }
                behind = Some((cur, bi));
                r = g(k.p::<i32>(64), bi);
            }
        }
        // (Its area's count, and for a range of r area steps the areas within r of it: 0a its own, 1a and the next to it...)
        let ar = g(spa, q);
        if ar < 0 || ar >= na || aoff.is_null() || (r >= 2 && !have_bfs) || (r >= 1 && anb.is_null()) {
            s(fl, j, 2);
            continue;
        }
        let lane = o * nt + ty;
        let mut sum = g(data, (ar as i64 * lanes as i64 + lane as i64) as usize);
        if r == 1 {
            for i in g(aoff, ar as usize)..g(aoff, ar as usize + 1) {
                sum = sum.wrapping_add(g(data, (g(anb, i as usize) as i64 * lanes as i64 + lane as i64) as usize));
            }
        } else if r >= 2 {
            let mut ep = *bsc.add(1) + 1;
            if ep >= 0x7fff_ffff {
                for i in 0..nau {
                    s(bst, i, 0);
                }
                ep = 1;
            }
            *bsc.add(1) = ep;
            s(bst, ar as usize, ep);
            s(bqq, 0, ar);
            let (mut qh, mut qt) = (0usize, 1usize);
            let mut d = 1;
            while d <= r && qh < qt {
                let end = qt;
                while qh < end {
                    let cur = g(bqq, qh) as usize;
                    qh += 1;
                    for i in g(aoff, cur)..g(aoff, cur + 1) {
                        let nb = g(anb, i as usize);
                        if nb >= 0 && nb < na && g(bst, nb as usize) != ep {
                            s(bst, nb as usize, ep);
                            s(bqq, qt, nb);
                            qt += 1;
                            sum = sum.wrapping_add(g(data, (nb as i64 * lanes as i64 + lane as i64) as usize));
                        }
                    }
                }
                d += 1;
            }
        }
        // (As the full path (things_utils.js _effStatsFullUnit): the count at
        // least 1 (the unit itself: the period's snapshot may have none of its
        // type where it stands now), times its stacks, in doubles. The count
        // was not clamped here, the product was: a unit that walked into an
        // area without its kind in the snapshot took 1 stack and level 1 in
        // the kernel, its base stacks (4096, level 13) by the full path, so
        // which path took it decided its level: a restore, which hands
        // units behind their tables to the full path, changed the battle.)
        let effs64 = floor((sum.max(1) as f64) * (base as f64)).max(1.0);
        let effs = effs64 as f32;
        let el0 = stack_level_f64(effs64, maxl);
        let lst = g(last, q) as i32;
        let el = if !(lst >= 1) || el0 == lst {
            el0
        } else {
            let l = lst;
            if el0 == l - 1 {
                if effs64 * 5.0 >= 4.0 * (1u64 << (l - 1).clamp(0, 62)) as f64 { l } else { el0 }
            } else if el0 == l + 1 {
                if effs64 * 4.0 < 5.0 * (1u64 << l.clamp(0, 62)) as f64 { l } else { el0 }
            } else {
                el0
            }
        };
        // (Behind: its new level's row of this version, the base entry's
        // maxEnergy first (the row's energy clamp reads it); none: the
        // JavaScript's, as it was.)
        let mut fv = 0u8;
        if let Some((cur, bi)) = behind {
            let maxe = k.p::<f32>(52);
            let mx0 = g(maxe, q);
            s(maxe, q, g(k.p::<f32>(65), bi));
            let mut vis = false;
            if !(k.i(18) > 0 && eff_row_apply(&k, q, o, ty, bl, el, cur, &mut vis)) {
                s(maxe, q, mx0);
                s(fl, j, 2);
                continue;
            }
            s(ev, q, cur);
            s(rad, q, r as u8);
            s(last, q, el as i8);
            // (Its base tables by row and its maxEnergy field, as its full path sets them.)
            s(k.p::<i16>(69), q, g(k.p::<i32>(70), bi) as i16);
            s(k.p::<f32>(71), q, g(k.p::<f32>(65), bi));
            fv = if vis { 6 } else { 5 };
        }
        s(esk, q, effs);
        s(elv, q, el as i8);
        s(taken, q, stamp);
        // (A new level: its stat row's tables (4: another vision range), else
        // the JavaScript's, 1.)
        if behind.is_none() && (lst != el || rebase) {
            let mut vis = false;
            if k.i(18) > 0 && eff_row_apply(&k, q, o, ty, bl, el, g(ev, q), &mut vis) {
                s(last, q, el as i8);
                fv = if vis { 4 } else { 0 };
            } else {
                fv = 1;
            }
        }
        s(fl, j, fv);
        if unp != 0 && !ut.is_null() {
            let t = g(ut, q) as i32;
            let b = if t >= 0 && o < unp { (t * unp + o) * ul1 + el.min(ul1 - 1).max(1) } else { -1 };
            let ob = g(ub, q);
            if b != ob && b < uhn {
                if ob >= 0 { atomic_add(uh, ob as usize, -1); }
                if b >= 0 { atomic_add(uh, b as usize, 1); }
                s(ub, q, b);
            }
        }
    }
}

/// A hit on a unit: its damage, the statuses it gives (fx: ord.rs FX_FIRE,
/// FX_WATER, FX_ICE, FX_POISON, FX_SAND), their timers (dur: fire, water,
/// ice, poison, sand; the longest wins), the fire / poison tick damage (bd,
/// pd; the largest), a scout's or watch tower's watch as its key (wk: the
/// longest, then the highest id; 0 none).
pub(crate) struct UHit {
    pub dmg: f32,
    pub fx: u32,
    pub dur: [i32; 5],
    pub bd: f32,
    pub pd: f32,
    pub wk: i32,
}
impl UHit {
    /// A unit's attack in its style (st: 1 fire, 2 water, 3 ice, 4 poison, 5
    /// a scout's swoop), as Unit._unitHitUnit: fixed timers, tick damage 4%.
    #[inline(always)]
    /// (shot: one shot's damage, the statuses' tick damage: an attack of several shots in a step of several base ticks
    /// burns as one shot at one base tick a step does.)
    fn melee(dmg: f32, shot: f32, st: i32, wk: i32) -> UHit {
        let mut h = UHit { dmg, fx: 0, dur: [0; 5], bd: 0.0, pd: 0.0, wk: 0 };
        match st {
            1 => { h.fx = FX_FIRE; h.dur[0] = 45; h.bd = shot * 0.04; }
            2 => { h.fx = FX_WATER; h.dur[1] = 60; }
            3 => { h.fx = FX_ICE; h.dur[2] = 40; }
            4 => { h.fx = FX_POISON; h.dur[3] = 50; h.pd = shot * 0.04; }
            5 => { h.wk = wk; }
            _ => {}
        }
        h
    }
}
use super::ord::{FX_FIRE, FX_WATER, FX_ICE, FX_POISON, FX_SAND, sec_ticks};

/// The hit records' arrays (SIM_KERNEL_HITS).
struct HitOut {
    acc: *mut i32, touch: *mut u8, hsx: *mut i32, scap: i32,
    sty: *mut u8, bd: *mut i32, pd: *mut i32, wkk: *mut i32, rdu: *mut i32,
    tl: *mut i32, pl: *mut i32, cnt: *mut i32,
}

/// A job's blocks (SIM_KERNEL_HITS): HIT_BLOCK entries of the touch list
/// (cnt[0]) and of the status sub-records (cnt[4]) taken at a time, so the
/// threads add to the shared counters once a block, not once a hit; the touch
/// list's unused entries -1 (passed over by the apply), the sub-records' left
/// zero; the sub-records taken counted in cnt[6] (the status pool's room).
/// full: the looks' lists seen full (bit 0 the view's, 1 the rest's). kb / kn:
/// the block of structure hit keys (hit.skeys, cnt[7]; unused entries
/// u64::MAX).
struct HitLoc { tb: i32, tn: i32, sb: i32, sn: i32, used: i32, full: u8, kb: i32, kn: i32 }
const HIT_BLOCK: i32 = 64;
impl HitLoc {
    fn new() -> HitLoc { HitLoc { tb: 0, tn: HIT_BLOCK, sb: 0, sn: HIT_BLOCK, used: 0, full: 0, kb: 0, kn: HIT_BLOCK } }
    /// The job's end: the touch block's and the keys' rest unused, the sub-records counted.
    #[inline(always)]
    unsafe fn finish(&self, o: &HitOut, sk: *mut u64) {
        use core::sync::atomic::{AtomicI32, Ordering::Relaxed};
        if self.tn < HIT_BLOCK { for i in self.tn..HIT_BLOCK { s(o.tl, (self.tb + i) as usize, -1); } }
        if self.kn < HIT_BLOCK && !sk.is_null() { for i in self.kn..HIT_BLOCK { s(sk, (self.kb + i) as usize, u64::MAX); } }
        if self.used > 0 { (&*(o.cnt.add(6) as *const AtomicI32)).fetch_add(self.used, Relaxed); }
    }
}

/// One hit on unit slot q (SIM_KERNEL_HITS): its damage in 1/16ths
/// (rounded half up) into q's sum (unit.hAcc, an atomic add: integers, the
/// same sum in any order); its statuses (bits as UHit::fx) with the longest
/// timers (hit.rdu, five a record) and the largest fire / poison tick damage
/// (Float32 bits of positive values, their integer max) and a watch as its
/// key (the max) in q's status sub-record (unit.hSx; hit.rsty, rbd, rpd,
/// rwk, rdu: only hits with a status take one, P[13] of them at most,
/// counted where they are listed); q listed at its first hit (unit.hTouch,
/// hit.tlist, cnt[0]); e (the entry: JS entries their index, the shots' P[0]
/// + theirs, the movement kernel's P[0] + P[14] + their list position; < 0
/// none) listed for its looks while fewer than `looks` are (hit.plist, cnt[1]).
#[inline(always)]
unsafe fn hit_one(q: usize, h: &UHit, e: i32, lv: &Looks, o: &HitOut, l: &mut HitLoc) {
    use core::sync::atomic::{AtomicI32, AtomicU8, Ordering::{AcqRel, Acquire, Relaxed, Release}};
    let ai = |p: *mut i32, i: usize| -> &AtomicI32 { &*(p.add(i) as *const AtomicI32) };
    let cnt = o.cnt;
    let dq = {
        let f = floorf(h.dmg * 16.0 + 0.5);
        if f > 0.0 { if f < 1.0e9 { f as i32 } else { 1_000_000_000 } } else { 0 }
    };
    if dq != 0 {
        ai(o.acc, q).fetch_add(dq, Relaxed);
    }
    let bit = (h.fx & 31) as u8;
    if bit != 0 || h.wk > 0 {
        // (Its status sub-record, taken by its first hit with a status:
        // unit.hSx its index + 1 (-1 while being taken, -2 none: past scap,
        // never expected, counted in cnt[5]); a hit on another thread
        // meanwhile waits the few instructions that takes.)
        let hx = ai(o.hsx, q);
        let mut x = hx.load(Acquire);
        loop {
            if x > 0 || x == -2 {
                break;
            }
            if x == 0 {
                match hx.compare_exchange(0, -1, AcqRel, Acquire) {
                    Ok(_) => {
                        if l.sn == HIT_BLOCK { l.sb = ai(cnt, 4).fetch_add(HIT_BLOCK, Relaxed); l.sn = 0; }
                        let t = l.sb + l.sn;
                        l.sn += 1;
                        x = if t < o.scap { l.used += 1; t + 1 } else { ai(cnt, 5).fetch_add(1, Relaxed); -2 };
                        hx.store(x, Release);
                        break;
                    }
                    Err(v) => {
                        x = v;
                        continue;
                    }
                }
            }
            core::hint::spin_loop();
            x = hx.load(Acquire);
        }
        if x > 0 {
            let ri = (x - 1) as usize;
            if bit != 0 {
                (&*(o.sty.add(ri) as *const AtomicU8)).fetch_or(bit, Relaxed);
                for j in 0..5 { if bit & (1 << j) != 0 && h.dur[j] > 0 { ai(o.rdu, ri * 5 + j).fetch_max(h.dur[j], Relaxed); } }
                if bit & FX_FIRE as u8 != 0 && h.bd > 0.0 { ai(o.bd, ri).fetch_max(h.bd.to_bits() as i32, Relaxed); }
                if bit & FX_POISON as u8 != 0 && h.pd > 0.0 { ai(o.pd, ri).fetch_max(h.pd.to_bits() as i32, Relaxed); }
            }
            if h.wk > 0 {
                ai(o.wkk, ri).fetch_max(h.wk, Relaxed);
            }
        }
    }
    let tb = &*(o.touch.add(q) as *const AtomicU8);
    if tb.load(Relaxed) == 0 && tb.swap(1, Relaxed) == 0 {
        if l.tn == HIT_BLOCK { l.tb = ai(cnt, 0).fetch_add(HIT_BLOCK, Relaxed); l.tn = 0; }
        s(o.tl, (l.tb + l.tn) as usize, q as i32);
        l.tn += 1;
    }
    if e < 0 || l.full == 3 {
        return;
    }
    // (Its look: in the view's list, or the few of the rest.)
    let (looks, ci, po, fb) = if lv.inside(q) { (lv.n, 1usize, 0usize, 1u8) } else { (lv.out, 3usize, lv.n.max(0) as usize, 2u8) };
    if l.full & fb != 0 {
        return;
    }
    if looks <= 0 || g(cnt, ci) >= looks {
        l.full |= fb;
        return;
    }
    let p = ai(cnt, ci).fetch_add(1, Relaxed);
    if p < looks {
        s(o.pl, po + p as usize, e);
    } else {
        l.full |= fb;
    }
}

/// The looks of a tick's hits (presentation only, which differs between
/// peers): up to n of hits on units within the page's view (a rectangle of
/// unit.x, unit.y: eighths of a pixel; none: every hit is within), up to out
/// of the rest after them.
struct Looks {
    n: i32,
    out: i32,
    xs: *const i32,
    ys: *const i32,
    r: [i32; 4],
}
impl Looks {
    #[inline(always)]
    unsafe fn inside(&self, q: usize) -> bool {
        if self.xs.is_null() || self.ys.is_null() {
            return true;
        }
        let (x, y) = (g(self.xs, q), g(self.ys, q));
        x >= self.r[0] && x <= self.r[2] && y >= self.r[1] && y <= self.r[3]
    }
}

/// Projectile type codes (tower.js _towerAcqTypes; pj.ty).
const PT_FIRE: u8 = 1;
const PT_WATER: u8 = 2;
const PT_POISON: u8 = 3;
const PT_ICE: u8 = 4;
const PT_ELEMENTS: u8 = 5;
const PT_SAND: u8 = 6;
const PT_WATCH: u8 = 7;
/// Unit type flags (pj.tfl, by unit.upT): immune to towers, then the resistances.
const UF_TURRET: u32 = 1;
const UF_FIRE: u32 = 2;
const UF_WATER: u32 = 4;
const UF_POISON: u32 = 8;
const UF_ICE: u32 = 16;
const UF_SAND: u32 = 32;

/// A shot's hit on its unit (Projectile.hit): its type's statuses (pj.ty;
/// level pj.lvl; durations and tick damage from pj.sd / pj.sp, else
/// applyStatusEffect's defaults; none the unit resists), its damage (none
/// when it resists the type's; elements: statuses only); a watch tower's watch
/// for its owner (key by the shot's id). The unit's flags `f` (UF_*).
#[inline(always)]
unsafe fn shot_hit(ty: u8, dmg: f64, lvl: i32, shots: i32, sd: i32, sp: f32, id: i32, own: i32, f: u32, rate: f64) -> UHit {
    let lv = lvl.max(1) as f64;
    let base = dmg / if shots > 1 { shots as f64 } else { 1.0 };
    let dur = |def: f64| if sd > 0 { sd } else { sec_ticks(def, rate) };
    let tick = |fac: f64, lo: f64| if sp >= 0.0 { sp } else { (if base * fac > 0.0 { base * fac } else { 0.5 }).max(lo) as f32 };
    let mut h = UHit { dmg: dmg as f32, fx: 0, dur: [0; 5], bd: 0.0, pd: 0.0, wk: 0 };
    let resist = |b: u32| f & b != 0;
    match ty {
        PT_FIRE => { if resist(UF_FIRE) { h.dmg = 0.0; } else { h.fx = FX_FIRE; h.dur[0] = dur(3.0 + lv * 0.5); h.bd = tick(0.05, 0.1); } }
        PT_ICE => { if resist(UF_ICE) { h.dmg = 0.0; } else { h.fx = FX_ICE; h.dur[2] = dur(3.0 + lv * 0.5); } }
        PT_WATER => { if resist(UF_WATER) { h.dmg = 0.0; } else { h.fx = FX_WATER; h.dur[1] = dur(6.0 + lv); } }
        PT_POISON => { if resist(UF_POISON) { h.dmg = 0.0; } else { h.fx = FX_POISON; h.dur[3] = dur(5.0 + lv); h.pd = tick(0.1, 0.1); } }
        PT_SAND => { if resist(UF_SAND) { h.dmg = 0.0; } else { h.fx = FX_SAND; h.dur[4] = dur(9.0); } }
        PT_ELEMENTS => {
            h.dmg = 0.0;
            let td = (if base * 0.2 > 0.0 { base * 0.2 } else { 0.5 }).max(0.1) as f32;
            if !resist(UF_POISON) { h.fx |= FX_POISON; h.dur[3] = sec_ticks(5.0 + lv, rate); h.pd = td; }
            if !resist(UF_FIRE) { h.fx |= FX_FIRE; h.dur[0] = sec_ticks(3.0 + lv * 0.5, rate); h.bd = td; }
            if !resist(UF_WATER) { h.fx |= FX_WATER; h.dur[1] = sec_ticks(6.0 + lv, rate); }
            if !resist(UF_ICE) { h.fx |= FX_ICE; h.dur[2] = sec_ticks(3.0 + lv * 0.5, rate); }
            if !resist(UF_SAND) { h.fx |= FX_SAND; h.dur[4] = sec_ticks(9.0, rate); }
        }
        PT_WATCH => { h.wk = (dur(4.0 + lv).min(2047) << 20) | ((id & 0xFFFF) << 4) | ((own + 1) & 15); }
        _ => {}
    }
    h
}

/// SIM_KERNEL_HITS: the tick's hits on units, in no order (hit_one): jobs
/// 0..P[3] the JS entries (P[0] of them, P[1] a job: hit.q target slot or
/// -1, hit.dmg, hit.sty, hit.wk the watch key), jobs P[3]..P[3] + P[16] the
/// step's shots that hit a unit (pj.uev, P[14] of them, P[15] a job: their
/// slot; shot_hit, then their blast: every unit of another owner within
/// pj.br of where it hit, the unit itself and those immune to towers aside,
/// takes pj.bd, fire's with its burn), the rest the movement kernel's
/// attack lists (P[5] chunks of P[6] slots, P[4] chunks a job: mv.hita
/// attacker, mv.hitt target, mv.hitc per chunk; the attacker's damage,
/// style and watch key from its columns: unit.atkDmg, atkSty, atkWatch,
/// owner, id).
/// Arrays: hit.q, hit.dmg, hit.sty, hit.wk, mv.hita, mv.hitt, mv.hitc,
/// unit.atkDmg, unit.atkSty, unit.atkWatch, unit.owner, unit.id, unit.hAcc,
/// unit.hTouch, hit.rsty, hit.rbd, hit.rpd, hit.rwk (the status
/// sub-records, by unit.hSx: hit_one), hit.tlist, hit.plist, hit.cnt, ?unit.atkN (the attack's shots, mv.rs
/// fire: its damage that many times), unit.statRow, eff.hot, ?occ.offsets,
/// ?unit.x, ?unit.y (the view's test: Looks), unit.hSx, hit.rdu; the shots
/// (29..): pj.uev, pj.arg, pj.dmg, pj.ty, pj.lvl, pj.sd, pj.sp, pj.shots,
/// pj.id, pj.own, pj.x, pj.y, pj.bd, pj.br, pj.tfl, unit.upT, ix.stamp,
/// ix.start, ix.cnt, sep.eslot, unit.live, unit.dead, unit.x, unit.y; [53]
/// hit.skeys: the attack lists' hits on structures as k_struct_hits' keys
/// (cnt[7] of them, in blocks: HitLoc).
/// P: [0] JS entries, [1] per job, [2] looks in the view, [3] JS jobs, [4]
/// chunks a job, [5] chunks, [6] chunk slots, [7] chunks by offsets,
/// [8]..[11] the view (x0, y0, x1, y1; [8] > [10]: none), [12] looks of the
/// rest (cnt[3]), [13] status sub-records, [14] shots, [15] shots a job,
/// [16] shot jobs, [17] grid width, [18] grid height, [19] tile, [20] the
/// index's epoch, [21] unit types flagged, [22] flags of the others, [23]
/// tick rate.
#[no_mangle]
pub unsafe extern "C" fn k_hits(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (hq, hd, hs, hw) = (k.p::<i32>(0), k.p::<f32>(1), k.p::<u8>(2), k.p::<i32>(3));
    let (ha, ht, hc) = (k.p::<i32>(4), k.p::<i32>(5), k.p::<i32>(6));
    let (ast, awt, own, uid) = (k.p::<u8>(8), k.p::<i32>(9), k.p::<i8>(10), k.p::<i32>(11));
    let o = HitOut { acc: k.p::<i32>(12), touch: k.p::<u8>(13), sty: k.p::<u8>(14), bd: k.p::<i32>(15), pd: k.p::<i32>(16), wkk: k.p::<i32>(17),
        tl: k.p::<i32>(18), pl: k.p::<i32>(19), cnt: k.p::<i32>(20), hsx: k.p::<i32>(27), rdu: k.p::<i32>(28), scap: k.i(13) };
    let atn = k.p::<u8>(21);
    let rows=k.p::<i16>(22);let hot=k.p::<f32>(23);
    let n = k.i(0);
    let view = k.i(8) <= k.i(10);
    let lv = Looks { n: k.i(2), out: k.i(12), xs: if view { k.p::<i32>(25) } else { core::ptr::null() }, ys: if view { k.p::<i32>(26) } else { core::ptr::null() },
        r: [k.i(8), k.i(9), k.i(10), k.i(11)] };
    let js_jobs = k.i(3);
    let (npj, pj_jobs) = (k.i(14).max(0), k.i(16).max(0));
    let mut l = HitLoc::new();
    let sk = k.p::<u64>(53);
    hits_job(&k, chunk, js_jobs, npj, pj_jobs, n, hq, hd, hs, hw, ha, ht, hc, ast, awt, own, uid, atn, rows, hot, sk, &lv, &o, &mut l);
    l.finish(&o, sk);
}
#[inline(always)]
unsafe fn hits_job(k: &K, chunk: i32, js_jobs: i32, npj: i32, pj_jobs: i32, n: i32, hq: *const i32, hd: *const f32, hs: *const u8, hw: *const i32,
    ha: *const i32, ht: *const i32, hc: *const i32, ast: *const u8, awt: *const i32, own: *const i8, uid: *const i32, atn: *const u8, rows: *const i16, hot: *const f32,
    sk: *mut u64, lv: &Looks, o: &HitOut, l: &mut HitLoc) {
    if chunk < js_jobs {
        let (i0, i1) = job(chunk, k.i(1), n);
        for i in i0..i1 {
            let q = g(hq, i);
            if q < 0 {
                continue;
            }
            hit_one(q as usize, &UHit::melee(g(hd, i), g(hd, i), g(hs, i) as i32, g(hw, i)), i as i32, lv, o, l);
        }
        return;
    }
    if chunk < js_jobs + pj_jobs {
        let (uev, parg, pdmg, pty, plvl, psd, psp, pshots, pid, pown, pxs, pys, pbd, pbr, tfl, upt) = (k.p::<i32>(29), k.p::<i32>(30), k.p::<f64>(31), k.p::<u8>(32),
            k.p::<i32>(33), k.p::<i32>(34), k.p::<f32>(35), k.p::<i32>(36), k.p::<i32>(37), k.p::<i8>(38), k.p::<f64>(39), k.p::<f64>(40), k.p::<f64>(41), k.p::<f64>(42),
            k.p::<u8>(43), k.p::<i16>(44));
        let (stamp, start, count, eslot, live, dead, ux, uy) = (k.p::<i32>(45), k.p::<i32>(46), k.p::<i32>(47), k.p::<i32>(48), k.p::<u8>(49), k.p::<u8>(50), k.p::<i32>(51), k.p::<i32>(52));
        let (w, hh, tile, epoch, ntf, fdef, rate) = (k.i(17), k.i(18), k.f(19), k.i(20), k.i(21), k.i(22) as u32, k.f(23));
        let flags = |q: usize| { let t = g(upt, q) as i32; if t >= 0 && t < ntf { g(tfl, t as usize) as u32 } else { fdef } };
        let (i0, i1) = job(chunk - js_jobs, k.i(15), npj);
        for i in i0..i1 {
            let sl = g(uev, i) as usize;
            let q = g(parg, sl);
            if q < 0 { continue; }
            let q = q as usize;
            let f = flags(q);
            if f & UF_TURRET != 0 { continue; }
            let (ty, own0) = (g(pty, sl), g(pown, sl) as i32);
            let h = shot_hit(ty, g(pdmg, sl), g(plvl, sl), g(pshots, sl), g(psd, sl), g(psp, sl), g(pid, sl), own0, f, rate);
            hit_one(q, &h, n + i as i32, lv, o, l);
            // Its blast: the units' tiles within reach, entries by tile.
            let (bdm, br) = (g(pbd, sl), g(pbr, sl));
            if !(bdm > 0.0 && br > 0.0) || stamp.is_null() { continue; }
            let (x, y) = (g(pxs, sl), g(pys, sl));
            let burn = if ty == PT_FIRE { sec_ticks(3.0 + g(plvl, sl).max(1) as f64 * 0.5, rate) } else { 0 };
            let sd = g(psd, sl);
            let fire = UHit { dmg: bdm as f32, fx: FX_FIRE, dur: [if sd > 0 { sd } else { burn }, 0, 0, 0, 0], bd: (if bdm * 0.05 > 0.0 { bdm * 0.05 } else { 0.5 }).max(0.1) as f32, pd: 0.0, wk: 0 };
            let plain = UHit { dmg: bdm as f32, fx: 0, dur: [0; 5], bd: 0.0, pd: 0.0, wk: 0 };
            let r2 = br * br;
            let gx0 = (floor((x - br) / tile) as i32).max(0); let gx1 = (floor((x + br) / tile) as i32).min(w - 1);
            let gy0 = (floor((y - br) / tile) as i32).max(0); let gy1 = (floor((y + br) / tile) as i32).min(hh - 1);
            for gy in gy0..=gy1 {
                for gx in gx0..=gx1 {
                    let ck = (gy * w + gx) as usize;
                    if g(stamp, ck) != epoch { continue; }
                    let e0 = g(start, ck);
                    for e in e0..e0 + g(count, ck) {
                        let s2 = g(eslot, e as usize);
                        if s2 < 0 { continue; }
                        let s2 = s2 as usize;
                        if s2 == q || g(live, s2) == 0 || g(dead, s2) != 0 || g(own, s2) as i32 == own0 { continue; }
                        let dx = g(ux, s2) as f64 * 0.125 - x; let dy = g(uy, s2) as f64 * 0.125 - y;
                        if dx * dx + dy * dy > r2 { continue; }
                        let f2 = flags(s2);
                        if f2 & UF_TURRET != 0 { continue; }
                        hit_one(s2, if burn > 0 && f2 & UF_FIRE == 0 { &fire } else { &plain }, -1, lv, o, l);
                    }
                }
            }
        }
        return;
    }
    if ha.is_null() || ht.is_null() || hc.is_null() {
        return;
    }
    let per = k.i(4).max(1);
    let (c0, c1) = job(chunk - js_jobs - pj_jobs, per, k.i(5));
    let ch = k.i(6).max(0) as usize;
    for c in c0..c1 {
        let b = if k.i(7)!=0 {g(k.p::<i32>(24),c).max(0) as usize}else{c * ch};
        for j in b..b + g(hc, c).max(0) as usize {
            let a = g(ha, j);
            let q = g(ht, j);
            if q < 0 {
                // (A hit on a structure, -(tile + 2): its key for k_struct_hits, by the attacker's id, then its place.)
                if q < -1 && a >= 0 && !sk.is_null() {
                    if l.kn == HIT_BLOCK { l.kb = (&*(o.cnt.add(7) as *const core::sync::atomic::AtomicI32)).fetch_add(HIT_BLOCK, core::sync::atomic::Ordering::Relaxed); l.kn = 0; }
                    s(sk, (l.kb + l.kn) as usize, ((g(uid, a as usize) as u32 as u64) << 25) | j as u64);
                    l.kn += 1;
                }
                continue;
            }
            let at = a as usize;
            let st = g(ast, at) as i32;
            let wk = if st == 5 { let w = g(awt, at); if w > 0 { (w.min(2047) << 20) | ((g(uid, at) & 0xFFFF) << 4) | ((g(own, at) as i32 + 1) & 15) } else { 0 } } else { 0 };
            let shots = if atn.is_null() { 1 } else { g(atn, at).max(1) };
            let shot = flat_stat(rows,hot,at,5);
            let dmg = if shots > 1 { shot * shots as f32 } else { shot };
            hit_one(q as usize, &UHit::melee(dmg, shot, st, wk), n + npj + j as i32, lv, o, l);
        }
    }
}

/// SIM_KERNEL_HITS_APPLY: the units hit this tick (hit.tlist, P[0] of
/// them, P[1] a job; their status sub-records by unit.hSx, cleared with it):
/// the sum of their hits off their energy (none for a
/// unit fallen already), what it lost (no more than it had) into its
/// owner's shrine count (hit.shr[job * P[2] + owner], fixed point P[3]),
/// their hits' statuses (the longer timer, the larger tick damage), a
/// watch (its team: the timer kept longer when the same team, else
/// set; unit.wTeam; a unit watched anew, by another team, listed: hit.wlist,
/// cnt[2]), fallen at no energy left; their sums cleared.
/// A unit given a status takes its status record first (lib.rs st_take;
/// room for one per listed unit is made before the job).
/// Arrays: hit.tlist, unit.hAcc, unit.hTouch, hit.rsty, hit.rbd,
/// hit.rpd, unit.energy, unit.dead, unit.owner, unit.stIx, unit.stBu,
/// unit.stBd, unit.stWe, unit.stFr, unit.stPo, unit.stPd, hit.shr,
/// hit.rwk, unit.stWa, unit.wTeam, hit.wlist, hit.cnt, st.hdr, st.free,
/// unit.hSx, unit.stSa, hit.rdu.
#[no_mangle]
pub unsafe extern "C" fn k_hits_apply(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let tl = k.p::<i32>(0);
    let (acc, touch, sty, bd, pd) = (k.p::<i32>(1), k.p::<u8>(2), k.p::<u8>(3), k.p::<i32>(4), k.p::<i32>(5));
    let hsx = k.p::<i32>(24);
    let (en, dead, own, ston) = (k.p::<f32>(6), k.p::<u8>(7), k.p::<i8>(8), k.p::<i32>(9));
    let (hdr, fre) = (k.p::<i32>(22), k.p::<i32>(23));
    let (burn, btd, wet, frz, poi, ptd, shr) = (k.p::<u16>(10), k.p::<f32>(11), k.p::<u16>(12), k.p::<u16>(13), k.p::<u16>(14), k.p::<f32>(15), k.p::<f64>(16));
    let (wkk, wch, wtm) = (k.p::<i32>(17), k.p::<u16>(18), k.p::<i8>(19));
    let (wl, cnt) = (k.p::<i32>(20), k.p::<i32>(21));
    let (sand, rdu) = (k.p::<u16>(25), k.p::<i32>(26));
    let no = k.i(2).max(0) as usize;
    let scale = k.f(3);
    let sh = chunk.max(0) as usize * no;
    for o in 0..no {
        s(shr, sh + o, 0.0);
    }
    let (i0, i1) = job(chunk, k.i(1), k.i(0));
    for i in i0..i1 {
        let q = g(tl, i);
        if q < 0 {
            continue;
        }
        let q = q as usize;
        let dq = g(acc, q);
        s(acc, q, 0);
        s(touch, q, 0);
        let x = g(hsx, q);
        let mut du = [0i32; 5];
        let (st, wk, b, p) = if x > 0 {
            let r = (x - 1) as usize;
            let v = (g(sty, r), g(wkk, r), f32::from_bits(g(bd, r) as u32), f32::from_bits(g(pd, r) as u32));
            s(sty, r, 0);
            s(bd, r, 0);
            s(pd, r, 0);
            s(wkk, r, 0);
            for j in 0..5 { du[j] = g(rdu, r * 5 + j); s(rdu, r * 5 + j, 0); }
            v
        } else {
            (0u8, 0i32, 0.0f32, 0.0f32)
        };
        if x != 0 {
            s(hsx, q, 0);
        }
        if g(dead, q) != 0 {
            continue;
        }
        let before = g(en, q);
        let after = before - dq as f32 * 0.0625;
        s(en, q, after);
        let lost = if after < 0.0 { before } else { before - after };
        if lost > 0.0 && lost.is_finite() {
            let o = g(own, q) as i32;
            if o >= 0 && (o as usize) < no {
                let c = shr.add(sh + o as usize);
                *c += round_half_up(lost as f64 * scale);
            }
        }
        // (Its status record, taken for a status or a watch: 0 only when the
        // pool had no room, never expected; the zeros' record is not written.)
        let r = if st != 0 || wk > 0 { let r = g(ston, q); if r != 0 { r as usize } else { st_take(hdr, fre, ston, q) as usize } } else { 0 };
        if st != 0 && r != 0 {
            let st = st as u32;
            if st & FX_FIRE != 0 { s(burn, r, g(burn, r).max(sat16(du[0]))); s(btd, r, g(btd, r).max(b)); }
            if st & FX_WATER != 0 { s(wet, r, g(wet, r).max(sat16(du[1]))); }
            if st & FX_ICE != 0 { s(frz, r, g(frz, r).max(sat16(du[2]))); }
            if st & FX_POISON != 0 { s(poi, r, g(poi, r).max(sat16(du[3]))); s(ptd, r, g(ptd, r).max(p)); }
            if st & FX_SAND != 0 { s(sand, r, g(sand, r).max(sat16(du[4]))); }
        }
        if wk > 0 && r != 0 {
            let dur = wk >> 20;
            let team = ((wk & 15) - 1) as i8;
            if g(wch, r) > 0 && g(wtm, q) == team {
                s(wch, r, g(wch, r).max(sat16(dur)));
            } else {
                s(wch, r, sat16(dur));
                let t = (&*(cnt.add(2) as *const core::sync::atomic::AtomicI32)).fetch_add(1, core::sync::atomic::Ordering::Relaxed);
                s(wl, t as usize, q as i32);
            }
            s(wtm, q, team);
        }
        if after <= 0.0 {
            s(dead, q, 1);
        }
    }
}

#[inline(always)]
fn round_half_up(v: f64) -> f64 {
    let f = v + 0.5;
    let t = f as i64 as f64;
    if t > f { t - 1.0 } else { t }
}

// =====================================================================
// VISIBILITY COVER OF UNITS (renderer.js _visCoverUnits)
// =====================================================================

/// SIM_KERNEL_VIS_SNAP: per slot its position (vt.p: its tile and where in
/// it) and sight key (vt.key): steps | (player + 1) << 8 | (watching team +
/// 1) << 16, or -1 (dead, absent, no stat row or range): the steps its stat
/// row's (eff.rVsA, renderer.js _visCoverSyncUnit), its owner, a watching
/// team (wTeam while its watch timer runs, stWa by its status record stIx)
/// other than its owner. Arrays: unit.x, unit.y, unit.dead, unit.sepKey,
/// unit.statRow, eff.rVsA, unit.owner, unit.wTeam, vt.p, unit.stIx, vt.key,
/// unit.stWa. P: [0] slots, [1] per job, [2] players, [3] absent key, [4]
/// TILE, [5] / [6] grid.
#[no_mangle]
pub unsafe extern "C" fn k_vis_snap(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (xs, ys, dead, sk, srow, rvsa, own, wteam) = (k.p::<i32>(0), k.p::<i32>(1), k.p::<u8>(2), k.p::<u32>(3), k.p::<i16>(4), k.p::<i8>(5), k.p::<i8>(6), k.p::<i8>(7));
    let (tp, stix, key, stwa) = (k.p::<i32>(8), k.p::<i32>(9), k.p::<i32>(10), k.p::<u16>(11));
    let np = k.i(2);
    let absent = k.f(3) as u32;
    let itile = (1.0 / (k.f(4) * 8.0)) as f32;
    let (w, h) = (k.i(5), k.i(6));
    let (s0, s1) = job(chunk, k.i(1), k.i(0));
    // (Empty slabs ([12] sl.sfree, P[7] its slabs): no sight there, the key alone.)
    let (sfree, nsl) = (k.p::<u8>(12), k.i(7).max(0) as usize);
    if !sfree.is_null() && nsl > 0 {
        slab_runs(sfree, nsl, s0, s1, |r0, r1, empty| if empty { for q in r0..r1 { s(key, q, -1); } } else { vis_snap_range(xs, ys, dead, sk, srow, rvsa, own, wteam, tp, stix, key, stwa, np, absent, itile, w, h, r0, r1); });
        return;
    }
    vis_snap_range(xs, ys, dead, sk, srow, rvsa, own, wteam, tp, stix, key, stwa, np, absent, itile, w, h, s0, s1);
}
#[inline(always)]
unsafe fn vis_snap_range(xs: *const i32, ys: *const i32, dead: *const u8, sk: *const u32, srow: *const i16, rvsa: *const i8, own: *const i8, wteam: *const i8,
    tp: *mut i32, stix: *const i32, key: *mut i32, stwa: *const u16, np: i32, absent: u32, itile: f32, w: i32, h: i32, s0: usize, s1: usize) {
    // Four slots a lane (vis_tile_of's arithmetic in f32 lanes, the same
    // results; the sight key's table reads per lane), the rest one by one.
    let mut q = s0;
    let (it, zero, m1) = (f32x4_splat(itile), i32x4_splat(0), i32x4_splat(-1));
    let (lo, hi, p3, p7) = (f32x4_splat(-1e9), f32x4_splat(1e9), f32x4_splat(0.3), f32x4_splat(0.7));
    let (wv, hv, npv, absv) = (i32x4_splat(w), i32x4_splat(h), i32x4_splat(np), i32x4_splat(absent as i32));
    let have_rv = !rvsa.is_null();
    while q + 4 <= s1 {
        let fx = f32x4_mul(f32x4_convert_i32x4(v128_load(xs.add(q) as *const v128)), it);
        let fy = f32x4_mul(f32x4_convert_i32x4(v128_load(ys.add(q) as *const v128)), it);
        let fin = v128_and(v128_and(f32x4_gt(fx, lo), f32x4_lt(fx, hi)), v128_and(f32x4_gt(fy, lo), f32x4_lt(fy, hi)));
        let (gxf, gyf) = (f32x4_floor(fx), f32x4_floor(fy));
        let (gx, gy) = (i32x4_trunc_sat_f32x4(gxf), i32x4_trunc_sat_f32x4(gyf));
        let inb = v128_and(v128_and(i32x4_ge(gx, zero), i32x4_ge(gy, zero)), v128_and(i32x4_lt(gx, wv), i32x4_lt(gy, hv)));
        let (rx, ry) = (f32x4_sub(fx, gxf), f32x4_sub(fy, gyf));
        let fl = v128_or(v128_or(v128_and(f32x4_lt(rx, p3), i32x4_splat(1)), v128_and(f32x4_ge(rx, p7), i32x4_splat(2))),
            v128_or(v128_and(f32x4_lt(ry, p3), i32x4_splat(4)), v128_and(f32x4_ge(ry, p7), i32x4_splat(8))));
        let t = v128_or(i32x4_shl(i32x4_add(i32x4_mul(gy, wv), gx), 4), fl);
        v128_store(tp.add(q) as *mut v128, v128_bitselect(t, m1, v128_and(fin, inb)));
        // (Sight: not dead, in the index, a stat row with a range.)
        let d = u32x4_extend_low_u16x8(u16x8_extend_low_u8x16(v128_load32_zero(dead.add(q) as *const u32)));
        let rw = i32x4_extend_low_i16x8(v128_load64_zero(srow.add(q) as *const u64));
        let cand = v128_and(v128_and(i32x4_eq(d, zero), i32x4_ne(v128_load(sk.add(q) as *const v128), absv)), i32x4_ge(rw, zero));
        if !have_rv || !v128_any_true(cand) {
            v128_store(key.add(q) as *mut v128, m1);
            q += 4;
            continue;
        }
        let r4 = |l: usize| { let r = g(srow, q + l) as i32; if r >= 0 { g(rvsa, r as usize) as i32 } else { -1 } };
        let st = i32x4(r4(0), r4(1), r4(2), r4(3));
        let o = i32x4_extend_low_i16x8(i16x8_extend_low_i8x16(v128_load32_zero(own.add(q) as *const u32)));
        let p1 = v128_bitselect(o, m1, v128_and(i32x4_ge(o, zero), i32x4_lt(o, npv)));
        // (A watching team: only slots with a status record.)
        let ix = v128_load(stix.add(q) as *const v128);
        let p2 = if v128_any_true(i32x4_gt(ix, zero)) {
            let w4 = |l: usize| {
                let ix = g(stix, q + l);
                let p1l = { let o = g(own, q + l) as i32; if o >= 0 && o < np { o } else { -1 } };
                if ix > 0 && g(stwa, ix as usize) > 0 { let t = g(wteam, q + l) as i32; if t >= 0 && t < np && t != p1l { return t; } }
                -1
            };
            i32x4(w4(0), w4(1), w4(2), w4(3))
        } else { m1 };
        let kv = v128_or(v128_or(v128_and(st, i32x4_splat(63)), i32x4_shl(i32x4_add(p1, i32x4_splat(1)), 8)), i32x4_shl(i32x4_add(p2, i32x4_splat(1)), 16));
        let ok = v128_and(v128_and(cand, i32x4_ge(st, zero)), v128_or(i32x4_ge(p1, zero), i32x4_ge(p2, zero)));
        v128_store(key.add(q) as *mut v128, v128_bitselect(kv, m1, ok));
        q += 4;
    }
    for q in q..s1 {
        s(tp, q, vis_tile_of(g(xs, q), g(ys, q), itile, w, h));
        let r = g(srow, q) as i32;
        let st = if r >= 0 && !rvsa.is_null() { g(rvsa, r as usize) as i32 } else { -1 };
        let mut kv = -1;
        if g(dead, q) == 0 && g(sk, q) != absent && st >= 0 {
            let o = g(own, q) as i32;
            let p1 = if o >= 0 && o < np { o } else { -1 };
            let mut p2 = -1;
            let ix = g(stix, q);
            if ix > 0 && g(stwa, ix as usize) > 0 { let t = g(wteam, q) as i32; if t >= 0 && t < np && t != p1 { p2 = t; } }
            if p1 >= 0 || p2 >= 0 { kv = (st & 63) | ((p1 + 1) << 8) | ((p2 + 1) << 16); }
        }
        s(key, q, kv);
    }
}

/// A position (eighths of a pixel) as its tile index << 4 and where in the
/// tile it is: bit 0 within 0.3 of its left edge, 1 of its right (0.7 on),
/// 2 / 3 its top / bottom; -1 off the map. The seed marks the tiles beside it
/// on those sides (k_vis_seed).
#[inline(always)]
fn vis_tile_of(x: i32, y: i32, itile: f32, w: i32, h: i32) -> i32 {
    let fx = x as f32 * itile;
    let fy = y as f32 * itile;
    if !(fx > -1e9 && fx < 1e9 && fy > -1e9 && fy < 1e9) {
        return -1;
    }
    let gxf = floorf(fx);
    let gyf = floorf(fy);
    let (gx, gy) = (gxf as i32, gyf as i32);
    if gx < 0 || gy < 0 || gx >= w || gy >= h {
        return -1;
    }
    let (rx, ry) = (fx - gxf, fy - gyf);
    let fl = (rx < 0.3) as i32 | ((rx >= 0.7) as i32) << 1 | ((ry < 0.3) as i32) << 2 | ((ry >= 0.7) as i32) << 3;
    (gy * w + gx) << 4 | fl
}

/// An area's seed for player p: the most steps this stamp (atomic max of
/// stamp << 6 | steps); its first mark this stamp lists it.
#[inline(always)]
pub(crate) unsafe fn vis_seed(seed: *mut i32, list: *mut i32, cnt: *mut i32, p: usize, base: usize, ar: usize, val: i32, stamp: i32) {
    let cell = &*(seed.add(base + ar) as *const core::sync::atomic::AtomicI32);
    let mut cur = cell.load(core::sync::atomic::Ordering::Relaxed);
    while cur < val {
        match cell.compare_exchange(cur, val, core::sync::atomic::Ordering::Relaxed, core::sync::atomic::Ordering::Relaxed) {
            Ok(_) => {
                if (cur >> 6) != stamp {
                    let c = &*(cnt.add(p) as *const core::sync::atomic::AtomicI32);
                    let i = c.fetch_add(1, core::sync::atomic::Ordering::Relaxed);
                    s(list, base + i as usize, ar as i32);
                }
                return;
            }
            Err(prev) => cur = prev,
        }
    }
}

/// SIM_KERNEL_VIS_SEED: every unit of the snapshot with a sight key marks the
/// areas under its +-0.3 tile window for its player and a watching team
/// (vis.useed, listed in vis.ulist from player * A, vis.ucnt[player] of
/// them). Arrays: vt.p, -, vt.key, vis.useed, vis.ulist, vis.ucnt, vt.agrid.
/// P: [0] slots, [1] per job, [2] tile, [3]/[4] grid, [6] areas, [7]
/// players, [8] stamp.
#[no_mangle]
pub unsafe extern "C" fn k_vis_seed(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (xs, ys, keyp, seed, list, cnt, ag) = (k.p::<i32>(0), k.p::<i32>(1), k.p::<i32>(2), k.p::<i32>(3), k.p::<i32>(4), k.p::<i32>(5), k.p::<i32>(6));
    let _ = ys;
    let (w, h, na, np, stamp) = (k.i(3), k.i(4), k.i(6), k.i(7), k.i(8));
    let (s0, s1) = job(chunk, k.i(1), k.i(0));
    // (Units stand packed in slot order: most marks repeat one this job already made. A small cache of the job's own
    // marks (player's base + area -> the most it marked there) skips those, and a unit at the same place with the same
    // key as the one before it is skipped whole: the seed is a max, so the same result.)
    let mut ck = [0u32; 256];
    let mut cv = [0i32; 256];
    let (ckp, cvp) = (ck.as_mut_ptr(), cv.as_mut_ptr());
    let (mut ptp, mut pkey) = (-1i32, -1i32);
    let mark = |p: i32, ar: i32, val: i32| {
        let id = (p * na + ar) as u32;
        let h = (id.wrapping_mul(0x9E37_79B1) >> 24) as usize;
        if *ckp.add(h) == id + 1 && *cvp.add(h) >= val { return; }
        vis_seed(seed, list, cnt, p as usize, (p * na) as usize, ar as usize, val, stamp);
        *ckp.add(h) = id + 1; *cvp.add(h) = val;
    };
    for q in s0..s1 {
        let key = g(keyp, q);
        if key < 0 {
            continue;
        }
        let tp = g(xs, q);
        if tp < 0 {
            continue;
        }
        if tp == ptp && key == pkey {
            continue;
        }
        ptp = tp; pkey = key;
        let (t, fl) = (tp >> 4, tp & 15);
        let (gx, gy) = (irem(t, w), idiv(t, w));
        // (Arithmetic, not branches: LLVM made those a lookup table, a data segment.)
        let x0 = gx - (fl & 1);
        let x1 = gx + ((fl >> 1) & 1);
        let y0 = gy - ((fl >> 2) & 1);
        let y1 = gy + ((fl >> 3) & 1);
        let p1 = ((key >> 8) & 255) - 1;
        let p2 = ((key >> 16) & 255) - 1;
        let val = (stamp << 6) | (key & 63);
        for ty in y0..=y1 {
            if ty < 0 || ty >= h {
                continue;
            }
            for tx in x0..=x1 {
                if tx < 0 || tx >= w {
                    continue;
                }
                let ar = g(ag, (ty * w + tx) as usize);
                if !(ar >= 0 && ar < na) {
                    continue;
                }
                if p1 >= 0 && p1 < np {
                    mark(p1, ar, val);
                }
                if p2 >= 0 && p2 < np {
                    mark(p2, ar, val);
                }
            }
        }
    }
}

/// SIM_KERNEL_VIS_SPREAD (job = player): from this stamp's seeds the steps
/// spread over the area graph (CSR vt.aoff / vt.anb), one less per
/// neighbour; every area reached is covered. Against the last run's covered
/// areas (vis.uprev, vis.uprevn; vis.ust 1 for those): newly covered in
/// vis.uplus, no longer covered in vis.uminus (vis.udiff[2p], [2p + 1]).
/// Arrays: vis.useed, vis.ulist, vis.ucnt, vt.aok, vt.aoff, vt.anb,
/// vis.urem, vis.ubufB, vis.ucur, vis.ubufA, vis.ubufC, vis.ust,
/// vis.uprev, vis.uprevn, vis.uplus, vis.uminus, vis.udiff.
/// P: [0] areas, [1] players, [2] stamp.
#[no_mangle]
pub unsafe extern "C" fn k_vis_spread(a: u32, p_: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (seed, list, cnt, aok, off, nb) = (k.p::<i32>(0), k.p::<i32>(1), k.p::<i32>(2), k.p::<u8>(3), k.p::<i32>(4), k.p::<i32>(5));
    let (rem, bb, cur) = (k.p::<i8>(6), k.p::<i32>(7), k.p::<i32>(8));
    let (mut lv, mut nx) = (k.p::<i32>(9), k.p::<i32>(10));
    let (st, prev, prevn, plus, minus, diff) = (k.p::<u8>(11), k.p::<i32>(12), k.p::<i32>(13), k.p::<i32>(14), k.p::<i32>(15), k.p::<i32>(16));
    let na = k.i(0);
    let stamp = k.i(2);
    let p = p_.max(0) as usize;
    let base = p * na.max(0) as usize;
    let n = g(cnt, p).max(0) as usize;
    // (Seeds by steps: a counting sort, its counts on the stack.)
    let mut counts = [0i32; 66];
    let cp = counts.as_mut_ptr();
    let mut nc = 0usize;
    let mut top = -1i32;
    for i in 0..n {
        let ar = g(list, base + i);
        if !(ar >= 0 && ar < na) || g(aok, ar as usize) == 0 {
            continue;
        }
        let au = ar as usize;
        let v = g(seed, base + au);
        if (v >> 6) != stamp {
            continue;
        }
        let r = v & 63;
        let rm = g(rem, base + au) as i32;
        if rm < 0 {
            s(cur, base + nc, ar);
            nc += 1;
        }
        if r > rm {
            s(rem, base + au, r as i8);
            *cp.add(r as usize + 1) += 1;
            if r > top {
                top = r;
            }
        }
    }
    for r in 1..=64usize {
        *cp.add(r) += *cp.add(r - 1);
    }
    let mut pos = [0i32; 65];
    let pp = pos.as_mut_ptr();
    for r in 0..64usize {
        *pp.add(r) = *cp.add(r);
    }
    for i in 0..nc {
        let ar = g(cur, base + i) as usize;
        let r = g(rem, base + ar) as usize;
        let o = *pp.add(r);
        s(bb, base + o as usize, ar as i32);
        *pp.add(r) = o + 1;
    }
    // Level by level, most steps first.
    let mut nl = 0usize;
    let mut r = top;
    while r > 0 {
        let mut nn = 0usize;
        let rm1 = (r - 1) as i8;
        // (The level's areas: those reached from the level above, then its seeds.)
        for pass in 0..2 {
            let (i0, i1) = if pass == 0 { (0usize, nl) } else { (*cp.add(r as usize) as usize, *cp.add(r as usize + 1) as usize) };
            for i in i0..i1 {
                let ar = if pass == 0 { g(lv, base + i) } else { g(bb, base + i) } as usize;
                if g(rem, base + ar) as i32 != r {
                    continue;
                }
                let o1 = g(off, ar + 1);
                for j in g(off, ar)..o1 {
                    let q = g(nb, j as usize) as usize;
                    let rq = g(rem, base + q);
                    if rq >= rm1 {
                        continue;
                    }
                    if rq < 0 {
                        s(cur, base + nc, q as i32);
                        nc += 1;
                    }
                    s(rem, base + q, rm1);
                    if r > 1 {
                        s(nx, base + nn, q as i32);
                        nn += 1;
                    }
                }
            }
        }
        let sw = lv;
        lv = nx;
        nx = sw;
        nl = nn;
        r -= 1;
    }
    // Against the last run.
    let (mut nm, mut npl) = (0usize, 0usize);
    for i in 0..g(prevn, p).max(0) as usize {
        let ar = g(prev, base + i) as usize;
        if g(rem, base + ar) < 0 {
            s(minus, base + nm, ar as i32);
            nm += 1;
            s(st, base + ar, 0);
        }
    }
    for i in 0..nc {
        let ar = g(cur, base + i) as usize;
        if g(st, base + ar) == 0 {
            s(plus, base + npl, ar as i32);
            npl += 1;
            s(st, base + ar, 1);
        }
        s(rem, base + ar, -1);
        s(prev, base + i, ar as i32);
    }
    s(prevn, p, nc as i32);
    s(diff, 2 * p, npl as i32);
    s(diff, 2 * p + 1, nm as i32);
}

// =====================================================================
// THE COMBAT BRAIN (BRAIN_OFF_MAIN_THREAD_PLAN.md)
// =====================================================================

/// The thread's scratch (words) from the argument block (words 1000, 1001:
/// sim_parallel.js _simRust). Its first four words are a tag (which kernel
/// left state there) and that kernel's own words; kernels that use the
/// scratch without keeping state start after them.
#[inline(always)]
unsafe fn scratch(a: *const i32) -> (*mut i32, usize) {
    (waddr(*a.add(1000) as u32) as *mut i32, (*a.add(1001)).max(0) as usize)
}
const TAG_BRAIN: i32 = 0x4252_4149;
const TAG_EFF: i32 = 0x4546_4641;

/// SIM_KERNEL_COMBAT_BRAIN: per unit of the acquisition snapshot (acq.*)
/// its instruction: keep its target while alive and in sight, else take the
/// scan's (acq.out); in its attack range by areas (acq.rk steps from its
/// +-0.3 tile window's areas) -> 5 hold and fire, else 2 chase; a moving
/// shooter (flag 16): 4 fire in range, else 0; no unit but the scan's
/// hostile structure (acq.sout: turrets, then traps and other floor items,
/// then buildings) -> 8 engage it (its tile in acq.bt; the unit goes to
/// Unit.update, which takes it as a turret is taken); none -> 0; 255 not
/// the brain's. Arrays: acq.x, acq.y, acq.own, acq.flags, acq.cmd, acq.id,
/// acq.out, acq.cm, acq.ct, acq.ctid, acq.rk, acq.agrid, acq.cover,
/// ?acq.aoff, ?acq.anb, acq.bm, acq.bt, acq.btid. P: [0] slots, [1] per
/// job, [2] CMD_IDLE, [3] CMD_ATTACK_MOVING, [4] tile, [5]/[6] grid, [7]
/// players, [8] areas.
#[no_mangle]
pub unsafe extern "C" fn k_combat_brain(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (xs, ys, own, flg, cmd, id) = (k.p::<f32>(0), k.p::<f32>(1), k.p::<i8>(2), k.p::<u8>(3), k.p::<u8>(4), k.p::<i32>(5));
    let (outa, cm, ct, ctid, rk, ag, covf) = (k.p::<i32>(6), k.p::<u8>(7), k.p::<i32>(8), k.p::<i32>(9), k.p::<u8>(10), k.p::<i32>(11), k.p::<u8>(12));
    let (hdr, bm, bt, btid) = (k.p::<i32>(13), k.p::<u8>(15), k.p::<i32>(16), k.p::<i32>(17));
    let sout = k.p::<i32>(18);
    // (The structures' owners per tile, a copy: -1 none, the owner, -2 mixed.)
    let sown = k.p::<i8>(19);
    // (The fallback's instruction: for a unit that keeps its target, the scan's own answer (acq.out) judged
    // too: 5 in range, 2 chase, 0 none; the commit takes it when the kept target fell after the snapshot.)
    let bf = k.p::<u8>(20);
    // (The range questions' cache a slot ([22] acq.brc, the caller's: of this area layout): key = the unit's tile and
    // window flags (28 bits), the target's (28), the reach (5); bit 61 the answer, 62 set.)
    let brc = k.p::<u64>(22);
    // (The fallback questions' cache, the same keys: [23] acq.brf.)
    let brf = k.p::<u64>(23);
    // ([24] acq.kept: the scan's word on the unit's kept target, 0 not looked at (the brain looks), 1 none, 2 kept.)
    let keptv = k.p::<u8>(24);
    let (cmd_idle, cmd_am, cmd_atk) = (k.i(2) as u8, k.i(3) as u8, k.i(9) as u8);
    let itile = (1.0 / k.f(4)) as f32;
    let (gw, gh, players, na) = (k.i(5), k.i(6), k.i(7), k.i(8));
    let _ = na;
    // (In range by areas: the area index, arq.rs, with this thread's context.)
    let mut arq = super::arq::Arq::new(hdr, a);
    let have_bfs = arq.is_some();
    let area_of = |x: f32, y: f32| -> i32 {
        let gx = floorf(x * itile) as i32;
        let gy = floorf(y * itile) as i32;
        if gx < 0 || gy < 0 || gx >= gw || gy >= gh { -1 } else { g(ag, (gy * gw + gx) as usize) }
    };
    let (s0, s1) = job(chunk, k.i(1), k.i(0));
    let nsl = k.i(0).max(0) as usize;
    let tiles = (gw.max(0) * gh.max(0)) as usize;
    // The in-range questions in batches (CB): first every unit's choice of
    // target (a unit tq, or a structure sg at area ta), the units with a
    // question queued; then the batch's windows (a stage: the reads of the
    // queued units' and their targets' positions and tiles in flight
    // together, no branch on where in its tile a unit stands), the searches,
    // the instructions. The rest take theirs at once (in range: false).
    const CB: usize = 32;
    let (mut bq, mut btq, mut bsg, mut bta) = ([0usize; CB], [0i32; CB], [0i32; CB], [0i32; CB]);
    let mut nb = 0usize;
    // The instruction of unit q (its target tq, or the structure sg).
    let finish = |q: usize, tq: i32, sg: i32, in_range: bool| {
        let fl = g(flg, q);
        let c = g(cmd, q);
        let mover = fl & 16 != 0;
        let order = c == cmd_atk && cmd_atk != 0 && g(cm, q) & 32 != 0;
        let held = fl & 32 != 0;
        let cur = g(ct, q);
        let had_struct = g(cm, q) & 16 != 0;
        let tu = if sg >= 0 { 0usize } else { tq as usize };
        if order {
            s(bm, q, 32 | if had_struct { 16 } else { 0 } | if in_range { 1 } else { 2 });
            s(bt, q, cur);
            s(btid, q, g(ctid, q));
            return;
        }
        if mover {
            // (Fire only, 4; on a structure 16|4: mv.rs move_struct fires and
            // leaves the unit its own move.)
            s(bm, q, if !in_range { 0 } else if sg >= 0 { 16 | 4 } else { 4 });
            if in_range {
                s(bt, q, if sg >= 0 { sg } else { tq });
                s(btid, q, if sg >= 0 { 0 } else { g(id, tu) });
            }
            return;
        }
        // (A unit holding position never chases: it stands and fires in range, else its order's own, still.)
        if held && !in_range {
            s(bm, q, 0);
            return;
        }
        if sg >= 0 {
            s(bm, q, 16 | if in_range { 5 } else { 2 });
            s(bt, q, sg);
            s(btid, q, 0);
            return;
        }
        s(bm, q, if in_range { 5 } else { 2 });
        s(bt, q, tq);
        s(btid, q, g(id, tu));
    };
    // The areas of a unit's +-0.3 tile window (at most four, row by row; a
    // tile once, as the window's loop over x0..=x1, y0..=y1 took them), and
    // whether the unit's own tile has an area.
    let window = |x: f32, y: f32| -> ([i32; 4], usize, bool) {
        let fx = x * itile;
        let fy = y * itile;
        let (gxf, gyf) = (floorf(fx), floorf(fy));
        let (gx, gy) = (gxf as i32, gyf as i32);
        let (rx, ry) = (fx - gxf, fy - gyf);
        let (xa, xb) = (gx - (rx < 0.3) as i32, gx + (rx >= 0.7) as i32);
        let (ya, yb) = (gy - (ry < 0.3) as i32, gy + (ry >= 0.7) as i32);
        let mut out = [-1i32; 4];
        let mut n = 0usize;
        let mut own = false;
        for t in 0..4usize {
            let (xx, yy) = (if t & 1 == 0 { xa } else { xb }, if t < 2 { ya } else { yb });
            let inb = (xx as u32) < (gw as u32) && (yy as u32) < (gh as u32);
            let ar = g(ag, if inb { (yy * gw + xx) as usize } else { 0 });
            let take = inb && ar >= 0 && (t & 1 == 0 || xb != xa) && (t < 2 || yb != ya);
            *out.as_mut_ptr().add(n) = ar;
            n += take as usize;
            own = if xx == gx && yy == gy { inb && ar >= 0 } else { own };
        }
        (out, n, own)
    };
    // (A position's tile and window flags (window's: x below 0.3 of the tile, at or above 0.7, then y), 28 bits; None
    // off the map or past 2^24 tiles.)
    let tkey = |x: f32, y: f32| -> Option<u64> {
        let fx = x * itile;
        let fy = y * itile;
        let (gxf, gyf) = (floorf(fx), floorf(fy));
        let (gx, gy) = (gxf as i32, gyf as i32);
        if gx < 0 || gy < 0 || gx >= gw || gy >= gh { return None; }
        let (rx, ry) = (fx - gxf, fy - gyf);
        let fl = (rx < 0.3) as u64 | (((rx >= 0.7) as u64) << 1) | (((ry < 0.3) as u64) << 2) | (((ry >= 0.7) as u64) << 3);
        let t = (gy * gw + gx) as u64;
        if t >= 1 << 24 { None } else { Some((t << 4) | fl) }
    };
    // (The scan's area distance from the unit's window to its answer's area (acq.od, 255 none): when the question's
    // target is that answer and the distance is within the unit's reach in area steps, it is in range: the target's
    // own tile's area is in its window, so some pair of their areas is that near. No windows, no search.)
    let od = k.p::<u8>(21);
    let quick = |q: usize, tq: i32, sg: i32| -> bool { !od.is_null() && sg < 0 && tq >= 0 && tq == g(outa, q) && (g(od, q) as i32) <= g(rk, q) as i32 };
    let flush = |nb: usize, arq: &mut Option<super::arq::Arq>, bq: &[usize; CB], btq: &[i32; CB], bsg: &[i32; CB], bta: &[i32; CB]| {
        let mut wins = [([-1i32; 4], 0usize, [-1i32; 4], 0usize); CB];
        let mut fast = [false; CB];
        let mut ck = [0u64; CB];
        let mut cr = [0u8; CB];
        for i in 0..nb.min(CB) {
            let q = bq[i];
            if quick(q, btq[i], bsg[i]) { fast[i] = true; continue; }
            let cache = if bsg[i] == -1 { brc } else if bsg[i] == -2 { brf } else { core::ptr::null_mut() };
            if !cache.is_null() {
                let tu = btq[i] as usize;
                let key = match (tkey(g(xs, q), g(ys, q)), tkey(g(xs, tu), g(ys, tu))) {
                    (Some(a), Some(b)) if (g(rk, q) as u64) < 32 => a | (b << 28) | ((g(rk, q) as u64) << 56) | (1u64 << 62),
                    _ => 0,
                };
                if key != 0 {
                    let e = *cache.add(q);
                    if e & !(1u64 << 61) == key { cr[i] = 1 + ((e >> 61) & 1) as u8; continue; }
                    *ck.as_mut_ptr().add(i) = key;
                }
            }
            let src = window(g(xs, q), g(ys, q));
            // (A unit target by its window too: in range of each other alike,
            // whichever of the two looks; a structure by its tile.)
            // (A unit target off any area: none, as its tile's area -1 was.)
            let tgt = if bsg[i] >= 0 { ([bta[i], -1, -1, -1], 1usize, true) } else { let tu = btq[i] as usize; window(g(xs, tu), g(ys, tu)) };
            wins[i] = (src.0, src.1, tgt.0, if tgt.2 { tgt.1 } else { 0 });
        }
        for i in 0..nb.min(CB) {
            let (src, ns, tgt, nt) = wins[i];
            let mut in_range = fast[i];
            if cr[i] != 0 {
                in_range = cr[i] == 2;
            } else {
                if !fast[i] && ns > 0 && nt > 0 {
                    if let Some(x) = arq.as_mut() {
                        in_range = x.within(core::slice::from_raw_parts(src.as_ptr(), ns), core::slice::from_raw_parts(tgt.as_ptr(), nt), g(rk, bq[i]) as i32);
                    }
                }
                let key = ck[i];
                if key != 0 { *(if bsg[i] == -1 { brc } else { brf }).add(bq[i]) = key | ((in_range as u64) << 61); }
            }
            if bsg[i] == -2 {
                // (A fallback question: the scan's answer for a unit that kept its target.)
                let q = bq[i];
                s(bf, q, if in_range { 5 } else if g(flg, q) & 32 != 0 { 0 } else { 2 });
            } else {
                finish(bq[i], btq[i], bsg[i], in_range);
            }
        }
    };
    for q in s0..s1 {
        s(bm, q, 255);
        s(bf, q, 0);
        let fl = g(flg, q);
        if fl & 11 != 0 {
            continue;
        }
        let c = g(cmd, q);
        let mover = fl & 16 != 0;
        // (An attack order's: its target given, cm 32.)
        let order = c == cmd_atk && cmd_atk != 0 && g(cm, q) & 32 != 0;
        if c != cmd_idle && c != cmd_am && !mover && !order {
            continue;
        }
        let owner = g(own, q) as i32;
        if !(owner >= 0 && owner < players) {
            continue;
        }
        let mut tq = -1i32;
        let cur = g(ct, q);
        let had_struct = g(cm, q) & 16 != 0;
        if order {
            if had_struct {
                if !(cur >= 0 && (cur as usize) < tiles) {
                    continue;
                }
            } else if !(cur >= 0 && (cur as usize) < nsl) || g(flg, cur as usize) & 1 != 0 || g(id, cur as usize) != g(ctid, q) {
                continue;
            }
        } else if !keptv.is_null() && g(keptv, q) != 0 {
            if g(keptv, q) >= 2 { tq = cur; }
        } else if !mover && g(cm, q) != 0 && !had_struct && cur >= 0 && (cur as usize) < nsl {
            // (Within the snapshot: past its slots the copies hold an older
            // post's values, a unit gone since that still read as alive with
            // its id: the slots given up at the end by the relayout,
            // sim_unit_state.js _simRelayoutTrim.)
            let cu = cur as usize;
            if g(flg, cu) & 1 == 0 && g(id, cu) == g(ctid, q) && g(own, cu) as i32 != owner {
                let ar = area_of(g(xs, cu), g(ys, cu));
                if ar >= 0 && g(covf, (owner * na + ar) as usize) > 0 {
                    tq = cur;
                }
            }
        }
        if order {
            if !had_struct {
                tq = cur;
            }
        } else if tq < 0 && g(outa, q) >= 0 {
            tq = g(outa, q);
        }
        // No unit to fight: a hostile structure, the one it has while that
        // stands hostile and in sight, else the scan's (16: the structure's
        // tile in bt, the motor works the rest out; mv.rs move_struct).
        let mut sg = -1i32;
        if order {
            if had_struct {
                sg = cur;
            }
        } else if tq < 0 && !mover {
            if had_struct && cur >= 0 && !sown.is_null() && (cur as usize) < tiles {
                let code = g(sown, cur as usize) as i32;
                if code != -1 && code != owner {
                    let ar = g(ag, cur as usize);
                    if ar >= 0 && g(covf, (owner * na + ar) as usize) > 0 {
                        sg = cur;
                    }
                }
            }
            if sg < 0 && !sout.is_null() {
                sg = g(sout, q);
            }
            if sg < 0 {
                s(bm, q, 0);
                continue;
            }
        } else if tq < 0 {
            // A moving shooter with no unit in reach: the structure the scan
            // took (its classes in the idle look's order: turrets, traps,
            // barracks and spawners, other buildings), fired at on the move.
            if mover && !sout.is_null() {
                sg = g(sout, q);
            }
            if sg < 0 {
                s(bm, q, 0);
                continue;
            }
        }
        // The fallback: kept its target, the scan answered another unit (alive and hostile in the snapshot).
        if !order && !mover && tq >= 0 && sg < 0 && have_bfs {
            let o = g(outa, q);
            if o >= 0 && o != tq && (o as usize) < nsl && g(flg, o as usize) & 1 == 0 && g(own, o as usize) as i32 != owner {
                *bq.as_mut_ptr().add(nb) = q;
                *btq.as_mut_ptr().add(nb) = o;
                *bsg.as_mut_ptr().add(nb) = -2;
                *bta.as_mut_ptr().add(nb) = 0;
                nb += 1;
                if nb == CB {
                    flush(nb, &mut arq, &bq, &btq, &bsg, &bta);
                    nb = 0;
                }
            }
        }
        // (A kept target whose range question the scan answered from the cache (acq.kept 3 in range, 4 not): its
        // instruction now, no question.)
        if have_bfs && !order && sg < 0 && tq >= 0 && !keptv.is_null() && g(keptv, q) >= 3 {
            finish(q, tq, sg, g(keptv, q) == 3);
            continue;
        }
        // (A unit target's area is its window's business, in the batch; a
        // structure's its tile's.)
        let ta = if sg >= 0 { g(ag, sg as usize) } else { 0 };
        if ta >= 0 && have_bfs {
            *bq.as_mut_ptr().add(nb) = q;
            *btq.as_mut_ptr().add(nb) = tq;
            *bsg.as_mut_ptr().add(nb) = sg;
            *bta.as_mut_ptr().add(nb) = ta;
            nb += 1;
            if nb == CB {
                flush(nb, &mut arq, &bq, &btq, &bsg, &bta);
                nb = 0;
            }
            continue;
        }
        finish(q, tq, sg, false);
    }
    if nb > 0 {
        flush(nb, &mut arq, &bq, &btq, &bsg, &bta);
    }
}

// =====================================================================
// THE WORKER SEARCH TIER (worker.js workerSearchTierStep)
// =====================================================================

/// SIM_KERNEL_WS_SELECT (the post, per slot chunk of P[1]): a registered
/// worker (unit.wsKind, alive) due a search (the first post after it
/// registered, within P[3] ticks, then once in P[4] ticks by id): its
/// request at ws.r*[base + rank] (P[5] 2: base ws.rpre[chunk], else chunk *
/// P[1]; P[5] 1: counted only), how many at ws.rcnt[chunk].
/// Arrays: unit.wsKind, unit.wsCfg, unit.wsT, unit.wsOU, unit.wsOx,
/// unit.wsOy, unit.wsR, unit.wsAx, unit.wsAy, unit.wsAk, unit.wsNeed,
/// unit.wsJid, unit.wsCur, unit.wsMy, unit.x, unit.y, unit.owner, unit.id,
/// unit.dead, ws.rslot, ws.rid, ws.rwt, ws.rkind, ws.rowner, ws.rox,
/// ws.roy, ws.rux, ws.ruy, ws.rr, ws.rak, ws.rax, ws.ray, ws.rgrp,
/// ws.rneed, ws.rjid, ws.rcur, ws.rmy, ws.rcnt, ?ws.rpre, unit.wsFail, unit.wkIx,
/// ?ws.rsel. P: [0] slots, [1] per job, [2] tick, [3] WS_TICKS, [4] retry ticks,
/// [5] mode, [6] the retry's doublings at most.
/// With ws.rsel (a slot a request, chunk * P[1] on): the count (mode 1) lists the
/// due slots there; the payload (mode 2) writes only those (in their order, the
/// same requests): one pass over every slot, not two. Sixteen slots without a
/// live registered worker passed over by one vector test.
#[no_mangle]
pub unsafe extern "C" fn k_ws_select(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (kind, cfg, wt, ou, wox, woy, wr) = (k.p::<u8>(0), k.p::<i8>(1), k.p::<i32>(2), k.p::<i32>(3), k.p::<f32>(4), k.p::<f32>(5), k.p::<f32>(6));
    let (wax, way, wak, wn, wj, wc, wm) = (k.p::<f32>(7), k.p::<f32>(8), k.p::<i8>(9), k.p::<i32>(10), k.p::<i32>(11), k.p::<i32>(12), k.p::<i32>(13));
    let (xs, ys, own, id, dead) = (k.p::<i32>(14), k.p::<i32>(15), k.p::<i8>(16), k.p::<i32>(17), k.p::<u8>(18));
    let (rs, rid, rwt, rk, ro) = (k.p::<i32>(19), k.p::<i32>(20), k.p::<i32>(21), k.p::<i32>(22), k.p::<i32>(23));
    let (rox, roy, rux, ruy, rr) = (k.p::<f32>(24), k.p::<f32>(25), k.p::<f32>(26), k.p::<f32>(27), k.p::<f32>(28));
    let (rak, rax, ray, rg, rn, rj, rc, rm) = (k.p::<i32>(29), k.p::<f32>(30), k.p::<f32>(31), k.p::<i32>(32), k.p::<i32>(33), k.p::<i32>(34), k.p::<i32>(35), k.p::<i32>(36));
    let (cnt, pre, fails) = (k.p::<i32>(37), k.p::<i32>(38), k.p::<u8>(39));
    // (Its worker record: the ws* arrays are by record, unit.wkIx.)
    let wix = k.p::<i32>(40);
    let sel = k.p::<i32>(41);
    let (t, wt4, retry, mode) = (k.i(2), k.i(3), k.i(4).max(1), k.i(5));
    // (P[6]: the doubling's cap: 3, or more with millions of units.)
    let most = if k.i(6) > 0 { k.i(6).min(8) as u8 } else { 3u8 };
    let (s0, s1) = job(chunk, k.i(1), k.i(0));
    let base = if mode == 2 { g(pre, chunk as usize) as usize } else { s0 };
    let mut m = 0usize;
    // (The payload of the listed slots: no test again, they were due at the count, and nothing changed since.)
    let listed = mode == 2 && !sel.is_null();
    let (l0, l1) = if listed { (0usize, g(cnt, chunk as usize).max(0) as usize) } else { (s0, s1) };
    let mut li = l0;
    while li < l1 {
        let q = if listed { g(sel, s0 + li) as usize } else { li };
        li += 1;
        if !listed && q & 15 == 0 && q + 16 <= s1 {
            // (Sixteen slots: a kind byte set and a dead byte clear, any?)
            let kv = v128_load(kind.add(q) as *const v128);
            let dv = v128_load(dead.add(q) as *const v128);
            if !v128_any_true(v128_andnot(i8x16_ne(kv, i8x16_splat(0)), i8x16_ne(dv, i8x16_splat(0)))) { li = q + 16; continue; }
        }
        let kd = g(kind, q);
        if !listed && (kd == 0 || g(dead, q) != 0) {
            continue;
        }
        let uid = g(id, q);
        let w = g(wix, q).max(0) as usize;
        // (Its takes that found nothing it could have double its period, up
        // to 8 times: workers in excess of their sites stop searching every
        // retry.)
        let rq = (retry as i64) << (g(fails, q).min(most) as i64);
        if !listed && !(t - g(wt, w) < wt4 || ((t as i64 + uid as i64).rem_euclid(rq) as i32) < wt4) {
            continue;
        }
        let rank = m;
        m += 1;
        if mode == 1 {
            if !sel.is_null() { s(sel, s0 + rank, q as i32); }
            continue;
        }
        let i = base + rank;
        let (x, y, ox) = (pxf(g(xs, q)), pxf(g(ys, q)), g(wox, w));
        let own_pos = ox != ox || t < g(ou, w);
        s(rs, i, q as i32);
        s(rid, i, uid);
        s(rwt, i, g(wt, w));
        s(rk, i, kd as i32);
        s(ro, i, g(own, q) as i32);
        s(rox, i, if own_pos { x } else { ox });
        s(roy, i, if own_pos { y } else { g(woy, w) });
        s(rux, i, x);
        s(ruy, i, y);
        s(rr, i, g(wr, w));
        s(rak, i, g(wak, w) as i32);
        s(rax, i, g(wax, w));
        s(ray, i, g(way, w));
        s(rg, i, g(cfg, w) as i32);
        s(rn, i, g(wn, w));
        s(rj, i, g(wj, w));
        s(rc, i, g(wc, w));
        s(rm, i, g(wm, w));
    }
    s(cnt, chunk as usize, m as i32);
}

const TAG_WS: i32 = 0x5753_4152;

/// Into the K best at out[o0..o0 + K] (score, then lower site).
#[inline(always)]
unsafe fn ws_insert(out: *mut i32, osc: *mut f32, o0: usize, kk: usize, site: i32, sc: f32) {
    let mut k = kk - 1;
    let last = g(osc, o0 + k);
    if sc > last || (sc == last && g(out, o0 + k) >= 0 && site > g(out, o0 + k)) {
        return;
    }
    while k > 0 {
        let ps = g(osc, o0 + k - 1);
        let po = g(out, o0 + k - 1);
        if sc < ps || (sc == ps && (po < 0 || site < po)) {
            s(osc, o0 + k, ps);
            s(out, o0 + k, po);
            k -= 1;
        } else {
            break;
        }
    }
    s(osc, o0 + k, sc);
    s(out, o0 + k, site);
}

/// The areas within k steps of the +-0.3 tile window at (x, y): stamped with
/// a new epoch in st (the scratch); returns the epoch.
#[inline(always)]
unsafe fn ws_areas_within(ag: *const i32, off: *const i32, nb: *const i32, na: usize, w: i32, h: i32, itile: f32, x: f32, y: f32, k: i32,
    sc: *mut i32, st: *mut i32, q: *mut i32) -> i32 {
    let mut ep = *sc.add(1) + 1;
    if ep >= 0x7fff_ffff {
        for i in 0..na {
            s(st, i, 0);
        }
        ep = 1;
    }
    *sc.add(1) = ep;
    let fx = x * itile;
    let fy = y * itile;
    let (gxf, gyf) = (floorf(fx), floorf(fy));
    let (gx, gy) = (gxf as i32, gyf as i32);
    let (rx, ry) = (fx - gxf, fy - gyf);
    let x0 = if rx < 0.3 { gx - 1 } else { gx };
    let x1 = if rx < 0.7 { gx } else { gx + 1 };
    let y0 = if ry < 0.3 { gy - 1 } else { gy };
    let y1 = if ry < 0.7 { gy } else { gy + 1 };
    let (mut qh, mut qt) = (0usize, 0usize);
    for yy in y0..=y1 {
        for xx in x0..=x1 {
            if xx < 0 || yy < 0 || xx >= w || yy >= h {
                continue;
            }
            let ar = g(ag, (yy * w + xx) as usize);
            if ar >= 0 && (ar as usize) < na && g(st, ar as usize) != ep {
                s(st, ar as usize, ep);
                s(q, qt, ar);
                qt += 1;
            }
        }
    }
    let mut d = 0;
    while d < k && qh < qt {
        let end = qt;
        while qh < end {
            let ar = g(q, qh) as usize;
            qh += 1;
            for j in g(off, ar)..g(off, ar + 1) {
                let c = g(nb, j as usize);
                if g(st, c as usize) != ep {
                    s(st, c as usize, ep);
                    s(q, qt, c);
                    qt += 1;
                }
            }
        }
        d += 1;
    }
    *sc.add(3)=qt as i32;
    ep
}

macro_rules! kc {
    ($a:expr, $i:expr, $n:expr) => {
        #[cfg(feature = "dbgc")]
        {
            let p = ($a as *mut u32).add(1536 + $i);
            *p = (*p).wrapping_add($n as u32);
        }
    };
}
/// SIM_KERNEL_WS_SCAN (a tier job, P[1] requests a job): each request's K
/// best sites, best first (then lower site): ws.res the site (-1 none),
/// ws.score its score. Within the radius of the origin and, with area
/// steps, in an area within that many steps of the origin's window.
///  Kind 1, a collector: the sites of its type's group (group arrays from
///   argument 30 + 14 * group id), the owner's or anyone's, not reserved by
///   another worker of its type (but its own); score: the distance from the
///   anchor (or the owner's nearest working spawner by tile steps, then row,
///   column, id; or the worker) plus 0.22 of the distance from the origin,
///   (site types 1 a mine, 2 a farm).
///  Kinds 3, 4, 5, the work grid: the owner's tiles offering all the needed
///   bits (kind 5: P[24 + owner]), not reserved by a worker of its type (but
///   its own tile); score the distance, less 0.75 tile for its current
///   target's tile and plus a jitter (ws.rjid >= 0). Kind 4 (a healer): also
///   its owner's damaged units (wsh.*), the best 3 in ws.ures.
/// Arrays: 0-14 ws.rkind, rowner, rox, roy, rux, ruy, rr, rak, rax, ray,
/// rgrp, rneed, rjid, rcur, rmy; 15 ws.rpre, 16 ws.res, 17 ws.score, 18
/// ws.ures, 19 ?ws.agrid, 20 ?ws.aoff, 21 ?ws.anb, 22-25 ?wsh.x, y, a, n,
/// 26-29 wsw.flags, own, area, resv (?), 30.. groups: meta, sx, sy, st, so,
/// pgx, pgy, po, pid, px, py, bs, bc, bi (14 each, 8 groups), then 142
/// ?wsw.cnt. P: [0] requests, [1] per job, [2] K, [3] tile, [4] bucket
/// tiles, [5] owners (wsh.n), [8]/[9] grid, [10] work grid blocks wide, [11]
/// select chunks, [12] slots a select chunk, [13] healer slots per owner,
/// [14] 1: requests by position, [15] areas, [16..24) group per config,
/// [24..56) research bits per owner.
#[inline(always)]
unsafe fn ws_ready(p:*const i32,i:usize,epoch:i32)->bool {
    p.is_null() || (&*(p.add(i) as *const core::sync::atomic::AtomicI32)).load(core::sync::atomic::Ordering::Relaxed)<=epoch
}

/// Build compact eligible bucket prefixes once on the brain lane, rather
/// than re-testing unfinished rows for every collector query. The roster
/// and geometric bucket offsets stay fixed across completion.
#[no_mangle]
pub unsafe extern "C" fn k_ws_eligible(a:u32,chunk:i32) {
    let k=K::new(waddr(a) as *const i32);
    let jobs=k.i(3).max(1) as usize;let group=chunk.max(0) as usize/jobs;
    if group>=k.i(0).max(0) as usize{return;}
    let gid=k.i(4+group);if gid<0||gid>=8{return;}let gid=gid as usize;
    let base=30+gid*14;let meta=k.p::<i32>(base);if meta.is_null(){return;}
    let (bs,bc,bi)=(k.p::<i32>(base+11),k.p::<i32>(base+12),k.p::<i32>(base+13));
    let (ready,counts,indices)=(k.p::<i32>(168+gid),k.p::<i32>(184+gid),k.p::<i32>(192+gid));
    let n=(*meta.add(3)* *meta.add(4)).max(0) as usize;
    let first=chunk as usize%jobs*k.i(1).max(1) as usize;let end=(first+k.i(1).max(1) as usize).min(n);
    for b in first..end {
        let start=*bs.add(b) as usize;let mut count=0;
        for j in start..start+*bc.add(b) as usize {
            let site=*bi.add(j);
            if ws_ready(ready,site as usize,k.i(2)){*(indices as *mut i32).add(start+count)=site;count+=1;}
        }
        *(counts as *mut i32).add(b)=count as i32;
    }
}

#[no_mangle]
pub unsafe extern "C" fn k_ws_scan(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (rk, ro, rox, roy, rux, ruy, rr, rak) = (k.p::<i32>(0), k.p::<i32>(1), k.p::<f32>(2), k.p::<f32>(3), k.p::<f32>(4), k.p::<f32>(5), k.p::<f32>(6), k.p::<i32>(7));
    let (rax, ray, rg, rn, rj, rc, rm) = (k.p::<f32>(8), k.p::<f32>(9), k.p::<i32>(10), k.p::<i32>(11), k.p::<i32>(12), k.p::<i32>(13), k.p::<i32>(14));
    let (pre, out, osc, uout) = (k.p::<i32>(15), k.p::<i32>(16), k.p::<f32>(17), k.p::<i32>(18));
    let (ag, aoff, anb) = (k.p::<i32>(19), k.p::<i32>(20), k.p::<i32>(21));
    let (hx, hy, ha, hn) = (k.p::<f32>(22), k.p::<f32>(23), k.p::<i32>(24), k.p::<i32>(25));
    let (wf, wo, wsa, rv) = (k.p::<u8>(26), k.p::<i8>(27), k.p::<i32>(28), k.p::<u8>(29));
    let wcnt = k.p::<i32>(142);
    let area_bounds=k.p::<i32>(143);
    let kk = k.i(2).max(1) as usize;
    let tile = k.f(3) as f32;
    let itile = 1.0 / tile;
    let half = tile * 0.5;
    let bt = k.i(4).max(1);
    let (w, h, gbw, nreg, chs, hmax) = (k.i(8), k.i(9), k.i(10), k.i(11), k.i(12), k.i(13));
    let by_pos = k.i(14) == 1;
    let na = k.i(15).max(0) as usize;
    let (sc, sw) = scratch(a);
    let have_areas = !ag.is_null() && !aoff.is_null() && !anb.is_null() && !sc.is_null() && 4 + 2 * na <= sw;
    let (ast, aq) = (sc.add(4), sc.add(4 + na));
    if have_areas && (*sc != TAG_WS || *sc.add(2) != na as i32) {
        for i in 0..na {
            s(ast, i, 0);
        }
        *sc = TAG_WS;
        *sc.add(1) = 0;
        *sc.add(2) = na as i32;
    }
    let (g0, g1) = job(chunk, k.i(1), k.i(0));
    // (The select chunk of g0: the last whose first request is at or before it.)
    let mut c = 0i32;
    if nreg > 0 {
        let (mut lo, mut hi) = (0i32, nreg - 1);
        while lo < hi {
            let mid = (lo + hi + 1) >> 1;
            if g(pre, mid as usize) <= g0 as i32 { lo = mid; } else { hi = mid - 1; }
        }
        c = lo;
    }
    let mut last_sources=[-2i32;4];let mut last_ak=-1;let mut last_st=0;
    for gq in g0..g1 {
        while c + 1 < nreg && g(pre, (c + 1) as usize) <= gq as i32 {
            c += 1;
        }
        let i = if by_pos { gq } else { (c * chs) as usize + (gq as i32 - g(pre, c as usize)) as usize };
        let o0 = i * kk;
        kc!(a, 94, 1);
        for j in 0..kk {
            s(out, o0 + j, -1);
            s(osc, o0 + j, f32::INFINITY);
        }
        let kind = g(rk, i);
        let owner = g(ro, i);
        let (ox, oy, r) = (g(rox, i), g(roy, i), g(rr, i));
        let r2 = r * r;
        let ak = g(rak, i);
        if kind == 4 && !uout.is_null() {
            s(uout, i * 3, -1);
            s(uout, i * 3 + 1, -1);
            s(uout, i * 3 + 2, -1);
        }
        let st = if ak >= 0 && have_areas {
            let fx=ox*itile;let fy=oy*itile;let gx=floorf(fx) as i32;let gy=floorf(fy) as i32;
            let rx=fx-gx as f32;let ry=fy-gy as f32;let mut sources=[-1i32;4];let mut j=0;
            for yy in gy-if ry<0.3{1}else{0}..=gy+if ry>=0.7{1}else{0}{
                for xx in gx-if rx<0.3{1}else{0}..=gx+if rx>=0.7{1}else{0}{
                    if xx>=0&&yy>=0&&xx<w&&yy<h {*sources.as_mut_ptr().add(j)=g(ag,(yy*w+xx) as usize);}j+=1;
                }
            }
            if sources!=last_sources||ak!=last_ak {
                last_st=ws_areas_within(ag,aoff,anb,na,w,h,itile,ox,oy,ak,sc,ast,aq);
                last_sources=sources;last_ak=ak;
            }
            last_st
        } else {0};
        let area_only=k.i(56)==1;
        let (mut x0,mut y0,mut x1,mut y1)=((floorf((ox-r)*itile) as i32).max(0),(floorf((oy-r)*itile) as i32).max(0),
            (floorf((ox+r)*itile) as i32).min(w-1),(floorf((oy+r)*itile) as i32).min(h-1));
        if area_only {
            if st==0 {continue;}
            (x0,y0,x1,y1)=(w,h,-1,-1);
            if area_bounds.is_null(){(x0,y0,x1,y1)=(0,0,w-1,h-1);}else{
                for j in 0..*sc.add(3) as usize {let ar=g(aq,j) as usize*4;
                    x0=x0.min(g(area_bounds,ar));y0=y0.min(g(area_bounds,ar+1));
                    x1=x1.max(g(area_bounds,ar+2));y1=y1.max(g(area_bounds,ar+3));
                }
            }
        }
        if kind >= 3 {
            if wf.is_null() {
                continue;
            }
            let nd = g(rn, i);
            let rb = ((nd >> 16) & 255) as u8;
            let (jid, cur, my) = (g(rj, i), g(rc, i), g(rm, i));
            let mut need = (nd & 255) as u8;
            let mut ci = (nd >> 8) & 255;
            if kind == 5 {
                need = if owner >= 0 && owner < 32 { k.i(24 + owner as usize) as u8 } else { 0 };
                ci = 3;
            }
            if need != 0 {
                let (gx0,gy0,gx1,gy1)=(x0,y0,x1,y1);
                if gx0 <= gx1 && gy0 <= gy1 {
                    // One 8x8 block of the work grid: its tiles offering the need.
                    // (A row's eight tiles tested at once: their flag and owner bytes
                    // compared in one vector, then the matching tiles in column order.)
                    let (needv, ownv, own_ok) = (u8x16_splat(need), i8x16_splat(owner as i8), owner >= -128 && owner <= 127);
                    let block = |bx: i32, by: i32| {
                        if !wcnt.is_null() && g(wcnt, ((by * gbw + bx) * 8 + ci) as usize) == 0 {
                            return;
                        }
                        if !own_ok {
                            return;
                        }
                        let (cx0, cx1) = (gx0.max(bx << 3), gx1.min((bx << 3) + 7));
                        if cx0 > cx1 {
                            return;
                        }
                        let whole = (bx << 3) + 8 <= w;
                        let span = (((1u32 << (cx1 - cx0 + 1)) - 1) << (cx0 - (bx << 3))) as u32;
                        for ty in gy0.max(by << 3)..=gy1.min((by << 3) + 7) {
                            let mut bits = span;
                            if whole {
                                let r = (ty * w + (bx << 3)) as usize;
                                let fv = v128_load64_zero(wf.add(r) as *const u64);
                                let ov = v128_load64_zero(wo.add(r) as *const u64);
                                let m = v128_and(i8x16_eq(v128_and(fv, needv), needv), i8x16_eq(ov, ownv));
                                bits &= (i8x16_bitmask(m) as u32) & 255;
                            }
                            while bits != 0 {
                                let tx = (bx << 3) + bits.trailing_zeros() as i32;
                                bits &= bits - 1;
                                let t = (ty * w + tx) as usize;
                                if g(wf, t) & need != need || g(wo, t) as i32 != owner {
                                    continue;
                                }
                                let dx = tx as f32 * tile + half - ox;
                                let dy = ty as f32 * tile + half - oy;
                                let d2 = dx * dx + dy * dy;
                                if !area_only && !(d2 <= r2) {
                                    continue;
                                }
                                if st != 0 {
                                    let sa = g(wsa, t);
                                    if !(sa >= 0 && g(ast, sa as usize) == st) {
                                        continue;
                                    }
                                }
                                if !rv.is_null() && (g(rv, t) & rb) != 0 && t as i32 != my {
                                    continue;
                                }
                                let mut score = sqrtf(d2);
                                if jid >= 0 {
                                    if t as i32 == cur {
                                        score -= tile * 0.75;
                                    }
                                    let hsh = (jid as u32).wrapping_mul(1103515245).wrapping_add((tx as u32).wrapping_mul(12345)).wrapping_add((ty as u32).wrapping_mul(54321));
                                    score += ((hsh % 1024) as f32 / 1024.0) * tile * 0.35;
                                }
                                ws_insert(out, osc, o0, kk, t as i32, score);
                            }
                        }
                    };
                    let (bx0, by0, bx1, by1) = (gx0 >> 3, gy0 >> 3, gx1 >> 3, gy1 >> 3);
                    if ox == ox && oy == oy {
                        // The blocks in rings around the origin's, nearest
                        // first: a tile of ring d is at least d - 1 blocks from
                        // the origin, its score (its distance, less 0.75 tile
                        // for the current target) at least that less a tile: a
                        // full K whose last is below that has them all, in the
                        // same order (score, then site) as the whole box gives.
                        let bpx = tile * 8.0;
                        let tbx = (floorf(ox * itile) as i32) >> 3;
                        let tby = (floorf(oy * itile) as i32) >> 3;
                        let maxd = (bx0 - tbx).abs().max((bx1 - tbx).abs()).max((by0 - tby).abs()).max((by1 - tby).abs());
                        for d in 0..=maxd {
                            if d >= 2 && g(out, o0 + kk - 1) >= 0 && ((d - 1) as f32 * bpx - tile) > g(osc, o0 + kk - 1) {
                                break;
                            }
                            for by in (tby - d).max(by0)..=(tby + d).min(by1) {
                                if by == tby - d || by == tby + d {
                                    for bx in (tbx - d).max(bx0)..=(tbx + d).min(bx1) {
                                        block(bx, by);
                                    }
                                } else {
                                    if tbx - d >= bx0 && tbx - d <= bx1 { block(tbx - d, by); }
                                    if tbx + d >= bx0 && tbx + d <= bx1 { block(tbx + d, by); }
                                }
                            }
                        }
                    } else {
                        for by in by0..=by1 {
                            for bx in bx0..=bx1 {
                                block(bx, by);
                            }
                        }
                    }
                }
            }
            // A healer: its owner's damaged units too.
            if kind == 4 && !hx.is_null() && !hn.is_null() && !uout.is_null() && owner >= 0 && owner < k.i(5) {
                let (ux, uy) = (g(rux, i), g(ruy, i));
                let (mut b0, mut b1, mut b2) = (-1i32, -1i32, -1i32);
                let (mut s0_, mut s1_, mut s2_) = (f32::INFINITY, f32::INFINITY, f32::INFINITY);
                let cnt = g(hn, owner as usize);
                for qn in 0..cnt {
                    let hh = (owner * hmax + qn) as usize;
                    let dx = g(hx, hh) - ox;
                    let dy = g(hy, hh) - oy;
                    let d2 = dx * dx + dy * dy;
                    if !area_only && d2 > r2 {
                        continue;
                    }
                    if st != 0 {
                        let hav = g(ha, hh);
                        if !(hav >= 0 && g(ast, hav as usize) == st) {
                            continue;
                        }
                    }
                    let wx = g(hx, hh) - ux;
                    let wy = g(hy, hh) - uy;
                    let scv = d2 + (wx * wx + wy * wy) * 0.08;
                    if scv < s0_ { b2 = b1; s2_ = s1_; b1 = b0; s1_ = s0_; b0 = qn; s0_ = scv; }
                    else if scv < s1_ { b2 = b1; s2_ = s1_; b1 = qn; s1_ = scv; }
                    else if scv < s2_ { b2 = qn; s2_ = scv; }
                }
                let _ = s2_;
                s(uout, i * 3, b0);
                s(uout, i * 3 + 1, b1);
                s(uout, i * 3 + 2, b2);
            }
            continue;
        }
        let grp = g(rg, i);
        let gid = if grp >= 0 && grp < 8 { k.i(16 + grp as usize) } else { -1 };
        if kind != 1 || !(gid >= 0 && gid < 8) {
            continue;
        }
        let gb = 30 + 14 * gid as usize;
        let meta = k.p::<i32>(gb);
        if meta.is_null() {
            continue;
        }
        let (n, np, bcols, brows) = (g(meta, 0), g(meta, 1), g(meta, 3), g(meta, 4));
        let (pready,epoch)=(k.p::<i32>(176+gid as usize),k.i(57));
        let (sx, sy, stp, so) = (k.p::<f32>(gb + 1), k.p::<f32>(gb + 2), k.p::<i32>(gb + 3), k.p::<i32>(gb + 4));
        let (ux, uy) = (g(rux, i), g(ruy, i));
        let (mut ax, mut ay) = (g(rax, i), g(ray, i));
        if ax != ax {
            let (pgx, pgy, po, pid, px, py) = (k.p::<i32>(gb + 5), k.p::<i32>(gb + 6), k.p::<i32>(gb + 7), k.p::<i32>(gb + 8), k.p::<f32>(gb + 9), k.p::<f32>(gb + 10));
            let utx = floorf(ux * itile) as i32;
            let uty = floorf(uy * itile) as i32;
            let mut best = -1i32;
            let mut bd = i32::MAX;
            // The owner's working spawner nearest by tile steps (then lower row,
            // column, id): the spawners sit sorted by bucket (meta[5 + 2 b]: the
            // bucket's first, its count; then per owner their count), found in
            // rings of buckets round the unit's, the nearest first; a ring d is
            // at least (d - 1) buckets away, so one farther than the best stops.
            let nbk = (bcols * brows).max(0) as usize;
            let ocnt = if owner >= 0 && owner < 16 { g(meta, 5 + 2 * nbk + owner as usize) } else { 0 };
            // (The nearest one per tile of each owner's field when there is one: k_ws_nearfield, exactly the
            // ring search's answer: the least (steps, row, column, id), as the spawner's tile: its place in
            // tile order found by halving (rk: tile order -> bucket order, pid: bucket order -> tile).)
            let mut fast = false;
            if ocnt > 0 && np > 0 && owner >= 0 && owner < 16 && utx >= 0 && uty >= 0 && utx < w && uty < h {
                let nfs = g(meta, 5 + 2 * nbk + 16 + owner as usize);
                let (nf, rk) = (k.p::<u32>(144 + gid as usize), k.p::<i32>(152 + gid as usize));
                if nfs >= 0 && !nf.is_null() && !rk.is_null() {
                    fast = true;
                    kc!(a, 95, 1);
                    let v = g(nf, nfs as usize * (w * h) as usize + (uty * w + utx) as usize);
                    if v < NF_CLR {
                        let (mut lo, mut hi) = (0usize, np as usize);
                        while lo < hi { let m = (lo + hi) >> 1; if (g(pid, g(rk, m) as usize) as u32) < v { lo = m + 1; } else { hi = m; } }
                        if lo < np as usize && g(pid, g(rk, lo) as usize) as u32 == v { best = g(rk, lo); }
                    }
                }
            }
            if !fast && ocnt > 0 && np > 0 {
                kc!(a, 90, 1);
                let ubx = (utx / bt).max(0).min(bcols - 1);
                let uby = (uty / bt).max(0).min(brows - 1);
                let maxd = ubx.max(bcols - 1 - ubx).max(uby).max(brows - 1 - uby);
                let mut scan = |bx: i32, by: i32, best: &mut i32, bd: &mut i32| {
                    let b = (by * bcols + bx) as usize;
                    kc!(a, 92, 1);
                    let p0 = g(meta, 5 + 2 * b);
                    for p in p0..p0 + g(meta, 6 + 2 * b) {
                        let p = p as usize;
                        kc!(a, 93, 1);
                        if g(po, p) != owner || !ws_ready(pready,p,epoch) {
                            continue;
                        }
                        let d = (g(pgx, p) - utx).abs() + (g(pgy, p) - uty).abs();
                        let better = if *best < 0 || d < *bd {
                            true
                        } else if d == *bd {
                            let bu = *best as usize;
                            g(pgy, p) < g(pgy, bu) || (g(pgy, p) == g(pgy, bu) && (g(pgx, p) < g(pgx, bu) || (g(pgx, p) == g(pgx, bu) && g(pid, p) < g(pid, bu))))
                        } else {
                            false
                        };
                        if better {
                            *bd = d;
                            *best = p as i32;
                        }
                    }
                };
                for d in 0..=maxd {
                    if best >= 0 && (d - 1) * bt > bd {
                        break;
                    }
                    kc!(a, 91, 1);
                    for by in (uby - d).max(0)..=(uby + d).min(brows - 1) {
                        if by == uby - d || by == uby + d {
                            for bx in (ubx - d).max(0)..=(ubx + d).min(bcols - 1) {
                                scan(bx, by, &mut best, &mut bd);
                            }
                        } else {
                            if ubx - d >= 0 { scan(ubx - d, by, &mut best, &mut bd); }
                            if ubx + d < bcols { scan(ubx + d, by, &mut best, &mut bd); }
                        }
                    }
                }
            }
            if best >= 0 {
                ax = g(px, best as usize);
                ay = g(py, best as usize);
            } else {
                ax = ux;
                ay = uy;
            }
        }
        let (bs, bc, bi) = (k.p::<i32>(gb + 11), k.p::<i32>(184+gid as usize), k.p::<i32>(192+gid as usize));
        let rb = if rv.is_null() { 0u8 } else { ((g(rn, i) >> 16) & 255) as u8 };
        let my = g(rm, i);
        let ibt = itile / bt as f32;
        let bx0 = if area_only{x0/bt}else{floorf((ox-r)*ibt) as i32}.max(0);
        let bx1 = if area_only{x1/bt}else{floorf((ox+r)*ibt) as i32}.min(bcols-1);
        let by0 = if area_only{y0/bt}else{floorf((oy-r)*ibt) as i32}.max(0);
        let by1 = if area_only{y1/bt}else{floorf((oy+r)*ibt) as i32}.min(brows-1);
        if bx0 > bx1 || by0 > by1 {
            continue;
        }
        // One bucket's sites. A full K whose last score is below the bucket's
        // lowest possible (its nearest point's distance to the anchor plus 0.22
        // of its distance to the origin) takes none of them.
        let bpx = bt as f32 * tile;
        let (axf, ayf) = (ax, ay);
        let site_bucket = |bx: i32, by: i32| {
            let b = (by * bcols + bx) as usize;
            let cnt = g(bc, b);
            if cnt <= 0 {
                return;
            }
            if g(out, o0 + kk - 1) >= 0 {
                let rx0 = bx as f32 * bpx;
                let ry0 = by as f32 * bpx;
                let (rx1, ry1) = (rx0 + bpx, ry0 + bpx);
                let adx = (rx0 - axf).max(0.0).max(axf - rx1);
                let ady = (ry0 - ayf).max(0.0).max(ayf - ry1);
                let odx = (rx0 - ox).max(0.0).max(ox - rx1);
                let ody = (ry0 - oy).max(0.0).max(oy - ry1);
                let lb = sqrtf(adx * adx + ady * ady) + sqrtf(odx * odx + ody * ody) * 0.22;
                if lb * 0.999 - 1.0 > g(osc, o0 + kk - 1) {
                    return;
                }
            }
            let e0 = g(bs, b);
            for e in e0..e0 + cnt {
                let site = g(bi, e as usize);
                if site >= n {
                    continue;
                }
                let su = site as usize;
                let sown = g(so, su);
                if sown >= 0 && sown != owner {
                    continue;
                }
                let dx = g(sx, su) - ox;
                let dy = g(sy, su) - oy;
                let d2 = dx * dx + dy * dy;
                if !area_only && !(d2 <= r2) {
                    continue;
                }
                if area_only {
                    let gx=floorf(g(sx,su)*itile) as i32;let gy=floorf(g(sy,su)*itile) as i32;
                    if gx<0||gy<0||gx>=w||gy>=h {continue;}
                    let ar=g(ag,(gy*w+gx) as usize);
                    if ar<0||ar as usize>=na||g(ast,ar as usize)!=st {continue;}
                }
                if rb != 0 {
                    let t = floorf(g(sy, su) * itile) as i32 * w + floorf(g(sx, su) * itile) as i32;
                    if t >= 0 && (g(rv, t as usize) & rb) != 0 && t != my {
                        continue;
                    }
                }
                let ex = g(sx, su) - ax;
                let ey = g(sy, su) - ay;
                let score = sqrtf(ex * ex + ey * ey) + sqrtf(d2) * 0.22;
                ws_insert(out, osc, o0, kk, site, score);
            }
        };
        if ox == ox && oy == oy {
            // The buckets in rings round the origin's, nearest first: a ring d is
            // at least d - 1 buckets from it.
            let tbx = floorf(ox * ibt) as i32;
            let tby = floorf(oy * ibt) as i32;
            let maxd = (bx0 - tbx).abs().max((bx1 - tbx).abs()).max((by0 - tby).abs()).max((by1 - tby).abs());
            for d in 0..=maxd {
                if d >= 2 && g(out, o0 + kk - 1) >= 0 && ((d - 1) as f32 * bpx) * 0.22 * 0.999 - 1.0 > g(osc, o0 + kk - 1) {
                    break;
                }
                for by in (tby - d).max(by0)..=(tby + d).min(by1) {
                    if by == tby - d || by == tby + d {
                        for bx in (tbx - d).max(bx0)..=(tbx + d).min(bx1) {
                            site_bucket(bx, by);
                        }
                    } else {
                        if tbx - d >= bx0 && tbx - d <= bx1 { site_bucket(tbx - d, by); }
                        if tbx + d >= bx0 && tbx + d <= bx1 { site_bucket(tbx + d, by); }
                    }
                }
            }
        } else {
            for by in by0..=by1 {
                for bx in bx0..=bx1 {
                    site_bucket(bx, by);
                }
            }
        }
    }
}

#[inline(always)]
fn sqrtf(v: f32) -> f32 {
    f32x4_extract_lane::<0>(f32x4_sqrt(f32x4_splat(v)))
}

/// k_ws_nearfield's stages 1 (rows) and 2 (columns): job c is part c % P[59] of pair c / P[59].
unsafe fn nearfield_part(k: &K, c: usize, mode: i32) {
    let per = k.i(59).max(1) as usize;
    let (pi, part) = (c / per, c % per);
    if pi >= k.i(0).max(0) as usize { return; }
    let (w, h) = (k.i(1).max(0) as usize, k.i(2).max(0) as usize);
    let pair = k.i(3 + pi);
    let (gid, owner) = ((pair >> 4) as usize, pair & 15);
    if gid >= 8 || w == 0 || h == 0 { return; }
    let gb = 30 + 14 * gid;
    let meta = k.p::<i32>(gb);
    let (nf, ro) = (k.p::<u32>(144 + gid), k.p::<i32>(160 + gid));
    if meta.is_null() || nf.is_null() || ro.is_null() { return; }
    let (np, nb) = (g(meta, 1).max(0) as usize, (g(meta, 3) * g(meta, 4)).max(0) as usize);
    let slot = g(meta, 5 + 2 * nb + 16 + owner as usize);
    if slot < 0 { return; }
    // (Made whole only when the incremental stage (mode 3) could not: its flag.)
    let nfa = k.p::<i32>(200 + gid);
    if !nfa.is_null() && g(nfa, slot as usize * NFA_W + 2) == 0 { return; }
    let f = nf.add(slot as usize * w * h);
    const STEP: u32 = 0x10000;
    // (Saturating: none (all ones) stays none.)
    let inc = |v: u32| -> u32 { v.min(u32::MAX - STEP) + STEP };
    if mode == 1 {
        let rows = k.i(61).max(1) as usize;
        let (y0, y1) = ((part * rows).min(h), ((part + 1) * rows).min(h));
        if y0 >= y1 { return; }
        for i in y0 * w..y1 * w { s(f, i, u32::MAX); }
        let (pgx, pgy, po) = (k.p::<i32>(gb + 5), k.p::<i32>(gb + 6), k.p::<i32>(gb + 7));
        let pready = k.p::<i32>(176 + gid);
        let epoch = k.i(63);
        for q in 0..np {
            let y = g(pgy, q);
            if y < y0 as i32 || y >= y1 as i32 || g(po, q) != owner || !ws_ready(pready, q, epoch) { continue; }
            let x = g(pgx, q);
            if x < 0 || x as usize >= w { continue; }
            let t = y as usize * w + x as usize;
            let v = g(ro, q) as u32 & 0xffff;
            if v < g(f, t) { s(f, t, v); }
        }
        for y in y0..y1 {
            let r = f.add(y * w);
            for x in 1..w { let v = g(r, x).min(inc(g(r, x - 1))); s(r, x, v); }
            for x in (0..w - 1).rev() { let v = g(r, x).min(inc(g(r, x + 1))); s(r, x, v); }
        }
        return;
    }
    let cols = k.i(60).max(1) as usize;
    let (x0, x1) = ((part * cols).min(w), ((part + 1) * cols).min(w));
    if x0 >= x1 { return; }
    for y in 1..h {
        let (r, up) = (f.add(y * w), f.add((y - 1) * w));
        for x in x0..x1 { let v = g(r, x).min(inc(g(up, x))); s(r, x, v); }
    }
    for y in (0..h - 1).rev() {
        let (r, dn) = (f.add(y * w), f.add((y + 1) * w));
        for x in x0..x1 { let v = g(r, x).min(inc(g(dn, x))); s(r, x, v); }
    }
    // (The block's columns are final: (steps, rank) -> the spawner's tile.)
    nf_rank_to_tile(&k, gid, f, w, h, x0, x1);
}

// The near fields' values: the nearest spawner's tile (NF_NONE: none). Their
// order (steps from the tile, then the spawner's tile: row, column) is the
// ring search's; the sweeps carry (steps << 16 | rank) and end in tiles.
pub const NFA_CAP: usize = 65536;
/// Per field slot in wsg<g>.nfa: [0] owner + 1 (0: none yet), [1] spawners applied, [2] made whole this post,
/// [3] width | height << 16, then the applied spawners' tiles, ascending (NFA_CAP).
pub const NFA_W: usize = 4 + NFA_CAP;
const NF_NONE: u32 = u32::MAX;
const NF_CLR: u32 = u32::MAX - 1;
unsafe fn nf_rank_to_tile(k: &K, gid: usize, f: *mut u32, w: usize, h: usize, x0: usize, x1: usize) {
    let gb = 30 + 14 * gid;
    let (pid, rk) = (k.p::<i32>(gb + 8), k.p::<i32>(152 + gid));
    if pid.is_null() || rk.is_null() { return; }
    for y in 0..h {
        let r = f.add(y * w);
        for x in x0..x1 { let v = g(r, x); if v != NF_NONE { s(r, x, g(pid, g(rk, (v & 0xffff) as usize) as usize) as u32); } }
    }
}
#[inline(always)]
fn nf_key(lab: u32, x: i32, y: i32, w: i32) -> u64 {
    if lab >= NF_CLR { return u64::MAX; }
    let (lx, ly) = ((lab as i32) % w, (lab as i32) / w);
    ((((lx - x).abs() + (ly - y).abs()) as u64) << 32) | lab as u64
}
/// The field updated in place for spawners gone (rem) and come (add), each list of tiles: a gone one's cell
/// (the tiles whose nearest it was: connected, every tile's way to its nearest spawner stays in its cell)
/// cleared, then filled again by a wave from the cleared tiles' edges in order of steps (a tile's nearest is
/// its neighbour's one step towards it, so each cleared tile takes the least (steps, tile) its neighbours
/// offer); then each new one's cell flooded from its tile (the tiles it is nearer to than their own). The
/// same field as made whole, work in the tiles changed. false: past the scratch (q, qcap0): made whole instead.
unsafe fn nf_apply(f: *mut u32, w: usize, h: usize, rem: *const i32, nr: usize, add: *const i32, na: usize, q: *mut i32, qcap0: usize) -> bool {
    let qcap = qcap0;
    let wi = w as i32;
    let mut qn = 0usize;
    macro_rules! nbrs { ($t:expr, $n:ident, $body:block) => {{
        let t = $t; let (x, y) = (t % w, t / w);
        if x > 0 { let $n = t - 1; $body }
        if x + 1 < w { let $n = t + 1; $body }
        if y > 0 { let $n = t - w; $body }
        if y + 1 < h { let $n = t + w; $body }
    }}; }
    for i in 0..nr {
        let r = g(rem, i) as u32;
        let t0 = r as usize;
        if t0 >= w * h || g(f, t0) != r { return false; }
        if qn >= qcap { return false; }
        s(f, t0, NF_CLR); s(q, qn, t0 as i32); qn += 1;
        let mut head = qn - 1;
        while head < qn {
            let t = g(q, head) as usize; head += 1;
            nbrs!(t, n, { if g(f, n) == r { if qn >= qcap { return false; } s(f, n, NF_CLR); s(q, qn, n as i32); qn += 1; } });
        }
    }
    if qn > 0 {
        // (Buckets by steps (at most w + h): heads, then entries (tile, spawner's tile, next). An entry is
        // taken when its bucket is reached and still better than the tile's value; a tile taken passes its
        // spawner on to its neighbours one step further. Seeds: each cleared tile's kept neighbours' values.)
        let nd = w + h + 2;
        let room = qcap0 - qn;
        if room < nd + 48 { return false; }
        let heads = q.add(qn);
        let ecap = (room - nd) / 3;
        let (et, el, en) = (heads.add(nd), heads.add(nd + ecap), heads.add(nd + 2 * ecap));
        for d in 0..nd { s(heads, d, -1); }
        let mut ne = 0usize;
        let mut dmin = nd;
        macro_rules! push { ($t:expr, $v:expr, $d:expr) => {{
            if ne >= ecap { return false; }
            let d = $d;
            s(et, ne, $t as i32); s(el, ne, $v as i32); s(en, ne, g(heads, d)); s(heads, d, ne as i32); ne += 1;
            if d < dmin { dmin = d; }
        }}; }
        for i in 0..qn {
            let t = g(q, i) as usize;
            let (x, y) = ((t % w) as i32, (t / w) as i32);
            nbrs!(t, n, {
                let v = g(f, n);
                if v < NF_CLR { push!(t, v, (((v as i32) % wi - x).abs() + ((v as i32) / wi - y).abs()) as usize); }
            });
        }
        let mut d = dmin;
        while d + 1 < nd {
            let mut e = g(heads, d);
            while e >= 0 {
                let (t, v) = (g(et, e as usize) as usize, g(el, e as usize) as u32);
                e = g(en, e as usize);
                let (x, y) = ((t % w) as i32, (t / w) as i32);
                let key = ((d as u64) << 32) | v as u64;
                if nf_key(g(f, t), x, y, wi) <= key { continue; }
                s(f, t, v);
                let (vx, vy) = ((v as i32) % wi, (v as i32) / wi);
                nbrs!(t, n, {
                    let (nx, ny) = ((n % w) as i32, (n / w) as i32);
                    let kn = ((((vx - nx).abs() + (vy - ny).abs()) as u64) << 32) | v as u64;
                    if kn < nf_key(g(f, n), nx, ny, wi) { push!(n, v, d + 1); }
                });
            }
            d += 1;
        }
        for i in 0..qn { let t = g(q, i) as usize; if g(f, t) == NF_CLR { s(f, t, NF_NONE); } }
    }
    for i in 0..na {
        let a = g(add, i) as u32;
        let t0 = a as usize;
        if t0 >= w * h { return false; }
        let (ax, ay) = ((t0 % w) as i32, (t0 / w) as i32);
        if nf_key(g(f, t0), ax, ay, wi) <= (a as u64) { continue; }
        s(f, t0, a);
        qn = 0; s(q, 0, t0 as i32); qn += 1;
        let mut head = 0usize;
        while head < qn {
            let t = g(q, head) as usize; head += 1;
            nbrs!(t, n, {
                let (nx, ny) = ((n % w) as i32, (n / w) as i32);
                let ka = ((((ax - nx).abs() + (ay - ny).abs()) as u64) << 32) | a as u64;
                if ka < nf_key(g(f, n), nx, ny, wi) { if qn >= qcap { return false; } s(f, n, a); s(q, qn, n as i32); qn += 1; }
            });
        }
    }
    true
}
/// k_ws_nearfield mode 3 (a job a pair, before the whole-field stages): the owner's working spawners now
/// (tile order) against those its field was made for (wsg<g>.nfa); the field updated for the difference
/// (nf_apply), or flagged to be made whole (a new slot owner or grid, more changes than half of them, past the
/// scratch). Records the spawners now either way.
unsafe fn nearfield_incr(k: &K, a: *const i32, c: usize) {
    if c >= k.i(0).max(0) as usize { return; }
    let (w, h) = (k.i(1).max(0) as usize, k.i(2).max(0) as usize);
    let pair = k.i(3 + c);
    let (gid, owner) = ((pair >> 4) as usize, pair & 15);
    if gid >= 8 || w == 0 || h == 0 { return; }
    let gb = 30 + 14 * gid;
    let meta = k.p::<i32>(gb);
    let (nf, rk, nfa) = (k.p::<u32>(144 + gid), k.p::<i32>(152 + gid), k.p::<i32>(200 + gid));
    let (pid, po, pready) = (k.p::<i32>(gb + 8), k.p::<i32>(gb + 7), k.p::<i32>(176 + gid));
    if meta.is_null() || nf.is_null() || rk.is_null() || nfa.is_null() || pid.is_null() || po.is_null() { return; }
    let (np, nb) = (g(meta, 1).max(0) as usize, (g(meta, 3) * g(meta, 4)).max(0) as usize);
    let slot = g(meta, 5 + 2 * nb + 16 + owner as usize);
    if slot < 0 { return; }
    let epoch = k.i(63);
    let hd = nfa.add(slot as usize * NFA_W);
    let f = nf.add(slot as usize * w * h);
    let (sc, sw) = scratch(a);
    let dims = (w as i32) | ((h as i32) << 16);
    // (No room to record the spawners: made whole, and so next time.)
    if sc.is_null() || sw < 3 * NFA_CAP + 4096 || np > NFA_CAP { s(hd, 0, 0); s(hd, 2, 1); return; }
    let mut full = false;
    let (cur, rem, add) = (sc, sc.add(NFA_CAP), sc.add(2 * NFA_CAP));
    let mut nc = 0usize;
    {
        for r in 0..np {
            let p = g(rk, r) as usize;
            if g(po, p) != owner || !ws_ready(pready, p, epoch) { continue; }
            let t = g(pid, p);
            if t < 0 || t as usize >= w * h { continue; }
            s(cur, nc, t); nc += 1;
        }
    }
    let m = g(hd, 1).max(0) as usize;
    full = full || g(hd, 0) != owner + 1 || g(hd, 3) != dims || m > NFA_CAP;
    let (mut nr, mut na) = (0usize, 0usize);
    if !full {
        let ap = hd.add(4);
        let (mut i, mut j) = (0usize, 0usize);
        while i < m || j < nc {
            let (x, y) = (if i < m { g(ap, i) } else { i32::MAX }, if j < nc { g(cur, j) } else { i32::MAX });
            if x == y { i += 1; j += 1; } else if x < y { s(rem, nr, x); nr += 1; i += 1; } else { s(add, na, y); na += 1; j += 1; }
        }
        if nr + na > 8usize.max(m / 2) { full = true; }
    }
    if !full && nr + na > 0 {
        let q = sc.add(3 * NFA_CAP) as *mut i32;
        full = !nf_apply(f, w, h, rem, nr, add, na, q, sw - 3 * NFA_CAP);
    }
    for i in 0..nc { s(hd, 4 + i, g(cur, i)); }
    s(hd, 0, owner + 1); s(hd, 1, nc as i32); s(hd, 3, dims);
    s(hd, 2, full as i32);
}

/// SIM_KERNEL_WS_NEARFIELD (a job a pair): for a collectors' group and an owner, every tile's nearest working
/// spawner of that owner by tile steps (|dx| + |dy|), then the lower row, column, id: wsg<g>.nf at the owner's slot
/// (meta[5 + 2 nb + 16 + owner]), a tile's value (steps << 16 | rank), rank the place of the spawner in the order by
/// (row, column, id) (wsg<g>.ro: by spawner, wsg<g>.rk: by rank), all ones for none. Two sweeps (a distance
/// transform in the L1 metric, the keys carried: each source's shortest paths turn once, down then left, or
/// right then up, so the two passes meet every one). P: [0] pairs, [1] width, [2] height, [3 + i] group * 16 + owner.
/// The group's arrays as the scan's (30 + 14 g ...), nf 144 + g, rk 152 + g, ro 160 + g.
/// P[62] 1 / 2: the same field in two stages of many jobs (P[59] jobs a pair):
/// 1 a block of P[61] rows each (filled, seeded with the spawners there, then
/// each row's left and right sweeps), 2 a block of P[60] columns each (down
/// then up, row by row): the L1 transform is separable and the values' order
/// (steps, then rank) is a plain minimum, so the same field.
#[no_mangle]
pub unsafe extern "C" fn k_ws_nearfield(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let mode = k.i(62);
    if mode == 1 || mode == 2 {
        nearfield_part(&k, chunk.max(0) as usize, mode);
        return;
    }
    if mode == 3 {
        nearfield_incr(&k, a, chunk.max(0) as usize);
        return;
    }
    let c = chunk.max(0) as usize;
    if c >= k.i(0).max(0) as usize {
        return;
    }
    let (w, h) = (k.i(1).max(0) as usize, k.i(2).max(0) as usize);
    let pair = k.i(3 + c);
    let (gid, owner) = ((pair >> 4) as usize, pair & 15);
    if gid >= 8 || w == 0 || h == 0 {
        return;
    }
    let gb = 30 + 14 * gid;
    let meta = k.p::<i32>(gb);
    let (nf, ro) = (k.p::<u32>(144 + gid), k.p::<i32>(160 + gid));
    if meta.is_null() || nf.is_null() || ro.is_null() {
        return;
    }
    let (np, nb) = (g(meta, 1).max(0) as usize, (g(meta, 3) * g(meta, 4)).max(0) as usize);
    let slot = g(meta, 5 + 2 * nb + 16 + owner as usize);
    if slot < 0 {
        return;
    }
    let (pgx, pgy, po) = (k.p::<i32>(gb + 5), k.p::<i32>(gb + 6), k.p::<i32>(gb + 7));
    let pready=k.p::<i32>(176+gid);let epoch=k.i(63);
    let f = nf.add(slot as usize * w * h);
    let inf = u32::MAX;
    for i in 0..w * h {
        s(f, i, inf);
    }
    for q in 0..np {
        if g(po, q) != owner || !ws_ready(pready,q,epoch) {
            continue;
        }
        let (x, y) = (g(pgx, q), g(pgy, q));
        if x < 0 || y < 0 || x as usize >= w || y as usize >= h {
            continue;
        }
        let t = y as usize * w + x as usize;
        let v = g(ro, q) as u32 & 0xffff;
        if v < g(f, t) {
            s(f, t, v);
        }
    }
    // (Forward: from the tile above and the one to the left; backward: from below and to the right.)
    for y in 0..h {
        for x in 0..w {
            let i = y * w + x;
            let mut v = g(f, i);
            if x > 0 {
                v = v.min(g(f, i - 1).saturating_add(0x10000));
            }
            if y > 0 {
                v = v.min(g(f, i - w).saturating_add(0x10000));
            }
            s(f, i, v);
        }
    }
    for y in (0..h).rev() {
        for x in (0..w).rev() {
            let i = y * w + x;
            let mut v = g(f, i);
            if x + 1 < w {
                v = v.min(g(f, i + 1).saturating_add(0x10000));
            }
            if y + 1 < h {
                v = v.min(g(f, i + w).saturating_add(0x10000));
            }
            s(f, i, v);
        }
    }
    nf_rank_to_tile(&k, gid, f, w, h, 0, w);
}

/// SIM_KERNEL_WS_ORDER (one job): the requests with a result, in their order
/// (ws.order, ws.orderCount[0]). Arrays: ws.rcnt, ws.rkind, ws.rid, ws.res,
/// ws.ures, ws.order, ws.orderCount. P: [0] select chunks, [1] chunk size,
/// [2] K, [3] the healer kind.
#[no_mangle]
pub unsafe extern "C" fn k_ws_order(a: u32, _chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (cnt, kind, id, res, ures, out, oc) = (k.p::<i32>(0), k.p::<i32>(1), k.p::<i32>(2), k.p::<i32>(3), k.p::<i32>(4), k.p::<i32>(5), k.p::<i32>(6));
    let (nch, chs, kk, heal) = (k.i(0).max(0) as usize, k.i(1).max(0) as usize, k.i(2).max(1) as usize, k.i(3));
    let mut n = 0usize;
    for ch in 0..nch {
        for m in 0..g(cnt, ch).max(0) as usize {
            let i = ch * chs + m;
            if g(res, i * kk) >= 0 || (g(kind, i) == heal && !ures.is_null() && g(ures, i * 3) >= 0) {
                s(out, n, i as i32);
                n += 1;
            }
        }
    }
    // In id order (LSD radix, 8-bit digits, through ?ws.otmp): the requests
    // are listed in slot order, and the take's event order is this list's
    // (wai.rs k_wai_apply: writes, float sums and retry rounds go by it; only
    // the reservations settle by the lowest id whatever the order), so in
    // slot order a peer whose slots were laid out otherwise (a restore's
    // compaction) gave collectors other sites.
    let tmp = k.p::<i32>(7);
    if !tmp.is_null() && n > 1 {
        let mut maxid = 0u32;
        for i in 0..n {
            maxid = maxid.max(g(id, g(out, i) as usize) as u32);
        }
        let (mut src, mut dst) = (out, tmp);
        let mut shift = 0u32;
        let mut passes = 0;
        let mut cnt = [0usize; 257];
        loop {
            for d in cnt.iter_mut() {
                *d = 0;
            }
            for i in 0..n {
                let d = ((g(id, g(src, i) as usize) as u32 >> shift) & 255) as usize;
                cnt[d + 1] += 1;
            }
            for d in 0..256 {
                cnt[d + 1] += cnt[d];
            }
            for i in 0..n {
                let v = g(src, i);
                let d = ((g(id, v as usize) as u32 >> shift) & 255) as usize;
                s(dst, cnt[d], v);
                cnt[d] += 1;
            }
            core::mem::swap(&mut src, &mut dst);
            passes += 1;
            shift += 8;
            if shift >= 32 || (maxid >> shift) == 0 {
                break;
            }
        }
        if passes & 1 == 1 {
            for i in 0..n {
                s(out, i, g(tmp, i));
            }
        }
    }
    let n = ws_preclaim(&k, out, n, kind, res, ures, kk, heal);
    s(oc, 0, n as i32);
}

#[inline(always)]
fn ws_claim_key(a: i32, b: i32, c: i32) -> u32 {
    let mut h = (a as u32).wrapping_mul(0x9e37_79b1) ^ (b as u32).wrapping_mul(0x85eb_ca77) ^ (c as u32).wrapping_mul(0xc2b2_ae3d);
    h ^= h >> 15; h = h.wrapping_mul(0x2c1b_3c6d); h ^= h >> 12;
    if h == 0 { 1 } else { h }
}

/// The take's sites spread before it (k_ws_order, the background chain, one job): every request of a take saw the
/// same state, so most picked the same best site and lost it but one, round after round (worker.js waiTake: 5,974
/// requests in 12 rounds of a parallel decide and a serial apply, 11 ms, in the chaos-300k battle). Here each request,
/// in the take's order (ids), claims the first of its candidates no earlier one claimed (a site by the worker's
/// reservation bit and collector group, as the reservation slots go; a damaged unit by its tile); candidates claimed
/// by earlier requests go behind the free ones (sites; units), or, for collectors (picked by least score), are scored
/// CLAIMED_PENALTY more. The take still tests and settles everything as before (the rounds take what this missed).
/// Extra arrays: [8] ws.rowner, [9] ws.rneed, [10] ws.rgrp, [11] ws.score, [12] ws.claim (a power-of-two hash table
/// of claimed keys, 0 empty), [13] / [14] wsh.x / wsh.y (the damaged units at the post); P[4] the table's size, P[5]
/// the collectors' request kind, P[6] damaged units an owner, P[7] the tile's pixels, P[8] the map's width.
unsafe fn ws_preclaim(k: &K, out: *mut i32, n: usize, kind: *const i32, res: *mut i32, ures: *mut i32, kk: usize, heal: i32) -> usize {
    const CLAIMED_PENALTY: f32 = 1.0e7;
    let (own, need, grp, score, claim) = (k.p::<i32>(8), k.p::<i32>(9), k.p::<i32>(10), k.p::<f32>(11), k.p::<u32>(12));
    let cap = k.i(4).max(0) as usize;
    if claim.is_null() || own.is_null() || need.is_null() || score.is_null() || cap < 2 || cap & (cap - 1) != 0 || n < 2 || kk > 16 { return n; }
    let collect = k.i(5);
    let (hx, hy, hm, tpx, gw) = (k.p::<f32>(13), k.p::<f32>(14), k.i(6), k.f(7).max(1.0), k.i(8).max(1));
    core::ptr::write_bytes(claim, 0, cap);
    let m = cap - 1;
    let find = |key: u32| -> bool { let mut h = key as usize & m; loop { let v = *claim.add(h); if v == 0 { return false; } if v == key { return true; } h = (h + 1) & m; } };
    let insert = |key: u32| { let mut h = key as usize & m; loop { let v = *claim.add(h); if v == 0 { *claim.add(h) = key; return; } if v == key { return; } h = (h + 1) & m; } };
    let mut taken = [false; 16];
    let mut wo = 0usize;
    for j in 0..n {
        let i = g(out, j) as usize;
        let kd = g(kind, i);
        let (ow, rb) = (g(own, i), (g(need, i) >> 16) & 0xff);
        let gr = if kd == collect && !grp.is_null() { g(grp, i) } else { -1 };
        // (A reservation slot is a tile and the worker type's load index, whatever the owner (mines are shared); a
        // collector's candidates are its group's rows, a tile each.)
        let site_base = rb | ((gr & 0xff) << 16) | if kd == collect { 1 << 24 } else { 0 };
        // Sites.
        let mut nres = 0usize;
        while nres < kk && g(res, i * kk + nres) >= 0 { nres += 1; }
        let mut free: isize = -1;
        for c in 0..nres {
            let key = ws_claim_key(site_base, 0, g(res, i * kk + c));
            *taken.get_unchecked_mut(c) = find(key);
            if !*taken.get_unchecked(c) && free < 0 { free = c as isize; }
        }
        let mut claimed = false;
        // (Kept in the take unless every candidate went to earlier requests: see the end.)
        let mut keep_unchecked = false;
        if free >= 0 { insert(ws_claim_key(site_base, 0, g(res, i * kk + free as usize))); claimed = true; }
        // (A collector takes its least score among them, a jitter by id and tile added at the take: every candidate but
        // its claim scored more, or it took a later request's claim from it.)
        if kd == collect && free >= 0 && nres > 1 {
            for c in 0..nres { if c as isize != free { let p = score.add(i * kk + c); *p += CLAIMED_PENALTY; } }
        } else if nres > 1 && (0..nres).any(|c| *taken.get_unchecked(c)) {
            if kd == collect {
                for c in 0..nres { if *taken.get_unchecked(c) { let p = score.add(i * kk + c); *p += CLAIMED_PENALTY; } }
            } else {
                // (Stable: the free ones in their order, then the claimed ones in theirs.)
                let (mut rv, mut sv) = ([0i32; 16], [0f32; 16]);
                let mut w = 0usize;
                for pass in 0..2 { for c in 0..nres { if *taken.get_unchecked(c) == (pass == 1) { *rv.get_unchecked_mut(w) = g(res, i * kk + c); *sv.get_unchecked_mut(w) = g(score, i * kk + c); w += 1; } } }
                for c in 0..nres { s(res, i * kk + c, *rv.get_unchecked(c)); s(score, i * kk + c, *sv.get_unchecked(c)); }
            }
        }
        // A healer's damaged units (3), when no site was free for it.
        // (Their slot is the unit's tile (wai.rs can_assign_unit): as at the post, wsh.x / wsh.y.)
        if kd == heal && !ures.is_null() && !claimed && !hx.is_null() && !hy.is_null() && ow >= 0 {
            let utile = |x: i32| -> i32 { let h = (ow * hm + x) as usize; (floor(g(hy, h) as f64 / tpx) as i32) * gw + floor(g(hx, h) as f64 / tpx) as i32 };
            let mut t3 = [false; 3];
            let mut first: isize = -1;
            for c in 0..3 { let x = g(ures, i * 3 + c); if x < 0 || x >= hm { continue; } *t3.get_unchecked_mut(c) = find(ws_claim_key(0x7f00_0000 | rb, 1, utile(x))); if !*t3.get_unchecked(c) && first < 0 { first = c as isize; } }
            if first >= 0 { insert(ws_claim_key(0x7f00_0000 | rb, 1, utile(g(ures, i * 3 + first as usize)))); claimed = true; }
            if t3.iter().any(|&b| b) {
                // (Zeroed then -1 by stores: a non-zero array literal is a data segment, which the build refuses.)
                let mut v = [0i32; 3]; v[0] = -1; v[1] = -1; v[2] = -1; let mut w = 0usize;
                for pass in 0..2 { for c in 0..3 { let x = g(ures, i * 3 + c); if x >= 0 && *t3.get_unchecked(c) == (pass == 1) { *v.get_unchecked_mut(w) = x; w += 1; } } }
                for c in 0..3 { s(ures, i * 3 + c, *v.get_unchecked(c)); }
            }
        } else if kd == heal && !claimed { keep_unchecked = true; }
        // Every candidate claimed by an earlier request: out of the take, as a search that found nothing (its results
        // -1: k_ws_fail_bump spaces its next searches, as a take that found nothing does). It lost every one of them in
        // the take's rounds before (the lowest id wins a slot), ending the same way, a round and a decide each later.
        if claimed || keep_unchecked { s(out, wo, i as i32); wo += 1; }
        else {
            for c in 0..kk { s(res, i * kk + c, -1); }
            if !ures.is_null() { for c in 0..3 { s(ures, i * 3 + c, -1); } }
        }
    }
    wo
}

// =====================================================================
// HEALER CANDIDATES, UPKEEP BINS
// =====================================================================

/// Into the K lowest (ratio, id) of res/rat[b..b + K] (-1 empty, last).
#[inline(always)]
unsafe fn hc_insert(res: *mut i32, rat: *mut f32, id: *const i32, b: usize, kk: usize, q: i32, r: f32) {
    let qid = g(id, q as usize);
    let mut k = kk - 1;
    let lr = g(res, b + k);
    if lr >= 0 && (r > g(rat, b + k) || (r == g(rat, b + k) && qid >= g(id, lr as usize))) {
        return;
    }
    while k > 0 {
        let pr = g(res, b + k - 1);
        let pa = g(rat, b + k - 1);
        if pr < 0 || r < pa || (r == pa && qid < g(id, pr as usize)) {
            s(res, b + k, pr);
            s(rat, b + k, pa);
            k -= 1;
        } else {
            break;
        }
    }
    s(res, b + k, q);
    s(rat, b + k, r);
}

/// SIM_KERNEL_HEAL_CAND (worker.js healerCandidatesStep): per chunk of P[1]
/// snapshot slots, per owner below P[2] the P[3] damaged (0 < energy < max)
/// with the lowest (energy / max, id): hc.res their slots, best first (-1
/// none), hc.rat their ratios. Arrays: hc.e, hc.m, hc.o, hc.id, hc.l, hc.d,
/// hc.res, hc.rat. P: [0] slots, [1] per job, [2] owners, [3] K.
#[no_mangle]
pub unsafe extern "C" fn k_heal_cand(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (e, m, o, id, l, d, res, rat) = (k.p::<f32>(0), k.p::<f32>(1), k.p::<i8>(2), k.p::<i32>(3), k.p::<u8>(4), k.p::<u8>(5), k.p::<i32>(6), k.p::<f32>(7));
    let (np, kk) = (k.i(2).max(0) as usize, k.i(3).max(0) as usize);
    if kk == 0 {
        return;
    }
    let base = chunk as usize * np * kk;
    for j in 0..np * kk {
        s(res, base + j, -1);
        s(rat, base + j, f32::INFINITY);
    }
    let (s0, s1) = job(chunk, k.i(1), k.i(0));
    for q in s0..s1 {
        if g(l, q) == 0 || g(d, q) != 0 {
            continue;
        }
        let ow = g(o, q) as i32;
        let (ev, mv) = (g(e, q), g(m, q));
        if !(ow >= 0 && (ow as usize) < np) || !(mv > 0.0) || !(ev > 0.0) || !(ev < mv) {
            continue;
        }
        hc_insert(res, rat, id, base + ow as usize * kk, kk, q as i32, ev / mv);
    }
}

/// SIM_KERNEL_HEAL_REDUCE (one job per owner): the chunks' lists merged into
/// hc.best / hc.bestRat[owner * K..]. Arrays: hc.res, hc.rat, hc.id,
/// hc.best, hc.bestRat. P: [0] chunks, [1] owners, [2] K.
#[no_mangle]
pub unsafe extern "C" fn k_heal_reduce(a: u32, owner: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (res, rat, id, out, ratio) = (k.p::<i32>(0), k.p::<f32>(1), k.p::<i32>(2), k.p::<i32>(3), k.p::<f32>(4));
    let (chunks, np, kk) = (k.i(0).max(0) as usize, k.i(1).max(0) as usize, k.i(2).max(0) as usize);
    if kk == 0 {
        return;
    }
    let ow = owner as usize;
    let b = ow * kk;
    for j in 0..kk {
        s(out, b + j, -1);
        s(ratio, b + j, f32::INFINITY);
    }
    for ch in 0..chunks {
        let a0 = (ch * np + ow) * kk;
        for j in 0..kk {
            let q = g(res, a0 + j);
            if q < 0 {
                break;
            }
            hc_insert(out, ratio, id, b, kk, q, g(rat, a0 + j));
        }
    }
}

/// SIM_KERNEL_UPKEEP (main.js _upkUnitsBuild, after a resync): per block of
/// P[1] units-array indices, a unit of an owner below P[2] with a type index
/// (upT) below P[3] in its bin ((type * P[2] + owner) * (P[4] + 1) + its
/// effective level, 1..P[4]): upB the bin (-1 none), counted in upk.h.
/// Arrays: ix.slots, unit.owner, unit.upT, unit.upB, unit.effectiveLevel,
/// unit.unitLevel, unit.baseLevel, unit.stackCount, upk.h.
#[no_mangle]
pub unsafe extern "C" fn k_upkeep(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (sl, own, ut, ub) = (k.p::<i32>(0), k.p::<i8>(1), k.p::<i16>(2), k.p::<i32>(3));
    // (The levels i8, 0 not set.)
    let (el, ul, bl, sc, hist) = (k.p::<i8>(4), k.p::<i8>(5), k.p::<i8>(6), k.p::<f32>(7), k.p::<i32>(8));
    let (np, nt, maxl) = (k.i(2), k.i(3), k.i(4));
    let l1 = maxl + 1;
    let fin = |v: f32| v - v == 0.0;
    let (i0, i1) = job(chunk, k.i(1), k.i(0));
    for i in i0..i1 {
        let q = g(sl, i);
        if q < 0 {
            continue;
        }
        let q = q as usize;
        s(ub, q, -1);
        let ow = g(own, q) as i32;
        let t = g(ut, q) as i32;
        if !(ow >= 0 && ow < np) || t < 0 || t >= nt {
            continue;
        }
        let mut l = g(el, q) as i32;
        if l <= 0 {
            l = g(ul, q) as i32;
            if l <= 0 {
                l = g(bl, q) as i32;
                if l <= 0 {
                    let st = g(sc, q);
                    l = if fin(st) { stack_level(if st == 0.0 { 1.0 } else { st }, i32::MAX) } else { 1 };
                }
            }
        }
        let lv = l.min(maxl).max(1);
        let b = (t * np + ow) * l1 + lv;
        s(ub, q, b);
        atomic_add(hist, b as usize, 1);
    }
}

// =====================================================================
// HOSTILE TABLES, RADIX ORDER, AREA BOXES, HEAP ZEROING
// =====================================================================

/// SIM_KERNEL_SAT_ROWS (unit.js _simMoveBuildHostile): per player and
/// P[3] block rows, each row's prefix: mv.hostile other players' units
/// (ix.bcount) plus the structures hostile to the player (mv.stblk),
/// mv.hstruct the structures alone; row and column 0 zero. Arrays:
/// mv.hostile, mv.hstruct, ix.bcount, mv.stblk. P: [0] players, [1]/[2]
/// blocks wide/high, [3] rows a job.
#[no_mangle]
pub unsafe extern "C" fn k_sat_rows(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (h, hs, cnt, st) = (k.p::<i32>(0), k.p::<i32>(1), k.p::<i32>(2), k.p::<i32>(3));
    let (players, bc, br, per) = (k.i(0).max(1) as usize, k.i(1).max(0) as usize, k.i(2).max(0) as usize, k.i(3).max(1) as usize);
    let stride = bc + 1;
    let plane = stride * (br + 1);
    let jobs = (br + per - 1) / per;
    if jobs == 0 {
        return;
    }
    let ch = chunk as usize;
    let p = ch / jobs;
    let o = p * plane;
    let by0 = (ch - p * jobs) * per;
    let by1 = br.min(by0 + per);
    if by0 == 0 {
        for i in 0..stride {
            s(h, o + i, 0);
            s(hs, o + i, 0);
        }
    }
    for by in by0..by1 {
        let row = o + (by + 1) * stride;
        s(h, row, 0);
        s(hs, row, 0);
        let (mut run, mut run_s) = (0i32, 0i32);
        for bx in 0..bc {
            let base = (by * bc + bx) * players;
            let sv = g(st, base + p);
            let mut tot = 0i32;
            for q in 0..players {
                tot = tot.wrapping_add(g(cnt, base + q));
            }
            run_s = run_s.wrapping_add(sv);
            run = run.wrapping_add(sv.wrapping_add(tot).wrapping_sub(g(cnt, base + p)));
            s(h, row + bx + 1, run);
            s(hs, row + bx + 1, run_s);
        }
    }
}

/// SIM_KERNEL_SAT_COLS: per player and P[3] columns, the rows summed down.
/// Arrays: mv.hostile, mv.hstruct. P as SAT_ROWS.
#[no_mangle]
pub unsafe extern "C" fn k_sat_cols(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (h, hs) = (k.p::<i32>(0), k.p::<i32>(1));
    let (bc, br, per) = (k.i(1).max(0) as usize, k.i(2).max(0) as usize, k.i(3).max(1) as usize);
    let stride = bc + 1;
    let plane = stride * (br + 1);
    let jobs = (bc + per - 1) / per;
    if jobs == 0 {
        return;
    }
    let ch = chunk as usize;
    let p = ch / jobs;
    let o = p * plane;
    let c0 = 1 + (ch - p * jobs) * per;
    let c1 = bc.min(c0 - 1 + per);
    if c0 > c1 {
        return;
    }
    for by in 2..=br {
        let row = o + by * stride;
        let above = row - stride;
        let mut c = c0;
        while c + 4 <= c1 + 1 {
            let (r, ab) = (h.add(row + c) as *mut v128, h.add(above + c) as *const v128);
            v128_store(r, i32x4_add(v128_load(r), v128_load(ab)));
            let (r, ab) = (hs.add(row + c) as *mut v128, hs.add(above + c) as *const v128);
            v128_store(r, i32x4_add(v128_load(r), v128_load(ab)));
            c += 4;
        }
        while c <= c1 {
            s(h, row + c, g(h, row + c).wrapping_add(g(h, above + c)));
            s(hs, row + c, g(hs, row + c).wrapping_add(g(hs, above + c)));
            c += 1;
        }
    }
}

/// SIM_KERNEL_SPATIAL_HISTOGRAM (a stable radix order's pass, per partition
/// of P[1]): the digit counts of its entries at spatial.hist[part * 256..].
/// Arrays: spatial.keys(.slot), spatial.orderA, spatial.orderB,
/// spatial.hist. P: [0] count, [1] partition, [2] shift, [3] 1: the first
/// pass (entries in index order), [4] flip (input B), [5] key slot.
#[no_mangle]
pub unsafe extern "C" fn k_radix_hist(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (keys, oa, ob, hist) = (k.p::<u32>(0), k.p::<i32>(1), k.p::<i32>(2), k.p::<i32>(3));
    let shift = (k.i(2) & 31) as u32;
    let first = k.i(3) != 0;
    let input = if k.i(4) != 0 { ob } else { oa };
    // (P[6]: the digit's bits, 8 when 0.)
    let bits = if k.i(6) > 0 { k.i(6).min(16) as u32 } else { 8 };
    let (radix, mask) = (1usize << bits, (1u32 << bits) - 1);
    let base = chunk as usize * radix;
    let hh = hist.add(base);
    for d in 0..radix {
        s(hh, d, 0);
    }
    let (i0, i1) = job(chunk, k.i(1), k.i(0));
    for i in i0..i1 {
        let u = if first { i } else { g(input, i) as usize };
        let d = ((g(keys, u) >> shift) & mask) as usize;
        s(hh, d, g(hh, d) + 1);
    }
}

/// SIM_KERNEL_SPATIAL_PREFIX (one job): the histograms' cursors, per digit
/// per partition in order. Arrays: spatial.hist. P: [0] partitions.
#[no_mangle]
pub unsafe extern "C" fn k_radix_prefix(a: u32, _chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let hist = k.p::<i32>(0);
    let parts = k.i(0).max(0) as usize;
    // (P[1]: digits a partition, 256 when 0.)
    let radix = if k.i(1) > 0 { k.i(1) as usize } else { 256 };
    let mut cur = 0i32;
    for d in 0..radix {
        for p in 0..parts {
            let i = p * radix + d;
            let n = g(hist, i);
            s(hist, i, cur);
            cur += n;
        }
    }
}

/// SIM_KERNEL_SPATIAL_SCATTER: the entries of a partition to their cursors.
/// Arrays and P as SPATIAL_HISTOGRAM.
#[no_mangle]
pub unsafe extern "C" fn k_radix_scatter(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (keys, oa, ob, hist) = (k.p::<u32>(0), k.p::<i32>(1), k.p::<i32>(2), k.p::<i32>(3));
    let shift = (k.i(2) & 31) as u32;
    let first = k.i(3) != 0;
    let flip = k.i(4) != 0;
    let (input, output) = if flip { (ob, oa) } else { (oa, ob) };
    let bits = if k.i(6) > 0 { k.i(6).min(16) as u32 } else { 8 };
    let (radix, mask) = (1usize << bits, (1u32 << bits) - 1);
    let (i0, i1) = job(chunk, k.i(1), k.i(0));
    // (P[7] 1: no prefix stage before: the job's cursors from the raw
    // histograms (every lower digit's total, this digit's in the earlier
    // partitions), in a local table; 8-bit digits.)
    if k.i(7) == 1 && radix == 256 {
        let parts = ((k.i(0).max(0) + k.i(1).max(1) - 1) / k.i(1).max(1)) as usize;
        let c = chunk.max(0) as usize;
        let mut cur = [0i32; 256];
        let mut acc = 0i32;
        for d in 0..256 {
            let (mut before, mut tot) = (0i32, 0i32);
            for p in 0..parts { let v = g(hist, p * 256 + d); if p < c { before += v; } tot += v; }
            cur[d] = acc + before;
            acc += tot;
        }
        for i in i0..i1 {
            let u = if first { i } else { g(input, i) as usize };
            let d = ((g(keys, u) >> shift) & mask) as usize;
            let at = *cur.get_unchecked(d);
            *cur.get_unchecked_mut(d) = at + 1;
            s(output, at as usize, u as i32);
        }
        return;
    }
    let hh = hist.add(chunk as usize * radix);
    for i in i0..i1 {
        let u = if first { i } else { g(input, i) as usize };
        let d = ((g(keys, u) >> shift) & mask) as usize;
        let c = g(hh, d);
        s(hh, d, c + 1);
        s(output, c as usize, u as i32);
    }
}

/// SIM_KERNEL_AREA_BOX (unit.js _simAreaBoxStep, one stage per distance d):
/// every area's tile box at d steps, its box at d - 1 joined with its
/// neighbours' (d = 0: its own); abox.out[(a * P[2] + d) * 4]: min gx, min
/// gy, max gx, max gy; empty [1, 1, 0, 0]. Arrays: abox.own, abox.out,
/// abox.off, abox.nb. P: [0] areas, [1] per job, [2] distances, [3] d.
#[no_mangle]
pub unsafe extern "C" fn k_area_box(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (own, out, off, nb) = (k.p::<i32>(0), k.p::<i32>(1), k.p::<i32>(2), k.p::<i32>(3));
    let (dd, d) = (k.i(2).max(1) as usize, k.i(3).max(0) as usize);
    let (a0, a1) = job(chunk, k.i(1), k.i(0));
    for ar in a0..a1 {
        let o = (ar * dd + d) * 4;
        if d == 0 {
            for j in 0..4 {
                s(out, o + j, g(own, ar * 4 + j));
            }
            continue;
        }
        let p = o - 4;
        let (mut x0, mut y0, mut x1, mut y1) = (g(out, p), g(out, p + 1), g(out, p + 2), g(out, p + 3));
        for j in g(off, ar)..g(off, ar + 1) {
            let q = (g(nb, j as usize) as usize * dd + d - 1) * 4;
            let (qx0, qy0, qx1, qy1) = (g(out, q), g(out, q + 1), g(out, q + 2), g(out, q + 3));
            if qx0 > qx1 {
                continue;
            }
            if x0 > x1 {
                x0 = qx0; y0 = qy0; x1 = qx1; y1 = qy1;
                continue;
            }
            x0 = x0.min(qx0);
            y0 = y0.min(qy0);
            x1 = x1.max(qx1);
            y1 = y1.max(qy1);
        }
        s(out, o, x0);
        s(out, o + 1, y0);
        s(out, o + 2, x1);
        s(out, o + 3, y1);
    }
}

/// The buildings' upkeep bins (main.js _upkBuildingsStep): per tile the bin of the building there (its compact index,
/// -1 none) from the tile table's columns: owned (own not P[9], below P[7] players), alive (val > 0), built (uc 0), a
/// type (brain's low 16 bits - 1, below P[5]), not a mine (code < 0x66); the bin by (owner, type, base level (brain bits
/// 16-23, 1..P[6] - 1), tower (code 0x22)). A bin first seen gets the next compact index (hdr[0]; its dense key into
/// list); per compact bin how many (cnt). P[0] 1: every tile (the arrays fresh); else the tiles of the journal's ring
/// (log) from P[1] to P[2] (mask P[3]) and the P[4] of dirty. Arrays: _ST.code, own, uc, val, brain, the tiles' bins,
/// the dense keys' compact indices, the compact bins' keys, their counts, hdr, the journal, the dirty list. P[8] tiles.
#[no_mangle]
pub unsafe extern "C" fn k_upk_tiles(a: u32, _chunk: i32) {
    let k = K::new(waddr(a) as *const i32);
    let (code, own, uc, val, brain) = (k.p::<u8>(0), k.p::<i32>(1), k.p::<u8>(2), k.p::<f64>(3), k.p::<i32>(4));
    let (bin, comp, list, cnt, hdr, log, dirty) = (k.p::<i32>(5), k.p::<i32>(6), k.p::<i32>(7), k.p::<i32>(8), k.p::<i32>(9), k.p::<u32>(10), k.p::<i32>(11));
    let (ntc, l1, np, tiles, none) = (k.i(5), k.i(6), k.i(7), k.i(8).max(0) as usize, k.i(9));
    let bin_of = |t: usize| -> i32 {
        let c = *code.add(t); if c == 0 || c >= 0x66 { return -1; }
        let o = *own.add(t); if o == none || o < 0 || o >= np { return -1; }
        if !(*val.add(t) > 0.0) || *uc.add(t) != 0 { return -1; }
        let br = *brain.add(t); let id = (br & 0xffff) - 1; if id < 0 || id >= ntc { return -1; }
        let lv = ((br >> 16) & 255).max(1).min(l1 - 1);
        ((o * ntc + id) * l1 + lv) * 2 + (c == 0x22) as i32
    };
    let upd = |t: usize| {
        let b = bin_of(t);
        let ci = if b < 0 { -1 } else {
            let mut c = *comp.add(b as usize);
            if c < 0 { c = *hdr; *hdr += 1; *list.add(c as usize) = b; *comp.add(b as usize) = c; }
            c
        };
        let o = *bin.add(t);
        if ci != o { if o >= 0 { *cnt.add(o as usize) -= 1; } if ci >= 0 { *cnt.add(ci as usize) += 1; } *bin.add(t) = ci; }
    };
    if k.i(0) == 1 {
        // (Sixteen tiles' codes a vector test: most tiles hold no structure.)
        let z = i8x16_splat(0);
        let mut t = 0usize;
        while t + 16 <= tiles {
            let mut m = i8x16_bitmask(i8x16_ne(v128_load(code.add(t) as *const v128), z)) as u32;
            while m != 0 { let l = m.trailing_zeros() as usize; m &= m - 1; upd(t + l); }
            t += 16;
        }
        while t < tiles { if *code.add(t) != 0 { upd(t); } t += 1; }
        return;
    }
    let (from, to, mask) = (k.f(1) as u64, k.f(2) as u64, k.i(3) as u64);
    let mut i = from;
    while i < to { let t = *log.add((i & mask) as usize) as usize; if t < tiles { upd(t); } i += 1; }
    for j in 0..k.i(4).max(0) as usize { let t = *dirty.add(j) as usize; if t < tiles { upd(t); } }
}

/// The effective levels' flags of a share (eff.flag, k_eff_units) into the list of slots whose new level needs its
/// tables (1), for k_unit_stats_apply, and the count of units taken behind their tables (5, 6): things_utils.js
/// _effUnitsRun. Arrays: eff.flag, ix.slots, the list, out ([0] its length, [1] that count). P: [0] entries, [1] the
/// share's first index, [2] its step. Sixteen flags at a time.
#[no_mangle]
pub unsafe extern "C" fn k_eff_flag_list(a: u32, _chunk: i32) {
    let k = K::new(waddr(a) as *const i32);
    let (fl, sl, l, out) = (k.p::<u8>(0), k.p::<i32>(1), k.p::<i32>(2), k.p::<i32>(3));
    let (m, ph, st) = (k.i(0).max(0) as usize, k.i(1).max(0) as usize, k.i(2).max(1) as usize);
    let (mut n, mut b) = (0usize, 0i32);
    let (one, five, six) = (u8x16_splat(1), u8x16_splat(5), u8x16_splat(6));
    let mut j = 0usize;
    while j + 16 <= m {
        let v = v128_load(fl.add(j) as *const v128);
        let mut m1 = i8x16_bitmask(i8x16_eq(v, one)) as u32;
        b += (i8x16_bitmask(v128_or(i8x16_eq(v, five), i8x16_eq(v, six))) as u32).count_ones() as i32;
        while m1 != 0 { let t = m1.trailing_zeros() as usize; m1 &= m1 - 1; *l.add(n) = *sl.add(ph + (j + t) * st); n += 1; }
        j += 16;
    }
    while j < m { let f = *fl.add(j); if f == 1 { *l.add(n) = *sl.add(ph + j * st); n += 1; } else if f == 5 || f == 6 { b += 1; } j += 1; }
    *out = n as i32; *out.add(1) = b;
}

/// SIM_KERNEL_ZERO (simParallelZeroHeap, simParallelFillHeap): heap bytes P[0] + chunk * P[2] up to P[0] + P[1] set
/// to the byte P[3] (0: zeroed).
#[no_mangle]
pub unsafe extern "C" fn k_zero(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (o, n, per) = (k.f(0) as usize, k.f(1) as usize, k.f(2) as usize);
    let s0 = o + chunk as usize * per;
    let e = (o + n).min(s0 + per);
    if s0 < e {
        core::ptr::write_bytes(s0 as *mut u8, k.f(3) as u8, e - s0);
    }
}

/// SIM_KERNEL_DIFF_COUNT (simParallelDiffCount): how many bytes of diff.a and
/// diff.b differ, P[0] bytes, P[1] a job: job c's count in diff.cnt[c].
#[no_mangle]
pub unsafe extern "C" fn k_diff_count(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (x, y, out) = (k.p::<u8>(0), k.p::<u8>(1), k.p::<i32>(2));
    let (n, per) = (k.f(0) as usize, k.f(1) as usize);
    let b0 = chunk as usize * per;
    let b1 = (b0 + per).min(n);
    let mut d = 0i32;
    let mut i = b0;
    // (Eight bytes at a time where they are all equal.)
    while i + 8 <= b1 {
        let u = core::ptr::read_unaligned(x.add(i) as *const u64);
        let v = core::ptr::read_unaligned(y.add(i) as *const u64);
        if u != v {
            for j in 0..8 {
                if g(x, i + j) != g(y, i + j) {
                    d += 1;
                }
            }
        }
        i += 8;
    }
    while i < b1 {
        if g(x, i) != g(y, i) {
            d += 1;
        }
        i += 1;
    }
    s(out, chunk as usize, d);
}

/// SIM_KERNEL_HEAP_GROW (sim_wasm.js _simHeapGrowAhead): the memory grown to
/// P[0] pages when it is smaller (another grow may have come first).
#[no_mangle]
pub unsafe extern "C" fn k_heap_grow(a: u32, _chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let want = k.f(0) as usize;
    let have = memory_size(0);
    if want > have {
        memory_grow(0, want - have);
    }
}

/// SIM_KERNEL_COPY (simParallelCopyHeap): the heap ranges of heap.copytab
/// ([dst, src, bytes] u32 triplets, P[0] of them) copied, as one run of
/// bytes in their order: a job bytes chunk * P[1] .. + P[1] of it.
/// Arrays: heap.copytab.
#[no_mangle]
pub unsafe extern "C" fn k_copy(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let tab = k.p::<u32>(0);
    let (n, per) = (k.f(0) as usize, k.f(1) as usize);
    let b0 = chunk as usize * per;
    let b1 = b0 + per;
    let mut base = 0usize;
    for i in 0..n {
        let (d, s, len) = (waddr(g(tab, 3 * i)), waddr(g(tab, 3 * i + 1)), g(tab, 3 * i + 2) as usize);
        let (lo, hi) = (base.max(b0), (base + len).min(b1));
        if lo < hi {
            core::ptr::copy_nonoverlapping((s + lo - base) as *const u8, (d + lo - base) as *mut u8, hi - lo);
        }
        base += len;
        if base >= b1 {
            break;
        }
    }
}

// =====================================================================
// LASER BEAMS, EFFECTIVE-STATS WINDOWS, ADJACENCY GROUPS
// =====================================================================

/// SIM_KERNEL_LASER_HITS (tower.js laserBeamsTick): a unit on a beam's tile
/// (lz.head per tile, lz.next / lz.beam its entries) of another owner
/// (lz.bown) takes the beam's damage (lz.bdmg) unless immune to towers
/// (lzFlags 1); laser resistant (2) it lights the beam only (lz.hit). Its
/// energy goes down now (dead at none left); a record (lzEv 1, lzAcc the sum,
/// lzBeam the last beam) every P[6] ticks by id or as it dies; lz.count[chunk]
/// the records. Arrays: unit.x, unit.y, unit.dead, unit.sepKey, unit.owner,
/// unit.energy, unit.id, unit.lzFlags, unit.lzAcc, unit.lzBeam, unit.lzEv,
/// lz.head, lz.next, lz.beam, lz.bown, lz.bdmg, lz.hit, lz.count.
/// P: [0] slots, [1] per job, [2] TILE, [3]/[4] grid, [5] tick, [6] report
/// period, [7] absent key, [8] the step's base ticks (simDk: its damage that
/// many times, the report when its period falls in them).
#[no_mangle]
pub unsafe extern "C" fn k_laser_hits(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (xs, ys, dead, sep, own, en, uid) = (k.p::<i32>(0), k.p::<i32>(1), k.p::<u8>(2), k.p::<u32>(3), k.p::<i8>(4), k.p::<f32>(5), k.p::<i32>(6));
    let (lzf, acc, lb, ev) = (k.p::<u8>(7), k.p::<f32>(8), k.p::<i32>(9), k.p::<u8>(10));
    // (lz.tb: the beams over each tile, four slots: laser.rs k_laser_lines.)
    let (tb, bown, bdmg, hit, cnt) = (k.p::<i32>(11), k.p::<i32>(14), k.p::<f32>(15), k.p::<u8>(16), k.p::<i32>(17));
    // (lz.list: the job's reporting slots from its first slot on, in slot order.)
    let list = k.p::<i32>(18);
    let itile = (1.0 / (k.f(2) * 8.0)) as f32;
    let (w, h, t, per) = (k.i(3), k.i(4), k.i(5), k.i(6).max(1));
    let absent = k.f(7) as u32;
    let dk = k.i(8).max(1).min(64);
    let (s0, s1) = job(chunk, k.i(1), k.i(0));
    let mut n = 0i32;
    for q in s0..s1 {
        if g(ev, q) != 0 {
            s(ev, q, 0);
        }
        if g(dead, q) != 0 || g(sep, q) == absent {
            continue;
        }
        let gx = floorf(g(xs, q) as f32 * itile) as i32;
        let gy = floorf(g(ys, q) as f32 * itile) as i32;
        if gx < 0 || gy < 0 || gx >= w || gy >= h {
            continue;
        }
        let tb4 = 4 * (gy * w + gx) as usize;
        if g(tb, tb4) < 0 && g(tb, tb4 + 1) < 0 && g(tb, tb4 + 2) < 0 && g(tb, tb4 + 3) < 0 {
            continue;
        }
        let fl = g(lzf, q);
        if fl & 1 != 0 {
            continue;
        }
        let ow = g(own, q) as i32;
        let mut dmg = 0f32;
        let mut last = -1i32;
        for kk in 0..4 {
            let bv = g(tb, tb4 + kk);
            if bv < 0 {
                continue;
            }
            let b = bv as usize;
            if g(bown, b) == ow {
                continue;
            }
            s(hit, b, 1);
            if fl & 2 != 0 {
                continue;
            }
            dmg += g(bdmg, b);
            last = b as i32;
        }
        if !(dmg > 0.0) {
            continue;
        }
        if dk > 1 {
            dmg *= dk as f32;
        }
        let ne = g(en, q) - dmg;
        s(en, q, ne);
        s(acc, q, g(acc, q) + dmg);
        s(lb, q, last);
        let died = !(ne > 0.0);
        if died {
            s(dead, q, 1);
        }
        if died || (t as i64 + g(uid, q) as i64).rem_euclid(per as i64) < dk as i64 {
            s(ev, q, 1);
            if !list.is_null() {
                s(list, s0 + n as usize, q as i32);
            }
            n += 1;
        }
    }
    s(cnt, chunk as usize, n);
}


/// SIM_KERNEL_ADJ_FLOOD (one job; things_utils.js adjacencyLaneStep): from
/// the signature grid (adj.sig, -1 none), the 4-connected equal-signature
/// groups (joined through paired cloud portals of the signature's owner:
/// adj.cloud [tile, partner or -1, owner] triples) reached from the seeds'
/// 3x3s (adj.seed): their tiles in order (adj.otile, adj.ogrp), each group's
/// size and multiplier (adj.gsize, adj.gmul: every area it touches whose
/// cells all bear its signature multiplies by cells^(level + 1), adj.mul the
/// level), and the areas touched (adj.oarea, adj.oact 1: uniform). Counts:
/// adj.ocnt [members, groups, areas]. Work: adj.wk (stamps; kept from run
/// to run). Arrays: adj.sig, adj.seed, adj.cloud, adj.ag, adj.coff,
/// adj.ctile, adj.mul, adj.otile, adj.ogrp, adj.gsize, adj.gmul, adj.oarea,
/// adj.oact, adj.ocnt, adj.wk. P: [0]/[1] grid, [2] seeds, [3] cloud
/// triples, [4] areas, [5] the area layout's version: when it is not the
/// one adj.wk[2] was made for, adj.coff/adj.ctile (each area's tiles, in
/// tile order) are made again from adj.ag (a counting sort; the page's
/// pass over its areas' cell lists was a second cold on a 1000x1000 map).
#[no_mangle]
pub unsafe extern "C" fn k_adj_flood(a: u32, _chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (sig, seed, cl, ag, coff, ct, mul) = (k.p::<i32>(0), k.p::<i32>(1), k.p::<i32>(2), k.p::<i32>(3), k.p::<i32>(4), k.p::<i32>(5), k.p::<i32>(6));
    let (ot, og, gs, gm, oa, oact, cnt, wk) = (k.p::<i32>(7), k.p::<i32>(8), k.p::<i32>(9), k.p::<f64>(10), k.p::<i32>(11), k.p::<u8>(12), k.p::<i32>(13), k.p::<i32>(14));
    let (w, h, mut ns, mut nc, na) = (k.i(0), k.i(1), k.i(2).max(0) as usize, k.i(3).max(0) as usize, k.i(4).max(0) as usize);
    let n = (w * h).max(0) as usize;
    // (P[6] blocks: the post kernel's output by 256-tile block (ord.rs
    // k_adj_post): the seeds compacted in place (block order: tile order),
    // the cloud portals (adj.cls4: tile, owner, pair id, alive) into
    // adj.cloud triples with their partners (the first other alive portal of
    // the pair and owner, in tile order). adj.ocnt[3]: the seeds.)
    let nb = k.i(6).max(0) as usize;
    if nb > 0 {
        let (scnt, cls4, ccnt, seed8) = (k.p::<i32>(15), k.p::<i32>(16), k.p::<i32>(17), k.p::<u8>(18));
        ns = 0;
        for b in 0..nb {
            for q in 0..g(scnt, b).max(0) as usize { s(seed, ns, (b * 256) as i32 + g(seed8, b * 256 + q) as i32); ns += 1; }
        }
        // (The portals, appended by the post's jobs in any order: into tile
        // order, an LSD radix sort of 8-bit passes over the tile, the second
        // half of adj.cls4 its scratch.)
        let m = g(ccnt, 0).max(0) as usize;
        {
            let (mut src, mut dst) = (cls4, cls4.add(4 * m));
            for pass in 0..4 {
                let shift = pass * 8;
                let mut c = [0usize; 257];
                for i in 0..m { c[((g(src, 4 * i) as u32 >> shift) & 255) as usize + 1] += 1; }
                for i in 0..256 { c[i + 1] += c[i]; }
                for i in 0..m { let bk = ((g(src, 4 * i) as u32 >> shift) & 255) as usize; let o = c[bk]; for j in 0..4 { s(dst, 4 * o + j, g(src, 4 * i + j)); } c[bk] += 1; }
                core::mem::swap(&mut src, &mut dst);
            }
        }
        for i in 0..m {
            let (ti, oi, pi) = (g(cls4, 4 * i), g(cls4, 4 * i + 1), g(cls4, 4 * i + 2));
            let mut partner = -1;
            if pi >= 0 {
                for j in 0..m {
                    if j != i && g(cls4, 4 * j + 2) == pi && g(cls4, 4 * j + 1) == oi && g(cls4, 4 * j + 3) != 0 { partner = g(cls4, 4 * j); break; }
                }
            }
            s(cl, 3 * i, ti); s(cl, 3 * i + 1, partner); s(cl, 3 * i + 2, oi & 255);
        }
        nc = m;
        s(cnt, 3, ns as i32);
    }
    // (adj.wk: [0] epoch, [1] group stamp, then per tile visited, queue,
    // cloud stamp, cloud index; per area signature seen, signature, listed,
    // seen by the group.)
    let vis = wk.add(8);
    let qq = vis.add(n);
    let cls = qq.add(n);
    let cli = cls.add(n);
    let aseen = cli.add(n);
    let asig = aseen.add(na);
    let alist = asig.add(na);
    let gseen = alist.add(na);
    let mut ep = *wk + 1;
    if ep >= 0x7fff_ffff {
        core::ptr::write_bytes(vis, 0, 4 * n + 4 * na);
        *wk.add(1) = 0;
        ep = 1;
    }
    *wk = ep;
    if *wk.add(2) != k.i(5) {
        // (asig as the areas' write cursors: area_sig fills it again under
        // this epoch's stamps before it reads it.)
        for ar in 0..=na {
            s(coff, ar, 0);
        }
        for t in 0..n {
            let ar = g(ag, t);
            if ar >= 0 && (ar as usize) < na {
                s(coff, ar as usize + 1, g(coff, ar as usize + 1) + 1);
            }
        }
        for ar in 0..na {
            s(coff, ar + 1, g(coff, ar + 1) + g(coff, ar));
            s(asig, ar, g(coff, ar));
        }
        for t in 0..n {
            let ar = g(ag, t);
            if ar >= 0 && (ar as usize) < na {
                let p = g(asig, ar as usize);
                s(ct, p as usize, t as i32);
                s(asig, ar as usize, p + 1);
            }
        }
        *wk.add(2) = k.i(5);
    }
    let mut gst = *wk.add(1);
    for i in 0..nc {
        let t = g(cl, 3 * i);
        if t >= 0 && (t as usize) < n {
            s(cls, t as usize, ep);
            s(cli, t as usize, i as i32);
        }
    }
    let area_sig = |ar: usize| -> i32 {
        if g(aseen, ar) == ep {
            return g(asig, ar);
        }
        s(aseen, ar, ep);
        let mut sg = -2i32;
        for i in g(coff, ar)..g(coff, ar + 1) {
            let v = g(sig, g(ct, i as usize) as usize);
            if v < 0 || (sg != -2 && v != sg) {
                sg = -1;
                break;
            }
            sg = v;
        }
        if sg == -2 {
            sg = -1;
        }
        s(asig, ar, sg);
        sg
    };
    let (mut no, mut ng, mut nl) = (0usize, 0i32, 0usize);
    let note_area = |ar: i32, nl: &mut usize| {
        if ar >= 0 && (ar as usize) < na && g(alist, ar as usize) != ep {
            s(alist, ar as usize, ep);
            s(oa, *nl, ar);
            *nl += 1;
        }
    };
    // (Down, up, right, left; no tables: no data segment.)
    let ddx = |d: usize| (d == 2) as i32 - (d == 3) as i32;
    let ddy = |d: usize| (d == 0) as i32 - (d == 1) as i32;
    for kq in 0..ns {
        let t0 = g(seed, kq);
        if t0 >= 0 && (t0 as usize) < n {
            note_area(g(ag, t0 as usize), &mut nl);
        }
        let sx = irem(t0, w);
        let sy = idiv(t0 - sx, w);
        for dy in -1..=1 {
            for dx in -1..=1 {
                let (x, y) = (sx + dx, sy + dy);
                if x < 0 || y < 0 || x >= w || y >= h {
                    continue;
                }
                let r = (y * w + x) as usize;
                let sg = g(sig, r);
                if sg < 0 || g(vis, r) == ep {
                    continue;
                }
                let grp = ng;
                ng += 1;
                let first = no;
                let (mut qh, mut qt) = (0usize, 0usize);
                s(vis, r, ep);
                s(qq, qt, r as i32);
                qt += 1;
                s(ot, no, r as i32);
                s(og, no, grp);
                no += 1;
                while qh < qt {
                    let cur = g(qq, qh);
                    qh += 1;
                    let cx = irem(cur, w);
                    let cy = idiv(cur, w);
                    for d in 0..4 {
                        let nx = cx + ddx(d);
                        let ny = cy + ddy(d);
                        if nx < 0 || ny < 0 || nx >= w || ny >= h {
                            continue;
                        }
                        let nt = (ny * w + nx) as usize;
                        if g(vis, nt) != ep && g(sig, nt) == sg {
                            s(vis, nt, ep);
                            s(qq, qt, nt as i32);
                            qt += 1;
                            s(ot, no, nt as i32);
                            s(og, no, grp);
                            no += 1;
                        }
                        // (A paired cloud portal of the group's owner beside
                        // it: the tiles around both ends join too.)
                        if nc != 0 && g(cls, nt) == ep {
                            let ci = g(cli, nt) as usize;
                            if g(cl, 3 * ci + 2) == (sg & 255) {
                                for end in 0..2 {
                                    let e = g(cl, 3 * ci + end);
                                    if e < 0 {
                                        continue;
                                    }
                                    let ex = irem(e, w);
                                    let ey = idiv(e, w);
                                    for d2 in 0..4 {
                                        let mx = ex + ddx(d2);
                                        let my = ey + ddy(d2);
                                        if mx < 0 || my < 0 || mx >= w || my >= h {
                                            continue;
                                        }
                                        let mt = (my * w + mx) as usize;
                                        if g(vis, mt) != ep && g(sig, mt) == sg {
                                            s(vis, mt, ep);
                                            s(qq, qt, mt as i32);
                                            qt += 1;
                                            s(ot, no, mt as i32);
                                            s(og, no, grp);
                                            no += 1;
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                // Its areas: the multiplier of those uniform in its signature.
                gst += 1;
                if gst >= 0x7fff_ffff {
                    for i in 0..na {
                        s(gseen, i, 0);
                    }
                    gst = 1;
                }
                let mut mult = 1f64;
                for i in first..no {
                    let ar = g(ag, g(ot, i) as usize);
                    if ar < 0 || ar as usize >= na || g(gseen, ar as usize) == gst {
                        continue;
                    }
                    s(gseen, ar as usize, gst);
                    note_area(ar, &mut nl);
                    if area_sig(ar as usize) != sg {
                        continue;
                    }
                    let cells = (g(coff, ar as usize + 1) - g(coff, ar as usize)).max(1) as f64;
                    let mut e = g(mul, ar as usize) + 1;
                    let (mut res, mut p) = (1f64, cells);
                    while e > 0 {
                        if e & 1 == 1 {
                            res *= p;
                        }
                        p *= p;
                        e >>= 1;
                    }
                    mult *= res;
                }
                s(gs, grp as usize, (no - first) as i32);
                s(gm, grp as usize, mult);
            }
        }
    }
    *wk.add(1) = gst;
    for i in 0..nl {
        s(oact, i, if area_sig(g(oa, i) as usize) >= 0 { 1 } else { 0 });
    }
    s(cnt, 0, no as i32);
    s(cnt, 1, ng);
    s(cnt, 2, nl as i32);
}

// =====================================================================
// THE NAVIGATION BUILD (flownav.js navBuild*)
// =====================================================================

/// SIM_KERNEL_NAV_COST (navStepCosts by rows, P[2] a job): pass P[0] 0 the
/// rows' horizontal reach flags into navb.h (bit 0: a wall within 1, bit 1:
/// within 2), pass 1 the costs (3, 2, 1) from those of the rows around.
/// Arrays: navb.wall, navb.h, navb.cost. P: [0] pass, [2] rows a job,
/// [3]/[4] grid.
#[no_mangle]
pub unsafe extern "C" fn k_nav_cost(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (wall, hh, out) = (k.p::<u8>(0), k.p::<u8>(1), k.p::<u8>(2));
    let (w, h) = (k.i(3).max(0) as usize, k.i(4).max(0) as usize);
    let (y0, y1) = job(chunk, k.i(2), h as i32);
    if k.i(0) == 0 {
        for y in y0..y1 {
            let o = y * w;
            for x in 0..w {
                let wl = |dx: isize| g(wall, (o as isize + x as isize + dx) as usize) != 0;
                let a1 = g(wall, o + x) != 0 || x < 1 || x + 1 >= w || wl(-1) || wl(1);
                let a2 = a1 || x < 2 || x + 2 >= w || wl(-2) || wl(2);
                s(hh, o + x, (a1 as u8) | ((a2 as u8) << 1));
            }
        }
        return;
    }
    for y in y0..y1 {
        let o = y * w;
        for x in 0..w {
            let t = o + x;
            let ht = g(hh, t);
            if ht & 1 != 0 || y < 1 || y + 1 >= h || g(hh, t - w) & 1 != 0 || g(hh, t + w) & 1 != 0 {
                s(out, t, 3);
                continue;
            }
            let two = ht & 2 != 0 || y < 2 || y + 2 >= h || g(hh, t - w) & 2 != 0 || g(hh, t + w) & 2 != 0 || g(hh, t - 2 * w) & 2 != 0 || g(hh, t + 2 * w) & 2 != 0;
            s(out, t, if two { 2 } else { 1 });
        }
    }
}

/// SIM_KERNEL_NAV_NODES (P[2] clusters a job): where walkable tiles face
/// each other across a cluster border, spans of at most C / 2 tiles, a node
/// at each span's middle on either side: a cluster's nodes on its side by
/// border N, W, E, S (each along it) at navb.ns (P[11] slots a cluster),
/// their counts navb.nsc (4 a cluster). Arrays: navb.wall, navb.ns,
/// navb.nsc. P: [0] first, [1] end, [2] per job, [3]/[4] grid, [5] C, [6]
/// clusters wide, [7] clusters, [11] slots a cluster.
#[no_mangle]
pub unsafe extern "C" fn k_nav_nodes(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (wall, ns, nsc) = (k.p::<u8>(0), k.p::<i32>(1), k.p::<i32>(2));
    let (w, h, c_, cw, nc, nm) = (k.i(3), k.i(4), k.i(5), k.i(6), k.i(7), k.i(11));
    let span = c_ >> 1;
    let open = |t: i32| g(wall, t as usize) == 0;
    let (c0, c1) = job(chunk, k.i(2), nc);
    for c in c0 as i32..c1 as i32 {
        let cx = irem(c, cw);
        let cy = idiv(c, cw);
        let (x0, y0) = (cx * c_, cy * c_);
        let x1 = w.min(x0 + c_) - 1;
        let y1 = h.min(y0 + c_) - 1;
        let n0 = c * nm;
        let mut kk = 0i32;
        for side in 0..4 {
            let mut cnt = 0;
            let has = match side { 0 => cy > 0, 1 => cx > 0, 2 => x1 + 1 < w, _ => y1 + 1 < h };
            if has {
                let along = side == 0 || side == 3;
                let (a0, a1) = if along { (x0, x1) } else { (y0, y1) };
                let mut start = -1i32;
                for av in a0..=a1 + 1 {
                    let ok = av <= a1 && match side {
                        0 => open((y0 - 1) * w + av) && open(y0 * w + av),
                        1 => open(av * w + x0 - 1) && open(av * w + x0),
                        2 => open(av * w + x1) && open(av * w + x1 + 1),
                        _ => open(y1 * w + av) && open((y1 + 1) * w + av),
                    };
                    if ok && start < 0 {
                        start = av;
                    }
                    let len = if start < 0 { 0 } else if ok { av - start + 1 } else { av - start };
                    if start >= 0 && (!ok || len == span) {
                        let m = start + (len >> 1);
                        if kk < nm {
                            s(ns, (n0 + kk) as usize, match side { 0 => y0 * w + m, 1 => m * w + x0, 2 => m * w + x1, _ => y1 * w + m });
                        }
                        kk += 1;
                        cnt += 1;
                        start = -1;
                    }
                }
            }
            s(nsc, (c * 4 + side) as usize, cnt);
        }
    }
}

/// SIM_KERNEL_NAV_PARTS (P[2] clusters a job): the walkable tiles connected
/// inside a cluster (4-way), numbered in row-major order of their first
/// tile: navb.partL per tile (0xFFFF a wall), navb.partN per cluster.
/// Arrays: navb.wall, navb.partL, navb.partN. P as NAV_NODES. (The queue in
/// the thread's scratch.)
#[no_mangle]
pub unsafe extern "C" fn k_nav_parts(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (wall, pl, pn) = (k.p::<u8>(0), k.p::<u16>(1), k.p::<i32>(2));
    let (w, h, c_, cw, nc) = (k.i(3), k.i(4), k.i(5), k.i(6), k.i(7));
    let (sc, sw) = scratch(a);
    if sc.is_null() || sw < 4 + (c_ * c_).max(0) as usize {
        return;
    }
    *sc = 0;
    let qq = sc.add(4);
    let wu = w as usize;
    let (c0, c1) = job(chunk, k.i(2), nc);
    for c in c0 as i32..c1 as i32 {
        let cx = irem(c, cw);
        let cy = idiv(c, cw);
        let (x0, y0) = (cx * c_, cy * c_);
        let (x1, y1) = (w.min(x0 + c_), h.min(y0 + c_));
        for y in y0..y1 {
            for x in x0..x1 {
                s(pl, (y * w + x) as usize, 0xFFFF);
            }
        }
        let mut n = 0u16;
        for y in y0..y1 {
            for x in x0..x1 {
                let t0 = (y * w + x) as usize;
                if g(wall, t0) != 0 || g(pl, t0) != 0xFFFF {
                    continue;
                }
                s(pl, t0, n);
                let (mut qh, mut qt) = (0usize, 1usize);
                s(qq, 0, t0 as i32);
                while qh < qt {
                    let t = g(qq, qh) as usize;
                    qh += 1;
                    let ti = t as i32;
                    let tx = irem(ti, w);
                    let ty = idiv(ti, w);
                    let mut take = |u: usize| {
                        if g(wall, u) == 0 && g(pl, u) == 0xFFFF {
                            s(pl, u, n);
                            s(qq, qt, u as i32);
                            qt += 1;
                        }
                    };
                    if tx + 1 < x1 { take(t + 1); }
                    if tx > x0 { take(t - 1); }
                    if ty + 1 < y1 { take(t + wu); }
                    if ty > y0 { take(t - wu); }
                }
                n = n.wrapping_add(1);
            }
        }
        s(pn, c as usize, n as i32);
    }
}

/// SIM_KERNEL_NAV_GRAPH (P[2] nodes a job). Mode P[12] 0: each node's edge
/// count into navb.adjN; 1: its edges from navb.adjS on (navb.adjA the node,
/// navb.adjC the cost) and the job's largest cost into navb.adjMax[chunk].
/// A node's edges: its cluster's other nodes whose local field reaches its
/// tile (that value), then the node across its border (the step cost of its
/// tile; 1 without costs). Arrays: navb.fields, navb.nt, navb.nb, navb.np,
/// ?navb.cost, navb.adjN, ?navb.adjS, ?navb.adjA, ?navb.adjC, ?navb.adjMax.
#[no_mangle]
pub unsafe extern "C" fn k_nav_graph(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (fields, nt, nb, np, cost) = (k.p::<u16>(0), k.p::<i32>(1), k.p::<i32>(2), k.p::<i32>(3), k.p::<u8>(4));
    let (nn, ss, aa, ac, amax) = (k.p::<i32>(5), k.p::<i32>(6), k.p::<i32>(7), k.p::<i32>(8), k.p::<i32>(9));
    let (w, c_, cw) = (k.i(3), k.i(5), k.i(6));
    let cc = (c_ * c_) as usize;
    let fill = k.i(12) == 1;
    if fill && (ss.is_null() || aa.is_null() || ac.is_null() || amax.is_null()) {
        return;
    }
    let first = k.i(0).max(0) as usize;
    let per = k.i(2).max(1) as usize;
    let i0 = first + chunk as usize * per;
    let i1 = (k.i(1).max(0) as usize).min(i0 + per);
    let mut mx = 0i32;
    for i in i0..i1 {
        let t = g(nt, i);
        let tx = irem(t, w);
        let ty = idiv(t, w);
        let cx = idiv(tx, c_);
        let cy = idiv(ty, c_);
        let c = (cy * cw + cx) as usize;
        let (b0, b1) = (g(nb, c) as usize, g(nb, c + 1) as usize);
        let loc = ((ty - cy * c_) * c_ + (tx - cx * c_)) as usize;
        let mut e = if fill { g(ss, i) as usize } else { 0 };
        let mut n = 0i32;
        for j in b0..b1 {
            if j == i {
                continue;
            }
            let v = g(fields, j * cc + loc);
            if v == 0xFFFF {
                continue;
            }
            if fill {
                s(aa, e, j as i32);
                s(ac, e, v as i32);
                e += 1;
                mx = mx.max(v as i32);
            } else {
                n += 1;
            }
        }
        let p = g(np, i);
        if p >= 0 {
            if fill {
                let v = if cost.is_null() { 1 } else { g(cost, g(nt, p as usize) as usize) as i32 };
                s(aa, e, p);
                s(ac, e, v);
                mx = mx.max(v);
            } else {
                n += 1;
            }
        }
        if !fill {
            s(nn, i, n);
        }
    }
    if fill {
        s(amax, chunk as usize, mx);
    }
}

/// SIM_KERNEL_NAV_SUBST (one request: chunk): component K's tile nearest tile
/// `to` (profile p's build), the lowest tile of those as near; -1 none.
/// Its parts by their cluster's distance to `to`: the nearest first, then
/// every other that may hold a nearer tile. Arrays: nav.sreq [p, to, K],
/// nav.sout, ?nav.<p>.meta, partL, partB, pclu, cstart, cparts (meta[11]:
/// components).
#[no_mangle]
pub unsafe extern "C" fn k_nav_subst(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (req, out, meta, pl, pb, pclu, cst, cpt) = (k.p::<i32>(0), k.p::<i32>(1), k.p::<i32>(2), k.p::<u16>(3), k.p::<i32>(4), k.p::<i32>(5), k.p::<i32>(6), k.p::<i32>(7));
    let i = chunk as usize;
    s(out, i, -1);
    if meta.is_null() || pl.is_null() || cst.is_null() {
        return;
    }
    let (to, kc) = (g(req, i * 3 + 1), g(req, i * 3 + 2));
    let (c_, cw, w, h, ncomp) = (g(meta, 0), g(meta, 1), g(meta, 4), g(meta, 5), g(meta, 11));
    if !(kc >= 0 && kc < ncomp) || w <= 0 {
        return;
    }
    let tx = irem(to, w);
    let ty = idiv(to, w);
    let a0 = g(cst, kc as usize) as usize;
    let n = (g(cst, kc as usize + 1) as usize).saturating_sub(a0);
    if n == 0 {
        return;
    }
    // (The squared distance from `to` to a part's cluster box.)
    let lb = |j: usize| -> i64 {
        let c = g(pclu, g(cpt, a0 + j) as usize);
        let cx = irem(c, cw);
        let cy = idiv(c, cw);
        let (x0, y0) = (cx * c_, cy * c_);
        let x1 = w.min(x0 + c_) - 1;
        let y1 = h.min(y0 + c_) - 1;
        let dx = (if tx < x0 { x0 - tx } else if tx > x1 { tx - x1 } else { 0 }) as i64;
        let dy = (if ty < y0 { y0 - ty } else if ty > y1 { ty - y1 } else { 0 }) as i64;
        dx * dx + dy * dy
    };
    let mut best = -1i32;
    let mut bd = i64::MAX;
    let scan = |j: usize, best: &mut i32, bd: &mut i64| {
        let q = g(cpt, a0 + j);
        let c = g(pclu, q as usize);
        let l = (q - g(pb, c as usize)) as u16;
        let cx = irem(c, cw);
        let cy = idiv(c, cw);
        let (x0, y0) = (cx * c_, cy * c_);
        let (x1, y1) = (w.min(x0 + c_), h.min(y0 + c_));
        for y in y0..y1 {
            let ddy = (y - ty) as i64;
            let mut t = y * w + x0;
            for x in x0..x1 {
                if g(pl, t as usize) == l {
                    let ddx = (x - tx) as i64;
                    let dd = ddx * ddx + ddy * ddy;
                    if dd < *bd || (dd == *bd && t < *best) {
                        *bd = dd;
                        *best = t;
                    }
                }
                t += 1;
            }
        }
    };
    // The nearest part first (a bound for the rest), then the others that
    // may be nearer.
    let mut j0 = 0usize;
    let mut l0 = i64::MAX;
    for j in 0..n {
        let v = lb(j);
        if v < l0 {
            l0 = v;
            j0 = j;
        }
    }
    scan(j0, &mut best, &mut bd);
    for j in 0..n {
        if j != j0 && lb(j) <= bd {
            scan(j, &mut best, &mut bd);
        }
    }
    s(out, i, best);
}

// =====================================================================
// A PLAYER'S VISIBILITY GRID (renderer.js computeVisibilityGridForPlayer)
// =====================================================================

/// The words k_visibility works in for a W x H grid of `na` areas.
#[inline(always)]
fn vis_work_words(n: usize, h: usize, na: usize) -> usize {
    (n + 3) / 4 + 2 * h + 5 * na + 8
}

/// SIM_KERNEL_VISIBILITY (one job per (player, grid) of vis.jobs): the
/// player's light from its sources (vis.src (x, y, range) from
/// vis.srcOff[2 * player], that many): each source lights its own tile
/// (range * P[3] tiles), across the borders of the areas under its +-0.3
/// tile window; areas within its range in area steps of those are lit
/// whole (an area-less source: a circle of tiles); then values fall by one
/// per tile away from where they are set, within the lit tiles. Arrays: the
/// grid vis.g.<player>.<k> (Float32), vis.src, vis.srcOff, vis.jobs,
/// vis.areaGrid, vis.nbOff, vis.nb, vis.cellOff, vis.cells, vis.areaExists,
/// ?vis.wk (P[5] words a job; else the thread's scratch).
/// P: [0]/[1] grid, [2] TILE, [3] tiles per area step, [4] areas, [5] work
/// words per job (0: the scratch).
#[no_mangle]
pub unsafe extern "C" fn k_visibility(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (out, src, soff, jobs, ag) = (k.p::<f32>(0), k.p::<f32>(1), k.p::<i32>(2), k.p::<i32>(3), k.p::<i32>(4));
    let (nbo, nb, co, cells, ex, wkb) = (k.p::<i32>(5), k.p::<i32>(6), k.p::<i32>(7), k.p::<i32>(8), k.p::<u8>(9), k.p::<i32>(10));
    let (w, h) = (k.i(0).max(0), k.i(1).max(0));
    let itile = (1.0 / k.f(2)) as f32;
    let aute = k.f(3) as f32;
    let na = k.i(4).max(0) as usize;
    let need = k.i(5).max(0) as usize;
    let (wu, hu) = (w as usize, h as usize);
    let n = wu * hu;
    let pid = g(jobs, chunk as usize * 2) as usize;
    let so = g(soff, pid * 2).max(0) as usize;
    let sn = g(soff, pid * 2 + 1).max(0) as usize;
    core::ptr::write_bytes(out, 0, n);
    if sn == 0 {
        return;
    }
    let (wk, ww) = if !wkb.is_null() && need > 0 {
        (wkb.add(chunk as usize * need), need)
    } else {
        let (sc, sw) = scratch(a);
        if sc.is_null() || sw < 4 {
            return;
        }
        *sc = 0;
        (sc.add(4), sw - 4)
    };
    if vis_work_words(n, hu, na) > ww {
        return;
    }
    let inc = wk as *mut u8;
    let span0 = wk.add((n + 3) / 4);
    let span1 = span0.add(hu);
    let amax = span1.add(hu) as *mut f32;
    let touched = amax.add(na) as *mut i32;
    let rem = touched.add(na);
    let srt = rem.add(na);
    let queue = srt.add(na);
    core::ptr::write_bytes(inc, 0, n);
    for y in 0..hu {
        s(span0, y, w);
        s(span1, y, -1);
    }
    for i in 0..na {
        s(amax, i, -1.0);
        s(rem, i, -1);
    }
    let area_at = |gx: i32, gy: i32| -> i32 {
        if gx < 0 || gy < 0 || gx >= w || gy >= h {
            return -1;
        }
        let ar = g(ag, (gy * w + gx) as usize);
        if ar >= 0 && (ar as usize) < na { ar } else { -1 }
    };
    let (mut nt, mut y0s, mut y1s) = (0usize, h, -1i32);
    for i in 0..sn {
        let o = (so + i) * 3;
        let (x, y, rg) = (g(src, o), g(src, o + 1), g(src, o + 2));
        // (No light: no range, or no place.)
        if !(rg > 0.0) || x - x != 0.0 || y - y != 0.0 {
            continue;
        }
        let rt = rg * aute;
        let fx = x * itile;
        let fy = y * itile;
        let (sx, sy) = (floorf(fx) as i32, floorf(fy) as i32);
        let area_id = area_at(sx, sy);
        // Areas under the source's +-0.3 tile window, and the light stamped
        // across area borders.
        for gy in floorf(fy - 0.3) as i32..=floorf(fy + 0.3) as i32 {
            for gx in floorf(fx - 0.3) as i32..=floorf(fx + 0.3) as i32 {
                let ar = area_at(gx, gy);
                if ar < 0 {
                    continue;
                }
                let au = ar as usize;
                if g(amax, au) < 0.0 {
                    s(touched, nt, ar);
                    nt += 1;
                    s(amax, au, 0.0);
                }
                if rg > g(amax, au) {
                    s(amax, au, rg);
                }
                if ar != area_id {
                    let t = (gy * w + gx) as usize;
                    if rt > g(out, t) {
                        s(out, t, rt);
                    }
                }
            }
        }
        // (The rows a stamp of it can light: within its reach.)
        let reach = ceilf(rt) as i32 + 1;
        let (x0, x1) = ((sx - reach).max(0), (sx + reach).min(w - 1));
        let (y0, y1) = ((sy - reach).max(0), (sy + reach).min(h - 1));
        if x0 <= x1 && y0 <= y1 {
            y0s = y0s.min(y0);
            y1s = y1s.max(y1);
            for yy in y0 as usize..=y1 as usize {
                if x0 < g(span0, yy) { s(span0, yy, x0); }
                if x1 > g(span1, yy) { s(span1, yy, x1); }
            }
        }
        // Its own tile.
        if sx >= 0 && sx < w && sy >= 0 && sy < h {
            let t = (sy * w + sx) as usize;
            if rt > g(out, t) {
                s(out, t, rt);
            }
            // Outside every area: a circle of tiles around it.
            let r = ceilf(rt) as i32;
            if area_id < 0 && r > 0 {
                let r2 = r * r;
                for yy in (sy - r).max(0)..=(sy + r).min(h - 1) {
                    let dy = yy - sy;
                    for xx in (sx - r).max(0)..=(sx + r).min(w - 1) {
                        let dx = xx - sx;
                        if dx * dx + dy * dy <= r2 {
                            s(inc, (yy * w + xx) as usize, 1);
                        }
                    }
                }
            }
        }
    }
    // Areas within each source area's range (steps over neighbours), level by
    // level from the most range left: an area is reached first at its most.
    let mut max_r = -1i32;
    for i in 0..nt {
        let au = g(touched, i) as usize;
        let r = floorf(g(amax, au).max(0.0)) as i32;
        s(srt, i, if g(ex, au) != 0 { r } else { -1 });
        if g(ex, au) != 0 && r > max_r {
            max_r = r;
        }
    }
    let (mut qt, mut ps, mut pe) = (0usize, 0usize, 0usize);
    let mut d = max_r;
    while d >= 0 {
        let ls = qt;
        for i in 0..nt {
            if g(srt, i) == d {
                let au = g(touched, i) as usize;
                if g(rem, au) == -1 {
                    s(rem, au, d);
                    s(queue, qt, au as i32);
                    qt += 1;
                }
            }
        }
        for j in ps..pe {
            let au = g(queue, j) as usize;
            for e in g(nbo, au)..g(nbo, au + 1) {
                let nn = g(nb, e as usize);
                if nn >= 0 && (nn as usize) < na && g(rem, nn as usize) == -1 {
                    s(rem, nn as usize, d);
                    s(queue, qt, nn);
                    qt += 1;
                }
            }
        }
        ps = ls;
        pe = qt;
        d -= 1;
    }
    for j in 0..qt {
        let au = g(queue, j) as usize;
        for e in g(co, au)..g(co, au + 1) {
            s(inc, g(cells, e as usize) as usize, 1);
        }
    }
    // Values fall by one per tile away from where they are set, within the
    // lit tiles (a sweep down and one up).
    let last_x = w - 1;
    let lit = |t: usize| g(inc, t) != 0;
    let mut y = y0s;
    while y <= y1s {
        let yu = y as usize;
        let (x0, x1) = (g(span0, yu), g(span1, yu));
        if x1 >= 0 {
            let row = yu * wu;
            for x in x0..=x1 {
                let t = row + x as usize;
                if !lit(t) {
                    s(out, t, 0.0);
                    continue;
                }
                let mut v = g(out, t);
                if x > 0 && lit(t - 1) { v = v.max(g(out, t - 1) - 1.0); }
                if y > 0 {
                    let p = t - wu;
                    if lit(p) { v = v.max(g(out, p) - 1.0); }
                    if x > 0 && lit(p - 1) { v = v.max(g(out, p - 1) - 1.0); }
                    if x < last_x && lit(p + 1) { v = v.max(g(out, p + 1) - 1.0); }
                }
                s(out, t, v);
            }
        }
        y += 1;
    }
    let mut y = y1s;
    while y >= y0s && y >= 0 {
        let yu = y as usize;
        let (x0, x1) = (g(span0, yu), g(span1, yu));
        if x1 >= 0 {
            let row = yu * wu;
            let mut x = x1;
            while x >= x0 {
                let t = row + x as usize;
                if !lit(t) {
                    s(out, t, 0.0);
                    x -= 1;
                    continue;
                }
                let mut v = g(out, t);
                if x < last_x && lit(t + 1) { v = v.max(g(out, t + 1) - 1.0); }
                if y < h - 1 {
                    let nx = t + wu;
                    if lit(nx) { v = v.max(g(out, nx) - 1.0); }
                    if x < last_x && lit(nx + 1) { v = v.max(g(out, nx + 1) - 1.0); }
                    if x > 0 && lit(nx - 1) { v = v.max(g(out, nx - 1) - 1.0); }
                }
                s(out, t, v);
                x -= 1;
            }
        }
        y -= 1;
    }
}

#[inline(always)]
fn ceilf(v: f32) -> f32 {
    f32x4_extract_lane::<0>(f32x4_ceil(f32x4_splat(v)))
}

/// A unit's new effective level from its stat row (SIM_KERNEL_EFF_UNITS,
/// things_utils.js _effRowAttach): the row of (owner, type, base, level) at
/// the unit's stat tables' version, else false (the JavaScript applies its
/// tables). The movement columns as simMoveStatsChanged writes them, with
/// its keeps and disarms; energy floored into [1, max]. *vis: its vision
/// changed (renderer.js visCoverOnUnitSpatialChanged).
#[inline(always)]
unsafe fn eff_row_apply(k: &K, q: usize, o: i32, ty: i32, bl: i32, el: i32, ver: i32, vis: &mut bool) -> bool {
    // (The row: the stat table's entry of (owner, type, effective level),
    // things_utils.js unitStatTables / k_stat_fill.)
    let row_ver = k.p::<i32>(24);
    if row_ver.is_null() {
        return false;
    }
    let (np, nt, l1) = (k.i(9), k.i(8), k.i(10) + 1);
    if !(o >= 0 && o < np && ty >= 0 && ty < nt && bl >= 1 && bl < l1 && el >= 1 && el < l1) {
        return false;
    }
    let r = (o * nt + ty) * l1 + el;
    if r < 0 || r >= k.i(18) || g(row_ver, r as usize) != ver {
        return false;
    }
    let ru = r as usize;
    let (r_spd, r_cost, r_rd, r_ra, r_rk, r_lzw) = (k.p::<f32>(25), k.p::<f32>(26), k.p::<i32>(27), k.p::<i32>(28), k.p::<u8>(29), k.p::<u8>(30));
    let (r_cb, r_cd, r_dmg, _r_vis, r_chs) = (k.p::<f32>(31), k.p::<f32>(32), k.p::<f32>(33), k.p::<f32>(34), k.p::<f32>(35));
    let (srow, on, fl, reach, chs, spd) = (k.p::<i16>(22), k.p::<u8>(36), k.p::<u8>(37), k.p::<u8>(38), k.p::<f32>(39), k.p::<f32>(40));
    let (cost, rdc, rac, shoot, rkc, lz) = (k.p::<f32>(41), k.p::<u8>(42), k.p::<u8>(43), k.p::<u8>(44), k.p::<u8>(45), k.p::<u8>(46));
    let (cb, acd, admg, area, en, maxe, abok) = (k.p::<f32>(47), k.p::<f32>(48), k.p::<f32>(49), k.p::<i32>(50), k.p::<f32>(51), k.p::<f32>(52), k.p::<u8>(53));
    let boxsteps = k.i(19);
    // (A moving drive-by shooter whose new reach's box is not made: the
    // JavaScript applies its tables, making the box, as on every peer.)
    {
        let f = g(fl, q);
        let rdv = g(r_rd, ru);
        if g(on, q) == 1 && (f & 16) == 0 && (f & 1) != 0 && g(r_spd, ru) >= 0.0 && rdv >= 0 && rdv < boxsteps && rdv != g(reach, q) as i32 {
            let a = g(area, q);
            if !(a >= 0) || abok.is_null() || g(abok, (a * boxsteps + rdv) as usize) == 0 {
                return false;
            }
        }
    }
    let old = g(srow, q);
    // (The cover is synced for every new level, as the JavaScript does: here
    // from the columns when the row knows its steps (eff.rVsA >= -1) and the
    // cover is kept (P[20] its generation), as _visCoverSyncUnit; else by
    // the JavaScript (*vis).)
    let rvsa = k.p::<i8>(54);
    let gen = k.i(20);
    if gen < 0 {
        *vis = false;
    } else if !rvsa.is_null() && g(rvsa, ru) >= -1 {
        let st = g(rvsa, ru) as i32;
        let (watched, wteam, sepk) = (k.p::<u16>(55), k.p::<i8>(56), k.p::<u32>(57));
        let (vgen, vr, va, vp1, vp2) = (k.p::<i32>(58), k.p::<i8>(59), k.p::<i8>(60), k.p::<i8>(61), k.p::<i8>(62));
        let cp = k.i(21);
        let active = g(k.p::<u8>(1), q) == 0 && g(sepk, q) != k.f(22) as u32;
        let (mut steps, mut p1, mut p2) = (-1i32, -1i32, -1i32);
        if active && st >= 0 {
            let ow = o;
            p1 = if ow >= 0 && ow < cp { ow } else { -1 };
            if g(watched, g(k.p::<i32>(68), q) as usize) > 0 {
                let w = g(wteam, q) as i32;
                if w >= 0 && w < cp && w != p1 { p2 = w; }
            }
            steps = if p1 < 0 && p2 < 0 { -1 } else { st };
        }
        s(vgen, q, gen);
        s(vr, q, steps as i8);
        s(vp1, q, p1 as i8);
        s(vp2, q, p2 as i8);
        s(va, q, if active { 1 } else { 0 });
        *vis = false;
    } else {
        *vis = true;
    }
    let _ = old;
    s(srow, q, r as i16);
    // (simMoveStatsChanged)
    let rsp = g(r_spd, ru);
    let rdv = g(r_rd, ru);
    let rav = g(r_ra, ru);
    let dmg = g(r_dmg, ru);
    let nrd = if rdv >= 0 && rdv < boxsteps { rdv as u8 } else { 255 };
    let nra = if rav >= 0 && rav < 255 { rav as u8 } else { 255 };
    let nsh = if dmg > 0.0 { 1u8 } else { 0 };
    let same = old>=0 && g(r_spd,old as usize).to_bits()==rsp.to_bits()
        && g(r_cost,old as usize).to_bits()==g(r_cost,ru).to_bits()
        && g(rdc,q)==nrd && g(rac,q)==nra && g(shoot,q)==nsh
        && g(rkc,q)==g(r_rk,ru) && g(r_cb,old as usize)==g(r_cb,ru);
    s(rdc, q, nrd);
    s(rac, q, nra);
    s(shoot, q, nsh);
    s(rkc, q, g(r_rk, ru));
    s(lz, q, (g(lz, q) & 3) | (g(r_lzw, ru) << 2));
    if !same {
        let o_on = g(on, q);
        let f = g(fl, q);
        if o_on == 3 || o_on == 5 {
            if dmg > 0.0 && g(r_rk, ru) == g(reach, q) {

            } else {
                s(on, q, 0);
            }
        } else if o_on == 2 && (f & 19) == 0 {
        } else if o_on == 2 && (f & 19) == 16 {
            // (An attack-mover's park: its new aggro reach.)
            if nra != 255 { s(reach, q, nra); } else { s(on, q, 0); }
        } else if o_on >= 2 {
            s(on, q, 0);
        } else if o_on == 1 {
            let ok = rsp >= 0.0;
            let rch = if ok && (f & 16) != 0 { rav } else if ok && (f & 1) != 0 { rdv } else { 0 };
            if !ok || ((f & 16) == 0 && ((f & 1) != 0) != (dmg > 0.0)) || !(rch >= 0 && rch < if (f & 16) != 0 { 256 } else { boxsteps }) {
                s(on, q, 0);
            } else {
                s(reach, q, rch as u8);
            }
        }
    }
    // (applyUnitEffectiveScaling: energy floored into [1, max].)
    let mx = g(maxe, q);
    let e = g(en, q);
    s(en, q, if e - e != 0.0 { mx.max(1.0) } else { floorf(e).min(mx).max(1.0) });
    true
}

// =====================================================================
// STATE HASH (utils_snapshot.js snapTickHash)
// =====================================================================

/// The hash's word mix: field c's term for word w, (c's key ^ w) * M (the
/// unit setters' digest, sim_unit_state.js _simHTerm, mixes the same way).
const SNAP_M: i32 = 16777619u32.wrapping_mul(2654435761u32) as i32;
const SNAP_M2: i32 = 0x2c1b3c6d;
#[inline(always)]
fn snap_key(c: i32) -> i32 {
    (c + 1).wrapping_mul(0x9e3779b9u32 as i32) ^ 0x5bd1e995
}
#[inline(always)]
fn snap_order_mix(i: i32, id: i32) -> i32 {
    let mut h = i.wrapping_add(1).wrapping_mul(2654435761u32 as i32) ^ id.wrapping_add(0x3c6ef372).wrapping_mul(2246822519u32 as i32);
    h = (h ^ ((h as u32) >> 15) as i32).wrapping_mul(3266489917u32 as i32);
    h ^ ((h as u32) >> 13) as i32
}

/// SIM_KERNEL_SNAP_REGION: one slice of the units list, its positions
/// P[3]..P[4] (a block: units listed together mostly hold slots together,
/// so their columns are read in runs), the job's run of P[1] of them, four
/// units a lane (consecutive slots: one vector load per column). Per
/// position with a slot, the list's order sum (snap.ord[job]); per live
/// unit not dead, the hash of every hashed field from its columns (the
/// object fields through their digest, unit.hObj: sim_unit_state.js), seeded
/// by its id, and its region (floor(y / P[2]) * 1024 + floor(x / P[2])):
/// listed per job from job * P[1] as (snap.pr region, snap.ph hash); a
/// region outside 0..P[9] as (snap.nl slot, snap.nlh hash); positions
/// without a slot in snap.nu. Counts in snap.cc[4 * job ..]: pairs, 0,
/// outside, without a slot.
/// Arrays: unit.live, unit.dead, unit.x, unit.y, unit.id, ix.slots,
/// unit.owner, unit.vx, unit.vy, unit.energy, unit.commandState,
/// unit.attackTimer, unit.attackFlash, unit.stTh, unit.stPo, unit.stBu,
/// unit.stFr, unit.stWe, unit.stSa, unit.stWa (by unit.stIx, P 44),
/// unit.workerTransferCooldown, unit.stackCount, unit.unitLevel,
/// unit.effectiveStacks, unit.effectiveLevel, unit.pathIndex, unit.hObj,
/// snap.pr, snap.ph, snap.nl, snap.nlh, snap.nu, snap.cc, snap.ord, ...,
/// unit.wkS, unit.wkT, unit.wkR, unit.wkN, wk.ttTerm (45..49), unit.wkIx,
/// unit.wmCarry (50, 51).
/// P: [0] units, [1] per job, [2] region size in pixels, [3] first
/// position, [4] end, [9] regions.
#[no_mangle]
pub unsafe extern "C" fn k_snap_units(a: u32, chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (live, dead, xs, ys, uid, sl) = (k.p::<u8>(0), k.p::<u8>(1), k.p::<i32>(2), k.p::<i32>(3), k.p::<i32>(4), k.p::<i32>(5));
    let (own, vx, vy, en, cmd, at, af) = (k.p::<i8>(6), k.p::<f32>(7), k.p::<f32>(8), k.p::<f32>(9), k.p::<u8>(10), k.p::<f32>(11), k.p::<u8>(12));
    let (tp, po, bu, fr, we, sa, wa, wt) = (k.p::<u16>(13), k.p::<u16>(14), k.p::<u16>(15), k.p::<u16>(16), k.p::<u16>(17), k.p::<u16>(18), k.p::<u16>(19), k.p::<u16>(20));
    let (sc, ul, es, el, pi, ho) = (k.p::<f32>(21), k.p::<i8>(22), k.p::<f32>(23), k.p::<i8>(24), k.p::<i32>(25), k.p::<i32>(26));
    let (pr, ph, nl, nlh, nu, cc, ords) = (k.p::<i32>(27), k.p::<i32>(28), k.p::<i32>(29), k.p::<i32>(30), k.p::<i32>(31), k.p::<i32>(32), k.p::<i32>(33));
    let wtm = k.p::<i8>(34);
    // (The order columns: its target unit's id, forced, the attack-move tile, its target structure's tile.)
    let (otu, ofa, oax, oay, otb) = (k.p::<i32>(35), k.p::<u8>(36), k.p::<i16>(37), k.p::<i16>(38), k.p::<i32>(39));
    let (ork, otx, oty) = (k.p::<u8>(40), k.p::<f32>(41), k.p::<f32>(42));
    // (Its target unit's slot: the id counts while the target is there and not dead; a dead target's slot is freed at a time of each peer's own.)
    let otus = k.p::<i32>(43);
    // (Its status record: the timers by record, record 0 the zeros.)
    let stx = k.p::<i32>(44);
    // (A worker's task: sim_unit_state.js SIM_UNIT_WK_FIELDS; the target
    // type by its term, wk.ttTerm, its code being each peer's own.)
    let (wks, wkt, wkr, wkn, ttt) = (k.p::<u32>(45), k.p::<i32>(46), k.p::<i32>(47), k.p::<i32>(48), k.p::<i32>(49));
    // (What a worker carries: its record's wmCarry, by unit.wkIx; NaN none.)
    let (wix, wcar) = (k.p::<i32>(50), k.p::<f32>(51));
    let n = k.i(0).max(0) as usize;
    let per = k.i(1).max(0) as usize;
    let its = (1.0 / (k.f(2) * 8.0)) as f32;
    let p0 = k.i(3).max(0) as usize;
    let p1 = (k.i(4).max(0) as usize).min(n);
    let rmax = k.i(9);
    let base = chunk.max(0) as usize * per;
    let (mut n0, mut n2, mut n3) = (0usize, 0usize, 0usize);
    let mut ord: i32 = 0;
    let mm = i32x4_splat(SNAP_M);
    let qnan = i32x4_splat(0x7fc00000);
    let mut ii = p0 + base;
    let i1 = (p0 + base + per).min(p1);
    while ii < i1 {
        // (Up to four positions: their slots, the order sum, which hash.)
        let (mut q0, mut q1, mut q2, mut q3) = (0usize, 0usize, 0usize, 0usize);
        let mut okm = 0u32;
        let mut q = 0usize;
        while q < 4 && ii < i1 {
            let at_i = ii;
            ii += 1;
            let si = g(sl, at_i);
            if si < 0 {
                s(nu, base + n3, at_i as i32);
                n3 += 1;
                continue;
            }
            let su = si as usize;
            ord = ord.wrapping_add(snap_order_mix(at_i as i32, g(uid, su)));
            if g(live, su) == 0 || g(dead, su) != 0 {
                continue;
            }
            match q {
                0 => q0 = su,
                1 => q1 = su,
                2 => q2 = su,
                _ => q3 = su,
            }
            okm |= 1 << q;
            q += 1;
        }
        if okm == 0 {
            continue;
        }
        // Four consecutive slots: vector loads; else gathered (lanes past
        // the units read slot 0, not listed).
        let run = okm == 15 && q1 == q0 + 1 && q2 == q0 + 2 && q3 == q0 + 3;
        macro_rules! g32 {
            ($p:expr) => {
                if run {
                    v128_load($p.add(q0) as *const v128)
                } else {
                    i32x4(g($p as *const i32, q0), g($p as *const i32, q1), g($p as *const i32, q2), g($p as *const i32, q3))
                }
            };
        }
        macro_rules! gu8 {
            ($p:expr) => {
                if run {
                    u32x4_extend_low_u16x8(u16x8_extend_low_u8x16(v128_load32_zero($p.add(q0) as *const u32)))
                } else {
                    i32x4(g($p, q0) as i32, g($p, q1) as i32, g($p, q2) as i32, g($p, q3) as i32)
                }
            };
        }
        macro_rules! gu16 {
            ($p:expr) => {
                if run {
                    u32x4_load_extend_u16x4($p.add(q0) as *const u16)
                } else {
                    i32x4(g($p, q0) as i32, g($p, q1) as i32, g($p, q2) as i32, g($p, q3) as i32)
                }
            };
        }
        macro_rules! gi16 {
            ($p:expr) => {
                if run {
                    i32x4_load_extend_i16x4($p.add(q0) as *const i16)
                } else {
                    i32x4(g($p, q0) as i32, g($p, q1) as i32, g($p, q2) as i32, g($p, q3) as i32)
                }
            };
        }
        macro_rules! gi8 {
            ($p:expr) => {
                if run {
                    i32x4_extend_low_i16x8(i16x8_extend_low_i8x16(v128_load32_zero($p.add(q0) as *const u32)))
                } else {
                    i32x4(g($p, q0) as i32, g($p, q1) as i32, g($p, q2) as i32, g($p, q3) as i32)
                }
            };
        }
        macro_rules! gf {
            ($p:expr) => {{
                let v = g32!($p);
                // (NaN as one word: its bits may differ.)
                v128_bitselect(qnan, v, f32x4_ne(v, v))
            }};
        }
        let mut h = g32!(ho);
        // (A field's term mixed before the sum: summed as (key ^ v) * M, a
        // bit flipped in two fields at once cancelled out when the keys
        // differ there; effective stacks 4 -> 6 with level 2 -> 3 did.)
        let mm2 = i32x4_splat(SNAP_M2);
        macro_rules! mix {
            ($c:expr, $v:expr) => {
                let t = i32x4_mul(v128_xor(i32x4_splat(snap_key($c)), $v), mm);
                h = i32x4_add(h, i32x4_mul(v128_xor(t, u32x4_shr(t, 15)), mm2));
            };
        }
        mix!(0, gi8!(own));
        mix!(1, g32!(xs));
        mix!(2, g32!(ys));
        mix!(3, gf!(vx));
        mix!(4, gf!(vy));
        mix!(5, gf!(en));
        mix!(6, gu8!(cmd));
        mix!(7, gf!(at));
        mix!(8, gu8!(af));
        // (The status timers through the lanes' records: zeros for four
        // without one, the most.)
        let rv = g32!(stx);
        let anyst = v128_any_true(rv);
        let (r0, r1, r2, r3) = if anyst {
            (i32x4_extract_lane::<0>(rv) as usize, i32x4_extract_lane::<1>(rv) as usize, i32x4_extract_lane::<2>(rv) as usize, i32x4_extract_lane::<3>(rv) as usize)
        } else {
            (0, 0, 0, 0)
        };
        macro_rules! gst {
            ($p:expr) => {
                if anyst { i32x4(g($p, r0) as i32, g($p, r1) as i32, g($p, r2) as i32, g($p, r3) as i32) } else { i32x4_splat(0) }
            };
        }
        mix!(9, gst!(tp));
        mix!(10, gst!(po));
        mix!(11, gst!(bu));
        mix!(12, gst!(fr));
        mix!(13, gst!(we));
        mix!(14, gst!(sa));
        mix!(15, gst!(wa));
        mix!(16, gu16!(wt));
        mix!(17, gf!(sc));
        mix!(18, gi8!(ul));
        mix!(19, gf!(es));
        mix!(20, gi8!(el));
        mix!(21, g32!(pi));
        mix!(22, gi8!(wtm));
        let tu_eff = {
            let lane = |q: usize| -> i32 {
                let t = g(otus, q);
                if t < 0 {
                    return 0;
                }
                let t = t as usize;
                let want = g(otu, q);
                if g(live, t) != 0 && g(dead, t) == 0 && g(uid, t) == want { want } else { 0 }
            };
            i32x4(lane(q0), lane(q1), lane(q2), lane(q3))
        };
        mix!(23, tu_eff);
        mix!(24, gu8!(ofa));
        mix!(25, gi16!(oax));
        mix!(26, gi16!(oay));
        mix!(27, g32!(otb));
        mix!(28, gu8!(ork));
        mix!(29, gf!(otx));
        mix!(30, gf!(oty));
        let ws = g32!(wks);
        mix!(31, v128_and(ws, i32x4_splat(!(31 << 5))));
        let tc = u32x4_shr(v128_and(ws, i32x4_splat(31 << 5)), 5);
        mix!(32, i32x4(g(ttt, i32x4_extract_lane::<0>(tc) as usize), g(ttt, i32x4_extract_lane::<1>(tc) as usize), g(ttt, i32x4_extract_lane::<2>(tc) as usize), g(ttt, i32x4_extract_lane::<3>(tc) as usize)));
        mix!(33, g32!(wkt));
        mix!(34, g32!(wkr));
        mix!(35, g32!(wkn));
        let carry = |q: usize| -> i32 { let w = g(wix, q); if w <= 0 { return 0; } let c = g(wcar, w as usize) as f64; if c == c { (c * 1024.0) as i64 as i32 } else { 0x7fc00000 } };
        mix!(36, i32x4(carry(q0), carry(q1), carry(q2), carry(q3)));
        // (Seeded by id, then finished; the regions from the positions.)
        let ids = g32!(uid);
        let mut hh = i32x4_add(v128_xor(i32x4_mul(ids, i32x4_splat(7919)), i32x4_splat(0x11)), h);
        hh = i32x4_mul(v128_xor(hh, u32x4_shr(hh, 15)), i32x4_splat(2246822519u32 as i32));
        let vits = f32x4_splat(its);
        let fy = f32x4_floor(f32x4_mul(f32x4_convert_i32x4(g32!(ys)), vits));
        let fx = f32x4_floor(f32x4_mul(f32x4_convert_i32x4(g32!(xs)), vits));
        let rr = f32x4_add(f32x4_mul(fy, f32x4_splat(1024.0)), fx);
        let inr = v128_and(
            v128_and(f32x4_ge(rr, f32x4_splat(0.0)), f32x4_lt(rr, f32x4_splat(rmax as f32))),
            v128_and(f32x4_ge(fx, f32x4_splat(0.0)), f32x4_lt(fx, f32x4_splat(1024.0))),
        );
        let ri = i32x4_trunc_sat_f32x4(rr);
        let mut l = 0u32;
        while l < 4 {
            if okm & (1 << l) != 0 {
                let (su, v, r, ok) = match l {
                    0 => (q0, i32x4_extract_lane::<0>(hh), i32x4_extract_lane::<0>(ri), i32x4_extract_lane::<0>(inr)),
                    1 => (q1, i32x4_extract_lane::<1>(hh), i32x4_extract_lane::<1>(ri), i32x4_extract_lane::<1>(inr)),
                    2 => (q2, i32x4_extract_lane::<2>(hh), i32x4_extract_lane::<2>(ri), i32x4_extract_lane::<2>(inr)),
                    _ => (q3, i32x4_extract_lane::<3>(hh), i32x4_extract_lane::<3>(ri), i32x4_extract_lane::<3>(inr)),
                };
                if ok != 0 {
                    s(pr, base + n0, r);
                    s(ph, base + n0, v);
                    n0 += 1;
                } else {
                    s(nl, base + n2, su as i32);
                    s(nlh, base + n2, v);
                    n2 += 1;
                }
            }
            l += 1;
        }
    }
    s(ords, chunk.max(0) as usize, ord);
    let cb = chunk.max(0) as usize * 4;
    s(cc, cb, n0 as i32);
    s(cc, cb + 1, 0);
    s(cc, cb + 2, n2 as i32);
    s(cc, cb + 3, n3 as i32);
}

/// SIM_KERNEL_SNAP_MERGE (one job): the units kernel's jobs' (region, hash)
/// lists summed into the tick's region sums (snap.racc, first touch by
/// snap.rstamp = P[2], listed in snap.rlist after the P[3] regions already
/// there: the structures' and others', utils_snapshot.js _snapRegionAdd),
/// then every listed region as a pair (code P[5] + region, its sum) into
/// snap.pout; snap.pres: [0] regions listed, [1] their part of the hash's
/// sum (as snapTickHash's push).
/// Arrays: snap.pr, snap.ph, snap.cc, snap.racc, snap.rstamp, snap.rlist,
/// snap.pout, snap.pres. P: [0] jobs, [1] per job, [2] stamp, [3] listed,
/// [4] regions, [5] code base.
#[no_mangle]
pub unsafe extern "C" fn k_snap_merge(a: u32, _chunk: i32) {
    let a = waddr(a) as *const i32;
    let k = K::new(a);
    let (pr, ph, cc, acc, st, list, out, res) = (k.p::<i32>(0), k.p::<i32>(1), k.p::<i32>(2), k.p::<i32>(3), k.p::<i32>(4), k.p::<i32>(5), k.p::<i32>(6), k.p::<i32>(7));
    let (jobs, per, now) = (k.i(0).max(0) as usize, k.i(1).max(0) as usize, k.i(2));
    let mut n = k.i(3).max(0) as usize;
    let rmax = k.i(4);
    let code = k.i(5);
    for jb in 0..jobs {
        let b = jb * per;
        let c = g(cc, jb * 4).max(0) as usize;
        for i in b..b + c {
            let r = g(pr, i);
            if r < 0 || r >= rmax {
                continue;
            }
            let ru = r as usize;
            let h = g(ph, i);
            if g(st, ru) != now {
                s(st, ru, now);
                s(acc, ru, h);
                s(list, n, r);
                n += 1;
            } else {
                s(acc, ru, g(acc, ru).wrapping_add(h));
            }
        }
    }
    let mut sum: i32 = 0;
    for i in 0..n {
        let r = g(list, i);
        let h = g(acc, r as usize);
        let c = code.wrapping_add(r);
        s(out, 2 * i, c);
        s(out, 2 * i + 1, h);
        sum = sum.wrapping_add((h ^ c.wrapping_add(1).wrapping_mul(2654435761u32 as i32)).wrapping_mul(2246822519u32 as i32));
    }
    s(res, 0, n as i32);
    s(res, 1, sum);
}


// Static values live only in shared level rows, never unit columns.
#[inline(always)]
unsafe fn flat_stat(rows: *const i16, hot: *const f32, q: usize, stat: usize) -> f32 {
    let r=g(rows,q); if r>=0 {g(hot,r as usize*16+stat)} else {0.0}
}
#[inline(always)]
unsafe fn flat_stats4(rows: *const i16, hot: *const f32, q: usize) -> (v128,v128) {
    // Share the one 16-byte row-id load between range and damage. The old
    // snapshot streamed two 16-byte per-unit stat vectors here.
    let rv=i32x4_load_extend_i16x4(rows.add(q));let r=i32x4_extract_lane::<0>(rv);
    if r>=0 && i32x4_bitmask(i32x4_eq(rv,i32x4_splat(r)))==15 {
        return (f32x4_splat(g(hot,r as usize*16+3)),f32x4_splat(g(hot,r as usize*16+5)));
    }
    let at=|r:i32,k:usize| if r>=0 {g(hot,r as usize*16+k)} else {0.0};
    let r1=i32x4_extract_lane::<1>(rv);let r2=i32x4_extract_lane::<2>(rv);let r3=i32x4_extract_lane::<3>(rv);
    (f32x4(at(r,3),at(r1,3),at(r2,3),at(r3,3)),f32x4(at(r,5),at(r1,5),at(r2,5),at(r3,5)))
}


/// The units' stats per (player, unit type, level), from the static table
/// (things_utils.js unitStatTables: [0] T at ((type * L1 + level) * NS +
/// stat) * R1 + research level, the stats PRECOMPUTED_UNIT_STAT_KEYS) and the
/// player's research levels [1] and boost levels [2] ((player * NT + type) *
/// NS + stat; a boost: that many levels up), [3] whether a type is a worker
/// (its range is its work reach). Into entry e = (player * NT + type) * L1 +
/// level: the stat row columns (eff.*: [5] rowVer from [4] the (player,
/// type) stats version (P[11] types a row), [6] rSpd, [7] rCost, [8] rRD,
/// [9] rRA, [10] rRK, [11] rLzW, [12] rCb, [13] rCd, [14] rDmg, [15] rVis,
/// [16] rChs, [17] rVsA, [18] rMaxE), the hot row [19] (16 a row), the base
/// entry's window radius [20] and row [21] (e itself). As
/// data_dynamic.js _getUnitPlayerPrecomputedEntryObject and _effRowWrite
/// make them. P: [0] player, [1] type (-1: all), [2] NT, [3] L1, [4] NS, [5]
/// R1, [6] ticks a second, [7] tile, [8] area steps max, [9] tiles an area
/// step, [10] window steps max, [11] types a version row.
#[no_mangle]
pub unsafe extern "C" fn k_stat_fill(a: u32, _chunk: i32) {
    let k = K::new(waddr(a) as *const i32);
    let (t, rl, bl, iswk, tver) = (k.p::<f64>(0), k.p::<i8>(1), k.p::<i8>(2), k.p::<u8>(3), k.p::<i32>(4));
    let (rver, rspd, rcost, rrd, rra, rrk, rlzw) = (k.p::<i32>(5), k.p::<f32>(6), k.p::<f32>(7), k.p::<i32>(8), k.p::<i32>(9), k.p::<u8>(10), k.p::<u8>(11));
    let (rcb, rcd, rdmg, rvis, rchs, rvsa, rmaxe) = (k.p::<f32>(12), k.p::<f32>(13), k.p::<f32>(14), k.p::<f32>(15), k.p::<f32>(16), k.p::<i8>(17), k.p::<f32>(18));
    let (hot, brad, brow) = (k.p::<f32>(19), k.p::<i32>(20), k.p::<i32>(21));
    // (eff.rWch [22]: a scout's watch from its swoop, ticks (unit.js _unitWatchTicks: secondsToTicks(watchDuration)); the
    // kernels take it for the swoop style only. Was never filled: units whose stats were applied in a kernel watched 0.)
    let rwch = k.p::<i32>(22);
    if t.is_null() || rl.is_null() || bl.is_null() || rver.is_null() || hot.is_null() { return; }
    let (p, ty1, nt, l1, ns, r1) = (k.i(0), k.i(1), k.i(2).max(1), k.i(3).max(2), k.i(4).max(1), k.i(5).max(1));
    let (tps, tile, smax, aute, wmax, ntv) = (k.f(6), k.f(7), k.f(8), k.f(9), k.i(10), k.i(11).max(1));
    let steps = |v: f64| -> f64 { if v > 0.0 { floor(v + 1e-9).min(smax) } else { 0.0 } };
    let ticks = |sec: f64| -> f64 { let s = if sec.is_nan() || sec == 0.0 { 0.01 } else { sec.max(0.01) }; floor(s.max(0.0) * tps + 0.5).max(1.0) };
    let nz = |v: f64, d: f64| -> f64 { if v.is_nan() || v == 0.0 { d } else { v } };
    let (t0, t1) = if ty1 >= 0 { (ty1, ty1 + 1) } else { (0, nt) };
    for ty in t0..t1 {
        let pi = ((p * nt + ty) * ns) as usize;
        let wk = !iswk.is_null() && g(iswk, ty as usize) != 0;
        let ver = if tver.is_null() { 0 } else { g(tver, (p * ntv + ty) as usize) };
        for lv in 1..l1 {
            // (Each stat at the level its boost lifts it to, at its research level.)
            let v = |st: usize| -> f64 {
                let up = g(bl, pi + st) as i32;
                let lb = if up > 0 { (lv + up).min(l1 - 1) } else { lv };
                let r = (g(rl, pi + st) as i32).clamp(0, r1 - 1);
                g(t, (((ty * l1 + lb) * ns + st as i32) * r1 + r) as usize)
            };
            let max_e = floor(nz(v(1), 1.0)).max(1.0);
            let atk = v(2).max(0.0);
            let dmg = if atk.is_nan() { 0.0 } else { atk };
            let cd = ticks(v(3));
            let sp0 = v(4);
            let speed = (if sp0.is_nan() || sp0 == 0.0 { 0.1 } else { sp0 }).max(0.1);
            let ara = steps(v(6));
            let vown = steps(v(5));
            let vra = if wk { vown } else { vown.max(ara) };
            let vis = ((if vra > 0.6 { vra } else { 0.6 }) * aute) as f32 as f64;
            let range = if wk { 0.0 } else { ara };
            let cost = { let c = v(13); (if c.is_nan() || c == 0.0 { 0.1 } else { c }).max(0.01) };
            let pos = |x: f64| if x.is_nan() { 0.0 } else { x.max(0.0) };
            let e = ((p * nt + ty) * l1 + lv) as usize;
            let cb = tile.max(vis * tile);
            s(rver, e, ver);
            s(rspd, e, speed as f32); s(rcost, e, cost as f32);
            s(rrd, e, range as i32 + 1); s(rra, e, ceil(cb / tile) as i32 + 1); s(rrk, e, range.min(255.0) as u8); s(rlzw, e, 1);
            s(rcb, e, cb as f32); s(rcd, e, cd as f32); s(rdmg, e, dmg as f32); s(rvis, e, vis as f32);
            let chs = (tile * 0.6).max(nz(speed, 1.0));
            s(rchs, e, chs as f32); s(rvsa, e, vra as i8); s(rmaxe, e, max_e as f32);
            let h = e * 16;
            let hv = [speed, cost, chs, cb, cd, dmg, vis, range + 1.0, ceil(cb / tile) + 1.0, range.min(255.0), vra,
                pos(v(9)), pos(v(10)), pos(v(11)), pos(v(8)), ticks(v(12))];
            for (i, x) in hv.iter().enumerate() { s(hot, h + i, *x as f32); }
            if !brad.is_null() { s(brad, e, (vra as i32).min(wmax)); }
            if !brow.is_null() { s(brow, e, e as i32); }
            if !rwch.is_null() { let w = v(7); s(rwch, e, js_round((if w.is_nan() { 0.0 } else { w.max(0.0) }) * tps).max(1.0) as i32); }
        }
    }
}


/// q / e (main.js resizeUnitGroup): a selection's units by subgroup (unit
/// type, and base level unless merged), halved (d2) or doubled (x2) in
/// count, their stacks kept: each group's stacks spread evenly over its
/// units, its energy too (water-filled under the units' new maxEnergy: at
/// most the sum it had). Phase P[3] 0: ids [0] (P[0]; the id table [1], mask
/// P[1], unit.id [2], unit.live [3], stamps unit.idStp [4] with P[2]) to the
/// player's (P[4]; unit.owner [5]) live, not dead [6], not king (unit.upT
/// [7] != P[5]) units, sorted by (key, id) into [8] (scratch [9], twice as
/// long); groups into [10] (per group: start, units kept, spawns, key,
/// stacks (f32 bits), energy (f32 bits)), counted in [11][0]; d2: all but the
/// first half of each group killed (energy [12] 0, dead 1); x2: spawns up to
/// the stacks, double the units, the player's population room (P[6]),
/// their templates' slots into [13] in group order ([11][1] of them). Phase 1:
/// each group's units (kept: [8] from start; new: [14] in group order) take
/// their shares: stacks (unit.stackCount [15]), base level (unit.unitLevel
/// [16], baseLevel [17], effectiveLevel [18], _lastAppliedEffectiveLevel [19]
/// 0: its effective tables at its next turn), effective stacks [20], the
/// table's maxEnergy (eff.bMaxE [21] at (owner * NT + type) * L1 + level;
/// unit.maxE [22], jMaxE [23]), its window (eff.bRad [24] -> unit.esRad
/// [25]), its rows (unit.statRow [26], bsRow [27]), energy; the type by
/// unit.esType [28]. P: [7] by level, [8] NT, [9] L1 (max level + 1), [10]
/// d2 (1) or x2 (0).
#[no_mangle]
pub unsafe extern "C" fn k_unit_resize(a: u32, _chunk: i32) {
    let k = K::new(waddr(a) as *const i32);
    let (ids, tab, idc, live, stamps, own, dead, upt) = (k.p::<i32>(0), k.p::<i32>(1), k.p::<i32>(2), k.p::<u8>(3), k.p::<i32>(4), k.p::<i8>(5), k.p::<u8>(6), k.p::<i16>(7));
    let (list, tmp, grp, cnt, en, spw, newl) = (k.p::<i32>(8), k.p::<i32>(9), k.p::<i32>(10), k.p::<i32>(11), k.p::<f32>(12), k.p::<i32>(13), k.p::<i32>(14));
    let (stk, ulv, blv, elv, last, esk, bmx, maxe, jmaxe, brad, rad, srow, bsrow, typ) = (k.p::<f32>(15), k.p::<i8>(16), k.p::<i8>(17), k.p::<i8>(18), k.p::<i8>(19), k.p::<f32>(20),
        k.p::<f32>(21), k.p::<f32>(22), k.p::<f32>(23), k.p::<i32>(24), k.p::<u8>(25), k.p::<i16>(26), k.p::<i16>(27), k.p::<i8>(28));
    let (n, mask, stamp, phase, player, king, room0, by_level, nt, l1, half) = (k.i(0).max(0) as usize, k.i(1) as u32, k.i(2), k.i(3), k.i(4), k.i(5), k.i(6).max(0), k.i(7) != 0, k.i(8).max(1), k.i(9).max(2), k.i(10) != 0);
    let maxl = l1 - 1;
    let key_of = |q: usize| -> u32 { let t = (g(typ, q) as i32).max(0) as u32; if by_level { t * 64 + ((g(blv, q) as i32).clamp(1, 63) as u32) } else { t * 64 } };
    if phase == 0 {
        // The units, each once.
        let mut m = 0usize;
        for j in 0..n {
            let id = g(ids, j);
            let mut h = (id as u32).wrapping_mul(2654435761u32) & mask;
            let mut q = usize::MAX;
            loop {
                let slot = g(tab, h as usize);
                if slot < 0 { break; }
                let sl = slot as usize;
                if g(idc, sl) == id && g(live, sl) != 0 { q = sl; break; }
                h = (h + 1) & mask;
            }
            if q == usize::MAX || g(stamps, q) == stamp { continue; }
            s(stamps, q, stamp);
            if g(own, q) as i32 != player || g(dead, q) != 0 || g(upt, q) as i32 == king { continue; }
            s(list, m, q as i32); m += 1;
        }
        // (By key, then id: LSD radix, 8 bits a pass, on (key << 32 | id) as two words.)
        let (a, b) = (list, tmp);
        let mut src = a; let mut dst = b;
        let mut hist = [0u32; 256];
        for pass in 0..6u32 {
            for v in hist.iter_mut() { *v = 0; }
            let word = |q: usize| -> u32 { if pass < 4 { g(idc, q) as u32 ^ 0x8000_0000 } else { key_of(q) } };
            let sh = (pass % 4) * 8;
            for i in 0..m { let q = g(src, i) as usize; hist[((word(q) >> sh) & 255) as usize] += 1; }
            let mut sum = 0u32;
            for v in hist.iter_mut() { let c = *v; *v = sum; sum += c; }
            for i in 0..m { let q = g(src, i); let bk = ((word(q as usize) >> sh) & 255) as usize; s(dst, hist[bk] as usize, q); hist[bk] += 1; }
            let t = src; src = dst; dst = t;
        }
        // (Six passes: back in the list.)
        let mut room = room0;
        let (mut ng, mut ns) = (0usize, 0usize);
        let mut i = 0usize;
        while i < m {
            let k0 = key_of(g(src, i) as usize);
            let mut e = i;
            let (mut st, mut ensum) = (0f64, 0f64);
            while e < m && key_of(g(src, e) as usize) == k0 {
                let q = g(src, e) as usize;
                let sc = g(stk, q);
                st += if sc >= 1.0 && sc < f32::INFINITY { floorf(sc) as f64 } else { 1.0 };
                let ev = g(en, q);
                if ev > 0.0 { ensum += ev as f64; }
                e += 1;
            }
            let cnt0 = e - i;
            let (keep, spawn) = if half {
                if cnt0 < 2 { (cnt0, 0) } else { (cnt0 / 2, 0) }
            } else {
                let tgt = (st as i64).min(2 * cnt0 as i64).min(cnt0 as i64 + room as i64).max(cnt0 as i64) as usize;
                let sp = tgt - cnt0;
                room -= sp as i32;
                (cnt0, sp)
            };
            if half && cnt0 >= 2 {
                for x in i + keep..e { let q = g(src, x) as usize; s(en, q, 0.0); s(dead, q, 1); }
            }
            // (Templates in turn; no division: no panic path, no data segment.)
            let mut tx = 0usize;
            for _ in 0..spawn { s(spw, ns, g(src, i + tx)); ns += 1; tx += 1; if tx >= cnt0 { tx = 0; } }
            let gb = ng * 6;
            s(grp, gb, i as i32); s(grp, gb + 1, keep as i32); s(grp, gb + 2, spawn as i32); s(grp, gb + 3, k0 as i32);
            s(grp, gb + 4, (st as f32).to_bits() as i32); s(grp, gb + 5, (ensum as f32).to_bits() as i32);
            ng += 1;
            i = e;
        }
        if src != list { for x in 0..m { s(list, x, g(src, x)); } }
        s(cnt, 0, ng as i32); s(cnt, 1, ns as i32);
        return;
    }
    // Phase 1: the shares.
    let ng = g(cnt, 0).max(0) as usize;
    let mut nb = 0usize;
    for gi in 0..ng {
        let gb = gi * 6;
        let (start, keep, spawn) = (g(grp, gb) as usize, g(grp, gb + 1) as usize, g(grp, gb + 2) as usize);
        let st = f32::from_bits(g(grp, gb + 4) as u32) as f64;
        let ensum = f32::from_bits(g(grp, gb + 5) as u32) as f64;
        let m = keep + spawn;
        if m == 0 { nb += spawn; continue; }
        let at = |x: usize| -> usize { if x < keep { g(list, start + x) as usize } else { g(newl, nb + x - keep) as usize } };
        let total = st.max(m as f64);
        let base = floor(total / m as f64);
        let rem = (total - base * m as f64) as usize;
        // Stacks, levels, rows, maxEnergy; the caps for the energy.
        let mut capsum = 0f64;
        for x in 0..m {
            let q = at(x);
            let share = (base + if x < rem { 1.0 } else { 0.0 }).max(1.0) as f32;
            let lvl = stack_level(share, maxl);
            let o = g(own, q) as i32;
            let ty = g(typ, q) as i32;
            s(stk, q, share); s(esk, q, share);
            s(ulv, q, lvl as i8); s(blv, q, lvl as i8); s(elv, q, lvl as i8); s(last, q, 0);
            let bi = if o >= 0 && ty >= 0 && ty < nt { ((o * nt + ty) * l1 + lvl) as usize } else { usize::MAX };
            if bi != usize::MAX {
                let mx = g(bmx, bi);
                s(maxe, q, mx); s(jmaxe, q, mx);
                s(rad, q, g(brad, bi) as u8);
                s(srow, q, bi as i16); s(bsrow, q, bi as i16);
                if mx > 0.0 { capsum += mx as f64; }
            }
        }
        // Energy: water-filled under the caps, at most what the group had.
        let mut left = ensum.min(capsum);
        for x in 0..m { s(en, at(x), 0.0); }
        let mut active = m;
        let mut guard = 0;
        while left > 1e-6 && active > 0 && guard < 64 {
            let share = left / active as f64;
            let mut next = 0usize;
            for x in 0..m {
                let q = at(x);
                let cap = g(maxe, q) as f64 - g(en, q) as f64;
                if cap <= 1e-6 { continue; }
                let add = cap.min(share);
                s(en, q, (g(en, q) as f64 + add) as f32);
                left -= add;
                if cap - add > 1e-6 { next += 1; }
            }
            if next == active { break; }
            active = next; guard += 1;
        }
        for x in 0..m { let q = at(x); if !(g(en, q) > 0.0) { s(en, q, g(maxe, q).min(1.0)); } }
        nb += spawn;
    }
}

/// data_dynamic.js applyUnitEffectiveScaling and unit.js simMoveStatsChanged
/// for a list of units (list [0], P[0] of them) whose effective level the
/// effective-levels kernel set: last applied level = level; stat rows
/// (unit.statRow [9], unit.bsRow [10]) by (owner [1], type [2] unit.esType,
/// base level [3], effective level [4]); maxEnergy (unit.maxE [11],
/// unit.jMaxE [12]) the base row's (eff.rMaxE [16]); energy [13] floored into
/// [1, maxEnergy]; then the movement columns from the new row's hot values
/// (eff.hot [15], 16 a row: [0] speed, [1] cost, [3] vision px, [5] damage,
/// [7] reach D, [8] reach A, [9] range) and the type's static attack style
/// and laser bits (types [17]: style | bits << 8) and the row's watch ticks
/// (eff.rWch [18]): mvLane [19] (from unit.r [14]), mvReachD [20], mvReachA
/// [21], mvShoot [22], mvRangeK [23], lzFlags [24], atkSty [25], atkWatch
/// [26]; unchanged (speed, cost, vision and those): nothing more; else the
/// arming as simMoveStatsChanged decides it (mvOn [27], mvFlags [28], mvReach
/// [29]; an area box (unit.spArea [30], mv.areaBoxOk [31]) not made yet:
/// disarmed). [5] last applied level. P: [0] n, [1] NT, [2] L1, [3] NP, [4]
/// box steps.
#[no_mangle]
pub unsafe extern "C" fn k_unit_stats_apply(a: u32, _chunk: i32) {
    let k = K::new(waddr(a) as *const i32);
    let list = k.p::<i32>(0);
    let (own, ety, blv, elv, last) = (k.p::<i8>(1), k.p::<i8>(2), k.p::<i8>(3), k.p::<i8>(4), k.p::<i8>(5));
    let (srow, bsrow, maxe, jmaxe, en, rad) = (k.p::<i16>(9), k.p::<i16>(10), k.p::<f32>(11), k.p::<f32>(12), k.p::<f32>(13), k.p::<f32>(14));
    let (hot, rmaxe, tys, rwch) = (k.p::<f32>(15), k.p::<f32>(16), k.p::<i32>(17), k.p::<i32>(18));
    let (lane, rd_, ra_, shoot, rk_, lz, sty, wch) = (k.p::<f32>(19), k.p::<u8>(20), k.p::<u8>(21), k.p::<u8>(22), k.p::<u8>(23), k.p::<u8>(24), k.p::<u8>(25), k.p::<i32>(26));
    let (on_, fl_, reach_, spa, boxok) = (k.p::<u8>(27), k.p::<u8>(28), k.p::<u8>(29), k.p::<i32>(30), k.p::<u8>(31));
    if list.is_null() || srow.is_null() || hot.is_null() { return; }
    let (n, nt, l1, np, bsteps) = (k.i(0).max(0) as usize, k.i(1).max(1), k.i(2).max(2), k.i(3).max(1), k.i(4).max(1));
    let nrows = np * nt * l1;
    for i in 0..n {
        let s = g(list, i);
        if s < 0 { continue; }
        let s = s as usize;
        let (o, ty) = (g(own, s) as i32, g(ety, s) as i32);
        let bl = (g(blv, s) as i32).max(1);
        let el = (g(elv, s) as i32).max(1);
        s_(last, s, el as i8);
        if !(o >= 0 && o < np && ty >= 0 && ty < nt && bl < l1 && el < l1) { continue; }
        let prev = g(srow, s) as i32;
        let row = (o * nt + ty) * l1 + el;
        let brow = (o * nt + ty) * l1 + bl;
        s_(srow, s, row as i16); s_(bsrow, s, brow as i16);
        // maxEnergy: the base row's; energy within it.
        let mx = if rmaxe.is_null() { 1.0 } else { g(rmaxe, brow as usize).max(1.0) };
        s_(maxe, s, mx);
        if !jmaxe.is_null() { s_(jmaxe, s, mx); }
        if !en.is_null() {
            let e = g(en, s);
            let e = if e == e { floor(e as f64) as f32 } else { mx };
            s_(en, s, e.min(mx).max(1.0));
        }
        // The movement columns from the row.
        let h = (row * 16) as usize;
        let (spd, cost, cb, dmg, rd, ra, rk) = (g(hot, h), g(hot, h + 1), g(hot, h + 3), g(hot, h + 5), g(hot, h + 7) as i32, g(hot, h + 8) as i32, g(hot, h + 9) as i32);
        let tv = if tys.is_null() { 0 } else { g(tys, ty as usize) };
        let st = (tv & 255) as u8;
        let r0 = if rad.is_null() { 0.0 } else { g(rad, s) };
        let ln = (r0 * 0.6).min(4.0).max(1.5);
        let nrd: u8 = if rd >= 0 && rd < bsteps { rd as u8 } else { 255 };
        let nra: u8 = if ra >= 0 && ra < 255 { ra as u8 } else { 255 };
        let nsh: u8 = if dmg > 0.0 { 1 } else { 0 };
        let nrk: u8 = rk.max(0).min(255) as u8;
        let (o1, o3, o4, o5, o6) = (g(lane, s), g(rd_, s), g(ra_, s), g(shoot, s), g(rk_, s));
        if !sty.is_null() { s_(sty, s, st); }
        if !wch.is_null() { s_(wch, s, if st == 5 && !rwch.is_null() { g(rwch, row as usize) } else { 0 }); }
        s_(lane, s, ln); s_(rd_, s, nrd); s_(ra_, s, nra); s_(shoot, s, nsh); s_(rk_, s, nrk);
        if !lz.is_null() { s_(lz, s, (((tv >> 8) & 3) | 4) as u8); }
        let same = prev >= 0 && prev < nrows && {
            let p = (prev * 16) as usize;
            g(hot, p) == spd && g(hot, p + 1) == cost && g(hot, p + 3) == cb
        } && o1 == ln && o3 == nrd && o4 == nra && o5 == nsh && o6 == nrk;
        if same || on_.is_null() { continue; }
        let on = g(on_, s);
        let f = if fl_.is_null() { 0 } else { g(fl_, s) };
        if on == 3 || on == 5 {
            if dmg > 0.0 && rk == g(reach_, s) as i32 { continue; }
            s_(on_, s, 0); continue;
        }
        if on == 2 && (f & 19) == 0 { continue; }
        if on == 2 && (f & 19) == 16 { if nra != 255 { s_(reach_, s, nra); } else { s_(on_, s, 0); } continue; }
        if on >= 2 { s_(on_, s, 0); continue; }
        if on != 1 { continue; }
        let ok = spd >= 0.0;
        let reach = if ok && (f & 16) != 0 { ra } else if ok && (f & 1) != 0 { rd } else { 0 };
        let lim = if (f & 16) != 0 { 256 } else { bsteps };
        if !ok || ((f & 16) == 0 && ((f & 1) != 0) != (dmg > 0.0)) || !(reach >= 0 && reach < lim) { s_(on_, s, 0); continue; }
        if (f & 1) != 0 && reach != g(reach_, s) as i32 {
            let area = if spa.is_null() { -1 } else { g(spa, s) };
            if area < 0 || boxok.is_null() || g(boxok, (area * bsteps + reach) as usize) == 0 { s_(on_, s, 0); continue; }
        }
        s_(reach_, s, reach as u8);
    }
}
#[inline(always)]
unsafe fn s_<T>(p: *mut T, i: usize, v: T) { if !p.is_null() { *p.add(i) = v; } }

/// The minimap's units (renderer.js drawMinimap): for each pixel of a size x
/// size picture, the player (+1, 0 none) with units on a tile of that pixel
/// the viewing player sees (full visibility, its own units, or its sight > 0
/// there); the last player of the last tile wins a pixel. From the per-tile
/// per-player unit counts (ix.complex), a pass over the tiles, not the units:
/// the page paints the picture by palette, with no pass of its own. A job is
/// a band of pixel rows (its tiles' rows, its own pixels: cleared first, no
/// other job writes them). Arrays: 0 ix.complex (i32, tiles x players),
/// 1 mm.out (u8, two pictures). P: 0 tiles wide, 1 tiles high, 2 players,
/// 3 size, 4 viewer, 5 full visibility, 6 pixel rows a job, 7 picture (0, 1),
/// 8 the viewer's sight grid (f32 a tile; encoded address, 0 none).
#[no_mangle]
pub unsafe extern "C" fn k_minimap(a: u32, chunk: i32) {
    let k = K::new(waddr(a) as *const i32);
    let cnt = k.p::<i32>(0);
    let (w, h, players, size) = (k.i(0).max(0) as usize, k.i(1).max(0) as usize, k.i(2).max(1) as usize, k.i(3).max(1) as usize);
    let (viewer, full, per, pic) = (k.i(4), k.i(5) != 0, k.i(6).max(1) as usize, k.i(7).clamp(0, 1) as usize);
    let sw = k.f(8);
    let sight = if sw != 0.0 { waddr(sw as i64 as u32) as *const f32 } else { core::ptr::null() };
    let out = k.p::<u8>(1).add(pic * size * size);
    if w == 0 || h == 0 || cnt.is_null() || (sight.is_null() && !full) {
        return;
    }
    let py0 = (chunk.max(0) as usize) * per;
    if py0 >= size {
        return;
    }
    let py1 = size.min(py0 + per);
    core::ptr::write_bytes(out.add(py0 * size), 0, (py1 - py0) * size);
    // (Tile row y is on pixel row y * size / h: the rows whose pixel row is in the band.)
    let ty0 = (py0 * h + size - 1) / size;
    let ty1 = h.min((py1 * h + size - 1) / size);
    for ty in ty0..ty1 {
        let prow = out.add((ty * size / h) * size);
        let trow = ty * w;
        for tx in 0..w {
            let t = trow + tx;
            let c = cnt.add(t * players);
            let mut win = 0u8;
            for p in 0..players {
                if *c.add(p) > 0 && (full || p as i32 == viewer || *sight.add(t) > 0.0) {
                    win = (p + 1) as u8;
                }
            }
            if win != 0 {
                *prow.add(tx * size / w) = win;
            }
        }
    }
}
