// Under the city: one hall after the other, to the left or to the right, and a
// lift that goes up or down into something older. What lies behind falls in.
import { Build, DARK, RUST, YELLOW } from './build.js'
import { Keep, between, pick, shuffle, snake, from, terrace, other } from './keep.js'
import { cover } from './props.js'

const SX = 24, SZ = 20, GRID = 4, HALLS = 8, WAY = 1.5
// When each hall opens. The lift is before the fifth.
const OPEN = [0, 3, 5, 8, 11, 13, 16, 18], LIFT = 4
const LOOKS = {
  metro: { m: 'brick', c: '#c3c6bd', floor: ['concrete', '#a3a39c'], roof: ['concrete', '#8a8a85'], hole: ['concrete', '#77756f'], l: [['seats', 4], ['barrier', 2], ['crates', 2], ['fuse', 1], ['block', 2], ['barrels', 1]], dress: metro },
  mine: { m: 'rock', c: '#9b8c7c', floor: ['dirt', '#94826a'], roof: ['rock', '#7f7468'], hole: ['dirt', '#6a5a48'], l: [['boulder', 4], ['skip', 2], ['crates', 2], ['barrels', 1], ['sleepers', 2]], dress: mine },
  bunker: { m: 'concrete', c: '#8f978d', floor: ['concrete', '#7f847e'], roof: ['concrete', '#7a807b'], hole: ['concrete', '#5f645f'], l: [['console', 2], ['machine', 2], ['bunk', 2], ['crates', 2], ['lockers', 2], ['boiler', 1]], dress: bunker },
  sewer: { m: 'brick', c: '#8a9079', floor: ['concrete', '#80836f'], roof: ['brick', '#6f7566'], hole: ['brick', '#5d6354'], l: [['pipes', 3], ['pump', 2], ['barrels', 2], ['block', 1], ['boiler', 1]], dress: sewer }
}
export const TUNNELS = {
  mine: { name: 'Metro and old mine', from: 'metro', to: 'mine', boss: ['The Foreman', 'The Digger'] },
  bunker: { name: 'Metro and bunker', from: 'metro', to: 'bunker', boss: ['The Colonel', 'The Engineer'] },
  sewer: { name: 'Sewers and bunker', from: 'sewer', to: 'bunker', boss: ['The Drowned One', 'The Plumber'] },
  deep: { name: 'Mine and sewers', from: 'mine', to: 'sewer', boss: ['The Foreman', 'The Mole'] }
}

export function tunnel(r, q, kind) {
  const b = new Build(r, q), k = new Keep(b), P = TUNNELS[kind], up = r() < .5 ? 8 : -8
  let way
  while (!(way = snake(r, GRID, GRID, HALLS))) { /* another try */ }
  const at = ([i, j]) => [(i - (GRID - 1) / 2) * SX, (j - (GRID - 1) / 2) * SZ], doors = way.map(([, , f]) => f === 'e' || f === 'w' ? Math.round(between(r, -3, 3)) : Math.round(between(r, -4, 4)))
  // The lift stands at a side that both halls have free.
  const inA = other[way[LIFT - 2][2]], outB = way[LIFT][2], L = pick(r, ['n', 's', 'e', 'w'].filter(f => f !== inA && f !== outB)), cabins = []
  way.forEach((c, n) => {
    const [x, z] = at(c), y = n < LIFT ? 0 : up, look = LOOKS[n < LIFT ? P.from : P.to], on = n < HALLS - 1 && n !== LIFT - 1 ? c[2] : '', came = n && n !== LIFT ? other[way[n - 1][2]] : ''
    const w = Math.round(between(r, 7, 8.6) * 2) / 2, d = Math.round(between(r, 5.6, 6.9) * 2) / 2, h = between(r, 3.5, 4.4), o = { from: OPEN[n], until: n < HALLS - 1 ? OPEN[n + 1] + 1 : 99 }, sides = { n: [], s: [], w: [], e: [] }
    k.region(x - SX / 2 - .1, z - SZ / 2 - .1, x + SX / 2 + .1, z + SZ / 2 + .1, y - .7, y + h + .5, o, [x, y, z])
    for (const [f, u] of [[came, doors[n - 1]], [on, doors[n]]]) if (f) { sides[f].push([u - WAY, u + WAY, 0, 2.6]); passage(k, f, x, z, y, u, w, d, look) }
    if (n === LIFT - 1 || n === LIFT) cabins.push(cabin(k, L, x, z, y, w, d, n === LIFT ? null : OPEN[LIFT]))
    // Holes that they dug, on all sides.
    const all = shuffle(r, ['n', 's', 'w', 'e', 'n', 's', 'w', 'e']), want = 4 + (r() * 2 | 0)
    let got = 0
    for (let i = 0; i < 40 && got < want; i++) {
      const f = all[i % 8], long = f === 'n' || f === 's' ? w : d, u = Math.round(between(r, -long + 1.4, long - 1.4)), [a, e, g, v] = from(f, x, z, w, d)(u - .9, 0, u + .9, 1.6)
      if (sides[f].some(s => u - .9 < s[1] + .7 && u + .9 > s[0] - .7) || !b.free(a, e, g, v, y, y + 2, 0)) continue
      sides[f].push([u - .9, u + .9, 0, 2.2]); got++
      const [px, , , pz] = from(f, x, z, w, d)(u, 0, u, 0); k.burrow(px, pz, f, y, { ...o, near: 4.5 }, { m: look.hole[0], c: look.hole[1], h: 2.2, deep: 2.3 })
    }
    const shift = (l, v) => l.map(([p, s, i, j]) => [p + v, s + v, i, j])
    k.shell(x - w, z - d, x + w, z + d, y, h, { m: look.m, c: look.c, floor: look.floor[0], fc: look.floor[1], roof: look.roof[0], rc: look.roof[1], doors: { n: shift(sides.n, x), s: shift(sides.s, x), w: shift(sides.w, z), e: shift(sides.e, z) } })
    look.dress(b, k, x, z, y, w, d, h, r, n)
    if (r() < .4 && b.free(x - 2.4, z - 3.6, x + 2.4, z + 3.6, y, y + 3)) terrace(b, x - 1.8, z - 1.3, x + 1.8, z + 1.3, y, 1.35, pick(r, ['n', 's']), ...look.floor)
    cover(b, x - w + .3, z - d + .3, x + w - .3, z + d - .3, { y, l: look.l, per: 24, gap: 1.7, most: 6 })
    for (const s of [-1, 1]) b.lamp(x + s * w * .5, y + h - .02, z, 1.9)
  })
  k.lift(...cabins, 1.5, { from: OPEN[LIFT], gate: b.gates.find(g => g.lift)?.id })
  const long = GRID * SX / 2 + 1, wide = GRID * SZ / 2 + 1
  return { b, ...k.parts, plan: { up }, sea: -40, drowned: -30, long, wide, levels: up > 0 ? [0, up] : [up, 0], least: 70, much: .82, inside: true, middle: { name: 'Tunnels', x: 6, z: 6 }, warn: 'It falls in: go on!', foes: ['hulk', 'welder', pick(r, ['bloater', 'spitter']), 'boss'], boss: pick(r, P.boss) }

  // From a hall to the edge of its square, where the next one begins.
  function passage(k, f, x, z, y, u, w, d, look) {
    const n = f === 'n' || f === 's', half = n ? SZ / 2 : SX / 2, in_ = half - (n ? d : w), on = from(f, x, z, SX / 2, SZ / 2), put = (u1, y1, v1, u2, y2, v2, m, c) => { const [a, e, g, i] = on(u1, v1, u2, v2); b.box(a, y1, e, g, y2, i, m, c) }
    put(u - WAY - .3, y - .4, 0, u + WAY + .3, y, in_, ...look.floor); put(u - WAY - .3, y + 2.6, 0, u + WAY + .3, y + 2.95, in_ - .2, ...look.roof)
    for (const s of [-1, 1]) put(...(s < 0 ? [u - WAY - .3, y, 0, u - WAY, y + 2.6, in_ - .2] : [u + WAY, y, 0, u + WAY + .3, y + 2.6, in_ - .2]), look.m, look.c)
    const [a, e, g, i] = on(u - WAY, 0, u + WAY, in_ + 2); b.take(a, e, g, i, y, y + 2.6, 'way')
    // One gate for both sides, built by the first of them.
    const i2 = way.findIndex(c => { const [p, s] = at(c); return p === x && s === z })
    if (f !== way[i2][2] || i2 === HALLS - 1) return
    b.gate({ open: OPEN[i2 + 1], shut: OPEN[i2 + 1] + 2 }, g2 => {
      const [p, s, t, v] = on(u - WAY, -.25, u + WAY, .25)
      g2.box(p, y, s, t, y + 2.6, v, null)
      for (let j = 0; j < 7; j++) { const c = u - WAY + .5 + (j % 3) * 1, h = y + (j / 3 | 0) * .85, [A, B, C, D] = on(c - .65, -.7, c + .65, .7); g2.look(A, h, B, C, h + 1.15, D, 'rock', look.c, { rock: 1 + (q() * 1e6 | 0) }) }
    })
    const [lx, , , lz] = on(u, .8, u, .8); b.lamp(lx, y + 2.58, lz, .8)
  }
}

// A lift by the wall of side f. Both of them look the same, so nobody sees that
// one goes from the one into the other.
function cabin(k, f, x, z, y, w, d, open) {
  const { b } = k, on = from(f, x, z, w, d), put = (how, u1, y1, v1, u2, y2, v2, ...r) => { const [a, e, g, i] = on(u1, v1, u2, v2); b[how](a, y + y1, e, g, y + y2, i, ...r) }, R = 1.6, V = 3.3
  put('box', -R - .15, 0, .2, -R, 2.6, V, 'panel', '#a9b2b4'); put('box', R, 0, .2, R + .15, 2.6, V, 'panel', '#a9b2b4'); put('box', -R, 0, .16, R, 2.6, .3, 'panel', '#a9b2b4'); put('box', -R - .15, 2.6, .16, R + .15, 2.8, V, 'steel', DARK)
  put('look', -R, 0, .3, R, .03, V, 'plate', '#c9cdca'); put('look', -R - .15, 2.45, V, R + .15, 2.8, V + .06, 'hazard')
  for (const s of [-1, 1]) put('box', ...(s < 0 ? [-R, 0, V - .15, -1, 2.45, V] : [1, 0, V - .15, R, 2.45, V]), 'panel', '#a9b2b4')
  const [a, e, g, i] = on(-R - .2, 0, R + .2, V + 2); b.take(a, e, g, i, y, y + 3, 'way')
  const [lx, , , lz] = on(0, V / 2, 0, V / 2); b.lamp(lx, y + 2.58, lz, .9)
  if (open) b.gate({ open, lift: true, late: 0 }, () => { put('box', -1, 0, V - .14, 1, 2.45, V - .04, 'steel', '#98a2a6'); put('look', -.03, 0, V - .16, .03, 2.45, V - .01, 'dark', '#15191b') })
  return [lx, y, lz]
}

function metro(b, k, x, z, y, w, d, h, r, n) {
  const c = pick(b.q, ['#3f6f94', '#a4553a', '#3c7d78'])
  for (const s of [-1, 1]) b.look(x - w + .2, y + 1.5, z + s * (d - .23) - .02, x + w - .2, y + 1.75, z + s * (d - .23) + .02, 'paint', c)
  b.sign({ x, y: y + 2.7, z: z - d + .22, face: 's', w: 3.4, h: .6, text: ['CENTRAL', 'HARBOUR', 'NORTH GATE', 'OLD MARKET'][n % 4], bg: '#1d2f45' })
  // A carriage to walk through, with doors on both sides.
  if (r() < .6) {
    const s = r() < .5 ? -1 : 1, cz = z + s * (d - 1.75), a = x - 4.4, e = x + 4.4
    if (b.free(a, cz - 1.5, e, cz + 1.5, y, y + 3)) {
      b.box(a, y + 2.5, cz - 1.35, e, y + 2.7, cz + 1.35, 'paint', '#cfd3cf'); b.look(a, y, cz - 1.35, e, y + .06, cz + 1.35, 'plate', '#8d9698')
      for (const t of [-1, 1]) for (const [p, q] of [[a, x - 2.9], [x - 1.1, x + 1.1], [x + 2.9, e]]) { b.box(p, y, cz + t * 1.35 - .06, q, y + 1, cz + t * 1.35 + .06, 'paint', c); b.box(p, y + 1, cz + t * 1.35 - .05, q, y + 2.1, cz + t * 1.35 + .05, null, '', { thin: true }); b.look(p, y + 2.1, cz + t * 1.35 - .06, q, y + 2.5, cz + t * 1.35 + .06, 'paint', c) }
      for (const u of [x - 2, x + 2]) b.take(u - .9, cz - 2.6, u + .9, cz + 2.6, y, y + 2.5, 'way')
      b.take(a, cz - 1.5, e, cz + 1.5, y, y + 3)
      return
    }
  }
  for (const u of [-w * .5, w * .5]) for (const v of [-d * .4, d * .4]) if (b.free(x + u - .4, z + v - .4, x + u + .4, z + v + .4, y, y + 3, .4)) { b.box(x + u - .3, y, z + v - .3, x + u + .3, y + h, z + v + .3, 'brick', '#c3c6bd'); b.take(x + u - .3, z + v - .3, x + u + .3, z + v + .3, y, y + 3) }
}
function mine(b, k, x, z, y, w, d, h) {
  for (let u = -w + 1; u <= w - .8; u += 3.4) { for (const s of [-1, 1]) b.look(x + u - .13, y, z + s * (d - .32) - .13, x + u + .13, y + h - .2, z + s * (d - .32) + .13, 'planks', '#7a5f42'); b.look(x + u - .16, y + h - .38, z - d + .2, x + u + .16, y + h - .06, z + d - .2, 'planks', '#6d543a') }
  const v = b.q() < .5 ? -1.6 : 1.6
  for (const s of [-.4, .4]) b.beam(x - w + .3, y + .06, z + v + s, x + w - .3, y + .06, z + v + s, .06, RUST, .1)
  for (let u = -w + .6; u < w - .4; u += .9) b.look(x + u, y, z + v - .65, x + u + .2, y + .03, z + v + .65, 'planks', '#6d543a')
  for (let i = 0; i < 6; i++) { const u = between(b.q, -w, w), s = b.q() < .5 ? -1 : 1; b.look(x + u - .7, y - .2, z + s * d - .5, x + u + .7, y + .6, z + s * d + .5, 'rock', '#9b8c7c', { rock: 1 + (b.q() * 1e6 | 0) }) }
}
function bunker(b, k, x, z, y, w, d, h, r) {
  for (const s of [-1, 1]) { b.tube(x - w + .2, y + h - .35, z + s * (d - .5), x + w - .2, y + h - .35, z + s * (d - .5), .14, 'paint', s > 0 ? '#8a5a48' : '#6f7f74'); b.look(x - w + .2, y, z + s * (d - .22) - .02, x + w - .2, y + .9, z + s * (d - .22) + .02, 'paint', '#5f7262') }
  // A wall across it, with a way through at both ends.
  if (r() < .5) { const u = Math.round(between(r, -1.5, 1.5)); if (b.free(x + u - 1, z - 1.9, x + u + 1, z + 1.9, y, y + 3)) { b.box(x + u - .15, y, z - 1.7, x + u + .15, y + h, z + 1.7, 'concrete', '#8f978d'); b.take(x + u - .15, z - 1.7, x + u + .15, z + 1.7, y, y + 3) } }
}
function sewer(b, k, x, z, y, w, d, h) {
  // Water in a gutter, only to be seen, and pipes under the roof.
  const v = b.q() < .5 ? -1.2 : 1.2
  b.look(x - w + .2, y - .01, z + v - .8, x + w - .2, y + .02, z + v + .8, 'dark', '#2c3a30'); for (const s of [-.95, .8]) b.look(x - w + .2, y, z + v + s, x + w - .2, y + .06, z + v + s + .15, 'concrete', '#9a9c8a')
  for (const s of [-1, 1]) b.tube(x - w + .2, y + h - .5, z + s * (d - .6), x + w - .2, y + h - .5, z + s * (d - .6), .28, 'rust', '#9c8a78')
  b.look(x - .6, y + 1.2, z - d + .2, x + .6, y + 1.25, z - d + .26, 'paint', YELLOW)
}
