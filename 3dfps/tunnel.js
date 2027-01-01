// Deep under the city, in the dark, and the only way is up: through dug-out caves,
// mines, bunkers, drains and an old metro, with a ladder or a lift to the next
// depth. Nothing is square that somebody dug. They break through the walls, push up
// the floor, let themselves down through shafts, and the great ones take the lift.
import { Build, DARK, RUST, YELLOW } from './build.js'
import { Keep, between, pick, shuffle, snake, other, step } from './keep.js'
import { cover, PROPS, footed } from './props.js'

// B: how large a part is, of N times N squares of C. UP: from one depth to the next.
const C = 2, N = 11, B = C * N, GX = 4, GZ = 3, PARTS = 10, UP = 6, TOP = 5.2
const opens = n => n ? n * 2 + 1 : 0
const LOOKS = {
  cave: { m: 'rock', c: '#8d7a66', floor: ['dirt', '#7d6a54'], roof: ['rock', '#6f6154'], h: [3.2, 4.4], rough: 1 },
  mine: { m: 'rock', c: '#9b8c7c', floor: ['dirt', '#94826a'], roof: ['rock', '#7f7468'], h: [2.9, 3.4], rough: .6, l: [['skip', 2], ['crates', 2], ['barrels', 2], ['sleepers', 2]] },
  bunker: { m: 'concrete', c: '#8f978d', floor: ['concrete', '#7f847e'], roof: ['concrete', '#7a807b'], h: [3.4, 4], l: [['console', 2], ['machine', 2], ['bunk', 2], ['crates', 2], ['lockers', 2], ['boiler', 1]] },
  sewer: { m: 'brick', c: '#8a9079', floor: ['concrete', '#747a66'], roof: ['brick', '#6f7566'], h: [3.2, 3.8], l: [['pipes', 2], ['pump', 2], ['barrels', 2]] },
  nest: { m: 'rock', c: '#75706a', floor: ['dirt', '#5d5548'], roof: ['rock', '#57524c'], h: [3.6, 4.6], rough: 1 },
  crypt: { m: 'brick', c: '#a39a86', floor: ['brick', '#7f786a'], roof: ['brick', '#7d7566'], h: [3, 3.5], l: [['tomb', 5], ['stones', 1]] },
  metro: { m: 'brick', c: '#b9bdb4', floor: ['concrete', '#a3a39c'], roof: ['concrete', '#8a8a85'], h: [4, 4.6], l: [['seats', 4], ['barrier', 1], ['crates', 1], ['fuse', 1]] }
}
// What there is in each of them, and how likely. What is in the fifth part is given
// where something was left there.
export const TUNNELS = {
  mine: { name: 'The old mine', pool: [['mine', 4], ['cave', 2], ['sewer', 1], ['crypt', 1], ['nest', 1]], boss: ['The Weaver', 'Shaft Mother'], form: 'queen' },
  bunker: { name: 'The bunker', pool: [['bunker', 4], ['cave', 1], ['mine', 1], ['sewer', 1], ['nest', 1]], fifth: 'bunker', boss: ['Number Seven', 'The Warden Below'], form: 'boss', find: ['urchin', o => o.from === 9, 'in the bunker'] },
  sewer: { name: 'The drains', pool: [['sewer', 4], ['cave', 1], ['crypt', 2], ['bunker', 1], ['nest', 1]], fifth: 'nest', boss: ['Drain King', 'What the Drains Hid'], form: 'king', find: ['salamander', o => o.from === 9, 'where they burned out the nests'] },
  deep: { name: 'The deep nest', pool: [['cave', 3], ['nest', 3], ['mine', 1], ['crypt', 1]], fifth: 'nest', boss: ['The Pale Weaver', 'Mother of Eight'], form: 'queen', find: ['salamander', o => o.from === 9, 'where they burned out the nests'] },
  tombs: { name: 'The catacombs', pool: [['crypt', 4], ['cave', 2], ['sewer', 1], ['mine', 1]], boss: ['The Bone Warden', 'The Last Abbot'], form: 'boss' }
}
// From the bottom up: never the same twice in a row, and the metro at the top.
function plan(r, P) {
  const all = P.pool.flatMap(([k, n]) => Array(n).fill(k)), out = [pick(r, ['cave', 'cave', all[0]])], metros = r() < .5 ? 2 : 1
  while (out.length < PARTS - metros) { const n = out.length, l = all.filter(k => k !== out[n - 1] && !(n === 3 && k === P.fifth)); out.push(n === 4 && P.fifth ? P.fifth : pick(r, l)) }
  while (out.length < PARTS) out.push('metro')
  return out
}

export function tunnel(r, q, kind) {
  const b = new Build(r, q), k = new Keep(b), P = TUNNELS[kind], fires = []
  let way
  while (!(way = snake(r, GX, GZ, PARTS))) { /* another try */ }
  // Where it goes up, and how: not at the same places each time, but there is always
  // one lift.
  const turns = shuffle(r, [0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 3 + (r() * 3 | 0)).sort((a, c) => a - c), ways = shuffle(r, ['lift', ...turns.slice(1).map(() => pick(r, ['ladder', 'ladder', 'lift']))]), list = plan(r, P), floor = n => (turns.filter(t => t < n).length - turns.length) * UP
  const parts = way.map(([i, j, on], n) => {
    const what = list[n], look = LOOKS[what], t = turns.indexOf(n)
    return { n, x: (i - (GX - 1) / 2) * B, z: (j - (GZ - 1) / 2) * B, y: floor(n), H: between(r, ...look.h), what, look, on: n < PARTS - 1 ? on : '', came: n ? other[way[n - 1][2]] : '', row: 3 + (r() * 4 | 0), by: t < 0 ? 'dig' : ways[t], o: { from: opens(n), until: n < PARTS - 1 ? opens(n + 1) : 99 }, open: new Set(), ring: { n: [], s: [], w: [], e: [] } }
  })
  parts.forEach((c, n) => { if (n) { c.in = parts[n - 1].row; c.inBy = parts[n - 1].by } })
  for (const c of parts) part(k, c, r, q, fires, P)
  for (const c of parts) if (c.on) link(k, c, parts[c.n + 1], r, q)
  return {
    b, ...k.parts, forms: parts.map(c => c.what + ' ' + (c.form || '-')), plan: {}, sea: -60, drowned: -40, long: GX * B / 2 + 1, wide: GZ * B / 2 + 1, levels: [...turns, 0].map((_, i) => (i - turns.length) * UP), least: 60, inside: true, fires, middle: { name: 'Tunnels', x: 6, z: 6 }, warn: 'It falls in: go on!', ends: 'Daylight', mark: n => { const d = parts.findLast(c => c.o.from <= n).y; return d ? `${-d * 2} m down` : 'Almost out' },
    // Quiet for a while, and then all at once.
    much: 1.1, lies: .5, pace: { gap: .38, most: 1.25, swift: 1.06, burst: 7, lull: 6.5 },
    foes: [...shuffle(r, ['spider', ...shuffle(r, ['spitter', 'brood', 'raptor', 'hulk']).slice(0, 2)]), 'boss'], cast: { army: .15, pests: shuffle(r, ['rats', 'crawler']), boss: P.form, mix: { spider: .3, crawler: .22 } }, boss: pick(r, P.boss), ...P.find && { find: P.find }
  }
}

const key = (i, j) => i + j * N
// The squares in the wall on side f: u along it, v inwards from it.
const cell = (f, u, v) => f === 'n' ? [u, v] : f === 's' ? [u, N - 1 - v] : f === 'w' ? [v, u] : [N - 1 - v, u]

// How each kind may be dug ('' is its own old way), as squares from 1 to 9 that are
// hollow. There are always two ways around, or they would stand in line.
const FORMS = { cave: ['', '', 'ring', 'lobes', 'lobes', 'worms', 'worms'], nest: ['', 'lobes', 'worms', 'ring'], mine: ['', '', 'drifts', 'ring', 'worms'], bunker: ['', 'cells', 'cells', 'cross', 'ring'], crypt: ['', 'nave', 'cross', 'ring'], sewer: ['', '', 'drifts', 'cross'] }
const fields = (...l) => l.flatMap(([i1, j1, i2, j2]) => { const out = []; for (let i = i1; i <= i2; i++) for (let j = j1; j <= j2; j++) out.push(key(i, j)); return out }), swap = (r, l) => r() < .5 ? l : l.map(v => key(v / N | 0, v % N))
const SHAPES = {
  // Around a core that nobody dug, with a cut through it now and then.
  ring: r => { const w = pick(r, [2, 2, 3]), l = fields([1, 1, 9, w], [1, 10 - w, 9, 9], [1, 1, w, 9], [10 - w, 1, 9, 9]); return r() < .5 ? [...l, ...swap(r, fields([1, 5, 9, 5 + (r() * 2 | 0)]))] : l },
  // Round chambers, each open to the next.
  lobes: r => { const l = shuffle(r, [[3, 3], [7, 3], [7, 7], [3, 7]]), n = r() < .5 ? 4 : 3, out = []; l.slice(0, n).forEach(([i, j]) => { const R = between(r, 1.9, 2.5); for (let a = 1; a < 10; a++) for (let e = 1; e < 10; e++) if (Math.hypot(a - i, e - j) <= R) out.push(key(a, e)) }); return [...out, ...fields([4, 4, 6, 6], [2, 2 + (r() * 2 | 0), 8, 4], [2, 6, 8, 7], [2, 3, 3, 7], [7, 3, 8, 7]).filter(() => r() < .93)] },
  // Passages that turn, two wide, on a coarse net of which some threads are missing.
  worms: r => { const at = [1, 4 + (r() * 2 | 0), 8], out = [], miss = r() * 12 | 0; let n = 0; for (let a = 0; a < 3; a++) for (let e = 0; e < 3; e++) { out.push(...fields([at[a], at[e], at[a] + 1, at[e] + 1])); if (a < 2 && n++ !== miss) out.push(...fields([at[a], at[e], at[a + 1], at[e] + 1])); if (e < 2 && n++ !== miss) out.push(...fields([at[a], at[e], at[a] + 1, at[e + 1]])) } return [...out, ...pick(r, [[], fields([1, 1, 4, 4]), fields([6, 6, 9, 9]), fields([3, 3, 7, 7])])] },
  // Three long ones side by side, joined at the ends and somewhere between.
  drifts: r => { const c = 3 + (r() * 2 | 0), d = 6 + (r() * 2 | 0); return swap(r, [...fields([1, 1, 9, 2], [1, 4, 9, 6], [1, 8, 9, 9], [1, 1, 2, 9], [8, 1, 9, 9], [c, 2, c + 1, 4], [d, 6, d + 1, 8])]) },
  // A corridor with rooms on both sides, which also lead into each other.
  cells: r => swap(r, [...fields([1, 4, 9, 6], [1, 1, 2, 2], [4, 1, 6, 2], [8, 1, 9, 2], [1, 8, 3, 9], [5, 8, 9, 9]), ...[1, 5, 8, 2, 6, 9].flatMap((i, n) => fields([i, n < 3 ? 3 : 7, i, n < 3 ? 3 : 7])), ...fields([3, 1, 3, 1], [7, 2, 7, 2], [4, 9, 4, 9], [2, 3, 2, 3], [8, 7, 8, 7])]),
  // Four rooms about a crossing.
  cross: r => { const p = pick(r, [4, 5, 6]), q = pick(r, [4, 5, 6]), out = fields([1, 1, 9, 9]).filter(v => v % N !== p && (v / N | 0) !== q); return [...out, ...fields([p, 2, p, 3], [p, 7, p, 8], [2, q, 3, q], [7, q, 8, q]), ...(r() < .5 ? fields([p - 1, q - 1, p + 1, q + 1]) : [])] },
  // Long and high in the middle, with aisles behind the pillars.
  nave: r => swap(r, fields([1, 1, 9, 9]).filter(v => { const i = v % N, j = v / N | 0; return !((j === 3 || j === 7) && i % 2 === 0) && !((j < 2 || j > 8) && (i < 2 || i > 8)) }))
}

function part(k, c, r, q, fires, P) {
  const { b } = k, { x, y, z, H, look, what, o, open, n } = c, at = i => (i - (N - 1) / 2) * C, rock = new Set()
  k.region(x - B / 2, z - B / 2, x + B / 2, z + B / 2, y - 1, y + H + 1.6, o, [x, y, z])
  // ---- what is hollow
  for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) open.add(key(i, j))
  const fill = (i, j) => { if (i > 0 && j > 0 && i < N - 1 && j < N - 1) { open.delete(key(i, j)); rock.add(key(i, j)) } }
  const used = (f, u) => c.ring[f].some(([a, e]) => u >= a - 1 && u <= e + 1)
  if (c.came) { c.ring[c.came].push([c.in, c.in + 1]) } if (c.on) c.ring[c.on].push([c.row, c.row + 1])
  const form = c.form = pick(r, FORMS[what] || ['']), dug = SHAPES[form]
  if (dug) { const keep = new Set(dug(r)); for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) if (!keep.has(key(i, j))) fill(i, j) }
  else if (what === 'cave' || what === 'nest') {
    // Corners that were never dug, and pillars that hold it up.
    for (const [i, j, s, t] of [[1, 1, 1, 1], [N - 2, 1, -1, 1], [1, N - 2, 1, -1], [N - 2, N - 2, -1, -1]]) { const d = 1 + (r() * 3 | 0); for (let a = 0; a < d; a++) for (let e = 0; e < d - a; e++) fill(i + a * s, j + e * t) }
    for (const [i, j] of shuffle(r, [[4, 4], [6, 6], [4, 6], [6, 4]]).slice(0, 1 + (r() * 2 | 0))) { fill(i, j); for (const [a, e] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (r() < .4) fill(i + a, j + e) }
  } else if (what === 'mine') {
    const t = r() < .5; for (const i of [3, 7]) for (const [a, e] of [[2, 4], [6, 8]]) if (r() < .85) for (let j = a + (r() < .3 ? 1 : 0); j <= e - (r() < .3 ? 1 : 0); j++) t ? fill(j, i) : fill(i, j)
  } else if (what === 'crypt') {
    // Vaults in two rows, with a way down the middle and across.
    for (const i of [2, 8]) for (const j of [3, 7]) { if (r() < .8) fill(i, j); if (r() < .5) fill(i === 2 ? 3 : 7, j) }
  } else if (what === 'bunker') { const t = r() < .5, i = pick(r, [4, 5, 6]); for (let j = 1; j < N - 1; j++) if (![2, 3, 7, 8].includes(j)) t ? fill(j, i) : fill(i, j) }
  // In front of every way in and out there is room.
  for (const [f, u] of [[c.came, c.in], [c.on, c.row]]) if (f) for (let a = 0; a < 2; a++) for (let v = 1; v < 4; v++) { const [i, j] = cell(f, u + a, v); open.add(key(i, j)); rock.delete(key(i, j)) }
  // All of it hangs together, or else it is one large room.
  if (dug) { const seen = new Set([open.values().next().value]); for (const v of seen) for (const d of [1, -1, N, -N]) if (open.has(v + d)) seen.add(v + d); if (seen.size < open.size) { for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) open.add(key(i, j)); rock.clear(); c.form = '' } }
  for (const [f, u] of [[c.came, c.in], [c.on, c.row]]) if (f) for (let a = 0; a < 2; a++) { open.add(key(...cell(f, u + a, 0))); for (let v = 0; v < 3; v++) { const [i, j] = cell(f, u + a, v); b.take(x + at(i) - 1, z + at(j) - 1, x + at(i) + 1, z + at(j) + 1, y, y + 3, 'way') } }
  // The middle of it is where one can stand.
  { const [i, j] = [...open].map(v => [v % N, v / N | 0]).filter(([i, j]) => i && j && i < N - 1 && j < N - 1).sort((p, q) => Math.hypot(p[0] - 5, p[1] - 5) - Math.hypot(q[0] - 5, q[1] - 5))[0]; k.regions.at(-1).at = k.b.at(x + at(i), z + at(j)).toSpliced(1, 0, y) }
  const free = (f, u) => u > 0 && u < N - 1 && !used(f, u), holes = [], lows = []
  // ---- where they dig through: in, and around a corner
  let digs = 0
  for (const f of shuffle(r, ['n', 's', 'w', 'e', 'n', 's', 'w', 'e'])) {
    if (digs > 2) break
    const s = r() < .5 ? 1 : -1, u = 2 + (r() * 7 | 0), l = [0, 1, 2].map(i => u + i * s)
    if (!l.every(v => free(f, v)) || !open.has(key(...cell(f, u, 1)))) continue
    c.ring[f].push([Math.min(...l), Math.max(...l)])
    for (const v of l) { const p = cell(f, v, 0); open.add(key(...p)); lows.push(p) }
    const [i, j] = cell(f, u, 0), [e, g] = cell(f, l[2], 0), X = x + at(i), Z = z + at(j), late = digs && { from: o.from + (digs - 1), late: 5 + r() * 9 }
    k.hole(x + at(e), y, z + at(g), { ...o, near: 4.5, ...late })
    b.take(X - 1, Z - 1, X + 1, Z + 1, y, y + 3, 'way'); { const [a, d] = cell(f, u, 1); b.take(x + at(a) - 1, z + at(d) - 1, x + at(a) + 1, z + at(d) + 1, y, y + 3, 'way') }
    // It goes on round the corner, where nobody sees who waits. Rock on the far side.
    { const [dx, dz] = step[f], w = Math.abs(dx), t = Math.abs(dz), run = (from, to, v1, v2, m, c) => { const [p1, p2] = [from, to].map(i => cell(f, l[i], 0)).map(([i, j]) => [x + at(i), z + at(j)]), lo = [Math.min(p1[0], p2[0]), Math.min(p1[1], p2[1])], hi = [Math.max(p1[0], p2[0]), Math.max(p1[1], p2[1])], v = [v1, v2]; b.box(lo[0] - t + w * Math.min(...v.map(i => i * dx)), y - .4, lo[1] - w + t * Math.min(...v.map(i => i * dz)), hi[0] + t + w * Math.max(...v.map(i => i * dx)), y + H + .1, hi[1] + w + t * Math.max(...v.map(i => i * dz)), m, c) }; run(1, 2, -1, -.6, look.m, look.c); run(0, 2, .85, 1, 'rock', '#4a3f35') }
    // Nothing shows that it is there, but for cracks, until it breaks.
    if (digs) b.gate({ open: late.from, late: late.late }, h => { const [dx, dz] = step[f], w = Math.abs(dx), t = Math.abs(dz), px = X - dx * .75, pz = Z - dz * .75; h.box(px - .25 * w - t, y, pz - .25 * t - w, px + .25 * w + t, y + H, pz + .25 * t + w, look.m, look.c); for (const [a, e, y1] of [[-.5, .1, .3], [-.2, .5, .9], [.1, .3, 1.5], [-.6, -.3, 1.2]]) h.look(px - dx * .27 + a * t - .02 * w, y + y1, pz - dz * .27 + a * w - .02 * t, px - dx * .27 + e * t + .02 * w, y + y1 + .08, pz - dz * .27 + e * w + .02 * t, 'dark', '#15110d') })
    digs++
  }
  // ---- the lift that is not for the living, or a pit for what is too large for it
  const great = (() => {
    for (const f of shuffle(r, ['n', 's', 'w', 'e'])) for (const u of shuffle(r, [2, 3, 4, 5, 6, 7])) if (free(f, u) && free(f, u + 1) && open.has(key(...cell(f, u, 1))) && open.has(key(...cell(f, u + 1, 1)))) return [f, u]
    return null
  })()
  if (great && !/cave|nest/.test(what)) {
    const [f, u] = great, [dx, dz] = step[f], [i, j] = cell(f, u, 0), [e, g] = cell(f, u + 1, 0), X = x + (at(i) + at(e)) / 2, Z = z + (at(j) + at(g)) / 2, w = Math.abs(dx), t = Math.abs(dz)
    c.ring[f].push([u, u + 1]); open.add(key(i, j)); open.add(key(e, g)); holes.push([X - .8 * w - 1.6 * t, Z - .8 * t - 1.6 * w, X + .8 * w + 1.6 * t, Z + .8 * t + 1.6 * w])
    // The cage, half open, with a light over it.
    const put = (a, y1, v, d, y2, h, m, i) => b.look(X - dx * 1 + a * t - v * dx, y + y1, Z - dz * 1 + a * w - v * dz, X - dx * 1 + d * t - h * dx, y + y2, Z - dz * 1 + d * w - h * dz, m, i)
    for (const s of [-1, 1]) { put(s * 1.25, 0, -.1, s * 2, 2.9, .1, 'steel', '#6a7478'); put(s * 1.32, 1, .1, s * 1.9, 1.5, .13, 'hazard', '#ffffff') } put(-2, 2.9, -.1, 2, H, .1, 'steel', '#59636a'); put(-.5, 3, .1, .5, 3.2, .14, 'glow', '#ff5a3a')
    for (let a = -1.8; a < 2; a += .6) b.beam(X + dx * .9 + a * t, y, Z + dz * .9 + a * w, X + dx * .9 + a * t, y + H, Z + dz * .9 + a * w, .06, '#3a4246')
    for (const s of [-1, 1]) b.beam(X + s * .9 * t, y + H - .6, Z + s * .9 * w, X + s * .9 * t, y + TOP + 2, Z + s * .9 * w, .05, '#22282b')
    k.comes([[X, y + H + .2, Z], [X, y + .2, Z], [X - dx * 2.6, y, Z - dz * 2.6]], { ...o, for: 'great', how: 'climb', time: 2.6, near: 3 }); { const [a, d] = [X - dx * 2, Z - dz * 2]; b.take(a - 1.6, d - 1.6, a + 1.6, d + 1.6, y, y + 3, 'way') }
  }
  const drain = what === 'sewer' ? channel(c, r) : null
  if (drain) b.take(drain[0] - .3, drain[1] - .3, drain[2] + .3, drain[3] + .3, y - 1, y + 2)
  // ---- through the floor and the ceiling, in the middle of a square
  const inner = shuffle(r, [...open].map(v => [v % N, v / N | 0]).filter(([i, j]) => i > 1 && j > 1 && i < N - 2 && j < N - 2)), spot = (near = 2.4) => { const p = inner.findIndex(([i, j]) => !holes.some(h => Math.hypot((h[0] + h[2]) / 2 - x - at(i), (h[1] + h[3]) / 2 - z - at(j)) < near * 2) && b.free(x + at(i) - 1, z + at(j) - 1, x + at(i) + 1, z + at(j) + 1, y, y + 2)); return p < 0 ? null : inner.splice(p, 1)[0].map((v, i) => (i ? z : x) + at(v)) }
  if (/cave|nest/.test(what) || !great) { const s = spot(); if (s) { b.look(s[0] - 1.5, y - .3, s[1] - 1.5, s[0] + 1.5, y + .34, s[1] + 1.5, 'dirt', '#5c4b3a', { rock: 7 + n }); k.rises(s[0], y, s[1], { ...o, for: 'great', time: 2.4, near: 3 }); b.take(s[0] - 1.2, s[1] - 1.2, s[0] + 1.2, s[1] + 1.2, y, y + 2) } }
  const shafts = 1 + (r() < .6 ? 1 : 0)
  for (let i = 0; i < shafts; i++) { const s = spot(); if (!s) break; const [X, Z] = s; holes.push([X - .8, Z - .8, X + .8, Z + .8]); k.drops(X, y + H - .3, Z, y, { ...o, near: 3.4 }); for (const e of [-.2, .2]) b.beam(X + .74, y + H - .9, Z + e, X + .74, y + TOP + 1.4, Z + e, .05, RUST); for (let t = 0; t < 7; t++) b.beam(X + .74, y + H - .8 + t * .35, Z - .2, X + .74, y + H - .8 + t * .35, Z + .2, .04, RUST) }
  for (let i = 0; i < 2; i++) { const s = spot(1.4); if (!s) break; const [X, Z] = s; if (look.m === 'rock') { b.look(X - .95, y - .25, Z - .95, X + .95, y + .2, Z + .95, 'dirt', '#66543f', { rock: 90 + n * 3 + i }) } else { b.look(X - .6, y, Z - .6, X + .6, y + .015, Z + .6, 'dark', '#070808'); b.look(X + .5, y, Z - .7, X + 1.5, y + .1, Z + .5, 'grate', '#7b8488') } k.rises(X, y, Z, { ...o, near: 3.2 }) }

  // ---- floor, ceiling and all that is not hollow
  const shaft = c.on && c.by !== 'dig' ? mouth(c, 1.7) : null
  b.slab(x - B / 2, z - B / 2, x + B / 2, z + B / 2, y, .5, ...look.floor, drain ? [drain] : [])
  if (drain) { const [a, d, e, g] = drain; b.box(a - .1, y - .75, d - .1, e + .1, y - .38, g + .1, 'concrete', '#4c5244'); b.look(a, y - .38, d, e, y - .12, g, 'paint', '#2c3f26'); for (const [p, s, t, v] of [[a - .14, d - .14, e + .14, d], [a - .14, g, e + .14, g + .14], [a - .14, d, a, g], [e, d, e + .14, g]]) b.look(p, y - .02, s, t, y + .015, v, 'concrete', '#9a9c8a'); for (const s of [.25, .75]) { const X = Math.round(a + (e - a) * s), Z = Math.round(d + (g - d) * s); k.rises(X, y - .38, Z, { ...o, near: 3 }) } }
  for (const [a, d, e, g, H2] of [...holes.map(h => [...h, 0])]) { b.look(a - .12, y + H - .06, d - .12, e + .12, y + H + .02, d, 'steel', DARK); b.look(a - .12, y + H - .06, g, e + .12, y + H + .02, g + .12, 'steel', DARK); b.look(a - .12, y + H - .06, d, a, y + H + .02, g, 'steel', DARK); b.look(e, y + H - .06, d, e + .12, y + H + .02, g, 'steel', DARK); b.look(a - .1, y + TOP + .6, d - .1, e + .1, y + TOP + .7, g + .1, 'dark', '#050505') }
  const cut = shaft ? [...holes, shaft] : holes, sky = []
  if (n === PARTS - 1) { sky.push(...daylight(b, c, at)); k.out(x, y, z, 2.3, 'Up to the light'); b.take(x - 2, z - 2, x + 2, z + 2, y, y + 3, 'way') }
  b.slab(x - B / 2, z - B / 2, x + B / 2, z + B / 2, y + TOP, TOP - H, ...look.roof, [...cut, ...sky])
  for (const [i, j] of lows) b.box(x + at(i) - 1, y + 2.1, z + at(j) - 1, x + at(i) + 1, y + H + .1, z + at(j) + 1, look.m, look.c)
  // Only where somebody can see it, in rows as long as they get.
  const wall = (i, j) => i >= 0 && j >= 0 && i < N && j < N && !open.has(key(i, j)) && [-1, 0, 1].some(s => [-1, 0, 1].some(t => i + s >= 0 && j + t >= 0 && i + s < N && j + t < N && open.has(key(i + s, j + t))))
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { if (!wall(i, j)) continue; let e = i; while (wall(e + 1, j)) e++; b.box(x + at(i) - 1, y - .4, z + at(j) - 1, x + at(e) + 1, y + H + .1, z + at(j) + 1, look.m, look.c); i = e }
  if (look.rough) for (const v of open) {
    const i = v % N, j = v / N | 0
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (i + dx < 0 || j + dz < 0 || i + dx >= N || j + dz >= N || open.has(key(i + dx, j + dz)) || q() > look.rough * .85) continue; const X = x + at(i) + dx * 1.15, Z = z + at(j) + dz * 1.15, s = between(q, 1.1, 1.9), low = q() < .5, h = low ? between(q, .8, 2) : H + .4; b.look(X - s * (dz ? 1 : .45), y - .2, Z - s * (dx ? 1 : .45), X + s * (dz ? 1 : .45), y + h, Z + s * (dx ? 1 : .45), look.m, look.c, { rock: 1 + (q() * 1e6 | 0) }) }
    // The ceiling hangs low in places.
    if (q() < look.rough * .22 && !holes.some(h => Math.hypot((h[0] + h[2]) / 2 - x - at(i), (h[1] + h[3]) / 2 - z - at(j)) < 2.6)) { const s = between(q, .8, 1.5), t = between(q, .4, .9); b.look(x + at(i) - s, y + H - t, z + at(j) - s, x + at(i) + s, y + H + .6, z + at(j) + s, ...look.roof, { rock: 1 + (q() * 1e6 | 0) }) }
  }
  DRESS[what](b, k, c, at, r, q, fires)
  if (look.l) cover(b, x - 8.8, z - 8.8, x + 8.8, z + 8.8, { y, l: look.l, per: 60, gap: 1.7, most: 5 })
}
const rocky = (c, i, j) => !c.open.has(key(i, j))
// The ground in front of the wall where a shaft goes up.
function mouth({ x, z, on, row }, deep) { const u = (row - 5) * 2 - 1, h = B / 2; return on === 'e' ? [x + h - 2, z + u, x + h - 2 + deep, z + u + 4] : on === 'w' ? [x - h + 2 - deep, z + u, x - h + 2, z + u + 4] : on === 's' ? [x + u, z + h - 2, x + u + 4, z + h - 2 + deep] : [x + u, z - h + 2 - deep, x + u + 4, z - h + 2] }
function channel(c, r) { const { x, z } = c, t = r() < .5, w = 2, l = 6.5; return t ? [x - l, z - w, x + l, z + w] : [x - w, z - l, x + w, z + l] }

// From one part to the next: dug through, or up by a ladder or a lift.
function link(k, c, d, r, q) {
  const { b } = k, { x, y, z, on: f, row } = c, [dx, dz] = step[f], w = Math.abs(dx), t = Math.abs(dz), h = B / 2, mid = (row - 5) * 2 + 1, X = x + dx * h + mid * t, Z = z + dz * h + mid * w, gate = { open: opens(d.n), shut: opens(d.n) + 1 }
  // u along the wall, v on into the next part, from the line between the two.
  const put = (how, u1, y1, v1, u2, y2, v2, ...a) => { const p = (u, v) => [X + dx * v + t * u, Z + dz * v + w * u], [a1, c1] = p(u1, v1), [a2, c2] = p(u2, v2); return b[how](Math.min(a1, a2), y1, Math.min(c1, c2), Math.max(a1, a2), y2, Math.max(c1, c2), ...a) }, p = (u, yy, v) => [X + dx * v + t * u, yy, Z + dz * v + w * u]
  for (const s of [-1, 1]) { const [a, , e] = p(0, 0, s * 2.4); b.take(a - 2, e - 2, a + 2, e + 2, s > 0 ? d.y : y, (s > 0 ? d.y : y) + 3, 'way') }
  if (c.by === 'dig') {
    b.gate(gate, () => { put('box', -2, y, -.4, 2, y + TOP, .4, null); for (let i = 0; i < 10; i++) put('look', -2.3 + i % 4 * 1.15, y - .2 + (i / 4 | 0) * 1.15, -.9, -1 + i % 4 * 1.15, y + 1.3 + (i / 4 | 0) * 1.15, .9, 'rock', i % 2 ? c.look.c : '#7f7468', { rock: 1 + (q() * 1e6 | 0) }) })
    for (const v of [-1.4, 1.4]) { for (const s of [-1, 1]) put('look', s * 1.82 - .13, y, v - .13, s * 1.82 + .13, y + Math.min(c.H, d.H), v + .13, 'planks', '#7d6348'); put('look', -2, y + Math.min(c.H, d.H) - .28, v - .15, 2, y + Math.min(c.H, d.H), v + .15, 'planks', '#8a6f4e') }
    const [a, yy, e] = p(1.5, y + 2, -1.3); b.look(a - .09, yy - .18, e - .09, a + .09, yy + .12, e + .09, 'glow', '#ffb04a'); b.lamps.push({ x: a, y: yy, z: e, bright: .9 })
    return
  }
  const top = d.y + 3.4, steel = c.look.m === 'rock' ? ['rock', c.look.c] : [c.look.m, c.look.c]
  // The shaft: a wall up to the next floor, and three more around it above.
  put('box', -2, y - .4, -.3, 2, d.y, 0, ...steel)
  for (const s of [-1, 1]) put('box', s > 0 ? 2 : -2.4, y + c.H - .2, -2.2, s > 0 ? 2.4 : -2, top, 0, ...steel)
  put('box', -2.4, y + c.H - .2, -2.4, 2.4, top, -2, ...steel); put('box', -2.4, top, -2.4, 2.4, top + .3, 0, ...steel)
  if (c.by === 'ladder') {
    for (const u of [-1, 1]) { const [a, , e] = p(u, 0, -.76); b.ladder(a, e, f, y, d.y) }
    b.gate(gate, () => { put('box', -2, y + c.H, -2, 2, y + c.H + .2, -.3, 'grate', '#8f989c'); put('look', -1.6, y + c.H - .05, -1.6, 1.6, y + c.H, -.6, 'hazard', '#ffffff') })
    put('look', -.5, y + 2.5, -.36, .5, y + 2.62, -.3, 'glow', '#8affb0'); const [a, , e] = p(0, 0, -1.1); b.lamp(a, top - .05, e, 1.6)
  } else {
    // In, wait, and out on the other side.
    put('box', -2, y + 2.9, -2, 2, y + 3.1, -.3, 'steel', '#59636a'); put('box', -2, d.y - .3, -2, 2, d.y, 0, 'steel', '#4a5258'); put('box', -2, d.y, -2, 2, top, -1.7, 'steel', '#6a7478')
    for (const s of [-1, 1]) { put('box', s > 0 ? 1.1 : -2, y, -2.1, s > 0 ? 2 : -1.1, y + 3, -1.9, 'steel', '#7f888c'); put('look', s > 0 ? 1.25 : -1.85, y + 1, -2.14, s > 0 ? 1.85 : -1.25, y + 1.5, -2.1, 'hazard', '#ffffff') }
    b.gate(gate, () => { put('box', -1.1, y, -2.05, 1.1, y + 2.9, -1.95, 'steel', '#8d3a33'); put('look', -.06, y, -2.08, .06, y + 2.9, -1.92, 'dark', '#15181a') })
    put('look', -.6, y + 2.6, -2.14, .6, y + 2.8, -2.1, 'glow', '#8affb0'); put('look', -1.6, d.y + .01, -1.5, 1.6, d.y + .03, -.1, 'hazard', '#ffffff')
    k.lift(p(0, y, -1.1), p(0, d.y, -1), .85, { from: opens(d.n), until: opens(d.n) }); const [a, , e] = p(0, 0, -1.1); b.lamp(a, y + 2.88, e, 1.2); b.lamp(a, top - .05, e, 1.5)
  }
}
// The end of it: a hole in the roof with the day above.
function daylight(b, c, at) {
  const { x, y, z, H } = c, h = [x - 2, z - 2, x + 2, z + 2]
  b.look(x - 2, y + TOP + 1.4, z - 2, x + 2, y + TOP + 1.5, z + 2, 'glow', '#dff1ff'); for (const [p, s, t, v] of [[-2.2, -2.2, 2.2, -2], [-2.2, 2, 2.2, 2.2], [-2.2, -2, -2, 2], [2, -2, 2.2, 2]]) b.look(x + p, y + H - .1, z + s, x + t, y + TOP + 1.5, z + v, 'concrete', '#c9d2d6')
  b.lamps.push({ x, y: y + H + .6, z, bright: 5 }); b.beam(x - 1.2, y + H + 1, z - 1.9, x - 1.2, y + 3, z - 1.9, .05, YELLOW); b.beam(x - .8, y + H + 1, z - 1.9, x - .8, y + 3, z - 1.9, .05, YELLOW); for (let i = 0; i < 8; i++) b.beam(x - 1.2, y + 3.1 + i * .36, z - 1.9, x - .8, y + 3.1 + i * .36, z - 1.9, .04, YELLOW)
  return [h]
}

const DRESS = {
  // Mushrooms that shine, bones, webs, and now and then a fire that somebody left.
  cave(b, k, c, at, r, q, fires) {
    const { x, y, z, H, open } = c, l = shuffle(q, [...open].map(v => [v % N, v / N | 0]).filter(([i, j]) => i > 0 && j > 0 && i < N - 1 && j < N - 1)), ink = pick(q, ['#4ae0c0', '#7ad0ff', '#b6e05a', '#e07ad0'])
    for (const [i, j] of l.filter(([i, j]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, e]) => rocky(c, i + a, j + e))).slice(0, 9)) { const [dx, dz] = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, e]) => rocky(c, i + a, j + e)); for (let m = 0; m < 4; m++) { const X = x + at(i) + dx * between(q, .2, .6) + dz * between(q, -.8, .8), Z = z + at(j) + dz * between(q, .2, .6) + dx * between(q, -.8, .8), s = between(q, .07, .2), h = between(q, .12, .5); b.tube(X, y, Z, X, y + h, Z, s * .3, 'paint', '#c9c2ae', { sides: 5, cap: false }); b.tube(X, y + h, Z, X, y + h + s * .8, Z, s, 'glow', ink, { sides: 7, r2: s * .25 }) } }
    for (const [i, j] of l.slice(9, 13)) for (let m = 0; m < 3; m++) { const X = x + at(i) + between(q, -.8, .8), Z = z + at(j) + between(q, -.8, .8); b.beam(X, y + .05, Z, X + between(q, -.5, .5), y + .07, Z + between(q, -.5, .5), .05, '#d2c8b0') }
    for (const [i, j] of l.slice(13, 18)) { const X = x + at(i), Z = z + at(j); for (let m = 0; m < 3; m++) b.beam(X + between(q, -.7, .7), y + H, Z + between(q, -.7, .7), X + between(q, -.8, .8), y + H - between(q, .5, 1.4), Z + between(q, -.8, .8), .035, '#4a3a2c') }
    const f = l.find(([i, j]) => Math.hypot(at(i), at(j)) > 4.5 && b.free(x + at(i) - .6, z + at(j) - .6, x + at(i) + .6, z + at(j) + .6, y, y + 2)); if (f) { const X = x + at(f[0]), Z = z + at(f[1]); for (const a of [[.4, .1], [-.3, .3], [0, -.4]]) b.beam(X + a[0], y + .06, Z + a[1], X - a[0], y + .14, Z - a[1], .09, '#4a3a2c'); fires.push([X, y + .1, Z, .32]); b.lamps.push({ x: X, y: y + 1.6, z: Z, bright: 1.6 }); b.take(X - .6, Z - .6, X + .6, Z + .6, y, y + 1) }
  },
  // Webs from wall to wall, and eggs that shine from within.
  nest(b, k, c, at, r, q) {
    const { x, y, z, H, open } = c, l = shuffle(q, [...open].map(v => [v % N, v / N | 0]).filter(([i, j]) => i > 0 && j > 0 && i < N - 1 && j < N - 1)), ink = pick(q, ['#c9e07a', '#e0a25a', '#9fd0e0'])
    const egg = (X, Y, Z, s) => { b.tube(X, Y, Z, X, Y + s * .9, Z, s * .45, 'paint', '#d8d0ba', { sides: 8, r2: s * .62, cap: false }); b.tube(X, Y + s * .9, Z, X, Y + s * 1.7, Z, s * .62, 'paint', '#e4dcc8', { sides: 8, r2: s * .2 }); b.tube(X, Y + s * .7, Z, X, Y + s * 1.05, Z, s * .63, 'glow', ink, { sides: 8 }) }
    for (const [i, j] of l.filter(([i, j]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, e]) => rocky(c, i + a, j + e))).slice(0, 12)) {
      const [dx, dz] = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, e]) => rocky(c, i + a, j + e)), X = x + at(i) + dx * .5, Z = z + at(j) + dz * .5
      for (let m = 0; m < 3; m++) if (q() < .7) egg(X + dz * between(q, -.8, .8) + dx * between(q, 0, .3), y, Z + dx * between(q, -.8, .8) + dz * between(q, 0, .3), between(q, .22, .5))
      for (let m = 0; m < 5; m++) b.beam(X + dx * .4 + dz * (m * .4 - .8), y + between(q, .4, 2), Z + dz * .4 + dx * (m * .4 - .8), X - dx * .6 + dz * between(q, -.5, .5), y + H, Z - dz * .6 + dx * between(q, -.5, .5), .022, '#cfcabb')
    }
    for (const [i, j] of l.slice(12, 17)) { const X = x + at(i), Z = z + at(j), v = between(q, .5, 1.1); b.beam(X, y + H, Z, X, y + H - v, Z, .03, '#cfcabb'); egg(X, y + H - v - .7, Z, .42) }
    b.lamps.push({ x, y: y + H - .6, z, bright: .5 })
  },
  // Niches full of bones, arches, and candles that somebody still lights.
  crypt(b, k, c, at, r, q, fires) {
    const { x, y, z, H, open } = c; let lit = 0
    for (const v of open) { const i = v % N, j = v / N | 0; if (!i || !j || i === N - 1 || j === N - 1) continue
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (!rocky(c, i + dx, j + dz) || q() > .5) continue; const X = x + at(i) + dx, Z = z + at(j) + dz, w = Math.abs(dz), t = Math.abs(dx)
        for (const h of [.7, 1.6]) { b.look(X - .7 * w - .03 * t, y + h, Z - .7 * t - .03 * w, X + .7 * w + .03 * t, y + h + .55, Z + .7 * t + .03 * w, 'dark', '#15120e'); for (let m = 0; m < 4; m++) { const u = -.5 + m * .33; b.tube(X + u * w - dx * .03, y + h + .02, Z + u * t - dz * .03, X + u * w - dx * .03, y + h + .2, Z + u * t - dz * .03, .1, 'paint', '#cfc4a6', { sides: 6, r2: .07 }) } }
        if (lit < 5 && q() < .35) { lit++; const A = X - dx * .25, D = Z - dz * .25; for (let m = 0; m < 3; m++) { const u = (m - 1) * .17; b.tube(A + u * w, y, D + u * t, A + u * w, y + .16 + m * .07, D + u * t, .05, 'paint', '#e6dcc0', { sides: 6 }); b.look(A + u * w - .02, y + .17 + m * .07, D + u * t - .02, A + u * w + .02, y + .25 + m * .07, D + u * t + .02, 'glow', '#ffc45a') } b.lamps.push({ x: A, y: y + .8, z: D, bright: .8 }) } } }
    for (const u of [-4.5, 4.5]) { b.look(x + u - .2, y + H - .35, z - 9, x + u + .2, y + H, z + 9, 'concrete', '#8d8574'); b.look(x - 9, y + H - .3, z + u - .2, x + 9, y + H, z + u + .2, 'concrete', '#8d8574') }
  },
  // Frames of timber wherever it is narrow, rails, and lanterns on the posts.
  mine(b, k, c, at, r, q) {
    const { x, y, z, H } = c, wood = '#8a6f4e'
    let lit = 0
    for (let i = 1; i < N - 1; i++) for (let j = 2; j < N - 2; j += 2) for (const t of [0, 1]) { const [p, s] = t ? [j, i] : [i, j], run = []; if (!rocky(c, t ? p : p - 1, t ? s - 1 : s)) continue; for (let a = 0; a < 4; a++) { const [e, g] = t ? [p, s + a] : [p + a, s]; if (rocky(c, e, g)) break; run.push([e, g]) } if (run.length < 1 || run.length > 3 || !(t ? rocky(c, p, s + run.length) : rocky(c, p + run.length, s))) continue
      const A = x + at(run[0][0]), D = z + at(run[0][1]), E = x + at(run.at(-1)[0]), G = z + at(run.at(-1)[1]); for (const [X, Z] of t ? [[A, D - .85], [A, G + .85]] : [[A - .85, D], [E + .85, D]]) b.look(X - .12, y, Z - .12, X + .12, y + H, Z + .12, 'planks', wood); t ? b.look(A - .15, y + H - .3, D - 1, A + .15, y + H, G + 1, 'planks', '#7d6348') : b.look(A - 1, y + H - .3, D - .15, E + 1, y + H, D + .15, 'planks', '#7d6348')
      if (lit < 2 && q() < .4) { lit++; const X = t ? A : A - .6, Z = t ? D - .6 : D; b.look(X - .08, y + 2, Z - .08, X + .08, y + 2.25, Z + .08, 'glow', '#ffb04a'); b.lamps.push({ x: X, y: y + 2.1, z: Z, bright: 1 }) } }
    const row = z + at(5); for (const s of [-.5, .5]) b.look(x - 9, y, row + s - .04, x + 9, y + .05, row + s + .04, 'steel', '#8b7a66'); for (let u = -8.6; u < 9; u += 1.1) b.look(x + u - .12, y, row - .8, x + u + .12, y + .03, row + .8, 'planks', '#5f4a36')
  },
  bunker(b, k, c, at, r, q) {
    const { x, y, z, H } = c; for (const s of [-1, 1]) { b.look(x - 9, y + H - .5, z + s * 8.7 - .12, x + 9, y + H - .2, z + s * 8.7 + .12, 'steel', '#6b6f5a'); b.look(x - 9, y + 1.1, z + s * 8.98 - .03, x + 9, y + 1.3, z + s * 8.98 + .03, 'paint', '#a8332a') }
    for (const u of [-6, 0, 6]) b.look(x + u - .2, y + H - .35, z - 9, x + u + .2, y + H, z + 9, 'concrete', '#6c726d')
    b.lamp(x - 5, y + H - .36, z, .9); b.look(x + 5 - .3, y + H - .48, z - .09, x + 5 + .3, y + H - .38, z + .09, 'glow', '#ff3a2a')
    b.sign({ x: x + 3, y: y + 2.2, z: z - 9, face: 's', w: 1.8, h: .5, text: pick(q, ['LEVEL 7', 'KEEP SHUT', 'NO RETURN', 'AIRLOCK']), bg: '#3a2a1a' })
  },
  sewer(b, k, c, at, r, q) {
    const { x, y, z, H } = c; for (const s of [-1, 1]) { b.tube(x - 9, y + H - .7, z + s * 8.6, x + 9, y + H - .7, z + s * 8.6, .28, 'paint', '#6f7a5a', { sides: 9 }); b.tube(x + s * 8.7, y + 1.1, z + 6, x + s * 9.1, y + 1.1, z + 6, .62, 'concrete', '#6a6f60', { sides: 12 }); b.tube(x + s * 8.65, y + 1.1, z + 6, x + s * 8.72, y + 1.1, z + 6, .5, 'dark', '#0a0c0a', { sides: 12 }) }
    for (const u of [-5.5, 0, 5.5]) for (const s of [-1, 1]) b.beam(x + u, y + H - .1, z + s * 9, x + u, y + H - 1, z + s * 9.1, .5, '#5d6354', .3, 'brick')
    b.lamp(x + 4, y + H - .02, z - 6, .7)
  },
  // A platform, and a line that is still in use.
  metro(b, k, c, at, r, q) {
    const { x, y, z, H, o, n } = c, along = c.came !== 'n' && c.came !== 's' && c.on !== 'n' && c.on !== 's', side = r() < .5 ? 1 : -1
    b.moved(x, z, () => (along ? g => g() : g => b.across(g))(() => {
      const v = side * 6, w = 1.7; for (const s of [-.72, .72]) b.look(-11, y + .01, v + s - .05, 11, y + .12, v + s + .05, 'steel', '#a9b0b3'); for (let u = -10.6; u < 11; u += .9) b.look(u - .14, y, v - 1.25, u + .14, y + .05, v + 1.25, 'planks', '#4f4338'); for (const s of [-1, 1]) b.look(-9, y + .01, v + s * (w + .1) - .1, 9, y + .03, v + s * (w + .1) + .1, 'hazard')
      b.take(-9, v - w, 9, v + w, y, y + 3)
      for (const s of [-1, 1]) { b.look(s * 9.02 - .04, y, v - 1.7, s * 9.02 + .04, y + 3.3, v + 1.7, 'dark', '#060708'); for (const [a, e, y1, y2] of [[-1.9, -1.7, 0, 3.5], [1.7, 1.9, 0, 3.5], [-1.9, 1.9, 3.3, 3.5]]) b.look(s * 9 - .12, y + y1, v + a, s * 9 + .12, y + y2, v + e, 'concrete', '#8f9188'); b.look(s * 8.9 - .05, y + 2.6, v - 2.3, s * 8.9 + .05, y + 2.9, v - 2, 'glow', '#ff3a2a') }
      // One wagon, its lights on, that stops for nobody.
      k.sweep(-9.2, v - 1.45, 9.2, v + 1.45, y, 'x', { ...o, every: between(r, 15, 21), on: 1.9, phase: 4, a: -10, b: 10, mid: 0, deep: 2.7, high: 3, dmg: 62, as: 'train' }, g => { g.look(-2.5, y + .4, v - 1.3, 2.5, y + 2.9, v + 1.3, 'paint', '#4a6a7a'); g.look(-2.3, y + 1.4, v - 1.33, 2.3, y + 2.3, v + 1.33, 'glow', '#ffe0a0'); for (const u of [-1.4, 0, 1.4]) g.look(u - .1, y + 1.3, v - 1.35, u + .1, y + 2.4, v + 1.35, 'paint', '#3a5664'); for (const s of [-1, 1]) { g.look(s * 2.52 - .03, y + .8, v - .9, s * 2.52 + .03, y + 1.1, v - .5, 'glow', '#ffffff'); g.look(s * 2.52 - .03, y + .8, v + .5, s * 2.52 + .03, y + 1.1, v + .9, 'glow', '#ffffff') } g.look(-2.4, y + .05, v - 1.1, 2.4, y + .4, v + 1.1, 'steel', DARK) })
      for (const u of [-5, 0, 5]) { const V = -side * 1.5; if (!b.free(u - .4, V - .4, u + .4, V + .4, y, y + 2)) continue; b.box(u - .35, y, V - .35, u + .35, y + H, V + .35, 'brick', '#c3c6bd'); b.look(u - .4, y + 1.5, V - .4, u + .4, y + 1.75, V + .4, 'paint', '#3f6f94'); b.take(u - .35, V - .35, u + .35, V + .35, y, y + 3) }
      b.look(-9, y + 1.5, -side * 8.98 - .03, 9, y + 1.75, -side * 8.98 + .03, 'paint', '#3f6f94'); b.sign({ x: 3, y: y + 2.5, z: -side * 9, face: side > 0 ? 's' : 'n', w: 2.6, h: .5, text: pick(q, ['HARBOUR', 'OLD TOWN', 'CENTRAL', 'NORTH GATE']), bg: '#1f3a52' })
      b.lamp(-4, y + H - .02, -side * 4, .9); b.lamp(4, y + H - .02, -side * 4, .35)
    }))
  }
}
