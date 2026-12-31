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
  const r = new Round(['a', 'b'], [2], true)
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
test('a hole with a high par allows more strokes', () => { const r = new Round(['a'], [9]); for (let i = 0; i < 17; i++) assert.equal(r.stroke('still').done, false); assert.equal(r.stroke('still').picked, true) })
test('names of results', () => { assert.equal(term(1, 3), 'Hole in one!'); assert.equal(term(2, 3), 'Birdie!'); assert.equal(term(3, 3), 'Par') })
test('strokes against par', () => { assert.equal(signed(0), 'E'); assert.equal(signed(2), '+2') })
