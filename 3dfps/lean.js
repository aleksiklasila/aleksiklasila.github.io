// The same look for much less work, for devices that paint slowly: an Xbox in its
// browser, old phones, and whatever has no graphics chip. All light is worked out
// at the corners. Each pixel is left with its picture, the sun's shadow, and the
// puddles where it is wet.
import { ShaderMaterial, DataTexture, LinearFilter, RepeatWrapping, Matrix4, Vector3, Color } from './lib/three.js'
import { ROW } from './light.js'
import { dice } from './shared.js'

// The tones of the big shaders, with roots in place of powers.
const TONE = `
vec3 tone(vec3 c) {
  c = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777) * (c * 2.25);
  c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .432951) + .238081);
  c = clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.);
  vec3 a = sqrt(c), b = sqrt(a); return clamp(.585122 * a + .78314 * b - .368263 * sqrt(b), 0., 1.);
}`
const HAZE = 'uniform vec3 fogInk, fogAt; float haze(float far) { return smoothstep(fogAt.x, fogAt.y, far); }'
const LIGHT = `
uniform vec3 sunAt, sunInk, above, below;
vec3 sunny(vec3 n) { return sunInk * max(dot(n, sunAt), 0.); }
vec3 sky(vec3 n) { return mix(below, above, n.y * .5 + .5); }`

// Soft spots that go on over the edges, for the puddles.
function spots() {
  const N = 256, r = dice(77), out = new Uint8Array(N * N * 4), sum = new Float32Array(N * N)
  // Red: both sizes for puddles. Green: only the large ones, for waves.
  for (const [cells, much] of [[32, .72], [128, .28]]) {
    const v = Array.from({ length: cells * cells }, () => r()), at = (x, y) => v[(y % cells) * cells + x % cells], s = t => t * t * (3 - 2 * t)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const a = x / N * cells, b = y / N * cells, i = Math.floor(a), j = Math.floor(b), p = s(a - i), q = s(b - j)
      const c = ((at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q)
      sum[y * N + x] += much * c
      if (cells === 32) out[(y * N + x) * 4 + 1] = c * 255
    }
  }
  sum.forEach((v, i) => { out[i * 4] = v * 255 })
  const t = new DataTexture(out, N, N)
  t.wrapS = t.wrapT = RepeatWrapping
  t.magFilter = t.minFilter = LinearFilter
  t.needsUpdate = true
  return t
}

export class Lean {
  constructor(air) {
    const v = value => ({ value })
    this.fog = { fogInk: v(new Color()), fogAt: v(new Vector3(60, 420, 0)) }
    this.lights = { sunAt: air.sun, sunInk: v(new Color()), above: v(new Color()), below: v(new Color()) }
    this.air = air
    this.shade = { shadeMap: v(null), shadeAt: v(new Matrix4()) }
    this.kept = {}
    this.pools = spots()
  }

  // The light of a map, after its shadow was drawn.
  weather(sun, dome, fog) {
    const l = this.lights
    l.sunInk.value.copy(sun.color).multiplyScalar(sun.intensity / Math.PI)
    l.above.value.copy(dome.color).multiplyScalar(dome.intensity / Math.PI)
    l.below.value.copy(dome.groundColor).multiplyScalar(dome.intensity / Math.PI)
    this.fog.fogInk.value.copy(fog.color)
    this.fog.fogAt.value.set(fog.near, fog.far, 0)
    this.shade.shadeMap.value = sun.shadow.map?.depthTexture || sun.shadow.map?.texture || null
    this.shade.shadeAt.value = sun.shadow.matrix
  }

  surface(kind, map, shine, wet, skyCode) {
    if (this.kept[kind]) return this.kept[kind]
    if (map) { map.updateMatrix(); if (map.anisotropy > 2) { map.anisotropy = 2; map.needsUpdate = true } }
    const { air } = this
    return this.kept[kind] = new ShaderMaterial({
      vertexColors: true, defines: { ...(map ? { PIC: 1 } : {}), ...(wet ? { WET: wet.toFixed(2) } : {}), ...(wet || shine > .2 ? { GLOSS: 1 } : {}) },
      uniforms: { ...this.fog, ...this.lights, ...this.shade, ...Object.fromEntries(['sun', 'skyLow', 'skyTop', 'glow', 'wet', 'lamps', 'lit', 'has'].map(k => [k, air[k]])), pic: { value: map || null }, picAt: { value: map?.matrix }, pools: { value: this.pools } },
      vertexShader: `
        attribute float id; uniform highp sampler2D lit; uniform float has, lamps, wet; uniform mat4 shadeAt; uniform mat3 picAt;
        varying vec3 base, sunned, shadeSpot; varying vec2 at; varying float far; varying vec3 ground;
        #ifdef GLOSS
          varying vec3 back;
        #endif
        ${LIGHT} ${skyCode.replace('vec3 sky(', 'vec3 above_(')} ${HAZE}
        void main() {
          vec3 b = has > .5 ? texelFetch(lit, ivec2(int(mod(id, ${ROW}.)), int(floor(id / ${ROW}.))), 0).rgb : vec3(.6, .6, .1);
          float ao = min(1., b.g * 1.25), open = min(1., b.r * 1.15);
          base = color * (sky(normal) * (.2 + .9 * open) * (.42 + .58 * ao) + vec3(1., .82, .58) * b.b * lamps * 2.1 * (.5 + .5 * ao));
          ${kind === 'screen' ? 'base += vec3(.062, .457, .8);' : ''}
          sunned = color * sunny(normal);
          vec4 q = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * q; far = haze(-q.z);
          #ifdef GLOSS
          vec3 eye = normalize(cameraPosition - position), r = reflect(-eye, normal); float g = 1. - max(dot(normal, eye), 0.), g2 = g * g;
          back = (r.y > 0. ? above_(r) : skyLow * .4) * (.04 + .8 * g2 * g2 * g) * open * open;
          #endif
          shadeSpot = (shadeAt * vec4(position + normal * .06, 1.)).xyz; shadeSpot.z -= .0006;
          #ifdef PIC
            at = (picAt * vec3(uv, 1.)).xy;
          #endif
          #ifdef WET
            ground = vec3(position.xz * .0071875, normal.y > .9 ? smoothstep(.45, .8, b.r) * WET * step(.001, wet) : 0.);
          #endif
        }`,
      fragmentShader: `
        uniform highp sampler2DShadow shadeMap; uniform sampler2D pic, pools; uniform float wet; uniform vec3 fogInk;
        varying vec3 base, sunned, shadeSpot; varying vec2 at; varying float far; varying vec3 ground; ${TONE}
        #ifdef GLOSS
          varying vec3 back;
        #endif
        void main() {
          vec3 light = base; float shine = ${shine.toFixed(3)};
          if (sunned.r > .004) light += sunned * texture(shadeMap, shadeSpot);
          #ifdef PIC
            light *= texture2D(pic, at).rgb;
          #endif
          #ifdef WET
            if (ground.z > 0.) { float pool = smoothstep(.62 - wet * .16, .74 - wet * .1, texture2D(pools, ground.xy).r) * ground.z, damp = ground.z * wet * .5; light *= 1. - .5 * max(pool, damp * .8); shine = mix(shine + damp * .3, 1., pool); }
          #endif
          #ifdef GLOSS
            light += back * shine;
          #endif
          gl_FragColor = vec4(mix(tone(light), fogInk, far), 1.);
        }`
    })
  }

  // Soldiers are small and have many corners: nothing at all is left to a pixel.
  cloth(own, bones) {
    return new ShaderMaterial({
      vertexColors: true, uniforms: { ...this.fog, ...this.lights, ...own, skyLow: this.air.skyLow },
      vertexShader: `
        attribute float bone; uniform mat4 bones[${bones}]; uniform float sunny_, room; uniform vec3 skyLow, fogInk_; varying vec3 ink; ${LIGHT} ${HAZE} ${TONE}
        void main() {
          mat4 own = bones[int(bone)]; vec3 n = normalize(mat3(own) * normal); vec4 w = modelMatrix * own * vec4(position, 1.), q = viewMatrix * w; gl_Position = projectionMatrix * q;
          vec3 l = color * (sky(n) * (.42 + .58 * room) + sunny(n) * sunny_ + vec3(1., .82, .58) * (1. - room) * .32) + .012;
          float r = 1. - max(dot(n, normalize(cameraPosition - w.xyz)), 0.); l += skyLow * r * r * r * (.1 + .22 * room);
          ink = mix(tone(l), fogInk, haze(-q.z));
        }`.replace('skyLow, fogInk_', 'skyLow'),
      fragmentShader: 'varying vec3 ink; void main() { gl_FragColor = vec4(ink, 1.); }'
    })
  }

  // The own gun and hands, in their own light.
  hands() {
    const v = value => ({ value })
    return new ShaderMaterial({
      vertexColors: true, uniforms: { sunAt: v(new Vector3(-.5, 1, .6).normalize()), sunInk: v(new Color()), above: v(new Color()), below: v(new Color()) },
      vertexShader: `varying vec3 ink; ${LIGHT} ${TONE} void main() { vec3 n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); ink = tone(color * (sky(n) + sunny(n)) + .012); }`,
      fragmentShader: 'varying vec3 ink; void main() { gl_FragColor = vec4(ink, 1.); }'
    })
  }
  static hold(m, sun, dome) {
    const u = m.uniforms
    u.sunInk.value.copy(sun.color).multiplyScalar(sun.intensity / Math.PI)
    u.above.value.copy(dome.color).multiplyScalar(dome.intensity / Math.PI)
    u.below.value.copy(dome.groundColor).multiplyScalar(dome.intensity / Math.PI)
  }
}
