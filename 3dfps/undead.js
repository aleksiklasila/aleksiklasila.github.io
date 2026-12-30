// How the dead look and move. They have the bones of a soldier, but no gun: their
// arms are their own. Poses after the way the dead of the cinema go: reaching ahead,
// dragging a leg, a wide swing back before the blow.
import { ink } from './mesh.js'
import { Clay, GLOSS } from './models.js'
import { Form, heap, bare, clip, folds, noise, ease } from './sculpt.js'
import { follows, settle, face, hand, JOINT, HEAD, CHEST } from './body.js'
import { Soldier, bounds, FAR } from './soldier.js'
import { recipe, ask, get } from './forge.js'

// Brighter than any cloth, to be seen in the dark.
const glow = (c, k = 5) => ink(c).map(v => v * k)
const SKIN = ['#7e8070', '#8f8876', '#717873', '#8d7b6c'], DARK = '#17191a', BLOOD = '#4a100c', BONE = '#c9bd9c', STEEL = '#59636a'
Object.assign(GLOSS, { [BONE]: .4, [STEEL]: .7, [BLOOD]: .6 })
// What they were, by where they are: upper body, legs, and something on top.
const WAS = {
  house: [['#5a6272', '#3a3e48', ''], ['#7c5446', '#403f49', ''], ['#676a4c', '#4a4437', 'hat']],
  street: [['#6a7280', '#2e323b', 'tie'], ['#8a5042', '#434d5c', ''], ['#4d5a52', '#3d4149', 'vest']],
  tunnel: [['#b07a26', '#474d57', 'helmet'], ['#515e6a', '#383e45', 'helmet'], ['#6b614f', '#444038', 'vest']],
  cube: [['#a8a08c', '#a09a86', 'number'], ['#959d9e', '#8c9496', 'number'], ['#ae9c80', '#a29276', 'number']],
  ferry: [['#c25e26', '#343e49', 'float'], ['#dcd8ca', '#2a3543', 'cap'], ['#38526e', '#2a3543', '']]
}
// wide: how broad. thin: how much flesh is gone. gait: which of the ways to go.
const KINDS = {
  walker: { thin: .75, jaw: .016 },
  runner: { thin: .95, jaw: .026, wide: .92, eyes: '#ff7a3a', hood: true },
  welder: { thin: .4, jaw: 0, eyes: '#8fe0ff', mask: true, cloth: ['#4c4438', '#34322e'], skin: '#7c7466' },
  hulk: { thin: .1, jaw: .012, wide: 1.5, eyes: '#ff9a3a', plates: true, cloth: ['', '#3c4347'], skin: '#7d8783', strong: 1 },
  bloater: { thin: .0, jaw: .02, wide: 1.12, belly: true, eyes: '#c8f05a', cloth: ['', '#4c5138'], skin: '#8b9160' },
  spitter: { thin: 1, jaw: .042, eyes: '#8cff6a', neck: .13, cloth: ['#59664c', '#40473a'], skin: '#808a74' },
  // Those of a quarantine: soldiers they were.
  sick: { thin: .6, jaw: .02, eyes: '#ff5a3a', cloth: ['#4b5138', '#3f4433'], kit: true },
  host: { thin: .85, jaw: .036, wide: 1.16, eyes: '#ffd24a', cloth: ['', '#3a3530'], skin: '#8a6a5a', kit: false },
  boss: { thin: .35, jaw: .032, wide: 1.36, eyes: '#ffd24a', red: true, cloth: ['', '#33110f'], skin: '#8a2a20', strong: 1 }
}
const warps = {}
// The shoulders get the most of it, the head and the feet little.
const warp = kind => warps[kind] ??= (({ wide = 1, neck = 0 }) => p => {
  const [x, y, z] = settle(p)
  const w = 1 + (wide - 1) * (.3 + .7 * ease(.6, 1.2, y) * (1 - .82 * ease(1.44, 1.56, y)))
  return [x * w, y + neck * ease(1.45, 1.57, y), z * (1 + (w - 1) * .75) - neck * .75 * ease(1.45, 1.6, y)]
})(KINDS[kind])

function shape(kind, look, site, coarse) {
  const k = KINDS[kind], was = (WAS[site] || WAS.house)[look % 3], top = k.cloth?.[0] ?? was[0], low = k.cloth?.[1] || was[1], extra = kind === 'walker' || kind === 'runner' ? was[2] : k.kit ? 'gear' : '', skin = k.skin || SKIN[look % SKIN.length]
  const out = heap(), add = f => f.skin(out, follows, coarse), { thin, strong } = k, s0 = look * 3.7 + kind.length, X = ([x, y, z], s) => [x * s, y, z], J = JOINT
  // Rotten skin: veins, spots, and red where it is open.
  const rot = (x, y, z, w) => { const n = noise(x * 9 + s0, y * 9, z * 9), m = noise(x * 24, y * 24 + s0, z * 24), v = Math.abs(noise(x * 15 + s0, y * 11, z * 15) - .5) < .035 ? .72 : 1; for (let i = 0; i < 3; i++) w.ink[i] *= (.62 + n * .55 + m * .18) * (i === 1 ? 1 : v) }
  const ribs = (x, y, z) => { const a = Math.abs(x), r = ease(1.08, 1.14, y) * ease(1.36, 1.3, y) * ease(.0, .03, a); return z < .06 ? -Math.max(0, Math.sin((y + a * .55) * 128)) * .0055 * r * thin : 0 }

  // ---- the body itself
  const flesh = new Form(.033, { color: skin, k: .045, gloss: k.red ? .5 : .24, stain: k.red ? .5 : .2 })
  flesh.egg(0, 1.275, -.008, .158 - thin * .014, .19, .11).egg(0, 1.075, .006, .142 - thin * .03, .15, .1 - thin * .018).egg(0, .93, .004, .15, .085, .108).limb([-.13, 1.405, .012], [.13, 1.405, .012], .055 - thin * .012, .055 - thin * .012).egg(0, 1.44, .035, .085, .055, .06)
  flesh.both(s => flesh.limb([s * .02, 1.405, -.075], [s * .15, 1.425, -.035], .011, .012, { k: .012 }))
  if (thin > .5) { for (let i = 0; i < 9; i++) flesh.egg(0, 1.42 - i * .052, .098 - Math.abs(i - 3) * .004, .013, .017, .017, { k: .014 }); flesh.both(s => flesh.egg(s * .075, 1.32, .085, .055, .075, .022, { k: .02, rz: s * .25 })) }
  if (strong) flesh.both(s => { flesh.egg(s * .075, 1.325, -.095, .082, .058, .042, { k: .02 }).egg(s * .13, 1.42, .03, .075, .06, .06).egg(s * .09, 1.26, .085, .07, .12, .045, { k: .025 }); for (let i = 0; i < 3; i++) flesh.egg(s * .034, 1.2 - i * .062, -.103 + i * .004, .034, .029, .018, { k: .012 }) })
  if (k.belly) flesh.egg(0, 1.1, -.07, .235, .235, .225, { k: .06 }).egg(.09, 1.02, -.1, .15, .13, .15, { k: .05 }).both(s => flesh.egg(s * .1, 1.32, -.08, .085, .06, .07))
  flesh.bump = (x, y, z) => ribs(x, y, z) + (k.belly ? -Math.max(0, noise(x * 17, y * 17, z * 17) - .62) * .09 : (noise(x * 16, y * 16, z * 16) - .5) * .006)
  flesh.paint = rot
  add(flesh)
  const arms = new Form(.024, { color: skin, k: .022, tag: 'arm', gloss: k.red ? .5 : .24, stain: k.red ? .5 : .22 }), fat = k.belly ? 1.35 : strong ? 1.32 : 1 - thin * .22, sleeve = k.mask ? 2 : look % 2 || kind === 'spitter' ? 1 : 0
  arms.both(s => { arms.egg(s * .182, 1.392, .008, .05 * fat, .058 * fat, .05 * fat).limb(X(J.arm, s), X(J.elbow, s), .046 * fat, .038 * fat).egg(s * .225, 1.27, -.006, .042 * fat, .085, .043 * fat).limb(X(J.elbow, s), X([.308, .925, -.007], s), .036 * fat, .024 * fat).egg(s * .278, 1.07, .012, .037 * fat, .085, .036 * fat); if (thin > .5) arms.egg(s * .264, 1.135, .045, .017, .02, .015) })
  arms.paint = rot
  add(arms)
  for (const s of [-1, 1]) { const h = hand(s, { color: k.mask ? '#5a4630' : skin, curl: .22, claw: k.red ? 2.6 : 1, nail: k.red ? BONE : '#2b241c', size: .0145 }); if (!k.mask) h.paint = (x, y, z, w) => { rot(x, y, z, w); w.stain = ease(.95, .82, y) * .75 } ; add(h) }
  // Legs: trousers, one of them torn off below the knee.
  const bareLeg = kind === 'walker' || kind === 'runner' || kind === 'spitter' || strong || k.belly, torn = look % 2 ? 1 : -1, legs = new Form(.031, { color: low, k: .032, tag: 'leg', gloss: .06, stain: .16 }), wide = strong || k.belly ? 1.12 : .93
  legs.egg(0, .925, .004, .155 + (k.belly ? .03 : 0), .088, .112 + (k.belly ? .03 : 0), { tag: 'body' }).both(s => { const cut = bareLeg && s === torn; legs.limb([s * .086, .87, .004], X(J.knee, s), .084 * wide, .06 * wide); if (cut) legs.limb(X(J.knee, s), [s * .109, .4, 0], .061 * wide, .066 * wide); else legs.limb(X(J.knee, s), [s * .114, .14, .024], .06 * wide, .064 * wide) })
  legs.bump = (x, y, z) => folds(x, y, z, 7 + look) * .016 + (y < .46 ? Math.max(0, noise(x * 30, 1, z * 30) - .45) * .05 : 0)
  legs.paint = (x, y, z, w) => { const d = ease(.7, .1, y) * .5 + noise(x * 6, y * 6 + s0, z * 6) * .3; for (let i = 0; i < 3; i++) w.ink[i] = w.ink[i] * (1 - d) + [.06, .05, .035][i] * d }
  add(legs)
  const shins = new Form(.022, { color: skin, k: .018, tag: 'leg', gloss: .22, stain: .3 })
  shins.both(s => { if (bareLeg && s === torn) shins.limb(X(J.knee, s), [s * .114, .13, .022], .045 * wide, .031 * wide).egg(s * .114, .33, .024, .044 * wide, .09, .043 * wide); shins.limb([s * .114, .16, .022], [s * .115, .08, .024], .034, .034, { tag: 'foot' }).slab(s * .118, .038, -.03, .04, .03, .1, .024, { tag: 'foot' }); for (let i = 0; i < 4; i++) shins.egg(s * (.092 + i * .0175), .024, -.128 + i * i * .0035, .0115, .012, .02, { tag: 'foot', k: .006 }) })
  shins.paint = (x, y, z, w) => { rot(x, y, z, w); if (y < .1) for (let i = 0; i < 3; i++) w.ink[i] *= .7 }
  if (bareLeg) add(shins)
  else { const b = new Form(.024, { color: '#2c2620', k: .018, tag: 'foot', gloss: .3, stain: .1 }); b.both(s => b.limb([s * .114, .2, .022], [s * .115, .09, .022], .056, .048).slab(s * .118, .046, -.03, .046, .042, .115, .03).slab(s * .118, .014, -.035, .05, .014, .13, .012, { color: DARK, k: .004 })); add(b) }

  // ---- what is left of the clothes
  if (top) {
    const c = new Form(.031, { color: top, k: .035, gloss: .05, stain: .3 })
    c.egg(0, 1.27, -.006, .172, .19, .122).egg(0, 1.06, .004, .156, .15, .113).limb([-.14, 1.405, .01], [.14, 1.405, .01], .061, .061).egg(0, 1.44, .03, .1, .052, .066).both(s => { if (sleeve || s === torn) c.limb([s * .15, 1.4, .01], [s * .225, 1.265, .016], .068, .062, { tag: 'arm' }) })
    c.egg(0, 1.505, -.03, .075, .075, .09, { cut: true, k: .008 }).slab(0, .88, 0, .3, .07, .3, .02, { cut: true, k: .004 })
    if (!k.mask) { c.egg(.07 * torn, 1.19, -.12, .065, .085, .07, { cut: true, k: .004, rz: .5 }).egg(-.09 * torn, 1.02, -.09, .045, .04, .08, { cut: true, k: .004 }).egg(-.06 * torn, 1.3, .12, .035, .1, .05, { cut: true, k: .004, rz: .35 }); if (kind === 'spitter') c.egg(0, 1.35, -.11, .07, .16, .06, { cut: true, k: .004 }) }
    c.bump = (x, y, z) => folds(x, y, z, 2 + look) * .017 + (y < 1.02 ? Math.max(0, noise(x * 26 + s0, 1, z * 26) - .4) * .06 : 0)
    c.paint = (x, y, z, w) => { const d = noise(x * 6, y * 5 + s0, z * 6) * .34, near = Math.hypot(x - .07 * torn, y - 1.19) < .12 && z < 0; if (near) w.stain = .72; for (let i = 0; i < 3; i++) w.ink[i] = w.ink[i] * (1 - d) + .035 * d }
    add(c)
    if (sleeve === 2) { const l = new Form(.026, { color: top, k: .03, tag: 'arm', gloss: .05, stain: .12 }); l.both(s => l.limb(X(J.arm, s), X(J.elbow, s), .06, .05).limb(X(J.elbow, s), X([.306, .935, -.006], s), .05, .042)); l.bump = (x, y, z) => folds(x, y, z, 5) * .015; add(l) }
  }
  if (k.hood) { const h = new Form(.021, { color: top, k: .02, tag: 'head', gloss: .05, stain: .25 }); h.egg(0, 1.675, .022, .104, .122, .122).egg(0, 1.51, .035, .1, .06, .085, { tag: 'body' }).egg(0, 1.635, -.1, .076, .105, .12, { cut: true, k: .012 }); h.bump = (x, y, z) => folds(x, y, z, 3) * .014; add(h) }
  if (k.mask) {
    const a = new Form(.022, { color: '#6b5033', k: .012, gloss: .3, stain: .2 })
    a.slab(0, 1.2, -.125, .13, .16, .012, .01).slab(0, .84, -.12, .15, .22, .014, .01, { tag: 'body' }).slab(0, 1.0, 0, .168, .016, .13, .012, { color: '#33291d' }).both(s => a.limb([s * .1, 1.34, -.12], [s * .06, 1.45, .06], .012, .012, { color: '#33291d' }))
    a.bump = (x, y, z) => folds(x, y, z, 6) * .012; a.paint = rot
    add(a)
    const m = new Form(.0175, { color: '#474f54', k: .014, tag: 'head', gloss: .65, soft: .004, stain: .14 })
    m.egg(0, 1.655, -.02, .118, .15, .135).slab(0, 1.66, .13, .2, .2, .125, .02, { cut: true, k: .006 }).slab(0, 1.705, -.145, .068, .036, .03, .008, { cut: true, k: .004 }).slab(0, 1.525, -.12, .07, .02, .035, .012, { k: .02 }).limb([-.112, 1.68, .01], [.112, 1.68, .01], .016, .016, { color: '#22282b' })
    m.paint = (x, y, z, w) => { const n = noise(x * 28, y * 28, z * 28); for (let i = 0; i < 3; i++) w.ink[i] *= .7 + n * .5; if (n > .66) { w.ink[0] = .16; w.ink[1] = .07; w.ink[2] = .03; w.gloss = .1 } }
    add(m)
  }
  if (k.plates) {
    const a = new Form(.024, { color: '#5b666c', k: .006, gloss: .6, soft: .004, stain: .2 })
    a.egg(0, 1.26, -.015, .186, .175, .158).slab(0, 1.0, 0, .3, .1, .3, .01, { cut: true, k: .004 }).egg(0, 1.49, -.01, .1, .1, .15, { cut: true, k: .004 }).both(s => a.egg(s * .2, 1.42, .005, .085, .075, .095, { tag: 'arm' }).slab(s * .2, 1.3, 0, .2, .05, .2, .01, { cut: true, k: .002, tag: 'arm' }).slab(s * .285, 1.045, .01, .045, .085, .052, .014, { tag: 'arm' }).slab(s * .107, .5, -.065, .055, .075, .03, .02, { tag: 'leg' }))
    a.paint = (x, y, z, w) => { const n = noise(x * 20 + s0, y * 20, z * 20), l = Math.abs(((y * 9.5) % 1 + 1) % 1 - .5) > .47 ? .45 : 1; for (let i = 0; i < 3; i++) w.ink[i] *= (.65 + n * .55) * l; if (n > .64) { w.ink[0] = .2; w.ink[1] = .085; w.ink[2] = .035; w.gloss = .08 } }
    add(a)
  }
  if (extra === 'vest' || extra === 'float') {
    const c = extra === 'vest' ? '#b8c23a' : '#d9702a', a = new Form(.025, { color: c, k: .012, gloss: .14, stain: .34 })
    a.slab(0, 1.235, -.002, .168, .215, .134, .09).slab(0, 1.475, 0, .08, .1, .3, .03, { cut: true, k: .01 }).slab(0, 1.2, -.16, .014, .25, .1, .004, { cut: true, k: .004 })
    if (extra === 'float') a.both(s => a.egg(s * .085, 1.27, -.11, .062, .14, .055, { k: .02 }).egg(s * .07, 1.47, .06, .05, .04, .05))
    a.paint = (x, y, z, w) => { if (Math.abs(y - 1.14) < .02 || extra === 'vest' && Math.abs(Math.abs(x) - .1) < .018 || extra === 'float' && Math.abs(y - 1.32) < .02) { w.ink[0] = w.ink[1] = w.ink[2] = .5; w.gloss = .5 } rot(x, y, z, w) }
    add(a)
  }

  // What is left of the gear of a soldier.
  if (extra === 'gear') {
    const a = new Form(.021, { color: ['#33372b', '#3a3a38', '#46402f'][look % 3], k: .01, gloss: .12, stain: .4 })
    a.slab(0, 1.235, -.002, .172, .17, .136, .07).slab(0, 1.475, 0, .085, .1, .3, .03, { cut: true, k: .01 }).egg(.1 * torn, 1.13, -.13, .075, .07, .09, { cut: true, k: .006, rz: .6 })
    for (const x of [-.1, -.035, .03]) a.slab(x, 1.12, -.142, .026, .042, .02, .01, { color: '#2b2d25' })
    a.slab(0, 1.25, .15, .1, .12, .035, .02).slab(0, .985, 0, .166, .022, .122, .014, { color: '#24241f' }).both(s => a.slab(s * .1, 1.43, -.01, .024, .03, .12, .012))
    a.bump = (x, y, z) => folds(x, y, z, 4) * .008; a.paint = rot
    add(a)
  }

  // ---- the head
  const f = face({ color: skin, thin, jaw: k.jaw, size: .0135, form: { stain: k.red ? .45 : .14, gloss: .28 }, paint(x, y, z, w) { rot(x, y, z, w); const m = ease(.06, .02, Math.hypot(x, (y - 1.572 + k.jaw) * .9)) * ease(-.03, -.08, z); w.stain = Math.max(w.stain, m * .8) } })
  add(f)
  if (extra === 'helmet') { const h = new Form(.02, { color: look ? '#c0a62e' : '#b9502a', k: .01, tag: 'head', gloss: .5, stain: .22 }); h.egg(0, 1.705, .008, .104, .1, .13).slab(0, 1.58, 0, .2, .112, .2, .01, { cut: true, k: .004 }).egg(0, 1.698, -.012, .118, .009, .152, { k: .008 }).slab(0, 1.79, .01, .016, .02, .1, .01, { k: .012 }); add(h) }
  else if (extra === 'hat' || extra === 'cap') { const c = extra === 'cap' ? '#d6d3c6' : '#4a4436', h = new Form(.02, { color: c, k: .012, tag: 'head', gloss: .06, stain: .24 }); h.egg(0, 1.715, .014, .09, .075, .108).slab(0, 1.58, 0, .2, .122, .2, .01, { cut: true, k: .005 }).slab(0, 1.706, -.122, .066, .011, .058, .009, { rx: -.2, color: extra === 'cap' ? DARK : c }); add(h) }
  else if (!k.hood && !k.mask && !strong && !k.belly) { const h = new Form(.0165, { color: ['#241e18', '#4a4138', '#1b1a19'][look % 3], k: .016, tag: 'head', gloss: .14, stain: .12 }); h.egg(0, 1.712, .024, .081, .083, .098).egg(0, 1.64, .07, .06, .07, .045).egg(0, 1.655, -.095, .095, .083, .085, { cut: true, k: .012 }).egg(.07 * torn, 1.76, .05, .035, .04, .05, { cut: true, k: .01 }); h.bump = (x, y, z) => (noise(x * 60, y * 14, z * 60) - .5) * .02; add(h) }

  const seen = bare(out)
  if (coarse < 2) {
    // The small things: eyes, teeth, spikes.
    const c = new Clay(), d = new Clay(), big = k.red ? 1.25 : 1, jy = .089 - k.jaw * .5
    if (k.mask) c.box(0, .205, -.13, .128, .062, .006, glow('#5cc4ff', 1.1), { cut: .2 }).box(0, .205, -.133, .008, .066, .006, DARK)
    else {
      for (const s of [-1, 1]) c.lump(s * .031, .155, -.093, .024, .021, .02, '#b9ad8c', { soft: 1 }).lump(s * .0305, .1545, -.1025, .0135 * big, .0135 * big, .007, glow(k.eyes || '#ffd98a', 3.4), { soft: 1 })
      for (let i = -3; i <= 3; i++) { const x = i * .0062, z = -.0975 + i * i * .0011, h = .009 + (i * 7 + look & 3) * .0012; if ((i + look) % 5) c.box(x, jy + .008 + k.jaw * .5, z, .0052, h * big, .005, BONE, { top: 1, cut: .3 }); if ((i * 3 + look) % 4) c.box(x * .92, jy - .01 - k.jaw * .52, z + .006, .005, h * big, .005, BONE, { top: .7, cut: .3 }) }
    }
    if (k.red) {
      for (const s of [-1, 1]) { c.limb([s * .055, .24, -.03], [s * .115, .315, -.03], .019, .014, BONE, 8).limb([s * .115, .315, -.03], [s * .1, .42, -.085], .014, .002, BONE, 8); for (const [x, y, z, l] of [[.14, .42, .03, .15], [.19, .38, .05, .12], [.1, .45, .06, .12]]) d.limb([s * x, y, z], [s * (x + l * .5), y + l, z + l * .35], .021, .002, BONE, 7) }
      for (let i = 0; i < 6; i++) d.limb([0, .36 - i * .07, .095], [0, .41 - i * .07, .2 - i * .01], .017, .002, BONE, 6)
      for (const [x, y, r] of [[0, .27, .25], [.022, .2, -.4], [-.02, .15, .45], [.012, .1, -.2]]) d.box(x, y, -.128, .012, .085, .012, glow('#ff5a1c', 2.2), { rz: r, cut: .4 })
    }
    if (k.belly) for (const [x, y, z, r] of [[.13, .13, -.24, .05], [-.12, .02, -.265, .062], [.03, .17, -.27, .045], [-.17, .16, -.18, .05], [.19, -.02, -.2, .055], [0, -.08, -.27, .04], [.08, .05, -.29, .035]]) d.lump(x, y, z, r, r, r * .8, glow('#b6d63c', 1.25), { soft: .95 })
    if (k.neck) { d.lump(0, .455, -.052, .062, .06, .05, glow('#8adf4a', .7), { soft: .9 }); c.lump(0, jy - .004, -.066, .026, .03, .022, glow('#8cff4a', 1.8), { soft: .9 }) }
    if (k.plates) { for (const s of [-1, 1]) for (const [x, y, z] of [[.08, .3, -.155], [.13, .22, -.135], [.08, .12, -.15]]) d.lump(s * x, y, z, .018, .018, .012, STEEL, { soft: .9 }); d.rod(0, .2, .2, .05, .26, '#7a3f22', { rx: 1.57, sides: 12 }).rod(0, .35, .2, .02, .05, STEEL, { rx: 1.57 }) }
    if (extra === 'tie') d.side([[-.139, .36], [-.146, .1], [-.15, .1], [-.144, .36]], .042, '#7c2420', { x: .012 })
    if (extra === 'number') d.box(-.085, .27, -.129, .075, .034, .004, '#d9d2bc').box(-.1, .27, -.132, .02, .018, .003, DARK).box(-.072, .27, -.132, .024, .018, .003, DARK)
    if (extra === 'helmet') c.lump(0, .235, -.128, .045, .04, .035, glow('#fff0c0', 1.5))
    clip(seen, c, HEAD, J.head); clip(seen, d, CHEST, J.chest)
  }
  const w = warp(kind)
  for (let i = 0; i < seen.p.length; i += 3) [seen.p[i], seen.p[i + 1], seen.p[i + 2]] = w([seen.p[i], seen.p[i + 1], seen.p[i + 2]])
  return seen
}
recipe('undead', shape)
const form = (...a) => { const g = get('undead', a, a[3] > 1) || form(a[0], a[1], a[2], FAR); return g.boundingSphere ? g : bounds(g, 2.6) }
// Only the plain ones are not all the same.
const looks = kind => kind === 'walker' || kind === 'runner' || kind === 'sick' ? 3 : 1
// All that may come on this map, before the first of them does.
export const ready = map => { for (const c of [FAR, 1]) for (const k of ['walker', 'runner', ...map.foes]) for (let i = 0; i < looks(k); i++) ask('undead', [k, i, map.site, c]) }

// The infected of a match among people, and the hands of those who become one.
export const infected = map => { for (let i = 0; i < 3; i++) { for (const c of [FAR, 1]) ask('undead', ['sick', i, map.site, c]); for (const s of [-1, 1]) ask('claw', [i, s]) } for (const c of [FAR, 1]) ask('undead', ['host', 0, map.site, c]) }

const mix = (a, b, t) => a + (b - a) * t
export class Undead extends Soldier {
  constructor(p, material, site) {
    super(p, material, coarse => form(p.zed, p.look % looks(p.zed), site, coarse), warp(p.zed))
    this.own = true
    this.root.scale.setScalar(p.size || 1)
    this.swing = this.howl = 0
    // Nobody walks like anyone else.
    this.odd = p.id * 1.7 % 1; this.lame = p.id % 3
  }
  hold() { }
  claw() { this.swing = 1; this.side = !this.side }
  roar() { this.howl = 1 }
  show(p, dt) {
    this.swing = Math.max(0, this.swing - dt * 1.7)
    this.howl = Math.max(0, this.howl - dt * 1.2)
    this.fast = (this.fast || 0) + ((Math.hypot(p.vx, p.vz) > 3 ? 1 : 0) - (this.fast || 0)) * Math.min(1, dt * 5)
    super.show({ ...p, pitch: 0 }, dt)
  }
  carry(p, dt, f) {
    const s = this.swing, t = this.phase, o = this.odd, up = 1 - f, h = Math.sin(this.howl * Math.PI) * up, r = this.fast, k = KINDS[p.zed || this.p.zed], big = this.p.size > 1.3, both = big || k.strong, wave = Math.sin(t), slow = this.p.zed === 'walker' || this.p.zed === 'spitter' ? 1 - r : 0
    // Far back to one side, then across.
    const back = s > .55 ? ease(1, .55, s) : 0, blow = s && s <= .55 ? 1 : 0, hit = blow ? ease(.55, .28, s) * ease(0, .2, s) : 0, side = this.side ? 1 : -1
    this.chest.rotation.x += (mix(-.12 - o * .16, -.4, r) - (k.strong ? .1 : 0) + back * .2 - hit * .34 + h * .55) * up
    this.chest.rotation.y += (wave * .1 * (1 + r) + side * (back * .62 - hit * .5) * (both ? .2 : 1)) * up
    this.chest.rotation.z = (Math.sin(t + .6) * .08 * slow + (o - .5) * .2) * up
    // The neck runs ahead, the head hangs to one side.
    this.head.rotation.set((mix(.02, .36, r) - (o > .6 ? .16 : 0) * slow + h * .45 + hit * .2) * up - f * .35, (Math.sin(t * .37 + o * 9) * .12 - side * (back - hit) * .3) * up, (o - .5) * .62 * up + f * .4)
    this.arms.forEach(([a, b], i) => {
      const way = i ? 1 : -1, on = both || i === +!!this.side, swing = Math.sin(t + i * Math.PI)
      // Three ways to go: both arms ahead, one of them hanging, or bent and low.
      const [u, e, w] = this.lame === 0 ? [1.32 + swing * .07 + o * .14, .22 + o * .2, .06] : this.lame === 1 ? (i === (o > .5 ? 1 : 0) ? [.12 + swing * .16, .22, .1] : [1.15 + swing * .06, .5, .12]) : [.42 + swing * .1, .95 + o * .3, .22]
      let x = mix(u, 1.2 + swing * .34, r), y = mix(e, .42 - swing * .3, r), z = mix(w, .16, r)
      if (k.strong || k.belly) { x = .28 + swing * mix(.28, .75, r); y = .5 + r * .5; z = k.strong ? .34 : .42 }
      if (on && s) { x = mix(mix(x, 1.05, back), 1.25, hit); y = mix(mix(y, .7, back), .18, hit); z = mix(mix(z, 1.25, back), -.3, hit) + 0; if (blow) { x = mix(x, 1.05 - (1 - hit) * .3, .6) } }
      x = mix(x, both ? .9 : .5, h); y = mix(y, .8, h); z = mix(z, 1, h)
      a.rotation.set(x * up + f * (i ? 2.5 : .5), way * (on && hit ? -.35 * hit : 0) * up, way * (z * up + f * (i ? .3 : .75)))
      b.rotation.set(y * up + f * (i ? .5 : .9), 0, 0)
    })
    // One leg only follows.
    if (slow && this.lame !== 2) { const [a, b, c] = this.legs[o > .5 ? 1 : 0]; a.rotation.x = mix(a.rotation.x, a.rotation.x * .45 - .12, slow * up); b.rotation.x = mix(b.rotation.x, -.12, slow * .8 * up); c.rotation.y = (o > .5 ? -.5 : .5) * slow * up } else for (const l of this.legs) l[2].rotation.y = 0
  }
}
