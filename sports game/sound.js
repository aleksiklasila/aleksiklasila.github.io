// Every sound is made on the spot, there are no files.
let ctx = null, out = null, hiss = null, crowd = null
export const sound = { on: true }
export function unlock() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)()
      out = ctx.createGain()
      const press = ctx.createDynamicsCompressor()
      out.connect(press).connect(ctx.destination)
      hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      const d = hiss.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      // The people in the stands, always there and louder when it gets close.
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter()
      crowd = ctx.createGain(); crowd.gain.value = 0
      s.buffer = hiss; s.loop = true; s.playbackRate.value = .6
      f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = .6
      s.connect(f).connect(crowd).connect(out); s.start()
    }
    if (ctx.state !== 'running') ctx.resume()
  } catch { }
}
export function cheer(much) {
  if (!ctx) return
  out.gain.setTargetAtTime(sound.on ? .7 : 0, ctx.currentTime, .05)
  crowd.gain.setTargetAtTime(much, ctx.currentTime, .35)
}
function fade(v, time, late) {
  const g = ctx.createGain(), t = ctx.currentTime + late
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + time)
  g.connect(out)
  return g
}
function tone(type, from, to, time, v, late = 0) {
  const o = ctx.createOscillator(), t = ctx.currentTime + late
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + time)
  o.connect(fade(v, time, late)); o.start(t); o.stop(t + time)
}
function noise(type, from, to, time, v, late = 0) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), t = ctx.currentTime + late
  s.buffer = hiss; f.type = type; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + time)
  s.connect(f).connect(fade(v, time, late)); s.start(t, Math.random()); s.stop(t + time)
}
const ALL = {
  step: () => noise('lowpass', 500, 120, .06, .22),
  stroke: () => noise('bandpass', 900, 400, .12, .2),
  gun: () => { noise('lowpass', 6000, 300, .35, 1); tone('square', 180, 40, .12, .4) },
  marks: () => tone('triangle', 520, 520, .15, .3),
  set: () => tone('triangle', 700, 700, .18, .3),
  hop: () => tone('sine', 260, 520, .14, .25),
  jump: () => tone('sine', 240, 640, .22, .3),
  plant: () => noise('lowpass', 900, 200, .12, .5),
  throw: () => noise('bandpass', 500, 2200, .3, .5),
  land: () => noise('lowpass', 500, 100, .12, .5),
  sand: () => noise('lowpass', 1800, 250, .35, .6),
  thud: () => { noise('lowpass', 400, 80, .2, .7); tone('sine', 110, 50, .15, .4) },
  splash: () => noise('lowpass', 3500, 400, .6, .6),
  breath: () => noise('bandpass', 700, 1600, .3, .25),
  clash: () => { tone('square', 900, 300, .1, .2); noise('highpass', 2500, 1200, .15, .4) },
  foul: () => { tone('sawtooth', 220, 150, .4, .22) },
  miss: () => { tone('sawtooth', 260, 180, .35, .16) },
  early: () => { tone('square', 330, 330, .12, .2); tone('square', 330, 330, .12, .2, .18) },
  good: () => [523, 659, 784].forEach((f, i) => tone('triangle', f, f, .22, .3, i * .09)),
  home: () => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, .25, .3, i * .08)),
  record: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone('square', f, f, .2, .14, i * .11)),
  fanfare: () => [392, 392, 392, 523, 659, 523, 659, 784].forEach((f, i) => tone('sawtooth', f, f, .28, .13, i * .16)),
  shot: () => { noise('lowpass', 4500, 250, .22, .7); tone('square', 150, 45, .08, .25) },
  draw: () => noise('bandpass', 300, 700, .35, .15),
  perfect: () => [880, 1175, 1568].forEach((f, i) => tone('sine', f, f, .16, .2, i * .05)),
  clap: () => { for (const t of [0, .012, .023]) noise('bandpass', 1500, 1100, .05, .16, t) },
  tap: () => tone('triangle', 660, 660, .05, .15)
}
export function play(k) { if (ctx?.state === 'running' && sound.on) try { ALL[k]?.() } catch { } }
