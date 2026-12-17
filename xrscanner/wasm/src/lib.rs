//! The fusion's per-voxel kernels in Rust (wasm32 + simd128): integrating one
//! depth frame into the voxel blocks it sees, and Marching Cubes over one block.
//!
//! The voxel blocks live in this module's memory; src/kernels.ts allocates
//! them and every frame's inputs there and passes their addresses. The
//! arithmetic follows the JavaScript it replaced in the same order and in
//! double precision, with float32 stores, so the meshes are unchanged.
#![no_std]
#![allow(clippy::too_many_arguments, clippy::missing_safety_doc)]

use core::arch::wasm32::*;

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    unreachable()
}

// Block layout, 8192 bytes: distance f32[512], weight f32[512], variance
// f32[512], support u8[512], misses u8[512], free-space evidence u16[512].
const WEIGHT: usize = 2048;
const VARIANCE: usize = 4096;
const SUPPORT: usize = 6144;
const MISSES: usize = 6656;
const FREE: usize = 7168;

// Tables written by src/kernels.ts (see TABLE_* there).
const T_TRI: usize = 0; // i32[4096] Marching Cubes triangle table
const T_TRICORNERS: usize = 16384; // u8[4096]
const T_PARTIAL: usize = 20480; // u8[2048]
const T_OWNER: usize = 22528; // u8[4096]
const T_SAMPLE: usize = 26624; // u16[4096]
const T_AFFECTED: usize = 34816; // u8[512]
const T_EDGES: usize = 35328; // u8[24]
const T_CORNERS: usize = 35352; // u8[24]


#[inline(always)]
unsafe fn ld<T: Copy>(addr: usize) -> T {
    *(addr as *const T)
}
#[inline(always)]
unsafe fn st<T>(addr: usize, v: T) {
    *(addr as *mut T) = v
}
#[inline(always)]
fn abs(x: f64) -> f64 {
    f64::from_bits(x.to_bits() & !(1u64 << 63))
}
#[inline(always)]
fn floor(x: f64) -> f64 {
    f64x2_extract_lane::<0>(f64x2_floor(f64x2_splat(x)))
}
#[inline(always)]
fn sqrt(x: f64) -> f64 {
    f64x2_extract_lane::<0>(f64x2_sqrt(f64x2_splat(x)))
}
// JavaScript Math.min / Math.max: NaN wins, -0 below +0 (as wasm f64.min/max).
#[inline(always)]
fn jmin(a: f64, b: f64) -> f64 {
    f64x2_extract_lane::<0>(f64x2_min(f64x2_splat(a), f64x2_splat(b)))
}
#[inline(always)]
fn jmax(a: f64, b: f64) -> f64 {
    f64x2_extract_lane::<0>(f64x2_max(f64x2_splat(a), f64x2_splat(b)))
}
#[inline(always)]
fn inside(d: f64, far: f64) -> bool {
    d >= 0.3 && d <= far
}

#[inline(always)]
fn opposed(evidence: u32) -> bool {
    let sides = evidence >> 8;
    (evidence & 255) >= 10 && (sides & (sides >> 3)) != 0
}

#[inline(always)]
unsafe fn affected(t: usize, i: usize) -> u32 {
    ld::<u8>(t + T_AFFECTED + i) as u32
}

unsafe fn observe_free(t: usize, b: usize, i: usize, x: f64, y: f64, z: f64) -> u32 {
    let a = b + FREE + 2 * i;
    let old = ld::<u16>(a) as u32;
    let limit = 0.75 * sqrt(x * x + y * y + z * z);
    let side = (if x > limit { 1 } else if x < -limit { 8 } else { 0 })
        | (if y > limit { 2 } else if y < -limit { 16 } else { 0 })
        | (if z > limit { 4 } else if z < -limit { 32 } else { 0 });
    let sides = (old >> 8) | side;
    let count = (old & 255) + 1;
    let next = (sides << 8) | if count < 15 { count } else { 15 };
    st::<u16>(a, next as u16);
    if opposed(next) && !opposed(old) { affected(t, i) } else { 0 }
}

unsafe fn observe_surface(b: usize, i: usize) {
    let a = b + FREE + 2 * i;
    let e = ld::<u16>(a);
    if e == 0 {
        return;
    }
    st::<u16>(a, if (e & 255) <= 1 { 0 } else { e - 1 });
}

unsafe fn miss(t: usize, b: usize, i: usize, clearance: f64, multi: bool, stable_variance: f64) -> u32 {
    let s = ld::<u8>(b + SUPPORT + i) as f64;
    let stable = s >= 6.0 && (ld::<f32>(b + VARIANCE + 4 * i) as f64) < stable_variance;
    let required = if !multi {
        3.0
    } else if clearance >= 0.5 {
        jmin(12.0, jmax(3.0, 0.8 * s))
    } else if stable {
        jmin(36.0, 3.0 * s)
    } else {
        jmin(24.0, jmax(3.0, 2.0 * s))
    };
    let m = ld::<u8>(b + MISSES + i) as u32 + 1;
    st::<u8>(b + MISSES + i, m as u8);
    if (m as f64) < required {
        return 0;
    }
    st::<u16>(b + FREE + 2 * i, 0);
    st::<u8>(b + SUPPORT + i, 0);
    st::<f32>(b + WEIGHT + 4 * i, 0.0);
    st::<f32>(b + VARIANCE + 4 * i, 0.0);
    st::<f32>(b + 4 * i, 0.0);
    affected(t, i)
}

unsafe fn nearest_depth(depth: usize, i: usize, w: usize, len: usize, far: f64) -> f64 {
    if i < w || i >= len - w || i % w == 0 || i % w == w - 1 {
        return 0.0;
    }
    let mut nearest = far;
    let mut j = i - w;
    while j <= i + w {
        for k in j - 1..=j + 1 {
            let d = ld::<f32>(depth + 4 * k) as f64;
            if !inside(d, far) {
                return 0.0;
            }
            nearest = jmin(nearest, d);
        }
        j += w;
    }
    nearest
}

// Parameters (f64): 0..16 world to camera, 16..32 projection, 32..48 UV
// transform, then the scalars below.
const P_W: usize = 48;
const P_H: usize = 49;
const P_CELL: usize = 50;
const P_SIZE: usize = 51;
const P_FAR: usize = 52;
const P_BAND: usize = 53;
const P_NOISE: usize = 54; // NaN when not learned yet
const P_ROBUST: usize = 55;
const P_MULTI: usize = 56;
const P_ORIGIN: usize = 57;
const P_CLEAR: usize = 60;
const P_LABELS: usize = 61;
const P_STABLE: usize = 62;

/// Integrate one frame into `n` blocks. Each list entry: block address, its
/// x, y, z and whether it is outside the frame's surface band (old). Writes
/// the mask of neighbors whose triangles may change per entry.
#[no_mangle]
pub unsafe extern "C" fn integrate(t: usize, params: usize, depth: usize, clear_to: usize, confirmed: usize, labels: usize,
    incidence: usize, planes: usize, list: usize, n: usize, out: usize) {
    let p = |k: usize| ld::<f64>(params + 8 * k);
    let m = [p(0), p(1), p(2), 0.0, p(4), p(5), p(6), 0.0, p(8), p(9), p(10), 0.0, p(12), p(13), p(14), 0.0];
    let (p0, p1, p4, p5, p8, p9) = (p(16), p(17), p(20), p(21), p(24), p(25));
    let (u0, u1, u4, u5, u12, u13) = (p(32), p(33), p(36), p(37), p(44), p(45));
    let wf = p(P_W);
    let hf = p(P_H);
    let w = wf as usize;
    let h = hf as usize;
    let len = w * h;
    let cell = p(P_CELL);
    let size = p(P_SIZE);
    let far = p(P_FAR);
    let fixed_band = p(P_BAND);
    let noise = p(P_NOISE);
    let learned = noise == noise;
    let robust = p(P_ROBUST) != 0.0;
    let multi = p(P_MULTI) != 0.0;
    let (ox, oy, oz) = (p(P_ORIGIN), p(P_ORIGIN + 1), p(P_ORIGIN + 2));
    let has_clear = p(P_CLEAR) != 0.0;
    let has_labels = p(P_LABELS) != 0.0;
    let stable_variance = p(P_STABLE);
    let band_at = |d: f64| if learned { jmax(fixed_band, noise * d) } else { fixed_band };
    let reach = far + band_at(far);
    let dep = |k: usize| ld::<f32>(depth + 4 * k) as f64;
    for e in 0..n {
        let entry = list + 20 * e;
        let b = ld::<i32>(entry) as usize;
        let bx = ld::<i32>(entry + 4) as f64;
        let by = ld::<i32>(entry + 8) as f64;
        let bz = ld::<i32>(entry + 12) as f64;
        let old = ld::<i32>(entry + 16) != 0;
        let mut changed: u32 = 0;
        // Coordinates and matrix products per grid line. Each product is the
        // same value as in the full expression, summed in the same order.
        let mut cx = [[0f64; 3]; 8];
        let mut cy = [[0f64; 3]; 8];
        let mut cz = [[0f64; 3]; 8];
        let mut gx = [0f64; 8];
        let mut gy = [0f64; 8];
        let mut gz = [0f64; 8];
        for k in 0..8usize {
            gx[k] = bx * size + (k as f64) * cell;
            gy[k] = by * size + (k as f64) * cell;
            gz[k] = bz * size + (k as f64) * cell;
            cx[k] = [m[0] * gx[k], m[1] * gx[k], m[2] * gx[k]];
            cy[k] = [m[4] * gy[k], m[5] * gy[k], m[6] * gy[k]];
            cz[k] = [m[8] * gz[k], m[9] * gz[k], m[10] * gz[k]];
        }
        for i in 0..512usize {
            let s = ld::<u8>(b + SUPPORT + i) as u32;
            if old && s == 0 {
                continue;
            }
            let (ix, iy, iz) = (i & 7, (i >> 3) & 7, i >> 6);
            let (xx, yy, zz) = (gx[ix], gy[iy], gz[iz]);
            let z = cx[ix][2] + cy[iy][2] + cz[iz][2] + m[14];
            if z > -0.25 || -z > reach {
                continue;
            }
            let x = cx[ix][0] + cy[iy][0] + cz[iz][0] + m[12];
            let y = cx[ix][1] + cy[iy][1] + cz[iz][1] + m[13];
            // View.pixel
            let u = 0.5 * (1.0 + (p0 * x + p4 * y) / -z - p8);
            let v = 0.5 * (1.0 - (p1 * x + p5 * y) / -z + p9);
            let pi = (u * u0 + v * u4 + u12) * wf;
            let pj = (u * u1 + v * u5 + u13) * hf;
            if !(pi >= 0.0 && pj >= 0.0 && pi < wf && pj < hf) {
                continue;
            }
            let idx = (floor(pj) * wf + floor(pi)) as usize;
            let d = dep(idx);
            if !inside(d, far) {
                if has_clear && s > 0 {
                    let clearance = ld::<f32>(clear_to + 4 * idx) as f64 + z;
                    if s >= 6 && clearance > 0.5 {
                        changed |= observe_free(t, b, i, xx - ox, yy - oy, zz - oz);
                    }
                    if s <= 8 && ld::<u8>(b + MISSES + i) > 0 && clearance > 0.75 {
                        changed |= miss(t, b, i, clearance, multi, stable_variance);
                    }
                }
                continue;
            }
            let band = band_at(d);
            let mut residual = d + z;
            if has_labels {
                let label = ld::<u8>(labels + idx) as usize;
                if label != 0 && abs(residual) < 4.0 * band {
                    let q = planes + 32 * (label - 1);
                    residual = ld::<f64>(q + 24) - ld::<f64>(q) * xx - ld::<f64>(q + 8) * yy - ld::<f64>(q + 16) * zz;
                }
            }
            if residual < -band {
                continue;
            }
            if residual > band && (!robust || (s == 0 && !multi)) {
                continue;
            }
            let threshold = jmax(0.06, d * 0.04);
            let edge = idx < w || idx >= w * (h - 1) || idx % w == 0 || idx % w == w - 1
                || abs(dep(idx - 1) - d) > threshold || abs(dep(idx + 1) - d) > threshold
                || abs(dep(idx - w) - d) > threshold || abs(dep(idx + w) - d) > threshold;
            if residual > band && (!multi || edge || residual > band * 1.5) {
                if s == 0 {
                    if !edge && residual > 0.08 {
                        let k = b + MISSES + i;
                        let next = ld::<u8>(k) + 1;
                        st::<u8>(k, if next < 3 { next } else { 3 });
                    }
                    continue;
                }
                if edge && !multi {
                    continue;
                }
                let clearance = if edge { nearest_depth(depth, idx, w, len, far) + z } else { residual };
                let margin = threshold * (if multi { 0.25 } else { 0.5 });
                if clearance > band + margin {
                    changed |= miss(t, b, i, clearance, multi, stable_variance);
                }
                continue;
            }
            if multi && s == 0 && ld::<u8>(b + MISSES + i) >= 3 && ld::<u8>(confirmed + idx) == 0 {
                st::<u8>(b + MISSES + i, 0);
                continue;
            }
            let distance = ld::<f32>(b + 4 * i) as f64;
            let delta = jmin(residual, band) - distance;
            let reliability = if residual > band {
                0.15 / (1.0 + (if distance < 0.0 { delta / band } else { 0.0 }))
            } else if robust {
                (if edge { 0.28 } else { 1.0 }) * (ld::<f32>(incidence + 4 * idx) as f64) / (1.0 + 0.18 * d * d)
                    / (1.0 + (if s != 0 { abs(delta) / band } else { 0.0 }))
            } else {
                1.0
            };
            if !(reliability > 0.0) {
                continue;
            }
            let weight = ld::<f32>(b + WEIGHT + 4 * i) as f64 + reliability;
            let alpha = reliability / weight;
            st::<f32>(b + 4 * i, (distance + alpha * delta) as f32);
            let variance = ld::<f32>(b + VARIANCE + 4 * i) as f64;
            st::<f32>(b + VARIANCE + 4 * i, ((1.0 - alpha) * (variance + alpha * delta * delta)) as f32);
            st::<f32>(b + WEIGHT + 4 * i, jmin(8.0, weight) as f32);
            if s >= 6 {
                observe_surface(b, i);
            }
            st::<u8>(b + MISSES + i, 0);
            st::<u8>(b + SUPPORT + i, if s + 1 < 255 { (s + 1) as u8 } else { 255 });
            if s >= 1 {
                changed |= affected(t, i);
            }
        }
        st::<u8>(out + e, changed as u8);
    }
}

#[inline(always)]
unsafe fn disputed(b: usize, k: usize) -> bool {
    opposed(ld::<u16>(b + FREE + 2 * k) as u32)
}

/// Marching Cubes over one block. `blocks` holds the addresses of the block
/// and its seven higher neighbors (0 where absent), in corner order. Writes
/// vertex positions (3 floats each) and stats (2 floats each), returns the
/// number of position floats.
#[no_mangle]
pub unsafe extern "C" fn mesh(t: usize, blocks: usize, ox: i32, oy: i32, oz: i32, cell: f64, partial: i32, fitted: i32,
    positions: usize, stats: usize) -> usize {
    let partial = partial != 0;
    let fitted = fitted != 0;
    let single: u32 = if fitted { 3 } else { 6 };
    let bl: [usize; 8] = core::array::from_fn(|c| ld::<u32>(blocks + 4 * c) as usize);
    let b = bl[0];
    let sup = |a: usize, k: usize| ld::<u8>(a + SUPPORT + k) as u32;
    let mut np = 0usize;
    let mut ns = 0usize;
    let mut dist = [0f32; 8];
    let mut spread = [0f32; 8];
    let mut support = [0u32; 8];
    // Per grid row (y, z): which of the 8 voxels are observed (support of at
    // least 2) and which are negative, as bit masks.
    let mut observed = [0u32; 64];
    let mut negative = [0u32; 64];
    let zero = f32x4_splat(0.0);
    let two = u8x16_splat(2);
    for r in 0..64usize {
        let d = b + 4 * 8 * r;
        let lo = f32x4_lt(v128_load(d as *const v128), zero);
        let hi = f32x4_lt(v128_load((d + 16) as *const v128), zero);
        negative[r] = (i32x4_bitmask(lo) as u32) | ((i32x4_bitmask(hi) as u32) << 4);
        let s8 = v128_load64_zero((b + SUPPORT + 8 * r) as *const u64);
        observed[r] = (u8x16_bitmask(u8x16_ge(s8, two)) as u32) & 255;
    }
    let mut skip = 0u32;
    'cells: for i in 0..512usize {
        let x = i & 7;
        let y = (i >> 3) & 7;
        let z = i >> 6;
        // Most observed cells are empty space or solid interior: skip a cell
        // inside the block whose eight corners are observed and on one side.
        if x == 0 && y < 7 && z < 7 {
            let r = i >> 3;
            let (r1, r2, r3) = (r + 1, r + 8, r + 9);
            let all = observed[r] & observed[r1] & observed[r2] & observed[r3];
            let neg = negative[r] & negative[r1] & negative[r2] & negative[r3];
            let pos = !(negative[r] | negative[r1] | negative[r2] | negative[r3]);
            skip = all & (all >> 1) & ((neg & (neg >> 1)) | (pos & (pos >> 1))) & 0x7f;
        }
        if sup(b, i) < 2 && (!partial || (x < 7 && y < 7 && sup(b, i + 1) < single && sup(b, i + 8) < single)) {
            continue;
        }
        if y < 7 && z < 7 && (skip >> x) & 1 != 0 {
            continue;
        }
        let mut code: u32 = 0;
        let mut missing: u32 = 0;
        let mut disputed_mask: u32 = 0;
        let mut unknown: u32 = 0;
        let mut minimum: u32 = 255;
        for c in 0..8usize {
            let adj = bl[ld::<u8>(t + T_OWNER + i * 8 + c) as usize];
            let k = ld::<u16>(t + T_SAMPLE + 2 * (i * 8 + c)) as usize;
            if adj == 0 || sup(adj, k) < 2 {
                if !partial {
                    continue 'cells;
                }
                unknown += 1;
                if unknown > 2 || minimum < (if unknown == 1 { single } else { 6 }) {
                    continue 'cells;
                }
                missing |= 1 << c;
                continue;
            }
            let s = sup(adj, k);
            if s < minimum {
                minimum = s;
            }
            if unknown != 0 && minimum < (if unknown == 1 { single } else { 6 }) {
                continue 'cells;
            }
            if s >= 6 && disputed(adj, k) {
                disputed_mask |= 1 << c;
            }
            dist[c] = ld::<f32>(adj + 4 * k);
            support[c] = s;
            spread[c] = ld::<f32>(adj + VARIANCE + 4 * k);
            if dist[c] < 0.0 {
                code |= 1 << c;
            }
        }
        if code == 0 {
            continue;
        }
        if fitted && unknown == 1 {
            code = ld::<u8>(t + T_PARTIAL + (31 - missing.leading_zeros()) as usize * 256 + code as usize) as u32;
        } else {
            code |= missing;
        }
        if code == 255 {
            continue;
        }
        let mut k = 16 * code as usize;
        loop {
            let e = ld::<i32>(t + T_TRI + 4 * k);
            if e == -1 {
                break;
            }
            if (ld::<u8>(t + T_TRICORNERS + k) as u32) & (missing | disputed_mask) != 0 {
                k += 3;
                continue;
            }
            let u = ld::<u8>(t + T_EDGES + 2 * e as usize) as usize;
            let v = ld::<u8>(t + T_EDGES + 2 * e as usize + 1) as usize;
            let du = dist[u] as f64;
            let a = du / (du - dist[v] as f64);
            for axis in 0..3usize {
                let from = ld::<u8>(t + T_CORNERS + 3 * u + axis) as f64;
                let to = ld::<u8>(t + T_CORNERS + 3 * v + axis) as f64;
                let o = [ox, oy, oz][axis] as f64 + [x, y, z][axis] as f64;
                st::<f32>(positions + 4 * np, ((o + from + a * (to - from)) * cell) as f32);
                np += 1;
            }
            let su = support[u];
            let sv = support[v];
            st::<f32>(stats + 4 * ns, (if su < sv { su } else { sv }) as f32);
            st::<f32>(stats + 4 * ns + 4, sqrt(spread[u] as f64 * (1.0 - a) + spread[v] as f64 * a) as f32);
            ns += 2;
            k += 1;
        }
    }
    np
}

// The free-space and miss rules of one voxel, for tests (tests/geometry.test.mjs).
#[no_mangle]
pub unsafe extern "C" fn voxel_observe_free(t: usize, b: usize, i: usize, x: f64, y: f64, z: f64) -> u32 {
    observe_free(t, b, i, x, y, z)
}
#[no_mangle]
pub unsafe extern "C" fn voxel_observe_surface(b: usize, i: usize) {
    observe_surface(b, i)
}
#[no_mangle]
pub unsafe extern "C" fn voxel_miss(t: usize, b: usize, i: usize, clearance: f64, multi: i32, stable_variance: f64) -> u32 {
    miss(t, b, i, clearance, multi != 0, stable_variance)
}

/// Test each measurement of a view against other viewpoints (sections.ts
/// votes). `view`: f64 toViewUV[16], invProjection[16], toWorld[16], width,
/// height. `refs`: per reference 52 f64: toCamera[16], projection[16],
/// uv[16], width, height, depth address. Writes agree and clear counts (u16
/// pairs) for every `step`-th pixel and returns how many were visited.
#[no_mangle]
pub unsafe extern "C" fn votes(view: usize, depth: usize, refs: usize, nrefs: usize, step: usize, far: f64, out: usize, from: usize, to: usize) -> usize {
    let a = |k: usize| f64x2_splat(ld::<f64>(view + 8 * k));
    let b = |k: usize| f64x2_splat(ld::<f64>(view + 8 * (16 + k)));
    let c = |k: usize| f64x2_splat(ld::<f64>(view + 8 * (32 + k)));
    let wf = ld::<f64>(view + 8 * 48);
    let hf = ld::<f64>(view + 8 * 49);
    let w = wf as usize;
    let len = w * hf as usize;
    let one = f64x2_splat(1.0);
    let two = f64x2_splat(2.0);
    let half = f64x2_splat(0.5);
    let zero = f64x2_splat(0.0);
    let n = if to < (len + step - 1) / step { to } else { (len + step - 1) / step };
    // Two measurements at a time, one per lane, each with the arithmetic of
    // View.point and View.pixel.
    let mut k = from;
    while k < n {
        let i0 = k * step;
        let i1 = if k + 1 < n { i0 + step } else { i0 };
        let d0 = ld::<f32>(depth + 4 * i0) as f64;
        let d1 = ld::<f32>(depth + 4 * i1) as f64;
        let ok0 = inside(d0, far);
        let ok1 = inside(d1, far) && k + 1 < n;
        let mut agree = [0u32; 2];
        let mut clear = [0u32; 2];
        if ok0 || ok1 {
            let d = f64x2(d0, d1);
            let u = f64x2_div(f64x2_add(f64x2((i0 % w) as f64, (i1 % w) as f64), half), f64x2_splat(wf));
            let v = f64x2_div(f64x2_add(f64x2((i0 / w) as f64, (i1 / w) as f64), half), f64x2_splat(hf));
            let dot4 = |e0: v128, e1: v128, e2: v128, e3: v128, x: v128, y: v128, z: v128| {
                f64x2_add(f64x2_add(f64x2_add(f64x2_mul(e0, x), f64x2_mul(e1, y)), f64x2_mul(e2, z)), e3)
            };
            let mut s = f64x2_div(one, dot4(a(3), a(7), a(11), a(15), u, v, zero));
            let px0 = f64x2_sub(f64x2_mul(two, f64x2_mul(dot4(a(0), a(4), a(8), a(12), u, v, zero), s)), one);
            let py0 = f64x2_sub(one, f64x2_mul(two, f64x2_mul(dot4(a(1), a(5), a(9), a(13), u, v, zero), s)));
            s = f64x2_div(one, dot4(b(3), b(7), b(11), b(15), px0, py0, zero));
            let mut px = f64x2_mul(dot4(b(0), b(4), b(8), b(12), px0, py0, zero), s);
            let mut py = f64x2_mul(dot4(b(1), b(5), b(9), b(13), px0, py0, zero), s);
            let mut pz = f64x2_mul(dot4(b(2), b(6), b(10), b(14), px0, py0, zero), s);
            let scale = f64x2_div(f64x2_neg(d), pz);
            px = f64x2_mul(px, scale);
            py = f64x2_mul(py, scale);
            pz = f64x2_mul(pz, scale);
            s = f64x2_div(one, dot4(c(3), c(7), c(11), c(15), px, py, pz));
            let qx = f64x2_mul(dot4(c(0), c(4), c(8), c(12), px, py, pz), s);
            let qy = f64x2_mul(dot4(c(1), c(5), c(9), c(13), px, py, pz), s);
            let qz = f64x2_mul(dot4(c(2), c(6), c(10), c(14), px, py, pz), s);
            for o in 0..nrefs {
                let r = refs + 8 * 52 * o;
                let e = |k: usize| f64x2_splat(ld::<f64>(r + 8 * k));
                let ww = f64x2_div(one, dot4(e(3), e(7), e(11), e(15), qx, qy, qz));
                let cz = f64x2_mul(dot4(e(2), e(6), e(10), e(14), qx, qy, qz), ww);
                let cx = f64x2_mul(dot4(e(0), e(4), e(8), e(12), qx, qy, qz), ww);
                let cy = f64x2_mul(dot4(e(1), e(5), e(9), e(13), qx, qy, qz), ww);
                // View.pixel
                let p = |k: usize| f64x2_splat(ld::<f64>(r + 8 * (16 + k)));
                let m = |k: usize| f64x2_splat(ld::<f64>(r + 8 * (32 + k)));
                let rw = ld::<f64>(r + 8 * 48);
                let rh = ld::<f64>(r + 8 * 49);
                let nz = f64x2_neg(cz);
                let pu = f64x2_mul(half, f64x2_sub(f64x2_add(one, f64x2_div(f64x2_add(f64x2_mul(p(0), cx), f64x2_mul(p(4), cy)), nz)), p(8)));
                let pv = f64x2_mul(half, f64x2_add(f64x2_sub(one, f64x2_div(f64x2_add(f64x2_mul(p(1), cx), f64x2_mul(p(5), cy)), nz)), p(9)));
                let pi = f64x2_mul(f64x2_add(f64x2_add(f64x2_mul(pu, m(0)), f64x2_mul(pv, m(4))), m(12)), f64x2_splat(rw));
                let pj = f64x2_mul(f64x2_add(f64x2_add(f64x2_mul(pu, m(1)), f64x2_mul(pv, m(5))), m(13)), f64x2_splat(rh));
                let fi = f64x2_floor(pi);
                let fj = f64x2_floor(pj);
                let rdepth = ld::<f64>(r + 8 * 50) as usize;
                for lane in 0..2usize {
                    if !(if lane == 0 { ok0 } else { ok1 }) {
                        continue;
                    }
                    let (z1, i1, j1, ii, jj) = if lane == 0 {
                        (f64x2_extract_lane::<0>(cz), f64x2_extract_lane::<0>(pi), f64x2_extract_lane::<0>(pj),
                            f64x2_extract_lane::<0>(fi), f64x2_extract_lane::<0>(fj))
                    } else {
                        (f64x2_extract_lane::<1>(cz), f64x2_extract_lane::<1>(pi), f64x2_extract_lane::<1>(pj),
                            f64x2_extract_lane::<1>(fi), f64x2_extract_lane::<1>(fj))
                    };
                    if z1 > -0.3 || z1 < -far {
                        continue;
                    }
                    if !(i1 >= 0.0 && j1 >= 0.0 && i1 < rw && j1 < rh) {
                        continue;
                    }
                    let kk = (jj * rw + ii) as usize;
                    let zd = ld::<f32>(rdepth + 4 * kk) as f64;
                    if !inside(zd, far) {
                        continue;
                    }
                    let tolerance = jmax(0.05, 0.035 * zd);
                    if abs(zd + z1) < tolerance {
                        agree[lane] += 1;
                    } else if zd + z1 > tolerance {
                        clear[lane] += 1;
                    }
                }
            }
        }
        st::<u16>(out + 4 * k, agree[0] as u16);
        st::<u16>(out + 4 * k + 2, clear[0] as u16);
        if k + 1 < n {
            st::<u16>(out + 4 * k + 4, agree[1] as u16);
            st::<u16>(out + 4 * k + 6, clear[1] as u16);
        }
        k += 2;
    }
    n
}

/// The world point of every pixel at its depth (View.point, same order of
/// operations). `view` as for votes; `out` f64 x, y, z per pixel.
#[no_mangle]
pub unsafe extern "C" fn points(view: usize, depth: usize, out: usize) {
    let a = |k: usize| f64x2_splat(ld::<f64>(view + 8 * k));
    let b = |k: usize| f64x2_splat(ld::<f64>(view + 8 * (16 + k)));
    let c = |k: usize| f64x2_splat(ld::<f64>(view + 8 * (32 + k)));
    let wf = ld::<f64>(view + 8 * 48);
    let hf = ld::<f64>(view + 8 * 49);
    let w = wf as usize;
    let len = w * hf as usize;
    let one = f64x2_splat(1.0);
    let two = f64x2_splat(2.0);
    let half = f64x2_splat(0.5);
    let zero = f64x2_splat(0.0);
    let dot4 = |e0: v128, e1: v128, e2: v128, e3: v128, x: v128, y: v128, z: v128| {
        f64x2_add(f64x2_add(f64x2_add(f64x2_mul(e0, x), f64x2_mul(e1, y)), f64x2_mul(e2, z)), e3)
    };
    let mut i0 = 0;
    while i0 < len {
        let i1 = if i0 + 1 < len { i0 + 1 } else { i0 };
        let d0 = ld::<f32>(depth + 4 * i0) as f64;
        let d1 = ld::<f32>(depth + 4 * i1) as f64;
        let d = f64x2(d0, d1);
        let u = f64x2_div(f64x2_add(f64x2((i0 % w) as f64, (i1 % w) as f64), half), f64x2_splat(wf));
        let v = f64x2_div(f64x2_add(f64x2((i0 / w) as f64, (i1 / w) as f64), half), f64x2_splat(hf));
        let mut s = f64x2_div(one, dot4(a(3), a(7), a(11), a(15), u, v, zero));
        let px0 = f64x2_sub(f64x2_mul(two, f64x2_mul(dot4(a(0), a(4), a(8), a(12), u, v, zero), s)), one);
        let py0 = f64x2_sub(one, f64x2_mul(two, f64x2_mul(dot4(a(1), a(5), a(9), a(13), u, v, zero), s)));
        s = f64x2_div(one, dot4(b(3), b(7), b(11), b(15), px0, py0, zero));
        let mut px = f64x2_mul(dot4(b(0), b(4), b(8), b(12), px0, py0, zero), s);
        let mut py = f64x2_mul(dot4(b(1), b(5), b(9), b(13), px0, py0, zero), s);
        let mut pz = f64x2_mul(dot4(b(2), b(6), b(10), b(14), px0, py0, zero), s);
        let scale = f64x2_div(f64x2_neg(d), pz);
        px = f64x2_mul(px, scale);
        py = f64x2_mul(py, scale);
        pz = f64x2_mul(pz, scale);
        s = f64x2_div(one, dot4(c(3), c(7), c(11), c(15), px, py, pz));
        let qx = f64x2_mul(dot4(c(0), c(4), c(8), c(12), px, py, pz), s);
        let qy = f64x2_mul(dot4(c(1), c(5), c(9), c(13), px, py, pz), s);
        let qz = f64x2_mul(dot4(c(2), c(6), c(10), c(14), px, py, pz), s);
        let put = |i: usize, x: f64, y: f64, z: f64| {
            let o = out + 24 * i;
            st::<f64>(o, x);
            st::<f64>(o + 8, y);
            st::<f64>(o + 16, z);
        };
        put(i0, f64x2_extract_lane::<0>(qx), f64x2_extract_lane::<0>(qy), f64x2_extract_lane::<0>(qz));
        if i0 + 1 < len {
            put(i1, f64x2_extract_lane::<1>(qx), f64x2_extract_lane::<1>(qy), f64x2_extract_lane::<1>(qz));
        }
        i0 += 2;
    }
}

// Close-up occupancy votes (detail.ts reconstruct). Grid parameters (f64):
// x, y, z (grid origin in steps), w, h, l, step, height, margin, tolerance.
// Per reference 64 f64: toCamera[16], projection[16], uv[16], width, height,
// then addresses of depth (f32), raised (u8), confidence (f32), prediction
// (f32), likelihood (u8), mask (u8, 320 x 320), each 0 when absent, the
// photo grid width and height, trust (NaN when absent) and the sector.
const R_DEPTH: usize = 50;
const R_RAISED: usize = 51;
const R_CONFIDENCE: usize = 52;
const R_PREDICTION: usize = 53;
const R_LIKELIHOOD: usize = 54;
const R_MASK: usize = 55;
const R_GRAYW: usize = 56;
const R_GRAYH: usize = 57;
const R_TRUST: usize = 58;
const R_SECTOR: usize = 59;

/// The occupancy field and support of z-slices [from, to) of the grid.
#[no_mangle]
pub unsafe extern "C" fn detail_field(grid: usize, refs: usize, nrefs: usize, field: usize, support: usize, from: usize, to: usize) {
    let g = |k: usize| ld::<f64>(grid + 8 * k);
    let (gx, gy, gz) = (g(0), g(1), g(2));
    let w = g(3) as usize;
    let h = g(4) as usize;
    let step = g(6);
    let height = g(7);
    let margin = g(8);
    let tolerance = g(9);
    for k in from..to {
        for j in 0..h {
            // Voxel heights, as JavaScript computes them per voxel.
            let contact = jmax(0.0, 1.0 - (j as f64) * step / jmin(0.04, 2.0 * tolerance));
            let threshold = 0.83 - 0.15 * contact;
            for i in 0..w {
                let index = i + w * (j + h * k);
                let px = (gx + i as f64) * step;
                let py = (gy + j as f64) * step;
                let pz = (gz + k as f64) * step;
                let mut counts = [0u8; 9];
                let mut hits = [0f32; 9];
                let mut votes = 0u32;
                let mut near = 0u32;
                for o in 0..nrefs {
                    let r = refs + 8 * 64 * o;
                    let e = |k: usize| ld::<f64>(r + 8 * k);
                    let ww = 1.0 / (e(3) * px + e(7) * py + e(11) * pz + e(15));
                    let qz = (e(2) * px + e(6) * py + e(10) * pz + e(14)) * ww;
                    if qz >= -0.15 {
                        continue;
                    }
                    let qx = (e(0) * px + e(4) * py + e(8) * pz + e(12)) * ww;
                    let qy = (e(1) * px + e(5) * py + e(9) * pz + e(13)) * ww;
                    // View.pixel
                    let p = |k: usize| ld::<f64>(r + 8 * (16 + k));
                    let m = |k: usize| ld::<f64>(r + 8 * (32 + k));
                    let rw = e(48);
                    let rh = e(49);
                    let u = 0.5 * (1.0 + (p(0) * qx + p(4) * qy) / -qz - p(8));
                    let v = 0.5 * (1.0 - (p(1) * qx + p(5) * qy) / -qz + p(9));
                    let pi = (u * m(0) + v * m(4) + m(12)) * rw;
                    let pj = (u * m(1) + v * m(5) + m(13)) * rh;
                    if !(pi >= 0.0 && pj >= 0.0 && pi < rw && pj < rh) {
                        continue;
                    }
                    let pixel = (floor(pj) * rw + floor(pi)) as usize;
                    let d = ld::<f32>(e(R_DEPTH) as usize + 4 * pixel) as f64;
                    let delta = d + qz;
                    if !(d >= 0.3 && d < 1.5) || delta < -height * 1.5 {
                        continue;
                    }
                    let sector = e(R_SECTOR) as usize;
                    counts[sector] = counts[sector].wrapping_add(1);
                    let conf = e(R_CONFIDENCE) as usize;
                    let color = if conf != 0 { ld::<f32>(conf + 4 * pixel) as f64 } else { 0.0 };
                    let raised = ld::<u8>(e(R_RAISED) as usize + pixel) != 0;
                    let visible = (delta < margin || (delta < height * 2.5 && color > 0.65)) && (raised || color > 0.6);
                    let mut hit = if visible { if raised { 1.0 + jmin(0.0, color) } else { color } } else { 0.0 };
                    let prediction = e(R_PREDICTION) as usize;
                    if prediction != 0 {
                        let mut probability = ld::<f32>(prediction + 4 * pixel) as f64;
                        let likelihood = e(R_LIKELIHOOD) as usize;
                        if likelihood != 0 {
                            let gw = e(R_GRAYW);
                            let gh = e(R_GRAYH);
                            let x = floor(gw * 0.5 * (1.0 + (p(0) * qx + p(4) * qy) / -qz - p(8)));
                            let y = floor(gh * 0.5 * (1.0 - (p(1) * qx + p(5) * qy) / -qz + p(9)));
                            if x >= 0.0 && y >= 0.0 && x < gw && y < gh {
                                let l = ld::<u8>(likelihood + (x + y * gw) as usize);
                                if l < 255 {
                                    probability = l as f64 / 254.0;
                                }
                            }
                        }
                        let mask = e(R_MASK) as usize;
                        if mask != 0 {
                            let x = floor(160.0 * (1.0 + (p(0) * qx + p(4) * qy) / -qz - p(8)));
                            let y = floor(160.0 * (1.0 - (p(1) * qx + p(5) * qy) / -qz + p(9)));
                            if x >= 0.0 && y >= 0.0 && x < 320.0 && y < 320.0 {
                                probability = ld::<u8>(mask + (x + y * 320.0) as usize) as f64 / 255.0 * (1.0 + 0.7 * jmin(0.0, color));
                            }
                        }
                        let trust = e(R_TRUST);
                        let weight = 0.55 * jmin(1.0, if trust == trust { trust } else { 1.0 });
                        if probability >= 0.0 {
                            hit = weight * hit + (1.0 - weight) * probability;
                        }
                    }
                    hits[sector] = (hits[sector] as f64 + hit) as f32;
                    if if prediction != 0 { hit > 0.5 } else { visible } {
                        votes += 1;
                        if abs(delta) < height * 0.52 {
                            near += 1;
                        }
                    }
                }
                let mut score = 0.0f64;
                let mut weight = 0.0f64;
                for s in 0..9usize {
                    if counts[s] != 0 {
                        let v = if counts[s] < 3 { counts[s] } else { 3 } as f64;
                        score += v * hits[s] as f64 / counts[s] as f64;
                        weight += v;
                    }
                }
                st::<u8>(support + index, votes as u8);
                let s = if weight != 0.0 { score / weight } else { 0.0 };
                let value = if votes >= 5 && near >= 2 && weight >= 6.0 {
                    if s > threshold { (threshold - s) / (1.0 - threshold) } else { (threshold - s) / threshold }
                } else {
                    1.0
                };
                st::<f32>(field + 4 * index, value as f32);
            }
        }
    }
}
