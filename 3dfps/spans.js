// What carries the deck, and the ways down from it into the valley.
import { DARK, RED, WHITE } from './build.js'

// px: where the piers stand, on each side of the middle. posts: what stands at
// the edge of the deck, there one cannot get off. block: where no steps down fit.
// low: the ways below the deck. draw: all that is to be seen and hit.
const IRON = '#54646c', LIGHT = '#5d6e76', STONE = '#b3aea3'
const both = f => { f(-1); f(1) }
const posts = C => { const w = C * 2 / 9, l = []; for (let i = 0; i <= 9; i++) l.push(-C + w * i); return l }

function piers(b, F, px, wide = 5.4, struts = true) {
  both(s => px.forEach(x => {
    b.box(s * x - 1.6, F.DEEP - 1, -wide, s * x + 1.6, -5, wide, 'concrete', '#aeb3b1'); b.take(s * x - 1.8, -wide - .2, s * x + 1.8, wide + .2, F.DEEP, -5, 'house')
    for (const c of F.core) b.box(s * x - 1, -5, c - F.thick, s * x + 1, -.4, c + F.thick, 'concrete', '#aeb3b1')
    if (struts) for (const v of [-1, 1]) for (const t of [-1, 1]) b.beam(s * x, -5, v * 3, s * x + t * 5, -.6, v * 3, .3, IRON)
  }))
}
function truss(b, F, C = IRON) {
  const { CLIFF, DECK } = F, n = 9, w = CLIFF * 2 / n, H = 7.4
  both(s => {
    const z = s * (DECK - .25)
    b.look(-CLIFF, H - .4, z - .2, CLIFF, H, z + .2, 'steel', C); b.look(-CLIFF, -1.4, z - .2, CLIFF, -.4, z + .2, 'steel', C)
    for (let i = 0; i <= n; i++) { const u = -CLIFF + w * i; b.box(u - .17, 0, z - .2, u + .17, H, z + .2, 'steel', C); b.take(u - .3, z - .3, u + .3, z + .3, 0, 7, 'post'); if (i < n) { b.beam(u, i % 2 ? .1 : H - .2, z, u + w, i % 2 ? H - .2 : .1, z, .22, C === IRON ? LIGHT : C); if (i % 2) b.beam(u + w / 2, H / 2, z, u + w / 2, 0, z, .12, LIGHT) } }
  })
  const D = DECK - .2
  for (let i = 0; i <= n; i++) { const u = -CLIFF + w * i; b.look(u - .15, 7.05, -D, u + .15, 7.35, D, 'steel', C); if (i < n) b.beam(u, 7.2, i % 2 ? -D : D, u + w, 7.2, i % 2 ? D : -D, .12, LIGHT) }
}

export const SPANS = {
  truss: {
    name: 'Truss bridge', px: [17], posts, low: { style: 'catwalk', at: 6.2, wide: 1.5, rooms: .5 },
    draw(b, F) { piers(b, F, this.px); truss(b, F) }
  },
  // Cars once drove below the trains.
  double: {
    name: 'Double-deck bridge', px: [17], posts, one: true, low: { style: 'catwalk', at: 4.9, wide: 3.1, rooms: 0, m: 'deck', c: '#aeb4b4', per: 22, most: 7, l: [['car', 4], ['barrier', 3], ['crates', 2], ['barrels', 1], ['cubes', 1]] },
    draw(b, F) {
      piers(b, F, this.px, 5.4, false); truss(b, F, '#6a5f52')
      const w = F.CLIFF * 2 / 9, z = F.DECK - .25; both(s => { for (let i = 1; i < 9; i++) { const u = -F.CLIFF + w * i; b.beam(u, -.6, s * z, u, -4.3, s * z, .2, '#6a5f52') } })
    }
  },
  // An arch from cliff to cliff, first below the deck and then above it.
  arch: {
    name: 'Arch bridge', px: [], posts: () => [], cut: false, low: { style: 'catwalk', at: 6.2, wide: 1.5, rooms: .5 },
    draw(b, F) {
      const { CLIFF, DECK, DEEP } = F, foot = DEEP + 3, top = 12, y = x => top - (top - foot) * (x / CLIFF) ** 2, n = 24, w = CLIFF * 2 / n, c = '#8a4a3c'
      both(s => {
        const z = s * (DECK + .35)
        for (let i = 0; i < n; i++) {
          const a = -CLIFF + w * i, e = a + w, m = y(e)
          b.beam(a, y(a), z, e, y(e), z, .5, c, .75, 'steel')
          if (i < n - 1) m > 1 ? b.beam(e, m, z, e, -.3, z, .07, DARK) : m < -1.2 && b.beam(e, m, z, e, -.4, z, .22, c)
        }
        b.look(-CLIFF, -1.3, z - .3, CLIFF, -.4, z + .1, 'steel', c); b.box(s * (CLIFF - 1.6), DEEP - 1, z - 1, s * (CLIFF + 1), foot + .8, z + 1, 'concrete', '#aeb3b1')
      })
      for (let i = 1; i < n; i++) { const x = -CLIFF + w * i; if (y(x) > 6.6) b.beam(x, y(x), -DECK - .3, x, y(x), DECK + .3, .24, c) }
      for (let x = -CLIFF + 4; x < CLIFF; x += 8) b.look(x - .15, -1.2, -DECK, x + .15, -.4, DECK, 'steel', c)
    }
  },
  // Built of stone: walls instead of rails, and a passage inside.
  viaduct: {
    name: 'Stone viaduct', px: [10.5, 24], posts: () => [], cut: false, walls: true, low: { style: 'tunnel', at: 5.6, wide: 1.7, rooms: 0, wall: 'brick' },
    draw(b, F) {
      const { CLIFF, DECK, DEEP } = F, half = 1.5, crown = -4.6, spring = Math.max(DEEP + 2.6, -9.4)
      both(s => this.px.forEach(x => { b.box(s * x - half, DEEP - 1, -DECK - .3, s * x + half, -4.4, DECK + .3, 'brick', STONE); b.take(s * x - half - .2, -DECK - .4, s * x + half + .2, DECK + .4, DEEP, -5, 'house'); b.look(s * x - half - .15, spring - .4, -DECK - .45, s * x + half + .15, spring, DECK + .45, 'concrete', '#c2beb4'); for (const c of F.core) b.box(s * x - 1, -4.4, c - F.thick, s * x + 1, -.4, c + F.thick, 'brick', STONE) }))
      const edge = [-CLIFF, ...[...this.px].reverse().map(x => -x), ...this.px, CLIFF]
      for (let i = 0; i + 1 < edge.length; i++) {
        const a = edge[i] + (i ? half : 0), e = edge[i + 1] - (i + 2 < edge.length ? half : 0), m = (a + e) / 2, R = (e - a) / 2, n = 10
        for (let k = 0; k < n; k++) {
          const p = a + (e - a) * k / n, q = a + (e - a) * (k + 1) / n, u = Math.abs((p + q) / 2 - m) / R, y = crown - (crown - spring) * (1 - Math.sqrt(1 - u * u))
          b.box(p, y, -DECK - .3, q, y + .4, DECK + .3, 'brick', '#a39d91')
          for (const v of [-1, 1]) b.box(p, y, v * DECK, q, -.4, v * (DECK + .3), 'brick', STONE)
        }
      }
      both(s => { b.look(-CLIFF, -.75, s * DECK, CLIFF, -.4, s * (DECK + .5), 'concrete', '#c2beb4'); this.px.forEach(x => both(t => b.box(t * x - half, -4.4, s * DECK, t * x + half, -.4, s * (DECK + .3), 'brick', STONE))) })
    }
  },
  // Two tall towers, and the deck on cables.
  cable: {
    name: 'Cable bridge', px: [17], rung: 19.7, posts: () => [], block: [[15.4, 18.6]], low: { style: 'catwalk', at: 6.2, wide: 1.5, rooms: .5 },
    draw(b, F) {
      const { CLIFF, DECK, DEEP } = F, H = 23, c = '#c9cdcb'
      both(s => {
        const x = s * this.px[0]
        both(v => {
          const z = v * (DECK + .95); b.box(x - .95, DEEP - 1, z - .85, x + .95, H, z + .85, 'concrete', c); b.take(x - 1.1, z - 1, x + 1.1, z + 1, DEEP, 5, 'house')
          b.look(x - 1.3, DEEP - .5, z - 1.2, x + 1.3, DEEP + 1.2, z + 1.2, 'concrete', '#aeb3b1')
          for (let k = 1; k <= 7; k++) for (const t of [-1, 1]) { const u = x + s * t * k * 2.65; if (Math.abs(u) <= CLIFF + 2 && u * s > .3) b.beam(x, H - 1 - (7 - k) * 1.1, z - v * .4, u, 0, v * (DECK + .1), .09, WHITE, .09, 'steel') }
        })
        for (const y of [-5.7, 8.6, H - 1.6]) b.box(x - .7, y, -DECK - .2, x + .7, y + 1.1, DECK + .2, 'concrete', c)
        both(v => b.look(x - .2, H, v * (DECK + .95) - .2, x + .2, H + .5, v * (DECK + .95) + .2, 'glow', RED))
      })
      both(s => b.look(-CLIFF, -1.2, s * DECK - .15, CLIFF, -.1, s * DECK + .15, 'concrete', c))
    }
  }
}

// ---- the ways down. s: on which side of the deck. All are for the half that is
// drawn, and say where the edge has to be open: at the deck or at the cliff.
export const DOWN = {
  // Beside the deck, to a landing and back.
  zig: {
    cliff: [12.4, 14.8],
    build(b, F, s) {
      const { CLIFF, DEEP, rail } = F, Y = -Math.round(-DEEP / 2 * 4) / 4, a = s * 13.6, d = s * 16.2, l1 = -Y * 4 * .36, l2 = (Y - DEEP) * 4 * .36, lo = Math.min(a, d) - 1.3, hi = Math.max(a, d) + 1.3, foot = CLIFF - 2.6, head = foot - l2, far = Math.min(head, CLIFF - l1) - 2.2, from = CLIFF - l1, mid = (a + d) / 2, side = v => s * v > s * mid
      b.stairs(from, a, 'e', Y, 0, 2.2); b.stairs(foot, d, 'w', DEEP, Y, 2.2)
      b.slab(far, lo, Math.min(head, from), hi, Y, .25, 'grate', '#c9ced0')
      if (head < from) b.slab(head, Math.min(a - s * 1.3, mid), from, Math.max(a - s * 1.3, mid), Y, .25, 'grate', '#c9ced0')
      if (from < head) b.slab(from, Math.min(d + s * 1.3, mid), head, Math.max(d + s * 1.3, mid), Y, .25, 'grate', '#c9ced0')
      b.rail(far, lo, far, hi, Y, rail); for (const v of [lo, hi]) b.rail(far, v, side(v) ? head : from, v, Y, rail); if (Math.abs(head - from) > .1) b.rail(Math.min(head, from), mid, Math.max(head, from), mid, Y, rail)
      for (const u of [far + .2, Math.min(head, from) - .2]) for (const v of [lo + .15, hi - .15]) b.box(u - .12, DEEP, v - .12, u + .12, Y - .25, v + .12, 'steel', F.post)
      b.take(CLIFF - 1, a - 1.4, CLIFF + 2.4, a + 1.4, 0, 3, 'way'); b.take(far - .2, lo, CLIFF, hi, DEEP, DEEP + 3, 'way'); b.spot(far + 1.1, Y, s * 15)
    }
  },
  // One long flight, straight on.
  long: {
    cliff: [13.7, 16.1],
    build(b, F, s) {
      const { CLIFF, DEEP, rail } = F, Y = -Math.round(-DEEP / 2 * 4) / 4, z = s * 14.9, l1 = -Y * 4 * .36, l2 = (Y - DEEP) * 4 * .36, x1 = CLIFF - l1, x0 = x1 - 2.4
      b.stairs(x1, z, 'e', Y, 0, 2.2); b.slab(x0, z - 1.2, x1, z + 1.2, Y, .25, 'grate', '#c9ced0'); b.stairs(x0 - l2, z, 'e', DEEP, Y, 2.2)
      both(v => { b.rail(x0, z + v * 1.2, x1, z + v * 1.2, Y, rail); for (const x of [x0 + .2, x1 - .2]) b.box(x - .12, DEEP, z + v * 1.1 - .12, x + .12, Y - .25, z + v * 1.1 + .12, 'steel', F.post) })
      b.take(CLIFF - 1, z - 1.4, CLIFF + 2.4, z + 1.4, 0, 3, 'way'); b.take(x0 - l2 - 1.6, z - 1.3, CLIFF, z + 1.3, DEEP, DEEP + 3, 'way'); b.spot((x0 + x1) / 2, Y, z)
    }
  },
  // Steps in the face of the cliff itself, that go through under the deck.
  cut: {
    cliff: [18.5, 20],
    build(b, F, s) {
      const { CLIFF, DEEP, rail } = F, x = CLIFF - 2.3, top = 18.2, len = -DEEP * 4 * .36
      b.stairs(x, s * (top - len), s > 0 ? 's' : 'n', DEEP, 0, 2, 'concrete', '#a9aeb0'); b.box(x - 1.2, -1.2, s * top, CLIFF + .1, 0, s * 20.6, 'concrete', '#a9aeb0'); b.rail(x - 1.2, s * top, x - 1.2, s * 20.6, 0, rail); b.rail(x - 1.2, s * 20.6, CLIFF, s * 20.6, 0, rail); b.rail(x + 1.1, s * top, CLIFF, s * top, 0, rail)
      b.take(CLIFF - 3.6, s * (top - len) - s * 1.6, CLIFF, s * 20.6, DEEP, 3, 'way'); b.take(CLIFF, s * 18, CLIFF + 2.4, s * 20, 0, 3, 'way'); b.spot(x, 0, s * 19.3)
    }
  },
  // Down from the deck itself, around and around.
  tower: {
    deck: true,
    build(b, F, s, tx) {
      const { DECK, DEEP, rail } = F, z = v => s * (DECK + v), n = 4, y = [0]
      for (let i = 1; i <= n; i++) y.push(-Math.round(-DEEP * 4 * i / n) / 4)
      const len = i => (y[i] - y[i + 1]) * 4 * .36, L = Math.max(...[0, 1, 2, 3].map(len)), A = 1.45, B = 3.6
      for (let i = 0; i < n; i++) {
        // The high end of a flight is at the west, then at the east, and so on.
        const west = i % 2 === 0, l = len(i), hi = west ? tx : tx + L
        b.stairs(west ? hi + l : hi - l, z(west ? A : B), west ? 'w' : 'e', y[i + 1], y[i], 1.9)
        if (i < n - 1) {
          // Where it ends, a landing.
          const a = west ? tx + L : tx - 2, e = west ? tx + L + 2 : tx, Y = y[i + 1]
          b.slab(a, z(.4), e, z(4.7), Y, .2, 'grate', '#c9ced0'); b.rail(west ? e : a, z(.4), west ? e : a, z(4.7), Y, rail); for (const v of [.4, 4.7]) b.rail(a, z(v), e, z(v), Y, rail)
        }
      }
      b.slab(tx - 2.1, z(0), tx, z(2.4), 0, .2, 'grate', '#c9ced0'); b.rail(tx - 2.1, z(0), tx - 2.1, z(2.4), 0, rail); b.rail(tx - 2.1, z(2.4), tx, z(2.4), 0, rail)
      for (const x of [tx - 1.9, tx + L + 1.9]) for (const v of [.5, 4.6]) b.box(x - .13, DEEP, z(v) - .13, x + .13, x < tx ? (v < 1 ? -.2 : y[2]) : y[1], z(v) + .13, 'steel', F.post)
      b.take(tx - 2.4, z(-2.3), tx + .3, z(2.5), 0, 3, 'way'); b.take(tx - 2.2, z(.2), tx + L + 2.2, z(4.9), DEEP, DEEP + 3, 'way'); b.spot(tx + L + 1, y[1], z(2.5)); b.spot(tx - 1, y[2], z(2.5))
    }
  }
}
