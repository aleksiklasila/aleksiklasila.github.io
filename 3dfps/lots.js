// The other yards: a car yard, a container depot, a building site. Unlike the
// scrapyard they have no plan that is drawn here. A half is cut into lanes, along
// the yard or across it, and these are filled with large pieces that each bring
// their own way up. The other half has a plan of its own.
import { RUST, GRAY, DARK, YELLOW, ORANGE, RED } from './build.js'
import { bus, gantry, heap } from './middles.js'
import { house } from './house.js'
import { dice } from './shared.js'
import { cover, pick, between, weigh, PROPS, wheel, cabin } from './props.js'

const TOP = 2.6, DITCH = -1.4
export const WALLS = { scrap: ['brick', '#b59482'], cars: ['corr', '#8d979a'], depot: ['concrete', '#b4b5ae'], drill: ['corr', '#7f866c'], site: ['panel', '#7f9099'], mixed: ['brick', '#a98a72'] }
const PRESSED = ['#c08070', '#8fa6b4', '#c2ba96', '#a3b0a8', '#cf925e']

// The ends: something tall, so that nobody shoots from home to home, and the
// starts behind it. high: draws another tall thing than containers.
export function ends(b, half, { LONG, SIDE, starts, high, two, more = 0, m = 4, first }) {
  const { q } = b
  half(s => {
    const walls = b.r() * 3 | 0, shift = between(b.r, -2, 2)
    const tall = (x, z, along) => {
      const [w, d] = along === 'x' ? [3.1, 1.25] : [1.25, 3.1]
      if (!b.free(x - w, z - d, x + w, z + d, 0, 5, .9)) return
      const c = () => pick(q, b.paints), two = (walls + (s > 0)) % 3
      high ? high(x, z, along) : (b.container(x, 0, z, along, c()), two < 2 && b.container(x + (along === 'z' ? 0 : .3), TOP, z + (along === 'z' ? .4 : 0), along, c()))
      b.take(x - w, z - d, x + w, z + d, 0, 5)
      return true
    }
    // Three in a line that is never straight, and what closes the corners.
    const X = LONG - 7.6, j = v => between(b.r, -v, v), gap = between(b.r, 6.6, 7.6)
    tall(X + j(.6), shift, b.r() < .85 ? 'z' : 'x'); tall(X + j(1.3), shift - gap, 'z'); tall(X + j(1.3), shift + gap, 'z')
    for (const e of [-1, 1]) { const how = b.r(); if (how < .45) tall(X - .6 + j(1.6), e * (SIDE - 1.4), 'x'); else if (how < .8) tall(X + j(1.5), e * (SIDE - 3.3), 'z') }
    // And some more in front of the gaps, for a yard where nothing else hides them.
    if (two) for (const e of r2(b.r) ? [-1, 1] : [1, -1]) { const x = X - between(b.r, 3.5, 4.4), z = shift + e * (gap / 2 + j(.5)); tall(x, z, b.r() < .75 ? 'z' : 'x') }
    first?.(s)
    // Out in the field: an end to the longest views, one on each side of the middle.
    for (let i = 0, e = r2(b.r) ? 1 : -1; i < more; i++, e = -e) for (let k = 0; k < 9; k++) if (tall(between(b.r, m + 1.4, X - 6.4), e * between(b.r, 2.4, SIDE * .6), b.r() < .8 ? 'z' : 'x')) break
    const list = []
    for (let z = -SIDE + 1.8; z <= SIDE - 1.8; z += 2.3) for (const x of [LONG - 1.6, LONG - 4]) if (b.free(x - .7, z - .7, x + .7, z + .7, 0, 2)) { list.push([x, z]); b.take(x - .8, z - .8, x + .8, z + .8, 0, 2, 'way') }
    starts[s > 0 ? 2 : 1].push(...list.map(([x, z]) => { const a = b.area(x, z, x, z); return [a[0], 0, a[1]] }))
  })
}

const r2 = r => r() < .5
// Workshops that stand out of the long walls, so that not each yard is a plain
// rectangle. wall: what the one around is made of.
export function bays(b, F, m, wall) {
  const { LONG, SIDE } = F
  F.half(() => {
    for (const v of [-1, 1]) if (b.r() < .55) {
      const l = between(b.r, 5, 9.5), d = between(b.r, 2.4, 4.6), x = between(b.r, m, LONG - 11 - l), h = 4.6 + b.q() * 1.6, z = v * (SIDE - d), x2 = x + l
      if (x < m || !b.free(x - 1, v > 0 ? z : -SIDE, x2 + 1, v > 0 ? SIDE : z, 0, 5, 1)) continue
      b.box(x, 0, Math.min(z, v * (SIDE + .1)), x2, h, Math.max(z, v * (SIDE + .1)), ...wall); b.look(x - .1, h, Math.min(z - v * .1, v * SIDE), x2 + .1, h + .2, Math.max(z - v * .1, v * SIDE), 'concrete', '#b7b3a6'); b.take(x, v > 0 ? z : -SIDE, x2, v > 0 ? SIDE : z, 0, 6)
      const c = pick(b.q, b.paints), f = (u, y, e, t, k, mat, ink) => b.look(u, y, z - k, e, t, z + k, mat, ink), g = x + between(b.q, .5, l - 3.3)
      // A door that rolls up, a lamp above it, and glass under the roof.
      f(g, 0, g + 2.8, 2.7, .04, 'corr', c); f(g - .12, 2.7, g + 2.92, 2.95, .07, 'steel', DARK); f(g + 1.2, 3.1, g + 1.6, 3.25, .12, 'glow', '#ffd9a0')
      for (let u = x + .5; u < x2 - 1.2; u += 1.5) f(u, 3.5, u + 1.1, 4.1, .03, 'dark', '#26343c')
    }
  })
}

// ---- what the three have in common
// Draws both halves, f(1) and f(-1), each with dice of its own: what is good and
// bad about a side is for its team to find out.
export const halves = (b, k, turn) => f => {
  const r = b.r, seed = r() * 1e9 | 0
  for (const s of [1, -1]) { b.r = dice(seed + s * 7919); b.turned(s, s < 0 && turn ? -k : k, () => f(s)) }
  b.r = r
}
export function open(b, long, wide, always) {
  const { r } = b, LONG = between(r, ...long), SIDE = between(r, ...wide), turn = always || r() < .5, k = r() < .5 ? 1 : -1, starts = [[], [], []]
  return { LONG, SIDE, turn, k, half: halves(b, k, turn), starts, holes: [] }
}
export function ground(b, F, m = 'dirt', c = '#ffffff') { b.slab(-F.LONG, -F.SIDE - .4, F.LONG, F.SIDE + .4, 0, .5, m, c, F.holes) }

// Large pieces, drawn around 0, 0 along x: l long, d deep, h high. n: how much of
// it, from 0 to 1. They keep free what has to stay free around them.
export const wheels = (b, l) => { for (const x of l) for (const z of [-1.05, 1.05]) wheel(b, x, .5, z, .15, .5) }
export function cab(b, x, c) { b.box(x, .5, -1.25, x + 2, 2.9, 1.25, 'paint', c); b.look(x - .04, 1.7, -1.1, x, 2.6, 1.1, 'dark', '#15191b'); b.look(x + .3, 1.7, -1.28, x + 1.4, 2.5, 1.28, 'dark', '#15191b'); b.box(x + .2, 0, -1.1, x + 1.8, .5, 1.1, 'steel', DARK); cabin(b, x, x + 2, .6, 2.9, 1.25, -1, c)
  // The front wheels, in an arch.
  for (const s of [-1, 1]) { b.tube(x + 1.48, .5, s * 1.25, x + 1.48, .5, s * 1.262, .62, 'paint', '#17191a', { sides: 16, cap: 'disc' }); wheel(b, x + 1.48, .5, s * 1.15, .15, .5) } }
function lorry(b, x, full) {
  cab(b, x - 5.1, b.paints[0]); b.box(x - 2.8, .7, -1.15, x + 5, 1, 1.15, 'steel', DARK); wheels(b, [x - 1.9, x + 2.6, x + 3.8]); b.box(x + 2, 0, -1.1, x + 4.4, .7, 1.1)
  if (full) b.container(x + 1.6, 1, 0, 'x', pick(b.q, b.paints)); else { b.box(x - 1.4, 1, -1, x - .2, 2, .2, 'crate', '#a88255'); b.spot(x + 2, 1, 0) }
}
const car = (b, x, y, z, t, two) => PROPS[two ? 'cars' : 'car'][3](b, b.q, x, y, z, t)
export const PIECES = {
  // Side by side, with room to pass between some of them.
  parked: { l: 11.4, d: 4.3, h: 1.4, draw(b) { const miss = b.r() * 4 | 0; for (let i = 0; i < 4; i++) if (i !== miss) car(b, -4.35 + i * 2.9, 0, 0, true) } },
  file: { l: 9.6, d: 1.9, h: 1.4, draw(b) { car(b, -2.6, 0, 0, false); car(b, 2.6, 0, 0, false, b.r() < .5) } },
  stacks: { l: 7.2, d: 4.3, h: 2.7, draw(b) { const low = b.r() * 3 | 0; for (let i = 0; i < 3; i++) car(b, -2.4 + i * 2.4, 0, 0, true, i !== low) } },
  pressed: { l: 6.6, d: 1.7, h: 3.6, draw(b) {
    for (let i = 0; i < 4; i++) { const h = [2, 3, 2, 1][(i + (b.r() * 4 | 0)) % 4]; for (let k = 0; k < h; k++) b.look(-3.2 + i * 1.6 + .03, k * 1.18, -.78 + k * .05, -1.63 + i * 1.6, k * 1.18 + 1.17, .78 - k * .04, 'scrap', pick(b.q, PRESSED)); b.box(-3.2 + i * 1.6, 0, -.78, -1.6 + i * 1.6, h * 1.18, .78) }
  } },
  // Cars below, and a floor above them with more: steps at one end.
  rack: { l: 15.2, d: 5, h: 5, draw(b) {
    const a = -7.4, e = 3.8, miss = b.r() * 4 | 0, c = b.racks ??= pick(b.q, [YELLOW, ORANGE, '#5a86a0', '#8a9299'])
    b.slab(a, -2.3, e, 2.3, TOP, .2, 'grate', '#c9ced0')
    for (const x of [a + .15, (a + e) / 2, e - .15]) for (const z of [-2.15, 2.15]) b.box(x - .1, 0, z - .1, x + .1, TOP - .2, z + .1, 'steel', c)
    for (const z of [-2.3, 2.3]) b.look(a, TOP - .3, z - .06, e, TOP + .02, z + .06, 'steel', c)
    for (let i = 0; i < 4; i++) if (i !== miss) car(b, a + 1.4 + i * 2.8, 0, 0, true)
    b.stairs(e + 3.6, 0, 'w', 0, TOP, 1.8)
    b.rail(a, -2.3, a, 2.3, TOP, c); const g = between(b.r, a + 2, e - 4); b.rail(a, 2.3, g, 2.3, TOP, c); b.rail(g + 2, 2.3, e, 2.3, TOP, c); b.rail(e, -2.3, e, -.95, TOP, c); b.rail(e, .95, e, 2.3, TOP, c)
    car(b, a + 1.3 + (b.r() < .5 ? 0 : 2.6), TOP, -.1, true); if (b.r() < .5) car(b, 1, TOP, -1.3, false)
    b.spot(e - 1, TOP, 0); b.nest(a + 6.6, TOP, .8); b.spot(a + 1.4 + miss * 2.8, 0, 0)
  } },
  // A lorry that brings them, its upper deck to walk on.
  carrier: { l: 14.6, d: 2.7, h: 3.2, draw(b) {
    const c = pick(b.q, b.paints), a = -4.2, e = 3.6
    cab(b, -7.1, c)
    b.box(a - .6, .5, -1.1, e, .85, 1.1, 'steel', DARK); b.slab(a, -1.25, e, 1.25, TOP, .18, 'grate', '#c9ced0')
    wheels(b, [-6.2, -2.8, -1.7, 2.2])
    for (const x of [a + .1, e - .1]) for (const z of [-1.18, 1.18]) b.box(x - .08, .85, z - .07, x + .08, TOP - .18, z + .07, 'steel', c)
    car(b, a + 2.1, .75, 0, false); if (b.r() < .6) car(b, e - 1.8 + .1, .75, 0, false)
    b.box(a + .2, TOP, -1.05, a + 1.5, TOP + .9, 1.05, 'crate', '#a88255'); b.stairs(e + 3.6, 0, 'w', 0, TOP, 1.8); b.nest(a + 2.4, TOP, 0); b.spot(e - 1, TOP, 0)
  } },
  // Where the papers are. One room, a door on two sides at least.
  office: { l: 8.2, d: 5, h: 4, house: true, draw(b) {
    const c = b.walls ??= pick(b.q, [['#c9c2ae', '#8fa3ad'], ['#8fa3ad', '#c9c2ae'], ['#b8735a', '#c9b59c']])
    house(b, { x1: -4, z1: -2.4, x2: 3, z2: 2.4, h: 2.6, open: true, c: c[0], c2: c[1], doors: { n: [null], s: [null], ...b.r() < .5 ? { w: [null] } : {} }, gaps: [['e', -.6, .6]], kinds: ['office', 'shop', 'lockers'], windows: .9, edge: 'low' })
    b.ladder(3.5, 0, 'w', 0, 3); b.nest(-2.6, 3, 0)
  } },
  // A roof on posts, a wall on one side, and someone's work under it.
  shed: { l: 8.6, d: 6, h: 4, house: true, draw(b) {
    for (const x of [-4, 0, 4]) for (const z of [-2.8, 2.8]) b.box(x - .1, 0, z - .1, x + .1, 3.4, z + .1, 'steel', DARK)
    b.box(-4.3, 3.4, -3, 4.3, 3.6, 3, 'corr', pick(b.q, ['#8d979a', '#7d8f86', '#a0826a'])); b.wall('x', -2.85, -4.2, 4.2, 0, 3.4, 'corr', '#8d979a', [[between(b.r, -3.6, 1.6), 0, 0, 2.5].map((v, i, l) => i === 1 ? l[0] + 2 : v)], .12)
    b.lamp(-2, 3.4, 0, 1); b.lamp(2, 3.4, 0, 1); car(b, 1.6, .5, .2, false); for (const x of [.3, 2.9]) b.box(x - .2, 0, -.6, x + .2, .72, 1, 'steel', YELLOW)
    PROPS.bench[3](b, b.q, -2.7, 0, 2.2, false, -1); b.barrel(-3.5, 0, -1.6, RED); b.spot(-1.6, 0, 0)
  } },
  // ---- containers
  stack: { l: 6.2, d: 2.5, h: 5.2, draw(b) { const n = b.r() < .75 ? 2 : 1; for (let i = 0; i < n; i++) b.container(i * .15, i * TOP, 0, 'x', pick(b.q, b.paints)); if (n < 2) b.nest(0, TOP, 0) } },
  // Two side by side, one of them with another on top. A crate to climb.
  pair: { l: 7.6, d: 5, h: 5.2, draw(b) {
    const up = b.r() < .5 ? 1 : -1; b.container(-.65, 0, -1.24, 'x', pick(b.q, b.paints)); b.container(-.65, 0, 1.24, 'x', pick(b.q, b.paints)); b.container(-.65 - .3, TOP, up * 1.24, 'x', pick(b.q, b.paints)); b.crate(3.1, 0, -up * 1.24, 1.25); b.spot(.5, TOP, -up * 1.24)
  } },
  // Over the roofs, and over a lane between them.
  span: { l: 19.4, d: 2.5, h: 3.6, draw(b) {
    const g = 2.6, a = -9.5; b.container(a + 3.05, 0, 0, 'x', pick(b.q, b.paints)); b.container(a + 9.15 + g, 0, 0, 'x', pick(b.q, b.paints)); b.box(a + 5.8, TOP, -.5, a + 6.4 + g, TOP + .09, .5, 'planks', '#b99a6c')
    b.stairs(a + 12.2 + g + 3.6, 0, 'w', 0, TOP, 1.6); b.box(a + 1.6, TOP, -1.1, a + 2.8, TOP + .85, .1, 'crate', '#a88255'); b.box(a + 10.6 + g, TOP, -.2, a + 11.7 + g, TOP + .85, 1.1, 'crate', '#7d8f98'); b.spot(a + 4.4, TOP, 0); b.spot(a + 8.6 + g, TOP, 0); b.nest(a + .7, TOP, 0); b.spot(a + 7.4, 0, 0)
  } },
  tunnel: { l: 6.2, d: 2.5, h: 2.6, draw(b) { b.container(0, 0, 0, 'x', pick(b.q, b.paints), true); b.spot(0, .1, 0) } },
  steps: { l: 9.9, d: 2.5, h: 3.6, draw(b) { b.container(-1.8, 0, 0, 'x', pick(b.q, b.paints)); b.stairs(4.85, 0, 'w', 0, TOP, 1.8); b.box(-4.2, TOP, -1.1, -3, TOP + .85, .1, 'crate', '#a88255'); b.spot(-1, TOP, 0) } },
  // An L of two with a step in the corner.
  corner: { l: 6.2, d: 6.2, h: 5.2, draw(b) { const u = b.r() < .5 ? 1 : -1; b.container(0, 0, -1.8 * u, 'x', pick(b.q, b.paints)); b.container(-1.8, 0, 1.87 * u + .02 * u, 'z', pick(b.q, b.paints)); if (b.r() < .6) b.container(-1.8, TOP, 1.8 * u, 'z', pick(b.q, b.paints)); b.crate(.2, 0, .1 * u, 1.2); b.spot(1.6, TOP, -1.8 * u); b.spot(1.6, 0, 1.6 * u) } },
  // What takes the containers away: loaded, or still waiting for one.
  lorry: { l: 10.4, d: 2.6, h: 3.7, draw(b) { lorry(b, 0, b.r() < .55) } },
  // One is just being lifted. There is room below it.
  stacker: { l: 9.6, d: 6.2, h: 5.6, draw(b) {
    const c = b.paints[1]; b.box(-4.6, .5, -1.3, .4, 1.6, 1.3, 'paint', c); b.box(-3.4, 1.6, -.8, -1.6, 2.9, .8, 'dark', '#1c2226'); b.look(-3.5, 2.85, -.9, -1.5, 3, .9, 'paint', c); b.box(-4.7, .4, -1.2, -4.1, 2, 1.2, 'steel', DARK)
    for (const x of [-3.7, -.4]) for (const z of [-1.2, 1.2]) wheel(b, x, .62, z, .25, .62, c)
    b.box(-4.4, 0, -1.2, .2, .5, 1.2); b.beam(-4, 2.4, 0, 3.2, 6.1, 0, .55, c); b.beam(-1, 1.4, 0, .4, 4.6, 0, .25, GRAY); b.beam(3.2, 6.1, 0, 3.2, 5.6, 0, .4, DARK); b.box(2.6, 5.45, -2.9, 3.8, 5.65, 2.9, 'steel', YELLOW); b.container(3.2, 2.85, 0, 'z', pick(b.q, b.paints)); b.spot(3.2, 0, 0)
  } },
  // ---- for builders
  mixer: { l: 8.6, d: 2.6, h: 3.6, draw(b) {
    const c = b.paints[0]; cab(b, -4.1, c); b.box(-1.9, .5, -1.1, 4, .95, 1.1, 'steel', DARK); wheels(b, [1.2, 2.9])
    b.tube(-1.5, 1.9, 0, 1.2, 2.2, 0, .8, 'paint', '#c9cdc9', { sides: 14, r2: 1.2 }); b.tube(1.2, 2.2, 0, 3.7, 2.7, 0, 1.2, 'paint', '#c9cdc9', { sides: 14, r2: .6 }); b.box(-1.5, .95, -1, 3.4, 3.1, 1); b.look(3.5, 1, -.3, 4.2, 2.2, .3, 'steel', GRAY)
  } },
  pipes: { l: 6, d: 5, h: 3, draw(b) { for (const z of [-1.5, 1.5]) if (b.r() < .8) { b.moved(0, z, () => { b.box(-2.8, 0, -.95, 2.8, 1.9, -.75, 'concrete', '#bdbdb4'); b.box(-2.8, 0, .75, 2.8, 1.9, .95, 'concrete', '#bdbdb4'); b.box(-2.8, 1.9, -.95, 2.8, 2.1, .95, 'concrete', '#bdbdb4') }) } else b.pipes(0, z, 'x', 5, 0, '#7d868a') } },
  scaffold: { l: 12.4, d: 2, h: 5, draw(b) {
    b.slab(-6, -.9, 2.4, .9, TOP, .12, 'planks', '#b99a6c'); b.stairs(6, 0, 'w', 0, TOP, 1.6); b.rail(-6, -.9, 2.4, -.9, TOP); b.rail(-6, -.9, -6, .9, TOP)
    for (let x = -6; x < 2.5; x += 2.8) for (const z of [-.85, .85]) { b.box(x - .05, 0, z - .05, x + .05, TOP + 2, z + .05, 'steel', GRAY); if (x < 2) b.beam(x, 0, z, x + 2.8, TOP, z, .05, GRAY) }
    b.box(-4.9, 0, -.5, -2.7, 1.3, .5, 'brick', '#b59482'); b.box(-5.6, TOP, -.8, -4.8, TOP + .8, 0, 'brick', '#b59482'); b.spot(-1, TOP, 0); b.nest(-4, TOP, .4)
  } },
  digger: { l: 7.4, d: 2.9, h: 3.2, draw(b) {
    for (const z of [-1.05, 1.05]) b.box(-3, 0, z - .35, .8, .9, z + .35, 'steel', '#2c3033'); b.box(-3.2, .9, -1.2, .9, 1.9, 1.2, 'paint', YELLOW); b.box(-.6, 1.9, -1.2, .8, 3.1, 0, 'dark', '#1c2226'); b.look(-.7, 3.05, -1.25, .9, 3.2, .05, 'paint', YELLOW)
    b.beam(.6, 1.6, .5, 2.6, 3.9, .5, .35, YELLOW); b.beam(2.6, 3.9, .5, 3.4, 1, .5, .28, YELLOW); b.box(2.8, 0, -.1, 3.7, 1.1, 1.1, 'steel', DARK)
  } },
  // Walls that are not a house yet.
  walls: { l: 8, d: 5.4, h: 2.6, draw(b) {
    const g = between(b.r, -3, .8), w = (...a) => b.wall(...a, 'brick', '#b59482'), s = b.r() < .5 ? 1 : -1
    b.wall('x', s * 2.4, -3.9, 3.9, 0, 2.5, 'brick', '#b59482', [[g, g + 1.8], [g > -1 ? -3.4 : 2, g > -1 ? -1.9 : 3.5, 1.05, 2]].filter(([a], i, l) => !i || Math.abs(a - l[0][0]) > 1.9), .25); w('z', -3.8, -2.2, 2.2, 0, 1.2); b.box(3.7, 0, -s * 2.2, 3.95, 1, s * .4, 'brick', '#b59482'); b.box(-.6, 0, -s * 2.5, 2.4, .5, -s * 2.25, 'brick', '#b59482'); b.spot(0, 0, 0)
  } }
}

// Fills a lane: along x at a place across, or the other way around. Every piece
// is separated from the next by a way, and not all begin at the same place.
export function lane(b, F, along, at, from, to, deep, list, once) {
  const { r } = b, fits = u => list.filter(([k]) => PIECES[k].l <= to - u && PIECES[k].d <= deep + .1 && !(once.has(k)))
  let u = from + between(r, 0, 1.6), last = null, put = 0
  for (let l; (l = fits(u)).length;) {
    const other = l.filter(([k]) => k !== last), k = weigh(r, other.length ? other : l), p = PIECES[k], m = u + p.l / 2, v = at + between(r, -.5, .5) * Math.max(0, deep - p.d)
    const flip = r() < .5 ? 1 : -1, over = r() < .5 ? 1 : -1, run = f => along === 'x' ? b.moved(m, v, f) : b.across(() => b.moved(m, v, f))
    let ok = false
    run(() => {
      if (!(ok = b.free(-p.l / 2, -p.d / 2, p.l / 2, p.d / 2, 0, p.h, 1.3))) return
      b.turned(flip, over, () => p.draw(b)); b.take(-p.l / 2, -p.d / 2, p.l / 2, p.d / 2, 0, p.h); put++
      if (['tunnel', 'gallery', 'office', 'shed', 'span', 'rack', 'stacker', 'mixer', 'digger'].includes(k)) once.add(k)
    })
    if (ok) { last = k; u += p.l + between(r, 1.9, 3.1) } else u += 1.5
  }
  return put
}
// The first piece of each half is one to climb, where there is room for it: later
// there may be none.
const CLIMB = ['rack', 'carrier', 'span', 'steps', 'scaffold', 'gallery', 'stage', 'pair']
export const rise = (b, F, m, list) => s => {
  const { r } = b, l = list.filter(([k]) => CLIMB.includes(k)); if (!l.length) return
  for (let i = 0; i < 40; i++) {
    const k = weigh(r, l), p = PIECES[k], along = r() < .5, w = (along ? p.l : p.d) / 2, d = (along ? p.d : p.l) / 2, lo = m + w, hi = F.LONG - 12.6 - w, Z = F.SIDE - 1.2 - d
    if (hi < lo || Z < 0) continue
    const x = between(r, lo, hi), z = between(r, -Z, Z), flip = r() < .5 ? 1 : -1, over = r() < .5 ? 1 : -1
    if (!b.free(x - w, z - d, x + w, z + d, 0, p.h, 1.3)) continue
    b.moved(x, z, () => along ? b.turned(flip, over, () => p.draw(b)) : b.across(() => b.turned(flip, over, () => p.draw(b)))); b.take(x - w, z - d, x + w, z + d, 0, p.h); (F.had ??= {})[s] = k
    return
  }
}
// The plan of a half: which way its lanes run.
export function plan(b, F, m, list, s) {
  const { SIDE, LONG } = F, E = LONG - 10.4, { r } = b, how = pick(r, ['along', 'across', 'both']), once = new Set(['rack', 'span', 'gallery'].filter(k => k === F.had?.[s]))
  const cut = (from, to, n) => { const w = (to - from + 2.3) / n; return Array.from({ length: n }, (_, i) => [from + i * w + (w - 2.3) / 2, w - 2.3]) }
  const S = SIDE - .7
  F.how = how
  if (how === 'along') for (const [at, deep] of cut(-S, S, SIDE > 16 && r() < .5 ? 5 : 4)) lane(b, F, 'x', at, Math.abs(at) < 6.5 ? m : 1.4, E, deep, list, once)
  else if (how === 'across') for (const [at, deep] of cut(m, E, r() < .5 ? 2 : 3)) lane(b, F, 'z', at, -S, S, deep, list, once)
  else {
    const x = m + 5.4, side = r() < .5 ? 1 : -1
    lane(b, F, 'z', m + 2.5, -S, S, 5, list, once)
    for (const [at, deep] of cut(-S, S, 4)) lane(b, F, 'x', at * side, x + 2, E, deep, list, once)
  }
}
// What is small, in what is left, and points to visit all over.
export function rest(b, F, m, small, home, per) {
  const { LONG, SIDE } = F
  F.half(() => {
    cover(b, m, -SIDE + .2, LONG - 10, SIDE - .2, { l: small, per, gap: 1.6, most: 7, edge: false })
    cover(b, LONG - 9.5, -SIDE + .2, LONG - 5, SIDE - .2, { l: home, per: 45, gap: 1.6, most: 3, sure: true })
    for (const [x, z] of [[8, -4], [8, 4.2], [14, 0], [LONG - 11, -7], [LONG - 11, 7], [5, SIDE - 2], [12, -SIDE + 2], [3, -8]]) b.spot(x, 0, z)
  })
}
export const done = (F, middle, more) => ({ plan: { turn: F.turn, middle, how: F.how }, starts: F.starts, indoors: .16, levels: [0, TOP], long: F.LONG, wide: F.SIDE + .5, middle: { name: middle?.name ?? 'Middle', x: 6, z: 7 }, ...more })

// ================ cars
export function cars(b) {
  const F = open(b, [27, 32], [15, 18.5]), { r } = b, middle = pick(r, [bus, gantry, heap, heap, null, null]), m = (middle?.m ?? 1) + 1.6
  ground(b, F)
  middle?.build(b)
  // A place for the crane or the bus to be seen, and to walk around it.
  b.take(-m + .4, -5.6, m - .4, 5.6, 0, 3, 'way')
  const list = [['rack', 4], ['carrier', 3], ['parked', 3], ['stacks', 3], ['file', 2], ['pressed', 2], ['office', 2], ['shed', 1]]
  bays(b, F, m + 1, WALLS['cars'])
  // Walls of what was pressed.
  const high = (x, z, along) => { const f = () => { for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) b.look(-3.05 + i * 1.525 + .02, k * 1.22, -1.15 + (i + k & 1) * .08, -1.56 + i * 1.525, k * 1.22 + 1.21, 1.15 - (i * k & 1) * .08, 'scrap', pick(b.q, PRESSED)); b.box(-3.05, 0, -1.15, 3.05, 4.88, 1.15) }; along === 'x' ? b.moved(x, z, f) : b.moved(x, z, () => b.across(f)) }
  ends(b, F.half, { ...F, high, two: true, more: 2, m, first: rise(b, F, m, list) })
  F.half(s => plan(b, F, m, list, s))
  rest(b, F, 1.5, [['tyres', 3], ['car', 2], ['barrels', 3], ['block', 2], ['cubes', 1], ['skip', 1]], [['car', 3], ['tyres', 2], ['skip', 1], ['pallets', 2]], 34)
  return done(F, middle)
}

// ================ containers
export function depot(b) {
  const F = open(b, [28, 33], [15, 18.5]), { r } = b, middle = pick(r, [loader, loader, loader, cross, cross]), m = (middle?.m ?? 1) + 1.6
  ground(b, F, 'concrete', '#c3c2ba')
  middle?.build(b)
  b.take(-m + .4, -5.6, m - .4, 5.6, 0, 3, 'way')
  bays(b, F, m + 1, WALLS['depot'])
  F.half(() => plan(b, F, m, [['stack', 3], ['pair', 3], ['span', 5], ['tunnel', 1], ['steps', 3], ['corner', 3], ['lorry', 3], ['stacker', 3], ['office', 1]]))
  ends(b, F.half, { ...F, two: r() < .4 })
  // Paint on the ground.
  for (const z of [-4.6, 4.6]) b.look(-F.LONG + 6, .005, z - .06, F.LONG - 6, .015, z + .06, 'paint', '#d9b52a')
  rest(b, F, 1.5, [['reel', 2], ['pallets', 3], ['barrier', 3], ['fork', 2], ['barrels', 2], ['crates', 2]], [['fork', 1], ['pallets', 3], ['crates', 3], ['reel', 1]], 34)
  return done(F, middle)
}
// A crane over a lorry, with the next container on its hook.
const loader = {
  name: 'Crane', m: 5.6,
  build(b) {
    const X = 4.6, Z = 4.8, H = 7.4, c = YELLOW
    for (const z of [-Z, Z]) {
      for (const x of [-X, X]) { b.box(x - .3, 0, z - .3, x + .3, .7, z + .3, 'steel', DARK); b.box(x - .17, .7, z - .17, x + .17, H - .5, z + .17, 'paint', c); b.take(x - .35, z - .35, x + .35, z + .35, 0, 3) }
      b.look(-X - .4, H - .5, z - .2, X + .4, H, z + .2, 'paint', c); b.look(-F0, .01, z - .06, F0, .09, z + .06, 'steel', '#8d6a55')
    }
    for (const x of [-1.2, 1.2]) b.look(x - .2, H, -Z - 1, x + .2, H + .5, Z + 1, 'paint', c)
    b.turned(b.r() < .5 ? 1 : -1, 1, () => { lorry(b, 0, false); b.take(-5.2, -1.3, 5.2, 1.3, 0, 3.7) })
    b.look(-1.5, H + .5, -1, 1.5, H + 1.1, 1, 'steel', DARK); for (const x of [-2.4, 2.4]) b.beam(0, H + .5, 0, x, 6.1, 0, .05, DARK)
    b.container(0, 3.5, 0, 'x', pick(b.q, b.paints)); b.spot(0, 0, 2.6); b.spot(0, 0, -2.6)
  }
}
const F0 = 16
// Two containers across, a plank from roof to roof, and boxes to get up.
const cross = {
  name: 'Crossing', m: 4.4,
  build(b) {
    const t = b.r() < .5 ? 1 : -1, g = 1.9
    b.turned(1, t, () => {
      for (const s of [-1, 1]) {
        const z = s * 1.2; b.container(s * (g + .9), 0, z, 'z', pick(b.q, b.paints)); b.take(s * (g + .9) - 1.25, z - 3.1, s * (g + .9) + 1.25, z + 3.1, 0, TOP)
        b.crate(s * (g + .6), 0, z + s * 3.8, 1.25); b.take(s * (g + .6) - .7, z + s * 3.8 - .7, s * (g + .6) + .7, z + s * 3.8 + .7, 0, 1.3); b.spot(s * (g + .9), TOP, z); b.box(s * (g + .9) - .5, TOP, z - s * 2.8 - .3, s * (g + .9) + .5, TOP + .85, z - s * 2.8 + .3, 'crate', '#a88255')
      }
      b.box(-g + .1, TOP, -.5, g - .1, TOP + .09, .5, 'planks', '#b99a6c'); b.spot(0, 0, 0)
    })
  }
}

// ================ everything there is
// A yard of whatever came in: each half draws a few kinds of pieces out of all of
// them, so that there is no end to what may stand next to what.
const GROUNDS = [['dirt', '#ffffff'], ['dirt', '#d8cdb8'], ['concrete', '#c3c2ba'], ['concrete', '#a9aba4']]
const SMALL = [['tyres', 3], ['block', 3], ['pallets', 3], ['barrels', 3], ['crates', 2], ['reel', 2], ['barrier', 2], ['skip', 1], ['cubes', 1], ['bags', 2], ['fork', 1], ['car', 1]]
const some = (r, l, n) => { const rest = l.slice(), out = []; while (out.length < n && rest.length) out.push([rest.splice(r() * rest.length | 0, 1)[0], 1 + (r() * 4 | 0)]); return out }
export function mixed(b) {
  const F = open(b, [27, 33], [15, 18.5]), { r } = b, middle = pick(r, [bus, gantry, heap, loader, cross, null]), m = (middle?.m ?? 1) + 1.6
  ground(b, F, ...pick(r, GROUNDS))
  middle?.build(b)
  b.take(-m + .4, -5.6, m - .4, 5.6, 0, 3, 'way')
  const list = [...some(r, Object.keys(PIECES), 7), ...some(r, ['rack', 'span', 'steps', 'scaffold', 'gallery', 'stage', 'pair'], 2)]
  bays(b, F, m + 1, WALLS['mixed'])
  ends(b, F.half, { ...F, two: true, more: 1 + (r() * 2 | 0), m, first: rise(b, F, m, list) })
  F.half(s => plan(b, F, m, list, s))
  rest(b, F, 1.5, some(r, SMALL.map(([k]) => k), 6), [['pallets', 3], ['crates', 2], ['skip', 1], ['tyres', 2]], 32)
  return done(F, middle)
}

// ================ a house that is not finished
const UP = 3
// Columns, a floor on them and maybe a half of the next one. stairs: the side
// they are at, where they arrive, and which way one goes down.
function frame(b, x1, z1, x2, z2, { stairs, bridge, top }) {
  const nx = Math.max(1, Math.round((x2 - x1) / 4.6)), nz = Math.max(1, Math.round((z2 - z1) / 4.6)), C = ['concrete', '#b7b6ae'], gaps = [], hole = []
  b.take(x1 - .3, z1 - .3, x2 + .3, z2 + .3, 0, 7, 'house')
  for (const [side, u, dir] of stairs) {
    // Steps go up along the outside, to a landing.
    const n = side === 'n', at = n ? z1 : z2, out = n ? -1 : 1, e = u + dir * 12 * .36, l1 = Math.min(u, u - dir * 2.2), l2 = l1 + 2.2, o1 = Math.min(at, at + out * 2), o2 = o1 + 2
    b.stairs(e, at + out * 1.05, dir > 0 ? 'w' : 'e', 0, UP, 1.8); b.slab(l1, o1, l2, o2, UP, .2, 'planks', '#b99a6c'); b.rail(l1, at + out * 2, l2, at + out * 2, UP); b.rail(u - dir * 2.2, o1, u - dir * 2.2, o2, UP)
    for (const x of [l1 + .1, l2 - .1]) b.box(x - .06, 0, at + out * 1.9 - .06, x + .06, UP - .2, at + out * 1.9 + .06, 'steel', GRAY)
    b.take(Math.min(l1, e - 1.3), o1 - .1, Math.max(l2, e + 1.3), o2 + .1, 0, 5, 'way'); gaps.push([side, l1 + .1, l2 - .1]); b.take(l1 - .2, Math.min(at, at - out * 1.9), l2 + .2, Math.max(at, at - out * 1.9), UP, UP + 2, 'way')
  }
  if (bridge) { gaps.push(bridge); b.take(x1, bridge[1] - .2, x1 + 1.8, bridge[2] + .2, UP, UP + 2, 'way') }
  const in1 = [between(b.r, x1 + 2.2, x2 - 4.6), between(b.r, z1 + 2.3, z2 - 4.7)]
  if (b.r() < .6 && z2 - z1 > 8) hole.push([in1[0], in1[1], in1[0] + 2.8, in1[1] + 2.4])
  b.slab(x1, z1, x2, z2, UP, .3, ...C, hole)
  for (const h of hole) b.fence(...h, UP)
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    const x = x1 + .25 + (x2 - x1 - .5) * i / nx, z = z1 + .25 + (z2 - z1 - .5) * j / nz, tall = top && (top > 0 ? i > nx / 2 : i < nx / 2)
    b.box(x - .22, 0, z - .22, x + .22, UP - .3, z + .22, ...C); if (tall) b.box(x - .22, UP, z - .22, x + .22, UP + 3, z + .22, ...C)
    else for (const [p, s] of [[-.12, -.12], [.12, .12], [-.12, .12], [.12, -.12]]) b.beam(x + p, UP, z + s, x + p, UP + .75, z + s, .03, RUST)
  }
  // The next floor covers a half.
  if (top) { const m = (x1 + x2) / 2; b.slab(top > 0 ? m : x1, z1, top > 0 ? x2 : m, z2, UP + 3.3, .3, ...C); b.lamp((top > 0 ? m + x2 : x1 + m) / 2, UP + 3, (z1 + z2) / 2, .9) }
  b.fence(x1 + .1, z1 + .1, x2 - .1, z2 - .1, UP, gaps, (a, c, d, e, y) => { const l = Math.max(Math.abs(d - a), Math.abs(e - c)); b.q() < .45 && l < 9 ? b.parapet(1, '#b59482')(a, c, d, e, y) : b.rail(a, c, d, e, y, ORANGE) })
  // A few walls below, never all around.
  const w = (along, at, a, e) => { if (e - a > 2 && b.r() < .5) { const g = between(b.r, a + .3, e - 1.6); b.wall(along, at, a, e, 0, UP - .3, 'brick', '#b59482', b.r() < .5 && e - a > 2.6 ? [[g, g + 1.3, 1.05, 2.1]] : [], .22) } }
  const dx = (x2 - x1 - .5) / nx, dz = (z2 - z1 - .5) / nz
  for (let i = 0; i < nx; i++) for (const z of [z1 + .25, z2 - .25]) if (i % 2 === (z > (z1 + z2) / 2 ? 0 : 1)) w('x', z, x1 + .47 + i * dx, x1 + .03 + (i + 1) * dx)
  for (let j = 0; j < nz; j++) w('z', nx > 1 ? x1 + .25 + dx * (1 + (b.r() * (nx - 1) | 0)) : (x1 + x2) / 2, z1 + .47 + j * dz, z1 + .03 + (j + 1) * dz)
  for (const x of [x1 + dx * .5, x2 - dx * .5]) b.lamp(x, UP - .3, (z1 + z2) / 2, .9)
  cover(b, x1 + .6, z1 + .6, x2 - .6, z2 - .6, { l: [['pallets', 3], ['crates', 2], ['barrels', 2], ['sleepers', 2]], per: 30, gap: 1.5, most: 3 })
  cover(b, x1 + .4, z1 + .4, x2 - .4, z2 - .4, { y: UP, l: [['pallets', 3], ['bags', 2], ['crate', 2], ['block', 2]], per: 24, gap: 1.4, most: 4 })
  b.spot((x1 + x2) / 2, 0, (z1 + z2) / 2); b.spot(x1 + 1.2, UP, z1 + 1.2); b.spot(x2 - 1.2, UP, z2 - 1.2); b.nest(x1 + 1, UP, z2 - 1); b.nest(x2 - 1, UP, z1 + 1)
}
// A hole in the ground with steps at both ends.
function pit(b, F, x1, z1, x2, z2) {
  const n = 4, run = .42, side = (...a) => b.box(a[0], DITCH - .4, a[1], a[2], -.02, a[3], 'concrete', '#a9a59a')
  F.holes.push(b.area(x1, z1, x2, z2)); b.box(x1, DITCH - .4, z1, x2, DITCH, z2, 'dirt', '#c9c2b4')
  side(x1 - .25, z1 - .25, x2 + .25, z1); side(x1 - .25, z2, x2 + .25, z2 + .25); side(x1 - .25, z1, x1, z2); side(x2, z1, x2 + .25, z2)
  for (const e of [-1, 1]) for (let i = 0; i < n; i++) { const a = e < 0 ? x1 + i * run : x2 - i * run; b.box(a, DITCH - .1, z1, a - e * run, DITCH + (n - i) * -DITCH / (n + 1), z2, 'concrete', '#b7b3a6', { step: true }) }
  b.take(x1 - 1.3, z1 - .3, x2 + 1.3, z2 + .3, -.1, 3, 'way'); b.take(x1, z1, x1 + n * run + 1, z2, DITCH, 0, 'way'); b.take(x2 - n * run - 1, z1, x2, z2, DITCH, 0, 'way')
  const p = between(b.r, x1 + 3, x2 - 3); b.box(p - .7, -.12, z1 - .4, p + .7, .03, z2 + .4, 'planks', '#b99a6c')
  cover(b, x1 + 2.4, z1 + .1, x2 - 2.4, z2 - .1, { y: DITCH, l: [['crate', 2], ['pallets', 3], ['barrels', 1]], per: 14, gap: 1.2, most: 3 })
  b.spot((x1 + x2) / 2, DITCH, (z1 + z2) / 2); b.spot(p, 0, (z1 + z2) / 2)
}
export function site(b) {
  const F = open(b, [28, 33], [15.5, 18.5]), { r } = b, { SIDE } = F, two = r() < .55, off = !two || F.turn ? 0 : between(r, -3, 3)
  let d, name
  if (two) {
    // Two houses, planks from one to the other.
    const x1 = between(r, 3, 4.6), x2 = x1 + between(r, 7.6, 11), up = between(r, x1 + 2.4, x2 - 4.4), top = r() < .6 ? 1 : 0, side = r() < .5 ? 'n' : 's'
    d = between(r, 3.8, 5.2); name = 'Planks'
    F.half(() => frame(b, x1, off - d, x2, off + d, { stairs: [[side, up, 1]], bridge: ['w', off - .9, off + .9], top }))
    b.turned(1, F.k, () => { b.slab(-x1, off - .9, x1, off + .9, UP, .16, 'planks', '#b99a6c'); for (const v of [-.9, .9]) b.rail(-x1, off + v, x1, off + v, UP, ORANGE) })
    b.spot(0, UP, off * F.k); b.spot(0, 0, 0)
  } else {
    const X = between(r, 6.8, 10), Z = between(r, 4.4, 6.2), u = F.turn ? between(r, -X + 2.4, X - 4.4) : between(r, 2.3, Math.max(2.4, X - 4.4))
    d = Z; name = 'Unfinished house'
    b.turned(1, F.k, () => frame(b, -X, -Z, X, Z, { stairs: F.turn ? [['s', u, 1], ['n', -u, -1]] : [['s', u, 1], ['s', -u, -1]] }))
  }
  // Holes for what comes next, at the side with more room.
  const side = off > 0 ? -1 : 1, w = between(r, 3.4, 4.2), free = SIDE - d - w - 3.9, a = between(r, 1.6, 6), l = between(r, 10.5, 14)
  F.half(() => b.turned(1, side, () => { const z = d + 2.6 - Math.abs(off) + b.r() * Math.max(0, free - .3); pit(b, F, a, z, a + l, z + w) }))
  ground(b, F)
  const list = [['pipes', 3], ['scaffold', 3], ['digger', 2], ['mixer', 2], ['walls', 3], ['steps', 2], ['office', 2]]
  bays(b, F, d + 3, WALLS.site)
  ends(b, F.half, { ...F, two: true, first: rise(b, F, d + 2.6, list) })
  F.half(s => plan(b, F, 1.4, list, s))
  rest(b, F, 1.5, [['pallets', 3], ['reel', 2], ['block', 3], ['bags', 2], ['pipes', 1], ['machine', 1]], [['pallets', 3], ['bags', 2], ['skip', 1], ['crates', 2]], 32)
  // The crane that will lift the rest of it.
  const X = 9, Z = -SIDE - 5, H = 27
  for (const [p, q] of [[-.8, -.8], [.8, -.8], [.8, .8], [-.8, .8]]) b.beam(X + p, 0, Z + q, X + p, H, Z + q, .16, YELLOW)
  for (let y = 0; y < H; y += 1.8) for (const s of [-1, 1]) { b.beam(X - .8, y, Z + s * .8, X + .8, y + 1.8, Z + s * .8, .08, YELLOW); b.beam(X + s * .8, y, Z - .8, X + s * .8, y + 1.8, Z + .8, .08, YELLOW) }
  b.beam(X + 9, H, Z, X - 26, H, Z, .7, YELLOW); b.look(X + 6, H - 1.6, Z - .8, X + 9, H, Z + .8, 'concrete', '#a9a59a'); b.beam(X, H + 4, Z, X - 20, H + .3, Z, .1, DARK); b.beam(X, H + 4, Z, X + 8, H + .3, Z, .1, DARK); b.beam(X, H, Z, X, H + 4, Z, .3, YELLOW); b.beam(X - 17, H, Z, X - 17, H - 9, Z, .05, DARK)
  return done(F, { name }, { levels: [DITCH, 0, UP], indoors: .3 })
}

// How a row between two lanes is split into lots: one long one, two that need not
// be alike, or three small ones with an alley after each. All from m on, W long.
export function parcels(r, m, W, gap) {
  const n = r() < .22 ? 1 : W > 21 && r() < .32 ? 3 : 2, free = W - (n - 1) * gap, least = 6.2, w = Array.from({ length: n }, () => .5 + r()), sum = w.reduce((a, v) => a + v, 0), l = []
  let x = m
  for (const v of w) { const e = x + least + (free - least * n) * v / sum; l.push([x, e]); x = e + gap }
  return l
}
// Not every front is in one line with the next: how far a lot stands back on both sides.
export const back = (r, d) => [0, 1].map(() => r() < .45 && d > 8.5 ? r() * Math.min(2.4, d - 7.5) * .5 + .3 : 0)

// The roads of a half, and the lots between them. Not always two rows with a road
// in the middle: that is one of these, and each half has one of its own.
//
//   rows    a road straight to the middle, rows of lots beside it
//   bend    the road jumps to the side half way
//   bricks  two lots in one column and three in the other: no road goes through
//   place   one of the lots is an open place
//
// make(cell) builds on a lot and gives something back when one can walk on its roof.
// place(cell) fills an open one, link(x1, x2, z) goes from roof to roof, over(x1, x2,
// z1, z2) hangs over an alley, jut(x1, z1, x2, z2, v) is a house that sticks out of the
// wall around. only: with the road of the middle as it is.
export function web(b, F, m, s, { shift, lane, edge, gap, only, make, place, link, over, jut }) {
  const r = b.r, W = F.LONG - 9.6 - m, S = F.SIDE, form = only || W < 17.2 ? 'rows' : weigh(r, [['rows', 2], ['bend', 3], ['bricks', 3], ['place', 3]]), cells = [], lanes = []
  if (form === 'rows') {
    for (const v of [-1, 1]) parcels(r, m, W, gap).forEach(([x1, x2], col) => { const z1 = v < 0 ? -S + edge : shift + lane, z2 = v < 0 ? shift - lane : S - edge, [p, t] = back(r, z2 - z1); cells.push({ x1, x2, z1: z1 + p, z2: z2 - t, v, col }) })
    lanes.push({ x1: m, x2: F.LONG - 9, z: shift, w: lane })
  } else {
    gap = Math.max(gap, 3.3)
    const x = m + W * between(r, .44, .56), three = form === 'bricks' ? r() * 2 | 0 : -1, side = r() < .5 ? 1 : -1, w = between(r, 1.9, 2.5), lim = Math.max(1.4, S - edge - w - 7.6)
    for (const col of [0, 1]) {
      const x1 = col ? x + gap / 2 : m, x2 = col ? m + W : x - gap / 2, n = col === three ? 2 : 1, k = n > 1 ? between(r, 1.6, 1.9) : w, d = (S - edge) * 2 / 3
      const at = n > 1 ? [-d / 2 - k * .3 + between(r, -.4, .4), d / 2 + k * .3 + between(r, -.4, .4)] : [form === 'bricks' ? between(r, -1.2, 1.2) : side * (col ? -1 : 1) * between(r, .62, 1) * lim]
      let z = -S + edge; for (const c of [...at, S - edge + k]) { cells.push({ x1, x2, z1: z, z2: c - k, v: c === at[0] ? -1 : c > S - edge ? 1 : r() < .5 ? -1 : 1, col }); z = c + k }
      for (const c of at) lanes.push({ x1: col ? x : m, x2: col ? F.LONG - 9 : x, z: c, w: k })
    }
    b.take(x - 1.1, -S + edge, x + 1.1, S - edge, 0, 3, 'way')
    if (form === 'place') pick(r, cells).open = true
  }
  // Which of them lie side by side, with an alley between: from one roof to the other.
  const pairs = []
  for (const a of cells) for (const c of cells) if (!a.open && !c.open && c.col === a.col + 1 && (form !== 'rows' || a.v === c.v && !a.col)) { const lo = Math.max(a.z1, c.z1), hi = Math.min(a.z2, c.z2); if (hi - lo > 5.3 && !a.pair && !c.pair) { a.pair = c.pair = true; a.over = c.over = between(r, lo + 2.6, hi - 2.6); pairs.push([a, c]) } }
  // At least one roof here can be walked on, and it is not the one next to a middle that
  // has a way up for this side only.
  const near = cells.filter(c => !c.col && !c.open), far = cells.filter(c => c.col && !c.open)
  if (F.climbs === -s && near.length) pick(r, near).roof = true
  else if (F.climbs !== s && (far.length || near.length)) pick(r, far.length ? far : near).roof = true
  if (jut) for (const v of [-1, 1]) if (r() < .5) { const l = between(r, 3.2, 6.5), x = between(r, m + 1.5, F.LONG - 10 - l), d = edge - 1.45; if (d > 1.2 && b.free(x - .6, v > 0 ? S - d : -S, x + l + .6, v > 0 ? S : -S + d, 0, 3)) { jut(x, v > 0 ? S - d : -S, x + l, v > 0 ? S + .1 : -S + d, v); b.take(x, v > 0 ? S - d : -S, x + l, v > 0 ? S : -S + d, 0, 6) } }
  for (const c of cells) { if (c.open) { b.take(c.x1 + .6, (c.z1 + c.z2) / 2 - .8, c.x2 - .6, (c.z1 + c.z2) / 2 + .8, 0, 2, 'way'); place(c) } else c.top = make(c) }
  for (const [a, c] of pairs) if (a.top && c.top) link(a.x2 - .3, c.x1 + .3, a.over); else over(a.x2, c.x1, Math.max(a.z1, c.z1), Math.min(a.z2, c.z2))
  if (form === 'rows') for (const a of cells) for (const c of cells) if (c.v === a.v && c.col === a.col + 1) { const x = (a.x2 + c.x1) / 2, z1 = a.v < 0 ? -S + edge : shift + lane, z2 = a.v < 0 ? shift - lane : S - edge; b.take(x - 1.1, z1, x + 1.1, z2, 0, 3, 'way'); b.spot(x, 0, (z1 + z2) / 2); if (a.col) over(a.x2, c.x1, Math.max(a.z1, c.z1), Math.min(a.z2, c.z2)) }
  for (const c of cells) if (c.col === 1 && form !== 'rows') b.spot(c.x1 - gap / 2, 0, (c.z1 + c.z2) / 2)
  for (const { x1, x2, z } of lanes) { b.take(x1, z - .8, x2, z + .8, 0, 2, 'way'); b.spot(x1 + 3, 0, z); b.spot((x1 + x2) / 2, 0, z); b.spot(x2 - 3, 0, z) }
  for (const v of [-1, 1]) { const z = v * (S - edge / 2); b.take(m, z - .7, F.LONG - 9, z + .7, 0, 2, 'way'); for (const x of [m + 4, m + W * .5, m + W - 3]) b.spot(x, 0, z) }
  ;(F.forms ??= []).push(form)
  return lanes
}
