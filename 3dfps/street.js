// One long road through a dead city, out to where the army flies people out. What
// is ahead is shut by a barricade that gives way when a round is over, and what is
// behind fills up with them. They lie in the road, climb out of wrecks and
// manholes, jump off the roofs, run in from the alleys, and follow.
import { Build, DARK, YELLOW } from './build.js'
import { Keep, between, pick, shuffle, snake, from, other, step } from './keep.js'
import { cover, PROPS, footed } from './props.js'

// S: one stretch of the road, R: half as wide as the road is, D: how deep the houses.
const S = 20, GRID = 5, PARTS = 21, h = S / 2, D = 3.5, R = h - D
export const STREETS = {
  town: { name: 'Old town', walls: [['brick', '#a8755f'], ['brick', '#b59a80'], ['brick', '#8d6a62'], ['concrete', '#b3a68f']], road: ['gravel', '#77767a'], parts: ['jam', 'square', 'market', 'tram', 'works', 'crash', 'trees', 'fallen', 'fair', 'narrow', 'island', 'hall', 'yard'], l: [['car', 5], ['barrier', 2], ['crates', 1], ['bags', 1], ['skip', 1]], boss: ['Old Colossus', 'The Bell Breaker'], old: true },
  docks: { name: 'Harbour road', walls: [['corr', '#7d95a2'], ['corr', '#a06a52'], ['brick', '#9a7a66'], ['panel', '#8f9b94']], road: ['concrete', '#84857f'], parts: ['stacks', 'jam', 'overpass', 'works', 'crash', 'post', 'stacks', 'fallen', 'fuel', 'camp', 'narrow', 'hall', 'hall', 'maze'], l: [['container', 2], ['crates', 3], ['fork', 2], ['car', 3], ['barrels', 2], ['bags', 1]], boss: ['The Quay Tyrant', 'Old Colossus'] },
  centre: { name: 'City centre', walls: [['concrete', '#a9a9a4'], ['panel', '#77868f'], ['concrete', '#8f938f'], ['panel', '#9a8f80']], road: ['concrete', '#6c6f74'], parts: ['jam', 'overpass', 'tram', 'post', 'crash', 'square', 'works', 'camp', 'fuel', 'fallen', 'island', 'hall', 'narrow', 'hall'], l: [['car', 6], ['barrier', 3], ['block', 3], ['bags', 2], ['skip', 1]], boss: ['The Block Eater', 'Old Colossus'] }
}

export function street(r, q, kind) {
  const b = new Build(r, q), k = new Keep(b), P = STREETS[kind], at = i => (i - (GRID - 1) / 2) * S
  // Some roads go far before they turn, others wind.
  const bend = pick(r, [.3, .6, .8, .92])
  let way
  while (!(way = snake(r, GRID, GRID, PARTS, null, bend))) { /* another try */ }
  const used = new Map(way.map(([i, j], n) => [i + j * GRID, n])), fires = []
  let bag = []
  way.forEach(([i, j, on], n) => {
    const x = at(i), z = at(j), came = n ? other[way[n - 1][2]] : '', end = n === PARTS - 1, o = { from: n < 2 ? 0 : n, until: n + 1 }, c = { x, z, n, came, on: end ? '' : on, o, fires, sides: ['n', 's', 'w', 'e'].filter(f => f !== came && (end || f !== on)) }
    k.region(x - h, z - h, x + h, z + h, -2, 14, o, [x, 0, z])
    if (!bag.length) bag = shuffle(r, P.parts)
    let what = !n ? 'start' : end ? 'goal' : bag.pop()
    // Long things lie along a road that goes straight on.
    c.straight = came && !end && other[came] === on
    if (!c.straight && /tram|overpass|hall|island|narrow/.test(what)) what = pick(r, ['jam', 'crash', 'post'])
    c.roofed = what === 'hall'; (k.list ??= []).push([what, x, z])
    road(b, c, P, what)
    // Where one came from, and where one goes, stays free.
    for (const f of [came, c.on]) if (f) { const [p, s, t, w] = from(f, x, z, h, h)(-R + .4, -1, R - .4, 2.6); b.take(p, s, t, w, 0, 3, 'way') }
    for (const f of ['n', 's', 'w', 'e']) houses(k, c, f, P)
    // Along the road, whichever way it goes.
    const turn = (came || on) === 'n' || (came || on) === 's', put = g => b.moved(x, z, () => turn ? b.across(g) : g())
    put(() => PARTS_[what](b, k, c, P, r))
    put(() => { cover(b, -R + .2, -R + .2, R - .2, R - .2, { l: P.l, per: 42, gap: 1.8, most: 3 }); marks(b, k, c, r) })
    if (n > 0 && !end) barricade(k, c, on, P, r)
    // Those who follow.
    if (n > 2) { const [u, v] = way[n - 3]; for (const s of [-3, 0, 3]) k.hole(at(u) + (step[way[n - 3][2]][1] ? s : 0), 0, at(v) + (step[way[n - 3][2]][0] ? s : 0), { from: n, until: n, near: 24 }) }
  })
  // Houses where nobody goes, and behind all of it.
  for (let j = -1; j <= GRID; j++) for (let i = -1; i <= GRID; i++) {
    const rim = i < 0 || j < 0 || i === GRID || j === GRID
    if (!rim && used.has(i + j * GRID)) continue
    for (const [s, t] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const [m, c] = pick(q, P.walls), x = at(i) + s * 5, z = at(j) + t * 5, u = between(q, 9, rim ? 22 : 15); b.look(x - 5, -.4, z - 5, x + 5, u, z + 5, m, c); b.look(x - 5.1, u, z - 5.1, x + 5.1, u + .3, z + 5.1, 'concrete', '#8f8b82'); for (let y = 3; y < u - 2; y += 3) for (const v of [-2.6, 0, 2.6]) { const g = q() < .07; for (const w of [-1, 1]) { b.look(x + v - .6, y, z + w * 5 - .03, x + v + .6, y + 1.4, z + w * 5 + .03, g ? 'glow' : 'dark', g ? '#9a6a34' : '#232c32'); b.look(x + w * 5 - .03, y, z + v - .6, x + w * 5 + .03, y + 1.4, z + v + .6, g ? 'glow' : 'dark', g ? '#9a6a34' : '#232c32') } } }
  }
  const L = GRID * S / 2 + 1
  return {
    b, ...k.parts, list: k.list, murk: [2, 15, 12], plan: { way: way.length }, sea: -30, drowned: -20, long: L, wide: L, levels: [0, 3.4], least: 150, fires, middle: { name: 'City', x: 6, z: 6 }, warn: 'They are right behind you: go on!', ends: 'Flown out', mark: n => n < 20 ? `${(21 - n) * 20} m to go` : 'The landing ground',
    // Many of them, and fast, in one wave after the other.
    much: 1.2, lies: 1.1, pace: { gap: .5, most: 1.35, swift: 1.16, burst: 9, lull: 4.5 },
    foes: [...shuffle(r, shuffle(r, ['hound', 'gasser', 'hulk', 'spitter']).slice(0, 3)), 'boss'], cast: { army: .3, pests: ['rats', 'hound'], boss: 'boss', mix: { rats: .12, hound: .12 } }, boss: pick(r, P.boss)
  }
}

// The ground: the road with its lines, and pavements along the houses.
function road(b, { x, z, came, on, straight }, P, what) {
  const holes = what === 'works' ? [works(x, z, came)] : []
  b.slab(x - h, z - h, x + h, z + h, 0, .4, ...P.road, holes)
  for (const [a, c, d, e] of holes) { b.box(a, -1.7, c, d, -1.25, e, 'dirt', '#6f5f4c'); for (const [p, s, t, w] of [[a - .2, c - .2, d + .2, c], [a - .2, e, d + .2, e + .2], [a - .2, c, a, e], [d, c, d + .2, e]]) b.box(p, -1.7, s, t, -.4, w, 'dirt', '#6a5a48') }
  const t = 1.9
  for (const f of ['n', 's', 'w', 'e']) {
    const put = (u1, v1, u2, v2, y, m, c) => { const [a, d, e, g] = from(f, x, z, h, h)(u1, v1, u2, v2); b.look(a, -.02, d, e, y, g, m, c) }
    if (f !== came && f !== on) { put(-R, D, R, D + t, .05, 'concrete', '#a3a199'); put(-R, D + t, R, D + t + .12, .06, 'concrete', '#c4c1b6') }
    else if (straight) for (let v = .8; v < h; v += 3) put(-.07, v, .07, v + 1.5, .012, 'paint', '#cfccbd')
  }
}
// Across the road, where it is dug up.
const works = (x, z, came) => came === 'w' || came === 'e' ? [x - 1.2, z - R + 1.6, x + 1.2, z + R - 1.6] : [x - R + 1.6, z - 1.2, x + R - 1.6, z + 1.2]

// Everything on one side of a stretch: houses, an alley between two of them, or only
// the corners where the road goes on.
function houses(k, c, f, P) {
  const { b } = k, { r, q } = b, { x, z, o, n } = c, on = from(f, x, z, h, h), open = f === c.came || f === c.on
  const box = (u1, y1, v1, u2, y2, v2, m, i) => { const [a, d, e, g] = on(u1, v1, u2, v2); b.box(a, y1, d, e, y2, g, m, i) }, see = (u1, y1, v1, u2, y2, v2, m, i) => { const [a, d, e, g] = on(u1, v1, u2, v2); b.look(a, y1, d, e, y2, g, m, i) }
  const cut = f === 'n' || f === 's' ? h : R, tall = () => r() < .36 ? between(r, 3.9, 4.6) : between(r, 6.4, 13)
  if (open) { if (f === 'n' || f === 's') for (const s of [-1, 1]) { const H = between(r, 6.4, 12), [m, i] = pick(r, P.walls), u = s > 0 ? [R, h] : [-h, -R]; box(u[0], 0, 0, u[1], H, D, m, i); see(u[0], H, 0, u[1], H + .25, D + .1, 'concrete', '#a9a59a') } else for (const s of [-1, 1]) { const u = s > 0 ? [R, h] : [-h, -R], H = between(r, 6.4, 12), [m, i] = pick(r, P.walls); box(u[0], 0, 0, u[1], H, D, m, i); see(u[0], H, 0, u[1], H + .25, D + .1, 'concrete', '#a9a59a') } return }
  // An alley: in, and around a corner, so that nobody sees what stands there.
  const alley = n && r() < .42 ? Math.round(between(r, -2.5, 2.5)) : null, s = r() < .5 ? 1 : -1, parts = alley === null ? (r() < .7 ? [[-cut, Math.round(between(r, -2, 2))], [0, cut]] : [[-cut, cut]]) : [[-cut, alley - 1.2], [alley + 1.2, cut]]
  if (alley === null && parts.length > 1) parts[1][0] = parts[0][1]
  parts.forEach(([u1, u2], i) => {
    const H = tall(), w = pick(r, P.walls), side = alley !== null && (i ? 1 : -1) === s
    if (side) { const a = s > 0 ? u1 : u2 - 2.2, e = s > 0 ? u1 + 2.2 : u2; box(u1, 0, 1.9, u2, H, D, ...w); if (s > 0) box(e, 0, 0, u2, H, 1.9, ...w); else box(u1, 0, 0, a, H, 1.9, ...w); box(a, 2.6, 0, e, H, 1.9, ...w) } else box(u1, 0, 0, u2, H, D, ...w)
    front(see, u1, u2, H, w, P, q)
    // From the roof of a low one.
    if (H < 5 && n && !c.roofed) for (const g of [.3, .7].slice(r() < .5 ? 1 : 0)) { const u = u1 + (u2 - u1) * g, [a, d] = on(u, D - .5, u, D - .5), [e, j] = on(u, D + 1.6, u, D + 1.6); if (Math.abs(u) < R - .6) k.drops(a, H, d, 0, { ...o, near: 4 }, Math.round(e), Math.round(j)) }
  })
  if (alley !== null) {
    box(alley - 1.2, 0, 0, alley + 1.2, 3.2, .25, 'brick', '#6d5a50')
    see(alley - 1.1, 0, .3, alley - .2, 1, 1.1, 'paint', '#4f5f52'); see(alley - 1.15, 1, .25, alley - .15, 1.08, 1.15, 'paint', '#3b4740')
    const [a, d] = on(alley + s * 2.3, 1, alley + s * 2.3, 1); k.hole(a, 0, d, { ...o, near: 4.5 })
    const [p, e, t, g] = on(alley - 1.2, 0, alley + 1.2, D + 1.4); b.take(p, e, t, g, 0, 3, 'way')
  }
}
// What makes a wall the front of a house: a shop below, windows above, a cornice.
const SHADES = ['#8c3f34', '#3f5f4c', '#3d566f', '#a8823c', '#6f4a5c'], NAMES = [['BAKERY', '#6b3b2a'], ['HOTEL', '#2c3f5a'], ['PHARMACY', '#2e5a3e'], ['BOOKS', '#4a3a2a'], ['RADIO', '#5a2a3a'], ['BAR', '#2a2a2e'], ['DINER', '#7a2e26']]
function front(see, u1, u2, H, [m], P, q) {
  const lo = Math.max(u1, -R) + .3, hi = Math.min(u2, R) - .3, old = m === 'brick', trim = old ? '#b9b1a0' : '#8f9698', w = hi - lo
  if (w < 1.6) return
  const n = Math.max(1, Math.floor(w / 2.5)), a = w / n, c = pick(q, SHADES), shop = m !== 'corr' && q() < .7
  see(lo - .3, H - .32, D, hi + .3, H + .02, D + .1, 'concrete', trim); see(lo - .3, 2.95, D, hi + .3, 3.12, D + .1, 'concrete', trim)
  for (let i = 0; i < n; i++) {
    const u = lo + a * (i + .5), door = i === (n >> 1), k = q()
    if (shop) {
      // Broken, boarded up, or still with a light in it.
      if (door) { see(u - .55, 0, D, u + .55, 2.3, D + .03, 'dark', '#1f2528'); see(u - .65, 0, D, u - .55, 2.4, D + .09, 'steel', DARK); see(u + .55, 0, D, u + .65, 2.4, D + .09, 'steel', DARK); see(u - .65, 2.3, D, u + .65, 2.42, D + .09, 'steel', DARK); if (k < .6) for (const y of [.6, 1.3, 1.9]) see(u - .75, y + k * .3, D + .05, u + .75, y + .22 + k * .3, D + .11, 'planks', '#8d6f4c') }
      else { const lit = k < .12; see(u - a * .42, .55, D, u + a * .42, 2.5, D + .03, lit ? 'glow' : 'dark', lit ? '#a87838' : '#26323a'); see(u - a * .45, .42, D, u + a * .45, .55, D + .14, 'concrete', trim); see(u - .03, .55, D, u + .03, 2.5, D + .06, 'steel', DARK); if (k > .6) for (const y of [.8, 1.35, 1.95]) see(u - a * .46, y, D + .04, u + a * .46, y + .26, D + .1, 'planks', k > .8 ? '#8d6f4c' : '#7a5f42') }
    } else if (k < .5) { see(u - .5, .9, D, u + .5, 2.2, D + .03, 'dark', '#26323a'); see(u - .6, .78, D, u + .6, .9, D + .12, 'concrete', trim) }
    for (let y = 3.55; y < H - 1.8; y += 2.7) { const g = q(), lit = g < .07; see(u - .5, y, D, u + .5, y + 1.45, D + .03, lit ? 'glow' : 'dark', lit ? '#9a6a34' : '#2a363d'); see(u - .6, y - .12, D, u + .6, y, D + .14, 'concrete', trim); if (old && g > .55) for (const v of [-1, 1]) see(u + v * .74 - .2, y, D, u + v * .74 + .2, y + 1.45, D + .06, 'planks', c); else see(u - .03, y, D, u + .03, y + 1.45, D + .05, 'steel', DARK) }
  }
  if (shop) { if (q() < .55) { for (let v = 0; v < 3; v++) see(lo, 2.86 - v * .1, D + v * .3, hi, 2.94 - v * .1, D + .32 + v * .3, 'cloth', v === 1 ? '#c9c2ae' : c); see(lo, 2.42, D + .88, hi, 2.66, D + .92, 'cloth', c) } else see(lo + .2, 2.48, D, hi - .2, 2.92, D + .08, 'paint', c) }
  // A pipe down from the roof.
  see(lo - .26, .1, D, lo - .16, H - .3, D + .12, 'steel', '#6b7376')
}

// What is between this stretch and the next one: over it one sees how far it is.
function barricade(k, c, f, P, r) {
  const on = from(f, c.x, c.z, h, h), what = pick(r, ['bus', 'fence', 'rubble', 'cars', 'fence']), { q } = k.b, n = c.n
  k.b.gate({ open: n + 1, late: 0 }, b => {
    const put = (how, u1, y1, v1, u2, y2, v2, ...a) => { const [p, d, e, g] = on(u1, v1, u2, v2); return b[how](p, y1, d, e, y2, g, ...a) }
    put('box', -R, 0, -.5, R, 2.3, .5, null); put('box', -R, 2.3, -.3, R, 9, .3, null, '', { thin: true })
    if (what === 'bus') {
      const C = pick(q, ['#b5483a', '#3f6f94', '#5e7a52'])
      put('look', -R + .1, .4, -1.1, R - 2.2, 2.7, 1.1, 'paint', C); put('look', -R + .5, 1.45, -1.13, R - 2.6, 2.3, 1.13, 'dark', '#1b2226'); put('look', -R + .05, 2.7, -1, R - 2.2, 2.82, 1, 'paint', '#d6d3c6')
      for (const u of [-R + 2, R - 4.4]) put('look', u - .5, 0, -1.14, u + .5, .95, 1.14, 'paint', '#1f2224'); for (let u = -R + 1.8; u < R - 3; u += 1.7) put('look', u, 1.4, -1.15, u + .12, 2.34, 1.15, 'paint', C)
      for (let y = 0; y < 2; y++) put('look', R - 2, y * .95, -.6, R - .1, y * .95 + .9, .6, 'crate', '#9a7c55')
    } else if (what === 'fence') {
      for (let u = -R; u < R - .5; u += 2.15) { put('look', u + .05, 0, -.34, u + 2.1, .35, .34, 'concrete', '#c9c9c2'); put('look', u + .05, .35, -.17, u + 2.1, 1, .17, 'concrete', '#c9c9c2') }
      for (let u = -R; u <= R; u += 2.16) put('look', u - .05, 1, -.05, u + .05, 2.9, .05, 'steel', DARK); for (let y = 1.15; y < 2.9; y += .28) put('look', -R, y, -.015, R, y + .035, .015, 'steel', '#8a949a')
      put('look', -1.4, 1.5, -.08, 1.4, 2.2, .08, 'hazard'); for (const u of [-3.6, 3.6]) put('look', u - .5, 1.5, -.08, u + .5, 2.1, .08, 'paint', '#a8332a')
    } else if (what === 'cars') {
      for (const [u, y] of [[-4.4, 0], [0, 0], [4.4, 0], [-2.2, 1.35], [2.4, 1.35]]) { const C = pick(q, ['#a85a42', '#5f7f90', '#b0a680', '#76897d', '#4a4a4c']); put('look', u - 2, y + .24, -.85, u + 2, y + .78, .85, 'paint', C); put('look', u - 1.05, y + .78, -.72, u + .85, y + 1.28, .72, 'dark', '#1b2124'); put('look', u - .85, y + 1.25, -.7, u + .65, y + 1.34, .7, 'paint', C); for (const s of [-1.3, 1.3]) put('look', u + s - .33, y, -.88, u + s + .33, y + .62, .88, 'paint', '#26282a') }
    } else for (let i = 0; i < 13; i++) { const u = -R + .9 + i % 7 * (R * 2 - 1.8) / 6 + (i > 6 ? .9 : 0), y = i > 6 ? 1.1 : 0, s = between(q, 1.7, 2.5); if (u < R - .6) put('look', u - s / 2, y, -1.1, u + s / 2, y + s * .8, 1.1, i % 3 ? 'concrete' : 'brick', i % 3 ? '#a39c90' : '#9a6f5c', { rock: 1 + (q() * 1e6 | 0) }) }
  })
  // Over the top of it, from the other side.
  for (const u of [-3, 3]) { const p = (v, y) => { const [a, d] = on(u, v, u, v); return [a, y, d] }; k.comes([p(-3.4, 0), p(-1.2, 2.2), p(.4, 2.9), p(2.2, 0)], { from: n, until: n, how: 'climb', time: 2, near: 5 }) }
  if (what === 'cars') c.fires.push(...[-4, 2.4].map(u => { const [a, d] = on(u, .2, u, .2); return [a, u > 0 ? 2.5 : 1.2, d, 1.1, n] }))
}

// Manholes, lamps at the kerb, and paper on the ground. Along the road is x here.
function marks(b, k, c, r) {
  const { q } = b
  if (c.n) for (let i = 0, n = 0; i < 24 && n < 2; i++) { const x = Math.round(between(r, -5, 5)), z = Math.round(between(r, -4, 4)); if (!b.free(x - .9, z - .9, x + .9, z + .9, 0, 2)) continue; n++; b.look(x - .55, 0, z - .55, x + .55, .02, z + .55, 'steel', '#4a5054'); b.look(x - .46, .02, z - .46, x + .46, .026, z + .46, 'dark', '#0a0b0c'); b.look(x + .5, .02, z - .3, x + 1.3, .09, z + .6, 'steel', '#6b7478'); k.rises(x, 0, z, { ...c.o, near: 4 }) }
  for (const s of [1, -1]) { const x = s * 4.4, z = s * (R - 1.5); if (!b.free(x - .15, z - .15, x + .15, z + .15, 0, 3)) continue; b.tube(x, 0, z, x, 5, z, .08, 'steel', DARK, { solid: true }); b.beam(x, 5, z, x, 5.15, z - s * 1.9, .08, DARK); b.lamp(x, 5.05, z - s * 1.8, (c.n + s) % 3 ? 1.9 : .5) }
  for (let i = 0; i < 9; i++) { const x = between(q, -9, 9), z = between(q, -5, 5), a = between(q, .1, .3); b.look(x, 0, z, x + a, .012, z + a * 1.3, 'paint', pick(q, ['#c9c5b4', '#a8a497', '#8f8a7c'])) }
}
// A wreck with somebody in it.
function wreck(b, k, c, x, z, t = false, full = true) {
  const [w, d, H, draw] = PROPS.car, a = (t ? d : w) / 2, e = (t ? w : d) / 2
  if (!b.free(x - a, z - e, x + a, z + e, .1, H, 1.1)) return false
  draw(b, b.q, x, 0, z, t); b.take(x - a, z - e, x + a, z + e, 0, H)
  const s = b.r() < .5 ? 1 : -1, o = t ? [x + s * 2, z + .5] : [x + .5, z + s * 2]
  if (full && c.n) k.comes([[x, -.4, z], [(x + o[0]) / 2, .5, (z + o[1]) / 2], [o[0], 0, o[1]]], { ...c.o, how: 'climb', time: 1.3, near: 3.6 })
  return true
}
const tree = (b, x, z, i) => { b.tube(x, 0, z, x, 3, z, .2, 'planks', '#54483c', { solid: true, sides: 7 }); for (let k = 0; k < 5; k++) { const a = (i * 7 + k * 3) % 8, [u, v] = [[1, 0], [.7, .7], [0, 1], [-.7, .7], [-1, 0], [-.7, -.7], [0, -1], [.7, -.7]][a]; b.beam(x, 2.2 + k * .35, z, x + u * 1.6, 3.6 + k * .4, z + v * 1.6, .08, '#4a4036', .08, 'planks') } b.take(x - .3, z - .3, x + .3, z + .3) }

// A house that stands by itself, with windows all around.
function block(b, q, x1, z1, x2, z2, H, [m, i]) {
  b.box(x1, 0, z1, x2, H, z2, m, i); b.take(x1, z1, x2, z2, 0, H)
  for (const y of [2.95, H - .3]) b.look(x1 - .1, y, z1 - .1, x2 + .1, y + .2, z2 + .1, 'concrete', '#a9a59a')
  const c = pick(q, SHADES)
  for (const along of [1, 0]) { const a = along ? x1 : z1, e = along ? x2 : z2, n = Math.max(1, Math.floor((e - a) / 2.4)), w = (e - a) / n
    for (let j = 0; j < n; j++) for (const s of [0, 1]) for (let y = .5; y < H - 1.6; y += y < 1 ? 3.05 : 2.7) {
      const u = a + w * (j + .5), g = q(), lit = g < .07, low = y < 1, v = along ? s ? z2 : z1 : s ? x2 : x1, t = low ? w * .4 : .5, h = low ? 1.9 : 1.45
      const see = (u1, y1, u2, y2, d, ...k) => along ? b.look(u1, y1, v - d, u2, y2, v + d, ...k) : b.look(v - d, y1, u1, v + d, y2, u2, ...k)
      see(u - t, y, u + t, y + h, .03, lit ? 'glow' : 'dark', lit ? '#9a6a34' : '#2a363d'); see(u - t - .1, y - .12, u + t + .1, y, .12, 'concrete', '#b9b1a0')
      if (low && g > .5) for (const p of [.35, .95, 1.45]) see(u - t - .05, y + p, u + t + .05, y + p + .25, .07, 'planks', '#8d6f4c'); else if (low && g > .3) see(u - t, y + h, u + t, y + h + .4, .06, 'paint', c)
    } }
}
// Halls the road leads through. l: what stands in rows there, ink: floor and walls.
const HALLS = {
  garage: { text: 'PARKING', bg: '#2c4a7a', wall: ['concrete', '#8f8d86'], floor: ['concrete', '#73736f'], l: [['car', 6], ['barrier', 1]], band: true },
  store: { text: 'SUPERMARKET', bg: '#7a2e26', wall: ['panel', '#b9b5a6'], floor: ['concrete', '#a5a297'], rows: 'shelf' },
  station: { text: 'CENTRAL STATION', bg: '#2e5a3e', wall: ['brick', '#8d7566'], floor: ['concrete', '#9a9488'], rows: 'seats' },
  depot: { text: 'DEPOT 4', bg: '#4a3a2a', wall: ['corr', '#7d8a8c'], floor: ['plate', '#85867f'], l: [['crates', 4], ['pallets', 3], ['fork', 2], ['container', 1]], band: true }
}

// What there is on a stretch. Along the road is x, from -h to h.
const PARTS_ = {
  start(b, k, c) { wreck(b, k, c, -4.5, 3); wreck(b, k, c, 4, -3.4); c.fires.push([...b.at(4, -3.4), .9].toSpliced(1, 0, 1.1)) },
  jam(b, k, c, P, r) { for (const z of [-3.6, 0, 3.6]) for (const x of [-5.5, 0, 5.5]) if (r() < .62) wreck(b, k, c, x + Math.round(between(r, -1, 1)), z + between(r, -.4, .4), r() < .18) },
  square(b, k, c, P, r) {
    const w = 2; b.look(-4.6, 0, -4.6, 4.6, .014, 4.6, 'brick', '#a79a8c'); b.box(-w, 0, -w, w, .55, w, 'concrete', '#c0bcb0'); b.box(-.7, .55, -.7, .7, 1.9, .7, 'concrete', '#a9a59a'); b.take(-w, -w, w, w)
    b.tube(0, 1.9, 0, 0, 3.6, 0, .36, 'steel', '#6f7f74', { r2: .28, sides: 9 }); b.look(-.5, 3, -.25, .5, 3.5, .25, 'steel', '#6f7f74'); b.tube(0, 3.6, 0, 0, 4.1, 0, .2, 'steel', '#6f7f74', { sides: 9 }); b.beam(.4, 3.4, 0, 1, 4.5, 0, .14, '#6f7f74')
    for (const [x, z] of shuffle(r, [[-6.6, -3.6], [6.6, 3.6], [-6.6, 3.6], [6.6, -3.6]]).slice(0, 2)) wreck(b, k, c, x, z, true)
  },
  trees(b, k, c, P, r) { b.look(-h, 0, -1, h, .03, 1, 'cloth', '#4f5e3f'); let i = 0; for (const x of [-7, -3.5, 0, 3.5, 7]) if (b.free(x - .3, -.3, x + .3, .3, 0, 3)) tree(b, x, 0, i++); for (const [x, z] of [[-4, 3.8], [3, -3.8], [6, 3.8]]) if (r() < .7) wreck(b, k, c, x, z) },
  // Houses that stand out into the road, so that it winds between them.
  narrow(b, k, c, P, r) {
    const s = r() < .5 ? 1 : -1, both = r() < .35, l = both ? [[-4.4, 4.4, 1], [-4.4, 4.4, -1]] : [[-6.6, -.8, s], [1.2, 6.8, -s]]
    for (const [x1, x2, t] of l) for (const d of both ? [3.9, 3.2, 2.6] : [6.6, 5.2, 4]) { const a = t > 0 ? R - d : -R, e = t > 0 ? R : d - R; if (!b.free(x1, a, x2, e, 0, 3)) continue; block(b, b.q, x1, a, x2, e, between(r, 6.4, 11), pick(r, P.walls)); if (c.n) k.drops((x1 + x2) / 2, 5, t * (R - d - .2), 0, { ...c.o, near: 4 }, (x1 + x2) / 2, t * (R - d - 1.3)); break }
  },
  // The road goes by on both sides of it.
  island(b, k, c, P, r) {
    const a = between(r, 2.6, 5), z = between(r, -.5, .5), w = between(r, 1.2, 1.9)
    for (const e of [a, 2.4]) if (b.free(-e, z - w, e, z + w, 0, 3)) { block(b, b.q, -e, z - w, e, z + w, r() < .4 ? 3.6 : between(r, 6.4, 10), pick(r, P.walls)); break }
    for (const s of [-1, 1]) if (r() < .7) wreck(b, k, c, s * between(r, 2, 6), s * 4.4)
    for (const [x, t] of [[-6.6, 1], [6.6, -1]]) k.rises(x, 0, t * 1.2, { ...c.o, near: 4 })
  },
  // Through a building: dark, full of rows, and they are in there.
  hall(b, k, c, P, r) {
    const K = HALLS[pick(r, P === STREETS.docks ? ['depot', 'depot', 'garage'] : Object.keys(HALLS).slice(0, 3))], X = 6.9, H = 4.1, top = between(r, 7, 11), g = shuffle(r, [-4.4, 0, 4.4]).slice(0, r() < .4 ? 3 : 2).sort((p, q) => p - q).map(z => [z - 1.4, z + 1.4, 0, 2.9])
    b.look(-X, 0, -R, X, .02, R, ...K.floor)
    for (const s of [-1, 1]) {
      const l = s < 0 ? g : shuffle(r, [-4.4, 0, 4.4]).slice(0, 2).map(z => [z - 1.4, z + 1.4, 0, 2.9])
      for (const [z1, z2] of l) b.take(s * X - 1.6, z1, s * X + 1.6, z2, 0, 3, 'way')
      b.wall('z', s * X, -R, R, 0, H, ...K.wall, l); b.box(s * X - .15, H, -R, s * X + .15, top, R, ...K.wall)
      for (let z = -R + 1.4; z < R - 1; z += 2.4) for (let y = H + .8; y < top - 1.5; y += 2.4) { const lit = b.q() < .08; b.look(s * X - .2, y, z - .6, s * X + .2, y + 1.3, z + .6, lit ? 'glow' : 'dark', lit ? '#9a6a34' : '#2a363d') }
      b.sign({ x: s * (X + .2), y: 3.55, z: 0, face: s > 0 ? 'e' : 'w', w: 5.4, h: .7, text: K.text, bg: K.bg })
    }
    b.box(-X, H, -R, X, H + .3, R, 'concrete', '#7d7b74'); b.look(-X, top, -R, X, top + .25, R, 'concrete', '#8f8b82')
    for (const x of [-3.4, 3.4]) for (const z of [-2.2, 2.2]) if (b.free(x - .3, z - .3, x + .3, z + .3, 0, 3)) { b.box(x - .25, 0, z - .25, x + .25, H, z + .25, 'concrete', '#a09d94'); if (K.band) b.look(x - .27, .3, z - .27, x + .27, 1.3, z + .27, 'hazard'); b.take(x - .3, z - .3, x + .3, z + .3, 0, H) }
    if (K.rows) { const [w, d, t, draw] = PROPS[K.rows]; for (const x of [-4.6, -1.6, 1.6, 4.6]) for (const z of [-4, -1.3, 1.3, 4]) if (r() < .72 && b.free(x - d / 2, z - w / 2, x + d / 2, z + w / 2, .1, t, .35)) { draw(b, b.q, x, 0, z, true); b.take(x - d / 2, z - w / 2, x + d / 2, z + w / 2, 0, t) } }
    else cover(b, -X + .8, -R + .2, X - .8, R - .2, { l: K.l, per: 18, gap: 1.5, most: 7 })
    for (const [x, v] of [[-4.6, .5], [0, 1.2], [4.6, .3]]) b.lamp(x, H - .03, 0, v)
    for (let i = 0, n = 0; i < 30 && n < 3; i++) { const x = between(r, -5, 5), z = between(r, -5, 5); if (!b.free(x - .9, z - .9, x + .9, z + .9, 0, 2)) continue; n++; b.look(x - .6, H - .04, z - .6, x + .6, H - .01, z + .6, 'dark', '#06080a'); k.drops(x, H - .2, z, 0, { ...c.o, near: 3.6 }) }
  },
  // A park that grew over, with a low wall around it.
  yard(b, k, c, P, r) {
    b.look(-6, 0, -4.4, 6, .03, 4.4, 'cloth', '#4a5a3b'); let i = 0
    for (const [x1, z1, x2, z2] of [[-6, -4.4, -1.6, -4.1], [1.6, -4.4, 6, -4.1], [-6, 4.1, -1.6, 4.4], [1.6, 4.1, 6, 4.4]]) if (b.free(x1, z1, x2, z2, 0, 1)) { b.box(x1, 0, z1, x2, .7, z2, 'brick', '#8d7f72'); b.take(x1, z1, x2, z2, 0, 1) }
    for (let n = 0; n < 9; n++) { const x = between(r, -5.4, 5.4), z = between(r, -3.5, 3.5); if (b.free(x - .4, z - .4, x + .4, z + .4, 0, 3, .9)) { tree(b, x, z, i++); b.take(x - .3, z - .3, x + .3, z + .3, 0, 3) } }
    for (let n = 0, g = 0; n < 20 && g < 3; n++) { const x = between(r, -5, 5), z = between(r, -3, 3); if (b.free(x - .9, z - .9, x + .9, z + .9, 0, 2)) { g++; k.rises(x, 0, z, { ...c.o, near: 3.6 }) } }
  },
  // Containers as they were left, and one way through them.
  maze(b, k, c, P, r) { for (const x of [-5.2, 0, 5.2]) for (const z of shuffle(r, [-4.9, -1.6, 1.7, 4.9]).slice(0, 2)) if (b.free(x - 1.3, z - 1.3, x + 1.3, z + 1.3, .1, 3, .8)) { const i = pick(r, b.paints); b.box(x - 1.22, 0, z - 1.22, x + 1.22, 2.6, z + 1.22, 'corr', i); if (r() < .5) b.box(x - 1.22, 2.6, z - 1.22, x + 1.22, 5.2, z + 1.22, 'corr', pick(r, b.paints)); b.take(x - 1.3, z - 1.3, x + 1.3, z + 1.3, 0, 3); if (r() < .6) k.drops(x, 2.7, z, 0, { ...c.o, near: 4 }, x + (r() < .5 ? 2.1 : -2.1), z) } },
  // Stalls in rows, with cloth over them.
  market(b, k, c, P, r) { for (const z of [-3.4, 3.4]) for (const x of [-4.4, 0, 4.4]) { if (r() < .25 || !b.free(x - 1.5, z - .7, x + 1.5, z + .7)) continue; const ink = pick(r, SHADES); b.box(x - 1.3, 0, z - .5, x + 1.3, .95, z + .5, 'planks', '#9a7c55'); b.take(x - 1.4, z - .8, x + 1.4, z + .8, 0, 3); for (const s of [-1, 1]) for (const t of [-1, 1]) b.beam(x + s * 1.35, 0, z + t * .8, x + s * 1.35, 2.5 - t * .2, z + t * .8, .06, '#6d553c'); for (let i = 0; i < 6; i++) b.beam(x - 1.3 + i * .52, 2.72, z - .95, x - 1.3 + i * .52, 2.28, z + .95, .5, i % 2 ? '#c9c2ae' : ink, .03, 'cloth'); for (let i = 0; i < 4; i++) b.look(x - 1.1 + i * .6, .95, z - .3, x - .7 + i * .6, 1.15, z + .25, 'crate', ['#b08a5c', '#8a9a5c', '#b0643c'][i % 3]) } },
  // A house that came down over half of the road, and still burns.
  fallen(b, k, c, P, r) {
    const s = r() < .5 ? 1 : -1, [m, i] = pick(r, P.walls)
    for (const [x, z, h] of [[-4.6, 4.3, 2.1], [-1.6, 3.9, 2.8], [1.6, 4.4, 2.3], [4.6, 4.1, 1.7], [0, 1.7, 1.1]]) if (b.free(x - 1.5, s * z - 1.2, x + 1.5, s * z + 1.2, 0, 3)) { b.rock(x, 0, s * z, 3, h, 2.3, m === 'corr' ? 'concrete' : m, i); b.take(x - 1.5, s * z - 1.2, x + 1.5, s * z + 1.2) }
    for (const [x, u] of [[-3.2, .5], [.4, -.4], [3.4, .6]]) b.beam(x, .2, s * 1.4, x + u, 3.4, s * 5.4, .2, '#5f4a36', .2, 'planks')
    for (const [x, z] of [[-3.1, 3], [3.2, 3.2]]) { const [X, Z] = b.at(x, s * z); c.fires.push([X, 1.1, Z, 1]) } b.lamps.push({ x: b.at(0, s * 2)[0], y: 2.4, z: b.at(0, s * 2)[1], bright: 2 })
    for (const x of [-2, 3]) k.comes([[x, .6, s * 3.2], [x, 1.9, s * 2.4], [x, 0, -s * .2]], { ...c.o, how: 'climb', time: 1.6, near: 4 })
  },
  // Where the children were: a roundabout that nobody turned off.
  fair(b, k, c, P, r) {
    const A = pick(r, ['#c8372c', '#2f6fd0', '#d99a26']), w = 2.9; b.tube(0, 0, 0, 0, .35, 0, w, 'planks', '#a98a66', { sides: 12 }); b.box(-2, 0, -2, 2, .35, 2, 'planks', '#a98a66'); b.tube(0, .35, 0, 0, 3.3, 0, .55, 'paint', '#e8dcc0', { solid: true, sides: 10 }); b.tube(0, 3.3, 0, 0, 4.9, 0, w + .4, 'cloth', A, { sides: 12, r2: .15 }); b.tube(0, 3, 0, 0, 3.3, 0, w + .4, 'paint', '#e8dcc0', { sides: 12 })
    for (let i = 0; i < 8; i++) { const [u, v] = [[1, 0], [.7, .7], [0, 1], [-.7, .7], [-1, 0], [-.7, -.7], [0, -1], [.7, -.7]][i], x = u * 2.2, z = v * 2.2; b.tube(x, .35, z, x, 3.1, z, .035, 'steel', '#d9c27a', { sides: 6 }); b.look(x - .45, 1 + i % 3 * .15, z - .16, x + .45, 1.4 + i % 3 * .15, z + .16, 'paint', i % 2 ? '#e4ddcc' : '#6a4a3a'); b.look(x + .3, 1.35 + i % 3 * .15, z - .1, x + .55, 1.8 + i % 3 * .15, z + .1, 'paint', i % 2 ? '#e4ddcc' : '#6a4a3a'); b.look(u * 3.3 - .08, 3.05, v * 3.3 - .08, u * 3.3 + .08, 3.22, v * 3.3 + .08, 'glow', i % 2 ? '#ffd76a' : '#ff8a5a') }
    b.take(-w - .2, -w - .2, w + .2, w + .2, 0, 5); b.lamp(0, 2.9, 1.6, 1.4); b.lamp(0, 2.9, -1.6, 1.4)
    for (const [x, z] of shuffle(r, [[-6.4, -4], [6.4, 4], [-6.4, 4], [6.4, -4]]).slice(0, 2)) { const C = pick(r, SHADES); if (!b.free(x - 1.3, z - .9, x + 1.3, z + .9)) continue; b.box(x - 1.2, 0, z - .8, x + 1.2, 1.05, z + .8, 'planks', C); for (const s of [-1, 1]) for (const t of [-1, 1]) b.beam(x + s * 1.15, 1, z + t * .75, x + s * 1.15, 2.4, z + t * .75, .07, '#6b5a48'); b.tube(x, 2.4, z, x, 3.2, z, 1.7, 'cloth', C, { sides: 4, r2: .1 }); b.take(x - 1.3, z - .9, x + 1.3, z + .9, 0, 3) }
  },
  // Pumps under a roof, and one of them burns.
  fuel(b, k, c, P, r) {
    const C = pick(r, ['#b5483a', '#3f6f94', '#4f8a5a']); b.box(-4.6, 3.5, -2.7, 4.6, 4, 2.7, 'paint', '#e4e0d2'); b.look(-4.65, 3.6, -2.75, 4.65, 3.85, 2.75, 'paint', C); for (const x of [-3.6, 3.6]) { b.box(x - .18, 0, -.18, x + .18, 3.5, .18, 'steel', '#c9ccc6'); b.take(x - .2, -.2, x + .2, .2) }
    for (const x of [-1.8, 1.8]) { b.box(x - 1, 0, -.5, x + 1, .16, .5, 'concrete', '#b7b3a8'); for (const u of [-.5, .5]) { b.box(x + u - .28, .16, -.24, x + u + .28, 1.75, .24, 'paint', C); b.look(x + u - .2, 1.2, -.26, x + u + .2, 1.55, .26, 'screen', '#9fd8e0') } b.take(x - 1, -.5, x + 1, .5) }
    const [X, Z] = b.at(-1.3, 0); c.fires.push([X, 1.7, Z, .9]); b.lamp(0, 3.48, 1.4, 1.6); b.lamp(0, 3.48, -1.4, 1.6)
    for (const [x, z] of [[-2, 2.2], [2.4, -2.2], [6.3, 3.8]]) if (r() < .7) wreck(b, k, c, x, z + Math.sign(z) * .3)
    for (const x of [-4.2, 3]) k.drops(x, 4, 2.5, 0, { ...c.o, near: 4 }, x, 3.9)
  },
  // Tents of those who were to help.
  camp(b, k, c, P, r) {
    for (const [x, z] of [[-5.4, -3.4], [0, -3.7], [5.4, -3.4], [-3, 3.7], [3, 3.6]]) { if (r() < .2 || !b.free(x - 1.6, z - 1.4, x + 1.6, z + 1.4, 0, 2.6)) continue; const red = r() < .35, C = red ? '#d8d4c6' : '#5f6a4a'; for (let i = 0; i < 5; i++) b.box(x - 1.5, i * .44, z - 1.3 + i * .25, x + 1.5, i * .44 + .44, z + 1.3 - i * .25, null); b.tube(x, .55, z, x, 2.5, z, 2.25, 'cloth', C, { sides: 4, r2: .12 }); b.look(x - 1.52, 0, z - 1.52, x + 1.52, .56, z + 1.52, 'cloth', C); b.beam(x, 2.4, z, x, 2.9, z, .06, DARK); { const s = z > 0 ? -1 : 1; b.look(x - .45, 0, z + s * 1.5 - .05, x + .45, .56, z + s * 1.5 + .05, 'dark', '#14170f'); if (red) { b.look(x + .75, .1, z + s * 1.5 - .06, x + .9, .5, z + s * 1.5 + .06, 'paint', '#b23a34'); b.look(x + .62, .23, z + s * 1.5 - .06, x + 1.03, .37, z + s * 1.5 + .06, 'paint', '#b23a34') } } b.take(x - 1.6, z - 1.4, x + 1.6, z + 1.4); const s = z > 0 ? -1 : 1; if (c.n) k.comes([[x, -.3, z], [x, .2, z + s * 1.2], [x, 0, z + s * 2.3]], { ...c.o, how: 'climb', time: 1.3, near: 3.6 }) }
    for (const [x, z] of [[-7, 0], [7, 0]]) { b.beam(x, 0, z, x, 4, z, .1, DARK); b.lamp(x, 4, z, 2) }
  },
  // Left where it stood. One can go through it.
  tram(b, k, c, P, r) {
    const C = pick(r, ['#b5483a', '#4a7a5a', '#c9a13a']), w = 1.35, l = 7, doors = [-3.6, 2.4]
    b.box(-l, 0, -w, l, .3, w, 'steel', DARK); b.box(-l, 2.75, -w, l, 2.95, w, 'paint', '#d6d3c6'); b.look(-l + 1, 2.95, -.5, l - 1, 3.2, .5, 'steel', DARK)
    for (const s of [-1, 1]) { const z = s * (w - .05); let at = -l; for (const d of [...doors, 99]) { const e = Math.min(l, d - .85); b.box(at, .3, z - .05, e, 1.15, z + .05, 'paint', C); b.box(at, 1.15, z - .04, e, 2.2, z + .04, null, '', { thin: true }); b.box(at, 2.2, z - .05, e, 2.75, z + .05, 'paint', C); for (let u = at; u < e + .1; u += 1.5) b.look(Math.min(u, e - .1), 1.15, z - .05, Math.min(u, e - .1) + .1, 2.2, z + .05, 'paint', C); at = d + .85 } }
    for (const s of [-1, 1]) { b.box(s * l - .06, .3, -w, s * l + .06, 1.15, w, 'paint', C); b.box(s * l - .05, 1.15, -w, s * l + .05, 2.2, w, null, '', { thin: true }); b.look(s * l - .06, 2.2, -w, s * l + .06, 2.95, w, 'paint', C); b.look(s * (l + .07) - .03, .6, -.9, s * (l + .07) + .03, .85, -.5, 'glow', '#fff0c4') }
    for (const z of [-.72, .72]) for (const x of [-6, -1, .2, 5.6]) b.look(x - .5, .3, z - .22, x + .5, .78, z + .22, 'cloth', '#5a3a34'); for (const z of [-.75, .75]) b.look(-h, 0, z - .05, h, .03, z + .05, 'steel', '#8b9294')
    b.take(-l, -w, l, w, 0, 3); for (const d of doors) b.take(d - .85, -w - 1.2, d + .85, w + 1.2, 0, 3, 'way'); b.lamp(-1, 2.72, 0, .8)
    for (const x of [-6, 5]) k.drops(x, 2.95, 0, 0, { ...c.o, near: 4 }, x, x > 0 ? 3 : -3)
  },
  // Another road above this one.
  overpass(b, k, c, P, r) {
    const x = Math.round(between(r, -2, 2)), w = 3.2; b.box(x - w, 4.3, -h, x + w, 4.9, h, 'concrete', '#9d9c94'); for (const s of [-1, 1]) { b.box(x + s * w - .15, 4.9, -h, x + s * w + .15, 5.8, h, 'concrete', '#b3b1a7'); b.look(x + s * (w + .02) - .15, 4.3, -h, x + s * (w + .02) + .15, 4.5, h, 'hazard') }
    for (const s of [-1, 1]) { const z = s * 3.4; b.box(x - .55, 0, z - .55, x + .55, 4.3, z + .55, 'concrete', '#a5a49c'); footed(b, x, z, .55, 0, 4.3); b.take(x - .6, z - .6, x + .6, z + .6) }
    for (const s of [-1, 1]) for (const z of [-2, 1.5]) k.drops(x + s * (w - .5), 4.9, z, 0, { ...c.o, near: 3.5, time: 1.5 }, x + s * (w + 1.3), z)
    b.sign({ x: x - w - .2, y: 4.6, z: 0, face: 'w', w: 4, h: .5, text: 'AIRFIELD', bg: '#1f4a3a' }); wreck(b, k, c, -7, -3); wreck(b, k, c, 7, 2.6)
    b.look(x - .9, 4.9, -3, x + .9, 6.4, 2, 'paint', '#5f7f90')
  },
  // Dug up: a ditch across, and what was there to do it with.
  works(b, k, c) {
    const a = 1.2, e = R - 1.6; b.take(-a, -e, a, e, 0, 2); for (const z of [-2.5, 2]) b.box(-a - .5, -.06, z - .6, a + .5, .06, z + .6, 'planks', '#a5875c', { step: true })
    for (const s of [-1, 1]) for (const z of [-4.2, 0, 4.2]) { const x = s * (a + .45); b.beam(x, 0, z - .5, x, 1, z - .5, .06, YELLOW); b.beam(x, 0, z + .5, x, 1, z + .5, .06, YELLOW); b.beam(x, .9, z - .9, x, .9, z + .9, .05, '#d8d6c8', .2) }
    for (const z of [-4, 0, 4]) k.rises(0, -1.25, z, { ...c.o, near: 3 })
    b.rock(-5.4, 0, -3.4, 3, 1.5, 2.4, 'dirt', '#7d6a52'); b.take(-7, -4.7, -3.8, -2.2); b.rock(5.2, 0, 3.6, 2.6, 1.3, 2.2, 'dirt', '#7d6a52'); b.take(3.8, 2.4, 6.6, 4.8)
  },
  // Something came down here, and still burns.
  crash(b, k, c, P, r) {
    const x = 0, z = Math.round(between(r, -1, 1)); b.look(-5, 0, -4, 5.4, .014, 4, 'dark', '#2a2826')
    b.tube(x - 3.6, 1, z, x + 1.6, .9, z, .95, 'panel', '#8f9b94', { solid: true, sides: 12 }); b.tube(x + 1.6, .9, z, x + 3.4, .7, z, .95, 'panel', '#77827c', { sides: 12, r2: .45 }); b.tube(x - 3.6, 1, z, x - 6.4, 1.9, z + .3, .5, 'panel', '#8f9b94', { sides: 8, r2: .18 }); b.look(x - 6.8, 1.6, z + .2, x - 6, 3.1, z + .34, 'panel', '#a8332a')
    for (const [u, v] of [[3.4, -3], [-1, 3.6], [-4, -3.2]]) b.beam(x, 2, z, x + u, .1, z + v, .34, '#3b4246', .05, 'steel'); b.take(x - 6.8, z - 1.1, x + 3.6, z + 1.1)
    c.fires.push([...b.at(x + 1.5, z), 1.7].toSpliced(1, 0, 1.5), [...b.at(x - 3.4, z + 2.4), .8].toSpliced(1, 0, .1)); b.lamps.push({ x: b.at(x, z)[0], y: 3.2, z: b.at(x, z)[1], bright: 2.6 })
    k.comes([[x - 1, .2, z], [x - 1, 1.9, z], [x - 1, 0, z + 2.6]], { ...c.o, how: 'climb', time: 1.5, near: 3.5 }); wreck(b, k, c, 6, 4, true); wreck(b, k, c, 5.6, -3.6)
  },
  // The army was here.
  post(b, k, c, P, r) {
    const s = r() < .5 ? 1 : -1; for (const z of [-4.4, -1.5, 3.4]) { PROPS.bags[3](b, b.q, s * 3, 0, z, true); b.take(s * 3 - .45, z - 1.4, s * 3 + .45, z + 1.4) }
    b.box(-s * 4.6 - 1.7, 0, -4.9, -s * 4.6 + 1.7, 2.3, -3, 'cloth', '#5c6449'); b.beam(-s * 4.6 - 1.8, 2.75, -3.95, -s * 4.6 + 1.8, 2.75, -3.95, 1.5, '#67704f', .08, 'cloth'); b.take(-s * 6.5, -5, -s * 2.7, -2.9)
    for (const z of [3.9]) { b.tube(-s * 5, 0, z, -s * 5, 4.4, z, .07, 'steel', DARK, { solid: true }); b.look(-s * 5 - .6, 4.4, z - .12, -s * 5 + .6, 5, z + .12, 'steel', DARK); b.look(-s * 5 - .5, 4.45, z - .16, -s * 5 + .5, 4.95, z - .12, 'glow', '#f4f6ff'); b.lamp(-s * 5, 4.4, z - .3, 2.8) }
    b.take(-s * 5 - .3, 3.6, -s * 5 + .3, 4.2); wreck(b, k, c, s * 6.6, 2.8, true)
  },
  stacks(b, k, c, P, r) { for (const [x, z, t] of [[-4.6, -3.6, 0], [3.4, 3.7, 0], [5.2, -3.4, 0], [-4, 3.9, 0]]) if (r() < .75 && b.free(x - 3, z - 1.2, x + 3, z + 1.2, .1, 3, 1.2)) { const two = r() < .4; b.container(x, 0, z, 'x', pick(r, b.paints)); if (two) b.container(x, 2.6, z, 'x', pick(r, b.paints)); b.take(x - 3.1, z - 1.3, x + 3.1, z + 1.3, 0, 5); if (!two && c.n) k.drops(x + 1, 2.6, z, 0, { ...c.o, near: 4 }, x + 1, z - Math.sign(z) * 2.6) } },
  // A machine that flies, its lights on, behind bags of sand.
  goal(b, k, c, P, r) {
    const G = '#55604a', s = 1; b.look(-4.6, 0, -4.6, 5.6, .016, 4.6, 'concrete', '#8b8f92'); for (const [x1, z1, x2, z2] of [[-.9, -2, -.4, 2], [1.4, -2, 1.9, 2], [-.4, -.25, 1.4, .25]]) b.look(x1, .016, z1, x2, .03, z2, 'paint', '#e0ddcf')
    b.box(2.2, .5, -1.1, 6.4, 2.6, 1.1, 'paint', G); b.tube(6.4, 1.6, 0, 9.4, 2.2, 0, .5, 'paint', G, { r2: .16, sides: 8 }); b.look(9, 2, -.06, 9.6, 3.6, .06, 'paint', G); b.look(1.4, .6, -.95, 2.2, 1.5, .95, 'paint', G); b.beam(1.4, 1.5, 0, 2.2, 2.5, 0, 1.9, '#26323a', .06, 'dark')
    b.look(3, .7, -1.13, 4.7, 2.3, 1.13, 'dark', '#1b2124'); b.look(3.2, 2, -1.15, 4.5, 2.1, 1.15, 'glow', '#ff8a5a'); b.tube(4.2, 2.6, 0, 4.2, 3.1, 0, .14, 'steel', DARK, { sides: 8 }); for (const [u, v] of [[5, 1.3], [-5, -1.3], [-1.3, 5], [1.3, -5]]) b.beam(4.2, 3.12, 0, 4.2 + u, 3.05, v, .3, '#2b2f31', .04, 'steel')
    for (const z of [-1.1, 1.1]) { b.beam(2, .1, z, 6, .1, z, .1, DARK); for (const x of [2.8, 5.4]) b.beam(x, .1, z, x, .6, z, .08, DARK) } b.take(1.2, -1.3, 9.6, 1.3, 0, 4)
    for (const [x, z] of [[-4, -4.6], [-4, 4.6], [1, 5], [1, -5]]) { b.tube(x, 0, z, x, .3, z, .16, 'paint', YELLOW, { sides: 8 }); b.look(x - .12, .3, z - .12, x + .12, .45, z + .12, 'glow', '#8affb0') } b.lamp(4.2, 5, 3, 2.4); b.lamp(-3, 5, -3, 2)
    k.out(.2, 0, 2.6, 2.3, 'To the helicopter'); b.take(-1.4, 1.2, 1.8, 4, 0, 3, 'way')
    for (const z of [-3.4, 3.4]) { PROPS.bags[3](b, b.q, -6, 0, z, true); b.take(-6.5, z - 1.4, -5.5, z + 1.4) }
    for (const [x, z] of [[-7, 0], [0, -5], [0, 5], [7, 4]]) k.rises(x, 0, z, { ...c.o, near: 4 })
  }
}
