// Everything that flies, glows or fades: one mesh for all of it.
import { BufferGeometry, BufferAttribute, Mesh, ShaderMaterial, DynamicDrawUsage, DoubleSide, MeshBasicMaterial } from './lib/three.js'
import { hole } from './textures.js'

const MOST = 520, LINES = 90, HOLES = 70
const rnd = (a, b) => a + Math.random() * (b - a)

export class Fx {
  constructor(scene) {
    // Soft dots that always face the eye. Glow is what adds light instead of
    // covering what is behind.
    this.list = []
    const g = this.geo = new BufferGeometry(), n = MOST * 4, idx = []
    for (let i = 0; i < MOST; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
    const corner = new Float32Array(n * 2)
    for (let i = 0; i < MOST; i++) corner.set([-1, -1, 1, -1, 1, 1, -1, 1], i * 8)
    g.setIndex(idx)
    g.setAttribute('corner', new BufferAttribute(corner, 2))
    for (const [k, size] of [['position', 3], ['ink', 4], ['form', 3]]) { const a = new BufferAttribute(new Float32Array(n * size), size); a.setUsage(DynamicDrawUsage); g.setAttribute(k, a) }
    const mat = new ShaderMaterial({
      transparent: true, depthWrite: false, premultipliedAlpha: true, blending: 5, blendSrc: 201, blendDst: 205, blendEquation: 100,
      vertexShader: `attribute vec2 corner; attribute vec4 ink; attribute vec3 form; varying vec2 at; varying vec4 color; varying float glow;
        void main() { at = corner; color = ink; glow = form.z; float c = cos(form.y), s = sin(form.y);
          vec4 p = modelViewMatrix * vec4(position, 1.); p.xy += mat2(c, s, -s, c) * corner * form.x; p.z += min(form.x * .5, .4); gl_Position = projectionMatrix * p; }`,
      fragmentShader: `varying vec2 at; varying vec4 color; varying float glow;
        void main() { float d = length(at); float a = color.a * smoothstep(1., glow > .5 ? 0. : .35, d); if (a < .004) discard; gl_FragColor = vec4(color.rgb * a, a * (1. - glow)); }`
    })
    this.dots = new Mesh(g, mat)
    this.dots.frustumCulled = false
    this.dots.renderOrder = 5
    // Bullets on their way.
    const l = this.lineGeo = new BufferGeometry(), li = []
    for (let i = 0; i < LINES; i++) li.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
    l.setIndex(li)
    for (const [k, size] of [['position', 3], ['ink', 4]]) { const a = new BufferAttribute(new Float32Array(LINES * 4 * size), size); a.setUsage(DynamicDrawUsage); l.setAttribute(k, a) }
    this.lines = new Mesh(l, new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: 2,
      vertexShader: 'attribute vec4 ink; varying vec4 c; void main() { c = ink; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec4 c; void main() { gl_FragColor = c; }' }))
    this.lines.frustumCulled = false
    this.rays = []
    // Marks on walls.
    const h = this.holeGeo = new BufferGeometry(), hi = [], uv = new Float32Array(HOLES * 8)
    for (let i = 0; i < HOLES; i++) { hi.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); uv.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8) }
    h.setIndex(hi)
    h.setAttribute('uv', new BufferAttribute(uv, 2))
    h.setAttribute('position', new BufferAttribute(new Float32Array(HOLES * 12), 3))
    this.holes = new Mesh(h, new MeshBasicMaterial({ map: hole(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: DoubleSide }))
    this.holes.frustumCulled = false
    this.holeAt = 0
    scene.add(this.holes, this.lines, this.dots)
  }

  clear() { this.list.length = this.rays.length = 0; this.holeGeo.attributes.position.array.fill(0); this.holeGeo.attributes.position.needsUpdate = true }

  dot(o) {
    if (this.list.length >= MOST) this.list.shift()
    this.list.push({ vx: 0, vy: 0, vz: 0, r: 1, g: 1, b: 1, a: 1, size: .1, grow: 0, life: .5, t: 0, glow: 0, turn: Math.random() * 6, spin: 0, fall: 0, drag: 0, ...o })
  }

  spark(x, y, z, nx, ny, nz, n = 5) {
    for (let i = 0; i < n; i++) this.dot({ x, y, z, vx: nx * 2.5 + rnd(-2, 2), vy: ny * 2.5 + rnd(-1, 2.6), vz: nz * 2.5 + rnd(-2, 2), r: 1, g: .75, b: .35, size: rnd(.012, .026), life: rnd(.12, .35), glow: 1, fall: 9 })
    this.dot({ x: x + nx * .06, y: y + ny * .06, z: z + nz * .06, vx: nx * .7, vy: ny * .7 + .25, vz: nz * .7, r: .52, g: .52, b: .5, a: .4, size: .06, grow: .55, life: .5, drag: 2 })
  }
  mark(x, y, z, nx, ny, nz) {
    const s = rnd(.04, .055), u = Math.abs(ny) > .5 ? [s, 0, 0] : [-nz * s, 0, nx * s], v = Math.abs(ny) > .5 ? [0, 0, s] : [0, s, 0], a = this.holeGeo.attributes.position, i = this.holeAt++ % HOLES * 12
    const c = [x + nx * .008, y + ny * .008, z + nz * .008]
    ;[[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([p, q], k) => { for (let j = 0; j < 3; j++) a.array[i + k * 3 + j] = c[j] + u[j] * p + v[j] * q })
    a.needsUpdate = true
  }
  blood(x, y, z, head) { for (let i = 0; i < (head ? 9 : 6); i++) this.dot({ x, y, z, vx: rnd(-1.4, 1.4), vy: rnd(-.4, 1.8), vz: rnd(-1.4, 1.4), r: .42, g: .03, b: .02, a: .8, size: rnd(.02, .06), grow: .12, life: rnd(.2, .42), fall: 6 }) }
  flash(x, y, z, big = 1) {
    this.dot({ x, y, z, r: 1, g: .72, b: .3, size: .2 * big, grow: 1.5, life: .05, glow: 1 })
    this.dot({ x, y, z, r: 1, g: .95, b: .8, size: .08 * big, life: .045, glow: 1 })
    if (Math.random() < .5) this.dot({ x, y, z, vy: .3, r: .6, g: .6, b: .6, a: .16, size: .07, grow: .5, life: .4 })
  }
  ray(a, b, own) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d)
    if (len < 2) return
    if (this.rays.length >= LINES) this.rays.shift()
    this.rays.push({ a, d: d.map(v => v / len), len, at: own ? 1.5 : 0, own })
  }
  boom(x, y, z) {
    this.dot({ x, y: y + .4, z, r: 1, g: .8, b: .5, size: 3, grow: 14, life: .13, glow: 1 })
    for (let i = 0; i < 16; i++) this.dot({ x, y: y + .3, z, vx: rnd(-6, 6), vy: rnd(0, 7), vz: rnd(-6, 6), r: 1, g: rnd(.35, .7), b: .12, size: rnd(.4, .9), grow: 1.6, life: rnd(.2, .5), glow: .8, drag: 4 })
    for (let i = 0; i < 14; i++) { const v = rnd(.1, .3); this.dot({ x: x + rnd(-.5, .5), y: y + rnd(.1, .8), z: z + rnd(-.5, .5), vx: rnd(-2.4, 2.4), vy: rnd(.6, 2.8), vz: rnd(-2.4, 2.4), r: v, g: v, b: v, a: .62, size: rnd(.5, .9), grow: 1.3, life: rnd(.9, 2), drag: 1.8, spin: rnd(-1, 1) }) }
    for (let i = 0; i < 18; i++) this.dot({ x, y: y + .2, z, vx: rnd(-10, 10), vy: rnd(2, 11), vz: rnd(-10, 10), r: 1, g: .7, b: .3, size: rnd(.02, .05), life: rnd(.4, .9), glow: 1, fall: 14 })
  }
  // From one picture to the next, over a square.
  fire({ x1, z1, x2, z2, y }, burns) {
    if (!burns) { if (Math.random() < .5) this.dot({ x: rnd(x1, x2), y, z: rnd(z1, z2), vx: rnd(-.6, .6), vy: rnd(1, 3), vz: rnd(-.6, .6), r: 1, g: .7, b: .3, size: rnd(.015, .035), life: rnd(.2, .5), glow: 1, fall: 5 }); return }
    for (let i = 0; i < 3; i++) this.dot({ x: rnd(x1 + .2, x2 - .2), y: y + .1, z: rnd(z1 + .2, z2 - .2), vx: rnd(-.3, .3), vy: rnd(2, 4.2), vz: rnd(-.3, .3), r: 1, g: rnd(.3, .6), b: .1, a: .8, size: rnd(.3, .55), grow: -.45, life: rnd(.35, .65), glow: .85 })
    if (Math.random() < .12) this.dot({ x: rnd(x1, x2), y: y + 1.7, z: rnd(z1, z2), vy: 1.1, r: .14, g: .13, b: .13, a: .35, size: .4, grow: .8, life: 1.1 })
  }
  acid(x, y, z) {
    for (let i = 0; i < 20; i++) this.dot({ x, y: y + .3, z, vx: rnd(-5, 5), vy: rnd(0, 5), vz: rnd(-5, 5), r: rnd(.35, .6), g: rnd(.7, .95), b: .15, a: .75, size: rnd(.12, .4), grow: .5, life: rnd(.4, .9), fall: 7, drag: 1.5 })
    for (let i = 0; i < 9; i++) this.dot({ x: x + rnd(-.8, .8), y: y + rnd(.1, .6), z: z + rnd(-.8, .8), vy: rnd(.2, .9), r: .35, g: .5, b: .12, a: .4, size: rnd(.5, .9), grow: .8, life: rnd(.9, 1.8), drag: 1 })
  }
  splash(x, y, z) { for (let i = 0; i < 26; i++) this.dot({ x: x + rnd(-.6, .6), y, z: z + rnd(-.6, .6), vx: rnd(-2, 2), vy: rnd(3, 11), vz: rnd(-2, 2), r: .85, g: .93, b: .96, a: .7, size: rnd(.15, .5), grow: .8, life: rnd(.6, 1.3), fall: 10 }) }
  flare(x, y, z, dt) {
    if (Math.random() > dt * 34) return
    this.dot({ x: x + rnd(-.4, .4), y, z: z + rnd(-.4, .4), vx: rnd(1, 2.6), vy: rnd(4, 7), vz: rnd(-1, 1), r: 1, g: rnd(.4, .62), b: .14, size: rnd(.9, 1.7), grow: -.5, life: rnd(.6, 1.1), glow: .85 })
    if (Math.random() < .18) this.dot({ x, y: y + 5, z, vx: rnd(2, 4), vy: 2.4, vz: rnd(-.5, .5), r: .16, g: .16, b: .17, a: .3, size: 1.4, grow: 1.6, life: 3.4 })
  }

  frame(dt, eye) {
    const p = this.geo.attributes.position, ink = this.geo.attributes.ink, form = this.geo.attributes.form
    this.list = this.list.filter(o => (o.t += dt) < o.life)
    let i = 0
    for (const o of this.list) {
      const slow = o.drag ? Math.exp(-o.drag * dt) : 1
      o.vx *= slow; o.vz *= slow; o.vy = o.vy * slow - o.fall * dt
      o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.turn += o.spin * dt
      o.size = Math.max(0, o.size + o.grow * dt)
      const k = o.t / o.life, a = o.a * (k < .1 ? 1 : 1 - (k - .1) / .9)
      for (let j = 0; j < 4; j++, i++) { p.setXYZ(i, o.x, o.y, o.z); ink.setXYZW(i, o.r, o.g, o.b, a); form.setXYZ(i, o.size, o.turn, o.glow) }
    }
    this.geo.setDrawRange(0, this.list.length * 6)
    p.needsUpdate = ink.needsUpdate = form.needsUpdate = true
    // Tracers, always turned flat to the eye.
    const q = this.lineGeo.attributes.position, c = this.lineGeo.attributes.ink
    this.rays = this.rays.filter(r => (r.at += dt * 260) < r.len + 6)
    this.rays.forEach((r, n) => {
      const s = Math.max(0, r.at - 7), e = Math.min(r.len, r.at), A = r.a.map((v, j) => v + r.d[j] * s), B = r.a.map((v, j) => v + r.d[j] * e)
      const v = [A[0] - eye.x, A[1] - eye.y, A[2] - eye.z], x = [r.d[1] * v[2] - r.d[2] * v[1], r.d[2] * v[0] - r.d[0] * v[2], r.d[0] * v[1] - r.d[1] * v[0]], l = Math.hypot(...x) || 1, w = .012 + Math.hypot(...v) * .0007, o = x.map(v => v / l * w), k = n * 4, f = r.own ? .5 : .85
      q.setXYZ(k, A[0] - o[0], A[1] - o[1], A[2] - o[2]); q.setXYZ(k + 1, A[0] + o[0], A[1] + o[1], A[2] + o[2]); q.setXYZ(k + 2, B[0] + o[0], B[1] + o[1], B[2] + o[2]); q.setXYZ(k + 3, B[0] - o[0], B[1] - o[1], B[2] - o[2])
      c.setXYZW(k, 1, .7, .3, 0); c.setXYZW(k + 1, 1, .7, .3, 0); c.setXYZW(k + 2, 1, .85, .55, f); c.setXYZW(k + 3, 1, .85, .55, f)
    })
    this.lineGeo.setDrawRange(0, this.rays.length * 6)
    q.needsUpdate = c.needsUpdate = true
  }
}
