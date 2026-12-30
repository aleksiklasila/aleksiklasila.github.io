// The same round on several phones. The host's is the real one. It tells the
// others what changed (its log) and where everyone is. They run the visible
// part themselves, and move their own worm without waiting for an answer.
import { Game, CRATES } from './sim.js'
import { DEFS, WEAPONS } from './weapons.js'
import { LOOKS, fits } from './shared.js'
import { packCells, unpackCells } from './level.js'

export const EVERY = 3
const LAG = 6
const FIRE = 1, JUMP = 2, ROPE = 4, HOP = 8
export const PRESS = { jump: JUMP, rope: ROPE }
const whole = (v, k) => Math.round(v * k)
const who = (g, w) => w ? g.worms.indexOf(w) : -1

// ---- the host

const spec = w => [w.name, w.look, w.slots.map(s => s.key), +!!w.bot, w.team]
const row = (g, w) => {
  const r = w.rope, on = (k, n) => w[k] > 0 ? n : 0
  return [whole(w.x, 10), whole(w.y, 10), whole(w.vx, 100), whole(w.vy, 100), whole(w.aim, 100), Math.ceil(w.hp), w.dead, (w.ground > 0) + (w.safe > 0) * 2 + (w.flash > 0) * 4 + on('cold', 8) + on('speed', 16) + on('ghost', 32) + on('rapid', 64),
    Math.ceil(w.power / 60), Math.ceil(w.shield / 60), r ? [whole(r.x, 10), whole(r.y, 10), +r.on, whole(r.len, 10), who(g, r.worm)] : 0]
}
const tally = g => g.worms.map(w => [w.frags, w.deaths, w.lives, w.held, Math.round(w.dealt), +w.out, +w.gone])
const shot = (g, s) => [s.id, s.def.key, who(g, s.owner), ...[s.x, s.y, s.vx, s.vy].map(v => whole(v, 100) / 100)]

// Everything that someone needs to come in, also in the middle of a round.
export function welcome(g, you) {
  return JSON.stringify({
    t: 'start', w0: g.w, h0: g.h, rules: g.rules, teams: g.teams, mode: g.mode, goal: g.goal, seed: g.seed, theme: g.theme, cells: packCells(g.cells), first: g.first ? packCells(g.first) : 0, k: g.tick, you, worms: g.worms.map(spec), w: g.worms.map(w => row(g, w)), r: tally(g),
    crates: g.crates.map(c => [c.id, c.x, Math.round(c.y), c.kind]), shots: g.shots.map(s => [...shot(g, s), s.t, +s.still]), zone: g.zone ? [g.zone.x, g.zone.y] : 0, over: who(g, g.over)
  })
}
export const joined = (g, w) => g.log?.push(['j', ...spec(w)])

// What changed since the last time, the same for all, and then for each one
// how far its own input got and what is left in its clips.
export function news(g, links) {
  const r = JSON.stringify(tally(g)), same = r === g.told
  g.told = r
  const common = JSON.stringify({
    t: 's', k: g.tick, w: g.worms.map(w => row(g, w)), o: g.log.splice(0), p: g.shots.filter(s => s.def.big && (!s.still || !s.told || s.on || s.def.hole)).map(s => { s.told = s.still; return [s.id, whole(s.x, 10), whole(s.y, 10), whole(s.vx, 100), whole(s.vy, 100), +s.still] }),
    z: g.zone ? [who(g, g.zone.owner), +g.zone.busy] : 0
  }).slice(0, -1) + (same ? '' : `,"r":${r}`)
  for (const l of links) {
    const { slots } = l.worm, kit = JSON.stringify([slots.map(s => s.key), +!!slots.at(-1).loan]), other = kit === l.kit ? '' : `,"g":${kit}`
    l.kit = kit
    l.send(`${common},"a":${l.ack},"m":${JSON.stringify(slots.map(s => [s.ammo, s.load]))}${other}}`)
  }
}

// Input from a guest: one entry for each of its steps.
export function take(link, list) {
  if (!Array.isArray(list)) return
  for (const n of list.slice(0, 12)) if (Array.isArray(n) && n.length === 6 && n.every(Number.isFinite) && link.queue.length < 40) link.queue.push(n)
}
export function feed(link) {
  const { queue: q, worm: w } = link, i = w.in
  // A little behind is fine, for a steady flow. More than that is caught up.
  if (q.length > 5) { q[1][4] |= q[0][4] & (JUMP | ROPE); q.shift() }
  const n = q.shift()
  if (!n) return
  const [seq, x, y, aim, bits, cur] = n
  i.x = Math.max(-1, Math.min(1, x / 100)); i.y = Math.max(-1, Math.min(1, y / 100))
  i.aim = aim / 1000 % (Math.PI * 2)
  i.fire = !!(bits & FIRE)
  i.hop = !!(bits & HOP)
  if (bits & JUMP) i.jump = 9
  if (bits & ROPE) i.rope = 1
  if (w.slots[cur]) w.cur = cur
  link.ack = seq
}
export const rest = w => Object.assign(w.in, { x: 0, y: 0, fire: false })

// ---- a guest

const truly = Game.prototype
export class Mirror extends Game {
  constructor(m) {
    const w = m.w0, h = m.h0
    if (!fits(w, h)) throw Error('Unknown size')
    super({ players: [], mode: m.mode, goal: m.goal, teams: [1, 2].includes(m.teams) ? m.teams : 0, crates: 0, seed: m.seed, rules: m.rules, level: { w, h, cells: unpackCells(m.cells, w * h), first: m.first ? unpackCells(m.first, w * h) : null, theme: m.theme % 5 } })
    this.out = []
    this.press = 0
    this.seq = 0
    this.past = new Map()
    this.since = 0
    this.odd = 0
    this.tick = this.newest = this.clock = m.k
    for (const s of m.worms) this.join(s)
    this.me = this.worms[m.you]
    if (!this.me) throw Error('No place')
    m.w.forEach((v, k) => this.place(this.worms[k], v, true))
    this.count_(m.r)
    for (const c of m.crates) this.op(['k', ...c])
    for (const [id, key, owner, x, y, vx, vy, t, still] of m.shots) { this.op(['l', id, key, owner, x, y, vx, vy]); const s = this.shots.at(-1); if (s) { s.t = t; s.still = !!still } }
    if (m.zone) this.op(['z', ...m.zone])
    this.over = this.worms[m.over] ?? null
  }

  join([name, look, weapons, bot, team]) {
    const keys = (Array.isArray(weapons) ? weapons : []).filter(k => Object.hasOwn(WEAPONS, k)).slice(0, 5)
    const w = this.add({ name: String(name).slice(0, 12), look, ...LOOKS[look] ?? LOOKS[0], bot: !!bot, team, weapons: keys.length ? keys : ['shotgun'] })
    w.trail = []
  }

  // The host has already seen to it.
  legal(keys) { return keys }

  // Only the host digs, hurts and shoots.
  carve() { return 0 }
  fill() { }
  harm() { }
  launch() { }
  beam() { }
  blink(s) { s.gone = true }
  burst() { }
  judge() { }
  say(type, at, more) { if (at === this.me) truly.say.call(this, type, at, more) }

  // ---- from the host

  apply(m) {
    for (const o of m.o) this.op(o)
    if (m.r) this.count_(m.r)
    this.newest = m.k
    m.w.forEach((v, k) => { if (this.worms[k]) this.place(this.worms[k], v, false, m.a) })
    for (const [id, x, y, vx, vy, still] of m.p) {
      const s = this.shots.find(s => s.id === id)
      if (s) Object.assign(s, { x: x / 10, y: y / 10, vx: vx / 100, vy: vy / 100, still: !!still })
    }
    if (m.g) this.outfit(...m.g)
    m.m?.forEach(([ammo, load], k) => { const s = this.me.slots[k]; if (s) { if (s.load && !load && k === this.me.cur) this.say('loaded', this.me); s.ammo = ammo; s.load = load } })
    if (this.zone && m.z) { this.zone.owner = this.worms[m.z[0]] ?? null; this.zone.busy = !!m.z[1] }
  }

  // Other weapons than before, the last one maybe from a crate.
  outfit(keys, loan) {
    const { me } = this, had = me.slots.at(-1).loan && me.slots.at(-1).key, own = keys.filter(k => Object.hasOwn(WEAPONS, k)).slice(0, 6)
    if (!own.length) return
    me.slots = this.arm(own)
    if (loan) {
      me.slots.at(-1).loan = true
      if (had !== own.at(-1)) { if (!had) me.prev = me.cur; me.cur = own.length - 1 }
    } else if (had && me.cur >= own.length) me.cur = me.prev ?? 0
    me.cur = Math.min(me.cur, own.length - 1)
  }

  count_(rows) { rows.forEach(([frags, deaths, lives, held, dealt, out, gone], k) => { if (this.worms[k]) Object.assign(this.worms[k], { frags, deaths, lives, held, dealt, out: !!out, gone: !!gone }) }) }

  place(w, [x, y, vx, vy, aim, hp, dead, bits, power, shield, r], first, ack) {
    const at = { k: this.newest, x: x / 10, y: y / 10, vx: vx / 100, vy: vy / 100, aim: aim / 100, ground: bits & 1, rope: r ? { x: r[0] / 10, y: r[1] / 10, vx: 0, vy: 0, on: !!r[2], len: r[3] / 10, worm: this.worms[r[4]] ?? null } : null }
    const back = w.dead && !dead
    Object.assign(w, { hp, dead, safe: bits & 2 ? 60 : 0, cold: bits & 8, speed: bits & 16, ghost: bits & 32, rapid: bits & 64, power: power * 60, shield: shield * 60 })
    if (bits & 4) w.flash = 3
    if (dead) w.rope = null
    if (first || back || dead || !w.trail.length && w !== this.me) {
      Object.assign(w, { x: at.x, y: at.y, vx: at.vx, vy: at.vy })
      if (w !== this.me || first) w.aim = at.aim
      w.trail = [at]
      this.since = w === this.me ? this.seq : this.since
      if (w === this.me) this.past.clear()
      return
    }
    if (w === this.me) return this.agree(at, ack)
    const last = w.trail.at(-1)
    if (last && Math.hypot(last.x - at.x, last.y - at.y) > 60) w.trail = []
    w.trail.push(at)
    if (w.trail.length > 12) w.trail.shift()
  }

  // Compares where the host has this worm with where it was here at the same
  // step of its input, and shifts it by the difference.
  agree(at, ack) {
    const w = this.me, was = this.past.get(ack)
    if (!was || ack <= this.since) return
    for (const k of this.past.keys()) if (k < ack) this.past.delete(k)
    const dx = at.x - was.x, dy = at.y - was.y, far = Math.hypot(dx, dy), k = far > 14 ? 1 : .35
    const shift = (dx, dy) => { w.x += dx; w.y += dy; for (const p of this.past.values()) { p.x += dx; p.y += dy } }
    if (far > .15) {
      if (!this.blocked(w.x + dx * k, w.y + dy * k)) { shift(dx * k, dy * k); this.stuck = 0 }
      else if (++this.stuck > 4) { w.x = at.x; w.y = at.y; w.vx = at.vx; w.vy = at.vy; this.past.clear(); this.stuck = 0 }
    }
    const vx = at.vx - was.vx, vy = at.vy - was.vy
    if (Math.hypot(vx, vy) > .08) { w.vx += vx * .7; w.vy += vy * .7; for (const p of this.past.values()) { p.vx += vx * .7; p.vy += vy * .7 } }
    const mode = at.rope ? at.rope.on ? 2 : 1 : 0
    if (mode === was.rope) this.odd = 0
    else if (++this.odd > 1) { w.rope = at.rope; this.odd = 0; for (const p of this.past.values()) p.rope = mode }
    if (w.rope?.on && at.rope?.on) w.rope.worm = at.rope.worm
  }

  op(o) {
    const [kind, a, b, c, d, e, f, g, h] = o
    if (kind === 'c') truly.carve.call(this, a, b, c, d)
    else if (kind === 'f') truly.fill.call(this, a, b, c, d)
    else if (kind === 'r') { if (this.first) this.regrow(a, b, Math.min(20, c)) }
    else if (kind === 'l') { if (Object.hasOwn(DEFS, b) && this.shots.length < 600) this.shots.push({ id: a, def: DEFS[b], owner: this.worms[c], x: d, y: e, vx: f, vy: g, t: 0, hops: 0, still: false, gone: false }) }
    else if (kind === 'g') { const s = this.shots.find(s => s.id === a); if (s) s.done = true }
    else if (kind === 'b') this.beams.push({ x0: a, y0: b, x1: c, y1: d, t: 0, life: [2, 16, 9][e] ?? 2, kind: e })
    else if (kind === 'z') this.zone = { x: a, y: b, t: 0, owner: null, busy: false }
    else if (kind === 'k') this.crates.push({ id: a, x: b, y: c, vy: 0, kind: Object.hasOwn(CRATES, d) ? d : 'ammo', gone: false })
    else if (kind === 't') this.crates = this.crates.filter(c => c.id !== a)
    else if (kind === 'j') this.join([a, b, c, d, e])
    else if (kind === 'e') this.heard(a, b, c, this.worms[d] ?? null, this.worms[e] ?? null, f)
  }

  heard(type, x, y, w, by, more) {
    // Those of one's own worm have already happened here.
    if (w === this.me && ['jump', 'rope', 'hook', 'unhook'].includes(type)) return
    if (type === 'hurt' && w) { this.bleed(w, more); w.hurt = 8; if (by && by !== w) by.struck = 8 }
    if (type === 'die' && w) this.gore(w)
    if (type === 'boom') this.blaze(x, y, Math.min(60, more))
    if (type === 'over') this.over = w
    this.events.push({ type, x, y, who: w ?? {}, by, amount: more, r: more, kind: more, sound: more })
  }

  // ---- one step

  step() {
    this.tick++
    const { me } = this, i = me.in
    for (const b of this.beams) b.t++
    this.beams = this.beams.filter(b => b.t < b.life)
    if (this.over) rest(me)
    this.seq++
    if (i.aim !== null) me.aim = i.aim
    this.out.push([this.seq, whole(i.x, 100), whole(i.y, 100), whole(me.aim, 1000), +!!i.fire * FIRE | +!!i.hop * HOP | this.press, me.cur])
    this.press = 0
    if (me.dead) i.jump = i.rope = 0
    else this.steer(me)
    this.past.set(this.seq, { x: me.x, y: me.y, vx: me.vx, vy: me.vy, rope: me.rope ? me.rope.on ? 2 : 1 : 0 })
    if (this.past.size > 240) this.past.delete(this.past.keys().next().value)

    // The others are shown a moment late, so that they move evenly.
    const want = this.newest - LAG
    this.clock = Math.abs(want - this.clock) > 30 ? want : this.clock + 1 + (want - this.clock) * .06
    for (const w of this.worms) {
      for (const k of ['hop', 'hurt', 'flash', 'struck']) if (w[k]) w[k]--
      if (w !== me && !w.dead) this.trace(w)
      for (const s of w.slots) if (s.load > 1) s.load--
    }
    for (const s of this.shots) {
      this.fly(s)
      // Only the host knows when something big is over.
      if (s.def.big) s.gone = !!s.done || s.t > (s.def.fuse ?? s.def.life) + 200
    }
    this.shots = this.shots.filter(s => !s.gone)
    this.drift()
    this.settle()
    for (const b of this.booms) b.t++
    this.booms = this.booms.filter(b => b.t < 12)
  }

  trace(w) {
    const t = w.trail
    while (t.length > 2 && t[1].k <= this.clock) t.shift()
    const [a, b = a] = t
    if (!a) return
    const u = b.k > a.k ? Math.max(0, Math.min(1.6, (this.clock - a.k) / (b.k - a.k))) : 0, x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u
    if (b.ground) w.step += Math.abs(x - w.x)
    let turn = b.aim - a.aim
    if (Math.abs(turn) > Math.PI) turn -= Math.sign(turn) * Math.PI * 2
    Object.assign(w, { x, y, vx: b.vx, vy: b.vy, aim: a.aim + turn * Math.min(1, u), ground: b.ground, rope: b.rope })
    w.face = Math.cos(w.aim) < 0 ? -1 : 1
  }
}
