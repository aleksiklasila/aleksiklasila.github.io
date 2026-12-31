// What only the giants do, see tricks() in zeds.js. Each of these is to be seen
// coming, and there is a way out of it: over the wave with a jump, a few steps back
// from the tail, out of the web.
import { STEP } from './shared.js'

export const TELL = { boss: 'jump over its wave', rex: 'jump over its wave, mind the tail', queen: 'look up, and keep out of the webs', king: 'aim for the eyes, jump over its wave' }
const WAVE = { speed: 10.5, far: 9, dmg: 40 }
export const WEB = { radius: 3, time: 2.2, slow: .4 }

// time: from the first sign of it until it lands. when: d is how far someone is.
export const GREAT = {
  quake: { time: 1, when: d => d < 8, lands(g, p) { (g.waves ??= []).push({ by: p, x: p.x, y: p.y, z: p.z, r: .6, met: new Set() }); g.say({ e: 'quake', p: p.id, x: p.x, y: p.y, z: p.z }) } },
  sweep: { time: .7, when: d => d < 4.4, lands(g, p) {
    const far = 2.1 + p.size
    for (const q of g.soldiers) if (q.alive && !q.zed && Math.hypot(q.x - p.x, q.z - p.z) < far && Math.abs(q.y - p.y) < 1.3 && g.world.sees(p.x, p.y + 1, p.z, q.x, q.y + 1, q.z)) g.hurt(q, p.claws * 1.15, p, 'claw', false)
  } },
  web: { time: .5, when: (d, sees) => d > 3.5 && d < 20 && sees(), lands(g, p, q) {
    const y = p.y + 1.1 * p.size, s = Math.hypot(q.x - p.x, q.z - p.z) / 15, n = g.toss(p, [p.x, y, p.z], [(q.x - p.x) / s, (q.y + .3 - y) / s + 7.5 * s, (q.z - p.z) / s], 2)
    n.left = s + .1; n.dmg = 10; n.radius = WEB.radius
  } }
}

// The waves over the floor. Nobody in the air, or a floor up, feels them.
export function roll(g) {
  if (!g.waves?.length) return
  for (const w of g.waves) {
    const from = w.r; w.r += WAVE.speed * STEP
    for (const q of g.soldiers) {
      if (!q.alive || q.zed || w.met.has(q)) continue
      const d = Math.hypot(q.x - w.x, q.z - w.z)
      if (d > w.r || from > .7 && d < from - .5) continue
      if (!q.ground || Math.abs(q.y - w.y) > 1) { if (d < w.r - .35) w.met.add(q); continue }
      w.met.add(q)
      if (g.world.sees(w.x, w.y + .7, w.z, q.x, q.y + .7, q.z)) g.hurt(q, WAVE.dmg * (1 - d / WAVE.far * .45), w.by, 'claw', false)
    }
  }
  g.waves = g.waves.filter(w => w.r < WAVE.far)
}
// Is one of them about to reach p? For bots.
export const wave = (g, p) => g.waves?.some(w => { const d = Math.hypot(p.x - w.x, p.z - w.z) - w.r; return !w.met.has(p) && d > 0 && d < 1.5 && Math.abs(p.y - w.y) < 1 })
// Whoever is in a web gets nowhere fast. The same here and at the host, as each moves
// itself.
export const webs = (all, e) => { for (const q of all) if (!q.zed && q.alive && Math.hypot(q.x - e.x, q.y + .5 - e.y, q.z - e.z) < WEB.radius) q.stuck = WEB.time }

// The body for it, from the soldier as it is: up on its legs and down, or all around.
export function pose(o, p, dt) {
  if (!o.act) return p
  const t = o.acts += dt, S = o.p.size || 1, up = (a, b) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k) }
  if (t > 1.2 || !p.alive) { o.act = null; return p }
  if (o.act === 'quake') { const k = up(.35, .8) * (1 - Math.max(0, (t - .84) / .16) ** 2); return t < 1 ? { ...p, y: p.y + k * .5 * S, ground: k < .1 } : { ...p, low: 1 } }
  if (o.act === 'sweep') return { ...p, low: t < .45 ? 1 : 0, yaw: p.yaw - up(0, .4) * .6 + up(.42, .95) * (Math.PI * 2 + .6) }
  return p
}
