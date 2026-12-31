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
// One bag, l and w half as long and wide. The nth of them is always the same.
const SACKS = ['#b3a277', '#a5946c', '#988760', '#ab9a70', '#a08e63']
function sack(b, x, y, z, t, u, v, l, w, n) {
  const [X, Z] = b.at(t ? x + v : x + u, t ? z + u : z + v), a = (t ? 1 : 0) !== (b.sw ? 1 : 0) ? Math.PI / 2 : 0
  b.looks.push({ sack: true, x: X, y, z: Z, l, w, t: .27 + Math.sin(n * 7.3) * .012, a: a + Math.sin(n * 12.9) * .07, m: 'cloth', c: SACKS[n * 7 % 5] })
}
// What makes a box the cab of a truck: x1 to x2, w half as wide, the doors from y1
// to y2, its front at x1 (d -1) or x2 (d 1). All of it only to look at.
export function cabin(b, x1, x2, y1, y2, w, d, c) {
  const front = d > 0 ? x2 : x1, at = u => front - d * u, L = x2 - x1, bar = (u1, h1, v1, u2, h2, v2, m, k) => b.look(at(u1), h1, v1, at(u2), h2, v2, m, k)
  for (const s of [-1, 1]) {
    const v = s * w, o = s * .012, door = Math.min(1.35, L * .6)
    // The door: its gaps, the handle, a step below and a rail to pull oneself up.
    for (const u of [.14, door]) bar(u, y1 + .1, v, u + .025, y2 - .12, v + o, 'paint', '#1d2022')
    bar(.14, y1 + .1, v, door, y1 + .125, v + o, 'paint', '#1d2022'); bar(.14, y2 - .145, v, door, y2 - .12, v + o, 'paint', '#1d2022')
    bar(door - .26, y1 + (y2 - y1) * .4, v, door - .1, y1 + (y2 - y1) * .4 + .05, v + s * .05, 'steel', GRAY)
    bar(.2, y1 - .32, v - s * .2, Math.min(.92, door - .1), y1 - .26, v + s * .06, 'grate', '#c9ced0')
    b.beam(at(door + .1), y1 + .25, v + s * .06, at(door + .1), y2 - .3, v + s * .06, .035, GRAY)
    // A mirror on its arms.
    b.beam(at(.1), y2 - .35, v, at(-.1), y2 - .3, v + s * .26, .03, DARK); bar(-.14, y2 - .75, v + s * .2, -.08, y2 - .25, v + s * .38, 'paint', '#1d2022')
  }
  // The front: a bumper, a grille and lights.
  bar(-.12, y1 - .28, -w, .04, y1 - .02, w, 'steel', DARK); bar(-.03, y1 + .08, -w * .52, 0, y1 + (y2 - y1) * .36, w * .52, 'vent', GRAY)
  for (const s of [-1, 1]) { b.tube(at(0), y1 + .22, s * w * .78, at(-.05), y1 + .22, s * w * .78, .13, 'steel', '#c9ced0', { sides: 10 }); b.tube(at(-.05), y1 + .22, s * w * .78, at(-.06), y1 + .22, s * w * .78, .1, 'glow', '#fff0d0', { sides: 10 }) }
  // On the roof an edge, and two wipers in front of the glass.
  bar(-.05, y2 - .02, -w - .02, L * .9, y2 + .05, w + .02, 'paint', c)
  for (const s of [-1, .25]) b.beam(at(-.05), y1 + (y2 - y1) * .5, s * w * .3, at(-.05), y1 + (y2 - y1) * .72, s * w * .3 + w * .45, .025, DARK)
}
// A fir: n tiers of boughs, none alike. How it looks comes from where it stands
// and not from the dice, so that nothing else moves when trees change.
export function fir(b, x, z, h, n, { inks = ['#4a6448', '#546d4b', '#41604c', '#61744f'], bark = '#5f4e3c', low = .12 } = {}) {
  let k = Math.abs(x * 12.9898 + z * 78.233) % 1
  const more = () => k = (k * 97.31 + .137) % 1, of = (p, q) => p + (q - p) * more(), c = inks[more() * inks.length | 0], lx = of(-.02, .02) * h, lz = of(-.02, .02) * h, slim = of(.8, 1.15)
  b.tube(x, 0, z, x, h * (low + .2), z, h * .022, 'planks', bark, { sides: 6, cap: false })
  for (let i = 0; i < n; i++) { const a = low + (.86 - low) * (i / n) ** .9, e = Math.min(1, a + 1.11 / n + .05), w = (.205 * (1 - a) + .02) * slim * of(.88, 1.1); b.tube(x + lx * a, h * a, z + lz * a, x + lx * e, h * e, z + lz * e, h * w, 'cloth', c, { sides: n > 4 ? 16 : 10, r2: i === n - 1 ? .02 : h * w * .16, cap: false, jag: .16 }) }
}
// What makes a square post one that carries something: plates at both ends, ribs
// that stiffen them, and a striped band to be seen by who drives. w: half its width.
export function footed(b, x, z, w, y1, y2) {
  b.look(x - w - .16, y1, z - w - .16, x + w + .16, y1 + .05, z + w + .16, 'steel', GRAY); b.look(x - w - .14, y2 - .07, z - w - .14, x + w + .14, y2 - .01, z + w + .14, 'steel', DARK)
  b.look(x - w - .012, y1 + 1.05, z - w - .012, x + w + .012, y1 + 1.4, z + w + .012, 'hazard')
  for (const s of [-1, 1]) { for (const [p, q, h] of [[y1 + .05, y1 + .4, 1], [y2 - .35, y2 - .07, 0]]) { b.look(x + s * w, p, z - .02, x + s * (w + .1), q, z + .02, 'steel', h ? GRAY : DARK); b.look(x - .02, p, z + s * w, x + .02, q, z + s * (w + .1), 'steel', h ? GRAY : DARK) } for (const t of [-1, 1]) b.look(x + s * (w + .1) - .03, y1 + .05, z + t * (w + .1) - .03, x + s * (w + .1) + .03, y1 + .09, z + t * (w + .1) + .03, 'steel', '#c9ced0') }
}
// A closed lifeboat along z.
export function lifeboat(b, x, y, z, c) {
  // Rings on one line, so that each fits the next: the hull, and the roof on it.
  const rings = (h, l, sides) => { for (let i = 0; i < l.length - 1; i++) b.tube(x, y + h, z + l[i][0], x, y + h, z + l[i + 1][0], l[i][1], 'paint', c, { sides, r2: l[i + 1][1], cap: false }) }
  rings(-.12, [[-2.75, .08], [-2.4, .55], [-1.6, .98], [-.4, 1.14], [.9, 1.12], [1.9, .92], [2.5, .55], [2.75, .1]], 16)
  rings(.5, [[-2.1, .1], [-1.8, .55], [-1.2, .86], [1.2, .86], [1.8, .55], [2.1, .1]], 14)
  b.look(x - .45, y + 1.2, z + .3, x + .45, y + 1.72, z + 1.15, 'paint', c); b.look(x - .47, y + 1.44, z + .4, x + .47, y + 1.64, z + 1.05, 'dark', '#1b2124'); b.look(x - .36, y + 1.44, z + .28, x + .36, y + 1.64, z + 1.17, 'dark', '#1b2124')
  for (const s of [-1, 1]) {
for (const [p, u, q, v] of [[-1.6, 1.02, -.4, 1.18], [-.4, 1.18, .9, 1.16], [.9, 1.16, 1.9, .96]]) b.beam(x + s * u, y - .1, z + p, x + s * v, y - .1, z + q, .07, WHITE)
    for (const u of [-.8, -.2]) b.look(x + s * .74, y + .6, z + u, x + s * .87, y + .84, z + u + .36, 'dark', '#1b2124')
  }
  b.tube(x, y - .55, z + 2.2, x, y - .55, z + 2.75, .05, 'steel', GRAY, { sides: 6 }); b.look(x - .04, y - .6, z + 2.2, x + .04, y + .2, z + 2.5, 'steel', GRAY)
}
// A wheel that turns around z: a tyre with a round shoulder, and on the side that
// is seen a rim with a hub. half: half as wide as it is.
export function wheel(s, x, y, z, half, r, rim = '#a9aeac') {
  const o = Math.sign(z) || 1, n = r > .5 ? 18 : r > .4 ? 14 : 12, at = (a, b, r, m, c, sides, cap, r2) => s.tube(x, y, z + a * o, x, y, z + b * o, r, m, c, { sides, r2, cap })
  at(-half, half * .55, r, 'paint', '#3b3e40', n, false); at(half * .55, half, r, 'paint', '#34373a', n, 'end', r * .84)
  at(half, half + .012, r * .6, 'steel', rim, 12, 'disc'); at(half + .012, half + .016, r * .45, 'paint', '#2a2e30', 10, 'disc'); at(half + .016, half + .05, r * .2, 'steel', rim, 6, 'end')
}

// The body of a forklift: its weight at the back, a seat, a wheel to steer with,
// and the mast at the front with its chains.
function lift(s, c) {
  s.look(-1.12, .28, -.5, -.62, 1.02, .5, 'paint', c); s.look(-1.16, .4, -.42, -1.1, .82, .42, 'hazard'); s.look(-1.06, 1.02, -.46, -.62, 1.12, .46, 'paint', DARK); s.look(-.62, .3, -.5, .3, .42, .5, 'steel', DARK)
  s.look(-.62, .42, -.36, .02, .84, .36, 'paint', c); s.look(-.52, .84, -.25, -.02, .96, .25, 'cloth', '#2b2f31'); s.look(-.64, .92, -.24, -.5, 1.46, .24, 'cloth', '#2b2f31')
  s.look(.28, .22, -.52, .7, .86, .52, 'paint', c); s.look(.42, .86, -.44, .7, 1.04, .44, 'paint', DARK); s.look(.3, .9, -.3, .42, 1.02, .3, 'steel', '#3b4042')
  s.beam(.4, .95, 0, .2, 1.22, 0, .05, DARK); s.tube(.22, 1.2, 0, .19, 1.24, 0, .17, 'paint', '#1f2325', { sides: 10, cap: 'end' })
  s.tube(-.88, 1.29, -.36, -.88, 1.29, .36, .16, 'paint', '#c9cdca', { sides: 10, cap: 'end' }); for (const v of [-.2, .2]) s.look(-1.05, 1.12, v - .03, -.71, 1.46, v + .03, 'steel', DARK)
  for (const v of [-.3, .3]) s.look(.36, 1.88, v - .08, .46, 2, v + .08, 'glow', '#fff0c4')
  s.look(.76, 1.92, -.36, .84, 2.02, .36, 'steel', DARK); s.look(.76, .95, -.3, .84, 1.03, .3, 'steel', DARK); s.tube(.72, .1, 0, .72, 1.8, 0, .04, 'steel', '#c3c9cb', { sides: 6, cap: false })
  for (const v of [-.12, .12]) s.look(.8, .5, v - .015, .83, 1.92, v + .015, 'steel', '#8b9294')
  for (const y of [.22, .62]) s.look(.85, y, -.42, .89, y + .1, .42, 'steel', GRAY)
}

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
  // Bags of sand: one layer lies along the wall, two deep, the next one across it.
  bags: [2.8, .9, 1.05, (b, q, x, y, z, t) => {
    here(b, x, y, z, t).box(-1.35, 0, -.38, 1.35, 1.02, .38)
    for (let k = 0, n = 0; k < 4; k++) for (const [u, v, l, w] of k % 2 ? [-1.14, -.76, -.38, 0, .38, .76, 1.14].map(u => [u, 0, .19, .4]) : [-1.02, -.34, .34, 1.02].flatMap(u => [[u, -.2, .34, .21], [u, .2, .34, .21]])) sack(b, x, y + k * .255, z, t, u, v, l, w, n++)
  }],
  tank: [3.5, 3.5, 4.6, (b, q, x, y, z) => { const c = pick(q, [WHITE, SAND, '#b7c2c4']); b.tube(x, y, z, x, y + 3.9, z, 1.65, 'paint', c, { solid: true, sides: 18 }); b.tube(x, y + 3.9, z, x, y + 4.4, z, 1.65, 'paint', c, { sides: 18, r2: .4 }); b.tube(x, y + 2.9, z, x, y + 3.15, z, 1.68, 'paint', pick(q, [BLUE, RED, RUST]), { sides: 18, cap: false }) }],
  boiler: [4.6, 1.9, 2.1, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t), c = pick(q, ['#c7ccca', '#b9a88a', '#87949a']); for (const u of [-1.4, 1.4]) s.box(u - .2, 0, -.7, u + .2, .5, .7, 'steel', DARK); s.tube(-2, 1.2, 0, 2, 1.2, 0, .88, 'paint', c, { solid: true, sides: 16 }); for (const u of [-1.2, 0, 1.2]) s.tube(u - .04, 1.2, 0, u + .04, 1.2, 0, .91, 'steel', GRAY, { sides: 16, cap: false }); for (const [a, e] of [[-2, -2.25], [2, 2.25]]) s.tube(a, 1.2, 0, e, 1.2, 0, .88, 'paint', c, { sides: 16, r2: .45 }); s.tube(.5, 2, 0, .5, 2.5, 0, .12, 'paint', RED, { sides: 8 }) }],
  reel: [2, 1.3, 1.9, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t); s.box(-.82, .1, -.5, .82, 1.75, .5); for (const v of [-.55, .45]) s.tube(0, .95, v, 0, .95, v + .1, .95, 'planks', '#b7986a', { sides: 18 }); s.tube(0, .95, -.45, 0, .95, .45, .62, 'paint', pick(q, ['#2c3033', '#9a3d2e', '#30506b']), { sides: 16, cap: false }); for (const v of [-.33, -.11, .11, .33]) s.tube(0, .95, v - .05, 0, .95, v + .05, .645, 'paint', '#23272a', { sides: 16, cap: false }); for (const v of [-1, 1]) { s.tube(0, .95, v * .5 - .045, 0, .95, v * .5 + .045, .965, 'steel', '#6f7678', { sides: 18, cap: false }); s.tube(0, .95, v * .55, 0, .95, v * .565, .2, 'steel', '#6f7678', { sides: 10, cap: 'disc' }); s.tube(0, .95, v * .565, 0, .95, v * .57, .09, 'dark', '#101314', { sides: 8, cap: 'disc' }); for (let i = 0; i < 6; i++) { const p = Math.sin(i * 1.047) * .5, o = Math.cos(i * 1.047) * .5; s.look(p - .035, .95 + o - .035, v * .565 - .02, p + .035, .95 + o + .035, v * .565 + .02, 'steel', '#6f7678') } } }],
  pump: [3.3, 1.8, 1.8, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t); s.box(-1.5, 0, -.8, 1.5, .35, .8, 'steel', DARK); s.tube(-1.3, 1, 0, .4, 1, 0, .62, 'paint', pick(q, ['#3e74a0', GREEN, '#8d6f4e']), { solid: true, sides: 14 }); s.tube(.6, 1, 0, 1.1, 1, 0, .8, 'paint', '#c9892c', { sides: 14 }); s.box(.4, .35, -.6, 1.2, 1.7, .6); s.tube(.85, 1.6, 0, .85, 2.6, 0, .2, 'paint', TEAL, { sides: 8 }); for (const u of [-.9, -.5, -.1]) s.tube(u, 1, 0, u + .1, 1, 0, .67, 'steel', DARK, { sides: 14, cap: false }) }],
  skip: [3.8, 1.9, 1.4, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t), c = pick(q, b.paints); s.box(-1.7, 0, -.85, 1.7, 1.25, .85, 'panel', c); s.look(-1.85, 1.15, -.95, 1.85, 1.3, .95, 'steel', c); s.look(-1.6, 1.25, -.78, 1.6, 1.32, .78, 'rust', '#6e5444'); for (const u of [-1, 0, 1]) for (const v of [-.9, .9]) s.look(u - .06, 0, v - .04, u + .06, 1.15, v + .04, 'steel', DARK) }],
  pallets: [1.3, 1.3, .8, (b, q, x, y, z) => { const n = 3 + (q() * 3 | 0); b.box(x - .6, y, z - .6, x + .6, y + n * .15, z + .6); for (let i = 0; i < n; i++) { b.look(x - .6, y + i * .15 + .1, z - .6, x + .6, y + i * .15 + .13, z + .6, 'planks', '#c0a377'); for (const o of [-.55, 0, .55]) b.look(x + o - .05, y + i * .15, z - .6, x + o + .05, y + i * .15 + .1, z + .6, 'planks', '#a58a60') } }],
  fork: [3, 1.3, 2.1, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t), c = pick(q, [YELLOW, ORANGE]); s.box(-1.1, .15, -.55, .7, 1.05, .55, null); s.box(-1.1, 1.05, -.5, -.6, 1.3, .5, null); lift(s, c); for (const u of [-.75, .45]) for (const v of [-.5, .5]) wheel(s, u, .28, v, .1, .28, YELLOW); for (const v of [-.48, .48]) { s.beam(-.7, 1.05, v, -.6, 2.05, v, .06, DARK); s.beam(.55, 1.05, v, .4, 2.05, v, .06, DARK) } s.look(-.65, 2.02, -.5, .45, 2.08, .5, 'steel', DARK); for (const v of [-.3, .3]) { s.box(.75, 0, v - .06, .85, 2, v + .06, 'steel', DARK); s.look(.9, .05, v - .07, 1.5, .1, v + .07, 'steel', '#a9b0b2'); s.look(.88, .05, v - .07, .94, .75, v + .07, 'steel', '#a9b0b2') } }],
  // ---- scrap
  car: [4.3, 1.9, 1.4, (b, q, x, y, z, t) => wreck(here(b, x, y, z, t), q)],
  cars: [4.3, 1.9, 2.7, (b, q, x, y, z, t) => { wreck(here(b, x, y, z, t), q); wreck(here(b, x, y + 1.25, z, t), q, true) }],
  cubes: [3.4, 1.7, 2.4, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t), c = () => pick(q, ['#c08070', '#8fa6b4', '#c2ba96', '#a3b0a8', '#cf925e']); s.box(-1.6, 0, -.75, -.05, 1.2, .75, 'scrap', c()); s.box(.05, 0, -.7, 1.6, 1.15, .75, 'scrap', c()); s.box(-1.1, 1.2, -.7, .4, 2.35, .7, 'scrap', c()) }],
  tyres: [2.2, 1.6, 1.1, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t); s.box(-1, 0, -.6, 1, 1, .6); for (const [u, v, n] of [[-.62, -.1, 4], [.06, .16, 5], [.7, -.12, 3]]) for (let i = 0; i < n; i++) { const w = u + .03 * (i % 2), y = i * .22, c = i % 3 ? '#3d4143' : '#4a4e50'; s.tube(w, y, v, w, y + .1, v, .37, 'paint', c, { sides: 14, r2: .43, cap: false }); s.tube(w, y + .1, v, w, y + .222, v, .43, 'paint', c, { sides: 14, r2: .38, cap: 'end' }); if (i === n - 1) { s.tube(w, y + .222, v, w, y + .226, v, .24, 'paint', '#1a1c1d', { sides: 12, cap: 'disc' }) } } }],
  heap: [4.2, 3, 1.9, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t), S = t ? [1.5, 2.1] : [2.1, 1.5]; b.rock(x, y, z, S[0] * 2, 1.9, S[1] * 2, 'scrap', '#9a7a62'); s.beam(-1.2, .5, .3, 1.1, 2.3, -.4, .12, RUST); s.beam(.4, .3, -.8, -.3, 2, .9, .1, GRAY); s.look(-.3, 1, -1.2, .9, 1.5, -.2, 'scrap', '#5a6f7c') }],
  culvert: [6.6, 2.9, 2.7, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t); s.box(-3.3, 0, -1.4, 3.3, 2.7, -1.15, 'concrete', '#bdbdb4'); s.box(-3.3, 0, 1.15, 3.3, 2.7, 1.4, 'concrete', '#bdbdb4'); s.box(-3.3, 2.45, -1.4, 3.3, 2.7, 1.4, 'concrete', '#bdbdb4'); for (const u of [-3.2, 0, 3.2]) { for (const v of [-1, 1]) s.look(u - .12, 0, v * 1.31 - .17, u + .12, 2.78, v * 1.31 + .17, 'concrete', '#a9a99f'); s.look(u - .12, 2.44, -1.48, u + .12, 2.78, 1.48, 'concrete', '#a9a99f') } }],
  // ---- by the rails
  sleepers: [2.8, 1.4, 1.1, (b, q, x, y, z, t) => { const s = here(b, x, y, z, t); s.box(-1.3, 0, -.6, 1.3, 1, .6); for (let k = 0; k < 4; k++) for (let i = 0; i < 4 - (k === 3); i++) s.look(-1.3, k * .25, -.6 + i * .31, 1.3, k * .25 + .22, -.33 + i * .31, 'planks', i + k & 1 ? '#6d5a48' : '#7c6852') }],
  drift: [3, 2, 1.1, (b, q, x, y, z, t) => { const S = t ? [2, 3] : [3, 2]; b.rock(x, y, z, S[0], 1.1, S[1], 'snow', '#ffffff') }],
  boulder: [3, 2.4, 1.9, (b, q, x, y, z, t) => { const S = t ? [2.4, 3] : [3, 2.4]; b.rock(x, y, z, S[0], 1.4 + q() * .7, S[1], 'rock', b.stone || '#ffffff') }],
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
  seats: [2.6, .8, 1.1, (b, q, x, y, z, t, s = 1) => { const p = here(b, x, y, z, t); p.box(-1.3, 0, -.3, 1.3, .45, .35, 'paint', '#7a3f35'); p.box(-1.3, .45, -s * .3 - .06, 1.3, 1.05, -s * .3 + .06, 'paint', '#7a3f35') }],
  tomb: [2.4, 1.15, 1.05, (b, q, x, y, z, t) => { const p = here(b, x, y, z, t), c = pick(q, ['#a09a8c', '#8f8b82', '#aaa08c']); p.box(-1.15, 0, -.52, 1.15, 1, .52, null); p.look(-1.18, 0, -.55, 1.18, .16, .55, 'concrete', '#77736a'); p.look(-1.05, .16, -.44, 1.05, .8, .44, 'concrete', c)
    const o = q() < .3 ? .12 : 0; p.look(-1.15 + o, .8, -.52, 1.15 + o, .92, .52, 'concrete', c); p.look(-1 + o, .92, -.38, 1 + o, 1.02, .38, 'concrete', c); p.look(-.6 + o, 1.02, -.05, .6 + o, 1.06, .05, 'concrete', '#77736a'); p.look(.2 + o, 1.02, -.24, .3 + o, 1.06, .24, 'concrete', '#77736a')
    for (const v of [-1, 1]) for (const u of [-.62, 0, .62]) p.look(u - .24, .26, v * .455 - .02, u + .24, .7, v * .455 + .02, 'concrete', '#77736a') }],
  // ---- of a home
  sofa: [2.3, .95, .95, (b, q, x, y, z, t, s = 1) => { const p = here(b, x, y, z, t), c = pick(q, ['#6b7f6a', '#8a4f45', '#5b6f86', '#9a7f4e']); p.box(-1.12, 0, -.44, 1.12, .44, .44, 'cloth', c); p.box(-1.12, .44, -s * .32 - .13, 1.12, .92, -s * .32 + .13, 'cloth', c)
    for (const u of [-1, 1]) p.look(u * 1.03 - .11, .4, -.44, u * 1.03 + .11, .64, .44, 'cloth', c); for (const u of [-.46, .46]) p.look(u - .43, .42, s * .1 - .32, u + .43, .55, s * .1 + .32, 'cloth', '#c2b28f') }],
  bed: [2.2, 1.6, 1.1, (b, q, x, y, z, t) => { const p = here(b, x, y, z, t), c = pick(q, ['#8a4f45', '#5b6f86', '#6b7f6a']); p.box(-1.05, 0, -.75, 1.05, .52, .75, 'planks', '#7a5a40'); p.look(-1.1, 0, -.78, -1, 1.08, .78, 'planks', '#6d4e36'); p.look(1, 0, -.78, 1.08, .7, .78, 'planks', '#6d4e36')
    p.look(-1, .5, -.72, 1, .62, .72, 'cloth', '#d6cfbd'); p.look(-.35, .56, -.77, 1.01, .67, .77, 'cloth', c); for (const v of [-.36, .36]) p.look(-.96, .6, v - .29, -.55, .74, v + .29, 'cloth', '#ece6d6') }],
  wardrobe: [1.6, .7, 2.1, (b, q, x, y, z, t, s = 1) => { const p = here(b, x, y, z, t), c = pick(q, ['#8a6244', '#73523b', '#a07a55']); p.box(-.75, .08, -.3, .75, 2, .3, 'planks', c); p.look(-.8, 2, -.34, .8, 2.09, .34, 'planks', '#5d4230'); p.look(-.78, 0, -.32, .78, .1, .32, 'planks', '#5d4230')
    for (const u of [-1, 1]) { p.look(u * .37 - .32, .2, s * .31 - .02, u * .37 + .32, 1.88, s * .31 + .02, 'planks', c); p.look(u * .09 - .02, 1, s * .34 - .02, u * .09 + .02, 1.16, s * .34 + .02, 'steel', '#d8c48a') } }],
  books: [1.9, .5, 2.1, (b, q, x, y, z, t, s = 1) => { const p = here(b, x, y, z, t); p.box(-.92, 0, -.2, .92, 2.05, .2, null); p.look(-.92, 0, -s * .19 - .02, .92, 2.05, -s * .19 + .02, 'planks', '#5d4230'); for (const u of [-.92, .92]) p.look(u - .03, 0, -.21, u + .03, 2.08, .21, 'planks', '#73523b')
    for (let i = 0; i < 5; i++) { const h = i * .5; p.look(-.9, h, -.2, .9, h + .05, .2, 'planks', '#73523b'); if (i < 4) for (let u = -.86; u < .7;) { const w = .16 + q() * .3; if (q() < .85) p.look(u, h + .05, -.14, u + w, h + .3 + q() * .12, .16, 'cloth', pick(q, ['#8a4f45', '#5b6f86', '#6b7f6a', '#b59a5e', '#4d4650'])); u += w + .02 } } }],
  stove: [2.6, .75, 1.9, (b, q, x, y, z, t, s = 1) => { const p = here(b, x, y, z, t); p.box(-1.25, 0, -.33, 1.25, .88, .33, 'planks', '#a89372'); p.look(-1.28, .88, -.36, 1.28, .94, .36, 'planks', '#6d5943'); p.look(-.4, .02, -.35, .4, .96, .35, 'steel', '#d5d2c6'); p.look(-.3, .2, s * .355 - .01, .3, .62, s * .355 + .01, 'dark', '#1b2124')
    for (const u of [-.18, .18]) p.tube(u, .96, 0, u, .975, 0, .13, 'steel', '#2a2e30', { sides: 10, cap: 'end' }); p.tube(.18, .97, 0, .18, 1.16, 0, .12, 'paint', '#a4483a', { sides: 10, cap: 'end' }); for (const u of [-.85, .85]) p.look(u - .35, 1.4, -s * .2 - .15, u + .35, 1.9, -s * .2 + .15, 'planks', '#a89372') }],
  dining: [2, 1.9, .8, (b, q, x, y, z, t) => { const p = here(b, x, y, z, t); p.box(-.95, .7, -.45, .95, .78, .45, 'planks', '#8a6244'); p.box(-.8, 0, -.25, .8, .7, .25, null)
    for (const u of [-.85, .85]) for (const v of [-.36, .36]) p.look(u - .05, 0, v - .05, u + .05, .7, v + .05, 'planks', '#6d4e36'); for (const v of [-1, 1]) for (const u of [-.45, .45]) { p.look(u - .2, .4, v * .68 - .2, u + .2, .46, v * .68 + .2, 'planks', '#73523b'); p.look(u - .2, .46, v * .86 - .02, u + .2, .92, v * .86 + .02, 'planks', '#73523b'); for (const w of [-.17, .17]) p.look(u + w - .03, 0, v * .68 - .17, u + w + .03, .4, v * .68 + .17, 'planks', '#5d4230') } }]
}
// A car that will not drive again. up: it lies on another one, without wheels.
function wreck(s, q, up) {
  // One number for all of it, so that what comes after stays where it was.
  let k = q()
  const l = ['#a85a42', '#5f7f90', '#b0a680', '#76897d', '#bf8349', '#949ba0'], c = l[k * l.length | 0], more = () => k = k * 97.31 % 1
  const old = more() < .3 ? ['#8b9296', '#7a4a38', '#5f6f62'][more() * 3 | 0] : c, SEAM = '#24282a'
  // What one walks into: the body and the cabin. The body is seen in two steps.
  s.box(-2.05, .22, -.85, 2.05, .78, .85, null); s.box(-1.1, .78, -.74, .95, 1.28, .74, null)
  s.look(-2, .24, -.85, 2, .6, .85, 'paint', c); s.look(-1.1, .6, -.83, .98, .8, .83, 'paint', c)
  s.look(-1.94, .6, -.79, -1.1, .72, .79, 'paint', old); s.look(.98, .6, -.79, 1.95, .76, .79, 'paint', c)
  s.look(-.72, 1.24, -.68, .62, 1.3, .68, 'paint', c); s.look(-.7, .8, -.66, .6, 1.24, .66, 'dark', '#1b2124')
  // Glass that leans, between its posts.
  s.beam(-1.13, .8, 0, -.69, 1.25, 0, 1.22, '#222a2e', .03, 'dark'); s.beam(.99, .8, 0, .6, 1.25, 0, 1.22, '#222a2e', .03, 'dark')
  for (const v of [-.7, .7]) { s.beam(-1.15, .78, v, -.7, 1.27, v, .07, c); s.beam(1.02, .78, v, .6, 1.27, v, .07, c); s.beam(-.05, .78, v, -.05, 1.26, v, .07, c) }
  for (const v of [-1, 1]) {
    const a = v * .85, o = v * .862, w = v * .83, e = v * .842
    for (const u of [-.95, -.05, .85]) s.look(u, .32, a, u + .02, .6, o, 'paint', SEAM)
    s.look(-.95, .32, a, .87, .34, o, 'paint', SEAM)
    for (const u of [.02, -.82]) s.look(u, .68, w, u + .16, .71, e + v * .02, 'steel', GRAY)
    for (const u of [-1.35, 1.3]) { if (up) { s.tube(u, .54, a, u, .54, o, .3, 'paint', '#17191a', { sides: 12, cap: 'disc' }); s.tube(u, .54, a, u, .54, v * .89, .12, 'rust', '#9a7a62', { sides: 6, cap: 'end' }) } else { s.tube(u, .34, a, u, .34, o, .4, 'paint', '#17191a', { sides: 14, cap: 'disc' }); wheel(s, u, .32, v * .8, .1, .32) } }
    // Lights, one of them broken.
    const lit = more() < .6
    s.tube(-2, .47, v * .62, -2.03, .47, v * .62, .1, 'steel', lit ? '#e6ead9' : '#2a2e30', { sides: 8, cap: 'disc' }); s.look(1.99, .42, v * .78, 2.02, .55, v * .5, 'paint', '#8a2a22')
  }
  for (const u of [-1, 1]) s.look(u * 1.98, .24, -.88, u * 2.1, .36, .88, 'steel', GRAY)
  s.look(-2.02, .39, -.42, -2, .55, .42, 'vent', DARK)
}

// Puts things on a piece of ground, with room to walk between them. l: names and
// how often. per: square meters for each. gap: how wide the ways stay. sure: where
// people come in, which is never left bare.
export function cover(b, x1, z1, x2, z2, { y = 0, l, per = 24, gap = 1.45, most = 12, edge = true, sure = false } = {}) {
  // Some of it stays open and some is full, see Build.lies.
  const { q } = b, w = x2 - x1, d = z2 - z1, I = Math.ceil(w / 4), K = Math.ceil(d / 4)
  let sum = 0
  for (let i = 0; i < I; i++) for (let k = 0; k < K; k++) sum += sure ? 1 : b.lies(x1 + (i + .5) * w / I, z1 + (k + .5) * d / K, y)
  const n = Math.round(Math.min(most * 1.3, w * d / per) * sum / (I * K) + q() * .6 - .3)
  let put = 0
  for (let i = 0; i < n * 14 && put < n; i++) {
    const [w, d, h, draw] = PROPS[weigh(q, l)], t = q() < .5, a = t ? d : w, c = t ? w : d
    if (a > x2 - x1 || c > z2 - z1) continue
    let x = between(q, x1 + a / 2, x2 - a / 2), z = between(q, z1 + c / 2, z2 - c / 2)
    // Either right at the wall, or with room to pass.
    if (edge) {
      if (x - a / 2 - x1 < gap) x = x1 + a / 2 + .06; else if (x2 - x - a / 2 < gap) x = x2 - a / 2 - .06
      if (z - c / 2 - z1 < gap) z = z1 + c / 2 + .06; else if (z2 - z - c / 2 < gap) z = z2 - c / 2 - .06
    }
    x = Math.round(x * 20) / 20; z = Math.round(z * 20) / 20
    if (!sure && q() * b.full * 1.7 >= b.lies(x, z, y)) continue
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
  store: [['shelf', 5], ['crates', 3], ['pallets', 2], ['barrels', 1]], shop: [['bench', 4], ['shelf', 2], ['lockers', 2], ['fuse', 1]], power: [['fuse', 4], ['machine', 3], ['barrels', 1]], lockers: [['lockers', 6], ['seats', 3]], office: [['desk', 4], ['shelf', 3], ['lockers', 1]], wait: [['seats', 5], ['desk', 1], ['shelf', 1]],
  crypt: [['tomb', 5], ['shelf', 1]], kitchen: [['stove', 4], ['shelf', 2], ['wardrobe', 1]], living: [['sofa', 4], ['books', 3], ['wardrobe', 1]], bedroom: [['bed', 4], ['wardrobe', 3], ['books', 1]], study: [['books', 5], ['desk', 2], ['sofa', 1]]
}
const ISLE = { pumps: ['pump', 'boiler'], control: ['console'], bunks: ['table'], mess: ['table'], store: ['crates', 'pallets'], shop: ['machine', 'reel'], power: ['machine', 'boiler'], lockers: ['seats'], office: ['desk', 'table'], wait: ['seats'], crypt: ['tomb'], kitchen: ['dining'], living: ['dining', 'sofa'], bedroom: ['bed'], study: ['dining'] }
export function furnish(b, x1, z1, x2, z2, y, kind) {
  const { q } = b, w = x2 - x1, d = z2 - z1, n = Math.max(1, Math.round((w + d) / 4.2))
  let put = 0
  for (let i = 0; i < n * 7 && put < n; i++) {
    const [l, deep, h, draw] = PROPS[weigh(q, ROOMS[kind])], side = q() * 4 | 0, t = side > 1
    if (deep > 1.3 && Math.min(w, d) < 5) continue
    if (l + .2 > (t ? d : w)) continue
    const a = t ? between(q, z1 + l / 2 + .05, z2 - l / 2 - .05) : between(q, x1 + l / 2 + .05, x2 - l / 2 - .05), k = deep / 2 + .04
    const x = t ? side === 2 ? x1 + k : x2 - k : a, z = t ? a : side === 0 ? z1 + k : z2 - k, hw = (t ? deep : l) / 2, hd = (t ? l : deep) / 2
    if (!b.free(x - hw, z - hd, x + hw, z + hd, y + .1, y + h, 1, true)) continue
    draw(b, q, x, y, z, t, side === 0 || side === 2 ? 1 : -1)
    b.take(x - hw, z - hd, x + hw, z + hd, y, y + h)
    put++
  }
  if (Math.min(w, d) > 5.6) {
    const [l, deep, h, draw] = PROPS[pick(q, ISLE[kind])], t = d > w, hw = (t ? deep : l) / 2, hd = (t ? l : deep) / 2, x = (x1 + x2) / 2 + between(q, -.4, .4), z = (z1 + z2) / 2 + between(q, -.4, .4)
    if (w - hw * 2 > 3.4 && d - hd * 2 > 3.4 && b.free(x - hw, z - hd, x + hw, z + hd, y + .1, y + h, 1.2, true)) { draw(b, q, x, y, z, t); b.take(x - hw, z - hd, x + hw, z + hd, y, y + h) }
  }
}
