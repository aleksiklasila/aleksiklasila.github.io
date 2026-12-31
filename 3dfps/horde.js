// Survival: a few people against the dead, round after round, on a map that
// opens and closes with the rounds. The host runs this one; a guest has the
// same rules of the stage in its Mirror.
import { roll } from './giants.js'
import { Game } from './sim.js'
import { settle } from './maps.js'
import { Stage, move, has } from './stage.js'
import { ZEDS, summon, giant } from './zeds.js'
import { WEAPONS, NADE } from './weapons.js'
import { STEP } from './shared.js'

// REST: between two rounds.
export const REST = 9
const SAFE = 2.5
// Normal, hard and extreme are 10, 15 and 20 rounds. Each: how much they take, how
// many come, and how much health the end of a round gives back. A map without much
// room has less of them: map.much.
const HARD = [[.6, .65, 60], [.68, .72, 45], [.72, .74, 35]]
const hardOf = goal => HARD[goal > 15 ? 2 : goal > 10 ? 1 : 0]
// Which kinds come how often, from the round on in which they were first there. A
// map may say otherwise, see cast in maps.js.
const MIX = { rats: .24, crawler: .2, hound: .2, spider: .22, raptor: .2, crab: .16, hulk: .07, brood: .1, spitter: .12, gasser: .12 }

export class Horde extends Game {
  constructor(o) {
    super(o)
    settle(this.map)
    this.stage = new Stage(this)
    this.round = 1
    this.rests = REST - 3
    this.queue = []
    this.late = 0
    this.hard = hardOf(this.goal)
    this.heals = 70
    this.crowd = o.crowd || 22
    this.packs = []
    this.lock()
  }
  // ---- who is there
  get people() { return this.soldiers.filter(p => !p.zed) }
  get left() { return this.queue.length + this.soldiers.filter(p => p.zed && p.alive).length }
  side() { return 1 }
  // open: it ran into a wall. guard: it hides its head.
  soft(p, head) { const k = ZEDS[p.zed]; return !k ? 1 : p.open ? Math.max(1, k.head) : k[head && !p.guard ? 'head' : 'body'] }

  // The ways as they are now, for the living and the dead.
  lock() {
    const { nav } = this.map
    if (!nav) return
    this.stage.state.forEach((s, i) => { nav.shut[i + 1] = s && !this.map.gates[i].trap ? 1 : 0 })
    nav.join(this.stage.newest().at)
    this.flowAt = 0
  }
  flow() {
    const { nav } = this.map
    nav.flow(this.soldiers.filter(p => p.alive && !p.zed).map(p => nav.closest(p.x, p.y, p.z, 3, true)))
  }

  // ---- coming in: near the others, or where it is safe
  start(p) {
    const r = this.stage.newest(), { nav } = this.map, mates = this.soldiers.filter(q => q.alive && !q.zed && q !== p), foes = this.soldiers.filter(q => q.alive && q.zed)
    let best = r.at, top = -Infinity
    for (let i = 0; i < 60; i++) {
      const v = nav.closest(r.x1 + this.dice() * (r.x2 - r.x1), r.at[1], r.z1 + this.dice() * (r.z2 - r.z1), 1.6, true)
      if (v < 0 || !this.world.free(nav.x[v], nav.y[v] + .02, nav.z[v]) || this.stage.peril({ x: nav.x[v], y: nav.y[v], z: nav.z[v] })) continue
      const far = (l, q0 = 99) => l.reduce((m, q) => Math.min(m, Math.hypot(q.x - nav.x[v], q.y - nav.y[v], q.z - nav.z[v])), q0), m = far(mates), f = far(foes)
      const s = Math.min(f, 12) - (m < 1 ? 50 : mates.length ? Math.min(m, 30) * .3 : Math.hypot(nav.x[v] - r.at[0], nav.z[v] - r.at[2]) * .3) + this.dice()
      if (s > top) { top = s; best = [nav.x[v], nav.y[v], nav.z[v]] }
    }
    return best
  }
  spawn(p) { if (p.zed) return; super.spawn(p); p.safe = SAFE; p.out = 0; p.yaw = Math.atan2(p.x - this.stage.newest().at[0], p.z - this.stage.newest().at[2]) }

  unsafe(p) { return !!this.stage.peril(p) || !!this.stage.leaves(p) }
  // Where a bot has to be, if anywhere: out of what is lost, with the others,
  // and at what they left behind.
  post(p) {
    const { stage } = this, r = stage.newest(), at = ([x, y, z]) => ({ x, y, z })
    if (stage.peril(p) || stage.leaves(p)) return at(r.at)
    const g = p.guns[0], w = WEAPONS[g.key], dry = (g.mag + g.spare) / (w.mag + w.spare)
    let best = null, near = dry < .4 || p.hp < 50 ? 30 : 9
    for (const k of this.packs) { const d = Math.hypot(k.x - p.x, k.y - p.y, k.z - p.z); if (d < near && !stage.peril(k)) { near = d; best = k } }
    if (best) return best
    const lead = this.soldiers.find(q => q.alive && !q.zed && !q.bot) || this.soldiers.find(q => q.alive && !q.zed)
    if (lead !== p && Math.hypot(lead.x - p.x, lead.y - p.y, lead.z - p.z) > 9) return lead
    for (let i = 0; i < 8; i++) { const s = { x: r.x1 + this.dice() * (r.x2 - r.x1), y: r.at[1], z: r.z1 + this.dice() * (r.z2 - r.z1) }; if (lead === p || Math.hypot(lead.x - s.x, lead.z - s.z) < 11) return s }
    return at(r.at)
  }

  // For the host's messages.
  told() { return [this.round, this.left, +this.rests.toFixed(1), +(this.time - this.stage.since).toFixed(2)] }
  // ---- time
  step(want) {
    super.step(want)
    if (this.over) return
    const { stage } = this
    const changed = stage.set()
    if (changed.length) this.lock()
    if ((this.flowAt -= STEP) <= 0) { this.flowAt = .35; this.flow() }
    const l = stage.carry()
    if (l) { this.say({ e: 'lift', ...l }); this.flowAt = 0 }
    for (const p of this.soldiers) {
      if (!p.zed) { this.keeps(p); continue }
      if (p.alive) { p.brain.step(this); if (p.y < this.map.drowned) this.fall(p, p, 'sea', false); else if (p.brain.lost > 7) this.again(p); else if (this.map.traps && this.time > (p.burnt || 0) && stage.peril(p) === 'hot') { p.burnt = this.time + .5; this.hurt(p, 45, p, 'heat', false) } } else if ((p.gone = (p.gone || 0) + STEP) > 1.2) this.leaves = true
    }
    if (this.litter) { this.litter.forEach(([z, x, y, zz], i) => { const p = summon(this, z, [x, y + .1, zz], { round: this.round, hard: this.hard[0], many: this.many }); p.vx = Math.cos(i * 1.7) * 3; p.vz = Math.sin(i * 1.7) * 3 }); this.litter = null }
    if (this.leaves) { this.leaves = false; for (const p of this.soldiers.filter(p => p.zed && !p.alive && p.gone > 1.2)) this.remove(p) }
    roll(this)
    if (this.rests > 0) { if ((this.rests -= STEP) <= 0) this.begin() } else { this.pour(); if (!this.left) this.clear() }
  }
  // Those who play: whether they are where they may be.
  keeps(p) {
    const { stage } = this
    if (!p.alive) return
    const w = stage.peril(p)
    p.out = w ? (p.out || 0) + STEP : Math.max(0, (p.out || 0) - STEP * 2)
    // The further out, the worse it is.
    if (w && this.time > (p.burnt || 0) && (w === 'hot' || p.out > 2) && !p.away) { p.burnt = this.time + .5; this.hurt(p, w === 'hot' ? 14 : 5 + stage.off(p) * 1.2, p, w === 'hot' ? 'heat' : w === 'water' ? 'sea' : 'gas', false) }
  }

  // ---- rounds
  begin() {
    const n = this.round, many = this.people.filter(p => !p.away).length || 1, [, much] = this.hard, boss = n % 5 === 0
    let k = Math.round((7 + n * 1.3) * (.6 + .4 * many) * much * (this.map.much || 1) * (boss ? .65 : 1))
    // The last round is always that of the red one.
    const foe = n >= this.goal ? 'boss' : this.map.foes[n / 5 - 1], order = this.map.foes, known = order.slice(0, Math.floor((n - 1) / 5)).filter(z => z !== 'boss'), { cast } = this.map
    this.queue = []
    while (k--) {
      let kind = 'walker', v = this.dice()
      for (const z of [...n > 1 ? cast.pests.slice(0, n > 3 ? 2 : 1) : [], ...known]) if ((v -= (cast.mix?.[z] ?? MIX[z]) * (.6 + n * .025)) < 0) { kind = z; break }
      this.queue.push(kind)
    }
    if (boss) {
      const z = foe, big = z === 'hulk' || z === 'brood', l = z === 'boss' ? 1 : Math.round((big ? 1 : 2) + many * (big ? .5 : 1) + n / 12)
      this.queue.splice(1, 0, ...Array(l).fill(z))
    }
    this.many = many
    this.say({ e: 'round', n, left: this.queue.length, boss: boss ? foe : '' })
  }
  calls() { return this.soldiers.filter(p => p.zed && p.alive).length < 9 }
  // They do not come all at once.
  pour() {
    if (this.called > 0) { this.queue.unshift(...Array(this.called).fill(this.map.cast.boss === 'boss' ? 'walker' : this.map.cast.pests.at(-1))); this.called = 0 }
    if (!this.queue.length || (this.late -= STEP) > 0) return
    if (this.soldiers.filter(p => p.zed).length >= Math.min(this.crowd, (2 + this.many * 4 + this.round * .4) * (this.map.much || 1))) return
    const at = this.hole()
    this.late = Math.max(.7, 2 - this.round * .06) / (.4 + .45 * this.many) / (this.map.much || 1) * (.6 + this.dice() * .8)
    if (at) { const z = this.queue.shift(), more = z === 'boss' ? { name: this.map.boss, ...giant(this.map.cast.boss) } : z === 'walker' ? { look: (this.dice() < this.map.cast.army ? 0 : 2) + (this.dice() * 2 | 0) } : {}; this.enter(summon(this, z, [at.x, at.y, at.z], { round: this.round, hard: this.hard[0], many: this.many, ...more }), at) }
  }
  enter(p, h) { if (h.to) p.brain.leap({ over: h.over, b: h.to, time: h.time }, h.v) }
  // Where the next one comes from: near someone, but not in front of the eyes.
  hole() {
    const { nav } = this.map, n = this.stage.n, live = this.soldiers.filter(p => p.alive && !p.zed)
    let best = null, top = Infinity
    for (const h of this.map.holes) {
      if (!has(h, n)) continue
      const v = h.v ??= nav.closest(...(h.to || [h.x, h.y, h.z]), 3)
      if (v < 0 || !(nav.far[v] < 90)) continue
      const near = live.reduce((m, p) => Math.min(m, Math.hypot(p.x - h.x, (p.y - h.y) * 1.5, p.z - h.z)), 99)
      if (near < (h.near || 5)) continue
      const s = nav.far[v] + this.dice() * 26 + (this.time - (h.used ?? -99) < 3 ? 12 : 0)
      if (s < top) { top = s; best = h }
    }
    if (best) best.used = this.time
    return best
  }
  // One that found no way comes again from somewhere else.
  again(p) {
    // Not before the eyes of someone, or only after a long time.
    if ((p.waits = (p.waits || 0) + 1) < 3 && this.people.some(q => q.alive && Math.hypot(q.x - p.x, q.z - p.z) < 30 && this.world.sees(q.x, q.y + 1.6, q.z, p.x, p.y + 1.4, p.z))) { p.brain.lost = 3; return }
    const at = this.hole()
    p.brain.lost = p.waits = 0
    if (!at) return
    p.x = at.x; p.y = at.y; p.z = at.z; p.vx = p.vy = p.vz = 0; p.past.length = 0
    p.brain.falls(); p.brain.at = -1; p.brain.to = null; p.brain.vault = null
    this.enter(p, at)
  }

  clear() {
    if (this.round >= this.goal) { this.score = [0, this.round, 0]; this.finish(); return }
    this.score = [0, this.round, 0]
    this.round++
    this.rests = REST
    this.stage.go(this.round)
    this.lock()
    // Whoever fell is back, and everyone has all bullets again.
    for (const p of this.people) {
      if (!p.alive) { if (!p.away) p.back = Math.min(p.back, 1); continue }
      gives(p, 'all')
      p.hp = Math.min(100, p.hp + this.hard[2])
      this.say({ e: 'hurt', p: p.id, by: p.id, d: 0, hp: p.hp, head: false })
    }
    this.say({ e: 'stage', n: this.round, k: this.stage.since })
  }

  // ---- hits, ends, and what they leave behind
  hurt(p, sum, by, w, head) {
    // The living do nothing to each other.
    if (!p.zed && !by.zed && by !== p) return
    // Some let their young go when it gets close.
    if (p.zed && ZEDS[p.zed].litter && !p.burst && p.hp - sum < p.most / 2) { p.burst = true; this.litter = [...this.litter || [], ...Array(2).fill([ZEDS[p.zed].litter, p.x, p.y, p.z])] }
    super.hurt(p, p.zed ? sum : sum * (w === 'claw' ? .8 + this.round * .02 : 1), by, w, head)
  }
  fall(p, by, w, head) {
    p.alive = false; p.hp = 0; p.row = p.multi = 0
    if (p.zed) {
      p.brain?.falls()
      if (!by.zed) { by.frags++; by.row++; if (head) by.heads++; by.multi = this.time - by.killAt < 2 ? by.multi + 1 : 1; by.killAt = this.time }
      const b = ZEDS[p.zed].bursts
      if (b) this.boom({ id: 0, by: p.id, x: p.x, y: p.y + .8, z: p.z, ...b })
      this.drops(p, by)
      const small = ZEDS[p.zed].litter
      if (small) this.litter = [...this.litter || [], ...Array(p.burst ? 2 : 4).fill([small, p.x, p.y, p.z])]
    } else { p.deaths++; p.back = Infinity }
    this.say({ e: 'kill', p: p.id, by: by.id, w, head, row: by.row, multi: by.multi, list: this.tally(), score: this.score.slice(), up: 0 })
    if (p.zed || this.people.some(q => q.alive || q.away)) return
    this.score = [0, this.round - 1, 1]
    this.finish()
  }
  drops(p, by) {
    const big = ZEDS[p.zed].boss || p.zed === 'hulk' || p.zed === 'brood', y = this.world.under(p.x, p.y, p.z, .4)
    if (y < this.map.drowned + 1) return
    // Whoever has little left finds a little more.
    const l = this.soldiers.filter(q => q.alive && !q.zed), dry = l.reduce((m, q) => { const g = q.guns[0], w = WEAPONS[g?.key]; return w ? Math.min(m, (g.mag + g.spare) / (w.mag + w.spare)) : m }, 1), hurt = l.some(q => q.hp < 45)
    const few = .075 + (dry < .35 ? .09 : 0), all = big ? .3 : .014 + (dry < .15 ? .03 : 0), heal = .05 + (hurt ? .05 : 0), v = this.dice()
    // The first heavy one of every few rounds surely has a gun, unless only some are allowed.
    const gun = big && !ZEDS[p.zed].boss && this.arms === 'all' && (this.gunAt !== (this.round / 4 | 0) || this.dice() < FIND)
    if (gun) this.gunAt = this.round / 4 | 0
    const what = gun ? FINDS[this.dice() * FINDS.length | 0] : ZEDS[p.zed].boss ? 'all' : v < all ? 'all' : v < all + few ? 'few' : v < all + few + heal ? 'heal' : ''
    if (!what) return
    const k = { id: ++this.packId, x: p.x, y, z: p.z, what, from: this.time + .3, until: this.time + 28 }
    this.packs.push(k)
    this.say({ e: 'pack', id: k.id, x: k.x, y, z: k.z, what })
  }
  take(p, k) {
    if (k.what === 'heal') p.hp = 100
    gives(p, k.what)
  }
  finish() {
    if (this.over) return
    this.over = { team: this.score[2] ? 2 : 1 }
    this.say({ e: 'over', ...this.over, list: this.tally(), score: this.score.slice() })
  }
}

// What a pack does for the hands of someone. Guests do it for themselves.
export function gives(p, what) {
  if (what === 'heal') return
  if (WEAPONS[what]) { found(p, what); return }
  for (const [i, g] of p.guns.entries()) { const w = WEAPONS[g.key]; if (!w.melee && (what === 'all' || i === (w.melee ? 0 : p.held) || WEAPONS[p.guns[p.held]?.key]?.melee && !i)) g.spare = what === 'all' ? w.spare : Math.min(w.spare, g.spare + w.mag * 2) }
  if (what === 'all') p.nades = NADE.count
}

// A gun off the ground is one more, behind the knife, until it is empty.
function found(p, key) {
  const w = WEAPONS[key], old = p.guns.findIndex(g => g.key === key)
  if (old >= 0) { p.guns[old].spare = w.spare; return }
  p.guns = [...p.guns.filter(g => !g.found), { key, mag: w.mag, spare: Math.round(w.spare * .75), found: true }]
  if (p.held >= p.guns.length || p.held !== p.guns.length - 1) p.last = p.held = Math.min(p.held, 1)
  p.held = p.guns.length - 1
  p.load = p.wait = p.aim = 0; p.up = w.draw
}
// The heavy ones carry them: which ones, and how often.
const FINDS = ['barb', 'urchin', 'salamander'], FIND = .4

// ---- what a guest needs of it, on top of its own soldiers
export const horde = {
  hears(f, h) {
    f.stage ??= new Stage(f)
    ;[f.round, f.left, f.rests] = h
    const since = f.time - h[3]
    if (f.stage.n !== h[0] || Math.abs(f.stage.since - since) > .5) { f.stage.n = h[0]; f.stage.since = since; f.stage.set() }
  },
  happened(f, e) { if (e.e === 'lift') for (const p of f.mine) if (e.ids.includes(p.id)) move(p, e.d) },
  step(f) { f.stage?.set() }
}
// What someone who plays has to know now: one line, or nothing.
export function advice(f, p) {
  const s = f.stage
  if (!s || f.over) return ''
  if (!p.alive) return ''
  const w = s.peril(p)
  if (w === 'water') return 'Under water: get up!'
  if (w === 'out') return f.map.warn || 'You cannot stay here: get back!'
  const l = s.leaves(p)
  if (l) return `This part is lost in ${l}`
  if (s.lift(p) >= 0) return 'The lift goes: stay in'
  return ''
}
