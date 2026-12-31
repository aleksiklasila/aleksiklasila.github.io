// The ball: rolls, stops, bounces, drops and jumps like one would expect.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Hole, Patch, parts, track, lifted } from '../field.js'
import { Ball, roll, meet, loose } from '../physics.js'
import { BALL, WALL } from '../shared.js'

function lane(o = {}, cup = { x: 50, y: 0, z: 0, r: .14 }) {
  const h = new Hole(), p = new Patch({ kind: 'line', x: 0, z: 0, a: 0, L: 30, w: 2, ...o })
  p.wall('side', 1, 0, p.L); p.wall('side', -1, 0, p.L); p.wall('end', 0, -1, 1); p.wall('end', p.L, -1, 1, o.end ?? WALL)
  h.patches.push(p); h.cup = cup; h.low = -.5
  return h
}
const at = (h, x = 1, z = 0, y = BALL) => new Ball(h, x, y, z)

test('twice as fast goes four times as far', () => {
  const a = roll(at(lane()), 0, 2, 0).x - 1, b = roll(at(lane()), 0, 4, 0).x - 1
  assert.ok(Math.abs(b / a - 4) < .15, `${a} ${b}`)
})
test('it stays on the lane at any speed and angle', () => {
  for (let i = 0; i < 40; i++) { const b = roll(at(lane({ L: 5 })), i * .37, 2 + i % 7, 0); assert.equal(b.state, 'still'); assert.ok(b.x > 0 && b.x < 5 && Math.abs(b.z) < 1) }
})
test('a slow ball drops into the cup, a fast one goes over it', () => {
  const cup = { x: 3, y: 0, z: 0, r: .14 }
  assert.equal(roll(at(lane({}, cup)), 0, 2.4, 0).state, 'in')
  assert.equal(roll(at(lane({}, cup)), 0, 7.5, 0).state, 'still')
  assert.equal(roll(at(lane({}, cup)), 0, 1, 0).state, 'still')
})
test('too soft up a hill comes back down', () => {
  const h = lane({ keys: [[0, 0], [2, 0], [4, .6], [30, .6]] })
  assert.ok(roll(at(h), 0, 2.5, 0).x < 2.6); const b = roll(at(h), 0, 5.5, 0); assert.ok(b.x > 4 && Math.abs(b.y - .65) < .01)
})
test('off a ramp it flies, and over an edge it is out', () => {
  const h = lane({ L: 3, keys: [[0, 0], [1.6, 0], [3, .3, 'k']], end: -.012 }), p = new Patch({ kind: 'line', x: 4, z: 0, a: 0, L: 20, w: 2 })
  h.patches.push(p)
  let high = 0
  const b = at(h).strike(0, 6); while (b.state === 'rolls') { b.step(0); high = Math.max(high, b.air) }
  assert.equal(b.state, 'still'); assert.ok(b.x > 4 && high > .2)
  assert.equal(roll(at(h), 0, 3.6, 0).state, 'out')
})
test('there may be another floor above', () => {
  const h = lane(); h.patches.push(new Patch({ kind: 'line', x: 2, z: 0, a: 0, L: 4, w: 2, keys: [[0, .7], [4, .7]], thin: true }))
  const f = {}
  assert.ok(h.floor(3, 0, 0, f) && f.y === 0); assert.ok(h.floor(3, 0, .8, f) && f.y === .7)
  assert.ok(Math.abs(roll(at(h), 0, 2.2, 0).y - BALL) < .005)
})
test('sand stops, ice does not', () => {
  const s = lane(); s.patches[0].zones.push({ type: 'sand', s: 3, t: 0, rs: 1, rt: 1, box: true }); const i = lane(); i.patches[0].zones.push({ type: 'ice', s: 3, t: 0, rs: 1, rt: 1, box: true })
  const [a, b, c] = [s, lane(), i].map(h => roll(at(h), 0, 3, 0).x); assert.ok(a < b && b < c)
})
test('a bend is the same place there and back', () => {
  const p = new Patch({ kind: 'arc', x: 1, z: 2, a: .4, q: -1, R: 1.5, L: 1.5 * 4.7, w: 1 })
  for (const s of [0, 1, 3, 5, 7]) for (const t of [-.4, 0, .4]) { const [x, z] = p.world(s, t), l = p.local(x, z, {}); assert.ok(Math.abs(l.s - s) < 1e-6 && Math.abs(l.t - t) < 1e-6) }
})
test('what moves is back after its time', () => {
  const m = { kind: 'slide', x: 0, y: 0, z: 0, a: 0, w: 2, far: .5, len: .2, r: .05 }
  assert.ok(parts(m, 1)[0].every((v, i) => Math.abs(v - parts(m, 1 + Math.PI)[0][i]) < 1e-9))
})
const looped = () => {
  const h = lane({ L: 12 }), R = .4, pts = [], ups = []
  for (let i = 0; i <= 72; i++) { const g = i / 72 * Math.PI * 2; pts.push([4 + Math.sin(g) * R, BALL + R * (1 - Math.cos(g)), .3 * i / 72]); ups.push([-Math.sin(g), Math.cos(g), 0]) }
  h.tracks.push(track(pts, ups, { loop: R }))
  return h
}
test('a loop carries a fast ball over, and drops one that is too slow', () => {
  const top = v => { const h = looped(), b = at(h).strike(0, v), seen = new Set(); let y = 0; while (b.state === 'rolls') { b.step(0, s => seen.add(s)); y = Math.max(y, b.y) } return { y, x: b.x, z: b.z, seen, state: b.state } }
  const f = top(6.5); assert.ok(f.seen.has('rail') && !f.seen.has('drop') && f.y > .8 && f.x > 5 && f.z > .2, JSON.stringify(f))
  const s = top(4.3); assert.ok(s.seen.has('drop') && s.x < 5.5, JSON.stringify(s)); assert.equal(s.state, 'still')
  const w = top(3.4); assert.ok(w.y < .5 && w.state === 'still')
})
test('nothing but its speed holds the ball in a loop', () => {
  // What it loses on the way up is what the height costs, and a little drag.
  for (const v of [5, 6, 7.5]) { const b = at(looped(), 3.5).strike(0, v); let y = 0, top = 0; while (b.state === 'rolls') { b.step(0); if (b.y > y) { y = b.y; top = b.speed } } const ideal = Math.sqrt(v * v - 4 * 9.81 * .4); assert.ok(y > .84 && top < ideal && top > ideal * .85, `${v}: ${top} ${ideal}`) }
  // It needs about the root of 5 g r at the bottom to get around, and beside the loop it does nothing.
  const round = v => { const b = at(looped(), 3.5).strike(0, v); let y = 0; while (b.state === 'rolls') { b.step(0); y = Math.max(y, b.y) } return y > .84 }
  assert.ok(!round(4.2) && round(5)); let y = 0; const b = at(looped(), 3.5, -.6).strike(0, 5); while (b.state === 'rolls') { b.step(0); y = Math.max(y, b.y) } assert.ok(y < .06)
})
test('over a rail it rolls like over a hill, and flies off when it is too fast', () => {
  const rail = v => { const h = new Hole(), p = new Patch({ kind: 'line', L: 2, w: .5 }), q = new Patch({ kind: 'line', x: 4.5, L: 20, w: 2 }), pts = [], ups = []; h.patches.push(p, q); h.cup = { x: 50, y: 0, z: 0, r: .14 }; h.low = -.5
    for (let i = 0; i <= 60; i++) { const u = i / 60; pts.push([1.98 + u * 2.6, BALL + .5 * Math.sin(u * Math.PI) ** 2, 0]); ups.push([0, 1, 0]) } h.tracks.push(track(pts, ups, { rail: true }))
    const b = at(h).strike(0, v); let y = 0; while (b.state === 'rolls') { b.step(0); y = Math.max(y, b.y) } return { x: b.x, y, state: b.state } }
  const slow = rail(2.9), good = rail(4.2), fast = rail(8)
  assert.ok(slow.x < 2 && slow.y < .5, JSON.stringify(slow)); assert.ok(good.state === 'still' && good.x > 4.6 && good.y < .56, JSON.stringify(good)); assert.ok(fast.y > .6, JSON.stringify(fast))
})
test('a pipe lets the ball out faster the further it fell', () => {
  const out = H => { const h = lane({ L: 3 }); h.pipes.push({ x: 2, y: 0, z: 0, r: .18, out: 0, path: [[2, -.06, 0], [2, -H, 0], [4, -H, 0]] }); h.low = -9; const b = at(h).strike(0, 1.8); while (!b.pipe && b.state === 'rolls') b.step(0); while (b.pipe) b.step(0); return b.speed }
  assert.ok(out(1.5) > out(.4) && out(.4) >= .8, `${out(1.5)} ${out(.4)}`)
})
test('a spring throws it up, a belt takes it along, wind blows it aside', () => {
  const on = (type, o) => { const h = lane(); h.patches[0].zones.push({ type, s: 3, t: 0, rs: .4, rt: 1, box: true, ...o }); return h }
  const b = at(on('spring', { v: 2.75 })).strike(0, 4); let y = 0; while (b.state === 'rolls') { b.step(0); y = Math.max(y, b.y) } assert.ok(y > .3 && y < .6, y)
  const c = roll(at(on('belt', { a: Math.PI / 2, v: 1 })), 0, 2.8, 0); assert.ok(c.z > .3 && c.state === 'still', c.z)
  const w = roll(at(on('wind', { a: Math.PI / 2, v: .9 })), 0, 2.8, 0); assert.ok(w.z > .05 && w.state === 'still', w.z)
  // The wind leaves alone what lies still.
  assert.ok(Math.abs(roll(at(on('wind', { a: Math.PI / 2, v: .9 }), 3), 0, .1, 0).z) < .1)
})
test('a drawbridge holds the ball only while it is down', () => {
  const make = () => { const h = lane({ L: 3, end: -.012 }), m = { w: 1, f: 0 }; h.patches.push(new Patch({ kind: 'line', x: 3, z: 0, a: 0, L: 2, w: 2, thin: true, timed: m }), new Patch({ kind: 'line', x: 5, z: 0, a: 0, L: 20, w: 2 })); return [h, m] }
  const [h, m] = make(); assert.equal(lifted(m, Math.PI / 2), 0); assert.equal(lifted(m, Math.PI * 1.5), 1)
  assert.equal(roll(at(h), 0, 5, .3).state, 'still'); assert.equal(roll(at(h), 0, 4, 3.6).state, 'out')
})
test('no ball goes on for ever between bumpers', () => {
  const h = lane({ L: 5 }); h.posts.push({ x: 2, z: 0, r: .12, y0: -.1, y1: .2, kick: 1.6, e: .8 }, { x: 3, z: 0, r: .12, y0: -.1, y1: .2, kick: 1.6, e: .8 })
  const b = roll(at(h, 2.5), 0, 3, 0); assert.equal(b.state, 'still'); assert.ok(b.time < 12, b.time)
})
test('a ball falls into a round hole, and is out once it is under the water', () => {
  // High above the ground, so that it would fall far.
  const h = lane({ keys: [[0, 2], [30, 2]] }), p = h.patches[0]; p.voids.push({ s: 3, t: 0, r: .3, s0: 2.7, s1: 3.3, t0: -.3, t1: .3 }); p.wall('round', .3, 0, Math.PI * 2, -.012, 3, 3, 0); h.pools.push({ x: 3, z: 0, a: 0, l: .6, w: .6, y: 1.87, inner: true })
  const b = roll(at(h, 1, 0, 2 + BALL), 0, 2.5, 0); assert.equal(b.state, 'out'); assert.ok(b.y > 1.6, b.y); assert.ok(b.over())
  assert.equal(roll(at(h, 1, .5, 2 + BALL), 0, 4, 0).state, 'still')
})
test('a turntable takes the ball around, and lets go of it again', () => {
  const h = lane(); h.patches[0].zones.push({ type: 'table', s: 3, t: 0, rs: .8, rt: .8, v: 1.8 })
  const b = at(h, 1, -.3).strike(0, 2.6); let side = 0; while (b.state === 'rolls') { b.step(0); side = Math.max(side, b.z) }
  assert.ok(side > .1, side); assert.equal(b.state, 'still'); assert.ok(Math.hypot(b.x - 3, b.z) > .79); assert.ok(b.time < 20, b.time)
})
test('a barrier stops the ball only while it is down, and a ram pushes it', () => {
  const bar = f => { const h = lane(); h.movers.push({ kind: 'lift', x: 3, y: .07, z: 0, a: 0, w: 1e-6, f, r: .04, len: .97 }); return roll(at(h), 0, 4, 0).x }
  assert.ok(bar(-Math.PI / 2) < 3 && bar(Math.PI / 2) > 5)
  const h = lane(); h.movers.push({ kind: 'ram', x: 3, y: .08, z: 1, a: -Math.PI / 2, w: 1.5, f: -Math.PI / 2, r: .075, len: 1 })
  // Slow enough to be in front of it when it comes out.
  const b = at(h, 2.9, .5).strike(0, .3); while (b.time < 3) b.step(b.time); assert.ok(b.z < .3, b.z)
})
// Lets two balls roll until both lie still.
function both(a, b) { let hard = 0, n = 0; while ((a.state === 'rolls' || b.state === 'rolls') && n++ < 9999) { for (const o of [a, b]) if (o.state === 'rolls') o.step(0); if (a.state === 'rolls' || b.state === 'rolls') hard = Math.max(hard, meet(a, b)) } return hard }
test('a ball that hits another one straight stops, and the other one goes on', () => {
  const h = lane(), a = at(h, 1).strike(0, 4), b = at(h, 2), alone = roll(at(h, 1), 0, 4, 0).x
  assert.ok(both(a, b) > 3); assert.ok(a.x < 2.3, `${a.x}`); assert.ok(b.x > 4 && b.x < alone + .2, `${b.x} ${alone}`)
  assert.equal(a.state, 'still'); assert.equal(b.state, 'still')
})
test('from the side they part at an angle, and nothing gets faster', () => {
  const h = lane(), a = at(h, 1, .05).strike(0, 4), b = at(h, 2)
  while (!meet(a, b)) a.step(0)
  assert.ok(b.vz < -.5 && a.vz > .5); assert.ok(a.speed ** 2 + b.speed ** 2 < 16.01)
})
test('a ball knocked into the cup is in', () => {
  const h = lane({}, { x: 3, y: 0, z: 0, r: .14 }), a = at(h, 1).strike(0, 2.9), b = at(h, 2); both(a, b); assert.equal(b.state, 'in')
})
test('balls in the same place let each other go, and meet the next time', () => {
  const h = lane(), a = at(h, 1), b = at(h, 1.02); loose(a, [a, b]); a.strike(0, 2)
  assert.equal(both(a, b), 0); assert.ok(Math.abs(b.x - 1.02) < 1e-9); assert.ok(a.x > 2)
  loose(a, [a, b]); a.strike(Math.PI, 3); assert.ok(both(a, b) > .5); assert.ok(b.x < .97)
})
