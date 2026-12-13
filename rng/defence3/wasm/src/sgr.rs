//! The 3D renderer's structure groups (src/audio_visual/renderer3d.js
//! _cmStructGpu): each style's structures for its middle-model draw, made on
//! the page when structures come or go. The page copies the structure
//! table's columns into its block (renderer3d.js structKernelLayout) and
//! gets each group's slots in the order of their chunks (STRUCT_CHUNK tiles
//! square) with runs [chunk, first, count], the chunks' corners, a slot's
//! eligible bits and the towers that can sink. Presentation only: nothing of
//! the match reads it.
//!
//! (In JavaScript a regroup over 53k structure slots was 3-7 ms compiled and
//! 20-69 ms cold or deoptimized: the first 3D view, a build in 3D.)
use super::*;
use super::k::K;

#[inline(always)]
unsafe fn g<T: Copy>(p: *const T, i: usize) -> T {
    *p.add(i)
}
#[inline(always)]
unsafe fn s<T>(p: *mut T, i: usize, v: T) {
    *p.add(i) = v;
}

// (A slot's two entries at most: a mine's full and empty models; one else.)
#[inline(always)]
unsafe fn entries(kind: i32, ty: i32, ut: i32, key_group: *const i32, w: i32) -> (i32, i32) {
    if kind == 6 || !(0..=5).contains(&kind) {
        return (-1, -1);
    }
    if kind == 4 || kind == 5 {
        let a = if w > 0 { g(key_group, (kind * w) as usize) } else { -1 };
        let b = if w > 1 { g(key_group, (kind * w + 1) as usize) } else { -1 };
        return (a, b);
    }
    let code = if kind == 1 { ut } else { ty };
    if code < 0 || code >= w {
        return (-1, -1);
    }
    (g(key_group, (kind * w + code) as usize), -1)
}

/// k_struct_groups. Arrays: the columns [0] kind, [1] type, [2] utype,
/// [3] owner, [4] gx, [5] gy (i16, n each); [6] the group of a catalog key
/// (row * width + code, -1 none; i32, 6 * width); [7] a group's towers can
/// sink (u8); out: [8] eligible bits of a slot (u8, n: 1 a model, 2 a mine's
/// empty model), [9] a group's count, [10] its owners' bits (i32 each), [11]
/// its first slot in [13], [12] its first run in [14] (i32, groups + 1),
/// [13] the slots (f32, at most 2n), [14] the runs (i32 triples: chunk,
/// first in the group, count), [15] a group's runs (i32), [16] / [17] a
/// chunk's corner x / z in tiles (f32), [18] / [19] the towers that can
/// sink: tile key (gy * grid width + gx) and slot (i32), [20] out: [0]
/// chunks, [1] towers; scratch: [21] a chunk cell's chunk (i32, cells), [22]
/// a slot's chunk, [23] the slots by chunk (i32, n each), [24] counts by
/// chunk (i32, cells + 2), [25] a group's next slot, [26] its last chunk
/// (i32, groups). P: [0] n, [1] key width, [2] groups, [3] grid width, [4]
/// grid height, [5] chunk size in tiles.
#[no_mangle]
pub unsafe extern "C" fn k_struct_groups(a: u32, _chunk: i32) {
    let k = K::new(waddr(a) as *const i32);
    let kind = k.p::<i16>(0);
    let ty = k.p::<i16>(1);
    let ut = k.p::<i16>(2);
    let owner = k.p::<i16>(3);
    let gx = k.p::<i16>(4);
    let gy = k.p::<i16>(5);
    let key_group = k.p::<i32>(6) as *const i32;
    let sink = k.p::<u8>(7) as *const u8;
    let elig = k.p::<u8>(8);
    let gn = k.p::<i32>(9);
    let gown = k.p::<i32>(10);
    let goff = k.p::<i32>(11);
    let roff = k.p::<i32>(12);
    let slots = k.p::<f32>(13);
    let runs = k.p::<i32>(14);
    let rcount = k.p::<i32>(15);
    let cxo = k.p::<f32>(16);
    let czo = k.p::<f32>(17);
    let occ_k = k.p::<i32>(18);
    let occ_s = k.p::<i32>(19);
    let out = k.p::<i32>(20);
    let chunk_of = k.p::<i32>(21);
    let slot_chunk = k.p::<i32>(22);
    let order = k.p::<i32>(23);
    let cc = k.p::<i32>(24);
    let gfill = k.p::<i32>(25);
    let glast = k.p::<i32>(26);
    let n = k.i(0).max(0) as usize;
    let w = k.i(1).max(0);
    let ng = k.i(2).max(0) as usize;
    let grid_w = k.i(3).max(1);
    let grid_h = k.i(4).max(1);
    let cs = k.i(5).max(1);
    let cw = (grid_w + cs - 1) / cs;
    let ch = (grid_h + cs - 1) / cs;
    let cells = (cw * ch) as usize;
    for i in 0..cells {
        s(chunk_of, i, -1);
    }
    for i in 0..ng {
        s(gn, i, 0);
        s(gown, i, 0);
    }
    // Each slot's groups (counts, owners), its chunk (numbered as first
    // seen), its eligible bits; the towers that can sink.
    let mut nc = 0usize;
    let mut no = 0usize;
    for sl in 0..n {
        let kd = g(kind, sl) as i32;
        let (e0, e1) = entries(kd, g(ty, sl) as i32, g(ut, sl) as i32, key_group, w);
        let mut bits = 0u8;
        let own = 1i32 << (g(owner, sl) as i32 + 1).max(0).min(8);
        if e0 >= 0 {
            *gn.add(e0 as usize) += 1;
            *gown.add(e0 as usize) |= own;
            bits |= 1;
        }
        if e1 >= 0 {
            *gn.add(e1 as usize) += 1;
            *gown.add(e1 as usize) |= own;
            bits |= 2;
        }
        s(elig, sl, bits);
        if bits == 0 {
            s(slot_chunk, sl, -1);
            continue;
        }
        let x = g(gx, sl) as i32;
        let y = g(gy, sl) as i32;
        let cx = (x / cs).min(cw - 1).max(0);
        let cz = (y / cs).min(ch - 1).max(0);
        let ck = (cz * cw + cx) as usize;
        let mut ci = g(chunk_of, ck);
        if ci < 0 {
            ci = nc as i32;
            s(chunk_of, ck, ci);
            s(cxo, nc, (cx * cs) as f32);
            s(czo, nc, (cz * cs) as f32);
            nc += 1;
        }
        s(slot_chunk, sl, ci);
        // (A mine's models never sink; a tower or a building whose group says so.)
        if kd != 4 && kd != 5 && e0 >= 0 && g(sink, e0 as usize) != 0 {
            s(occ_k, no, y * grid_w + x);
            s(occ_s, no, sl as i32);
            no += 1;
        }
    }
    // The slots by chunk (stable: in slot order within a chunk).
    for i in 0..nc + 1 {
        s(cc, i, 0);
    }
    for sl in 0..n {
        let c = g(slot_chunk, sl);
        if c >= 0 {
            *cc.add(c as usize + 1) += 1;
        }
    }
    for c in 0..nc {
        let v = g(cc, c) + g(cc, c + 1);
        s(cc, c + 1, v);
    }
    for sl in 0..n {
        let c = g(slot_chunk, sl);
        if c >= 0 {
            let at = g(cc, c as usize);
            s(order, at as usize, sl as i32);
            s(cc, c as usize, at + 1);
        }
    }
    let m = if nc > 0 { g(cc, nc - 1) as usize } else { 0 };
    // Each group's room: its slots, its runs (a run a chunk at most).
    s(goff, 0, 0);
    s(roff, 0, 0);
    for i in 0..ng {
        let c = g(gn, i);
        s(goff, i + 1, g(goff, i) + c);
        s(roff, i + 1, g(roff, i) + 3 * c.min(nc as i32));
        s(gfill, i, g(goff, i));
        s(glast, i, -1);
        s(rcount, i, 0);
    }
    // Into the groups in chunk order: their slots, their runs as they come.
    for j in 0..m {
        let sl = g(order, j) as usize;
        let c = g(slot_chunk, sl);
        let (e0, e1) = entries(g(kind, sl) as i32, g(ty, sl) as i32, g(ut, sl) as i32, key_group, w);
        for e in [e0, e1] {
            if e < 0 {
                continue;
            }
            let gi = e as usize;
            let at = g(gfill, gi);
            s(gfill, gi, at + 1);
            s(slots, at as usize, sl as f32);
            let r = g(rcount, gi);
            let base = g(roff, gi) as usize;
            if g(glast, gi) == c {
                *runs.add(base + 3 * r as usize - 1) += 1;
            } else {
                let o = base + 3 * r as usize;
                s(runs, o, c);
                s(runs, o + 1, at - g(goff, gi));
                s(runs, o + 2, 1);
                s(rcount, gi, r + 1);
                s(glast, gi, c);
            }
        }
    }
    s(out, 0, nc as i32);
    s(out, 1, no as i32);
}

/// k_struct_same: whether the columns [0..6] (kind, type, utype, owner, gx,
/// gy: i16, n each) equal [6..12]; out [12] [0] 1 if so. P: [0] n.
/// (A remembered frame (Team + history) has a new revision about each tick:
/// the groups kept when its structures are the same ones.)
#[no_mangle]
pub unsafe extern "C" fn k_struct_same(a: u32, _chunk: i32) {
    let k = K::new(waddr(a) as *const i32);
    let n = k.i(0).max(0) as usize;
    let out = k.p::<i32>(12);
    for c in 0..6 {
        let x = k.p::<i16>(c) as *const i16;
        let y = k.p::<i16>(c + 6) as *const i16;
        let mut i = 0usize;
        while i + 8 <= n {
            if !u16x8_all_true(i16x8_eq(v128_load(x.add(i) as *const v128), v128_load(y.add(i) as *const v128))) {
                s(out, 0, 0);
                return;
            }
            i += 8;
        }
        while i < n {
            if g(x, i) != g(y, i) {
                s(out, 0, 0);
                return;
            }
            i += 1;
        }
    }
    s(out, 0, 1);
}
