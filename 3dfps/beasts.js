// What comes that never was a person: lizards on two legs, dogs, spiders, crabs,
// and rats, many at a time. Each has its own few bones and its own way to go, but
// for the picture they are the same as a soldier: one mesh, up to 14 bones.
// Everything looks to -z and stands on 0. What they do is in zeds.js.
import { Group, Mesh } from './lib/three.js'
import { ink } from './mesh.js'
import { Clay } from './models.js'
import { Form, heap, bare, clip, noise, ease } from './sculpt.js'
import { recipe, ask, get } from './forge.js'
import { bounds, NEAR, FAR } from './soldier.js'
import { HANG } from './wild.js'
import { pose } from './giants.js'
import { formOf } from './zeds.js'

const glow = (c, k = 3) => ink(c).map(v => v * k), BONE = '#c9bd9c', CLAW = '#2b2620', BLOOD = [.1, .012, .01], PI = Math.PI
const mix = (a, b, t) => a + (b - a) * t
const both = f => { f(-1, 0); f(1, 1) }

// ---- which bones there are: [the one it hangs on, x, y, z]
const RIGS = {
  // hips, chest, head, jaw, two of tail, thighs, shins, feet, arms
  lizard: [[-1, 0, .95, .1], [0, 0, 1, -.22], [1, 0, 1.4, -.62], [2, 0, 1.36, -.66], [0, 0, .97, .36], [4, 0, 1.02, .9], [0, -.13, .93, .1], [0, .13, .93, .1], [6, -.16, .57, -.1], [7, .16, .57, -.1], [8, -.16, .3, .17], [9, .16, .3, .17], [1, -.11, .92, -.36], [1, .11, .92, -.36]],
  // hips, chest, head, jaw, tail, front legs, their lower half, back legs, theirs
  dog: [[-1, 0, .62, .3], [0, 0, .64, -.18], [1, 0, .84, -.44], [2, 0, .82, -.5], [0, 0, .68, .44], [1, -.1, .6, -.24], [1, .1, .6, -.24], [5, -.105, .34, -.2], [6, .105, .34, -.2], [0, -.09, .6, .32], [0, .09, .6, .32], [9, -.1, .34, .4], [10, .1, .34, .4]],
  // body, belly, two at the mouth (or claws), eight legs from the front to the back
  spider: [[-1, 0, .42, 0], [0, 0, .44, .16], [0, -.06, .4, -.24], [0, .06, .4, -.24], ...[0, 1, 2, 3].flatMap(i => [-1, 1].map(s => [0, s * .15, .42, -.15 + i * .1]))],
  pack: Array.from({ length: 14 }, () => [-1, 0, 0, 0])
}
// Where the eyes are: the bone, and one of them.
const GAZE = { lizard: [2, .06, 1.437, -.75], dog: [2, .037, .885, -.54], spider: [0, .035, .46, -.3] }; GAZE.crab = GAZE.king = [0, .075, .615, -.275]
// What differs: which rig, and how it looks. back, side and belly are colors.
const LOOK = {
  raptor: { rig: 'lizard', back: '#39422f', side: '#7c7a56', belly: '#b3a784', bar: '#1f2419', eyes: '#ffb03a', crest: '#8a3a22' },
  spitter: { rig: 'lizard', back: '#3a5148', side: '#7f9a86', belly: '#c0c4a4', bar: '#23322e', eyes: '#b8ff5a', frill: ['#c8622a', '#e0b23a'], goo: true },
  rex: { rig: 'lizard', back: '#4a2420', side: '#8a4a34', belly: '#b08a66', bar: '#2a1412', eyes: '#ffcf3a', stout: true },
  hound: { rig: 'dog', back: '#3a3029', side: '#6b553d', eyes: '#ff6a3a' },
  spider: { rig: 'spider', back: '#2e2a2b', bar: '#6d5136', eyes: '#ff4a3a' },
  crawler: { rig: 'spider', back: '#5a5046', bar: '#8d7a5e', eyes: '#ff8a4a', slim: true },
  brood: { rig: 'spider', back: '#3d332f', bar: '#77604a', eyes: '#ffb03a', eggs: true },
  queen: { rig: 'spider', back: '#1d1a1f', bar: '#8d2a1e', eyes: '#ff3a2a', eggs: true, horns: true },
  crab: { rig: 'spider', shell: '#a8562f', under: '#d2a878', eyes: '#ffe08a' },
  king: { rig: 'spider', shell: '#5f3a44', under: '#a88a78', eyes: '#ffb03a', horns: true },
  rats: { rig: 'pack' }
}
export const beast = form => !!LOOK[form]

// The bone that a part hangs on, or two and how it goes from one to the other.
const on = b => () => [b, b, 0], from = (a, b, f) => (x, y, z) => [a, b, f(x, y, z)]
const rig = (x, y, z, f) => f.tag(x, y, z)
const dirty = (x, y, z, w, k = .35) => { const n = noise(x * 11, y * 11, z * 11), m = noise(x * 34, y * 34, z * 34); for (let i = 0; i < 3; i++) w.ink[i] *= 1 - k + n * k * 1.2 + (m - .5) * .3 }
const to = (w, c, t) => { for (let i = 0; i < 3; i++) w.ink[i] += (c[i] - w.ink[i]) * t }

// ================ on two legs
function lizard(k, coarse) {
  const out = heap(), add = f => f.skin(out, rig, coarse), big = !!k.stout, B = big ? 1.22 : 1
  const back = ink(k.back), belly = ink(k.belly), bar = ink(k.bar)
  // Dark above, light below, with bars over the back, and flesh that is open.
  const hide = (x, y, z, w, n) => {
    to(w, back, ease(-.1, .75, n[1])); to(w, belly, ease(-.35, -.9, n[1]) * .8)
    const s = Math.sin(z * 17 + noise(x * 6, y * 6, z * 6) * 5); to(w, bar, ease(.45, .8, s) * ease(-.35, .4, n[1]) * .75)
    dirty(x, y, z, w)
    const o = noise(x * 5 + 3, y * 5, z * 5 + 1); if (o > .69) { to(w, BLOOD, ease(.69, .74, o)); w.gloss = .3; w.stain = 0 }
  }
  const scale = (x, y, z) => (noise(x * 55, y * 55, z * 55) - .5) * .008 + (noise(x * 15, y * 15, z * 15) - .5) * .012
  const f = o => { const F = new Form(.03, { color: k.side, k: .05, gloss: .22, stain: .16, tag: on(0), ...o }); F.paint = hide; F.bump = scale; return F }
  const spine = from(0, 1, (x, y, z) => ease(.04, -.18, z)), neck = from(1, 2, (x, y, z) => ease(1.1, 1.34, y)), tail1 = from(0, 4, (x, y, z) => ease(.22, .5, z)), tail2 = from(4, 5, (x, y, z) => ease(.76, 1.04, z))
  const body = f()
  body.egg(0, .96, .1, .145 * B, .185 * B, .26, { tag: spine }).egg(0, .98, -.22, .15 * B, .18 * B, .22, { tag: spine }).egg(0, 1.03, -.4, .1 * B, .13 * B, .13, { tag: on(1) })
  body.limb([0, 1.06, -.42], [0, 1.24, -.54], .092 * B, .072 * B, { tag: neck }).limb([0, 1.24, -.54], [0, 1.39, -.6], .072 * B, .066 * B, { tag: neck })
  body.limb([0, .98, .28], [0, .97, .62], .115 * B, .072 * B, { tag: tail1 }).limb([0, .97, .62], [0, 1.03, 1.05], .072 * B, .042 * B, { tag: tail2 }).limb([0, 1.03, 1.05], [0, 1.1, 1.62], .042 * B, .008, { tag: on(5) })
  both(s => body.egg(s * .13, .86, .08, .095 * B, .19 * B, .14, { tag: on(6 + (s > 0)), k: .04 }))
  add(body)
  const legs = f({ size: .022, k: .022 }); legs.size = .023
  both((s, i) => {
    legs.limb([s * .15, .8, .06], [s * .16, .57, -.1], .088 * B, .058 * B, { tag: on(6 + i) }).limb([s * .16, .57, -.1], [s * .16, .31, .16], .06 * B, .036 * B, { tag: from(6 + i, 8 + i, (x, y) => ease(.62, .5, y)) }).egg(s * .16, .47, .02, .045 * B, .08, .05, { tag: on(8 + i) })
    legs.limb([s * .16, .3, .17], [s * .165, .07, .04], .036 * B, .034 * B, { tag: from(8 + i, 10 + i, (x, y) => ease(.34, .26, y)) })
    for (const t of [-1, 0, 1]) legs.limb([s * .165, .045, .04], [s * .165 + t * .055, .028, -.13 + Math.abs(t) * .035], .034 * B, .02 * B, { tag: on(10 + i) })
    const S = big ? .6 : 1, A = s * .12
    legs.limb([A, .95, -.36], [s * .15, .95 - .13 * S, -.36 + .02 * S], .042 * S, .028 * S, { tag: on(12 + i) }).limb([s * .15, .95 - .13 * S, -.36 + .02 * S], [s * .13, .95 - .17 * S, -.36 - .17 * S], .027 * S, .019 * S, { tag: on(12 + i) })
  })
  add(legs)
  // The skull: long, with ridges over the eyes, and the lower jaw by itself.
  const H = big ? 1.5 : 1, at = (x, y, z) => [x * H, 1.4 + (y - 1.4) * H, -.6 + (z + .6) * H], head = f({ k: .025, tag: on(2) }); head.size = big ? .022 : .0175
  const egg = (F, x, y, z, a, b, c, o) => F.egg(...at(x, y, z), a * H, b * H, c * H, o)
  egg(head, 0, 1.43, -.66, .064, .06, .1); head.limb(at(0, 1.425, -.7), at(0, 1.4, -.93), .054 * H, .032 * H); both(s => { head.limb(at(s * .045, 1.47, -.62), at(s * .026, 1.445, -.8), .017 * H, .012 * H); egg(head, s * .05, 1.4, -.6, .03, .05, .06); egg(head, s * .052, 1.437, -.745, .014, .014, .02, { cut: true, k: .01 }); egg(head, s * .014, 1.425, -.955, .006, .006, .01, { cut: true, k: .006 }) })
  add(head)
  const jaw = f({ k: .02, tag: on(3) }); jaw.size = big ? .022 : .0175
  jaw.limb(at(0, 1.35, -.64), at(0, 1.345, -.9), .036 * H, .021 * H); both(s => jaw.limb(at(s * .04, 1.375, -.6), at(s * .02, 1.35, -.76), .022 * H, .018 * H)); add(jaw)
  if (k.frill) {
    // A sail of skin around the neck, with ribs in it.
    const F = new Form(.022, { color: k.frill[0], k: .01, gloss: .2, tag: on(2), soft: .01 }); both(s => F.egg(s * .125, 1.37, -.565, .17, .2, .012, { ry: s * .42 })); F.egg(0, 1.42, -.62, .035, .06, .04, { cut: true, k: .02 })
    const c = ink(k.frill[1]), d = ink(k.bar); F.paint = (x, y, z, w) => { const a = Math.atan2(y - 1.38, Math.abs(x)), r = Math.hypot(x, y - 1.38); to(w, c, ease(.2, .3, r) * .9); to(w, d, ease(.75, .95, Math.cos(a * 11)) * .8); if (Math.abs(r - .22) < .02 && Math.sin(a * 17) > .3) to(w, d, .8); dirty(x, y, z, w) }
    add(F)
  }
  const seen = bare(out)
  if (coarse < 2) {
    const c = new Clay(), j = new Clay(), fur = new Clay()
    both(s => c.lump(...at(s * .052, 1.437, -.742), .022 * H, .022 * H, .026 * H, glow(k.eyes, 2.2), { soft: 1 }).box(...at(s * .063, 1.437, -.744), .003, .018 * H, .005 * H, '#0c0906'))
    for (let i = 0; i < 9; i++) both(s => { const z = -.72 - i * .026, x = s * (.047 - i * .0035), h = (i * 5 % 3 ? .022 : .032) * (i > 7 ? .7 : 1) * H; c.limb(at(x, 1.386 - i * .0012, z), [at(x, 0, 0)[0], at(0, 1.386, 0)[1] - h, at(0, 0, z + .004)[2]], .0055 * H, .0012, BONE, 5); if (i % 2) j.limb(at(x * .78, 1.366, z + .01), [at(x * .78, 0, 0)[0], at(0, 1.366, 0)[1] + h * .7, at(0, 0, z + .01)[2]], .005 * H, .0012, BONE, 5) })
    // What it has in its mouth, and down its chin.
    c.lump(...at(0, 1.384, -.78), .056 * H, .014 * H, .24 * H, '#3a0f0d', { soft: .9 }); j.lump(...at(0, 1.368, -.76), .03 * H, .014 * H, .18 * H, k.goo ? glow('#7fd84a', .9) : '#7a2a24', { soft: .9 })
    if (k.goo) for (const [x, z, l] of [[.012, -.88, .1], [-.018, -.8, .06]]) j.limb([x, 1.34, z], [x, 1.34 - l, z], .005, .002, glow('#8cff4a', 1), 5)
    clip(seen, c, 2); clip(seen, j, 3)
    if (k.crest) for (let i = 0; i < 6; i++) fur.limb([0, 1.47 - i * .012, -.62 + i * .035], [0, 1.55 - i * .018, -.55 + i * .05], .009, .002, k.crest, 5)
    if (big) for (let i = 0; i < 5; i++) fur.limb([0, 1.5 - i * .02, -.6 + i * .03], [0, 1.57 - i * .02, -.55 + i * .03], .02, .004, '#33201a', 6)
    clip(seen, fur, 2)
    // Claws: the inner one of each foot is the one that kills.
    both((s, i) => {
      const e = new Clay(), h = new Clay(), S = big ? .6 : 1
      for (const t of [-1, 0, 1]) e.limb([s * .165 + t * .057, .03, -.13 + Math.abs(t) * .035], [s * .165 + t * .064, .006, -.18 + Math.abs(t) * .035], .014 * B, .002, CLAW, 6)
      if (!big) e.limb([s * .125, .06, -.05], [s * .118, .13, -.1], .015, .011, CLAW, 6).limb([s * .118, .13, -.1], [s * .118, .1, -.16], .011, .002, CLAW, 6)
      for (const t of [-1, 0, 1]) h.limb([s * .13 + t * .014, .95 - .17 * S, -.36 - .17 * S], [s * .12 + t * .02, .95 - .24 * S, -.36 - .21 * S], .009 * S, .0015, CLAW, 5)
      clip(seen, e, 10 + i); clip(seen, h, 12 + i)
    })
    const bones = new Clay(); for (let i = 0; i < 3; i++) bones.limb([.118 * B, 1.07, -.3 + i * .06], [.1475 * B, .98, -.27 + i * .06], .008, .008, BONE, 6).limb([.1475 * B, .98, -.27 + i * .06], [.125 * B, .88, -.25 + i * .06], .008, .005, BONE, 6); clip(seen, bones, 1)
  }
  return seen
}

// ================ a dog of the army
function dog(k, coarse) {
  const out = heap(), add = f => f.skin(out, rig, coarse), back = ink(k.back)
  const coat = (x, y, z, w, n) => { to(w, back, ease(-.1, .8, n[1]) * .9); dirty(x, y, z, w, .45); const o = noise(x * 6 + 7, y * 6, z * 6); if (o > .66) { to(w, BLOOD, ease(.66, .71, o)); w.gloss = .3; w.stain = 0 } }
  const f = o => { const F = new Form(.024, { color: k.side, k: .035, gloss: .08, stain: .2, tag: on(0), ...o }); F.paint = coat; F.bump = (x, y, z) => (noise(x * 22, y * 38, z * 12) - .5) * .018; return F }
  const spine = from(0, 1, (x, y, z) => ease(.2, -.06, z)), body = f(), neck = from(1, 2, (x, y) => ease(.68, .82, y))
  body.egg(0, .64, -.16, .12, .155, .2, { tag: spine }).egg(0, .65, .1, .085, .1, .22, { tag: spine }).egg(0, .65, .32, .095, .115, .13).limb([0, .7, -.28], [0, .85, -.42], .088, .07, { tag: neck }).limb([0, .7, .42], [0, .62, .58], .026, .02, { tag: on(4) }).limb([0, .62, .58], [0, .5, .68], .02, .008, { tag: on(4) })
  add(body)
  const legs = f({ k: .018 }); legs.size = .018
  both((s, i) => {
    legs.egg(s * .1, .58, -.22, .05, .11, .07, { tag: on(5 + i) }).limb([s * .1, .55, -.24], [s * .105, .34, -.2], .042, .03, { tag: on(5 + i) }).limb([s * .105, .34, -.2], [s * .105, .06, -.23], .029, .022, { tag: from(5 + i, 7 + i, (x, y) => ease(.38, .3, y)) }).egg(s * .105, .032, -.255, .032, .03, .05, { tag: on(7 + i) })
    legs.egg(s * .09, .56, .3, .058, .13, .09, { tag: on(9 + i) }).limb([s * .095, .5, .27], [s * .1, .34, .4], .05, .028, { tag: on(9 + i) }).limb([s * .1, .34, .4], [s * .1, .06, .36], .027, .021, { tag: from(9 + i, 11 + i, (x, y) => ease(.38, .3, y)) }).egg(s * .1, .032, .335, .032, .03, .05, { tag: on(11 + i) })
  })
  add(legs)
  const head = f({ k: .02, tag: on(2) }); head.size = .0145
  head.egg(0, .87, -.47, .068, .066, .075).limb([0, .865, -.52], [0, .845, -.68], .044, .03).egg(0, .858, -.705, .017, .014, .014, { color: '#15110f' }); both(s => { head.egg(s * .05, .845, -.48, .03, .04, .04); head.egg(s * .034, .885, -.535, .011, .011, .013, { cut: true, k: .01 }) }); add(head)
  const jaw = f({ k: .012, tag: on(3) }); jaw.size = .0145; jaw.limb([0, .81, -.5], [0, .808, -.655], .027, .017); add(jaw)
  // What it wore on duty: a harness, and a collar.
  const vest = new Form(.022, { color: '#4a4f38', k: .01, gloss: .1, stain: .4, tag: spine }); vest.egg(0, .645, -.14, .134, .165, .16).slab(0, .64, .06, .3, .3, .07, .01, { cut: true, k: .004 }).slab(0, .64, -.36, .3, .3, .09, .01, { cut: true, k: .004 }).slab(0, .5, -.14, .3, .06, .3, .01, { cut: true, k: .004 }); vest.paint = (x, y, z, w) => dirty(x, y, z, w, .5); add(vest)
  const seen = bare(out)
  if (coarse < 2) {
    const c = new Clay(), j = new Clay(), d = new Clay()
    both(s => { c.lump(s * .035, .885, -.531, .019, .018, .017, glow(k.eyes, 2.6), { soft: 1 }).limb([s * .04, .92, -.45], [s * .062, 1.01, -.435], .026, .005, k.back, 7); for (let i = 0; i < 5; i++) { const z = -.57 - i * .024; c.limb([s * (.028 - i * .002), .84, z], [s * (.027 - i * .002), .84 - (i === 3 ? .04 : .02), z - .004], .0055, .001, BONE, 5); j.limb([s * .019, .822, z + .01], [s * .021, .822 + (i === 3 ? .034 : .017), z + .008], .005, .001, BONE, 5) } })
    j.lump(0, .826, -.6, .03, .012, .12, '#6a1f1c', { soft: .9 })
    d.lump(0, .775, -.34, .19, .035, .19, '#26221c', { soft: .9, rx: -.75 }).box(0, .79, -.17, .13, .035, .16, '#5b6048', { cut: .3 }).box(.0, .812, -.17, .05, .014, .1, '#8d2a1e', { cut: .3 }).limb([.1, .71, -.2], [.12, .6, -.16], .006, .006, BONE, 5)
    clip(seen, c, 2); clip(seen, j, 3); clip(seen, d, 1)
  }
  return seen
}

// ================ on eight legs
function spider(k, coarse) {
  const out = heap(), add = f => f.skin(out, rig, coarse), crab = !!k.shell, slim = k.slim ? .75 : 1, seen0 = [], bar = ink(crab ? k.under : k.bar)
  if (crab) {
    const s = new Form(.026, { color: k.shell, k: .03, gloss: .45, stain: .12, tag: on(0) }), b = new Form(.026, { color: k.under, k: .03, gloss: .3, stain: .2, tag: on(0) })
    s.egg(0, .47, .03, .36, .15, .25).egg(0, .52, .06, .24, .15, .19).slab(0, .28, 0, .5, .12, .5, .02, { cut: true, k: .01 }); both(e => { for (let i = 0; i < 5; i++) s.egg(e * (.3 - Math.abs(i - 1.2) * .035), .47, -.17 + i * .085, .045, .03, .035, { k: .02 }) })
    s.bump = (x, y, z) => -Math.max(0, noise(x * 16, y * 16, z * 16) - .55) * .07 + (noise(x * 45, y * 45, z * 45) - .5) * .01
    s.paint = (x, y, z, w, n) => { dirty(x, y, z, w, .45); to(w, bar, ease(-.1, -.7, n[1]) * .7); if (noise(x * 13, 4, z * 13) > .7) { to(w, [.55, .52, .44], .75); w.gloss = .1 } }
    b.egg(0, .4, .02, .28, .11, .2).egg(0, .41, -.17, .13, .07, .08); b.paint = (x, y, z, w) => dirty(x, y, z, w); add(s); add(b)
    // The claws: each a fist with a thumb.
    const c = new Form(.022, { color: k.shell, k: .02, gloss: .45, stain: .1 }); both((e, i) => { const t = { tag: on(2 + i) }, g = i ? 1.2 : .92; c.limb([e * .2, .4, -.16], [e * .36, .42, -.3], .045, .05, t).egg(e * .33, .42, -.43, .075 * g, .095 * g, .11 * g, t).limb([e * .35, .47, -.5], [e * .25, .46, -.68 * (g + 2) / 3], .046 * g, .012, t).limb([e * .32, .36, -.5], [e * .25, .4, -.66 * (g + 2) / 3], .036 * g, .01, t) })
    c.paint = (x, y, z, w) => { dirty(x, y, z, w); to(w, bar, ease(-.5, -.62, z) * .8) }; add(c)
  } else {
    const a = new Form(.024, { color: k.back, k: .035, gloss: .3, stain: .06 }), E = k.eggs ? 1.45 : 1, Y = k.eggs ? .56 : .5
    a.egg(0, .42, -.04, .15 * slim, .105 * slim, .19, { tag: on(0) }).egg(0, .43, -.2, .1 * slim, .085 * slim, .1, { tag: on(0) }).egg(0, Y, .4 + (E - 1) * .2, .21 * E * slim, .19 * E * slim, .27 * E * slim, { tag: on(1), k: .02 }).egg(0, Y - .06, .66 * (k.eggs ? 1.28 : 1), .03, .03, .05, { tag: on(1) })
    a.bump = (x, y, z) => (noise(x * 70, y * 70, z * 30) - .5) * .016 - (z > .2 && k.eggs ? Math.max(0, noise(x * 12, y * 12, z * 12) - .56) * .16 : 0)
    // A mark on the back, as wasps have it: keep away.
    a.paint = (x, y, z, w, n) => { dirty(x, y, z, w, .4); if (z > .14) { const u = Math.abs(x) / slim, v = (z - .4) / E, m = Math.abs(u - .075 - Math.sin(v * 24) * .035) < .022 && n[1] > .1 || Math.abs(Math.sin(v * 21)) > .93 && n[1] < .5; if (m) to(w, bar, .85) } else if (Math.abs(x) < .016 || Math.abs(Math.abs(x) - .07) < .012) to(w, bar, .5) }
    add(a)
  }
  const seen = bare(out), low = coarse > NEAR, N = low ? 5 : 7
  // The legs are the same from afar, only with fewer corners.
  for (let i = 0; i < 4; i++) both((s, j) => {
    const c = new Clay(), a = [-1.02, -.36, .3, .98][i] , l = crab ? [.62, .7, .72, .66][i] : [.94, .84, .84, 1][i] * slim, dx = Math.cos(a) * s, dz = Math.sin(a), z0 = -.15 + i * .1, at = (d, y) => [s * .13 + dx * d, y, z0 + dz * d], r = crab ? 1.5 : k.eggs ? 1.15 : slim
    const h = at(.02, .41), p = at(l * .3, crab ? .5 : .74), q = at(l * .68, crab ? .3 : .42), e = at(l * .98, 0), col = crab ? k.shell : k.back, two = crab ? k.under : k.bar
    c.limb(h, p, .034 * r, .027 * r, col, N).limb(p, q, .026 * r, .018 * r, two, N).limb(q, e, .017 * r, .005, col, N)
    if (!low && !crab) { for (let t = 1; t < 5; t++) { const u = t / 5, m = p.map((v, n) => v + (q[n] - v) * u); c.limb(m, [m[0] + dx * .03, m[1] + .05, m[2] + dz * .03], .0035, .0008, two, 4) } }
    clip(seen, c, 4 + i * 2 + j)
  })
  const c = new Clay()
  if (crab) both(s => c.limb([s * .06, .5, -.2], [s * .075, .6, -.25], .014, .012, k.under, 6).lump(s * .075, .615, -.255, .042, .042, .042, glow(k.eyes, 1.6), { soft: 1 }).limb([s * .03, .42, -.24], [s * .015, .34, -.29], .014, .008, k.under, 5))
  else {
    // Eight eyes, two of them large.
    for (const [x, y, z, r] of [[.03, .455, -.285, .034], [.066, .47, -.262, .02], [.05, .492, -.255, .018], [.022, .495, -.262, .016]]) both(s => c.lump(s * x * slim, y, z, r, r, r * .8, glow(k.eyes, 2.4), { soft: 1 }))
    both((s, i) => { const f = new Clay(); f.lump(s * .035, .39, -.285, .055, .09, .06, k.bar, { soft: .9 }).limb([s * .035, .35, -.3], [s * .026, .27, -.315], .016, .002, '#120d0c', 6); if (!low) f.limb([s * .085, .4, -.24], [s * .12, .42, -.38], .016, .012, k.back, 6).limb([s * .12, .42, -.38], [s * .1, .3, -.44], .012, .006, k.bar, 6); clip(seen, f, 2 + i) })
  }
  if (k.horns) for (let i = 0; i < 5; i++) both(s => c.limb([s * (.05 + i * .02), .52, -.1 + i * .05], [s * (.08 + i * .045), .72 - i * .02, -.06 + i * .07], .02, .002, crab ? k.under : k.bar, 6))
  clip(seen, c, 0)
  if (k.eggs && !low) { const e = new Clay(); for (let i = 0; i < 9; i++) { const a = i * 2.399, v = (i + .5) / 9, r = .29 * Math.sqrt(1 - (v * 2 - 1) ** 2 * .9), y = .58 + Math.abs(Math.sin(a)) * r * .8, z = .5 + (v - .5) * .62; e.lump(Math.cos(a) * r * .96, y, z, .1, .1, .1, glow('#d8b65a', .55 + (i % 3) * .18), { soft: .95 }) } clip(seen, e, 1) }
  return seen
}

// ================ many small ones: a bone for each
const RATS = 12, FUR = ['#4a4038', '#5d5046', '#36302c', '#6e6256']
function pack(k, coarse) {
  const seen = heap(), low = coarse > NEAR
  for (let i = 0; i < RATS; i++) {
    const c = new Clay(), f = FUR[i % 4], g = .9 + (i * 7 % 5) * .08, N = low ? 4 : 6
    if (low) c.limb([0, .07 * g, .1 * g], [0, .065 * g, -.1 * g], .055 * g, .04 * g, f, 5).limb([0, .065 * g, -.1 * g], [0, .055 * g, -.2 * g], .035 * g, .01, f, 5).limb([0, .06 * g, .14 * g], [.03, .025, .38 * g], .009, .003, '#8d6a60', 4)
    else {
      c.limb([0, .078 * g, .11 * g], [0, .076 * g, -.02 * g], .06 * g, .056 * g, f, 8).limb([0, .076 * g, -.02 * g], [0, .07 * g, -.1 * g], .056 * g, .041 * g, f, 8).limb([0, .068 * g, -.12 * g], [0, .058 * g, -.195 * g], .033 * g, .011 * g, f, N).box(0, .059 * g, -.208 * g, .014, .012, .01, '#a8605a', { cut: .3 })
      c.limb([0, .065 * g, .15 * g], [.03 * (i % 2 ? 1 : -1), .025, .28 * g], .011, .008, '#9a7468', 5).limb([.03 * (i % 2 ? 1 : -1), .025, .28 * g], [-.03, .03, .42 * g], .008, .003, '#9a7468', 5)
      both(s => { c.rod(s * .036 * g, .115 * g, -.09 * g, .021 * g, .008, '#a8746a', { sides: 8, ry: s * .5 }).box(s * .027 * g, .085 * g, -.138 * g, .012, .012, .012, glow('#ff4a2a', 2.4), { cut: .35 }); for (const z of [.1, -.05]) c.limb([s * .045 * g, .05 * g, z * g], [s * .055 * g, .008, (z - .035) * g], .013 * g, .008, '#8d6a60', 4) })
      c.box(0, .048 * g, -.198 * g, .012, .016, .004, BONE)
    }
    clip(seen, c, i)
  }
  return seen
}
const SHAPE = { lizard, dog, spider, pack }
recipe('beast', (form, coarse) => SHAPE[LOOK[form].rig](LOOK[form], coarse))
const shape = (form, coarse) => { const g = get('beast', [form, coarse], coarse > NEAR) || shape(form, FAR); return g.boundingSphere ? g : bounds(g, 2.4) }
export const breed = forms => { for (const c of [FAR, NEAR]) for (const f of forms) if (LOOK[f]) ask('beast', [f, c]) }

// ---- how they go
export class Beast {
  constructor(p, material) {
    this.p = p; this.skin = this.material = material
    this.form = formOf(p.zed, p.look); this.k = LOOK[this.form]; this.rig = this.k.rig
    this.rest = RIGS[this.rig]
    this.root = new Group(); this.lean = new Group(); this.root.add(this.lean); this.root.rotation.order = 'YXZ'; this.root.scale.setScalar(p.size || 1)
    this.bones = []
    for (const [up, x, y, z] of this.rest) { const o = new Group(), q = this.rest[up]; o.position.set(x - (q?.[1] || 0), y - (q?.[2] || 0), z - (q?.[3] || 0)); (up < 0 ? this.lean : this.bones[up]).add(o); this.bones.push(o) }
    this.body = new Mesh(shape(this.form, NEAR), material); this.body.receiveShadow = true
    this.phase = p.id * 1.7 % 6; this.down = this.swing = this.howl = this.turn = this.air = this.flip = this.low = this.drop = this.fast = 0; this.odd = p.id * 1.7 % 1; this.most = 1
    this.at = null
    if (this.rig === 'pack') this.rats = Array.from({ length: RATS }, (_, i) => ({ late: .04 + i * .045, a: i * 2.4, r: .1 + .34 * Math.sqrt((i + .5) / RATS), x: null, y: 0, z: 0, yaw: 0, t: i * 1.3, gone: 0 }))
  }
  hold() { }
  // Where its eyes are, see eyes.js.
  gaze(put) {
    const { x, y, z } = this.root.position
    if (this.rats) { const l = this.skin.userData.bones.value; for (let i = 0; i < RATS; i++) if (!this.rats[i].gone) { const e = this.one ??= []; for (let j = 0; j < 16; j++) e[j] = l[i * 16 + j]; e[12] += x; e[13] += y; e[14] += z; put(e, 0, .075, -.15, '#ff7a4a') } return }
    const [bone, a, b, c] = GAZE[this.form] || GAZE[this.rig], r = this.rest[bone], e = this.bones[bone].matrixWorld.elements
    for (const s of [-1, 1]) put(e, s * a - r[1], b - r[2], c - r[3], this.k.eyes)
  }
  claw() { this.swing = 1; this.side = !this.side }
  roar(act) { this.howl = 1; this.act = act; this.acts = 0 }
  enters(how, d) { this.comes = how === 'drop' ? d : 0; if (how !== 'drop') this.howl = 1 }
  far(yes) { const g = shape(this.form, yes ? FAR : NEAR); if (this.body.geometry !== g) this.body.geometry = g }

  show(p, dt) {
    p = pose(this, p, dt)
    const speed = Math.hypot(p.vx, p.vz), f0 = this.down = p.alive ? 0 : Math.min(1, this.down + dt * 3), f = f0 * f0 * (3 - 2 * f0)
    this.swing = Math.max(0, this.swing - dt * 1.9); this.howl = Math.max(0, this.howl - dt * 1.2)
    const turn = this.was === undefined ? 0 : Math.atan2(Math.sin(p.yaw - this.was), Math.cos(p.yaw - this.was)) / Math.max(dt, .001); this.was = p.yaw
    this.turn += (Math.max(-3, Math.min(3, turn)) - this.turn) * Math.min(1, dt * 6)
    if (this.comes > 0) this.comes -= dt
    this.air += ((p.ground && !(this.comes > 0) || f ? 0 : 1) - this.air) * Math.min(1, dt * 9)
    // Under a ceiling, or on the way down from it. The dead do not stay up there.
    const S = this.p.size || 1
    this.flip += ((p.climbs ? 1 : 0) - this.flip) * Math.min(1, dt * (p.climbs ? 7 : 11)); this.low += ((p.low || 0) - this.low) * Math.min(1, dt * 9)
    if (p.alive) this.drop = this.fast = 0; else if (p.floor !== undefined && p.y - this.drop > p.floor + .02) { this.fast += dt * 15; this.drop = Math.min(p.y - p.floor, this.drop + this.fast * dt) }
    this.root.position.set(p.x, p.y - this.drop + this.flip * HANG * S, p.z); this.root.rotation.set(0, p.yaw, this.flip * PI)
    this.body.position.copy(this.root.position)
    if (this.rats) { this.scurry(p, dt, speed); return }
    const s = this.swing, back = s > .6 ? ease(1, .6, s) : 0, hit = s && s <= .6 ? ease(.6, .35, s) * ease(0, .25, s) : 0, h = Math.sin(this.howl * PI) * (1 - f)
    this[this.rig](p, dt, speed, f, back, hit, h)
    this.write()
  }
  write() {
    const to = this.skin.userData.bones.value, { x, y, z } = this.root.position
    this.root.updateMatrixWorld(true)
    this.bones.forEach((b, i) => { const e = b.matrixWorld.elements, k = i * 16, [, p, q, r] = this.rest[i]; to.set(e, k); to[k + 12] += -x - e[0] * p - e[4] * q - e[8] * r; to[k + 13] += -y - e[1] * p - e[5] * q - e[9] * r; to[k + 14] += -z - e[2] * p - e[6] * q - e[10] * r })
  }
  lizard(p, dt, speed, f, back, hit, h) {
    const size = p.size || this.p.size || 1, B = this.bones, up = 1 - f, w = Math.min(1, speed / 2.2) * up, run = Math.min(1, speed / 6) * up, t = this.phase += dt * (1.6 + speed * 1.75 / size), a = this.air * up, idle = Math.sin(t * .6) * (1 - w)
    // Falls on its side, the legs still away from it.
    this.lean.rotation.set(0, 0, f * 1.45); this.lean.position.set(f * .3, -f * .02, 0)
    B[0].position.y = .95 - this.low * .16 - .05 * w + Math.abs(Math.sin(t)) * .05 * w - a * .02
    B[0].rotation.set(-.06 * run - a * .3 - h * .28 + hit * .22 - back * .14, Math.sin(t) * .1 * w, Math.sin(t) * .05 * w)
    B[1].rotation.set(-.04 * run + h * .1, -Math.sin(t) * .12 * w + this.turn * .05, 0)
    B[2].rotation.set(.1 * run + h * .5 - back * .35 + hit * .35 + idle * .06 + Math.cos(t * 2) * .05 * w + f * .4, Math.sin(t * .31 + this.odd * 9) * .28 * (1 - run) * up + this.turn * .09, 0)
    B[3].rotation.x = -(.1 + Math.max(0, Math.sin(t * .7)) * .1 + back * .75 + h * .75 + a * .5 + (this.howl ? 0 : hit * -.05) + f * .4)
    B[4].rotation.set(.05 + idle * .04 - a * .2 + h * .2 - f * .1, -Math.sin(t) * .14 * w - this.turn * .14 + Math.sin(t * .5) * .1 * (1 - w) * up, 0); B[5].rotation.set(.06 + a * .2, -Math.sin(t - .8) * .22 * w - this.turn * .2 + Math.sin(t * .5 - .9) * .2 * (1 - w) * up, 0)
    both((s, i) => {
      const q = t + i * PI, x = Math.sin(q), lift = Math.max(0, Math.cos(q))
      const th = x * .62 * w + lift * .3 * w + a * (i ? 1 : .8) + f * (i ? .7 : .1), kn = -lift * .75 * w - x * .12 * w - a * .5 - f * .6, ft = -(th + kn) * .8 * up + lift * .55 * w * (x > 0 ? .3 : 1) + a * .9 + f * .5
      B[6 + i].rotation.set(th, 0, s * f * .25); B[8 + i].rotation.x = kn; B[10 + i].rotation.x = ft
      B[12 + i].rotation.set(.1 + Math.sin(q * 1) * .1 * w + a * 1.1 + back * .7 + h * .5, 0, s * (.12 + a * .4 + h * .5))
    })
  }
  dog(p, dt, speed, f, back, hit, h) {
    const B = this.bones, up = 1 - f, w = Math.min(1, speed / 2) * up, run = ease(2.6, 5, speed) * up, t = this.phase += dt * (2 + speed * 2), a = this.air * up
    this.lean.rotation.set(0, 0, f * 1.5); this.lean.position.set(f * .12, -f * .0, 0)
    // Walking the legs go crosswise; in a run it stretches and folds.
    const g = Math.sin(t) * run
    B[0].position.y = .62 - this.low * .13 * up + Math.abs(Math.cos(t)) * .05 * run - .02 * w; B[0].rotation.set(g * .16 + a * .25 - hit * .1, 0, 0); B[1].rotation.set(-g * .24 - .1 * run + back * .12 - h * .2, this.turn * .08, 0)
    B[2].rotation.set(-.55 * this.low - .28 * (1 - run) + g * .12 - back * .4 + hit * .5 + h * .4 + Math.sin(t * .5) * .05, Math.sin(t * .23 + this.odd * 9) * .3 * (1 - run) * up + this.turn * .1, f * .3)
    B[3].rotation.x = -(.18 + Math.abs(Math.sin(t * 1.3)) * .12 + back * .6 + a * .4 + f * .3)
    B[4].rotation.set(.3 * run + Math.sin(t) * .1 * w, Math.sin(t * .9) * .3 * (1 - run) * up, 0)
    both((s, i) => {
      const x = mix(Math.sin(t + i * PI), Math.sin(t + i * .5), run), l = Math.max(0, mix(Math.cos(t + i * PI), Math.cos(t + i * .5), run)), y = mix(Math.sin(t + (1 - i) * PI), -Math.sin(t + i * .4), run), m = Math.max(0, mix(Math.cos(t + (1 - i) * PI), -Math.cos(t + i * .4), run))
      B[5 + i].rotation.set(x * mix(.4, .85, run) * w + a * .9 + f * .4, 0, s * f * -.2); B[7 + i].rotation.x = -l * 1 * w - a * .5 - f * .5
      B[9 + i].rotation.set(y * mix(.38, .8, run) * w - a * .7 - f * .3, 0, 0); B[11 + i].rotation.x = m * .7 * w * .6 - m * .3 * w + a * .5 + f * .4
    })
  }
  spider(p, dt, speed, f, back, hit, h) {
    const size = this.p.size || 1, B = this.bones, up = 1 - f, crab = !!this.k.shell, w = Math.min(1, speed / 1.2) * up, t = this.phase += dt * (1.2 + speed * 3.4 / size), a = this.air * up, rear = back * .45 + h * .6 - hit * .12
    // On its back, with the legs drawn in.
    this.lean.rotation.set(0, 0, f * PI); this.lean.position.set(0, f * .52, 0)
    B[0].position.y = .42 + (Math.sin(t * 2) * .012 * w + Math.sin(t * .8) * .012 * (1 - w)) - hit * .06 + rear * .12 - this.low * .12 * up; B[0].rotation.set(rear + a * .3, Math.sin(t) * .04 * w, 0); B[1].rotation.set(-rear * .5 + Math.sin(t * .7) * .04 * up + a * .2, -Math.sin(t) * .06 * w + this.turn * .05, 0)
    both((s, i) => { const o = crab ? .5 : 1; B[2 + i].rotation.set(crab ? this.low * .55 + back * .7 + h * .8 - hit * .5 + Math.sin(t * .6 + i * 2) * .1 * up : back * .7 * o + h * .7, crab ? s * (this.low * -.55 + back * .5 - hit * .45 + h * .3) : 0, s * (Math.sin(t * 2.3 + i) * .12 * (1 - w) * o * up)) })
    for (let i = 0; i < 4; i++) both((s, j) => {
      const q = t + ((i + j) % 2) * PI + i * .35, x = Math.sin(q), l = Math.max(0, Math.cos(q)), lead = i === 0 ? rear * 1.3 : i === 1 ? rear * .6 : 0
      B[4 + i * 2 + j].rotation.set(0, s * x * (crab ? .1 : .27) * w, s * (l * .3 * w + lead + a * .35 - f * 1.05 + (crab ? x * .16 * w : 0) - rear * .2 + Math.sin(t * .8 + i) * .015))
    })
  }
  // They run where the first one ran, each a bit later, and around it when it stands.
  scurry(p, dt, speed) {
    const to = this.skin.userData.bones.value, l = this.way ??= [], now = this.clock = (this.clock || 0) + dt, S = this.p.size || 1
    l.push([now, p.x, p.y, p.z]); while (l.length > 2 && now - l[1][0] > .7) l.shift()
    this.most = Math.max(this.most, this.p.hp || 0, this.p.most > 100 ? 0 : this.p.most || 0)
    const alive = p.alive ? Math.max(3, Math.ceil(RATS * Math.min(1, (this.p.hp || 1) / this.most))) : 0
    this.rats.forEach((r, i) => {
      let m = l.length - 1; while (m > 0 && now - l[m][0] < r.late) m--
      const [, x0, y0, z0] = l[m], a = r.a + this.odd * 6 + (speed < 1 ? now * (i % 2 ? 1.6 : -1.3) : 0), x = x0 + Math.cos(a) * r.r * S, z = z0 + Math.sin(a) * r.r * S, dead = i >= alive
      if (r.x === null || Math.hypot(x - r.x, z - r.z) > 3) { r.x = x; r.y = y0; r.z = z }
      const vx = x - r.x, vz = z - r.z, k = dead ? 0 : Math.min(1, dt * 14)
      r.x += vx * k; r.z += vz * k; r.y += (y0 - r.y) * (dead ? 0 : Math.min(1, dt * 12))
      const d = Math.hypot(vx, vz) * k / Math.max(dt, .001)
      if (d > .25) { const w = Math.atan2(-vx, -vz), e = Math.atan2(Math.sin(w - r.yaw), Math.cos(w - r.yaw)); r.yaw += e * Math.min(1, dt * 12) }
      r.gone = dead ? Math.min(1, r.gone + dt * 3) : Math.max(0, r.gone - dt * 3); r.t += dt * (3 + d * 5)
      const hop = Math.abs(Math.sin(r.t)) * .035 * Math.min(1, d / 2) + (this.swing && !dead ? Math.max(0, Math.sin(this.swing * PI + i)) * .22 : 0), pitch = Math.cos(r.t) * .16 * Math.min(1, d / 2) + (hop > .06 ? .4 : 0), roll = r.gone * PI, c = Math.cos(r.yaw), s = Math.sin(r.yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll), o = i * 16
      // Turned by yaw, then pitch, then roll.
      to[o] = (c * cr + s * sp * sr) * S; to[o + 1] = cp * sr * S; to[o + 2] = (-s * cr + c * sp * sr) * S
      to[o + 4] = (-c * sr + s * sp * cr) * S; to[o + 5] = cp * cr * S; to[o + 6] = (s * sr + c * sp * cr) * S
      to[o + 8] = s * cp * S; to[o + 9] = -sp * S; to[o + 10] = c * cp * S
      to[o + 12] = r.x - p.x; to[o + 13] = r.y - p.y + hop + r.gone * .12; to[o + 14] = r.z - p.z; to[o + 15] = 1; to[o + 3] = to[o + 7] = to[o + 11] = 0
    })
    for (let i = RATS; i < 14; i++) to.fill(0, i * 16, i * 16 + 16)
  }
}
