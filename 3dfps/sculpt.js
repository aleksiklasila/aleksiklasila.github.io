// A tool to make bodies from soft forms that grow into each other, as one would
// with clay. Every form is a distance to its surface. They are added up on a grid,
// and a skin is laid around the result. Soldiers, the dead and hands are made of it.
import { BufferGeometry, BufferAttribute } from './lib/three.js'
import { ink } from './mesh.js'

const clamp = (v, a, b) => v < a ? a : v > b ? b : v
export const ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296 }
// Soft chance in space, from 0 to 1.
export function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z)
  let a = x - i, b = y - j, c = z - k
  a *= a * (3 - 2 * a); b *= b * (3 - 2 * b); c *= c * (3 - 2 * c)
  const m = (p, q, t) => p + (q - p) * t
  return m(m(m(hash(i, j, k), hash(i + 1, j, k), a), m(hash(i, j + 1, k), hash(i + 1, j + 1, k), a), b), m(m(hash(i, j, k + 1), hash(i + 1, j, k + 1), a), m(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), a), b), c)
}
// The way that folds in cloth go: across a limb, sharper on the outside.
export const folds = (x, y, z, s = 1) => { const n = noise(x * 7 + y * 5 + s * 9, y * 19 + x * 6, z * 7 + s * 3), m = noise(x * 13 + s, y * 9 - x * 11, z * 13); return Math.abs(n - .5) * 1.5 + m * .4 - .45 }

function turned(rx = 0, ry = 0, rz = 0) {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz)
  // The other way around: from the world into the form.
  return [cy * cz, cz * sx * sy + cx * sz, sx * sz - cx * cz * sy, -cy * sz, cx * cz - sx * sy * sz, cz * sx + cx * sy * sz, sy, -cy * sx, cx * cy]
}

// One piece of a body: everything in it grows together. Another piece only goes
// through it, which leaves a sharp line: a vest over a shirt.
export class Form {
  // size: how fine, in metres. k: how softly forms grow together. color: when a
  // form has none of its own. gloss: how much it shines. grime: how dirty below.
  constructor(size, o = {}) { Object.assign(this, { size, k: .03, color: '#888888', gloss: .1, tag: 'body', stain: 0, ...o }); this.forms = [] }
  put(f, x1, y1, z1, x2, y2, z2, o) {
    const c = o.color || this.color
    this.forms.push({ f, box: [x1, y1, z1, x2, y2, z2], k: o.k ?? this.k, cut: !!o.cut, ink: typeof c === 'string' ? ink(c) : c, gloss: o.gloss ?? this.gloss, stain: o.stain ?? this.stain, tag: o.tag || this.tag, side: o.side ?? 0, soft: o.soft ?? .012 })
    return this
  }
  // From a to b, from one thickness to another: limbs, necks, fingers.
  limb(a, b, r, r2, o = {}) {
    const [ax, ay, az] = a, dx = b[0] - ax, dy = b[1] - ay, dz = b[2] - az, l = dx * dx + dy * dy + dz * dz || 1e-9, m = Math.max(r, r2)
    // flat: thinner in one direction, as an underarm or a hand is.
    const f = (x, y, z) => { x -= ax; y -= ay; z -= az; const t = clamp((x * dx + y * dy + z * dz) / l, 0, 1); return Math.hypot(x - dx * t, y - dy * t, z - dz * t) - r - (r2 - r) * t }
    return this.put(f, Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.min(a[2], b[2]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m, Math.max(a[2], b[2]) + m, o)
  }
  // An egg with three half sizes.
  egg(x0, y0, z0, a, b, c, o = {}) {
    const m = turned(o.rx, o.ry, o.rz), R = Math.max(a, b, c), least = Math.min(a, b, c), r = o.rx || o.ry || o.rz ? [R, R, R] : [a, b, c]
    const f = (x, y, z) => { x -= x0; y -= y0; z -= z0; const p = m[0] * x + m[1] * y + m[2] * z, q = m[3] * x + m[4] * y + m[5] * z, s = m[6] * x + m[7] * y + m[8] * z, k = Math.hypot(p / a, q / b, s / c), g = Math.hypot(p / (a * a), q / (b * b), s / (c * c)); return g < 1e-6 ? -least : k * (k - 1) / g }
    return this.put(f, x0 - r[0], y0 - r[1], z0 - r[2], x0 + r[0], y0 + r[1], z0 + r[2], o)
  }
  // A box with half sizes and round edges.
  slab(x0, y0, z0, a, b, c, round, o = {}) {
    const m = turned(o.rx, o.ry, o.rz), R = Math.hypot(a, b, c), r = o.rx || o.ry || o.rz ? [R, R, R] : [a, b, c]
    const f = (x, y, z) => { x -= x0; y -= y0; z -= z0; const p = Math.abs(m[0] * x + m[1] * y + m[2] * z) - a + round, q = Math.abs(m[3] * x + m[4] * y + m[5] * z) - b + round, s = Math.abs(m[6] * x + m[7] * y + m[8] * z) - c + round; return Math.hypot(Math.max(p, 0), Math.max(q, 0), Math.max(s, 0)) + Math.min(0, Math.max(p, q, s)) - round }
    return this.put(f, x0 - r[0], y0 - r[1], z0 - r[2], x0 + r[0], y0 + r[1], z0 + r[2], o)
  }
  // The same on both sides: f(s) with s = -1 and 1.
  both(f) { f(-1); f(1); return this }

  // bump(x, y, z): how far the skin goes in there. paint(x, y, z, ink, n): colors
  // one point, in place.
  skin(out, rig, coarse = 1) {
    const h = this.size * coarse, pad = .05, solid = this.forms.filter(f => !f.cut)
    const lo = [0, 1, 2].map(i => Math.min(...solid.map(f => f.box[i])) - h * 2.5), hi = [0, 1, 2].map(i => Math.max(...solid.map(f => f.box[i + 3])) + h * 2.5)
    const [X, Y, Z] = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1), XY = X * Y, d = new Float32Array(XY * Z).fill(9)
    for (const { f, box, k, cut } of this.forms) {
      const m = Math.max(k, pad), a = [0, 1, 2].map(i => Math.max(0, Math.floor((box[i] - m - lo[i]) / h))), b = [0, 1, 2].map(i => Math.min([X, Y, Z][i] - 1, Math.ceil((box[i + 3] + m - lo[i]) / h)))
      for (let z = a[2]; z <= b[2]; z++) for (let y = a[1]; y <= b[1]; y++) for (let x = a[0], i = z * XY + y * X + x; x <= b[0]; x++, i++) {
        const v = cut ? -f(lo[0] + x * h, lo[1] + y * h, lo[2] + z * h) : f(lo[0] + x * h, lo[1] + y * h, lo[2] + z * h), o = d[i]
        if (cut) { const t = k ? Math.max(k - Math.abs(o - v), 0) / k : 0; d[i] = Math.max(o, v) + t * t * k * .25 } else { const t = k ? Math.max(k - Math.abs(o - v), 0) / k : 0; d[i] = Math.min(o, v) - t * t * k * .25 }
      }
    }
    if (this.bump) for (let i = 0, z = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++, i++) if (Math.abs(d[i]) < h * 2.5) d[i] += this.bump(lo[0] + x * h, lo[1] + y * h, lo[2] + z * h)
    // A corner in each cell that the surface goes through, in the middle of where
    // it cuts the edges.
    const at = new Int32Array(XY * Z).fill(-1), P = [], c = new Float32Array(8), dist = (x, y, z) => {
      x = (x - lo[0]) / h; y = (y - lo[1]) / h; z = (z - lo[2]) / h
      const i = clamp(Math.floor(x), 0, X - 2), j = clamp(Math.floor(y), 0, Y - 2), k = clamp(Math.floor(z), 0, Z - 2), a = clamp(x - i, 0, 1), b = clamp(y - j, 0, 1), e = clamp(z - k, 0, 1), o = k * XY + j * X + i
      const m = (p, q, t) => p + (q - p) * t
      return m(m(m(d[o], d[o + 1], a), m(d[o + X], d[o + X + 1], a), b), m(m(d[o + XY], d[o + XY + 1], a), m(d[o + XY + X], d[o + XY + X + 1], a), b), e)
    }
    for (let z = 0; z < Z - 1; z++) for (let y = 0; y < Y - 1; y++) for (let x = 0; x < X - 1; x++) {
      const o = z * XY + y * X + x
      let n = 0
      for (let i = 0; i < 8; i++) if ((c[i] = d[o + (i & 1) + (i >> 1 & 1) * X + (i >> 2) * XY]) < 0) n++
      if (!n || n === 8) continue
      let sx = 0, sy = 0, sz = 0, m = 0
      for (let i = 0; i < 8; i++) for (const bit of [1, 2, 4]) {
        const j = i | bit
        if (i & bit || c[i] < 0 === c[j] < 0) continue
        const t = c[i] / (c[i] - c[j])
        sx += (i & 1) + (bit === 1 ? t : 0); sy += (i >> 1 & 1) + (bit === 2 ? t : 0); sz += (i >> 2) + (bit === 4 ? t : 0); m++
      }
      at[o] = P.length / 3
      P.push(lo[0] + (x + sx / m) * h, lo[1] + (y + sy / m) * h, lo[2] + (z + sz / m) * h)
    }
    const base = out.p.length / 3, idx = out.i
    for (let z = 1; z < Z - 1; z++) for (let y = 1; y < Y - 1; y++) for (let x = 1; x < X - 1; x++) {
      const o = z * XY + y * X + x, s = d[o] < 0
      for (const [step, u, v] of [[1, X, XY], [X, XY, 1], [XY, 1, X]]) {
        if (d[o + step] < 0 === s) continue
        const a = at[o - u - v], b = at[o - v], e = at[o], f = at[o - u]
        if (a < 0 || b < 0 || e < 0 || f < 0) continue
        if (s) idx.push(base + a, base + b, base + e, base + a, base + e, base + f)
        else idx.push(base + a, base + e, base + b, base + a, base + f, base + e)
      }
    }
    // Its light comes from the shape itself, not from the grid: so few corners do.
    const exact = (x, y, z) => {
      let o = 9
      for (const { f, box: b, k, cut } of this.forms) {
        if (x < b[0] - k || x > b[3] + k || y < b[1] - k || y > b[4] + k || z < b[2] - k || z > b[5] + k) continue
        const v = cut ? -f(x, y, z) : f(x, y, z), t = k ? Math.max(k - Math.abs(o - v), 0) / k : 0
        o = cut ? Math.max(o, v) + t * t * k * .25 : Math.min(o, v) - t * t * k * .25
      }
      return this.bump ? o + this.bump(x, y, z) : o
    }
    out.solid?.push({ exact, lo, hi, from: base, to: base + P.length / 3 })
    const e = Math.min(h * .45, .007)
    for (let i = 0; i < P.length; i += 3) {
      let x = P[i], y = P[i + 1], z = P[i + 2]
      const p = exact(x + e, y - e, z - e), q = exact(x - e, y - e, z + e), r = exact(x - e, y + e, z - e), t = exact(x + e, y + e, z + e)
      let nx = p - q - r + t, ny = -p - q + r + t, nz = -p + q - r + t, l = Math.hypot(nx, ny, nz) || 1
      nx /= l; ny /= l; nz /= l
      const off = clamp((p + q + r + t) / 4, -h * .45, h * .45)
      x -= nx * off; y -= ny * off; z -= nz * off
      let near = null, best = 9, sum = 0
      const col = [0, 0, 0]
      let gloss = 0, stain = 0
      for (const f of solid) { const b = f.box; if (x < b[0] - .05 || x > b[3] + .05 || y < b[1] - .05 || y > b[4] + .05 || z < b[2] - .05 || z > b[5] + .05) { f.d = 9; continue } f.d = f.f(x, y, z); if (f.d < best) { best = f.d; near = f } }
      near ||= solid[0]
      for (const f of solid) { const w = 1 - (f.d - best) / f.soft; if (w > 0) { sum += w; for (let j = 0; j < 3; j++) col[j] += f.ink[j] * w; gloss += f.gloss * w; stain += f.stain * w } }
      for (let j = 0; j < 3; j++) col[j] /= sum || 1
      const what = { ink: col, gloss: gloss / (sum || 1), stain: stain / (sum || 1) }
      // Dark where little light gets to.
      const open = clamp(dist(x + nx * .03, y + ny * .03, z + nz * .03) / .03, 0, 1) * .6 + clamp(dist(x + nx * .07, y + ny * .07, z + nz * .07) / .07, 0, 1) * .4
      this.paint?.(x, y, z, what, [nx, ny, nz])
      const v = .45 + .55 * Math.min(1, open * 1.1)
      out.p.push(x, y, z); out.n.push(nx, ny, nz); out.c.push(col[0] * v, col[1] * v, col[2] * v)
      out.m.push(...flat(x, y, z), what.stain, what.gloss)
      out.b.push(...rig(x, y, z, near))
    }
    return out
  }
}
// Where on the picture of cloth and dirt a point is: from the side that suits all.
export const flat = (x, y, z) => [(x + z * .8) * 1.9 + .5, (y + z * .35 - x * .1) * 1.9]

export const heap = () => ({ p: [], n: [], c: [], m: [], b: [], i: [], solid: [] })
// Takes out what is deep below something else, and so never seen. deep: how much
// may move there.
export function bare(out, deep = .014) {
  const n = out.p.length / 3, gone = new Uint8Array(n)
  for (const s of out.solid) for (let i = s.from; i < s.to; i++) {
    const x = out.p[i * 3], y = out.p[i * 3 + 1], z = out.p[i * 3 + 2]
    if (out.solid.some(o => o !== s && x > o.lo[0] && x < o.hi[0] && y > o.lo[1] && y < o.hi[1] && z > o.lo[2] && z < o.hi[2] && o.exact(x, y, z) < -deep)) gone[i] = 1
  }
  const at = new Int32Array(n).fill(-1), r = heap()
  let k = 0
  for (let i = 0; i < out.i.length; i += 3) {
    const t = [out.i[i], out.i[i + 1], out.i[i + 2]]
    if (t.every(v => gone[v])) continue
    for (const v of t) {
      if (at[v] < 0) { at[v] = k++; for (const [key, size] of [['p', 3], ['n', 3], ['c', 3], ['m', 4], ...out.b.length ? [['b', 3]] : []]) for (let j = 0; j < size; j++) r[key].push(out[key][v * size + j]) }
      r.i.push(at[v])
    }
  }
  return r
}
// Solids with sharp edges on top, all on one bone. at: where that bone is.
export function clip(out, clay, bone, at = [0, 0, 0]) {
  const base = out.p.length / 3
  for (let i = 0; i < clay.p.length; i += 3) { const x = clay.p[i] + at[0], y = clay.p[i + 1] + at[1], z = clay.p[i + 2] + at[2]; out.p.push(x, y, z); out.m.push(...flat(x, y, z), 0, clay.g[i / 3]); out.b.push(bone, bone, 0) }
  for (const k of ['n', 'c']) for (const v of clay[k]) out[k].push(v)
  for (const v of clay.i) out.i.push(base + v)
  return out
}
// As it goes from one thread to the other.
const FORM = [['position', 'p', 3], ['normal', 'n', 3], ['color', 'c', 3], ['feel', 'm', 4], ['bone', 'b', 3]]
export function packed(heap) {
  const o = {}
  for (const [, k] of FORM) if (heap[k].length) o[k] = new Float32Array(heap[k])
  o.i = heap.p.length / 3 > 65535 ? new Uint32Array(heap.i) : new Uint16Array(heap.i)
  return o
}
export function geometry(pack) {
  const g = new BufferGeometry()
  for (const [name, k, size] of FORM) if (pack[k]) g.setAttribute(name, new BufferAttribute(pack[k], size))
  g.setIndex(new BufferAttribute(pack.i, 1))
  return g
}
// Two shapes as one.
export function joined(a, b) {
  const g = new BufferGeometry(), n = a.attributes.position.count, m = b.attributes.position.count
  for (const [name, , size] of FORM) { const l = new Float32Array((n + m) * size); l.set(a.attributes[name].array); l.set(b.attributes[name].array, n * size); g.setAttribute(name, new BufferAttribute(l, size)) }
  const p = a.index.array, q = b.index.array, i = new (n + m > 65535 ? Uint32Array : Uint16Array)(p.length + q.length)
  i.set(p)
  for (let k = 0; k < q.length; k++) i[p.length + k] = q[k] + n
  g.setIndex(new BufferAttribute(i, 1))
  return g
}
