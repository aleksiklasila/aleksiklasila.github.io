// A hole from above, small and flat, to know it by.
import { build } from './holes.js'
import { lookOf } from './looks.js'

export function map(canvas, h, w, high) {
  const hole = build(h.place, h.tier, h.seed, h.long), look = lookOf(hole), c = canvas.getContext('2d'), k = Math.min(2, devicePixelRatio || 1), { size } = hole
  canvas.width = w * k; canvas.height = high * k
  // The long side lies along the picture.
  const X = size.x2 - size.x1, Z = size.z2 - size.z1, lies = X >= Z, f = Math.min((w - 8) / (lies ? X : Z), (high - 8) / (lies ? Z : X)) * k, mx = (size.x1 + size.x2) / 2, mz = (size.z1 + size.z2) / 2
  const at = (x, z) => lies ? [w * k / 2 + (x - mx) * f, high * k / 2 + (z - mz) * f] : [w * k / 2 + (z - mz) * f, high * k / 2 - (x - mx) * f]
  const shape = l => { c.beginPath(); l.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...at(...p))); c.closePath() }
  const spot = (x, z, r, color, line) => { c.beginPath(); c.arc(...at(x, z), Math.max(r * f, line ? 2.6 * k : 1), 0, 7); c.fillStyle = color; c.fill(); if (line) { c.strokeStyle = line; c.lineWidth = k; c.stroke() } }
  const ring = p => {
    if (p.kind === 'disc') return Array.from({ length: 28 }, (_, i) => p.world(Math.cos(i / 28 * 6.2832) * p.R, Math.sin(i / 28 * 6.2832) * p.R))
    if (p.kind === 'poly') return p.pts.map(q => p.world(...q))
    const n = p.kind === 'arc' ? 14 : 1, side = t => Array.from({ length: n + 1 }, (_, i) => p.world(p.L * i / n, t))
    return [...side(-p.w / 2), ...side(p.w / 2).reverse()]
  }
  for (const p of hole.pools) if (!p.inner) { const a = Math.cos(p.a), n = Math.sin(p.a); shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const s = u * p.l / 2, t = v * p.w / 2; return [p.x + a * s - n * t, p.z + n * s + a * t] })); c.fillStyle = look.water; c.globalAlpha = .7; c.fill(); c.globalAlpha = 1 }
  const l = hole.patches.map(p => ({ p, r: ring(p), y: p.kind === 'disc' ? p.h(0, 0) : p.h(p.L / 2, 0) })).sort((a, b) => a.y - b.y)
  c.lineJoin = 'round'; c.strokeStyle = look.edge; c.lineWidth = 3 * k
  for (const { r } of l) { shape(r); c.stroke() }
  for (const { p, r } of l) {
    shape(r); c.fillStyle = look.turf; c.fill()
    for (const v of p.voids) if (v.r) spot(...p.world(v.s, v.t), v.r, look.water)
    for (const z of p.zones) if (z.type === 'sand') spot(...p.world(z.s, z.t), Math.min(z.rs, z.rt), '#e2c98a')
  }
  for (const t of hole.tracks) { c.beginPath(); t.pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...at(p[0], p[2]))); c.strokeStyle = '#ff9a3d'; c.lineWidth = 2 * k; c.stroke() }
  // Where a cannon or a gate brings the ball.
  for (const p of hole.pipes) if (p.land) { c.beginPath(); c.moveTo(...at(p.x, p.z)); c.lineTo(...at(p.land[0], p.land[2])); c.setLineDash([3 * k, 3 * k]); c.strokeStyle = '#fff'; c.lineWidth = k; c.stroke(); c.setLineDash([]) }
  for (const p of hole.pipes) spot(p.x, p.z, .16, p.color || '#2b7fe0')
  for (const m of hole.movers) spot(m.x, m.z, .1, '#ffc21a')
  spot(hole.tee.x, hole.tee.z, .1, '#fff', '#0007'); spot(hole.cup.x, hole.cup.z, .13, '#e8342f', '#fff')
}
