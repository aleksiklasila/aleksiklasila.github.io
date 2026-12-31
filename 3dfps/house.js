// A building of any size: divided into rooms that are all joined, some of them
// twice, with doors to the outside where the plan wants them.
import { DARK } from './build.js'
import { between, pick, furnish } from './props.js'

const LEAST = 3.5

// Cuts a rectangle in two, and maybe the pieces again.
function divide(r, a, deep = 0) {
  const w = a.x2 - a.x1, d = a.z2 - a.z1, area = w * d
  if (deep > 2 || area < 26 || Math.max(w, d) < LEAST * 2 || area < 70 && r() < .3) return [a]
  const x = w > d * 1.15 ? true : d > w * 1.15 ? false : r() < .5, l = x ? w : d
  if (l < LEAST * 2) return [a]
  const t = Math.round(between(r, LEAST, l - LEAST) * 2) / 2
  return x ? [...divide(r, { ...a, x2: a.x1 + t }, deep + 1), ...divide(r, { ...a, x1: a.x1 + t }, deep + 1)] : [...divide(r, { ...a, z2: a.z1 + t }, deep + 1), ...divide(r, { ...a, z1: a.z1 + t }, deep + 1)]
}

// Nothing high in front of a window. s: which sides of the wall, both or one.
const view = (b, along, at, a, e, y, s = [-1, 1]) => { for (const k of s) { const u = Math.min(at, at + k), v = Math.max(at, at + k); along === 'x' ? b.take(a, u, e, v, y + 1.1, y + 2.2, 'way') : b.take(u, a, v, e, y + 1.1, y + 2.2, 'way') } }

// doors: { n: [where, ...] } a number is where it should be about, null anywhere.
// busy: { n: [[from, to]] } where a side is taken. gaps: openings in the edge of
// the roof [side, from, to]. inner: stairs to the roof inside. deep: the more, the
// fewer rooms.
export function house(b, o) {
  const { r, q } = b, { x1, z1, x2, z2, y = 0, h = 3.6, m = 'panel', c = '#c9c2ae', c2 = c, doors = {}, busy = {}, gaps = [], kinds = ['store'], windows = .65, roof = true, deep = 0 } = o, T = .3
  let rooms = o.open ? [{ x1, z1, x2, z2 }] : divide(r, { x1, z1, x2, z2 }, deep), hole = null
  const w = x2 - x1, d = z2 - z1, steps = []

  // Stairs along a wall, in a room that is long enough.
  if (o.inner) {
    const fits = a => a.x2 - a.x1 >= 8.4 && a.z2 - a.z1 >= 4.6 || a.z2 - a.z1 >= 8.4 && a.x2 - a.x1 >= 4.6
    if (!rooms.some(fits)) {
      // One room gets as long as the house.
      if (w >= 8.4 && d >= 4.6) { const t = d >= 4.9 + LEAST ? z1 + 4.9 : z2; rooms = [{ x1, z1, x2, z2: t }, ...t < z2 ? divide(r, { x1, z1: t, x2, z2 }, 1) : []] }
      else if (d >= 8.4 && w >= 4.6) { const t = w >= 4.9 + LEAST ? x1 + 4.9 : x2; rooms = [{ x1, z1, x2: t, z2 }, ...t < x2 ? divide(r, { x1: t, z1, x2, z2 }, 1) : []] }
    }
    const a = rooms.find(fits)
    if (a) stairs: {
      const X = a.x2 - a.x1 >= 8.4 && a.z2 - a.z1 >= 4.6, rise = h + .4, len = Math.round(rise / .25) * .36
      const u = r() < .5 ? 1 : -1, l = r() < .5
      // The opening in the roof stays away from where one steps onto it from elsewhere.
      const over = (up, low) => { const [p, e] = X ? [a.x1, a.x2] : [a.z1, a.z2], s = up > 0 ? p + 1.3 : e - 1.3, u = [s + up * 1.6, s + up * len].sort((p, s) => p - s), m = X ? low ? a.z1 + 1.5 : a.z2 - 1.5 : low ? a.x1 + 1.5 : a.x2 - 1.5; return X ? [u[0], m - 1.12, u[1], m + 1.12] : [m - 1.12, u[0], m + 1.12, u[1]] }
      const step = ([s, p, e]) => s === 'w' ? [x1, p, x1 + 1.6, e] : s === 'e' ? [x2 - 1.6, p, x2, e] : s === 'n' ? [p, z1, e, z1 + 1.6] : [p, z2 - 1.6, e, z2]
      const clear = ([up, low]) => { const l = over(up, low); return gaps.map(step).every(g => l[0] > g[2] + .1 || l[2] < g[0] - .1 || l[1] > g[3] + .1 || l[3] < g[1] - .1) }
      const to = [[u, l], [u, !l], [-u, l], [-u, !l]].find(clear)
      if (!to) break stairs
      const [up, low] = to
      if (X) {
        const z = low ? a.z1 + 1.5 : a.z2 - 1.5, s = up > 0 ? a.x1 + 1.3 : a.x2 - 1.3, e = s + up * len
        hole = [Math.min(s + up * 1.6, e), z - 1.12, Math.max(s + up * 1.6, e), z + 1.12]
        steps.push(() => b.stairs(s, z, up > 0 ? 'e' : 'w', y, y + rise, 2), () => { b.rail(hole[0], z - 1.12, hole[2], z - 1.12, y + rise); b.rail(hole[0], z + 1.12, hole[2], z + 1.12, y + rise); const v = up > 0 ? hole[0] : hole[2]; b.rail(v, z - 1.12, v, z + 1.12, y + rise) })
        b.take(Math.min(s, e) - 1.1, z - 1.2, Math.max(s, e) + .2, z + 1.2, y, y + h, 'way'); b.take(hole[0] - 1.3, hole[1], hole[2] + 1.3, hole[3], y + rise, y + rise + 2, 'way')
        hole.up = up > 0 ? [e + .7, z] : [e - .7, z]
      } else {
        const x = low ? a.x1 + 1.5 : a.x2 - 1.5, s = up > 0 ? a.z1 + 1.3 : a.z2 - 1.3, e = s + up * len
        hole = [x - 1.12, Math.min(s + up * 1.6, e), x + 1.12, Math.max(s + up * 1.6, e)]
        steps.push(() => b.stairs(x, s, up > 0 ? 's' : 'n', y, y + rise, 2), () => { b.rail(x - 1.12, hole[1], x - 1.12, hole[3], y + rise); b.rail(x + 1.12, hole[1], x + 1.12, hole[3], y + rise); const v = up > 0 ? hole[1] : hole[3]; b.rail(x - 1.12, v, x + 1.12, v, y + rise) })
        b.take(x - 1.2, Math.min(s, e) - 1.1, x + 1.2, Math.max(s, e) + .2, y, y + h, 'way'); b.take(hole[0], hole[1] - 1.3, hole[2], hole[3] + 1.3, y + rise, y + rise + 2, 'way')
      }
    }
  }
  // A door must not open onto the stairs.
  const stair = hole && (hole[2] - hole[0] > hole[3] - hole[1] ? { x1: hole[0] - 2.2, z1: hole[1], x2: hole[2] + 2.2, z2: hole[3] } : { x1: hole[0], z1: hole[1] - 2.2, x2: hole[2], z2: hole[3] + 2.2 })
  const onStair = (along, at, a, e) => stair && (along === 'x' ? a < stair.x2 && e > stair.x1 && at > stair.z1 - .9 && at < stair.z2 + .9 : a < stair.z2 && e > stair.z1 && at > stair.x1 - .9 && at < stair.x2 + .9)

  // ---- walls between rooms
  const inner = []
  for (let i = 0; i < rooms.length; i++) for (let j = 0; j < rooms.length; j++) {
    const p = rooms[i], s = rooms[j]
    if (p.x2 === s.x1 && Math.min(p.z2, s.z2) - Math.max(p.z1, s.z1) > .01) inner.push({ along: 'z', at: p.x2, from: Math.max(p.z1, s.z1), to: Math.min(p.z2, s.z2), i, j })
    if (p.z2 === s.z1 && Math.min(p.x2, s.x2) - Math.max(p.x1, s.x1) > .01) inner.push({ along: 'x', at: p.z2, from: Math.max(p.x1, s.x1), to: Math.min(p.x2, s.x2), i, j })
  }
  const set = rooms.map((_, i) => i), top = i => set[i] === i ? i : top(set[i])
  for (const e of inner.map(e => ({ e, v: e.to - e.from + r() * 3 })).sort((p, s) => s.v - p.v).map(p => p.e)) {
    const joined = top(e.i) === top(e.j), l = e.to - e.from
    e.open = []
    if (l > 2.5 && (!joined || r() < .5)) for (let k = 0; k < 14; k++) {
      const wide = l > 5 && r() < .3 ? 2.4 : 1.6, a = between(r, e.from + .4, e.to - .4 - wide)
      if (l < wide + .8 || onStair(e.along, e.at, a, a + wide)) continue
      e.open.push([a, a + wide, 0, 2.35])
      set[top(e.i)] = top(e.j)
      door(b, e.along, e.at, a, a + wide, y)
      break
    }
    if (!e.open.length && l > 3 && r() < .35) { const a = between(r, e.from + .5, e.to - 2.1); if (!onStair(e.along, e.at, a, a + 1.6)) { e.open.push([a, a + 1.6, 1.05, 2.15]); view(b, e.along, e.at, a, a + 1.6, y) } }
  }
  for (const e of inner) b.wall(e.along, e.at, e.from + (e.from === (e.along === 'x' ? x1 : z1) ? T : 0), e.to - (e.to === (e.along === 'x' ? x2 : z2) ? T : 0), y, y + h, m, c2, e.open, .2)

  // ---- the outside
  const SIDE = { n: ['x', z1, x1, x2, a => a.z1 === z1], s: ['x', z2, x1, x2, a => a.z2 === z2], w: ['z', x1, z1, z2, a => a.x1 === x1], e: ['z', x2, z1, z2, a => a.x2 === x2] }
  const out = { doors: {} }
  for (const s of ['n', 's', 'w', 'e']) {
    const [along, at, lo, hi, has] = SIDE[s], X = along === 'x', mine = rooms.filter(has).map(a => X ? [a.x1, a.x2] : [a.z1, a.z2]), open = [], taken = busy[s] || []
    out.doors[s] = []
    for (const want of doors[s] || []) for (let k = 0; k < 40; k++) {
      const wide = r() < .3 ? 2.4 : 1.7, near = want !== null && k < 26, room = near && mine.find(([p, v]) => want >= p && want <= v) || pick(r, mine), a0 = room[0] + .55, a1 = room[1] - .55 - wide
      if (a1 < a0) continue
      const a = near ? Math.max(a0, Math.min(a1, want - wide / 2 + (r() - .5) * k * .35)) : between(r, a0, a1)
      if (taken.some(([p, v]) => a < v + .25 && a + wide > p - .25) || open.some(([p, v]) => a < v + 1.2 && a + wide > p - 1.2) || onStair(along, at, a, a + wide)) continue
      open.push([a, a + wide, 0, 2.4])
      out.doors[s].push(a + wide / 2)
      door(b, along, at, a, a + wide, y)
      break
    }
    if (windows) for (const [p, v] of mine) for (let a = p + .7; a + 1.8 < v; a += 2.6) {
      const wide = between(r, 1.6, 2.4), e = Math.min(a + wide, v - .6)
      if (r() > windows || e - a < 1.2 || taken.some(([p, v]) => a < v + .2 && e > p - .2) || open.some(([p, v]) => a < v + .5 && e > p - .5)) continue
      open.push([a, e, 1.1, 2.2]); view(b, along, at, a, e, y, [s === 'n' || s === 'w' ? 1 : -1])
    }
    const t = at + (s === 'n' || s === 'w' ? T / 2 : -T / 2)
    b.wall(along, t, X ? lo : lo + T, X ? hi : hi - T, y, y + h, m, c, open, T)
  }

  // What is laid on the ground in there, where it is not the house's own floor.
  if (o.laid) b.look(x1 + T, y - .02, z1 + T, x2 - T, y + .02, z2 - T, ...o.laid)
  if (o.floor) b.slab(x1, z1, x2, z2, y, .25, o.floor, '#ffffff', o.floorHoles)
  for (const f of steps.slice(0, 1)) f()
  if (roof) {
    b.slab(x1, z1, x2, z2, y + h + .4, .4, o.roofM || 'plate', o.roofC || '#a39c8c', hole ? [hole] : [])
    for (const f of steps.slice(1)) f()
    const edge = o.edge === 'rail' ? undefined : o.edge === 'none' ? () => { } : b.parapet(o.edge === 'low' ? .55 : 1, c2)
    b.fence(x1 + .15, z1 + .15, x2 - .15, z2 - .15, y + h + .4, gaps, edge)
  }

  // ---- light, and what is in there
  rooms.forEach((a, i) => {
    const X = (a.x1 + a.x2) / 2, Z = (a.z1 + a.z2) / 2, long = Math.max(a.x2 - a.x1, a.z2 - a.z1), wide = a.x2 - a.x1 > a.z2 - a.z1
    for (const k of long > 8.5 ? [-1, 1] : [0]) { const x = X + (wide ? k * long / 4 : 0), z = Z + (wide ? 0 : k * long / 4); if (!hole || x < hole[0] - .4 || x > hole[2] + .4 || z < hole[1] - .4 || z > hole[3] + .4) b.lamp(x, y + h, z, long > 6 ? 1.1 : .85) }
    furnish(b, a.x1 + (a.x1 === x1 ? T : .1), a.z1 + (a.z1 === z1 ? T : .1), a.x2 - (a.x2 === x2 ? T : .1), a.z2 - (a.z2 === z2 ? T : .1), y, kinds[(i + (q() * 2 | 0)) % kinds.length])
    b.spot(X, y, Z)
  })
  // A trim under the roof, so that a house does not look like cardboard.
  if (y >= 0 && m === 'panel') for (const [a, e, f, g] of [[x1 - .03, z1 - .03, x2 + .03, z1 + .02], [x1 - .03, z2 - .02, x2 + .03, z2 + .03], [x1 - .03, z1, x1 + .02, z2], [x2 - .02, z1, x2 + .03, z2]]) b.look(a, y + h - .02, e, f, y + h + .12, g, 'steel', DARK)
  out.rooms = rooms
  out.inner = !!hole
  return out
}
// Keeps both sides of a door free.
function door(b, along, at, a, e, y) { along === 'x' ? b.take(a, at - 1.25, e, at + 1.25, y, y + 2.3, 'way') : b.take(at - 1.25, a, at + 1.25, e, y, y + 2.3, 'way') }
