// What all people have in common, living or not: a skeleton with its joints, how
// the skin follows it, and a head and hands to start from. Someone stands at 0, 0, 0
// and looks to -z; the arms hang. Measured from people of 1.78 m.
import { Group, Vector3, Quaternion, Matrix4 } from './lib/three.js'
import { Form, ease } from './sculpt.js'

export const HIPS = 0, CHEST = 1, HEAD = 2, THIGH = 3, SHIN = 5, FOOT = 7, ARM = 9, FORE = 11, HELD = 13, BONES = 14
export const JOINT = { hips: [0, .93, 0], chest: [0, 1.06, 0], head: [0, 1.5, .01], thigh: [.095, .9, 0], knee: [.107, .49, -.01], foot: [.115, .1, .02], arm: [.185, 1.4, .01], elbow: [.262, 1.135, .025], wrist: [.315, .9, -.01] }
// The head a bit larger and lower than it was formed: the neck was too long.
export function settle([x, y, z]) {
  const t = ease(1.47, 1.58, y), k = 1 + .075 * t
  return [x * k, y - .032 * ease(1.42, 1.56, y) + (y - 1.58) * .06 * t, z * k]
}
const flip = ([x, y, z], s) => [x * s, y, z]
// Where each of the bones is when nothing moves, in their order.
const REST = [JOINT.hips, JOINT.chest, JOINT.head, ...['thigh', 'knee', 'foot', 'arm', 'elbow'].flatMap(k => [flip(JOINT[k], -1), JOINT[k]]), [0, 0, 0]]

// Which two bones a point follows, and how much the second. No other place says
// so, or two pieces that meet would come apart.
export function follows(x, y, z, { tag }) {
  const i = x > 0 ? 1 : 0, u = Math.abs(x)
  if (tag === 'head') return [HEAD, HEAD, 0]
  if (tag === 'neck') return [CHEST, HEAD, ease(1.47, 1.56, y)]
  if (tag === 'arm') return y > 1.25 ? [CHEST, ARM + i, ease(.13, .2, u)] : [ARM + i, FORE + i, ease(1.18, 1.09, y)]
  if (tag === 'foot') return [SHIN + i, FOOT + i, ease(.17, .08, y)]
  if (tag === 'leg' && y < .66) return y < .3 ? [SHIN + i, FOOT + i, ease(.14, .07, y)] : [THIGH + i, SHIN + i, ease(.56, .42, y)]
  if (y < .96) return [HIPS, THIGH + i, ease(.95, .77, y) * ease(0, .05, u)]
  if (y < 1.2) return [HIPS, CHEST, ease(.97, 1.13, y)]
  if (y > 1.44 && u < .12) return [CHEST, HEAD, ease(1.46, 1.56, y)]
  return [CHEST, ARM + i, y > 1.26 ? ease(.155, .235, u) : 0]
}

// A face. thin: how much of the flesh is gone. jaw: how far the mouth is open.
export function face(o) {
  const { color, thin = 0, jaw = 0, dark = '#3a2620', neck = 1 } = o, f = new Form(o.size || .0092, { k: .02, color, gloss: .12, tag: 'head', soft: .006, ...o.form }), t = 1 - thin
  f.egg(0, 1.692, .012, .077, .09, .098).egg(0, 1.63, -.03, .052 + .008 * t, .07, .064)
  f.egg(0, 1.58 - jaw, -.042 + jaw * .4, .04 + .007 * t, .027, .045).egg(0, 1.56 - jaw, -.08 + jaw * .4, .019, .014, .016)
  f.both(s => f.limb([s * .054, 1.632, .0], [s * .034, 1.572 - jaw, -.045], .016, .014).egg(s * .047, 1.636, -.07, .021, .012, .02, { k: .014 }))
  f.slab(0, 1.676, -.092, .047, .009, .012, .008, { k: .016 })
  f.both(s => f.egg(s * .031, 1.656, -.112, .017 + thin * .003, .0125 + thin * .004, .019 + thin * .008, { cut: true, k: .012 }))
  if (thin) f.both(s => f.egg(s * .062, 1.598, -.045, .014, .026, .032, { cut: true, k: .022 }))
  f.limb([0, 1.666, -.1], [0, 1.627, -.119], .0075, .0105, { k: .012 }).both(s => f.egg(s * .01, 1.62, -.109, .0075, .007, .009, { k: .006 }))
  if (jaw) f.egg(0, 1.589 - jaw * .5, -.098, .023, .009 + jaw * .55, .03, { cut: true, k: .008 })
  else f.slab(0, 1.594, -.0965, .021, .0055, .008, .005, { k: .006, color: o.lips || color })
  f.both(s => f.egg(s * .078, 1.648, .008, .007, .026, .016, { k: .008, rz: -s * .15 }))
  if (neck) f.limb([0, 1.44, .028], [0, 1.6, .018], .066 - thin * .016, .056 - thin * .013, { k: .03 }).both(s => f.limb([s * .055, 1.62, .02], [s * .018, 1.46, -.028], .012, .014, { k: .016 }))
  // The dark of a mouth, and of eyes that lie deep.
  f.paint = (x, y, z, w) => {
    const a = Math.abs(x), eye = Math.hypot((a - .031) / 1.5, y - 1.656), m = jaw ? ease(.026, .012, Math.hypot(x * .8, (y - 1.589 + jaw * .5) / (.7 + jaw * 14))) * ease(-.075, -.09, z) : 0, v = ease(.02, .006, eye) * ease(-.06, -.08, z) * (.35 + thin * .45)
    for (let i = 0; i < 3; i++) w.ink[i] *= 1 - v
    if (m > 0) { const c = [.045, .008, .006]; for (let i = 0; i < 3; i++) w.ink[i] += (c[i] - w.ink[i]) * m }
    o.paint?.(x, y, z, w)
  }
  return f
}
// curl: 0 for an open hand, 1 for a fist around something.
export function hand(s, { color, curl = 1, claw = 0, size = .0105, k = .012, ...o }) {
  const f = new Form(size, { k, color, tag: 'arm', gloss: .15, soft: .006, ...o }), X = v => s * v
  f.limb([X(.314), .915, -.008], [X(.32), .87, -.014], .027, .026).slab(X(.322), .852, -.014, .0165, .04, .039, .014)
  for (let i = 0; i < 4; i++) {
    const z = -.045 + i * .021, l = [.026, .03, .028, .022][i], a = [X(.325), .818, z], spread = (1 - curl) * (z + .014) * .5
    const b = [X(.325 - .024 * curl - claw * .006), .818 - l * (1 - curl * .6), z + spread], c = [X(.325 - .036 * curl - claw * .028), b[1] - l * (.85 - curl * 1.7), z + spread * 1.8]
    f.limb(a, b, .0115, .0105).limb(b, c, .0102, claw ? .0055 : .009)
    if (claw) f.limb(c, [c[0] - s * claw * .016, c[1] - .016, c[2]], .0055, .0015, { color: o.nail || '#2b241c', gloss: .4 })
  }
  f.limb([X(.316), .87, -.045], [X(.3), .845, -.062], .014, .0115).limb([X(.3), .845, -.062], [X(.285 + (1 - curl) * .01), .83 - (1 - curl) * .012, -.055 - (1 - curl) * .012], .011, claw ? .006 : .009)
  return f
}

// ---- the bones that move
const v = () => new Vector3(), A = v(), B = v(), C = v(), D = v(), E = v(), m0 = new Matrix4(), m1 = new Matrix4(), q0 = new Quaternion()
export class Frame {
  // warp(point): when the body is not built like that of others: wider, or with a
  // longer neck. It moves the joints just as it moves the skin.
  constructor(warp = settle) {
    this.rest = REST.map((p, i) => i === HELD ? p : warp(p))
    const J = Object.fromEntries(Object.entries(JOINT).map(([k, p]) => [k, warp(p)]))
    const g = (at, up, from) => { const o = new Group(); if (at) o.position.set(at[0] - (from?.[0] || 0), at[1] - (from?.[1] || 0), at[2] - (from?.[2] || 0)); up?.add(o); return o }
    this.joint = J
    this.root = g()
    this.lean = g(null, this.root)
    this.hips = g(J.hips, this.lean)
    this.chest = g(J.chest, this.hips, J.hips)
    this.head = g(J.head, this.chest, J.chest)
    this.hand = g(null, this.chest)
    this.gun = g(null, this.hand)
    this.legs = [-1, 1].map(s => { const a = g(flip(J.thigh, s), this.hips, J.hips), b = g(flip(J.knee, s), a, flip(J.thigh, s)); return [a, b, g(flip(J.foot, s), b, flip(J.knee, s))] })
    this.arms = [-1, 1].map(s => { const a = g(flip(J.arm, s), this.chest, J.chest); return [a, g(flip(J.elbow, s), a, flip(J.arm, s))] })
    const l = this.legs, r = this.arms
    this.bones = [this.hips, this.chest, this.head, l[0][0], l[1][0], l[0][1], l[1][1], l[0][2], l[1][2], r[0][0], r[1][0], r[0][1], r[1][1], this.gun]
    this.root.rotation.order = 'YXZ'
  }
  // The bones as the graphics chip wants them, from where someone stands.
  write(to) {
    const { x, y, z } = this.root.position
    this.root.updateMatrixWorld(true)
    this.bones.forEach((b, i) => {
      const e = b.matrixWorld.elements, k = i * 16, [p, q, r] = this.rest[i]
      to.set(e, k)
      to[k + 12] += -x - e[0] * p - e[4] * q - e[8] * r; to[k + 13] += -y - e[1] * p - e[5] * q - e[9] * r; to[k + 14] += -z - e[2] * p - e[6] * q - e[10] * r
    })
  }
  // An arm that gets its wrist to a place, given as seen from the chest. out: where
  // the elbow goes.
  reach(i, to, out) {
    const s = i ? 1 : -1, [up, low] = this.arms[i], { arm: a0, elbow: e0, wrist: w0 } = this.joint
    const u0 = A.set(s * (e0[0] - a0[0]), e0[1] - a0[1], e0[2] - a0[2]), l1 = u0.length(), v0 = B.set(s * (w0[0] - e0[0]), w0[1] - e0[1], w0[2] - e0[2]), l2 = v0.length()
    const dir = C.copy(to).sub(up.position), far = Math.min(dir.length(), (l1 + l2) * .995), along = (far * far + l1 * l1 - l2 * l2) / (2 * far)
    dir.normalize()
    const side = D.copy(out).addScaledVector(dir, -out.dot(dir)).normalize(), elbow = E.copy(dir).multiplyScalar(along).addScaledVector(side, Math.sqrt(Math.max(0, l1 * l1 - along * along))), hand = dir.multiplyScalar(far).sub(elbow)
    const n = side.negate()
    basis(m0, u0, FRONT); basis(m1, elbow, n)
    up.quaternion.setFromRotationMatrix(m1.multiply(m0.transpose()))
    n.copy(elbow).negate()
    basis(m0, v0, FRONT); basis(m1, hand, n)
    low.quaternion.setFromRotationMatrix(m1.multiply(m0.transpose())).premultiply(q0.copy(up.quaternion).invert())
  }
}
const FRONT = new Vector3(0, 0, -1), p = v(), q = v(), r = v()
const basis = (m, along, front) => { p.copy(along).normalize(); q.copy(front).addScaledVector(p, -front.dot(p)).normalize(); r.crossVectors(p, q); return m.makeBasis(p, q, r) }
