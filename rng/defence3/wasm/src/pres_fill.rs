//! The presentation worker's frames, slot by slot (presentation_worker.js
//! frameRange): a range's fill, its ghosts and its change marks, the fog's
//! light, units moved to other slots.
//!
//! Two memories (the presentation module, wasm/build.cjs --pres): memory 0
//! is the worker's own (the frames, its per-slot state, the tables below),
//! memory 1 the simulation's heap, read in place through the `sim_*` loads
//! (imports the build turns into loads from memory 1). Nothing is copied.
//!
//! Tables of addresses (i32 words, in memory 0): a frame's columns
//! (sim_frame.js layout: F_*), the worker's per-slot state (T_*); the
//! simulation's columns (S_*) and its presentation metadata (sim_frame.js
//! simMetaViews: M_*), addresses in memory 1. presentation_worker.js pmInit
//! checks the frame and metadata layouts.
use super::k::K;
use super::{waddr, floor};

// Loads from memory 1, the simulation's heap. Here they load memory 0 as
// stand-ins, never inlined: LLVM sees calls that only read memory, so it
// keeps everything else in registers across them (as extern calls, which
// may write anything, every loop reloaded its state after each one: ~10x
// slower). wasm/build.cjs (--pres) turns every call of them into the load
// from memory 1 and drops them; none is left in the module.
#[inline(never)] fn pres_sim_i32(a: u32) -> i32 { unsafe { *(a as usize as *const i32) } }
#[inline(never)] fn pres_sim_f32(a: u32) -> f32 { unsafe { *(a as usize as *const f32) } }
#[inline(never)] fn pres_sim_u8(a: u32) -> i32 { unsafe { *(a as usize as *const u8) as i32 } }
#[inline(never)] fn pres_sim_i8(a: u32) -> i32 { unsafe { *(a as usize as *const i8) as i32 } }
#[inline(never)] fn pres_sim_u16(a: u32) -> i32 { unsafe { *(a as usize as *const u16) as i32 } }
#[inline(never)] fn pres_sim_i16(a: u32) -> i32 { unsafe { *(a as usize as *const i16) as i32 } }
#[inline(never)] fn pres_sim_i64(a: u32) -> i64 { unsafe { core::ptr::read_unaligned(a as usize as *const i64) } }
/// A column in the simulation's memory (its byte address).
#[derive(Clone, Copy)]
struct SP(u32);
impl SP {
    #[inline(always)] unsafe fn i32(self, i: usize) -> i32 { pres_sim_i32(self.0 + 4 * i as u32) }
    #[inline(always)] unsafe fn f32(self, i: usize) -> f32 { pres_sim_f32(self.0 + 4 * i as u32) }
    #[inline(always)] unsafe fn u8(self, i: usize) -> i32 { pres_sim_u8(self.0 + i as u32) }
    #[inline(always)] unsafe fn i8(self, i: usize) -> i32 { pres_sim_i8(self.0 + i as u32) }
    #[inline(always)] unsafe fn u16(self, i: usize) -> i32 { pres_sim_u16(self.0 + 2 * i as u32) }
    #[inline(always)] unsafe fn i16(self, i: usize) -> i32 { pres_sim_i16(self.0 + 2 * i as u32) }
    /// Element i of a column of sz bytes into d (memory 0).
    #[inline(always)]
    unsafe fn copy_to(self, d: *mut u8, sz: usize, i: usize) {
        match sz {
            4 => *(d as *mut i32).add(i) = self.i32(i),
            2 => *(d as *mut i16).add(i) = self.i16(i) as i16,
            _ => *d.add(i) = self.u8(i) as u8,
        }
    }
}

// Frame columns: SIM_FRAME_F32, SIM_FRAME_I32, the order, SIM_FRAME_I16, SIM_FRAME_U8.
const F_X: usize = 0; const F_Y: usize = 1; const F_PX: usize = 2; const F_PY: usize = 3;
const F_VX: usize = 4; const F_VY: usize = 5; const F_EN: usize = 6; const F_MAXE: usize = 7;
const F_TX: usize = 8; const F_TY: usize = 9; const F_FACE: usize = 10; const F_AMT: usize = 11;
const F_PHASE: usize = 12; const F_PRATE: usize = 13; const F_LIGHT: usize = 14; const F_SIG: usize = 15;
const F_R: usize = 16; const F_CARGO: usize = 17; const F_ID: usize = 18; const F_FLAGS: usize = 19;
const F_ODEST: usize = 20; const F_OTICK: usize = 21; const F_ORD: usize = 22; const F_OWN: usize = 23;
const F_WB: usize = 24; const F_LVL: usize = 25; const F_BLVL: usize = 26; const F_TYPE: usize = 27;
const F_WTYPE: usize = 28; const F_WSTATE: usize = 29; const F_STYLE: usize = 30; const F_MODE: usize = 31;
const F_STATUS: usize = 32; const F_FLASH: usize = 33; const F_CMD: usize = 34; const F_VIS: usize = 35;
#[inline(always)]
fn fsize(c: usize) -> usize { if c < 23 { 4 } else if c < 31 { 2 } else { 1 } }
// Metadata columns: SIM_META_I32, SIM_META_F32, SIM_META_I16, SIM_META_U8.
const M_ID: usize = 0; const M_FLAGS: usize = 1;
// (Lists as packed constants, 6 bits an entry, ten a 64-bit word: the module
// may hold no data segments, and a match became a lookup table in its data.)
#[inline(always)]
fn pk(w0: u64, w1: u64, w2: u64, w3: u64, i: usize) -> usize {
    let w = if i < 10 { w0 } else if i < 20 { w1 } else if i < 30 { w2 } else { w3 };
    ((w >> (6 * (i % 10))) & 63) as usize
}
// (Frame column, metadata column) i of META_COPY's 12.
#[inline(always)]
fn meta_copy(i: usize) -> (usize, usize) {
    (pk(0x2484478d879d71b, 0x554, 0x0, 0x0, i), pk(0x1c614434c2ca248, 0xc2, 0x0, 0x0, i))
}
// FILL_COLS (21), then STAMP_COPY's others (13 more).
const FILL_N: usize = 21; const STAMP_N: usize = 34;
#[inline(always)]
fn fill_col(i: usize) -> usize { pk(0x8901971440c2040, 0x30a2e07ce4e1699, 0x4478d879d71b48d, 0x554248, i) }
// The simulation's columns (its types: sim_unit_state.js).
const S_ID: usize = 0; const S_LIVE: usize = 1; const S_DEAD: usize = 2; const S_PVAT: usize = 3; const S_VX: usize = 4;
const S_VY: usize = 5; const S_AF: usize = 6; const S_STIX: usize = 7; const S_WTC: usize = 8; const S_CM: usize = 9;
const S_EN: usize = 10; const S_OWN: usize = 11; const S_CMD: usize = 12; const S_PVOD: usize = 13; const S_R: usize = 14;
const S_ELVL: usize = 15; const S_ULVL: usize = 16; const S_CMT: usize = 17;
// The status records' timers (Uint16, by record).
const S_BU: usize = 18; const S_PO: usize = 19; const S_FR: usize = 20; const S_WE: usize = 21; const S_SA: usize = 22;
const S_WA: usize = 23; const S_TH: usize = 24;
// The motion snapshot (Int32 eighths of a pixel): x, y, the tick before's.
const S_MX: usize = 25; const S_MY: usize = 26; const S_MPX: usize = 27; const S_MPY: usize = 28;
// The worker's per-slot state.
const T_LAST: usize = 0; const T_VX: usize = 1; const T_VY: usize = 2; const T_VID: usize = 3; const T_FA: usize = 4;
const T_FID: usize = 5; const T_FVX: usize = 6; const T_FVY: usize = 7; const T_FULL: usize = 8; const T_EASE: usize = 9;
const T_GX: usize = 10; const T_GY: usize = 11; const T_GID: usize = 12; const T_STAMPS: usize = 13;
// The facing's held turn (p_facing): the wanted direction a big turn waits on, and for how many builds.
const T_FPW: usize = 14; const T_FPN: usize = 15;

// Flags (sim_frame.js SIM_UF_*).
const UF_BURNING: i32 = 16; const UF_POISONED: i32 = 32; const UF_FROZEN: i32 = 64; const UF_WET: i32 = 128;
const UF_SANDY: i32 = 256; const UF_WATCHED: i32 = 512; const UF_HIDDEN: i32 = 1024; const UF_TRANSFER: i32 = 8192;
const UF_GHOST: i32 = 65536;
const FILL_STATUS: i32 = UF_BURNING | UF_POISONED | UF_FROZEN | UF_WET | UF_SANDY | UF_WATCHED | UF_HIDDEN | UF_TRANSFER;
// presentation_worker.js constants.
const VIS_REST: f64 = 0.02; const VIS_LAG: f64 = 64.0;
const FACE_MIN_SPEED: f64 = 0.2; const FACE_DEAD: f64 = 0.04;
// A turn of more than FACE_HOLD_ANGLE (46 degrees) waits until the same direction (within FACE_SAME) has been wanted
// FACE_HOLD builds in a row. A unit pressed in a crowd steps back and forth, or around a short cycle, a few pixels a
// step: its smoothed movement swung the model through half a turn and back every tick (the "spinning" of stuck
// units). Measured on the 2026-11-21 scene (tests/worker-crowd-probe.cjs, turns of 0.3 rad and more reversed the next
// build, a thousand unit-builds): one base tick a step 1.5 -> 0, four 11.5 -> 2.4; steady movers' mean lag behind
// their heading 0.19 -> 0.22 rad, 0.029 -> 0.041.
const FACE_HOLD_ANGLE: f32 = 0.8; const FACE_SAME: f32 = 0.6; const FACE_HOLD: u8 = 2;
const PI: f64 = 3.141592653589793; const TAU: f64 = PI * 2.0; const INV_TAU: f64 = 1.0 / TAU;
const BLOCK: usize = 256;
// The change marks' blocks (presentation_worker.js DIRTY_BLOCK): MARK_SUB to a BLOCK. A battle changes a few units' energy,
// flags, ids, animation in nearly every block of 256 (~5k a tick over ~740 blocks), so each such column was uploaded
// whole: ~8 MB a tick for ~1.8 MB changed (2026-11-23).
const MARK: usize = 64; const MARK_SUB: usize = BLOCK / MARK;
// DIRTY_COLS (17), and the column each is marked by (DIRTY_FROM). (16: maxEnergy, for the 2D view's unit bars,
// renderer3d.js drawUnitBars.)
const DIRTY_N: usize = 17;
#[inline(always)]
fn dirty_from(i: usize) -> usize { pk(0x6d24d71900c2040, 0x77df8e184a, 0x0, 0x0, i) }
// (DIRTY_COLS' metadata columns: type, vision and maxEnergy.)
#[inline(always)]
fn dirty_meta(i: usize) -> bool { i == 9 || i == 13 || i == 16 }
const DIRTY_ID: usize = 8;

/// A table of addresses (none: null).
#[derive(Clone, Copy)]
struct Tab(*const i32);
impl Tab {
    /// Column i in memory 0.
    #[inline(always)]
    unsafe fn p<T>(&self, i: usize) -> *mut T { waddr(*self.0.add(i) as u32) as *mut T }
    /// Column i in memory 1 (the simulation's).
    #[inline(always)]
    unsafe fn s(&self, i: usize) -> SP { SP(*self.0.add(i) as u32) }
    #[inline(always)]
    fn none(&self) -> bool { self.0.is_null() }
}
unsafe fn tab(k: &K, i: usize) -> Tab {
    Tab(if k.raw(i) == 0 { core::ptr::null() } else { k.p::<i32>(i) as *const i32 })
}
#[inline(always)]
unsafe fn copy_el(d: *mut u8, s: *const u8, sz: usize, i: usize) {
    match sz {
        4 => *(d as *mut u32).add(i) = *(s as *const u32).add(i),
        2 => *(d as *mut u16).add(i) = *(s as *const u16).add(i),
        _ => *d.add(i) = *s.add(i),
    }
}
#[inline(always)]
unsafe fn differs(a: *const u8, q: *const u8, sz: usize, i: usize) -> bool {
    match sz {
        4 => *(a as *const u32).add(i) != *(q as *const u32).add(i),
        2 => *(a as *const u16).add(i) != *(q as *const u16).add(i),
        _ => *a.add(i) != *q.add(i),
    }
}
// JavaScript's Math.round (halves up).
#[inline(always)]
fn js_round(x: f64) -> f64 { let r = floor(x); if x - r >= 0.5 { r + 1.0 } else { r } }
// presentation_worker.js's old fastAtan2: atan2 within ~1e-5 rad.
fn fast_atan2(y: f64, x: f64) -> f64 {
    let ax = if x < 0.0 { -x } else { x };
    let ay = if y < 0.0 { -y } else { y };
    let (mx, mn) = if ax > ay { (ax, ay) } else { (ay, ax) };
    if mx == 0.0 { return 0.0; }
    let a = mn / mx; let z = a * a;
    let mut r = (((((-0.0117212 * z + 0.05265332) * z - 0.11643287) * z + 0.19354346) * z - 0.33262347) * z + 0.99997726) * a;
    if ay > ax { r = 1.5707963267948966 - r; }
    if x < 0.0 { r = 3.141592653589793 - r; }
    if y < 0.0 { -r } else { r }
}
// A slot's position in the snapshot, in pixels (as Float32).
#[inline(always)]
unsafe fn pos(a: SP, s: usize) -> f32 { (a.i32(s) as f64 * 0.125) as f32 }

/// A range of a frame: kernels in turn (presentation_worker.js runRange):
/// k_pres_select (which slots, the copy forward), k_pres_p0..p9 (the
/// filled slots, pass by pass), k_pres_finish (the order), k_pres_tail
/// (ghosts, change marks). (As one function, V8 compiled the passes ~10x
/// slower than each alone.) All read the same argument block:
/// Arrays: 0 frame, 1 last frame (or none), 2 simulation columns, 3
/// metadata, 4 state (tables); 5 fill list, 6 copy list (i32), 7 blocks
/// filled (u8), 8 out (i32: count, changed, by marks, filled), 9 the
/// fog's light (f32, the ghosts' grid; or none).
/// P: 0 s0, 1 s1, 2 nn, 3 n, 4 player, 5 areaUnit, 6 metaCopy, 7 mode (0
/// whole, 1 by changes, 2 by the simulation's marks), 8 seq, 9 bseq, 10 K,
/// 11 phase, 12 ta, 13 visFollow, 14 visTurn, 15 faceVel, 16 lightFull,
/// 17 (unused), 18 has cmMode, 19 has pvOD, 20 ghosts, 21 gw, 22 gh, 23
/// tile, 24 marks, 25 pn, 26 nb, 27 the last fill on this thread was by
/// marks (a range with no slots keeps it).
// (The range: s0, s1 (clamped to nn), the unclamped end, n, mode.)
#[inline(always)]
unsafe fn range_of(k: &K) -> (usize, usize, usize, usize, i32) {
    let s0 = k.i(0).max(0) as usize; let js1 = k.i(1).max(0) as usize;
    (s0, js1.min(k.i(2).max(0) as usize), js1, k.i(3).max(0) as usize, k.i(7))
}
#[no_mangle]
pub unsafe extern "C" fn k_pres_select(a: u32, _: i32) {
    let k = K::new(waddr(a) as *const i32);
    let (f, pf, c, m, t) = (tab(&k, 0), tab(&k, 1), tab(&k, 2), tab(&k, 3), tab(&k, 4));
    let (al, cl, bk, out) = (k.p::<i32>(5), k.p::<i32>(6), k.p::<u8>(7), k.p::<i32>(8));
    let (s0, s1, js1, n, mode) = range_of(&k);
    if s0 < s1 {
        let (count, changed, na, nl) = select(&k, f, pf, c, m, t, al, cl, bk, s0, s1, n, mode);
        *out = count as i32; *out.add(1) = changed as i32; *out.add(2) = (mode == 2) as i32; *out.add(3) = na as i32;
        *out.add(4) = nl as i32; *out.add(5) = 0;
    } else {
        if mode != 0 { core::ptr::write_bytes(bk, 0, (js1.max(s0) - s0 + BLOCK - 1) / BLOCK + 1); }
        *out = 0; *out.add(1) = 0; *out.add(2) = (k.i(27) != 0) as i32; *out.add(3) = 0; *out.add(4) = 0; *out.add(5) = 0;
    }
}
// The passes' arguments, or none (no slots in the range).
#[inline(always)]
unsafe fn passes_of(k: &K) -> Option<Fl> {
    let (s0, s1, _, n, mode) = range_of(k);
    if s0 >= s1 { return None; }
    let (f, c, m, t) = (tab(k, 0), tab(k, 2), tab(k, 3), tab(k, 4));
    Some(Fl { f, c, m, t, al: k.p::<i32>(5), na: *k.p::<i32>(8).add(3) as usize, fid: f.p::<i32>(F_ID), es: t.p::<u8>(T_EASE),
        mx: c.s(S_MX), my: c.s(S_MY), n, s0, s1, stamped: mode == 2, has_cm: k.i(18) != 0 })
}
#[no_mangle] pub unsafe extern "C" fn k_pres_p0(a: u32, _: i32) { let k = K::new(waddr(a) as *const i32); if let Some(x) = passes_of(&k) { p_motion(&k, x); } }
#[no_mangle] pub unsafe extern "C" fn k_pres_p1(a: u32, _: i32) { let k = K::new(waddr(a) as *const i32); if let Some(x) = passes_of(&k) { p_velocity(&k, x); } }
#[no_mangle] pub unsafe extern "C" fn k_pres_p2(a: u32, _: i32) { let k = K::new(waddr(a) as *const i32); if let Some(x) = passes_of(&k) { p_meta(&k, x); } }
#[no_mangle] pub unsafe extern "C" fn k_pres_p3(a: u32, _: i32) { let k = K::new(waddr(a) as *const i32); if let Some(x) = passes_of(&k) { p_order_dest(&k, x); } }
#[no_mangle] pub unsafe extern "C" fn k_pres_p4(a: u32, _: i32) { let k = K::new(waddr(a) as *const i32); if let Some(x) = passes_of(&k) { p_columns(&k, x); } }
#[no_mangle] pub unsafe extern "C" fn k_pres_p5(a: u32, _: i32) { let k = K::new(waddr(a) as *const i32); if let Some(x) = passes_of(&k) { p_flags(&k, x); } }
#[no_mangle] pub unsafe extern "C" fn k_pres_p6(a: u32, _: i32) { let k = K::new(waddr(a) as *const i32); if let Some(x) = passes_of(&k) { p_light(&k, x); } }
#[no_mangle] pub unsafe extern "C" fn k_pres_p7(a: u32, _: i32) { let k = K::new(waddr(a) as *const i32); if let Some(x) = passes_of(&k) { p_mode(&k, x); } }
#[no_mangle] pub unsafe extern "C" fn k_pres_p8(a: u32, _: i32) { let k = K::new(waddr(a) as *const i32); if let Some(x) = passes_of(&k) { p_facing(&k, x); } }
#[no_mangle] pub unsafe extern "C" fn k_pres_p9(a: u32, _: i32) { let k = K::new(waddr(a) as *const i32); if let Some(x) = passes_of(&k) { p_phase(&k, x); } }
// A slot dropped by finish: added to the range's list of changed slots (it may be there already: the page skips a
// repeat), or the list marked incomplete when the range's room is used up.
#[inline(always)]
unsafe fn drop_listed(k: &K, out: *mut i32, s: usize, s0: usize, s1: usize) {
    let nl = *out.add(4) as usize;
    if k.raw(13) != 0 && nl < s1 - s0 { *k.p::<i32>(13).add(s0 + nl) = s as i32; *out.add(4) = (nl + 1) as i32; } else { *out.add(5) = 1; }
}
/// The range's order: units the simulation recycled during the fill dropped
/// (not shown with another unit's metadata); by marks, the listed slots.
#[no_mangle]
pub unsafe extern "C" fn k_pres_finish(a: u32, _: i32) {
    let k = K::new(waddr(a) as *const i32);
    let (s0, s1, _, _, mode) = range_of(&k);
    if s0 >= s1 { return; }
    let (f, c, m, t, al, out) = (tab(&k, 0), tab(&k, 2), tab(&k, 3), tab(&k, 4), k.p::<i32>(5), k.p::<i32>(8));
    let (fid, ford, l) = (f.p::<i32>(F_ID), f.p::<i32>(F_ORD), t.p::<i32>(T_LAST));
    let (cid, cdead, mid) = (c.s(S_ID), c.s(S_DEAD), m.s(M_ID));
    let (mut count, mut changed, na) = (*out as usize, *out.add(1) != 0, *out.add(3) as usize);
    if mode == 0 { let d = f.p::<f32>(F_SIG); for s in s0..s1 { *d.add(s) = 0.0; } }
    if mode == 2 {
        for i in 0..na {
            let s = *al.add(i) as usize; let id = *fid.add(s);
            if id >= 0 && (cid.i32(s) != id || mid.i32(s) != id || cdead.u8(s) != 0) { *fid.add(s) = -1; *l.add(s) = -1; changed = true; drop_listed(&k, out, s, s0, s1); }
        }
        for s in s0..s1 { if *fid.add(s) >= 0 { *ford.add(s0 + count) = s as i32; count += 1; } }
    } else {
        for q in s0..s0 + count {
            let s = *ford.add(q) as usize; let id = *fid.add(s);
            if cid.i32(s) != id || mid.i32(s) != id || cdead.u8(s) != 0 { *fid.add(s) = -1; *l.add(s) = -1; changed = true; drop_listed(&k, out, s, s0, s1); }
        }
        if changed {
            let mut j = s0;
            for q in s0..s0 + count { let s = *ford.add(q); if *fid.add(s as usize) >= 0 { *ford.add(j) = s; j += 1; } }
            count = j - s0;
        }
    }
    *out = count as i32; *out.add(1) = changed as i32;
}
/// The range's ghosts and change marks.
#[no_mangle]
pub unsafe extern "C" fn k_pres_tail(a: u32, _: i32) {
    let k = K::new(waddr(a) as *const i32);
    let (s0, s1, js1, n, mode) = range_of(&k);
    let (f, pf, t, al, bk, out) = (tab(&k, 0), tab(&k, 1), tab(&k, 4), k.p::<i32>(5), k.p::<u8>(7), k.p::<i32>(8));
    if k.i(20) != 0 && s0 < s1 && k.raw(9) != 0 {
        ghosts(f, t, k.p::<f32>(9), s0, s1, k.i(21).max(1) as usize, k.i(22).max(1) as usize, k.f(23), k.i(4));
    }
    // (Each mark block's box of its live units' places, both tick ends, world pixels: argument 14, when given;
    // renderer3d.js uploads the changed blocks near the view by them.)
    let bx = if k.raw(14) != 0 { k.p::<f32>(14) } else { core::ptr::null_mut() };
    if k.i(24) != 0 && !pf.none() {
        let (b0, b1) = (s0 / BLOCK, (js1 + BLOCK - 1) / BLOCK);
        let (seq, nb, pn) = (k.i(8), k.i(26).max(0) as usize, k.i(25).max(0) as usize);
        let st = t.p::<i32>(T_STAMPS);
        // (By the simulation's marks too: the blocks the fill wrote, whole, by
        // v128 (slots not listed are the last frame's); was slot by slot.)
        let act = if mode != 0 && s0 < s1 { bk } else { core::ptr::null_mut() };
        marks_range(f, pf, n, pn, b0, b1, seq, st, nb, act, k.i(6) != 0, bx);
        let _ = al;
    } else if !bx.is_null() && s0 < js1 {
        // (No last frame to compare with: every block's box.)
        let (b0, b1) = (s0 / BLOCK, (js1 + BLOCK - 1) / BLOCK);
        for b in b0 * MARK_SUB..b1 * MARK_SUB { block_box(f, n, b, bx); }
    }
    if k.i(32) != 0 && s0 < s1 && k.raw(10) != 0 {
        bucket_recs(f.p::<i32>(F_ID), f.p::<f32>(F_X), f.p::<f32>(F_Y), f.p::<f32>(F_PX), f.p::<f32>(F_PY), k.p::<u32>(10), k.p::<f32>(11), k.p::<f32>(12), s0, s1, k.i(28).max(1), k.i(29).max(1), k.f(30), k.i(31) != 0);
    }
}

// The camera buckets' record of each unit of slots s0..s1 (pres.rs
// k_pres_bucket_part reads it by the id order): its cell << 1 | moved, its
// largest move (tiles, f32); the positions for the next frame. By slot
// here, where the columns stream: by the order every column read was a
// miss (the slots of the id order are random).
#[inline(never)]
unsafe fn bucket_recs(fid: *const i32, x: *const f32, y: *const f32, px: *const f32, py: *const f32, rec: *mut u32, prx: *mut f32, pry: *mut f32,
                      s0: usize, s1: usize, cols: i32, rows: i32, tile: f64, ready: bool) {
    let inv_cell = 1.0 / (tile * 16.0);
    let inv_tile = 1.0 / tile;
    for s in s0..s1 {
        if *fid.add(s) < 0 { continue; }
        let (xf, yf) = (*x.add(s), *y.add(s));
        let (xd, yd) = (xf as f64, yf as f64);
        let bx = (floor(xd * inv_cell) as i32).min(cols - 1).max(0);
        let by = (floor(yd * inv_cell) as i32).min(rows - 1).max(0);
        let dist = (*px.add(s) as f64 - xd).abs().max((*py.add(s) as f64 - yd).abs()) * inv_tile;
        let moved = dist > 0.0 || (ready && (*prx.add(s) != xf || *pry.add(s) != yf));
        *rec.add(2 * s) = ((by * cols + bx) as u32) << 1 | moved as u32;
        *(rec.add(2 * s + 1) as *mut f32) = dist as f32;
        *prx.add(s) = xf; *pry.add(s) = yf;
    }
}
/// The camera buckets' records of slots s0..s1 (bucket_recs) of a frame
/// made outside the ranges (frames made by hand: tests/present-pm.cjs).
/// Arrays: 0 id, 1 x, 2 y, 3 px, 4 py (by slot), 5 records, 6 prev x, 7
/// prev y. P: 0 s0, 1 s1, 2 columns, 3 rows, 4 tile, 5 previous ready.
#[no_mangle]
pub unsafe extern "C" fn k_pres_bucket_recs(a: u32, _: i32) {
    let k = K::new(waddr(a) as *const i32);
    bucket_recs(k.p::<i32>(0), k.p::<f32>(1), k.p::<f32>(2), k.p::<f32>(3), k.p::<f32>(4), k.p::<u32>(5), k.p::<f32>(6), k.p::<f32>(7),
        k.i(0).max(0) as usize, k.i(1).max(0) as usize, k.i(2).max(1), k.i(3).max(1), k.f(4), k.i(5) != 0);
}
// Which of slots s0..s1 are filled, the others copied forward: returns
// (count listed from F.order[s0], changed, filled).
#[allow(clippy::too_many_arguments)]
#[inline(always)]
unsafe fn select(k: &K, f: Tab, pf: Tab, c: Tab, m: Tab, t: Tab, al: *mut i32, cl: *mut i32, bk: *mut u8,
               s0: usize, s1: usize, n: usize, mode: i32) -> (usize, bool, usize, usize) {
    let fid = f.p::<i32>(F_ID); let ford = f.p::<i32>(F_ORD);
    let cid = c.s(S_ID); let clive = c.s(S_LIVE); let cdead = c.s(S_DEAD);
    let mid = m.s(M_ID); let l = t.p::<i32>(T_LAST);
    let fa = t.p::<i32>(T_FULL); let es = t.p::<u8>(T_EASE);
    let (mx, my) = (c.s(S_MX), c.s(S_MY));
    let has_cm = k.i(18) != 0;
    let seq = k.i(8); let bseq = k.i(9); let kk = k.i(10).max(1) as usize; let ph = k.i(11).max(0) as usize;
    let (mut count, mut changed, mut na, mut nc) = (0usize, false, 0usize, 0usize);
    // (The slots whose id changed, in order, from s0 in the frame's list (P 13; none: 0).)
    let lst = if k.raw(13) != 0 { k.p::<i32>(13) } else { core::ptr::null_mut() };
    let mut nl = 0usize;
    let nbk = (s1 - s0 + BLOCK - 1) / BLOCK + 1;
    if mode == 0 {
        for s in s0..s1 {
            let id = cid.i32(s);
            *al.add(na) = s as i32; na += 1;
            if clive.u8(s) == 0 || cdead.u8(s) != 0 || mid.i32(s) != id {
                *fid.add(s) = -1;
                if *l.add(s) != -1 { changed = true; *l.add(s) = -1; if !lst.is_null() { *lst.add(s0 + nl) = s as i32; nl += 1; } }
                continue;
            }
            *fid.add(s) = id; *ford.add(s0 + count) = s as i32; count += 1;
            if *l.add(s) != id { changed = true; *l.add(s) = id; if !lst.is_null() { *lst.add(s0 + nl) = s as i32; nl += 1; } }
        }
        core::ptr::write_bytes(bk, 1, nbk);
        for s in s0..s1 { *fa.add(s) = seq; }
    } else if mode == 2 {
        let ca = c.s(S_PVAT); let ta = k.i(12);
        core::ptr::write_bytes(bk, 0, nbk);
        for s in s0..s1 {
            let mm = mid.i32(s);
            if ca.i32(s) > ta || *es.add(s) != 0 || (mm != *l.add(s) && mm == cid.i32(s)) || ((s >> 8) % kk) == ph {
                *al.add(na) = s as i32; na += 1; *fa.add(s) = seq; *bk.add((s - s0) / BLOCK) = 1;
                let id = cid.i32(s);
                if clive.u8(s) == 0 || cdead.u8(s) != 0 || mm != id { *fid.add(s) = -1; if *l.add(s) != -1 { changed = true; *l.add(s) = -1; if !lst.is_null() { *lst.add(s0 + nl) = s as i32; nl += 1; } } }
                else { *fid.add(s) = id; if *l.add(s) != id { changed = true; *l.add(s) = id; if !lst.is_null() { *lst.add(s0 + nl) = s as i32; nl += 1; } } }
            } else if *fa.add(s) > bseq { *cl.add(nc) = s as i32; nc += 1; }
        }
        for ci in 0..STAMP_N {
            let col = fill_col(ci);
            let (d, sp, sz) = (f.p::<u8>(col), pf.p::<u8>(col), fsize(col));
            for i in 0..nc { copy_el(d, sp, sz, *cl.add(i) as usize); }
        }
    } else {
        let (vx_, vy_, vi) = (t.p::<f32>(T_VX), t.p::<f32>(T_VY), t.p::<i32>(T_VID));
        let (cvx, cvy, af, on, tc, cm) = (c.s(S_VX), c.s(S_VY), c.s(S_AF), c.s(S_STIX), c.s(S_WTC), c.s(S_CM));
        let (pfl_, pfla, pvx, pvy, pen, pow, pcm) = (pf.p::<u8>(F_FLASH), pf.p::<i32>(F_FLAGS), pf.p::<f32>(F_VX), pf.p::<f32>(F_VY), pf.p::<f32>(F_EN), pf.p::<i16>(F_OWN), pf.p::<u8>(F_CMD));
        let (cen, cow, ccm) = (c.s(S_EN), c.s(S_OWN), c.s(S_CMD));
        core::ptr::write_bytes(bk, 0, nbk);
        for s in s0..s1 {
            let id = cid.i32(s);
            if clive.u8(s) == 0 || cdead.u8(s) != 0 || mid.i32(s) != id {
                *fid.add(s) = -1;
                if *l.add(s) != -1 { changed = true; *l.add(s) = -1; if !lst.is_null() { *lst.add(s0 + nl) = s as i32; nl += 1; } *al.add(na) = s as i32; na += 1; *bk.add((s - s0) / BLOCK) = 1; *fa.add(s) = seq; }
                else if *fa.add(s) > bseq { *cl.add(nc) = s as i32; nc += 1; }
                continue;
            }
            *fid.add(s) = id; *ford.add(s0 + count) = s as i32; count += 1;
            let mut act = *l.add(s) != id;
            if act { changed = true; *l.add(s) = id; if !lst.is_null() { *lst.add(s0 + nl) = s as i32; nl += 1; } }
            else {
                act = *vi.add(s) != id || *vx_.add(s) != pos(mx, s) || *vy_.add(s) != pos(my, s)
                    || cvx.f32(s) != 0.0 || cvy.f32(s) != 0.0 || *pvx.add(s) != 0.0 || *pvy.add(s) != 0.0
                    || af.u8(s) > 0 || *pfl_.add(s) > 0 || on.i32(s) != 0 || tc.u16(s) > 0
                    || (*pfla.add(s) & FILL_STATUS) != 0 || cen.f32(s) != *pen.add(s) || cow.i8(s) != *pow.add(s) as i32
                    || ccm.u8(s) != *pcm.add(s) as i32 || (has_cm && (cm.u8(s) & 4) != 0) || ((s >> 8) % kk) == ph;
            }
            if act { *al.add(na) = s as i32; na += 1; *fa.add(s) = seq; *bk.add((s - s0) / BLOCK) = 1; }
            else if *fa.add(s) > bseq { *cl.add(nc) = s as i32; nc += 1; }
        }
        for ci in 0..FILL_N {
            let col = fill_col(ci);
            let (d, sp, sz) = (f.p::<u8>(col), pf.p::<u8>(col), fsize(col));
            for i in 0..nc { copy_el(d, sp, sz, *cl.add(i) as usize); }
        }
    }
    let _ = (es, mx, my, has_cm, fid);
    (count, changed, na, nl)
}

// A fill's slots and tables, for its passes.
#[derive(Clone, Copy)]
struct Fl { f: Tab, c: Tab, m: Tab, t: Tab, al: *mut i32, na: usize, fid: *mut i32, es: *mut u8, mx: SP, my: SP, n: usize, s0: usize, s1: usize, stamped: bool, has_cm: bool }
const JUMP_MIN: f64 = 96.0;
const JUMP_FAR: f64 = 384.0;
// Motion, smoothed for the eye: each unit drawn moving from where it was
// drawn last toward visFollow of the way to the simulation's place (the
// rest of the way at most VIS_LAG behind); new to its slot or hidden by
// a teleport, its simulation segment.
#[inline(never)]
unsafe fn p_motion(k: &K, x: Fl) {
    let Fl { f, c, m, t, al, na, fid, es, mx, my, n, s0, s1, stamped, has_cm } = x;
    let _ = (&f, &c, &m, &t, &al, &na, &fid, &es, &mx, &my, &n, &s0, &s1, &stamped, &has_cm, &k);
        let (dx, dy, dpx, dpy) = (f.p::<f32>(F_X), f.p::<f32>(F_Y), f.p::<f32>(F_PX), f.p::<f32>(F_PY));
        let (vx_, vy_, vi) = (t.p::<f32>(T_VX), t.p::<f32>(T_VY), t.p::<i32>(T_VID));
        let (ht, hx) = (c.s(S_TH), c.s(S_STIX));
        let (mpx, mpy) = (c.s(S_MPX), c.s(S_MPY));
        let follow0 = k.f(13);
        for i in 0..na {
            let s = *al.add(i) as usize; let id = *fid.add(s);
            if id < 0 { *vi.add(s) = -1; *es.add(s) = 0; continue; }
            let h = ht.u16(hx.i32(s) as usize);
            let (x, y) = (pos(mx, s), pos(my, s));
            let (ox, oy) = (*vx_.add(s), *vy_.add(s));
            let gap = (x as f64 - ox as f64).abs() + (y as f64 - oy as f64).abs();
            // (Out of a cloud portal, mv.rs mv_portals: far from where it was drawn, its step no way at all (its last
            // position its position), or further than any walk between two fills: it stands there, not drawn across the map.)
            let jumped = gap > JUMP_MIN && (gap > JUMP_FAR || (pos(mpx, s) == x && pos(mpy, s) == y));
            if *vi.add(s) != id || h > 0 || jumped {
                *dpx.add(s) = if h > 0 || jumped { x } else { pos(mpx, s) };
                *dpy.add(s) = if h > 0 || jumped { y } else { pos(mpy, s) };
                *dx.add(s) = x; *dy.add(s) = y; *vx_.add(s) = x; *vy_.add(s) = y; *vi.add(s) = id; *es.add(s) &= !1; continue;
            }
            if gap < VIS_REST { *dpx.add(s) = x; *dpy.add(s) = y; *dx.add(s) = x; *dy.add(s) = y; *vx_.add(s) = x; *vy_.add(s) = y; *es.add(s) &= !1; continue; }
            let follow = if gap > VIS_LAG { follow0.max(1.0 - VIS_LAG / gap) } else { follow0 };
            let nx = (ox as f64 + (x as f64 - ox as f64) * follow) as f32;
            let ny = (oy as f64 + (y as f64 - oy as f64) * follow) as f32;
            *dpx.add(s) = ox; *dpy.add(s) = oy; *dx.add(s) = nx; *dy.add(s) = ny; *vx_.add(s) = nx; *vy_.add(s) = ny;
            *es.add(s) |= 1;
        }
}
#[inline(never)]
unsafe fn p_velocity(k: &K, x: Fl) {
    let Fl { f, c, m, t, al, na, fid, es, mx, my, n, s0, s1, stamped, has_cm } = x;
    let _ = (&f, &c, &m, &t, &al, &na, &fid, &es, &mx, &my, &n, &s0, &s1, &stamped, &has_cm, &k);
        let (dvx, dvy, svx, svy) = (f.p::<f32>(F_VX), f.p::<f32>(F_VY), c.s(S_VX), c.s(S_VY));
        for i in 0..na { let s = *al.add(i) as usize; *dvx.add(s) = svx.f32(s); *dvy.add(s) = svy.f32(s); }
}
// Metadata: by slot when filled by marks, else the range whole when it changed.
#[inline(never)]
unsafe fn p_meta(k: &K, x: Fl) {
    let Fl { f, c, m, t, al, na, fid, es, mx, my, n, s0, s1, stamped, has_cm } = x;
    let _ = (&f, &c, &m, &t, &al, &na, &fid, &es, &mx, &my, &n, &s0, &s1, &stamped, &has_cm, &k);
        if stamped {
            for mi in 0..12 {
                let (fc, mc) = meta_copy(mi);
                let (d, sp, sz) = (f.p::<u8>(fc), m.s(mc), fsize(fc));
                for i in 0..na { sp.copy_to(d, sz, *al.add(i) as usize); }
            }
        } else if k.i(6) != 0 {
            for mi in 0..12 {
                let (fc, mc) = meta_copy(mi);
                let (d, sp, sz) = (f.p::<u8>(fc), m.s(mc), fsize(fc));
                for s in s0..s1 { sp.copy_to(d, sz, s); }
            }
        }
}
// (The order destinations: the units' column, made each tick by the marks kernel.)
#[inline(never)]
unsafe fn p_order_dest(k: &K, x: Fl) {
    let Fl { f, c, m, t, al, na, fid, es, mx, my, n, s0, s1, stamped, has_cm } = x;
    let _ = (&f, &c, &m, &t, &al, &na, &fid, &es, &mx, &my, &n, &s0, &s1, &stamped, &has_cm, &k);
        if k.i(19) != 0 {
            let (d, sp) = (f.p::<i32>(F_ODEST), c.s(S_PVOD));
            if stamped { for i in 0..na { let s = *al.add(i) as usize; *d.add(s) = sp.i32(s); } }
            else { for s in s0..s1 { *d.add(s) = sp.i32(s); } }
        }
}
#[inline(never)]
unsafe fn p_columns(k: &K, x: Fl) {
    let Fl { f, c, m, t, al, na, fid, es, mx, my, n, s0, s1, stamped, has_cm } = x;
    let _ = (&f, &c, &m, &t, &al, &na, &fid, &es, &mx, &my, &n, &s0, &s1, &stamped, &has_cm, &k);
        let (fo, so) = (f.p::<i16>(F_OWN), c.s(S_OWN));
        let (fe, se) = (f.p::<f32>(F_EN), c.s(S_EN));
        let (fr, sr) = (f.p::<f32>(F_R), c.s(S_R));
        let (fc, sc) = (f.p::<u8>(F_CMD), c.s(S_CMD));
        let (fl, sl) = (f.p::<i16>(F_LVL), c.s(S_ELVL));
        let (fb, sb) = (f.p::<i16>(F_BLVL), c.s(S_ULVL));
        let (ff, sf) = (f.p::<u8>(F_FLASH), c.s(S_AF));
        for i in 0..na {
            let s = *al.add(i) as usize;
            *fo.add(s) = so.i8(s) as i16; *fe.add(s) = se.f32(s); *fr.add(s) = sr.f32(s); *fc.add(s) = sc.u8(s) as u8;
            // (Levels: Int8, 0 not set; -1 in the frame below 0.)
            let v = sl.i8(s); *fl.add(s) = if v >= 0 { v as i16 } else { -1 };
            let v = sb.i8(s); *fb.add(s) = if v >= 0 { v as i16 } else { -1 };
            *ff.add(s) = sf.u8(s) as u8;
        }
}
#[inline(never)]
unsafe fn p_flags(k: &K, x: Fl) {
    let Fl { f, c, m, t, al, na, fid, es, mx, my, n, s0, s1, stamped, has_cm } = x;
    let _ = (&f, &c, &m, &t, &al, &na, &fid, &es, &mx, &my, &n, &s0, &s1, &stamped, &has_cm, &k);
        // Flags: the metadata's, the transfer cooldown, the status records' timers.
        let (d, mf) = (f.p::<i32>(F_FLAGS), m.s(M_FLAGS));
        let (bu, po, fr, we, sa, wa, th) = (c.s(S_BU), c.s(S_PO), c.s(S_FR), c.s(S_WE), c.s(S_SA), c.s(S_WA), c.s(S_TH));
        let (tc, on) = (c.s(S_WTC), c.s(S_STIX));
        for i in 0..na {
            let s = *al.add(i) as usize; let r = on.i32(s) as usize;
            let mut v = mf.i32(s) | if tc.u16(s) > 0 { UF_TRANSFER } else { 0 };
            if r != 0 {
                if bu.u16(r) > 0 { v |= UF_BURNING; } if po.u16(r) > 0 { v |= UF_POISONED; } if fr.u16(r) > 0 { v |= UF_FROZEN; }
                if we.u16(r) > 0 { v |= UF_WET; } if sa.u16(r) > 0 { v |= UF_SANDY; } if wa.u16(r) > 0 { v |= UF_WATCHED; }
                if th.u16(r) > 0 { v |= UF_HIDDEN; }
            }
            *d.add(s) = v;
        }
}
#[inline(never)]
unsafe fn p_light(k: &K, x: Fl) {
    let Fl { f, c, m, t, al, na, fid, es, mx, my, n, s0, s1, stamped, has_cm } = x;
    let _ = (&f, &c, &m, &t, &al, &na, &fid, &es, &mx, &my, &n, &s0, &s1, &stamped, &has_cm, &k);
        // The light a unit is drawn with at least: the full for a light
        // source of the viewing player (its own, or one it watches).
        let (d, o, wb, vis) = (f.p::<f32>(F_LIGHT), f.p::<i16>(F_OWN), f.p::<i16>(F_WB), f.p::<u8>(F_VIS));
        let (wa, on) = (c.s(S_WA), c.s(S_STIX));
        let (player, au, full) = (k.i(4), k.f(5), k.f(16));
        for i in 0..na {
            let s = *al.add(i) as usize; let r = on.i32(s) as usize;
            *d.add(s) = if *o.add(s) as i32 == player || (r != 0 && wa.u16(r) > 0 && *wb.add(s) as i32 == player) {
                (*vis.add(s) as f64 * au).max(full) as f32 } else { 0.0 };
        }
}
#[inline(never)]
unsafe fn p_mode(k: &K, x: Fl) {
    let Fl { f, c, m, t, al, na, fid, es, mx, my, n, s0, s1, stamped, has_cm } = x;
    let _ = (&f, &c, &m, &t, &al, &na, &fid, &es, &mx, &my, &n, &s0, &s1, &stamped, &has_cm, &k);
        let (x, y, px, py, fl, mo, st, am) = (f.p::<f32>(F_X), f.p::<f32>(F_Y), f.p::<f32>(F_PX), f.p::<f32>(F_PY), f.p::<u8>(F_FLASH), f.p::<u8>(F_MODE), f.p::<u8>(F_STATUS), f.p::<f32>(F_AMT));
        for i in 0..na {
            let s = *al.add(i) as usize;
            let dx = *x.add(s) as f64 - *px.add(s) as f64; let dy = *y.add(s) as f64 - *py.add(s) as f64;
            let moving = dx * dx + dy * dy > 0.0001; let flash = *fl.add(s) > 0;
            *mo.add(s) = if flash { 1 } else if moving { 0 } else { 7 };
            *st.add(s) = if flash { 1 } else if moving { 0 } else { 3 };
            *am.add(s) = if moving || flash { 1.0 } else { 0.7 };
        }
}
#[inline(never)]
unsafe fn p_facing(k: &K, x: Fl) {
    let Fl { f, c, m, t, al, na, fid, es, mx, my, n, s0, s1, stamped, has_cm } = x;
    let _ = (&f, &c, &m, &t, &al, &na, &fid, &es, &mx, &my, &n, &s0, &s1, &stamped, &has_cm, &k);
        // Facing: toward the fire target, else the smoothed movement, else as it was.
        // In chunks of FACE_CHUNK list entries: first the targets' offsets
        // (a tight loop of independent loads: the targets' positions are
        // scattered, their misses overlap), then the facing, in f32 with
        // selects (one atan2 a unit). (Was f64 with branches a case: the
        // presentation's costliest pass, 22% of its CPU in the checker scene.)
        let (d, vx_, vy_) = (f.p::<f32>(F_FACE), f.p::<f32>(F_VX), f.p::<f32>(F_VY));
        let (cm, ct) = (c.s(S_CM), c.s(S_CMT));
        let (fa_, fi, fvx, fvy) = (t.p::<f32>(T_FA), t.p::<i32>(T_FID), t.p::<f32>(T_FVX), t.p::<f32>(T_FVY));
        let (fpw, fpn) = (t.p::<f32>(T_FPW), t.p::<u8>(T_FPN));
        let (kv, kt) = (k.f(15) as f32, k.f(14) as f32);
        let min2 = (FACE_MIN_SPEED * FACE_MIN_SPEED) as f32;
        let (dead, tau, inv_tau) = (FACE_DEAD as f32, TAU as f32, INV_TAU as f32);
        let mut tdx = [0f32; FACE_CHUNK]; let mut tdy = [0f32; FACE_CHUNK];
        let mut i0 = 0usize;
        while i0 < na {
            let m = if na - i0 < FACE_CHUNK { na - i0 } else { FACE_CHUNK };
            for j in 0..m {
                let s = *al.add(i0 + j) as usize;
                // (No target: the unit itself, a zero offset.)
                let mut q = s;
                if has_cm {
                    let qq = ct.i32(s);
                    let ok = ((cm.u8(s) & 20) == 4) & (qq >= 0) & ((qq as u32 as usize) < n);
                    q = if ok { qq as usize } else { s };
                }
                *tdx.get_unchecked_mut(j) = (mx.i32(q) - mx.i32(s)) as f32 * 0.125;
                *tdy.get_unchecked_mut(j) = (my.i32(q) - my.i32(s)) as f32 * 0.125;
            }
            for j in 0..m {
                let s = *al.add(i0 + j) as usize; let id = *fid.add(s);
                if id < 0 { *fi.add(s) = -1; continue; }
                let fresh = *fi.add(s) != id;
                let (cvx, cvy) = (*vx_.add(s), *vy_.add(s));
                let (ox, oy) = (*fvx.add(s), *fvy.add(s));
                let (sx, sy) = (ox + (cvx - ox) * kv, oy + (cvy - oy) * kv);
                let (ex, ey) = (cvx - sx, cvy - sy);
                let snap = fresh | (ex * ex + ey * ey < 1e-6);
                let vx = if snap { cvx } else { sx }; let vy = if snap { cvy } else { sy };
                *fvx.add(s) = vx; *fvy.add(s) = vy;
                let (dx, dy) = (*tdx.get_unchecked(j), *tdy.get_unchecked(j));
                let tgt = (dx != 0.0) | (dy != 0.0);
                let has = tgt | (vx * vx + vy * vy > min2);
                let want = if tgt { atan2_f32(dx, dy) } else { atan2_f32(vx, vy) };
                let a0 = if fresh { if has { want } else { 0.0 } } else { *fa_.add(s) };
                let mut dd = want - a0; dd -= f32_nearest(dd * inv_tau) * tau;
                let add = f32::from_bits(dd.to_bits() & 0x7fff_ffff);
                // (A big turn held until its direction has been wanted FACE_HOLD builds in a row: FACE_HOLD_ANGLE.)
                let big = has & !fresh & (add > FACE_HOLD_ANGLE);
                let (pw, pn) = (*fpw.add(s), *fpn.add(s));
                let mut e = want - pw; e -= f32_nearest(e * inv_tau) * tau;
                let same = (pn > 0) & (f32::from_bits(e.to_bits() & 0x7fff_ffff) < FACE_SAME);
                let n2 = if !big { 0 } else if same { pn.saturating_add(1) } else { 1 };
                *fpn.add(s) = n2;
                if big & !same { *fpw.add(s) = want; }
                let turning = has & !(big & (n2 < FACE_HOLD)) & (add > dead);
                let a = if turning { a0 + dd * kt } else { a0 };
                *fa_.add(s) = a; *fi.add(s) = id; *d.add(s) = a;
                let e = *es.add(s);
                *es.add(s) = (e & !2) | (((turning | !snap) as u8) << 1);
            }
            i0 += m;
        }
}
const FACE_CHUNK: usize = 64;
// fast_atan2 in f32, by selects (atan2 within ~1e-5 rad; (0, 0): 0).
#[inline(always)]
fn atan2_f32(y: f32, x: f32) -> f32 {
    let ax = f32::from_bits(x.to_bits() & 0x7fff_ffff); let ay = f32::from_bits(y.to_bits() & 0x7fff_ffff);
    let (mx, mn) = if ax > ay { (ax, ay) } else { (ay, ax) };
    let a = mn / if mx > 0.0 { mx } else { 1.0 }; let z = a * a;
    let mut r = (((((-0.0117212f32 * z + 0.05265332) * z - 0.11643287) * z + 0.19354346) * z - 0.33262347) * z + 0.99997726) * a;
    r = if ay > ax { 1.5707964 - r } else { r };
    r = if x < 0.0 { 3.1415927 - r } else { r };
    f32::from_bits(r.to_bits() ^ (y.to_bits() & 0x8000_0000))
}
#[inline(always)]
fn f32_nearest(x: f32) -> f32 { use core::arch::wasm32::*; f32x4_extract_lane::<0>(f32x4_nearest(f32x4_splat(x))) }
#[inline(never)]
unsafe fn p_phase(k: &K, x: Fl) {
    let Fl { f, c, m, t, al, na, fid, es, mx, my, n, s0, s1, stamped, has_cm } = x;
    let _ = (&f, &c, &m, &t, &al, &na, &fid, &es, &mx, &my, &n, &s0, &s1, &stamped, &has_cm, &k);
        let (d, r, fl) = (f.p::<f32>(F_PHASE), f.p::<f32>(F_PRATE), f.p::<u8>(F_FLASH));
        for i in 0..na {
            let s = *al.add(i) as usize; let p = *fid.add(s) as f64 * 2.399; let flv = *fl.add(s);
            *d.add(s) = (if flv > 0 { ((8.0 - flv as f64) / 8.0).max(0.0) * PI } else { p - floor(p * INV_TAU) * TAU }) as f32;
            *r.add(s) = if flv > 0 { (PI / 8.0) as f32 } else { 0.0 };
        }
}

// Team + history: units not seen now drawn where last seen, frozen until
// that place is seen again; else hidden (by the fog's light, as the page sees it).
#[inline(never)]
unsafe fn ghosts(f: Tab, t: Tab, light: *const f32, s0: usize, s1: usize, gw: usize, gh: usize, tile: f64, player: i32) {
    let it = 1.0 / tile;
    let (gx_, gy_, gi) = (t.p::<f32>(T_GX), t.p::<f32>(T_GY), t.p::<i32>(T_GID));
    let (fid, x, y, px, py, fl, own) = (f.p::<i32>(F_ID), f.p::<f32>(F_X), f.p::<f32>(F_Y), f.p::<f32>(F_PX), f.p::<f32>(F_PY), f.p::<i32>(F_FLAGS), f.p::<i16>(F_OWN));
    let cell = |vx: f32, vy: f32| -> usize {
        let tx = (floor(vx as f64 * it) as i64).clamp(0, gw as i64 - 1) as usize;
        let ty = (floor(vy as f64 * it) as i64).clamp(0, gh as i64 - 1) as usize;
        ty * gw + tx
    };
    for s in s0..s1 {
        let id = *fid.add(s);
        if id < 0 { *gi.add(s) = -1; continue; }
        if *own.add(s) as i32 == player { continue; }
        if *light.add(cell(*x.add(s), *y.add(s))) > 0.0 { *gx_.add(s) = *x.add(s); *gy_.add(s) = *y.add(s); *gi.add(s) = id; continue; }
        if *gi.add(s) == id && !(*light.add(cell(*gx_.add(s), *gy_.add(s))) > 0.0) {
            *x.add(s) = *gx_.add(s); *px.add(s) = *gx_.add(s); *y.add(s) = *gy_.add(s); *py.add(s) = *gy_.add(s);
            *fl.add(s) |= UF_GHOST; continue;
        }
        *fl.add(s) |= UF_HIDDEN; *gi.add(s) = -1;
    }
}

// Every column of block b marked.
#[inline(always)]
// Blocks b0..b1 of frame f against the last one: a live slot that differs
// (bit for bit), a unit new to its slot or a block past the last frame's
// count (every column); the id column at every difference. meta_only: the
// metadata's columns only.
#[inline(never)]
unsafe fn marks_run(f: Tab, pf: Tab, n: usize, pn: usize, b0: usize, b1: usize, seq: i32, st: *mut i32, nb: usize, meta_only: bool, bx: *mut f32) {
    let (i_, j_) = (f.p::<i32>(F_ID), pf.p::<i32>(F_ID));
    for b in b0 * MARK_SUB..b1 * MARK_SUB {
        let s0 = b * MARK; let e = if s0 + MARK < n { s0 + MARK } else { n };
        let (mut born, mut idhit) = (false, false);
        if !meta_only {
            born = e > pn; idhit = born;
            if !born && s0 < e { let (h, nb_) = ids_differ(i_, j_, s0, e); idhit = h; born = nb_; }
        }
        let mut done = [0u8; 64];
        let mut moved = born || idhit;
        for ci in 0..DIRTY_N {
            if meta_only && !dirty_meta(ci) { continue; }
            // (phase, prate and amount by their own bits: marked by the attack flash and the mode they are made from,
            // a battle's flashes marked them in nearly every block, ~0.5 MB each a tick for a few KB changed.)
            let from = match ci { 11 => F_PHASE, 12 => F_PRATE, 15 => F_AMT, _ => dirty_from(ci) };
            let hit = if from == F_ID { idhit } else {
                if done[from] == 0 {
                    let mut h = born;
                    if !h && s0 < e {
                        let (a, q, sz) = (f.p::<u8>(from), pf.p::<u8>(from), fsize(from));
                        h = live_differs(a, q, sz, i_, s0, e);
                    }
                    done[from] = if h { 2 } else { 1 };
                }
                done[from] == 2
            };
            if hit { *st.add(ci * nb + b) = seq; if ci < 4 { moved = true; } }
        }
        // (Its box again when a place or a unit of it changed.)
        if moved && !meta_only && !bx.is_null() { block_box(f, n, b, bx); }
    }
}
// Mark block b's box: min x, min y, max x, max y of its live units (id >= 0) at both tick ends (x, y, px, py), world
// pixels; none live: min > max.
#[inline(never)]
unsafe fn block_box(f: Tab, n: usize, b: usize, bx: *mut f32) {
    let (id, x, y, px, py) = (f.p::<i32>(F_ID), f.p::<f32>(F_X), f.p::<f32>(F_Y), f.p::<f32>(F_PX), f.p::<f32>(F_PY));
    let s0 = b * MARK; let e = if s0 + MARK < n { s0 + MARK } else { n };
    let (mut x0, mut y0, mut x1, mut y1) = (f32::INFINITY, f32::INFINITY, f32::NEG_INFINITY, f32::NEG_INFINITY);
    let mut s = s0;
    while s < e {
        if *id.add(s) >= 0 {
            let (a, c, p, q) = (*x.add(s), *y.add(s), *px.add(s), *py.add(s));
            x0 = x0.min(a).min(p); x1 = x1.max(a).max(p); y0 = y0.min(c).min(q); y1 = y1.max(c).max(q);
        }
        s += 1;
    }
    let o = bx.add(b * 4);
    *o = x0; *o.add(1) = y0; *o.add(2) = x1; *o.add(3) = y1;
}
// (Slots s0..e: whether an id differs from the last frame's; whether one of
// those is a unit (id >= 0). By v128, the remainder by slot.)
#[inline(always)]
unsafe fn ids_differ(i_: *const i32, j_: *const i32, s0: usize, e: usize) -> (bool, bool) {
    use core::arch::wasm32::*;
    let z = i32x4_splat(0);
    let (mut d, mut u) = (z, z);
    let mut s = s0;
    while s + 4 <= e {
        let x = v128_load(i_.add(s) as *const v128); let ne = i32x4_ne(x, v128_load(j_.add(s) as *const v128));
        d = v128_or(d, ne); u = v128_or(u, v128_and(ne, i32x4_ge(x, z))); s += 4;
    }
    let (mut idhit, mut born) = (v128_any_true(d), v128_any_true(u));
    while s < e { if *i_.add(s) != *j_.add(s) { idhit = true; if *i_.add(s) >= 0 { born = true; } } s += 1; }
    (idhit, born)
}
// (Whether a unit's slot (id >= 0) of s0..e differs bit for bit between
// columns a and q of sz bytes an element: branch-free by v128 (the ids'
// signs narrowed to the element's width), the remainder by slot. Was a
// loop a slot with a branch an element: the marks were 12% of the
// presentation's CPU in the checker scene.)
#[inline(always)]
unsafe fn live_differs(a: *const u8, q: *const u8, sz: usize, id: *const i32, s0: usize, e: usize) -> bool {
    use core::arch::wasm32::*;
    let z = i32x4_splat(0);
    let live4 = |s: usize| i32x4_ge(v128_load(id.add(s) as *const v128), z);
    let ld = |p: *const u8, o: usize| v128_load(p.add(o) as *const v128);
    let mut acc = z; let mut s = s0;
    if sz == 4 {
        while s + 4 <= e { acc = v128_or(acc, v128_and(i32x4_ne(ld(a, 4 * s), ld(q, 4 * s)), live4(s))); s += 4; }
    } else if sz == 2 {
        while s + 8 <= e {
            let l = i16x8_narrow_i32x4(live4(s), live4(s + 4));
            acc = v128_or(acc, v128_and(i16x8_ne(ld(a, 2 * s), ld(q, 2 * s)), l)); s += 8;
        }
    } else {
        while s + 16 <= e {
            let l = i8x16_narrow_i16x8(i16x8_narrow_i32x4(live4(s), live4(s + 4)), i16x8_narrow_i32x4(live4(s + 8), live4(s + 12)));
            acc = v128_or(acc, v128_and(i8x16_ne(ld(a, s), ld(q, s)), l)); s += 16;
        }
    }
    if v128_any_true(acc) { return true; }
    while s < e { if differs(a, q, sz, s) && *id.add(s) >= 0 { return true; } s += 1; }
    false
}
// (act: per block from b0, whether the fill wrote a slot there; the others
// only the metadata's columns, when it was copied.)
unsafe fn marks_range(f: Tab, pf: Tab, n: usize, pn: usize, b0: usize, b1: usize, seq: i32, st: *mut i32, nb: usize, act: *const u8, meta_all: bool, bx: *mut f32) {
    if act.is_null() { marks_run(f, pf, n, pn, b0, b1, seq, st, nb, false, bx); return; }
    let mut b = b0;
    // (A block past the last frame's count: whole, every column marked.)
    let on_ = |b: usize| *act.add(b - b0) != 0 || ((b + 1) * BLOCK > pn && b * BLOCK < n);
    while b < b1 {
        let on = on_(b);
        let mut e = b + 1;
        while e < b1 && on_(e) == on { e += 1; }
        if on { marks_run(f, pf, n, pn, b, e, seq, st, nb, false, bx); }
        else if meta_all { marks_run(f, pf, n, pn, b, e, seq, st, nb, true, bx); }
        b = e;
    }
}

/// The fog's light: each tile's light easing toward what is seen (up at
/// rise a tick, down at fall after the hold), the fog's grid (with history
/// a floor where once explored). Arrays: 0 sight (f32, memory 1: the
/// simulation's grid), 1 light, 2 fog (f32), 3 explored (u8), 4 hold (i32).
/// P: 0 tiles, 1 now, 2 hold ticks, 3 rise, 4 fall, 5 full, 6 reset, 7
/// history, 8 range, 9 floor, 10 rewind (ticks back).
#[no_mangle]
pub unsafe extern "C" fn k_pres_fog(a: u32, _: i32) {
    let k = K::new(waddr(a) as *const i32);
    let sg = SP(k.raw(0));
    let (l, g, e, hd) = (k.p::<f32>(1), k.p::<f32>(2), k.p::<u8>(3), k.p::<i32>(4));
    let n = k.i(0).max(0) as usize; let now = k.i(1); let hold = k.i(2);
    let (rise, fall) = (k.f(3), k.f(4));
    let (full, reset, hist) = (k.i(5) != 0, k.i(6) != 0, k.i(7) != 0);
    let (range, flo) = (k.f(8), k.f(9)); let back = k.i(10);
    if back > 0 { for i in 0..n { *hd.add(i) -= back; } }
    for i in 0..n {
        let target = sg.f32(i) as f64; let current = *l.add(i) as f64;
        if target == 0.0 && current == 0.0 && !full { continue; }
        if target > 0.0 { *hd.add(i) = now + hold; *e.add(i) = 1; }
        let mut next = target;
        if !reset {
            if target == 0.0 && now <= *hd.add(i) { next = current; }
            else { let d = target - current; next = current + if d > rise { rise } else if d < -fall { -fall } else { d }; }
        }
        *l.add(i) = next as f32;
        let mut fv = *l.add(i) as f64;
        if hist && *e.add(i) != 0 { let dark = 1.0 - (fv / range).min(1.0); fv += flo * dark * dark * dark; }
        *g.add(i) = fv as f32;
    }
}

/// Units the simulation moved to other slots: their drawn position, facing,
/// easing and last-seen ghost follow them. Arrays: 0 pairs (from, to; memory
/// 0), 1 ids by slot (memory 1: the simulation's column), 2 state. P: 0
/// pairs, 1 slots (cap), 2 ghosts.
#[no_mangle]
pub unsafe extern "C" fn k_pres_moves(a: u32, _: i32) {
    let k = K::new(waddr(a) as *const i32);
    let (pr, ids, t) = (k.p::<i32>(0), SP(k.raw(1)), tab(&k, 2));
    let (np, cap, gh) = (k.i(0).max(0) as usize, k.i(1).max(0) as usize, k.i(2) != 0);
    let (vx, vy, vi) = (t.p::<f32>(T_VX), t.p::<f32>(T_VY), t.p::<i32>(T_VID));
    let (fa, fi, fvx, fvy) = (t.p::<f32>(T_FA), t.p::<i32>(T_FID), t.p::<f32>(T_FVX), t.p::<f32>(T_FVY));
    let (fpw, fpn) = (t.p::<f32>(T_FPW), t.p::<u8>(T_FPN));
    let (gx, gy, gi, es) = (t.p::<f32>(T_GX), t.p::<f32>(T_GY), t.p::<i32>(T_GID), t.p::<u8>(T_EASE));
    for j in 0..np {
        let (f_, t_) = (*pr.add(2 * j), *pr.add(2 * j + 1));
        if f_ < 0 || t_ < 0 || f_ as usize >= cap || t_ as usize >= cap { continue; }
        let (f_, t_) = (f_ as usize, t_ as usize);
        let id = ids.i32(t_);
        if id <= 0 { continue; }
        if *vi.add(f_) == id { *vx.add(t_) = *vx.add(f_); *vy.add(t_) = *vy.add(f_); *vi.add(t_) = id; *vi.add(f_) = -1; }
        if *fi.add(f_) == id {
            *fa.add(t_) = *fa.add(f_); *fvx.add(t_) = *fvx.add(f_); *fvy.add(t_) = *fvy.add(f_); *fi.add(t_) = id; *fi.add(f_) = -1;
            *fpw.add(t_) = *fpw.add(f_); *fpn.add(t_) = *fpn.add(f_); *fpn.add(f_) = 0;
        }
        if gh && *gi.add(f_) == id { *gx.add(t_) = *gx.add(f_); *gy.add(t_) = *gy.add(f_); *gi.add(t_) = id; *gi.add(f_) = -1; }
        *es.add(t_) = *es.add(f_); *es.add(f_) = 0;
    }
}

/// The tiles whose type or owner changed since the last call (the page's
/// map: presentation_worker.js world.state.cells): (tile, type, owner)
/// triples. Arrays: 0 types (u8), 1 owners (i8; memory 1: the map's
/// columns), 2 last (i32 pairs a tile), 3 out (i32 triples), 4 count (i32).
/// P: 0 tiles.
#[no_mangle]
pub unsafe extern "C" fn k_pres_cells(a: u32, _: i32) {
    let k = K::new(waddr(a) as *const i32);
    let (ty, ow) = (SP(k.raw(0)), SP(k.raw(1)));
    let (old, out, cnt) = (k.p::<i32>(2), k.p::<i32>(3), k.p::<i32>(4));
    let mut j = 0usize;
    for i in 0..k.i(0).max(0) as usize {
        let (a_, b_) = (ty.u8(i), ow.i8(i));
        if a_ != *old.add(2 * i) || b_ != *old.add(2 * i + 1) {
            *old.add(2 * i) = a_; *old.add(2 * i + 1) = b_;
            *out.add(3 * j) = i as i32; *out.add(3 * j + 1) = a_; *out.add(3 * j + 2) = b_; j += 1;
        }
    }
    *cnt = j as i32;
}

// (Bytes lo..hi of the simulation's column at src and of the last frame's at prv: whether any differ. By 8 bytes (the
// loads from memory 1 are scalar), the tail by byte.)
#[inline(always)]
unsafe fn sf_differ(src: u32, prv: *const u8, lo: usize, hi: usize) -> bool {
    let mut acc = 0i64;
    let mut x = lo;
    while x + 32 <= hi {
        let p = prv.add(x) as *const i64;
        acc |= (pres_sim_i64(src + x as u32) ^ p.read_unaligned()) | (pres_sim_i64(src + x as u32 + 8) ^ p.add(1).read_unaligned())
            | (pres_sim_i64(src + x as u32 + 16) ^ p.add(2).read_unaligned()) | (pres_sim_i64(src + x as u32 + 24) ^ p.add(3).read_unaligned());
        x += 32;
    }
    while x + 8 <= hi { acc |= pres_sim_i64(src + x as u32) ^ (prv.add(x) as *const i64).read_unaligned(); x += 8; }
    if acc != 0 { return true; }
    while x < hi { if pres_sim_u8(src + x as u32) != *prv.add(x) as i32 { return true; } x += 1; }
    false
}
/// A structure frame (presentation_worker.js structFrame), as the units' frames: the simulation's table (memory 1)
/// copied into a region of this memory, against the frame built last. Its rows m (of the table's columns at the
/// capacity stride), in blocks of bs rows: a column's block that differs from the last frame (or reaches past its
/// rows) stamped seq; the rows that differ listed (none listed without a last frame: all may differ); then into the
/// region only the blocks stamped since the frame it holds (dseq; -1: all). The page uploads the blocks stamped since
/// the frame its buffer holds (renderer3d.js _columnStoreUploadChanged): ~25 of 52k structures change a tick, and
/// the whole table went to the GPU each tick (~2 MB, ~1.9 ms of a tick's frame on the page at 300k units).
/// Arrays: 0 the columns (i32 pairs: byte offset in the table, bytes a row, + 256 for a list (the live slots' order:
/// copied and stamped, its entries not rows: none listed by it)), 1 stamps (i32, nb a column), 2 the
/// blocks changed (u8 scratch, nb), 3 rows changed in a block (u8 scratch, bs), 4 the rows listed (i32, up to m),
/// 5 out (i32: count, whether listed against a last frame); 6 the table (memory 1), 7 the last frame, 8 the region.
/// P: 0 columns, 1 m, 2 the last frame's rows (-1: none), 3 seq, 4 dseq, 5 nb, 6 bs.
#[no_mangle]
pub unsafe extern "C" fn k_pres_structs(a: u32, _: i32) {
    let k = K::new(waddr(a) as *const i32);
    let (ct, st, blk, rm, out, cnt) = (k.p::<i32>(0), k.p::<i32>(1), k.p::<u8>(2), k.p::<u8>(3), k.p::<i32>(4), k.p::<i32>(5));
    let src = k.raw(6);
    let (prv, dst) = (k.p::<u8>(7) as *const u8, k.p::<u8>(8));
    let (nc, m, pm0, seq, dseq) = (k.i(0).max(0) as usize, k.i(1).max(0) as usize, k.i(2), k.i(3), k.i(4));
    let (nb, bs) = (k.i(5).max(0) as usize, k.i(6).max(1) as usize);
    let has_prev = pm0 >= 0;
    let pm_ = pm0.max(0) as usize;
    let used = ((m + bs - 1) / bs).min(nb);
    for b in 0..used { *blk.add(b) = 0; }
    // The blocks that differ.
    for c in 0..nc {
        let (off, bpe) = (*ct.add(2 * c) as usize, (*ct.add(2 * c + 1) & 255) as usize);
        let sc = st.add(c * nb);
        for b in 0..used {
            let r0 = b * bs;
            let r1 = (r0 + bs).min(m);
            if !has_prev || r1 > pm_ || sf_differ(src, prv, off + r0 * bpe, off + r1 * bpe) { *sc.add(b) = seq; *blk.add(b) = 1; }
        }
    }
    // The rows that differ, in those blocks.
    let mut j = 0usize;
    if has_prev {
        for b in 0..used {
            if *blk.add(b) == 0 { continue; }
            let r0 = b * bs;
            let r1 = (r0 + bs).min(m);
            for r in r0..r1 { *rm.add(r - r0) = (r >= pm_) as u8; }
            let r2 = r1.min(pm_);
            for c in 0..nc {
                if *st.add(c * nb + b) != seq || *ct.add(2 * c + 1) >= 256 { continue; }
                let (off, bpe) = (*ct.add(2 * c) as usize, *ct.add(2 * c + 1) as usize);
                for r in r0..r2 {
                    let x = off + r * bpe;
                    let d = match bpe {
                        4 => pres_sim_i32(src + x as u32) != *(prv.add(x) as *const i32),
                        2 => pres_sim_i16(src + x as u32) != *(prv.add(x) as *const i16) as i32,
                        _ => pres_sim_u8(src + x as u32) != *prv.add(x) as i32,
                    };
                    if d { *rm.add(r - r0) = 1; }
                }
            }
            for r in r0..r1 { if *rm.add(r - r0) != 0 { *out.add(j) = r as i32; j += 1; } }
        }
    }
    *cnt = j as i32;
    *cnt.add(1) = has_prev as i32;
    // Into the region: the blocks it does not hold (runs of them at once).
    for c in 0..nc {
        let (off, bpe) = (*ct.add(2 * c) as usize, (*ct.add(2 * c + 1) & 255) as usize);
        let sc = st.add(c * nb);
        let mut b = 0usize;
        while b < used {
            if dseq >= 0 && *sc.add(b) <= dseq { b += 1; continue; }
            let b0 = b;
            while b < used && !(dseq >= 0 && *sc.add(b) <= dseq) { b += 1; }
            let (lo, hi) = (off + b0 * bs * bpe, off + (b * bs).min(m) * bpe);
            let mut x = lo;
            while x + 8 <= hi { (dst.add(x) as *mut i64).write_unaligned(pres_sim_i64(src + x as u32)); x += 8; }
            while x < hi { *dst.add(x) = pres_sim_u8(src + x as u32) as u8; x += 1; }
        }
    }
}
