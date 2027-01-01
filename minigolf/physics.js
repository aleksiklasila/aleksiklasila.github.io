// How a ball rolls, flies, bounces and drops. Everything moves on its own clock
// in small steps, so a stroke ends the same way whatever the screen does, and a
// player who is a computer can try strokes out before.
import { BALL, len, STEP, FAST, clamp } from './shared.js'
import { parts, reach, period, on, blows } from './field.js'

export const G = 9.81
// How much each ground slows a ball down, in units per second, each second.
export const DRAG = { turf: 1.05, sand: 6.5, rough: 3, ice: .16, slick: .42, boost: .4 }
const PART = [], ON = {}

export class Ball {
  constructor(hole, x, y, z) { this.hole = hole; this.f = {}; this.put(x, y, z) }
  put(x, y, z) { Object.assign(this, { x, y, z, vx: 0, vy: 0, vz: 0, on: true, rest: 0, time: 0, state: 'still', pipe: null, rides: null, free: 1, ground: 'turf', air: 0 }); return this }
  // a: which way, v: how fast
  strike(a, v) { this.vx = Math.cos(a) * v; this.vz = Math.sin(a) * v; this.vy = 0; this.rest = this.time = this.air = this.kicks = 0; this.state = 'rolls'; return this }
  get speed() { return len(this.vx, this.vy, this.vz) }

  // Pushes the ball off a point. The thing there may move itself.
  bump(px, py, pz, e, mx = 0, my = 0, mz = 0, kick = 0) {
    let nx = this.x - px, ny = this.y - py, nz = this.z - pz
    const d = len(nx, ny, nz)
    if (d >= BALL || d < 1e-9) return 0
    nx /= d; ny /= d; nz /= d
    this.x = px + nx * BALL; this.y = py + ny * BALL; this.z = pz + nz * BALL
    const v = (this.vx - mx) * nx + (this.vy - my) * ny + (this.vz - mz) * nz
    if (v >= 0) return 0
    const j = Math.max(-v * (1 + (v < -.12 ? e : 0)), kick && v < -.1 ? kick - v : 0)
    this.vx += nx * j; this.vy += ny * j; this.vz += nz * j
    return -v
  }

  // One step. t: the time that moving things go by. says(what, how much).
  step(t, says) {
    // rough: for strokes that are only tried out, a slow ball takes two steps in one.
    const { hole, f } = this, dt = this.dt = this.rough && !this.pipe && !hole.tracks.length && this.vx * this.vx + this.vy * this.vy + this.vz * this.vz < 9 ? STEP * 2 : STEP
    this.time += dt
    if (this.pipe) return this.travel(says)
    hole.time = this.still ? NaN : t
    if (!this.still) {
      hole.at(t)
      // What it lay on may have moved in the meantime.
      if (this.time === dt && hole.moves.length && hole.floor(this.x, this.z, this.y - BALL, f, .3) && f.p.move && Math.abs(this.y - BALL - f.y) < .3) this.y = f.y + BALL
    }
    this.vy -= (hole.g || G) * dt
    const all = len(this.vx, this.vy, this.vz)
    if (all > 11) { this.vx *= 11 / all; this.vy *= 11 / all; this.vz *= 11 / all }
    this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt

    hole.near(this.x, this.y, this.z, BALL, (x, y, z, w) => {
      // Bumpers tire after some kicks, or a ball could go on between two for ever.
      const hard = this.bump(x, y, z, w.e ?? .74, 0, 0, 0, w.kick ? w.kick * clamp(1 - (this.kicks - 6) * .25, 0, 1) : 0)
      if (w.kick && hard > .15) this.kicks++
      if (hard > .15 && says) says(w.kick ? 'kick' : 'wall', hard, w)
    })
    if (hole.movers.length && !this.still) for (const m of hole.movers) {
      const far = reach(m) + BALL + .1
      if ((this.x - m.x) ** 2 + (this.z - m.z) ** 2 > far * far) continue
      parts(m, t, PART)
      for (let i = 0; i < PART.length; i++) {
        const [ax, ay, az, bx, by, bz, r] = PART[i], ex = bx - ax, ey = by - ay, ez = bz - az, l = ex * ex + ey * ey + ez * ez, u = l ? clamp(((this.x - ax) * ex + (this.y - ay) * ey + (this.z - az) * ez) / l, 0, 1) : 0
        const qx = ax + ex * u, qy = ay + ey * u, qz = az + ez * u, dx = this.x - qx, dy = this.y - qy, dz = this.z - qz, d = len(dx, dy, dz)
        if (d >= r + BALL || d < 1e-9) continue
        // How fast that point of it moves.
        const [cx, cy, cz, hx, hy, hz] = parts(m, t + 1e-3)[i], k = r / d
        const hard = this.bump(qx + dx * k, qy + dy * k, qz + dz * k, .55, (cx + (hx - cx) * u - qx) * 1e3, (cy + (hy - cy) * u - qy) * 1e3, (cz + (hz - cz) * u - qz) * 1e3)
        if (hard > .1) { this.rest = 0; says?.('knock', hard, m) }
      }
    }

    // The cup, and pipes, which start like one.
    let gap = false
    const c = this.cups(hole.cup, says)
    if (c === 2) return
    if (c) gap = true
    for (const p of hole.pipes) { const c = this.cups(p, says); if (c === 2) return; if (c) gap = true }

    let rail = null
    for (const k of hole.tracks) if (this.ride(k, says)) rail = k
    // It may leave the surface for a moment, which is no news.
    if (rail) { if (!this.rides && this.free > .2) says?.('rail', 1); this.free = 0 } else { const was = this.free; this.free += dt; if (was < .05 && this.free >= .05 && hole.tracks.some(k => k.loop && this.y > k.box[2] + .55 && this.y < k.box[3] && len(this.x - k.pts[0][0], this.z - k.pts[0][2]) < k.loop * 1.5)) says?.('drop', 1) }
    this.rides = rail
    const feet = this.y - BALL
    this.on = false
    if (!gap && hole.floor(this.x, this.z, feet, f)) {
      if (feet <= f.y + .004) {
        const k = 1 / Math.sqrt(1 + f.gx * f.gx + f.gz * f.gz), nx = -f.gx * k, ny = k, nz = -f.gz * k, m = f.p.move ? f.p : null
        // Against a floor that moves, only what is faster than it counts.
        const mv = m ? m.vx * nx + (m.vy + m.vt * f.t + m.vn * (m.kind === 'disc' ? f.s : f.s - m.L / 2)) * ny + m.vz * nz : 0, v = this.vx * nx + this.vy * ny + this.vz * nz - mv
        if (feet < f.y) this.y = f.y + BALL
        if (v < 0) {
          const j = -v * (v < -.9 ? 1.32 : 1)
          this.vx += nx * j; this.vy += ny * j; this.vz += nz * j
          if (v < -.7) says?.('land', -v)
        }
        this.on = v < .25
      }
    }
    // On a track there is hardly any drag. It lies still there like elsewhere.
    if (rail) {
      this.on = true; this.ground = 'rail'; this.air = 0
      const v = this.speed, k = Math.max(0, 1 - .3 * dt / (v || 1)); this.vx *= k; this.vy *= k; this.vz *= k
      this.rest = v < .045 ? this.rest + dt : 0
      if (this.rest > .25) this.end('still')
    } else if (this.on) {
      this.air = 0
      const z = hole.zone(f.p, f.s, f.t), g = this.ground = z?.type || 'turf', on = f.p.move && (f.p.vx || f.p.vz || f.p.move.x || f.p.move.y || f.p.move.z) ? f.p : null
      // On something that goes somewhere all is as seen from there.
      if (on) { this.vx -= on.vx; this.vy -= on.vy; this.vz -= on.vz }
      if (g === 'boost') {
        const a = f.p.way(f.s) + (z.a || 0), v = this.vx * Math.cos(a) + this.vz * Math.sin(a)
        if (v < 6) { this.vx += Math.cos(a) * 16 * dt; this.vz += Math.sin(a) * 16 * dt }
        if (!this.pushed) says?.('boost', 1)
      }
      // The wind blows over it, but never moves a ball that lies still.
      else if (g === 'wind') { const a = f.p.way(f.s) + z.a; this.vx += Math.cos(a) * z.v * dt; this.vz += Math.sin(a) * z.v * dt }
      // A belt takes the ball along, as fast as it goes itself.
      else if (g === 'belt') {
        const a = f.p.way(f.s) + z.a, ex = Math.cos(a) * z.v - this.vx, ez = Math.sin(a) * z.v - this.vz, e = len(ex, ez), k = Math.min(1, 6 * dt / (e || 1))
        this.vx += ex * k; this.vz += ez * k
      }
      // Pulls the ball to its middle, or pushes it away.
      else if (g === 'well') {
        const s = z.s - f.s, t = z.t - f.t, d = len(s, t) || 1e-6, a = f.p.way(f.s), c = Math.cos(a), n = Math.sin(a), k = z.v * dt * Math.min(1, d / .12) / d
        this.vx += (s * c - t * n) * k; this.vz += (s * n + t * c) * k
      }
      // A turntable takes it around, and slowly outwards.
      else if (g === 'table') {
        const s = f.s - z.s, t = f.t - z.t, d = len(s, t) || 1e-6, a = f.p.way(f.s), c = Math.cos(a), n = Math.sin(a), u = -t * z.v + s / d * .4, w = s * z.v + t / d * .4
        const ex = u * c - w * n - this.vx, ez = u * n + w * c - this.vz, e = len(ex, ez), k = Math.min(1, 3.2 * dt / (e || 1))
        this.vx += ex * k; this.vz += ez * k
      }
      this.pushed = g === 'boost'
      // Some only throw it up now and then.
      if (g === 'spring' && (z.pulse ? blows(z.pulse, t) : len(this.vx, this.vz) > .5)) { this.vy = z.v; if (z.on) { const a = f.p.way(f.s) + (z.a || 0); const on = z.land ? (z.land - f.s) / z.time : z.on; this.vx = Math.cos(a) * on; this.vz = Math.sin(a) * on } this.y += .004; this.on = false; this.rest = 0; says?.('spring', 1); return }
      // After ten seconds it tires, or it would roll to and fro for half a minute on what rocks.
      const taken = g === 'belt' || g === 'table', v = this.speed, less = (DRAG[g] ?? DRAG.turf) * (taken ? .15 : 1 + Math.max(0, this.time - 10) * .5) * dt
      if (v <= less) { this.vx = this.vy = this.vz = 0; this.rest += dt } else { const k = 1 - less / v; this.vx *= k; this.vy *= k; this.vz *= k; this.rest = v < .045 + clamp(this.time - 10, 0, 5) * .025 ? this.rest + dt : 0 }
      // Nobody plays on from there: sooner or later it gets off.
      if (on) { this.vx += on.vx; this.vy += on.vy; this.vz += on.vz; this.rest = 0 }
      // It lies still, unless something comes by that would sweep it away.
      if (this.rest > .12) {
        let wait = 0
        for (const m of hole.movers) if (len(this.x - m.x, this.z - m.z) < reach(m) + BALL && this.y < m.y + 1) wait = Math.max(wait, period(m) * (m.kind === 'slide' || m.kind === 'swing' ? 1 : 1.05))
        if (f.p.timed) wait = Math.PI * 2 / f.p.timed.w
        if (this.rest > (this.time > 14 ? 0 : wait) + .12) this.end('still')
      }
    } else { this.rest = 0; this.air += dt }
    if (this.y - BALL < hole.low || this.air > .05 && this.sunk()) { says?.('out', this.speed, this.over()); this.end('out') }
    // Nothing rolls for ever.
    if (this.time > 28 && this.on) this.end(f.p?.move && this.rest === 0 && (f.p.move.x || f.p.move.y || f.p.move.z) ? 'out' : 'still')
    if (this.time > 40) this.end('out')
  }
  end(s) { this.state = s; this.vx = this.vy = this.vz = 0 }
  // Whether it is under the water of a hole in the floor, which may lie high up.
  sunk() { for (const p of this.hole.pools) if (p.inner && this.y < p.y && this.y > p.y - .3 && this.in(p, 0)) return true; return false }
  in(p, m) { const dx = this.x - p.x, dz = this.z - p.z, c = Math.cos(p.a), n = Math.sin(p.a); return Math.abs(dx * c + dz * n) < p.l / 2 + m && Math.abs(-dx * n + dz * c) < p.w / 2 + m }
  // Whether there is water where it went out.
  over() { return this.hole.sea || this.hole.pools.some(p => this.in(p, .1)) }

  // 0: not there, 1: over the hole in the floor, 2: in.
  cups(c, says) {
    const dx = this.x - c.x, dz = this.z - c.z, d = len(dx, dz)
    if (d > c.r + BALL || this.y - BALL > c.y + .02 || this.y < c.y - .6) return 0
    // The rim: a ball that comes too fast hits the far side of it and hops out.
    if (d > 1e-6) {
      const hard = this.bump(c.x + dx / d * c.r, Math.min(this.y, c.y), c.z + dz / d * c.r, .4)
      if (hard > .3) says?.('rim', hard)
    }
    if (d > c.r) return 0
    if (this.y < c.y - BALL * .9) {
      if (c === this.hole.cup) { this.end('in'); says?.('in', 1) } else { this.pipe = { p: c, s: 0, v: Math.max(.8, this.speed), in: this.speed }; says?.('pipe', 1) }
      return 2
    }
    return 1
  }
  // Against a track: its surface, from above and from below, and its lips.
  // Nothing holds the ball there but its own speed.
  ride(k, says) {
    if (!on(k, this.x, this.y, this.z, ON)) return false
    let { h, t } = ON
    const { nx, ny, nz, mx, my, mz } = ON
    if (h < -BALL) {
      // From the outside.
      const d = -BALL * 2 - h; this.x += nx * d; this.y += ny * d; this.z += nz * d
      const v = this.vx * nx + this.vy * ny + this.vz * nz
      if (v > 0) { this.vx -= nx * v * 1.4; this.vy -= ny * v * 1.4; this.vz -= nz * v * 1.4; if (v > .3) says?.('wall', v) }
      return false
    }
    // The lips.
    const free = k.w - BALL, over = Math.abs(t) - free
    if (over > 0) {
      const q = Math.sign(t), v = (this.vx * mx + this.vy * my + this.vz * mz) * q
      this.x -= mx * q * over; this.y -= my * q * over; this.z -= mz * q * over
      if (v > 0) { const j = v * (v > .15 ? 1.45 : 1) * q; this.vx -= mx * j; this.vy -= my * j; this.vz -= mz * j; if (v > .25) says?.('wall', v) }
    }
    if (h > .0015) return false
    const v = this.vx * nx + this.vy * ny + this.vz * nz
    if (h < 0) { this.x -= nx * h; this.y -= ny * h; this.z -= nz * h }
    if (v < 0) {
      const hard = v < -.9 && this.rides !== k, j = -v * (hard ? 1.3 : 1)
      this.vx += nx * j; this.vy += ny * j; this.vz += nz * j
      // Along a curve it is only turned, which takes no speed away.
      if (this.rides === k) { const s = this.speed, u = Math.min(0, v + (this.hole.g || G) * STEP * ny); if (s > .05) { const f = Math.sqrt(1 + u * u / (s * s)); this.vx *= f; this.vy *= f; this.vz *= f } }
      else if (hard) says?.('land', -v)
    }
    return true
  }
  // Down a pipe: it falls, rubs against it, and comes out as fast as it then is.
  travel(says) {
    const { p } = this.pipe, l = p.path
    p.at ||= l.reduce((a, q, i) => (a.push(i ? a[i - 1] + len(q[0] - l[i - 1][0], q[1] - l[i - 1][1], q[2] - l[i - 1][2]) : 0), a), [])
    let i = 1
    while (i < l.length - 1 && p.at[i] < this.pipe.s) i++
    const d = p.at[i] - p.at[i - 1], a = l[i - 1], b = l[i], o = this.pipe
    // Some take it along at their own speed: a lift, a cannon, a gate to elsewhere.
    o.v = p.how ? p.rush : Math.max(.8, o.v + (-G * (b[1] - a[1]) / d - .6 * o.v * o.v) * STEP)
    o.s += o.v * STEP
    const k = clamp((o.s - p.at[i - 1]) / d, 0, 1)
    this.x = a[0] + (b[0] - a[0]) * k; this.y = a[1] + (b[1] - a[1]) * k; this.z = a[2] + (b[2] - a[2]) * k
    if (o.s < p.at.at(-1)) return
    this.pipe = null
    // A cannon shoots a little further the harder one hit the ball.
    const v = p.how === 'cannon' ? p.v * clamp(.88 + o.in * .08, .92, 1.12) : p.how ? p.v : o.v
    this.vx = Math.cos(p.out) * v; this.vy = p.up || 0; this.vz = Math.sin(p.out) * v
    this.time = Math.min(this.time, 20)
    says?.(p.how === 'cannon' ? 'boom' : 'pop', 1, p)
  }
}

// Two balls against each other, where at least one rolls. Gives how hard they met.
// Two that lie in the same place let each other go first (pass).
const TWO = BALL * 2
export function meet(a, b) {
  if (a.pipe || b.pipe || Math.abs(a.y - b.y) >= TWO) return 0
  let nx = b.x - a.x, ny = b.y - a.y, nz = b.z - a.z
  const d = len(nx, ny, nz)
  if (d >= TWO) { a.pass?.delete(b); b.pass?.delete(a); return 0 }
  if (d < 1e-6 || a.pass?.has(b) || b.pass?.has(a)) return 0
  nx /= d; ny /= d; nz /= d
  // What lies still stays where it is until it is hit.
  const over = TWO - d, u = a.state !== 'rolls' ? 0 : b.state !== 'rolls' ? 1 : .5
  a.x -= nx * over * u; a.y -= ny * over * u; a.z -= nz * over * u
  b.x += nx * over * (1 - u); b.y += ny * over * (1 - u); b.z += nz * over * (1 - u)
  const v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny + (a.vz - b.vz) * nz
  if (v <= 0) return 0
  // Both weigh the same, and hardly any of the push is lost.
  const j = v * (v > .1 ? .96 : .5)
  a.vx -= nx * j; a.vy -= ny * j; a.vz -= nz * j; b.vx += nx * j; b.vy += ny * j; b.vz += nz * j
  for (const o of [a, b]) { o.rest = 0; if (o.state !== 'rolls') { o.state = 'rolls'; o.time = o.air = o.kicks = 0 } }
  return v
}
// Before a ball goes off: the ones that lie in the same place do not count yet.
export function loose(a, all) { a.pass = new Set(all.filter(b => b !== a && len(b.x - a.x, b.y - a.y, b.z - a.z) < TWO)) }

// A whole stroke at once, from a time on.
export function roll(ball, a, v, t, says) {
  ball.strike(a, v)
  while (ball.state === 'rolls') { ball.step(t, says); t += ball.dt }
  return ball
}
