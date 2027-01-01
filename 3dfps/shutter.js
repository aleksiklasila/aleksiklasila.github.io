// Two rooms with a thick wall between them, after the smallest of the old maps.
// Shutters in the wall rise for whoever comes near, see doors.js, and above them
// a hallway runs through the wall, from the stairs of one room to those of the
// other. What the wall is like changes with the kind:
//
//   twin   two shutters, each with a short passage behind it
//   lock   one wide lock with a shutter at both ends, and a narrow way beside it
//   cross  a thicker wall, the hallway in it splits and crosses
//   drain  two shutters, and a drain below that goes under the wall
//
// And with each seed: how large the rooms are, where the shutters and the stairs
// are, what stands in the rooms, and which of them is the longer one.
import { Build, DARK, GRAY } from './build.js'
import { open, ends } from './lots.js'
import { cover, pick, between, PROPS } from './props.js'
import './tower.js'
import './hollow.js'

const UP = 3.5, H = 7.6, LOW = 2.6, DEEP = -3, RUN = 14 * .36, TEAMS = { 1: '#a8483c', [-1]: '#3f6f9a' }
export const ROOMS = {
  twin: { name: 'Two shutters', middle: 'Wall' }, lock: { name: 'Lock', middle: 'Lock' },
  cross: { name: 'Crossing', middle: 'Crossing' }, drain: { name: 'Drain', middle: 'Wall' }
}
// What it was built for: its walls, its light, and what stands in the rooms. big: what
// decides how one crosses them.
const STORE = { big: ['container', 'vat', 'desk', 'stack'], l: [['crates', 3], ['barrels', 3], ['crate', 3], ['machine', 1], ['pallets', 2], ['block', 2]], home: [['crate', 2], ['barrels', 2]], sky: 'lit' }
const LOOKS = [
  { ...STORE, wall: ['concrete', '#b3b6b0'], low: ['concrete', '#8f958f'], floor: ['concrete', '#a4a7a2'], up: ['grate', '#c9ced0'], beam: '#5a6468' },
  { ...STORE, wall: ['panel', '#bdc0ae'], low: ['corr', '#77876f'], floor: ['concrete', '#a0a298'], up: ['grate', '#c9ced0'], beam: '#59604c' },
  // Where they repair cars.
  { big: ['lifted', 'lifted', 'vat'], l: [['car', 4], ['tyres', 3], ['bench', 2], ['barrels', 2], ['cubes', 1], ['fork', 1]], home: [['tyres', 2], ['barrels', 2]], sky: 'lit', wall: ['brick', '#b8a596'], low: ['brick', '#8d6f60'], floor: ['concrete', '#a59f94'], up: ['planks', '#a08764'], beam: '#6a4a3a' },
  // Rows of computers, and the cold air they need.
  { big: ['rows', 'rows', 'desk'], l: [['racks', 6], ['console', 2], ['cooler', 2], ['crate', 1]], home: [['racks', 2], ['crate', 2]], sky: 'hum', wall: ['panel', '#8d99a3'], low: ['panel', '#4f5d69'], floor: ['plate', '#8e979c'], up: ['grate', '#aeb8be'], beam: '#35424c' },
  // Baths, long closed.
  { big: ['basin'], l: [['lockers', 3], ['planter', 2], ['lounger', 3], ['block', 1], ['palm', 1]], home: [['lockers', 2], ['planter', 2]], sky: 'bath', wall: ['panel', '#cfe0dc'], low: ['panel', '#5f9a9c'], floor: ['panel', '#bccfca'], up: ['plate', '#a9b8b6'], beam: '#4f7478' },
  // Where food was kept cold, and something still does.
  { big: ['container', 'shelves', 'shelves'], l: [['shelf', 3], ['crates', 3], ['drift', 2], ['pallets', 2], ['cooler', 2], ['crate', 2]], home: [['crates', 2], ['crate', 2]], sky: 'chill', cold: true, wall: ['panel', '#d5dee3'], low: ['panel', '#a9bcc6'], floor: ['plate', '#c3ced3'], up: ['plate', '#aab9c1'], beam: '#6c818d' }
]
Object.assign(PROPS, {
  // A cabinet of computers, its lights never all the same.
  racks: [2.6, .95, 2.15, (b, q, x, y, z, t, s = 1) => {
    const p = (u1, y1, v1, u2, y2, v2, ...m) => t ? b.look(x + v1, y + y1, z + u1, x + v2, y + y2, z + u2, ...m) : b.look(x + u1, y + y1, z + v1, x + u2, y + y2, z + v2, ...m)
    t ? b.box(x - .42, y, z - 1.25, x + .42, y + 2.1, z + 1.25, 'steel', '#2e363c') : b.box(x - 1.25, y, z - .42, x + 1.25, y + 2.1, z + .42, 'steel', '#2e363c')
    for (const u of [-.83, 0, .83]) for (const v of [-1, 1]) {
      const a = Math.min(v * .42, v * .44), e = Math.max(v * .42, v * .44); p(u - .37, .12, a, u + .37, 2, e, 'vent', '#4a565e')
      for (let h = .25; h < 1.9; h += .2) if (q() < .6) { const k = u - .3 + q() * .45; p(k, h, Math.min(v * .42, v * .46), k + .05 + q() * .1, h + .04, Math.max(v * .42, v * .46), 'glow', pick(q, ['#7fe0b0', '#7fe0b0', '#8fc8ff', '#ffb35a'])) }
    }
  }]
})

export function shutter(r, q, plan) {
  const b = new Build(r, q), F = open(b, [23.5, 26.5], [11.4, 13.6], true), { LONG, SIDE: W } = F, I = pick(q, LOOKS), lock = plan === 'lock', cross = plan === 'cross', drain = plan === 'drain'
  // Always turned around: who has the stairs on the left sees the others' on the right.
  const T = lock ? between(r, 2.2, 2.7) : cross ? between(r, 3.2, 3.9) : between(r, 1.5, 1.9), zp = () => between(r, drain ? 4.6 : 3.4, W - 5.2), w = lock ? between(r, 2, 2.6) : between(r, 1.25, 1.55)
  const slim = () => W - between(r, 1.9, 3.4)
  const passes = lock ? [[0, w], [-slim(), .85], [slim(), .85]] : [[-zp(), w], [zp(), w]]
  // Where the hallway opens to a room: at the top of its stairs.
  // Each room has its own stairs. Two of them have a price: they are the long ones.
  const both = cross ? pick(r, [0, 0, 1, -1]) : 0, arm = cross ? between(r, 1.3, 1.6) : 0
  const up = s => { const how = both ? both === s ? 'back' : 'side' : pick(r, drain || lock || cross ? ['side', 'back'] : ['side', 'front', 'back']); return { how, zs: how === 'front' ? 0 : W - 1.3, sides: both === s ? [-1, 1] : [1] } }, ups = { 1: up(1), [-1]: up(-1) }
  // The wall stands nearer to one end: one room is long, with more in it, the other
  // short, and sooner at the shutters.
  const off = pick(r, [-1, 1]) * pick(r, [1, 2])
  if (drain) F.holes.push([off - T - 6.7, -1.5, off + T + 6.7, 1.5])
  b.moved(off, 0, () => {

  // ---- the wall: solid between the passages
  let at = -W
  for (const [z, k] of [...passes].sort((p, t) => p[0] - t[0])) { block(b, I, -T, at, T, z - k); at = z + k }
  block(b, I, -T, at, T, W)
  b.slab(-T, -W, T, W, UP, UP - LOW - .06, ...I.up); for (const v of [-1, 1]) b.look(v * T - .05, LOW + .02, -W, v * T + .05, UP + .04, W, 'steel', I.beam); b.look(-T + .4, LOW - .02, -W, T - .4, LOW, W, 'concrete', '#6f7472')
  F.half(s => {
    const L = LONG - b.fx * off
    // The same passages, as they are seen from this room.
    const { how, zs, sides } = ups[s], seen = passes.map(([z, k]) => [z * b.fz, k])
    const col = TEAMS[s], face = T - .22, gaps = []
    // Its face above, with doors where the stairs end and windows between.
    for (const v of sides) gaps.push([v * zs - .85, v * zs + .85, 0, 2.25])
    for (const z of [-W + 2.6, -W * .5, 0, W * .5]) for (const u of [z]) if (!seen.some(([p, k]) => Math.abs(u - p) < k + 1.1) && !gaps.some(g => u + 2.4 > g[0] && u - 2.4 < g[1]) && b.r() < .8) gaps.push([u - 1, u + 1, 1.05, 2.05])
    b.wall('z', face, -W, W, UP, H, ...I.wall, gaps, .44)
    // Over the passages: what the shutters go up into.
    for (const [i, [z, k]] of seen.entries()) {
      b.box(face - .22, LOW, z - k, face + .22, UP, z + k, ...I.wall)
      b.look(face + .2, 0, z - k - .24, T + .1, LOW + .24, z - k, 'steel', col); b.look(face + .2, 0, z + k, T + .1, LOW + .24, z + k + .24, 'steel', col); b.look(face + .2, LOW, z - k, T + .1, LOW + .24, z + k, 'hazard')
      b.take(T - 1, z - k, T + 2.6, z + k, 0, 3, 'way'); b.spot(0, 0, z); b.spot(T + 2, 0, z)
      if (lock ? !i : z < 0) { b.door(face, z, 'z', k * 2, LOW, () => leaf(b, face, z, k, col)); b.look(T, LOW + .34, z - .3, T + .12, LOW + .5, z + .3, 'glow', '#ffcf8a') }
      b.look(.2, LOW - .07, z - .35, T - .7, LOW, z + .35, 'glow', '#e8f0f0')
    }
    b.lamps.push(...seen.map(([z]) => { const [x, y] = b.at(T * .5, z); return { x, y: LOW - .3, z: y, bright: .8 } }))
    // A number on the wall, to know where one is.
    b.look(T, .9, -W, T + .02, 1.5, W, 'paint', col)

    // ---- the hallway
    if (cross) for (const a of [-1, 1]) {
      // Thick pieces between its arms, so that it splits.
      const z1 = arm + .2, z2 = zs - 1.15 - .2
      b.box(1.1, UP, a > 0 ? z1 : -z2, T - .44, H, a > 0 ? z2 : -z1, ...I.wall)
    }
    for (const z of [-W * .66, -W * .22]) b.lamp(0, H - .02, z, 1.1)
    b.spot(0, UP, -W + 2); b.spot(0, UP, W * .4); b.nest(T - 1, UP, -W * .5)
    // Something to duck behind, not in the way.
    if (!cross && b.r() < .8) { const z = -W * .3; b.box(-T + .46, UP, z - .6, -T + .98, UP + 1, z + .6, 'crate', '#a88255') }

    // ---- the way up
    for (const v of sides) steps(b, F, I, how, T, v * zs, v, L, W)

    // ---- the drain
    if (drain) {
      const e = T + 6.4, c = ['concrete', '#7d827c']
      b.box(0, DEEP - .3, -1.8, e + .3, DEEP, 1.8, 'concrete', '#5f655f'); for (const z of [-1.65, 1.65]) b.box(0, DEEP, z - .15, e + .3, 0, z + .15, ...c); b.box(e, DEEP, -1.5, e + .3, 0, 1.5, ...c)
      b.stairs(e - 12 * .36, 0, 'e', DEEP, 0, 2.9, 'grate', '#c9ced0'); b.slab(0, -1.5, T + .9, 1.5, 0, .3, ...I.floor)
      for (const z of [-1.55, 1.55]) b.rail(T + .9, z, e, z, 0); b.rail(T + .9, -1.55, T + .9, 1.55, 0); b.take(T + .4, -1.9, e + 1.8, 1.9, DEEP, 2, 'way')
      b.tube(0, -.75, 1.25, T + 1.2, -.75, 1.25, .16, 'paint', '#8c5a44', { sides: 8 }); b.look(0, DEEP, -.3, e - 4.4, DEEP + .02, .3, 'dark', '#39453f'); b.lamp(T * .6, -.4, 0, .9); b.spot(1, DEEP, 0); b.spot(T + 1.4, DEEP, 0)
    }

    room(b, F, I, T, L, W, H, col, seen, { how, zs, sides, drain })
  })
  })
  b.slab(-LONG, -W - .4, LONG, W + .4, 0, .4, ...I.floor, F.holes)
  shell(b, F, I, LONG, W, T)
  return { b, sea: -30, drowned: -20, inside: true, sky: I.sky, hub: T + .2, off, rooms: [[off - LONG * .6, 0, 0], [off, UP, 0], [off + LONG * .6, 0, 0]], plan: { turn: true, middle: { name: ROOMS[plan].middle, m: T }, how: ups[1].how }, starts: F.starts, indoors: 1.01, levels: drain ? [DEEP, 0, UP] : [0, UP], long: LONG, wide: W + .5, middle: { name: ROOMS[plan].middle, x: 5, z: 7 } }
}

function block(b, I, x1, z1, x2, z2) {
  if (z2 - z1 < .05) return
  b.box(x1, 0, z1, x2, LOW, z2, ...I.low)
  for (const s of [-1, 1]) { const x = s < 0 ? x1 : x2; b.look(x - .03, 0, z1, x + .03, .16, z2, 'steel', DARK); for (let z = z1 + 1; z < z2 - .4; z += 2.2) b.look(x - .06, .16, z - .06, x + .06, LOW, z + .06, 'steel', GRAY) }
}

// A shutter: ribs, a stripe, a small window.
function leaf(b, x, z, k, c) {
  b.box(x - .07, 0, z - k + .01, x + .07, LOW, z + k - .01, 'corr', '#aab1b2', { up: 'z' })
  for (const s of [-1, 1]) {
    b.look(x + s * .07 - .02, 0, z - k + .01, x + s * .07 + .02, .22, z + k - .01, 'hazard'); b.look(x + s * .07 - .015, 1.5, z - k + .01, x + s * .07 + .015, 1.86, z + k - .01, 'paint', c)
    b.look(x + s * .08 - .02, .8, z - .3, x + s * .08 + .02, .92, z + .3, 'steel', DARK)
  }
}

// From the floor to the hallway. how: along the side wall, straight out from the
// middle, or up at the back and along a gallery.
function steps(b, F, I, how, T, z, v, L, W) {
  const back = how === 'back', from = back ? T + 6.2 : T + 1.6, s = from + RUN, w = 1.9, wall = Math.abs(z) > W - 2
  b.stairs(s, z, 'w', 0, UP, w, ...I.up)
  b.slab(T, z - w / 2 - .05, from, z + w / 2 + .05, UP, .2, ...I.up)
  b.look(T, UP - .34, z - w / 2 - .08, from, UP - .02, z - w / 2, 'steel', I.beam); b.look(T, UP - .34, z + w / 2, from, UP - .02, z + w / 2 + .08, 'steel', I.beam)
  for (const k of [-1, 1]) if (!wall || Math.sign(z) !== k) b.rail(T, z + k * (w / 2), from, z + k * (w / 2), UP)
  for (let x = from - .2; x > T + 1; x -= 2.8) { b.box(x - .1, 0, z - v * (w / 2 - .1) - .1, x + .1, UP - .2, z - v * (w / 2 - .1) + .1, 'steel', I.beam) }
  b.take(from + 1.6, z - 1.15, s + 1.7, z + 1.15, 0, UP + 2, 'way'); b.take(T, z - 1.15, from + 1.6, z + 1.15, 0, UP, 'house'); b.take(T, z - 1.15, from + .2, z + 1.15, UP, UP + 2, 'way')
  b.spot(from - .7, UP, z); b.nest(from - .7, UP, z); b.spot(s + 1.2, 0, z)
}

function room(b, F, I, T, L, W, H, col, passes, { how, zs, sides, drain }) {
  const { r, q } = b, X0 = T + 2.8, X1 = L - 9.4
  // Not every room is a plain box: something may be built into its long wall, away
  // from the stairs, up to the roof or with a top one can get onto.
  if (sides.length < 2 && r() < .55) {
    const l = between(r, 4, 8), d = between(r, 2.6, 4.6), x = between(r, X0 + 1.2, Math.max(X0 + 1.2, L - 7 - l)), e = Math.min(x + l, L - 6.6), low = r() < .4, h = low ? LOW : H
    if (b.free(x, -W, e, -W + d, 0, 3, .6)) {
      b.box(x, 0, -W, e, h, -W + d, ...low ? I.low : I.wall); b.take(x, -W, e, -W + d, 0, low ? 5 : H)
      b.look(x - .05, 0, -W, e + .05, .3, -W + d + .05, 'steel', DARK); b.look(x - .03, .9, -W, e + .03, 1.5, -W + d + .03, 'paint', col)
      if (low) { b.look(x - .06, h - .14, -W, e + .06, h + .02, -W + d + .06, 'steel', I.beam); b.ladder(e + .5, -W + d / 2, 'w', 0, h); b.take(e, -W + d / 2 - 1, e + 1.8, -W + d / 2 + 1, 0, 3, 'way'); b.rail(x, -W + d - .05, x + (e - x) * .4, -W + d - .05, h); b.spot((x + e) / 2, h, -W + d / 2); b.nest((x + e) / 2, h, -W + d / 2) }
      else { const m = (x + e) / 2; b.look(m - .7, 0, -W + d, m + .7, 2.2, -W + d + .06, 'corr', '#8b9294'); b.look(m - .85, 2.2, -W + d, m + .85, 2.36, -W + d + .1, 'hazard') }
    }
  }
  // Pillars carry the roof, and are what one leans around.
  const px = between(r, X0 + 1.4, X1 - .6), pz = between(r, 3, W * .55)
  for (const v of [-1, 1]) { const z = v * pz + (v < 0 ? between(r, -.8, .8) : 0); if (!b.free(px - .7, z - .7, px + .7, z + .7, 0, 3, .4)) continue; b.box(px - .45, 0, z - .45, px + .45, H, z + .45, ...I.wall); b.look(px - .5, 0, z - .5, px + .5, 1.1, z + .5, 'hazard'); b.look(px - .55, H - .5, z - .55, px + .55, H, z + .55, 'steel', I.beam); b.take(px - .5, z - .5, px + .5, z + .5, 0, 5) }
  // One large thing, that decides how one crosses the room.
  const big = pick(r, I.big)
  for (let i = 0; i < 24; i++) {
    const t = r() < .5, l = big === 'desk' ? 2 : 3.1, d = big === 'basin' ? 2 : big === 'rows' || big === 'shelves' ? 1.9 : big === 'vat' ? 1.5 : 1.3, w = t ? d : l, e = t ? l : d, x = between(r, X0 + w, Math.max(X0 + w, X1 - w + 1)), z = between(r, -W + e + .1, W - e - .1)
    if (!b.free(x - w, z - e, x + w, z + e, 0, 3, 1.3)) continue
    b.take(x - w, z - e, x + w, z + e, 0, 3)
    const p = (a, y1, c, f, y2, g, ...m) => t ? b.box(x + c, y1, z + a, x + g, y2, z + f, ...m) : b.box(x + a, y1, z + c, x + f, y2, z + g, ...m)
    if (big === 'container') b.container(x, 0, z, t ? 'z' : 'x', col, r() < .5)
    else if (big === 'stack') { p(-3, 0, -1.1, 0, 1.25, 1.1, 'crate', '#a88255'); p(.1, 0, -1.2, 2.9, 2.4, 1.2, 'crate', '#8f9a94'); p(-2.6, 1.25, -.9, -1, 2.2, .9, 'crate', '#b08a5c') }
    // A car up in the air, with room to pass under it.
    else if (big === 'lifted') { for (const u of [-1.5, 1.5]) { p(u - .16, 0, -1.28, u + .16, 2.9, -1, 'steel', '#c9a22c'); p(u - .16, 0, 1, u + .16, 2.9, 1.28, 'steel', '#c9a22c'); p(u - .1, 1.85, -1.1, u + .1, 2, 1.1, 'steel', DARK) } PROPS.car[3](b, q, x, 2, z, t); p(1.9, 0, -.5, 2.9, .95, .5, 'panel', col) }
    // Two rows with a way between.
    else if (big === 'rows' || big === 'shelves') { for (const v of [-1.4, 1.4]) for (const u of [-1.5, 1.5]) if (r() < .85) PROPS[big === 'rows' ? 'racks' : 'shelf'][3](b, q, x + (t ? v : u), 0, z + (t ? u : v), t) }
    // Water with a wall around it.
    else if (big === 'basin') { p(-3, 0, -1.9, 3, .95, 1.9, 'panel', '#dfeae6'); const k = (y1, y2, o, m, c) => t ? b.look(x - 1.9 + o, y1, z - 3 + o, x + 1.9 - o, y2, z + 3 - o, m, c) : b.look(x - 3 + o, y1, z - 1.9 + o, x + 3 - o, y2, z + 1.9 - o, m, c); k(.95, 1.03, -.06, 'panel', '#5f9a9c'); k(1.03, 1.045, .3, 'glass', '#6fc0cc'); b.spot(x, 1.05, z) }
    else if (big === 'desk') { p(-1.9, 0, -1.1, 1.9, 1.05, 1.1, 'panel', '#6f7d80'); for (const u of [-1.3, 0, 1.3]) { p(u - .5, 1.05, -.5, u + .5, 1.7, -.3, 'panel', '#3f494e') } }
    else { b.tube(x + (t ? 0 : -2.8), 1.3, z + (t ? -2.8 : 0), x + (t ? 0 : 2.8), 1.3, z + (t ? 2.8 : 0), 1.2, 'paint', col, { solid: true, sides: 18 }); for (const u of [-1.9, 1.9]) p(u - .2, 0, -1, u + .2, .6, 1, 'steel', DARK) }
    b.spot(x + (t ? 2.2 : 0), 0, z + (t ? 0 : 2.2)); break
  }
  ends(b, f => f(b.fx > 0 ? 1 : -1), { LONG: L, SIDE: W, starts: F.starts, high: (x, z, along) => { const [w, d] = along === 'x' ? [2.6, .7] : [.7, 2.6]; if (!b.free(x - w, z - d, x + w, z + d, 0, 3, .8)) return; b.box(x - w, 0, z - d, x + w, 2.7, z + d, ...I.low); b.look(x - w - .05, 2.7, z - d - .05, x + w + .05, 2.86, z + d + .05, 'steel', col); b.look(x - w - .02, 0, z - d - .02, x + w + .02, .3, z + d + .02, 'hazard') } })
  cover(b, X0, -W + .1, X1, W - .1, { l: I.l, per: 17, gap: 1.35, most: 7 })
  cover(b, L - 6.4, -W + .2, L - 4.4, W - .2, { l: I.home, per: 30, gap: 1.5, most: 2, sure: true })
  for (const z of [-W + 2.4, 0, W - 3.4]) { b.spot(X0 + 1, 0, z); b.spot(X1, 0, z) }
  // Along the walls: pipes, cables, boxes with switches.
  for (const v of [-1, 1]) {
    for (const [y, k, c] of [[5.7, .16, '#8c5a44'], [6.1, .11, '#b9b7a6']]) b.tube(T, y, v * (W - .3), L, y, v * (W - .3), k, 'paint', c, { sides: 8, cap: false })
    b.look(T, .9, v * W - (v > 0 ? .02 : 0), L, 1.5, v * W + (v > 0 ? 0 : .02), 'paint', col)
    if (I.cold) for (let x = T + 1; x < L - 1; x += between(q, 1.6, 4)) b.look(x, -.05, v * W - .5, x + between(q, 1, 2.2), between(q, .12, .4), v * W + .5, 'snow', '#ffffff', { rock: 1 + (q() * 1e6 | 0) })
    for (let x = T + 3.4; x < L - 1; x += 5.2) { b.look(x - .16, 0, v * (W - .14) - .14, x + .16, H, v * (W - .14) + .14, 'steel', I.beam); if (q() < .5) { b.look(x + 1, 1.7, v * (W - .1) - .1, x + 1.9, 2.8, v * (W - .1) + .1, 'panel', '#8f9a94'); b.look(x + 1.15, 2.3, v * (W - .22) - .02, x + 1.75, 2.65, v * (W - .22) + .02, 'vent', GRAY) } }
  }
  // Beams under the roof, and the light.
  for (let x = T + 3.4; x < L - 1; x += 5.2) { b.look(x - .14, H - .55, -W, x + .14, H, W, 'steel', I.beam); b.look(x - .24, H - .6, -W, x + .24, H - .52, W, 'steel', I.beam) }
  for (const x of [T + 6, (T + L) / 2 + 2.2, L - 3]) for (const z of [-W * .5, W * .5]) { b.lamp(x, H - .9, z, 2.3); b.look(x - .9, H - .95, z - .22, x + .9, H - .84, z + .22, 'steel', DARK); for (const u of [-.8, .8]) b.look(x + u - .02, H - .86, z - .02, x + u + .02, H, z + .02, 'steel', DARK) }
  // The way to the shutters is painted on the floor.
  for (const [z, k] of passes) for (const v of [-1, 1]) b.look(T, 0, z + v * k - .06, X0 + 2, .012, z + v * k + .06, 'paint', '#d9a52a')
  b.sign({ x: L - .05, y: 4.4, z: 0, face: 'w', w: 3.4, h: .75, text: b.fx > 0 ? 'RED' : 'BLUE', bg: b.fx > 0 ? '#98352a' : '#1f5c95' })
}

function shell(b, F, I, L, W, T) {
  for (const s of [-1, 1]) {
    b.box(-L, -.4, s > 0 ? W : -W - .4, L, H + 2, s > 0 ? W + .4 : -W, ...I.wall); b.box(s > 0 ? L : -L - .4, -.4, -W - .4, s > 0 ? L + .4 : -L, H + 2, W + .4, ...I.wall)
    // Gates that stay shut, where the teams came in.
    for (const z of [-W * .45, W * .45]) { b.look(s * L - .05, 0, z - 1.6, s * L + .05, 2.9, z + 1.6, 'corr', '#8b9294'); b.look(s * L - .09, 2.9, z - 1.8, s * L + .09, 3.15, z + 1.8, 'hazard') }
  }
  b.box(-L, H, -W, L, H + 2, W, 'corr', '#8d9492')
}
