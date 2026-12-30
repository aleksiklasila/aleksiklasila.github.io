// The one large thing on each platform of the oil rig. Drawn around 0, 0, the
// gap between the platforms is to the west. All have a floor at the height of
// the corridor's roof. gang: where a walk from there arrives, or null.
import { RED, TEAL, WHITE, GRAY, DARK, YELLOW, ORANGE, SAND } from './build.js'
import { house } from './house.js'
import { cover, pick } from './props.js'

const gate = g => g === null ? [] : [['w', g - 1, g + 1]]
const put = (b, x1, z1, x2, z2, y, h, f) => { if (b.free(x1, z1, x2, z2, y + .1, y + h, .9)) { f(); b.take(x1, z1, x2, z2, y, y + h) } }

// The floor everything is drilled from, on legs, open below.
export const drill = {
  name: 'Drill floor', x: 8, z: 10.4, hole: [-2.6, -2.6, 2.6, 2.6],
  build(b, gang) {
    const both = f => { f(-1); f(1) }
    b.take(-8, -8, 8, 8, 0, 3.6, 'house'); b.take(-10.4, -10.3, -1.5, -8, 0, 6, 'way'); b.take(1.5, 8, 10.4, 10.3, 0, 6, 'way')
    if (gang !== null) b.take(-8, gang - 1, -5, gang + 1, 4, 6.2, 'way')
    b.slab(-8, -8, 8, 8, 4, .4, 'plate', '#a9b0ae')
    b.fence(-8, -8, 8, 8, 4, [['n', -3.54, -1.5], ['s', 1.5, 3.54], ...gate(gang)])
    b.fence(-2.6, -2.6, 2.6, 2.6, 0)
    for (const x of [-7.6, 7.6]) for (const z of [-7.6, 7.6]) b.box(x - .4, 0, z - .4, x + .4, 3.6, z + .4, 'steel', YELLOW)
    // Two walls at most, the rest is open.
    both(s => { if (b.r() < .6) b.wall('z', s * 7.85, -7.2, 7.2, 0, 3.6, 'panel', '#8a9a93', [[-6, -3.4], [3.4, 6], [-1.6, 1.6, 1.1, 2.2]]) })
    b.machine(-6.6, -2, -5, 2, 0, 1.5, TEAL); b.machine(5, -2, 6.6, 2, 0, 1.5, TEAL)
    b.barrel(4.2, 0, -6.6, RED); b.barrel(4.9, 0, -6.4, RED); b.crate(-4.6, 0, -6.5); b.barrel(-6.8, 0, 6.9, YELLOW)
    both(s => { b.lamp(s * 4.4, 3.6, -4.4); b.lamp(s * 4.4, 3.6, 4.4) })
    b.tube(0, -20, 0, 0, 3.6, 0, .5, 'rust', '#8f6a52', { solid: true, sides: 12 })
    b.stairs(-9.3, -9.15, 'e', 0, 4, 2); b.slab(-3.54, -10.2, -1.5, -8, 4, .25, 'grate', '#c9ced0'); b.rail(-3.54, -10.2, -1.5, -10.2, 4); b.rail(-1.5, -10.2, -1.5, -8, 4)
    b.stairs(9.3, 9.15, 'w', 0, 4, 2); b.slab(1.5, 8, 3.54, 10.2, 4, .25, 'grate', '#c9ced0'); b.rail(1.5, 10.2, 3.54, 10.2, 4); b.rail(1.5, 8, 1.5, 10.2, 4)
    b.box(-1, 4, -1, 1, 4.35, 1, 'steel', RED)
    b.tube(0, 4.35, 0, 0, 15, 0, .16, 'steel', GRAY, { solid: true, sides: 8 }); b.box(-.5, 12, -.5, .5, 14.4, .5, 'paint', YELLOW); b.tube(0, 14.4, 0, 0, 34, 0, .05, 'steel', DARK, { sides: 5 })
    derrick(b, 6.3, 4, 31)
    // Things to duck behind up there. No cabin: it is a place to fight.
    put(b, 3.4, 3.6, 6.4, 6, 4, 1.9, () => { b.machine(3.4, 3.6, 6.4, 6, 4, 1.9, '#b4562f'); b.tube(3.6, 6.3, 4.8, 6.2, 6.3, 4.8, .55, 'steel', GRAY, { sides: 12 }) })
    put(b, 1.7, -6, 6.7, -4, 4, 1.3, () => b.pipes(4.2, -5, 'x', 5, 4, '#7d868a'))
    put(b, -6, 3.4, -3, 4.6, 4, 1.2, () => { b.crate(-5.3, 4, 4); b.crate(-3.9, 4, 4, 1) })
    put(b, -5.8, -5, -4.4, -3.6, 4, 1, () => b.barrel(-5, 4, -4.3, ORANGE))
    b.spot(0, 4, 3); b.spot(0, 4, -4.5); b.spot(4, 0, 4.4); b.spot(-4, 0, -4.4); b.nest(-6.4, 4, 0); b.nest(6.4, 4, 0)
    b.sign({ x: 0, y: 3.8, z: -8.03, face: 'n', w: 3.6, h: .5, text: 'DRILL FLOOR', bg: '#4a3a12' })
  }
}
function derrick(b, r0, y0, high) {
  const leg = (y, s) => { const t = (y - y0) / high, r = r0 * (1 - t * .73); return [s[0] * r, y, s[1] * r] }, feet = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
  for (const f of feet) { b.box(f[0] * r0 - .28, y0, f[1] * r0 - .28, f[0] * r0 + .28, y0 + 3, f[1] * r0 + .28); b.beam(...leg(y0, f), ...leg(y0 + high, f), .38, '#d8d3c8') }
  const at = v => y0 + high * (1 - (1 - v) * (1 - v * .25))
  for (let i = 0; i < 8; i++) {
    const y1 = at(i / 8), y2 = at((i + 1) / 8)
    feet.forEach((f, k) => { const g = feet[(k + 1) % 4]; if (i) { b.beam(...leg(y1, f), ...leg(y2, g), .14, '#c9c4b8'); b.beam(...leg(y1, g), ...leg(y2, f), .14, '#c9c4b8') } b.beam(...leg(y2, f), ...leg(y2, g), .2, i % 2 ? '#c4473a' : '#d8d3c8') })
  }
  const t = r0 * .35
  b.look(-t, y0 + high, -t, t, y0 + high + .4, t, 'steel', DARK); b.look(-1, y0 + high + .4, -1, 1, y0 + high + 2, 1, 'paint', YELLOW)
}


// Where the crew lives: rooms below, a terrace all around on top of them, and a
// place for the helicopter above.
export const quarters = {
  name: 'Quarters', x: 8, z: 6.5,
  build(b, gang, T) {
    const c = pick(b.q, T.walls)
    b.take(-8, -6.5, 8, 6.5, 0, 3.6, 'house')
    if (gang !== null) b.take(-8, gang - 1, -5, gang + 1, 4, 6.2, 'way')
    house(b, { x1: -8, z1: -6.5, x2: 8, z2: 6.5, deep: 1, m: 'panel', c: c[0], c2: c[1], roofM: 'plate', roofC: '#96a19f', doors: { w: [-3, 3.4], e: [3, null], n: [null], s: [null, 5] }, busy: { s: [[-6.4, -4.6]], e: [[-5, 1.4]] }, gaps: [['s', -6.1, -4.9], ['e', -3.6, -1.6], ...gate(gang)], kinds: ['bunks', 'mess', 'lockers', 'control'], windows: .9, edge: 'low' })
    // Up: steps at the back, a ladder in front.
    b.stairs(9.1, 4.2, 'n', 0, 4, 2); b.slab(8, -3.6, 10.2, -1.56, 4, .25, 'grate', '#c9ced0'); b.rail(8, -3.6, 10.2, -3.6, 4); b.rail(10.2, -3.6, 10.2, -1.56, 4); b.take(8, -3.6, 10.3, 5.6, 0, 6, 'way'); b.box(9.9, 0, -3.5, 10.1, 3.75, -3.3, 'steel', T.post)
    b.ladder(-5.5, 7, 'n', 0, 4)
    // One room up there, with a door on each side.
    b.take(-3.4, -4.4, 4.6, 4.4, 4, 7, 'house')
    house(b, { x1: -3.4, z1: -4.4, x2: 4.6, z2: 4.4, y: 4, h: 2.8, open: true, m: 'panel', c: c[1], c2: c[1], roofM: 'plate', roofC: '#7e8a88', doors: { w: [null], e: [-2.4], n: [null], s: [null] }, kinds: ['mess', 'control'], windows: .95, edge: 'none' })
    b.ladder(5.1, 2.6, 'w', 4, 7.2)
    b.look(-3, 7.2, -3.8, 4.2, 7.23, -3.6, 'paint', YELLOW); b.look(-3, 7.2, 3.6, 4.2, 7.23, 3.8, 'paint', YELLOW); for (const x of [-.7, 1.7]) b.look(x - .2, 7.2, -1.6, x + .2, 7.24, 1.6, 'paint', WHITE); b.look(-.7, 7.2, -.2, 1.7, 7.24, .2, 'paint', WHITE)
    cover(b, -7.8, -6.2, -3.6, 6.2, { y: 4, l: T.roof, per: 12, gap: 1.1, most: 2 }); cover(b, 4.8, -6.2, 7.8, 6.2, { y: 4, l: T.walk, per: 14, gap: 1.1, most: 2 })
    b.spot(-5.6, 4, 0); b.spot(6.4, 4, -2.6); b.spot(-5.6, 4, 4.4); b.nest(-6.6, 4, -4); b.nest(-2.6, 7.2, 0)
  }
}

// A hall for pumps, high and nearly empty, with a walk around it halfway up. Four
// large gates: whoever is inside has somebody behind them.
export const works = {
  name: 'Pump hall', x: 8, z: 7,
  build(b, gang, T) {
    const c = pick(b.q, T.walls), X = 8, Z = 7, big = [-1.9, 1.9, 0, 3.3]
    b.take(-X, -Z, X, Z, 0, 3.6, 'house')
    for (const s of [-1, 1]) {
      b.wall('z', s * (X - .15), -Z, Z, 0, 4, 'corr', c[0], [big, ...s < 0 ? [[3.8, 5.8, 1.1, 2.3], [-5.8, -3.8, 1.1, 2.3]] : []])
      b.wall('z', s * (X - .15), -Z, Z, 4, 7.2, 'corr', c[0], s < 0 && gang !== null ? [[gang - 1, gang + 1, 0, 2.4], [gang > 0 ? -5 : 2, gang > 0 ? -2 : 5, 1, 2.2]] : [[-4.6, -1, 1, 2.2], [1, 4.6, 1, 2.2]])
      b.wall('x', s * (Z - .15), -X + .3, X - .3, 0, 4, 'corr', c[0], [[s * 2.6 - 1.9, s * 2.6 + 1.9, 0, 3.3]])
      b.wall('x', s * (Z - .15), -X + .3, X - .3, 4, 7.2, 'corr', c[0], [[-6, -2, 1, 2.2], [2, 6, 1, 2.2]])
      b.take(s * X - 1.5, -1.9, s * X + 1.5, 1.9, 0, 3.4, 'way'); b.take(s * 2.6 - 1.9, s * Z - 1.5, s * 2.6 + 1.9, s * Z + 1.5, 0, 3.4, 'way')
    }
    b.box(-X, 7.2, -Z, X, 7.5, Z, 'plate', '#8d9896')
    for (const x of [-4, 0, 4]) { b.look(x - .15, 6.8, -Z + .3, x + .15, 7.2, Z - .3, 'steel', YELLOW); b.lamp(x, 6.8, 0, 1.3) }
    // The walk, on three sides, steps to it and a ladder.
    b.slab(-7.7, -6.7, -5.4, 6.7, 4, .2, 'grate', '#c9ced0'); b.slab(-5.4, -6.7, 7.7, -4.6, 4, .2, 'grate', '#c9ced0'); b.slab(-5.4, 4.6, 7.7, 6.7, 4, .2, 'grate', '#c9ced0'); b.slab(-5.4, -4.6, -3.3, -2.5, 4, .2, 'grate', '#c9ced0')
    b.stairs(2.44, -3.55, 'w', 0, 4, 2); b.take(-3.4, -4.7, 3.8, -2.4, 0, 3.4, 'way')
    b.rail(-3.3, -4.6, 7.7, -4.6, 4); b.rail(-5.4, -2.5, -3.3, -2.5, 4); b.rail(-5.4, -2.5, -5.4, 4.6, 4); b.rail(-5.4, 4.6, 3.8, 4.6, 4); b.rail(5.2, 4.6, 7.7, 4.6, 4)
    b.ladder(4.5, 4.1, 's', 0, 4)
    put(b, -3.4, -.6, 1.6, 1.4, 0, 2.2, () => { b.machine(-3.4, -.6, 1.6, 1.4, 0, 1.6, TEAL); b.tube(-3, 2, .4, 1.2, 2, .4, .45, 'paint', SAND, { sides: 12 }) })
    put(b, 5.4, -4.4, 7.2, -2.4, 0, 2, () => b.machine(5.4, -4.4, 7.2, -2.4, 0, 1.5, '#a56a35'))
    put(b, -6.8, 3.6, -5.2, 6, 0, 1.4, () => { b.crate(-6, 0, 5.4); b.crate(-6, 0, 4.2, 1.1) })
    b.spot(3.4, 0, 0); b.spot(-5, 0, 0); b.spot(-6.5, 4, 0); b.spot(0, 4, -5.6); b.spot(0, 4, 5.6); b.nest(-6.6, 4, 3.4); b.nest(-6.6, 4, -3.4)
  }
}
