// Hardpoint: one place at a time. A point for each second that only one side is in
// it, and after a while it is somewhere else.
import { Game } from './sim.js'
import { places } from './points.js'
import { STEP } from './shared.js'

export const WIDE = 4.2, STAYS = 45, SOON = 10
export const on = (p, o) => p.alive && Math.hypot(p.x - o.x, p.z - o.z) < WIDE && Math.abs(p.y - o.y) < 2.2
const far = (p, o) => Math.hypot(p.x - o.x, (p.y - o.y) * 1.6, p.z - o.z)
// The middle first, as that is as far for both, then the outer ones in turn.
const ORDER = [1, 0, 2]

export class Hill extends Game {
  constructor(o) { super(o); this.hills = places(this.map); this.turn = 0; this.moves = STAYS; this.holds = 0; this.paid = 0 }
  get hill() { return this.hills[ORDER[this.turn % 3]] }
  get then() { return this.hills[ORDER[(this.turn + 1) % 3]] }
  step(want) {
    super.step(want)
    if (this.over) return
    if ((this.moves -= STEP) <= 0) { this.turn++; this.moves = STAYS; this.holds = 0; this.paid = 0; this.say({ e: 'hill', do: 'moves' }) }
    let has = 0
    for (const p of this.soldiers) if (on(p, this.hill)) has |= p.team
    if (has !== this.holds) { this.holds = has; this.say({ e: 'hill', do: 'has', t: has }) }
    if (has !== 1 && has !== 2 || (this.paid += STEP) < 1) return
    this.paid = 0
    if (++this.score[has] >= this.goal) this.finish()
  }
  told() { return [this.score[1], this.score[2], this.turn, +this.moves.toFixed(1), this.holds] }

  // Bots: into it, and some ahead to the next one when it is about to move.
  post(p) {
    const o = this.moves < SOON && this.nth(p) % 2 ? this.then : this.hill, l = this.map.spots.filter(s => Math.hypot(s[0] - o.x, s[2] - o.z) < WIDE - .7 && Math.abs(s[1] - o.y) < 1), s = l[this.dice() * l.length | 0]
    return s ? { x: s[0], y: s[1], z: s[2] } : o
  }
  unsafe(p) { const d = far(p, this.hill); return d < 14 && d > WIDE - .8 }
  stays() { return 2 + this.dice() * 3 }
}
export const hill = {
  start(f) { f.hills = places(f.map); f.turn = 0; f.moves = STAYS; Object.defineProperties(f, { hill: { get() { return this.hills[ORDER[this.turn % 3]] } }, then: { get() { return this.hills[ORDER[(this.turn + 1) % 3]] } } }) },
  hears(f, h) { f.score = [0, h[0], h[1]]; f.turn = h[2]; f.moves = h[3]; f.holds = h[4] },
  happened() { }
}
