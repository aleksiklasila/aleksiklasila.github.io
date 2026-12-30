// The sports themselves, without anything to see. Everything is in metres and
// seconds. Two buttons to run, pressed in turn, and one that jumps, throws or
// breathes: step(dt, inp) with inp = { feet: 'lr…' pressed since the last step,
// hit: pressed just now, held, let: let go just now }.
import { Skeet, Archery, Lift, Ski, Tramp, Kayak } from './more.js'
export const STEP = 1 / 120
export const G = 9.81
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const RAD = Math.PI / 180

// best is about the world record and worth 1000 points, zero is worth none.
export const EVENTS = [
  { id: 'sprint', name: '100 m', kind: 'race', unit: 's', length: 100, best: 9.58, zero: 20, run: 'Run', act: '', tip: 'Wait for the gun, then run as fast as you can.' },
  { id: 'long', name: 'Long jump', kind: 'far', unit: 'm', best: 8.95, zero: 2.5, run: 'Run up', act: 'Hold for the angle, let go to jump', tip: 'Take off before the white board. Near 45° goes furthest.' },
  { id: 'shot', name: 'Shot put', kind: 'far', unit: 'm', best: 23.56, zero: 8, run: 'Gather power', act: 'Hold for the angle, let go to put', tip: 'Fill the power first. Near 42° goes furthest.' },
  { id: 'archery', name: 'Archery', kind: 'score', unit: 'pts', tries: 1, best: 60, zero: 12, run: 'Aim to the side', act: 'Hold to draw, let go to shoot', tip: 'The wind takes the arrow with it, so aim to the other side. Let go when the sight crosses the middle. Six arrows.' },
  { id: 'high', name: 'High jump', kind: 'high', unit: 'm', best: 2.45, zero: 1.2, from: 1.5, run: 'Run up', act: 'Hold to lean forward, let go to jump', tip: 'Take off in the yellow zone. Here the angle starts straight up and comes down. Three misses and you are out.' },
  { id: 'hurdles', name: '110 m hurdles', kind: 'race', unit: 's', length: 110, best: 12.8, zero: 26, run: 'Run', act: 'Jump', tip: 'Jump just before each hurdle. Hitting one costs speed.' },
  { id: 'ski', name: 'Ski jump', kind: 'far', unit: 'm', tries: 2, best: 150, zero: 40, run: 'Keep the balance', act: 'Push off, and land', tip: 'Press at the very edge. Stay level in the air. Press again just above the snow. Two jumps.' },
  { id: 'skeet', name: 'Skeet', kind: 'score', unit: 'pts', tries: 1, best: 92, zero: 5, run: 'Shoot left, shoot right', act: 'Shoot the golden one', tip: 'Shoot when the clay is in the middle of the sight on its side. A shot into the air costs a point.' },
  { id: 'javelin', name: 'Javelin', kind: 'far', unit: 'm', best: 98.48, zero: 20, run: 'Run up', act: 'Hold for the angle, let go to throw', tip: 'Throw before the white line. Near 43° goes furthest.' },
  { id: 'triple', name: 'Triple jump', kind: 'far', unit: 'm', best: 18.29, zero: 6, run: 'Run up', act: 'Hold for the angle, let go to jump, three times', tip: 'Take off before the board, then hold again for each of the next two jumps. Be quick, waiting costs speed.' },
  { id: 'kayak', name: '200 m kayak', kind: 'race', unit: 's', length: 200, best: 33.4, zero: 80, run: 'Pull in rhythm', act: '', tip: 'Not as fast as you can: pull each time the mark reaches the green end. The better the rhythm, the faster it gets.' },
  { id: 'lift', name: 'Weightlifting', kind: 'high', unit: 'kg', best: 265, zero: 60, from: 100, run: 'Pull, then keep the balance', act: 'Get under the bar', tip: 'Fill the power, press in the green part, then keep the bar level for three seconds. Three misses and you are out.' },
  { id: 'hammer', name: 'Hammer throw', kind: 'far', unit: 'm', best: 86.74, zero: 15, run: 'Spin faster', act: 'Let the hammer go', tip: 'Let go while the hammer passes the green part of the dial.' },
  { id: 'swim', name: '50 m freestyle', kind: 'race', unit: 's', length: 50, best: 20.91, zero: 60, run: 'Swim', act: 'Breathe', tip: 'Breathe when the air runs low. Without air you hardly move.' },
  { id: 'tramp', name: 'Trampoline', kind: 'score', unit: 'pts', tries: 1, best: 75, zero: 0, run: 'Spin back, spin forward', act: 'Push off, or hold to spin slower', tip: 'Flip in the air and land on your feet. Press at the lowest point of the bed to get higher. Ten jumps.' },
  { id: 'vault', name: 'Pole vault', kind: 'high', unit: 'm', best: 6.31, zero: 1.8, from: 2.4, run: 'Run up', act: 'Hold to plant the pole, let go at the top', tip: 'Plant in the yellow zone, hold on until the pole stands upright, then let go. Three misses and you are out.' }
]
export const eventOf = id => EVENTS.find(e => e.id === id)
export const points = (e, r) => r == null ? 0 : Math.max(0, Math.round(1000 * (r - e.zero) / (e.best - e.zero)))
export const better = (e, a, b) => b == null ? a != null : a != null && (e.kind === 'race' ? a < b : a > b)
export const show = (e, r) => r == null ? '–' : (e.unit === 'pts' || e.unit === 'kg' ? r : r.toFixed(e.id === 'ski' ? 1 : 2)) + ' ' + e.unit
// What one has to reach for a medal, and which one a result is worth.
export const MEDALS = [['Gold', 850, '#ffd23f'], ['Silver', 680, '#d5dce4'], ['Bronze', 480, '#d99a64']]
export const medal = (e, r) => MEDALS.findIndex(m => points(e, r) >= m[1])
export function target(e, i) {
  const r = e.zero + (e.best - e.zero) * MEDALS[i][1] / 1000
  if (e.kind !== 'high') return e.unit === 'pts' ? Math.ceil(r) : e.id === 'ski' ? Math.ceil(r * 2) / 2 : e.kind === 'race' ? Math.floor(r * 100) / 100 : Math.ceil(r * 100) / 100
  let bar = e.from
  while (points(e, bar) < MEDALS[i][1]) bar = Turn.next(e, bar)
  return bar
}
// Times go up and distances down to a hundredth, as they do for real.
const cut = v => Math.floor(v * 100 + 1e-6) / 100

// Running: a step counts only with the other foot, and the faster one is, the
// less it adds.
export class Legs {
  constructor(gain, top, drag) { Object.assign(this, { gain, top, drag, v: 0, foot: '', steps: 0 }) }
  step(dt, feet, much = 1) {
    let n = 0
    for (const f of feet) if (f !== this.foot) { this.foot = f; this.steps++; n++; this.v += Math.max(0, this.gain * much * (1 - this.v / this.top)) }
    this.v -= this.v * this.drag * dt
    return n
  }
}
const runner = () => new Legs(.62, 16, .205)

// Hurdles: where they stand, how high they are, and how long one is in the air.
export const HURDLES = Array.from({ length: 10 }, (_, i) => 13.72 + i * 9.14)
export const HIGH = 1.0
const AIR = .46
const hop = t => t < 0 || t > AIR ? 0 : 4 * 1.25 * (t / AIR) * (1 - t / AIR)

// ---- races

// What happened is told once with say: hop, clash, breath, splash, late, home.
export class Racer {
  constructor(e) {
    this.e = e; this.swims = e.id === 'swim'; this.hops = e.id === 'hurdles'
    this.legs = this.swims ? new Legs(.23, 3, .32) : runner()
    this.x = this.y = this.t = 0
    this.air = -1; this.breath = 1; this.breathes = 0; this.next = 0; this.fell = new Set(); this.stuck = 0; this.trip = 0; this.shout = ''; this.react = 0; this.early = false
    this.phase = 'wait'; this.result = null; this.done = false; this.says = []
  }
  get v() { return this.legs.v }
  // Before the gun: who moves too soon is held back.
  wait(inp) { if ((inp.feet || inp.hit) && !this.early) { this.early = true; this.stuck = .8; this.says.push('early') } }
  step(dt, inp) {
    if (this.done) { this.legs.v *= 1 - 1.1 * dt; this.x += this.legs.v * dt * (this.swims ? 0 : 1); this.y = Math.max(0, this.y - 3 * dt); return }
    this.t += dt
    if (this.phase === 'wait') { this.phase = 'run' }
    if (this.stuck > 0) { this.stuck -= dt; return }
    const l = this.legs, was = this.x
    if (!this.react && (inp.feet || inp.hit)) { this.react = this.t; if (this.t < .24 && !this.early) { this.shout = `Great start! ${this.t.toFixed(2)}`; this.says.push('perfect'); if (!this.swims) l.v += .8 } }
    this.trip = Math.max(0, this.trip - dt)
    if (this.swims) this.swim(dt, inp)
    else {
      if (this.hops && inp.hit && this.air < 0) { this.air = 0; this.from = this.x; this.says.push('hop') }
      if (this.air >= 0) { this.air += dt; this.y = hop(this.air); if (this.air > AIR) { this.air = -1; this.y = 0; this.says.push('land') } }
      // No steps in the air, but the foot that comes next is kept.
      if (l.step(dt, this.air < 0 ? inp.feet : '', this.trip ? .5 : 1)) this.says.push('step')
    }
    this.x += l.v * dt
    if (this.hops) while (this.next < HURDLES.length && this.x >= HURDLES[this.next]) {
      if (this.y < HIGH - .28) { this.fell.add(this.next); l.v *= .5; this.trip = .55; this.says.push('clash') }
      // Right over it at the top of the jump: that one costs nothing.
      else if (Math.abs(this.air - AIR / 2) < .05) { l.v += .2; this.shout = 'Perfect!'; this.says.push('perfect') }
      this.next++
    }
    const end = this.e.length
    if (this.x >= end) { const over = (this.x - end) / Math.max(.01, this.x - was); this.result = Math.ceil((this.t - over * dt) * 100 - 1e-6) / 100; this.done = true; this.phase = 'home'; this.says.push('home') }
    else if (this.t > this.e.zero * 2.2) { this.done = true; this.phase = 'home'; this.says.push('late') }
  }
  swim(dt, inp) {
    const l = this.legs
    if (this.phase === 'run') { if (!inp.feet && !inp.hit) return; this.phase = 'dive'; this.dive = 0; l.v = 4.2; if (inp.feet) l.foot = inp.feet.at(-1); this.says.push('hop'); return }
    if (this.phase === 'dive') { this.dive += dt; this.y = .7 * (1 - this.dive / .55) + 1.6 * this.dive * (.55 - this.dive) * 4; if (this.dive >= .55) { this.phase = 'swim'; this.y = 0; l.v = 2.2; this.says.push('splash') } return }
    if (this.breathes > 0) { this.breathes -= dt; this.breath = Math.min(1, this.breath + dt / .45); l.step(dt, ''); return }
    this.breath = Math.max(0, this.breath - dt / 7.5)
    if (inp.hit) { this.breathes = .45; this.says.push('breath') }
    if (l.step(dt, inp.feet, this.breath > 0 ? 1 : .3)) this.says.push('stroke')
  }
}
// Someone the computer plays: comes in at a time that is known before.
export class Pacer {
  constructor(e, time, late = .15) {
    this.e = e; this.time = time; this.late = late; this.t = 0; this.x = this.y = this.v = 0; this.air = -1; this.next = 0; this.fell = new Set(); this.breath = 1; this.says = []; this.done = false; this.result = null
    this.swims = e.id === 'swim'; this.slow = 1.25
    const T = time - late
    // Swimmers get the first two metres from the dive.
    this.dive = this.swims ? 2.2 : 0
    this.top = this.swims ? (e.length - 2.2) / (T - .55) : e.length / (T - this.slow * (1 - Math.exp(-T / this.slow)))
  }
  wait() { }
  step(dt) {
    this.t += dt
    const t = this.t - this.late
    if (this.done) { this.v *= 1 - 1.1 * dt; if (!this.swims) this.x += this.v * dt; this.y = 0; return }
    if (t <= 0) return
    if (this.swims) { this.v = this.top; this.x = t < .55 ? this.dive * t / .55 : this.dive + this.top * (t - .55) }
    else { this.v = this.top * (1 - Math.exp(-t / this.slow)); this.x = this.top * (t - this.slow * (1 - Math.exp(-t / this.slow))) }
    this.phase = this.swims && t < .55 ? 'dive' : this.swims ? 'swim' : 'run'
    if (this.phase === 'dive') this.y = .7 * (1 - t / .55) + 1.6 * t * (.55 - t) * 4
    else if (this.swims) this.y = 0
    if (this.e.id === 'hurdles') {
      if (this.air < 0 && this.next < 10 && this.x > HURDLES[this.next] - this.v * AIR / 2) { this.air = 0; this.next++ }
      if (this.air >= 0) { this.air += dt; this.y = hop(this.air); if (this.air > AIR) { this.air = -1; this.y = 0 } }
    }
    if (this.x >= this.e.length) { this.done = true; this.result = this.time }
  }
}
// How someone ran before, to run against again. Ten looks a second are enough.
export class Tape {
  constructor() { this.at = [] }
  put(r) { if (this.at.length * .05 <= r.t) this.at.push([r.x, r.y, r.v, r.phase]) }
}
export class Replay {
  constructor(e, tape, result) { this.e = e; this.tape = tape.at; this.result = null; this.time = result; this.t = this.x = this.y = this.v = 0; this.fell = new Set(); this.says = []; this.done = false; this.breath = 1 }
  wait() { }
  step(dt) {
    this.t += dt
    const i = this.t / .05, a = this.tape[Math.min(i | 0, this.tape.length - 1)], b = this.tape[Math.min((i | 0) + 1, this.tape.length - 1)], k = i % 1
    if (!a) return
    this.x = a[0] + (b[0] - a[0]) * k; this.y = a[1] + (b[1] - a[1]) * k; this.v = a[2]; this.phase = a[3]
    if (this.time && this.t >= this.time) { this.done = true; this.result = this.time; if (this.e.id !== 'swim') this.x += (this.t - this.time) * 2 }
  }
}

// ---- jumps and throws

const START = { long: -36, triple: -36, javelin: -32, high: -15, vault: -30, shot: 0, hammer: 0 }
// Where one should take off for the bar.
export const ZONE = { high: [-1.9, -.7], vault: [-2.6, -.2] }
export const SECTOR = 35
const LIMIT = 25

// One attempt. phase: run, hold, fly, then done with result, or with foul.
export class Attempt {
  constructor(e, bar = 0) {
    this.e = e; this.id = e.id; this.bar = bar
    this.x = START[e.id]; this.y = 0; this.vy = this.vx = 0; this.t = 0
    this.still = e.id === 'shot' || e.id === 'hammer'
    this.legs = this.still ? new Legs(.75, 14, .35) : e.id === 'high' ? new Legs(.7, 12, .22) : runner()
    this.phase = 'run'; this.angle = 0; this.hops = 0; this.marks = []; this.spin = -Math.PI / 2; this.thing = null
    this.result = null; this.foul = ''; this.done = false; this.says = []; this.cleared = false; this.fell = 0; this.swing = 0; this.shout = ''
  }
  get v() { return this.legs.v }
  get left() { return Math.max(0, LIMIT - this.t) }
  tell(text) { this.shout = text; this.says.push('perfect') }
  out(why) { this.foul = why; this.done = true; this.phase = 'done'; this.says.push('foul') }
  end(r) { this.result = r; this.done = true; this.phase = 'done'; this.says.push(r == null ? 'miss' : 'good') }
  // The angle while the button is held. Straight up first for the high jump.
  hold(dt, inp) {
    const high = this.id === 'high'
    this.angle += (high ? -55 : this.id === 'triple' ? 130 : 85) * dt
    const end = high ? this.angle <= 40 : this.angle >= 85
    if (end) this.angle = high ? 40 : 85
    return inp.let || !inp.held || end
  }
  step(dt, inp) {
    if (this.done) { if (this.id === 'javelin' || this.still) return; this.legs.v *= 1 - 3 * dt; return }
    if (this.phase === 'run' || this.phase === 'hold') { this.t += dt; if (this.t > LIMIT) return this.out('Too late') }
    if (this.phase === 'run') return this.run(dt, inp)
    if (this.phase === 'hold') { if (this.hold(dt, inp)) this.go(); return }
    if (this.phase === 'plant') return this.plant(dt, inp)
    if (this.phase === 'swing') return this.vault(dt, inp)
    if (this.phase === 'fly') this.fly(dt)
  }
  run(dt, inp) {
    if (this.legs.step(dt, inp.feet)) this.says.push('step')
    if (this.still) {
      if (this.id === 'hammer') { this.spin = (this.spin + (.25 + .17 * this.v) * Math.PI * 2 * dt * (this.v > .3 ? 1 : 0)) % (Math.PI * 2) }
      if (inp.hit && this.v > .5) if (this.id === 'hammer') this.sling(); else { this.phase = 'hold'; this.angle = 8 }
      return
    }
    this.x += this.v * dt
    if (inp.hit && this.x > START[this.id] + 1) {
      if (this.id === 'vault') {
        if (this.x < -4.5) return this.out('Planted too early')
        this.phase = 'swing'; this.swing = 28; this.says.push('plant'); this.from = this.x
        return
      }
      this.phase = 'hold'; this.angle = this.id === 'high' ? 88 : 8; this.from = this.x
      return
    }
    if (this.x >= 0) this.out(this.e.kind === 'high' ? 'Ran into the bar' : 'Over the line')
  }
  go() {
    const a = this.angle * RAD, best = { long: 45, triple: 45, javelin: 43, shot: 42 }[this.id]
    if (Math.abs(this.angle - best) < 2) this.tell(!this.hops && !this.still && this.x > -.3 ? 'Perfect!' : 'Perfect angle!'); else if (!this.hops && !this.still && best && this.x > -.2) this.tell('Right on the line!')
    this.phase = 'fly'
    if (this.id === 'javelin' || this.id === 'shot') {
      const jav = this.id === 'javelin', s = jav ? 9.2 + 1.93 * this.v : 6.6 + .8 * this.v
      this.thing = { x: this.x + .5, y: 2, vx: s * Math.cos(a), vy: s * Math.sin(a) }
      this.says.push('throw')
      return
    }
    const s = this.id === 'high' ? 2.85 + .315 * this.v : this.id === 'long' ? 3.8 + .5 * this.v : 3.2 + .37 * this.v
    // Over the bar one keeps some of the speed, so there is more room for when to jump.
    this.vx = s * Math.cos(a) + (this.id === 'high' ? .13 * this.v : 0); this.vy = s * Math.sin(a); this.t0 = 0
    this.says.push('jump')
  }
  sling() {
    // 0 is straight out into the field.
    const off = Math.atan2(Math.sin(this.spin), Math.cos(this.spin)), s = 7 + 2.25 * this.v
    this.off = off
    if (Math.abs(off) < 6 * RAD) this.tell('Perfect!')
    if (Math.abs(off) > SECTOR * RAD) { this.wide = true }
    const a = 43 * RAD, k = Math.cos(off * 1.1)
    this.thing = { x: .8, y: 1.6, vx: s * Math.cos(a) * k, vy: s * Math.sin(a) }
    this.phase = 'fly'; this.angle = 43
    this.says.push('throw')
  }
  plant(dt, inp) {
    this.wait += dt
    this.legs.v = Math.max(0, this.legs.v - 1.6 * dt)
    if (inp.held) { this.phase = 'hold'; this.angle = 8 } else if (this.wait > .9) this.out('Stopped')
  }
  // The pole comes up. The best moment to let go is when it stands.
  vault(dt, inp) {
    this.swing += dt * (52 + 4.5 * this.v)
    if (!inp.let && inp.held && this.swing < 118) return
    const off = Math.abs(this.x + 1.2), ease = Math.max(0, Math.cos((this.swing - 88) * 1.35 * RAD))
    this.top = 1.6 + .036 * this.v ** 2 * ease ** 1.5 * (1 - .035 * Math.max(0, off - .6))
    this.phase = 'fly'; this.flown = 0; this.says.push('jump')
    const L = Math.min(4.4, this.top * .85 + .4), s = this.swing * RAD
    this.grip = { x: -L * Math.cos(s), y: Math.max(.6, L * Math.sin(s)) }
    this.x = this.grip.x; this.y = Math.max(0, this.grip.y - 1)
    this.up = { x: this.x, y: this.y }
    this.over = this.top >= this.bar
    if (Math.abs(this.swing - 88) < 6) this.tell('Perfect!')
  }
  fly(dt) {
    const o = this.thing
    if (o) {
      const wasY = o.y
      o.x += o.vx * dt; o.y += o.vy * dt - G * dt * dt / 2; o.vy -= G * dt
      if (o.y > 0) return
      o.x -= o.vx * dt * (-o.y / Math.max(.001, wasY - o.y)); o.y = 0
      this.says.push('thud')
      if (this.wide) this.out('Out of the sector'); else this.end(cut(Math.max(0, o.x)))
      return
    }
    if (this.id === 'vault') {
      this.flown += dt
      // Up to the bar, over it or into it, and down on the mat.
      const T = .55, k = this.flown / T, peak = Math.max(this.top - .85, .3)
      if (k < 1) { this.x = this.up.x + (0 - this.up.x) * k; this.y = this.up.y + (peak - this.up.y) * Math.sin(k * Math.PI / 2) }
      else {
        if (!this.passed) { this.passed = true; this.cleared = this.over; if (!this.over) { this.fell = .001; this.says.push('clash') } }
        const t = this.flown - T
        this.x = t * 1.7; this.y = peak - G / 2 * t * t
        if (this.y <= .7) { this.y = .7; this.says.push('thud'); this.end(this.cleared ? this.bar : null) }
      }
      if (this.fell) this.fell += dt
      return
    }
    const x = this.x
    this.t0 += dt
    this.x += this.vx * dt; this.y += this.vy * dt - G * dt * dt / 2; this.vy -= G * dt
    if (this.id === 'high') {
      // The middle of the body has to come over the bar.
      if (x < 0 && this.x >= 0) { this.cleared = this.y + 1 >= this.bar; if (!this.cleared) { this.fell = .001; this.vx *= .6; this.says.push('clash') } }
      if (this.fell) this.fell += dt
      const mat = this.x > 0 ? .7 : 0
      if (this.y <= mat && this.vy < 0) { this.y = mat; this.says.push('thud'); this.end(this.cleared ? this.bar : null) }
      return
    }
    if (this.y > 0) return
    this.y = 0; this.marks.push(this.x); this.hops++
    if (this.id === 'triple' && this.hops < 3) { this.phase = 'plant'; this.wait = 0; this.says.push('land'); return }
    this.says.push('sand')
    this.end(cut(Math.max(0, this.x)))
  }
}

const KINDS = { skeet: Skeet, archery: Archery, lift: Lift, ski: Ski, tramp: Tramp }
export const racer = e => e.id === 'kayak' ? new Kayak(e) : new Racer(e)
// All the attempts of one in an event: three of them or fewer, or until three misses.
export class Turn {
  constructor(e, dice = Math.random) {
    this.e = e; this.dice = dice; this.tries = e.tries || 3; this.list = []; this.best = null; this.bar = e.from || 0; this.misses = 0; this.done = false
    this.now = this.fresh(); this.rest = 0
  }
  fresh() { return new (KINDS[this.e.id] || Attempt)(this.e, this.bar, this.dice) }
  static next(e, bar) { const b = e.id === 'lift' ? bar + (bar < 200 ? 20 : 10) : e.id === 'high' ? bar + (bar < 1.95 ? .15 : .05) : bar + (bar < 4.8 ? .4 : .2); return Math.round(b * 100) / 100 }
  step(dt, inp) {
    const a = this.now
    a.step(dt, inp)
    if (!a.done || this.done) return
    if (!this.rest) {
      this.list.push(a.foul && a.foul !== 'Ran into the bar' && this.e.kind !== 'high' ? 'x' : a.result ?? 'x')
      if (better(this.e, a.result, this.best)) this.best = a.result
      if (this.e.kind === 'high') { if (a.result == null) this.misses++; else this.bar = Turn.next(this.e, this.bar) }
    }
    this.rest += dt
    // Seen enough, or pressed on.
    if (this.rest < (inp.hit && this.rest > .9 ? 0 : 2.4)) return
    if (this.e.kind === 'high' ? this.misses >= 3 : this.list.length >= this.tries) { this.done = true; return }
    this.now = this.fresh(); this.rest = 0
  }
}

// ---- those the computer plays

export const LEVELS = { easy: [.3, .5], normal: [.5, .7], hard: [.72, .9] }
export const RIVALS = [{ name: 'Virta', color: '#8a93a3' }, { name: 'Okoro', color: '#b08968' }, { name: 'Santos', color: '#6b9080' }]
export function guess(e, level, dice = Math.random) {
  const [a, b] = LEVELS[level], r = e.zero + (e.best - e.zero) * clamp(a + (b - a) * dice(), 0, 1)
  if (e.unit === 'pts') return Math.round(r)
  if (e.id === 'ski') return Math.round(r * 2) / 2
  if (e.kind !== 'high') return cut(r)
  let bar = e.from
  while (Turn.next(e, bar) <= r) bar = Turn.next(e, bar)
  return bar
}
