// What people who press at some speed reach in each sport.
import test from 'node:test'
import assert from 'node:assert/strict'
import { play } from './hands.mjs'
import { High, Vault, Hurdles, Tramp } from '../arena.js'
import { MEDALS, target, medal, racer, EVENTS, eventOf, Racer, Pacer, Turn, Attempt, STEP, HURDLES, SECTOR, points, guess, better } from '../events.js'

const none = { feet: '', hit: false, held: false, let: false }
// Someone who presses rate times a second, and acts as well as the plan says.
function fingers(rate) {
  let t = 0, n = 0, was = false
  return (held) => { t += STEP; let feet = ''; if (t * rate > n) { feet = n++ % 2 ? 'l' : 'r' } const o = { feet, hit: held && !was, held, let: was && !held }; was = held; return o }
}
export function race(id, rate) {
  const r = new Racer(eventOf(id)), f = fingers(rate)
  while (!r.done) r.step(STEP, f(r.breath < .2 && !r.breathes))
  return r
}
export function attempt(id, rate) {
  const a = new Attempt(eventOf(id)), f = fingers(rate)
  let held = false, n = 0
  while (!a.done && n++ < 1e5) {
    if (id === 'hammer') held = a.t > 6 && Math.abs(Math.atan2(Math.sin(a.spin), Math.cos(a.spin))) < .12
    else held = a.phase === 'run' ? a.x > -.15 : a.phase === 'hold' ? a.angle < 45 : a.phase === 'plant'
    a.step(STEP, f(held))
  }
  return a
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
    else if (id === 'lift') {
      if (a.phase === 'run') { if (tap < 0) { feet = a.foot === 'l' ? 'r' : 'l'; tap = .06 + err } } else if (a.phase === 'catch') held = a.mark > .66 + when(a); else if (tap < 0 && Math.abs(a.tilt + a.turn * .5) > .12) { feet = a.tilt + a.turn * .5 > 0 ? 'l' : 'r'; tap = .08 + err }
    } else if (id === 'ski') {
      if (a.phase === 'ready') held = true; else if (a.phase === 'run') held = a.x > -1.5 - Math.abs(when(a)) * 25; else { held = a.high < 2 && !was; if (tap < 0 && Math.abs(a.tilt + a.turn * .5) > .1) { feet = a.tilt + a.turn * .5 > 0 ? 'l' : 'r'; tap = .1 + err } }
    }
    t.step(STEP, { feet, hit: held && !was, held, let: was && !held })
  }
  return t.best
}
const CALM = ['skeet', 'lift', 'ski', 'kayak'], FAST = ['triple', 'hammer', 'swim'].map(eventOf)
const OWN = ['sprint', 'hurdles', 'long', 'high', 'vault', 'shot', 'javelin', 'archery', 'tramp']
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
const reach = (id, rate) => { const e = eventOf(id); return e.kind === 'race' ? race(id, rate).result : attempt(id, rate).result }

test('slow fingers get some points in every sport, fast ones more, and hardly anyone a record', () => {
  for (const e of FAST) {
    const l = [4, 7, 10, 14].map(r => reach(e.id, r)), p = l.map(r => points(e, r))
    console.log(e.id.padEnd(9), l.map((r, i) => `${r?.toFixed(2)} (${p[i]})`).join('  '))
    assert(p[0] > 0 && p[0] < p[1] && p[1] < p[2] && p[2] < p[3], e.id)
    assert(p[1] > 350 && p[2] < 950 && p[3] < 1100, e.id)
  }
})
test('in the others skill counts: a beginner gets something, a good one much more', () => {
  for (const id of OWN) {
    const e = eventOf(id), l = [0, .3, .6, 1].map(k => { const all = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => play(id, k, i * 97)).map(r => [points(e, r), r]).sort((a, b) => a[0] - b[0]); return all[4] }), p = l.map(o => o[0])
    console.log(id.padEnd(9), l.map(o => `${o[1]} (${o[0]})`).join('  '))
    assert(p[0] > 0 && p[0] < p[1] && p[1] < p[2] && p[2] < p[3], id)
    assert(p[1] > 230 && p[1] < 800 && p[3] > 700 && p[3] < 1100, id)
  }
})
test('one foot alone does not run', () => {
  const r = racer(eventOf('sprint'))
  for (let i = 0; i < 600; i++) r.step(STEP, { ...none, feet: 'l' })
  assert(r.x < 8)
})
test('over the line is a foul, and so is a hammer beside the sector', () => {
  for (const id of ['long', 'triple', 'javelin']) { const t = new Turn(eventOf(id)), a = t.now, f = fingers(8); while (!a.done) a.step(STEP, f(false)); assert.equal(a.foul, 'Over the line') }
  const h = new Attempt(eventOf('hammer'))
  h.legs.v = 6; h.spin = (SECTOR + 5) * Math.PI / 180
  h.sling()
  while (!h.done) h.step(STEP, none)
  assert.equal(h.foul, 'Out of the sector')
})
// What the body does decides, not a number.
const jump = (bar, arch, v = 7.5) => {
  const a = new High(eventOf('high'), bar, () => .5); a.x = -1.75; a.legs.v = v; a.phase = 'dip'
  while (!a.done) a.step(STEP, { ...none, held: a.phase === 'dip' ? a.dips < .16 : arch && a.points[2][0] < .12, hit: a.phase === 'fly' && arch && !a.arched })
  return a
}
test('a bar that the body touches falls, one it does not touch stays', () => {
  const low = jump(1.6, true), over = jump(3, true)
  assert(low.cleared && !low.rod.off && low.rod.y === 1.6)
  assert(!over.cleared && over.foul)
  let good = 0, flat = 0
  for (let bar = 1.4; bar < 2.8; bar += .02) { if (jump(bar, true).cleared) good = bar; const f = jump(bar, false); if (f.cleared) flat = bar; else if (f.hitBy) { assert(f.rod.off); for (let i = 0; i < 400; i++) f.step(STEP, none); assert(f.rod.y < bar - .5, 'it lies below') } }
  assert(good > flat + .06, `arching helps: ${good} ${flat}`)
})
test('who runs on without a jump takes the bar along', () => {
  for (const K of [High, Vault]) { const a = new K(eventOf(K === High ? 'high' : 'vault'), 2, () => .5), f = fingers(8); while (!a.done) a.step(STEP, f(false)); assert(a.rod.off && a.foul === 'Ran into the bar') }
})
test('hurdles: who hammers all buttons is slower than who keeps the rhythm, and who does not jump falls', () => {
  const r = new Hurdles(eventOf('hurdles')), f = fingers(11)
  while (!r.done) r.step(STEP, f(false))
  assert(r.fell.size === 10 && r.result > play('hurdles', .5) + 4)
})
test('trampoline: the same again counts half', () => {
  const a = new Tramp(eventOf('tramp'), 0, () => .5)
  const flip = () => { a.y = .001; a.vy = -1; a.bed = -1; a.way = -1; a.rot = -2 * Math.PI; a.tuck = 0; a.step(STEP, none) }
  flip(); flip()
  assert.equal(a.list[1].p, a.list[0].p / 2)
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
  while (!t.done) { const a = t.now; t.step(STEP, { ...none, hit: a.phase === 'run', held: a.phase === 'sink' && a.load < (t.list.length ? .5 : .98) }) }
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
