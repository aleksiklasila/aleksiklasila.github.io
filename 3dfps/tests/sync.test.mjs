// The host and a guest without a network between them.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../sim.js'
import { STEP } from '../shared.js'
import { Mirror, welcome, state, told, heard, carry, infoOf, partyOf } from '../sync.js'
import { arena } from './arena.mjs'
import { lay } from '../rack.js'
import { WEAPONS } from '../weapons.js'

const still = { x: 0, z: 0, yaw: 0, pitch: 0 }
const pair = (mode = 'ffa', map = arena()) => {
  const g = new Game({ map, mode })
  g.me = g.add({ name: 'Host', kit: ['mako', 'stub'] })
  const p = g.add({ ...infoOf({ name: 'Guest', kit: ['ridge', 'stub'] }), bot: false })
  p.link = {}; p.carry = carry
  for (const q of g.soldiers) q.back = 0
  g.step(still)
  g.events.length = 0
  const m = new Mirror(JSON.parse(welcome(g, p.id)), t => heard(g, p, JSON.parse(t)), t => heard(g, p, JSON.parse(t)), arena())
  const pass = (want = still, n = 1) => {
    for (let i = 0; i < n; i++) {
      g.step(still)
      const e = told(g.events.splice(0), p.id)
      if (e) m.hear(JSON.parse(e))
      m.hear(JSON.parse(state(g)))
      m.step(want)
      m.events.length = 0
    }
  }
  return { g, p, m, pass }
}

test('a guest is in at once, where the host put them', () => {
  const { p, m } = pair()
  assert.equal(m.me.alive, true)
  assert.equal(m.me.life, p.life)
  assert.ok(Math.hypot(m.me.x - p.x, m.me.y - p.y, m.me.z - p.z) < .02)
  assert.equal(m.me.guns[0].key, 'ridge')
})

test('the host follows a guest that walks', () => {
  const { g, p, m, pass } = pair()
  g.place(p, 0, 0, 2.5, 0); m.place(m.me, 0, 0, 2.5, 0)
  pass({ ...still, x: 1 }, 40)
  assert.ok(m.me.x > 1.4)
  pass(still, 40)
  assert.ok(Math.hypot(m.me.x - p.x, m.me.z - p.z) < .1)
})

test('a guest hits the host, the host falls, and both know the count', () => {
  const { g, p, m, pass } = pair()
  g.goal = m.goal = 1
  g.place(g.me, 0, 0, -2, Math.PI); g.me.safe = 0
  g.place(p, 0, 0, 2.5, 0); m.place(m.me, 0, 0, 2.5, 0)
  pass(still, 60)
  g.me.safe = p.safe = m.me.safe = 0
  pass({ ...still, pitch: -.06, fire: true }, 90)
  assert.equal(p.frags, 1)
  assert.equal(m.me.frags, 1)
  assert.equal(m.find(g.me.id).deaths, 1)
  assert.ok(g.over && m.over)
})

test('a guest takes a gun off the ground, and the host knows what is left in the other', () => {
  const { g, p, m, pass } = pair()
  g.place(p, 0, 0, 0, 0); m.place(m.me, 0, 0, 0, 0)
  const own = m.me.guns[0].key
  lay(g, { x: .5, y: p.y, z: 0, gun: 'barb', mag: 1, spare: 9 })
  assert.equal(JSON.parse(welcome(g, p.id)).packs.find(k => k.gun).gun, 'barb', 'who comes later knows too')
  pass(still, 40)
  assert.ok(m.packs.some(k => k.gun === 'barb') && m.me.guns[0].key === own)
  m.me.guns[0].mag = 7
  pass({ ...still, load: true }, 1); pass(still, 60)
  for (const o of [m.me, p]) assert.deepEqual([o.guns[0].key, o.guns[0].spare, o.held], ['barb', 9, 0])
  for (const f of [g, m]) assert.deepEqual(f.packs.map(k => [k.gun, k.mag]), [[own, 7]])
})

test('what makes no sense is left aside', () => {
  const { g, p } = pair()
  const was = [p.x, p.y, p.z], u = { t: 'u', n: 1, life: p.life, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, b: 0, f: 0, g: 0 }
  for (const bad of [{ x: 'a' }, { x: 1e9 }, { a: null }, { life: 99 }]) heard(g, p, { ...u, ...bad })
  assert.deepEqual([p.x, p.y, p.z], was)
  const f = { t: 'f', life: p.life, w: 'ridge', o: [p.x, p.y + 1.6, p.z], d: [[0, 0, -1]], k: 0 }
  for (const bad of [{ w: 'longline' }, { w: 'toString' }, { o: [0, 90, 0] }, { d: [] }, { d: [[1, 2]] }, { d: [[0, 0, -1], [0, 0, -1]] }]) heard(g, p, { ...f, ...bad })
  assert.equal(p.shots, 0)
  for (let i = 0; i < 100; i++) heard(g, p, f)
  assert.ok(p.shots <= 8)
  assert.equal(infoOf({ name: '<b>x</b>', kit: ['nope'], team: 7 }).name, 'bxb')
  assert.ok(WEAPONS[infoOf({ kit: 5 }).kit[0]])
})

test('a guest knows the place, who holds the middle, and which crates are gone', () => {
  const map = arena(); map.supplies = [[0, 0, 0]]
  const { g, p, m, pass } = pair('hold', map), w = JSON.parse(welcome(g, p.id))
  assert.deepEqual([w.site, w.seed], ['rig', 0])
  assert.equal(m.packs.length, 1)
  assert.equal(m.packs[0].big, 1)
  g.place(g.me, 15, 0, 0, 0)
  g.place(p, 0, 0, 0, 0); m.place(m.me, 0, 0, 0, 0)
  pass(still, 130)
  assert.equal(m.holds, p.team)
  assert.ok(m.score[p.team] >= 1)
  assert.deepEqual(m.score, g.score)
  assert.equal(m.me.hp, 150)
  assert.ok(!m.packs.some(k => !k.away))
  pass(still, 30 / STEP)
  assert.equal(m.holds, g.holds)
})

test('a guest that lands hard is hurt on both sides', () => {
  const { g, p, m, pass } = pair()
  g.place(p, 0, 8, 5, 0); m.place(m.me, 0, 8, 5, 0); m.me.ground = false; p.safe = m.me.safe = 0
  pass(still, 90)
  assert.ok(p.hp < 95 && p.hp > 10, `${p.hp}`)
  assert.ok(Math.abs(m.me.hp - p.hp) < 2)
})

test('two at the screen of one guest each move and shoot on their own', () => {
  const g = new Game({ map: arena(), mode: 'ffa', goal: 5 }), team = partyOf({ name: 'Ann', with: [{ name: 'Bo', side: 'other', kit: ['ridge', 'stub'] }, null, {}, {}, {}] })
  assert.deepEqual([team.length, team[1].side, team[2].side, team[1].kit[0]], [4, 'other', 'same', 'ridge'])
  g.me = g.add({ name: 'Host', kit: ['mako', 'stub'] })
  const all = team.slice(0, 2).map(i => g.add(i)), ids = all.map(p => p.id), hear = t => { const m = JSON.parse(t); heard(g, all[m.s | 0], m) }
  for (const p of all) { p.link = {}; p.carry = carry }
  for (const q of g.soldiers) q.back = 0
  g.step(still); g.events.length = 0
  const m = new Mirror(JSON.parse(welcome(g, ids)), hear, hear, arena()), [a, b] = m.mine
  assert.deepEqual([m.me === a, a.alive, b.alive, b.name], [true, true, true, 'Bo'])
  g.place(g.me, 0, 0, -6, Math.PI)
  g.place(all[0], -3, 0, 2.5, 0); m.place(a, -3, 0, 2.5, 0); g.place(all[1], 3, 0, 2.5, 0); m.place(b, 3, 0, 2.5, 0)
  let own = 0
  for (let i = 0; i < 40; i++) {
    g.step(still)
    const l = g.events.splice(0), e = told(l, ids)
    if (e) { own += JSON.parse(e).l.filter(o => o.e === 'shot' && ids.includes(o.p)).length; m.hear(JSON.parse(e)) }
    m.hear(JSON.parse(state(g)))
    b.want = { ...still, x: 1, fire: true }
    m.step({ ...still, x: -1 })
  }
  assert.ok(a.x < -4 && b.x > 4, `${a.x} ${b.x}`)
  assert.ok(Math.hypot(all[0].x - a.x, all[0].z - a.z) < .5 && Math.hypot(all[1].x - b.x, all[1].z - b.z) < .5)
  assert.deepEqual([all[0].shots, own], [0, 0])
  assert.ok(all[1].shots > 0 && b.shots === all[1].shots)
})

test('guests are told of all that happens', async () => {
  const { readdirSync, readFileSync } = await import('node:fs'), at = new URL('../', import.meta.url)
  const code = Object.fromEntries(readdirSync(at).filter(f => f.endsWith('.js')).map(f => [f, readFileSync(new URL(f, at), 'utf8')])), told = code['sync.js'].match(/const TOLD = .*/)[0]
  // These only matter to whose hands they are, or each one makes them for itself.
  const own = ['load', 'loaded', 'stop', 'dry', 'swap', 'tink'], said = new Set(Object.values(code).flatMap(s => [...s.matchAll(/say\(\{ e: '(\w+)'/g)].map(m => m[1])))
  assert.deepEqual([...said].filter(e => !told.includes(`'${e}'`) && !own.includes(e)), [])
})
