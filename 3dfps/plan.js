// The ways below a deck: catwalks that hang under it, with stairs, hatches and
// rooms. How they run is new for every seed.
import { DARK } from './build.js'
import { house } from './house.js'
import { cover, pick, between } from './props.js'

const step = v => Math.round(v * 4) / 4

// ---- the ways below: along the lanes, or one that changes sides in the middle
export function lowPlan(r, o, { turn, segs, home, core, middle, first }) {
  const { y, style } = o.low, H = -y, len = Math.round(H / .25) * .36, zs = o.low.at, w = o.low.wide ?? 1.6
  const how = o.low.lines ? 'one' : turn ? r() < .5 ? 'both' : 'cross' : r() < .6 ? 'both' : 'one'
  // Where they run may be fixed: under the free side of the deck.
  const lines = o.low.lines || (how === 'both' ? [-zs, zs] : [pick(r, [-zs, zs])])
  const link = how === 'cross' || how === 'both' && r() < .65
  // Each side has its own: how far the way goes before it comes up, its rooms, and
  // a ladder in between, up through a hole.
  const own = side => {
    const more = o.better ? o.better === side : null, end = step(o.field - between(r, more === false ? 3 : .5, more ? 1.5 : 5) - (home.x1 - segs[segs.length - 1].x2) * .3)
    const rooms = segs.map(s => r() < o.low.rooms ? { x1: Math.max(s.x1, 3), x2: Math.min(s.x2, Math.max(s.x1, 3) + 9.5, end - 1.5) } : null).filter(s => s && s.x2 - s.x1 > 5.5)
    const cuts = [...core ? [(core.x2 + segs[0].x1) / 2] : [], ...segs.slice(1).map((s, i) => (segs[i].x2 + s.x1) / 2)].filter(x => (x < end - 2.4 || x > end + len + 2.4) && !rooms.some(a => x > a.x1 - 1 && x < a.x2 + 1))
    return { end, rooms, hx: cuts.length && r() < (more === null ? .7 : more ? 1 : .2) ? step(pick(r, cuts)) : null, pier: 0 }
  }
  const sides = { 1: own(1), [-1]: own(-1) }
  const each = f => lines.forEach(z => f(z))
  return {
    lines, link, len, how, sides,
    // Tells where the ground has holes, and keeps them free.
    holes() {
      const l = []
      const add = (x1, z1, x2, z2) => { l.push([Math.min(x1, x2), Math.min(z1, z2), Math.max(x1, x2), Math.max(z1, z2)]) }
      for (const [fx, fz] of [[1, 1], [-1, turn ? -1 : 1]]) { const { end, hx } = sides[fx]; each(z => {
        add(end * fx, (z - 1.15) * fz, (end + len) * fx, (z + 1.15) * fz)
        if (hx !== null) { const d = z < 0 ? 1 : -1; add((hx - .75) * fx, (z - d * .8) * fz, (hx + .75) * fx, (z + d * .5) * fz) }
      }) }
      return l
    },
    dig(b, flip) {
      flip(s => each(z => {
        const { end, hx } = sides[s]
        b.take(end - .3, z - 1.3, end + len + 1.6, z + 1.3, 0, 2.6, 'way')
        if (hx !== null) b.take(hx - 1, z - 1.6, hx + 1, z + 1.8, 0, 2.6, 'way')
      }))
    },
    build(b, flip, T) {
      const tunnel = style === 'tunnel', c = o.low.c || '#c9ced0', m = o.low.m || 'grate', ceil = y + H - .5
      const side = (x1, x2, z, open = []) => {
        const l = open.filter(([a, e]) => a < x2 && e > x1).sort((p, q) => p[0] - q[0])
        let a = x1
        const seg = (p, q) => { if (q - p > .05) tunnel ? b.box(p, y, z - .15, q, ceil, z + .15, o.low.wall, T.walls[0][1]) : b.rail(p, z, q, z, y, T.rail) }
        for (const [p, q] of l) { seg(a, p); a = q }
        seg(a, x2)
      }
      flip(s => {
        const { end, rooms, hx, pier } = sides[s]
        each(z => {
          const zin = z < 0 ? z + w : z - w, zout = z < 0 ? z - w : z + w
          b.slab(0, z - w, end + .1, z + w, y, .25, m, c)
          const cross = link ? [[-1, 1.3]] : [], rm = rooms.map(a => [a.x1, a.x2])
          side(0, end, zin, [...cross, ...rm]); side(0, end, zout, pier ? [...rm, [pier - .75, pier + .75]] : rm)
          if (tunnel) for (const v of [z - 1.15, z + 1.15]) b.box(end, y, v - .15, end + len, ceil, v + .15, o.low.wall, T.walls[0][1])
          if (tunnel) b.box(end + len, y, z - 1.3, end + len + .3, ceil, z + 1.3, o.low.wall, T.walls[0][1])
          if (tunnel || w > 1.2) for (const v of [-1, 1]) if (w - 1.1 > .05) side2(b, tunnel, end, z + v * (w + 1.1) / 2, w - 1.1, y, ceil, o, T)
          b.stairs(end, z, 'e', y, 0, 2.1)
          b.rail(end, z - 1.15, end + len, z - 1.15, 0, T.rail); b.rail(end, z + 1.15, end + len, z + 1.15, 0, T.rail); b.rail(end, z - 1.15, end, z + 1.15, 0, T.rail)
          if (hx !== null) { const d = z < 0 ? 1 : -1; b.ladder(hx, z, d > 0 ? 's' : 'n', y, 0); b.rail(hx - .75, z - d * .8, hx + .75, z - d * .8, 0, T.rail); b.rail(hx - .75, z - d * .8, hx - .75, z + d * .45, 0, T.rail); b.rail(hx + .75, z - d * .8, hx + .75, z + d * .45, 0, T.rail) }
          for (const a of rooms) {
            const z1 = Math.max(-o.side - 1, z - 3.6), z2 = Math.min(o.side + 1, z + 3.6)
            house(b, { x1: a.x1, z1, x2: a.x2, z2, y, h: H - .5, roof: false, floor: tunnel ? 'concrete' : 'plate', m: T.wallM, c: pick(b.q, T.walls)[1], doors: { w: [z], e: [z] }, kinds: ['pumps', 'power', 'store'], windows: tunnel ? 0 : .7, open: true })
          }
          b.take(0, z - .6, end + len, z + .6, y, y + 2.4, 'way')
          for (let x = 2; x < end; x += tunnel ? 6 : 9) if (!rooms.some(a => x > a.x1 - .5 && x < a.x2 + .5)) b.lamp(x, ceil, z + (tunnel ? 0 : .9), tunnel ? 1 : .8)
          // A narrow one has boxes at its edges, now on one side and now on the other.
          if (w < 2) for (let x = 5, k = z > 0 ? 1 : -1; x < end - 2; x += 6.5, k = -k) {
            if (!b.lies(x, z, y) || rooms.some(a => x > a.x1 - 1.6 && x < a.x2 + 1.6) || hx !== null && Math.abs(x - hx) < 1.8 || pier && Math.abs(x - pier) < 1.9) continue
            const v = z + k * (w - .5), tall = b.q() < .5
            b.box(x - .55, y, v - .38, x + .55, y + (tall ? 1.7 : 1.15), v + .38, tall ? 'plate' : 'crate', tall ? '#7d8f98' : '#a88255'); b.take(x - .55, v - .38, x + .55, v + .38, y, y + 1.8)
          }
          if (w > 1.5) cover(b, 1.5, z - w + .1, end - 1, z + w - .1, { y, l: T.below, per: o.low.per || 26, gap: 1.05, most: o.low.most || 5 })
          if (!tunnel) for (let x = 5; x < end; x += 8) for (const v of [z - w, z + w]) b.beam(x, y, v, x, -.5, v, .12, DARK)
          b.spot(end * .3, y, z); b.spot(end * .75, y, z)
        })
      })
      if (link) {
        const a = -zs + w, e = zs - w
        b.slab(-1.3, a, 1.3, e, y, .25, m, c)
        for (const x of [-1.3, 1.3]) tunnel ? b.box(x - .15, y, a, x + .15, ceil, e, o.low.wall, T.walls[0][1]) : b.rail(x, a, x, e, y, T.rail)
        b.lamp(0, ceil, 0, 1); b.lamp(0, ceil, (a + e) / 2 + 8, .8); b.lamp(0, ceil, (a + e) / 2 - 8, .8); b.spot(0, y, 0)
        b.box(-1.15, y, -5.6, -.15, y + 1.1, -4.6, 'crate', '#7d8f98'); b.box(.15, y, 4.6, 1.15, y + 1.1, 5.6, 'crate', '#7d8f98')
      }
      // Lines that end in the middle, because they change sides there.
      if (how === 'cross') for (const [f, z] of [[1, lines[0]], [-1, -lines[0]]]) { const zin = z < 0 ? z - w : z - w; tunnel ? b.box(Math.min(0, -f * 1.3) - .15, y, z - w, Math.max(0, -f * 1.3) + .15, ceil, z + w, null) : 0; b.slab(Math.min(0, -f * 1.3), z - w, Math.max(0, -f * 1.3), z + w, y, .25, m, c); tunnel ? b.box(-f * 1.3 - .15, y, z - w, -f * 1.3 + .15, ceil, z + w, o.low.wall, T.walls[0][1]) : b.rail(-f * 1.3, z - w, -f * 1.3, z + w, y, T.rail); const out = z < 0 ? z - w : z + w; tunnel ? b.box(Math.min(0, -f * 1.3), y, out - .15, Math.max(0, -f * 1.3), ceil, out + .15, o.low.wall, T.walls[0][1]) : b.rail(Math.min(0, -f * 1.3), out, Math.max(0, -f * 1.3), out, y, T.rail) }
    }
  }
}
// Where the stairs are narrower than the way: something to stop people.
function side2(b, tunnel, x, z, d, y, ceil, o, T) { tunnel ? b.box(x - .1, y, z - d / 2, x + .15, ceil, z + d / 2, o.low.wall, T.walls[0][1]) : b.rail(x, z - d / 2, x, z + d / 2, y, T.rail) }
