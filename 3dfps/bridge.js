// The train bridge, over a gorge in the snow. What stays: the two cliffs, the
// deck, its piers and trusses, the river. What is new for each seed: the train
// that stopped on it, the sheds and walks beside and over it, the catwalks under
// the deck, and what lies down in the valley.
//
//   two walkways, one on each side of the train
//   through the wagons, and over their roofs
//   a catwalk or two under the deck
//   and the far way, down to the river and up again
import { Build, BLUE, RUST, SAND, TEAL, GRAY, DARK, YELLOW, GREEN, ORANGE, RED } from './build.js'
import { lowPlan } from './plan.js'
import { dice } from './shared.js'
import { house } from './house.js'
import { cover, pick, between, weigh } from './props.js'

const LONG = 62, CLIFF = 36, DECK = 8.6, SIDE = 20, DEEP = -12, TOP = 4, FLOOR = 1, river = 5.5

const THEME = {
  walls: [['#7f5a48', '#b5a68c'], ['#5f7480', '#a7b0b0'], ['#8a8f78', '#b9b49c'], ['#93604a', '#8f8a7c']],
  wallM: 'panel', roofM: 'planks', roofC: '#b3a48c', rail: '#a8b0b4', post: '#5d6a70',
  rooms: ['store', 'power', 'office', 'shop'], homeRooms: ['wait', 'lockers', 'office', 'bunks'],
  boxes: [BLUE, RUST, TEAL, GREEN, ORANGE, SAND],
  long: [['barrier', 3], ['sleepers', 3], ['crates', 2], ['barrels', 2], ['bags', 2]],
  close: [['container', 2], ['tunnel', 2], ['crates', 3], ['pump', 2], ['reel', 2], ['sleepers', 2], ['bags', 2]],
  home: [['sleepers', 2], ['crates', 3], ['drift', 3], ['container', 2], ['bags', 2]],
  valley: [['boulder', 4], ['rocks', 4], ['drift', 3], ['sleepers', 1], ['culvert', 1]],
  roof: [['crates', 3], ['bags', 3], ['barrier', 2]], below: [['crate', 3], ['barrels', 2], ['barrier', 1]]
}
const COLORS = ['#7d3f33', '#3f5f72', '#6b7350', '#8c6a3c', '#59606a', '#7b4a5a']

// ---- wagons. All are three meters wide, with the roof or a walk at TOP, which
// makes a high way of the whole train.
function under(b, x1, x2) {
  b.box(x1, .55, -1.5, x2, FLOOR, 1.5, 'steel', DARK)
  for (const x of [x1 + 1.5, x2 - 1.5]) {
    b.box(x - 1, .05, -.95, x + 1, .55, .95, 'steel', '#363c40')
    for (const u of [-.6, .6]) for (const s of [-1, 1]) b.tube(x + u, .47, s * .78, x + u, .47, s * .95, .42, 'steel', '#5a5f62', { sides: 14 })
  }
  for (const [x, s] of [[x1, -1], [x2, 1]]) for (const z of [-.95, .95]) b.tube(x, .8, z, x + s * .32, .8, z, .12, 'steel', DARK, { sides: 8 })
}
const WAGONS = {
  box(b, x1, x2, c) {
    under(b, x1, x2)
    const m = (x1 + x2) / 2, two = x2 - x1 > 10.5, doors = two ? [m - (x2 - x1) / 4, m + (x2 - x1) / 4] : [m]
    const shut = b.r() < .4 ? (b.r() < .5 ? -1 : 1) : 0
    for (const s of [-1, 1]) {
      const open = doors.filter((_, i) => two ? !(shut && i === (shut > 0 ? 0 : 1) && s === shut) : s !== shut)
      b.wall('x', s * 1.42, x1, x2, FLOOR, TOP - .2, 'corr', c, open.map(x => [x - .9, x + .9, 0, 2.3]), .16)
      for (const x of open) { steps(b, x, s); b.look(x + 1, FLOOR + .05, s * 1.52 - .03, x + 2.7, FLOOR + 2.35, s * 1.52 + .03, 'panel', c) }
    }
    ends(b, x1, x2, c, 'corr'); b.box(x1, TOP - .2, -1.55, x2, TOP, 1.55, 'plate', '#8f9698')
    for (const x of doors) b.lamp(x, TOP - .2, 0, .75)
    if (b.q() < .7) b.crate(x1 + .8, FLOOR, pick(b.q, [-.75, .75]), 1.1)
    if (b.q() < .7) b.crate(x2 - .8, FLOOR, pick(b.q, [-.75, .75]), 1.1)
    b.spot(m, FLOOR, 0)
  },
  coach(b, x1, x2, c) {
    under(b, x1, x2)
    for (const s of [-1, 1]) {
      const door = s > 0 ? x2 - 1.5 : x1 + 1.5, open = [[door - .7, door + .7, 0, 2.2]]
      for (let x = x1 + .8; x + 1.5 < x2 - .4; x += 2) if (x + 1.4 < door - .9 || x > door + .9) open.push([x, x + 1.4, 1.05, 2.05])
      b.wall('x', s * 1.42, x1, x2, FLOOR, TOP - .2, 'paint', c, open, .16); steps(b, door, s)
      b.look(x1, FLOOR + .75, s * 1.5 - .02, x2, FLOOR + .9, s * 1.5 + .02, 'paint', '#d8cfae')
    }
    ends(b, x1, x2, c, 'paint'); b.box(x1, TOP - .2, -1.55, x2, TOP, 1.55, 'plate', '#a7adae')
    for (let x = x1 + 3; x < x2 - 3; x += 2) { const s = b.q() < .5 ? -1 : 1; b.box(x - .25, FLOOR, s * .45 - .02, x + .25, FLOOR + .45, s * 1.3, 'cloth', '#7a3f35'); b.box(x + .25, FLOOR, s * .45 - .02, x + .37, FLOOR + 1.1, s * 1.3, 'cloth', '#7a3f35') }
    b.lamp((x1 + x2) / 2 - 2, TOP - .2, 0, .8); b.lamp((x1 + x2) / 2 + 2, TOP - .2, 0, .8); b.spot((x1 + x2) / 2, FLOOR, 0)
  },
  tank(b, x1, x2, c) {
    under(b, x1, x2)
    b.tube(x1 + .4, 2.3, 0, x2 - .4, 2.3, 0, 1.36, 'paint', c, { solid: true, sides: 20 })
    for (const t of [.25, .5, .75]) { const x = x1 + (x2 - x1) * t; b.tube(x - .06, 2.3, 0, x + .06, 2.3, 0, 1.39, 'steel', DARK, { sides: 20, cap: false }) }
    b.box(x1, TOP - .15, -.75, x2, TOP, .75, 'grate', '#c9ced0'); b.tube((x1 + x2) / 2, TOP, 0, (x1 + x2) / 2, TOP + .28, 0, .4, 'steel', GRAY, { sides: 12, solid: true })
    for (const x of [x1 + .4, x2 - .4]) b.box(x - .08, FLOOR, -.7, x + .08, TOP - .15, .7, 'steel', DARK)
  },
  flat(b, x1, x2, c) {
    under(b, x1, x2)
    const n = x2 - x1 > 12.6 ? 2 : 1, m = (x1 + x2) / 2
    for (let i = 0; i < n; i++) b.container(m + (i - (n - 1) / 2) * 6.2, FLOOR, 0, 'x', pick(b.q, THEME.boxes), n > 1 && i === 1 && b.r() < .6)
    // Over the ends one walks on planks.
    const l = m - n * 3.1, h = m + n * 3.1
    for (const [p, q] of [[x1, l], [h, x2]]) if (q - p > .3) b.box(p, FLOOR + 2.46, -.6, q, FLOOR + 2.6, .6, 'planks', '#b99a6c')
  }
}
function steps(b, x, s) { b.stairs(x, s * 2.94, s > 0 ? 'n' : 's', 0, FLOOR, 1.7) }
function ends(b, x1, x2, c, m) { for (const s of [-1, 1]) b.wall('z', s < 0 ? x1 + .08 : x2 - .08, -1.34, 1.34, FLOOR, TOP - .2, m, c, [[-.65, .65, 0, 2.2]], .16) }

// What may be in the middle of the bridge.
const signal = {
  name: 'Signal house', m: 4.6,
  build(b) {
    const X = 4.4, Z = 6.6, Y = 4.8
    for (const x of [-X + .3, X - .3]) for (const z of [-Z + .3, -2.3, 2.3, Z - .3]) { b.box(x - .22, 0, z - .22, x + .22, Y - .4, z + .22, 'steel', YELLOW); b.take(x - .25, z - .25, x + .25, z + .25, 0, 4, 'post') }
    const c = THEME.walls[b.q() * THEME.walls.length | 0]
    b.take(-X, -Z, X, Z, Y, Y + 4, 'house')
    b.slab(-X - 1.5, -Z, X + 1.5, Z, Y, .4, 'plate', '#99a2a2')
    house(b, { x1: -X, z1: -Z + 1.4, x2: X, z2: Z - 1.4, y: Y, h: 2.8, open: b.r() < .5, m: 'panel', c: c[0], c2: c[1], roofM: 'planks', roofC: '#d8dde0', doors: { w: [null], e: [null], n: [null], s: [null] }, kinds: ['control', 'office'], windows: .95, edge: 'none' })
    // Steps from the roofs of the train, and ladders from the walkways.
    b.fence(-X - 1.5, -Z, X + 1.5, Z, Y, [['w', -.9, .9], ['e', -.9, .9], ['n', -2.6, -1.4], ['s', 1.4, 2.6]], (...a) => b.rail(...a, YELLOW))
    for (const s of [-1, 1]) { b.box(s * (X + 1.5), TOP - .2, -.9, s * (X + 2.7), TOP, .9, 'grate', '#c9ced0'); b.box(s * (X + 1.5), TOP, -.9, s * (X + 1.95), TOP + .4, .9, 'grate', '#c9ced0') }
    b.ladder(-2, -Z - .5, 's', 0, Y); b.ladder(2, Z + .5, 'n', 0, Y)
    b.nest(-X - .8, Y, 3); b.nest(X + .8, Y, -3); b.spot(0, Y, 0)
    b.sign({ x: 0, y: Y + 3.2, z: -Z + 1.35, face: 'n', w: 3.4, h: .6, text: 'SIGNAL BOX', bg: '#23323c' }); b.sign({ x: 0, y: Y + 3.2, z: Z - 1.35, face: 's', w: 3.4, h: .6, text: 'SIGNAL BOX', bg: '#23323c' })
  }
}
// The train broke in two here. Open, with the river below to be seen.
const gap = {
  name: 'Gap', m: 7.4, hole: [-3, -2.6, 3, 2.6],
  build(b) {
    b.fence(-3, -2.6, 3, 2.6, 0, [['w', -.7, .7], ['e', -.7, .7]], (...a) => b.rail(...a, YELLOW))
    b.box(-3.6, -.14, -.6, 3.6, .02, .6, 'planks', '#b99a6c')
    b.take(-3.6, -3, 3.6, 3, 0, 3, 'way')
    for (const s of [-1, 1]) { b.box(s * 4.2, 0, s * 3.4 - .35, s * 6.8, 1.1, s * 3.4 + .35, 'concrete', '#b5b8b6'); b.box(s * 4.6, 0, s * -4.6 - .6, s * 5.8, 1.2, s * -4.6 + .6, 'crate', '#a98556'); b.take(s * 4.2, s * 3.4 - .4, s * 6.8, s * 3.4 + .4, 0, 2); b.take(s * 4.6, s * -4.6 - .6, s * 5.8, s * -4.6 + .6, 0, 2) }
    b.spot(-5, 0, 0); b.spot(5, 0, 0)
  }
}

export function bridge(r, q) {
  const b = new Build(r, q), turn = r() < .5, starts = [[], [], []], T = THEME
  const flip = f => { const seed = r() * 1e9 | 0; b.r = dice(seed); f(1); b.r = dice(seed); b.turned(-1, turn ? -1 : 1, () => f(-1)); b.r = r }
  const middle = pick(r, [signal, signal, gap, null, null]), STOP = 50

  // ---- the train, from the middle to the station
  const wagons = [], kind = () => weigh(r, [['box', 5], ['coach', 3], ['tank', 2], ['flat', 2]])
  let x = middle ? middle.m + (middle === signal ? 1.7 : 1) : 0
  if (!middle) { const half = between(r, 4.4, 6); wagons.push({ x1: -half, x2: half, kind: pick(r, ['box', 'coach', 'box', 'flat']), mid: true, c: r() }); x = half }
  while (x < STOP - 9) {
    const g = wagons.length || middle ? between(r, 1.9, 2.5) : 0, l = Math.min(between(r, 8, 13.4), STOP - x - g)
    let k = kind()
    if (k === wagons.at(-1)?.kind && (k === 'tank' || k === 'flat')) k = 'box'
    wagons.push({ x1: x + (middle && !wagons.length ? 0 : g), x2: x + g + l, kind: k, c: r(), gap: g, from: x })
    x += g + l
  }
  const last = wagons.at(-1).x2

  // ---- the houses at the stations, with a footbridge over the train
  const E1 = 42, E2 = E1 + between(r, 9, 10.5), foot = between(r, E1 + 1.6, Math.min(E2, last) - 3.4), out = between(r, 13, 14.4)
  // ---- sheds and high walks on the deck
  const sheds = [], high = r() < .6 ? pick(r, [-1, 1]) : 0
  for (const s of [-1, 1]) if (r() < .75) { const w = between(r, 5.5, 8), at = between(r, 9, 31 - w); sheds.push({ s, x1: at, x2: at + w, plank: r() < .6 }) }

  // ---- under the deck, made like on the rig
  const o = { field: 29.4, side: DECK, low: { y: -4, style: 'catwalk', at: 6.2, wide: 1.5, rooms: .5 } }
  const mid = middle?.m || 3, low = lowPlan(r, o, { turn, segs: [{ x1: mid + 2, x2: 15 }, { x1: 18, x2: 28 }], home: { x1: 28, x2: 40 }, core: { x2: mid }, middle, first: mid })
  // A ladder down the pier, through the rail of the catwalk.
  low.pier = r() < .7 ? 17 : 0

  // ================ the ground that stays
  const holes = [...low.holes(), ...middle?.hole ? [middle.hole] : []]
  b.slab(-CLIFF, -DECK, CLIFF, DECK, 0, .4, 'deck', '#cfd4d4', holes)
  for (const s of [-1, 1]) {
    b.box(s * CLIFF, DEEP - 1, -SIDE - 6, s * (LONG + .4), 0, SIDE + 6, 'snow', '#ffffff', { ground: true })
    // Walls no one gets over, made of rock.
    b.box(s * CLIFF, 0, -SIDE - 6, s * (LONG + 5), 40, -SIDE, null, '', { thin: true, air: true }); b.box(s * CLIFF, 0, SIDE, s * (LONG + 5), 40, SIDE + 6, null, '', { thin: true, air: true })
    b.box(s * LONG, 0, -SIDE - 6, s * (LONG + 5), 40, SIDE + 6, null, '', { thin: true, air: true })
    for (const v of [-1, 1]) for (let u = CLIFF + 3; u < LONG + 6; u += 6.5) rough(b, s * u, -1, v * (SIDE + 3.5), 9, 6 + b.q() * 7, 7.4)
    for (let v = -18; v <= 18; v += 7.2) if (Math.abs(v) > 4) rough(b, s * (LONG + 4), -1, v, 8, 8 + b.q() * 8, 9)
    // The tunnel the train came from.
    b.look(s * (LONG + .2), 0, -4.4, s * (LONG + 5), 7, -2.4, 'concrete', '#a9adab'); b.look(s * (LONG + .2), 0, 2.4, s * (LONG + 5), 7, 4.4, 'concrete', '#a9adab'); b.look(s * (LONG + .2), 4.8, -2.4, s * (LONG + 5), 7, 2.4, 'concrete', '#a9adab'); b.look(s * (LONG + 1), 0, -2.4, s * (LONG + 1.2), 4.8, 2.4, 'dark', '#14181a')
    // The face of the cliff.
    for (let v = -24; v <= 24; v += 6) if (Math.abs(v) < 26) rough(b, s * (CLIFF + 1.4), DEEP - 1, v, 5, 11.6 + (Math.abs(v) < 10 || Math.abs(v) > 19 ? 0 : -1), 8)
  }
  // On and on, to the mountains.
  for (const s of [-1, 1]) {
    b.look(s * CLIFF, DEEP - 1, 26, s * 520, -.5, 520, 'rock', '#a9b0b4', { far: true }); b.look(s * CLIFF, DEEP - 1, -26, s * 520, -.5, -520, 'rock', '#a9b0b4', { far: true }); b.look(s * (LONG + .4), DEEP - 1, -26, s * 520, -.5, 26, 'rock', '#a9b0b4', { far: true })
    b.look(s * (CLIFF - .4), -.5, 26, s * 520, -.02, 520, 'snow', '#ffffff', { far: true }); b.look(s * (CLIFF - .4), -.5, -26, s * 520, -.02, -520, 'snow', '#ffffff', { far: true }); b.look(s * (LONG + .4), -.5, -26, s * 520, -.02, 26, 'snow', '#ffffff', { far: true })
    for (const v of [-1, 1]) { b.look(s * river, DEEP - 1.5, v * 26, s * CLIFF, DEEP, v * 520, 'snow', '#f2f5f7', { far: true }); for (let i = 0; i < 6; i++) rough(b, s * (CLIFF + 1), DEEP - 1, v * (34 + i * 13), 7, 12 + b.q() * 2, 15) }
  }
  b.look(-river, DEEP - 1.5, -520, river, DEEP - .4, -26, 'gravel', '#8b9294', { far: true }); b.look(-river, DEEP - 1.5, 26, river, DEEP - .4, 520, 'gravel', '#8b9294', { far: true })
  // The valley: the river goes through the middle of it, shallow enough to wade.
  b.box(-CLIFF, DEEP - 1.5, -26, -river, DEEP, 26, 'snow', '#f2f5f7', { ground: true }); b.box(river, DEEP - 1.5, -26, CLIFF, DEEP, 26, 'snow', '#f2f5f7', { ground: true }); b.box(-river, DEEP - 1.5, -26, river, DEEP - .4, 26, 'gravel', '#8b9294', { ground: true })
  for (const s of [-1, 1]) { b.box(-CLIFF, DEEP - 1, s * 23, CLIFF, 40, s * 26, null, '', { thin: true, air: true }); for (let u = -34; u <= 34; u += 7) if (Math.abs(u) > river + 1) rough(b, u, DEEP - .4, s * 26, 9, 5 + b.q() * 6, 6) }
  for (let v = -24; v <= 24; v += 4) for (const s of [-1, 1]) b.look(s * (river + b.q() * .6) - 1, DEEP - .5, v - 1.4 + b.q(), s * (river + b.q() * .6) + 1, DEEP + .2 + b.q() * .25, v + 1.2 + b.q(), 'rock', '#a2a8aa', { rock: 1 + (b.q() * 1e6 | 0) })

  // Piers and trusses.
  for (const s of [-1, 1]) {
    b.box(s * 17 - 1.6, DEEP - 1, -5.4, s * 17 + 1.6, -5, 5.4, 'concrete', '#aeb3b1'); b.take(s * 17 - 1.8, -5.6, s * 17 + 1.8, 5.6, DEEP, -5, 'house')
    b.box(s * 17 - 1, -5, -1.4, s * 17 + 1, -.4, 1.4, 'concrete', '#aeb3b1')
    for (const v of [-1, 1]) for (const t of [-1, 1]) b.beam(s * 17, -5, v * 3, s * 17 + t * 5, -.6, v * 3, .3, '#54646c')
    const z = s * 8.35, n = 9, w = CLIFF * 2 / n, H = 7.4
    b.look(-CLIFF, H - .4, z - .2, CLIFF, H, z + .2, 'steel', '#54646c'); b.look(-CLIFF, -1.4, z - .2, CLIFF, -.4, z + .2, 'steel', '#54646c')
    for (let i = 0; i <= n; i++) { const u = -CLIFF + w * i; b.box(u - .17, 0, z - .2, u + .17, H, z + .2, 'steel', '#54646c'); b.take(u - .3, z - .3, u + .3, z + .3, 0, 7, 'post'); if (i < n) { b.beam(u, i % 2 ? .1 : H - .2, z, u + w, i % 2 ? H - .2 : .1, z, .22, '#5d6e76'); if (i % 2) b.beam(u + w / 2, H / 2, z, u + w / 2, 0, z, .12, '#5d6e76') } }
  }
  for (let i = 0; i <= 9; i++) { const u = -CLIFF + 8 * i; b.look(u - .15, 7.05, -8.4, u + .15, 7.35, 8.4, 'steel', '#54646c'); if (i < 9) b.beam(u, 7.2, i % 2 ? -8.3 : 8.3, u + 8, 7.2, i % 2 ? 8.3 : -8.3, .12, '#5d6e76') }
  b.rail(-CLIFF, -DECK, CLIFF, -DECK, 0, T.rail); b.rail(-CLIFF, DECK, CLIFF, DECK, 0, T.rail)
  for (const s of [-1, 1]) for (const z of [-.75, .75]) b.look(-LONG, .0, z - .05, LONG, .1, z + .05, 'steel', '#8d6a55')
  for (let u = -61; u < 61.5; u += 1.1) b.look(u - .13, 0, -1.3, u + .13, .05, 1.3, 'planks', '#7a6248')

  // ================ and what is new
  low.dig(b, flip)
  b.take(-LONG, 1.9, LONG, 3.4, 0, 2.4, 'way'); b.take(-LONG, -3.4, LONG, -1.9, 0, 2.4, 'way')
  middle?.build(b)
  const wagon = (w, g) => {
    const c = COLORS[w.c * COLORS.length | 0]
    WAGONS[w.kind](b, w.x1, w.x2, c)
    b.take(w.x1, -1.6, w.x2, 1.6, 0, 4, 'house')
    if (g) { if (b.r() < .4 && w.x1 - w.from < 2.8) b.box(w.from, FLOOR - .12, -.6, w.x1, FLOOR, .6, 'grate', '#c9ced0'); b.box(w.from - .3, TOP - .1, -.5, w.x1 + .3, TOP + .02, .5, 'planks', '#b99a6c') }
  }
  for (const w of wagons) if (w.mid) wagon(w)
  // The first ways up onto the train.
  const upAt = wagons.filter(w => !w.mid && w.from > 5 && w.x1 - w.from > 1.8), up = [pick(r, upAt), ...r() < .6 ? [pick(r, upAt)] : []].filter((w, i, l) => w && l.indexOf(w) === i)
  const lanes = r() < .5 ? ['long', 'close'] : ['close', 'long']
  flip(side => {
    wagons.forEach((w, i) => { if (!w.mid) wagon(w, i > 0 || w.x1 > w.from) })
    up.forEach((w, i) => b.ladder(w.x1 - .5, i ? 1.05 : -1.05, 'e', 0, w.kind === 'flat' ? TOP - .4 : TOP))

    // Sheds at the outer side, one may pass between them and the train.
    for (const p of sheds) {
      const z1 = p.s > 0 ? 3.5 : -8.1, z2 = p.s > 0 ? 8.1 : -3.5
      if (!b.free(p.x1, z1, p.x2, z2, 0, 3, .3)) continue
      const m = (p.x1 + p.x2) / 2, inner = p.s > 0 ? 'n' : 's', c = pick(b.q, T.walls), at = p.x1 + 1.3
      b.take(p.x1, z1, p.x2, z2, 0, 3.4, 'house')
      house(b, { x1: p.x1, z1, x2: p.x2, z2, h: 3.6, m: T.wallM, c: c[0], c2: c[1], roofM: T.roofM, roofC: T.roofC, open: p.x2 - p.x1 < 7.4, doors: { w: [null], e: [null], [inner]: [m + 1] }, busy: { [inner]: [[at - .9, at + .9]] }, gaps: p.plank ? [[inner, m - .8, m + .8]] : [[inner, at - .6, at + .6]], kinds: ['store', 'shop', 'power'], windows: .8, edge: 'low' })
      if (p.plank) b.slab(m - .8, p.s > 0 ? 1.4 : -3.5, m + .8, p.s > 0 ? 3.5 : -1.4, TOP + .02, .16, 'planks', '#b99a6c')
      else b.ladder(at, p.s * 3, p.s > 0 ? 's' : 'n', 0, TOP)
      cover(b, p.x1 + .4, z1 + .4, p.x2 - .4, z2 - .4, { y: TOP, l: T.roof, per: 18, gap: 1.2, most: 2 }); b.nest(m, TOP, (z1 + z2) / 2)
    }
    // A walk high up along the truss, from the station on.
    if (high) {
      const s = high, z1 = s > 0 ? 6.9 : -8.1, z2 = s > 0 ? 8.1 : -6.9, a = Math.max(mid + 4, 12), clear = sheds.find(p => p.s === s), from = clear ? clear.x2 : a
      if (E1 - from > 5) {
        b.slab(from, z1, E1, z2, TOP, .2, 'grate', '#c9ced0'); b.rail(from, z1, E1, z1, TOP, T.rail); b.rail(from, z2, E1, z2, TOP, T.rail)
        if (!clear) { b.rail(from, z1, from, z2, TOP, T.rail) }
        for (let u = from + 3; u < E1 - 2; u += 8) b.beam(u, 2.9, s * 8.2, u, TOP - .2, s * 7, .12, DARK)
        // Over to the train.
        const w = wagons.find(w => !w.mid && w.x1 > from + 1.5 && w.x2 < E1 - 1 && w.kind !== 'tank')
        if (w) { const u = (w.x1 + w.x2) / 2, y = w.kind === 'flat' ? TOP - .4 : TOP; b.slab(u - .7, s > 0 ? 1.3 : z2, u + .7, s > 0 ? z1 : -1.3, y + .04, .16, 'planks', '#b99a6c') }
        b.spot((from + E1) / 2, TOP, s * 7.5)
      }
    }

    // ---- the station: a house on each side of the train, a bridge between them
    for (const s of [-1, 1]) {
      const z1 = s > 0 ? 4.3 : -out, z2 = s > 0 ? out : -4.3, inner = s > 0 ? 'n' : 's', c = pick(b.q, T.walls), wide = 1.2
      const gaps = [[inner, foot - wide, foot + wide]], busy = {}
      if (high === s) gaps.push(['w', s > 0 ? 6.9 : -8.1, s > 0 ? 8.1 : -6.9])
      const inside = b.r() < .4
      let l = null
      if (!inside) { l = s > 0 ? between(b.r, 7.1, z2 - 1.5) : between(b.r, z1 + 1.5, -7.1); gaps.push(['e', l - .6, l + .6]); busy.e = [[l - .9, l + .9]] }
      b.take(E1, z1, E2, z2, 0, 3.4, 'house'); b.take(foot - 1, z1, foot + 1, z2, TOP, TOP + 2, 'way')
      house(b, { x1: E1, z1, x2: E2, z2, h: 3.6, m: T.wallM, c: c[0], c2: c[1], roofM: T.roofM, roofC: '#d5dadd', inner: inside, doors: { w: [null], e: [null], n: [null], s: [null] }, gaps, busy, kinds: [...T.homeRooms, 'store'], windows: .6, edge: 'wall' })
      if (l !== null) b.ladder(E2 + .5, l, 'w', 0, TOP)
      cover(b, E1 + .4, z1 + .4, E2 - .4, z2 - .4, { y: TOP, l: T.roof, per: 24, gap: 1.3, most: 4 }); b.nest(E1 + 1.4, TOP, (z1 + z2) / 2)
    }
    b.slab(foot - 1.2, -4.3, foot + 1.2, 4.3, TOP + .04, .2, 'grate', '#c9ced0')
    for (const v of [foot - 1.15, foot + 1.15]) for (const s of [-1, 1]) b.rail(v, s * 1.6, v, s * 4.3, TOP + .04, T.rail)
    b.spot(foot, TOP, 0)

    // ---- the long way down, beside the deck
    for (const s of b.r() < .45 ? [-1, 1] : [b.r() < .5 ? -1 : 1]) {
      // foot: with room before the cliff, or nobody gets onto the steps.
      const a = s * 13.6, d = s * 16.2, len = 24 * .36, lo = Math.min(a, d) - 1.3, hi = Math.max(a, d) + 1.3, foot = CLIFF - 2.6, head = foot - len, far = head - 2.2, from = CLIFF - len, mid = (a + d) / 2, side = v => s * v > s * mid
      b.stairs(from, a, 'e', -6, 0, 2.2); b.stairs(foot, d, 'w', DEEP, -6, 2.2)
      b.slab(far, lo, head, hi, -6, .25, 'grate', '#c9ced0'); b.slab(head, Math.min(a - s * 1.3, mid), from, Math.max(a - s * 1.3, mid), -6, .25, 'grate', '#c9ced0')
      b.rail(far, lo, far, hi, -6, T.rail); for (const v of [lo, hi]) b.rail(far, v, side(v) ? head : from, v, -6, T.rail); b.rail(head, mid, from, mid, -6, T.rail)
      for (const u of [far + .2, head - .2]) for (const v of [lo + .15, hi - .15]) b.box(u - .12, DEEP, v - .12, u + .12, -6.25, v + .12, 'steel', T.post)
      b.take(CLIFF - 1, a - 1.4, CLIFF + 2.4, a + 1.4, 0, 3, 'way'); b.take(far - .2, lo, CLIFF, hi, DEEP, DEEP + 3, 'way')
      b.spot(far + 1.1, -6, s * 15)
    }
    // The edge of the cliff has a fence, but not where the stairs start.
    for (const s of [-1, 1]) for (const [p, v] of [[DECK, 12.4], [14.8, SIDE]]) b.rail(CLIFF + .1, s * p, CLIFF + .1, s * v, 0, T.rail)
    // From the catwalk down the pier.
    if (low.pier) low.lines.forEach(z => { const s = Math.sign(z), v = z + s * 2.05; b.ladder(17, v, s > 0 ? 'n' : 's', DEEP, -4); b.box(16.2, -4.25, s > 0 ? 7.6 : -8.6, 16.6, -4, s > 0 ? 8.6 : -7.6, 'grate', '#c9ced0') })

    // ---- down in the valley
    const zv = b.r() < .5 ? -1 : 1, hx = between(b.r, 8.5, 11), hz = zv * between(b.r, 9.5, 12)
    for (const [cx, cz, w, d] of [[hx + 3, hz, 6.6, 6], ...b.r() < .5 ? [[24, -zv * 1, 6.4, 5]] : []]) {
      if (!b.free(cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, DEEP, DEEP + 3, 1)) continue
      const c = pick(b.q, T.walls)
      b.take(cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, DEEP, DEEP + 3.4, 'house')
      house(b, { x1: cx - w / 2, z1: cz - d / 2, x2: cx + w / 2, z2: cz + d / 2, y: DEEP, h: 2.8, open: true, m: 'planks', c: '#a58a68', c2: '#8f7657', roofM: 'planks', roofC: '#dfe4e7', doors: { w: [null], e: [null], n: [null], s: [null] }, kinds: ['store', 'shop'], windows: .7, edge: 'none' })
    }
    for (const z of [-8, 7.4]) b.take(river - 1, z - 1, CLIFF, z + 1, DEEP, DEEP + 2, 'way')
    cover(b, river + 1.6, -22, CLIFF - 1, 22, { y: DEEP, l: T.valley, per: 62, gap: 1.8, most: 22 })
    b.spot(10, DEEP, -8); b.spot(22, DEEP, 8); b.spot(3, DEEP - .4, 0)

    // ---- cover along the walkways, more on one side than on the other
    lanes.forEach((k, i) => {
      const s = i ? 1 : -1, z1 = s > 0 ? 3.4 : -8.1, z2 = s > 0 ? 8.1 : -3.4
      cover(b, middle ? middle.m : 1, z1, CLIFF, z2, { l: T[k], per: k === 'long' ? 27 : 17, gap: 1.35, most: 9 })
      b.spot(12, 0, s * 2.7); b.spot(26, 0, s * 2.7)
    })
    // The yard at the station, and the starts behind it.
    const E = LONG - .6, list = []
    for (let z = -SIDE + 2; z <= SIDE - 2; z += 2.7) for (const u of [E - 1.6, E2 + 3.6]) if ((Math.abs(z) > 3 || u > STOP + 3) && b.free(u - .8, z - .8, u + .8, z + .8, 0, 2)) { list.push([u, z]); b.take(u - .9, z - .9, u + .9, z + .9, 0, 2, 'way') }
    starts[side > 0 ? 2 : 1].push(...list.map(([u, z]) => [u * b.fx, 0, z * b.fz]))
    // Buffers and boxes, so that nobody looks from station to station.
    b.container(E2 + 1.9, 0, 2.9, 'z', pick(b.q, T.boxes)); b.take(E2 + .6, -.2, E2 + 3.2, 6, 0, 3); b.container(E2 + 1.9, 0, -2.9, 'z', pick(b.q, T.boxes)); b.take(E2 + .6, -6, E2 + 3.2, .2, 0, 3)
    for (const s of [-1, 1]) for (const [u, z] of [[E1 + 2.6, out + 1.45], [E2 + 1.4, 18.6]]) if (b.free(u - 3.1, s * z - 1.25, u + 3.1, s * z + 1.25, 0, 3)) { b.container(u, 0, s * z, 'x', pick(b.q, T.boxes)); b.take(u - 3.1, s * z - 1.25, u + 3.1, s * z + 1.25, 0, 3) }
    for (const s of [-1, 1]) cover(b, CLIFF + 1.6, s > 0 ? out + .2 : -SIDE + .3, E, s > 0 ? SIDE - .3 : -out - .2, { l: T.home, per: 27, gap: 1.5, most: 6 })
    cover(b, CLIFF + .5, -out, E1 - .4, out, { l: T.home, per: 40, gap: 1.6, most: 4 })
  })
  low.build(b, flip, T)
  for (const s of [-1, 1]) {
    b.sign({ x: s * (E1 - .02), y: 3.05, z: s < 0 && turn ? -9 : 9, face: s < 0 ? 'e' : 'w', w: 3.8, h: .7, text: s < 0 ? 'WEST STATION' : 'EAST STATION', bg: s < 0 ? '#1d3b52' : '#5a2620' })
    b.sign({ x: s * (E2 + .02), y: 3.05, z: 9, face: s < 0 ? 'w' : 'e', w: 2.8, h: .65, text: s < 0 ? 'BLUE' : 'RED', bg: s < 0 ? '#1f5c95' : '#98352a' })
  }
  return { b, plan: { turn, middle, low, lanes }, sea: DEEP - .22, drowned: -20, starts, levels: [DEEP, -4, 0, TOP, 8], long: LONG, wide: 26, middle: { name: middle?.name ?? 'Middle wagon', x: 7, z: 8.4 } }
}
// Only to be seen.
function rough(b, x, y, z, w, h, d) { b.look(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, 'rock', '#b9c0c4', { rock: 1 + (b.q() * 1e6 | 0) }) }
