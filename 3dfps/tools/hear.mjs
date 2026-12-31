// Measures the sounds, to compare them with each other or with something else:
//   node 3dfps/tools/hear.mjs [folder to write them to] [names]
// low to high: how much of the first 150 ms lies in each band, in dB. crest: how
// far the peak stands out, a thin click has 20 and a full shot about 10. d20: how
// many ms until it is 20 dB down. For comparison, shots of a Call of Duty match, heard
// with the place around them: about -6 -7 -11 -9 -9 -11 -16, crest 7 to 12, d20 80 to 500.
// One's own in Counter-Strike 2: about -7 -6 -8 -8 -11 -12 -16, crest 10 to 12, d20 200 to 500.
// In both 2 to 3.5 sounds a second stand out, half of the time it is 20 to 25 dB below the
// loudest, the place alone 40 to 47 dB; and running is 19 dB below a shot.
// With a folder, each one goes there as a .wav.
import { writeFileSync, mkdirSync } from 'node:fs'
import { render, NAMES, RATE } from '../noises.js'

const BANDS = [20, 80, 200, 500, 1200, 3000, 7000, 16000]
export function measure(x) {
  const n = Math.min(x.length, RATE * .15 | 0), e = Array(BANDS.length - 1).fill(0), db = v => 10 * Math.log10(v + 1e-12)
  for (let k = 0; k < e.length; k++) for (let i = 0; i < 24; i++) {
    const f = BANDS[k] * (BANDS[k + 1] / BANDS[k]) ** ((i + .5) / 24), w = 2 * Math.cos(2 * Math.PI * f / RATE)
    let a = 0, b = 0
    for (let j = 0; j < n; j++) { const c = x[j] + w * a - b; b = a; a = c }
    e[k] += (a * a + b * b - w * a * b) * f
  }
  const all = e.reduce((a, b) => a + b), top = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0), rms = Math.sqrt(x.slice(0, n).reduce((s, v) => s + v * v, 0) / n)
  const env = []
  for (let i = 0; i + 240 <= x.length; i += 48) { let s = 0; for (let j = 0; j < 240; j++) s += x[i + j] ** 2; env.push(s) }
  const at = env.indexOf(Math.max(...env)), end = env.findIndex((v, i) => i > at && v < env[at] / 100)
  return { bands: e.map(v => Math.round(db(v / all))), crest: 20 * Math.log10(top / rms), d20: (end < 0 ? env.length : end) - at, top }
}
function wav(l) {
  const n = l[0].length, c = l.length, b = Buffer.alloc(44 + n * c * 2)
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * c * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(c, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * c * 2, 28); b.writeUInt16LE(c * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * c * 2, 40)
  for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) b.writeInt16LE(Math.max(-1, Math.min(1, l[k][i])) * 32767, 44 + (i * c + k) * 2)
  return b
}
if (process.argv[1]?.endsWith('hear.mjs')) {
  const [to, ...names] = process.argv.slice(2)
  if (to) mkdirSync(to, { recursive: true })
  console.log(' '.repeat(14) + BANDS.slice(0, -1).map(b => String(b).padStart(5)).join('') + '  crest  d20   made in')
  for (const k of names.length ? names : NAMES) {
    const t = performance.now(), l = render(k), ms = performance.now() - t, m = measure(l[0])
    console.log(k.padEnd(14) + m.bands.map(b => String(b).padStart(5)).join('') + m.crest.toFixed(1).padStart(7) + String(m.d20).padStart(5) + ms.toFixed(1).padStart(8) + ' ms')
    if (to) writeFileSync(`${to}/${k}.wav`, wav(l))
  }
}
