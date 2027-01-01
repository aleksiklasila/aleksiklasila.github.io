// What one sees. Takes a Field and draws it, and changes nothing in it.
import { twist } from './script.js'
import { Scene, PerspectiveCamera, WebGLRenderer, BufferGeometry, BufferAttribute, Mesh, MeshLambertMaterial, MeshBasicMaterial, ShaderMaterial, DirectionalLight, HemisphereLight, Group, Color, Vector3, Fog, PlaneGeometry, SphereGeometry, BoxGeometry, Sprite, SpriteMaterial, BackSide, PCFShadowMap, WebGLRenderTarget, RepeatWrapping, AdditiveBlending, CylinderGeometry } from './lib/three.js'
import { WEAPONS } from './weapons.js'
import { World } from './physics.js'
import { shapes } from './mesh.js'
import { cull, parts } from './cull.js'
import { Light, ROW } from './light.js'
import { mood, dark } from './mood.js'
import { materials, sign, label, blob, threads } from './textures.js'
import { melt } from './models.js'
import { gunMesh } from './guns.js'
import { Soldier, muster, enlist } from './soldier.js'
import { sleeves } from './arms.js'
import { BONES } from './body.js'
import { Marks } from './marks.js'
import { Back } from './back.js'
import { Undead, ready, infected } from './undead.js'
import { Beast, beast, breed } from './beasts.js'
import { formOf } from './zeds.js'
import { Eyes } from './eyes.js'
import { shut, hot, goes } from './stage.js'
import { Cam } from './cam.js'
import { Pace } from './pace.js'
import { Fx } from './fx.js'
import { Ink, lined, LIVES, MURK } from './ink.js'
import { dice, clamp, lerp, ahead, TEAMS } from './shared.js'

const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`
const SKY = `
uniform vec3 sun, skyLow, skyTop, glow;
vec3 sky(vec3 d) { float h = max(d.y, 0.); vec3 c = mix(skyLow, skyTop, sqrt(h)); float s = max(dot(d, sun), 0.);
  c += glow * (pow(s, 6.) * .16 + pow(s, 60.) * .3); return c; }`
// How many can have a dark spot under their feet.
const SHADES = 44
// Packs that are for one thing only.
// How long the fallen are there, and how fast they go.
const LIES = .65, FADES = .22
const PACK = { heal: ['#b23a34', '#ff6a5a'], few: ['#5c6b3c', '#a4e05a'], all: ['#c98a2a', '#ffb84d'] }

// What one sees where one of them comes out: earth, or dust where it lands.
function fxOf(fx, d, dt, map, sea) {
  if (sea > d.y - .1) { if (Math.random() < dt * 26) fx.ripple(d.x + Math.random() - .5, sea, d.z + Math.random() - .5); return }
  const rnd = (a, b) => a + Math.random() * (b - a), v = rnd(.16, .3), wet = map.site === 'ferry'
  if (d.how === 'rise' && Math.random() < dt * 40) {
    for (let i = 0; i < 2; i++) fx.dot({ x: d.x + rnd(-.45, .45), y: d.y + .05, z: d.z + rnd(-.45, .45), vx: rnd(-1.4, 1.4), vy: rnd(1.4, 4), vz: rnd(-1.4, 1.4), r: v, g: v * (wet ? 1.3 : .8), b: v * (wet ? 1.5 : .62), size: rnd(.03, .09), life: rnd(.4, .8), fall: 11 })
    if (Math.random() < .4) fx.dot({ x: d.x + rnd(-.5, .5), y: d.y + .1, z: d.z + rnd(-.5, .5), vy: rnd(.2, .7), r: .34, g: .3, b: .26, a: .5, size: rnd(.25, .5), grow: .7, life: rnd(.7, 1.4), drag: 1 })
  }
  if (d.how === 'drop' && d.t >= d.d && !d.hit) { d.hit = true; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; fx.dot({ x: d.x, y: d.y + .08, z: d.z, vx: Math.cos(a) * 3, vy: rnd(.1, .6), vz: Math.sin(a) * 3, r: .4, g: .38, b: .36, a: .5, size: .2, grow: .9, life: rnd(.4, .8), drag: 3.5 }) } }
}

export class View {
  // smooth: with smooth edges, which cost a third of the time where there is no
  // real graphics chip.
  constructor(canvas, smooth = true) {
    this.smooth = smooth
    this.take(canvas)
    this.back = new Back({ isLost: () => this.renderer.getContext().isContextLost(), renew: () => this.renew(), back: () => this.again() })
    // Drawn by the processor alone.
    this.weak = /swiftshader|basic render|llvmpipe|software|warp/i.test(this.about.name)
    this.scene = new Scene()
    this.scene.fog = new Fog('#ffffff', 60, 420)
    this.cams = []
    this.wide = false
    this.ratio = 1
    this.scale = 1
    this.pace = new Pace()
    this.pixels = 0
    this.stale = true
    this.fov = 80
    this.people = new Map()
    this.marks = new Marks(this)
    this.packs = new Map()
    this.balls = new Map()
    this.v = new Vector3()
    this.time = 0
  }

  // Draws on this canvas from now on.
  take(canvas) {
    // Nothing shines through the picture, so the browser need not mix it with the
    // page behind it.
    const context = canvas.getContext('webgl2', { alpha: false, depth: true, stencil: false, antialias: this.smooth, powerPreference: 'high-performance' })
    const r = new WebGLRenderer(context ? { canvas, context } : { canvas, antialias: this.smooth })
    r.toneMapping = 5 // Our own, see ink.js.
    r.shadowMap.enabled = true
    r.shadowMap.type = PCFShadowMap
    r.shadowMap.autoUpdate = false
    r.autoClear = false
    r.debug.checkShaderErrors = false
    this.canvas = canvas
    this.renderer = r
    // After the renderer, which wants to know it first.
    canvas.addEventListener('webglcontextlost', () => { if (canvas === this.canvas) this.back.gone(performance.now()) })
    canvas.addEventListener('webglcontextrestored', () => { if (canvas === this.canvas) this.back.came() })
  }
  // The old one stays without a picture: another one in its place.
  renew() {
    const old = this.canvas, gone = this.renderer, c = old.cloneNode()
    // What was too much once does not have to be that much again.
    this.smooth = false
    try { this.take(c) } catch { return false }
    old.replaceWith(c)
    gone.dispose()
    return true
  }
  // There is a chip again, and it has nothing of what it had.
  again() {
    this.clock = this.query = undefined
    this.stale = true
    if (!this.map) return
    this.light.use(this.renderer)
    this.loading = this.raise(this.map).catch(e => console.error(e))
  }

  // The map once without colors, a bit further away: then the costly surfaces are
  // only worked out where they are seen.
  depths(group) {
    let n = 0, m = 0, a = 0, b = 0
    // What may go away in the middle of a match is not in it.
    const still = group.children.filter(m => m.userData.gate === undefined)
    for (const { geometry: g } of still) { n += g.attributes.position.count; m += g.index.count }
    const pos = new Float32Array(n * 3), idx = new Uint32Array(m), g = new BufferGeometry()
    for (const { geometry: q } of still) {
      const l = q.index.array
      pos.set(q.attributes.position.array, a * 3)
      for (let i = 0; i < l.length; i++) idx[b + i] = l[i] + a
      a += q.attributes.position.count; b += l.length
    }
    g.setAttribute('position', new BufferAttribute(pos, 3)); const p = parts({ pos, idx }); g.setIndex(new BufferAttribute(new Uint32Array(p.idx), 1))
    const d = new Mesh(g, this.nothing ??= new MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }))
    d.renderOrder = -10
    cull(d, p.list)
    d.frustumCulled = false
    return d
  }

  // Everything that comes up in a match is made ready before, or the first shot
  // and the first grenade would stop the picture for a moment.
  async warm() {
    this.packLooks()
    const g = this.kept = new Group(), shape = new BoxGeometry(.01, .01, .01), one = m => new Mesh(shape, m)
    const s = new Soldier({ id: 0, team: 1, look: 0 }, this.cloth())
    g.add(s.body, one(this.packLook), one(this.packMark), one(this.bigLook), one(this.ballLook), one(this.blob), one(this.ringLook), new Sprite(this.tag(label('.', '#ffffff'))), one(this.halo))
    this.scene.add(g)
    const c = this.cams[0], near = [gunMesh('mako', c.ink ??= this.ink.hands()), one(this.ink.handLine())]
    g.add(new Mesh(s.body.geometry, this.ink.line(s.skin.userData, BONES)))
    c.own.add(...near)
    c.flash.visible = true
    c.hands.add(c.flash, c.dot)
    try { await Promise.all([this.renderer.compileAsync(this.scene, c.camera), this.renderer.compileAsync(c.own, c.ownCamera)]) } catch { }
    // Stays, so that nothing of it is thrown away between two matches.
    g.visible = false
    c.own.remove(...near)
    c.hands.remove(c.flash, c.dot)
    c.flash.visible = false
  }

  // What stays the same for all maps.
  setup() {
    const scene = this.scene
    this.texture = materials()
    this.light = new Light(this.renderer)
    const v = x => ({ value: x })
    this.air = { sun: v(new Vector3(0, 1, 0)), skyLow: v(new Color()), skyTop: v(new Color()), glow: v(new Color()), haze: v(new Color()), wet: v(0), lamps: v(1), lit: v(null), has: v(0), t: v(0), over: v(null), box: v(new Vector3(1, 1, 0)), cloud: v(.5) }
    this.sun = new DirectionalLight('#ffffff', 3)
    this.sun.castShadow = true
    const t = this.sun.shadow, size = Math.min(this.renderer.capabilities.maxTextureSize, matchMedia('(pointer: coarse)').matches ? 2048 : 4096)
    t.mapSize.set(size, size)
    t.bias = -.0006
    t.normalBias = .06
    this.dome_ = new HemisphereLight('#ffffff', '#888888', 3)
    scene.add(this.sun, this.sun.target, this.dome_)
    this.air.grain = threads()
    this.ink = new Ink(this.air)
    this.slim(this.slim_)
    this.heavens()
    this.sea()
    this.falling()
    this.fx = new Fx(scene)
    this.blob = new MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
    this.halo = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { map: { value: this.softMap() }, ink: { value: new Color('#ffe2ae') } },
      vertexShader: 'attribute vec2 corner; varying vec2 at; void main() { at = corner * .5 + .5; vec4 p = modelViewMatrix * vec4(position, 1.); p.xy += corner * .75; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform sampler2D map; uniform vec3 ink; varying vec2 at; void main() { vec4 c = texture2D(map, at); gl_FragColor = vec4(c.rgb * ink, c.a * .32); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' })
    this.shades()
    this.eyes = new Eyes(this.softMap()); scene.add(this.eyes.mesh)
  }

  get camera() { return this.cams[0].camera }

  // The dark spots under all feet, as one mesh.
  shades() {
    const n = SHADES, g = new BufferGeometry(), uv = new Float32Array(n * 8), idx = []
    for (let i = 0; i < n; i++) { uv.set([0, 1, 1, 1, 1, 0, 0, 0], i * 8); idx.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2) }
    g.setAttribute('position', new BufferAttribute(new Float32Array(n * 12), 3)); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setIndex(idx)
    this.feet = new Mesh(g, this.blob)
    this.feet.frustumCulled = false
    this.scene.add(this.feet)
  }

  // Puts up another map. Can be done again and again.
  async load(map) {
    if (this.map === map) return this.loading
    if (!this.ink) { this.setup(); this.seat([]) }
    this.map = map
    return this.loading = this.raise(map)
  }
  async raise(map) {
    this.digs = []
    const turn = this.turn = (this.turn || 0) + 1
    const world = this.world = map.world ??= new World(map), all = shapes(map, world), scene = this.scene, air = this.air
    const first = !this.stage
    if (this.stage) { scene.remove(this.stage); this.stage.traverse(m => { m.geometry?.dispose(); if (m.userData.own) { m.material.map?.dispose(); m.material.dispose() } }) }
    this.baked?.target.dispose(); this.baked?.high.dispose(); this.baked?.roof.dispose()
    this.baked = null
    air.lit.value = air.over.value = null
    air.has.value = 0
    this.fx.clear()
    const keys = Object.keys(all).sort(), group = this.solid = new Group(), stage = this.stage = new Group()
    let at = 0
    for (const k of keys) {
      const s = all[k], g = new BufferGeometry()
      g.setAttribute('position', new BufferAttribute(new Float32Array(s.pos), 3))
      g.setAttribute('normal', new BufferAttribute(new Float32Array(s.nor), 3))
      g.setAttribute('uv', new BufferAttribute(new Float32Array(s.uv), 2))
      g.setAttribute('color', new BufferAttribute(new Float32Array(s.col), 3))
      g.setAttribute('rim', new BufferAttribute(new Float32Array(s.rim), 4))
      // Its place in the texture with the light.
      const id = new Float32Array(s.n); for (let i = 0; i < s.n; i++) id[i] = at + i
      g.setAttribute('id', new BufferAttribute(id, 1))
      at += s.n
      const { idx, list } = parts(s)
      g.setIndex(idx)
      const [kind, gate] = k.split('#'), m = new Mesh(g, kind === 'glow' ? this.bright ??= new MeshBasicMaterial({ color: '#fff3d2', toneMapped: false, vertexColors: true }) : this.ink.surface(kind, this.texture[kind], SKY))
      m.name = k
      cull(m, list)
      m.receiveShadow = kind !== 'glow'
      m.castShadow = m.receiveShadow && gate === undefined
      if (gate !== undefined) m.userData.gate = +gate
      group.add(m)
    }
    stage.add(group, this.depths(group))
    scene.add(stage)
    this.weather(map)
    this.details(map)
    this.sheet.position.y = map.sea
    this.sheet.visible = !map.inside && !map.dry
    this.gated = (map.gates || []).map(g => ({ g, on: shut(g, 1, 99), list: group.children.filter(m => m.userData.gate === g.id) }))
    for (const o of this.gated) this.swing(o)
    this.doors = (map.doors || []).map(d => ({ d, list: group.children.filter(m => m.userData.gate === d.id) }))
    if (map.foes) { ready(map); breed([...map.cast.pests, ...map.foes, ...map.foes.includes('brood') ? ['crawler'] : [], map.cast.boss]) }
    if (first) { await this.warm(); enlist(); sleeves() }
    const mine = await this.light.bake(group, keys.map(k => all[k]), map, () => this.turn === turn && !this.back.lost)
    if (!mine) return
    if (this.turn !== turn) { mine.target.dispose(); mine.high.dispose(); mine.roof.dispose(); return }
    this.baked = mine
    air.lit.value = mine.texture; air.has.value = 1; air.over.value = mine.roof; air.box.value.set(map.long + 8, map.wide + 8, 1)
    this.renderer.shadowMap.needsUpdate = true
  }

  // Shows a gate, or not. Fire is there when it is hot, all else when it is shut.
  swing(o) { for (const m of o.list) m.visible = o.g.trap ? !o.on : !!o.on }
  // What changes on the map while it is played: see stage.js.
  changes(f) {
    for (const o of this.doors || []) {
      const y = o.d.open * o.d.h
      if (o.y !== y) { o.y = y; for (const m of o.list) m.position.y = y; if (o.d.starts) this.onGate?.({ boxes: o.d.boxes.map(b => b[0]) }, true) }
    }
    const s = f?.stage
    for (const o of this.gated || []) {
      const h = o.g.trap
      if (s && h?.axis) { const at = goes(h, s.t); if (at !== null) for (const m of o.list) m.position[h.axis] = at - h.mid }
      else if (s && h?.as === 'steam' && hot(h, s.n, s.t + 1)) this.fx.steam(h, hot(h, s.n, s.t))
      // Sparks before the fire, for who looks where they walk.
      else if (s && h && !h.as && (hot(o.g.trap, s.n, s.t) || hot(o.g.trap, s.n, s.t + .8))) this.fx.fire(o.g.trap, hot(o.g.trap, s.n, s.t))
      const on = s ? s.state[o.g.id] : shut(o.g, 1, 99)
      if (!!on === !!o.on) continue
      o.on = on
      this.swing(o)
      if (!s || s.t > 60 && !o.g.trap) continue
      if (!o.g.trap) for (const b of o.g.boxes) for (let i = 0; i < 16; i++) { const v = .25 + Math.random() * .2, r = (p, q) => p + Math.random() * (q - p); this.fx.dot({ x: r(b.x1, b.x2), y: r(b.y1, Math.min(b.y2, b.y1 + 3)), z: r(b.z1, b.z2), vx: r(-1.6, 1.6), vy: r(-.4, 1.6), vz: r(-1.6, 1.6), r: v, g: v * .95, b: v * .88, a: .6, size: r(.3, .7), grow: .9, life: r(.6, 1.6), drag: 1.6 }) }
      this.onGate?.(o.g, on)
    }
    if (this.map.flood) this.sheet.position.y = s ? s.water : this.map.flood[0][1]
  }

  weather(map) {
    const m = this.mood = mood(map), a = this.air, s = this.sun
    a.sun.value.set(...m.sun).normalize()
    a.skyLow.value.setRGB(...m.low); a.skyTop.value.setRGB(...m.top); a.haze.value.set(m.haze)
    a.glow.value.set(m.glow).multiplyScalar(Math.min(1, m.power / 3.5))
    this.eyes.look.uniforms.much.value = dark(m)
    a.wet.value = m.wet; a.lamps.value = m.lamps; a.cloud.value = m.clouds
    Object.assign(this.scene.fog, { near: m.far[0], far: m.far[1] })
    // Mist has a color of its own, a little of the sky.
    this.murkInk = new Color(m.haze); if (map.murk) this.murkInk.lerp(new Color(m.above).multiplyScalar(.09), .55)
    this.scene.fog.color.copy(this.murkInk); this.fogInk = this.scene.fog.color
    // What is drawn by ink.js takes it as it is on the screen.
    if (map.murk) for (const c of ['r', 'g', 'b']) this.fogInk[c] = this.fogInk[c] < .0031 ? this.fogInk[c] * 12.92 : 1.055 * this.fogInk[c] ** .4167 - .055
    this.fogInk = this.fogInk.clone()
    s.color.set(m.glow); s.intensity = m.power
    s.position.copy(a.sun.value).multiplyScalar(130)
    this.dome_.color.set(m.above); this.dome_.groundColor.set(m.below); this.dome_.intensity = m.fill
    this.ink.lights.lampInk.value.setRGB(...m.lampInk || [1, .82, .58]); this.halo.uniforms.ink.value.setRGB(...m.lampInk || [1, .76, .42])
    this.ink.torch.torchInk.value.setRGB(1, .93, .78).multiplyScalar(m.torch || 0)
    for (const c of this.cams) c.weather(m)
    // The shadows get as sharp as the map allows.
    const cam = s.shadow.camera, v = this.v
    s.updateMatrixWorld(); s.target.updateMatrixWorld()
    cam.position.copy(s.position); cam.lookAt(0, 0, 0); cam.updateMatrixWorld()
    const b = [1e9, 1e9, -1e9, -1e9]
    for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [map.levels[0], 8]) { v.set(x * (map.long + 2), y, z * (map.wide + 1)).applyMatrix4(cam.matrixWorldInverse); b[0] = Math.min(b[0], v.x); b[1] = Math.min(b[1], v.y); b[2] = Math.max(b[2], v.x); b[3] = Math.max(b[3], v.y) }
    Object.assign(cam, { left: b[0], bottom: b[1], right: b[2], top: b[3], near: 10, far: 260 })
    cam.updateProjectionMatrix()
    this.renderer.shadowMap.needsUpdate = true
    this.lit_ = true
    this.paint()
    this.drops.visible = !!m.fall
    const drop = this.drops.material.uniforms, white = m.fall === 'snow'
    drop.snow.value = white ? 1 : 0; drop.go.value.set(...m.wind || (white ? [.9, -1.7, .5] : [1.4, -17, .8])); drop.ink.value.set(m.flecks || '#ffffff')
  }

  softMap() {
    const c = document.createElement('canvas'), g = c.getContext('2d'), t = blob()
    c.width = c.height = 64
    const f = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    for (const [a, c] of [[0, 'ff'], [.13, 'ff'], [.16, '80'], [.34, '60'], [.37, '34'], [.64, '26'], [.67, '12'], [.96, '0c'], [1, '00']]) f.addColorStop(a, '#ffffff' + c)
    g.fillStyle = f; g.fillRect(0, 0, 64, 64)
    t.image = c
    return t
  }

  glowMap() {
    const c = document.createElement('canvas'), g = c.getContext('2d'), b = blob()
    c.width = c.height = 128
    g.translate(64, 64)
    for (const [far, near, ink] of [[62, 20, '#ff7a18'], [46, 15, '#ffc23a'], [28, 11, '#fffbe6']]) { g.fillStyle = ink; g.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832, d = i % 2 ? near : far * (i % 4 ? .72 : 1); g.lineTo(Math.cos(a) * d, Math.sin(a) * d) } g.fill() }
    b.image = c
    return b
  }

  // slim: fewer corners and lines on whoever is further away, for devices that
  // cannot keep up. Can change in a match.
  slim(yes) { this.slim_ = yes; if (this.ink) this.ink.shade.shadeBy.value = yes ? 0 : 1.1 / this.sun.shadow.mapSize.x }

  heavens() {
    // Painted once for each map with all its clouds, then it is only a picture.
    const target = new WebGLRenderTarget(2048, 512, { depthBuffer: false }), scene = new Scene(), cam = new PerspectiveCamera(), { sun, skyLow, skyTop, glow, cloud } = this.air
    target.texture.wrapS = RepeatWrapping
    const mat = new ShaderMaterial({ uniforms: { sun, skyLow, skyTop, glow, cloud }, vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `precision highp float; varying vec2 at; uniform float cloud; ${NOISE} ${SKY}
      float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 6; i++) { v += a * noise(p); p = p * 2.03 + 17.; a *= .5; } return v; }
      void main() { float a = at.x * 6.28318, h = at.y * at.y * 1.5708; vec3 d = vec3(sin(a) * cos(h), sin(h), cos(a) * cos(h)); vec3 c = sky(d);
        vec2 p = d.xz / (d.y + .16) * 1.5; float n = fbm(p + fbm(p * .7) * .8), k = (smoothstep(cloud + .06, cloud + .09, n) * .55 + smoothstep(cloud + .17, cloud + .2, n) * .45) * smoothstep(.0, .14, d.y), m = fbm(p + sun.xz * .35), lit = smoothstep(.74, .71, m) * .35 + smoothstep(.62, .59, m) * .35 + smoothstep(.5, .47, m) * .3;
        vec3 cloud = mix(mix(skyLow, skyTop, .45) * .82, mix(skyLow, vec3(min(1., skyLow.g * 1.9 + .06)), .55) * (.6 + .5 * glow), lit); c = mix(c, cloud, k * .85);
        float s = dot(d, sun); c += glow * smoothstep(.9994, .9998, s) * 2.4 * (1. - k); gl_FragColor = sRGBTransferOETF(vec4(clamp(c, 0., 1.), 1.)); }` })
    const quad = new Mesh(new PlaneGeometry(2, 2), mat)
    quad.frustumCulled = false
    scene.add(quad)
    this.paint = () => {
    const tone = this.renderer.toneMapping
    this.renderer.toneMapping = 0
    this.renderer.setRenderTarget(target)
    this.renderer.render(scene, cam)
    this.renderer.setRenderTarget(null)
    this.renderer.toneMapping = tone
    }
    this.skyMap = target.texture
    const dome = this.dome = new Mesh(new SphereGeometry(1100, 48, 24), new ShaderMaterial({ side: BackSide, depthWrite: false, uniforms: { map: { value: target.texture }, fogInk: this.ink.fog.fogInk, fogAt: this.ink.fog.fogAt, murkAt: this.ink.fog.murkAt },
      vertexShader: 'varying vec2 at; void main() { at = vec2(uv.x + .75, uv.y * 2. - 1.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 at; uniform sampler2D map; uniform vec3 fogInk, fogAt; uniform vec4 murkAt; void main() { gl_FragColor = vec4(textureLod(map, vec2(at.x, sqrt(max(at.y, 0.))), 0.).rgb, 1.);
        // It goes into the mist low down, and all of it where the mist is thick.
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogInk, murkAt.w * max(1. - smoothstep(0., .3, at.y), clamp(1.05 - fogAt.y / 100., .2, .8))); }` }))
    // Last of what is not transparent: most of it is behind the map.
    dome.renderOrder = 3
    dome.frustumCulled = false
    this.scene.add(dome)
  }

  sea() {
    const water = new ShaderMaterial({ uniforms: { ...this.air, ...this.ink.fog, pools: { value: this.ink.pools }, gloom: this.gloom = { value: 1 } },
      vertexShader: 'varying vec3 p; void main() { vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `precision highp float; varying vec3 p; uniform float t, gloom; uniform vec3 haze, fogInk, fogAt; uniform sampler2D pools; ${MURK} float noise(vec2 p) { return texture2D(pools, p * .03125).g; } ${SKY}
      float wave(vec2 q) { return noise(q * .16 + t * vec2(.22, .13)) * 1.7 + noise(q * .43 - t * vec2(.2, .34)) * .8 + noise(q * 1.25 + t * vec2(.5, -.3)) * .3; }
      void main() { vec3 v = cameraPosition - p; float far = length(v); v /= far; vec2 q = p.xz; float e = .25 + far * .006, h = wave(q);
        vec3 n = normalize(vec3((h - wave(q + vec2(e, 0.))) / e, 1.5 + far * .012, (h - wave(q + vec2(0., e))) / e));
        float f = .03 + .97 * pow(1. - max(dot(n, v), 0.), 5.); vec3 r = reflect(-v, n); r.y = abs(r.y);
        vec3 deep = mix(vec3(.012, .085, .12), vec3(.03, .20, .23), smoothstep(1., 2.3, h)); deep *= .35 + skyLow; vec3 c = mix(deep, sky(r) * .85, clamp(f, 0., .85));
        c += glow * pow(max(dot(r, sun), 0.), 220.) * 2.4; c = mix(c, vec3(.75, .84, .86), smoothstep(2.12, 2.6, h) * .4 * smoothstep(220., 20., far));
        c = mix(c, haze, smoothstep(120., 900., far)); gl_FragColor = vec4(c * gloom, 1.); \n#include <colorspace_fragment>\n
        // Where there is mist the sea goes into it, like all else.
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogInk, murkAt.w * max(smoothstep(fogAt.x, fogAt.y, far), murk(p))); }` })
    const m = new Mesh(new PlaneGeometry(2400, 2400), water)
    m.rotation.x = -Math.PI / 2
    m.renderOrder = 2
    this.sheet = m
    this.scene.add(m)
  }

  // Rain or snow, around the eye. The chip moves it, and lets none of it through
  // a roof, by the picture of the map from above.
  falling() {
    const n = 1500, g = new BufferGeometry(), p = new Float32Array(n * 12), c = new Float32Array(n * 8), idx = []
    for (let i = 0; i < n; i++) { const o = [Math.random(), Math.random(), Math.random()]; for (let k = 0; k < 4; k++) p.set(o, (i * 4 + k) * 3); c.set([-1, 0, 1, 0, 1, 1, -1, 1], i * 8); idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3) }
    g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('corner', new BufferAttribute(c, 2)); g.setIndex(idx)
    const { t, over, box, has, haze } = this.air
    const m = this.drops = new Mesh(g, new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t, over, box, has, haze, snow: { value: 0 }, go: { value: new Vector3() }, ink: { value: new Color() } },
      vertexShader: `attribute vec2 corner; uniform float t, snow, has; uniform highp sampler2D over; uniform vec3 box, go; varying float a; varying vec2 at;
        void main() { vec3 size = snow > .5 ? vec3(26., 16., 26.) : vec3(24., 18., 24.), s = position * size; float f = .8 + fract(position.x * 91.) * .4;
          vec3 p = s + go * t * f; if (snow > .5) p.xz += sin(t * 1.3 + position.y * 40.) * .35; p = cameraPosition + mod(p - cameraPosition, size) - size * .5;
          vec2 u = p.xz / box.xy; float roof = has > .5 && max(abs(u.x), abs(u.y)) < 1. ? 59. - textureLod(over, vec2(u.x, -u.y) * .5 + .5, 0.).r * 100. : -99.;
          vec3 v = p - cameraPosition; float d = length(v); vec3 x = normalize(cross(v, vec3(0., 1., 0.)));
          if (snow > .5) { vec3 y = normalize(cross(x, v)); p += (x * corner.x + y * (corner.y * 2. - 1.)) * .022; } else p += x * corner.x * .006 - go * corner.y * .035;
          a = (p.y < roof + .1 ? 0. : 1.) * smoothstep(12., 7., d) * smoothstep(.4, 1.6, d); at = vec2(corner.x, corner.y * 2. - 1.); gl_Position = a > 0. ? projectionMatrix * viewMatrix * vec4(p, 1.) : vec4(2., 2., 2., 1.); }`,
      fragmentShader: 'uniform float snow; uniform vec3 haze, ink; varying float a; varying vec2 at; void main() { float k = snow > .5 ? smoothstep(1., .3, length(at)) * .9 : .34 * (1. - abs(at.x)); gl_FragColor = vec4(mix(haze, ink, .5), a * k); }' }))
    m.frustumCulled = false
    m.renderOrder = 6
    this.scene.add(m)
  }

  details(map) {
    const stage = this.stage, own = m => { m.userData.own = true; stage.add(m); return m }
    for (const s of map.signs) {
      const m = own(new Mesh(new PlaneGeometry(s.w, s.h), new MeshLambertMaterial({ map: sign(s) })))
      m.position.set(s.x, s.y, s.z)
      m.rotation.y = { n: Math.PI, s: 0, e: Math.PI / 2, w: -Math.PI / 2 }[s.face]
      m.position.addScaledVector(new Vector3(0, 0, 1).applyEuler(m.rotation), .06)
    }
    if (map.lamps.length) {
      const g = new BufferGeometry(), pos = [], corner = [], idx = []
      map.lamps.forEach((l, i) => { for (const c of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(l.x, l.y + .1, l.z); corner.push(...c) } idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3) })
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('corner', new BufferAttribute(new Float32Array(corner), 2)); g.setIndex(idx)
      const m = new Mesh(g, this.halo)
      m.renderOrder = 4
      m.frustumCulled = false
      stage.add(m)
    }
    if (map.inside) return
    // Far away: other rigs and a ship, mountains, or a town.
    const away = new Group(), haze = this.murkInk.clone(), gray = new ShaderMaterial({ uniforms: { ink: { value: haze.clone().multiplyScalar(map.site === 'apex' ? .62 : .8) }, haze: { value: haze }, sunAt: { value: this.air.sun.value }, town: { value: ['ferry', 'rig', 'missile', 'house', 'dune'].includes(map.site) ? 0 : 1 }, lamps: { value: this.mood.lamps }, deep: { value: map.murk ? 24 : map.site === 'apex' ? 30 : 13 }, mistInk: { value: this.scene.fog.color }, thick: { value: map.murk ? 1 : .62 }, rise: { value: map.site === 'apex' ? 62 : 0 } },
      vertexShader: 'varying vec3 at; void main() { vec4 p = modelMatrix * vec4(position, 1.); at = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      // A side in the sun and one that is not, paler at its foot, and rows of windows on
      // a town: some of them lit at night.
      fragmentShader: `precision highp float; varying vec3 at; uniform vec3 ink, haze, sunAt; uniform vec3 mistInk; uniform float town, lamps, deep, thick, rise;
        void main() { vec3 n = normalize(cross(dFdx(at), dFdy(at))), c = ink * (dot(n, sunAt) > .12 ? 1.13 : n.y > .6 ? 1.05 : .84);
          if (town > .5 && abs(n.y) < .5) {
            float u = dot(at.xz, vec2(-n.z, n.x)); vec2 g = vec2(u / 3.6, at.y / 3.9), i = floor(g), k = fract(g), e = fwidth(g); float r = fract(sin(dot(i, vec2(12.99, 78.23))) * 43758.5);
            float w = smoothstep(.24 - e.x, .24 + e.x, k.x) * smoothstep(.8 + e.x, .8 - e.x, k.x) * smoothstep(.3 - e.y, .3 + e.y, k.y) * smoothstep(.78 + e.y, .78 - e.y, k.y) * smoothstep(1.1, .5, max(e.x, e.y));
            c = mix(c, r < min(lamps, 1.) * .12 ? vec3(1., .72, .34) * .8 : c * .74, w);
          }
          float low = thick * exp(-max(at.y + rise, 0.) / deep); gl_FragColor = vec4(mix(c, haze, low), 1.); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n if (thick > .9) gl_FragColor.rgb = mix(gl_FragColor.rgb, mistInk, min(1., low * 1.15)); }` })
    const far = (x, z, l, y = map.sea) => { const g = new Group(); for (const [a, b, c, w, h, d] of l) { const m = new Mesh(new BoxGeometry(w, h, d), gray); m.position.set(a, b, c); g.add(m) } g.position.set(x, y, z); away.add(g); return g }
    if (map.site === 'ferry') for (const [x, z, s] of [[-240, -330, 1], [330, 120, .8], [-90, 420, 1.2]]) far(x, z, [[0, 4, 0, 96, 9, 14], [-36, 14, 0, 13, 13, 12], [6, 11, 0, 58, 6, 13], [-36, 24, 0, 3, 8, 3]]).scale.setScalar(s)
    else if (map.site === 'rig') {
      const rig = [[0, 22, 0, 60, 7, 30], [-20, 9, 0, 5, 20, 5], [20, 9, 0, 5, 20, 5], [-6, 46, 0, 3, 42, 3], [-6, 34, 0, 8, 18, 8], [18, 31, 0, 18, 11, 16], [-22, 29, 0, 11, 8, 12]]
      far(-420, -560, rig); far(640, -300, rig).scale.setScalar(.8)
      far(180, 620, [[0, 4, 0, 96, 9, 14], [-36, 14, 0, 13, 13, 12], [6, 11, 0, 58, 6, 13], [-36, 24, 0, 3, 8, 3]])
    } else if (map.site === 'bridge' || map.site === 'ice') {
      const r = dice(map.seed + 5), peak = new MeshLambertMaterial({ vertexColors: true, fog: false, emissive: haze, emissiveIntensity: .1 }), snow = new Color('#dfe8f0'), rock = new Color('#6d7780'), c = new Color()
      for (let i = 0; i < 40; i++) {
        const a = (i + r() * .7) / 40 * 6.283, near = i % 2, d = near ? 330 : 470 + r() * 90, h = near ? 50 + r() * 60 : 110 + r() * 120, g = new CylinderGeometry(3, h * (1 + r() * .4), h, 19, 11), p = g.attributes.position, ink = new Float32Array(p.count * 3), moved = new Map()
        for (let v = 0; v < p.count; v++) {
          const k = `${p.getX(v).toFixed(1)},${p.getY(v).toFixed(1)},${p.getZ(v).toFixed(1)}`, up = p.getY(v) / h + .5
          if (!moved.has(k)) moved.set(k, [(r() - .5) * h * .26 * (1.1 - up), up > .02 ? (r() - .5) * h * .13 : 0, (r() - .5) * h * .26 * (1.1 - up), r()])
          const [x, y, z, w] = moved.get(k)
          p.setXYZ(v, p.getX(v) + x, p.getY(v) + y, p.getZ(v) + z)
          c.copy(w * .5 + up > .52 ? snow : rock).lerp(haze, near ? .42 : .64).toArray(ink, v * 3)
        }
        g.setAttribute('color', new BufferAttribute(ink, 3)); g.computeVertexNormals()
        const m = new Mesh(g, peak); m.position.set(Math.sin(a) * d, h / 2 - 14, Math.cos(a) * d); away.add(m)
      }
      own(melt(away, peak))
    } else if (map.site === 'missile' || map.site === 'house') {
      // Hills, one behind the other.
      const r = dice(map.seed + 5)
      for (let i = 0; i < 26; i++) { const a = (i + r() * .7) / 26 * 6.283, d = 260 + r() * 220, h = 24 + r() * 50, w = 60 + r() * 60, m = new Mesh(new CylinderGeometry(w * .16, w * 1.3, h, 11, 3), gray), p = m.geometry.attributes.position; for (let v = 0; v < p.count; v++) p.setY(v, p.getY(v) + (Math.abs(p.getY(v)) < h * .49 ? h * .12 : 0)); m.scale.z = .5 + r() * .5; m.rotation.y = r() * 3; m.position.set(Math.sin(a) * d, h / 2 - 3, Math.cos(a) * d); away.add(m) }
      // Out in the country: the edge of a wood, another farm, and a line of poles.
      if (map.site === 'house') {
        for (let i = 0; i < 170; i++) { const a = r() * 6.283, d = 84 + r() * 60, h = 9 + r() * 9, m = new Mesh(new CylinderGeometry(.1, h * .26, h, 5, 1, true), gray); m.position.set(Math.sin(a) * d, h / 2, Math.cos(a) * d); away.add(m) }
        const a = r() * 6.283; far(Math.sin(a) * 74, Math.cos(a) * 74, [[0, 3, 0, 15, 6, 9], [0, 7, 0, 15, 2.4, 5.5], [11, 5.5, 1, 4.4, 11, 4.4], [-13, 2, 3, 8, 4, 6]], 0)
        for (let i = -5; i < 6; i++) far(Math.sin(a + 2) * 62 + Math.cos(a + 2) * i * 26, Math.cos(a + 2) * 62 - Math.sin(a + 2) * i * 26, [[0, 4.5, 0, .3, 9, .3], [0, 8.2, 0, 2.4, .2, .2]], 0)
      }
    } else if (map.site === 'dune') {
      // Table mountains in the haze.
      const r = dice(map.seed + 5)
      for (let i = 0; i < 22; i++) { const a = (i + r() * .7) / 22 * 6.283, d = 300 + r() * 160, h = 26 + r() * 46, w = 34 + r() * 60, m = new Mesh(new CylinderGeometry(w * .72, w * 1.25, h, 9), gray); m.scale.z = .6 + r() * .5; m.rotation.y = r() * 3; m.position.set(Math.sin(a) * d, h / 2 - 2, Math.cos(a) * d); away.add(m); if (r() < .5) { const t = new Mesh(new CylinderGeometry(w * .3, w * .5, h * .5, 8), gray); t.position.set(m.position.x, h * 1.2, m.position.z); away.add(t) } }
    } else if (map.site === 'apex') {
      // Other towers, seen from as high as they are, and the streets far below them.
      const r = dice(map.seed + 5)
      for (let i = 0; i < 150; i++) { const a = r() * 6.283, d = 62 + 330 * Math.sqrt(r()), w = 16 + r() * 16, e = 16 + r() * 14, h = 40 + r() * 75 + (r() < .22 ? r() * 70 : 0), l = [[0, h / 2, 0, w, h, e], [0, h + .5, 0, w + 1.2, 1, e + 1.2]], k = r(); if (k < .3) l.push([0, h + 6, 0, w * .6, 12, e * .6], [0, h + 20, 0, .7, 18, .7]); else if (k < .6) l.push([w * .2, h + 2.5, 2, 5, 4, 6], [-w * .25, h + 4, -2, .5, 8, .5]); far(Math.sin(a) * d, Math.cos(a) * d, l, -110).rotation.y = r() < .7 ? 0 : r() }
    } else {
      for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283, d = 210 + 90 * Math.abs(Math.sin(i * 4.1)), h = 14 + 44 * Math.abs(Math.sin(i * 2.7 + map.seed)) ** 2, w = 18 + 14 * Math.abs(Math.sin(i * 9)), k = Math.abs(Math.sin(i * 5.3 + map.seed)), l = [[0, h / 2, 0, w, h, 18], [0, h + .5, 0, w + 1.2, 1, 19.2]]
        // No two roofs alike: steps, a tank on legs, a mast, a hut.
        if (h > 34) l.push([0, h + 5, 0, w * .62, 10, 11], [w * .1, h + 17, 0, .7, 16, .7]); else if (k < .35) l.push([w * .2, h + 5.4, 2, 5.4, 5, 5.4], [w * .2 - 2, h + 2, 0, .5, 4, .5], [w * .2 + 2, h + 2, 0, .5, 4, .5], [w * .2 - 2, h + 2, 4, .5, 4, .5]); else if (k < .7) l.push([-w * .24, h + 2.4, 0, 6, 3.8, 7], [w * .3, h + 5, 3, .5, 9, .5], [w * .3, h + 8, 3, 3.4, .4, .4]); else l.push([-w * .7, h * .3, 2, w * .5, h * .6, 14])
        far(Math.sin(a) * d, Math.cos(a) * d, l, 0) }
    }
    if (map.site !== 'bridge' && map.site !== 'ice') own(melt(away, gray))
  }

  // A canvas is empty after its size has changed. So this only takes a note, and
  // the change comes right before the next picture.
  resize() { this.stale = true }
  fit() {
    this.stale = false
    const w = innerWidth, h = innerHeight
    // Not more pixels than one sees: a TV far away, a phone, a large screen.
    const most = this.pixels || 3.7e6, ratio = Math.min(devicePixelRatio || 1, 2)
    this.ratio = Math.min(ratio, Math.sqrt(most / (w * h))) * this.scale
    this.renderer.setPixelRatio(this.ratio)
    this.renderer.setSize(w, h, false)
    const all = this.split(this.cams.length)
    this.cams.forEach((c, i) => {
      const [x, y, a, b] = all[i]
      c.w = w * a; c.h = h * b
      c.part = [x * w, (1 - y - b) * h, c.w, c.h]
      c.camera.aspect = c.ownCamera.aspect = c.w / c.h
    })
  }

  // A picture of a gun from the side, for the menu.
  portrait(key) {
    const w = 320, h = 104, scene = new Scene(), look = this.ink.hands(), at = lined(gunMesh(key, look), this.ink.handLine()), cam = new PerspectiveCamera(20, w / h, .1, 20), t = new WebGLRenderTarget(w, h, { samples: 4 }), sun = new DirectionalLight('#fff0dc', 3.4)
    sun.position.set(2, 4, 3)
    scene.add(at); Ink.hold(look, sun, new HemisphereLight('#dfeaf2', '#8a8f8a', 3.2)); look.uniforms.sunAt.value.set(.35, .8, .5).normalize()
    at.rotation.y = -Math.PI / 2
    // Turned, its z is x here. All of it is in the picture.
    const b = [1e9, 1e9, -1e9, -1e9]
    for (const k of ['body', 'mag', 'bolt']) if (at.at[k]) { at.at[k].computeBoundingBox(); const { min, max } = at.at[k].boundingBox; b[0] = Math.min(b[0], -max.z); b[1] = Math.min(b[1], min.y); b[2] = Math.max(b[2], -min.z); b[3] = Math.max(b[3], max.y) }
    cam.position.set((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, Math.max((b[2] - b[0]) / 2 / (w / h), (b[3] - b[1]) / 2) / .1763 * 1.06 + .05); cam.position.z = Math.max(cam.position.z, .8)
    const r = this.renderer, px = new Uint8Array(w * h * 4), c = document.createElement('canvas')
    r.setRenderTarget(t); r.setClearColor(0, 0); r.clear(); r.render(scene, cam)
    r.readRenderTargetPixels(t, 0, 0, w, h, px)
    r.setRenderTarget(null); t.dispose()
    c.width = w; c.height = h
    const g = c.getContext('2d'), d = g.createImageData(w, h)
    // It comes upside down.
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4; for (let k = 0; k < 3; k++) d.data[o + k] = px[i + k]; d.data[o + 3] = px[i + 3] }
    g.putImageData(d, 0, 0)
    return c
  }

  // A new match: everyone from the last one goes.
  clear() {
    for (const s of this.people.values()) this.drop(s)
    this.people.clear()
    for (const m of [...this.packs.values(), ...this.balls.values()]) this.scene.remove(m)
    this.packs.clear(); this.balls.clear()
    this.marks.clear()
    this.fx.clear()
    this.seat([])
    if (this.ring) { this.scene.remove(this.ring); this.ring.geometry.dispose(); this.ring = null }
  }
  drop(s) { this.scene.remove(s.body); s.skin.dispose(); s.line?.material.dispose(); if (s.name) { this.scene.remove(s.name); s.name.material.map.dispose(); s.name.material.dispose() } }

  // Each soldier has their own, with the light of where they stand.
  cloth() {
    const v = value => ({ value }), own = { sunny_: v(1), room: v(1), bones: v(new Float32Array(BONES * 16)) }, m = this.ink.cloth(own, BONES)
    m.userData = { sunny: own.sunny_, room: own.room, bones: own.bones }
    return m
  }

  person(f, p) {
    let s = this.people.get(p.id)
    if (s && s.team === p.team && s.look === p.look && s.zed === p.zed) return s
    if (s) this.drop(s)
    s = p.zed && beast(formOf(p.zed, p.look)) ? new Beast(p, this.cloth()) : p.zed ? new Undead(p, this.cloth(), this.map.site) : new Soldier(p, this.cloth())
    Object.assign(s, { team: p.team, look: p.look, zed: p.zed, gone: 0 })
    this.scene.add(s.body)
    s.line = new Mesh(s.body.geometry, this.ink.line(s.skin.userData, BONES)); s.body.add(s.line)
    if (f.rules.teams && !p.zed) {
      s.name = new Sprite(this.tag(label(p.name, TEAMS[p.team].color)))
      s.name.scale.set(.17, .0425, 1)
      s.name.renderOrder = 8
      this.scene.add(s.name)
    }
    this.people.set(p.id, s)
    return s
  }

  crew(f, k, dt) {
    if (this.mustered !== f) { this.mustered = f; muster(f.soldiers); if (f.mode === 'quarantine') infected(this.map) }
    for (const p of f.soldiers) {
      const s = this.person(f, p)
      const x = lerp(p.ox ?? p.x, p.x, k), y = lerp(p.oy ?? p.y, p.y, k), z = lerp(p.oz ?? p.z, p.z, k)
      s.shown = false
      if (!p.life) continue
      s.gone = p.alive ? 0 : s.gone + dt
      const own = this.cams.some(c => c.me === p)
      // Who fell is gone in a moment: a puff, and the way is clear.
      const size = p.alive ? 1 : 1 - Math.max(0, s.gone - LIES) / FADES
      if (!p.alive && s.shown0 && s.gone >= LIES && !s.puffed) { s.puffed = true; this.fx.puff(x, (s.floor ?? y) + .3, z, p.size || 1, p.zed) } else if (p.alive) s.puffed = false
      s.shown = s.shown0 = size > 0 && y > this.map.drowned && !(own && !p.alive && p.drowned)
      s.body.scale.setScalar(Math.max(.01, size))
      if (!s.shown || own && p.alive && this.cams.length < 2) continue
      this.roomy(p)
      const u = s.skin.userData, k2 = Math.min(1, dt * 8)
      u.sunny.value += (p.sunny - u.sunny.value) * k2; u.room.value += (p.room - u.room.value) * k2
      s.hold((p.guns[p.held] || { key: 'mako' }).key)
      s.show({ x, y, z, vx: p.vx, vy: p.vy, vz: p.vz, yaw: p.yaw, pitch: p.pitch, low: p.low, ground: p.ground, alive: p.alive, climbs: p.climbs, floor: s.floor, loads: p.load > 0, runs: p.running }, dt)
      if (s.name) s.name.position.set(x, y + (p.alive ? 2.15 - p.low * .5 : .9), z)
      if (!(this.frames % 4)) s.floor = this.world.under(x, y + .3, z, .1)
      s.at = [x, (s.floor ?? y) + .02, z]
    }
    for (const [id, s] of this.people) if (!f.soldiers.some(p => p.id === id)) { this.drop(s); this.people.delete(id) }
    this.eyes.frame(this.people.values())
  }

  // For one of the views: not the own body, and the names of the own side.
  seen(f, me, { position: eye, quaternion: q }, zoom = 1) {
    const near = (this.slim_ ? 7 : 13) / Math.sqrt(this.cams.length) * zoom, most = Math.ceil((this.slim_ ? 3 : 6) / this.cams.length), l = this.near_ ??= []
    // Of a crowd only the ones in front get all of their corners.
    const fx = -2 * (q.x * q.z + q.w * q.y), fy = -2 * (q.y * q.z - q.w * q.x), fz = 2 * (q.x * q.x + q.y * q.y) - 1
    l.length = 0
    for (const p of f.soldiers) {
      const s = this.people.get(p.id)
      if (!s.shown) continue
      const b = s.body.position, x = b.x - eye.x, y = b.y - eye.y, z = b.z - eye.z
      s.away = Math.hypot(x, y, z)
      if (!(p === me && p.alive) && s.away < near && x * fx + y * fy + z * fz > s.away * .4) l.push(s.away)
    }
    const full = l.length > most ? l.sort((a, b) => a - b)[most - 1] : near
    const spots = this.feet.geometry.attributes.position, S = .65
    let n = 0
    for (const p of f.soldiers) {
      const s = this.people.get(p.id), own = p === me
      // Who is far away needs fewer corners.
      if (s.shown) { const d = s.away; s.far(d > full * (s.near ? 1.12 : 1)); s.near = d <= full; s.line.geometry = s.body.geometry; s.line.visible = d < near * 2.6 }
      s.body.visible = s.shown && !(own && p.alive)
      if (s.body.visible && s.at && s.gone < LIES && n < SHADES) { const [x, y, z] = s.at; spots.array.set([x - S, y, z - S, x + S, y, z - S, x + S, y, z + S, x - S, y, z + S], n++ * 12) }
      if (s.name) s.name.visible = !own && p.life > 0 && p.alive && me.alive && p.team === me.team
    }
    this.feet.geometry.setDrawRange(0, n * 6)
    spots.needsUpdate = true
  }

  tag(map) { return new SpriteMaterial({ map, depthTest: false, transparent: true, sizeAttenuation: false, fog: false }) }
  packLooks() {
    this.packLook = new MeshLambertMaterial({ color: '#5c6b3c', emissive: '#a4e05a', emissiveIntensity: .16 })
    this.packMark = new MeshBasicMaterial({ color: '#f3f0dd' })
    this.bigLook = new MeshLambertMaterial({ color: '#c98a2a', emissive: '#ffb84d', emissiveIntensity: .35 })
    this.ballLook = new MeshLambertMaterial({ color: '#4b5a34' })
    this.ringLook = new ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: { t: this.air.t, ink: { value: new Color() } }, vertexShader: 'varying vec2 at; varying vec3 p; void main() { at = uv; p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 ink; uniform float t; varying vec2 at; varying vec3 p; void main() { float s = step(.5, fract((p.x + p.z) * .5 + p.y * .5 - t * .2)); float a = pow(1. - at.y, 2.6) * (.14 + .12 * s) + smoothstep(.04, .0, at.y) * .6; gl_FragColor = vec4(ink, a); }' })
  }

  // The edge of the middle, in the color of who holds it.
  zone(f) {
    const { x, z } = f.map.middle
    if (!this.ring) {
      const g = new BufferGeometry(), p = [], u = []
      const c = [[-x, -z], [x, -z], [x, z], [-x, z]], idx = []
      c.forEach((a, i) => { const b = c[(i + 1) % 4], k = i * 4; p.push(a[0], .02, a[1], b[0], .02, b[1], b[0], 2.4, b[1], a[0], 2.4, a[1]); u.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(k, k + 1, k + 2, k, k + 2, k + 3) })
      g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(u), 2)); g.setIndex(idx)
      this.ring = new Mesh(g, this.ringLook)
      this.ring.renderOrder = 3
      this.scene.add(this.ring)
    }
    this.ringLook.uniforms.ink.value.set(f.holds === 1 || f.holds === 2 ? TEAMS[f.holds].color : f.holds === 3 ? '#ffd54a' : '#e8eef0')
  }

  things(f, dt) {
    this.marks.frame(f, this.time)
    if (f.mode === 'hold') this.zone(f)
    const packs = f.packs.filter(k => !k.away)
    for (const k of packs) {
      let m = this.packs.get(k.id)
      if (!m) {
        m = new Group()
        const a = new Mesh(new BoxGeometry(.42, .26, .3), this.packLook), b = new Mesh(new BoxGeometry(.44, .07, .1), this.packMark), c = b.clone()
        c.rotation.y = Math.PI / 2; c.scale.x = .7
        b.position.y = c.position.y = .1
        m.add(a, b, c)
        if (k.big) { m.scale.setScalar(1.75); a.material = this.bigLook }
        // A gun lies on its side, the one of the map in an open case.
        if (k.gun) {
          m.clear()
          const o = gunMesh(k.gun, this.ink.hands()); o.scale.setScalar(1.5); o.rotation.z = Math.PI / 2; o.position.set(0, k.rack ? .24 : .07, .25); m.add(o)
          if (k.rack) { this.caseLook ??= ['#5d6b4a', '#8f959a'].map(color => new MeshLambertMaterial({ color })); const put = (w, h, d, x, y, z, i, r = 0) => { const q = new Mesh(new BoxGeometry(w, h, d), this.caseLook[i]); q.position.set(x, y, z); q.rotation.z = r; m.add(q) }; put(.72, .16, 1.5, 0, .08, 0, 0); put(.62, .02, 1.4, 0, .165, 0, 1); put(.72, .07, 1.5, .5, .42, 0, 0, 1.25); for (const z of [-.45, .45]) put(.06, .1, .1, -.37, .1, z, 1) }
        }
        else if (k.what) { a.material = (this.packInks ??= Object.fromEntries(Object.entries(PACK).map(([w, [c, e]]) => [w, new MeshLambertMaterial({ color: c, emissive: e, emissiveIntensity: .45 })])))[k.what]; if (k.what === 'all') m.scale.setScalar(1.3) }
        this.packs.set(k.id, m)
        this.scene.add(m)
      }
      if (k.gun) { m.position.set(k.x, k.y, k.z); m.rotation.y = k.id * 2.1; continue }
      m.position.set(k.x, k.y + .35 + Math.sin(this.time * 2.6 + k.id) * .07, k.z)
      m.rotation.y = this.time * 1.4
    }
    for (const [id, m] of this.packs) if (!packs.some(k => k.id === id)) { this.scene.remove(m); this.packs.delete(id) }
    for (const n of f.nades) {
      let m = this.balls.get(n.id)
      if (!m) { m = new Mesh(this.ballShape ??= new SphereGeometry(.075, 10, 8), this.ballLook); this.balls.set(n.id, m); this.scene.add(m) }
      m.position.set(n.x, n.y, n.z)
      if (Math.random() < .4) this.fx.dot({ x: n.x, y: n.y, z: n.z, r: .8, g: .8, b: .8, a: .18, size: .04, grow: .2, life: .4 })
      if (n.acid) { this.fx.dot({ x: n.x, y: n.y, z: n.z, ...n.acid === 2 ? { r: .9, g: .92, b: .95 } : { r: .45, g: .9, b: .12 }, size: .13, grow: -.2, life: .3, art: 4 }) } else if (n.left < 1.2 && Math.sin(n.left * 28) > 0) this.fx.dot({ x: n.x, y: n.y + .08, z: n.z, r: 1, g: .2, b: .1, size: .13, life: .03, glow: 1 })
    }
    for (const [id, m] of this.balls) if (!f.nades.some(k => k.id === id)) { this.scene.remove(m); this.balls.delete(id) }
  }

  // How much sky is above someone, by a few looks up. Every now and then.
  roomy(p) {
    if (p.roomAt === undefined || this.frames - p.roomAt > 14) { p.roomAt = this.frames + (Math.random() * 6 | 0); let n = 0; for (const [x, y, z] of [[0, 1, 0], [.7, .7, 0], [-.7, .7, 0], [0, .7, .7], [0, .7, -.7]]) if (this.world.ray(p.x, p.y + 1.5, p.z, x, y, z, 30) >= 30) n++; p.room = n / 5; p.sunny = this.world.ray(p.x, p.y + 1.3, p.z, ...this.air.sun.value.toArray(), 90) >= 90 ? 1 : 0 }
    return p.room
  }

  // How the screen is divided: parts of it for each, from the upper left.
  split(n) {
    const wide = this.wide
    return n < 2 ? [[0, 0, 1, 1]] : n === 2 ? wide ? [[0, 0, .5, 1], [.5, 0, .5, 1]] : [[0, 0, 1, .5], [0, .5, 1, .5]]
      : n === 3 ? [[0, 0, 1, .5], [0, .5, .5, .5], [.5, .5, .5, .5]] : [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]]
  }
  // Who plays here, each with an own view.
  seat(people) {
    const n = Math.max(1, people.length)
    while (this.cams.length < n) { const c = new Cam(this); if (this.mood) c.weather(this.mood); this.cams.push(c) }
    this.cams.length = n
    this.cams.forEach((c, i) => { c.reset(); c.me = people[i] || null })
    this.resize()
  }

  // What the chip needs for a picture, where the browser tells.
  watch() {
    const gl = this.renderer.getContext(), x = this.clock ??= gl.getExtension('EXT_disjoint_timer_query_webgl2') || 0
    if (!x) return false
    if (this.query) { if (!gl.getQueryParameter(this.query, gl.QUERY_RESULT_AVAILABLE)) return false; this.chip = gl.getQueryParameter(this.query, gl.QUERY_RESULT) / 1e6 } else this.query = gl.createQuery()
    gl.beginQuery(x.TIME_ELAPSED_EXT, this.query)
    return true
  }
  get about() {
    const gl = this.renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), i = this.renderer.info
    return { calls: this.calls, size: `${gl.drawingBufferWidth}×${gl.drawingBufferHeight}`, chip: this.chip, name: String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).replace(/^ANGLE \((.*)\)$/, '$1').slice(0, 60) }
  }

  keepUp(ms) {
    const s = this.pace.add(ms, this.scale, this.best)
    if (!s) return
    // Simpler bodies far away first, which is hardly seen, and only then fewer pixels.
    if (s < this.scale && !this.slim_) { this.slim(true); this.pace.reset(); return }
    this.scale = s
    this.resize()
  }

  // looks: { yaw, pitch } of each who plays here, k: how far between two steps.
  frame(f, looks, k, dt) {
    if (this.back.check(performance.now())) return
    if (this.stale) this.fit()
    this.frames = (this.frames || 0) + 1
    this.time += dt
    this.air.t.value = this.time
    if (this.map.flare) this.fx.flare(...this.map.flare, dt)
    for (const l of this.map.leaks || []) if (f?.stage && f.stage.n >= l[5] && f.stage.n <= l[6] && f.stage.water < l[1] && this.cams.some(c => Math.hypot(c.camera.position.x - l[0], c.camera.position.z - l[2]) < 22 && Math.abs(c.camera.position.y - l[1]) < 4)) this.fx.leak(l, dt, l[7])
    // What burns, near to where one is. The fifth: gone from that round on.
    for (const [x, y, z, big, n] of this.map.fires || []) if (!(f?.stage?.n > n) && this.cams.some(c => Math.hypot(c.camera.position.x - x, c.camera.position.z - z) < 48)) this.fx.burn(x, y, z, big, dt)
    this.changes(f); this.turns(f, dt); this.closes(f, dt)
    if (this.moves > 0) { this.moves -= dt; for (const c of this.cams) c.shake = Math.max(c.shake, .018 * Math.min(1, this.moves)) }
    if (this.digs.length) this.digs = this.digs.filter(d => { d.t += dt; fxOf(this.fx, d, dt, this.map, f?.stage?.water ?? -99); return d.t < d.d + .1 })
    if (f) { this.crew(f, k, dt); this.things(f, dt) }
    const r = this.renderer, many = this.cams.length > 1, timed = this.measures && this.watch()
    r.info.autoReset = false
    r.info.reset()
    // The first picture of a map also draws its shadow, which all others need.
    this.ink.weather(this.sun, this.dome_, this.scene.fog)
    this.cams.forEach((c, i) => {
      const hands = c.aim(f, looks[i], k, dt), [x, y, w, h] = c.part
      this.dome.position.copy(c.camera.position)
      this.hold(c)
      if (f) this.seen(f, c.me, c.camera, 1 / Math.max(.12, Math.tan(c.camera.fov * .00873)) * .77)
      // Only the first moves on what flies, all others just look at it.
      this.fx.frame(i ? 0 : dt, c.camera.position)
      r.setViewport(x, y, w, h); r.setScissor(x, y, w, h); r.setScissorTest(many)
      r.clear()
      r.render(this.scene, c.camera)
      if (hands) { r.clearDepth(); r.render(c.own, c.ownCamera) }
    })
    if (timed) r.getContext().endQuery(this.clock.TIME_ELAPSED_EXT)
    this.calls = r.info.render.calls
  }

  // Something happened in the field.
  // In some rounds the lights go out, or the fog comes in: see script.js.
  turns(f, dt) {
    const o = f?.stage && f.map === this.map ? twist(this.map, f.stage.n) : null, to = (a, b) => a + Math.max(-dt * .5, Math.min(dt * .5, b - a)), dim = to(this.dim || 0, o?.dim || 0), mist = to(this.mist || 0, o?.mist || 0)
    if (dim === this.dim && mist === this.mist && !this.lit_) return
    this.dim = dim; this.mist = mist; this.lit_ = false
    // They flicker before they are gone.
    const m = this.mood, e = dim > 0 && dim < 1 && Math.sin(this.time * 41) * Math.sin(this.time * 17) > .1 ? dim * .4 : dim
    this.air.lamps.value = m.lamps * (1 - e * .94); this.dome_.intensity = m.fill * (1 - e * .55); this.sun.intensity = m.power * (1 - e * .4)
    if (this.bright) this.bright.color.set('#fff3d2').multiplyScalar(1 - e * .86)
    this.gloom.value = 1 - e * .72
    // Fog is lighter than the night behind it, and hides the sky as well.
    Object.assign(this.scene.fog, { near: m.far[0] + (Math.min(.5, m.far[0]) - m.far[0]) * mist, far: m.far[1] + (Math.min(17, m.far[1]) - m.far[1]) * mist })
    const gray = this.ink_ ??= new Color(), a = this.air
    gray.set(m.above).multiplyScalar(.4 + .15 * Math.min(1, m.low[1] * 3))
    this.scene.fog.color.copy(this.fogInk).lerp(gray, mist)
    a.skyLow.value.setRGB(...m.low).lerp(gray, mist * .9); a.skyTop.value.setRGB(...m.top).lerp(gray, mist * .75)
  }
  // The dark mist around what one can live in: it takes what is lost, and gives way
  // where a part opens. map.murk: from how far off, and where it is thick.
  closes(f, dt) {
    const { lived, off, murkAt, murkT } = this.ink.fog, m = this.map.murk
    murkT.value = this.time
    if (!m || !f?.stage || f.map !== this.map) { murkAt.value[3] = 0; return }
    const first = this.murky !== this.map, same = (a, c) => a && a.x1 === c.x1 && a.z1 === c.z1 && a.x2 === c.x2 && a.z2 === c.z2
    if (first) { this.murky = this.map; this.lives_ = Array(LIVES).fill(null); off.value.fill(99) }
    const l = this.lives_, now = f.stage.regions().filter((o, i, a) => a.findIndex(q => same(q, o)) === i).slice(-LIVES)
    for (const o of now) if (!l.some(q => same(q, o))) {
      const i = l.includes(null) ? l.indexOf(null) : off.value.indexOf(Math.max(...off.value))
      l[i] = o; lived.value.set([o.x1, o.z1, o.x2, o.z2], i * 4); off.value[i] = first ? 0 : m[1]
    }
    l.forEach((q, i) => { if (!q) return; off.value[i] = now.some(o => same(o, q)) ? Math.max(0, off.value[i] - dt * 6) : off.value[i] + dt * 1.6; if (off.value[i] > m[1] + 20) { l[i] = null; off.value[i] = 99 } })
    murkAt.value.set([m[0], m[1], m[2] || 15, 1])
    // Banks of it drift by, where it begins.
    if (this.map.site === 'house' && Math.random() < dt * 9) {
      const o = l.find(q => q && off.value[l.indexOf(q)] < 1), a = Math.random() * 6.283, w = m[0] + 2 + Math.random() * 6, c = this.scene.fog.color, k = 1.05 + Math.random() * .3
      if (o) this.fx.dot({ x: (o.x1 + o.x2) / 2 + Math.cos(a) * ((o.x2 - o.x1) / 2 * 1.2 + w), y: .5 + Math.random() * 1.6, z: (o.z1 + o.z2) / 2 + Math.sin(a) * ((o.z2 - o.z1) / 2 * 1.2 + w), vx: Math.cos(a + 1.6) * .5, vz: Math.sin(a + 1.6) * .5, r: c.r * k, g: c.g * k, b: c.b * k, a: .3, size: 1.6 + Math.random() * 1.4, grow: .25, life: 5 + Math.random() * 3 })
    }
  }
  // The light goes where one looks, a little late, and now and then it fails for a moment.
  hold(c) {
    const { torchAt, torchTo, torchInk } = this.ink.torch, much = Math.max(this.mood.torch || 0, this.dim * 1.15 || 0)
    if (!much) { torchInk.value.setRGB(0, 0, 0); return }
    const t = this.time, v = this.v.set(0, 0, -1).applyQuaternion(c.camera.quaternion), to = c.torch ??= v.clone()
    to.lerp(v, Math.min(1, .28 + (to.distanceTo(v) > .5 ? 1 : 0))).normalize()
    const off = Math.sin(t * .37) * Math.sin(t * .21 + 1) > .9 ? (Math.sin(t * 47) > 0 ? .25 : .9) : 1
    torchTo.value.copy(to); torchAt.value.set(.18, -.14, 0).applyQuaternion(c.camera.quaternion).add(c.camera.position)
    torchInk.value.setRGB(1, .93, .78).multiplyScalar(much * off * (c.me && !c.me.alive ? .5 : 1))
  }
  event(f, e) {
    const fx = this.fx
    if (e.e === 'shot') {
      const p = f.find(e.p), me = this.cams.find(c => c.me === p), s = this.people.get(e.p)
      let from = e.o
      if (me) { const a = f.gun(p).scope && p.aim > .9; const r = ahead(p.yaw - Math.PI / 2, 0); from = a ? e.o : [e.o[0] + r[0] * .12 * (1 - p.aim), e.o[1] - .1, e.o[2] + r[2] * .12 * (1 - p.aim)] }
      else if (s?.gun && s.body.visible) { const m = s.muzzle(this.v); from = [m.x, m.y, m.z]; if (!WEAPONS[e.w]?.limit) fx.flash(m.x, m.y, m.z, WEAPONS[e.w]?.pellets > 1 || WEAPONS[e.w]?.scope ? 1.7 : 1) }
      const w = WEAPONS[e.w]
      for (const [x, y, z, kind] of e.h) {
        if (w?.limit) { fx.flame(from, [x, y, z]); continue }
        fx.ray(from, [x, y, z], !!me)
        if (kind === 2) {
          fx.blood(x, y, z)
          // It gets on what is behind, or on the floor.
          const d = [x - e.o[0], y - e.o[1] - .5, z - e.o[2]], l = Math.hypot(...d) || 1, o = {}, down = Math.random() < .5, far = down ? this.world.ray(x, y, z, 0, -1, 0, 2.2, o) : this.world.ray(x, y, z, d[0] / l, d[1] / l, d[2] / l, 2.6, o)
          if (o.box) fx.mark(...down ? [x, y - far, z] : [x + d[0] / l * far, y + d[1] / l * far, z + d[2] / l * far], o.nx, o.ny, o.nz, .13 + Math.random() * .22, [.2, .006, .014])
        }
        if (kind === 1) {
          const d = [x - e.o[0], y - e.o[1], z - e.o[2]], l = Math.hypot(...d), o = {}
          this.world.ray(e.o[0], e.o[1], e.o[2], d[0] / l, d[1] / l, d[2] / l, l + .3, o)
          if (o.box) { fx.spark(x, y, z, o.nx, o.ny, o.nz, e.h.length > 3 ? 2 : 5); fx.mark(x, y, z, o.nx, o.ny, o.nz) }
        }
      }
    } else if (e.e === 'stab') { for (const c of this.cams) if (c.me?.id === e.p) { c.swing = 1; c.side = !c.side }; this.people.get(e.p)?.claw?.() }
    else if (e.e === 'claw') this.people.get(e.p)?.claw?.()
    else if (e.e === 'roar') this.people.get(e.p)?.roar?.(e.act)
    else if (e.e === 'enter') { this.people.get(e.p)?.enters?.(e.how, e.d); this.digs.push({ ...e, t: 0 }) }
    else if (e.e === 'quake') { fx.quake(e.x, e.y, e.z); for (const c of this.cams) if (c.me) c.shake = Math.max(c.shake, .09 / (1 + Math.hypot(c.me.x - e.x, c.me.z - e.z) * .15)) }
    else if (e.e === 'boom') { const o = {}, far = this.world.ray(e.x, e.y + .3, e.z, 0, -1, 0, 1.6, o); if (o.box) fx.mark(e.x, e.y + .3 - far, e.z, o.nx, o.ny, o.nz, e.acid === 2 ? 2.7 : e.acid ? 1.1 : .9, e.acid === 2 ? [.6, .62, .66] : e.acid ? [.2, .36, .03] : [.05, .04, .06], e.acid === 2 ? 2 : 1); if (e.acid) fx.acid(e.x, e.y, e.z, e.acid === 2); else for (let i = 0; i < (e.big ? 5 : 1); i++) fx.boom(e.x + (i % 3 - 1) * i * .7, e.y + i * .5, e.z + (i % 2 ? -.8 : .8) * i * .7); for (const c of this.cams) c.shake = Math.max(c.shake, .09 * (1 - c.camera.position.distanceTo(this.v.set(e.x, e.y, e.z)) / 24)) }
    else if (e.e === 'stage' && this.map.shifts) { this.moves = 3.2; }
    else if (e.e === 'splash') fx.splash(e.x, this.map.sea, e.z)
    else if (e.e === 'hurt') for (const c of this.cams) if (c.me?.id === e.p) c.shake = Math.max(c.shake, .018)
  }
}
