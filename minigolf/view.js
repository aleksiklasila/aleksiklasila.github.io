// The picture: light, the hole, the balls, and a camera that always shows what
// one needs next.
import { WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, HemisphereLight, DirectionalLight, MeshLambertMaterial, MeshBasicMaterial, Mesh, SphereGeometry, CylinderGeometry, PlaneGeometry, CircleGeometry, InstancedMesh, Matrix4, Quaternion, Vector3, Group, BufferGeometry, BufferAttribute, DoubleSide, BackSide, PCFShadowMap, SRGBColorSpace } from './lib/three.js'
import { BALL, TAU, clamp, lerp, turn } from './shared.js'
import { parts } from './field.js'
import { LOOKS, COLORS } from './looks.js'
import { course, mover, around, lay } from './mesh.js'

const ease = u => u * u * (3 - 2 * u)
const soft = (dt, rate) => 1 - Math.exp(-dt * rate)

export class View {
  constructor(canvas) {
    this.canvas = canvas
    const r = this.r = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    r.outputColorSpace = SRGBColorSpace
    r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap
    this.scene = new Scene(); this.cam = new PerspectiveCamera(50, 1, .05, 90)
    this.hemi = new HemisphereLight(); this.sun = new DirectionalLight(); this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0012; this.sun.shadow.normalBias = .03
    this.scene.add(this.hemi, this.sun, this.sun.target)
    // Shared by all materials: where the ball is that must not be hidden, and
    // which round holes are in the turf.
    this.u = { ball: { value: new Vector3(0, 999, 0) }, holes: { value: Array.from({ length: 4 }, () => new Vector3(0, -99, 0)) }, wide: { value: [0, 0, 0, 0] } }
    this.balls = []
    this.ghostMat = new MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .45, depthWrite: false }); this.ghostMat.depthFunc = 6
    // The line to aim by, and arrows that show how the ground slopes.
    this.dots = new InstancedMesh(new SphereGeometry(.017, 8, 6), new MeshBasicMaterial({ color: '#fff' }), 90); this.dots.count = 0; this.dots.frustumCulled = false
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array([-.07, 0, .04, .09, 0, 0, -.07, 0, -.04]), 3))
    this.arrows = new InstancedMesh(g, new MeshBasicMaterial({ color: '#fff', side: DoubleSide, transparent: true, opacity: .8, depthWrite: false }), 900); this.arrows.count = 0; this.arrows.frustumCulled = false
    this.scene.add(this.dots, this.arrows)
    this.eye = { x: 0, y: 3, z: 0, tx: 0, ty: 0, tz: 0 }
    this.yaw = 0; this.pitch = .4; this.zoom = 1; this.look = { x: 0, y: 0 }
    this.sharp = 1; this.slow = 0
  }

  material(o) {
    const { turf, sand, flat, ...more } = o, m = new MeshLambertMaterial({ vertexColors: !o.color, flatShading: !!flat, ...more }), { u } = this
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uBall: u.ball, uHoles: u.holes, uWide: u.wide })
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', `#include <project_vertex>
        vec4 at4 = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          at4 = instanceMatrix * at4;
        #endif
        vAt = (modelMatrix * at4).xyz;`)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vAt; uniform vec3 uBall; uniform vec3 uHoles[4]; uniform float uWide[4];`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 l = uBall - cameraPosition; float n = length(l); l /= n; float k = dot(vAt - cameraPosition, l);
          float off = length(vAt - cameraPosition - l * k);
          if (k < n - .16 && off < .42 && vAt.y > uBall.y + .12 && fract(dot(floor(gl_FragCoord.xy), vec2(.5, .25))) < (off < .3 ? .8 : .5)) discard;
          ${turf ? `for (int i = 0; i < 4; i++) if (distance(vAt.xz, uHoles[i].xz) < uWide[i] && abs(vAt.y - uHoles[i].y) < .12) discard;
          vec2 q = vAt.xz * 2.; float fade = clamp(1.4 - max(fwidth(q.x), fwidth(q.y)) * 3., 0., 1.);
          ${sand ? '' : 'diffuseColor.rgb *= 1. + (mod(floor(q.x) + floor(q.y), 2.) - .5) * .13 * fade;'}
          vec2 g = floor(vAt.xz * 90.); float grain = fract(sin(dot(g, vec2(12.9898, 78.233))) * 43758.5453);
          diffuseColor.rgb *= 1. + (grain - .5) * .12 * clamp(1.5 - fwidth(vAt.x) * 120., 0., 1.);` : ''}
        }`)
    }
    m.customProgramCacheKey = () => `${turf ? 't' : ''}${sand ? 's' : ''}`
    return m
  }

  // Everything of a hole, in place of the last one.
  hole(hole) {
    this.now = hole
    if (this.group) { this.scene.remove(this.group); this.group.traverse(o => { o.geometry?.dispose(); o.isInstancedMesh && o.dispose(); if (o.material && o.material !== this.ghostMat) o.material.dispose() }) }
    const look = LOOKS[hole.place], g = this.group = new Group(), mat = o => this.material(o), { size } = hole
    this.look2 = look
    ;[hole.cup, ...hole.pipes].forEach((c, i) => { this.u.holes.value[i].set(c.x, c.y, c.z); this.u.wide.value[i] = c.r })
    for (let i = 1 + hole.pipes.length; i < 4; i++) this.u.wide.value[i] = 0
    g.add(course(hole, mat))
    // How far a place is from the hole.
    const pts = []
    for (const p of hole.patches) if (p.kind === 'disc') pts.push([p.x, p.z, p.R]); else for (let s = 0; s <= p.L + .01; s += Math.min(.5, p.L)) pts.push([...p.world(s, 0), p.w / 2])
    for (const p of hole.pools) if (!p.inner) pts.push([p.x, p.z, Math.max(p.l, p.w) / 2])
    g.add(around(hole, mat, hole.low, (x, z) => pts.reduce((d, p) => Math.min(d, Math.hypot(x - p[0], z - p[1]) - p[2]), 1e9)))
    // Water, or what there is in its place.
    this.water = new (look.glow || look.deep ? MeshBasicMaterial : MeshLambertMaterial)({ color: look.water })
    for (const p of hole.pools) {
      const m = new Mesh(new PlaneGeometry(p.l, p.w), this.water)
      m.rotation.set(-Math.PI / 2, 0, -p.a); m.position.set(p.x, p.inner ? p.y : hole.low + .06, p.z); m.receiveShadow = true
      g.add(m)
      if (!p.inner) for (const [l, w, s, t] of [[p.l + .2, .1, 0, p.w / 2 + .05], [p.l + .2, .1, 0, -p.w / 2 - .05]]) { const r = new Mesh(new CylinderGeometry(.06, .06, l, 6), mat({ color: look.side })); r.position.set(p.x + Math.cos(p.a) * s - Math.sin(p.a) * t, hole.low + .07, p.z + Math.sin(p.a) * s + Math.cos(p.a) * t); r.rotation.set(0, -p.a, Math.PI / 2, 'YXZ'); g.add(r) }
    }
    this.movers = hole.movers.map(m => { const o = mover(m, look, mat); g.add(o); return o })
    // The flag.
    const f = this.flag = new Group(), pole = new Mesh(new CylinderGeometry(.011, .011, 1, 8), mat({ color: '#f4f1e8' })), cloth = this.cloth = new Mesh(new PlaneGeometry(.36, .2, 8, 1), new MeshBasicMaterial({ color: '#e8342f', side: DoubleSide }))
    pole.position.y = .5; pole.castShadow = true; cloth.position.set(.19, .88, 0); cloth.castShadow = true
    f.add(pole, cloth); f.position.set(hole.cup.x, hole.cup.y - .1, hole.cup.z); g.add(f)
    const tee = new Mesh(new CircleGeometry(.11, 24), new MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .4, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); tee.rotation.x = -Math.PI / 2; tee.position.set(hole.tee.x, hole.tee.y - BALL + .006, hole.tee.z); g.add(tee)
    // The sky, and what is in the air.
    const a = new Color(look.sky[0]), b = new Color(look.sky[1]), dome = new SphereGeometry(70, 24, 16), q = dome.attributes.position, c = new Float32Array(q.count * 3)
    for (let i = 0; i < q.count; i++) { const k = b.clone().lerp(a, clamp(q.getY(i) / 40, 0, 1) ** .7); c.set([k.r, k.g, k.b], i * 3) }
    dome.setAttribute('color', new BufferAttribute(c, 3))
    this.dome = new Mesh(dome, new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false })); this.dome.renderOrder = -1; g.add(this.dome)
    this.scene.background = b; this.scene.fog = new Fog(look.sky[1], 20, 60)
    this.air = null
    if (look.air) { this.air = new InstancedMesh(new SphereGeometry(.014, 5, 4), new MeshBasicMaterial({ color: look.air }), 220); this.air.frustumCulled = false; g.add(this.air) }
    this.hemi.color.set(look.sky2[0]); this.hemi.groundColor.set(look.sky2[1]); this.hemi.intensity = look.sky2[2]
    this.sun.color.set(look.sun[0]); this.sun.intensity = look.sun[1]
    const mx = (size.x1 + size.x2) / 2, mz = (size.z1 + size.z2) / 2, R = Math.hypot(size.x2 - size.x1, size.z2 - size.z1) / 2 + 2, s = this.sun.shadow.camera
    this.sun.target.position.set(mx, 0, mz); const d = new Vector3(...look.sun[2]).normalize().multiplyScalar(R + 8); this.sun.position.set(mx + d.x, d.y, mz + d.z)
    Object.assign(s, { left: -R, right: R, top: R, bottom: -R, near: 1, far: R * 2 + 12 }); s.updateProjectionMatrix()
    this.scene.add(g)
    this.arrowsFor(hole)
    this.trail?.clear()
  }

  arrowsFor(hole) {
    const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), n = new Vector3(), a = new Vector3(), one = new Vector3(), at = new Vector3(), f = {}
    let i = 0
    for (let x = hole.size.x1; x < hole.size.x2; x += .27) for (let z = hole.size.z1; z < hole.size.z2; z += .27) for (const p of hole.patches) {
      if (p.level || i >= 900) continue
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

  // colours: one ball for everyone.
  players(list) {
    for (const b of this.balls) this.scene.remove(b)
    this.balls = list.map(c => {
      const b = new Group(), g = new SphereGeometry(BALL, 24, 16), m = new Mesh(g, new MeshLambertMaterial({ color: COLORS[c], emissive: COLORS[c], emissiveIntensity: .18 })), o = new Mesh(g, this.ghostMat)
      m.castShadow = true
      // Two marks, or nobody would see it roll.
      for (const q of [-1, 1]) { const d = new Mesh(new CircleGeometry(.02, 12), new MeshBasicMaterial({ color: c ? '#fff' : '#3b4a57' })); d.position.z = q * BALL * .985; if (q < 0) d.rotation.y = Math.PI; m.add(d) }
      b.add(m, o); b.ball = m; b.last = new Vector3(); b.visible = false
      this.scene.add(b)
      return b
    })
  }
  put(i, x, y, z, show = true) {
    const b = this.balls[i]
    b.visible = show
    const dx = x - b.last.x, dz = z - b.last.z, d = Math.hypot(dx, dz)
    if (d > 1e-5 && d < 1) b.ball.quaternion.premultiply(new Quaternion().setFromAxisAngle(new Vector3(dz / d, 0, -dx / d), d / BALL))
    b.last.set(x, y, z); b.position.set(x, y, z)
  }
  line(pts) {
    const m = new Matrix4()
    this.dots.count = Math.min(90, pts.length)
    pts.slice(0, 90).forEach((p, i) => { const k = lerp(1.15, .5, i / pts.length); m.makeScale(k, k, k).setPosition(p[0], p[1], p[2]); this.dots.setMatrixAt(i, m) })
    this.dots.instanceMatrix.needsUpdate = true
  }

  size() {
    const w = innerWidth, h = innerHeight
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * this.sharp); this.r.setSize(w, h, false)
    this.cam.aspect = w / h
    // On a tall screen one sees less to the sides, so there is more of it all.
    this.cam.fov = w > h ? 48 : clamp(2 * Math.atan(Math.tan(.42) * h / w) * 57.3, 48, 72)
    this.cam.updateProjectionMatrix()
  }

  // Where the camera wants to be. o: ball, aim, mode, dt.
  aimed(b, a) {
    const p = clamp(this.pitch + this.look.y, .12, 1.4), d = (2.5 + p * .9) * this.zoom, y = a + this.look.x, c = Math.cos(p)
    return { x: b.x - Math.cos(y) * d * c, y: b.y + Math.sin(p) * d + .12, z: b.z - Math.sin(y) * d * c, tx: b.x + Math.cos(y) * .7 * c, ty: b.y + .12, tz: b.z + Math.sin(y) * .7 * c }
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

  frame(t, clock, dt, ball) {
    const { eye, cam, now } = this
    cam.position.set(eye.x, Math.max(eye.y, now.low + .25), eye.z); cam.lookAt(eye.tx, eye.ty, eye.tz)
    this.dome.position.copy(cam.position)
    if (ball) this.u.ball.value.set(ball.x, ball.y, ball.z)
    now.movers.forEach((m, i) => {
      const g = this.movers[i]
      parts(m, clock).forEach((p, j) => {
        const r = g.rods[j]
        lay(r, [p[0], p[1], p[2]], [p[3], p[4], p[5]])
        // A sail always faces the way in.
        if (m.kind === 'mill') r.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(Math.cos(m.a), 0, Math.sin(m.a)), new Vector3(p[3] - p[0], p[4] - p[1], p[5] - p[2]).normalize(), new Vector3().crossVectors(new Vector3(Math.cos(m.a), 0, Math.sin(m.a)), new Vector3(p[3] - p[0], p[4] - p[1], p[5] - p[2]).normalize())))
        if (g.rope) lay(g.rope, [m.x, m.y, m.z], [p[0], p[1], p[2]])
      })
    })
    // The flag goes up when a ball comes close.
    const near = this.balls.some(b => b.visible && Math.hypot(b.position.x - now.cup.x, b.position.z - now.cup.z) < .55)
    this.flag.position.y += ((near ? .5 : -.1) + now.cup.y - this.flag.position.y) * soft(dt, 7)
    this.flag.rotation.y = -Math.atan2(cam.position.z - now.cup.z, cam.position.x - now.cup.x) + 1.2
    const c = this.cloth.geometry.attributes.position
    for (let i = 0; i < c.count; i++) c.setZ(i, Math.sin(t * 5 - c.getX(i) * 14) * .03 * (c.getX(i) + .18) * 3)
    c.needsUpdate = true
    if (this.look2.glow) this.water.color.set(this.look2.water).multiplyScalar(.92 + Math.sin(t * 1.7) * .1)
    if (this.air) {
      const m = new Matrix4(), rise = this.look2.glow ? .35 : -.45
      for (let i = 0; i < 220; i++) { const h = ((i * .618 + t * rise * (.6 + i % 5 * .15)) % 1 * 5 + 5) % 5; m.setPosition(eye.tx + (i * 7.31 % 13) - 6.5 + Math.sin(t + i) * .3, now.low + h, eye.tz + (i * 3.77 % 13) - 6.5 + Math.cos(t * .8 + i) * .3); this.air.setMatrixAt(i, m) }
      this.air.instanceMatrix.needsUpdate = true
    }
    this.arrows.count = this.reads ? this.many : 0
    this.r.render(this.scene, cam)
  }
  // Fewer dots when the device cannot keep up.
  pace(dt, auto) {
    if (!auto || dt > .25) return
    this.slow = lerp(this.slow, dt, .03)
    if (this.slow > .024 && this.sharp > .5) { this.sharp = Math.max(.5, this.sharp - .15); this.slow = .016; this.size() }
  }
  // Where on the screen something is.
  screen(x, y, z) { const v = new Vector3(x, y, z).project(this.cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight } }
}
