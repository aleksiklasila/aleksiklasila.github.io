// A ship that sinks. One begins at the bottom of it, and goes up a deck
// whenever the next hatch gives way, with the water right behind.
import { Build, DARK, RUST, YELLOW } from './build.js'
import { Keep, between, pick, shuffle, TALL as H } from './keep.js'
import { cover, furnish } from './props.js'

// When each deck opens. There are three below, one open one, and the roof.
const OPEN = [0, 5, 9, 13, 17], Y = [-3 * H, -2 * H, -H, 0, H], Z = 6.2
export const SHIPS = {
  ferry: { name: 'Car ferry', hull: '#dfe3e2', ink: '#2f5f94', decks: ['engine', 'cars', 'cabins'], deck: 'planks', boss: ['Old Pincer', 'The Bilge King'] },
  freighter: { name: 'Freighter', hull: '#8a4a3c', ink: '#5a666c', decks: ['engine', 'hold', 'hold'], deck: 'plate', boss: ['The Keel Breaker', 'Old Pincer'], find: ['urchin', o => o.from === 9, 'among the cargo'] },
  liner: { name: 'Old liner', hull: '#2c343a', ink: '#a03a2c', decks: ['engine', 'cabins', 'saloon'], deck: 'planks', boss: ['The Bilge King', 'The Ballroom King'] }
}
const INSIDE = {
  engine: { l: [['machine', 4], ['boiler', 3], ['pump', 3], ['barrels', 1], ['tank', 1]], wall: ['panel', '#7f8f8c'], floor: ['grate', '#9aa3a6'], rooms: 1 },
  cars: { l: [['car', 7], ['fork', 1], ['pallets', 1]], wall: ['panel', '#c3c9c6'], floor: ['deck', '#9aa39e'], rooms: 0 },
  hold: { l: [['container', 3], ['crates', 4], ['pallets', 2], ['barrels', 2], ['reel', 1]], wall: ['rust', '#a08070'], floor: ['plate', '#8f938f'], rooms: 1 },
  cabins: { names: ['bunks', 'bunks', 'lockers', 'office'], wall: ['panel', '#cfc6b0'], floor: ['cloth', '#7a4f48'], rooms: 3 },
  saloon: { names: ['mess', 'mess', 'wait', 'office'], wall: ['planks', '#a07a56'], floor: ['planks', '#a98a66'], rooms: 2 }
}

export function ferry(r, q, kind) {
  const b = new Build(r, q), k = new Keep(b), P = SHIPS[kind], X = 15.2 + (r() * 3 | 0), len = Math.round(H / .25) * .36
  const make = () => {
    // The stairs go up on one side and then on the other.
    const side = r() < .5 ? 1 : -1, holes = {}
    // How long the house on the deck is, and how far to the bow or the stern.
    const A = between(r, 7.4, 10), room = X + 3 - A - 3.5, ox = Math.round(between(r, -room, room))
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
      b.moved(Math.round(c), 0, () => below(k, r, P, X - Math.floor((bow + stern) / 2), n, cut(holes[n]), cut(holes[n + 1])))
    }
    open(k, r, P, X, holes, side, A, ox)
  }
  b.turned(r() < .5 ? -1 : 1, r() < .5 ? -1 : 1, make)
  return { b, ...k.parts, plan: {}, sea: -16, drowned: -28, flood: [[1, -13.4], [OPEN[1] + 1, Y[0] + 2.6], [OPEN[2] + 1, Y[1] + 2.6], [OPEN[3] + 1, Y[2] + 2.6], [OPEN[4] + 1, Y[3] + 1.9]], long: X + 9, wide: 14, levels: Y, least: 70, middle: { name: 'Ship', x: 5, z: 5 }, warn: 'Get up, the ship goes down!', foes: ['crab', 'spitter', 'hulk', 'boss'], cast: { army: .25, pests: ['rats'], boss: 'king' }, boss: pick(r, P.boss) }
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

function below(k, r, P, X, n, hole, up) {
  const { b } = k, y = Y[n], I = INSIDE[P.decks[n]], o = { from: OPEN[n], until: OPEN[n + 1] + 1 }, h = H - .3
  b.slab(-X, -Z, X, Z, y, .3, I.floor[0], I.floor[1], hole ? [hole] : [])
  k.region(-X - .4, -Z - .4, X + .4, Z + .4, y - .7, y + H - .7, { from: OPEN[n], until: OPEN[n + 1] }, [0, y, 0])
  // Walls across the ship.
  const cuts = []
  for (let i = 0; i < 30 && cuts.length < I.rooms; i++) { const x = Math.round(between(r, -X + 5, X - 5)); if (cuts.every(c => Math.abs(c - x) > 5)) cuts.push(x) }
  cuts.sort((a, c) => a - c)
  for (const x of cuts) {
    const doors = []
    for (let i = 0; i < 20 && doors.length < 2; i++) { const w = 1.8, z = between(r, -Z + .6, Z - .6 - w); if (doors.every(d => z > d[1] + 1.5 || z + w < d[0] - 1.5)) { doors.push([z, z + w, 0, 2.3]); b.take(x - 1.2, z, x + 1.2, z + w, y, y + 2.3, 'way') } }
    // Not through a stair.
    if (!b.open(x - .2, -Z, x + .2, -Z + 2.4, y, y + 2) && !b.open(x - .2, Z - 2.4, x + .2, Z, y, y + 2)) continue
    for (const [a, c] of [[-Z + .1, Z - .1]]) { const s = b.open(x - .15, -Z + .3, x + .15, -Z + 2.2, y, y + 2) ? a : -Z + 2.4, e = b.open(x - .15, Z - 2.2, x + .15, Z - .3, y, y + 2) ? c : Z - 2.4; b.wall('z', x, s, e, y, y + h, ...I.wall, doors.filter(d => d[0] > s + .1 && d[1] < e - .1), .16) }
  }
  // Doors in the hull that they come out of.
  const cut = {}, want = 5 + (r() * 2 | 0), all = shuffle(r, ['n', 's', 'e', 'w', 'n', 's'])
  let got = 0
  for (let i = 0; i < 50 && got < want; i++) {
    const s = all[i % 6], long = s === 'n' || s === 's', m = Math.round(between(r, -(long ? X : Z) + 1.4, (long ? X : Z) - 1.4)), d = s === 's' || s === 'e' ? 1 : -1, x = long ? m : d * X, z = long ? d * Z : m, ix = long ? x : x - d, iz = long ? z - d : z
    if ((cut[s] || []).some(g => m - .9 < g[1] + 1 && m + .9 > g[0] - 1) || !b.free(ix - .85, iz - .85, ix + .85, iz + .85, y, y + 2, 0)) continue
    ;(cut[s] ??= []).push([m - .9, m + .9, 0, 2.2]); k.burrow(x, z, s, y, { ...o, near: 4.5 }, { m: 'panel', c: '#4d575b', h: 2.2, deep: 2 }); got++
  }
  b.wall('x', -Z, -X - .15, X + .15, y, y + h, ...I.wall, cut.n || []); b.wall('x', Z, -X - .15, X + .15, y, y + h, ...I.wall, cut.s || []); b.wall('z', -X, -Z + .15, Z - .15, y, y + h, ...I.wall, cut.w || []); b.wall('z', X, -Z + .15, Z - .15, y, y + h, ...I.wall, cut.e || [])
  I.names ? wood(b, X, Z, cut, y) : bones(b, X, Z, cut, y, h, up, P.decks[n] === 'engine')
  const e = [-X, ...cuts, X]
  if (I.names) e.slice(1).forEach((x, i) => furnish(b, e[i] + .2, -Z + .2, x - .2, Z - .2, y, I.names[i % 4]))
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
  b.moved(ox, 0, () => {
    for (const f of ['n', 's', 'e', 'w']) { const long = f === 'n' || f === 's' ? A : D, w = 1.8; for (let i = 0; i < 12 && !doors[f]; i++) { const u = between(r, -long + .6, long - .6 - w), [x1, z1, x2, z2] = f === 'n' ? [u, -D - 1, u + w, -D + 1] : f === 's' ? [u, D - 1, u + w, D + 1] : f === 'w' ? [-A - 1, u, -A + 1, u + w] : [A - 1, u, A + 1, u + w]; if (b.free(x1, z1, x2, z2, 0, 2.4)) { doors[f] = [[u, u + w, 0, 2.4]]; b.take(x1, z1, x2, z2, 0, 2.4, 'way') } } }
    // Windows, to see and shoot through.
    const win = (f, long) => { const l = doors[f] || [], out = l.slice(); for (let u = -long + 1; u < long - 2; u += 2.6) if (l.every(d => u > d[1] + .5 || u + 1.5 < d[0] - .5)) out.push([u, u + 1.5, 1, 2.1]); return out }
    b.wall('x', -D, -A - .15, A + .15, 0, H - .3, 'panel', c, win('n', A)); b.wall('x', D, -A - .15, A + .15, 0, H - .3, 'panel', c, win('s', A)); b.wall('z', -A, -D + .15, D - .15, 0, H - .3, 'panel', c, win('w', D)); b.wall('z', A, -D + .15, D - .15, 0, H - .3, 'panel', c, win('e', D))
    wood(b, A, D, doors, 0)
    // Inside it is lighter than the hull: between the windows, and above them.
    const all = { n: win('n', A), s: win('s', A), w: win('w', D), e: win('e', D) }
    lining(b, A, D, all, 'panel', '#d5ccb4', .97, 2.14, .085); lining(b, A, D, {}, 'panel', '#d5ccb4', 2.34, H - .3, .085); lining(b, A, D, doors, 'panel', '#d5ccb4', 2.14, 2.34, .085)
    furnish(b, -A + .2, -D + .2, A - .2, D - .2, 0, pick(r, ['mess', 'wait', 'control']))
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
