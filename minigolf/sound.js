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
// How fast a ball rolls right now, and on what.
export function rolling(v, ground) {
  if (!ctx) return
  const t = ctx.currentTime
  out.gain.setTargetAtTime(sound.on ? sound.level : 0, t, .05)
  near.gain.setTargetAtTime(sound.effects, t, .05); far.gain.setTargetAtTime(sound.around, t, .05)
  rolls.g.gain.setTargetAtTime(clamp(v / 7, 0, 1) ** .8 * (ground === 'sand' ? .3 : .15), t, .04)
  rolls.b.frequency.setTargetAtTime((ground === 'rail' ? 1300 : ground === 'ice' ? 900 : ground === 'sand' ? 1700 : 210) + v * 70, t, .05)
  // The wind comes and goes.
  air.g.gain.setTargetAtTime(.05 + .025 * Math.sin(t * .31) * Math.sin(t * .13), t, .5); air.b.frequency.setTargetAtTime(420 + 160 * Math.sin(t * .19), t, .5)
}
function fade(v, time, late) { const g = ctx.createGain(), t = ctx.currentTime + late; g.gain.setValueAtTime(Math.max(.0009, v), t); g.gain.exponentialRampToValueAtTime(.0008, t + time); g.connect(near); return g }
function tone(type, from, end, time, v, late = 0) { const o = ctx.createOscillator(), t = ctx.currentTime + late; o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(end, t + time); o.connect(fade(v, time, late)); o.start(t); o.stop(t + time) }
function noise(type, from, end, time, v, late = 0, q = 1) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), t = ctx.currentTime + late; s.buffer = hiss; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(end, t + time); s.connect(f).connect(fade(v, time, late)); s.start(t, Math.random()); s.stop(t + time) }
const tune = (l, gap, v) => l.forEach((f, i) => tone('triangle', f, f, .32, v * .3, i * gap))

const kinds = {
  strike: v => { tone('sine', 1150, 520, .05, .25 + v * .4); noise('bandpass', 2600, 1300, .035, .2 + v * .5, 0, 2); tone('triangle', 230, 120, .07, v * .4) },
  wall: v => { tone('triangle', 520, 300, .06, v * .45); noise('bandpass', 1300, 700, .04, v * .35, 0, 2) },
  kick: () => { tone('square', 340, 880, .09, .14); tone('triangle', 700, 1500, .13, .3) },
  knock: v => { tone('triangle', 300, 170, .09, v * .5); noise('lowpass', 900, 300, .07, v * .4) },
  land: v => { noise('lowpass', 800, 160, .08, v * .5); tone('sine', 170, 90, .07, v * .4) },
  rim: v => { tone('triangle', 1700, 1300, .05, v * .3); noise('bandpass', 3200, 2400, .04, v * .2, 0, 4) },
  in: () => { for (const [i, t] of [0, .07, .13, .18, .22].entries()) { tone('triangle', 900 - i * 60, 620, .045, .34 - i * .05, t); noise('bandpass', 1500, 900, .03, .3 - i * .05, t, 3) } },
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
