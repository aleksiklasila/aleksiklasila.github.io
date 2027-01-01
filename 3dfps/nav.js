// Where bots can walk: found by trying it. Points a meter apart on everything
// one can stand on, and links between them by walking, jumping, falling, climbing.
import { LEDGE, TALL, WIDE } from './physics.js'

const GAP = 1, HOP = 1.42, DROP = 4.7
// VAULT: through a window, which only the dead do. LIFT: stand there and wait.
export const WALK = 0, LEAP = 1, FALL = 2, LADDER = 3, VAULT = 4, LIFT = 5

// Not the top of a railing or a low wall: one can stand there, but who hurries
// along it, or over it, ends up far below.
function broad(world, x, y, z) {
  let a = 0, b = 0
  for (const d of [-.3, -.15, 0, .15, .3]) { if (world.under(x + d, y, z, LEDGE, .01) > y - .35) a++; if (world.under(x, y, z + d, LEDGE, .01) > y - .35) b++ }
  return a > 2 && b > 2
}

export class Nav {
  constructor(world, map) {
    this.world = world
    this.home = map.starts[1][map.starts[1].length >> 1]
    const x1 = this.x1 = Math.ceil(world.x1), z1 = this.z1 = Math.ceil(world.z1)
    this.w = Math.floor(world.x2) - x1 + 1
    this.d = Math.floor(world.z2) - z1 + 1
    this.at = Array.from({ length: this.w * this.d }, () => [])
    const xs = [], ys = [], zs = []
    for (let j = 0; j < this.d; j++) for (let i = 0; i < this.w; i++) {
      const x = x1 + i * GAP, z = z1 + j * GAP, tops = new Set()
      // Thin things and boxes without looks are no place to stand.
      world.touch(x - .05, map.drowned, z - .05, x + .05, 100, z + .05, b => { if (!b.thin) tops.add(b.y2); return false })
      // On a stair the feet are on the highest step under them.
      const feet = new Set([...tops].map(y => world.under(x, y, z, LEDGE)))
      for (const y of feet) if (y < 9 && world.free(x, y, z, TALL, .34) && broad(world, x, y, z)) { this.at[j * this.w + i].push(xs.length); xs.push(x); ys.push(y); zs.push(z) }
    }
    this.x = Float32Array.from(xs); this.y = Float32Array.from(ys); this.z = Float32Array.from(zs)
    // Where all is plain floor, around a point or from one to the next, nobody has to try each step.
    const S = WIDE + .01, R = GAP + S
    const n = this.n = xs.length, links = Array.from({ length: n }, () => []), plain = Uint8Array.from(xs, (x, a) => world.plain(x - R, zs[a] - R, x + R, zs[a] + R, ys[a]))
    for (let j = 0; j < this.d; j++) for (let i = 0; i < this.w; i++) for (const a of this.at[j * this.w + i]) for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj || i + di < 0 || j + dj < 0 || i + di >= this.w || j + dj >= this.d) continue
      const near = this.at[(j + dj) * this.w + i + di]
      if (!near.length) continue
      const len = Math.hypot(di, dj), y = this.y[a]
      const x = this.x[a], z = this.z[a], end = plain[a] || world.plain(x + Math.min(di, 0) - S, z + Math.min(dj, 0) - S, x + Math.max(di, 0) + S, z + Math.max(dj, 0) + S, y) ? y : this.walks(x, y, z, x + di, z + dj)
      for (const b of near) {
        const dy = this.y[b] - y
        // Falling is straight down: not past an edge and in under a roof.
        if (end !== null && Math.abs(end - this.y[b]) < .1 && (dy > -.8 || world.free(this.x[b], this.y[b], this.z[b], TALL - dy, .2))) links[a].push([b, dy < -.8 ? FALL : WALK, len + Math.max(0, -dy - .8) * .8])
        else if (dy > .3 && dy <= HOP && !(di && dj) && world.free(this.x[a], y, this.z[a], TALL + dy) && world.free(this.x[a] + di * .5, this.y[b], this.z[a] + dj * .5, TALL, .3)) links[a].push([b, LEAP, len + 2.5])
      }
    }
    // Who drops past a ladder would grab it: that way is for climbing.
    const by = (x, z, l) => Math.abs(x - l.x) < 1.3 && Math.abs(z - l.z) < 1.3
    for (let a = 0; a < n; a++) if (links[a].some(k => k[1] === FALL)) links[a] = links[a].filter(([b, kind]) => kind !== FALL || !map.ladders.some(l => (by(this.x[b], this.z[b], l) || by(this.x[a], this.z[a], l)) && this.y[a] > l.y1 + .5 && this.y[b] < l.y2 - .5))
    for (const l of map.ladders) {
      const low = this.closest(l.x - l.dx * .6, l.y1, l.z - l.dz * .6, 1.3), high = this.closest(l.x + l.dx * 1.2, l.y2, l.z + l.dz * 1.2, 1.6)
      if (low < 0 || high < 0 || Math.abs(this.y[high] - l.y2) > .42) { (this.lost ??= []).push(l); continue }
      links[low].push([high, LADDER, (l.y2 - l.y1) * 1.6 + 1, l]); links[high].push([low, LADDER, (l.y2 - l.y1) * 1.6 + 2, l])
    }
    for (const v of map.vaults || []) { const a = this.closest(...v.a, 1.5), b = this.closest(...v.b, 1.5); if (a < 0 || b < 0) (this.lost ??= []).push(v); else links[a].push([b, VAULT, 4, v]) }
    for (const l of map.lifts || []) { const a = this.closest(...l.a, 1.5), b = this.closest(...l.b, 1.5); if (a < 0 || b < 0) (this.lost ??= []).push(l); else links[a].push([b, LIFT, 14, l]) }
    // The edge of things and narrow places cost more, so that paths keep to the middle.
    this.first = new Int32Array(n + 1)
    const all = links.reduce((s, l) => s + l.length, 0)
    this.to = new Int32Array(all); this.kind = new Uint8Array(all); this.cost = new Float32Array(all); this.via = {}
    let k = 0
    for (let a = 0; a < n; a++) {
      this.first[a] = k
      for (const [b, kind, cost, ladder] of links[a]) {
        this.to[k] = b; this.kind[k] = kind
        this.cost[k] = cost * (1 + Math.max(0, 7 - links[b].length) * .09)
        if (ladder) this.via[k] = ladder
        k++
      }
    }
    this.first[n] = k
    this.g = new Float32Array(n); this.from = new Int32Array(n); this.by = new Int32Array(n); this.stamp = new Uint32Array(n); this.done = new Uint32Array(n); this.run = 0
    this.heap = []
    const { first, to } = this
    // The other way around, for flow() and join().
    const count = new Int32Array(n + 1)
    for (let k = 0; k < all; k++) count[to[k] + 1]++
    for (let v = 0; v < n; v++) count[v + 1] += count[v]
    this.back = count.slice(); this.backLink = new Int32Array(all); this.backFrom = new Int32Array(all)
    const put = count.slice()
    for (let a = 0; a < n; a++) for (let k = first[a]; k < first[a + 1]; k++) { const i = put[to[k]]++; this.backLink[i] = k; this.backFrom[i] = a }
    if (map.gates) this.gates(map.gates, all)
    this.join()
  }

  // Walks straight there. The height it ends at, or null.
  walks(x, y, z, tx, tz) {
    const w = this.world, d = Math.hypot(tx - x, tz - z), n = Math.max(1, Math.ceil(d / .25))
    for (let i = 1; i <= n; i++) {
      const px = x + (tx - x) * i / n, pz = z + (tz - z) * i / n
      let top = w.under(px, y, pz, LEDGE)
      if (top < y - DROP) return null
      // On an edge the feet are still up.
      if (!w.free(px, Math.max(top, y - .01), pz, TALL - .03)) return null
      y = top
    }
    return y
  }

  // Which links go through which gate, one or two. Points were found with all of
  // the gates open.
  gates(list, all) {
    const { n, first, to, x, y, z } = this
    this.lock = new Uint8Array(all); this.lock2 = new Uint8Array(all); this.shut = new Uint8Array(list.length + 1)
    const R = .3
    for (let a = 0; a < n; a++) for (let k = first[a]; k < first[a + 1]; k++) {
      const b = to[k]
      if (this.kind[k] >= VAULT) { const g = this.via[k].gate; if (g !== undefined) this.lock[k] = g + 1; continue }
      for (const g of list) for (const o of g.boxes) {
        let hit = false
        for (let i = 0; i <= 4 && !hit; i++) { const t = i / 4, px = x[a] + (x[b] - x[a]) * t, pz = z[a] + (z[b] - z[a]) * t, py = Math.min(y[a], y[b]); hit = px > o.x1 - R && px < o.x2 + R && pz > o.z1 - R && pz < o.z2 + R && py + 1.75 > o.y1 && py + .3 < o.y2 }
        if (!hit || this.lock[k] === g.id + 1 || this.lock2[k] === g.id + 1) continue
        if (this.lock[k]) this.lock2[k] = g.id + 1; else this.lock[k] = g.id + 1
      }
    }
    this.far = new Float32Array(n).fill(Infinity); this.next = new Int32Array(n).fill(-1)
  }
  closed(k) { return this.lock && (this.shut[this.lock[k]] || this.shut[this.lock2[k]]) }

  // From everywhere to the nearest of these points: how far, and which link is
  // the first one of the way. Not exact, but quick: in steps of half a meter.
  flow(points) {
    const { far, next, back, backLink, backFrom, cost } = this, rows = []
    far.fill(Infinity); next.fill(-1)
    const put = (v, d) => { (rows[d * 2 | 0] ??= []).push(v) }
    for (const v of points) if (v >= 0) { far[v] = 0; put(v, 0) }
    for (let i = 0; i < rows.length; i++) { const l = rows[i]; if (l) for (let j = 0; j < l.length; j++) {
      const v = l[j], d = far[v]
      if ((d * 2 | 0) < i) continue
      for (let q = back[v]; q < back[v + 1]; q++) {
        const k = backLink[q]
        if (this.closed(k)) continue
        const u = backFrom[q], c = d + cost[k]
        if (c < far[u]) { far[u] = c; next[u] = k; put(u, c) }
      }
    } }
  }

  // How far it is on foot from the nearest of some places to any other one.
  howFar(places) {
    const { first, to, cost, n } = this, far = new Float32Array(n).fill(Infinity), l = []
    for (const p of places) { const v = this.closest(...p, 2, true); if (v >= 0) { far[v] = 0; l.push(v) } }
    for (let i = 0; i < l.length; i++) for (let v = l[i], k = first[v]; k < first[v + 1]; k++) if (this.goes(k) && far[v] + cost[k] < far[to[k]] - .01) { far[to[k]] = far[v] + cost[k]; l.push(to[k]) }
    return s => far[this.closest(s[0], s[1], s[2], 3, true)] ?? Infinity
  }

  // Which points can be reached from the first one, and get back.
  join(home = this.home) {
    const { n, first, to, kind, back, backLink, backFrom } = this, todo = new Int32Array(n), s = home ? this.closest(...home, 4) : 0
    // On: where one gets to, and not on: from where one gets here. A lift counts for both.
    const go = on => {
      const seen = new Uint8Array(n)
      if (s < 0) return seen
      let m = 1
      seen[s] = 1; todo[0] = s
      const see = v => { if (!seen[v]) { seen[v] = 1; todo[m++] = v } }
      while (m) {
        const v = todo[--m]
        for (let k = first[v]; k < first[v + 1]; k++) if ((on || kind[k] === LIFT) && !seen[to[k]] && this.goes(k)) see(to[k])
        for (let q = back[v]; q < back[v + 1]; q++) { const k = backLink[q]; if ((!on || kind[k] === LIFT) && !seen[backFrom[q]] && this.goes(k)) see(backFrom[q]) }
      }
      return seen
    }
    const a = go(true), b = go(false)
    this.main = a.map((v, i) => v & b[i])
  }

  // For people: not through windows, nor through what is shut.
  goes(k) { return this.kind[k] !== VAULT && !this.closed(k) }

  closest(x, y, z, far = 3, main = false) {
    let best = -1, d = far
    const r = Math.ceil(far), i = Math.round(x - this.x1), j = Math.round(z - this.z1)
    for (let q = Math.max(0, j - r); q <= Math.min(this.d - 1, j + r); q++) for (let p = Math.max(0, i - r); p <= Math.min(this.w - 1, i + r); p++) for (const a of this.at[q * this.w + p]) {
      if (main && !this.main[a]) continue
      const dy = this.y[a] - y, v = Math.hypot(this.x[a] - x, this.z[a] - z) + Math.abs(dy) * 1.5
      if (v < d) { d = v; best = a }
    }
    return best
  }

  // A* from one point to another: [{ x, y, z, kind, ladder }], or null. extra
  // makes points cost more, against everyone taking the same way.
  path(a, b, extra) {
    if (a < 0 || b < 0) return null
    const { x, y, z, g, from, by, stamp, done, first, to, cost } = this, run = ++this.run, h = this.heap
    const guess = v => Math.hypot(x[v] - x[b], y[v] - y[b], z[v] - z[b])
    h.length = 0
    g[a] = 0; stamp[a] = run; from[a] = -1
    push(h, guess(a), a)
    while (h.length) {
      const v = pop(h)
      if (done[v] === run) continue
      done[v] = run
      if (v === b) break
      for (let k = first[v]; k < first[v + 1]; k++) {
        if (!this.goes(k)) continue
        const u = to[k], c = g[v] + cost[k] * (extra ? 1 + extra(u) : 1)
        if (stamp[u] === run && c >= g[u]) continue
        stamp[u] = run; g[u] = c; from[u] = v; by[u] = k
        push(h, c + guess(u), u)
      }
    }
    if (done[b] !== run) return null
    const way = []
    for (let v = b; v !== a; v = from[v]) way.push({ x: x[v], y: y[v], z: z[v], kind: this.kind[by[v]], ladder: this.via[by[v]] })
    return way.reverse()
  }
}

function push(h, f, v) {
  let i = h.length
  h.push([f, v])
  while (i) {
    const p = i - 1 >> 1
    if (h[p][0] <= f) break
    h[i] = h[p]; i = p
  }
  h[i] = [f, v]
}
function pop(h) {
  const top = h[0][1], last = h.pop()
  if (h.length) {
    let i = 0
    for (;;) {
      let c = i * 2 + 1
      if (c >= h.length) break
      if (c + 1 < h.length && h[c + 1][0] < h[c][0]) c++
      if (h[c][0] >= last[0]) break
      h[i] = h[c]; i = c
    }
    h[i] = last
  }
  return top
}
