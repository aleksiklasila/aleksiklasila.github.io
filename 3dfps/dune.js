// The desert town: three lanes between houses of clay, narrow alleys from one to
// the other, and roofs one can get onto. Two places to guard are always there, so
// it is made for bombs and flags as much as for a plain match. What the middle is
// changes with the kind:
//
//   market  a square with stalls under cloth, and a well
//   gate    an old tower with a gate through it, and a way over it
//   wadi    a dry river bed right across the town, with bridges over it
//   ruins   houses that were hit: walls one sees through, rubble to climb
//
// And with each seed: how long and wide it is, where the lanes run, what each of
// the houses is, how one gets onto the roofs, and which of them have planks.
import { Build, DARK } from './build.js'
import { house } from './house.js'
import { open, ends, web } from './lots.js'
import { cover, pick, between, weigh } from './props.js'

const TOP = 4, BED = -2.25, WOOD = '#a07c54'
const CLAY = [['#d9b98c', '#c9a273'], ['#e0c9a2', '#c7ad84'], ['#c99f74', '#b98a60'], ['#dccdb0', '#b9a27e'], ['#cfae90', '#a9836a']], CLOTH = ['#a8443a', '#3f7f86', '#d0a344', '#c9c0aa', '#6b7f4a']
export const DUNES = {
  market: { name: 'Market', middle: 'Square', make: market },
  gate: { name: 'Old gate', middle: 'Gate', off: 3, make: gate },
  wadi: { name: 'Dry river', middle: 'River bed', make: wadi },
  ruins: { name: 'Ruins', middle: 'Ruins', make: ruins }
}

export function dune(r, q, plan) {
  const b = new Build(r, q), K = DUNES[plan]
  b.paints = [pick(q, CLOTH), '#8d7a5c', '#a5653c']
  b.trim = ['planks', WOOD]
  b.wash = 'plaster'; b.steps = ['planks', '#b08d62']; b.bar = WOOD
  const F = open(b, [37.5, 41], [18.5, 21.5]), { SIDE } = F, off = K.off ? pick(r, [-1, 1]) * Math.round(between(r, .6, K.off)) : 0
  let m = 7
  // The gate is not in the middle of its wall.
  b.moved(0, off, () => { m = K.make(b, F) ?? 7 })
  // Where the lane in the middle runs, and how deep the houses are.
  const lanes = () => ({ shift: between(r, -3, 3), lane: between(r, 2.4, 4.2), edge: between(r, 3.3, 5.3) }), L = { 1: lanes(), [-1]: lanes() }, inks = [0, 1, 2].map(() => pick(q, CLAY))
  const roads = {}
  F.half(s => {
    roads[s] = web(b, F, m, s, {
      ...L[s], gap: between(b.r, 2.8, 4.4),
      make: c => lot(b, F, c, pick(b.q, inks)),
      place: c => square(b, c),
      // From roof to roof, over the alley.
      link: (x1, x2, z) => b.slab(x1, z - .7, x2, z + .7, TOP + .06, .12, 'planks', '#a88a62'),
      over: (x1, x2, z1, z2) => { over(b, x1, x2, z1, z2); if (b.q() < .7) line(b, x1, x2, z2 - 1.2) },
      jut: (x1, z1, x2, z2, v) => { const c = pick(b.q, inks), z = v > 0 ? z1 : z2; b.box(x1, 0, z1, x2, 4.6, z2, 'plaster', c[0]); b.look(x1 - .08, 4.6, z1 - .08, x2 + .08, 4.76, z2 + .08, 'plaster', c[1]); const x = (x1 + x2) / 2; b.look(x - .5, 0, z - .03, x + .5, 2.1, z + .03, 'planks', '#5f4a34'); for (const u of [x1 + .5, x2 - 1.2]) b.look(u, 2.7, z - .03, u + .7, 3.7, z + .03, 'dark', '#2a2622') }
    })
  })
  // The ground comes last: by then it is known where the holes are.
  b.slab(-F.LONG, -SIDE - .4, F.LONG, SIDE + .4, 0, .5, 'sand', '#e9d9bb', F.holes)
  ends(b, F.half, { ...F, high: (x, z, along) => { const [w, d] = along === 'x' ? [3, 1.1] : [1.1, 3], c = pick(b.q, inks); b.box(x - w, 0, z - d, x + w, 3.4, z + d, 'plaster', c[0]); b.look(x - w - .08, 3.4, z - d - .08, x + w + .08, 3.55, z + d + .08, 'plaster', c[1]); dead(b, x, z, w, d) } })
  F.half(s => {
    const { edge } = L[s], l = [['jars', 5], ['crates', 2], ['bags', 2], ['crate', 2], ['cart', 2], ['pallets', 1], ['barrels', 1]]
    for (const { x1, x2, z, w } of roads[s]) cover(b, x1 + .3, z - w, x2 - .4, z + w, { l, per: 25, gap: 1.35, most: 5 })
    for (const v of [-1, 1]) cover(b, m + .3, v < 0 ? -SIDE + .1 : SIDE - edge, F.LONG - 9.4, v < 0 ? -SIDE + edge : SIDE - .1, { l, per: 27, gap: 1.35, most: 5 })
    cover(b, F.LONG - 9.2, -SIDE + .3, F.LONG - 4.6, SIDE - .3, { l: [['car', 3], ['jars', 3], ['cart', 2], ['crates', 2]], per: 40, gap: 1.5, most: 4, sure: true })
  })
  round(b, F, inks)
  return { b, sea: -30, drowned: -20, plan: { turn: F.turn, middle: { name: K.middle, m } }, form: F.forms.join('/'), starts: F.starts, indoors: .44, levels: plan === 'wadi' ? [BED, 0, TOP] : [0, TOP], long: F.LONG, wide: SIDE + .5, middle: { name: K.middle, x: 6, z: 7 } }
}

// A door that is only painted on: so that a block of clay looks like a house.
function dead(b, x, z, w, d) {
  const X = w > d
  for (const s of [-1, 1]) {
    const at = s * ((X ? d : w) + .02), f = (u1, y1, u2, y2, k, m, c) => X ? b.look(x + u1, y1, z + at - k, x + u2, y2, z + at + k, m, c) : b.look(x + at - k, y1, z + u1, x + at + k, y2, z + u2, m, c)
    f(-.5, 0, .5, 2.1, .03, 'planks', '#5f4a34'); f(1.2, 1.4, 2, 2.4, .03, 'dark', '#2a2622'); f(1.1, 1.32, 2.1, 1.4, .08, 'planks', WOOD)
  }
}

// What stands on a piece of ground between the lanes. Gives something back when
// there is a roof one can walk on: where planks may start.
function lot(b, F, { x1, z1, x2, z2, v, col, roof, over }, ink) {
  const { r } = b, first = !col, w = x2 - x1, d = z2 - z1
  const kind = roof || first && r() < .55 ? 'house' : weigh(r, [['house', 5], ['court', 2], ['ruin', 2]])
  if (kind === 'house') return home(b, x1, z1, x2, z2, v, first, ink, over)
  b.take(x1, z1, x2, z2, 0, 3.4, 'house')
  kind === 'court' ? court(b, x1, z1, x2, z2, v, ink) : ruin(b, x1, z1, x2, z2, ink)
  b.spot(x1 + w / 2, 0, z1 + d / 2)
  return null
}

function home(b, x1, z1, x2, z2, v, first, ink, over = between(b.r, z1 + 2.6, z2 - 2.6)) {
  const { r } = b, inner = r() < .5, near = v < 0 ? 's' : 'n', back = v < 0 ? 'n' : 's', gaps = [[first ? 'e' : 'w', over - .8, over + .8]], busy = {}
  const X = (x1 + x2) / 2, up = first ? 'w' : 'e', lz = between(r, z1 + 1.4, z2 - 1.4)
  // One more way up, on the side away from the alley.
  const ladder = !inner || r() < .3
  if (ladder) { gaps.push([up, lz - .6, lz + .6]); busy[up] = [[lz - 1, lz + 1]] }
  b.take(x1, z1, x2, z2, 0, 3.4, 'house')
  if (ladder) b.ladder(up === 'w' ? x1 - .5 : x2 + .5, lz, up === 'w' ? 'e' : 'w', 0, TOP)
  const o = house(b, { x1, z1, x2, z2, h: TOP - .4, m: 'plaster', c: ink[0], c2: ink[1], roofM: 'plaster', roofC: '#c9b590', laid: ['plaster', '#a88f72'], inner, doors: { [near]: [X, null], [back]: [null], [first ? 'e' : 'w']: [null], ...!ladder && { [up]: [null] } }, busy, gaps, windows: .5, deep: 1, kinds: ['kitchen', 'bedroom', 'living', 'store'], edge: pick(r, ['low', 'low', 'high']) })
  dress(b, x1, z1, x2, z2, o.doors, ink)
  b.spot(X, TOP, (z1 + z2) / 2); b.nest(X, TOP, v < 0 ? z2 - 1.2 : z1 + 1.2)
  cover(b, x1 + .4, z1 + .4, x2 - .4, z2 - .4, { y: TOP, l: [['crate', 3], ['jars', 3], ['bags', 2], ['pallets', 1]], per: 30, gap: 1.3, most: 3 })
  // A second floor on a part of it, too high for anybody.
  if (b.q() < .4 && !o.inner) { const u = b.q() < .5 ? x1 + .3 : x2 - 3.2, w = v < 0 ? z1 + .3 : z2 - 3.2; if (b.free(u, w, u + 2.9, w + 2.9, TOP, TOP + 2)) { b.box(u, TOP, w, u + 2.9, TOP + 2.7, w + 2.9, 'plaster', ink[1]); b.take(u, w, u + 2.9, w + 2.9, TOP, TOP + 3); b.look(u + 1, TOP, w - .03, u + 1.9, TOP + 2, w + 2.93, 'planks', '#5f4a34') } }
  return { over }
}

// The ends of the beams below the roof, cloth over the doors, a box that hums.
function dress(b, x1, z1, x2, z2, doors, ink) {
  const { q } = b
  for (let x = x1 + .7; x < x2 - .4; x += 1.15) for (const [z, s] of [[z1, -1], [z2, 1]]) b.look(x - .07, TOP - .62, Math.min(z, z + s * .32), x + .07, TOP - .48, Math.max(z, z + s * .32), 'planks', WOOD)
  for (const s of ['n', 's']) for (const x of doors[s] || []) if (q() < .7) {
    const z = s === 'n' ? z1 : z2, d = s === 'n' ? -1 : 1, c = pick(q, CLOTH), w = between(q, 1.1, 1.6)
    b.beam(x - w, 2.62, z + d * .75, x + w, 2.62, z + d * .75, 1.5, c, .04, 'cloth')
    for (const u of [-w, w]) b.beam(x + u * .95, 2.62, z + d * 1.45, x + u * .95, 2.95, z, .04, WOOD)
  }
  if (q() < .6) { const x = between(q, x1 + 1, x2 - 2), n = q() < .5, z = n ? z1 - .5 : z2; b.look(x, 2.5, z, x + .9, 3.1, z + .5, 'panel', '#b9b6aa'); b.look(x + .15, 2.55, n ? z - .02 : z + .5, x + .75, 3.05, n ? z : z + .52, 'vent', '#8b8f8c') }
  // Where the plaster came off.
  for (let i = 0; i < 3; i++) { const x = between(q, x1 + .5, x2 - 2), y = between(q, .1, 2.4), n = q() < .5; if ([...doors.n || [], ...doors.s || []].some(u => Math.abs(u - x - .6) < 1.9)) continue; b.look(x, y, n ? z1 - .012 : z2 - .01, x + between(q, .6, 1.4), y + between(q, .3, .9), n ? z1 + .01 : z2 + .012, 'brick', '#b8906a') }
}

// Open ground between the houses: palms around water, or where the camels would rest.
function square(b, { x1, z1, x2, z2 }) {
  const { r, q } = b, X = (x1 + x2) / 2, Z = (z1 + z2) / 2, w = x2 - x1, d = z2 - z1, what = pick(r, ['oasis', 'stalls', 'stones'])
  if (what === 'oasis') {
    const R = Math.min(w, d) * .2 + .5
    b.look(X - R * 1.5, 0, Z - R * 1.3, X + R * 1.5, .014, Z + R * 1.3, 'grass', '#c9c98a'); b.tube(X, 0, Z, X, .5, Z, R, 'rock', '#c9ae88', { solid: true, sides: 16 }); b.tube(X, .5, Z, X, .51, Z, R - .3, 'dark', '#3a6a72', { sides: 16 }); b.take(X - R, Z - R, X + R, Z + R, 0, 2)
    for (let i = 0, n = 0; i < 40 && n < 5; i++) { const a = q() * 6.28, x = X + Math.cos(a) * (R + .5), z = Z + Math.sin(a) * (R + .5); if (b.free(x - .35, z - .35, x + .35, z + .35, 0, 4, .25)) { palm(b, x, z); n++ } }
  } else if (what === 'stalls') { for (const [u, v] of w > d ? [[-.27, -.12], [.27, .12]] : [[-.1, -.27], [.1, .27]]) { const x = X + u * w, z = Z + v * d; if (b.free(x - 1.8, z - 1.8, x + 1.8, z + 1.8, 0, 3, .6)) stall(b, x, z, r() < .5) } } else {
    // What is left of something much older.
    for (const u of [-.32, 0, .32]) for (const v of [-.3, .3]) { const x = X + u * w, z = Z + v * d, h = pick(r, [1, 2.3, 3.6, 3.6]); b.tube(x, 0, z, x, .3, z, .62, 'plaster', '#d9c9a8', { solid: true, sides: 12 }); b.tube(x, .3, z, x, h, z, .44, 'plaster', '#e0d3b6', { solid: true, sides: 12, r2: .4 }); if (h > 3) b.look(x - .6, h, z - .6, x + .6, h + .3, z + .6, 'plaster', '#d9c9a8'); b.take(x - .6, z - .6, x + .6, z + .6, 0, 4) }
    b.box(X - 1.3, 0, Z - .4, X + 1.3, .9, Z + .4, 'plaster', '#d9c9a8'); b.take(X - 1.3, Z - .4, X + 1.3, Z + .4, 0, 1)
  }
  cover(b, x1 + .3, z1 + .3, x2 - .3, z2 - .3, { l: [['jars', 3], ['cart', 2], ['crates', 2], ['bags', 1]], per: 24, gap: 1.3, most: 4, edge: false })
  b.spot(x1 + 1.5, 0, Z); b.spot(x2 - 1.5, 0, Z)
}

// Walls around a small garden.
function court(b, x1, z1, x2, z2, v, ink) {
  const { r, q } = b, h = 2.5, X = (x1 + x2) / 2, Z = (z1 + z2) / 2, W = .32
  const doors = (lo, hi) => { const a = between(r, lo + .8, hi - 2.8), l = [[a, a + 1.9, 0, 9]]; if (hi - lo > 8 && r() < .5) { const e = a > (lo + hi) / 2 ? lo + 1 : hi - 2.6; l.push([e, e + 1.6, 1.05, 9]) } return l }
  const wall = (along, at, lo, hi) => { const l = doors(lo, hi); let a = lo; const put = (p, e, t) => { if (e - p > .05) along === 'x' ? b.box(p, 0, at - W / 2, e, t, at + W / 2, 'plaster', ink[0]) : b.box(at - W / 2, 0, p, at + W / 2, t, e, 'plaster', ink[0]) }; for (const [p, e, low] of l.sort((p, t) => p[0] - t[0])) { put(a, p, h); if (low) put(p, e, low); else along === 'x' ? b.take(p, at - 1.2, e, at + 1.2, 0, 2.3, 'way') : b.take(at - 1.2, p, at + 1.2, e, 0, 2.3, 'way'); a = e } put(a, hi, h) }
  wall('x', z1 + W / 2, x1, x2); wall('x', z2 - W / 2, x1, x2); wall('z', x1 + W / 2, z1 + W, z2 - W); wall('z', x2 - W / 2, z1 + W, z2 - W)
  // In it: a tree or two, a well, and shade.
  const mid = q() < .5
  if (mid) well(b, X, Z); else { const c = pick(q, CLOTH); for (const u of [-1.7, 1.7]) for (const t of [-1.4, 1.4]) b.box(X + u - .07, 0, Z + t - .07, X + u + .07, 2.6, Z + t + .07, 'planks', WOOD); b.beam(X - 1.9, 2.62, Z, X + 1.9, 2.62, Z, 3.2, c, .05, 'cloth'); b.crate(X - .9, 0, Z + .3, 1.1); b.take(X - 1.9, Z - 1.6, X + 1.9, Z + 1.6, 0, 3) }
  for (let i = 0; i < 8; i++) { const x = between(q, x1 + 1.1, x2 - 1.1), z = between(q, z1 + 1.1, z2 - 1.1); if (b.free(x - .4, z - .4, x + .4, z + .4, 0, 4, 1.1)) { palm(b, x, z); if (i > 3) break } }
  cover(b, x1 + .4, z1 + .4, x2 - .4, z2 - .4, { l: [['jars', 3], ['crates', 2], ['cart', 1]], per: 26, gap: 1.3, most: 3 })
}

// A house after the war.
function ruin(b, x1, z1, x2, z2, ink) {
  const { r, q } = b, X = (x1 + x2) / 2, Z = (z1 + z2) / 2, W = .34
  const wall = (along, at, lo, hi) => {
    // In pieces, each as high as is left of it.
    let a = lo, last = 1
    while (a < hi - .1) {
      const l = Math.min(hi - a, between(r, 1.3, 2.6)), t = last < .3 ? 1 + r() : r(), h = t < .3 ? 0 : t < .5 ? 1.05 : t < .8 ? 2.2 + r() * .5 : 3.4 + r() * .6
      if (h) { along === 'x' ? b.box(a, 0, at - W / 2, a + l, h, at + W / 2, 'plaster', ink[0]) : b.box(at - W / 2, 0, a, at + W / 2, h, a + l, 'plaster', ink[0]); if (h > 2) for (let i = 0; i < 2; i++) { const u = a + l * (.1 + q() * .6), k = l * (.2 + q() * .2); along === 'x' ? b.look(u, h, at - W / 2, u + k, h + .18 + q() * .3, at + W / 2, 'brick', '#b8906a') : b.look(at - W / 2, h, u, at + W / 2, h + .18 + q() * .3, u + k, 'brick', '#b8906a') } }
      last = h ? 1 : 0; a += l
    }
  }
  wall('x', z1 + W / 2, x1, x2); wall('x', z2 - W / 2, x1, x2); wall('z', x1 + W / 2, z1 + W, z2 - W); wall('z', x2 - W / 2, z1 + W, z2 - W)
  if (z2 - z1 > 8) wall('x', Z + between(r, -1, 1), x1 + 1.8, x2 - 1.8)
  // What came down.
  for (let i = 0; i < 3; i++) { const s = between(q, 1.8, 2.8), x = between(q, x1 + 1.6, x2 - 1.6), z = between(q, z1 + 1.6, z2 - 1.6); if (b.free(x - s / 2, z - s / 2, x + s / 2, z + s / 2, 0, 2, 1.2)) { b.rock(x, 0, z, s, between(q, .8, 1.3), s, 'scrap', '#cbb18c'); b.take(x - s / 2, z - s / 2, x + s / 2, z + s / 2, 0, 1.4); b.beam(x - 1, .3, z, x + .8, 1.5, z + .4, .16, WOOD, .16, 'planks') } }
  b.spot(X, 0, Z)
}

// A narrow roof over an alley: shade, and an end to the long view.
function over(b, x1, x2, z1, z2) { const z = (z1 + z2) / 2 + between(b.q, -1.5, 1.5), c = pick(b.q, CLOTH); for (const d of [-1.1, 0, 1.1]) b.beam(x1 + .1, 3.05, z + d, x2 - .1, 3.05, z + d, .1, WOOD, .1, 'planks'); b.beam(x1, 3.12, z, x2, 3.12, z, 2.5, c, .04, 'cloth') }
// Washing, from one house to the other.
function line(b, x1, x2, z) { const { q } = b; b.beam(x1, 3.35, z, x2, 3.3, z, .02, '#3a3630'); for (let x = x1 + .4; x < x2 - .6; x += .55 + q() * .5) { const w = .3 + q() * .3, h = .4 + q() * .5; b.look(x, 3.32 - h, z - .012, x + w, 3.32, z + .012, 'cloth', pick(q, CLOTH)) } }

export function palm(b, x, z, y = 0) {
  const { q } = b, h = between(q, 4.6, 6.8), lean = between(q, -.5, .5), side = between(q, -.5, .5), n = 14
  b.box(x - .17, y, z - .17, x + .17, y + 2.4, z + .17); b.take(x - .3, z - .3, x + .3, z + .3, y, y + 3)
  for (let i = 0; i < 6; i++) { const t = i / 6, u = (i + 1) / 6; b.tube(x + lean * t * t, y + h * t, z + side * t * t, x + lean * u * u, y + h * u, z + side * u * u, .2 - t * .07, 'planks', i % 2 ? '#7d6547' : '#6f583e', { sides: 7, r2: .17 - t * .07, cap: false }) }
  const X = x + lean, Z = z + side, Y = y + h
  // Each leaf in three pieces: up, over and down, broad in the middle.
  for (let i = 0; i < n; i++) {
    const a = (i + q() * .6) / n * 6.283, l = between(q, .85, 1.15), up = i % 3 * .28, c = Math.cos(a), s = Math.sin(a), k = pick(q, ['#8ea35c', '#7f9a52', '#9aa862', '#a59a5c'])
    const p = [[.1, .05], [.95, .62 - up], [1.95, .42 - up * 1.5], [2.75, -.45 - up * 1.8]].map(([d, h]) => [X + c * d * l, Y + h, Z + s * d * l])
    ;[.42, .56, .34].forEach((w, m) => b.beam(...p[m], ...p[m + 1], w, k, .025, 'cloth'))
  }
  b.tube(X, Y - .3, Z, X, Y, Z, .2, 'paint', '#6a4a2c', { sides: 7 })
}
function well(b, x, z, R = 1.05) {
  b.tube(x, 0, z, x, .85, z, R, 'brick', '#c9ae88', { solid: true, sides: 14 }); b.tube(x, .85, z, x, .93, z, R + .08, 'plaster', '#d9c39c', { sides: 14 }); b.tube(x, .931, z, x, .94, z, R - .25, 'dark', '#14181a', { sides: 14 })
  for (const s of [-1, 1]) b.box(x + s * (R - .1) - .07, .85, z - .07, x + s * (R - .1) + .07, 2.3, z + .07, 'planks', WOOD)
  b.beam(x - R, 2.3, z, x + R, 2.3, z, .16, WOOD, .16, 'planks'); b.tube(x, 1.5, z, x, 2.3, z, .015, 'cloth', '#c9b48c', { sides: 4 }); b.tube(x, 1.25, z, x, 1.55, z, .16, 'planks', '#8d6f4c', { sides: 9 })
  b.take(x - R - .1, z - R - .1, x + R + .1, z + R + .1, 0, 2.5)
}

// ---- the middle
function market(b, F) {
  const { r } = b, m = between(r, 7.4, 9), n = pick(r, [3, 4]), big = r() < .5
  F.half(() => {
    // Rows of stalls, with something else on every table.
    for (let i = 0; i < n; i++) {
      const z = -F.SIDE + 3.4 + (i + .5) * (F.SIDE * 2 - 6.8) / n + between(b.r, -.7, .7), x = between(b.r, 2.6, m - 2.6), t = b.r() < .5
      if (b.free(x - 1.9, z - 1.9, x + 1.9, z + 1.9, 0, 3, 1)) stall(b, x, z, t)
    }
    b.spot(m - 1.4, 0, -4); b.spot(m - 1.4, 0, 5); b.spot(3, 0, F.SIDE - 2.5); b.spot(3, 0, -F.SIDE + 2.5)
  })
  b.moved(between(r, -1.2, 1.2), between(r, -4.5, 4.5), () => {
    if (b.free(-2.4, -2.4, 2.4, 2.4, 0, 2)) {
      if (big) { b.tube(0, 0, 0, 0, .55, 0, 2.1, 'plaster', '#d9c39c', { solid: true, sides: 20 }); b.tube(0, .55, 0, 0, .56, 0, 1.85, 'dark', '#3a6a72', { sides: 20 }); b.tube(0, .5, 0, 0, 1.7, 0, .34, 'plaster', '#d9c39c', { solid: true, sides: 10 }); b.tube(0, 1.7, 0, 0, 1.85, 0, .8, 'plaster', '#c9ae88', { sides: 14, r2: .95 }) } else well(b, 0, 0, 1.2)
      b.take(-2.2, -2.2, 2.2, 2.2, 0, 2)
    }
  })
  b.spot(0, 0, 3.4); b.spot(0, 0, -3.4)
  return m
}
function stall(b, x, z, t) {
  const { q } = b, c = pick(q, CLOTH), put = (u1, y1, v1, u2, y2, v2, m, k, solid) => { const a = t ? [x + v1, y1, z + u1, x + v2, y2, z + u2] : [x + u1, y1, z + v1, x + u2, y2, z + v2]; solid ? b.box(...a, m, k) : b.look(...a, m, k) }
  for (const u of [-1.5, 1.5]) for (const v of [-1.05, 1.05]) put(u - .05, 0, v - .05, u + .05, 2.35, v + .05, 'planks', WOOD, true)
  // Two stripes of cloth each way, a little lower in front.
  for (let i = 0; i < 5; i++) { const u = -1.7 + i * .68, k = i % 2 ? '#d8cfb8' : c; for (const s of [-1, 1]) { const p = (a, y, v) => t ? [x + v, y, z + a] : [x + a, y, z + v]; b.beam(...p(u + .34, 2.62, 0), ...p(u + .34, 2.3, s * 1.3), .68, k, .03, 'cloth') } }
  put(-1.4, .72, -.55, 1.4, .82, .55, 'planks', '#a88a62', true); put(-1.3, 0, -.45, 1.3, .72, .45, 'cloth', pick(q, ['#8d7a5c', '#7a6448', c]), true)
  for (let i = 0; i < 6; i++) { const u = -1.15 + i * .45, k = pick(q, ['#c9772e', '#a8443a', '#7f8f3f', '#d0a344', '#8a5a34']); put(u, .82, -.38, u + .36, .94, .34, 'crate', '#a88a62'); for (let j = 0; j < 3; j++) b.tube(...(t ? [x - .22 + j * .2, .92, z + u + .18] : [x + u + .18, .92, z - .22 + j * .2]), ...(t ? [x - .22 + j * .2, 1.03, z + u + .18] : [x + u + .18, 1.03, z - .22 + j * .2]), .1, 'paint', k, { sides: 7, r2: .05 }) }
  const w = t ? 1.25 : 1.7, d = t ? 1.7 : 1.25
  b.take(x - w, z - d, x + w, z + d, 0, 2.6)
}

// The tower: one can go through it and over it.
function gate(b, F) {
  const { r } = b, X = between(r, 3.6, 4.6), G = between(r, 2, 2.6), Z = between(r, 6.6, 8.2), c = pick(b.q, CLAY), m = X + between(r, 4.6, 5.8), up = r() < .5
  // Stairs onto it for both, or for one. Then the other has the better roofs.
  const stairs = up ? 1 : -1, one = F.climbs = pick(r, [0, 0, 1, -1])
  F.half(s => {
    // Half of it: two rooms of stone beside the way.
    for (const v of [-1, 1]) {
      const z1 = v < 0 ? -Z : G, z2 = v < 0 ? -G : Z, a = between(b.r, z1 + .8, z2 - 2.6)
      b.wall('z', X - .3, z1, z2, 0, TOP - .4, 'plaster', c[0], [[a, a + 1.7, 0, 2.35]], .6); b.take(X - 1.6, a, X + 1, a + 1.7, 0, 2.3, 'way')
      for (const z of [z1, z2]) if (Math.abs(z) > G + .1) b.box(0, 0, Math.min(z, z - v * .5), X, TOP - .4, Math.max(z, z - v * .5), 'plaster', c[0])
      const p = between(b.r, .7, X - 2.6); b.wall('x', v * (G + .2), 0, X - .6, 0, TOP - .4, 'plaster', c[0], b.r() < .6 ? [[p, p + 1.5, 0, 2.3]] : [[p, p + 1.5, 1.1, 2.2]], .4); b.take(p, v * (G + .2) - 1, p + 1.5, v * (G + .2) + 1, 0, 2.3, 'way')
      b.lamp(X * .4, TOP - .45, v * (G + Z) / 2, .9); b.spot(X * .5, 0, v * (G + Z) / 2)
      // Round towers at the corners, only to look at from below.
      b.tube(X - .1, 0, v * Z, X - .1, TOP + 1.5, v * Z, .95, 'plaster', c[1], { solid: true, sides: 14, r2: .86 }); b.tube(X - .1, TOP + 1.5, v * Z, X - .1, TOP + 2.5, v * Z, 1, 'plaster', c[0], { sides: 14, r2: .1 })
      b.take(X - 1.1, v * Z - 1, X + .9, v * Z + 1, 0, 6)
    }
    b.spot(X + 1.6, 0, 0)
    // Stairs along the wall outside.
    if (!one || one === s) {
      const z = stairs * (Z + 1.35), at = X - 6.2
      b.take(at - 1.4, z - 1, X + .4, z + 1, 0, 4, 'way')
      b.stairs(at + .2, z, 'e', 0, TOP, 1.6, 'plaster', '#d8c6a4'); b.slab(at + 5.96, stairs > 0 ? Z : -Z - 2.2, X + .5, stairs > 0 ? Z + 2.2 : -Z, TOP, .3, 'plaster', '#d8c6a4')
    }
    // Teeth of the wall on top.
    for (let u = -Z + 1.4; u < Z - 1; u += 1.35) b.box(X - .3, TOP, u, X, TOP + 1.05, u + .75, 'plaster', c[0])
    b.box(X - .3, TOP, -Z, X, TOP + .45, Z, 'plaster', c[0])
    b.nest(X - 1, TOP, 3); b.nest(X - 1, TOP, -3)
  })
  // The arch, and the roof.
  b.slab(-X, -Z, X, Z, TOP, .4, 'plaster', '#d8c6a4'); b.spot(0, TOP, 0); b.spot(0, 0, 0)
  for (const s of [-1, 1]) { b.look(s * X - .02, 2.7, -G, s * X + .02, TOP - .4, G, 'plaster', c[1]); for (const v of [-1, 1]) b.look(s * X - .04, 2.2, v * G - .35, s * X + .04, 2.7, v * G + .35, 'plaster', c[1]) }
  b.take(-X, -Z, X, Z, 0, 3.4, 'house'); b.take(-X - 2, -1.3, X + 2, 1.3, 0, 2.5, 'way')
  F.half(() => { for (const v of [-1, 1]) if (b.free(m - 1.6, v * (F.SIDE - 3.4) - .4, m - .8, v * (F.SIDE - 3.4) + .4, 0, 4, .6)) palm(b, m - 1.2, v * (F.SIDE - 3.4)) })
  return m
}

// Down into the river bed and out again, or over it.
function wadi(b, F) {
  const { r } = b, W = between(r, 4.6, 5.8), S = F.SIDE, m = W + between(r, 2.6, 3.4), n = r() < .5 ? 3 : 2, u = () => between(r, -.1, .1), bridges = (n === 3 ? [-.62 + u(), u(), .62 + u()] : [-.4 + u() * 1.6, .36 + u() * 1.6]).map(t => t * S), firm = r() * 3 | 0, wide = n === 3 ? 1.1 : 1.5
  F.holes.push([-W, -S, W, S])
  b.box(-W, BED - .4, -S - .4, W, BED, S + .4, 'sand', '#d9c8a8'); b.take(-W - .3, -S, W + .3, S, -.4, 3, 'way')
  for (const s of [-1, 1]) for (let z = -S; z < S - .1; z += S / 4) { const k = between(b.q, 0, .18); b.box(Math.min(s * W, s * (W + .4)), BED - .4, z, Math.max(s * W, s * (W + .4)), -.02, z + S / 4, 'rock', '#c9ad84'); b.look(Math.min(s * (W - k), s * W), BED, z + .1, Math.max(s * (W - k), s * W), -.3 - b.q() * .5, z + S / 4 - .2, 'rock', '#bfa078') }
  for (const z of bridges) {
    // One of stone, the others of wood.
    const stone = n === 2 || z === bridges[firm]
    b.slab(-W - .3, z - wide, W + .3, z + wide, .05, .3, stone ? 'plaster' : 'planks', stone ? '#d8c6a4' : '#a88a62')
    for (const v of [-1, 1]) stone ? b.box(-W, .05, z + v * wide - .12, W, .6, z + v * wide + .12, 'plaster', '#c9ae88') : b.rail(-W, z + v * wide, W, z + v * wide, .05, WOOD)
    if (stone) for (const x of [-W * .34, W * .34]) b.box(x - .35, BED, z - wide + .1, x + .35, -.25, z + wide - .1, 'plaster', '#c9ae88')
    b.spot(0, .05, z)
  }
  // Steps along the bank, away from the bridges.
  const run = Math.round(-BED / .25) * .36
  F.half(() => {
    const l = [-S * .85, -S * .3, S * .2, S * .72].filter(z => bridges.every(u => z + run + 1.8 < u - wide - .3 || z - .6 > u + wide + .3)), at = l.length ? pick(b.r, l) : -S + .5
    for (const z of new Set([at, ...l.length > 1 ? [pick(b.r, l)] : []])) { b.stairs(W - .85, z, 's', BED, 0, 1.5, 'plaster', '#c9ae88'); b.slab(W - 1.6, z + run, W + .3, z + run + 1.4, 0, .3, 'plaster', '#c9ae88'); b.box(W - 1.6, BED, z + run + .1, W, -.3, z + run + 1.3, 'plaster', '#bfa078'); b.take(W - 2, z - 1.4, W + 1.4, z + run + 1.5, BED, 2, 'way'); b.take(W, z + run - .2, W + 1.6, z + run + 1.6, 0, 2, 'way') }
  })
  F.half(() => {
    cover(b, .6, -S + .3, W - 1.9, S - .3, { y: BED, l: [['stones', 4], ['jars', 1], ['crate', 1]], per: 26, gap: 1.6, most: 4, edge: false })
    b.spot(2, BED, -S * .5); b.spot(2, BED, S * .5); b.spot(W + 1.3, 0, 4)
  })
  return m
}

function ruins(b, F) {
  const { r } = b, m = between(r, 8.6, 10), S = F.SIDE, ink = pick(b.q, CLAY)
  F.half(() => {
    for (const v of b.r() < .5 ? [-1, 1] : [b.r() < .5 ? -1 : 1]) { const a = between(b.r, 2.6, 4.4), e = S - between(b.r, 4, 6), z1 = v < 0 ? -e : a, z2 = v < 0 ? -a : e, x1 = between(b.r, 1, 2), x2 = m - between(b.r, 2.6, 3.6); ruin(b, x1, z1, x2, z2, ink); b.take(x1, z1, x2, z2, 0, 3, 'house') }
    b.spot(m - 1.4, 0, 0); b.spot(3, 0, S - 2.2); b.spot(3, 0, -S + 2.2); b.spot(m - 2, 0, 6)
  })
  // A hill of rubble that one can stand on.
  const h = pick(r, [.9, 1.2])
  b.take(-2.9, -2.4, 2.9, 2.4, 0, 3)
  for (const [w, d, y] of [[2.7, 2.2, h * .5], [1.9, 1.5, h], [1.1, .8, h * 1.5]]) { b.box(-w, 0, -d, w, y, d, null, '', { step: true }); b.look(-w * 1.08, -.05, -d * 1.08, w * 1.08, y + .04, d * 1.08, 'scrap', '#cbb18c', { rock: 3 + w * 1000 | 0 }) }
  for (const [a, z] of [[-2, 1], [1.6, -1.2], [.4, 1.6]]) b.beam(a, .2, z, a + .9, 2.1, z - .5, .16, WOOD, .16, 'planks')
  b.spot(0, h * 1.5, 0)
  return m
}

// The wall around it, and more of the town behind that.
function round(b, F, inks) {
  const { q } = b, E = F.LONG + .4, S = F.SIDE + .4, h = 4.2
  for (const s of [-1, 1]) { b.look(s * (F.LONG + .8), -.6, -520, s * 520, -.02, 520, 'sand', '#f2e6d0', { far: true }); b.look(-F.LONG - .8, -.6, s * (F.SIDE + .8), F.LONG + .8, -.02, s * 520, 'sand', '#f2e6d0', { far: true }) }
  for (const [x1, z1, x2, z2] of [[-E, -S - .4, E, -S], [-E, S, E, S + .4], [-E, -S, -F.LONG, S], [F.LONG, -S, E, S]]) { b.box(x1, -2.7, z1, x2, h, z2, 'plaster', inks[0][0]); b.look(x1 - .08, h, z1 - .08, x2 + .08, h + .16, z2 + .08, 'plaster', inks[0][1]); b.box(x1, h, z1, x2, 40, z2, null, '', { thin: true, air: true }) }
  const block = (x, z, w, t, d) => {
    const c = pick(q, CLAY), n = Math.abs(z) > Math.abs(x) * .6
    b.look(x, 0, z, x + w, t, z + d, 'plaster', c[0]); b.look(x - .1, t, z - .1, x + w + .1, t + .5, z + d + .1, 'plaster', c[1])
    for (let y = 4.4; y < t - 1.4; y += 2.9) for (let u = .9; u < (n ? w : d) - 1.3; u += 2.3) { const v = q(); if (v < .2) continue; n ? b.look(x + u, y, z < 0 ? z + d : z - .03, x + u + .9, y + 1.3, z < 0 ? z + d + .03 : z, v < .5 ? 'planks' : 'dark', v < .5 ? '#6e7f78' : '#2a2622') : b.look(x < 0 ? x + w : x - .03, y, z + u, x < 0 ? x + w + .03 : x, y + 1.3, z + u + .9, v < .5 ? 'planks' : 'dark', v < .5 ? '#6e7f78' : '#2a2622') }
    if (q() < .3) { const X = x + w / 2, Z = z + d / 2, R = Math.min(w, d) * .36; for (let i = 0; i < 4; i++) { const a = i / 4 * 1.5, e = (i + 1) / 4 * 1.5; b.tube(X, t + .5 + Math.sin(a) * R, Z, X, t + .5 + Math.sin(e) * R, Z, Math.cos(a) * R, 'plaster', '#e4d8bf', { sides: 14, r2: Math.max(.03, Math.cos(e) * R), cap: false }) } }
    else if (q() < .5) { b.tube(x + 1.2, t + .5, z + 1.2, x + 1.2, t + 1.9, z + 1.2, .6, 'paint', '#4f6f86', { sides: 10 }) }
  }
  for (const s of [-1, 1]) for (let x = -56; x < 50; x += 9 + q() * 6) { const w = 7 + q() * 5, d = 7 + q() * 4; block(x, s > 0 ? S + 3 + q() * 8 : -S - 3 - q() * 8 - d, w, 5 + q() * 6.5, d) }
  for (const s of [-1, 1]) for (let z = -22; z < 20; z += 10 + q() * 4) { const w = 8 + q() * 4; block(s > 0 ? E + 5 + q() * 7 : -E - 5 - q() * 7 - w, z, w, 5 + q() * 6, 7 + q() * 3) }
  // A tall slim tower one can find the way by.
  const X = 17 * (q() < .5 ? 1 : -1), Z = -S - 16
  b.look(X - 1.7, 0, Z - 1.7, X + 1.7, 13, Z + 1.7, 'plaster', '#dcc6a0'); b.look(X - 2.1, 13, Z - 2.1, X + 2.1, 13.6, Z + 2.1, 'plaster', '#c9ae88'); b.look(X - 1.2, 13.6, Z - 1.2, X + 1.2, 18, Z + 1.2, 'plaster', '#dcc6a0'); b.tube(X, 18, Z, X, 21, Z, 1.5, 'plaster', '#7f9a90', { sides: 12, r2: .05 })
  for (let i = 0; i < 9; i++) { const s = q() < .5 ? -1 : 1; palm(b, -44 + i * 11 + q() * 4, s * (S + 1.7), 0) }
  for (const s of [-1, 1]) b.sign({ x: s * (F.LONG - .04), y: 2.9, z: 0, face: s < 0 ? 'e' : 'w', w: 3.4, h: .75, text: s < 0 ? 'BLUE' : 'RED', bg: s < 0 ? '#1f5c95' : '#98352a' })
}
