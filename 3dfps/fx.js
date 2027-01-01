// Everything that flies, glows or fades: one mesh for all of it.
import { BufferGeometry, BufferAttribute, Mesh, ShaderMaterial, DynamicDrawUsage, DoubleSide, MeshBasicMaterial } from './lib/three.js'
import { hole } from './textures.js'

const MOST = 520, LINES = 90, HOLES = 110
// How a dot is painted: softly, or drawn as one of these.
const PUFF = 1, FLAME = 2, STAR = 3, DROP = 4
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
    for (const [k, size] of [['position', 3], ['ink', 4], ['form', 4]]) { const a = new BufferAttribute(new Float32Array(n * size), size); a.setUsage(DynamicDrawUsage); g.setAttribute(k, a) }
    const mat = new ShaderMaterial({
      transparent: true, depthWrite: false, premultipliedAlpha: true, blending: 5, blendSrc: 201, blendDst: 205, blendEquation: 100,
      vertexShader: `attribute vec2 corner; attribute vec4 ink, form; varying vec2 at, way; varying vec4 color; varying vec3 as;
        void main() { at = corner; color = ink; as = form.yzw; float c = cos(form.y), s = sin(form.y);
          vec4 p = modelViewMatrix * vec4(position, 1.); way = mat2(c, s, -s, c) * corner; p.xy += way * form.x; p.z += min(form.x * .5, .4); gl_Position = projectionMatrix * p; }`,
      // as: its turn, how much it adds, and what it is, see ART. What is drawn does not
      // fade, but gets smaller and fuller of holes.
      fragmentShader: `varying vec2 at, way; varying vec4 color; varying vec3 as;
        void main() { float d = length(at), a, k = as.z; vec3 c = color.rgb;
          if (k < .5) a = color.a * smoothstep(1., as.y > .5 ? 0. : .35, d);
          else {
            float w = atan(at.y, at.x), left = color.a, R = k < 1.5 ? .84 + .16 * abs(cos(w * 2.5 + as.x)) : k < 2.5 ? .72 + .28 * abs(cos(w * 3.5 + as.x * 3.)) : k < 3.5 ? 1. / (1. + 3.4 * abs(fract(w * 1.1141) - .5) * 2.) : 1.;
            float gone = k > 2.5 ? 0. : smoothstep(.55, 0., left), q = d / R, e = fwidth(q) + .01;
            // It opens from the inside.
            if (gone > 0. && length(at - vec2(.12, -.08)) < gone * .95) discard;
            a = 1. - smoothstep(1. - e, 1., q); if (a < .02) discard;
            if (k < 1.5) c *= length(way - vec2(-.28, .34)) < .92 ? 1. : .66;
            else if (k < 2.5) c = q < .5 ? vec3(1., .93, .5) : q < .78 ? vec3(1., .66, .16) : c;
            else if (k < 3.5) c = q < .55 ? vec3(1., .98, .84) : c;
            else if (length(way - vec2(-.3, .35)) < .22) c = mix(c, vec3(1.), .5);
            if (k < 2.5 || k > 3.5) c = mix(c, c * .12 + vec3(.02, .015, .03), smoothstep(.84 - e, .84, q));
          }
          if (a < .004) discard; gl_FragColor = vec4(c * a, a * (1. - as.y)); }`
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
    const h = this.holeGeo = new BufferGeometry(), hi = [], uv = new Float32Array(HOLES * 8), hc = new Float32Array(HOLES * 12)
    for (let i = 0; i < HOLES; i++) { hi.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); uv.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8) }
    h.setIndex(hi)
    h.setAttribute('uv', new BufferAttribute(uv, 2)); h.setAttribute('color', new BufferAttribute(hc, 3))
    h.setAttribute('position', new BufferAttribute(new Float32Array(HOLES * 12), 3))
    this.holes = new Mesh(h, new MeshBasicMaterial({ map: hole(), vertexColors: true, toneMapped: false, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: DoubleSide }))
    this.holes.frustumCulled = false
    this.holeAt = 0
    scene.add(this.holes, this.lines, this.dots)
  }

  clear() { this.list.length = this.rays.length = 0; this.holeGeo.attributes.position.array.fill(0); this.holeGeo.attributes.position.needsUpdate = true }

  dot(o) {
    if (this.list.length >= MOST) this.list.shift()
    this.list.push({ vx: 0, vy: 0, vz: 0, r: 1, g: 1, b: 1, a: 1, size: .1, grow: 0, life: .5, t: 0, glow: 0, turn: Math.random() * 6, spin: 0, fall: 0, drag: 0, art: 0, ...o })
  }

  spark(x, y, z, nx, ny, nz, n = 5) {
    for (let i = 0; i < n; i++) this.dot({ x, y, z, vx: nx * 2.5 + rnd(-2, 2), vy: ny * 2.5 + rnd(-1, 2.6), vz: nz * 2.5 + rnd(-2, 2), r: 1, g: .75, b: .35, size: rnd(.012, .026), life: rnd(.12, .35), glow: 1, fall: 9 })
    this.dot({ x: x + nx * .05, y: y + ny * .05, z: z + nz * .05, r: 1, g: .72, b: .25, size: rnd(.08, .13), life: .05, art: STAR })
    for (let i = 0; i < 2; i++) this.dot({ x: x + nx * .06, y: y + ny * .06, z: z + nz * .06, vx: nx * rnd(.5, 1.1) + rnd(-.3, .3), vy: ny * .7 + rnd(.1, .6), vz: nz * rnd(.5, 1.1) + rnd(-.3, .3), r: .66, g: .64, b: .6, size: rnd(.04, .06), grow: .22, life: rnd(.25, .42), drag: 2, art: PUFF })
  }
  // On a wall or the floor. splat: how large, or a hole when there is none.
  mark(x, y, z, nx, ny, nz, splat = 0, ink = [.02, .018, .03], cell = splat ? 1 : 0) {
    const s = splat || rnd(.045, .06), t = splat ? rnd(0, 6.28) : 0, C = Math.cos(t) * s, S = Math.sin(t) * s, flat = Math.abs(ny) > .5, A = flat ? [1, 0, 0] : [-nz, 0, nx], B = flat ? [0, 0, 1] : [0, 1, 0]
    const { position: a, uv, color } = this.holeGeo.attributes, i = this.holeAt++ % HOLES, off = .008 + (i % 9) * .0006, c = [x + nx * off, y + ny * off, z + nz * off], left = cell / 3
    ;[[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([p, q], k) => {
      const u = p * C - q * S, v = p * S + q * C
      for (let j = 0; j < 3; j++) { a.array[i * 12 + k * 3 + j] = c[j] + A[j] * u + B[j] * v; color.array[i * 12 + k * 3 + j] = splat ? ink[j] : 1 }
      uv.array[i * 8 + k * 2] = left + (p + 1) / 6; uv.array[i * 8 + k * 2 + 1] = (q + 1) / 2
    })
    a.needsUpdate = uv.needsUpdate = color.needsUpdate = true
  }
  // Somebody who is no more.
  puff(x, y, z, size, zed) { const [r, g, b] = zed ? [.34, .4, .2] : [.78, .8, .84]; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + rnd(-.3, .3); this.dot({ x: x + Math.cos(a) * .25 * size, y: y + rnd(0, .3) * size, z: z + Math.sin(a) * .25 * size, vx: Math.cos(a) * 1.3 * size, vy: rnd(.5, 1.5), vz: Math.sin(a) * 1.3 * size, r, g, b, a: .75, size: .17 * size, grow: .5 * size, life: rnd(.25, .45) }) } }
  blood(x, y, z, head) { for (let i = 0; i < (head ? 11 : 7); i++) this.dot({ x, y, z, vx: rnd(-1.8, 1.8), vy: rnd(-.2, 2.4), vz: rnd(-1.8, 1.8), r: .5, g: .015, b: .025, size: rnd(.018, .05), grow: -.05, life: rnd(.25, .5), fall: 8, art: DROP }) }
  flash(x, y, z, big = 1) {
    this.dot({ x, y, z, r: 1, g: .72, b: .3, size: .24 * big, grow: 1.5, life: .05, glow: .8 })
    this.dot({ x, y, z, r: 1, g: .62, b: .12, size: .2 * big, life: .05, art: STAR })
    if (Math.random() < .5) this.dot({ x, y, z, vy: .4, r: .62, g: .62, b: .64, size: .035, grow: .16, life: .3, art: PUFF })
  }
  ray(a, b, own) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d)
    if (len < 2) return
    if (this.rays.length >= LINES) this.rays.shift()
    this.rays.push({ a, d: d.map(v => v / len), len, at: own ? 1.5 : 0, own })
  }
  // A tongue of the flamethrower, as far as it gets.
  flame(a, b) {
    const s = Math.random() * .35; a = a.map((q, i) => q + (b[i] - q) * s)
    const d = [0, 1, 2].map(i => b[i] - a[i]), l = Math.hypot(...d) || 1, v = rnd(17, 22), n = d.map(q => q / l * v)
    this.dot({ x: a[0] + n[0] * .02, y: a[1] + n[1] * .02, z: a[2] + n[2] * .02, vx: n[0], vy: n[1] + rnd(0, .8), vz: n[2], r: 1, g: rnd(.26, .44), b: .06, size: .05 + s * .4, grow: rnd(.9, 1.5), life: Math.max(.08, l / v), spin: rnd(-6, 6), art: FLAME })
    if (Math.random() < .12) this.dot({ x: b[0], y: b[1] + .1, z: b[2], vy: 1.4, r: .24, g: .23, b: .25, size: .14, grow: .4, life: .7, art: PUFF })
  }
  boom(x, y, z) {
    this.dot({ x, y: y + .4, z, r: 1, g: .8, b: .5, size: 3, grow: 14, life: .13, glow: 1 })
    this.dot({ x, y: y + .5, z, r: 1, g: .6, b: .1, size: 1.5, grow: 9, life: .09, art: STAR })
    for (let i = 0; i < 12; i++) { const v = rnd(.2, .34); this.dot({ x: x + rnd(-.5, .5), y: y + rnd(.1, .8), z: z + rnd(-.5, .5), vx: rnd(-3.4, 3.4), vy: rnd(.6, 3.2), vz: rnd(-3.4, 3.4), r: v, g: v * .96, b: v * 1.04, size: rnd(.35, .6), grow: .55, life: rnd(.7, 1.3), drag: 2.4, spin: rnd(-1, 1), art: PUFF }) }
    for (let i = 0; i < 13; i++) this.dot({ x, y: y + .3, z, vx: rnd(-6, 6), vy: rnd(0, 7), vz: rnd(-6, 6), r: 1, g: rnd(.24, .4), b: .06, size: rnd(.35, .75), grow: 1.1, life: rnd(.22, .5), drag: 4, spin: rnd(-2, 2), art: FLAME })
    for (let i = 0; i < 18; i++) this.dot({ x, y: y + .2, z, vx: rnd(-10, 10), vy: rnd(2, 11), vz: rnd(-10, 10), r: 1, g: .7, b: .3, size: rnd(.02, .05), life: rnd(.4, .9), glow: 1, fall: 14 })
  }
  // From one picture to the next, over a square.
  fire({ x1, z1, x2, z2, y }, burns) {
    if (!burns) { if (Math.random() < .5) this.dot({ x: rnd(x1, x2), y, z: rnd(z1, z2), vx: rnd(-.6, .6), vy: rnd(1, 3), vz: rnd(-.6, .6), r: 1, g: .7, b: .3, size: rnd(.015, .035), life: rnd(.2, .5), glow: 1, fall: 5 }); return }
    for (let i = 0; i < 3; i++) this.dot({ x: rnd(x1 + .2, x2 - .2), y: y + .1, z: rnd(z1 + .2, z2 - .2), vx: rnd(-.3, .3), vy: rnd(2, 4.2), vz: rnd(-.3, .3), r: 1, g: rnd(.24, .4), b: .06, size: rnd(.26, .46), grow: -.4, life: rnd(.35, .65), art: FLAME })
    if (Math.random() < .12) this.dot({ x: rnd(x1, x2), y: y + 1.7, z: rnd(z1, z2), vy: 1.1, r: .2, g: .19, b: .21, size: .25, grow: .4, life: 1.1, art: PUFF })
  }
  steam({ x1, z1, x2, z2, y }, on) {
    if (Math.random() < (on ? .9 : .25)) this.dot({ x: rnd(x1, x2), y: y + .1, z: rnd(z1, z2), vx: rnd(-.3, .3), vy: on ? rnd(3, 6) : rnd(.5, 1.2), vz: rnd(-.3, .3), r: .78, g: .82, b: .84, a: on ? .5 : .25, size: rnd(.14, .3), grow: 1.1, life: on ? rnd(.4, .7) : .6, drag: 2 })
  }
  // Water through a hole in the side: out of the wall, and down.
  leak([x, y, z, dx, dz], dt, low) {
    for (let i = 0; i < 2; i++) if (Math.random() < dt * 60) this.dot({ x, y: y + rnd(-.05, .05), z, vx: dx * rnd(2.4, 3.6) + rnd(-.25, .25), vy: rnd(-.2, .7), vz: dz * rnd(2.4, 3.6) + rnd(-.25, .25), r: .62, g: .78, b: .84, a: .7, size: rnd(.04, .1), grow: .08, life: Math.min(.95, .25 + Math.sqrt(Math.max(.01, y - low) / 7)), fall: 11, art: DROP })
  }
  ripple(x, y, z) { for (let i = 0; i < 6; i++) this.dot({ x: x + rnd(-.2, .2), y: y + .03, z: z + rnd(-.2, .2), vx: rnd(-1.3, 1.3), vy: rnd(1, 2.6), vz: rnd(-1.3, 1.3), r: .7, g: .84, b: .9, size: rnd(.03, .08), life: rnd(.25, .5), fall: 10, art: DROP }) }
  acid(x, y, z, web) {
    const ink = web ? () => { const v = rnd(.78, .96); return { r: v, g: v, b: v } } : () => ({ r: rnd(.35, .5), g: rnd(.75, .95), b: .1 })
    for (let i = 0; i < 22; i++) this.dot({ x, y: y + .3, z, vx: rnd(-5, 5), vy: rnd(0, 5), vz: rnd(-5, 5), ...ink(), size: rnd(.06, .18), grow: -.08, life: rnd(.4, .9), fall: 8, drag: 1.2, art: web ? STAR : DROP, spin: rnd(-4, 4) })
    if (!web) for (let i = 0; i < 9; i++) this.dot({ x: x + rnd(-.8, .8), y: y + rnd(.1, .6), z: z + rnd(-.8, .8), vy: rnd(.3, 1.1), r: .5, g: .72, b: .14, size: rnd(.3, .5), grow: .5, life: rnd(.8, 1.5), drag: 1, art: PUFF })
  }
  // Runs out as fast as the wave in giants.js does.
  quake(x, y, z) {
    for (let i = 0; i < 34; i++) { const a = (i + rnd(0, .6)) / 34 * 6.283, s = Math.sin(a), c = Math.cos(a), v = rnd(.5, .62); this.dot({ x: x + s * .6, y: y + .12, z: z + c * .6, vx: s * 10.5, vy: rnd(0, .3), vz: c * 10.5, r: v, g: v * .93, b: v * .82, size: rnd(.12, .2), grow: .3, life: .8, art: PUFF, spin: rnd(-3, 3) }) }
    for (let i = 0; i < 12; i++) this.dot({ x, y: y + .1, z, vx: rnd(-5, 5), vy: rnd(3, 7), vz: rnd(-5, 5), r: .3, g: .27, b: .24, size: rnd(.04, .1), life: rnd(.5, .9), fall: 14, art: DROP })
  }
  // A fire that goes on, with its smoke and sparks.
  burn(x, y, z, big, dt) {
    if (Math.random() < dt * 13) this.dot({ x: x + rnd(-.5, .5) * big, y: y + rnd(0, .2), z: z + rnd(-.5, .5) * big, vx: rnd(-.2, .4), vy: rnd(1, 2.3) * big ** .5, vz: rnd(-.3, .3), r: 1, g: rnd(.26, .42), b: .06, size: rnd(.3, .55) * big, grow: -.35 * big, life: rnd(.5, .9), art: FLAME })
    if (Math.random() < dt * 2.4) this.dot({ x, y: y + 1.5 * big, z, vx: rnd(.2, .9), vy: rnd(1.4, 2.2), vz: rnd(-.2, .2), r: .17, g: .16, b: .18, size: .5 * big, grow: .7, life: rnd(1.8, 2.8), art: PUFF })
    if (Math.random() < dt * 4) this.dot({ x: x + rnd(-.4, .4), y: y + .6, z: z + rnd(-.4, .4), vx: rnd(-.4, 1), vy: rnd(1.8, 3.6), vz: rnd(-.5, .5), r: 1, g: .66, b: .26, size: rnd(.015, .035), life: rnd(.7, 1.6), glow: 1 })
  }
  splash(x, y, z) { for (let i = 0; i < 26; i++) this.dot({ x: x + rnd(-.6, .6), y, z: z + rnd(-.6, .6), vx: rnd(-2, 2), vy: rnd(3, 11), vz: rnd(-2, 2), r: .8, g: .92, b: .97, size: rnd(.08, .3), grow: .1, life: rnd(.6, 1.2), fall: 10, art: DROP }) }
  flare(x, y, z, dt) {
    if (Math.random() > dt * 34) return
    this.dot({ x: x + rnd(-.4, .4), y, z: z + rnd(-.4, .4), vx: rnd(1, 2.6), vy: rnd(4, 7), vz: rnd(-1, 1), r: 1, g: rnd(.26, .42), b: .06, size: rnd(.8, 1.4), grow: -.5, life: rnd(.6, 1.1), art: FLAME })
    if (Math.random() < .18) this.dot({ x, y: y + 5, z, vx: rnd(2, 4), vy: 2.4, vz: rnd(-.5, .5), r: .3, g: .29, b: .32, size: 1, grow: .8, life: 2.6, art: PUFF })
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
      for (let j = 0; j < 4; j++, i++) { p.setXYZ(i, o.x, o.y, o.z); ink.setXYZW(i, o.r, o.g, o.b, a); form.setXYZW(i, o.size, o.turn, o.glow, o.art) }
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
