// What each creature does with the place it is in, see Dead in zeds.js. A habit is
// asked on every step while there is someone to get, and gives how to go: { x, z }
// as for walk(), and pace. Or true when it has moved on its own. Or nothing: then it
// just comes closer, as all of them do.
import { clamp, turn, yawTo, STEP } from './shared.js'
import { LEDGE } from './physics.js'

// How far below a ceiling the feet of one are that hangs from it, for size 1.
export const HANG = .95

// To a point, while looking at another one.
function to(d, x, z, look, pace = 1, low = false) {
  const { p } = d, dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz) || 1, k = Math.min(1, l * 1.5) / l
  p.yaw += clamp(turn(p.yaw, look ? yawTo(look.x - p.x, look.z - p.z) + (look.by || 0) : yawTo(dx, dz)), -7 * STEP, 7 * STEP)
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw)
  return { x: (dx * c - dz * s) * k, z: -(dx * s + dz * c) * k, pace, low }
}
// A point at far from q, seen from there turned by angle from where p is.
const around = (p, q, angle, far) => { const a = Math.atan2(p.x - q.x, p.z - q.z) + angle; return [q.x + Math.sin(a) * far, q.z + Math.cos(a) * far] }
const open = (d, x, z) => d.nav.walks(d.p.x, d.p.y, d.p.z, x, z) !== null
const eyes = (g, p, q) => g.world.sees(p.x, p.y + .9, p.z, q.x, q.y + 1.4, q.z)

// Goes around someone, until its nerve is good enough. Turns when the way ends.
function circles(d, q, far, pace, low) {
  d.side ??= d.tick % 2 ? 1 : -1
  let [x, z] = around(d.p, q, d.side * .6, far)
  if (d.tick % 5 === 0 || d.clear === undefined) { d.clear = open(d, x, z); if (!d.clear) { d.side = -d.side; [x, z] = around(d.p, q, d.side * .6, far); d.clear = open(d, x, z) } }
  return d.clear ? to(d, x, z, q, pace, low) : null
}
// Away from someone, looking at them.
function backs(d, q, pace) { const [x, z] = around(d.p, q, 0, Math.hypot(d.p.x - q.x, d.p.z - q.z) + 1.6); return open(d, x, z) ? to(d, x, z, q, pace) : null }

// Hounds go around someone, low, and wait for one of them to be the first. After a
// bite they are gone again.
function hound(d, g, q, far, level) {
  if (!level || far > 9 || !d.straight) { d.nerve = null; return }
  if (d.rest > .1 && far < 4.5) return backs(d, q, 1.1)
  if (d.nerve === null || d.nerve === undefined) d.nerve = .7 + g.dice() * 1.5
  if (d.rush > 0 || d.roar > 0) return
  // Not all of them wait: one is always coming.
  if ((d.nerve -= STEP) > 0 && far > 2.4 && g.soldiers.some(o => o !== d.p && o.alive && o.zed && o.brain?.prey === q && o.brain.nerve <= 0)) return circles(d, q, 4.8, 1.25, true)
  if (d.nerve < -3) d.nerve = null
}

// Raptors do not come from the front: they run past on one side, and jump from there.
function raptor(d, g, q, far, level) {
  if (d.rush > 0 || d.roar > 0) return
  // After a bite it is off again, and comes from another side.
  if (d.rest > .1 && level && far < 5) { d.flanks = 1.5 + g.dice() * 1.4; d.side = d.tick % 3 ? d.side : -d.side; return backs(d, q, 1.05) }
  if (!level || far > 14 || far < 2.3 || d.flanks <= 0) { if (far > 15) d.flanks = 2.4; return }
  d.flanks = (d.flanks ?? 2.4) - STEP
  if (!d.straight && !eyes(g, d.p, q)) return
  // Is it already where the other one does not look?
  const seen = Math.cos(turn(q.yaw, yawTo(d.p.x - q.x, d.p.z - q.z)))
  if (seen < .1 && far < 7) { d.flanks = 0; d.cool = Math.min(d.cool, .05); return }
  const way = circles(d, q, Math.max(4.6, far * .72), 1.12)
  if (way && d.flanks <= STEP) { d.cool = Math.min(d.cool, .1) }
  return way
}

// Rats are never quite where one shoots, and do not stop to bite.
function rats(d, g, q, far, level) {
  if (d.dart > 0) { d.dart -= STEP; const [x, z] = around(d.p, q, d.side * 1.5, Math.max(1.5, far)); if (open(d, x, z)) return to(d, x, z, null, 1.55) }
  if (!level || far > 1.15) { if (d.straight && far > 2) { const [x, z] = around(d.p, q, Math.sin(d.tick * .09) * .5, far * .75); if (open(d, x, z)) return to(d, x, z, null, 1.05) } return }
  if (!d.rest && eyes(g, d.p, q)) { d.rest = .55; g.say({ e: 'claw', p: d.p.id }); g.hurt(q, d.p.claws * .55, d.p, 'claw', false) }
  // All around the feet.
  const [x, z] = around(d.p, q, 1.2, .55)
  return to(d, x, z, null, .7)
}

// Crabs go sideways, and pull in their eyes when these were hit.
function crab(d, g, q, far, level) {
  const { p } = d
  d.shut = Math.max(-1.2, (d.shut || 0) - STEP); p.guard = d.shut > 0
  // Shut after a bite, and a step to the side.
  if (d.rest > .1 && level && far < 3) { p.guard = true; return circles(d, q, 2, .75, true) }
  if (d.rush > 0 || d.roar > 0 || !level || !d.straight || far > 11 || far < 1.9) return p.guard ? { x: 0, z: 0, pace: 0, low: true } : null
  d.side ??= 1
  if (d.tick % 40 === 0 && g.dice() < .45) d.side = -d.side
  const [x, z] = around(p, q, d.side * .55, far * .7)
  if (!open(d, x, z)) { d.side = -d.side; return }
  return to(d, x, z, { x: q.x, z: q.z, by: d.side * (far > 5 ? 1.05 : .5) }, p.guard ? .45 : 1.15, p.guard)
}

// Those that throw keep away, and look for something to stand behind until they can
// again.
function shy(d, g, q, far, level) {
  if (d.hide) {
    const { p } = d, [x, z] = d.hide
    if (d.cool < .5 || far < 3) d.hide = null
    else if (Math.hypot(x - p.x, z - p.z) > .4) return to(d, x, z, null, 1.3)
    else return to(d, p.x, p.z, q, 0)
  }
  if (level && far < 4.2 && (d.flees = (d.flees ?? 1.6) - STEP) > 0) return backs(d, q, .95)
  if (d.flees < -2.5 || far > 7) d.flees = 1.6
  // Near enough to throw: no closer than that.
  if (far < 11 && d.cool < 1 && eyes(g, d.p, q)) return circles(d, q, Math.max(6, far), .6)
}
// Where one is not seen from, a few steps away.
export function cover(d, g, q) {
  const { p } = d
  for (let i = 0; i < 9; i++) {
    const a = g.dice() * 6.283, r = 2 + g.dice() * 4, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r
    if (!g.world.sees(x, p.y + 1.2, z, q.x, q.y + 1.5, q.z) && open(d, x, z)) { d.hide = [x, z]; return }
  }
}

// Spiders go up where there is a ceiling, come along it, and drop.
function spider(d, g, q, far) {
  const { p } = d, { world } = g, S = p.size
  if (!d.hang) {
    d.up = (d.up ?? .4 + g.dice() * 2.5) - STEP
    // After a bite it springs back, and up again.
    if (d.rest > .1 && far < 4.5 && Math.abs(q.y - p.y) < 1) { d.up = Math.min(d.up, 1); return backs(d, q, 1.2) }
    if (d.up > 0 || !p.ground || d.rush > 0 || d.roar > 0 || d.wind > 0 || far < 2.8 || far > 30 || d.to?.kind) return
    const roof = world.ray(p.x, p.y + 1, p.z, 0, 1, 0, 5) + 1
    if (roof < HANG * S + 1.5 || roof > 5) { d.up = .7; return }
    d.hang = 1; d.ground = p.y; p.climbs = true
    g.say({ e: 'roar', p: p.id })
  }
  // The way is the one on the floor below.
  const y = p.y, near = far < 1.5 || far < 4 && d.over > 1.6
  d.over = far < 6 ? (d.over || 0) + STEP : 0
  p.y = d.ground
  const want = { x: 0, z: 1 }, goes = d.steer(g, want) !== false
  p.y = y
  const pace = p.pace * 5.2 * .92 * want.z, vx = -Math.sin(p.yaw) * pace, vz = -Math.cos(p.yaw) * pace, x = p.x + vx * STEP, z = p.z + vz * STEP
  const under = world.under(x, d.ground, z, LEDGE), above = (x, z) => world.ray(x, d.ground + 1, z, 0, 1, 0, 5) + 1
  // Ahead of it, and as wide as its body.
  const roof = Math.min(above(p.x, p.z), above(p.x + vx * .12, p.z + vz * .12), above(x + vx * .3, z + vz * .3), ...[-.2, .2].flatMap(u => [above(x + u, z - .2), above(x + u, z + .2)])), top = d.ground + roof - HANG * S
  if (!goes || near || d.vault || d.to?.kind || roof > 5.6 || top < d.ground + .5 || Math.abs(under - d.ground) > .8) return drops(d, g, q, far)
  p.vy = clamp((top - y) / STEP, -5, 6); p.y += p.vy * STEP
  // First down to a beam or a door, then on under it.
  const on = p.y <= top + .06 && p.y > top - .9
  p.vx = on ? vx : 0; p.vz = on ? vz : 0
  // Against a pillar there is no way along: down, and up again elsewhere.
  if (on && world.touch(x - .12, p.y + .15, z - .12, x + .12, p.y + .5, z + .12, () => true)) return drops(d, g, q, far)
  if (on) { p.x = x; p.z = z; d.ground = under }
  p.ground = true
  return true
}
function drops(d, g, q, far) {
  const { p } = d, v = Math.min(5, far * 1.8) / (far || 1)
  d.hang = 0; d.over = 0; d.up = 3 + g.dice() * 3
  p.climbs = false; p.ground = false; p.vy = 0; d.at = -1; d.to = null
  if (Math.abs(q.y - d.ground) < 1.5 && far < 5) { p.vx = (q.x - p.x) * v; p.vz = (q.z - p.z) * v }
  g.say({ e: 'roar', p: p.id })
}
// It lets go when it is dead, or put somewhere else.
export function falls(d) { if (d.hang) { d.hang = 0; d.p.climbs = false; d.p.ground = false } }

export const HABITS = { hound, raptor, rats, crab, king: crab, spitter: shy, gasser: shy, spider, crawler: spider, queen: spider }
