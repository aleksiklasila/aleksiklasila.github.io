// What is worn over a face: nobody here shows one. Soldiers and the infected wear
// the same things, on the same head, see face() in body.js. What is soft or round
// is a Form, what is small and sharp goes into a Clay on the head.
import { Form, noise, folds, ease } from './sculpt.js'

const RUBBER = '#26292a', RING = '#4b5154', STRAP = '#2b2c28'
const HEAD = o => ({ tag: 'head', ...o })
const old = much => (x, y, z, w) => { const n = noise(x * 30, y * 30, z * 30); for (let i = 0; i < 3; i++) w.ink[i] *= 1 - much * n }

// ---- a gas mask. twin: a can on each side, or a single one ahead.
export function gasmask({ color = RUBBER, twin = false, size = .0145, much = .35, stain = 0 } = {}) {
  const f = new Form(size, HEAD({ color, k: .016, gloss: .34, soft: .005, stain }))
  f.egg(0, 1.668, -.032, .08, .088, .087).egg(0, 1.603, -.052, .062, .062, .07).egg(0, 1.612, -.112, .034, .032, .028, { k: .02 })
  f.slab(0, 1.65, .115, .2, .2, .1, .01, { cut: true, k: .006 })
  f.both(s => f.limb([s * .07, 1.69, -.02], [s * .084, 1.7, .05], .011, .011, { color: STRAP, k: .006 }).limb([s * .062, 1.6, -.02], [s * .078, 1.62, .06], .01, .01, { color: STRAP, k: .006 }))
  if (twin) f.both(s => f.limb([s * .035, 1.598, -.098], [s * .062, 1.588, -.12], .021, .021, { k: .008 }))
  else f.limb([0, 1.603, -.112], [0, 1.597, -.136], .024, .024, { k: .008 })
  f.paint = old(much)
  return f
}
// Its two windows. glow: what looks out of them, when it is not a living one.
export function lenses(c, { twin = false, can = '#4c5342', glass = '#5f7a80', glow = null, broken = 0 } = {}) {
  for (const s of [-1, 1]) {
    c.rod(s * .034, .163, -.117, .0265, .018, RING, { sides: 14, ry: -s * .2 }).rod(s * .034, .163, -.1185, .0215, .019, broken === s ? '#0c0d0d' : glow || glass, { sides: 14, ry: -s * .2 }, .9)
    if (broken === s) for (const r of [.3, 1.4, 2.4]) c.box(s * .034, .163, -.1295, .04, .0016, .002, '#aab4b4', { rz: r })
  }
  // The cans: a drum with a rim, and holes in its lid.
  const drum = (x, y, z, o) => { const at = (d, X = x) => [X - Math.sin(o.ry) * d, y + Math.sin(o.rx) * d, z - d * Math.cos(o.ry)]; c.rod(...at(.012), .0335, .032, can, { sides: 14, ...o }).rod(...at(.029), .0355, .006, RING, { sides: 14, ...o }).rod(...at(.0335), .021, .004, '#17191a', { sides: 12, ...o }) }
  if (twin) for (const s of [-1, 1]) drum(s * .07, .085, -.128, { ry: -s * .7, rx: -.18 }); else drum(0, .095, -.142, { ry: 0, rx: -.2 })
  return c
}

// ---- cloth over the nose and mouth, down into the collar
export function scarf({ color, size = .016, much = .3, stain = 0, high = 1.638 } = {}) {
  const f = new Form(size, HEAD({ color, k: .02, gloss: .05, stain }))
  f.egg(0, 1.598, -.038, .066, .07, .086).limb([0, 1.628, -.085], [0, 1.6, -.108], .02, .026).egg(0, 1.505, .004, .088, .042, .084, { tag: 'neck' }).egg(0, 1.615, .02, .066, .03, .07)
  f.slab(0, high + .1, -.06, .2, .1, .2, .004, { cut: true, k: .005, rx: .12 }).slab(0, 1.42, 0, .2, .05, .2, .01, { cut: true, k: .004 })
  f.bump = (x, y, z) => folds(x * 1.6, y * 1.6, z * 1.6, 6) * .011
  f.paint = old(much)
  return f
}
// Dark glasses that go around.
export function shades(c, color = '#14181a') {
  for (const s of [-1, 1]) c.lump(s * .0335, .156, -.1, .058, .036, .034, color, { soft: .55, ry: -s * .3 }).box(s * .079, .162, -.04, .005, .01, .1, '#1a1b1b', { ry: s * .06 })
  return c.box(0, .163, -.116, .02, .01, .01, '#1a1b1b')
}
// Goggles over the eyes, one pane.
export function goggles(c, glass = '#4c5f63') {
  return c.box(0, .16, -.108, .142, .06, .04, '#25282a', { cut: .4 }).box(0, .16, -.127, .122, .042, .012, glass, { cut: .35 }, .95).box(0, .162, -.045, .182, .024, .12, STRAP, { cut: .2 })
}
// A sack over the head, with two holes, tied at the neck.
export function sack({ color = '#8a7752', size = .018 } = {}) {
  const f = new Form(size, HEAD({ color, k: .024, gloss: .03, stain: .3 }))
  f.egg(0, 1.68, .002, .098, .125, .118).egg(0, 1.59, -.03, .076, .072, .092).egg(0, 1.505, .006, .1, .034, .092, { tag: 'neck' }).limb([-.07, 1.77, .02], [-.1, 1.8, .03], .024, .008).limb([.07, 1.76, .02], [.105, 1.78, .03], .022, .008)
  f.slab(0, 1.42, 0, .2, .055, .2, .01, { cut: true, k: .004 })
  f.bump = (x, y, z) => folds(x * 1.2, y * 1.2, z * 1.2, 5) * .014
  f.paint = (x, y, z, w) => { const e = ease(.026, .017, Math.hypot(Math.abs(x) - .033, (y - 1.66) * 1.2)) * ease(-.05, -.07, z), seam = Math.abs(x + .004) < .005 && y > 1.7 ? .5 : 0, m = Math.max(e, seam), rope = Math.abs(y - 1.545) < .011 ? .7 : 0; for (let i = 0; i < 3; i++) w.ink[i] *= (1 - m * .95) * (1 - rope) * (.75 + noise(x * 50, y * 50, z * 50) * .4) }
  return f
}
// Steel over the lower half: bars before the mouth.
export function muzzle(c, steel = '#59636a') {
  for (const x of [-.03, -.01, .01, .03]) c.limb([x, .125, -.128 + Math.abs(x) * .3], [x * .9, .05, -.118 + Math.abs(x) * .3], .0052, .0052, steel, 6)
  for (const [y, z] of [[.128, -.122], [.045, -.112]]) for (const s of [-1, 1]) c.limb([0, y, z - .008], [s * .058, y + .002, z + .05], .0085, .0085, steel, 6).limb([s * .058, y + .002, z + .05], [s * .085, y + .03, .02], .0085, .0075, steel, 6)
  return c
}
// Black cloth all over the head but for the eyes: painted on, not another skin.
export const balaclava = (color, w, y) => { const m = Math.min(1, ease(1.638, 1.63, y) + ease(1.672, 1.68, y)); for (let i = 0; i < 3; i++) w.ink[i] += (color[i] - w.ink[i]) * m; if (m > .5) w.gloss = .04 }
