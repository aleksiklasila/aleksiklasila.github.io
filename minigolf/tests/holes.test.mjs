// The holes: the same for the same seed, and good to play.
import test from 'node:test'
import assert from 'node:assert/strict'
import { SPOTS, LEVELS, LONGS, KINDS, build, clash } from '../holes.js'
import { judge, Flow } from '../bot.js'
import { pool, plan, make, codeOf, courseOf, LENGTHS, TOUR, MIXED } from '../courses.js'

const flat = h => JSON.stringify([h.patches, h.segs, h.posts, h.movers, h.pipes, h.cup, h.tee])

test('a seed always gives the same hole', () => {
  for (const kind in KINDS) assert.equal(flat(build('canyon', 2, 11, 2, kind)), flat(build('canyon', 2, 11, 2, kind)))
  assert.notEqual(flat(build('canyon', 2, 11, 0, 'lane')), flat(build('canyon', 2, 12, 0, 'lane')))
})
test('there are plenty of each kind everywhere, and nothing in them collides', () => {
  for (const p of SPOTS) for (const l of LEVELS.keys()) for (const long of LONGS.keys()) {
    const all = pool(p, l, long), n = {}
    for (const { seed, par } of all) { assert.ok(par >= 2 && par <= 9); const h = build(p, l, seed, long); n[h.kind] = (n[h.kind] || 0) + 1; assert.equal(clash(h), '', `${p} ${l} ${long} ${seed} ${h.kind}`) }
    assert.equal(Object.keys(n).length, Object.keys(KINDS).length)
  }
})
test('some of them, played again (if not: node minigolf/tools/seeds.mjs)', () => {
  for (const [i, p] of SPOTS.entries()) { const l = pool(p, i, i), h = l[(i * 31 + 5) % l.length], j = judge(build(p, i, h.seed, i), 4, 60); assert.equal(j.bad, '', `${p} ${h.seed}`); assert.equal(j.par, h.par, 'physics or holes changed: run tools/seeds.mjs') }
})
test('the length one asks for is what one gets', () => {
  // How far it is along the ground from the tee to the cup.
  const way = long => { let sum = 0, n = 0; for (const p of SPOTS) for (const { seed } of pool(p, 1, long).slice(0, 12)) { const h = build(p, 1, seed, long), d = new Flow(h).dist(h.tee.x, h.tee.y, h.tee.z); assert.ok(d < 99); sum += d; n++ } return sum / n }
  const l = [...LONGS.keys()].map(way)
  for (let i = 1; i < l.length; i++) assert.ok(l[i] > l[i - 1] * 1.25, l.join())
  for (const count of LENGTHS) for (let long = 0; long < MIXED; long++) assert.ok(plan({ place: 'garden', level: 0, count, long, seed: 9 }).every(h => h.long === long))
  assert.equal(new Set(plan({ place: 'garden', level: 0, count: 9, long: MIXED, seed: 9 }).map(h => h.long)).size, 4)
})
test('a code brings a course back, and nothing else gets through', () => {
  for (const place of [...SPOTS, TOUR]) for (const count of LENGTHS) for (let long = 0; long <= MIXED; long++) { const c = { place, level: 2, count, long, seed: 51234 }; assert.deepEqual(courseOf(codeOf(c)), c); assert.deepEqual(plan(c), plan(courseOf(codeOf(c)))) }
  for (const bad of ['', null, 'G', 'G50A', 'X10A', 'G10ABCDE', 'G105ABC', '<b>', {}]) assert.equal(courseOf(bad), null)
})
test('a course has as many holes as it should, all of different kinds', () => {
  for (const place of [...SPOTS, TOUR]) for (let seed = 0; seed < 30; seed++) { const l = plan({ place, level: seed % 4, count: 18, long: seed % 5, seed }); assert.equal(l.length, 18); assert.equal(new Set(l.map(h => h.kind)).size, 18) }
  const h = make(plan({ place: 'winter', level: 1, count: 3, long: 1, seed: 5 })[0]); assert.ok(h.par && h.name && h.tee)
})
