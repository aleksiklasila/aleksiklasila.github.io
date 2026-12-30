// Soldiers and guns, put together from simple solids.
import { BufferGeometry, BufferAttribute, Group, Mesh, Vector3 } from './lib/three.js'
import { ink } from './mesh.js'

// Collects solids into one geometry with a color on each corner.
export class Clay {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = [] }
  add(pos, nor, idx, color, m) {
    const at = this.p.length / 3, c = typeof color === 'string' ? ink(color) : color
    for (let k = 0; k < pos.length; k += 3) { const [x, y, z] = m(pos[k], pos[k + 1], pos[k + 2], true), [a, b, d] = m(nor[k], nor[k + 1], nor[k + 2], false); this.p.push(x, y, z); const l = Math.hypot(a, b, d) || 1; this.n.push(a / l, b / l, d / l); this.c.push(...c) }
    for (const v of idx) this.i.push(at + v)
    return this
  }
  // A box with cut edges, turned by rx, ry, rz around its middle.
  box(x, y, z, w, h, d, color, { rx = 0, ry = 0, rz = 0, cut = .12, top = 1 } = {}) {
    const p = [], n = [], idx = [], e = Math.min(w, h, d) * cut, W = w / 2, H = h / 2, D = d / 2
    const quad = (a, b, c, q, m) => { const at = p.length / 3; for (const v of [a, b, c, q]) { p.push(v[0] * (v[1] > 0 ? top : 1), v[1], v[2]); n.push(...m) } idx.push(at, at + 1, at + 2, at, at + 2, at + 3) }
    const face = (ax, s) => { // the six flat sides
      const u = (ax + 1) % 3, v = (ax + 2) % 3, S = [W, H, D], mk = (a, b) => { const o = []; o[ax] = s * S[ax]; o[u] = a * (S[u] - e); o[v] = b * (S[v] - e); return o }, m = [0, 0, 0]; m[ax] = s
      s > 0 ? quad(mk(-1, -1), mk(1, -1), mk(1, 1), mk(-1, 1), m) : quad(mk(-1, 1), mk(1, 1), mk(1, -1), mk(-1, -1), m)
    }
    for (let a = 0; a < 3; a++) { face(a, 1); face(a, -1) }
    for (let ax = 0; ax < 3; ax++) { // the twelve cut edges
      const u = (ax + 1) % 3, v = (ax + 2) % 3, S = [W, H, D]
      for (const s of [-1, 1]) for (const t of [-1, 1]) {
        const mk = (k, onU) => { const o = []; o[ax] = k * (S[ax] - e); o[u] = s * (S[u] - (onU ? 0 : e)); o[v] = t * (S[v] - (onU ? e : 0)); return o }, m = [0, 0, 0]; m[u] = s; m[v] = t
        s * t > 0 ? quad(mk(-1, true), mk(1, true), mk(1, false), mk(-1, false), m) : quad(mk(-1, false), mk(1, false), mk(1, true), mk(-1, true), m)
      }
    }
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) { // and the eight corners
      const at = p.length / 3, k = b > 0 ? top : 1
      p.push(a * W * k, b * (H - e), c * (D - e), a * (W - e) * k, b * H, c * (D - e), a * (W - e) * k, b * (H - e), c * D)
      for (let i = 0; i < 3; i++) n.push(a, b, c)
      idx.push(at, at + 1, at + 2)
    }
    // Edges may face the wrong way around, so make sure.
    fix(p, n, idx)
    return this.add(p, n, idx, color, spin(x, y, z, rx, ry, rz))
  }
  // What one looks through: open in the middle.
  ring(y, z, deep, r, color) {
    for (const s of [-1, 1]) this.box(s * r, y, z, .007, r * 2, deep, color)
    return this.box(0, y - r, z, r * 2, .008, deep, color).box(0, y + r, z, r * 2, .007, deep, color)
  }
  // Round, along z.
  rod(x, y, z, r, len, color, { r2 = r, sides = 10, rx = 0, ry = 0, rz = 0 } = {}) {
    const p = [], n = [], idx = [], L = len / 2
    for (const [zz, rr] of [[-L, r2], [L, r]]) for (let i = 0; i <= sides; i++) { const a = i / sides * 6.28319; p.push(Math.cos(a) * rr, Math.sin(a) * rr, zz); n.push(Math.cos(a), Math.sin(a), (r - r2) / len * -1) }
    for (let i = 0; i < sides; i++) idx.push(i, i + 1, i + sides + 2, i, i + sides + 2, i + sides + 1)
    for (const [zz, rr, s] of [[-L, r2, -1], [L, r, 1]]) { const m = p.length / 3; p.push(0, 0, zz); n.push(0, 0, s); for (let i = 0; i <= sides; i++) { const a = i / sides * 6.28319; p.push(Math.cos(a) * rr, Math.sin(a) * rr, zz); n.push(0, 0, s); if (i) idx.push(m, m + i, m + i + 1) } }
    fix(p, n, idx)
    return this.add(p, n, idx, color, spin(x, y, z, rx, ry, rz))
  }
  // From one point to another, with round ends: arms and legs.
  limb(a, b, r, r2, color, sides = 8) {
    const p = [], n = [], idx = [], d = b.map((v, i) => v - a[i]), len = Math.hypot(...d), u = d.map(v => v / len)
    const h = Math.abs(u[1]) > .9 ? [1, 0, 0] : [0, 1, 0], s = nor([u[1] * h[2] - u[2] * h[1], u[2] * h[0] - u[0] * h[2], u[0] * h[1] - u[1] * h[0]]), t = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]]
    const rings = [[-r * .95, .3 * r, -.9], [-r * .6, r * .8, -.5], [0, r, 0], [len, r2, 0], [len + r2 * .6, r2 * .8, .5], [len + r2 * .95, r2 * .3, .9]]
    for (const [k, rr, lean] of rings) for (let i = 0; i <= sides; i++) { const q = i / sides * 6.28319, c = Math.cos(q), e = Math.sin(q); for (let j = 0; j < 3; j++) p.push(a[j] + u[j] * k + (s[j] * c + t[j] * e) * rr); for (let j = 0; j < 3; j++) n.push(s[j] * c + t[j] * e + u[j] * lean) }
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < sides; i++) { const k = j * (sides + 1) + i; idx.push(k, k + 1, k + sides + 2, k, k + sides + 2, k + sides + 1) }
    fix(p, n, idx)
    return this.add(p, n, idx, color, (x, y, z) => [x, y, z])
  }
  // Something between a ball and a box.
  lump(x, y, z, w, h, d, color, { soft = .55, rx = 0, ry = 0, rz = 0, from = 0 } = {}) {
    const p = [], n = [], idx = [], A = 14, B = 9, f = (v, e) => Math.sign(v) * Math.abs(v) ** e
    for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) {
      const v = (from + (1 - from) * j / B - .5) * Math.PI, u = i / A * Math.PI * 2, cv = Math.cos(v), sv = Math.sin(v), cu = Math.cos(u), su = Math.sin(u)
      p.push(f(cv, soft) * f(cu, soft) * w / 2, f(sv, soft) * h / 2, f(cv, soft) * f(su, soft) * d / 2)
      n.push(f(cv, 2 - soft) * f(cu, 2 - soft) / w, f(sv, 2 - soft) / h, f(cv, 2 - soft) * f(su, 2 - soft) / d)
    }
    for (let k = 0; k < n.length; k += 3) { const l = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1; n[k] /= l; n[k + 1] /= l; n[k + 2] /= l }
    for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const k = j * (A + 1) + i; idx.push(k, k + 1, k + A + 2, k, k + A + 2, k + A + 1) }
    fix(p, n, idx)
    return this.add(p, n, idx, color, spin(x, y, z, rx, ry, rz))
  }
  done() {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.c), 3))
    g.setIndex(this.i)
    return g
  }
}
const nor = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }
function spin(x, y, z, rx, ry, rz) {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz)
  return (a, b, c, move) => {
    let t = a * cz - b * sz; b = a * sz + b * cz; a = t
    t = b * cx - c * sx; c = b * sx + c * cx; b = t
    t = a * cy + c * sy; c = -a * sy + c * cy; a = t
    return move ? [a + x, b + y, c + z] : [a, b, c]
  }
}
// Turns every triangle to the side that its corners face.
function fix(p, n, idx) {
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
    const d = (uy * vz - uz * vy) * (n[a] + n[b] + n[c]) + (uz * vx - ux * vz) * (n[a + 1] + n[b + 1] + n[c + 1]) + (ux * vy - uy * vx) * (n[a + 2] + n[b + 2] + n[c + 2])
    if (d < 0) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t }
  }
}

const BLACK = '#24282b', IRON = '#3a4045', LIGHT = '#6d757b', WOOD = '#7a4e2c', TAN = '#9b8867', OLIVE = '#59633f', BRASS = '#c9973e'

// The muzzle points to -z, the hand that shoots is at 0, 0, 0. sight: how high
// the line of sight is, eye: how far behind the hand the eye is then.
const GUNS = {
  mako(g, m) {
    g.box(0, .035, -.1, .055, .085, .34, BLACK).box(0, .03, -.36, .056, .066, .24, TAN).rod(0, .036, -.58, .013, .24, IRON).rod(0, .036, -.7, .02, .07, BLACK)
    g.box(0, -.065, .015, .04, .12, .055, BLACK, { rx: -.28 }).box(0, .02, .17, .04, .05, .2, IRON).box(0, -.005, .28, .045, .125, .06, TAN)
    g.box(0, .088, -.12, .028, .018, .3, IRON).ring(.124, -.1, .05, .023, BLACK).box(.031, .045, -.1, .004, .03, .08, LIGHT)
    m.box(0, -.085, -.13, .034, .17, .062, IRON, { rx: .16 })
    return { muzzle: [0, .036, -.76], sight: .124, eye: .3, left: [0, -.005, -.36], hole: [0, .124, -.1] }
  },
  ridge(g, m) {
    g.box(0, .035, -.1, .056, .08, .34, BLACK).box(0, .022, -.35, .058, .056, .2, WOOD).box(0, .062, -.35, .05, .03, .2, WOOD).rod(0, .05, -.6, .015, .32, IRON).rod(0, .08, -.52, .011, .16, IRON).rod(0, .05, -.77, .021, .06, BLACK)
    g.box(0, .11, -.73, .008, .06, .012, BLACK).box(0, .09, -.2, .03, .03, .04, BLACK).box(0, -.065, .015, .04, .125, .05, WOOD, { rx: -.25 }).box(0, .0, .2, .042, .085, .26, WOOD, { rx: .1 }).box(0, -.012, .33, .045, .12, .02, BLACK)
    m.box(0, -.075, -.145, .034, .13, .07, IRON, { rx: .22 }).box(0, -.16, -.185, .033, .08, .066, IRON, { rx: .5 })
    return { muzzle: [0, .05, -.8], sight: .137, eye: .34, left: [0, -.02, -.36] }
  },
  wasp(g, m) {
    g.box(0, .035, -.1, .058, .09, .3, BLACK).rod(0, .04, -.32, .024, .16, IRON).rod(0, .04, -.42, .014, .06, IRON).box(0, -.065, .01, .038, .11, .05, BLACK, { rx: -.2 })
    g.box(0, .02, .14, .014, .02, .18, LIGHT).box(0, -.02, .23, .03, .12, .02, IRON).box(0, -.045, -.27, .03, .09, .035, BLACK).box(0, .092, -.1, .03, .02, .22, IRON).box(0, .11, -.2, .008, .024, .01, LIGHT)
    m.box(0, -.09, -.13, .028, .19, .045, IRON, { rx: .06 })
    return { muzzle: [0, .04, -.46], sight: .125, eye: .3, left: [0, -.06, -.27] }
  },
  breaker(g, m) {
    g.box(0, .035, -.06, .052, .085, .24, BLACK).rod(0, .055, -.46, .017, .58, IRON).rod(0, .02, -.42, .015, .48, IRON).box(0, -.06, .03, .038, .11, .05, WOOD, { rx: -.35 }).box(0, -.012, .2, .044, .1, .26, WOOD, { rx: .14 }).box(0, .078, -.74, .008, .012, .01, BRASS).box(0, .086, -.1, .02, .012, .16, IRON)
    m.box(0, .018, -.38, .056, .054, .17, WOOD)
    return { muzzle: [0, .055, -.77], sight: .096, eye: .34, left: [0, .0, -.38], pump: true }
  },
  longline(g, m) {
    g.box(0, .03, -.1, .052, .075, .42, OLIVE).box(0, .01, -.36, .05, .05, .16, OLIVE).rod(0, .045, -.72, .016, .62, IRON, { r2: .013 }).rod(0, .045, -1.05, .024, .09, BLACK).box(0, -.065, .035, .04, .12, .055, OLIVE, { rx: -.3 }).box(0, -.005, .24, .046, .11, .24, OLIVE).box(0, .06, .22, .04, .03, .14, BLACK)
    g.rod(0, .118, -.09, .021, .26, BLACK).rod(0, .118, -.25, .031, .09, BLACK, { r2: .034 }).rod(0, .118, .06, .028, .07, BLACK).box(0, .085, -.15, .02, .03, .03, IRON).box(0, .085, -.01, .02, .03, .03, IRON).rod(.045, .045, .02, .007, .05, LIGHT, { ry: 1.57 }).lump(.075, .04, .02, .022, .022, .022, BLACK)
    g.rod(-.03, -.03, -.46, .006, .17, IRON, { rx: 1.35 }).rod(.03, -.03, -.46, .006, .17, IRON, { rx: 1.35 })
    m.box(0, -.04, -.12, .036, .07, .09, IRON)
    return { muzzle: [0, .045, -1.1], sight: .118, eye: .24, left: [0, -.015, -.34] }
  },
  marlin(g, m) {
    g.box(0, .035, -.1, .055, .085, .36, TAN).box(0, .03, -.38, .054, .064, .26, BLACK).rod(0, .038, -.66, .014, .34, IRON).rod(0, .038, -.85, .02, .08, BLACK).box(0, -.065, .015, .04, .12, .055, BLACK, { rx: -.28 }).box(0, .012, .21, .042, .085, .24, TAN).box(0, .062, .2, .034, .025, .12, BLACK)
    g.ring(.128, -.1, .12, .025, BLACK).box(0, .09, -.12, .024, .024, .08, IRON)
    m.box(0, -.06, -.13, .036, .11, .075, IRON, { rx: .1 })
    return { muzzle: [0, .038, -.9], sight: .128, eye: .27, left: [0, -.005, -.4], hole: [0, .128, -.12] }
  },
  drum(g, m) {
    g.box(0, .035, -.12, .066, .1, .4, OLIVE).box(0, .04, -.4, .056, .06, .18, BLACK).rod(0, .045, -.68, .02, .42, IRON).rod(0, .045, -.9, .027, .08, BLACK).box(0, -.068, .02, .042, .12, .055, BLACK, { rx: -.25 }).box(0, .0, .22, .05, .12, .24, OLIVE).box(0, .11, -.18, .02, .05, .16, IRON).box(0, .13, -.18, .03, .014, .2, BLACK).box(0, .1, -.84, .01, .07, .012, BLACK)
    g.rod(-.05, -.06, -.62, .008, .24, IRON, { rx: 1.2, ry: .2 }).rod(.05, -.06, -.62, .008, .24, IRON, { rx: 1.2, ry: -.2 })
    m.rod(0, -.075, -.14, .085, .09, IRON, { ry: 1.57, sides: 16 }).box(0, -.01, -.14, .04, .05, .08, BLACK)
    return { muzzle: [0, .045, -.95], sight: .145, eye: .36, left: [0, .0, -.4] }
  },
  stub(g, m) {
    g.box(0, .045, -.075, .034, .04, .2, IRON).box(0, .018, -.07, .032, .024, .17, BLACK).box(0, -.045, .012, .034, .11, .052, BLACK, { rx: -.2 }).box(0, .07, -.165, .006, .012, .01, LIGHT).box(0, .07, .015, .02, .012, .01, BLACK)
    m.box(0, -.1, .024, .03, .02, .05, LIGHT, { rx: -.2 })
    return { muzzle: [0, .045, -.19], sight: .078, eye: .42, left: [-.012, -.05, .0], small: true }
  },
  anvil(g, m) {
    g.rod(0, .05, -.16, .014, .2, LIGHT).box(0, .034, -.15, .018, .02, .18, LIGHT).box(0, .04, -.02, .03, .05, .1, LIGHT).box(0, -.045, .03, .032, .11, .048, WOOD, { rx: -.35 }).box(0, .077, -.245, .006, .02, .016, BLACK).box(0, .07, .02, .014, .014, .02, LIGHT)
    m.rod(0, .036, -.035, .026, .056, IRON, { sides: 6 })
    return { muzzle: [0, .05, -.27], sight: .088, eye: .42, left: [-.012, -.05, .02], small: true }
  },
  knife(g) {
    g.box(0, .0, .01, .026, .034, .12, BLACK).box(0, .002, -.055, .03, .06, .012, IRON).box(0, .006, -.15, .006, .036, .18, '#c4ccd1', { cut: .3 }).box(0, .002, -.255, .005, .02, .05, '#c4ccd1', { rx: -.3 })
    return { muzzle: [0, 0, -.28], sight: 0, eye: .4, left: null, small: true }
  }
}

const kept = {}
// { body, mag } geometries, and where things are on it.
export function gunShape(key) {
  if (kept[key]) return kept[key]
  const body = new Clay(), mag = new Clay(), at = GUNS[key](body, mag)
  return kept[key] = { body: body.done(), mag: mag.p.length ? mag.done() : null, ...at }
}
export function gunMesh(key, material) {
  const s = gunShape(key), g = new Group()
  g.add(new Mesh(s.body, material))
  if (s.mag) g.add(g.mag = new Mesh(s.mag, material))
  g.at = s
  return g
}

// What a soldier wears: cloth, vest, helmet, trousers.
const LOOKS = [['#7b7358', '#4a4a3c', '#55543f', '#5f5a46'], ['#566268', '#33393c', '#3f474a', '#454e52'], ['#8a6a4e', '#54402f', '#5e4a38', '#4f463c'], ['#6b5a72', '#3e3444', '#4a3f50', '#453d4b'], ['#4e6b5a', '#2f4037', '#3a4c42', '#3d4a42'], ['#8d8453', '#565032', '#635c3b', '#56523f'], ['#7a5353', '#472f2f', '#543a3a', '#4b3c3c'], ['#5f6f86', '#374252', '#414d5e', '#3f4857']]
const BLUE = ['#56718c', '#2f5f94', '#3a72ad', '#4a5866'], RED = ['#8f5f57', '#a03a2c', '#b8463a', '#66534f'], SKIN = ['#c99a77', '#8f6246', '#e0b796', '#6f4a34']

const shapes = {}
function soldierShape(team, look) {
  const key = team + '/' + look
  if (shapes[key]) return shapes[key]
  const [cloth, vest, helmet, legs] = team === 1 ? BLUE : team === 2 ? RED : LOOKS[look % LOOKS.length], skin = SKIN[look % SKIN.length], band = team ? null : '#e8b04a'
  const hips = new Clay().lump(0, .02, 0, .34, .24, .23, legs).box(0, .1, 0, .35, .05, .24, BLACK).box(.17, .02, .02, .05, .13, .1, BLACK).box(-.17, .03, .02, .05, .1, .09, vest)
  // The upper body, its origin where it bends. The arms hold something ahead.
  const chest = new Clay().lump(0, .24, 0, .4, .5, .25, cloth).box(0, .25, -.02, .37, .34, .27, vest, { cut: .25, top: .92 }).box(0, .27, .16, .27, .32, .1, vest, { cut: .25 })
  for (const x of [-.11, 0, .11]) chest.box(x, .15, -.165, .085, .12, .05, BLACK, { cut: .2 })
  chest.lump(0, .48, 0, .2, .12, .17, vest)
  if (band) chest.box(-.235, .33, -.02, .13, .05, .13, band, { rz: .3 })
  const R = [.2, .42, 0], L = [-.2, .42, 0]
  const arm = (a, e, h, side) => { chest.limb(a, e, .068, .054, cloth); chest.limb(e, h, .052, .04, cloth); chest.lump(...h, .085, .085, .1, BLACK); chest.box(e[0], e[1], e[2], .11, .1, .11, vest, { cut: .3 }) }
  arm(R, [.3, .2, -.05], [.14, .24, -.26]); arm(L, [-.25, .19, -.22], [.04, .24, -.52])
  const head = new Clay().lump(0, .1, -.005, .17, .23, .2, skin, { soft: .8 }).lump(0, .135, .01, .25, .22, .28, helmet, { soft: .75, from: .42 }).box(0, .14, -.12, .2, .03, .06, helmet, { rx: .2 }).box(0, .1, -.1, .16, .055, .04, '#161a1d', { cut: .3 }).box(0, .1, 0, .235, .02, .2, BLACK).lump(0, .02, .01, .13, .12, .13, cloth)
  const thigh = new Clay().limb([0, 0, 0], [0, -.4, 0], .088, .066, legs).box(.06, -.16, 0, .05, .14, .12, vest)
  const shin = new Clay().limb([0, 0, 0], [0, -.36, 0], .064, .05, legs).box(0, .0, -.055, .11, .13, .05, BLACK, { cut: .3 }).box(0, -.4, -.04, .11, .1, .27, BLACK, { cut: .3 }).box(0, -.3, 0, .115, .14, .12, BLACK, { cut: .3 })
  return shapes[key] = { hips: hips.done(), chest: chest.done(), head: head.done(), thigh: thigh.done(), shin: shin.done() }
}

// A soldier with a gun as one shape, as every single mesh is a command of its own
// for the graphics chip. Each corner knows the bone that moves it.
export const BONES = 9
const whole = {}
function wholeShape(team, look, key) {
  const id = `${team}/${look}/${key}`
  if (whole[id]) return whole[id]
  const s = soldierShape(team, look), gun = gunShape(key), parts = [s.hips, s.chest, s.head, s.thigh, s.shin, s.thigh, s.shin, gun.body, gun.mag]
  const n = parts.reduce((k, g) => k + (g ? g.attributes.position.count : 0), 0), g = new BufferGeometry(), bone = new Float32Array(n), idx = []
  for (const [k, size] of [['position', 3], ['normal', 3], ['color', 3]]) {
    const a = new Float32Array(n * size)
    let at = 0
    for (const p of parts) if (p) { a.set(p.attributes[k].array, at); at += p.attributes[k].array.length }
    g.setAttribute(k, new BufferAttribute(a, size))
  }
  let at = 0
  parts.forEach((p, b) => { if (!p) return; const c = p.attributes.position.count; bone.fill(b, at, at + c); for (const i of p.index.array) idx.push(at + i); at += c })
  g.setAttribute('bone', new BufferAttribute(bone, 1))
  g.setIndex(idx)
  // For leaving out who is not in view, in any pose.
  g.computeBoundingSphere()
  g.boundingSphere.center.set(0, .8, 0); g.boundingSphere.radius = 1.7
  return whole[id] = g
}

export class Soldier {
  // shape: another body than that of a soldier with a gun, see undead.js.
  constructor(p, material, shape) {
    this.skin = this.material = material
    this.p = p
    const m = () => new Group()
    // Only bones: what is to be seen is one mesh, body.
    this.root = m()
    this.lean = m()
    this.root.add(this.lean)
    this.hips = m(); this.chest = m(); this.head = m()
    this.lean.add(this.hips)
    this.hips.add(this.chest)
    this.chest.position.y = .1
    this.chest.add(this.head)
    this.head.position.set(0, .54, 0)
    this.legs = [-1, 1].map(x => { const a = m(), b = m(); a.add(b); b.position.y = -.4; a.position.set(x * .095, -.03, 0); this.hips.add(a); return [a, b] })
    this.hand = m()
    this.hand.position.set(.13, .27, -.3)
    this.chest.add(this.hand)
    this.gun = m()
    this.hand.add(this.gun)
    this.bones = [this.hips, this.chest, this.head, ...this.legs.flat(), this.gun, this.gun]
    this.root.rotation.order = 'YXZ'
    this.phase = 0
    this.down = 0
    this.low = 0
    this.yaw = 0
    if (shape) this.shape = shape(); else this.hold('mako')
    this.body = new Mesh(this.shape, material)
    this.body.receiveShadow = true
  }

  hold(key) {
    if (this.key === key) return
    this.key = key
    this.shape = wholeShape(this.p.team, this.p.look, key)
    if (this.body) this.body.geometry = this.shape
    this.gun.at = gunShape(key)
    this.gun.position.set(0, this.gun.at.small ? .03 : 0, this.gun.at.small ? -.08 : 0)
  }

  // Hands the bones over, measured from where the soldier stands.
  pose() {
    const { x, y, z } = this.root.position, to = this.skin.userData.bones.value
    this.root.updateMatrixWorld(true)
    this.bones.forEach((b, i) => { const k = i * 16; to.set(b.matrixWorld.elements, k); to[k + 12] -= x; to[k + 13] -= y; to[k + 14] -= z })
    this.body.position.set(x, y, z)
  }

  // Where the flash of its gun is, in the world.
  muzzle(v) { return this.gun.localToWorld(v.set(...this.gun.at.muzzle)) }

  show(p, dt) {
    const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw), ahead = -(p.vx * sin + p.vz * cos), aside = p.vx * cos - p.vz * sin, speed = Math.hypot(ahead, aside)
    this.root.position.set(p.x, p.y, p.z)
    if (p.alive) this.down = 0; else this.down = Math.min(1, this.down + dt * 2.6)
    const f = this.down * this.down * (3 - 2 * this.down)
    this.low += ((p.low || 0) - this.low) * Math.min(1, dt * 14)
    this.root.rotation.y = p.yaw
    this.lean.rotation.x = f * 1.5
    this.lean.rotation.z = f * .2
    this.lean.position.y = f * .14
    const crouch = this.low * (1 - f), walk = Math.min(1, speed / 4.5) * (p.ground ? 1 : .25) * (1 - f)
    this.phase += dt * (3 + speed * 1.55) * (ahead < -.3 ? -1 : 1)
    this.hips.position.y = .87 - .36 * crouch + Math.abs(Math.sin(this.phase)) * .035 * walk
    // The legs go where the feet go, the chest where the eyes look.
    const turn = speed > .5 ? Math.atan2(-aside, Math.abs(ahead)) * (ahead < -.3 ? -1 : 1) * .7 : 0
    this.yaw += (turn - this.yaw) * Math.min(1, dt * 10)
    this.hips.rotation.y = this.yaw
    this.chest.rotation.set(0, -this.yaw, 0)
    const back = p.climbs ? 0 : -Math.min(.2, speed * .022) * Math.sign(ahead || 1)
    this.chest.rotation.x = (p.pitch * .8 + back - crouch * .12) * (1 - f)
    this.head.rotation.x = (p.pitch * .2 - back) * (1 - f)
    this.hand.rotation.x = p.loads ? -.5 : p.runs ? -.55 : 0
    this.hand.rotation.y = p.runs ? .6 : 0
    this.legs.forEach(([a, b], i) => {
      const t = this.phase + i * Math.PI, air = p.ground || f ? 0 : 1
      a.rotation.x = Math.sin(t) * .72 * walk + crouch * 1.25 + air * (i ? .7 : .1) - f * .1 * i
      b.rotation.x = -Math.max(0, Math.cos(t)) * 1.05 * walk - crouch * 1.75 - air * .7 - f * .5 * i
    })
    if (p.sinks) this.root.position.y -= p.sinks
    this.pose()
  }
}

// The arms that one sees of oneself.
export function armShape(team, look, left) {
  const [cloth] = team === 1 ? BLUE : team === 2 ? RED : LOOKS[look % LOOKS.length], g = new Clay()
  const from = left ? [-.12, -.24, .4] : [.13, -.26, .42]
  g.limb([0, -.045, .06], from, .036, .056, cloth, 10).lump(0, -.03, .02, .07, .085, .1, BLACK, { soft: .7 }).box(0, -.05, .075, .078, .05, .05, BLACK, { cut: .3 })
  for (let i = 0; i < 4; i++) g.lump(left ? .03 : -.03, -.012 - i * .022 * (left ? .2 : 1), .0 - (left ? i * .022 - .03 : .012), .04, .024, .028, BLACK, { soft: .8 })
  return g.done()
}

// Many still meshes as one: all of them in the group, where they are now.
export function melt(group, material) {
  group.updateMatrixWorld(true)
  const list = []
  group.traverse(m => { if (m.isMesh) list.push(m) })
  const n = list.reduce((k, m) => k + m.geometry.attributes.position.count, 0), inks = list.some(m => m.geometry.attributes.color), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = inks && new Float32Array(n * 3), idx = [], v = new Vector3()
  let at = 0
  for (const { geometry: g, matrixWorld: w } of list) {
    const p = g.attributes.position, q = g.attributes.normal
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(w).toArray(pos, (at + i) * 3); v.fromBufferAttribute(q, i).transformDirection(w).toArray(nor, (at + i) * 3) }
    if (inks) col.set(g.attributes.color.array, at * 3)
    for (const i of g.index.array) idx.push(at + i)
    at += p.count
    g.dispose()
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3))
  if (inks) g.setAttribute('color', new BufferAttribute(col, 3))
  g.setIndex(idx)
  return new Mesh(g, material)
}
