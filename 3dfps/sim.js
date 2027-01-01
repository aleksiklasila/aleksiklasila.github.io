// The match itself. What runs here is the truth for whoever plays alone and for
// the host of a room. Guests run the same Field, but only their own soldier.
import { run } from './doors.js'
import { ballsOf } from './zeds.js'
import { HANG } from './wild.js'
import { WEB, webs } from './giants.js'
import { World, walk, fly, eye, tall } from './physics.js'
import { WEAPONS, NADE, RACE, ARMS, given, damage } from './weapons.js'
import { near, grab } from './rack.js'
import { MODES, HEALING, HEALS_AS, STEP, MOST, RAD, clamp, ahead, dice } from './shared.js'
import { prepare } from './maps.js'

const RESPAWN = 5, SAFE = 3, CALM = 15, KEPT = 48
const BACK = 60
// Falls hurt from this speed on, which is a little more than one storey.
const HARD = 13.6, CRATE = 28
const STILL = { x: 0, z: 0, yaw: 0, pitch: 0 }

export class Field {
  // map: from prepare(), or its place and seed.
  constructor(o) {
    this.map = o.map?.solids ? o.map : prepare(o.site || 'rig', o.seed || 0)
    this.world = this.map.world ??= new World(this.map)
    this.mode = o.mode
    this.rules = MODES[o.mode]
    this.goal = o.goal || this.rules.goal
    this.time = 0
    this.limit = o.limit || 0
    // Which guns there are: see ARMS.
    this.arms = ARMS[o.arms] ? o.arms : 'all'
    this.soldiers = []
    this.nades = []
    this.packs = []
    this.score = [0, 0, 0]
    this.over = null
    this.events = []
    // Who plays here: me is the first of them, with a split screen there are more.
    this.me = null
    this.holds = 0
    this.dice = dice(Math.random() * 1e9)
  }

  say(e) { this.events.push(e) }
  find(id) { return this.soldiers.find(p => p.id === id) }
  foes(a, b) { return a !== b && (!this.rules.teams || a.team !== b.team) }

  // What a hit counts, by whom it hits and where.
  soft() { return 1 }
  // Before a round nobody goes anywhere.
  get frozen() { return this.rules.freeze && this.phase === 'wait' }

  soldier(id, info) {
    return {
      zed: info.zed || '', size: info.size || 1, most: 100,
      id, name: info.name, bot: !!info.bot, team: info.team || 0, kit: info.kit, look: info.look || 0,
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, low: 0, ground: true, lift: 0,
      alive: false, hp: 0, life: 0, back: 1, safe: 0, hurtAt: -99,
      guns: [], held: 0, nades: 0, aim: 0, load: 0, wait: 0, up: 0, heat: 0, kx: 0, ky: 0, shots: 0, shotAt: -99,
      frags: 0, deaths: 0, heads: 0, rank: 0, row: 0, multi: 0, killAt: -99, past: []
    }
  }

  // The how manieth of their team: what a bot does should be shared out within each.
  nth(p) { let n = 0; for (const q of this.soldiers) { if (q === p) break; if (q.team === p.team) n++ } return n }
  gun(p) { return WEAPONS[p.guns[p.held]?.key] || WEAPONS.knife }

  arm(p) {
    if (p.turned) { p.guns = [{ key: 'claws', mag: Infinity, spare: 0 }]; p.held = p.last = p.nades = p.load = p.wait = p.aim = p.up = p.kx = p.ky = 0; return }
    if (p.zed) { p.guns = []; return }
    const keys = this.mode === 'race' ? (RACE[p.rank] === 'knife' ? ['knife'] : [RACE[p.rank], 'knife']) : this.mode === 'one' ? ['stub', 'knife'] : given(this.arms, p.kit)
    p.guns = keys.map(key => ({ key, mag: WEAPONS[key].mag, spare: WEAPONS[key].spare }))
    if (this.mode === 'one') p.guns[0].mag = 1, p.guns[0].spare = 0
    p.nades = this.rules.bare || !ARMS[this.arms].nades ? 0 : NADE.count
    p.held = 0
    p.last = 1
    p.load = p.wait = p.aim = p.heat = p.kx = p.ky = p.owed = 0
    p.up = WEAPONS[p.guns[0].key].draw
  }

  place(p, x, y, z, yaw) {
    Object.assign(p, { x, y, z, yaw, pitch: 0, vx: 0, vy: 0, vz: 0, low: 0, ground: true, lift: 0, alive: true, hp: 100, safe: SAFE, off: 0, air: 0, slide: 0, slid: 0, pulls: 0, ran: false })
    p.past.length = 0
    this.arm(p)
  }

  // Everything that a soldier does in one step. want: see walk(), and yaw,
  // pitch, fire, aim, load, throws, swap (a place, or -1 for the last one).
  act(p, want) {
    if (!p.alive || this.over) return
    if (this.frozen) want = { x: 0, z: 0, yaw: want.yaw, pitch: want.pitch, load: want.load, swap: want.swap }
    p.yaw = want.yaw
    p.pitch = clamp(want.pitch, -1.5, 1.5)
    let w = this.gun(p)
    const firing = want.fire && !p.running && !(p.pulls > 0)
    walk(this.world, p, { ...want, sprint: want.sprint && !want.fire && !(p.load > 0 && w.scope), aim: p.aim > .5 }, STEP, w.slow * (p.stuck > 0 ? WEB.slow : 1))
    if (p.stuck > 0) p.stuck -= STEP
    if (p.y < this.map.drowned) { this.drown(p); return }
    if (p.fell > HARD) { this.lands(p, p.fell); if (!p.alive) return }

    p.safe = Math.max(0, p.safe - STEP)
    p.wait = Math.max(0, p.wait - STEP)
    p.up = Math.max(0, p.up - STEP)
    p.heat = Math.max(0, p.heat - STEP * 5)
    // The view comes back down after a shot.
    const calm = Math.exp(-STEP * (p.wait > 0 ? 2.5 : 8))
    p.kx *= calm; p.ky *= calm

    if (want.swap !== undefined) this.swap(p, want.swap)
    if (want.load && !p.bot) { const k = near(this, p); if (k) { this.grab(p, k); return } }
    w = this.gun(p)
    const g = p.guns[p.held]
    const sights = want.aim && !w.melee && p.load <= 0 && p.up <= 0 && !p.running && !p.climbs
    p.aim = sights ? Math.min(1, p.aim + STEP / w.sight) : Math.max(0, p.aim - STEP / (w.sight * .7))

    if (p.load > 0) {
      p.load -= STEP
      if (p.load <= 0) {
        const n = Math.min(w.mag - g.mag, g.spare)
        g.mag += n; g.spare -= n; p.load = 0
        this.say({ e: 'loaded', p: p.id })
      }
    } else if (!w.melee && g.mag < w.mag && g.spare > 0 && p.up <= 0 && (want.load || !g.mag && p.wait <= 0)) {
      p.load = w.reload
      this.say({ e: 'load', p: p.id, w: w.key })
    }

    if (want.throws && !p.threw && p.nades > 0 && p.up <= 0 && !w.held) {
      p.nades--
      p.load = 0
      p.up = Math.max(p.up, .55)
      const [dx, dy, dz] = ahead(p.yaw, Math.min(1.4, p.pitch + .16)), y = p.y + eye(p)
      this.toss(p, [p.x + dx * .4, y + dy * .4, p.z + dz * .4], [dx * NADE.speed + p.vx * .5, dy * NADE.speed + 1, dz * NADE.speed + p.vz * .5])
    }
    p.threw = want.throws

    // A quick stab, whatever is in the hands.
    if (want.stab && !p.stabbed && p.wait <= 0 && !w.melee) { p.load = 0; p.wait = .6; p.up = Math.max(p.up, .5); p.aim = 0; this.stab(p, WEAPONS.knife) }
    p.stabbed = want.stab

    // A single shot needs a new press, but one that comes a little early counts.
    if (want.fire && !p.pressed) p.asked = .16
    else p.asked = Math.max(0, (p.asked || 0) - STEP)
    p.pressed = want.fire
    // What is left of a burst goes out by itself.
    if (p.owed > 0 && (p.load > 0 || p.up > 0 || !g.mag || !w.burst)) p.owed = 0
    if ((w.auto ? firing : p.owed > 0 || p.asked > 0 && !p.running) && p.wait <= 0 && p.up <= 0) {
      if (w.melee) { p.wait = 60 / w.rpm; p.asked = 0; p.shots++; p.shotAt = this.time; this.stab(p, w) }
      else if (g.mag > 0) {
        // Shotguns stop loading to shoot.
        if (p.load > 0) { p.load = 0; this.say({ e: 'stop', p: p.id }) }
        if (w.burst && !(p.owed > 0)) p.owed = w.burst
        p.asked = 0
        this.fire(p, w, g)
        if (w.burst && --p.owed <= 0) p.wait += w.gap
      } else if (!g.spare && p.load <= 0) { p.asked = 0; p.wait = .3; this.say({ e: 'dry', p: p.id }) }
    }
  }

  swap(p, to) {
    if (to === -1) to = p.last
    if (to === 'next') to = (p.held + 1) % p.guns.length
    if (to === 'prev') to = (p.held + p.guns.length - 1) % p.guns.length
    if (to === p.held || !p.guns[to]) return
    p.last = p.held
    p.held = to
    p.load = 0; p.aim = 0; p.wait = 0; p.heat = 0; p.owed = 0
    p.up = WEAPONS[p.guns[to].key].draw
    this.say({ e: 'swap', p: p.id, w: p.guns[to].key })
  }

  // How far a bullet of theirs may go astray now.
  spread(p, w = this.gun(p)) {
    const moves = Math.min(1, Math.hypot(p.vx, p.vz) / 5.2)
    const hip = w.hip * (1 + moves * .7 + (p.ground ? 0 : 1.1) - p.low * .3) + p.heat * w.bloom * RAD
    const ads = w.ads * (1 + moves * 1.5 + (p.ground ? 0 : 6)) + p.heat * w.bloom * RAD * .18
    return hip + (ads - hip) * (p.aim > .85 ? 1 : p.aim * .7)
  }

  fire(p, w, g) {
    p.wait += 60 / w.rpm
    g.mag--
    p.shots++
    p.shotAt = this.time
    p.safe = 0
    const s = this.spread(p, w), y = p.y + eye(p), dirs = []
    for (let i = 0; i < w.pellets; i++) {
      const a = this.dice() * Math.PI * 2, r = s * Math.sqrt(this.dice())
      dirs.push(ahead(p.yaw + p.kx + Math.cos(a) * r / Math.max(.2, Math.cos(p.pitch + p.ky)), p.pitch + p.ky + Math.sin(a) * r))
    }
    const calm = (1 - p.aim * .25) * (1 - p.low * .2)
    p.ky += w.kick[0] * RAD * calm * (.85 + this.dice() * .3)
    p.kx += (this.dice() * 2 - 1) * w.kick[1] * RAD * calm
    p.heat = Math.min(8, p.heat + 1)
    this.shoot(p, w, [p.x, y, p.z], dirs)
  }

  // Where a ray first meets a soldier: { p, t, head, low }. at: the moment that
  // the shooter saw, for someone whose picture is late.
  meets(by, o, d, max, at) {
    let best = null
    for (const p of this.soldiers) {
      if (!p.alive || p === by || !this.foes(p, by)) continue
      const q = at === undefined ? p : past(p, at)
      if (!q) continue
      const l = ballsOf(p), h = tall(q) * p.size, t = l ? balls(o, d, q, p, l) : body(o, d, q.x, q.y, q.z, h, p.size)
      if (t && t.t < max && (!best || t.t < best.t)) best = { p, ...t }
    }
    return best
  }

  common() {
    this.time += STEP
    if (this.map.doors) run(this.map, this.soldiers, STEP)
    for (const n of this.nades) { n.left -= STEP; n.hit = 0; fly(this.world, n, STEP)
      if (n.snap) {
        if (n.hit) { n.vx = n.vy = n.vz = 0; n.left = 0; continue }
        const by = this.find(n.by)
        if (by && this.soldiers.some(q => q.alive && q !== by && this.foes(by, q) && Math.hypot(q.x - n.x, q.z - n.z) < .55 * (q.size || 1) && n.y > q.y - .1 && n.y < q.y + tall(q) * (q.size || 1) + .15)) n.left = 0
      }
      if (n.hit > 1.5) this.say({ e: 'tink', x: n.x, y: n.y, z: n.z }) }
  }
}

function past(p, at) {
  const l = p.past
  if (!l.length || at >= l[l.length - 1].t) return p
  for (let i = l.length - 2; i >= 0; i--) if (l[i].t <= at) {
    const a = l[i], b = l[i + 1], k = (at - a.t) / (b.t - a.t)
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, low: b.low }
  }
  return l[0]
}

// The same for an animal: some balls, that turn with it. q: where it was.
function balls(o, d, q, p, l) {
  const sin = Math.sin(q.yaw ?? p.yaw), cos = Math.cos(q.yaw ?? p.yaw), s = p.size
  let best = null
  for (const [x, y, z, r, head] of l) {
    const ox = o[0] - q.x - (x * cos + z * sin) * s, oy = o[1] - q.y - (p.climbs ? HANG - y : y) * s, oz = o[2] - q.z - (z * cos - x * sin) * s, b = ox * d[0] + oy * d[1] + oz * d[2], c = ox * ox + oy * oy + oz * oz - r * r * s * s
    if (b < 0 && b * b >= c) { const t = -b - Math.sqrt(b * b - c); if (t > 0 && (!best || t < best.t)) best = { t, head: !!head, low: false } }
  }
  return best
}
// A ray against someone who stands at x, y, z: legs and body are upright tubes,
// the head is a ball.
export function body(o, d, x, y, z, h, size = 1) {
  const ox = o[0] - x, oy = o[1] - y, oz = o[2] - z
  let best = null
  const s2 = size * size, hy = h - .17 * size, by = oy - hy, b = ox * d[0] + by * d[1] + oz * d[2], c = ox * ox + by * by + oz * oz - .035 * s2
  if (b < 0 && b * b >= c) { const t = -b - Math.sqrt(b * b - c); if (t > 0) best = { t, head: true, low: false } }
  const a = d[0] * d[0] + d[2] * d[2]
  if (a > 1e-6) {
    const k = ox * d[0] + oz * d[2], q = k * k - a * (ox * ox + oz * oz - .092 * s2)
    if (q >= 0) {
      const t = (-k - Math.sqrt(q)) / a, at = oy + d[1] * t
      if (t > 0 && at > 0 && at < h - .3 * size && (!best || t < best.t)) best = { t, head: false, low: at < h * .42 }
    }
  }
  return best
}

export class Game extends Field {
  constructor(o) {
    super(o)
    this.next = 1
    this.level = o.level ?? 1
    this.packId = 0
    this.nadeId = 0
    this.tick = 0
    // As far as one gets well again without help.
    this.heals = 100
    this.healing = HEALING[o.healing] || HEALING[HEALS_AS]
    // Crates in the middle, on the ground and on another way.
    if (!this.rules.bare) for (const [x, y, z] of this.map.supplies || []) this.packs.push({ id: ++this.packId, x, y, z, big: 1, from: 0, until: Infinity })
  }

  inside(p) { const m = this.map.middle; return p.alive && Math.abs(p.x) < m.x && Math.abs(p.z) < m.z && p.y > (m.low ?? -1) && p.y < 9 }
  // Who is in the middle: a team, 0 for no one, 3 for both.
  hold() {
    let has = 0
    for (const p of this.soldiers) if (this.inside(p)) has |= p.team
    if (has !== this.holds) { this.holds = has; this.say({ e: 'hold', t: has }) }
    if (++this.tick % 60 || has !== 1 && has !== 2) return
    if (++this.score[has] >= this.goal) this.finish()
  }

  add(info) {
    const p = this.soldier(this.next++, info)
    if (this.rules.teams && !p.team) p.team = this.side()
    if (!this.rules.teams) p.team = 0
    this.soldiers.push(p)
    this.say({ e: 'join', p: p.id, info: sheet(p) })
    return p
  }
  side() { const n = t => this.soldiers.filter(p => p.team === t).length; return n(1) <= n(2) ? 1 : 2 }

  remove(p) {
    const i = this.soldiers.indexOf(p)
    if (i < 0) return
    this.soldiers.splice(i, 1)
    this.say({ e: 'leave', p: p.id })
  }

  // The place that is the farthest from trouble.
  start(p) {
    const team = this.rules.teams && !this.rules.single ? p.team : 0, foes = this.soldiers.filter(q => q.alive && this.foes(p, q))
    let best, top = -Infinity, calm = false
    const look = (list, less) => {
      for (const s of list) {
        let v = this.dice() * 14 - less, near = 60, seen = false
        for (const q of this.soldiers) if (q.alive && q !== p && Math.hypot(q.x - s[0], q.z - s[2]) < 1.2) v -= 200
        for (const q of foes) {
          const d = Math.hypot(q.x - s[0], (q.y - s[1]) * 2, q.z - s[2])
          near = Math.min(near, d)
          if (d < 50 && this.world.sees(q.x, q.y + 1.6, q.z, s[0], s[1] + 1.4, s[2])) { v -= 45; seen = true }
        }
        v += near
        if (v > top) { top = v; best = s; calm = !seen && near > CALM }
      }
    }
    look(this.map.starts[team], 0)
    // With foes in the own base, elsewhere on the own side.
    if (team && !calm) look(this.sides()[team], 8)
    return best
  }
  // The places of everybody, by whose base is clearly nearer.
  sides() {
    if (this.sides_) return this.sides_
    const mid = [1, 2].map(t => { const l = this.map.starts[t]; return [0, 2].map(i => l.reduce((n, s) => n + s[i], 0) / l.length) }), off = (s, m) => Math.hypot(s[0] - m[0], s[2] - m[1])
    return this.sides_ = [[], [0, 1], [1, 0]].map(o => o.length ? this.map.starts[0].filter(s => off(s, mid[o[0]]) < off(s, mid[o[1]]) * .7) : o)
  }

  // Where one looks at first: toward the middle, but not at a wall.
  ahead(x, y, z) {
    const to = Math.atan2(x, z), see = a => Math.min(11, this.world.ray(x, y + 1.6, z, -Math.sin(a), 0, -Math.cos(a), 11))
    let best = to, top = -1
    for (const o of [0, .35, -.35, .7, -.7, 1.05, -1.05, 1.4, -1.4]) { const v = Math.min(see(to + o - .12), see(to + o + .12)) - Math.abs(o) * 2.5; if (v > top) { top = v; best = to + o } }
    return best
  }
  spawn(p) {
    const [x, y, z] = this.start(p)
    this.place(p, x, y, z, this.ahead(x, y, z))
    p.life++
    p.goes = null
    p.brain?.reset()
    this.say({ e: 'spawn', p: p.id, x, y, z, yaw: p.yaw, life: p.life, kit: p.kit, rank: p.rank })
  }

  // want: what the one who plays here wants. More of them (here) bring their own.
  step(want) {
    this.common()
    for (const p of this.soldiers) {
      if (!p.alive) { if (!this.over && (p.back -= STEP) <= 0 && !p.away && this.lets(p)) this.spawn(p); continue }
      if (p === this.me) this.act(p, want)
      else if (p.here) this.act(p, p.want || STILL)
      else if (p.zed && !p.turned) { /* see zeds.js */ }
      else if (p.brain) this.act(p, p.brain.think(this))
      else if (p.link) { p.carry?.(p, this.world); p.safe = Math.max(0, p.safe - STEP); if (p.y < this.map.drowned) this.drown(p) }
      if (p.alive && !p.zed && p.hp < this.heals && this.time - p.hurtAt > this.healing.after) p.hp = Math.min(this.heals, p.hp + this.healing.rate * STEP)
      if (p.link || p.brain || p.here || p === this.me) { p.past.push({ t: this.time, x: p.x, y: p.y, z: p.z, low: p.low }); if (p.past.length > BACK) p.past.shift() }
    }
    this.nades = this.nades.filter(n => n.left > 0 && n.y > this.map.sea || (n.left <= 0 && this.boom(n), false))
    for (const k of this.packs) {
      for (const p of this.soldiers) if (p.alive && !p.zed && !k.away && !k.gun && Math.hypot(p.x - k.x, p.z - k.z) < 1.1 && Math.abs(p.y - k.y) < 1.4 && this.time > k.from) {
        this.take(p, k)
        this.say({ e: 'took', id: k.id, p: p.id, big: k.big || 0, ...k.what && { what: k.what } })
        if (k.big) { k.from = this.time + CRATE; k.away = true } else k.gone = true
        break
      }
      if (k.away && this.time > k.from) { k.away = false; this.say({ e: 'pack', id: k.id, x: k.x, y: k.y, z: k.z, big: 1 }) }
      if (this.time > k.until && !k.gone) { k.gone = true; this.say({ e: 'took', id: k.id, p: 0 }) }
    }
    this.packs = this.packs.filter(k => !k.gone)
    if (this.mode === 'hold' && !this.over) this.hold()
    if (!this.over && this.limit && this.time >= this.limit) this.finish()
  }

  // Whether someone may come in now.
  lets() { return true }

  grab(p, k) { grab(this, p, k) }
  // A pack that a fallen one left: bullets, a grenade, some health.
  take(p, k) {
    p.hp = k.big ? 150 : Math.max(p.hp, Math.min(100, p.hp + 30))
    refill(p, this.mode, k.big, this.arms)
  }
  lands(p, v) { this.hurt(p, (v - HARD) * 11, p, 'fall', false) }

  // at: the time that the shooter's picture was from.
  shoot(p, w, o, dirs, at) {
    const ends = [], hits = new Map(), max = w.limit || 220
    p.safe = 0
    if (w.lob) {
      const [d] = dirs, n = this.toss(p, [0, 1, 2].map(i => o[i] + d[i] * .45 - (i === 1 ? .06 : 0)), d.map(v => v * w.lob), 0, true)
      Object.assign(n, { left: 4, radius: w.radius, dmg: w.dmg, w: w.key })
      this.say({ e: 'shot', p: p.id, w: w.key, o, h: ends }); this.noise(p, 60)
      return
    }
    for (const d of dirs) {
      const far = this.world.ray(...o, ...d, max), m = this.meets(p, o, d, far, at), t = m ? m.t : far
      ends.push([o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t, m ? 2 : far < max ? 1 : 0])
      if (!m) continue
      const h = hits.get(m.p) || { sum: 0, head: false }
      h.sum += damage(w, m.t) * (m.head ? w.head : m.low ? .8 : 1) * this.soft(m.p, m.head, w)
      h.head ||= m.head
      hits.set(m.p, h)
    }
    this.say({ e: 'shot', p: p.id, w: w.key, o, h: ends })
    this.noise(p, w.hush || (w.key === 'wasp' ? 38 : 60))
    for (const [q, h] of hits) this.hurt(q, h.sum, p, w.key, h.head)
  }

  stab(p, w, at) {
    const o = [p.x, p.y + eye(p), p.z]
    let best = null, near = 9
    for (const q of this.soldiers) {
      if (!q.alive || !this.foes(p, q)) continue
      const s = at === undefined ? q : past(q, at), dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz), v = ahead(p.yaw, 0)
      if (d > w.reach || Math.abs(s.y - p.y) > 1.5 || d > .5 && (dx * v[0] + dz * v[2]) / d < .75 || d > near) continue
      if (!this.world.sees(...o, s.x, s.y + 1.1, s.z)) continue
      near = d; best = q
    }
    p.safe = 0
    this.say({ e: 'stab', p: p.id, hit: best ? best.id : 0 })
    if (!best) return
    const a = ahead(best.yaw, 0), b = ahead(p.yaw, 0)
    if (p.turned) { this.hurt(best, w.dmg, p, 'claw', false); return }
    this.hurt(best, best.zed ? w.dmg * 1.5 : a[0] * b[0] + a[2] * b[2] > .4 ? 150 : w.dmg, p, 'knife', false)
  }

  // snap: goes off at the first thing it meets.
  toss(p, o, v, acid = 0, snap = false) {
    p.safe = 0
    const n = { id: ++this.nadeId, by: p.id, x: o[0], y: o[1], z: o[2], vx: v[0], vy: v[1], vz: v[2], left: NADE.fuse, acid, snap }
    this.nades.push(n)
    this.say({ e: 'nade', id: n.id, p: p.id, o, v, left: n.left, ...acid && { acid }, ...snap && { snap } })
    return n
  }

  boom(n) {
    this.say({ e: 'boom', id: n.id, x: n.x, y: n.y, z: n.z, ...n.radius && !n.w && (n.big ? { big: 1 } : { acid: n.acid || 1 }) })
    if (n.acid === 2) webs(this.soldiers, n)
    const by = this.find(n.by), R = n.radius || NADE.radius
    for (const p of this.soldiers) {
      if (!p.alive || p !== by && by && !this.foes(by, p) || p === by && p.zed) continue
      const d = Math.hypot(p.x - n.x, p.y + .9 - n.y, p.z - n.z)
      if (d > R || !this.world.sees(n.x, n.y + .15, n.z, p.x, p.y + 1, p.z) && !this.world.sees(n.x, n.y + .15, n.z, p.x, p.y + 1.6, p.z)) continue
      this.hurt(p, (n.dmg || NADE.dmg) * (1 - d / R) ** .8 * (p === by ? .6 : 1), by || p, n.w || (n.big ? 'bomb' : 'nade'), false)
    }
  }

  // Bots hear this.
  noise(p, far) { for (const q of this.soldiers) if (q.brain && q.alive && this.foes(p, q)) q.brain.hears(p, far) }

  hurt(p, sum, by, w, head) {
    if (!p.alive || p.safe > 0 || this.over) return
    const had = p.hp
    p.hp -= sum
    p.hurtAt = this.time
    p.brain?.struck(by, head)
    this.say({ e: 'hurt', p: p.id, by: by.id, d: Math.round(Math.min(had, sum)), hp: Math.max(0, Math.ceil(p.hp)), head })
    if (p.hp <= 0) this.fall(p, by, w, head)
  }
  drown(p) { if (p.alive && this.map.dry) this.fall(p, p, 'fall', false); else if (p.alive) { this.say({ e: 'splash', x: p.x, z: p.z }); this.fall(p, p, 'sea', false) } }

  // What it is for the count of both.
  falls(p, by, head) {
    p.alive = false
    p.hp = 0
    p.back = RESPAWN
    p.deaths++
    p.row = p.multi = 0
    if (by !== p) {
      by.frags++
      by.row++
      if (head) by.heads++
      by.multi = this.time - by.killAt < 4 ? by.multi + 1 : 1
      by.killAt = this.time
    }
  }
  // What someone leaves behind.
  left(p, w) {
    if (w === 'sea') return
    const y = this.world.under(p.x, p.y, p.z, .1)
    if (y <= this.map.drowned) return
    const k = { id: ++this.packId, x: p.x, y, z: p.z, from: this.time + .3, until: this.time + 20 }
    this.packs.push(k)
    this.say({ e: 'pack', id: k.id, x: k.x, y, z: k.z })
  }
  tells(p, by, w, head, up = 0) { this.say({ e: 'kill', p: p.id, by: by.id, w, head, row: by.row, multi: by.multi, list: this.tally(), score: this.score.slice(), up }) }
  fall(p, by, w, head) {
    this.falls(p, by, head)
    if (by !== p) { if (this.mode === 'tdm') this.score[by.team]++ } else if (this.mode !== 'race') { p.frags--; if (this.mode === 'tdm') this.score[p.team] = Math.max(0, this.score[p.team] - 1) }
    let up = false
    if (this.mode === 'race') {
      if (by !== p && w === RACE[by.rank]) { by.rank++; up = by.rank < RACE.length }
      else if (by !== p && w === 'knife' && p.rank > 0) p.rank--
    } else this.left(p, w)
    this.tells(p, by, w, head, up ? by.rank : 0)
    if (up && by.alive) this.arm(by)
    const top = !this.rules.kills ? 0 : this.rules.teams ? Math.max(...this.score) : by.frags
    if (this.mode === 'race' ? by.rank >= RACE.length : top >= this.goal) this.finish(by)
  }

  tally() { return this.soldiers.filter(p => !p.zed || p.turned).map(p => [p.id, p.frags, p.deaths, p.rank]) }

  finish(by) {
    if (this.over) return
    if (this.rules.teams) this.over = { team: this.score[1] === this.score[2] ? 0 : this.score[1] > this.score[2] ? 1 : 2 }
    else { const l = ranking(this); this.over = { p: by?.id ?? (l.length > 1 && l[0].frags === l[1].frags ? 0 : l[0]?.id) } }
    this.say({ e: 'over', ...this.over, list: this.tally(), score: this.score.slice() })
  }
}

export function refill(p, mode, big, arms) {
  for (const g of p.guns) { const w = WEAPONS[g.key]; if (!w.melee) g.spare = Math.min(w.spare, g.spare + w.mag * (big ? 9 : 2)) }
  if (mode !== 'race' && (ARMS[arms] || ARMS.all).nades) p.nades = Math.min(NADE.count, p.nades + (big ? 2 : 1))
}
export const ranking = g => g.soldiers.filter(p => !p.zed || p.turned).toSorted((a, b) => g.mode === 'race' && b.rank - a.rank || g.mode === 'one' && a.deaths - b.deaths || b.frags - a.frags || a.deaths - b.deaths || a.id - b.id)
// What the others have to know about someone once.
export const sheet = p => ({ id: p.id, name: p.name, bot: p.bot, team: p.team, look: p.look, kit: p.kit, ...p.zed && { zed: p.zed, size: p.size }, ...p.turned && { turned: true, most: p.most } })
export { MOST, KEPT, RESPAWN }
