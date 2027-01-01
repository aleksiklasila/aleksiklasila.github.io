// The same round on several phones. The host's is the real one. It tells the
// others what changed (its log) and where everyone is. They run the visible
// part themselves, and move their own worm without waiting for an answer.
// What happened goes the way where nothing is lost, as 'o'. Where everyone is
// goes the fast way, as 's', and so does what a guest does, as 'i'.
import { Game, CRATES } from './sim.js'
import { DEFS, WEAPONS } from './weapons.js'
import { LOOKS, AIR, DIRT, fits } from './shared.js'
import { Flow } from './flow.js'
import { packCells, unpackCells } from './level.js'

export const EVERY = 3
// So many steps of a guest are sent again until the host has them, and so many
// may wait there.
const WINDOW = 60, QUEUE = 90
const FIRE = 1, JUMP = 2, ROPE = 4, HOP = 8
export const PRESS = { jump: JUMP, rope: ROPE }
const whole = (v, k) => Math.round(v * k)
const who = (g, w) => w ? g.worms.indexOf(w) : -1

// ---- the host

const spec = w => [w.name, w.look, w.slots.map(s => s.key), +!!w.bot, w.team]
const row = (g, w) => {
  const r = w.rope, on = (k, n) => w[k] > 0 ? n : 0
  return [whole(w.x, 10), whole(w.y, 10), whole(w.vx, 100), whole(w.vy, 100), whole(w.aim, 100), Math.ceil(w.hp), w.dead, (w.ground > 0) + (w.safe > 0) * 2 + (w.flash > 0) * 4 + on('cold', 8) + on('speed', 16) + on('ghost', 32) + on('rapid', 64),
    Math.ceil(w.power / 60), Math.ceil(w.shield / 60), r ? [whole(r.x, 10), whole(r.y, 10), +r.on, whole(r.len, 10), who(g, r.worm)] : 0,
    w.deaths * 2 + (w.dead > 0)]
}
// The same of one's own worm, as exact as it has to be to go on from there.
const fine = v => Math.round(v * 1e4) / 1e4
const exact = (g, w) => w.dead ? 0 : [...[w.x, w.y, w.vx, w.vy].map(fine), w.ground, w.hop, w.dig, w.in.jump, w.rope ? [...[w.rope.x, w.rope.y, w.rope.vx, w.rope.vy, w.rope.len].map(fine), +w.rope.on, who(g, w.rope.worm)] : 0]
const tally = g => g.worms.map(w => [w.frags, w.deaths, w.lives, w.held, Math.round(w.dealt), +w.out, +w.gone])
const shot = (g, s) => [s.id, s.def.key, who(g, s.owner), ...[s.x, s.y, s.vx, s.vy].map(v => whole(v, 100) / 100)]

// Everything that someone needs to come in, also in the middle of a round.
export function welcome(g, you) {
  return JSON.stringify({
    t: 'start', i: g.round_ ??= 1 + Math.random() * 1e9 | 0, n: g.batch ?? 0, w0: g.w, h0: g.h, rules: g.rules, teams: g.teams, mode: g.mode, goal: g.goal, seed: g.seed, theme: g.theme, cells: packCells(g.cells), first: g.first ? packCells(g.first) : 0, k: g.tick, you, worms: g.worms.map(spec), w: g.worms.map(w => row(g, w)), r: tally(g),
    crates: g.crates.map(c => [c.id, c.x, Math.round(c.y), c.kind]), shots: g.shots.map(s => [...shot(g, s), s.t, +s.still]), zone: g.zone ? [g.zone.x, g.zone.y] : 0, over: who(g, g.over)
  })
}
export const joined = (g, w) => g.log?.push(['j', ...spec(w)])

// Things that lie still are told a few times, as some of it gets lost, and then
// only now and then.
const TOLD = 5, SHOTS = 24
function moving(g) {
  const turn = g.tick / EVERY | 0, l = g.shots.filter(s => {
    if (!s.def.big) return false
    s.told = s.still && !s.on && !s.def.hole ? (s.told ?? 0) + 1 : 0
    return s.told <= TOLD || (turn + s.id) % 20 === 0
  })
  const at = l.length > SHOTS ? turn * SHOTS % l.length : 0
  return [...l.slice(at), ...l.slice(0, at)].slice(0, SHOTS).map(s => [s.id, whole(s.x, 10), whole(s.y, 10), whole(s.vx, 100), whole(s.vy, 100), +s.still])
}

// What changed since the last time, the same for all, and then for each one
// how far its own input got and what is left in its clips.
export function news(g, links) {
  const o = g.log.splice(0), r = JSON.stringify(tally(g))
  // The counts change all the time in some rounds, and nobody reads that fast.
  const count = r !== g.told && (o.length || g.tick % 12 < EVERY)
  if (count) g.told = r
  if (o.length) g.batch = (g.batch ?? 0) + 1
  const did = `{"t":"o","n":${g.batch ?? 0},"o":${JSON.stringify(o)}${count ? `,"r":${r}` : ''}`
  const common = JSON.stringify({ t: 's', i: g.round_, n: g.batch ?? 0, k: g.tick, w: g.worms.map(w => row(g, w)), p: moving(g), z: g.zone ? [who(g, g.zone.owner), +g.zone.busy] : 0 }).slice(0, -1)
  for (const l of links) {
    const { slots } = l.worm, kit = JSON.stringify([slots.map(s => s.key), +!!slots.at(-1).loan]), other = kit !== l.kit
    if (other) { l.kit = kit; l.kits++ }
    if (o.length || count || other) l.send(`${did}${other ? `,"g":${kit},"v":${l.kits}` : ''}}`)
    l.quick(`${common},"a":${l.ack},"h":${l.got},"y":${JSON.stringify(exact(g, l.worm))},"v":${l.kits},"m":${JSON.stringify(slots.map(s => [s.ammo, s.load]))}}`)
  }
}

// A guest gets a worm.
// got: the last step that is here, ack: the last one that was done. deep: how
// many wait here when all is well, for when the next ones are late.
export const arrive = (l, w) => Object.assign(l, { worm: w, queue: [], got: 0, ack: 0, kit: '', kits: 0, deep: 1, dry: 0, calm: 0, credit: 4 })

// Input from a guest: an entry for each of its steps, or how many more were the
// same. It sends them until it hears that they are here, so most are known.
export function take(link, m, g) {
  if (m.i !== g.round_ || !Number.isInteger(m.s) || !Array.isArray(m.q)) return
  let seq = m.s, last = null
  const end = seq + WINDOW
  const add = () => { if (seq < end && seq > link.got && link.queue.length < QUEUE) { link.queue.push([seq, last]); link.got = seq } seq++ }
  for (const n of m.q.slice(0, WINDOW)) {
    if (Array.isArray(n) && n.length === 5 && n.every(Number.isFinite)) { last = n; add() }
    else if (last && Number.isInteger(n)) for (let k = Math.min(n, WINDOW); k > 0; k--) add()
    else return
  }
}

// What one step of input makes the worm do, here and there alike.
function use(w, [x, y, aim, bits, cur], over) {
  const i = w.in
  i.x = over ? 0 : Math.max(-1, Math.min(1, x / 100)); i.y = over ? 0 : Math.max(-1, Math.min(1, y / 100))
  i.aim = aim / 1000
  i.fire = !over && !!(bits & FIRE)
  i.hop = !!(bits & HOP)
  if (bits & JUMP) i.jump = 9
  if (bits & ROPE) i.rope = 1
  if (w.slots[cur]) w.cur = cur
}

// One step of the host for the worm of a guest. It moves once for each step of
// the guest, or the two would not end up in the same place: when none is there
// it waits for a moment, and then it makes up for that.
export function feed(link, g) {
  const { queue: q, worm: w } = link, i = w.in, go = () => { if (w.dead) i.jump = i.rope = 0; else g.stride(w) }
  // Not much faster than time itself, however many there are.
  link.credit = Math.min(24, link.credit + 1.15)
  if (!q.length) {
    if (!link.dry++ && link.got) { link.deep = Math.min(7, link.deep + 1); link.calm = 0 }
    if (link.dry > 6) i.fire = false
    if (link.dry > 20 || !link.got) { rest(w); go() }
    return
  }
  link.dry = 0
  if (++link.calm > 600) { link.calm = 0; link.deep = Math.max(1, link.deep - 1) }
  let fire = false
  for (let n = Math.min(link.credit | 0, q.length > link.deep + 8 ? 3 : q.length > link.deep + 2 ? 2 : 1); n > 0; n--) {
    const [seq, e] = q.shift()
    link.credit--
    use(w, e, g.over)
    go()
    fire ||= i.fire
    link.ack = seq
  }
  i.fire = fire
}
export const rest = w => Object.assign(w.in, { x: 0, y: 0, fire: false })

// ---- a guest

const truly = Game.prototype
export class Mirror extends Game {
  constructor(m) {
    const w = m.w0, h = m.h0
    if (!fits(w, h)) throw Error('Unknown size')
    super({ players: [], mode: m.mode, goal: m.goal, teams: [1, 2].includes(m.teams) ? m.teams : 0, crates: 0, seed: m.seed, rules: m.rules, level: { w, h, cells: unpackCells(m.cells, w * h), first: m.first ? unpackCells(m.first, w * h) : null, theme: m.theme % 5 } })
    this.id = m.i
    // batch: of what happened, how much is here. kit: which weapons.
    this.batch = m.n
    this.kit = 0
    this.press = 0
    this.seq = this.got = 0
    // Each own step that the host may not have done: the input, and where it led.
    this.past = new Map()
    // Dirt that one digs away oneself, until the host says so.
    this.soon = []
    this.held = null
    this.flow = new Flow(EVERY)
    this.tick = this.newest = this.clock = m.k
    for (const s of m.worms) this.join(s)
    this.me = this.worms[m.you]
    if (!this.me) throw Error('No place')
    m.w.forEach((v, k) => this.place(this.worms[k], v, m.k, true))
    this.flow.hear(m.k, this.now())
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
    w.slipX = w.slipY = 0
  }

  now() { return performance.now() * .06 }

  // The host has already seen to it.
  legal(keys) { return keys }

  // Only the host digs, hurts and shoots.
  // But one's own worm need not wait at the dirt that it digs away.
  carve(cx, cy, r) {
    if (!this.mine) return 0
    cx = Math.round(cx * 8) / 8; cy = Math.round(cy * 8) / 8
    let gone = 0
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r && this.at(x, y) === DIRT) gone++
    if (gone) this.soon.push({ seq: this.doing, x: cx, y: cy, r })
    return gone
  }
  at(x, y) {
    const c = truly.at.call(this, x, y)
    if (!this.mine || c !== DIRT) return c
    x = Math.floor(x); y = Math.floor(y)
    return this.soon.some(o => (x - o.x) ** 2 + (y - o.y) ** 2 <= o.r * o.r) ? AIR : c
  }
  fill() { }
  harm() { }
  launch() { }
  beam() { }
  blink(s) { s.gone = true }
  burst() { }
  judge() { }
  bit(...a) { if (!this.quiet) truly.bit.apply(this, a) }
  say(type, at, more) { if (at === this.me && !this.quiet) truly.say.call(this, type, at, more) }

  // ---- from the host

  apply(m) {
    if (m.t === 'o') {
      for (const o of m.o) this.op(o)
      this.batch = m.n
      if (m.r) this.count_(m.r)
      if (m.g) { this.outfit(...m.g); this.kit = m.v }
      if (this.held && this.batch >= this.held.n) this.agree(this.held)
      return
    }
    // The fast way also brings some of the round before.
    if (m.i !== this.id) return
    const now = this.now(), late = m.k <= this.newest
    this.flow.hear(m.k, now)
    if (late) { m.w.forEach((v, k) => { const w = this.worms[k]; if (w && w !== this.me && v[11] === w.life && !w.dead) this.track(w, v, m.k) }); return }
    this.newest = m.k
    this.got = Math.max(this.got, m.h)
    // One that has just come in may be here before its name is.
    m.w.forEach((v, k) => { if (this.worms[k]) this.place(this.worms[k], v, m.k) })
    for (const p of m.p) this.guide(p, Math.max(0, Math.min(12, this.flow.there(now) - m.k)))
    if (m.v === this.kit) m.m.forEach(([ammo, load], k) => { const s = this.me.slots[k]; if (s) { if (s.load && !load && k === this.me.cur) this.say('loaded', this.me); s.ammo = ammo; s.load = load } })
    if (this.zone && m.z) { this.zone.owner = this.worms[m.z[0]] ?? null; this.zone.busy = !!m.z[1] }
    if (!m.y) { this.held = null; return }
    // Where the ground is not yet as it was for the host, one would only get
    // stuck in it. But not for ever.
    const waits = this.held?.waits ?? 0
    this.held = { ...m, waits: waits + 1 }
    if (this.batch >= m.n || waits > 8) this.agree(this.held)
  }

  // Something big in the air. age: how long ago it was there.
  guide([id, x, y, vx, vy, still], age) {
    const s = this.shots.find(s => s.id === id)
    if (!s) return
    const to = { x: x / 10, y: y / 10 }, was = { x: s.x, y: s.y }
    vx /= 100; vy /= 100
    if (!still && !this.at(to.x + vx * age, to.y + vy * age)) { to.x += vx * age; to.y += vy * age }
    Object.assign(s, to, { vx, vy, still: !!still })
    this.slide(s, was)
  }

  // What is shown goes on from where it was, and is soon where it should be.
  slide(o, was, hard) {
    o.slipX = (o.slipX ?? 0) + was.x - o.x; o.slipY = (o.slipY ?? 0) + was.y - o.y
    if (hard || Math.hypot(o.slipX, o.slipY) > 50) o.slipX = o.slipY = 0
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

  place(w, v, k, first) {
    const [x, y, vx, vy, aim, hp, dead, bits, power, shield, , life] = v, other = life !== w.life
    Object.assign(w, { hp, dead, life, safe: bits & 2 ? 60 : 0, cold: bits & 8, speed: bits & 16, ghost: bits & 32, rapid: bits & 64, power: power * 60, shield: shield * 60 })
    if (bits & 4) w.flash = 3
    if (dead) w.rope = null
    if (first || dead || other) {
      Object.assign(w, { x: x / 10, y: y / 10, vx: vx / 100, vy: vy / 100, slipX: 0, slipY: 0 })
      if (w !== this.me || first) w.aim = aim / 100
      else this.hard = true
      w.trail = []
    }
    if (w !== this.me) this.track(w, v, k)
  }

  // Where someone else was. It may come after a later one.
  track(w, [x, y, vx, vy, aim, , , bits, , , r], k) {
    const t = w.trail, was = t.length ? this.sample(w) : null
    let i = t.length
    while (i > 0 && t[i - 1].k >= k) i--
    if (t[i]?.k === k || i === 0 && t.length) return
    t.splice(i, 0, { k, x: x / 10, y: y / 10, vx: vx / 100, vy: vy / 100, aim: aim / 100, ground: bits & 1, rope: r ? { x: r[0] / 10, y: r[1] / 10, vx: 0, vy: 0, on: !!r[2], len: r[3] / 10, worm: this.worms[r[4]] ?? null } : null })
    if (t.length > 24) t.shift()
    // It may not have been where one thought.
    if (was) { const is = this.sample(w); w.slipX += was.x - is.x; w.slipY += was.y - is.y; if (Math.hypot(w.slipX, w.slipY) > 50) w.slipX = w.slipY = 0 }
  }

  // Compares where the host has this worm with where it was here after the same
  // step of its input. If that is not the same, it goes back there and does all
  // the steps since then once more.
  agree({ a: ack, y: [x, y, vx, vy, ground, hop, dig, jump, r] }) {
    const { me: w, past } = this, was = past.get(ack), i = w.in, hard = this.hard
    this.held = null
    this.hard = false
    for (const k of past.keys()) if (k < ack) past.delete(k)
    this.soon = this.soon.filter(o => o.seq > ack)
    const same = was && Math.abs(x - was.x) + Math.abs(y - was.y) < .05 && Math.abs(vx - was.vx) + Math.abs(vy - was.vy) < .01 && (r ? r[5] + 1 : 0) === was.rope && (!r || Math.abs(r[4] - was.len) < .5)
    if (same && !hard) return
    const at = { x: w.x, y: w.y }, kept = { in: { ...i }, step: w.step, cur: w.cur, aim: w.aim }
    Object.assign(w, { x, y, vx, vy, ground, hop, dig, rope: r ? { x: r[0], y: r[1], vx: r[2], vy: r[3], len: r[4], on: !!r[5], worm: this.worms[r[6]] ?? null } : null })
    Object.assign(i, { jump, rope: 0 })
    this.soon = []
    this.quiet = true
    for (const [seq, o] of past) if (seq > ack) { use(w, o.e, this.over); this.own(seq, o.e) }
    this.quiet = false
    // What was pressed since the last step is still to come.
    Object.assign(i, kept.in, { jump: this.press & JUMP ? 9 : i.jump })
    Object.assign(w, { step: kept.step, cur: kept.cur, aim: kept.aim })
    this.slide(w, at, hard)
  }

  // One step of one's own worm.
  own(seq, e) {
    const { me: w } = this
    this.doing = seq
    this.mine = true
    if (w.dead) w.in.jump = w.in.rope = 0
    else this.stride(w)
    this.mine = false
    this.past.set(seq, { e, x: w.x, y: w.y, vx: w.vx, vy: w.vy, rope: w.rope ? +w.rope.on + 1 : 0, len: w.rope?.len })
  }

  // All the steps that the host does not have, as far as one knows.
  pack() {
    const q = [], from = Math.max(this.got + 1, this.seq - WINDOW + 1)
    let s = 0, last = ''
    for (const [seq, { e }] of this.past) {
      if (seq < from) continue
      s ||= seq
      const text = e.join()
      if (text !== last) q.push(e)
      else if (Array.isArray(q.at(-1))) q.push(1)
      else q[q.length - 1]++
      last = text
    }
    return { t: 'i', i: this.id, s, q }
  }

  // For the picture, everything is where it seems to be. -1 puts it back.
  veil(k) { for (const o of [this.me, ...this.shots]) if (o.slipX || o.slipY) { o.x += o.slipX * k; o.y += o.slipY * k } }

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
    if (w === this.me && ['jump', 'rope', 'hook', 'unhook', 'dig'].includes(type)) return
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
    // By the same numbers as the host.
    const e = [whole(i.x, 100), whole(i.y, 100), whole(me.aim % (Math.PI * 2), 1000), +!!i.fire * FIRE | +!!i.hop * HOP | this.press, me.cur]
    this.press = 0
    use(me, e, this.over)
    this.own(this.seq, e)
    if (this.past.size > 240) this.past.delete(this.past.keys().next().value)
    for (const o of [me, ...this.shots]) if (o.slipX || o.slipY) { o.slipX *= .86; o.slipY *= .86 }

    // The others are shown a moment late, so that they move evenly.
    this.clock = this.flow.next(this.clock, this.now())
    for (const w of this.worms) {
      for (const k of ['hurt', 'flash', 'struck']) if (w[k]) w[k]--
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
    if (!t.length) return
    w.slipX *= .86; w.slipY *= .86
    const { a, b, u, ...at } = this.sample(w), x = at.x + w.slipX, y = at.y + w.slipY
    if (b.ground) w.step += Math.abs(x - w.x)
    let turn = b.aim - a.aim
    if (Math.abs(turn) > Math.PI) turn -= Math.sign(turn) * Math.PI * 2
    Object.assign(w, { x, y, vx: b.vx, vy: b.vy, aim: a.aim + turn * u, ground: b.ground, rope: b.rope })
    w.face = Math.cos(w.aim) < 0 ? -1 : 1
  }

  // Between which two it is now, and where. After the last one it goes on for
  // a moment.
  sample(w) {
    const t = w.trail, c = this.clock
    let i = t.length - 1
    while (i > 0 && t[i].k > c) i--
    const a = t[i], b = t[i + 1]
    if (b) {
      // Somewhere else all at once.
      const u = Math.hypot(b.x - a.x, b.y - a.y) > 20 + 8 * (b.k - a.k) ? 0 : Math.max(0, Math.min(1, (c - a.k) / (b.k - a.k)))
      return { a, b, u, x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }
    }
    const on = Math.max(0, Math.min(6, c - a.k)), x = a.x + a.vx * on, y = a.ground ? a.y : a.y + a.vy * on
    return { a, b: a, u: 0, ...this.blocked(x, y) ? { x: a.x, y: a.y } : { x, y } }
  }
}
