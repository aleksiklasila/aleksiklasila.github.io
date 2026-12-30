// Solids with sharp or round edges, put together to one shape: guns, belts, teeth.
import { BufferGeometry, BufferAttribute, Mesh, Vector3 } from './lib/three.js'
import { ink } from './mesh.js'
import { flat } from './sculpt.js'

// How much a color shines: { color: 0 to 1 }.
export const GLOSS = {}

// Collects solids into one geometry with a color on each corner.
export class Clay {
  constructor() { this.p = []; this.n = []; this.c = []; this.g = []; this.i = [] }
  add(pos, nor, idx, color, m) {
    const at = this.p.length / 3, c = typeof color === 'string' ? ink(color) : color, shine = GLOSS[color] ?? .12
    for (let k = 0; k < pos.length; k += 3) { const [x, y, z] = m(pos[k], pos[k + 1], pos[k + 2], true), [a, b, d] = m(nor[k], nor[k + 1], nor[k + 2], false); this.p.push(x, y, z); const l = Math.hypot(a, b, d) || 1; this.n.push(a / l, b / l, d / l); this.c.push(...c); this.g.push(shine) }
    for (const v of idx) this.i.push(at + v)
    return this
  }
  // A box with cut edges, turned by rx, ry, rz around its middle.
  box(x, y, z, w, h, d, color, { rx = 0, ry = 0, rz = 0, cut = .12, top = 1 } = {}) {
    const p = [], n = [], idx = [], e = Math.min(w, h, d) * cut, W = w / 2, H = h / 2, D = d / 2
    const quad = (a, b, c, q, m) => { const at = p.length / 3; for (const v of [a, b, c, q]) { p.push(v[0] * (v[1] > 0 ? top : 1), v[1], v[2]); n.push(...m) } idx.push(at, at + 1, at + 2, at, at + 2, at + 3) }
    const face = (ax, s) => { // the six flat sides
      const u = (ax + 1) % 3, v = (ax + 2) % 3, S = [W, H, D], mk = (a, b) => { const o = []; o[ax] = s * S[ax]; o[u] = a * (S[u] - e); o[v] = b * (S[v] - e); return o }, m = [0, 0, 0]; m[ax] = s
      s > 0 ? quad(mk(-1, -1), mk(1, -1), mk(1, 1), mk(-1, 1), m) : quad(mk(-1, 1), mk(1, 1), mk(1, -1), mk(-1, -1), m)
    }
    for (let a = 0; a < 3; a++) { face(a, 1); face(a, -1) }
    for (let ax = 0; ax < 3; ax++) { // the twelve cut edges
      const u = (ax + 1) % 3, v = (ax + 2) % 3, S = [W, H, D]
      for (const s of [-1, 1]) for (const t of [-1, 1]) {
        const mk = (k, onU) => { const o = []; o[ax] = k * (S[ax] - e); o[u] = s * (S[u] - (onU ? 0 : e)); o[v] = t * (S[v] - (onU ? e : 0)); return o }, m = [0, 0, 0]; m[u] = s; m[v] = t
        s * t > 0 ? quad(mk(-1, true), mk(1, true), mk(1, false), mk(-1, false), m) : quad(mk(-1, false), mk(1, false), mk(1, true), mk(-1, true), m)
      }
    }
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) { // and the eight corners
      const at = p.length / 3, k = b > 0 ? top : 1
      p.push(a * W * k, b * (H - e), c * (D - e), a * (W - e) * k, b * H, c * (D - e), a * (W - e) * k, b * (H - e), c * D)
      for (let i = 0; i < 3; i++) n.push(a, b, c)
      idx.push(at, at + 1, at + 2)
    }
    // Edges may face the wrong way around, so make sure.
    fix(p, n, idx)
    return this.add(p, n, idx, color, spin(x, y, z, rx, ry, rz))
  }
  // A flat piece cut out along a line of [z, y], as wide as w, with its edges taken
  // off. That is how most parts of a gun are made.
  side(line, w, color, { x = 0, cut = .003 } = {}) {
    const n = line.length, area = line.reduce((a, [z, y], i) => { const [p, q] = line[(i + 1) % n]; return a + z * q - p * y }, 0), l = area < 0 ? [...line].reverse() : line, W = w / 2, e = Math.min(cut, W * .6)
    // Each corner a bit further in.
    const out = l.map(([z, y], i) => { const [az, ay] = l[(i + n - 1) % n], [bz, by] = l[(i + 1) % n], p = nor([z - az, y - ay]), q = nor([bz - z, by - y]), t = nor([-p[1] - q[1], p[0] + q[0]]), k = e / Math.max(.45, t[0] * -p[1] + t[1] * p[0]); return [z + t[0] * k, y + t[1] * k] })
    const P = [], N = [], I = [], quad = (a, b, c, d, m) => { const at = P.length / 3; for (const v of [a, b, c, d]) { P.push(...v); N.push(...m) } I.push(at, at + 1, at + 2, at, at + 2, at + 3) }
    const tri = ears(out)
    for (const s of [-1, 1]) {
      const at = P.length / 3
      for (const [z, y] of out) { P.push(s * W, y, z); N.push(s, 0, 0) }
      for (const t of tri) I.push(...t.map(v => at + v))
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, [az, ay] = l[i], [bz, by] = l[j], d = nor([bz - az, by - ay]); quad([s * W, out[i][1], out[i][0]], [s * W, out[j][1], out[j][0]], [s * (W - e), by, bz], [s * (W - e), ay, az], [s, -d[0], d[1]]) }
    }
    for (let i = 0; i < n; i++) { const [az, ay] = l[i], [bz, by] = l[(i + 1) % n], d = nor([bz - az, by - ay]); quad([-W + e, ay, az], [-W + e, by, bz], [W - e, by, bz], [W - e, ay, az], [0, -d[0], d[1]]) }
    fix(P, N, I)
    return this.add(P, N, I, color, (a, b, c) => [a + x, b, c])
  }
  // A rail with teeth, to put things on.
  rail(z1, z2, y, w, color, up = 1) {
    const l = [[z1, y - .004 * up]], n = Math.round((z2 - z1) / .02), s = (z2 - z1) / n
    for (let i = 0; i < n; i++) { const a = z1 + i * s; l.push([a, y + .005 * up], [a + s * .55, y + .005 * up], [a + s * .55, y + .001 * up], [a + s, y + .001 * up]) }
    l.push([z2, y - .004 * up])
    return this.side(l, w, color, { cut: .001 })
  }
  // What one looks through: open in the middle.
  ring(y, z, deep, r, color) {
    for (const s of [-1, 1]) this.box(s * r, y, z, .007, r * 2, deep, color)
    return this.box(0, y - r, z, r * 2, .008, deep, color).box(0, y + r, z, r * 2, .007, deep, color)
  }
  // Round, along z.
  rod(x, y, z, r, len, color, { r2 = r, sides = 10, rx = 0, ry = 0, rz = 0 } = {}) {
    const p = [], n = [], idx = [], L = len / 2
    for (const [zz, rr] of [[-L, r2], [L, r]]) for (let i = 0; i <= sides; i++) { const a = i / sides * 6.28319; p.push(Math.cos(a) * rr, Math.sin(a) * rr, zz); n.push(Math.cos(a), Math.sin(a), (r - r2) / len * -1) }
    for (let i = 0; i < sides; i++) idx.push(i, i + 1, i + sides + 2, i, i + sides + 2, i + sides + 1)
    for (const [zz, rr, s] of [[-L, r2, -1], [L, r, 1]]) { const m = p.length / 3; p.push(0, 0, zz); n.push(0, 0, s); for (let i = 0; i <= sides; i++) { const a = i / sides * 6.28319; p.push(Math.cos(a) * rr, Math.sin(a) * rr, zz); n.push(0, 0, s); if (i) idx.push(m, m + i, m + i + 1) } }
    fix(p, n, idx)
    return this.add(p, n, idx, color, spin(x, y, z, rx, ry, rz))
  }
  // From one point to another, with round ends: arms and legs.
  limb(a, b, r, r2, color, sides = 8) {
    const p = [], n = [], idx = [], d = b.map((v, i) => v - a[i]), len = Math.hypot(...d), u = d.map(v => v / len)
    const h = Math.abs(u[1]) > .9 ? [1, 0, 0] : [0, 1, 0], s = nor([u[1] * h[2] - u[2] * h[1], u[2] * h[0] - u[0] * h[2], u[0] * h[1] - u[1] * h[0]]), t = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]]
    const rings = [[-r * .95, .3 * r, -.9], [-r * .6, r * .8, -.5], [0, r, 0], [len, r2, 0], [len + r2 * .6, r2 * .8, .5], [len + r2 * .95, r2 * .3, .9]]
    for (const [k, rr, lean] of rings) for (let i = 0; i <= sides; i++) { const q = i / sides * 6.28319, c = Math.cos(q), e = Math.sin(q); for (let j = 0; j < 3; j++) p.push(a[j] + u[j] * k + (s[j] * c + t[j] * e) * rr); for (let j = 0; j < 3; j++) n.push(s[j] * c + t[j] * e + u[j] * lean) }
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < sides; i++) { const k = j * (sides + 1) + i; idx.push(k, k + 1, k + sides + 2, k, k + sides + 2, k + sides + 1) }
    fix(p, n, idx)
    return this.add(p, n, idx, color, (x, y, z) => [x, y, z])
  }
  // Something between a ball and a box.
  lump(x, y, z, w, h, d, color, { soft = .55, rx = 0, ry = 0, rz = 0, from = 0 } = {}) {
    const p = [], n = [], idx = [], A = 14, B = 9, f = (v, e) => Math.sign(v) * Math.abs(v) ** e
    for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) {
      const v = (from + (1 - from) * j / B - .5) * Math.PI, u = i / A * Math.PI * 2, cv = Math.cos(v), sv = Math.sin(v), cu = Math.cos(u), su = Math.sin(u)
      p.push(f(cv, soft) * f(cu, soft) * w / 2, f(sv, soft) * h / 2, f(cv, soft) * f(su, soft) * d / 2)
      n.push(f(cv, 2 - soft) * f(cu, 2 - soft) / w, f(sv, 2 - soft) / h, f(cv, 2 - soft) * f(su, 2 - soft) / d)
    }
    for (let k = 0; k < n.length; k += 3) { const l = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1; n[k] /= l; n[k + 1] /= l; n[k + 2] /= l }
    for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const k = j * (A + 1) + i; idx.push(k, k + 1, k + A + 2, k, k + A + 2, k + A + 1) }
    fix(p, n, idx)
    return this.add(p, n, idx, color, spin(x, y, z, rx, ry, rz))
  }
  done() {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.c), 3))
    const f = new Float32Array(this.g.length * 4)
    this.g.forEach((v, i) => { const [a, b] = flat(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]); f[i * 4] = a * 2.2; f[i * 4 + 1] = b * 2.2; f[i * 4 + 3] = v })
    g.setAttribute('feel', new BufferAttribute(f, 4))
    g.setIndex(this.i)
    return g
  }
}
const nor = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }
function spin(x, y, z, rx, ry, rz) {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz)
  return (a, b, c, move) => {
    let t = a * cz - b * sz; b = a * sz + b * cz; a = t
    t = b * cx - c * sx; c = b * sx + c * cx; b = t
    t = a * cy + c * sy; c = -a * sy + c * cy; a = t
    return move ? [a + x, b + y, c + z] : [a, b, c]
  }
}
// The triangles of a flat shape: one corner after the other is cut off that has
// nothing else in it.
function ears(l) {
  const at = l.map((_, i) => i), out = [], turn = (a, b, c) => (l[b][0] - l[a][0]) * (l[c][1] - l[a][1]) - (l[b][1] - l[a][1]) * (l[c][0] - l[a][0])
  while (at.length > 3) {
    const n = at.length
    let k = at.findIndex((b, i) => { const a = at[(i + n - 1) % n], c = at[(i + 1) % n]; return turn(a, b, c) > 1e-12 && !at.some(p => p !== a && p !== b && p !== c && turn(a, b, p) >= 0 && turn(b, c, p) >= 0 && turn(c, a, p) >= 0) })
    if (k < 0) k = 0
    out.push([at[(k + n - 1) % n], at[k], at[(k + 1) % n]])
    at.splice(k, 1)
  }
  return [...out, at]
}
// Turns every triangle to the side that its corners face.
function fix(p, n, idx) {
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
    const d = (uy * vz - uz * vy) * (n[a] + n[b] + n[c]) + (uz * vx - ux * vz) * (n[a + 1] + n[b + 1] + n[c + 1]) + (ux * vy - uy * vx) * (n[a + 2] + n[b + 2] + n[c + 2])
    if (d < 0) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t }
  }
}

// Many still meshes as one: all of them in the group, where they are now.
export function melt(group, material) {
  group.updateMatrixWorld(true)
  const list = []
  group.traverse(m => { if (m.isMesh) list.push(m) })
  const n = list.reduce((k, m) => k + m.geometry.attributes.position.count, 0), inks = list.some(m => m.geometry.attributes.color), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = inks && new Float32Array(n * 3), idx = [], v = new Vector3()
  let at = 0
  for (const { geometry: g, matrixWorld: w } of list) {
    const p = g.attributes.position, q = g.attributes.normal
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(w).toArray(pos, (at + i) * 3); v.fromBufferAttribute(q, i).transformDirection(w).toArray(nor, (at + i) * 3) }
    if (inks) col.set(g.attributes.color.array, at * 3)
    for (const i of g.index.array) idx.push(at + i)
    at += p.count
    g.dispose()
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3))
  if (inks) g.setAttribute('color', new BufferAttribute(col, 3))
  g.setIndex(idx)
  return new Mesh(g, material)
}
