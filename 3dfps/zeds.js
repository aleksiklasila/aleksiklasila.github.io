// The dead: what they are, and how they get to someone. They do not aim, plan
// or hide. All of them follow one field of ways that leads to the nearest of
// the living, see Nav.flow(). Any mode can add them: see summon().
import { walk } from './physics.js'
import { clamp, turn, yawTo, STEP } from './shared.js'
import { VAULT, LEAP, LIFT } from './nav.js'
import { HABITS, HANG, cover, falls } from './wild.js'
import { GREAT } from './giants.js'

// hp: at first, up: more with every round. pace: how fast. body and head: how
// much of a hit counts there. claw: what a blow takes.
// does: what else it can do.
export const ZEDS = {
  walker: { name: 'Walker', hp: 58, up: 1.6, pace: [.34, .7], claw: 13, body: 1, head: 1, size: 1 },
  gasser: { name: 'Gas trooper', hp: 105, up: 2.5, pace: [.5, .65], claw: 12, body: 1, head: 1, size: 1.02, does: ['spit'], every: 4.5 },
  hulk: { name: 'Hulk', hp: 320, up: 14, pace: [.5, .6], claw: 34, body: .32, head: 1.15, size: 1.24, slow: 1.35, does: ['charge'], every: 7 },
  // Animals, see beasts.js. high: up to where one can hit them. balls: where, as
  // [x, y, z, how large, is it the head], the head at -z.
  rats: { name: 'Rat swarm', hp: 40, up: 1, pace: [.86, 1], claw: 8, body: 1, head: 1, size: 1, high: .42, balls: [[0, .16, 0, .34], [0, .15, .42, .27], [0, .15, -.36, .24]] },
  hound: { name: 'Hound', hp: 46, up: 1, pace: [1, 1.12], claw: 10, body: 1, head: 1, size: 1.08, does: ['pounce'], every: 5, high: 1, balls: [[0, .64, .26, .19], [0, .66, -.14, .22], [0, .86, -.55, .15, 1], [0, .3, 0, .22]] },
  crawler: { name: 'Crawler', hp: 20, up: .5, pace: [.74, .9], claw: 6, body: 1, head: 1, size: .62, slow: 1.2, high: .8, balls: [[0, .42, -.12, .27, 1], [0, .5, .36, .28]] },
  spider: { name: 'Cave spider', hp: 86, up: 1.5, pace: [.84, .96], claw: 14, body: 1, head: 1, size: 1.12, does: ['pounce'], every: 4, high: .85, balls: [[0, .42, -.12, .25, 1], [0, .5, .4, .29]] },
  brood: { name: 'Brood spider', hp: 180, up: 4, pace: [.46, .56], claw: 15, body: 1, head: .8, size: 1.3, litter: 'crawler', high: 1, balls: [[0, .42, -.14, .24, 1], [0, .58, .5, .42]] },
  raptor: { name: 'Raptor', hp: 88, up: 1.6, pace: [1, 1.12], claw: 16, body: 1, head: 1, size: 1.02, does: ['pounce'], every: 4.5, high: 1.6, balls: [[0, .96, .12, .24], [0, 1, -.26, .23], [0, 1.42, -.74, .16, 1], [0, .5, .02, .2], [0, .98, .6, .13]] },
  spitter: { name: 'Spitter', hp: 105, up: 2.5, pace: [.55, .7], claw: 12, body: 1, head: 1, size: .98, does: ['spit'], every: 4.5, high: 1.6, balls: [[0, .96, .12, .24], [0, 1, -.26, .23], [0, 1.42, -.72, .17, 1], [0, .5, .02, .2], [0, .98, .6, .13]] },
  crab: { name: 'Shell crab', hp: 150, up: 3.5, pace: [.6, .72], claw: 20, body: .34, head: 1.3, size: 1.25, slow: 1.2, high: .75, balls: [[0, .44, .03, .33], [0, .62, -.24, .15, 1]] },
  // Those of a quarantine: people play them, see rounds.js.
  sick: { name: 'Infected', hp: 250, size: 1, body: 1, head: 1 },
  host: { name: 'The first infected', hp: 600, size: 1.08, body: 1, head: 1 },
  // The one at the end. Every map has its own, with its own name: see GIANTS.
  boss: { name: 'The Red One', hp: 2600, up: 60, pace: [.72, .8], claw: 40, body: .8, head: .9, size: 1.38, slow: 1.2, does: ['charge', 'call', 'spit'], every: 5, boss: true }
}
// What the one at the end is made of, and how large. Its place in this list is what
// guests are told, as its look.
const GIANTS = [['boss', 1.38], ['rex', 1.62, 1.72, [[0, .96, .12, .29], [0, 1, -.3, .28], [0, 1.44, -.82, .24, 1], [0, .5, .02, .24], [0, .98, .6, .16]]], ['queen', 1.75, 1, ZEDS.brood.balls], ['king', 1.8, .75, [[0, .44, .03, .35], [0, .63, -.24, .16, 1]]]]
export const giant = form => { const look = GIANTS.findIndex(g => g[0] === form); return { look, size: GIANTS[look][1] } }
export const formOf = (zed, look) => zed === 'boss' ? GIANTS[look]?.[0] || 'boss' : zed
export const ballsOf = p => p.zed === 'boss' ? GIANTS[p.look]?.[3] : ZEDS[p.zed]?.balls
// How high the head is above the feet of it, as it stands or hangs now.
export const headOf = p => { const b = ballsOf(p)?.find(b => b[4]); return b && (p.climbs ? HANG - b[1] : b[1]) * p.size }
// The one at the end does what fits what it is made of.
const DOES = { boss: ['charge', 'call', 'spit', 'quake'], rex: ['charge', 'call', 'sweep', 'quake'], queen: ['pounce', 'call', 'web', 'web', 'spit'], king: ['charge', 'spit', 'quake', 'sweep'] }
export const highOf = p => (p.zed === 'boss' ? GIANTS[p.look]?.[2] : ZEDS[p.zed]?.high) || 0
const REACH = 1.45, HIT = .38, AGAIN = 1

// Puts one into the match. where: { at }, more: what differs from its kind.
export function summon(g, kind, [x, y, z], { round = 1, hard = 1, many = 1, ...more } = {}) {
  const k = ZEDS[kind], p = g.add({ name: k.name, bot: true, zed: kind, size: k.size, look: g.dice() * 8 | 0, team: 2, ...more })
  g.place(p, x, y, z, g.dice() * 6.28)
  Object.assign(p, { life: 1, safe: 0, hp: Math.round((k.hp + k.up * round) * hard * (k.boss ? .55 + .45 * many : 1)), pace: (k.pace[0] + g.dice() * (k.pace[1] - k.pace[0])) * (kind === 'walker' ? (1 + round * .012) * (g.pace?.swift || 1) : 1), claws: k.claw * (.75 + .25 * hard) })
  p.most = p.hp
  p.high = highOf(p)
  p.brain = new Dead(p, g.map.nav)
  g.say({ e: 'spawn', p: p.id, x, y, z, yaw: p.yaw, life: 1, rank: 0 })
  return p
}

let turnOf = 0
export class Dead {
  constructor(p, nav) {
    this.p = p; this.nav = nav; this.k = ZEDS[p.zed]
    this.form = formOf(p.zed, p.look); this.habit = HABITS[this.form]; this.does = DOES[this.form] || this.k.does
    this.tick = turnOf++ * 7
    this.at = -1; this.to = null
    this.wind = 0; this.rest = 0; this.still = 0; this.lost = 0
    this.bx = p.x; this.bz = p.z; this.by = p.y
    this.sx = this.sz = 0; this.best = 1e9; this.stale = 0
    this.cool = 2 + Math.random() * 3; this.rush = 0; this.roar = 0
  }
  reset() { }
  hears(by, far) { if (this.sleeps && Math.hypot(by.x - this.p.x, by.z - this.p.z) < Math.min(far * .25, 13)) this.sleeps = 0 }
  // Lies there until somebody comes near, or is loud, or it has been long enough.
  rests(g) { const { p } = this; p.vx = p.vz = 0; if (this.wakes) { if ((this.wakes -= STEP) <= 0) this.sleeps = this.wakes = 0; return } p.low = 1; if ((this.sleeps -= STEP) <= 0 || this.tick % 7 === 0 && g.soldiers.some(q => q.alive && !q.zed && Math.hypot(q.x - p.x, (q.y - p.y) * 2, q.z - p.z) < 6.5)) { this.sleeps = 1; this.wakes = .8; p.low = 0; g.say({ e: 'roar', p: p.id }) } }
  struck(by, head) {
    if (this.sleeps) { this.sleeps = 0; this.p.low = 0 }
    this.hurt = .16
    if (this.habit === HABITS.rats && !(this.dart > 0)) { this.dart = .32; this.side = Math.random() < .5 ? 1 : -1 }
    if (this.habit === HABITS.crab && head && !(this.shut > -1.2)) this.shut = 1.1
  }
  falls() { falls(this) }

  // One step of it. Not Game.act(): it has no hands for a gun.
  step(g) {
    const { p, k } = this
    this.tick++
    if (this.sleeps > 0) { this.rests(g); return }
    if (this.vault) { this.climb(); return }
    if (this.tick % 9 === 0) this.look(g)
    if (this.stun > 0) { this.stun -= STEP; p.guard = false; walk(g.world, p, { x: 0, z: 0, low: true }, STEP, 0); if (this.stun <= 0) p.open = false; return }
    const q = this.prey, want = { x: 0, z: 0 }
    this.rest = Math.max(0, this.rest - STEP)
    this.hurt = Math.max(0, (this.hurt || 0) - STEP)
    let pace = p.pace
    const d = q ? Math.hypot(q.x - p.x, q.z - p.z) : 99, level = q && Math.abs(q.y - p.y) < 1.5
    if (this.wind > 0 && !q) this.wind = 0
    const way = q?.alive && this.habit && !(this.wind > 0) && this.habit(this, g, q, d, level)
    if (way === true) { this.still = this.lost = 0; this.bx = p.x; this.by = p.y; this.bz = p.z; return }
    if (way) { Object.assign(want, way); pace *= way.pace; if (d < 14) this.still = this.lost = this.stale = 0 }
    else if (this.wind > 0) {
      // A blow takes a moment: whoever is quick is gone by then.
      this.wind -= STEP
      p.yaw += clamp(turn(p.yaw, yawTo(q.x - p.x, q.z - p.z)), -5 * STEP, 5 * STEP)
      if (this.wind <= 0) { this.rest = AGAIN * (k.slow || 1); if (q.alive && d < REACH + .45 * p.size && level) g.hurt(q, p.claws, p, 'claw', false) }
      pace *= .35; want.z = d > 1 ? 1 : 0
    } else if (q?.alive && level && d < REACH * (p.size > 1.2 ? 1.2 : 1) && g.world.sees(p.x, p.y + 1.2, p.z, q.x, q.y + 1.2, q.z)) {
      if (!this.rest) { this.wind = HIT * (k.slow || 1); g.say({ e: 'claw', p: p.id }) }
      p.yaw += clamp(turn(p.yaw, yawTo(q.x - p.x, q.z - p.z)), -5 * STEP, 5 * STEP)
      want.z = d > .95 ? .6 : 0
    } else { want.z = 1; if (this.steer(g, want) === false) want.z = 0 }
    if (this.does && q?.alive) pace *= this.tricks(g, q, d)
    if (this.hurt > 0 && !k.boss) pace *= .55
    // Not all in the same spot.
    if (this.tick % 6 === 0) this.crowd(g)
    walk(g.world, p, want, STEP, pace)
    this.apart(g)
    if (this.rush > 0 && !this.hops) this.rams(g, q, d, level)
    if (this.sx || this.sz) { const x = p.vx, z = p.vz; p.vx += this.sx * STEP * 14; p.vz += this.sz * STEP * 14; if (Math.hypot(p.vx, p.vz) > Math.max(2.2, Math.hypot(x, z) * 1.25)) { p.vx = x; p.vz = z } }
    if (this.tick % 30 === 0) {
      const went = Math.hypot(p.x - this.bx, p.z - this.bz) + Math.abs(p.y - this.by)
      this.bx = p.x; this.by = p.y; this.bz = p.z
      this.still = went < .35 && !this.wind && !this.rest ? this.still + .5 : 0
      if (this.still >= 1) { this.at = -1; this.to = null; this.jumps = this.still % 2 === 1 }
      this.lost = this.still || this.at < 0 && !this.straight || this.at >= 0 && this.nav.next[this.at] < 0 && d > 3 ? this.lost + .5 : 0
      // Going in circles, or jumping on the spot, gets it nowhere either.
      const far = this.at < 0 ? this.best : this.nav.far[this.at]
      // Who is led around is not lost, only who stays where they are.
      if (d < 5 && level || !(far > this.best - 1) || Math.hypot(p.x - (this.ax ?? 1e9), p.z - this.az) > 6) { this.best = far; this.stale = 0; this.ax = p.x; this.az = p.z }
      else if ((this.stale += .5) > 9) { this.lost = 9; this.stale = 0; this.best = 1e9 }
    }
  }

  // In a charge: into someone, or into a wall, which it does not take well.
  rams(g, q, d, level) {
    const { p } = this
    if (q && level && d < 1.1 + p.size * .4) { this.rush = 0; this.rest = 1; g.say({ e: 'claw', p: p.id }); g.hurt(q, p.claws, p, 'claw', false) }
    else if (this.rush < 1.1 && Math.hypot(p.vx, p.vz) < 1.3) { this.rush = 0; this.stun = 1.7; p.open = true; g.say({ e: 'slam', p: p.id }) }
  }

  look(g) {
    const { p } = this
    let near = 1e9
    this.prey = null
    for (const q of g.soldiers) if (q.alive && !q.zed) { const d = Math.hypot(q.x - p.x, (q.y - p.y) * 2, q.z - p.z); if (d < near) { near = d; this.prey = q } }
    // Straight on when there is nothing between.
    const q = this.prey
    this.straight = q && near < 7 && Math.abs(q.y - p.y) < .6 && this.nav.walks(p.x, p.y, p.z, q.x, q.z) !== null
  }

  // Which way to turn. False when there is none.
  steer(g, want) {
    const { p, nav } = this, q = this.prey
    let x, z
    if (this.straight && q) { x = q.x; z = q.z; this.to = null; this.at = -1 }
    else {
      if (this.at < 0) this.at = nav.closest(p.x, p.y, p.z, 1.9)
      if (this.at < 0) return false
      let t = this.to
      if (t && t.kind !== LIFT && Math.hypot(nav.x[t.v] - p.x, nav.z[t.v] - p.z) < .45 && Math.abs(nav.y[t.v] - p.y) < .9) { this.at = t.v; t = null }
      if (!t || this.tick % 12 === 0) {
        const n = nav.next[this.at]
        if (n < 0) return false
        t = { v: nav.to[n], kind: nav.kind[n], via: nav.via[n] }
        // Some steps further on at once, not from square to square.
        if (!t.kind && p.ground) for (let i = 0, v = t.v; i < 4; i++) { const m = nav.next[v]; if (m < 0 || nav.kind[m]) break; v = nav.to[m]; const e = nav.walks(p.x, p.y, p.z, nav.x[v], nav.z[v]); if (e === null || Math.abs(e - nav.y[v]) > .3) break; t.v = v }
      }
      this.to = t
      if (t.kind === VAULT && Math.hypot(t.via.a[0] - p.x, t.via.a[2] - p.z) < .7) { this.leap(t.via, t.v); return }
      ;[x, z] = t.kind === VAULT ? [t.via.a[0], t.via.a[2]] : t.kind === LIFT ? [t.via.a[0], t.via.a[2]] : [nav.x[t.v], nav.z[t.v]]
      if (t.kind === LIFT && Math.hypot(x - p.x, z - p.z) < .5) { this.waits = (this.waits || 0) + STEP; if (this.waits > 1.5) { this.waits = 0; p.x = t.via.b[0]; p.y = t.via.b[1]; p.z = t.via.b[2]; this.at = t.v; this.to = null } return false }
      if (p.ground && (t.kind === LEAP || this.jumps)) { want.jump = true; this.jumps = false }
    }
    const a = turn(p.yaw, yawTo(x - p.x, z - p.z)), quick = this.rush > 0 && !this.hops ? 1.3 : 7
    p.yaw += clamp(a, -quick * STEP, quick * STEP)
    if (Math.abs(a) > 1.2) want.z = .3
  }

  // Through a window or up a wall. It cannot be stopped, but shot at.
  leap(v, to) { const { p } = this; this.vault = { from: [p.x, p.y, p.z], over: v.over, b: v.b, t: 0, time: v.time || .9, to, how: v.how } }
  climb() {
    const { p, vault: v } = this
    v.t = Math.min(1, v.t + STEP / v.time)
    // Whoever falls gets faster.
    const l = [v.from, ...v.over, v.b], u = (v.how === 'drop' ? v.t ** 1.7 : v.t) * (l.length - 1), i = Math.min(l.length - 2, u | 0), k = u - i, a = l[i], b = l[i + 1]
    if (Math.hypot(v.b[0] - v.from[0], v.b[2] - v.from[2]) > .1) p.yaw = yawTo(v.b[0] - v.from[0], v.b[2] - v.from[2])
    p.vx = p.vy = p.vz = 0; p.ground = true
    ;[p.x, p.y, p.z] = a.map((s, j) => s + (b[j] - s) * k)
    if (v.t >= 1) { this.vault = null; this.at = v.to; this.to = null }
  }

  crowd(g) {
    const { p } = this
    this.sx = this.sz = 0
    for (const q of g.soldiers) {
      if (!q.zed || q === p || !q.alive || Math.abs(q.y - p.y) > 1) continue
      const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), far = .42 * (p.size + q.size)
      if (d < far && d > .01) { const s = (1 - d / far) / d * Math.min(1.6, q.size / p.size); this.sx += dx * s; this.sz += dz * s }
    }
  }

  // At arm's length from who lives: closer, one would look at it from within.
  apart(g) {
    const { p } = this, far = Math.min(.95, .68 + .12 * p.size)
    for (const q of g.soldiers) {
      if (q.zed || !q.alive || Math.abs(q.y - p.y) > 1.6) continue
      const d = Math.hypot(p.x - q.x, p.z - q.z); if (d >= far) continue
      // Away from it, or to one side where there is a wall.
      const a = d > .02 ? Math.atan2(p.z - q.z, p.x - q.x) : p.id * 2.4, s = Math.min(far - d, STEP * 4.5)
      for (const t of [0, .9, -.9, 1.6, -1.6]) { const x = p.x + Math.cos(a + t) * s, z = p.z + Math.sin(a + t) * s; if (g.world.free(x, p.y + .02, z)) { p.x = x; p.z = z; break } }
    }
  }

  // Gives how much faster it is for it.
  tricks(g, q, d) {
    const { p, k } = this, sees = () => g.world.sees(p.x, p.y + 1.6 * p.size, p.z, q.x, q.y + 1.2, q.z)
    if (this.roar > 0) { this.roar -= STEP; if (this.roar <= 0 && GREAT[this.next]) { this.rest = .6; GREAT[this.next].lands(g, p, q); this.next = null } else if (this.roar <= 0) { this.rush = this.hops ? .55 : 1.3; if (this.hops && p.ground) { p.vy = 4.4; p.ground = false } } return .1 }
    if (this.rush > 0) { this.rush -= STEP; return this.hops ? 2.1 : 2.7 }
    if ((this.cool -= STEP) > 0) return 1
    const l = this.does.filter(t => GREAT[t] ? GREAT[t].when(d, sees) && p.ground && !p.climbs && Math.abs(q.y - p.y) < 3 : t === 'pounce' ? d > 2.6 && d < 7 && this.straight && p.ground : t === 'charge' ? d > 4 && d < 15 && (this.straight || d > 7 && Math.abs(q.y - p.y) < .6 && this.nav.walks(p.x, p.y, p.z, q.x, q.z) !== null) : t === 'spit' ? d > 5 && d < 24 && sees() : g.called !== undefined && g.calls())
    if (!l.length) { this.cool = .5; return 1 }
    this.cool = k.every * (.8 + g.dice() * .5)
    const t = l[g.dice() * l.length | 0]
    this.hops = t === 'pounce'; this.next = t
    if (GREAT[t]) { this.roar = GREAT[t].time; g.say({ e: 'roar', p: p.id, act: t }); return .1 }
    if (t === 'pounce') { this.roar = .34; g.say({ e: 'roar', p: p.id }) }
    else if (t === 'charge') { this.roar = .75; g.say({ e: 'roar', p: p.id }) }
    else if (t === 'call') { g.called = 4; g.say({ e: 'roar', p: p.id }) }
    else {
      const y = p.y + 1.55 * p.size, v = 13, s = d / v, n = g.toss(p, [p.x, y, p.z], [(q.x - p.x) / s, (q.y + .4 - y) / s + 7.5 * s, (q.z - p.z) / s], 1)
      n.left = s + .12; n.dmg = 34; n.radius = 2.9
      if (!k.boss) cover(this, g, q)
      g.say({ e: 'spit', p: p.id })
    }
    return 1
  }
}
