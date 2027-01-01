// A bot sees, hears and moves with the same rules as a person: it needs a clear
// view, some time to react, and its hands are not steady.
import { clamp, turn, yawTo, near, TAU, RAD, STEP } from './shared.js'
import { eye, tall } from './physics.js'
import { WEAPONS, PRIMARY, SIDE, NADE } from './weapons.js'
import { LEAP, FALL, LADDER, LIFT } from './nav.js'

// react and forget in seconds, error in degrees, speed of turning in radians a
// second, burst: how long it shoots, side: how much it dodges, head: how often
// it goes for it.
const SKILL = [
  { react: .75, error: 5.2, settle: .5, speed: 3.2, burst: [.15, .45], rest: [.5, 1.1], side: .25, head: 0, sight: 38, nade: .05 },
  { react: .45, error: 3.3, settle: .8, speed: 5, burst: [.25, .7], rest: [.25, .7], side: .55, head: .12, sight: 60, nade: .14 },
  { react: .28, error: 2, settle: 1.3, speed: 7.5, burst: [.3, 1], rest: [.12, .4], side: .85, head: .3, sight: 80, nade: .22 },
  { react: .17, error: 1.15, settle: 2.2, speed: 11, burst: [.4, 1.4], rest: [.08, .22], side: 1, head: .5, sight: 110, nade: .3 }
]
export const NAMES = ['Kelpo', 'Rusty', 'Bolt', 'Gasket', 'Viper', 'Diesel', 'Hammer', 'Tide', 'Wrench', 'Rook', 'Sparks', 'Crane', 'Barrel', 'Drift', 'Anchor', 'Flint', 'Piston', 'Gull', 'Torque', 'Valve', 'Brine', 'Dagger']
const between = (g, [a, b]) => a + g.dice() * (b - a)

// How many of a hundred bots take it.
const LIKES = { mako: 20, ridge: 12, kestrel: 10, talon: 8, trident: 7, wasp: 11, hornet: 7, tug: 7, breaker: 5, squall: 3, longline: 6, harpoon: 3, marlin: 5, drum: 1.5, barge: 1.5, barb: 2, salamander: 1.2 }
export function botKit(dice) {
  let r = dice() * 100, key = 'mako'
  for (const k in LIKES) if ((r -= LIKES[k]) < 0) { key = k; break }
  return [PRIMARY.includes(key) ? key : 'mako', SIDE[dice() * SIDE.length | 0]]
}

let turnOf = 0

// How often one of them sets out for a place above or below the others.
const ASIDE = .5
export class Brain {
  constructor(p, nav, level) {
    this.p = p
    this.nav = nav
    this.s = SKILL[level]
    this.id = turnOf++
    this.tick = this.id * 7
    this.reset()
  }

  reset() {
    this.trip = null
    this.foe = null; this.seen = 0; this.lost = 9; this.spot = null
    this.way = null; this.k = 0; this.stuck = 0; this.bx = 1e9; this.bz = 0
    this.ex = this.ey = 0; this.bias = 1
    this.burst = 0; this.rest = 0; this.dodge = 0; this.dodgeFor = 0
    this.yaw = null; this.pitch = 0; this.hold = 0; this.look = 0; this.lookFor = 0
    this.want = { x: 0, z: 0 }
  }

  hears(q, far) {
    const p = this.p, d = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z)
    if (d < far && !this.foe && (!this.spot || this.spot.old > .7)) this.spot = { x: q.x + (Math.random() - .5) * d * .3, y: q.y, z: q.z + (Math.random() - .5) * d * .3, old: 0, id: q.id }
  }
  struck(by) {
    if (by === this.p) return
    this.spot = { x: by.x, y: by.y, z: by.z, old: 0, id: by.id, hit: true }
    if (!this.foe) this.alarm = .8
  }

  visible(g, q) {
    const p = this.p, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz)
    if (d > this.s.sight) return false
    // Not behind its back, unless it is close or was shot at.
    if (d > 4 && !(this.alarm > 0) && Math.abs(turn(p.yaw, yawTo(dx, dz))) > 1.05) return false
    const y = p.y + eye(p), h = tall(q)
    return g.world.sees(p.x, y, p.z, q.x, q.y + h * .72, q.z) || g.world.sees(p.x, y, p.z, q.x, q.y + h - .12, q.z)
  }

  // Ten times a second: who to fight.
  notice(g) {
    const p = this.p
    let best = null, top = Infinity
    for (const q of g.soldiers) {
      if (!q.alive || !g.foes(p, q) || q.safe > .4) continue
      let v = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z)
      if (q === this.foe) v *= .6
      if (v < top && this.visible(g, q)) { top = v; best = q }
    }
    if (best) {
      if (best !== this.foe) {
        this.foe = best; this.seen = 0
        this.bias = g.dice() < this.s.head ? 1 : .68
        const a = g.dice() * TAU, e = this.s.error * RAD * 1.8
        this.ex = Math.cos(a) * e; this.ey = Math.sin(a) * e * .5
      }
      this.lost = 0
      this.spot = { x: best.x, y: best.y, z: best.z, old: 0, id: best.id }
    } else if (this.foe) {
      this.lost += .1
      if (this.lost > .5 || !this.foe.alive) { this.foe = null; this.way = null; this.nadeNow = this.lost > .5 && g.dice() < this.s.nade }
    }
  }

  // Finds something to do and the way there.
  aside(g) {
    const { p } = this, o = this.trip
    if (o && o.life === p.life && g.time < o.till) {
      if (Math.hypot(o.x - p.x, (o.y - p.y) * 2, o.z - p.z) > 2) return o
      this.trip = null
    }
    // Nobody sets out with somebody just seen, unless that one is far off.
    const s = this.spot
    if (s?.old < 2 && Math.hypot(s.x - p.x, s.z - p.z) < 26 || g.time < (this.rests ?? 0) || g.dice() > ASIDE) return null
    const l = g.map.off_ ??= [...new Set([...g.map.nests, ...g.map.spots])].filter(k => Math.abs(k[1]) > 1.6)
    if (!l.length) return null
    this.rests = g.time + 20
    return this.trip = { ...pick(g, l, p), life: p.life, till: g.time + 25 }
  }
  plan(g) {
    const { p, nav } = this
    let to = g.post?.(p) || null
    // Another height than most of them: over the roofs, through the tunnel. Who set
    // out for that goes on after a fight, or nobody would ever get there.
    const own = !to && this.aside(g)
    if (own) to = own
    if (!to && this.spot && this.spot.old < 9) to = this.spot
    if (!g.post && !own && (!to && p.hp < 55 || g.dice() < .3)) {
      let d = 22
      for (const k of g.packs) if (!k.gun) { const v = Math.hypot(k.x - p.x, k.y - p.y, k.z - p.z); if (v < d) { d = v; to = k } }
    }
    const w = g.gun(p)
    if (!to && w.scope && g.dice() < .75) to = pick(g, g.map.nests, p)
    // A place everybody wants: whoever is up there sees all.
    const hill = !to && g.map.draw && g.dice() < g.map.draw
    if (hill) to = pick(g, g.map.nests, p)
    if (!to) {
      // Towards where the others are, more or less.
      let l = g.map.spots
      const foes = g.soldiers.filter(q => q.alive && g.foes(p, q))
      if (foes.length && g.dice() < .6) { const f = foes[g.dice() * foes.length | 0]; l = l.toSorted((a, b) => Math.hypot(a[0] - f.x, a[2] - f.z) - Math.hypot(b[0] - f.x, b[2] - f.z)).slice(0, 7) }
      to = pick(g, l, p)
    }
    if (g.mode === 'hold' && !own && !(this.spot && this.spot.old < 2) && (!g.inside(p) || g.dice() < .4) && g.dice() < .8) { const m = g.map.middle, l = g.map.spots.filter(s => Math.abs(s[0]) < m.x && Math.abs(s[2]) < m.z && s[1] > (m.low ?? -1)); if (l.length) to = pick(g, l, p) }
    const a = nav.closest(p.x, p.y, p.z, 3)
    let b = nav.closest(to.x, to.y, to.z, 3, true)
    // Right next to somebody and still not in sight: there is a wall. Around it.
    if (a === b && to.guns && !this.foe) { to = pick(g, g.map.spots, p); b = nav.closest(to.x, to.y, to.z, 3, true) }
    // Not all the same way: each time another lane, on the ground, over the
    // roofs or below, if there is some way to go. Who would rather not be seen
    // takes the last two more often.
    const far = Math.hypot(to.x - p.x, to.z - p.z) > 26, r = g.dice() * (g.sneaks?.(p) ? .4 : 1), W = g.map.wide * .8, z = (g.dice() * 2 - 1) * W, L = g.map.levels, y = L[Math.min(L.length - 1, r < .18 ? 0 : r < .3 ? 1 : r < .72 ? L.indexOf(0) : L.indexOf(0) + 1)]
    const bad = this.bad?.till > this.tick ? this.bad : null, round = u => bad && Math.abs(nav.x[u] - bad.x) < .8 && Math.abs(nav.z[u] - bad.z) < .8 && Math.abs(nav.y[u] - bad.y) < 1 ? 25 : 0
    this.way = a === b ? [] : nav.path(a, b, far ? u => Math.min(1.6, Math.abs(nav.z[u] - z) * .06) + (Math.abs(nav.y[u] - y) > 1.6 ? .95 : 0) + round(u) : bad ? round : undefined)
    this.k = 0
    // On something that leads nowhere: first off it, to where the ways are.
    if (!this.way) { const c = nav.closest(p.x, p.y, p.z, 4.5, true); if (c >= 0 && c !== a) this.way = nav.path(c, b) }
    if (!this.way) { this.way = null; this.spot = null; return }
    this.camp = g.stays ? g.stays(p, to) : g.mode === 'hold' && !this.spot ? 2 + g.dice() * 4 : own || (w.scope || hill) && !this.spot ? 4 + g.dice() * 6 : 0
  }

  // Which way to go along the path. False at the end of it.
  follow(g, want, face) {
    const { p, nav } = this
    let q = this.way[this.k]
    if (!q) return false
    // Into the lift, and it goes by itself.
    if (q.kind === LIFT && Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) > 1.5) { const [x, , z] = q.ladder.a, d = turn(p.yaw, yawTo(x - p.x, z - p.z)), f = Math.hypot(x - p.x, z - p.z) > .5 ? 1 : 0; want.x = -Math.sin(d) * f; want.z = Math.cos(d) * f; this.stuck = 0; return true }
    if (q.kind !== LADDER && Math.hypot(q.x - p.x, q.z - p.z) < (q.kind === LEAP ? .3 : .55) && q.y - p.y < .7 && p.y - q.y < 1.3) { q = this.way[++this.k]; if (!q) return false }
    // Straight on, if nothing is in between.
    if (this.tick % 10 === 0 && q.kind === 0 && p.ground) for (let n = 0; n < 5; n++) {
      const r = this.way[this.k + 1]
      if (!r || r.kind || !this.clear(p, r)) break
      this.k++; q = r
    }
    let tx = q.x, tz = q.z
    want.sprint = !this.foe
    if (this.slides > 0) { this.slides -= STEP; want.low = true } else if (this.foe && p.running && g.dice() < .02 * this.s.side) this.slides = .6
    if (q.kind === LADDER) {
      const l = q.ladder, up = q.y > p.y + .3 || Math.abs(q.y - l.y2) < .05, on = Math.hypot(l.x - p.x, l.z - p.z)
      want.sprint = false
      if (up ? p.y >= l.y2 - .15 : p.y <= l.y1 + .1 && on < 1) {
        if (up && Math.hypot(q.x - p.x, q.z - p.z) > .5) { /* onto the platform */ } else { this.k++; return true }
      } else if (up) {
        // From behind: first around it.
        const back = (p.x - l.x) * l.dx + (p.z - l.z) * l.dz, side = (p.x - l.x) * l.dz + (p.z - l.z) * l.dx, s = side < 0 ? -1 : 1
        if (back > .05 && p.y < l.y1 + .6) { const f = Math.abs(side) > .78 ? -.5 : back; tx = l.x + l.dz * s * 1 + l.dx * f; tz = l.z + l.dx * s * 1 + l.dz * f }
        else if (on > .3 && p.y < l.y1 + .3) { tx = l.x - l.dx * .1; tz = l.z - l.dz * .1 } else { tx = p.x + l.dx; tz = p.z + l.dz }
      } else if (p.y > l.y2 - .3 && on > .35) { const k = Math.abs((p.x - l.x) * l.dz + (p.z - l.z) * l.dx) > .3 ? 1.1 : 0; tx = l.x + l.dx * k; tz = l.z + l.dz * k } else { tx = p.x - l.dx; tz = p.z - l.dz }
    }
    // On a ladder that is not the way: let go.
    if (p.climbs && q.kind !== LADDER && p.rung && p.y < p.rung.y2 - .5 && q.y < p.y + .5) want.jump = true
    if (p.climbs && q.kind === FALL && q.y < p.y - 1) want.jump = true
    if (q.kind === LEAP && p.ground && Math.hypot(q.x - p.x, q.z - p.z) < 1.15) want.jump = true
    const a = yawTo(tx - p.x, tz - p.z), d = turn(p.yaw, a)
    // Slowly over the edge, onto the top of a ladder.
    const calm = q.kind === LADDER && q.y < p.y - 1 && p.y > q.ladder.y2 - .3 && Math.hypot(q.ladder.x - p.x, q.ladder.z - p.z) < 1.2 ? .38 : 1
    // Down through a gap: with care, or one is over it before one falls.
    const over = q.kind === FALL && p.y > q.y + .7 ? Math.hypot(tx - p.x, tz - p.z) : 9, slow = over < 1.4 ? clamp(over * .8, .06, .45) : calm
    if (over < 1.4) want.sprint = false
    want.x = -Math.sin(d) * slow; want.z = Math.cos(d) * slow
    if (face) { this.goYaw = a; this.goPitch = q.kind === LADDER ? 0 : clamp((q.y - p.y) * .12, -.4, .4) }

    // No headway: jump, then look for another way.
    // A jump on the spot is none.
    if (Math.hypot(p.x - this.bx, p.z - this.bz) + (p.ground || p.climbs ? Math.abs(p.y - (this.by || 0)) : 0) > .5) { this.bx = p.x; this.by = p.y; this.bz = p.z; this.stuck = 0 }
    else {
      this.stuck += STEP
      if (this.stuck > .7 && p.ground && this.tick % 30 === 0) want.jump = true
      // Not the same way again for a while.
      if (this.stuck > 1.8) { this.bad = { x: q.x, y: q.y, z: q.z, till: this.tick + 1500 }; this.way = null; this.stuck = 0; if (!this.foe) this.spot = null }
    }
    return true
  }
  // With a shotgun: fast, and never in a straight line.
  closes(g, want, d) {
    if (d > 14) want.sprint = Math.abs(want.x) < .6
    else want.x = clamp(want.x + this.dodge * .75, -1, 1)
  }
  clear(p, r) { const e = this.nav.walks(p.x, p.y, p.z, r.x, r.z); return e !== null && Math.abs(e - r.y) < .3 && Math.abs(p.y - r.y) < 1.2 }

  think(g) {
    const { p, s } = this, w = g.gun(p), gun = p.guns[p.held], want = { x: 0, z: 0, yaw: p.yaw, pitch: p.pitch }
    this.tick++
    this.alarm = Math.max(0, (this.alarm || 0) - STEP)
    if (this.spot) this.spot.old += STEP
    if (this.tick % 6 === 0) this.notice(g)
    this.goYaw = p.yaw; this.goPitch = 0
    const foe = this.foe
    // The second gun when the first is empty in a fight, and back again after it.
    if (p.guns[0]) {
      if (p.held === 0 && !gun.mag && !gun.spare) want.swap = 1
      else if (foe && p.held === 0 && !gun.mag && p.guns[1]?.mag && p.guns[1].key !== 'knife' && Math.hypot(foe.x - p.x, foe.z - p.z) < 18) want.swap = 1
      // A shotgun is for close by: the pistol until then.
      else if (foe && p.held === 0 && (w.pellets > 1 || w.lob && Math.hypot(foe.x - p.x, foe.z - p.z) < 5) && p.guns[1]?.mag && WEAPONS[p.guns[1].key].pellets < 2 && !WEAPONS[p.guns[1].key].melee && (w.lob || Math.hypot(foe.x - p.x, foe.z - p.z) > 18)) want.swap = 1
      else if (foe && p.held === 1 && p.guns[0].mag && WEAPONS[p.guns[0].key].pellets > 1 && Math.hypot(foe.x - p.x, foe.z - p.z) < 13) want.swap = 0
      else if (p.held !== 0 && !foe && (p.guns[0].mag || p.guns[0].spare)) want.swap = 0
      else if (p.held === 1 && !gun.mag && !gun.spare && p.guns[2]) want.swap = 2
    }
    let speed = s.speed
    if (foe) {
      this.seen += STEP
      const dx = foe.x - p.x, dz = foe.z - p.z, d = Math.hypot(dx, dz)
      // The hand gets steadier while it follows someone, and wanders a little.
      const calm = Math.exp(-STEP * s.settle), e = s.error * RAD * .35 * Math.min(1, 14 / (d + 4))
      this.ex = this.ex * calm + (g.dice() - .5) * e * .35
      this.ey = this.ey * calm + (g.dice() - .5) * e * .2
      const lag = .11 - .02 * s.settle, ax = dx + (foe.vx || 0) * -lag * .6, az = dz + (foe.vz || 0) * -lag * .6
      const h = tall(foe), dy = foe.y + h * (w.lob ? .2 : this.bias === 1 ? .9 : .62) - (p.y + eye(p)) + (w.lob ? d * d * 7.5 / w.lob ** 2 : 0)
      this.goYaw = yawTo(ax, az) + this.ex
      this.goPitch = Math.atan2(dy, d) + this.ey - p.ky * .6
      speed *= 1.3
      const off = Math.hypot(turn(p.yaw + p.kx, yawTo(dx, dz)) * Math.cos(p.pitch), p.pitch + p.ky - Math.atan2(dy, d)), size = Math.atan2(w.pellets > 1 ? .9 : .45, d)
      want.aim = !w.melee && w.pellets === 1 && d > (w.scope ? 5 : 11)
      const range = w.melee ? w.reach - .2 : w.limit ? w.limit - 1 : w.lob ? 38 : w.pellets > 1 ? w.far[1] * .62 : w.far[1] < 45 ? 45 : 200
      if (this.seen > s.react && this.lost < .25 && d < range && off < size * 1.5 + .012 && !(w.lob && d < 5) && (!w.scope || p.aim > .9)) {
        if (w.auto) {
          if (this.burst > 0 || d < 9) { this.burst -= STEP; want.fire = true; if (this.burst <= 0) this.rest = between(g, s.rest) * Math.min(1, d / 22) }
          else if ((this.rest -= STEP) <= 0) this.burst = between(g, s.burst)
        } else if ((this.rest -= STEP) <= 0) { want.fire = true; this.rest = between(g, s.rest) * (w.scope ? 1 : .45) }
      }
      if (gun.mag === 0 && gun.spare) want.load = true
      // Feet: towards it, away from it, or sideways.
      const like = w.melee ? 0 : w.pellets > 1 ? 2.5 : w.far[0] < 14 ? 13 : w.scope ? 40 : 17
      if ((this.dodgeFor -= STEP) <= 0) { this.dodgeFor = .35 + g.dice() * .9; this.dodge = g.dice() < s.side ? (g.dice() < .5 ? -1 : 1) : 0; this.duck = g.dice() < .16 * s.side && d > 10; this.hop = g.dice() < .08 * s.side }
      // Where one cannot stay, one goes, whoever is there.
      // One of the infected runs straight at whoever is right there, and looks for
      // another way as they move. A ladder or a leap that has begun is finished
      // first, or they would turn around on it for ever.
      let led = false
      const grabs = p.turned && d < 3.5 && Math.abs(foe.y - p.y) < 1.3
      if (p.turned && !grabs && !this.way?.[this.k]?.kind && this.tick % 40 === this.id % 40) this.way = null
      if (!grabs && (d > like + (w.pellets > 1 ? 1.5 : 5) || g.unsafe?.(p))) { if (this.way === null && (p.turned || this.tick % 12 === this.id % 12)) this.plan(g); if (this.way && !(led = this.follow(g, want, false)) && (this.camp -= STEP) <= 0) this.way = null; if (d > 30 && !p.turned) want.z *= .6; if (w.pellets > 1) this.closes(g, want, d) }
      else {
        this.way = null
        want.z = d < like - 5 ? -.8 : w.melee || d > like ? 1 : 0
        want.x = this.dodge
        want.low = this.duck
        if (this.hop) { want.jump = true; this.hop = false }
      }
      if (w.scope && p.aim > .5) { want.x *= .3; want.z *= .2 }
      if (!w.melee && p.nades > 0 && d > 9 && d < 26 && this.seen > 1 && g.dice() < s.nade * STEP * .8 && p.pitch < .5) { want.throws = true }
      // The way itself may well go down over an edge.
      if (led) this.halt = false; else this.edge(want)
    } else {
      if (gun && !w.melee && (gun.mag < w.mag * .55 && gun.spare) && (!this.spot || this.spot.old > 1.2)) want.load = true
      if (this.nadeNow && this.spot && p.nades > 0) {
        const dx = this.spot.x - p.x, dz = this.spot.z - p.z, d = Math.hypot(dx, dz)
        this.goYaw = yawTo(dx, dz); this.goPitch = clamp(d * .012 + (this.spot.y - p.y) * .04 - .05, -.5, .6); speed = 9
        if (d < 7 || d > 32) this.nadeNow = false
        else if (Math.abs(turn(p.yaw, this.goYaw)) < .1 && Math.abs(p.pitch - this.goPitch) < .1) { want.throws = true; this.nadeNow = false }
      } else if (this.camp > 0 && this.way && this.k >= this.way.length) {
        // On a nest: look around over the map.
        this.camp -= STEP
        if ((this.lookFor -= STEP) <= 0) { this.lookFor = 1 + g.dice() * 1.6; this.look = yawTo(-p.x * .6 + (g.dice() - .5) * 60, -p.z * .6 + (g.dice() - .5) * 36) }
        this.goYaw = this.look; speed = 2.4; want.low = p.y > 3
        if (this.camp <= 0) this.way = null
      } else {
        if (this.way === null && this.tick % 8 === this.id % 8) this.plan(g)
        if (this.way && !this.follow(g, want, true)) {
          if (this.camp <= 0) { this.way = null; if (this.spot) this.spot = null }
        }
        // Shot at from somewhere: look there while walking.
        if (this.spot && (this.alarm > 0 || this.spot.old < 1.4) && !p.climbs) { this.goYaw = yawTo(this.spot.x - p.x, this.spot.z - p.z); this.goPitch = clamp((this.spot.y - p.y) / 14, -.5, .5); want.sprint = false; speed *= 1.2 }
        else if (this.way?.length) { if ((this.lookFor -= STEP) <= 0) { this.lookFor = 1.2 + g.dice() * 2; this.look = g.dice() < .35 ? (g.dice() - .5) * 1.7 : 0 } if (this.look && !p.climbs) { this.goYaw += this.look; want.sprint = want.sprint && Math.abs(this.look) < .4 } }
      }
    }
    // No way from the middle of a ladder: let go of it.
    if (p.climbs && !this.way && (this.hangs = (this.hangs || 0) + STEP) > .8) { want.jump = true; this.hangs = 0 } else if (this.way) this.hangs = 0
    // Turning keeps the direction of walking.
    const t = turn(p.yaw, this.goYaw), go = clamp(t * 9, -speed, speed) * STEP
    want.yaw = p.yaw + go
    want.pitch = p.pitch + clamp((this.goPitch - p.pitch) * 9, -speed, speed) * STEP
    return want
  }

  // Not over the edge while dodging.
  edge(want) {
    const { p } = this
    // Over the edge on purpose, onto a ladder. And in the air it is too late to stop.
    if (!p.ground || this.way?.[this.k]?.kind === LADDER) this.halt = false
    if (!want.x && !want.z || !p.ground || this.way?.[this.k]?.kind === LADDER || this.tick % 2) { if (this.halt) { want.x = 0; want.z = 0 } return }
    const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw), dx = want.x * cos - want.z * sin, dz = -want.x * sin - want.z * cos
    this.halt = this.nav.world.under(p.x + dx * .9, p.y, p.z + dz * .9, .5) < p.y - 2.5
    if (this.halt) { this.dodge = -this.dodge; want.x = want.z = 0 }
  }
}
function pick(g, l, p) {
  let s
  for (let i = 0; i < 4; i++) { s = l[g.dice() * l.length | 0]; if (Math.hypot(s[0] - p.x, s[1] - p.y, s[2] - p.z) > 8) break }
  return { x: s[0], y: s[1], z: s[2] }
}
