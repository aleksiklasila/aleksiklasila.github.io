// The own arms, as one sees them: hands that lie around the gun, and what one wears.
import { Form, heap, folds, clip } from './sculpt.js'
import { Clay } from './models.js'
import { wears } from './soldier.js'
import { recipe, get } from './forge.js'

const GLOVE = '#35362f', PAD = '#1f2021', still = () => [0, 0, 0]
// how: 'grip' holds the grip, 'under' holds a gun from below, 'over' lies around the
// other hand.
export const armShape = (team, look, how) => get('arm', [wears(team, look)[0], how], true)
function arm(cloth, how) {
  const out = heap(), h = new Form(.0056, { k: .009, color: GLOVE, gloss: .12, soft: .004 }), more = new Clay(), line = (l, r, r2, o) => { for (let i = 1; i < l.length; i++) { const a = r + (r2 - r) * (i - 1) / (l.length - 1), b = r + (r2 - r) * i / (l.length - 1); h.limb(l[i - 1], l[i], a, b, o) } }
  let wrist, elbow
  if (how === 'grip') {
    wrist = [.034, -.066, .088]; elbow = [.15, -.27, .42]
    h.slab(.02, -.052, .042, .0135, .042, .03, .012, { rx: -.3 }).egg(.006, -.03, .062, .022, .028, .018, { k: .014 }).limb([.022, -.052, .058], wrist, .026, .027, { k: .018 })
    for (let i = 0; i < 3; i++) { const y = -.044 - i * .0215, z = i * .0075; line([[.027, y, .022 + z], [.0225, y + .001, -.018 + z], [-.006, y, -.0285 + z], [-.0245, y - .002, -.012 + z], [-.0225, y - .002, .01 + z]], .0112, .0088) }
    line([[.027, -.02, .02], [.0245, -.015, -.02], [.012, -.018, -.046], [-.003, -.02, -.053]], .011, .0082)
    line([[.012, -.016, .058], [-.016, -.012, .046], [-.0265, -.014, .02], [-.026, -.017, -.002]], .0135, .0092)
    for (let i = 0; i < 4; i++) more.lump(.037, -.024 - i * .021, .008 + i * .007, .012, .018, .022, PAD, { soft: .7 })
    more.lump(.0365, -.056, .05, .008, .04, .034, PAD, { soft: .6, rx: -.3 })
  } else if (how === 'under') {
    wrist = [-.026, -.075, .086]; elbow = [-.15, -.26, .42]
    h.slab(-.002, -.046, .004, .03, .0125, .04, .012, { rz: -.12 }).egg(-.022, -.04, .034, .018, .02, .026, { k: .014 }).limb([-.008, -.052, .034], wrist, .026, .027, { k: .018 })
    for (let i = 0; i < 4; i++) { const z = -.034 + i * .0215, q = i === 0 || i === 3 ? .004 : 0; line([[.016, -.048, z], [.036, -.034, z - .002], [.0375, -.008, z - .003], [.03, .0125 - q, z - .002]], .0112, .0086) }
    line([[-.026, -.04, .026], [-.0405, -.02, .004], [-.0385, .003, -.016], [-.032, .017, -.024]], .0135, .009)
    for (let i = 0; i < 4; i++) more.lump(.03, -.046, -.034 + i * .0215, .022, .012, .018, PAD, { soft: .7, rz: .7 })
  } else {
    wrist = [-.066, -.07, .076]; elbow = [-.17, -.26, .4]
    h.slab(-.036, -.03, .032, .0125, .036, .03, .012, { rx: -.3, ry: -.1 }).egg(-.024, -.02, .055, .018, .024, .016, { k: .014 }).limb([-.04, -.036, .048], wrist, .025, .026, { k: .018 })
    for (let i = 0; i < 4; i++) { const y = -.004 - i * .021, z = i * .0075; line([[-.04, y, .014 + z], [-.032, y, -.022 + z], [.002, y, -.043 + z], [.034, y + .002, -.03 + z]], .0112, .0088) }
    line([[-.03, .012, .046], [-.034, .026, .018], [-.028, .028, -.012]], .013, .0092)
  }
  h.skin(out, still)
  clip(out, more, 0)
  const d = elbow.map((v, i) => v - wrist[i]), at = t => wrist.map((v, i) => v + d[i] * t), s = new Form(.0125, { color: cloth, k: .02, stain: -.42, gloss: .05 })
  s.limb(at(.13), at(.55), .036, .05).limb(at(.55), at(1.1), .05, .06)
  s.bump = (x, y, z) => folds(x * 1.3, y * 1.3, z * 1.3, 2) * .013
  s.skin(out, still)
  const cuff = new Form(.0075, { color: cloth, k: .006, stain: -.42, gloss: .05 })
  cuff.limb(at(.1), at(.15), .0385, .0385).limb(at(.02), at(.09), .031, .033, { color: PAD, stain: 0 })
  cuff.skin(out, still)
  if (how !== 'grip') { const w = new Clay(), p = at(.065); w.lump(p[0] - .008, p[1] + .034, p[2] + .012, .036, .014, .036, '#4a4f52', { soft: .5, rx: .5, rz: .3 }).lump(p[0] - .009, p[1] + .039, p[2] + .013, .026, .01, .026, '#7fb08a', { soft: .6, rx: .5, rz: .3 }); clip(out, w, 0) }
  out.b = []
  // Threads run along the arm.
  const l = Math.hypot(...d), [ax, ay, az] = d.map(v => v / l)
  for (let i = 0; i < out.p.length / 3; i++) { const [x, y, z] = out.p.slice(i * 3, i * 3 + 3); out.m[i * 4] = (x - ax * az * z) * 2.6 + .3; out.m[i * 4 + 1] = (x * ax + y * ay + z * az) * 1.9 + (y - z * .4) * .7 }
  return out
}
recipe('arm', arm)
