// The quality of the picture follows the device, but does not go up and down.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Pace } from '../pace.js'

// cost: how many milliseconds all pixels take. hz: of the screen.
function run(cost, hz, seconds) {
  const p = new Pace(), t = 1000 / hz
  let scale = 1, changes = 0
  for (let ms = 0; ms < seconds * 1000;) {
    const one = Math.max(1, Math.ceil((3 + cost * scale * scale) / t - .02)) * t + (Math.random() - .5) * .6
    ms += one
    const s = p.add(one, scale, 1)
    if (s) { scale = s; changes++ }
  }
  return { scale, changes }
}
test('a quick device stays as it is', () => { for (const hz of [60, 120, 144]) assert.deepEqual(run(4, hz, 60), { scale: 1, changes: 0 }) })
test('a slow one finds its place in a few steps and stays there', () => {
  for (const cost of [18, 24, 40]) { const r = run(cost, 60, 240); assert.ok(r.changes <= 6, `${cost}: ${r.changes}`); assert.ok(r.scale < 1 && 3 + cost * r.scale ** 2 < 17 || r.scale === .5, `${cost}: ${r.scale}`) }
})
test('what is slow for another reason keeps its pixels', () => {
  const p = new Pace()
  let scale = 1, changes = 0
  for (let i = 0; i < 2000; i++) { const s = p.add(55 + Math.random() * 4, scale, 1); if (s) { scale = s; changes++ } }
  assert.ok(scale === 1 && changes <= 6, `${scale} ${changes}`)
})
test('a slow one gets there within a few seconds', () => { const r = run(60, 60, 8); assert.equal(r.scale, .5) })
test('one that can never do it stops at half', () => { const r = run(200, 60, 60); assert.equal(r.scale, .5); assert.ok(r.changes <= 5) })
