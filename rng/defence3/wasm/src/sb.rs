//! A whole snapshot's structures as a block of their table columns (utils_snapblock.js snapStructsEncode /
//! snapStructsDecode; the units' block is snap_units.rs). The sender gathers every structure standing on a tile, in
//! tile order, its class's state columns by class; the receiver's tables start over and the block's rows become rows
//! 0.. of each class, written column by column, and the per-tile structure table, the owners' counts, the mines'
//! sums and the stationary descriptors are made from them as data_state.js structTableSet / _stWrite /
//! stationaryBrainChanged make them for one structure. No object on either side (data_state.js structRowObj makes a
//! structure's when it is read).
//!
//! Class table ci (CIW words a class, class codes 1..11 as data_state.js _stAllCls: ctab's): [0] its first column
//! entry, [1] its columns, [2] rally index (rtab), [3] status index (stab), [4] hash code (_stCode), [5] the type
//! column's id width (bytes), [6] the unit type's (barracks; 0 none), [7] the stationary types table (encoded
//! address: a pool id -> stationary type + 1, 0 none; by the unit type for barracks), [8] its length, [9] 1 a mine,
//! [10] timer (1 a tower's cooldown, 2 a spawn timer), [11] its rows' capacity; [16 + R_*] the role columns' encoded
//! addresses (0: the class has none).
//! Column entry (cols, CW words): [0] encoded address, [1] bytes, [2] flags (F_POOL a pool id, sent as 4 bytes and
//! remapped to the receiver's pool; F_MINE a mine's amount, sent from the tile table's value), [3] the remap table
//! (encoded address: sender id -> receiver id), [4] its length.
use super::*;
use super::k::K;

const NCLS: usize = 12;
const MAXCOL: usize = 64;
const CIW: usize = 32;
const CW: usize = 5;
const F_POOL: i32 = 1;
const F_MINE: i32 = 2;
const R_STT: usize = 0; // i32 _stT
const R_OW: usize = 1; // i8 _ow
const R_UC: usize = 2; // u8 _uc
const R_EN: usize = 3; // f64 _en
const R_CD: usize = 4; // f64 _cdUntil
const R_SPT: usize = 5; // f64 _spt
const R_PTK: usize = 6; // i8 _ptK
const R_LEVEL: usize = 7; // i8 level
const R_STACKS: usize = 8; // i32 stacks
const R_EFFLV: usize = 9; // i8 effectiveLevel
const R_TYPE: usize = 10; // pool ids, width ci[5]
const R_UTYPE: usize = 11; // pool ids, width ci[6]
const R_MXOV: usize = 12; // f64 _mxOv
const ST_OWNER_NONE: i32 = 0x7ff9;
const MAGIC: i32 = 0x5342_0001;

#[inline(always)]
unsafe fn g<T: Copy>(p: *const T, i: usize) -> T {
    *p.add(i)
}
#[inline(always)]
unsafe fn s<T>(p: *mut T, i: usize, v: T) {
    *p.add(i) = v;
}
#[inline(always)]
unsafe fn ptr<T>(v: i32) -> *mut T {
    if v == 0 { core::ptr::null_mut() } else { waddr(v as u32) as *mut T }
}
// One value of b bytes (a typed load and store for 1, 2, 4 and 8: a copy of a run-time length is a memcpy call,
// most of the gather's and scatter's time at 32k structures x ~40 columns).
#[inline(always)]
unsafe fn copy_w(src: *const u8, dst: *mut u8, b: usize) {
    match b {
        1 => s(dst, 0, g(src, 0)),
        2 => core::ptr::write_unaligned(dst as *mut u16, core::ptr::read_unaligned(src as *const u16)),
        4 => core::ptr::write_unaligned(dst as *mut u32, core::ptr::read_unaligned(src as *const u32)),
        8 => core::ptr::write_unaligned(dst as *mut u64, core::ptr::read_unaligned(src as *const u64)),
        _ => core::ptr::copy_nonoverlapping(src, dst, b),
    }
}
#[inline(always)]
fn pad4(n: usize) -> usize {
    (n + 3) & !3
}
#[inline(always)]
unsafe fn role(ci: *const i32, c: usize, r: usize) -> i32 {
    g(ci, c * CIW + 16 + r)
}
// A pool id column's id at row r (width 1, 2 or 4 bytes).
#[inline(always)]
unsafe fn pool_get(p: *const u8, w: i32, r: usize) -> u32 {
    match w { 1 => g(p, r) as u32, 2 => g(p as *const u16, r) as u32, _ => g(p as *const u32, r) }
}
#[inline(always)]
unsafe fn pool_put(p: *mut u8, w: i32, r: usize, v: u32) {
    match w { 1 => s(p, r, v as u8), 2 => s(p as *mut u16, r, v as u16), _ => s(p as *mut u32, r, v) }
}
// The class of tile t's structure (1..11), 0 none or not standing there (its row's _stT another tile).
#[inline(always)]
unsafe fn class_at(ctab: *const u8, rrow: *const i32, ci: *const i32, t: usize) -> (usize, i32) {
    let c = g(ctab, t) as usize;
    if c == 0 || c >= NCLS { return (0, -1); }
    let r = g(rrow, t);
    if r < 0 { return (0, -1); }
    let stt = ptr::<i32>(role(ci, c, R_STT));
    if !stt.is_null() && g(stt, r as usize) != t as i32 { return (0, -1); }
    (c, r)
}
// The block's sections: [16 words header (magic, n, per class counts at 2 + c)] tiles (i32 n) classes (u8 n, padded)
// then per class, per column, its rows' values (4 bytes for a pool id), each padded to 4 bytes. off[c][j] the
// column's offset; returns the block's length.
unsafe fn layout(hdr: *const i32, ci: *const i32, cols: *const i32, off: &mut [[usize; MAXCOL]; NCLS]) -> usize {
    let n = g(hdr, 1).max(0) as usize;
    let mut o = 64 + 4 * n + pad4(n);
    for c in 1..NCLS {
        let m = g(hdr, 2 + c).max(0) as usize;
        let (j0, nj) = (g(ci, c * CIW) as usize, (g(ci, c * CIW + 1).max(0) as usize).min(MAXCOL));
        for j in 0..nj {
            let e = (j0 + j) * CW;
            let b = if g(cols, e + 2) & F_POOL != 0 { 4 } else { g(cols, e + 1).max(1) as usize };
            off[c][j] = o;
            o += pad4(m * b);
        }
    }
    o
}

/// k_sb_count: the structures standing on tiles, by class. Arrays [0] ctab, [1] rrow, [2] ci, [3] out (16 words:
/// [0] MAGIC, [1] structures, [2 + c] of class c). P: [0] tiles.
#[no_mangle]
pub unsafe extern "C" fn k_sb_count(a: u32, _chunk: i32) {
    let k = K::new(waddr(a) as *const i32);
    let (ctab, rrow, ci, out) = (k.p::<u8>(0), k.p::<i32>(1), k.p::<i32>(2) as *const i32, k.p::<i32>(3));
    let nt = k.i(0).max(0) as usize;
    for i in 0..16 { s(out, i, 0); }
    s(out, 0, MAGIC);
    let mut n = 0i32;
    for t in 0..nt {
        let (c, _) = class_at(ctab, rrow, ci, t);
        if c == 0 { continue; }
        n += 1;
        s(out, 2 + c, g(out, 2 + c) + 1);
    }
    s(out, 1, n);
}

/// k_sb_gather: the block (layout above) from the tables. Arrays [0] ctab, [1] rrow, [2] ci, [3] cols, [4] the tile
/// table's values (st.val: mines' amounts), [5] the block (bytes), [6] k_sb_count's header. P: [0] tiles, [1] the
/// block's length.
#[no_mangle]
pub unsafe extern "C" fn k_sb_gather(a: u32, _chunk: i32) {
    let k = K::new(waddr(a) as *const i32);
    let (ctab, rrow, ci, cols, val, blk, hdr) = (k.p::<u8>(0), k.p::<i32>(1), k.p::<i32>(2) as *const i32, k.p::<i32>(3) as *const i32,
        k.p::<f64>(4) as *const f64, k.p::<u8>(5), k.p::<i32>(6) as *const i32);
    let nt = k.i(0).max(0) as usize;
    let mut off = [[0usize; MAXCOL]; NCLS];
    let len = layout(hdr, ci, cols, &mut off);
    if len > k.i(1).max(0) as usize { return; }
    for i in 0..16 { s(blk as *mut i32, i, g(hdr, i)); }
    let n = g(hdr, 1).max(0) as usize;
    let tiles = blk.add(64) as *mut i32;
    let cls = blk.add(64 + 4 * n);
    let mut at = [0usize; NCLS];
    let mut e = 0usize;
    for t in 0..nt {
        let (c, r) = class_at(ctab, rrow, ci, t);
        if c == 0 || e >= n { continue; }
        let ru = r as usize;
        core::ptr::write_unaligned(tiles.add(e), t as i32);
        s(cls, e, c as u8);
        e += 1;
        let i = at[c];
        at[c] += 1;
        let (j0, nj) = (g(ci, c * CIW) as usize, (g(ci, c * CIW + 1).max(0) as usize).min(MAXCOL));
        for j in 0..nj {
            let q = (j0 + j) * CW;
            let (src, b, fl) = (ptr::<u8>(g(cols, q)), g(cols, q + 1).max(1) as usize, g(cols, q + 2));
            let dst = blk.add(off[c][j]);
            if fl & F_MINE != 0 {
                core::ptr::write_unaligned((dst as *mut f64).add(i), g(val, t));
            } else if src.is_null() {
                continue;
            } else if fl & F_POOL != 0 {
                core::ptr::write_unaligned((dst as *mut u32).add(i), pool_get(src, b as i32, ru));
            } else {
                copy_w(src.add(ru * b), dst.add(i * b), b);
            }
        }
    }
}

// The mine term of tile t's value (data_state.js _stMineTerm, utils_snapshot.js _snapHNum).
#[inline(always)]
fn mine_term(t: i32, w: i32, code: u8, v: f64) -> i32 {
    let (gx, gy) = (t % w, t / w);
    let mut h = (gx.wrapping_mul(4099).wrapping_add(gy) ^ code as i32) ^ 0x6d1;
    let whole = v >= -2147483648.0 && v <= 2147483647.0 && (v as i32) as f64 == v;
    if whole {
        h = (h ^ (v as i32)).wrapping_mul(16777619);
    } else if v != v {
        h = (h ^ 0x7ff8).wrapping_mul(16777619);
    } else {
        let bits = v.to_bits();
        h = ((h ^ (bits as u32 as i32)).wrapping_mul(16777619) ^ ((bits >> 32) as u32 as i32)).wrapping_mul(16777619);
    }
    (h ^ ((h as u32) >> 15) as i32).wrapping_mul(2246822519u32 as i32)
}
#[inline(always)]
fn clamp_level(v: i32, max: i32) -> i32 {
    v.min(max).max(0)
}

/// k_sb_scatter: the block's structures into the tables, which start empty (the rows from 0 of each class, every
/// tile's entry, counts and sums cleared). Arrays [0] the block, [1] ci, [2] cols (the receiver's, with the pool
/// remaps), the per-tile structure table [3] code, [4] own, [5] uc, [6] val, [7] tim, [8] brain, [9] rtab, [10]
/// stab, [11] rrow, [12] ctab, [13] rcnt, [14] cnt; [15] cell owners; mines [16] mineAt, [17] mineSum (by region),
/// [18] mineArr, [19] mineRc, [20] mineRegAt, [21] mineRegArr; [22] out (words: [0] mines, [1] mine regions, [2] 1
/// done, 0 refused; [16 + 4 * p ..] owner p's structures, cell items, labs, built labs; [288 + c] class c's maxEnergy
/// overrides); [23] the tower due table. P: [0] tiles, [1] map width, [2] region tiles, [3] regions a row, [4]
/// MAX_THING_LEVEL, [5] the labs' class code, [6] the due table's length, [7] the block's length, [8] mineArr's
/// length, [9] regions.
#[no_mangle]
pub unsafe extern "C" fn k_sb_scatter(a: u32, _chunk: i32) {
    let k = K::new(waddr(a) as *const i32);
    let (blk, ci, cols) = (k.p::<u8>(0) as *const u8, k.p::<i32>(1) as *const i32, k.p::<i32>(2) as *const i32);
    let (code, own, uc, val, tim, brain) = (k.p::<u8>(3), k.p::<i32>(4), k.p::<u8>(5), k.p::<f64>(6), k.p::<f64>(7), k.p::<i32>(8));
    let (rtab, stab, rrow, ctab, rcnt, cnt) = (k.p::<u8>(9), k.p::<u8>(10), k.p::<i32>(11), k.p::<u8>(12), k.p::<u8>(13), k.p::<u8>(14));
    let cown = k.p::<i8>(15) as *const i8;
    let (mine_at, mine_sum, mine_arr, mine_rc, mine_reg_at, mine_reg_arr) = (k.p::<i32>(16), k.p::<i32>(17), k.p::<i32>(18), k.p::<i32>(19), k.p::<i32>(20), k.p::<i32>(21));
    let (out, due) = (k.p::<i32>(22), k.p::<i32>(23));
    let (nt, w, rt, rw, maxl, lab) = (k.i(0).max(0) as usize, k.i(1).max(1), k.i(2).max(1), k.i(3).max(1), k.i(4).max(1), k.i(5));
    let (due_n, blen, arr_n, nreg) = (k.i(6).max(0) as usize, k.i(7).max(0) as usize, k.i(8).max(0) as usize, k.i(9).max(0) as usize);
    for i in 0..(288 + NCLS) { s(out, i, 0); }
    let hdr = blk as *const i32;
    if blen < 64 || g(hdr, 0) != MAGIC { return; }
    let mut off = [[0usize; MAXCOL]; NCLS];
    if layout(hdr, ci, cols, &mut off) > blen { return; }
    let n = g(hdr, 1).max(0) as usize;
    for c in 1..NCLS { if g(hdr, 2 + c) > g(ci, c * CIW + 11) { return; } }
    let tiles = blk.add(64) as *const i32;
    let cls = blk.add(64 + 4 * n);
    let mut at = [0usize; NCLS];
    let (mut mines, mut regs) = (0usize, 0usize);
    for e in 0..n {
        let t = core::ptr::read_unaligned(tiles.add(e));
        let c = g(cls, e) as usize;
        if t < 0 || t as usize >= nt || c == 0 || c >= NCLS { continue; }
        let tu = t as usize;
        let r = at[c];
        at[c] += 1;
        let b0 = c * CIW;
        // Its row's columns.
        let (j0, nj) = (g(ci, b0) as usize, (g(ci, b0 + 1).max(0) as usize).min(MAXCOL));
        let mut amount = 0.0f64;
        for j in 0..nj {
            let q = (j0 + j) * CW;
            let (dst, b, fl) = (ptr::<u8>(g(cols, q)), g(cols, q + 1).max(1) as usize, g(cols, q + 2));
            let src = blk.add(off[c][j]);
            if fl & F_MINE != 0 {
                amount = core::ptr::read_unaligned((src as *const f64).add(r));
                if !dst.is_null() { s(dst as *mut f64, r, amount); }
            } else if dst.is_null() {
                continue;
            } else if fl & F_POOL != 0 {
                let id = core::ptr::read_unaligned((src as *const u32).add(r));
                let (map, mn) = (ptr::<i32>(g(cols, q + 3)), g(cols, q + 4).max(0) as u32);
                let to = if !map.is_null() && id < mn { g(map, id as usize) as u32 } else { 0 };
                pool_put(dst, b as i32, r, to);
            } else {
                copy_w(src.add(r * b), dst.add(r * b), b);
            }
        }
        let stt = ptr::<i32>(role(ci, c, R_STT));
        if !stt.is_null() { s(stt, r, t); }
        let mx = ptr::<f64>(role(ci, c, R_MXOV));
        if !mx.is_null() && g(mx, r) == g(mx, r) { s(out, 288 + c, g(out, 288 + c) + 1); }
        // Its tile's entry (structTableSet on an empty tile, then _stWrite).
        let scode = g(ci, b0 + 4) as u8;
        s(rrow, tu, r as i32); s(rtab, tu, g(ci, b0 + 2) as u8); s(stab, tu, g(ci, b0 + 3) as u8); s(ctab, tu, c as u8);
        s(code, tu, scode);
        let reg = (((t / w) / rt) * rw + ((t % w) / rt)) as usize;
        s(rcnt, reg, g(rcnt, reg).wrapping_add(1));
        if g(ci, b0 + 9) != 0 {
            // A mine: no owner, its amount; the mines' list and its region's sum (_stMineAdd).
            s(own, tu, ST_OWNER_NONE);
            s(val, tu, amount);
            s(tim, tu, 0.0);
            if !mine_at.is_null() && mines < arr_n && reg < nreg {
                s(mine_arr, mines, t);
                mines += 1;
                s(mine_at, tu, mines as i32);
                let rc = g(mine_rc, reg);
                if rc == 0 { s(mine_reg_arr, regs, reg as i32); regs += 1; s(mine_reg_at, reg, regs as i32); }
                s(mine_rc, reg, rc + 1);
                s(mine_sum, reg, g(mine_sum, reg).wrapping_add(mine_term(t, w, scode, amount)));
            }
            continue;
        }
        let rd_i8 = |rl: usize| -> i32 { let p = ptr::<i8>(role(ci, c, rl)); if p.is_null() { -128 } else { g(p, r) as i32 } };
        let rd_f64 = |rl: usize| -> f64 { let p = ptr::<f64>(role(ci, c, rl)); if p.is_null() { f64::NAN } else { g(p, r) } };
        // Its owner word (a floor item given none: its cell's).
        let ow = rd_i8(R_OW);
        let wd = if ow != -128 { ow } else if scode == 0x55 && !cown.is_null() { g(cown, tu) as i32 } else { ST_OWNER_NONE };
        s(own, tu, wd);
        let ucp = ptr::<u8>(role(ci, c, R_UC));
        let ucv = if !ucp.is_null() && g(ucp, r) == 2 { 1u8 } else { 0 };
        s(uc, tu, ucv);
        if wd >= 0 && wd < 64 && scode != 0 && scode < 0x66 {
            let p = wd as usize;
            s(cnt, tu, (wd + 1) as u8);
            s(out, 16 + 4 * p, g(out, 16 + 4 * p) + 1);
            if matches!(scode, 0x33 | 0x44 | 0x55) { s(out, 17 + 4 * p, g(out, 17 + 4 * p) + 1); }
            if lab > 0 && c as i32 == lab {
                s(out, 18 + 4 * p, g(out, 18 + 4 * p) + 1);
                if ucv == 0 { s(out, 19 + 4 * p, g(out, 19 + 4 * p) + 1); }
            }
        } else {
            s(cnt, tu, 0);
        }
        s(val, tu, rd_f64(R_EN));
        let tv = match g(ci, b0 + 10) { 1 => rd_f64(R_CD), 2 => rd_f64(R_SPT), _ => 0.0 };
        s(tim, tu, if tv == tv { tv } else { 0.0 });
        // Its stationary descriptor (stationaryBrainChanged): type, base level, preferred target, effective level.
        let (sty, sn) = (ptr::<i32>(g(ci, b0 + 7)), g(ci, b0 + 8).max(0) as u32);
        let (tcol, tw) = if g(ci, b0 + 6) > 0 { (ptr::<u8>(role(ci, c, R_UTYPE)), g(ci, b0 + 6)) } else { (ptr::<u8>(role(ci, c, R_TYPE)), g(ci, b0 + 5)) };
        let id = if tcol.is_null() { 0 } else { pool_get(tcol, tw, r) };
        let ty1 = if sty.is_null() || id >= sn { 0 } else { g(sty, id as usize) };
        if scode == 0x22 && !due.is_null() && r < due_n { s(due, r, 0); }
        if ty1 <= 0 { s(brain, tu, 0); continue; }
        let lv = rd_i8(R_LEVEL);
        let base = if lv != -128 {
            clamp_level(lv, maxl).max(1)
        } else {
            let sp = ptr::<i32>(role(ci, c, R_STACKS));
            let st = if sp.is_null() { i32::MIN } else { g(sp, r) };
            if st != i32::MIN {
                let v = st.max(1) as u32;
                clamp_level(31 - v.leading_zeros() as i32 + 1, maxl).max(1)
            } else { 1 }
        };
        let el = rd_i8(R_EFFLV);
        let eff = if el != -128 { clamp_level(el, maxl).max(1) } else { base };
        let pref = scode == 0x22 && rd_i8(R_PTK) > 0;
        s(brain, tu, ty1 | (base.min(255) << 16) | (if pref { 1 << 24 } else { 0 }) | (if eff > 63 { 1 << 25 } else { 0 }) | (eff.min(63) << 26));
    }
    s(out, 0, mines as i32);
    s(out, 1, regs as i32);
    s(out, 2, 1);
}
