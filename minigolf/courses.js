// A course is a place, a difficulty, how many holes, how long they are, and which
// holes. Its code brings the same one back, for a rematch or for a friend.
import { dice } from './shared.js'
import { SPOTS, PLACES, PLAIN, LEVELS, LONGS, build, kindOf } from './holes.js'
import { GOOD } from './good.js'
import { idOf } from './records.js'

export const LENGTHS = [3, 9, 18]
const LETTERS = 'GCWVHFOT'
export const TOUR = 'tour'
// In place of one length: some of each.
export const MIXED = LONGS.length
const spots = [...SPOTS, TOUR]
// Each is: how rough it was made, how hard it was found to be, its par, its seed.
// They are in order, the easiest first, and rank tells where it is, from 0 to 1.
export const pool = (place, level, long) => GOOD[place][level][long].split(' ').map((v, i, l) => ({ tier: +v[0], hard: parseInt(v.slice(1, 3), 36) / 20, par: +v[3], seed: parseInt(v.slice(4), 36), rank: i / l.length }))

export const anySeed = () => Math.random() * 36 ** 4 | 0

const known = {}
export const holes = (place, level, long) => known[place + level + long] ||= pool(place, level, long).map(h => ({ ...h, place, level, long, kind: kindOf(place, h.tier, h.seed) }))
const placeAt = ({ place, count }, i) => place === TOUR ? SPOTS[Math.floor(i * SPOTS.length / count) % SPOTS.length] : place
// Like from a pile of cards: what was not there yet since it was last shuffled, and
// of that first what does not have to wait. deck: { seen, late }, names of holes in
// the order they came, see records.js.
const NEW = { seen: [], late: [] }
function pickOf(l, { seen, late }) {
  for (const no of [new Set([...seen, ...late]), new Set(seen)]) { const left = l.filter(h => !no.has(idOf(h))); if (left.length) return left }
  // The pile ends within a round: on with the half that came first.
  const when = new Map(seen.map((id, i) => [id, i]))
  return [...l].sort((a, b) => when.get(idOf(a)) - when.get(idOf(b))).slice(0, Math.ceil(l.length / 2))
}
function deal(c, deck, rnd) {
  const { level, count, long } = c, out = []
  // Mixed ones: each length equally often, in any order.
  const longs = Array.from({ length: count }, (_, i) => long === MIXED ? i % MIXED : long)
  if (long === MIXED) { if (count < MIXED) longs.forEach((_, i) => longs[i] = Math.floor((i + rnd()) * MIXED / count)); for (let i = count - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [longs[i], longs[j]] = [longs[j], longs[i]] } }
  // Should there ever be too few, one comes twice.
  for (let i = 0; i < count; i++) {
    const kinds = new Set(out.map(h => h.kind)), all = holes(placeAt(c, i), level, longs[i]), rest = all.filter(h => !out.includes(h) && !(h.kind === 'carousel' && kinds.has(h.kind))), left = rest.length ? rest : all
    // Of what is new, rather another idea than one that this round already has. If all
    // were there, a plain one may come again, but a showpiece only if nothing else is left.
    const l = pickOf(left, deck), other = l.filter(h => !kinds.has(h.kind))
    // The carousel is mostly luck, so it is not in a hurry.
    const calm = other.filter(h => h.kind !== 'carousel'), again = l.filter(h => PLAIN.has(h.kind)), from = calm.length && rnd() < .85 ? calm : other.length ? other : again.length ? again : l
    // As often a plain one as one with a trick.
    const plain = rnd() < .5, half = from.filter(h => PLAIN.has(h.kind) === plain), some = half.length ? half : from
    out.push(some[rnd() * some.length | 0])
  }
  return out
}
// Which holes, with their pars. c has a list of them, or a seed to deal by.
export const plan = c => c.list ? c.list.map(([n, i], k) => holes(placeAt(c, k), c.level, n)[i]) : deal(c, NEW, dice(c.seed * 40503 + c.level * 97 + spots.indexOf(c.place) * 11 + c.long * 6151))
const listed = (c, l) => ({ ...c, list: l.map(h => [h.long, holes(h.place, h.level, h.long).indexOf(h)]) })
// A new course, of holes that were not there yet as long as there are any.
export const fresh = (c, deck = NEW) => listed(c, deal(c, deck, Math.random))

// The same course with another hole in one place: a new one, and of a kind that it
// does not have yet, if there is one.
export function swap(c, k, deck = NEW) {
  const l = plan(c), h = l[k], mine = { seen: [...deck.seen, ...l.map(idOf)], late: deck.late }
  let to = null
  for (let i = 0; i < 25 && (!to || l.includes(to) || l.some(o => o.kind === to.kind)); i++) { const [n] = deal({ place: h.place, level: h.level, count: 1, long: h.long }, mine, Math.random); if (!to || !l.includes(n)) to = n }
  return listed(c, l.map((o, i) => i === k ? to : o))
}

// The code: the place, level, number and length, and then one number for all holes.
export function codeOf(c) {
  const { list } = c.list ? c : listed(c, plan(c))
  return LETTERS[spots.indexOf(c.place)] + (c.level + 1) + LENGTHS.indexOf(c.count) + c.long + list.reduce((v, [n, i]) => c.long === MIXED ? v * 256n + BigInt(i * 4 + n) : v * 64n + BigInt(i), 1n).toString(36).toUpperCase()
}
export function courseOf(code) {
  const m = /^([GCWVHFOT])([1-3])([0-2])([0-4])([0-9A-Z]{4,30})$/.exec(String(code || '').replace(/\s/g, '').toUpperCase())
  if (!m) return null
  const c = { place: spots[LETTERS.indexOf(m[1])], level: m[2] - 1, count: LENGTHS[m[3]], long: +m[4] }, mixed = c.long === MIXED, one = mixed ? 256n : 64n, list = []
  let v = [...m[5]].reduce((a, d) => a * 36n + BigInt(parseInt(d, 36)), 0n)
  for (let i = 0; i < c.count; i++) { const n = Number(v % one); v /= one; list.unshift(mixed ? [n % 4, n >> 2] : [c.long, n]) }
  return v === 1n && list.every(([n, i], k) => holes(placeAt(c, k), c.level, n)[i]) ? { ...c, list } : null
}
// Some hole of one kind, to try it. not: the seed it had before. Not every kind
// is there at each difficulty, as a labyrinth is never easy: then the nearest. Nor
// is it in each place: then another place.
export function one(place, level, long, kind, not, deck = NEW) {
  const has = SPOTS.filter(p => PLACES[p].kinds[kind]), p = has.includes(place) ? place : has[Math.random() * has.length | 0], n = long === MIXED ? Math.random() * MIXED | 0 : long
  for (const v of [...LEVELS.keys()].sort((a, b) => Math.abs(a - level) - Math.abs(b - level))) {
    const l = holes(p, v, n).filter(h => h.kind === kind), some = l.filter(h => h.seed !== not), all = pickOf(some.length ? some : l, deck)
    if (all.length) return all[Math.random() * all.length | 0]
  }
  return null
}
export const make = h => Object.assign(build(h.place, h.tier, h.seed, h.long), { par: h.par, level: h.level, tier: h.tier })
