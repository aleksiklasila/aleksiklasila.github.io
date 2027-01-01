// A host and a guest in one place, with a phone network between them: late,
// uneven, and some of it lost.
import { dice } from '../shared.js'

// Steps of a 60th of a second, as everything else here.
const ms = .06
export class Net {
  constructor({ late = [80, 150], loss = .07, seed = 1 } = {}) {
    Object.assign(this, { late, loss, rnd: dice(seed), on: [], now: 0, last: {} })
  }
  way() { const [a, b] = this.late, r = this.rnd(); return (a / 2 + (b - a) * (r < .9 ? r * .6 : r)) * ms }
  // Nothing is lost, but all wait for the one that has to be sent again.
  sure(name, text, f) {
    let at = this.now + this.way()
    while (this.rnd() < this.loss) at += 300 * ms
    this.last[name] = at = Math.max(at, this.last[name] ?? 0)
    this.on.push({ at, f, text })
  }
  quick(text, f) { if (this.rnd() >= this.loss) this.on.push({ at: this.now + this.way(), f, text }) }
  run(now) {
    this.now = now
    const due = this.on.filter(o => o.at <= now).sort((a, b) => a.at - b.at)
    this.on = this.on.filter(o => o.at > now)
    for (const o of due) o.f(JSON.parse(o.text))
  }
}

// What the guest does: it walks, jumps, aims, shoots and swings.
export function script(seed) {
  const r = dice(seed)
  let x = 1, aim = 0, want = 0, fire = false
  return t => {
    if (t % 45 === 0) { x = [1, -1, 1, -1, 0][r() * 5 | 0]; want = r() * 6.28; fire = r() < .4 }
    aim += Math.max(-.1, Math.min(.1, want - aim))
    return { x, y: 0, aim, fire, hop: false, jump: t % 70 === 30, rope: t % 160 === 80 || t % 160 === 130 }
  }
}

export const pick = (l, q) => l.length ? l.slice().sort((a, b) => a - b)[Math.min(l.length - 1, l.length * q | 0)] : 0
// How much somebody changes their way from one picture to the next. This is what
// one sees as jerks.
export class Jerks {
  constructor() { this.l = []; this.p = [] }
  add(x, y) { const p = this.p; p.push([x, y]); if (p.length > 3) p.shift(); if (p.length === 3) this.l.push(Math.hypot(p[2][0] - 2 * p[1][0] + p[0][0], p[2][1] - 2 * p[1][1] + p[0][1])) }
  cut() { this.p = [] }
  over(d) { return this.l.filter(v => v > d).length }
}
