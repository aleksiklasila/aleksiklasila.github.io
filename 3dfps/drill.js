// The training ground: rooms made of plywood that have no roof, walls to lean
// around, targets, tyres, and in the middle a tower or a crossing of low walls.
// The lanes and the pieces in them work as those of the other yards, see lots.js.
import { DARK } from './build.js'
import { bays, rise, WALLS, ends, open, ground, plan, rest, done, PIECES } from './lots.js'
import { pick, between } from './props.js'

const TOP = 2.6, H = 2.45, PLY = '#cfae78', STUD = '#a98755', INK = ['#b5483a', '#3f6b8c', '#d0a02c']
// A wall of sheets: a cap on top, studs behind it, and a stripe of paint.
function ply(b, along, at, a, e, holes = [], h = H, stripe) {
  b.wall(along, at, a, e, 0, h, 'planks', PLY, holes, .14)
  const put = (u, y1, v, w, y2, q, m, c) => along === 'x' ? b.look(u, y1, at + v, w, y2, at + q, m, c) : b.look(at + v, y1, u, at + q, y2, w, m, c)
  put(a - .02, h, -.1, e + .02, h + .06, .1, 'planks', STUD)
  let p = a
  for (const [g, w] of [...holes.filter(o => !(o[2] > 1)).toSorted((x, y) => x[0] - y[0]), [e, e]]) {
    const n = Math.max(1, Math.round((g - p) / 1.3))
    if (g - p > .5) { for (let i = 0; i <= n; i++) { const u = p + .05 + (g - p - .1) * i / n; if (!holes.some(o => u > o[0] - .15 && u < o[1] + .15)) for (const s of [-1, 1]) put(u - .04, 0, s < 0 ? -.13 : .07, u + .04, h, s < 0 ? -.07 : .13, 'planks', STUD) } if (stripe && !holes.some(o => o[2] > 1 && o[0] < g && o[1] > p)) put(p + .1, 1.5, -.08, g - .1, 1.66, .08, 'paint', stripe) }
    p = w
  }
}
// The shape of someone, cut out of a board, with rings on it.
function target(b, x, z, s, c) {
  b.look(x - .24, .75, z - .02, x + .24, 1.5, z + .02, 'planks', c); b.look(x - .12, 1.5, z - .02, x + .12, 1.8, z + .02, 'planks', c); b.look(x - .03, 0, z - .03, x + .03, .8, z + .03, 'planks', STUD)
  for (const [r, k] of [[.17, '#e8e2d0'], [.11, '#2a2c2c'], [.05, '#e8e2d0']]) b.tube(x, 1.2, z + s * .02, x, 1.2, z + s * (.05 - r * .1), r, 'paint', k, { sides: 12, cap: 'disc' })
}
function tyres(b, x, z, along, n, rows = 5) {
  const t = along === 'x', w = n * .43
  t ? b.box(x - w, 0, z - .42, x + w, rows * .22, z + .42) : b.box(x - .42, 0, z - w, x + .42, rows * .22, z + w)
  for (let i = 0; i < n; i++) { const u = -w + .43 + i * .86; for (let k = 0; k < rows; k++) { const X = x + (t ? u : 0), Z = z + (t ? 0 : u), y = k * .22; b.tube(X, y, Z, X, y + .222, Z, .42, 'paint', (i + k) % 5 ? '#3d4143' : '#c9c5b6', { sides: 12, cap: k === rows - 1 ? 'end' : false }) } b.tube(x + (t ? u : 0), rows * .22, z + (t ? 0 : u), x + (t ? u : 0), rows * .22 + .006, z + (t ? 0 : u), .24, 'paint', '#1a1c1d', { sides: 10, cap: 'disc' }) }
}

Object.assign(PIECES, {
  // Two rooms next to each other, a way in on each side and one between them.
  rooms: { l: 9, d: 5.5, h: 2.6, draw(b) {
    const { r } = b, X = 4.3, Z = 2.6, m = between(r, -1, 1), c = pick(b.q, INK), g = () => between(r, -1.7, .1), u = between(r, -X + .5, m - 2.2), v = between(r, m + .7, X - 2.2)
    let a = g(); ply(b, 'z', -X, -Z, Z, [[a, a + 1.6]], H, c); a = g(); ply(b, 'z', X, -Z, Z, [[a, a + 1.6]], H, c); a = g(); ply(b, 'z', m, -Z, Z, [[a, a + 1.5]])
    const w = r() < .5; ply(b, 'x', -Z, -X, X, [w ? [u, u + 1.6] : [u, u + 1.6, 1.05, 2], w ? [v, v + 1.5, 1.05, 2] : [v, v + 1.6]]); ply(b, 'x', Z, -X, X, [w ? [v, v + 1.6] : [v, v + 1.5, 1.05, 2], w ? [u, u + 1.5, 1.05, 2] : [u, u + 1.6]].toSorted((p, q) => p[0] - q[0]))
    if (m + X > 4.2) target(b, -X + .7, -Z + .5, 1, '#c98b5a'); if (X - m > 4.2) target(b, X - .7, Z - .5, -1, '#8fa0a8')
    b.spot((m - X) / 2, 0, 0); b.spot((m + X) / 2, 0, 0)
  } },
  // One corner, with a window to look out of.
  corner2: { l: 5, d: 4.4, h: 2.6, draw(b) { const a = between(b.r, -1.7, .4), c = pick(b.q, INK); ply(b, 'x', -2, -2.3, 2.3, [[a, a + 1.4, 1.05, 2]], H, c); ply(b, 'z', -2.3, -1.95, 2, [], H, c); ply(b, 'x', 1.6, .4, 2.3, [], 1.15); b.spot(0, 0, 0) } },
  // Boards one behind the other: from each to the next is a short run.
  screens: { l: 8.4, d: 3.6, h: 2.6, draw(b) { for (const [i, x] of [-3.6, 0, 3.6].entries()) { const s = i % 2 ? 1 : -1, h = b.r() < .6 ? H : 1.2; ply(b, 'z', x, s < 0 ? -1.7 : -.5, s < 0 ? .5 : 1.7, [], h, h > 2 ? INK[i] : null); for (const z of s < 0 ? [-1.5, .3] : [-.3, 1.5]) b.look(x - .5, 0, z - .05, x + .5, .08, z + .05, 'planks', STUD) } } },
  wall: { l: 5.4, d: 1, h: 1.2, draw(b) { tyres(b, 0, 0, 'x', 6) } },
  // Where one shoots from, and what at.
  range: { l: 7, d: 4.4, h: 1.9, draw(b) { ply(b, 'x', 1.6, -3.3, 3.3, [], 1.05); b.look(-3.4, 1.05, 1.35, 3.4, 1.12, 1.85, 'planks', PLY); for (let i = 0; i < 4; i++) target(b, -2.7 + i * 1.8, -1.9, 1, ['#c98b5a', '#8fa0a8'][i % 2]); b.spot(0, 0, 0) } },
  // A way above, with boards to duck behind: the instructors look on from here.
  gallery: { l: 11.8, d: 2.6, h: 5, draw(b) {
    const a = -5.8, e = 2.2, g = between(b.r, a + 1.6, e - 3.2)
    b.slab(a, -1.2, e, 1.2, TOP, .16, 'planks', '#b99a6c'); b.stairs(e + 3.6, 0, 'w', 0, TOP, 1.6)
    for (let i = 0; i < 4; i++) { const x = a + .1 + i * (e - a - .2) / 3; for (const z of [-1.1, 1.1]) b.box(x - .09, 0, z - .09, x + .09, TOP - .16, z + .09, 'planks', STUD); if (i < 3 && i !== 1) for (const z of [-1.1, 1.1]) b.beam(x, .1, z, x + (e - a - .2) / 3, TOP - .2, z, .06, STUD) }
    b.box(a, TOP, 1.08, g, TOP + 1, 1.2, 'planks', PLY); b.box(g + 1.5, TOP, 1.08, e, TOP + 1, 1.2, 'planks', PLY); b.box(a, TOP, -1.2, a + .12, TOP + 1, 1.08, 'planks', PLY); b.rail(a, -1.2, e, -1.2, TOP, STUD)
    ply(b, 'x', 0, a + .3, a + 2.6, [], 1.15); target(b, e - .6, -.7, 1, '#c98b5a'); b.spot(a + 2, TOP, 0); b.nest(a + 1, TOP, .5); b.spot(e - 1.5, 0, 0)
  } },
  // A floor to climb onto, steps at one end and a jump down at the other.
  stage: { l: 8, d: 3.6, h: 2.6, draw(b) {
    b.slab(-3.8, -1.6, 1.4, 1.6, 1.35, .14, 'planks', '#b99a6c'); b.stairs(1.4 + 5 * .36, 0, 'w', 0, 1.35, 1.8)
    for (const x of [-3.7, -1.2, 1.3]) for (const z of [-1.5, 1.5]) b.box(x - .08, 0, z - .08, x + .08, 1.21, z + .08, 'planks', STUD)
    b.box(-3.8, 0, -.07, 1.4, 1.21, .07, 'planks', PLY); for (const s of [-1, 1]) b.beam(-3.7, .1, s * 1.55, -1.2, 1.15, s * 1.55, .06, STUD)
    b.box(-3.8, 1.35, -1.6, -3.66, 2.4, .4, 'planks', PLY); b.box(-1.6, 1.35, 1.46, 1, 2.35, 1.6, 'planks', PLY); b.spot(-2, 1.35, 0); b.nest(-3, 1.35, -.6)
  } }
})

// A tower with two stairs, boards around its floor, and a roof on four posts.
const tower = { name: 'Tower', m: 4.4, build(b) {
  const W = 2.6, c = pick(b.q, ['#7f866c', '#8a7a5c']), t = b.r() < .5 ? 1 : -1
  b.slab(-W, -W, W, W, TOP, .18, 'planks', '#b99a6c')
  for (const x of [-W + .12, W - .12]) for (const z of [-W + .12, W - .12]) b.box(x - .12, 0, z - .12, x + .12, 5, z + .12, 'planks', STUD)
  for (const s of [-1, 1]) for (const v of [-1, 1]) b.beam(s * (W - .12), .2, v * (W - .12), s * (W - .12), TOP - .2, -v * (W - .12), .07, STUD)
  b.look(-W - .5, 5, -W - .5, W + .5, 5.1, W + .5, 'corr', c); b.look(-W - .5, 4.9, -W - .5, W + .5, 5, -W - .4, 'steel', DARK); b.look(-W - .5, 4.9, W + .4, W + .5, 5, W + .5, 'steel', DARK)
  b.turned(1, t, () => { for (const s of [-1, 1]) b.turned(s, s * t, () => { b.stairs(1.4, W + 3.6, 'n', 0, TOP, 1.5); b.take(.5, W, 2.3, W + 5, 0, 5, 'way'); b.box(-W, TOP, W - .1, .55, TOP + 1, W, 'planks', PLY); b.box(W - .1, TOP, -W, W, TOP + 1, W, 'planks', PLY); b.look(-W, TOP + 1, W - .14, .55, TOP + 1.06, W + .04, 'planks', STUD); b.look(W - .14, TOP + 1, -W, W + .04, TOP + 1.06, W, 'planks', STUD) }) })
  b.lamp(0, 4.98, 0, 1.3); b.spot(0, TOP, 0); b.spot(0, 0, 0); b.nest(0, TOP, 1); b.nest(0, TOP, -1)
  b.box(-.6, 0, -.6, .6, 1.2, .6, 'crate', '#9a8a5c')
} }
// Four corners around the middle, tyres across.
const crossing = { name: 'Crossing', m: 3.6, build(b) {
  const g = between(b.r, 1, 1.4), l = between(b.r, 2.6, 3.2), low = b.r() < .5
  for (const s of [-1, 1]) for (const t of [-1, 1]) { const h = (s === t) === low ? 1.15 : H; ply(b, 'x', t * g, ...(s < 0 ? [-l, -g] : [g, l]), [], h, h > 2 ? INK[1] : null); ply(b, 'z', s * g, ...(t < 0 ? [-l, -g - .07] : [g + .07, l]), [], h, h > 2 ? INK[1] : null) }
  tyres(b, 0, 0, 'x', 1, 5); b.spot(0, 0, g * .9); b.spot(0, 0, -g * .9)
} }

export function drill(b) {
  const F = open(b, [27, 31.5], [15, 18]), { r } = b, middle = r() < .65 ? tower : crossing, m = middle.m + 1.6
  b.paints = ['#7f866c', '#8b8468', '#6d7466', '#9a8a68']
  ground(b, F, 'sand', '#cbb48c')
  middle.build(b)
  b.take(-m + .4, -5.6, m - .4, 5.6, 0, 3, 'way')
  // Boards on frames, higher than anybody, with a hole that somebody shot into them.
  const list = [['rooms', 9], ['gallery', 5], ['corner2', 3], ['screens', 2], ['wall', 1], ['range', 2], ['stage', 3]]
  const high = (x, z, along) => { const f = () => { for (let i = 0; i < 5; i++) b.look(-3 + i * 1.2 + .02, .1, -.5, -1.8 + i * 1.2 - .02, 2.9 + (i % 2) * .12, -.42, 'planks', i % 2 ? PLY : pick(b.q, b.paints)); b.box(-3, 0, -.5, 3, 2.9, -.4, null, ''); for (const u of [-2.6, 0, 2.6]) { b.beam(u, 2.7, -.4, u, .05, .9, .1, STUD); b.box(u - .07, 0, -.4, u + .07, .8, .9, 'planks', STUD); b.box(u - .3, .0, .5, u + .3, .35, 1, 'cloth', '#b9a981') } }; along === 'x' ? b.moved(x, z, f) : b.moved(x, z, () => b.across(f)) }
  ends(b, F.half, { ...F, high, two: true, more: 2, m, first: rise(b, F, m, list) })
  bays(b, F, m + 1, WALLS.drill)
  F.half(s => plan(b, F, m, list, s))
  // Lines on the ground, as for a drill.
  for (const s of [-1, 1]) b.look(s * (F.LONG - 9.7) - .05, .005, -F.SIDE + 1, s * (F.LONG - 9.7) + .05, .015, F.SIDE - 1, 'paint', '#d8d6c8')
  rest(b, F, 1.5, [['tyres', 3], ['bags', 3], ['crate', 2], ['block', 2], ['barrels', 2], ['pallets', 1]], [['bags', 3], ['crates', 2], ['tyres', 2], ['pallets', 1]], 22)
  return done(F, middle, { levels: [0, TOP], indoors: .2 })
}
