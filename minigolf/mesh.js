// Turns a hole into shapes: the turf, its walls and sides, and what stands on it.
import { BufferGeometry, BufferAttribute, Color, Group, Mesh, MeshLambertMaterial, MeshBasicMaterial, CylinderGeometry, SphereGeometry, CapsuleGeometry, BoxGeometry, InstancedMesh, Matrix4, Quaternion, Vector3, DoubleSide, BackSide } from './lib/three.js'
import { TAU, WALL, clamp, dice, lerp } from './shared.js'
import { LOOKS } from './looks.js'

const col = c => new Color(c)
const THICK = .085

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

function turf(heap, p, look) {
  const base = col(look.turf), dark = col(look.turf).multiplyScalar(.45), tint = y => p.under ? dark : base.clone().multiplyScalar(clamp(.93 + y * .22, .7, 1.25))
  const put = (a, b, c) => heap.up(...[a, b, c].map(([s, t]) => spot(p, s, t)), tint((p.h(...a) + p.h(...b) + p.h(...c)) / 3), ...[a, b, c].map(([s, t]) => normal(p, s, t)))
  if (p.kind === 'disc') {
    const rings = steps(0, p.R, p.level ? p.R : .1), n = 56
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) {
      const at = (r, k) => [Math.cos(k / n * TAU) * r, Math.sin(k / n * TAU) * r]
      put(at(rings[i], j), at(rings[i + 1], j), at(rings[i + 1], j + 1))
      if (rings[i] > 0) put(at(rings[i], j), at(rings[i + 1], j + 1), at(rings[i], j + 1))
    }
    return
  }
  const S = steps(0, p.L, p.level ? p.kind === 'arc' ? .12 : 99 : .1, p.voids.flatMap(v => [v.s0, v.s1])), T = steps(-p.w / 2, p.w / 2, p.bumps.length || p.bank ? .12 : 99, p.voids.flatMap(v => [v.t0, v.t1]))
  for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < T.length - 1; j++) {
    const s = (S[i] + S[i + 1]) / 2, t = (T[j] + T[j + 1]) / 2
    if (!p.inside(s, t)) continue
    put([S[i], T[j]], [S[i + 1], T[j]], [S[i + 1], T[j + 1]]); put([S[i], T[j]], [S[i + 1], T[j + 1]], [S[i], T[j + 1]])
  }
}

function edges(heap, p, look, low, hole) {
  const top = col(look.edge), side = col(look.side), inner = col(look.edge).multiplyScalar(.82), dim = col(look.side).multiplyScalar(p.under ? .35 : .75)
  for (const w of p.walls) {
    const straight = p.level && (w.k === 'end' || p.kind === 'line'), l = w.k === 'round' ? steps(w.a, w.b, .09) : steps(w.a, w.b, straight ? 99 : .1)
    // Which way is out, and whether this is a wall inside of a piece.
    const out = w.k === 'round' ? 1 : w.k === 'side' ? Math.sign(w.at) : w.at > p.L / 2 ? 1 : -1, border = w.k === 'round' || (w.k === 'side' ? Math.abs(Math.abs(w.at) - p.w / 2) < 1e-6 : w.at === 0 || Math.abs(w.at - p.L) < 1e-6)
    const at = (v, d) => w.k === 'round' ? [Math.cos(v) * (w.at + d), Math.sin(v) * (w.at + d)] : w.k === 'side' ? [v, w.at + d * out] : [w.at + d * out, v]
    // An end reaches around the corners.
    const wide = v => w.k === 'end' && w.up > 0 && border && Math.abs(Math.abs(v) - p.w / 2) < 1e-6 ? v + Math.sign(v) * THICK : v
    for (let i = 0; i < l.length - 1; i++) {
      const u = l[i], v = l[i + 1], q = (x, d, y, clip = false) => { const [s, t] = at(d ? wide(x) : x, d), [px, pz] = p.world(s, t), [cs, ct] = at(x, 0); return [px, clip ? y : p.h(cs, ct) + y, pz] }
      const foot = p.thin ? null : low, base = (x, d) => foot === null ? q(x, d, -.1) : q(x, d, foot, true)
      // Where another piece goes on there is no edge to see.
      if (w.up < 0 && border) { const a = q((u + v) / 2, .03, 0), f = {}; if (hole.floor(a[0], a[2], a[1] + .02, f, 0) && f.p !== p && f.y > a[1] - .02) continue }
      if (w.up < 0) { const d = w.down < 1 && !p.thin ? -w.down : null; const e = border ? -.004 : 0; heap.quad(q(u, 0, e), q(v, 0, e), d !== null ? q(v, 0, d) : base(v, 0), d !== null ? q(u, 0, d) : base(u, 0), dim); continue }
      if (!border) { for (const d of [0, .05]) heap.quad(q(u, d, w.up), q(v, d, w.up), q(v, d, -w.down), q(u, d, -w.down), inner); heap.quad(q(u, 0, w.up), q(v, 0, w.up), q(v, .05, w.up), q(u, .05, w.up), top); continue }
      heap.quad(q(u, 0, w.up), q(v, 0, w.up), q(v, 0, -.02), q(u, 0, -.02), p.under ? dim : inner)
      if (p.under) continue
      heap.up(q(u, 0, w.up), q(v, 0, w.up), q(v, THICK, w.up), top); heap.up(q(u, 0, w.up), q(v, THICK, w.up), q(u, THICK, w.up), top)
      heap.quad(q(u, THICK, w.up), q(v, THICK, w.up), base(v, THICK), base(u, THICK), side)
      // The ends of a wall, where one can see them.
      for (const [x, e] of [[u, i === 0], [v, i === l.length - 2]]) if (e) heap.quad(q(x, 0, w.up), q(x, THICK, w.up), base(x, THICK), base(x, 0), side)
    }
  }
}

const TYPES = { sand: '#e6cf94', rough: '#2f6d31', ice: '#bfe6f7', boost: '#e8842b' }
function zones(heap, p) {
  for (const z of p.zones) {
    const c = col(TYPES[z.type]), n = z.box ? 10 : 28, put = (l, k, lift) => heap.up(...l.map(([s, t]) => spot(p, s, t, lift)), k, ...l.map(([s, t]) => normal(p, s, t)))
    if (z.box) { const m = 6; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const s0 = z.s - z.rs + 2 * z.rs * i / n, s1 = s0 + 2 * z.rs / n, t0 = z.t - z.rt + 2 * z.rt * j / m, t1 = t0 + 2 * z.rt / m; put([[s0, t0], [s1, t0], [s1, t1]], c, .004); put([[s0, t0], [s1, t1], [s0, t1]], c, .004) } }
    else for (let r = 0; r < 5; r++) for (let i = 0; i < n; i++) {
      const at = (q, k) => { const a = k / n * TAU, l = q / 5; let s = z.s + Math.cos(a) * z.rs * l, t = z.t + Math.sin(a) * z.rt * l; if (p.kind !== 'disc') { s = clamp(s, 0, p.L); t = clamp(t, -p.w / 2, p.w / 2) } else { const d = Math.hypot(s, t); if (d > p.R) { s *= p.R / d; t *= p.R / d } } return [s, t] }
      const k = c.clone().multiplyScalar(r === 4 ? .9 : 1)
      put([at(r, i), at(r + 1, i), at(r + 1, i + 1)], k, .004); if (r) put([at(r, i), at(r + 1, i + 1), at(r, i + 1)], k, .004)
    }
    // Arrows on what pushes the ball.
    if (z.type === 'boost') for (let i = 0; i < 3; i++) { const s = z.s - z.rs * .75 + i * z.rs * .5, w = z.rt * .75, l = .13, h = .08, y = col('#ffe6a8'); for (const q of [-1, 1]) { put([[s, z.t + q * w], [s + h, z.t + q * w], [s + l + h, z.t]], y, .007); put([[s, z.t + q * w], [s + l + h, z.t], [s + l, z.t]], y, .007) } }
  }
}

// ---- things

const UP = new Vector3(0, 1, 0)
// A rounded stick from one place to another.
export function lay(m, a, b) {
  const v = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = v.length()
  m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
  if (l > 1e-6) m.quaternion.setFromUnitVectors(UP, v.multiplyScalar(1 / l))
  return l
}
const solid = (g, mat, x, y, z) => { const m = new Mesh(g, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m }

// mat(o): a material that knows how to make way for the ball. flat: turf.
export function course(hole, mat) {
  const look = LOOKS[hole.place], group = new Group(), green = new Heap(), rest = new Heap(), marks = new Heap()
  for (const p of hole.patches) { turf(green, p, look); edges(rest, p, look, hole.low - .1, hole); zones(marks, p) }
  const top = col(look.block), side = col(look.block).multiplyScalar(.72)
  for (const b of hole.boxes) {
    if (b.look === 'none') continue
    const y = b.y + b.h, c = b.c
    rest.up([c[0][0], y, c[0][1]], [c[1][0], y, c[1][1]], [c[2][0], y, c[2][1]], top); rest.up([c[0][0], y, c[0][1]], [c[2][0], y, c[2][1]], [c[3][0], y, c[3][1]], top)
    for (let i = 0; i < 4; i++) { const a = c[i], d = c[(i + 1) % 4]; rest.quad([a[0], y, a[1]], [d[0], y, d[1]], [d[0], b.y - .02, d[1]], [a[0], b.y - .02, a[1]], side) }
  }
  for (const g of hole.segs) if (g.bar) {
    const l = Math.hypot(g.bx - g.ax, g.bz - g.az), nx = -(g.bz - g.az) / l * .035, nz = (g.bx - g.ax) / l * .035, y = g.y1, f = g.y1 - WALL - .05, q = (e, d) => e ? [g.bx + nx * d, g.bz + nz * d] : [g.ax + nx * d, g.az + nz * d], at = (e, d, h) => { const [x, z] = q(e, d); return [x, h, z] }
    rest.up(at(0, -1, y), at(1, -1, y), at(1, 1, y), col(look.edge)); rest.up(at(0, -1, y), at(1, 1, y), at(0, 1, y), col(look.edge))
    for (const d of [-1, 1]) rest.quad(at(0, d, y), at(1, d, y), at(1, d, f), at(0, d, f), top)
  }
  for (const d of hole.deco) if (d.kind === 'mouth') {
    // A darker arch around the way into the hill.
    const { p, s, t, w, q } = d, k = col(look.edge)
    for (const e of [-1, 1]) { const a = spot(p, s + q * .012, t + e * w / 2), b = spot(p, s + q * .012, t + e * (w / 2 + .06)); a[1] = b[1] = p.h(s, t) + .1; rest.quad(a, b, [b[0], .0, b[2]], [a[0], .0, a[2]], k) }
  }
  group.add(green.mesh(mat({ turf: true })), rest.mesh(mat({ side: DoubleSide })))
  if (marks.p.length) { const m = marks.mesh(mat({ turf: true, sand: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.castShadow = false; group.add(m) }

  // The cup, and the ends of pipes.
  const dark = new MeshBasicMaterial({ color: '#15110f', side: BackSide }), white = new MeshLambertMaterial({ color: '#f4f4f0', side: BackSide })
  for (const c of [hole.cup, ...hole.pipes]) {
    const cup = c === hole.cup, a = new Mesh(new CylinderGeometry(c.r, c.r, .24, 28, 1, true), cup ? white : dark), b = new Mesh(new CylinderGeometry(c.r, c.r, .01, 28), new MeshBasicMaterial({ color: cup ? '#2b2a28' : '#000' }))
    a.position.set(c.x, c.y - .122, c.z); b.position.set(c.x, c.y - .24, c.z)
    group.add(a, b)
    if (!cup) { const r = new Heap(), k = col('#d9a13b'), n = 28; for (let i = 0; i < n; i++) { const at = (q, j) => { const g = j / n * TAU, x = c.x + Math.cos(g) * q, z = c.z + Math.sin(g) * q, f = {}; return [x, (hole.floor(x, z, c.y + .05, f) ? f.y : c.y) + .006, z] }; r.up(at(c.r, i), at(c.r + .035, i), at(c.r + .035, i + 1), k); r.up(at(c.r, i), at(c.r + .035, i + 1), at(c.r, i + 1), k) } group.add(r.mesh(mat({}))) }
  }
  for (const p of hole.posts) {
    const h = p.y1 - p.y0, m = mat({ color: p.kick ? '#e33e3a' : look.edge })
    group.add(solid(new CylinderGeometry(p.r, p.r, h, 20), m, p.x, p.y0 + h / 2, p.z))
    if (p.kick) group.add(solid(new CylinderGeometry(p.r * 1.12, p.r * 1.12, .045, 20), mat({ color: '#fff' }), p.x, p.y1 - .07, p.z), solid(new CylinderGeometry(p.r * .6, p.r, .04, 20), mat({ color: '#fff' }), p.x, p.y1 + .02, p.z))
    else group.add(solid(new SphereGeometry(p.r, 16, 8), m, p.x, p.y1, p.z))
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
    if (d.kind === 'pipe') { const m = solid(new CylinderGeometry(d.r, d.r, .3, 20, 1, true), mat({ color: '#d9a13b', side: DoubleSide }), -.12, d.r * .8, 0); m.rotation.z = Math.PI / 2; g.add(m); const b = solid(new CylinderGeometry(d.r * .98, d.r * .98, .01, 20), new MeshBasicMaterial({ color: '#0c0a09' }), -.2, d.r * .8, 0); b.rotation.z = Math.PI / 2; g.add(b) }
    group.add(g)
  }
  return group
}

// What moves. Gives its shapes for parts() to be laid on.
export function mover(m, look, mat) {
  const g = new Group(), red = mat({ color: '#e2483d' }), pale = mat({ color: '#fbf3e2' }), l = m.kind === 'slide' ? m.len * 2 : m.kind === 'swing' ? 0 : m.len, rods = []
  const n = m.arms || 1
  for (let i = 0; i < n; i++) {
    const r = solid(m.kind === 'swing' ? new SphereGeometry(m.r, 22, 14) : new CapsuleGeometry(m.r, l, 6, 14), m.kind === 'mill' ? mat({ color: look.block }) : i % 2 ? pale : red, 0, 0, 0)
    if (m.kind === 'mill') { const s = solid(new BoxGeometry(.012, l * .72, .17), pale, 0, l * .1, .1); r.add(s) }
    if (m.kind === 'slide') for (const q of [-1, 0, 1]) r.add(solid(new CylinderGeometry(m.r * 1.04, m.r * 1.04, .035, 14), pale, 0, q * l * .32, 0))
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

// ---- around the hole

const GROW = {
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
  vent: [['cyl', .1, .26, .22, 0, .1, '#352a2e'], ['ball', .085, .2, '#ff7a2a']]
}
export function around(hole, mat, low, free) {
  const look = LOOKS[hole.place], group = new Group(), rnd = dice(hole.seed ^ 0x77aa), { size } = hole, all = {}, M = 11
  // The ground: flat by the hole, with hills further away.
  const n = 64, X = size.x2 - size.x1 + M * 4, Z = size.z2 - size.z1 + M * 4, wave = (x, z) => Math.sin(x * .31 + hole.seed) * Math.cos(z * .27 - hole.seed * .7) + .5 * Math.sin(x * .83 + z * .6)
  const height = (x, z) => { const d = free(x, z), k = clamp((d - 1.6) / 9, 0, 1); return low - .02 + k * k * (2.2 + wave(x, z) * 1.6) + clamp((d - 1) / 3, 0, 1) * wave(x * 2, z * 2) * .07 }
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
  for (let i = 0; i < 260; i++) {
    const x = size.x1 - M + (size.x2 - size.x1 + M * 2) * rnd(), z = size.z1 - M + (size.z2 - size.z1 + M * 2) * rnd(), d = free(x, z), kind = look.grow[rnd() * look.grow.length | 0]
    const big = { tree: 1.5, pine: 1.4, cactus: 1, column: 1.1, dead: .9, snowman: .9, mesa: 7, vent: .8 }[kind] || .55
    if (d < big || rnd() * 14 < d - 3) continue
    ;(all[kind] ||= []).push([x, height(x, z) - .02, z, lerp(.75, 1.35, rnd()) * (d > 4 ? 1.4 : 1), rnd() * TAU])
  }
  const m4 = new Matrix4(), q = new Quaternion(), v = new Vector3(), w = new Vector3()
  for (const [kind, l] of Object.entries(all)) for (const [what, ...o] of GROW[kind]) {
    const ball = what === 'ball' || what === 'stone', g = ball ? new SphereGeometry(o[0], what === 'stone' ? 5 : 10, what === 'stone' ? 4 : 7) : new CylinderGeometry(o[0], o[1], o[2], what === 'hex' ? 6 : 9), c = o.at(-1)
    g.translate(ball ? 0 : o[3], ball ? o[1] : o[4], 0)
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
  return group
}
