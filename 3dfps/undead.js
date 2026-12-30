// How the dead look. The same bones as a soldier, only that where that one has
// its gun, these have two arms of their own.
import { BufferGeometry, BufferAttribute, Group } from './lib/three.js'
import { ink } from './mesh.js'
import { Clay, Soldier } from './models.js'

// Brighter than any cloth, to be seen in the dark.
const glow = (c, k = 5) => ink(c).map(v => v * k)
const SKIN = ['#8d9a7c', '#9a9a86', '#7f8c84', '#a08d7c'], DARK = '#17191a', BLOOD = '#5a1712', BONE = '#cfc7ad'
// What they were, by where they are: upper body, legs, and something on top.
const WAS = {
  house: [['#5d6470', '#3b3f47', ''], ['#7d5a4a', '#43424a', ''], ['#6b6d51', '#4c463a', 'hat']],
  street: [['#68707c', '#2f333b', 'tie'], ['#8a5648', '#46505e', ''], ['#c0a13e', '#3f434a', 'vest']],
  tunnel: [['#c08a2c', '#4a4f58', 'helmet'], ['#55616b', '#3a4046', 'helmet'], ['#6d6455', '#46413a', 'vest']],
  cube: [['#aaa595', '#a39e8f', 'number'], ['#98a0a2', '#8f989b', 'number'], ['#b0a18a', '#a5977f', 'number']],
  ferry: [['#d0672c', '#36404a', 'float'], ['#e4e2d8', '#2c3644', 'cap'], ['#3c5670', '#2c3644', '']]
}
const KINDS = {
  walker: {}, runner: { thin: .86, eyes: '#ff7a3a', hood: true }, welder: { eyes: '#8fe0ff', mask: true, cloth: ['#4a4238', '#33312e'] },
  hulk: { wide: 1.5, eyes: '#ff9a3a', plates: true, cloth: ['#4d565b', '#3c4347'] }, bloater: { belly: true, eyes: '#c8f05a', cloth: ['#7c8a4c', '#4c5138'] },
  spitter: { eyes: '#8cff6a', neck: true, cloth: ['#5c6a50', '#40473a'] }, boss: { wide: 1.35, eyes: '#ffd24a', red: true, cloth: ['#8f1d16', '#3c1512'] }
}
const kept = {}

function shape(kind, look, site) {
  const id = `${kind}/${look}/${site}`
  if (kept[id]) return kept[id]
  const k = KINDS[kind], [coat, legs, extra] = (WAS[site] || WAS.house)[look % 3], top = k.cloth?.[0] || coat, low = k.cloth?.[1] || legs, skin = k.red ? '#a8483a' : k.belly ? '#a3ad6a' : SKIN[look % SKIN.length], w = k.wide || k.thin || 1
  const hips = new Clay().lump(0, .02, 0, .33 * w, .24, .22 * w, low).box(0, .1, 0, .34 * w, .04, .23 * w, DARK)
  const chest = new Clay().lump(0, .24, 0, .39 * w, .5, .24 * w, top).lump(0, .47, .02, .2 * w, .13, .17 * w, skin)
  // Torn open, with what is behind it.
  chest.box(.06 * w, .22, -.115 * w, .13, .16, .03, BLOOD, { rz: .5 })
  for (const y of [.18, .23, .28]) chest.box(.06 * w, y, -.128 * w, .1, .014, .02, BONE, { rz: .15 })
  chest.box(-.09 * w, .08, -.11 * w, .1, .07, .03, BLOOD, { rz: -.3 })
  if (k.belly) { chest.lump(0, .14, -.08, .66, .58, .6, '#93a052', { soft: .9 }); for (const [x, y, z] of [[.2, .2, -.3], [-.17, .05, -.31], [.03, .3, -.31], [-.24, .3, -.2], [.27, 0, -.2]]) chest.lump(x, y, z, .11, .11, .09, glow('#c6e048', 1.6)) }
  if (k.plates) { chest.box(0, .27, -.02, .5, .36, .42, '#6c777c', { cut: .15, top: .9 }).box(0, .27, -.225, .34, .24, .03, '#8b979b').box(0, .27, -.245, .04, .24, .02, '#c08a2c'); for (const s of [-1, 1]) chest.box(s * .33, .46, 0, .2, .12, .28, '#59646a', { cut: .25, rz: -s * .2 }) }
  if (k.red) { for (const s of [-1, 1]) { chest.lump(s * .29, .46, .02, .26, .22, .28, '#a3261c'); for (const z of [-.06, .08]) chest.limb([s * .32, .52, z], [s * .4, .72, z * 1.4], .035, .008, BONE, 6) } for (let i = 0; i < 4; i++) chest.limb([0, .1 + i * .12, .14], [0, .18 + i * .12, .29], .03, .006, BONE, 6); chest.box(0, .25, -.17, .05, .3, .02, glow('#ff5a2a', 2.5)) }
  if (k.hood) chest.lump(0, .5, .05, .25, .17, .2, top)
  if (k.mask) chest.box(0, .16, -.13, .27, .4, .03, '#6a5238')
  const plain = kind === 'walker' || kind === 'runner'
  if (plain && extra === 'tie') chest.box(-.02, .3, -.13, .05, .22, .012, '#8e2f2a', { rz: .12 })
  if (plain && extra === 'vest') { chest.box(0, .27, 0, .4 * w, .34, .26 * w, '#d8cc3a', { cut: .2 }); chest.box(0, .24, 0, .41 * w, .04, .27 * w, '#dfe5e6') }
  if (plain && extra === 'float') { for (const s of [-1, 1]) chest.lump(s * .1, .28, -.12, .16, .34, .11, '#e8812f'); chest.lump(0, .5, .05, .3, .12, .22, '#e8812f') }
  if (plain && extra === 'number') chest.box(-.08, .36, -.122, .1, .05, .012, DARK)
  const nk = k.neck ? .13 : 0, head = new Clay()
  if (nk) head.limb([0, -.02, .02], [0, nk, -.03], .06, .055, skin)
  head.lump(0, .1 + nk, -.005, .175, .24, .2, skin, { soft: .8 }).box(.012, .015 + nk, -.075, .09, .06, .06, skin, { cut: .3, rx: .3 }).box(.012, .043 + nk, -.1, .075, .025, .02, k.neck ? glow('#7cf05a', 2) : BLOOD)
  if (k.mask) head.lump(0, .1 + nk, -.02, .24, .29, .25, '#3e474c', { soft: .55 }).box(0, .125, -.145, .15, .055, .02, glow('#7ed4ff', 1.4), { cut: .2 })
  else {
    for (const s of [-1, 1]) head.box(s * .042, .118 + nk, -.095, .045, .035, .02, DARK).lump(s * .042, .118 + nk, -.104, .02, .018, .014, glow(k.eyes || '#ffe08a'))
    if (k.hood) head.lump(0, .14, .025, .24, .25, .25, top, { soft: .75, from: .3 })
    else if (k.red) for (const s of [-1, 1]) head.limb([s * .07, .19, 0], [s * .15, .34, -.05], .03, .006, BONE, 6)
    else if (extra === 'helmet' && plain) head.lump(0, .14, .005, .24, .2, .27, look ? '#c9b43a' : '#c4572e', { soft: .8, from: .5 }).lump(0, .2, -.12, .05, .045, .04, glow('#fff0c0', 1.5))
    else if (extra === 'cap' && plain) head.box(0, .215, 0, .22, .05, .23, '#dedfd8', { cut: .3 }).box(0, .195, -.12, .16, .012, .08, DARK)
    else if (!k.plates) head.lump(.01, .16 + nk, .03, .185, .16, .19, ['#3a322a', '#57504a', '#2a2826'][look % 3], { soft: .8, from: .35 })
  }
  const thigh = new Clay().limb([0, 0, 0], [0, -.4, 0], .085 * w, .062 * w, low), shin = new Clay().limb([0, 0, 0], [0, -.36, 0], .06 * w, .045 * w, low).box(0, -.4, -.035, .1 * w, .09, .25, DARK, { cut: .3 }), bare = new Clay().limb([0, 0, 0], [0, -.2, 0], .06 * w, .05 * w, low).limb([0, -.18, 0], [0, -.37, 0], .038 * w, .034 * w, skin).box(0, -.4, -.035, .085 * w, .06, .22, skin, { cut: .3 })
  // An arm that hangs down. It is turned at the shoulder.
  const arm = s => {
    const c = new Clay(), big = k.red ? 1.25 : 1, a = [s * .03, -.27 * big, -.02], h = [s * .01, -.52 * big, -.07]
    c.limb([0, 0, 0], a, .068 * w, .052 * w, top).limb(a, h, .045 * w * big, .036 * w * big, s > 0 && !k.mask ? skin : top).lump(h[0], h[1] - .05, h[2], .08 * w * big, .11 * big, .06 * w * big, k.mask ? '#6a5238' : skin)
    for (let i = -1; i < 2; i++) c.limb([h[0] + i * .025 * w * big, h[1] - .09 * big, h[2] - .01], [h[0] + i * .034 * w * big, h[1] - .165 * big, h[2] - .045], .012 * big, k.red ? .003 : .007, k.red ? BONE : skin, 5)
    return c
  }
  const parts = [hips, chest, head, thigh, shin, thigh, bare, arm(-1), arm(1)], p = [], n = [], c = [], b = [], idx = []
  parts.forEach((q, i) => { const at = p.length / 3; for (const v of q.p) p.push(v); for (const v of q.n) n.push(v); for (const v of q.c) c.push(v); for (let j = 0; j < q.p.length / 3; j++) b.push(i); for (const v of q.i) idx.push(at + v) })
  const g = new BufferGeometry()
  for (const [name, l, size] of [['position', p, 3], ['normal', n, 3], ['color', c, 3], ['bone', b, 1]]) g.setAttribute(name, new BufferAttribute(new Float32Array(l), size))
  g.setIndex(idx)
  g.computeBoundingSphere()
  g.boundingSphere.center.set(0, 1, 0); g.boundingSphere.radius = 2.6
  return kept[id] = g
}
// All that may come on this map, before the first of them does.
export function ready(map) { for (const k of ['walker', 'runner', ...map.foes]) for (let i = 0; i < 3; i++) shape(k, i, map.site) }

export class Undead extends Soldier {
  constructor(p, material, site) {
    super(p, material, () => shape(p.zed, p.look % 3, site))
    this.arms = [-1, 1].map(s => { const a = new Group(); a.position.set(s * .21 * (KINDS[p.zed].wide || 1), .43, 0); this.chest.add(a); return a })
    this.bones = [...this.bones.slice(0, 7), ...this.arms]
    this.root.scale.setScalar(p.size || 1)
    this.swing = this.howl = 0
    // Nobody walks like anyone else.
    this.odd = p.id * 1.7 % 1
  }
  hold() { }
  claw() { this.swing = 1; this.side = !this.side }
  roar() { this.howl = 1 }
  show(p, dt) {
    this.swing = Math.max(0, this.swing - dt * 1.7)
    this.howl = Math.max(0, this.howl - dt * 1.2)
    this.fast = Math.hypot(p.vx, p.vz) > 3.6
    super.show({ ...p, pitch: 0 }, dt)
  }
  pose() {
    const f = this.down, s = this.swing, t = this.phase, o = this.odd, up = 1 - f, h = Math.sin(this.howl * Math.PI)
    // The arm goes back, and then down on someone.
    const hit = s > .62 ? (1 - s) / .38 : s / .62, blow = s > .62 ? 1.5 * hit : 1.5 - 2.2 * (1 - hit)
    this.chest.rotation.x += (this.fast ? -.42 : -.16 - o * .14 + (s ? -.2 * hit : 0) + h * .5) * up
    this.chest.rotation.z = (Math.sin(t * .5 + o * 6) * .07 + (o - .5) * .16) * up
    this.head.rotation.set((this.fast ? .4 : .1) + h * .5, 0, (o - .5) * .55 * up)
    this.arms.forEach((a, i) => {
      const way = i ? 1 : -1, own = this.fast ? .35 + Math.sin(t + i * Math.PI) * .9 : 1.05 + (i === (o > .5 ? 1 : 0) ? -.65 : .15) + Math.sin(t * .7 + i * 2) * .1
      a.rotation.set((own + (s && (i === +!!this.side || this.p.size > 1.3) ? blow * .9 : 0) + h * 1.2) * up + f * 2.4, 0, way * (.12 + o * .1 + h * .8 + f * .5))
    })
    super.pose()
  }
}
