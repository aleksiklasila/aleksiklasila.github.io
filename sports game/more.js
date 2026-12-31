// The sports that are more about timing and a calm hand than about fast
// fingers. The same buttons and the same way to step as in events.js.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const G = 9.81

class Try {
  constructor(e, bar, dice) { this.e = e; this.id = e.id; this.bar = bar; this.dice = dice; this.t = 0; this.x = this.y = 0; this.v = 0; this.phase = 'run'; this.result = null; this.foul = ''; this.done = false; this.says = []; this.shout = '' }
  get left() { return 99 }
  tell(text) { this.shout = text; this.says.push('perfect') }
  out(why) { this.foul = why; this.done = true; this.phase = 'done'; this.says.push('foul') }
  end(r) { this.result = r; this.done = true; this.phase = 'done'; this.says.push(r == null ? 'miss' : 'good') }
}

// ---- skeet: a clay crosses the left or the right sight, now and then a golden
// one the middle. Close to the middle of the sight counts more.
export const SIGHTS = { l: [-2.1, 0], r: [2.1, 0], act: [0, 1.1] }
export const SIGHT = .54
export class Skeet extends Try {
  constructor(...a) {
    super(...a)
    this.clays = []; this.score = 0; this.row = 0; this.load = { l: 0, r: 0, act: 0 }; this.shots = []
    let t = 1.6
    for (let i = 0; i < 20;) {
      const fast = 3.2 + i * .17, both = i > 5 && i < 19 && this.dice() < .5, first = this.dice() < .5 ? 'l' : 'r'
      this.add(first, t, fast)
      if (both) this.add(first === 'l' ? 'r' : 'l', t + .12 + this.dice() * .3, fast)
      i += both ? 2 : 1
      t += both ? 1.7 : 1.15 + this.dice() * .5
      if (i === 9 || i === 10 && both || i >= 20) { this.add('act', t, 3.6); t += 1.5 }
    }
    this.last = t + 1.3
  }
  // At the time when it comes to the middle of its sight.
  add(side, at, v) {
    const [x, y] = SIGHTS[side], up = .35 + this.dice() * .75, from = side === 'act' ? (this.dice() < .5 ? 1 : -1) : side === 'l' ? 1 : -1, a = side === 'act' ? .25 : up
    this.clays.push({ side, at: at + 1, dx: -from * Math.cos(a) * v, dy: Math.sin(a) * v, x0: x, y0: y, hit: 0, gone: false })
  }
  where(c, t = this.t) { const d = t - c.at; return [c.x0 + c.dx * d, c.y0 + c.dy * d - .5 * d * d] }
  step(dt, inp) {
    if (this.done) return
    this.t += dt
    for (const k in this.load) this.load[k] = Math.max(0, this.load[k] - dt)
    for (const f of inp.feet) this.shoot(f)
    if (inp.hit) this.shoot('act')
    for (const c of this.clays) if (!c.hit && !c.gone && this.t > c.at + SIGHT / Math.hypot(c.dx, c.dy)) { c.gone = true; this.row = 0 }
    if (this.t > this.last) this.end(this.score)
  }
  shoot(side) {
    if (this.load[side] || this.t < .5) return
    this.load[side] = .35; this.says.push('shot')
    const [x, y] = SIGHTS[side], s = { side, t: this.t, x, y, got: -1 }
    this.shots.push(s)
    let near = null, d = SIGHT
    for (const c of this.clays) if (c.side === side && !c.hit && !c.gone) { const [cx, cy] = this.where(c), q = Math.hypot(cx - x, cy - y); if (q < d) { d = q; near = c } }
    // A shot into the air costs a point, or one could just press all the time.
    if (!near) { this.score = Math.max(0, this.score - 1); this.row = 0; return }
    const p = d < .16 ? 4 : d < .36 ? 3 : 2
    near.hit = this.t; near.out = this.where(near)
    s.got = side === 'act' ? p * 2 + 2 : p
    this.score += s.got; this.row++
    this.says.push('clash')
    if (p === 4) this.tell(this.row > 2 ? `Perfect! ${this.row} in a row` : 'Perfect!')
  }
}

// ---- archery: move the sight against the wind, hold to draw, and let go when it
// crosses the middle. In rings: the middle of the target is 0, its edge is 10.
export const DRIFT = .85, NUDGE = .55
export class Archery extends Try {
  constructor(...a) { super(...a); this.shots = []; this.score = 0; this.fresh() }
  fresh() {
    this.wind = Math.round((this.dice() * 8 - 4) * 10) / 10
    this.phase = 'run'; this.ax = 0; this.ay = -10; this.drawn = 0; this.wait = 0; this.at = this.t
  }
  get left() { return Math.max(0, 15 - (this.t - this.at)) }
  get sway() { const k = .95 + Math.max(0, this.drawn - 1.4) * 1.2, t = this.t; return [Math.sin(t * 1.9) * k + Math.sin(t * 3.1) * k * .4, Math.sin(t * 2.3 + 1) * k * .4] }
  get sight() { const [x, y] = this.sway; return [this.ax + x, this.ay + y] }
  step(dt, inp) {
    if (this.done) return
    this.t += dt
    if (this.phase === 'fly') {
      this.wait += dt
      if (this.wait > .45 && !this.stuck) {
        this.stuck = true
        const [x, y] = this.mark, d = Math.hypot(x, y), p = d > 10 ? 0 : clamp(10 - Math.floor(d * 1.3), 1, 10)
        this.shots.push({ x, y, p }); this.score += p; this.says.push('thud')
        if (p === 10) this.tell('Bullseye!')
      }
      if (this.wait > 1.9) { if (this.shots.length >= 6) this.end(this.score); else this.fresh() }
      return
    }
    for (const f of inp.feet) this.ax = clamp(this.ax + (f === 'l' ? -NUDGE : NUDGE), -8, 8)
    if (this.phase === 'run') { if (inp.held) { this.phase = 'hold'; this.says.push('draw') } }
    else {
      // Up, over the target and down again: a second chance, but the arms tremble.
      this.drawn += dt
      const v = 13 + this.shots.length * 1.4, way = this.drawn * v
      this.ay = way < 22 ? way - 11 : Math.max(-11, 33 - way)
    }
    if (this.phase === 'hold' && (inp.let || !inp.held || this.drawn > 5) || !this.left) {
      const [x, y] = this.sight
      this.mark = [x + this.wind * DRIFT, y]; this.phase = 'fly'; this.wait = 0; this.stuck = false; this.says.push('throw')
    }
  }
}

// ---- weights: pull with fast fingers, get under it at the right moment, and keep
// it level over the head.
export class Lift extends Try {
  constructor(...a) { super(...a); this.power = 0; this.foot = ''; this.mark = 0; this.tilt = 0; this.turn = 0; this.steady = 0; this.pulled = 0; this.steps = 0 }
  get left() { return this.phase === 'run' && !this.pulled ? Math.max(0, 12 - this.t) : 99 }
  // The green part gets narrower with the weight.
  get zone() { const w = clamp(.3 - this.bar * .00068, .1, .3); return [.66 - w / 2, .66 + w / 2] }
  step(dt, inp) {
    if (this.done) return
    this.t += dt
    if (this.phase === 'run') {
      for (const f of inp.feet) if (f !== this.foot) { this.foot = f; this.power += .1; this.steps++; this.pulled ||= this.t; this.says.push('step') }
      this.power = Math.max(0, this.power - dt * clamp(.04 + (this.bar - 100) * .0051, .04, 2))
      if (!this.left) return this.out('Too late')
      if (this.pulled && this.t - this.pulled > 5) return this.out('Too heavy')
      if (this.power >= 1) { this.phase = 'catch'; this.mark = 0; this.says.push('jump') }
    } else if (this.phase === 'catch') {
      this.mark += dt / .95
      const [a, b] = this.zone
      if (inp.hit) {
        if (this.mark < a || this.mark > b) return this.out(this.mark < a ? 'Too early' : 'Too late')
        if (Math.abs(this.mark - .66) < .03) this.tell('Perfect catch!')
        this.phase = 'hold'; this.turn = (this.dice() < .5 ? -1 : 1) * (.3 + this.dice() * .2); this.says.push('plant')
      } else if (this.mark >= 1) this.out('Dropped')
    } else {
      this.steady += dt
      this.turn += (this.tilt * (2 + this.bar * .013) + Math.sin(this.t * 3.7) * .35) * dt
      for (const f of inp.feet) { this.turn += f === 'l' ? -.42 : .42; this.says.push('step') }
      this.tilt += this.turn * dt
      if (Math.abs(this.tilt) >= 1) return this.out('Lost the balance')
      if (this.steady >= 3) this.end(this.bar)
    }
  }
}

// ---- ski jump: push off at the edge, stay level in the air, and land on time.
const SLOPE = x => x < 0 ? 0 : x < 72 ? .06 + x * .008 : x < 108 ? .636 : x < 190 ? .636 * (1 - (x - 108) / 82) : 0
const HILL = [-2.2]
for (let x = 1; x < 320; x++) HILL[x] = HILL[x - 1] - SLOPE(x - .5)
export const hill = x => { if (x < 0) return 0; const i = Math.min(318, x | 0); return HILL[i] + (HILL[i + 1] - HILL[i]) * (x - i) }
// The way down to the edge, which lies at 0.
export const ramp = x => x > -14 ? 0 : (x + 14) ** 2 * .006
export const steep = x => x < -14 ? (x + 14) * .012 : x < 0 ? 0 : -SLOPE(x)
export class Ski extends Try {
  constructor(...a) { super(...a); this.x = -78; this.y = ramp(this.x); this.v = 0; this.phase = 'ready'; this.tilt = 0; this.turn = 0; this.wind = Math.round((this.dice() * 4 - 2) * 10) / 10; this.push = 0; this.landed = 0 }
  get left() { return this.phase === 'ready' ? Math.max(0, 15 - this.t) : 99 }
  get high() { return this.y - hill(this.x) }
  step(dt, inp) {
    if (this.done) { this.v *= 1 - .5 * dt; this.x += this.v * dt * Math.cos(Math.atan(SLOPE(this.x))); this.y = hill(this.x); return }
    this.t += dt
    if (this.phase === 'ready') { if (inp.hit || inp.feet || !this.left) { this.phase = 'run'; this.v = 3; this.says.push('hop') } return }
    if (this.phase === 'run') {
      this.v += (4.9 - this.v * .045) * dt
      this.x += this.v * dt; this.y = ramp(this.x)
      if (inp.hit && this.x > -25 && !this.pushed) { this.pushed = true; this.push = Math.exp(-((this.x / 3.6) ** 2)); this.says.push('jump'); if (this.push > .85) this.tell('Perfect jump!') }
      if (this.x >= 0) { this.phase = 'fly'; this.vx = this.v; this.vy = -.4 + 2.9 * this.push; this.turn = (this.dice() - .5) * .8 + (this.pushed ? 0 : .5) }
      return
    }
    this.turn += (this.tilt * 2.4 + Math.sin(this.t * 2.1) * .7 + this.wind * .13) * dt
    for (const f of inp.feet) this.turn += f === 'l' ? -.34 : .34
    this.tilt = clamp(this.tilt + this.turn * dt, -1.3, 1.3)
    if (Math.abs(this.tilt) >= 1.3) this.turn = 0
    const good = Math.max(0, 1 - this.tilt ** 2) * (this.ready ? .35 : 1)
    this.vy -= G * (1 - .52 * good - this.wind * .012) * dt; this.vx -= this.vx * (.02 + .05 * (1 - good)) * dt
    this.x += this.vx * dt; this.y += this.vy * dt
    if (inp.hit && !this.ready && this.x > 12) { this.ready = true; this.soft = this.high < 3.4; if (this.soft && this.high < 1.6) this.tell('Perfect landing!') }
    if (this.high <= 0) {
      this.y = hill(this.x); this.v = this.vx; this.says.push('sand')
      const d = Math.floor(this.x * 2) / 2
      if (Math.abs(this.tilt) > .75) { this.fell = true; this.out('Fell on landing') } else { if (!this.ready) this.rough = 'Hard landing: 8 m less'; this.end(Math.max(0, this.ready ? d : d - 8)) }
    }
  }
}

// ---- trampoline: spin in the air, land on the feet, and push off at the lowest
// point for more height.
export const BED = .32
export class Tramp extends Try {
  constructor(...a) { super(...a); this.vy = 5; this.rot = 0; this.spin = 0; this.count = 0; this.score = 0; this.bed = -1; this.before = 0; this.open = false; this.down = 0; this.list = [] }
  get flips() { return Math.round(Math.abs(this.rot) / (Math.PI * 2)) }
  step(dt, inp) {
    if (this.done) return
    this.t += dt
    if (this.down > 0) { this.down -= dt; if (this.down > 0) return; this.bed = 0; this.pressed = this.fell = false }
    if (this.bed >= 0) {
      this.bed += dt
      if (inp.hit && !this.pressed) { this.pressed = true; this.kick = Math.max(0, 1 - Math.abs(this.bed - BED / 2) / (BED / 2)); if (this.kick > .7) this.tell('Great push!') }
      if (this.bed < BED) return
      this.bed = -1; this.vy = clamp(this.hard * .84 + 2.3 * (this.kick || 0), 4.2, 9.4); this.y = 0; this.says.push('jump')
      return
    }
    // Holding the button one stretches out, and spins slower.
    this.open = inp.held
    for (const f of inp.feet) this.spin = clamp(this.spin + (f === 'l' ? -1.9 : 1.9), -13, 13)
    this.rot += this.spin * (this.open ? .3 : 1) * dt
    this.y += this.vy * dt - G * dt * dt / 2; this.vy -= G * dt
    if (this.y > 0) return
    const turns = this.flips, off = Math.abs(Math.abs(this.rot) - turns * Math.PI * 2) * 180 / Math.PI
    this.count++; this.hard = -this.vy; this.y = 0
    // A fall gives nothing, and one has to get the height back.
    if (off > 62) {
      this.says.push('thud', 'miss'); this.shout = 'Fell!'; this.says.push('perfect'); this.list.push(0); this.before = 0; this.hard = 5; this.rot = this.spin = 0; this.bed = -.7; this.down = .7; this.pressed = this.fell = true; this.kick = 0
      if (this.count >= 10) this.end(Math.round(this.score))
      return
    }
    // Clean ones count more, and so does something else than the time before.
    const kind = turns * Math.sign(this.rot), p = turns ? turns * (off < 15 ? 4 : off < 35 ? 3 : 2) + (kind !== this.before ? 1 : 0) : 0
    this.score += p; this.list.push(p); this.before = kind; this.says.push('land')
    if (turns && off < 15) this.tell(turns > 1 ? `Perfect ${turns === 2 ? 'double' : turns === 3 ? 'triple' : turns + '×'}!` : 'Perfect!'); else if (turns) this.shout = ''
    this.rot = 0; this.spin = 0; this.bed = 0; this.pressed = false; this.kick = 0
    if (this.count >= 10) this.end(Math.round(this.score))
  }
}

// ---- kayak: a race in which only the rhythm counts. The mark runs to the side
// that comes next, and one pulls when it arrives.
export class Kayak {
  constructor(e) { this.e = e; this.x = this.y = this.t = 0; this.v = 0; this.side = 'l'; this.since = 0; this.row = 0; this.steps = 0; this.last = 0; this.phase = 'wait'; this.done = false; this.result = null; this.says = []; this.shout = ''; this.stuck = 0; this.air = -1; this.fell = new Set() }
  // How long until the next stroke: shorter the longer it goes well.
  get beat() { return .62 - .2 * Math.min(1, this.row / 24) }
  get mark() { return this.since / this.beat }
  wait(inp) { if (inp.feet && !this.early) { this.early = true; this.stuck = .8; this.says.push('early') } }
  step(dt, inp) {
    if (this.done) { this.v *= 1 - .4 * dt; this.x += this.v * dt; return }
    this.t += dt; this.phase = 'run'
    if (this.stuck > 0) { this.stuck -= dt; return }
    this.since += dt
    for (const f of inp.feet) {
      const q = f === this.side || !this.steps ? Math.exp(-(((this.since - this.beat) / .085) ** 2)) : 0, first = !this.steps
      this.steps++; this.says.push('stroke')
      const good = first ? 1 : q
      this.last = good
      this.v += (.12 + 1.02 * good) * (1 - this.v / 14)
      if (good > .5) { this.row++; if (this.row % 10 === 0) { this.shout = `${this.row} in rhythm!`; this.says.push('perfect') } } else { this.row = Math.max(0, this.row >> 1); this.v *= .95 }
      this.side = f === 'l' ? 'r' : 'l'; this.since = 0
    }
    if (this.since > this.beat * 2.2) this.row = 0
    const was = this.x
    this.v -= this.v * .27 * dt; this.x += this.v * dt
    if (this.x >= this.e.length) { const over = (this.x - this.e.length) / Math.max(.01, this.x - was); this.result = Math.ceil((this.t - over * dt) * 100 - 1e-6) / 100; this.done = true; this.phase = 'home'; this.says.push('home') }
    else if (this.t > this.e.zero * 1.4) { this.done = true; this.phase = 'home'; this.says.push('late') }
  }
}
