// What everything sounds like, worked out as plain numbers: no files, and
// nothing here needs a browser, so tools/hear.mjs can measure it. sound.js plays it.
//
// A shot is built the way the big shooters do it: a crack for the ear, a punch
// for the chest, a body of its own for each gun, the metal of the action, and the
// place around it as a tail apart from the rest (tail and far, below).
import { dice } from './shared.js'
export const RATE = 48000
const TAU = Math.PI * 2
let rnd = Math.random
const some = (a, b) => a + rnd() * (b - a)

// ---- the parts. In all of them: at is when, d how long until it is 20 dB down, v how loud
// its peak is.
const room = s => new Float32Array(Math.ceil(s * RATE))
function lay(b, l, at, v) {
  let top = 1e-9
  for (const x of l) top = Math.max(top, Math.abs(x))
  const k = v / top, from = Math.round(at * RATE)
  for (let i = 0; i < l.length && from + i < b.length; i++) b[from + i] += l[i] * k
}
const long = (b, at, d) => Math.max(1, Math.min(b.length - Math.round(at * RATE), Math.ceil(d * 3 * RATE)))
const swell = (i, a, d) => { const t = i / RATE; return t < a ? t / a : Math.exp((a - t) * 2.303 / d) }
// A filter that can move while it runs. pass: low, band or high.
function filter(x, pass, f, to = f, q = .7, glide = x.length / RATE) {
  let s1 = 0, s2 = 0, g = 0, a1 = 0, a2 = 0
  const k = 1 / q, n = glide * RATE
  for (let i = 0; i < x.length; i++) {
    if (!(i & 15)) { g = Math.tan(Math.PI * Math.min(.45, f * (to / f) ** Math.min(1, i / n) / RATE)); a1 = 1 / (1 + g * (g + k)); a2 = g * a1 }
    const v3 = x[i] - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + g * v1
    s1 = 2 * v1 - s1; s2 = 2 * v2 - s2
    x[i] = pass === 'low' ? v2 : pass === 'band' ? v1 * k : x[i] - k * v1 - v2
  }
  return x
}
function noise(b, pass, f, to, d, v, { at = 0, q = .7, a = .0004 } = {}) {
  const l = new Float32Array(long(b, at, d + a))
  for (let i = 0; i < l.length; i++) l[i] = rnd() * 2 - 1
  filter(l, pass, f, to, q, d * 1.5)
  for (let i = 0; i < l.length; i++) l[i] *= swell(i, a, d)
  lay(b, l, at, v)
}
// A tone that falls fast from one pitch to another: a kick.
function thump(b, from, to, drop, d, v, { at = 0, a = .0012 } = {}) {
  const l = new Float32Array(long(b, at, d + a))
  let p = 0
  for (let i = 0; i < l.length; i++) { p += (to + (from - to) * Math.exp(-i / RATE / drop)) / RATE; l[i] = Math.sin(p * TAU) * swell(i, a, d) }
  lay(b, l, at, v)
}
// Struck metal: a few tones that do not fit together, the higher the shorter.
function ring(b, f, d, v, { at = 0, set = [1, 1.52, 2.27, 3.13, 4.41], a = .0003 } = {}) {
  const l = new Float32Array(long(b, at, d))
  set.forEach((m, n) => { const w = f * m * some(.985, 1.015) * TAU / RATE, p = rnd() * TAU, e = d / (1 + n * .5), k = some(.6, 1) / (1 + n * .35); for (let i = 0; i < l.length; i++) l[i] += Math.sin(w * i + p) * swell(i, a, e) * k })
  lay(b, l, at, v)
}
// Two pieces of a gun that meet: a tick, a short ring, a little wood below.
function clack(b, at, f, v, heavy = .5) {
  noise(b, 'band', f * 1.6, f, .012, v, { at, q: 1.1 })
  ring(b, f, .03, v * .4, { at: at + .001 })
  noise(b, 'band', 360, 240, .03, v * heavy * 1.35, { at: at + .002, q: .8 })
}
const slide = (b, at, d, from, to, v) => noise(b, 'band', from, to, d, v, { at, q: 1.6, a: d * .6 })
// Notes, for what is told rather than heard.
function note(b, f, at, d, v, soft = .25) {
  const l = new Float32Array(long(b, at, d))
  for (let i = 0; i < l.length; i++) { const p = i / RATE * f * TAU, e = swell(i, .004, d); l[i] = (Math.sin(p) + soft * Math.sin(p * 2) * e + soft * .5 * Math.sin(p * 3) * e * e) * e }
  lay(b, l, at, v)
}
// A throat: a rough buzz and some breath through the shapes of a mouth.
function voice(b, { at = 0, from, to, l: len, v, mouth, end = mouth, rough = .3, breath = .3, beat = 0, a = .06, up = 1, dark = 0 }) {
  const n = Math.min(b.length - Math.round(at * RATE), Math.ceil(len * RATE)), src = new Float32Array(n), all = new Float32Array(n)
  let p = 0, shake = 0
  for (let i = 0; i < n; i++) {
    const t = i / n
    if (!(i % 240)) shake += (rnd() * 2 - 1 - shake) * .35
    const f = from * (to / from) ** t * (1 + (up - 1) * Math.sin(Math.PI * t)) * (1 + shake * rough * .35)
    p += f / RATE
    const cycle = p % 1, half = Math.floor(p) % 2 ? 1 - rough : 1
    const flap = beat ? .25 + .75 * Math.max(0, Math.sin(i / RATE * beat * TAU)) : 1
    src[i] = ((cycle < .55 ? Math.sin(cycle / .55 * Math.PI) ** 2 : 0) * 1.6 - .44) * half * flap + (rnd() * 2 - 1) * breath * (.4 + .6 * (cycle < .55)) * flap
  }
  mouth.forEach((f, k) => { const l = filter(src.slice(), 'band', f, end[k], 5 + k * 2); for (let i = 0; i < n; i++) all[i] += l[i] / (1 + k * .55) })
  for (let i = 0; i < n; i++) { const t = i / RATE; all[i] = Math.tanh(all[i] * 2.2) * Math.min(1, t / a) * Math.min(1, (n - i) / RATE / (len * .45)) }
  if (dark) filter(all, 'low', dark)
  lay(b, all, at, v)
}
// Pushes everything into a soft ceiling: louder and thicker without a higher peak.
function press(b, k) { const m = Math.tanh(k); for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * k) / m }
// Nothing below what can be heard, no click at the end, and the peak where it should be.
function done(b, top = .9) {
  filter(b, 'high', 24)
  const n = Math.min(b.length, RATE * .02 | 0)
  for (let i = 0; i < n; i++) b[b.length - 1 - i] *= i / n
  let m = 1e-9
  for (const x of b) m = Math.max(m, Math.abs(x))
  for (let i = 0; i < b.length; i++) b[i] *= top / m
  return b
}

// ---- guns
// crack: where the crack starts and how loud. punch: from, to, how long, how loud.
// body: the pitch of the noise, how long, how loud. bite: what makes it recognisable:
// a narrow band, its width, how loud. metal: the action, its pitch and how loud. loud: next to
// the others. big: which tail it gets. hot: how hard it is pressed. more: what comes after.
const pump = (at, f, v) => b => { slide(b, at, .05, f * .7, f * 1.1, v * .5); clack(b, at + .05, f, v); slide(b, at + .13, .05, f * 1.1, f * .8, v * .5); clack(b, at + .19, f * .85, v * 1.1, .8) }
const bolt = (at, f, v) => b => { clack(b, at, f * 1.2, v * .8); slide(b, at + .05, .07, f * .8, f * 1.3, v * .6); clack(b, at + .14, f, v); slide(b, at + .27, .07, f * 1.3, f * .8, v * .6); clack(b, at + .37, f * .9, v * 1.1, .8) }
export const GUNS = {
  // Rifles
  mako: { crack: [3000, .75], punch: [175, 58, .085, 1], body: [1500, .085, .8], bite: [1100, 1.9, .7], metal: [2500, .16], loud: .8, big: 'mid', hot: 2 },
  ridge: { crack: [2100, .8], punch: [150, 47, .12, 1.15], body: [1050, .12, .95], bite: [640, 2, .95], metal: [1750, .2], loud: .94, big: 'mid', hot: 2.5 },
  kestrel: { crack: [3200, .55], punch: [165, 60, .075, .9], body: [1750, .075, .75], bite: [1300, 2.6, .85], metal: [2900, .14], loud: .8, big: 'mid', hot: 1.9 },
  talon: { crack: [3000, .75], punch: [190, 66, .06, .95], body: [1900, .06, .9], bite: [1950, 1.8, .7], metal: [3100, .18], loud: .78, big: 'mid', hot: 2.2 },
  trident: { crack: [3300, 1], punch: [180, 62, .065, 1], body: [1350, .065, .75], bite: [820, 2.6, .75], metal: [2700, .2], loud: .82, big: 'mid', hot: 2 },
  // Submachine guns
  wasp: { crack: [3900, .7], punch: [205, 78, .05, .85], body: [2100, .05, .85], bite: [1700, 2, .4], metal: [3300, .26], loud: .68, big: 'low', hot: 1.8 },
  hornet: { crack: [4300, .55], punch: [190, 84, .042, .8], body: [1700, .045, .8], bite: [2300, 2.4, .35], metal: [3800, .3], loud: .62, big: 'low', hot: 1.6 },
  tug: { crack: [2300, .55], punch: [150, 56, .08, 1.1], body: [1000, .07, .9], bite: [500, 2.2, .85], metal: [2000, .28], loud: .74, big: 'low', hot: 2 },
  // Shotguns
  breaker: { crack: [1700, .75], punch: [135, 40, .17, 1.25], body: [950, .17, 1.15], bite: [480, 1.1, .5], metal: [1500, .1], loud: 1.05, big: 'high', hot: 3, more: pump(.3, 1500, .26), long: .95 },
  squall: { crack: [1900, .8], punch: [150, 46, .12, 1.15], body: [1150, .13, 1.1], bite: [720, 1.2, .5], metal: [1900, .24], loud: .98, big: 'high', hot: 2.7 },
  snub: { crack: [1500, .85], punch: [145, 38, .16, 1.2], body: [1150, .2, 1.25], bite: [820, .9, .6], metal: [1300, .1], loud: 1.08, big: 'high', hot: 3.4 },
  // The long ones
  longline: { crack: [2700, 1.3], punch: [150, 36, .2, 1.3], body: [900, .19, 1], bite: [1300, 1.3, .7], metal: [1600, .1], loud: 1.12, big: 'high', hot: 3, more: bolt(.5, 1900, .2), long: 1.15 },
  harpoon: { crack: [2000, 1], punch: [140, 38, .17, 1.25], body: [820, .21, 1.15], bite: [540, 1.5, .9], metal: [1450, .26], loud: 1.05, big: 'high', hot: 2.8 },
  marlin: { crack: [3000, 1.1], punch: [175, 52, .1, .95], body: [1200, .11, .9], bite: [1750, 2, .9], metal: [2200, .22], loud: .95, big: 'mid', hot: 2.3 },
  // Machine guns
  drum: { crack: [2300, .7], punch: [155, 50, .1, 1.1], body: [1250, .08, .9], bite: [980, 2.4, .8], metal: [2100, .5], loud: .88, big: 'mid', hot: 2.4 },
  barge: { crack: [2000, .75], punch: [145, 46, .115, 1.15], body: [850, .125, .85], bite: [400, 2.2, 1.05], metal: [1600, .26], loud: .92, big: 'mid', hot: 2.5 },
  // Small ones
  stub: { crack: [3000, .72], punch: [200, 74, .055, .9], body: [1550, .065, .9], bite: [1350, 2, .45], metal: [3200, .3], loud: .7, big: 'low', hot: 1.8 },
  anvil: { crack: [2300, 1], punch: [180, 48, .12, 1.05], body: [1150, .13, 1], bite: [900, 2.8, 1], metal: [2400, .1], loud: .98, big: 'mid', hot: 2.6 },
  sprat: { crack: [4500, .75], punch: [215, 88, .038, .8], body: [2300, .04, .85], bite: [2700, 2.2, .4], metal: [4100, .28], loud: .6, big: 'low', hot: 1.7 }
}
function shot(o) {
  const b = room(o.long || Math.max(.3, o.body[1] * 3.2)), r = some(.96, 1.04), [c, cv] = o.crack, [pf, pt, pd, pv] = o.punch, [f, d, v] = o.body
  noise(b, 'high', c * r, c * .6, .009, cv, { a: .0001 })
  noise(b, 'band', c * .9 * r, c * .5, d * .55, cv * .4, { q: .5 })
  // The warmth between the punch and the crack, without which a gun is hollow.
  noise(b, 'band', (230 + f * .13) * r, 210 + f * .05, d * 1.15, v * 1.15, { q: .8 })
  noise(b, 'low', f * 2.6 * r, f * .28, d, v, { q: .8 })
  noise(b, 'band', o.bite[0] * r, o.bite[0] * .82, d * .8, o.bite[2], { q: o.bite[1] })
  thump(b, pf * r, pt * r, pd * .22, pd, pv * .55)
  thump(b, pt * 1.15, pt * .72, pd * .7, pd * 1.5, pv * .24, { at: .004, a: .006 })
  press(b, o.hot)
  // The action comes after the powder, so it is not pressed with it.
  clack(b, some(.034, .042), o.metal[0] * r, o.metal[1], .4)
  clack(b, some(.062, .072), o.metal[0] * .8 * r, o.metal[1] * .7, .3)
  o.more?.(b)
  return done(b)
}
// What the place gives back. Two sides that differ, so that it is wide.
const SIZE = { low: [.55, 1.08, .5], mid: [.95, 1, .8], high: [1.35, .82, 1], blast: [2.1, .6, 1.2] }
// Outside: a few walls far off, one after the other, each duller than the last.
function open(big) {
  const [l, p, w] = SIZE[big], at = Array.from({ length: 7 }, (_, i) => .018 + l * .42 * ((i + some(.2, .8)) / 7) ** 1.35)
  return [0, 1].map(() => {
    const b = room(l * 1.25)
    at.forEach((t, i) => noise(b, 'band', 1250 * p / (1 + i * .3), 400 * p, .07 + l * .055 * i * .5, .8 / (1 + i * .42) * some(.75, 1.15), { at: t + some(0, .007), q: .5, a: .004 + i * .003 }))
    noise(b, 'low', 1900 * p, 260 * p, l * .5, .5, { at: .012, q: .6, a: .02 })
    noise(b, 'low', 210 * p, 80, l * .42, .4 * w, { at: .01, q: .8, a: .015 })
    return done(b)
  })
}
// Inside: many walls close by, all at once, bright and soon over.
function closed(big) {
  const [l, p, w] = SIZE[big], d = .16 + l * .17
  return [0, 1].map(() => {
    const b = room(d * 2.6)
    for (let i = 0; i < 9; i++) noise(b, 'band', some(650, 2100) * p, 600 * p, .022, .75 * .86 ** i, { at: .003 + i * some(.0045, .008), q: .6 })
    noise(b, 'low', 2500 * p, 480 * p, d, .8, { at: .004, q: .6, a: .006 })
    noise(b, 'band', 270 * p, 210 * p, d * .8, .42 * w, { at: .006, q: 1.6, a: .008 })
    return done(b)
  })
}
// The same shot from far away: the crack is gone, the air and the walls are left.
function far(big) {
  const [l, p, w] = SIZE[big]
  return [0, 1].map(() => {
    const b = room(l * 1.15 + .2)
    noise(b, 'band', 800 * p, 380 * p, .05, .45, { q: .6, a: .002 })
    // A knock more than a boom: the air takes the lowest first from what is small.
    noise(b, 'band', 430 * p, 260 * p, .1 + l * .05, 1, { q: .7, a: .003 })
    noise(b, 'band', 1700 * p, 1000 * p, .035, .13, { q: .6, a: .002 })
    thump(b, 135 * p + 20, 74, .04, .1 * w + .04, .26 * w, { a: .004 })
    for (let i = 1; i < 6; i++) noise(b, 'band', 620 * p / (1 + i * .16), 260 * p, .1 + l * .05, .42 / i ** .55, { at: i * l * .085 + some(0, .02), q: .6, a: .012 })
    noise(b, 'band', 400 * p, 230, l * .42, .25, { at: .03, a: .05, q: .6 })
    return done(b)
  })
}

// ---- steps and hits, by what is underneath
export const GROUND = { deck: 'metal', grate: 'metal', steel: 'metal', plate: 'metal', panel: 'metal', corr: 'metal', paint: 'metal', hazard: 'metal', rust: 'metal', scrap: 'metal', vent: 'metal', planks: 'wood', crate: 'wood', grass: 'dirt', leaf: 'dirt', sand: 'dirt', dirt: 'dirt', gravel: 'dirt', cloth: 'dirt', snow: 'snow', concrete: 'stone', brick: 'stone', plaster: 'stone', rock: 'stone', dark: 'stone' }
// A step is a heel and then a toe. Both have to be heard on a phone, so most of it is above 300.
// What all grounds share: a soft sole, mostly between 200 and 500 as in other shooters.
const sole = (b, at, v, r) => { thump(b, 130 * r, 82 * r, .012, .035, v * .2, { at }); noise(b, 'band', 310 * r, 240, .04, v, { at, q: 1 }) }
const heel = (f) => (b, at, v) => { const r = some(.88, 1.14); f(b, at, v, r); f(b, at + some(.045, .065), v * some(.4, .55), r * 1.18) }
// So that none of them gives away more than another.
const EVEN = { metal: .587, wood: .430, stone: .494, dirt: .644, snow: .346 }
const STEPS = {
  metal: heel((b, at, v, r) => { sole(b, at, v, r); ring(b, 305 * r, .07, v * .34, { at, set: [1, 1.63, 2.41, 3.9] }); noise(b, 'band', 1500 * r, 1000, .02, v * .3, { at, q: .8 }) }),
  wood: heel((b, at, v, r) => { sole(b, at, v, r); thump(b, 215 * r, 150 * r, .012, .05, v * .3, { at }); noise(b, 'band', 460 * r, 360, .04, v * .5, { at, q: 2.2 }) }),
  stone: heel((b, at, v, r) => { sole(b, at, v, r); noise(b, 'band', 850 * r, 600, .02, v * .5, { at, q: .8 }); noise(b, 'band', 2500 * r, 1900, .024, v * .15, { at: at + .006, q: .7, a: .005 }) }),
  dirt: heel((b, at, v, r) => { sole(b, at, v * .8, r * .85); noise(b, 'band', 620 * r, 400, .04, v * .6, { at, q: .7, a: .004 }); for (let i = 0; i < 4; i++) noise(b, 'band', some(1500, 2800), 1300, .009, v * some(.06, .18), { at: at + some(.004, .05) }) }),
  snow: heel((b, at, v, r) => { sole(b, at, v * .6, r * .9); for (let i = 0; i < 12; i++) noise(b, 'band', some(600, 1500) * r, 600, .012, v * some(.25, .6), { at: at + i * .0055 + some(0, .004), q: 1.1 }) })
}
const HITS = {
  metal: b => { const f = some(900, 1700); noise(b, 'high', 2600, 1600, .008, .9); ring(b, f, some(.08, .16), .5, { set: [1, 1.47, 2.09, 2.76, 3.9] }); thump(b, 260, 140, .01, .03, .5); if (rnd() < .4) { const l = room(.32); let p = 0; const s = some(2600, 3600); for (let i = 0; i < l.length; i++) { const t = i / l.length; p += s * (1 - t * .55) / RATE; l[i] = Math.sin(p * TAU) * Math.sin(Math.PI * t) ** 2 * (.6 + rnd() * .4) } lay(b, l, .02, .2) } },
  wood: b => { noise(b, 'band', 620, 380, .04, .9, { q: 1.4 }); noise(b, 'band', 2300, 1400, .016, .55); thump(b, 210, 110, .012, .04, .6); for (let i = 0; i < 4; i++) noise(b, 'band', some(1500, 3400), 1500, .006, .2, { at: some(.02, .11) }) },
  stone: b => { noise(b, 'high', 2000, 1200, .011, .9); noise(b, 'band', 1000, 560, .035, .7); thump(b, 180, 90, .01, .03, .5); for (let i = 0; i < 7; i++) noise(b, 'band', some(1900, 4800), 1900, .007, some(.08, .26), { at: some(.03, .2) }) },
  dirt: b => { noise(b, 'low', 900, 300, .05, .9, { a: .002 }); thump(b, 130, 65, .015, .05, .7); noise(b, 'band', 2400, 1500, .06, .22, { at: .012, a: .01 }) }
}
HITS.snow = HITS.dirt

// ---- loading: parts that sound.js puts where they belong in the time a gun takes
const PARTS = {
  magout: b => { clack(b, 0, 2100, .6, .4); slide(b, .02, .07, 1300, 800, .4); noise(b, 'band', 520, 380, .03, .3, { at: .06, q: 1.4 }) },
  magin: b => { slide(b, 0, .05, 900, 1500, .35); clack(b, .06, 1500, .8, .9); thump(b, 190, 110, .01, .035, .6, { at: .06 }); clack(b, .085, 2400, .35, .2) },
  rack: b => { clack(b, 0, 2300, .5, .3); slide(b, .01, .06, 1500, 2400, .4); clack(b, .1, 1800, .9, .7); ring(b, 2700, .06, .16, { at: .102 }) },
  shell: b => { noise(b, 'band', 1200, 800, .018, .6, { q: 1.4 }); clack(b, .035, 1700, .7, .7) },
  flip: b => { clack(b, 0, 2800, .6, .3); slide(b, .01, .05, 2200, 1500, .25); clack(b, .07, 1900, .7, .5) },
  brass: b => { for (let i = 0; i < 6; i++) ring(b, some(2900, 4600), .05, some(.3, .7), { at: i * .03 + some(0, .025), set: [1, 1.7, 2.6] }) },
  string: b => { for (let i = 0; i < 9; i++) noise(b, 'band', 700 + i * 90, 700 + i * 90, .012, .3 + i * .03, { at: i * .035 + some(0, .008), q: 4 }); clack(b, .36, 1700, .8, .7) },
  valve: b => { clack(b, 0, 1500, .6, .7); noise(b, 'high', 3200, 5200, .16, .35, { at: .03, a: .03 }) }
}
// How a gun is loaded: which part, and when, as a share of the whole time.
const MAG = [['magout', .12], ['magin', .56], ['rack', .84]]
export const LOADS = {
  breaker: [['shell', .1], ['shell', .23], ['shell', .36], ['shell', .49], ['shell', .62], ['rack', .84]], squall: [['magout', .1], ['magin', .55], ['rack', .85]],
  snub: [['flip', .08], ['brass', .2], ['shell', .45], ['shell', .6], ['flip', .84]], anvil: [['flip', .08], ['brass', .24], ['magin', .56], ['flip', .84]],
  urchin: [['flip', .06], ['shell', .2], ['shell', .32], ['shell', .44], ['shell', .56], ['shell', .68], ['flip', .86]],
  barb: [['string', .15], ['shell', .72]], salamander: [['valve', .1], ['magout', .22], ['magin', .58], ['valve', .8]],
  drum: [['flip', .08], ['magout', .22], ['magin', .5], ['flip', .68], ['rack', .86]], barge: [['magout', .1], ['magin', .52], ['flip', .64], ['rack', .85]]
}
export const loads = k => LOADS[k] || MAG

// ---- all the rest: how long, how many different ones, and what is in it.
const one = (long, many, f, top) => ({ long, many, f, top })
const LOW = [430, 900, 2300], WIDE = [720, 1250, 2700]
const REST = {
  barb: one(.35, 3, b => { thump(b, 320, 95, .012, .05, .8); ring(b, 210, .09, .35, { set: [1, 2.02, 3.1] }); noise(b, 'band', 2600, 900, .03, .6); slide(b, .02, .08, 2600, 1200, .2) }, .6),
  urchin: one(.45, 3, b => { thump(b, 240, 62, .02, .12, 1); noise(b, 'low', 1300, 300, .07, .7); noise(b, 'band', 420, 260, .09, .5, { q: 2.2 }); press(b, 1.8); clack(b, .1, 1500, .16, .8) }, .85),
  salamander: one(.3, 4, b => { noise(b, 'low', 900, 520, .16, .9, { a: .03 }); noise(b, 'band', 1900, 1200, .13, .3, { a: .02 }); noise(b, 'low', 130, 90, .18, .5, { a: .03 }) }, .5),
  stab: one(.3, 3, b => { slide(b, 0, .055, 700, 2600, .7); noise(b, 'high', 4200, 6000, .05, .18, { at: .03, a: .02 }); ring(b, 3900, .05, .06, { at: .05 }) }, .4),
  boom: one(1.5, 2, b => { noise(b, 'high', 1500, 700, .012, .8, { a: .0002 }); noise(b, 'low', 2300, 160, .34, 1.1); noise(b, 'band', 1100, 380, .2, .6, { q: .5 }); noise(b, 'band', 620, 240, .34, 1, { at: .008, a: .008, q: .6 }); thump(b, 125, 38, .05, .36, .62); thump(b, 62, 30, .2, .5, .22, { at: .01, a: .012 }); press(b, 2.6); for (let i = 0; i < 16; i++) noise(b, 'band', some(700, 2900), 700, .014, some(.03, .11), { at: .2 + rnd() ** 1.6 * 1 }) }, .95),
  tink: one(.25, 3, b => { ring(b, some(1500, 1900), .07, .6, { set: [1, 1.71, 2.63] }); noise(b, 'band', 900, 600, .014, .6) }, .35),
  // A bullet that goes past: it is faster than its sound, so a snap, then the air.
  near: one(.3, 4, b => { noise(b, 'high', 2600, 1500, .006, 1, { a: .0001 }); noise(b, 'band', 1300, 900, .014, .6); slide(b, .012, .045, some(3600, 4600), 1100, .3) }, .5),
  land: one(.35, 3, b => { thump(b, 130, 52, .02, .09, 1); noise(b, 'low', 1000, 260, .06, .8); noise(b, 'band', 1500, 900, .03, .25, { at: .03 }); clack(b, .05, 1900, .1, .6) }, .7),
  wade: one(.5, 3, b => { noise(b, 'low', 1500, 380, .16, .5, { a: .02 }); noise(b, 'band', 2300, 900, .1, .2, { at: .05, a: .04 }) }),
  splash: one(1.3, 2, b => { thump(b, 130, 60, .04, .12, .6); noise(b, 'low', 3200, 500, .3, 1, { a: .012 }); noise(b, 'band', 2600, 1400, .4, .35, { at: .08, a: .06 }); for (let i = 0; i < 14; i++) { const f = some(500, 1500); thump(b, f, f * 1.5, .02, .02, some(.04, .14), { at: some(.15, .9) }) } }, .75),
  load: one(.3, 2, b => { PARTS.magout(b); clack(b, .16, 1700, .6) }, .3),
  dry: one(.12, 3, b => { clack(b, 0, 2700, .7, .35); clack(b, .028, 3400, .25, .1) }, .24),
  swap: one(.35, 3, b => { noise(b, 'band', 900, 1500, .05, .4, { a: .03 }); clack(b, .08, 1500, .5, .9); clack(b, .16, 2300, .28, .3) }, .2),
  // The last bullets of a magazine give themselves away.
  low: one(.1, 3, b => { ring(b, 3300, .022, .6, { set: [1, 1.8, 2.9] }); noise(b, 'band', 4200, 3000, .008, .6) }, .14),
  // For whoever hits: short and high, so that it stands out from one's own gun.
  hit: one(.09, 3, b => { noise(b, 'band', 2900, 2200, .009, 1, { q: 1.2 }); ring(b, 1750, .022, .55, { set: [1, 1.5, 2.4] }); thump(b, 420, 260, .006, .014, .4) }, .5),
  headhit: one(.3, 2, b => { noise(b, 'band', 3300, 1800, .012, 1); ring(b, 2350, .075, .7, { set: [1, 1.51, 2.24, 3.05] }); thump(b, 500, 210, .01, .03, .6) }, .46),
  kill: one(.35, 2, b => { thump(b, 330, 95, .016, .075, 1); noise(b, 'band', 2500, 1500, .02, 1); ring(b, 1180, .09, .35, { at: .035, set: [1, 1.5, 2] }); clack(b, .07, 1900, .3, .5) }, .5),
  multi: one(.7, 1, b => { thump(b, 330, 90, .016, .085, 1); noise(b, 'band', 2300, 1200, .016, .6); note(b, 587, .06, .16, .32); note(b, 880, .14, .26, .36) }, .5),
  hurt: one(.3, 3, b => { thump(b, 170, 70, .015, .06, 1); noise(b, 'low', 1300, 420, .035, .9); noise(b, 'band', 2100, 1300, .012, .5); voice(b, { at: .02, from: 150, to: 105, l: .14, v: .22, mouth: LOW, breath: .6 }) }, .55),
  die: one(.9, 3, b => { voice(b, { from: 185, to: 80, l: .5, v: .7, mouth: WIDE, end: LOW, breath: .7, rough: .5, a: .02 }); noise(b, 'low', 900, 240, .08, .5, { at: .36 }); thump(b, 110, 48, .02, .1, .8, { at: .37 }); clack(b, .5, 1500, .12, .8) }, .55),
  take: one(.35, 1, b => { slide(b, 0, .05, 900, 1800, .4); clack(b, .06, 1700, .8, .8); note(b, 660, .05, .07, .16); note(b, 990, .1, .09, .16) }, .36),
  go: one(.7, 1, b => { thump(b, 140, 60, .03, .16, .7); note(b, 440, 0, .16, .4); note(b, 660, .11, .3, .5) }, .4),
  over: one(1.5, 1, b => { for (const [i, f] of [392, 523, 659, 784].entries()) note(b, f, i * .13, .55, .4); thump(b, 120, 50, .04, .3, .5, { at: .39 }) }, .45),
  beep: one(.14, 1, b => { note(b, 2050, 0, .06, 1, .5) }, .3),
  tap: one(.06, 1, b => { noise(b, 'band', 2100, 1500, .008, .5, { q: 1.5 }); note(b, 700, 0, .018, .6) }, .14),
  thud: one(.7, 2, b => { thump(b, 105, 32, .04, .26, 1.2); noise(b, 'low', 700, 90, .14, .9); press(b, 2) }, .9),
  groan: one(1.3, 4, b => { const f = some(72, 112); voice(b, { from: f, to: f * some(.65, .85), l: some(.7, 1.2), v: 1, mouth: [some(380, 520), some(800, 1050), 2300], end: [330, 720, 2100], dark: 1500, rough: .65, breath: .55, a: .14, up: 1.25 }) }, .42),
  squeak: one(.45, 4, b => { for (let i = 0; i < 4; i++) { const f = some(1500, 2300), l = room(some(.04, .08)); let p = 0; for (let k = 0; k < l.length; k++) { const t = k / l.length; p += f * (1 + .6 * Math.sin(Math.PI * t)) / RATE; l[k] = Math.tanh(Math.sin(p * TAU) * 2) * Math.sin(Math.PI * t) * (.7 + rnd() * .3) } lay(b, l, i * .085 + some(0, .03), some(.3, .7)) } }, .16),
  growl: one(.85, 3, b => { const f = some(74, 98); voice(b, { from: f, to: f * .82, l: .75, v: 1, mouth: [420, 980, 2400], end: [520, 1200, 2500], dark: 1400, rough: .8, breath: .7, beat: some(21, 27), a: .08, up: 1.2 }) }, .42),
  click: one(.5, 4, b => { const n = 5 + rnd() * 6 | 0; for (let i = 0; i < n; i++) { const at = i * .045 + some(0, .02); noise(b, 'band', some(2300, 3900), 1800, .008, some(.5, 1), { at, q: 3 }); ring(b, some(700, 1100), .012, .3, { at }) } }, .34),
  hiss: one(.8, 3, b => { noise(b, 'band', 3400, 5600, .4, 1, { a: .1, q: 1.4 }); voice(b, { from: 190, to: 130, l: .5, v: .22, mouth: WIDE, breath: .8 }) }, .3),
  shriek: one(.75, 3, b => { const f = some(330, 430); voice(b, { from: f, to: f * 1.1, l: .65, v: 1, mouth: [950, 1900, 3300], end: [800, 1500, 3000], rough: .55, breath: .45, a: .03, up: 1.9 }) }, .36),
  claw: one(.55, 3, b => { slide(b, .14, .09, 800, 2400, .8); noise(b, 'low', 1100, 420, .05, .7, { at: .27 }); voice(b, { from: 110, to: 80, l: .34, v: .6, mouth: LOW, dark: 1500, rough: .7, breath: .6 }) }, .42),
  roar: one(1.7, 2, b => { voice(b, { from: 84, to: 46, l: 1.55, v: 1, mouth: [480, 950, 2200], end: [300, 680, 1900], dark: 1400, rough: .8, breath: .7, a: .09, up: 1.5 }); voice(b, { from: 42, to: 30, l: 1.4, v: .7, mouth: [130, 260, 600], rough: .5, breath: .2, a: .1, up: 1.3 }); press(b, 1.8) }, .85),
  spit: one(.4, 2, b => { voice(b, { from: 95, to: 190, l: .2, v: .5, mouth: LOW, rough: .8, breath: .9, a: .02 }); noise(b, 'band', 700, 1900, .07, .9, { at: .1, q: 1.2, a: .015 }); thump(b, 240, 480, .03, .05, .35, { at: .12 }) }, .5),
  burst: one(.9, 2, b => { thump(b, 160, 50, .03, .16, 1); noise(b, 'low', 2100, 260, .16, 1); for (let i = 0; i < 12; i++) { const f = some(280, 900); thump(b, f, f * 1.7, .02, .025, some(.1, .3), { at: some(.06, .55) }) } noise(b, 'high', 3400, 4600, .3, .16, { at: .06, a: .05 }) }, .8),
  fallen: one(.7, 3, b => { voice(b, { from: 100, to: 58, l: .34, v: .7, mouth: LOW, dark: 1500, rough: .7, breath: .7, a: .02 }); thump(b, 105, 50, .02, .09, 1, { at: .27 }); noise(b, 'low', 900, 260, .06, .7, { at: .27 }) }, .45),
  gate: one(1.6, 2, b => { for (let i = 0; i < 7; i++) { ring(b, some(170, 420), .14, some(.3, .6), { at: i * .07 + some(0, .03) }); noise(b, 'band', some(700, 1600), 500, .035, .5, { at: i * .07 + some(0, .03) }) } thump(b, 90, 36, .05, .4, 1.1, { at: .5 }); noise(b, 'low', 900, 110, .22, .8, { at: .5 }); press(b, 1.7) }, .85),
  fire: one(1.6, 2, b => { noise(b, 'low', 240, 900, .5, 1, { a: .12 }); noise(b, 'band', 1500, 800, .5, .3, { a: .1 }); for (let i = 0; i < 14; i++) noise(b, 'high', 2600, 2000, .005, some(.06, .22), { at: some(.1, 1.3) }) }, .45),
  lift: one(2, 1, b => { voice(b, { from: 62, to: 92, l: 1.35, v: .6, mouth: [180, 420, 900], rough: .1, breath: .2, a: .2 }); clack(b, 1.3, 900, .5, 1); note(b, 880, 1.35, .3, .3) }, .4),
  round: one(2.4, 1, b => { for (const [f, v] of [[73.4, .8], [110, .5], [146.8, .5], [174.6, .3]]) note(b, f, 0, 1.4, v, .6); thump(b, 90, 36, .06, .6, .9); noise(b, 'low', 500, 90, .7, .3, { a: .02 }) }, .6),
  // Brass and empty shells on the floor: two or three small jumps.
  case: one(.4, 5, b => { const f = some(3600, 5200); let t = 0; for (let i = 0; i < 4; i++) { ring(b, f * some(.97, 1.03), .04, .8 * .55 ** i, { at: t, set: [1, 1.63, 2.35] }); t += some(.07, .11) * .75 ** i } }, .5),
  hull: one(.4, 3, b => { let t = 0; for (let i = 0; i < 3; i++) { noise(b, 'band', some(900, 1500), 800, .014, .8 * .5 ** i, { at: t, q: 3 }); ring(b, some(2600, 3100), .02, .25 * .5 ** i, { at: t }); t += some(.08, .12) * .8 ** i } }, .7),
  // The pin, the lever, and the arm.
  pin: one(.4, 2, b => { ring(b, 3100, .035, .7, { set: [1, 1.42, 2.3] }); noise(b, 'band', 3600, 2600, .01, .6); clack(b, .075, 2500, .5, .3); slide(b, .13, .09, 500, 1500, .55) }, .34),
  heart: one(.55, 1, b => { thump(b, 78, 46, .03, .085, 1, { a: .006 }); thump(b, 175, 105, .02, .05, .5, { a: .004 }); thump(b, 70, 42, .03, .1, .72, { at: .2, a: .006 }); thump(b, 160, 96, .02, .05, .36, { at: .2, a: .004 }) }, .6),
  // The places by themselves.
  creak: one(2, 3, b => { const f = some(105, 170); voice(b, { from: f, to: f * some(.75, 1.3), l: some(1, 1.7), v: 1, mouth: [f * 3.1, f * 5.2, f * 8.3], rough: .3, breath: .08, beat: some(9, 15), a: .3, up: 1.15 }); ring(b, f * 2, .5, .25, { at: .5, a: .2 }) }, .5),
  gust: one(3.4, 2, b => { noise(b, 'band', 420, 760, 1.3, 1, { a: .9, q: 3 }); noise(b, 'band', 760, 480, 1.1, .4, { at: .5, a: .7, q: 6 }) }, .5),
  drip: one(1, 4, b => { const f = some(800, 1500); for (let i = 0; i < 4; i++) thump(b, f, f * 1.55, .012, .035, .9 * .36 ** i, { at: .001 + i * .17, a: .002 }) }, .5),
  bird: one(1.5, 4, b => { const f = some(1650, 2350), n = 2 + rnd() * 4 | 0, l = some(.07, .12), up = some(-.3, .35); for (let i = 0; i < n; i++) { const x = room(l); let p = 0; for (let k = 0; k < x.length; k++) { const t = k / x.length; p += f * (1 + up * t + .05 * Math.sin(t * 30)) / RATE; x[k] = Math.sin(p * TAU) * Math.sin(Math.PI * t) ** 1.5 } lay(b, x, i * some(.13, .2), some(.5, 1)) } }, .4),
  gull: one(1.9, 3, b => { const f = some(620, 760); for (let i = 0; i < 3; i++) voice(b, { at: i * .5, from: f * 1.05, to: f * .72, l: .42, v: .9 * .8 ** i, mouth: [1250, 2500, 3700], rough: .12, breath: .1, a: .05, up: 1.35 }) }, .42),
  // What is left in the ears after something went off close by.
  ear: one(1.6, 1, b => { note(b, 3650, 0, 1, .7, 0); note(b, 5230, 0, .7, .3, 0) }, .05)
}
for (const k in GUNS) REST[k] = { many: 3, make: () => shot(GUNS[k]) }
for (const k in STEPS) REST['step-' + k] = one(.28, 5, b => STEPS[k](b, 0, 1), EVEN[k])
for (const k in HITS) REST['hit-' + k] = one(.5, 4, HITS[k], .4)
for (const k in PARTS) REST[k] = one(.5, 2, PARTS[k], .3)
for (const k in SIZE) { REST['open-' + k] = { many: 1, make: () => open(k) }; REST['closed-' + k] = { many: 1, make: () => closed(k) }; REST['far-' + k] = { many: 2, make: () => far(k) } }
export const NAMES = Object.keys(REST)
export const many = k => REST[k]?.many || 0

// One of them, as a list of its channels. The same number gives the same sound.
export function render(name, n = 0) {
  const o = REST[name]
  rnd = dice([...name].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261 + n * 977) >>> 0)
  if (o.make) { const l = o.make(); return Array.isArray(l) ? l : [l] }
  const b = room(o.long)
  o.f(b)
  return [done(b, o.top)]
}
