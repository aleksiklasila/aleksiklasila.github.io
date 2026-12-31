// Things that stand around, with how much ground they take. A thing is drawn
// around 0, 0 with its long side along u; t turns it by a quarter.
import { BLUE, RUST, SAND, TEAL, WHITE, GRAY, DARK, YELLOW, GREEN, ORANGE, RED } from './build.js'

export const pick = (r, l) => l[r() * l.length | 0]
export const between = (r, a, b) => a + r() * (b - a)
export function weigh(r, l) {
  let v = r() * l.reduce((s, [, w]) => s + w, 0)
  for (const [k, w] of l) if ((v -= w) <= 0) return k
  return l[0][0]
}

const here = (b, x, y, z, t) => ({
  box: (u1, h1, v1, u2, h2, v2, ...r) => t ? b.box(x + v1, y + h1, z + u1, x + v2, y + h2, z + u2, ...r) : b.box(x + u1, y + h1, z + v1, x + u2, y + h2, z + v2, ...r),
  look: (u1, h1, v1, u2, h2, v2, ...r) => t ? b.look(x + v1, y + h1, z + u1, x + v2, y + h2, z + u2, ...r) : b.look(x + u1, y + h1, z + v1, x + u2, y + h2, z + v2, ...r),
  tube: (u1, h1, v1, u2, h2, v2, ...r) => t ? b.tube(x + v1, y + h1, z + u1, x + v2, y + h2, z + u2, ...r) : b.tube(x + u1, y + h1, z + v1, x + u2, y + h2, z + v2, ...r),
  beam: (u1, h1, v1, u2, h2, v2, ...r) => t ? b.beam(x + v1, y + h1, z + u1, x + v2, y + h2, z + u2, ...r) : b.beam(x + u1, y + h1, z + v1, x + u2, y + h2, z + v2, ...r)
})
const along = t => t ? 'z' : 'x'

// name: [length, depth, height, draw(b, q, x, y, z, t)]
export const PROPS = {
  // ---- for outside
  container: [6.1, 2.44, 2.6, (b, q, x, y, z, t) => b.container(x, y, z, along(t), pick(q, b.paints))],
  two: [6.1, 2.44, 5.2, (b, q, x, y, z, t) => { b.container(x, y, z, along(t), pick(q, b.paints)); b.container(x, y + 2.6, z, along(t), pick(q, b.paints)) }],
  tunnel: [6.1, 2.44, 2.6, (b, q, x, y, z, t) => b.container(x, y, z, along(t), pick(q, b.paints), true)],
  crates: [2.7, 1.3, 2.3, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t); s.box(-1.3, 0, -.6, -.1, 1.2, .6, 'crate', '#b08a5c'); s.box(.05, 0, -.5, 1.1, 1.05, .55, 'crate', pick(q, ['#7d8f98', '#b08a5c', '#8c9468'])); if (q() < .6) s.box(-1.1, 1.2, -.45, -.2, 2.1, .45, 'crate', '#a88255') }],
  crate: [1.25, 1.25, 1.2, (b, q, x, y, z) => b.crate(x, y, z, 1.2, pick(q, ['#b08a5c', '#7d8f98', '#8c9468']))],
  barrels: [1.5, 1.5, 1, (b, q, x, y, z) => { const c = pick(q, [BLUE, RED, YELLOW, GREEN, ORANGE]); b.barrel(x - .37, y, z - .3, c); b.barrel(x + .37, y, z - .34, q() < .3 ? RED : c); if (q() < .7) b.barrel(x + .02, y, z + .38, c) }],
  pipes: [5, 2, 1.3, (b, q, x, y, z, t) => b.pipes(x, z, along(t), 5, y, pick(q, [RUST, '#7d868a', TEAL, '#a58a4a']))],
  machine: [4.2, 2, 2, (b, q, x, y, z, t) => { const c = pick(q, [GREEN, '#a56a35', TEAL, '#8a8f6c', '#5f7f8c']), w = t ? 1 : 2.1, d = t ? 2.1 : 1; b.machine(x - w, z - d, x + w, z + d, y, 1.9, c); const s = here(b, x, y, z, t); s.tube(-1.5, 1.9, .3, -1.5, 2.8, .3, .1, 'steel', DARK, { sides: 7 }); s.box(1.1, 1.9, -.6, 1.8, 2.15, .6, 'steel', GRAY) }],
  barrier: [2.6, .6, 1.1, (b, q, x, y, z, t) => here(b, x, y, z, t).box(-1.25, 0, -.25, 1.25, 1.1, .25, 'hazard')],
  block: [2.6, .7, 1, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t); s.box(-1.25, 0, -.32, 1.25, .35, .32, 'concrete', '#c9c9c2'); s.box(-1.25, .35, -.17, 1.25, 1, .17, 'concrete', '#c9c9c2') }],
  bags: [2.8, .9, 1.05, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t); s.box(-1.35, 0, -.38, 1.35, 1.02, .38); for (let k = 0; k < 4; k++) for (let i = 0; i < 4 - k % 2; i++) { const u = -1.02 + i * .68 + k % 2 * .34; s.tube(u - .3, .13 + k * .25, 0, u + .3, .13 + k * .25, 0, .17, 'cloth', k + i & 1 ? '#a5946c' : '#988760', { sides: 7 }); for (const v of [-.25, .25]) s.tube(u - .3, .13 + k * .25, v, u + .3, .13 + k * .25, v, .15, 'cloth', k + i & 1 ? '#a5946c' : '#988760', { sides: 7 }) } }],
  tank: [3.5, 3.5, 4.6, (b, q, x, y, z) => { const c = pick(q, [WHITE, SAND, '#b7c2c4']); b.tube(x, y, z, x, y + 3.9, z, 1.65, 'paint', c, { solid: true, sides: 18 }); b.tube(x, y + 3.9, z, x, y + 4.4, z, 1.65, 'paint', c, { sides: 18, r2: .4 }); b.tube(x, y + 2.9, z, x, y + 3.15, z, 1.68, 'paint', pick(q, [BLUE, RED, RUST]), { sides: 18, cap: false }) }],
  boiler: [4.6, 1.9, 2.1, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t), c = pick(q, ['#c7ccca', '#b9a88a', '#87949a']); for (const u of [-1.4, 1.4]) s.box(u - .2, 0, -.7, u + .2, .5, .7, 'steel', DARK); s.tube(-2, 1.2, 0, 2, 1.2, 0, .88, 'paint', c, { solid: true, sides: 16 }); for (const u of [-1.2, 0, 1.2]) s.tube(u - .04, 1.2, 0, u + .04, 1.2, 0, .91, 'steel', GRAY, { sides: 16, cap: false }); for (const [a, e] of [[-2, -2.25], [2, 2.25]]) s.tube(a, 1.2, 0, e, 1.2, 0, .88, 'paint', c, { sides: 16, r2: .45 }); s.tube(.5, 2, 0, .5, 2.5, 0, .12, 'paint', RED, { sides: 8 }) }],
  reel: [2, 1.3, 1.9, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t); s.box(-.82, .1, -.5, .82, 1.75, .5); for (const v of [-.55, .45]) s.tube(0, .95, v, 0, .95, v + .1, .95, 'planks', '#b7986a', { sides: 18 }); s.tube(0, .95, -.45, 0, .95, .45, .62, 'paint', pick(q, ['#2c3033', '#9a3d2e', '#30506b']), { sides: 16, cap: false }) }],
  pump: [3.3, 1.8, 1.8, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t); s.box(-1.5, 0, -.8, 1.5, .35, .8, 'steel', DARK); s.tube(-1.3, 1, 0, .4, 1, 0, .62, 'paint', pick(q, ['#3e74a0', GREEN, '#8d6f4e']), { solid: true, sides: 14 }); s.tube(.6, 1, 0, 1.1, 1, 0, .8, 'paint', '#c9892c', { sides: 14 }); s.box(.4, .35, -.6, 1.2, 1.7, .6); s.tube(.85, 1.6, 0, .85, 2.6, 0, .2, 'paint', TEAL, { sides: 8 }); for (const u of [-.9, -.5, -.1]) s.tube(u, 1, 0, u + .1, 1, 0, .67, 'steel', DARK, { sides: 14, cap: false }) }],
  skip: [3.8, 1.9, 1.4, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t), c = pick(q, b.paints); s.box(-1.7, 0, -.85, 1.7, 1.25, .85, 'panel', c); s.look(-1.85, 1.15, -.95, 1.85, 1.3, .95, 'steel', c); s.look(-1.6, 1.25, -.78, 1.6, 1.32, .78, 'rust', '#6e5444'); for (const u of [-1, 0, 1]) for (const v of [-.9, .9]) s.look(u - .06, 0, v - .04, u + .06, 1.15, v + .04, 'steel', DARK) }],
  pallets: [1.3, 1.3, .8, (b, q, x, y, z) => { const n = 3 + (q() * 3 | 0); b.box(x - .6, y, z - .6, x + .6, y + n * .15, z + .6); for (let i = 0; i < n; i++) { b.look(x - .6, y + i * .15 + .1, z - .6, x + .6, y + i * .15 + .13, z + .6, 'planks', '#c0a377'); for (const o of [-.55, 0, .55]) b.look(x + o - .05, y + i * .15, z - .6, x + o + .05, y + i * .15 + .1, z + .6, 'planks', '#a58a60') } }],
  fork: [3, 1.3, 2.1, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t), c = pick(q, [YELLOW, ORANGE]); s.box(-1.1, .15, -.55, .7, 1.05, .55, 'paint', c); s.box(-1.1, 1.05, -.5, -.6, 1.3, .5, 'paint', DARK); for (const u of [-.75, .45]) for (const v of [-.5, .5]) s.tube(u, .28, v - .1, u, .28, v + .1, .28, 'paint', '#1e2124', { sides: 12 }); for (const v of [-.48, .48]) { s.beam(-.7, 1.05, v, -.6, 2.05, v, .06, DARK); s.beam(.55, 1.05, v, .4, 2.05, v, .06, DARK) } s.look(-.65, 2.02, -.5, .45, 2.08, .5, 'steel', DARK); for (const v of [-.3, .3]) { s.box(.75, 0, v - .06, .85, 2, v + .06, 'steel', GRAY); s.look(.85, .06, v - .06, 1.5, .12, v + .06, 'steel', GRAY) } }],
  // ---- scrap
  car: [4.3, 1.9, 1.4, (b, q, x, y, z, t) => wreck(here(b, x, y, z, t), q)],
  cars: [4.3, 1.9, 2.7, (b, q, x, y, z, t) => { wreck(here(b, x, y, z, t), q); wreck(here(b, x, y + 1.25, z, t), q, true) }],
  cubes: [3.4, 1.7, 2.4, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t), c = () => pick(q, ['#c08070', '#8fa6b4', '#c2ba96', '#a3b0a8', '#cf925e']); s.box(-1.6, 0, -.75, -.05, 1.2, .75, 'scrap', c()); s.box(.05, 0, -.7, 1.6, 1.15, .75, 'scrap', c()); s.box(-1.1, 1.2, -.7, .4, 2.35, .7, 'scrap', c()) }],
  tyres: [2.2, 1.6, 1.1, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t); s.box(-1, 0, -.6, 1, 1, .6); for (const [u, v, n] of [[-.62, -.1, 4], [.06, .16, 5], [.7, -.12, 3]]) for (let i = 0; i < n; i++) s.tube(u, i * .22, v, u + .03 * (i % 2), i * .22 + .2, v, .42, 'paint', i % 3 ? '#25282a' : '#2f3335', { sides: 12 }) }],
  heap: [4.2, 3, 1.9, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t), S = t ? [1.5, 2.1] : [2.1, 1.5]; b.rock(x, y, z, S[0] * 2, 1.9, S[1] * 2, 'scrap', '#9a7a62'); s.beam(-1.2, .5, .3, 1.1, 2.3, -.4, .12, RUST); s.beam(.4, .3, -.8, -.3, 2, .9, .1, GRAY); s.look(-.3, 1, -1.2, .9, 1.5, -.2, 'scrap', '#5a6f7c') }],
  culvert: [6.6, 2.9, 2.7, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t); s.box(-3.3, 0, -1.4, 3.3, 2.7, -1.15, 'concrete', '#bdbdb4'); s.box(-3.3, 0, 1.15, 3.3, 2.7, 1.4, 'concrete', '#bdbdb4'); s.box(-3.3, 2.45, -1.4, 3.3, 2.7, 1.4, 'concrete', '#bdbdb4'); for (const u of [-3.2, 0, 3.2]) s.look(u - .12, 0, -1.48, u + .12, 2.78, 1.48, 'concrete', '#a9a99f') }],
  // ---- by the rails
  sleepers: [2.8, 1.4, 1.1, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t); s.box(-1.3, 0, -.6, 1.3, 1, .6); for (let k = 0; k < 4; k++) for (let i = 0; i < 4 - (k === 3); i++) s.look(-1.3, k * .25, -.6 + i * .31, 1.3, k * .25 + .22, -.33 + i * .31, 'planks', i + k & 1 ? '#6d5a48' : '#7c6852') }],
  drift: [3, 2, 1.1, (b, q, x, y, z, t) => { const S = t ? [2, 3] : [3, 2]; b.rock(x, y, z, S[0], 1.1, S[1], 'snow', '#ffffff') }],
  boulder: [3, 2.4, 1.9, (b, q, x, y, z, t) => { const S = t ? [2.4, 3] : [3, 2.4]; b.rock(x, y, z, S[0], 1.4 + q() * .7, S[1], 'rock', '#ffffff') }],
  rocks: [4.6, 3.6, 3, (b, q, x, y, z, t) => { const S = t ? [3.6, 4.6] : [4.6, 3.6]; b.rock(x, y, z, S[0], 2.4 + q() * .9, S[1], 'rock', '#ffffff') }],
  // ---- in the desert
  jars: [1.5, 1.1, 1, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t); s.box(-.68, 0, -.42, .68, .9, .42); for (const [u, v, h, r] of [[-.4, -.05, .95, .3], [.22, .1, .78, .27], [.55, -.2, .55, .2]]) { const c = pick(q, ['#b0704a', '#a5653c', '#c08a5c']); s.tube(u, 0, v, u, h * .45, v, r * .62, 'plaster', c, { sides: 11, r2: r }); s.tube(u, h * .45, v, u, h * .85, v, r, 'plaster', c, { sides: 11, r2: r * .55 }); s.tube(u, h * .85, v, u, h, v, r * .5, 'plaster', c, { sides: 11, r2: r * .66 }); s.tube(u, h, v, u, h + .005, v, r * .5, 'dark', '#1d1712', { sides: 11 }) } }],
  cart: [2.6, 1.5, 1.3, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t); s.box(-1, .55, -.55, 1, .68, .55, 'planks', '#8d6f4c'); s.box(-1, 0, -.5, 1, .55, .5); for (const v of [-.55, .5]) s.look(-1, .68, v, 1, 1.02, v + .05, 'planks', '#a88a62'); s.box(-.8, .68, -.45, .5, 1.1, .45, 'cloth', pick(q, ['#c9b48c', '#a5895f', '#8d7a5c'])); for (const v of [-.68, .6]) { s.tube(.2, .5, v, .2, .5, v + .08, .5, 'planks', '#6b5138', { sides: 14 }); s.tube(.2, .5, v - .02, .2, .5, v + .1, .1, 'steel', DARK, { sides: 8 }) } for (const v of [-.45, .45]) s.beam(-1, .6, v, -1.35, .1, v, .07, '#6b5138') }],
  stones: [2.6, 2, 1.1, (b, q, x, y, z, t) => { const S = t ? [2, 2.6] : [2.6, 2]; b.rock(x, y, z, S[0], .9 + q() * .4, S[1], 'rock', '#d2b48a') }],
  // ---- for inside, their backs to a wall on the side of -v
  lockers: [2.4, .55, 2, (b, q, x, y, z, t, s = 1) => { const p = here(b, x, y, z, t), c = pick(q, ['#6f8794', '#8a7f68', '#5f7a6c']); p.box(-1.2, 0, -.26, 1.2, 1.95, .26, 'paint', c); for (let i = 0; i < 4; i++) { p.look(-1.17 + i * .6, .06, s * .26 - .015, -.63 + i * .6, 1.9, s * .26 + .015, 'paint', c); p.look(-1.05 + i * .6, 1.5, s * .28 - .01, -.75 + i * .6, 1.7, s * .28 + .01, 'vent', GRAY) } }],
  desk: [1.9, .8, 1.3, (b, q, x, y, z, t, s = 1) => { const p = here(b, x, y, z, t); p.box(-.95, 0, -.38, .95, .75, .38, 'panel', '#56626a'); p.look(-.98, .75, -.4, .98, .8, .4, 'planks', '#9a8262'); for (const u of q() < .5 ? [-.45, .4] : [0]) { p.look(u - .32, .88, -s * .16 - .02, u + .32, 1.28, -s * .16 + .02, 'paint', '#1c2226'); p.look(u - .29, .91, -s * .16 + s * .025 - .004, u + .29, 1.25, -s * .16 + s * .025 + .004, 'screen'); p.look(u - .05, .8, -s * .16 - .04, u + .05, .9, -s * .16 + .04, 'steel', DARK) } }],
  console: [3, .9, 1.4, (b, q, x, y, z, t, s = 1) => { const p = here(b, x, y, z, t); p.box(-1.5, 0, -.42, 1.5, .95, .42, 'panel', '#4d5a62'); p.look(-1.5, .95, -s * .3 - .1, 1.5, 1.5, -s * .3 + .1, 'panel', '#4d5a62'); for (let i = 0; i < 4; i++) p.look(-1.38 + i * .72, 1, -s * .2 - .01, -.76 + i * .72, 1.44, -s * .2 + .01, i % 3 ? 'screen' : 'vent', '#ffffff') }],
  bunk: [2.2, 1, 1.9, (b, q, x, y, z, t) => { const p = here(b, x, y, z, t), c = pick(q, ['#48617a', '#6b5a4a', '#5a6b4f']); p.box(-1.05, .1, -.48, 1.05, .5, .48, 'cloth', c); p.box(-1.05, 1.3, -.48, 1.05, 1.55, .48, 'cloth', c); for (const u of [-1.05, 1.05]) for (const v of [-.45, .45]) p.look(u - .04, 0, v - .04, u + .04, 1.9, v + .04, 'steel', DARK); for (const h of [.5, 1.55]) p.look(-1, h, -.35, -.6, h + .1, .35, 'cloth', '#d8d6cc') }],
  shelf: [2.4, .65, 2.1, (b, q, x, y, z, t) => { const p = here(b, x, y, z, t); p.box(-1.2, 0, -.3, 1.2, 2.05, .3); for (const h of [.1, .75, 1.4, 2]) p.look(-1.2, h, -.3, 1.2, h + .04, .3, 'steel', GRAY); for (const u of [-1.2, 1.2]) for (const v of [-.3, .3]) p.look(u - .03, 0, v - .03, u + .03, 2.05, v + .03, 'steel', DARK); for (const h of [.14, .79, 1.44]) for (let u = -1; u < .9; u += .38 + q() * .2) { const w = .2 + q() * .16; p.look(u, h, -.2, u + w, h + .22 + q() * .26, .22, q() < .4 ? 'crate' : 'paint', pick(q, ['#b08a5c', '#a4553a', '#3f6f94', '#5e7a52', '#c9c4b4', '#d9a52a'])) } }],
  table: [2.4, 2.1, .8, (b, q, x, y, z, t) => { const p = here(b, x, y, z, t); p.box(-1.15, .7, -.45, 1.15, .78, .45, 'planks', '#c9b48c'); p.box(-.9, 0, -.2, .9, .7, .2, 'steel', DARK); for (const v of [-.85, .85]) p.box(-1.1, .36, v - .17, 1.1, .44, v + .17, 'planks', '#9a5a42') }],
  counter: [3, .85, 1.05, (b, q, x, y, z, t) => { const p = here(b, x, y, z, t); p.box(-1.5, 0, -.4, 1.5, 1, .4, 'panel', '#c8cdca'); p.look(-1.53, 1, -.43, 1.53, 1.05, .43, 'steel', '#dfe3e3'); p.look(-.9, 1.05, -.2, -.4, 1.35, .2, 'steel', GRAY); p.look(.3, 1.05, -.15, .55, 1.4, .1, 'paint', RED) }],
  fuse: [1.5, .5, 2.1, (b, q, x, y, z, t, s = 1) => { const p = here(b, x, y, z, t); p.box(-.72, 0, -.22, .72, 2.1, .22, 'panel', '#7f8f86'); p.look(-.6, 1.2, s * .24 - .01, .6, 1.9, s * .24 + .01, 'vent', GRAY); p.look(-.5, .5, s * .24 - .01, -.2, .9, s * .24 + .01, 'hazard'); p.look(.1, .55, s * .24 - .01, .5, .8, s * .24 + .01, 'screen') }],
  bench: [2.4, .8, 1.5, (b, q, x, y, z, t, s = 1) => { const p = here(b, x, y, z, t); p.box(-1.2, 0, -.38, 1.2, .85, .38, 'planks', '#8d7250'); p.look(-1.2, .85, -s * .38 - .03, 1.2, 1.7, -s * .38 + .03, 'planks', '#a78d66'); p.look(-.8, .85, -.15, -.45, 1.12, .2, 'paint', RED); p.look(.2, .85, -.2, .7, .95, .1, 'steel', GRAY); for (let u = -.9; u < 1; u += .35) p.look(u, 1.1, -s * .33 - .02, u + .06, 1.5, -s * .33 + .02, 'steel', DARK) }],
  seats: [2.6, .8, 1.1, (b, q, x, y, z, t, s = 1) => { const p = here(b, x, y, z, t); p.box(-1.3, 0, -.3, 1.3, .45, .35, 'paint', '#7a3f35'); p.box(-1.3, .45, -s * .3 - .06, 1.3, 1.05, -s * .3 + .06, 'paint', '#7a3f35') }]
}
function wreck(s, q, up) {
  const c = pick(q, ['#94503c', '#54707e', '#a39a78', '#6d7f74', '#b27a45', '#8b9296'])
  s.box(-2.05, .22, -.85, 2.05, .78, .85, 'paint', c)
  s.box(-1.1, .78, -.74, .95, 1.28, .74, null)
  s.look(-1, 1.22, -.72, .8, 1.3, .72, 'paint', c); s.look(-.95, .78, -.7, .78, 1.22, .7, 'dark', '#15191b')
  for (const v of [-.72, .72]) { s.beam(-1.15, .78, v, -.95, 1.25, v, .08, c); s.beam(1.1, .78, v, .75, 1.25, v, .08, c); s.beam(-.05, .78, v, -.05, 1.25, v, .08, c) }
  if (!up) for (const u of [-1.35, 1.3]) for (const v of [-.8, .8]) s.tube(u, .32, v - .1, u, .32, v + .1, .32, 'paint', '#1f2224', { sides: 12 })
}

// Puts things on a piece of ground, with room to walk between them. l: names and
// how often. per: square meters for each. gap: how wide the ways stay.
export function cover(b, x1, z1, x2, z2, { y = 0, l, per = 24, gap = 1.45, most = 12, edge = true } = {}) {
  const { q } = b, n = Math.min(most, Math.round((x2 - x1) * (z2 - z1) / per))
  let put = 0
  for (let i = 0; i < n * 9 && put < n; i++) {
    const [w, d, h, draw] = PROPS[weigh(q, l)], t = q() < .5, a = t ? d : w, c = t ? w : d
    if (a > x2 - x1 || c > z2 - z1) continue
    let x = between(q, x1 + a / 2, x2 - a / 2), z = between(q, z1 + c / 2, z2 - c / 2)
    // Either right at the wall, or with room to pass.
    if (edge) {
      if (x - a / 2 - x1 < gap) x = x1 + a / 2 + .06; else if (x2 - x - a / 2 < gap) x = x2 - a / 2 - .06
      if (z - c / 2 - z1 < gap) z = z1 + c / 2 + .06; else if (z2 - z - c / 2 < gap) z = z2 - c / 2 - .06
    }
    x = Math.round(x * 20) / 20; z = Math.round(z * 20) / 20
    if (!b.free(x - a / 2, z - c / 2, x + a / 2, z + c / 2, y + .1, y + h, gap)) continue
    draw(b, q, x, y, z, t)
    b.take(x - a / 2, z - c / 2, x + a / 2, z + c / 2, y, y + h)
    put++
  }
  return put
}

// What a room is for: things along its walls, and in the middle if it is large.
export const ROOMS = {
  pumps: [['fuse', 2], ['pump', 3], ['barrels', 2]], control: [['console', 4], ['desk', 3], ['fuse', 2]], bunks: [['bunk', 5], ['lockers', 3], ['desk', 1]], mess: [['counter', 4], ['shelf', 2], ['seats', 2]],
  store: [['shelf', 5], ['crates', 3], ['pallets', 2], ['barrels', 1]], shop: [['bench', 4], ['shelf', 2], ['lockers', 2], ['fuse', 1]], power: [['fuse', 4], ['machine', 3], ['barrels', 1]], lockers: [['lockers', 6], ['seats', 3]], office: [['desk', 4], ['shelf', 3], ['lockers', 1]], wait: [['seats', 5], ['desk', 1], ['shelf', 1]]
}
const ISLE = { pumps: ['pump', 'boiler'], control: ['console'], bunks: ['table'], mess: ['table'], store: ['crates', 'pallets'], shop: ['machine', 'reel'], power: ['machine', 'boiler'], lockers: ['seats'], office: ['desk', 'table'], wait: ['seats'] }
export function furnish(b, x1, z1, x2, z2, y, kind) {
  const { q } = b, w = x2 - x1, d = z2 - z1, n = Math.max(1, Math.round((w + d) / 4.2))
  let put = 0
  for (let i = 0; i < n * 7 && put < n; i++) {
    const [l, deep, h, draw] = PROPS[weigh(q, ROOMS[kind])], side = q() * 4 | 0, t = side > 1
    if (deep > 1.3 && Math.min(w, d) < 5) continue
    if (l + .2 > (t ? d : w)) continue
    const a = t ? between(q, z1 + l / 2 + .05, z2 - l / 2 - .05) : between(q, x1 + l / 2 + .05, x2 - l / 2 - .05), k = deep / 2 + .04
    const x = t ? side === 2 ? x1 + k : x2 - k : a, z = t ? a : side === 0 ? z1 + k : z2 - k, hw = (t ? deep : l) / 2, hd = (t ? l : deep) / 2
    if (!b.free(x - hw, z - hd, x + hw, z + hd, y + .1, y + h, 1)) continue
    draw(b, q, x, y, z, t, side === 0 || side === 2 ? 1 : -1)
    b.take(x - hw, z - hd, x + hw, z + hd, y, y + h)
    put++
  }
  if (Math.min(w, d) > 5.6) {
    const [l, deep, h, draw] = PROPS[pick(q, ISLE[kind])], t = d > w, hw = (t ? deep : l) / 2, hd = (t ? l : deep) / 2, x = (x1 + x2) / 2 + between(q, -.4, .4), z = (z1 + z2) / 2 + between(q, -.4, .4)
    if (w - hw * 2 > 3.4 && d - hd * 2 > 3.4 && b.free(x - hw, z - hd, x + hw, z + hd, y + .1, y + h, 1.2)) { draw(b, q, x, y, z, t); b.take(x - hw, z - hd, x + hw, z + hd, y, y + h) }
  }
}
