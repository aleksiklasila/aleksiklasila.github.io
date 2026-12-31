// The sports that are about what the body does: each one has a feel of its own.
// No pictures here. The same buttons and the same step as in events.js.
import { Legs } from './events.js'
import { Try } from './more.js'
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const G = 9.81, RAD = Math.PI / 180, TAU = Math.PI * 2
const cut = v => Math.floor(v * 100 + 1e-6) / 100
const bell = (d, w) => Math.exp(-((d / w) ** 2))

// ---- 100 m: load the blocks and let go on the gun, one kick to spend on the way,
// and the chest forward at the line.
export const KICK = 2.2, DIP = 4.5
export class Dash {
  constructor(e) {
    this.e = e; this.legs = new Legs(.62, 15.2, .205); this.x = this.y = this.t = 0; this.load = 0; this.react = 0; this.kick = 0; this.kicked = false; this.tired = 0; this.push = 1; this.dip = -1
    this.air = -1; this.trip = 0; this.stuck = 0; this.early = false; this.fell = new Set(); this.phase = 'wait'; this.result = null; this.done = false; this.says = []
  }
  get v() { return this.legs.v * this.push }
  get reach() { const d = this.dip; return d < 0 ? 0 : d < .12 ? d / .12 * .5 : d < .3 ? .5 : 0 }
  praise() { this.says.push('perfect') }
  wait(inp) {
    if (inp.held) { this.load += 1 / 120; this.held = true; if (!inp.feet) return }
    if ((inp.feet || this.held && !inp.held) && !this.early) { this.early = true; this.stuck = .8; this.says.push('early') }
    if (!inp.held) { this.held = false; this.load = 0 }
  }
  step(dt, inp) {
    const l = this.legs, was = this.x + this.reach, end = this.e.length
    if (this.done) { l.v *= 1 - 1.1 * dt; this.x += l.v * dt; this.dip = this.dip >= 0 && this.dip < .5 ? this.dip + dt : -1; return }
    this.t += dt; this.phase = 'run'
    if (this.t > 44) { this.done = true; this.phase = 'home'; this.says.push('late'); return }
    if (this.stuck > 0) { this.stuck -= dt; return }
    if (!this.react) {
      if (this.held ? !inp.held || inp.feet : inp.feet || inp.hit) {
        this.react = this.t
        const q = this.held && this.load > .2 ? clamp(1.22 - 2.4 * this.t, 0, 1) : 0
        l.v += .4 + 2.8 * q; this.says.push('jump')
        if (q > .5) this.praise()
      } else return
    } else if (inp.hit) {
      if (this.x > end - DIP) { if (this.dip < 0) { this.dip = 0; this.says.push('hop') } }
      else if (!this.kicked && this.x > 8) { this.kicked = true; this.kick = KICK; this.says.push('perfect', 'jump') }
    }
    if (this.kick > 0 && (this.kick -= dt) <= 0) this.tired = 3
    this.tired = Math.max(0, this.tired - dt)
    this.push += ((this.kick > 0 ? 1.13 : this.tired ? .94 : 1) - this.push) * Math.min(1, dt * 6)
    if (this.dip >= 0) { this.dip += dt; if (this.dip > .3) l.v -= l.v * 1.6 * dt; if (this.dip > .7) this.dip = -1 }
    if (l.step(dt, inp.feet)) this.says.push('step')
    this.x += this.v * dt
    const at = this.x + this.reach
    if (at >= end) { const over = (at - end) / Math.max(.01, at - was); this.result = Math.ceil((this.t - over * dt) * 100 - 1e-6) / 100; this.done = true; this.phase = 'home'; if (this.reach > .3) this.praise(); this.says.push('home') }
  }
}

// ---- hurdles: every step has its place on the track, and its button.
export const HURDLES = Array.from({ length: 10 }, (_, i) => 13.72 + i * 9.14)
export const HIGH = 1.0
const OFF = 2, FAR = 3.3, WIN = .17
const prints = () => {
  const l = [], put = (x, k) => l.push({ x, k, q: -1 })
  for (let i = 0; i < 7; i++) put(1.6 + i * 1.45, i % 2 ? 'r' : 'l')
  for (const h of HURDLES) { put(h - OFF, 'act'); if (h < 90) for (let i = 0; i < 3; i++) put(h + FAR - OFF + .9 + i * 1.65, i % 2 ? 'r' : 'l') }
  for (let i = 0; i < 7; i++) put(HURDLES[9] + 2.3 + i * 1.65, i % 2 ? 'r' : 'l')
  return l
}
export class Hurdles {
  constructor(e) { this.e = e; this.marks = prints(); this.at = 0; this.x = this.y = this.t = 0; this.v = 0; this.row = 0; this.air = -1; this.next = 0; this.trip = 0; this.stuck = 0; this.last = -1; this.lastAt = -9; this.early = false; this.fell = new Set(); this.phase = 'wait'; this.result = null; this.done = false; this.says = [] }
  praise() { this.says.push('perfect') }
  wait(inp) { if ((inp.feet || inp.hit) && !this.early) { this.early = true; this.stuck = .8; this.says.push('early') } }
  bad(q = .96) { this.row = 0; this.last = 0; this.lastAt = this.t; this.v *= q }
  press(k) {
    if (k === 'act' && this.air < 0) { this.air = 0; this.from = this.x; this.says.push('hop') }
    const m = this.marks[this.at], d = m ? (m.x - this.x) / Math.max(3, this.v) : 9
    if (Math.abs(d) > WIN) { if (d < 9) this.bad(.985); return }
    this.at++
    if (m.k !== k) { m.q = 0; this.bad(); return }
    const q = Math.abs(d) < .045 ? 1 : Math.abs(d) < .09 ? .66 : .32
    m.q = q; this.last = q; this.lastAt = this.t; this.row = q > .5 ? this.row + 1 : 0
    this.v += 1.5 * q * Math.max(0, 1 - this.v / (this.row > 12 ? 11.4 : 10.8)); this.says.push('step')
    if (this.row && this.row % 12 === 0) this.praise()
  }
  step(dt, inp) {
    if (this.done) { this.v *= 1 - 1.1 * dt; this.x += this.v * dt; this.y = Math.max(0, this.y - 3 * dt); return }
    this.t += dt; this.phase = 'run'
    if (this.stuck > 0) { this.stuck -= dt; return }
    if (!this.react) { if (!inp.feet && !inp.hit && this.t < .8) return; this.react = this.t; this.v = 3.4; if (this.t < .28 && !this.early) { this.v += .9; this.praise() } return }
    this.trip = Math.max(0, this.trip - dt)
    for (const f of inp.feet) this.press(f)
    if (inp.hit) this.press('act')
    const m = this.marks[this.at]
    if (m && this.x - m.x > WIN * Math.max(3, this.v)) { m.q = 0; this.at++; this.bad(.95) }
    const was = this.x
    this.v = Math.max(2.6, this.v - this.v * .14 * dt); this.x += this.v * dt
    if (this.air >= 0) { this.air = (this.x - this.from) / FAR; this.y = this.air > 1 ? 0 : 5 * this.air * (1 - this.air); if (this.air > 1) { this.air = -1; this.says.push('land') } }
    if (this.next < 10 && this.x >= HURDLES[this.next]) { if (this.y < .72) { this.fell.add(this.next); this.v *= .5; this.trip = .55; this.row = 0; this.says.push('clash') } this.next++ }
    if (this.x >= this.e.length) { const over = (this.x - this.e.length) / Math.max(.01, this.x - was); this.result = Math.ceil((this.t - over * dt) * 100 - 1e-6) / 100; this.done = true; this.phase = 'home'; this.says.push('home') }
  }
}

// ---- in the field. pace: how slow time goes, for the moments that count.
class Field extends Try {
  constructor(...a) { super(...a); this.pace = 1; this.legs = new Legs(.62, 16, .205) }
  get v() { return this.legs.v } set v(_) { }
  get left() { return this.phase === 'run' ? Math.max(0, 25 - this.t) : 99 }
  get slow() { return 1 }
  step(dt, inp) {
    this.pace += (this.slow - this.pace) * Math.min(1, dt * 10); dt *= this.pace
    if (this.done) return this.after(dt)
    this.t += dt
    if (!this.left) return this.out('Too late')
    this[this.phase](dt, inp)
  }
  after(dt) { this.legs.v *= 1 - 3 * dt }
  // Fast fingers do not get more out of a slow moment.
  runs(dt, inp) { if (this.legs.step(dt, inp.feet, this.pace)) this.says.push('step'); this.x += this.v * dt }
  near(x) { return this.phase === 'run' && this.x > x && this.v > 3 }
}

// ---- long jump: hit the board, keep the legs going in the air, throw them forward.
const FLOAT = 6
export class Long extends Field {
  constructor(...a) { super(...a); this.x = -34; this.kicks = 0; this.foot = ''; this.since = 1; this.cycle = 0; this.legsOut = -1 }
  get slow() { return this.near(-5) ? .42 : this.phase === 'fly' ? .62 : 1 }
  get cue() { return this.near(-5) ? '{A} at the board!' : this.phase !== 'fly' ? '' : this.legsOut >= 0 ? '' : this.vy > -1.6 ? '{L} {R} keep the legs going!' : '{A} legs forward!' }
  run(dt, inp) {
    this.runs(dt, inp)
    if (inp.hit && this.x > -8) {
      this.off = -this.x; this.phase = 'fly'; this.says.push('jump')
      this.vx = .9 + .465 * this.v; this.vy = 1.75 + .165 * this.v + (this.off < .2 ? .25 : 0)
      if (this.off < .2) this.praise()
    } else if (this.x >= .02) this.out('Over the line')
  }
  fly(dt, inp) {
    this.since += dt; this.cycle += dt * 3
    if (this.legsOut < 0) for (const f of inp.feet) if (f !== this.foot) { this.foot = f; if (this.since > .085 && this.kicks < 6) { this.since = 0; this.kicks++; this.vy += .12; this.vx += .04; this.cycle += .9; this.says.push('step') } }
    if (this.legsOut >= 0) this.legsOut += dt; else if (inp.hit) { this.legsOut = 0; this.says.push('hop') }
    this.x += this.vx * dt; this.y += this.vy * dt; this.vy -= FLOAT * dt
    if (this.y > 0) return
    this.y = 0
    const o = this.legsOut, reach = o < 0 ? -.15 : o < .13 ? o / .13 * .6 : o < .36 ? .6 : Math.max(-.4, .6 - (o - .36) * 3)
    this.reach = reach; this.back = o > .55
    if (reach > .55) this.praise(); 
    this.says.push('sand'); this.end(cut(Math.max(0, this.x + reach)))
  }
}

// ---- over a bar: the body is five points, and what touches the bar takes it down.
// side: up is the back for the high jump and the belly for the vault.
const BODY = [['head', .78, .15], ['back', .5, .1], ['hips', -.02, .11], ['legs', -.47, .08], ['feet', -.9, .07]]
export class Over extends Field {
  constructor(...a) { super(...a); this.bend = 0; this.turn = 0; this.rod = { x: 0, y: this.bar, vx: 0, vy: 0, spin: 0, rot: 0, off: false, shiver: 0 }; this.clear = 9 }
  // Where the body is: from the head to the feet.
  get points() {
    const t = this.turn, a = [Math.sin(t), Math.cos(t)], k = this.side, lie = Math.abs(Math.sin(t)), n = [-Math.cos(t) * k, Math.sin(t) * k], b = this.bend, S = this.shapes
    const w = i => (b > 0 ? S[0][i] * b + S[1][i] * (1 - b) : S[2][i] * -b + S[1][i] * (1 + b)) * lie
    return BODY.map(([, d], i) => [this.x + a[0] * d + n[0] * w(i), this.y + a[1] * d + n[1] * w(i)])
  }
  touch(slowed = .75) {
    if (this.hitBy) return
    const p = this.points
    for (let i = 0; i < 4; i++) {
      const [ax, ay] = p[i], [bx, by] = p[i + 1]
      if (ax > 0 === bx > 0) continue
      const k = ax / (ax - bx), low = ay + (by - ay) * k - (BODY[i][2] + (BODY[i + 1][2] - BODY[i][2]) * k), room = low - this.bar
      this.clear = Math.min(this.clear, room)
      if (room >= 0) continue
      if (room > -.035) { if (!this.rod.shiver) { this.rod.shiver = .001; this.says.push('graze') } continue }
      this.hitBy = BODY[k < .5 ? i : i + 1][0]
      Object.assign(this.rod, { off: true, vx: Math.max(.5, this.vx * .5), vy: Math.min(1.2, Math.max(-.5, this.vy * .4)), spin: 1.2 + this.vx * .5 }); this.vx *= slowed; this.says.push('clash')
      return
    }
  }
  falls(dt) {
    const r = this.rod
    if (r.shiver && r.shiver < 1.5) r.shiver += dt
    if (!r.off) return
    r.vy -= G * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.rot += r.spin * dt
    const floor = r.x > .3 ? .78 : .05
    if (r.y < floor) { r.y = floor; if (r.vy < -1) this.says.push('rod'); r.vy *= -.35; r.vx *= .5; r.spin *= .3; if (Math.abs(r.vy) < .4) { r.vy = 0; r.vx = 0; r.spin = 0 } }
  }
  after(dt) { super.after(dt); this.falls(dt); this.lies = (this.lies || 0) + dt }
  // Down on the mat, or on the ground before it.
  down() {
    const mat = this.x > .3 ? .92 : .2
    if (this.y > mat || this.vy > 0) return
    this.y = mat; this.vx = this.vy = 0; this.says.push('thud')
    if (this.hitBy) this.out(`The ${this.hitBy} touched the bar`); else if (this.x < .3 || this.clear === 9) this.out('Not over the bar')
    else { if (this.rod.shiver) this.praise(); else if (this.clear > .25) this.praise(); this.cleared = true; this.end(this.bar) }
  }
  crash() { Object.assign(this.rod, { off: true, vx: 1.5, vy: .5, spin: 2 }); this.says.push('clash'); this.legs.v *= .4; this.out('Ran into the bar') }
}

// ---- high jump: dip and jump, arch the back over the bar, then lift the legs.
export const ZONE = { high: [-1.7, -.75], vault: [-4.3, -2.7] }
export class High extends Over {
  constructor(...a) { super(...a); this.x = -13; this.legs = new Legs(.62, 11, .22); this.side = 1; this.shapes = [[-.14, -.03, .17, .03, -.3], [0, 0, 0, -.06, -.12], [.06, .01, -.13, .17, .4]]; this.dips = 0 }
  get slow() { return this.near(-3.4) || this.phase === 'dip' ? .45 : this.phase === 'fly' ? .5 : 1 }
  get cue() { return this.near(-3.4) ? this.x > ZONE.high[0] - .5 ? 'Hold {A}!' : '' : this.phase === 'dip' ? 'Let go!' : this.phase !== 'fly' || this.kick ? '' : this.arched ? this.points[2][0] > .05 ? 'Let go: legs up!' : '' : this.points[1][0] > -.3 ? 'Hold {A}: arch!' : '' }
  run(dt, inp) { this.runs(dt, inp); if (inp.hit && this.x > -6) this.phase = 'dip'; else if (this.x > -.2) this.crash() }
  dip(dt, inp) {
    this.dips += dt; this.x += this.v * .5 * dt
    if (this.x > -.2) return this.crash()
    if (inp.held && this.dips < .42) return
    const d = this.dips, q = d < .1 ? .92 + .8 * d : d < .28 ? 1 : 1 - (d - .28) * .5
    this.off = -this.x
    this.vy = (3.42 + .28 * this.v) * q; this.vx = 1.15 + .1 * this.v; this.y = .95; this.air = 0; this.peak = this.vy / G; this.phase = 'fly'; this.says.push('jump')
    if (this.off > .85 && this.off < 1.3 && q === 1) this.praise()
  }
  fly(dt, inp) {
    this.air += dt
    if (inp.hit) this.arched = true
    if (this.arched && !inp.held) this.kick = true
    this.bend += ((this.kick ? -1 : this.arched ? 1 : 0) - this.bend) * Math.min(1, dt * 13)
    const k = this.air / this.peak
    this.turn = (k < 1 ? 90 * k ** 1.15 : 90 + 42 * Math.min(1, k - 1)) * RAD
    this.x += this.vx * dt; this.y += this.vy * dt; this.vy -= G * dt
    this.touch(); this.falls(dt); this.down()
  }
}

// ---- pole vault: plant, rock back while the pole bends, let go when it is straight,
// and push away from the bar.
export class Vault extends Over {
  constructor(...a) { super(...a); this.x = -32; this.side = -1; this.shapes = [[-.2, -.1, .17, -.02, -.26], [-.2, -.1, .17, -.02, -.26], [.26, .18, -.02, -.12, -.4]]; this.swing = 0; this.up = 0; this.foot = '' }
  get slow() { return this.near(-8) ? .5 : this.phase === 'bends' ? .55 : this.phase === 'fly' ? .6 : 1 }
  get cue() { return this.near(-8) ? this.x > -5 ? 'Hold {A}: plant!' : '' : this.phase === 'bends' ? this.up < 1 && this.swing < 72 ? '{L} {R} legs up!' : this.swing > 76 ? 'Let go!' : '' : this.phase === 'fly' && !this.pushed && this.points[2][0] > -.12 ? '{A} push away!' : '' }
  run(dt, inp) {
    this.runs(dt, inp)
    if (inp.hit && this.x > -20) {
      if (this.x < -6.6) return this.out('Planted too early')
      this.phase = 'bends'; this.swing = 26; this.from = this.x; this.fast = this.v; this.off = Math.abs(this.x + 3.4); this.says.push('plant')
      if (this.off < .3) this.praise()
    } else if (this.x > -1.3) this.crash()
  }
  bends(dt, inp) {
    this.swing += dt * (46 + 3.6 * this.fast)
    for (const f of inp.feet) if (f !== this.foot) { this.foot = f; this.up = Math.min(1, this.up + .17); this.says.push('step') }
    if (inp.held && this.swing < 116) return
    const ease = Math.max(0, Math.cos((this.swing - 88) * 1.3 * RAD)) ** 1.4
    this.top = 1.75 + .0455 * this.fast ** 2 * ease * (.74 + .26 * this.up) * (1 - .045 * Math.max(0, this.off - .4))
    if (Math.abs(this.swing - 88) < 6) this.praise()
    this.x = -.62; this.y = Math.max(1.1, this.top * .77); this.vy = Math.sqrt(2 * G * Math.max(.05, this.top - this.y)); this.peak = this.vy / G; this.vx = .74 / Math.max(.3, this.peak); this.air = 0
    this.start = (180 - 75 * (1 - this.up)) * RAD; this.turn = this.start; this.phase = 'fly'; this.says.push('jump')
  }
  fly(dt, inp) {
    this.air += dt
    if (inp.hit) { this.pushed = true; this.says.push('hop') }
    this.bend += ((this.pushed ? -1 : 0) - this.bend) * Math.min(1, dt * 13)
    const k = this.air / this.peak
    this.turn = k < 1 ? this.start + (270 * RAD - this.start) * k ** .9 : (270 + 38 * Math.min(1, (k - 1) * .7)) * RAD
    this.x += this.vx * dt; this.y += this.vy * dt; this.vy -= G * dt
    this.touch(); this.falls(dt); this.down()
  }
}

// ---- shot put: sink down, then leg, hips and arm, each at its moment.
export const CHAIN = [['l', .5], ['r', .84], ['act', 1.18]]
export class Shot extends Field {
  constructor(...a) { super(...a); this.still = true; this.load = 0; this.c = 0; this.got = [] }
  get left() { return this.phase === 'run' ? Math.max(0, 15 - this.t) : 99 }
  get cue() { return this.phase === 'run' ? 'Hold {A} to sink down' : this.phase === 'sink' && this.load > .86 ? 'Let go!' : '' }
  run(dt, inp) { if (inp.hit) { this.phase = 'sink'; this.says.push('draw') } }
  sink(dt, inp) {
    this.load += dt / .95
    if (inp.held && this.load < 1.4) return
    this.power = this.load <= 1.04 ? Math.min(1, this.load + .03) : Math.max(.4, 1 - (this.load - 1.04) * 2.2)
    if (this.load > .93 && this.load < 1.07) this.praise()
    this.phase = 'chain'; this.says.push('hop')
  }
  chain(dt, inp) {
    this.c += dt
    for (const k of inp.feet + (inp.hit ? 'a' : '')) this.fire(k === 'a' ? 'act' : k)
    while (this.got.length < 3 && this.c > CHAIN[this.got.length][1] + .22) { this.got.push(0); this.late = this.got.length === 3 ? .2 : 0 }
    if (this.got.length < 3) return
    const [a, b, c] = this.got, s = 6.6 + 2.4 * this.power + 1.55 * a + 1.55 * b + 2.5 * c, t = (39 + clamp(this.late * 70, -14, 14)) * RAD
    this.angle = t / RAD; this.thing = { x: .7, y: 2.15, vx: s * Math.cos(t), vy: s * Math.sin(t) }; this.phase = 'fly'; this.says.push('throw')
    if (Math.min(a, b, c) > .75) this.praise()
  }
  fire(k) {
    const n = this.got.length; if (n > 2) return
    const [want, at] = CHAIN[n], d = this.c - at
    if (d < -.22) return
    this.late = d; this.got.push(k === want ? bell(d, .07) : 0); this.says.push(this.got[n] > .6 ? 'tick' : 'step')
  }
  fly(dt) { const o = this.thing; o.x += o.vx * dt; o.y += o.vy * dt; o.vy -= G * dt; if (o.y > 0) return; o.y = 0; this.says.push('thud'); this.end(cut(Math.max(0, o.x))) }
}

// ---- javelin: throw at the line, then steer it. The nose a little above the way
// it flies carries furthest, and it has to come down with the point first.
export const LIFT = [3, 13]
export class Javelin extends Field {
  constructor(...a) { super(...a); this.x = -32 }
  get slow() { return this.near(-4.5) ? .45 : 1 }
  // Between the way it points and the way it goes, in degrees.
  get tilt() { const o = this.thing; return (o.pitch - Math.atan2(o.vy, o.vx)) / RAD }
  get cue() { return this.near(-4.5) ? '{A} throw!' : this.phase === 'fly' && this.thing.vy < 0 && this.thing.y < 4 && this.thing.pitch > -.2 ? '{R} point down!' : '' }
  run(dt, inp) {
    this.runs(dt, inp)
    if (inp.hit && this.x > -10) {
      const s = 10 + 1.86 * this.v + (this.x > -.3 ? .6 : 0), t = 35 * RAD
      this.off = -this.x; if (this.off < .3) this.praise()
      this.thing = { x: this.x + .5, y: 2, vx: s * Math.cos(t), vy: s * Math.sin(t), pitch: t + .02, spin: 0 }; this.phase = 'fly'; this.fine = 0; this.long = 0; this.says.push('throw')
    } else if (this.x >= .02) this.out('Over the line')
  }
  fly(dt, inp) {
    const o = this.thing, V = Math.hypot(o.vx, o.vy), way = Math.atan2(o.vy, o.vx), a = o.pitch - way
    for (const f of inp.feet) { o.spin += f === 'l' ? .2 : -.2; this.says.push('tick') }
    // By itself the nose follows the way it flies, and falls a little faster.
    o.spin += ((way - .05 - o.pitch) * 1.5 - o.spin * 1.7 + Math.sin(this.long * 3.3) * .22) * dt
    o.pitch += o.spin * dt; this.long += dt
    const lift = .0185 * V * V * clamp(a, -.3, .24) * (a > .24 ? Math.max(0, 1 - (a - .24) * 5) : 1), drag = (.00035 + .034 * a * a) * V * V
    o.vx += (-Math.cos(way) * drag - Math.sin(way) * lift) * dt; o.vy += (-Math.sin(way) * drag + Math.cos(way) * lift - G) * dt
    o.x += o.vx * dt; o.y += o.vy * dt
    if (a > LIFT[0] * RAD && a < LIFT[1] * RAD) this.fine += dt
    if (o.y - Math.sin(Math.max(0, -o.pitch)) * 1.2 > 0) return
    this.says.push('thud'); o.stuck = o.pitch < -.12
    if (!o.stuck) return this.out('Landed flat, not on the point')
    if (this.fine / this.long > .75) this.praise()
    this.end(cut(Math.max(0, o.x + 1.2 * Math.cos(o.pitch))))
  }
}

// ---- archery: six targets, each with something else to it. The sight swings in a
// steady curve that gets smaller while one holds, and wide again when the arms tire.
export const TARGETS = [{ name: '30 m', size: 1 }, { name: '70 m, small', size: .62 }, { name: 'It slides', size: .85, move: [8, 4.6, 0] }, { name: 'Side wind', size: .9, wind: 5 }, { name: 'It swings', size: .8, move: [8, 3.4, 3.2] }, { name: 'Golden: double', size: .68, move: [10, 4, 0], gold: true }]
export const FLIGHT = .34
export class Archery extends Try {
  constructor(...a) { super(...a); this.shots = []; this.score = 0; this.fresh() }
  fresh() { this.goal = TARGETS[this.shots.length]; this.wind = this.goal.wind ? (this.dice() < .5 ? -1 : 1) * (4 + Math.round(this.dice() * 2)) : 0; this.phase = 'run'; this.ax = 0; this.drawn = 0; this.wait = 0; this.at = this.t; this.mark = null; this.stuck = false }
  get left() { return this.phase === 'fly' ? 99 : Math.max(0, 14 - (this.t - this.at)) }
  // Where the middle of the target is.
  spot(t = this.t) { const m = this.goal.move; if (!m) return [0, 0]; const q = (t - this.at) * TAU / m[1]; return [Math.sin(q) * m[0], m[2] ? (1 - Math.cos(q * 2)) * m[2] / 2 : 0] }
  get swing() { const d = this.drawn; return d < 1.1 ? 1.5 + 4.5 * (1 - d / 1.1) : 1.5 + Math.max(0, d - 2.8) * 2 }
  get sight() { const k = this.swing, q = this.drawn * TAU / 1.45, up = Math.max(0, 1 - this.drawn / .55); return [this.ax + Math.sin(q) * k, Math.sin(q * 2) * k * .45 - 13 * up * up] }
  get cue() { return this.phase === 'run' ? 'Hold {A} to draw' : this.phase === 'hold' && this.drawn > 1.1 && this.drawn < 2.6 && !this.shots.length ? 'Let go in the middle!' : '' }
  step(dt, inp) {
    if (this.done) return
    this.t += dt
    if (this.phase === 'fly') {
      this.wait += dt
      if (this.wait > FLIGHT && !this.stuck) {
        this.stuck = true
        const m = this.spot(), x = this.mark[0] - m[0], y = this.mark[1] - m[1], d = Math.hypot(x, y) / this.goal.size, p = d > 10 ? 0 : clamp(10 - Math.floor(d * 1.3), 1, 10)
        this.held = this.t; this.shots.push({ x, y, p: this.goal.gold ? p * 2 : p }); this.score += this.goal.gold ? p * 2 : p; this.says.push(p ? 'thud' : 'miss')
        if (p === 10) this.praise()
      }
      if (this.wait > 2) { if (this.shots.length >= TARGETS.length) this.end(this.score); else this.fresh() }
      return
    }
    for (const f of inp.feet) this.ax = clamp(this.ax + (f === 'l' ? -.5 : .5), -14, 14)
    if (this.phase === 'run') { if (inp.held) { this.phase = 'hold'; this.says.push('draw') } } else this.drawn += dt
    if (this.phase === 'hold' && (!inp.held || this.drawn > 5.5) || !this.left) { const [x, y] = this.sight; this.mark = [x + this.wind, y]; this.aimed = [x, y]; this.phase = 'fly'; this.wait = 0; this.says.push('throw') }
  }
}

// ---- trampoline: tuck to spin fast, open up to land. What one does twice counts
// half, so a good routine has something new in every jump.
export const BED = .34, JUMPS = 8
const TIMES = ['', 'Single', 'Double', 'Triple', 'Four times']
export class Tramp extends Try {
  constructor(...a) { super(...a); this.vy = 5.4; this.rot = 0; this.way = 0; this.spin = 0; this.twist = 0; this.twists = 0; this.count = 0; this.score = 0; this.bed = -1; this.down = 0; this.list = []; this.did = new Set(); this.tuck = 0; this.kick = 0 }
  get time() { return (this.vy + Math.sqrt(Math.max(0, this.vy ** 2 + 2 * G * this.y))) / G }
  // Where the feet will point if one opens up now.
  get lands() { return this.rot + this.way * 1.9 * this.time }
  get cue() { return this.down > 0 || this.done ? '' : this.bed >= 0 ? this.pressed ? '' : '{A} push!' : !this.way ? this.vy > 0 ? '{L} back or {R} forward' : '' : this.tuck < .5 && this.vy > 2 && !this.count ? 'Hold {A}: tuck' : '' }
  name(n) { const w = this.twists; return `${TIMES[n] || n + ' times'} ${this.way < 0 ? 'back' : 'front'}${w ? `, ${w === 1 ? 'half' : w === 2 ? 'full' : w / 2 + '×'} twist` : ''}` }
  step(dt, inp) {
    if (this.done) return
    this.t += dt
    if (this.down > 0) { this.down -= dt; if (this.down > 0) return; this.bed = 0; this.pressed = false; this.hard = 5.2; this.kick = 0 }
    if (this.bed >= 0) {
      this.bed += dt
      if (inp.hit && !this.pressed) { this.pressed = true; this.kick = bell(this.bed - BED / 2, .075); if (this.kick > .75) this.says.push('perfect') }
      if (this.bed < BED) return
      this.bed = -1; this.vy = clamp(this.hard * .86 + 2.3 * this.kick, 4.6, 10.8); this.y = 0; this.rot = this.way = this.twist = this.twists = this.tuck = 0; this.says.push('jump'); this.fresh = true
      return
    }
    for (const f of inp.feet) {
      const d = f === 'l' ? -1 : 1
      if (!this.way) { this.way = d; this.says.push('hop') } else if (this.twists < 6) { this.twists++; this.says.push('tick') }
    }
    // The press that pushed off does not tuck as well.
    if (!inp.held) this.fresh = false
    this.tuck += ((this.way && inp.held && !this.fresh ? 1 : 0) - this.tuck) * Math.min(1, dt * 16)
    this.spin = this.way * (1.9 + 7.6 * this.tuck); this.rot += this.spin * dt
    this.twist += (this.twists * Math.PI - this.twist) * Math.min(1, dt * 5)
    this.y += this.vy * dt - G * dt * dt / 2; this.vy -= G * dt
    if (this.y > 0) return
    this.y = 0; this.hard = -this.vy; this.count++
    const n = Math.round(Math.abs(this.rot) / TAU), off = Math.abs(Math.abs(this.rot) - n * TAU) / RAD
    if (off > 60) { this.says.push('thud', 'miss'); this.list.push({ p: 0, name: 'Fell' }); this.down = .9; this.rot = this.way = this.twists = this.twist = this.tuck = 0 }
    else {
      const what = n ? this.name(n) : 'Straight jump', again = this.did.has(what), clean = off < 14 ? 1 : off < 32 ? .75 : .5
      const p = n ? Math.max(1, Math.round((n * (n + 3) / 2 * 2 + this.twists) * clean * (again ? .5 : 1))) : 0
      if (n) this.did.add(what)
      this.score += p; this.list.push({ p, name: what, again, clean }); this.at = this.t; this.says.push('land'); this.bed = 0; this.pressed = false; this.kick = 0
      if (n && clean === 1) this.says.push('perfect')
    }
    if (this.count >= JUMPS) this.end(this.score)
  }
}
