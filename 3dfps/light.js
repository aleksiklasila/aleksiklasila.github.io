// Light that stays: how much of the sky each corner of the map sees, how deep in
// a corner it is, and what the lamps give. The graphics chip works it out from
// pictures of the map, taken from everywhere, in about a second, because every
// match has another map. The answer is a small texture with a place for each
// corner, which the map's own shader looks into.
import { Scene, Mesh, PlaneGeometry, ShaderMaterial, WebGLRenderTarget, DataTexture, DepthTexture, OrthographicCamera, PerspectiveCamera, Matrix4, Vector3, FloatType, HalfFloatType, UnsignedIntType, RGBAFormat, NearestFilter, CustomBlending, OneFactor, AddEquation, DoubleSide } from './lib/three.js'

export const ROW = 1024
const SKY = 72, NEAR = 18, SIZE = 1024
const wait = () => new Promise(r => setTimeout(r))

export class Light {
  constructor(renderer) {
    this.use(renderer)
    // What sees: only depth, and nothing above a height, so that one can look
    // into a storey from above.
    this.seen = new ShaderMaterial({ side: DoubleSide, uniforms: { top: { value: 1e3 } }, vertexShader: 'varying float y; void main() { vec4 w = modelMatrix * vec4(position, 1.); y = w.y; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'varying float y; uniform float top; void main() { if (y > top) discard; gl_FragColor = vec4(1.); }' })
    this.add = new ShaderMaterial({
      depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, blendEquation: AddEquation,
      uniforms: { pos: { value: null }, nor: { value: null }, deep: { value: null }, see: { value: new Matrix4() }, d: { value: new Vector3() }, kind: { value: 0 }, much: { value: 1 }, low: { value: 0 }, high: { value: 0 }, near: { value: .1 }, far: { value: 14 } },
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `precision highp float; precision highp sampler2D; uniform sampler2D pos, nor, deep; uniform mat4 see; uniform vec3 d; uniform int kind; uniform float much, low, high, near, far;
      void main() {
        ivec2 at = ivec2(gl_FragCoord.xy); vec3 n = texelFetch(nor, at, 0).xyz, p = texelFetch(pos, at, 0).xyz + n * .06;
        gl_FragColor = vec4(0.);
        if (kind == 2) {
          vec3 l = d - p; float f = length(l); if (f > far) return; l /= f;
          vec4 q = see * vec4(p, 1.); float open = 1.;
          if (q.w > .05) { vec2 u = q.xy / q.w; float edge = max(1., max(abs(u.x), abs(u.y))); u /= edge * 1.01; float z = texture2D(deep, u * .5 + .5).r * 2. - 1.; float hit = 2. * near * far / (far + near - z * (far - near)); open = hit * edge > q.w * .97 - .08 ? 1. : 0.; }
          float w = max(dot(n, l), 0.) * .85 + .15; float k = f / far; gl_FragColor.b = much * open * w * (1. - k * k) / (1. + f * f * .13);
          return;
        }
        if (kind == 1 && (p.y < low - .3 || p.y >= high - .3)) return;
        // Under a ceiling there is only what comes back from the floor.
        if (kind == 1 && n.y < -.5) { gl_FragColor.g = much * .13; return; }
        float c = dot(n, d); if (c <= 0.) return;
        vec4 q = see * vec4(p, 1.); vec3 u = q.xyz / q.w * .5 + .5;
        float open = u.z > 1. || max(abs(u.x - .5), abs(u.y - .5)) > .5 || texture2D(deep, u.xy).r > u.z - .0006 ? 1. : 0.;
        if (kind == 0) gl_FragColor.r = much * c * open; else gl_FragColor.g = much * c * open;
      }`
    })
    this.quad = new Scene()
    const q = new Mesh(new PlaneGeometry(2, 2), this.add)
    q.frustumCulled = false
    this.quad.add(q)
    this.cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  }

  use(renderer) {
    this.r = renderer
    const gl = renderer.getContext()
    this.can = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))
  }
  // Until the chip has done what it was told. A long queue of work stops the whole
  // screen, and a system that waits too long for it resets the chip.
  async done() {
    const gl = this.r.getContext(), sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), end = performance.now() + 1500
    gl.flush()
    do await wait(); while (sync && !gl.isContextLost() && gl.getSyncParameter(sync, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() < end)
    if (sync) gl.deleteSync(sync)
  }

  // group: the meshes of the map, all: their shapes, in the same order. Gives the
  // texture: red is the sky, green how open it is within a storey, blue lamps.
  // One after the other: another map may be wanted while this one is not done.
  bake(...a) { return this.last = (this.last || Promise.resolve()).catch(() => { }).then(() => this.work(...a)) }
  async work(group, all, map, still = () => true) {
    if (!this.can || !still()) return null
    const n = all.reduce((s, h) => s + h.n, 0), rows = Math.ceil(n / ROW), pos = new Float32Array(ROW * rows * 4), nor = new Float32Array(ROW * rows * 4)
    let k = 0
    // A little towards the middle of its face, or it would be inside the next one.
    for (const h of all) for (let i = 0; i < h.n; i++, k += 4) {
      const a = i * 3, dx = h.mid[a] - h.pos[a], dy = h.mid[a + 1] - h.pos[a + 1], dz = h.mid[a + 2] - h.pos[a + 2], l = Math.hypot(dx, dy, dz) || 1, s = Math.min(.16, l * .4) / l
      pos[k] = h.pos[a] + dx * s; pos[k + 1] = h.pos[a + 1] + dy * s; pos[k + 2] = h.pos[a + 2] + dz * s
      nor[k] = h.nor[a]; nor[k + 1] = h.nor[a + 1]; nor[k + 2] = h.nor[a + 2]
    }
    const tex = d => { const t = new DataTexture(d, ROW, rows, RGBAFormat, FloatType); t.needsUpdate = true; return t }
    const u = this.add.uniforms, P = u.pos.value = tex(pos), N = u.nor.value = tex(nor), { r } = this
    const out = new WebGLRenderTarget(ROW, rows, { type: HalfFloatType, format: RGBAFormat, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false, generateMipmaps: false })
    const deep = new DepthTexture(SIZE, SIZE, UnsignedIntType), eye = new WebGLRenderTarget(SIZE, SIZE, { depthTexture: deep })
    const scene = new Scene(), home = group.parent, tone = r.toneMapping
    u.deep.value = deep
    const inside = f => { home?.remove(group); scene.add(group); const s = group.children.map(m => m.visible); for (const m of group.children) m.visible = m.name !== 'glow' && !m.name.includes('#'); scene.overrideMaterial = this.seen; f(); scene.remove(group); home?.add(group); group.children.forEach((m, i) => { m.visible = s[i] }) }
    const pass = (cam, top) => {
      cam.updateMatrixWorld()
      this.seen.uniforms.top.value = top
      u.see.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
      const auto = r.shadowMap.enabled
      r.shadowMap.enabled = false
      inside(() => { r.setRenderTarget(eye); r.clear(); r.render(scene, cam) })
      r.setRenderTarget(out); r.render(this.quad, this.cam)
      r.setRenderTarget(null); r.shadowMap.enabled = auto
    }
    const R = Math.hypot(map.long, map.wide, 16) + 3, cam = new OrthographicCamera(-R, R, R, -R, 1, R * 2 + 1), look = d => { cam.position.set(d[0] * (R + 1), d[1] * (R + 1), d[2] * (R + 1)); cam.up.set(0, Math.abs(d[1]) > .9 ? 0 : 1, Math.abs(d[1]) > .9 ? 1 : 0); cam.lookAt(0, 0, 0); u.d.value.set(...d) }
    // Even over a ball.
    const ball = (i, n) => { const y = 1 - (i + .5) / n * 2, s = Math.sqrt(1 - y * y), a = i * 2.39996; return [s * Math.cos(a), y, s * Math.sin(a)] }
    r.toneMapping = 0
    r.setRenderTarget(out); r.setClearColor(0, 0); r.clear(); r.setRenderTarget(null)
    let jobs = 0, whole = false
    const rest = async () => { if (++jobs % 6 === 0) { r.toneMapping = tone; await this.done(); r.toneMapping = 0 } }
    const cut = map.hilly ? [-50] : map.levels
    try {
      for (let i = 0; i < SKY; i++) {
        const d = ball(i, SKY)
        look(d); u.kind.value = 0
        // From below comes what the ground or the sea gives back.
        u.much.value = 4 / SKY * (d[1] > 0 ? 1 : .5)
        pass(cam, 1e3)
        await rest()
        if (!still()) return null
      }
      for (let j = 0; j < cut.length; j++) for (let i = 0; i < NEAR; i++) {
        const d = ball(i, NEAR * 2)
        look(d); u.kind.value = 1; u.much.value = 4 / NEAR / 2; u.low.value = cut[j]; u.high.value = cut[j + 1] ?? 1e3
        pass(cam, map.hilly ? 1e3 : cut[j] + 3.2)
        await rest()
        if (!still()) return null
      }
      const down = new PerspectiveCamera(150, 1, u.near.value, u.far.value)
      down.up.set(0, 0, 1)
      u.kind.value = 2
      for (const l of map.lamps) {
        down.position.set(l.x, l.y, l.z); down.lookAt(l.x, l.y - 1, l.z); u.d.value.copy(down.position); u.much.value = l.bright / 1.6
        pass(down, 1e3)
        await rest()
        if (!still()) return null
      }
      // From straight above, for the rain.
      const above = new OrthographicCamera(-map.long - 8, map.long + 8, map.wide + 8, -map.wide - 8, 1, 101), roof = new DepthTexture(512, 512, UnsignedIntType), high = new WebGLRenderTarget(512, 512, { depthTexture: roof })
      above.position.set(0, 60, 0); above.up.set(0, 0, -1); above.lookAt(0, 0, 0); above.updateMatrixWorld()
      this.seen.uniforms.top.value = 1e3
      inside(() => { r.setRenderTarget(high); r.clear(); r.render(scene, above) })
      r.setRenderTarget(null)
      whole = true
      return { target: out, texture: out.texture, high, roof, done: true }
    } finally { if (!whole) out.dispose(); r.toneMapping = tone; r.setRenderTarget(null); P.dispose(); N.dispose(); eye.dispose(); deep.dispose(); u.pos.value = u.nor.value = u.deep.value = null }
  }
}
