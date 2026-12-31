// The menu of one player in split screen, gone through with a gamepad.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Steps, Own } from '../own.js'

const pad = (down = [], x = 0, y = 0) => ({ axes: [x, y, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ value: +down.includes(i), pressed: down.includes(i) })) })
// How often it moves within a time, with this held.
const moves = (s, p, from, to, fast) => { let n = 0; for (let t = from; t < to; t += 16) if (s.read(p, t, fast).go) n++; return n }

test('what was held as it opened does nothing until it was let go', () => {
  const s = new Steps()
  assert.deepEqual(s.read(pad([9, 13]), 0), { go: null, hit: [], both: false })
  assert.equal(moves(s, pad([9, 13]), 16, 2000), 0)
  s.read(pad(), 2000)
  assert.deepEqual(s.read(pad([9]), 2016).hit, [9])
  assert.deepEqual(s.read(pad([9]), 2032).hit, [])
})
test('one push is one step, held it goes on, and along a scale faster', () => {
  const s = new Steps()
  s.read(pad(), 0)
  assert.deepEqual(s.read(pad([], 0, 1), 16).go, [0, 1])
  assert.equal(moves(s, pad([], 0, 1), 32, 300), 0)
  const slow = moves(s, pad([], 0, 1), 300, 1500)
  s.read(pad(), 1500)
  const fast = moves(s, pad([15]), 1516, 2984, true)
  assert.ok(slow > 5 && fast > slow * 1.4, `${slow} ${fast}`)
})
test('a stick pushed aslant goes up and down only', () => {
  const s = new Steps()
  s.read(pad(), 0)
  assert.deepEqual(s.read(pad([], .8, -.8), 16).go, [0, -1])
})

// Without a page: what it does, and not how it looks.
function make() {
  const log = [], box = { hidden: true, replaceChildren() { }, parentElement: { classList: { add() { }, remove() { } } } }
  const o = new Own(box, { rows: () => [{ label: 'a', show: () => '', by: d => log.push(d) }, { label: 'b', act: () => log.push('act') }], shut: () => log.push('shut') })
  o.draw = () => { o.rows = o.on.rows() }
  o.open()
  o.frame(pad(), 0)
  let t = 0
  const tap = b => { o.frame(pad([b]), t += 1000); o.frame(pad(), t += 16) }
  return { o, log, tap, box }
}
test('left and right change a value, A does what is written, and it goes around', () => {
  const { o, log, tap } = make()
  tap(15); tap(14); tap(13); tap(15); tap(0); tap(13); tap(12)
  assert.deepEqual(log, [1, -1, 'act'])
  assert.equal(o.at, 1)
})
test('B, the menu button and Escape close it, once, and then nothing counts', () => {
  for (const shut of [m => m.tap(1), m => m.tap(9), m => m.o.key('Escape')]) {
    const m = make()
    shut(m); m.tap(15); m.o.close()
    assert.deepEqual(m.log, ['shut'])
    assert.equal(m.box.hidden, true)
  }
})
test('a controller that is gone changes nothing', () => {
  const { o, log } = make()
  o.frame(undefined, 5000)
  assert.ok(o.isOpen)
  assert.deepEqual(log, [])
})
