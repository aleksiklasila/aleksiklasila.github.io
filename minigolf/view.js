// The picture: light, the hole, the balls, and a camera that always shows what
// one needs next.
import { WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, HemisphereLight, DirectionalLight, MeshLambertMaterial, MeshBasicMaterial, Mesh, SphereGeometry, CylinderGeometry, PlaneGeometry, BoxGeometry, CircleGeometry, InstancedMesh, Matrix4, Quaternion, Vector3, Group, BufferGeometry, BufferAttribute, DoubleSide, BackSide, PCFShadowMap, SRGBColorSpace } from './lib/three.js'
import { BALL, TAU, clamp, lerp, turn } from './shared.js'
import { parts, lifted } from './field.js'
import { lookOf, COLORS } from './looks.js'
import { landmarks } from './decor.js'
import { course, mover, around, lay, bridge, sign, table } from './mesh.js'

// Patterns. FLOOR is seen from above, q is where one is, near is 0 from where it
// would only flicker. WALL is on what stands upright, h is the height, w along it.
const FLOOR = {
  1: `k *= 1. + (mod(floor(q.x * 2.) + floor(q.y * 2.), 2.) - .5) * .13 * near;`,
  2: `float r = floor(q.y * 7.), u = q.x * .8 + rnd2(vec2(r, 1.)) * 5., a = fract(q.y * 7.), b = fract(u); k *= .9 + rnd2(vec2(r, floor(u))) * .22; k *= 1. - .38 * near * max(step(a, .07), step(b, .012)); k *= 1. - .05 * near * sin(q.x * 34. + rnd2(vec2(r)) * 40. + sin(q.y * 60.));`,
  3: `vec2 g = q * vec2(2.4, 3.2); g.x += .5 * mod(floor(g.y), 2.); vec2 f = fract(g); k *= .88 + rnd2(floor(g)) * .24; k *= 1. - .3 * near * max(step(f.x, .045), step(f.y, .06));`,
  4: `vec2 f = abs(fract(q * 2.) - .5); float l = max(f.x, f.y); k *= 1. + .1 * (mod(floor(q.x * 2.) + floor(q.y * 2.), 2.) - .5); diffuseColor.rgb += vec3(.12, .5, .55) * smoothstep(.465, .495, l) * near;`,
  5: `k *= 1. + .075 * near * sin(q.y * 26. + sin(q.x * 2.3) * 2.6 + sin(q.x * 6.1) * .5); k *= .97 + .06 * rnd2(floor(q * 1.7));`,
  6: `vec2 s = vec2(1., 1.7320508), g = q * 2.6, a = mod(g, s) - s * .5, b = mod(g - s * .5, s) - s * .5, h = dot(a, a) < dot(b, b) ? a : b; vec2 id = g - h; vec2 e = abs(h); float d = max(dot(e, normalize(s)), e.x); k *= .84 + rnd2(floor(id * 3. + .5)) * .34; float c = smoothstep(.44, .49, d) * near; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .13, .04), c * .75);`,
  7: `k *= 1. + (mod(floor((q.x + q.y) * 1.6), 2.) - .5) * .06 * near; k += .1 * near * smoothstep(.965, 1., rnd2(floor(q * 46.)));`
}
const WALL = {
  1: `k *= .92 + .13 * rnd2(vec2(floor(w * 5.), floor(h * 9.)));`,
  2: `float s = h * 7. + sin(w * 1.9) * .5 + sin(w * 5.) * .15; k *= .82 + .4 * rnd2(vec2(floor(s), 3.)); k *= 1. - .15 * near * step(fract(s), .12);`,
  3: `k *= .85 + .25 * rnd2(vec2(floor(w * 8.), 2.)); k *= 1. - .3 * near * step(fract(w * 8.), .1);`,
  4: `k *= .75 + .5 * rnd2(vec2(floor(w * 5.5), 4.)); k *= 1. - .35 * near * step(fract(w * 5.5), .12);`,
  5: `k *= .97 + .09 * sin(h * 9. + sin(w * 3.) * 1.3);`,
  6: `vec2 g = vec2(w * 4.2, h * 8.); g.x += .5 * mod(floor(g.y), 2.); vec2 f = fract(g); k *= .86 + .26 * rnd2(floor(g)); k *= 1. - .3 * near * max(step(f.x, .05), step(f.y, .1));`,
  7: `diffuseColor.rgb += vec3(.1, .45, .5) * near * step(abs(fract(h * 5.) - .5), .05);`
}

const ease = u => u * u * (3 - 2 * u)
const soft = (dt, rate) => 1 - Math.exp(-dt * rate)

// What there is in the air: how much, how large, how fast it falls, how far it sways.
const AXIS = new Vector3(), AIR = {
  snow: { n: 240, r: .014, c: ['#fff'], fall: .45, sway: .3 }, rain: { n: 320, c: ['#cfe2ee', '#b5cddc'], fall: 1.7, sway: 0, dim: .5 }, petals: { n: 60, r: .022, flat: true, c: ['#ffc4d6', '#fff', '#ffe1ea'], fall: .14, sway: .7 },
  leaves: { n: 60, r: .028, flat: true, c: ['#d8782f', '#c4a23a', '#a8482a'], fall: .2, sway: .7 }, dust: { n: 90, r: .008, c: ['#fbe0b4'], fall: .03, sway: 1.4, dim: .6 }, embers: { n: 150, r: .012, c: ['#ff9a3c', '#ffcf5a', '#ff5a1c'], fall: -.35, sway: .3 },
  ash: { n: 170, r: .012, c: ['#8d8486', '#b5adad'], fall: .16, sway: .5 }, fireflies: { n: 46, r: .016, c: ['#e8ff8a', '#fff3a0'], fall: 0, sway: .8, calm: .5 }
}

// One camera and what belongs to it. Whoever plays at the same time has an own one.
export class Eye {
  constructor() {
    this.cam = new PerspectiveCamera(50, 1, .2, 170)
    this.eye = { x: 0, y: 3, z: 0, tx: 0, ty: 0, tz: 0 }
    this.yaw = 0; this.pitch = .4; this.zoom = 1; this.look = { x: 0, y: 0 }
    this.path = []; this.pts = []; this.hides = 0; this.open = 0; this.reads = false; this.free = null
    this.rect = { x: 0, y: 0, w: innerWidth, h: innerHeight }
  }
}
// What a camera has is there under the same name, for the one in use (at).
const OWN = ['cam', 'eye', 'yaw', 'pitch', 'zoom', 'look', 'path', 'pts', 'hides', 'open', 'reads', 'free', 'rect']

export class View {
  constructor(canvas) {
    this.canvas = canvas
    const r = this.r = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance',
      // Without an own alpha, or what is half see-through would show the page.
      context: canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' }) || undefined })
    // With several samples for each dot, what is in the way fades smoothly.
    this.multi = r.getContext().getParameter(r.getContext().SAMPLES) > 1
    r.outputColorSpace = SRGBColorSpace
    r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap
    this.scene = new Scene(); this.at = new Eye()
    this.hemi = new HemisphereLight(); this.sun = new DirectionalLight(); this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0012; this.sun.shadow.normalBias = .03
    this.scene.add(this.hemi, this.sun, this.sun.target)
    // Shared by all materials: where the ball is that must not be hidden, and
    // which round holes are in the turf.
    this.u = { ball: { value: new Vector3(0, 999, 0) }, open: { value: 0 }, holes: { value: Array.from({ length: 24 }, () => new Vector3(0, -99, 0)) }, wide: { value: Array(24).fill(0) }, time: { value: 0 } }
    this.balls = []
    this.ghostMat = new MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .45, depthWrite: false }); this.ghostMat.depthFunc = 6
    // The line to aim by, and arrows that show how the ground slopes.
    this.dots = new InstancedMesh(new SphereGeometry(.017, 8, 6), new MeshBasicMaterial({ color: '#fff' }), 90); this.dots.count = 0; this.dots.frustumCulled = false
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array([-.07, 0, .04, .09, 0, 0, -.07, 0, -.04]), 3))
    this.arrows = new InstancedMesh(g, new MeshBasicMaterial({ color: '#fff', side: DoubleSide, transparent: true, opacity: .38, depthWrite: false }), 2600); this.arrows.count = 0; this.arrows.frustumCulled = false
    this.scene.add(this.dots, this.arrows)
    // Where the ball has been, and bits that fly about.
    this.tail = new InstancedMesh(new SphereGeometry(.022, 6, 5), new MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .35, depthWrite: false }), 36); this.tail.count = 0; this.tail.frustumCulled = false
    this.bits = new InstancedMesh(new PlaneGeometry(.035, .022), new MeshBasicMaterial({ color: '#fff', side: DoubleSide }), 160); this.bits.count = 0; this.bits.frustumCulled = false; this.flying = []
    this.scene.add(this.tail, this.bits)
    // A mark over the cup that is seen through everything.
    this.beam = new Mesh(new CylinderGeometry(.035, .035, 3, 10, 1, true), new MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: .6, depthTest: false, depthWrite: false })); this.beam.renderOrder = 5; this.scene.add(this.beam)
    // A thick dark line around each ball.
    this.ringMat = new MeshBasicMaterial({ color: '#0b0b0b', side: BackSide })
    r.shadowMap.autoUpdate = false
    this.sharp = 1; this.slow = 0
  }

  material(o) {
    const { turf, sand, flat, floor, wall, waves, under, ...more } = o, m = new MeshLambertMaterial({ vertexColors: !o.color, flatShading: !!flat, ...more }), { u } = this
    if (this.multi) m.alphaToCoverage = true
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uBall: u.ball, uOpen: u.open, uHoles: u.holes, uWide: u.wide, uTime: u.time })
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vIn;').replace('#include <project_vertex>', `#include <project_vertex>
        vec4 at4 = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          at4 = instanceMatrix * at4;
        #endif
        vAt = (modelMatrix * at4).xyz; vIn = ${under ? 'transformed' : 'vAt'};`)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vAt, vIn; uniform vec3 uBall; uniform float uOpen; float seen = 1.; uniform vec3 uHoles[24]; uniform float uWide[24]; ${waves ? 'uniform float uTime;' : ''}
        float rnd2(vec2 v) { return fract(sin(dot(v, vec2(12.9898, 78.233))) * 43758.5453); }`)
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = seen;')
        .replace('#include <color_fragment>', `#include <color_fragment>
        {
          // While something hides the ball there is a round window in it, with a
          // bright rim, only a notch in a low wall. Everything else stays as solid as it is.
          vec3 eye = vAt - cameraPosition, l = uBall - cameraPosition; float n = length(l), k = dot(eye, l) / n;
          if (uOpen > .01 && k < n - .1 && vAt.y > uBall.y - .03) {
            float off = length(eye * n / max(k, .01) - l), R = mix(.15, .46, smoothstep(.13, .3, vAt.y - uBall.y)) * uOpen, soft = max(fwidth(off), .004);
            seen = smoothstep(R - soft, R + soft, off);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), (1. - smoothstep(R + .02, R + .035, off)) * .85);
          }
          // The eye itself never is inside of something.
          seen *= smoothstep(.25, .55, length(eye));
          // Dots in an even noise, fine enough to look like glass.
          float dots = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
          ${this.multi ? 'if (seen < .999) seen = clamp(seen + (dots - .5) * .25, 0., 1.);' : 'if (seen < .999 && seen < dots) discard;'}
          ${turf ? `${under ? '' : 'for (int i = 0; i < 24; i++) if (distance(vAt.xz, uHoles[i].xz) < uWide[i] && abs(vAt.y - uHoles[i].y) < .12) discard;'}
          ${sand ? '' : `{ vec2 q = vIn.xz; float k = 1., near = clamp(1.4 - max(fwidth(q.x), fwidth(q.y)) * ${[2, 3, 6].includes(floor) ? 26 : 9}., 0., 1.); ${FLOOR[floor] || FLOOR[1]} diffuseColor.rgb *= k; }`}
          vec2 g = floor(vAt.xz * 90.); float grain = fract(sin(dot(g, vec2(12.9898, 78.233))) * 43758.5453);
          diffuseColor.rgb *= 1. + (grain - .5) * .12 * clamp(1.5 - fwidth(vAt.x) * 120., 0., 1.);` : ''}
          ${wall ? `vec3 up_ = normalize(cross(dFdx(vAt), dFdy(vAt)));
          if (abs(up_.y) < .5) { float h = vAt.y, w = dot(vAt.xz, normalize(vec2(-up_.z, up_.x) + 1e-5)), k = 1., near = clamp(1.4 - max(fwidth(h), fwidth(w)) * 26., 0., 1.); ${WALL[wall]} diffuseColor.rgb *= k; }` : ''}
          ${waves ? `{ vec2 q = vAt.xz; float far = clamp(1.3 - fwidth(q.x) * 8., 0., 1.), v = sin(q.x * 1.7 + uTime * .8 + sin(q.y * 1.1 + uTime * .5) * 1.6) + sin(q.y * 2.3 - uTime * .7 + sin(q.x * .9) * 2.); diffuseColor.rgb *= 1. + .07 * v * far; diffuseColor.rgb += .22 * far * smoothstep(1.62, 1.95, v); }` : ''}
        }`)
    }
    m.customProgramCacheKey = () => `${this.multi ? 'm' : ''}${turf ? 't' + (sand ? '' : floor || 1) : ''}${sand ? 's' : ''}${under ? 'u' : ''}w${wall || 0}${waves ? 'v' : ''}`
    return m
  }

  // Takes something out for good, with all that the graphics card keeps of it.
  drop(g) {
    this.scene.remove(g)
    g.traverse(o => { o.geometry?.dispose(); o.isInstancedMesh && o.dispose(); if (o.material && o.material !== this.ghostMat && o.material !== this.ringMat) { o.material.map?.dispose(); o.material.dispose() } })
  }

  // Everything of a hole, in place of the last one.
  hole(hole) {
    this.now = hole
    if (this.group) { this.drop(this.group) }
    hole.at()
    const look = lookOf(hole, !this.dusk), g = this.group = new Group(), mat = o => this.material(o), { size } = hole
    this.look2 = look
    // Holes in round pieces are only cut out of the picture.
    const cuts = [hole.cup, ...hole.pipes, ...hole.patches.filter(p => p.kind === 'disc' || p.kind === 'poly').flatMap(p => p.voids.filter(v => v.r && Math.hypot(v.s, v.t) > .01).map(v => { const [x, z] = p.world(v.s, v.t); return { x, z, y: p.h(v.s, v.t), r: v.r } }))].slice(0, 24)
    cuts.forEach((c, i) => { this.u.holes.value[i].set(c.x, c.y, c.z); this.u.wide.value[i] = c.r })
    for (let i = cuts.length; i < 24; i++) this.u.wide.value[i] = 0
    const made = course(hole, mat, look); g.add(made); this.rafts = made.rafts; this.cannons = made.cannons || []; this.fans = made.fans || []
    this.bridges = hole.patches.filter(p => p.timed).map(p => { const o = bridge(p, look, mat); o.timed = p.timed; g.add(o)
      // Lights at both sides, as at a crossing.
      o.light = new MeshBasicMaterial(); for (const q of [-1, 1]) { const [x, z] = p.world(-.05, q * (p.w / 2 + .1)), y = p.h(0, 0), l = new Mesh(new SphereGeometry(.055, 14, 10), o.light), s = new Mesh(new BoxGeometry(.03, .4, .03), new MeshLambertMaterial({ color: '#33312e' })); l.position.set(x, y + .4, z); s.position.set(x, y + .2, z); g.add(l, s) }
      return o })
    // Vents: a cloud over each, that shoots up when it blows.
    this.vents = hole.patches.flatMap(p => p.zones.filter(z => z.pulse).map(z => { const [x, w] = p.world(z.s, z.t), o = new Mesh(new CylinderGeometry(z.rs * .9, z.rs * .45, 1, 14, 1, true), new MeshBasicMaterial({ color: look.glow ? '#ffb05a' : '#e8f4fa', transparent: true, opacity: .5, side: DoubleSide, depthWrite: false })); o.position.set(x, p.h(z.s, z.t), w); o.y0 = o.position.y; o.pulse = z.pulse; g.add(o); return o }))
    this.moving(hole, g)
    this.at.path = []; this.flying = []
    // How far a place is from the hole.
    const pts = []
    for (const p of hole.patches) if (p.kind === 'disc') pts.push([p.x, p.z, p.R]); else if (p.kind === 'poly') { for (let s = .3; s < p.L; s += .55) for (let t = -p.w / 2 + .3; t < p.w / 2; t += .55) if (p.inside(s, t)) pts.push([...p.world(s, t), .4]); for (const q of p.pts) pts.push([...p.world(...q), .1]) } else for (let s = 0; s <= p.L + .01; s += Math.min(.5, p.L)) pts.push([...p.world(s, 0), p.w / 2])
    for (const p of hole.pools) if (!p.inner) pts.push([p.x, p.z, Math.max(p.l, p.w) / 2])
    for (const k of hole.tracks) for (let i = 0; i < k.pts.length; i += 6) pts.push([k.pts[i][0], k.pts[i][2], .3])
    const free = (x, z) => pts.reduce((d, p) => Math.min(d, Math.hypot(x - p[0], z - p[1]) - p[2]), 1e9), land = around(hole, mat, hole.low, free, look), marks = this.marks = landmarks(hole, look, mat, free); g.add(land, marks)
    // Water, or what there is in its place.
    this.water = new (look.glow || look.deep ? MeshBasicMaterial : MeshLambertMaterial)({ color: look.water })
    for (const p of hole.pools) {
      // By the sea there is water everywhere, and above nothing there is none.
      if (!p.inner && (look.sea || look.void)) continue
      const m = new Mesh(p.round ? new CircleGeometry(p.round, 32) : new PlaneGeometry(p.l, p.w), this.water)
      m.rotation.set(-Math.PI / 2, 0, -p.a); m.position.set(p.x, p.inner ? p.y : hole.low + .06, p.z); m.receiveShadow = true
      g.add(m)
      if (!p.inner) for (const [l, w, s, t] of [[p.l + .2, .1, 0, p.w / 2 + .05], [p.l + .2, .1, 0, -p.w / 2 - .05]]) { const r = new Mesh(new CylinderGeometry(.06, .06, l, 6), mat({ color: look.side })); r.position.set(p.x + Math.cos(p.a) * s - Math.sin(p.a) * t, hole.low + .07, p.z + Math.sin(p.a) * s + Math.cos(p.a) * t); r.rotation.set(0, -p.a, Math.PI / 2, 'YXZ'); g.add(r) }
    }
    this.movers = hole.movers.map(m => { const o = mover(m, look, mat); g.add(o); return o })
    this.kicks = made.kicks || []
    const s_ = sign(hole, look, mat); if (s_) g.add(s_)
    // What stands beside the lanes and may get in the way: mills, and what grows there.
    this.blocks = [...hole.deco.filter(d => d.kind === 'mill').map(d => ({ x: d.x, z: d.z, r: .4, y0: d.y + .3, y1: d.y + 1.4 })), ...(land.tall || []), ...(s_ ? [{ x: s_.position.x, z: s_.position.z, r: .2, y0: s_.position.y - .2, y1: s_.position.y + .2 }] : [])]
    // The flag.
    const f = this.flag = new Group(), pole = new Mesh(new CylinderGeometry(.011, .011, 1, 8), mat({ color: '#f4f1e8' })), cloth = this.cloth = new Mesh(new PlaneGeometry(.36, .2, 8, 1), new MeshBasicMaterial({ color: '#e8342f', side: DoubleSide }))
    pole.position.y = .5; pole.castShadow = true; cloth.position.set(.19, .88, 0); cloth.castShadow = true
    f.add(pole, cloth); f.position.set(hole.cup.x, hole.cup.y - .1, hole.cup.z); g.add(f)
    const tee = new Mesh(new CircleGeometry(.11, 24), new MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .4, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); tee.rotation.x = -Math.PI / 2; tee.position.set(hole.tee.x, hole.tee.y - BALL + .006, hole.tee.z); g.add(tee)
    // The sky, and what is in the air.
    const a = new Color(look.sky[0]), b = new Color(look.sky[1]), dome = new SphereGeometry(150, 24, 16), q = dome.attributes.position, c = new Float32Array(q.count * 3)
    for (let i = 0; i < q.count; i++) { const k = b.clone().lerp(a, clamp(q.getY(i) / 86, 0, 1) ** .7); c.set([k.r, k.g, k.b], i * 3) }
    dome.setAttribute('color', new BufferAttribute(c, 3))
    this.dome = new Mesh(dome, new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false })); this.dome.renderOrder = -1; g.add(this.dome)
    this.scene.background = b; this.scene.fog = new Fog(look.void ? look.sky[0] : look.sky[1], 20, 60)
    this.wide = Math.hypot(size.x2 - size.x1, size.z2 - size.z1) / 2 + 2
    if (look.stars) { const r = i => (Math.sin(i * 127.1) * 43758.5453 % 1 + 1) % 1, s = this.stars = new InstancedMesh(new SphereGeometry(.22, 5, 4), new MeshBasicMaterial({ color: '#fff', fog: false }), 420), m = new Matrix4(); for (let i = 0; i < 420; i++) { const a = r(i) * TAU, y = look.void ? r(i + 500) * 2 - 1 : r(i + 500) * .95 + .05, k = Math.sqrt(1 - y * y), z = .4 + r(i + 900) ** 3 * 1.6; m.makeScale(z, z, z).setPosition(Math.cos(a) * k * 140, y * 140, Math.sin(a) * k * 140); s.setMatrixAt(i, m) } s.frustumCulled = false; this.dome.add(s) }
    if (look.aurora) for (let i = 0; i < 3; i++) { const w = new PlaneGeometry(130, 16, 40, 1), p = w.attributes.position; for (let j = 0; j < p.count; j++) p.setZ(j, Math.sin(p.getX(j) * .07 + i * 2) * 9); const m = new Mesh(w, new MeshBasicMaterial({ color: ['#4dffb0', '#5fd8ff', '#a07aff'][i], transparent: true, opacity: .16, side: DoubleSide, fog: false, depthWrite: false })); m.position.set(0, 52 + i * 9, -95 + i * 8); m.rotation.y = i * .25; this.dome.add(m) }
    this.weather()
    this.hemi.color.set(look.sky2[0]); this.hemi.groundColor.set(look.sky2[1]); this.hemi.intensity = look.sky2[2]
    this.sun.color.set(look.sun[0]); this.sun.intensity = look.sun[1]
    this.shade = ''
    this.scene.add(g)
    this.arrowsFor(hole)
  }

  // What falls or floats. All of it is only to be seen, and nobody has to: want has
  // how much there is, and which kinds, see the settings.
  weather(want = this.want) {
    this.want = want || { air: 1, rain: true, snow: true, motes: true }
    if (this.air) { this.air.parent?.remove(this.air); this.air.geometry.dispose(); this.air.material.dispose(); this.air = null }
    const kind = this.look2?.falls, { air, rain, snow, motes } = this.want, o = AIR[kind]
    if (!o || !air || !(kind === 'rain' ? rain : kind === 'snow' ? snow : motes)) return
    const many = Math.round(o.n * air), g = kind === 'rain' ? new BoxGeometry(.004, .22, .004) : o.flat ? new PlaneGeometry(o.r * 2, o.r * 1.3) : new SphereGeometry(o.r, 5, 4), a = this.air = new InstancedMesh(g, new MeshBasicMaterial({ color: '#fff', side: o.flat ? DoubleSide : 0, transparent: !!o.dim, opacity: o.dim || 1 }), many), c = new Color()
    for (let i = 0; i < many; i++) a.setColorAt(i, c.set(o.c[i % o.c.length]))
    a.frustumCulled = false; a.how = o; this.group.add(a)
  }
  // Shadows and fog. On a large hole only what is near gets shadows, or they
  // would be coarse; from high above it is everything.
  light(whole) {
    const { size } = this.now, e = this.eye, far = Math.hypot(e.x - e.tx, e.y - e.ty, e.z - e.tz), all = whole || this.wide < 10 || far > 9, R = all ? this.wide : 10
    this.scene.fog.near = Math.max(20, far * 1.1); this.scene.fog.far = Math.max(60, far * 2.2 + 25)
    const x = all ? (size.x1 + size.x2) / 2 : Math.round(e.tx / 2) * 2, z = all ? (size.z1 + size.z2) / 2 : Math.round(e.tz / 2) * 2, key = `${x} ${z} ${R}`
    if (key === this.shade) return
    this.shade = key
    const s = this.sun.shadow.camera, d = new Vector3(...this.look2.sun[2]).normalize().multiplyScalar(R + 8)
    this.sun.target.position.set(x, 0, z); this.sun.position.set(x + d.x, d.y, z + d.z)
    Object.assign(s, { left: -R, right: R, top: R, bottom: -R, near: 1, far: R * 2 + 12 }); s.updateProjectionMatrix()
  }
  // Arrows that run on belts, and streaks in the wind.
  moving(hole, g) {
    this.runs = []; this.tables = []
    for (const p of hole.patches) for (const z of p.zones) if (z.type === 'table') { const o = table(z, this.look2, o => this.material(o)), [x, w] = p.world(z.s, z.t); o.position.set(x, p.h(z.s, z.t) + .004, w); o.v = z.v; g.add(o); this.tables.push(o) }
    for (const p of hole.patches) for (const z of p.zones) if (z.type === 'belt' || z.type === 'wind') {
      const wind = z.type === 'wind', along = Math.abs(Math.cos(z.a)) > .5 ? z.rs : z.rt, across = Math.abs(Math.cos(z.a)) > .5 ? z.rt : z.rs, box = new Group(), [x, w] = p.world(z.s, z.t), a = p.way(z.s) + z.a, list = [], n = wind ? 7 : Math.max(3, Math.round(along * 2 / .3))
      box.position.set(x, 0, w); box.rotation.y = -a
      for (let i = 0; i < n; i++) {
        const q = new BufferGeometry(), h = across * .55, l = .09
        q.setAttribute('position', new BufferAttribute(new Float32Array(wind ? [-.2, 0, -.011, .2, 0, 0, -.2, 0, .011] : [-l, 0, -h, 0, 0, -h, l, 0, 0, -l, 0, -h, l, 0, 0, 0, 0, 0, -l, 0, h, l, 0, 0, 0, 0, h, -l, 0, h, 0, 0, 0, l, 0, 0]), 3))
        const m = new Mesh(q, new MeshBasicMaterial({ color: '#fff', side: DoubleSide, transparent: true, opacity: wind ? .7 : 1, depthWrite: !wind, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12 }))
        if (wind) { m.position.z = (i * .618 % 1 * 2 - 1) * across * .9 }
        box.add(m); list.push(m)
      }
      g.add(box); this.runs.push({ list, along, v: wind ? 1.6 : z.v, wind, y: (u, i) => p.h(z.s + Math.cos(z.a) * u, z.t + Math.sin(z.a) * u) + (wind ? .1 + (i * .37 % 1) * .22 : .014) })
    }
  }
  // A bumper that was hit gives a little, and springs back.
  kicked(x, z) { let b = null, m = .4; for (const k of this.kicks) { const d = Math.hypot(k.position.x - x, k.position.z - z); if (d < m) { m = d; b = k } } if (b) b.hit = .3 }
  shot(x, z) { for (const c of this.cannons) if (Math.hypot(c.position.x - x, c.position.z - z) < 1) c.kick = 1 }
  // Bits that fly up from somewhere. o: colours, how many, how fast.
  burst(x, y, z, colors, n = 24, v = 1.6) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, k = Math.random() * v * .5; this.flying.push({ x, y, z, vx: Math.cos(a) * k, vy: v * (.5 + Math.random() * .7), vz: Math.sin(a) * k, a: Math.random() * 6, c: colors[i % colors.length], left: 1.1 + Math.random() * .7 }) }
    this.flying = this.flying.slice(-160)
  }
  bitsMove(dt) {
    const m = new Matrix4(), q = new Quaternion(), e = new Vector3(), p = new Vector3(), s = new Vector3(), c = new Color()
    this.flying = this.flying.filter(b => (b.left -= dt) > 0)
    this.bits.count = this.flying.length
    this.flying.forEach((b, i) => {
      b.vy -= 4.2 * dt; const k = Math.exp(-dt * 1.6); b.vx *= k; b.vz *= k; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.a += dt * 8
      q.setFromAxisAngle(e.set(Math.sin(i), Math.cos(i), .4).normalize(), b.a); const w = Math.min(1, b.left * 2.5)
      this.bits.setMatrixAt(i, m.compose(p.set(b.x, b.y, b.z), q, s.set(w, w, w))); this.bits.setColorAt(i, c.set(b.c))
    })
    this.bits.instanceMatrix.needsUpdate = true; if (this.bits.instanceColor) this.bits.instanceColor.needsUpdate = true
  }
  // The way the ball leaves behind it, as long as it is quick.
  trail(b, on) {
    const l = this.path, z = l[0]
    if (on && b && (!z || Math.hypot(b.x - z[0], b.y - z[1], b.z - z[2]) > .045)) l.unshift([b.x, b.y, b.z])
    else if (!on || b?.speed < .5) l.pop()
    if (l.length > 36) l.length = 36
  }

  arrowsFor(hole) {
    const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), n = new Vector3(), a = new Vector3(), one = new Vector3(), at = new Vector3(), f = {}
    let i = 0
    for (let x = hole.size.x1; x < hole.size.x2; x += .27) for (let z = hole.size.z1; z < hole.size.z2; z += .27) for (const p of hole.patches) {
      if (p.level || i >= 2600) continue
      const l = p.local(x, z, {}), y = p.inside(l.s, l.t, -.06) && p.h(l.s, l.t)
      if (y === false || !hole.floor(x, z, y + .001, f, .001) || f.p !== p) continue
      const s = Math.hypot(f.gx, f.gz)
      if (s < .015) continue
      n.set(-f.gx, 1, -f.gz).normalize(); a.set(-f.gx / s, -s, -f.gz / s).normalize()
      const side = new Vector3().crossVectors(a, n), k = clamp(.45 + s * 2.4, .45, 1.35)
      q.setFromRotationMatrix(m.makeBasis(a, n, side)); m.compose(at.set(x, y + .014, z), q, one.set(k, k, k))
      this.arrows.setMatrixAt(i++, m)
    }
    this.many = i; this.arrows.instanceMatrix.needsUpdate = true
  }

  // list: which colour each one's ball has.
  players(list) {
    for (const b of this.balls) this.drop(b)
    this.balls = list.map(c => {
      const b = new Group(), g = new SphereGeometry(BALL, 24, 16), m = new Mesh(g, new MeshLambertMaterial({ color: COLORS[c], emissive: COLORS[c], emissiveIntensity: .18 })), o = new Mesh(g, this.ghostMat), ring = new Mesh(g, this.ringMat)
      m.castShadow = true
      // Two marks, or nobody would see it roll.
      for (const q of [-1, 1]) { const d = new Mesh(new CircleGeometry(.02, 12), new MeshBasicMaterial({ color: c ? '#fff' : '#3b4a57' })); d.position.z = q * BALL * .985; if (q < 0) d.rotation.y = Math.PI; m.add(d) }
      ring.scale.setScalar(1.32); b.add(m, o, ring); b.ball = m; b.ring = ring; b.last = new Vector3(); b.visible = false
      this.scene.add(b)
      return b
    })
  }
  put(i, x, y, z) {
    const b = this.balls[i]
    const dx = x - b.last.x, dz = z - b.last.z, d = Math.hypot(dx, dz)
    if (d > 1e-5 && d < 1) b.ball.quaternion.premultiply(new Quaternion().setFromAxisAngle(new Vector3(dz / d, 0, -dx / d), d / BALL))
    b.last.set(x, y, z); b.position.set(x, y, z)
  }
  line(pts) { this.pts = pts.slice(0, 90) }
  rows() {
    const m = new Matrix4(), { pts, path } = this, fat = this.fat ? 1.8 : 1
    this.dots.count = pts.length
    pts.forEach((p, i) => { const k = lerp(1.15, .5, i / pts.length) * fat; m.makeScale(k, k, k).setPosition(p[0], p[1], p[2]); this.dots.setMatrixAt(i, m) })
    this.dots.instanceMatrix.needsUpdate = true
    this.tail.count = path.length
    path.forEach((p, i) => { const k = 1.5 * (1 - i / 36); m.makeScale(k, k, k).setPosition(p[0], p[1], p[2]); this.tail.setMatrixAt(i, m) })
    this.tail.instanceMatrix.needsUpdate = true
  }

  size() { this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * this.sharp); this.r.setSize(innerWidth, innerHeight, false) }
  // Which part of the screen a camera fills.
  fit(at, rect) {
    const { w, h } = at.rect = rect, { cam } = at
    cam.aspect = w / h
    // On a tall screen one sees less to the sides, so there is more of it all.
    cam.fov = w > h ? 48 : clamp(2 * Math.atan(Math.tan(.42) * h / w) * 57.3, 48, 72)
    cam.updateProjectionMatrix()
  }

  // ---- the free camera: it starts where one looks from.
  roam(on) {
    const e = this.eye, dx = e.tx - e.x, dy = e.ty - e.y, dz = e.tz - e.z
    this.free = on ? { x: e.x, y: Math.max(e.y, this.now.low + .25), z: e.z, a: Math.atan2(dz, dx), p: Math.atan2(dy, Math.hypot(dx, dz)) } : null
  }
  turnFree(da, dp) { const f = this.free; f.a += da; f.p = clamp(f.p + dp, -1.45, 1.2) }
  // on: forwards, side: to the right, up. In units.
  moveFree(on, side, up) {
    const f = this.free, { size: s, low } = this.now, c = Math.cos(f.a), n = Math.sin(f.a), k = Math.cos(f.p)
    f.x = clamp(f.x + c * k * on - n * side, s.x1 - 9, s.x2 + 9); f.z = clamp(f.z + n * k * on + c * side, s.z1 - 9, s.z2 + 9); f.y = clamp(f.y + Math.sin(f.p) * on + up, low + .3, low + 28)
  }
  freed() { const f = this.free, k = Math.cos(f.p) * 3; return { x: f.x, y: f.y, z: f.z, tx: f.x + Math.cos(f.a) * k, ty: f.y + Math.sin(f.p) * 3, tz: f.z + Math.sin(f.a) * k } }

  // Where the camera wants to be. o: ball, aim, mode, dt.
  aimed(b, a) {
    // On a tall screen from higher up, and looking further on, or the floor is a thin strip there.
    const tall = clamp((1 / this.cam.aspect - 1) * .3, 0, .24), on = .7 + tall * 1.6, p = clamp(this.pitch + this.look.y + tall, .12, 1.4), d = (2.5 + p * .9) * this.zoom, y = a + this.look.x, c = Math.cos(p)
    return { x: b.x - Math.cos(y) * d * c, y: b.y + Math.sin(p) * d + .12, z: b.z - Math.sin(y) * d * c, tx: b.x + Math.cos(y) * on * c, ty: b.y + .12, tz: b.z + Math.sin(y) * on * c }
  }
  above(a) {
    const { size: s } = this.now, x = (s.x1 + s.x2) / 2, z = (s.z1 + s.z2) / 2, t = Math.tan(this.cam.fov / 114.6), across = Math.abs(Math.sin(a)) * (s.x2 - s.x1) + Math.abs(Math.cos(a)) * (s.z2 - s.z1), along = Math.abs(Math.cos(a)) * (s.x2 - s.x1) + Math.abs(Math.sin(a)) * (s.z2 - s.z1)
    const d = Math.max(along / 2 / t * .95, across / 2 / t / this.cam.aspect) * 1.12 + .8, p = 1.12
    return { x: x - Math.cos(a) * d * Math.cos(p), y: Math.sin(p) * d, z: z - Math.sin(a) * d * Math.cos(p), tx: x, ty: 0, tz: z }
  }
  go(want, dt, rate) {
    const k = rate ? soft(dt, rate) : 1, e = this.eye
    for (const i in e) e[i] += (want[i] - e[i]) * k
  }
  // The way in: from over the cup to behind the ball. u from 0 to 1.
  fly(u, b, a) {
    const { cup } = this.now, end = this.aimed(b, a), back = Math.atan2(b.z - cup.z, b.x - cup.x), k = ease(clamp((u - .18) / .82, 0, 1)), start = { x: cup.x - Math.cos(back) * 2.2, y: cup.y + 1.5, z: cup.z - Math.sin(back) * 2.2, tx: cup.x, ty: cup.y, tz: cup.z }, top = this.above(a)
    for (const i in this.eye) this.eye[i] = i[0] === 't' ? lerp(start[i], end[i], ease(k)) : (1 - k) ** 2 * start[i] + 2 * k * (1 - k) * (i === 'y' ? top.y * .9 : top[i]) + k * k * end[i]
  }

  // Whether something is between the eye and the ball: goes along the line of
  // sight and looks what is there.
  hidden(ball, clock) {
    const { eye, now } = this, y0 = Math.max(eye.y, now.low + .25), dx = ball.x - eye.x, dy = ball.y - y0, dz = ball.z - eye.z, l = Math.hypot(dx, dy, dz), n = Math.ceil(l / .045), moving = now.movers.flatMap(m => parts(m, clock).map(p => [...p]))
    const at = {}, was = new Map()
    for (let i = Math.max(1, Math.floor(n * .1)); i < n - 3; i++) {
      const x = eye.x + dx * i / n, y = y0 + dy * i / n, z = eye.z + dz * i / n
      if (now.taken(x, y, z, .03)) return true
      // Through a floor.
      for (const p of now.by(x, z).patches) { p.local(x, z, at); if (!p.inside(at.s, at.t)) { was.delete(p); continue } const over = y > p.h(at.s, at.t); if (was.has(p) && was.get(p) !== over) return true; was.set(p, over) }
      for (const [ax, ay, az, bx, by, bz, r] of moving) { const ex = bx - ax, ey = by - ay, ez = bz - az, q = ex * ex + ey * ey + ez * ez, u = q ? clamp(((x - ax) * ex + (y - ay) * ey + (z - az) * ez) / q, 0, 1) : 0; if (Math.hypot(x - ax - ex * u, y - ay - ey * u, z - az - ez * u) < r) return true }
      for (const k of now.tracks) for (let j = 0; j < k.pts.length; j += 2) { const p = k.pts[j]; if (Math.hypot(p[0] - x, p[1] - y, p[2] - z) < k.w) return true }
      for (const b of this.blocks) if (y > b.y0 && y < b.y1 && Math.hypot(x - b.x, z - b.z) < b.r) return true
    }
    return false
  }
  // panes: { at: a camera, ball: the one it must not lose, seen: which balls it shows }
  frame(t, clock, dt, panes) {
    const { now } = this, first = panes[0].at
    for (const { at: { cam, eye } } of panes) { cam.position.set(eye.x, Math.max(eye.y, now.low + .25), eye.z); cam.lookAt(eye.tx, eye.ty, eye.tz); cam.updateMatrixWorld() }
    now.movers.forEach((m, i) => {
      const g = this.movers[i]
      if (g.beast) {
        const p = parts(m, clock)[0], n = parts(m, clock + .02)[0], dx = n[0] - p[0], dz = n[2] - p[2], b = g.beast
        b.position.set((p[0] + p[3]) / 2, (p[1] + p[4]) / 2, (p[2] + p[5]) / 2)
        if (b.drives) { b.rotation.y = -m.a - Math.PI / 2; return }
        if (b.faces !== undefined) { b.rotation.set(Math.sin(clock * 7) * .07, b.faces, 0); return }
        if (b.runs) { b.rotation.y = -Math.atan2(dz, dx); return }
        if (b.rolls) { const l = Math.hypot(dx, dz); if (l > 1e-5) b.quaternion.premultiply(new Quaternion().setFromAxisAngle(new Vector3(dz / l, 0, -dx / l), l / .02 * dt / m.r)) }
        else { b.rotation.y += turn(b.rotation.y, -Math.atan2(dz, dx)) * soft(dt, 7); b.position.y += Math.abs(Math.sin(clock * 9)) * .012; b.rotation.x = Math.sin(clock * 9) * .09 }
        return
      }
      parts(m, clock).forEach((p, j) => {
        const r = g.rods[j]
        lay(r, [p[0], p[1], p[2]], [p[3], p[4], p[5]])
        // A sail always faces the way in.
        if (m.kind === 'mill') r.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(Math.cos(m.a), 0, Math.sin(m.a)), new Vector3(p[3] - p[0], p[4] - p[1], p[5] - p[2]).normalize(), new Vector3().crossVectors(new Vector3(Math.cos(m.a), 0, Math.sin(m.a)), new Vector3(p[3] - p[0], p[4] - p[1], p[5] - p[2]).normalize())))
        if (g.rope) lay(g.rope, [m.x, m.y, m.z], [p[0], p[1], p[2]])
      })
    })
    this.u.time.value = t
    now.at(clock)
    // A ball that lies on something that leans goes up and down with it.
    for (const g of this.rafts) { const p = g.patch, [x, y, z] = g.home; g.position.set(x + p.ox, y + p.oy, z + p.oz); if (p.tip || p.nod) g.quaternion.setFromAxisAngle(AXIS.set(Math.cos(p.a), 0, Math.sin(p.a)), -Math.atan(p.tip)) }
    // Shortly before it blows it simmers, so that one can see it come.
    for (const o of this.vents) { const { w, f } = o.pulse, v = Math.sin(w * clock + f), h = v > .55 ? .5 + .12 * Math.sin(clock * 30) : v > .1 && Math.cos(w * clock + f) > 0 ? .05 + .03 * Math.sin(clock * 40) : 0; o.visible = h > 0; o.scale.y = h || .01; o.position.y = o.y0 + h / 2 }
    for (const b of this.marks.bobs) { b.position.y = b.userData.y + Math.sin(t * .9 + b.position.x) * .05; b.rotation.z = Math.sin(t * .7 + b.position.z) * .05 }
    for (const s of this.marks.spins) s.rotation.x = t * .5
    for (const s of this.marks.turns) s.rotation.z = t * .1
    for (const c of this.cannons) if (c.kick > 0) { c.kick = Math.max(0, c.kick - dt * 2.5); c.cannon.position.x = -.12 - Math.sin(c.kick * Math.PI) * .14 }
    for (const o of this.tables) o.rotation.y = -clock * o.v
    for (const f of this.fans) f.rotation.x = t * 14
    for (const b of this.bridges) { const u = lifted(b.timed, clock); for (const h of b.halves) h.rotation.z = u * 1.15; b.light.color.set(u > .04 ? '#ff3b30' : lifted(b.timed, clock + 1.1) > .04 ? Math.sin(clock * 18) > 0 ? '#ffb020' : '#5a3c08' : '#3ddc5a') }
    for (const r of this.runs) r.list.forEach((m, i) => { const u = ((clock * r.v / (r.along * 2) + i / r.list.length) % 1 + 1) % 1; m.position.x = (u * 2 - 1) * (r.along - .08); m.position.y = r.y(m.position.x, i); const k = Math.min(1, u * 5, (1 - u) * 5); r.wind ? m.scale.setX(k) : m.scale.set(k, 1, 1) })
    for (const k of this.kicks) if (k.hit > 0) { k.hit = Math.max(0, k.hit - dt); const v = Math.sin(k.hit / .3 * Math.PI * 2.5) * k.hit; k.scale.set(1 + v, 1 - v * .8, 1 + v) }
    this.bitsMove(dt)
    // The flag goes up when a ball comes close.
    const near = this.balls.some((b, i) => panes.some(p => p.seen?.[i]) && Math.hypot(b.position.x - now.cup.x, b.position.z - now.cup.z) < .55), { cam } = first
    this.flag.position.y += ((near ? .5 : -.1) + now.cup.y - this.flag.position.y) * soft(dt, 7)
    this.flag.rotation.y = -Math.atan2(cam.position.z - now.cup.z, cam.position.x - now.cup.x) + 1.2
    const c = this.cloth.geometry.attributes.position
    for (let i = 0; i < c.count; i++) c.setZ(i, Math.sin(t * 5 - c.getX(i) * 14) * .03 * (c.getX(i) + .18) * 3)
    c.needsUpdate = true
    if (this.look2.glow) this.water.color.set(this.look2.water).multiplyScalar(.92 + Math.sin(t * 1.7) * .1)
    this.beam.position.set(now.cup.x, now.cup.y + 1.5, now.cup.z); this.beam.visible = !!this.mark
    this.r.shadowMap.needsUpdate = true
    const many = panes.length > 1
    this.r.setScissorTest(many)
    for (const p of panes) { this.at = p.at; this.pane(p, t, clock, dt, many) }
    this.at = first
  }
  pane({ at, ball, seen }, t, clock, dt, many) {
    const { eye, cam, now } = this, { x, y, w, h } = at.rect
    this.r.setViewport(x, innerHeight - y - h, w, h); this.r.setScissor(x, innerHeight - y - h, w, h)
    this.dome.position.copy(cam.position)
    // The window opens and closes quickly, but stays a moment, or it would flicker.
    if (ball) this.u.ball.value.set(ball.x, ball.y, ball.z); else this.u.ball.value.set(0, 999, 0)
    if (ball && !this.free && ball.state !== 'in' && !ball.pipe && this.hidden(ball, clock)) this.hides = .25; else this.hides = Math.max(0, this.hides - dt)
    this.open += ((this.hides > 0 ? 1 : 0) - this.open) * soft(dt, 14); this.u.open.value = this.open
    this.balls.forEach((b, i) => { b.visible = !!seen?.[i]; b.ring.visible = !!this.ring })
    this.rows()
    if (this.air) {
      const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), one = new Vector3(1, 1, 1), { fall, sway, flat, calm } = this.air.how
      for (let i = 0; i < this.air.count; i++) { const h = ((i * .618 - t * fall * (.6 + i % 5 * .15)) % 1 * 5 + 5) % 5; p.set(eye.tx + (i * 7.31 % 13) - 6.5 + Math.sin(t * (calm || 1) + i) * sway, now.low + (calm ? .3 + i % 9 * .22 + Math.sin(t * .6 + i) * .2 : h), eye.tz + (i * 3.77 % 13) - 6.5 + Math.cos(t * .8 * (calm || 1) + i) * sway); if (flat) q.setFromAxisAngle(AXIS.set(Math.sin(i), .4, Math.cos(i)).normalize(), t * 1.6 + i)
        // Right in front of the eye a drop would be as large as a tree.
        if (Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z) < 1.4) p.y = -99
        this.air.setMatrixAt(i, m.compose(p, q, one)) }
      this.air.instanceMatrix.needsUpdate = true
    }
    this.light(many)
    this.arrows.count = this.reads ? this.many : 0
    this.r.render(this.scene, cam)
  }
  // Fewer dots when the device cannot keep up.
  // how: 'auto', 'high' or 'low'.
  quality(how, shadows) {
    const s = how === 'low' ? .6 : 1
    if (how !== this.how || s !== this.sharp && how !== 'auto') { this.how = how; this.sharp = s; this.slow = 0; this.size() }
    this.sun.castShadow = shadows
  }
  pace(dt, auto) {
    if (!auto || dt > .25) return
    this.slow = lerp(this.slow, dt, .03)
    if (this.slow > .024 && this.sharp > .5) { this.sharp = Math.max(.5, this.sharp - .15); this.slow = .016; this.size() }
  }
  // Where on the screen something is.
  screen(x, y, z, at = this.at) { const v = new Vector3(x, y, z).project(at.cam), r = at.rect; return { front: v.z < 1, x: r.x + (v.x + 1) / 2 * r.w, y: r.y + (1 - v.y) / 2 * r.h } }
}
for (const k of OWN) Object.defineProperty(View.prototype, k, { get() { return this.at[k] }, set(v) { this.at[k] = v } })
