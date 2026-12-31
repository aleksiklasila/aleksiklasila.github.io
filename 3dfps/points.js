// Domination: three places, A, B and C. Whoever stands at one makes it theirs, and
// every place gives its team points for as long as they have it.
import { Game } from './sim.js'
import { STEP } from './shared.js'

// How near one has to be, how long one alone takes to clear or to take a place,
// and how often each of them pays.
export const REACH = 3.2
const TAKES = 5, PAYS = 3
const flat = (s, x, z) => Math.hypot(s[0] - x, s[2] - z)

// One near each start, one in between, and not all of them in a line.
export function places(map) {
  if (map.places_) return map.places_
  const [a, b] = [1, 2].map(t => [0, 1, 2].map(i => map.starts[t].reduce((s, p) => s + p[i], 0) / map.starts[t].length)), dx = b[0] - a[0], dz = b[2] - a[2], l = dx * dx + dz * dz || 1, L = Math.sqrt(l)
  const at = s => ((s[0] - a[0]) * dx + (s[2] - a[2]) * dz) / l, off = s => ((s[2] - a[2]) * dx - (s[0] - a[0]) * dz) / L
  const room = ([x, y, z]) => { let n = 0; for (let i = 0; i < 8; i++) { const u = x + Math.sin(i * .785) * 2.6, v = z + Math.cos(i * .785) * 2.6; if (Math.abs(map.world.under(u, y + .4, v, .1) - y) < .25) n++ } return n }
  // As one walks, where the ways are known. The host tells its guests.
  const walk = map.nav && [1, 2].map(t => map.nav.howFar(map.starts[t]))
  const way = (s, t) => { const v = walk ? walk[t - 1](s) : Infinity; return v < 1e4 ? v : Math.min(...map.starts[t].map(p => flat(p, s[0], s[2]))) }
  const pool = map.spots.map(s => ({ s, t: at(s), o: off(s), n: room(s), d: [0, way(s, 1), way(s, 2)] }))
  // The outer two on opposite sides: which, that comes with the map. They are
  // chosen as a pair, as far for the one team as for the other.
  const k = map.seed & 1 ? 1 : -1, apart = (p, q) => Math.max(0, L * .17 - flat(p.s, q.s[0], q.s[2])) * 9, uneven = v => Math.max(0, Math.abs(v) - 4) * 3 + Math.max(0, Math.abs(v) - 8) * 12
  const cost = (p, want, side) => Math.abs(p.t - want) * 70 - Math.min(8, side * p.o) * .5 - p.n * 3.5 + Math.abs(p.s[1]) * .8
  const near = pool.map(p => [p, cost(p, .27, k)]), far = pool.map(p => [p, cost(p, .73, -k)]), least = (l, f) => l.reduce((m, p) => { const v = f(p); return v < m[0] ? [v, p] : m }, [Infinity])[1]
  let a1, c1, low = Infinity
  for (const [p, u] of near) for (const [q, w] of far) { const v = p === q ? Infinity : u + w + apart(p, q) + uneven(p.d[1] - q.d[2]) + uneven(p.d[2] - q.d[1]); if (v < low) { low = v; a1 = p; c1 = q } }
  const tilt = p => uneven(p.d[1] - p.d[2]), mid = p => cost(p, .5, 0) + apart(p, a1) + apart(p, c1) + tilt(p), nav = map.nav
  let b1 = least(pool.filter(p => p !== a1 && p !== c1), mid)
  // No spot is as far for both: then any open ground between them will do.
  if (nav && (!b1 || tilt(b1) > 12)) {
    const open = [...Array(nav.n).keys()].filter(v => nav.main[v]).map(v => [nav.x[v], nav.y[v], nav.z[v]]).filter(s => Math.abs(at(s) - .5) < .15).map(s => ({ s, t: at(s), o: off(s), d: [0, way(s, 1), way(s, 2)] })).filter(p => !tilt(p))
    for (const p of open) p.n = room(p.s)
    b1 = least(b1 ? [b1, ...open] : open, mid)
  }
  const l3 = [a1, b1, c1]
  return map.places_ = l3.map(({ s: [x, y, z] }, i) => ({ name: 'ABC'[i], x, y, z }))
}
const lay = map => places(map).map(p => ({ ...p, team: 0, by: 0, k: 0 }))
export const at = (p, o) => p.alive && Math.hypot(p.x - o.x, p.z - o.z) < REACH && Math.abs(p.y - o.y) < 2

export class Points extends Game {
  constructor(o) { super(o); this.points = lay(this.map); this.paid = 0 }
  step(want) {
    super.step(want)
    if (this.over) return
    for (const o of this.points) {
      const l = [0, 0, 0]
      for (const p of this.soldiers) if (at(p, o)) l[p.team]++
      const t = l[1] && !l[2] ? 1 : l[2] && !l[1] ? 2 : 0
      // Both of them there: nothing moves. Nobody: it goes back to what it was.
      if (l[1] && l[2]) continue
      if (!t || t === o.team) { if (o.k > 0) o.k = Math.max(0, o.k - STEP / TAKES); if (!o.k) o.by = 0; continue }
      if (o.by !== t) { o.by = t; o.k = 0 }
      o.k += STEP / TAKES * (1 + (Math.min(3, l[t]) - 1) * .5)
      if (o.k < 1) continue
      // First it is nobody's, then theirs.
      o.k = 0
      if (o.team) o.team = 0
      else { o.team = t; o.by = 0; for (const p of this.soldiers) if (p.team === t && at(p, o)) p.frags += 2 }
      this.say({ e: 'point', s: o.name, t: o.team, by: t, list: this.tally() })
    }
    if ((this.paid += STEP) < PAYS) return
    this.paid = 0
    for (const o of this.points) if (o.team) this.score[o.team]++
    if (Math.max(...this.score) >= this.goal && this.score[1] !== this.score[2]) this.finish()
  }
  told() { return [this.score[1], this.score[2], ...this.points.flatMap(o => [o.team, o.by, +o.k.toFixed(2)])] }

  // Bots: each has a place, a new one when that is theirs. Some stay to keep it.
  post(p) {
    const own = this.points.filter(o => o.team === p.team), other = this.points.filter(o => o.team !== p.team)
    let o = p.job
    if (!o || o.team === p.team && (o.by === 0 && (this.nth(p) % 3 || own.length < 2) || this.dice() < .25)) {
      const danger = own.filter(o => o.by), l = danger.length && this.dice() < .6 ? danger : other.length ? other : own
      o = p.job = l.map(o => [o, far(p, o) * (.5 + this.dice())]).sort((a, b) => a[1] - b[1])[0][0]
    }
    // Not all on the same square metre.
    const l = this.map.spots.filter(s => Math.hypot(s[0] - o.x, s[2] - o.z) < REACH - .6 && Math.abs(s[1] - o.y) < 1), s = l[this.dice() * l.length | 0]
    return s ? { x: s[0], y: s[1], z: s[2] } : o
  }
  // Whoever is about to take one does not run after somebody else.
  unsafe(p) { const o = p.job; return !!o && o.team !== p.team && far(p, o) < 12 && far(p, o) > REACH - 1 }
  stays(p) { return p.job && p.job.team !== p.team ? 4 : 2 + this.dice() * 4 }
}
const far = (p, o) => Math.hypot(p.x - o.x, (p.y - o.y) * 1.6, p.z - o.z)

export const points = {
  start(f) { f.points = lay(f.map) },
  hears(f, h) { f.score = [0, h[0], h[1]]; f.points.forEach((o, i) => { [o.team, o.by, o.k] = h.slice(2 + i * 3, 5 + i * 3) }) },
  happened(f, e) { if (e.e === 'point') { const o = f.points.find(o => o.name === e.s); if (o) { o.team = e.t; o.by = 0; o.k = 0 } f.count_(e.list) } }
}
