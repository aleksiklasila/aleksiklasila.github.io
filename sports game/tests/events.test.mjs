// What people who press at some speed reach in each sport.
import test from 'node:test'
import assert from 'node:assert/strict'
import { MEDALS, target, medal, racer, EVENTS, eventOf, Racer, Pacer, Turn, Attempt, STEP, HURDLES, SECTOR, points, guess, better } from '../events.js'

const none = { feet: '', hit: false, held: false, let: false }
// Someone who presses rate times a second, and acts as well as the plan says.
function fingers(rate) {
  let t = 0, n = 0, was = false
  return (held) => { t += STEP; let feet = ''; if (t * rate > n) { feet = n++ % 2 ? 'l' : 'r' } const o = { feet, hit: held && !was, held, let: was && !held }; was = held; return o }
}
export function race(id, rate) {
  const r = new Racer(eventOf(id)), f = fingers(rate)
  while (!r.done) r.step(STEP, f(id === 'hurdles' ? r.next < 10 && HURDLES[r.next] - r.x < r.v * .23 && r.air < 0 : id === 'swim' ? r.breath < .2 && !r.breathes : false))
  return r
}
export function attempt(id, rate, { at = 45, bar = 0, press = null } = {}) {
  const a = new Attempt(eventOf(id), bar), f = fingers(rate)
  let held = false, n = 0
  while (!a.done && n++ < 1e5) {
    if (id === 'hammer') held = a.t > 6 && Math.abs(Math.atan2(Math.sin(a.spin), Math.cos(a.spin))) < .12
    else if (a.phase === 'run') held = id === 'shot' ? a.t > 6 : a.x > (press ?? (-.15))
    else if (a.phase === 'hold') held = id === 'high' ? a.angle > at : a.angle < at
    else if (a.phase === 'swing') held = a.swing < 88
    else held = a.phase === 'plant'
    a.step(STEP, f(held))
  }
  return a
}
// The highest bar.
export function top(id, rate) {
  let best = null
  for (let bar = 1; bar < 8; bar += .05) if ([80, 75, 70, 65, 60].some(at => [-2, -1.5, -1.1, -.8].some(press => attempt(id, rate, { at, bar, press }).cleared))) best = bar
  return best
}
// The ones for calm hands: err is how far off one is, in seconds.
function calm(id, err) {
  let seed = 7
  const dice = () => (seed = seed * 16807 % 2147483647) / 2147483647, off = () => (dice() - .5) * 2 * err
  if (id === 'kayak') { const r = racer(eventOf(id)); let o = off(); while (!r.done) { const go = r.since >= r.beat + o; if (go) o = off(); r.step(STEP, { ...none, feet: go ? r.side : '' }) } return r.result }
  const t = new Turn(eventOf(id), dice), late = new Map(), when = k => { if (!late.has(k)) late.set(k, off()); return late.get(k) }
  let held = false, n = 0, tap = 0
  while (!t.done && n++ < 4e4) {
    const a = t.now, was = held
    let feet = ''
    held = false; tap -= STEP
    if (a.done) held = false
    else if (id === 'skeet') { for (const c of a.clays) if (!c.hit && !c.gone && a.t >= c.at + when(c)) c.side === 'act' ? held = true : feet += c.side; if (was) held = false }
    else if (id === 'archery') {
      const want = -a.wind * .85, k = a.shots.length
      if (a.phase === 'run') { if (Math.abs(a.ax - want) > .35) { if (tap < 0) { feet = a.ax < want ? 'r' : 'l'; tap = .1 } } else held = true } else held = a.phase === 'hold' && a.ay + a.sway[1] < when('a' + k) * 9
    } else if (id === 'lift') {
      if (a.phase === 'run') { if (tap < 0) { feet = a.foot === 'l' ? 'r' : 'l'; tap = .06 + err } } else if (a.phase === 'catch') held = a.mark > .66 + when(a); else if (tap < 0 && Math.abs(a.tilt + a.turn * .5) > .12) { feet = a.tilt + a.turn * .5 > 0 ? 'l' : 'r'; tap = .08 + err }
    } else if (id === 'ski') {
      if (a.phase === 'ready') held = true; else if (a.phase === 'run') held = a.x > -1.5 - Math.abs(when(a)) * 25; else { held = a.high < 2 && !was; if (tap < 0 && Math.abs(a.tilt + a.turn * .5) > .1) { feet = a.tilt + a.turn * .5 > 0 ? 'l' : 'r'; tap = .1 + err } }
    } else if (a.bed >= 0) held = a.bed > .16 + Math.abs(when('b' + a.count)) * .5
    else if (tap < 0) {
      // As many flips as there is time for, and corrected on the way.
      const air = (a.vy + Math.sqrt(a.vy ** 2 + 19.6 * a.y)) / 9.81
      if (air > .12 + err) { const all = Math.floor((air + Math.abs(a.rot) / 9) * 9 / 6.283) || 1, want = (all * 6.283 - a.rot) / air; if (Math.abs(want - a.spin) > 1 + err * 8) feet = want > a.spin ? 'r' : 'l' } tap = .06 + err / 3
    }
    t.step(STEP, { feet, hit: held && !was, held, let: was && !held })
  }
  return t.best
}
const CALM = ['skeet', 'archery', 'lift', 'ski', 'kayak', 'tramp'], FAST = EVENTS.filter(e => !CALM.includes(e.id))
test('a calm hand counts in the others', () => {
  for (const id of CALM) {
    const e = eventOf(id), l = [.22, .12, .06, .02].map(x => calm(id, x)), p = l.map(r => points(e, r))
    console.log(id.padEnd(9), l.map((r, i) => `${r} (${p[i]})`).join('  '))
    assert(p[0] < p[2] && p[1] < p[3] && p[2] < 1060 && p[3] > 750, id)
  }
})
test('gold is harder than silver, and exactly enough is enough', () => {
  for (const e of EVENTS) { const l = MEDALS.map((_, i) => target(e, i)); l.forEach((r, i) => assert.equal(medal(e, r), i, e.id)); assert(better(e, l[0], l[1]) && better(e, l[1], l[2]), e.id) }
})
const reach = (id, rate) => { const e = eventOf(id); return e.kind === 'race' ? race(id, rate).result : e.kind === 'high' ? top(id, rate) : attempt(id, rate).result }

test('slow fingers get some points in every sport, fast ones more, and hardly anyone a record', () => {
  for (const e of FAST) {
    const l = [4, 7, 10, 14].map(r => reach(e.id, r)), p = l.map(r => points(e, r))
    console.log(e.id.padEnd(9), l.map((r, i) => `${r?.toFixed(2)} (${p[i]})`).join('  '))
    assert(p[0] > 0 && p[0] < p[1] && p[1] < p[2] && p[2] < p[3], e.id)
    assert(p[1] > 350 && p[2] < 950 && p[3] < 1100, e.id)
  }
})
test('one foot alone does not run', () => {
  const r = new Racer(eventOf('sprint'))
  for (let i = 0; i < 600; i++) r.step(STEP, { ...none, feet: 'l' })
  assert(r.x < 5)
})
test('over the line is a foul, and so is a hammer beside the sector', () => {
  const a = new Attempt(eventOf('long')), f = fingers(8)
  while (!a.done) a.step(STEP, f(false))
  assert.equal(a.foul, 'Over the line')
  const h = new Attempt(eventOf('hammer'))
  h.legs.v = 6; h.spin = (SECTOR + 5) * Math.PI / 180
  h.sling()
  while (!h.done) h.step(STEP, none)
  assert.equal(h.foul, 'Out of the sector')
})
test('a hurdle that is not jumped costs time', () => {
  const r = new Racer(eventOf('hurdles')), f = fingers(9)
  while (!r.done) r.step(STEP, f(false))
  assert.equal(r.fell.size, 10)
  assert(r.result > race('hurdles', 9).result + 3)
})
test('those who do nothing are done some day', () => {
  for (const e of EVENTS) {
    const r = e.kind === 'race' ? racer(e) : new Turn(e)
    let n = 0
    while (!r.done && n++ < 3e4) r.step(STEP, none)
    assert(r.done && points(e, r.result ?? r.best) < 200, e.id)
  }
})
test('three attempts, and the best one counts', () => {
  const t = new Turn(eventOf('shot'))
  t.now.legs.v = 8
  while (!t.done) { const a = t.now; t.step(STEP, { feet: '', hit: a.phase === 'run' && a.v > 1, held: a.phase === 'hold' && a.angle < 40, let: false }); if (a !== t.now) t.now.legs.v = 5 }
  assert.equal(t.list.length, 3)
  assert.equal(t.best, t.list[0])
})
test('those of the computer come in when they should', () => {
  for (const e of EVENTS) for (const level of ['easy', 'normal', 'hard']) {
    const g = guess(e, level), p = points(e, g)
    assert(p > 150 && p < 950, `${e.id} ${level} ${p}`)
    if (e.kind !== 'race') continue
    const r = new Pacer(e, g)
    while (!r.done) r.step(STEP)
    assert(Math.abs(r.t - g) < .05)
  }
  assert(better(eventOf('sprint'), 10, 11) && better(eventOf('long'), 8, 7) && better(eventOf('long'), 8, null) && !better(eventOf('long'), null, 7))
})
