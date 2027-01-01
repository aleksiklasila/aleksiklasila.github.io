// What a network does to the picture: late, uneven, lost, or nothing for a while.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as sync from '../sync.js'
import { Game } from '../sim.js'
import { Flow } from '../flow.js'
import { Link } from '../net.js'
import { WIDE } from '../physics.js'
import { STEP } from '../shared.js'
import { arena } from './arena.mjs'
import { run } from './way.mjs'

const { heard, carry, infoOf, states, state, welcome, told, Mirror } = sync, code = { ...sync, Game }
// As far as one runs in one picture.
const PACE = 5.2 / 60

test('a good network shows everyone evenly', () => {
  const r = run(code, { lag: .08, jitter: .005, lost: 0, every: 0 })
  for (const o of [r.guest, r.host]) { assert.ok(o.jump < PACE * 1.1 && !o.back, JSON.stringify(r)); assert.ok(o.behind < .17) }
})
test('so does a phone on the road: 150 ms, uneven, and one of ten lost', () => {
  for (const seed of [1, 2, 3]) {
    const r = run(code, { lag: .15, jitter: .05, lost: .1, every: 0, seed })
    for (const o of [r.guest, r.host]) { assert.ok(o.jump < PACE * 1.6 && !o.back && o.uneven < .09, JSON.stringify(r)); assert.ok(o.behind < .3) }
  }
})
test('after a third of a second of nothing they do not jump, and never go back', () => {
  for (const seed of [1, 2, 3]) {
    const r = run(code, { lag: .12, jitter: .03, lost: .07, every: 4, seed })
    for (const o of [r.guest, r.host]) assert.ok(o.jump < PACE * 3 && !o.back, JSON.stringify(r))
  }
})

test('the clock of the other one: later on a worse way, and soon right after a pause', () => {
  const play = (f, from, to, off, late) => { let t = 0; for (let n = from * 60; n < to * 60; n++) { const now = n / 60; if (n % 3 === 0) f.heard(now + off, now + late(n)); t = f.at(now) - now - off } return -t }
  const f = new Flow(), good = play(f, 0, 5, 7, () => 0), bad = play(f, 5, 15, 7, n => n % 5 ? 0 : .15), back = play(f, 15, 30, 7, () => 0)
  assert.ok(Math.abs(good - .1) < .01, `${good}`); assert.ok(bad > .19 && bad < .25, `${bad}`); assert.ok(Math.abs(back - .1) < .01, `${back}`)
  const on = play(f, 30, 32, 6, () => 0)
  assert.ok(Math.abs(on - .1) < .02, `${on}`)
})

const pair = (x = 0, y = 0, z = 0) => {
  const g = new Game({ map: arena(), mode: 'ffa' }), p = g.add({ ...infoOf({ name: 'Guest' }), bot: false }), still = { x: 0, z: 0, yaw: 0, pitch: 0 }
  p.link = {}; p.carry = carry; p.back = 0
  g.step(still); g.place(p, x, y, z, 0)
  let n = 0
  const u = (o, now) => heard(g, p, { t: 'u', n: ++n, life: p.life, x, y, z, vx: 0, vy: 0, vz: 0, a: 0, b: 0, f: 1 + 8, g: 0, ...o }, now)
  return { g, p, u, wait: k => { while (k--) g.step(still) } }
}
test('without news a guest goes on a little, not for ever', () => {
  const { p, u, wait } = pair()
  u({ vx: 5 }); wait(60)
  assert.ok(p.x > .6 && p.x < 1.3, `${p.x}`)
})
test('nor into a wall, nor off a platform, nor through the floor', () => {
  let o = pair(3.5, 0, -8)
  o.u({ vx: 7 }); o.wait(60)
  assert.ok(o.p.x <= 4 - WIDE + .01, `${o.p.x}`)
  o = pair(7.5, 1.45, -8)
  o.u({ vx: 7 }); o.wait(60)
  assert.ok(o.p.y === 1.45 && o.p.x < 8 + WIDE, `${o.p.x} ${o.p.y}`)
  o = pair(0, .5, 0)
  o.u({ vy: -9, f: 1 }); o.wait(60)
  assert.ok(Math.abs(o.p.y) < .01, `${o.p.y}`)
})
test('what was under way for longer counts from where they are by now', () => {
  const { p, u } = pair()
  for (let i = 0; i < 20; i++) u({ c: i / 30 }, 50 + i / 30)
  u({ c: 20 / 30, vx: 5 }, 50 + 20 / 30 + .1)
  assert.ok(Math.abs(p.goes.x - .5) < .1, `${p.goes.x}`)
  const at = p.goes.x
  u({ n: 3, x: 2 }); assert.equal(p.goes.x, at, 'an old one comes too late')
})

test('many are told of in parts that fit into a packet, and each counts alone', () => {
  const g = new Game({ map: arena(), mode: 'hold' })
  for (let i = 0; i < 40; i++) g.add({ name: 'N' + i, team: 1 + i % 2, kit: ['mako', 'stub'] }).back = 0
  g.step({ x: 0, z: 0, yaw: 0, pitch: 0 })
  const l = states(g), one = JSON.parse(state(g))
  assert.ok(l.length > 1 && l.every(t => t.length <= 1100), l.map(t => t.length).join())
  assert.deepEqual(l.flatMap(t => JSON.parse(t).p), one.p)
  assert.deepEqual(JSON.parse(l[0]).z, g.score)
  const m = new Mirror(JSON.parse(welcome(g, 1)), () => { }, () => { }, arena())
  for (const p of g.soldiers) { p.x = 1; p.hp = 50 }
  g.time += .05
  m.hear(JSON.parse(states(g).at(-1)))
  assert.deepEqual([m.find(40).hp, m.find(2).hp], [50, 100])
})

test('who fell stays down in a late picture, and starts where they start', () => {
  const real = performance.now
  let now = 100
  performance.now = () => now * 1000
  try {
    const g = new Game({ map: arena(), mode: 'ffa' }), still = { x: 0, z: 0, yaw: 0, pitch: 0 }, a = g.me = g.add({ name: 'A', kit: ['mako', 'stub'] }), b = g.add({ name: 'B', kit: ['mako', 'stub'] })
    b.link = {}; a.back = b.back = 0
    g.step(still); g.events.length = 0
    const m = new Mirror(JSON.parse(welcome(g, b.id)), () => { }, () => { }, arena()), o = m.find(a.id)
    const go = k => { const l = []; while (k--) { now += STEP; g.step(still); const e = told(g.events.splice(0), b.id); if (e) m.hear(JSON.parse(e)); m.hear(JSON.parse(state(g))); m.look(); l.push(o.alive) } return l }
    go(60); g.fall(a, a, 'fall', false)
    assert.ok(go(60).every(v => !v))
    a.back = 0
    assert.ok(go(1)[0] && Math.hypot(o.x - a.x, o.z - a.z) < .01)
    assert.ok(go(60).every(v => v) && Math.hypot(o.x - a.x, o.z - a.z) < .01)
  } finally { performance.now = real }
})

test('nothing new is put behind what still waits', () => {
  const sent = [], l = new Link({ open: true }, 1e4)
  l.fast = { readyState: 'open', bufferedAmount: 0, send: t => sent.push(t) }
  l.quick(['a', 'b']); l.fast.bufferedAmount = 5000; l.quick(['c'])
  assert.deepEqual(sent, ['a', 'b'])
})
