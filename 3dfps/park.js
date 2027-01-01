// A park in the city. Nearly nothing stands in it: what one hides behind is the
// ground itself. What that is like changes with the kind:
//
//   hill     one large hill, at times with a way right through it
//   pond     water in the middle, an island in it, and bridges
//   brook    a deep ditch from one side to the other. Over it, or down and up again
//   terrace  a garden on walls, one level above the other
//   stage    a hollow with seats around a stage
//   meadow   hills and dips, wherever they happen to be
//
// And with each seed: how high and wide all of it is, what lies at the ways, where
// the trees are, and what time of the year it is.
import { Build, DARK, GRAY } from './build.js'
import { open, ends } from './lots.js'
import { Land, bump, block, soft, curve } from './land.js'
import { PROPS, pick, between, weigh, fir } from './props.js'

export const PARKS = {
  hill: { name: 'Hill', middle: 'Hill' }, pond: { name: 'Pond', middle: 'Island' }, brook: { name: 'Brook', middle: 'Bridge' },
  terrace: { name: 'Terraces', middle: 'Terrace' }, stage: { name: 'Open-air stage', middle: 'Stage' }, meadow: { name: 'Meadow', middle: 'Meadow' }
}
// The time of the year: the grass where it is high and where it is low, the leaves.
const YEAR = [
  { grass: '#93a072', dry: '#aaa77a', wet: '#768a66', leaves: ['#6f8f4a', '#7d9a52', '#5f8250', '#8aa35a'] },
  { grass: '#a39f74', dry: '#b5a276', wet: '#888c68', leaves: ['#c98b3e', '#b9683a', '#cfa548', '#a5543a'] },
  { grass: '#9ba67c', dry: '#aeae86', wet: '#80946e', leaves: ['#a9bd6c', '#d9a9b4', '#93b067', '#e3c3c8'] },
  { grass: '#a09b76', dry: '#b3a680', wet: '#82896a', leaves: ['#7f8f50', '#a59a52', '#6f8550', '#8f8a4c'] }
]
const STONE = [['brick', '#b08a74'], ['concrete', '#b9b7ab'], ['rock', '#b4b0a4'], ['brick', '#a9a396']], FLAT = 8

export function park(r, q, plan) {
  const b = new Build(r, q), F = open(b, [39, 45], [21, 26], true), { LONG: L, SIDE: W, k } = F, year = pick(q, YEAR), stone = pick(q, STONE), water = plan === 'pond' ? -.5 : null
  b.trim = ['planks', '#6d5640']; b.bar = pick(q, ['#4d5a52', '#5a5048', '#6b7a70']); b.steps = [...stone]; b.paints = ['#5f7f6a', '#8a5f4a', '#7a8a94']
  // What is asked for one half is there on the other one too, turned around.
  const two = f => (x, z) => f(x, z) + f(-x, -z), shapes = [], K = { r, q, L, W, year, stone, shapes, two, over: [], ways: [], sea: -30, dry: true, side: between(r, W * .5, W * .68) }
  FORMS[plan](b, F, K)
  // Larger ones away from the middle, the same for both teams.
  for (let i = 0, put = [], n = K.more ?? 2 + r() * 2.4 | 0; i < 60 && put.length < n; i++) { const R = between(r, 6.5, 10.5), x = between(r, K.clear ?? 15, L - 14), z = between(r, -W + 1, W - 1); if (put.some(o => Math.abs(o[0] - x) + Math.abs(o[1] - z) < (o[2] + R) * .75)) continue; put.push([x, z, R]); shapes.push(two(bump(x, z, R, R * between(r, .75, 1.3), between(r, .1, .35), R * between(r, .2, .34) * (!K.wet && r() < .22 ? -.8 : 1)))) }
  // And a bank before each home, so that nobody looks into it from afar: in one
  // piece, or with the way out between two of them.
  const split = r() < .6, bank = L - between(r, 12.5, 13.5), tall = between(r, 2.3, 2.9), gap = between(r, 7.5, 9.5)
  for (const v of split ? [-gap, gap] : [between(r, -1.5, 1.5), ...r() < .6 ? [-W + 2, W - 2] : []]) shapes.push(two(bump(bank, v, between(r, 4.4, 5.2), split ? gap * .82 : between(r, 6.5, 8.5), .25, tall)))
  // Small ones that only one half has.
  F.half(() => { for (let i = 0, n = 1 + b.r() * 4 | 0; i < n; i++) { const [x, z] = b.at(between(b.r, 9, L - 11), between(b.r, -W, W)), R = between(b.r, 4.5, 8); shapes.push(bump(x, z * k, R, R * between(b.r, .7, 1.4), .1, between(b.r, .7, 1.5) * (b.r() < .75 || K.wet ? 1 : -.7))) } })
  // Where the teams come in it is level, and outside too.
  const edge = (x, z) => soft((L - FLAT - Math.abs(x)) / 6) * soft((W + 5 - Math.abs(z)) / 4.5)
  const land = K.land = new Land((x, Z) => { const z = Z * k, e = edge(x, z); let h = 0; if (e) for (const f of shapes) h += f(x, z); for (const f of K.over) h = f(h, x, z); return h * e }, L + 6, W + 6)
  K.at = (x, z) => land.at(...b.at(x, z))

  // ---- the ways: one to the middle, and one around it on each side
  const lines = [], round = pick(r, ['both', 'both', 'one'])
  F.half(() => {
    const end = L - 7, v = b.r() * 2 - 1, main = K.main ?? [[L * .45, v * 3.4], [0, 0]], out = split ? 0 : pick(b.r, [-1, 1]) * 8, to = l => lines.push(curve(l.map(p => b.at(...p))))
    if (main) to([[end, 0], [L - 12, out], ...main])
    // On both sides, or only on the one that is left for each team.
    for (const s of [-1, 1]) if (round === 'both' || s > 0 || K.around) { const w = s * between(b.r, W * .42, W * .78); to([[end, 0], [L - 12, split ? s * 2 : s * 8], [L * .52, w], [L * .24, s * (K.side + between(b.r, -1.4, 1.4))], [0, s * K.side]]); if (b.r() < .4 && main) to([[L * .52, w], [L * .5, w * .5], [L * .42, main[0][1]]]) }
    for (const l of K.ways) to(l(b))
  })
  const width = 1.15, cells = new Set()
  for (const l of lines) for (let i = 0; i < l.length; i++) { const [x, z] = l[i]; for (let u = -1; u <= 1; u += .5) for (let w = -1; w <= 1; w += .5) cells.add(Math.floor((x + u) * 2) + ',' + Math.floor((z + w) * 2)); if (i % 3 === 0) b.taken.push({ x1: x - 1.2, x2: x + 1.2, z1: z - 1.2, z2: z + 1.2, y1: -9, y2: 9, kind: 'way' }); if (i % 14 === 7) b.spots.push([x, land.at(x, z), z]) }
  const [lo, hi] = [Math.min(...land.h), Math.max(...land.h, .1)], hue = c => [1, 3, 5].map(i => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2), G = [year.wet, year.grass, year.dry].map(hue), bed = hue('#a89b78')
  const patch = Array.from({ length: 400 }, () => q()), spot = (x, z) => { const u = x / 7 + 50, v = z / 7 + 50, i = Math.floor(u), j = Math.floor(v), a = soft(u - i), c = soft(v - j), n = (i, j) => patch[(j % 20) * 20 + i % 20]; return (n(i, j) * (1 - a) + n(i + 1, j) * a) * (1 - c) + (n(i, j + 1) * (1 - a) + n(i + 1, j + 1) * a) * c }
  // Dry on top, green below, bare where it is steep or under water.
  const inks = (x, y, z) => { const t = (y > 0 ? y / (hi + 1) : -y / (lo - 1)) * .7 + (spot(x, z) - .5) * 1.3, [p, o, s] = t > 0 ? [G[1], G[2], t] : [G[1], G[0], -t], steep = Math.max(Math.abs(land.at(x + 1, z) - land.at(x - 1, z)), Math.abs(land.at(x, z + 1) - land.at(x, z - 1))) / 2, d = Math.max(soft((steep - .62) * 2.4), K.sea > -20 ? soft((K.sea + .35 - y) * 2.2) : 0); return p.map((v, n) => { const c = v + (o[n] - v) * Math.min(1, Math.max(0, s)); return c + (bed[n] - c) * d * .85 }) }
  land.put(b, { X: L + .5, Z: W + .5, m: 'grass', c: '#ffffff', inks, of: (x, z) => cells.has(Math.floor(x * 2) + ',' + Math.floor(z * 2)) ? 'gravel' : 'grass' })
  for (const l of lines) land.lay(b, l, width, 'sand', '#e6dcc8')

  K.build?.(b, F)
  ends(b, F.half, { ...F, high: (x, z, along) => { const [w, d] = along === 'x' ? [3.1, .8] : [.8, 3.1]; hedge(b, K, x - w, z - d, x + w, z + d, 2.7) } })
  // ---- and the little that stands about
  F.half(() => {
    const E = L - 11, done = new Set()
    for (let i = 0, n = 1 + b.r() * 2.4 | 0; i < 40 && done.size < n; i++) { const name = weigh(b.r, Object.keys(THINGS).filter(t => !done.has(t)).map(t => [t, 1])), [w, d] = THINGS[name], t = b.r() < .5, x = between(b.r, 6, E), z = between(b.r, -W + d + 1.4, W - d - 1.4); if (!room(b, K, x, z, t ? d : w, t ? w : d, 1, .55)) continue; done.add(name); const y = K.at(x, z); b.moved(x, z, () => t ? b.across(() => THINGS[name][2](b, K, y)) : THINGS[name][2](b, K, y)); b.take(x - w, z - w, x + w, z + w, y - 3, y + 3) }
    // Trees stand together, and now and then one is alone.
    for (let i = 0, n = 3 + b.r() * 4 | 0; i < n; i++) { const x = between(b.r, 2, E), z = between(b.r, -W + 1, W - 1), many = 1 + b.r() * b.r() * 7 | 0, needles = b.r() < .2; for (let j = 0; j < many; j++) { const u = x + between(b.r, -4.5, 4.5), v = z + between(b.r, -4, 4); if (u > 1 && u < E + 1.5 && Math.abs(v) < W - .8 && room(b, K, u, v, .5, .5, 1.5, 1)) tree(b, K, u, v, needles) } }
    for (let i = 0, n = b.r() * 4 | 0; i < n * 5; i++) { const t = b.r() < .5, l = between(b.r, 1.6, 3.4), w = t ? .5 : l, d = t ? l : .5, x = between(b.r, 5, E), z = between(b.r, -W + 2, W - 2); if (i % 5 === 0 || b.r() < .4) if (room(b, K, x, z, w, d, 1.5, .5)) { hedge(b, K, x - w, z - d, x + w, z + d, pick(b.r, [1.15, 1.15, 2.1])) } }
    for (let i = 0, n = 1 + b.r() * 5 | 0; i < n; i++) { const s = between(b.r, .7, 1.5), x = between(b.r, 2, E), z = between(b.r, -W + 2, W - 2); if (room(b, K, x, z, s, s, 1.5, 1.1)) { const y = low(b, K, x - s, z - s, x + s, z + s); b.rock(x, y - .15, z, s * 2.1, s * 1.25 + .2, s * 1.9, 'rock', '#b7b5aa'); b.take(x - s, z - s, x + s, z + s, y - 3, y + 3); b.spot(x + s + .8, K.at(x + s + .8, z), z) } }
  })
  // Benches, bins and lamps, along the ways.
  for (const l of lines) for (let i = 16; i < l.length - 8; i += 17 + (q() * 16 | 0)) beside(b, K, l, i, q() < .5 ? 1 : -1)
  rim(b, F, K)
  // Heights that enough of it has: one below, and one above.
  const count = y => { let n = 0; for (let x = -L + 9; x < L - 9; x++) for (let z = -W + 1; z < W; z++) if (Math.abs(land.at(x, z) - y) < .25) n++; return n }
  let down = null, up = 1
  for (let y = -.8; y > lo - .1; y -= .1) if (count(y) > 34) down = +y.toFixed(1)
  for (let y = .9; y < hi + .1; y += .1) if (count(y) > 40) up = +y.toFixed(1)
  return { b, sea: K.sea, dry: K.dry, hilly: true, drowned: -20, plan: { turn: true, middle: { name: PARKS[plan].middle, m: 6 } }, starts: F.starts, levels: [...down === null ? [] : [down], 0, up], long: L, wide: W + .5, middle: { name: PARKS[plan].middle, x: 7, z: 7 }, bare: .37 }
}

const low = (b, K, x1, z1, x2, z2) => { const [a, c] = b.at(x1, z1), [d, e] = b.at(x2, z2); return K.land.range(Math.min(a, d), Math.min(c, e), Math.max(a, d), Math.max(c, e))[0] }
// Whether something has room: free, not too steep for it, and not in the water.
function room(b, K, x, z, w, d, gap, tilt) {
  const [X, Z] = b.at(x, z), [A, D] = b.sw ? [d, w] : [w, d], [l, h] = K.land.range(X - A, Z - D, X + A, Z + D)
  return h - l < tilt && l > K.sea + .3 && b.free(x - w, z - d, x + w, z + d, l - 2, h + 2, gap)
}

// ================ what grows
function tree(b, K, x, z, needles) {
  const { q } = b, y = K.at(x, z) - .1, h = between(q, 6, 9.5), t = between(q, .16, .26), leaf = pick(q, K.year.leaves)
  b.take(x - .5, z - .5, x + .5, z + .5, y - 3, y + 4)
  if (needles) { const from = b.looks.length; fir(b, x, z, h + 1, 5, { low: .24 }); for (const o of b.looks.slice(from)) { o.a[1] += y; o.b[1] += y } b.box(x - .16, y, z - .16, x + .16, y + 2.4, z + .16); return }
  const lx = between(q, -.5, .5), lz = between(q, -.5, .5), bark = pick(q, ['#6b5845', '#7a6a58', '#5f5347'])
  b.tube(x, y, z, x, y + 2.2, z, t * 1.25, 'planks', bark, { sides: 8, r2: t, cap: false }); b.tube(x, y + 2.2, z, x + lx, y + h * .7, z + lz, t, 'planks', bark, { sides: 7, r2: .07, cap: false }); b.box(x - t, y, z - t, x + t, y + 2.6, z + t)
  for (let i = 0; i < 3; i++) { const a = q() * 6.283; b.tube(x + lx * .3, y + 2.5 + i * .3, z + lz * .3, x + Math.cos(a) * 1.5, y + h * .5 + i * .4, z + Math.sin(a) * 1.5, .08, 'planks', bark, { sides: 5, r2: .03, cap: false }) }
  // A few heaps of leaves, the lower ones darker.
  for (let i = 0; i < 4; i++) { const s = between(q, 1.5, 2.3) * h / 8 * (i ? .85 : 1.25), u = x + lx + (i ? between(q, -1.5, 1.5) : 0), v = z + lz + (i ? between(q, -1.5, 1.5) : 0), o = y + Math.max(3.1, h * (i ? between(q, .4, .62) : .52)); b.look(u - s, o, v - s, u + s, o + s * 1.45, v + s, 'leaf', i % 2 ? leaf : pick(q, K.year.leaves), { rock: 1 + (q() * 1e6 | 0) }) }
}
function hedge(b, K, x1, z1, x2, z2, h) {
  // In pieces, where the ground goes up.
  const { q } = b, c = '#62794c', X = x2 - x1 > z2 - z1, l = X ? x2 - x1 : z2 - z1, n = Math.max(1, Math.round(l / 1.7))
  for (let i = 0; i < n; i++) {
    const a = l * i / n, e = l * (i + 1) / n, [p, s, u, v] = X ? [x1 + a, z1, x1 + e, z2] : [x1, z1 + a, x2, z1 + e], y = low(b, K, p, s, u, v) - .05, t = y + h + q() * .06
    b.box(p, y, s, u, t, v, 'leaf', c); b.look(p + .05, t - .03, s + .05, u - .05, t + .05, v - .05, 'leaf', '#748c58')
  }
  b.take(x1, z1, x2, z2, -9, 9); const [u, v] = [(x1 + x2) / 2, (z1 + z2) / 2]
  for (const s of [-1, 1]) { const [x, z] = X ? [u, v + s * ((z2 - z1) / 2 + .9)] : [u + s * ((x2 - x1) / 2 + .9), v]; b.spot(x, K.at(x, z), z) }
}
// Something at a way, seen from it.
function beside(b, K, l, i, s) {
  const { q } = b, [px, pz] = l[i], [nx, nz] = l[i + 1], dx = nx - px, dz = nz - pz, n = Math.hypot(dx, dz) || 1, off = (d, t = 0) => [px - dz / n * s * d + dx / n * t, pz + dx / n * s * d + dz / n * t], t = Math.abs(dz) > Math.abs(dx), put = (d, w, e, h, f) => { const [x, z] = off(d), a = t ? e : w, c = t ? w : e; if (Math.abs(x) > K.L - 9 || Math.abs(z) > K.W - 1 || !room(b, K, x, z, a, c, .5, .5)) return false; const y = K.at(x, z); f(x, y, z); b.taken.push({ x1: x - a, x2: x + a, z1: z - c, z2: z + c, y1: y - 2, y2: y + h, kind: 'thing' }); return true }
  const how = q()
  if (how < .55) put(1.75, .9, .3, 1, (x, y, z) => { const o = (a, u1, c, d, v, e, ...m) => t ? b.look(x + c, y + u1, z + a, x + e, y + v, z + d, ...m) : b.look(x + a, y + u1, z + c, x + d, y + v, z + e, ...m), f = Math.sign(t ? px - x : pz - z) || 1, W = ['planks', '#a07850']
    for (const u of [-.7, .7]) o(u - .04, -.3, -.22, u + .04, .42, .22, 'steel', DARK)
    for (const v of [-.18, 0, .18]) o(-.9, .42, v - .07, .9, .47, v + .07, ...W)
    for (const h of [.6, .78]) o(-.9, h, -.24 * f - .03, .9, h + .12, -.24 * f + .03, ...W)
    t ? b.box(x - .28, y, z - .9, x + .28, y + .47, z + .9) : b.box(x - .9, y, z - .28, x + .9, y + .47, z + .28) })
  if (how > .4) { const [x, z] = off(1.55, 1.6); if (Math.abs(x) < K.L - 8 && Math.abs(z) < K.W - .6 && b.free(x - .2, z - .2, x + .2, z + .2, -9, 9, .3)) { const y = K.at(x, z), c = '#39443f'; b.tube(x, y - .3, z, x, y + 3.1, z, .06, 'steel', c, { sides: 8 }); b.tube(x, y - .2, z, x, y + .5, z, .11, 'steel', c, { sides: 8 }); b.look(x - .17, y + 3.1, z - .17, x + .17, y + 3.16, z + .17, 'steel', c); b.look(x - .13, y + 3.16, z - .13, x + .13, y + 3.5, z + .13, 'glow', '#ffe9c0'); b.look(x - .2, y + 3.5, z - .2, x + .2, y + 3.58, z + .2, 'steel', c); b.box(x - .08, y, z - .08, x + .08, y + 3.5, z + .08); if (b.lamps.length < 26) b.lamps.push({ x, y: y + 3.3, z, bright: 1.1 }) } }
  if (how > .8) put(1.6, .24, .24, 1, (x, y, z) => { b.tube(x, y - .1, z, x, y + .85, z, .24, 'paint', '#4f6b58', { sides: 10, solid: true }); b.tube(x, y + .85, z, x, y + .87, z, .2, 'dark', '#1d2321', { sides: 10 }) })
}

// ================ the things that take more room: half as long and wide, and how to draw it
const post = (b, x, y, z, h, c = '#7a6148') => b.box(x - .08, y - .6, z - .08, x + .08, y + h, z + .08, 'planks', c)
const THINGS = {
  // Coffee and ice cream.
  kiosk: [1.9, 1.5, (b, K, y) => {
    const c = pick(b.q, ['#b3584a', '#4f7f86', '#c29a4a', '#6a8658']); b.box(-1.5, y - .6, -1.1, 1.5, y + 2.5, 1.1, 'planks', '#d6cdb8'); b.look(-1.55, y - .5, -1.15, 1.55, y + .9, 1.15, 'paint', c); b.look(-1.1, y + 1.05, 1.1, 1.1, y + 2, 1.13, 'dark', '#232a2c'); b.look(-1.2, y + .98, 1.1, 1.2, y + 1.05, 1.45, 'planks', '#b0906a')
    for (let i = 0; i < 7; i++) b.hull([[-1.4 + i * .4, y + 2.2, 1.12], [-1 + i * .4, y + 2.2, 1.12], [-1 + i * .4, y + 1.95, 2], [-1.4 + i * .4, y + 1.95, 2]], [[-1.4 + i * .4, y + 2.24, 1.12], [-1 + i * .4, y + 2.24, 1.12], [-1 + i * .4, y + 1.99, 2], [-1.4 + i * .4, y + 1.99, 2]], 'cloth', i % 2 ? '#e8e2d2' : c)
    b.hull([[-1.8, y + 2.5, -1.4], [1.8, y + 2.5, -1.4], [1.8, y + 2.5, 1.4], [-1.8, y + 2.5, 1.4]], [[-.5, y + 3.3, -.2], [.5, y + 3.3, -.2], [.5, y + 3.3, .2], [-.5, y + 3.3, .2]], 'corr', c); b.spot(2.4, K.at(2.4, 0), 0); b.spot(-2.4, K.at(-2.4, 0), 0)
  }],
  // A tower to climb, a slide down from it, and swings.
  play: [3.4, 2.2, (b, K, y) => {
    const c = pick(b.q, ['#c2503e', '#3f7fa0', '#d0a02c']), T = y + 2
    b.look(-3.3, y - .2, -2.1, 3.3, y + .03, 2.1, 'sand', '#e6d6ae')
    for (const x of [-2.9, -.9]) for (const z of [-1, 1]) { b.box(x - .08, y - .5, z - .08, x + .08, T + 2, z + .08, 'planks', '#a5835c') }
    b.slab(-3, -1.1, -.8, 1.1, T, .14, 'planks', '#b99a6c'); b.hull([[-3.2, T + 2, -1.3], [-.6, T + 2, -1.3], [-.6, T + 2, 1.3], [-3.2, T + 2, 1.3]], [[-1.95, T + 3, -1.3], [-1.85, T + 3, -1.3], [-1.85, T + 3, 1.3], [-1.95, T + 3, 1.3]], 'corr', c)
    for (const z of [-1.05, 1.05]) b.box(-2.9, T, z - .05, -.9, T + .9, z + .05, 'planks', c)
    b.ladder(-3.47, 0, 'e', y, T); b.beam(-.8, T, 0, 1.7, y + .2, 0, .8, '#c9ced0', .06, 'steel'); for (const z of [-.42, .42]) b.beam(-.8, T + .15, z, 1.7, y + .35, z, .06, c, .24)
    for (let i = 0; i < 5; i++) b.box(-.8 + i * .5, y, -.4, -.3 + i * .5, T - .36 * (i + 1), .4)
    b.spot(-1.9, T, 0); b.nest(-1.6, T, .4); b.spot(2.6, y, 0)
  }],
  // Beams on posts, with something climbing over them.
  pergola: [3.4, 1.5, (b, K, y) => {
    for (const x of [-3, -1, 1, 3]) for (const z of [-1.2, 1.2]) post(b, x, y, z, 2.5)
    for (const z of [-1.2, 1.2]) b.look(-3.4, y + 2.5, z - .07, 3.4, y + 2.66, z + .07, 'planks', '#7a6148'); for (let x = -3.2; x <= 3.3; x += .8) b.look(x - .05, y + 2.66, -1.6, x + .05, y + 2.78, 1.6, 'planks', '#86694c')
    for (const [x1, x2, z] of [[-3, -1, -1.2], [1, 3, 1.2]]) b.box(x1, y - .4, z - .18, x2, y + 1.9, z + .18, 'leaf', '#6c8450'); for (let i = 0; i < 4; i++) { const x = between(b.q, -3, 3), z = between(b.q, -1, 1); b.look(x - .9, y + 2.7, z - .7, x + .9, y + 3.2, z + .7, 'leaf', pick(b.q, K.year.leaves), { rock: 1 + (b.q() * 1e6 | 0) }) }
    b.spot(0, y, 0)
  }],
  // Somebody who was important once.
  statue: [1.3, 1.3, (b, K, y) => {
    const s = K.stone, c = '#6f8f80'; b.box(-1.2, y - .6, -1.2, 1.2, y + .3, 1.2, ...s); b.box(-.75, y + .3, -.75, .75, y + 1.7, .75, ...s); b.look(-.85, y + 1.6, -.85, .85, y + 1.75, .85, ...s); b.look(.75, y + .8, -.4, .78, y + 1.25, .4, 'paint', '#a58a4a')
    for (const z of [-.18, .18]) b.tube(0, y + 1.75, z, 0, y + 2.7, z * .8, .13, 'paint', c, { sides: 8 }); b.tube(0, y + 2.6, 0, 0, y + 3.5, 0, .3, 'paint', c, { sides: 10, r2: .36 }); b.look(-.17, y + 3.55, -.17, .2, y + 3.98, .17, 'paint', c, { rock: 7 }); b.tube(0, y + 3.4, .34, .7, y + 3.9, .5, .1, 'paint', c, { sides: 7 }); b.tube(0, y + 3.4, -.36, .1, y + 2.7, -.5, .1, 'paint', c, { sides: 7 }); b.box(-.3, y + 1.7, -.3, .3, y + 3.9, .3)
  }],
  // A table for two, in stone, and low seats around it.
  tables: [2.3, 1.6, (b, K, y) => { for (const x of [-1.2, 1.2]) { b.box(x - .45, y - .5, -.45, x + .45, y + .78, .45, ...K.stone); b.look(x - .52, y + .78, -.52, x + .52, y + .86, .52, 'concrete', '#c9c6ba'); for (const z of [-1, 1]) b.box(x - .25, y - .4, z - .25, x + .25, y + .45, z + .25, 'concrete', '#b3b0a4') } }]
}
// A roof on posts, round as far as that goes with straight pieces.
function pavilion(b, K, y, R = 2.9) {
  const c = pick(b.q, ['#7d4a3c', '#4f6b62', '#5f6a74']), n = 8, at = (i, r) => { const a = [[1, 0], [.707, .707], [0, 1], [-.707, .707], [-1, 0], [-.707, -.707], [0, -1], [.707, -.707]][i % n]; return [a[0] * r, a[1] * r] }
  b.box(-R * .92, y - 1, -R * .38, R * .92, y + .3, R * .38, ...K.stone); b.box(-R * .38, y - 1, -R * .92, R * .38, y + .3, R * .92, ...K.stone); b.box(-R * .7, y - 1, -R * .7, R * .7, y + .3, R * .7, ...K.stone)
  b.tube(0, y + .2, 0, 0, y + .31, 0, R * 1.02, 'planks', '#b0906a', { sides: 8 })
  for (let i = 0; i < n; i++) { const [x, z] = at(i, R * .84), [u, v] = at(i + 1, R * .84); b.box(x - .09, y + .3, z - .09, x + .09, y + 3, z + .09, 'planks', '#e0dacb'); b.beam(x, y + 2.95, z, u, y + 2.95, v, .12, '#e0dacb', .2, 'planks') }
  b.tube(0, y + 3.05, 0, 0, y + 4.4, 0, R * 1.18, 'corr', c, { sides: 8, r2: .3 }); b.tube(0, y + 4.4, 0, 0, y + 4.9, 0, .3, 'corr', c, { sides: 8, r2: .04 })
  b.lamp(0, y + 3, 0, 1.2); b.spot(0, y + .3, 0); b.nest(0, y + .3, 0); b.take(-R, -R, R, R, y - 2, y + 4)
}
// A flat bridge along x, from one bank to the other.
function bridge(b, x1, x2, z, y, w, legs) {
  b.box(x1, y - .22, z - w, x2, y, z + w, 'planks', '#a98a64'); for (const s of [-1, 1]) { b.look(x1, y - .4, z + s * w - .1, x2, y - .02, z + s * w + .1, 'planks', '#7a6148'); b.rail(x1 + .2, z + s * (w - .06), x2 - .2, z + s * (w - .06), y) }
  for (const x of legs) for (const s of [-1, 1]) b.box(x - .12, y - 5, z + s * (w - .25) - .12, x + .12, y - .2, z + s * (w - .25) + .12, 'planks', '#6d5640')
  b.take(x1 - 1.4, z - w - .2, x2 + 1.4, z + w + .2, y - 4, y + 3, 'way'); b.spot((x1 + x2) / 2, y, z)
}
// A wall that holds the ground back, along x or z: its top goes with the ground at up.
function holds(b, K, along, at, a, e, t, y0, up) {
  const n = Math.max(1, Math.round((e - a) / 2))
  for (let i = 0; i < n; i++) { const p = a + (e - a) * i / n, s = a + (e - a) * (i + 1) / n, y = up((p + s) / 2); if (y < y0 + .25) continue; along === 'x' ? (b.box(p, y0 - .8, at - t, s, y, at + t, ...K.stone), b.look(p, y, at - t - .05, s, y + .1, at + t + .05, 'concrete', '#c4c1b4')) : (b.box(at - t, y0 - .8, p, at + t, y, s, ...K.stone), b.look(at - t - .05, y, p, at + t + .05, y + .1, s, 'concrete', '#c4c1b4')) }
}

// ================ the forms
const FORMS = {
  hill(b, F, K) {
    const { r, shapes, W } = K, h = between(r, 3.4, 4.8), R = between(r, 12.5, 16), round = between(r, .75, 1.15), through = r() < .5, H = through ? Math.max(3.5, h) : h
    K.side = Math.min(W - 3, R * round * between(r, .9, 1.05))
    // On top of a wider one, off to the sides, so that no two of them have the same outline.
    const x = between(r, 4, 9), z = between(r, -9, 9), low = between(r, 1, 1.9)
    shapes.push(bump(0, 0, R, R * round, through ? .42 : between(r, .2, .36), H), K.two(bump(x, z, R * .7, R * .62, .2, low)), (x, z) => -K.two(bump(x, z, 1, 1, 1, 0))(x, z))
    // Level on top, whatever lies next to it.
    K.over.push((v, x, z) => { const d = Math.sqrt(x * x + z * z); return d < 4.4 ? H : d < 7 && v > H ? H : v })
    if (through) {
      K.over.push((v, x, z) => Math.abs(z) <= 2 && Math.abs(x) < K.L - FLAT ? 0 : v); K.main = [[K.L * .6, 0], [0, 0]]
      K.build = b => {
        b.box(-4, H - .4, -3, 4, H, 3, ...K.stone); b.look(-4, H - .01, -3, 4, H + .012, 3, 'sand', '#e6dcc8'); b.take(-5, -2.6, 5, 2.6, 0, 2.6, 'way')
        F.half(() => { for (const s of [-1, 1]) holds(b, K, 'x', s * 2.45, 0, K.L - FLAT - 1, .55, 0, x => Math.max(K.at(x, s * 3), K.at(x + 1, s * 3), K.at(x - 1, s * 3))); b.rail(4, -3, 4, 3, H); b.look(3.9, H - .45, -2, 4.1, H + .05, 2, 'concrete', '#c4c1b4'); b.lamp(2, H - .4, 0, 1); b.spot(2, 0, 0); b.spot(8, 0, 0) })
        top(b, H)
      }
    } else { K.main = [[K.L * .5, between(r, -5, 5)], [R * .5, between(r, -5, 5)], [3.4, 0]]; K.build = b => top(b, H) }
    const what = pick(r, ['pavilion', 'statue', 'rocks', 'tree'])
    const top = (b, H) => {
      if (what === 'pavilion') pavilion(b, K, H, 2.7)
      else if (what === 'statue') { THINGS.statue[2](b, K, H); b.take(-1.3, -1.3, 1.3, 1.3, H - 1, H + 3) }
      else if (what === 'tree') { if (through) THINGS.statue[2](b, K, H); else { tree(b, K, 0, 0, false); hedge(b, K, -2.6, -.5, -1.4, .5, 1.15); hedge(b, K, 1.4, -.5, 2.6, .5, 1.15) } }
      else for (const [x, z, s] of [[-1.4, -.6, 1.2], [1, .5, 1.5]]) { b.rock(x, H - .2, z, s * 2, s * 1.5, s * 1.9, 'rock', '#b7b5aa'); b.take(x - s, z - s, x + s, z + s, H - 1, H + 3) }
      for (const s of [-1, 1]) { b.spot(s * 3.4, H, 0); b.nest(s * 3.2, H, s * 1.2) }
    }
  },
  pond(b, F, K) {
    const { r, shapes, W, two } = K, deep = between(r, 1.3, 1.9), R = between(r, 9, 12.5), long = between(r, .8, 1.3), isle = between(r, 4.4, 5.6)
    K.sea = -.5; K.dry = false; K.wet = true; K.side = Math.min(W - 2.4, R * long + between(r, 1, 3)); K.main = [[K.L * .5, between(r, -3, 3)], [R + 1, 0], [0, 0]]
    const pool = [bump(0, 0, R, R * long, .62, -1), two(bump(between(r, 3, 8), between(r, 4, 9), between(r, 6, 8), between(r, 5, 7), .5, -1)), ...r() < .6 ? [two(bump(between(r, 8, 13), between(r, -12, -6), 6, 5, .4, -1))] : []]
    shapes.push((x, z) => Math.max(-1, pool.reduce((s, f) => s + f(x, z), 0)) * deep, two(bump(between(r, 12, 18), between(r, -15, -8), 9, 8, .2, between(r, 1.6, 2.8))), two(bump(between(r, 13, 20), between(r, 9, 15), 8, 7, .2, between(r, 1.2, 2.4))))
    // The island, and a bank to step onto it from the water.
    K.over.push((v, x, z) => { const t = bump(0, 0, isle, isle, .62, 1)(x, z); return v + (.1 - v) * t })
    K.build = b => { const shut = r() < .6; if (shut) pavilion(b, K, .1, 2.6); else { b.take(-1.5, -1.5, 1.5, 1.5); tree(b, K, 0, 0); hedge(b, K, -2.5, -1.6, -1.5, 1.6, 1.15); hedge(b, K, 1.5, -1.6, 2.5, 1.6, 1.15) }
      F.half(() => { const from = isle * .72, to = shore(K, x => K.at(x, 0), from + 2); bridge(b, from, to, 0, .32, 1.15, [from + 1, (from + to) / 2, to - 1]); if (b.r() < .7) { const e = shore(K, x => K.at(0, x), from + 2); b.across(() => bridge(b, from, e, 0, .32, 1, [from + 1, (from + e) / 2])) }
        for (let i = 0; i < 9; i++) { const x = between(b.q, 2, R), z = between(b.q, -R, R), y = K.at(x, z); if (y < -.45 && y > -1.3 && b.free(x - .5, z - .5, x + .5, z + .5, -3, 2)) for (let j = 0; j < 7; j++) b.tube(x + between(b.q, -.5, .5), y, z + between(b.q, -.5, .5), x + between(b.q, -.6, .6), between(b.q, .1, .7), z + between(b.q, -.6, .6), .025, 'cloth', '#8a9a5c', { sides: 4, r2: .01, cap: false }) } }) }
  },
  brook(b, F, K) {
    const { r, shapes, W } = K, D = between(r, 2.3, 3.1), a = between(r, -7, 7), c = between(r, -5, 5), mid = z => a * (z / W) + c * (z / W) * (z / W) * (z / W), bed = between(r, 1.5, 2.4), zs = [0, between(r, W * .48, W * .72)], flat = [between(r, 5, zs[1] - 4)], banks = between(r, .6, 1.8)
    K.sea = -D + .22; K.dry = false; K.side = zs[1]; K.main = [[K.L * .5, between(r, -4, 4)], [9, 0], [0, 0]]
    // Steep but for a few places where one gets out of it.
    const side = z => { const t = Math.abs(z); return 2.6 + 4.4 * Math.max(soft(1 - Math.abs(t - flat[0]) / 4), soft((t - W + 4) / 4)) }
    shapes.push((x, z) => { const d = Math.abs(x - mid(z)), s = side(z); return d < bed + s ? -D * soft((bed + s - d) / s) : 0 }, (x, z) => { const d = Math.abs(x - mid(z)) - bed - 7.5; return banks * soft(1 - Math.abs(d) / 5) * soft(Math.min(...[-zs[1], 0, zs[1]].map(v => Math.abs(z - v) - 1.5)) / 3) })
    K.build = b => {
      for (const z of [-zs[1], 0, zs[1]]) { const Z = z * F.k, m = mid(z), s = bed + side(z) + .3; if (z || r() < .8) { const roof = !z && r() < .4; bridge(b, m - s, m + s, Z, .08, z ? 1.1 : 1.6, [m - bed - .6, m + bed + .6]); if (roof) { for (const x of [m - s + .4, m - s / 3, m + s / 3, m + s - .4]) for (const v of [-1.62, 1.62]) post(b, x, 0, Z + v, 2.5, '#8a5a44'); b.hull([[m - s, 2.5, Z - 2.1], [m + s, 2.5, Z - 2.1], [m + s, 2.5, Z + 2.1], [m - s, 2.5, Z + 2.1]], [[m - s, 3.6, Z - .05], [m + s, 3.6, Z - .05], [m + s, 3.6, Z + .05], [m - s, 3.6, Z + .05]], 'corr', '#7d4a3c'); b.lamp(m, 2.6, Z) } } }
      for (let z = -W + 3; z < W - 2; z += 5) b.spot(mid(z), -D, z * F.k)
      for (let i = 0; i < 16; i++) { const z = between(b.q, -W, W), x = mid(z) + between(b.q, -bed, bed), s = between(b.q, .3, .6); b.look(x - s, -D - .1, z * F.k - s, x + s, -D + s * .8, z * F.k + s, 'rock', '#aaa99e', { rock: 1 + (b.q() * 1e6 | 0) }) }
    }
  },
  terrace(b, F, K) {
    const { r, shapes, W } = K, one = between(r, 1.15, 1.45), X = Math.round(between(r, 11, 15)), Z = Math.round(between(r, 9, Math.min(13, W - 8))), x = Math.round(between(r, 4, 6)), z = Math.round(between(r, 4, Z - 4)), sunk = r() < .35, two = sunk ? .1 : one * 2, out = [between(r, -Z + 3, Z - 3), between(r, -X + 4, X - 4)], inn = [pick(r, [-1, 1]) * Math.max(0, z - 2), pick(r, [-1, 1]) * Math.max(0, x - 2)]
    K.side = Math.min(W - 2, Z + between(r, 2.6, 4)); K.main = [[X + 5, out[0]], [X + 3, out[0]]]
    K.over.push((v, u, w) => Math.abs(u) <= X && Math.abs(w) <= Z ? one : v * soft((Math.max(Math.abs(u) - X, Math.abs(w) - Z) - 3) / 5), (v, u, w) => Math.abs(u) <= x + (sunk ? 1 : 0) && Math.abs(w) <= z + (sunk ? 1 : 0) ? two : v)
    const n = h => Math.round(h / .25) * .36
    K.build = b => {
      const s = pick(r, ['statue', 'pavilion', 'pool']), y = two
      b.moved(0, 0, () => { if (s === 'pavilion' && x > 3.6 && z > 3.6) pavilion(b, K, y, 2.4); else if (s === 'statue') { THINGS.statue[2](b, K, y); b.take(-1.3, -1.3, 1.3, 1.3, y - 1, y + 3) } else { const c = Math.min(2.2, z - 1.9); for (const [p, e, u, v] of [[-2.4, -c, -2, c], [2, -c, 2.4, c], [-2, -c, 2, -c + .4], [-2, c - .4, 2, c]]) b.box(p, y - .3, e, u, y + .5, v, ...K.stone); b.look(-2, y, -c + .4, 2, y + .3, c - .4, 'dark', '#3f6a70'); b.box(-.35, y, -.35, .35, y + 1.5, .35, ...K.stone); b.take(-2.4, -c, 2.4, c, y - 1, y + 3) } })
      F.half(() => {
        // Walls around it, and stairs up at one place on each side.
        const ring = (A, C, y0, y1, [oz, ox], turn) => {
          const l = n(y1 - y0), g = 1.1, W = turn ? .55 : .5, run = (along, at, lim, o) => { const put = (p, e) => { if (e - p > .2) holds(b, K, along, at, p, e, .55, y0, () => y1 + .06) }; put(-lim - (along === 'x' ? 1 : 0), lim + (along === 'x' ? 1 : 0)) }
          run('z', A + .5, C); run('x', C + .5, A)
          // Up from outside, or down from there where the middle is sunk.
          if (!turn) { b.stairs(A + 1 + l, oz, 'w', y0, y1, 2, ...K.stone); b.take(A, oz - 1.3, A + l + 2.6, oz + 1.3, y0 - 1, y1 + 3, 'way'); b.take(A - 2, oz - 1.3, A, oz + 1.3, y0, y1 + 3, 'way'); b.stairs(ox, C + 1 + l, 'n', y0, y1, 2, ...K.stone); b.take(ox - 1.3, C - 2, ox + 1.3, C + l + 2.6, y0 - 1, y1 + 3, 'way'); b.spot(A - 1, y1, oz); b.spot(ox, y1, C - 1) }
          else { b.stairs(A - l, oz, 'e', y0, y1, 2, ...K.stone); b.take(A - l - 1.6, oz - 1.3, A + 3, oz + 1.3, y0 - 1, y1 + 3, 'way'); b.spot(A + 2, y1, oz); b.spot(A - l - 1, y0, oz) }
        }
        ring(X, Z, 0, one, out); sunk ? ring(x + 1, z + 1, two, one, inn, true) : ring(x, z, one, two, inn)
        // Hedges in rows, as a gardener would have them.
        const rows = 2 + b.r() * 3 | 0; for (let i = 0; i < 24 && i < rows * 6; i++) { const t = b.r() < .5, l = between(b.r, 1.4, 2.8), w = t ? .45 : l, d = t ? l : .45, u = between(b.r, 1, X - .8 - w), v = between(b.r, -Z + .8 + d, Z - .8 - d); if (Math.abs(u) - w < x + 2.4 && Math.abs(v) - d < z + 2.4) continue; if (b.free(u - w, v - d, u + w, v + d, one - .5, one + 2, 1.35)) hedge(b, K, u - w, v - d, u + w, v + d, pick(b.r, [1.1, 1.1, 1.9])) }
        for (const [u, v] of [[X - 1.5, -Z + 1.5], [X - 1.5, Z - 1.5], [0, Z - 1.6], [X / 2, -Z + 1.6]]) { b.spot(u, one, v); b.nest(u, one, v) }
        for (const u of [X + .5, 1]) for (const v of [-Z - .5]) { b.box(u - .45, one + .06, v - .45, u + .45, one + .7, v + .45, ...K.stone); b.look(u - .5, one + .65, v - .5, u + .5, one + 1.5, v + .5, 'leaf', '#748c58', { rock: 3 }) }
      })
    }
  },
  stage(b, F, K) {
    const { r, shapes, W } = K, D = between(r, 2.1, 3), R = between(r, 12.5, 15), round = between(r, .85, 1.1), flat = .4, high = between(r, .5, 1.7)
    K.side = Math.min(W - 2.2, R * round + between(r, -.5, 2)); K.main = [[K.L * .55, between(r, -4, 4)], [R * .5, 0], [4.4, 0]]
    // The earth that was dug out lies around it.
    shapes.push(bump(0, 0, R, R * round, flat, -D), (x, z) => { const a = x / R, c = z / R / round, d = Math.sqrt(a * a + c * c); return high * soft(1 - Math.abs(d - 1.22) / .24) * soft((Math.abs(z) - 2.4) / 3) * soft((Math.abs(x) - 2.4) / 3) })
    const roof = pick(r, ['shell', 'flat', 'none']), across = r() < .5
    K.build = b => {
      const y = -D + .8, g = () => {
        b.box(-3.4, -D - .5, -2.6, 3.4, y, 2.6, 'planks', '#8f7350'); b.look(-3.5, y - .12, -2.7, 3.5, y + .01, 2.7, 'planks', '#a98a64'); b.take(-3.6, -2.8, 3.6, 2.8, y - 1, y + 4)
        for (const s of [-1, 1]) for (let i = 0; i < 2; i++) b.box(s * 3.4, -D - .3, -.9, s * (3.4 + .4 * (2 - i)), -D + .27 * (i + 1), .9, 'planks', '#7a6148', { step: true })
        for (const x of [-3, 3]) for (const z of [-2.3, 2.3]) if (roof !== 'none') b.box(x - .1, y, z - .1, x + .1, y + 3, z + .1, 'steel', DARK)
        if (roof === 'flat') { b.box(-3.7, y + 3, -2.9, 3.7, y + 3.2, 2.9, 'corr', '#8a9496'); for (const x of [-2, 2]) b.lamp(x, y + 3, 0, 1.3) }
        if (roof === 'shell') { b.shell(-3.6, y + 2.6, 0, 3.6, y + 2.6, 0, 2.9, 0, .5, 'panel', '#d9d4c4', { sides: 24 }); b.shell(-3.6, y + 2.6, 0, 3.6, y + 2.6, 0, 2.8, 0, .5, 'panel', '#b9b4a6', { sides: 24, inner: true }); b.lamp(0, y + 4.6, 0, 1.4) }
        // What a band left there.
        for (const [x, z, h] of [[-2.3, 1.7, 1.5], [2.3, -1.7, 1.5], [0, 0, .9]]) { b.box(x - .5, y, z - .45, x + .5, y + h, z + .45, 'dark', '#2c3235'); b.look(x - .4, y + .1, z - .48, x + .4, y + h - .1, z + .48, 'vent', GRAY) }
        b.spot(1.3, y, 1.3); b.spot(-1.3, y, -1.3); b.nest(-2.6, y, -1.8)
      }
      across ? b.across(g) : g()
      // Seats, in straight rows with a way between them.
      F.half(() => { const n = 3 + b.r() * 2 | 0; for (let i = 0; i < n; i++) { const a = flat * R + .9 + i * 1.75, put = (x1, z1, x2, z2) => { if (!b.free(x1, z1, x2, z2, -9, 9)) return; const e = low(b, K, x1, z1, x2, z2), [X1, Z1] = b.at(x1, z1), [X2, Z2] = b.at(x2, z2), h = K.land.range(Math.min(X1, X2), Math.min(Z1, Z2), Math.max(X1, X2), Math.max(Z1, Z2))[1]; if (h - e > 1) return; b.box(x1, e - .3, z1, x2, h + .42, z2, 'concrete', '#bdbaac'); b.look(x1, h + .42, z1, x2, h + .48, z2, 'planks', '#a07850'); b.take(x1, z1, x2, z2, e - 1, h + 2) }; const l = 2 + i * .7; for (const s of [-1, 1]) { put(Math.min(s * 1.3, s * (1.3 + l)), a * round, Math.max(s * 1.3, s * (1.3 + l)), a * round + .55); if (i % 2 === 0) put(a, Math.min(s * 1.6, s * (1.6 + l)), a + .55, Math.max(s * 1.6, s * (1.6 + l))) } } for (const [x, z] of [[R * .9, 3], [R * .7, R * round * .7], [2, R * round], [R * .5, 0]]) { b.spot(x, K.at(x, z), z); b.nest(x, K.at(x, z), z) } })
    }
  },
  meadow(b, F, K) {
    const { r, shapes, W, L, two } = K, put = [], n = 4 + r() * 4 | 0
    K.main = r() < .6 ? [[L * .5, between(r, -7, 7)], [L * .2, between(r, -6, 6)], [0, 0]] : false; K.more = 0
    // Each of them away from the others, high and low in turns.
    for (let i = 0; i < 90 && put.length < n; i++) { const R = between(r, 6.5, 11.5), x = between(r, 1, L - 13), z = between(r, -W + 1, W - 1); if (put.some(p => [1, -1].some(s => { const a = p[0] - x * s, c = p[1] - z * s; return Math.sqrt(a * a + c * c) < (p[2] + R) * .62 }))) continue; if (Math.sqrt(x * x + z * z) < R * .62) continue; put.push([x, z, R]); const up = put.length % 3 || put.length === 1; shapes.push(two(bump(x, z, R, R * between(r, .7, 1.3), between(r, .1, .4), up ? R * between(r, .24, .42) : -R * between(r, .18, .27)))) }
    if (r() < .6) shapes.push(bump(0, 0, 6, 6, .2, pick(r, [1.6, 2.2, -1.4])))
  }
}
// How far it is to dry ground.
function shore(K, h, from) { let x = from; while (x < 24 && (h(x) < -.02 || h(x + .6) < -.05)) x += .25; return x + .5 }

// ================ around it: a fence, a street, and the city
function rim(b, F, K) {
  const { q } = b, { LONG: L, SIDE: W } = F, { land } = K, c = '#3a4540'
  for (const [x1, z1, x2, z2] of [[-L - .4, -W - .4, L + .4, -W], [-L - .4, W, L + .4, W + .4], [-L - .4, -W, -L, W], [L, -W, L + .4, W]]) b.box(x1, -8, z1, x2, 40, z2, null, '', { thin: true, air: true })
  const run = (along, at, a, e) => {
    const n = Math.round((e - a) / 3.6), w = (e - a) / n
    for (let i = 0; i <= n; i++) {
      const p = a + w * i, [x, z] = along ? [p, at] : [at, p], y = land.at(x, z); b.look(x - .3, y - 1, z - .3, x + .3, y + 2.6, z + .3, ...K.stone); b.look(x - .36, y + 2.6, z - .36, x + .36, y + 2.72, z + .36, 'concrete', '#c4c1b4'); if (i === n) break
      const s = p + w, [u, v] = along ? [s, at] : [at, s], t = land.at(u, v), lo = Math.min(y, t), hi = Math.max(y, t)
      along ? b.box(p, lo - 1, at - .16, s, hi + .5, at + .16, ...K.stone) : b.box(at - .16, lo - 1, p, at + .16, hi + .5, s, ...K.stone)
      for (const h of [.62, 2.1]) b.beam(x, hi + h, z, u, hi + h, v, .05, c)
      for (let k = 1; k < 16; k++) { const m = p + w * k / 16; along ? b.look(m - .014, hi + .5, at - .014, m + .014, hi + 2.3, at + .014, 'paint', c) : b.look(at - .014, hi + .5, m - .014, at + .014, hi + 2.3, m + .014, 'paint', c) }
    }
  }
  for (const s of [-1, 1]) { run(1, s * (W + .25), -L - .25, L + .25); run(0, s * (L + .25), -W - .25, W + .25) }
  const X = land.X, Z = land.Z
  for (const s of [-1, 1]) {
    const on = (a, e, y, ...m) => { b.look(-X - e, -.6, s * (Z + a), X + e, y, s * (Z + e), ...m); b.look(s * (X + a), -.6, -Z - a, s * (X + e), y, Z + a, ...m) }
    on(0, 3, .02, 'concrete', '#b9b7ae'); on(3, 12, -.12, 'concrete', '#6c6f70'); on(12, 15, .02, 'concrete', '#b9b7ae')
    b.look(s * (X + 15), -.7, -300, s * 300, 0, 300, 'concrete', '#8d8e88', { far: true }); b.look(-X - 15, -.7, s * (Z + 15), X + 15, 0, s * 300, 'concrete', '#8d8e88', { far: true })
    for (let x = -X; x < X; x += 5) b.look(x, -.13, s * (Z + 7.4), x + 2.4, -.11, s * (Z + 7.6), 'paint', '#d6d4c8')
    // Cars at the kerb, and trees along the street.
    for (let x = -X + 4; x < X - 4; x += between(q, 5.4, 13)) PROPS.car[3]({ ...only(b) }, q, x, -.12, s * (Z + 4.3), false)
    for (let x = -X; x < X + 2; x += 9 + q() * 4) leafy(b, K, x, s * (Z + 13.4)); for (let z = -Z; z < Z; z += 9 + q() * 4) leafy(b, K, s * (X + 13.4), z)
    // Houses on the other side of it, wall to wall.
    for (const along of [0, 1]) { const A = along ? X : Z, at = (along ? Z : X) + 15; for (let p = -A - 15; p < A + 12;) { const w = between(q, 10, 16); front(b, along, s, at, p, p + w); p += w } }
    b.sign({ x: s * (L - .05), y: 2.1, z: 0, face: s < 0 ? 'e' : 'w', w: 3.4, h: .75, text: s < 0 ? 'BLUE' : 'RED', bg: s < 0 ? '#1f5c95' : '#98352a' })
  }
}
// A house that is only seen from the front, a shop below and rows of windows above.
function front(b, along, s, at, a, e) {
  const { q } = b, floors = 3 + q() * 5 | 0, H = 4 + floors * 3.1, [m, c] = pick(q, [['brick', '#b0806a'], ['brick', '#c2a68c'], ['plaster', '#d6c9ae'], ['plaster', '#b9c0b8'], ['concrete', '#c4beb0'], ['brick', '#9a7466'], ['plaster', '#d0b0a0']]), shade = pick(q, ['#8a4a3e', '#4a6a74', '#6a7a52', '#a5803e', '#3f4a54'])
  const put = (u, y, d, v, t, g, ...o) => { const [k, n] = [s * (at + d), s * (at + g)]; along ? b.look(u, y, k, v, t, n, ...o) : b.look(k, y, u, n, t, v, ...o) }
  put(a, -.1, 0, e, H, 11, m, c); put(a, H, -.25, e, H + .5, .6, 'concrete', '#cfcabc'); put(a, 3.5, -.12, e, 3.8, .1, 'concrete', '#cfcabc')
  const n = Math.floor((e - a - 1) / 2.5), w = (e - a) / n
  put(a + .5, .7, -.05, e - .5, 2.9, .1, 'dark', '#222a2e'); put(a + .4, 2.9, -.1, e - .4, 3.45, .1, 'paint', shade); if (q() < .6) put(a + .6, 2.5, -1.5, e - .6, 2.62, 0, 'cloth', shade)
  for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) { const x = a + w * (i + .5), y = 4.7 + f * 3.1; put(x - .6, y, -.04, x + .6, y + 1.6, .1, 'dark', '#2a3338'); put(x - .7, y - .14, -.14, x + .7, y, .1, 'concrete', '#cfcabc'); if (f === floors - 1 || q() < .12) put(x - .05, y, -.06, x + .05, y + 1.6, .1, 'paint', '#d8d4c8') }
}
// Draws like a Build, but nothing of it is solid.
const only = b => ({ q: b.q, look: (...a) => b.look(...a), box: (x1, y1, z1, x2, y2, z2, m, c) => m && b.look(x1, y1, z1, x2, y2, z2, m, c), beam: (...a) => b.beam(...a), tube: (ax, ay, az, bx, by, bz, r, m, c, o) => b.tube(ax, ay, az, bx, by, bz, r, m, c, { ...o, solid: false }), hull: (...a) => b.hull(...a), shell: (...a) => b.shell(...a) })
function leafy(b, K, x, z) { const { q } = b, h = between(q, 7, 11); b.tube(x, 0, z, x, h * .6, z, .2, 'planks', '#6b5845', { sides: 6, r2: .1, cap: false }); for (let i = 0; i < 2; i++) { const s = between(q, 1.9, 2.7), u = x + between(q, -.8, .8), v = z + between(q, -.8, .8), y = h * (.36 + i * .2); b.look(u - s, y, v - s, u + s, y + s * 1.5, v + s, 'leaf', pick(q, K.year.leaves), { rock: 1 + (q() * 1e6 | 0) }) } }
