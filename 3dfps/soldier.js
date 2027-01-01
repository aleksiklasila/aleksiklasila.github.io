// Those who fight: how they are dressed, and how they stand, run and fall.
import { Mesh, Vector3 } from './lib/three.js'
import { Clay } from './models.js'
import { gunShape } from './guns.js'
import { Form, heap, bare, clip, geometry, packed, joined, folds, noise, ease } from './sculpt.js'
import { recipe, ask, get } from './forge.js'
import { gasmask, lenses, scarf, shades, goggles, balaclava } from './masks.js'
import { ink } from './mesh.js'
import { Frame, JOINT, HEAD, CHEST, HIPS, HELD, follows, settle, face, hand } from './body.js'

// Jacket, vest, helmet, trousers.
export const LOOKS = [['#7b7358', '#4a4a3c', '#55543f', '#5f5a46'], ['#566268', '#33393c', '#3f474a', '#454e52'], ['#8a6a4e', '#54402f', '#5e4a38', '#4f463c'], ['#6b5a72', '#3e3444', '#4a3f50', '#453d4b'], ['#4e6b5a', '#2f4037', '#3a4c42', '#3d4a42'], ['#8d8453', '#565032', '#635c3b', '#56523f'], ['#7a5353', '#472f2f', '#543a3a', '#4b3c3c'], ['#5f6f86', '#374252', '#414d5e', '#3f4857']]
const BLUE = ['#55626c', '#33506c', '#41607e', '#4a545c'], RED = ['#76615b', '#77372d', '#8a4238', '#5e5049'], SKIN = ['#c08e6c', '#85593f', '#d3a688', '#66432f']
export const wears = (team, look) => team === 1 ? BLUE : team === 2 ? RED : LOOKS[look % LOOKS.length]
const BLACK = '#25282a', STRAP = '#3a3c36', SOLE = '#1a1918', STEEL = '#565c60'
// Cloth lies in folds where it bends, and gets dirty from below.
const creased = (much, s) => (x, y, z) => folds(x, y, z, s) * much * (.45 + .55 * Math.max(ease(.16, 0, Math.abs(y - .5)), ease(.13, 0, Math.abs(y - 1.13)), ease(.3, .16, y), ease(.12, 0, Math.abs(y - .86))))
const worn = (x, y, z, w) => { const d = ease(.55, .05, y) * .35 + noise(x * 5, y * 5, z * 5) * .16; for (let i = 0; i < 3; i++) w.ink[i] = w.ink[i] * (1 - d) + [.1, .085, .065][i] * d }

// How coarse those are that one sees from afar.
// And those that are close: in flat tones nobody misses the corners in between.
export const NEAR = 1.45, FAR = 2.1
// The body alone, for all guns. coarse: larger for who is far away.
function body(team, look, coarse) {
  const gear = look % 4
  const [cloth, vest, hat, legs] = wears(team, look), out = heap(), add = f => f.skin(out, follows, coarse), J = JOINT, camo = -.42
  const jacket = new Form(.034, { color: cloth, k: .05, stain: camo })
  jacket.egg(0, 1.26, -.004, .168, .2, .118).egg(0, 1.06, .002, .16, .15, .118).limb([-.14, 1.405, .008], [.14, 1.405, .008], .066, .066).egg(0, 1.445, .025, .105, .055, .068).egg(0, .99, .002, .17, .13, .124)
  jacket.both(s => jacket.limb([s * .045, 1.485, .035], [s * .15, 1.425, .012], .042, .052).limb([s * .02, 1.475, -.03], [s * .062, 1.5, .035], .026, .03, { k: .02 }))
  jacket.bump = creased(.013, 1); jacket.paint = worn
  add(jacket)
  const sleeves = new Form(.026, { color: cloth, k: .035, stain: camo, tag: 'arm' })
  sleeves.both(s => { const X = ([x, y, z]) => [x * s, y, z]; sleeves.egg(s * .185, 1.385, .008, .066, .075, .064).limb(X(J.arm), X(J.elbow), .058, .05).limb(X(J.elbow), [s * .305, .945, -.004], .05, .037).limb([s * .306, .945, -.004], [s * .31, .928, -.005], .04, .039, { k: .008 }) })
  sleeves.bump = creased(.015, 4); sleeves.paint = worn
  add(sleeves)
  const trousers = new Form(.031, { color: legs, k: .035, stain: camo, tag: 'leg' })
  trousers.egg(0, .925, .004, .165, .09, .122, { tag: 'body' }).both(s => { trousers.limb([s * .088, .87, .004], [s * .107, .5, -.012], .092, .067).limb([s * .107, .5, -.01], [s * .114, .2, .022], .066, .056).egg(s * .114, .205, .02, .07, .045, .07).slab(s * .178, .69, .01, .02, .078, .062, .014, { k: .01 }) })
  trousers.bump = creased(.02, 7); trousers.paint = worn
  add(trousers)
  const boots = new Form(.024, { color: '#3b3128', k: .02, tag: 'foot', gloss: .3 })
  boots.both(s => boots.limb([s * .114, .2, .022], [s * .115, .09, .022], .056, .048).slab(s * .118, .046, -.03, .046, .04, .115, .032).egg(s * .118, .048, -.115, .046, .042, .05).slab(s * .118, .014, -.035, .05, .014, .132, .012, { color: SOLE, k: .004 }))
  boots.paint = (x, y, z, w) => { if (z < -.01 && Math.abs(Math.abs(x) - .117) < .018 && y > .075 && Math.sin(y * 330) > .1) for (let i = 0; i < 3; i++) w.ink[i] *= .5; worn(x, y, z, w) }
  add(boots)
  // The vest with what hangs on it.
  const v = new Form(.022, { color: vest, k: .012, gloss: .06, soft: .005, stain: -.2 })
  v.slab(0, 1.245, -.03, .15, .165, .115, .05).slab(0, 1.235, .045, .152, .165, .085, .05).both(s => v.limb([s * .095, 1.4, -.09], [s * .1, 1.462, .01], .027, .027).limb([s * .1, 1.462, .01], [s * .095, 1.4, .09], .027, .027).slab(s * .15, 1.15, 0, .03, .06, .095, .02))
  v.egg(0, 1.47, 0, .072, .085, .09, { cut: true, k: .01 })
  for (const x of [-.082, 0, .082]) v.slab(x, 1.155, -.153, .036, .062, .024, .01).slab(x, 1.2, -.158, .037, .02, .026, .007, { color: STRAP })
  v.slab(.085, 1.305, -.143, .04, .035, .018, .01).slab(-.09, 1.31, -.143, .028, .05, .02, .01, { color: BLACK })
  v.slab(0, .985, .002, .172, .024, .13, .02, { color: STRAP }).slab(-.175, .95, -.02, .028, .055, .05, .014).slab(.182, .93, .0, .026, .075, .035, .014, { color: BLACK }).slab(-.06, .965, .135, .055, .045, .028, .014)
  if (gear !== 3) v.slab(0, 1.27, .158, .115, .15, .05, .035).slab(0, 1.215, .212, .085, .07, .022, .016).slab(0, 1.4, .155, .1, .03, .055, .022)
  add(v)
  if (gear !== 1) { const pads = new Form(.024, { color: BLACK, k: .01, tag: 'leg', gloss: .35 }); pads.both(s => pads.slab(s * .107, .5, -.066, .046, .066, .024, .018).slab(s * .107, .5, -.01, .071, .012, .07, .01, { color: STRAP })); add(pads) }
  for (const s of [-1, 1]) add(hand(s, { color: '#33342f', size: .016 }))
  // The head, with something on it.
  // Nobody shows a face: a helmet with a gas mask or goggles, black cloth, or a
  // scarf and dark glasses.
  const gas = gear === 0 && look % 8 < 4, twin = team === 2, tied = gear === 1 || gear === 3, black = ink(['#1d2021', '#3a3d34', '#1d2021', '#4a4133'][look % 4]), skin = SKIN[look % SKIN.length], f = face({ size: .0125, color: skin, paint(x, y, z, w) { balaclava(black, w, y) } })
  add(f)
  if (gas) add(gasmask({ twin }))
  if (tied) add(scarf({ color: team ? vest : ['#6d6a4c', '#8a7a5c', '#5a5f57'][look % 3], much: .4 }))
  const top = new Form(.02, { color: hat, k: .012, tag: 'head', gloss: .12, soft: .005, stain: camo })
  if (gear === 0 || gear === 2) {
    top.egg(0, 1.697, .016, .106, .108, .125).slab(0, 1.57, -.1, .2, .108, .1, .02, { cut: true, k: .006 }).slab(0, 1.55, .06, .2, .083, .1, .03, { cut: true, k: .006 })
    top.slab(0, 1.708, -.112, .022, .02, .014, .005, { color: BLACK, stain: 0 }).both(s => top.slab(s * .104, 1.69, .01, .007, .012, .05, .004, { color: BLACK, stain: 0 }))
  } else if (gear === 1) top.egg(0, 1.705, .016, .087, .085, .108).slab(0, 1.57, 0, .2, .108, .2, .01, { cut: true, k: .006 }).slab(0, 1.694, -.135, .064, .012, .054, .009, { rx: -.18, k: .012 }).both(s => top.egg(s * .092, 1.65, .01, .02, .036, .03, { color: BLACK, stain: 0, gloss: .3 }))
  else top.egg(0, 1.71, .014, .088, .082, .108).slab(0, 1.57, 0, .2, .118, .2, .01, { cut: true, k: .006 });
  // The brim is thinner than this form can be: from near it is another one, see below.
  if (gear === 3 && coarse > NEAR) top.egg(0, 1.7, .01, .15, .012, .165, { k: .014 })
  add(top)
  const seen = bare(out)
  if (coarse > NEAR) return settled(seen)
  const eyes = new Clay()
  if (gas) lenses(eyes, { twin }); else if (tied) shades(eyes)
  else if (gear === 0) goggles(eyes, team === 2 ? '#6a4a30' : '#4c5f63')
  else for (const s of [-1, 1]) eyes.lump(s * .031, .155, -.0945, .024, .0125, .02, '#a59a8c', { soft: 1 }).lump(s * .031, .1622, -.0935, .0262, .0088, .0232, skin, { soft: 1 }).lump(s * .031, .146, -.092, .0255, .007, .0215, skin, { soft: 1 }).lump(s * .031, .155, -.1035, .0115, .0115, .005, '#1c1410', { soft: 1 }).box(s * .031, .1635, -.1015, .027, .006, .012, skin, { cut: .4, rz: -s * .12 })
  if (gear === 2) eyes.box(0, .23, -.112, .15, .042, .03, BLACK, { cut: .35, rx: .25 }).box(0, .232, -.127, .125, .03, .01, '#6a7f86', { cut: .3, rx: .25 }, .9)
  if (gear === 2) for (const s of [-1, 1]) eyes.limb([s * .088, .17, -.01], [s * .03, .055, -.075], .005, .005, BLACK, 5)
  if (gear === 3) eyes.lump(0, .196, .006, .3, .02, .335, hat, { soft: 1, rx: -.05 }).lump(0, .207, .013, .188, .022, .228, STRAP, { soft: .8 })
  clip(seen, eyes, HEAD, J.head)
  const bits = new Clay().rod(-.09, .37, -.12, .004, .2, BLACK, { rx: 1.57 })
  if (!team) bits.box(-.238, .25, .015, .012, .06, .09, '#e8b04a', { rz: -.27 })
  clip(seen, bits, CHEST, J.chest)
  return settled(seen)
}
function settled(o) { for (let i = 0; i < o.p.length; i += 3) [o.p[i], o.p[i + 1], o.p[i + 2]] = settle([o.p[i], o.p[i + 1], o.p[i + 2]]); return o }
// A gun as it looks from afar: without its small faces.
function rough(c) {
  const size = i => { const [a, b, d] = [c.i[i] * 3, c.i[i + 1] * 3, c.i[i + 2] * 3], p = c.p, u = [0, 1, 2].map(k => p[b + k] - p[a + k]), v = [0, 1, 2].map(k => p[d + k] - p[a + k]); return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) }
  const l = []
  for (let i = 0; i < c.i.length; i += 3) if (size(i) > 5e-4) l.push(c.i[i], c.i[i + 1], c.i[i + 2])
  const at = new Map(), o = { p: [], n: [], c: [], g: [], i: [] }
  for (const v of l) { if (!at.has(v)) { at.set(v, at.size); for (const k of ['p', 'n', 'c']) o[k].push(...c[k].slice(v * 3, v * 3 + 3)); o.g.push(c.g[v]) } o.i.push(at.get(v)) }
  return o
}
recipe('soldier', body)
// The bodies of all these, to be there when they are seen.
export const muster = l => { for (const c of [FAR, NEAR]) for (const { team, look, zed } of l) if (!zed) ask('soldier', [team, look, c]) }
// Those that a match starts with, as they look from afar.
export const enlist = () => { for (const team of [1, 2, 0]) for (let look = 0; look < LOOKS.length; look++) ask('soldier', [team, look, FAR]) }
// With a gun as one shape, as every single mesh is a command of its own for the
// graphics chip.
const whole = {}, held = {}
export function dressed(team, look, key, coarse = NEAR) {
  const id = `${team}/${look}/${key}/${coarse}`
  if (whole[id]) return whole[id]
  const b = get('soldier', [team, look, coarse], coarse > NEAR)
  if (!b) return dressed(team, look, key, FAR)
  const g = held[key + coarse] ??= geometry(packed(gunShape(key).clays.reduce((o, c) => clip(o, coarse > NEAR ? rough(c) : c, HELD), heap())))
  return whole[id] = bounds(joined(b, g), 1.7)
}
// For leaving out who is not in view, in any pose.
export function bounds(g, r) { g.computeBoundingSphere(); g.boundingSphere.center.set(0, .8, 0); g.boundingSphere.radius = r; return g }

const OUT = [new Vector3(-.6, -1, .1), new Vector3(.75, -1, .35)], to = new Vector3()
export class Soldier extends Frame {
  // shape(coarse): another body than that of a soldier with a gun, see undead.js.
  constructor(p, material, shape, warp) {
    super(warp)
    this.skin = this.material = material
    this.p = p
    this.phase = this.down = this.low = this.yaw = this.kick = 0
    if (shape) this.shapes = shape; else this.hold('mako')
    this.body = new Mesh(this.shapes(NEAR), material)
    this.body.receiveShadow = true
  }
  hold(key) {
    if (this.key === key) return
    const { team, look } = this.p
    this.key = key
    this.shapes = c => dressed(team, look, key, c)
    if (this.body) this.body.geometry = this.shapes(NEAR)
    this.gun.at = gunShape(key)
  }
  // From far away a body with fewer corners does.
  far(yes) { const g = this.shapes(yes ? FAR : NEAR); if (this.body.geometry !== g) this.body.geometry = g }

  pose() {
    this.write(this.skin.userData.bones.value)
    this.body.position.copy(this.root.position)
  }
  // Where the flash of its gun is, in the world.
  muzzle(v) { this.kick = 1; return this.gun.localToWorld(v.set(...this.gun.at.muzzle)) }

  show(p, dt) {
    const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw), ahead = -(p.vx * sin + p.vz * cos), aside = p.vx * cos - p.vz * sin, speed = Math.hypot(ahead, aside)
    this.root.position.set(p.x, p.y, p.z)
    // The dead may only have been lying there.
    if (p.alive) this.down = this.own ? Math.max(0, this.down - dt * 1.4) : 0; else this.down = Math.min(1, this.down + dt * 3)
    const f = this.down * this.down * (3 - 2 * this.down), up = 1 - f
    this.low += ((p.low || 0) - this.low) * Math.min(1, dt * 14)
    this.root.rotation.y = p.yaw
    const crouch = this.low * up, walk = Math.min(1, speed / 4.5) * (p.ground ? 1 : .25) * up, still = (1 - walk) * up
    this.phase += dt * (3 + speed * 1.45) * (ahead < -.3 ? -1 : 1)
    // Down on the back, the knees first.
    this.lean.rotation.set(f * 1.5, 0, f * .16)
    this.lean.position.set(0, f * .13, f * .25)
    this.hips.position.y = JOINT.hips[1] - .05 * still - .37 * crouch - (.02 - Math.abs(Math.sin(this.phase)) * .045) * walk - Math.sin(f * Math.PI) * .22
    // The legs go where the feet go, the chest where the eyes look.
    const turn = speed > .5 ? Math.atan2(-aside, Math.abs(ahead)) * (ahead < -.3 ? -1 : 1) * .7 : 0
    this.yaw += (turn - this.yaw) * Math.min(1, dt * 10)
    this.hips.rotation.set(0, this.yaw - .32 * still + Math.sin(this.phase) * .1 * walk, 0)
    const own = this.hips.rotation.y, bend = p.climbs ? 0 : Math.min(.24, .07 + speed * .026) * Math.sign(ahead || 1)
    // One shoulder ahead, as one stands with a rifle.
    this.blade = this.own ? 0 : this.gun.at?.small ? -.18 : -.42
    this.chest.rotation.set(-(bend + crouch * .16) * up + p.pitch * .75 * up, this.blade * up - own, 0)
    this.head.rotation.set((p.pitch * .2 + bend * .9 + crouch * .1) * up - f * .25, (-this.blade * .92) * up + f * .5, this.gun.at?.small || this.own ? 0 : -.1 * up)
    this.legs.forEach(([a, b, c], i) => {
      const t = this.phase + i * Math.PI, air = p.ground || f ? 0 : 1, s = i ? 1 : -1, w = Math.sin(t)
      const thigh = w * .68 * walk + .1 * walk + still * (i ? .12 : .34) + crouch * (i ? 1.05 : 1.45) + air * (i ? .75 : .15) + f * (i ? .5 : .12) + Math.sin(f * Math.PI) * .5
      const knee = -(Math.max(0, Math.cos(t)) * 1.15 + .16) * walk - still * (i ? .42 : .34) - crouch * (i ? 1.75 : 1.6) - air * .8 - f * (i ? .85 : .2) - Math.sin(f * Math.PI) * .9
      a.rotation.set(thigh, 0, s * (.05 * still + crouch * .12 + f * .16))
      b.rotation.x = knee
      c.rotation.x = -(thigh + knee) * (.85 - .45 * walk) * up - Math.max(0, -w) * .5 * walk - f * .5
    })
    this.carry(p, dt, f)
    this.pose()
  }
  // The gun, and the hands on it.
  carry(p, dt, f) {
    const at = this.gun.at, small = at.small, up = 1 - f
    this.kick *= Math.exp(-dt * 16)
    this.loads = (this.loads || 0) + ((p.loads ? 1 : 0) - (this.loads || 0)) * Math.min(1, dt * 9)
    this.runs = (this.runs || 0) + ((p.runs ? 1 : 0) - (this.runs || 0)) * Math.min(1, dt * 9)
    const l = this.loads * up, r = this.runs * up
    // Turned back by as much as the chest is turned away.
    this.hand.rotation.set(-.5 * l - .5 * r - f * .4 + this.kick * .05, -this.blade * up + .65 * r + .15 * l, .12 * l + f * .8)
    this.hand.position.set(small ? .07 : .1, (small ? .37 : .315) - .1 * r - .12 * f, (small ? -.44 : -.2) + this.kick * .04 + .04 * r)
    this.gun.position.set(0, 0, 0)
    const time = this.phase, grab = (i, x, y, z) => { to.set(x, y, z).applyEuler(this.hand.rotation).add(this.hand.position); this.reach(i, to, OUT[i]) }
    grab(1, .022, -.075 + .03, .075)
    const q = at.left || [-.02, -.04, .05], busy = Math.abs(Math.sin(time * .8)) * l
    if (f > .4) this.reach(0, to.set(-.42, .2, -.12), OUT[0])
    else grab(0, q[0] - .035, q[1] - .055 - busy * .16, Math.max(q[2], -.33) + .075 + busy * .12)
  }
}
