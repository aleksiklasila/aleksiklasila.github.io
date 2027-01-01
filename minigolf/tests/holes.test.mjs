// The holes: the same for the same number, made when they are needed, and good to play.
import test from 'node:test'
import assert from 'node:assert/strict'
import { SPOTS, PLACES, TIERS, LONGS, KINDS, build, clash } from '../holes.js'
import { careless, Flow } from '../bot.js'
import { dice } from '../shared.js'
import { find, next, make, one, played, codeOf, courseOf, LENGTHS, SORTS, flip, homes } from '../courses.js'
import { Records, idOf, medal } from '../records.js'

const flat = h => JSON.stringify([h.patches, h.segs, h.posts, h.movers, h.pipes, h.cup, h.tee])
// What is left out if one wants only these.
const only = (row, ...l) => SORTS[row].all.map(([k]) => k).filter(k => !l.includes(k))
// A whole course, hole by hole.
const course = (count, no, rnd, past = []) => { const l = []; for (let i = 0; i < count; i++) { const h = next({ no }, l.at(-1), past, rnd); l.push(h); past.push(h.kind) } return l }

test('a number always gives the same hole', () => {
  for (const kind in KINDS) assert.equal(flat(build('canyon', 2, 11, 2, kind)), flat(build('canyon', 2, 11, 2, kind)))
  assert.notEqual(flat(build('canyon', 2, 11, 0, 'lane')), flat(build('canyon', 2, 12, 0, 'lane')))
})
test('what comes up works, everywhere, and is not just straight ahead', () => {
  const rnd = dice(5)
  for (const place of SPOTS) for (const long of LONGS.keys()) for (let i = 0; i < 4; i++) {
    const h = find({ place, long }, [], rnd), o = make(h), at = `${place} ${long} ${h.seed} ${h.kind}`
    assert.equal(clash(o), '', at); assert.ok(new Flow(o).dist(o.tee.x, o.tee.y, o.tee.z) < 99, at); assert.ok(h.par >= 2 && h.par <= 9 && o.par === h.par && o.name, at); assert.ok(careless(o) > 2, at); assert.equal(o.place, place)
  }
})
test('it does not take long', () => {
  const rnd = dice(8); let worst = 0
  for (const place of SPOTS) for (const long of LONGS.keys()) for (const no of [[], ['still', 'hilly', 'easy', 'medium']]) { const t = performance.now(); find({ place, long, no }, [], rnd); worst = Math.max(worst, performance.now() - t) }
  assert.ok(worst < 1000, `${worst} ms`)
})
test('there are always new ones, of many kinds', () => {
  const got = new Set(), rnd = dice(3); for (let i = 0; i < 6; i++) { const l = course(18, [...only(0, 'garden'), ...only(1, 'long1')], rnd); for (const h of l) got.add(idOf(h)); assert.ok(new Set(l.map(h => h.kind)).size > 13) }
  assert.ok(got.size > 100, String(got.size))
  for (let k = 0; k < 5; k++) assert.equal(new Set(course(9, [...only(0, 'fort'), ...only(1, 'long0')], dice(k)).map(h => h.kind)).size, 9)
})
test('what one played lately does not come again soon', () => {
  for (let k = 0; k < 10; k++) { const past = Object.keys(PLACES.winter.kinds).slice(0, 12); assert.ok(!past.includes(find({ place: 'winter', long: 1 }, past, dice(k)).kind)) }
})
test('what one leaves out does not come up, at any place', () => {
  const is = (h, no) => SORTS.filter(({ all, f }) => no.includes(all[f(make(h))][0])).map(o => o.all[0][0]), bad = []
  for (const { all } of SORTS.slice(2)) for (const [key] of all) for (const place of SPOTS) if (key) { const no = [key]; if (is(find({ place, long: 1, no }, [], dice(4)), no).length) bad.push(`${key} ${place}`) }
  assert.deepEqual(bad, [])
  // Several at once, and if there is none like that then some other one.
  const no = ['moving', 'bends', 'water', 'hard']; assert.deepEqual(is(find({ place: 'garden', long: 1, no }, [], dice(1)), no), [])
  for (const i of [0, 1]) assert.ok(find({ place: 'fort', long: 1, no: SORTS.slice(3).map(o => o.all[i][0]).filter(Boolean) }, [], dice(4)))
})
test('one cannot leave out everything', () => {
  assert.deepEqual(flip([], 'still'), ['still']); assert.deepEqual(flip(['still'], 'still'), []); assert.deepEqual(flip(['still', 'easy'], 'moving'), ['easy', 'moving']); assert.deepEqual(flip(['easy', 'medium'], 'hard'), ['hard'])
})
test('how hard it is is drawn from what is not left out', () => {
  const n = {}, rnd = dice(12); for (let i = 0; i < 40; i++) { const k = SORTS[2].f(find({ place: SPOTS[i % 7], long: i % 2, no: ['medium'] }, [], rnd)); n[k] = (n[k] || 0) + 1 }
  assert.ok(n[0] > 10 && n[2] > 10 && !n[1], JSON.stringify(n))
})
test('easy and hard ones have other ideas', () => {
  for (const place of SPOTS) { const [a, c] = [['medium', 'hard'], ['easy', 'medium']].map(no => new Set(Array.from({ length: 5 }, (_, i) => find({ place, long: 0, no }, [], dice(i)).kind))); assert.ok([...a].every(k => !c.has(k)), place) }
})
test('the length one asks for is what one gets', () => {
  const way = long => { let sum = 0; for (let i = 0; i < 21; i++) { const h = make(find({ place: SPOTS[i % 7], long }, [], dice(i))); sum += new Flow(h).dist(h.tee.x, h.tee.y, h.tee.z) } return sum }
  const l = [...LONGS.keys()].map(way); for (let i = 1; i < l.length; i++) assert.ok(l[i] > l[i - 1] * 1.2, l.join())
})
test('places and lengths are drawn from what is not left out', () => {
  const all = course(30, [], dice(2)); assert.equal(new Set(all.map(h => h.place)).size, 7); assert.equal(new Set(all.map(h => h.long)).size, 4); assert.ok(all.every((h, i) => !i || h.place !== all[i - 1].place && h.long !== all[i - 1].long))
  const some = course(12, [...only(0, 'fort', 'orbit'), 'long0', 'long3'], dice(3)); assert.deepEqual([...new Set(some.map(h => h.place))].sort(), ['fort', 'orbit']); assert.ok(some.every(h => h.long === 1 || h.long === 2)); assert.ok(LENGTHS.includes(0))
})
test('a code brings a course back, and nothing else gets through', () => {
  for (const count of [1, 9, 18]) { const holes = course(count, [], dice(count)); assert.deepEqual(courseOf(codeOf(holes)), { count, holes }) }
  for (const bad of ['', null, 'G', 'G40A', 'ABCDE', 'ZZZZZZZZZZZZZZZ', '<b>', {}]) assert.equal(courseOf(bad), null)
})
test('the records know a hole again', () => {
  const r = new Records(), l = course(9, [], dice(6)); for (const h of l) { r.met(h); r.note(h, h.par, 'A', '') }
  assert.deepEqual(r.played.map(played), [...l].reverse()); assert.deepEqual(r.kinds, l.map(h => h.kind))
  assert.deepEqual(r.note(l[0], 1, 'B', ''), { was: l[0].par, record: true }); assert.equal(r.best(l[0]), 1); assert.equal(r.plays(l[0]), 2); assert.equal(played(r.played[0]).seed, l[0].seed); assert.equal(medal(1, 3), 4)
  const back = new Records(JSON.parse(JSON.stringify(r))); assert.equal(back.best(l[0]), 1); assert.equal(new Records({ holes: { g1111: [1, []] } }).played.length, 0)
  for (let i = 0; i < 900; i++) r.note({ ...l[0], seed: i + 20000 }, 2, 'A', ''); assert.equal(r.played.length, 400)
})
test('one can try each kind, at its own place', () => {
  for (const p of SPOTS) for (const kind of Object.keys(PLACES[p].kinds)) { const h = one(kind, only(0, p), dice(7)); assert.ok(h, `${p} ${kind}`); assert.equal(h.kind, kind); assert.equal(h.place, p) }
  assert.equal(one('gatehouse').place, 'fort'); assert.equal(one('gatehouse', ['fort']), null)
})
test('what a hole is named after is there', () => {
  const has = { wells: h => h.patches.some(p => p.zones.some(z => z.type === 'well')), loop: h => h.tracks.length, mill: h => h.movers.some(m => m.kind === 'mill'), horseshoe: h => h.patches.some(p => p.bumps.length > 8), pinball: h => h.posts.length > 2 }
  for (const k in has) for (const p of SPOTS) if (PLACES[p].kinds[k]) for (const tier of TIERS.keys()) for (let seed = 1; seed < 15; seed++) assert.ok(has[k](build(p, tier, seed, 0, k)), `${k} ${p} ${tier} ${seed}`)
})
