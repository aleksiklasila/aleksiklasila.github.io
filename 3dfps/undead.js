// How the dead look and move. They have the bones of a soldier, but no gun: their
// arms are their own. Poses after the way the dead of the cinema go: reaching ahead,
// dragging a leg, a wide swing back before the blow.
import { pose } from './giants.js'
import { ink } from './mesh.js'
import { Clay, GLOSS } from './models.js'
import { Form, heap, bare, clip, folds, noise, ease } from './sculpt.js'
import { follows, settle, face, hand, JOINT, HEAD, CHEST } from './body.js'
import { Soldier, bounds, NEAR, FAR } from './soldier.js'
import { gasmask, lenses, scarf, sack, muzzle, balaclava } from './masks.js'
import { recipe, ask, get } from './forge.js'

// Brighter than any cloth, to be seen in the dark.
const glow = (c, k = 5) => ink(c).map(v => v * k)
const SKIN = ['#7e8070', '#8f8876', '#717873', '#8d7b6c'], DARK = '#17191a', BLOOD = '#4a100c', BONE = '#c9bd9c', STEEL = '#59636a'
Object.assign(GLOSS, { [BONE]: .4, [STEEL]: .7, [BLOOD]: .6 })
// What they were, by where they are: upper body, legs, something on top, and what
// hides the face. Half of them were soldiers, the others lived or worked there.
const ARMY = [['#4b5138', '#3f4433', 'gear helm', 'gas'], ['#5a5244', '#403d33', 'gear helm', 'hood']]
const WAS = {
  house: [['#5a6272', '#3a3e48', '', 'sack'], ['#676a4c', '#4a4437', 'hat', 'cloth']],
  street: [['#6a7280', '#2e323b', '', 'cloth'], ['#4d5a52', '#3d4149', 'vest helmet', 'gas']],
  tunnel: [['#b07a26', '#474d57', 'helmet', 'gas'], ['#515e6a', '#383e45', 'helmet', 'cloth']],
  cube: [['#a8a08c', '#a09a86', 'number', 'sack'], ['#ae9c80', '#a29276', 'number', 'gas']],
  ferry: [['#c25e26', '#343e49', 'float', 'cloth'], ['#dcd8ca', '#2a3543', 'cap', 'cloth']]
}
const LOOKS = 4
// wide: how broad. thin: how much flesh is gone. hides: what is before the face.
const KINDS = {
  walker: { thin: .75, eyes: '#ff5a34' },
  hulk: { thin: .1, wide: 1.5, eyes: '#ff9a3a', plates: true, hides: 'steel', cloth: ['', '#3c4347'], skin: '#7d8783', strong: 1 },
  // It carries what it throws, in two bottles on its back.
  gasser: { thin: .5, eyes: '#9cff5a', cloth: ['#55583a', '#44452f'], kit: true, hides: 'gas', tank: true },
  // Those of a quarantine: soldiers they were.
  sick: { thin: .6, eyes: '#ff5a3a', cloth: ['#4b5138', '#3f4433'], kit: true },
  host: { thin: .85, wide: 1.16, eyes: '#ffd24a', hides: 'gas', cloth: ['', '#3a3530'], skin: '#8a6a5a', kit: false },
  boss: { thin: .35, jaw: .032, wide: 1.36, eyes: '#ffd24a', red: true, hides: 'muzzle', cloth: ['', '#33110f'], skin: '#8a2a20', strong: 1 }
}
const warps = {}
// The shoulders get the most of it, the head and the feet little.
const warp = kind => warps[kind] ??= (({ wide = 1, neck = 0 }) => p => {
  const [x, y, z] = settle(p)
  const w = 1 + (wide - 1) * (.3 + .7 * ease(.6, 1.2, y) * (1 - .82 * ease(1.44, 1.56, y)))
  return [x * w, y + neck * ease(1.45, 1.57, y), z * (1 + (w - 1) * .75) - neck * .75 * ease(1.45, 1.6, y)]
})(KINDS[kind])

function shape(kind, look, site, coarse) {
  const k = KINDS[kind], was = look % 4 < 2 ? ARMY[look % 2] : (WAS[site] || WAS.house)[look % 2], top = k.cloth?.[0] ?? was[0], low = k.cloth?.[1] || was[1], extra = kind === 'walker' ? was[2] : k.kit ? 'gear helm' : '', on = o => extra.split(' ').includes(o), hides = k.hides || (k.kit ? ['gas', 'hood', 'cloth'][look % 3] : was[3]), soldier = kind === 'sick' || kind === 'gasser' || kind === 'walker' && look % 4 < 2, skin = k.skin || SKIN[look % SKIN.length]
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
  flesh.bump = (x, y, z) => ribs(x, y, z) + (noise(x * 16, y * 16, z * 16) - .5) * .006
  // Where the shirt is torn the flesh is gone too: see below for the ribs.
  const hurt = [.07 * (look % 2 ? 1 : -1), 1.19, .1], open = !!top && !strong
  flesh.paint = (x, y, z, w) => {
    rot(x, y, z, w)
    if (open && z < 0) {
      const d = Math.hypot((x - hurt[0]) * 1.15, (y - hurt[1]) * .9) + (noise(x * 40, y * 40, s0) - .5) * .03, m = ease(.074, .058, d)
      if (m > 0) { const to = [.1, .012, .01]; for (let i = 0; i < 3; i++) w.ink[i] += (to[i] - w.ink[i]) * m; w.gloss = .55; w.stain *= 1 - m }
    }
  }
  add(flesh)
  const arms = new Form(.024, { color: skin, k: .022, tag: 'arm', gloss: k.red ? .5 : .24, stain: k.red ? .5 : .22 }), fat = strong ? 1.32 : 1 - thin * .22, sleeve = look % 2 || soldier ? 1 : 0
  arms.both(s => { arms.egg(s * .182, 1.392, .008, .05 * fat, .058 * fat, .05 * fat).limb(X(J.arm, s), X(J.elbow, s), .046 * fat, .038 * fat).egg(s * .225, 1.27, -.006, .042 * fat, .085, .043 * fat).limb(X(J.elbow, s), X([.308, .925, -.007], s), .036 * fat, .024 * fat).egg(s * .278, 1.07, .012, .037 * fat, .085, .036 * fat); if (thin > .5) arms.egg(s * .264, 1.135, .045, .017, .02, .015) })
  arms.paint = rot
  add(arms)
  for (const s of [-1, 1]) { const h = hand(s, { color: skin, curl: .22, claw: k.red ? 2.6 : 1, nail: k.red ? BONE : '#2b241c', size: .0145 }); h.paint = (x, y, z, w) => { rot(x, y, z, w); w.stain = ease(.95, .82, y) * .75 } ; add(h) }
  // Legs: trousers, one of them torn off below the knee.
  const bareLeg = kind === 'walker' && !soldier || strong, torn = look % 2 ? 1 : -1, legs = new Form(.031, { color: low, k: .032, tag: 'leg', gloss: .06, stain: .16 }), wide = strong ? 1.12 : .93
  legs.egg(0, .925, .004, .155, .088, .112, { tag: 'body' }).both(s => { const cut = bareLeg && s === torn; legs.limb([s * .086, .87, .004], X(J.knee, s), .084 * wide, .06 * wide); if (cut) legs.limb(X(J.knee, s), [s * .109, .4, 0], .061 * wide, .066 * wide); else legs.limb(X(J.knee, s), [s * .114, .14, .024], .06 * wide, .064 * wide) })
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
    c.egg(.07 * torn, 1.19, -.12, .065, .085, .07, { cut: true, k: .004, rz: .5 }).egg(-.09 * torn, 1.02, -.09, .045, .04, .08, { cut: true, k: .004 }).egg(-.06 * torn, 1.3, .12, .035, .1, .05, { cut: true, k: .004, rz: .35 })
    c.bump = (x, y, z) => folds(x, y, z, 2 + look) * .017 + (y < 1.02 ? Math.max(0, noise(x * 26 + s0, 1, z * 26) - .4) * .06 : 0)
    c.paint = (x, y, z, w) => { const d = noise(x * 6, y * 5 + s0, z * 6) * .34, near = Math.hypot(x - .07 * torn, y - 1.19) < .12 && z < 0; if (near) w.stain = .72; for (let i = 0; i < 3; i++) w.ink[i] = w.ink[i] * (1 - d) + .035 * d }
    add(c)
  }
  if (k.plates) {
    // The breastplate by itself: what trims the shoulders would go through it.
    const P = { color: '#5b666c', k: .006, gloss: .6, soft: .004, stain: .2 }, p = new Form(.024, P), a = new Form(.024, P)
    p.egg(0, 1.265, -.02, .194, .185, .172).slab(0, .98, 0, .3, .1, .3, .01, { cut: true, k: .004 }).egg(0, 1.5, -.01, .105, .1, .16, { cut: true, k: .004 }).both(s => p.egg(s * .24, 1.36, 0, .07, .1, .2, { cut: true, k: .004 }))
    p.egg(0, 1.1, -.004, .176, .036, .142, { k: .012 }).egg(0, 1.045, -.004, .163, .03, .13, { k: .008 })
    a.both(s => a.egg(s * .2, 1.42, .005, .085, .075, .095, { tag: 'arm' }).slab(s * .2, 1.3, 0, .2, .05, .2, .01, { cut: true, k: .002, tag: 'arm' }).slab(s * .285, 1.045, .01, .045, .085, .052, .014, { tag: 'arm' }).slab(s * .107, .5, -.074, .057, .078, .034, .02, { tag: 'leg' }))
    p.paint = a.paint = (x, y, z, w) => { const n = noise(x * 20 + s0, y * 20, z * 20), l = Math.abs(((y * 9.5) % 1 + 1) % 1 - .5) > .47 ? .45 : 1; for (let i = 0; i < 3; i++) w.ink[i] *= (.65 + n * .55) * l; if (n > .64) { w.ink[0] = .2; w.ink[1] = .085; w.ink[2] = .035; w.gloss = .08 } }
    add(p); add(a)
  }
  if (on('vest') || on('float')) {
    const c = on('vest') ? '#b8c23a' : '#d9702a', a = new Form(.025, { color: c, k: .012, gloss: .14, stain: .34 })
    a.slab(0, 1.235, -.002, .168, .215, .134, .09).slab(0, 1.475, 0, .08, .1, .3, .03, { cut: true, k: .01 }).slab(0, 1.2, -.16, .014, .25, .1, .004, { cut: true, k: .004 })
    if (on('float')) a.both(s => a.egg(s * .085, 1.27, -.11, .062, .14, .055, { k: .02 }).egg(s * .07, 1.47, .06, .05, .04, .05))
    a.paint = (x, y, z, w) => { if (Math.abs(y - 1.14) < .02 || on('vest') && Math.abs(Math.abs(x) - .1) < .018 || on('float') && Math.abs(y - 1.32) < .02) { w.ink[0] = w.ink[1] = w.ink[2] = .5; w.gloss = .5 } rot(x, y, z, w) }
    add(a)
  }

  // What is left of the gear of a soldier.
  if (on('gear')) {
    const a = new Form(.021, { color: ['#33372b', '#3a3a38', '#46402f'][look % 3], k: .01, gloss: .12, stain: .4 })
    a.slab(0, 1.235, -.002, .172, .17, .136, .07).slab(0, 1.475, 0, .085, .1, .3, .03, { cut: true, k: .01 }).egg(.1 * torn, 1.13, -.13, .075, .07, .09, { cut: true, k: .006, rz: .6 })
    for (const x of [-.1, -.035, .03]) a.slab(x, 1.12, -.142, .026, .042, .02, .01, { color: '#2b2d25' })
    a.slab(0, 1.25, .15, .1, .12, .035, .02).both(s => a.slab(s * .1, 1.43, -.01, .024, .03, .12, .012))
    a.bump = (x, y, z) => folds(x, y, z, 4) * .008; a.paint = rot
    add(a)
    // The belt sits on the trousers.
    const l = new Form(.02, { color: '#24241f', k: .004, gloss: .3, stain: .2 }); l.egg(0, .925, .004, .17, .102, .127).slab(0, 1.05, 0, .3, .085, .3, .008, { cut: true, k: .004 }).slab(0, .82, 0, .3, .102, .3, .008, { cut: true, k: .004 }).slab(0, .943, -.12, .024, .02, .012, .005, { color: STEEL }); for (const s of [-1, 1]) l.slab(s * .125, .925, -.075, .032, .05, .03, .012, { color: '#2b2d25' }); add(l)
  }

  // ---- the head, and what hides its face
  const cloth = ink(DARK), rag = ['#6b5a44', '#4c5a5e', '#7a4438', '#575a42'][(look + site.length) % 4]
  add(face({ color: skin, thin: hides === 'muzzle' ? thin : .35, jaw: k.jaw || 0, size: .0135, form: { stain: k.red ? .45 : .14, gloss: .28 }, paint(x, y, z, w) { rot(x, y, z, w); if (hides === 'hood') balaclava(cloth, w, y) } }))
  if (hides === 'gas') add(gasmask({ much: .6, stain: .3, twin: soldier || kind === 'host' }))
  if (hides === 'cloth') add(scarf({ color: rag, stain: .55, much: .6 }))
  if (hides === 'sack') add(sack())
  if (on('helm')) { const h = new Form(.02, { color: ['#3f4533', '#4a4236', '#35382f'][look % 3], k: .012, tag: 'head', gloss: .14, stain: .4 }); h.egg(0, 1.697, .016, .106, .108, .125).slab(0, 1.57, -.1, .2, .108, .1, .02, { cut: true, k: .006 }).slab(0, 1.55, .06, .2, .083, .1, .03, { cut: true, k: .006 }).egg(.07 * torn, 1.79, .03, .03, .04, .04, { cut: true, k: .004 }); h.paint = rot; add(h) }
  else if (on('helmet')) { const h = new Form(.02, { color: look % 2 ? '#c0a62e' : '#b9502a', k: .01, tag: 'head', gloss: .5, stain: .22 }); h.egg(0, 1.705, .008, .104, .1, .13).slab(0, 1.58, 0, .2, .112, .2, .01, { cut: true, k: .004 }).egg(0, 1.698, -.012, .118, .009, .152, { k: .008 }).slab(0, 1.79, .01, .016, .02, .1, .01, { k: .012 }); add(h) }
  else if (on('hat') || on('cap')) { const c = on('cap') ? '#d6d3c6' : '#4a4436', h = new Form(.02, { color: c, k: .012, tag: 'head', gloss: .06, stain: .24 }); h.egg(0, 1.715, .014, .09, .075, .108).slab(0, 1.58, 0, .2, .122, .2, .01, { cut: true, k: .005 }).slab(0, 1.706, -.122, .066, .011, .058, .009, { rx: -.2, color: on('cap') ? DARK : c }); add(h) }
  // The heavy one: a helmet welded shut, with a slit.
  else if (hides === 'steel') { const h = new Form(.018, { color: '#525c61', k: .01, tag: 'head', gloss: .6, soft: .004, stain: .2 }); h.egg(0, 1.665, .0, .108, .14, .128).slab(0, 1.505, 0, .2, .05, .2, .01, { cut: true, k: .004 }).slab(0, 1.692, -.125, .072, .011, .04, .006, { cut: true, k: .003 }).slab(0, 1.61, -.118, .012, .055, .02, .006, { k: .01 }); h.paint = (x, y, z, w) => { const n = noise(x * 28, y * 28, z * 28); for (let i = 0; i < 3; i++) w.ink[i] *= .7 + n * .5; if (n > .62) { w.ink[0] = .17; w.ink[1] = .07; w.ink[2] = .03; w.gloss = .1 } }; add(h) }
  else if (hides !== 'sack' && !strong) { const h = new Form(.0165, { color: ['#241e18', '#4a4138', '#1b1a19'][look % 3], k: .016, tag: 'head', gloss: .14, stain: .12 }); h.egg(0, 1.712, .024, .081, .083, .098).egg(0, 1.64, .07, .06, .07, .045).egg(0, 1.655, -.095, .095, .083, .085, { cut: true, k: .012 }).egg(.07 * torn, 1.76, .05, .035, .04, .05, { cut: true, k: .01 }); h.bump = (x, y, z) => (noise(x * 60, y * 14, z * 60) - .5) * .02; add(h) }

  const seen = bare(out)
  if (coarse < 2) {
    // The small things: eyes, teeth, spikes.
    const c = new Clay(), d = new Clay(), light = glow(k.eyes, 2.6)
    if (hides === 'gas') lenses(c, { twin: soldier || kind === 'host', glow: light, broken: look % 3 === 1 ? torn : 0, can: '#474b3c' })
    else if (hides === 'steel') { for (const s of [-1, 1]) c.lump(s * .03, .185, -.104, .03, .012, .014, light, { soft: .8 }) }
    else for (const s of [-1, 1]) c.lump(s * .031, .155, -.0935, .023, .0145, .02, '#8f8468', { soft: 1 }).lump(s * .0305, .1545, -.1015, .0125, .011, .007, light, { soft: 1 })
    if (hides === 'muzzle') muzzle(c)
    if (k.red) {
      for (const s of [-1, 1]) { c.limb([s * .055, .24, -.03], [s * .115, .315, -.03], .019, .014, BONE, 8).limb([s * .115, .315, -.03], [s * .1, .42, -.085], .014, .002, BONE, 8); for (const [x, y, z, l] of [[.14, .42, .03, .15], [.19, .38, .05, .12], [.1, .45, .06, .12]]) d.limb([s * x, y, z], [s * (x + l * .5), y + l, z + l * .35], .021, .002, BONE, 7) }
      for (let i = 0; i < 6; i++) d.limb([0, .36 - i * .07, .095], [0, .41 - i * .07, .2 - i * .01], .017, .002, BONE, 6)
      for (const [x, y, r] of [[0, .27, .25], [.022, .2, -.4], [-.02, .15, .45], [.012, .1, -.2]]) d.box(x, y, -.128, .012, .085, .012, glow('#ff5a1c', 2.2), { rz: r, cut: .4 })
    }
    if (open && !on('gear')) for (const [y, l] of [[.156, .036], [.13, .043], [.104, .036]]) d.limb([hurt[0] - l, y + .006 * torn, -.099 + Math.abs(hurt[0] - l) * -.02], [hurt[0], y, -.106], .0052, .0062, '#b8a888', 6).limb([hurt[0], y, -.106], [hurt[0] + l, y - .006 * torn, -.094], .0062, .0048, '#b8a888', 6)
    // Bones that grew out of the first one, at one shoulder and down its back.
    if (kind === 'host') { for (const [x, y, z, l] of [[.13, .37, .02, .13], [.165, .35, .05, .1], [.09, .375, .055, .11]]) d.limb([x, y, z], [x + l * .45, y + l, z + l * .4], .017, .002, BONE, 6); for (let i = 0; i < 4; i++) d.limb([0, .32 - i * .075, .085], [.01, .36 - i * .075, .16 - i * .012], .014, .002, BONE, 6) }
    if (k.plates) { for (const s of [-1, 1]) for (const [x, y, z] of [[.08, .3, -.168], [.13, .22, -.145], [.08, .12, -.158]]) d.lump(s * x, y, z, .018, .018, .012, STEEL, { soft: .9 }); d.rod(0, .2, .2, .05, .26, '#7a3f22', { rx: 1.57, sides: 12 }).rod(0, .35, .2, .02, .05, STEEL, { rx: 1.57 }) }
    if (k.tank) { for (const s of [-1, 1]) d.rod(s * .062, .2, .24, .055, .34, '#6f7a3a', { rx: 1.57, sides: 12 }).lump(s * .062, .375, .24, .1, .06, .1, '#6f7a3a', { soft: .95 }).rod(s * .062, .2, .24, .0565, .05, glow('#9cff5a', .8), { rx: 1.57, sides: 12 }).limb([s * .062, .41, .24], [s * .16, .39, .1], .009, .009, '#1f2122', 6).limb([s * .16, .39, .1], [s * .13, .4, -.1], .009, .009, '#1f2122', 6) }
    if (on('number')) d.box(-.085, .27, -.129, .075, .034, .004, '#d9d2bc').box(-.1, .27, -.132, .02, .018, .003, DARK).box(-.072, .27, -.132, .024, .018, .003, DARK)
    if (on('helmet')) c.lump(0, .235, -.128, .045, .04, .035, glow('#fff0c0', 1.5))
    clip(seen, c, HEAD, J.head); clip(seen, d, CHEST, J.chest)
  }
  const w = warp(kind)
  for (let i = 0; i < seen.p.length; i += 3) [seen.p[i], seen.p[i + 1], seen.p[i + 2]] = w([seen.p[i], seen.p[i + 1], seen.p[i + 2]])
  return seen
}
recipe('undead', shape)
const form = (...a) => { const g = get('undead', a, a[3] > NEAR) || form(a[0], a[1], a[2], FAR); return g.boundingSphere ? g : bounds(g, 2.6) }
// Only the plain ones are not all the same.
const looks = kind => kind === 'walker' ? LOOKS : kind === 'sick' ? 3 : 1
// All that may come on this map, before the first of them does.
export const ready = map => { for (const c of [FAR, NEAR]) for (const k of ['walker', ...map.foes].filter(k => KINDS[k])) for (let i = 0; i < looks(k); i++) ask('undead', [k, i, map.site, c]) }

// The infected of a match among people, and the hands of those who become one.
export const infected = map => { for (let i = 0; i < 3; i++) { for (const c of [FAR, NEAR]) ask('undead', ['sick', i, map.site, c]); for (const s of [-1, 1]) ask('claw', [i, s, 1]) } for (const c of [FAR, NEAR]) ask('undead', ['host', 0, map.site, c]) }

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
  // Where its eyes are, see eyes.js.
  gaze(put) { const e = this.head.matrixWorld.elements, c = KINDS[this.p.zed].eyes; put(e, -.031, .157, -.115, c); put(e, .031, .157, -.115, c) }
  claw() { this.swing = 1; this.side = !this.side }
  roar(act) { this.howl = 1; this.act = act; this.acts = 0 }
  // It comes out of something: how, and for how long.
  enters(how, d) { this.comes = { how, t: 0, d } }
  show(p, dt) {
    this.swing = Math.max(0, this.swing - dt * 1.7)
    this.howl = Math.max(0, this.howl - dt * 1.2)
    this.fast = (this.fast || 0) + ((Math.hypot(p.vx, p.vz) > 3 ? 1 : 0) - (this.fast || 0)) * Math.min(1, dt * 5)
    const c = this.comes
    if (c && ((c.t += dt) > c.d + .35 || !p.alive)) this.comes = null
    // Some lie there as if nothing could wake them.
    const lies = p.low > .5 && this.p.zed === 'walker' && !p.vx && !p.vz
    if (lies && !this.lay) { this.lay = true; this.down = 1 }
    super.show({ ...pose(this, p, dt), pitch: 0, ...lies && { alive: false, low: 0 } }, dt)
  }
  carry(p, dt, f) {
    const s = this.swing, t = this.phase, o = this.odd, up = 1 - f, h = Math.sin(this.howl * Math.PI) * up, r = this.fast, k = KINDS[p.zed || this.p.zed], big = this.p.size > 1.3, both = big || k.strong, wave = Math.sin(t), slow = this.p.zed === 'walker' ? 1 - r : 0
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
      if (k.strong) { x = .28 + swing * mix(.28, .75, r); y = .5 + r * .5; z = .34 }
      if (on && s) { x = mix(mix(x, 1.05, back), 1.25, hit); y = mix(mix(y, .7, back), .18, hit); z = mix(mix(z, 1.25, back), -.3, hit) + 0; if (blow) { x = mix(x, 1.05 - (1 - hit) * .3, .6) } }
      x = mix(x, both ? .9 : .5, h); y = mix(y, .8, h); z = mix(z, 1, h)
      a.rotation.set(x * up + f * (i ? 2.5 : .5), way * (on && hit ? -.35 * hit : 0) * up, way * (z * up + f * (i ? .3 : .75)))
      b.rotation.set(y * up + f * (i ? .5 : .9), 0, 0)
    })
    // Out of the ground hand over hand, over an edge, or down with all four away from it.
    if (this.comes) {
      const { how, t: at, d } = this.comes, k = Math.min(1, at / .12) * (1 - Math.max(0, Math.min(1, (at - d) / .35))) * up
      if (how === 'drop') {
        const land = at > d ? 1 : 0
        this.chest.rotation.x = mix(this.chest.rotation.x, land ? -.75 : -.3, k); this.head.rotation.x = mix(this.head.rotation.x, .6, k); this.hips.position.y -= land * .34 * k
        this.arms.forEach(([a, b], i) => { a.rotation.set(mix(a.rotation.x, land ? .7 : 2.3, k), 0, mix(a.rotation.z, (i ? 1 : -1) * (land ? .5 : .9), k)); b.rotation.x = mix(b.rotation.x, .5, k) })
        this.legs.forEach(([a, b], i) => { a.rotation.x = mix(a.rotation.x, land ? 1.3 : i ? .9 : .2, k); b.rotation.x = mix(b.rotation.x, land ? -1.7 : -1, k) })
      } else {
        const r = Math.sin(at * (how === 'rise' ? 7 : 9))
        this.chest.rotation.x = mix(this.chest.rotation.x, -.55, k); this.chest.rotation.z += r * .16 * k; this.head.rotation.x = mix(this.head.rotation.x, .75, k)
        this.arms.forEach(([a, b], i) => { const w = (i ? r : -r) * .5 + .5; a.rotation.set(mix(a.rotation.x, 1.35 + w * 1.25, k), 0, mix(a.rotation.z, (i ? 1 : -1) * .28, k)); b.rotation.x = mix(b.rotation.x, 1.1 - w * .9, k) })
        this.legs.forEach(([a, b], i) => { const w = (i ? -r : r) * .5 + .5; a.rotation.x = mix(a.rotation.x, .3 + w * .9, k); b.rotation.x = mix(b.rotation.x, -.5 - w * .9, k) })
      }
    }
    // One leg only follows.
    if (slow && this.lame !== 2) { const [a, b, c] = this.legs[o > .5 ? 1 : 0]; a.rotation.x = mix(a.rotation.x, a.rotation.x * .45 - .12, slow * up); b.rotation.x = mix(b.rotation.x, -.12, slow * .8 * up); c.rotation.y = (o > .5 ? -.5 : .5) * slow * up } else for (const l of this.legs) l[2].rotation.y = 0
  }
}
