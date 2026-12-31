// The layouts: the same on every phone, and good to play.
import { moodOf, timesOf, dark } from '../mood.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { run } from '../doors.js'
import { SITES, sitesFor, build, prepare, settle, judge, seeds, codeOf, mapOf, planOf, another } from '../maps.js'
import { sum } from '../tools/sum.mjs'
import { GOOD, SUMS } from '../good.js'

for (const site of sitesFor('tdm')) {
  test(`${site}: a seed always gives the same layout, and another one a different one`, () => {
    const l = seeds(site).slice(0, 12).map(s => sum(build(site, s)))
    assert.equal(sum(build(site, seeds(site)[0])), l[0])
    assert.equal(new Set(l).size, l.length)
  })

  test(`${site}: the layouts that were found good still are the same, and good`, () => {
    assert.ok(GOOD[site].length > 300)
    assert.equal(sum(build(site, GOOD[site][0])), SUMS[site], 'maps changed: run tools/seeds.mjs')
    // One of each kind.
    for (const kind of Object.keys(SITES[site].plans)) {
      const s = GOOD[site].filter(s => planOf(site, s) === kind)[7], map = build(site, s), j = judge(map), { nav, world } = j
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
}

for (const site of sitesFor('horde')) {
  test(`${site}: a seed always gives the same layout, and all twenty rounds of it can be played`, () => {
    assert.equal(sum(build(site, GOOD[site][0])), SUMS[site], 'maps changed: run tools/seeds.mjs')
    assert.equal(new Set(seeds(site).slice(0, 8).map(s => sum(build(site, s)))).size, 8)
    for (const kind of Object.keys(SITES[site].plans)) {
      const s = GOOD[site].filter(s => planOf(site, s) === kind)[7], map = build(site, s), j = judge(map)
      assert.equal(map.kind, kind)
      assert.deepEqual(j.bad, [], `seed ${s}`)
      assert.equal(j.room.length, 20)
      assert.ok(map.foes.length === 4 && map.foes.at(-1) === 'boss' && map.boss, 'something new every fifth round, and a boss at the end')
      // It is not the same place from the first round to the last.
      assert.ok(map.regions.some(r => r.from > 1), 'nothing opens')
    }
  })
}

test('codes bring a layout back, and nothing else gets through', () => {
  for (const site of Object.keys(SITES)) for (const seed of seeds(site).slice(0, 50)) assert.deepEqual(mapOf(codeOf({ site, seed })), { site, seed })
  for (const bad of ['', null, 'R', 'X1', 'RZZZZ', 'R-1', '<b>', {}, 'YZZZ']) assert.equal(mapOf(bad), null)
})

test('the yard is open ground, with two containers to walk through at most', () => {
  for (const s of seeds('yard').slice(0, 60)) {
    const { solids } = build('yard', s), roofs = solids.filter(b => b.m === 'corr' && b.y1 > 2.4 && b.y2 < 2.7 && b.y2 - b.y1 < .2)
    assert.ok(roofs.length <= 2, `seed ${s} has ${roofs.length}`)
  }
  for (const i of [5, 60, 200]) { const m = build('yard', seeds('yard')[i]); assert.ok(judge(m).indoors < (m.kind === 'build' ? .3 : .16)) }
})

test('the oil rig is two different platforms with the sea between them', () => {
  for (const s of seeds('rig').slice(0, 60)) {
    const { solids, plan } = build('rig', s), decks = solids.filter(b => b.m === 'deck')
    assert.notEqual(plan.marks[0], plan.marks[1])
    assert.ok(decks.some(b => b.x2 < 0) && decks.some(b => b.x1 > 0) && !decks.some(b => b.x1 < 0 && b.x2 > 0), `seed ${s}`)
  }
})

test('every kind of a place is there to be played, and the next one is another', () => {
  for (const site of Object.keys(SITES)) {
    for (const kind of Object.keys(SITES[site].plans)) assert.ok(seeds(site).filter(s => planOf(site, s) === kind).length >= (SITES[site].horde ? 20 : 40), `${site}: ${kind}`)
    for (let i = 0, last; i < 20; i++) { const s = another(site, last), kind = planOf(site, s); assert.ok(seeds(site).includes(s)); assert.notEqual(kind, last); last = kind }
  }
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
  for (const s of seeds('ice').slice(0, 12)) {
    const map = build('ice', s), { nav } = judge(map), from = nav.closest(...map.starts[1][3], 1.6, true)
    // Wherever along the middle of the map it stands.
    for (const y of [8.7, -3]) assert.ok(Array.from({ length: 15 }, (_, i) => nav.closest(1, y, i - 7, .8, true)).some(v => v >= 0 && nav.path(from, v)), `seed ${s}: no way to ${y}`)
  }
})

test('each place has a sky for every time of day it offers, and any other word means that the layout decides', () => {
  for (const site of Object.keys(SITES)) for (const seed of seeds(site).slice(0, 40)) {
    for (const t of timesOf(site)) assert.ok(moodOf(site, seed, t)?.name, `${site} ${t}`)
    for (const t of [undefined, 'undefined', 'constructor', 'noon']) assert.equal(moodOf(site, seed, t), moodOf(site, seed, 'any'))
    if (timesOf(site).includes('day') && timesOf(site).includes('night')) assert.ok(dark(moodOf(site, seed, 'night')) > dark(moodOf(site, seed, 'day')))
  }
})
