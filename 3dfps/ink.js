// How everything is painted: like a drawn story. Flat patches of color with few
// tones, dark lines where edges are, cool shade against warm light, and a bright
// rim on whoever moves, so that one sees them at once. It costs little: the light
// of what is built is worked out at the corners, and a pixel is left with its
// picture, the sun's shadow and the lines.
import { ShaderMaterial, ShaderChunk, DataTexture, LinearFilter, RepeatWrapping, Matrix4, Vector3, Color, BufferAttribute, Mesh } from './lib/three.js'
import { ROW } from './light.js'
import { dice } from './shared.js'

// How much each surface shines, and how wet it gets.
const SHINE = { deck: .3, plate: .5, grate: .5, panel: .22, corr: .22, paint: .4, steel: .7, rust: .1, dark: .9, vent: .35, hazard: .35, concrete: .08, snow: .12, screen: .9, scrap: .3, crate: .06, planks: .08 }
const WET = { deck: 1, plate: .8, concrete: .8, dirt: .9, gravel: .5, planks: .5, grate: .3 }

// From light to a color on the screen. strong: how much color is left in it.
const TONE = `
vec3 tone(vec3 c, float strong) {
  c = max(c, 0.) * 1.3; c = c / (c + .155) * 1.019; c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, strong);
  return clamp(mix(c, c * c * (3. - 2. * c), .32), 0., 1.);
}`
// The same for all that is painted by a stock material.
ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `${TONE.replace('tone(', 'stockTone(')} vec3 CustomToneMapping( vec3 color ) { return pow(stockTone(color, 1.2), vec3(2.2)); }`)

// murk: a dark mist around where one can live. lived: those places, and from how far
// off it is there. Whoever is in it sees only what is right in front.
export const LIVES = 6
export const MURK = `uniform vec4 lived[${LIVES}]; uniform float off[${LIVES}]; uniform vec4 murkAt; uniform float murkT;
  float murk(vec3 p) {
    if (murkAt.w <= 0.) return 0.;
    float d = 99.; for (int i = 0; i < ${LIVES}; i++) { vec2 q = max(max(lived[i].xy - p.xz, p.xz - lived[i].zw), 0.); d = min(d, length(q) + off[i]); }
    d += sin(p.x * .43 + murkT * .31) * .7 + sin(p.z * .57 - murkT * .23 + p.x * .21) * .7;
    return smoothstep(murkAt.x, murkAt.y, d) * (1. - smoothstep(murkAt.z * .12, murkAt.z, p.y)) * murkAt.w;
  }`
const HAZE = `uniform vec3 fogInk, fogAt; ${MURK}
  float haze(float far, vec3 p) { return max(max(smoothstep(fogAt.x, fogAt.y, far), murk(p)), murk(cameraPosition) * smoothstep(1.5, 8., far) * .93); }`
const LINE = 'vec3(.055, .045, .075)'
// Threads and scratches, spots of camouflage (at.z below 0) or blood (above).
const GRAIN = `
vec3 grained(vec3 c, vec3 at, float much) {
  vec3 t = texture2D(grain, at.xy).rgb; c *= 1. + (t.r - .5) * .2 * much;
  if (at.z < -.01) { float g = t.g + (t.r - .5) * .04; c *= mix(vec3(1.), vec3(.6, .63, .6), smoothstep(.02, .05, g - 1. - at.z)) * mix(vec3(1.), vec3(1.24, 1.2, 1.12), smoothstep(.02, .05, .34 - g)); }
  else if (at.z > .01) { float b = t.b * .8 + t.g * .6 - 1.16 + at.z; c = mix(c, mix(vec3(.2, .014, .02), vec3(.085, .006, .012), smoothstep(.3, .34, b)), smoothstep(.1, .15, b) * .94); }
  return c;
}`
// Years of weather on all that was built, in patches. ao: how open it is.
const GRIME = `
vec2 grimeAt(vec3 p, vec3 n) { return abs(n.y) > .7 ? p.xz * .13 : vec2(p.x + p.z, p.y * .55) * .19; }
vec3 grimy(vec3 c, vec3 t, float ao, float wall) {
  float d = clamp(t.g * 1.7 - .62 + (1. - ao) * .55, 0., 1.) * .62 + t.b * wall * .34;
  return c * mix(vec3(1.), vec3(.58, .54, .56), smoothstep(.3, .35, d) * .32 + smoothstep(.55, .6, d) * .24);
}`
// The light in a hand: a bright middle, a ring around it, and less far off.
const TORCH = `
uniform vec3 torchAt, torchTo, torchInk;
vec3 torched(vec3 p, vec3 n) {
  if (torchInk.r < .001) return vec3(0.);
  vec3 l = p - torchAt; float d = length(l); l /= d; float a = dot(l, torchTo);
  return torchInk * (smoothstep(.86, .9, a) * .45 + smoothstep(.945, .96, a) * .55 + smoothstep(.5, .95, a) * .1) * (.35 + .65 * max(dot(n, -l), 0.)) / (1. + d * d * .009) * smoothstep(46., 20., d) * mix(.42, 1., smoothstep(.6, 5., d));
}`
const LIGHT = `
uniform vec3 sunAt, sunInk, above, below, lampInk;
vec3 sunny(vec3 n) { return sunInk * max(dot(n, sunAt), 0.); }
vec3 sky(vec3 n) { return mix(below, above, n.y * .5 + .5); }`
// Light on a body: two steps of sun, two of the sky, a bright rim and a hard spot
// where it shines. N, E: its normal and the way to the eye. open: how much sky
// there is, on: whether the sun gets there. gloss: how much it shines.
const BODY = `
vec3 bodied(vec3 c, vec3 N, vec3 E, vec3 up, float open, float on, float gloss) {
  float s = dot(N, sunAt), h = dot(N, up), lit = (smoothstep(.06, .1, s) * .74 + smoothstep(.56, .6, s) * .26) * on, a = smoothstep(-.34, -.28, h) * .55 + smoothstep(.42, .48, h) * .45, r = 1. - max(dot(N, E), 0.);
  vec3 l = mix(below * vec3(.66, .7, .86), above, a) * (.45 + .55 * open) + sunInk * lit * .85 + lampInk * (.25 + .8 * a) * (1. - open) * .42;
  vec3 o = c * (l + .03) + (above * (.12 + .2 * open) + sunInk * lit * .2) * smoothstep(.62, .68, r) * (.3 + .7 * a) * (.12 + c * .8);
  float p = max(dot(N, normalize(E + sunAt)) * step(.01, on * sunInk.r), dot(N, normalize(E + up)) * .975);
  return o + gloss * smoothstep(.925, .94, p) * (above * .24 + sunInk * on * .2);
}`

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

export class Ink {
  constructor(air) {
    const v = value => ({ value })
    this.fog = { fogInk: v(new Color()), fogAt: v(new Vector3(60, 420, 0)), lived: v(new Float32Array(LIVES * 4)), off: v(new Float32Array(LIVES).fill(99)), murkAt: v(new Float32Array([0, 1, 1, 0])), murkT: v(0) }
    this.lights = { sunAt: air.sun, sunInk: v(new Color()), above: v(new Color()), below: v(new Color()) }
    // What lamps shine like, and the light in someone's hand: where, which way, how much.
    this.lights.lampInk = v(new Color(1, .82, .58))
    this.torch = { torchAt: v(new Vector3()), torchTo: v(new Vector3(0, 0, -1)), torchInk: v(new Color(0, 0, 0)) }
    this.air = air
    // shadeBy: how wide the edge of a shadow is smoothed, 0 for one look only.
    this.shade = { shadeMap: v(null), shadeAt: v(new Matrix4()), shadeBy: v(0) }
    this.kept = {}
    this.pools = spots()
  }

  // The light of a map, after its shadow was drawn.
  weather(sun, dome, fog) {
    Ink.hold({ uniforms: this.lights }, sun, dome)
    this.fog.fogInk.value.copy(fog.color)
    this.fog.fogAt.value.set(fog.near, fog.far, 0)
    this.shade.shadeMap.value = sun.shadow.map?.depthTexture || sun.shadow.map?.texture || null
    this.shade.shadeAt.value = sun.shadow.matrix
  }

  // What is built. rim: how far it is to each edge of a face, see mesh.js.
  surface(kind, map, skyCode) {
    if (this.kept[kind]) return this.kept[kind]
    if (map) { map.updateMatrix(); if (map.anisotropy > 2) { map.anisotropy = 2; map.needsUpdate = true } }
    const { air } = this, wet = WET[kind] || 0, shine = SHINE[kind] ?? .05
    return this.kept[kind] = new ShaderMaterial({
      vertexColors: true, defines: { ...(map ? { PIC: 1 } : {}), ...(wet ? { WET: wet.toFixed(2) } : {}), ...(wet || shine > .2 ? { GLOSS: 1 } : {}) },
      uniforms: { ...this.fog, ...this.lights, ...this.torch, ...this.shade, ...Object.fromEntries(['sun', 'skyLow', 'skyTop', 'glow', 'wet', 'lamps', 'lit', 'has'].map(k => [k, air[k]])), pic: { value: map || null }, picAt: { value: map?.matrix }, pools: { value: this.pools }, grime: { value: air.grain } },
      vertexShader: `
        attribute vec4 rim; attribute float id; uniform highp sampler2D lit; uniform float has, lamps, wet; uniform mat4 shadeAt; uniform mat3 picAt;
        varying vec3 base, sunned, shadeSpot, place, side, own; varying vec2 at; varying float far; varying vec3 ground; varying vec4 old, edge;
        #ifdef GLOSS
          varying vec3 back;
        #endif
        ${LIGHT} ${skyCode.replace('vec3 sky(', 'vec3 above_(')} ${HAZE} ${GRIME}
        void main() {
          vec3 b = has > .5 ? texelFetch(lit, ivec2(int(mod(id, ${ROW}.)), int(floor(id / ${ROW}.))), 0).rgb : vec3(.6, .6, .1);
          float ao = min(1., b.g * 1.25), open = min(1., b.r * 1.15);
          base = color * (sky(normal) * (.5 + .6 * open) * (.52 + .48 * ao) + lampInk * b.b * lamps * 2.1 * (.5 + .5 * ao));
          ${kind === 'screen' ? 'base += vec3(.062, .457, .8);' : ''}
          edge = rim; old = vec4(grimeAt(position, normal), ao, step(abs(normal.y), .7));
          sunned = color * sunny(normal); own = color * (.55 + .45 * ao); side = normal; place = (modelMatrix * vec4(position, 1.)).xyz;
          vec4 q = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * q; far = haze(-q.z, place);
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
        uniform highp sampler2DShadow shadeMap; uniform highp float shadeBy; uniform sampler2D pic, pools; uniform float wet; uniform vec3 fogInk;
        varying vec3 base, sunned, shadeSpot; varying vec2 at; varying float far; varying vec3 ground; varying vec4 old, edge; uniform sampler2D grime; varying vec3 place, side, own; ${TONE} ${GRIME} ${TORCH}
        #ifdef GLOSS
          varying vec3 back;
        #endif
        // A clean drawn edge: four looks around the place, pulled together again.
        float shaded() {
          if (sunned.r <= .004) return 0.;
          if (shadeBy == 0.) return texture(shadeMap, shadeSpot);
          vec2 a = vec2(.5, 1.5) * shadeBy, b = vec2(1.5, -.5) * shadeBy;
          return smoothstep(.22, .78, .25 * (texture(shadeMap, shadeSpot + vec3(a, 0.)) + texture(shadeMap, shadeSpot - vec3(a, 0.)) + texture(shadeMap, shadeSpot + vec3(b, 0.)) + texture(shadeMap, shadeSpot - vec3(b, 0.))));
        }
        void main() {
          float shine = ${shine.toFixed(3)}, on = shaded();
          // Shade is cool.
          vec3 light = base * mix(vec3(.88, .95, 1.14), vec3(1.), on) + sunned * on + own * torched(place, side), t = texture2D(grime, old.xy).rgb;
          #ifdef PIC
            light *= texture2D(pic, at).rgb;
          #endif
          ${kind === 'screen' ? '' : 'light = grimy(light, t, old.z, old.w);'}
          #ifdef WET
            if (ground.z > 0.) { float pool = smoothstep(.68 - wet * .13, .7 - wet * .13, texture2D(pools, ground.xy).r) * ground.z, damp = ground.z * wet * .5; light *= 1. - .5 * max(pool, damp * .8); shine = mix(shine + damp * .3, 1., pool); }
          #endif
          #ifdef GLOSS
            light += back * shine;
          #endif
          // Worn and light along the edges, and a line at the very end.
          float d = min(min(edge.x, edge.y), min(edge.z, edge.w)), e = fwidth(d) + .0001, near = 1. - far;
          light *= 1. + .42 * near * (1. - smoothstep(.028, .04 + t.r * .06, d)) * min(1., .05 / e);
          light = mix(light, light * ${LINE}, near * (1. - smoothstep(.014, .014 + e, d)) * min(1., .03 / e));
          gl_FragColor = vec4(mix(tone(light, 1.2), fogInk, far), 1.);
        }`
    })
  }

  // Who moves on the map. own: their light and their bones.
  cloth(own, bones) {
    return new ShaderMaterial({
      vertexColors: true, uniforms: { ...this.fog, ...this.lights, ...this.torch, ...own, grain: { value: this.air.grain } },
      vertexShader: `attribute vec3 bone; attribute vec4 feel; uniform mat4 bones[${bones}]; varying vec3 ink, n, eye, place; varying vec4 at; varying float far; ${HAZE}
        void main() {
          mat4 own = bones[int(bone.x)] * (1. - bone.z) + bones[int(bone.y)] * bone.z; vec4 w = modelMatrix * own * vec4(position, 1.), q = viewMatrix * w; gl_Position = projectionMatrix * q;
          n = mat3(own) * normal; eye = cameraPosition - w.xyz; place = w.xyz; ink = color; at = feel; far = haze(-q.z, place);
        }`,
      fragmentShader: `uniform sampler2D grain; uniform vec3 fogInk, sunAt, sunInk, above, below, lampInk; uniform float sunny_, room; varying vec3 ink, n, eye, place; varying vec4 at; varying float far; ${TONE} ${GRAIN} ${BODY} ${TORCH}
        void main() { vec3 c = grained(ink, at.xyz, 1.), N = normalize(n); gl_FragColor = vec4(mix(tone(bodied(c, N, normalize(eye), vec3(0., 1., 0.), room, sunny_, at.w) + c * torched(place, N), 1.32), fogInk, far), 1.); }`
    })
  }
  // The line around them: the same body a little larger, seen from inside.
  line(own, bones) {
    return new ShaderMaterial({
      side: 1, uniforms: { ...this.fog, bones: own.bones },
      vertexShader: `attribute vec3 bone; uniform mat4 bones[${bones}]; varying float far; ${HAZE}
        void main() {
          mat4 own = bones[int(bone.x)] * (1. - bone.z) + bones[int(bone.y)] * bone.z; vec4 w = modelMatrix * own * vec4(position, 1.), q = viewMatrix * w;
          q.xyz += normalize(mat3(viewMatrix) * mat3(own) * normal) * clamp(-q.z * .0022, .004, .02); far = haze(-q.z, w.xyz); gl_Position = projectionMatrix * q;
        }`,
      fragmentShader: `uniform vec3 fogInk; varying float far; void main() { gl_FragColor = vec4(mix(${LINE}, fogInk, far), 1.); }`
    })
  }

  // The own gun and hands, in their own light.
  hands() {
    const v = value => ({ value })
    return new ShaderMaterial({
      vertexColors: true, uniforms: { sunAt: v(new Vector3(-.5, 1, .6).normalize()), sunInk: v(new Color()), above: v(new Color()), below: v(new Color()), lampInk: this.lights.lampInk, grain: v(this.air.grain) },
      vertexShader: 'attribute vec4 feel; varying vec3 ink, n, eye; varying vec4 at; void main() { n = normalMatrix * normal; vec4 q = modelViewMatrix * vec4(position, 1.); eye = -q.xyz; at = feel; gl_Position = projectionMatrix * q; ink = color; }',
      fragmentShader: `uniform sampler2D grain; uniform vec3 sunAt, sunInk, above, below, lampInk; varying vec3 ink, n, eye; varying vec4 at; ${TONE} ${GRAIN} ${BODY}
        void main() { gl_FragColor = vec4(tone(bodied(grained(ink, at.xyz, 1. - at.w * .5), normalize(n), normalize(eye), vec3(0., 1., 0.), 1., 1., at.w), 1.25), 1.); }`
    })
  }
  handLine() {
    return this.kept.handLine ??= new ShaderMaterial({ side: 1, vertexShader: 'attribute vec3 puff; void main() { vec4 q = modelViewMatrix * vec4(position, 1.); q.xyz += normalize(normalMatrix * puff) * clamp(-q.z * .0024, .0005, .003); gl_Position = projectionMatrix * q; }', fragmentShader: `void main() { gl_FragColor = vec4(${LINE}, 1.); }` })
  }

  static hold(m, sun, dome) {
    const u = m.uniforms
    u.sunInk.value.copy(sun.color).multiplyScalar(sun.intensity / Math.PI)
    u.above.value.copy(dome.color).multiplyScalar(dome.intensity / Math.PI)
    u.below.value.copy(dome.groundColor).multiplyScalar(dome.intensity / Math.PI)
  }
}

// Which way each corner goes when a thing gets larger: the mean of all faces that
// meet there, or its line would be open at the corners.
export function puffed(g) {
  if (g.attributes.puff) return g
  const p = g.attributes.position.array, n = g.attributes.normal.array, out = new Float32Array(p.length), at = new Map(), who = new Int32Array(p.length / 3)
  for (let i = 0; i < who.length; i++) {
    const k = Math.round(p[i * 3] * 5000) * 73856093 ^ Math.round(p[i * 3 + 1] * 5000) * 19349663 ^ Math.round(p[i * 3 + 2] * 5000) * 83492791
    let o = at.get(k); if (o === undefined) at.set(k, o = i)
    who[i] = o
    for (let j = 0; j < 3; j++) out[o * 3 + j] += n[i * 3 + j]
  }
  for (let i = 0; i < who.length; i++) for (let j = 0; j < 3; j++) out[i * 3 + j] = out[who[i] * 3 + j]
  for (let i = 0; i < who.length; i++) if (!(Math.hypot(out[i * 3], out[i * 3 + 1], out[i * 3 + 2]) > .001)) for (let j = 0; j < 3; j++) out[i * 3 + j] = n[i * 3 + j]
  g.setAttribute('puff', new BufferAttribute(out, 3))
  return g
}
// The same lines for a gun or hand made of several parts.
export function lined(o, material) {
  const l = []
  o.traverse(m => { if (m.isMesh && m.geometry.attributes.feel) l.push(m) })
  for (const m of l) { const e = new Mesh(puffed(m.geometry), material); e.frustumCulled = false; m.add(e) }
  return o
}
