// Every sound is made on the spot, there are no files.
import { clamp } from './shared.js'
let ctx = null, out = null, hiss = null, wind = null
export const sound = { on: true, level: .8 }
// Where those who listen are. With a split screen the nearest one counts.
let ears = [{ x: 0, y: 0, z: 0, yaw: 0 }]

export function unlock() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)()
      const press = ctx.createDynamicsCompressor()
      press.threshold.value = -18; press.ratio.value = 5
      out = ctx.createGain()
      out.connect(press).connect(ctx.destination)
      hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      const d = hiss.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      // The sea, always there.
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), slow = ctx.createOscillator(), much = ctx.createGain()
      wind = ctx.createGain(); wind.gain.value = 0
      s.buffer = hiss; s.loop = true; s.playbackRate.value = .5
      f.type = 'lowpass'; f.frequency.value = 420
      slow.frequency.value = .11; much.gain.value = 170
      slow.connect(much).connect(f.frequency); slow.start()
      s.connect(f).connect(wind).connect(out); s.start()
    }
    if (ctx.state !== 'running') ctx.resume()
  } catch { }
}
export function mix(playing) {
  if (!ctx) return
  out.gain.setTargetAtTime(sound.on ? sound.level : 0, ctx.currentTime, .05)
  wind.gain.setTargetAtTime(playing ? .05 : .03, ctx.currentTime, .5)
}
export const listen = l => { if (l.length) ears = l }

let to = null
function fade(v, time, late = 0) {
  const g = ctx.createGain(), t = ctx.currentTime + late
  g.gain.setValueAtTime(Math.max(.0009, v), t)
  g.gain.exponentialRampToValueAtTime(.0008, t + time)
  g.connect(to)
  return g
}
function tone(type, from, end, time, v, late = 0) {
  const o = ctx.createOscillator(), t = ctx.currentTime + late
  o.type = type
  o.frequency.setValueAtTime(from, t)
  o.frequency.exponentialRampToValueAtTime(end, t + time)
  o.connect(fade(v, time, late))
  o.start(t); o.stop(t + time)
}
function noise(type, from, end, time, v, late = 0, q = 1) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), t = ctx.currentTime + late
  s.buffer = hiss
  f.type = type
  f.Q.value = q
  f.frequency.setValueAtTime(from, t)
  f.frequency.exponentialRampToValueAtTime(end, t + time)
  s.connect(f).connect(fade(v, time, late))
  s.start(t, Math.random() * 1.2); s.stop(t + time)
}
// A shot: the snap, the body, the echo between steel walls.
const shot = (snap, low, long, v) => { noise('highpass', snap, snap * .5, .05, v * .7); noise('lowpass', 2600, 240, long, v * 1.1); tone('triangle', low, low * .3, long * .6, v * .8); noise('bandpass', 900, 300, long * 2.6, v * .14, .06) }

const kinds = {
  mako: v => shot(2600, 170, .13, v * .8), ridge: v => shot(2000, 130, .17, v), wasp: v => shot(3000, 230, .09, v * .65), drum: v => shot(2200, 140, .15, v * .9),
  breaker: v => { shot(1500, 100, .28, v * 1.2); noise('bandpass', 1900, 1200, .05, v * .35, .3, 3); noise('bandpass', 1500, 2100, .05, v * .35, .42, 3) },
  longline: v => { shot(1800, 95, .4, v * 1.3); noise('bandpass', 2400, 1500, .05, v * .25, .55, 4); noise('bandpass', 1700, 2500, .05, v * .25, .75, 4) },
  kestrel: v => shot(2450, 160, .14, v * .82), trident: v => shot(2550, 165, .11, v * .8), talon: v => shot(2850, 195, .1, v * .74), hornet: v => shot(3200, 255, .085, v * .6), tug: v => shot(2200, 150, .12, v * .72), barge: v => shot(1950, 125, .17, v * .98),
  squall: v => { shot(1650, 110, .24, v * 1.1); noise('bandpass', 1900, 1400, .04, v * .25, .1, 3) }, harpoon: v => { shot(1700, 88, .36, v * 1.25); noise('bandpass', 2100, 1500, .05, v * .2, .12, 4) },
  barb: v => { tone('triangle', 420, 90, .12, v * .8); noise('bandpass', 1800, 500, .1, v * .5, 0, 2) }, urchin: v => { tone('sine', 190, 52, .22, v * 1.3); noise('lowpass', 900, 160, .2, v * .9) },
  salamander: v => noise('lowpass', 1100, 500, .17, v * .55),
  sprat: v => shot(3300, 280, .075, v * .62), snub: v => shot(1400, 92, .3, v * 1.25),
  marlin: v => shot(2100, 120, .2, v), stub: v => shot(3100, 250, .1, v * .7), anvil: v => shot(1700, 110, .24, v * 1.1),
  stab: v => noise('bandpass', 700, 2600, .14, v * .6, 0, 1.4),
  boom: v => { noise('lowpass', 1800, 50, .9, v * 1.8); tone('sine', 110, 26, .7, v * 1.3); noise('bandpass', 500, 120, 1.8, v * .3, .1) },
  tink: v => tone('triangle', 1500, 900, .06, v * .25), near: v => noise('bandpass', 3200, 1100, .09, v * .3, 0, 2),
  metal: v => { tone('square', 1700 + Math.random() * 900, 900, .04, v * .06); noise('bandpass', 3000, 1500, .05, v * .2) },
  step: v => { noise('bandpass', 420 + Math.random() * 260, 180, .07, v * .5, 0, 2); tone('sine', 130, 70, .05, v * .2) },
  land: v => { noise('lowpass', 700, 120, .13, v * .7); tone('sine', 110, 50, .1, v * .4) },
  splash: v => noise('lowpass', 2200, 300, .7, v),
  load: v => { noise('bandpass', 1700, 1100, .05, v * .4, 0, 4); noise('bandpass', 1100, 700, .06, v * .35, .22, 4) },
  loaded: v => { noise('bandpass', 1300, 2100, .05, v * .5, 0, 4); noise('bandpass', 2500, 1500, .04, v * .4, .12, 4) },
  dry: v => noise('bandpass', 2600, 1900, .03, v * .4, 0, 5), swap: v => noise('bandpass', 900, 1700, .08, v * .25, 0, 2),
  hit: v => { tone('square', 1500, 1250, .03, v * .12) }, headhit: v => { tone('triangle', 2100, 1700, .09, v * .35); tone('triangle', 3150, 2500, .07, v * .2) },
  kill: v => { tone('triangle', 880, 880, .08, v * .35); tone('triangle', 1320, 1320, .16, v * .35, .07) },
  multi: v => { for (const [i, f] of [660, 880, 1320].entries()) tone('triangle', f, f, .14, v * .35, i * .08) },
  hurt: v => { noise('lowpass', 900, 200, .12, v * .7); tone('sawtooth', 190, 90, .1, v * .2) },
  die: v => { tone('sawtooth', 260, 45, .6, v * .3); noise('lowpass', 800, 120, .5, v * .6) },
  take: v => { tone('sine', 620, 930, .1, v * .3); noise('bandpass', 1400, 2000, .05, v * .3, .06, 4) },
  go: v => { tone('triangle', 520, 520, .1, v * .3); tone('triangle', 780, 780, .22, v * .3, .1) },
  over: v => { for (const [i, f] of [523, 659, 784, 1046].entries()) tone('triangle', f, f, .3, v * .35, i * .13) },
  beep: v => { tone('square', 1950, 1950, .07, v * .16); tone('sine', 1950, 1950, .09, v * .2) },
  tap: v => tone('sine', 620, 760, .04, v * .15),
  thud: v => { tone('sine', 92, 34, .35, v * .9); noise('lowpass', 420, 90, .3, v * .8) },
  groan: v => { const f = 70 + Math.random() * 45, l = .5 + Math.random() * .6; tone('sawtooth', f, f * .7, l, v * .2); tone('sawtooth', f * 1.52, f * .9, l * .9, v * .1, .05); noise('bandpass', 420, 260, l, v * .35, 0, 3) },
  squeak: v => { for (let i = 0; i < 3; i++) { const f = 1900 + Math.random() * 1500; tone('square', f, f * 1.3, .05, v * .04, i * .07 + Math.random() * .04) } noise('highpass', 3000, 5000, .25, v * .1) },
  growl: v => { const f = 85 + Math.random() * 30; for (let i = 0; i < 7; i++) tone('sawtooth', f * (1 + i % 2 * .12), f * .8, .09, v * .2, i * .07); noise('bandpass', 700, 380, .5, v * .4, 0, 2) },
  click: v => { const n = 5 + Math.random() * 6 | 0; for (let i = 0; i < n; i++) noise('bandpass', 2600 + Math.random() * 1800, 1800, .022, v * .7, i * .045, 5); noise('bandpass', 5200, 3800, .35, v * .14, .05, 3) },
  hiss: v => { noise('bandpass', 3800, 6200, .6, v * .5, 0, 2); tone('sawtooth', 330, 210, .4, v * .06) },
  shriek: v => { const f = 260 + Math.random() * 160; tone('sawtooth', f, f * 2.1, .22, v * .12); tone('sawtooth', f * 2, f * .8, .35, v * .1, .16); noise('bandpass', 1500, 700, .4, v * .3, 0, 3) },
  claw: v => { noise('bandpass', 900, 2200, .12, v * .5, .25, 1.6); tone('sawtooth', 130, 80, .3, v * .14) },
  roar: v => { tone('sawtooth', 95, 38, 1.1, v * .4); tone('square', 61, 34, 1.2, v * .16); noise('lowpass', 900, 160, 1.1, v * .8) },
  spit: v => { noise('bandpass', 500, 1500, .2, v * .7, 0, 2); tone('sine', 190, 420, .18, v * .2) },
  burst: v => { noise('lowpass', 1500, 140, .5, v * 1.1); tone('sine', 170, 40, .35, v * .6); noise('bandpass', 2400, 700, .4, v * .25, .05) },
  fallen: v => { noise('lowpass', 600, 120, .22, v * .5); tone('sawtooth', 120, 50, .3, v * .14) },
  gate: v => { for (let i = 0; i < 5; i++) noise('bandpass', 500 + Math.random() * 900, 200, .14, v * .7, i * .07 + Math.random() * .04, 1.5); noise('lowpass', 500, 60, 1.1, v); tone('sine', 80, 32, .8, v * .5) },
  fire: v => noise('lowpass', 1300, 400, 1.1, v * .45),
  lift: v => { tone('sine', 88, 132, 1.3, v * .3); tone('triangle', 880, 880, .3, v * .25, 1.1); noise('lowpass', 300, 200, 1.3, v * .4) },
  round: v => { tone('sawtooth', 73, 71, 1.5, v * .22); tone('sawtooth', 110, 107, 1.5, v * .16); tone('sine', 146, 143, 1.7, v * .3, .08) }
}
const last = {}

// at: where it is, or nothing for what is in one's own head.
export function play(kind, v = 1, at) {
  if (!sound.on || !ctx || ctx.state !== 'running' || !kinds[kind]) return
  let pan = 0, dull = 0
  if (at) {
    let ear = ears[0], d = Infinity
    for (const e of ears) { const v = Math.hypot(at.x - e.x, at.y - e.y, at.z - e.z); if (v < d) { d = v; ear = e } }
    const dx = at.x - ear.x, dz = at.z - ear.z
    v *= 1 / (1 + (d / 9) ** 1.35)
    if (d > .8) pan = clamp((dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / d, -1, 1) * (ears.length > 1 ? .3 : .8)
    dull = clamp(d / 70, 0, 1)
  }
  if (v < .015) return
  // The same sound many times at once would only get louder.
  if (ctx.currentTime - (last[kind] ?? -1) < .028) return
  last[kind] = ctx.currentTime
  to = out
  if (at) {
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(), f = ctx.createBiquadFilter()
    if (p.pan) p.pan.value = pan
    f.type = 'lowpass'; f.frequency.value = 14000 * (1 - dull) ** 2 + 700
    f.connect(p).connect(out)
    to = f
  }
  kinds[kind](v)
}
