// The yard: small, open and quick. There is no room to sit in: whoever stands
// behind something can be reached from two sides. What stays: the ground, the
// wall around it, the houses of the neighbours. What is new for each seed: how
// long and wide it is, what lies on it, and before all that which kind it is:
//
//   scrap  a row of containers with planks from roof to roof, a ditch, and an
//          open middle with something in it or not
//   cars   racks one can walk on, car carriers, rows of wrecks
//   depot  stacks of containers in lanes, some with a way over their roofs
//   drill  a training ground: rooms of plywood without a roof, around a tower
//   build  an unfinished house, or two of them with a bridge, and pits
//   mixed  pieces of all of these next to each other, drawn anew for each half
//
// The last ones are in lots.js and drill.js.
import { Build, GRAY } from './build.js'
import { bus, gantry, heap } from './middles.js'
import { cover, pick, between } from './props.js'
import { PIECES, halves, ends, cars, depot, mixed, site } from './lots.js'
import { drill } from './drill.js'
import { dice } from './shared.js'

const TOP = 2.6, DITCH = -1.4
const OPEN = [['tyres', 3], ['block', 3], ['car', 3], ['barrels', 3], ['pallets', 2], ['cubes', 1], ['skip', 1]]
const LOW = [['tyres', 3], ['block', 3], ['pallets', 2], ['barrels', 2]]
const HOME = [['car', 3], ['tyres', 2], ['skip', 2], ['cubes', 2], ['pallets', 2]]

export const YARDS = {
  scrap: { name: 'Scrapyard', make: scrap, sign: 'SCRAP BOUGHT HERE' },
  cars: { name: 'Car yard', make: cars, sign: 'USED CARS AND PARTS', wall: ['corr', '#8d979a'] },
  depot: { name: 'Container depot', make: depot, sign: 'DEPOT 7', wall: ['concrete', '#b4b5ae'] },
  drill: { name: 'Training ground', make: drill, sign: 'LIVE FIRE. KEEP OUT', other: 'STAY BEHIND THE LINE', wall: ['corr', '#7f866c'] },
  build: { name: 'Building site', make: site, sign: 'HARD HATS ONLY', wall: ['panel', '#7f9099'] },
  mixed: { name: 'Mixed yard', make: mixed, sign: 'WE TAKE ANYTHING', wall: ['brick', '#a98a72'] }
}

export function yard(r, q, plan) {
  const b = new Build(r, q), P = YARDS[plan], more = P.make(b)
  round(b, more.long, more.wide - .5, P)
  b.bare = .37
  return { b, sea: -30, drowned: -20, ...more }
}

function scrap(b) {
  const { r, q } = b, starts = [[], [], []], LONG = between(r, 29.5, 32), SIDE = between(r, 15.2, 16.8)
  // change: row and ditch are on the other side in the other half.
  const change = r() < .45, middle = pick(r, change ? [null, null, gantry] : [bus, gantry, heap, heap, null]), k = r() < .5 ? 1 : -1
  const half = halves(b, k, change)

  // ---- the ground, with the ditch in it
  // few: who has the short row of containers has the long ditch.
  const zd = between(r, 9.6, 11.2), wd = 1.5, few = r() < .5 ? pick(r, [-1, 1]) : 0, dig = s => !few ? between(r, 10, 18) : few === s ? between(r, 15.5, 18.5) : between(r, 9, 12), long = { 1: dig(1), [-1]: dig(-1) }, holes = [], STEPS = 4, run = .42
  const dug = (x1, z1, x2, z2) => { const a = b.area(x1, z1, x2, z2); holes.push(a) }
  half(s => dug(change ? -1.5 : 0, zd - wd, long[s] + STEPS * run, zd + wd))
  if (change) holes.push([-1.5, -zd + wd, 1.5, zd - wd])
  b.slab(-LONG, -SIDE - .4, LONG, SIDE + .4, 0, .5, 'dirt', '#ffffff', holes)
  // Walls and floor of it. A wall is left out where it opens to the other part.
  const side = (x1, z1, x2, z2) => b.box(x1, DITCH - .4, z1, x2, -.02, z2, 'concrete', '#a9a59a')
  half(s => {
    const a = change ? -1.5 : 0, end = long[s]
    b.box(a, DITCH - .4, zd - wd, end + .1, DITCH, zd + wd, 'dirt', '#c9c2b4')
    side(change ? 1.5 : 0, zd - wd - .25, end + STEPS * run, zd - wd); side(a, zd + wd, end + STEPS * run, zd + wd + .25)
    if (change) side(-1.75, zd - wd, -1.5, zd + wd + .25)
    for (let i = 0; i < STEPS; i++) b.box(end + i * run, DITCH - .4, zd - wd, end + (i + 1) * run + (i === STEPS - 1 ? .1 : 0), DITCH + (i + 1) * -DITCH / (STEPS + 1), zd + wd, 'concrete', '#b7b3a6', { step: true })
    b.take(end - .4, zd - wd, end + STEPS * run + 1.4, zd + wd, DITCH, 2, 'way'); b.take(a, zd - wd - .3, end + STEPS * run, zd + wd + .3, -.1, 3, 'way')
    // Planks over it, and something in it to duck behind.
    const p = between(r, 4.5, end - 4)
    b.box(p - .7, -.12, zd - wd - .4, p + .7, .03, zd + wd + .4, 'planks', '#b99a6c')
    const c = p + (p > end / 2 ? -3 : 3)
    if (r() < .7) b.crate(c, DITCH, zd + pick(r, [-.85, .85]), 1.1)
    b.spot(end * .5, DITCH, zd); b.spot(p, 0, zd)
  })
  if (change) {
    b.box(-1.5, DITCH - .4, -zd + wd, 1.5, DITCH, zd - wd, 'dirt', '#c9c2b4'); b.take(-1.8, -zd, 1.8, zd, -.1, 3, 'way')
    for (const s of [-1, 1]) side(s * 1.5, -zd + wd, s * 1.75, zd - wd)
    // One wide bridge in the middle, or two narrow ones.
    for (const [z, w] of middle ? [[-6.4, .8], [6.4, .8], [0, 1.3]] : r() < .5 ? [[0, 1.6]] : [[-3.6, .8], [3.6, .8]]) b.box(-2.1, -.14, z - w, 2.1, .03, z + w, 'planks', '#b99a6c')
    b.spot(0, DITCH, 0); b.spot(0, DITCH, zd * .6); b.spot(0, DITCH, -zd * .6)
  }

  // ---- the middle
  const m = middle?.m ?? 2
  middle?.build(b, { spans: [], wide: 1 })

  // ---- the row. At most two of all the containers can be walked through.
  const zr = r() < .5 ? -9 : -10, through = middle === bus ? 0 : r() < .3 ? 1 : 2, core = !change && r() < .55
  const box = (x, z, along, open) => { b.container(x, 0, z, along, pick(q, b.paints), open); along === 'x' ? b.take(x - 3.05, z - 1.22, x + 3.05, z + 1.22, 0, TOP) : b.take(x - 1.22, z - 3.05, x + 1.22, z + 3.05, 0, TOP) }
  const plank = (x1, x2, z) => b.box(x1 - .25, TOP, z - .5, x2 + .25, TOP + .09, z + .5, 'planks', '#b99a6c')
  const roll = () => ({ turnedOne: r() < .5, g1: between(r, 2.2, 3), g2: between(r, 2.2, 3), step: r() < .5, up: r() < .6 }), rows = { 1: roll(), [-1]: roll() }
  let first = 0
  if (core) { b.turned(1, k, () => { box(0, zr, 'x', through === 1); b.spot(0, TOP, zr) }); first = 3.05 }
  half(s => {
    const { turnedOne, g1, g2, step, up } = rows[s], x1 = first + (core ? g1 : change ? 2.6 : g1 / 2), x2 = x1 + 6.1, open = through === 2
    box((x1 + x2) / 2, zr, 'x', open)
    if (core || !change) plank(core ? first : 0, x1, zr)
    // The next one stands along or across.
    const one = few === s, x3 = one ? x1 : x2 + g2, w = turnedOne ? 2.44 : 6.1, x4 = one ? x2 : x3 + w, z = turnedOne ? zr + (up ? 1 : -.4) : zr
    if (!one) { box((x3 + x4) / 2, z, turnedOne ? 'z' : 'x', false); plank(x2, x3, zr) }
    // Up to them: steps at the end, a box in between.
    b.stairs(x4 + 3.6, zr, 'w', 0, TOP, 1.5); b.take(x4, zr - 1, x4 + 4.8, zr + 1, 0, 3, 'way')
    const cx = step ? x1 + .7 : x2 - .7, cz = zr + 1.9
    b.crate(cx, 0, cz, 1.25); b.take(cx - .65, cz - .65, cx + .65, cz + .65, 0, 1.3)
    // Low things to duck behind up there, never in the way.
    b.box(x1 + 2.4, TOP, zr - 1.1, x1 + 3.6, TOP + .8, zr - .25, 'crate', '#a88255')
    b.spot((x1 + x2) / 2, TOP, zr); b.spot((x3 + x4) / 2, TOP, zr); b.nest(x2 - .8, TOP, zr); b.spot((x1 + x2) / 2, 0, zr + 3); b.spot((x2 + x3) / 2, 0, zr)
  })

  ends(b, half, { LONG, SIDE, starts })

  // ---- what lies around. One line through the middle stays open on each side.
  const pile = r() * 1e9 | 0
  half(s => {
    const r2 = dice(pile + s)
    // Pressed cars, higher than anybody, one behind the gap of the others: there
    // is a way around each, but no line from home to home.
    let v = r2() < .5 ? 1 : -1, x = Math.max(between(r2, 5, 9), m + 2.4)
    for (let i = 0, n = 2 + r2() * 3 | 0; i < n && x < LONG - 11.5; i++, v = -v) {
      const z = i ? v * between(r2, 2.8, 5.4) : between(r2, -2, 2), lies = r2() < .22, [w, d] = lies ? [3.4, 1] : [1, 3.4]
      if (b.free(x - w, z - d, x + w, z + d, 0, 3, .9)) { b.r = r2; b.moved(x, z, () => lies ? PIECES.pressed.draw(b) : b.across(() => PIECES.pressed.draw(b))); b.r = r; b.take(x - w, z - d, x + w, z + d, 0, 3) }
      x += between(r2, 3, 5.6)
    }
    b.take(m, -4.7, 21, -3.2, 0, 2, 'way'); b.take(m, 3.6, 21, 5, 0, 2, 'way')
    cover(b, m + .4, -7, LONG - 9.6, zd - wd - .6, { l: OPEN, per: 23, gap: 1.6, most: 8, edge: false })
    cover(b, 1, zd + wd + .5, LONG - 9, SIDE - .1, { l: LOW, per: 24, gap: 1.5, most: 3 })
    cover(b, 1, -SIDE + .1, LONG - 9, zr - 1.4, { l: LOW, per: 24, gap: 1.5, most: 3 })
    cover(b, LONG - 9.5, -SIDE + .2, LONG - 5, SIDE - .2, { l: HOME, per: 45, gap: 1.6, most: 3, sure: true })
    for (const [x, z] of [[8, -4], [8, 4.2], [14, 0], [18, 0], [13.5, -6], [13.5, 6], [5, SIDE - 2], [12, -SIDE + 2]]) b.spot(x, 0, z)
  })

  return { plan: { turn: change, middle }, starts, indoors: .06, levels: [DITCH, 0, TOP], long: LONG, wide: SIDE + .5, middle: { name: middle?.name ?? 'Middle', x: 6, z: 7 } }
}

function round(b, LONG, SIDE, P) {
  // The wall around it. Nobody gets over.
  for (const s of [-1, 1]) { b.look(s * (LONG + .8), -.6, -520, s * 520, -.02, 520, 'dirt', '#d8d4cc', { far: true }); b.look(-LONG - .8, -.6, s * (SIDE + .8), LONG + .8, -.02, s * 520, 'dirt', '#d8d4cc', { far: true }) }
  const E = LONG + .4, S = SIDE + .4, h = 4.6
  for (const [x1, z1, x2, z2] of [[-E, -S - .4, E, -S], [-E, S, E, S + .4], [-E, -S, -LONG, S], [LONG, -S, E, S]]) {
    b.box(x1, -.5, z1, x2, h, z2, ...(P.wall || ['brick', '#b59482'])); b.look(x1 - .08, h, z1 - .08, x2 + .08, h + .18, z2 + .08, 'concrete', '#b7b3a6'); b.box(x1, h, z1, x2, 40, z2, null, '', { thin: true, air: true })
  }
  for (let x = -E; x <= E; x += E / 5) for (const s of [-1, 1]) b.look(x - .3, 0, s * (S - .08) - .12, x + .3, h + .3, s * (S - .08) + .12, ...(P.wall ? ['steel', '#6d777c'] : ['brick', '#a08070']))
  // The neighbours.
  const n = b.q
  for (const s of [-1, 1]) for (let x = -52; x < 50; x += 11 + n() * 8) { const w = 9 + n() * 8, t = 7 + n() * 13, z = s * (S + 9 + n() * 12); block(b, x, z, w, t, 9 + n() * 5, n) }
  for (const s of [-1, 1]) for (let z = -20; z < 22; z += 13 + n() * 6) block(b, s * (E + 12 + n() * 9) - 6, z, 11 + n() * 5, 7 + n() * 10, 10 + n() * 4, n)
  b.tube(E + 16, 0, -30, E + 16, 34, -30, 1.7, 'brick', '#9a5b48', { sides: 16, r2: 1.15 }); b.tube(-E - 22, 0, 26, -E - 22, 26, 26, 1.4, 'brick', '#8d5746', { sides: 16, r2: 1 })
  for (const s of [-1, 1]) {
    b.sign({ x: s * (LONG - .04), y: 3, z: 0, face: s < 0 ? 'e' : 'w', w: 3.4, h: .75, text: s < 0 ? 'BLUE' : 'RED', bg: s < 0 ? '#1f5c95' : '#98352a' })
    b.sign({ x: 0, y: 3, z: s * (SIDE - .08), face: s < 0 ? 's' : 'n', w: 4.2, h: .75, text: s < 0 ? P.sign : P.other || 'NO DUMPING', bg: '#4a3a12' })
  }
}
function block(b, x, z, w, t, d, n) {
  const c = ['#8d8478', '#9a7a66', '#7d8286', '#a39684'][n() * 4 | 0]
  b.look(x, 0, z - d / 2, x + w, t, z + d / 2, n() < .5 ? 'brick' : 'panel', c); b.look(x - .2, t, z - d / 2 - .2, x + w + .2, t + .5, z + d / 2 + .2, 'concrete', '#a9a59a')
  for (let y = 6; y < t - 1.6; y += 3) for (let u = 1; u < w - 1.4; u += 2.4) for (const s of [-1, 1]) if (Math.abs(z + s * d / 2) < Math.abs(z)) b.look(x + u, y, z + s * (d / 2 + .02) - .03, x + u + 1.2, y + 1.5, z + s * (d / 2 + .02) + .03, n() < .2 ? 'glow' : 'dark', '#2a343b')
  if (n() < .5) b.look(x + 2, t, z - 1.5, x + 4.5, t + 2, z + 1, 'panel', GRAY)
}
