// A hollow in the snow, after the old map every sniper knew: a tower of four
// floors in the middle that one sees from everywhere, open ground around it,
// small things to either side, and a tunnel below from one end to the other.
// What the tower is changes with the kind:
//
//   radar  a steel tower with a dish on top
//   lift   where the cable car changes direction
//   mine   the frame over an old shaft, its wheel, and carts
//   lodge  a house of wood with a roof over each floor
//
// And with each seed: how large the hollow is, which huts, hills and woods are on
// which side, where the walls of the tower are and how one gets up it.
import { Build, DARK, GRAY, YELLOW } from './build.js'
import { house } from './house.js'
import { open, ends } from './lots.js'
import { banks } from './land.js'
import { cover, pick, between, weigh, fir, PROPS } from './props.js'

const STEP = 2.9, RUN = 12 * .36, DEEP = -3, SNOW = '#ffffff', WOODS = ['#a07c54', '#8f6f4e', '#a5583f', '#6f7f78']
export const HOLLOWS = {
  radar: { name: 'Radar', middle: 'Tower', wall: ['panel', '#b9c2c4'], post: ['steel', '#4f5a60'], floor: ['grate', '#c9ced0'], top: radar },
  lift: { name: 'Cable car', middle: 'Station', wall: ['concrete', '#b4b8b4'], post: ['concrete', '#8f958f'], floor: ['concrete', '#a4a7a2'], top: lift },
  mine: { name: 'Mine', middle: 'Shaft tower', wall: ['planks', '#9a7a58'], post: ['planks', '#6d5640'], floor: ['planks', '#b0906a'], top: mine },
  lodge: { name: 'Lodge', middle: 'Lodge', wall: ['planks', '#a5673f'], post: ['planks', '#5f4a38'], floor: ['planks', '#b89a70'], top: lodge }
}

Object.assign(PROPS, {
  // Skis in front, a track behind, and a seat between.
  sled: [2.7, 1.1, 1.15, (b, q, x, y, z, t) => {
    const c = pick(q, ['#b5483a', '#3f6b8c', '#d0a02c', '#4f7a5a']), f = g => t ? b.across(() => b.moved(z, x, g)) : b.moved(x, z, g)
    f(() => {
      const side = l => [l.map(([u, h]) => [u, y + h, -.38]), l.map(([u, h]) => [u, y + h, .38])]
      b.box(-1.25, y, -.4, 1.1, y + .72, .4); b.hull(...side([[-.1, .3], [1.15, .3], [1.25, .5], [.55, .85], [0, .8]]), 'paint', c); b.hull(...side([[-1.22, .34], [.0, .3], [.0, .58], [-1.26, .56]]), 'paint', c)
      b.hull([[-1.12, y + .56, -.25], [.08, y + .56, -.25], [.12, y + .8, -.2], [-.35, y + .73, -.2], [-1.08, y + .84, -.2]], [[-1.12, y + .56, .25], [.08, y + .56, .25], [.12, y + .8, .2], [-.35, y + .73, .2], [-1.08, y + .84, .2]], 'cloth', '#6b5645')
      b.look(1.16, y + .5, -.14, 1.24, y + .64, .14, 'glow', '#ffeec2'); b.beam(-1.3, y + .62, -.3, -1.3, y + .62, .3, .05, GRAY); for (const v of [-.3, .3]) b.beam(-1.3, y + .62, v, -1.02, y + .58, v, .05, GRAY)
      b.hull([[.35, y + .82, -.3], [.6, y + .82, -.3], [.25, y + 1.15, -.24]], [[.35, y + .82, .3], [.6, y + .82, .3], [.25, y + 1.15, .24]], 'dark', '#2a3940')
      b.look(-1.2, y + .04, -.22, -.1, y + .36, .22, 'steel', '#59605f'); for (let i = 0; i < 7; i++) b.look(-1.2 + i * .165, y, -.25, -1.13 + i * .165, y + .06, .25, 'steel', '#3c4243'); for (const s of [-.42, .42]) { b.look(.2, y, s - .07, 1.25, y + .06, s + .07, 'steel', DARK); b.beam(.7, y + .05, s, .6, y + .42, s * .7, .05, GRAY); b.beam(1.25, y + .04, s, 1.45, y + .2, s, .13, DARK, .05) }
      b.beam(.05, y + .85, -.35, .05, y + 1.02, .35, .05, DARK); b.beam(.05, y + .85, .35, .05, y + 1.02, -.35, .05, DARK)
    })
  }],
  logs: [3.4, 1.5, 1.2, (b, q, x, y, z, t) => {
    const f = g => t ? b.across(() => b.moved(z, x, g)) : b.moved(x, z, g)
    f(() => { b.box(-1.6, y, -.65, 1.6, y + 1, .65); for (const [v, h] of [[-.48, .22], [0, .22], [.48, .22], [-.24, .62], [.24, .62], [0, 1.02]]) b.tube(-1.6 + q() * .15, y + h, v, 1.5 + q() * .15, y + h, v, .23, 'planks', pick(q, ['#8a6a4a', '#9a7852', '#7d6146']), { sides: 9 }); b.look(-1.3, y + 1.17, -.3, 1.2, y + 1.27, .3, 'snow') })
  }]
})

export function hollow(r, q, plan) {
  const b = new Build(r, q), K = HOLLOWS[plan], wood = pick(q, WOODS)
  b.paints = [wood, '#7f8f94', '#b5583f']; b.bar = plan === 'radar' ? YELLOW : '#8a6a4a'
  const F = open(b, [41, 45], [21.5, 25], true), { LONG: L, SIDE: W } = F
  const R = between(r, 4.7, 5.4)
  // Who has the ladder outside has the short tunnel, and more snow to cross.
  const climbs = pick(r, [0, 0, 1, -1])
  // The tower stands nearer to one edge: open ground on one side of it, a lane on the other.
  // By whole metres, as bots know the narrow ways only along those.
  const off = pick(r, [-1, 1]) * Math.round(between(r, 1.5, 5.4))
  b.moved(0, off, () => { tower(b, F, K, R, climbs); tunnel(b, F, R, climbs) })
  // ---- small things to either side
  const E = L - 11.5, once = new Set()
  F.half(() => {
    const cut = between(b.r, 17, 20), low = R + between(b.r, 1.6, 3), o = b.fz * off
    for (const v of [-1, 1]) {
      const step = between(b.r, -1.2, 1.2), z = u => o + v * u, end = v * (W - 1.4)
      lot(b, F, 8, cut - 1.9 + step, z(low - 1.5), end, v, wood, once); lot(b, F, cut + 1.9 + step, E, z(4.4), end, v, wood, once)
    }
    // And one right beside the tower, on each side.
    lot(b, F, -4.6, 4.6, o + R + 4.4, W - 1.2, 1, wood, once, true)
    for (const x of [10, 16, 22, 28]) { b.spot(x, 0, o + 2); b.spot(x, 0, o - 2.6) }
    b.take(R + 1, o - 1.3, L - 9, o + 1.3, 0, 2, 'way')
  })
  b.slab(-L, -W - .4, L, W + .4, 0, .5, 'snow', SNOW, F.holes)
  ends(b, F.half, { ...F, high: (x, z, along) => { const [w, d] = along === 'x' ? [3.1, 1.25] : [1.25, 3.1]; b.rock(x, 0, z, w * 2.3, 4.2, d * 2.5, 'rock', '#b9c4cc'); b.box(x - w * .9, 0, z - d * .8, x + w * .9, 2.6, z + d * .8); cap(b, x, z, w * 1.7, d * 1.5, 3.55) } })
  // Snow that the wind has left.
  const deep = between(r, .9, 1.9), many = 4 + (r() * 4 | 0)
  F.half(() => banks(b, { n: many, h: [deep * .8, deep * 1.15], R: [deep * 1.2 + .9, deep * 1.4 + 1.9], X: [R + 2.4, L - 9], Z: W - 1.6, m: 'snow', c: SNOW }))
  F.half(() => {
    const l = [['drift', 2], ['boulder', 3], ['logs', 3], ['sled', 2], ['crates', 2], ['bags', 2]]
    cover(b, R + 2, -W + .4, E, W - .4, { l, per: 62, gap: 1.6, most: 9, edge: false })
    cover(b, L - 9.2, -W + .3, L - 4.6, W - .3, { l: [['sled', 4], ['crates', 3], ['logs', 2], ['drift', 2]], per: 40, gap: 1.5, most: 5, sure: true })
  })
  round(b, F)
  b.bare = .42
  return { b, sea: -30, dry: true, hilly: true, draw: .3, drowned: -20, hub: R, plan: { turn: true, middle: { name: K.middle, m: R } }, starts: F.starts, indoors: .3, levels: [DEEP, 0, STEP, STEP * 2], long: L, wide: W + .5, middle: { name: K.middle, x: 7, z: 8 } }
}

// Snow that lies on something.
function cap(b, x, z, w, d, y) { b.look(x - w / 2, y, z - d / 2, x + w / 2, y + .75, z + d / 2, 'snow', SNOW, { rock: 1 + (b.q() * 1e6 | 0) }) }

// ================ the tower
// Four floors. Stairs along two sides of it from the first to the third, a ladder
// for the last, and one outside that goes past all of them.
function tower(b, F, K, R, climbs) {
  const { r } = b, T = R * .62, F1 = STEP, F2 = STEP * 2, F3 = STEP * 3, s1 = -R + 2, s2 = R - 2.1, w = 1.7
  b.take(-R, -R, R, R, 0, 12, 'house')
  const up1 = [s1 + .35, R - 2.05, s1 + RUN, R - .15], up2 = [R - 2.05, s2 - RUN, R - .15, s2 - .35]
  // Over the stairs of both halves, whichever way round those are.
  const both = ([x1, z1, x2, z2]) => F.k > 0 ? [[x1, z1, x2, z2], [-x2, -z2, -x1, -z1]] : [[x1, -z2, x2, -z1], [-x2, z1, -x1, z2]]
  b.slab(-R, -R, R, R, F1, .25, ...K.floor, both(up1)); b.slab(-R, -R, R, R, F2, .25, ...K.floor, both(up2)); b.slab(-T, -T, T, T, F3, .25, ...K.floor)
  const lx = between(r, 1.25, 1.75) - R
  F.half(s => {
    // Which walls there are: open, low, or with windows.
    const ways = [0, 1, 2].map(() => [0, 1].map(() => weigh(b.r, [['low', 4], ['wall', 4], ['open', 2]]))), rungs = !climbs || climbs === s, gap = rungs ? [[lx - .7, lx + .7]] : []
    const c = K.wall, out = (y, along, a, e, kind, gaps = []) => {
      const at = R - .1, seg = (u, v) => {
        if (v - u < .3) return
        if (kind === 'low' || kind === 'open' && y) { along === 'x' ? b.box(u, y, at - .1, v, y + 1.05, at + .1, ...c) : b.box(at - .1, y, u, at + .1, y + 1.05, v, ...c); along === 'x' ? b.look(u, y + 1.05, at - .15, v, y + 1.12, at + .15, ...K.post) : b.look(at - .15, y + 1.05, u, at + .15, y + 1.12, v, ...K.post) }
        else if (kind === 'wall') { const m = (u + v) / 2, k = Math.min(1.2, (v - u) / 2 - .4), holes = k < .5 ? [] : v - u > 6 ? [[u + .8, u + 2.8, 1.05, 2.1], [v - 2.8, v - .8, 1.05, 2.1]] : [[m - k, m + k, 1.05, 2.1]]; b.wall(along, at, u, v, y, y + STEP - .25, ...c, holes, .2) }
      }
      let p = a
      for (const [g, h] of gaps) { seg(p, g); p = h }
      seg(p, e)
    }
    // The ground floor: a wide way in on each side.
    out(0, 'z', -R, R, ways[0][0] === 'open' ? 'low' : ways[0][0], [[-1.4, 1.4]]); out(0, 'x', -R, R, ways[0][1], [[1.6, 3.6]])
    out(F1, 'z', -R, R, ways[1][0], gap); out(F1, 'x', -R, R, ways[1][1] === 'wall' ? 'low' : ways[1][1])
    out(F2, 'z', -R, R, 'low', gap); out(F2, 'x', -R, R, 'low')
    for (const v of [-1.4, 1.4]) b.take(R - 1.5, Math.min(v, 0), R + 2, Math.max(v, 0), 0, 3, 'way'); b.take(1.6, R - 1, 3.6, R + 1.8, 0, 3, 'way')
    // What carries it.
    for (const v of [-1, 1]) { b.box(R - .32, 0, v * R - (v > 0 ? .32 : 0), R + .02, F2 + 1.3, v * R + (v > 0 ? 0 : .32), ...K.post) }
    b.box(T - .25, F2, T - .25, T, F3 - .25, T, ...K.post); b.box(-T, F2, T - .25, -T + .25, F3 - .25, T, ...K.post)
    for (const y of [F1, F2]) { b.look(-R, y - .5, R - .12, R, y - .24, R + .06, ...K.post); b.look(R - .12, y - .5, -R, R + .06, y - .24, R, ...K.post) }
    b.look(-T, F3 - .45, T - .1, T, F3 + .02, T + .06, ...K.post); b.look(T - .1, F3 - .45, -T, T + .06, F3 + .02, T, ...K.post)
    for (const y of [0, F1]) for (const s of [-1, 1]) b.beam(R + .03, y + .2, s * (R - .3), R + .03, y + STEP - .4, s * 1.8, .1, DARK)
    // Up the first two floors, and rails around where one comes up.
    b.stairs(s1, R - 1.1, 'e', 0, F1, w, ...K.floor); b.stairs(R - 1.1, s2, 'n', F1, F2, w, ...K.floor)
    b.rail(up1[0], up1[1], up1[2], up1[1], F1); b.rail(up1[0], up1[1], up1[0], up1[3], F1); b.rail(up2[0], up2[1], up2[0], up2[3], F2); b.rail(up2[0], up2[3], up2[2], up2[3], F2)
    b.take(s1 - 1.5, R - 2.2, s1 + RUN + 1.4, R, 0, F1 + 2, 'way'); b.take(R - 2.2, s2 - RUN - 1.4, R, s2 + 1.4, F1, F2 + 2, 'way')
    // To the top, and the long one outside.
    b.ladder(-T * .4, T + .5, 'n', F2, F3); b.fence(-T + .1, -T + .1, T - .1, T - .1, F3, [['s', -T * .4 - .65, -T * .4 + .65], ['n', T * .4 - .65, T * .4 + .65], ['w', -T, T], ['e', -T, T]], b.parapet(1, c[1])); b.rail(T - .05, -T, T - .05, T, F3)
    if (rungs) b.ladder(R + .5, lx, 'w', 0, F2)
    // Somewhere to hide on each floor.
    b.crate(-1.9, 0, -1.4, 1.15, '#8f7a58'); b.crate(-2.9, F1, 1, 1.1, '#8f7a58'); b.box(R - 3.3, F2, R - 1.2, R - 1.7, F2 + 1, R - .5, 'crate', '#a88255'); b.take(-2.6, -2.1, -1.2, -.7, 0, 1.3)
    for (const [x, z] of [[-R * .5, -R * .5], [R * .5, -R * .3]]) { b.lamp(x, F1 - .27, z, .8) } b.lamp(R * .4, F2 - .27, R * .4, .8)
    b.spot(2.6, 0, 1.6); b.spot(-1, F1, 1.6); b.spot(2, F1, -R + 1.4); b.spot(-R + 1.4, F2, R - 1.6); b.nest(R - 1, F2, R - 2.4); b.nest(0, F2, R - 1); b.spot(.6, F3, 1); b.nest(T - 1, F3, .6); b.spot(R + 2.4, 0, R + 1.6)
    // Snow blown against its foot.
    for (let i = 0; i < 3; i++) { const z = between(b.q, 2.4, R); b.look(R - .2, -.3, z - 1.6, R + between(b.q, .7, 1.4), between(b.q, .3, .6), z + 1.6, 'snow', SNOW, { rock: 1 + (b.q() * 1e6 | 0) }) }
  })
  K.top(b, F, R, T, F3)
}
// A dish on a mast, on a roof with snow.
function crown(b, T, y, K) { for (const u of [-1, 1]) for (const v of [-1, 1]) b.box(u * T - (u > 0 ? .22 : 0), y, v * T - (v > 0 ? .22 : 0), u * T + (u > 0 ? 0 : .22), y + 2.5, v * T + (v > 0 ? 0 : .22), ...K.post) }
function radar(b, F, R, T, y) {
  const K = HOLLOWS.radar, a = b.q() * 6.28, c = Math.cos(a), s = Math.sin(a), Y = y + 5.4
  crown(b, T, y, K); b.box(-T - .3, y + 2.5, -T - .3, T + .3, y + 2.75, T + .3, 'corr', '#7f8f94'); b.look(-T - .2, y + 2.72, -T - .2, T + .2, y + 2.95, T + .2, 'snow')
  b.tube(0, y + 2.7, 0, 0, Y, 0, .35, 'steel', DARK, { sides: 10, r2: .22 }); b.tube(c * .3, Y, s * .3, c * 1.3, Y + .5, s * 1.3, .4, 'paint', '#d9dbd3', { sides: 26, r2: 2.7, cap: false }); b.shell(c * .34, Y + .02, s * .34, c * 1.3, Y + .5, s * 1.3, .36, 0, 1, 'paint', '#aeb6b6', { r2: 2.66, sides: 26, inner: true }); b.tube(c * .4, Y, s * .4, c * 2.3, Y + .95, s * 2.3, .06, 'steel', DARK, { sides: 6 }); b.tube(c * 2.2, Y + .9, s * 2.2, c * 2.5, Y + 1.05, s * 2.5, .22, 'paint', '#a8452f', { sides: 10 })
  for (const [u, v] of [[-1, 1], [1, -1]]) { b.beam(u * T * .8, y + 2.9, v * T * .8, u * T * .8, y + 8.5, v * T * .8, .07, GRAY); for (const h of [6, 7, 8]) b.beam(u * T * .8 - .5, y + h, v * T * .8, u * T * .8 + .5, y + h, v * T * .8, .04, GRAY) }
}
// Two wheels, and cables to a mast on each side with a gondola on them.
function lift(b, F, R, T, y) {
  const K = HOLLOWS.lift, c = pick(b.q, ['#b5483a', '#d0a02c', '#3f6b8c']), Y = y + 3.6
  crown(b, T, y, K); b.box(-T - .5, y + 2.5, -T - .5, T + .5, y + 2.9, T + .5, 'concrete', '#8f958f'); b.look(-T - .4, y + 2.86, -T - .4, T + .4, y + 3.12, T + .4, 'snow')
  for (const u of [-1, 1]) { b.tube(u * 1.7, Y - .5, 0, u * 1.7, Y - .3, 0, 1.3, 'steel', DARK, { sides: 20 }); b.tube(u * 1.7, Y - .45, 0, u * 1.7, Y - .35, 0, 1.38, 'paint', c, { sides: 20 }); b.tube(u * 1.7, y + 2.9, 0, u * 1.7, Y - .3, 0, .2, 'steel', GRAY, { sides: 8 }) }
  F.half(() => {
    const Z = F.SIDE + 12, top = 15
    for (const u of [-3, 3]) { b.beam(u, Y - .4, T, u, top, Z, .07, '#2f3437'); b.beam(u, top, Z, u * 1.2, 46, 130, .07, '#2f3437') }
    b.tube(0, 0, Z, 0, top + .4, Z, .5, 'paint', '#8f9a94', { sides: 12, r2: .34 }); b.look(-3.4, top, Z - .2, 3.4, top + .4, Z + .2, 'steel', DARK); cap(b, 0, Z, 5, 4, 0)
    const t = .55, z = T + (Z - T) * t, h = Y - .4 + (top - Y + .4) * t - 1.2
    b.beam(3, h + 1.2, z, 3, h, z, .08, DARK); gondola(b, 3, h - 2.3, z, c)
  })
}
function gondola(b, x, y, z, c) {
  const at = (w, h) => [[x - w, y + h, z - 1.3], [x + w, y + h, z - 1.3], [x + w, y + h, z + 1.3], [x - w, y + h, z + 1.3]]
  b.hull(at(.75, 0), at(1, .95), 'paint', c); b.hull(at(.95, .95), at(.85, 1.85), 'dark', '#26343c'); b.hull(at(1, 1.85), at(.8, 2.25), 'paint', c); for (const u of [-1, 1]) for (const v of [-1.3, 0, 1.3]) b.beam(x + u, y + .95, z + v, x + u * .87, y + 1.86, z + v, .08, c)
}
// The wheel on top of it, and legs that lean against it.
function mine(b, F, R, T, y) {
  const K = HOLLOWS.mine, Y = y + 5
  crown(b, T, y, K); b.box(-T - .2, y + 2.5, -T - .2, T + .2, y + 2.7, T + .2, ...K.floor); b.look(-T - .1, y + 2.67, -T - .1, T + .1, y + 2.86, T + .1, 'snow')
  for (const u of [-.55, .55]) { b.beam(-1.6, y + 2.7, u, 0, Y, u, .22, '#6d5640', .22, 'planks'); b.beam(1.6, y + 2.7, u, 0, Y, u, .22, '#6d5640', .22, 'planks') }
  const n = 14; for (let i = 0; i < n; i++) { const a = i / n * 6.283, e = (i + 1) / n * 6.283; b.beam(Math.cos(a) * 1.9, Y + Math.sin(a) * 1.9, 0, Math.cos(e) * 1.9, Y + Math.sin(e) * 1.9, 0, .16, '#8a4a34', .2, 'rust'); if (i % 2) b.beam(0, Y, 0, Math.cos(a) * 1.85, Y + Math.sin(a) * 1.85, 0, .06, DARK) }
  b.tube(0, Y, -.75, 0, Y, .75, .16, 'steel', DARK, { sides: 9 }); b.beam(1.9, Y, 0, 1.9, .3, 0, .045, '#2f3437')
  F.half(() => { for (const u of [-1, 1]) b.beam(u * R * .8, 0, R + 4.4, u * T * .8, y + 2.4, T, .34, '#6d5640', .34, 'planks'); b.box(R * .8 - .2, 0, R + 3.6, R * .8 + .2, 2, R + 4.5); b.box(-R * .8 - .2, 0, R + 3.6, -R * .8 + .2, 2, R + 4.5) })
}
// A roof over every floor, each with its snow.
function lodge(b, F, R, T, y) {
  const K = HOLLOWS.lodge, ring = (w, h, up, out) => { const o = w + out; for (const s of [-1, 1]) for (const t of [0, 1]) { const p = (a, e, k) => t ? [e * s, k, a] : [a, k, e * s]; for (const [m, c, d, i] of [['planks', '#6a4630', 0, 0], ['snow', SNOW, .1, .06]]) { const l = d + (d ? .2 : .1); b.hull([p(-o + i, o - i, h + d), p(o - i, o - i, h + d), p(w, w, h + up + d), p(-w, w, h + up + d)], [p(-o + i, o - i, h + l), p(o - i, o - i, h + l), p(w, w, h + up + l), p(-w, w, h + up + l)], m, c) } } }
  crown(b, T, y, K)
  ring(R + .02, STEP - .95, .55, 1); ring(T, y + 2.4, 1.5, .9)
  b.box(-T, y + 2.5, -T, T, y + 2.7, T, ...K.floor); b.hull([[-T, y + 3.88, -T], [T, y + 3.88, -T], [T, y + 3.88, T], [-T, y + 3.88, T]], [[-.1, y + 5.8, -.1], [.1, y + 5.8, -.1], [.1, y + 5.8, .1], [-.1, y + 5.8, .1]], 'snow', SNOW)
  b.box(-T * .55, y + 2.7, -T * .2, -T * .2, y + 6.3, T * .2, 'brick', '#8d6f60'); b.look(-T * .6, y + 6.3, -T * .25, -T * .15, y + 6.5, T * .25, 'snow')
}

// ================ below
function tunnel(b, F, R, climbs) {
  const { r } = b, ends = s => F.LONG - (!climbs ? between(r, 13.5, 18.5) : climbs === s ? between(r, 17.5, 20) : between(r, 13, 14.5)), far = { 1: ends(1), [-1]: ends(-1) }, w = 1.5, c = ['concrete', '#7d8588'], hole = [1.05, -.65, 2.35, .65]
  F.holes.push(...[[-far[-1], -w, -far[-1] + RUN - .4, w], [far[1] - RUN + .4, -w, far[1], w], hole, [-hole[2], -hole[3], -hole[0], -hole[1]]].map(h => b.area(...h)))
  b.box(-far[-1] - .3, DEEP - .4, -w - .3, far[1] + .3, DEEP, w + .3, 'gravel', '#8b9294')
  F.half(half => {
    const e = far[half]
    for (const s of [-1, 1]) b.box(0, DEEP, s * (w + .15) - .15, e + .3, -.02, s * (w + .15) + .15, ...c); b.box(e, DEEP, -w, e + .3, -.02, w, ...c); b.box(hole[2], -.75, -w, e - RUN + .4, -.5, w, ...c); b.box(0, -.75, -w, hole[0], -.5, w, ...c); for (const s of [-1, 1]) b.box(hole[0], -.75, s > 0 ? .65 : -w, hole[2], -.5, s > 0 ? w : -.65, ...c)
    b.stairs(e - RUN, 0, 'e', DEEP, 0, w * 2 - .1, 'concrete', '#a4a9aa'); for (const s of [-1, 1]) b.rail(e - RUN + .4, s * w, e, s * w, 0); b.rail(e - RUN + .4, -w, e - RUN + .4, w, 0)
    b.take(e - RUN - 1.5, -w - .3, e + 2, w + .3, DEEP, 2, 'way')
    // Timber to hold it, things to hide behind, first on one side and then the other.
    for (let x = 4; x < e - RUN - 1; x += 4.2) { for (const s of [-1, 1]) b.look(x - .1, DEEP, s * (w - .1) - .1, x + .1, -.75, s * (w - .1) + .1, 'planks', '#7a6248'); b.look(x - .12, -.95, -w, x + .12, -.75, w, 'planks', '#7a6248') }
    for (let x = 6, s = 1; x < e - RUN - 2; x += 5.4, s = -s) { b.box(x - .5, DEEP, s > 0 ? .55 : -w, x + .5, DEEP + 1.3, s > 0 ? w : -.55, 'crate', '#a88255'); b.lamp(x + 2, -.77, 0, 1); b.spot(x + 2.4, DEEP, 0) }
    b.lamp(3.4, -.77, 0, 1); b.ladder(1.7, 0, 'e', DEEP, 0); b.spot(3.6, DEEP, .4)
    for (const s of [-.65, .65]) b.rail(hole[0], s, hole[2], s, 0); b.rail(hole[0], -.65, hole[0], .65, 0)
  })
}

// ================ to the sides
function lot(b, F, x1, x2, za, zb, v, wood, once, mid) {
  const z1 = Math.min(za, zb), z2 = Math.max(za, zb), w = x2 - x1, d = z2 - z1, X = (x1 + x2) / 2, Z = (z1 + z2) / 2, { r } = b
  const kind = weigh(r, [['hut', once.has('hut') ? 3 : 7], ['hill', once.has('hill') ? 3 : 7], ['woods', 2], ['arch', once.has('arch') ? 1 : 3], ['wreck', once.has('wreck') || w < 9.4 ? 0 : 5], ['camp', once.has('camp') ? 1 : 4], ['pond', once.has('pond') ? 0 : 3]])
  once.add(kind)
  if (kind === 'hut') {
    const a = Math.min(w - 1.2, between(r, 7, 8.6)), e = Math.min(d - 2.4, between(r, 5.4, 6.8)), x = X + between(r, -1, 1) * Math.max(0, (w - a) / 2 - .6), z = Z + between(r, -1, 1) * Math.max(0, (d - e) / 2 - .8)
    hut(b, x - a / 2, z - e / 2, x + a / 2, z + e / 2, v, wood)
    trees(b, x1, z1, x2, z2, 2)
  } else if (kind === 'hill') {
    hill(b, X + between(r, -.6, .6), Z + between(r, -.6, .6), Math.min(w - .8, between(r, 8.4, 10)), Math.min(d - 1.6, between(r, 7.6, 9.4)))
    trees(b, x1, z1, x2, z2, 2)
  } else if (kind === 'arch') {
    const l = Math.min(w - 1.5, between(r, 5.5, 7)), z = Z + between(r, -1, 1) * Math.max(0, d / 2 - 3.4)
    arch(b, X, z, l, v); trees(b, x1, z1, x2, z2, 2)
  } else if (kind === 'wreck') {
    wreck(b, X, Z + between(r, -1, 1) * Math.max(0, d / 2 - 4), w - 1); trees(b, x1, z1, x2, z2, 1)
  } else if (kind === 'camp') { camp(b, X, Z + between(r, -1, 1) * Math.max(0, d / 2 - 4.2)); trees(b, x1, z1, x2, z2, 2) }
  else if (kind === 'pond') { pond(b, X, Z, Math.min(w - 1.4, 9), Math.min(d - 1.6, 9)); trees(b, x1, z1, x2, z2, 2) }
  else trees(b, x1, z1, x2, z2, 5)
  b.spot(X, 0, z1 + .4); b.spot(X, 0, z2 - .4)
}
// Trunks stop bullets, boughs do not.
function trees(b, x1, z1, x2, z2, n) {
  const { r, q } = b
  let put = 0
  for (let i = 0; i < n * 8 && put < n; i++) {
    const x = between(r, x1 + .6, x2 - .6), z = between(r, z1 + .6, z2 - .6), stone = put % 3 === 2
    if (!b.free(x - 1, z - 1, x + 1, z + 1, 0, 3, 1.1)) continue
    put++
    if (stone) { b.rock(x, 0, z, 2.6, 1.9, 2.2, 'rock', '#b9c4cc'); cap(b, x, z, 2, 1.6, 1.35); b.take(x - 1.3, z - 1.1, x + 1.3, z + 1.1, 0, 2); continue }
    b.box(x - .22, 0, z - .22, x + .22, 5, z + .22); pine(b, x, z, 7.5 + q() * 4.5, 7); b.take(x - .5, z - .5, x + .5, z + .5, 0, 3)
  }
}
// A fir with snow on it, its lowest boughs above one's head.
const pine = (b, x, z, h, n) => { fir(b, x, z, h, n, { inks: ['#55715f', '#4c6a5c', '#5f7a66'], low: Math.max(.12, 1.7 / h) }); fir(b, x + .02, z + .02, h * 1.006 + .12, n, { inks: ['#eef4f8', '#e3ebf0'], low: Math.max(.16, 2.3 / h) }) }

// Of wood, with a roof that leans to both sides and a chimney.
function hut(b, x1, z1, x2, z2, v, c) {
  const near = v < 0 ? 's' : 'n', back = v < 0 ? 'n' : 's', H = 2.75, X = (x1 + x2) / 2, Z = (z1 + z2) / 2, D = (z2 - z1) / 2, up = D * .62
  b.take(x1 - .3, z1 - .3, x2 + .3, z2 + .3, 0, 3.4, 'house')
  house(b, { x1, z1, x2, z2, h: H, m: 'planks', c, c2: '#c9ae86', roof: false, doors: { [near]: [null], [back]: [null], ...b.r() < .5 && { w: [null] }, ...b.r() < .5 && { e: [null] } }, windows: .7, deep: 1, kinds: ['bunks', 'mess', 'store'] })
  b.look(x1, .0, z1, x2, .02, z2, 'planks', '#a88a62'); b.box(x1, H, z1, x2, H + .15, z2, 'planks', '#8a6a4a'); b.box(x1, H + .15, Z - D * .5, x2, H + up * .6, Z + D * .5)
  for (const x of [x1 + .08, x2 - .08]) b.hull([[x - .08, H + .1, z1], [x - .08, H + .1, z2], [x - .08, H + up, Z]], [[x + .08, H + .1, z1], [x + .08, H + .1, z2], [x + .08, H + up, Z]], 'planks', c)
  for (const s of [-1, 1]) for (const [m, k, y, o] of [['planks', '#6a4e3a', 0, .55], ['snow', SNOW, .12, .48]]) {
    const e = D + o, h = H + .1 - o * .62, t = y ? .26 : .12, p = (x, a) => [[x, h + y, Z + s * e], [x, H + up + .1 + y, Z], [x, H + up + .1 + y + t, Z], [x, h + y + t, Z + s * e]]
    b.hull(p(x1 - o), p(x2 + o), m, k)
  }
  const x = X + (x2 - x1) * .28; b.look(x - .3, H + .2, Z + .5, x + .3, H + up + 1, Z + 1.1, 'brick', '#8d6f60'); b.look(x - .36, H + up + 1, Z + .44, x + .36, H + up + 1.14, Z + 1.16, 'snow')
  for (const s of [-1, 1]) b.look(X - .5, 0, Z + s * (D + 1.1) - .3, X + .6, .16, Z + s * (D + 1.1) + .3, 'snow', SNOW, { rock: 1 + (b.q() * 1e6 | 0) })
}
// Ground that rises in steps low enough to walk up, under a smooth slope, with
// sandbags on top: one of the places to shoot from.
function hill(b, x, z, w, d) {
  const n = 5, h = .42, inset = .62, W = i => w / 2 - i * inset, D = i => d / 2 - i * inset
  b.take(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 0, 4, 'house')
  for (let i = 0; i < n; i++) b.box(x - W(i), i * h, z - D(i), x + W(i), (i + 1) * h, z + D(i))
  const at = (u, v, y) => [[x - u, y, z - v + .7], [x - u + .7, y, z - v], [x + u - .7, y, z - v], [x + u, y, z - v + .7], [x + u, y, z + v - .7], [x + u - .7, y, z + v], [x - u + .7, y, z + v], [x - u, y, z + v - .7]], top = n * h
  b.hull(at(w / 2 + .5, d / 2 + .5, 0), at(W(n - 1) + .1, D(n - 1) + .1, top), 'snow', SNOW)
  const u = W(n - 1), v = D(n - 1), { r } = b
  for (const s of [-1, 1]) PROPS.bags[3](b, b.q, x + s * (u - .55), top, z + between(r, -.4, .4) * v, true)
  if (r() < .6) PROPS.bags[3](b, b.q, x, top, z + (r() < .5 ? -1 : 1) * (v - .5), false)
  b.spot(x, top, z); b.nest(x + u - 1.4, top, z); b.nest(x - u + 1.4, top, z)
  for (let i = 0; i < 3; i++) { const a = b.q() < .5 ? -1 : 1, X = x + a * (w / 2 - .4), Z = z + between(b.q, -.7, .7) * d / 2; b.look(X - .7, 0, Z - .6, X + .7, .55, Z + .6, 'rock', '#b9c4cc', { rock: 1 + (b.q() * 1e6 | 0) }) }
}
// A plane that did not make it over the mountains: broken in two, with a way through
// each part and between them.
function wreck(b, x, z, l) {
  const { r, q } = b, R = 1.62, Y = 1.2, c = pick(q, ['#c9ced0', '#d8d2c2']), band = pick(q, ['#b5483a', '#3f6b8c', '#d0a02c']), gap = between(r, 1.5, 2), a = x - l / 2, e = x + l / 2, m = a + (l - 2.4) * between(r, .42, .58), turn = r() < .5 ? 1 : -1, slip = between(r, .3, .8)
  const hull = (u1, u2, v) => {
    b.shell(u1, Y, v, u2, Y, v, R, 0, 1, 'panel', c, { sides: 22 }); b.shell(u1, Y, v, u2, Y, v, R - .09, 0, 1, 'panel', '#8f989a', { sides: 22, inner: true })
    for (const s of [-1, 1]) { b.box(u1, 0, v + s * (R - .12) - .14, u2, 2, v + s * (R - .12) + .14); b.look(u1, Y - .42, v + s * (R + .005) - .03, u2, Y - .2, v + s * (R + .005) + .03, 'paint', band); for (let u = u1 + .5; u < u2 - .4; u += .95) b.look(u, Y + .18, v + s * (R + .01) - .03, u + .42, Y + .55, v + s * (R + .01) + .03, 'dark', '#22303a') }
    b.box(u1, 2.42, v - R * .8, u2, Y + R, v + R * .8); b.box(u1 + .04, 0, v - 1.2, u2 - .04, .22, v + 1.2, 'grate', '#9aa0a2')
    for (let u = u1; u < u2 + .1; u += (u2 - u1) / 2) for (let i = 0; i < 10; i++) { const p = i / 10 * Math.PI, t = (i + 1) / 10 * Math.PI, k = R - .05; b.beam(u, Y + Math.sin(p) * k, v + Math.cos(p) * k, u, Y + Math.sin(t) * k, v + Math.cos(t) * k, .09, GRAY) }
    for (let u = u1 + .9; u < u2 - .7; u += 1.5) if (r() < .55) { const s = r() < .5 ? -1 : 1; b.box(u - .25, .22, v + s * .95 - .35, u + .25, .72, v + s * .95 + .35, 'cloth', '#4f6672'); b.box(u + .15, .72, v + s * .95 - .35, u + .28, 1.25, v + s * .95 + .35, 'cloth', '#4f6672') }
    b.spot((u1 + u2) / 2, .22, v)
  }
  b.take(a, z - 2.6, e, z + 2.6, 0, 4, 'house'); b.take(a - 1.5, z - 1, e + .6, z + 1.2, 0, 2, 'way'); b.take(m, z - 4, m + gap, z + 4, 0, 2, 'way')
  hull(a, m, z); hull(m + gap, e - 1.2, z + turn * slip)
  // Its tail, in the air, and a wing that lies beside it.
  const t = e - 1.2, v = z + turn * slip; b.hull([[t - 2.4, Y + R - .1, v - .1], [t, Y + R - .1, v - .1], [t + .5, Y + R + 2.5, v - .05], [t - .6, Y + R + 2.5, v - .05]], [[t - 2.4, Y + R - .1, v + .1], [t, Y + R - .1, v + .1], [t + .5, Y + R + 2.5, v + .05], [t - .6, Y + R + 2.5, v + .05]], 'paint', band)
  const wz = z - turn * 2.9; b.hull([[a + .6, 0, wz - .5], [a + 4.4, 0, wz - .8], [a + 4.4, 0, wz + .8], [a + .6, 0, wz + .5]], [[a + .6, .55, wz - .3], [a + 4.4, .95, wz - .5], [a + 4.4, .95, wz + .5], [a + .6, .55, wz + .3]], 'panel', c); b.box(a + .8, 0, wz - .55, a + 4.3, .75, wz + .55); b.take(a + .5, wz - .8, a + 4.5, wz + .8, 0, 1)
  b.tube(a + 2.2, .9, wz, a + 3.6, 1, wz, .42, 'steel', DARK, { sides: 12, r2: .34 }); cap(b, a + (m - a) / 2, z, (m - a) * .9, 2, Y + R - .28); b.spot(m + gap / 2, 0, z)
  for (const u of [a, e - 1.2]) b.look(u - 1, -.25, z - R - .5, u + 1, .5, z - R + .5, 'snow', SNOW, { rock: 1 + (q() * 1e6 | 0) })
}
// Tents around a fire.
function camp(b, x, z) {
  const { r, q } = b, n = 3, c = pick(q, ['#c9752e', '#b5483a', '#5f7f4f', '#3f6b8c'])
  for (let i = 0; i < n; i++) {
    const [u, v] = [[-2.9, -1.5], [2.9, -.9], [.2, 2.9]][i], X = x + u + between(r, -.3, .3), Z = z + v + between(r, -.3, .3), t = i === 2, w = t ? 1.5 : 1.05, d = t ? 1.05 : 1.5, k = i % 2 ? c : '#d8cfb4'
    if (!b.free(X - w, Z - d, X + w, Z + d, 0, 2, .9)) continue
    b.take(X - w, Z - d, X + w, Z + d, 0, 1.6); b.box(X - w * .8, 0, Z - d * .8, X + w * .8, 1.05, Z + d * .8)
    const p = (s, y, o) => t ? [X + o * w, y, Z + s * d] : [X + s * w, y, Z + o * d]
    for (const s of [-1, 1]) b.hull([p(s, 0, -1), p(s, 0, 1), p(0, 1.55, .9), p(0, 1.55, -.9)], [p(s * .9, 0, -1), p(s * .9, 0, 1), p(0, 1.48, .9), p(0, 1.48, -.9)], 'cloth', k)
    b.hull([p(-.85, 0, -.93), p(.85, 0, -.93), p(0, 1.45, -.86)], [p(-.85, 0, -.9), p(.85, 0, -.9), p(0, 1.45, -.83)], 'cloth', '#3a3f3f'); b.hull([p(-.85, 0, .93), p(.85, 0, .93), p(0, 1.45, .86)], [p(-.85, 0, .9), p(.85, 0, .9), p(0, 1.45, .83)], 'cloth', k)
  }
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; b.look(x + Math.cos(a) * .62 - .16, 0, z + Math.sin(a) * .62 - .16, x + Math.cos(a) * .62 + .16, .24, z + Math.sin(a) * .62 + .16, 'rock', '#8f989a') }
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + .4; b.beam(x + Math.cos(a) * .5, .06, z + Math.sin(a) * .5, x, .55, z, .1, '#4a3a2c', .1, 'planks') } b.look(x - .22, .05, z - .22, x + .22, .3, z + .22, 'glow', '#ff9a3c'); b.lamp(x, .9, z, 1.1); b.box(x - .4, 0, z - .4, x + .4, .35, z + .4, null, '', { step: true }); b.take(x - .8, z - .8, x + .8, z + .8, 0, 1)
  b.tube(x - 1.7, .2, z + 1.25, x - .3, .2, z + 1.6, .2, 'planks', '#7d6146', { sides: 8 }); b.spot(x + 1.5, 0, z + .8)
}
// Water under ice, with the snow pushed off it to all sides, and a hole for fishing.
function pond(b, x, z, w, d) {
  const { r, q } = b, n = 20, at = (k, y) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.283; return [x + Math.cos(a) * w / 2 * k, y, z + Math.sin(a) * d / 2 * k] })
  b.hull(at(.99, .004), at(1, .014), 'glass', '#9cc4d6'); b.look(x - .45, .01, z - .45, x + .45, .024, z + .45, 'dark', '#12303c'); b.box(x + .8, 0, z - .2, x + 1.2, .42, z + .2, 'planks', '#8a6a4a')
  for (let i = 0; i < 9; i++) { const a = (i + r() * .5) / 9 * 6.283, X = x + Math.cos(a) * w * .5, Z = z + Math.sin(a) * d * .5, s = between(r, 1.5, 2.3), h = between(r, .8, 1.35); if (r() < .3 || !b.free(X - s / 2, Z - s / 2, X + s / 2, Z + s / 2, 0, 2, .3)) continue; b.rock(X, -.1, Z, s, h, s, 'snow', SNOW); b.take(X - s / 2, Z - s / 2, X + s / 2, Z + s / 2, 0, h) }
  b.take(x - w * .36, z - d * .36, x + w * .36, z + d * .36, 0, 2, 'way'); b.spot(x, 0, z + 1)
}
// A shelter of bent sheets, open at both ends, half under the snow.
function arch(b, x, z, l, v) {
  const R = 2.5, c = pick(b.q, ['#8f9a8a', '#8b9aa3', '#a58a74']), a = x - l / 2, e = x + l / 2
  b.take(a, z - R, e, z + R, 0, 3, 'house'); b.take(a - 1.2, z - 1.2, e + 1.2, z + 1.2, 0, 2.2, 'way')
  b.shell(a, 0, z, e, 0, z, R, 0, .5, 'corr', c, { sides: 26 }); b.shell(a, 0, z, e, 0, z, R - .1, 0, .5, 'corr', '#b9c0bd', { sides: 26, inner: true })
  b.shell(a + .25, .02, z, e - .25, .02, z, R + .14, .13, .37, 'snow', SNOW, { sides: 30 })
  for (const s of [-1, 1]) { b.box(a, 0, z + s * (R - .22) - .2, e, 1.25, z + s * (R - .22) + .2); b.box(a, 1.25, z + s * (R - .62) - .25, e, 1.95, z + s * (R - .62) + .25) } b.box(a, 1.95, z - R + .7, e, R, z + R - .7)
  for (const X of [a, e]) for (let i = 0; i < 9; i++) { const p = i / 9 * Math.PI, t = (i + 1) / 9 * Math.PI; b.beam(X, Math.sin(p) * R, z + Math.cos(p) * R, X, Math.sin(t) * R, z + Math.cos(t) * R, .16, DARK) }
  b.lamp(x, R - .1, z, .8); b.spot(x, 0, z)
  for (const s of [-1, 1]) b.look(a + .3, -.2, z + s * R - .9, e - .3, .9, z + s * R + .9, 'snow', SNOW, { rock: 1 + (b.q() * 1e6 | 0) })
  b.crate(x + l * .28, 0, z + v * 1.1, 1)
}

// Rock on all sides, snow above it, and a wood.
function round(b, F) {
  const { q } = b, L = F.LONG, W = F.SIDE
  for (const s of [-1, 1]) { b.look(s * (L + .3), -.6, -520, s * 520, -.02, 520, 'snow', SNOW, { far: true }); b.look(-L - .3, -.6, s * (W + .3), L + .3, -.02, s * 520, 'snow', SNOW, { far: true }) }
  for (const [x1, z1, x2, z2] of [[-L - .4, -W - .4, L + .4, -W], [-L - .4, W, L + .4, W + .4], [-L - .4, -W, -L, W], [L, -W, L + .4, W]]) { b.box(x1, -.5, z1, x2, 1.6, z2); b.box(x1, 1.6, z1, x2, 40, z2, null, '', { thin: true, air: true }) }
  const wall = (x, z, w, d) => { const h = between(q, 2.6, 5.4); b.look(x - w / 2, -.4, z - d / 2, x + w / 2, h, z + d / 2, 'rock', pick(q, ['#b9c4cc', '#aab6bf', '#c4cdd3']), { rock: 1 + (q() * 1e6 | 0) }); cap(b, x, z, w * .82, d * .8, h - .55) }
  for (const s of [-1, 1]) { for (let x = -L - 2; x < L + 4; x += between(q, 4.6, 6.4)) wall(x, s * (W + 2.3), 8, 5); for (let z = -W; z < W + 3; z += between(q, 4.6, 6.4)) wall(s * (L + 2.3), z, 5, 8) }
  for (let i = 0; i < 130; i++) { const side = q() < .62, near = q() * q(), s = q() < .5 ? -1 : 1; const x = side ? between(q, -L - 30, L + 30) : s * (L + 6 + near * 45), z = side ? s * (W + 6.5 + near * 40) : between(q, -W - 6, W + 6); if (Math.abs(x) < 5 && Math.abs(z) > W) continue; near < .25 ? pine(b, x, z, 8 + q() * 8, 6) : fir(b, x, z, 9 + q() * 8, 4, { inks: ['#9db3b0', '#8aa29f', '#b3c4c4'] }) }
  for (const s of [-1, 1]) { b.look(s * (L - .3) - .08, 0, -1.6, s * (L - .3) + .08, 3, -1.4, 'planks', '#6d5640'); b.look(s * (L - .3) - .08, 0, 1.4, s * (L - .3) + .08, 3, 1.6, 'planks', '#6d5640'); b.sign({ x: s * (L - .42), y: 2.5, z: 0, face: s < 0 ? 'e' : 'w', w: 3.4, h: .75, text: s < 0 ? 'BLUE' : 'RED', bg: s < 0 ? '#1f5c95' : '#98352a' }) }
}
