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
fn abs32(x: f32) -> f32 {
    f32::from_bits(x.to_bits() & 0x7fff_ffff)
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
        // World coordinates of the grid lines, and the camera-space terms of
        // each, so that a voxel's camera point is a sum of three terms.
        let mut gx = [0f64; 8];
        let mut gy = [0f64; 8];
        let mut gz = [0f64; 8];
        for k in 0..8usize {
            gx[k] = bx * size + (k as f64) * cell;
            gy[k] = by * size + (k as f64) * cell;
            gz[k] = bz * size + (k as f64) * cell;
        }
        // Four voxels along x per f32x4: projection and the frustum and range
        // culls in SIMD, the update rules per surviving lane.
        let f = |v: f64| f32x4_splat(v as f32);
        let lane = |hh: usize, a: usize| {
            let g = |l: usize| (m[a] * gx[4 * hh + l]) as f32;
            f32x4(g(0), g(1), g(2), g(3))
        };
        let cxv = [[lane(0, 0), lane(0, 1), lane(0, 2)], [lane(1, 0), lane(1, 1), lane(1, 2)]];
        let (vp0, vp1, vp4, vp5, vp8, vp9) = (f(p0), f(p1), f(p4), f(p5), f(p8), f(p9));
        let (vu0, vu1, vu4, vu5, vu12, vu13) = (f(u0), f(u1), f(u4), f(u5), f(u12), f(u13));
        let (vw, vh) = (f(wf), f(hf));
        let half = f32x4_splat(0.5);
        let onev = f32x4_splat(1.0);
        let zero = f32x4_splat(0.0);
        let near = f32x4_splat(-0.25);
        let farv = f32x4_splat(-reach as f32);
        for r in 0..64usize {
            let (iy, iz) = (r & 7, r >> 3);
            let (yy, zz) = (gy[iy], gz[iz]);
            let ry = |a: usize| f(m[4 + a] * yy + m[8 + a] * zz + m[12 + a]);
            let (tx, ty, tz) = (ry(0), ry(1), ry(2));
            for hh in 0..2usize {
                let i0 = r * 8 + 4 * hh;
                let z = f32x4_add(cxv[hh][2], tz);
                let x = f32x4_add(cxv[hh][0], tx);
                let y = f32x4_add(cxv[hh][1], ty);
                let inv = f32x4_div(onev, f32x4_neg(z));
                let u = f32x4_mul(half, f32x4_sub(f32x4_add(onev, f32x4_mul(f32x4_add(f32x4_mul(vp0, x), f32x4_mul(vp4, y)), inv)), vp8));
                let v = f32x4_mul(half, f32x4_add(f32x4_sub(onev, f32x4_mul(f32x4_add(f32x4_mul(vp1, x), f32x4_mul(vp5, y)), inv)), vp9));
                let pi = f32x4_mul(f32x4_add(f32x4_add(f32x4_mul(u, vu0), f32x4_mul(v, vu4)), vu12), vw);
                let pj = f32x4_mul(f32x4_add(f32x4_add(f32x4_mul(u, vu1), f32x4_mul(v, vu5)), vu13), vh);
                let mut keep = v128_and(v128_and(f32x4_le(z, near), f32x4_ge(z, farv)),
                    v128_and(v128_and(f32x4_ge(pi, zero), f32x4_ge(pj, zero)), v128_and(f32x4_lt(pi, vw), f32x4_lt(pj, vh))));
                if old {
                    // An old block only updates voxels that have support.
                    let sv = u32x4_extend_low_u16x8(u16x8_extend_low_u8x16(v128_load32_zero((b + SUPPORT + i0) as *const u32)));
                    keep = v128_and(keep, v128_not(i32x4_eq(sv, i32x4_splat(0))));
                }
                let mut bits = i32x4_bitmask(keep) as u32;
                if bits == 0 {
                    continue;
                }
                let idv = i32x4_add(i32x4_mul(i32x4_trunc_sat_f32x4(pj), i32x4_splat(w as i32)), i32x4_trunc_sat_f32x4(pi));
                let ids: [i32; 4] = core::mem::transmute(idv);
                let zs: [f32; 4] = core::mem::transmute(z);
                while bits != 0 {
                    let l = bits.trailing_zeros() as usize;
                    bits &= bits - 1;
                    let i = i0 + l;
                    let xx = gx[4 * hh + l];
                    let s = ld::<u8>(b + SUPPORT + i) as u32;
                    let z = zs[l] as f64;
                    let idx = ids[l] as usize;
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
                    let mut snapped = false;
                    if has_labels {
                        let label = ld::<u8>(labels + idx) as usize;
                        if label != 0 && abs(residual) < 4.0 * band {
                            let q = planes + 32 * (label - 1);
                            snapped = true;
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
                    // A plane fitted to repeated tiles across the scan stands in for a
                    // second view, as in the visibility check (planar-prior MVS, Xu and
                    // Tao 2020): blank walls seen once still mesh.
                    let add = if snapped && s < 2 { 2 } else { 1 };
                    st::<u8>(b + SUPPORT + i, if s + add < 255 { (s + add) as u8 } else { 255 });
                    if s + add >= 2 {
                        changed |= affected(t, i);
                    }

                }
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
        if sup(b, i) < 2 && (!partial || (x < 7 && y < 7 && sup(b, i + 1) < 2 && sup(b, i + 8) < 2)) {
            continue;
        }
        if y < 7 && z < 7 && (skip >> x) & 1 != 0 {
            continue;
        }
        let mut code: u32 = 0;
        let mut missing: u32 = 0;
        let mut disputed_mask: u32 = 0;
        let mut unknown: u32 = 0;
        for c in 0..8usize {
            let adj = bl[ld::<u8>(t + T_OWNER + i * 8 + c) as usize];
            let k = ld::<u16>(t + T_SAMPLE + 2 * (i * 8 + c)) as usize;
            if adj == 0 || sup(adj, k) < 2 {
                if !partial {
                    continue 'cells;
                }
                // Close a gap at the edge of the observed volume: up to two
                // unobserved corners of a cell whose other corners are
                // observed (a hole the views did not reach). Requiring more
                // support of the other corners (6 views, or 3 on fitted
                // planes) left 28 % of the hallway's missed rays on such
                // cells; without it coverage rose 2.7 points summed over
                // the recordings and photo edges 1.4 mm (2026-12-17).
                unknown += 1;
                if unknown > 2 {
                    continue 'cells;
                }
                missing |= 1 << c;
                continue;
            }
            let s = sup(adj, k);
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
/// votes), four measurements per f32x4. `xs`, `ys`, `zs`: the view's world
/// points (frame_points) and `depth` its depth, f32 per pixel. `refs`: per
/// reference 52 f32: toCamera[16] (rigid), projection[16], uv[16], width,
/// height, then the depth address as u32. Writes agree and clear counts (u16 pairs) for every
/// `step`-th pixel in measurements [from, to) and returns the count. With
/// `enough` > 0 a group of four stops testing references once every live
/// lane has that many agreeing views: its counts are then partial.
#[no_mangle]
pub unsafe extern "C" fn votes(xs: usize, ys: usize, zs: usize, depth: usize, len: usize, refs: usize, nrefs: usize, step: usize,
    far: f64, enough: u32, out: usize, from: usize, to: usize) -> usize {
    let n = (len + step - 1) / step;
    let enoughv = i32x4_splat(enough as i32);
    let to = if to < n { to } else { n };
    let farf = far as f32;
    let near = f32x4_splat(0.3);
    let farv = f32x4_splat(farf);
    let half = f32x4_splat(0.5);
    let one = f32x4_splat(1.0);
    let zero = f32x4_splat(0.0);
    let mut k = from;
    while k < to {
        let lanes = if to - k < 4 { to - k } else { 4 };
        let px = |l: usize| (k + if l < lanes { l } else { 0 }) * step;
        let gather = |a: usize| f32x4(ld::<f32>(a + 4 * px(0)), ld::<f32>(a + 4 * px(1)), ld::<f32>(a + 4 * px(2)), ld::<f32>(a + 4 * px(3)));
        let d = gather(depth);
        let mut live = v128_and(f32x4_ge(d, near), f32x4_le(d, farv));
        if lanes < 4 {
            let m: [i32; 4] = [-1, if lanes > 1 { -1 } else { 0 }, if lanes > 2 { -1 } else { 0 }, 0];
            live = v128_and(live, core::mem::transmute(m));
        }
        let mut agree = i32x4_splat(0);
        let mut clear = i32x4_splat(0);
        if v128_any_true(live) {
            let (wx, wy, wz) = (gather(xs), gather(ys), gather(zs));
            for o in 0..nrefs {
                let r = refs + 4 * 52 * o;
                let e = |q: usize| v128_load32_splat((r + 4 * q) as *const u32);
                let dot = |e0: v128, e1: v128, e2: v128, e3: v128| {
                    f32x4_add(f32x4_add(f32x4_add(f32x4_mul(e0, wx), f32x4_mul(e1, wy)), f32x4_mul(e2, wz)), e3)
                };
                let cz = dot(e(2), e(6), e(10), e(14));
                let cx = dot(e(0), e(4), e(8), e(12));
                let cy = dot(e(1), e(5), e(9), e(13));
                // View.pixel
                let p = |q: usize| e(16 + q);
                let m = |q: usize| e(32 + q);
                let rw = ld::<f32>(r + 4 * 48);
                let rh = ld::<f32>(r + 4 * 49);
                let inv = f32x4_div(one, f32x4_neg(cz));
                let pu = f32x4_mul(half, f32x4_sub(f32x4_add(one, f32x4_mul(f32x4_add(f32x4_mul(p(0), cx), f32x4_mul(p(4), cy)), inv)), p(8)));
                let pv = f32x4_mul(half, f32x4_add(f32x4_sub(one, f32x4_mul(f32x4_add(f32x4_mul(p(1), cx), f32x4_mul(p(5), cy)), inv)), p(9)));
                let pi = f32x4_mul(f32x4_add(f32x4_add(f32x4_mul(pu, m(0)), f32x4_mul(pv, m(4))), m(12)), f32x4_splat(rw));
                let pj = f32x4_mul(f32x4_add(f32x4_add(f32x4_mul(pu, m(1)), f32x4_mul(pv, m(5))), m(13)), f32x4_splat(rh));
                // In front within range and on the reference's image.
                let ok = v128_and(v128_and(live, v128_and(f32x4_le(cz, f32x4_splat(-0.3)), f32x4_ge(cz, f32x4_splat(-farf)))),
                    v128_and(v128_and(f32x4_ge(pi, zero), f32x4_ge(pj, zero)), v128_and(f32x4_lt(pi, f32x4_splat(rw)), f32x4_lt(pj, f32x4_splat(rh)))));
                if !v128_any_true(ok) {
                    continue;
                }
                let idx = i32x4_add(i32x4_mul(i32x4_trunc_sat_f32x4(f32x4_floor(pj)), i32x4_splat(rw as i32)),
                    i32x4_trunc_sat_f32x4(f32x4_floor(pi)));
                let id: [i32; 4] = core::mem::transmute(idx);
                let okl: [i32; 4] = core::mem::transmute(ok);
                let rdepth = ld::<u32>(r + 4 * 50) as usize;
                let g = |l: usize| if okl[l] != 0 { ld::<f32>(rdepth + 4 * id[l] as usize) } else { 0.0 };
                let zd = f32x4(g(0), g(1), g(2), g(3));
                let seen = v128_and(ok, v128_and(f32x4_ge(zd, near), f32x4_le(zd, farv)));
                let tolerance = f32x4_max(f32x4_splat(0.05), f32x4_mul(f32x4_splat(0.035), zd));
                let err = f32x4_add(zd, cz);
                let a = v128_and(seen, f32x4_lt(f32x4_abs(err), tolerance));
                let c = v128_andnot(v128_and(seen, f32x4_gt(err, tolerance)), a);
                agree = i32x4_sub(agree, a);
                clear = i32x4_sub(clear, c);
                // Stop when every live lane has enough agreeing views.
                if enough > 0 && !v128_any_true(v128_and(live, i32x4_lt(agree, enoughv))) {
                    break;
                }
            }
        }
        let ag: [i32; 4] = core::mem::transmute(agree);
        let cl: [i32; 4] = core::mem::transmute(clear);
        for l in 0..lanes {
            st::<u16>(out + 4 * (k + l), ag[l] as u16);
            st::<u16>(out + 4 * (k + l) + 2, cl[l] as u16);
        }
        k += 4;
    }
    to - from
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

#[inline(always)]
fn ceil(x: f64) -> f64 {
    f64x2_extract_lane::<0>(f64x2_ceil(f64x2_splat(x)))
}

/// Rasterize triangles into the nearest depth per pixel (raster.ts
/// renderDepth), for image rows [from, to) only, so row bands can run on
/// separate threads. Vertices are structure of arrays: x, y and z (f32) of
/// vertex 3t + j at `positions` + 4·(3t + j), then 12·ntri and 24·ntri bytes
/// further. `mvp` holds projection × toCamera (f64[16]). Two triangles'
/// vertices are projected at a time, and two pixels of a row.
#[no_mangle]
pub unsafe extern "C" fn render_depth(positions: usize, ntri: usize, mvp: usize, width: usize, height: usize, out: usize,
    from: usize, to: usize) {
    let m: [f64; 16] = core::array::from_fn(|k| ld::<f64>(mvp + 8 * k));
    let ms: [v128; 16] = core::array::from_fn(|k| f64x2_splat(m[k]));
    let wf = width as f64;
    let hf = height as f64;
    let (ws, hs, one, half) = (f64x2_splat(wf * 0.5), f64x2_splat(hf * 0.5), f64x2_splat(1.0), f64x2_splat(0.5));
    let (vf, vt) = (from as f64, to as f64 - 1.0);
    let nv = 3 * ntri;
    let (xs, ys, zs) = (positions, positions + 4 * nv, positions + 8 * nv);
    let mut x2 = [[0f64; 3]; 2];
    let mut y2 = [[0f64; 3]; 2];
    let mut inv2 = [[0f64; 3]; 2];
    let mut t = 0usize;
    while t < ntri {
        let t1 = if t + 1 < ntri { t + 1 } else { t };
        for j in 0..3usize {
            let (a, b) = (3 * t + j, 3 * t1 + j);
            let px = f64x2(ld::<f32>(xs + 4 * a) as f64, ld::<f32>(xs + 4 * b) as f64);
            let py = f64x2(ld::<f32>(ys + 4 * a) as f64, ld::<f32>(ys + 4 * b) as f64);
            let pz = f64x2(ld::<f32>(zs + 4 * a) as f64, ld::<f32>(zs + 4 * b) as f64);
            let dot = |e0: usize, e1: usize, e2: usize, e3: usize| {
                f64x2_add(f64x2_add(f64x2_add(f64x2_mul(ms[e0], px), f64x2_mul(ms[e1], py)), f64x2_mul(ms[e2], pz)), ms[e3])
            };
            let inv = f64x2_div(one, dot(3, 7, 11, 15));
            let x = f64x2_sub(f64x2_mul(ws, f64x2_add(one, f64x2_mul(dot(0, 4, 8, 12), inv))), half);
            let y = f64x2_sub(f64x2_mul(hs, f64x2_sub(one, f64x2_mul(dot(1, 5, 9, 13), inv))), half);
            inv2[0][j] = f64x2_extract_lane::<0>(inv);
            inv2[1][j] = f64x2_extract_lane::<1>(inv);
            x2[0][j] = f64x2_extract_lane::<0>(x);
            x2[1][j] = f64x2_extract_lane::<1>(x);
            y2[0][j] = f64x2_extract_lane::<0>(y);
            y2[1][j] = f64x2_extract_lane::<1>(y);
        }
        for lane in 0..(if t1 != t { 2 } else { 1 }) {
        let (x, y, inv) = (x2[lane], y2[lane], inv2[lane]);
        if jmin(jmin(inv[0], inv[1]), inv[2]) <= 0.0 || jmax(jmax(inv[0], inv[1]), inv[2]) > 10.0 {
            continue;
        }
        // Rows first: a triangle outside this band writes nothing.
        let y0 = jmax(0.0, ceil(jmin(jmin(y[0], y[1]), y[2])));
        let y1 = jmin(hf - 1.0, floor(jmax(jmax(y[0], y[1]), y[2])));
        if y1 < y0 || y1 < vf || y0 > vt {
            continue;
        }
        let x0 = jmax(0.0, ceil(jmin(jmin(x[0], x[1]), x[2])));
        let x1 = jmin(wf - 1.0, floor(jmax(jmax(x[0], x[1]), x[2])));
        if x1 < x0 {
            continue;
        }
        let ax = x[1] - x[0];
        let ay = y[1] - y[0];
        let bx = x[2] - x[0];
        let by = y[2] - y[0];
        let det = ax * by - bx * ay;
        if abs(det) < 1e-8 {
            continue;
        }
        let (dets, bys, bxs, axs, ays) = (f64x2_splat(det), f64x2_splat(by), f64x2_splat(bx), f64x2_splat(ax), f64x2_splat(ay));
        let x0s = f64x2_splat(x[0]);
        let mut v = jmax(y0, vf);
        let vend = jmin(y1, vt);
        while v <= vend {
            let dvs = f64x2_splat(v - y[0]);
            let row = out + 4 * (v as usize) * width;
            let mut u = x0;
            while u <= x1 {
                let pair = u + 1.0 <= x1;
                let du = f64x2_sub(f64x2(u, u + 1.0), x0s);
                let a2 = f64x2_div(f64x2_sub(f64x2_mul(du, bys), f64x2_mul(dvs, bxs)), dets);
                let b2 = f64x2_div(f64x2_sub(f64x2_mul(dvs, axs), f64x2_mul(du, ays)), dets);
                for lane in 0..2usize {
                    if lane == 1 && !pair {
                        break;
                    }
                    let (a, b) = if lane == 0 {
                        (f64x2_extract_lane::<0>(a2), f64x2_extract_lane::<0>(b2))
                    } else {
                        (f64x2_extract_lane::<1>(a2), f64x2_extract_lane::<1>(b2))
                    };
                    if a < -1e-6 || b < -1e-6 || a + b > 1.000001 {
                        continue;
                    }
                    let z = 1.0 / ((1.0 - a - b) * inv[0] + a * inv[1] + b * inv[2]);
                    let k = row + 4 * ((u as usize) + lane);
                    let cur = ld::<f32>(k);
                    if !(cur != 0.0 && cur == cur) || z < cur as f64 {
                        st::<f32>(k, z as f32);
                    }
                }
                u += 2.0;
            }
            v += 1.0;
        }
        }
        t += 2;
    }
}

// ---------------------------------------------------------------------------
// The photo stages (depth scale search, multi-view stereo) run on the GPU
// (src/scale.ts, src/mvs.ts); only the per-frame correction with the photo
// points is a kernel.

/// Correct one depth frame with photo points (src/mvs.ts): splat the world
/// points (SoA x[], y[], z[] f32) into a z-buffer at the frame's pixels and
/// replace the frame's depth where a point lies more than `tol` of the depth
/// in front of it. Pixels without depth stay empty: filling them let photo
/// points alone start the map in sensor startup frames, before tracking
/// settled. `view`: world to camera
/// [16], projection [16], UV [16] (f64), width, height. `zbuf` is w × h f32
/// scratch. Returns the replaced pixel count.
#[no_mangle]
pub unsafe extern "C" fn mvs_splat(view: usize, xs: usize, n: usize, depth: usize, zbuf: usize, tol: f64) -> u32 {
    let e = |k: usize| ld::<f64>(view + 8 * k);
    let m: [f64; 16] = core::array::from_fn(|k| e(k));
    let (p0, p1, p4, p5, p8, p9) = (e(16), e(17), e(20), e(21), e(24), e(25));
    let (u0, u1, u4, u5, u12, u13) = (e(32), e(33), e(36), e(37), e(44), e(45));
    let w = e(48) as usize;
    let h = e(49) as usize;
    let (wf, hf) = (w as f64, h as f64);
    core::ptr::write_bytes(zbuf as *mut u8, 0, 4 * w * h);
    // Four points per step, projected in f32 (SoA input): the pixel index
    // needs no more than f32's 24 bits. Pixel x = ax·u' + ... is folded into
    // one affine map from the projected point per axis.
    let (ys, zs) = (xs + 4 * n, xs + 8 * n);
    let sp = |v: f64| f32x4_splat(v as f32);
    let (m0, m1, m2, m4, m5, m6) = (sp(m[0]), sp(m[1]), sp(m[2]), sp(m[4]), sp(m[5]), sp(m[6]));
    let (m8, m9, m10, m12, m13, m14) = (sp(m[8]), sp(m[9]), sp(m[10]), sp(m[12]), sp(m[13]), sp(m[14]));
    // u = 0.5 + 0.5·(p0 cx + p4 cy)/-cz - 0.5 p8, v = 0.5 - 0.5·(p1 cx + p5 cy)/-cz + 0.5 p9
    // pi = (u·u0 + v·u4 + u12)·w, pj = (u·u1 + v·u5 + u13)·h
    let (ub, vb) = (0.5 - 0.5 * p8, 0.5 + 0.5 * p9);
    let ix = sp(0.5 * wf * u0);
    let iy = sp(-0.5 * wf * u4);
    let ic = sp(wf * (ub * u0 + vb * u4 + u12));
    let jx = sp(0.5 * hf * u1);
    let jy = sp(-0.5 * hf * u5);
    let jc = sp(hf * (ub * u1 + vb * u5 + u13));
    let (q0, q4, q1, q5) = (sp(p0), sp(p4), sp(p1), sp(p5));
    let (wv, hv, zero, near) = (sp(wf), sp(hf), f32x4_splat(0.0), f32x4_splat(-0.3));
    let mut k = 0usize;
    while k < n {
        let k4 = if k + 4 <= n { k } else if n >= 4 { n - 4 } else { 0 };
        let (x, y, z) = if n >= 4 {
            (v128_load((xs + 4 * k4) as *const v128), v128_load((ys + 4 * k4) as *const v128), v128_load((zs + 4 * k4) as *const v128))
        } else {
            let g = |base: usize, l: usize| if l < n { ld::<f32>(base + 4 * l) } else { 0.0 };
            (f32x4(g(xs, 0), g(xs, 1), g(xs, 2), g(xs, 3)), f32x4(g(ys, 0), g(ys, 1), g(ys, 2), g(ys, 3)), f32x4(g(zs, 0), g(zs, 1), g(zs, 2), g(zs, 3)))
        };
        let cx = f32x4_add(f32x4_add(f32x4_mul(m0, x), f32x4_mul(m4, y)), f32x4_add(f32x4_mul(m8, z), m12));
        let cy = f32x4_add(f32x4_add(f32x4_mul(m1, x), f32x4_mul(m5, y)), f32x4_add(f32x4_mul(m9, z), m13));
        let cz = f32x4_add(f32x4_add(f32x4_mul(m2, x), f32x4_mul(m6, y)), f32x4_add(f32x4_mul(m10, z), m14));
        let front = f32x4_lt(cz, near);
        let d = f32x4_neg(cz);
        let inv = f32x4_div(f32x4_splat(1.0), d);
        let pu = f32x4_mul(f32x4_add(f32x4_mul(q0, cx), f32x4_mul(q4, cy)), inv);
        let pv = f32x4_mul(f32x4_add(f32x4_mul(q1, cx), f32x4_mul(q5, cy)), inv);
        let pi = f32x4_add(f32x4_add(f32x4_mul(ix, pu), f32x4_mul(iy, pv)), ic);
        let pj = f32x4_add(f32x4_add(f32x4_mul(jx, pu), f32x4_mul(jy, pv)), jc);
        let inside = v128_and(v128_and(f32x4_ge(pi, zero), f32x4_ge(pj, zero)), v128_and(f32x4_lt(pi, wv), f32x4_lt(pj, hv)));
        let mask = i32x4_bitmask(v128_and(front, inside));
        if mask != 0 {
            let idx = i32x4_add(i32x4_mul(i32x4_trunc_sat_f32x4(pj), i32x4_splat(w as i32)), i32x4_trunc_sat_f32x4(pi));
            let ids = [i32x4_extract_lane::<0>(idx), i32x4_extract_lane::<1>(idx), i32x4_extract_lane::<2>(idx), i32x4_extract_lane::<3>(idx)];
            let ds = [f32x4_extract_lane::<0>(d), f32x4_extract_lane::<1>(d), f32x4_extract_lane::<2>(d), f32x4_extract_lane::<3>(d)];
            // Lanes already handled by the previous step (overlapping tail) or past n are skipped.
            let first = k - k4;
            for l in first..4usize {
                if mask & (1 << l) == 0 || k4 + l >= n {
                    continue;
                }
                let p = zbuf + 4 * ids[l] as usize;
                let zb = ld::<f32>(p);
                if zb == 0.0 || ds[l] < zb {
                    st::<f32>(p, ds[l]);
                }
            }
        }
        k = k4 + 4;
    }
    let mut replaced = 0u32;
    for i in 0..w * h {
        let zb = ld::<f32>(zbuf + 4 * i) as f64;
        if zb == 0.0 {
            continue;
        }
        let d = ld::<f32>(depth + 4 * i) as f64;
        if d > 0.0 && zb < d * (1.0 - tol) {
            st::<f32>(depth + 4 * i, zb as f32);
            replaced += 1;
        }
    }
    replaced
}

// ---------------------------------------------------------------------------
// Visibility veto (fusion.ts checkVisibility), ported operation for
// operation. Record, f64: pixels, width, height, far, cell, history count,
// points address (f64 world xyz per pixel), smoothed depth (f32, vetoed
// pixels set to 0), raw depth (f32), confirmed (u8), clear-to (f32), planar
// labels (u8, 0 for none), then per older view from V_HIST (stride V_STRIDE):
// world to camera [16], projection terms 0, 1, 4, 5, 8, 9, UV terms 0, 1,
// 4, 5, 12, 13, width, height, depth address (f32), this view's origin in
// that camera (3), median depth ratio.
const V_HIST: usize = 16;
const V_STRIDE: usize = 40;

#[inline(always)]
unsafe fn vis_view(rec: usize, j: usize) -> usize {
    rec + 8 * (V_HIST + V_STRIDE * j)
}

// three.js Vector3.applyMatrix4.
#[inline(always)]
unsafe fn apply4(m: usize, x: f64, y: f64, z: f64) -> (f64, f64, f64) {
    let e = |k: usize| ld::<f64>(m + 8 * k);
    let w = 1.0 / (e(3) * x + e(7) * y + e(11) * z + e(15));
    ((e(0) * x + e(4) * y + e(8) * z + e(12)) * w, (e(1) * x + e(5) * y + e(9) * z + e(13)) * w,
        (e(2) * x + e(6) * y + e(10) * z + e(14)) * w)
}

// View.pixel: camera point to pixel index, or -1.
#[inline(always)]
unsafe fn vis_pixel(v: usize, x: f64, y: f64, z: f64) -> isize {
    let e = |k: usize| ld::<f64>(v + 8 * k);
    let (w, h) = (e(28), e(29));
    let u = 0.5 * (1.0 + (e(16) * x + e(18) * y) / -z - e(20));
    let vv = 0.5 * (1.0 - (e(17) * x + e(19) * y) / -z + e(21));
    let i = (u * e(22) + vv * e(24) + e(26)) * w;
    let j = (u * e(23) + vv * e(25) + e(27)) * h;
    if i >= 0.0 && j >= 0.0 && i < w && j < h { (floor(j) * w + floor(i)) as isize } else { -1 }
}

/// Median ratio of older view `j`'s depth to this view's points seen from
/// it, over every third pixel, or 1 with fewer than 50 (relativeScale).
/// `scratch` holds pixels / 3 + 1 f64.
#[no_mangle]
pub unsafe extern "C" fn vis_scale(rec: usize, j: usize, scratch: usize) {
    let e = |k: usize| ld::<f64>(rec + 8 * k);
    let (n, far) = (e(0) as usize, e(3));
    let (pts, depth) = (e(6) as usize, e(7) as usize);
    let (pys, pzs) = (e(12) as usize, e(13) as usize);
    let v = vis_view(rec, j);
    let a = ld::<f64>(v + 8 * 30) as usize;
    let mut count = 0usize;
    let mut i = 0usize;
    while i < n {
        if inside(ld::<f32>(depth + 4 * i) as f64, far) {
            let (qx, qy, qz) = apply4(v, ld::<f32>(pts + 4 * i) as f64, ld::<f32>(pys + 4 * i) as f64, ld::<f32>(pzs + 4 * i) as f64);
            if qz < -0.3 {
                let k = vis_pixel(v, qx, qy, qz);
                if k >= 0 {
                    let z = ld::<f32>(a + 4 * k as usize) as f64;
                    if inside(z, far) {
                        st::<f64>(scratch + 8 * count, z / -qz);
                        count += 1;
                    }
                }
            }
        }
        i += 3;
    }
    let ratio = if count < 50 {
        1.0
    } else {
        let r = core::slice::from_raw_parts_mut(scratch as *mut f64, count);
        let (_, m, _) = r.select_nth_unstable_by(count >> 1, |x, y| x.partial_cmp(y).unwrap_or(core::cmp::Ordering::Equal));
        *m
    };
    st::<f64>(v + 8 * 34, ratio);
}

#[inline(always)]
fn straddles(a: f64, b: f64, d: f64, tol: f64) -> bool {
    a > 0.0 && b > 0.0 && a.is_finite() && b.is_finite() && jmin(a, b) < d - tol && jmax(a, b) > d + tol
}

/// The veto for pixels [from, to): returns the vetoed count.
#[no_mangle]
pub unsafe extern "C" fn visibility(rec: usize, from: usize, to: usize) -> u32 {
    let e = |k: usize| ld::<f64>(rec + 8 * k);
    let (n, w, far, cell, nh) = (e(0) as usize, e(1) as usize, e(3), e(4), e(5) as usize);
    let (pts, depth, raw, confirmed, clear_to, planar) =
        (e(6) as usize, e(7) as usize, e(8) as usize, e(9) as usize, e(10) as usize, e(11) as usize);
    let (pys, pzs) = (e(12) as usize, e(13) as usize);
    let rawd = |k: usize| ld::<f32>(raw + 4 * k) as f64;
    let mut vetoed = 0u32;
    for i in from..(if to < n { to } else { n }) {
        let d = ld::<f32>(depth + 4 * i) as f64;
        if !inside(d, far) {
            continue;
        }
        let (px, py, pz) = (ld::<f32>(pts + 4 * i) as f64, ld::<f32>(pys + 4 * i) as f64, ld::<f32>(pzs + 4 * i) as f64);
        let (mut nearer, mut agree, mut clear, mut repeat) = (0u32, 0u32, 0u32, false);
        for j in 0..nh {
            let v = vis_view(rec, j);
            let g = |k: usize| ld::<f64>(v + 8 * k);
            let (mut qx, mut qy, mut qz) = apply4(v, px, py, pz);
            if qz >= -0.3 {
                continue;
            }
            let s = g(34);
            qx *= s;
            qy *= s;
            qz *= s;
            let k = vis_pixel(v, qx, qy, qz);
            if k < 0 {
                continue;
            }
            let k = k as usize;
            let a = g(30) as usize;
            let b = g(28) as usize;
            let len = b * (g(29) as usize);
            let at = |q: usize| ld::<f32>(a + 4 * q) as f64;
            let z = at(k);
            if !inside(z, far) {
                continue;
            }
            let tol = jmax(2.0 * cell, 0.03 * z);
            let error = z + qz;
            if error > tol {
                clear += 1;
            } else if abs(error) < tol {
                if j == 0 && abs(error) < 0.02 * z {
                    repeat = true;
                }
                agree += 1;
                if agree >= 2 {
                    break;
                }
            } else if error < -tol && k >= b && k < len - b && k % b != 0 && k % b != b - 1 {
                let mb = |x: f64| if inside(x, far) && abs(x - -qz) < 0.02 * -qz { 1 } else { 0 };
                let matches = mb(at(k - 1)) + mb(at(k + 1)) + mb(at(k - b)) + mb(at(k + b));
                if matches >= 2 {
                    agree += 1;
                    if agree >= 2 {
                        break;
                    }
                    continue;
                }
                if !(abs(at(k - 1) - z) < tol && abs(at(k + 1) - z) < tol && abs(at(k - b) - z) < tol && abs(at(k + b) - z) < tol) {
                    continue;
                }
                let (ox, oy, oz) = (g(31), g(32), g(33));
                let t = (-z - oz) / (qz - oz);
                if t <= 0.0 || t >= 1.0 {
                    continue;
                }
                let hit = vis_pixel(v, ox + t * (qx - ox), oy + t * (qy - oy), -z);
                if hit >= 0 && abs(at(hit as usize) - z) < tol {
                    nearer += 1;
                }
            }
        }
        // mixedDepth on the raw depth.
        let mixed = || {
            if i < 2 * w || i >= n - 2 * w || i % w < 2 || i % w >= w - 2 {
                return false;
            }
            let tol = 0.02 * d;
            straddles(rawd(i - 2), rawd(i + 2), d, tol) || straddles(rawd(i - 2 * w), rawd(i + 2 * w), d, tol)
        };
        let disputed = (nearer > 0 || clear > 0) && (agree == 0 || mixed());
        if repeat && clear >= 2 {
            st::<u8>(confirmed + i, 1);
        }
        if planar != 0 && ld::<u8>(planar + i) != 0 {
            continue;
        }
        if disputed || (agree < 2 && (nearer >= 2 || (clear >= 2 && !repeat))) {
            // nearestDepth on the raw depth.
            let mut nearest = far;
            if i < w || i >= n - w || i % w == 0 || i % w == w - 1 {
                nearest = 0.0;
            } else {
                'n: for jj in [i - w, i, i + w] {
                    for kk in [jj - 1, jj, jj + 1] {
                        let x = rawd(kk);
                        if !inside(x, far) {
                            nearest = 0.0;
                            break 'n;
                        }
                        nearest = jmin(nearest, x);
                    }
                }
            }
            st::<f32>(clear_to + 4 * i, nearest as f32);
            st::<f32>(depth + 4 * i, 0.0);
            vetoed += 1;
        }
    }
    vetoed
}

// ---------------------------------------------------------------------------
// Planar snapping (surfaces.ts constrainSurfaces). Record, f64: pixels,
// width, height, far, stencil radius, origin xyz, plane count, points
// address (f64 world xyz), depth in (f32), depth out (f32), labels (u8, 0
// for none), then per plane from S_PLANES (stride S_STRIDE): axis xyz,
// offset, tolerance, distance from the origin, tile address (sorted i32),
// tile count.
const S_PLANES: usize = 16;
const S_STRIDE: usize = 8;

#[inline(always)]
fn round_js(x: f64) -> f64 {
    // JavaScript Math.round: halves round up.
    floor(x + 0.5)
}

#[inline(always)]
unsafe fn has_tile(addr: usize, count: usize, key: i32) -> bool {
    let (mut lo, mut hi) = (0usize, count);
    while lo < hi {
        let mid = (lo + hi) >> 1;
        let v = ld::<i32>(addr + 4 * mid);
        if v == key {
            return true;
        }
        if v < key { lo = mid + 1 } else { hi = mid }
    }
    false
}

/// Snap the pixels of rows [from, to) onto the fitted planes.
#[no_mangle]
pub unsafe extern "C" fn snap_planes(rec: usize, from: usize, to: usize) {
    let e = |k: usize| ld::<f64>(rec + 8 * k);
    let (w, h, far, r) = (e(1) as usize, e(2) as usize, e(3), e(4) as usize);
    let (ox, oy, oz, np) = (e(5), e(6), e(7), e(8) as usize);
    let (pts, din, dout, labels) = (e(9) as usize, e(10) as usize, e(11) as usize, e(12) as usize);
    let depth = |k: usize| ld::<f32>(din + 4 * k) as f64;
    let (pys, pzs) = (e(13) as usize, e(14) as usize);
    let pt = |k: usize| (ld::<f32>(pts + 4 * k) as f64, ld::<f32>(pys + 4 * k) as f64, ld::<f32>(pzs + 4 * k) as f64);
    let y0 = if from > r { from } else { r };
    let y1 = if to < h - r { to } else { h - r };
    for y in y0..y1 {
        for x in r..w - r {
            let i = y * w + x;
            let d = depth(i);
            if !inside(d, far) {
                continue;
            }
            let lim = 0.17 * d;
            if !(abs(d - depth(i - r)) < lim && abs(d - depth(i + r)) < lim && abs(d - depth(i - r * w)) < lim && abs(d - depth(i + r * w)) < lim) {
                continue;
            }
            let (px, py, pz) = pt(i);
            let (ax, ay, az) = pt(i + r);
            let (bx, by, bz) = pt(i - r);
            let (ux, uy, uz) = (ax - bx, ay - by, az - bz);
            let (ax, ay, az) = pt(i + r * w);
            let (bx, by, bz) = pt(i - r * w);
            let (vx, vy, vz) = (ax - bx, ay - by, az - bz);
            let (mut nx, mut ny, mut nz) = (uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
            let l = sqrt(nx * nx + ny * ny + nz * nz);
            if l > 0.0 {
                nx /= l;
                ny /= l;
                nz /= l;
            }
            if nx * (px - ox) + ny * (py - oy) + nz * (pz - oz) < 0.0 {
                nx = -nx;
                ny = -ny;
                nz = -nz;
            }
            let mut best = f64::INFINITY;
            for k in 0..np {
                let s = rec + 8 * (S_PLANES + S_STRIDE * k);
                let g = |q: usize| ld::<f64>(s + 8 * q);
                let (qx, qy, qz, offset, tolerance, distance) = (g(0), g(1), g(2), g(3), g(4), g(5));
                if distance < 0.12 || qx * nx + qy * ny + qz * nz < 0.8 {
                    continue;
                }
                let error = qx * px + qy * py + qz * pz - offset;
                // Behind a large noisy patch a grazing ray can falsely extend
                // the surface: limit corrections to tiles seen from several views.
                let limit = if qy != 0.0 && error > 0.0 && tolerance > 0.08 { tolerance * 1.6 } else { tolerance };
                if abs(error) >= best || abs(error) > limit {
                    continue;
                }
                let u = if qy != 0.0 { px } else { px * qz - pz * qx };
                let v = if qy != 0.0 { pz } else { py };
                let key = round_js(u / 0.15) + 2048.0 * round_js(v / 0.15);
                if !has_tile(g(6) as usize, g(7) as usize, key as i32) {
                    continue;
                }
                let dd = d * distance / (distance + error);
                if inside(dd, far) && abs(dd - d) < jmin(0.3, 2.0 * tolerance) {
                    best = abs(error);
                    st::<f32>(dout + 4 * i, dd as f32);
                    if labels != 0 {
                        st::<u8>(labels + i, (k + 1) as u8);
                    }
                }
            }
        }
    }
}

// ---------------------------------------------------------------------------
// Per-frame image stages in f32x4 over structure-of-arrays points. Results
// need not match the former double-precision JavaScript bit for bit; they
// are judged on the recordings (xrscanner/CLAUDE.md).

#[inline(always)]
unsafe fn load4(addr: usize, i: usize, end: usize) -> v128 {
    if i + 4 <= end {
        v128_load((addr + 4 * i) as *const v128)
    } else {
        let g = |k: usize| if i + k < end { ld::<f32>(addr + 4 * (i + k)) } else { 0.0 };
        f32x4(g(0), g(1), g(2), g(3))
    }
}
#[inline(always)]
unsafe fn store4(addr: usize, i: usize, end: usize, v: v128) {
    if i + 4 <= end {
        v128_store((addr + 4 * i) as *mut v128, v);
    } else {
        let a: [f32; 4] = core::mem::transmute(v);
        for k in 0..4 {
            if i + k < end {
                st::<f32>(addr + 4 * (i + k), a[k]);
            }
        }
    }
}

/// World points of pixels [from, to) at `depth` (View.point). Record, f64:
/// width, height, toViewUV [16] at 2, inverse projection [16] at 18, camera
/// to world [16] at 34. Outputs f32 x, y, z arrays.
#[no_mangle]
pub unsafe extern "C" fn frame_points(rec: usize, depth: usize, xs: usize, ys: usize, zs: usize, from: usize, to: usize) {
    let r = |k: usize| f32x4_splat(ld::<f64>(rec + 8 * k) as f32);
    let w = ld::<f64>(rec) as usize;
    let (wf, hf) = (r(0), r(1));
    let a = |k: usize| r(2 + k);
    let b = |k: usize| r(18 + k);
    let c = |k: usize| r(34 + k);
    let one = f32x4_splat(1.0);
    let two = f32x4_splat(2.0);
    let half = f32x4_splat(0.5);
    let fma = |x: v128, y: v128| f32x4_mul(x, y);
    let mut i = from;
    while i < to {
        let col = |k: usize| ((i + k) % w) as f32;
        let row = |k: usize| ((i + k) / w) as f32;
        let u = f32x4_div(f32x4_add(f32x4(col(0), col(1), col(2), col(3)), half), wf);
        let v = f32x4_div(f32x4_add(f32x4(row(0), row(1), row(2), row(3)), half), hf);
        let d = load4(depth, i, to);
        let s = f32x4_div(one, f32x4_add(f32x4_add(fma(a(3), u), fma(a(7), v)), a(15)));
        let sx = f32x4_sub(f32x4_mul(two, f32x4_mul(f32x4_add(f32x4_add(fma(a(0), u), fma(a(4), v)), a(12)), s)), one);
        let sy = f32x4_sub(one, f32x4_mul(two, f32x4_mul(f32x4_add(f32x4_add(fma(a(1), u), fma(a(5), v)), a(13)), s)));
        let s = f32x4_div(one, f32x4_add(f32x4_add(fma(b(3), sx), fma(b(7), sy)), b(15)));
        let rx = f32x4_mul(f32x4_add(f32x4_add(fma(b(0), sx), fma(b(4), sy)), b(12)), s);
        let ry = f32x4_mul(f32x4_add(f32x4_add(fma(b(1), sx), fma(b(5), sy)), b(13)), s);
        let rz = f32x4_mul(f32x4_add(f32x4_add(fma(b(2), sx), fma(b(6), sy)), b(14)), s);
        let k = f32x4_div(f32x4_neg(d), rz);
        let (px, py, pz) = (f32x4_mul(rx, k), f32x4_mul(ry, k), f32x4_mul(rz, k));
        let dot = |e0: v128, e1: v128, e2: v128, e3: v128| {
            f32x4_add(f32x4_add(f32x4_add(fma(e0, px), fma(e1, py)), fma(e2, pz)), e3)
        };
        let s = f32x4_div(one, dot(c(3), c(7), c(11), c(15)));
        store4(xs, i, to, f32x4_mul(dot(c(0), c(4), c(8), c(12)), s));
        store4(ys, i, to, f32x4_mul(dot(c(1), c(5), c(9), c(13)), s));
        store4(zs, i, to, f32x4_mul(dot(c(2), c(6), c(10), c(14)), s));
        i += 4;
    }
}

// One pixel of frame_smooth.
#[inline(always)]
unsafe fn smooth_px(src: usize, dst: usize, i: usize, w: usize) {
    let d = ld::<f32>(src + 4 * i);
    let tol = 0.025 * d;
    let (mut sum, mut n) = (0.0f32, 0u32);
    for j in [i - w, i, i + w] {
        for k in [j - 1, j, j + 1] {
            let x = ld::<f32>(src + 4 * k);
            if abs32(x - d) < tol {
                sum += x;
                n += 1;
            }
        }
    }
    st::<f32>(dst + 4 * i, if n == 9 { sum / 9.0 } else if n == 1 { 0.0 } else { d });
}

/// Edge-preserving 3×3 smoothing of rows [y0, y1) (fusion.ts smooth): the
/// mean where all nine neighbors lie within 2.5 % of the depth, zero where
/// none but the pixel itself does, unchanged otherwise. Border rows and
/// columns are copied.
#[no_mangle]
pub unsafe extern "C" fn frame_smooth(src: usize, dst: usize, w: usize, h: usize, y0: usize, y1: usize) {
    for y in y0..y1 {
        let row = y * w;
        if y == 0 || y + 1 >= h || w < 3 {
            for x in 0..w {
                st::<f32>(dst + 4 * (row + x), ld::<f32>(src + 4 * (row + x)));
            }
            continue;
        }
        st::<f32>(dst + 4 * row, ld::<f32>(src + 4 * row));
        st::<f32>(dst + 4 * (row + w - 1), ld::<f32>(src + 4 * (row + w - 1)));
        let mut x = 1;
        let tol = f32x4_splat(0.025);
        let nine = i32x4_splat(-9);
        while x + 4 <= w - 1 {
            let i = row + x;
            let d = v128_load((src + 4 * i) as *const v128);
            let t = f32x4_mul(tol, d);
            let mut sum = f32x4_splat(0.0);
            let mut n = i32x4_splat(0);
            for j in [i - w, i, i + w] {
                for k in [j - 1, j, j + 1] {
                    let v = v128_load((src + 4 * k) as *const v128);
                    let m = f32x4_lt(f32x4_abs(f32x4_sub(v, d)), t);
                    sum = f32x4_add(sum, v128_and(v, m));
                    n = i32x4_add(n, m);
                }
            }
            let all = i32x4_eq(n, nine);
            let lone = i32x4_eq(n, i32x4_splat(-1));
            let out = v128_bitselect(f32x4_div(sum, f32x4_splat(9.0)), v128_andnot(d, lone), all);
            v128_store((dst + 4 * i) as *mut v128, out);
            x += 4;
        }
        while x < w - 1 {
            smooth_px(src, dst, row + x, w);
            x += 1;
        }
    }
}

/// Cosine between each pixel's line of sight and the normal from its right
/// and lower neighbors, for rows [y0, y1); 1 where a neighbor is missing.
/// Record, f64: width, height, far, x, y, z addresses (f32 world points),
/// depth (f32), origin xyz, out (f32).
#[no_mangle]
pub unsafe extern "C" fn frame_incidence(rec: usize, y0: usize, y1: usize) {
    let e = |k: usize| ld::<f64>(rec + 8 * k);
    let (w, h, far) = (e(0) as usize, e(1) as usize, e(2) as f32);
    let (xs, ys, zs, depth) = (e(3) as usize, e(4) as usize, e(5) as usize, e(6) as usize);
    let (ox, oy, oz) = (f32x4_splat(e(7) as f32), f32x4_splat(e(8) as f32), f32x4_splat(e(9) as f32));
    let out = e(10) as usize;
    let near = f32x4_splat(0.3);
    let farv = f32x4_splat(far);
    let ok = |d: v128| v128_and(f32x4_ge(d, near), f32x4_le(d, farv));
    for y in y0..y1 {
        let row = y * w;
        let mut x = 0;
        // The last row and column have no lower or right neighbor.
        let end = if y + 1 < h { w - 1 } else { 0 };
        while x < end {
            let i = row + x;
            let lanes = end - x;
            let full = lanes >= 4;
            let ld4 = |a: usize, k: usize| if full { v128_load((a + 4 * k) as *const v128) } else { load4(a, k, k + lanes) };
            let valid = v128_and(v128_and(ok(ld4(depth, i)), ok(ld4(depth, i + 1))), ok(ld4(depth, i + w)));
            let px = f32x4_sub(ld4(xs, i), ox);
            let py = f32x4_sub(ld4(ys, i), oy);
            let pz = f32x4_sub(ld4(zs, i), oz);
            let ax = f32x4_sub(f32x4_sub(ld4(xs, i + 1), ox), px);
            let ay = f32x4_sub(f32x4_sub(ld4(ys, i + 1), oy), py);
            let az = f32x4_sub(f32x4_sub(ld4(zs, i + 1), oz), pz);
            let bx = f32x4_sub(f32x4_sub(ld4(xs, i + w), ox), px);
            let by = f32x4_sub(f32x4_sub(ld4(ys, i + w), oy), py);
            let bz = f32x4_sub(f32x4_sub(ld4(zs, i + w), oz), pz);
            let nx = f32x4_sub(f32x4_mul(ay, bz), f32x4_mul(az, by));
            let ny = f32x4_sub(f32x4_mul(az, bx), f32x4_mul(ax, bz));
            let nz = f32x4_sub(f32x4_mul(ax, by), f32x4_mul(ay, bx));
            let l = f32x4_mul(
                f32x4_sqrt(f32x4_add(f32x4_add(f32x4_mul(nx, nx), f32x4_mul(ny, ny)), f32x4_mul(nz, nz))),
                f32x4_sqrt(f32x4_add(f32x4_add(f32x4_mul(px, px), f32x4_mul(py, py)), f32x4_mul(pz, pz))));
            let dot = f32x4_abs(f32x4_add(f32x4_add(f32x4_mul(nx, px), f32x4_mul(ny, py)), f32x4_mul(nz, pz)));
            let use_ = v128_and(valid, f32x4_gt(l, f32x4_splat(0.0)));
            let v = v128_bitselect(f32x4_div(dot, l), f32x4_splat(1.0), use_);
            store4(out, i, i + if full { 4 } else { lanes }, v);
            x += 4;
        }
        for x in end..w {
            st::<f32>(out + 4 * (row + x), 1.0);
        }
    }
}

/// Blocks touching the observed surface band, from every `stride`-th pixel
/// (fusion.ts update): the pixel's block and the neighbors within 1.1 cells
/// of a face, unique, in first-seen order, as i32 x, y, z. Also writes the
/// raw points of those pixels (f32 xyz interleaved) for display. Record,
/// f64: width, height, stride, far, block size, cell, raw depth, depth,
/// raw x, y, z, x, y, z (f32 arrays), points out, block out, hash keys,
/// hash stamps, stamp. Returns blocks; the point count goes to record[19].
const HASH_BITS: u32 = 16;
#[no_mangle]
pub unsafe extern "C" fn frame_blocks(rec: usize) -> u32 {
    let e = |k: usize| ld::<f64>(rec + 8 * k);
    let (w, h, stride, far, size, cell) = (e(0) as usize, e(1) as usize, e(2) as usize, e(3), e(4), e(5));
    let (raw, depth) = (e(6) as usize, e(7) as usize);
    let (rx, ry, rz, sx, sy, sz) = (e(8) as usize, e(9) as usize, e(10) as usize, e(11) as usize, e(12) as usize, e(13) as usize);
    let (pout, bout, keys, stamps, stamp) = (e(14) as usize, e(15) as usize, e(16) as usize, e(17) as usize, e(18) as u32);
    let mask = (1u32 << HASH_BITS) - 1;
    let mut nb = 0u32;
    let mut np = 0usize;
    let mut add = |x: i32, y: i32, z: i32| {
        // Half the table at most, so that probing always ends.
        if x.abs().max(y.abs()).max(z.abs()) >= 510 || nb >= 1 << (HASH_BITS - 1) {
            return;
        }
        let key = (x + 1024 * y + 1024 * 1024 * z) as u32;
        let mut slot = key.wrapping_mul(0x9E3779B1) >> (32 - HASH_BITS);
        loop {
            let s = (slot & mask) as usize;
            if ld::<u32>(stamps + 4 * s) != stamp {
                st::<u32>(stamps + 4 * s, stamp);
                st::<u32>(keys + 4 * s, key);
                let o = bout + 12 * nb as usize;
                st::<i32>(o, x);
                st::<i32>(o + 4, y);
                st::<i32>(o + 8, z);
                nb += 1;
                return;
            }
            if ld::<u32>(keys + 4 * s) == key {
                return;
            }
            slot += 1;
        }
    };
    let margin = cell * 1.1;
    let mut j = 0;
    while j < h {
        let mut i = 0;
        while i < w {
            let k = j * w + i;
            i += stride;
            let r = ld::<f32>(raw + 4 * k);
            if !inside(r as f64, far) {
                continue;
            }
            let o = pout + 12 * np;
            st::<f32>(o, ld::<f32>(rx + 4 * k));
            st::<f32>(o + 4, ld::<f32>(ry + 4 * k));
            st::<f32>(o + 8, ld::<f32>(rz + 4 * k));
            np += 1;
            let d = ld::<f32>(depth + 4 * k);
            if !inside(d as f64, far) {
                continue;
            }
            let (px, py, pz) = if d == r {
                (ld::<f32>(rx + 4 * k) as f64, ld::<f32>(ry + 4 * k) as f64, ld::<f32>(rz + 4 * k) as f64)
            } else {
                (ld::<f32>(sx + 4 * k) as f64, ld::<f32>(sy + 4 * k) as f64, ld::<f32>(sz + 4 * k) as f64)
            };
            let (x, y, z) = (floor(px / size), floor(py / size), floor(pz / size));
            let (xi, yi, zi) = (x as i32, y as i32, z as i32);
            add(xi, yi, zi);
            if px - x * size < margin { add(xi - 1, yi, zi) }
            if (x + 1.0) * size - px < margin { add(xi + 1, yi, zi) }
            if py - y * size < margin { add(xi, yi - 1, zi) }
            if (y + 1.0) * size - py < margin { add(xi, yi + 1, zi) }
            if pz - z * size < margin { add(xi, yi, zi - 1) }
            if (z + 1.0) * size - pz < margin { add(xi, yi, zi + 1) }
        }
        j += stride;
    }
    st::<f64>(rec + 8 * 19, np as f64);
    nb
}

// ---------------------------------------------------------------------------
// Blocks to integrate this frame (fusion.ts update): every block in the
// frame's surface band, found in the frame_blocks hash at its stamp, and,
// with `robust`, every older block whose bounding sphere meets the view
// frustum, so free space seen today can clear it. Record, f64: block count,
// block list (i32 address, x, y, z per block, in creation order), robust,
// block size, hash keys, hash stamps, stamp, out (integrate entries: i32
// address, x, y, z, old), frustum planes [6 × normal xyz, constant] at 8.
// Returns the entries written.
#[no_mangle]
pub unsafe extern "C" fn frame_visit(rec: usize) -> u32 {
    let e = |k: usize| ld::<f64>(rec + 8 * k);
    let (n, list, robust, size) = (e(0) as usize, e(1) as usize, e(2) != 0.0, e(3));
    let (keys, stamps, stamp, out) = (e(4) as usize, e(5) as usize, e(6) as u32, e(7) as usize);
    let mask = (1u32 << HASH_BITS) - 1;
    let radius = size * 0.9;
    let mut count = 0usize;
    for k in 0..n {
        let q = list + 16 * k;
        let (addr, x, y, z) = (ld::<i32>(q), ld::<i32>(q + 4), ld::<i32>(q + 8), ld::<i32>(q + 12));
        let key = (x + 1024 * y + 1024 * 1024 * z) as u32;
        let mut slot = key.wrapping_mul(0x9E3779B1) >> (32 - HASH_BITS);
        let mut active = false;
        loop {
            let s = (slot & mask) as usize;
            if ld::<u32>(stamps + 4 * s) != stamp {
                break;
            }
            if ld::<u32>(keys + 4 * s) == key {
                active = true;
                break;
            }
            slot += 1;
        }
        if !active {
            if !robust {
                continue;
            }
            let (cx, cy, cz) = ((x as f64 + 0.5) * size, (y as f64 + 0.5) * size, (z as f64 + 0.5) * size);
            let mut seen = true;
            for p in 0..6usize {
                let g = |c: usize| e(8 + 4 * p + c);
                if g(0) * cx + g(1) * cy + g(2) * cz + g(3) < -radius {
                    seen = false;
                    break;
                }
            }
            if !seen {
                continue;
            }
        }
        let o = out + 20 * count;
        st::<i32>(o, addr);
        st::<i32>(o + 4, x);
        st::<i32>(o + 8, y);
        st::<i32>(o + 12, z);
        st::<i32>(o + 16, if active { 0 } else { 1 });
        count += 1;
    }
    count as u32
}

/// The map's near-surface voxels checked against a new depth map
/// (fusion.ts checkAlignment), for blocks [from, to) of the block list:
/// every `step`-th voxel with support of at least 2, within 0.65 cells of
/// the surface and not disputed. Overlap counts voxels in front of new
/// foreground by less than 18 cm, agree those within max(2.5 cells, 2.5 %).
/// Record, f64: block list, cell, far, step, depth (f32), then at 8 the view
/// as for visibility (world to camera, projection and UV terms, width,
/// height). Writes the overlap and agree counts (u32) at out.
#[no_mangle]
pub unsafe extern "C" fn align_check(rec: usize, from: usize, to: usize, out: usize) {
    let e = |k: usize| ld::<f64>(rec + 8 * k);
    let (list, cell, far, step, depth) = (e(0) as usize, e(1), e(2), e(3) as usize, e(4) as usize);
    let v = rec + 8 * 8;
    let (mut overlap, mut agree) = (0u32, 0u32);
    for k in from..to {
        let q = list + 16 * k;
        let b = ld::<i32>(q) as usize;
        let (bx, by, bz) = (8 * ld::<i32>(q + 4), 8 * ld::<i32>(q + 8), 8 * ld::<i32>(q + 12));
        let mut i = 0usize;
        while i < 512 {
            let at = i;
            i += step;
            if (ld::<u8>(b + SUPPORT + at) as u32) < 2 || abs(ld::<f32>(b + 4 * at) as f64) > cell * 0.65 || disputed(b, at) {
                continue;
            }
            let gx = (bx + (at & 7) as i32) as f64 * cell;
            let gy = (by + ((at >> 3) & 7) as i32) as f64 * cell;
            let gz = (bz + (at >> 6) as i32) as f64 * cell;
            let (px, py, pz) = apply4(v, gx, gy, gz);
            if pz > -0.3 {
                continue;
            }
            let idx = vis_pixel(v, px, py, pz);
            if idx < 0 {
                continue;
            }
            let d = ld::<f32>(depth + 4 * idx as usize) as f64;
            if !inside(d, far) {
                continue;
            }
            let diff = d + pz;
            // New foreground occludes the map. It cannot verify alignment.
            if diff < -0.18 {
                continue;
            }
            overlap += 1;
            if abs(diff) > jmax(2.5 * cell, 0.025 * d) {
                continue;
            }
            agree += 1;
        }
    }
    st::<u32>(out, overlap);
    st::<u32>(out + 4, agree);
}

/// Points well inside an object as the map shows it in a photo, to prompt the
/// segmenter (objects.ts). `object` is the depth of the object's own
/// triangles, `map` of everything (f32, w x h, 0 without surface). The first
/// point is the center of the widest inscribed circle of the visible part,
/// and each next one is as far inside as it is far from the others. Stops
/// when that falls below `least` of the first radius. Writes x, y (f32,
/// cells) to `out`, uses w x h f32 at `scratch` and returns the count.
#[no_mangle]
pub unsafe extern "C" fn prompt_points(object: usize, map: usize, w: usize, h: usize, most: usize, least: f32, scratch: usize, out: usize) -> usize {
    // Distance to the outline or the photo's border (two passes, 1 and root 2).
    const D: f32 = 1.41421356;
    let at = |x: usize, y: usize| scratch + 4 * (y * w + x);
    for y in 0..h {
        for x in 0..w {
            let i = y * w + x;
            let z = ld::<f32>(object + 4 * i);
            let mut d = 0.0f32;
            if z > 0.0 && z <= 1.001 * ld::<f32>(map + 4 * i) {
                d = 1.0;
                if x > 0 && y > 0 && x + 1 < w && y + 1 < h {
                    d = (ld::<f32>(at(x - 1, y)) + 1.0).min(ld::<f32>(at(x, y - 1)) + 1.0);
                    d = d.min(ld::<f32>(at(x - 1, y - 1)) + D).min(ld::<f32>(at(x + 1, y - 1)) + D);
                }
            }
            st::<f32>(at(x, y), d);
        }
    }
    for y in (1..h.max(2) - 1).rev() {
        for x in (1..w.max(2) - 1).rev() {
            let d = ld::<f32>(at(x, y));
            if d > 0.0 {
                let e = (ld::<f32>(at(x + 1, y)) + 1.0).min(ld::<f32>(at(x, y + 1)) + 1.0);
                st::<f32>(at(x, y), d.min(e).min(ld::<f32>(at(x + 1, y + 1)) + D).min(ld::<f32>(at(x - 1, y + 1)) + D));
            }
        }
    }
    let mut first = 0.0f32;
    for n in 0..most {
        let (mut best, mut bx, mut by) = (0.0f32, 0usize, 0usize);
        for y in 0..h {
            for x in 0..w {
                let d = ld::<f32>(at(x, y));
                if d > best {
                    best = d;
                    bx = x;
                    by = y;
                }
            }
        }
        if best <= 0.0 || best < least * first {
            return n;
        }
        if n == 0 {
            first = best;
        }
        st::<f32>(out + 8 * n, bx as f32 + 0.5);
        st::<f32>(out + 8 * n + 4, by as f32 + 0.5);
        for y in 0..h {
            for x in 0..w {
                let (dx, dy) = (x as f32 - bx as f32, y as f32 - by as f32);
                let d = ld::<f32>(at(x, y));
                if d > 0.0 && dx * dx + dy * dy < 4.0 * d * d {
                    st::<f32>(at(x, y), 0.5 * f32x4_extract_lane::<0>(f32x4_sqrt(f32x4_splat(dx * dx + dy * dy))));
                }
            }
        }
    }
    most
}

/// Merges several tracks of one object (track.ts) into one mask per view.
/// `masks` holds t x v x cells logits (f32). Two tracks agree by their mean
/// overlap (intersection over union) over the views; the track that agrees
/// best with the others in the median is chosen, and the half of the tracks
/// nearest to it votes: the median logit goes to `out` (v x cells). A track
/// without the object in a view has lost it there, since the views are those
/// that show it, and does not vote. `agree`
/// receives the t x t overlaps. Returns the chosen track's median agreement.
#[no_mangle]
pub unsafe extern "C" fn merge_tracks(masks: usize, t: usize, v: usize, cells: usize, agree: usize, out: usize) -> f32 {
    const MOST: usize = 16;
    let t = t.min(MOST);
    let at = |k: usize, view: usize| masks + 4 * (k * v + view) * cells;
    let zero = f32x4_splat(0.0);
    let whole = cells & !3;
    for a in 0..t {
        st::<f32>(agree + 4 * (a * t + a), 1.0);
        for b in 0..a {
            let mut sum = 0.0;
            for view in 0..v {
                let (p, q) = (at(a, view), at(b, view));
                let (mut inter, mut union) = (0u32, 0u32);
                let mut i = 0;
                while i < whole {
                    let x = i32x4_bitmask(f32x4_gt(v128_load((p + 4 * i) as *const v128), zero));
                    let y = i32x4_bitmask(f32x4_gt(v128_load((q + 4 * i) as *const v128), zero));
                    inter += (x & y).count_ones();
                    union += (x | y).count_ones();
                    i += 4;
                }
                for i in whole..cells {
                    let (x, y) = (ld::<f32>(p + 4 * i) > 0.0, ld::<f32>(q + 4 * i) > 0.0);
                    inter += (x && y) as u32;
                    union += (x || y) as u32;
                }
                sum += if union > 0 { inter as f32 / union as f32 } else { 1.0 };
            }
            let mean = sum / v.max(1) as f32;
            st::<f32>(agree + 4 * (a * t + b), mean);
            st::<f32>(agree + 4 * (b * t + a), mean);
        }
    }
    // The median of the first n values, which it sorts.
    let middle = |values: &mut [f32; MOST], n: usize| -> f32 {
        for i in 1..n {
            let mut j = i;
            while j > 0 && values[j - 1] > values[j] {
                values.swap(j - 1, j);
                j -= 1;
            }
        }
        if n == 0 { 1.0 } else { (values[(n - 1) / 2] + values[n / 2]) / 2.0 }
    };
    let (mut chosen, mut best) = (0, -1.0f32);
    for a in 0..t {
        let (mut others, mut n) = ([0f32; MOST], 0);
        for b in 0..t {
            if b != a {
                others[n] = ld::<f32>(agree + 4 * (a * t + b));
                n += 1;
            }
        }
        let m = middle(&mut others, n);
        if m > best {
            best = m;
            chosen = a;
        }
    }
    let mut row = [0f32; MOST];
    for b in 0..t {
        row[b] = ld::<f32>(agree + 4 * (chosen * t + b));
    }
    let limit = middle(&mut row, t);
    let (mut near, mut n) = ([0usize; MOST], 0);
    for b in 0..t {
        if ld::<f32>(agree + 4 * (chosen * t + b)) >= limit {
            near[n] = b;
            n += 1;
        }
    }
    let half = f32x4_splat(0.5);
    let sees = |p: usize| (0..cells).any(|i| ld::<f32>(p + 4 * i) > 0.0);
    for view in 0..v {
        let (mut voters, mut m) = ([0usize; MOST], 0);
        for &k in &near[..n] {
            if sees(at(k, view)) {
                voters[m] = at(k, view);
                m += 1;
            }
        }
        // Where all of them lost it the other tracks may still have it.
        if m == 0 {
            for k in 0..t {
                if sees(at(k, view)) {
                    voters[m] = at(k, view);
                    m += 1;
                }
            }
        }
        if m == 0 {
            voters[0] = at(chosen, view);
            m = 1;
        }
        let o = out + 4 * view * cells;
        let mut i = 0;
        while i < cells {
            let full = i + 4 <= cells;
            let mut x = [zero; MOST];
            for k in 0..m {
                let p = voters[k] + 4 * i;
                x[k] = if full { v128_load(p as *const v128) } else { f32x4_splat(ld::<f32>(p)) };
            }
            for a in 0..m {
                for b in 0..m - 1 - a {
                    let (lo, hi) = (f32x4_pmin(x[b], x[b + 1]), f32x4_pmax(x[b], x[b + 1]));
                    x[b] = lo;
                    x[b + 1] = hi;
                }
            }
            let y = f32x4_mul(half, f32x4_add(x[(m - 1) / 2], x[m / 2]));
            if full {
                v128_store((o + 4 * i) as *mut v128, y);
                i += 4;
            } else {
                st::<f32>(o + 4 * i, f32x4_extract_lane::<0>(y));
                i += 1;
            }
        }
    }
    best
}

/// A part of the object its hull lacks (objects.ts). `depth` is the hull's
/// field (f32, negative inside) on the nx x ny x nz grid (x fastest) and
/// `evidence` the share of views that show something other than the
/// background at each voxel. The part is what reaches the share q outside the
/// hull and connects to it. Writes the index (u32) of its voxel farthest from
/// everything else to `out`, and returns that distance in steps along the
/// axes, 0 for no part. `far` (f32) and `queue` (u32) are scratch of the
/// grid's size.
#[no_mangle]
pub unsafe extern "C" fn part_seed(depth: usize, evidence: usize, nx: usize, ny: usize, nz: usize, q: f32, far: usize, queue: usize, out: usize) -> f32 {
    let (n, layer) = (nx * ny * nz, nx * ny);
    let mut tail = 0;
    for i in 0..n {
        st::<f32>(far + 4 * i, 0.0);
        if ld::<f32>(depth + 4 * i) < 0.0 {
            st::<u32>(queue + 4 * tail, i as u32);
            tail += 1;
        }
    }
    let mut head = 0;
    while head < tail {
        let i = ld::<u32>(queue + 4 * head) as usize;
        head += 1;
        let (x, y, z) = (i % nx, (i / nx) % ny, i / layer);
        let near = [(x > 0, i.wrapping_sub(1)), (x + 1 < nx, i + 1), (y > 0, i.wrapping_sub(nx)), (y + 1 < ny, i + nx), (z > 0, i.wrapping_sub(layer)), (z + 1 < nz, i + layer)];
        for (within, j) in near {
            if within && ld::<f32>(far + 4 * j) == 0.0 && ld::<f32>(depth + 4 * j) >= 0.0 && ld::<f32>(evidence + 4 * j) >= q {
                st::<f32>(far + 4 * j, 1e9);
                st::<u32>(queue + 4 * tail, j as u32);
                tail += 1;
            }
        }
    }
    let (mut best, mut at) = (0.0f32, 0u32);
    let get = |inside: bool, j: usize| if inside { ld::<f32>(far + 4 * j) } else { 0.0 };
    for z in 0..nz {
        for y in 0..ny {
            for x in 0..nx {
                let i = x + nx * y + layer * z;
                if ld::<f32>(far + 4 * i) > 0.0 {
                    let d = get(x > 0, i.wrapping_sub(1)).min(get(y > 0, i.wrapping_sub(nx))).min(get(z > 0, i.wrapping_sub(layer)));
                    st::<f32>(far + 4 * i, d + 1.0);
                }
            }
        }
    }
    for z in (0..nz).rev() {
        for y in (0..ny).rev() {
            for x in (0..nx).rev() {
                let i = x + nx * y + layer * z;
                let a = ld::<f32>(far + 4 * i);
                if a > 0.0 {
                    let d = get(x + 1 < nx, i + 1).min(get(y + 1 < ny, i + nx)).min(get(z + 1 < nz, i + layer)) + 1.0;
                    let d = a.min(d);
                    st::<f32>(far + 4 * i, d);
                    if d > best {
                        best = d;
                        at = i as u32;
                    }
                }
            }
        }
    }
    st::<u32>(out, at);
    best
}

/// How far a view's mask lies from the hull's projection (objects.ts): the
/// shift of the projection, in cells, with the highest overlap (intersection
/// over union), climbed cell by cell from zero, so that no search radius is
/// needed. `mask` holds w x h logits (f32), `bins` the projection's highest
/// share bin per cell (u32), of which those from `least` on are hull. Writes
/// x and y (f32) to `out`, between cells by a parabola through the peak.
#[no_mangle]
pub unsafe extern "C" fn align_outline(mask: usize, bins: usize, w: usize, h: usize, least: u32, out: usize) {
    let overlap = |dx: i32, dy: i32| -> f32 {
        let (mut inter, mut union) = (0u32, 0u32);
        let (x0, x1) = ((-dx).max(0) as usize, (w as i32 - dx.max(0)).max(0) as usize);
        let (y0, y1) = ((-dy).max(0) as usize, (h as i32 - dy.max(0)).max(0) as usize);
        for y in y0..y1 {
            let (a, b) = (bins + 4 * y * w, mask + 4 * (((y as i32 + dy) as usize * w) as i32 + dx) as usize);
            for x in x0..x1 {
                let (p, m) = (ld::<u32>(a + 4 * x) >= least, ld::<f32>(b + 4 * x) > 0.0);
                inter += (p && m) as u32;
                union += (p || m) as u32;
            }
        }
        if union > 0 { inter as f32 / union as f32 } else { 0.0 }
    };
    let (mut x, mut y, mut best) = (0i32, 0i32, overlap(0, 0));
    loop {
        let (mut nx, mut ny, mut top) = (x, y, best);
        for dy in -1..2 {
            for dx in -1..2 {
                let v = overlap(x + dx, y + dy);
                if v > top {
                    top = v;
                    nx = x + dx;
                    ny = y + dy;
                }
            }
        }
        if top <= best {
            break;
        }
        x = nx;
        y = ny;
        best = top;
    }
    let peak = |a: f32, b: f32| {
        let bend = 2.0 * best - a - b;
        if bend > 0.0 { 0.5 * (b - a) / bend } else { 0.0 }
    };
    st::<f32>(out, x as f32 + peak(overlap(x - 1, y), overlap(x + 1, y)));
    st::<f32>(out + 4, y as f32 + peak(overlap(x, y - 1), overlap(x, y + 1)));
}

/// Empties the pieces of one view's mask that the hull's projection does not
/// meet: other things the tracker took along, such as a second kettlebell
/// behind the first. They would count against the view when the hull chooses
/// its views. `mask` holds w x h logits (f32), set to -1 where emptied;
/// `bins` the projection's share bins (u32), the hull from `least` on;
/// `state` is w x h bytes and `queue` w x h u32 of scratch. Pieces are
/// 8-connected. Returns the number of cells emptied.
#[no_mangle]
pub unsafe extern "C" fn drop_strays(mask: usize, bins: usize, least: u32, w: usize, h: usize, state: usize, queue: usize) -> u32 {
    let mut tail = 0usize;
    for i in 0..w * h {
        let own = ld::<f32>(mask + 4 * i) > 0.0 && ld::<u32>(bins + 4 * i) >= least;
        st::<u8>(state + i, own as u8);
        if own {
            st::<u32>(queue + 4 * tail, i as u32);
            tail += 1;
        }
    }
    let mut head = 0;
    while head < tail {
        let i = ld::<u32>(queue + 4 * head) as usize;
        head += 1;
        let (x, y) = (i % w, i / w);
        for v in y.saturating_sub(1)..if y + 2 < h { y + 2 } else { h } {
            for u in x.saturating_sub(1)..if x + 2 < w { x + 2 } else { w } {
                let j = v * w + u;
                if ld::<u8>(state + j) == 0 && ld::<f32>(mask + 4 * j) > 0.0 {
                    st::<u8>(state + j, 1);
                    st::<u32>(queue + 4 * tail, j as u32);
                    tail += 1;
                }
            }
        }
    }
    let mut count = 0;
    for i in 0..w * h {
        if ld::<f32>(mask + 4 * i) > 0.0 && ld::<u8>(state + i) == 0 {
            st::<f32>(mask + 4 * i, -1.0);
            count += 1;
        }
    }
    count
}

/// Closes the holes of one view's mask that do not show the background
/// behind the object (objects.ts): a segmenter may leave out a label, and the
/// hull then gets a pit there. A hole is closed when most of its cells with a
/// known background (`residual`, f32, below 0 for unknown) differ from it by
/// `threshold` or more. `mask` holds w x h logits (f32), set to 1 where
/// closed; `state` is w x h bytes and `queue` w x h u32 of scratch. Returns
/// the number of cells closed.
#[no_mangle]
pub unsafe extern "C" fn close_holes(mask: usize, residual: usize, threshold: f32, w: usize, h: usize, state: usize, queue: usize) -> u32 {
    for i in 0..w * h {
        st::<u8>(state + i, (ld::<f32>(mask + 4 * i) > 0.0) as u8);
    }
    let push = |i: usize, tail: &mut usize| {
        if ld::<u8>(state + i) == 0 {
            st::<u8>(state + i, 1);
            st::<u32>(queue + 4 * *tail, i as u32);
            *tail += 1;
        }
    };
    // Everything 4-connected to the cells already in the queue.
    let flood = |tail: &mut usize| {
        let mut head = 0;
        while head < *tail {
            let i = ld::<u32>(queue + 4 * head) as usize;
            head += 1;
            let (x, y) = (i % w, i / w);
            if x > 0 {
                push(i - 1, tail);
            }
            if x + 1 < w {
                push(i + 1, tail);
            }
            if y > 0 {
                push(i - w, tail);
            }
            if y + 1 < h {
                push(i + w, tail);
            }
        }
    };
    let mut tail = 0;
    for x in 0..w {
        push(x, &mut tail);
        push((h - 1) * w + x, &mut tail);
    }
    for y in 0..h {
        push(y * w, &mut tail);
        push(y * w + w - 1, &mut tail);
    }
    flood(&mut tail);
    let mut closed = 0;
    for start in 0..w * h {
        tail = 0;
        push(start, &mut tail);
        flood(&mut tail);
        let (mut differ, mut known) = (0, 0);
        for k in 0..tail {
            let r = ld::<f32>(residual + 4 * ld::<u32>(queue + 4 * k) as usize);
            known += (r >= 0.0) as u32;
            differ += (r >= 0.0 && r >= threshold) as u32;
        }
        if 2 * differ > known {
            for k in 0..tail {
                st::<f32>(mask + 4 * ld::<u32>(queue + 4 * k) as usize, 1.0);
            }
            closed += tail as u32;
        }
    }
    closed
}

/// Regions of an object's photos that show the known background behind it
/// (through.ts): enclosed by the hull's projection, so that a
/// transparent part, whose background reaches the outline, is not one.
/// Record, f64: views, width, height, residual (f32, below 0 for unknown),
/// flags (u8: 1 hull, 2 chosen mask, 4 near the object, 8 beside hull or
/// mask), labels out (u32: region from 1, 0 for none, MAX for unknown),
/// smoothed scratch (f32), queue scratch (u32), smallest region. Writes the
/// residual threshold at 9 and returns the number of regions.
///
/// The threshold is where a residual becomes likelier inside the object than
/// on the background around it, from this recording's own two histograms.
#[no_mangle]
pub unsafe extern "C" fn open_regions(rec: usize) -> u32 {
    let e = |k: usize| ld::<f64>(rec + 8 * k);
    let (views, w, h) = (e(0) as usize, e(1) as usize, e(2) as usize);
    let (residual, flags, labels, smooth, queue) = (e(3) as usize, e(4) as usize, e(5) as usize, e(6) as usize, e(7) as usize);
    let least = e(8) as usize;
    let cells = w * h;
    const UNKNOWN: f32 = 1e9;
    let (mut inside, mut around) = ([0u32; 64], [0u32; 64]);
    for i in 0..views * cells {
        let r = ld::<f32>(residual + 4 * i);
        if r < 0.0 {
            continue;
        }
        let f = ld::<u8>(flags + i);
        let b = ((r * 0.25) as usize).min(63);
        if f & 3 == 3 {
            inside[b] += 1;
        } else if f & 15 == 4 {
            around[b] += 1;
        }
    }
    let (n_in, n_out) = (inside.iter().sum::<u32>() as f64, around.iter().sum::<u32>() as f64);
    let mut b = 0usize;
    if n_in > 0.0 && n_out > 0.0 {
        while b < 64 && around[b] as f64 * n_in > inside[b] as f64 * n_out {
            b += 1;
        }
    }
    let threshold = 4.0 * b as f32;
    st::<f64>(rec + 72, threshold as f64);
    let mut regions = 0u32;
    for v in 0..views {
        let (r, f, l) = (residual + 4 * v * cells, flags + v * cells, labels + 4 * v * cells);
        // 3×3 median: wood grain and single highlights are narrower.
        for y in 0..h {
            for x in 0..w {
                let mut m = [UNKNOWN; 9];
                let mut n = 0;
                for dy in 0..3 {
                    for dx in 0..3 {
                        let (xx, yy) = (x + dx, y + dy);
                        if xx >= 1 && yy >= 1 && xx <= w && yy <= h {
                            let a = ld::<f32>(r + 4 * ((yy - 1) * w + xx - 1));
                            if a >= 0.0 {
                                m[n] = a;
                            }
                        }
                        n += 1;
                    }
                }
                for a in 0..5 {
                    let mut k = a;
                    for q in a + 1..9 {
                        if m[q] < m[k] {
                            k = q;
                        }
                    }
                    m.swap(a, k);
                }
                st::<f32>(smooth + 4 * (y * w + x), m[4]);
                let known = ld::<f32>(r + 4 * (y * w + x)) >= 0.0;
                st::<u32>(l + 4 * (y * w + x), if known { 0 } else { u32::MAX });
            }
        }
        // The outside of the hull's projection, flooded from the photo's border
        // (flag 16). What it does not reach is a hole the hull already has:
        // part of an opening, not an outline that ends one.
        let (mut head, mut tail) = (0usize, 0usize);
        let outside = |i: usize, tail: &mut usize| {
            let flags = ld::<u8>(f + i);
            if flags & 17 == 0 {
                st::<u8>(f + i, flags | 16);
                st::<u32>(queue + 4 * *tail, i as u32);
                *tail += 1;
            }
        };
        for x in 0..w {
            outside(x, &mut tail);
            outside((h - 1) * w + x, &mut tail);
        }
        for y in 0..h {
            outside(y * w, &mut tail);
            outside(y * w + w - 1, &mut tail);
        }
        while head < tail {
            let i = ld::<u32>(queue + 4 * head) as usize;
            head += 1;
            let (x, y) = (i % w, i / w);
            if x > 0 {
                outside(i - 1, &mut tail);
            }
            if x + 1 < w {
                outside(i + 1, &mut tail);
            }
            if y > 0 {
                outside(i - w, &mut tail);
            }
            if y + 1 < h {
                outside(i + w, &mut tail);
            }
        }
        for i in 0..cells {
            if ld::<u8>(f + i) & 17 == 0 {
                st::<f32>(smooth + 4 * i, 0.0);
            }
        }
        let open = |i: usize| ld::<u8>(f + i) & 16 == 0 && ld::<f32>(smooth + 4 * i) < threshold;
        for start in 0..cells {
            if !open(start) {
                continue;
            }
            // Flood one region; a visited cell's smoothed value leaves it out.
            let (mut head, mut tail, mut outline) = (0usize, 1usize, false);
            st::<u32>(queue, start as u32);
            st::<f32>(smooth + 4 * start, UNKNOWN);
            while head < tail {
                let i = ld::<u32>(queue + 4 * head) as usize;
                head += 1;
                let (x, y) = (i % w, i / w);
                for dy in 0..3 {
                    for dx in 0..3 {
                        let (xx, yy) = (x + dx, y + dy);
                        if xx < 1 || yy < 1 || xx > w || yy > h {
                            continue;
                        }
                        let j = (yy - 1) * w + xx - 1;
                        if ld::<u8>(f + j) & 16 != 0 {
                            outline = true;
                        } else if (dx == 1 || dy == 1) && open(j) {
                            st::<f32>(smooth + 4 * j, UNKNOWN);
                            st::<u32>(queue + 4 * tail, j as u32);
                            tail += 1;
                        }
                    }
                }
            }
            if outline || tail < least {
                continue;
            }
            regions += 1;
            for k in 0..tail {
                st::<u32>(l + 4 * ld::<u32>(queue + 4 * k) as usize, regions);
            }
        }
    }
    regions
}

/// Signed distance of every cell of a w x h mask (logits) to its outline, in
/// cells, positive inside. The outline is the zero level of the bilinear
/// logits, taken on a grid four times as fine, with exact distances there
/// (Felzenszwalb and Huttenlocher 2012). The photo's border is no outline:
/// what lies beyond it is not known. `scratch` holds 32 w h + 12 h + w
/// + 1 f32. A mask without an outline is far inside or outside everywhere.
#[no_mangle]
pub unsafe extern "C" fn outline_distance(mask: usize, w: usize, h: usize, out: usize, scratch: usize) {
    const FAR: f32 = 1e4;
    let (fw, fh) = (4 * w, 4 * h);
    let (inside, dist) = (scratch, scratch + 4 * fw * fh);
    let (g, v, z) = (dist + 4 * fw * fh, dist + 4 * (fw * fh + fh), dist + 4 * (fw * fh + 2 * fh));
    let line = z + 4 * (fh + 1);
    // The fine row: between the two nearest mask rows, then along it.
    for y in 0..fh {
        let t = jmax_f32(0.0, (y as f32 + 0.5) * 0.25 - 0.5);
        let a = jmin_usize(t as usize, h - 1);
        let b = jmin_usize(a + 1, h - 1);
        let f = t - a as f32;
        for x in 0..w {
            let (p, q) = (ld::<f32>(mask + 4 * (a * w + x)), ld::<f32>(mask + 4 * (b * w + x)));
            st::<f32>(line + 4 * x, p + (q - p) * f);
        }
        for x in 0..fw {
            let t = jmax_f32(0.0, (x as f32 + 0.5) * 0.25 - 0.5);
            let a = jmin_usize(t as usize, w - 1);
            let b = jmin_usize(a + 1, w - 1);
            let (p, q) = (ld::<f32>(line + 4 * a), ld::<f32>(line + 4 * b));
            let l = p + (q - p) * (t - a as f32);
            st::<f32>(inside + 4 * (y * fw + x), if l > 0.0 { 1.0 } else { 0.0 });
        }
    }
    for i in 0..w * h {
        st::<f32>(out + 4 * i, 0.0);
    }
    // Once for the cells inside, once for those outside.
    for side in 0..2 {
        let own = if side == 0 { 1.0f32 } else { 0.0 };
        for y in 0..fh {
            let (m, o) = (inside + 4 * y * fw, dist + 4 * y * fw);
            let mut d = FAR;
            for x in 0..fw {
                d = if ld::<f32>(m + 4 * x) == own { d + 1.0 } else { 0.0 };
                st::<f32>(o + 4 * x, d);
            }
            d = FAR;
            for x in (0..fw).rev() {
                d = if ld::<f32>(m + 4 * x) == own { d + 1.0 } else { 0.0 };
                let a = jmin_f32(jmin_f32(ld::<f32>(o + 4 * x), d), FAR);
                st::<f32>(o + 4 * x, a * a);
            }
        }
        // Only the four fine cells around a cell's center are read.
        for x in 0..fw {
            if x % 4 == 0 || x % 4 == 3 {
                continue;
            }
            for y in 0..fh {
                st::<f32>(g + 4 * y, ld::<f32>(dist + 4 * (y * fw + x)));
            }
            let cut = |q: usize, p: usize| {
                let (fq, fp) = (ld::<f32>(g + 4 * q), ld::<f32>(g + 4 * p));
                let (q, p) = (q as f32, p as f32);
                ((fq - fp) + (q - p) * (q + p)) / (2.0 * (q - p))
            };
            let mut n = 0usize;
            st::<u32>(v, 0);
            st::<f32>(z, f32::MIN);
            for q in 1..fh {
                let mut s = cut(q, ld::<u32>(v + 4 * n) as usize);
                while n > 0 && s <= ld::<f32>(z + 4 * n) {
                    n -= 1;
                    s = cut(q, ld::<u32>(v + 4 * n) as usize);
                }
                n += 1;
                st::<u32>(v + 4 * n, q as u32);
                st::<f32>(z + 4 * n, s);
            }
            let mut m = 0usize;
            for y in 0..fh {
                while m < n && ld::<f32>(z + 4 * (m + 1)) < y as f32 {
                    m += 1;
                }
                if y % 4 == 0 || y % 4 == 3 || ld::<f32>(inside + 4 * (y * fw + x)) != own {
                    continue;
                }
                let p = ld::<u32>(v + 4 * m) as usize;
                let e = y as f32 - p as f32;
                let d = f32x4_extract_lane::<0>(f32x4_sqrt(f32x4_splat(e * e + ld::<f32>(g + 4 * p)))) - 0.5;
                let c = out + 4 * ((y / 4) * w + x / 4);
                st::<f32>(c, ld::<f32>(c) + (2.0 * own - 1.0) * d / 16.0);
            }
        }
    }
}

/// Distance of every solid voxel (field < 0) to the outline of its own
/// horizontal slice, in voxels; 0 outside. Exact, by the lower envelope of
/// parabolas (Felzenszwalb and Huttenlocher 2012). The grid is x, y, z with x
/// fastest. `scratch` holds 4 nz f32. Returns the largest distance.
#[no_mangle]
pub unsafe extern "C" fn slice_distance(field: usize, nx: usize, ny: usize, nz: usize, out: usize, scratch: usize) -> f32 {
    let layer = nx * ny;
    // Along x: squared distance to the nearest open voxel of the row. The
    // grid's border counts as open.
    for row in 0..ny * nz {
        let (f, o) = (field + 4 * row * nx, out + 4 * row * nx);
        let mut d = 0.0f32;
        for i in 0..nx {
            d = if ld::<f32>(f + 4 * i) < 0.0 { d + 1.0 } else { 0.0 };
            st::<f32>(o + 4 * i, d);
        }
        d = 0.0;
        for i in (0..nx).rev() {
            d = if ld::<f32>(f + 4 * i) < 0.0 { d + 1.0 } else { 0.0 };
            let a = ld::<f32>(o + 4 * i);
            let m = if a < d { a } else { d };
            st::<f32>(o + 4 * i, m * m);
        }
    }
    let (g, v, z) = (scratch, scratch + 4 * nz, scratch + 8 * nz);
    let mut most = 0.0f32;
    for j in 0..ny {
        for i in 0..nx {
            let at = |k: usize| out + 4 * (i + nx * j + layer * k);
            let mut solid = false;
            for k in 0..nz {
                let a = ld::<f32>(at(k));
                solid |= a > 0.0;
                st::<f32>(g + 4 * k, a);
            }
            if !solid {
                continue;
            }
            // Lower envelope along z, open just outside the grid.
            let cut = |q: usize, p: usize| {
                let (fq, fp) = (ld::<f32>(g + 4 * q), ld::<f32>(g + 4 * p));
                let (q, p) = (q as f32, p as f32);
                ((fq + q * q) - (fp + p * p)) / (2.0 * (q - p))
            };
            let mut n = 0usize;
            st::<u32>(v, 0);
            st::<f32>(z, f32::MIN);
            for q in 1..nz {
                let mut s = cut(q, ld::<u32>(v + 4 * n) as usize);
                while n > 0 && s <= ld::<f32>(z + 4 * n) {
                    n -= 1;
                    s = cut(q, ld::<u32>(v + 4 * n) as usize);
                }
                n += 1;
                st::<u32>(v + 4 * n, q as u32);
                st::<f32>(z + 4 * n, s);
            }
            let mut m = 0usize;
            for k in 0..nz {
                while m < n && ld::<f32>(z + 4 * (m + 1)) < k as f32 {
                    m += 1;
                }
                let p = ld::<u32>(v + 4 * m) as usize;
                let e = k as f32 - p as f32;
                let rim = jmin_f32((k + 1) as f32, (nz - k) as f32);
                let d = f32x4_extract_lane::<0>(f32x4_sqrt(f32x4_splat(jmin_f32(e * e + ld::<f32>(g + 4 * p), rim * rim))));
                st::<f32>(at(k), d);
                if d > most {
                    most = d;
                }
            }
        }
    }
    most
}

#[inline(always)]
fn jmax_f32(a: f32, b: f32) -> f32 {
    if a > b {
        a
    } else {
        b
    }
}

#[inline(always)]
fn jmin_usize(a: usize, b: usize) -> usize {
    if a < b {
        a
    } else {
        b
    }
}

#[inline(always)]
fn jmin_f32(a: f32, b: f32) -> f32 {
    if a < b {
        a
    } else {
        b
    }
}

/// Every second voxel of a field along each axis.
#[no_mangle]
pub unsafe extern "C" fn halve_field(src: usize, nx: usize, ny: usize, nz: usize, out: usize) {
    let mut o = out;
    for k in (0..nz).step_by(2) {
        for j in (0..ny).step_by(2) {
            let s = src + 4 * nx * (j + ny * k);
            for i in (0..nx).step_by(2) {
                st::<f32>(o, ld::<f32>(s + 4 * i));
                o += 4;
            }
        }
    }
}

/// One (neighbors + 2 self) / 8 smoothing of a field, its border kept, and the
/// largest value of each horizontal slice (`levels`, ny f32).
#[no_mangle]
pub unsafe extern "C" fn smooth_levels(src: usize, nx: usize, ny: usize, nz: usize, out: usize, levels: usize) {
    let (row, layer) = (4 * nx, 4 * nx * ny);
    for j in 0..ny {
        st::<f32>(levels + 4 * j, 0.0);
    }
    for k in 0..nz {
        for j in 0..ny {
            let (s, o) = (src + row * j + layer * k, out + row * j + layer * k);
            let edge = k == 0 || j == 0 || k + 1 == nz || j + 1 == ny;
            let mut most = ld::<f32>(levels + 4 * j);
            for i in 0..nx {
                let p = s + 4 * i;
                let v = if edge || i == 0 || i + 1 == nx {
                    ld::<f32>(p)
                } else {
                    (ld::<f32>(p - 4) + ld::<f32>(p + 4) + ld::<f32>(p - row) + ld::<f32>(p + row) + ld::<f32>(p - layer) + ld::<f32>(p + layer) + 2.0 * ld::<f32>(p)) * 0.125
                };
                st::<f32>(o + 4 * i, v);
                if v > most {
                    most = v;
                }
            }
            st::<f32>(levels + 4 * j, most);
        }
    }
}

/// The solid hollowed from above: in each slice from height h up, what lies
/// deeper than `wall` from the outline, and everything above that. `gain`
/// scales the cavity's distance (clamped to one voxel) to the field's units.
/// Distances in voxels; `above` is a row of nx f32.
#[no_mangle]
pub unsafe extern "C" fn hollow_field(field: usize, distance: usize, nx: usize, ny: usize, nz: usize, wall: f32, h: f32, gain: f32, out: usize, above: usize) {
    for k in 0..nz {
        for i in 0..nx {
            st::<f32>(above + 4 * i, -1.0);
        }
        for j in 0..ny {
            let row = 4 * nx * (j + ny * k);
            let level = j as f32 - h;
            for i in 0..nx {
                let depth = jmin_f32(ld::<f32>(distance + row + 4 * i) - wall, level);
                let a = ld::<f32>(above + 4 * i);
                let a = if depth > a { depth } else { a };
                st::<f32>(above + 4 * i, a);
                let c = jmin_f32(a, 1.0) * gain;
                let f = ld::<f32>(field + row + 4 * i);
                st::<f32>(out + row + 4 * i, if c > f { c } else { f });
            }
        }
    }
}

// The scan of the games (src/gameScan.ts) ------------------------------------
//
// A frame touches a few hundred tiles of 8 x 8 columns. Both walks over a
// frame gather what they find in accumulators of their own, one per tile in
// the order the tiles come up, and the map takes them over afterwards.

const COLUMNS: f32 = 20.0; // per metre
const TILE_HASH: usize = 4096;

/// The accumulators of a frame: tile coordinates (i32 pairs) at `keys`, a hash
/// of `TILE_HASH` u32 at `hash`, and `size` bytes a tile at `out`.
struct Tiles {
    keys: usize,
    hash: usize,
    out: usize,
    size: usize,
    n: usize,
    most: usize,
    x: i32,
    z: i32,
    last: usize,
}
impl Tiles {
    unsafe fn new(keys: usize, hash: usize, out: usize, size: usize, most: usize) -> Tiles {
        core::ptr::write_bytes(hash as *mut u32, 0, TILE_HASH);
        Tiles { keys, hash, out, size, n: 0, most, x: 0, z: 0, last: 0 }
    }
    /// The accumulator of this tile, 0 if there are too many.
    #[inline(always)]
    unsafe fn get(&mut self, x: i32, z: i32) -> usize {
        if self.last != 0 && x == self.x && z == self.z {
            return self.last;
        }
        self.find(x, z)
    }
    unsafe fn find(&mut self, x: i32, z: i32) -> usize {
        let mut i = ((x as u32).wrapping_mul(73856093) ^ (z as u32).wrapping_mul(19349663)) as usize;
        i = (i ^ i >> 12) & (TILE_HASH - 1);
        loop {
            let k = ld::<u32>(self.hash + 4 * i) as usize;
            if k == 0 {
                if self.n == self.most {
                    return 0;
                }
                let k = self.n;
                self.n += 1;
                st::<u32>(self.hash + 4 * i, self.n as u32);
                st::<i32>(self.keys + 8 * k, x);
                st::<i32>(self.keys + 8 * k + 4, z);
                self.last = self.out + self.size * k;
                core::ptr::write_bytes(self.last as *mut u8, 0, self.size);
                break;
            }
            if ld::<i32>(self.keys + 8 * k - 8) == x && ld::<i32>(self.keys + 8 * k - 4) == z {
                self.last = self.out + self.size * (k - 1);
                break;
            }
            i = (i + 1) & (TILE_HASH - 1);
        }
        self.x = x;
        self.z = z;
        self.last
    }
}

/// Which of four pixels lie on something continuous: in range, and no depth
/// edge to the neighbors r pixels away.
#[inline(always)]
unsafe fn unbroken(p: usize, r: usize, row: usize, range: f32) -> v128 {
    let d = v128_load(p as *const v128);
    let limit = f32x4_add(f32x4_splat(0.06), f32x4_mul(d, f32x4_splat(0.06)));
    let near = |q: usize| f32x4_lt(f32x4_abs(f32x4_sub(v128_load(q as *const v128), d)), limit);
    v128_and(
        v128_and(f32x4_ge(d, f32x4_splat(0.25)), f32x4_le(d, f32x4_splat(range))),
        v128_and(v128_and(near(p - r), near(p + r)), v128_and(near(p - row), near(p + row))),
    )
}

/// Sorts the points of a frame (depth, x, y, z: f32 images) into columns, by
/// the normal from central differences r pixels apart: ground, or something
/// upright. A tile takes 2048 bytes: the sum of the heights f32[64], how many
/// u16[64], how many upright u16[64], and for those lowest, highest and the
/// sums of x, z, nx, nz f32[6][64]. Returns the number of tiles.
#[no_mangle]
pub unsafe extern "C" fn game_columns(depth: usize, xs: usize, ys: usize, zs: usize, w: usize, h: usize, r: usize, view: u32, range: f32,
    keys: usize, hash: usize, out: usize, most: usize) -> usize {
    let mut tiles = Tiles::new(keys, hash, out, 2048, most);
    let (near, row) = (4 * r, 4 * r * w);
    let thin = h >= 120;
    let mut lanes = [0f32; 28];
    let l = lanes.as_mut_ptr() as usize;
    for v in r..h - r {
        let mut u = r;
        while u < w - r {
            // The last group of a row overlaps the one before.
            let left = w - r - u;
            let (from, skip) = if left >= 4 { (u, 0) } else { (w - r - 4, 4 - left) };
            u += 4;
            let i = 4 * (v * w + from);
            let d = v128_load((depth + i) as *const v128);
            let mut mask = unbroken(depth + i, near, row, range);
            if thin {
                // Close by, every other pixel is plenty.
                let odd = ((from as u32 ^ v as u32 ^ view) & 1) as i32;
                let some = i32x4(odd, 1 - odd, odd, 1 - odd);
                mask = v128_andnot(mask, v128_and(f32x4_lt(d, f32x4_splat(1.8)), i32x4_ne(some, i32x4_splat(0))));
            }
            let mut bits = i32x4_bitmask(mask) as u32 & (0xf << skip);
            if bits == 0 {
                continue;
            }
            let along = |a: usize| f32x4_sub(v128_load((a + i + near) as *const v128), v128_load((a + i - near) as *const v128));
            let down = |a: usize| f32x4_sub(v128_load((a + i + row) as *const v128), v128_load((a + i - row) as *const v128));
            let (ax, ay, az) = (along(xs), along(ys), along(zs));
            let (bx, by, bz) = (down(xs), down(ys), down(zs));
            let nx = f32x4_sub(f32x4_mul(ay, bz), f32x4_mul(az, by));
            let ny = f32x4_sub(f32x4_mul(az, bx), f32x4_mul(ax, bz));
            let nz = f32x4_sub(f32x4_mul(ax, by), f32x4_mul(ay, bx));
            let flat = f32x4_add(f32x4_mul(nx, nx), f32x4_mul(nz, nz));
            let up = f32x4_mul(ny, ny);
            bits &= i32x4_bitmask(f32x4_gt(f32x4_add(flat, up), f32x4_splat(1e-14))) as u32;
            let ground = i32x4_bitmask(f32x4_ge(up, f32x4_mul(flat, f32x4_splat(0.32)))) as u32;
            let upright = i32x4_bitmask(f32x4_lt(up, f32x4_mul(flat, f32x4_splat(0.16)))) as u32;
            let len = f32x4_sqrt(flat);
            let (x, y, z) = (v128_load((xs + i) as *const v128), v128_load((ys + i) as *const v128), v128_load((zs + i) as *const v128));
            let cell = |a: v128| i32x4_trunc_sat_f32x4(f32x4_floor(f32x4_mul(a, f32x4_splat(COLUMNS))));
            v128_store(l as *mut v128, x);
            v128_store((l + 16) as *mut v128, y);
            v128_store((l + 32) as *mut v128, z);
            v128_store((l + 48) as *mut v128, f32x4_div(nx, len));
            v128_store((l + 64) as *mut v128, f32x4_div(nz, len));
            v128_store((l + 80) as *mut v128, cell(x));
            v128_store((l + 96) as *mut v128, cell(z));
            while bits != 0 {
                let k = 4 * bits.trailing_zeros() as usize;
                let bit = bits & bits.wrapping_neg();
                bits ^= bit;
                let (gx, gz) = (ld::<i32>(l + 80 + k), ld::<i32>(l + 96 + k));
                let t = tiles.get(gx >> 3, gz >> 3);
                if t == 0 {
                    continue;
                }
                let c = ((gz & 7) * 8 + (gx & 7)) as usize;
                let y = ld::<f32>(l + 16 + k);
                if ground & bit != 0 {
                    let (s, m) = (t + 4 * c, t + 256 + 2 * c);
                    let n = ld::<u16>(m);
                    if n == 0 {
                        st::<f32>(s, y);
                    } else if abs32(y - ld::<f32>(s) / n as f32) < 0.055 {
                        st::<f32>(s, ld::<f32>(s) + y);
                    } else {
                        continue;
                    }
                    st::<u16>(m, n + 1);
                } else if upright & bit != 0 {
                    let (m, s) = (t + 384 + 2 * c, t + 512 + 24 * c);
                    let n = ld::<u16>(m);
                    if n == 0 {
                        st::<f32>(s, y);
                        st::<f32>(s + 4, y);
                    } else {
                        if y < ld::<f32>(s) {
                            st::<f32>(s, y);
                        }
                        if y > ld::<f32>(s + 4) {
                            st::<f32>(s + 4, y);
                        }
                    }
                    for (o, a) in [(8, 0), (12, 32), (16, 48), (20, 64)] {
                        st::<f32>(s + o, ld::<f32>(s + o) + ld::<f32>(l + a + k));
                    }
                    st::<u16>(m, n + 1);
                }
            }
        }
    }
    tiles.n
}

/// Height layers of 8 cm repeat every 24 as bits. Counted from far below.
const LAYER: f32 = 0.08;
const BELOW: i32 = 24 * 1000;
#[inline(always)]
fn layers(a: i32, b: i32) -> u32 {
    let (low, high) = if a < b { (a, b) } else { (b, a) };
    let n = (high - low) as u32;
    if n > 22 {
        return 0xff_ffff;
    }
    // A run of bits, and what goes past the last one comes in again below.
    let bits = ((2u64 << n) - 1) << (low as u32 % 24);
    (bits | bits >> 24) as u32 & 0xff_ffff
}

/// Follows sight lines back from where they ended and notes which layers of
/// each column they crossed, up to 1.5 m back and within 1.05 m of one of the
/// `nf` places at `focus` (x, z: f32). A tile takes 256 bytes, u32[64].
#[no_mangle]
pub unsafe extern "C" fn game_air(depth: usize, xs: usize, ys: usize, zs: usize, w: usize, h: usize, r: usize, view: u32, range: f32,
    ox: f32, oy: f32, oz: f32, focus: usize, nf: usize, keys: usize, hash: usize, out: usize, most: usize) -> usize {
    let mut tiles = Tiles::new(keys, hash, out, 256, most);
    let mut lanes = [0i32; 12];
    let l = lanes.as_mut_ptr() as usize;
    let size = f32x4_splat(COLUMNS);
    let mut v = r + ((r as u32 ^ view) & 1) as usize;
    while v < h - r {
        let mut u = r + 2 * (view & 1) as usize;
        while u < w - r {
            let i = 4 * (v * w + u);
            u += 4;
            let d = ld::<f32>(depth + i);
            if !(d >= 0.25 && d <= range) || i32x4_bitmask(unbroken(depth + i, 4 * r, 4 * r * w, range)) & 1 == 0 {
                continue;
            }
            let (y, dx, dy, dz) = (ld::<f32>(ys + i), ld::<f32>(xs + i) - ox, ld::<f32>(ys + i) - oy, ld::<f32>(zs + i) - oz);
            let root = f32x4_sqrt(f32x4(dx * dx + dz * dz, dx * dx + dy * dy + dz * dz, 0.0, 0.0));
            let flat = f32x4_extract_lane::<0>(root);
            if flat < 0.05 {
                continue;
            }
            // Stop short of the end by more than its depth noise.
            let step = 0.8 / COLUMNS / flat;
            let f0 = 1.0 - (0.04 + 0.03 * d) / f32x4_extract_lane::<1>(root);
            let back = 1.0 - 1.5 / flat;
            let mut least = if back > 0.0 { back } else { 0.0 };
            // The stretch of it that is close to any of the places.
            let (mut lo, mut hi) = (f32::INFINITY, f32::NEG_INFINITY);
            for k in 0..nf {
                let (a, b) = (ox - ld::<f32>(focus + 8 * k), oz - ld::<f32>(focus + 8 * k + 4));
                let along = a * dx + b * dz;
                let across = along * along - flat * flat * (a * a + b * b - 1.05 * 1.05);
                if across > 0.0 {
                    let half = f32x4_extract_lane::<0>(f32x4_sqrt(f32x4_splat(across)));
                    let (p, q) = ((-along - half) / (flat * flat), (-along + half) / (flat * flat));
                    lo = if p < lo { p } else { lo };
                    hi = if q > hi { q } else { hi };
                }
            }
            if hi <= least || lo >= f0 {
                continue;
            }
            least = if lo > least { lo } else { least };
            let ahead = if f0 > hi { ((f0 - hi) / step) as u32 as f32 } else { 0.0 };
            let f1 = f0 - ahead * step;
            let mut f = f32x4_sub(f32x4_splat(f1), f32x4_mul(f32x4_splat(step), f32x4(0.0, 1.0, 2.0, 3.0)));
            let four = f32x4_splat(4.0 * step);
            let start = (oy + (if ahead > 0.0 { f1 + step } else { f1 }) * dy) / LAYER;
            let mut last = BELOW + i32x4_extract_lane::<0>(i32x4_trunc_sat_f32x4(f32x4_floor(f32x4_splat(start))));
            loop {
                let hs = f32x4_add(f32x4_splat(oy), f32x4_mul(f, f32x4_splat(dy)));
                let us = f32x4_add(f32x4_splat(ox), f32x4_mul(f, f32x4_splat(dx)));
                let vs = f32x4_add(f32x4_splat(oz), f32x4_mul(f, f32x4_splat(dz)));
                let going = i32x4_bitmask(v128_and(f32x4_gt(f, f32x4_splat(least)), f32x4_le(hs, f32x4_splat(y + 0.6)))) as u32;
                // Up to the first one that is over the limit.
                let count = (!going).trailing_zeros().min(4);
                let level = i32x4_add(i32x4_trunc_sat_f32x4(f32x4_floor(f32x4_mul(hs, f32x4_splat(1.0 / LAYER)))), i32x4_splat(BELOW));
                let mut close = i32x4_splat(0);
                for k in 0..nf {
                    let a = f32x4_sub(us, f32x4_splat(ld::<f32>(focus + 8 * k)));
                    let b = f32x4_sub(vs, f32x4_splat(ld::<f32>(focus + 8 * k + 4)));
                    close = v128_or(close, f32x4_lt(f32x4_add(f32x4_mul(a, a), f32x4_mul(b, b)), f32x4_splat(1.05 * 1.05)));
                }
                let close = i32x4_bitmask(close) as u32 & ((1u32 << count) - 1);
                if close != 0 {
                    v128_store(l as *mut v128, level);
                    v128_store((l + 16) as *mut v128, i32x4_trunc_sat_f32x4(f32x4_floor(f32x4_mul(us, size))));
                    v128_store((l + 32) as *mut v128, i32x4_trunc_sat_f32x4(f32x4_floor(f32x4_mul(vs, size))));
                    let mut from = last;
                    for k in 0..count as usize {
                        let high = ld::<i32>(l + 4 * k);
                        if close & 1 << k != 0 {
                            let (gx, gz) = (ld::<i32>(l + 16 + 4 * k), ld::<i32>(l + 32 + 4 * k));
                            let t = tiles.get(gx >> 3, gz >> 3);
                            if t != 0 {
                                let c = t + 4 * ((gz & 7) * 8 + (gx & 7)) as usize;
                                st::<u32>(c, ld::<u32>(c) | layers(from, high));
                            }
                        }
                        from = high;
                    }
                }
                if count < 4 {
                    break;
                }
                last = i32x4_extract_lane::<3>(level);
                f = f32x4_sub(f, four);
            }
        }
        v += 2;
    }
    tiles.n
}

// Finding each other by sight (src/landmarks.ts) and by shape (src/chart.ts) ----

#[inline(always)]
unsafe fn quad(addr: usize, i: usize) -> *const v128 {
    (addr as *const v128).add(i)
}

/// `a` holds `na` codes of four words each. `b` holds its codes by word: `n4`
/// groups of four for the first word, then for the second, and so on. Only `nb`
/// of them are real, the rest pads the last group. Writes the best partner and
/// its distance for each code of `a` to `to` and `first`, and for each code of
/// `b` to `from` and `low`. Of equals the first one wins.
#[no_mangle]
pub unsafe extern "C" fn alike(
    a: usize, na: usize, b: usize, nb: usize, to: usize, first: usize, from: usize, low: usize,
) {
    let n4 = (nb + 3) / 4;
    let far = i32x4_splat(129);
    let end = i32x4_splat(nb as i32);
    for j in 0..n4 {
        v128_store((low as *mut v128).add(j), far);
        v128_store((from as *mut v128).add(j), i32x4_splat(-1));
    }
    let four = i32x4_splat(4);
    for i in 0..na {
        let code = v128_load(quad(a, i));
        let w0 = i32x4_shuffle::<0, 0, 0, 0>(code, code);
        let w1 = i32x4_shuffle::<1, 1, 1, 1>(code, code);
        let w2 = i32x4_shuffle::<2, 2, 2, 2>(code, code);
        let w3 = i32x4_shuffle::<3, 3, 3, 3>(code, code);
        let me = i32x4_splat(i as i32);
        let mut best = far;
        let mut who = i32x4_splat(-1);
        let mut j4 = i32x4(0, 1, 2, 3);
        for j in 0..n4 {
            // Bits that differ, by byte. Four words add up to 32 at most.
            let n = i8x16_add(
                i8x16_add(
                    i8x16_popcnt(v128_xor(w0, v128_load(quad(b, j)))),
                    i8x16_popcnt(v128_xor(w1, v128_load(quad(b, n4 + j)))),
                ),
                i8x16_add(
                    i8x16_popcnt(v128_xor(w2, v128_load(quad(b, 2 * n4 + j)))),
                    i8x16_popcnt(v128_xor(w3, v128_load(quad(b, 3 * n4 + j)))),
                ),
            );
            let n = u32x4_extadd_pairwise_u16x8(u16x8_extadd_pairwise_u8x16(n));
            let d = v128_bitselect(n, far, i32x4_lt(j4, end));
            let better = i32x4_lt(d, best);
            best = v128_bitselect(d, best, better);
            who = v128_bitselect(j4, who, better);
            let l = v128_load(quad(low, j));
            let lower = i32x4_lt(d, l);
            if v128_any_true(lower) {
                v128_store((low as *mut v128).add(j), v128_bitselect(d, l, lower));
                let f = (from as *mut v128).add(j);
                v128_store(f, v128_bitselect(me, v128_load(f), lower));
            }
            j4 = i32x4_add(j4, four);
        }
        let d = [
            i32x4_extract_lane::<0>(best), i32x4_extract_lane::<1>(best),
            i32x4_extract_lane::<2>(best), i32x4_extract_lane::<3>(best),
        ];
        let w = [
            i32x4_extract_lane::<0>(who), i32x4_extract_lane::<1>(who),
            i32x4_extract_lane::<2>(who), i32x4_extract_lane::<3>(who),
        ];
        let mut k = 0;
        for m in 1..4 {
            if d[m] < d[k] || d[m] == d[k] && w[m] < w[k] {
                k = m;
            }
        }
        *(to as *mut i32).add(i) = w[k];
        *(first as *mut i32).add(i) = d[k];
    }
}

/// A picture in RGBA to gray, by the usual weights. n is a multiple of 4.
#[no_mangle]
pub unsafe extern "C" fn look_gray(rgba: usize, n: usize, out: usize) {
    let low = i32x4_splat(255);
    for i in (0..n).step_by(4) {
        let p = v128_load((rgba + 4 * i) as *const v128);
        let r = i32x4_mul(v128_and(p, low), i32x4_splat(77));
        let g = i32x4_mul(v128_and(u32x4_shr(p, 8), low), i32x4_splat(150));
        let b = i32x4_mul(v128_and(u32x4_shr(p, 16), low), i32x4_splat(29));
        let v = u32x4_shr(i32x4_add(i32x4_add(r, g), b), 8);
        let v = u8x16_narrow_i16x8(i16x8_narrow_i32x4(v, v), v);
        st::<u32>(out + i, u32x4_extract_lane::<0>(v));
    }
}

/// The best corner of each square of `cell` pixels, 4 pixels off the border:
/// the smaller eigenvalue of the gradients nearby (Shi and Tomasi 1994). Writes
/// pixel index and score (u32, f32) of those that have one, and returns how
/// many. `scratch` takes 28 w bytes and 64 more.
#[no_mangle]
pub unsafe extern "C" fn look_corners(gray: usize, w: usize, h: usize, cell: usize, scratch: usize, out: usize) -> usize {
    let (cols, rows) = ((w - 8) / cell, (h - 8) / cell);
    let wide = cols * cell;
    // Sums over three rows of xx, yy and xy, then the scores of a row. A border
    // of 4 on the left leaves room for the neighbors.
    let (xx, yy, xy, score) = (scratch, scratch + 4 * w + 16, scratch + 8 * w + 32, scratch + 12 * w + 48);
    let wider = |p: usize| i16x8_load_extend_u8x8(p as *const u8);
    let mut n = 0;
    for b in 0..rows {
        let first = out + 8 * n;
        for a in 0..cols {
            st::<u32>(first + 8 * a, 0);
            st::<f32>(first + 8 * a + 4, 0.0);
        }
        for y in 4 + b * cell..4 + (b + 1) * cell {
            let mut x = 3;
            while x < 5 + wide {
                let (mut sx, mut sy, mut sm) = ([i32x4_splat(0); 2], [i32x4_splat(0); 2], [i32x4_splat(0); 2]);
                for j in 0..3 {
                    let p = gray + (y + j - 1) * w + x;
                    let gx = i16x8_sub(wider(p + 1), wider(p - 1));
                    let gy = i16x8_sub(wider(p + w), wider(p - w));
                    sx = [i32x4_add(sx[0], i32x4_extmul_low_i16x8(gx, gx)), i32x4_add(sx[1], i32x4_extmul_high_i16x8(gx, gx))];
                    sy = [i32x4_add(sy[0], i32x4_extmul_low_i16x8(gy, gy)), i32x4_add(sy[1], i32x4_extmul_high_i16x8(gy, gy))];
                    sm = [i32x4_add(sm[0], i32x4_extmul_low_i16x8(gx, gy)), i32x4_add(sm[1], i32x4_extmul_high_i16x8(gx, gy))];
                }
                for (p, s) in [(xx, sx), (yy, sy), (xy, sm)] {
                    v128_store((p + 4 * x) as *mut v128, s[0]);
                    v128_store((p + 4 * x + 16) as *mut v128, s[1]);
                }
                // Eight pixels, but not past the end of the buffers.
                x += 8;
                if x < 5 + wide && x + 8 > w {
                    x = w - 8;
                }
            }
            let mut x = 4;
            while x < 4 + wide {
                let three = |p: usize| {
                    let p = p + 4 * x;
                    f32x4_convert_i32x4(i32x4_add(i32x4_add(v128_load((p - 4) as *const v128), v128_load(p as *const v128)), v128_load((p + 4) as *const v128)))
                };
                let (a, b, c) = (three(xx), three(yy), three(xy));
                let d = f32x4_sub(a, b);
                let e = f32x4_add(c, c);
                let s = f32x4_sub(f32x4_add(a, b), f32x4_sqrt(f32x4_add(f32x4_mul(d, d), f32x4_mul(e, e))));
                v128_store((score + 4 * x) as *mut v128, s);
                x += 4;
            }
            for a in 0..cols {
                let q = first + 8 * a;
                let mut best = ld::<f32>(q + 4);
                for x in 4 + a * cell..4 + (a + 1) * cell {
                    let s = ld::<f32>(score + 4 * x);
                    if s > best {
                        best = s;
                        st::<u32>(q, (y * w + x) as u32);
                        st::<f32>(q + 4, s);
                    }
                }
            }
        }
        // Those without any texture at all go.
        let mut k = n;
        for a in 0..cols {
            let q = first + 8 * a;
            if ld::<f32>(q + 4) > 0.0 {
                let (i, s) = (ld::<u32>(q), ld::<f32>(q + 4));
                st::<u32>(out + 8 * k, i);
                st::<f32>(out + 8 * k + 4, s);
                k += 1;
            }
        }
        n = k;
    }
    n
}

/// Sums of a picture over every rectangle from its corner, (w + 1)(h + 1) u32.
#[no_mangle]
pub unsafe extern "C" fn look_sums(gray: usize, w: usize, h: usize, out: usize) {
    core::ptr::write_bytes(out as *mut u32, 0, w + 1);
    for y in 0..h {
        let line = out + 4 * (y + 1) * (w + 1);
        st::<u32>(line, 0);
        let mut sum = 0u32;
        for x in 0..w {
            sum += ld::<u8>(gray + y * w + x) as u32;
            st::<u32>(line + 4 * x + 4, sum + ld::<u32>(line + 4 * x + 4 - 4 * (w + 1)));
        }
    }
}

/// What a spot at x, y looks like: 128 pairs of small patches of radius r around
/// it, a bit for each whether the first is darker. (ux, uy) is the way down at the size of
/// the whole. Returns 0 if part of it lies outside or nothing is there to see.
#[no_mangle]
pub unsafe extern "C" fn look_code(sums: usize, w: usize, h: usize, pattern: usize, x: f32, y: f32, ux: f32, uy: f32, r: f32, code: usize) -> u32 {
    let most = i32x4(w as i32, h as i32, w as i32, h as i32);
    let reach = f32x4(0.5 - r, 0.5 - r, 1.5 + r, 1.5 + r);
    let (mut all, mut squares, mut bits) = (0f32, 0f32, 0u32);
    let mut before = 0f32;
    for i in 0..256usize {
        let (p, q) = (ld::<f32>(pattern + 8 * i), ld::<f32>(pattern + 8 * i + 4));
        let (sx, sy) = (x + p * uy + q * ux, y - p * ux + q * uy);
        if !(sx >= 0.0 && sy >= 0.0 && sx < w as f32 && sy < h as f32) {
            return 0;
        }
        let c = i32x4_trunc_sat_f32x4(f32x4_floor(f32x4_add(f32x4(sx, sy, sx, sy), reach)));
        let c = i32x4_min(i32x4_max(c, i32x4_splat(0)), most);
        let (a, b, c, d) = (i32x4_extract_lane::<0>(c), i32x4_extract_lane::<1>(c), i32x4_extract_lane::<2>(c), i32x4_extract_lane::<3>(c));
        let at = |x: i32, y: i32| ld::<u32>(sums + 4 * (y as usize * (w + 1) + x as usize));
        let sum = at(c, d).wrapping_sub(at(c, b)).wrapping_sub(at(a, d)).wrapping_add(at(a, b));
        let m = sum as f32 / ((c - a) * (d - b)) as f32;
        all += m;
        squares += m * m;
        if i & 1 == 0 {
            before = m;
        } else {
            let k = i >> 1;
            bits |= ((before < m) as u32) << (k & 31);
            if k & 31 == 31 {
                st::<u32>(code + 4 * (k >> 5), bits);
                bits = 0;
            }
        }
    }
    all /= 256.0;
    (squares / 256.0 - all * all >= 36.0) as u32
}

/// The sum of the evidence of n points (x, z in cells around the place, f32,
/// already turned, and a height level each, u8) with the phone at u, v.
#[inline(always)]
unsafe fn chart_sum(map: usize, width: i32, height: i32, xs: usize, zs: usize, levels: usize, n: usize, u: f32, v: f32, evidence: usize) -> i32 {
    let (uu, vv) = (f32x4_splat(u), f32x4_splat(v));
    let (w, h, zero) = (i32x4_splat(width), i32x4_splat(height), i32x4_splat(0));
    let mut sum = 0i32;
    let mut i = 0;
    // The arrays are padded to whole lanes with points that lie nowhere.
    while i < n {
        let a = i32x4_trunc_sat_f32x4(f32x4_floor(f32x4_add(uu, ld::<v128>(xs + 4 * i))));
        let b = i32x4_trunc_sat_f32x4(f32x4_floor(f32x4_add(vv, ld::<v128>(zs + 4 * i))));
        let inside = v128_and(v128_and(i32x4_ge(a, zero), i32x4_lt(a, w)), v128_and(i32x4_ge(b, zero), i32x4_lt(b, h)));
        // Cell 0 is one nobody has seen, so points outside read that.
        let at = v128_and(i32x4_add(i32x4_mul(b, w), a), inside);
        let ok = i32x4_bitmask(inside);
        if ok != 0 {
            macro_rules! add {
                ($k:literal) => {
                    if ok & (1 << $k) != 0 {
                        let l = ld::<u8>(map + i32x4_extract_lane::<$k>(at) as usize) as usize;
                        sum += ld::<i8>(evidence + ld::<u8>(levels + i + $k) as usize * 16 + l) as i32;
                    }
                };
            }
            add!(0);
            add!(1);
            add!(2);
            add!(3);
        }
        i += 4;
    }
    sum
}

/// Turns every `step`-th point of n into xs, zs, padded to whole lanes.
/// Returns how many there are, padding included.
unsafe fn chart_turn(us: usize, vs: usize, levels: usize, n: usize, step: usize, yaw: f32, xs: usize, zs: usize, ls: usize) -> usize {
    let (s, c) = sin_cos(yaw);
    let (mut i, mut m) = (0, 0);
    while i < n {
        let (x, z) = (ld::<f32>(us + 4 * i), ld::<f32>(vs + 4 * i));
        st::<f32>(xs + 4 * m, c * x + s * z);
        st::<f32>(zs + 4 * m, c * z - s * x);
        st::<u8>(ls + m, ld::<u8>(levels + i));
        m += 1;
        i += step;
    }
    while m % 4 != 0 {
        st::<f32>(xs + 4 * m, -1e9);
        st::<f32>(zs + 4 * m, -1e9);
        st::<u8>(ls + m, 0);
        m += 1;
    }
    m
}

/// Sine and cosine of an angle within a few turns (Taylor after folding to a
/// quarter turn; there is no libm here).
fn sin_cos(a: f32) -> (f32, f32) {
    let q = a * core::f32::consts::FRAC_2_PI;
    let k = (q + if q < 0.0 { -0.5 } else { 0.5 }) as i32;
    let r = a - k as f32 * core::f32::consts::FRAC_PI_2;
    let t = r * r;
    let s = r * (1.0 - t / 6.0 * (1.0 - t / 20.0 * (1.0 - t / 42.0 * (1.0 - t / 72.0))));
    let c = 1.0 - t / 2.0 * (1.0 - t / 12.0 * (1.0 - t / 30.0 * (1.0 - t / 56.0)));
    match k & 3 {
        0 => (s, c),
        1 => (c, -s),
        2 => (-s, -c),
        _ => (-c, s),
    }
}

/// Climbs from a place (yaw, u, v, sum as f32) to the best one near it.
unsafe fn chart_climb(map: usize, width: i32, height: i32, us: usize, vs: usize, levels: usize, n: usize, evidence: usize, scratch: usize, spot: usize) {
    let (xs, zs, ls) = (scratch, scratch + 4 * n + 16, scratch + 8 * n + 32);
    let turn = |yaw: f32| chart_turn(us, vs, levels, n, 1, yaw, xs, zs, ls);
    let (mut yaw, mut u, mut v) = (ld::<f32>(spot), ld::<f32>(spot + 4), ld::<f32>(spot + 8));
    let m = turn(yaw);
    let mut best = chart_sum(map, width, height, xs, zs, ls, m, u, v, evidence);
    let (mut d, mut e) = (1f32, 0.09f32);
    for _ in 0..5 {
        for _ in 0..4 {
            let (y0, u0, v0, before) = (yaw, u, v, best);
            for side in 0..3 {
                let y = y0 + if side == 1 { e } else if side == 2 { -e } else { 0.0 };
                turn(y);
                for (x, z) in [(0.0, 0.0), (d, 0.0), (-d, 0.0), (0.0, d), (0.0, -d)] {
                    let sum = chart_sum(map, width, height, xs, zs, ls, m, u0 + x, v0 + z, evidence);
                    if sum > best {
                        best = sum;
                        yaw = y;
                        u = u0 + x;
                        v = v0 + z;
                    }
                }
            }
            if best == before {
                break;
            }
        }
        d /= 1.8;
        e /= 1.8;
    }
    st::<f32>(spot, yaw);
    st::<f32>(spot + 4, u);
    st::<f32>(spot + 8, v);
    st::<f32>(spot + 12, best as f32);
}

/// Searches a chart for the places a phone's own outline fits best. The
/// points lie at us, vs (f32) around the phone, in cells, with a height level
/// each (u8). `evidence` has 16 values (i8) per own level, by the chart's
/// level. Tries `turns` directions at places `stride` cells apart with every
/// `step`-th point, then climbs from the best `keep` with all of them. Writes
/// yaw, u, v, sum (f32) of each to `out`, which starts with `given` places to
/// climb from as well. Returns how many there are.
#[no_mangle]
pub unsafe extern "C" fn chart_search(map: usize, width: i32, height: i32, us: usize, vs: usize, levels: usize, n: usize, evidence: usize, turns: usize, stride: f32, step: usize, keep: usize, given: usize, scratch: usize, out: usize) -> usize {
    let (xs, zs, ls) = (scratch, scratch + 4 * n + 16, scratch + 8 * n + 32);
    let list = out + 16 * given;
    let mut found = 0;
    for a in 0..turns {
        let yaw = a as f32 * core::f32::consts::TAU / turns as f32;
        let m = chart_turn(us, vs, levels, n, step, yaw, xs, zs, ls);
        let mut u = 0f32;
        while u <= width as f32 {
            let mut v = 0f32;
            while v <= height as f32 {
                let sum = chart_sum(map, width, height, xs, zs, ls, m, u, v, evidence) as f32;
                if found < keep || sum > ld::<f32>(list + 16 * (found - 1) + 12) {
                    if found < keep {
                        found += 1;
                    }
                    let mut i = found - 1;
                    while i > 0 && ld::<f32>(list + 16 * (i - 1) + 12) < sum {
                        st::<v128>(list + 16 * i, ld::<v128>(list + 16 * (i - 1)));
                        i -= 1;
                    }
                    st::<v128>(list + 16 * i, f32x4(yaw, u, v, sum));
                }
                v += stride;
            }
            u += stride;
        }
    }
    for i in 0..given + found {
        chart_climb(map, width, height, us, vs, levels, n, evidence, scratch, out + 16 * i);
    }
    given + found
}

/// The share of an outline (x, y, z and how high above the floor, f32) that
/// agrees with a chart under a frame, minus what contradicts it. `map` has the
/// level of each cell and `ys` its height. Writes the score, how many points
/// say more than bare floor does, and how many of those stand up (f32).
#[no_mangle]
pub unsafe extern "C" fn chart_fit(map: usize, ys: usize, width: i32, height: i32, left: f32, near: f32, pitch: f32, own: usize, n: usize, x: f32, y: f32, z: f32, c: f32, s: f32, out: usize) {
    let (mut sum, mut weight, mut relief, mut standing) = (0f32, 0f32, 0f32, 0f32);
    for i in 0..n {
        let p = own + 16 * i;
        let (px, py, pz, raised) = (ld::<f32>(p), ld::<f32>(p + 4), ld::<f32>(p + 8), ld::<f32>(p + 12));
        let q = f32x4((x + c * px + s * pz - left) / pitch, (z - s * px + c * pz - near) / pitch, 0.0, 0.0);
        let q = i32x4_trunc_sat_f32x4(f32x4_floor(q));
        let (a, b) = (i32x4_extract_lane::<0>(q), i32x4_extract_lane::<1>(q));
        if a as u32 >= width as u32 || b as u32 >= height as u32 {
            continue;
        }
        let k = (b * width + a) as usize;
        let l = ld::<u8>(map + k);
        if l == 0 {
            continue;
        }
        let w = if raised != 0.0 || l > 7 { 1.0 } else { 0.12 };
        weight += w;
        if w == 1.0 {
            relief += 1.0;
        }
        if raised != 0.0 {
            standing += 1.0;
        }
        let off = if l == 15 {
            if raised > 1.0 { 0.0 } else { 1.0 }
        } else {
            abs32(ld::<f32>(ys + 4 * k) - py - y) / (0.06 + 0.35 * if raised > 0.0 { raised } else { 0.0 })
        };
        sum += w * (1.0 - 2.0 * if off < 1.0 { off } else { 1.0 });
    }
    st::<f32>(out, if weight > 0.0 { sum / weight } else { -1.0 });
    st::<f32>(out + 4, relief);
    st::<f32>(out + 8, standing);
}
