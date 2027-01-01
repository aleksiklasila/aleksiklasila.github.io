// A bot against a crowd: it keeps its distance, goes back while it shoots, and
// never stands in a corner if it can help it. Built on the hands and feet of
// the usual one.
import { wave } from './giants.js'
import { Brain } from './bot.js'
import { LADDER } from './nav.js'
import { ZEDS, headOf } from './zeds.js'
import { eye, tall } from './physics.js'
import { clamp, turn, yawTo, RAD, STEP } from './shared.js'

export class Buddy extends Brain {
  reset() { super.reset(); this.near = []; this.goal = null; this.goalFor = 0; this.flee = 0 }

  // The one that matters most: near, and in view. It hears them all around.
  notice(g) {
    const { p } = this, y = p.y + eye(p)
    let best = null, top = Infinity
    this.near = []
    for (const q of g.soldiers) {
      if (!q.alive || !q.zed) continue
      const d = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z)
      if (d < 14) this.near.push(q)
      if (d > this.s.sight) continue
      let v = d * (q === this.foe ? .7 : 1) * (q.zed === 'hulk' || q.zed === 'boss' ? 1.35 : 1) - (q.zed === 'spitter' || q.zed === 'gasser' ? 3 : 0)
      if (v < top && (g.world.sees(p.x, y, p.z, q.x, q.y + tall(q) * .75 * q.size, q.z))) { top = v; best = q }
    }
    if (best !== this.foe) { this.foe = best; this.seen = 0; const e = this.s.error * RAD; this.ex = (g.dice() - .5) * e * 2; this.ey = (g.dice() - .5) * e }
  }

  // Where to be: free of them, with ways out, and not far from the others.
  choose(g) {
    const { p, nav } = this, post = g.post(p), must = g.unsafe(p), here = nav.closest(p.x, p.y, p.z, 2.5, true)
    if (here < 0) return post
    const close = this.near.filter(q => Math.hypot(q.x - p.x, q.z - p.z) < 6.5 && Math.abs(q.y - p.y) < 2.5), many = this.near.filter(q => Math.abs(q.y - p.y) < 2.5).length
    if (must || !close.length && many < 5) return post
    let best = null, top = -Infinity
    // Where it was going already counts more, or it would dance on the spot.
    const old = this.goal && Math.hypot(this.goal.x - p.x, this.goal.z - p.z) > 1.2 ? this.goal : null
    for (let i = old ? -1 : 0; i < 30; i++) {
      const a = g.dice() * 6.283, r = 3 + g.dice() * (many > 4 ? 15 : 10), v = i < 0 ? nav.closest(old.x, old.y, old.z, 1.6, true) : nav.closest(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r, 1.6, true)
      if (v < 0) continue
      const x = nav.x[v], y = nav.y[v], z = nav.z[v]
      if (g.stage.peril({ x, y, z }) || g.stage.burns({ x, y, z }, .4, 1.6) || g.stage.leaves({ x, y, z })) continue
      let s = (i < 0 ? 2.5 : 0) - Math.hypot(post.x - x, post.z - z) * .12, m = 14
      for (const q of this.near) {
        m = Math.min(m, Math.hypot(q.x - x, q.z - z))
        // How near the way there leads past it.
        const l = Math.hypot(x - p.x, z - p.z) || 1, t = clamp(((q.x - p.x) * (x - p.x) + (q.z - p.z) * (z - p.z)) / l / l, 0, 1), d = Math.hypot(p.x + (x - p.x) * t - q.x, p.z + (z - p.z) * t - q.z)
        if (d < 2.2) s -= (2.2 - d) * 6
      }
      // Dead ends are bad.
      let open = 0; for (const [dx, dz] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) if (nav.closest(x + dx, y, z + dz, .9, true) >= 0) open++
      // Where it runs already it goes on: round them, not back into them.
      if (many > 4) { const l = Math.hypot(x - p.x, z - p.z) || 1; s += ((x - p.x) * p.vx + (z - p.z) * p.vz) / l * .5 + Math.min(m, 14) * .4 }
      s += Math.min(m, 11) + open * 1.1 + (nav.walks(p.x, p.y, p.z, x, z) !== null ? 1.5 : 0)
      if (s > top) { top = s; best = { x, y, z } }
    }
    this.goal = best
    return best || post
  }

  // Off a floor that is about to burn, and not onto one.
  heat(g, want) {
    const { p, nav } = this, h = g.stage.burns(p, .25), go = a => { const d = turn(p.yaw, a); want.x = -Math.sin(d); want.z = Math.cos(d) }
    if (h) {
      const out = [[h.x1 - .7, p.z], [h.x2 + .7, p.z], [p.x, h.z1 - .7], [p.x, h.z2 + .7]].filter(([x, z]) => nav.closest(x, p.y, z, .7, true) >= 0 && !g.stage.burns({ x, y: p.y, z })).sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z))[0]
      if (out) { go(yawTo(out[0] - p.x, out[1] - p.z)); this.stuck = 0 }
      return
    }
    if (!want.x && !want.z) return
    const a = p.yaw + Math.atan2(-want.x, want.z)
    if (g.stage.burns({ x: p.x - Math.sin(a) * .8, y: p.y, z: p.z - Math.cos(a) * .8 }, .25)) { want.x = want.z = 0; this.stuck = 0 }
  }

  think(g) {
    const { p, s, nav } = this, w = g.gun(p), gun = p.guns[p.held], want = { x: 0, z: 0, yaw: p.yaw, pitch: p.pitch }
    this.tick++
    if (this.tick % 5 === 0) this.notice(g)
    const foe = this.foe?.alive ? this.foe : null, tight = (this.near || []).filter(q => q.alive && Math.hypot(q.x - p.x, q.z - p.z) < 3 && Math.abs(q.y - p.y) < 2)
    this.goYaw = p.yaw; this.goPitch = 0
    // Feet first.
    // Not on a ladder: a new way would begin at its foot.
    const climbs = p.climbs && this.way?.[this.k]?.kind === LADDER && this.stuck < 1.5
    if ((this.goalFor -= STEP) <= 0 && !climbs || !this.way) {
      this.goalFor = this.near?.length ? .45 : .9
      const to = this.choose(g), near = nav.closest(p.x, p.y, p.z, 3), a = near < 0 ? nav.closest(p.x, p.rung ? p.rung.y1 : p.y, p.z, 6) : near, b = nav.closest(to.x, to.y, to.z, 3, true), l = this.near || []
      this.way = a === b ? [] : nav.path(a, b, v => { let c = 0; for (const q of l) { const d = Math.abs(nav.x[v] - q.x) + Math.abs(nav.z[v] - q.z); if (d < 3) c += (3 - d) * 2.5 } return c + (g.map.traps && g.stage.burns({ x: nav.x[v], y: nav.y[v], z: nav.z[v] }, .3, 1.6) ? 8 : 0) })
      // On top of something that no way leads down from: off it, to the nearest ground.
      if (!this.way && a >= 0 && !nav.main[a]) { const v = nav.closest(p.x, p.y - .6, p.z, 6, true); if (v >= 0) this.way = [{ x: nav.x[v], y: nav.y[v], z: nav.z[v], kind: 0 }] }
      this.k = 0; this.camp = 0
    }
    this.flee = tight.length > 1 || tight.length && p.hp < 35 && !g.gun(p).melee ? .5 : Math.max(0, this.flee - STEP)
    const runs = this.flee > 0 && this.way?.length > this.k
    if (this.way) { if (this.follow(g, want, !foe || runs)) want.sprint = !foe || runs || g.unsafe(p) }
    // Which gun: the other one while a crowd is near and this one is empty.
    const first = p.guns[0], second = p.guns[1], full = q => q && (q.mag || q.spare)
    if (p.held === 0 && !first.mag && (tight.length || !first.spare) && second?.mag) want.swap = 1
    else if (p.held === 0 && !full(first)) want.swap = full(second) ? 1 : 2
    else if (p.held && full(first) && (!foe || !gun.mag || Math.hypot(foe.x - p.x, foe.z - p.z) > 9 || p.held === 2)) want.swap = 0
    else if (p.held === 1 && !full(second)) want.swap = 2
    let speed = s.speed * 1.3
    if (foe && !runs) {
      this.seen += STEP
      const calm = Math.exp(-STEP * s.settle * 1.6), dx = foe.x - p.x, dz = foe.z - p.z, d = Math.hypot(dx, dz), e = s.error * RAD * .3
      this.ex = this.ex * calm + (g.dice() - .5) * e * .35; this.ey = this.ey * calm + (g.dice() - .5) * e * .25
      const k = ZEDS[foe.zed], head = k.head * w.head > k.body * 1.25 && (k.body < .5 || s.head > .2 && d < 14), h = tall(foe) * foe.size, aim = headOf(foe), dy = foe.y + (head && aim ? aim : foe.climbs ? h * .5 : head ? h - .17 * foe.size : h * .56) - (p.y + eye(p))
      this.goYaw = yawTo(dx, dz) + this.ex; this.goPitch = Math.atan2(dy, d) + this.ey - p.ky * .9
      const off = Math.hypot(turn(p.yaw + p.kx, yawTo(dx, dz)), p.pitch + p.ky - Math.atan2(dy, d)), size = Math.atan2((head ? .2 : .32) * foe.size, d)
      want.aim = !w.melee && d > 7 && w.pellets === 1
      want.sprint = false
      const range = w.melee ? w.reach - .1 : w.limit ? w.limit - .5 : w.pellets > 1 ? 11 : 60
      if (this.seen > s.react * .6 && d < range && off < size * 1.3 + (w.pellets > 1 ? .05 : .01)) { if (w.auto) want.fire = true; else if ((this.rest -= STEP) <= 0) { want.fire = true; this.rest = .09 } }
      if (w.melee && d > 1.5) { const t = turn(p.yaw, yawTo(dx, dz)); want.x = -Math.sin(t); want.z = Math.cos(t) }
      if (gun && !gun.mag && gun.spare) want.load = true
      const crowd = (this.near || []).filter(q => q.alive && Math.hypot(q.x - foe.x, q.z - foe.z) < 4).length
      if (p.nades > 0 && d > 7 && d < 16 && crowd > (g.round > 9 ? 4 : 5) && g.dice() < STEP * 2) { want.throws = true; this.goPitch = d * .008 }
    } else if (!foe && gun && !w.melee && gun.mag < w.mag * .6 && gun.spare) want.load = true
    this.edge(want)
    if (g.map.traps) { this.heat(g, want); if (p.ground && g.stage.wire(p)) want.jump = true }
    // Over the wave, if it is quick enough to see it.
    if (p.ground && wave(g, p) && (this.leaps ??= g.dice() < .35 + s.head * .8)) want.jump = true; else if (!g.waves?.length) this.leaps = undefined
    const t = turn(p.yaw, this.goYaw), go = clamp(t * 11, -speed, speed) * STEP
    want.yaw = p.yaw + go
    want.pitch = p.pitch + clamp((this.goPitch - p.pitch) * 11, -speed, speed) * STEP
    return want
  }
}
