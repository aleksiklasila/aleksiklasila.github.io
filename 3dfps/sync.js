// The same match on several phones. The host's is the real one: it tells what
// happened and where everyone is. Guests move themselves without waiting for an
// answer, and see the others a moment late, so that they move evenly: a tenth of
// a second, or more where messages come unevenly.
// With every shot goes the time of the picture that it was aimed at, and the
// host looks where the others were then.
import { webs } from './giants.js'
import { highOf } from './zeds.js'
import { Field, sheet, refill, RESPAWN } from './sim.js'
import { WEAPONS, NADE, PRIMARY, SIDE, RACE, given } from './weapons.js'
import { MODES, STEP, TAU, clamp, turn } from './shared.js'
import { fly, tall, LEDGE } from './physics.js'
import { Flow } from './flow.js'
import { near, grab, swaps } from './rack.js'
import { gives } from './horde.js'
import { GUEST } from './modes.js'

export const EVERY = 3
// PART: what fits into one packet. AHEAD: how long someone goes on without news.
const PART = 1100, AHEAD = .25, KEYS = Object.keys(WEAPONS)
const ALIVE = 1, LOW = 2, RUNS = 4, GROUND = 8, AIMS = 16, LOADS = 32, CLIMBS = 64, SAFE = 128
const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000
const TOLD = new Set(['shot', 'stab', 'nade', 'boom', 'splash', 'hurt', 'kill', 'spawn', 'pack', 'took', 'join', 'leave', 'over', 'hold', 'round', 'stage', 'lift', 'hush', 'claw', 'enter', 'roar', 'slam', 'quake', 'spit', 'phase', 'bomb', 'turn', 'flag', 'point', 'tag', 'hill'])

// ---- the host

const flags = p => p.alive * ALIVE + (p.low > .5) * LOW + !!p.running * RUNS + !!p.ground * GROUND + (p.aim > .5) * AIMS + (p.load > 0 || !!p.loads) * LOADS + !!p.climbs * CLIMBS + (p.safe > 0) * SAFE
const c = (v, k) => Math.round(v * k)
const row = p => [p.id, c(p.x, 100), c(p.y, 100), c(p.z, 100), c(p.yaw % TAU, 1000), c(p.pitch, 1000), flags(p), Math.ceil(p.hp), KEYS.indexOf(p.guns[p.held]?.key || 'mako'), c(p.vx, 10), c(p.vz, 10)]
const open = ([id, x, y, z, yaw, pitch, f, hp, gun, vx, vz]) => ({ id, x: x / 100, y: y / 100, z: z / 100, yaw: yaw / 1000, pitch: pitch / 1000, f, hp, gun, vx: vx / 10, vz: vz / 10 })

// What only this mode has.
const tells = g => g.told ? { h: g.told() } : {}
// Where all are, in parts that each count without the others: a message that is
// larger than a packet is lost when any piece of it is.
export function states(g, most = PART) {
  const k = r3(g.time), list = [], more = JSON.stringify({ ...g.mode === 'hold' && { z: g.score }, ...tells(g) }).slice(1, -1)
  let t = `{"t":"s","k":${k}${more && ','}${more},"p":[`, n = 0
  for (const p of g.soldiers) {
    const r = JSON.stringify(row(p))
    if (n && t.length + r.length + 3 > most) { list.push(t + ']}'); t = `{"t":"s","k":${k},"p":[`; n = 0 }
    t += (n++ ? ',' : '') + r
  }
  return [...list, t + ']}']
}
export const state = g => states(g, Infinity)[0]

// you: the soldier of that guest, or a list when there are more at one screen.
export function welcome(g, you) {
  const [first, ...also] = [].concat(you)
  return JSON.stringify({
    ...tells(g), arms: g.arms,
    t: 'start', site: g.map.site, seed: g.map.seed, time: g.map.time, holds: g.holds, mode: g.mode, goal: g.goal, limit: g.limit, k: r3(g.time), you: first, also, all: g.soldiers.map(p => ({ ...sheet(p), life: p.life, rank: p.rank })), p: g.soldiers.map(row),
    list: g.tally(), score: g.score, places: g.map.places_, homes: g.map.homes_, sites: g.map.sites_, packs: g.packs.filter(k => !k.away).map(({ id, x, y, z, big, what, gun, mag, spare, rack }) => ({ id, x, y, z, big, what, gun, mag, spare, rack })), over: g.over
  })
}

// What happened since the last time, for one of the guests.
export function told(events, ids) {
  const own = [].concat(ids)
  const l = events.filter(e => TOLD.has(e.e) && !((e.e === 'shot' || e.e === 'stab') && own.includes(e.p)))
  return l.length ? JSON.stringify({ t: 'e', l }, (k, v) => typeof v === 'number' ? r3(v) : v) : null
}

const num = v => typeof v === 'number' && Number.isFinite(v)
const three = v => Array.isArray(v) && v.length === 3 && v.every(num)
export const kitOf = k => [PRIMARY.includes(k?.[0]) ? k[0] : 'mako', SIDE.includes(k?.[1]) ? k[1] : 'stub']
export const infoOf = m => ({ name: String(m.name || 'Guest').replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 12).trim() || 'Guest', kit: kitOf(m.kit), team: [1, 2].includes(m.team) ? m.team : 0, look: (m.look | 0) & 7 })

// All who sit at the screen of a guest: the first, and who plays with them.
export const partyOf = m => [infoOf(m), ...(Array.isArray(m.with) ? m.with.slice(0, 3) : []).map(o => ({ ...infoOf(o || {}), side: o?.side === 'other' ? 'other' : 'same' }))]

// A message from a guest about their own soldier. Nothing in it is trusted to
// make sense.
export function heard(g, p, m, now = performance.now() / 1000) {
  if (m.t === 'kit') { p.kit = kitOf(m.kit); return }
  if (!p.alive || m.life !== p.life || g.over) return
  if (m.t === 'u') {
    if (![m.x, m.y, m.z, m.vx, m.vy, m.vz, m.a, m.b].every(num) || Math.abs(m.x) > 200 || Math.abs(m.z) > 200 || m.y > 60) return
    if (m.n <= (p.heardOf || 0) && m.n > (p.heardOf || 0) - 600) return
    p.heardOf = m.n
    // One that took longer than the others tells of a place that is left by now.
    const late = num(m.c) ? (p.flow ??= new Flow()).heard(m.c, now) : 0
    p.goes = { x: m.x, y: m.y, z: m.z, for: 0 }
    p.vx = clamp(m.vx, -12, 12); p.vy = clamp(m.vy, -25, 12); p.vz = clamp(m.vz, -12, 12)
    p.yaw = m.a; p.pitch = clamp(m.b, -1.6, 1.6)
    p.low = m.f & LOW ? 1 : 0; p.running = !!(m.f & RUNS); p.ground = !!(m.f & GROUND); p.aim = m.f & AIMS ? 1 : 0; p.loads = !!(m.f & LOADS); p.climbs = !!(m.f & CLIMBS)
    const key = KEYS[m.g], i = p.guns.findIndex(q => q.key === key)
    if (i >= 0) p.held = i
    for (let t = Math.min(late, AHEAD); t > STEP / 2; t -= STEP) onward(g.world, p)
    // Far off is not walked to, but jumped to.
    const { x, y, z } = p.goes
    if (Math.hypot(x - p.x, y - p.y, z - p.z) > 3) { p.x = x; p.y = y; p.z = z }
    return
  }
  const by = o => three(o) && Math.hypot(o[0] - p.x, o[1] - p.y - 1.5, o[2] - p.z) < 4, at = num(m.k) ? clamp(m.k, g.time - .95, g.time) : g.time
  if (m.t === 'l') { if (num(m.v)) g.lands(p, clamp(m.v, 0, 21)); return }
  if (m.t === 'f') {
    const w = WEAPONS[m.w]
    if (!w || w.melee || !p.guns.some(q => q.key === m.w) || !by(m.o) || !Array.isArray(m.d) || m.d.length !== w.pellets || !m.d.every(three)) return
    // Not faster than the gun can, but shots may arrive in a bunch.
    p.credit = Math.min(8, (p.credit ?? 8) + (g.time - (p.creditAt ?? 0)) * w.rpm / 60 * 1.15)
    p.creditAt = g.time
    if (p.credit < 1) return
    p.credit--
    p.shots++; p.shotAt = g.time
    g.shoot(p, w, m.o, m.d.map(d => { const l = Math.hypot(...d) || 1; return d.map(v => v / l) }), at)
  } else if (m.t === 'g') {
    const k = near(g, p), q = p.guns[p.held], w = WEAPONS[q.key]
    if (!k || k.id !== m.id) return
    // Only the guest knows what is left in it.
    if (!w.melee && num(m.a) && num(m.b)) { q.mag = clamp(m.a | 0, 0, w.mag); q.spare = clamp(m.b | 0, 0, w.spare) }
    grab(g, p, k)
  } else if (m.t === 'n') {
    if (!by(m.o) || !three(m.v) || Math.hypot(...m.v) > NADE.speed + 12 || p.nades <= 0 || g.rules.bare) return
    p.nades--
    g.toss(p, m.o, m.v)
  } else if (m.t === 'm') {
    if (g.time - (p.stabAt || -9) < .45) return
    p.stabAt = g.time
    g.stab(p, p.turned ? WEAPONS.claws : WEAPONS.knife, at)
  }
}

// One step further the way they went, slower at the end. Not into walls, nor down
// from where they stand.
function onward(world, p) {
  const t = p.goes, h = tall(p), k = clamp((AHEAD - t.for) / .1, 0, 1)
  t.for += STEP
  if (!k) return
  const up = p.ground ? LEDGE : 0, free = (x, z) => world.free(x, t.y + up, z, h - up), dx = p.vx * STEP * k, dz = p.vz * STEP * k
  let { x, z } = t
  if (free(x + dx, z)) x += dx
  if (free(x, z + dz)) z += dz
  if (p.ground) {
    const y = world.under(x, t.y, z, LEDGE)
    if (y > t.y - LEDGE) { t.x = x; t.z = z; t.y = y }
    return
  }
  t.x = x; t.z = z
  const y = t.y + p.vy * STEP * k
  if (p.vy > 0) { if (world.free(x, y, z, h)) t.y = y } else t.y = Math.max(y, Math.min(t.y, world.under(x, t.y, z)))
  if (!p.climbs) p.vy = Math.max(-21, p.vy - 19 * STEP * k)
}
// The host moves the soldiers of guests on between two messages. What was wrong
// about it goes away little by little.
export function carry(p, world) {
  const t = p.goes
  if (!t || !p.alive) return
  const was = { ...t }
  onward(world, p)
  const off = Math.hypot(p.x - was.x, p.y - was.y, p.z - was.z), left = 1 - Math.min(.15, .1 / (off || 1))
  for (const k of ['x', 'y', 'z']) p[k] = t[k] + (p[k] - was[k]) * left
}

// ---- a guest

export class Mirror extends Field {
  // map: the same one that the host has, from prepare().
  constructor(m, send, quick, map) {
    super({ map, site: m.site, seed: m.seed, mode: MODES[m.mode] ? m.mode : 'ffa', goal: m.goal, limit: m.limit, arms: m.arms })
    // Where the places are, by ways that only the host knows.
    for (const k of ['places', 'homes', 'sites']) if (m[k]) this.map[k + '_'] = m[k]
    this.guest = GUEST[this.mode]
    this.guest?.start?.(this)
    this.send = send
    this.quick = quick
    this.time = m.k
    this.flow = new Flow()
    this.seen = m.k - this.flow.late
    this.newest = -1
    this.count = 0
    for (const s of m.all) { const p = this.enter(s); p.life = s.life; p.rank = s.rank }
    this.me = this.find(m.you)
    this.mine = [m.you, ...Array.isArray(m.also) ? m.also : []].map(id => this.find(id)).filter(Boolean)
    this.mine.forEach((p, i) => { p.here = true; p.seat = i })
    this.score = m.score
    this.holds = m.holds || 0
    this.count_(m.list)
    this.packs = m.packs
    this.over = m.over
    if (m.h) this.guest?.hears(this, m.h)
    this.hear({ t: 's', k: m.k, p: m.p })
    // That may be old by now, as the map had to be built first.
    this.flow = new Flow(); this.newest = -1
    // Who is in already does not hear of their start any more.
    for (const p of this.mine) { const r = m.p.map(open).find(r => r.id === p.id); if (r && r.f & ALIVE) { this.place(p, r.x, r.y, r.z, r.yaw); p.hp = r.hp } }
  }

  enter(s) {
    const p = this.soldier(s.id, { name: String(s.name).slice(0, 16), bot: s.bot, zed: s.zed, size: s.size, team: s.team, kit: kitOf(s.kit), look: s.look })
    this.soldiers.push(p)
    p.turned = !!s.turned; if (s.most) p.most = s.most
    if (s.zed) { p.high = highOf(p); this.arm(p); return p }
    p.guns = given(this.arms, p.kit).map(key => ({ key, mag: WEAPONS[key].mag, spare: WEAPONS[key].spare }))
    return p
  }
  count_(l) { for (const [id, f, d, r] of l) { const p = this.find(id); if (p) { p.frags = f; p.deaths = d; p.rank = r } } }

  hear(m) {
    if (m.t === 's') {
      const now = performance.now() / 1000
      // All parts of one left at the same time.
      if (m.k > this.newest) {
        this.newest = m.k
        this.flow.heard(m.k, now)
        if (m.z) this.score = m.z
      } else if (m.k < this.newest - 1) return
      if (m.h && !(m.k < this.told_)) { this.told_ = m.k; this.guest?.hears(this, m.h) }
      for (const l of m.p) {
        const r = open(l), p = this.find(r.id)
        if (!p) continue
        if (!(m.k <= p.toldAt)) {
          p.toldAt = m.k
          if (!p.here || p.alive) p.hp = r.hp
          if (p.here) p.safe = r.f & SAFE ? Math.max(p.safe, .1) : 0
        }
        if (!p.here) { (p.come ??= []).push({ k: m.k, ...r }); if (p.come.length > 60) p.come.shift() }
      }
    } else if (m.t === 'e') for (const e of m.l) this.happened(e)
  }

  happened(e) {
    const p = this.find(e.p)
    if (e.e === 'join') { if (!p) this.enter(e.info) }
    else if (e.e === 'leave') this.soldiers = this.soldiers.filter(q => q !== p)
    else if (e.e === 'spawn' && p) {
      p.life = e.life; p.rank = e.rank; p.kit = kitOf(e.kit)
      this.place(p, e.x, e.y, e.z, e.yaw)
      p.ox = e.x; p.oy = e.y; p.oz = e.z; p.from = e.life
      // Until there is news of this life.
      p.fresh = this.time; p.fell_ = false
      p.trail = []; p.come = []; p.slips = null
    } else if (e.e === 'hurt' && p) p.hp = e.hp
    else if (e.e === 'kill' && p) {
      p.alive = false; p.fell_ = true; p.fresh = null; p.hp = 0; p.back = this.rules.horde || this.rules.rounds ? Infinity : RESPAWN
      const by = this.find(e.by)
      this.count_(e.list)
      this.score = e.score
      if (e.up && by?.here && by.alive) this.arm(by)
    } else if (e.e === 'pack') this.packs.push({ id: e.id, x: e.x, y: e.y, z: e.z, big: e.big, what: e.what, gun: e.gun, mag: e.mag, spare: e.spare, rack: e.rack })
    else if (e.e === 'hold') this.holds = e.t
    else if (e.e === 'took') { this.packs = this.packs.filter(k => k.id !== e.id); if (p?.here && e.gun) swaps(p, e); else if (p?.here) e.what ? gives(p, e.what) : refill(p, this.mode, e.big, this.arms) }
    else if (e.e === 'nade') { const n = { id: e.id, by: e.p, x: e.o[0], y: e.o[1], z: e.o[2], vx: e.v[0], vy: e.v[1], vz: e.v[2], left: e.left, acid: e.acid, snap: e.snap }; for (let t = 0; t < this.time - this.seen && t < .35; t += STEP) fly(this.world, n, STEP); this.nades.push(n) }
    else if (e.e === 'boom') { this.nades = this.nades.filter(n => n.id !== e.id); if (e.acid === 2) webs(this.mine, e) }
    else if (e.e === 'over') { this.over = { team: e.team, p: e.p }; this.score = e.score; this.count_(e.list) }
    this.guest?.happened(this, e)
    if (e.e === 'shot' && p) { p.shots++; p.shotAt = this.time }
    this.say(e)
  }

  // Everyone else, as they were a moment ago. Once per frame.
  look() {
    if (this.flow.best === null) return
    const own = performance.now() / 1000, now = own + this.flow.best, t = this.flow.at(own), dt = clamp(t - this.seen, 0, .1)
    this.seen = t
    this.time += clamp(now - this.time, -.05, .05)
    for (const p of this.soldiers) {
      if (p.here) continue
      const l = p.trail ??= []
      if (p.come?.length) {
        // Where they would be without the news, which then goes over into it.
        const was = l.length ? along(l, t) : null
        for (const r of p.come) { let i = l.length; while (i && l[i - 1].k > r.k) i--; if (l[i - 1]?.k !== r.k) l.splice(i, 0, r) }
        p.come.length = 0
        if (was) {
          const is = along(l, t), s = p.slips ??= { x: 0, y: 0, z: 0 }
          for (const k of ['x', 'y', 'z']) s[k] += was[k] - is[k]
          if (Math.hypot(s.x, s.y, s.z) > 3) p.slips = null
        }
      }
      while (l.length > 1 && l[1].k <= t) l.shift()
      if (!l.length) continue
      const q = l[0]
      // What is still from before the start does not count.
      if (p.fresh != null) { if (!(q.f & ALIVE) && this.time - p.fresh < 1) continue; p.fresh = null }
      const a = along(l, t), s = p.slips
      if (s) for (const k of ['x', 'y', 'z']) { s[k] *= Math.exp(-dt * 9); a[k] += s[k] }
      p.ox = p.x = a.x; p.oy = p.y = a.y; p.oz = p.z = a.z
      p.yaw = a.yaw; p.pitch = a.pitch
      p.vx = a.vx; p.vz = a.vz
      const { f } = q
      // Who has just fallen does not get up again, because the picture is late.
      if (!(f & ALIVE)) p.fell_ = false
      p.alive = !p.fell_ && !!(f & ALIVE)
      if (p.alive && !p.life) p.life = 1
      p.low = clamp(p.low + (f & LOW ? .12 : -.12), 0, 1); p.running = !!(f & RUNS); p.ground = !!(f & GROUND); p.aim = f & AIMS ? 1 : 0; p.load = f & LOADS ? 1 : 0; p.climbs = !!(f & CLIMBS)
      if (p.zed) continue
      const g = p.guns.findIndex(o => o.key === KEYS[q.gun])
      if (g >= 0) p.held = g; else if (KEYS[q.gun]) { p.guns = [{ key: KEYS[q.gun], mag: 1, spare: 0 }]; p.held = 0 }
    }
  }

  step(want) {
    this.common()
    this.guest?.step?.(this)
    this.nades = this.nades.filter(n => n.left > -1)
    this.count++
    for (const p of this.mine) this.own(p, p === this.me ? want : p.want || want)
  }
  // Which of those at this screen it is about.
  tell(p, m, quick) { (quick ? this.quick : this.send)(JSON.stringify(p.seat ? { ...m, s: p.seat } : m)) }
  own(p, want) {
    if (!p.alive) { p.back -= STEP; return }
    p.hurtAt ??= 0
    this.act(p, want)
    if (this.count % 2 === 0) this.tell(p, { t: 'u', n: this.count, life: p.life, x: r3(p.x), y: r3(p.y), z: r3(p.z), vx: r2(p.vx), vy: r2(p.vy), vz: r2(p.vz), a: r3(p.yaw), b: r3(p.pitch), f: flags(p), g: KEYS.indexOf(p.guns[p.held].key), c: r3(performance.now() / 1000) }, true)
  }

  // Shown at once, but whether it hit is for the host to say.
  shoot(p, w, o, dirs) {
    this.tell(p, { t: 'f', life: p.life, w: w.key, o: o.map(r3), d: dirs.map(d => d.map(v => Math.round(v * 1e5) / 1e5)), k: r3(this.seen) })
    this.say({ e: 'shot', p: p.id, w: w.key, o, h: w.lob ? [] : dirs.map(d => {
      const max = w.limit || 220, far = this.world.ray(...o, ...d, max), m = this.meets(p, o, d, far), t = m ? m.t : far
      return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t, m ? 2 : far < max ? 1 : 0]
    }) })
  }
  stab(p) { this.tell(p, { t: 'm', life: p.life, k: r3(this.seen) }); this.say({ e: 'stab', p: p.id, hit: 0 }) }
  toss(p, o, v) { this.tell(p, { t: 'n', life: p.life, o: o.map(r3), v: v.map(r3) }) }
  drown() { }
  grab(p, k) { const q = p.guns[p.held]; if (this.time > (p.asked_ || 0)) { p.asked_ = this.time + .5; this.tell(p, { t: 'g', life: p.life, id: k.id, a: q.mag, b: q.spare }) } }
  lands(p, v) { this.tell(p, { t: 'l', life: p.life, v: r2(v) }) }
}

// Where someone was at a time, by the places that are known: between two of them,
// or a little further than the last one, ever slower.
function along(l, t) {
  let i = l.length - 1
  while (i > 0 && l[i].k > t) i--
  const a = l[i], b = l[i + 1]
  if (!b) { const far = a.f & ALIVE && t > a.k ? .12 * (1 - Math.exp((a.k - t) / .12)) : 0; return { ...a, x: a.x + a.vx * far, z: a.z + a.vz * far } }
  // A new life does not slide over from where the last one ended.
  const k = clamp((t - a.k) / (b.k - a.k), 0, 1), u = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) > Math.max(3, 12 * (b.k - a.k)) ? 1 : k
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u, yaw: a.yaw + turn(a.yaw, b.yaw) * k, pitch: a.pitch + (b.pitch - a.pitch) * k, vx: b.vx, vz: b.vz }
}
