// A course is a place, a difficulty, how many holes, how long they are and a seed. Its short code
// brings the same one back, for a rematch or for a friend.
import { dice } from './shared.js'
import { SPOTS, LONGS, build, kindOf } from './holes.js'
import { GOOD } from './good.js'

export const LENGTHS = [3, 9, 18]
const LETTERS = 'GCWVT'
export const TOUR = 'tour'
// In place of one length: some of each.
export const MIXED = LONGS.length
const spots = [...SPOTS, TOUR]
export const pool = (place, level, long) => GOOD[place][level][long].split(' ').map(v => ({ seed: parseInt(v.slice(0, -1), 36), par: +v.at(-1) }))

export const codeOf = c => LETTERS[spots.indexOf(c.place)] + (c.level + 1) + LENGTHS.indexOf(c.count) + c.long + c.seed.toString(36).toUpperCase()
export function courseOf(code) {
  const m = /^([GCWVT])([1-4])([0-2])([0-4])([0-9A-Z]{1,4})$/.exec(String(code || '').trim().toUpperCase())
  return m ? { place: spots[LETTERS.indexOf(m[1])], level: m[2] - 1, count: LENGTHS[m[3]], long: +m[4], seed: parseInt(m[5], 36) } : null
}
export const anySeed = () => Math.random() * 36 ** 4 | 0

const holes = (place, level, long) => pool(place, level, long).map(h => ({ ...h, place, level, long, kind: kindOf(place, level, h.seed) }))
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
    const every = [...new Set(free.map(h => h.kind))], kinds = every.length > 1 && rnd() < .8 ? every.filter(k => k !== 'carousel') : every, easy = i || count < 4 ? [] : kinds.filter(k => ['lane', 'dogleg', 'crown', 'tunnel', 'mill'].includes(k)), k = (easy.length ? easy : kinds)[rnd() * (easy.length || kinds.length) | 0], some = free.filter(h => h.kind === k)
    used.add(k); out.push(some[rnd() * some.length | 0])
  }
  return out
}
// Some hole of one kind, to try it. not: the seed it had before.
export function one(place, level, long, kind, not) {
  const p = place === TOUR ? SPOTS[Math.random() * SPOTS.length | 0] : place, l = holes(p, level, long === MIXED ? Math.random() * MIXED | 0 : long).filter(h => h.kind === kind), some = l.filter(h => h.seed !== not), all = some.length ? some : l
  return all.length ? all[Math.random() * all.length | 0] : null
}
export const make = h => Object.assign(build(h.place, h.level, h.seed, h.long), { par: h.par })
