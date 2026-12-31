// What stands on the rails, and what may be in the middle of the bridge instead.
import { GRAY, DARK, YELLOW } from './build.js'
import { house } from './house.js'
import { pick, footed } from './props.js'

export const TOP = 4, FLOOR = 1
const WALLS = [['#7f5a48', '#b5a68c'], ['#5f7480', '#a7b0b0'], ['#8a8f78', '#b9b49c'], ['#93604a', '#8f8a7c']]
export const COLORS = ['#7d3f33', '#3f5f72', '#6b7350', '#8c6a3c', '#59606a', '#7b4a5a']

// ---- wagons. All are three meters wide, with the roof or a walk at TOP, which
// makes a high way of the whole train.
function under(b, x1, x2) {
  b.box(x1, .55, -1.5, x2, FLOOR, 1.5, 'steel', DARK)
  for (const x of [x1 + 1.5, x2 - 1.5]) {
    b.box(x - 1, .05, -.95, x + 1, .55, .95, 'steel', '#363c40')
    for (const s of [-1, 1]) {
      // Wheels with a bright tread and a hub, and the frame they hang in.
      for (const u of [-.6, .6]) {
        b.tube(x + u, .47, s * .78, x + u, .47, s * .95, .42, 'steel', '#8d9396', { sides: 16, cap: 'end' }); b.tube(x + u, .47, s * .95, x + u, .47, s * .955, .34, 'steel', '#4b4540', { sides: 14, cap: 'disc' })
        b.look(x + u - .15, .32, s * .96, x + u + .15, .62, s * 1.12, 'steel', '#565c60'); b.tube(x + u, .47, s * 1.12, x + u, .47, s * 1.15, .09, 'paint', YELLOW, { sides: 8, cap: 'end' })
      }
      b.look(x - .98, .5, s * 1, x + .98, .64, s * 1.1, 'steel', '#454b50')
      for (const u of [-.14, .14]) b.tube(x + u, .22, s * 1.05, x + u, .52, s * 1.05, .09, 'rust', '#9a7a62', { sides: 8, cap: false })
      b.look(x - .32, .14, s * .98, x + .32, .24, s * 1.12, 'steel', '#454b50')
    }
  }
  for (const [x, s] of [[x1, -1], [x2, 1]]) {
    for (const z of [-.95, .95]) { b.tube(x, .8, z, x + s * .27, .8, z, .08, 'steel', GRAY, { sides: 8, cap: false }); b.tube(x + s * .27, .8, z, x + s * .32, .8, z, .19, 'steel', DARK, { sides: 12 }) }
    b.look(x, .68, -.1, x + s * .26, .86, .1, 'steel', '#565c60'); b.beam(x, .7, .4, x + s * .2, .36, .3, .05, '#2a2e30')
  }
  // What hangs below: a tank for the air, and a box for the brakes.
  const m = (x1 + x2) / 2
  if (x2 - x1 > 7) { b.tube(m - 1.1, .34, .7, m + .3, .34, .7, .2, 'paint', '#3a4044', { sides: 10 }); b.look(m + .5, .18, .5, m + 1.2, .55, 1.1, 'panel', '#4b5257'); b.look(m - .5, .18, -1.1, m + .4, .55, -.5, 'panel', '#4b5257') }
}
export const WAGONS = {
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
    // Posts at the corners, the rail the doors run on.
    for (const s of [-1, 1]) { for (const x of [x1 + .06, x2 - .06]) b.look(x - .08, FLOOR, s * 1.47, x + .08, TOP - .2, s * 1.55, 'steel', c); b.look(x1 + .2, FLOOR + 2.36, s * 1.5, x2 - .2, FLOOR + 2.44, s * 1.59, 'steel', DARK) }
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
    // A dark skirt, a line under the roof, and frames of the windows.
    for (const s of [-1, 1]) {
      const door = s > 0 ? x2 - 1.5 : x1 + 1.5
      for (const [p, q] of [[x1, door - .7], [door + .7, x2]]) if (q - p > .1) b.look(p, FLOOR, s * 1.49, q, FLOOR + .22, s * 1.53, 'paint', '#3a3f42')
      b.look(x1, TOP - .34, s * 1.5, x2, TOP - .28, s * 1.54, 'paint', '#d8cfae')
      for (let x = x1 + .8; x + 1.5 < x2 - .4; x += 2) if (x + 1.4 < door - .9 || x > door + .9) { b.look(x + .67, FLOOR + 1.62, s * 1.4, x + .73, FLOOR + 2.05, s * 1.46, 'steel', GRAY); b.look(x, FLOOR + 1.6, s * 1.4, x + 1.4, FLOOR + 1.64, s * 1.46, 'steel', GRAY) }
    }
    for (let x = x1 + 3; x < x2 - 3; x += 2) { const s = b.q() < .5 ? -1 : 1; b.box(x - .25, FLOOR, s * .45 - .02, x + .25, FLOOR + .45, s * 1.3, 'cloth', '#7a3f35'); b.box(x + .25, FLOOR, s * .45 - .02, x + .37, FLOOR + 1.1, s * 1.3, 'cloth', '#7a3f35') }
    b.lamp((x1 + x2) / 2 - 2, TOP - .2, 0, .8); b.lamp((x1 + x2) / 2 + 2, TOP - .2, 0, .8); b.spot((x1 + x2) / 2, FLOOR, 0)
  },
  tank(b, x1, x2, c) {
    under(b, x1, x2)
    b.tube(x1 + .4, 2.3, 0, x2 - .4, 2.3, 0, 1.36, 'paint', c, { solid: true, sides: 20 })
    for (const t of [.25, .5, .75]) { const x = x1 + (x2 - x1) * t; b.tube(x - .06, 2.3, 0, x + .06, 2.3, 0, 1.39, 'steel', DARK, { sides: 20, cap: false }) }
    b.box(x1, TOP - .15, -.75, x2, TOP, .75, 'grate', '#c9ced0'); b.tube((x1 + x2) / 2, TOP, 0, (x1 + x2) / 2, TOP + .28, 0, .4, 'steel', GRAY, { sides: 12, solid: true })
    // Rounded ends, a ladder up the side, and what is in it.
    for (const [x, s] of [[x1 + .4, -1], [x2 - .4, 1]]) b.tube(x, 2.3, 0, x + s * .26, 2.3, 0, 1.36, 'paint', c, { sides: 20, r2: .95, cap: 'end' })
    { const m = (x1 + x2) / 2, on = i => [2.3 + Math.sin(-1.1 + i * .3) * 1.45, Math.cos(-1.1 + i * .3) * 1.45]; for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const [y, z] = on(i), [h, w] = on(i + 1); for (const u of [-.2, .2]) b.beam(m + u, y, s * z, m + u, h, s * w, .04, GRAY); b.beam(m - .2, y, s * z, m + .2, y, s * z, .03, GRAY) } }
    for (const x of [x1 + .4, x2 - .4]) b.box(x - .08, FLOOR, -.7, x + .08, TOP - .15, .7, 'steel', DARK)
  },
  flat(b, x1, x2, c) {
    under(b, x1, x2)
    const n = x2 - x1 > 12.6 ? 2 : 1, m = (x1 + x2) / 2
    for (let i = 0; i < n; i++) b.container(m + (i - (n - 1) / 2) * 6.2, FLOOR, 0, 'x', pick(b.q, b.paints), n > 1 && i === 1 && b.r() < .6)
    // Over the ends one walks on planks.
    const l = m - n * 3.1, h = m + n * 3.1
    for (const [p, q] of [[x1, l], [h, x2]]) if (q - p > .3) b.box(p, FLOOR + 2.46, -.6, q, FLOOR + 2.6, .6, 'planks', '#b99a6c')
  },
  // Full of coal: nothing to walk through, a walk over the top.
  hopper(b, x1, x2, c) {
    under(b, x1, x2); b.box(x1 + .3, FLOOR, -1.4, x2 - .3, 3.3, 1.4, 'corr', c); b.look(x1 + .5, 3.3, -1.2, x2 - .5, 3.55, 1.2, 'gravel', '#33373a')
    for (let x = x1 + 1; x < x2 - .5; x += 1.6) for (const s of [-1, 1]) b.look(x - .06, FLOOR, s * 1.44 - .05, x + .06, 3.3, s * 1.44 + .05, 'steel', DARK)
    b.box(x1, TOP - .15, -.7, x2, TOP, .7, 'grate', '#c9ced0'); for (const x of [x1 + .4, (x1 + x2) / 2, x2 - .4]) b.box(x - .08, 3.3, -.6, x + .08, TOP - .15, .6, 'steel', DARK)
  },
  // The engine: a cab with a door on each side, and its long back to walk on.
  loco(b, x1, x2, c) {
    under(b, x1, x2); const m = x2 - 3.6
    b.box(x1 + .2, FLOOR, -1.15, m, TOP, 1.15, 'paint', c); b.look(x1, FLOOR, -1.45, x2, FLOOR + .16, 1.45, 'steel', YELLOW)
    for (const s of [-1, 1]) for (let x = x1 + 1; x + 1.4 < m; x += 1.9) b.look(x, 1.7, s * 1.16 - .02, x + 1.4, 3.3, s * 1.16 + .02, 'vent', GRAY)
    b.tube(x1 + 1.6, TOP, .5, x1 + 1.6, TOP + .5, .5, .2, 'steel', DARK, { sides: 10 })
    // Both fronts: lights, a grille, stripes. A hand rail along the back, horns.
    for (const [x, s, w] of [[x1 + .2, -1, 1.15], [x2, 1, 1.42]]) {
      b.look(x, FLOOR + .16, -w, x + s * .03, FLOOR + .5, w, 'hazard')
      for (const z of [-w + .3, w - .3]) { b.tube(x, FLOOR + .78, z, x + s * .08, FLOOR + .78, z, .16, 'steel', '#c9ced0', { sides: 12, cap: false }); b.tube(x + s * .06, FLOOR + .78, z, x + s * .07, FLOOR + .78, z, .14, 'glow', '#fff0d0', { sides: 12, cap: 'disc' }) }
    }
    b.look(x1 + .14, 1.8, -.7, x1 + .2, 3.4, .7, 'vent', GRAY)
    for (const s of [-1, 1]) { b.beam(x1 + .4, 2.15, s * 1.36, m - .2, 2.15, s * 1.36, .04, YELLOW); for (let x = x1 + .4; x < m; x += 1.9) b.beam(x, FLOOR + .16, s * 1.36, x, 2.15, s * 1.36, .04, YELLOW); b.look(x1 + .2, 3.55, s * 1.152, m, 3.72, s * 1.17, 'paint', '#d8cfae'); b.look(m, FLOOR + .5, s * 1.5, m + .85, FLOOR + .66, s * 1.52, 'paint', '#d8cfae'); b.tube(m + .7, TOP + .1, s * .3, m + 1.3, TOP + .1, s * .3, .05, 'steel', YELLOW, { sides: 8, r2: .11 }) }
    for (const s of [-1, 1]) { b.wall('x', s * 1.42, m, x2, FLOOR, TOP - .2, 'paint', c, [[m + .9, m + 2.6, 0, 2.2]], .16); steps(b, m + 1.75, s); b.wall('z', s < 0 ? m + .08 : x2 - .08, -1.34, 1.34, FLOOR, TOP - .2, 'paint', c, [[-1, 1, 1.05, 2.2]], .16) }
    b.box(m, TOP - .2, -1.55, x2, TOP, 1.55, 'plate', '#8f9698'); b.lamp(m + 1.8, TOP - .2, 0, .7); b.spot(m + 1.8, FLOOR, 0)
  }
}
// Something to hide behind on top of each kind, at one edge and then at the other.
// busy: where people come up or cross, nothing stands there.
const TOPS = {
  tank: ['plate', '#8f9698', .78, 1.36, TOP - 1], hopper: ['plate', '#7d8f98', .73, 1.36, 3.3], loco: ['vent', GRAY, .42, 1.12, TOP],
  flat: ['crate', '#a88255', .12, 1.2, FLOOR + 2.6], box: ['crate', '#a88255', .4, 1.45, TOP], coach: ['vent', GRAY, .4, 1.45, TOP]
}
export function tops(b, w, busy) {
  const [m, c, v1, v2, low] = TOPS[w.kind], x2 = w.kind === 'loco' ? w.x2 - 3.6 : w.x2, l = x2 - w.x1, high = (w.kind === 'flat' ? low : TOP) + 1.15
  let k = b.q() < .5 ? -1 : 1
  for (const t of l > 7 ? [.27, .73] : [.5]) for (const u of [0, 1.3, -1.3, 2.4, -2.4].map(d => w.x1 + l * t + d)) {
    if (!b.lies(u, w.z, TOP) || u < w.x1 + .9 || u > x2 - .9 || busy.some(o => Math.abs(o - u) < 1.75)) continue
    const z1 = Math.min(k * v1, k * v2) + w.z, z2 = Math.max(k * v1, k * v2) + w.z
    b.box(u - .55, low, z1, u + .55, high, z2, m, c); b.take(u - .55, z1, u + .55, z2, TOP, TOP + 1.2); k = -k
    break
  }
}
function steps(b, x, s) { b.stairs(x, s * 2.94, s > 0 ? 'n' : 's', 0, FLOOR, 1.7) }
function ends(b, x1, x2, c, m) { for (const s of [-1, 1]) b.wall('z', s < 0 ? x1 + .08 : x2 - .08, -1.34, 1.34, FLOOR, TOP - .2, m, c, [[-.65, .65, 0, 2.2]], .16) }

// What may be in the middle of the bridge.
export const signal = {
  name: 'Signal house', m: 4.6,
  build(b, tracks = [0]) {
    const X = 4.4, Z = 6.6, Y = 4.8
    for (const x of [-X + .3, X - .3]) for (const z of [-Z + .3, -2.3, 2.3, Z - .3]) { b.box(x - .22, 0, z - .22, x + .22, Y - .4, z + .22, 'steel', YELLOW); footed(b, x, z, .22, 0, Y - .4); b.take(x - .25, z - .25, x + .25, z + .25, 0, 4, 'post') }
    const c = b.walls || pick(b.q, WALLS)
    b.take(-X, -Z, X, Z, Y, Y + 4, 'house')
    b.slab(-X - 1.5, -Z, X + 1.5, Z, Y, .4, 'plate', '#99a2a2')
    house(b, { x1: -X, z1: -Z + 1.4, x2: X, z2: Z - 1.4, y: Y, h: 2.8, open: b.r() < .5, m: 'panel', c: c[0], c2: c[1], roofM: 'planks', roofC: '#d8dde0', doors: { w: [null], e: [null], n: [null], s: [null] }, kinds: ['control', 'office'], windows: .95, edge: 'none' })
    // Steps from the roofs of the train, and ladders from the walkways.
    b.fence(-X - 1.5, -Z, X + 1.5, Z, Y, [...tracks.flatMap(t => [['w', t - .9, t + .9], ['e', t - .9, t + .9]]), ['n', -2.6, -1.4], ['s', 1.4, 2.6]], (...a) => b.rail(...a, YELLOW))
    for (const t of tracks) for (const s of [-1, 1]) { b.box(s * (X + 1.5), TOP - .2, t - .9, s * (X + 2.7), TOP, t + .9, 'grate', '#c9ced0'); b.box(s * (X + 1.5), TOP, t - .9, s * (X + 1.95), TOP + .4, t + .9, 'grate', '#c9ced0') }
    b.ladder(-2, -Z - .5, 's', 0, Y); b.ladder(2, Z + .5, 'n', 0, Y)
    b.nest(-X - .8, Y, 3); b.nest(X + .8, Y, -3); b.spot(0, Y, 0)
    b.sign({ x: 0, y: Y + 3.2, z: -Z + 1.35, face: 'n', w: 3.4, h: .6, text: 'SIGNAL BOX', bg: '#23323c' }); b.sign({ x: 0, y: Y + 3.2, z: Z - 1.35, face: 's', w: 3.4, h: .6, text: 'SIGNAL BOX', bg: '#23323c' })
  }
}
// The train broke in two here. Open, with the river below to be seen.
export const gap = {
  name: 'Gap', m: 7.4, hole: [-3, -2.6, 3, 2.6],
  build(b) {
    b.fence(-3, -2.6, 3, 2.6, 0, [['w', -.7, .7], ['e', -.7, .7]], (...a) => b.rail(...a, YELLOW))
    b.box(-3.6, -.14, -.6, 3.6, .02, .6, 'planks', '#b99a6c')
    b.take(-3.6, -3, 3.6, 3, 0, 3, 'way')
    for (const s of [-1, 1]) { b.box(s * 4.2, 0, s * 3.4 - .35, s * 6.8, 1.1, s * 3.4 + .35, 'concrete', '#b5b8b6'); b.box(s * 4.6, 0, s * -4.6 - .6, s * 5.8, 1.2, s * -4.6 + .6, 'crate', '#a98556'); b.take(s * 4.2, s * 3.4 - .4, s * 6.8, s * 3.4 + .4, 0, 2); b.take(s * 4.6, s * -4.6 - .6, s * 5.8, s * -4.6 + .6, 0, 2) }
    b.spot(-5, 0, 0); b.spot(5, 0, 0)
  }
}

