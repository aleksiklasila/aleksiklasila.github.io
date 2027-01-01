// What no plan of a place has: ways that are only there this once. Planks from one
// roof to another, ladders up to roofs, and posts to look out from. They go wherever there happens to be
// room, in what is built already, so the same kind of a place plays another way.
// Whether all of it still works is for judge() to find out, see maps.js.
import { World } from './physics.js'

const LOW = 2.1, HIGH = 4.4, WIDE = .55, FAR = 6.2, r20 = v => Math.round(v * 20) / 20
// What planks and posts are made of at each place, and its color.
const OF = { rig: ['grate', '#c9ced0'], bridge: ['grate', '#c9ced0'], missile: ['grate', '#c9ced0'], lock: ['grate', '#c9ced0'] }

// Where something is seen that is not solid: nothing gets put through it.
function seen(o) {
  if (o.sack) return { x1: o.x - o.l, x2: o.x + o.l, y1: o.y, y2: o.y + o.t, z1: o.z - o.l, z2: o.z + o.l }
  if (!o.a) return o
  const r = Math.max(o.r || 0, o.r2 || 0, o.w || 0, o.h || 0), [p, q] = [o.a, o.b], flat = Array.isArray(p[0]) ? [...p, ...q] : [p, q], of = (i, f) => f(...flat.map(v => v[i]))
  return { x1: of(0, Math.min) - r, x2: of(0, Math.max) + r, y1: of(1, Math.min) - r, y2: of(1, Math.max) + r, z1: of(2, Math.min) - r, z2: of(2, Math.max) + r }
}

// r: dice of their own. How many it put is in what comes back.
export function extras(b, r, site, { long, wide }) {
  const planks = r() * 4 | 0, ladders = r() * 3 | 0, posts = Math.max(0, r() * 4 - 1 | 0), out = { planks: 0, ladders: 0, posts: 0 }, m = OF[site] || ['planks', '#b99a6c']
  if (!planks && !ladders && !posts) return out
  let world = new World({ solids: b.solids, ladders: [], sea: 0 })
  const roofs = b.solids.filter(o => o.m && !o.thin && !o.step && !o.land && o.gate === undefined && o.y2 > LOW && o.y2 < HIGH && o.x2 - o.x1 > 1.6 && o.z2 - o.z1 > 1.6)
  let looks = b.looks.map(seen), edges = new Map()
  // What stands along an edge, by each of its parts.
  const learn = () => { edges = new Map(); for (const e of b.rails) for (const o of [...e.solids, ...e.looks]) edges.set(o, e) }
  learn()
  // Whether there is room. cuts: takes railings that are in the way, if nothing else is.
  const empty = (x1, y1, z1, x2, y2, z2, cuts) => {
    const way = o => { const e = cuts && edges.get(o); if (e) cuts.add(e); return !e }
    return !world.touch(x1, y1, z1, x2, y2, z2, way) && !looks.some((o, i) => o.x1 < x2 && o.x2 > x1 && o.z1 < z2 && o.z2 > z1 && o.y1 < y2 && o.y2 > y1 && way(b.looks[i]))
  }
  // Opens them, from one place along them to another. Not those that run the other way.
  const along = e => e.x2 - e.x1 > e.z2 - e.z1 ? 'x' : 'z', can = (cuts, axis, from, to) => cuts.size < 3 && [...cuts].every(e => along(e) === axis && e[axis + 1] < from + .3 && e[axis + 2] > to - .3)
  const open = (cuts, axis, from, to) => {
    if (!cuts.size) return
    const gone = new Set([...cuts].flatMap(e => [...e.solids, ...e.looks]))
    b.solids = b.solids.filter(o => !gone.has(o)); b.looks = b.looks.filter(o => !gone.has(o)); b.rails = b.rails.filter(e => !cuts.has(e))
    for (const e of cuts) for (const [u, v] of [[e[axis + 1], from], [to, e[axis + 2]]]) if (v - u > .2) axis === 'x' ? b.edge(u, e.z1, v, e.z1, e.y, e.make) : b.edge(e.x1, u, e.x1, v, e.y, e.make)
  }
  const draw = l => l.splice(r() * l.length | 0, 1)[0], again = () => { world = new World({ solids: b.solids, ladders: [], sea: 0 }); looks = b.looks.map(seen); learn() }
  // All pairs of roofs with a gap between them that is not too wide, along x or z.
  const pairs = []
  for (const p of roofs) for (const q of roofs) for (const [a, e, c, d, along] of [['x1', 'x2', 'z1', 'z2', 'x'], ['z1', 'z2', 'x1', 'x2', 'z']]) {
    const gap = q[a] - p[e], from = Math.max(p[c], q[c]), to = Math.min(p[d], q[d])
    if (gap > 1.5 && gap < FAR && Math.abs(p.y2 - q.y2) < .06 && to - from > WIDE * 2 + .2) pairs.push({ p, q, along, u: p[e], v: q[a], from, to })
  }
  const ends = []
  for (let i = 0; i < 60 && out.planks < planks && pairs.length; i++) {
    const { p, q, along, u, v, from, to } = draw(pairs), at = r20(from + WIDE + .1 + r() * (to - from - WIDE * 2 - .2)), y = Math.max(p.y2, q.y2), X = along === 'x', on = (a, y1, c, d, y2, e) => X ? [a, y1, c, d, y2, e] : [c, y1, a, e, y2, d]
    // Room for who walks over it and steps off it, and no way for others below its feet.
    const cuts = new Set(), across = X ? 'z' : 'x'
    if (!empty(...on(u - .9, y + .02, at - WIDE, v + .9, y + 2, at + WIDE), cuts) || !can(cuts, across, at - WIDE, at + WIDE) || !empty(...on(u + .02, y - .12, at - WIDE - .3, v - .02, y + .02, at + WIDE + .3))) continue
    const [x1, , z1, x2, , z2] = on(u, 0, at - WIDE, v, 0, at + WIDE)
    if (!b.open(x1, z1, x2, z2, y - .1, y + 2)) continue
    open(cuts, across, at - WIDE - .05, at + WIDE + .05)
    b.box(...on(u - .3, y, at - WIDE, v + .3, y + .09, at + WIDE), ...m)
    // A long one has rails, and something that holds it up.
    if (v - u > 3.4) for (const s of [-1, 1]) { const w = at + s * (WIDE + .04); X ? b.rail(u, w, v, w, y + .05) : b.rail(w, u, w, v, y + .05); X ? b.beam(u - .2, y - .04, w, v + .2, y - .04, w, .08) : b.beam(w, y - .04, u - .2, w, y - .04, v + .2, .08) }
    b.take(x1 - .3, z1 - .3, x2 + .3, z2 + .3, y - .1, y + 2, 'way')
    X ? b.spot((u + v) / 2, y + .09, at) : b.spot(at, y + .09, (u + v) / 2)
    ends.push(p, q); out.planks++; again()
  }
  // Up to a roof at one of the planks, or to any other.
  const rest = roofs.filter(o => !ends.includes(o))
  for (let i = 0; i < 60 && out.ladders < ladders && (ends.length || rest.length); i++) {
    const o = draw(ends.length ? ends : rest), side = 'nsew'[r() * 4 | 0], X = side === 'e' || side === 'w', s = side === 'e' || side === 's' ? 1 : -1, [a, e] = X ? [o.z1, o.z2] : [o.x1, o.x2]
    const at = r20(a + .8 + r() * (e - a - 1.6)), wall = X ? s > 0 ? o.x2 : o.x1 : s > 0 ? o.z2 : o.z1, hang = wall + s * .47, x = X ? hang : at, z = X ? at : hang, y = world.under(x, 1, z, .2)
    // From some ground, with room before it, and off it on the roof.
    if (!(y > -.1 && y < .6) || o.y2 - y < 1.6) continue
    const box = (d1, d2, w, y1, y2) => { const p = wall + s * d1, q = wall + s * d2, l = Math.min(p, q), h = Math.max(p, q); return X ? [l, y1, at - w, h, y2, at + w] : [at - w, y1, l, at + w, y2, h] }
    const foot = box(.14, 1.9, .7, y + .05, o.y2 + 1.9), top = box(-1.7, .03, .6, o.y2 + .05, o.y2 + 1.9)
    const cuts = new Set(), across = X ? 'z' : 'x'
    if (!empty(...foot, cuts) || !empty(...top, cuts) || !can(cuts, across, at - .6, at + .6) || !b.open(foot[0], foot[2], foot[3], foot[5], y, o.y2 + 1)) continue
    open(cuts, across, at - .65, at + .65)
    b.ladder(x, z, { e: 'w', w: 'e', s: 'n', n: 's' }[side], y, o.y2)
    out.ladders++; again()
  }
  // Out in the open, with room to walk around it. Not where somebody comes in.
  for (let i = 0; i < 50 && out.posts < posts; i++) {
    const R = 1.3, x = r20((r() * 2 - 1) * long * .6), z = r20((r() * 2 - 1) * (wide - 3)), f = r() * 4 | 0
    if (!b.free(x - R, z - R, x + R, z + R, 0, 4.5, 1.5) || !world.plain(x - 2.8, z - 2.8, x + 2.8, z + 2.8, 0, 4.6) || !empty(x - 2, .05, z - 2, x + 2, 4.6, z + 2)) continue
    post(b, x, z, R, 'nsew'[f], m, r() < .5)
    out.posts++; again()
  }
  return out
}
// A floor on four legs, one ladder up. side: where that is.
function post(b, x, z, R, side, m, high) {
  const y = 2.6, wood = m[0] === 'planks', c = wood ? '#8a6a46' : '#5c666b', leg = wood ? 'planks' : 'steel', dx = side === 'e' ? 1 : side === 'w' ? -1 : 0, dz = side === 's' ? 1 : side === 'n' ? -1 : 0
  for (const s of [-1, 1]) for (const t of [-1, 1]) b.box(x + s * (R - .12) - .09, 0, z + t * (R - .12) - .09, x + s * (R - .12) + .09, y - .16, z + t * (R - .12) + .09, leg, c)
  for (const s of [-1, 1]) { if (!dz) b.beam(x - R + .12, .2, z + s * (R - .12), x + R - .12, y - .3, z + s * (R - .12), .07, c); if (!dx) b.beam(x + s * (R - .12), .2, z - R + .12, x + s * (R - .12), y - .3, z + R - .12, .07, c) }
  b.slab(x - R, z - R, x + R, z + R, y, .16, ...m)
  const a = dx ? z : x, wall = (x1, z1, x2, z2, y) => { const h = high ? .95 : .55, t = .05; b.box(Math.min(x1, x2) - t, y, Math.min(z1, z2) - t, Math.max(x1, x2) + t, y + h, Math.max(z1, z2) + t, leg, c) }
  b.fence(x - R + .05, z - R + .05, x + R - .05, z + R - .05, y, [[side, a - .65, a + .65]], wall)
  b.ladder(x + dx * (R + .47), z + dz * (R + .47), { e: 'w', w: 'e', s: 'n', n: 's' }[side], 0, y)
  b.take(x - R, z - R, x + R, z + R, 0, 4.5)
  b.spot(x, y, z); b.nest(x - dx * .3, y, z - dz * .3); b.spot(x, 0, z)
}
