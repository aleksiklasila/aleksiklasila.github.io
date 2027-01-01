// Turns a hole into shapes: the turf, its walls and sides, and what stands on it.
import { PlaneGeometry, SRGBColorSpace, CanvasTexture, BufferGeometry, BufferAttribute, Color, Group, Mesh, MeshLambertMaterial, MeshBasicMaterial, CylinderGeometry, SphereGeometry, CapsuleGeometry, BoxGeometry, TorusGeometry, RingGeometry, InstancedMesh, Matrix4, Quaternion, Vector3, DoubleSide, BackSide } from './lib/three.js'
import { TAU, WALL, clamp, dice, lerp } from './shared.js'
import { adorn } from './decor.js'

export const col = c => new Color(c)
export const THICK = .085

// Triangles in one heap, each with its own colour.
export class Heap {
  constructor() { this.p = []; this.n = []; this.c = [] }
  tri(a, b, c, k, na, nb, nc) {
    if (!na) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; na = nb = nc = n.map(q => q / l) }
    this.p.push(...a, ...b, ...c); this.n.push(...na, ...nb, ...nc)
    for (let i = 0; i < 3; i++) this.c.push(k.r, k.g, k.b)
  }
  quad(a, b, c, d, k) { this.tri(a, b, c, k); this.tri(a, c, d, k) }
  // As it faces up, whatever the order was.
  up(a, b, c, k, na, nb, nc) { ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])) > 0 ? this.tri(a, b, c, k, na, nb, nc) : this.tri(a, c, b, k, na, nc, nb) }
  mesh(mat) {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.c), 3))
    const m = new Mesh(g, mat)
    m.castShadow = m.receiveShadow = true
    return m
  }
}

const steps = (a, b, d, more = []) => {
  const n = Math.max(1, Math.ceil((b - a) / d - 1e-6)), l = Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n)
  for (const v of more) if (v > a + 1e-4 && v < b - 1e-4) l.push(v)
  return l.sort((x, y) => x - y).filter((v, i, all) => !i || v - all[i - 1] > 1e-5)
}
// A place on a piece, and the direction that is up there.
const spot = (p, s, t, lift = 0) => { const [x, z] = p.world(s, t); return [x, p.h(s, t) + lift, z] }
function normal(p, s, t) {
  if (p.level) return [0, 1, 0]
  const e = .004, a = spot(p, s - e, t), b = spot(p, s + e, t), c = spot(p, s, t - e), d = spot(p, s, t + e), u = b.map((v, i) => v - a[i]), v = d.map((q, i) => q - c[i])
  const n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = (Math.hypot(...n) || 1) * (n[1] < 0 ? -1 : 1)
  return n.map(q => q / l)
}

// Any outline cut into triangles, ear by ear.
function ears(pts) {
  const l = pts.map((_, i) => i), out = [], area = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
  for (let guard = 0; l.length > 3 && guard < 4000; guard++) {
    const n = l.length
    let best = -1, wide = -1
    for (let i = 0; i < n; i++) {
      const A = pts[l[(i + n - 1) % n]], B = pts[l[i]], C = pts[l[(i + 1) % n]], v = area(A, B, C)
      if (v <= 1e-9 || l.some(k => { const P = pts[k]; return P !== A && P !== B && P !== C && area(A, B, P) >= 0 && area(B, C, P) >= 0 && area(C, A, P) >= 0 })) continue
      // The fattest one first, so that no slivers are left.
      const q = v / ((A[0] - C[0]) ** 2 + (A[1] - C[1]) ** 2 + .001); if (q > wide) { wide = q; best = i }
    }
    if (best < 0) break
    out.push([pts[l[(best + n - 1) % n]], pts[l[best]], pts[l[(best + 1) % n]]]); l.splice(best, 1)
  }
  if (l.length === 3) out.push(l.map(k => pts[k]))
  return out
}
function turf(heap, p, look) {
  const base = col(p.zones.some(z => z.whole) ? '#bfe6f5' : look.turf), dark = col(look.turf).multiplyScalar(.45), tint = (y, more) => p.under ? dark.clone() : base.clone().multiplyScalar(clamp(.93 + y * .22, .7, 1.25) + clamp(more * 1.5, -.3, .32))
  // What is higher than the lane is lighter and a hollow is darker, or one would not see a
  // gentle slope, as there is little light from the side.
  const more = ([s, t]) => p.h(s, t) - p.profile(s)
  // The fronts of steps are dark and have sharp edges.
  const put = (a, b, c) => heap.up(...[a, b, c].map(([s, t]) => spot(p, s, t)), tint((p.h(...a) + p.h(...b) + p.h(...c)) / 3, (more(a) + more(b) + more(c)) / 3).multiplyScalar(look.planks && Math.floor((a[0] + b[0] + c[0]) / 3 / p.L * Math.ceil(p.L / .1 - 1e-6)) % 2 ? .78 : p.steps && Math.max(p.h(...a), p.h(...b), p.h(...c)) - Math.min(p.h(...a), p.h(...b), p.h(...c)) > .03 ? .5 : 1), ...[a, b, c].map(([s, t]) => p.steps ? [0, 1, 0] : normal(p, s, t)))
  if (p.kind === 'poly') {
    // Smaller and smaller, until it follows the ground.
    const cut = (a, b, c, n) => {
      const e = [[a, b, c], [b, c, a], [c, a, b]].map(([u, v, w]) => [Math.hypot(u[0] - v[0], u[1] - v[1]), u, v, w]).sort((x, y) => y[0] - x[0])[0]
      if (p.level || e[0] < .17 || !n) return put(a, b, c)
      const [, u, v, w] = e, m = [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2]; cut(u, m, w, n - 1); cut(m, v, w, n - 1)
    }
    for (const [a, b, c] of ears(p.pts)) cut(a, b, c, 14)
    return
  }
  if (p.kind === 'disc') {
    const rings = steps(p.voids.find(v => Math.hypot(v.s, v.t) < .01)?.r || 0, p.R, p.level ? p.R : .1), n = 56
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) {
      const at = (r, k) => [Math.cos(k / n * TAU) * r, Math.sin(k / n * TAU) * r]
      put(at(rings[i], j), at(rings[i + 1], j), at(rings[i + 1], j + 1))
      if (rings[i] > 0) put(at(rings[i], j), at(rings[i + 1], j + 1), at(rings[i], j + 1))
    }
    return
  }
  const S = steps(0, p.L, p.level ? p.kind === 'arc' ? .12 : 99 : .1, [...p.voids.flatMap(v => [v.s0, v.s1]), ...(p.steps ? p.keys.map(k => k[0]) : [])]), T = steps(-p.w / 2, p.w / 2, p.notch ? .07 : p.bumps.length || p.bank ? .12 : 99, p.voids.flatMap(v => [v.t0, v.t1]))
  for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < T.length - 1; j++) {
    const s = (S[i] + S[i + 1]) / 2, t = (T[j] + T[j + 1]) / 2
    if (!p.inside(s, t)) continue
    if (p.voids.some(v => v.r && s > v.s0 && s < v.s1 && t > v.t0 && t < v.t1)) continue
    put([S[i], T[j]], [S[i + 1], T[j]], [S[i + 1], T[j + 1]]); put([S[i], T[j]], [S[i + 1], T[j + 1]], [S[i], T[j + 1]])
  }
  // The corners around a round hole.
  for (const v of p.voids) if (v.r) for (let i = 0; i < 32; i++) {
    const at = (k, out) => { const a = k / 32 * TAU, c = Math.cos(a), n = Math.sin(a), l = v.r / (out ? Math.max(Math.abs(c), Math.abs(n)) : 1); return [v.s + c * l, v.t + n * l] }
    put(at(i, 0), at(i, 1), at(i + 1, 1)); put(at(i, 0), at(i + 1, 1), at(i + 1, 0))
  }
}

function edges(heap, p, look, low, hole) {
  const top = col(look.edge), side = col(look.side), inner = col(look.edge).multiplyScalar(.82), dim = col(look.side).multiplyScalar(p.under ? .35 : .75)
  for (const w of p.walls) {
    const straight = p.level && (w.k === 'end' || p.kind === 'line'), l = w.k === 'round' ? steps(w.a, w.b, .09) : steps(w.a, w.b, straight ? 99 : .1)
    // Which way is out, and whether this is a wall inside of a piece.
    const out = w.k === 'round' ? 1 : w.k === 'side' ? Math.sign(w.at) : w.at > p.L / 2 ? 1 : -1, border = w.k === 'round' || w.k === 'cut' || (w.k === 'side' ? Math.abs(Math.abs(w.at) - p.w / 2) < 1e-6 : w.at === 0 || Math.abs(w.at - p.L) < 1e-6)
    const at = (v, d) => w.k === 'cut' ? [w.cs + w.ds * v + w.dt * d, w.ct + w.dt * v - w.ds * d] : w.k === 'round' ? [w.cs + Math.cos(v) * (w.at + d), w.ct + Math.sin(v) * (w.at + d)] : w.k === 'side' ? [v, w.at + d * out] : [w.at + d * out, v]
    // An end and a side meet at a corner, each cut at a slant.
    const met = v => p.walls.some(e => e.k === 'end' && e.up > 0 && Math.abs(e.at - v) < 1e-6 && Math.abs((w.at > 0 ? e.b : e.a) - w.at) < 1e-6)
    const bent = v => w.up > 0 && border && (w.k === 'end' ? Math.abs(Math.abs(v) - p.w / 2) < 1e-6 : w.k === 'side' && (v === 0 || Math.abs(v - p.L) < 1e-6) && met(v))
    const wide = v => w.k === 'cut' ? v < 1e-6 ? -THICK * w.ka : v > w.l - 1e-6 ? v + THICK * w.kb : v : bent(v) ? w.k === 'end' ? v + Math.sign(v) * THICK : v ? v + THICK : -THICK : v
    for (let i = 0; i < l.length - 1; i++) {
      const u = l[i], v = l[i + 1], q = (x, d, y, clip = false) => { const [s, t] = at(d === THICK ? wide(x) : x, d), [px, pz] = p.world(s, t), [cs, ct] = at(x, 0); return [px, clip ? y : p.h(cs, ct) + y, pz] }
      const foot = p.thin || look.slab ? null : low, base = (x, d) => foot === null ? q(x, d, -.1) : q(x, d, foot, true)
      // Where another piece goes on there is no edge to see.
      if (w.up < 0 && border) { const a = q((u + v) / 2, .03, 0), f = {}; if (hole.floor(a[0], a[2], a[1] + .02, f, 0) && f.p !== p && f.y > a[1] - .02) continue }
      // The hill over a tunnel has these already. Others lie a hair back, behind
      // the wall of a piece that begins right there.
      if (w.up < 0 && p.under) continue
      if (w.up < 0) { const d = w.down < 1 && !p.thin ? -w.down : null; const e = border ? -.004 : 0, back = border && w.k !== 'round' ? -.006 : 0; heap.quad(q(u, back, e), q(v, back, e), d !== null ? q(v, back, d) : base(v, back), d !== null ? q(u, back, d) : base(u, back), dim); continue }
      if (!border) { for (const d of [0, .05]) heap.quad(q(u, d, w.up), q(v, d, w.up), q(v, d, -w.down), q(u, d, -w.down), inner); heap.quad(q(u, 0, w.up), q(v, 0, w.up), q(v, .05, w.up), q(u, .05, w.up), top); continue }
      // In a tunnel a hair further in, as the hill has walls in the same place.
      const in_ = p.under ? -.005 : 0; heap.quad(q(u, in_, w.up), q(v, in_, w.up), q(v, in_, -.02), q(u, in_, -.02), p.under ? dim : inner)
      if (p.under) continue
      heap.up(q(u, 0, w.up), q(v, 0, w.up), q(v, THICK, w.up), top); heap.up(q(u, 0, w.up), q(v, THICK, w.up), q(u, THICK, w.up), top)
      heap.quad(q(u, THICK, w.up), q(v, THICK, w.up), base(v, THICK), base(u, THICK), side)
      // The ends of a wall, where one can see them.
      for (const [x, e] of [[u + .004, i === 0], [v - .004, i === l.length - 2]]) if (e && !(w.k === 'cut' && (x < .01 || x > w.l - .01)) && !(w.k === 'side' && bent(x < (u + v) / 2 ? u : v))) heap.quad(q(x, 0, w.up), q(x, THICK, w.up), base(x, THICK), base(x, 0), side)
    }
  }
}

const TYPES = { sand: '#e6cf94', rough: '#2f6d31', ice: '#bfe6f7', boost: '#e8842b', spring: '#d94f8a', belt: '#3c4046', slick: '#cfeaf6', well: '#1a1030' }
function zones(heap, p, look) {
  for (const [i, z] of p.zones.entries()) {
    // Each a little higher than the last, as they may lie over each other.
    const up = .004 + i * .0012
    // Wind has no ground of its own, and a turntable moves, see table().
    if (z.type === 'wind' || z.type === 'table' || z.whole) continue
    const c = col(z.pulse ? '#2a2226' : z.water ? look.stream || '#4fa9d6' : z.type === 'well' && z.v < 0 ? '#f2e6ff' : z.type === 'sand' ? look.sand || TYPES.sand : z.type === 'rough' && look.rough ? look.rough : TYPES[z.type]), n = z.box ? 10 : 28, put = (l, k, lift) => heap.up(...l.map(([s, t]) => spot(p, s, t, lift)), k, ...l.map(([s, t]) => normal(p, s, t)))
    if (z.box) { const m = 6; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const s0 = z.s - z.rs + 2 * z.rs * i / n, s1 = s0 + 2 * z.rs / n, t0 = z.t - z.rt + 2 * z.rt * j / m, t1 = t0 + 2 * z.rt / m; put([[s0, t0], [s1, t0], [s1, t1]], c, up); put([[s0, t0], [s1, t1], [s0, t1]], c, up) } }
    else for (let r = 0; r < 5; r++) for (let i = 0; i < n; i++) {
      const at = (q, k) => { const a = k / n * TAU, l = q / 5; let s = z.s + Math.cos(a) * z.rs * l, t = z.t + Math.sin(a) * z.rt * l; if (p.kind !== 'disc') { s = clamp(s, 0, p.L); t = clamp(t, -p.w / 2, p.w / 2) } else { const d = Math.hypot(s, t); if (d > p.R) { s *= p.R / d; t *= p.R / d } } return [s, t] }
      const k = z.type === 'well' ? c.clone().lerp(col(z.v < 0 ? '#ff9ae0' : '#a46bff'), r / 5 * .75) : c.clone().multiplyScalar(r === 4 ? .9 : 1)
      put([at(r, i), at(r + 1, i), at(r + 1, i + 1)], k, up); if (r) put([at(r, i), at(r + 1, i + 1), at(r, i + 1)], k, up)
    }
    // Rings on what throws it up.
    if (z.type === 'spring' && !z.pulse) { const y = col('#ffe3ef'); for (const q of [.35, .75]) for (let i = 0; i < 24; i++) { const at = (r, k) => [z.s + Math.cos(k / 24 * TAU) * z.rs * r, z.t + Math.sin(k / 24 * TAU) * z.rt * r]; put([at(q, i), at(q + .16, i), at(q + .16, i + 1)], y, up + .003); put([at(q, i), at(q + .16, i + 1), at(q, i + 1)], y, up + .003) } }
    // Arrows on what pushes the ball.
    if (z.type === 'boost') for (let n = 0; n < 3; n++) { const s = z.s - z.rs * .75 + n * z.rs * .5, w = z.rt * .75, l = .13, h = .08, y = col('#ffe6a8'); for (const q of [-1, 1]) { put([[s, z.t + q * w], [s + h, z.t + q * w], [s + l + h, z.t]], y, up + .003); put([[s, z.t + q * w], [s + l + h, z.t], [s + l, z.t]], y, up + .003) } }
  }
}

// ---- things

export const UP = new Vector3(0, 1, 0)
// A rounded stick from one place to another.
export function lay(m, a, b) {
  const v = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = v.length()
  m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
  if (l > 1e-6) m.quaternion.setFromUnitVectors(UP, v.multiplyScalar(1 / l))
  return l
}
export const solid = (g, mat, x, y, z) => { const m = new Mesh(g, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m }

// mat(o): a material that knows how to make way for the ball. flat: turf.
export function course(hole, mat, look) {
  const group = new Group(), green = new Heap(), rest = new Heap(), marks = new Heap()
  // What a drawbridge is made of moves, see bridge().
  for (const p of hole.patches) { if (p.timed || p.move) continue; turf(green, p, look); edges(rest, p, look, hole.low - .1, hole); zones(marks, p, look) }
  const top = col(look.block), side = col(look.block).multiplyScalar(.72)
  for (const b of hole.boxes) {
    if (b.look === 'none') continue
    if (b.look === 'yard') { yard(rest, b, look); continue }
    const y = b.y + b.h, c = b.c
    rest.up([c[0][0], y, c[0][1]], [c[1][0], y, c[1][1]], [c[2][0], y, c[2][1]], top); rest.up([c[0][0], y, c[0][1]], [c[2][0], y, c[2][1]], [c[3][0], y, c[3][1]], top)
    for (let i = 0; i < 4; i++) { const a = c[i], d = c[(i + 1) % 4]; rest.quad([a[0], y, a[1]], [d[0], y, d[1]], [d[0], b.y - .02, d[1]], [a[0], b.y - .02, a[1]], side) }
  }
  for (const g of hole.segs) if (g.bar) {
    const l = Math.hypot(g.bx - g.ax, g.bz - g.az), nx = -(g.bz - g.az) / l * .035, nz = (g.bx - g.ax) / l * .035, y = g.y1, f = g.y1 - WALL - .05, q = (e, d) => e ? [g.bx + nx * d, g.bz + nz * d] : [g.ax + nx * d, g.az + nz * d], at = (e, d, h) => { const [x, z] = q(e, d); return [x, h, z] }
    rest.up(at(0, -1, y), at(1, -1, y), at(1, 1, y), col(look.edge)); rest.up(at(0, -1, y), at(1, 1, y), at(0, 1, y), col(look.edge))
    for (const d of [-1, 1]) rest.quad(at(0, d, y), at(1, d, y), at(1, d, f), at(0, d, f), top)
    for (const e of [0, 1]) rest.quad(at(e, -1, y), at(e, 1, y), at(e, 1, f), at(e, -1, f), top)
  }
  for (const d of hole.deco) if (d.kind === 'mouth') {
    // A darker arch around the way into the hill.
    const { p, s, t, w, q } = d, k = col(look.edge)
    for (const e of [-1, 1]) { const a = spot(p, s + q * .012, t + e * w / 2), b = spot(p, s + q * .012, t + e * (w / 2 + .06)); a[1] = b[1] = p.h(s, t) + .1; rest.quad(a, b, [b[0], .0, b[2]], [a[0], .0, a[2]], k) }
  }
  for (const k of hole.tracks) {
    // A band below the ball, with a lip on both sides.
    const c = col(k.loop ? '#f2a33a' : '#d8dde2'), lip = col(k.loop ? '#fff3d6' : look.block), w = k.w, put = (i, side, h) => { const p = k.pts[i], q = k.pts[Math.min(i + 1, k.pts.length - 1)], o = k.pts[Math.max(0, i - 1)], d = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], u = k.ups[i], x = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], l = Math.hypot(...x) || 1; return p.map((v, j) => v + u[j] * (h - .045) + x[j] / l * side * w) }
    for (let i = 0; i < k.pts.length - 1; i++) {
      rest.quad(put(i, -1, 0), put(i, 1, 0), put(i + 1, 1, 0), put(i + 1, -1, 0), c)
      for (const s of [-1, 1]) { rest.quad(put(i, s, -.012), put(i, s, .06), put(i + 1, s, .06), put(i + 1, s, -.012), lip); rest.quad(put(i, s, .06), put(i, s * 1.16, .06), put(i + 1, s * 1.16, .06), put(i + 1, s, .06), lip) }
    }
    if (k.rail) for (const f of [.14, .38, .62, .86]) { const p = k.pts[Math.round(f * (k.pts.length - 1))], h = p[1] - .06 - hole.low; group.add(solid(new CylinderGeometry(.022, .03, h, 8), mat({ color: look.block }), p[0], hole.low + h / 2, p[2])) }
  }
  group.add(green.mesh(mat({ turf: true, floor: look.floor })), rest.mesh(mat({ side: DoubleSide, wall: look.wall })))
  // What moves is a shape of its own around its middle, see float().
  group.rafts = hole.patches.filter(p => p.move).map(p => {
    const g = new Group(), inner = new Group(), a = new Heap(), b = new Heap(), c = new Heap(), [x, z] = p.kind === 'disc' ? [p.x, p.z] : p.world(p.L / 2, 0), y = p.h(p.kind === 'disc' ? 0 : p.L / 2, 0), planks = hole.deco.some(d => d.kind === 'ropes' && hole.patches[d.p] === p), mine = { ...look, turf: planks ? '#a87843' : look.raft || look.turf, planks }
    turf(a, p, mine); edges(b, p, mine, 0, hole); zones(c, p, mine); inner.add(a.mesh(mat({ turf: true, sand: planks, floor: look.floor, under: true, side: DoubleSide })), b.mesh(mat({ side: DoubleSide })))
    if (c.p.length) { const m = c.mesh(mat({ turf: true, sand: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.castShadow = false; inner.add(m) }
    inner.position.set(-x, -y, -z); g.position.set(x, y, z); g.add(inner); g.patch = p; g.home = [x, y, z]; g.inner = inner; group.add(g); return g
  })
  // Pistons come out of holes.
  const f = {}, dark_ = col('#33312e')
  for (const m of hole.movers) if (m.kind === 'pop') for (let i = 0; i < 28; i++) { const at = (r, j) => { const g = j / 28 * TAU, x = m.x + Math.cos(g) * r, z = m.z + Math.sin(g) * r; return [x, (hole.floor(x, z, m.y + .15, f) ? f.y : m.y) + .005, z] }, R = m.r + .045; marks.up(at(0, 0), at(R, i), at(R, i + 1), dark_) }
  if (marks.p.length) { const m = marks.mesh(mat({ turf: true, sand: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.castShadow = false; group.add(m) }

  // The cup, and the ends of pipes.
  const dark = new MeshBasicMaterial({ color: '#15110f', side: BackSide }), white = new MeshLambertMaterial({ color: '#f4f4f0', side: BackSide })
  for (const c of [hole.cup, ...hole.pipes]) {
    const cup = c === hole.cup, a = new Mesh(new CylinderGeometry(c.r, c.r, .24, 28, 1, true), cup ? white : dark), b = new Mesh(new CylinderGeometry(c.r * .985, c.r * .985, .01, 28), new MeshBasicMaterial({ color: cup ? '#2b2a28' : '#000' }))
    a.position.set(c.x, c.y - .122, c.z); b.position.set(c.x, c.y - .24, c.z)
    group.add(a, b)
    if (!cup) { const r = new Heap(), k = col(c.color), n = 28; for (let i = 0; i < n; i++) { const at = (q, j) => { const g = j / n * TAU, x = c.x + Math.cos(g) * q, z = c.z + Math.sin(g) * q, f = {}; return [x, (hole.floor(x, z, c.y + .05, f) ? f.y : c.y) + .006, z] }; r.up(at(c.r, i), at(c.r + .08, i), at(c.r + .08, i + 1), k); r.up(at(c.r, i), at(c.r + .08, i + 1), at(c.r, i + 1), k) } group.add(r.mesh(mat({}))) }
  }
  for (const p of hole.posts) {
    const h = p.y1 - p.y0, m = mat({ color: p.kick ? '#e33e3a' : look.edge })
    const g = new Group()
    g.position.set(p.x, p.y0, p.z); g.add(solid(new CylinderGeometry(p.r, p.r, h, 20), m, 0, h / 2, 0))
    if (p.kick) { g.add(solid(new CylinderGeometry(p.r * 1.12, p.r * 1.12, .045, 20), mat({ color: '#fff' }), 0, h - .07, 0), solid(new CylinderGeometry(p.r * .6, p.r, .04, 20), mat({ color: '#fff' }), 0, h + .02, 0)); (group.kicks ||= []).push(g) }
    else g.add(solid(new SphereGeometry(p.r, 16, 8), m, 0, h, 0))
    group.add(g)
  }
  for (const d of hole.deco) {
    const g = new Group()
    g.position.set(d.x || 0, d.y || 0, d.z || 0); g.rotation.y = -(d.a || 0)
    if (d.kind === 'mill') {
      const body = mat({ color: hole.place === 'volcano' ? '#6a5a5c' : '#f3ead9' }), roof = mat({ color: look.block }), l = (d.w - d.o) / 2
      for (const q of [-1, 1]) g.add(solid(new BoxGeometry(.5, .46, l), body, 0, .23, q * (d.o + l) / 2))
      const w = Math.min(d.w, .95)
      g.add(solid(new BoxGeometry(.52, .08, d.w), roof, 0, .48, 0), solid(new CylinderGeometry(.24, w * .5, .62, 8), body, 0, .82, 0), solid(new CylinderGeometry(0, .33, .3, 8), roof, 0, 1.27, 0))
      const hub = solid(new CylinderGeometry(.06, .06, .3, 12), roof, -.27, .84, 0); hub.rotation.z = Math.PI / 2; g.add(hub)
    }
    if (d.kind === 'pillar') g.add(solid(new CylinderGeometry(.035, .05, d.h + .3, 8), mat({ color: look.side }), 0, d.h / 2 - .15, 0))
    if (d.kind === 'fan') {
      const metal = mat({ color: '#dfe5ea' }), blades = new Group(), h = d.y - hole.low + .05
      g.add(solid(new CylinderGeometry(.03, .05, h, 10), mat({ color: look.block }), 0, -h / 2 + .05, 0), solid(new CylinderGeometry(.06, .06, .14, 12), metal, 0, .2, 0))
      const ring = solid(new TorusGeometry(.2, .016, 8, 28), metal, .07, .2, 0); ring.rotation.y = Math.PI / 2; g.add(ring)
      blades.position.set(.07, .2, 0); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, b = solid(new BoxGeometry(.012, .16, .07), mat({ color: '#4fb2ff' }), 0, Math.cos(a) * .09, Math.sin(a) * .09); b.rotation.set(a, .5, 0); blades.add(b) }
      g.add(blades); (group.fans ||= []).push(blades)
    }
    if (d.kind === 'pipe') { const m = solid(new CylinderGeometry(d.r, d.r, .3, 20, 1, true), mat({ color: d.color, side: DoubleSide }), -.12, d.r * .8, 0); m.rotation.z = Math.PI / 2; g.add(m); const b = solid(new CylinderGeometry(d.r * .98, d.r * .98, .01, 20), new MeshBasicMaterial({ color: '#0c0a09' }), -.2, d.r * .8, 0); b.rotation.z = Math.PI / 2; g.add(b) }
    if (d.kind === 'mill' || d.kind === 'pillar' || d.kind === 'fan' || d.kind === 'pipe') group.add(g)
  }
  adorn(hole, look, mat, group)
  return group
}

// Each colour means one thing: yellow and black moves, red and white kicks,
// orange makes faster, pink throws up. What stands still is like the place.
const MOVES = '#ffc21f'
// What moves. Gives its shapes for parts() to be laid on.
export function mover(m, look, mat) {
  const g = new Group(), red = mat({ color: MOVES }), pale = mat({ color: '#fbf3e2' }), dark = mat({ color: '#33312e' }), l = m.kind === 'swing' ? 0 : m.kind === 'pop' ? .4 : m.len, rods = []
  if (m.train !== undefined) { g.beast = train(m, mat); g.add(g.beast); g.rods = []; return g }
  if (m.kind === 'walk') { g.beast = beast(m, look, mat); g.add(g.beast); g.rods = []; return g }
  // A knight on his horse, who looks where he rides. The lance goes over the ball.
  if (m.knight) {
    const o = new Group(), coat = mat({ color: m.knight > 0 ? '#c8323a' : '#2f63c0' }), horse = mat({ color: m.knight > 0 ? '#efe9df' : '#4a3628' }), steel = mat({ color: '#c3cad4' }), wood = mat({ color: '#b98a52' }), ball = (r, x, y, z, k, a = 1, h = 1, w = 1) => { const t = solid(new SphereGeometry(r, 16, 12), k, x, y, z); t.scale.set(a, h, w); o.add(t) }, rod = (r, l, x, y, z, k, rz = 0) => { const t = solid(new CylinderGeometry(r, r, l, 10), k, x, y, z); t.rotation.z = rz; o.add(t) }
    ball(.1, 0, .13, 0, coat, 1.65, .85, 1); for (const x of [-.1, .1]) for (const z of [-.055, .055]) rod(.022, .17, x, -.01, z, horse); rod(.045, .17, .17, .22, 0, horse, -.7); ball(.055, .25, .29, 0, horse, 1.5, .8, .8); rod(.016, .16, -.19, .1, 0, horse, -.5)
    rod(.055, .15, 0, .28, 0, steel); ball(.058, 0, .4, 0, steel); ball(.03, -.02, .47, 0, coat, 1, 1.6, .7); rod(.012, .62, .22, .29, .085, wood, Math.PI / 2 + .06); const t = solid(new BoxGeometry(.02, .12, .09), coat, .05, .28, -.08); o.add(t)
    g.beast = o; g.add(o); g.rods = []; return g
  }
  if (m.keeper) { g.beast = beast({ ...m, r: .13 }, look, mat); g.beast.faces = -m.a; g.add(g.beast); g.rods = []; return g }
  if (m.kind === 'slide') { g.beast = m.f > Math.PI ? car(m, mat) : log(m, mat); g.add(g.beast); g.rods = []; return g }
  if (m.kind === 'lift') {
    // A foot of the yeti, with its leg.
    if (m.foot) {
      const o = new Group(), fur = mat({ color: '#eef4fa' }), sole = mat({ color: '#8fb7d6' }), f = solid(new SphereGeometry(1, 18, 12), fur, -.06, .02, 0); f.scale.set(.2, .1, m.len + .06); o.add(f, solid(new CylinderGeometry(.1, .11, .5, 14), fur, .04, .3, 0))
      for (let i = -1; i < 2; i++) o.add(solid(new SphereGeometry(.035, 10, 8), sole, -.24, .0, i * m.len * .55)); o.rotation.x = -Math.PI / 2; const t = new Group(); t.add(o); g.add(t); g.rods = [t]; return g
    }
    // The neck of the dragon, with its head at the other end.
    if (m.neck) {
      const bar = new Group(), skin = mat({ color: '#7c2f6b' }), put = (r, x, y, z, k, a = 1, h = 1, w = 1) => { const o = solid(new SphereGeometry(r, 14, 10), k, x, y, z); o.scale.set(a, h, w); bar.add(o) }, n = 6, e = -m.neck
      for (let i = 0; i <= n; i++) put(.085, 0, -e * m.len * (1 - i / n * 1.7), 0, skin); const y = e * (m.len * .8 + .04)
      put(.125, 0, y, 0, skin, 1, 1.15, 1); put(.09, .11, y, 0, skin, 1.3, .9, .8); for (const z of [-1, 1]) { put(.03, .07, y + z * .07, .09, mat({ color: '#ffe45e' })); put(.014, .095, y + z * .072, .098, dark); put(.016, .22, y + z * .035, .03, dark); const h = solid(new CylinderGeometry(.004, .024, .13, 7), mat({ color: '#ffb03a' }), -.09, y + z * .06, .12); h.rotation.x = Math.PI / 2; bar.add(h) }
      g.add(bar); g.rods = [bar]; return g
    }
    // Teeth, where it is the mouth of something.
    if (m.jaw) { const bar = new Group(); for (let i = 0, n = Math.round(m.len * 2 / .07); i < n; i++) { const t = solid(new CylinderGeometry(.001, .034, .1, 7), pale, 0, (i + .5 - n / 2) * m.len * 2 / n, 0); t.rotation.z = Math.PI / 2; bar.add(t) } bar.add(solid(new CylinderGeometry(.02, .02, m.len * 2, 8), mat({ color: '#d9707c' }), 0, 0, 0)); g.add(bar); g.rods = [bar]; return g }
    // A barrier in two posts.
    const L = m.len * 2, bar = new Group(); bar.add(solid(new CylinderGeometry(m.r, m.r, L, 12), red, 0, 0, 0)); for (let i = 0; i < 5; i++) bar.add(solid(new CylinderGeometry(m.r * 1.04, m.r * 1.04, L * .09, 12), dark, 0, (i - 2) * L * .2, 0))
    for (const q of [-1, 1]) g.add(solid(new BoxGeometry(.07, .66, .07), dark, m.x - Math.sin(m.a) * q * (m.len + .07), m.y + .25, m.z + Math.cos(m.a) * q * (m.len + .07)))
    g.add(bar); g.rods = [bar]; return g
  }
  if (m.kind === 'ram') {
    const rod = new Group(), box = solid(new BoxGeometry(.12, .24, .26), dark, m.x - Math.cos(m.a) * .05, m.y + .02, m.z - Math.sin(m.a) * .05); box.rotation.y = -m.a
    rod.add(solid(new CapsuleGeometry(m.r, m.len, 6, 14), red, 0, 0, 0), solid(new CylinderGeometry(m.r * 1.04, m.r * 1.04, .05, 14), dark, 0, m.len * .38, 0)); g.add(rod, box); g.rods = [rod]; return g
  }
  const n = m.arms || 1
  for (let i = 0; i < n; i++) {
    const r = solid(m.kind === 'swing' ? new SphereGeometry(m.r, 22, 14) : new CapsuleGeometry(m.r, l, 6, 14), m.kind === 'mill' ? mat({ color: look.block }) : red, 0, 0, 0)
    if (m.kind === 'mill') { const s = solid(new BoxGeometry(.012, l * .72, .17), pale, 0, l * .1, .1); r.add(s) }
    if (m.kind === 'spin') r.add(solid(new CylinderGeometry(m.r * 1.05, m.r * 1.05, .05, 14), dark, 0, l * .42, 0))
    if (m.mole) { const fur = mat({ color: '#5b4436' }), y = l / 2, dot = (q, x, h, z, c) => r.add(solid(new SphereGeometry(q, 10, 8), c, x, y + h, z)); r.material = fur; dot(.028, -m.r, .02, 0, mat({ color: '#f29aa5' })); for (const e of [-1, 1]) { dot(.014, -m.r * .82, .055, e * .035, dark); dot(.03, -m.r * .6, -.06, e * .075, mat({ color: '#f2b8a8' })) } }
    else if (m.kind === 'pop') r.add(solid(new CylinderGeometry(m.r * 1.03, m.r * 1.03, .04, 14), dark, 0, l * .42, 0))
    rods.push(r); g.add(r)
  }
  if (m.kind === 'spin') g.add(solid(new CylinderGeometry(.07, .085, .17, 16), pale, m.x, m.y, m.z))
  if (m.kind === 'swing') {
    const w = m.len * Math.sin(m.far) + .32, a = new Group(), wood = mat({ color: look.block })
    a.position.set(m.x, m.y, m.z); a.rotation.y = -m.a
    a.add(solid(new BoxGeometry(.07, .07, w * 2), wood, 0, .02, 0))
    for (const q of [-1, 1]) a.add(solid(new BoxGeometry(.07, m.y + .4, .07), wood, 0, -(m.y + .4) / 2, q * w))
    g.add(a)
    g.rope = solid(new CylinderGeometry(.012, .012, m.len, 6), pale, 0, 0, 0); g.add(g.rope)
  }
  g.rods = rods
  return g
}

// A log that slides there and back again.
function log(m, mat) {
  const g = new Group(), l = m.len * 2 + m.r, bark = mat({ color: '#7a4f2c' }), cut = mat({ color: '#e3bd84' }), put = (r, h, x, k) => { const c = solid(new CylinderGeometry(r, r, h, 16), k, x, 0, 0); c.rotation.z = Math.PI / 2; g.add(c) }
  put(m.r, l, 0, bark); for (const q of [-1, 1]) { put(m.r * .84, .008, q * l / 2, cut); put(m.r * 1.03, .02, q * l * .27, mat({ color: '#5c3a20' })) }
  g.drives = true
  return g
}
// An engine, and cars with something in them.
function train(m, mat) {
  const g = new Group(), c = k => mat({ color: k }), put = (a, h, w, k, x, y, z = 0) => g.add(solid(new BoxGeometry(a, h, w), c(k), x, y, z)), tube = (r, l, k, x, y, lies) => { const t = solid(new CylinderGeometry(r, r, l, 14), c(k), x, y, 0); if (lies) t.rotation.z = Math.PI / 2; g.add(t) }
  put(.25, .035, .15, '#2a2d33', 0, -.045); for (const x of [-.07, .07]) for (const z of [-.075, .075]) { const t = solid(new CylinderGeometry(.033, .033, .02, 12), c('#15171a'), x, -.06, z); t.rotation.x = Math.PI / 2; g.add(t) }
  if (!m.train) { tube(.06, .17, '#c8322b', .035, .035, true); tube(.022, .09, '#15171a', .08, .12); tube(.034, .02, '#e8b83a', .08, .165); put(.08, .15, .14, '#c8322b', -.08, .05); put(.11, .018, .17, '#15171a', -.08, .135) }
  else { const k = ['#2f7d4f', '#d99a2b', '#3a6ea8'][m.train % 3]; put(.21, .09, .14, k, 0, .015); for (let i = 0; i < 5; i++) { const o = solid(new SphereGeometry(.036, 6, 5), c(m.train % 2 ? '#2b2a2c' : '#e6c04a'), -.07 + i * .035, .07, (i % 2 - .5) * .05); g.add(o) } }
  g.runs = true; return g
}
// A small car, as long as what one can hit. It drives there and back again.
function car(m, mat) {
  const g = new Group(), L = (m.len + m.r) * 2, w = m.r * 1.9, paint = mat({ color: MOVES }), dark = mat({ color: '#2a2d33' }), glass = mat({ color: '#a9d6ea' }), put = (x, y, z, a, b, c, k) => g.add(solid(new BoxGeometry(a, b, c), k, x, y, z))
  put(0, -.015, 0, L, .07, w, paint); put(-L * .04, .05, 0, L * .52, .065, w * .86, glass); put(-L * .04, .088, 0, L * .46, .014, w * .88, paint)
  for (const x of [-1, 1]) { put(x * L * .5, -.03, 0, .014, .03, w * .9, dark); for (const z of [-1, 1]) { const r = solid(new CylinderGeometry(.036, .036, .03, 14), dark, x * L * .3, -.044, z * w * .47); r.rotation.x = Math.PI / 2; g.add(r) } }
  g.drives = true
  return g
}
// Who walks about: another one in each place. It looks ahead, along x.
function beast(m, look, mat) {
  const g = new Group(), r = m.r, ball = (k, x, y, z, c, sx = 1, sy = 1, sz = 1) => { const b = solid(new SphereGeometry(r * k, 16, 12), mat({ color: c }), r * x, r * y, r * z); b.scale.set(sx, sy, sz); g.add(b); return b }, eyes = (x, y, z) => { for (const q of [-1, 1]) ball(.13, x, y, z * q, '#1c1d20') }
  if (look.beast === 'duck') { ball(1, 0, 0, 0, '#ffd23f', 1.05, .8, .85); ball(.58, .6, .95, 0, '#ffd23f'); ball(.28, 1.2, .85, 0, '#f08a24', 1.3, .5, 1); eyes(.98, 1.15, .3); ball(.4, -.95, .35, 0, '#ffd23f', 1, .7, .7) }
  else if (look.beast === 'penguin') { ball(.95, 0, .15, 0, '#2b3442', .85, 1.25, .9); ball(.8, .22, .1, 0, '#fff', .8, 1.2, .8); ball(.58, .05, 1.3, 0, '#2b3442'); ball(.2, .65, 1.25, 0, '#f0982a', 1.6, .6, 1); eyes(.5, 1.45, .28); for (const q of [-1, 1]) ball(.3, .25, -.95, .4 * q, '#f0982a', 1.4, .4, 1) }
  else if (look.beast === 'weed') { g.rolls = true; for (let i = 0; i < 7; i++) { const t = solid(new TorusGeometry(r * .9, r * .085, 5, 16), mat({ color: i % 2 ? '#b98d4a' : '#8f6a35' }), 0, 0, 0); t.rotation.set(i * .9, i * 1.7, 0); g.add(t) } }
  else if (look.beast === 'crab') { ball(.95, 0, -.1, 0, '#e2543a', .8, .6, 1.05); eyes(.55, .75, .35); for (const q of [-1, 1]) { ball(.42, .7, .05, 1.0 * q, '#f0694a', 1.1, .7, .8); for (const u of [-.5, 0, .5]) ball(.16, u, -.6, .95 * q, '#b83a26', 1, 1.6, 1) } }
  else if (look.beast === 'knight') { ball(.9, 0, -.1, 0, '#9aa3ae', .9, 1.1, .95); ball(.6, 0, 1.05, 0, '#c3cad2'); ball(.22, .42, 1.05, 0, '#20242a', .9, .5, 1.9); ball(.3, -.1, 1.75, 0, '#d23a3a', .7, 1.3, .5); ball(.55, .35, .1, -.85, '#8f2f38', .4, 1.1, .9) }
  else if (look.beast === 'robot') { ball(1, 0, -.15, 0, '#d8dcea', 1, .85, 1); ball(.72, 0, .75, 0, '#8a7be0', 1, .8, 1); ball(.4, .5, .8, 0, '#38e0d0', .6, .6, 1.3); ball(.12, 0, 1.6, 0, '#ff5ca8'); const p = solid(new CylinderGeometry(r * .05, r * .05, r * .5, 6), mat({ color: '#d8dcea' }), 0, r * 1.35, 0); g.add(p) }
  else { g.rolls = true; g.add(solid(new SphereGeometry(r, 7, 5), mat({ color: '#3a2c2e', flat: true }), 0, 0, 0)); for (let i = 0; i < 6; i++) { const a = i * 2.4, y = (i / 5 * 2 - 1) * .7, k = Math.sqrt(1 - y * y), s = new Mesh(new SphereGeometry(r * .3, 6, 5), new MeshBasicMaterial({ color: '#ff7a2a' })); s.position.set(Math.cos(a) * k * r * .8, y * r * .8, Math.sin(a) * k * r * .8); g.add(s) } }
  return g
}
// A sign beside the tee, as on a real course. Says which hole it is, and its par.
export function sign(hole, look, mat) {
  const { x, z, a } = hole.tee, w = hole.patches[0].w / 2 + .34, f = {}
  // On the side where there is room for it, and sooner away from where the way turns, as one aims there.
  const side = (u, v) => Math.cos(a) * (v - z) - Math.sin(a) * (u - x), next = hole.patches.slice(1, 3).map(p => side(...(p.kind === 'line' || p.kind === 'arc' ? p.world(p.L, 0) : p.pts ? p.world(...[0, 1].map(i => p.pts.reduce((v, q) => v + q[i], 0) / p.pts.length)) : [p.x, p.z]))).find(t => Math.abs(t) > .35) ?? side(hole.cup.x, hole.cup.z), o = next > 0 ? -1 : 1
  const at = [[o, .95], [-o, .95], [o, .3], [-o, .3]].map(([q, s]) => [x + Math.cos(a) * s - Math.sin(a) * w * q, z + Math.sin(a) * s + Math.cos(a) * w * q, q]).find(([u, v]) => !hole.patches.some(p => { const l = p.local(u, v, {}); return p.inside(l.s, l.t, -.2) }))
  if (!at) return null
  const c = document.createElement('canvas'), k = c.getContext('2d'), g = new Group(), y = hole.tee.y, h = look.void ? .5 : y - hole.low + .3
  c.width = 256; c.height = 208
  k.fillStyle = '#f6ecd4'; k.fillRect(0, 0, 256, 208); k.fillStyle = '#4a3524'; k.textAlign = 'center'
  const font = n => `800 ${n}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`
  if (hole.no) { k.font = font(112); k.fillText(hole.no, 128, 112); k.font = font(50); k.fillText(`Par ${hole.par}`, 128, 178) } else { k.font = font(76); k.fillText(`Par ${hole.par}`, 128, 130) }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4
  const wood = mat({ color: '#7a5233' }), face = new Mesh(new PlaneGeometry(.4, .325), new MeshLambertMaterial({ map: t, emissive: '#fff', emissiveMap: t, emissiveIntensity: .45 }))
  face.position.z = .022; g.add(solid(new BoxGeometry(.46, .385, .035), wood, 0, 0, 0), face, solid(new CylinderGeometry(.025, .03, h, 8), wood, 0, -h / 2, -.03))
  g.position.set(at[0], y + .3, at[1]); g.rotation.y = -a - Math.PI / 2 - at[2] * -.3
  return g
}
// A yard with a low wall around it: grass, and a clipped bush in each corner.
function yard(heap, { c, y, h }, look) {
  const at = (u, v, up) => { const m = (1 - u) / 2, n = (1 - v) / 2, [p, q, r, s] = c; return [(p[0] * m + q[0] * (1 - m)) * n + (s[0] * m + r[0] * (1 - m)) * (1 - n), y + up, (p[1] * m + q[1] * (1 - m)) * n + (s[1] * m + r[1] * (1 - m)) * (1 - n)] }
  const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]], stone = col(look.edge), side = col(look.edge).multiplyScalar(.8), grass = col('#5f9a4a'), low = h - .05, k = .86
  ring.forEach(([u, v], i) => {
    const [e, f] = ring[(i + 1) % 4]
    heap.up(at(u, v, h), at(e, f, h), at(e * k, f * k, h), stone); heap.up(at(u, v, h), at(e * k, f * k, h), at(u * k, v * k, h), stone)
    heap.quad(at(u, v, h), at(e, f, h), at(e, f, -.02), at(u, v, -.02), side); heap.quad(at(e * k, f * k, h), at(u * k, v * k, h), at(u * k, v * k, low), at(e * k, f * k, low), side)
    for (let j = 0; j < 7; j++) { const g = (j + .5) / 7 * TAU, l = (j + 1.5) / 7 * TAU, x = u * .55, z = v * .55, r = .2; heap.up(at(x + Math.cos(g) * r, z + Math.sin(g) * r, low), at(x + Math.cos(l) * r, z + Math.sin(l) * r, low), at(x, z, low + .26), col(j % 2 ? '#2f6b3c' : '#3a7a45')) }
  })
  heap.up(at(-k, -k, low), at(k, -k, low), at(k, k, low), grass); heap.up(at(-k, -k, low), at(k, k, low), at(-k, k, low), grass)
}
// A turntable: turf like the rest, in two shades, so that one sees it turn.
export function table(z, look, mat) {
  const h = new Heap(), n = 48, at = (r, i) => [Math.cos(i / n * TAU) * r, 0, Math.sin(i / n * TAU) * r]
  for (let i = 0; i < n; i++) {
    const k = col(look.turf).multiplyScalar(i % 8 < 4 ? .72 : .9), rim = col(look.turf).multiplyScalar(.5), R = z.rs - .035
    h.up([0, 0, 0], at(R, i), at(R, i + 1), k); h.up(at(R, i), at(z.rs, i), at(z.rs, i + 1), rim); h.up(at(R, i), at(z.rs, i + 1), at(R, i + 1), rim)
  }
  const m = h.mesh(mat({ turf: true, sand: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
  m.castShadow = false
  return m
}
// The two halves of a drawbridge, each on its hinge.
// Boxes of many colours as one thing to draw: [size, place, colour].
function fused(boxes) {
  const pos = [], nor = [], col = [], ind = [], c = new Color()
  for (const [a, b, d, x, y, z, k] of boxes) {
    const { attributes: { position: p, normal: n }, index } = new BoxGeometry(a, b, d), from = pos.length / 3; c.set(k)
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b) }
    for (const i of index.array) ind.push(from + i)
  }
  const g = new BufferGeometry(); for (const [name, l] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(name, new BufferAttribute(new Float32Array(l), 3)); g.setIndex(ind); return g
}
export function bridge(p, look, mat) {
  const g = new Group(), y = p.h(0, 0)
  g.halves = [0, 1].map(e => {
    const hinge = new Group(), l = p.L / 2, [x, z] = p.world(e * p.L, 0)
    hinge.position.set(x, y, z); hinge.rotation.order = 'YXZ'; hinge.rotation.y = -p.a + (e ? Math.PI : 0)
    const bits = [[l - .008, .05, p.w, l / 2, -.0255, 0, '#a8713f'], ...[1, 2, 3, 4, 5].map(i => [.012, .004, p.w, l * i / 6, .0005, 0, '#6b4526']), ...[-1, 1].map(q => [l - .008, .06, .025, l / 2, -.03, q * (p.w / 2 + .012), look.block])]
    hinge.add(solid(fused(bits), mat({ vertexColors: true }), 0, 0, 0))
    g.add(hinge)
    return hinge
  })
  return g
}

// ---- around the hole

const GROW = {
  mushroom: [['cyl', .035, .045, .16, 0, .07, '#f4ead6'], ['ball', .1, .17, '#e0483a']],
  crystal: [['cyl', 0, .09, .5, 0, .22, '#8fdcf0'], ['cyl', 0, .06, .3, .11, .12, '#b9ecf8']],
  palm: [['cyl', .035, .06, 1, 0, .48, '#8a6a44'], ['ball', .16, 1.02, '#3f9a4c'], ['frond', .62, 1.04, '#4fae54']],
  reed: [['cyl', .012, .016, .5, 0, .22, '#7a9a4a'], ['cyl', .024, .024, .12, 0, .5, '#6b4a30']],
  barrel: [['cyl', .13, .13, .28, 0, .13, '#8a5a32'], ['cyl', .135, .135, .03, 0, .2, '#4a4f55']],
  banner: [['cyl', .014, .018, 1.1, 0, .55, '#5b4030'], ['flag', .3, .8, '#b8323c']],
  cypress: [['cyl', .04, .05, .2, 0, .1, '#5b4030'], ['cyl', .02, .17, 1.15, 0, .72, '#2f5f3c']],
  asteroid: [['stone', .32, .3, '#7a7396']],
  tree: [['cyl', .06, .08, .5, 0, .25, '#6d4a30'], ['ball', .38, .75, '#3d8b37'], ['ball', .27, 1.1, '#56a544']],
  bush: [['ball', .24, .12, '#3f8a3c'], ['ball', .15, .28, '#5cab4a']],
  flower: [['cyl', .008, .008, .14, 0, .07, '#4c8b3c'], ['ball', .035, .15, '#ffd84d']],
  rock: [['stone', .22, .06, '#8f8a83']],
  cactus: [['cyl', .075, .085, .75, 0, .37, '#4d8b4a'], ['ball', .076, .75, '#4d8b4a'], ['cyl', .045, .045, .3, .15, .5, '#5a9a54'], ['cyl', .045, .045, .22, -.14, .42, '#5a9a54']],
  dry: [['ball', .12, .05, '#b98d4a']],
  mesa: [['cyl', 1.1, 1.5, 1.4, 0, .5, '#b5623a'], ['cyl', .95, 1.1, .5, 0, 1.4, '#d08350']],
  pine: [['cyl', .045, .06, .3, 0, .15, '#5b4030'], ['cyl', .02, .36, .55, 0, .5, '#35685a'], ['cyl', .01, .27, .45, 0, .85, '#4a8070'], ['cyl', 0, .17, .38, 0, 1.18, '#f2f8fc']],
  snowman: [['ball', .15, .12, '#fff'], ['ball', .11, .33, '#fff'], ['ball', .075, .49, '#fff'], ['cyl', .06, .06, .09, 0, .58, '#26292e']],
  column: [['hex', .16, .18, .9, 0, .3, '#2f272c'], ['hex', .13, .15, .55, .24, .15, '#3a3036']],
  dead: [['cyl', .015, .05, .8, 0, .4, '#2a2022'], ['cyl', .01, .02, .35, .1, .6, '#2a2022']],
  ruin: [['box', .7, .42, .2, 0, .17, '#a79f8f'], ['box', .26, .36, .2, -.22, .5, '#b5ad9c'], ['box', .18, .12, .22, .42, .04, '#8f887a']],
  pillar: [['box', .3, .12, .3, 0, .04, '#a79f8f'], ['cyl', .09, .1, .62, 0, .38, '#b9b1a0'], ['cyl', .09, .09, .2, .36, .05, '#a79f8f']],
  heather: [['cyl', .01, .07, .2, -.09, .09, '#7f6a80'], ['cyl', .01, .08, .27, .01, .12, '#9a74a0'], ['cyl', .01, .06, .18, .1, .08, '#8a6590']],
  torch: [['cyl', .018, .024, .62, 0, .31, '#4b3628'], ['cyl', .05, .03, .08, 0, .64, '#3a3a40'], ['ball', .05, .72, '#ff7a2a']],
  vent: [['cyl', .1, .26, .22, 0, .1, '#352a2e'], ['ball', .085, .2, '#ff7a2a']]
}
export function around(hole, mat, low, free, look) {
  const group = new Group(), rnd = dice(hole.seed ^ 0x77aa), { size } = hole, M = 11
  // The ground: flat by the hole, with hills further away.
  const n = 64, X = size.x2 - size.x1 + M * 4, Z = size.z2 - size.z1 + M * 4, wave = (x, z) => Math.sin(x * .31 + hole.seed) * Math.cos(z * .27 - hole.seed * .7) + .5 * Math.sin(x * .83 + z * .6)
  const height = (x, z) => { const d = free(x, z), k = clamp((d - 1.6) / 9, 0, 1); return low - .02 + k * k * (2.2 + wave(x, z) * 1.6) + clamp((d - 1) / 3, 0, 1) * wave(x * 2, z * 2) * .07 }
  if (look.sea || look.void) { wide(group, hole, mat, low, free, look, rnd); return group }
  const heap = new Heap(), a = col(look.ground), b = col(look.far), P = []
  // Closer together near the middle.
  const bend = v => { const u = v * 2 - 1; return (u * .55 + u ** 3 * .45 + 1) / 2 }
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const x = size.x1 - M * 2 + X * bend(i / n), z = size.z1 - M * 2 + Z * bend(j / n); P.push([x, height(x, z), z]) }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const q = [P[i * (n + 1) + j], P[(i + 1) * (n + 1) + j], P[(i + 1) * (n + 1) + j + 1], P[i * (n + 1) + j + 1]], k = a.clone().lerp(b, clamp((q[0][1] - low) / 2.4, 0, 1)).multiplyScalar(.95 + rnd() * .08)
    heap.up(q[0], q[1], q[2], k); heap.up(q[0], q[2], q[3], k)
  }
  const ground = heap.mesh(mat({}))
  ground.castShadow = false
  group.add(ground)
  if (look.rivers) rivers(group, hole, look, rnd, free, height)
  plants(group, hole, mat, look, rnd, free, height, 700, .19)
  return group
}
// Lava that has come down and winds over the ground, never close to the hole.
function rivers(group, hole, look, rnd, free, height) {
  const { size } = hole, heap = new Heap(), rim = col(look.rivers).multiplyScalar(.45), hot = col(look.rivers), X = (size.x1 + size.x2) / 2, Z = (size.z1 + size.z2) / 2
  for (let k = 0; k < 4; k++) {
    const g = (k + rnd() * .7) / 4 * TAU; let x = X + Math.cos(g) * ((size.x2 - size.x1) / 2 + 10), z = Z + Math.sin(g) * ((size.z2 - size.z1) / 2 + 10), a = g + Math.PI + (rnd() - .5); const l = []
    for (let i = 0; i < 60 && free(x, z) > 1.1; i++) { l.push([x, z, a]); a += Math.sin(i * .55 + k * 2) * .24 + (rnd() - .5) * .2; x += Math.cos(a) * .38; z += Math.sin(a) * .38 }
    const at = (i, e, w, up) => { const [x, z, a] = l[i], v = w * Math.min(1, (l.length - 1 - i) / 5) * (1 + .3 * Math.sin(i * .9)), u = x - Math.sin(a) * e * v, q = z + Math.cos(a) * e * v; return [u, Math.max(height(u, q), height(x, z)) + up, q] }
    for (let i = 1; i < l.length; i++) for (const [w, up, c] of [[.34, .03, rim], [.2, .045, hot]]) { const p = at(i - 1, -1, w, up), q = at(i, -1, w, up), r = at(i, 1, w, up), t = at(i - 1, 1, w, up); heap.up(p, q, r, c); heap.up(p, r, t, c) }
  }
  if (heap.p.length) { const m = heap.mesh(new MeshBasicMaterial({ vertexColors: true })); m.castShadow = m.receiveShadow = false; group.add(m) }
}
// Water or nothing as far as one can see, with islands or rocks in it.
function wide(group, hole, mat, low, free, look, rnd) {
  const { size } = hole, x = (size.x1 + size.x2) / 2, z = (size.z1 + size.z2) / 2, spots = []
  if (look.sea) {
    const sea = new Mesh(new PlaneGeometry(320, 320, 1, 1), mat({ color: look.sea, waves: true })); sea.rotation.x = -Math.PI / 2; sea.position.set(x, low + .02, z); sea.receiveShadow = true; group.add(sea)
    const heap = new Heap(), a = col(look.ground), b = col(look.far)
    for (let i = 0; i < 26 && spots.length < 7; i++) {
      const g = rnd() * TAU, d = 5 + rnd() * 11, X = x + Math.cos(g) * ((size.x2 - size.x1) / 2 + d), Z = z + Math.sin(g) * ((size.z2 - size.z1) / 2 + d), R = 1.4 + rnd() * 2.6
      if (free(X, Z) < R + 1.2 || spots.some(o => Math.hypot(o[0] - X, o[1] - Z) < o[2] + R)) continue
      spots.push([X, Z, R]); const n = 22, at = (r, i) => { const a = i / n * TAU, k = r * R * (.86 + .14 * Math.sin(a * 3 + X)); return [X + Math.cos(a) * k, low - .08 + (1 - r * r) * (.35 + R * .16), Z + Math.sin(a) * k] }
      for (let r = 0; r < 5; r++) for (let i = 0; i < n; i++) { const k = r > 2 ? a : b; heap.up(at(r / 5, i), at((r + 1) / 5, i), at((r + 1) / 5, i + 1), k); if (r) heap.up(at(r / 5, i), at((r + 1) / 5, i + 1), at(r / 5, i + 1), k) }
    }
    if (heap.p.length) { const m = heap.mesh(mat({})); m.castShadow = false; group.add(m) }
    const top = (x, z) => { for (const [X, Z, R] of spots) { const r = Math.hypot(x - X, z - Z) / R; if (r < .8) return low - .08 + (1 - r * r) * (.35 + R * .16) } return null }
    plants(group, hole, mat, look, rnd, free, top, 1400, .9)
  } else { beneath(group, hole, low, look, rnd); plants(group, hole, mat, look, rnd, free, () => low - 3 + rnd() * 6, 90, .05) }
}
// Something huge far under a hole in space, as one looks down there most of the time. It lies
// ahead of the tee, so that its edge is seen behind the hole.
function beneath(group, hole, low, look, rnd) {
  const { tee, cup, size } = hole, on = Math.atan2(cup.z - tee.z, cup.x - tee.x) + (rnd() - .5) * .7, more = Math.hypot(size.x2 - size.x1, size.z2 - size.z1) / 2, x = (size.x1 + size.x2) / 2 + Math.cos(on) * (20 + more), z = (size.z1 + size.z2) / 2 + Math.sin(on) * (20 + more)
  const g = new Group(), turn = rnd() * TAU, wave = (a, b, c) => Math.sin(a * 2.1 + turn) + Math.sin(b * 2.7 - turn) + Math.sin(c * 2.3 + a * 1.7) + .5 * Math.sin(a * 6.1 + b * 5.3) + .35 * Math.sin(c * 11 + b * 9)
  const giant = look.beneath === 'giant', pits = look.beneath === 'moon' ? Array.from({ length: 46 }, () => { const u = rnd() * TAU, y = .15 + rnd() * .85, k = Math.sqrt(1 - y * y); return [Math.cos(u) * k, y, Math.sin(u) * k, .08 + rnd() ** 2 * .2] }) : null, R = 42, b = new SphereGeometry(R, 150, 100), p = b.attributes.position, l = new Float32Array(p.count * 3), c = new Color(), t = new Color()
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) / R, y = p.getY(i) / R, d = p.getZ(i) / R, v = wave(a * 2.4, y * 2.4, d * 2.4)
    if (giant) c.set('#8a4a86').lerp(t.set('#e0a0a8'), .5 + .5 * Math.sin(d * 22 + Math.sin(a * 5) * .6)).multiplyScalar(.36)
    else if (pits) {
      // Each crater has a dark floor and a light rim.
      let light = 1 + v * .05; for (const [X, Y, Z, r] of pits) { const h = Math.hypot(a - X, y - Y, d - Z) / r; if (h < 1.25) light *= h < .78 ? .66 : h < 1.05 ? 1.4 : 1.1 }
      c.set('#8f89c4').multiplyScalar(.34 * light)
    } else c.set(v > .75 ? '#5d8f5a' : v > .6 ? '#b9a878' : '#2b66a8').lerp(t.set('#e8f2f8'), clamp(1 - Math.abs(wave(a * 4 + 4, y * 3, d * 5.5)) * 1.6, 0, .6)).multiplyScalar(.42)
    c.toArray(l, i * 3)
  }
  b.setAttribute('color', new BufferAttribute(l, 3)); g.add(new Mesh(b, new MeshLambertMaterial({ vertexColors: true, fog: false })))
  if (giant) { const ring = new Mesh(new RingGeometry(R * 1.15, R * 1.45, 90, 1), new MeshBasicMaterial({ color: '#8d5f9c', side: DoubleSide, transparent: true, opacity: .55, fog: false })); ring.rotation.set(-1.2, .25, 0); g.add(ring) }
  g.position.set(x, low - R - 8, z)
  group.add(g)
}
function plants(group, hole, mat, look, rnd, free, height, most, per) {
  const { size } = hole, all = {}, M = 11, X = size.x2 - size.x1 + M * 4, Z = size.z2 - size.z1 + M * 4
  for (let i = 0; i < Math.min(most, X * Z * per); i++) {
    const x = size.x1 - M + (size.x2 - size.x1 + M * 2) * rnd(), z = size.z1 - M + (size.z2 - size.z1 + M * 2) * rnd(), d = free(x, z), kind = look.grow[rnd() * look.grow.length | 0]
    const big = { tree: 1.5, pine: 1.4, ruin: 1.3, cactus: 1, column: 1.1, dead: .9, snowman: .9, mesa: 7, vent: .8, palm: 1.1, cypress: 1, banner: .9, asteroid: 1.6 }[kind] || .55, ground = height(x, z)
    if (ground === null) continue
    if (d < big || rnd() * 14 < d - 3) continue
    const one = [x, ground - .02, z, lerp(.75, 1.35, rnd()) * (d > 4 ? 1.4 : 1), rnd() * TAU], wide = { tree: .36, pine: .28, cactus: .12, column: .2, snowman: .14, palm: .3, cypress: .16, ruin: .3 }[kind]
    ;(all[kind] ||= []).push(one)
    // For the picture: what may hide a ball.
    if (wide && d < 5) (group.tall ||= []).push({ x, z, r: wide * one[3], y0: one[1], y1: one[1] + 1.2 * one[3] })
  }
  const m4 = new Matrix4(), q = new Quaternion(), v = new Vector3(), w = new Vector3()
  for (const [kind, l] of Object.entries(all)) for (const [what, ...o] of GROW[kind]) {
    const ball = what === 'ball' || what === 'stone', g = what === 'box' ? new BoxGeometry(o[0], o[1], o[2]) : what === 'frond' ? fronds(o[0]) : what === 'flag' ? new BoxGeometry(o[0], o[0] * .7, .01).translate(o[0] / 2, 0, 0) : ball ? new SphereGeometry(o[0], what === 'stone' ? 5 : 10, what === 'stone' ? 4 : 7) : new CylinderGeometry(o[0], o[1], o[2], what === 'hex' ? 6 : 9), c = o.at(-1)
    // A box and a cylinder say how far to the side and how high, the others only how high.
    g.translate(ball || o.length < 4 ? 0 : o[3], ball || o.length < 4 ? o[1] : o[4], 0)
    const mesh = new InstancedMesh(g, c === '#ff7a2a' ? new MeshBasicMaterial({ color: c }) : mat({ color: kind === 'rock' ? look.far : '#fff', flat: what === 'stone' }), l.length), tint = new Color()
    l.forEach(([x, y, z, s, r], i) => {
      mesh.setMatrixAt(i, m4.compose(v.set(x, y, z), q.setFromAxisAngle(UP, r), w.set(s, s * (what === 'stone' ? .8 : 1), s)))
      if (kind !== 'rock' && c !== '#ff7a2a') mesh.setColorAt(i, kind === 'flower' && ball ? tint.set(['#ffd84d', '#ff7d9c', '#fff', '#c79bff'][i % 4]) : tint.set(c).multiplyScalar(.88 + (i * 37 % 10) / 40))
    })
    mesh.castShadow = kind !== 'mesa'; mesh.receiveShadow = true
    // Things far away are few, so they are never sorted out.
    mesh.frustumCulled = false
    group.add(mesh)
  }
}
// Leaves that hang down all around.
function fronds(R) {
  const p = [], n = 8
  for (let i = 0; i < n; i++) { const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a), at = (r, w, y) => [c * r - s * w, y, s * r + c * w]; for (const [u, v, w, y0, y1] of [[0, .55, .09, 0, .1], [.55, 1, .02, .1, -.16]]) { const A = at(R * u, u ? .09 : .03, y0), B = at(R * u, u ? -.09 : -.03, y0), C = at(R * v, -w, y1), D = at(R * v, w, y1); p.push(...A, ...B, ...C, ...A, ...C, ...D, ...A, ...C, ...B, ...A, ...D, ...C) } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.computeVertexNormals(); return g
}
