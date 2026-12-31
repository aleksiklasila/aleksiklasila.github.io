// Rooms that all look the same, and none of them is. Every round is a room: get
// through it, and the hatch to the next one opens and shuts behind. Behind the
// twentieth is the outer wall.
import { Build, DARK } from './build.js'
import { Keep, between, pick, shuffle, snake, from, terrace, other } from './keep.js'
import { cover } from './props.js'

const S = 14, GRID = 5, ROOMS = 20, W = 12.4, H = 4.2, G = (S - W) / 2
export const CUBES = {
  painted: { name: 'Painted cube', wall: 'panel', floor: ['plate', '#8f9698'], inks: ['#b2564a', '#4b78a4', '#5c9468', '#c49a4a', '#8a6aa4', '#c7cac6'], rooms: ['pillars', 'fire', 'pit', 'steps', 'maze', 'dark', 'rain', 'cover'] },
  rusted: { name: 'Rusted cube', wall: 'rust', floor: ['grate', '#d8cfc6'], inks: ['#a4705a', '#8a7a70', '#9c8456', '#77807f'], rooms: ['fire', 'pit', 'fire', 'maze', 'pit', 'dark', 'steps', 'rain'] },
  white: { name: 'White cube', wall: 'panel', floor: ['concrete', '#c9ccca'], inks: ['#d5d9d8', '#c3ccd2', '#d8d3c6'], rooms: ['cover', 'maze', 'pillars', 'steps', 'rain', 'fire', 'dark', 'pit'] }
}

export function cube(r, q, kind) {
  const b = new Build(r, q), k = new Keep(b), P = CUBES[kind], at = i => (i - (GRID - 1) / 2) * S, rim = ([i, j]) => !i || !j || i === GRID - 1 || j === GRID - 1
  let way
  do way = snake(r, GRID, GRID, ROOMS); while (!way || !rim(way.at(-1)))
  let bag = [], ink = ''
  way.forEach(([i, j, on], n) => {
    const x = at(i), z = at(j), came = n ? other[way[n - 1][2]] : '', o = { from: n ? n + 1 : 0, until: n + 1 }, end = n === ROOMS - 1, big = n % 5 === 4
    if (!bag.length) bag = shuffle(r, P.rooms)
    const what = !n ? 'cover' : big ? pick(r, ['pillars', 'cover', 'steps']) : bag.pop()
    ink = pick(r, P.inks.filter(c => c !== ink))
    // The side with the way out, at the end.
    const out = end ? [['w', i === 0], ['e', i === GRID - 1], ['n', j === 0], ['s', j === GRID - 1]].find(([f, y]) => y && f !== came)?.[0] || '' : ''
    k.region(x - S / 2, z - S / 2, x + S / 2, z + S / 2, -1, H + 1, o, [x, 0, z])
    const pit = what === 'pit' ? pits(r, x, z) : []
    b.slab(x - S / 2, z - S / 2, x + S / 2, z + S / 2, 0, .4, P.floor[0], P.floor[1], pit)
    for (const [a, c, d, e] of pit) { b.look(a, -7, c, d, -6.8, e, 'dark', '#0b0d0e'); for (const [y1, y2, tone] of [[-2, -.4, '#4a5055'], [-3.8, -2, '#2b3034'], [-7, -3.8, '#14171a']]) for (const [p, q, u, v] of [[a - .1, c - .1, d + .1, c], [a - .1, e, d + .1, e + .1], [a - .1, c, a, e], [d, c, d + .1, e]]) b.look(p, y1, q, u, y2, v, P.wall, tone); b.look(a - .12, -.01, c - .12, d + .12, .02, c, 'hazard'); b.look(a - .12, -.01, e, d + .12, .02, e + .12, 'hazard'); b.look(a - .12, -.01, c, a, .02, e, 'hazard'); b.look(d, -.01, c, d + .12, .02, e, 'hazard'); b.take(a, c, d, e, -1, 3) }
    b.box(x - S / 2, H, z - S / 2, x + S / 2, H + .4, z + S / 2, P.wall, ink)
    for (const f of ['n', 's', 'w', 'e']) side(k, f, x, z, P, ink, f === came || f === on && !end ? 'way' : f === out ? 'out' : 'hatch', what, o, pick(r, [[-3, 3], [-4, 1], [-1, 4], [-2, 2], [-4, 0, 4]]))
    if (!end) gate(k, on, x, z, n)
    INSIDE[what]?.(b, k, x, z, P, r, o, ink)
    b.sign({ x: x + 2.4, y: 2.9, z: z - W / 2, face: 's', w: 1.5, h: .4, text: `${100 + (q() * 899 | 0)} ${100 + (q() * 899 | 0)} ${100 + (q() * 899 | 0)}`, bg: '#23282b' })
    if (what !== 'dark') b.lamp(x, H - .02, z, 2.6); else b.lamp(x, H - .02, z, .45)
  })
  const L = GRID * S / 2 + 1
  return { b, ...k.parts, plan: {}, sea: -30, drowned: -5, long: L, wide: L, levels: [0], least: 75, much: .7, inside: true, middle: { name: 'Cube', x: 6, z: 6 }, warn: 'The room is shut: go on!', foes: shuffle(r, ['spider', 'hulk', 'spitter']).concat('boss').sort((a, c) => (c === 'spider') - (a === 'spider') || (a === 'boss') - (c === 'boss')), cast: { army: .15, pests: ['crawler', 'raptor'], boss: 'boss', mix: { crawler: .2, raptor: .1 } }, boss: pick(r, ['The First Subject', 'Number Zero']) }
}

// One wall, with a hatch in it. way: to the next room, hatch: they come out
// of it, out: the daylight at the end.
function side(k, f, x, z, P, c, how, what, o, hatches) {
  const { b } = k, on = from(f, x, z, S / 2, S / 2), h = S / 2, put = (u1, y1, v1, u2, y2, v2, m = P.wall, ink = c, how2 = 'box') => { const [a, e, d, g] = on(u1, v1, u2, v2); b[how2](a, y1, e, d, y2, g, m, ink) }
  // The way is in the middle, as in all of them.
  const holes = how === 'hatch' ? hatches : [0], w = how === 'way' ? 1.2 : .9, t = 2.45
  if (how === 'out') { put(-h, 0, 0, h, H, G); put(-2.4, .3, G - .02, 2.4, 3.6, G + .06, 'glow', '#eaf4ff', 'look'); put(-2.6, .1, G - .04, 2.6, .3, G + .12, 'hazard', '#ffffff', 'look'); return }
  let at = -h
  for (const u of holes) {
    put(at, 0, 0, u - w, H, G); put(u - w, t, 0, u + w, H, G)
    if (how === 'hatch') put(u - w, 0, -.05, u + w, t, .06, 'dark', '#0d1012')
    put(u - w - .2, 0, G, u - w, t + .2, G + .1, 'steel', DARK, 'look'); put(u + w, 0, G, u + w + .2, t + .2, G + .1, 'steel', DARK, 'look'); put(u - w, t, G, u + w, t + .2, G + .1, 'steel', DARK, 'look')
    if (how === 'hatch') { const [a, , , d] = on(u, .42, u, .42), [a2, , , d2] = on(u, G + 1, u, G + 1); k.comes([[a, 0, d], [a2, 0, d2]], { ...o, time: .8, near: 3.4 }) }
    const [p, e, g, i] = on(u - w - .2, 0, u + w + .2, G + 1.7); b.take(p, e, g, i, 0, 3, 'way')
    at = u + w
  }
  put(at, 0, 0, h, H, G)
  // Squares all over, each with a frame and a light behind smaller squares in it.
  const calm = `#${[1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * .72 + 60).toString(16).padStart(2, '0')).join('')}`
  for (const [p, q] of [[-4.9, -2.5], [2.5, 4.9]]) if (holes.every(v => v + w + .3 < p || v - w - .3 > q)) for (const [y1, y2] of [[.12, 1.5], [1.62, 3.02]]) {
    const u = (p + q) / 2, y = (y1 + y2) / 2, R = .42
    // Plates on plates, as each of them hides most of the one below.
    const plate = (r1, r2, n, m, i) => put(u - r1, y - r2, G, u + r1, y + r2, G + .02 + n * .012, m, i, 'look')
    plate((q - p) / 2 - .12, (y2 - y1) / 2 - .08, 0, 'steel', '#5b6164'); plate((q - p) / 2 - .2, (y2 - y1) / 2 - .16, 1, P.wall, c)
    plate(R + .07, R + .07, 2, 'steel', '#3a3f42'); plate(R, R, 3, 'glow', calm); plate(.27, .27, 4, 'steel', '#3a3f42'); plate(.21, .21, 5, 'glow', calm); plate(.11, .11, 6, 'steel', '#3a3f42')
  }
  for (const u of [-5, -2.4, 2.4, 5]) if (holes.every(v => Math.abs(u - v) > w + .3)) put(u - .04, 0, G, u + .04, H, G + .05, 'steel', DARK, 'look')
  put(-W / 2, 3.1, G, W / 2, 3.18, G + .05, 'steel', DARK, 'look')
}
function gate(k, f, x, z, n) {
  const on = from(f, x, z, S / 2, S / 2)
  k.b.gate({ open: n + 2, shut: n + 3 }, b => { const [a, c, d, e] = on(-1.2, -.18, 1.2, .18); b.box(a, 0, c, d, 2.45, e, 'steel', '#8f989c'); const [g, h, i, j] = on(-.45, -.24, .45, .24); b.look(g, .9, h, i, 1.7, j, 'hazard') })
}
function pits(r, x, z) {
  const a = between(r, 1.6, 2.2), c = r()
  // Around the middle, or four in the corners: the ways along the walls stay.
  if (c < .4) return [[x - 2.4, z - 2.4, x + 2.4, z + 2.4]]
  return [[-1, -1], [1, -1], [-1, 1], [1, 1]].slice(0, 2 + (r() * 3 | 0)).map(([s, t]) => { const u = x + s * 3, v = z + t * 3; return [u - a / 2 - .4, v - a / 2 - .4, u + a / 2 + .4, v + a / 2 + .4] })
}
const INSIDE = {
  cover(b, k, x, z) { cover(b, x - W / 2 + .2, z - W / 2 + .2, x + W / 2 - .2, z + W / 2 - .2, { l: [['crate', 3], ['crates', 2], ['block', 2], ['machine', 1]], per: 26, gap: 1.8, most: 5, edge: false }) },
  pillars(b, k, x, z, P, r, o, c) { for (const s of [-1, 1]) for (const t of [-1, 1]) { const u = x + s * 2.9, v = z + t * 2.9; b.box(u - .5, 0, v - .5, u + .5, H, v + .5, P.wall, c); for (const y of [.05, H - .25]) b.look(u - .56, y, v - .56, u + .56, y + .2, v + .56, 'steel', DARK) } },
  steps(b, k, x, z, P, r) { const f = pick(r, ['e', 'w', 'n', 's']), a = f === 'e' || f === 'w', p = a ? 2 : 2.4, d = a ? 2.4 : 2; terrace(b, x - p, z - d, x + p, z + d, 0, 1.35, f, 'plate', '#8b9496') },
  maze(b, k, x, z, P, r, o, c) {
    const put = (u1, v1, u2, v2) => { b.box(x + u1, 0, z + v1, x + u2, H, z + v2, P.wall, c) }, s = r() < .5 ? 1 : -1, t = r() < .5 ? 1 : -1
    put(Math.min(s * 2, s * 4.4), -.12 + t * 2.4, Math.max(s * 2, s * 4.4), .12 + t * 2.4); put(Math.min(-s * 2, -s * 4.4), -.12 - t * 2.4, Math.max(-s * 2, -s * 4.4), .12 - t * 2.4); put(-.12 + s * 2.2, -1.6, .12 + s * 2.2, 1.6); put(-.12 - s * 2.2, -1.6, .12 - s * 2.2, 1.6)
  },
  // Fire out of the floor, first here and then there.
  fire(b, k, x, z, P, r, o) { const n = r() < .5 ? 2 : 3, every = between(r, 4.5, 6), a = 2.4; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if ((i + j) % 2 === 0) { const u = x + (i - (n - 1) / 2) * 3.4, v = z + (j - (n - 1) / 2) * 3.4; k.trap(u - a / 2, v - a / 2, u + a / 2, v + a / 2, 0, { ...o, every, on: 1.7, phase: ((i * 2 + j) % 4) * every / 4 }) } },
  // Out of the ceiling as well.
  rain(b, k, x, z, P, r, o) { for (const [u, v] of shuffle(r, [[-2.6, -2.6], [2.6, 2.6], [-2.6, 2.6], [2.6, -2.6]]).slice(0, 3)) { const X = Math.round(x + u), Z = Math.round(z + v); b.look(X - .8, H - .06, Z - .8, X + .8, H + .01, Z + .8, 'dark', '#0b0d0e'); b.look(X - .9, H - .03, Z - .9, X + .9, H, Z + .9, 'hazard'); k.comes([[X, H - 1.9, Z], [X, 0, Z]], { ...o, time: .55, near: 2.4 }); b.take(X - 1.2, Z - 1.2, X + 1.2, Z + 1.2, 0, H) } INSIDE.dark(b, k, x, z) },
  dark(b, k, x, z) { cover(b, x - W / 2 + .2, z - W / 2 + .2, x + W / 2 - .2, z + W / 2 - .2, { l: [['crate', 2], ['block', 2]], per: 22, gap: 1.8, most: 5, edge: false }); b.look(x - .1, 2.6, z - W / 2 + .02, x + .1, 2.7, z - W / 2 + .06, 'glow', '#ff5a3a') }
}
