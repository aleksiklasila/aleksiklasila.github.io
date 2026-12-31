// The oil rig: two platforms in the sea. What stays: the decks and their legs, a
// few ways across and not more, all of them to be seen. What is new for each
// seed, and never the same on both platforms: the one large building on each and
// which way round it stands, what lies on the open deck, the room under it, its
// steps, how far apart they are, and before all that how one gets across:
//
//   crossing  a corridor on one side with a way over its roof, a narrow bridge
//             far below on the other, and maybe a pipe walk or a small tower
//             Or, instead of these, a crane that only one team can climb
//   road      the same, and in the middle a wide bridge for cargo
//   island    a third, small platform in between. The large ones are turned, so
//             that all ways bend there
import { Build, BLUE, RUST, SAND, TEAL, WHITE, DARK, YELLOW, ORANGE, RED } from './build.js'
import { drill, quarters, works, plant, pad } from './landmarks.js'
import { cover, pick, between, lifeboat, PROPS } from './props.js'

const GAP = 10.5, DEEP = 47, SIDE = 20.5, LOW = -4, TOP = 4, IN = 14.5

export const RIGS = { crossing: { name: 'Two platforms' }, road: { name: 'Cargo bridge' }, island: { name: 'Three platforms' } }
const WALLS = [['#5d8f96', '#c9c2ae'], ['#c9c2ae', '#b8735a'], ['#b8735a', '#c9b59c'], ['#7f9a86', '#c9c2ae'], ['#c7a24f', '#8d8a78'], ['#8fa3ad', '#b9c3c6']]
const THEME = {
  rail: YELLOW, post: '#c98f2e',
  open: [['crates', 3], ['pipes', 3], ['barrier', 3], ['pump', 2], ['barrels', 2], ['reel', 2], ['machine', 1], ['skip', 1], ['pallets', 1]],
  small: [['barrels', 3], ['crate', 3], ['barrier', 3], ['pallets', 2]], under: [['pump', 3], ['crates', 3], ['pipes', 2], ['barrels', 2], ['boiler', 1]],
  roof: [['crates', 2], ['barrier', 3], ['pipes', 1], ['barrels', 1]], walk: [['crate', 2], ['barrier', 1]]
}

export function rig(r, q, plan) {
  const b = new Build(r, q), starts = [[], [], []], k = r() < .5 ? 1 : -1, island = plan === 'island', road = plan === 'road', walls = pick(q, WALLS)
  // All houses are of the same two colors, on the other platform the other way around.
  const T = b.T = { ...THEME, walls: [walls] }
  // How much farther apart the platforms are than they have to be.
  const by = island ? between(r, 3.4, 5) : between(r, -1, 2.4), turn = island
  // ---- the ways across. The corridor is at -c, the bridge below at +d.
  // Halves, so that bots find their way past what lies on a narrow walk.
  const half = (a, e) => Math.floor(between(r, a, e + 1)) + .5, c = half(10, 12), d = half(9, 12), crane = !island && !road && r() < .22 ? r() * 2 | 0 : -1, plain = island || road || crane >= 0, tower = !plain && r() < .6, pipes = !plain && r() < .55, link = tower && (!pipes || r() < .5), at = tower ? half(4, 5) : half(-2, 1), wide = road ? between(r, 2.6, 3.4) : 1, hall = r() < .6
  // ---- two different platforms, and either team may get either
  const marks = [drill, quarters, works, plant, pad], one = marks.splice(r() * 5 | 0, 1)[0], two = marks[r() * 4 | 0], back = r() < .7
  const sides = [one, two].map((mark, i) => {
    // By the corridor, with a walk from its roof, or in the middle of the deck.
    const far = (r() < .5) === !i !== !back, lz = far ? -SIDE + mark.z + between(r, .5, 1) : between(r, -1, 1), lu = 27.4 + between(r, -.6, .8)
    // The steps down at the back go up to the back, or to the front.
    // The deck itself: shallow, with home close to the sea, or with room to spare.
    const end = DEEP + Math.round(between(r, -3, 5)), deep = between(r, 25, 29), zs = Math.min(18, d + between(r, 4, 5.4)), hole = r() < .4, rev = r() < .45, us = rev ? between(r, 19, 21.5) : deep - 6.4
    return { mark, far, lz, lu, end, deep: rev ? us + 16 * .36 + 1.9 : deep, zs, us, rev, uf: between(r, 13.4, 16.2), hole, rows: r() * 4 | 0, wall: r() < .5, flip: r() < .5 || far && mark === quarters ? 1 : -1, notch: r() < .45 ? [between(r, 14.6, 16.2), Math.max(d + 2.6, between(r, 14, 16.5))] : null }
  })
  // What each has that the other may not have: a short way down to the bridge below,
  // a short way up onto the corridor, a post to look out from, a wall towards the
  // sea. Drawn for each, so that both are good at something, seldom at the same.
  // A crane is worth all of that: who has it has nothing else.
  const draw = () => { const l = ['down', 'up', 'post', 'wall'], out = []; while (out.length < 2) out.push(l.splice(r() * l.length | 0, 1)[0]); return out }
  sides.forEach((p, i) => { p.has = crane === i ? [] : draw(); p.front = p.has.includes('down'); p.ladder = p.has.includes('up'); if (p.front && !p.ladder) p.uf = between(r, 12.2, 14) })
  const on = (i, f) => b.turned(i ? 1 : -1, turn && !i ? -1 : 1, () => b.moved(by, 0, f)), gate = pipes || road ? [at - wide, at + wide] : null
  b.turned(1, k, () => {
    if (crane >= 0) on(crane, () => jib(b, GAP + 2 * by))
    sides.forEach((p, i) => on(i, () => platform(b, p, i, { c, d, gate, starts })))
    if (island) hub(b, { c, d, sides, hall, G: GAP + by, I: IN + by })
    else across(b, { c, d, at, tower, pipes, link, sides, hall, wide: road && wide, G: GAP + by, I: IN + by })
  })
  return {
    b, plan: { marks: sides.map(p => p.mark.name), note: [...sides.map(p => p.mark.name), ...crane < 0 ? [] : ['crane']] }, indoors: .33, hub: island ? 6.4 : 0, sea: -16, drowned: -9, starts, levels: [LOW, 0, TOP, 7.2], long: Math.max(...sides.map(p => p.end)) + by, wide: SIDE + .5,
    middle: { name: island ? 'Island' : 'Crossings', x: GAP + by - 1, z: 15, low: -5 }
  }
}

// A crane left standing with its arm over the other deck, and a container on its
// hook. A way across for the side that can climb it, seen from everywhere: over
// there it only goes down, a storey and a bit. far: how far off the other deck is.
function jib(b, far) {
  const { r, q } = b, z = between(r, -4.4, -1.4), y = 4.75, w = .85, back = GAP + 4.6, end = -far - between(r, 1.8, 2.6), c = pick(q, [ORANGE, YELLOW, RED]), m = GAP + 2.4, top = y + 5.4, hang = between(r, -3, 3)
  b.slab(end, z - w, back, z + w, y, .16, 'grate', '#c9ced0')
  for (const v of [z - w, z + w]) {
    b.rail(end, v, back, v, y, b.T.rail); b.beam(end, y - .2, v, back, y - .2, v, .2, c)
    // The chord below, and what joins them.
    b.beam(end + 1.5, y - 1, z, m, y - 1.3, z, .2, c)
    for (let x = end + 1.5; x < m - 1; x += 2) { b.beam(x, y - .2, v, x + 1, y - 1.1, z, .1, c); b.beam(x + 1, y - 1.1, z, x + 2, y - .2, v, .1, c) }
    // The mast, one walks through it.
    for (const x of [m - 1.1, m + 1.1]) { const o = v + Math.sign(v - z) * .3; b.box(x - .14, 0, o - .14, x + .14, y + 2.6, o + .14, 'steel', c); b.beam(x, y + 2.6, o, m, top, z, .22, c) }
    for (let h = 0; h < y - 2; h += 1.5) { const o = v + Math.sign(v - z) * .3; b.beam(m - 1.1, h, o, m + 1.1, h + 1.5, o, .1, c) }
    b.beam(m, top, z, end + 3, y + .05, v, .06, DARK); b.beam(m, top, z, hang, y + .05, v, .06, DARK); b.beam(m, top, z, m + 6.4, .1, v, .08, DARK)
  }
  b.box(m + 5.6, 0, z - 1.3, m + 7.2, 1.2, z + 1.3, 'concrete', '#8f938c')
  // The cabin hangs beside the mast.
  b.look(m - 1, y - 1.2, z + w + .5, m + 1, y + .9, z + w + 1.9, 'paint', c); b.look(m - 1.04, y - .4, z + w + .7, m - .98, y + .6, z + w + 1.7, 'glass', '#7fa6b5')
  b.ladder(back + .5, z, 'w', 0, y)
  // Its load.
  b.container(hang, -.6, z, 'z', pick(q, b.paints)); for (const u of [-1, 1]) for (const v of [-2.8, 2.8]) b.beam(hang + u, 2, z + v, hang, y - 1.2, z, .05, DARK)
  b.lamp(m, y + 2.4, z, 1); b.spot(hang + 4, y, z); b.spot(end + 1, y, z)
  b.take(m - 1.6, z - 1.6, back + 1.8, z + 1.6, 0, 9, 'way'); b.take(m + 5.4, z - 1.5, m + 7.4, z + 1.5, 0, 1.3)
  b.take(end - 2.6, z - 1.7, -far, z + 1.7, 0, 9, 'way')
}

function platform(b, p, i, { c, d, gate, starts }) {
  const { r, T } = b, { mark, lz, lu, deep, zs, us, uf, end: LONG } = p, row = LONG - 7.4, run = 16 * .36, name = i ? 'RED' : 'BLUE'
  // ================ the deck, with holes where one gets down
  const front = [uf - 1.15, d - 1.7 - run, uf + 1.15, d - 1.7], rear = [us, zs - 1.15, us + run, zs + 1.15], holes = p.front ? [front, rear] : [rear]
  if (mark.hole) holes.push([lu + mark.hole[0], lz + mark.hole[1], lu + mark.hole[2], lz + mark.hole[3]])
  if (p.notch) holes.push([GAP - 1, p.notch[1], p.notch[0], SIDE + 1])
  b.slab(GAP, -SIDE, LONG, SIDE, 0, .5, 'deck', '#ffffff', holes)
  b.fence(GAP, -SIDE, LONG, SIDE, 0, [['w', -c - 1.7, -c + 1.7], ...gate ? [['w', ...gate]] : [], ...p.notch ? [['w', p.notch[1], SIDE], ['s', GAP, p.notch[0]]] : []])
  // A corner may be missing.
  if (p.notch) { const [x, z] = p.notch; b.rail(x, z, x, SIDE, 0, T.rail); b.rail(GAP, z, x, z, 0, T.rail); b.take(GAP - 1, z, x, SIDE + 1, -1, 3, 'house'); b.look(x - .25, -1.3, z, x + .25, -.5, SIDE, 'steel', YELLOW); b.look(GAP, -1.3, z - .25, x, -.5, z + .25, 'steel', YELLOW) }
  if (p.front) b.take(front[0] - .1, front[1] - 1.7, front[2] + .1, front[3] + .3, 0, 2.6, 'way'); b.take(rear[0] - (p.rev ? 1.6 : .2), rear[1] - .1, rear[2] + (p.rev ? .2 : 1.6), rear[3] + .1, 0, 2.6, 'way')
  for (const [x1, z1, x2, z2, e] of [...p.front ? [[...front, 'n']] : [], [...rear, p.rev ? 'w' : 'e']]) b.fence(x1, z1, x2, z2, 0, [e === 'n' ? ['n', x1, x2] : [e, z1, z2]])
  // Legs down into the sea, beams between them.
  for (const [x, z] of [[17, -15.5], [LONG - 5, -15.5], [LONG - 5, 15.5], [34, 6]]) { b.tube(x, -30, z, x, -.5, z, 1.7, 'paint', '#c98f2e', { solid: true, sides: 14, cap: false }); b.tube(x, -17, z, x, -13.5, z, 1.76, 'rust', '#8a5a44', { sides: 14, cap: false }) }
  b.tube(17, -30, 15.5, 17, LOW - .25, 15.5, 1.7, 'paint', '#c98f2e', { solid: true, sides: 14 })
  for (const [x1, z1, x2, z2] of [[17, -15.5, LONG - 5, -15.5], [LONG - 5, -15.5, LONG - 5, 15.5], [17, 15.5, LONG - 5, 15.5], [17, -15.5, 17, 15.5]]) { b.tube(x1, -13, z1, x2, -5.5, z2, .5, 'paint', '#a87a2c', { sides: 8, cap: false }); b.tube(x1, -5.5, z1, x2, -13, z2, .5, 'paint', '#a87a2c', { sides: 8, cap: false }) }
  for (const z of [-SIDE + .25, SIDE - .25]) b.look(z > 0 && p.notch ? p.notch[0] : GAP, -1.3, z - .25, LONG, -.5, z + .25, 'steel', YELLOW)
  for (const x of [GAP + .25, LONG - .25]) b.look(x - .25, -1.3, -SIDE, x + .25, -.5, x < 20 && p.notch ? p.notch[1] : SIDE, 'steel', YELLOW)
  // A lifeboat at the back.
  for (const z of [-9, 9]) { lifeboat(b, LONG + 2.4, .7, z, ORANGE); for (const v of [-2, 2]) { b.beam(LONG - .2, 0, z + v, LONG + .6, 3.4, z + v, .16, WHITE); b.beam(LONG + .6, 3.4, z + v, LONG + 2.6, 3.2, z + v, .16, WHITE); b.beam(LONG + 2.4, 3.2, z + v, LONG + 2.4, 1.6, z + v, .05, DARK) } }
  if (!i) {
    // The flame that burns off the gas.
    for (const v of [-.5, .5]) { b.beam(LONG - 4, .4, -SIDE, LONG + 12, 13, -SIDE - 16 + v, .16, WHITE); b.beam(LONG - 4, 1.8, -SIDE, LONG + 12, 14, -SIDE - 16, .16, WHITE) }
  }

  // ================ the large building
  const gang = p.far ? -c - lz : null
  b.moved(lu, lz, () => b.turned(1, p.flip, () => mark.build(b, gang === null ? null : gang * p.flip, T)))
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
  const n = d - 1.7 - run - .3, s = Math.min(SIDE - .6, zs + 1.6), w = deep, pit = p.hole && !p.rev && us - 1.2 - (uf + 2.6) > 3 ? [uf + 2.6, d - 2.4, Math.min(us - 1.2, uf + 6.4), d + 1] : null
  b.slab(GAP, n, w, s, LOW, .25, 'plate', '#98a3a4', pit ? [pit] : [])
  b.fence(GAP, n, w, s, LOW, [['w', d - 1.15, d + 1.15]]); if (pit) b.fence(...pit, LOW)
  if (p.wall) b.wall('z', w - .1, n, s, LOW, -.5, 'panel', '#8a9a93', [[n + 1, n + 4, 1.1, 2.4], [s - 5, s - 2, 1.1, 2.4]], .2)
  if (p.front) b.stairs(uf, d - 1.7, 'n', LOW, 0, 2.1); p.rev ? b.stairs(us + run, zs, 'w', LOW, 0, 2.1) : b.stairs(us, zs, 'e', LOW, 0, 2.1)
  if (p.front) b.take(uf - 1.2, n, uf + 1.2, d - .3, LOW, -.6, 'way'); b.take(us - (p.rev ? 0 : 1.6), zs - 1.2, us + run + (p.rev ? 1.6 : 0), zs + 1.2, LOW, -.6, 'way'); b.take(GAP, d - 1.2, us, d + 1.2, LOW, -.6, 'way')
  for (const x of [GAP + .5, w - .5]) for (const z of [n + .3, s - .3]) b.box(x - .15, LOW, z - .15, x + .15, -.5, z + .15, 'steel', T.post)
  cover(b, GAP + .3, n + .2, w - .4, s - .2, { y: LOW, l: T.under, per: 26, gap: 1.3, most: 6 })
  for (const x of [GAP + 5, w - 3]) for (const z of [n + 3, s - 3]) b.lamp(x, -.5, z, 1)
  b.spot(GAP + 4, LOW, d); b.spot(w - 2, LOW, d - 3); b.spot(p.rev ? us + run + 1 : us - 1, LOW, zs)

  // ================ towards the sea: a wall of containers, or one to climb onto
  const edge = (x, f) => { for (let i = 0; i < 24; i++) { const z = between(r, -SIDE + 4, SIDE - 4); if (thing(b, x - 1.3, z - 3.1, x + 1.3, z + 3.1, 5, 1.2, () => f(z))) return true } }
  if (p.has.includes('post')) {
    const x = GAP + 2.7, back = x + 1.75
    for (let i = 0; i < 24; i++) {
      const z = between(r, -SIDE + 4, SIDE - 4)
      if (!b.free(x - 1.3, z - 3.1, back + 1.2, z + 3.1, 0, 5, .5)) continue
      b.container(x, 0, z, 'z', pick(b.q, b.paints)); b.take(x - 1.3, z - 3.1, x + 1.3, z + 3.1, 0, 5); b.take(x + 1.3, z - 1, back + 1.3, z + 1, 0, 5, 'way')
      // Bags at its edge, and nothing at all behind one's back.
      b.ladder(back, z, 'w', 0, 2.6); for (const v of [-1.5, 1.5]) PROPS.bags[3](b, b.q, x - .78, 2.6, z + v, true)
      b.nest(x, 2.6, z); b.spot(x, 2.6, z - 1.6); break
    }
  }
  if (p.has.includes('wall')) for (let i = 0, n = 2 + (r() < .5); i < n; i++) edge(GAP + 2.4 + i * .5, z => b.container(GAP + 2.4 + i * .5, 0, z, 'z', pick(b.q, b.paints)))
  // ================ the open deck
  const E = row - 1.4, areas = p.far ? [[16.6, lz + mark.z + 2, 26.8, SIDE], [28.2, lz + mark.z + 2, E, SIDE]] : [[21.6, -SIDE, E, lz - mark.z - 1.6], [16.6, lz + mark.z + 1.6, E, SIDE]]
  const kinds = [cargo, racks, tanks]
  let j = p.rows, tunnels = 1
  for (const [x1, z1, x2, z2] of areas) if (x2 - x1 > 6 && z2 - z1 > 4) { const f = kinds[j++ % 3]; if (f(b, x1 + .3, z1 + .2, x2 - .3, z2 - .3, tunnels > 0)) tunnels = 0 }
  // Along the edge to the gap, where one is seen from the other platform.
  cover(b, GAP + .3, -SIDE + .3, 16.2, SIDE - .3, { l: T.small, per: 26, gap: 1.4, most: 6 })
  for (const a of areas) cover(b, a[0], a[1] + .2, a[2], a[3] - .2, { l: T.open, per: 34, gap: 1.6, most: 4 })
  // ================ home, behind a row of containers with gaps in it
  const home = [[-16.4, 0], [-9, 1], [-1.4, 0], [6.6, 1], [14.6, 0]], o = between(r, -1, 1)
  for (const [z, in_] of home) { const x = row + in_ * 1.5, u = Math.max(-SIDE + 3.2, Math.min(SIDE - 3.2, z + o)); if (!b.free(x - 1.25, u - 3.1, x + 1.25, u + 3.1, 0, 5, .8)) continue; b.container(x, 0, u, 'z', pick(b.q, b.paints)); if ((in_ + p.rows) % 2 || !in_) b.container(x, 2.6, u + .3, 'z', pick(b.q, b.paints)); b.take(x - 1.25, u - 3.1, x + 1.25, u + 3.4, 0, 5.2) }
  const list = []
  for (let z = -SIDE + 2; z <= SIDE - 2; z += 2.6) list.push([LONG - 1.6, z])
  starts[i ? 2 : 1].push(...list.map(([x, z]) => { b.take(x - .8, z - .8, x + .8, z + .8, 0, 2, 'way'); const a = b.area(x, z, x, z); return [a[0], 0, a[1]] }))
  cover(b, row + 2, -SIDE + .3, LONG - 2.6, SIDE - .3, { l: T.small, per: 34, gap: 1.4, most: 4, sure: true })
  b.sign({ x: row - 1.3, y: 2, z: -1.4 + o, face: 'w', w: 2.8, h: .8, text: name, bg: i ? '#98352a' : '#1f5c95' })
  b.spot(GAP + 3, 0, 0); b.spot(GAP + 3, 0, -6); b.spot(20, 0, SIDE - 3); b.spot(20, 0, p.far ? 4 : -SIDE + 3); b.spot(row - 2.6, 0, 14); b.spot(row - 2.6, 0, -14); b.nest(GAP + 2, 0, 2)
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
    thing(b, x - hx, z - hz, x + hx, z + hz, 5.2, 1.4, () => { const o = may && !open && r() < .5; b.container(x, 0, z, along, pick(q, b.paints), o); if (o) open = true; else if (r() < .4) b.container(x, 2.6, z, along, pick(q, b.paints)) })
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
function across(b, { c, d, at, tower, pipes, link, sides, hall, wide, G, I }) {
  const { r, T } = b, H = 1.7
  // ---- the corridor
  const color = T.walls[0], n = -c - H, s = -c + H, door = link ? [[-1, 1, 0, 2.4]] : []
  b.slab(-G, n, G, s, 0, .3, 'plate', '#96a19f'); b.take(-I, n, I, s, 0, 3.6, 'house')
  const broken = r() < .5 ? between(r, -7, 3.5) : null, hole = broken !== null && !(link && broken < 1.6 && broken + 3 > -1.6)
  if (!hall) girders(b, -G, G, n, s, link ? [[-1, 1]] : [])
  else for (const [z, outside] of [[n + .1, true], [s - .1, false]]) {
    const open = outside ? [] : [...door]
    if (hole && outside === (at < 0)) { open.push([broken, broken + 3, 0, 2.7]); b.rail(broken, outside ? n + .05 : s - .05, broken + 3, outside ? n + .05 : s - .05, 0, T.rail) }
    if (!outside) for (const e of [-1, 1]) open.push(e < 0 ? [-G - 3.3, -G - 1.1, 0, 2.4] : [G + 1.1, G + 3.3, 0, 2.4])
    for (let x = -G + .6; x + 1.9 < G; x += 2.7) if (!open.some(([p, v]) => x < v + .3 && x + 1.9 > p - .3)) open.push([x, x + 1.9, 1.05, 2.25])
    b.wall('x', z, -I, I, 0, 3.6, 'panel', color[0], open, .2)
  }
  b.box(-I, 3.6, n, I, TOP, s, 'plate', '#8d9896')
  for (let x = -10; x <= 10; x += 5) { b.lamp(x, 3.6, -c, .9); if (Math.abs(x) < 9) { b.look(x - .12, -.7, n, x + .12, -.3, s, 'steel', DARK) } }
  for (const v of [n, s]) { b.beam(-G, -.5, v, G, -.5, v, .3, '#a87a2c'); for (const e of [-1, 1]) b.beam(e * G, -4, v, e * 4, -.5, v, .24, '#a87a2c') }
  cover(b, -G + 1, n + .25, G - 1, s - .25, { l: T.walk, per: 17, gap: 1.35, most: 3 })
  b.spot(0, 0, -c); b.spot(-6, 0, -c); b.spot(6, 0, -c)
  // ---- its roof. A low edge: one is quick up there, and seen.
  const gaps = []
  sides.forEach((p, i) => {
    const e = i ? 1 : -1, gap = (side, x1, x2) => gaps.push([side, Math.min(e * x1, e * x2), Math.max(e * x1, e * x2)])
    if (p.far) gaps.push([i ? 'e' : 'w', -c - 1, -c + 1]); else gap('n', I - 2.1, I - .15)
    if (p.ladder) gap('s', G + 1.6, G + 2.8)
  })
  b.fence(-I + .1, n + .1, I - .1, s - .1, TOP, gaps, hall ? b.parapet(.55, color[1]) : undefined)
  // Higher over the walk to the tower: who drops onto that lands in the sea.
  if (link) b.box(-2.7, TOP, s - .24, 2.7, TOP + 1.7, s + .04, 'panel', color[1])
  cover(b, -G + 1, n + .25, G - 1, s - .25, { y: TOP, l: T.walk, per: 20, gap: 1.35, most: 3 })
  b.spot(0, TOP, -c); b.nest(-8, TOP, -c); b.nest(8, TOP, -c)

  // ---- the narrow bridge below
  const w = 1.15, X = tower ? 4.4 : 0
  for (const e of [-1, 1]) {
    b.slab(e * X, d - w, e * G, d + w, LOW, .25, 'grate', '#c9ced0')
    for (const v of [d - w, d + w]) { b.rail(e * X, v, e * G, v, LOW, T.rail); b.beam(e * X, LOW - .35, v, e * G, LOW - .35, v, .2, DARK) }
    if (!tower) { b.beam(e * G, -9, d, 0, LOW - .3, d, .3, '#a87a2c'); if (e < 0) { b.crate(-1.6, LOW, d - .7, .85); b.crate(1.6, LOW, d + .7, .85) } }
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
  // ---- the bridge for cargo: wide, and a frame over it every few meters
  if (wide) {
    const z1 = at - wide, z2 = at + wide
    b.slab(-G, z1, G, z2, 0, .4, 'plate', '#a5afad'); b.take(-G - 2, at - .6, G + 2, at + .6, 0, 2.4, 'way')
    for (const z of [z1, z2]) { b.rail(-G, z, G, z, 0, T.rail); b.look(-G, -1.2, z - .15, G, -.4, z + .15, 'steel', '#a87a2c'); for (const e of [-1, 1]) b.beam(e * G, -5.5, z, e * 3, -1, z, .3, '#a87a2c'); b.look(-G + 1, .005, z + (z < at ? .5 : -.6), G - 1, .02, z + (z < at ? .6 : -.5), 'paint', YELLOW) }
    for (const x of [-G * .6, 0, G * .6]) { for (const z of [z1, z2]) b.box(x - .13, 0, z - .13, x + .13, 4.6, z + .13, 'steel', '#a87a2c'); b.look(x - .15, 4.4, z1, x + .15, 4.8, z2, 'steel', '#a87a2c') }
    // Pipes on that frame: past the railing at each end, down, and in below the deck.
    for (const [o, z, u] of [[-.7, z1 - .5, .6], [0, z2 + 1.05, 1.15], [.7, z2 + .5, .6]]) {
      const way = [[G - u, 5, at + o], [G - u, 5, z], [G - u, -1.3, z], [G + 2, -1.3, z]], c = o ? RUST : TEAL
      b.tube(-way[0][0], 5, at + o, way[0][0], 5, at + o, .2, 'paint', c, { sides: 8 })
      for (const e of [-1, 1]) way.forEach(([x, y, v], i) => { const t = way[i + 1]; if (!t) return; b.tube(e * x, y, v, e * t[0], t[1], t[2], .2, 'paint', c, { sides: 8 }) })
    }
    // Cargo at its edges, first here and then there.
    const f = r() < .5 ? 1 : -1; for (const e of [-1, 1]) { const x = e * (G * .3), z = at + f * e * (wide - .75); b.crate(x, 0, z, 1.25); b.crate(x + e * 1.3, 0, z, 1.1); b.barrel(e * G * .78, 0, at - f * e * (wide - .5), b.paints[0]); b.barrel(e * G * .78 + .7, 0, at - f * e * (wide - .5), b.paints[0]) }
    b.spot(-6, 0, at); b.spot(0, 0, at); b.spot(6, 0, at); b.nest(-G * .3, 0, at)
  }
  // ---- the pipe walk, at the height of the decks: open, with pipes to duck behind
  if (pipes) for (const e of tower ? [-1, 1] : [1]) {
    const x1 = tower ? 4.4 : -G
    b.slab(e * x1, at - 1, e * G, at + 1, 0, .25, 'grate', '#c9ced0'); b.rail(e * x1, at + 1, e * G, at + 1, 0, T.rail)
    for (const [z, y] of [[at - 1.25, .3], [at - 1.25, .8], [at - 1.7, .3]]) b.tube(e * x1, y, z, e * G, y, z, .22, 'paint', y > .5 ? RUST : TEAL, { sides: 9 })
    b.box(e * x1, 0, at - 1.5, e * G, 1.02, at - 1.02)
    b.beam(e * x1, -.4, at, e * G, -.4, at, .3, '#a87a2c')
    b.spot(e * 7, 0, at)
  }
  if (link) { const z2 = at - 4.2; b.slab(-1, s, 1, z2, 0, .25, 'grate', '#c9ced0'); for (const x of [-1, 1]) b.rail(x, s, x, z2, 0, T.rail); b.beam(0, -.4, s, 0, -.4, z2, .3, '#a87a2c'); b.spot(0, 0, (s + z2) / 2) }
}
// A corridor without walls: only the frame that carries its roof.
function girders(b, x1, x2, n, s, door) {
  const c = '#a87a2c', l = x2 - x1, k = Math.max(1, Math.round(l / 3.6))
  for (const z of [n + .12, s - .12]) {
    let x = x1; for (const [a, e] of z > (n + s) / 2 ? door : []) { b.rail(x, z, a, z, 0, YELLOW); x = e } b.rail(x, z, x2, z, 0, YELLOW)
    for (let i = 0; i <= k; i++) { const u = x1 + l * i / k; b.box(u - .1, 0, z - .1, u + .1, 3.6, z + .1, 'steel', c); if (i < k && !door.some(([a, e]) => a < u + l / k && e > u)) b.beam(u, i % 2 ? 3.5 : .2, z, u + l / k, i % 2 ? .2 : 3.5, z, .12, c) }
  }
}

// ================ the third platform, where all ways meet and none goes straight.
// Everything is drawn for the platform in the east, and once more for the other,
// a half turn around: the corridor from there arrives at the other end.
function hub(b, { c, d, sides, hall, G, I }) {
  const { r, T } = b, H = 1.7, X = 6.4, Z = c + 2.4, run = 16 * .36, w = 1.15, n = -c - H, s = -c + H, each = f => sides.forEach((p, i) => b.turned(i ? 1 : -1, i ? 1 : -1, () => f(p, i)))
  const down = [3.45, -7 - .1, 5.75, -7 - .1 + run], holes = [], color = T.walls[0]
  each(() => holes.push(b.area(...down)))
  // Legs, two floors.
  for (const x of [-4.4, 4.4]) for (const z of [-Z + 2, Z - 2]) { b.tube(x, -30, z, x, LOW - .3, z, 1.1, 'paint', '#c98f2e', { solid: true, sides: 14 }); b.box(x - .2, LOW, z - .2, x + .2, -.4, z + .2, 'steel', T.post) }
  for (const e of [-1, 1]) { b.beam(-4.4, -13, e * (Z - 2), 4.4, -5, e * (Z - 2), .4, '#a87a2c'); b.beam(e * 4.4, -13, -Z + 2, e * 4.4, -5, Z - 2, .4, '#a87a2c') }
  const local = (z1, z2) => [['e', z1, z2], ['w', -z2, -z1]]
  b.slab(-X, -Z, X, Z, LOW, .3, 'plate', '#98a3a4'); b.slab(-X, -Z, X, Z, 0, .4, 'plate', '#a5afad', holes)
  // The fence is the same for both, k is already in it.
  b.fence(-X, -Z, X, Z, LOW, local(d - w, d + w)); b.fence(-X, -Z, X, Z, 0, local(n, s))
  // High up from one corridor to the other, over the whole length of it.
  const S = 1.2
  b.slab(-S, n + .7, S, -n - .7, TOP, .25, 'grate', '#c9ced0'); for (const z of [-7, 0, 7]) for (const x of [-S + .1, S - .1]) b.box(x - .1, 0, z - .1, x + .1, TOP - .25, z + .1, 'steel', T.post)
  b.rail(-S, n + .7, S, n + .7, TOP, T.rail); b.rail(-S, -n - .7, S, -n - .7, TOP, T.rail)
  each((p, i) => {
    // ---- the island
    b.rail(S, s - .7, S, -1.9, TOP, T.rail); b.rail(S, .44, S, -n - .7, TOP, T.rail)
    b.slab(S, n + .7, I, s - .7, TOP, .25, hall ? 'plate' : 'grate', '#a9b3b1'); b.rail(S, n + .7, X, n + .7, TOP, T.rail); b.rail(S, s - .7, X, s - .7, TOP, T.rail)
    b.stairs(S + 1.1, .44 + run, 'n', 0, TOP, 2); b.slab(S, -1.9, S + 2.15, .44, TOP, .25, 'grate', '#c9ced0'); b.rail(S, -1.9, S + 2.15, -1.9, TOP, T.rail); b.rail(S + 2.15, -1.9, S + 2.15, .44, TOP, T.rail); b.take(S, -1.9, S + 2.2, run + 1.8, 0, 6, 'way')
    b.stairs(4.6, down[3], 'n', LOW, 0, 2.1); b.fence(...down, 0, [['n', down[0], down[2]]]); b.take(down[0] - .1, down[1] - 1.5, down[2] + .1, down[3] + 1.4, LOW, 2.5, 'way')
    b.take(2, n, X, s, 0, 3, 'way'); b.take(-1, d - w, X, d + w, LOW, -.5, 'way')
    b.lamp(3, -.4, d, 1); b.lamp(3, -.4, -4, 1); b.spot(3, 0, n + 1.7); b.spot(3, 0, 8); b.spot(0, TOP, 4); b.spot(2, LOW, d - 2); b.spot(3, LOW, 0); b.nest(0, TOP, n + 1.7)
    // ---- the corridor to it, and its roof
    b.slab(X, n, G, s, 0, .3, 'plate', '#96a19f'); b.take(X, n, I, s, 0, 3.6, 'house')
    if (hall) for (const z of [n + .1, s - .1]) { const open = z > n + 1 ? [[G + 1.1, G + 3.3, 0, 2.4]] : []; for (let x = X + 1; x + 1.9 < G; x += 2.7) open.push([x, x + 1.9, 1.05, 2.25]); b.wall('x', z, X + .4, I, 0, TOP - .4, 'panel', color[0], open, .2) }
    else girders(b, X + .3, G, n, s, [])
    if (hall) b.box(X, TOP - .4, n, I, TOP - .24, s, 'plate', '#8d9896')
    b.slab(X, n, I, n + .7, TOP, .25, 'plate', '#8d9896'); b.slab(X, s - .7, I, s, TOP, .25, 'plate', '#8d9896')
    const gaps = [['w', -c - 1, -c + 1]]
    if (p.far) gaps.push(['e', -c - 1, -c + 1]); else gaps.push(['n', I - 2.1, I - .15])
    if (p.ladder) gaps.push(['s', G + 1.6, G + 2.8])
    b.fence(X + .1, n + .1, I - .1, s - .1, TOP, gaps, hall ? b.parapet(.55, color[1]) : undefined)
    b.lamp((X + G) / 2, TOP - .4, -c, .9); for (const v of [n, s]) { b.beam(X, -.5, v, G, -.5, v, .3, '#a87a2c'); b.beam(G, -4, v, X + 1, -.5, v, .24, '#a87a2c') }
    b.box((X + G) / 2 - .5, 0, n + .25, (X + G) / 2 + .6, 1.1, n + 1.3, 'crate', '#7d8f98'); b.spot((X + G) / 2, 0, -c + .5); b.spot((X + I) / 2, TOP, -c)
    // ---- the bridge below
    b.slab(X, d - w, G, d + w, LOW, .25, 'grate', '#c9ced0'); for (const v of [d - w, d + w]) { b.rail(X, v, G, v, LOW, T.rail); b.beam(X, LOW - .35, v, G, LOW - .35, v, .2, DARK) }
    b.spot((X + G) / 2, LOW, d)
  })
  // A crane at one end of it, to be seen from everywhere.
  const e = r() < .5 ? 1 : -1; b.turned(e, e, () => {
    const x = 4.5, z = Z - 3.2, c = b.paints[0]; b.tube(x, 0, z, x, 8, z, .95, 'paint', '#c98f2e', { solid: true, sides: 16 }); b.take(x - 1, z - 1, x + 1, z + 1, 0, 6); b.look(x - 1.5, 8, z - 1.8, x + 1.5, 10.6, z + 1.4, 'panel', c); b.look(x - 1.55, 9, z - 1.9, x + .3, 10.2, z - 1.7, 'dark', '#15191b')
    for (const v of [-.6, .6]) b.beam(x + v, 9, z - 1.6, x + v * .3 - 5, 19, z - 17, .22, c); b.beam(x, 12.6, z + .8, x - 5, 19, z - 17, .06, DARK); b.beam(x, 10.6, z + 1, x, 12.6, z + .8, .3, c); b.beam(x - 5, 19, z - 17, x - 5, 11, z - 17, .05, DARK); b.look(x - 5.3, 10.4, z - 17.3, x - 4.7, 11, z - 16.7, 'steel', RED)
  })
  cover(b, -X + .3, -Z + .3, X - .3, Z - .3, { l: T.small, per: 26, gap: 1.35, most: 6 }); cover(b, -X + .3, -Z + .3, X - .3, Z - .3, { y: LOW, l: T.under, per: 34, gap: 1.35, most: 7 })
}
