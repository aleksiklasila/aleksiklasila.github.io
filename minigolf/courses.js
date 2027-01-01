// Where the holes come from: each one is made when it is its turn, from the rules in
// holes.js, and thrown away until one works. Of some that come up the one is taken that
// is closest to what one asked for, and not like the last ones.
// A course is how many holes, and what one leaves out of all there is. It has a code of
// the holes that were there, for a rematch or for a friend.
import { BALL, clamp } from './shared.js'
import { SPOTS, PLACES, PLAIN, TIERS, LONGS, build, clash, crowded, bareRun, kindOf } from './holes.js'
import { Flow, careless, straight } from './bot.js'

// 0 goes on until one has had enough.
export const LENGTHS = [3, 9, 18, 0]
const BITS = 14, MANY = 1 << BITS
// How hard an idea is at a place, 0 to 1: they are in that order there, first the plain
// ones and then the others.
const ranks = {}
const rank = (place, kind) => (ranks[place] ||= Object.fromEntries([true, false].flatMap(plain => Object.keys(PLACES[place].kinds).filter(k => PLAIN.has(k) === plain).map((k, i, l) => [k, i / (l.length - 1)]))))[kind]
// What holes can be like. Of each row a hole is one: [its key, its name], f tells which.
// One can leave out any of them, but not a whole row. Where the second one has no name it
// is just a hole without the first, and is always fine.
const keys = h => h.patches.flatMap(p => p.keys || []).map(k => k[1]), yes = b => b ? 0 : 1
export const SORTS = [
  { name: 'Places', all: SPOTS.map(p => [p, PLACES[p].name]), f: h => SPOTS.indexOf(h.place) },
  { name: 'Length', all: LONGS.map((l, i) => [`long${i}`, l.name]), f: h => h.long },
  // Mostly by its idea, so that none is easy here and hard there.
  { name: 'Difficulty', all: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], f: h => { const v = rank(h.place, h.kind) * 1.6 + h.tier / (TIERS.length - 1) * .4; return v < .7 ? 0 : v < 1.3 ? 1 : 2 } },
  { name: 'On the course', all: [['moving', 'Moving'], ['still', 'Still']], f: h => yes(h.movers.length || h.patches.some(p => p.move || p.timed)) },
  { name: 'On the course', all: [['basic', 'Basic'], ['special', 'Special']], f: h => yes(PLAIN.has(h.kind)) },
  { name: 'On the course', all: [['jumps', 'Jumps'], ['', '']], f: h => yes(h.hops.length || h.tracks.length) },
  { name: 'On the course', all: [['hilly', 'Hilly'], ['flat', 'Flat']], f: h => yes(h.patches.some(p => p.bumps.some(b => Math.abs(b.h) > .07)) || Math.max(...keys(h)) - Math.min(...keys(h)) > .1) },
  { name: 'On the course', all: [['bends', 'Bends'], ['', '']], f: h => yes(h.patches.reduce((n, p) => n + (p.kind === 'arc' ? p.L / p.R : 0), 0) > .6) },
  { name: 'On the course', all: [['water', 'Water, gaps'], ['', '']], f: h => yes(h.pools.length || h.patches.some(p => p.voids.length)) },
  { name: 'On the course', all: [['pads', 'Pads, pipes'], ['', '']], f: h => yes(h.pipes.length || h.patches.some(p => p.zones.some(z => z.type !== 'sand' && z.type !== 'ice'))) }
]
const [PLACE, LONG, LEVEL] = SORTS
// Draws one of a row that is not left out, and not the last one again.
function draw({ all }, no, rnd, last) { const l = all.map((_, i) => i).filter(i => !no.includes(all[i][0])), other = l.filter(i => i !== last), o = other.length ? other : l; return o[rnd() * o.length | 0] }
// Leaves something out, or takes it back in. If nothing of its row would be left, all
// the others of it are in again.
export function flip(no, key) {
  if (no.includes(key)) return no.filter(k => k !== key)
  const row = SORTS.find(o => o.all.some(([k]) => k === key)).all.map(([k]) => k), l = [...no, key]
  return row.every(k => l.includes(k)) ? l.filter(k => k === key || !row.includes(k)) : l
}

// A hole by its number. Each number is another one, and the same one each time.
const name = (place, long, n) => { const tier = n % TIERS.length; return { place, long, tier, seed: n, kind: kindOf(place, tier, n) } }
// Whether it works: nothing collides, there is a way to the cup, and that is not just
// straight ahead. Then its par, otherwise 0. kind: any that can be played will do.
function works(h, hole = build(h.place, h.tier, h.seed, h.long), kind = false) {
  if (clash(hole)) return 0
  const flow = new Flow(hole), way = flow.dist(hole.tee.x, hole.tee.y - BALL, hole.tee.z); if (way >= 99) return 0
  // On these two the lane is not the way.
  if (!kind && (crowded(hole) || bareRun(hole) > 2.5 && !['pier', 'pipes'].includes(h.kind))) return 0
  // How many strokes it has to take someone who does not aim.
  const aim = [3, 3, 4, 5][h.long]; if (!kind && (careless(hole, flow, aim) < aim || !h.long && straight(hole) >= .3)) return 0
  return clamp(Math.round(1.1 + way * .23 + h.tier * .3), 2, 9)
}
// In how many ways a hole is what was left out.
const miss = (hole, no) => SORTS.reduce((n, { all, f }) => n + no.includes(all[f(hole)][0]), 0)

// Makes the next hole. no: what is left out, keys of SORTS, kind: only that one.
// past: the kinds that were there lately, the last one at the end. exact: rather none than
// one that has what was left out.
export function find({ place, long, no = [], kind, exact }, past = [], rnd = Math.random) {
  const level = draw(LEVEL, no, rnd)
  for (let round = 0; round < (exact ? 2 : 12); round++) {
    const l = []
    for (let i = 0; l.length < (no.length ? 30 : 10) && i < 4000; i++) {
      const h = name(place, long, rnd() * MANY | 0), was = past.lastIndexOf(h.kind), ago = was < 0 ? Infinity : past.length - was
      if (kind ? h.kind !== kind : LEVEL.f(h) !== level && round < 6 || ago <= 12 && i < 300) continue
      l.push(h)
      // What was there not long ago has to fit better. The carousel is mostly luck.
      h.off = (kind ? 0 : .25 / ago) + (!kind && h.kind === 'carousel' ? .6 : 0)
    }
    if (no.length) { for (const h of l) { h.hole = build(h.place, h.tier, h.seed, h.long); h.bad = miss(h.hole, no); h.off += h.bad + rnd() * .15 } l.sort((a, b) => a.off - b.off) }
    // First only what is just as one wants it, and if that does not come up what is closest.
    for (const h of no.length ? l.filter(h => !h.bad || round > 4).slice(0, 8) : l) { const par = works(h, h.hole, round > 5); if (par) return { place, long, tier: h.tier, seed: h.seed, kind: h.kind, par } }
  }
  return null
}
// The next hole of a course: of a place, a length and a difficulty that are drawn from
// what is not left out. last: the hole before it.
export function next({ no = [] }, last, past = [], rnd = Math.random) {
  let o
  // Not every place has everything: then another one, and only at last something close.
  for (let i = 0; i < 6; i++) { o = { place: SPOTS[draw(PLACE, no, rnd, last && PLACE.f(last))], long: draw(LONG, no, rnd, last?.long) }; const h = find({ ...o, no, exact: true }, past, rnd); if (h) return h }
  return find({ ...o, no }, past, rnd) || find(o, past, rnd)
}
// The places that have such a hole, of those that are not left out.
export const homes = (kind, no) => SPOTS.filter(p => PLACES[p].kinds[kind] && !no.includes(p))
// Some hole of one kind, to try it.
export const one = (kind, no = [], rnd = Math.random) => { const l = homes(kind, no); return l.length ? find({ place: l[rnd() * l.length | 0], long: draw(LONG, no, rnd), kind }, [], rnd) : null }
export const make = h => Object.assign(build(h.place, h.tier, h.seed, h.long), { par: h.par })

// A hole that was played, from its name in the records.
export function played([id, par]) { const place = SPOTS.find(p => p[0] === id[0]), h = name(place, +id[1], parseInt(id.slice(3), 36)); return { ...h, par } }

// The code: a number for each hole, a 1 before them, and how much is left over after
// dividing by 31, as that tells when something was typed wrong.
export const codeOf = holes => { const v = holes.slice(0, 18).reduce((v, h) => v << BigInt(BITS + 5) | BigInt((h.seed * 4 + h.long) * 8 + SPOTS.indexOf(h.place)), 1n); return (v * 36n + v % 31n).toString(36).toUpperCase() }
export function courseOf(code) {
  const t = String(code || '').replace(/\s/g, '').toUpperCase(), holes = [], one = BigInt(1 << BITS + 5)
  if (!/^[0-9A-Z]{4,71}$/.test(t)) return null
  let v = [...t].reduce((a, d) => a * 36n + BigInt(parseInt(d, 36)), 0n)
  const left = v % 36n; v /= 36n; if (v % 31n !== left) return null
  while (v >= one) { const n = Number(v % one), p = SPOTS[n & 7]; v /= one; if (!p) return null; const h = name(p, n >> 3 & 3, n >> 5); h.par = works(h, undefined, true); if (!h.par) return null; holes.unshift(h) }
  return v === 1n && holes.length && holes.length <= 18 ? { count: holes.length, holes } : null
}
