// Modes that are played in rounds, with one life in each: who falls watches the
// others until the next one. First a short wait, then the round, then its end.
//   Last stand: the side that is left wins the round.
//   Bomb: one side brings a bomb to one of two places, the other one keeps it away.
//   Quarantine: one or two are infected, and whoever they get is one of them.
import { Game, ranking } from './sim.js'
import { ZEDS } from './zeds.js'
import { STEP } from './shared.js'
import { ways, uneven } from './even.js'

const PHASES = ['wait', 'on', 'end']
const mean = l => [0, 1, 2].map(i => l.reduce((a, p) => a + p[i], 0) / l.length)
const gap = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.6, a.z - b.z)
const still = p => Math.hypot(p.vx, p.vz) < .7 && p.ground

export class Rounds extends Game {
  constructor(o) {
    super(o)
    this.limit = 0
    this.round = 0
    this.next_ = true
    this.starts_()
  }
  starts_() { this.round++; this.go('wait', this.rules.wait) }
  // Every phase says when it ends.
  go(phase, t, more) { this.phase = phase; this.till = this.time + t; this.say({ e: 'phase', to: phase, n: this.round, t, ...more }) }
  lets(p) { if (this.phase === 'wait') return true; p.back = Infinity; return false }

  spawn(p) { super.spawn(p); p.safe = 0 }
  hurt(p, sum, by, w, head) { if (this.phase === 'on' || by === p) super.hurt(p, sum, by, w, head) }
  fall(p, by, w, head) {
    this.falls(p, by, head)
    if (by === p && this.phase === 'on' && w !== 'bomb') p.frags--
    p.back = this.phase === 'wait' ? 1 : Infinity
    if (this.phase === 'on') this.left(p, w)
    this.tells(p, by, w, head)
  }
  alive(t) { return this.soldiers.filter(p => p.alive && p.team === t).length }

  step(want) {
    super.step(want)
    if (this.over) return
    const late = this.time >= this.till
    if (this.phase === 'on') { this.plays(); if (this.phase === 'on') { const won = this.won(late); if (won !== undefined) this.ends(won) } }
    else if (late && this.phase === 'wait') { if (this.begins()) this.go('on', this.rules.time) }
    else if (late) {
      if (this.done()) { this.finish(); return }
      this.clean()
      for (const p of this.soldiers) { if (p.away) continue; p.back = 0; p.alive = false }
      this.starts_()
    }
  }
  clean() { for (const k of this.packs) if (!k.big) k.until = 0; this.nades.length = 0 }
  // Nothing begins before there are two sides.
  begins() { if (this.alive(1) && this.alive(2)) return true; this.till = this.time + 1; return false }
  plays() { }
  // Who won: a team, 0 for nobody, undefined as long as it goes on.
  won(late) { const a = this.alive(1), b = this.alive(2); return a && b && !late ? undefined : a === b ? 0 : a > b ? 1 : 2 }
  ends(won, more) { if (won) this.score[won]++; this.go('end', this.rules.after || 5, { won, score: this.score.slice(), list: this.tally(), ...more }) }
  done() { return Math.max(...this.score) >= this.goal }
  told() { return [PHASES.indexOf(this.phase), this.round, +(this.till - this.time).toFixed(2)] }
}

// ---- the bomb
export const SET = 6, CLEAR = 6, FUSE = 40, NEAR = 1.9
// Where it can be brought to, for each side that has to keep it away: two places
// far from each other, nearer to those who guard them. Both sides get them at
// once, so that the way there is as long whoever brings it, and whoever guards.
export const sites = (map, keeps) => (map.sites_ ??= pairs(map))[keeps]
function pairs(map) {
  const way = ways(map), [one, two] = [1, 2].map(t => grounds(map, t, way))
  let best, top = -Infinity
  for (const p of one) for (const q of two) { const v = p.v + q.v - uneven(p.raid - q.raid) - uneven(p.guard - q.guard); if (v > top) { top = v; best = [p, q] } }
  return [null, ...best.map(o => o.l.map(o => o.s).sort((p, q) => p[2] - q[2] || p[0] - q[0]).map(([x, y, z], i) => ({ x, y, z, name: 'AB'[i] })))]
}
// The best pairs of places for one side to guard.
function grounds(map, keeps, way) {
  const d = mean(map.starts[keeps]), a = mean(map.starts[3 - keeps]), dx = d[0] - a[0], dz = d[2] - a[2], l = dx * dx + dz * dz || 1
  const flat = (s, m) => Math.hypot(s[0] - m[0], s[2] - m[2])
  const free = ([x, y, z]) => { let n = 0; for (let i = 0; i < 8; i++) { const u = x + Math.sin(i * .785) * 1.5, v = z + Math.cos(i * .785) * 1.5; if (Math.abs(map.world.under(u, y + .4, v, .1) - y) < .2) n++ } return n }
  const l1 = map.spots.map(s => { const t = ((s[0] - a[0]) * dx + (s[2] - a[2]) * dz) / l; return { s, t, v: -Math.abs(t - .68) * 40 + free(s) * 1.6 - Math.abs(s[1]) * .6 } }).filter(o => o.t > .53 && o.t < .92 && flat(o.s, d) < flat(o.s, a))
  const pool = l1.length > 1 ? l1 : map.spots.map(s => ({ s, v: 0 }))
  for (const p of pool) p.d = [0, way(p.s, 1), way(p.s, 2)]
  const l2 = []
  pool.forEach((p, i) => { for (const q of pool.slice(i + 1)) l2.push({ l: [p, q], v: p.v + q.v + Math.min(28, Math.hypot(p.s[0] - q.s[0], (p.s[1] - q.s[1]) * 2, p.s[2] - q.s[2])) * 2.2, raid: (p.d[3 - keeps] + q.d[3 - keeps]) / 2, guard: (p.d[keeps] + q.d[keeps]) / 2 }) })
  // Never next to each other, wherever there are two that are not.
  const apart = l2.filter(({ l: [p, q] }) => flat(p.s, q.s) > 13)
  return (apart.length ? apart : l2).sort((a, b) => b.v - a.v).slice(0, 80)
}
// The sides change after each round that somebody won, so both do the same.
export const raider = n => n % 2 ? 1 : 2

export class Bomb extends Rounds {
  // At once, so that a guest who comes before the first round is told them.
  constructor(o) { super(o); sites(this.map, 1) }
  starts_() { super.starts_(); this.bomb = null; this.works = null; this.raids = raider(this.round); this.sites = sites(this.map, 3 - this.raids); this.aims = this.dice() < .5 ? 0 : 1; for (const p of this.soldiers) p.job = null }
  // The one who stands still at the right place works on it.
  plays() {
    const team = this.bomb ? 3 - this.raids : this.raids, can = p => p?.alive && p.team === team && still(p) && this.time - p.shotAt > .4 && (this.bomb ? gap(p, this.bomb) < NEAR : this.sites.some(s => gap(p, s) < NEAR))
    let w = this.works
    if (w && !can(w.p)) w = this.works = null
    if (!w) { const p = this.soldiers.find(can); if (p) { this.works = w = { p, t: 0 }; this.say({ e: 'bomb', do: this.bomb ? 'clears' : 'sets', p: p.id }) } }
    if (w && (w.t += STEP / (this.bomb ? CLEAR : SET)) >= 1) {
      this.works = null
      w.p.frags += 2
      if (this.bomb) { this.say({ e: 'bomb', do: 'clear', p: w.p.id, list: this.tally() }); this.bomb = null; this.ends(3 - this.raids, { why: 'clear' }); return }
      const s = this.sites.reduce((a, b) => gap(w.p, a) < gap(w.p, b) ? a : b)
      this.bomb = { x: s.x, y: s.y, z: s.z, name: s.name, at: this.time + FUSE }
      this.till = this.bomb.at + 1
      this.say({ e: 'bomb', do: 'set', p: w.p.id, s: s.name, t: FUSE, list: this.tally() })
    }
    if (this.bomb && this.time >= this.bomb.at) {
      const b = this.bomb
      this.bomb = null
      // It ends the round, and hurts nobody.
      this.ends(this.raids, { why: 'boom' })
      this.say({ e: 'boom', id: 0, x: b.x, y: b.y + .5, z: b.z, big: 1 })
    }
  }
  won(late) {
    const a = this.alive(this.raids), d = this.alive(3 - this.raids)
    if (!d) return this.raids
    if (this.bomb) return undefined
    return !a || late ? 3 - this.raids : undefined
  }
  told() { const b = this.bomb, w = this.works; return [...super.told(), b ? [b.x, b.y, b.z, b.name, +(b.at - this.time).toFixed(2)] : 0, w ? [w.p.id, +w.t.toFixed(2)] : 0] }

  // What a bot does here: the raiders all go to the same place, the others share
  // both. With the bomb set it is all about that one.
  post(p) {
    if (this.phase !== 'on') return null
    const raids = p.team === this.raids, round = (s, r) => { const l = this.map.spots.filter(q => { const d = Math.hypot(q[0] - s.x, (q[1] - s.y) * 2, q[2] - s.z); return d > 1 && d < r }), q = l[this.dice() * l.length | 0]; return q ? { x: q[0], y: q[1], z: q[2] } : s }
    if (this.bomb) return raids ? round(this.bomb, 14) : this.works && this.works.p !== p ? round(this.bomb, 9) : this.bomb
    const s = this.sites[raids ? this.aims : this.nth(p) % 2]
    if (!raids) return round(s, 12)
    const lead = this.soldiers.find(q => q.alive && q.bot && q.team === p.team)
    return lead === p || gap(p, s) > 16 ? s : round(s, 9)
  }
  unsafe(p) { return p.team === this.raids ? !this.bomb && this.sites.some(s => gap(p, s) < 10) : !!this.bomb && this.time > this.bomb.at - 18 }
  // How long it stays when it is there.
  stays(p, to) { const w = this.bomb || this.sites.find(s => gap(s, to) < .5); return w && gap(w, to) < .5 ? SET + 2 : 2.5 + this.dice() * 4 }
}

// ---- the infected
const well = p => { p.zed = ''; p.turned = false; p.size = 1; p.most = 100; p.team = 1 }
export class Quarantine extends Rounds {
  side() { return 1 }
  foes(a, b) { return a !== b && a.team !== b.team }
  starts_() {
    super.starts_()
    for (const p of this.soldiers) this.cures(p)
  }
  cures(p) { well(p); p.rank = 0; p.job = null }
  add(info) { const p = super.add({ ...info, team: 1 }); return p }
  begins() {
    const l = this.soldiers.filter(p => p.alive)
    if (l.length < 2) { this.till = this.time + 1; return false }
    // Those who were it the least, by lot. Inside there is nowhere to get
    // away to, so one of them less.
    const n = Math.max(1, (l.length < 6 ? 1 : l.length < 12 ? 2 : 3) - (this.map.inside ? 1 : 0)), first = l.map(p => [p, (p.hosts || 0) + this.dice()]).sort((a, b) => a[1] - b[1]).slice(0, n).map(a => a[0])
    this.first = l.length
    for (const p of first) { p.hosts = (p.hosts || 0) + 1; this.turn(p, null) }
    return true
  }
  // by: who did it, nobody for the first ones.
  turn(p, by) {
    const zed = by ? 'sick' : 'host', { hp } = ZEDS[zed]
    Object.assign(p, { team: 2, zed, turned: true, size: ZEDS[zed].size, hp, most: hp, still: 0, job: null })
    this.arm(p)
    p.row = 0
    p.brain?.reset()
    if (by) { by.rank++; by.row++; p.deaths++ }
    this.say({ e: 'turn', p: p.id, by: by?.id || 0, zed, hp: p.hp, list: this.tally() })
  }
  // Their head is no weak spot, and no fall hurts them.
  lands(p, v) { if (!p.turned) super.lands(p, v) }
  soft(p, head, w) { return p.turned && head ? 1 / w.head : 1 }
  hurt(p, sum, by, w, head) {
    if (this.phase !== 'on' && by !== p) return
    if (by.turned && !p.turned && p.alive && p.hp <= sum) { this.say({ e: 'hurt', p: p.id, by: by.id, d: Math.ceil(p.hp), hp: 0, head: false }); this.turn(p, by); return }
    super.hurt(p, sum, by, w, head)
  }
  fall(p, by, w, head) {
    // Whoever dies on their own is one of them too.
    const alone = !p.turned && this.phase === 'on'
    super.fall(p, by, w, head)
    if (by !== p && p.turned) by.rank += 3
    if (alone) { p.back = 3; p.falls = true }
  }
  lets(p) {
    if (p.falls && this.phase === 'on') { p.falls = false; p.after = true; return true }
    return super.lets(p)
  }
  spawn(p) { super.spawn(p); if (p.after) { p.after = false; this.turn(p, p); p.rank = Math.max(0, p.rank - 1); p.deaths-- } }
  plays() {
    for (const p of this.soldiers) if (p.turned && p.alive) {
      // A tenth for every while they stand still, and nothing when hit.
      p.still = still(p) && this.time - p.hurtAt > .6 ? (p.still || 0) + STEP : 0
      if (p.still < HEALS) continue
      p.still = 0
      p.hp = Math.min(p.most, p.hp + Math.ceil(p.most * .1))
    }
  }
  won(late) {
    if (!this.alive(1) && !this.soldiers.some(p => p.falls)) return 2
    if (!this.alive(2) && !this.soldiers.some(p => p.falls)) return 1
    return late ? 1 : undefined
  }
  // Only who is still alive gets what they earned.
  ends(won) {
    for (const p of this.soldiers) { if (p.alive) p.frags += p.rank + (p.team === won ? won === 1 ? 20 : 1 : 0); p.rank = 0 }
    if (won) this.score[won]++
    this.go('end', this.rules.after || 5, { won, score: this.score.slice(), list: this.tally() })
  }
  falls(p, by, head) { const f = by.frags, g = p.frags; super.falls(p, by, head); by.frags = f; p.frags = g }
  done() { return this.round >= this.goal }
  finish() {
    if (this.over) return
    const l = ranking(this)
    this.over = { p: l.length > 1 && l[0].frags === l[1].frags && l[0].deaths === l[1].deaths ? 0 : l[0]?.id || 0 }
    this.say({ e: 'over', ...this.over, list: this.tally(), score: this.score.slice() })
  }
  post(p) {
    if (p.turned) {
      // After the same one as before, unless somebody is clearly nearer.
      let best = null, near = Infinity
      for (const q of this.soldiers) if (q.alive && !q.turned) { const d = gap(p, q) * (q.id === p.prey ? .65 : .8 + this.dice() * .4); if (d < near) { near = d; best = q } }
      p.prey = best?.id
      if (p.hp < p.most * .35 && this.time - p.hurtAt > 1.5 && best && gap(p, best) > 12 && this.dice() < .5) return { x: p.x, y: p.y, z: p.z, rest: true }
      return best
    }
    // A place to hold, high and with a view: near enough to the others to help, but
    // not within their reach, as any of them may be the next.
    const far = s => { let m = Infinity; for (const q of this.soldiers) if (q !== p && q.alive && !q.turned && q.job) m = Math.min(m, Math.hypot(q.job[0] - s[0], (q.job[1] - s[1]) * 2, q.job[2] - s[2])); return m }
    if (!p.job || this.dice() < .12 || far(p.job) < 4) {
      const { nests, spots } = this.map
      let best = p.job, top = -Infinity
      for (let i = 0; i < 12; i++) {
        const l = nests.length && (i < 7 || !spots.length) ? nests : spots, s = l[this.dice() * l.length | 0], d = far(s), v = (d < 5 ? d * 4 - 40 : d < 20 ? 6 : 0) + this.dice() * 9
        if (v > top) { top = v; best = s }
      }
      p.job = best
    }
    const [x, y, z] = p.job
    return { x, y, z }
  }
  unsafe(p) { return p.turned }
  // Across the open they would only be shot.
  sneaks(p) { return p.turned }
  stays(p, to) { return p.turned ? to.rest ? HEALS * 2 + .5 : 0 : 5 + this.dice() * 8 }
}
export const HEALS = 3

// ---- for a guest
const base = (f, h) => { f.phase = PHASES[h[0]]; f.round = h[1]; f.till = f.time + h[2] }
const happened = (f, e) => { if (e.e === 'phase') { f.phase = e.to; f.round = e.n; f.till = f.time + e.t; if (e.score) f.score = e.score; if (e.list) f.count_(e.list); if (e.to === 'wait') for (const p of f.soldiers) p.rank = 0 } }
export const rounds = { hears: base, happened }
export const bomb = {
  hears(f, h) {
    base(f, h)
    f.raids = raider(f.round); f.sites = sites(f.map, 3 - f.raids)
    const b = h[3], w = h[4]
    f.bomb = b ? { x: b[0], y: b[1], z: b[2], name: b[3], at: f.time + b[4] } : null
    f.works = w ? { p: f.find(w[0]), t: w[1] } : null
  },
  happened(f, e) { happened(f, e); if (e.e === 'phase' && e.to === 'wait') { f.raids = raider(e.n); f.sites = sites(f.map, 3 - f.raids); f.bomb = f.works = null } if (e.e === 'bomb' && e.list) f.count_(e.list) }
}
export const quarantine = {
  hears: base,
  happened(f, e) {
    happened(f, e)
    if (e.e === 'spawn') { const p = f.find(e.p); if (p) { well(p); f.arm(p) } }
    // All at once, as the host does it.
    if (e.e === 'phase' && e.to === 'wait') for (const p of f.soldiers) well(p)
    if (e.e === 'turn') { const p = f.find(e.p); if (p) { Object.assign(p, { team: 2, zed: e.zed, turned: true, size: ZEDS[e.zed].size, hp: e.hp, most: e.hp }); f.arm(p) } f.count_(e.list) }
  }
}
