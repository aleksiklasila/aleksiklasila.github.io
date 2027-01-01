// The highest floor of a tower, and the roof on top of it. All around it goes down.
// What is up here changes with the kind:
//
//   office  desks between low walls, rooms to meet in
//   suite   where somebody very rich lives, with a pool outside
//   bare    not finished yet: concrete, pillars, and not much of an edge
//   bar     tables, a long counter, plants
//
// And with each seed: what is missing from the floor, a side, a corner, or a shaft
// in the middle of it. Where the lifts are and whether one gets past between them,
// how far the roof goes, what stairs lead up to it, and how the rooms are cut.
import { Build, DARK, GRAY, YELLOW, ORANGE } from './build.js'
import { ends, halves } from './lots.js'
import { cover, pick, between, weigh, PROPS } from './props.js'
import { divide } from './shelter.js'

const UP = 3.75, H = 3.4, HUT = UP + 2.5, RUN = 15 * .36
export const TOWERS = {
  office: { name: 'Office', middle: 'Lifts', floor: ['cloth', '#8f9aa0'], wall: ['panel', '#d6d8d4'], core: ['concrete', '#b4b8b6'], face: ['steel', '#8c989c'], out: ['concrete', '#b9b9b2'], roof: ['concrete', '#a6a8a4'], rail: '#8f9aa0', posts: ['concrete', '#c4c6c2'],
    l: [['cubicle', 6], ['copier', 2], ['shelf', 2], ['palm', 2], ['meeting', 2], ['sofa', 1]], t: [['planter', 4], ['bistro', 3], ['bank', 2]] },
  suite: { name: 'Penthouse', middle: 'Lifts', floor: ['planks', '#b08d66'], wall: ['plaster', '#e2dccf'], core: ['plaster', '#c9bfae'], face: ['steel', '#6f7677'], out: ['planks', '#a3896a'], roof: ['concrete', '#b5b2a8'], rail: '#c9ced0', posts: ['plaster', '#d8d2c4'],
    l: [['sofa', 4], ['dining', 3], ['bed', 2], ['books', 2], ['palm', 3], ['island', 2], ['grand', 1]], t: [['planter', 4], ['lounger', 4], ['bistro', 2], ['parasol', 2]] },
  bare: { name: 'Unfinished', middle: 'Shaft', floor: ['concrete', '#a8a8a2'], wall: ['concrete', '#bcbcb4'], core: ['concrete', '#9c9c96'], face: null, out: ['concrete', '#a8a8a2'], roof: ['concrete', '#b0b0a9'], rail: ORANGE, posts: ['concrete', '#a2a29c'],
    l: [['pallets', 4], ['cement', 4], ['pipes', 2], ['block', 3], ['reel', 2], ['crates', 2], ['mixer', 2], ['boards', 3]], t: [['pipes', 3], ['cement', 3], ['boards', 3], ['reel', 2], ['block', 2], ['skip', 1]] },
  bar: { name: 'Sky bar', middle: 'Counter', floor: ['planks', '#7f6650'], wall: ['plaster', '#56636a'], core: ['brick', '#8a6a5c'], face: ['planks', '#7a5f4a'], out: ['planks', '#8d7355'], roof: ['concrete', '#a3a09a'], rail: '#b59a62', posts: ['steel', '#4a4038'],
    l: [['bistro', 6], ['booth', 4], ['palm', 3], ['dining', 2], ['grand', 1], ['bank', 2]], t: [['bistro', 5], ['parasol', 3], ['planter', 4], ['bank', 2]] }
}
const s_ = (b, x, y, z, t, f) => b.moved(x, z, () => t ? b.across(f) : f()), rough = q => ({ rock: 1 + (q() * 1e6 | 0) })
Object.assign(PROPS, {
  // Four desks back to back, and low walls between them.
  cubicle: [3.5, 2.9, 1.4, (b, q, x, y, z, t) => s_(b, x, y, z, t, () => {
    const c = b.cubes ??= pick(q, ['#6f8794', '#8a7f68', '#5f7a6c', '#94705f'])
    b.box(-1.7, y, -.05, 1.7, y + 1.4, .05, 'cloth', c); b.box(-.05, y, -1.4, .05, y + 1.4, 1.4, 'cloth', c); b.look(-1.74, y + 1.38, -.07, 1.74, y + 1.43, .07, 'steel', GRAY); b.look(-.07, y + 1.38, -1.42, .07, y + 1.43, 1.42, 'steel', GRAY)
    for (const u of [-1, 1]) for (const v of [-1, 1]) { b.box(u * .1, y + .68, v * .08, u * 1.65, y + .74, v * .8, 'panel', '#d9d6cc'); b.box(u * .2, y, v * .1, u * 1.55, y + .68, v * .5, null); b.look(u * 1.5, y, v * .12, u * 1.62, y + .68, v * .76, 'steel', GRAY); b.look(u * .5, y + .84, v * .22, u * 1.15, y + 1.22, v * .27, 'screen', q() < .7 ? '#7fb0c8' : '#2a3236'); b.look(u * .7, y + .74, v * .2, u * .95, y + .84, v * .3, 'dark', DARK); b.look(u * .55, y + .74, v * .46, u * 1.1, y + .76, v * .62, 'dark', '#3a4246')
      const k = v * between(q, .95, 1.15); b.look(u * .6, y + .42, k - .2, u * 1.02, y + .5, k + .2, 'cloth', '#33393c'); b.tube(u * .8, y, k, u * .8, y + .42, k, .04, 'steel', GRAY, { sides: 6 }); b.look(u * .62, y + .5, k + v * .18 - .03, u * 1, y + .95, k + v * .18 + .03, 'cloth', '#33393c') }
  })],
  copier: [1.3, .8, 1.2, (b, q, x, y, z, t) => s_(b, x, y, z, t, () => { b.box(-.6, y, -.36, .6, y + 1.05, .36, 'panel', '#c9ccc8'); b.look(-.5, y + 1.05, -.34, .5, y + 1.14, .3, 'panel', '#8f989a'); for (const h of [.2, .45]) b.look(-.5, y + h, .36, .5, y + h + .18, .38, 'panel', '#a5abac'); b.look(.2, y + 1.05, .3, .55, y + 1.12, .42, 'glow', '#9fd0b0') })],
  meeting: [3.6, 2.6, .8, (b, q, x, y, z, t) => s_(b, x, y, z, t, () => { b.box(-1.5, y + .68, -.6, 1.5, y + .76, .6, 'planks', '#8a6a4c'); b.box(-1.1, y, -.25, 1.1, y + .68, .25, 'dark', '#2f3538'); for (const u of [-1, 0, 1]) for (const v of [-1, 1]) { b.look(u - .22, y + .42, v * .95 - .22, u + .22, y + .5, v * .95 + .22, 'cloth', '#40494d'); b.look(u - .22, y + .5, v * 1.15 - .03, u + .22, y + 1, v * 1.15 + .03, 'cloth', '#40494d'); b.tube(u, y, v * .95, u, y + .42, v * .95, .04, 'steel', GRAY, { sides: 6 }) } })],
  // A plant in a pot, as high as somebody.
  palm: [.9, .9, 1.9, (b, q, x, y, z) => { b.tube(x, y, z, x, y + .55, z, .26, 'paint', pick(q, ['#d8d4c8', '#4a5458', '#a8674c']), { solid: true, sides: 12, r2: .34 }); b.tube(x, y + .5, z, x, y + 1.2, z, .05, 'planks', '#6b5845', { sides: 6 }); b.look(x - .6, y + .95, z - .6, x + .6, y + 2, z + .6, 'leaf', pick(q, ['#6a8a54', '#7c9a5c', '#5d7f5a']), rough(q)) }],
  // A long box with a hedge in it.
  planter: [2.8, .9, 1.25, (b, q, x, y, z, t) => s_(b, x, y, z, t, () => { b.box(-1.35, y, -.38, 1.35, y + .55, .38, ...b.pots ??= pick(q, [['planks', '#8a6a4c'], ['concrete', '#a9aaa4'], ['steel', '#6b5a4c']])); b.box(-1.25, y + .55, -.3, 1.25, y + 1.18, .3, null); for (const u of [-.85, 0, .85]) b.look(u - .62, y + .4, -.48, u + .62, y + 1.35, .48, 'leaf', pick(q, ['#6a8a54', '#7c9a5c', '#8f9a58']), rough(q)) })],
  // A small round table and two to sit at it.
  bistro: [2, 1.3, .8, (b, q, x, y, z, t) => s_(b, x, y, z, t, () => { b.tube(0, y + .7, 0, 0, y + .75, 0, .48, 'planks', '#a5805a', { sides: 14 }); b.tube(0, y, 0, 0, y + .7, 0, .05, 'steel', DARK, { sides: 6 }); b.tube(0, y, 0, 0, y + .04, 0, .28, 'steel', DARK, { sides: 12 }); b.box(-.3, y, -.3, .3, y + .74, .3, null); for (const u of [-.75, .75]) { b.look(u - .2, y + .42, -.2, u + .2, y + .47, .2, 'planks', '#8a6a4c'); const k = u * 1.25; b.look(k - .02, y + .47, -.2, k + .02, y + .95, .2, 'planks', '#8a6a4c'); for (const v of [-.16, .16]) b.look(u - .17, y, v - .02, u + .17, y + .42, v + .02, 'steel', DARK) } if (q() < .6) b.tube(.1, y + .75, .1, .1, y + .97, .1, .05, 'paint', '#5a7f5a', { sides: 7, r2: .03 }) })],
  parasol: [2.2, 2.2, 2.6, (b, q, x, y, z) => { const c = b.shade ??= pick(q, ['#c2694e', '#d9cfb8', '#4f7f86', '#c29a4a']); b.tube(x, y, z, x, y + .12, z, .35, 'concrete', '#b4b4ac', { sides: 12 }); b.box(x - .3, y, z - .3, x + .3, y + .74, z + .3, null); b.tube(x, y, z, x, y + 2.5, z, .04, 'steel', GRAY, { sides: 6 }); b.tube(x, y + .7, z, x, y + .75, z, .55, 'planks', '#a5805a', { sides: 14 }); b.tube(x, y + 2.15, z, x, y + 2.6, z, 1.3, 'cloth', c, { sides: 8, r2: .05, cap: false }) }],
  lounger: [2.1, .9, .7, (b, q, x, y, z, t) => s_(b, x, y, z, t, () => { const c = pick(q, ['#e0dccf', '#8fa6b4']); b.box(-.95, y, -.34, .95, y + .34, .34, null); b.look(-.95, y + .26, -.34, .4, y + .38, .34, 'cloth', c); b.beam(.38, y + .33, 0, .95, y + .72, 0, .66, c, .1, 'cloth'); for (const u of [-.8, .7]) for (const v of [-.28, .28]) b.look(u - .03, y, v - .03, u + .03, y + .28, v + .03, 'planks', '#8a6a4c') })],
  bank: [2.5, .9, 1, (b, q, x, y, z, t) => s_(b, x, y, z, t, () => { b.box(-1.2, y, -.4, 1.2, y + .42, .4, 'planks', '#8a6a4c'); b.box(-1.2, y + .42, -.42, 1.2, y + 1, -.24, 'cloth', '#6b4f46'); b.look(-1.16, y + .42, -.24, 1.16, y + .52, .38, 'cloth', '#7f5d50') })],
  // Two benches with high backs, a table between them.
  booth: [2.6, 1.9, 1.35, (b, q, x, y, z, t) => s_(b, x, y, z, t, () => { const c = b.seats ??= pick(q, ['#8a3f38', '#3f6a6a', '#8a7040', '#5b4f6f']); for (const s of [-1, 1]) { b.box(s * 1.25, y, -.9, s * 1.08, y + 1.3, .9, 'cloth', c); b.box(s * 1.08, y, -.9, s * .6, y + .45, .9, 'cloth', c); b.look(s * 1.3, y + 1.3, -.94, s * 1.04, y + 1.36, .94, 'planks', '#5a4636') } b.box(-.36, y + .68, -.8, .36, y + .74, .8, 'planks', '#8a6a4c'); b.box(-.08, y, -.5, .08, y + .68, .5, 'steel', DARK) })],
  // A kitchen block, all in stone.
  island: [2.9, 1.1, 1, (b, q, x, y, z, t) => s_(b, x, y, z, t, () => { b.box(-1.35, y, -.45, 1.35, y + .9, .45, 'panel', '#3f484b'); b.look(-1.42, y + .9, -.52, 1.42, y + .97, .52, 'concrete', '#dcd9d0'); b.look(-.9, y + .97, -.25, -.2, y + .985, .25, 'dark', '#1d2224'); b.tube(.7, y + .97, .2, .7, y + 1.3, .2, .025, 'steel', '#c9ced0', { sides: 6 }) })],
  grand: [2.1, 1.7, 1.5, (b, q, x, y, z, t) => s_(b, x, y, z, t, () => { b.box(-.95, y + .6, -.7, .95, y + 1, .7, 'dark', '#1d1f22'); b.box(-.7, y, -.4, .7, y + .6, .4, null); for (const [u, v] of [[-.8, -.55], [-.8, .55], [.7, 0]]) b.look(u - .05, y, v - .05, u + .05, y + .6, v + .05, 'dark', '#1d1f22'); b.look(-1.08, y + .62, -.65, -.95, y + .7, .65, 'paint', '#ece9df'); b.beam(.1, y + 1.3, -.05, .1, y + 1.05, .65, 1.6, '#1d1f22', .04, 'dark') })],
  cement: [1.9, 1.3, 1, (b, q, x, y, z, t) => { const n = 3 + q() * 3 | 0; s_(b, x, y, z, t, () => { b.box(-.85, y, -.55, .85, y + .14 + n * .17, .55, null); b.look(-.9, y, -.6, .9, y + .13, .6, 'planks', '#b0906a') }); for (let k = 0; k < n; k++) for (const u of [-.56, 0, .56]) for (const v of [-.3, .3]) { const [X, Z] = t ? b.at(x + v, z + u) : b.at(x + u, z + v); b.looks.push({ sack: true, x: X, y: y + .13 + k * .17, z: Z, l: .29, w: .29, t: .18, a: 0, m: 'cloth', c: pick(q, ['#c9c1ae', '#b9b2a2', '#d2cbba']) }) } }],
  boards: [3.2, 1.3, 1.2, (b, q, x, y, z, t) => s_(b, x, y, z, t, () => { const h = between(q, .5, 1.15); b.box(-1.5, y, -.55, 1.5, y + h, .55, null); for (let k = 0; k * .12 < h; k++) b.look(-1.5 + q() * .12, y + k * .12, -.55 + q() * .06, 1.45 + q() * .1, y + k * .12 + .1, .5 + q() * .06, 'planks', pick(q, ['#c9a873', '#b9965f', '#d0b283'])) })],
  mixer: [1.7, 1.2, 1.5, (b, q, x, y, z, t) => s_(b, x, y, z, t, () => { b.box(-.6, y, -.4, .6, y + 1.2, .4, null); b.tube(-.35, y + .75, 0, .4, y + 1.15, 0, .48, 'paint', ORANGE, { sides: 12, r2: .28 }); for (const v of [-.45, .45]) { b.beam(-.6, y, v, .1, y + 1, v, .06, DARK); b.beam(.6, y, v, -.1, y + 1, v, .06, DARK) } for (const v of [-.5, .5]) b.tube(-.6, y + .2, v - .05, -.6, y + .2, v + .05, .2, 'dark', '#26292a', { sides: 12 }); b.look(.3, y + .3, -.3, .75, y + .75, .3, 'panel', YELLOW) })],
  // ---- on the roof
  cooler: [2.9, 2, 1.5, (b, q, x, y, z, t) => s_(b, x, y, z, t, () => { b.box(-1.4, y, -.9, 1.4, y + 1.35, .9, 'panel', '#b9bfbf'); b.look(-1.45, y, -.95, 1.45, y + .15, .95, 'steel', DARK); for (const u of [-.7, .7]) { b.tube(u, y + 1.35, 0, u, y + 1.5, 0, .55, 'steel', GRAY, { sides: 16 }); b.tube(u, y + 1.5, 0, u, y + 1.505, 0, .48, 'dark', '#24292b', { sides: 16 }); for (const v of [-.91, .91]) b.look(u - .5, y + .3, v - .02, u + .5, y + 1.1, v + .02, 'vent', GRAY) } })],
  solar: [2.6, 1.6, 1.1, (b, q, x, y, z, t) => s_(b, x, y, z, t, () => { b.box(-1.2, y, -.5, 1.2, y + .9, .6, null); b.beam(-1.2, y + .6, 0, 1.2, y + .6, 0, .05, GRAY); b.hull([[-1.25, y + .2, -.7], [1.25, y + .2, -.7], [1.25, y + 1.05, .65], [-1.25, y + 1.05, .65]], [[-1.25, y + .25, -.73], [1.25, y + .25, -.73], [1.25, y + 1.1, .62], [-1.25, y + 1.1, .62]], 'dark', '#2b3f5a'); for (const u of [-.42, .42]) b.beam(u, y + .26, -.74, u, y + 1.11, .61, .03, '#c9ced0'); for (const u of [-1.1, 1.1]) b.look(u - .04, y, .5, u + .04, y + .95, .58, 'steel', GRAY) })]
})

export function tower(r, q, plan) {
  const b = new Build(r, q), K = TOWERS[plan], bare = plan === 'bare', L = Math.round(between(r, 28, 32)), W = Math.round(between(r, 13, 16)), starts = [[], [], []], F = { LONG: L, SIDE: W, k: 1, turn: true, starts, half: halves(b, 1, true), holes: [] }
  b.bar = K.rail; b.trim = K.face || ['planks', '#b9965f']; b.steps = bare ? ['planks', '#b9965f'] : ['concrete', '#c4c4bc']; b.wash = 'concrete'; b.paints = ['#6f8794', '#a5674c', '#8a8f6c']
  // ---- what there is of it, by whole meters, and the same when turned around
  const side = pick(r, [1, -1]), X = Math.round(between(r, 10, 13)), Z = W - pick(r, [0, 0, 3, 4]), form = pick(r, ['full', 'full', 'zig', 'waist', 'shaft', 'court'])
  // The lifts: one block, two with a way between them, or two apart.
  const how = form === 'shaft' || form === 'court' ? 'apart' : pick(r, ['block', 'split', 'split', 'apart']), cx = Math.round(between(r, 3, 5)), cz = Math.round(between(r, 2, 3)), far = Math.round(between(r, 4, X - 5))
  const cores = how === 'block' ? [[-cx, -cz, cx, cz]] : how === 'split' ? [[-cx, 1, cx, 1 + cz], [-cx, -1 - cz, cx, -1]] : [[far, -2, far + 3, 2], [-far - 3, -2, -far, 2]]
  const gone = [], two = (x1, z1, x2, z2) => gone.push([x1, z1, x2, z2], [-x2, -z2, -x1, -z1]), c = Math.round(between(r, 7, W - 3))
  if (form === 'zig') two(2, side > 0 ? c : -W, X - 1, side > 0 ? W : -c)
  if (form === 'waist') { const m = Math.round(between(r, 3, 5)); two(-m, Math.max(c, 7), m, r() < .5 ? W : Math.max(Math.max(c, 7) + 1, W - 2)) }
  if (form === 'shaft') two(-3, -3, 3, 3)
  if (form === 'court') two(-4, 3, 4, Math.min(W - 3, 9))
  if (r() < .5) { const t = pick(r, [1, -1]), e = W - Math.round(between(r, 2, 5)); two(X + Math.round(between(r, 2, 4)), t > 0 ? e : -W, L - 9, t > 0 ? W : -e) }
  const inn = (l, x, z) => l.some(([a, n, e, s]) => x > a && x < e && z > n && z < s)
  // 0 nothing, 1 under the sky, 2 under the roof, 3 the lifts.
  const what = (x, z) => Math.abs(x) > L || Math.abs(z) > W || inn(gone, x, z) ? 0 : inn(cores, x, z) ? 3 : Math.abs(x) < X && Math.abs(z) < Z ? 2 : 1
  // As few pieces as there can be of all that is one of these.
  const pieces = f => { const done = new Set(), out = [], ok = (i, j) => i < L && j < W && !done.has(i * 99 + j) && f(what(i + .5, j + .5)); for (let j = -W; j < W; j++) for (let i = -L; i < L; i++) { if (!ok(i, j)) continue; let w = 1, d = 1; while (ok(i + w, j)) w++; grow: while (j + d < W) { for (let n = 0; n < w; n++) if (!ok(i + n, j + d)) break grow; d++ } for (let n = 0; n < w; n++) for (let m = 0; m < d; m++) done.add((i + n) * 99 + j + m); out.push([i, j, i + w, j + d]) } return out }
  for (const p of pieces(t => t === 1)) b.slab(...p, 0, .5, ...K.out); for (const p of pieces(t => t > 1)) b.slab(...p, 0, .5, ...K.floor)
  // The house below, floor by floor.
  for (const [a, n, e, s] of pieces(t => t > 0)) { b.look(a + .15, -46, n + .15, e - .15, -.5, s - .15, bare ? 'concrete' : 'dark', bare ? '#8f8f88' : '#39464c'); for (let y = -4; y > -45; y -= 3.6) b.look(a, y - .5, n, e, y, s, ...K.out) }

  // ---- stairs: in at the lifts, and up from the terrace
  const holes = [], v1 = how === 'split' ? cz + 2.35 : how === 'block' ? cz + 1.35 : 3.45, fits = !inn(gone, X - 4.4, v1) && !inn(gone, X - 7.4, v1 + .8) && !inn(gone, X - 7.4, v1 - .8) && v1 + 1.2 < Z, inside = fits && r() < .85, outer = !inside || r() < .6, l2 = Array.from({ length: 2 * Z - 5 }, (_, i) => i - Z + 3).filter(v => [0, 2, 4, 6.5].every(u => [-1.2, 0, 1.2].every(w => what(X + u + .5, v + w) === 1)) && [-1.2, 1.2].every(w => what(X - 1, v + w) === 2)), v2 = l2.length ? pick(r, l2) : 0
  F.half(() => {
    const e = X - 1.4
    if (inside) {
      b.stairs(e, v1, 'w', 0, UP, 1.8); const h = [e - RUN, v1 - 1, e - 1.1, v1 + 1], [x1, z1, x2, z2] = b.area(...h); holes.push([x1, z1, x2, z2])
      for (const v of [-1, 1]) b.rail(h[0], v1 + v, h[2], v1 + v, UP); b.rail(h[2], h[1], h[2], h[3], UP)
      b.take(e - RUN - .2, v1 - 1.1, e, v1 + 1.1, 0, H, 'house'); b.take(e, v1 - 1.1, e + 1.4, v1 + 1.1, 0, H, 'way'); b.take(h[0] - 1.6, h[1], h[2] + .2, h[3], UP, UP + 2, 'way'); b.spot(e - RUN - 1, UP, v1)
      if (!bare) b.wall('x', v1 - .98, e - RUN, e - 1.8, 0, 1.2, ...K.wall, [], .1)
    }
    if (outer) { b.stairs(X + RUN, v2, 'w', 0, UP, 1.9); b.take(X, v2 - 1.2, X + RUN + 1.6, v2 + 1.2, 0, UP + 2, 'way'); b.take(X - 1.6, v2 - 1.1, X, v2 + 1.1, UP, UP + 2, 'way'); b.spot(X - 1, UP, v2) }
  })
  const up = (along, at, u) => outer && along === 'z' && Math.abs(Math.abs(at) - X) < .1 && Math.abs(u - Math.sign(at) * v2) < 1.25
  for (const p of pieces(t => t > 1)) { b.slab(...p, UP, UP - H - (bare ? 0 : .1), ...K.roof, holes); if (!bare) b.slab(...p, H + .1, .1, ...plan === 'bar' ? ['planks', '#8a6f58'] : ['panel', '#e2e0d8'], holes) }

  // ---- walls and edges: wherever one kind of ground meets another
  const lines = f => { for (const along of ['x', 'z']) { const A = along === 'x' ? L : W, B = along === 'x' ? W : L; for (let at = -B; at <= B; at++) { let from = -A, was = null; for (let u = -A; u <= A; u++) { const p = u === A ? 0 : along === 'x' ? what(u + .5, at - .5) : what(at - .5, u + .5), s = u === A ? 0 : along === 'x' ? what(u + .5, at + .5) : what(at + .5, u + .5), k = u === A ? null : p + '' + s; if (k !== was) { if (was && was[0] !== was[1]) f(along, at, from, u, +was[0], +was[1]); from = u; was = k } } } } }
  const edge = (along, at, a, e, y, make) => along === 'x' ? make(a, at, e, at, y) : make(at, a, at, e, y), rail = (...a) => b.rail(...a), solid = b.parapet(1, '#b9bab4'), soft = plan === 'office' || plan === 'suite' ? rail : r() < .5 ? rail : solid, top = r() < .5 ? solid : rail
  lines((along, at, a, e, p, s) => {
    if (p === 3 || s === 3) { if (p && s) return; const y = [0, H]; return b.rail && void y }
    const lo = Math.min(p, s), hi = Math.max(p, s), d = p > s ? -1 : 1, on = at + d * .15
    // The edge of the roof.
    if (hi === 2) { let f = a; const seg = (u, v) => { if (v - u > .3) edge(along, at + d * .12, u, v, UP, top) }; for (let u = a; u <= e; u += .25) if (up(along, at, u)) { seg(f, u); while (u <= e && up(along, at, u)) u += .25; f = u } seg(f, e) }
    if (!lo && hi === 1) { // Where nobody is done yet, a piece of the railing is missing now and then.
      if (bare && Math.abs(at) < L - 8) for (let u = a; u < e; u += 4) { const v = Math.min(e, u + 4); if (r() < .85 || along === 'z') edge(along, on, u, v, 0, rail) }
      else edge(along, on, a, e, 0, soft); return }
    if (bare) { if (!lo) edge(along, on, a, e, 0, rail); return }
    // Glass: panes from knee to ceiling, between posts. To the terrace there are doors.
    const open = []; let door = a + between(r, .8, 3.4), had = 0
    for (let u = a + .35; u < e - .9;) {
      const X1 = along === 'x' ? u : at, Z1 = along === 'x' ? at : u, clear = w => along === 'x' ? b.free(u - .2, at - 1.4, u + w + .2, at + 1.4, .1, 2) : b.free(at - 1.4, u - .2, at + 1.4, u + w + .2, .1, 2), shut = up(along, at, u) || up(along, at, u + 1) || up(along, at, u + 2)
      if (lo && !shut && u >= door && u + 2 < e - .3 && clear(1.9)) { open.push([u, u + 1.9, 0, 2.5]); const k = [Math.min(u, u + 1.9), at - 1.3, u + 1.9, at + 1.3]; along === 'x' ? b.take(k[0], k[1], k[2], k[3], 0, 2.4, 'way') : b.take(k[1], k[0], k[3], k[2], 0, 2.4, 'way'); along === 'x' ? b.spot(u + 1, 0, at) : b.spot(at, 0, u + 1); had++; door = u + between(r, 4.5, 9); u += 2.3; continue }
      const w = Math.min(2.2, e - .35 - u); if (w > .8 && !shut && (!lo || r() < .93)) open.push([u, u + w, .55, H - .35]); u += Math.max(w, .8) + .3
    }
    b.wall(along, on, a, e, 0, H, ...K.face, open, .22)
  })

  // ---- the lifts
  const mark = 30 + (q() * 60 | 0)
  for (const [a, n, e, s] of cores) {
    b.box(a, 0, n, e, H, s, ...K.core); b.box(a, UP, n, e, HUT, s, ...K.core); b.look(a - .1, HUT, n - .1, e + .1, HUT + .15, s + .1, 'steel', DARK); b.take(a, n, e, s, 0, HUT + 1)
    const doors = e - a >= s - n
    for (const o of [-1, 1]) for (let u = (doors ? a : n) + 1.3; u < (doors ? e : s) - 1.1; u += 2.3) { const f = doors ? (o < 0 ? n : s) : o < 0 ? a : e, put = (p, y, t, w, d, ...m) => doors ? b.look(u - w, y, f + o * d - .02, u + w, t, f + o * d + .02, ...m) : b.look(f + o * d - .02, y, u - w, f + o * d + .02, t, u + w, ...m); if (bare) { put(0, 0, 2.3, .75, .02, 'dark', '#191c1e'); put(0, .95, 1.1, .85, .07, 'planks', '#c9a873'); continue } put(0, 0, 2.35, .85, .02, 'steel', '#4a5458'); put(0, .02, 2.25, .74, .04, 'steel', '#b9c2c4'); put(0, .02, 2.25, .012, .06, 'dark', '#1d2224'); put(0, 2.45, 2.62, .2, .03, 'glow', '#ffcf8a') }
    for (const [x, z, d] of [[a, n, -1], [e, s, 1]]) { const v = (n + s) / 2 + d * .2; b.look(x + d * .02 - .02, UP, v - .5, x + d * .02 + .02, UP + 2.05, v + .5, 'steel', '#5f6c70'); b.look(x + d * .05 - .02, UP + .95, v + .3, x + d * .05 + .02, UP + 1.02, v + .42, 'steel', '#c9ced0'); b.look(x + d * .03 - .02, UP + 2.15, v - .15, x + d * .03 + .02, UP + 2.27, v + .15, 'glow', '#ffd9a0') }
    for (const d of [-1, 1]) for (const x of [a + .9, e - .9]) b.look(x - .5, UP + 1.3, (d < 0 ? n : s) - .03, x + .5, UP + 2, (d < 0 ? n : s) + .03, 'vent', GRAY)
    for (const [x, f] of [[a - .02, 'w'], [e + .02, 'e']]) b.sign({ x, y: 1.9, z: (n + s) / 2, face: f, w: 1.3, h: 1, text: '' + mark, bg: pick(q, ['#39464c', '#7a4438', '#4a5f4f']) })
    b.sign({ x: (a + e) / 2, y: UP + 1.7, z: s + .02, face: 's', w: 1.7, h: .8, text: 'FLOOR ' + mark, bg: '#39464c' })
  }
  // Masts on them, with a light for planes.
  { const [a, n, e, s] = cores[0], x = (a + e) / 2, z = (n + s) / 2; if (!bare) { b.tube(x, HUT, z, x, HUT + 9, z, .09, 'steel', GRAY, { sides: 6, r2: .04 }); b.look(x - .1, HUT + 9, z - .1, x + .1, HUT + 9.25, z + .1, 'glow', '#ff6a4a'); for (const h of [3, 5, 6.4]) b.beam(x - .8, HUT + h, z, x + .8, HUT + h, z, .05, GRAY) } else crane(b, L, W, side) }

  // ---- rooms, and what is in them
  if (!bare || r() < .5) { const l = []; for (let i = 0, n = 1 + r() * 3 | 0; i < n; i++) { const t = r() < .5, at = t ? Math.round(between(r, 2, X - 3)) : Math.round(between(r, cz + 4, Z - 3)) * pick(r, [1, -1]); if (l.some(w => w[0] === (t ? 'z' : 'x') && Math.abs(w[1] - at) < 3)) continue; const s = pick(r, [1, -1]); l.push(t ? ['z', at, s > 0 ? cz + 1.2 : -Z, s > 0 ? Z : -cz - 1.2, 1] : ['x', at, r() < .5 ? 0 : 4, X, 1]) }
    const ok = l.filter(w => { for (let u = w[2] + .5; u < w[3]; u++) if (what(...w[0] === 'x' ? [u, w[1] - .5] : [w[1] - .5, u]) !== 2 || what(...w[0] === 'x' ? [u, w[1] + .5] : [w[1] + .5, u]) !== 2) return false; return w[3] - w[2] > 4 })
    F.half(() => { for (const w of ok) divide({ b }, r, { w: [w] }, 0, H, X, Z, K.wall) }) }
  if (plan === 'bar') F.half(() => { const s = pick(b.r, [1, -1]), v = s * (how === 'block' ? cz + 2.6 : how === 'split' ? cz + 3.8 : 4.4), l = between(b.r, 2, 3.4), x = between(b.r, l, Math.max(l, X - l - 3)); if (!b.free(x - l, v - .5, x + l, v + .5, 0, 2, 1.2) || [x - l, x, x + l].some(u => what(...b.at(u, v)) !== 2)) return; b.box(x - l, 0, v - .35, x + l, 1.08, v + .35, 'planks', '#5a4030'); b.look(x - l - .1, 1.08, v - .45, x + l + .1, 1.16, v + .45, 'concrete', '#3a3f40'); b.look(x - l, .2, v + s * .36 - .02, x + l, .3, v + s * .36 + .02, 'glow', '#ffc27a'); b.take(x - l, v - .5, x + l, v + .5, 0, 2); for (let u = x - l + .5; u < x + l; u += .9) { b.tube(u, 0, v + s * .85, u, .7, v + s * .85, .03, 'steel', GRAY, { sides: 6 }); b.tube(u, .7, v + s * .85, u, .78, v + s * .85, .19, 'cloth', '#8a3f38', { sides: 10 }) } b.spot(x, 0, v + 1.5); b.spot(x, 0, v - 1.5) })
  F.half(() => {
    for (let x = X - 1; x > 0; x -= 5) for (const z of [-Z + 1.2, Z - 1.2]) if (what(...b.at(x, z)) === 2 && b.free(x - .25, z - .25, x + .25, z + .25, 0, 2, .2)) { b.box(x - .22, 0, z - .22, x + .22, H, z + .22, ...K.posts); b.take(x - .25, z - .25, x + .25, z + .25, 0, H) }
    for (let x = X - 3; x > 0; x -= 5.5) for (const z of [-Z * .62, Z * .62, ...how === 'apart' ? [0] : []]) if (what(...b.at(x, z)) === 2) { const [X1, Z1] = b.at(x, z); if (!holes.some(h => X1 > h[0] - .5 && X1 < h[2] + .5 && Z1 > h[1] - .5 && Z1 < h[3] + .5)) b.lamp(x, H, z, bare ? .8 : 1.35) }
  })
  for (const [x1, z1, x2, z2] of pieces(t => t !== 1 && t !== 2)) b.take(x1, z1, x2, z2, -1, UP + 3, 'thing')
  ends(b, F.half, { ...F, high: (x, z, along) => { const [w, d] = along === 'x' ? [3, .45] : [.45, 3]; if (what(...b.at(x - w, z - d)) !== 1 || what(...b.at(x + w, z + d)) !== 1) return; b.box(x - w, 0, z - d, x + w, 2.7, z + d, ...bare ? ['planks', '#b9965f'] : K.core); b.look(x - w - .06, 2.7, z - d - .06, x + w + .06, 2.84, z + d + .06, 'steel', DARK); if (!bare) for (const o of [-1, 1]) along === 'x' ? b.look(x - w + .2, .2, z + o * d - .06, x + w - .2, 2.3, z + o * d + .06, 'leaf', '#6c8450') : b.look(x + o * w - .06, .2, z - d + .2, x + o * w + .06, 2.3, z + d - .2, 'leaf', '#6c8450') } })
  F.half(() => {
    cover(b, .5, -Z + .3, X - .4, Z - .3, { l: K.l, per: 12, gap: 1.35, most: 15 })
    const pool = plan === 'suite' && b.r() < .6; if (pool) for (let i = 0; i < 20; i++) { const x = between(b.r, X + 4, L - 12), z = between(b.r, -W + 3.4, W - 3.4), w = 2.4, d = between(b.r, 1.3, 1.9); if (!b.free(x - w, z - d, x + w, z + d, 0, 3, 1.3) || [-1, 1].some(u => [-1, 1].some(v => what(...b.at(x + u * w, z + v * d)) !== 1))) continue; for (const [p, n, e, s] of [[-w, -d, w, -d + .3], [-w, d - .3, w, d], [-w, -d, -w + .3, d], [w - .3, -d, w, d]]) b.box(x + p, 0, z + n, x + e, .5, z + s, 'concrete', '#dcd9d0'); b.look(x - w + .3, 0, z - d + .3, x + w - .3, .36, z + d - .3, 'screen', '#6fb8cf'); b.take(x - w, z - d, x + w, z + d, 0, 2); b.spot(x, 0, z + d + 1); break }
    cover(b, X + .4, -W + .4, L - 9.4, W - .4, { l: K.t, per: 20, gap: 1.5, most: 8 })
    cover(b, L - 7, -W + .4, L - 4.6, W - .4, { l: K.t, per: 30, gap: 1.5, most: 3, sure: true })
    cover(b, .5, -Z + .5, X - .6, Z - .5, { y: UP, l: bare ? [['boards', 3], ['cement', 3], ['pipes', 2], ['pallets', 2]] : [['cooler', 4], ['solar', 3], ['crates', 1], ['planter', plan === 'bar' ? 3 : 0]], per: 22, gap: 1.4, most: 6 })
    for (const [x, z] of [[2, Z - 1.5], [X - 2, -Z + 1.5], [X - 2, Z - 2], [5, -Z + 2]]) if (what(...b.at(x, z)) === 2) { b.spot(x, UP, z); b.nest(x, UP, z); b.spot(x, 0, z) }
    for (let x = X + 2; x < L - 9; x += 4) for (const z of [-W + 2, 0, W - 2]) if (what(...b.at(x, z)) === 1) b.spot(x, 0, z)
    b.sign({ x: L - .1, y: 2.4, z: 0, face: 'w', w: 3.4, h: .75, text: b.fx > 0 ? 'RED' : 'BLUE', bg: b.fx > 0 ? '#98352a' : '#1f5c95' }); for (const z of [-1.5, 1.5]) b.look(L - .2, 0, z - .05, L - .1, 2.8, z + .05, 'steel', DARK)
  })
  return { b, sea: -30, dry: true, drowned: -20, form, plan: { turn: true, middle: { name: K.middle, m: 4 } }, starts, indoors: .8, bare: .37, levels: [0, UP], long: L, wide: W + .5, middle: { name: K.middle, x: 6, z: 5 } }
}

// What builds the tower stands beside it, and goes on upwards.
function crane(b, L, W, side) {
  const x = side * 6, z = -side * (W + 3.2), c = YELLOW, t = 24, w = .8
  for (const u of [-w, w]) for (const v of [-w, w]) b.beam(x + u, -46, z + v, x + u, t, z + v, .14, c)
  for (let y = -12; y < t; y += 1.6) { b.beam(x - w, y, z - w, x + w, y + 1.6, z - w, .07, c); b.beam(x - w, y, z + w, x + w, y + 1.6, z + w, .07, c); b.beam(x - w, y, z - w, x - w, y + 1.6, z + w, .07, c); b.beam(x + w, y, z + w, x + w, y + 1.6, z - w, .07, c) }
  const a = side, far = 30; for (const v of [-.5, .5]) b.beam(x - a * 10, t, z + v, x + a * far, t, z + v, .12, c); b.beam(x - a * 2, t + 1.5, z, x + a * far, t + 1.1, z, .1, c)
  for (let i = -6; i < 19; i++) { b.beam(x + a * i * 1.6, t, z - .5, x + a * (i + .5) * 1.6, t + 1.3, z, .05, c); b.beam(x + a * (i + .5) * 1.6, t + 1.3, z, x + a * (i + 1) * 1.6, t, z + .5, .05, c) }
  b.look(x - a * 9.5, t - 1.6, z - .6, x - a * 7, t, z + .6, 'concrete', '#a8a8a2'); b.look(x + .9, t - 1.7, z - .7, x + 2.2, t - .1, z + .7, 'panel', c); b.look(x - .1, t + 5, z - .1, x + .1, t + 5.2, z + .1, 'glow', '#ff6a4a'); b.beam(x, t, z, x, t + 5, z, .16, c); b.beam(x, t + 5, z, x + a * 20, t + 1.2, z, .05, DARK); b.beam(x, t + 5, z, x - a * 9, t, z, .05, DARK)
  const h = x + a * 15; b.beam(h, t, z, h, 11, z, .04, DARK); b.look(h - 1.6, 9.8, z - .5, h + 1.6, 10.6, z + .5, 'planks', '#b9965f'); for (const u of [-1.4, 1.4]) b.beam(h, 11.6, z, h + u, 10.6, z, .03, DARK)
}
