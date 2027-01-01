// A cube of cubes. Every room is as large as the next one and has a hatch in the
// middle of each side, and nobody knows which of them is a trap: but there are
// numbers at the hatches, and where one of the three is a prime, it is one. When a
// round is over the rooms move, and what was behind is not there any more. They
// do not come through the hatches: they drop from above, or push up the floor.
import { Build, DARK } from './build.js'
import { Keep, between, pick, shuffle, from, other, step } from './keep.js'

// S: from room to room, W: how wide one is inside, H: how high, U: from one
// storey to the other.
const S = 12, ROOMS = 21, W = 10.4, H = 4.2, U = 5.6, G = (S - W) / 2
export const CUBES = {
  colors: { name: 'Painted cube', inks: ['#c8372c', '#2f6fd0', '#2f9a55', '#d99a26', '#7d4cc0', '#d8dedc', '#1f9a9c'], traps: ['wire', 'fire', 'pit', 'spikes', 'wires', 'blades', 'steam', 'hush'], safe: ['plain', 'plain', 'posts', 'dark', 'walls', 'blocks', 'stage', 'bars'] },
  embers: { name: 'Red cube', inks: ['#c8372c', '#d2691e', '#a3202a', '#d99a26', '#8c1f4a'], traps: ['fire', 'fire', 'pit', 'spikes', 'wire', 'steam', 'hush'], safe: ['plain', 'dark', 'posts', 'dark', 'walls', 'stage', 'bars'] },
  white: { name: 'White cube', inks: ['#dfe6e6', '#cfdbe4', '#e2ddd0', '#b9d8e4', '#d3e2d2'], traps: ['wire', 'wires', 'spikes', 'blades', 'pit', 'blades', 'hush', 'hush'], safe: ['plain', 'plain', 'plain', 'walls', 'posts', 'blocks'] }
}
const tone = (c, t, k = '#2a2f33') => `#${[1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - t) + parseInt(k.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`
const prime = n => { for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true }
const number = (q, yes) => { for (;;) { const n = 100 + (q() * 899 | 0); if (prime(n) === yes) return n } }

// Through all three directions, no room twice, and not up and down at once.
function wander(r, GX, GZ) {
  const used = new Set(), way = [], key = (i, j, l) => i + j * GX + l * GX * GZ
  let tries = 0
  const go = (i, j, l, by) => {
    if (i < 0 || j < 0 || i >= GX || j >= GZ || l < 0 || l > 1 || used.has(key(i, j, l)) || ++tries > 3000) return false
    used.add(key(i, j, l)); way.push([i, j, l, ''])
    if (way.length === ROOMS) return true
    const at = way.length - 1
    for (const f of shuffle(r, ['e', 'w', 'n', 's', ...by === 'u' ? [] : ['u', 'u']])) { const [x, z] = step[f] || [0, 0]; way[at][3] = f; if (go(i + x, j + z, f === 'u' ? 1 - l : l, f)) return true }
    used.delete(key(i, j, l)); way.pop()
    return false
  }
  return go(r() * GX | 0, r() * GZ | 0, r() * 2 | 0, '') ? way : null
}

export function cube(r, q, kind) {
  const b = new Build(r, q), k = new Keep(b), P = { ...CUBES[kind], face: pick(r, FACES) }, [GX, GZ] = pick(r, [[4, 4], [4, 4], [5, 3], [3, 5], [5, 4], [4, 5]]), atX = i => (i - (GX - 1) / 2) * S, atZ = j => (j - (GZ - 1) / 2) * S
  let way = null
  while (!way) way = wander(r, GX, GZ)
  const cells = new Map(), key = (i, j, l) => `${i}/${j}/${l}`
  const fresh = (i, j, l, from, until) => { const c = { i, j, l, x: atX(i), z: atZ(j), y: l * U, from, until, sides: {} }; cells.set(key(i, j, l), c); return c }
  const rooms = way.map(([i, j, l], n) => Object.assign(fresh(i, j, l, n < 2 ? 0 : n, n + 1), { n }))
  // Rooms beside the way, as long as the one is there that leads to them.
  rooms.forEach((c, n) => { for (const f of shuffle(r, ['e', 'w', 'n', 's'])) { const [x, z] = step[f], i = c.i + x, j = c.j + z; if (c.had || i < 0 || j < 0 || i >= GX || j >= GZ || cells.has(key(i, j, c.l)) || r() < .15) continue; c.had = true; link(c, Object.assign(fresh(i, j, c.l, c.from, c.until), { n, side: true }), f, [[c.from, c.until]]) } })
  way.forEach(([, , , f], n) => { if (n < ROOMS - 1) link(rooms[n], rooms[n + 1], f, [[n ? n + 1 : 0, n + 1]]) })
  // What is in which: one after the other until all of them were there.
  let traps = [], safe = [], ink = ''
  for (const c of cells.values()) {
    const bad = c.n > 0 && c.n < ROOMS - 1 && r() < (c.side ? .35 : .5)
    if (!traps.length) traps = shuffle(r, P.traps)
    if (!safe.length) safe = shuffle(r, P.safe)
    c.what = bad ? traps.pop() : c.n ? safe.pop() : 'plain'
    c.hatch = Object.values(c.sides).find(s => s.up)
    if (c.what === 'pit' && (c.l || c.hatch)) c.what = 'wire'
    if (c.hatch && /^(posts|walls|spikes|hush|fire|steam|blocks|stage)$/.test(c.what)) c.what = bad ? 'wire' : 'plain'
    c.ink = ink = pick(r, P.inks.filter(i => i !== ink))
    c.sum = [0, 1, 2].map(i => number(q, bad && i === 0)); if (bad) c.sum = shuffle(q, c.sum)
  }
  // The next one of the way is the last of each round: see newest() in stage.js.
  for (const c of [...cells.values()].sort((a, d) => !!d.side - !!a.side)) room(k, c, P, r, q, cells.get(key(c.i, c.j, 1 - c.l)))
  const last = ['boss', 'king', 'queen']
  return {
    b, ...k.parts, plan: {}, sea: -30, drowned: -5, long: GX * S / 2 + 1, wide: GZ * S / 2 + 1, levels: [0, U], least: 90, much: .6, inside: true, shifts: true, ends: 'Outside', middle: { name: 'Cube', x: 6, z: 6 }, warn: 'The rooms have moved: go on!',
    // Few of them, each of them on its own, and never quite quiet.
    pace: { gap: 1.7, most: .62, swift: 1.06 },
    foes: shuffle(r, ['spider', 'hulk', 'gasser']).concat('boss'), cast: { army: 0, pests: ['crawler', 'hound'], boss: pick(r, last), mix: { crawler: .3, hound: .08, spider: .3 } }, boss: pick(r, ['Who Built It', 'Number Zero', 'The One Inside'])
  }
}
// Two rooms that lead to each other, and when they do.
function link(a, c, f, when) {
  if (f !== 'u') { a.sides[f] = { to: c, when, out: true }; c.sides[other[f]] = { to: a, when }; return }
  const [low, high] = a.l ? [c, a] : [a, c]
  low.sides.u = { to: high, when, up: true, low: true }; high.sides.d = { to: low, when, up: true }
}

function room(k, c, P, r, q, twin) {
  const { b } = k, { x, y, z, ink, what } = c, o = { from: c.from, until: c.until }, h = S / 2, top = y + H, pit = what === 'pit' ? pits(r, x, z) : [], steel = '#3b4246'
  // Where the ladder is: the same place above and below.
  const lad = [x + 3, z - 3], hole = [lad[0] - .85, lad[1] - .8, lad[0] + .46, lad[1] + .8]
  k.region(x - h, z - h, x + h, z + h, y - 1, top + .9, o, [x, y, z])
  const up = c.sides.u, down = c.sides.d
  const seen = o => o && o.from <= c.until + 1 && o.until >= c.from - 1
  // Where they get in: out of the ceiling, or up through the floor.
  const spots = [...shuffle(r, [[-3, -3], [3, 3], [-3, 3], [3, -3]]), [0, 0]].filter(([u, v]) => !(c.hatch && u === 3 && v === -3) && !pit.some(([a, d, e, g]) => x + u > a - .9 && x + u < e + .9 && z + v > d - .9 && z + v < g + .9))
  const over = c.l || !seen(twin) ? spots.splice(0, 3) : [], under = !c.l || !seen(twin) ? spots.splice(0, over.length ? 1 : 3) : []
  if (over.length + under.length < 3 && !over.length) under.push(...spots.splice(0, 3 - under.length))
  const V = .72, vents = over.map(([u, v]) => [x + u - V, z + v - V, x + u + V, z + v + V])

  // ---- floor and ceiling
  const ground = tone(ink, .62, '#6d7478')
  b.slab(x - h, z - h, x + h, z + h, y, .3, 'plate', ground, [...pit, ...down ? [hole] : []])
  b.slab(x - h, z - h, x + h, z + h, top + .3, .3, 'panel', tone(ink, .55), [...vents, ...up ? [hole] : []])
  b.box(x - h, y + U - .3, z - h, x + h, y + U, z + h, 'dark', '#15181a', { lid: true })
  if (!c.l) { b.solids.pop(); b.looks.pop(); if (!twin) b.box(x - h, U - .3, z - h, x + h, U - .05, z + h, 'dark', '#15181a') }
  for (const [a, d, e, g] of vents) { for (const [p, s, t, w] of [[a - .1, d - .1, e + .1, d], [a - .1, g, e + .1, g + .1], [a - .1, d, a, g], [e, d, e + .1, g]]) { b.look(p, top, s, t, y + U - .3, w, 'dark', '#101314'); b.look(p, top - .05, s, t, top + .02, w, 'steel', steel) } }
  for (const [u, v] of over) k.drops(x + u, top - .45, z + v, y, { ...o, near: 2.6 })
  for (const [u, v] of under) { const X = x + u, Z = z + v; b.look(X - .8, y, Z - .8, X + .8, y + .012, Z + .8, 'dark', '#101314'); for (let i = 0; i < 5; i++) b.look(X - .78 + i * .34, y + .012, Z - .78, X - .58 + i * .34, y + .03, Z + .78, 'grate', '#8b9497'); k.rises(X, y, Z, { ...o, near: 2.6 }) }
  // Lines over the floor and the ceiling: nine squares, as on the walls.
  for (const u of [-W / 6, W / 6]) { b.look(x + u - .05, y, z - W / 2, x + u + .05, y + .008, z + W / 2, 'dark', '#1a1e20'); b.look(x - W / 2, y, z + u - .05, x + W / 2, y + .008, z + u + .05, 'dark', '#1a1e20') }
  const taken = (u, v) => vents.some(([a, d, e, g]) => x + u + 1.25 > a && x + u - 1.25 < e && z + v + 1.25 > d && z + v - 1.25 < g) || up && Math.abs(u - 3) < 1.9 && Math.abs(v + 3) < 1.9
  for (const u of [-3.45, 0, 3.45]) for (const v of [-3.45, 0, 3.45]) if (!taken(u, v)) { b.look(x + u - 1.2, top - .05, z + v - 1.2, x + u + 1.2, top, z + v + 1.2, 'steel', steel); b.look(x + u - 1, top - .065, z + v - 1, x + u + 1, top - .05, z + v + 1, 'glow', what === 'dark' ? '#16191a' : tone(ink, .35, '#ffffff')) }

  // ---- walls
  for (const f of ['n', 's', 'w', 'e']) side(k, c, f, r, P.face)
  if (up) {
    b.ladder(lad[0], lad[1], 'e', y, y + U)
    // Shut above and below as long as the other one is not there.
    b.gate({ when: up.when, late: 2 }, g => { g.box(hole[0], top, hole[1], hole[2], top + .25, hole[3], 'steel', '#8f989c'); g.look(hole[0] + .2, top - .04, hole[1] + .2, hole[2] - .2, top, hole[3] - .2, 'hazard'); g.box(hole[0], y + U - .25, hole[1], hole[2], y + U, hole[3], 'steel', '#8f989c'); g.look(hole[0] + .2, y + U, hole[1] + .2, hole[2] - .2, y + U + .02, hole[3] - .2, 'hazard') })
    for (const [p, s, t, w] of [[hole[0] - .1, hole[1] - .1, hole[2] + .1, hole[1]], [hole[0] - .1, hole[3], hole[2] + .1, hole[3] + .1], [hole[0] - .1, hole[1], hole[0], hole[3]], [hole[2], hole[1], hole[2] + .1, hole[3]]]) b.look(p, top - .03, s, t, y + U + .02, w, 'steel', '#2b3033')
  }
  for (const [a, d, e, g] of pit) { b.look(a, -7, d, e, -6.8, g, 'dark', '#050607'); for (const [y1, y2, t] of [[-2, -.3, '#4a5055'], [-3.8, -2, '#23282b'], [-7, -3.8, '#0d1011']]) for (const [p, s, u, v] of [[a - .1, d - .1, e + .1, d], [a - .1, g, e + .1, g + .1], [a - .1, d, a, g], [e, d, e + .1, g]]) b.look(p, y1, s, u, y2, v, 'panel', t); b.take(a, d, e, g, y - 1, y + 3) }
  INSIDE[what]?.(b, k, c, o, r)
  b.lamp(x + (over.some(([u, v]) => !u && !v) ? 1.7 : 0), top - .05, z, what === 'dark' ? .22 : 1.9)
}

// One wall: nine squares that shine, with lines in front of them, and a hatch in
// the middle whether it leads anywhere or not.
function side(k, c, f, r, face) {
  const { b } = k, { x, y, z, ink, what } = c, s = c.sides[f], h = S / 2, on = from(f, x, z, h, h), w = .85, t = 2.3, out = c.n === ROOMS - 1 && !c.side && !s && (!c.out || c.out === f) && !!(c.out = f)
  const put = (u1, y1, v1, u2, y2, v2, m, i, how = 'look') => { const [a, e, d, g] = on(u1, v1, u2, v2); b[how](a, y + y1, e, d, y + y2, g, m, i) }
  const steel = '#33393d', glow = what === 'dark' ? '#1b1f21' : tone(ink, .16, '#ffffff'), rim = what === 'dark' ? '#171b1d' : tone(ink, .14), deep = what === 'dark' ? '#121516' : tone(ink, .3)
  if (s) { put(-h, 0, 0, -w, H, G, 'dark', '#22272a', 'box'); put(w, 0, 0, h, H, G, 'dark', '#22272a', 'box'); put(-w, t, 0, w, H, G, 'dark', '#22272a', 'box') } else put(-h, 0, 0, h, H, G, 'dark', '#22272a', 'box')
  const a = W / 6, rows = [[.08, 1.18], [1.3, 2.9], [3.02, 4.12]]
  for (const i of [-1, 0, 1]) rows.forEach(([y1, y2], j) => {
    if (!i && j < 2) return
    const u = i * a * 2, m = (y1 + y2) / 2, n = (y2 - y1) / 2, e = a - .1
    put(u - e, y1, G, u + e, y2, G + .02, 'glow', rim); put(u - e + .09, y1 + .09, G + .02, u + e - .09, y2 - .09, G + .03, 'glow', glow)
    // What is in front of the light: a smaller square, and lines to it.
    if (face !== 'nine') { FACE[face](put, u, m, e, n, steel, deep, j); return }
    put(u - e * .5, m - n * .5, G + .03, u + e * .5, m + n * .5, G + .05, 'steel', steel); put(u - e * .38, m - n * .36, G + .05, u + e * .38, m + n * .36, G + .065, 'glow', deep)
    put(u - .03, y1, G + .03, u + .03, y2, G + .045, 'steel', steel); if (i) put(u - e, m - .03, G + .03, u + e, m + .03, G + .045, 'steel', steel)
  })
  for (const u of [-a * 3, -a, a, a * 3]) put(u - .1, 0, G, u + .1, H, G + .09, 'steel', steel)
  for (const v of [0, 1.18, 2.9, 4.1]) { put(-W / 2, v, G, -a, v + .12, G + .08, 'steel', steel); put(a, v, G, W / 2, v + .12, G + .08, 'steel', steel); if (v > 2) put(-a, v, G, a, v + .12, G + .08, 'steel', steel) }
  for (const s of [-1, 1]) put(s > 0 ? w : -a, 0, G, s > 0 ? a : -w, 2.9, G + .03, 'panel', tone(ink, .5))
  // ---- the hatch
  for (const s of [-1, 1]) put(s > 0 ? w : -w - .22, 0, G, s > 0 ? w + .22 : -w, t + .22, G + .16, 'steel', '#6a7478')
  put(-w, t, G, w, t + .22, G + .16, 'steel', '#6a7478'); put(-w, t + .25, G, w, 2.9, G + .03, 'panel', tone(ink, .5))
  const plate = (v, back, inkOf, i) => { const d = back ? .01 : 0; put(-w, 0, v, w, t, v + .1, 'steel', inkOf, i); put(-.62, .3, v + .1 + d, .62, 1.9, v + .14, 'panel', tone(ink, .35)); put(-.42, .55, v + .14, .42, 1.65, v + .165, 'steel', '#4b5357'); put(-.07, .75, v + .165, .07, 1.45, v + .23, 'steel', '#c3c9cb'); put(-.3, 1.05, v + .165, .3, 1.17, v + .24, 'steel', '#c3c9cb') }
  if (out) { put(-w, 0, G, w, t, G + .05, 'glow', '#f4faff'); const [A, , , C] = on(0, G + 1.1, 0, G + 1.1); k.out(A, y, C, 1.7, 'Out of the cube'); return }
  if (!s) { plate(G - .02, 0, '#7f888c', 'look'); put(-.5, t + .06, G + .16, .5, t + .15, G + .19, 'glow', '#7a1512'); return }
  put(-.5, t + .06, G + .16, .5, t + .15, G + .19, 'glow', '#9fe8c4')
  const [q1, q2, q3, q4] = on(-w, 0, w, G + 1.6); b.take(q1, q2, q3, q4, y, y + 3, 'way')
  // The numbers of the room behind it.
  const [X, Z] = on(0, G + .16, 0, G + .16); b.sign({ x: X, y: y + 2.72, z: Z, face: other[f], w: 1.5, h: .34, text: s.to.sum.join(' '), bg: '#15191b' })
  // Each side has half of it: one that is shut for good, and one that rises for who is near.
  b.gate({ when: s.when, late: 1.5 }, () => { plate(G - .14, 0, '#8d3a33', 'box') })
  if (s.out) { const [p, , , e] = on(0, 0, 0, 0); b.door(p, e, f === 'n' || f === 's' ? 'x' : 'z', w * 2, t - .12, () => { put(-w + .02, 0, -.1, w - .02, t, .1, 'steel', '#9aa3a7', 'box'); for (const v of [-.14, .1]) { put(-.55, .4, v, .55, 1.8, v + .04, 'hazard', '#ffffff') } }, 1.5, y) }
}
// What is in front of the light in each square of a wall: the same all through one cube.
const FACES = ['nine', 'nine', 'bars', 'cross', 'dots']
const FACE = {
  bars(put, u, m, e, n, steel) { for (let i = -2; i <= 2; i++) put(u + i * e * .36 - .045, m - n, G + .03, u + i * e * .36 + .045, m + n, G + .06, 'steel', steel) },
  cross(put, u, m, e, n, steel, deep) { for (let i = -5; i <= 5; i++) for (const s of [-1, 1]) put(u + i / 6 * e - .12, m + s * i / 6 * n - .07, G + .03, u + i / 6 * e + .12, m + s * i / 6 * n + .07, G + .05, 'steel', steel); put(u - .2, m - .2, G + .05, u + .2, m + .2, G + .08, 'glow', deep) },
  dots(put, u, m, e, n, steel, deep) { for (const i of [-.6, 0, .6]) for (const j of [-.55, .55]) { put(u + i * e - .13, m + j * n - .13, G + .03, u + i * e + .13, m + j * n + .13, G + .055, 'steel', steel); put(u + i * e - .07, m + j * n - .07, G + .055, u + i * e + .07, m + j * n + .07, G + .07, 'glow', deep) } }
}
function pits(r, x, z) {
  // Around the middle, or in the corners: the ways along the walls stay.
  if (r() < .45) return [[x - 2.2, z - 2.2, x + 2.2, z + 2.2]]
  return [[-1, -1], [1, 1], [-1, 1], [1, -1]].slice(0, 2 + (r() * 2 | 0)).map(([s, t]) => [x + s * 2.5 - 1.15, z + t * 2.5 - 1.15, x + s * 2.5 + 1.15, z + t * 2.5 + 1.15])
}
// A wire from wall to wall that goes through the room, low enough to jump over.
function wire(b, k, c, o, axis, every, phase) {
  const { x, y, z } = c, w = W / 2
  k.sweep(x - w, z - w, x + w, z + w, y, axis, { ...o, every, on: every, back: true, phase, deep: .17, high: .5, dmg: 18, as: 'wire' }, g => {
    for (const v of [.3, .46]) axis === 'x' ? g.look(x - .018, y + v, z - w, x + .018, y + v + .036, z + w, 'glow', '#ff5b48') : g.look(x - w, y + v, z - .018, x + w, y + v + .036, z + .018, 'glow', '#ff5b48')
    for (const s of [-1, 1]) axis === 'x' ? g.look(x - .09, y, z + s * (w - .09) - .09, x + .09, y + .7, z + s * (w - .09) + .09, 'hazard') : g.look(x + s * (w - .09) - .09, y, z - .09, x + s * (w - .09) + .09, y + .7, z + .09, 'hazard')
  })
}
// Spikes under each half of the floor. o: when.
function teeth(b, k, c, r, o) {
  const { x, y, z } = c, across = r() < .5
  for (const s of [-1, 1]) {
    const a = across ? [x + Math.min(s * .4, s * 3.9), z - 3.9, x + Math.max(s * .4, s * 3.9), z + 3.9] : [x - 3.9, z + Math.min(s * .4, s * 3.9), x + 3.9, z + Math.max(s * .4, s * 3.9)], [x1, z1, x2, z2] = b.area(...a), h = { x1, z1, x2, z2, y, phase: s > 0 ? 0 : o.every / 2, as: 'spikes', ...o }
    for (let u = a[0] + .5; u < a[2]; u += 1.16) for (let v = a[1] + .5; v < a[3]; v += 1.16) b.look(u - .11, y, v - .11, u + .11, y + .015, v + .11, 'dark', '#0c0e0f')
    b.gate({ trap: h }, g => { for (let u = a[0] + .5; u < a[2]; u += 1.16) for (let v = a[1] + .5; v < a[3]; v += 1.16) g.tube(u, y, v, u, y + 1.15, v, .055, 'steel', '#cdd3d5', { sides: 5, r2: .006, cap: false }) })
    k.traps.push(h)
  }
}
const INSIDE = {
  // Blades on long arms, each in a lane of its own.
  blades(b, k, c, o, r) {
    const { x, y, z } = c, every = between(r, 3.6, 4.8)
    for (const [i, s] of [-2.6, 0, 2.6].entries()) k.sweep(x + s - .5, z - 3.6, x + s + .5, z + 3.6, y, 'z', { ...o, every, on: every, back: true, phase: i * every * .3, deep: .5, high: 2, dmg: 26, as: 'blade' }, g => {
      g.look(x + s - .04, y + .35, z - .75, x + s + .04, y + .6, z + .75, 'steel', '#e4ecee'); g.look(x + s - .07, y + .6, z - .6, x + s + .07, y + 1, z + .6, 'steel', '#8f999d'); g.look(x + s - .05, y + 1, z - .07, x + s + .05, y + H, z + .07, 'steel', '#3b4246'); g.look(x + s - .09, y + .98, z - .2, x + s + .09, y + 1.25, z + .2, 'hazard', '#ffffff')
    })
    for (const s of [-2.6, 0, 2.6]) b.look(x + s - .09, y + .01, z - 4, x + s + .09, y + .02, z + 4, 'dark', '#0c0e0f')
  },
  // Steam out of the floor, in a ring that goes around.
  steam(b, k, c, o, r) { const { x, y, z } = c, every = between(r, 5, 7), l = [[-2.7, -2.7], [0, -2.7], [2.7, -2.7], [2.7, 0], [2.7, 2.7], [0, 2.7], [-2.7, 2.7], [-2.7, 0]]; l.forEach(([u, v], i) => { b.look(x + u - .8, y + .005, z + v - .8, x + u + .8, y + .03, z + v + .8, 'grate', '#8b9497'); k.steam(x + u - .9, z + v - .9, x + u + .9, z + v + .9, y, { ...o, every, on: 1.5, phase: i * every / 8, dmg: 12 }) }) },
  // Blocks that shine, to stand behind and to get up on.
  blocks(b, k, c) { const { x, y, z, ink } = c; for (const [u, v, h] of shuffle(b.r, [[-1.7, -1.7, 1.1], [1.7, 1.7, 1.1], [-1.7, 1.7, .6], [1.7, -1.7, 1.6], [0, 0, 1.1]]).slice(0, 3)) if (b.free(x + u - .7, z + v - .7, x + u + .7, z + v + .7, y, y + 2)) { b.box(x + u - .6, y, z + v - .6, x + u + .6, y + h, z + v + .6, 'steel', '#3b4246'); b.look(x + u - .5, y + h, z + v - .5, x + u + .5, y + h + .02, z + v + .5, 'glow', tone(ink, .2, '#ffffff')); b.look(x + u - .62, y + .2, z + v - .5, x + u + .62, y + h - .15, z + v + .5, 'glow', tone(ink, .25)); b.take(x + u - .6, z + v - .6, x + u + .6, z + v + .6, y, y + 2) } },
  // The middle is higher.
  stage(b, k, c) { const { x, y, z, ink } = c, w = 2.45; if (!b.free(x - w, z - w, x + w, z + w, y, y + 2)) return; b.box(x - w, y, z - w, x + w, y + .42, z + w, 'plate', tone(ink, .5)); b.box(x - 1.4, y + .42, z - 1.4, x + 1.4, y + .84, z + 1.4, 'plate', tone(ink, .4)); b.look(x - w - .02, y + .3, z - w - .02, x + w + .02, y + .36, z + w + .02, 'glow', tone(ink, .2, '#ffffff')) },
  // Bars across the room: they see one, and one sees them.
  bars(b, k, c) { const { x, y, z } = c, t = b.r() < .5; for (const s of [-1, 1]) for (let u = -3.6; u <= 3.7; u += .36) { if (Math.abs(u) < 1.5) continue; const X = t ? x + s * 1.9 : x + u, Z = t ? z + u : z + s * 1.9; if (b.free(X - .3, Z - .3, X + .3, Z + .3, y, y + 2)) b.box(X - .04, y, Z - .04, X + .04, y + H, Z + .04, 'steel', '#4b5357') } },
  wire(b, k, c, o, r) { wire(b, k, c, o, r() < .5 ? 'x' : 'z', between(r, 7, 9), r() * 7) },
  wires(b, k, c, o, r) { const e = between(r, 9, 11); wire(b, k, c, o, 'x', e, 0); wire(b, k, c, o, 'z', e, e * .25) },
  // Fire out of the floor, first here and then there.
  fire(b, k, c, o, r) { const { x, y, z } = c, every = between(r, 4.5, 6), a = 1.5; for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) if ((i + j) % 2 === 0 && (i || j)) k.trap(x + i * 2.6 - a * .7, z + j * 2.6 - a * .7, x + i * 2.6 + a * .7, z + j * 2.6 + a * .7, y, { ...o, every, on: 1.7, phase: ((i + 1) * 2 + j + 1) * every / 8 }) },
  // Out of the floor, in one half of the room and then in the other.
  spikes(b, k, c, o, r) { teeth(b, k, c, r, { ...o, every: between(r, 6, 8), on: 1.3, dmg: 24 }) },
  // Here they sleep, until somebody makes a noise: under whoever fires.
  hush(b, k, c, o, r) {
    const { x, y, z } = c; teeth(b, k, c, r, { ...o, every: 9, on: 1.1, dmg: 15, ears: true, heard: -99 })
    for (const [f, u, v] of [['s', 0, -1], ['n', 0, 1], ['e', -1, 0], ['w', 1, 0]]) { const e = W / 2 - .12; for (const s of [-1, 1]) b.sign({ x: x + u * e + Math.abs(v) * s * 3.45, y: y + 2.1, z: z + v * e + Math.abs(u) * s * 3.45, face: f, w: 1.5, h: .5, text: 'SILENCE', bg: '#7a1512' }) }
  },
  posts(b, k, c) { const { x, y, z, ink } = c; for (const s of [-1, 1]) for (const t of [-1, 1]) { const u = x + s * 1.75, v = z + t * 1.75; if (!b.free(u - .4, v - .4, u + .4, v + .4, y, y + 2)) continue; b.box(u - .32, y, v - .32, u + .32, y + H, v + .32, 'dark', '#22272a'); for (const h of [.5, 1.9, 3.3]) b.look(u - .35, y + h, v - .35, u + .35, y + h + .5, v + .35, 'glow', tone(ink, .15, '#ffffff')) } },
  walls(b, k, c) { const { x, y, z, ink } = c, put = (u1, v1, u2, v2) => { if (b.free(x + u1, z + v1, x + u2, z + v2, y, y + 2)) { b.box(x + u1, y, z + v1, x + u2, y + H, z + v2, 'dark', '#22272a'); b.look(x + u1 - .02, y + 1.3, z + v1 - .02, x + u2 + .02, y + 2.7, z + v2 + .02, 'glow', tone(ink, .2, '#ffffff')) } }; put(-.1, 1.4, .1, 3.2); put(-.1, -3.2, .1, -1.4); put(1.4, -.1, 3.2, .1); put(-3.2, -.1, -1.4, .1) },
  dark(b, k, c) { const { x, y, z } = c; b.look(x - .25, y + 3.3, z - W / 2 + .05, x + .25, y + 3.4, z - W / 2 + .12, 'glow', '#ff3a2a') }
}
