// The places to fight at. A map is its place and a seed, and nothing else: with
// the same two every phone builds the same one. Seeds that are good to play are
// found while somebody plays, see find.js.
import { script } from './script.js'
import { dice } from './shared.js'
import { World } from './physics.js'
import { Nav } from './nav.js'
import { rig, RIGS } from './rig.js'
import { yard, YARDS } from './yard.js'
import { bridge, SPANS } from './bridge.js'
import { dune, DUNES } from './dune.js'
import { silo, SILOS } from './silo.js'
import { shelter, HOUSES } from './shelter.js'
import { street, STREETS } from './street.js'
import { tunnel, TUNNELS } from './tunnel.js'
import { cube, CUBES } from './cube.js'
import { ferry, SHIPS } from './ferry.js'
import { shutter, ROOMS } from './shutter.js'
import { tower, TOWERS } from './tower.js'
import { park, PARKS } from './park.js'
import { hollow, HOLLOWS } from './hollow.js'
import { lift } from './doors.js'
import { ways, trial } from './trial.js'
import { extras } from './extras.js'

export const SITES = {
  yard: { name: 'Rustyard', size: 'Small', make: yard, plans: YARDS, about: 'Quick duels, nowhere to hide for long' },
  rig: { name: 'Derrick Nine', size: 'Medium', make: rig, plans: RIGS, about: 'A few ways from platform to platform, and all of them can be seen' },
  bridge: { name: 'Longspan', size: 'Large', make: bridge, plans: SPANS, about: 'One end against the other: along the train, under the deck, or far down by the river' },
  dune: { name: 'Claytown', size: 'Medium', make: dune, plans: DUNES, about: 'Three lanes between houses of clay, with alleys and roofs from one to the other' },
  missile: { name: 'Silo Wood', size: 'Medium', make: silo, plans: SILOS, about: 'Bunkers in the woods, with roofs, tunnels and a missile in the middle' },
  lock: { name: 'Shutter Room', size: 'Small', make: shutter, plans: ROOMS, about: 'Two rooms, a wall between them, and shutters that rise for whoever comes near' },
  ice: { name: 'White Hollow', size: 'Large', make: hollow, plans: HOLLOWS, about: 'A tower in the snow, seen from everywhere. Huts and hills beside it, a tunnel below' },
  park: { name: 'Green Park', size: 'Large', make: park, plans: PARKS, about: 'Hills, hollows and water, and little else to hide behind. The city is right outside the fence' },
  apex: { name: 'Top Floor', size: 'Medium', make: tower, plans: TOWERS, about: 'The highest floor of a tower, and its roof. Glass all around, and a long way down' },
  // For a survival, see horde.js: these have stages.
  house: { name: 'Last House', size: 'Small', horde: true, make: shelter, plans: HOUSES, about: 'Hold the house until help arrives. The cellar and the attic open up on the way' },
  street: { name: 'Dead Blocks', size: 'Large', horde: true, make: street, plans: STREETS, about: 'One long road through the city to the helicopter, with all of them behind you' },
  tunnel: { name: 'Underline', size: 'Large', horde: true, make: tunnel, plans: TUNNELS, about: 'Deep down in the dark, and the only way is up: caves, mines, drains, and then daylight' },
  cube: { name: 'Test Cube', size: 'Medium', horde: true, make: cube, plans: CUBES, about: 'The same room again and again. Some of them kill. Find the outer wall' },
  ferry: { name: 'Going Under', size: 'Medium', horde: true, make: ferry, plans: SHIPS, about: 'The ship goes down. From the engines up to the lifeboat, with the water at your heels' }
}
// The places that a mode is played at.
export const sitesFor = mode => Object.keys(SITES).filter(k => !!SITES[k].horde === (mode === 'horde'))
// How many layouts each place has.
export const MANY = 2 ** 26
// A short name for a layout: the first letter of the place, then its number, and
// with it what is left after dividing by 31, which tells when something was typed wrong.
const mark = (site, seed) => (seed + site.charCodeAt(0)) % 31
export const codeOf = o => o.site[0].toUpperCase() + (o.seed * 31 + mark(o.site, o.seed)).toString(36).toUpperCase()
export function mapOf(code) {
  const c = String(code || '').replace(/\s/g, '').toUpperCase(), site = Object.keys(SITES).find(k => k[0].toUpperCase() === c[0]), n = /^[0-9A-Z]{1,6}$/.test(c.slice(1)) ? parseInt(c.slice(1), 36) : -1, seed = Math.floor(n / 31)
  return site && n >= 0 && seed < MANY && n % 31 === mark(site, seed) ? { site, seed } : null
}

// Which kind of the place a seed gives, before anything is built: a yard may be
// full of cars or of containers. All kinds are as likely.
export function planOf(site, seed) {
  const l = Object.keys(SITES[site].plans)
  return l[dice(seed ^ 0x3c6ef372)() * l.length | 0]
}
export function build(site, seed, kind = planOf(site, seed)) {
  const m = SITES[site].make(dice(Math.imul(seed, 2654435761)), dice(seed ^ 0x5bd1e995), kind), { b, ...more } = m
  // A survival opens bit by bit: there a shortcut would lead past its gates.
  if (!SITES[site].horde) more.extras = extras(b, dice(seed ^ 0x2545f491), site, more)
  else more.script = script(site, seed, more)
  return { site, seed, kind, find: SITES[site].plans[kind]?.find, name: SITES[site].name, solids: b.solids, looks: b.looks, ladders: b.ladders, lamps: b.lamps, signs: b.signs, ...b.bare && { bare: b.bare }, ...b.doors.length && { doors: b.doors }, spots: b.spots, nests: b.nests, taken: b.taken, ...more }
}

export function prepare(site, seed, kind) {
  const map = build(site, seed, kind)
  map.world = new World(map)
  return map
}
// What only the one needs who runs the match: ways for bots, and places on them.
export function settle(map) {
  if (map.nav) return map.nav
  if (map.regions) return ways(map)
  const world = map.world ??= new World(map)
  lift(map, true)
  const nav = map.nav = new Nav(world, map), node = ([x, y, z]) => nav.closest(x, y, z, 1.6, true)
  lift(map, false)
  // Starts have to be in the open and joined to everything.
  for (const i of [1, 2]) map.starts[i] = map.starts[i].filter(s => world.free(s[0], s[1] + .02, s[2]) && node(s) >= 0)
  // Nobody gets shot at home from the other home. A start that can be seen from
  // there goes, as long as there are enough others.
  for (;;) {
    let worst = 0, side = 0, at = 0
    for (const i of [1, 2]) map.starts[i].forEach((s, k) => { let n = 0; for (const t of map.starts[3 - i]) if (world.sees(s[0], s[1] + 1.6, s[2], t[0], t[1] + 1.5, t[2])) n++; if (n > worst || n && n === worst && map.starts[i].length > map.starts[side].length) { worst = n; side = i; at = k } })
    if (!worst || map.starts[side].length <= 7) { map.seen = worst; break }
    map.starts[side].splice(at, 1)
  }
  const good = l => l.map(p => nav.closest(...p, 1.8, true)).filter(v => v >= 0).map(v => [nav.x[v], nav.y[v], nav.z[v]])
  map.spots = good(map.spots); map.nests = good(map.nests)
  if (!map.nests.length) map.nests = map.spots.slice(0, 4)
  map.starts[0] = apart(nav, map, world)
  // A crate in the middle, and one more on another way across.
  const all = [...Array(nav.n).keys()].filter(v => nav.main[v] && Math.abs(nav.x[v]) < 9 && world.free(nav.x[v], nav.y[v] + .02, nav.z[v])), at = v => [nav.x[v], nav.y[v], nav.z[v]], best = (l, f) => l.reduce((p, v) => p === undefined || f(v) < f(p) ? v : p, undefined)
  const m = best(all, v => Math.abs(nav.x[v]) + Math.abs(nav.z[v]) + Math.abs(nav.y[v]) * 3), up = map.levels[map.levels.indexOf(0) + 1] - .7, low = best(all.filter(v => nav.y[v] < -1), v => Math.abs(nav.x[v]) * 2 + Math.abs(nav.z[v]) * .1), high = best(all.filter(v => nav.y[v] > up && nav.y[v] < 6), v => Math.abs(nav.x[v]) * 2 + Math.abs(nav.z[v]) * .1)
  // Where nothing is above or below the middle: at the side of it.
  const side = best(all, v => Math.abs(nav.x[v]) * 2 - Math.abs(nav.z[v]))
  map.supplies = [m, map.seed % 2 && low !== undefined || high === undefined ? low ?? side : high].filter(v => v !== undefined).map(at)
  return nav
}

// How much of the far half looks at the ground right outside a home: where it is
// a lot, people fall as soon as they are back. Of the home that has it worse.
export function bare({ nav, world, starts }) {
  let worst = 0
  for (const t of [1, 2]) {
    let seen = 0, all = 0
    const own = nav.howFar(starts[t]), other = nav.howFar(starts[3 - t]), near = [], far = []
    for (let v = 0; v < nav.n; v++) if (nav.main[v]) {
      const p = [nav.x[v], nav.y[v], nav.z[v]], d = own(p), e = other(p)
      if (d > 4 && d < 11) near.push(p); else if (e < d && d > 22 && e > 6) far.push(p)
    }
    if (near.length && far.length) for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) {
      const a = near[i * 37 % near.length], b = far[(i * 13 + j * 71) % far.length]
      all++
      if (world.sees(a[0], a[1] + 1.5, a[2], b[0], b[1] + 1.5, b[2])) seen++
    }
    worst = Math.max(worst, seen / Math.max(1, all))
  }
  return worst
}

// Whether a layout is good to play. Walks over it like a bot would. Only the
// host does this, see find.js: guests get a seed that was found to be good.
export function judge(map) {
  if (map.regions) return trial(map)
  const nav = settle(map), { world } = map, bad = [], node = ([x, y, z]) => nav.closest(x, y, z, 1.6, true)
  if (map.ladders.some(l => !fits(world, l))) bad.push('a ladder is blocked')
  if (nav.lost?.length) bad.push(`${nav.lost.length} ladders lead nowhere`)
  if (map.starts[1].length < 7 || map.starts[2].length < 7) bad.push('too few starts')
  if (bad.length) return { bad, world, nav }
  const mid = l => l.toSorted((a, b) => Math.abs(a[2]) - Math.abs(b[2]))[0], a = node(mid(map.starts[1])), b = node(mid(map.starts[2]))
  // From one end to the other, again and again, each time around the ways that
  // were taken before. What counts as another way: most of it is new.
  const len = p => p.reduce((s, q, i) => s + (i ? Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y, q.z - p[i - 1].z) : 0), 0)
  const cross = (a, b) => {
    const used = new Float32Array(nav.n), levels = new Set(), routes = []
    let first = 0
    for (let i = 0; i < 9; i++) {
      const p = nav.path(a, b, v => used[v])
      if (!p) break
      const l = len(p), fresh = p.filter(q => Math.abs(q.x) < map.long * .6 && used[nav.closest(q.x, q.y, q.z, 1)] === 0).length / Math.max(1, p.filter(q => Math.abs(q.x) < map.long * .6).length)
      if (!i) first = l
      if (l > first * 1.9) break
      if (fresh > .55) { routes.push(p); const inner = p.filter(q => Math.abs(q.x) < map.long * .5), m = inner.map(q => q.y).sort((x, y) => x - y)[inner.length >> 1]; levels.add(Math.round(m / 2.5)) }
      for (const q of p) for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) { const v = nav.closest(q.x + dx, q.y, q.z + dz, .9); if (v >= 0) used[v] = Math.min(6, used[v] + 1.2) }
    }
    return { routes, levels, first }
  }
  // Some ways only go in one direction, so it is also tried from the other end.
  let { routes, levels, first } = cross(a, b)
  if (!first) bad.push('no way across')
  else if (routes.length < 3) { const o = cross(b, a); if (!o.first) bad.push('no way across'); else if (o.routes.length > routes.length) ({ levels, first } = o, routes = o.routes.map(p => p.toReversed())) }
  const ways = routes.length
  if (ways < 3) bad.push('fewer than three ways')
  // To where a way crosses from one half into the other, or to the platform in
  // between: one team may be quicker below and the other one above, but not the
  // same one everywhere. Above 0 it is the second one that is quicker.
  const lead = routes.slice(0, 4).map(p => { const e = map.hub || 0, o = map.off || 0, k = p.findIndex(q => q.x >= o - e), da = len(p.slice(0, k + 1)), db = len(p.slice(e ? p.findIndex(q => q.x >= o + e) : k)); return (da - db) / Math.max(1, Math.min(da, db)) }), sum = lead.reduce((a, v, i) => a + v * (i ? 1 : 1.5), 0) / (lead.length + .5), diff = Math.abs(sum)
  if (diff > .22 || lead.some(v => Math.abs(v) > 1)) bad.push('not fair')
  // One can get to all the heights there are, and most is under the sky.
  const zero = map.levels.indexOf(0), floors = map.levels.slice(0, zero + 2).filter(y => { let n = 0; for (let v = 0; v < nav.n; v++) if (nav.main[v] && Math.abs(nav.y[v] - y) < .3) n++; return n > 14 }).length
  if (floors < zero + 2) bad.push('flat')
  let under = 0, all = 0
  for (let v = 0; v < nav.n; v++) if (nav.main[v] && Math.abs(nav.y[v]) < .6 && Math.abs(nav.x[v]) < map.long) { all++; if (world.ray(nav.x[v], nav.y[v] + 1.7, nav.z[v], 0, 1, 0, 12) < 11) under++ }
  const indoors = under / Math.max(1, all)
  if (indoors > (map.indoors ?? .5)) bad.push('too much indoors')
  if (map.seen) bad.push('homes see each other')
  if (map.spots.length < 12) bad.push('too little to visit')
  if (map.bare && bare(map) > map.bare) bad.push('homes lie open')
  return { bad, world, nav, ways, way: first, floors, levels: levels.size, diff, indoors, nodes: nav.n }
}
// Room on a ladder, and to step off at its top.
function fits(world, l) {
  for (let y = l.y1 + .05; y < l.y2; y += .3) if (!world.free(l.x + l.dx * .03, y, l.z + l.dz * .03)) return false
  for (let d = 0; d <= 1; d += .2) if (!world.free(l.x + l.dx * d, l.y2 + .02, l.z + l.dz * d)) return false
  return true
}
// Points far from each other all over the map, with some room around.
function apart(nav, map, world) {
  const l = [], roomy = v => { let n = 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (nav.closest(nav.x[v] + dx, nav.y[v], nav.z[v] + dz, .8) >= 0) n++; return n }
  const far = new Float32Array(nav.n).fill(1e9), pool = []
  for (let v = 0; v < nav.n; v += 3) if (nav.main[v] && nav.y[v] < 5 && roomy(v) >= 7 && world.free(nav.x[v], nav.y[v] + .02, nav.z[v])) pool.push(v)
  let v = pool[0]
  while (v !== undefined && l.length < 26) {
    l.push([nav.x[v], nav.y[v], nav.z[v]])
    let best = 0, next
    for (const u of pool) { const d = Math.hypot(nav.x[u] - nav.x[v], (nav.y[u] - nav.y[v]) * 2, nav.z[u] - nav.z[v]); if (d < far[u]) far[u] = d; if (far[u] > best) { best = far[u]; next = u } }
    if (best < 5) break
    v = next
  }
  return l
}
