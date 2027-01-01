// A ship that sinks, and the way off it is at the very top. One begins at the
// bottom, and goes up a deck whenever the next hatch gives way. The water comes up
// every round, it leans over, and what was in the sea is now in the ship: out of
// the bilge, the ducts and the holes in its side.
import { PLANS, divide } from './shelter.js'
import { Build, DARK, RUST, YELLOW } from './build.js'
import { Keep, between, pick, shuffle, TALL as H } from './keep.js'
import { cover, furnish } from './props.js'

const NAMES = ['Engine deck', 'Lower deck', 'Middle deck', 'Open deck', 'Boat deck']
// When each deck opens. There are three below, one open one, and the roof.
let OPEN = [0, 5, 9, 13, 17]
const Y = [-3 * H, -2 * H, -H, 0, H], Z = 6.2
// How high the water is: at the floor at first, up to the knees, and over one's head
// soon after the next deck is open.
function rising() {
  const out = [[1, Y[0] - .15]]
  OPEN.forEach((o, n) => { const end = OPEN[n + 1] ?? 21, top = n > 3 ? -.9 : n > 2 ? .3 : .48; for (let i = Math.max(2, o + 1); i < end; i++) out.push([i, n < 1 || i > o + 1 ? Y[n] - .1 + (top + .1) * (i - o) / (end - 1 - o) : Math.max(Y[n] - .1, Y[n - 1] + 2.6)]); if (n < 4) out.push([end, Y[n] + top]) })
  return out.map(([n, y], i) => [n, Math.max(y, ...out.slice(0, i).map(o => o[1]))])
}
export const SHIPS = {
  ferry: { name: 'Car ferry', hull: '#dfe3e2', ink: '#2f5f94', decks: [['engine', 'cars'], ['cars', 'galley', 'saloon'], ['cabins', 'saloon', 'galley', 'ward']], deck: 'planks', boss: ['Old Pincer', 'The Bilge King'] },
  freighter: { name: 'Freighter', hull: '#8a4a3c', ink: '#5a666c', decks: [['engine', 'hold'], ['hold', 'engine', 'cars'], ['hold']], deck: 'plate', boss: ['The Keel Breaker', 'Old Pincer'], find: ['urchin', o => Math.abs(o.at[1] - Y[2]) < .5, 'among the cargo'] },
  liner: { name: 'Old liner', hull: '#2c343a', ink: '#a03a2c', decks: [['engine', 'galley'], ['cabins', 'ward', 'galley'], ['saloon', 'cabins']], deck: 'planks', boss: ['The Bilge King', 'The Ballroom King'] }
}
const INSIDE = {
  engine: { l: [['machine', 4], ['boiler', 3], ['pump', 3], ['barrels', 1], ['tank', 1]], wall: ['panel', '#7f8f8c'], floor: ['grate', '#9aa3a6'], rooms: 1 },
  cars: { l: [['car', 7], ['fork', 1], ['pallets', 1]], wall: ['panel', '#c3c9c6'], floor: ['deck', '#9aa39e'], rooms: 0 },
  hold: { l: [['container', 3], ['crates', 4], ['pallets', 2], ['barrels', 2], ['reel', 1]], wall: ['panel', '#8b9390'], floor: ['plate', '#8f938f'], rooms: 1 },
  cabins: { names: ['bunks', 'bunks', 'lockers', 'office'], wall: ['panel', '#cfc6b0'], floor: ['cloth', '#7a4f48'], rooms: 3 },
  galley: { names: ['kitchen', 'mess', 'store', 'kitchen'], wall: ['panel', '#cdd4d2'], floor: ['concrete', '#8d9490'], rooms: 2 },
  ward: { names: ['bunks', 'office', 'bunks', 'store'], wall: ['panel', '#b9cfc8'], floor: ['concrete', '#a7b3ae'], rooms: 3 },
  saloon: { names: ['mess', 'mess', 'wait', 'office'], wall: ['planks', '#a07a56'], floor: ['planks', '#a98a66'], rooms: 2 }
}

export function ferry(r, q, kind) {
  const b = new Build(r, q), k = new Keep(b), S = SHIPS[kind], P = { ...S, decks: S.decks.reduce((l, d) => [...l, pick(r, d.filter(k => k !== l.at(-1) || d.length < 2))], []) }, leaks = [], fires = [], X = 15.2 + (r() * 3 | 0), len = Math.round(H / .25) * .36
  // How long each deck holds.
  OPEN = pick(r, [[0, 5, 9, 13, 17], [0, 4, 9, 13, 17], [0, 4, 8, 13, 17], [0, 5, 9, 14, 17], [0, 3, 8, 12, 16], [0, 5, 8, 12, 16], [0, 4, 8, 11, 16]])
  const open_ = OPEN
  const make = () => {
    // The stairs go up on one side and then on the other.
    const side = r() < .5 ? 1 : -1, holes = {}
    // How long the house on the deck is, and how far to the bow or the stern.
    const A = between(r, 6.8, 11), room = X + 3 - A - 3.5, ox = Math.round(between(r, -room, room))
    for (let n = 0; n < 4; n++) {
      const dir = r() < .5 ? 'e' : 'w', most = n === 3 ? A - 1.6 : X - 2, x = Math.round(between(r, -most, most - len)) + (n === 3 ? ox : 0), s = (n % 2 ? 1 : -1) * side, z = s * (n === 3 ? 2.2 : Z - 1.2)
      holes[n + 1] = k.flight(dir === 'e' ? x : x + len, z, dir, Y[n], Y[n + 1], 1.9, OPEN[n + 1], { m: 'plate', c: '#a3abae' })
    }
    // Not every deck goes from end to end: what the stairs need, and some more. The
    // rest is shut off.
    for (let n = 0; n < 3; n++) {
      const l = [holes[n], holes[n + 1]].filter(Boolean), some = v => r() < .4 ? 0 : Math.floor(r() * (v + 1))
      const bow = some(Math.min(9, X - 2.4 + Math.min(...l.map(h => h[0])))), stern = some(Math.min(9, X - 2.4 - Math.max(...l.map(h => h[2])))), odd = (bow + stern) % 2, c = (bow + odd * (bow > 0) - stern - odd * (bow < 1)) / 2
      const cut = h => h && [h[0] - Math.round(c), h[1], h[2] - Math.round(c), h[3]]
      b.moved(Math.round(c), 0, () => below(k, r, q, leaks, fires, P, X - Math.floor((bow + stern) / 2), n, cut(holes[n]), cut(holes[n + 1])))
    }
    open(k, r, P, X, holes, side, A, ox)
  }
  b.turned(r() < .5 ? -1 : 1, r() < .5 ? -1 : 1, make)
  return { b, ...k.parts, murk: [3, 24, 11], plan: {}, sea: -16, drowned: -28, flood: rising(), leaks, fires, heels: r() < .5 ? 1 : -1, ends: 'In the lifeboat', mark: n => NAMES[open_.findLastIndex(o => o <= n)], pace: { gap: .9, most: .75, swift: 1.02 }, much: .9, long: X + 9, wide: 14, levels: Y, least: 70, middle: { name: 'Ship', x: 5, z: 5 }, warn: 'Get up, the ship goes down!', foes: [...shuffle(r, ['crab', ...shuffle(r, ['spitter', 'hulk', 'gasser', 'hound']).slice(0, 2)]), 'boss'], cast: { army: .25, pests: ['rats'], boss: 'king' }, boss: pick(r, P.boss) }
}

// What is left of a wall from a to c between its doors, for what is fixed to it.
const between_ = (cuts, a, c) => { const out = []; let at = a; for (const [p, q] of [...cuts].sort((s, t) => s[0] - t[0])) { if (p - at > .15) out.push([at, p]); at = Math.max(at, q) } if (c - at > .15) out.push([at, c]); return out }
// The four walls of a room, seen from inside: on(from, to, near, far) of each piece
// that has no door, for a thing that stands out from the wall by that much.
function lining(b, X, Z, cut, m, c, y1, y2, out) {
  for (const s of [-1, 1]) {
    for (const [p, q] of between_(cut[s < 0 ? 'n' : 's'] || [], -X + .1, X - .1)) b.look(p, y1, s * (Z - .07), q, y2, s * (Z - .08 - out), m, c)
    for (const [p, q] of between_(cut[s < 0 ? 'w' : 'e'] || [], -Z + .1, Z - .1)) b.look(s * (X - .07), y1, p, s * (X - .08 - out), y2, q, m, c)
  }
}
const wood = (b, X, Z, cut, y) => { lining(b, X, Z, cut, 'planks', '#7d5c40', y, y + .9, .09); lining(b, X, Z, cut, 'paint', '#4a3424', y + .9, y + .97, .12) }
// The bones of the ship: ribs up the walls and beams under the deck above, and
// pipes with their valves.
function bones(b, X, Z, cut, y, h, up, wet) {
  const c = '#6d777a', clear = (l, x) => !(l || []).some(d => x > d[0] - .25 && x < d[1] + .25)
  for (let x = -X + 1.3; x < X - .6; x += 2.55) {
    for (const s of [-1, 1]) if (clear(cut[s < 0 ? 'n' : 's'], x)) { b.look(x - .05, y, s * (Z - .07), x + .05, y + h, s * (Z - .22), 'steel', c); b.look(x - .13, y, s * (Z - .2), x + .13, y + h, s * (Z - .24), 'steel', c) }
    if (!up || x < up[0] - .2 || x > up[2] + .2) { b.look(x - .05, y + h - .2, -Z + .1, x + .05, y + h, Z - .1, 'steel', c); b.look(x - .12, y + h - .23, -Z + .1, x + .12, y + h - .2, Z - .1, 'steel', c) }
  }
  if (!wet) return
  for (const s of [-1, 1]) for (const [p, q] of between_(cut[s < 0 ? 'n' : 's'] || [], -X + .2, X - .2)) if (q - p > 1.4) for (const [v, e, r] of [[1.35, '#a4553a', .07], [1.55, '#8d9a9c', .05]]) {
    const z = s * (Z - .32); b.tube(p + .1, y + v, z, q - .1, y + v, z, r, 'paint', e, { sides: 8 })
    for (const x of [p + .1, q - .1]) b.tube(x, y, z, x, y + v, z, r, 'paint', e, { sides: 8 })
    if (r > .06) b.tube((p + q) / 2, y + v, z, (p + q) / 2, y + v, z - s * .16, .13, 'paint', '#a8322a', { sides: 10 })
  }
}

// Jagged plates around a hole in the side.
function torn(k, q, x, z, f, y) { const { b } = k, dx = f === 'e' ? 1 : f === 'w' ? -1 : 0, dz = f === 's' ? 1 : f === 'n' ? -1 : 0; for (const [u, v, w, h] of [[-1, .2, .3, .7], [-.95, 1, .35, .6], [.95, .5, .35, .8], [1, 1.5, .3, .6], [-.4, 2.05, .6, .35], [.45, 2.1, .6, .4]]) { const o = between(q, .12, .4); b.look(x + dz * u - dx * o - Math.abs(dz) * w / 2 - .03, y + v, z + dx * u - dz * o - Math.abs(dx) * w / 2 - .03, x + dz * u - dx * o + Math.abs(dz) * w / 2 + .03, y + v + h, z + dx * u - dz * o + Math.abs(dx) * w / 2 + .03, 'rust', '#7a4a38') } }

function below(k, r, q, leaks, fires, P, X, n, hole, up) {
  const { b } = k, y = Y[n], I = INSIDE[P.decks[n]], o = { from: OPEN[n], until: OPEN[n + 1] + 1 }, h = H - .3
  b.slab(-X, -Z, X, Z, y, .3, I.floor[0], I.floor[1], hole ? [hole] : [])
  k.region(-X - .4, -Z - .4, X + .4, Z + .4, y - .7, y + H - .7, { from: OPEN[n], until: OPEN[n + 1] }, [0, y, 0])
  // Divided like a house, with a corridor or a room in the middle, or else with
  // walls across the ship.
  let parts = null
  if (r() < (I.names ? .75 : .45)) for (const name of shuffle(r, I.names ? ['hall', 'hall', 'four', 'core', 'corner', 'row'] : ['core', 'corner', 'row'])) { const plan = PLANS[name](r, X, Z, 0); if (parts = plan && divide(k, r, plan, y, h, X, Z, I.wall)) break }
  const cuts = []
  for (let i = 0; i < 30 && cuts.length < I.rooms && !parts; i++) { const x = Math.round(between(r, -X + 5, X - 5)); if (cuts.every(c => Math.abs(c - x) > 5)) cuts.push(x) }
  cuts.sort((a, c) => a - c)
  for (const x of cuts) {
    const doors = []
    for (let i = 0; i < 20 && doors.length < 2; i++) { const w = 1.8, z = between(r, -Z + .6, Z - .6 - w); if (doors.every(d => z > d[1] + 1.5 || z + w < d[0] - 1.5)) { doors.push([z, z + w, 0, 2.3]); b.take(x - 1.2, z, x + 1.2, z + w, y, y + 2.3, 'way') } }
    // Not through a stair.
    if (!b.open(x - .2, -Z, x + .2, -Z + 2.4, y, y + 2) && !b.open(x - .2, Z - 2.4, x + .2, Z, y, y + 2)) continue
    for (const [a, c] of [[-Z + .1, Z - .1]]) { const s = b.open(x - .15, -Z + .3, x + .15, -Z + 2.2, y, y + 2) ? a : -Z + 2.4, e = b.open(x - .15, Z - 2.2, x + .15, Z - .3, y, y + 2) ? c : Z - 2.4; b.wall('z', x, s, e, y, y + h, ...I.wall, doors.filter(d => d[0] > s + .1 && d[1] < e - .1), .16) }
  }
  // Where the side is torn open.
  const cut = {}, want = 2 + (r() * 2 | 0), all = shuffle(r, ['n', 's', 'e', 'w', 'n', 's'])
  let got = 0
  for (let i = 0; i < 50 && got < want; i++) {
    const s = all[i % 6], long = s === 'n' || s === 's', m = Math.round(between(r, -(long ? X : Z) + 1.4, (long ? X : Z) - 1.4)), d = s === 's' || s === 'e' ? 1 : -1, x = long ? m : d * X, z = long ? d * Z : m, ix = long ? x : x - d, iz = long ? z - d : z
    if ((cut[s] || []).some(g => m - .9 < g[1] + 1 && m + .9 > g[0] - 1) || !b.free(ix - .85, iz - .85, ix + .85, iz + .85, y, y + 2, 0)) continue
    ;(cut[s] ??= []).push([m - .9, m + .9, 0, 2.2]); k.burrow(x, z, s, y, { ...o, near: 4.5 }, { m: 'rust', c: '#4d3f38', h: 2.2, deep: 2 }); torn(k, q, x, z, s, y); got++
  }
  b.wall('x', -Z, -X - .15, X + .15, y, y + h, ...I.wall, cut.n || []); b.wall('x', Z, -X - .15, X + .15, y, y + h, ...I.wall, cut.s || []); b.wall('z', -X, -Z + .15, Z - .15, y, y + h, ...I.wall, cut.w || []); b.wall('z', X, -Z + .15, Z - .15, y, y + h, ...I.wall, cut.e || [])
  I.names ? wood(b, X, Z, cut, y) : bones(b, X, Z, cut, y, h, up, P.decks[n] === 'engine')
  // Up out of the bilge, and down out of the ducts.
  const spot = (f, half = 1) => { for (let i = 0; i < 40; i++) { const x = Math.round(between(r, -X + 2, X - 2)), z = Math.round(between(r, -Z + 1.6, Z - 1.6)); if (cuts.every(c => Math.abs(c - x) > half + .5) && b.free(x - half, z - half, x + half, z + half, y, y + 2)) return f(x, z) } }
  for (let i = 0; i < 4; i++) spot((x, z) => { b.look(x - .7, y, z - .7, x + .7, y + .015, z + .7, 'dark', '#06090a'); const s = r() < .5 ? 1 : -1; b.look(x + s * .75 - .05, y, z - .7, x + s * .75 + .05, y + 1.25, z + .7, 'plate', '#8d989b'); b.look(x - .8, y + .012, z - .8, x + .8, y + .02, z - .7, 'hazard'); b.look(x - .8, y + .012, z + .7, x + .8, y + .02, z + .8, 'hazard'); k.rises(x, y, z, { ...o, near: 3.2, ...!i && { for: 'great', time: 2.2 } }) })
  for (let i = 0; i < 2; i++) spot((x, z) => { const t = y + h - .28; b.look(x - .8, t, z - .8, x + .8, t + .28, z - .68, 'steel', '#8d989b'); b.look(x - .8, t, z + .68, x + .8, t + .28, z + .8, 'steel', '#8d989b'); b.look(x - .8, t, z - .68, x - .68, t + .28, z + .68, 'steel', '#8d989b'); b.look(x + .68, t, z - .68, x + .8, t + .28, z + .68, 'steel', '#8d989b'); b.look(x - .68, t + .24, z - .68, x + .68, t + .27, z + .68, 'dark', '#050607'); b.look(x + .5, t - .9, z - .6, x + .56, t, z + .6, 'grate', '#9aa3a6'); k.drops(x, t, z, y, { ...o, near: 3.4 }) })
  // A hook on its chain that swings as the ship rolls, where there is cargo. Steam
  // where there are engines.
  if (!I.names && P.decks[n] !== 'engine') for (let i = 0, got = 0; i < 40 && got < 2; i++) {
    const x = Math.round(between(r, -X + 4, X - 4)), z = between(r, -1.4, 1.4); if (!b.free(x - 1, z - 3.4, x + 1, z + 3.4, y, y + 2.2) || cuts.some(c => Math.abs(c - x) < 2)) continue
    got++; b.take(x - 1, z - 3.4, x + 1, z + 3.4, y, y + 2.2, 'way')
    for (const s of [-1, 1]) b.look(x + s * .9 - .05, y + .005, z - 3.2, x + s * .9 + .05, y + .02, z + 3.2, 'hazard')
    k.sweep(x - .95, z - 3.3, x + .95, z + 3.3, y, 'z', { ...o, every: 5, on: 5, phase: got * 1.7, back: true, deep: .75, high: 2, dmg: 24, as: 'hook' }, g => { g.look(x - .55, y + .55, z - .5, x + .55, y + 1.5, z + .5, 'hazard', '#ffffff'); g.look(x - .6, y + 1.45, z - .55, x + .6, y + 1.6, z + .55, 'steel', DARK); g.look(x - .05, y + 1.6, z - .05, x + .05, y + h, z + .05, 'steel', '#4a5054') })
  }
  if (P.decks[n] === 'engine') for (let i = 0; i < 4; i++) spot((x, z) => { b.look(x - .7, y + .005, z - .7, x + .7, y + .03, z + .7, 'grate', '#a86a4a'); b.take(x - .7, z - .7, x + .7, z + .7, y, y + 1); k.steam(x - .7, z - .7, x + .7, z + .7, y, { ...o, phase: i * 1.5 }) })
  // Water through the side, and a fire it has not reached.
  for (let i = 0; i < 5; i++) { const s = q() < .5 ? -1 : 1, x = between(q, -X + 1, X - 1); if ((cut[s < 0 ? 'n' : 's'] || []).some(d => x > d[0] - .5 && x < d[1] + .5)) continue; const v = y + between(q, .9, 2.4), [A, C] = b.at(x, s * (Z - .1)), [D, E] = b.at(x, s * (Z - 1.1)); leaks.push([A, v, C, D - A, E - C, OPEN[n] + (q() * 3 | 0), OPEN[n + 1], y]); b.look(x - .1, v - .06, s * (Z - .07), x + .1, v + .06, s * (Z - .1), 'dark', '#0a0c0d') }
  const e = [-X, ...cuts, X]
  if (I.names && parts) parts.forEach((p, i) => furnish(b, p[0] + .2, p[1] + .2, p[2] - .2, p[3] - .2, y, I.names[i % 4]))
  else if (I.names) e.slice(1).forEach((x, i) => furnish(b, e[i] + .2, -Z + .2, x - .2, Z - .2, y, I.names[i % 4]))
  else cover(b, -X + .3, -Z + .3, X - .3, Z - .3, { y, l: I.l, per: 24, gap: 1.6, most: 11 })
  for (let i = 0; i < 4; i++) b.lamp(-X + (i + .5) * X / 2, y + h - .02, 0, 1.6)
  for (const s of [-1, 1]) { b.tube(-X + .2, y + h - .3, s * 2, X - .2, y + h - .3, s * 2, .12, 'paint', s > 0 ? RUST : '#7d8a8c') }
}

// The deck under the sky, the house on it, and the roof of that.
function open(k, r, P, X, holes, side, A, ox) {
  const { b } = k, D = 4.2, U = Z + 3, E = X + 3, c = P.hull
  b.slab(-E, -U, E, U, 0, .3, P.deck, P.deck === 'planks' ? '#b99d74' : '#8f9a98', [holes[3]])
  b.fence(-E, -U, E, U, 0, [], b.parapet(1.05, c))
  // The hull, as seen from outside and from the menu.
  for (const s of [-1, 1]) { b.look(-E, -13.6, s * U - .1, E, -.02, s * U + .1, 'panel', P.ink); b.look(-E, -2.2, s * U - .13, E, -1.6, s * U + .13, 'paint', c); b.look(s * E - .1, -13.6, -U, s * E + .1, -.02, U, 'panel', P.ink) }
  b.look(E, -10, -U * .6, E + 3, -.02, U * .6, 'panel', P.ink); b.look(E + 3, -8, -U * .25, E + 5.5, -.02, U * .25, 'panel', P.ink)
  k.region(-E - .3, -U - .3, E + .3, U + .3, -.7, H - .7, { from: OPEN[3], until: OPEN[4] }, [ox + (ox > 0 ? -A - 2 : A + 2), 0, 0])
  const o = { from: OPEN[3], until: OPEN[4] + 1 }, doors = {}
  // What is under the last deck: a house, one of several rooms, or only posts with
  // cargo between them, open to all sides.
  const form = pick(r, ['house', 'rooms', 'rooms', 'posts']), low = form === 'posts'
  if (low) b.moved(ox, 0, () => {
    for (let x = -A; x <= A + .1; x += A / 2) for (const z of [-D, D]) if (b.free(x - .2, z - .2, x + .2, z + .2, 0, 2.2)) { b.box(x - .16, 0, z - .16, x + .16, H - .3, z + .16, 'steel', '#8d989b'); b.look(x - .18, .3, z - .18, x + .18, 1.3, z + .18, 'hazard'); b.take(x - .2, z - .2, x + .2, z + .2, 0, 3) }
    // Nets and low walls on one side or the other.
    for (const s of [-1, 1]) for (const [x1, x2] of [[-A, -A / 2], [A / 2, A]]) if (r() < .5 && b.free(x1, s * D - .15, x2, s * D + .15, 0, 1, .2)) { b.box(x1, 0, s * D - .1, x2, 1.1, s * D + .1, 'panel', c); b.take(x1, s * D - .15, x2, s * D + .15, 0, 1.2) }
    cover(b, -A + .4, -D + .4, A - .4, D - .4, { l: pick(r, [[['crates', 4], ['pallets', 2], ['barrels', 2]], [['car', 5], ['tyres', 1]], [['container', 3], ['reel', 2], ['crates', 1]]]), per: 17, gap: 1.5, most: 7 })
    for (const s of [-1, 0, 1]) b.lamp(s * A * .6, H - .32, 0, s ? .6 : 1.5)
  })
  else b.moved(ox, 0, () => {
    for (const f of ['n', 's', 'e', 'w']) { const long = f === 'n' || f === 's' ? A : D, w = 1.8; for (let i = 0; i < 12 && !doors[f]; i++) { const u = between(r, -long + .6, long - .6 - w), [x1, z1, x2, z2] = f === 'n' ? [u, -D - 1, u + w, -D + 1] : f === 's' ? [u, D - 1, u + w, D + 1] : f === 'w' ? [-A - 1, u, -A + 1, u + w] : [A - 1, u, A + 1, u + w]; if (b.free(x1, z1, x2, z2, 0, 2.4)) { doors[f] = [[u, u + w, 0, 2.4]]; b.take(x1, z1, x2, z2, 0, 2.4, 'way') } } }
    // Windows, to see and shoot through.
    const win = (f, long) => { const l = doors[f] || [], out = l.slice(); for (let u = -long + 1; u < long - 2; u += 2.6) if (l.every(d => u > d[1] + .5 || u + 1.5 < d[0] - .5)) out.push([u, u + 1.5, 1, 2.1]); return out }
    b.wall('x', -D, -A - .15, A + .15, 0, H - .3, 'panel', c, win('n', A)); b.wall('x', D, -A - .15, A + .15, 0, H - .3, 'panel', c, win('s', A)); b.wall('z', -A, -D + .15, D - .15, 0, H - .3, 'panel', c, win('w', D)); b.wall('z', A, -D + .15, D - .15, 0, H - .3, 'panel', c, win('e', D))
    wood(b, A, D, doors, 0)
    // Inside it is lighter than the hull: between the windows, and above them.
    const all = { n: win('n', A), s: win('s', A), w: win('w', D), e: win('e', D) }
    lining(b, A, D, all, 'panel', '#d5ccb4', .97, 2.14, .085); lining(b, A, D, {}, 'panel', '#d5ccb4', 2.34, H - .3, .085); lining(b, A, D, doors, 'panel', '#d5ccb4', 2.14, 2.34, .085)
    // Walls across it, each with a way through, where the stairs let them be.
    const split = [-A, A]
    if (form === 'rooms') for (let i = 0; i < 30 && split.length < (A > 9 ? 4 : 3); i++) {
      const x = between(r, -A + 3.2, A - 3.2), z = between(r, -D + .5, D - 2.4)
      if (split.some(u => Math.abs(u - x) < 3) || !b.free(x - .2, -D + .2, x + .2, D - .2, 0, 2.4) || !b.free(x - 1, z, x + 1, z + 1.9, 0, 2.4)) continue
      split.push(x); b.wall('z', x, -D + .15, D - .15, 0, H - .3, 'panel', '#d5ccb4', [[z, z + 1.9, 0, 2.3]], .16); b.take(x - 1, z, x + 1, z + 1.9, 0, 2.4, 'way'); b.take(x - .1, -D, x + .1, D, 0, 2.4, 'way')
    }
    split.sort((a, c) => a - c).slice(1).forEach((x, i) => furnish(b, split[i] + .2, -D + .2, x - .2, D - .2, 0, pick(r, ['mess', 'wait', 'control', 'bunks', 'kitchen', 'store'])))
    for (const s of [-1, 1]) b.lamp(s * A * .5, H - .32, 0, 1.5)
  })
  over(0, E, U, 9, -3, { ...o, time: 2.2 })
  for (const [x1, x2] of [[-E + .3, ox - A - .3], [ox + A + .3, E - .3]]) cover(b, x1, -U + .3, x2, U - .3, { l: [['container', 2], ['crates', 3], ['reel', 2], ['pipes', 1], ['machine', 1]], per: 30, gap: 1.8, most: 4 })
  b.moved(ox, 0, () => {
    // The roof: the last deck.
    const T = A + 3, V = D + 2.6
    b.slab(-T, -V, T, V, H, .3, P.deck, P.deck === 'planks' ? '#b99d74' : '#8f9a98', [[holes[4][0] - ox, holes[4][1], holes[4][2] - ox, holes[4][3]]])
    b.fence(-T, -V, T, V, H, [], b.parapet(1.05, c))
    for (const s of [-1, 1]) for (const t of [-1, 0, 1]) b.box(t * (T - .3) - .12, 0, s * (V - .3) - .12, t * (T - .3) + .12, H - .3, s * (V - .3) + .12, 'steel', DARK)
    k.region(-T - .3, -V - .3, T + .3, V + .3, H - .7, H + 9, { from: OPEN[4] }, [0, H, -side * 2])
    const f = pick(r, [-1, 1]) * between(r, A - 3.2, A - 1.2); if (b.free(f - 1.3, -1.3, f + 1.3, 1.3, H, H + 3)) { b.tube(f, H, 0, f, H + 5, 0, 1.15, 'paint', P.ink, { solid: true, sides: 16 }); b.tube(f, H + 3.4, 0, f, H + 4.2, 0, 1.18, 'paint', c, { sides: 16 }); b.take(f - 1.2, -1.2, f + 1.2, 1.2, H, H + 3) }
    over(H, T, V, 10, .5, { from: OPEN[4], time: 2, near: 4 })
    cover(b, -T + .3, -V + .3, T - .3, V - .3, { y: H, l: [['crates', 3], ['machine', 2], ['reel', 1], ['seats', 2]], per: 34, gap: 1.8, most: 5 })
    // The boat they get away in, on its arms.
    const way = -side; k.out(0, H, way * (V - 1.5), 2.2, 'Into the lifeboat'); b.take(-1.5, way * V - (way > 0 ? 2.6 : 0), 1.5, way * V + (way > 0 ? 0 : 2.6), H, H + 3, 'way')
    for (const s of [-1, 1]) { const z = s * (V + 1.5); b.tube(-2.6, H + 1, z, 2.6, H + 1, z, .95, 'paint', '#e8742a', { sides: 12 }); for (const t of [-1, 1]) { b.tube(t * 2.6, H + 1, z, t * 3.7, H + 1.15, z, .95, 'paint', '#e8742a', { sides: 12, r2: .2 }); b.beam(t * 2, H, s * (V - .25), t * 2, H + 3, s * (V + .1), .14, YELLOW); b.beam(t * 2, H + 3, s * (V + .1), t * 2, H + 3.1, z, .14, YELLOW); b.beam(t * 2, H + 3.1, z, t * 2, H + 1.8, z, .04, DARK) } b.look(-2.4, H + 1.05, z - .97, 2.4, H + 1.2, z + .97, 'paint', '#f2efe4'); b.look(-.8, H + 1.9, z - .4, .8, H + 2.3, z + .4, 'glass', '#3a5664') }
    for (const s of [-1, 1]) { b.tube(s * (T - 1), H, -V + .6, s * (T - 1), H + 3.4, -V + .6, .07, 'steel', DARK, { solid: true }); b.lamp(s * (T - 1), H + 3.4, -V + .8, 2.2) }
  })
  for (const s of [-1, 1]) { b.beam(s * (E - .4), 0, 2, s * (E - .4), 4.4, 2, .1, YELLOW); b.lamp(s * (E - .7), 4.4, 2, 1.8) }

  // Over the rail, out of the sea. Where they land stays free.
  function over(y, X, Z, n, from, o) {
    const one = (x, z, a, c) => { const u = x + a, v = z + c; if (!b.free(u - .6, v - .6, u + .6, v + .6, y, y + 2, 0)) return; b.take(u - .8, v - .8, u + .8, v + .8, y, y + 2, 'way'); k.comes([[x - a * .7, from, z - c * .7], [x - a * .6, y + 1.2, z - c * .6], [u, y, v]], o) }
    for (let i = 0, s = 1; i < n; i++, s = -s) one(Math.round(between(r, -X + 2, X - 2)), s * Z, 0, -s)
    for (const s of [-1, 1]) one(s * X, 0, -s, 0)
  }
}
