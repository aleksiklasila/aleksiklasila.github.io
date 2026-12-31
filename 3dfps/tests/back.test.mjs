// The picture comes back after the graphics chip was reset.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Back } from '../back.js'

const make = (o = {}) => { const s = { gone: false, works: true, renews: 0, backs: 0, ...o }; s.b = new Back({ isLost: () => s.gone, renew: () => { s.renews++; if (s.works) s.gone = false; return s.works }, back: () => { s.backs++ } }); return s }
test('what the browser gives back is used, and all is made anew once', () => {
  const s = make()
  assert.equal(s.b.check(0), false)
  s.b.gone(10); s.b.gone(20)
  assert.equal(s.b.check(500), true)
  s.b.came(); s.b.came()
  assert.equal(s.b.check(9e5), false)
  assert.deepEqual([s.renews, s.backs], [0, 1])
})
test('a loss nobody told of is seen, and another canvas takes over', () => {
  const s = make({ gone: true })
  assert.equal(s.b.check(0), true)
  assert.equal(s.b.check(1000), true)
  assert.equal(s.b.check(3000), false)
  assert.deepEqual([s.renews, s.backs], [1, 1])
})
test('it is tried again and again, but not in every picture', () => {
  const s = make({ gone: true, works: false })
  for (let t = 0; t < 60000; t += 16) assert.equal(s.b.check(t), true)
  assert.ok(s.renews > 4 && s.renews < 12, `${s.renews}`)
  s.works = true
  for (let t = 60000; t < 71000; t += 16) s.b.check(t)
  assert.equal(s.b.lost, false)
  assert.equal(s.backs, 1)
})
