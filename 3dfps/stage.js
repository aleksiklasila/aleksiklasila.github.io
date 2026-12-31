// A map that changes while it is played: parts of it open, others are lost,
// water rises, lifts go. All of it follows from two numbers, which stage it is
// and since when, so that the host and its guests agree without a word. Any mode
// can use it: a map may have
//   gates    { id, open, shut, late, boxes }: solid until stage open, and again from shut on
//   regions  { x1, z1, x2, z2, y1, y2, from, until, at }: where one may be
//   traps    { x1, z1, x2, z2, y, gate, every, on, phase, from, until }: hot at times
//   lifts    { a, b, half, from, until }: whoever stands in one at a gets to b
//   flood    [[stage, y], ...]: how high the water is
import { STEP, clamp } from './shared.js'

// How long the old part stays when a new one opens, and how long one may be
// out of all of them.
export const GRACE = 24, BREATH = 3, LIFTS = 2.4
const RISE = 30

export const has = (o, n) => (o.from ?? 0) <= n && (o.until ?? 99) >= n
// Whether a gate is there now.
export function shut(g, n, t) {
  if (g.trap) return !hot(g.trap, n, t)
  if (g.shut !== undefined && (n > g.shut || n === g.shut && t > GRACE)) return true
  return g.open === undefined ? g.shut === undefined : n < g.open || n === g.open && t < (g.late || 0)
}
export const hot = (h, n, t) => has(h, n) && (t + h.phase) % h.every < h.on
// About to get hot, for a sign that it does.
export const water = (map, n, t) => {
  if (!map.flood) return -Infinity
  let was = map.flood[0][1], to = was
  for (const [k, y] of map.flood) { if (k < n) was = y; if (k <= n) to = y }
  return was + (to - was) * clamp((t - 8) / RISE, 0, 1)
}
const inside = (o, p, r = 0) => p.x > o.x1 - r && p.x < o.x2 + r && p.z > o.z1 - r && p.z < o.z2 + r && p.y > (o.y1 ?? -99) - .3 && p.y < (o.y2 ?? 99)

// The stage of a field: f.stage, and f.since, the time it began.
export class Stage {
  constructor(f) {
    this.f = f
    this.map = f.map
    this.n = 1
    this.since = f.time
    this.state = []
    this.rides = (f.map.lifts || []).map(() => 0)
    this.set(true)
  }
  get t() { return this.f.time - this.since }
  get water() { return water(this.map, this.n, this.t) }
  regions() { return this.map.regions.filter(o => has(o, this.n) || o.until === this.n - 1 && this.t < GRACE) }
  // The part that the others lead to.
  newest() { return this.map.regions.filter(o => has(o, this.n)).reduce((a, b) => !a || (b.from ?? 0) >= (a.from ?? 0) ? b : a, null) }
  go(n) { this.n = n; this.since = this.f.time; return this.set() }

  // Makes the world as it has to be now. Gives the gates that changed.
  set(all) {
    const out = [], { n, t } = this
    for (const g of this.map.gates) {
      const s = shut(g, n, t)
      if (!all && this.state[g.id] === s) continue
      this.state[g.id] = s
      if (!g.trap) for (const b of g.boxes) b.off = !s
      if (g.trap) continue
      out.push(g)
      if (s && !all) for (const p of this.f.soldiers) if (p.alive) this.push(p, g)
    }
    return out
  }
  // Nobody gets stuck in what shuts.
  push(p, g) {
    if (!g.boxes.some(b => p.x > b.x1 - .4 && p.x < b.x2 + .4 && p.z > b.z1 - .4 && p.z < b.z2 + .4 && p.y + 1.7 > b.y1 && p.y < b.y2 - .02)) return
    const to = this.newest().at
    for (let r = .5; r < 5; r += .5) for (const [x, z] of [[to[0] - p.x, to[2] - p.z], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const l = Math.hypot(x, z) || 1, a = p.x + x / l * r, b = p.z + z / l * r, y = this.f.world.under(a, p.y, b, .5)
      if (Math.abs(y - p.y) < 1 && this.f.world.free(a, y, b)) { p.x = a; p.y = y; p.z = b; return }
    }
    ;[p.x, p.y, p.z] = to
  }

  // The floor there that is hot, or is within a moment. edge: also so far beside it.
  burns(p, edge = 0, soon = .8) { return this.map.traps?.find(h => (hot(h, this.n, this.t) || hot(h, this.n, this.t + soon)) && p.y < h.y + .6 && p.y > h.y - .5 && p.x > h.x1 - edge && p.x < h.x2 + edge && p.z > h.z1 - edge && p.z < h.z2 + edge) }
  // What is wrong with where someone is: 'out', 'water', 'hot', or nothing.
  peril(p) {
    if (p.y + 1.35 < this.water) return 'water'
    if (this.map.traps?.some(h => hot(h, this.n, this.t) && p.y < h.y + .6 && p.y > h.y - .5 && inside({ ...h, y1: undefined, y2: undefined }, p))) return 'hot'
    return this.regions().some(o => inside(o, p)) ? '' : 'out'
  }
  // Seconds until the place that someone is at is lost, or 0.
  // How far it is to where one may be.
  off(p) { return this.regions().reduce((m, o) => Math.min(m, Math.hypot(Math.max(0, o.x1 - p.x, p.x - o.x2), Math.max(0, o.z1 - p.z, p.z - o.z2))), 30) }
  leaves(p) {
    if (this.map.regions.some(o => has(o, this.n) && inside(o, p))) return 0
    return this.regions().some(o => inside(o, p)) ? Math.max(1, Math.ceil(GRACE - this.t)) : 0
  }
  lift(p) { return (this.map.lifts || []).findIndex(l => has(l, this.n) && Math.abs(p.x - l.a[0]) < l.half && Math.abs(p.z - l.a[2]) < l.half && Math.abs(p.y - l.a[1]) < 1) }
  // The lifts go by themselves when someone stands in them. Gives who moved.
  carry() {
    const l = this.map.lifts
    if (!l?.length) return null
    let out = null
    const on = l.map(() => [])
    for (const p of this.f.soldiers) if (p.alive) { const i = this.lift(p); if (i >= 0) on[i].push(p) }
    on.forEach((all, i) => {
      if (!all.some(p => !p.zed)) { this.rides[i] = 0; return }
      if ((this.rides[i] += STEP) < LIFTS) return
      this.rides[i] = 0
      const d = [0, 1, 2].map(k => l[i].b[k] - l[i].a[k])
      for (const p of all) move(p, d)
      out = { ids: all.map(p => p.id), d }
    })
    return out
  }
}
export function move(p, [x, y, z]) {
  p.x += x; p.y += y; p.z += z
  p.ox = p.x; p.oy = p.y; p.oz = p.z
  if (p.goes) { p.goes.x = p.x; p.goes.y = p.y; p.goes.z = p.z }
  p.past.length = 0
}
