// The oil rig: two platforms in the sea. What stays: the decks and their legs.
// What is new for each seed, and never the same on both platforms: the one large
// building on each, what lies on the open deck, the room under it, and how one
// gets across:
//
//   a corridor on one side, at the height of the decks
//   its roof
//   a narrow bridge far below, on the other side
//   and maybe a pipe walk in the middle, or a small tower that joins them
import { Build, BLUE, RUST, SAND, TEAL, WHITE, DARK, YELLOW, GREEN, ORANGE, RED } from './build.js'
import { drill, quarters, works } from './landmarks.js'
import { cover, pick, between } from './props.js'

const GAP = 10.5, LONG = 47, SIDE = 20.5, LOW = -4, TOP = 4, IN = 14.5

const T = {
  walls: [['#5d8f96', '#c9c2ae'], ['#c9c2ae', '#b8735a'], ['#b8735a', '#c9b59c'], ['#7f9a86', '#c9c2ae'], ['#c7a24f', '#8d8a78'], ['#8fa3ad', '#b9c3c6']],
  rail: YELLOW, post: '#c98f2e', boxes: [BLUE, RUST, SAND, TEAL, GREEN, ORANGE, RED],
  open: [['crates', 3], ['pipes', 3], ['barrier', 3], ['pump', 2], ['barrels', 2], ['reel', 2], ['machine', 1], ['skip', 1], ['pallets', 1]],
  small: [['barrels', 3], ['crate', 3], ['barrier', 3], ['pallets', 2]], under: [['pump', 3], ['crates', 3], ['pipes', 2], ['barrels', 2], ['boiler', 1]],
  roof: [['crates', 2], ['barrier', 3], ['pipes', 1], ['barrels', 1]], walk: [['crate', 2], ['barrier', 1]]
}

export function rig(r, q) {
  const b = new Build(r, q), starts = [[], [], []], k = r() < .5 ? 1 : -1
  // ---- the ways across. The corridor is at -c, the bridge below at +d.
  // Halves, so that bots find their way past what lies on a narrow walk.
  const half = (a, e) => Math.floor(between(r, a, e + 1)) + .5, c = half(10, 12), d = half(9, 12), tower = r() < .55, pipes = r() < .5, link = tower && (!pipes || r() < .5), at = tower ? half(4, 5) : half(-2, 1)
  // ---- two different platforms, and either team may get either
  const marks = [drill, quarters, works], one = marks.splice(r() * 3 | 0, 1)[0], two = marks[r() * 2 | 0], back = r() < .7
  const sides = [one, two].map((mark, i) => {
    // By the corridor, with a walk from its roof, or in the middle of the deck.
    const far = (r() < .5) === !i !== !back, lz = far ? -SIDE + mark.z + between(r, .5, 1) : between(r, -1, 1), lu = 27.4 + between(r, -.6, .8)
    const deep = between(r, 25, 29), zs = Math.min(18, d + between(r, 4, 5.4)), hole = r() < .4
    return { mark, far, lz, lu, deep, zs, us: deep - 6.4, uf: 13.7, hole, ladder: r() < .5, rows: r() * 4 | 0, wall: r() < .5 }
  })
  b.turned(1, k, () => {
    sides.forEach((p, i) => b.turned(i ? 1 : -1, 1, () => platform(b, p, i, { c, d, at, pipes, starts })))
    across(b, { c, d, at, tower, pipes, link, sides })
  })
  return {
    b, plan: { marks: sides.map(p => p.mark.name) }, indoors: .33, sea: -16, drowned: -9, starts, levels: [LOW, 0, TOP, 7.2], long: LONG, wide: SIDE + .5,
    middle: { name: 'Crossings', x: GAP - 1, z: 15, low: -5 }
  }
}

function platform(b, p, i, { c, d, at, pipes, starts }) {
  const { r } = b, { mark, lz, lu, deep, zs, us, uf } = p, run = 16 * .36, name = i ? 'RED' : 'BLUE'
  // ================ the deck, with holes where one gets down
  const front = [uf - 1.15, d - 1.7 - run, uf + 1.15, d - 1.7], rear = [us, zs - 1.15, us + run, zs + 1.15], holes = [front, rear]
  if (mark.hole) holes.push([lu + mark.hole[0], lz + mark.hole[1], lu + mark.hole[2], lz + mark.hole[3]])
  b.slab(GAP, -SIDE, LONG, SIDE, 0, .5, 'deck', '#ffffff', holes)
  b.fence(GAP, -SIDE, LONG, SIDE, 0, [['w', -c - 1.7, -c + 1.7], ...pipes ? [['w', at - 1, at + 1]] : []])
  b.take(front[0] - .1, front[1] - 1.7, front[2] + .1, front[3] + .3, 0, 2.6, 'way'); b.take(rear[0] - .2, rear[1] - .1, rear[2] + 1.6, rear[3] + .1, 0, 2.6, 'way')
  for (const [x1, z1, x2, z2, e] of [[...front, 'n'], [...rear, 'e']]) b.fence(x1, z1, x2, z2, 0, [e === 'n' ? ['n', x1, x2] : ['e', z1, z2]])
  // Legs down into the sea, beams between them.
  for (const [x, z] of [[17, -15.5], [42, -15.5], [42, 15.5], [34, 6]]) { b.tube(x, -30, z, x, -.5, z, 1.7, 'paint', '#c98f2e', { solid: true, sides: 14, cap: false }); b.tube(x, -17, z, x, -13.5, z, 1.76, 'rust', '#8a5a44', { sides: 14, cap: false }) }
  b.tube(17, -30, 15.5, 17, LOW - .25, 15.5, 1.7, 'paint', '#c98f2e', { solid: true, sides: 14 })
  for (const [x1, z1, x2, z2] of [[17, -15.5, 42, -15.5], [42, -15.5, 42, 15.5], [17, 15.5, 42, 15.5], [17, -15.5, 17, 15.5]]) { b.tube(x1, -13, z1, x2, -5.5, z2, .5, 'paint', '#a87a2c', { sides: 8, cap: false }); b.tube(x1, -5.5, z1, x2, -13, z2, .5, 'paint', '#a87a2c', { sides: 8, cap: false }) }
  for (const z of [-SIDE + .25, SIDE - .25]) b.look(GAP, -1.3, z - .25, LONG, -.5, z + .25, 'steel', YELLOW)
  for (const x of [GAP + .25, LONG - .25]) b.look(x - .25, -1.3, -SIDE, x + .25, -.5, SIDE, 'steel', YELLOW)
  // A lifeboat at the back.
  for (const z of [-9, 9]) { b.tube(LONG + 2.4, .7, z - 2.4, LONG + 2.4, .7, z + 2.4, 1.1, 'paint', ORANGE, { sides: 12 }); b.look(LONG + 1.8, 1.6, z - 1, LONG + 3, 2.2, z + .6, 'paint', ORANGE); for (const v of [-2, 2]) { b.beam(LONG - .2, 0, z + v, LONG + .6, 3.4, z + v, .16, WHITE); b.beam(LONG + .6, 3.4, z + v, LONG + 2.6, 3.2, z + v, .16, WHITE); b.beam(LONG + 2.4, 3.2, z + v, LONG + 2.4, 1.6, z + v, .05, DARK) } }
  if (!i) {
    // The flame that burns off the gas.
    for (const v of [-.5, .5]) { b.beam(LONG - 4, .4, -SIDE, LONG + 12, 13, -SIDE - 16 + v, .16, WHITE); b.beam(LONG - 4, 1.8, -SIDE, LONG + 12, 14, -SIDE - 16, .16, WHITE) }
  }

  // ================ the large building
  const gang = p.far ? -c - lz : null
  b.moved(lu, lz, () => mark.build(b, gang, T))
  b.sign({ x: lu - mark.x - .05, y: 3.45, z: lz + 3.2, face: 'w', w: 3.6, h: .55, text: mark.name.toUpperCase(), bg: i ? '#5a2620' : '#1d3b52' })

  // ================ from the corridor onto the deck, and onto its roof
  b.take(IN, -c - 1.3, IN + 2, -c + 1.3, 0, 2.5, 'way')
  if (p.far) {
    // A walk from the roof straight to the building.
    const e = lu - mark.x
    if (e > IN) { b.slab(IN, -c - 1, e, -c + 1, TOP, .25, 'grate', '#c9ced0'); b.rail(IN, -c - .95, e, -c - .95, TOP, T.rail); b.rail(IN, -c + .95, e, -c + .95, TOP, T.rail) }
    b.spot((IN + e) / 2, TOP, -c)
  } else {
    const z = -c - 1.7 - 1.05
    b.stairs(IN - .1 + run, z, 'w', 0, TOP, 2); b.slab(IN - 2.2, z - 1, IN - .1, -c - 1.7, TOP, .25, 'grate', '#c9ced0'); b.rail(IN - 2.2, z - 1, IN - .1, z - 1, TOP, T.rail); b.rail(IN - 2.2, z - 1, IN - 2.2, -c - 1.7, TOP, T.rail)
    b.box(IN - 2.1, 0, z - .95, IN - 1.9, TOP - .25, z - .75, 'steel', T.post); b.take(IN - 2.2, z - 1.1, IN + run + 1.2, z + 1.1, 0, 6, 'way')
  }
  if (p.ladder) b.ladder(GAP + 2.2, -c + 2.2, 'n', 0, TOP); else b.take(GAP + .8, -c + 1.7, GAP + 3.4, -c + 3.2, 0, 2.5, 'way')

  // ================ the room under the deck, open to the sea
  const n = d - 1.7 - run - .3, s = Math.min(SIDE - .6, zs + 1.6), w = deep, pit = p.hole && us - 1.2 - (uf + 2.6) > 3 ? [uf + 2.6, d - 2.4, Math.min(us - 1.2, uf + 6.4), d + 1] : null
  b.slab(GAP, n, w, s, LOW, .25, 'plate', '#98a3a4', pit ? [pit] : [])
  b.fence(GAP, n, w, s, LOW, [['w', d - 1.15, d + 1.15]]); if (pit) b.fence(...pit, LOW)
  if (p.wall) b.wall('z', w - .1, n, s, LOW, -.5, 'panel', '#8a9a93', [[n + 1, n + 4, 1.1, 2.4], [s - 5, s - 2, 1.1, 2.4]], .2)
  b.stairs(uf, d - 1.7, 'n', LOW, 0, 2.1); b.stairs(us, zs, 'e', LOW, 0, 2.1)
  b.take(uf - 1.2, n, uf + 1.2, d - .3, LOW, -.6, 'way'); b.take(us - 1.6, zs - 1.2, us + run, zs + 1.2, LOW, -.6, 'way'); b.take(GAP, d - 1.2, us, d + 1.2, LOW, -.6, 'way')
  for (const x of [GAP + .5, w - .5]) for (const z of [n + .3, s - .3]) b.box(x - .15, LOW, z - .15, x + .15, -.5, z + .15, 'steel', T.post)
  cover(b, GAP + .3, n + .2, w - .4, s - .2, { y: LOW, l: T.under, per: 26, gap: 1.3, most: 6 })
  for (const x of [GAP + 5, w - 3]) for (const z of [n + 3, s - 3]) b.lamp(x, -.5, z, 1)
  b.spot(GAP + 4, LOW, d); b.spot(w - 2, LOW, d - 3); b.spot(us - 1, LOW, d + 2)

  // ================ the open deck
  const E = 38.2, areas = p.far ? [[16.6, lz + mark.z + 2, 26.8, SIDE], [28.2, lz + mark.z + 2, E, SIDE]] : [[21.6, -SIDE, E, lz - mark.z - 1.6], [16.6, lz + mark.z + 1.6, E, SIDE]]
  const kinds = [cargo, racks, tanks]
  let j = p.rows, tunnels = 1
  for (const [x1, z1, x2, z2] of areas) if (x2 - x1 > 6 && z2 - z1 > 4) { const f = kinds[j++ % 3]; if (f(b, x1 + .3, z1 + .2, x2 - .3, z2 - .3, tunnels > 0)) tunnels = 0 }
  // Along the edge to the gap, where one is seen from the other platform.
  cover(b, GAP + .3, -SIDE + .3, 16.2, SIDE - .3, { l: T.small, per: 26, gap: 1.4, most: 6 })
  for (const a of areas) cover(b, a[0], a[1] + .2, a[2], a[3] - .2, { l: T.open, per: 34, gap: 1.6, most: 4 })
  // ================ home, behind a row of containers with gaps in it
  const home = [[-16.4, 0], [-9, 1], [-1.4, 0], [6.6, 1], [14.6, 0]], o = between(r, -1, 1)
  for (const [z, in_] of home) { const x = 39.6 + in_ * 1.5, u = Math.max(-SIDE + 3.2, Math.min(SIDE - 3.2, z + o)); if (!b.free(x - 1.25, u - 3.1, x + 1.25, u + 3.1, 0, 5, .8)) continue; b.container(x, 0, u, 'z', pick(b.q, T.boxes)); if ((in_ + p.rows) % 2 || !in_) b.container(x, 2.6, u + .3, 'z', pick(b.q, T.boxes)); b.take(x - 1.25, u - 3.1, x + 1.25, u + 3.4, 0, 5.2) }
  const list = []
  for (let z = -SIDE + 2; z <= SIDE - 2; z += 2.6) list.push([LONG - 1.6, z])
  starts[i ? 2 : 1].push(...list.map(([x, z]) => { b.take(x - .8, z - .8, x + .8, z + .8, 0, 2, 'way'); const a = b.area(x, z, x, z); return [a[0], 0, a[1]] }))
  cover(b, 41.6, -SIDE + .3, LONG - 2.6, SIDE - .3, { l: T.small, per: 34, gap: 1.4, most: 4 })
  b.sign({ x: 38.3, y: 2, z: -1.4 + o, face: 'w', w: 2.8, h: .8, text: name, bg: i ? '#98352a' : '#1f5c95' })
  b.spot(GAP + 3, 0, 0); b.spot(GAP + 3, 0, -6); b.spot(20, 0, SIDE - 3); b.spot(20, 0, p.far ? 4 : -SIDE + 3); b.spot(37, 0, 14); b.spot(37, 0, -14); b.nest(GAP + 2, 0, 2)
}

// ---- what lies on a deck. All of it is open to the sky.
const thing = (b, x1, z1, x2, z2, h, gap, f) => { if (!b.free(x1, z1, x2, z2, .1, h, gap)) return false; f(); b.take(x1, z1, x2, z2, 0, h); return true }
// Containers in rows, some of them on top of others. True if one can be walked through.
function cargo(b, x1, z1, x2, z2, may) {
  const { r, q } = b, w = x2 - x1, d = z2 - z1, along = w > d ? 'x' : 'z', [l, t] = along === 'x' ? [w, d] : [d, w], n = Math.max(1, (l + 2.2) / 8.4 | 0), m = Math.max(1, (t + 2.4) / 5 | 0)
  let open = false
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    if (r() < .28) continue
    const u = (i + .5) * l / n + between(r, -.4, .4), v = (j + .5) * t / m + between(r, -.5, .5) * (m > 1), x = along === 'x' ? x1 + u : x1 + v, z = along === 'x' ? z1 + v : z1 + u, [hx, hz] = along === 'x' ? [3.1, 1.25] : [1.25, 3.1]
    thing(b, x - hx, z - hz, x + hx, z + hz, 5.2, 1.4, () => { const o = may && !open && r() < .5; b.container(x, 0, z, along, pick(q, T.boxes), o); if (o) open = true; else if (r() < .4) b.container(x, 2.6, z, along, pick(q, T.boxes)) })
  }
  return open
}
// Long racks of drill pipes: low, one can look over them and climb them.
function racks(b, x1, z1, x2, z2) {
  const { r, q } = b, along = x2 - x1 > z2 - z1 ? 'x' : 'z', t = along === 'x' ? z2 - z1 : x2 - x1, l = along === 'x' ? x2 - x1 : z2 - z1, n = Math.max(1, (t + 1.4) / 4 | 0)
  for (let i = 0; i < n; i++) {
    const v = (i + .5) * t / n, len = Math.min(9.5, l - 3), u = l / 2 + (i % 2 ? 1 : -1) * between(r, 0, Math.max(0, (l - len) / 2)), x = along === 'x' ? x1 + u : x1 + v, z = along === 'x' ? z1 + v : z1 + u, [hx, hz] = along === 'x' ? [len / 2, 1] : [1, len / 2]
    if (!thing(b, x - hx, z - hz, x + hx, z + hz, 1.4, 1.3, () => b.pipes(x, z, along, len, 0, pick(q, [RUST, '#7d868a', '#a58a4a'])))) for (const e of [-1, 1]) { const o = e * len / 4, h = len / 4 - .4, X = x + (along === 'x' ? o : 0), Z = z + (along === 'x' ? 0 : o), [a, c] = along === 'x' ? [h, 1] : [1, h]; if (h > 1) thing(b, X - a, Z - c, X + a, Z + c, 1.4, 1.3, () => b.pipes(X, Z, along, h * 2, 0, RUST)) }
  }
}
// Large round tanks, a pipe between them.
function tanks(b, x1, z1, x2, z2) {
  const { r, q } = b, w = x2 - x1, d = z2 - z1, X = w > d, l = X ? w : d, R = Math.min(2.5, (X ? d : w) / 2 - 1.4), n = Math.max(1, l / (R * 2 + 2.4) | 0), color = pick(q, [WHITE, SAND, '#b7c2c4']), band = pick(q, [BLUE, RED, TEAL, RUST])
  for (let i = 0; i < n; i++) {
    const u = (i + .5) * l / n, v = (X ? d : w) / 2 + between(r, -.6, .6), x = X ? x1 + u : x1 + v, z = X ? z1 + v : z1 + u
    thing(b, x - R, z - R, x + R, z + R, 6, 1.4, () => { b.tube(x, 0, z, x, 5, z, R, 'paint', color, { solid: true, sides: 22 }); b.tube(x, 5, z, x, 5.8, z, R, 'paint', color, { sides: 22, r2: .5 }); b.tube(x, 3.6, z, x, 4, z, R + .03, 'paint', band, { sides: 22, cap: false }); b.look(x - R - .1, 0, z - .3, x + R + .1, .5, z + .3, 'steel', DARK) })
  }
}

// ================ from one platform to the other
function across(b, { c, d, at, tower, pipes, link, sides }) {
  const { r } = b, H = 1.7
  // ---- the corridor
  const color = pick(b.q, T.walls), n = -c - H, s = -c + H, door = link ? [[-1, 1, 0, 2.4]] : []
  b.slab(-GAP, n, GAP, s, 0, .3, 'plate', '#96a19f'); b.take(-IN, n, IN, s, 0, 3.6, 'house')
  const broken = r() < .5 ? between(r, -7, 3.5) : null, hole = broken !== null && !(link && broken < 1.6 && broken + 3 > -1.6)
  for (const [z, outside] of [[n + .1, true], [s - .1, false]]) {
    const open = outside ? [] : [...door]
    if (hole && outside === (at < 0)) { open.push([broken, broken + 3, 0, 2.7]); b.rail(broken, outside ? n + .05 : s - .05, broken + 3, outside ? n + .05 : s - .05, 0, T.rail) }
    if (!outside) for (const e of [-1, 1]) open.push(e < 0 ? [-GAP - 3.3, -GAP - 1.1, 0, 2.4] : [GAP + 1.1, GAP + 3.3, 0, 2.4])
    for (let x = -GAP + .6; x + 1.9 < GAP; x += 2.7) if (!open.some(([p, v]) => x < v + .3 && x + 1.9 > p - .3)) open.push([x, x + 1.9, 1.05, 2.25])
    b.wall('x', z, -IN, IN, 0, 3.6, 'panel', color[0], open, .2)
  }
  b.box(-IN, 3.6, n, IN, TOP, s, 'plate', '#8d9896')
  for (let x = -10; x <= 10; x += 5) { b.lamp(x, 3.6, -c, .9); if (Math.abs(x) < 9) { b.look(x - .12, -.7, n, x + .12, -.3, s, 'steel', DARK) } }
  for (const v of [n, s]) { b.beam(-GAP, -.5, v, GAP, -.5, v, .3, '#a87a2c'); for (const e of [-1, 1]) b.beam(e * GAP, -4, v, e * 4, -.5, v, .24, '#a87a2c') }
  cover(b, -GAP + 1, n + .25, GAP - 1, s - .25, { l: T.walk, per: 17, gap: 1.35, most: 3 })
  b.spot(0, 0, -c); b.spot(-6, 0, -c); b.spot(6, 0, -c)
  // ---- its roof. A low edge: one is quick up there, and seen.
  const gaps = []
  sides.forEach((p, i) => {
    const e = i ? 1 : -1, gap = (side, x1, x2) => gaps.push([side, Math.min(e * x1, e * x2), Math.max(e * x1, e * x2)])
    if (p.far) gaps.push([i ? 'e' : 'w', -c - 1, -c + 1]); else gap('n', IN - 2.1, IN - .15)
    if (p.ladder) gap('s', GAP + 1.6, GAP + 2.8)
  })
  b.fence(-IN + .1, n + .1, IN - .1, s - .1, TOP, gaps, b.parapet(.55, color[1]))
  // Higher over the walk to the tower: who drops onto that lands in the sea.
  if (link) b.box(-2.7, TOP, s - .24, 2.7, TOP + 1.7, s + .04, 'panel', color[1])
  cover(b, -GAP + 1, n + .25, GAP - 1, s - .25, { y: TOP, l: T.walk, per: 20, gap: 1.35, most: 3 })
  b.spot(0, TOP, -c); b.nest(-8, TOP, -c); b.nest(8, TOP, -c)

  // ---- the narrow bridge below
  const w = 1.15, X = tower ? 4.4 : 0
  for (const e of [-1, 1]) {
    b.slab(e * X, d - w, e * GAP, d + w, LOW, .25, 'grate', '#c9ced0')
    for (const v of [d - w, d + w]) { b.rail(e * X, v, e * GAP, v, LOW, T.rail); b.beam(e * X, LOW - .35, v, e * GAP, LOW - .35, v, .2, DARK) }
    if (!tower) { b.beam(e * GAP, -9, d, 0, LOW - .3, d, .3, '#a87a2c'); if (e < 0) { b.crate(-1.6, LOW, d - .7, .85); b.crate(1.6, LOW, d + .7, .85) } }
    b.spot(e * 6, LOW, d)
  }
  // ---- the small tower in the middle, on two floors
  if (tower) {
    const z1 = at - 4.2, z2 = d + 2.2, up = [1.6, d - 5.9, 3.9, d - 5.9 + 16 * .36]
    for (const x of [-3.6, 3.6]) for (const z of [z1 + .8, z2 - .8]) { b.tube(x, -30, z, x, LOW - .25, z, .8, 'paint', '#c98f2e', { solid: true, sides: 12 }); b.box(x - .18, LOW, z - .18, x + .18, -.4, z + .18, 'steel', T.post) }
    b.beam(-3.6, -13, z1 + .8, 3.6, -5, z1 + .8, .35, '#a87a2c'); b.beam(3.6, -13, z2 - .8, -3.6, -5, z2 - .8, .35, '#a87a2c')
    b.slab(-4.4, z1, 4.4, z2, LOW, .3, 'plate', '#98a3a4'); b.fence(-4.4, z1, 4.4, z2, LOW, [['w', d - w, d + w], ['e', d - w, d + w]])
    b.slab(-4.4, z1, 4.4, z2, 0, .4, 'plate', '#a5afad', [up]); b.fence(-4.4, z1, 4.4, z2, 0, [...pipes ? [['w', at - 1, at + 1], ['e', at - 1, at + 1]] : [], ...link ? [['n', -1, 1]] : []])
    b.stairs(2.75, up[3], 'n', LOW, 0, 2.1); b.fence(...up, 0, [['n', up[0], up[2]]]); b.take(up[0] - .1, up[1] - 1.5, up[2] + .1, up[3] + 1.2, LOW, 2.5, 'way')
    b.take(-4.4, d - w, 4.4, d + w, LOW, -.5, 'way')
    cover(b, -4.2, z1 + .2, 4.2, z2 - .2, { l: T.small, per: 16, gap: 1.25, most: 3 }); cover(b, -4.2, z1 + .2, 4.2, z2 - .2, { y: LOW, l: T.small, per: 18, gap: 1.25, most: 3 })
    b.lamp(-2, -.4, at, 1); b.lamp(-2, -.4, d, 1)
    b.spot(0, 0, at); b.spot(-2, 0, d); b.spot(0, LOW, at); b.spot(0, LOW, d)
  }
  // ---- the pipe walk, at the height of the decks: open, with pipes to duck behind
  if (pipes) for (const e of tower ? [-1, 1] : [1]) {
    const x1 = tower ? 4.4 : -GAP
    b.slab(e * x1, at - 1, e * GAP, at + 1, 0, .25, 'grate', '#c9ced0'); b.rail(e * x1, at + 1, e * GAP, at + 1, 0, T.rail)
    for (const [z, y] of [[at - 1.25, .3], [at - 1.25, .8], [at - 1.7, .3]]) b.tube(e * x1, y, z, e * GAP, y, z, .22, 'paint', y > .5 ? RUST : TEAL, { sides: 9 })
    b.box(e * x1, 0, at - 1.5, e * GAP, 1.02, at - 1.02)
    b.beam(e * x1, -.4, at, e * GAP, -.4, at, .3, '#a87a2c')
    b.spot(e * 7, 0, at)
  }
  if (link) { const z2 = at - 4.2; b.slab(-1, s, 1, z2, 0, .25, 'grate', '#c9ced0'); for (const x of [-1, 1]) b.rail(x, s, x, z2, 0, T.rail); b.beam(0, -.4, s, 0, -.4, z2, .3, '#a87a2c'); b.spot(0, 0, (s + z2) / 2) }
}
