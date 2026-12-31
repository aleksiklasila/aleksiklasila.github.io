// People made up for the tests. skill: 1 has perfect hands, 0 is a beginner.
// They press fast or slowly, and miss the right moment by more or less.
import { STEP, eventOf, racer, Turn } from '../events.js'
import { CHAIN, JUMPS } from '../arena.js'
export const dice = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647
// One who plays one of the sports of arena.js: look(o, dt) tells what they press now.
export class Hands {
  constructor(id, skill, seed = 7) { Object.assign(this, { id, skill, d: dice(seed), rate: 5 + 6 * skill, err: .15 * (1 - skill) + .012, now: null, plan: {}, held: false, tap: 0, foot: 'l' }) }
  look(o, dt = STEP) {
    const { id, skill, d, rate, err } = this, race = id === 'sprint' || id === 'hurdles', off = (k = 1) => (d() + d() - 1) * 2 * err * k, when = (k, w = 1) => this.plan[k] ??= off(w)
    const a = race ? o : o.now, was = this.held, pace = a.pace || 1
    if (a !== this.now) { this.now = a; this.plan = {}; this.tap = 0 }
    let feet = '', held = false, { tap, foot, plan } = this
    tap -= dt
    const mash = () => { if (tap <= 0) { feet = foot = foot === 'l' ? 'r' : 'l'; tap = 1 / rate } }
    // The time until something is at x, as one sees it.
    const soon = (x, k) => (x - a.x) / Math.max(1, a.v || a.vx) / pace <= -when(k) * .6
    if (a.done) held = false
    else if (id === 'sprint') { if (!a.react) held = a.t < .16 + err; else { mash(); held = !a.kicked ? a.x > 76 + when('kick') * 90 : a.x > 98.3 + when('dip') * 12 } }
    else if (id === 'hurdles') { const m = a.marks[a.at]; if (!a.react) { if (a.t > .15 + err) feet = 'l' } else if (m && (m.x - a.x) / Math.max(3, a.v) <= when('m' + a.at, .75)) if (m.k === 'act') held = !was; else feet = m.k }
    else if (id === 'long') { if (a.phase === 'run') { mash(); held = soon(-.1 - err * 1.6, 'board') } else { if (a.vy > -1.6) mash(); held = a.vy < 0 && a.y / -a.vy < .25 + when('out') } }
    else if (id === 'high') {
      if (a.phase === 'run') { mash(); held = soon(-1.5, 'at') } else if (a.phase === 'dip') held = a.dips < .16 + when('dip', .4)
      else held = !a.arched ? skill > .15 && a.points[1][0] > -.15 + when('arch') : a.arched && !a.kick && a.points[2][0] < .12 + when('legs')
    } else if (id === 'vault') {
      if (a.phase === 'run') { mash(); held = soon(-3.45, 'at') } else if (a.phase === 'bends') { if (a.up < 1) mash(); held = a.swing < 87 + when('let') * 110 } else held = a.points[2][0] > .02 + when('push')
    } else if (id === 'shot') { if (a.phase === 'run') held = a.t > .4; else if (a.phase === 'sink') held = a.load < .98 + when('sink'); else if (a.phase === 'chain') { const [k, at] = CHAIN[a.got.length] || []; if (k && a.c >= at + when(k, .8)) if (k === 'act') held = !was; else feet = k } }
    else if (id === 'javelin') { if (a.phase === 'run') { mash(); held = soon(-.15 - err * 1.5, 'line') } else if (tap <= 0) { const want = a.thing.vy < 0 && a.thing.y < 5 ? -3 : 8 + when('hold') * 60; if (Math.abs(a.tilt - want + a.thing.spin * 14) > 4) { feet = a.tilt + a.thing.spin * 14 < want ? 'l' : 'r'; tap = .1 + err } } }
    else if (id === 'archery') {
      if (a.phase !== 'fly') {
        const want = a.goal.move ? 0 : -a.wind
        if (Math.abs(a.ax - want) > .3) { if (tap <= 0) { feet = a.ax < want ? 'r' : 'l'; tap = .1 } } else { held = true; const [x, y] = a.sight, [mx, my] = a.spot(a.t + .34); if (a.drawn > 1.1 && Math.hypot(x + a.wind - mx, y - my) < (.8 + err * 22) * a.goal.size) held = !was ? true : a.drawn > 5.4 ? false : d() > .3 - skill * .1 }
      }
    } else if (id === 'tramp') {
      if (a.bed >= 0) held = a.bed > .17 + when('b' + a.count, .7) && !a.pressed
      else if (a.down <= 0) {
        const j = a.count, T = a.time
        if (!a.way) { if (a.y > .1) feet = j % 2 ? 'r' : 'l' } else {
          const most = Math.max(1, Math.floor(((plan['T' + j] ??= T) - .3 - err * 2) * 9.2 / 6.283)), goal = Math.max(1, most - (j > 5 ? 1 : 0)) * 6.283
          if (j > 1 && skill > .5 && a.twists < (j >> 1) % 3 && tap <= 0) { feet = 'l'; tap = .15 }
          held = Math.abs(a.lands) + a.spin * a.way * .05 < goal + when('t' + j) * 5
        }
      }
    }
    Object.assign(this, { held, tap, foot })
    return { feet, hit: held && !was, held, let: was && !held }
  }
}
export function play(id, skill, seed = 7) {
  const e = eventOf(id), h = new Hands(id, skill, seed), race = e.kind === 'race', o = race ? racer(e) : new Turn(e, h.d)
  if (id === 'sprint') { for (let i = 0; i < 120; i++) o.wait({ feet: '', hit: false, held: true, let: false }); h.held = true }
  for (let i = 0; i < 4e4 && !o.done; i++) o.step(STEP, h.look(o))
  return race ? o.result : o.best
}
