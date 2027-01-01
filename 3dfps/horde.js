// Survival: a few people against the dead, round after round, on a map that
// opens and closes with the rounds. The host runs this one; a guest has the
// same rules of the stage in its Mirror.
import { twist, who } from './script.js'
import { roll } from './giants.js'
import { Game } from './sim.js'
import { settle } from './maps.js'
import { Stage, GRACE, move, has } from './stage.js'
import { ZEDS, summon, giant } from './zeds.js'
import { WEAPONS, NADE } from './weapons.js'
import { corner, lay, leave } from './rack.js'
import { STEP } from './shared.js'

// REST: between two rounds.
export // How many more come with each round, and how many more of them at once: late
// ones cannot be held by standing still.
const WAVE = 2.3, CROWD = 1.1, HASTE = .055
const REST = 9
const SAFE = 2.5
// Normal, hard and extreme are 10, 15 and 20 rounds. Each: how much they take, how
// many come, and how much health the end of a round gives back. A map without much
// room has less of them: map.much.
const HARD = [[.6, .65, 60], [.68, .72, 45], [.72, .74, 35]]
const hardOf = goal => HARD[goal > 15 ? 2 : goal > 10 ? 1 : 0]
// A game may be shorter than the way through the map: then some of that is left out,
// so that it ends where the way ends. OUT: the stage after the last one.
const LEAST = 8
export const OUT = 21
export const stageOf = (round, goal) => goal < LEAST || goal >= 20 ? round : round >= goal ? 20 : 1 + Math.round((round - 1) * 19 / (goal - 1))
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
    this.pace = this.map.pace || {}
    this.heals = 70
    this.crowd = o.crowd || 32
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
    nav.flow(this.soldiers.filter(p => p.alive && !p.zed).map(p => { const v = nav.closest(p.x, p.y, p.z, 3, true); return v < 0 ? nav.closest(p.x, p.rung ? p.rung.y1 : p.y, p.z, 6, true) : v }))
  }

  // ---- coming in: only between rounds, when nothing is there yet, so any free
  // place in the middle of the part will do. (With nobody left alive, whoever was
  // still loading plays on at once, or the round would never end.)
  lets(p) {
    if (p.zed || this.rests > 0 || !this.people.some(q => q.alive)) return true
    p.back = Infinity
    return false
  }
  start(p) {
    const r = this.stage.newest(), { nav } = this.map
    let best = r.at, top = Infinity
    for (let i = 0; i < 40; i++) {
      const v = nav.closest(r.x1 + this.dice() * (r.x2 - r.x1), r.at[1], r.z1 + this.dice() * (r.z2 - r.z1), 1.6, true)
      if (v < 0) continue
      const at = [nav.x[v], nav.y[v], nav.z[v]], s = Math.hypot(at[0] - r.at[0], at[2] - r.at[2])
      if (s > top || !this.world.free(at[0], at[1] + .02, at[2]) || this.stage.peril({ x: at[0], y: at[1], z: at[2] }) || this.people.some(q => q !== p && q.alive && Math.hypot(q.x - at[0], q.z - at[2]) < 1)) continue
      top = s; best = at
    }
    return best
  }
  spawn(p) { if (p.zed) return; super.spawn(p); p.safe = SAFE; p.out = 0; p.yaw = Math.atan2(p.x - this.stage.newest().at[0], p.z - this.stage.newest().at[2]) }

  unsafe(p) { return !!this.stage.peril(p) || !!this.stage.leaves(p) }
  // Where a bot has to be, if anywhere: out of what is lost, with the others,
  // and at what they left behind.
  post(p) {
    const { stage } = this, r = stage.newest(), at = ([x, y, z]) => ({ x, y, z })
    if (this.leaving !== undefined) return at(this.map.exit.at)
    if (stage.peril(p) || stage.leaves(p)) return at(r.at)
    const g = p.guns[0], w = WEAPONS[g.key], dry = (g.mag + g.spare) / (w.mag + w.spare)
    let best = null, near = dry < .4 || p.hp < 50 ? 30 : 9
    for (const k of this.packs) if (!k.gun) { const d = Math.hypot(k.x - p.x, k.y - p.y, k.z - p.z); if (d < near && !stage.peril(k)) { near = d; best = k } }
    if (best) return best
    const lead = this.soldiers.find(q => q.alive && !q.zed && !q.bot) || this.soldiers.find(q => q.alive && !q.zed)
    // Each of them has a way in to hold, on the floor where the first one is.
    const ways = this.map.holds?.filter(h => Math.abs(h[1] - lead.y) < 1.5 && !stage.peril({ x: h[0], y: h[1], z: h[2] }))
    if (ways?.length && p.bot) { const mates = this.people.filter(q => q.bot && q.alive), i = mates.indexOf(p); return at(ways[i % ways.length]) }
    if (lead !== p && Math.hypot(lead.x - p.x, lead.y - p.y, lead.z - p.z) > 9) return lead
    for (let i = 0; i < 8; i++) { const s = { x: r.x1 + this.dice() * (r.x2 - r.x1), y: r.at[1], z: r.z1 + this.dice() * (r.z2 - r.z1) }; if (lead === p || Math.hypot(lead.x - s.x, lead.z - s.z) < 11) return s }
    return at(r.at)
  }

  // For the host's messages.
  told() { return [this.round, this.left, +this.rests.toFixed(1), +(this.time - this.stage.since).toFixed(2), this.stage.n, this.stage.was] }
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
      if (p.alive) { p.brain.step(this); if (p.y < this.map.drowned) this.fall(p, p, 'sea', false); else if (p.brain.lost > 7) this.again(p); else if (this.map.traps && this.time > (p.burnt || 0) && stage.peril(p) === 'hot') { p.burnt = this.time + .5; const h = stage.trap(p); this.hurt(p, h?.dmg ? h.dmg * 1.5 : 45, p, h?.as || 'heat', false) } } else if ((p.gone = (p.gone || 0) + STEP) > 1.2) this.leaves = true
    }
    if (this.litter) { this.litter.forEach(([z, x, y, zz], i) => { const p = summon(this, z, [x, y + .1, zz], { round: this.round, hard: this.hard[0], many: this.many }); p.vx = Math.cos(i * 1.7) * 3; p.vz = Math.sin(i * 1.7) * 3 }); this.litter = null }
    if (this.leaves) { this.leaves = false; for (const p of this.soldiers.filter(p => p.zed && !p.alive && p.gone > 1.2)) this.remove(p) }
    roll(this)
    // Nobody waits for the last few that find no way.
    if (stage.t > 120 && !this.queue.length && (this.fetch = (this.fetch || 0) + STEP) > 9) { this.fetch = 0; for (const p of this.soldiers) if (p.zed && p.alive && !(this.map.nav.far[this.map.nav.closest(p.x, p.y, p.z, 3)] < 12)) { p.waits = 3; this.again(p) } }
    if (this.rests > 0) { if ((this.rests -= STEP) <= 0) this.begin() } else { this.pour(); if (this.leaving !== undefined) this.leave(); else if (!this.left) this.clear() }
  }
  // Those who play: whether they are where they may be.
  keeps(p) {
    const { stage } = this
    if (!p.alive) return
    const w = stage.peril(p)
    p.out = w ? (p.out || 0) + STEP : Math.max(0, (p.out || 0) - STEP * 2)
    // The further out, the worse it is.
    if (w && this.time > (p.burnt || 0) && (w === 'hot' || p.out > 2) && !p.away) { p.burnt = this.time + .5; const h = w === 'hot' && stage.trap(p); this.hurt(p, h ? h.dmg || 14 : 5 + stage.off(p) * 1.2, p, h ? h.as || 'heat' : w === 'water' ? 'sea' : 'gas', false) }
  }

  // ---- rounds
  begin() {
    const n = this.round, many = this.people.filter(p => !p.away).length || 1, [, much] = this.hard, boss = n % 5 === 0
    let k = Math.round((7 + n * WAVE) * (.6 + .4 * many) * much * (this.map.much || 1) * (boss ? .65 : 1))
    // Some rounds are of their own kind: see script.js.
    const is = boss ? null : twist(this.map, this.stage.n), odd = is && who(this.map, is, n)?.length !== 0 ? is : null, only = odd && who(this.map, odd, n), own = this.map.pace || {}, more = odd?.pace || {}
    if (odd) k = Math.round(k * odd.much)
    this.pace = { ...own, ...more, gap: (own.gap ?? 1) * (more.gap ?? 1), most: (own.most ?? 1) * (more.most ?? 1), swift: (own.swift ?? 1) * (more.swift ?? 1) }
    // The last round is always that of the red one.
    const foe = n >= this.goal ? 'boss' : this.map.foes[n / 5 - 1], order = this.map.foes, known = order.slice(0, Math.floor((n - 1) / 5)).filter(z => z !== 'boss'), { cast } = this.map
    this.queue = []
    // Some are there already.
    k = Math.max(3, k - (this.early || 0)); this.early = 0
    while (k--) {
      let kind = 'walker', v = this.dice()
      if (only) kind = only[v * only.length | 0]
      else for (const z of [...n > 1 ? cast.pests.slice(0, n > 3 ? 2 : 1) : [], ...known]) if ((v -= (cast.mix?.[z] ?? MIX[z]) * .62) < 0) { kind = z; break }
      this.queue.push(kind)
    }
    if (boss) {
      const z = foe, big = z === 'hulk' || z === 'brood', l = z === 'boss' ? 1 : Math.round((big ? 1 : 2) + many * (big ? .5 : 1) + n / 12)
      this.queue.splice(1, 0, ...Array(l).fill(z))
    }
    this.many = many; this.came = 0
    this.say({ e: 'round', odd: odd?.name, n, left: this.queue.length, boss: boss ? foe : '' })
  }
  // They come without end, and more and more of them, until all who live are out.
  leave() {
    const { at, r } = this.map.exit, l = this.people.filter(p => p.alive && !p.away), own = l.filter(p => !p.bot), there = p => Math.hypot(p.x - at[0], p.z - at[2]) < r && Math.abs(p.y - at[1]) < 2
    this.leaving += STEP
    this.pace = { ...this.map.pace, gap: 1.6, most: .4 + Math.min(.7, this.leaving / 90), lull: 0 }
    if (this.queue.length < 3) this.queue.push('walker', this.dice() < .4 ? this.map.cast.pests[0] : 'walker')
    if (own.length ? own.every(there) : l.some(there)) this.finish()
  }
  calls() { return this.soldiers.filter(p => p.zed && p.alive).length < 9 }
  // They do not come all at once.
  pour() {
    if (this.called > 0) { this.queue.unshift(...Array(this.called).fill(this.map.cast.boss === 'boss' ? 'walker' : this.map.cast.pests.at(-1))); this.called = 0 }
    if (!this.queue.length || (this.late -= STEP) > 0) return
    if (this.soldiers.filter(p => p.zed).length >= Math.min(this.crowd, (3 + this.many * 3 + this.round * CROWD) * (this.pace.most || 1))) return
    const at = this.hole(this.queue[0])
    const { gap = 1, burst = 0, lull = 0 } = this.pace
    this.late = Math.max(.2, 1.35 - this.round * HASTE) / (.4 + .45 * this.many) * (.6 + this.dice() * .8) * gap
    // In some places they come in waves, with silence in between.
    if (at && burst && !(++this.came % (burst + this.many * 2 + (this.round >> 2)))) this.late = lull
    if (at) { const z = this.queue.shift(), more = z === 'boss' ? { name: this.map.boss, ...giant(this.map.cast.boss) } : z === 'walker' ? { look: (this.dice() < this.map.cast.army ? 0 : 2) + (this.dice() * 2 | 0) } : {}; this.enter(summon(this, z, [at.x, at.y, at.z], { round: this.round, hard: this.hard[0], many: this.many, ...more }), at) }
  }
  enter(p, h) { if (!h.to) return; p.brain.leap({ over: h.over, b: h.to, time: h.time, how: h.how }, h.v); this.say({ e: 'enter', p: p.id, how: h.how || 'climb', d: h.time, x: h.to[0], y: h.to[1], z: h.to[2] }) }
  // Where the next one comes from: near someone, but not in front of the eyes.
  // Some ways in are only for the great ones: for: 'great'.
  hole(kind) {
    const { nav } = this.map, n = this.stage.n, live = this.soldiers.filter(p => p.alive && !p.zed)
    let best = null, top = Infinity
    const big = (ZEDS[kind]?.boss || kind === 'hulk' || kind === 'brood') && this.map.holes.some(h => h.for && has(h, n) && (h.v ??= nav.closest(...(h.to || [h.x, h.y, h.z]), 3)) >= 0 && nav.far[h.v] < 90)
    for (const h of this.map.holes) {
      // Not before the last one is out of the way.
      if (this.time - (h.used ?? -99) < .9) continue
      // Not before the wall has given way.
      if (!has(h, n) || !!h.for !== big || h.late && n === h.from && this.stage.t < h.late + .6) continue
      const v = h.v ??= nav.closest(...(h.to || [h.x, h.y, h.z]), 3)
      if (v < 0 || !(nav.far[v] < 90)) continue
      const near = live.reduce((m, p) => Math.min(m, Math.hypot(p.x - h.x, (p.y - h.y) * 1.5, p.z - h.z)), 99)
      if (near < (h.near || 5) && !big) continue
      const s = nav.far[v] + this.dice() * 26 + (this.time - (h.used ?? -99) < 3 ? 12 : 0)
      if (s < top) { top = s; best = h }
    }
    if (best) best.used = this.time
    return best
  }
  // Some rooms listen: whoever fires there wakes what is under the floor.
  say(e) {
    super.say(e)
    const at = e.e === 'shot' ? this.find(e.p) : e.e === 'boom' ? e : null, i = at && this.stage ? this.stage.hears(at) : -1
    if (i >= 0) { this.map.traps[i].heard = this.stage.t; super.say({ e: 'hush', i, x: at.x, y: at.y, z: at.z }) }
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

  // The gun of this layout, once its part is open. What lies in a part that is
  // lost is lost with it.
  racks() {
    const { find } = this.map, part = this.stage.newest()
    for (const k of this.packs) if (k.gun && this.stage.leaves(k)) k.until = this.time + GRACE
    if (!find || this.arms !== 'all' || this.laid || !find[1](part)) return
    const at = corner(this.map, part), w = WEAPONS[find[0]]
    this.laid = true
    if (at) lay(this, { x: at[0], y: at[1], z: at[2], gun: w.key, mag: w.mag, spare: w.spare, rack: 1 })
  }
  clear() {
    this.score = [0, this.round, 0]
    if (this.round >= this.goal) {
      if (!this.map.exit || this.goal < LEAST) { this.finish(); return }
      // All that is left is to get out of there.
      this.leaving = this.rests = 0
      this.stage.go(OUT)
    } else { this.round++; this.rests = REST; this.stage.go(stageOf(this.round, this.goal)) }
    this.lock()
    this.racks()
    this.lies()
    // Whoever fell is back, and everyone has all bullets again.
    for (const p of this.people) {
      if (!p.alive) { if (!p.away) p.back = Math.min(p.back, 1); continue }
      gives(p, 'all')
      p.hp = Math.min(100, p.hp + this.hard[2])
      this.say({ e: 'hurt', p: p.id, by: p.id, d: 0, hp: p.hp, head: false })
    }
    this.say({ e: 'stage', n: this.stage.n, out: this.leaving === undefined ? undefined : 1, k: this.stage.since })
  }

  // Where the map wants it, some lie in the part that just opened, and get up when
  // somebody comes near.
  lies() {
    const { lies } = this.map, { nav } = this.map
    if (!lies) return
    const r = this.stage.newest(), many = Math.min(9, Math.round((2 + this.round * .35) * lies * this.hard[1]))
    for (let i = 0, n = 0; i < many * 8 && n < many; i++) {
      const v = nav.closest(r.x1 + this.dice() * (r.x2 - r.x1), r.at[1], r.z1 + this.dice() * (r.z2 - r.z1), 1.5, true)
      if (v < 0 || !this.world.free(nav.x[v], nav.y[v] + .02, nav.z[v]) || this.stage.peril({ x: nav.x[v], y: nav.y[v], z: nav.z[v] }) || this.soldiers.some(q => q.alive && Math.hypot(q.x - nav.x[v], q.z - nav.z[v]) < (q.zed ? 1.2 : 9))) continue
      const p = summon(this, 'walker', [nav.x[v], nav.y[v], nav.z[v]], { round: this.round, hard: this.hard[0], many: this.many || 1, look: (this.dice() < this.map.cast.army ? 0 : 2) + (this.dice() * 2 | 0) })
      p.brain.sleeps = 40 + this.dice() * 20; p.low = 1; n++
      this.early = (this.early || 0) + 1
    }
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
    } else { p.deaths++; p.back = Infinity; const y = this.world.under(p.x, p.y, p.z, .4); if (y > this.map.drowned + 1) leave(this, p, y) }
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
    const what = ZEDS[p.zed].boss ? 'all' : v < all ? 'all' : v < all + few ? 'few' : v < all + few + heal ? 'heal' : ''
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
  for (const [i, g] of p.guns.entries()) { const w = WEAPONS[g.key]; if (!w.melee && (what === 'all' || i === (w.melee ? 0 : p.held) || WEAPONS[p.guns[p.held]?.key]?.melee && !i)) g.spare = what === 'all' ? w.spare : Math.min(w.spare, g.spare + w.mag * 2) }
  if (what === 'all') p.nades = NADE.count
}

// ---- what a guest needs of it, on top of its own soldiers
export const horde = {
  hears(f, h) {
    f.stage ??= new Stage(f)
    ;[f.round, f.left, f.rests] = h
    const since = f.time - h[3]
    if (f.stage.n !== h[4] || Math.abs(f.stage.since - since) > .5) { f.stage.n = h[4]; f.stage.was = h[5]; f.stage.since = since; f.stage.set() }
  },
  happened(f, e) { if (e.e === 'hush' && f.map.traps?.[e.i]) f.map.traps[e.i].heard = f.stage.t; if (e.e === 'lift') for (const p of f.mine) if (e.ids.includes(p.id)) move(p, e.d) },
  step(f) { f.stage?.set() }
}
