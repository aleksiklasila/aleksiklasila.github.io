// What maps are put together from: boxes, walls with doors, stairs, ladders,
// containers, pipes. Everything here also remembers what is taken, so that
// nothing gets put in a doorway or on a stair. x goes east, z south, y up, in
// meters. No sines in anything solid: every phone has to get the same map.

export const BLUE = '#3f6f94', RUST = '#a4553a', SAND = '#b9a98a', TEAL = '#3c7d78', WHITE = '#d6d8d4', GRAY = '#7f8a90', DARK = '#4a5258', YELLOW = '#d9a52a', GREEN = '#5e7a52', ORANGE = '#cf6a2a', RED = '#9c3b32'

// The colors of a map: what is painted has one of these few, so that all of a
// place looks as if it belonged to one owner.
const SCHEMES = [['#4c80a6', '#6f9ab6', SAND], [RUST, ORANGE, '#a58a5c'], ['#4a8f89', '#6f8c60', SAND], ['#ab4638', '#b9b4a2', '#8b949a'], ['#6f8c60', '#b8943a', '#8b9296'], ['#4c80a6', ORANGE, '#c3c6c2'], ['#4a8f89', RUST, '#c9c2ae']]

export class Build {
  constructor(r, q = r) {
    // r: the dice for what counts, the same on both sides. q: for looks only.
    this.r = r
    this.q = q
    this.paints = SCHEMES[q() * SCHEMES.length | 0]
    // How much lies about here, and how much of the ground is left open: no two
    // layouts the same. See lies().
    const u = q()
    this.full = .55 + q() * .95; this.gaps = .08 + u * u * .5; this.salt = q() * 1e6 | 0
    this.fx = this.fz = 1
    this.ox = this.oz = 0
    this.sw = false
    // What frames of doors, low walls on a roof, stairs and rails are made of.
    this.trim = ['steel', DARK]; this.wash = 'panel'; this.steps = ['grate', '#c9ced0']; this.bar = YELLOW
    this.taken = []
    this.spots = []
    this.nests = []
    this.solids = []
    this.looks = []
    this.ladders = []
    this.rails = []
    this.lamps = []
    this.signs = []
    // What comes and goes in a survival: see horde.js.
    this.gates = []
    // Shutters: see doors.js.
    this.doors = []
  }

  // What is built in f is only there at times. o: { open, shut } are the rounds
  // from which on it is open, and shut again.
  gate(o, f) {
    const g = { id: this.gates.length, ...o, boxes: [] }, n = this.solids.length, k = this.looks.length
    this.gates.push(g)
    f(this)
    for (const b of this.solids.slice(n)) { b.gate = g.id; g.boxes.push(b) }
    for (const b of this.looks.slice(k)) b.gate = g.id
    return g
  }

  // A shutter: f builds it, shut. (x, z) is its middle, w how wide it is, along x
  // or z, and h how far it goes up.
  door(x, z, along, w, h, f, near = 2.5, y = 0) {
    const n = this.solids.length, k = this.looks.length, id = 1000 + this.doors.length, [X, Z] = this.at(x, z), t = (along === 'x') !== this.sw
    f(this)
    for (const b of this.looks.slice(k)) b.gate = id
    this.doors.push({ id, x: X, z: Z, y, h, near, dx: t ? w / 2 : 0, dz: t ? 0 : w / 2, open: 0, wait: 0, boxes: this.solids.slice(n).map(b => { b.gate = id; return [b, b.y1, b.y2] }) })
  }

  // Where a point is on the map.
  at(x, z) { const { fx, fz, ox, oz } = this; return this.sw ? [z * fx + ox, x * fz + oz] : [x * fx + ox, z * fz + oz] }
  // Does something the other way around: mirrored along x, or z, or both, which
  // is a half turn.
  turned(fx, fz, f) {
    const { fx: a, fz: b } = this
    this.fx = a * (this.sw ? fz : fx); this.fz = b * (this.sw ? fx : fz)
    f(this)
    this.fx = a; this.fz = b
  }
  // Does something around another point.
  moved(x, z, f) {
    const { ox, oz } = this;
    [this.ox, this.oz] = this.at(x, z)
    f(this)
    this.ox = ox; this.oz = oz
  }
  // Does something with x and z changed for each other: what was along the map
  // is across it.
  across(f) {
    this.sw = !this.sw
    f(this)
    this.sw = !this.sw
  }
  // Where that is on the map, the smaller ends first.
  area(x1, z1, x2, z2) {
    const [a, b] = this.at(x1, z1), [c, d] = this.at(x2, z2)
    return [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)]
  }
  // How much there may be around a place: 0 where it is open, more than 1 where
  // things stand close. In patches all over the map. Now and then
  // all of a height above or below the ground is open: quick, and seen by everyone.
  lies(x, z, y = 0) {
    [x, z] = this.at(x, z)
    const roll = (a, b, c) => { const n = Math.imul(a * 73856093 ^ b * 19349663 ^ c * 83492791 ^ this.salt, 2654435761), h = Math.imul(n ^ n >>> 15, 2246822519); return ((h ^ h >>> 13) >>> 0) / 4294967296 }
    const level = Math.round(y / 2), v = roll(Math.floor(x / 10 + .37), Math.floor(z / 10 + .21), level)
    if (v < this.gaps || level && roll(977, 131, level) < .35) return 0
    return (v - this.gaps) / (1 - this.gaps) < .6 ? this.full : this.full * 1.7
  }
  // Where something may stand. y1 to y2 is how high up it counts.
  take(x1, z1, x2, z2, y1 = 0, y2 = y1 + 3, kind = 'thing') {
    const [a, b, c, d] = this.area(x1, z1, x2, z2)
    this.taken.push({ x1: a, z1: b, x2: c, z2: d, y1, y2, kind })
  }
  // gap: how much room there has to be to other things. Ways and doors are kept
  // free, but one may stand right beside them.
  // within: also inside of a house, which takes all of its ground.
  free(x1, z1, x2, z2, y1 = 0, y2 = y1 + 3, gap = 0, within = false) {
    const [a, b, c, d] = this.area(x1, z1, x2, z2)
    return !this.taken.some(t => { if (within && t.kind === 'house') return false; const g = t.kind === 'way' ? 0 : gap; return t.y1 < y2 && t.y2 > y1 && t.x1 < c + g && t.x2 > a - g && t.z1 < d + g && t.z2 > b - g })
  }
  // Whether nobody has to walk here.
  open(x1, z1, x2, z2, y1 = 0, y2 = y1 + 3) {
    const [a, b, c, d] = this.area(x1, z1, x2, z2)
    return !this.taken.some(t => t.kind === 'way' && t.y1 < y2 && t.y2 > y1 && t.x1 < c && t.x2 > a && t.z1 < d && t.z2 > b)
  }
  spot(x, y, z) { const [a, c] = this.at(x, z); this.spots.push([a, y, c]) }
  nest(x, y, z) { const [a, c] = this.at(x, z); this.nests.push([a, y, c]) }
  // Which way north, south, east or west of something is on the map.
  way(face) {
    const [x, z] = { e: [1, 0], w: [-1, 0], s: [0, 1], n: [0, -1] }[face], a = (this.sw ? z : x) * this.fx, b = (this.sw ? x : z) * this.fz
    return a > 0 ? 'e' : a < 0 ? 'w' : b > 0 ? 's' : 'n'
  }
  sign(s) { const [x, z] = this.at(s.x, s.z); this.signs.push({ ...s, x, z, face: this.way(s.face) }) }

  // Solid, and seen unless m is missing. thin: bullets go through.
  box(x1, y1, z1, x2, y2, z2, m, c = '#ffffff', more) {
    const [a, n, e, s] = this.area(x1, z1, x2, z2), b = { x1: a, y1: Math.min(y1, y2), z1: n, x2: e, y2: Math.max(y1, y2), z2: s, m, c, ...more }
    if (this.sw && b.up) b.up = b.up === 'x' ? 'z' : 'x'
    this.solids.push(b)
    if (m) this.looks.push(b)
    return b
  }

  // Only seen.
  look(x1, y1, z1, x2, y2, z2, m, c = '#ffffff', more) {
    const [a, n, e, s] = this.area(x1, z1, x2, z2)
    this.looks.push({ x1: a, y1: Math.min(y1, y2), z1: n, x2: e, y2: Math.max(y1, y2), z2: s, m, c, ...more })
  }

  // A round thing from one point to another. Upright ones and those along an
  // axis can be solid.
  tube(ax, ay, az, bx, by, bz, r, m, c = '#ffffff', { solid = false, sides = 10, cap = true, r2 = r, jag = 0 } = {}) {
    const [x1, z1] = this.at(ax, az), [x2, z2] = this.at(bx, bz)
    this.looks.push({ tube: true, a: [x1, ay, z1], b: [x2, by, z2], r, r2, m, c, sides, cap, ...jag && { jag } })
    if (!solid) return
    const lo = Math.min(ay, by), hi = Math.max(ay, by)
    if (ax === bx && az === bz) for (const [p, q] of r < .7 ? [[.88, .88]] : [[.95, .38], [.38, .95], [.74, .74]]) this.box(ax - r * p, lo, az - r * q, ax + r * p, hi, az + r * q)
    else for (const [p, q] of [[.93, .45], [.45, .93], [.74, .74]]) {
      if (az === bz) this.box(ax, ay - r * p, az - r * q, bx, ay + r * p, az + r * q)
      else this.box(ax - r * q, ay - r * p, az, ax + r * q, ay + r * p, bz)
    }
  }

  // Only seen: a part of a tube, and what is between two outlines [[x, y, z], ...].
  // See mesh.js.
  shell(ax, ay, az, bx, by, bz, r, from, to, m, c = '#ffffff', { r2 = r, sides = 22, inner = false, edge } = {}) {
    const [x1, z1] = this.at(ax, az), [x2, z2] = this.at(bx, bz)
    this.looks.push({ shell: true, a: [x1, ay, z1], b: [x2, by, z2], r, r2, from, to, m, c, sides, inner, edge })
  }
  hull(a, e, m, c = '#ffffff') { const on = l => l.map(([x, y, z]) => { const [u, v] = this.at(x, z); return [u, y, v] }); this.looks.push({ hull: true, a: on(a), b: on(e), m, c }) }

  // A floor with holes in it, its top at y.
  slab(x1, z1, x2, z2, y, thick, m, c, holes = []) {
    let parts = [[x1, z1, x2, z2]]
    for (const [a, b, d, e] of holes) parts = parts.flatMap(([p, q, r, s]) => {
      if (a >= r || d <= p || b >= s || e <= q) return [[p, q, r, s]]
      const l = Math.max(a, p), n = Math.max(b, q), o = Math.min(d, r), u = Math.min(e, s)
      return [[p, q, r, n], [p, u, r, s], [p, n, l, u], [o, n, r, u]].filter(v => v[2] - v[0] > .001 && v[3] - v[1] > .001)
    })
    for (const [p, q, r, s] of parts) this.box(p, y - thick, q, r, y, s, m, c)
  }

  // A wall along x or z at a place across, with openings [from, to, low, high].
  wall(along, at, from, to, y1, y2, m, c, openings = [], thick = .3) {
    const put = (a, b, lo, hi, mat = m, more) => {
      if (b - a < .001 || hi - lo < .001) return
      if (along === 'x') this.box(a, lo, at - thick / 2, b, hi, at + thick / 2, mat, c, more)
      else this.box(at - thick / 2, lo, a, at + thick / 2, hi, b, mat, c, more)
    }
    const frame = (a, b, lo, hi) => {
      const t = thick / 2 + .05, w = .1
      const f = (p, q, r, s) => along === 'x' ? this.look(p, r, at - t, q, s, at + t, ...this.trim) : this.look(at - t, r, p, at + t, s, q, ...this.trim)
      f(a - w, a, lo, hi + w); f(b, b + w, lo, hi + w); f(a, b, hi, hi + w)
      if (lo > y1 + .1) f(a - w, b + w, lo - w, lo)
    }
    let x = from
    for (const [a, b, lo = 0, hi = 2.4] of openings.toSorted((p, q) => p[0] - q[0])) {
      put(x, a, y1, y2)
      put(a, b, y1, y1 + lo)
      put(a, b, y1 + hi, y2)
      frame(a, b, y1 + lo, y1 + hi)
      // Bullets and looks go through a window, people do not.
      if (lo > .5) put(a, b, y1 + lo, y1 + hi, null, { thin: true })
      x = b
    }
    put(x, to, y1, y2)
  }

  // dir: the way that goes up. (x, z) is the low end, in the middle of it.
  stairs(x, z, dir, y1, y2, wide = 2, m = this.steps[0], c = this.steps[1]) {
    const n = Math.round((y2 - y1) / .25), rise = (y2 - y1) / n, run = .36, w = wide / 2
    const dx = dir === 'e' ? 1 : dir === 'w' ? -1 : 0, dz = dir === 's' ? 1 : dir === 'n' ? -1 : 0
    for (let i = 0; i < n; i++) {
      const a = i * run, b = a + run, top = y1 + rise * (i + 1), low = Math.max(y1, top - .32)
      this.box(x + dx * a - Math.abs(dz) * w, low, z + dz * a - Math.abs(dx) * w, x + dx * b + Math.abs(dz) * w, top, z + dz * b + Math.abs(dx) * w, m, c, { step: true })
    }
    const len = n * run
    for (const s of [-1, 1]) {
      const px = x + Math.abs(dz) * s * (w + .04), pz = z + Math.abs(dx) * s * (w + .04)
      this.beam(px, y1 + .1, pz, px + dx * len, y2 - .05, pz + dz * len, .09, this.bar, .3)
      this.beam(px, y1 + 1.05, pz, px + dx * len, y2 + 1, pz + dz * len, .05, this.bar)
      for (let k = 0; k <= 3; k++) { const t = k / 3; this.beam(px + dx * len * t, y1 + (y2 - y1) * t, pz + dz * len * t, px + dx * len * t, y1 + (y2 - y1) * t + 1.02, pz + dz * len * t, .05, this.bar) }
      // The sides are closed, so that nobody walks off by accident.
      for (let k = 0; k < 4; k++) {
        const a = len * k / 4, b = len * (k + 1) / 4, y = y1 + (y2 - y1) * (k + 1) / 4
        this.box(px + dx * a - .03, y - 1, pz + dz * a - .03, px + dx * b + .03, y + 1, pz + dz * b + .03, null, '', { thin: true })
      }
    }
    return [x + dx * len, z + dz * len]
  }

  beam(ax, ay, az, bx, by, bz, w, c = GRAY, h = w, m = 'paint') { const [x1, z1] = this.at(ax, az), [x2, z2] = this.at(bx, bz); this.looks.push({ beam: true, a: [x1, ay, z1], b: [x2, by, z2], w, h, m, c }) }

  // A railing. Bullets go through, one can jump over it.
  rail(x1, z1, x2, z2, y, c = this.bar) { this.edge(x1, z1, x2, z2, y, (...a) => this.bars(...a, c)) }
  // Remembers what stands along an edge, so that a gap can still be cut into it:
  // see extras.js.
  edge(x1, z1, x2, z2, y, make) {
    const n = this.solids.length, k = this.looks.length, [a, b, c, d] = this.area(x1, z1, x2, z2)
    make(x1, z1, x2, z2, y)
    this.rails.push({ x1: a, z1: b, x2: c, z2: d, y, make, solids: this.solids.slice(n), looks: this.looks.slice(k) })
  }
  bars(x1, z1, x2, z2, y, c) {
    const len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(len / 2))
    this.box(Math.min(x1, x2) - .04, y, Math.min(z1, z2) - .04, Math.max(x1, x2) + .04, y + 1.05, Math.max(z1, z2) + .04, null, '', { thin: true, rail: true })
    for (const h of [.55, 1.05]) this.beam(x1, y + h, z1, x2, y + h, z2, .06, c)
    this.beam(x1, y + .08, z1, x2, y + .08, z2, .04, c, .16)
    for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, z = z1 + (z2 - z1) * i / n; this.beam(x, y, z, x, y + 1.05, z, .06, c) }
  }
  // All around, but for the gaps [side, from, to].
  fence(x1, z1, x2, z2, y, gaps = [], make = (...a) => this.rail(...a)) {
    for (const [s, a, b, at] of [['n', x1, x2, z1], ['s', x1, x2, z2], ['w', z1, z2, x1], ['e', z1, z2, x2]]) {
      let p = a
      const seg = (u, v) => { if (v - u > .05) s === 'n' || s === 's' ? make(u, at, v, at, y) : make(at, u, at, v, y) }
      for (const [, g, h] of gaps.filter(g => g[0] === s).sort((q, r) => q[1] - r[1])) { seg(p, g); p = h }
      seg(p, b)
    }
  }
  // A low wall that stops bullets.
  parapet(high, c) {
    const { wash } = this, t = .14
    return (...a) => this.edge(...a, (x1, z1, x2, z2, y) => {
      this.box(Math.min(x1, x2) - (x1 === x2 ? t : 0), y, Math.min(z1, z2) - (z1 === z2 ? t : 0), Math.max(x1, x2) + (x1 === x2 ? t : 0), y + high, Math.max(z1, z2) + (z1 === z2 ? t : 0), wash, c)
      this.look(Math.min(x1, x2) - t - .03, y + high, Math.min(z1, z2) - t - .03, Math.max(x1, x2) + t + .03, y + high + .06, Math.max(z1, z2) + t + .03, ...(wash === 'panel' ? ['steel', DARK] : [wash, c]))
    })
  }

  // (x, z) is where one hangs, dir the way one looks while climbing.
  ladder(x, z, dir, y1, y2) {
    const dx = dir === 'e' ? 1 : dir === 'w' ? -1 : 0, dz = dir === 's' ? 1 : dir === 'n' ? -1 : 0
    const [X, Z] = this.at(x, z), to = this.way(dir)
    this.ladders.push({ x: X, z: Z, x1: X - .62, x2: X + .62, z1: Z - .62, z2: Z + .62, y1, y2, dx: to === 'e' ? 1 : to === 'w' ? -1 : 0, dz: to === 's' ? 1 : to === 'n' ? -1 : 0 })
    this.take(x - .8 - Math.abs(dz) * .1, z - .8 - Math.abs(dx) * .1, x + .8 + Math.abs(dz) * .1, z + .8 + Math.abs(dx) * .1, y1, y2 + 2, 'way')
    this.take(x + dx * 1.3 - .8, z + dz * 1.3 - .8, x + dx * 1.3 + .8, z + dz * 1.3 + .8, y2, y2 + 2, 'way')
    const px = x + dx * .42, pz = z + dz * .42
    // Something to lean on, or one would climb in under the floor above.
    this.box(px - Math.abs(dz) * .4 - Math.abs(dx) * .04, y1, pz - Math.abs(dx) * .4 - Math.abs(dz) * .04, px + Math.abs(dz) * .4 + Math.abs(dx) * .04, y2 - .02, pz + Math.abs(dx) * .4 + Math.abs(dz) * .04, null, '', { thin: true })
    for (const s of [-1, 1]) this.beam(px + dz * s * .28, y1, pz + dx * s * .28, px + dz * s * .28, y2 + 1, pz + dx * s * .28, .07, this.bar)
    for (let y = y1 + .3; y < y2 + .1; y += .33) this.beam(px + dz * .28, y, pz + dx * .28, px - dz * .28, y, pz - dx * .28, .045, this.bar)
  }

  lamp(x, y, z, bright = 1) {
    const [X, Z] = this.at(x, z)
    this.lamps.push({ x: X, y: y - .25, z: Z, bright })
    this.look(x - .3, y - .1, z - .09, x + .3, y, z + .09, 'glow')
  }

  container(x, y, z, along, c, open = false) {
    const l = 3.05, w = 1.22, h = 2.6, a_ = l
    const [a, b] = along === 'x' ? [l, w] : [w, l]
    if (!open) this.box(x - a, y, z - b, x + a, y + h, z + b, 'corr', c, { up: along })
    else {
      this.box(x - a, y, z - b, x + a, y + .1, z + b, 'steel', DARK)
      this.box(x - a, y + h - .1, z - b, x + a, y + h, z + b, 'corr', c)
      for (const s of [-1, 1]) along === 'x' ? this.box(x - a, y + .1, z + s * (b - .05) - .05, x + a, y + h - .1, z + s * (b - .05) + .05, 'corr', c) : this.box(x + s * (a - .05) - .05, y + .1, z - b, x + s * (a - .05) + .05, y + h - .1, z + b, 'corr', c)
    }
    for (const p of [-1, 1]) for (const q of [-1, 1]) this.look(x + p * a - .08, y, z + q * b - .08, x + p * a + .08, y + h + .01, z + q * b + .08, 'steel', c)
    if (open) return
    // One end is a wall, the other has the doors: rods to lock them, with handles.
    const put = (u, y1, v, w, y2, q, m, k) => along === 'x' ? this.look(x + u, y1, z + v, x + w, y2, z + q, m, k) : this.look(x + v, y1, z + u, x + q, y2, z + w, m, k)
    put(a_, y + .1, -.025, a_ + .02, y + h - .1, .025, 'steel', DARK); put(-a_ - .03, y + h - .16, -1.1, -a_, y + h - .04, 1.1, 'steel', c); put(-a_ - .03, y + .04, -1.1, -a_, y + .18, 1.1, 'steel', c)
    for (const v of [-.86, -.32, .32, .86]) { put(a_, y + .1, v - .02, a_ + .05, y + h - .1, v + .02, 'steel', '#aeb4b6'); put(a_ + .02, y + 1.02, v < 0 ? v : v - .3, a_ + .07, y + 1.07, v < 0 ? v + .3 : v, 'steel', '#aeb4b6') }
  }
  // Rock, snow, scrap: rough to look at, two boxes to walk into.
  rock(x, y, z, w, h, d, m, c = '#ffffff') {
    this.look(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, m, c, { rock: 1 + (this.q() * 1e6 | 0) })
    this.box(x - w * .43, y, z - d * .43, x + w * .43, y + h * .55, z + d * .43)
    this.box(x - w * .3, y + h * .55, z - d * .3, x + w * .3, y + h * .92, z + d * .3)
  }
  crate(x, y, z, s = 1.2, c = '#b08a5c') { this.box(x - s / 2, y, z - s / 2, x + s / 2, y + s, z + s / 2, 'crate', c) }
  barrel(x, y, z, c = BLUE) {
    this.tube(x, y, z, x, y + .95, z, .32, 'paint', c, { solid: true, sides: 12 })
    for (const h of [.3, .62]) this.tube(x, y + h, z, x, y + h + .04, z, .34, 'paint', c, { sides: 12 })
  }
  machine(x1, z1, x2, z2, y, h, c) {
    this.box(x1, y, z1, x2, y + h, z2, 'panel', c)
    this.look(x1 - .08, y, z1 - .08, x2 + .08, y + .18, z2 + .08, 'steel', DARK)
    this.look(x1 - .05, y + h - .12, z1 - .05, x2 + .05, y + h + .03, z2 + .05, 'steel', DARK)
    const along = x2 - x1 > z2 - z1, mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, n = Math.max(1, Math.floor(Math.max(x2 - x1, z2 - z1) / 1.7))
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const t = (i + .5) / n
      if (along) { const x = x1 + (x2 - x1) * t; this.look(x - .5, y + h * .35, mz + s * ((z2 - z1) / 2 + .02) - .02, x + .5, y + h * .8, mz + s * ((z2 - z1) / 2 + .02) + .02, 'vent', GRAY) }
      else { const z = z1 + (z2 - z1) * t; this.look(mx + s * ((x2 - x1) / 2 + .02) - .02, y + h * .35, z - .5, mx + s * ((x2 - x1) / 2 + .02) + .02, y + h * .8, z + .5, 'vent', GRAY) }
    }
  }
  // Long pipes in a cradle, to hide behind.
  pipes(x, z, along, len, y = 0, c = RUST) {
    const l = len / 2, r = .3
    const put = (off, h) => along === 'x' ? this.tube(x - l, h, z + off, x + l, h, z + off, r, 'paint', c, { sides: 9 }) : this.tube(x + off, h, z - l, x + off, h, z + l, r, 'paint', c, { sides: 9 })
    for (const o of [-.6, 0, .6]) put(o, y + .42)
    for (const o of [-.3, .3]) put(o, y + .94)
    if (along === 'x') this.box(x - l, y, z - .9, x + l, y + .72, z + .9), this.box(x - l, y + .72, z - .6, x + l, y + 1.24, z + .6)
    else this.box(x - .9, y, z - l, x + .9, y + .72, z + l), this.box(x - .6, y + .72, z - l, x + .6, y + 1.24, z + l)
    for (const t of [-.35, .35]) along === 'x' ? this.look(x + t * len - .1, y, z - .98, x + t * len + .1, y + .14, z + .98, 'steel', DARK) : this.look(x - .98, y, z + t * len - .1, x + .98, y + .14, z + t * len + .1, 'steel', DARK)
    for (const t of [-.35, .35]) for (const s of [-1, 1]) along === 'x' ? this.look(x + t * len - .1, y, z + s * .95 - .05, x + t * len + .1, y + 1.1, z + s * .95 + .05, 'steel', DARK) : this.look(x + s * .95 - .05, y, z + t * len - .1, x + s * .95 + .05, y + 1.1, z + t * len + .1, 'steel', DARK)
  }
}
