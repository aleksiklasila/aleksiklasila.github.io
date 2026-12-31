// The holes: the same for the same seed, and good to play.
import test from 'node:test'
import assert from 'node:assert/strict'
import { SPOTS, LEVELS, LONGS, KINDS, build, clash } from '../holes.js'
import { judge, Flow } from '../bot.js'
import { pool, plan, make, codeOf, courseOf, fresh, LENGTHS, TOUR, MIXED } from '../courses.js'
import { Records, idOf, medal } from '../records.js'

const flat = h => JSON.stringify([h.patches, h.segs, h.posts, h.movers, h.pipes, h.cup, h.tee])

test('a seed always gives the same hole', () => {
  for (const kind in KINDS) assert.equal(flat(build('canyon', 2, 11, 2, kind)), flat(build('canyon', 2, 11, 2, kind)))
  assert.notEqual(flat(build('canyon', 2, 11, 0, 'lane')), flat(build('canyon', 2, 12, 0, 'lane')))
})
test('there are plenty everywhere, and nothing in them collides', () => {
  const kinds = new Set()
  for (const p of SPOTS) for (const l of LEVELS.keys()) for (const long of LONGS.keys()) {
    const all = pool(p, l, long), n = new Set()
    for (const { tier, seed, par } of all) { assert.ok(par >= 2 && par <= 9); const h = build(p, tier, seed, long); n.add(h.kind); kinds.add(h.kind); assert.equal(clash(h), '', `${p} ${l} ${long} ${seed} ${h.kind}`) }
    assert.ok(all.length >= 27 && n.size >= 20, `${p} ${l} ${long}: ${all.length} ${n.size}`)
  }
  assert.equal(kinds.size, Object.keys(KINDS).length)
})
test('each level is harder than the one before, whatever the place and the length', () => {
  for (const p of SPOTS) for (const long of LONGS.keys()) for (const l of LEVELS.keys()) {
    const all = pool(p, l, long).map(h => h.hard)
    assert.ok(all.every((v, i) => !i || v >= all[i - 1]))
    // A short one of a level is harder than a huge one of the level before, too.
    if (l) for (const other of LONGS.keys()) for (const q of SPOTS) assert.ok(all[0] > pool(q, l - 1, other).at(-1).hard, `${p} ${l} ${long}`)
  }
  // The cup is the same for all: only the way there differs.
  assert.equal(new Set(SPOTS.flatMap(p => [...LEVELS.keys()].map(l => make({ ...pool(p, l, 0)[0], place: p, level: l, long: 0 }).cup.r))).size, 1)
})
test('the length one asks for is what one gets', () => {
  // How far it is along the ground from the tee to the cup.
  const way = long => { let sum = 0, n = 0; for (const p of SPOTS) for (const { tier, seed } of pool(p, 1, long).slice(0, 12)) { const h = build(p, tier, seed, long), d = new Flow(h).dist(h.tee.x, h.tee.y, h.tee.z); assert.ok(d < 99); sum += d; n++ } return sum / n }
  const l = [...LONGS.keys()].map(way)
  for (let i = 1; i < l.length; i++) assert.ok(l[i] > l[i - 1] * 1.25, l.join())
  for (const count of LENGTHS) for (let long = 0; long < MIXED; long++) assert.ok(plan({ place: 'garden', level: 0, count, long, seed: 9 }).every(h => h.long === long))
  assert.equal(new Set(plan({ place: 'garden', level: 0, count: 9, long: MIXED, seed: 9 }).map(h => h.long)).size, 4)
})
test('a code brings a course back, and nothing else gets through', () => {
  for (const place of [...SPOTS, TOUR]) for (const count of LENGTHS) for (let long = 0; long <= MIXED; long++) { const c = { place, level: 4, count, long, seed: 51234 }; assert.deepEqual(courseOf(codeOf(c)), c); assert.deepEqual(plan(c), plan(courseOf(codeOf(c)))) }
  for (const bad of ['', null, 'G', 'G60A', 'X10A', 'G10ABCDE', 'G105ABC', '<b>', {}]) assert.equal(courseOf(bad), null)
})
test('a course has as many holes as it should, all of different kinds', () => {
  for (const place of [...SPOTS, TOUR]) for (let seed = 0; seed < 30; seed++) { const l = plan({ place, level: seed % 5, count: 18, long: seed % 5, seed }); assert.equal(l.length, 18); assert.equal(new Set(l.map(h => h.kind)).size, 18) }
  const h = make(plan({ place: 'winter', level: 1, count: 3, long: 1, seed: 5 })[0]); assert.ok(h.par && h.name && h.tee)
})
test('the roughest ones defend their cup, and leave a way to it', () => {
  let sentries = 0, other = 0
  for (const p of SPOTS) for (const long of LONGS.keys()) for (const { tier, seed, par } of pool(p, 4, long).filter(h => h.tier > 3).slice(0, 6)) {
    const h = build(p, tier, seed, long), near = m => Math.hypot(m.x - h.cup.x, m.z - h.cup.z)
    assert.ok(new Flow(h).dist(h.tee.x, h.tee.y, h.tee.z) < 99); assert.ok(par <= 9)
    if (h.movers.some(m => m.flat && near(m) < .01)) sentries++; else other++
  }
  assert.ok(sentries && other)
})
test('rounds one after the other are not alike, also when one gives up at once', () => {
  for (const [place, level, long] of [['garden', 0, 1], ['volcano', 0, 3], ['winter', 4, 0], [TOUR, 2, MIXED]]) {
    const r = new Records(), firsts = []
    for (let i = 0; i < 12; i++) { const h = plan(fresh({ place, level, count: 9, long }, r.seen))[0]; r.met(h); firsts.push(idOf(h)) }
    assert.equal(new Set(firsts).size, 12, `${place} ${firsts}`)
    // A whole round shares nothing with the one before.
    const a = plan(fresh({ place, level, count: 9, long }, r.seen)); a.forEach(h => r.met(h)); const b = plan(fresh({ place, level, count: 9, long }, r.seen)).map(idOf), n = a.filter(h => b.includes(idOf(h))).length
    assert.ok(n <= (long === 3 ? 2 : 1), `${place} ${n}`)
  }
})
test('no hole opens far more rounds than others', () => {
  const n = {}; for (let seed = 0; seed < 600; seed++) { const id = idOf(plan({ place: 'garden', level: 0, count: 9, long: 1, seed: seed * 997 })[0]); n[id] = (n[id] || 0) + 1 }
  assert.ok(Math.max(...Object.values(n)) < 60 && Object.keys(n).length > 50)
})
