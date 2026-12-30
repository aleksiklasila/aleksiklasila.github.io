// A course is a place, a difficulty, how many holes and a seed. Its short code
// brings the same one back, for a rematch or for a friend.
import { dice } from './shared.js'
import { SPOTS, build, kindOf } from './holes.js'
import { GOOD } from './good.js'

export const LENGTHS = [3, 9, 18]
const LETTERS = 'GCWVT'
export const TOUR = 'tour'
const spots = [...SPOTS, TOUR]
export const pool = (place, level) => GOOD[place][level].split(' ').map(v => ({ seed: parseInt(v.slice(0, -1), 36), par: +v.at(-1) }))

export const codeOf = c => LETTERS[spots.indexOf(c.place)] + (c.level + 1) + LENGTHS.indexOf(c.count) + c.seed.toString(36).toUpperCase()
export function courseOf(code) {
  const m = /^([GCWVT])([1-4])([0-2])([0-9A-Z]{1,4})$/.exec(String(code || '').trim().toUpperCase())
  return m ? { place: spots[LETTERS.indexOf(m[1])], level: m[2] - 1, count: LENGTHS[m[3]], seed: parseInt(m[4], 36) } : null
}
export const anySeed = () => Math.random() * 36 ** 4 | 0

// Which holes, with their pars. No idea comes twice as long as there are others.
export function plan({ place, level, count, seed }) {
  const rnd = dice(seed * 40503 + level * 97 + spots.indexOf(place) * 11), used = new Set(), all = {}, out = []
  const from = i => place === TOUR ? SPOTS[Math.floor(i * SPOTS.length / count) % SPOTS.length] : place
  for (let i = 0; i < count; i++) {
    const p = from(i), l = all[p] ||= pool(p, level).map(h => ({ ...h, place: p, level, kind: kindOf(p, level, h.seed) }))
    let free = l.filter(h => !used.has(h.kind))
    if (!free.length) { used.clear(); free = l.filter(h => !out.includes(h)) }
    // A kind first and then one of its holes, so that the common ones do not win.
    const kinds = [...new Set(free.map(h => h.kind))], easy = i || count < 4 ? [] : kinds.filter(k => ['lane', 'dogleg', 'crown', 'tunnel', 'mill'].includes(k)), k = (easy.length ? easy : kinds)[rnd() * (easy.length || kinds.length) | 0], some = free.filter(h => h.kind === k)
    used.add(k); out.push(some[rnd() * some.length | 0])
  }
  return out
}
// Some hole of one kind, to try it. not: the seed it had before.
export function one(place, level, kind, not) {
  const p = place === TOUR ? SPOTS[Math.random() * SPOTS.length | 0] : place, l = pool(p, level).filter(h => kindOf(p, level, h.seed) === kind), some = l.filter(h => h.seed !== not), all = some.length ? some : l
  return all.length ? { ...all[Math.random() * all.length | 0], place: p, level, kind } : null
}
export const make = h => Object.assign(build(h.place, h.level, h.seed), { par: h.par })
