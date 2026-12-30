// How a ball rolls, flies, bounces and drops. Everything moves on its own clock
// in small steps, so a stroke ends the same way whatever the screen does, and a
// player who is a computer can try strokes out before.
import { BALL, len, STEP, FAST, clamp } from './shared.js'
import { parts, reach, period } from './field.js'

const G = 9.81
// How much each ground slows a ball down, in units per second, each second.
export const DRAG = { turf: 1.05, sand: 6.5, rough: 3, ice: .16, boost: .4 }
const PART = []

export class Ball {
  constructor(hole, x, y, z) { this.hole = hole; this.f = {}; this.put(x, y, z) }
  put(x, y, z) { Object.assign(this, { x, y, z, vx: 0, vy: 0, vz: 0, on: true, rest: 0, time: 0, state: 'still', pipe: null, ground: 'turf', air: 0 }); return this }
  // a: which way, v: how fast
  strike(a, v) { this.vx = Math.cos(a) * v; this.vz = Math.sin(a) * v; this.vy = 0; this.rest = this.time = this.air = 0; this.state = 'rolls'; return this }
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
    const { hole, f } = this, dt = STEP
    this.time += dt
    if (this.pipe) return this.travel(says)
    this.vy -= G * dt
    const all = len(this.vx, this.vy, this.vz)
    if (all > 11) { this.vx *= 11 / all; this.vy *= 11 / all; this.vz *= 11 / all }
    this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt

    hole.near(this.x, this.y, this.z, BALL, (x, y, z, w) => {
      const hard = this.bump(x, y, z, w.e ?? .74, 0, 0, 0, w.kick || 0)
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

    const feet = this.y - BALL
    this.on = false
    if (!gap && hole.floor(this.x, this.z, feet, f)) {
      if (feet <= f.y + .004) {
        const k = 1 / Math.sqrt(1 + f.gx * f.gx + f.gz * f.gz), nx = -f.gx * k, ny = k, nz = -f.gz * k, v = this.vx * nx + this.vy * ny + this.vz * nz
        if (feet < f.y) this.y = f.y + BALL
        if (v < 0) {
          const j = -v * (v < -.9 ? 1.32 : 1)
          this.vx += nx * j; this.vy += ny * j; this.vz += nz * j
          if (v < -.7) says?.('land', -v)
        }
        this.on = v < .25
      }
    }
    if (this.on) {
      this.air = 0
      const z = hole.zone(f.p, f.s, f.t), g = this.ground = z?.type || 'turf'
      if (g === 'boost') {
        const a = f.p.way(f.s) + (z.a || 0), v = this.vx * Math.cos(a) + this.vz * Math.sin(a)
        if (v < 6) { this.vx += Math.cos(a) * 16 * dt; this.vz += Math.sin(a) * 16 * dt }
        if (!this.pushed) says?.('boost', 1)
      }
      this.pushed = g === 'boost'
      const v = this.speed, less = DRAG[g] * dt
      if (v <= less) { this.vx = this.vy = this.vz = 0; this.rest += dt } else { const k = 1 - less / v; this.vx *= k; this.vy *= k; this.vz *= k; this.rest = v < .045 ? this.rest + dt : 0 }
      // It lies still, unless something comes by that would sweep it away.
      if (this.rest > .12) {
        let wait = 0
        for (const m of hole.movers) if (len(this.x - m.x, this.z - m.z) < reach(m) + BALL && this.y < m.y + 1) wait = Math.max(wait, period(m) * (m.kind === 'slide' || m.kind === 'swing' ? 1 : 1.05))
        if (this.rest > wait + .12) this.end('still')
      }
    } else { this.rest = 0; this.air += dt }
    if (this.y - BALL < hole.low) { says?.('out', this.speed, this.over()); this.end('out') }
    // Nothing rolls for ever.
    if (this.time > 28 && this.on) this.end('still')
    if (this.time > 40) this.end('out')
  }
  end(s) { this.state = s; this.vx = this.vy = this.vz = 0 }
  // Whether there is water where it went out.
  over() { return this.hole.pools.some(p => { const dx = this.x - p.x, dz = this.z - p.z, c = Math.cos(p.a), n = Math.sin(p.a); return Math.abs(dx * c + dz * n) < p.l / 2 + .1 && Math.abs(-dx * n + dz * c) < p.w / 2 + .1 }) }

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
      if (c === this.hole.cup) { this.end('in'); says?.('in', 1) } else { this.pipe = { p: c, u: 0 }; says?.('pipe', 1) }
      return 2
    }
    return 1
  }
  travel(says) {
    const { p } = this.pipe, l = p.path, n = l.length - 1
    this.pipe.u += STEP * 5 / p.long
    const u = Math.min(1, this.pipe.u) * n, i = Math.min(n - 1, u | 0), k = u - i
    for (const [j, a] of ['x', 'y', 'z'].entries()) this[a] = l[i][j] + (l[i + 1][j] - l[i][j]) * k
    if (this.pipe.u < 1) return
    this.pipe = null
    this.vx = Math.cos(p.out) * p.v; this.vy = 0; this.vz = Math.sin(p.out) * p.v
    says?.('pop', 1)
  }
}

// A whole stroke at once, from a time on.
export function roll(ball, a, v, t, says) {
  ball.strike(a, v)
  while (ball.state === 'rolls') { ball.step(t, says); t += STEP }
  return ball
}
