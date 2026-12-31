// Eyes that shine in the dark, all of them in one mesh. Far off they stay a dot
// that is still seen, and nobody sees them from behind.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Mesh, ShaderMaterial } from './lib/three.js'

const MOST = 220
export class Eyes {
  constructor(map) {
    const g = this.g = new BufferGeometry(), corner = new Float32Array(MOST * 8), idx = []
    for (let i = 0; i < MOST; i++) { corner.set([-1, -1, 1, -1, 1, 1, -1, 1], i * 8); const k = i * 4; idx.push(k, k + 1, k + 2, k, k + 2, k + 3) }
    this.at = {}
    for (const k of ['position', 'way', 'ink']) g.setAttribute(k, this.at[k] = new BufferAttribute(new Float32Array(MOST * 12), 3))
    g.setAttribute('corner', new BufferAttribute(corner, 2)); g.setIndex(idx)
    this.look = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { map: { value: map }, much: { value: 1 } },
      vertexShader: `attribute vec2 corner; attribute vec3 way, ink; varying vec2 at; varying vec3 c;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.); float d = -p.z, front = dot(normalize(cameraPosition - position), way);
          at = corner * .5 + .5; c = ink * smoothstep(-.1, .45, front) * (1. - smoothstep(35., 75., d));
          p.xyz *= 1. - .07 / max(d, .2); p.xy += corner * max(.05, d * .0062); gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `uniform sampler2D map; uniform float much; varying vec2 at; varying vec3 c;
        void main() { float a = texture2D(map, at).a; gl_FragColor = vec4(c * a * much + vec3(a * a * a * much * .5) * c, 1.);
        #include <colorspace_fragment>
        }` })
    this.mesh = new Mesh(g, this.look); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5
    this.inks = {}
  }
  // l: who may have such eyes. Each gives them with gaze(put): a matrix, where they are in it, and the color.
  frame(l) {
    let n = 0
    const { position, way, ink } = this.at, put = (e, x, y, z, color) => {
      if (n >= MOST) return
      const c = this.inks[color] ??= new Color(color), s = Math.hypot(e[8], e[9], e[10]) || 1, a = e[0] * x + e[4] * y + e[8] * z + e[12], b = e[1] * x + e[5] * y + e[9] * z + e[13], d = e[2] * x + e[6] * y + e[10] * z + e[14]
      for (let i = 0, k = n++ * 12; i < 4; i++, k += 3) { position.array[k] = a; position.array[k + 1] = b; position.array[k + 2] = d; way.array[k] = -e[8] / s; way.array[k + 1] = -e[9] / s; way.array[k + 2] = -e[10] / s; ink.array[k] = c.r; ink.array[k + 1] = c.g; ink.array[k + 2] = c.b }
    }
    if (this.look.uniforms.much.value) for (const s of l) if (s.gaze && s.shown && !s.gone) s.gaze(put)
    this.g.setDrawRange(0, n * 6)
    if (n) for (const a of [position, way, ink]) a.needsUpdate = true
  }
}
