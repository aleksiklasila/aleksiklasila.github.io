// Capture the flag: get the other one's flag to your own, which has to be at home.
import { Game } from './sim.js'
import { STEP } from './shared.js'
import { ways, uneven } from './even.js'

const LIES = 30, TOUCH = 1.5
const gap = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.4, a.z - b.z)
export function homes(map) {
  if (map.homes_) return map.homes_
  // Not where they come in, but on the way to the others: a place of the ground
  // between the start and the middle.
  const m = [1, 2].map(t => [0, 1, 2].map(i => map.starts[t].reduce((a, p) => a + p[i], 0) / map.starts[t].length)), dx = m[1][0] - m[0][0], dz = m[1][2] - m[0][2], l = dx * dx + dz * dz || 1
  const at = s => ((s[0] - m[0][0]) * dx + (s[2] - m[0][2]) * dz) / l
  // Chosen as a pair: as far to the own one, and to the other one, for both, and
  // about half of the map between them.
  const way = ways(map), [near, far] = [.24, .76].map((want, i) => (map.spots.length ? map.spots : map.starts[i + 1]).map(s => ({ s, d: [0, way(s, 1), way(s, 2)], v: Math.abs(at(s) - want) * 60 + Math.abs(s[1]) * 1.5 + Math.abs(s[2] * dx - s[0] * dz) / Math.sqrt(l) * .25 })))
  let best, low = Infinity
  for (const p of near) for (const q of far) { const v = p.v + q.v + uneven(p.d[1] - q.d[2]) + uneven(p.d[2] - q.d[1]) + Math.max(0, Math.sqrt(l) * .48 - Math.hypot(p.s[0] - q.s[0], p.s[2] - q.s[2])) * 6; if (v < low) { low = v; best = [p, q] } }
  return map.homes_ = best.map(({ s: [x, y, z] }) => ({ x, y, z }))
}
const lay = map => homes(map).map((home, i) => ({ team: i + 1, home, x: home.x, y: home.y, z: home.z, by: 0, away: false, lies: 0 }))

export class Flags extends Game {
  constructor(o) { super(o); this.flags = lay(this.map) }
  tell_(f, what, p) { this.say({ e: 'flag', do: what, t: f.team, p: p?.id || 0, x: f.x, y: f.y, z: f.z, score: this.score.slice() }) }
  sends(f, p) { Object.assign(f, f.home, { by: 0, away: false }); this.tell_(f, 'home', p) }
  step(want) {
    super.step(want)
    if (this.over) return
    for (const f of this.flags) {
      const q = f.by && this.find(f.by)
      if (f.by) {
        if (!q || !q.alive || q.away) {
          // It lies where they fell, but not in the sea.
          const y = this.world.under(f.x, f.y + .5, f.z, .1)
          f.by = 0; f.lies = LIES
          if (y < this.map.drowned) this.sends(f); else { f.y = y; this.tell_(f, 'drop', q) }
          continue
        }
        f.x = q.x; f.y = q.y; f.z = q.z
        const own = this.flags[q.team - 1]
        if (gap(q, own.home) < TOUCH + .4 && !own.away) {
          this.score[q.team]++; q.frags += 3
          Object.assign(f, f.home, { by: 0, away: false })
          this.tell_(f, 'score', q)
          if (this.score[q.team] >= this.goal) { this.finish(); return }
        }
        continue
      }
      if (f.away && (f.lies -= STEP) <= 0) { this.sends(f); continue }
      for (const p of this.soldiers) {
        if (!p.alive || gap(p, f) > TOUCH) continue
        if (p.team !== f.team) { f.by = p.id; f.away = true; p.safe = 0; this.tell_(f, 'take', p); break }
        if (f.away) { p.frags++; this.sends(f, p); break }
      }
    }
  }
  told() { return this.flags.map(f => [f.by, +f.x.toFixed(1), +f.y.toFixed(1), +f.z.toFixed(1), f.away ? 1 : 0]) }

  // Bots: whoever has it goes home, half of the others for the flag, the rest
  // keeps theirs or gets it back.
  post(p) {
    const own = this.flags[p.team - 1], other = this.flags[2 - p.team]
    if (other.by === p.id) return own.away && gap(p, own.home) < 5 ? own : own.home
    if (own.away && (this.nth(p) % 3 || gap(p, own) < 20)) return own
    if (other.by) return this.nth(p) % 2 ? this.find(other.by) : null
    if (this.nth(p) % 4 === 3) { const l = this.map.spots.filter(s => Math.hypot(s[0] - own.x, s[2] - own.z) < 16), s = l[this.dice() * l.length | 0]; if (s) return { x: s[0], y: s[1], z: s[2] } }
    return other
  }
  // With it in the hands one does not stop to fight.
  unsafe(p) { const other = this.flags[2 - p.team]; return other.by === p.id || !other.by && (gap(p, other) < 9 || this.nth(p) % 4 === 1) }
  sneaks(p) { return this.flags[2 - p.team].by === p.id || this.nth(p) % 4 === 1 }
  stays(p) { return this.nth(p) % 4 === 3 ? 3 + this.dice() * 4 : 0 }
}
export const flags = {
  start(f) { f.flags = lay(f.map) },
  hears(f, h) { h.forEach((r, i) => { const o = f.flags[i], q = r[0] && f.find(r[0]); Object.assign(o, { by: r[0], x: q?.here ? q.x : r[1], y: q?.here ? q.y : r[2], z: q?.here ? q.z : r[3], away: !!r[4] }) }) },
  happened(f, e) { if (e.e === 'flag') { const o = f.flags[e.t - 1]; f.score = e.score; Object.assign(o, { by: e.do === 'take' ? e.p : 0, away: e.do === 'take' || e.do === 'drop', x: e.x, y: e.y, z: e.z }) } }
}
