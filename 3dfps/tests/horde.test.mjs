// The survival: rounds, the dead, what opens and what is lost, and guests.
import { GREAT, webs } from '../giants.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Horde, gives, stageOf } from '../horde.js'
import { Buddy } from '../buddy.js'
import { ZEDS, ballsOf, giant, summon } from '../zeds.js'
import { GRACE, Stage, shut, water } from '../stage.js'
import { Mirror, welcome, state, told } from '../sync.js'
import { WEAPONS } from '../weapons.js'
import { prepare, sitesFor } from '../maps.js'
import { seeds } from './good.mjs'
import { STEP } from '../shared.js'

const STILL = { x: 0, z: 0, yaw: 0, pitch: 0 }
const kits = [['mako', 'stub'], ['drum', 'anvil'], ['ridge', 'stub'], ['wasp', 'stub']]
function game(site, n = 2, o = {}) {
  const g = new Horde({ map: prepare(site, seeds(site)[0]), mode: 'horde', goal: 20, level: 1, ...o })
  for (let i = 0; i < n; i++) g.add({ name: 'P' + i, kit: kits[i], team: 1 })
  run(g, .1)
  for (const p of g.people) p.back = 0
  run(g, .1)
  return g
}
const run = (g, time, f) => { for (let t = 0; t < time; t += STEP) { g.step(STILL); if (f?.() === false) return } }
const free = (g, p) => { const { nav } = g.map; for (let v = 0; v < nav.n; v++) { const d = Math.hypot(nav.x[v] - p.x, nav.z[v] - p.z); if (nav.main[v] && d > 3 && d < 7 && Math.abs(nav.y[v] - p.y) < .1) return [nav.x[v], nav.y[v], nav.z[v]] } }

test('a round begins, they come, and when all are gone the next one opens a part', () => {
  const g = game('street')
  assert.equal(g.people.filter(p => p.alive).length, 2)
  const heard = []
  run(g, 12, () => { heard.push(...g.events.splice(0)); for (const p of g.people) p.hp = 100 })
  assert.ok(heard.some(e => e.e === 'round' && e.n === 1))
  const z = g.soldiers.filter(p => p.zed)
  assert.ok(z.length > 1)
  assert.ok(z.every(p => p.team === 2 && p.bot && !p.guns.length))
  g.queue = []
  for (const p of z) g.fall(p, g.people[0], 'mako', false)
  assert.equal(g.people[0].frags, z.length)
  g.events.length = 0
  g.step(STILL)
  assert.equal(g.round, 2)
  assert.equal(g.stage.n, 2)
  assert.ok(g.events.some(e => e.e === 'stage' && e.n === 2))
})

test('every fifth round has something new in it, and the last one the boss', () => {
  const g = game('tunnel')
  for (const n of [5, 10, 15, 20]) {
    g.round = n
    g.begin()
    const kind = g.map.foes[n / 5 - 1]
    assert.ok(g.queue.includes(kind), `${kind} in round ${n}`)
    assert.ok(n === 20 || !g.map.foes.slice(n / 5).some(k => g.queue.includes(k)), `nothing of what comes later in round ${n}`)
  }
  assert.equal(g.queue.filter(k => k === 'boss').length, 1)
})

test('more people have more to do, but each of them less than alone', () => {
  const many = n => { const g = game('cube', n); g.round = 12; let s = 0; for (let i = 0; i < 5; i++) { g.begin(); s += g.queue.length } return s / 5 }
  const [a, b, d] = [1, 2, 4].map(many)
  assert.ok(b > a && d > b)
  assert.ok(b / 2 < a && d / 4 < b / 2)
})

// Turned to where nothing is in front of it.
// A way that is free as wide as a body.
const clear = (g, z) => { for (let a = 0; a < 6.3; a += .2) if ([-.45, 0, .45].every(o => [.3, .8].every(h => g.world.ray(z.x + Math.cos(a) * o, z.y + h, z.z - Math.sin(a) * o, -Math.sin(a), 0, -Math.cos(a), 3) > 2.5))) return a; return 0 }

test('armour and shells stop bullets, but not at the head', () => {
  const g = game('cube')
  const p = g.people[0], took = (kind, head) => { const z = summon(g, kind, free(g, p)); z.yaw = clear(g, z); const was = z.hp, w = WEAPONS.mako, l = ballsOf(z), at = l ? l.find(b => !!b[4] === head) : [0, head ? 1.72 : 1.1, 0], c = Math.cos(z.yaw), s = Math.sin(z.yaw), o = [z.x + at[2] * s * z.size - s * 1.2, z.y + at[1] * z.size, z.z + at[2] * c * z.size - c * 1.2]; g.shoot(p, w, o, [[s, 0, c]]); const d = was - z.hp; g.remove(z); return d }
  assert.ok(took('walker', true) > took('walker', false))
  assert.ok(took('crab', true) > took('crab', false) * 3)
  assert.ok(took('raptor', true) > took('raptor', false))
  assert.ok(took('hulk', true) > took('hulk', false) * 3)
})

test('a brood leaves small ones, and these can be shot', () => {
  const g = game('tunnel'), p = g.people[0], z = summon(g, 'brood', free(g, p))
  g.rests = 99
  g.fall(z, p, 'mako', false)
  g.step(STILL)
  const l = g.soldiers.filter(q => q.zed === 'crawler' && q.alive)
  assert.ok(l.length > 2)
  for (const q of l) { g.hurt(q, 999, p, 'mako', false); assert.ok(!q.alive) }
})

test('spiders use the ceiling, and come down from it', () => {
  const g = game('tunnel'), p = g.people[0], { nav } = g.map
  g.rests = 99; g.step(STILL)
  let up = 0, down = 0
  const l = []; for (let v = 0; v < nav.n; v++) if (nav.far[v] > 7 && nav.far[v] < 14) l.push(v)
  for (let i = 0; i < 4; i++) { const v = l[(i + .5) / 4 * l.length | 0]; summon(g, 'spider', [nav.x[v], nav.y[v], nav.z[v]]) }
  const all = g.soldiers.filter(q => q.zed), was = new Set()
  for (let i = 0; i < 60 * 25; i++) {
    p.hp = 100; g.step(STILL)
    for (const q of all) if (q.climbs) { was.add(q); if (q.y > p.y + .5) up++; assert.ok(!g.world.touch(q.x - .05, q.y + .2, q.z - .05, q.x + .05, q.y + .5, q.z + .05, () => true), 'not in a wall') } else if (was.has(q) && q.ground) down++
  }
  assert.ok(up > 30 && down > 30, `${up} ${down}`)
})

test('a crab shuts itself when its eyes are hit, and a hulk is open after it ran into a wall', () => {
  const g = game('ferry'), p = g.people[0], c = summon(g, 'crab', free(g, p)), h = summon(g, 'hulk', free(g, p))
  g.rests = 99
  const eyes = g.soft(c, true), body = g.soft(h, false)
  g.hurt(c, 5, p, 'mako', true); c.brain.prey = p; c.brain.habit(c.brain, g, p, 6, true)
  assert.ok(g.soft(c, true) < eyes / 2)
  h.vx = h.vz = 0; h.brain.rush = .8; h.brain.rams(g, null, 99, false)
  assert.ok(g.soft(h, false) > body * 2)
  for (let i = 0; i < 130; i++) h.brain.step(g)
  assert.equal(g.soft(h, false), body)
})

test('a wave over the floor hits who stands, not who jumps, and a web holds for a while', () => {
  const g = game('cube'), p = g.people[0], b = summon(g, 'boss', free(g, p))
  g.me = p; g.rests = 99; b.brain.step = () => { }
  const hit = jumps => { p.hp = 100; p.safe = 0; p.stuck = 0; b.x = p.x; b.y = p.y; b.z = p.z; GREAT.quake.lands(g, b); { const a = clear(g, p); g.waves[0].x = p.x - Math.sin(a) * 2.4; g.waves[0].z = p.z - Math.cos(a) * 2.4 } for (let i = 0; i < 60; i++) g.step({ ...STILL, jump: jumps && i > 3 && i < 7 }); return 100 - p.hp }
  assert.ok(hit(false) > 15); assert.equal(hit(true), 0)
  webs(g.soldiers, { x: p.x, y: p.y, z: p.z })
  const x = p.x, z = p.z, yaw = clear(g, p), run = () => { const a = [p.x, p.z]; for (let i = 0; i < 20; i++) g.step({ ...STILL, yaw, x: 0, z: 1 }); const d = Math.hypot(p.x - a[0], p.z - a[1]); Object.assign(p, { x, z }); return d }
  const slow = run(); p.stuck = 0
  assert.ok(slow < run() * .6)
})

test('each place has its own crowd, that is made of kinds there are', () => {
  for (const site of sitesFor('horde')) { const { cast, foes } = prepare(site, seeds(site)[0]); for (const k of [...cast.pests, ...foes]) assert.ok(ZEDS[k], k); assert.ok(giant(cast.boss).look >= 0) }
})

test('who falls is back in the next round, and nobody can get them up before', () => {
  const g = game('ferry'), [a, b] = g.people
  g.rests = 99
  g.fall(a, b, 'claw', false)
  assert.equal(a.back, Infinity)
  b.x = a.x + .8; b.y = a.y; b.z = a.z
  run(g, 6)
  assert.ok(!a.alive)
  b.hp = 20; b.guns[0].spare = 0
  g.clear()
  assert.ok(b.hp > 20 && b.hp < 100)
  assert.equal(b.guns[0].spare, WEAPONS[b.guns[0].key].spare)
  run(g, 1.4)
  assert.ok(a.alive && a.hp === 100)
})

test('who joins during a round comes in with the next one', () => {
  const g = game('street')
  g.rests = 0; g.begin()
  const p = g.add({ name: 'Late', kit: kits[2], team: 1 })
  p.back = 0
  run(g, 3, () => { for (const q of g.people) if (q.alive) q.hp = 100 })
  assert.ok(!p.alive)
  g.queue.length = 0
  for (const z of g.soldiers) if (z.zed) z.alive = false
  g.clear()
  run(g, 1.5)
  assert.ok(p.alive)
})

test('with all down it is over, alone too', () => {
  const g = game('cube', 1), p = g.people[0]
  g.fall(p, p, 'claw', false)
  assert.equal(g.over?.team, 2)
  const h = game('cube', 2)
  h.round = 7
  for (const q of h.people) h.fall(q, q, 'claw', false)
  assert.deepEqual([h.over.team, h.score[1]], [2, 6])
})

test('all rounds done is won', () => {
  const g = game('house')
  g.round = 20; g.rests = 0; g.queue = []
  g.clear()
  assert.equal(g.over.team, 1)
  assert.equal(g.score[1], 20)
})

test('a part that is lost can be left for a while, then it hurts to be there', () => {
  const g = game('street'), p = g.people[0], [x, y, z] = g.map.regions.find(r => r.until === 3).at
  g.rests = 99
  g.stage.go(3); g.round = 3; g.clear(); g.rests = 99
  Object.assign(p, { x, y, z })
  assert.ok(g.stage.leaves(p) > 0)
  run(g, 4)
  assert.equal(p.hp, 100)
  p.safe = 0
  run(g, GRACE + 3)
  assert.ok(p.hp < 100 || !p.alive)
})

test('the ship sinks, a deck after the other', () => {
  const { map } = game('ferry')
  let was = -Infinity
  for (let n = 1; n <= 20; n++) { const y = water(map, n, 99); assert.ok(y >= was); was = y; assert.ok(map.regions.some(r => r.from <= n && r.until >= n && r.at[1] > y - 1), `dry in round ${n}`) }
  assert.ok(was > map.regions[2].at[1])
})

test('gates follow from the round alone, so a guest needs no word about them', () => {
  assert.equal(shut({ open: 4 }, 3, 50), true)
  assert.equal(shut({ open: 4, late: 5 }, 4, 3), true)
  assert.equal(shut({ open: 4, late: 5 }, 4, 6), false)
  assert.equal(shut({ open: 4, shut: 6 }, 6, GRACE + 1), true)
  const map = prepare('tunnel', seeds('tunnel')[0]), a = new Stage({ map, time: 5, soldiers: [] }), b = new Stage({ map, time: 90, soldiers: [] })
  for (let n = 2; n < 21; n++) { a.go(n); b.n = n; b.was = n - 1; b.since = b.f.time; b.set(); assert.deepEqual(a.state, b.state) }
})

test('the lift takes who stands in it to the other side', () => {
  const g = game('tunnel'), p = g.people[0], l = g.map.lifts[0]
  g.rests = 99; g.round = l.from - 1; g.clear(); g.rests = 99
  Object.assign(p, { x: l.a[0], y: l.a[1] + .02, z: l.a[2] })
  run(g, 3, () => { if (Math.abs(p.y - l.b[1]) < 1) return false })
  assert.ok(Math.abs(p.y - l.b[1]) < .5)
})

test('packs give what they say', () => {
  const g = game('cube'), p = g.people[0]
  for (const q of p.guns) q.spare = 0
  gives(p, 'few')
  assert.ok(p.guns[0].spare > 0 && !p.guns[1].spare)
  gives(p, 'all')
  assert.equal(p.guns[1].spare, WEAPONS[p.guns[1].key].spare)
})

test('the gun of a layout lies where its part opens, and is taken instead of the one in the hands', () => {
  for (const [site, kind] of [['house', 'manor'], ['house', 'cottage'], ['tunnel', 'sewer'], ['ferry', 'freighter'], ['house', 'church']]) for (const s of seeds(site, 3, kind)) {
    const map = prepare(site, s), g = new Horde({ map, mode: 'horde', goal: 20, level: 1 }), p = g.add({ name: 'P', kit: ['mako', 'stub'], team: 1 }), q = g.add({ name: 'Q', kit: ['wasp', 'stub'], team: 1 })
    p.back = q.back = 0; run(g, .1)
    for (let n = 2; n <= 20; n++) { g.round = n; g.stage.go(n); g.lock(); g.racks(); if (g.laid) break; assert.ok(!map.find || n < 15, 'laid at all') }
    if (kind === 'church') { assert.ok(!g.laid); continue }
    const k = g.packs.find(k => k.rack), part = g.stage.newest()
    assert.ok(map.find[1](part) && !g.stage.peril(k), 'in its part')
    assert.ok(map.nav.path(map.nav.closest(...part.at, 3, true), map.nav.closest(k.x, k.y, k.z, 1, true)), `${site} ${s}: a way to it`)
    Object.assign(p, { x: k.x + .5, y: k.y, z: k.z, held: 2, alive: true })
    g.act(p, STILL); assert.equal(p.guns[0].key, 'mako', 'not by walking over it')
    g.act(p, { ...STILL, load: true })
    assert.deepEqual([p.guns.map(o => o.key), p.held], [[map.find[0], 'stub', 'knife'], 0])
    assert.deepEqual(g.packs.filter(k => k.gun).map(k => k.gun), ['mako'])
    g.fall(p, q, 'nade', false)
    assert.ok(g.packs.some(k => k.gun === map.find[0]), 'stays where one falls')
  }
})

test('a guest has the same round, the same gates and the same dead', () => {
  const g = game('house')
  run(g, 14, () => { for (const p of g.people) p.hp = 100 })
  g.round = 9; g.queue = []; g.clear()
  const all = [], m = new Mirror(JSON.parse(welcome(g, g.people[1].id)), t => all.push(t), () => { }, prepare('house', g.map.seed))
  assert.equal(m.round, 10)
  assert.deepEqual(m.stage.state, g.stage.state)
  assert.equal(m.soldiers.filter(p => p.zed).length, g.soldiers.filter(p => p.zed).length)
  g.events.length = 0
  g.rests = 0; g.queue = ['hulk']; g.late = 0
  g.pour()
  m.hear(JSON.parse(told(g.events, [g.people[1].id])))
  m.hear(JSON.parse(state(g)))
  const z = m.soldiers.find(p => p.zed === 'hulk')
  assert.equal(z.size, ZEDS.hulk.size)
  assert.equal(z.name, 'Hulk')
})

// Bots play a few rounds everywhere: nothing breaks, and nobody gets stuck.
for (const site of sitesFor('horde')) test(`${site}: bots get through the first rounds`, () => {
  for (const seed of seeds(site, 3).slice(1)) {
    const g = new Horde({ map: prepare(site, seed), mode: 'horde', goal: 3, level: 0 })
    for (let i = 0; i < 3; i++) { const p = g.add({ name: 'B' + i, bot: true, kit: kits[i] }); p.brain = new Buddy(p, g.map.nav, 3); p.back = 0 }
    while (!g.over && g.time < 260) { g.step(STILL); for (const e of g.events) for (const k in e) assert.ok(!Number.isNaN(e[k]), JSON.stringify(e)); g.events.length = 0 }
    assert.equal(g.over?.team, 1, `seed ${seed}: round ${g.round} after ${g.time | 0} s`)
  }
})

test('a short game goes all the way as well, and at the end one has to get out', () => {
  for (const goal of [10, 15, 20]) { const l = Array.from({ length: goal }, (_, i) => stageOf(i + 1, goal)); assert.equal(l[0], 1); assert.equal(l.at(-1), 20); assert.ok(l.every((n, i) => !i || n > l[i - 1])) }
  for (const site of sitesFor('horde')) {
    const g = game(site, 1, { goal: 10 }), [p] = g.people, { nav } = g.map
    for (let n = 1; n <= 10; n++) {
      const was = g.stage.newest().at
      g.round = n; g.queue = []; g.clear()
      if (g.over) break
      const since = g.stage.since; g.stage.since = g.time - GRACE + 1; g.stage.set(); g.lock()
      const to = g.stage.newest().at
      assert.ok(nav.path(nav.closest(...was, 3, true), nav.closest(...to, 3, true)) || g.map.lifts.length, `${site}: a way on after round ${n}`)
      assert.ok(!g.stage.peril({ x: was[0], y: was[1], z: was[2] }) || g.map.traps.length || g.map.flood, `${site}: time to leave after round ${n}`)
      g.stage.since = since
    }
    if (!g.map.exit) { assert.ok(g.over, site); continue }
    assert.ok(!g.over && g.stage.n === 21, site)
    const { at } = g.map.exit
    assert.ok(nav.closest(...at, 1.5, true) >= 0, `${site}: one can stand at the way out`)
    for (let i = 0; i < 60; i++) { p.hp = 100; g.step(STILL) }
    assert.ok(!g.over, 'not before one is there')
    Object.assign(p, { x: at[0], y: at[1], z: at[2], alive: true, hp: 100 }); g.step(STILL)
    assert.equal(g.over?.team, 1, site)
  }
})

test('a guest sees the same stages in a short game, and the way out at its end', () => {
  for (const site of ['cube', 'tunnel']) {
    const g = game(site, 2, { goal: 10 }), m = new Mirror(JSON.parse(welcome(g, g.people[1].id)), () => { }, () => { }, prepare(site, g.map.seed))
    for (let n = 1; n <= 10; n++) {
      g.events.length = 0; g.time++; g.round = n; g.queue = []; g.clear()
      m.hear(JSON.parse(told(g.events, [g.people[1].id]))); m.hear(JSON.parse(state(g)))
      assert.deepEqual([m.stage.n, m.stage.was, m.round], [g.stage.n, g.stage.was, g.round], `${site}: round ${n}`)
      assert.deepEqual(m.stage.state, g.stage.state, `${site}: gates after round ${n}`)
      assert.equal(m.map.regions.indexOf(m.stage.newest()), g.map.regions.indexOf(g.stage.newest()))
    }
    assert.equal(m.stage.n, 21); assert.ok(m.map.exit)
  }
})

test('a room that listens wakes up under whoever fires, once at a time', () => {
  for (let s = 0; ; s++) {
    const m = prepare('cube', s), h = m.traps.find(t => t.ears); if (!h) continue
    const g = new Horde({ map: m, mode: 'horde', goal: 20, level: 0 }), p = g.add({ name: 'A', kit: ['mako', 'stub'] }); g.stage.go(h.from)
    p.x = (h.x1 + h.x2) / 2; p.z = (h.z1 + h.z2) / 2; p.y = h.y
    const count = () => g.events.filter(e => e.e === 'hush').length
    g.time += 9; assert.equal(g.stage.trap(p), undefined)
    g.say({ e: 'shot', p: p.id }); g.say({ e: 'shot', p: p.id }); assert.equal(count(), 1); assert.equal(g.stage.trap(p), undefined)
    g.time += 1; assert.equal(g.stage.trap(p), h)
    g.time += 3; assert.equal(g.stage.trap(p), undefined); g.say({ e: 'shot', p: p.id }); assert.equal(count(), 2)
    return
  }
})

test('the dead keep at arm\'s length, so that nobody looks at them from within', () => {
  const g = new Horde({ map: prepare('house', 0), mode: 'horde', goal: 20, level: 0 }), p = g.add({ name: 'A', kit: ['mako', 'stub'] })
  for (let i = 0; i < 6; i++) summon(g, 'walker', [p.x + .1 * Math.cos(i), p.y, p.z + .1 * Math.sin(i)], { round: 3, hard: 1, many: 1 })
  p.safe = 1e9; for (let i = 0; i < 120; i++) { p.hp = 100; g.step({ x: 0, z: 0, yaw: 0, pitch: 0 }) }
  const near = g.soldiers.filter(z => z.zed && z.alive).map(z => Math.hypot(z.x - p.x, z.z - p.z))
  assert.ok(near.length >= 6 && Math.min(...near) > .6, near.join(' '))
})
