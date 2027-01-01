// A map that changes while it is played: parts of it open, others are lost,
// water rises, lifts go. All of it follows from two numbers, which stage it is
// and since when, so that the host and its guests agree without a word. Any mode
// can use it: a map may have
//   gates    { id, open, shut, late, boxes }: solid until stage open, and again from shut on.
//            when: [[from, until], ...] instead, for one that opens more than once
//   regions  { x1, z1, x2, z2, y1, y2, from, until, at }: where one may be
//   traps    { x1, z1, x2, z2, y, gate, every, on, phase, from, until }: hot at times
//            Or one that moves over that ground: { axis, a, b, deep, high, dmg, as }, from
//            a to b while it is on. as: 'wire' to jump over, 'train' to keep away from
//            Or one that listens: { ears: true, heard }, hot a moment after a shot in it
//   lifts    { a, b, half, from, until }: whoever stands in one at a gets to b
//   pace     { gap, most, burst, lull, swift }: how they come. gap: times as long between
//            two of them, most: times as many at once, burst and lull: so many in a
//            row and then so many seconds of nothing, swift: how fast the plain ones are
//   lies     how many of them lie about in a part that opens, and get up
//   flood    [[stage, y], ...]: how high the water is
import { STEP, clamp } from './shared.js'

// How long the old part stays when a new one opens, and how long one may be
// out of all of them.
export const GRACE = 24, BREATH = 3, LIFTS = 2.4
const RISE = 30

export const has = (o, n) => (o.from ?? 0) <= n && (o.until ?? 99) >= n
// Where some parts were left out, it takes longer to get on.
export const stay = (n, was) => GRACE + 10 * Math.max(0, Math.min(2, n - was - 1)) * (was > 0)
// Whether a gate is there now.
// was: which stage there was before, as a short game leaves some of them out.
export function shut(g, n, t, was = n - 1) {
  if (g.trap) return !hot(g.trap, n, t)
  // What closes somewhere between the two stays for a while.
  const closes = k => was < k && n >= k && t <= stay(n, was)
  if (g.when) return !g.when.some(([a, b]) => n >= a && n <= b && (n > a || t >= (g.late || 0)) || n > b && closes(b + 1))
  if (g.shut !== undefined && n >= g.shut && !closes(g.shut)) return true
  return g.open === undefined ? g.shut === undefined : n < g.open || was < g.open && t < (g.late || 0)
}
export const hot = (h, n, t) => has(h, n) && (h.ears ? t >= h.heard + WAKES && t < h.heard + WAKES + h.on : (t + h.phase) % h.every < h.on)
// How long after a noise.
const WAKES = .75
// Where one that moves is now.
export function goes(h, t) { const u = (t + h.phase) % h.every / h.on, v = 1 - Math.abs(u * 2 - 1); return u > 1 ? null : h.back ? h.a + (h.b - h.a) * v * v * (3 - 2 * v) : h.a + (h.b - h.a) * u }
// About to get hot, for a sign that it does.
export const water = (map, n, t, before = n - 1) => {
  if (!map.flood) return -Infinity
  let was = map.flood[0][1], to = was
  for (const [k, y] of map.flood) { if (k <= before) was = y; if (k <= n) to = y }
  return was + (to - was) * clamp((t - 8) / RISE, 0, 1)
}
const inside = (o, p, r = 0) => p.x > o.x1 - r && p.x < o.x2 + r && p.z > o.z1 - r && p.z < o.z2 + r && p.y > (o.y1 ?? -99) - .3 && p.y < (o.y2 ?? 99)

// The stage of a field: f.stage, and f.since, the time it began.
export class Stage {
  constructor(f) {
    this.f = f
    this.map = f.map
    this.n = 1
    this.was = 0
    this.since = f.time
    this.state = []
    this.quiet()
    this.rides = (f.map.lifts || []).map(() => 0)
    this.set(true)
  }
  get t() { return this.f.time - this.since }
  get water() { return water(this.map, this.n, this.t, this.was) }
  // Whether that is there: now, or still, until all had the time to leave.
  lives(o) { return has(o, this.n) || o.until < this.n && o.until >= this.was && this.t < stay(this.n, this.was) }
  regions() { return this.map.regions.filter(o => this.lives(o)) }
  // The part that the others lead to.
  newest() { return this.map.regions.filter(o => has(o, this.n)).reduce((a, b) => !a || (b.from ?? 0) >= (a.from ?? 0) ? b : a, null) }
  go(n) { this.was = this.n; this.n = n; this.since = this.f.time; this.quiet(); return this.set() }
  quiet() { for (const h of this.map.traps || []) if (h.ears) h.heard = -99 }
  // Which of those that listen has heard it there, or -1.
  hears(p) { return (this.map.traps || []).findIndex(h => h.ears && has(h, this.n) && this.t > h.heard + h.on + 1.3 && p.x > h.x1 && p.x < h.x2 && p.z > h.z1 && p.z < h.z2 && Math.abs(p.y - h.y) < 2) }

  // Makes the world as it has to be now. Gives the gates that changed.
  set(all) {
    const out = [], { n, t } = this
    for (const g of this.map.gates) {
      const s = shut(g, n, t, this.was)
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
  burns(p, edge = 0, soon = .8) { return this.map.traps?.find(h => h.as !== 'wire' && (hot(h, this.n, this.t) || hot(h, this.n, this.t + (h.as ? 3 : soon))) && p.y < h.y + .6 && p.y > h.y - .5 && p.x > h.x1 - edge && p.x < h.x2 + edge && p.z > h.z1 - edge && p.z < h.z2 + edge) }
  // The trap that someone is in. What moves has to be there as well.
  trap(p) {
    return this.map.traps?.find(h => {
      if (!hot(h, this.n, this.t) || p.x < h.x1 || p.x > h.x2 || p.z < h.z1 || p.z > h.z2 || p.y < h.y - .5 || p.y > h.y + (h.high || .6)) return false
      return !h.axis || Math.abs(p[h.axis] - goes(h, this.t)) < h.deep
    })
  }
  // A wire that is about to be at someone: time to jump.
  wire(p) { return this.map.traps?.some(h => h.as === 'wire' && hot(h, this.n, this.t) && p.x > h.x1 && p.x < h.x2 && p.z > h.z1 && p.z < h.z2 && Math.abs(p.y - h.y) < 1 && Math.abs(p[h.axis] + (h.axis === 'x' ? p.vx : p.vz) * .24 - goes(h, this.t + .24)) < .55) }
  // What is wrong with where someone is: 'out', 'water', 'hot', or nothing.
  peril(p) {
    if (p.y + 1.35 < this.water) return 'water'
    if (this.trap(p)) return 'hot'
    return this.regions().some(o => inside(o, p)) ? '' : 'out'
  }
  // Seconds until the place that someone is at is lost, or 0.
  // How far it is to where one may be.
  off(p) { return this.regions().reduce((m, o) => Math.min(m, Math.hypot(Math.max(0, o.x1 - p.x, p.x - o.x2), Math.max(0, o.z1 - p.z, p.z - o.z2))), 30) }
  leaves(p) {
    if (this.map.regions.some(o => has(o, this.n) && inside(o, p))) return 0
    return this.regions().some(o => inside(o, p)) ? Math.max(1, Math.ceil(stay(this.n, this.was) - this.t)) : 0
  }
  lift(p) { return (this.map.lifts || []).findIndex(l => this.lives(l) && Math.abs(p.x - l.a[0]) < l.half && Math.abs(p.z - l.a[2]) < l.half && Math.abs(p.y - l.a[1]) < 1) }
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
