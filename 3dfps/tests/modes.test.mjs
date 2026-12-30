// The modes with rounds, flags and the infected, and the matches with only some guns.
import test from 'node:test'
import assert from 'node:assert/strict'
import { open } from '../modes.js'
import { sites, SET, CLEAR, FUSE } from '../rounds.js'
import { homes } from '../flags.js'
import { SITES, prepare, settle, seeds } from '../maps.js'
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
  const g = match('quarantine', 6)
  assert.ok(g.soldiers.every(p => p.team === 1))
  begins(g)
  const sick = g.soldiers.filter(p => p.turned), well = g.soldiers.filter(p => !p.turned)
  assert.equal(sick.length, 1)
  assert.equal(sick[0].guns[0].key, 'claws')
  assert.equal(g.foes(sick[0], well[0]), true)
  g.hurt(well[0], 500, sick[0], 'claw', false)
  assert.deepEqual([well[0].turned, well[0].alive, well[0].team], [true, true, 2])
  // The head is no weak spot, and standing still heals.
  assert.equal(g.soft(sick[0], true, WEAPONS.mako) * WEAPONS.mako.head, 1)
  sick[0].hp = 100
  pass(g, 2.5)
  assert.equal(sick[0].hp, 100)
  pass(g, 3)
  assert.ok(sick[0].hp > 200)
  for (const p of sick.concat(well[0])) down(g, p, well[1])
  g.step(still)
  assert.deepEqual([g.phase, g.score[1]], ['end', 1])
  assert.ok(well[1].frags > well[2].frags && well[2].frags > 0)
  assert.equal(sick[0].frags, 0)
  while (g.phase !== 'wait') g.step(still)
  pass(g, .1)
  assert.ok(g.soldiers.every(p => !p.turned && p.team === 1 && p.hp === 100 && p.guns[0].key === 'mako'))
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
  for (const site of Object.keys(SITES).filter(k => !SITES[k].horde)) for (const seed of seeds(site).slice(0, 5)) {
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
  }
})

test('every new mode comes to an end with bots, and a guest sees the same', () => {
  for (const mode of ['last', 'bomb', 'quarantine', 'flag']) {
    const map = prepare('yard', seeds('yard')[0])
    settle(map)
    const g = open({ map, mode, goal: 2, level: 2, limit: mode === 'flag' ? 240 : 0 })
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
