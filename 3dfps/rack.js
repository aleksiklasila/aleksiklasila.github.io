// Guns that lie on the map. One of them belongs to a layout: at a place of its
// own, in a part that opens on the way. It is taken in place of the gun in the
// hands, which then lies there instead. Any mode may lay one with lay().
import { WEAPONS } from './weapons.js'

const ARM = 1.5

// The one within reach, if it is another than those one has.
export const near = (f, p) => p.zed || p.turned ? null : f.packs.find(k => k.gun && Math.hypot(k.x - p.x, k.z - p.z) < ARM && Math.abs(k.y - p.y) < 1.3 && !p.guns.some(g => g.key === k.gun))
export const lay = (g, o) => { const k = { id: ++g.packId, until: Infinity, from: 0, ...o }; g.packs.push(k); g.say({ e: 'pack', ...k, until: undefined, from: undefined }) }

// Into the hands, and out of them what was there. The knife stays.
export function swaps(p, k) {
  let i = p.held
  if (WEAPONS[p.guns[i].key].melee) i = 0
  const old = p.guns[i]
  p.guns[i] = { key: k.gun, mag: k.mag, spare: k.spare }
  p.held = i; p.last = i ? 0 : 1
  p.load = p.wait = p.aim = p.heat = p.owed = 0; p.up = WEAPONS[k.gun].draw
  return old
}
export function grab(g, p, k) {
  const old = swaps(p, k)
  p.took = k.gun
  g.packs = g.packs.filter(o => o !== k)
  g.say({ e: 'took', id: k.id, p: p.id, gun: k.gun, mag: k.mag, spare: k.spare })
  lay(g, { x: k.x, y: k.y, z: k.z, gun: old.key, mag: old.mag, spare: old.spare })
}
// Whoever falls with one leaves it where they fell.
export function leave(g, p, y) {
  const o = p.took && p.guns.find(o => o.key === p.took)
  p.took = null
  if (o) lay(g, { x: p.x, y, z: p.z, gun: o.key, mag: o.mag, spare: o.spare })
}

// The place in a part of the map: far along the way in, and with walls about it.
export function corner(map, part) {
  const { nav, world } = map, far = new Map, from = nav.closest(...part.at, 3, true)
  if (from < 0) return null
  let l = [from], best = null, top = -1
  far.set(from, 0)
  for (let i = 0; i < l.length; i++) for (let v = l[i], k = nav.first[v]; k < nav.first[v + 1]; k++) {
    const u = nav.to[k]
    if (far.has(u) || !nav.main[u] || !nav.goes(k) || nav.x[u] < part.x1 + .7 || nav.x[u] > part.x2 - .7 || nav.z[u] < part.z1 + .7 || nav.z[u] > part.z2 - .7 || Math.abs(nav.y[u] - part.at[1]) > 1) continue
    far.set(u, far.get(v) + 1); l.push(u)
  }
  for (const v of l) {
    const x = nav.x[v], y = nav.y[v], z = nav.z[v], walls = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => !world.sees(x, y + 1, z, x + a * 1.6, y + 1, z + b * 1.6)).length, s = far.get(v) + Math.min(walls, 2) * 5
    if (s > top) { top = s; best = [x, y, z] }
  }
  return best
}
