// Buttons, keys and sticks.
import test from 'node:test'
import assert from 'node:assert/strict'
import { PADS, KEYS, DOES, WALKS, CURVES, Look, bind, padMap, keyMap, stick } from '../binds.js'

test('every layout has a button for everything, and none does two things', () => {
  for (const [k, { map }] of Object.entries(PADS)) {
    for (const [a] of DOES) assert.ok(map[a]?.length, `${k} ${a}`)
    const all = Object.values(map).flat()
    assert.equal(new Set(all).size, all.length, k)
  }
  const all = Object.values(KEYS).flat()
  assert.equal(new Set(all).size, all.length)
  for (const [a] of [...DOES, ...WALKS]) assert.ok(KEYS[a].length, a)
})

test('a new button leaves what it did before, and nonsense that was saved is left out', () => {
  const m = bind(PADS.usual.map, 'jump', 5)
  assert.deepEqual([m.jump, m.nade, PADS.usual.map.nade], [[5], [4], [5, 4]])
  assert.deepEqual(padMap('own', { jump: [3, 'x', 99], fire: 7 }).jump, [3])
  assert.deepEqual(padMap('own', { jump: [3] }).fire, [7])
  assert.equal(padMap('nothing').jump[0], 0)
  assert.deepEqual(keyMap({ jump: ['KeyX'] }).jump, ['KeyX'])
  assert.deepEqual(keyMap(null).jump, ['Space'])
})

test('a stick rests, turns the same way at every speed, and reaches all of it', () => {
  assert.equal(stick(.05, .08, .12).m, 0)
  for (const l of [.2, .5, 1]) for (let a = 0; a < 6.2; a += .3) { const s = stick(Math.cos(a) * l, Math.sin(a) * l, .12); assert.ok(Math.abs(Math.atan2(s.y, s.x) - Math.atan2(Math.sin(a), Math.cos(a))) < 1e-9) }
  assert.equal(stick(.7, .7, .12).m, 1)
  for (const { f } of Object.values(CURVES)) { let last = 0; for (let m = 0; m <= 1.0001; m += .02) { const v = f(Math.min(1, m)); assert.ok(v >= last - 1e-9 && v <= 1.0001, `${m} ${v}`); last = v } assert.ok(Math.abs(f(0)) < 1e-9 && Math.abs(f(1) - 1) < 1e-9) }
  const l = new Look()
  const slow = l.turn(1, 0, .12, 'usual', .016).x
  for (let i = 0; i < 40; i++) l.turn(1, 0, .12, 'usual', .016)
  assert.ok(l.turn(1, 0, .12, 'usual', .016).x > slow * 1.3)
  assert.ok(l.turn(1, 0, .12, 'usual', .016, true).x <= slow * 1.01)
})
