// The games with others over the net, without anything to see. The host keeps one
// state and tells all of it whenever something changes, so who comes late or
// comes back knows at once what goes on. Each device plays its own people and
// says what they reached. Only where the runners are goes around next to that.
import { EVENTS, LEVELS, RIVALS, eventOf, guess } from './events.js'
import { Room } from './net.js'

export const MOST = 8, EACH = 4
// How long a lost device may take to come back before it counts as gone.
export const GRACE = 20000
const PHASES = ['lobby', 'intro', 'play', 'results', 'end'], STAND = 2800
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, num = Number.isFinite, whole = (v, a, b) => Number.isInteger(v) && v >= a && v <= b
const list = (v, most) => Array.isArray(v) ? v.slice(0, most) : []
export const dice = a => () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }

// ---- what comes from others is looked at before it is used

export const nameFrom = v => (typeof v === 'string' ? v : '').replace(/[\p{C}\p{Z}]+/gu, ' ').trim().slice(0, 12)
export const namesFrom = v => list(v, EACH).map(nameFrom)
// Nobody is twice as good as the best in the world.
export const likely = (e, r) => num(r) && r >= 0 && (e.kind === 'race' ? r > e.best * .5 && r < e.zero * 3 : r < e.best * 2)
const resultFrom = (e, r) => likely(e, r) ? r : null
// One runner in a few numbers, and back.
const WAYS = ['wait', 'run', 'dive', 'swim', 'home'], cut = v => Math.round(v * 100) / 100
export function pack(k, o) {
  let fell = 0
  for (const i of o.fell || []) fell |= 1 << i
  return [k, cut(o.t), cut(o.x), cut(o.y), cut(o.v), Math.max(0, WAYS.indexOf(o.phase)), fell, (o.breathes > 0 ? 1 : 0) | (o.air >= 0 ? 2 : 0) | (o.kick > 0 ? 4 : 0) | (o.trip > 0 ? 8 : 0) | (o.reach > 0 ? 16 : 0)]
}
export const movesFrom = m => list(m.l, EACH).filter(a => Array.isArray(a) && a.length === 8 && a.every(num) && a[1] >= 0 && a[1] < 600 && a[2] > -5 && a[2] < 400 && Math.abs(a[3]) < 5 && a[4] >= 0 && a[4] < 40 && whole(a[5], 0, 4) && whole(a[6], 0, 1023) && whole(a[7], 0, 31))

// What the host tells. Undefined if it makes no sense.
export function stateFrom(m) {
  if (!PHASES.includes(m.phase) || !whole(m.run, 0, 1e6) || !whole(m.you, 0, 1e6)) return
  const ids = list(m.list, EVENTS.length).filter(eventOf), n = m.n
  if (m.phase !== 'lobby' && !whole(n, 0, ids.length - 1)) return
  const people = list(m.people, 40).filter(a => Array.isArray(a) && whole(a[0], 0, 1e6) && whole(a[1], 0, MOST - 1) && whole(a[3], 0, 1e6) && whole(a[4], 0, 2)).map(([k, c, name, dev, here]) => ({ k, c, name: nameFrom(name) || 'Player', dev, here }))
  const known = k => people.some(p => p.k === k) || whole(k, -RIVALS.length, -1)
  return {
    phase: m.phase, run: m.run, you: m.you, n: n || 0, list: ids, level: m.level in LEVELS ? m.level : 'off', seed: num(m.seed) ? m.seed | 0 : 1, set: num(m.set) ? clamp(m.set, .5, 4) : 2, at: num(m.at) ? m.at : 0, people,
    take: list(m.take, MOST).filter(known), ready: list(m.ready, MOST).filter(num),
    now: list(m.now, MOST).filter(a => Array.isArray(a) && known(a[0])).map(([k, r, done]) => [k, resultFrom(eventOf(ids[n]), r), !!done]),
    got: list(m.got, ids.length).map((l, i) => list(l, 40).filter(a => Array.isArray(a) && known(a[0])).map(([k, r]) => [k, resultFrom(eventOf(ids[i]), r)])),
    rivals: list(m.rivals, RIVALS.length).filter(a => Array.isArray(a) && whole(a[0], 0, RIVALS.length - 1) && likely(eventOf(ids[n]), a[1]))
  }
}

// Someone in a race who runs on another device. What one hears is a moment old:
// they are drawn where they should be by now, and led back softly when not.
export class Remote {
  constructor(e) { this.e = e; this.x = this.y = this.v = this.t = 0; this.phase = 'wait'; this.air = -1; this.breath = 1; this.breathes = this.kick = this.trip = this.reach = 0; this.fell = new Set(); this.says = []; this.done = false; this.result = null; this.last = null }
  wait() { }
  hear([, t, x, y, v, phase, fell, more]) {
    if (this.done || this.last && t <= this.last.t) return
    this.last = { t, x, y, v }; this.v = v; this.phase = WAYS[phase]
    for (let i = 0; i < 10; i++) if (fell >> i & 1) this.fell.add(i)
    this.breathes = more & 1; this.air = more & 2 ? .2 : -1; this.kick = more & 4; this.trip = more & 8; this.reach = more & 16 ? .6 : 0
  }
  end(r) { if (this.done) return; this.done = true; this.result = r; this.phase = 'home'; this.air = -1; this.kick = this.reach = this.trip = 0; if (r != null) this.x = Math.max(this.x, this.e.length) }
  step(dt) {
    this.t += dt
    if (this.done) { this.v *= 1 - 1.1 * dt; this.y = Math.max(0, this.y - 3 * dt); if (this.e.id !== 'swim') this.x += this.v * dt; return }
    const a = this.last; if (!a) return
    const late = clamp(this.t - a.t, 0, .6), to = Math.min(this.e.length - .05, a.x + a.v * late), off = to - this.x
    this.x = Math.abs(off) > 6 ? to : Math.max(0, Math.min(this.e.length - .05, this.x + (late < .6 ? this.v : 0) * dt + off * Math.min(1, dt * 7)))
    this.y += (a.y - this.y) * Math.min(1, dt * 22)
  }
}

// ---- the people and the games

// on: change(was), moves(list), ended(text). was is the phase and the run before.
export class Party {
  constructor(code, names, on, make = (c, o) => new Room(c, o)) {
    this.on = on; this.host = !code; this.code = code || ''; this.names = names; this.up = false; this.says = code ? 'Connecting…' : 'Opening a room…'; this.skew = 0; this.near = Infinity; this.last = null; this.fresh = !this.host; this.closed = false
    this.devs = new Map(); this.ids = 1; this.ks = 0; this.now = new Map(); this.sat = new Set()
    this.state = this.host ? { phase: 'lobby', run: 0, you: 0, n: 0, list: [], level: 'off', seed: 1, set: 2, at: 0, people: [], take: [], ready: [], now: [], got: [], rivals: [] } : null
    if (this.host) this.seat(0, names)
    this.room = make(code, {
      ready: c => { this.code = c; this.up = true; this.says = ''; this.tell() },
      join: l => { if (this.host) return; this.up = true; this.says = ''; l.send(JSON.stringify({ t: 'hi', names: this.names })); this.look(l); if (this.last) l.send(this.last); this.on.change(this.mark) },
      leave: l => this.host ? this.lost(l) : (this.says = 'The connection is gone. Trying again…', this.on.change(this.mark)),
      message: (l, m) => this.host ? this.hears(l, m) : this.told(l, m),
      state: text => { this.says = text; this.on.change(this.mark) },
      ended: text => this.over(text)
    })
  }
  get mark() { return this.state ? this.state.phase + this.state.run : '' }
  get mine() { return this.state ? this.state.people.filter(p => p.dev === this.state.you && p.here) : [] }
  person(k) { return this.state.people.find(p => p.k === k) }
  // The same clock for all: that of the host.
  time() { return performance.now() + this.skew }
  over(text) { if (this.closed) return; this.closed = true; clearTimeout(this.soon); clearInterval(this.asks); for (const d of this.devs.values()) clearTimeout(d.gone); this.on.ended(text) }
  // Out, and the others know why.
  close() {
    if (this.closed) return
    this.closed = true; clearTimeout(this.soon); clearInterval(this.asks); for (const d of this.devs.values()) clearTimeout(d.gone)
    this.room.tell({ t: 'bye' }); setTimeout(() => this.room.close(), 200)
  }

  // ---- what every device does

  // Other names, or more people at this device.
  call(names) {
    this.names = names
    if (this.host) { this.seat(0, names); this.tell() } else this.room.tell({ t: 'hi', names })
  }
  ready() { if (!this.host) this.room.tell({ t: 'ready', run: this.state.run }) }
  // l: [k, best, done, sat out] of those who play here.
  reach(l) {
    const m = { t: 'b', run: this.state.run, l }
    if (this.host) this.took(0, m); else { this.last = JSON.stringify(m); this.room.tell(m) }
  }
  move(l) { const text = JSON.stringify({ t: 'm', run: this.state.run, l }); for (const k of this.room.links) k.quick(text) }

  // ---- a guest

  // The shortest way there and back tells best how late it is at the host.
  look(l) {
    clearInterval(this.asks); this.near = Infinity
    let n = 0
    const ask = () => l.send(JSON.stringify({ t: 'c', a: performance.now() }))
    ask(); this.asks = setInterval(() => { if (++n < 6 || n % 25 === 0) ask() }, 200)
  }
  told(l, m) {
    if (m.t === 'no' || m.t === 'bye') { const why = m.t === 'no' ? String(m.why).slice(0, 120) : 'The host has closed the room.'; this.over(why); this.room.close(); return }
    if (m.t === 'c' && num(m.a) && num(m.b)) { const t = performance.now(), d = t - m.a; if (d >= 0 && d <= this.near * 1.1) { this.near = Math.min(d, this.near); this.skew = m.b - (m.a + t) / 2 } return }
    if (m.t === 'm') { if (this.state?.phase === 'play' && m.run === this.state.run) this.on.moves(movesFrom(m)); return }
    if (m.t !== 's') return
    const s = stateFrom(m), was = this.mark; if (!s) return
    if (this.last && s.run !== this.state?.run) this.last = null
    this.state = s; this.on.change(was); this.fresh = false
  }

  // ---- the host

  // What is going to be played, for the others to see.
  choose(ids, level) { const s = this.state; if (s.phase !== 'lobby' || s.level === level && s.list.join() === ids.join()) return; Object.assign(s, { list: [...ids], level }); this.tell() }
  tell(was = this.mark) {
    const s = this.state, m = { t: 's', ...s, people: s.people.map(p => [p.k, p.c, p.name, p.dev, p.here]) }
    s.now = m.now = s.take.filter(k => this.now.has(k)).map(k => [k, ...this.now.get(k)])
    s.ready = m.ready = [...this.devs.values()].filter(d => d.link && d.ready === s.run && s.phase === 'intro').map(d => d.id)
    for (const d of this.devs.values()) d.link?.send(JSON.stringify({ ...m, you: d.id }))
    this.on.change(was)
  }
  // The people of a device. Gives how many of them found a place.
  seat(dev, names) {
    const s = this.state, had = s.people.filter(p => p.dev === dev && p.here), others = s.people.filter(p => p.here)
    for (let i = 0; i < names.length; i++) {
      let p = had[i]
      if (!p) { if (others.length >= MOST) break; p = { k: this.ks++, c: [0, 1, 2, 3, 4, 5, 6, 7].find(c => !others.some(o => o.c === c)), dev }; s.people.push(p); others.push(p); had.push(p) }
      p.here = 1; p.name = this.own(names[i], p)
    }
    for (const p of had.splice(names.length)) this.drop(p)
    // Who left long ago makes room in the table.
    while (s.people.length > 36) s.people.splice(s.people.findIndex(p => !p.here), 1)
    return had.length
  }
  // No two with the same name, and not eight of Player 1.
  own(name, p) {
    const taken = n => this.state.people.some(o => o !== p && o.here && o.name === n)
    if (!name || /^Player \d$/.test(name)) name = `Player ${p.c + 1}`
    let to = name
    for (let i = 2; taken(to); i++) to = `${name.slice(0, 10)} ${i}`
    return to
  }
  drop(p) { const s = this.state; p.here = 0; if (s.phase === 'lobby') s.people.splice(s.people.indexOf(p), 1) }
  lost(l) {
    const d = [...this.devs.values()].find(d => d.link === l); if (!d) return
    d.link = null
    for (const p of this.state.people) if (p.dev === d.id && p.here) p.here = 2
    d.gone = setTimeout(() => this.leaves(d), GRACE)
    this.tell()
  }
  leaves(d) {
    clearTimeout(d.gone); this.devs.delete(d.token)
    for (const p of this.state.people.filter(p => p.dev === d.id && p.here)) this.drop(p)
    this.tell(); this.check()
  }
  hears(l, m) {
    let d = this.devs.get(l.token)
    if (m.t === 'c') { if (num(m.a)) l.send(JSON.stringify({ t: 'c', a: m.a, b: performance.now() })); return }
    if (m.t === 'hi') {
      const names = namesFrom(m.names); if (!names.length) return
      if (!d) this.devs.set(l.token, d = { id: this.ids++, token: l.token })
      clearTimeout(d.gone); d.link = l
      if (!this.seat(d.id, names)) { this.devs.delete(l.token); l.send(JSON.stringify({ t: 'no', why: `The room is full: ${MOST} people.` })); return }
      this.tell(); return
    }
    if (!d || d.link !== l) return
    if (m.t === 'bye') this.leaves(d)
    else if (m.t === 'ready' && m.run === this.state.run) { d.ready = m.run; this.tell() }
    else if (m.t === 'b') this.took(d.id, m)
    else if (m.t === 'm' && m.run === this.state.run && this.state.phase === 'play') {
      const all = movesFrom(m).filter(a => this.person(a[0])?.dev === d.id); if (!all.length) return
      const text = JSON.stringify({ t: 'm', run: m.run, l: all })
      for (const o of this.devs.values()) if (o !== d) o.link?.quick(text)
      this.on.moves(all)
    }
  }
  took(dev, m) {
    const s = this.state, e = eventOf(s.list[s.n])
    if (m.run !== s.run || s.phase !== 'play' && s.phase !== 'intro') return
    let news = false
    for (const a of list(m.l, EACH)) {
      if (!Array.isArray(a) || this.person(a[0])?.dev !== dev || this.now.get(a[0])?.[1]) continue
      const [k, r, done, sat] = a
      if (s.phase === 'intro' && !sat) continue
      if (sat) this.sat.add(k)
      // A page loaded again knows nothing of what was reached before.
      this.now.set(k, [sat ? null : resultFrom(e, r) ?? this.now.get(k)?.[0] ?? null, !!done || !!sat]); news = true
    }
    if (news) { this.tell(); this.check() }
  }

  begin(ids, level) { Object.assign(this.state, { list: ids, level, got: [] }); this.state.people = this.state.people.filter(p => p.here); this.sport(0) }
  sport(n) {
    const s = this.state, was = this.mark, e = eventOf(s.list[n]), free = MOST - s.people.filter(p => p.here).length
    clearTimeout(this.soon); this.soon = 0; this.now.clear(); this.sat.clear()
    s.got.length = n
    // Not more lanes than one can still tell apart.
    Object.assign(s, { phase: 'intro', run: s.run + 1, n, take: [], seed: Math.random() * 2 ** 31 | 0, rivals: s.level === 'off' ? [] : RIVALS.slice(0, free).map((_, i) => [i, guess(e, s.level)]) })
    this.tell(was)
  }
  go() {
    const s = this.state, was = this.mark; if (s.phase !== 'intro') return
    Object.assign(s, { phase: 'play', take: s.people.filter(p => p.here).map(p => p.k), set: 1.2 + Math.random() * 1.3, at: this.time() + 350 })
    this.tell(was); this.check()
  }
  // Everyone is done, or gone.
  check() {
    const s = this.state; if (s.phase !== 'play' || this.soon || this.closed) return
    if (!s.take.every(k => this.now.get(k)?.[1] || !this.person(k)?.here)) return
    if (s.take.every(k => this.sat.has(k))) { this.skip(); return }
    this.soon = setTimeout(() => this.finish(), STAND)
  }
  // Those who are not done have what they have so far.
  finish() {
    const s = this.state, was = this.mark; clearTimeout(this.soon); this.soon = 0
    if (s.phase !== 'play') return
    s.got[s.n] = [...s.take.map(k => [k, this.now.get(k)?.[0] ?? null]), ...s.rivals.map(([i, r]) => [-1 - i, r])]
    s.phase = 'results'; this.tell(was)
  }
  skip() { this.state.got[this.state.n] = []; this.next() }
  next() { const s = this.state; if (s.n + 1 < s.list.length) this.sport(s.n + 1); else if (s.list.length < 2 || !s.got.some(l => l.length)) this.back(); else { const was = this.mark; s.phase = 'end'; this.tell(was) } }
  back() {
    const s = this.state, was = this.mark; clearTimeout(this.soon); this.soon = 0
    Object.assign(s, { phase: 'lobby', run: s.run + 1, take: [], got: [], rivals: [], n: 0 }); this.now.clear()
    s.people = s.people.filter(p => p.here); this.tell(was)
  }
}
