// The holes: the same for the same seed, and good to play.
import test from 'node:test'
import assert from 'node:assert/strict'
import { SPOTS, LEVELS, KINDS, build, clash } from '../holes.js'
import { judge } from '../bot.js'
import { pool, plan, make, codeOf, courseOf, LENGTHS, TOUR } from '../courses.js'

const flat = h => JSON.stringify([h.patches, h.segs, h.posts, h.movers, h.pipes, h.cup, h.tee])

test('a seed always gives the same hole', () => {
  for (const kind in KINDS) assert.equal(flat(build('canyon', 2, 11, kind)), flat(build('canyon', 2, 11, kind)))
  assert.notEqual(flat(build('canyon', 2, 11, 'lane')), flat(build('canyon', 2, 12, 'lane')))
})
test('there are plenty of each kind everywhere, and nothing in them collides', () => {
  for (const p of SPOTS) for (const l of LEVELS.keys()) {
    const all = pool(p, l), n = {}
    for (const { seed, par } of all) { assert.ok(par >= 2 && par <= 6); const h = build(p, l, seed); n[h.kind] = (n[h.kind] || 0) + 1; assert.equal(clash(h), '', `${p} ${l} ${seed} ${h.kind}`) }
    assert.equal(Object.keys(n).length, Object.keys(KINDS).length)
  }
})
test('some of them, played again (if not: node minigolf/tools/seeds.mjs)', () => {
  for (const [i, p] of SPOTS.entries()) { const l = pool(p, i), h = l[(i * 31 + 5) % l.length], j = judge(build(p, i, h.seed), 4, 60); assert.equal(j.bad, '', `${p} ${h.seed}`); assert.equal(j.par, h.par, 'physics or holes changed: run tools/seeds.mjs') }
})
test('a code brings a course back, and nothing else gets through', () => {
  for (const place of [...SPOTS, TOUR]) for (const count of LENGTHS) { const c = { place, level: 2, count, seed: 51234 }; assert.deepEqual(courseOf(codeOf(c)), c); assert.deepEqual(plan(c), plan(courseOf(codeOf(c)))) }
  for (const bad of ['', null, 'G', 'G50A', 'X10A', 'G10ABCDE', '<b>', {}]) assert.equal(courseOf(bad), null)
})
test('a course has as many holes as it should, all of different kinds', () => {
  for (const place of [...SPOTS, TOUR]) for (let seed = 0; seed < 30; seed++) { const l = plan({ place, level: seed % 4, count: 18, seed }); assert.equal(l.length, 18); assert.equal(new Set(l.map(h => h.kind)).size, 18) }
  const h = make(plan({ place: 'winter', level: 1, count: 3, seed: 5 })[0]); assert.ok(h.par && h.name && h.tee)
})
