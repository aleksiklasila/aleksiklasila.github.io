// Strokes as they are sent, against the same strokes as they really go.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Ball } from '../physics.js'
import { STEP, speedOf, dice } from '../shared.js'
import { next, make } from '../courses.js'
import { record, Table, Track, fine, Clock } from '../sync.js'

const rnd = dice(7), holes = []
for (let i = 0, last = null; i < 10; i++) holes.push(last = next({}, last, holes.map(h => h.kind), rnd))

test('what the others see is what happened, and it is small', () => {
  let most = 0, big = 0, sum = 0, n = 0
  for (const h of holes) for (let k = 0; k < 6; k++) {
    const hole = make(h), b = new Ball(hole, hole.tee.x, hole.tee.y, hole.tee.z), a = hole.tee.a + (rnd() - .5), p = .2 + rnd() * .8, c = rnd() * 9
    const m = JSON.parse(JSON.stringify({ ...record(hole, [{ i: 0, ball: b }], 0, a, p, c, false), k: 0 })), size = JSON.stringify(m).length, seen = new Ball(hole, 0, 0, 0), t = new Track(m.w[0])
    assert.ok(fine(m, 1))
    b.strike(a, speedOf(p))
    let clock = c, time = 0
    while (b.state === 'rolls') {
      clock += STEP; time += STEP; b.step(clock)
      if (b.state !== 'rolls') break
      t.put(seen, time); if (!t.over) most = Math.max(most, Math.hypot(b.x - seen.x, b.y - seen.y, b.z - seen.z))
    }
    t.put(seen, 99)
    assert.deepEqual([seen.x, seen.y, seen.z, seen.state], [b.x, b.y, b.z, b.state])
    big = Math.max(big, size); sum += size; n++
  }
  assert.ok(most < .012, `off by ${most}`)
  assert.ok(big < 40000 && sum / n < 6000, `${big} ${sum / n}`)
})
test('a ball that is hit goes along, and lies still for all in the same place', () => {
  const hole = make(holes[0]), { tee } = hole, a = new Ball(hole, tee.x, tee.y, tee.z), b = new Ball(hole, tee.x + Math.cos(tee.a) * .4, tee.y, tee.z + Math.sin(tee.a) * .4), was = b.x
  const m = record(hole, [{ i: 0, ball: a }, { i: 1, ball: b }], 0, tee.a, .3, 0, true)
  assert.deepEqual(m.w.map(o => o.i), [0, 1])
  assert.ok(Math.hypot(m.w[1].at[0] - b.x, m.w[1].at[2] - b.z) > .1, `${m.w[1].at}`); assert.ok(m.w[1].l[0] > 0); assert.ok(m.e.some(e => e[1] === 'knock'))
  assert.equal(record(hole, [{ i: 0, ball: a }, { i: 1, ball: b }], 0, tee.a, .3, 0, false).w.length, 1)
  assert.equal(b.x, was, 'the real ones stay where they are')
})
test('what makes no sense is left aside', () => {
  const good = { t: 'hit', i: 0, a: 1, p: .5, c: 0, k: 0, w: [{ i: 0, l: [0, 0, 0, 0, 9, 1, 1, 1], how: 'still', at: [0, 0, 0] }], e: [] }
  assert.ok(fine(good, 1))
  for (const bad of [{ i: 3 }, { a: 'x' }, { w: [] }, { e: 5 }, { w: [{ ...good.w[0], how: 'toString' }] }, { w: [{ ...good.w[0], l: [0, 0, 0, 0, null, 1, 1, 1] }] }, { w: [{ ...good.w[0], l: [9, 0, 0, 0, 0, 1, 1, 1] }] }, { e: [[0, 'nope', 1]] }]) assert.ok(!fine({ ...good, ...bad }, 1), JSON.stringify(bad))
})
test('the clock goes by what was the least late', () => {
  const c = new Clock(); for (let i = 0; i < 12; i++) c.hear(i, i + .1 + (i % 3) * .2)
  assert.ok(Math.abs(c.off(12, 12) + .1) < 1e-9)
})

// Where a ball is at a time of the clock, by what was sent.
const where = (m, i, c) => { const b = { x: 0, y: 0, z: 0 }, w = m.w.find(o => o.i === i); return w && c >= m.c + w.l[0] * STEP ? (new Track(w).put(b, c - m.c), b) : null }
test('strokes at the same time: what is shown already never changes, and they hit each other', () => {
  let hits = 0
  for (const h of holes) for (const late of [0, .12, .3]) {
    const hole = make(h), { tee } = hole, at = d => new Ball(hole, tee.x + Math.cos(tee.a) * d, tee.y, tee.z + Math.sin(tee.a) * d), a = at(0), b = at(.5), c = at(.25), t = new Table(hole)
    const first = t.add([{ i: 0, ball: a }, { i: 1, ball: b }, { i: 2, ball: c }], 0, tee.a + Math.PI / 2, .25, 1, 1)
    // The other one strikes, and the host hears of it later.
    const own = record(hole, [{ i: 1, ball: b }, { i: 2, ball: c }], 1, tee.a + Math.PI, .5, 1.1, true), now = 1.1 + late
    const both = t.add([{ i: 1, ball: b }, { i: 2, ball: c }], 1, tee.a + Math.PI, .5, 1.1, now)
    const same = (x, y, what) => assert.ok(!x || !y || Math.hypot(x.x - y.x, x.y - y.y, x.z - y.z) < .012, `${h.kind} ${late} ${what} ${JSON.stringify([x, y])}`)
    same(where(first, 0, now), where(both, 0, now), 'the first goes on')
    same(where(own, 1, now), where(both, 1, now), 'the second is where its player saw it')
    if (both.w.some(o => o.i === 2)) { hits++; same(where(own, 2, now), where(both, 2, now), 'and what it hit') }
  }
  assert.ok(hits > 5, `${hits}`)
})
