// Turning the phone: on a made-up phone that is held in the hand and turned.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Tilt } from '../tilt.js'

const RAD = Math.PI / 180, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
// Turns v around the axis k by a.
const spin = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), x = cross(k, v), d = dot(k, v) * (1 - c); return v.map((n, i) => n * c + x[i] * s + k[i] * d) }
// The room: x right, y up, z to the player. lean: how far the phone lies back.
// kind: 1 for phones that tell where up is, -1 for iPhones.
function phone(angle, lean, kind) {
  let right = [1, 0, 0], up = spin([0, 1, 0], [1, 0, 0], -lean * RAD), out = cross(right, up)
  const tilt = new Tilt()
  return {
    out: () => out, right: () => right,
    // speed in degrees per second around an axis of the room, for some time.
    move(axis, speed, time, shake = 0) {
      const sum = { left: 0, up: 0 }, dt = 1 / 60
      for (let t = 0; t < time - 1e-9; t += dt) {
        const k = typeof axis === 'function' ? axis() : axis, w = k.map(v => v * speed)
        right = spin(right, k, speed * RAD * dt); up = spin(up, k, speed * RAD * dt); out = cross(right, up)
        // The axes of the phone itself: with the picture turned by angle.
        const c = Math.cos(angle * RAD), s = Math.sin(angle * RAD), x = right.map((v, i) => v * c + up[i] * s), y = right.map((v, i) => -v * s + up[i] * c), n = () => (Math.random() - .5) * shake
        const g = [0, 9.8 * kind, 0], r = tilt.turn({ alpha: dot(w, x) + n(), beta: dot(w, y) + n(), gamma: dot(w, out) + n() }, { x: dot(g, x) + n(), y: dot(g, y) + n(), z: dot(g, out) + n() }, angle, dt)
        sum.left += r.left / RAD; sum.up += r.up / RAD
      }
      return sum
    }
  }
}
const close = (a, b, e, what) => assert.ok(Math.abs(a - b) < e, `${what}: ${a.toFixed(1)} and not ${b}`)

test('turning to the left turns the view to the left, however the phone is held', () => {
  for (const angle of [0, 90, 270, -90, 180]) for (const lean of [0, 20, 45, 70]) for (const kind of [1, -1]) {
    const what = `angle ${angle} lean ${lean} kind ${kind}`
    const a = phone(angle, lean, kind).move([0, 1, 0], 60, .5), b = phone(angle, lean, kind).move([0, 1, 0], -60, .5)
    close(a.left, 30, 1.5, what); close(a.up, 0, 1.5, what); close(b.left, -30, 1.5, what)
  }
})

test('leaning the phone back looks up, and does not turn', () => {
  for (const angle of [90, 270]) for (const lean of [10, 45]) for (const kind of [1, -1]) {
    const p = phone(angle, lean, kind), s = p.move(p.right, 40, .5)
    close(s.up, 20, .5, `angle ${angle} up`); close(s.left, 0, .5, `angle ${angle} left`)
  }
})

test('there and back again ends where it began, also when shaken', () => {
  for (const kind of [1, -1]) {
    const p = phone(90, 40, kind), sum = { left: 0, up: 0 }, add = s => { sum.left += s.left; sum.up += s.up }
    for (let i = 0; i < 6; i++) { add(p.move([0, 1, 0], 90, .4, 3)); add(p.move(p.right, 50, .3, 3)); add(p.move(p.right, -50, .3, 3)); add(p.move([0, 1, 0], -90, .4, 3)) }
    close(sum.left, 0, 3, 'left'); close(sum.up, 0, 3, 'up')
  }
})

test('a still hand keeps still, a turn like that of a wheel does little, and nonsense does nothing', () => {
  const p = phone(90, 30, 1), s = p.move([0, 1, 0], 0, 10, 1.5)
  close(s.left, 0, 1, 'left'); close(s.up, 0, 1, 'up')
  close(phone(90, 0, -1).move([0, 0, 1], 60, .3).left, 0, 4, 'wheel')
  const t = new Tilt()
  for (const r of [null, {}, { alpha: null, beta: null, gamma: null }, { alpha: NaN, beta: NaN, gamma: NaN }]) assert.equal(t.turn(r, null, 0, .016), null)
  assert.ok(t.turn({ alpha: 1, beta: 9, gamma: 0 }, null, 0, .016).left > 0)
})
