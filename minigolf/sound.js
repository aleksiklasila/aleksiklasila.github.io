// Every sound is made on the spot, there are no files.
import { clamp } from './shared.js'
let ctx = null, out = null, near = null, far = null, hiss = null, rolls = null, air = null
export const sound = { on: true, level: .8, effects: 1, around: .5 }

export function unlock() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)()
      const press = ctx.createDynamicsCompressor()
      out = ctx.createGain(); out.connect(press).connect(ctx.destination)
      // What the game does, and what is around it.
      near = ctx.createGain(); near.connect(out); far = ctx.createGain(); far.connect(out)
      hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      const d = hiss.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      // A ball that rolls, and some wind. Both are always there, mostly silent.
      const loop = (type, f, q, to) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = hiss; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(to); s.start(); return { b, g } }
      rolls = loop('bandpass', 260, 1.2, near); air = loop('lowpass', 380, .5, far)
    }
    if (ctx.state !== 'running') ctx.resume()
  } catch { }
}
// What each place sounds like. air: how loud, how high the wind is. of: what the walls are made of, and wall: how
// high a knock on them is. calls: what one hears now and then, and how long until the next.
const chirp = v => { const f = 2300 + Math.random() * 1500, n = 2 + Math.random() * 4 | 0; for (let i = 0; i < n; i++) tone('sine', f, f * (1.1 + Math.random() * .25), .07, v * .07, i * .12, far) }
const wave = v => noise('lowpass', 300, 900, 2.6, v * .16, 0, .6, far)
const places = {
  garden: { of: 'wood', air: .7, high: 420, wall: .9, calls: [chirp, 3, 9] },
  canyon: { of: 'stone', air: 1.3, high: 520, wall: 1.15, calls: [v => { for (let i = 0; i < 7; i++) tone('triangle', 4100, 4000, .02, v * .03, i * .06, far) }, 5, 12] },
  winter: { of: 'snow', air: 1.6, high: 700, wall: .8, calls: [v => noise('bandpass', 500, 1100, 2.2, v * .1, 0, 3, far), 6, 14] },
  volcano: { of: 'stone', air: .8, high: 200, wall: 1.05, calls: [v => { noise('lowpass', 120, 60, 2.4, v * .5, 0, .7, far); for (let i = 0; i < 3; i++) tone('sine', 160 + Math.random() * 120, 340, .07, v * .1, .3 + Math.random() * 1.4, far) }, 5, 11] },
  harbor: { of: 'wood', air: .8, high: 480, wall: .75, calls: [wave, 3, 6] },
  fort: { of: 'stone', air: 1, high: 360, wall: 1.3, calls: [v => noise('bandpass', 700, 350, .5, v * .1, 0, 2, far), 6, 15] },
  orbit: { of: 'metal', air: .6, high: 150, wall: 1.1, calls: [v => { const f = 300 + Math.random() * 300; tone('sine', f, f * 1.5, 1.6, v * .05, 0, far); tone('sine', f * 1.5, f * 2, 1.9, v * .03, .3, far) }, 6, 14] }
}
let here = places.garden, next = 0
export const around = place => { here = places[place] || places.garden }
// How fast a ball rolls right now, and on what.
export function rolling(v, ground) {
  if (!ctx) return
  const t = ctx.currentTime
  out.gain.setTargetAtTime(sound.on ? sound.level : 0, t, .05)
  near.gain.setTargetAtTime(sound.effects, t, .05); far.gain.setTargetAtTime(sound.around, t, .05)
  rolls.g.gain.setTargetAtTime(clamp(v / 7, 0, 1) ** .8 * (ground === 'sand' ? .3 : .15), t, .04)
  rolls.b.frequency.setTargetAtTime((ground === 'rail' ? 1300 : ground === 'ice' ? 900 : ground === 'sand' ? 1700 : 210) + v * 70, t, .05)
  // The wind comes and goes.
  air.g.gain.setTargetAtTime((.05 + .025 * Math.sin(t * .31) * Math.sin(t * .13)) * here.air, t, .5); air.b.frequency.setTargetAtTime(here.high * (1 + .38 * Math.sin(t * .19)), t, .5)
  if (t > next) { const [call, from, to] = here.calls; if (next && sound.on && sound.around) call(.6 + Math.random() * .4); next = t + from + Math.random() * (to - from) }
}
// What is further away comes and goes slowly, a knock is there at once.
function fade(v, time, late, to = near) { const g = ctx.createGain(), t = ctx.currentTime + late; if (to === far && time > 1) { g.gain.setValueAtTime(.0008, t); g.gain.exponentialRampToValueAtTime(Math.max(.0009, v), t + time * .4) } else g.gain.setValueAtTime(Math.max(.0009, v), t)
  g.gain.exponentialRampToValueAtTime(.0008, t + time); g.connect(to); return g }
function tone(type, from, end, time, v, late = 0, to = near) { const o = ctx.createOscillator(), t = ctx.currentTime + late; o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(end, t + time); o.connect(fade(v, time, late, to)); o.start(t); o.stop(t + time) }
function noise(type, from, end, time, v, late = 0, q = 1, to = near) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), t = ctx.currentTime + late; s.buffer = hiss; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(end, t + time); s.connect(f).connect(fade(v, time, late, to)); s.start(t, Math.random()); s.stop(t + time) }
const tune = (l, gap, v) => l.forEach((f, i) => tone('triangle', f, f, .32, v * .3, i * gap))

const walls = {
  wood: (v, k) => { tone('triangle', 520 * k, 300 * k, .07, v * .45); tone('sine', 250 * k, 190 * k, .1, v * .3); noise('bandpass', 1300 * k, 700 * k, .035, v * .3, 0, 2) },
  stone: (v, k) => { tone('triangle', 980 * k, 760 * k, .035, v * .36); noise('bandpass', 2700 * k, 1700 * k, .03, v * .45, 0, 2.5); tone('sine', 330 * k, 210 * k, .045, v * .3) },
  // Snow and leaves swallow most of it.
  snow: (v, k) => { noise('lowpass', 1000 * k, 260, .1, v * .7); tone('sine', 210 * k, 120 * k, .07, v * .35) },
  metal: (v, k) => { for (const [f, g] of [[620, .26], [1490, .14], [2390, .07]]) tone('sine', f * k, f * k * .995, .34, v * g); noise('bandpass', 3000, 2000, .02, v * .25, 0, 2) }
}
const kinds = {
  strike: v => { tone('sine', 1150, 520, .05, .25 + v * .4); noise('bandpass', 2600, 1300, .035, .2 + v * .5, 0, 2); tone('triangle', 230, 120, .07, v * .4) },
  // Never quite the same, and of what the walls are made of there.
  wall: v => { const k = here.wall * (.94 + Math.random() * .12); walls[here.of](v, k) },
  kick: () => { tone('square', 340, 880, .09, .14); tone('triangle', 700, 1500, .13, .3) },
  knock: v => { tone('triangle', 300, 170, .09, v * .5); noise('lowpass', 900, 300, .07, v * .4) },
  land: v => { noise('lowpass', 800, 160, .08, v * .5); tone('sine', 170, 90, .07, v * .4) },
  rim: v => { tone('triangle', 1700, 1300, .05, v * .3); noise('bandpass', 3200, 2400, .04, v * .2, 0, 4) },
  in: () => { for (const [i, t] of [0, .07, .13, .18, .22].entries()) { tone('triangle', 900 - i * 60, 620, .045, .34 - i * .05, t); noise('bandpass', 1500, 900, .03, .3 - i * .05, t, 3) } },
  close: () => tune([494, 466], .15, .35),
  good: () => tune([659, 784, 1046], .1, 1), ace: () => tune([523, 659, 784, 1046, 1318, 1568, 2093], .085, 1.2), fine: () => tune([587, 740], .11, .7), poor: () => tune([440, 370], .16, .5), over: () => tune([523, 659, 784, 1046, 784, 1046], .13, 1),
  rail: () => { noise('bandpass', 2400, 3400, .3, .22, 0, 6); tone('triangle', 880, 1320, .16, .16) }, drop: () => tone('sine', 520, 150, .35, .3), spring: () => { tone('sine', 190, 720, .2, .45); tone('triangle', 380, 1100, .16, .15, .03) },
  boost: () => { tone('sawtooth', 180, 900, .22, .1); noise('bandpass', 600, 2800, .25, .25, 0, 2) },
  pipe: () => { noise('bandpass', 500, 180, .5, .5, 0, 5); tone('sine', 300, 110, .4, .25) }, pop: () => tone('sine', 220, 760, .09, .4),
  splash: () => { noise('lowpass', 2600, 300, .55, .7); tone('sine', 500, 130, .22, .25) }, burn: () => { noise('highpass', 2500, 5000, .7, .35); noise('lowpass', 500, 120, .4, .5) }, lost: () => { noise('lowpass', 900, 200, .16, .4); tone('triangle', 330, 165, .35, .22, .05) },
  tick: () => tone('sine', 1500, 1400, .012, .06), tap: () => tone('sine', 620, 760, .04, .15), turn: () => tune([523, 698], .09, .5)
}
const last = {}
export function play(kind, v = 1) {
  if (!sound.on || !ctx || ctx.state !== 'running' || !kinds[kind]) return
  if (ctx.currentTime - (last[kind] ?? -1) < .04) return
  last[kind] = ctx.currentTime
  kinds[kind](clamp(v, 0, 1))
}
