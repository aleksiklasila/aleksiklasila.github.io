// Ground that is not flat. Heights at points a meter apart, from a few round shapes
// put together; what one walks on are many low steps, what one sees is smooth.
// No sines here: every phone has to get the same hill.
import { clamp } from './shared.js'

const CELL = .5, STEP = .1, root = Math.sqrt
export const soft = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }
// A hill, or a hollow: flat in the middle up to a part of its radius.
export const bump = (x0, z0, rx, rz, flat, h) => (x, z) => { const a = (x - x0) / rx, b = (z - z0) / rz, d = root(a * a + b * b); return d >= 1 ? 0 : h * soft((1 - d) / (1 - flat)) }
// The same with corners.
export const block = (x1, z1, x2, z2, h) => (x, z) => x >= x1 && x <= x2 && z >= z1 && z <= z2 ? h : 0

export class Land {
  // f: the height at a place on the map. X, Z: how far it goes to each side.
  constructor(f, X, Z) {
    this.X = X = Math.ceil(X); this.Z = Z = Math.ceil(Z); this.w = X * 2 + 1; this.d = Z * 2 + 1
    this.h = new Float64Array(this.w * this.d)
    for (let j = 0; j < this.d; j++) for (let i = 0; i < this.w; i++) this.h[j * this.w + i] = Math.round(f(i - X, j - Z) * 1e4) / 1e4
  }
  node(i, j) { return this.h[clamp(j, 0, this.d - 1) * this.w + clamp(i, 0, this.w - 1)] }
  at(x, z) {
    const u = x + this.X, v = z + this.Z, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = this.node(i, j), q = this.node(i + 1, j), r = this.node(i, j + 1), s = this.node(i + 1, j + 1)
    // Two triangles, as they are drawn.
    return a + b < 1 ? p + (q - p) * a + (r - p) * b : s + (r - s) * (1 - a) + (q - s) * (1 - b)
  }
  // The lowest and the highest under something.
  range(x1, z1, x2, z2) {
    let lo = Infinity, hi = -Infinity
    for (let x = x1; ; x = Math.min(x2, x + .5)) { for (let z = z1; ; z = Math.min(z2, z + .5)) { const y = this.at(x, z); lo = Math.min(lo, y); hi = Math.max(hi, y); if (z >= z2) break } if (x >= x2) break }
    return [lo, hi]
  }

  // Puts it into a map. of: what the ground is made of at a place, for the feet.
  // X, Z: how far somebody can get, further out it is only seen.
  put(b, { m, c, of = () => m, low = -7, inks, X = this.X, Z = this.Z }) {
    const W = this.X * 2 / CELL, D = this.Z * 2 / CELL, top = new Int16Array(W * D), kind = new Array(W * D)
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
      const x = i * CELL - this.X, z = j * CELL - this.Z
      top[j * W + i] = Math.round(Math.min(this.at(x, z), this.at(x + CELL, z), this.at(x, z + CELL), this.at(x + CELL, z + CELL)) / STEP); kind[j * W + i] = of(x + CELL / 2, z + CELL / 2)
    }
    // As few boxes as there can be: as long as it is level, then as wide. Not too
    // large, or all of them would be asked everywhere.
    const done = Uint8Array.from(top, (_, k) => { const x = (k % W + .5) * CELL - this.X, z = ((k / W | 0) + .5) * CELL - this.Z; return Math.abs(x) > X || Math.abs(z) > Z ? 1 : 0 }), same = (k, o) => !done[o] && top[o] === top[k] && kind[o] === kind[k], MOST = 24
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i
      if (done[k]) continue
      let w = 1, d = 1
      while (w < MOST && i + w < W && same(k, k + w)) w++
      grow: while (d < MOST && j + d < D) { for (let n = 0; n < w; n++) if (!same(k, k + d * W + n)) break grow; d++ }
      for (let n = 0; n < d; n++) done.fill(1, k + n * W, k + n * W + w)
      b.solids.push({ x1: i * CELL - this.X, y1: low, z1: j * CELL - this.Z, x2: (i + w) * CELL - this.X, y2: top[k] * STEP, z2: (j + d) * CELL - this.Z, m: kind[k], land: true })
    }
    const rows = Array.from({ length: this.d }, (_, j) => Array.from({ length: this.w }, (_, i) => [i - this.X, this.node(i, j), j - this.Z]))
    b.looks.push({ field: rows, m, c, inks: inks && rows.map(l => l.map(p => inks(...p))) })
  }
  // A way that lies on it, along points on the map.
  lay(b, l, w, m, c, up = .035) {
    const rows = []
    for (let i = 0; i < l.length; i++) {
      const p = l[Math.max(0, i - 1)], q = l[Math.min(l.length - 1, i + 1)], dx = q[0] - p[0], dz = q[1] - p[1], n = root(dx * dx + dz * dz) || 1, row = []
      for (let k = -4; k <= 4; k++) { const x = l[i][0] - dz / n * w * k / 4, z = l[i][1] + dx / n * w * k / 4; row.push([x, this.at(x, z) + (Math.abs(k) === 4 ? -.02 : up), z]) }
      rows.push(row)
    }
    b.looks.push({ field: rows, m, c })
  }
}

// A line through all of these points, without corners, with one of its own about
// every half meter.
export function curve(l) {
  const out = []
  for (let i = 0; i + 1 < l.length; i++) {
    const a = l[Math.max(0, i - 1)], b = l[i], c = l[i + 1], d = l[Math.min(l.length - 1, i + 2)], dx = c[0] - b[0], dz = c[1] - b[1], n = Math.max(1, Math.round(root(dx * dx + dz * dz) * 2))
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([0, 1].map(o => .5 * (2 * b[o] + (c[o] - a[o]) * t + (2 * a[o] - 5 * b[o] + 4 * c[o] - d[o]) * t2 + (3 * b[o] - a[o] - 3 * c[o] + d[o]) * t3))) }
  }
  out.push(l.at(-1))
  return out
}
