// The same match on several phones. The host's is the real one: it tells what
// happened and where everyone is. Guests move themselves without waiting for an
// answer, and see the others a tenth of a second late, so that they move evenly.
// With every shot goes the time of the picture that it was aimed at, and the
// host looks where the others were then.
import { webs } from './giants.js'
import { highOf } from './zeds.js'
import { Field, sheet, refill, RESPAWN } from './sim.js'
import { WEAPONS, NADE, PRIMARY, SIDE, RACE, given } from './weapons.js'
import { MODES, STEP, clamp, turn, ahead } from './shared.js'
import { fly } from './physics.js'
import { near, grab, swaps } from './rack.js'
import { gives } from './horde.js'
import { GUEST } from './modes.js'

export const EVERY = 3
const LATE = .1, KEYS = Object.keys(WEAPONS)
const ALIVE = 1, LOW = 2, RUNS = 4, GROUND = 8, AIMS = 16, LOADS = 32, CLIMBS = 64, SAFE = 128
const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000
const TOLD = new Set(['shot', 'stab', 'nade', 'boom', 'splash', 'hurt', 'kill', 'spawn', 'pack', 'took', 'join', 'leave', 'over', 'hold', 'round', 'stage', 'lift', 'hush', 'claw', 'enter', 'roar', 'slam', 'quake', 'spit', 'phase', 'bomb', 'turn', 'flag', 'point', 'tag', 'hill'])

// ---- the host

const flags = p => p.alive * ALIVE + (p.low > .5) * LOW + !!p.running * RUNS + !!p.ground * GROUND + (p.aim > .5) * AIMS + (p.load > 0 || !!p.loads) * LOADS + !!p.climbs * CLIMBS + (p.safe > 0) * SAFE
const row = p => [p.id, r2(p.x), r2(p.y), r2(p.z), r3(p.yaw), r3(p.pitch), flags(p), Math.ceil(p.hp), KEYS.indexOf(p.guns[p.held]?.key || 'mako'), r2(p.vx), r2(p.vz)]

// What only this mode has.
const tells = g => g.told ? { h: g.told() } : {}
export const state = g => JSON.stringify({ t: 's', k: r3(g.time), p: g.soldiers.map(row), ...g.mode === 'hold' && { z: g.score }, ...tells(g) })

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
export function heard(g, p, m) {
  if (m.t === 'kit') { p.kit = kitOf(m.kit); return }
  if (!p.alive || m.life !== p.life || g.over) return
  if (m.t === 'u') {
    if (![m.x, m.y, m.z, m.vx, m.vy, m.vz, m.a, m.b].every(num) || Math.abs(m.x) > 200 || Math.abs(m.z) > 200 || m.y > 60) return
    if (m.n <= (p.heardOf || 0) && m.n > (p.heardOf || 0) - 600) return
    p.heardOf = m.n
    p.goes = { x: m.x, y: m.y, z: m.z }
    // Far off is not walked to, but jumped to.
    if (Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z) > 3) Object.assign(p, p.goes)
    p.vx = clamp(m.vx, -12, 12); p.vy = clamp(m.vy, -25, 12); p.vz = clamp(m.vz, -12, 12)
    p.yaw = m.a; p.pitch = clamp(m.b, -1.6, 1.6)
    p.low = m.f & LOW ? 1 : 0; p.running = !!(m.f & RUNS); p.ground = !!(m.f & GROUND); p.aim = m.f & AIMS ? 1 : 0; p.loads = !!(m.f & LOADS); p.climbs = !!(m.f & CLIMBS)
    const key = KEYS[m.g], i = p.guns.findIndex(q => q.key === key)
    if (i >= 0) p.held = i
    return
  }
  const by = o => three(o) && Math.hypot(o[0] - p.x, o[1] - p.y - 1.5, o[2] - p.z) < 4, at = num(m.k) ? clamp(m.k, g.time - .6, g.time) : g.time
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

// The host moves the soldiers of guests on between two messages.
export function carry(p) {
  const t = p.goes
  if (!t || !p.alive) return
  t.x += p.vx * STEP; t.z += p.vz * STEP
  if (!p.ground) t.y += p.vy * STEP
  for (const k of ['x', 'y', 'z']) p[k] += (t[k] - p[k]) * .3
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
    this.seen = m.k - LATE
    this.gap = null
    this.shots = []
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
    // Who is in already does not hear of their start any more.
    for (const p of this.mine) { const r = m.p.find(r => r[0] === p.id); if (r && r[6] & ALIVE) { this.place(p, r[1], r[2], r[3], r[4]); p.hp = r[7] } }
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
      if (this.shots.length && m.k <= this.shots[this.shots.length - 1].k) return
      this.shots.push({ k: m.k, at: new Map(m.p.map(r => [r[0], r])) })
      if (this.shots.length > 40) this.shots.shift()
      // The clock of the host, by the messages that were the least late.
      const gap = m.k - performance.now() / 1000
      this.gap = this.gap === null ? gap : gap > this.gap ? this.gap + (gap - this.gap) * .3 : this.gap + (gap - this.gap) * .015
      if (m.z) this.score = m.z
      if (m.h) this.guest?.hears(this, m.h)
      for (const r of m.p) { const p = this.find(r[0]); if (p) { if (!p.here || p.alive) p.hp = r[7]; if (p.here) p.safe = r[6] & SAFE ? Math.max(p.safe, .1) : 0 } }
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
      p.fresh = this.time
    } else if (e.e === 'hurt' && p) p.hp = e.hp
    else if (e.e === 'kill' && p) {
      p.alive = false; p.hp = 0; p.back = this.rules.horde || this.rules.rounds ? Infinity : RESPAWN
      const by = this.find(e.by)
      this.count_(e.list)
      this.score = e.score
      if (e.up && by?.here && by.alive) this.arm(by)
    } else if (e.e === 'pack') this.packs.push({ id: e.id, x: e.x, y: e.y, z: e.z, big: e.big, what: e.what, gun: e.gun, mag: e.mag, spare: e.spare, rack: e.rack })
    else if (e.e === 'hold') this.holds = e.t
    else if (e.e === 'took') { this.packs = this.packs.filter(k => k.id !== e.id); if (p?.here && e.gun) swaps(p, e); else if (p?.here) e.what ? gives(p, e.what) : refill(p, this.mode, e.big, this.arms) }
    else if (e.e === 'nade') { const n = { id: e.id, by: e.p, x: e.o[0], y: e.o[1], z: e.o[2], vx: e.v[0], vy: e.v[1], vz: e.v[2], left: e.left, acid: e.acid, snap: e.snap }; for (let t = 0; t < LATE; t += STEP) fly(this.world, n, STEP); this.nades.push(n) }
    else if (e.e === 'boom') { this.nades = this.nades.filter(n => n.id !== e.id); if (e.acid === 2) webs(this.mine, e) }
    else if (e.e === 'over') { this.over = { team: e.team, p: e.p }; this.score = e.score; this.count_(e.list) }
    this.guest?.happened(this, e)
    if (e.e === 'shot' && p) { p.shots++; p.shotAt = this.time }
    this.say(e)
  }

  // Everyone else, as they were a tenth of a second ago. Once per frame.
  look() {
    if (this.gap === null) return
    const now = performance.now() / 1000 + this.gap, t = this.seen = now - LATE, l = this.shots
    this.time += clamp(now - this.time, -.05, .05)
    let i = l.length - 1
    while (i > 0 && l[i].k > t) i--
    const a = l[i], b = l[i + 1] || a, k = b === a ? 0 : clamp((t - a.k) / (b.k - a.k), 0, 1)
    for (const p of this.soldiers) {
      if (p.here) continue
      const q = a.at.get(p.id), s = b.at.get(p.id) || q
      if (!q) continue
      // A new life does not slide over from where the last one ended.
      const jump = Math.hypot(s[1] - q[1], s[2] - q[2], s[3] - q[3]) > 3, u = jump ? 1 : k, far = b === a ? clamp(t - a.k, 0, .12) : 0
      p.ox = p.x = q[1] + (s[1] - q[1]) * u + s[9] * far; p.oy = p.y = q[2] + (s[2] - q[2]) * u; p.oz = p.z = q[3] + (s[3] - q[3]) * u + s[10] * far
      p.yaw = q[4] + turn(q[4], s[4]) * u; p.pitch = q[5] + (s[5] - q[5]) * u
      p.vx = s[9]; p.vz = s[10]
      const f = q[6]
      if (this.time - (p.fresh ?? -9) > .3) p.alive = !!(f & ALIVE)
      if (p.alive && !p.life) p.life = 1
      p.low = clamp(p.low + (f & LOW ? .12 : -.12), 0, 1); p.running = !!(f & RUNS); p.ground = !!(f & GROUND); p.aim = f & AIMS ? 1 : 0; p.load = f & LOADS ? 1 : 0; p.climbs = !!(f & CLIMBS)
      if (p.zed) continue
      const g = p.guns.findIndex(o => o.key === KEYS[q[8]])
      if (g >= 0) p.held = g; else if (KEYS[q[8]]) { p.guns = [{ key: KEYS[q[8]], mag: 1, spare: 0 }]; p.held = 0 }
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
    if (this.count % 2 === 0) this.tell(p, { t: 'u', n: this.count, life: p.life, x: r3(p.x), y: r3(p.y), z: r3(p.z), vx: r2(p.vx), vy: r2(p.vy), vz: r2(p.vz), a: r3(p.yaw), b: r3(p.pitch), f: flags(p), g: KEYS.indexOf(p.guns[p.held].key) }, true)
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
