// Finds places to fight at: a number is drawn, its layout is built, and walked over
// like a bot would. What does not work is thrown away, and the next one is drawn. So
// there are as many layouts as there are numbers, and how maps are made can change
// without anybody writing down again which of them are good.
import { SITES, MANY, build, judge, planOf } from './maps.js'
import { dice, sum } from './shared.js'
import { sites } from './rounds.js'
import { homes } from './flags.js'
import { places } from './points.js'

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
// Whether the modes with places of their own find good ones here: for bombs, for
// flags, and three to hold.
function serves(map) {
  const bad = [], way = [1, 2].map(t => map.nav.howFar(map.starts[t])), w = (t, p) => way[t - 1]([p.x, p.y, p.z]), mean = (t, l) => (w(t, l[0]) + w(t, l[1])) / 2, off = (v, most) => !(Math.abs(v) < most)
  const mid = [1, 2].map(t => [0, 2].map(i => map.starts[t].reduce((a, p) => a + p[i], 0) / map.starts[t].length)), far = (p, t) => Math.hypot(p.x - mid[t - 1][0], p.z - mid[t - 1][1])
  const one = sites(map, 1), two = sites(map, 2)
  if ([one, two].some((l, i) => flat(l[0], l[1]) < 9.1 || l.some(s => far(s, i + 1) >= far(s, 2 - i))) || off(mean(2, one) - mean(1, two), 8) || off(mean(1, one) - mean(2, two), 8)) bad.push('bombs')
  const [a, b] = homes(map)
  if (flat(a, b) < 20.1 || off(w(1, a) - w(2, b), 8) || off(w(1, b) - w(2, a), 8)) bad.push('flags')
  const [p, q, s] = places(map)
  if (flat(p, q) < 7.1 || flat(q, s) < 7.1 || flat(p, s) < 7.1 || off(w(1, p) - w(2, s), 12) || off(w(1, q) - w(2, q), 15)) bad.push('places to hold')
  return bad
}

// What a layout is like, in numbers from about 0 to 1: how far two are apart tells
// whether one feels like the other.
function traits(map, j) {
  const { nav, world } = j, r = dice(map.seed)
  let sight = 0, low = 0, high = 0, n = 0
  for (let i = 0; i < 160; i++) {
    const v = r() * nav.n | 0
    if (!nav.main[v]) continue
    const [dx, dz] = [[1, 0], [-1, 0], [0, 1], [0, -1]][i % 4]
    n++; sight += Math.min(40, world.ray(nav.x[v], nav.y[v] + 1.5, nav.z[v], dx, 0, dz, 40)); if (nav.y[v] < -.6) low++; if (nav.y[v] > 1.9) high++
  }
  n ||= 1
  return [sight / n / 20, low / n * 2, high / n * 2, nav.n / 8000, (j.ways || 0) / 8, (j.indoors || 0) * 2, map.long / 60 || 0, map.wide / 40 || 0, (map.ladders.length % 12) / 12].map(v => +v.toFixed(3))
}
export const apart = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]))

// Whether a layout works. What is wrong with it is in bad.
export function check(site, seed) {
  const map = build(site, seed), j = judge(map)
  if (!j.bad.length && !map.regions) j.bad.push(...serves(map))
  return { ...j, map }
}
// One that works, of a kind or of any: { site, seed, kind, traits, sum, tries }.
export function find(site, kind, rnd = Math.random, most = 80) {
  const kinds = Object.keys(SITES[site].plans)
  if (!kinds.includes(kind)) kind = kinds[rnd() * kinds.length | 0]
  for (let tries = 1; tries <= most;) {
    const seed = rnd() * MANY | 0
    if (planOf(site, seed) !== kind) continue
    const j = check(site, seed)
    if (!j.bad.length) return { site, seed, kind, traits: traits(j.map, j), sum: sum(j.map), tries }
    tries++
  }
  return null
}
