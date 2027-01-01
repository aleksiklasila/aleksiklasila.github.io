// What a hole is made of: pieces of floor, straight, bent or round, each with
// its own height at each place. They may lie above each other, and some of them
// move, tilt or sink, see drift(). Every piece has
// its own two directions: s along it and t to the left of it. Walls, holes in
// the floor, sand and ice are told in those, so they follow every bend.
import { BALL, len, WALL, clamp, TAU } from './shared.js'

const wrap = a => { a %= TAU; return a < 0 ? a + TAU : a }
const smooth = u => u * u * (3 - 2 * u)

export class Patch {
  // kind: 'line' | 'arc' | 'disc' | 'poly', which has any outline: pts, corners as
  // [s, t], the inside to the left, with s from 0 to L and t up to w / 2. x, z: where it starts (for a disc: the
  // middle), a: its heading, L: how long, w: how wide, R: radius, q: 1 when an
  // arc turns to the left, -1 to the right.
  // Told one by one, and not in one go: the engine is much quicker to look them up then.
  kind = ''; x = 0; z = 0; a = 0; L = 0; w = 0; R = 0; q = 1; keys = null; bank = 0; bumps = []; voids = []; walls = []; zones = []; opens = null; thin = false; bare = false; under = false; timed = null; stack = false; high = undefined; level = false; mx = 0; mz = 0; pts = null; move = null; link = false; ox = 0; oy = 0; oz = 0; tip = 0; nod = 0; vx = 0; vy = 0; vz = 0; vt = 0; vn = 0; x1 = 0; x2 = 0; z1 = 0; z2 = 0; c = 1; n = 0
  constructor(o) {
    Object.assign(this, o)
    this.c = Math.cos(this.a); this.n = Math.sin(this.a)
    this.keys ||= [[0, 0], [this.L, 0]]
    if (this.kind === 'arc') { this.mx = this.x - this.n * this.q * this.R; this.mz = this.z + this.c * this.q * this.R }
    this.box()
  }
  box() {
    const l = []
    if (this.kind === 'disc') l.push([this.x - this.R, this.z - this.R], [this.x + this.R, this.z + this.R])
    else if (this.kind === 'poly') l.push(...this.pts.map(([s, t]) => this.world(s, t)))
    else for (let i = 0; i <= 24; i++) for (const t of [-this.w / 2, this.w / 2]) l.push(this.world(this.L * i / 24, t))
    const m = .3 + (this.move ? Math.hypot(this.move.x || 0, this.move.z || 0) : 0)
    this.x1 = Math.min(...l.map(p => p[0])) - m; this.x2 = Math.max(...l.map(p => p[0])) + m
    this.z1 = Math.min(...l.map(p => p[1])) - m; this.z2 = Math.max(...l.map(p => p[1])) + m
  }
  local(x, z, out) {
    if (this.kind === 'arc') {
      const vx = x - this.mx, vz = z - this.mz, r = len(vx, vz) || 1e-9, th = Math.atan2(this.q * vx, -this.q * vz), mid = this.L / this.R / 2
      let f = this.q * (th - this.a) - mid
      f = wrap(f + Math.PI) - Math.PI
      out.s = (f + mid) * this.R; out.t = this.q * (this.R - r)
    } else { const dx = x - this.x - this.ox, dz = z - this.z - this.oz; out.s = dx * this.c + dz * this.n; out.t = -dx * this.n + dz * this.c }
    return out
  }
  world(s, t) {
    if (this.kind === 'arc') { const th = this.a + this.q * s / this.R, k = t - this.q * this.R; return [this.mx - Math.sin(th) * k, this.mz + Math.cos(th) * k] }
    return [this.x + this.ox + this.c * s - this.n * t, this.z + this.oz + this.n * s + this.c * t]
  }
  // Which way is ahead at some place.
  way(s) { return this.kind === 'arc' ? this.a + this.q * s / this.R : this.a }
  inside(s, t, m = .002) {
    if (this.kind === 'disc') { if (s * s + t * t > (this.R + m) ** 2) return false } else if (this.kind === 'poly') { if (!this.within(s, t, m)) return false } else if (s < -m || s > this.L + m || t < -this.w / 2 - m || t > this.w / 2 + m) return false
    for (const v of this.voids) if (v.r ? (s - v.s) ** 2 + (t - v.t) ** 2 < v.r * v.r : s > v.s0 && s < v.s1 && t > v.t0 && t < v.t1) return false
    return true
  }
  // Whether a place is within the outline, or by how much m it may be off.
  within(s, t, m) {
    const l = this.pts
    let yes = false
    for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const [a, b] = l[i], [c, d] = l[j]; if (b > t !== d > t && s < (c - a) * (t - b) / (d - b) + a) yes = !yes }
    if (yes ? m >= 0 : m <= 0) return yes
    for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
      const [a, b] = l[i], e = l[j][0] - a, f = l[j][1] - b, u = clamp(((s - a) * e + (t - b) * f) / (e * e + f * f || 1), 0, 1), x = s - a - e * u, y = t - b - f * u
      if (x * x + y * y < m * m) return !yes
    }
    return yes
  }
  profile(s) {
    const k = this.keys
    let i = 1
    while (i < k.length - 1 && s > k[i][0]) i++
    const [s0, y0] = k[i - 1], [s1, y1, how] = k[i]
    if (y0 === y1) return y0
    const u = (s - s0) / (s1 - s0)
    // 'k' is a ramp to jump from: it gets steeper to its end.
    return y0 + (y1 - y0) * (how === 'k' ? Math.max(0, u) ** 2 : how === 'l' ? u : smooth(clamp(u, 0, 1)))
  }
  // Where a wall is on the ground, with some room around it.
  span(w) {
    const m = .3 + (this.move ? Math.hypot(this.move.x || 0, this.move.z || 0) : 0), n = w.k === 'cut' ? 1 : 12, o = { x1: 1e9, x2: -1e9, z1: 1e9, z2: -1e9 }
    for (let i = 0; i <= n; i++) {
      const v = w.a + (w.b - w.a) * i / n, [x, z] = w.k === 'side' ? this.world(v, w.at) : w.k === 'end' ? this.world(w.at, v) : w.k === 'cut' ? this.world(w.cs + w.ds * v, w.ct + w.dt * v) : this.world(w.cs + Math.cos(v) * w.at, w.ct + Math.sin(v) * w.at)
      o.x1 = Math.min(o.x1, x); o.x2 = Math.max(o.x2, x); o.z1 = Math.min(o.z1, z); o.z2 = Math.max(o.z2, z)
    }
    o.x1 -= m; o.x2 += m; o.z1 -= m; o.z2 += m
    return o
  }
  h(s, t) {
    let y = this.profile(s)
    // A low place in a ridge: half as wide as notch[1] at its bottom, and then up at both sides.
    if (this.notch) y *= smooth(clamp((Math.abs(t - this.notch[0]) - this.notch[1] / 2) / .42, 0, 1))
    if (this.move) y += this.oy + this.tip * t + this.nod * (this.kind === 'disc' ? s : s - this.L / 2)
    if (this.bank) y += this.bank * t * Math.sin(clamp(s / this.L, 0, 1) * Math.PI) ** 2
    for (const b of this.bumps) {
      const u = (s - b.s) / b.rs, v = (t - b.t) / b.rt
      if (u > 1 || u < -1 || v > 1 || v < -1) continue
      const d = Math.sqrt(u * u + v * v)
      if (d < 1) y += b.p && d < b.p ? b.h : b.h * Math.cos((b.p ? (d - b.p) / (1 - b.p) : d) * Math.PI / 2) ** 2
    }
    return y
  }
  get flat() { return !this.bank && !(this.move && (this.move.tip || this.move.nod)) && !this.bumps.length && this.keys.every(k => k[1] === this.keys[0][1]) }
  // A wall or just an edge. k: 'side' at one t, 'end' at one s, 'round' at the
  // rim of a disc or of a round hole, whose middle is cs, ct, from a to b. up: how far it stands over the floor, down: how
  // far it goes below.
  wall(k, at, a, b, up = WALL, down = this.thin ? .1 : 3, cs = 0, ct = 0, more) { if (b - a > 1e-3) this.walls.push({ k, at, a, b, up, down, cs, ct, ds: 0, dt: 0, ...more }); return this }
}

// Where a piece that moves is at a time, and how fast it goes there. move: x, y, z:
// how far it goes, to both sides, or with one: true only there and back; w, f: how
// fast and from when on; stay: how long it stops at the ends, bias: at which one longer; tip and nod: how much
// it leans to the side and ahead. Without a time it is in its place.
const sway = (m, t) => { const u = clamp(Math.sin(m.w * t + m.f) * (m.stay || 1) + (m.bias || 0), -1, 1); return m.one ? (v => v * v * (3 - 2 * v))((u + 1) / 2) : u }
export function drift(p, t) {
  const m = p.move
  if (Number.isNaN(t)) return
  if (t === undefined) { p.ox = p.oy = p.oz = p.tip = p.nod = p.vx = p.vy = p.vz = p.vt = p.vn = 0; return }
  const u = sway(m, t), v = (sway(m, t + 1e-3) - u) * 1e3
  p.ox = (m.x || 0) * u; p.oy = (m.y || 0) * u; p.oz = (m.z || 0) * u
  p.vx = (m.x || 0) * v; p.vy = (m.y || 0) * v; p.vz = (m.z || 0) * v
  if (m.tip || m.nod) { const a = m.w * t + m.f; p.tip = (m.tip || 0) * Math.sin(a); p.nod = (m.nod || 0) * Math.cos(a); p.vt = (m.tip || 0) * m.w * Math.cos(a); p.vn = -(m.nod || 0) * m.w * Math.sin(a) }
}

// A drawbridge: how far it is up at a time, from 0 to 1. One can roll over it
// as long as it is down.
export const blows = (m, t) => Math.sin(m.w * t + m.f) > .55
export const lifted = (m, t) => t === undefined || Number.isNaN(t) ? 0 : clamp((-Math.sin(m.w * t + m.f) - .1) * 2.4, 0, 1)

const L = { s: 0, t: 0 }, CELL = .5, NONE = { patches: [], segs: [], posts: [], walls: [] }
export class Hole {
  constructor() { Object.assign(this, { patches: [], segs: [], posts: [], boxes: [], movers: [], pipes: [], tracks: [], pools: [], deco: [], hops: [], cup: null, tee: null }) }

  // Puts what moves where it is at a time.
  at(t) {
    if (this.has !== this.patches.length) { this.moves = this.patches.filter(p => p.move); this.has = this.patches.length }
    for (const p of this.moves) drift(p, t)
  }
  // What is close to a place, from a grid that is made when it is first asked for.
  by(x, z) {
    const { patches, segs, posts } = this, n = patches.length + segs.length + posts.length
    if (this.count !== n) {
      const all = [...patches, ...segs.map(g => ({ x1: Math.min(g.ax, g.bx) - .4, x2: Math.max(g.ax, g.bx) + .4, z1: Math.min(g.az, g.bz) - .4, z2: Math.max(g.az, g.bz) + .4 })), ...posts.map(o => ({ x1: o.x - o.r - .4, x2: o.x + o.r + .4, z1: o.z - o.r - .4, z2: o.z + o.r + .4 }))]
      const walls = patches.map(p => p.walls.map(w => [p.span(w), w])), l = {}
      const x1 = this.gx = Math.min(...all.map(o => o.x1)), z1 = this.gz = Math.min(...all.map(o => o.z1)), wide = this.gn = Math.floor((Math.max(...all.map(o => o.x2)) - x1) / CELL) + 1, high = this.gm = Math.floor((Math.max(...all.map(o => o.z2)) - z1) / CELL) + 1
      this.cells = Array.from({ length: wide * high }, (_, i) => {
        const a = x1 + i % wide * CELL, b = z1 + Math.floor(i / wide) * CELL, on = (o, k) => all[k].x1 <= a + CELL && all[k].x2 >= a && all[k].z1 <= b + CELL && all[k].z2 >= b
        // Walls by the piece they belong to. An outline that has none here is all floor or none.
        const own = [], here = patches.filter(on).filter(p => {
          const some = walls[patches.indexOf(p)].filter(([o]) => o.x1 <= a + CELL && o.x2 >= a && o.z1 <= b + CELL && o.z2 >= b).map(([, w]) => w)
          if (some.length) { own.push({ p, some }); return true }
          if (p.kind !== 'poly' || p.move) return true
          p.local(a + CELL / 2, b + CELL / 2, l); return p.within(l.s, l.t, 0)
        })
        return { walls: own, sure: new Set(here.filter(p => p.kind === 'poly' && !p.move && (p.local(a + CELL / 2, b + CELL / 2, l), p.within(l.s, l.t, 0)) && !walls[patches.indexOf(p)].some(([o]) => o.x1 + .27 <= a + CELL && o.x2 - .27 >= a && o.z1 + .27 <= b + CELL && o.z2 - .27 >= b))), patches: here, segs: segs.filter((o, k) => on(o, k + patches.length)), posts: posts.filter((o, k) => on(o, k + patches.length + segs.length)) }
      })
      this.count = n
    }
    const i = Math.floor((x - this.gx) / CELL), j = Math.floor((z - this.gz) / CELL)
    return i < 0 || j < 0 || i >= this.gn || j >= this.gm ? NONE : this.cells[j * this.gn + i]
  }
  // What a ball with its lowest point at feet would lie on. Gives false or
  // fills out: the height, the slope, and the piece.
  floor(x, z, feet, out, tol = .05) {
    out.p = null
    let best = -1e9
    const by = this.by(x, z)
    for (const p of by.patches) {
      if (x < p.x1 || x > p.x2 || z < p.z1 || z > p.z2) continue
      if (p.timed && lifted(p.timed, this.time) > .04) continue
      p.local(x, z, L)
      if (!(p.pts && by.sure.has(p)) && !p.inside(L.s, L.t)) continue
      const y = p.h(L.s, L.t)
      if (y > best && y <= feet + tol) { best = y; out.p = p; out.s = L.s; out.t = L.t }
    }
    if (!out.p) return false
    const p = out.p, e = .001
    out.y = best
    if (p.level) { out.gx = out.gz = 0; return true }
    p.local(x + e, z, L); out.gx = (p.h(L.s, L.t) - best) / e
    p.local(x, z + e, L); out.gz = (p.h(L.s, L.t) - best) / e
    return true
  }
  zone(p, s, t) {
    for (const z of p.zones) if (z.box ? Math.abs(s - z.s) < z.rs && Math.abs(t - z.t) < z.rt : ((s - z.s) / z.rs) ** 2 + ((t - z.t) / z.rt) ** 2 < 1) return z
    return null
  }
  // For everything that stands still and that a ball at this place would touch:
  // hit(x, y, z, thing), with the point of it that is closest.
  near(x, y, z, r, hit) {
    const by = this.by(x, z)
    for (const { p, some } of by.walls) {
      p.local(x, z, L)
      const s = L.s, t = L.t
      for (const w of some) {
        let ws, wt
        if (w.k === 'side') { if (Math.abs(t - w.at) > r) continue; wt = w.at; ws = clamp(s, w.a, w.b) }
        else if (w.k === 'end') { if (Math.abs(s - w.at) > r) continue; ws = w.at; wt = clamp(t, w.a, w.b) }
        else if (w.k === 'cut') {
          // Along one edge of an outline, which starts at cs, ct.
          const ds = s - w.cs, dt = t - w.ct
          if (Math.abs(ds * w.dt - dt * w.ds) > r) continue
          const g = clamp(ds * w.ds + dt * w.dt, w.a, w.b)
          ws = w.cs + w.ds * g; wt = w.ct + w.dt * g
        } else {
          const ds = s - w.cs, dt = t - w.ct, d = len(ds, dt)
          if (Math.abs(d - w.at) > r) continue
          let g = wrap(Math.atan2(dt, ds) - w.a)
          if (g > w.b - w.a) g = g - (w.b - w.a) < TAU - g ? w.b - w.a : 0
          ws = w.cs + Math.cos(w.a + g) * w.at; wt = w.ct + Math.sin(w.a + g) * w.at
        }
        // Too far already as seen from the piece. An arc is bent, so there it has to be worked out.
        if (p.kind !== 'arc' && (s - ws) * (s - ws) + (t - wt) * (t - wt) > r * r * 1.0001) continue
        const q = p.world(ws, wt), dx = x - q[0], dz = z - q[1]
        if (dx * dx + dz * dz > r * r) continue
        const h = p.h(ws, wt)
        hit(q[0], clamp(y, h - w.down, h + w.up), q[1], w)
      }
    }
    for (const g of by.segs) {
      const ex = g.bx - g.ax, ez = g.bz - g.az, u = clamp(((x - g.ax) * ex + (z - g.az) * ez) / (ex * ex + ez * ez), 0, 1), qx = g.ax + ex * u, qz = g.az + ez * u
      if ((x - qx) ** 2 + (z - qz) ** 2 < r * r) hit(qx, clamp(y, g.y0, g.y1), qz, g)
    }
    for (const o of by.posts) {
      const dx = x - o.x, dz = z - o.z, d = len(dx, dz)
      if (d < o.r + r) hit(d > 1e-6 ? o.x + dx / d * o.r : o.x, clamp(y, o.y0, o.y1), d > 1e-6 ? o.z + dz / d * o.r : o.z, o)
    }
  }
  // Whether something stands there. Low things that are only edges do not count.
  taken(x, y, z, r) {
    let yes = false
    this.near(x, y, z, r, (a, b, c) => { if ((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2 < r * r) yes = true })
    return yes
  }
}

// ---- things that move

// The parts of a mover at a time: capsules, each as two ends and a radius.
export function parts(m, t, out = []) {
  out.length = 0
  const f = m.w * t + (m.f || 0)
  if (m.kind === 'spin') for (let i = 0; i < m.arms; i++) {
    const a = f + TAU * i / m.arms, c = Math.cos(a), s = Math.sin(a)
    out.push([m.x + c * .02, m.y, m.z + s * .02, m.x + c * m.len, m.y, m.z + s * m.len, m.r])
  }
  // The blades of a mill turn upright. a is the heading of the lane.
  else if (m.kind === 'mill') for (let i = 0; i < m.arms; i++) {
    const a = f + TAU * i / m.arms, u = Math.cos(a), v = Math.sin(a), nx = -Math.sin(m.a), nz = Math.cos(m.a)
    out.push([m.x + nx * u * .1, m.y + v * .1, m.z + nz * u * .1, m.x + nx * u * m.len, m.y + v * m.len, m.z + nz * u * m.len, m.r])
  }
  else if (m.kind === 'slide') {
    const d = Math.sin(f) * m.far, nx = -Math.sin(m.a), nz = Math.cos(m.a)
    out.push([m.x + nx * (d - m.len), m.y, m.z + nz * (d - m.len), m.x + nx * (d + m.len), m.y, m.z + nz * (d + m.len), m.r])
  }
  else if (m.kind === 'swing') {
    const a = Math.sin(f) * m.far, d = Math.sin(a) * m.len, nx = -Math.sin(m.a), nz = Math.cos(m.a), x = m.x + nx * d, y = m.y - Math.cos(a) * m.len, z = m.z + nz * d
    out.push([x, y, z, x, y, z, m.r])
  }
  // Goes around in a circle, or across when it is flat.
  else if (m.kind === 'walk') { const u = Math.cos(f) * m.far * m.flat, v = Math.sin(f) * m.far, c = Math.cos(m.a), n = Math.sin(m.a), x = m.x + c * u - n * v, z = m.z + n * u + c * v; out.push([x, m.y, z, x, m.y, z, m.r]) }
  // A bar across the lane that goes up and down again.
  else if (m.kind === 'lift') { const u = clamp(Math.sin(f) * 1.7 + .5, 0, 1), y = m.y + u * u * (3 - 2 * u) * .4, nx = -Math.sin(m.a), nz = Math.cos(m.a); out.push([m.x - nx * m.len, y, m.z - nz * m.len, m.x + nx * m.len, y, m.z + nz * m.len, m.r]) }
  // Comes out of a wall, along its own heading, and goes back.
  else if (m.kind === 'ram') { const u = clamp(Math.sin(f) * 1.6 + .5, 0, 1), d = u * u * (3 - 2 * u) * m.len - m.r, c = Math.cos(m.a), n = Math.sin(m.a); out.push([m.x + c * (d - m.len), m.y, m.z + n * (d - m.len), m.x + c * d, m.y, m.z + n * d, m.r]) }
  // Comes out of the ground and goes back.
  else if (m.kind === 'pop') { const u = clamp(Math.sin(f) * 1.6 + .5, 0, 1), y = m.y - m.r - .03 + u * u * (3 - 2 * u) * (.2 + m.r * .5); out.push([m.x, y - .4, m.z, m.x, y, m.z, m.r]) }
  return out
}
// How far from its middle a mover gets, and after what time it is back.
export const reach = m => (m.kind === 'slide' ? m.far + m.len : m.kind === 'walk' ? m.far : m.len) + m.r
export const period = m => TAU / Math.abs(m.w) / (m.arms || 1)

// ---- tracks

// A channel through the air with a lip on both sides: a loop, or a rail over a
// gap. It is only a surface: the ball has to press on it to stay on it. pts:
// places of the middle of a ball that lies on it, ups: which way is away from it
// there, w: from its middle to a lip.
export const LIP = .07
export function track(pts, ups, o = {}) {
  const n = pts.length, dirs = [], sides = [], tops = []
  let long = 0
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], d = [0, 1, 2].map(j => b[j] - a[j]), l = len(...d), u = ups[i]
    if (i) long += len(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2])
    for (let j = 0; j < 3; j++) d[j] /= l
    // Upright on the way it goes.
    const k = u[0] * d[0] + u[1] * d[1] + u[2] * d[2], t = u.map((v, j) => v - d[j] * k), m = len(...t); for (let j = 0; j < 3; j++) t[j] /= m
    dirs.push(d); tops.push(t); sides.push([d[1] * t[2] - d[2] * t[1], d[2] * t[0] - d[0] * t[2], d[0] * t[1] - d[1] * t[0]])
  }
  const w = o.w || .11, box = [0, 1, 2].flatMap(j => [Math.min(...pts.map(p => p[j])) - w - .15, Math.max(...pts.map(p => p[j])) + w + .15])
  return { pts, ups: tops, sides, long, gap: Math.max(...pts.slice(1).map((p, i) => len(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2]))), box, w, loop: 0, ...o }
}
// Where a place is on a track: h over it, t to its side, n and m those two
// directions. The nearest part counts, as a loop passes close to itself.
export function on(k, x, y, z, out) {
  const { pts, ups, sides, box: b } = k
  if (x < b[0] || x > b[1] || y < b[2] || y > b[3] || z < b[4] || z > b[5]) return false
  let best = 1e9
  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i], q = pts[i + 1], ax = x - p[0], ay = y - p[1], az = z - p[2]
    const far = ax * ax + ay * ay + az * az
    // From far away the next ones cannot be near either.
    if (far > .09) { i += Math.max(0, (Math.sqrt(far) - .3) / k.gap - 1 | 0); continue }
    const ex = q[0] - p[0], ey = q[1] - p[1], ez = q[2] - p[2], u = (ax * ex + ay * ey + az * ez) / (ex * ex + ey * ey + ez * ez)
    if (u < -.12 || u > 1.12) continue
    const c = clamp(u, 0, 1), A = ups[i], B = ups[i + 1], C = sides[i], D = sides[i + 1]
    let nx = A[0] + (B[0] - A[0]) * c, ny = A[1] + (B[1] - A[1]) * c, nz = A[2] + (B[2] - A[2]) * c, mx = C[0] + (D[0] - C[0]) * c, my = C[1] + (D[1] - C[1]) * c, mz = C[2] + (D[2] - C[2]) * c
    const l = len(nx, ny, nz), m = len(mx, my, mz), dx = ax - ex * u, dy = ay - ey * u, dz = az - ez * u
    nx /= l; ny /= l; nz /= l; mx /= m; my /= m; mz /= m
    const h = dx * nx + dy * ny + dz * nz, t = dx * mx + dy * my + dz * mz
    if (Math.abs(t) > k.w || Math.abs(h) >= best || h < -BALL * 2 || h > LIP) continue
    best = Math.abs(h); out.h = h; out.t = t; out.nx = nx; out.ny = ny; out.nz = nz; out.mx = mx; out.my = my; out.mz = mz
  }
  return best < 1e9
}
