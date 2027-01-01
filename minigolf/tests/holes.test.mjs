// The holes: the same for the same seed, and good to play.
import test from 'node:test'
import assert from 'node:assert/strict'
import { SPOTS, PLACES, LEVELS, LONGS, KINDS, build, clash, crowded, bareRun } from '../holes.js'
import { judge, careless, Flow } from '../bot.js'
import { pool, holes, plan, make, codeOf, courseOf, fresh, swap, one, LENGTHS, TOUR, MIXED } from '../courses.js'
import { Records, idOf, medal } from '../records.js'

const flat = h => JSON.stringify([h.patches, h.segs, h.posts, h.movers, h.pipes, h.cup, h.tee])

test('a seed always gives the same hole', () => {
  for (const kind in KINDS) assert.equal(flat(build('canyon', 2, 11, 2, kind)), flat(build('canyon', 2, 11, 2, kind)))
  assert.notEqual(flat(build('canyon', 2, 11, 0, 'lane')), flat(build('canyon', 2, 12, 0, 'lane')))
})
test('there are plenty everywhere, and nothing in them collides', () => {
  const kinds = new Set()
  for (const p of SPOTS) for (const l of LEVELS.keys()) for (const long of LONGS.keys()) {
    const all = pool(p, l, long), n = new Set()
    for (const { tier, seed, par } of all) { assert.ok(par >= 2 && par <= 9); const h = build(p, tier, seed, long); n.add(h.kind); kinds.add(h.kind); assert.equal(clash(h), '', `${p} ${l} ${long} ${seed} ${h.kind}`); assert.equal(crowded(h), '', `${p} ${l} ${long} ${seed} ${h.kind}`); assert.ok(bareRun(h) <= 2.5 || ['pier', 'pipes'].includes(h.kind), `bare lane: ${p} ${l} ${long} ${seed} ${h.kind}`) }
    assert.ok(all.length >= 9 && n.size >= 6, `${p} ${l} ${long}: ${all.length} ${n.size}`)
  }
  assert.equal(kinds.size, Object.keys(KINDS).length)
})
test('each level is harder than the one before, whatever the place and the length', () => {
  for (const p of SPOTS) for (const long of LONGS.keys()) for (const l of LEVELS.keys()) {
    const all = pool(p, l, long).map(h => h.hard)
    assert.ok(all.every((v, i) => !i || v >= all[i - 1]))
    // A short one of a level is harder than a huge one of the level before, too.
    if (l) for (const other of LONGS.keys()) for (const q of SPOTS) assert.ok(all[0] > pool(q, l - 1, other).at(-1).hard, `${p} ${l} ${long}`)
  }
  // The cup is the same for all: only the way there differs.
  assert.equal(new Set(SPOTS.flatMap(p => [...LEVELS.keys()].map(l => make({ ...pool(p, l, 0)[0], place: p, level: l, long: 0 }).cup.r))).size, 1)
})
test('the length one asks for is what one gets', () => {
  // How far it is along the ground from the tee to the cup.
  const way = long => { let sum = 0, n = 0; for (const p of SPOTS) for (const { tier, seed } of pool(p, 1, long).slice(0, 12)) { const h = build(p, tier, seed, long), d = new Flow(h).dist(h.tee.x, h.tee.y, h.tee.z); assert.ok(d < 99); sum += d; n++ } return sum / n }
  const l = [...LONGS.keys()].map(way)
  for (let i = 1; i < l.length; i++) assert.ok(l[i] > l[i - 1] * 1.25, l.join())
  for (const count of LENGTHS) for (let long = 0; long < MIXED; long++) assert.ok(plan({ place: 'garden', level: 0, count, long, seed: 9 }).every(h => h.long === long))
  assert.equal(new Set(plan({ place: 'garden', level: 0, count: 9, long: MIXED, seed: 9 }).map(h => h.long)).size, 4)
})
test('a code brings a course back, and nothing else gets through', () => {
  for (const p of SPOTS) for (const l of LEVELS.keys()) for (const n of LONGS.keys()) assert.ok(pool(p, l, n).length <= 64)
  for (const place of [...SPOTS, TOUR]) for (const count of LENGTHS) for (let long = 0; long <= MIXED; long++) { const c = fresh({ place, level: 2, count, long }); assert.deepEqual(courseOf(codeOf(c)), c); assert.deepEqual(plan(c), plan(courseOf(codeOf(c)))); assert.equal(plan(c).length, count) }
  for (const bad of ['', null, 'G', 'G40A', 'G410ABCDE', 'X10A', 'G10ABCDE', 'G105ABC', 'G111ZZZZZZZZZZZZZZ', '<b>', {}]) assert.equal(courseOf(bad), null)
})
test('a course has as many holes as it should, of many kinds', () => {
  for (const place of [...SPOTS, TOUR]) for (let seed = 0; seed < 30; seed++) { const l = plan({ place, level: seed % 3, count: 18, long: seed % 5, seed }); assert.equal(l.length, 18); if (place === TOUR) assert.ok(new Set(l.map(h => h.kind)).size > 15) }
  const h = make(plan({ place: 'winter', level: 1, count: 3, long: 1, seed: 5 })[0]); assert.ok(h.par && h.name && h.tee)
})
test('the roughest ones defend their cup, and leave a way to it', () => {
  let sentries = 0, other = 0
  for (const p of SPOTS) for (const long of LONGS.keys()) for (const { tier, seed, par } of pool(p, 2, long).filter(h => h.tier > 3).slice(0, 6)) {
    const h = build(p, tier, seed, long), near = m => Math.hypot(m.x - h.cup.x, m.z - h.cup.z)
    assert.ok(new Flow(h).dist(h.tee.x, h.tee.y, h.tee.z) < 99); assert.ok(par <= 9)
    if (h.movers.some(m => m.flat && near(m) < .01)) sentries++; else other++
  }
  assert.ok(sentries && other)
})
test('every hole comes once before any comes again', () => {
  for (const [place, level, long, count] of [['garden', 0, 1, 9], ['volcano', 0, 3, 9], ['winter', 2, 0, 9], ['canyon', 2, 2, 3], ['garden', 1, 0, 18], ['garden', 2, 1, 1]]) {
    const r = new Records(), all = pool(place, level, long).length, c = { place, level, count: count === 1 ? 9 : count, long }, got = new Set()
    // With 1 one gives up on the first hole each time.
    for (let n = 0; n < all;) for (const h of plan(fresh(c, r)).slice(0, count)) { if (n < all) { assert.ok(!got.has(idOf(h)), `${place} ${level} ${n} of ${all}`); got.add(idOf(h)) } r.met(h, holes(h.place, h.level, h.long)); n++ }
    assert.equal(got.size, all)
  }
})
test('then they are shuffled by halves: another order, and nothing comes back soon', () => {
  for (const [place, long, part] of [['winter', 0, 1], ['volcano', 3, 9], ['garden', 1, 9]]) {
    const level = long === 3 ? 0 : 2, l = holes(place, level, long), n = l.length, r = new Records(), all = [], last = {}
    // Alone the first hole of each round, or whole ones.
    while (all.length < n * 4) for (const h of plan(fresh({ place, level, count: 9, long }, r)).slice(0, part)) {
      const id = idOf(h); if (id in last) assert.ok(all.length - last[id] >= n / 2 - 1 - part, `${place} ${all.length - last[id]} of ${n}`)
      last[id] = all.length; all.push(id); r.met(h, l)
    }
    assert.notDeepEqual(all.slice(0, n), all.slice(n, n * 2)); assert.notDeepEqual(all.slice(n, n * 2), all.slice(n * 2, n * 3))
  }
})
test('a tour and mixed lengths do not repeat either, and a round has different ideas', () => {
  const r = new Records(), got = new Set(); for (let i = 0; i < 20; i++) for (const h of plan(fresh({ place: TOUR, level: 2, count: 18, long: MIXED }, r))) { assert.ok(!got.has(idOf(h))); got.add(idOf(h)); r.met(h, holes(h.place, h.level, h.long)) }
  for (let i = 0; i < 20; i++) assert.equal(new Set(plan(fresh({ place: 'garden', level: 1, count: 9, long: 1 })).map(h => h.kind)).size, 9)
})
test('no hole opens far more rounds than others', () => {
  const n = {}; for (let seed = 0; seed < 600; seed++) { const id = idOf(plan({ place: 'garden', level: 0, count: 9, long: 1, seed: seed * 997 })[0]); n[id] = (n[id] || 0) + 1 }
  assert.ok(Math.max(...Object.values(n)) < 60 && Object.keys(n).length > 35)
})
test('skipping a hole changes only that one, for one that was not there', () => {
  for (const [place, long, count] of [['garden', 1, 9], [TOUR, MIXED, 18], ['volcano', 3, 18]]) for (let k = 0; k < count; k++) {
    const c = fresh({ place, level: 0, count, long }), a = plan(c), n = swap(c, k), b = plan(n)
    assert.ok(!a.includes(b[k])); assert.equal(b[k].place, a[k].place); assert.equal(b[k].long, a[k].long); assert.deepEqual(courseOf(codeOf(n)), n)
    b.forEach((h, i) => i === k || assert.equal(h, a[i]))
  }
})
test('one can try each kind, at its own place', () => {
  for (const p of SPOTS) for (const kind of Object.keys(PLACES[p].kinds)) { const h = one(p, 2, 0, kind); if (h) { assert.equal(h.kind, kind); assert.equal(h.place, p); assert.ok(make(h).cup) } }
  assert.equal(one('garden', 2, 0, 'gatehouse')?.place ?? 'fort', 'fort')
})
test('full force straight ahead does not get one far', () => {
  for (const p of SPOTS) for (const l of [1, 2]) for (const long of [0, 1]) for (const h of holes(p, l, long).filter((_, i) => i % 12 === 5)) assert.ok(careless(make(h)) > 2, `${p} ${l} ${long} ${h.kind} ${h.seed}`)
})
test('what a hole is named after is there', () => {
  const has = { wells: h => h.patches.some(p => p.zones.some(z => z.type === 'well')), loop: h => h.tracks.length, mill: h => h.movers.some(m => m.kind === 'mill'), horseshoe: h => h.patches.some(p => p.bumps.length > 8), pinball: h => h.posts.length > 2 }
  for (const k in has) for (const p of SPOTS) if (PLACES[p].kinds[k]) for (let level = 0; level < 5; level++) for (let seed = 1; seed < 40; seed++) assert.ok(has[k](build(p, level, seed, 0, k)), `${k} ${p} ${level} ${seed}`)
})
