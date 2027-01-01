// Strokes for the others in a room. Whoever strikes works out at once how all of it
// goes, and sends that: a few points for each ball, what is to be heard, and where it
// ends. Everyone plays it from there, also who struck. So a ball never waits for the
// network, never jumps, and ends in the same place for all.
import { Ball, meet, loose } from './physics.js'
import { STEP, speedOf, clamp } from './shared.js'

// Between two points a ball goes straight. So far may it be off.
const OFF = .004, K = 1e4, LONGEST = 60
const SOUNDS = new Set(['wall', 'kick', 'knock', 'rail', 'drop', 'spring', 'boom', 'out', 'rim', 'land', 'boost', 'pipe', 'pop', 'in', 'ground'])

class Pen {
  constructor(i, b, t) { this.i = i; this.start = t; this.l = []; this.put(t, b.x, b.y, b.z) }
  put(t, x, y, z) { this.l.push(t, Math.round(x * K), Math.round(y * K), Math.round(z * K)); this.k = [t, x, y, z]; this.v = null; this.p = null }
  add(t, b) {
    const { k, p } = this, d = t - k[0]
    if (!this.v) { this.v = [(b.x - k[1]) / d, (b.y - k[2]) / d, (b.z - k[3]) / d]; this.p = [t, b.x, b.y, b.z]; return }
    const [x, y, z] = this.v
    if (Math.hypot(b.x - k[1] - x * d, b.y - k[2] - y * d, b.z - k[3] - z * d) > OFF) { this.put(...p); return this.add(t, b) }
    this.p = [t, b.x, b.y, b.z]
  }
  end(t, b) { this.put(t, b.x, b.y, b.z); return { i: this.i, l: this.l, how: b.state, at: [b.x, b.y, b.z] } }
}

// Some balls of a hole with a clock of their own. Two that start the same way go the same way.
export class World {
  // balls: [{ i, ball }], all that lie on the course. hit: whether they hit each other.
  constructor(hole, balls, clock, hit) { Object.assign(this, { hole, clock, hit, n: 0, ev: null, l: balls.map(o => ({ i: o.i, b: Object.assign(new Ball(hole, 0, 0, 0), { x: o.ball.x, y: o.ball.y, z: o.ball.z }), pen: null, ground: '' })) }) }
  copy() {
    const w = Object.assign(Object.create(World.prototype), this), twin = new Map()
    w.l = this.l.map(o => { const b = Object.assign(Object.create(Ball.prototype), o.b, { f: {}, pipe: o.b.pipe && { ...o.b.pipe } }); twin.set(o.b, b); return { ...o, b } })
    for (const { b } of w.l) if (b.pass) b.pass = new Set([...b.pass].map(x => twin.get(x)).filter(Boolean))
    return w
  }
  get rolls() { return this.l.some(o => o.b.state === 'rolls') }
  find(i) { return this.l.find(o => o.i === i) }
  strike(i, a, p) { const { b } = this.find(i); if (this.hit) loose(b, this.l.map(o => o.b)); b.strike(a, speedOf(clamp(p, .01, 1))) }
  // From here on it is written down. ev: [step, what, how much, more, whose].
  note() { this.ev ||= []; for (const o of this.l) if (o.b.state === 'rolls') o.pen ||= new Pen(o.i, o.b, this.n) }
  step() {
    const { l, hole, ev } = this, rolls = o => o.b.state === 'rolls'
    this.n++; this.clock += STEP
    for (const o of l) if (rolls(o)) {
      o.b.step(this.clock, ev ? (what, v, more) => ev.push([this.n, what, Math.round(v * 100) / 100, what === 'boom' ? hole.pipes.indexOf(more) : +!!more, o.i]) : undefined)
      if (ev && o.b.ground !== o.ground && rolls(o)) ev.push([this.n, 'ground', o.ground = o.b.ground, 0, o.i])
    }
    if (this.hit) for (let j = 0; j < l.length; j++) for (let k = j + 1; k < l.length; k++) {
      const x = l[j], y = l[k], ok = o => rolls(o) || o.b.state === 'still'
      if (!rolls(x) && !rolls(y) || !ok(x) || !ok(y)) continue
      const lay = [x, y].filter(o => !rolls(o)), was = lay.map(o => ({ x: o.b.x, y: o.b.y, z: o.b.z })), v = meet(x.b, y.b)
      if (!v) continue
      lay.forEach((o, q) => { if (ev) o.pen ||= new Pen(o.i, was[q], this.n - 1); loose(o.b, l.filter(c => c !== x && c !== y).map(c => c.b)) })
      if (ev && v > .12) ev.push([this.n, 'knock', Math.round(v * 100) / 100, 0, x.i])
    }
    if (ev) for (const o of l) if (o.pen) o.pen.add(this.n, o.b)
  }
  // As it goes until all lie still, with the steps counted from here.
  rest() {
    const from = this.n
    while (this.rolls && this.n - from < LONGEST / STEP) this.step()
    const w = []
    for (const o of this.l) if (o.pen) { if (o.b.state === 'rolls') o.b.end('still'); const p = o.pen.end(this.n, o.b); trim(p); for (let k = 0; k < p.l.length; k += 4) p.l[k] -= from; w.push(p) }
    return { w, e: this.ev.map(e => [e[0] - from, ...e.slice(1)]) }
  }
}

// A stroke all by itself. i: whose, a, p: where to and how hard, clock: when.
export function record(hole, balls, i, a, p, clock, hit) {
  const w = new World(hole, balls, clock, hit)
  w.strike(i, a, p); w.note()
  const o = w.rest()
  o.w.sort((x, y) => (y.i === i) - (x.i === i))
  return { t: 'hit', i, a, p, c: clock, ...o }
}

// All at once, and the balls hit each other: then the host has the only world there is.
// Strokes come in late. Until now such a ball was alone with the ones that lie still,
// and from now on it is among the others. So nothing that someone saw has to change.
export class Table {
  constructor(hole) { this.hole = hole; this.world = null }
  // lies: [{ i, ball }] that do not roll, c: when it was struck, seen: who is still seen to roll. Gives what everyone has to know.
  add(lies, i, a, p, c, now, seen = []) {
    const steps = clamp(Math.round((now - c) / STEP), 0, 4 / STEP), one = new World(this.hole, lies, now - steps * STEP, true), old = this.world
    one.strike(i, a, p); one.note()
    for (let k = 0; k < steps; k++) one.step()
    if (old) {
      while (old.clock < now - STEP / 2 && old.rolls) old.step()
      for (const o of old.l) if ((o.b.state === 'rolls' || o.b.state === 'still' && seen.includes(o.i)) && !one.find(o.i)) one.l.push({ ...o, pen: null })
    }
    one.clock = now
    this.world = one.copy(); this.world.ev = null; for (const o of this.world.l) o.pen = null
    one.note()
    return { i, a, p, c: now, ...one.rest() }
  }
}
// Without the time at the end in which one of them only lay there.
function trim(o) { const { l } = o; while (l.length > 8 && [1, 2, 3].every(k => l[l.length - 4 + k] === l[l.length - 8 + k])) l.length -= 4 }

// One ball of a stroke, as it is played.
export class Track {
  constructor({ i, l, how, at }) { Object.assign(this, { i, l, how, at, k: 0, over: false, start: l[0] * STEP, end: l[l.length - 4] * STEP }) }
  // Puts the ball where it is so many seconds after the stroke. True at its end.
  put(b, time) {
    const { l } = this, n = time / STEP
    if (time >= this.end) { [b.x, b.y, b.z] = this.at; b.vx = b.vy = b.vz = 0; b.pipe = null; b.state = this.how; return this.over = true }
    while (this.k + 8 < l.length && l[this.k + 4] <= n) this.k += 4
    const k = this.k, d = l[k + 4] - l[k] || 1, u = clamp((n - l[k]) / d, 0, 1), s = 1 / (K * d * STEP)
    b.x = (l[k + 1] + (l[k + 5] - l[k + 1]) * u) / K; b.y = (l[k + 2] + (l[k + 6] - l[k + 2]) * u) / K; b.z = (l[k + 3] + (l[k + 7] - l[k + 3]) * u) / K
    b.vx = (l[k + 5] - l[k + 1]) * s; b.vy = (l[k + 6] - l[k + 2]) * s; b.vz = (l[k + 7] - l[k + 3]) * s
    b.state = 'rolls'
    return false
  }
}

const num = (...l) => l.every(v => typeof v === 'number' && Number.isFinite(v))
// Whether a stroke from someone else makes sense. n: how many players there are.
export function fine(m, n) {
  const seat = i => Number.isInteger(i) && i >= 0 && i < n
  return seat(m.i) && num(m.a, m.p, m.c, m.k) && Array.isArray(m.w) && m.w.length > 0 && m.w.length <= n && m.w.some(o => o?.i === m.i) && Array.isArray(m.e) && m.e.length < 4000
    && m.w.every(o => o && seat(o.i) && Array.isArray(o.l) && o.l.length >= 8 && o.l.length % 4 === 0 && num(...o.l) && o.l.every((v, k) => k % 4 || k < 4 || v >= o.l[k - 4]) && o.l.at(-4) <= LONGEST / STEP && ['in', 'out', 'still'].includes(o.how) && Array.isArray(o.at) && o.at.length === 3 && num(...o.at))
    && m.e.every(e => Array.isArray(e) && num(e[0], e[3]) && SOUNDS.has(e[1]) && (e[1] === 'ground' ? typeof e[2] === 'string' : num(e[2])) && seat(e[4]))
}

// How far the clock here should be changed to go with the host's: by the messages of
// the last seconds that were the least late.
export class Clock {
  constructor() { this.l = [] }
  hear(c, now) { this.l.push(c - now); if (this.l.length > 12) this.l.shift() }
  off(clock, now) { return this.l.length ? Math.max(...this.l) + now - clock : 0 }
}
