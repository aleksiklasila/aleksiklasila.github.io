// The modes with rounds, flags and the infected, and the matches with only some guns.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open } from '../modes.js'
import { sites, SET, CLEAR, FUSE } from '../rounds.js'
import { homes } from '../flags.js'
import { SITES, prepare, settle } from '../maps.js'
import { seeds } from './good.mjs'
import { Brain, botKit } from '../bot.js'
import { Mirror, welcome, state, told, heard } from '../sync.js'
import { ARMS, WEAPONS, PRIMARY, SIDE, given } from '../weapons.js'
import { MODES, STEP } from '../shared.js'
import { arena } from './arena.mjs'

const still = { x: 0, z: 0, yaw: 0, pitch: 0 }
const field = () => { const m = arena(); m.spots = [[-12, 0, -2], [-12, 0, 6], [12, 0, -2], [12, 0, 6], [0, 0, 0]]; m.nests = [[0, 0, 0]]; return m }
function match(mode, n, o = {}) {
  const g = open({ map: field(), mode, ...o })
  for (let i = 0; i < n; i++) g.add({ name: 'P' + i, kit: ['mako', 'stub'], team: i % 2 + 1 })
  g.me = g.soldiers[0]
  for (const p of g.soldiers) p.link = p === g.me ? null : {}
  g.step(still)
  for (const p of g.soldiers) p.back = 0
  g.step(still)
  return g
}
const pass = (g, t) => { for (let i = 0; i < t / STEP; i++) g.step(still) }
const begins = g => { while (g.phase !== 'on') g.step(still) }
const down = (g, p, by) => { p.safe = 0; g.hurt(p, 9999, by, 'mako', false) }

test('in a last stand everyone has one life, and nobody moves before it begins', () => {
  const g = match('last', 4), [a, b, c, d] = g.soldiers
  assert.ok(g.soldiers.every(p => p.alive))
  assert.equal(g.frozen, true)
  begins(g)
  down(g, a, b)
  pass(g, 5)
  assert.equal(a.alive, false)
  assert.equal(g.phase, 'on')
  down(g, c, d)
  g.step(still)
  assert.deepEqual([g.phase, g.score[2]], ['end', 1])
  while (g.phase !== 'wait') g.step(still)
  pass(g, .1)
  assert.ok(g.soldiers.every(p => p.alive && p.hp === 100))
  assert.equal(g.round, 2)
})

test('who comes in the middle of a round waits for the next one', () => {
  const g = match('last', 4)
  begins(g)
  const e = g.add({ name: 'E', kit: ['mako', 'stub'], team: 1 })
  e.link = {}; e.back = 0
  pass(g, 1)
  assert.equal(e.alive, false)
})

test('a bomb is set by standing still, cleared the same way, and goes off otherwise', () => {
  for (const clears of [true, false]) {
    const g = match('bomb', 4), at = g.sites[0]
    begins(g)
    const raid = g.soldiers.find(p => p.team === g.raids), keep = g.soldiers.find(p => p.team !== g.raids)
    g.place(raid, at.x, at.y, at.z, 0)
    pass(g, SET - .5)
    assert.equal(g.bomb, null)
    pass(g, 1)
    assert.equal(g.bomb.name, at.name)
    g.place(raid, 0, 0, 10, 0)
    if (clears) { g.place(keep, at.x, at.y, at.z, 0); pass(g, CLEAR + .5); assert.equal(g.score[keep.team], 1) }
    else { pass(g, FUSE); assert.equal(g.score[raid.team], 1) }
    assert.equal(g.phase, 'end')
  }
})

test('with the bomb set the raiders may all fall, and it still counts', () => {
  const g = match('bomb', 4), at = g.sites[1]
  begins(g)
  const raid = g.soldiers.filter(p => p.team === g.raids), keep = g.soldiers.find(p => p.team !== g.raids)
  g.place(raid[0], at.x, at.y, at.z, 0)
  pass(g, SET + .3)
  for (const p of raid) down(g, p, keep)
  pass(g, 1)
  assert.equal(g.phase, 'on')
})

test('one is infected, who they get is too, and only the living are paid', () => {
  const g = match('quarantine', 5)
  assert.ok(g.soldiers.every(p => p.team === 1))
  begins(g)
  const sick = g.soldiers.filter(p => p.turned), well = g.soldiers.filter(p => !p.turned)
  assert.equal(sick.length, 1)
  assert.equal(sick[0].guns[0].key, 'claws')
  assert.equal(g.foes(sick[0], well[0]), true)
  // One hit is enough, and it is at once.
  g.hurt(well[0], WEAPONS.claws.dmg, sick[0], 'claw', false)
  assert.deepEqual([well[0].turned, well[0].alive, well[0].team], [true, true, 2])
  // The head is no weak spot, and standing still heals.
  assert.equal(g.soft(sick[0], true, WEAPONS.mako) * WEAPONS.mako.head, 1)
  sick[0].hp = 100
  pass(g, 2.5)
  assert.equal(sick[0].hp, 100)
  pass(g, 1.2)
  assert.equal(sick[0].hp, 100 + Math.ceil(sick[0].most * .1))
  for (const p of sick.concat(well[0])) down(g, p, well[1])
  g.step(still)
  assert.deepEqual([g.phase, g.score[1]], ['end', 1])
  assert.ok(well[1].frags > well[2].frags && well[2].frags > 0)
  assert.equal(sick[0].frags, 0)
  while (g.phase !== 'wait') g.step(still)
  pass(g, .1)
  assert.ok(g.soldiers.every(p => !p.turned && p.team === 1 && p.hp === 100 && p.guns[0].key === 'mako'))
})

test('two are infected first, and three when there are many; the blast of a bomb hurts nobody', () => {
  for (const [many, first] of [[8, 2], [12, 3]]) { const g = match('quarantine', many); begins(g); assert.equal(g.soldiers.filter(p => p.turned).length, first) }
  for (const site of ['yard', 'lock']) {
    const map = prepare(site, seeds(site)[0]); settle(map)
    const g = open({ map, mode: 'quarantine' })
    for (let i = 0; i < 8; i++) { g.add({ name: 'P' + i, kit: ['mako', 'stub'] }).link = {} }
    begins(g)
    assert.equal(g.soldiers.filter(p => p.turned).length, map.inside ? 1 : 2, site)
  }
  const g = match('bomb', 4); begins(g)
  const s = g.sites[0], keep = g.soldiers.find(p => p.team !== g.raids)
  g.place(keep, s.x + 3, s.y, s.z, 0)
  g.bomb = { ...s, at: g.time + .1 }
  pass(g, .3)
  assert.deepEqual([g.phase, g.score[g.raids], keep.hp], ['end', 1, 100])
})

test('a flag counts at the own one, and only when that is at home', () => {
  const g = match('flag', 4), [a, b] = g.soldiers, own = g.flags[a.team - 1], other = g.flags[b.team - 1]
  g.place(a, other.x, other.y, other.z, 0)
  g.step(still)
  assert.equal(other.by, a.id)
  own.away = true; own.lies = 99; own.x = 0; own.z = 11
  g.place(a, own.home.x, own.home.y, own.home.z, 0)
  pass(g, .1)
  assert.equal(g.score[a.team], 0)
  g.sends(own)
  pass(g, .1)
  assert.equal(g.score[a.team], 1)
  // Who falls lets go of it, and their own side brings it back by a touch.
  g.place(a, other.x, other.y, other.z, 0); g.step(still)
  g.place(a, 0, 0, 0, 0); g.step(still)
  down(g, a, b); g.step(still)
  assert.deepEqual([other.by, other.away], [0, true])
  g.place(b, other.x, other.y, other.z, 0); g.step(still)
  assert.equal(other.away, false)
})

test('the places for bombs and flags are fair and can be walked to on every map', () => {
  for (const site of Object.keys(SITES).filter(k => !SITES[k].horde)) for (const seed of seeds(site, 5)) {
    const map = prepare(site, seed)
    settle(map)
    const mid = t => [0, 2].map(i => map.starts[t].reduce((a, p) => a + p[i], 0) / map.starts[t].length), far = (p, t) => Math.hypot(p.x - mid(t)[0], p.z - mid(t)[1])
    for (const keeps of [1, 2]) {
      const l = sites(map, keeps)
      assert.equal(l.length, 2)
      assert.ok(Math.hypot(l[0].x - l[1].x, l[0].z - l[1].z) > 9, `${site} ${seed}: A and B are next to each other`)
      for (const s of l) assert.ok(far(s, keeps) < far(s, 3 - keeps), `${site} ${seed}: ${s.name} is nearer to those who bring the bomb`)
    }
    const [a, b] = homes(map)
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 20, `${site} ${seed}: flags too near`)
    // On foot, for both teams.
    const way = [1, 2].map(t => map.nav.howFar(map.starts[t])), w = (t, p) => way[t - 1]([p.x, p.y, p.z]), mean = (t, l) => (w(t, l[0]) + w(t, l[1])) / 2, one = sites(map, 1), two = sites(map, 2)
    for (const [what, d] of [['own flag', w(1, a) - w(2, b)], ['other flag', w(1, b) - w(2, a)], ['who brings it', mean(2, one) - mean(1, two)], ['who guards', mean(1, one) - mean(2, two)]]) assert.ok(Math.abs(d) < 8, `${site} ${seed}: ${what} ${d.toFixed(1)} m`)
  }
})

test('a guest has the bomb places and flags where the host has them', () => {
  for (const mode of ['bomb', 'flag']) {
    const g = match(mode, 2), map = field()
    map.spots.reverse()
    g.map.sites_ &&= [null, [{ x: 1, y: 0, z: 2, name: 'A' }, { x: 3, y: 0, z: 4, name: 'B' }], [{ x: 5, y: 0, z: 6, name: 'A' }, { x: 7, y: 0, z: 8, name: 'B' }]]
    const m = new Mirror(JSON.parse(welcome(g, g.soldiers[1].id)), () => { }, () => { }, map)
    if (mode === 'bomb') for (const t of [1, 2]) assert.deepEqual(sites(m.map, t), sites(g.map, t))
    else assert.deepEqual(m.flags.map(f => f.home), g.flags.map(f => f.home))
  }
})

test('three places: one is cleared, then taken, nobody moves it while both are there, and each pays', () => {
  const g = match('point', 4, { goal: 60 }), [a, b, c, d] = g.soldiers, o = g.points[0]
  const to = (p, x, z) => { p.x = p.ox = x; p.z = p.oz = z; p.y = 0; p.vx = p.vz = 0 }
  const stay = t => { for (let i = 0; i < t / STEP; i++) { to(a, o.x, o.z); g.step(still) } }
  for (const p of [b, c, d]) to(p, 14, 9)
  stay(4.5); assert.equal(o.team, 0); assert.ok(o.k > .8)
  stay(1); assert.equal(o.team, a.team); assert.equal(a.frags, 2)
  const s = g.score[a.team]; stay(6.2); assert.equal(g.score[a.team], s + 2)
  // The other one comes.
  to(b, o.x + 1, o.z); stay(3); assert.equal(o.team, a.team); assert.equal(o.k, 0)
  g.step(still); down(g, a, b); const k = () => { to(b, o.x, o.z); g.step(still) }
  for (let i = 0; i < 5.2 / STEP; i++) { a.back = 9; k() }
  assert.equal(o.team, 0)
  for (let i = 0; i < 5.2 / STEP; i++) { a.back = 9; k() }
  assert.equal(o.team, b.team)
})

test('three places are apart from each other and as far for both on foot, on all maps', () => {
  for (const site of Object.keys(SITES).filter(s => !SITES[s].horde)) for (const seed of seeds(site, 6)) {
    const m = prepare(site, seed); settle(m)
    const g = open({ map: m, mode: 'point' }), walk = [1, 2].map(t => m.nav.howFar(m.starts[t])), d = (p, t) => walk[t - 1]([p.x, p.y, p.z]), [a, b, c] = g.points
    for (const [p, q] of [[a, b], [b, c], [a, c]]) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 7, `${site} ${seed}`)
    const u = d(a, 1), v = d(c, 2)
    assert.ok(Math.abs(u - v) < 12 && Math.abs(d(b, 1) - d(b, 2)) < 15, `${site} ${seed}: ${u.toFixed(0)} ${v.toFixed(0)}, ${d(b, 1).toFixed(0)} ${d(b, 2).toFixed(0)}`)
  }
})

test('a tag counts for the others and not for its own side', () => {
  const g = match('tags', 4, { goal: 15 }), [a, b, c, d] = g.soldiers, to = (p, x, z) => { p.x = p.ox = x; p.z = p.oz = z; p.y = 0; p.vx = p.vz = 0 }
  to(a, 0, 0); to(b, 3, 3); to(c, -14, 0); to(d, 14, 0); g.step(still)
  down(g, b, a); assert.equal(g.score[a.team], 0); assert.equal(g.tags.length, 1)
  for (let i = 0; i < 1 / STEP; i++) { b.back = 9; to(a, 3, 3); g.step(still) }
  assert.equal(g.score[a.team], 1); assert.equal(g.tags.length, 0); assert.equal(a.frags, 2)
  // Their own one takes it away.
  down(g, d, a); for (let i = 0; i < 1 / STEP; i++) { d.back = b.back = 9; if (i === 5) { b.alive = true; b.hp = 100 } to(b, 14, 0); to(a, 0, 0); g.step(still) }
  assert.equal(g.score[a.team], 1); assert.equal(g.tags.length, 0)
  // Whoever falls by themselves leaves none.
  g.hurt(a, 999, a, 'fall', false); assert.equal(g.tags.length, 0)
})

test('the place that counts pays who is alone in it, and moves on', () => {
  const g = match('hill', 2, { goal: 100 }), [a, b] = g.soldiers, to = (p, o, x) => { p.x = p.ox = o.x + x; p.z = p.oz = o.z; p.y = o.y; p.vx = p.vz = 0 }, first = g.hill
  const run = (t, f) => { for (let i = 0; i < t / STEP; i++) { f(); g.step(still) } }
  run(3.1, () => { to(a, first, 0); to(b, first, 9) }); assert.equal(g.score[a.team], 3)
  run(2, () => { to(a, first, 0); to(b, first, 1) }); assert.equal(g.score[a.team], 3); assert.equal(g.holds, 3)
  run(41, () => { to(a, first, 9); to(b, first, 9) }); assert.notEqual(g.hill, first)
})

test('one bullet: a hit kills, a kill gives it back, and who has no life left is out', () => {
  const g = match('one', 3, { goal: 3 }), [a, b, c] = g.soldiers
  assert.deepEqual(a.guns.map(q => [q.key, q.mag, q.spare]), [['stub', 1, 0], ['knife', WEAPONS.knife.mag, WEAPONS.knife.spare]])
  assert.equal(g.packs.length, 0)
  const kill = (p, by) => { p.safe = 0; g.hurt(p, 5, by, 'stub', false); assert.ok(!p.alive) }
  a.guns[0].mag = 0; kill(b, a); assert.equal(a.guns[0].mag, 1)
  for (let i = 0; i < 2; i++) { for (let k = 0; k < 9 / STEP && !b.alive; k++) g.step(still); assert.ok(b.alive); assert.equal(b.guns[0].mag, 1); kill(b, a) }
  pass(g, 9); assert.ok(!b.alive); assert.ok(!g.over)
  for (let i = 0; i < 3; i++) { for (let k = 0; k < 9 / STEP && !c.alive; k++) g.step(still); kill(c, a) }
  g.step(still); assert.equal(g.over?.p, a.id)
})

test('every new mode comes to an end with bots, and a guest sees the same', () => {
  for (const mode of ['last', 'bomb', 'quarantine', 'flag', 'point', 'tags', 'hill', 'one']) {
    const map = prepare('yard', seeds('yard')[0])
    settle(map)
    const g = open({ map, mode, goal: mode === 'hill' ? 20 : 2, level: 2, limit: mode === 'flag' || mode === 'one' ? 240 : 0 })
    for (let i = 0; i < 8; i++) { const p = g.add({ name: 'B' + i, bot: true, kit: botKit(g.dice) }); p.brain = new Brain(p, map.nav, 2) }
    const p = g.add({ name: 'Guest', kit: ['mako', 'stub'] })
    p.link = {}
    for (const q of g.soldiers) q.back = 0
    g.step()
    const m = new Mirror(JSON.parse(welcome(g, p.id)), t => heard(g, p, JSON.parse(t)), t => heard(g, p, JSON.parse(t)), map)
    let n = 0
    while (!g.over && g.time < 700) {
      g.step()
      const e = g.events.splice(0), t = e.length && told(e, [p.id])
      if (t) m.hear(JSON.parse(t))
      if (++n % 12 === 0) {
        m.hear(JSON.parse(state(g)))
        assert.equal(m.phase, g.phase)
        assert.deepEqual([...m.score], [...g.score], mode)
        for (const q of g.soldiers) { const o = m.find(q.id); assert.equal(!!o.turned, !!q.turned, `${mode} ${q.name}`); assert.equal(o.team, q.team) }
        if (g.flags) assert.deepEqual(m.flags.map(f => f.by), g.flags.map(f => f.by))
        if (g.tags) assert.deepEqual(m.tags.map(t => t.id), g.tags.map(t => t.id))
        if (g.hills) assert.deepEqual([m.hill, m.holds], [g.hill, g.holds])
        if (g.sites) { assert.equal(m.raids, g.raids); assert.equal(!!m.bomb, !!g.bomb) }
      }
      m.step(still)
    }
    assert.ok(g.over, `${mode} has no end`)
  }
})

test('with only some guns everyone has one of them, whatever they chose', () => {
  for (const [k, a] of Object.entries(ARMS)) {
    for (const kit of [['mako', 'stub'], ['longline', 'anvil'], [undefined, 'nope']]) { const l = given(k, kit); assert.equal(l.at(-1), 'knife'); assert.equal(l.length, 1 + !!a.main.length + !!a.side.length); for (const w of l) assert.ok(w === 'knife' || a.main.includes(w) || a.side.includes(w)) }
    for (const w of a.main) assert.ok(PRIMARY.includes(w))
    for (const w of a.side) assert.ok(SIDE.includes(w))
  }
  const g = match('tdm', 2, { arms: 'sniper' })
  assert.ok(g.soldiers.every(p => WEAPONS[p.guns[0].key].scope || WEAPONS[p.guns[0].key].kind === 'Marksman rifle'))
  assert.equal(g.soldiers[0].nades, 0)
  assert.equal(open({ map: field(), mode: 'tdm', arms: 'cannons' }).arms, 'all')
})

test('every mode has a goal among its goals', () => { for (const k in MODES) assert.ok(!MODES[k].goals.length || MODES[k].goals.includes(MODES[k].goal), k) })
