// Turns the things of a map into triangles, one list for each material. The
// light is worked out for each corner, see light.js.
import { dice } from './shared.js'

const PART = 1.7
const HOLD = { crate: 1, vent: 1, screen: 1, glow: 1, dark: 1 }
const linear = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4
const inks = {}
export const ink = c => inks[c] ??= [1, 3, 5].map(i => linear(parseInt(c.slice(i, i + 2), 16) / 255))

class Heap {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; this.mid = []; this.rim = [] }
  get n() { return this.pos.length / 3 }
  // mid: a point inside the face, that the light is measured closer to.
  corner(x, y, z, nx, ny, nz, u, v, c, mx, my, mz, rim) {
    if (rim) this.rim.push(...rim); else this.rim.push(9, 9, 9, 9)
    this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.uv.push(u, v); this.col.push(...c); this.mid.push(mx, my, mz)
    return this.n - 1
  }
}

// A flat piece at o with sides a and b, divided so that light can change on it.
function sheet(h, o, a, b, n, c, uv, part = PART, on) {
  const la = Math.hypot(...a), lb = Math.hypot(...b)
  // The edge of something that is painted on is not seen.
  if (la < .014 || lb < .014) return
  const p = Math.max(1, Math.round(la / part)), q = Math.max(1, Math.round(lb / part)), at = h.n
  const mid = [0, 1, 2].map(i => o[i] + a[i] / 2 + b[i] / 2)
  // How far it is to each edge, for the lines. Not where another one goes on.
  const k = Math.max(1, .018 / (Math.min(la, lb) * .1)), goes = (u, v, s, l) => on && [.1, .5, .9].every(t => { const at = [0, 1, 2].map(i => o[i] + a[i] * (u ?? t) + b[i] * (v ?? t) + s[i] / l * .03 * (u === 0 || v === 0 ? -1 : 1)); return on(at[0] - n[0] * .03, at[1] - n[1] * .03, at[2] - n[2] * .03) && !on(at[0] + n[0] * .03, at[1] + n[1] * .03, at[2] + n[2] * .03) })
  const E = [goes(0, null, a, la), goes(1, null, a, la), goes(null, 0, b, lb), goes(null, 1, b, lb)].map(v => v ? 9 : 0)
  for (let j = 0; j <= q; j++) for (let i = 0; i <= p; i++) {
    const s = i / p, t = j / q, x = o[0] + a[0] * s + b[0] * t, y = o[1] + a[1] * s + b[1] * t, z = o[2] + a[2] * s + b[2] * t
    const [u, v] = uv(x, y, z, s, t)
    h.corner(x, y, z, ...n, u, v, c, ...mid, [E[0] + s * la * k, E[1] + (1 - s) * la * k, E[2] + t * lb * k, E[3] + (1 - t) * lb * k])
  }
  for (let j = 0; j < q; j++) for (let i = 0; i < p; i++) {
    const k = at + j * (p + 1) + i
    h.idx.push(k, k + 1, k + p + 2, k, k + p + 2, k + p + 1)
  }
}

// Two faces in the same place that look the same way would flicker, as neither is
// in front. The smaller one comes out a few millimetres. For each box: how far
// each of its sides moves, in the order of SIDES.
const SIDES = [['x1', -1, 'y', 'z'], ['x2', 1, 'y', 'z'], ['y1', -1, 'x', 'z'], ['y2', 1, 'x', 'z'], ['z1', -1, 'x', 'y'], ['z2', 1, 'x', 'y']]
export function apart(boxes) {
  const out = new Map(boxes.map(b => [b, [0, 0, 0, 0, 0, 0]]))
  SIDES.forEach(([k, , u, v], n) => {
    const U = u + '1', U2 = u + '2', V = v + '1', V2 = v + '2', l = [...boxes].sort((p, q) => p[k] - q[k]), size = b => (b[U2] - b[U]) * (b[V2] - b[V])
    for (let i = 0; i < l.length;) {
      let e = i + 1
      while (e < l.length && l[e][k] - l[e - 1][k] < .004) e++
      if (e - i > 1) {
        const same = l.slice(i, e).sort((p, q) => size(q) - size(p))
        same.forEach((b, j) => {
          let up = 0
          for (let m = 0; m < j; m++) { const a = same[m]; if (Math.min(a[U2], b[U2]) - Math.max(a[U], b[U]) > .01 && Math.min(a[V2], b[V2]) - Math.max(a[V], b[V]) > .01) up = Math.max(up, out.get(a)[n] + .005) }
          out.get(b)[n] = Math.min(.018, up)
        })
      }
      i = e
    }
  })
  return out
}

function box(h, b, c, world, o) {
  const x1 = b.x1 - o[0], x2 = b.x2 + o[1], y1 = b.y1 - o[2], y2 = b.y2 + o[3], z1 = b.z1 - o[4], z2 = b.z2 + o[5], w = x2 - x1, t = y2 - y1, d = z2 - z1, own = HOLD[b.m], part = b.far ? 60 : PART
  const side = own ? (x, y, z, s, q) => [s, q] : null
  // What no one can see is left out: faces against, or in, something solid.
  const hidden = (x, y, z) => world && covered(world, b, x, y, z)
  const e = .02
  // Tried in many places, or a roof with things at its corners would be missing.
  const four = (f, u, v) => { const n = Math.min(12, Math.ceil(u / .7) + 1), k = Math.min(12, Math.ceil(v / .7) + 1); for (let i = 0; i <= n; i++) for (let j = 0; j <= k; j++) if (!hidden(...f(.02 + .96 * i / n, .02 + .96 * j / k))) return false; return true }
  if (!four((p, q) => [x1 + w * p, y2 + e, z1 + d * q], w, d)) sheet(h, [x1, y2, z2], [w, 0, 0], [0, 0, -d], [0, 1, 0], c, side || ((x, y, z) => [x, -z]), part, world && hidden)
  if (!four((p, q) => [x1 + w * p, y1 - e, z1 + d * q], w, d)) sheet(h, [x1, y1, z1], [w, 0, 0], [0, 0, d], [0, -1, 0], c, side || ((x, y, z) => [x, z]), part, world && hidden)
  if (!four((p, q) => [x1 + w * p, y1 + t * q, z2 + e], w, t)) sheet(h, [x1, y1, z2], [w, 0, 0], [0, t, 0], [0, 0, 1], c, side || ((x, y) => [x, y]), part, world && hidden)
  if (!four((p, q) => [x1 + w * p, y1 + t * q, z1 - e], w, t)) sheet(h, [x2, y1, z1], [-w, 0, 0], [0, t, 0], [0, 0, -1], c, side || ((x, y) => [-x, y]), part, world && hidden)
  if (!four((p, q) => [x2 + e, y1 + t * p, z1 + d * q], t, d)) sheet(h, [x2, y1, z2], [0, 0, -d], [0, t, 0], [1, 0, 0], c, side || ((x, y, z) => [-z, y]), part, world && hidden)
  if (!four((p, q) => [x1 - e, y1 + t * p, z1 + d * q], t, d)) sheet(h, [x1, y1, z1], [0, 0, d], [0, t, 0], [-1, 0, 0], c, side || ((x, y, z) => [z, y]), part, world && hidden)
}
const covered = (world, self, x, y, z) => world.touch(x - .001, y - .001, z - .001, x + .001, y + .001, z + .001, b => b !== self && !b.thin && b.m && b.gate === undefined)

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }

function frame(d) {
  const s = unit(cross(d, Math.abs(d[1]) > .95 ? [1, 0, 0] : [0, 1, 0]))
  return [s, cross(s, d)]
}

function beam(h, b, c) {
  const d = sub(b.b, b.a), len = Math.hypot(...d), u = unit(d), [s, t] = frame(u), w = b.w / 2, k = b.h / 2
  const at = (p, q) => [0, 1, 2].map(i => b.a[i] + s[i] * w * p + t[i] * k * q), to = [0, 1, 2].map(i => u[i] * len)
  for (const [p, q, r, v, n] of [[1, -1, 1, 1, s], [-1, 1, -1, -1, s.map(v => -v)], [1, 1, -1, 1, t], [-1, -1, 1, -1, t.map(v => -v)]]) {
    const o = at(p, q)
    sheet(h, o, to, sub(at(r, v), o), n, c, (x, y, z, i, j) => [i * len, j * .2], 5)
  }
}

function tube(h, b, ink) {
  const d = sub(b.b, b.a), len = Math.hypot(...d), u = unit(d), [s, t] = frame(u), n = b.sides, rows = b.jag ? 1 : Math.max(1, Math.min(8, Math.round(len / 3)))
  // Jagged at the lower end, as the boughs of a fir: every other corner is further
  // in, higher up and darker, and so is the upper end, under the next ones.
  const at = h.n, slope = (b.r - b.r2) / (len || 1), wide = Math.max(1, .1 / Math.max(b.r, .01))
  // cap: both ends, none, or only the 'end'. A 'disc' is an end and nothing else.
  if (b.cap !== 'disc') for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) {
    // One with four sides lies along the walls, as what it stands on does.
    const a = (i / n + (n === 4 ? .125 : 0)) * Math.PI * 2, p = Math.cos(a), q = Math.sin(a), in_ = b.jag && !j && i % 2, k = in_ ? b.jag : j / rows, r = (b.r + (b.r2 - b.r) * k) * (in_ ? .68 : 1), c = b.jag ? ink.map(v => v * (j ? .62 : in_ ? .45 : 1.25)) : ink
    const e = [0, 1, 2].map(m => s[m] * p + t[m] * q), o = [0, 1, 2].map(m => b.a[m] + d[m] * k)
    h.corner(o[0] + e[0] * r, o[1] + e[1] * r, o[2] + e[2] * r, ...unit(e.map((v, m) => v + u[m] * slope)), i / n * Math.max(1, Math.round(b.r * 6.28)), k * len, c, o[0] + e[0] * r, o[1] + e[1] * r, o[2] + e[2] * r, b.cap && !b.jag ? [9, 9, b.cap === true ? k * len * wide : 9, (1 - k) * len * wide] : null)
  }
  if (b.cap !== 'disc') for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const k = at + j * (n + 1) + i; h.idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2) }
  const c = ink
  if (b.cap) for (const [o, r, w] of [[b.a, b.r, -1], [b.b, b.r2, 1]]) {
    if (r < .03 || w < 0 && b.cap !== true) continue
    const m = h.corner(...o, ...u.map(v => v * w), .5, .5, c, ...o, [r * wide, 9, 9, 9])
    for (let i = 0; i <= n; i++) {
      const a = i / n * Math.PI * 2, p = Math.cos(a) * r, q = Math.sin(a) * r
      h.corner(o[0] + s[0] * p + t[0] * q, o[1] + s[1] * p + t[1] * q, o[2] + s[2] * p + t[2] * q, ...u.map(v => v * w), .5 + p, .5 + q, c, ...o, [0, 9, 9, 9])
      if (i) w > 0 ? h.idx.push(m, m + i + 1, m + i) : h.idx.push(m, m + i, m + i + 1)
    }
  }
}

// Ground: rows of points, smooth all over. inks: a color for each of them.
function field(h, b, c) {
  const { field: l, inks } = b, at = h.n, w = l[0].length, p = (j, i) => l[Math.max(0, Math.min(l.length - 1, j))][Math.max(0, Math.min(w - 1, i))]
  const turned = cross(sub(p(1, 0), p(0, 0)), sub(p(0, 1), p(0, 0)))[1] < 0
  l.forEach((row, j) => row.forEach((o, i) => { let n = unit(cross(sub(p(j + 1, i), p(j - 1, i)), sub(p(j, i + 1), p(j, i - 1)))); if (n[1] < 0) n = n.map(v => -v); h.corner(...o, ...n, o[0], -o[2], inks ? inks[j][i] : c, o[0] + n[0], o[1] + n[1], o[2] + n[2]) }))
  for (let j = 0; j + 1 < l.length; j++) for (let i = 0; i + 1 < w; i++) { const a = at + j * w + i, e = a + 1, f = a + w, g = f + 1; turned ? h.idx.push(a, e, f, e, g, f) : h.idx.push(a, f, e, e, f, g) }
}

// A lump inside its box: a round one with corners cut at random. Its edges
// are worn, as those of rock and packed snow are.
function rock(h, b, c) {
  const r = dice(b.rock), N = 5, tris = [], turned = new Map(), pts = new Map(), X = (b.x1 + b.x2) / 2, Z = (b.z1 + b.z2) / 2, w = (b.x2 - b.x1) / 2, t = b.y2 - b.y1, d = (b.z2 - b.z1) / 2
  const cuts = Array.from({ length: 9 }, () => { const n = unit([r() * 2 - 1, r() * 1.3 - .3, r() * 2 - 1]); return [...n, .62 + r() * .3] })
  const at = (x, y, z) => {
    const k = `${x},${y},${z}`
    if (!pts.has(k)) {
      let p = unit([x, y, z])
      const q = Math.max(Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2]))
      p = p.map(v => v / q ** .55)
      for (const [nx, ny, nz, far] of cuts) { const o = p[0] * nx + p[1] * ny + p[2] * nz - far; if (o > 0) p = [p[0] - nx * o, p[1] - ny * o, p[2] - nz * o] }
      const s = .94 + r() * .12
      // Its lower edge is on the ground, whatever was cut off there.
      pts.set(k, [X + p[0] * w * s, y === -N ? b.y1 - .04 : b.y1 + (p[1] * s * .5 + .5) * t, Z + p[2] * d * s])
    }
    return pts.get(k)
  }
  const tri = (p, q, s) => { const n = cross(sub(q, p), sub(s, p)); tris.push([p, q, s, unit(n)]); for (const o of [p, q, s]) { const t = turned.get(o) || [0, 0, 0]; turned.set(o, t.map((v, i) => v + n[i])) } }
  const near = new Map(), key = (p, q) => p < q ? `${p}|${q}` : `${q}|${p}`, names = new Map(), name = p => { if (!names.has(p)) names.set(p, names.size); return names.get(p) }, side = (p, q) => key(name(p), name(q))
  const lines = new Set(), sharp = (p, q) => lines.has(side(p, q)) ? 0 : 9
  const put = (p, q, s, n) => {
    const a = Math.abs(n[1]) > .6 ? 0 : Math.abs(n[0]) > .6 ? 1 : 2, m = [0, 1, 2].map(i => (p[i] + q[i] + s[i]) / 3), i = h.n, v = .9 + r() * .16, k = c.map(o => o * v)
    const off = (o, a, b) => { const d = sub(b, a); return Math.hypot(...cross(sub(o, a), d)) / (Math.hypot(...d) || 1) }, e = [sharp(q, s), sharp(s, p), sharp(p, q)], far = [[e[0] + off(p, q, s), e[1], e[2], 9], [e[0], e[1] + off(q, s, p), e[2], 9], [e[0], e[1], e[2] + off(s, p, q), 9]]
    for (const [j, o] of [p, q, s].entries()) h.corner(...o, ...unit(unit(turned.get(o)).map((v, i) => v * .7 + n[i] * .3)), ...(a === 0 ? [o[0], -o[2]] : a === 1 ? [o[2], o[1]] : [o[0], o[1]]), k, ...m, far[j])
    h.idx.push(i, i + 1, i + 2)
  }
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const g = (a, e) => { const o = []; o[ax] = s * N; o[(ax + 1) % 3] = a * 2 - N; o[(ax + 2) % 3] = e * 2 - N; return at(...o) }
    if (ax === 1 && s < 0) continue
    const A = g(i, j), B = g(i + 1, j), C = g(i + 1, j + 1), D = g(i, j + 1)
    if (s > 0) { tri(A, B, C); tri(A, C, D) } else { tri(A, C, B); tri(A, D, C) }
  }
  for (const [p, q, s, n] of tris) for (const [a, b] of [[p, q], [q, s], [s, p]]) { const k = side(a, b); if (near.has(k)) near.get(k).n.push(n); else near.set(k, { a, b, n: [n] }) }
  // A line where it bends enough. Only what hangs together over some way: a stroke
  // here and there looks like a scribble.
  // A thin slab, as snow on a rock, is nothing but small bends: none there.
  if (t > Math.min(w, d) * .5) for (const [k, { n }] of near) if (n.some(p => n.some(q => p[0] * q[0] + p[1] * q[1] + p[2] * q[2] <= .8))) lines.add(k)
  const ends = () => { const m = new Map(); for (const k of lines) for (const p of [near.get(k).a, near.get(k).b]) if (m.has(p)) m.get(p).push(k); else m.set(p, [k]); return m }
  let meet = ends()
  for (const l of meet.values()) if (l.length > 2) for (const k of l) { const { a, b } = near.get(k); if (meet.get(a).length === 1 || meet.get(b).length === 1) lines.delete(k) }
  meet = ends()
  for (const seen = new Set(), long = Math.max(w, d) * 1.2; ;) {
    const from = [...lines].find(k => !seen.has(k))
    if (!from) break
    const chain = [from]; seen.add(from)
    let sum = 0
    for (const k of chain) { const { a, b } = near.get(k); sum += Math.hypot(...sub(a, b)); for (const p of [a, b]) for (const o of meet.get(p)) if (!seen.has(o)) { seen.add(o); chain.push(o) } }
    if (sum < long) for (const k of chain) lines.delete(k)
  }
  for (const t of tris) put(...t)
}

// A part of a tube, seen from one side only: a roof, or the skin of a plane with
// room for a door. from and to are in turns: 0 is level, .25 straight up. inner:
// it is seen from within.
function shell(h, b, c) {
  const d = sub(b.b, b.a), len = Math.hypot(...d), u = unit(d), [s, t] = frame(u), turn = b.to - b.from, n = Math.max(2, Math.ceil(b.sides * turn)), rows = Math.max(1, Math.round(len / 2.6)), at = h.n, w = b.inner ? -1 : 1, slope = (b.r - b.r2) / (len || 1), arc = turn * 6.283 * b.r, open = turn < .999
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) {
    const a = (b.from + turn * i / n) * Math.PI * 2, p = Math.cos(a), q = Math.sin(a), k = j / rows, r = b.r + (b.r2 - b.r) * k, e = [0, 1, 2].map(m => s[m] * p + t[m] * q), o = [0, 1, 2].map(m => b.a[m] + d[m] * k + e[m] * r)
    h.corner(...o, ...unit(e.map((v, m) => (v + u[m] * slope) * w)), arc * i / n, k * len, c, ...o, b.edge === false ? null : [open ? arc * i / n : 9, open ? arc * (1 - i / n) : 9, 9, 9])
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const k = at + j * (n + 1) + i, m = k + n + 1; w > 0 ? h.idx.push(k, m, k + 1, k + 1, m, m + 1) : h.idx.push(k, k + 1, m, k + 1, m + 1, m) }
}

// What is between two outlines with as many corners each, both of them flat and
// without dents: wings, fins, glass that leans, a box with a corner cut off.
function hull(h, b, c) {
  const n = b.a.length, all = [...b.a, ...b.b], mid = [0, 1, 2].map(i => all.reduce((v, p) => v + p[i], 0) / all.length)
  const face = l => {
    let q = [0, 0, 0]
    for (let i = 1; i + 1 < l.length; i++) q = cross(sub(l[i], l[0]), sub(l[i + 1], l[0])).map((v, m) => v + q[m])
    if (Math.hypot(...q) < 1e-5) return
    let m = unit(q); const o = [0, 1, 2].map(i => l.reduce((v, p) => v + p[i], 0) / l.length)
    if (m[0] * (o[0] - mid[0]) + m[1] * (o[1] - mid[1]) + m[2] * (o[2] - mid[2]) < 0) { l = [...l].reverse(); m = m.map(v => -v) }
    const ax = Math.abs(m[1]) > .6 ? [0, 2] : Math.abs(m[0]) > .6 ? [2, 1] : [0, 1], uv = p => [p[ax[0]], p[ax[1]]], rim = p => l.length === 4 ? l.map((s, i) => { const e = sub(l[(i + 1) % 4], s); return Math.hypot(...cross(sub(p, s), e)) / (Math.hypot(...e) || 1) || 0 }) : null
    if (l.length === 4) { const k = h.n; for (const p of l) h.corner(...p, ...m, ...uv(p), c, ...o, rim(p)); h.idx.push(k, k + 1, k + 2, k, k + 2, k + 3); return }
    // From the middle, with a line all around.
    const k = h.corner(...o, ...m, ...uv(o), c, ...o, [Math.min(...l.map((s, i) => { const e = sub(l[(i + 1) % l.length], s); return Math.hypot(...cross(sub(o, s), e)) / Math.hypot(...e) })), 9, 9, 9])
    for (const p of l) h.corner(...p, ...m, ...uv(p), c, ...o, [0, 9, 9, 9])
    for (let i = 0; i < l.length; i++) h.idx.push(k, k + 1 + i, k + 1 + (i + 1) % l.length)
  }
  face(b.a); face(b.b)
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; face([b.a[i], b.a[j], b.b[j], b.b[i]]) }
}

// A filled bag, l and w half as long and wide, turned by a, that sags over what is
// under it: smooth, darker towards its foot, and a line only there.
const SAG = [[0, .15, -.5], [.4, 0, .1], [.9, .2, 1]], ROUND = 8
function sack(h, b, c) {
  const at = h.n, { x, y, z, l, w, t } = b, cos = Math.cos(b.a), sin = Math.sin(b.a), least = Math.min(l, w), bend = v => Math.sign(v) * Math.abs(v) ** .55
  const put = (u, v, k, nu, nv, up, dark, rim, i) => { const n = unit([nu * cos + nv * sin, up, nv * cos - nu * sin]), p = [x + u * cos + v * sin, y + k * t, z + v * cos - u * sin]; h.corner(...p, ...n, u + i, v + k * t, c.map(e => e * dark), ...p, [rim, 9, 9, 9]) }
  for (const [k, inset, up] of SAG) for (let i = 0; i <= ROUND; i++) {
    const a = (i + .5) / ROUND * 6.2832, p = Math.cos(a), q = Math.sin(a)
    put(bend(p) * (l - inset * least), bend(q) * (w - inset * least), k, p, q, up, .5 + .5 * Math.min(1, k * 1.5), k * t, 0)
  }
  for (let j = 0; j + 1 < SAG.length; j++) for (let i = 0; i < ROUND; i++) { const k = at + j * (ROUND + 1) + i; h.idx.push(k, k + ROUND + 1, k + 1, k + 1, k + ROUND + 1, k + ROUND + 2) }
  const top = at + (SAG.length - 1) * (ROUND + 1), m = h.n
  put(0, 0, 1.03, 0, 0, 1, 1, 9, 0)
  for (let i = 0; i < ROUND; i++) h.idx.push(m, top + i + 1, top + i)
}

// { material: { pos, nor, uv, col, idx, mid } }
export function shapes(map, world) {
  const out = {}, moved = apart(map.looks.filter(l => !l.rock && !l.tube && !l.beam && !l.shell && !l.hull && !l.sack && !l.field))
  for (const l of map.looks) {
    const h = out[l.gate === undefined ? l.m : `${l.m}#${l.gate}`] ??= new Heap(), c = ink(l.c || '#ffffff')
    if (l.rock) rock(h, l, c)
    else if (l.tube) tube(h, l, c)
    else if (l.beam) beam(h, l, c)
    else if (l.shell) shell(h, l, c)
    else if (l.hull) hull(h, l, c)
    else if (l.sack) sack(h, l, c)
    else if (l.field) field(h, l, c)
    else box(h, l, c, world, moved.get(l))
  }
  return out
}
