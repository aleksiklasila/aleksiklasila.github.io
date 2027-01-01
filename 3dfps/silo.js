// The missile base in the woods: a road through the middle and one along each
// fence, bunkers with roofs of concrete, tanks behind banks of earth. What the
// middle is changes with the kind:
//
//   silo    a missile in its shaft, a bridge around it, and tunnels under the road
//   pad     a rocket on its table over a trench, with a tower to climb
//   hall    the hall where they are put together, with walks along its walls
//   convoy  launchers on wheels, one of them with its load upright
//
// And with each seed: how long and wide it is, where the road runs, which building
// is where, how one gets onto it, and what is stored between them.
import { Build, DARK, GRAY, YELLOW } from './build.js'
import { house } from './house.js'
import { open, ends, web } from './lots.js'
import { cover, PROPS, pick, between, weigh, wheel, cabin, fir } from './props.js'

const TOP = 4, DEEP = -3.25, OLIVE = ['#98a27c', '#a3a585', '#889a7e'], PALE = '#d9dbd3', STONE = '#b4b6ac'
export const SILOS = {
  silo: { name: 'Shaft', middle: 'Shaft', make: shaft },
  pad: { name: 'Launch pad', middle: 'Rocket', off: 3.6, make: pad },
  hall: { name: 'Assembly hall', middle: 'Hall', off: 3, make: hall },
  convoy: { name: 'Convoy', middle: 'Launchers', make: convoy }
}

export function silo(r, q, plan) {
  const b = new Build(r, q), K = SILOS[plan], olive = pick(q, OLIVE)
  b.paints = [olive, '#8a8468', '#5d6a70']
  b.wash = 'concrete'
  const F = open(b, [37.5, 41], [18.5, 21.5]), { SIDE } = F
  const lanes = () => ({ shift: between(r, -2.8, 2.8), lane: between(r, 2.5, 4.2), edge: between(r, 3.3, 5.2) }), L = { 1: lanes(), [-1]: lanes() }
  F.olive = olive
  // Some of them stand nearer to one of the fences.
  const off = K.off ? pick(r, [-1, 1]) * Math.round(between(r, .6, K.off)) : 0
  let m; b.moved(0, off, () => { m = K.make(b, F) })
  // What the middle needs goes for both sides.
  if (F.road) for (const o of [L[1], L[-1]]) Object.assign(o, F.road)
  const roads = {}
  F.half(s => {
    roads[s] = web(b, F, m, s, {
      ...L[s], gap: between(b.r, 2.8, 4.4), only: !!F.road,
      make: c => lot(b, F, c),
      place: c => ground(b, F, c),
      link: (a, e, z) => { b.slab(a, z - .75, e, z + .75, TOP + .06, .12, 'grate', '#c9ced0'); for (const s of [-1, 1]) b.rail(a + .3, z + s * .75, e - .3, z + s * .75, TOP + .06) },
      over: (a, e, z1, z2) => { const z = (z1 + z2) / 2; if (b.q() < .6) for (const y of [2.9, 3.25]) b.tube(a - .2, y, z, e + .2, y, z, .13, 'paint', y > 3 ? '#8c5a44' : '#b9b7a6', { sides: 8 }) },
      // A gatehouse, or what hums behind a steel door.
      jut: (x1, z1, x2, z2, v) => { const z = v > 0 ? z1 : z2, x = (x1 + x2) / 2; b.box(x1, 0, z1, x2, 3.5, z2, 'concrete', STONE); b.look(x1 - .08, 3.5, z1 - .08, x2 + .08, 3.68, z2 + .08, 'concrete', '#8f9288'); b.look(x - .6, 0, z - .04, x + .6, 2.15, z + .04, 'steel', F.olive); b.look(x - .12, 2.35, z - .1, x + .12, 2.5, z + .1, 'glow', '#ffd9a0'); for (const u of [x1 + .4, x2 - 1.3]) b.look(u, 2.5, z - .03, u + .9, 3.1, z + .03, 'vent', GRAY); b.look(x1 + .1, .25, z - .02, x - .75, .6, z + .02, 'hazard'); b.look(x + .75, .25, z - .02, x2 - .1, .6, z + .02, 'hazard') }
    })
    // Lines on the road.
    for (const { x1, x2, z, w } of roads[s]) {
      for (let x = x1 + 1; x < x2 - 1.5; x += 3.4) if (!F.cut || x + 1.7 < F.cut[0] || x > F.cut[1]) b.look(x, 0, z - .09, x + 1.7, .012, z + .09, 'paint', '#d8d2b0')
      for (const v of [-1, 1]) b.look(x1, 0, z + v * (w - .35) - .06, x2, .012, z + v * (w - .35) + .06, 'paint', '#c9c8bc')
    }
  })
  // Concrete where they drive, and the floor of the woods everywhere else.
  const hard = [...F.floors || [], [-m, -SIDE - .4, m, SIDE + .4]]
  F.half(s => { for (const { x1, x2, z, w } of roads[s]) hard.push(b.area(x1, z - w, x2, z + w)) })
  for (const h of hard) b.slab(...h, 0, .5, 'concrete', '#a9aca2', F.holes)
  b.slab(-F.LONG, -SIDE - .4, F.LONG, SIDE + .4, 0, .5, 'dirt', '#a3ad84', [...F.holes, ...hard])
  ends(b, F.half, { ...F, high: (x, z, along) => { const [w, d] = along === 'x' ? [3, 1.1] : [1.1, 3]; b.box(x - w, 0, z - d, x + w, 2.9, z + d, 'concrete', STONE); b.look(x - w - .06, 2.9, z - d - .06, x + w + .06, 3.05, z + d + .06, 'concrete', '#8f9288'); for (const s of [-1, 1]) along === 'x' ? b.look(x - w + .1, .25, z + s * (d + .01) - .01, x + w - .1, .65, z + s * (d + .01) + .01, 'hazard') : b.look(x + s * (w + .01) - .01, .25, z - d + .1, x + s * (w + .01) + .01, .65, z + d - .1, 'hazard') } })
  F.half(s => {
    const { edge } = L[s], l = [['bags', 4], ['barrier', 4], ['crates', 2], ['barrels', 2], ['crate', 2], ['block', 2], ['reel', 1]]
    for (const { x1, x2, z, w } of roads[s]) cover(b, x1 + .3, z - w, x2 - .4, z + w, { l, per: 25, gap: 1.35, most: 5 })
    for (const v of [-1, 1]) cover(b, m + .3, v < 0 ? -SIDE + .1 : SIDE - edge, F.LONG - 9.4, v < 0 ? -SIDE + edge : SIDE - .1, { l, per: 27, gap: 1.35, most: 5 })
    cover(b, F.LONG - 9.2, -SIDE + .3, F.LONG - 4.6, SIDE - .3, { l: [['fork', 2], ['crates', 3], ['bags', 3], ['barrels', 1]], per: 40, gap: 1.5, most: 4, sure: true })
  })
  round(b, F)
  return { b, sea: -30, drowned: -20, plan: { turn: F.turn, middle: { name: K.middle, m } }, form: F.forms.join('/'), starts: F.starts, indoors: .46, levels: plan === 'silo' ? [DEEP, 0, TOP] : [0, TOP], long: F.LONG, wide: SIDE + .5, middle: { name: K.middle, x: 6, z: 7 } }
}

// ---- between the roads
function lot(b, F, { x1, z1, x2, z2, v, col, roof, over }) {
  const { r } = b, first = !col, kind = roof || first && r() < .55 ? 'bunker' : weigh(r, [['bunker', 5], ['tanks', 2], ['banks', 3], ['grove', 2]])
  if (kind === 'bunker') return bunker(b, F, x1, z1, x2, z2, v, first, over)
  kind === 'tanks' ? tanks(b, x1, z1, x2, z2) : kind === 'grove' ? grove(b, x1, z1, x2, z2) : banks(b, F, x1, z1, x2, z2)
  b.spot((x1 + x2) / 2, 0, (z1 + z2) / 2)
  return null
}

function bunker(b, F, x1, z1, x2, z2, v, first, over = between(b.r, z1 + 2.6, z2 - 2.6)) {
  const { r, q } = b, inner = r() < .45, near = v < 0 ? 's' : 'n', back = v < 0 ? 'n' : 's', gaps = [[first ? 'e' : 'w', over - .75, over + .75]], busy = {}, X = (x1 + x2) / 2
  const up = first ? 'w' : 'e', lz = between(r, z1 + 1.4, z2 - 1.4), ladder = !inner || r() < .3, stone = r() < .6
  if (ladder) { gaps.push([up, lz - .6, lz + .6]); busy[up] = [[lz - 1, lz + 1]]; b.ladder(up === 'w' ? x1 - .5 : x2 + .5, lz, up === 'w' ? 'e' : 'w', 0, TOP) }
  b.take(x1, z1, x2, z2, 0, 3.4, 'house'); (F.floors ??= []).push(b.area(x1, z1, x2, z2))
  const o = house(b, { x1, z1, x2, z2, h: TOP - .4, m: stone ? 'concrete' : 'corr', c: stone ? STONE : F.olive, c2: stone ? '#9da196' : '#b9b9a8', roofM: 'concrete', roofC: '#a4a79c', inner, doors: { [near]: [X, null], [back]: [null], [first ? 'e' : 'w']: [null], ...!ladder && { [up]: [null] } }, busy, gaps, windows: .5, deep: 1, kinds: pick(r, [['control', 'power'], ['store', 'bunks'], ['pumps', 'store', 'lockers'], ['control', 'mess', 'bunks']]), edge: pick(r, ['low', 'low', 'rail', 'high']) })
  // Its foot, a stripe, and what the number of it is.
  for (const [z, s] of [[z1, -1], [z2, 1]]) {
    const cuts = (o.doors[s < 0 ? 'n' : 's'] || []).map(d => [d - 1.35, d + 1.35]).sort((p, t) => p[0] - t[0])
    let a = x1
    for (const [p, e] of [...cuts, [x2, x2]]) { if (p - a > .2) b.look(a, 0, z - .05, p, .42, z + .05, 'concrete', '#7f837a'); a = e }
    for (const d of o.doors[s < 0 ? 'n' : 's'] || []) { b.look(d - 1.3, 2.62, Math.min(z, z + s * .7), d + 1.3, 2.74, Math.max(z, z + s * .7), 'concrete', '#8f9288'); b.look(d - .12, 2.8, Math.min(z, z + s * .16), d + .12, 2.96, Math.max(z, z + s * .16), 'glow', '#ffd9a0') }
  }
  b.spot(X, TOP, (z1 + z2) / 2); b.nest(X, TOP, v < 0 ? z2 - 1.2 : z1 + 1.2)
  cover(b, x1 + .4, z1 + .4, x2 - .4, z2 - .4, { y: TOP, l: [['bags', 4], ['crate', 2], ['machine', 1], ['barrels', 1]], per: 30, gap: 1.3, most: 3 })
  // On the roof: a mast, a dish, or air for the rooms below.
  if (!o.inner) for (let i = 0; i < 12; i++) { const x = between(q, x1 + 1.2, x2 - 1.2), z = between(q, z1 + 1.2, z2 - 1.2); if (!b.free(x - .8, z - .8, x + .8, z + .8, TOP, TOP + 2, .8)) continue; b.take(x - .8, z - .8, x + .8, z + .8, TOP, TOP + 2); q() < .5 ? mast(b, x, z, TOP) : dish(b, x, z, TOP); break }
  return { over }
}

// A piece of the woods that was left: trunks, and what was felled of it.
function grove(b, x1, z1, x2, z2) {
  const { r, q } = b, n = Math.round((x2 - x1) * (z2 - z1) / 9)
  b.look(x1, 0, z1, x2, .015, z2, 'grass', '#8f9c6a')
  for (let i = 0; i < 3; i++) { const t = r() < .5, l = between(r, 1.6, 2.4), w = t ? .55 : l, d = t ? l : .55, x = between(r, x1 + w + .4, x2 - w - .4), z = between(r, z1 + d + .4, z2 - d - .4); if (!b.free(x - w, z - d, x + w, z + d, 0, 2, 1.1)) continue; b.box(x - w, 0, z - d, x + w, .95, z + d, null, ''); for (const [k, y] of [[-.3, .27], [.3, .27], [0, .74]]) t ? b.tube(x + k, y, z - l, x + k, y, z + l, .28, 'planks', '#7a5f43', { sides: 9 }) : b.tube(x - l, y, z + k, x + l, y, z + k, .28, 'planks', '#7a5f43', { sides: 9 }); b.take(x - w, z - d, x + w, z + d, 0, 1) }
  for (let i = 0, k = 0; i < 60 && k < n; i++) { const x = between(r, x1 + .5, x2 - .5), z = between(r, z1 + .5, z2 - .5); if (!b.free(x - .25, z - .25, x + .25, z + .25, 0, 3, 1.05)) continue; k++; b.box(x - .24, 0, z - .24, x + .24, 4, z + .24); const h = 8 + q() * 5; fir(b, x, z, h, 7, { low: 2.3 / h }); b.take(x - .25, z - .25, x + .25, z + .25, 0, 3) }
}

// Open ground: where a helicopter comes down, where they stand in rows, or a pit in
// front of it all with what they dug out.
function ground(b, F, { x1, z1, x2, z2 }) {
  const { r, q } = b, X = (x1 + x2) / 2, Z = (z1 + z2) / 2, w = x2 - x1, d = z2 - z1, what = pick(r, ['pad', 'flag', 'store'])
  if (what === 'pad') {
    const R = Math.min(w, d) / 2 - .5
    b.look(X - R, 0, Z - R, X + R, .012, Z + R, 'concrete', '#6f736b'); for (const s of [-1, 1]) { b.look(X + s * R * .35 - .14, .012, Z - R * .5, X + s * R * .35 + .14, .022, Z + R * .5, 'paint', '#d8d2b0'); for (const u of [-1, 1]) b.look(X + s * R - .12, 0, Z + u * R - .12, X + s * R + .12, .2, Z + u * R + .12, 'glow', '#ffcf7a') } b.look(X - R * .35, .012, Z - .14, X + R * .35, .022, Z + .14, 'paint', '#d8d2b0')
    for (const s of [-1, 1]) { const x = X + s * (w / 2 - 1.2), z = Z - s * (d / 2 - 1.2); PROPS.bags[3](b, q, x, 0, z, r() < .5); b.take(x - 1, z - 1, x + 1, z + 1, 0, 1.2) }
  } else if (what === 'flag') {
    b.box(X - .9, 0, Z - .9, X + .9, .35, Z + .9, 'concrete', STONE, { step: true }); b.box(X - .5, .35, Z - .5, X + .5, 1.3, Z + .5, 'concrete', '#a4a79c'); b.tube(X, 1.3, Z, X, 8, Z, .07, 'steel', GRAY, { sides: 8 }); for (let i = 0; i < 5; i++) b.beam(X + .1 + i * .4, 7.1 - i * .03, Z + (i % 2) * .12, X + .5 + i * .4, 7.07 - i * .03, Z + ((i + 1) % 2) * .12, .02, '#a8452f', 1.3, 'cloth'); b.take(X - 1, Z - 1, X + 1, Z + 1, 0, 2)
  } else if (w > 8.6 && d > 4) { b.moved(X, Z + (r() < .5 ? .14 : -.14) * d, () => { launcher(b, F, false, 4); b.take(-4.2, -1.4, 4.2, 1.4, 0, 3) }) }
  cover(b, x1 + .3, z1 + .3, x2 - .3, z2 - .3, { l: [['crates', 3], ['bags', 3], ['barrier', 2], ['barrels', 2], ['reel', 1]], per: 22, gap: 1.35, most: 5, edge: false })
  b.spot(x1 + 1.5, 0, Z); b.spot(x2 - 1.5, 0, Z)
}

// Fuel in tanks, in a basin with a low wall.
function tanks(b, x1, z1, x2, z2) {
  const { r, q } = b, w = x2 - x1, d = z2 - z1, X = w > d, n = Math.max(w, d) > 10 ? 2 : 1, R = Math.min(2, (Math.min(w, d) - 4.4) / 2), H = between(q, 3.8, 5), c = pick(q, [PALE, '#c9c7b4', '#aeb6b4'])
  b.take(x1, z1, x2, z2, 0, 3, 'house')
  for (let i = 0; i < n; i++) {
    const t = (i + .5) / n, x = X ? x1 + w * t : (x1 + x2) / 2, z = X ? (z1 + z2) / 2 : z1 + d * t
    b.tube(x, .25, z, x, H, z, R, 'panel', c, { solid: true, sides: 22 }); b.tube(x, 0, z, x, .3, z, R + .3, 'concrete', '#8f9288', { sides: 22 }); b.tube(x, H, z, x, H + .5, z, R, 'panel', c, { sides: 22, r2: .3 })
    for (const y of [1.3, 2.5]) b.tube(x, y, z, x, y + .1, z, R + .03, 'steel', GRAY, { sides: 22 })
    b.tube(x, H * .62, z, x, H * .62 + .5, z, R + .015, 'paint', '#a8452f', { sides: 22 })
  }
  const W = .28, h = 1.05
  const low = (along, at, lo, hi) => { const g = between(r, lo + 1, hi - 2.8); for (const [p, e] of [[lo, g], [g + 1.9, hi]]) if (e > p) along === 'x' ? b.box(p, 0, at - W / 2, e, h, at + W / 2, 'concrete', STONE) : b.box(at - W / 2, 0, p, at + W / 2, h, e, 'concrete', STONE) }
  low('x', z1 + W / 2, x1, x2); low('x', z2 - W / 2, x1, x2); low('z', x1 + W / 2, z1 + W, z2 - W); low('z', x2 - W / 2, z1 + W, z2 - W)
}

// Earth in front of what may blow up: a truck, a shed of canvas, or crates.
function banks(b, F, x1, z1, x2, z2) {
  const { r, q } = b, X = (x1 + x2) / 2, Z = (z1 + z2) / 2, h = 2.35, T = 1.5, side = r() < .5
  b.take(x1, z1, x2, z2, 0, 3, 'house')
  const bank = (a, c, e, g) => { if (e - a < .3 || g - c < .3) return; b.box(a, 0, c, e, h, g)
    // Baskets of wire and cloth, filled with earth, in two layers.
    const X = e - a > g - c, l = X ? e - a : g - c, n = Math.max(1, Math.round(l / 1.25)), see = (y1, y2, k, m, c0, u, v) => X ? b.look(a + u, y1, c + k, a + v, y2, g - k, m, c0) : b.look(a + k, y1, c + u, e - k, y2, c + v, m, c0)
    for (const [y1, y2, k] of [[0, h * .52, 0], [h * .52, h, .22]]) for (let i = 0; i < n; i++) {
      const u = i * l / n, v = u + l / n, t = .02 + q() * .06
      see(y1, y2 - .04, k + t, 'cloth', pick(q, ['#c4b48c', '#b9a981', '#cdbf98']), u + .03, v - .03); see(y1, y2, k, 'steel', '#8f8a78', u - .02, u + .02); see(y2 - .07, y2 - .04, k, 'steel', '#8f8a78', u, v); see(y1 + (y2 - y1) * .5, y1 + (y2 - y1) * .5 + .03, k, 'steel', '#8f8a78', u, v); see(y2 - .05, y2 + .02 + q() * .05, k + .08, 'dirt', '#d8c8a4', u + .06, v - .06)
    }
  }
  const g = between(r, 2, 2.7), p = between(r, x1 + T + 1, x2 - T - 1 - g)
  // Two long banks with a gap each, and one short one.
  for (const [a, e] of [[z1, z1 + T], [z2 - T, z2]]) { const t = a === z1 ? p : x1 + x2 - p - g; bank(x1, a, t, e); bank(t + g, a, x2, e) }
  if (z2 - z1 > 8.4) bank(side ? x1 : x2 - T, z1 + T + 1.7, side ? x1 + T : x2, z2 - T - 1.7)
  const what = weigh(r, [['truck', 3], ['tent', 3], ['crates', 2]])
  if (what === 'truck' && x2 - x1 > 9.5 && z2 - z1 > 7.4) { b.moved(X, Z, () => launcher(b, F, false, 4)); b.take(X - 4.2, Z - 1.4, X + 4.2, Z + 1.4, 0, 3) }
  else if (what === 'tent' && z2 - z1 > 7) tent(b, F, X, Z)
  else cover(b, x1 + T + .5, z1 + T + .3, x2 - T - .5, z2 - T - .3, { l: [['crates', 4], ['crate', 2], ['barrels', 2], ['pallets', 1]], per: 18, gap: 1.4, most: 4 })
}
function tent(b, F, x, z) {
  const c = F.olive, w = 2.7, d = 1.75
  for (const s of [-1, 1]) for (const u of [-w, 0, w]) b.box(x + u - .05, 0, z + s * d - .05, x + u + .05, 2.1, z + s * d + .05, 'steel', DARK)
  for (const s of [-1, 1]) b.beam(x - w - .2, 2.45, z + s * d * .52, x + w + .2, 2.45, z + s * d * .52, .02, c)
  for (let i = 0; i < 6; i++) { const u = x - w - .1 + (i + .5) * (2 * w + .2) / 6; for (const s of [-1, 1]) b.beam(u, 2.9, z, u, 2.12, z + s * (d + .25), (2 * w + .2) / 6 + .01, i % 2 ? c : '#7d7a5c', .04, 'cloth') }
  b.box(x - 1.4, 0, z - .5, x + .2, .8, z + .5, 'planks', '#8d7a5a'); b.crate(x + 1.5, 0, z + .4, 1); b.crate(x + 1.45, 1, z + .4, .6)
  b.take(x - w - .2, z - d - .2, x + w + .2, z + d + .2, 0, 3)
}

// A launcher on wheels along x, l half as long. up: its missile stands.
function launcher(b, F, up, l = 5.6) {
  const c = F.olive, n = l > 5 ? 4 : 3
  b.box(-l, .75, -1.2, l, 1.15, 1.2, 'steel', DARK); b.box(l - 2.1, 1.15, -1.25, l, 2.75, 1.25, 'paint', c); b.look(l, 1.85, -1.05, l + .03, 2.55, 1.05, 'dark', '#20282b'); for (const v of [-1.27, 1.24]) b.look(l - 1.2, 1.85, v, l - .35, 2.5, v + .03, 'dark', '#20282b')
  cabin(b, l - 2.1, l, 1.12, 2.75, 1.25, 1, c)
  for (let i = 0; i < n; i++) { const x = -l + .8 + i * (2 * l - 1.8) / (n - 1); for (const v of [-1, 1]) { wheel(b, x, .55, v * 1.28, .17, .55, c) } }
  for (const v of [-1, 1]) b.look(-l + .1, 1.1, v * 1.2 - .16, l - 2.2, 1.22, v * 1.2 + .16, 'paint', c)
  // One can crawl under it, but not walk.
  b.box(-l, 0, -1.2, l, .75, 1.2, null, '', { thin: true })
  if (up) {
    b.box(-l + .1, 1.15, -.9, -l + 1.8, 1.9, .9, 'steel', c); rocket(b, -l + .9, 0, 1.9, 8.6, .55)
    for (const v of [-.75, .75]) b.beam(-l + 2, 1.6, v, -l + 1.4, 6.6, v, .16, c); for (const y of [3, 4.6, 6.2]) b.look(-l + 1.35, y, -.8, -l + 1.6, y + .14, .8, 'steel', DARK)
    b.box(-l + 2.2, 1.15, -.8, l - 2.4, 1.6, .8, 'panel', '#8a8f86')
  } else { b.box(-l, 1.15, -.75, l - 2.3, 2.5, .75, null, ''); b.tube(-l - .1, 1.85, 0, l - 2.9, 1.85, 0, .62, 'paint', PALE, { sides: 16 }); b.tube(l - 2.9, 1.85, 0, l - 2.2, 1.85, 0, .62, 'paint', '#a8452f', { sides: 16, r2: .3 }); for (const x of [-l + .8, 0]) b.look(x - .15, 1.15, -.85, x + .15, 1.9, .85, 'steel', c) }
}
// h high from y, r thick.
function rocket(b, x, z, y, h, r) {
  const at = (a, e, r1, r2, c, sides = 18) => b.tube(x, y + a, z, x, y + e, z, r1, 'paint', c, { sides, r2, cap: false })
  at(0, h * .07, r * .62, r * .9, '#4a4f52'); at(h * .07, h * .5, r, r, PALE); at(h * .5, h * .53, r * 1.02, r * 1.02, '#33383b'); at(h * .53, h * .7, r, r, PALE); at(h * .7, h * .75, r, r * .8, '#a8452f'); at(h * .75, h * .86, r * .8, r * .72, PALE); at(h * .86, h * .95, r * .72, r * .34, '#a8452f'); at(h * .95, h, r * .34, .02, '#33383b')
  for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { b.look(x + Math.min(u * r, u * r * 1.8) - (u ? 0 : .05), y + h * .05, z + Math.min(v * r, v * r * 1.8) - (v ? 0 : .05), x + Math.max(u * r, u * r * 1.8) + (u ? 0 : .05), y + h * .16, z + Math.max(v * r, v * r * 1.8) + (v ? 0 : .05), 'paint', '#a8452f'); b.look(x + u * r - .06, y + h * .2, z + v * r - .06, x + u * r + .06, y + h * .66, z + v * r + .06, 'steel', '#9aa09c') }
  for (const [p, t] of [[.95, .38], [.38, .95], [.74, .74]]) for (const [from, to, w] of [[0, .72, 1], [.72, .86, .78], [.86, .95, .5]]) b.box(x - r * p * w, y + h * from, z - r * t * w, x + r * p * w, y + h * to, z + r * t * w)
}
function mast(b, x, z, y) { b.box(x - .12, y, z - .12, x + .12, y + 2, z + .12); const h = 5.5; for (const [u, v] of [[-.3, -.2], [.3, -.2], [0, .3]]) b.beam(x + u, y, z + v, x + u * .2, y + h, z + v * .2, .06, '#b9b4a2'); for (let i = 0; i < 7; i++) { const t = 1 - i / 7 * .8, Y = y + .4 + i * .72; b.beam(x - .3 * t, Y, z - .2 * t, x + .3 * t, Y + .3, z - .2 * t, .035, '#a8452f'); b.beam(x + .3 * t, Y, z - .2 * t, x, Y + .3, z + .3 * t, .035, '#a8452f') } b.tube(x, y + h, z, x, y + h + 1.4, z, .025, 'steel', DARK, { sides: 5 }); b.look(x - .08, y + h + 1.4, z - .08, x + .08, y + h + 1.55, z + .08, 'glow', '#ff5a40') }
// Above the heads, also of those who stand on its box.
function dish(b, x, z, y) { b.box(x - .4, y, z - .4, x + .4, y + .8, z + .4, 'panel', '#a9aca2'); const h = y + 3.5, a = b.q() * 6.28, c = Math.cos(a) * .75, s = Math.sin(a) * .75; b.tube(x, y + .8, z, x, h - .1, z, .1, 'steel', DARK, { sides: 8 }); b.tube(x, h, z, x + c * .45, h + .35, z + s * .45, .15, 'paint', PALE, { sides: 18, r2: 1.05, cap: false }); b.tube(x + c * .42, h + .33, z + s * .42, x + c * .46, h + .36, z + s * .46, 1, 'paint', '#c2c4ba', { sides: 18 }); b.beam(x + c * .4, h + .3, z + s * .4, x + c * 1.4, h + 1, z + s * 1.4, .05, DARK) }

// ---- the middle
// The missile in its shaft. Over it, down to it, and to it from below.
function shaft(b, F) {
  const { r } = b, P = between(r, 6.2, 6.9), Q = 6.6, m = P + between(r, 2.4, 3.2), end = m + between(r, 9, 11.5), w = 1.35
  // The tunnel comes up in the road, so that has to be wide, and lie on that side.
  F.road = { shift: -between(r, 2, 2.6), lane: between(r, 3.9, 4.3) }
  const at = F.road.shift - 1.5 + w * .5, lo = end - 13 * .36
  F.holes.push([-P, -Q, P, Q])
  b.box(-P, DEEP - .4, -Q, P, DEEP, Q, 'concrete', '#8f9288')
  for (const s of [-1, 1]) b.box(-P, DEEP - .4, s * (Q + .2) - .2, P, -.02, s * (Q + .2) + .2, 'concrete', '#a4a79c')
  // Rails along the sides without stairs.
  for (const s of F.turn ? [] : [-F.k]) b.rail(-P, s * (Q + .05), P, s * (Q + .05), 0)
  // One comes up out of the shaft by stairs along its wall, one by the tunnel. Often a
  // team has only one of the two, seldom each has both.
  const under = r() < .5 ? 1 : -1, both = r(), tunnel = t => both < .3 || t === under, stairs = t => both < .15 || t !== under
  F.cut = [lo, end]
  F.half(t => {
    // The walls of it, with the mouth of the tunnel.
    const c = ['concrete', '#a4a79c']
    if (tunnel(t)) {
      b.box(P, DEEP - .4, -Q - .4, P + .4, -.02, at - w, ...c); b.box(P, DEEP - .4, at + w, P + .4, -.02, Q + .4, ...c)
      b.look(P - .06, DEEP, at - w - .3, P + .02, -.5, at - w, 'hazard'); b.look(P - .06, DEEP, at + w, P + .02, -.5, at + w + .3, 'hazard')
      // The tunnel, and the way up out of it.
      b.box(P, DEEP - .4, at - w - .3, end + .3, DEEP, at + w + .3, 'concrete', '#80837a')
      for (const s of [-1, 1]) { const z = at + s * (w + .15); b.box(P + .4, DEEP, z - .15, end + .3, -.02, z + .15, ...c); b.tube(P + .4, -.95, at + s * (w - .16), lo, -.95, at + s * (w - .16), .1, 'paint', s < 0 ? '#a8452f' : '#b9b7a6', { sides: 8 }) }
      b.box(end, DEEP, at - w, end + .3, -.02, at + w, ...c)
      b.stairs(lo, at, 'e', DEEP, 0, w * 2 - .1, 'grate', '#c9ced0'); F.holes.push(b.area(lo + .3, at - w, end, at + w)); b.take(lo - 1.5, at - w, end + 1.8, at + w, DEEP, 2, 'way')
      for (const s of [-1, 1]) b.rail(lo + .3, at + s * w, end, at + s * w, 0); b.rail(lo + .3, at - w, lo + .3, at + w, 0)
      b.lamp(P + 1.6, -.5, at, 1); b.lamp((P + lo) / 2 + .8, -.5, at, 1); b.spot(P + 2, DEEP, at); b.spot(lo - .8, DEEP, at)
    } else b.box(P, DEEP - .4, -Q - .4, P + .4, -.02, Q + .4, ...c)
    // Out of the shaft along its wall.
    if (stairs(t)) {
      const x0 = P - 1.3 - 13 * .36
      b.stairs(x0, Q - .85, 'e', DEEP, 0, 1.6); b.slab(P - 1.3, Q - 1.7, P + .4, Q, 0, .25, 'grate', '#c9ced0'); b.take(x0 - 1.5, Q - 1.8, P, Q, DEEP, 2, 'way'); b.take(P, Q - 1.4, P + 1.6, Q + .2, 0, 2, 'way')
    }
    // The bridge around the missile, and rails where one could fall.
    b.slab(0, -2.5, P + .3, 2.5, .02, .2, 'grate', '#c9ced0', [[-1.5, -1.5, 1.5, 1.5]])
    for (const v of [-2.5, 2.5]) b.rail(0, v, P, v, .02); b.rail(0, -1.5, 1.5, -1.5, .02); b.rail(0, 1.5, 1.5, 1.5, .02); b.rail(1.5, -1.5, 1.5, 1.5, .02)
    b.rail(P + .05, -Q, P + .05, -2.5, 0); b.rail(P + .05, 2.5, P + .05, stairs(t) ? Q - 1.75 : Q, 0); if (F.turn) b.rail(-P, -Q - .05, P, -Q - .05, 0); else b.rail(0, Q + .05, P, Q + .05, 0); if (stairs(t)) b.rail(P - 1.3, Q - 1.7, P, Q - 1.7, 0)
    b.take(-1, -2.5, P + 2, -1.5, 0, 2, 'way'); b.take(-1, 1.5, P + 2, 2.5, 0, 2, 'way')
    for (const v of [-2.4, 2.4]) b.tube(P * .55, DEEP, v, P * .55, -.18, v, .12, 'steel', DARK, { sides: 8 })
    // The lid, slid aside on its rails: the best cover there is here.
    const Z = Q + 1.9
    b.box(-P + 1, .15, Z - 1.1, P - 1, 1.1, Z + 1.1, 'concrete', STONE); b.look(-P + .95, .4, Z - 1.13, P - .95, .75, Z + 1.13, 'hazard'); for (const u of [-P + 1.6, P - 1.6]) b.look(u - .1, 0, Q + .3, u + .1, .15, Z + 1.6, 'steel', GRAY)
    b.take(-P + .8, Z - 1.3, P - .8, Z + 1.3, 0, 2)
    b.spot(P + 1.4, 0, 0); b.spot(2.4, .02, 2); b.spot(2.5, DEEP, -4.4); b.spot(P - 2, DEEP, 3)
    b.box(1.6, DEEP, -Q + .5, 3.4, DEEP + 1.5, -Q + 1.5, 'panel', F.olive)
  })
  rocket(b, 0, 0, DEEP + .5, 10.5, .98); b.tube(0, DEEP, 0, 0, DEEP + .55, 0, 1.35, 'steel', '#6d7375', { solid: true, sides: 16 })
  return m
}

// The rocket on its table, and the tower beside it.
function pad(b, F) {
  const { r } = b, R = between(r, 3.1, 3.7), T = -2, Z = between(r, 6.4, 7.6), W = 2, run = 8 * .36, m = R + between(r, 5.4, 6.6), c = pick(b.q, [YELLOW, '#b5533c', '#7f8f94'])
  // A trench for the fire, with steps down at both ends.
  F.holes.push(b.area(-W, -Z, W, Z)); b.box(-W, T - .4, -Z, W, T, Z, 'concrete', '#5f6058')
  // Stairs up to the ring, or a ladder: quicker, and nothing to hide behind. Who has
  // that has a wall on the way there.
  const quick = r() < .6 ? r() < .5 ? 1 : -1 : 0
  F.half(t => {
    b.box(W, T - .4, -Z - .3, W + .3, -.02, Z + .3, 'concrete', '#7b7d74'); b.box(-W, T - .4, Z, W, -.02, Z + .3, 'concrete', '#7b7d74')
    b.stairs(0, Z - run, 's', T, 0, W * 2, 'concrete', '#8f9288'); b.take(-W, Z - run - 1.2, W, Z + 1.4, T, 2, 'way')
    b.rail(W + .05, 1.7, W + .05, Z - 1, 0); b.rail(W + .05, -Z + 1, W + .05, -1.7, 0)
    // Four legs, and stairs up to the ring.
    for (const v of [-R, R]) { b.box(R - .25, 0, v - .25, R + .25, TOP - .3, v + .25, 'steel', c); b.beam(R, .4, v * .92, R, TOP - .4, -v * .2, .14, c); b.beam(R, TOP, v, R * .9, TOP + 1.1, v, .1, c) }
    const z = -R + 1, s = R + 16 * .36
    if (t === quick) {
      b.ladder(R + .53, z, 'w', 0, TOP); b.take(R, z - 1, R + 2, z + 1, 0, TOP + 2, 'way')
      const x = R + between(b.r, 3.2, 4), v = z + between(b.r, -1, 1.5); b.box(x - .3, 0, v - 1.8, x + .3, 2.5, v + 1.8, 'concrete', STONE); b.look(x - .5, 0, v - 1.86, x + .5, .3, v + 1.86, 'concrete', '#8f9288'); b.take(x - .5, v - 1.8, x + .5, v + 1.8, 0, 3)
    } else { b.stairs(s, z, 'w', 0, TOP, 1.7); b.take(R, z - 1, s + 1.6, z + 1, 0, TOP + 2, 'way') }
    for (const v of [z - .85, z + .85]) b.look(R, TOP, v - .02, R + .1, TOP + .9, v + .02, 'steel', c)
    b.rail(R, z + .9, R, R, TOP); b.rail(-R, R, R, R, TOP); b.rail(0, 1.5, 1.5, 1.5, TOP); b.rail(0, -1.5, 1.5, -1.5, TOP); b.rail(1.5, -1.5, 1.5, 1.5, TOP)
    b.spot(2.3, TOP, 2.3); b.nest(R - .7, TOP, 0); b.spot(R + 2, 0, R + 2); b.spot(0, T, Z - run - 1.2); b.spot(R + 1.4, 0, -R - 2)
    // Hoses and a pump, for cover beside it.
    b.box(R + 1.2, 0, R - .6, R + 3.2, 1.5, R + .8, 'panel', '#8f9a94'); b.take(R + 1, R - .8, R + 3.4, R + 1, 0, 2); b.tube(R + 1.3, 1.1, R, 1, 1.2, .5, .1, 'cloth', '#3a3f3f', { sides: 7 })
  })
  b.slab(-R, -R, R, R, TOP, .3, 'grate', '#c9ced0', [[-1.5, -1.5, 1.5, 1.5]])
  b.slab(-W - .3, -1.7, W + .3, 1.7, .3, .32, 'concrete', '#8f9288', [[-.7, -.7, .7, .7]]); b.take(-R, -R, R, R, 0, 1.5)
  for (const [u, v] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) b.box(u * 1.1 - .2, .3, v * 1.1 - .2, u * 1.1 + .2, 1.2, v * 1.1 + .2, 'steel', DARK)
  rocket(b, 0, 0, 1.2, 14.5, 1)
  // The tower goes on up, only to be looked at.
  const s = r() < .5 ? 1 : -1, H = 14
  for (const u of [-1, 1]) for (const k of [0, 1]) b.beam(u * 1.1, TOP, s * (R - .2 - k * 1.3 + (k ? .3 : 0)), u * 1.1, H, s * (R - .2 - k * 1), .16, c)
  for (let y = TOP + 2.4; y < H; y += 2.4) { b.look(-1.2, y, Math.min(s * (R - 1.3), s * (R - .1)), 1.2, y + .1, Math.max(s * (R - 1.3), s * (R - .1)), 'grate', '#c9ced0'); b.beam(-1.1, y - 2.3, s * (R - .2), 1.1, y, s * (R - .2), .08, c); b.beam(1.1, y - 2.3, s * (R - 1.2), -1.1, y, s * (R - 1.2), .08, c) }
  for (const y of [7.4, 11.2]) b.look(-.3, y, Math.min(s * .9, s * R), .3, y + .3, Math.max(s * .9, s * R), 'steel', c)
  return m
}

// A hall to walk through, with a missile lying in it and a walk along each wall.
function hall(b, F) {
  const { r } = b, X = between(r, 8.2, 9.6), Z = between(r, 6.8, 7.8), H = 7, m = X + between(r, 2.8, 3.6), wide = between(r, 2.2, 2.8), c = F.olive, up = r() < .5 ? 1 : -1
  b.take(-X, -Z, X, Z, 0, 6, 'house')
  // A walk along each wall, or one alone. Who has none has more doors.
  const low = r() < .6 ? r() < .5 ? 1 : -1 : 0
  F.half(t => {
    const d = between(b.r, -X + 2, t === low ? -2 : X - 4), e = between(b.r, 1, X - 4), doors = [[d, d + 1.8, 0, 2.4], ...t === low ? [[e, e + 1.8, 0, 2.4]] : []]
    b.wall('z', X - .15, -Z, Z, 0, H, 'corr', c, [[-wide, wide, 0, 4.4]], .3); b.take(X - 2, -wide, X + 2, wide, 0, 3, 'way')
    b.wall('x', Z - .15, -X + .3, X - .3, 0, H, 'corr', c, doors, .3); for (const [a, c] of doors) b.take(a, Z - 1.4, c, Z + 1.4, 0, 2.3, 'way')
    for (const v of [-1, 1]) b.look(X - .02, 0, v * wide, X + .16, 4.3, v * (wide + 1.9), 'corr', '#8f9388'); b.look(X - .1, 4.4, -wide - 2, X + .22, 4.65, wide + 2, 'hazard')
    if (t !== low) {
      // The walk, half way up.
      b.slab(-X + .3, Z - 2, X - .3, Z - .3, TOP, .2, 'grate', '#c9ced0'); b.rail(-X + .3, Z - 2, X - 2.1, Z - 2, TOP)
      for (let x = -X + 1.6; x < X - 2; x += 3.4) { b.beam(x, TOP - .2, Z - 1.9, x, TOP - 1.4, Z - .3, .1, YELLOW); b.lamp(x, TOP - .2, Z - 1.1, .7) }
      // Stairs up to it.
      const n = 16 * .36
      b.stairs(X - 2.1 - n, Z - 2.85, 'e', 0, TOP, 1.5); b.slab(X - 2.1, Z - 3.6, X - .3, Z - 2, TOP, .2, 'grate', '#c9ced0'); b.rail(X - 2.1, Z - 3.6, X - .3, Z - 3.6, TOP); b.take(X - 3.6 - n, Z - 3.7, X, Z - 1.9, 0, TOP + 2, 'way')
    } else for (let x = -X + 1.6; x < X - 2; x += 3.4) b.lamp(x, H - .6, Z - .6, .5)
    // Beams of the roof, and what lies about.
    for (const x of [X * .33, X - .5]) { b.beam(x, H - .3, -Z, x, H + 1.3, 0, .16, DARK); b.beam(x, H - .3, Z, x, H + 1.3, 0, .16, DARK); b.beam(x, H - .3, -Z, x, H - .3, Z, .12, DARK) }
    if (t !== low) { b.spot(X - 3, TOP, Z - 1.1); b.spot(-2, TOP, Z - 1.1); b.nest(X - 1.2, TOP, Z - 2.8) } b.spot(X + 1.6, 0, 0); b.spot(X - 2, 0, 0); b.spot(3, 0, 2.6)
  })
  for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) { const x1 = -X + i * X * .4, f = i % 2 === 1; b.beam(x1 + X * .2, H + 1.45, 0, x1 + X * .2, H - .05, s * (Z + .3), X * .4 + .01, f ? '#a9b0ac' : '#8b9490', .12, 'corr') } b.look(s * X - (s > 0 ? .3 : 0), H, -Z * .5, s * X + (s > 0 ? 0 : .3), H + .75, Z * .5, 'corr', c) }
  b.slab(-X, -Z, X, Z, H + .02, .1, null, ''); b.look(-X, H - .04, -Z, X, H, Z, 'dark', '#2b302e')
  // On its cradle.
  const k = up * .4
  b.tube(-4.6, 1.75, k, 3, 1.75, k, .8, 'paint', PALE, { sides: 18 }); b.tube(3, 1.75, k, 3.5, 1.75, k, .8, 'paint', '#a8452f', { sides: 18, r2: .6 }); b.tube(3.5, 1.75, k, 4.8, 1.75, k, .6, 'paint', PALE, { sides: 18, r2: .06 }); b.tube(-5, 1.75, k, -4.6, 1.75, k, .5, 'paint', '#4a4f52', { sides: 18, r2: .75 })
  b.box(-4.8, .95, k - .75, 4, 2.55, k + .75, null, ''); for (const x of [-3.6, -.6, 2.3]) b.box(x - .3, 0, k - .95, x + .3, 1.2, k + .95, 'steel', YELLOW)
  b.take(-5, k - 1, 4.8, k + 1, 0, 3); b.spot(0, 0, -2.6)
  for (const x of [-X * .55, 0, X * .55]) b.lamp(x, H - .3, 0, 1.2)
  F.half(() => cover(b, -X + 1, 2, X - 4, Z - 3.8, { l: [['crates', 2], ['bench', 2], ['machine', 2], ['barrels', 1]], per: 16, gap: 1.3, most: 2, edge: false }))
  return m
}

function convoy(b, F) {
  const { r } = b, m = between(r, 8.4, 9.6), S = F.SIDE, up = r() < .5 ? 1 : -1
  F.half(s => {
    const z = between(b.r, 2.6, 5)
    b.moved(between(b.r, -.6, 1), z, () => launcher(b, F, s === up)); b.take(-6.6, z - 1.5, 6.6, z + 1.5, 0, 3)
    // Walls against the blast, one in front of each.
    const x = between(b.r, 1.5, 4), w = between(b.r, 2.4, 3.2), Z = z + between(b.r, 5, 6)
    b.box(x - w, 0, Z - .35, x + w, 2.7, Z + .35, 'concrete', STONE); b.look(x - w - .06, 0, Z - .6, x + w + .06, .35, Z + .6, 'concrete', '#8f9288'); b.look(x - w, 2.7, Z - .4, x + w, 2.82, Z + .4, 'concrete', '#8f9288'); b.take(x - w - .1, Z - .7, x + w + .1, Z + .7, 0, 3)
    b.spot(m - 1.2, 0, 0); b.spot(x, 0, Z - 1.6); b.spot(3, 0, S - 2)
    cover(b, -m + 3, Z + 1.6, m - 1.5, S - .3, { l: [['bags', 3], ['crates', 2], ['barrels', 2], ['reel', 1]], per: 24, gap: 1.5, most: 3 })
  })
  // What tells them where to shoot.
  b.box(-1, 0, -.7, 1, 1.1, .7, 'panel', F.olive); b.tube(0, 1.1, 0, 0, 2.2, 0, .14, 'steel', DARK, { sides: 8 }); for (let i = 0; i < 5; i++) b.look(-1.4, 2.2 + i * .22, -.06 + i * .03, 1.4, 2.27 + i * .22, .02 + i * .03, 'steel', PALE); for (const u of [-1.3, 0, 1.3]) b.beam(u, 2.15, 0, u, 3.3, .1, .06, PALE)
  b.take(-1.4, -.9, 1.4, .9, 0, 2); b.spot(0, 0, 2); b.spot(0, 0, -2)
  return m
}

// The fence, towers to look at, and the wood.
function round(b, F) {
  const { q } = b, E = F.LONG + .4, S = F.SIDE + .4, h = 2.7
  for (const s of [-1, 1]) { b.look(s * (F.LONG + .8), -.6, -520, s * 520, -.02, 520, 'dirt', '#a3ad84', { far: true }); b.look(-F.LONG - .8, -.6, s * (F.SIDE + .8), F.LONG + .8, -.02, s * 520, 'dirt', '#a3ad84', { far: true }) }
  for (const [x1, z1, x2, z2] of [[-E, -S - .4, E, -S], [-E, S, E, S + .4], [-E, -S, -F.LONG, S], [F.LONG, -S, E, S]]) { b.box(x1, -.5, z1, x2, h, z2, 'concrete', '#a4a79c'); b.box(x1, h, z1, x2, 40, z2, null, '', { thin: true, air: true }) }
  const post = (x, z) => { b.look(x - .13, 0, z - .13, x + .13, h + 1.3, z + .13, 'concrete', '#8f9288') }
  for (let x = -E; x <= E + .1; x += E / 8) for (const s of [-1, 1]) post(x, s * (S + .05))
  for (let z = -S; z <= S + .1; z += S / 4) for (const s of [-1, 1]) post(s * (E - .05), z)
  for (const y of [.25, .55, .85, 1.15]) { for (const s of [-1, 1]) { b.beam(-E, h + y, s * (S + .05), E, h + y, s * (S + .05), .025, '#5f6462'); b.beam(s * (E - .05), h + y, -S, s * (E - .05), h + y, S, .025, '#5f6462') } }
  // A lamp on a mast at each corner, and two towers.
  for (const u of [-1, 1]) for (const v of [-1, 1]) { const x = u * (E + 1.2), z = v * (S + 1.4); b.tube(x, 0, z, x, 9.5, z, .14, 'steel', GRAY, { sides: 8, r2: .09 }); b.look(x - .8, 9.3, z - .2, x + .8, 9.75, z + .2, 'steel', DARK); b.look(x - .7, 9.25, z - .16, x + .7, 9.32, z + .16, 'glow', '#fff0d0') }
  for (const s of [-1, 1]) {
    const x = s * between(q, 6, 20), z = -s * (S + 3)
    for (const u of [-1.1, 1.1]) for (const v of [-1.1, 1.1]) b.beam(x + u * 1.3, 0, z + v * 1.3, x + u, 6, z + v, .2, '#7a6a4f', .2, 'planks')
    b.look(x - 1.5, 6, z - 1.5, x + 1.5, 7, z + 1.5, 'planks', '#8d7d5f'); b.look(x - 1.35, 7, z - 1.35, x + 1.35, 8.1, z + 1.35, 'dark', '#262b2a'); b.look(x - 1.8, 8.1, z - 1.8, x + 1.8, 8.3, z + 1.8, 'corr', F.olive)
  }
  // Two domes for the radar.
  for (const [x, z, R] of [[E + 17, -S - 5, 5.5], [E + 27, 5, 4.2], [-E - 20, 13, 5]]) { b.look(x - R * .8, 0, z - R * .8, x + R * .8, 3.4, z + R * .8, 'concrete', '#a4a79c'); for (let i = 0; i < 5; i++) { const a = -.5 + i / 5 * 2.07, e = -.5 + (i + 1) / 5 * 2.07; b.tube(x, 3.4 + R * .5 + Math.sin(a) * R, z, x, 3.4 + R * .5 + Math.sin(e) * R, z, Math.cos(a) * R, 'paint', '#e4e6e0', { sides: 16, r2: Math.max(.03, Math.cos(e) * R), cap: false }) } }
  for (let i = 0; i < 190; i++) {
    const side = q() < .62, near = q() * q(), s = q() < .5 ? -1 : 1, x = side ? between(q, -E - 30, E + 30) : s * (E + 5 + near * 45), z = side ? s * (S + 5.5 + near * 40) : between(q, -S - 6, S + 6)
    if ([[E + 17, -S - 5], [E + 27, 5], [-E - 20, 13]].some(([a, e]) => Math.hypot(a - x, e - z) < 8.5)) continue
    fir(b, x, z, 8 + q() * 8, near < .3 ? 7 : 4)
  }
  for (const s of [-1, 1]) b.sign({ x: s * (F.LONG - .04), y: 2, z: 0, face: s < 0 ? 'e' : 'w', w: 3.4, h: .75, text: s < 0 ? 'BLUE' : 'RED', bg: s < 0 ? '#1f5c95' : '#98352a' })
}
