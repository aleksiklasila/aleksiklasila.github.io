// What one sees. Takes a Field and draws it, and changes nothing in it.
import { Scene, PerspectiveCamera, WebGLRenderer, ShaderChunk, BufferGeometry, BufferAttribute, Mesh, MeshLambertMaterial, MeshBasicMaterial, ShaderMaterial, DirectionalLight, HemisphereLight, Group, Color, Vector3, Fog, PlaneGeometry, SphereGeometry, BoxGeometry, Sprite, SpriteMaterial, BackSide, ACESFilmicToneMapping, PCFShadowMap, WebGLRenderTarget, RepeatWrapping, AdditiveBlending, CylinderGeometry } from './lib/three.js'
import { WEAPONS } from './weapons.js'
import { World } from './physics.js'
import { shapes } from './mesh.js'
import { cull, parts } from './cull.js'
import { Light, ROW } from './light.js'
import { mood } from './mood.js'
import { materials, sign, label, blob, threads } from './textures.js'
import { melt } from './models.js'
import { gunMesh } from './guns.js'
import { Soldier, muster } from './soldier.js'
import { BONES } from './body.js'
import { Marks } from './marks.js'
import { Undead, ready, infected } from './undead.js'
import { Beast, beast, breed } from './beasts.js'
import { formOf } from './zeds.js'
import { shut, hot } from './stage.js'
import { Cam } from './cam.js'
import { Pace } from './pace.js'
import { Fx } from './fx.js'
import { Lean, GRAIN, GRIME } from './lean.js'
import { dice, clamp, lerp, ahead, TEAMS } from './shared.js'

// The sun's shadow with one look into its map instead of five: the chip mixes four
// neighbours of it anyway. And none at all on what is turned away from the sun.
const SHADE = ShaderChunk.shadowmap_pars_fragment.replace(/float phi = interleavedGradientNoise[^;]*;\s*shadow = \([\s\S]*?\) \* 0\.2;/, 'shadow = texture( shadowMap, shadowCoord.xyz );')
const LIT = ShaderChunk.lights_fragment_begin.replace(/directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap/g, 'receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0 ) ? getShadow( directionalShadowMap')
const cheaper = s => { s.fragmentShader = s.fragmentShader.replace('#include <shadowmap_pars_fragment>', SHADE).replace('#include <lights_fragment_begin>', LIT) }
const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`
const SKY = `
uniform vec3 sun, skyLow, skyTop, glow;
vec3 sky(vec3 d) { float h = max(d.y, 0.); vec3 c = mix(skyLow, skyTop, sqrt(h)); float s = max(dot(d, sun), 0.);
  c += glow * (pow(s, 6.) * .16 + pow(s, 60.) * .3); return c; }`
// How much each surface shines: how strong, how sharp.
const SHINE = { deck: [.35, 40], plate: [.55, 46], grate: [.6, 30], panel: [.3, 34], corr: [.3, 26], paint: [.5, 60], steel: [.8, 50], rust: [.12, 12], dark: [.9, 90], vent: [.4, 30], hazard: [.4, 40], concrete: [.1, 14], snow: [.16, 10], screen: [.9, 90], scrap: [.35, 20], crate: [.08, 12], planks: [.1, 14] }
const WET = { deck: 1, plate: .8, concrete: .8, dirt: .9, gravel: .5, planks: .5, grate: .3 }

// How many can have a dark spot under their feet.
const SHADES = 44
// Packs that are for one thing only.
const PACK = { heal: ['#b23a34', '#ff6a5a'], few: ['#5c6b3c', '#a4e05a'], all: ['#c98a2a', '#ffb84d'] }

export class View {
  // smooth: with smooth edges, which cost a third of the time where there is no
  // real graphics chip.
  constructor(canvas, smooth = true) {
    this.canvas = canvas
    // Nothing shines through the picture, so the browser need not mix it with the
    // page behind it.
    const context = canvas.getContext('webgl2', { alpha: false, depth: true, stencil: false, antialias: smooth, powerPreference: 'high-performance' })
    const r = this.renderer = new WebGLRenderer(context ? { canvas, context } : { canvas, antialias: smooth })
    // Drawn by the processor alone.
    this.weak = /swiftshader|basic render|llvmpipe|software|warp/i.test(this.about.name)
    r.toneMapping = ACESFilmicToneMapping
    r.toneMappingExposure = 1.35
    r.shadowMap.enabled = true
    r.shadowMap.type = PCFShadowMap
    r.shadowMap.autoUpdate = false
    r.autoClear = false
    r.debug.checkShaderErrors = false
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
    const c = this.cams[0], near = [gunMesh('mako', this.skin), one(this.skin)]
    if (this.light_) near.push(one(c.lean ??= this.lean.hands()))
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
    this.skin = new MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: .008 })
    this.skin.onBeforeCompile = s => this.feels(s)
    this.surfaces = {}
    this.lean = new Lean(this.air)
    this.heavens()
    this.sea()
    this.falling()
    this.fx = new Fx(scene)
    this.blob = new MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
    this.halo = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { map: { value: this.softMap() }, ink: { value: new Color('#ffe2ae') } },
      vertexShader: 'attribute vec2 corner; varying vec2 at; void main() { at = corner * .5 + .5; vec4 p = modelViewMatrix * vec4(position, 1.); p.xy += corner * .75; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform sampler2D map; uniform vec3 ink; varying vec2 at; void main() { vec4 c = texture2D(map, at); gl_FragColor = vec4(c.rgb * ink, c.a * .32); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' })
    this.shades()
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
    if (!this.skin) { this.setup(); this.seat([]) }
    this.map = map
    return this.loading = this.raise(map)
  }
  async raise(map) {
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
      // Its place in the texture with the light.
      const id = new Float32Array(s.n); for (let i = 0; i < s.n; i++) id[i] = at + i
      g.setAttribute('id', new BufferAttribute(id, 1))
      at += s.n
      const { idx, list } = parts(s)
      g.setIndex(idx)
      const [kind, gate] = k.split('#'), m = new Mesh(g, this.paintOf(kind))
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
    this.sheet.visible = !map.inside
    this.gated = (map.gates || []).map(g => ({ g, on: shut(g, 1, 99), list: group.children.filter(m => m.userData.gate === g.id) }))
    for (const o of this.gated) this.swing(o)
    if (map.foes) { ready(map); breed([...map.cast.pests, ...map.foes, ...map.foes.includes('brood') ? ['crawler'] : [], map.cast.boss]) }
    if (first) await this.warm()
    const mine = await this.light.bake(group, keys.map(k => all[k]), map, () => this.map === map)
    if (!mine) return
    this.baked = mine
    air.lit.value = mine.texture; air.has.value = 1; air.over.value = mine.roof; air.box.value.set(map.long + 8, map.wide + 8, 1)
    this.renderer.shadowMap.needsUpdate = true
  }

  // Shows a gate, or not. Fire is there when it is hot, all else when it is shut.
  swing(o) { for (const m of o.list) m.visible = o.g.trap ? !o.on : !!o.on }
  // What changes on the map while it is played: see stage.js.
  changes(f) {
    const s = f?.stage
    for (const o of this.gated || []) {
      // Sparks before the fire, for who looks where they walk.
      if (s && o.g.trap && (hot(o.g.trap, s.n, s.t) || hot(o.g.trap, s.n, s.t + .8))) this.fx.fire(o.g.trap, hot(o.g.trap, s.n, s.t))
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
    a.wet.value = m.wet; a.lamps.value = m.lamps; a.cloud.value = m.clouds
    Object.assign(this.scene.fog, { near: m.far[0], far: m.far[1] })
    this.scene.fog.color.set(m.haze)
    s.color.set(m.glow); s.intensity = m.power
    s.position.copy(a.sun.value).multiplyScalar(130)
    this.dome_.color.set(m.above); this.dome_.groundColor.set(m.below); this.dome_.intensity = m.fill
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
    this.paint()
    this.drops.visible = !!m.fall
    this.drops.material.uniforms.snow.value = m.fall === 'snow' ? 1 : 0
  }

  softMap() {
    const c = document.createElement('canvas'), g = c.getContext('2d'), t = blob()
    c.width = c.height = 64
    const f = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    f.addColorStop(0, '#ffffffff'); f.addColorStop(.12, '#ffffff90'); f.addColorStop(.4, '#ffffff28'); f.addColorStop(1, '#ffffff00')
    g.fillStyle = f; g.fillRect(0, 0, 64, 64)
    t.image = c
    return t
  }

  glowMap() {
    const c = document.createElement('canvas'), g = c.getContext('2d'), b = blob()
    c.width = c.height = 128
    const f = g.createRadialGradient(64, 64, 2, 64, 64, 62)
    f.addColorStop(0, '#fff6dc'); f.addColorStop(.18, '#ffc870'); f.addColorStop(.5, '#ff8a2840'); f.addColorStop(1, '#ff700000')
    g.fillStyle = f
    g.translate(64, 64)
    for (let i = 0; i < 5; i++) { g.rotate(1.2566); g.beginPath(); g.moveTo(-9, 0); g.lineTo(0, -62); g.lineTo(9, 0); g.translate(-64, -64); g.fill(); g.translate(64, 64) }
    g.beginPath(); g.arc(0, 0, 26, 0, 7); g.translate(-64, -64); g.fill()
    b.image = c
    return b
  }

  // The big or the lean shader of a surface.
  paintOf(k) { return this.light_ && k !== 'glow' ? this.lean.surface(k, this.texture[k]?.[0], (SHINE[k] || [.08])[0], WET[k] || 0, SKY) : this.surfaces[k] ??= this.surface(k, ...this.texture[k] || []) }
  // Whether the lean shaders are used. Can change in a match.
  slim(yes) {
    if (!!this.light_ === yes) return
    this.light_ = yes
    if (!this.skin) return
    this.sheet.material = yes ? this.lean.water : this.water
    for (const m of this.solid?.children || []) m.material = this.paintOf(m.name.split('#')[0])
    for (const [id, s] of this.people) { this.drop(s); this.people.delete(id) }
    for (const c of this.cams) c.held = null
  }

  surface(kind, map, slopes) {
    if (kind === 'glow') return new MeshBasicMaterial({ color: '#fff3d2', toneMapped: false, vertexColors: true })
    const m = new MeshLambertMaterial({ map: map || null, normalMap: slopes || null, vertexColors: true }), [strong, sharp] = SHINE[kind] || [.08, 12], wet = WET[kind] || 0, air = this.air
    if (kind === 'screen') { m.emissive = new Color('#4fc3ff'); m.emissiveIntensity = .8 }
    m.onBeforeCompile = s => {
      cheaper(s)
      for (const k of ['sun', 'skyLow', 'skyTop', 'glow', 'wet', 'lamps', 'lit', 'has']) s.uniforms[k] = air[k]
      s.uniforms.grime = { value: air.grain }
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute float id; uniform highp sampler2D lit; uniform float has; varying vec3 vBake; varying vec3 vAt; varying vec3 vUp;`).replace('#include <begin_vertex>', `#include <begin_vertex>
        vBake = has > .5 ? texelFetch(lit, ivec2(int(mod(id, ${ROW}.)), int(floor(id / ${ROW}.))), 0).rgb : vec3(.6, .6, .1); vAt = position; vUp = normal;`)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vBake, vAt, vUp; uniform float wet, lamps; uniform sampler2D grime; ${NOISE} ${SKY} ${GRIME}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${kind === 'screen' ? '' : 'diffuseColor.rgb = grimy(diffuseColor.rgb, grimeAt(vAt, vUp), min(1., vBake.g * 1.25), step(abs(vUp.y), .7));'}
        float shine = ${strong.toFixed(3)}, sharp = ${sharp.toFixed(1)};
        ${wet ? `if (vUp.y > .9 && wet > 0.) { float open = smoothstep(.45, .8, vBake.r); float pool = smoothstep(.62 - wet * .16, .74 - wet * .1, noise(vAt.xz * .23) * .72 + noise(vAt.xz * .9) * .28) * open * ${wet.toFixed(2)}; float damp = open * wet * ${(wet * .5).toFixed(2)};
          normal = normalize(mix(normal, nonPerturbedNormal, pool)); diffuseColor.rgb *= 1. - .5 * max(pool, damp * .8); shine = mix(shine + damp * .3, 1., pool); sharp = mix(sharp, 260., pool); }` : ''}`.replace(slopes ? '' : /nonPerturbedNormal/g, slopes ? '' : 'normal')).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        vec3 eye = normalize(vViewPosition);
        float ao = min(1., vBake.g * 1.25), open = min(1., vBake.r * 1.15);
        reflectedLight.indirectDiffuse *= (.5 + .6 * open) * (.52 + .48 * ao);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1., .82, .58) * vBake.b * lamps * 2.1 * (.5 + .5 * ao);
        #if NUM_DIR_LIGHTS > 0
          if (dot(normal, directLight.direction) > 0. && directLight.color.r > .01) { float hi = max(dot(normal, normalize(directLight.direction + eye)), 0.); reflectedLight.directDiffuse += directLight.color * pow(hi, sharp) * shine * (.05 + sharp * .0024); }
        #endif
        float mirror = shine * open * open;
        if (mirror > .03) { float gz = 1. - max(dot(normal, eye), 0.), g2 = gz * gz; vec3 back = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
          reflectedLight.indirectDiffuse += (back.y > 0. ? sky(back) : skyLow * .4) * (.04 + .8 * g2 * g2 * gz) * mirror; }`)
    }
    m.customProgramCacheKey = () => kind
    return m
  }

  heavens() {
    // Painted once for each map with all its clouds, then it is only a picture.
    const target = new WebGLRenderTarget(2048, 512, { depthBuffer: false }), scene = new Scene(), cam = new PerspectiveCamera(), { sun, skyLow, skyTop, glow, cloud } = this.air
    target.texture.wrapS = RepeatWrapping
    const mat = new ShaderMaterial({ uniforms: { sun, skyLow, skyTop, glow, cloud }, vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `precision highp float; varying vec2 at; uniform float cloud; ${NOISE} ${SKY}
      float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 6; i++) { v += a * noise(p); p = p * 2.03 + 17.; a *= .5; } return v; }
      void main() { float a = at.x * 6.28318, h = at.y * at.y * 1.5708; vec3 d = vec3(sin(a) * cos(h), sin(h), cos(a) * cos(h)); vec3 c = sky(d);
        vec2 p = d.xz / (d.y + .16) * 1.5; float n = fbm(p + fbm(p * .7) * .8), k = smoothstep(cloud, cloud + .34, n) * smoothstep(.0, .14, d.y); float lit = smoothstep(.9, .4, fbm(p + sun.xz * .35));
        vec3 cloud = mix(mix(skyLow, skyTop, .45) * .82, mix(skyLow, vec3(1.), .55) * (.6 + .5 * glow), lit); c = mix(c, cloud, k * .85);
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
    const dome = this.dome = new Mesh(new SphereGeometry(1100, 48, 24), new ShaderMaterial({ side: BackSide, depthWrite: false, uniforms: { map: { value: target.texture } },
      vertexShader: 'varying vec2 at; void main() { at = vec2(uv.x + .75, uv.y * 2. - 1.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 at; uniform sampler2D map; void main() { gl_FragColor = vec4(textureLod(map, vec2(at.x, sqrt(max(at.y, 0.))), 0.).rgb, 1.); }' }))
    // Last of what is not transparent: most of it is behind the map.
    dome.renderOrder = 3
    dome.frustumCulled = false
    this.scene.add(dome)
  }

  sea() {
    const paint = (more, noise) => new ShaderMaterial({ uniforms: { ...this.air, ...more },
      vertexShader: 'varying vec3 p; void main() { vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `precision highp float; varying vec3 p; uniform float t; uniform vec3 haze; ${noise} ${SKY}
      float wave(vec2 q) { return noise(q * .16 + t * vec2(.22, .13)) * 1.7 + noise(q * .43 - t * vec2(.2, .34)) * .8 + noise(q * 1.25 + t * vec2(.5, -.3)) * .3; }
      void main() { vec3 v = cameraPosition - p; float far = length(v); v /= far; vec2 q = p.xz; float e = .25 + far * .006, h = wave(q);
        vec3 n = normalize(vec3((h - wave(q + vec2(e, 0.))) / e, 1.5 + far * .012, (h - wave(q + vec2(0., e))) / e));
        float f = .03 + .97 * pow(1. - max(dot(n, v), 0.), 5.); vec3 r = reflect(-v, n); r.y = abs(r.y);
        vec3 deep = mix(vec3(.012, .085, .12), vec3(.03, .20, .23), smoothstep(1., 2.3, h)); deep *= .35 + skyLow; vec3 c = mix(deep, sky(r) * .85, clamp(f, 0., .85));
        c += glow * pow(max(dot(r, sun), 0.), 220.) * 2.4; c = mix(c, vec3(.75, .84, .86), smoothstep(2.12, 2.6, h) * .4 * smoothstep(220., 20., far));
        c = mix(c, haze, smoothstep(120., 900., far)); gl_FragColor = vec4(c, 1.); \n#include <colorspace_fragment>\n }` })
    this.water = paint({}, NOISE)
    this.lean.water = paint({ pools: { value: this.lean.pools } }, 'uniform sampler2D pools; float noise(vec2 p) { return texture2D(pools, p * .03125).g; }')
    const m = new Mesh(new PlaneGeometry(2400, 2400), this.light_ ? this.lean.water : this.water)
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
    const m = this.drops = new Mesh(g, new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t, over, box, has, haze, snow: { value: 0 } },
      vertexShader: `attribute vec2 corner; uniform float t, snow, has; uniform highp sampler2D over; uniform vec3 box; varying float a; varying vec2 at;
        void main() { vec3 size = snow > .5 ? vec3(26., 16., 26.) : vec3(24., 18., 24.), go = snow > .5 ? vec3(.9, -1.7, .5) : vec3(1.4, -17., .8), s = position * size; float f = .8 + fract(position.x * 91.) * .4;
          vec3 p = s + go * t * f; if (snow > .5) p.xz += sin(t * 1.3 + position.y * 40.) * .35; p = cameraPosition + mod(p - cameraPosition, size) - size * .5;
          vec2 u = p.xz / box.xy; float roof = has > .5 && max(abs(u.x), abs(u.y)) < 1. ? 59. - textureLod(over, vec2(u.x, -u.y) * .5 + .5, 0.).r * 100. : -99.;
          vec3 v = p - cameraPosition; float d = length(v); vec3 x = normalize(cross(v, vec3(0., 1., 0.)));
          if (snow > .5) { vec3 y = normalize(cross(x, v)); p += (x * corner.x + y * (corner.y * 2. - 1.)) * .022; } else p += x * corner.x * .006 - go * corner.y * .035;
          a = (p.y < roof + .1 ? 0. : 1.) * smoothstep(12., 7., d) * smoothstep(.4, 1.6, d); at = vec2(corner.x, corner.y * 2. - 1.); gl_Position = a > 0. ? projectionMatrix * viewMatrix * vec4(p, 1.) : vec4(2., 2., 2., 1.); }`,
      fragmentShader: 'uniform float snow; uniform vec3 haze; varying float a; varying vec2 at; void main() { float k = snow > .5 ? smoothstep(1., .3, length(at)) * .9 : .34 * (1. - abs(at.x)); gl_FragColor = vec4(mix(haze, vec3(1.), .5), a * k); }' }))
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
    const away = new Group(), haze = new Color(this.mood.haze), gray = new MeshBasicMaterial({ color: haze.clone().multiplyScalar(.8), fog: false })
    const far = (x, z, l, y = map.sea) => { const g = new Group(); for (const [a, b, c, w, h, d] of l) { const m = new Mesh(new BoxGeometry(w, h, d), gray); m.position.set(a, b, c); g.add(m) } g.position.set(x, y, z); away.add(g); return g }
    if (map.site === 'ferry') for (const [x, z, s] of [[-240, -330, 1], [330, 120, .8], [-90, 420, 1.2]]) far(x, z, [[0, 4, 0, 96, 9, 14], [-36, 14, 0, 13, 13, 12], [6, 11, 0, 58, 6, 13], [-36, 24, 0, 3, 8, 3]]).scale.setScalar(s)
    else if (map.site === 'rig') {
      const rig = [[0, 22, 0, 60, 7, 30], [-20, 9, 0, 5, 20, 5], [20, 9, 0, 5, 20, 5], [-6, 46, 0, 3, 42, 3], [-6, 34, 0, 8, 18, 8], [18, 31, 0, 18, 11, 16], [-22, 29, 0, 11, 8, 12]]
      far(-420, -560, rig); far(640, -300, rig).scale.setScalar(.8)
      far(180, 620, [[0, 4, 0, 96, 9, 14], [-36, 14, 0, 13, 13, 12], [6, 11, 0, 58, 6, 13], [-36, 24, 0, 3, 8, 3]])
    } else if (map.site === 'bridge') {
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
    } else {
      for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283, d = 210 + 90 * Math.abs(Math.sin(i * 4.1)), h = 14 + 44 * Math.abs(Math.sin(i * 2.7 + map.seed)) ** 2; far(Math.sin(a) * d, Math.cos(a) * d, [[0, h / 2, 0, 18 + 14 * Math.abs(Math.sin(i * 9)), h, 18]], 0) }
    }
    if (map.site !== 'bridge') own(melt(away, gray))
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
    const w = 320, h = 92, scene = new Scene(), at = gunMesh(key, this.skin), long = -at.at.muzzle[2] + (at.at.small ? .12 : .4), cam = new PerspectiveCamera(20, w / h, .1, 20), t = new WebGLRenderTarget(w, h, { samples: 4 }), sun = new DirectionalLight('#fff0dc', 3.4)
    sun.position.set(2, 4, 3)
    scene.add(at, sun, new HemisphereLight('#dfeaf2', '#8a8f8a', 3.2))
    at.rotation.y = -Math.PI / 2
    cam.position.set((-at.at.muzzle[2] - (at.at.small ? .06 : .36)) / 2, .02, Math.max(long / 2 / Math.tan(.176) / (w / h) * 1.1, .75))
    const r = this.renderer, px = new Uint8Array(w * h * 4), c = document.createElement('canvas')
    r.setRenderTarget(t); r.setClearColor(0, 0); r.clear(); r.render(scene, cam)
    r.readRenderTargetPixels(t, 0, 0, w, h, px)
    r.setRenderTarget(null); t.dispose()
    c.width = w; c.height = h
    const g = c.getContext('2d'), d = g.createImageData(w, h)
    // Tone and gamma are for the screen only, so here by hand, and upside down.
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4; for (let k = 0; k < 3; k++) d.data[o + k] = 255 * Math.min(1, (px[i + k] / 255) ** .4545 * 1.15); d.data[o + 3] = px[i + 3] }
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
  drop(s) { this.scene.remove(s.body); s.skin.dispose(); if (s.name) { this.scene.remove(s.name); s.name.material.map.dispose(); s.name.material.dispose() } }

  // Each soldier has their own, with the light of where they stand.
  cloth() {
    if (this.light_) {
      const own = { sunny_: { value: 1 }, room: { value: 1 }, bones: { value: new Float32Array(BONES * 16) } }, m = this.lean.cloth(own, BONES)
      m.userData = { sunny: own.sunny_, room: own.room, bones: own.bones }
      return m
    }
    const m = this.skin.clone(), u = m.userData = { sunny: { value: 1 }, room: { value: 1 }, bones: { value: new Float32Array(BONES * 16) } }
    m.onBeforeCompile = s => {
      cheaper(s)
      Object.assign(s.uniforms, u, { skyLow: this.air.skyLow })
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 bone; uniform mat4 bones[${BONES}];`)
        .replace('#include <beginnormal_vertex>', 'mat4 own = bones[int(bone.x)] * (1. - bone.z) + bones[int(bone.y)] * bone.z; vec3 objectNormal = mat3(own) * normal;').replace('#include <begin_vertex>', 'vec3 transformed = (own * vec4(position, 1.)).xyz;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float sunny, room; uniform vec3 skyLow;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directDiffuse *= sunny; reflectedLight.indirectDiffuse *= .42 + .58 * room; reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1., .82, .58) * (1. - room) * .42;
        float rim = pow(1. - max(dot(normalize(vNormal), normalize(vViewPosition)), 0.), 3.); reflectedLight.indirectDiffuse += skyLow * rim * (.03 + .08 * room);`)
      this.feels(s)
    }
    m.customProgramCacheKey = () => 'cloth'
    return m
  }

  // Threads, spots and shine on a big shader.
  feels(s) {
    s.uniforms.grain = { value: this.air.grain }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 feel; varying vec4 vFeel;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFeel = feel;').replace('void main() {', 'void main() { vFeel = feel;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D grain; varying vec4 vFeel; ${GRAIN}`).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = grained(diffuseColor.rgb, vFeel.xyz, 1.4 - vFeel.w * .7, vec3(.042, .003, .002));')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec3 E = normalize(vViewPosition), N = normalize(vNormal); float g = vFeel.w;
        #if NUM_DIR_LIGHTS > 0
          reflectedLight.directDiffuse += directionalLights[0].color * RECIPROCAL_PI * (g * .8 * pow(max(dot(N, normalize(E + directionalLights[0].direction)), 0.), 14. + 60. * g)) * step(.0001, dot(reflectedLight.directDiffuse, vec3(1.)));
        #endif
          vec3 up = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); reflectedLight.indirectDiffuse += reflectedLight.indirectDiffuse * 0. + g * .1 * pow(max(dot(N, normalize(E + up)), 0.), 6. + 22. * g); }`)
  }

  person(f, p) {
    let s = this.people.get(p.id)
    if (s && s.team === p.team && s.look === p.look && s.zed === p.zed) return s
    if (s) this.drop(s)
    s = p.zed && beast(formOf(p.zed, p.look)) ? new Beast(p, this.cloth()) : p.zed ? new Undead(p, this.cloth(), this.map.site) : new Soldier(p, this.cloth())
    Object.assign(s, { team: p.team, look: p.look, zed: p.zed, gone: 0 })
    this.scene.add(s.body)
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
      s.shown = own && !p.alive ? !p.drowned : s.gone < 2.9 && y > this.map.drowned
      if (!s.shown || own && p.alive && this.cams.length < 2) continue
      this.roomy(p)
      const u = s.skin.userData, k2 = Math.min(1, dt * 8)
      u.sunny.value += (p.sunny - u.sunny.value) * k2; u.room.value += (p.room - u.room.value) * k2
      s.hold((p.guns[p.held] || { key: 'mako' }).key)
      s.show({ x, y, z, vx: p.vx, vy: p.vy, vz: p.vz, yaw: p.yaw, pitch: p.pitch, low: p.low, ground: p.ground, alive: p.alive, climbs: p.climbs, loads: p.load > 0, runs: p.running, sinks: Math.max(0, s.gone - 2.2) * .8 }, dt)
      if (s.name) s.name.position.set(x, y + (p.alive ? 2.15 - p.low * .5 : .9), z)
      if (!(this.frames % 4)) s.floor = this.world.under(x, y + .3, z, .1)
      s.at = [x, (s.floor ?? y) + .02, z]
    }
    for (const [id, s] of this.people) if (!f.soldiers.some(p => p.id === id)) { this.drop(s); this.people.delete(id) }
  }

  // For one of the views: not the own body, and the names of the own side.
  seen(f, me, eye, zoom = 1) {
    const near = (this.light_ ? 7 : 13) / Math.sqrt(this.cams.length) * zoom
    this.eye_ = eye
    const spots = this.feet.geometry.attributes.position, S = .65
    let n = 0
    for (const p of f.soldiers) {
      const s = this.people.get(p.id), own = p === me
      // Who is far away needs fewer corners.
      if (s.shown) { const c = this.eye_, b = s.body.position, d = Math.hypot(b.x - c.x, b.y - c.y, b.z - c.z); s.far(d > near * (s.near ? 1.12 : 1)); s.near = d <= near }
      s.body.visible = s.shown && !(own && p.alive) && (own || s.gone < 2.9)
      if (s.body.visible && s.at && n < SHADES) { const [x, y, z] = s.at; spots.array.set([x - S, y, z - S, x + S, y, z - S, x + S, y, z + S, x - S, y, z + S], n++ * 12) }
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
        if (k.what) { a.material = (this.packInks ??= Object.fromEntries(Object.entries(PACK).map(([w, [c, e]]) => [w, new MeshLambertMaterial({ color: c, emissive: e, emissiveIntensity: .45 })])))[k.what]; if (k.what === 'all') m.scale.setScalar(1.3) }
        this.packs.set(k.id, m)
        this.scene.add(m)
      }
      m.position.set(k.x, k.y + .35 + Math.sin(this.time * 2.6 + k.id) * .07, k.z)
      m.rotation.y = this.time * 1.4
    }
    for (const [id, m] of this.packs) if (!packs.some(k => k.id === id)) { this.scene.remove(m); this.packs.delete(id) }
    for (const n of f.nades) {
      let m = this.balls.get(n.id)
      if (!m) { m = new Mesh(this.ballShape ??= new SphereGeometry(.075, 10, 8), this.ballLook); this.balls.set(n.id, m); this.scene.add(m) }
      m.position.set(n.x, n.y, n.z)
      if (Math.random() < .4) this.fx.dot({ x: n.x, y: n.y, z: n.z, r: .8, g: .8, b: .8, a: .18, size: .04, grow: .2, life: .4 })
      if (n.acid) { this.fx.dot({ x: n.x, y: n.y, z: n.z, r: .5, g: .95, b: .2, a: .8, size: .16, grow: -.2, life: .3 }) } else if (n.left < 1.2 && Math.sin(n.left * 28) > 0) this.fx.dot({ x: n.x, y: n.y + .08, z: n.z, r: 1, g: .2, b: .1, size: .13, life: .03, glow: 1 })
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
    // Cheaper light first, which is hardly seen, and only then fewer pixels.
    if (s < this.scale && !this.light_) { this.slim(true); this.pace.reset(); return }
    this.scale = s
    this.resize()
  }

  // looks: { yaw, pitch } of each who plays here, k: how far between two steps.
  frame(f, looks, k, dt) {
    if (this.stale) this.fit()
    this.frames = (this.frames || 0) + 1
    this.time += dt
    this.air.t.value = this.time
    if (this.map.flare) this.fx.flare(...this.map.flare, dt)
    this.changes(f)
    if (f) { this.crew(f, k, dt); this.things(f, dt) }
    const r = this.renderer, many = this.cams.length > 1, timed = this.measures && this.watch()
    r.info.autoReset = false
    r.info.reset()
    // The first picture of a map also draws its shadow, which the lean ones need.
    this.lean.weather(this.sun, this.dome_, this.scene.fog)
    this.cams.forEach((c, i) => {
      const hands = c.aim(f, looks[i], k, dt), [x, y, w, h] = c.part
      this.dome.position.copy(c.camera.position)
      if (f) this.seen(f, c.me, c.camera.position, 1 / Math.max(.12, Math.tan(c.camera.fov * .00873)) * .77)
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
  event(f, e) {
    const fx = this.fx
    if (e.e === 'shot') {
      const p = f.find(e.p), me = this.cams.find(c => c.me === p), s = this.people.get(e.p)
      let from = e.o
      if (me) { const a = f.gun(p).scope && p.aim > .9; const r = ahead(p.yaw - Math.PI / 2, 0); from = a ? e.o : [e.o[0] + r[0] * .12 * (1 - p.aim), e.o[1] - .1, e.o[2] + r[2] * .12 * (1 - p.aim)] }
      else if (s?.gun && s.body.visible) { const m = s.muzzle(this.v); from = [m.x, m.y, m.z]; fx.flash(m.x, m.y, m.z, WEAPONS[e.w]?.pellets > 1 || WEAPONS[e.w]?.scope ? 1.7 : 1) }
      for (const [x, y, z, kind] of e.h) {
        fx.ray(from, [x, y, z], !!me)
        if (kind === 2) fx.blood(x, y, z)
        if (kind === 1) {
          const d = [x - e.o[0], y - e.o[1], z - e.o[2]], l = Math.hypot(...d), o = {}
          this.world.ray(e.o[0], e.o[1], e.o[2], d[0] / l, d[1] / l, d[2] / l, l + .3, o)
          if (o.box) { fx.spark(x, y, z, o.nx, o.ny, o.nz, e.h.length > 3 ? 2 : 5); fx.mark(x, y, z, o.nx, o.ny, o.nz) }
        }
      }
    } else if (e.e === 'stab') { for (const c of this.cams) if (c.me?.id === e.p) { c.swing = 1; c.side = !c.side }; this.people.get(e.p)?.claw?.() }
    else if (e.e === 'claw') this.people.get(e.p)?.claw?.()
    else if (e.e === 'roar') this.people.get(e.p)?.roar?.()
    else if (e.e === 'boom') { if (e.acid) fx.acid(e.x, e.y, e.z); else for (let i = 0; i < (e.big ? 5 : 1); i++) fx.boom(e.x + (i % 3 - 1) * i * .7, e.y + i * .5, e.z + (i % 2 ? -.8 : .8) * i * .7); for (const c of this.cams) c.shake = Math.max(c.shake, .09 * (1 - c.camera.position.distanceTo(this.v.set(e.x, e.y, e.z)) / 24)) }
    else if (e.e === 'splash') fx.splash(e.x, this.map.sea, e.z)
    else if (e.e === 'hurt') for (const c of this.cams) if (c.me?.id === e.p) c.shake = Math.max(c.shake, .018)
  }
}
