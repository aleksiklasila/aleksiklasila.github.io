// The solid world is boxes that stand straight, so that a phone can ask a lot of
// it: who walks into what, and what a bullet hits.
export const CELL = 4
export const WIDE = .34, TALL = 1.78, LOW = 1.2, LEDGE = .45

export class World {
  constructor(map) {
    this.boxes = map.solids
    this.ladders = map.ladders
    this.floor = map.sea
    let x1 = 1e9, z1 = 1e9, x2 = -1e9, z2 = -1e9
    for (const b of this.boxes) { x1 = Math.min(x1, b.x1); z1 = Math.min(z1, b.z1); x2 = Math.max(x2, b.x2); z2 = Math.max(z2, b.z2) }
    Object.assign(this, { x1, z1, x2, z2 })
    this.w = Math.ceil((x2 - x1) / CELL) + 1
    this.d = Math.ceil((z2 - z1) / CELL) + 1
    this.cells = Array.from({ length: this.w * this.d }, () => [])
    for (const b of this.boxes) {
      b.seen = 0
      this.each(b.x1, b.z1, b.x2, b.z2, c => c.push(b))
    }
    this.mark = 0
  }

  each(x1, z1, x2, z2, f) {
    const a = Math.max(0, Math.floor((x1 - this.x1) / CELL)), b = Math.min(this.w - 1, Math.floor((x2 - this.x1) / CELL))
    const c = Math.max(0, Math.floor((z1 - this.z1) / CELL)), d = Math.min(this.d - 1, Math.floor((z2 - this.z1) / CELL))
    for (let z = c; z <= d; z++) for (let x = a; x <= b; x++) f(this.cells[z * this.w + x])
  }

  // Calls f for every box that overlaps this one, until f says true.
  touch(x1, y1, z1, x2, y2, z2, f) {
    const a = Math.max(0, Math.floor((x1 - this.x1) / CELL)), b = Math.min(this.w - 1, Math.floor((x2 - this.x1) / CELL))
    const c = Math.max(0, Math.floor((z1 - this.z1) / CELL)), d = Math.min(this.d - 1, Math.floor((z2 - this.z1) / CELL))
    const mark = ++this.mark
    for (let z = c; z <= d; z++) for (let x = a; x <= b; x++) for (const o of this.cells[z * this.w + x]) {
      if (o.seen === mark || o.off || o.x1 >= x2 || o.x2 <= x1 || o.z1 >= z2 || o.z2 <= z1 || o.y1 >= y2 || o.y2 <= y1) continue
      o.seen = mark
      if (f(o)) return true
    }
    return false
  }

  // These two are asked most of all, by far: without a function for each box.
  free(x, y, z, tall = TALL, wide = WIDE) {
    const x1 = x - wide, x2 = x + wide, z1 = z - wide, z2 = z + wide, y1 = y + .001, y2 = y + tall, { cells, w } = this
    const a = Math.max(0, Math.floor((x1 - this.x1) / CELL)), b = Math.min(w - 1, Math.floor((x2 - this.x1) / CELL)), c = Math.max(0, Math.floor((z1 - this.z1) / CELL)), d = Math.min(this.d - 1, Math.floor((z2 - this.z1) / CELL))
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) {
      const l = cells[j * w + i]
      for (let k = 0; k < l.length; k++) { const o = l[k]; if (o.y2 > y1 && o.y1 < y2 && o.x1 < x2 && o.x2 > x1 && o.z1 < z2 && o.z2 > z1 && !o.off) return false }
    }
    return true
  }

  // The highest top under someone here, not above y + up.
  under(x, y, z, up = .05, wide = WIDE) {
    const x1 = x - wide, x2 = x + wide, z1 = z - wide, z2 = z + wide, most = y + up, { cells, w } = this
    const a = Math.max(0, Math.floor((x1 - this.x1) / CELL)), b = Math.min(w - 1, Math.floor((x2 - this.x1) / CELL)), c = Math.max(0, Math.floor((z1 - this.z1) / CELL)), d = Math.min(this.d - 1, Math.floor((z2 - this.z1) / CELL))
    let best = -Infinity
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) {
      const l = cells[j * w + i]
      for (let k = 0; k < l.length; k++) { const o = l[k]; if (o.y2 > best && o.y2 <= most && o.y2 > -100 && o.x1 < x2 && o.x2 > x1 && o.z1 < z2 && o.z2 > z1 && !o.off) best = o.y2 }
    }
    return best
  }

  // Whether all of this is one floor at a height, and nothing on it.
  plain(x1, z1, x2, z2, y, tall = TALL) {
    const top = y + .002, roof = y + tall, { cells, w } = this
    const a = Math.max(0, Math.floor((x1 - this.x1) / CELL)), b = Math.min(w - 1, Math.floor((x2 - this.x1) / CELL)), c = Math.max(0, Math.floor((z1 - this.z1) / CELL)), d = Math.min(this.d - 1, Math.floor((z2 - this.z1) / CELL))
    let floor = false
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) {
      const l = cells[j * w + i]
      for (let k = 0; k < l.length; k++) {
        const o = l[k]
        if (o.off || o.y1 >= roof || o.y2 < y - .002 || o.x1 >= x2 || o.x2 <= x1 || o.z1 >= z2 || o.z2 <= z1) continue
        if (o.y2 > top) return false
        if (o.x1 <= x1 && o.x2 >= x2 && o.z1 <= z1 && o.z2 >= z2) floor = true
      }
    }
    return floor
  }

  // How far a ray gets. Rails and glass let bullets through.
  ray(ox, oy, oz, dx, dy, dz, max, out) {
    const mark = ++this.mark, ix = 1 / dx, iy = 1 / dy, iz = 1 / dz
    let cx = Math.floor((ox - this.x1) / CELL), cz = Math.floor((oz - this.z1) / CELL)
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1
    let tx = dx ? ((cx + (dx > 0)) * CELL + this.x1 - ox) * ix : Infinity, tz = dz ? ((cz + (dz > 0)) * CELL + this.z1 - oz) * iz : Infinity
    const ax = Math.abs(CELL * ix), az = Math.abs(CELL * iz)
    let best = max, hit = null, axis = 0, t0 = 0
    while (t0 < best) {
      if (cx >= 0 && cz >= 0 && cx < this.w && cz < this.d) for (const b of this.cells[cz * this.w + cx]) {
        if (b.seen === mark || b.thin || b.off) continue
        b.seen = mark
        let a = -Infinity, e = Infinity, k = 0
        if (dx) { const p = (b.x1 - ox) * ix, q = (b.x2 - ox) * ix, lo = Math.min(p, q); if (lo > a) { a = lo; k = 0 } e = Math.min(e, Math.max(p, q)) } else if (ox <= b.x1 || ox >= b.x2) continue
        if (dy) { const p = (b.y1 - oy) * iy, q = (b.y2 - oy) * iy, lo = Math.min(p, q); if (lo > a) { a = lo; k = 1 } e = Math.min(e, Math.max(p, q)) } else if (oy <= b.y1 || oy >= b.y2) continue
        if (dz) { const p = (b.z1 - oz) * iz, q = (b.z2 - oz) * iz, lo = Math.min(p, q); if (lo > a) { a = lo; k = 2 } e = Math.min(e, Math.max(p, q)) } else if (oz <= b.z1 || oz >= b.z2) continue
        if (a <= e && a >= 0 && a < best) { best = a; hit = b; axis = k }
      }
      if (tx < tz) { t0 = tx; tx += ax; cx += sx; if (cx < 0 && sx < 0 || cx >= this.w && sx > 0) break } else { t0 = tz; tz += az; cz += sz; if (cz < 0 && sz < 0 || cz >= this.d && sz > 0) break }
    }
    if (out) { out.box = hit; out.nx = hit && axis === 0 ? -sx : 0; out.ny = hit && axis === 1 ? (dy > 0 ? -1 : 1) : 0; out.nz = hit && axis === 2 ? -sz : 0 }
    return best
  }

  // Can one point see the other?
  sees(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz)
    return d < .01 || this.ray(ax, ay, az, dx / d, dy / d, dz / d, d) >= d
  }
}

const RUN = 5.2, SLIDE = 9, SLIDES = .7, REACH = 1.5, SPRINT = 1.42, CROUCH = .5, AIM = .55, GRAVITY = 19, JUMP = 6.4, CLIMB = 3.6

const upright = p => TALL - (TALL - LOW) * p.low
// How high one can be hit: animals have a height of their own, see zeds.js.
export const tall = p => p.high || upright(p)
export const eye = p => 1.62 - .56 * p.low

function side(world, p, axis, by, h) {
  const at = p[axis] + by, x = axis === 'x' ? at : p.x, z = axis === 'z' ? at : p.z
  let top = -Infinity, stop = by > 0 ? Infinity : -Infinity
  const lo = axis + 1, hi = axis + 2
  world.touch(x - WIDE, p.y + .001, z - WIDE, x + WIDE, p.y + h, z + WIDE, b => {
    top = Math.max(top, b.y2)
    stop = by > 0 ? Math.min(stop, b[lo] - WIDE - 1e-4) : Math.max(stop, b[hi] + WIDE + 1e-4)
    return false
  })
  if (top === -Infinity) { p[axis] = at; return true }
  // Low things are stepped on, also at the end of a jump.
  if (top - p.y <= LEDGE && p.vy < 3 && world.free(x, top, z, h)) {
    p[axis] = at
    p.lift = (p.lift || 0) + top - p.y
    p.y = top
    p.vy = Math.max(0, p.vy)
    return true
  }
  // Never backwards, in case it stands inside something.
  if (by > 0 ? stop > p[axis] : stop < p[axis]) p[axis] = stop
  p['v' + axis] = 0
  return false
}

// One step of walking, jumping and falling. want: x to the right and z ahead,
// both from -1 to 1, and jump, low, sprint, aim.
export function walk(world, p, want, dt, pace = 1) {
  const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw)
  let wx = want.x || 0, wz = want.z || 0
  const len = Math.hypot(wx, wz)
  if (len > 1) { wx /= len; wz /= len }
  p.running = !!want.sprint && wz > .55 && !want.low && !want.aim && len > .7
  const was = p.low
  p.low = want.low ? Math.min(1, p.low + dt * 7) : Math.max(0, p.low - dt * 7)
  if (p.low < was && !world.free(p.x, p.y, p.z, upright(p))) p.low = was
  // Down while running: a slide, that goes on by itself for a moment.
  p.slid = Math.max(0, (p.slid || 0) - dt)
  if (want.low && !p.wasLow && p.ran && p.ground && p.slid <= 0) {
    const v = Math.hypot(p.vx, p.vz) || 1, k = Math.max(v, SLIDE * pace) / v
    p.slide = SLIDES; p.slid = 1.5; p.vx *= k; p.vz *= k
  }
  p.ran = p.running && p.ground
  p.wasLow = want.low
  p.slide = p.ground && want.low ? Math.max(0, (p.slide || 0) - dt) : 0
  const speed = RUN * pace * (p.running ? SPRINT : 1) * (want.aim && !p.running ? AIM : 1) * (1 - (1 - CROUCH) * p.low)
  const gx = (wx * cos - wz * sin) * speed, gz = (-wx * sin - wz * cos) * speed
  const grip = Math.min(1, dt * (p.slide > 0 ? 1.1 : p.ground ? 13 : 3.2))
  if (p.ground || gx || gz) { p.vx += (gx - p.vx) * grip; p.vz += (gz - p.vz) * grip }

  let l = null
  for (const o of world.ladders) if (p.x > o.x1 && p.x < o.x2 && p.z > o.z1 && p.z < o.z2 && p.y > o.y1 - .2 && p.y < o.y2 + .1) { l = o; break }
  p.climbs = false
  p.rung = l
  if (l && !p.off) {
    const to = (gx * l.dx + gz * l.dz) / (speed || 1)
    if (to > .25 && p.y < l.y2) { p.vy = CLIMB; p.climbs = true }
    else if (to <= .25 && !p.ground && p.vy <= .5) {
      p.climbs = true
      p.vy = to < -.25 ? -CLIMB : 0
      if (l.dx) p.vx = 0; else p.vz = 0
    }
    // One keeps to the middle of it.
    if (p.climbs && !p.ground) { if (l.dx) p.vz = Math.max(-2.5, Math.min(2.5, (l.z - p.z) * 7)); else p.vx = Math.max(-2.5, Math.min(2.5, (l.x - p.x) * 7)) }
    if (p.climbs && want.jump) { p.vy = 3; p.vx = -l.dx * 4; p.vz = -l.dz * 4; p.climbs = false; p.off = .4 }
  }
  p.off = Math.max(0, (p.off || 0) - dt)
  if (!p.climbs) {
    // A moment of grace at an edge, and for a press just before landing.
    p.air = p.ground ? 0 : (p.air || 0) + dt
    if (want.jump) p.asks = .12; else p.asks = Math.max(0, (p.asks || 0) - dt)
    if (p.asks > 0 && p.air < .1 && p.vy <= .1) { p.vy = JUMP; p.asks = 0; p.air = 1; p.ground = false; p.leapt = true }
    p.vy = Math.max(-21, p.vy - GRAVITY * dt)
    if ((want.jump || !p.ground) && wz > .3 && !(p.pulls > 0)) pullUp(world, p, -sin, -cos)
    if (p.pulls > 0) {
      p.pulls -= dt
      if (p.y < p.top + .02) { p.vy = 5.6; p.ground = false } else { p.pulls = 0; p.vy = 0; p.vx = -sin * 3.4; p.vz = -cos * 3.4 }
    }
  } else p.pulls = 0

  const h = upright(p)
  if (p.vx) side(world, p, 'x', p.vx * dt, h)
  if (p.vz) side(world, p, 'z', p.vz * dt, h)

  const y = p.y + p.vy * dt
  p.fell = 0
  if (p.vy <= 0) {
    // On the way down a stair the feet stay on it.
    const reach = p.ground && !p.climbs ? LEDGE : 0
    let top = -Infinity
    world.touch(p.x - WIDE, y - reach, p.z - WIDE, p.x + WIDE, p.y + .05, p.z + WIDE, b => { if (b.y2 <= p.y + .05 && b.y2 > top) top = b.y2; return false })
    if (top >= y - reach) {
      if (!p.ground) p.fell = -p.vy
      else p.lift = (p.lift || 0) + top - p.y
      p.y = top; p.vy = 0; p.ground = true
    } else { p.y = y; p.ground = false }
  } else {
    let roof = Infinity
    world.touch(p.x - WIDE, p.y + h - .05, p.z - WIDE, p.x + WIDE, y + h, p.z + WIDE, b => { if (b.y1 >= p.y + h - .06) roof = Math.min(roof, b.y1); return false })
    if (roof < Infinity) { p.y = Math.max(p.y, roof - h - .001); p.vy = 0 } else p.y = y
    p.ground = false
  }
}

// Hands on a ledge ahead that is too high to step on, but not too high to climb.
function pullUp(world, p, fx, fz) {
  const x = p.x + fx * .6, z = p.z + fz * .6
  let top = -Infinity
  world.touch(x - .16, p.y + LEDGE, z - .16, x + .16, p.y + 3, z + .16, b => { if (!b.thin && b.y2 > top) top = b.y2; return false })
  const h = top - p.y
  if (h < LEDGE + .05 || h > (p.ground ? REACH : REACH - .3) || !world.free(x, top, z, LOW, .3) || !world.free(p.x, p.y, p.z, h + LOW, .3)) return
  p.pulls = .5; p.top = top
}

// One step of a thrown grenade.
const out = {}
export function fly(world, n, dt) {
  n.vy -= 15 * dt
  const v = Math.hypot(n.vx, n.vy, n.vz), go = v * dt
  if (go < 1e-5) return
  const dx = n.vx / v, dy = n.vy / v, dz = n.vz / v, t = world.ray(n.x, n.y, n.z, dx, dy, dz, go + .08, out)
  if (!out.box) { n.x += dx * go; n.y += dy * go; n.z += dz * go; return }
  const k = Math.max(0, t - .08)
  n.x += dx * k; n.y += dy * k; n.z += dz * k
  const dot = n.vx * out.nx + n.vy * out.ny + n.vz * out.nz
  n.vx = (n.vx - 1.45 * dot * out.nx) * .72
  n.vy = (n.vy - 1.45 * dot * out.ny) * .72
  n.vz = (n.vz - 1.45 * dot * out.nz) * .72
  n.hit = Math.abs(dot)
  if (out.ny > 0 && Math.abs(n.vy) < .6) n.vy = 0
}
