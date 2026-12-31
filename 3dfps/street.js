// A way through a city, block after block. Every round the next block opens,
// and the oldest is lost. The dead come out of doors and windows.
import { Build, DARK, YELLOW } from './build.js'
import { Keep, between, pick, shuffle, snake, from, terrace, other } from './keep.js'
import { cover, weigh } from './props.js'

const S = 18, GRID = 5, BLOCKS = 20
// walls, what the blocks are, and what stands around.
export const STREETS = {
  town: { name: 'Old town', walls: [['brick', '#a8755f'], ['brick', '#b59a80'], ['planks', '#93897a'], ['brick', '#8d6a62']], ground: ['gravel', '#8d8a84'], blocks: [['road', 5], ['square', 3], ['park', 3], ['hall', 2], ['works', 2]], l: [['car', 5], ['barrier', 2], ['pallets', 1], ['crates', 2], ['barrels', 1], ['bags', 1], ['skip', 1]], boss: ['Old Colossus', 'The Bell Breaker'] },
  docks: { name: 'Harbour quarter', walls: [['corr', '#7d95a2'], ['corr', '#a06a52'], ['brick', '#9a7a66'], ['panel', '#8f9b94']], ground: ['concrete', '#9a9a94'], blocks: [['road', 3], ['stacks', 5], ['hall', 3], ['works', 3]], l: [['container', 3], ['crates', 4], ['pallets', 2], ['fork', 2], ['reel', 1], ['barrels', 2], ['bags', 1]], boss: ['The Quay Tyrant', 'Old Colossus'] },
  centre: { name: 'City centre', walls: [['concrete', '#a9a9a4'], ['panel', '#77868f'], ['concrete', '#8f938f'], ['panel', '#9a8f80']], ground: ['concrete', '#83868a'], blocks: [['road', 4], ['garage', 3], ['square', 3], ['hall', 3], ['works', 1]], l: [['car', 6], ['cars', 1], ['barrier', 3], ['block', 3], ['bags', 2], ['skip', 1]], boss: ['The Block Eater', 'Old Colossus'] }
}

// Where the blocks of a row are, [middle, half of its width]: some narrow, some
// wide, and all of them together as long as the city.
function streets(r) {
  const l = Array(GRID).fill(S)
  for (let n = 0; n < 7; n++) { const a = r() * GRID | 0, c = r() * GRID | 0; if (a !== c && l[a] > 16 && l[c] < 24) { l[a] -= 2; l[c] += 2 } }
  let at = -GRID * S / 2
  return l.map(w => [(at += w) - w / 2, w / 2])
}

export function street(r, q, kind) {
  const b = new Build(r, q), k = new Keep(b), P = STREETS[kind], cols = streets(r), rows = streets(r)
  let way
  while (!(way = snake(r, GRID, GRID, BLOCKS))) { /* another try */ }
  const used = new Set(way.map(([i, j]) => i + j * GRID)), w = 3.4
  // Where one goes from a block into the next: not always in the middle.
  const doors = way.map(() => Math.round(between(r, -2.4, 2.4))), end = BLOCKS - 1
  let last = 'road'
  way.forEach(([i, j, on], n) => {
    const [x, X] = cols[i], [z, Z] = rows[j], came = n ? other[way[n - 1][2]] : '', f0 = n + 1, until = n + 3
    k.region(x - X - .4, z - Z - .4, x + X + .4, z + Z + .4, -1, 12, { from: n ? f0 : 0, until }, [x, 0, z])
    b.box(x - X, -.4, z - Z, x + X, 0, z + Z, ...P.ground)
    const kinds = P.blocks.filter(([t]) => t !== last), what = n ? weigh(r, kinds) : 'road'
    // How far its houses reach in: a square one, a wide street or a narrow one.
    const sides = {}, height = {}, slim = n && what !== 'works' && r() < .5 ? pick(r, [['n'], ['s'], ['w'], ['e'], ['n', 's'], ['w', 'e']]) : []
    // Never so far that a way in beside it gets narrow.
    const room = f => (f === 'n' || f === 's' ? Z : X) - Math.max(0, ...[[came, doors[n - 1]], [on, n < end ? doors[n] : 0]].map(([g, u]) => g && (f === 'n' || f === 's') !== (g === 'n' || g === 's') ? (f === 'n' || f === 'w' ? -u : u) + 2.2 : 0))
    for (const f of ['n', 's', 'w', 'e']) {
      const gap = f === came ? doors[n - 1] : f === on && n < end ? doors[n] : null, deep = Math.round((slim.includes(f) && gap === null ? Math.max(3, Math.min(room(f), between(r, 4.4, 5.4), (f === 'n' || f === 's' ? Z : X) - 4.6)) : between(r, 2.4, 3.6)) * 4) / 4
      sides[f] = deep; height[f] = between(r, 5.4, 10.5)
    }
    // A house in one of its corners, that one has to go around. u, v: how far it
    // reaches along the north or south side, and along the west or east one.
    let nook = null
    if (n && what !== 'works' && what !== 'hall' && Math.min(X, Z) > 8 && r() < .6) for (const [a, c] of shuffle(r, [['n', 'w'], ['n', 'e'], ['s', 'w'], ['s', 'e']])) {
      const u = Math.min(room(c) - sides[c], between(r, 3.6, X * .8)), v = Math.min(room(a) - sides[a], between(r, 3.6, Z * .8))
      if (u > 2.8 && v > 2.8) { nook = { [a + c]: u, [c + a]: v, a, c, u, v }; break }
    }
    for (const f of ['n', 's', 'w', 'e']) {
      const gap = f === came ? doors[n - 1] : f === on && n < end ? doors[n] : null, l = f === 'n' || f === 's' ? ['w', 'e'] : ['n', 's']
      facade(k, f, x, z, X, Z, sides[f], height[f], pick(r, P.walls), gap === null ? null : [gap - w, gap + w], { from: n ? f0 : 0, until }, l.map(e => sides[e] + (nook?.[f + e] || 0)))
    }
    last = what
    const box = [x - X + sides.w, z - Z + sides.n, x + X - sides.e, z + Z - sides.s]
    if (nook) corner(b, nook, box, P, r)
    // The ways in and out stay free.
    for (const [f, u] of [[came, doors[n - 1]], [on, doors[n]]]) if (f && (f === came || n < end)) { const [a, c, d, e] = from(f, x, z, X, Z)(u - 1.7, 0, u + 1.7, sides[f] + 2.2); b.take(a, c, d, e, 0, 3, 'way') }
    MAKES[what](b, k, box, P, x, z, r, { from: n ? f0 : 0, until })
    for (const [u, v] of shuffle(q, [[box[0] + .5, box[1] + .5], [box[2] - .5, box[3] - .5], [box[0] + .5, box[3] - .5], [box[2] - .5, box[1] + .5]]).slice(0, 2)) if (what !== 'hall' && what !== 'garage') {
      const dx = u < x ? 1 : -1; b.tube(u, 0, v, u, 4.6, v, .09, 'steel', DARK, { solid: true }); b.beam(u, 4.6, v, u + dx * 1.6, 4.75, v, .09, DARK); b.lamp(u + dx * 1.5, 4.7, v, 2.1)
    }
    if (n < end) barrier(k, on, x, z, X, Z, doors[n], w, { open: f0 + 1, shut: until + 1, late: 0 }, pick(r, ['bus', 'fence', 'rubble']), P)
  })
  // What stands where nobody goes.
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) if (!used.has(i + j * GRID)) { const [m, c] = pick(q, P.walls), h = between(q, 8, 13); const [x, X] = cols[i], [z, Z] = rows[j]; b.look(x - X, -.4, z - Z, x + X, h, z + Z, m, c) }
  for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) for (const t of [0, 1]) { const d = (GRID / 2) * S + 5 + between(q, 0, 4), u = i * S + between(q, -3, 3), h = between(q, 7, 17), [m, c] = pick(q, P.walls), e = [u - 7, d - 4, u + 7, d + 4].map(v => v); t ? b.look(...(s > 0 ? [e[0], -.4, e[1], e[2], h, e[3]] : [e[0], -.4, -e[3], e[2], h, -e[1]]), m, c) : b.look(...(s > 0 ? [e[1], -.4, e[0], e[3], h, e[2]] : [-e[3], -.4, e[0], -e[1], h, e[2]]), m, c) }
  const L = GRID * S / 2 + 1
  return { b, ...k.parts, plan: { way: way.length }, sea: -30, drowned: -20, long: L, wide: L, levels: [0, 3.4], least: 90, middle: { name: 'City', x: 6, z: 6 }, warn: 'This block is lost: go on!', foes: ['hound', 'raptor', 'hulk', 'boss'], cast: { army: .5, pests: ['rats'], boss: 'rex' }, boss: pick(r, P.boss) }
}

// What makes a wall the front of a house, and only that. Which house has what comes
// from where it stands, so no dice is taken and the blocks stay as they are.
const SHADES = ['#8c3f34', '#3f5f4c', '#3d566f', '#a8823c', '#6f4a5c']
function dress(see, x, z, half, f, deep, h, m, [a, e], bays, gap) {
  const lot = n => { const v = Math.sin(x * 12.99 + z * 78.23 + f.charCodeAt(0) * 3.7 + n * 41.3) * 43758.5; return v - Math.floor(v) }, old = m === 'brick' || m === 'planks', trim = old ? '#b9b1a0' : '#8f9698'
  const lo = Math.max(a, -half + 2.6), hi = Math.min(e, half - 2.6)
  if (hi - lo < 1) return
  // The foot of the wall, between what goes through it, and a band over the first floor.
  let at = lo
  for (const [u, t] of [...bays, [hi + .97, 'door']]) { if (t !== 'door') continue; see(at, 0, deep, Math.min(hi, u - .97), .5, deep + .06, 'concrete', old ? '#8a857a' : '#6f7476'); at = u + .97 }
  const cut = bays.filter(([, t]) => t === 'window').map(([u]) => u)
  at = lo; for (const u of [...cut, hi + 1]) { see(at, 3.2, deep, Math.min(hi, u - 1), 3.38, deep + .1, 'concrete', trim); at = u + 1 }
  // Below the roof: a cornice with teeth in the old town, a plain edge elsewhere.
  see(lo, h - .34, deep, hi, h, deep + .07, 'concrete', trim)
  if (old) for (let u = lo + .2; u < hi - .15; u += 1.24) see(u, h - .52, deep, u + .3, h - .34, deep + .16, 'concrete', trim)
  bays.forEach(([u, t], i) => {
    const s = lot(i + 1), c = SHADES[lot(9) * 5 | 0]
    if (t !== 'window' && h > 5.7) {
      // A window on the floor above, with its frame, its sill and shutters.
      see(u - .62, 3.8, deep - .04, u + .62, 5.1, deep + .03, s < .16 ? 'glow' : 'dark', s < .16 ? '#8a6030' : '#2a343b'); see(u - .72, 3.68, deep, u + .72, 3.8, deep + .14, 'concrete', trim); see(u - .68, 5.1, deep, u + .68, 5.24, deep + .08, 'concrete', trim); see(u - .03, 3.8, deep, u + .03, 5.1, deep + .05, 'steel', DARK); see(u - .62, 4.55, deep, u + .62, 4.6, deep + .05, 'steel', DARK)
      if (old && lot(7) < .55) for (const v of [-1, 1]) see(u + v * .87 - .2, 3.8, deep, u + v * .87 + .2, 5.1, deep + .05, 'planks', c)
    }
    // Over a door a small roof, over a shop window an awning with its rod.
    if (t === 'door') { see(u - 1.15, 2.5, deep, u + 1.15, 2.6, deep + .75, 'steel', DARK); see(u - 1.15, 2.42, deep + .7, u + 1.15, 2.62, deep + .76, 'paint', c) }
    if (t === 'blank' && s > .4) { for (let v = 0; v < 3; v++) see(u - 1.05, 2.8 - v * .1, deep + v * .24, u + 1.05, 2.92 - v * .1, deep + .26 + v * .24, 'cloth', c); for (const j of [0, 2, 4]) see(u - 1.05 + j * .42, 2.46, deep + .7, u - .63 + j * .42, 2.73, deep + .755, 'cloth', '#c9c2ae'); see(u - 1.05, 2.48, deep + .7, u + 1.05, 2.68, deep + .74, 'cloth', c) }
  })
  // The pipe from the roof, at the end where nothing else is.
  const p = gap && a > -half ? hi - .25 : lo + .25
  if (!bays.some(([u]) => Math.abs(u - p) < 1.2)) { see(p - .05, .15, deep + .03, p + .05, h - .34, deep + .13, 'steel', '#6b7376'); for (const y of [1.2, 4.2]) if (y < h - .6) see(p - .09, y, deep, p + .09, y + .06, deep + .15, 'steel', DARK); see(p - .07, .05, deep + .03, p + .07, .2, deep + .28, 'steel', '#6b7376') }
}
// The front of a house along side f, with a gap, doors and high windows in it.
function facade(k, f, x, z, X, Z, deep, h, [m, c], gap, o, [c1, c2]) {
  const { b } = k, { r, q } = b, on = from(f, x, z, X, Z), half = f === 'n' || f === 's' ? X : Z, put = (u1, y1, v1, u2, y2, v2, mat = m, ink = c) => { if (u2 - u1 < .02 || y2 - y1 < .02) return; const [a, e, d, g] = on(u1, v1, u2, v2); b.box(a, y1, e, d, y2, g, mat, ink) }, see = (u1, y1, v1, u2, y2, v2, mat, ink) => { const [a, e, d, g] = on(u1, v1, u2, v2); b.look(a, y1, e, d, y2, g, mat, ink) }
  const parts = gap ? [[-half, gap[0]], [gap[1], half]] : [[-half, half]]
  // Over the way through there may be an arch.
  if (gap && r() < .45) put(gap[0], 3.6, 0, gap[1], h, deep)
  for (const [a, e] of parts) {
    const n = Math.max(1, Math.floor((e - a - 3) / 4.4)), bays = []
    // Not in the corners, where the next house stands.
    for (let i = 0; i < n; i++) { const lo = Math.max(a + .5, -half + Math.max(4, c1 + .5)), hi = Math.min(e - .5, half - Math.max(4, c2 + .5)), u = Math.round(lo + (hi - lo) * (i + .5) / n); if (u - .9 > lo - .3 && u + .9 < hi + .3) bays.push([u, r() < (gap ? .5 : .62) ? r() < .45 ? 'door' : 'window' : 'blank']) }
    let at = a
    for (const [u, t] of bays) {
      if (t === 'blank') { const y = between(q, .9, 1.1); const lit = q() < .18; see(u - .8, y, deep - .04, u + .8, y + 1.5, deep + .03, lit ? 'glow' : 'dark', lit ? '#8a6030' : '#2a343b'); see(u - .04, y, deep, u + .04, y + 1.5, deep + .06, 'steel', DARK); see(u - .8, y + .72, deep, u + .8, y + .78, deep + .06, 'steel', DARK); if (q() < .3) for (const v of [.25, .85]) see(u - 1, y + v, deep + .05, u + 1, y + v + .3, deep + .1, 'planks', '#8d6f4c'); see(u - .9, y - .1, deep, u + .9, y, deep + .1, 'concrete', '#b7b3a6'); continue }
      const y = t === 'door' ? 0 : 3.4, w = .85
      put(at, 0, 0, u - w, h, deep); put(u - w, 0, 0, u + w, y, deep); put(u - w, y + 2.2, 0, u + w, h, deep); put(u - w, y, 0, u + w, y + 2.2, .35, 'panel', '#20262a')
      see(u - w - .12, y - .02, deep - .05, u - w, y + 2.32, deep + .07, 'steel', DARK); see(u + w, y - .02, deep - .05, u + w + .12, y + 2.32, deep + .07, 'steel', DARK); see(u - w, y + 2.2, deep - .05, u + w, y + 2.32, deep + .07, 'steel', DARK)
      const [p, , , g] = on(u, 1.15, u, 1.15), [p2, , , g2] = on(u, deep + .9, u, deep + .9), [p3, , , g3] = on(u, deep + .2, u, deep + .2)
      if (y) k.comes([[p, y, g], [p3, y, g3], [p2, 0, g2]], { ...o, time: 1.5, near: 4 }); else k.hole(p, 0, g, o)
      const [a1, b1, c1, d1] = on(u - 1, deep, u + 1, deep + 1.6); b.take(a1, b1, c1, d1, 0, 2, 'way')
      at = u + w
    }
    put(at, 0, 0, e, h, deep)
    dress(see, x, z, half, f, deep, h, m, [a, e], bays, gap)
    see(a, h, 0, e, h + .25, deep + .12, 'concrete', '#a9a59a')
    for (let u = a + 1.6; u < e - 1.6; u += 2.7) if (h > 7.4 && Math.abs(u) < half - 3.4) { const lit = q() < .14; see(u - .55, 6.1, deep - .04, u + .55, 7.3, deep + .03, lit ? 'glow' : 'dark', lit ? '#8a6030' : '#2a343b') }
  }
}

// The house in a corner of a block: shut, with windows on the two sides one sees.
function corner(b, { a, c, u, v }, [x1, z1, x2, z2], P, r) {
  const { q } = b, h = between(r, 4.6, 9), [m, k] = pick(r, P.walls), w = c === 'w', n = a === 'n', p = w ? [x1 - .1, x1 + u] : [x2 - u, x2 + .1], t = n ? [z1 - .1, z1 + v] : [z2 - v, z2 + .1]
  b.box(p[0], 0, t[0], p[1], h, t[1], m, k); b.take(p[0], t[0], p[1], t[1], 0, h, 'house')
  b.look(p[0] - (w ? 0 : .12), h, t[0] - (n ? 0 : .12), p[1] + (w ? .12 : 0), h + .25, t[1] + (n ? .12 : 0), 'concrete', '#a9a59a')
  const X = w ? p[1] : p[0], Z = n ? t[1] : t[0], ex = w ? 1 : -1, ez = n ? 1 : -1
  const pane = (s, y, big) => { const lit = q() < .16, g = [lit ? 'glow' : 'dark', lit ? '#8a6030' : '#2a343b'], l = big ? .9 : .6, H = big ? 1.5 : 1.3, one = (d, e, y1, y2, mat, ink) => s.x ? b.look(X - .04, y1, s.at - d, X + ex * e, y2, s.at + d, mat, ink) : b.look(s.at - d, y1, Z - .04, s.at + d, y2, Z + ez * e, mat, ink); one(l, .03, y, y + H, ...g); one(l + .12, .12, y - .14, y, 'concrete', '#a9a59a'); one(l + .08, .08, y + H, y + H + .14, 'concrete', '#a9a59a') }
  for (const [lo, hi, x] of [[p[0], p[1], false], [t[0], t[1], true]]) { const i = Math.max(1, Math.floor((hi - lo - .8) / 2.3)); for (let j = 0; j < i; j++) { const at = lo + (hi - lo) * (j + .5) / i; pane({ x, at }, .95, true); for (let y = 3.8; y < h - 1.7; y += 2.6) pane({ x, at }, y) } }
}

// What closes the way into the next block.
function barrier(k, f, x, z, X, Z, u, w, o, kind, P) {
  const on = from(f, x, z, X, Z), { q } = k.b
  k.b.gate(o, b => {
    const put = (how, u1, y1, v1, u2, y2, v2, ...r) => { const [a, c, d, e] = on(u1, v1, u2, v2); b[how](a, y1, c, d, y2, e, ...r) }
    put('box', u - w, 0, -.35, u + w, 9, .35, null)
    if (kind === 'bus') { const c = pick(q, P.walls)[1]; put('look', u - w, .35, -1, u + w, 2.9, 1, 'paint', '#b5483a'); put('look', u - w, 1.5, -1.03, u + w, 2.4, 1.03, 'dark', '#1b2226'); put('look', u - w, 2.9, -.9, u + w, 3, .9, 'paint', c); for (const s of [-.62, .62]) put('look', u + s * w - .45, 0, -1.02, u + s * w + .45, .8, 1.02, 'paint', '#1f2224') }
    else if (kind === 'fence') { put('look', u - w, 0, -.3, u + w, .8, .3, 'concrete', '#b7b5ac'); for (let i = 0; i <= 6; i++) put('look', u - w + i * w / 3 - .05, .8, -.05, u - w + i * w / 3 + .05, 3.6, .05, 'steel', DARK); for (let y = 1; y < 3.6; y += .35) put('look', u - w, y, -.02, u + w, y + .05, .02, 'steel', '#8a949a'); put('look', u - 1.2, 1.5, -.1, u + 1.2, 2.2, .1, 'hazard') }
    else for (let i = 0; i < 9; i++) { const p = u - w + .7 + i % 5 * (w * 2 - 1.4) / 4, y = i > 4 ? 1.2 : 0, s = between(q, 1.6, 2.3), [a, c, d, e] = on(p - s / 2, -1, p + s / 2, 1); b.look(a, y, c, d, y + s, e, i % 3 ? 'concrete' : 'scrap', '#a39c90', { rock: 1 + (q() * 1e6 | 0) }) }
  })
}

const MAKES = {
  road(b, k, [x1, z1, x2, z2], P, x, z) {
    b.look(x1, -.02, z1, x2, .015, z2, 'concrete', '#5c6064')
    for (const s of [-1, 0, 1]) b.look(x + s * 3 - .7, .01, z - .08, x + s * 3 + .7, .025, z + .08, 'paint', '#d8d6c8')
    cover(b, x1, z1, x2, z2, { l: P.l, per: 26, gap: 1.7, most: 5 })
  },
  square(b, k, [x1, z1, x2, z2], P, x, z, r) {
    const w = 1.7; x = (x1 + x2) / 2 + between(r, -1.8, 1.8); z = (z1 + z2) / 2 + between(r, -1.8, 1.8); b.look(x1 + 1, -.02, z1 + 1, x2 - 1, .015, z2 - 1, 'brick', '#a79a8c')
    if (b.free(x - w, z - w, x + w, z + w)) { b.box(x - w, 0, z - w, x + w, .55, z + w, 'concrete', '#c0bcb0'); b.box(x - .6, .55, z - .6, x + .6, 1.9, z + .6, 'concrete', '#a9a59a'); r() < .5 ? b.tube(x, 1.9, z, x, 4.4, z, .34, 'steel', '#6f7f74', { r2: .16, sides: 8, solid: true }) : b.look(x - .5, 1.9, z - .5, x + .5, 3.3, z + .5, 'rock', '#8d938e', { rock: 5 }); b.take(x - w, z - w, x + w, z + w) }
    cover(b, x1, z1, x2, z2, { l: [['seats', 3], ['bags', 2], ['barrier', 1], ['car', 1]], per: 26, gap: 1.7, most: 5 })
  },
  park(b, k, [x1, z1, x2, z2]) {
    b.look(x1, -.02, z1, x2, .02, z2, 'cloth', '#4f5e3f')
    for (let i = 0, n = 0; i < 40 && n < 5; i++) { const x = between(b.q, x1 + 1, x2 - 1), z = between(b.q, z1 + 1, z2 - 1); if (!b.free(x - .4, z - .4, x + .4, z + .4, 0, 3, 1.7)) continue; n++; b.tube(x, 0, z, x, 2.8, z, .22, 'planks', '#54483c', { solid: true, sides: 7 }); b.look(x - 1.7, 2.6, z - 1.7, x + 1.7, 5.6, z + 1.7, 'cloth', '#3c4c36', { rock: 1 + i }); b.take(x - .3, z - .3, x + .3, z + .3) }
    cover(b, x1, z1, x2, z2, { l: [['seats', 3], ['boulder', 1], ['barrels', 1]], per: 40, gap: 1.7, most: 3 })
  },
  // Under a roof: a market, with rows to walk between.
  hall(b, k, [x1, z1, x2, z2], P, x, z, r) {
    roofed(b, x1, z1, x2, z2, 3.35, P); b.look(x1, -.02, z1, x2, .02, z2, 'plate', '#a39a8a')
    const t = r() < .5, l = P === STREETS.docks ? ['crates', 'pallets', 'shelf'] : ['shelf', 'counter', 'shelf']
    cover(b, x1 + .8, z1 + .8, x2 - .8, z2 - .8, { l: l.map(n => [n, 1]), per: 15, gap: 1.6, most: 8, edge: t })
  },
  garage(b, k, [x1, z1, x2, z2], P) {
    roofed(b, x1, z1, x2, z2, 3.35, P)
    cover(b, x1, z1, x2, z2, { l: [['car', 5], ['block', 2], ['barrels', 1]], per: 26, gap: 1.7, most: 5 })
  },
  // A scaffold to get on top of.
  works(b, k, [x1, z1, x2, z2], P, x, z, r) {
    const w = 2.6, d = 1.7, h = 1.35, f = pick(r, ['e', 'w']), ox = Math.round(between(r, -1, 1)); z = Math.round((z1 + z2) / 2 + between(r, -1.6, 1.6))
    terrace(b, x + ox - w, z - d, x + ox + w, z + d, 0, h, f, 'planks', '#b59a70')
    for (const s of [-1, 1]) for (const t of [-1, 1]) b.beam(x + ox + s * w, 0, z + t * d, x + ox + s * w, 3.6, z + t * d, .08, YELLOW)
    b.look(x + ox - w - .2, 3.6, z - d - .2, x + ox + w + .2, 3.68, z + d + .2, 'corr', P.walls[0][1])
    cover(b, x1, z1, x2, z2, { l: [['pallets', 2], ['pipes', 2], ['barrels', 2], ['reel', 1], ['skip', 1]], per: 32, gap: 1.7, most: 4 })
  },
  stacks(b, k, [x1, z1, x2, z2], P) { cover(b, x1, z1, x2, z2, { l: [['container', 3], ['two', 2], ['tunnel', 1]], per: 45, gap: 1.8, most: 3 }); cover(b, x1, z1, x2, z2, { l: P.l.slice(1), per: 45, gap: 1.6, most: 3 }) }
}
function roofed(b, x1, z1, x2, z2, h, P) {
  b.box(x1, h, z1, x2, h + .25, z2, 'corr', P.walls[1][1])
  const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, [px, pz] = [between(b.r, .2, .33), between(b.r, .2, .33)]
  for (const s of [-1, 1]) for (const t of [-1, 1]) { const x = mx + s * (x2 - x1) * px, z = mz + t * (z2 - z1) * pz; if (!b.free(x - .2, z - .2, x + .2, z + .2)) continue; b.box(x - .17, 0, z - .17, x + .17, h, z + .17, 'steel', DARK); b.take(x - .2, z - .2, x + .2, z + .2) }
  for (const s of [-1, 1]) b.lamp(mx + s * (x2 - x1) * (px - .01), h - .02, mz, 1.9)
}
