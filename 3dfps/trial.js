// Whether a map with stages can be played: walks through it round by round, as
// the living and as the dead do. See judge() in maps.js.
import { World } from './physics.js'
import { Nav } from './nav.js'
import { shut, has, GRACE } from './stage.js'
import { lift } from './doors.js'

// Ways for all of a map, with every gate open.
export function ways(map) {
  const world = map.world ??= new World(map)
  for (const g of map.gates) for (const b of g.boxes) b.off = true
  map.starts = [[], [map.regions[0].at], []]
  lift(map, true)
  const nav = map.nav = new Nav(world, map)
  lift(map, false)
  // The middle of a part is where one can stand.
  for (const r of map.regions) { const v = spotIn(nav, r); if (v >= 0) r.at = [nav.x[v], nav.y[v], nav.z[v]] }
  map.starts = [[], [map.regions[0].at], [map.regions[0].at]]
  map.spots = map.regions.map(r => r.at); map.nests = map.spots.slice(); map.supplies = []
  for (const g of map.gates) for (const b of g.boxes) b.off = !shut(g, 1, 0)
  return nav
}
function spotIn(nav, r) {
  let best = -1, d = 1e9
  for (let v = 0; v < nav.n; v++) {
    if (nav.x[v] < r.x1 || nav.x[v] > r.x2 || nav.z[v] < r.z1 || nav.z[v] > r.z2 || Math.abs(nav.y[v] - r.at[1]) > .6 || nav.first[v + 1] - nav.first[v] < 6) continue
    const f = Math.hypot(nav.x[v] - r.at[0], nav.z[v] - r.at[2]) + Math.abs(nav.y[v] - r.at[1]) * 4
    if (f < d) { d = f; best = v }
  }
  return best
}

export function trial(map, rounds = 20) {
  const nav = map.nav || ways(map), bad = new Set(), room = [], holes = []
  if (nav.lost?.length) bad.add(`${nav.lost.length} windows or lifts lead nowhere`)
  const at = r => nav.closest(...r.at, 1.5)
  for (let n = 1; n <= rounds; n++) {
    // Late: what is broken up when the round begins is, what is lost not yet.
    map.gates.forEach(g => { nav.shut[g.id + 1] = !g.trap && shut(g, n, GRACE - 1) ? 1 : 0 })
    const live = map.regions.filter(r => has(r, n)), old = map.regions.filter(r => r.until === n - 1)
    if (!live.length) { bad.add(`round ${n}: nowhere to be`); break }
    const last = live.reduce((a, b) => b.from >= a.from ? b : a)
    nav.join(last.at)
    for (const r of [...live, ...old]) if (at(r) < 0 || !nav.main[at(r)]) bad.add(`round ${n}: no way from one part to the next`)
    // After what is lost: all that is left hangs together, and has room.
    map.gates.forEach(g => { nav.shut[g.id + 1] = !g.trap && shut(g, n, GRACE + 1) ? 1 : 0 })
    nav.join(last.at)
    let size = 0
    for (let v = 0; v < nav.n; v++) if (nav.main[v] && live.some(r => nav.x[v] > r.x1 && nav.x[v] < r.x2 && nav.z[v] > r.z1 && nav.z[v] < r.z2 && nav.y[v] > r.y1 - .3 && nav.y[v] < r.y2)) size++
    room.push(size)
    for (const r of live) if (at(r) < 0 || !nav.main[at(r)]) bad.add(`round ${n}: a part is cut off`)
    // The dead get to the living from enough places, and from more than one side.
    nav.flow([at(last)])
    const l = map.holes.filter(h => has(h, n) && (v => v >= 0 && nav.far[v] < 90)(nav.closest(...(h.to || [h.x, h.y, h.z]), 3)))
    holes.push(l.length)
    if (l.length < 3) bad.add(`round ${n}: ${l.length} places to come from`)
    else if (last.y1 !== undefined) {
      const a = l.map(h => Math.atan2(h.x - last.at[0], h.z - last.at[2])).sort((p, q) => p - q), gap = Math.max(...a.map((v, i) => i ? v - a[i - 1] : v + 6.283 - a.at(-1)))
      if (gap > 5.4) bad.add(`round ${n}: all of them from one side`)
    }
  }
  if (map.regions.some(r => halved(nav, r))) bad.add('no way round a crowd')
  if (Math.min(...room) < (map.least || 45)) bad.add(`little room: ${Math.min(...room)}`)
  return { bad: [...bad], world: map.world, nav, room, holes }
}

// Whether a crowd that stands somewhere in a part can cut it in two: one has to
// be able to run around them. Side rooms are too small to count.
export function halved(nav, r, wide = 1.5, least = 100) {
  const l = [], on = new Uint8Array(nav.n), seen = new Int32Array(nav.n).fill(-1)
  for (let v = 0; v < nav.n; v++) if (nav.x[v] > r.x1 && nav.x[v] < r.x2 && nav.z[v] > r.z1 && nav.z[v] < r.z2 && nav.y[v] > r.y1 && nav.y[v] < r.y2 && Math.abs(nav.y[v] - r.at[1]) < 1.6) { on[v] = 1; l.push(v) }
  if (l.length < least) return false
  const stack = []
  for (let i = 0; i < l.length; i += Math.max(1, l.length / 40 | 0)) {
    const c = l[i], free = v => on[v] && seen[v] !== i && Math.hypot(nav.x[v] - nav.x[c], nav.z[v] - nav.z[c]) >= wide
    let most = 0, all = 0
    for (const v of l) if (free(v)) {
      let n = 0
      seen[v] = i; stack.push(v)
      while (stack.length) { const a = stack.pop(); n++; for (let e = nav.first[a]; e < nav.first[a + 1]; e++) { const b = nav.to[e]; if (free(b)) { seen[b] = i; stack.push(b) } } }
      most = Math.max(most, n); all += n
    }
    if (most < all * .7) return true
  }
  return false
}
