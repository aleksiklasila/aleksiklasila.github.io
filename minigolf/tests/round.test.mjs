// Turns, strokes and cards.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Round, signed, term } from '../round.js'
import { LIMIT } from '../shared.js'

test('players take turns, and those who are done are left out', () => {
  const r = new Round(['a', 'b', 'c'], [2, 3])
  assert.equal(r.now, 0); r.stroke('still'); assert.equal(r.now, 1)
  assert.equal(r.stroke('in').done, true); assert.equal(r.now, 2)
  r.stroke('still'); assert.equal(r.now, 0); r.stroke('in'); assert.equal(r.now, 2)
  assert.equal(r.stroke('in').over, true)
  assert.deepEqual(r.cards, [[2], [1], [2]])
  // The best one starts on the next hole.
  r.next(); assert.equal(r.now, 1); assert.deepEqual(r.order, [1, 0, 2])
})
test('or everyone plays a whole hole', () => {
  const r = new Round(['a', 'b'], [2], { turns: 'whole' })
  r.stroke('still'); r.stroke('still'); assert.equal(r.now, 0); r.stroke('in'); assert.equal(r.now, 1)
  assert.equal(r.stroke('in').end, true)
  assert.deepEqual(r.ranking().map(o => [o.i, o.total, o.place]), [[1, 1, 1], [0, 3, 2]])
})
test('off the course costs one more, and there is an end to it', () => {
  const r = new Round(['a'], [3])
  r.stroke('out'); assert.equal(r.strokes[0], 2)
  let o; for (let i = 0; i < 20 && !o?.done; i++) o = r.stroke('out')
  assert.equal(o.picked, true); assert.equal(r.cards[0][0], LIMIT)
})
test('a hole with a high par allows more strokes', () => { const r = new Round(['a'], [9]); for (let i = 0; i < 26; i++) assert.equal(r.stroke('still').done, false); assert.equal(r.stroke('still').picked, true) })
test('names of results', () => { assert.equal(term(1, 3), 'Hole in one!'); assert.equal(term(2, 3), 'Birdie!'); assert.equal(term(3, 3), 'Par') })
test('strokes against par', () => { assert.equal(signed(0), 'E'); assert.equal(signed(2), '+2') })
test('all at once nobody waits for a turn', () => {
  const r = new Round(['a', 'b'], [3, 3], { turns: 'all' })
  r.stroke('still', 1); r.stroke('still', 1); assert.equal(r.stroke('in', 1).over, false); assert.equal(r.stroke('in', 0).over, true)
  assert.deepEqual(r.cards, [[1], [3]])
})
test('the rules one can choose', () => {
  const free = new Round(['a'], [3], { out: 0, limit: 'none' }); free.stroke('out'); assert.equal(free.strokes[0], 1)
  for (let i = 0; i < 60; i++) assert.equal(free.stroke('late').done, false)
  const bot = new Round([{ bot: true }], [3], { limit: 'none' }); let o; for (let i = 0; i < 40 && !o?.done; i++) o = bot.stroke('still'); assert.equal(o.picked, true)
  const tight = new Round(['a'], [3], { limit: 'tight' }); for (let i = 0; i < 5; i++) assert.equal(tight.stroke('still').done, false); assert.equal(tight.stroke('still').picked, true)
})
test('most holes won, where a shared one counts for nobody', () => {
  const r = new Round(['a', 'b'], [3, 3, 3, 3], { turns: 'all', score: 'holes' }), hole = (...l) => { l.forEach((n, i) => { for (let k = 1; k <= n; k++) r.stroke(k === n ? 'in' : 'still', i) }); r.next() }
  hole(2, 3); hole(2, 3); hole(9, 1); hole(3, 3)
  assert.deepEqual(r.ranking().map(o => [o.i, o.won, o.place]), [[0, 2, 1], [1, 1, 2]])
})
test('a ball that was knocked in is done, and its turn is left out', () => {
  const r = new Round(['a', 'b', 'c'], [3]); r.stroke('still'); r.sink(1); assert.equal(r.cards[1][0], 1); assert.equal(r.now, 2)
})
test('a skipped hole starts anew with another par, and the ones before it stay', () => {
  const r = new Round(['a', 'b'], [3, 4]); r.stroke('in'); r.stroke('in'); r.next(); r.stroke('still'); r.stroke('in'); r.redo(6)
  assert.deepEqual(r.cards, [[1], [1]]); assert.deepEqual(r.strokes, [0, 0]); assert.equal(r.par, 6); assert.equal(r.over, false); assert.equal(r.now, r.order[0])
})
test('holes may come one by one, until one has had enough', () => {
  const r = new Round(['a'], [3], {}, Infinity)
  r.stroke('in'); assert.equal(r.end, false); assert.equal(r.next(4), true); assert.equal(r.par, 4); r.stroke('still'); r.stroke('in'); r.next(2); r.stroke('still')
  r.stop(); assert.deepEqual(r.pars, [3, 4]); assert.deepEqual(r.cards, [[1, 2]]); assert.equal(r.total(0), 3); assert.equal(r.versus(0), -4); assert.equal(r.end, true)
})
