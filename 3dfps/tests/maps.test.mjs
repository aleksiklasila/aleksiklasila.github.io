// The layouts: the same on every phone, and good to play.
import { moodOf, timesOf, dark } from '../mood.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { run } from '../doors.js'
import { SITES, MANY, sitesFor, build, prepare, settle, judge, codeOf, mapOf, planOf } from '../maps.js'
import { find } from '../find.js'
import { Game } from '../sim.js'
import { sum } from '../shared.js'
import { seeds } from './good.mjs'

// Any numbers will do where it does not matter whether a layout works.
const some = n => Array.from({ length: n }, (_, i) => i * 7919 % 1009 + (i % 3) * 20000003)
for (const site in SITES) test(`${site}: a seed always gives the same layout, and another one a different one`, () => {
  const l = some(30), sums = l.map(s => sum(build(site, s)))
  assert.deepEqual(l.slice(0, 5).map(s => sum(build(site, s))), sums.slice(0, 5))
  assert.equal(new Set(sums).size, l.length)
})

for (const site of sitesFor('tdm')) test(`${site}: of every kind one that works is found, also among the highest numbers`, () => {
  for (const kind of Object.keys(SITES[site].plans)) {
    const o = find(site, kind); assert.ok(o, kind); assert.equal(planOf(site, o.seed), kind)
    const s = o.seed, map = build(site, s), j = judge(map), { nav, world } = j
    assert.ok(s >= 0 && s < MANY); assert.equal(sum(map), o.sum); assert.ok(o.traits.every(Number.isFinite))
    assert.equal(map.kind, kind)
    assert.deepEqual(j.bad, [], `seed ${s}`)
    assert.ok(j.ways >= 3, `seed ${s} has ${j.ways} ways`)
    assert.ok(j.floors >= map.levels.indexOf(0) + 2, `seed ${s} has ${j.floors} floors`)
    assert.equal(map.supplies.length, 2)
    for (const l of [...map.starts, map.supplies]) for (const [x, y, z] of l) {
      assert.ok(world.free(x, y + .02, z), `seed ${s}: ${x} ${y} ${z} is taken`)
      assert.ok(nav.closest(x, y, z, 2, true) >= 0, `seed ${s}: ${x} ${y} ${z} cannot be reached`)
    }
  }
})

for (const site of sitesFor('horde')) test(`${site}: of every kind one is found that can be played for all twenty rounds`, () => {
  for (const kind of Object.keys(SITES[site].plans)) {
    const { seed: s } = find(site, kind), map = build(site, s), j = judge(map)
    assert.equal(map.kind, kind)
    assert.deepEqual(j.bad, [], `seed ${s}`)
    assert.equal(j.room.length, 20)
    assert.ok(map.foes.length === 4 && map.foes.at(-1) === 'boss' && map.boss, 'something new every fifth round, and a boss at the end')
    // It is not the same place from the first round to the last.
    assert.ok(map.regions.some(r => r.from > 1), 'nothing opens')
  }
})

test('codes bring a layout back, and nothing else gets through', () => {
  for (const site of Object.keys(SITES)) for (const seed of [...some(50), 0, MANY - 1]) { const c = codeOf({ site, seed }); assert.ok(c.length <= 7); assert.deepEqual(mapOf(c), { site, seed }); assert.deepEqual(mapOf(` ${c.toLowerCase()} `), { site, seed }) }
  for (const bad of ['', null, 'R', 'X1', 'RZZZZZZ', 'R-1', '<b>', {}, 'YZZZZZZZ']) assert.equal(mapOf(bad), null)
  // One wrong letter is noticed.
  const c = codeOf({ site: 'rig', seed: 1234567 }); let wrong = 0
  for (let i = 1; i < c.length; i++) for (const d of '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ') if (d !== c[i] && mapOf(c.slice(0, i) + d + c.slice(i + 1))) wrong++
  assert.ok(wrong < 12, `${wrong}`)
})

test('shortcuts are put where there is room: one stands on a plank, and gets up a ladder', () => {
  const had = { planks: 0, ladders: 0, posts: 0 }
  for (const site of sitesFor('tdm')) for (const s of some(30)) {
    const map = prepare(site, s)
    for (const k in had) had[k] += map.extras[k]
    assert.ok(map.extras.planks < 4 && map.extras.ladders < 3 && map.extras.posts < 3)
    const r = map.solids.map(b => [b.x1, b.y1, b.z1, b.x2, b.y2, b.z2]).flat(); assert.ok(r.every(Number.isFinite))
  }
  assert.ok(had.planks > 30 && had.ladders > 60 && had.posts > 30, JSON.stringify(had))
})

test('the yard is open ground, with two containers to walk through at most', () => {
  for (const s of some(60)) {
    const { solids } = build('yard', s), roofs = solids.filter(b => b.m === 'corr' && b.y1 > 2.4 && b.y2 < 2.7 && b.y2 - b.y1 < .2)
    assert.ok(roofs.length <= 2, `seed ${s} has ${roofs.length}`)
  }
  for (const s of seeds('yard', 3)) { const m = build('yard', s); assert.ok(judge(m).indoors < (m.kind === 'build' ? .3 : .16)) }
})

test('the oil rig is two different platforms with the sea between them', () => {
  for (const s of some(60)) {
    const { solids, plan } = build('rig', s), decks = solids.filter(b => b.m === 'deck')
    assert.notEqual(plan.marks[0], plan.marks[1])
    assert.ok(decks.some(b => b.x2 < 0) && decks.some(b => b.x1 > 0) && !decks.some(b => b.x1 < 0 && b.x2 > 0), `seed ${s}`)
  }
})

test('every kind of a place is about as likely', () => {
  for (const site in SITES) { const n = {}, all = Object.keys(SITES[site].plans); for (let i = 0; i < 4000; i++) { const k = planOf(site, Math.imul(i, 40503) >>> 6); n[k] = (n[k] || 0) + 1 } for (const k of all) assert.ok(n[k] > 4000 / all.length * .75, `${site}/${k}: ${n[k]}`) }
})

test('a shutter rises for whoever is near, and shuts behind them', () => {
  const map = prepare('lock', seeds('lock')[0]), d = map.doors[0], [box, y1] = d.boxes[0], { world } = map, X = d.dx ? 0 : 1, sees = () => world.sees(d.x - X, 1.2, d.z - (1 - X), d.x + X, 1.2, d.z + (1 - X))
  const p = { alive: true, x: d.x + 9, y: 0, z: d.z }, wait = s => { for (let t = 0; t < s; t += 1 / 60) run(map, [p], 1 / 60) }
  settle(map); wait(1)
  assert.ok(!sees() && box.y1 === y1, 'shut at first')
  p.x = d.x + 1.5; wait(.2); assert.ok(!sees(), 'not at once')
  wait(1); assert.ok(sees() && world.free(d.x, 0, d.z), 'open')
  // Up in the hallway nobody opens it.
  p.y = 3.5; wait(2); assert.ok(!sees(), 'shut again')
  p.y = 0; wait(1.2); p.alive = false; wait(2); assert.ok(!sees(), 'not for the dead')
})

test('one gets up the tower in the snow, and through the tunnel below it', () => {
  for (const s of seeds('ice', 8)) {
    const map = build('ice', s), { nav } = judge(map), from = nav.closest(...map.starts[1][3], 1.6, true)
    // Wherever along the middle of the map it stands.
    for (const y of [8.7, -3]) assert.ok(Array.from({ length: 15 }, (_, i) => nav.closest(1, y, i - 7, .8, true)).some(v => v >= 0 && nav.path(from, v)), `seed ${s}: no way to ${y}`)
  }
})

test('each place has a sky for every time of day it offers, and any other word means that the layout decides', () => {
  for (const site of Object.keys(SITES)) for (const seed of some(40)) {
    for (const t of timesOf(site)) assert.ok(moodOf(site, seed, t)?.name, `${site} ${t}`)
    for (const t of [undefined, 'undefined', 'constructor', 'noon']) assert.equal(moodOf(site, seed, t), moodOf(site, seed, 'any'))
    if (timesOf(site).includes('day') && timesOf(site).includes('night')) assert.ok(dark(moodOf(site, seed, 'night')) > dark(moodOf(site, seed, 'day')))
  }
})

test('the top floor is open to all sides, and nobody splashes at the foot of it', () => {
  const map = prepare('apex', seeds('apex')[0]), g = new Game({ map, mode: 'ffa' }), p = g.add({ name: 'A', kit: ['mako', 'stub'] }), told = []
  p.link = {}; g.me = null; const say = g.say.bind(g); g.say = e => { told.push(e); return say(e) }
  Object.assign(p, { alive: true, back: 0, safe: 0, x: map.long + 20, y: -21, z: 0 }); g.drown(p)
  assert.equal(p.alive, false); assert.ok(!told.some(e => e.e === 'splash')); assert.ok(told.some(e => e.w === 'fall'))
  // The same hole on both sides: turned around, every floor lies on another one.
  for (const s of seeds('apex', 4)) { const { world, long } = prepare('apex', s); for (let x = 1; x < long; x += 2) for (let z = -12; z < 12; z += 2) assert.equal(world.under(x + .5, .1, z + .5, .05) > -1, world.under(-x - .5, .1, -z - .5, .05) > -1, `seed ${s}: ${x} ${z}`) }
})

test('one can walk up every hill and through all the water of a park', () => {
  for (const kind of Object.keys(SITES.park.plans)) {
    const map = build('park', seeds('park', 1, kind)[0]), { nav } = judge(map); let on = 0, all = 0
    for (let v = 0; v < nav.n; v++) if (Math.abs(nav.x[v]) < map.long - 1) { all++; if (nav.main[v]) on++ }
    assert.ok(on / all > .93, `${kind}: ${(on / all).toFixed(2)}`)
  }
})
