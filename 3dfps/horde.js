// Survival: a few people against the dead, round after round, on a map that
// opens and closes with the rounds. The host runs this one; a guest has the
// same rules of the stage in its Mirror.
import { Game } from './sim.js'
import { settle } from './maps.js'
import { Stage, move, has } from './stage.js'
import { ZEDS, summon } from './zeds.js'
import { WEAPONS, NADE } from './weapons.js'
import { STEP } from './shared.js'

// REST: between two rounds. HELP: how long it takes to get someone up.
export const REST = 9, HELP = 3
const SAFE = 2.5
// By how hard it is: how much they take, how many come. A map without much room
// has less of them: map.much.
const HARD = [[.7, .75], [.92, .9], [1.15, 1.1], [1.4, 1.3]]
// Which kinds come how often, from the round on in which they were first there.
const MIX = { runner: .2, welder: .16, hulk: .07, bloater: .1, spitter: .11 }

export class Horde extends Game {
  constructor(o) {
    super(o)
    settle(this.map)
    this.stage = new Stage(this)
    this.round = 1
    this.rests = REST - 3
    this.queue = []
    this.late = 0
    this.lives = 0
    this.heals = 70
    this.crowd = o.crowd || 22
    this.packs = []
    this.lock()
  }
  // ---- who is there
  get people() { return this.soldiers.filter(p => !p.zed) }
  get left() { return this.queue.length + this.soldiers.filter(p => p.zed && p.alive).length }
  side() { return 1 }
  soft(p, head) { return p.zed ? ZEDS[p.zed][head ? 'head' : 'body'] : 1 }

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
  spawn(p) { if (p.zed) return; super.spawn(p); p.safe = SAFE; p.out = p.help = 0; p.yaw = Math.atan2(p.x - this.stage.newest().at[0], p.z - this.stage.newest().at[2]) }
  rise(p, hp) { const { x, y, z, yaw } = p; this.place(p, x, y, z, yaw); p.life++; p.safe = SAFE; p.hp = hp; p.out = p.help = 0; p.goes = null; p.brain?.reset(); this.say({ e: 'spawn', p: p.id, x, y, z, yaw, life: p.life, kit: p.kit, rank: 0 }); this.say({ e: 'hurt', p: p.id, by: p.id, d: 0, hp, head: false }) }

  unsafe(p) { return !!this.stage.peril(p) || !!this.stage.leaves(p) }
  // Where a bot has to be, if anywhere: out of what is lost, with the others,
  // and at what they left behind.
  post(p) {
    const { stage } = this, r = stage.newest(), at = ([x, y, z]) => ({ x, y, z })
    if (stage.peril(p) || stage.leaves(p)) return at(r.at)
    const down = this.soldiers.find(q => !q.zed && !q.alive && q.life && Math.hypot(q.x - p.x, q.z - p.z) < 25 && !stage.peril(q))
    if (down) return down
    const g = p.guns[0], w = WEAPONS[g.key], dry = (g.mag + g.spare) / (w.mag + w.spare)
    let best = null, near = dry < .4 || p.hp < 50 ? 30 : 9
    for (const k of this.packs) { const d = Math.hypot(k.x - p.x, k.y - p.y, k.z - p.z); if (d < near && !stage.peril(k)) { near = d; best = k } }
    if (best) return best
    const lead = this.soldiers.find(q => q.alive && !q.zed && !q.bot) || this.soldiers.find(q => q.alive && !q.zed)
    if (lead !== p && Math.hypot(lead.x - p.x, lead.y - p.y, lead.z - p.z) > 9) return lead
    for (let i = 0; i < 8; i++) { const s = { x: r.x1 + this.dice() * (r.x2 - r.x1), y: r.at[1], z: r.z1 + this.dice() * (r.z2 - r.z1) }; if (lead === p || Math.hypot(lead.x - s.x, lead.z - s.z) < 11) return s }
    return at(r.at)
  }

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
      if (p.alive) { p.brain.step(this); if (p.y < this.map.drowned) this.fall(p, p, 'sea', false); else if (p.brain.lost > 7) this.again(p); else if (this.map.traps && this.time > (p.burnt || 0) && stage.peril(p) === 'hot') { p.burnt = this.time + .5; this.hurt(p, 45, p, 'heat', false) } } else if ((p.gone = (p.gone || 0) + STEP) > 3) this.leaves = true
    }
    if (this.leaves) { this.leaves = false; for (const p of this.soldiers.filter(p => p.zed && !p.alive && p.gone > 3)) this.remove(p) }
    if (this.rests > 0) { if ((this.rests -= STEP) <= 0) this.begin() } else { this.pour(); if (!this.left) this.clear() }
  }
  // Those who play: whether they are where they may be, and who gets up again.
  keeps(p) {
    const { stage } = this
    if (p.alive) {
      const w = stage.peril(p)
      p.out = w ? (p.out || 0) + STEP : Math.max(0, (p.out || 0) - STEP * 2)
      if (w && this.time > (p.burnt || 0) && (w === 'hot' || p.out > 3) && !p.away) { p.burnt = this.time + .5; this.hurt(p, w === 'hot' ? 14 : 5 + p.out * 1.4, p, w === 'hot' ? 'heat' : w === 'water' ? 'sea' : 'gas', false) }
      return
    }
    const by = this.soldiers.find(q => q.alive && !q.zed && Math.hypot(q.x - p.x, q.z - p.z) < 1.7 && Math.abs(q.y - p.y) < 1.5)
    p.help = by && p.life ? (p.help || 0) + STEP : 0
    if (p.help > HELP && !stage.peril(p)) this.rise(p, 60)
  }

  // ---- rounds
  begin() {
    const n = this.round, many = this.people.filter(p => !p.away).length || 1, [, much] = HARD[this.level], boss = n % 5 === 0
    let k = Math.round((7 + n * 1.3) * (.6 + .4 * many) * much * (this.map.much || 1) * (boss ? .65 : 1))
    const order = this.map.foes, known = order.slice(0, Math.floor((n - 1) / 5)).filter(z => z !== 'boss')
    this.queue = []
    while (k--) {
      let kind = 'walker', v = this.dice()
      for (const z of [...n > 2 ? ['runner'] : [], ...known]) if ((v -= MIX[z] * (.55 + n * .02)) < 0) { kind = z; break }
      this.queue.push(kind)
    }
    if (boss) {
      const z = order[Math.min(order.length, n / 5) - 1], l = z === 'boss' ? 1 : Math.round((z === 'hulk' ? 1 : 2) + many * (z === 'hulk' ? .5 : 1) + n / 12)
      this.queue.splice(1, 0, ...Array(l).fill(z))
    }
    this.many = many
    this.say({ e: 'round', n, left: this.queue.length, boss: boss ? order[Math.min(order.length, n / 5) - 1] : '' })
  }
  calls() { return this.soldiers.filter(p => p.zed && p.alive).length < 9 }
  // They do not come all at once.
  pour() {
    if (this.called > 0) { this.queue.unshift(...Array(this.called).fill('walker')); this.called = 0 }
    if (!this.queue.length || (this.late -= STEP) > 0) return
    if (this.soldiers.filter(p => p.zed).length >= Math.min(this.crowd, (2 + this.many * 4 + this.round * .4) * (this.map.much || 1))) return
    const at = this.hole()
    this.late = Math.max(.7, 2 - this.round * .06) / (.4 + .45 * this.many) / (this.map.much || 1) * (.6 + this.dice() * .8)
    if (at) { const z = this.queue.shift(), more = z === 'boss' ? { name: this.map.boss } : {}; this.enter(summon(this, z, [at.x, at.y, at.z], { round: this.round, hard: HARD[this.level][0], many: this.many, ...more }), at) }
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
    p.brain.at = -1; p.brain.to = null; p.brain.vault = null
    this.enter(p, at)
  }

  clear() {
    if (this.round >= this.goal) { this.score = [0, this.round, 0]; this.finish(); return }
    this.score = [0, this.round, 0]
    this.round++
    this.rests = REST
    this.stage.go(this.round)
    this.lock()
    for (const p of this.people) if (!p.alive && !p.away) p.back = Math.min(p.back, 1); else for (const g of p.guns) { const w = WEAPONS[g.key]; if (!w.melee) g.spare = Math.min(w.spare, g.spare + w.mag) }
    this.say({ e: 'stage', n: this.round, k: this.stage.since })
  }

  // ---- hits, ends, and what they leave behind
  hurt(p, sum, by, w, head) {
    // The living do nothing to each other.
    if (!p.zed && !by.zed && by !== p) return
    super.hurt(p, p.zed ? sum : sum * (w === 'claw' ? .8 + this.round * .02 : 1), by, w, head)
  }
  fall(p, by, w, head) {
    p.alive = false; p.hp = 0; p.row = p.multi = 0
    if (p.zed) {
      if (!by.zed) { by.frags++; by.row++; if (head) by.heads++; by.multi = this.time - by.killAt < 2 ? by.multi + 1 : 1; by.killAt = this.time }
      const b = ZEDS[p.zed].bursts
      if (b) this.boom({ id: 0, by: p.id, x: p.x, y: p.y + .8, z: p.z, ...b })
      this.drops(p, by)
    } else { p.deaths++; p.back = Infinity; p.help = 0 }
    this.say({ e: 'kill', p: p.id, by: by.id, w, head, row: by.row, multi: by.multi, list: this.tally(), score: this.score.slice(), up: 0 })
    if (p.zed || this.people.some(q => q.alive || q.away)) return
    // Alone one gets a second chance, and a third one.
    if (this.lives-- > 0) { p.back = 4; this.say({ e: 'lives', p: p.id, n: this.lives }); return }
    this.score = [0, this.round - 1, 1]
    this.finish()
  }
  drops(p, by) {
    const big = ZEDS[p.zed].boss || p.zed === 'hulk' || p.zed === 'bloater', y = this.world.under(p.x, p.y, p.z, .4)
    if (y < this.map.drowned + 1) return
    // Whoever has little left finds a little more.
    const l = this.soldiers.filter(q => q.alive && !q.zed), dry = l.reduce((m, q) => { const g = q.guns[0], w = WEAPONS[g?.key]; return w ? Math.min(m, (g.mag + g.spare) / (w.mag + w.spare)) : m }, 1), hurt = l.some(q => q.hp < 45)
    const few = .075 + (dry < .35 ? .09 : 0), all = big ? .3 : .014 + (dry < .15 ? .03 : 0), heal = .05 + (hurt ? .05 : 0), v = this.dice()
    const what = ZEDS[p.zed].boss ? 'all' : v < all ? 'all' : v < all + few ? 'few' : v < all + few + heal ? 'heal' : ''
    if (!what) return
    const k = { id: ++this.packId, x: p.x, y, z: p.z, what, from: this.time + .3, until: this.time + 28 }
    this.packs.push(k)
    this.say({ e: 'pack', id: k.id, x: k.x, y, z: k.z, what })
  }
  take(p, k) {
    if (k.what === 'heal') p.hp = Math.min(100, p.hp + 50)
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
  for (const [i, g] of p.guns.entries()) { const w = WEAPONS[g.key]; if (!w.melee && (what === 'all' || i === (w.melee ? 0 : p.held) || WEAPONS[p.guns[p.held]?.key]?.melee && !i)) g.spare = what === 'all' ? w.spare : Math.min(w.spare, g.spare + w.mag * 2) }
  if (what === 'all') p.nades = NADE.count
}

// ---- what a guest needs of it, on top of its own soldiers
export const horde = {
  // For the host's messages.
  tells: g => [g.round, g.left, +g.rests.toFixed(1), +(g.time - g.stage.since).toFixed(2)],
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
  const down = f.soldiers.find(q => q !== p && !q.zed && !q.alive && q.life && Math.hypot(q.x - p.x, q.z - p.z) < 1.7 && Math.abs(q.y - p.y) < 1.5)
  if (down) return `Getting ${down.name} up: stay close`
  if (s.lift(p) >= 0) return 'The lift goes: stay in'
  return ''
}
