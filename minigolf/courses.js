// A course is a place, a difficulty, how many holes, how long they are and a seed. Its short code
// brings the same one back, for a rematch or for a friend.
import { dice } from './shared.js'
import { SPOTS, LEVELS, LONGS, build, kindOf } from './holes.js'
import { GOOD } from './good.js'
import { idOf } from './records.js'

export const LENGTHS = [3, 9, 18]
const LETTERS = 'GCWVT'
export const TOUR = 'tour'
// In place of one length: some of each.
export const MIXED = LONGS.length
const spots = [...SPOTS, TOUR]
// Each is: how rough it was made, how hard it was found to be, its par, its seed.
// They are in order, the easiest first, and rank tells where it is, from 0 to 1.
export const pool = (place, level, long) => GOOD[place][level][long].split(' ').map((v, i, l) => ({ tier: +v[0], hard: parseInt(v.slice(1, 3), 36) / 20, par: +v[3], seed: parseInt(v.slice(4), 36), rank: i / l.length }))

export const codeOf = c => LETTERS[spots.indexOf(c.place)] + (c.level + 1) + LENGTHS.indexOf(c.count) + c.long + c.seed.toString(36).toUpperCase()
export function courseOf(code) {
  const m = /^([GCWVT])([1-5])([0-2])([0-4])([0-9A-Z]{1,4})$/.exec(String(code || '').trim().toUpperCase())
  return m ? { place: spots[LETTERS.indexOf(m[1])], level: m[2] - 1, count: LENGTHS[m[3]], long: +m[4], seed: parseInt(m[5], 36) } : null
}
export const anySeed = () => Math.random() * 36 ** 4 | 0

const known = {}
export const holes = (place, level, long) => known[place + level + long] ||= pool(place, level, long).map(h => ({ ...h, place, level, long, kind: kindOf(place, h.tier, h.seed) }))
// Which holes, with their pars. No idea comes twice as long as there are others.
export function plan({ place, level, count, long, seed }) {
  const rnd = dice(seed * 40503 + level * 97 + spots.indexOf(place) * 11 + long * 6151), used = new Set(), all = {}, out = []
  const from = i => place === TOUR ? SPOTS[Math.floor(i * SPOTS.length / count) % SPOTS.length] : place
  // Mixed ones: each length equally often, in any order.
  const longs = Array.from({ length: count }, (_, i) => long === MIXED ? i % MIXED : long)
  if (long === MIXED) { if (count < MIXED) longs.forEach((_, i) => longs[i] = Math.floor((i + rnd()) * MIXED / count)); for (let i = count - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [longs[i], longs[j]] = [longs[j], longs[i]] } }
  for (let i = 0; i < count; i++) {
    const p = from(i), n = longs[i], l = all[p + n] ||= holes(p, level, n)
    let free = l.filter(h => !used.has(h.kind))
    if (!free.length) { used.clear(); free = l.filter(h => !out.includes(h)) }
    // The carousel is mostly luck, so it comes seldom.
    // A kind first and then one of its holes, so that the common ones do not win.
    const every = [...new Set(free.map(h => h.kind))], kinds = every.length > 1 && rnd() < .8 ? every.filter(k => k !== 'carousel') : every, k = kinds[rnd() * kinds.length | 0], some = free.filter(h => h.kind === k)
    used.add(k); out.push(some[rnd() * some.length | 0])
  }
  return out
}
// A new course with as few holes as possible that came lately, above all at its
// start, as that is what one sees again when one gives up and plays anew.
// seen: the names of holes, the latest first.
export function fresh(c, seen, tries = 60) {
  const when = new Map(seen.map((id, i) => [id, i])), cost = (h, i) => { const n = when.get(idOf(h)); return n === undefined ? 0 : (i ? 1 : 4) / (1 + n / c.count) }
  let best = null, least = Infinity
  for (let i = 0; i < tries && least > 0; i++) { const o = { ...c, seed: anySeed() }, v = plan(o).reduce((a, h, i) => a + cost(h, i), 0); if (v < least) { least = v; best = o } }
  return best
}
// Some hole of one kind, to try it. not: the seed it had before. Not every kind
// is there at each difficulty, as a labyrinth is never easy: then the nearest.
export function one(place, level, long, kind, not, seen = []) {
  const p = place === TOUR ? SPOTS[Math.random() * SPOTS.length | 0] : place, n = long === MIXED ? Math.random() * MIXED | 0 : long
  for (const v of [...LEVELS.keys()].sort((a, b) => Math.abs(a - level) - Math.abs(b - level))) {
    const l = holes(p, v, n).filter(h => h.kind === kind), some = l.filter(h => h.seed !== not), new_ = some.filter(h => !seen.includes(idOf(h))), all = new_.length ? new_ : some.length ? some : l
    if (all.length) return all[Math.random() * all.length | 0]
  }
  return null
}
export const make = h => Object.assign(build(h.place, h.tier, h.seed, h.long), { par: h.par, level: h.level })
