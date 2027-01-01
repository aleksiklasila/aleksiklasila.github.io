// What moves, floors of any outline, cannons, gates and shortcuts.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Hole, Patch } from '../field.js'
import { Ball, roll } from '../physics.js'
import { SPOTS, PLACES, KINDS, PLAIN, TIERS, LONGS, build, clash, kindOf } from '../holes.js'
import { LOOKS, lookOf } from '../looks.js'
import { BALL } from '../shared.js'

const base = (...l) => { const h = new Hole(); for (const o of l) { const p = new Patch({ x: 0, z: 0, a: 0, L: 6, w: 2, ...o }); h.patches.push(p) } h.cup = { x: 50, y: 0, z: 0, r: .14 }; h.low = -.5; return h }
const on = (h, x, z = 0, y = BALL) => new Ball(h, x, y, z)
// The first one of a kind that can be played.
const find = (kind, f = () => true, tier = 2, long = 0) => { for (const p of SPOTS) if (PLACES[p].kinds[kind]) for (let s = 1; s < 80; s++) { const h = build(p, tier, s, long, kind); if (!clash(h) && f(h)) return h } }

test('a platform takes a ball that lies on it along, and brings it back', () => {
  const h = base({ kind: 'line', move: { x: 1, w: 1, f: 0 } }), b = on(h, 3); h.moves = h.patches
  b.strike(0, .4); let far = 0
  for (let i = 0; i < 400 && b.state === 'rolls'; i++) { b.step(i / 240); far = Math.max(far, Math.abs(b.x - 3)) }
  assert.ok(b.state !== 'out' && far > .1, `${b.state} ${far}`)
})
test('all that moves is back after the period of its hole', () => {
  let n = 0
  for (const kind of ['raft', 'lift', 'sinkers', 'gears', 'floes', 'deck']) {
    const h = find(kind, h => h.patches.some(p => p.move)); if (!h) continue
    const at = t => { h.at(t); return h.patches.map(p => [p.ox, p.oy, p.oz, p.tip].map(v => +(v || 0).toFixed(3) + 0)) }
    assert.deepEqual(at(1.3), at(1.3 + h.period), kind); n++
  }
  assert.ok(n > 2)
})
test('a floor of any outline ends at its edge', () => {
  const h = base({ kind: 'poly', L: 4, w: 4, pts: [[0, -2], [4, 0], [0, 2]] }), f = {}
  assert.ok(h.floor(1, 0, .01, f)); assert.ok(!h.floor(3.5, 1.5, .01, f))
  assert.equal(roll(on(h, 1), 1.2, 4, 0).state, 'out')
})
test('cannons and gates bring the ball to where they say', () => {
  for (const kind of ['cannon', 'portals']) {
    const h = find(kind), g = h.pipes.find(g => g.how); assert.ok(g, kind)
    const f = {}, [x, y, z] = g.land || g.path.at(-1); assert.ok(h.floor(x, z, y + .1, f, .5), kind)
  }
})
test('a well pulls the ball, a white one pushes it away', () => {
  for (const [v, q] of [[2, -1], [-2, 1]]) {
    const h = base({ kind: 'line', L: 9, w: 9 }); h.patches[0].zone?.({}); h.patches[0].zones.push({ type: 'well', s: 4, t: 0, rs: 1.6, rt: 1.6, v, a: 0 })
    const b = roll(on(h, 2, .9), 0, 4, 0); assert.ok((b.z - .9) * q > .02, `${v} ${b.z}`)
  }
})
test('a vent throws the ball up only while it blows', () => {
  const at = f => { const h = base({ kind: 'line', L: 9, w: 3 }); h.patches[0].zones.push({ type: 'spring', s: 4, t: 0, rs: 9, rt: 9, v: 1.7, pulse: { w: .001, f } }); const b = on(h, 2).strike(0, 2); let high = 0; for (let i = 0; i < 200; i++) { b.step(i / 240); high = Math.max(high, b.y) } return high }
  assert.ok(at(Math.PI / 2) > .15); assert.ok(at(-Math.PI / 2) < .06)
})
test('each place has its own holes and looks', () => {
  for (const kind in KINDS) assert.ok(SPOTS.some(p => PLACES[p].kinds[kind]), kind)
  for (const p of SPOTS) {
    const mine = Object.keys(PLACES[p].kinds); assert.ok(mine.length >= 17 && mine.every(k => KINDS[k]), p)
    for (const q of SPOTS) if (p !== q) { const same = mine.filter(k => PLACES[q].kinds[k]).length; assert.ok(same < mine.length * .5, `${p} ${q} ${same} of ${mine.length}`) }
    for (let s = 0; s < 60; s++) assert.ok(PLACES[p].kinds[kindOf(p, s % 6, s)])
    assert.equal(LOOKS[p].floor > 0 && LOOKS[p].wall > 0 && !!LOOKS[p].trim, true)
  }
  assert.equal(new Set(SPOTS.map(p => LOOKS[p].trim)).size, SPOTS.length)
  // A showpiece is only at one place, and plain holes come as often as those.
  for (const kind in KINDS) if (!PLAIN.has(kind)) assert.equal(SPOTS.filter(p => PLACES[p].kinds[kind]).length, 1, kind)
  for (const p of SPOTS) { let n = 0; for (let s = 0; s < 2000; s++) n += PLAIN.has(kindOf(p, 2, s)); assert.ok(n > 850 && n < 1150, `${p} ${n}`) }
})
test('the weather is part of the picture only, and day is never night', () => {
  for (const p of SPOTS) {
    const l = Array.from({ length: 40 }, (_, seed) => lookOf({ place: p, seed, long: 0 })); assert.ok(new Set(l.map(o => o.turf + o.falls + o.sky)).size > 1, p)
    if (LOOKS[p].moods.some(m => !m.dark)) for (let seed = 0; seed < 40; seed++) assert.ok(!lookOf({ place: p, seed, long: 0 }, true).dark)
  }
})
test('no number in a hole is broken, and few are hard by being narrow', () => {
  let n = 0, narrow = 0, links = 0
  for (const p of SPOTS) for (const t of TIERS.keys()) for (const long of LONGS.keys()) for (let s = 1; s < 12; s++) {
    const h = build(p, t, s, long); n++; if (h.style === 'narrow') narrow++; if (h.links) links++
    for (const q of h.patches) assert.ok([q.x, q.z, q.a, q.L, q.w, ...q.keys.flat().filter(v => typeof v === 'number'), ...(q.pts || []).flat(), ...q.walls.flatMap(w => [w.a, w.b])].every(Number.isFinite), `${p} ${t} ${s} ${long} ${h.kind}`)
    assert.ok([h.cup.x, h.cup.y, h.cup.z, h.tee.x, h.tee.y, h.tee.z].every(Number.isFinite))
  }
  assert.ok(narrow < n * .16, `${narrow} of ${n}`); assert.ok(links > n * .1, `${links} of ${n}`)
})
test('the way winds in another manner at each place', () => {
  const own = SPOTS.map(p => Object.entries(PLACES[p].turns).sort((a, b) => b[1] - a[1])[0][0])
  assert.equal(new Set(own).size, SPOTS.length)
})
