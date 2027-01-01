// A small building at night, with the dead all around it. At first there is only
// the ground floor. Something breaks up the way into the cellar, or down from
// the attic, and later there is one more part. Outside one does not last.
import { Build } from './build.js'
import { Keep, between, pick, shuffle, TALL as H } from './keep.js'
import { furnish, cover, fir, PROPS } from './props.js'

// floors: what is above and below, and when it opens. find: a gun that somebody
// left there, see rack.js: which, in what part, and how it is told.
export const HOUSES = {
  cottage: { name: 'Farmhouse', make: house, floors: r => r() < .6 ? [[-1, 10], [1, 15]] : [[1, 10], [-1, 15]], find: ['barb', o => o.at[1] > 1, 'in the attic, left by a hunter'] },
  cellars: { name: 'House with two cellars', make: house, floors: () => [[-1, 10], [-2, 15]] },
  manor: { name: 'Old manor', make: house, floors: () => [[1, 10], [2, 15]], find: ['urchin', o => o.from === 15, 'in the attic'] },
  church: { name: 'Church', make: church },
  barn: { name: 'Old barn', make: barn }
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
    b.take(x - 1, z - 1, x + 1, z + 1, 0, 2, 'way')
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

// How a floor is divided. Each gives walls: [along, at, from, to, doorways], and
// the rooms between them. p: where the small side begins. Where a stair is in the
// way a wall ends, and one can pass there.
export const PLANS = {
  // One large and one small, and the large one may be two.
  two(r, X, Z, p) {
    const w = [['z', p, -Z, Z, 2]], s = half(r, -Z + 5, Z - 4.2)
    if (r() < .5) return { w, l: [[-X, -Z, p, Z], [p, -Z, X, Z]] }
    return { w: [...w, ['x', s, -X, p, 2]], l: [[-X, -Z, p, s], [-X, s, p, Z], [p, -Z, X, Z]] }
  },
  // A corridor through the middle, with doors on both sides.
  hall(r, X, Z) {
    if (Z < 5.7) return null
    const a = half(r, -Z + 4, -Z + 4.6), c = a + between(r, 2.1, 2.5), u = half(r, -X * .4, X * .4), v = half(r, -X * .4, X * .4)
    return { w: [['x', a, -X, X, 3], ['x', c, -X, X, 3], ['z', u, -Z, a, 1], ['z', v, c, Z, 1]], l: [[-X, -Z, u, a], [u, -Z, X, a], [-X, c, v, Z], [v, c, X, Z], [-X, a, X, c]], bare: 1 }
  },
  // Four rooms, each with a way into the next.
  four(r, X, Z) {
    const u = half(r, -X * .25, X * .25), a = half(r, -Z * .05, Z * .3), c = half(r, -Z * .25, Z * .3)
    return { w: [['z', u, -Z, Z, 2], ['x', a, -X, u, 1], ['x', c, u, X, 1]], l: [[-X, -Z, u, a], [-X, a, u, Z], [u, -Z, X, c], [u, c, X, Z]] }
  },
  // One after the other.
  row(r, X, Z) {
    if (X < 9) return null
    const u = half(r, -X * .42, -X * .22), v = half(r, X * .2, X * .4)
    return { w: [['z', u, -Z, Z, 2], ['z', v, -Z, Z, 2]], l: [[-X, -Z, u, Z], [u, -Z, v, Z], [v, -Z, X, Z]] }
  },
  // A small one in the middle, and one can run all around it.
  core(r, X, Z) {
    const u = half(r, -X * .3, 0) - 1.5, a = half(r, -Z + 3.9, -Z + 4.4), c = Math.min(a + between(r, 3.4, 4.6), Z - 2), v = u + between(r, 3.6, 5)
    return { w: [['z', u, a, c, 1], ['z', v, a, c, 1], ['x', a, u, v, 0], ['x', c, u, v, 0]], l: [[u, a, v, c], [-X, -Z, u, Z], [v, -Z, X, Z]] }
  },
  // All of it is one, with a chimney in the middle and posts.
  open(r, X, Z) { return { w: [], l: [[-X, -Z, 0, Z], [0, -Z, X, Z]], posts: true } },
  // Only a corner is closed off.
  corner(r, X, Z) {
    const u = half(r, -X + 4.4, -X * .2), a = half(r, -Z * .1, Z - 4)
    return { w: [['z', u, a, Z, 1], ['x', a, -X, u, 1]], l: [[-X, a, u, Z], [-X, -Z, u, a], [u, -Z, X, Z]] }
  }
}
const half = (r, a, c) => Math.round(between(r, a, Math.max(a, c)) * 2) / 2

// Puts the walls of a plan up. Returns the rooms, or nothing if it does not fit.
export function divide(k, r, plan, y, h, X, Z, [m, c]) {
  const { b } = k, free = (w, a, e, d) => w[0] === 'x' ? b.free(a, w[1] - d, e, w[1] + d, y + .1, y + 2) : b.free(w[1] - d, a, w[1] + d, e, y + .1, y + 2)
  const all = plan.w.map(w => {
    // What of it stands, between what has to stay open.
    const l = []
    for (let t = w[2]; t < w[3] - .24; t += .25) { const e = Math.min(w[3], t + .25); if (!free(w, t, e, .2)) continue; const o = l.at(-1); if (o && t - o[1] < .01) o[1] = e; else l.push([t, e]) }
    return { w, l: l.filter(([a, e]) => e - a > .9), doors: [] }
  })
  const junction = (w, u) => plan.w.some(o => o !== w && o[0] !== w[0] && Math.abs(o[1] - u) < .45 && w[1] > o[2] - .3 && w[1] < o[3] + .3)
  for (const o of all) for (let i = 0; i < 80 && o.doors.length < o.w[4]; i++) {
    const [a, e] = pick(r, o.l.length ? o.l : [[0, 0]]), wide = between(r, 1.6, 2.2), u = between(r, a + .5, e - .5 - wide)
    if (e - a < wide + 1 || junction(o.w, u) || junction(o.w, u + wide) || junction(o.w, u + wide / 2) || o.doors.some(d => u < d[1] + 1.2 && u + wide > d[0] - 1.2) || !free(o.w, u, u + wide, 1.1)) continue
    o.doors.push([u, u + wide, 0, 2.4])
  }
  if (all.some(o => o.w[4] && !o.doors.length)) return null
  for (const { w, l, doors } of all) {
    for (const [a, e] of l) { b.wall(w[0], w[1], Math.max(a, w[0] === 'x' ? -X + .15 : -Z + .15), Math.min(e, w[0] === 'x' ? X - .15 : Z - .15), y, y + h, m, c, doors.filter(d => d[0] > a && d[1] < e), .2); w[0] === 'x' ? b.take(a, w[1] - .15, e, w[1] + .15, y, y + 2.4, 'way') : b.take(w[1] - .15, a, w[1] + .15, e, y, y + 2.4, 'way') }
    for (const [a, e] of doors) w[0] === 'x' ? b.take(a, w[1] - 1.1, e, w[1] + 1.1, y, y + 2.4, 'way') : b.take(w[1] - 1.1, a, w[1] + 1.1, e, y, y + 2.4, 'way')
  }
  if (plan.posts) {
    const u = between(r, -1.5, 1.5), v = between(r, 0, 1)
    if (b.free(u - 1, v - .7, u + 1, v + .7, y, y + 2)) { b.box(u - .8, y, v - .5, u + .8, y + h, v + .5, 'brick', '#8a6a5a'); for (const s of [-1, 1]) { b.look(u - .5, y + .1, v + s * .52 - .02, u + .5, y + .95, v + s * .52 + .02, 'dark', '#14110f'); b.look(u - .7, y + 1.15, v + s * .6 - .12, u + .7, y + 1.25, v + s * .6 + .12, 'planks', '#5f4936') } b.lamp(u, y + .5, v + .75, .35); b.take(u - .8, v - .5, u + .8, v + .5, y, y + h) }
    for (const x of [-X * .55, X * .55]) for (const z of [-Z * .25, Z * .4]) if (b.free(x - .2, z - .2, x + .2, z + .2, y, y + 2)) { b.box(x - .16, y, z - .16, x + .16, y + h, z + .16, 'planks', '#6d5943'); b.take(x - .2, z - .2, x + .2, z + .2, y, y + h) }
  }
  return plan.l
}

// What was built on to the house later. It lies behind boards, or is open from
// the start. s: on the long side, or else at the end.
const WINGS = {
  garage: { wall: ['concrete', '#8d8a82'], floor: ['concrete', '#85827a'], name: ['shop'], car: true, windows: 1, doors: 1 },
  garden: { wall: ['planks', '#8f968c'], floor: ['concrete', '#8c897e'], name: ['store', 'living'], windows: 5, doors: 0 },
  shed: { wall: ['planks', '#6f6253'], floor: ['planks', '#756b5e'], name: ['store', 'shop', 'kitchen'], windows: 2, doors: 1 },
  porch: { porch: true }
}
function wing(k, r, X, Z, W, p) {
  const { b } = k, { q } = b, key = pick(r, Object.keys(WINGS)), o = WINGS[key], s = r() < .55, A = s ? X : Z, D = o.porch ? between(r, 2.6, 3.4) : between(r, 5, 6.4), len = Math.min(2 * A - 1, o.porch ? between(r, 8, 14) : between(r, 6.4, 9)), a = between(r, -A + .4, A - .4 - len), e = a + len, B = s ? Z : -X, d = s ? 1 : -1, top = 2.95
  const on = (u1, v1, u2, v2) => s ? [u1, B + v1, u2, B + v2] : [B - v2, u1, B - v1, u2], rect = on(a, 0, e, D), from = o.porch ? 0 : pick(r, [0, 3, 6, 8]), at = (u, v) => s ? [u, B + v] : [B - v, u]
  const box = (u1, y1, v1, u2, y2, v2, ...m) => { const [x1, z1, x2, z2] = on(u1, v1, u2, v2); b.box(x1, y1, z1, x2, y2, z2, ...m) }
  const [fx1, fz1, fx2, fz2] = on(a - .1, .15, e + .1, D + .1); b.slab(fx1, fz1, fx2, fz2, 0, .3, ...o.floor || ['planks', '#7d6c56'])
  k.wing = key + from
  // Its roof leans on the house.
  box(a - .2, top, .15, e + .2, top + .12, D + .2, 'planks', '#6f5a45')
  const [mx, mz] = at((a + e) / 2, D + .5), [nx, nz] = at((a + e) / 2, 0); b.beam(mx, top + .05, mz, nx, H - .05, nz, len + .8, W[2], .12, 'planks')
  const cut = [], out = { rect, side: s ? 's' : 'w', a, e, high: 1, low: !o.porch, cut }
  if (o.porch) {
    for (let i = 0, n = Math.round(len / 3); i <= n; i++) box(a + len * i / n - .09, 0, D - .2, a + len * i / n + .09, top, D - .02, 'planks', '#6d5943')
    const g = between(r, a + .4, e - 2.6), rail = (u1, u2) => { if (u2 - u1 > .5) { const [x1, z1, x2, z2] = on(u1, D - .11, u2, D - .11); b.rail(s ? x1 : x2, z1, s ? x2 : x1, z2, 0, '#6b5a48') } }
    rail(a, g); rail(g + 2.2, e)
    const l = on((a + e) / 2, D / 2, (a + e) / 2, D / 2); b.lamp(l[0], top - .05, l[1], .3)
    furnishAlong(b, q, on, a, e, D)
  } else {
    // One way in, or two when it is wide.
    const n = len > 7.4 ? 2 : 1, w = 1.9
    for (let i = 0; i < 60 && cut.length < n; i++) {
      const u = between(r, a + .8, e - .8 - w), [x1, z1, x2, z2] = on(u, -1.3, u + w, 1.4)
      if (cut.some(g => u < g[1] + 1.6 && u + w > g[0] - 1.6) || !b.free(x1, z1, x2, z2, 0, 2.2) || s && Math.abs(u + w / 2 - p) < 2) continue
      cut.push([u, u + w, 0, 2.4]); b.take(x1, z1, x2, z2, 0, 2.4, 'way')
      if (from) k.boards(s ? 'x' : 'z', B, u, u + w, 0, 2.4, from)
    }
    const t = top, far = B + d * D, sides = s ? [['s', 'x', far, a, e], ['w', 'z', a, B, far], ['e', 'z', e, B, far]] : [['w', 'z', far, a, e], ['n', 'x', a, far, B], ['s', 'x', e, far, B]]
    const holes = openings(k, r, sides, 0, o.windows, o.doors, { boards: () => r() < .3 ? 3 + (r() * 5 | 0) : 0 })
    for (const [f, along, v, c1, c2] of sides) b.wall(along, v, c1 + (along === (s ? 'x' : 'z') ? -.15 : .15), c2 + (along === (s ? 'x' : 'z') ? .15 : -.15), 0, t, ...o.wall, holes[f] || [])
    const [x1, z1, x2, z2] = on(a + .3, .4, e - .3, D - .3)
    if (o.car) { const t = !s, [cx, cz] = at((a + e) / 2, D * .55); const [l, w, h, draw] = PROPS.car, hw = (t ? w : l) / 2, hd = (t ? l : w) / 2; if (b.free(cx - hw, cz - hd, cx + hw, cz + hd, .1, h, .9)) { draw(b, q, cx, 0, cz, t); b.take(cx - hw, cz - hd, cx + hw, cz + hd, 0, h) } }
    furnish(b, x1, z1, x2, z2, 0, pick(q, o.name))
    const [lx, lz] = at((a + e) / 2, D / 2); b.lamp(lx, t - .02, lz, .45)
  }
  const [r1, r2, r3, r4] = on(a - .9, .5, e + .9, D + .9), c = at((a + e) / 2, D / 2)
  out.region = () => k.region(r1, r2, r3, r4, -.7, H - .1, from ? { from } : {}, [c[0], 0, c[1]])
  return out
}
// A bench and barrels at the wall of a porch.
function furnishAlong(b, q, on, a, e, D) {
  for (let i = 0, n = 0; i < 20 && n < 2; i++) { const u = between(q, a + .6, e - 2.4), [x1, z1, x2, z2] = on(u, .3, u + 1.8, .85); if (!b.free(x1, z1, x2, z2, 0, 1, .5)) continue; n++; b.box(x1, .42, z1, x2, .5, z2, 'planks', '#8d7250'); b.box(x1, 0, z1, x2, .42, z2, 'planks', '#5f4f3d'); b.take(x1, z1, x2, z2, 0, 1) }
}

function house(r, q, o) {
  const shape = pick(r, [[8.2, 3, 5.2, 3], [8.2, 3, 5.2, 3], [10.4, 3, 5, 1.5], [7.6, 1.5, 6.8, 2]])
  const b = Object.assign(new Build(r, q), { bar: '#5e4a3a' }), k = new Keep(b), W = pick(r, WALLS), X = shape[0] + (r() * shape[1] | 0), Z = shape[2] + (r() * shape[3] | 0), floors = o.floors(r), small = between(r, 4.4, 7), p = X - small
  const fx = r() < .5 ? -1 : 1, fz = r() < .5 ? -1 : 1, turn = r() < .4
  const make = () => b.turned(fx, fz, () => {
    // Two places for stairs: along the back, and along the wall at the end.
    const len = Math.round(H / .25) * .36, a = r() < .5, dirA = r() < .5 ? 'e' : 'w', dirB = r() < .5 ? 'n' : 's', wide = 1.9
    const ax = between(r, -X + 1.8, p - 1.8 - len), bz = between(r, -Z + 1.7, Z - 1.7 - len)
    const flights = floors.map(([f, open], i) => {
      const y1 = f > 0 ? (f - 1) * H : f * H, slot = (i === 0) === a
      return slot ? { f, y1, args: [dirA === 'e' ? ax : ax + len, -Z + 1.2, dirA, y1, y1 + H, wide, open], text: open } : { f, y1, args: [X - 1.2, dirB === 's' ? bz : bz + len, dirB, y1, y1 + H, wide, open], text: open }
    })
    const holes = {}
    for (const g of flights) holes[g.y1 + H] = k.flight(...g.args)
    const levels = [0, ...floors.map(f => f[0])].sort((m, n) => m - n), names = shuffle(r, KINDS), plans = shuffle(r, Object.keys(PLANS)), more = r() < .7 ? wing(k, r, X, Z, W, p) : null
    // The ground floor first: it gets what the others then do without.
    for (const f of [...levels].sort((m, n) => Math.abs(m) - Math.abs(n))) {
      const y = f * H, open = f ? floors.find(g => g[0] === f)[1] : 0, under = f < 0, top = f === levels.at(-1), h = top && f > 0 ? 2.9 : H - .3
      b.slab(-X, -Z, X, Z, y, .3, under ? 'concrete' : 'planks', under ? '#8d8b84' : pick(q, ['#756b5e', '#6d6459', '#7d7365']), holes[y] ? [holes[y]] : [])
      let parts = null
      for (let i = 0; i < 24 && !parts; i++) { const name = plans[i % plans.length], plan = PLANS[name](r, X, Z, p); parts = plan && divide(k, r, plan, y, h, X, Z, under ? ['brick', '#8a7a70'] : ['planks', '#8f8878']); if (parts) { (k.plans ??= []).push(name + (f || '')); plans.splice(i % plans.length, 1) } }
      parts ??= [[-X, -Z, 0, Z], [0, -Z, X, Z]]
      // Where something is built on there are no windows.
      const sides = [['n', 'x', -Z, -X, X], ['s', 'x', Z, -X, X], ['w', 'z', -X, -Z, Z], ['e', 'z', X, -Z, Z]].flatMap(s => more && !under && s[0] === more.side && (f || more.low) ? [[...s.slice(0, 3), s[3], more.a - .3], [...s.slice(0, 3), more.e + .3, s[4]]].filter(t => t[4] - t[3] > 3.9) : [s])
      if (under) cellar(k, r, -X, -Z, X, Z, open, [['n', 'x', -Z, -X, X], ['s', 'x', Z, -X, X], ['w', 'z', -X, -Z, Z], ['e', 'z', X, -Z, Z]], y)
      else {
        const cut = openings(k, r, shuffle(r, [...sides, ...sides.filter(s => s[4] - s[3] > 14)]), y, f ? 4 + (r() * 2 | 0) : 5 + (r() * 3 | 0), f ? 0 : 2 + (r() < .35), { boards: () => f ? 0 : r() < .45 ? 3 + (r() * 5 | 0) : 0 })
        if (more && !f) cut[more.side] = [...cut[more.side] || [], ...more.cut]
        walls(k, -X, -Z, X, Z, y, y + (top ? h : H), W, cut)
      }
      if (f) k.region(-X - .6, -Z - .6, X + .6, Z + .6, y - .7, y + H - .7, { from: open }, [(p - X) / 2, y, .8]); else k.region(-X - .9, -Z - .9, X + .9, Z + .9, -.7, H - .7, {}, [(p - X) / 2, 0, .8])
      rooms(k, parts, y, under ? ['store', 'power', 'pumps'] : names.slice((f + 3) % 4).concat(names), h, under ? .95 : 1)
    }
    more?.region()
    const hi = levels.at(-1), y = hi * H + (hi > 0 ? 2.9 : H)
    if (hi <= 0) b.box(-X, H - .3, -Z, X, H, Z, 'planks', '#6b6255')
    const peak = roof(b, -X, -Z, X, Z, y, W, between(r, .5, .85))
    if (r() < .8) b.box(p - 1.4, y, -Z + 1, p - .4, peak + .9, -Z + 2, 'brick', '#8d6a58')
    outside(k, -X, -Z, X, Z, more ? [more.rect] : [])
  })
  turn ? b.across(make) : make()
  return done(k, { levels: [...new Set([...floors.map(f => f[0] * H), 0])].sort((a, c) => a - c), foes: [...shuffle(r, ['hound', 'gasser', pick(r, ['hulk', 'hulk'])]), 'boss'], cast: { army: .85, pests: ['rats'], boss: 'boss', mix: { rats: .16 } }, boss: pick(r, ['The Butcher', 'The Farmer', 'The Widower']) })
}

// One high hall with a loft around three sides, stalls below it, and hay. Its
// large doors hold for a while. There is a cellar for roots.
function barn(r, q) {
  const b = Object.assign(new Build(r, q), { bar: '#6b4a34' }), k = new Keep(b), W = pick(r, [['planks', '#8a4a3c', '#57504a'], ['planks', '#7d7568', '#4a5054'], ['planks', '#6f7a72', '#5a4f48']])
  const X = 9.4 + (r() * 3 | 0), Z = 6.6 + (r() * 2 | 0), top = 6.6, len = Math.round(H / .25) * .36, low = r() < .5 ? 10 : 12, gate = 5 + (r() * 3 | 0)
  const fx = r() < .5 ? -1 : 1, fz = r() < .5 ? -1 : 1, turn = r() < .4
  const make = () => b.turned(fx, fz, () => {
    const cx = between(r, -X + 1.8, X - 2.2 - len), dir = r() < .5 ? 'e' : 'w', hole = k.flight(dir === 'e' ? cx : cx + len, -Z + 1.2, dir, -H, 0, 1.9, low)
    b.slab(-X, -Z, X, Z, 0, .3, 'planks', pick(q, ['#7a6a52', '#70624e']), [hole])
    // The loft: over one end and along both sides, with a bridge from one to the other.
    const deep = between(r, 2.6, 4), wide = between(r, 2.3, 2.9), gx = between(r, 0, X - 2 - len), nx = between(r, 0, X - 1), s = Z - wide, n = -Z + wide, bridge = nx > 2.5 && gx > 2.5 ? between(r, -X + deep + 3, Math.min(nx, gx) - 1.6) : null, c = ['planks', '#6b5a44'], a = -X + deep
    b.stairs(gx + len, Z - 1.2, 'w', 0, H, 1.9, 'planks', '#a5835c'); b.box(gx, 0, Z - 2.1, gx + len * .5, 1.35, Z - .3, 'planks', '#8d7250'); b.take(gx - 1.5, Z - 2.1, gx + len + 1.7, Z, 0, H + 2, 'way')
    for (const [x1, z1, x2, z2] of [[-X, -Z, a, Z], [a, s, gx, Z], [a, -Z, nx, n], ...bridge === null ? [] : [[bridge, n, bridge + 1.6, s]]]) b.box(x1, H - .25, z1, x2, H, z2, ...c)
    const rail = (x1, z1, x2, z2) => { if (Math.hypot(x2 - x1, z2 - z1) > .6) b.rail(x1, z1, x2, z2, H, '#7a5a3c') }
    // One can jump down where there is none.
    const gap = between(r, n + .4, s - 2.2); rail(a, n, a, gap); rail(a, gap + 1.8, a, s)
    for (const [z, to] of [[s, gx], [n, nx]]) if (bridge === null) rail(a, z, to - 1.8, z); else { rail(a, z, bridge, z); rail(bridge + 1.6, z, to - 1.8, z) }
    if (bridge !== null) { rail(bridge, n, bridge, s); rail(bridge + 1.6, n, bridge + 1.6, s) }
    const post = (x, z, y = H - .25) => { if (!b.free(x - .2, z - .2, x + .2, z + .2, 0, 2.2)) return; b.box(x - .14, 0, z - .14, x + .14, y, z + .14, 'planks', '#5f4c38'); b.take(x - .15, z - .15, x + .15, z + .15, 0, y) }
    for (let x = a; x < X - 1; x += 3.2) { if (x < gx) post(x, s + .14); if (x < nx) post(x, n - .14) }
    const annex = r() < .6 ? wing(k, r, X, Z, W, 99) : null
    // The large doors, and who waits behind them.
    const gz = between(r, -1.4, 1.4) - 1.5
    b.take(X - 2.5, gz, X + 2.5, gz + 3, 0, 3, 'way'); k.boards('z', X, gz, gz + 3, 0, 2.7, gate, { text: gate }); k.hold(X - 4, 0, gz + 1.5)
    const all = [['n', 'x', -Z, -X, X], ['s', 'x', Z, -X, gx - 1], ['w', 'z', -X, -Z, Z]], own = y => all.flatMap(t => annex && t[0] === annex.side && (y || annex.low) ? [[...t.slice(0, 3), t[3], annex.a - .3], [...t.slice(0, 3), annex.e + .3, t[4]]].filter(t => t[4] - t[3] > 3.9) : [t])
    const down = openings(k, r, own(0), 0, 4 + (r() * 3 | 0), 2, { boards: () => r() < .45 ? 3 + (r() * 5 | 0) : 0 }), up = openings(k, r, [['w', 'z', -X, -Z, Z], ['s', 'x', Z, -X, gx - 1], ['n', 'x', -Z, -X, nx]].filter(t => t[4] - t[3] > 4 && t[0] !== annex?.side), H, 2 + (r() * 2 | 0), 0, { boards: () => 4 + (r() * 4 | 0) })
    if (annex) down[annex.side] = [...down[annex.side] || [], ...annex.cut]
    walls(k, -X, -Z, X, Z, 0, H, W, { ...down, e: [[gz, gz + 3, 0, 2.7]] }); walls(k, -X, -Z, X, Z, H, top, W, up)
    // White beams over the boards, as barns have them.
    for (const z of [-Z - .2, Z + .2]) for (let x = -X; x < X - 1; x += 3.6) if (![...down[z < 0 ? 'n' : 's'] || [], ...up[z < 0 ? 'n' : 's'] || []].some(g => x > g[0] - .25 && x < g[1] + .25)) b.look(x - .08, 0, z - .03, x + .08, top, z + .03, 'planks', '#a39c8c')
    // Stalls along one side: low walls, and straw in them.
    for (let x = a + .6; x < X - 3; x += between(r, 2.6, 3.4)) { if (!b.free(x - .1, -Z + .2, x + .1, n - .1, .1, 1.4, .3)) continue; b.box(x - .07, 0, -Z + .2, x + .07, 1.35, n - .1, 'planks', '#7a6248'); b.take(x - .07, -Z + .2, x + .07, n - .1, 0, 1.4) }
    // Hay, in bales one can stand behind or climb.
    const bale = (x, y, z, t) => { const w = t ? .42 : .7, d = t ? .7 : .42; b.box(x - w, y, z - d, x + w, y + .75, z + d, 'cloth', pick(q, ['#9a8148', '#a38a4f', '#8d7540'])); b.look(x - w - .01, y + .33, z - d - .01, x + w + .01, y + .38, z + d + .01, 'cloth', '#6b5530') }
    for (let i = 0, n = 0; i < 60 && n < 6; i++) {
      const u = i % 3 === 2, y = u ? H : 0, x = u ? between(q, -X + 1, a - 1) : between(q, -X + 1.5, X - 4), z = u ? between(q, -Z + 1, Z - 1) : between(q, -Z + 1.5, Z - 1.5), t = q() < .5
      if (!b.free(x - 1.5, z - .9, x + 1.5, z + .9, y + .1, y + 1.6, 1.3)) continue
      n++; bale(x - .74, y, z, false); bale(x + .74, y, z, false); if (q() < .6) bale(x - .5, y + .75, z, false); b.take(x - 1.5, z - .5, x + 1.5, z + .5, y, y + 1.6)
      if (t && !u && b.free(x - .5, z + .5, x + .5, z + 2, .1, 1, .2)) { bale(x, 0, z + 1.15, true); b.take(x - .5, z + .5, x + .5, z + 1.9, 0, .8) }
    }
    cover(b, -X + 1, -Z + .6, X - 3, Z - 2.4, { l: [['cart', 3], ['barrels', 1], ['crates', 1], ['bench', 1]], per: 40, gap: 1.5, most: 3 })
    for (const u of [-X * .55, X * .1, X * .7]) b.lamp(u, top - 1.1, 0, u === X * .1 ? .6 : .2)
    b.lamp(-X + deep / 2, H - .28, 0, .35); b.lamp((gx - X) / 2, H - .28, Z - 1.2, .3)
    k.region(-X - .9, -Z - .9, X + .9, Z + .9, -.7, top + 2, {}, [1, 0, 0]); annex?.region()
    b.slab(-X, -Z, X, Z, -H, .3, 'concrete', '#7f776a')
    const plan = divide(k, r, PLANS[pick(r, ['two', 'four', 'row', 'corner'])](r, X, Z, X * .3), -H, H - .3, X, Z, ['brick', '#83735f']) || [[-X, -Z, 0, Z], [0, -Z, X, Z]]
    cellar(k, r, -X, -Z, X, Z, low, [['n', 'x', -Z, -X, X], ['s', 'x', Z, -X, X], ['w', 'z', -X, -Z, Z], ['e', 'z', X, -Z, Z]])
    rooms(k, plan, -H, ['store', 'shop', 'pumps'], H - .3, .95)
    k.region(-X - .6, -Z - .6, X + .6, Z + .6, -H - .7, -.7, { from: low }, [0, -H, 1])
    roof(b, -X, -Z, X, Z, top, W, between(r, .6, .8))
    outside(k, -X, -Z, X, Z, annex ? [annex.rect] : [])
  })
  turn ? b.across(make) : make()
  return done(k, { levels: [-H, 0, H], foes: [...shuffle(r, ['hound', 'hulk', 'gasser']), 'boss'], cast: { army: .75, pests: ['rats'], boss: 'boss', mix: { hound: .28 } }, boss: pick(r, ['The Farmhand', 'The Slaughterer', 'Old Bessie']) })
}

// What became of the high room of a church. X1: where the gallery ends.
const nave = {
  // A wall across it, with a wide arch in the middle and a way past on both sides.
  choir(k, r, q, X1, X, Z, top, W) {
    const { b } = k
    for (let i = 0; i < 40; i++) {
      const x = between(r, X1 + 2, X - 3.6), m = between(r, -1, .6), z1 = -Z + 2.5, z2 = Z - 2.6
      if (!b.free(x - .2, z1, x + .2, z2, 0, 3) || !b.free(x - 1.2, m - 1.3, x + 1.2, m + 1.3, 0, 2.3)) continue
      b.take(x - 1.2, m - 1.3, x + 1.2, m + 1.3, 0, 2.6, 'way')
      b.wall('z', x, z1, z2, 0, top - 1.6, W[0], W[1], [[m - 1.3, m + 1.3, 0, 2.9]], .24); b.take(x - .2, z1, x + .2, z2, 0, 3)
      for (const s of [-1, 1]) b.look(x - .2, 0, m + s * 1.3 - .12, x + .2, 3, m + s * 1.3 + .12, 'concrete', '#a39c8d'); b.look(x - .2, 2.9, m - 1.5, x + .2, 3.2, m + 1.5, 'concrete', '#a39c8d')
      return
    }
  },
  // Small rooms along the walls, open to the middle, each with a light of its own.
  chapels(k, r, q, X1, X, Z, top, W) {
    const { b } = k
    for (const s of [-1, 1]) for (let x = X1 + 1; x < X - 1.4; x += 3.3) {
      const z1 = s < 0 ? -Z + .15 : Z - 2.9, z2 = s < 0 ? -Z + 2.9 : Z - .15; if (!b.free(x - .15, z1, x + .15, z2, 0, 3, .9)) continue
      b.box(x - .13, 0, z1, x + .13, 3.4, z2, W[0], W[1]); b.look(x - .2, 3.4, z1, x + .2, 3.6, z2, 'concrete', '#a39c8d'); b.take(x - .15, z1, x + .15, z2, 0, 3)
      for (let i = 0; i < 3; i++) { const u = x + .35 + i * .16, z = s * (Z - .35); b.tube(u, 0, z, u, .2 + i * .1, z, .05, 'paint', '#e6dcc0', { sides: 6 }); b.look(u - .02, .21 + i * .1, z - .02, u + .02, .3 + i * .1, z + .02, 'glow', '#ffc45a') } b.lamps.push({ x: b.at(x + .5, s * (Z - .4))[0], y: .9, z: b.at(x + .5, s * (Z - .4))[1], bright: .35 })
    }
  },
  // Thick pillars in two rows.
  arcade(k, r, q, X1, X, Z, top, W) {
    const { b } = k, v = Z * .42; for (let x = X1 + 1.6; x < X - 1.5; x += 3) for (const z of [-v, v]) if (b.free(x - .5, z - .5, x + .5, z + .5, 0, 3, .7)) { b.box(x - .42, 0, z - .42, x + .42, top, z + .42, W[0], W[1]); for (const y of [0, 3.6]) b.look(x - .52, y, z - .52, x + .52, y + .3, z + .52, 'concrete', '#a39c8d'); b.take(x - .5, z - .5, x + .5, z + .5, 0, top) }
  },
  // The roof has come down in the middle, and they come after it.
  ruin(k, r, q, X1, X, Z, top) {
    const { b } = k
    for (let i = 0, n = 0; i < 24 && n < 3; i++) {
      const x = between(r, X1 + 2, X - 4), z = between(r, -Z + 3, Z - 3.6), s = between(r, .9, 1.5); if (!b.free(x - s, z - s * .8, x + s, z + s * .8, 0, 3, 1.1)) continue
      b.rock(x, 0, z, s * 2, s * .95, s * 1.6, n % 2 ? 'concrete' : 'brick', n % 2 ? '#8f897c' : '#7d6a5f'); b.take(x - s, z - s * .8, x + s, z + s * .8, 0, 3)
      b.beam(x - s * 1.3, .1, z - .4, x + s * .8, top - .6, z + .7, .2, '#4f3f30', .2, 'planks'); b.beam(x + s, .1, z + .5, x - .3, 3.4, z - .6, .17, '#5a4836', .17, 'planks')
      if (n < 2) { b.look(x - 1, top - .04, z - 1, x + 1, top - .01, z + 1, 'dark', '#05070a'); k.drops(x, top - .3, z, 0, { near: 5, late: n ? 4 : 2 }, x + (x > 0 ? -s - 1 : s + 1), z); b.lamp(x, top - .1, z, .5) } n++
    }
  },
  // They took the sick in here.
  ward(k, r, q, X1, X, Z) { const { b } = k; for (let x = X1 + 2; x < X - 3; x += between(r, 2.8, 3.6)) { const z = between(r, -2, .5); if (b.free(x - .1, z - 1.2, x + .1, z + 1.2, 0, 2.3, 1)) { b.look(x - .03, .25, z - 1.2, x + .03, 2, z + 1.2, 'cloth', pick(q, ['#b9c4bd', '#c9c2b0', '#a9b8c0'])); for (const s of [-1, 1]) b.beam(x, 0, z + s * 1.2, x, 2.05, z + s * 1.2, .05, '#8a949a'); b.beam(x, 2.05, z - 1.2, x, 2.05, z + 1.2, .05, '#8a949a') } } }
}

// One high room with a gallery to jump down from, a crypt, and a side room.
function church(r, q) {
  const b = Object.assign(new Build(r, q), { bar: '#5e4a3a' }), k = new Keep(b), W = pick(r, [['brick', '#857c72', '#54504e'], ['concrete', '#b7b2a4', '#5a4f48'], ['planks', '#a7a49a', '#4c5558']])
  const X = 9.2 + (r() * 3 | 0), Z = 6.2 + (r() * 2 | 0), form = pick(r, ['nave', 'choir', 'chapels', 'arcade', 'ruin', 'ward']), first = r() < .6, crypt = first ? 10 : 15, side = first ? 15 : 10, top = 7.2, len = Math.round(H / .25) * .36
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
    nave[form]?.(k, r, q, -X + deep, X, Z, top, W)
    const rows = { ward: [['bunk', 6], ['lockers', 1], ['crates', 1]], ruin: [['seats', 3], ['crates', 1]] }[form] || [['seats', 6], ['bench', 1], ['crates', 1]]
    cover(b, -X + 1, -Z + .4, X - 3, Z - 2.4, { l: rows, per: form === 'ward' ? 9 : form === 'nave' ? 13 : 20, gap: 1.5, most: form === 'ward' ? 11 : form === 'nave' ? 9 : 6 })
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
  return done(k, { form, levels: [-H, 0, H], foes: [...shuffle(r, ['hound', 'hulk', pick(r, ['gasser', 'gasser'])]), 'boss'], cast: { army: .7, pests: ['rats'], boss: 'boss' }, boss: pick(r, ['The Sexton', 'The Bishop']) })
}

function done(k, more) {
  const { b } = k
  return { b, ...k.parts, murk: [1.2, 6.5], sky: k.sky, land: k.land, plans: k.plans, wing: k.wing, plan: {}, sea: -30, drowned: -20, long: EDGE, wide: EDGE, ends: 'Help is here', middle: { name: 'House', x: 6, z: 6 }, much: .66, warn: 'Get back inside!', ...more }
}
