// What makes a place look like itself, and does nothing else: what grows or stands on
// the walls, what holds a deck up, cannons and gates, and large things further away.
import { BoxGeometry, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, SphereGeometry, TorusGeometry, Vector3 } from './lib/three.js'
import { TAU, dice } from './shared.js'
import { Heap, solid, col, lay, THICK, UP } from './mesh.js'

const cone = (r, h, n = 8) => new CylinderGeometry(0, r, h, n), cyl = (a, b, h, n = 10) => new CylinderGeometry(a, b, h, n)
const M = new Matrix4(), Q = new Quaternion(), V = new Vector3(), S = new Vector3(), C = new Color()
// Many of the same: l has [x, y, z, turn, sx, sy, sz, colour].
function many(g, m, l, shadow = true) {
  const o = new InstancedMesh(g, m, l.length)
  l.forEach(([x, y, z, a = 0, sx = 1, sy = sx, sz = sx, c], i) => { o.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromAxisAngle(UP, -a), S.set(sx, sy, sz))); if (c) o.setColorAt(i, C.set(c)) })
  o.castShadow = shadow; o.receiveShadow = true; o.frustumCulled = false
  return o
}

// ---- on the walls
const GAP = { hedge: .15, stones: .21, snow: .16, spikes: .19, rope: .52, crenel: .19, lamps: .6 }
function trims(hole, look, mat, group, rnd) {
  const gap = GAP[look.trim], spots = [], ropes = []
  if (!gap) return
  for (const p of hole.patches) {
    if (p.under || p.timed || p.move) continue
    for (const w of p.walls) {
      if (w.up < .1 || w.cs && w.k === 'round' || w.k === 'side' && Math.abs(Math.abs(w.at) - p.w / 2) > 1e-6 || w.k === 'end' && w.at && Math.abs(w.at - p.L) > 1e-6 || w.k === 'round' && w.at < p.R - .01) continue
      const long = (w.b - w.a) * (w.k === 'round' ? w.at : 1), n = Math.floor(long / gap + .4), off = THICK / 2
      if (!n) continue
      let was = null
      for (let i = 0; i <= n; i++) {
        if (look.trim !== 'rope' && i === n) break
        const v = w.a + (w.b - w.a) * (look.trim === 'rope' ? i / n : (i + .5) / n)
        const [s, t, a] = w.k === 'cut' ? [w.cs + w.ds * v + w.dt * off, w.ct + w.dt * v - w.ds * off, Math.atan2(w.dt, w.ds)] : w.k === 'round' ? [Math.cos(v) * (w.at + off), Math.sin(v) * (w.at + off), v + Math.PI / 2] : w.k === 'side' ? [v, w.at + Math.sign(w.at) * off, 0] : [w.at + (w.at ? off : -off), v, Math.PI / 2]
        const [x, z] = p.world(s, t), y = p.h(w.k === 'side' ? s : Math.min(Math.max(s, 0), p.kind === 'disc' ? s : p.L), t) + w.up, o = [x, y, z, (p.kind === 'arc' ? p.way(s) : p.a) + a]
        spots.push(o); if (was && look.trim === 'rope') ropes.push([was, o]); was = o
      }
    }
  }
  if (!spots.length) return
  const r = (a, b) => a + rnd() * (b - a), shade = (c, k) => '#' + C.set(c).multiplyScalar(k).getHexString(), white = () => mat({ color: '#fff' })
  if (look.trim === 'hedge') { group.add(many(new SphereGeometry(.085, 7, 5), white(), spots.map(([x, y, z, a]) => [x, y - .015, z, a + rnd(), r(1, 1.25), r(.7, 1.05), r(.72, .85), shade('#3f8a35', r(.8, 1.2))]))); const f = spots.filter(() => rnd() < .16); if (f.length) group.add(many(new SphereGeometry(.024, 6, 4), white(), f.map(([x, y, z]) => [x, y + .06, z, 0, 1, 1, 1, ['#ff8fb0', '#fff', '#ffd84d'][rnd() * 3 | 0]]), false)) }
  else if (look.trim === 'stones') group.add(many(new SphereGeometry(.08, 5, 4), mat({ color: '#fff', flat: true }), spots.map(([x, y, z, a]) => [x, y, z, a + rnd() * 3, r(.8, 1.3), r(.5, .95), r(.6, .8), shade(look.edge, r(.85, 1.35))])))
  else if (look.trim === 'snow') group.add(many(new SphereGeometry(.09, 8, 5), white(), spots.map(([x, y, z, a]) => [x, y - .005, z, a, r(1.05, 1.35), r(.45, .75), .72, '#fbfdff'])))
  else if (look.trim === 'spikes') group.add(many(cone(.048, .16, 5), mat({ color: '#fff', flat: true }), spots.map(([x, y, z, a]) => { const h = r(.35, 1.15); return [x, y + .08 * h, z, a + rnd(), r(.8, 1.2), h, r(.8, 1.2), shade(look.side, r(1, 1.7))] })))
  else if (look.trim === 'crenel') group.add(many(new BoxGeometry(.1, .075, THICK), white(), spots.map(([x, y, z, a]) => [x, y + .036, z, a, 1, 1, 1, shade(look.edge, r(.88, 1.02))])))
  else if (look.trim === 'lamps') group.add(many(new SphereGeometry(.03, 8, 6), new MeshBasicMaterial({ color: look.edge }), spots.map(([x, y, z]) => [x, y + .015, z]), false))
  else {
    group.add(many(cyl(.02, .026, .2, 7), white(), spots.map(([x, y, z]) => [x, y + .06, z, 0, 1, 1, 1, look.block])))
    const o = new InstancedMesh(cyl(.009, .009, 1, 5), mat({ color: '#e8d9b0' }), ropes.length)
    ropes.forEach(([a, b], i) => { const d = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(); o.setMatrixAt(i, M.compose(V.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + .125, (a[2] + b[2]) / 2), Q.setFromUnitVectors(UP, d.multiplyScalar(1 / (l || 1))), S.set(1, l, 1))) })
    o.frustumCulled = false; if (ropes.length) group.add(o)
  }
}
// What a deck stands on.
function stilts(hole, look, mat, group) {
  const l = [], f = {}, low = hole.low - .3
  const put = (p, s, t) => { const [x, z] = p.world(s, t), y = p.h(s, t); if (!hole.floor(x, z, y - .15, f)) l.push([x, (y - .08 + low) / 2, z, 0, 1, y - .08 - low, 1]) }
  for (const p of hole.patches) {
    if (p.move || p.timed || p.under) continue
    if (p.kind === 'disc') for (let i = 0; i < 8; i++) put(p, Math.cos(i / 8 * TAU) * p.R * .93, Math.sin(i / 8 * TAU) * p.R * .93)
    else if (p.kind === 'poly') p.pts.forEach(([s, t], i) => { if (i % Math.max(1, p.pts.length / 10 | 0) === 0) put(p, p.L / 2 + (s - p.L / 2) * .94, t * .94) })
    else for (let i = 0, n = Math.max(1, Math.round(p.L / .9)); i <= n; i++) for (const q of [-1, 1]) put(p, p.L * (.04 + .92 * i / n), q * p.w * .45)
  }
  if (l.length) group.add(many(cyl(.035, .04, 1, 7), mat({ color: look.side }), l))
}

// ---- things on a piece
export function adorn(hole, look, mat, group) {
  const rnd = dice(hole.seed ^ 0x51ab)
  trims(hole, look, mat, group, rnd)
  if (look.slab === 'stilts') stilts(hole, look, mat, group)
  const metal = () => mat({ color: '#4a5058' }), wood = () => mat({ color: '#7a5233' }), gold = () => mat({ color: '#e8b83a' })
  const trees = { wood: [], cone: [], ball: [] }
  for (const d of hole.deco) {
    const p = typeof d.p === 'number' ? hole.patches[d.p] : null, raft = p?.move && group.rafts.find(r => r.patch === p), home = raft ? raft.inner : group, g = new Group()
    if (p && d.s !== undefined) { const [x, z] = p.world(d.s, d.t); g.position.set(x, p.h(d.s, d.t), z); g.rotation.y = -p.a } else if (!p) { g.position.set(d.x, d.y || 0, d.z); g.rotation.y = -(d.a || 0) }
    if (d.kind === 'risk') for (const q of [-1, 1]) {
      // Two small flags where a shortcut begins.
      g.add(solid(cyl(.009, .009, .42, 6), mat({ color: '#f4f1e8' }), .04, .2, q * (d.w / 2 + .05))); const f = new Mesh(new PlaneGeometry(.13, .08), new MeshBasicMaterial({ color: '#ff3b6b', side: DoubleSide })); f.position.set(.105, .37, q * (d.w / 2 + .05)); g.add(f)
    } else if (d.kind === 'cannon') {
      const b = new Group(), body = metal(); b.add(solid(cyl(.105, .15, .62, 16), body, 0, -.12, 0), solid(cyl(.125, .125, .06, 16), gold(), 0, .16, 0), solid(cyl(.155, .155, .05, 16), gold(), 0, -.3, 0), solid(new SphereGeometry(.15, 14, 10), body, 0, -.43, 0))
      const hollow = new Mesh(cyl(.075, .075, .02, 16), new MeshBasicMaterial({ color: '#0a0a0a' })); hollow.position.y = .185; b.add(hollow)
      b.position.set(-.12, -.05, 0); b.rotation.z = d.tilt - Math.PI / 2; g.add(b); g.cannon = b; const h = d.y - hole.low + .2; g.add(solid(new BoxGeometry(.34, .1, .3), wood(), -.16, -.26, 0), solid(cyl(.12, .16, h, 10), wood(), -.16, -.3 - h / 2, 0))
      for (const q of [-1, 1]) { const w = solid(cyl(.13, .13, .05, 14), wood(), -.12, -.24, q * .19); w.rotation.x = Math.PI / 2; g.add(w) } (group.cannons ||= []).push(g)
    } else if (d.kind === 'portal') {
      const r = solid(new TorusGeometry(.24, .03, 10, 32), new MeshBasicMaterial({ color: d.color }), -.06, .24, 0); r.rotation.y = Math.PI / 2; r.castShadow = false; g.add(r)
      const s = new Mesh(new PlaneGeometry(.44, .44), new MeshBasicMaterial({ color: d.color, transparent: true, opacity: .3, side: DoubleSide, depthWrite: false })); s.rotation.y = Math.PI / 2; s.position.set(-.06, .24, 0); g.add(s)
    } else if (d.kind === 'mast') { g.add(solid(cyl(d.r * .7, d.r, d.h + .3, 14), mat({ color: look.block }), 0, d.h / 2 - .15, 0), solid(new SphereGeometry(d.r * 1.3, 14, 10), mat({ color: look.edge }), 0, d.h + .03, 0)) }
    else if (d.kind === 'target') for (const [r, c] of [[.62, '#3a7fd0'], [.44, '#ffffff'], [.26, '#e2413a']]) { const m = new Mesh(cyl(r, r, .002, 40), mat({ color: c, polygonOffset: true, polygonOffsetFactor: -2 - (1 - r) * 3, polygonOffsetUnits: -2 - (1 - r) * 6, turf: true, sand: true })); m.position.y = .002 + (1 - r) * .003; m.receiveShadow = true; g.add(m) }
    else if (d.kind === 'pennant') { g.add(solid(cyl(.012, .014, .62, 7), mat({ color: '#f4f1e8' }), 0, .3, 0)); const f = new Mesh(new PlaneGeometry(.17, .13), new MeshBasicMaterial({ color: d.color, side: DoubleSide })); f.position.set(0, .53, Math.sign(d.t || 1) * .09); f.rotation.y = Math.PI / 2; g.add(f) }
    else if (d.kind === 'log') { const g_ = solid(cyl(1, 1, d.l - .04, 26), mat({ color: '#8a5c36' })); g_.scale.set(.26, 1, d.w * .53); g_.rotation.z = Math.PI / 2; g_.position.y = -.27 - d.h; g.add(g_); for (const e of [-.42, 0, .42]) { const r = solid(cyl(1, 1, .05, 26), metal()); r.scale.set(.268, 1, d.w * .545); r.rotation.z = Math.PI / 2; r.position.set(e * d.l, -.27 - d.h, 0); g.add(r) } }
    else if (d.kind === 'turret') { const h = -hole.low + .3; g.add(solid(cyl(.2, .22, h + .5, 14), mat({ color: look.edge }), 0, (.5 - h) / 2, 0), solid(cone(.27, .36, 14), mat({ color: look.block }), 0, .68, 0)) }
    else if (d.kind === 'piece') {
      // On a post, that is what one can hit.
      const c = mat({ color: d.dark ? '#33303a' : '#f3ecdc' }); g.add(solid(cyl(.105, .112, .06, 16), c, 0, .03, 0), solid(cyl(.06, .1, .3, 14), c, 0, .19, 0))
      if (d.how === 0) g.add(solid(new SphereGeometry(.07, 14, 10), c, 0, .4, 0)); else if (d.how === 1) { g.add(solid(cyl(.095, .08, .1, 14), c, 0, .38, 0)); for (let i = 0; i < 4; i++) g.add(solid(new BoxGeometry(.045, .045, .045), c, Math.cos(i * TAU / 4) * .07, .45, Math.sin(i * TAU / 4) * .07)) } else g.add(solid(cone(.075, .17, 12), c, 0, .42, 0), solid(new SphereGeometry(.024, 8, 6), c, 0, .52, 0))
    } else if (d.kind === 'whale') {
      // The nose is at s. What one can hit is under it, so it only has to look like it.
      const skin = mat({ color: '#2f6f9f' }), pale = mat({ color: '#dcebf2' }), ball = (r, x, y, z, k, a = 1, h = 1, w = 1) => { const o = solid(new SphereGeometry(r, 26, 18), k, x, y, z); o.scale.set(a, h, w); g.add(o); return o }
      const back = new Mesh(new SphereGeometry(.62, 30, 14, 0, TAU, 0, Math.PI / 2), skin); back.scale.set(1.2, .62, .96); back.position.set(.66, .2, 0); back.castShadow = true; g.add(back)
      for (const e of [-1, 1]) {
        // The sides of the mouth, the eyes, the fins and the tail.
        g.add(solid(new BoxGeometry(.5, .2, .56 - d.o / 2), pale, .3, .1, e * (d.o / 2 + (.56 - d.o / 2) / 2)))
        ball(.055, .2, .34, e * .47, pale); ball(.03, .17, .35, e * .51, mat({ color: '#10202b' }))
        const t = ball(.24, 1.72, .3, e * .2, skin, .6, .18, 1.1); t.rotation.y = e * .6
      }
      const tail = solid(cone(.3, .95, 16), skin, 1.38, .16, 0); tail.rotation.z = -Math.PI / 2 + .12; g.add(tail)
      const jet = mat({ color: '#d9f3ff' }); g.add(solid(cyl(.05, .035, .22, 10), jet, .8, .66, 0)); for (let i = 0; i < 6; i++) ball(.045, .8 + Math.cos(i) * .09, .78 + (i % 2) * .03, Math.sin(i) * .09, jet)
    } else if (d.kind === 'rails') {
      for (const e of [-.05, .05]) { const t = new Mesh(new TorusGeometry(d.r + e, .006, 5, 60), mat({ color: '#8b8f96' })); t.rotation.x = Math.PI / 2; t.position.y = .004; g.add(t) }
      const n = Math.round(d.r * 50); for (let i = 0; i < n; i++) { const a = i / n * TAU, o = new Mesh(new BoxGeometry(.16, .004, .03), mat({ color: '#5a3d28' })); o.position.set(Math.cos(a) * d.r, .002, Math.sin(a) * d.r); o.rotation.y = -a; g.add(o) }
    } else if (d.kind === 'goal') {
      // Red pipes and a net. The opening looks along x.
      const o = new Group(), red = mat({ color: '#d8332e' }), net = mat({ color: '#f4f8fb', opacity: .45, transparent: true, side: DoubleSide }); o.rotation.y = -d.turn; g.add(o)
      const rod = (l, x, y, z, rx, rz) => { const t = solid(cyl(.02, .02, l, 10), red, x, y, z); t.rotation.set(rx, 0, rz); o.add(t) }; for (const e of [-1, 1]) { rod(.44, .2, .22, e * d.h, 0, 0); const w = new Mesh(new PlaneGeometry(.44, .4), net); w.position.set(-.02, .2, e * d.h); o.add(w) } rod(d.h * 2 + .04, .2, .44, 0, Math.PI / 2, 0)
      const w = new Mesh(new PlaneGeometry(d.h * 2, .48), net); w.position.set(-.13, .22, 0); w.rotation.set(0, Math.PI / 2, 0); o.add(w)
      const line = new Mesh(new PlaneGeometry(.025, d.h * 2), new MeshBasicMaterial({ color: '#d8332e' })); line.rotation.x = -Math.PI / 2; line.position.set(.2, .006, 0); o.add(line)
    } else if (d.kind === 'dragon') {
      // Round pieces one after the other, thinner towards the tail, with spikes on them. What one can hit is under them.
      const skin = mat({ color: '#7c2f6b' }), spike = mat({ color: '#ffb03a', flat: true }); let all = d.body.reduce((n, [, L]) => n + Math.abs(L), 0), done = 0
      for (const [a0, L] of d.body) { const n = Math.ceil(Math.abs(L) * d.r / .07); for (let i = 0; i <= n; i++) { const a = a0 + L * i / n, u = (done + Math.abs(L) * i / n) / all, r = .135 * (u < .35 ? .8 + u * .8 : 1.08 - (u - .35) * 1.15), x = Math.cos(a) * d.r, z = Math.sin(a) * d.r; g.add(solid(new SphereGeometry(r, 14, 10), skin, x, r * .75, z)); if (i % 2) g.add(solid(cone(r * .3, r * .75, 5), spike, x, r * 1.95, z)) } done += Math.abs(L) }
      const a = d.front + d.q * (d.o / d.r + .5); for (const e of [-1, 1]) { const f = solid(new SphereGeometry(.13, 12, 8), mat({ color: '#b04a96' }), Math.cos(a) * (d.r + e * .1), .26, Math.sin(a) * (d.r + e * .1)); f.scale.set(1.5, .2, .9); f.rotation.y = -a + e * .6; f.rotation.z = e * .3; g.add(f) }
      for (let i = 0; i < 12; i++) { const a = i * 2.4, r = .25 + (i % 4) * .04; const c = solid(cyl(.028, .028, .008, 12), mat({ color: '#ffd23f' }), Math.cos(a) * r, .006, Math.sin(a) * r); g.add(c) }
    } else if (d.kind === 'saucer') {
      const hull = mat({ color: '#c9d1e6' }), light = new MeshBasicMaterial({ color: '#8dffb0' }), ray = new MeshBasicMaterial({ color: '#8dffb0', transparent: true, opacity: .2, side: DoubleSide, depthWrite: false })
      const body = solid(new SphereGeometry(.5, 30, 14), hull, 0, 1.4, 0); body.scale.y = .2; const top = solid(new SphereGeometry(.2, 20, 12), mat({ color: '#7fd6ff' }), 0, 1.48, 0); g.add(body, top); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, o = new Mesh(new SphereGeometry(.03, 8, 6), light); o.position.set(Math.cos(a) * .43, 1.37, Math.sin(a) * .43); g.add(o) }
      const c = new Mesh(new CylinderGeometry(.13, .24, 1.3, 24, 1, true), ray); c.position.y = .68; g.add(c)
      // Where it puts down what it took.
      const t = new Mesh(new TorusGeometry(.14, .012, 6, 28), light); t.rotation.x = Math.PI / 2; t.position.set(d.x1, d.y1 + .008, d.z1); group.add(t)
    } else if (d.kind === 'table') {
      // A red cloth over its sides, and what there is to eat.
      const cloth = mat({ color: '#a52a35' }), gold_ = gold(), y = d.h; for (const e of [-1, 1]) { g.add(solid(new BoxGeometry(d.L - .5, d.h - .01, .05), cloth, .5 + (d.L - .5) / 2, d.h / 2, e * (d.w / 2 + .03))); g.add(solid(new BoxGeometry(d.L - .5, .02, .02), gold_, .5 + (d.L - .5) / 2, .03, e * (d.w / 2 + .05))) }
      g.add(solid(new BoxGeometry(.015, d.h, d.w), cloth, d.L, d.h / 2, 0))
      for (let i = 0; i < 5; i++) { const x = .7 + (d.L - .9) * i / 4, z = (i % 2 ? -1 : 1) * d.w * .27; g.add(solid(cyl(.07, .05, .008, 20), mat({ color: '#e6e2d6' }), x, y + .005, z)) }
    } else if (d.kind === 'bones') {
      // Ribs stand over the way, smaller towards the tail, and a skull lies at the end.
      const bone = mat({ color: '#efe3c6' }), dark = mat({ color: '#3a2b22' }), n = d.ribs.length - 1, lump = (r, x, y, z, k, a = 1, h = 1, w = 1, to = g) => { const o = solid(new SphereGeometry(r, 14, 10), k, x, y, z); o.scale.set(a, h, w); to.add(o) }
      d.ribs.forEach(([x, z, a], i) => { const u = i / n, r = d.o + .05, o = new Group(); o.position.set(x, 0, z); o.rotation.y = -a; const t = solid(new TorusGeometry(r, .024, 8, 22, Math.PI), bone, 0, .02, 0); t.rotation.y = Math.PI / 2; t.scale.y = .85 + u * .35; o.add(t); lump(.05, 0, .02 + r * t.scale.y, 0, bone, 1.5, .9, 1, o); g.add(o) })
      const [x, z, a, l] = d.skull, o = new Group(), y = d.o * 1.2 + .1; o.position.set(x, 0, z); o.rotation.y = -a; g.add(o)
      lump(.2, .04, y, 0, bone, 1, .75, 1.25, o); lump(.13, .2, y - .02, 0, bone, 1.5, .6, 1.2, o); for (const e of [-1, 1]) { lump(.055, .12, y + .05, e * .18, dark, 1, 1, .6, o); for (let i = 0; i < 4; i++) { const t = solid(cone(.022, .07, 6), bone, .15 + (l - .18) * i / 3, .225, e * (d.o + .05)); o.add(t) } }
      for (let i = 1; i < 6; i++) { const [x, z] = d.ribs[0]; lump(.05 - i * .006, x - i * .085, .36 - i * .045, z + (i % 2 ? .008 : -.008), bone) }
    } else if (d.kind === 'octopus') {
      const skin = mat({ color: '#e2603f' }), pale = mat({ color: '#f6b79c' }), white = mat({ color: '#fff' }), dark = mat({ color: '#1d1d26' }), lump = (r, x, y, z, k, h = 1) => { const o = solid(new SphereGeometry(r, 16, 12), k, x, y, z); o.scale.y = h; g.add(o) }
      for (const l of d.arms) for (let j = 0; j < l.length - 1; j++) for (let i = 0; i < 4; i++) { const u = (j + i / 4) / (l.length - 1), x = l[j][0] + (l[j + 1][0] - l[j][0]) * i / 4, z = l[j][1] + (l[j + 1][1] - l[j][1]) * i / 4, r = .1 - u * .045; lump(r, x, .035 + r * .55, z, skin); if (i === 0 && j) lump(.02, x, .04 + r * 1.5, z, pale) }
      lump(.29, 0, .4, 0, skin, 1.15); for (const e of [-1, 1]) { const a = d.face + e * .42; lump(.075, Math.cos(a) * .25, .44, Math.sin(a) * .25, white); lump(.036, Math.cos(a) * .315, .445, Math.sin(a) * .315, dark) }
    } else if (d.kind === 'saturn') {
      for (const [r, y, c] of [[.46, .36, '#e8a85c']]) { const o = solid(new SphereGeometry(r, 30, 20), mat({ color: c }), 0, y, 0); g.add(o); for (const [u, k, c2] of [[.22, .05, '#f6d08a'], [-.04, .07, '#c97f45'], [-.26, .04, '#f6d08a']]) { const t = solid(new TorusGeometry(Math.sqrt(r * r - u * u) - k * .7, k, 10, 40), mat({ color: c2 }), 0, y + u, 0); t.rotation.x = Math.PI / 2; t.scale.z = .8; g.add(t) } }
    } else if (d.kind === 'pool') {
      const c = new Mesh(new TorusGeometry(d.r, .014, 6, 44), mat({ color: '#5fe0d0' })); c.rotation.x = Math.PI / 2; c.position.y = d.y; g.add(c)
      // Water fills the hollow.
      const w = new Mesh(new CylinderGeometry(d.r, d.r, .002, 44), new MeshBasicMaterial({ color: '#3fd6c8', transparent: true, opacity: .42, depthWrite: false })); w.position.y = d.y; g.add(w)
    } else if (d.kind === 'yeti') {
      const fur = mat({ color: '#eef4fa' }), skin = mat({ color: '#8fb7d6' }), white = mat({ color: '#fff' }), dark = mat({ color: '#1d1d26' }), lump = (r, x, y, z, k, a = 1, h = 1, w = 1) => { const o = solid(new SphereGeometry(r, 18, 14), k, x, y, z); o.scale.set(a, h, w); g.add(o) }
      lump(.4, .04, .95, 0, fur, .85, 1, 1.15); lump(.27, 0, 1.4, 0, fur); lump(.19, -.12, 1.38, 0, skin, .9, 1, 1); for (const e of [-1, 1]) { lump(.05, -.27, 1.44, e * .075, white); lump(.024, -.315, 1.44, e * .072, dark); lump(.13, -.02, 1.02, e * .5, fur, 1, 1.9, 1); lump(.1, -.1, .78, e * .54, skin); const h = solid(cone(.045, .16, 8), skin, 0, 1.66, e * .16); h.rotation.x = e * .5; g.add(h) }
      const m = solid(new BoxGeometry(.03, .02, .13), dark, -.29, 1.32, 0); g.add(m); for (const e of [-1, 1]) g.add(solid(cone(.014, .04, 5), white, -.3, 1.345, e * .04))
    } else if (d.kind === 'rainbow') {
      // Six stripes over the bridge, and gold around the cup.
      const o = new Heap(), q = hole.patches[d.p], n = 30, c = ['#e0453a', '#f08a2c', '#f5d33b', '#4caf50', '#3d84d6', '#8a4fc0'].map(k => col(k)), at = (i, j) => { const s = d.L * i / n, [x, z] = q.world(s, (j / 6 - .5) * d.w); return [x, q.h(s, 0) + .004, z] }
      for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) o.quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), c[j]); group.add(o.mesh(mat({ side: DoubleSide })))
      const u = hole.cup, k = solid(new TorusGeometry(u.r + .02, .012, 8, 30), gold(), u.x, u.y + .006, u.z); k.rotation.x = Math.PI / 2; group.add(k); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = u.r + .07 + (i % 3) * .035; group.add(solid(cyl(.024, .024, .008, 12), gold(), u.x + Math.cos(a) * r, u.y + .005, u.z + Math.sin(a) * r)) }
    } else if (d.kind === 'joust') {
      // The fence between them, striped, with posts.
      const l = d.b - d.a, n = Math.round(l / .2); for (let i = 0; i < n; i++) g.add(solid(new BoxGeometry(l / n, .09, .05), mat({ color: i % 2 ? '#f2ead8' : '#c8323a' }), d.a + (i + .5) * l / n, .22, 0)); for (let i = 0; i <= 3; i++) g.add(solid(cyl(.03, .03, .32, 10), wood(), d.a + l * i / 3, .16, 0))
    } else if (d.kind === 'hat') {
      // A band around the crown, and a seam along the brim.
      const o = new Heap(), q = hole.patches[d.p], n = 60, ring = (rs, rt, k0, k1, c, up) => { const at = (i, k) => { const a = i / n * TAU, s = d.s + Math.cos(a) * rs * k, t = d.t + Math.sin(a) * rt * k, [x, z] = q.world(s, t); return [x, q.h(s, t) + up, z] }; for (let i = 0; i < n; i++) o.quad(at(i, k0), at(i, k1), at(i + 1, k1), at(i + 1, k0), c) }
      ring(d.rs, d.rt, .74, .9, col('#7a2f22'), .004); ring(d.X, d.Z, .9, .915, col('#f3e2bd'), .004); ring(d.X, d.Z, .87, .885, col('#f3e2bd'), .004); group.add(o.mesh(mat({ side: DoubleSide })))
    } else if (d.kind === 'molehill') {
      const earth = mat({ color: '#6b4a2e', flat: true }); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; if (d.out && Math.cos(a) > .55) continue; const r = d.r + .035, k = .035 + (i * 7 % 5) * .006, o = solid(new SphereGeometry(k, 6, 5), earth, Math.cos(a) * r, .008, Math.sin(a) * r); o.scale.y = d.out ? 1.6 : .7; g.add(o) }
      if (d.out) g.add(solid(cyl(.13, .13, .008, 18), new MeshBasicMaterial({ color: '#1a100a' }), 0, .01, 0))
    } else if (d.kind === 'dome') {
      // Blocks of ice with a round roof. The walls are there already.
      const ice = mat({ color: '#e9f5fb', flat: true }), roof = new Mesh(new SphereGeometry(d.r + .03, 18, 6, 0, TAU, 0, Math.PI / 2), ice); roof.scale.y = .8; roof.position.y = .2; roof.castShadow = roof.receiveShadow = true; g.add(roof)
      for (const a of d.doors) for (const e of [-1, 1]) { const k = a + e * Math.asin(Math.min(1, d.o / d.r)); g.add(solid(new BoxGeometry(.12, .3, .12), mat({ color: '#b9dcec' }), Math.cos(k) * d.r, .15, Math.sin(k) * d.r)) }
    } else if (d.kind === 'beacon') {
      for (let i = 0; i < 4; i++) g.add(solid(cyl(d.r - (i + 1) * .035, d.r - i * .035, .34, 18), mat({ color: i % 2 ? '#d8433a' : '#f6f3ea' }), 0, .17 + i * .34, 0))
      g.add(solid(cyl(.24, .24, .04, 18), mat({ color: '#2f3b46' }), 0, 1.38, 0), solid(cyl(.13, .13, .2, 12), new MeshBasicMaterial({ color: '#ffe9a0' }), 0, 1.5, 0), solid(cone(.19, .17, 14), mat({ color: '#d8433a' }), 0, 1.68, 0))
    } else if (d.kind === 'bed') {
      g.add(solid(cyl(d.r - .03, d.r - .02, .1, 18), mat({ color: '#6a4a30' }), 0, .05, 0)); const l = []
      for (let i = 0; i < 16; i++) { const a = i * 2.4, k = Math.sqrt(i / 16) * (d.r - .08); l.push([Math.cos(a) * k, .13, Math.sin(a) * k, 0, 1, .8, 1, ['#ff5d7a', '#ffd23f', '#ffffff', '#b47cff'][i % 4]]) } g.add(many(new SphereGeometry(.05, 7, 5), mat({ color: '#fff' }), l))
    } else if (d.kind === 'pivot') {
      const o = new Mesh(new BoxGeometry(.12, .9, d.w * .8), wood()); o.position.set(0, -.52, 0); g.add(o)
    } else if (d.kind === 'trunk') {
      // A small tree. The crown is up high enough to look below it. All are drawn at once, after this.
      const [x, z] = p.world(d.s, d.t), y = p.h(d.s, d.t); trees.wood.push([x, y + d.h / 2, z, 0, 1, d.h, 1])
      if (look.trim === 'snow') for (const [r, u, c] of [[1, 0, '#2f6b54'], [.78, .16, '#3b7c62'], [.5, .32, '#f7fbff']]) trees.cone.push([x, y + d.h + u, z, 0, d.r * r, 1, d.r * r, c])
      else { trees.ball.push([x, y + d.h + d.r * .6, z, 0, d.r, d.r, d.r, '#4c9a3c']); for (let i = 0; i < 6; i++) { const a = i * 2.4 + d.s, v = (i / 5 - .5) * 1.3, k = Math.sqrt(1 - v * v); trees.ball.push([x + Math.cos(a) * d.r * k, y + d.h + d.r * .6 + v * d.r, z + Math.sin(a) * d.r * k, 0, .032, .032, .032, '#e2413a']) } }
    } else if (d.kind === 'board') {
      const h = new Heap(), k = col('#2a2630'), l = col('#e8dfca'); for (let i = 0; i < d.n; i++) for (let j = 0; j < d.n; j++) { const s = p.mid + (i - d.n / 2) * d.c, t = (j - d.n / 2) * d.c, at = (u, v) => { const [x, z] = p.world(s + u * d.c, t + v * d.c); return [x, p.h(s, t) + .003, z] }, c = (i + j) % 2 ? k : l; h.up(at(0, 0), at(1, 0), at(1, 1), c); h.up(at(0, 0), at(1, 1), at(0, 1), c) }
      const m = h.mesh(mat({ turf: true, sand: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.castShadow = false; home.add(m)
    } else if (d.kind === 'hull') {
      // Planks from the deck down into the water, narrower below.
      const h = new Heap(), a = col('#7a3b2a'), b = col('#f0e6d0'), mid = p.mid, at = (i, k, y) => { const q = p.pts[(i + p.pts.length) % p.pts.length], [x, z] = p.world(mid + (q[0] - mid) * k, q[1] * k); return [x, y, z] }
      const top = p.h(mid, 0); p.pts.forEach((_, i) => { h.quad(at(i, 1.05, top - .02), at(i + 1, 1.05, top - .02), at(i + 1, 1.03, top - .14), at(i, 1.03, top - .14), b); h.quad(at(i, 1.03, top - .14), at(i + 1, 1.03, top - .14), at(i + 1, .78, top - .85), at(i, .78, top - .85), a) }); home.add(h.mesh(mat({ side: DoubleSide })))
    } else if (d.kind === 'rig') {
      g.add(solid(cyl(.03, .05, 2.1, 10), wood(), 0, 1.05, 0)); const y = solid(cyl(.02, .02, 1.3, 8), wood(), 0, 1.75, 0); y.rotation.x = Math.PI / 2; g.add(y)
      const s = new Mesh(new PlaneGeometry(1.15, .75, 6, 4), mat({ color: '#f6f0dd', side: DoubleSide })), q = s.geometry.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, .16 * Math.cos(q.getY(i) / .75 * Math.PI)); s.geometry.computeVertexNormals(); s.rotation.y = Math.PI / 2; s.position.set(.02, 1.36, 0); s.castShadow = true; g.add(s)
      const f = new Mesh(new PlaneGeometry(.26, .16), new MeshBasicMaterial({ color: '#1d1f24', side: DoubleSide })); f.position.set(-.14, 2.02, 0); g.add(f)
    } else if (d.kind === 'ropes') {
      // Rails of rope that move with it.
      for (const q of [-1, 1]) { let was = null; for (let i = 0; i <= 8; i++) { const [x, z] = p.world(p.L * i / 8, q * (p.w / 2 + .03)), y = p.h(p.L * i / 8, 0) + .27 - .07 * Math.sin(i / 8 * Math.PI); if (i % 2 === 0) home.add(solid(cyl(.01, .012, .32, 6), wood(), x, y - .13, z)); if (was) { const r = solid(cyl(.011, .011, 1, 5), mat({ color: '#d9c394' }), 0, 0, 0), l = lay(r, was, [x, y, z]); r.scale.y = l; home.add(r) } was = [x, y, z] } }
      continue
    } else if (d.kind === 'shaft') {
      // Four posts that a lift runs between.
      const top = p.h(p.L / 2, 0) + d.h + .5; for (const s of [.04, p.L - .04]) for (const q of [-1, 1]) { const [x, z] = p.world(s, q * (p.w / 2 + .12)), h = top - hole.low; group.add(solid(new BoxGeometry(.05, h, .05), mat({ color: '#e8b83a' }), x, top - h / 2, z)) }
      continue
    } else continue
    home.add(g)
  }
  for (const [list, shape, m] of [[trees.wood, cyl(.03, .06, 1, 8), wood()], [trees.cone, cone(1, .24, 9), mat({ color: '#fff' })], [trees.ball, new SphereGeometry(1, 10, 8), mat({ color: '#fff' })]]) if (list.length) group.add(many(shape, m, list))
  for (const g of hole.pipes) if (g.how) {
    // A hole that takes the ball elsewhere glows, or is as black as a barrel.
    const m = new Mesh(cyl(g.r * .98, g.r * .98, .004, 28), new MeshBasicMaterial({ color: g.how === 'portal' || g.how === 'beam' ? g.color : '#120c0a' })); m.position.set(g.x, g.y - .05, g.z); group.add(m)
  }
}

// ---- far away
const MARKS = {
  gazebo(g, m) { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.add(solid(cyl(.05, .05, 1.2, 8), m('#f6f2e6'), Math.cos(a) * .8, .6, Math.sin(a) * .8)) } g.add(solid(cyl(.95, 1, .12, 6), m('#d9cfb8'), 0, .06, 0), solid(cone(1.2, .75, 6), m('#b5483f'), 0, 1.55, 0)) },
  mill(g, m) { g.add(solid(cyl(.42, .72, 1.9, 8), m('#f1e8d6'), 0, .95, 0), solid(cone(.55, .6, 8), m('#7a4630'), 0, 2.2, 0)); const s = new Group(); for (let i = 0; i < 4; i++) { const b = solid(new BoxGeometry(.03, 1.3, .26), m('#fbf6ea'), 0, 0, 0); b.position.set(0, Math.cos(i * TAU / 4) * .7, Math.sin(i * TAU / 4) * .7); b.rotation.x = i * TAU / 4; s.add(b) } s.position.set(.62, 1.7, 0); g.add(s); g.spins = s },
  greenhouse(g, m) { g.add(solid(new BoxGeometry(2, .8, 1.2), m('#bfe3df'), 0, .4, 0)); const r = solid(cyl(.62, .62, 2, 4), m('#d9f0ec'), 0, .8, 0); r.rotation.z = Math.PI / 2; g.add(r); for (let i = -2; i <= 2; i++) g.add(solid(new BoxGeometry(.05, .82, 1.24), m('#fff'), i * .48, .4, 0)) },
  fountain(g, m) { g.add(solid(cyl(1, 1.05, .3, 24), m('#cfcabd'), 0, .15, 0), solid(cyl(.92, .92, .04, 24), m('#58aed0'), 0, .29, 0), solid(cyl(.1, .16, .9, 12), m('#cfcabd'), 0, .6, 0), solid(cyl(.45, .15, .14, 18), m('#cfcabd'), 0, 1, 0), solid(new SphereGeometry(.12, 10, 8), m('#d8f1fa'), 0, 1.15, 0)) },
  arch(g, m) { const t = solid(new TorusGeometry(2, .5, 7, 18, Math.PI), m('#b8603a', true), 0, 0, 0); t.scale.set(1, 1.35, 1.2); g.add(t, solid(new SphereGeometry(.9, 7, 5), m('#c9764a', true), 2, .1, .2), solid(new SphereGeometry(1, 7, 5), m('#a9532f', true), -2, .1, 0)) },
  spire(g, m) { let y = 0; for (const [r, h, c] of [[1.1, .9, '#a9532f'], [.8, 1.1, '#c9764a'], [.95, .5, '#b8603a'], [.6, 1.2, '#d08a55'], [.75, .35, '#a9532f']]) { g.add(solid(cyl(r * .85, r, h, 8), m(c, true), 0, y + h / 2, 0)); y += h * .97 } },
  wagon(g, m) { g.add(solid(new BoxGeometry(1.5, .4, .8), m('#7a4a2a'), 0, .5, 0)); const c = solid(cyl(.42, .42, 1.4, 16), m('#f1e6cc'), 0, .8, 0); c.rotation.z = Math.PI / 2; g.add(c); for (const x of [-.5, .5]) for (const z of [-.45, .45]) { const w = solid(new TorusGeometry(.27, .04, 6, 18), m('#5a3520'), x, .28, z); g.add(w) } },
  cabin(g, m) { g.add(solid(new BoxGeometry(1.7, .9, 1.3), m('#8a5a38'), 0, .45, 0)); for (const q of [-1, 1]) { const r = solid(new BoxGeometry(1.95, .12, 1.05), m('#fbfdff'), 0, 1.12, q * .42); r.rotation.x = q * .7; g.add(r) } g.add(solid(new BoxGeometry(.22, .6, .22), m('#7c7772'), .5, 1.4, .2)); for (const z of [-.3, .3]) { const w = new Mesh(new BoxGeometry(.02, .26, .26), new MeshBasicMaterial({ color: '#ffd98a' })); w.position.set(.86, .52, z); g.add(w) } },
  igloo(g, m) { const b = solid(new SphereGeometry(1, 18, 12), m('#f2f9ff'), 0, 0, 0); b.scale.y = .85; g.add(b); const d = solid(cyl(.42, .42, .8, 14), m('#dcebf6'), 1, .1, 0); d.rotation.z = Math.PI / 2; const h = new Mesh(cyl(.3, .3, .02, 14), new MeshBasicMaterial({ color: '#22384c' })); h.rotation.z = Math.PI / 2; h.position.set(1.41, .12, 0); g.add(d, h) },
  liftmast(g, m) { g.add(solid(cyl(.08, .13, 3.4, 8), m('#5b6f84'), 0, 1.7, 0), solid(new BoxGeometry(.12, .1, 1.8), m('#d8453a'), 0, 3.35, 0)); for (const z of [-.8, .8]) g.add(solid(new BoxGeometry(.42, .34, .42), m('#d8453a'), 0, 2.6, z), solid(cyl(.012, .012, .6, 5), m('#333'), 0, 3, z)) },
  cone(g, m) { g.add(solid(cyl(1, 4.4, 4.2, 14), m('#4a3c40', true), 0, 1.6, 0)); const f = new Mesh(cyl(.92, .92, .1, 14), new MeshBasicMaterial({ color: '#ff7a2a' })); f.position.y = 3.68; g.add(f); for (const a of [.4, 2.6, 4.4]) { const s = new Mesh(new BoxGeometry(.16, 4.2, .1), new MeshBasicMaterial({ color: '#ff5a1c' })); s.position.set(Math.cos(a) * 2.35, 1.9, Math.sin(a) * 2.35); s.rotation.set(0, -a, .68, 'YXZ'); g.add(s) } },
  geyser(g, m) { g.add(solid(cyl(.3, 1, .6, 12), m('#6a5a5c', true), 0, .2, 0)); for (let i = 0; i < 5; i++) { const s = new Mesh(new SphereGeometry(.2 + i * .1, 9, 7), new MeshBasicMaterial({ color: '#e8dcd6', transparent: true, opacity: .5 - i * .07, depthWrite: false })); s.position.set(Math.sin(i) * .14, .7 + i * .42, Math.cos(i * 2) * .12); g.add(s) } },
  columns(g, m) { const r = dice(5); for (let i = 0; i < 16; i++) { const h = .8 + r() * 2.4; g.add(solid(cyl(.3, .3, h, 6), m(i % 2 ? '#3a3036' : '#2f272c', true), (i % 4 - 1.5) * .52, h / 2, ((i / 4 | 0) - 1.5) * .46 + i % 2 * .22)) } },
  lighthouse(g, m) { for (let i = 0; i < 5; i++) g.add(solid(cyl(.5 - i * .06, .56 - i * .06, .8, 16), m(i % 2 ? '#d8403a' : '#f7f4ec'), 0, .4 + i * .8, 0)); g.add(solid(cyl(.42, .42, .07, 16), m('#2b3440'), 0, 4.03, 0), solid(cone(.3, .4, 14), m('#d8403a'), 0, 4.7, 0)); const l = new Mesh(cyl(.2, .2, .42, 12), new MeshBasicMaterial({ color: '#fff2b0' })); l.position.y = 4.28; g.add(l, solid(new SphereGeometry(1.4, 9, 6), m('#8d8a84', true), 0, -.9, 0)) },
  boat(g, m) { const h = solid(cyl(.62, .34, .6, 5), m('#b8452f'), 0, .15, 0); h.scale.set(2.1, 1, .9); g.add(h, solid(cyl(.03, .05, 2.6, 8), m('#7a5233'), 0, 1.5, 0)); const s = new Mesh(new PlaneGeometry(1.3, 1.5, 5, 3), m('#fbf6e8', false, DoubleSide)); const q = s.geometry.attributes.position; for (let i = 0; i < q.count; i++) { const y = (q.getY(i) + .75) / 1.5; q.setX(i, q.getX(i) * (1 - y * .75)); q.setZ(i, .18 * Math.cos(q.getX(i) * 2)) } s.geometry.computeVertexNormals(); s.position.set(.1, 1.75, .05); g.add(s); g.bobs = true },
  crane(g, m) { for (const x of [-.7, .7]) for (const z of [-.7, .7]) g.add(solid(new BoxGeometry(.14, 3.2, .14), m('#e8a33a'), x, 1.5, z)); g.add(solid(new BoxGeometry(1.6, .3, 1.6), m('#e8a33a'), 0, 3.1, 0), solid(new BoxGeometry(5, .2, .25), m('#e8a33a'), 1.4, 3.5, 0), solid(cyl(.015, .015, 1.5, 5), m('#333'), 3.3, 2.7, 0), solid(new BoxGeometry(1.1, .5, .5), m('#2f7fae'), 3.3, 1.8, 0)) },
  castle(g, m) { const w = m('#bcb3a2'), r = m('#8f2f38'); g.add(solid(new BoxGeometry(3, 1.5, 2.2), w, 0, .75, 0), solid(new BoxGeometry(1.2, 2.6, 1.2), w, 0, 1.3, 0), solid(cone(.95, .9, 4), r, 0, 3, 0)); for (const x of [-1.5, 1.5]) for (const z of [-1.1, 1.1]) g.add(solid(cyl(.36, .4, 2.3, 12), w, x, 1.15, z), solid(cone(.48, .8, 12), r, x, 2.7, z)); for (let i = -3; i <= 3; i++) g.add(solid(new BoxGeometry(.2, .2, .14), w, i * .4, 1.6, 1.05)); const d = new Mesh(new BoxGeometry(.6, .8, .04), new MeshBasicMaterial({ color: '#2a2018' })); d.position.set(0, .4, 1.11); g.add(d) },
  watchtower(g, m) { g.add(solid(cyl(.5, .62, 2.6, 12), m('#a59d8e'), 0, 1.3, 0), solid(cyl(.68, .55, .4, 12), m('#bcb3a2'), 0, 2.7, 0)); for (let i = 0; i < 8; i++) g.add(solid(new BoxGeometry(.16, .2, .16), m('#bcb3a2'), Math.cos(i * TAU / 8) * .6, 3, Math.sin(i * TAU / 8) * .6)) },
  tent(g, m) { g.add(solid(cyl(.75, .8, .8, 12), m('#f0e6d2'), 0, .4, 0), solid(cone(.98, .8, 12), m('#b8323c'), 0, 1.2, 0), solid(cyl(.015, .015, .5, 5), m('#5b4030'), 0, 1.8, 0)) },
  planet(g, m, r) { const c = ['#d8744a', '#5f9ad0', '#b07ad8', '#62b58a'][r() * 4 | 0], b = solid(new SphereGeometry(2.6, 28, 20), m(c), 0, 0, 0); b.castShadow = b.receiveShadow = false; g.add(b); for (let i = 0; i < 7; i++) { const a = r() * TAU, y = r() * 1.6 - .8, k = Math.sqrt(1 - y * y * .4), s = solid(new SphereGeometry(.3 + r() * .5, 10, 8), m('#' + new Color(c).multiplyScalar(.75 + r() * .5).getHexString()), Math.cos(a) * 2.3 * k, y * 2, Math.sin(a) * 2.3 * k); s.castShadow = false; g.add(s) } g.far = true },
  ringed(g, m, r) { const b = solid(new SphereGeometry(2, 28, 20), m('#e0b878'), 0, 0, 0), t = new Mesh(new TorusGeometry(3.4, .42, 2, 60), m('#cfa8e8', false, DoubleSide)); t.scale.z = .08; t.rotation.set(1.25, .3, 0); b.castShadow = false; g.add(b, t); g.rotation.z = r(); g.far = true },
  station(g, m) { const t = solid(new TorusGeometry(1.7, .2, 10, 36), m('#d8dcea'), 0, 0, 0); g.add(t, solid(cyl(.4, .4, 1.2, 14), m('#aeb4cc'), 0, 0, 0)); for (let i = 0; i < 4; i++) { const b = solid(cyl(.07, .07, 1.5, 7), m('#d8dcea'), Math.cos(i * TAU / 4) * .9, Math.sin(i * TAU / 4) * .9, 0); b.rotation.z = i * TAU / 4 + Math.PI / 2; g.add(b) } for (const x of [-1, 1]) g.add(solid(new BoxGeometry(1.6, .03, .7), m('#3a5fb0'), x * 2.9, 0, 0)); g.far = true; g.turns = true }
}
// Some large things around a hole, where there is room for them.
export function landmarks(hole, look, mat, free) {
  const group = new Group(), rnd = dice(hole.seed ^ 0x3c3c), { size: s, low } = hole, x = (s.x1 + s.x2) / 2, z = (s.z1 + s.z2) / 2, had = [], n = look.void ? 4 : 5, m = (color, flat = false, side) => mat(side ? { color, flat, side } : { color, flat })
  group.bobs = []; group.spins = []; group.turns = []
  for (let i = 0; i < 40 && had.length < n; i++) {
    const kind = look.marks[(had.length + (hole.seed % 3)) % look.marks.length], far = look.void, a = rnd() * TAU, d = (kind === 'cone' ? 10 : far ? 11 : 4.5) + rnd() * 6, X = x + Math.cos(a) * ((s.x2 - s.x1) / 2 + d), Z = z + Math.sin(a) * ((s.z2 - s.z1) / 2 + d), room = kind === 'cone' ? 7 : 3.4
    if (free(X, Z) < room || had.some(o => Math.hypot(o[0] - X, o[1] - Z) < room + 2)) continue
    had.push([X, Z]); const g = new Group(); MARKS[kind](g, m, rnd); const k = far ? .7 + rnd() * .8 : 1 + rnd() * .35, D = free(X, Z), lift = look.sea ? 0 : Math.max(0, D - 1.6) / 9
    g.position.set(X, far ? low - 4 + rnd() * 7 : low - .1 + Math.min(1, lift) ** 2 * 1.2, Z); g.scale.setScalar(k); if (!g.rotation.z) g.rotation.y = Math.atan2(X - x, Z - z) + Math.PI + (rnd() - .5) * .8
    if (g.bobs) { g.userData.y = g.position.y; group.bobs.push(g) } if (g.spins) group.spins.push(g.spins); if (g.turns) group.turns.push(g)
    group.add(g)
  }
  return group
}
