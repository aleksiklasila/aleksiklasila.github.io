// Every sound is made on the spot, there are no files.
let ctx = null, out = null, hiss = null
export const sound = { on: true }

export function unlock() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)()
      const press = ctx.createDynamicsCompressor()
      out = ctx.createGain()
      out.gain.value = .5
      out.connect(press).connect(ctx.destination)
      hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const d = hiss.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    }
    if (ctx.state !== 'running') ctx.resume()
  } catch { }
}

function fade(v, time) {
  const g = ctx.createGain(), t = ctx.currentTime
  g.gain.setValueAtTime(v, t)
  g.gain.exponentialRampToValueAtTime(.0008, t + time)
  g.connect(out)
  return g
}
function tone(type, from, to, time, v) {
  const o = ctx.createOscillator(), t = ctx.currentTime
  o.type = type
  o.frequency.setValueAtTime(from, t)
  o.frequency.exponentialRampToValueAtTime(to, t + time)
  o.connect(fade(v, time))
  o.start(); o.stop(t + time)
}
function noise(type, from, to, time, v) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), t = ctx.currentTime
  s.buffer = hiss
  f.type = type
  f.frequency.setValueAtTime(from, t)
  f.frequency.exponentialRampToValueAtTime(to, t + time)
  s.connect(f).connect(fade(v, time))
  s.start(t, Math.random() * .5); s.stop(t + time)
}

const kinds = {
  bang: v => { noise('lowpass', 3800, 300, .2, v * .8); tone('square', 160, 50, .1, v * .3) },
  tick: v => noise('bandpass', 2400, 700, .06, v * .8),
  crack: v => { noise('highpass', 900, 300, .22, v * .6); tone('sawtooth', 700, 60, .12, v * .25) },
  whoosh: v => noise('bandpass', 400, 1500, .32, v * .8),
  throw: v => tone('triangle', 260, 520, .09, v * .4),
  zap: v => tone('sawtooth', 1300, 700, .05, v * .12),
  hiss: v => noise('bandpass', 1100, 500, .08, v * .35),
  boom: v => { noise('lowpass', 1500, 60, .55, v * 1.3); tone('sine', 120, 32, .42, v * .9) },
  jump: v => tone('sine', 210, 400, .1, v * .3),
  rope: v => tone('triangle', 900, 340, .1, v * .25),
  hook: v => tone('square', 330, 180, .05, v * .15),
  dig: v => noise('lowpass', 700, 250, .07, v * .4),
  hurt: v => tone('sawtooth', 340, 140, .11, v * .22),
  die: v => { tone('sawtooth', 520, 60, .5, v * .35); noise('lowpass', 1200, 200, .3, v * .6) },
  take: v => { tone('sine', 520, 780, .12, v * .35); tone('sine', 780, 1200, .22, v * .2) },
  loaded: v => tone('square', 500, 620, .05, v * .12),
  pick: v => tone('square', 420, 400, .03, v * .12),
  plasma: v => tone('sine', 900, 240, .12, v * .35),
  rail: v => { tone('sawtooth', 1800, 90, .35, v * .3); noise('highpass', 2500, 800, .25, v * .4) },
  saw: v => tone('sawtooth', 240, 420, .16, v * .25),
  streak: v => { tone('triangle', 660, 660, .09, v * .35); setTimeout(() => ctx && tone('triangle', 990, 990, .2, v * .35), 90) },
  bolt: v => { noise('highpass', 3500, 1200, .16, v * .5); tone('sawtooth', 1500, 120, .12, v * .2) },
  ice: v => tone('triangle', 1500, 2300, .08, v * .25),
  blink: v => { tone('sine', 300, 1500, .16, v * .35) },
  croak: v => { tone('sawtooth', 150, 95, .14, v * .35); setTimeout(() => ctx && tone('sawtooth', 190, 120, .16, v * .35), 130) },
  sentry: v => noise('bandpass', 2400, 700, .06, v * .5),
  hit: v => tone('square', 1100, 900, .03, v * .12),
  point: v => tone('sine', 660, 880, .08, v * .25),
  zone: v => { tone('sine', 440, 660, .15, v * .3) },
  over: v => { tone('triangle', 440, 440, .18, v * .4); setTimeout(() => ctx && tone('triangle', 660, 660, .4, v * .4), 170) },
  bounce: v => tone('triangle', 420, 240, .04, v * .25)
}
const last = {}

export function play(kind, v = 1) {
  if (!sound.on || !ctx || ctx.state !== 'running' || !kinds[kind] || v < .03) return
  // The same sound many times at once would only get louder.
  if (ctx.currentTime - (last[kind] ?? -1) < .035) return
  last[kind] = ctx.currentTime
  kinds[kind](v)
}
