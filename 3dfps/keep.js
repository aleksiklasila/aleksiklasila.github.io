// What the maps of a survival are put together from, on top of build.js: parts
// that open, windows the dead climb through, places they come from, stairs that
// are closed up, and ways that wind over a grid.
export const between = (r, a, b) => a + r() * (b - a)
export const pick = (r, l) => l[r() * l.length | 0]
export function shuffle(r, l) { const o = l.slice(); for (let i = o.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [o[i], o[j]] = [o[j], o[i]] } return o }
export const TALL = 3.4

export class Keep {
  constructor(b) { this.b = b; this.regions = []; this.holes = []; this.vaults = []; this.traps = []; this.lifts = []; this.holds = [] }
  // Where one may be, from one round to another. at: a place in the middle of it.
  region(x1, z1, x2, z2, y1, y2, o, at) {
    const [a, b, c, d] = this.b.area(x1, z1, x2, z2), [x, z] = this.b.at(at?.[0] ?? (x1 + x2) / 2, at?.[2] ?? (z1 + z2) / 2)
    const r = { x1: a, z1: b, x2: c, z2: d, y1, y2, from: 0, until: 99, ...o, at: [x, at?.[1] ?? y1 + .3, z] }
    this.regions.push(r)
    return r
  }
  // Where the dead come from. near: how close one may be to it.
  hole(x, y, z, o) { const [X, Z] = this.b.at(x, z); this.holes.push({ x: X, y, z: Z, ...o }) }
  // Where a way in is held from.
  hold(x, y, z) { const [X, Z] = this.b.at(x, z); this.holds.push([X, y, Z]) }
  // One that comes along these points: over a rail, out of a high window.
  comes(points, o) { const l = points.map(([x, y, z]) => { const [X, Z] = this.b.at(x, z); return [X, y, Z] }), [x, y, z] = l[0]; this.holes.push({ x, y, z, over: l.slice(1, -1), to: l.at(-1), time: 1.4, ...o }) }
  // Up through the floor: out of a manhole, a grate, or the bare ground.
  rises(x, y, z, o = {}) { this.comes([[x, y - 2, z], [x, y, z]], { how: 'rise', time: 1.5, near: 3.2, ...o }); this.b.take(x - .9, z - .9, x + .9, z + .9, y, y + 2, 'way') }
  // Down from above. (x2, z2): where its feet land, if that is not right below.
  drops(x, top, z, y, o = {}, x2 = x, z2 = z) { const edge = Math.hypot(x2 - x, z2 - z) > .1; this.comes([[x, top, z], ...edge ? [[x + (x2 - x) * .5, top, z + (z2 - z) * .5]] : [], [x2, y, z2]], { how: 'drop', time: .35 + Math.sqrt((top - y) / 9.5) * (edge ? 1.5 : 1), near: 3, ...o }); this.b.take(x2 - .8, z2 - .8, x2 + .8, z2 + .8, y, y + 2, 'way') }
  // A way only they take. over: points in between.
  vault(a, b, over, o) { const p = v => { const [x, z] = this.b.at(v[0], v[2]); return [x, v[1], z] }; this.vaults.push({ a: p(a), b: p(b), over: over.map(p), ...o }) }
  lift(a, b, half, o) { const p = v => { const [x, z] = this.b.at(v[0], v[2]); return [x, v[1], z] }; this.lifts.push({ a: p(a), b: p(b), half, ...o }) }
  // Fire out of the floor, at times.
  trap(x1, z1, x2, z2, y, o) {
    const [a, b, c, d] = this.b.area(x1, z1, x2, z2), h = { x1: a, z1: b, x2: c, z2: d, y, from: 0, until: 99, every: 5, on: 1.6, phase: 0, ...o }
    this.b.look(x1, y, z1, x2, y + .03, z2, 'grate', '#8a4a3a')
    this.b.gate({ trap: h }, k => { k.look(x1 + .1, y + .03, z1 + .1, x2 - .1, y + .1, z2 - .1, 'glow', '#ff7a2a') })
    this.traps.push(h)
  }
  // One that goes over the floor: f draws it where it is in the middle of its way.
  sweep(x1, z1, x2, z2, y, axis, o, f) {
    const { b } = this, [a, c, d, e] = b.area(x1, z1, x2, z2), ax = b.sw ? axis === 'x' ? 'z' : 'x' : axis, lo = ax === 'x' ? a : c, hi = ax === 'x' ? d : e
    const h = { x1: a, z1: c, x2: d, z2: e, y, from: 0, until: 99, every: 5, on: 5, phase: 0, axis: ax, a: lo, b: hi, mid: (lo + hi) / 2, ...o }
    b.gate({ trap: h }, f); this.traps.push(h)
    return h
  }
  // Steam out of a pipe along a wall or the floor, at times.
  steam(x1, z1, x2, z2, y, o) {
    const [a, c, d, e] = this.b.area(x1, z1, x2, z2), h = { x1: a, z1: c, x2: d, z2: e, y, from: 0, until: 99, every: 6, on: 1.8, phase: 0, high: 2.1, dmg: 9, as: 'steam', ...o }
    this.b.gate({ trap: h }, () => {}); this.traps.push(h)
  }
  // The way out, once the last round is over. text: what it is called on the way there.
  out(x, y, z, r, text) { const [X, Z] = this.b.at(x, z); this.exit = { at: [X, y, Z], r, text } }
  get parts() { const { regions, holes, vaults, traps, lifts, holds, exit } = this; return { ...exit && { exit }, regions, holes, vaults, traps, lifts, holds, gates: this.b.gates } }

  // A stair with a floor above that has a hole for it, closed with boards until
  // round open. Gives that hole. (x, z): its low end.
  flight(x, z, dir, y1, y2, wide, open, { m = 'planks', c = '#b89468', late = 8, text } = {}) {
    const { b } = this, n = Math.round((y2 - y1) / .25), len = n * .36, w = wide / 2 + .12, dx = dir === 'e' ? 1 : dir === 'w' ? -1 : 0, dz = dir === 's' ? 1 : dir === 'n' ? -1 : 0
    b.stairs(x, z, dir, y1, y2, wide, m, c)
    // Under the high end one would only get stuck.
    const u = len * .45
    b.box(x + dx * u - Math.abs(dz) * (w - .1), y1, z + dz * u - Math.abs(dx) * (w - .1), x + dx * len + Math.abs(dz) * (w - .1), y1 + 1.35, z + dz * len + Math.abs(dx) * (w - .1), m, c)
    const from = len - 4.7, hole = [Math.min(x + dx * from, x + dx * len) - Math.abs(dz) * w, Math.min(z + dz * from, z + dz * len) - Math.abs(dx) * w, Math.max(x + dx * from, x + dx * len) + Math.abs(dz) * w, Math.max(z + dz * from, z + dz * len) + Math.abs(dx) * w]
    // Rails around it, but not where one comes up.
    b.fence(...hole, y2, [[dir, dx ? hole[1] : hole[0], dx ? hole[3] : hole[2]]], (a, c, d, e, y) => b.rail(a, c, d, e, y, '#7a5a3c'))
    b.take(hole[0] - .1, hole[1] - .1, hole[2] + .1, hole[3] + .1, y2, y2 + 2, 'way'); b.take(x + dx * len - (dx ? dx < 0 ? 1.7 : 0 : w), z + dz * len - (dz ? dz < 0 ? 1.7 : 0 : w), x + dx * len + (dx ? dx > 0 ? 1.7 : 0 : w), z + dz * len + (dz ? dz > 0 ? 1.7 : 0 : w), y2, y2 + 2, 'way')
    b.take(Math.min(x - dx * 1.7, x + dx * len) - Math.abs(dz) * w, Math.min(z - dz * 1.7, z + dz * len) - Math.abs(dx) * w, Math.max(x - dx * 1.7, x + dx * len) + Math.abs(dz) * w, Math.max(z - dz * 1.7, z + dz * len) + Math.abs(dx) * w, y1, y2 - .3, 'way')
    if (open) b.gate({ open, late, text }, k => {
      k.box(...lay(hole, y2 - .2, y2 - .02), 'planks', '#7d6348')
      for (let i = 0; i < 4; i++) dx ? k.look(hole[0] + .3 + i * 1.2, y2 - .02, hole[1] - .15, hole[0] + .65 + i * 1.2, y2 + .06, hole[3] + .15, 'planks', '#94764f') : k.look(hole[0] - .15, y2 - .02, hole[1] + .3 + i * 1.2, hole[2] + .15, y2 + .06, hole[1] + .65 + i * 1.2, 'planks', '#94764f')
    })
    return hole
  }

  // Boards over an opening until round open. along: how the wall goes.
  boards(along, at, from, to, y1, y2, open, o = {}) {
    return this.b.gate({ open, late: 8, ...o }, k => {
      const t = .13, n = Math.max(2, Math.round((y2 - y1) / .42)), h = (y2 - y1) / n
      along === 'x' ? k.box(from, y1, at - t, to, y2, at + t, null) : k.box(at - t, y1, from, at + t, y2, to, null)
      for (let i = 0; i < n; i++) { const a = y1 + i * h + .03, d = (i % 2) * .03, c = ['#8d6f4c', '#7a5f42', '#9a7c55'][i % 3]; along === 'x' ? k.look(from - .1, a, at - t - d, to + .1, a + h - .07, at + t + d, 'planks', c) : k.look(at - t - d, a, from - .1, at + t + d, a + h - .07, to + .1, 'planks', c) }
    })
  }

  // A room underground or none under the sky: walls all around with openings on
  // each side, and a ceiling. doors: { n, s, w, e: [[from, to, low, high], ...] }
  shell(x1, z1, x2, z2, y, h, { m = 'concrete', c = '#a5a49c', floor = m, fc = c, roof = m, rc = c, doors = {}, thick = .4, top = true, low = true } = {}) {
    const { b } = this, t = thick / 2
    if (low) b.box(x1, y - .4, z1, x2, y, z2, floor, fc)
    if (top) b.box(x1 - t, y + h, z1 - t, x2 + t, y + h + .3, z2 + t, roof, rc)
    b.wall('x', z1, x1 - t, x2 + t, y, y + h, m, c, doors.n || [], thick); b.wall('x', z2, x1 - t, x2 + t, y, y + h, m, c, doors.s || [], thick)
    b.wall('z', x1, z1 + t, z2 - t, y, y + h, m, c, doors.w || [], thick); b.wall('z', x2, z1 + t, z2 - t, y, y + h, m, c, doors.e || [], thick)
  }

  // A dark hole in a wall on side f of something, that they crawl out of. (x, z)
  // is in the middle of the opening, which has to be there: 1.8 wide.
  burrow(x, z, f, y, o, { m = 'dirt', c = '#6a5a48', h = 2.3, deep = 2.6 } = {}) {
    const { b } = this, dx = f === 'e' ? 1 : f === 'w' ? -1 : 0, dz = f === 's' ? 1 : f === 'n' ? -1 : 0, w = .9, k = .3
    const put = (u1, y1, v1, u2, y2, v2) => { const a = x + dx * u1 - dz * v1, d = z + dz * u1 + dx * v1, e = x + dx * u2 - dz * v2, g = z + dz * u2 + dx * v2; b.box(Math.min(a, e), y1, Math.min(d, g), Math.max(a, e), y2, Math.max(d, g), m, c) }
    put(0, y - .4, -w - k, deep, y, w + k); put(0, y + h, -w - k, deep, y + h + .3, w + k); put(0, y, -w - k, deep, y + h, -w); put(0, y, w, deep, y + h, w + k); put(deep, y, -w - k, deep + k, y + h, w + k)
    this.hole(x + dx * (deep - .7), y, z + dz * (deep - .7), o)
    b.take(x - 1 - Math.abs(dx) * .6, z - 1 - Math.abs(dz) * .6, x + 1 + Math.abs(dx) * .6, z + 1 + Math.abs(dz) * .6, y, y + 2, 'way')
  }
}
const lay = ([x1, z1, x2, z2], y1, y2) => [x1, y1, z1, x2, y2, z2]

// A higher part of a floor, to get up on by a stair on side f, or with a jump.
export function terrace(b, x1, z1, x2, z2, y, h, f, m, c) {
  b.box(x1, y, z1, x2, y + h, z2, m, c)
  b.look(x1 - .03, y + h - .1, z1 - .03, x2 + .03, y + h + .01, z2 + .03, 'hazard')
  const n = Math.round(h / .25), run = n * .36, mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, w = 1.1
  for (let i = 0; i < n; i++) { const a = (n - i) * .36, t = y + h * (i + 1) / n - h / n * .5; f === 'e' ? b.box(x2, y, mz - w, x2 + a, t, mz + w, m, c, { step: true }) : f === 'w' ? b.box(x1 - a, y, mz - w, x1, t, mz + w, m, c, { step: true }) : f === 's' ? b.box(mx - w, y, z2, mx + w, t, z2 + a, m, c, { step: true }) : b.box(mx - w, y, z1 - a, mx + w, t, z1, m, c, { step: true }) }
  b.take(x1 - (f === 'w' ? run + 1.2 : 0), z1 - (f === 'n' ? run + 1.2 : 0), x2 + (f === 'e' ? run + 1.2 : 0), z2 + (f === 's' ? run + 1.2 : 0), y, y + 3, 'way')
}
// Where along side f of a square around (x, z) something is: u along it, v
// from it to the inside. Gives a box that always has its smaller ends first.
export const from = (f, x, z, w, d) => (u1, v1, u2, v2) => {
  const p = (u, v) => f === 'n' ? [x + u, z - d + v] : f === 's' ? [x + u, z + d - v] : f === 'w' ? [x - w + v, z + u] : [x + w - v, z + u], [a, b] = p(u1, v1), [c, e] = p(u2, v2)
  return [Math.min(a, c), Math.min(b, e), Math.max(a, c), Math.max(b, e)]
}
export const step = { e: [1, 0], w: [-1, 0], s: [0, 1], n: [0, -1] }

// A way over a grid that never crosses itself: n squares of w by d, each
// [i, j, face where it goes on]. Not always all of them can be had: then null.
// straight: how often it goes on as it came.
export function snake(r, w, d, n, start, straight = 0) {
  const used = new Set(), way = [], dirs = [['e', 1, 0], ['w', -1, 0], ['s', 0, 1], ['n', 0, -1]]
  let tries = 0
  const go = (i, j) => {
    if (i < 0 || j < 0 || i >= w || j >= d || used.has(i + j * w) || ++tries > 4000) return false
    used.add(i + j * w); way.push([i, j, ''])
    if (way.length === n) return true
    const at = way.length - 1
    const all = shuffle(r, dirs), was = at && way[at - 1][2]
    if (was && r() < straight) all.sort((a, b) => (b[0] === was) - (a[0] === was))
    for (const [f, x, z] of all) { way[at][2] = f; if (go(i + x, j + z)) return true }
    used.delete(i + j * w); way.pop()
    return false
  }
  return go(...(start || [r() * w | 0, r() * d | 0])) ? way : null
}
// Where the squares of a row are, [middle, half of its width]: some narrow, some
// wide, and all n of them together as long as n times s.
export function lines(r, n, s, least, most) {
  const l = Array(n).fill(s)
  for (let i = 0; i < n + 2; i++) { const a = r() * n | 0, c = r() * n | 0; if (a !== c && l[a] > least && l[c] < most) { l[a] -= 2; l[c] += 2 } }
  let at = -n * s / 2
  return l.map(w => [(at += w) - w / 2, w / 2])
}
export const other = { e: 'w', w: 'e', n: 's', s: 'n' }
