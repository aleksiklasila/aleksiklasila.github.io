// Controllers as different browsers show them.
import test from 'node:test'
import assert from 'node:assert/strict'

let list = []
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/130.0', maxTouchPoints: 10, getGamepads: () => list }, configurable: true })
const { usual, KeyPad, keyOf, pads, phone, far } = await import('../wire.js')
const pad = (n, axes, mapping = '', down = []) => ({ index: 0, id: 'x', connected: true, mapping, axes, buttons: Array.from({ length: n }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 })) })

test('a PC or TV that says it can be touched is no phone', () => { assert.equal(phone, false); assert.equal(far, false) })

test('another order becomes the usual one', () => {
  const same = pad(17, [0, 0, 0, 0], 'standard')
  assert.equal(usual(same), same)
  const p = usual(pad(11, [.1, .2, 1, .3, .4, -1, 0, -1], '', [0, 7, 10]))
  assert.deepEqual(p.axes, [.1, .2, .3, .4])
  assert.deepEqual(p.buttons.map((b, i) => b.pressed ? i : -1).filter(i => i >= 0), [0, 6, 9, 11, 12])
  // Triggers that were never touched say 0, and not -1.
  assert.equal(usual(pad(11, [0, 0, 0, 0, 0, 0, 0, 0])).buttons[7].value, 0)
  const q = usual(pad(12, [0, 0, .5, .6], '', [7]))
  assert.deepEqual([q.axes[2], q.axes[3], q.buttons[7].pressed, q.buttons.length], [.5, .6, true, 16])
})

test('one in another order counts from its first press on', () => {
  list = [pad(16, [0, 0, 0, 0])]
  assert.equal(pads(100).length, 0)
  list = [pad(16, [0, 0, 0, 0], '', [0])]
  assert.equal(pads(200).length, 1)
  list = [pad(16, [0, 0, 0, 0]), null]
  assert.equal(pads(300).length, 1)
  list = [pad(2, [0, 0], '', [0])]
  assert.equal(pads(400).length, 0)
})

test('keys of a controller make one', () => {
  const k = new KeyPad()
  assert.equal(keyOf({ key: 'GamepadA', keyCode: 0 }), 0)
  assert.equal(keyOf({ key: 'Unidentified', keyCode: 218 }), 23)
  assert.equal(keyOf({ key: 'a', keyCode: 65 }), -1)
  for (const n of [0, 5, 7, 16, 22]) k.key(n, true)
  const p = k.pad
  assert.deepEqual(p.buttons.map((b, i) => b.pressed ? i : -1).filter(i => i >= 0), [0, 4, 7])
  assert.deepEqual(p.axes, [0, -1, 1, 0])
  for (const n of [0, 5, 7, 16, 22]) k.key(n, false)
  assert.ok(k.pad.buttons.every(b => !b.pressed) && k.pad.axes.every(a => !a))
})
