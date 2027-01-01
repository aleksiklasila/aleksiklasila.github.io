// A small building at night, with the dead all around it. At first there is only
// the ground floor. Something breaks up the way into the cellar, or down from
// the attic, and later there is one more part. Outside one does not last.
import { Build } from './build.js'
import { Keep, between, pick, shuffle, TALL as H } from './keep.js'
import { furnish, cover, fir } from './props.js'

// floors: what is above and below, and when it opens. find: a gun that somebody
// left there, see rack.js: which, in what part, and how it is told.
export const HOUSES = {
  cottage: { name: 'Farmhouse', make: house, floors: r => r() < .6 ? [[-1, 10], [1, 15]] : [[1, 10], [-1, 15]], find: ['barb', o => o.at[1] > 1, 'in the attic, left by a hunter'] },
  cellars: { name: 'House with two cellars', make: house, floors: () => [[-1, 10], [-2, 15]] },
  manor: { name: 'Old manor', make: house, floors: () => [[1, 10], [2, 15]], find: ['urchin', o => o.from === 15, 'in the attic'] },
  church: { name: 'Church', make: church }
}
const WALLS = [['planks', '#7d7568', '#57504a'], ['brick', '#86706a', '#4d4542'], ['planks', '#727b79', '#48504f'], ['concrete', '#989286', '#565049']]
const KINDS = ['kitchen', 'living', 'bedroom', 'study', 'living', 'office', 'mess', 'shop']

export function shelter(r, q, kind) {
  return HOUSES[kind].make(r, q, HOUSES[kind])
}

// Glass and doors in the walls of one floor. sides: [face, along, at, from, to].
function openings(k, r, sides, y, n, doors, o) {
  const { b } = k, out = {}
  for (const [f, , , a, c] of sides) out[f] = []
  const put = (s, wide, door) => {
    for (let i = 0; i < 24; i++) {
      const [f, along, at, a, c] = s, u = Math.round(between(r, a + 1.1, c - 1.1 - wide) * 4) / 4, m = u + wide / 2, d = f === 's' || f === 'e' ? -1 : 1
      if (out[f].some(g => u < g[1] + 1 && u + wide > g[0] - 1)) continue
      const p = v => along === 'x' ? [m, at + d * v] : [at + d * v, m], [x, z] = p(.95), [ox, oz] = p(-1)
      if (!b.free(x - .7, z - .7, x + .7, z + .7, y, y + 2, 0)) continue
      out[f].push(door ? [u, u + wide, 0, 2.4] : [u, u + wide, .95, 2.15])
      b.take(x - .8, z - .8, x + .8, z + .8, y, y + 2, 'way')
      if (!door) {
        let gate
        const late = o.boards?.()
        if (late) gate = k.boards(along, at, u, u + wide, y + .95, y + 2.15, late).id
        const low = y > .5 ? 0 : y
        k.vault([ox, low, oz], [x, y, z], y > .5 ? [[ox, y + .9, oz], [p(0)[0], y + 1, p(0)[1]]] : [[p(0)[0], y + .95, p(0)[1]]], { gate, time: y > .5 ? 1.6 + y * .3 : 1 })
      } else {
        // A lamp over the door, so one sees who stands in it, and where to hold it from.
        if (y > -.5 && y < .5) { const [lx, lz] = p(-.45); b.lamp(lx, 2.95, lz, .8) }
        const [hx, hz] = p(3.6); k.hold(hx, y, hz)
      }
      if (door && y < .5) b.take(ox - 1, oz - 1, ox + 1, oz + 1, 0, 2.4, 'way')
      return true
    }
    return false
  }
  const l = shuffle(r, sides)
  let left = 0
  for (let i = 0; i < doors; i++) if (!put(l[i % l.length], 1.7, true)) left++
  for (let i = 0; i < n + left; i++) put(l[(i + doors) % l.length], 1.5, false)
  return out
}

function walls(k, x1, z1, x2, z2, y1, y2, W, holes) {
  const { b } = k, t = .15
  b.wall('x', z1, x1 - t, x2 + t, y1, y2, W[0], W[1], holes.n || []); b.wall('x', z2, x1 - t, x2 + t, y1, y2, W[0], W[1], holes.s || [])
  b.wall('z', x1, z1 + t, z2 - t, y1, y2, W[0], W[1], holes.w || []); b.wall('z', x2, z1 + t, z2 - t, y1, y2, W[0], W[1], holes.e || [])
}

// The roof: only to be seen, over a flat one that is solid.
function roof(b, x1, z1, x2, z2, y, W, steep) {
  const along = x2 - x1 >= z2 - z1, w = along ? z2 - z1 : x2 - x1, top = w / 2 * steep, m = along ? (z1 + z2) / 2 : (x1 + x2) / 2, l = (along ? x2 - x1 : z2 - z1) + 1.2, c = along ? (x1 + x2) / 2 : (z1 + z2) / 2
  b.box(x1 - .15, y, z1 - .15, x2 + .15, y + .25, z2 + .15, 'planks', '#6f5a45')
  for (const s of [-1, 1]) {
    const e = m + s * (w / 2 + .6), low = y - .35
    along ? b.beam(c, low, e, c, y + top + .1, m, l, W[2], .18, 'planks') : b.beam(e, low, c, m, y + top + .1, c, l, W[2], .18, 'planks')
  }
  for (let i = 0, n = 7; i < n; i++) { const a = y + .25 + (top - .4) * i / n, u = w / 2 * (1 - (i + .6) / n); for (const p of along ? [x1, x2] : [z1, z2]) along ? b.look(p - .12, a, m - u, p + .12, a + (top - .4) / n, m + u, W[0], W[1]) : b.look(m - u, a, p - .12, m + u, a + (top - .4) / n, p + .12, W[0], W[1]) }
  return y + top
}

// The ground, trees, a fence, and where they come from.
const EDGE = 27
// What the house stands in. floor and edge: the ground, and what is beyond it.
// trees: how many of the near and the far ones, l: what lies about, sky: a weather
// that only this has, more(at): what only this has. at(x, z, w): whether there is
// room, off the house and the ways.
// Patches of seven meters, some of them empty.
const patches = (q, empty) => { const l = Array.from({ length: 64 }, () => q() >= empty); return (x, z) => l[(Math.floor((x + EDGE) / 7) & 7) * 8 + (Math.floor((z + EDGE) / 7) & 7)] }
const LAND = {
  wood: { floor: ['dirt', '#7c8068'], edge: '#666c56', trees: [9, 70], l: [['car', 2], ['pallets', 2], ['crates', 1], ['barrels', 2], ['boulder', 3], ['tyres', 1]] },
  // They come through the corn, and one sees only that it moves.
  corn: { floor: ['dirt', '#857a5c'], edge: '#75704e', trees: [2, 26], l: [['cart', 3], ['barrels', 1], ['pallets', 2], ['car', 1]], more(k, at) {
    const { b } = k, { q } = b, inks = ['#b5b566', '#c6b765', '#a3ad60'], grows = patches(q, .24)
    for (let x = -EDGE + 1; x < EDGE; x += 1.35) for (let z = -EDGE + 1; z < EDGE; z += .8) {
      if (q() < .12 || !grows(x, z) || !at(x, z, 4.5)) continue
      const u = x + between(q, -.14, .14), v = z + between(q, -.14, .14), h = between(q, 1.7, 2.35), c = pick(q, inks)
      b.tube(u, 0, v, u + between(q, -.1, .1), h, v + between(q, -.1, .1), .035, 'cloth', c, { sides: 4, cap: false, r2: .015 })
      for (const [t, w] of [[.28, .42], [.5, .46], [.74, .34]]) b.tube(u + between(q, -.05, .05), h * t + .42, v + between(q, -.05, .05), u, h * t - .05, v, w, 'cloth', c, { sides: 10, cap: false, r2: .02, jag: .8 })
    }
    // Somebody stands in it, with arms spread.
    for (let i = 0, n = 0; i < 40 && n < 2; i++) {
      const x = between(q, -EDGE + 4, EDGE - 4), z = between(q, -EDGE + 4, EDGE - 4)
      if (!at(x, z, 6)) continue
      n++; b.tube(x, 0, z, x, 2.5, z, .05, 'planks', '#6b5a48', { sides: 6, solid: true }); b.beam(x - .85, 1.85, z, x + .85, 1.85, z, .07, '#6b5a48', .07, 'planks')
      b.look(x - .3, 1.15, z - .14, x + .3, 1.95, z + .14, 'cloth', '#5b4a42'); b.look(x - .75, 1.68, z - .1, x + .75, 1.94, z + .1, 'cloth', '#5b4a42'); b.tube(x, 2, z, x, 2.35, z, .17, 'cloth', '#a8946c', { sides: 8 }); b.tube(x, 2.33, z, x, 2.37, z, .34, 'cloth', '#3d342c', { sides: 10 }); b.tube(x, 2.37, z, x, 2.6, z, .17, 'cloth', '#3d342c', { sides: 8 })
    }
  } },
  // The ones who lie here do not stay there.
  graves: { floor: ['dirt', '#6f7566'], edge: '#5d6456', trees: [5, 50], bare: true, l: [['tomb', 4], ['boulder', 2], ['stones', 2]], more(k, at) {
    const { b } = k, { q } = b, lie = patches(q, .3)
    let n = 0
    for (let x = -EDGE + 3; x < EDGE - 2; x += 3.1) for (let z = -EDGE + 3; z < EDGE - 2; z += 3.7) {
      if (!lie(x, z) || q() < .15 || !at(x, z, 3) || !b.free(x - .6, z - .3, x + .6, z + 2.2)) continue
      const c = pick(q, ['#8f8f86', '#7f817a', '#9a968a']), h = between(q, .75, 1.15), w = between(q, .3, .42), t = q()
      if (t < .3) { b.box(x - .09, 0, z - .08, x + .09, h + .35, z + .08, 'concrete', c); b.look(x - .36, h - .1, z - .08, x + .36, h + .08, z + .08, 'concrete', c) } else { b.box(x - w, 0, z - .1, x + w, h, z + .1, 'concrete', c); if (t < .7) b.look(x - w * .7, h, z - .1, x + w * .7, h + .14, z + .1, 'concrete', c) }
      b.look(x - .48, 0, z + .2, x + .48, .1, z + 2, 'dirt', '#5f5342')
      b.take(x - .5, z - .2, x + .5, z + .2, 0, 1.2)
      if (n < 9 && q() < .4) { n++; k.rises(x, 0, z + 1.2, { from: 2 + n, near: 5 }) }
    }
  } },
  // Black water between dead trees.
  marsh: { floor: ['dirt', '#5f6a58'], edge: '#4d5848', trees: [12, 46], bare: true, sky: 'bog', l: [['boulder', 3], ['barrels', 1], ['pallets', 2], ['culvert', 1]], more(k, at) {
    const { b } = k, { q } = b
    for (let i = 0, n = 0; i < 90 && n < 22; i++) {
      const r = between(q, 1.4, 3.6), x = between(q, -EDGE + 2, EDGE - 2), z = between(q, -EDGE + 2, EDGE - 2)
      if (!at(x, z, r + 1.5)) continue
      n++; b.tube(x, -.01, z, x, .012 + n * .0008, z, r, 'dark', '#39453f', { sides: 18 })
      for (let j = 0; j < 12; j++) { const a = q() * 6.28, d = r * between(q, .88, 1.08), u = x + Math.cos(a) * d, v = z + Math.sin(a) * d, h = between(q, .6, 1.5); if (at(u, v, 1)) b.tube(u, 0, v, u + between(q, -.18, .18), h, v + between(q, -.18, .18), .022, 'cloth', pick(q, ['#77805a', '#666f4e']), { sides: 3, cap: false, r2: .005 }) }
    }
  } },
  // Where the cars of half the country ended up.
  scrap: { floor: ['dirt', '#7b7467'], edge: '#686358', trees: [1, 30], l: [['cars', 5], ['car', 5], ['cubes', 4], ['tyres', 3], ['skip', 2], ['container', 1], ['barrels', 2]], per: 62, most: 18 },
  snow: { floor: ['snow', '#dfe6ea'], edge: '#cfd8de', trees: [10, 70], white: true, sky: 'white', l: [['drift', 5], ['boulder', 2], ['car', 1], ['pallets', 1]], per: 90 }
}
function outside(k, x1, z1, x2, z2, more = []) {
  const { b } = k, { r, q } = b, name = pick(r, ['wood', 'corn', 'graves', 'marsh', 'scrap', 'snow']), o = LAND[name]
  const at = (x, z, w) => Math.abs(x) < EDGE - .6 && Math.abs(z) < EDGE - .6 && ![[x1, z1, x2, z2], ...more].some(h => x > h[0] - w && x < h[2] + w && z > h[1] - w && z < h[3] + w)
  if (o.sky) k.sky = o.sky
  k.land = name
  b.slab(-EDGE, -EDGE, EDGE, EDGE, 0, .4, ...o.floor, [[x1, z1, x2, z2], ...more])
  for (const s of [-1, 1]) { b.look(s * EDGE, -.6, -300, s * 300, -.05, 300, o.floor[0], o.edge, { far: true }); b.look(-EDGE, -.6, s * EDGE, EDGE, -.05, s * 300, o.floor[0], o.edge, { far: true }); b.box(s * EDGE - .2, 0, -EDGE, s * EDGE + .2, 9, EDGE, null, null, { shot: false }); b.box(-EDGE, 0, s * EDGE - .2, EDGE, 9, s * EDGE + .2, null, null, { shot: false }) }
  const far = 11.5
  for (let i = 0; i < 14; i++) {
    const s = i % 4, u = ((i >> 2) + between(r, .2, .8)) / 4, x = s < 2 ? x1 + (x2 - x1) * u : s === 2 ? x1 - far : x2 + far, z = s < 2 ? s ? z2 + far : z1 - far : z1 + (z2 - z1) * u
    k.hole(Math.max(-EDGE + 1.5, Math.min(EDGE - 1.5, x)), 0, Math.max(-EDGE + 1.5, Math.min(EDGE - 1.5, z)), { near: 7 })
  }
  // Those one gets close to are thicker, and bare as far up as one can reach.
  const inks = o.white ? ['#55715f', '#4c6a5c', '#5f7a66'] : ['#3c4f42', '#465a4c', '#38493f'], bark = '#5a4c40'
  const tree = (x, z, h, solid) => {
    if (o.bare) { bare(b, x, z, h * .8, solid); return }
    if (solid) b.tube(x, 0, z, x, h * .5, z, .2 + h * .012, 'planks', bark, { sides: 7, solid, cap: false })
    const n = solid ? 7 : Math.hypot(x, z) < EDGE * 1.5 ? 5 : 4, low = solid ? .3 : .12
    fir(b, x, z, h, n, { inks, bark, low })
    if (o.white) fir(b, x + .02, z + .02, h * 1.006 + .12, n, { inks: ['#eef3f7', '#e3ebf1'], bark, low })
  }
  for (let i = 0; i < o.trees[1]; i++) { const a = i / o.trees[1] * 4, s = a | 0, u = (a - s) * 2 - 1, d = EDGE + 1.5 + q() * 14, v = u * (EDGE + 12); tree(...[[v, d], [d, v], [v, -d], [-d, v]][s], 7 + q() * 6) }
  for (let i = 0, n = 0; i < o.trees[0] * 4 && n < o.trees[0]; i++) { const x = between(q, -EDGE + 3, EDGE - 3), z = between(q, -EDGE + 3, EDGE - 3); if (!at(x, z, 4) || !b.free(x - 1, z - 1, x + 1, z + 1)) continue; n++; tree(x, z, 8 + q() * 5, true); b.take(x - .5, z - .5, x + .5, z + .5, 0, 3) }
  for (const [a, c, d, e] of [[-EDGE + 1, -EDGE + 1, EDGE - 1, z1 - 2], [-EDGE + 1, z2 + 2, EDGE - 1, EDGE - 1]]) cover(b, a, c, d, e, { l: o.l, per: o.per || 130, gap: 2.2, most: o.most || 6, edge: false })
  o.more?.(k, at)
}

// A tree that is dead, and only its boughs are left.
function bare(b, x, z, h, solid) {
  let k = Math.abs(x * 12.9898 + z * 78.233) % 1
  const more = (p, q) => { k = (k * 97.31 + .137) % 1; return p + (q - p) * k }, c = ['#57504a', '#4b4641', '#615950'][k * 3 | 0], lx = more(-.08, .08) * h, lz = more(-.08, .08) * h
  if (solid) b.tube(x, 0, z, x, h * .4, z, .24, 'planks', c, { sides: 7, solid, cap: false, r2: .2 }); else b.tube(x, 0, z, x + lx * .4, h * .4, z + lz * .4, .22, 'planks', c, { sides: 6, cap: false, r2: .17 })
  const ox = solid ? 0 : lx * .4, oz = solid ? 0 : lz * .4
  b.tube(x + ox, h * .39, z + oz, x + lx, h, z + lz, .18, 'planks', c, { sides: 5, cap: false, r2: .03 })
  for (let i = 0; i < 6; i++) {
    const t = .42 + i * .085, s = (t - .39) / .61, u = x + ox + (lx - ox) * s, v = z + oz + (lz - oz) * s, a = i * 2.4 + more(0, 1), l = h * more(.2, .34) * (1.2 - s * .7), e = [u + Math.cos(a) * l, h * t + l * .55, v + Math.sin(a) * l]
    b.tube(u, h * t, v, ...e, .075, 'planks', c, { sides: 4, cap: false, r2: .03 })
    const w = a + more(-.9, .9); b.tube(...e, e[0] + Math.cos(w) * l * .6, e[1] + l * more(.1, .6), e[2] + Math.sin(w) * l * .6, .03, 'planks', c, { sides: 4, cap: false, r2: .008 })
  }
}

// The walls of a cellar, with holes that were dug from outside.
function cellar(k, r, x1, z1, x2, z2, open, sides, y = -H) {
  const { b } = k, cut = {}, all = shuffle(r, sides), want = 3 + (r() * 2 | 0)
  let got = 0
  for (let i = 0; i < 40 && got < want; i++) {
    const [s, along, at, u, v] = all[i % all.length], m = Math.round(between(r, u + 1.3, v - 1.3) * 4) / 4, x = along === 'x' ? m : at, z = along === 'x' ? at : m, d = s === 's' || s === 'e' ? -1 : 1, ix = along === 'x' ? x : x + d, iz = along === 'x' ? z + d : z
    if ((cut[s] || []).some(g => m - .9 < g[1] + 1 && m + .9 > g[0] - 1) || !b.free(ix - .85, iz - .85, ix + .85, iz + .85, y, y + 2, 0)) continue
    ;(cut[s] ??= []).push([m - .9, m + .9, 0, 2.2]); k.burrow(x, z, s, y, { from: open }, { h: 2.2 }); got++
  }
  walls(k, x1, z1, x2, z2, y, y + H - .3, ['concrete', '#908d86'], cut)
}

// Lamps, furniture, and pillars of one floor of the house.
function rooms(k, parts, y, names, h, dim = 1) {
  const { b } = k
  parts.forEach(([x1, z1, x2, z2], i) => {
    furnish(b, x1 + .2, z1 + .2, x2 - .2, z2 - .2, y, names[i % names.length])
    // Few of the lamps still burn, and weakly: corners stay dark.
    const long = x2 - x1 > z2 - z1, n = Math.max(1, Math.round(Math.max(x2 - x1, z2 - z1) / 6.5))
    const lit = b.q() * n | 0
    for (let j = 0; j < n; j++) { const t = (j + .5) / n; b.lamp(long ? x1 + (x2 - x1) * t : (x1 + x2) / 2, y + h - .02, long ? (z1 + z2) / 2 : z1 + (z2 - z1) * t, (j === lit ? .5 : .1) * dim) }
  })
}

function house(r, q, o) {
  const b = Object.assign(new Build(r, q), { bar: '#5e4a3a' }), k = new Keep(b), W = pick(r, WALLS), X = 8.2 + (r() * 3 | 0), Z = 5.2 + (r() * 3 | 0), floors = o.floors(r), small = between(r, 5.4, 6.6), p = X - small
  const fx = r() < .5 ? -1 : 1, fz = r() < .5 ? -1 : 1, turn = r() < .4
  const make = () => b.turned(fx, fz, () => {
    // Two places for stairs: along the back of the large room, and along the
    // outer wall of the small one.
    const len = Math.round(H / .25) * .36, a = r() < .5, dirA = r() < .5 ? 'e' : 'w', dirB = r() < .5 ? 'n' : 's', wide = 1.9
    const ax = between(r, -X + 1.8, p - 1.8 - len), bz = between(r, -Z + 1.7, Z - 1.7 - len)
    const flights = floors.map(([f, open], i) => {
      const y1 = f > 0 ? (f - 1) * H : f * H, slot = (i === 0) === a
      return slot ? { f, y1, args: [dirA === 'e' ? ax : ax + len, -Z + 1.2, dirA, y1, y1 + H, wide, open], text: open } : { f, y1, args: [X - 1.2, dirB === 's' ? bz : bz + len, dirB, y1, y1 + H, wide, open], text: open }
    })
    const holes = {}
    for (const g of flights) holes[g.y1 + H] = k.flight(...g.args)
    const levels = [0, ...floors.map(f => f[0])].sort((m, n) => m - n), names = shuffle(r, KINDS)
    for (const f of levels) {
      const y = f * H, open = f ? floors.find(g => g[0] === f)[1] : 0, under = f < 0, top = f === levels.at(-1), h = top && f > 0 ? 2.9 : H - .3
      b.slab(-X, -Z, X, Z, y, .3, under ? 'concrete' : 'planks', under ? '#8d8b84' : pick(q, ['#756b5e', '#6d6459', '#7d7365']), holes[y] ? [holes[y]] : [])
      // Between the rooms: a wall with two ways through, or none at all, so that
      // one can run in a circle.
      const doors = [], n = 2
      for (let i = 0; i < 40 && doors.length < n; i++) { const w = between(r, 1.6, 2.4), z = between(r, -Z + 2.6, Z - .6 - w); if (doors.every(d => z > d[1] + 1 || z + w < d[0] - 1)) { doors.push([z, z + w, 0, 2.4]); b.take(p - 1.1, z, p + 1.1, z + w, y, y + 2.4, 'way') } }
      const open_ = f && r() < .3
      if (!open_) b.wall('z', p, -Z + .15, Z - .15, y, y + h, under ? 'brick' : 'planks', under ? '#8a7a70' : '#8f8878', doors, .2)
      else for (const z of [-Z * .35, Z * .4]) b.box(p - .18, y, z - .18, p + .18, y + h, z + .18, 'planks', '#6d5943')
      // The large room may be two, one behind the other, with two ways through as well.
      const parts = [[-X, -Z, p, Z], [p, -Z, X, Z]], s = Math.round(between(r, -Z + 5, Z - 4.2) * 2) / 2
      if (!open_ && r() < .45 && doors.every(d => s < d[0] - .4 || s > d[1] + .4)) {
        const through = []
        for (let i = 0; i < 40 && through.length < 2; i++) { const w = between(r, 1.7, 2.4), x = between(r, -X + .7, p - .7 - w); if (through.every(d => x > d[1] + 2 || x + w < d[0] - 2)) through.push([x, x + w, 0, 2.4]) }
        for (const [a, c] of through) b.take(a, s - 1.1, c, s + 1.1, y, y + 2.4, 'way')
        b.wall('x', s, -X + .15, p - .1, y, y + h, under ? 'brick' : 'planks', under ? '#8a7a70' : '#8f8878', through, .2)
        parts.splice(0, 1, [-X, -Z, p, s], [-X, s, p, Z])
      }
      const sides = [['n', 'x', -Z, -X, p], ['s', 'x', Z, -X, p], ['s', 'x', Z, p, X], ['w', 'z', -X, -Z, Z], ['e', 'z', X, -Z, Z], ['n', 'x', -Z, p, X]]
      if (under) {
        cellar(k, r, -X, -Z, X, Z, open, sides, y)
      } else {
        const cut = openings(k, r, sides, y, f ? 4 + (r() * 2 | 0) : 5 + (r() * 3 | 0), f ? 0 : 2 + (r() < .35), { boards: () => f ? 0 : r() < .45 ? 3 + (r() * 5 | 0) : 0 })
        walls(k, -X, -Z, X, Z, y, y + (top ? h : H), W, cut)
      }
      if (f) k.region(-X - .6, -Z - .6, X + .6, Z + .6, y - .7, y + H - .7, { from: open }, [(p - X) / 2, y, .8]); else k.region(-X - .9, -Z - .9, X + .9, Z + .9, -.7, H - .7, {}, [(p - X) / 2, 0, .8])
      rooms(k, parts, y, under ? ['store', 'power', 'pumps'] : [3, 4, 5].map(i => names[(f + i) % 8]), h, under ? .95 : 1)
    }
    const hi = levels.at(-1), y = hi * H + (hi > 0 ? 2.9 : H)
    if (hi <= 0) b.box(-X, H - .3, -Z, X, H, Z, 'planks', '#6b6255')
    const peak = roof(b, -X, -Z, X, Z, y, W, between(r, .5, .85))
    if (r() < .8) b.box(p - 1.4, y, -Z + 1, p - .4, peak + .9, -Z + 2, 'brick', '#8d6a58')
    outside(k, -X, -Z, X, Z)
  })
  turn ? b.across(make) : make()
  return done(k, { levels: [...new Set([...floors.map(f => f[0] * H), 0])].sort((a, c) => a - c), foes: [...shuffle(r, ['hound', 'gasser', pick(r, ['hulk', 'hulk'])]), 'boss'], cast: { army: .85, pests: ['rats'], boss: 'boss', mix: { rats: .16 } }, boss: pick(r, ['The Butcher', 'The Farmer', 'The Widower']) })
}

// One high room with a gallery to jump down from, a crypt, and a side room.
function church(r, q) {
  const b = Object.assign(new Build(r, q), { bar: '#5e4a3a' }), k = new Keep(b), W = pick(r, [['brick', '#857c72', '#54504e'], ['concrete', '#b7b2a4', '#5a4f48'], ['planks', '#a7a49a', '#4c5558']])
  const X = 9.2 + (r() * 3 | 0), Z = 6.2 + (r() * 2 | 0), first = r() < .6, crypt = first ? 10 : 15, side = first ? 15 : 10, top = 7.2, len = Math.round(H / .25) * .36
  const fx = r() < .5 ? -1 : 1, fz = r() < .5 ? -1 : 1, turn = r() < .4
  const make = () => b.turned(fx, fz, () => {
    // Down into the crypt along one long side.
    const cx = between(r, -X + 4.6, X - 2 - len), dir = r() < .5 ? 'e' : 'w', hole = k.flight(dir === 'e' ? cx : cx + len, -Z + 1.2, dir, -H, 0, 1.9, crypt)
    b.slab(-X, -Z, X, Z, 0, .3, 'concrete', pick(q, ['#8a857b', '#7f7972']), [hole])
    // The gallery: over one end and along the other side, and the stair at its end.
    const deep = between(r, 3, 4.2), wide = between(r, 2.5, 3.1), gx = between(r, -X + deep + 2.5, X - 2.2 - len), z = Z - wide
    k.b.stairs(gx + len, Z - 1.2, 'w', 0, H, 1.9, 'planks', '#a5835c')
    b.box(gx, 0, Z - 2.1, gx + len * .5, 1.35, Z - .3, 'planks', '#8d7250')
    b.take(gx - 1.5, Z - 2.1, gx + len + 1.7, Z, 0, H + 2, 'way')
    b.box(-X, H - .3, -Z, -X + deep, H, Z, 'planks', '#6b6255'); b.box(-X + deep, H - .3, z, gx, H, Z, 'planks', '#6b6255')
    b.rail(-X + deep, -Z + .2, -X + deep, z, H, '#7a5a3c'); b.rail(-X + deep, z, gx, z, H, '#7a5a3c')
    for (const u of [-X + deep - .2, (gx - X + deep) / 2, gx - .3]) b.box(u - .16, 0, z - .16, u + .16, H - .3, z + .16, 'planks', '#6d5943')
    b.box(-X + deep - .36, 0, -Z * .35, -X + deep - .04, H - .3, -Z * .35 + .32, 'planks', '#6d5943')
    // The side room, behind boards.
    const depth = between(r, 5, 6.5), w1 = between(r, -Z, -1), w2 = Math.min(Z, w1 + between(r, 7, 9)), dz = between(r, w1 + 1, w2 - 3), door = [dz, dz + 1.9, 0, 2.4]
    b.take(X - 1.3, dz, X + 1.3, dz + 1.9, 0, 2.4, 'way')
    k.boards('z', X, dz, dz + 1.9, 0, 2.4, side)
    b.slab(X + .15, w1, X + depth, w2, 0, .3, 'planks', '#9b8168')
    // The nave, with windows below, and some up on the gallery.
    const low = openings(k, r, [['n', 'x', -Z, -X, X], ['s', 'x', Z, -X, gx - 1], ['w', 'z', -X, -Z, Z]], 0, 4 + (r() * 3 | 0), 2, { boards: () => r() < .45 ? 3 + (r() * 5 | 0) : 0 })
    const high = openings(k, r, [['s', 'x', Z, -X, gx - 1.5], ['w', 'z', -X, -Z, Z]], H, 2 + (r() * 2 | 0), 0, { boards: () => 4 + (r() * 4 | 0) })
    walls(k, -X, -Z, X, Z, 0, H, W, { ...low, e: [door] }); walls(k, -X, -Z, X, Z, H, top, W, high)
    // Coloured panes between lead, with a stone frame.
    for (let u = -X + 2.4; u < X - 1; u += 3.6) {
      b.look(u - .6, H + .5, -Z - .19, u + .6, H + 3.15, -Z + .19, 'concrete', '#6f6a62'); b.look(u - .47, H + .65, -Z - .21, u + .47, H + 3, -Z + .21, 'dark', '#1d2022')
      const l = shuffle(q, ['#7a3a44', '#3f6480', '#9a7434', '#4a6e52'])
      for (let i = 0; i < 5; i++) for (const k of [0, 1]) b.look(u - .43 + k * .44, H + .69 + i * .46, -Z - .23, u - .01 + k * .44, H + 1.11 + i * .46, -Z + .23, 'paint', l[(i + k * 2 + (i === 2 ? 1 : 0)) % 4])
    }
    const r2 = { e: [], n: [], s: [] }, more = openings(k, r, [['e', 'z', X + depth, w1, w2], ['s', 'x', w2, X + .2, X + depth], ['n', 'x', w1, X + .2, X + depth]], 0, 2 + (r() < .5), 0, {})
    b.wall('x', w1, X + .15, X + depth + .15, 0, H, W[0], W[1], more.n || r2.n); b.wall('x', w2, X + .15, X + depth + .15, 0, H, W[0], W[1], more.s || r2.s); b.wall('z', X + depth, w1 + .15, w2 - .15, 0, H, W[0], W[1], more.e || r2.e)
    b.box(X + .15, H, w1 - .3, X + depth + .3, H + .3, w2 + .3, 'planks', W[2])
    furnish(b, X + .4, w1 + .3, X + depth - .3, w2 - .3, 0, pick(r, KINDS)); b.lamp(X + depth / 2, H - .02, (w1 + w2) / 2, .55)
    // Pews, an altar, candles.
    b.box(X - 2.6, 0, -1.1 + (dz < 1 ? 3 : -1.5), X - 1.6, 1.05, 1.1 + (dz < 1 ? 3 : -1.5), 'planks', '#b8a888')
    cover(b, -X + 1, -Z + .4, X - 3, Z - 2.4, { l: [['seats', 6], ['bench', 1], ['crates', 1]], per: 15, gap: 1.5, most: 8 })
    for (const u of [-X * .6, 0, X * .6]) b.lamp(u, top - 1.2, -.5, u ? .2 : .6)
    b.lamp(-X + deep / 2, H - .32, 0, .35); b.lamp((gx - X) / 2, H - .32, Z - 1.3, .4)
    k.region(-X - .9, -Z - .9, X + .5, Z + .9, -.7, top + 2, {}, [1, 0, 0]); k.region(X - .5, w1 - .9, X + depth + .9, w2 + .9, -.7, H, { from: side }, [X + depth / 2, 0, (w1 + w2) / 2])
    // The crypt, with pillars.
    b.slab(-X, -Z, X, Z, -H, .3, 'concrete', '#85827a')
    cellar(k, r, -X, -Z, X, Z, crypt, [['n', 'x', -Z, -X, X], ['s', 'x', Z, -X, X], ['w', 'z', -X, -Z, Z], ['e', 'z', X, -Z, Z]])
    for (const u of [-X * .45, X * .1, X * .6]) for (const v of [-Z * .2, Z * .45]) if (b.free(u - .4, v - .4, u + .4, v + .4, -H, -.3, .6)) { b.box(u - .3, -H, v - .3, u + .3, -.3, v + .3, 'brick', '#8f8578'); b.take(u - .3, v - .3, u + .3, v + .3, -H, -.3) }
    rooms(k, [[-X, -Z, 0, Z], [0, -Z, X, Z]], -H, ['crypt'], H - .3, .95)
    k.region(-X - .6, -Z - .6, X + .6, Z + .6, -H - .7, -.7, { from: crypt }, [0, -H, 1])
    const peak = roof(b, -X, -Z, X, Z, top, W, between(r, .7, 1))
    // The tower.
    const tz = between(r, -2, 2); b.look(-X - 3.4, 0, tz - 1.8, -X - .2, 4, tz + 1.8, W[0], W[1]); b.look(-X - 3.4, 4, tz - 1.8, -X - .2, peak + 2, tz + 1.8, W[0], W[1]); b.tube(-X - 1.8, peak + 2, tz, -X - 1.8, peak + 7, tz, 2.5, 'planks', W[2], { sides: 4, r2: .05 })
    b.box(-X - 3.4, 0, tz - 1.8, -X - .2, 5, tz + 1.8)
    outside(k, -X, -Z, X, Z, [[X, w1, X + depth, w2]])
  })
  turn ? b.across(make) : make()
  return done(k, { levels: [-H, 0, H], foes: [...shuffle(r, ['hound', 'hulk', pick(r, ['gasser', 'gasser'])]), 'boss'], cast: { army: .7, pests: ['rats'], boss: 'boss' }, boss: pick(r, ['The Sexton', 'The Bishop']) })
}

function done(k, more) {
  const { b } = k
  return { b, ...k.parts, sky: k.sky, land: k.land, plan: {}, sea: -30, drowned: -20, long: EDGE, wide: EDGE, ends: 'Help is here', middle: { name: 'House', x: 6, z: 6 }, much: .66, warn: 'Get back inside!', ...more }
}
