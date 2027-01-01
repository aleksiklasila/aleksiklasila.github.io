// Plays what noises.js makes: where it is, how far, what is in between, and what
// the place around it gives back.
import { clamp } from './shared.js'
import { render, many, loads, GUNS, GROUND, NAMES, RATE } from './noises.js'
let ctx = null, out = null, world = null, soft = null, dim = null, wind = null, air = null, hum = null
export const sound = { on: true, level: .8 }
// Where those who listen are. With a split screen the nearest one counts.
let ears = [{ x: 0, y: 0, z: 0, yaw: 0 }]

// ---- what is made already. All of them together take seconds, on a phone many,
// so a helper does it aside, see sounder.js. Without one it is done here, a little
// at a time.
const made = new Map(), turn = {}
let helper = null
function keep(kind, n, l) {
  const b = ctx.createBuffer(l.length, l[0].length, RATE)
  l.forEach((d, i) => b.getChannelData(i).set(d))
  made.set(kind + n, b)
  return b
}
// While the helper is at it, another one of the same kind will do, or none: a
// picture that stops would be worse than a sound that is missing.
const get = (kind, n) => made.get(kind + n) || made.get(kind + 0) || (helper ? null : keep(kind, n, render(kind, n)))
// Never the same one twice in a row.
function some(kind) {
  const n = many(kind)
  turn[kind] = n < 2 ? 0 : ((turn[kind] ?? Math.random() * n | 0) + 1 + (Math.random() * (n - 1) | 0)) % n
  return get(kind, turn[kind])
}
function prepare() {
  // One of each first, and of those what a match starts with.
  const l = [], soon = k => GUNS[k] || /^(tap|go|swap|hit|headhit|kill|hurt|step|hit-|open|closed|far)/.test(k) ? 0 : 1
  for (let n = 0; n < 5; n++) for (const k of [...NAMES].sort((a, b) => soon(a) - soon(b))) if (n < many(k)) l.push([k, n])
  const here = () => {
    helper = null
    const left = l.filter(([k, n]) => !made.has(k + n)), next = () => { const o = left.shift(); if (!o) return; if (!made.has(o[0] + o[1])) keep(...o, render(...o)); setTimeout(next, 30) }
    setTimeout(next, 60)
  }
  try {
    helper = new Worker(new URL('./sounder.js', import.meta.url), { type: 'module' })
    helper.onmessage = ({ data: { kind, n, d, done } }) => { if (done) { helper?.terminate(); helper = null } else keep(kind, n, d) }
    helper.onerror = here
    helper.postMessage(l)
  } catch { here() }
}

export function unlock() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)()
      wire(ctx)
      prepare()
    }
    if (ctx.state !== 'running') ctx.resume()
  } catch { }
}
// out: all of it. world: what is heard out there, dim: how clearly. soft: what
// makes room for one's own gun.
function wire(c) {
  const glue = c.createDynamicsCompressor(), top = c.createWaveShaper(), line = new Float32Array(1025)
  // Slow enough to let the crack through, and quick to let go again.
  glue.threshold.value = -16; glue.knee.value = 10; glue.ratio.value = 3.5; glue.attack.value = .006; glue.release.value = .14
  for (let i = 0; i < 1025; i++) { const x = i / 512 - 1, a = Math.abs(x); line[i] = Math.sign(x) * (a < .6 ? a : .6 + .38 * Math.tanh((a - .6) / .38)) }
  top.curve = line
  out = c.createGain(); out.gain.value = sound.on ? sound.level : 0
  out.connect(glue).connect(top).connect(c.destination)
  dim = c.createBiquadFilter(); dim.type = 'lowpass'; dim.frequency.value = 20000; dim.Q.value = .4
  world = c.createGain(); world.connect(dim).connect(out)
  soft = c.createGain(); soft.connect(world)
  // The air of a place, always there.
  const hiss = c.createBuffer(2, c.sampleRate * 4, c.sampleRate)
  for (let k = 0; k < 2; k++) {
    // Pink, that is easier on the ear than white. The end runs into the start.
    const d = hiss.getChannelData(k), n = d.length, lap = n >> 3
    let a = 0, b = 0, e = 0
    const l = Float32Array.from({ length: n + lap }, () => { const w = Math.random() * 2 - 1; a = .997 * a + .03 * w; b = .963 * b + .06 * w; e = .57 * e + .2 * w; return (a + b + e + w * .04) * .8 })
    for (let i = 0; i < n; i++) d[i] = i < lap ? l[i] * Math.sqrt(i / lap) + l[n + i] * Math.sqrt(1 - i / lap) : l[i]
  }
  const s = c.createBufferSource(), slow = c.createOscillator(), slower = c.createOscillator(), much = c.createGain(), more = c.createGain()
  air = c.createBiquadFilter(); air.type = 'lowpass'; air.frequency.value = 420
  wind = c.createGain(); wind.gain.value = 0
  s.buffer = hiss; s.loop = true
  slow.frequency.value = .11; slower.frequency.value = .047; much.gain.value = 130; more.gain.value = 90
  slow.connect(much).connect(air.frequency); slower.connect(more).connect(air.frequency)
  // No rumble: that belongs to the guns.
  const thin = c.createBiquadFilter(); thin.type = 'highpass'; thin.frequency.value = 170
  s.connect(air).connect(thin).connect(wind).connect(soft)
  // Below ground and in ships something always runs.
  const o = [c.createOscillator(), c.createOscillator()], low = c.createBiquadFilter()
  hum = c.createGain(); hum.gain.value = 0; low.type = 'lowpass'; low.frequency.value = 210
  o[0].type = o[1].type = 'triangle'; o[0].frequency.value = 55; o[1].frequency.value = 82.7
  for (const x of [...o, s, slow, slower]) x.start()
  o[0].connect(low); o[1].connect(low); low.connect(hum).connect(soft)
}
// The pitch of the wind, how much of it, and how much runs somewhere.
const AIR = { yard: [520, .024, 0], rig: [560, .04, .002], bridge: [640, .04, 0], dune: [760, .026, 0], missile: [950, .022, 0], lock: [420, .014, .003], park: [700, .02, 0], apex: [620, .046, 0], ice: [900, .042, 0], house: [500, .022, 0], street: [480, .02, 0], tunnel: [380, .02, .005], cube: [360, .015, .007], ferry: [420, .022, .006] }
let place = null
export function mix(playing, site) {
  place = playing && site || null
  if (!ctx) return
  out.gain.setTargetAtTime(sound.on ? sound.level : 0, ctx.currentTime, .05)
  breeze()
}
// Under a roof the wind stays outside.
function breeze() {
  const [f, v, h] = AIR[place] || [480, .02, 0], t = ctx.currentTime
  wind.gain.setTargetAtTime(v * (place ? 1 - inside * .6 : .6), t, .6)
  air.frequency.setTargetAtTime(f * (1 - inside * .4), t, .6)
  hum.gain.setTargetAtTime(h * (.5 + inside * .5), t, .6)
}
export const listen = l => { if (l.length) ears = l }

// ---- the place around the first one who listens
let inside = 0, looked = 0, solid = null
const hit = {}
// How closed a place is: 0 in the open, 1 in a room.
function closedness(w, x, y, z) {
  let n = w.ray(x, y, z, 0, 1, 0, 14) < 14 ? .5 : 0
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .2; if (w.ray(x, y, z, Math.cos(a), .12, Math.sin(a), 16) < 16) n += .0625 }
  return clamp((n - .35) / .55, 0, 1)
}
// Has to be called now and then with the solid world.
export function feel(w) {
  solid = w
  if (!ctx || performance.now() - looked < 220) return
  looked = performance.now()
  inside += (closedness(w, ears[0].x, ears[0].y, ears[0].z) - inside) * .45
  breeze()
  if (sound.on && ctx.state === 'running') live()
}
const BARE = { yard: 'dirt', rig: 'metal', bridge: 'metal', dune: 'dirt', missile: 'dirt', park: 'dirt', ice: 'snow', house: 'wood', ferry: 'metal', cube: 'metal' }
// What someone stands on, and what a bullet has met.
export function ground(p) {
  if (!solid) return 'stone'
  hit.box = null
  solid.ray(p.x, p.y + .3, p.z, 0, -1, 0, .9, hit)
  return GROUND[hit.box?.m] || BARE[place] || 'stone'
}
export function struck(x, y, z, d) {
  if (!solid) return 'stone'
  hit.box = null
  solid.ray(x - d[0] * .3, y - d[1] * .3, z - d[2] * .3, ...d, .6, hit)
  return GROUND[hit.box?.m] || BARE[place] || 'stone'
}

// ---- playing
// How far things carry: at this many metres they are half as loud.
const REACH = { boom: 24, near: 9, thud: 16, roar: 14, gate: 13, burst: 12 }
const TOLD = new Set(['hit', 'headhit', 'kill', 'multi'])
const last = {}, going = new Set(), tails = {}
let busy = 0

// Where it is for the ears: how loud, which side, how dull, how far.
function spot(at, reach) {
  let ear = ears[0], d = Infinity
  for (const e of ears) { const l = Math.hypot(at.x - e.x, at.y - e.y, at.z - e.z); if (l < d) { d = l; ear = e } }
  const dx = at.x - ear.x, dz = at.z - ear.z, side = d > .8 ? clamp((dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / d, -1, 1) : 0
  // What is behind is a little duller, so that front and back differ.
  const back = d > .8 ? clamp((dx * Math.sin(ear.yaw) + dz * Math.cos(ear.yaw)) / d, 0, 1) : 0
  return { d, back, v: 1 / (1 + (d / reach) ** 1.35), pan: side * (ears.length > 1 ? .3 : .85), wall: !!solid && d > 1.5 && d < 90 && !solid.sees(ear.x, ear.y, ear.z, at.x, at.y + (at.up ?? .4), at.z) }
}
function start(buffer, v, { to = out, late = 0, rate = 1, pan = 0, cut = 0, who } = {}) {
  if (!buffer || busy > 56 && v < .25 || v < .004) return
  const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime + late
  s.buffer = buffer; s.playbackRate.value = rate; g.gain.value = v
  let end = s
  if (cut && cut < 17000) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = .5; f.frequency.value = cut; end = end.connect(f) }
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; end = end.connect(p) }
  end.connect(g).connect(to)
  const o = { s, g, t, who }
  s.onended = () => { busy--; going.delete(o); g.disconnect() }
  busy++; going.add(o)
  s.start(t)
  return o
}
// One tail for each gun: the next shot takes the place of the last one, or
// they would pile up.
function tail(kind, v, who, o) {
  const t = ctx.currentTime + (o.late || 0), was = tails[who]
  for (const x of was || []) if (x) x.g.gain.setTargetAtTime(0, t, .05)
  const put = (k, v) => v > .01 && start(some(k + '-' + kind), v, { ...o, rate: (o.rate || 1) * (.95 + Math.random() * .1) })
  tails[who] = [put('open', v * (1 - inside)), put('closed', v * inside * 1.15)]
}
// Something loud makes the rest step back for a moment.
function duck(v, time) {
  const g = soft.gain, t = ctx.currentTime
  g.cancelScheduledValues(t); g.setTargetAtTime(1 - v, t, .01); g.setTargetAtTime(1, t + time, .25)
}
// After a blast close by the world is dull for a while.
function stun(v) {
  const f = dim.frequency, t = ctx.currentTime
  f.cancelScheduledValues(t); f.setValueAtTime(Math.min(f.value, 20000), t)
  f.setTargetAtTime(20000 * (1 - v) ** 2 + 500, t + .06, .05); f.setTargetAtTime(20000, t + .35 + v * .7, .45)
  start(some('ear'), v * v)
}

// at: where it is, or nothing for what is in one's own head. who: whose it is.
// up: how much higher than usual.
export function play(kind, v = 1, at, who, up = 1) {
  if (!sound.on || !ctx || ctx.state !== 'running' || !many(kind)) return
  const gun = GUNS[kind]
  if (gun) noisy = ctx.currentTime
  const key = at ? kind : kind + '!'
  // The same sound many times at once would only get louder.
  if (ctx.currentTime - (last[key] ?? -1) < .028) return
  const rate = up * (.975 + Math.random() * .05)
  if (!at) {
    last[key] = ctx.currentTime
    // A hit comes with the crack of one's own gun, so it waits until that is over.
    start(some(kind), v * (gun?.loud ?? 1), { rate, late: TOLD.has(kind) ? .045 : 0 })
    if (gun) { tail(gun.big, v * gun.loud * .42, 'me', { to: world, rate: 1 }); duck(.45, .12) }
    if (gun && !QUIET.has(kind)) casing(kind)
    return
  }
  const reach = REACH[kind] || (gun ? 13 : 9), p = spot(at, reach), wide = gun?.big || kind === 'boom' && 'blast'
  // Whoever shoots right next to one is as loud as one's own gun.
  if (gun) v *= 1 + 1.7 * Math.exp(-((p.d / 7) ** 2))
  v *= p.v * (gun?.loud ?? 1) * (p.wall ? wide ? .72 : .6 : 1)
  // Fights far away are a background, not every single shot of them.
  if (v < .015 || gun && p.d > 25 && ctx.currentTime - (last.far ?? -1) < .07) return
  if (gun && p.d > 25) last.far = ctx.currentTime
  last[key] = ctx.currentTime
  const dull = clamp(p.d / 95, 0, 1), cut = (17000 * (1 - dull) ** 2 + 900) * (p.wall ? .22 : 1) * (1 - p.back * .35)
  // Sound needs its time, which tells how far a shot was.
  const o = { to: wide || kind.startsWith('step') ? world : soft, pan: p.pan, late: wide ? Math.min(.35, p.d / 343) : 0, rate, cut }
  if (!wide) { start(some(kind), v, o); return }
  // Close by it is the gun, far away it is the place.
  const away = clamp((p.d - 14) / 38, 0, 1)
  start(some(kind), v * Math.cos(away * Math.PI / 2), o)
  if (away > 0) start(some('far-' + wide), v * 1.8 * Math.sin(away * Math.PI / 2), { ...o, cut: p.wall ? 1500 : 0, pan: p.pan * .8 })
  // What is far has its tail in it already.
  if (away < .7) tail(wide, v * .4 * (1 - away), who ?? kind, { ...o, pan: p.pan * .5, cut: p.wall ? 2600 : 0 })
  if (kind === 'boom') { duck(.6 * Math.min(1, v), .3); if (p.d < 9) stun((1 - p.d / 9) * (p.wall ? .5 : .9)) }
}
// The empty case lands a moment after the shot, on whatever is there.
const QUIET = new Set(['anvil', 'snub', 'longline']), HARD = { metal: 1, stone: .8, wood: .55, dirt: .12, snow: .06 }
let fell = 0
function casing(kind) {
  const e = ears[0], g = GUNS[kind], v = HARD[ground({ x: e.x, y: e.y - 1.5, z: e.z })] * .07
  // A few of them are enough for the ear.
  if (v < .03 || ctx.currentTime - fell < .3) return
  fell = ctx.currentTime
  start(some(g.big === 'high' ? 'hull' : 'case'), v, { to: soft, late: .36 + Math.random() * .16, rate: (g.big === 'low' ? 1.18 : 1) * (.9 + Math.random() * .2), pan: .25 + Math.random() * .4 })
}
// Now and then the place itself is heard, from somewhere far, but only while
// nobody shoots.
const LIFE = { yard: ['creak', 'gust'], rig: ['creak', 'gull', 'gust'], bridge: ['creak', 'gust'], dune: ['gust'], missile: ['bird', 'gust', 'bird'], lock: ['creak'], ice: ['gust'], house: ['creak', 'gust'], street: ['gust'], tunnel: ['drip', 'drip', 'creak'], cube: ['creak', 'drip'], ferry: ['creak', 'creak', 'drip'] }
let lively = 0, noisy = 0
function live() {
  const t = ctx.currentTime, l = LIFE[place]
  if (!l || t < lively) return
  if (t - noisy < 5) { lively = t + 5; return }
  if (lively) start(some(l[Math.random() * l.length | 0]), .05 + Math.random() * .06, { to: soft, pan: Math.random() * 1.6 - .8, rate: .85 + Math.random() * .3, cut: 3800 })
  lively = t + 25 + Math.random() * 35
}
// Puts in a new magazine, or whatever this gun wants, in the time that it takes.
export function reload(w, v, at, who) {
  if (!sound.on || !ctx || ctx.state !== 'running') return
  hush(who)
  const p = at && spot(at, 9), o = p ? { to: soft, pan: p.pan, cut: p.wall ? 2200 : 14000 } : { to: out }
  if (p) v *= p.v * (p.wall ? .6 : 1)
  if (v > .015) for (const [k, share] of loads(w.key)) start(some(k), v, { ...o, late: share * w.reload, rate: .96 + Math.random() * .08, who })
}
// Whoever stops loading does not finish the rest of it.
export function hush(who) { for (const o of going) if (o.who === who && o.who !== undefined && o.t > ctx.currentTime + .02) o.s.stop() }
