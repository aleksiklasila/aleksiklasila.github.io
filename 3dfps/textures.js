// Every surface is painted here when the game loads, there are no image files.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace, NoColorSpace } from './lib/three.js'
import { dice } from './shared.js'

const draw = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); f(g, w, h, dice(w * 7 + h + f.toString().length)); return c }

// Flat patches in few tones, as if put down with a wide brush.
function flat(c, tones = 8, strong = 1.12) {
  const g = c.getContext('2d'), w = c.width, h = c.height, d = g.getImageData(0, 0, w, h), p = d.data
  for (let i = 0; i < p.length; i += 4) {
    const l = Math.max(1, p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11), v = l / 255 * tones, n = Math.floor(v), k = Math.min(1, Math.max(0, (v - n - .4) / .2)), q = (n + k * k * (3 - 2 * k)) / tones * 255 / l
    for (let j = 0; j < 3; j++) p[i + j] = (l + (p[i + j] - l) * strong) * q
  }
  g.putImageData(d, 0, 0)
  return c
}
function texture(c, sx, sy = sx, wrap = true) {
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  if (wrap) t.wrapS = t.wrapT = RepeatWrapping
  t.repeat.set(1 / sx, 1 / sy)
  t.anisotropy = 4
  return t
}

// Dirt in soft spots that goes on over the edges.
function spots(g, w, h, r, n, color, big, alpha) {
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, s = big * (.3 + r() * .7)
    for (const ox of [0, w, -w]) for (const oy of [0, h, -h]) {
      if (x + ox < -s || x + ox > w + s || y + oy < -s || y + oy > h + s) continue
      const f = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, s)
      f.addColorStop(0, `rgba(${color},${alpha * (.4 + r() * .6)})`); f.addColorStop(1, `rgba(${color},0)`)
      g.fillStyle = f
      g.fillRect(x + ox - s, y + oy - s, s * 2, s * 2)
    }
  }
}
function grain(g, w, h, r, much) {
  much *= .25
  const d = g.getImageData(0, 0, w, h)
  for (let i = 0; i < d.data.length; i += 4) { const v = (r() - .5) * much; d.data[i] += v; d.data[i + 1] += v; d.data[i + 2] += v }
  g.putImageData(d, 0, 0)
}
const fill = (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h) }
// A groove: dark, with light on the side of the sun.
function groove(g, x1, y1, x2, y2, w = 2, a = .4) {
  g.lineWidth = w; g.strokeStyle = `rgba(0,0,0,${a})`; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke()
  const o = w * .8; g.lineWidth = w * .6; g.strokeStyle = `rgba(255,255,255,${a * .45})`; g.beginPath(); g.moveTo(x1 + o, y1 + o); g.lineTo(x2 + o, y2 + o); g.stroke()
}

export function materials() {
  const m = {}
  m.deck = [texture(draw(512, 512, (g, w, h, r) => {
    fill(g, w, h, '#5d6f6a')
    spots(g, w, h, r, 60, '40,52,50', 90, .13); spots(g, w, h, r, 40, '136,150,140', 70, .12); spots(g, w, h, r, 12, '122,74,46', 26, .25)
    for (const v of [0, 256]) { groove(g, v + 1, 0, v + 1, h, 3); groove(g, 0, v + 1, w, v + 1, 3) }
    g.fillStyle = 'rgba(20,26,26,.5)'
    for (let y = 16; y < h; y += 32) for (const x of [10, 246, 266, 502]) { g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill() }
    for (let i = 0; i < 34; i++) { g.strokeStyle = `rgba(200,210,200,${.05 + r() * .13})`; g.lineWidth = 1; const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 90, y + (r() - .5) * 90); g.stroke() }
    grain(g, w, h, r, 13)
  }), 6)]
  m.plate = [texture(draw(256, 256, (g, w, h, r) => {
    fill(g, w, h, '#b4b9b6')
    spots(g, w, h, r, 20, '70,74,72', 60, .3); spots(g, w, h, r, 7, '132,84,52', 30, .35)
    g.lineCap = 'round'
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const a = (x + y) % 2 ? .6 : -.6, px = x * 16 + 8, py = y * 16 + 8, c = Math.cos(a) * 5, s = Math.sin(a) * 5; g.lineWidth = 3; g.strokeStyle = 'rgba(40,44,42,.42)'; g.beginPath(); g.moveTo(px - c + 1, py - s + 1); g.lineTo(px + c + 1, py + s + 1); g.stroke(); g.strokeStyle = 'rgba(245,250,246,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(px - c, py - s); g.lineTo(px + c, py + s); g.stroke() }
    groove(g, 1, 0, 1, h, 3); groove(g, 0, 1, w, 1, 3)
    grain(g, w, h, r, 9)
  }), 2.4)]
  m.grate = [texture(draw(128, 128, (g, w, h, r) => {
    fill(g, w, h, '#262b2e')
    for (let i = 0; i < 16; i++) { g.fillStyle = '#8d979c'; g.fillRect(i * 8, 0, 3, h); g.fillStyle = '#c3ccd0'; g.fillRect(i * 8, 0, 1, h) }
    for (let i = 0; i < 4; i++) { g.fillStyle = '#7c868b'; g.fillRect(0, i * 32, w, 4); g.fillStyle = '#b8c1c5'; g.fillRect(0, i * 32, w, 1) }
    spots(g, w, h, r, 6, '130,80,45', 26, .35)
  }), .8)]
  m.panel = [texture(draw(512, 512, (g, w, h, r) => {
    fill(g, w, h, '#e4e6e4')
    spots(g, w, h, r, 26, '110,116,116', 90, .16)
    // Rain takes dirt and rust down with it.
    for (let i = 0; i < 46; i++) { const x = r() * w, y = r() * h, l = 40 + r() * 170, f = g.createLinearGradient(0, y, 0, y + l), c = r() < .4 ? '134,82,48' : '70,78,78'; f.addColorStop(0, `rgba(${c},${.12 + r() * .24})`); f.addColorStop(1, `rgba(${c},0)`); g.fillStyle = f; for (const o of [0, -h]) g.fillRect(x, y + o, 2 + r() * 7, l) }
    for (let x = 0; x < w; x += 128) groove(g, x + 1, 0, x + 1, h, 3, .42)
    groove(g, 0, 1, w, 1, 3, .42)
    g.fillStyle = 'rgba(30,36,36,.4)'
    for (let y = 14; y < h; y += 42) for (let x = 0; x < w; x += 128) for (const o of [9, 121]) { g.beginPath(); g.arc(x + o, y, 2, 0, 7); g.fill() }
    grain(g, w, h, r, 7)
  }), 4.8, 3.6)]
  m.corr = [texture(draw(256, 256, (g, w, h, r) => {
    for (let x = 0; x < w; x++) { const t = x % 32 / 32, v = t < .34 ? 226 : t < .5 ? 226 - (t - .34) * 440 : t < .84 ? 156 : 156 + (t - .84) * 440; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, h) }
    spots(g, w, h, r, 16, '112,66,38', 40, .4); spots(g, w, h, r, 12, '30,34,36', 60, .24)
    grain(g, w, h, r, 9)
  }), 1.9)]
  m.paint = [texture(draw(256, 256, (g, w, h, r) => {
    fill(g, w, h, '#eceeec')
    spots(g, w, h, r, 16, '110,112,110', 80, .16); spots(g, w, h, r, 6, '128,84,52', 12, .28); spots(g, w, h, r, 10, '255,255,255', 60, .25)
    grain(g, w, h, r, 7)
  }), 2.4)]
  m.steel = [texture(draw(128, 128, (g, w, h, r) => { fill(g, w, h, '#d6d9da'); spots(g, w, h, r, 12, '60,64,66', 50, .2); spots(g, w, h, r, 4, '140,84,50', 14, .35); grain(g, w, h, r, 11) }), 1.5)]
  m.rust = [texture(draw(128, 128, (g, w, h, r) => { fill(g, w, h, '#dfd4cc'); spots(g, w, h, r, 26, '90,40,18', 30, .5); spots(g, w, h, r, 12, '240,190,140', 14, .4); grain(g, w, h, r, 24) }), 2)]
  m.crate = [texture(draw(256, 256, (g, w, h, r) => {
    fill(g, w, h, '#d8c8a8')
    for (let y = 0; y < 6; y++) { const s = r() * 30; g.fillStyle = `rgba(90,64,34,${s / 100})`; g.fillRect(0, y * 43, w, 43); groove(g, 0, y * 43, w, y * 43, 3, .5) }
    for (let i = 0; i < 80; i++) { g.strokeStyle = `rgba(80,54,26,${r() * .22})`; const y = r() * h, x = r() * w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 40 + r() * 80, y + (r() - .5) * 4); g.stroke() }
    g.fillStyle = '#c4b08a'
    for (const [x, y, a, b] of [[0, 0, w, 30], [0, h - 30, w, 30], [0, 0, 30, h], [w - 30, 0, 30, h]]) { g.fillStyle = '#c9b690'; g.fillRect(x, y, a, b); g.strokeStyle = 'rgba(40,26,10,.55)'; g.lineWidth = 3; g.strokeRect(x, y, a, b) }
    g.fillStyle = 'rgba(40,40,40,.7)'
    for (const x of [15, w - 15]) for (const y of [15, 60, h - 60, h - 15]) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill() }
    g.fillStyle = 'rgba(40,30,20,.5)'; g.font = '700 34px sans-serif'; g.textAlign = 'center'; g.fillText('CARGO', w / 2, h / 2 + 12)
    grain(g, w, h, r, 11)
  }), 1, 1, false)]
  m.vent = [texture(draw(64, 64, (g, w, h) => { fill(g, w, h, '#a9b0b3'); for (let y = 6; y < h - 6; y += 8) { g.fillStyle = '#23292c'; g.fillRect(5, y, w - 10, 5); g.fillStyle = '#d9dfe1'; g.fillRect(5, y + 5, w - 10, 1.5) } }), 1, 1, false)]
  m.hazard = [texture(draw(128, 128, (g, w, h, r) => { fill(g, w, h, '#e0b02e'); g.fillStyle = '#23252a'; for (let i = -2; i < 5; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + 32, 0); g.lineTo(i * 64 + 32 - 128, h); g.lineTo(i * 64 - 128, h); g.fill() } spots(g, w, h, r, 14, '80,70,60', 30, .45); grain(g, w, h, r, 11) }), 1.1)]
  m.pad = [texture(draw(256, 256, (g, w, h, r) => { fill(g, w, h, '#4c6158'); spots(g, w, h, r, 24, '30,40,38', 60, .35); spots(g, w, h, r, 10, '120,130,120', 40, .22); grain(g, w, h, r, 12) }), 4)]
  m.concrete = [texture(draw(512, 512, (g, w, h, r) => {
    fill(g, w, h, '#d2d2cc')
    spots(g, w, h, r, 34, '90,92,88', 90, .2); spots(g, w, h, r, 22, '240,240,232', 60, .22); spots(g, w, h, r, 9, '70,62,52', 40, .3)
    groove(g, 1, 0, 1, h, 3, .35); groove(g, 0, 1, w, 1, 3, .35)
    g.fillStyle = 'rgba(40,40,38,.4)'; for (const x of [70, w - 70]) for (const y of [70, h - 70]) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill() }
    cracks(g, w, h, r, 5, 'rgba(40,40,38,.4)'); grain(g, w, h, r, 14)
  }), 4)]
  // Clay on a wall: brushed by hand, worn below, cracked.
  m.plaster = [texture(draw(512, 512, (g, w, h, r) => {
    fill(g, w, h, '#e9e4da')
    spots(g, w, h, r, 30, '176,152,120', 130, .1); spots(g, w, h, r, 30, '255,252,242', 90, .16); spots(g, w, h, r, 14, '112,88,62', 26, .13)
    for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * h, a = r() * 6; g.strokeStyle = r() < .5 ? `rgba(120,96,70,${r() * .1})` : `rgba(255,250,238,${r() * .16})`; g.lineWidth = 2 + r() * 5; g.beginPath(); g.arc(x, y, 14 + r() * 34, a, a + .9); g.stroke() }
    cracks(g, w, h, r, 9, 'rgba(84,62,42,.45)'); grain(g, w, h, r, 13)
  }), 3.4)]
  m.sand = [texture(draw(512, 512, (g, w, h, r) => {
    fill(g, w, h, '#cdb58d'); spots(g, w, h, r, 44, '164,134,94', 90, .34); spots(g, w, h, r, 36, '232,212,172', 80, .36); spots(g, w, h, r, 10, '120,100,76', 40, .25)
    // Ripples of the wind.
    for (let y = 0; y < h; y += 16) { g.strokeStyle = `rgba(120,94,62,${.05 + r() * .1})`; g.lineWidth = 3 + r() * 3; g.beginPath(); for (let x = 0; x <= w; x += 16) { const v = y + Math.sin(x / w * 6.2832 * 2 + y * .05) * 5; x ? g.lineTo(x, v) : g.moveTo(x, v) } g.stroke() }
    stones(g, w, h, r, 130, 1, 3); grain(g, w, h, r, 15)
  }), 7)]
  m.brick = [texture(draw(512, 512, (g, w, h, r) => {
    fill(g, w, h, '#b7b0a4')
    for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) { const v = 196 + r() * 50, px = x * 64 + (y % 2) * 32 + 2; g.fillStyle = `rgb(${v},${v * (.95 + r() * .05)},${v * (.91 + r() * .06)})`; for (const o of [0, w]) g.fillRect(px + o, y * 32 + 2, 60, 28); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(px, y * 32 + 2, 60, 2); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(px, y * 32 + 28, 60, 2) }
    spots(g, w, h, r, 22, '50,42,38', 80, .24); spots(g, w, h, r, 8, '230,226,214', 50, .2); grain(g, w, h, r, 14)
  }), 2.4)]
  m.planks = [texture(draw(512, 512, (g, w, h, r) => {
    for (let y = 0; y < 8; y++) { const v = 200 + r() * 42; g.fillStyle = `rgb(${v},${v * .95},${v * .88})`; g.fillRect(0, y * 64, w, 64); for (let i = 0; i < 22; i++) { g.strokeStyle = `rgba(74,54,34,${.06 + r() * .16})`; g.lineWidth = 1 + r(); const a = y * 64 + 4 + r() * 56; g.beginPath(); g.moveTo(0, a); g.bezierCurveTo(w * .3, a + (r() - .5) * 8, w * .7, a + (r() - .5) * 8, w, a); g.stroke() } const x = r() * w; groove(g, x, y * 64, x, y * 64 + 64, 3, .5); g.fillStyle = 'rgba(30,24,20,.6)'; for (const o of [-8, 10]) for (const q of [14, 50]) { g.beginPath(); g.arc(x + o, y * 64 + q, 2, 0, 7); g.fill() } groove(g, 0, y * 64 + 1, w, y * 64 + 1, 4, .6) }
    spots(g, w, h, r, 14, '60,56,50', 70, .2); grain(g, w, h, r, 9)
  }), 1.8)]
  m.cloth = [texture(draw(128, 128, (g, w, h, r) => { fill(g, w, h, '#dedbd2'); g.lineWidth = 1; for (let i = 0; i < 64; i++) { g.strokeStyle = `rgba(0,0,0,${.05 + r() * .07})`; g.beginPath(); g.moveTo(i * 2, 0); g.lineTo(i * 2, h); g.moveTo(0, i * 2); g.lineTo(w, i * 2); g.stroke() } spots(g, w, h, r, 9, '70,60,46', 34, .22) }), .7)]
  m.snow = [texture(draw(512, 512, (g, w, h, r) => { fill(g, w, h, '#eef3f7'); spots(g, w, h, r, 40, '176,194,212', 80, .3); spots(g, w, h, r, 40, '255,255,255', 60, .6); spots(g, w, h, r, 12, '150,150,146', 14, .25); grain(g, w, h, r, 8) }), 7)]
  m.gravel = [texture(draw(256, 256, (g, w, h, r) => { fill(g, w, h, '#9a9a94'); stones(g, w, h, r, 900, 3, 9); spots(g, w, h, r, 10, '50,54,56', 60, .26) }), 3)]
  m.dirt = [texture(draw(512, 512, (g, w, h, r) => {
    fill(g, w, h, '#8a7862'); spots(g, w, h, r, 50, '92,76,58', 90, .4); spots(g, w, h, r, 34, '166,150,126', 70, .3); spots(g, w, h, r, 12, '52,44,38', 50, .4); spots(g, w, h, r, 8, '100,108,70', 44, .3)
    stones(g, w, h, r, 240, 1.5, 4)
    for (const x of [130, 190]) { const f = g.createLinearGradient(x, 0, x + 34, 0); f.addColorStop(0, 'rgba(50,40,30,0)'); f.addColorStop(.5, 'rgba(50,40,30,.3)'); f.addColorStop(1, 'rgba(50,40,30,0)'); g.fillStyle = f; g.fillRect(x, 0, 34, h) }
    grain(g, w, h, r, 18)
  }), 8)]
  // Grass, in tufts. Leaves are the same from nearer, and darker between.
  const green = (bg, n, long, a) => (g, w, h, r) => { fill(g, w, h, bg); spots(g, w, h, r, 40, '96,104,70', 80, .22); spots(g, w, h, r, 34, '246,246,214', 60, .24); g.lineCap = 'round'; for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, s = long * (.5 + r()), t = (r() - .5) * s, v = r() < .5 ? `rgba(58,70,34,${a * (.4 + r())})` : `rgba(255,255,220,${a * (.3 + r() * .8)})`; for (const ox of [0, w, -w]) for (const oy of [0, h, -h]) { if (x + ox < -30 || x + ox > w + 30 || y + oy < -30 || y + oy > h + 30) continue; g.strokeStyle = v; g.lineWidth = 2 + s * .12; g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox, y + oy - s * .6, x + ox + t, y + oy - s); g.stroke() } } grain(g, w, h, r, 9) }
  m.grass = [texture(draw(512, 512, green('#d9ddc4', 520, 15, .2)), 6)]
  m.leaf = [texture(draw(256, 256, green('#cfd6b8', 420, 20, .34)), 2.2)]
  m.rock = [texture(draw(512, 512, (g, w, h, r) => { fill(g, w, h, '#c6c8c8'); spots(g, w, h, r, 50, '96,100,104', 90, .34); spots(g, w, h, r, 40, '238,240,240', 50, .34); cracks(g, w, h, r, 22, 'rgba(46,50,54,.5)'); grain(g, w, h, r, 20) }), 4)]
  m.scrap = [texture(draw(512, 512, (g, w, h, r) => {
    fill(g, w, h, '#8d847c')
    for (let i = 0; i < 420; i++) { const c = [[150, 84, 54], [120, 122, 124], [170, 150, 120], [84, 104, 118], [152, 132, 60], [90, 74, 66]][r() * 6 | 0], v = .95 + r() * .55; g.save(); g.translate(r() * w, r() * h); g.rotate(r() * 6); g.fillStyle = `rgb(${c.map(o => o * v)})`; const a = 12 + r() * 60, b = 5 + r() * 22; g.fillRect(-a / 2, -b / 2, a, b); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(-a / 2, -b / 2, a, 2); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(-a / 2, b / 2 - 3, a, 3); g.restore() }
    spots(g, w, h, r, 14, '60,48,40', 60, .3); grain(g, w, h, r, 12)
  }), 3)]
  for (const k in m) { m[k] = m[k][0]; flat(m[k].image) }
  return m
}
function cracks(g, w, h, r, n, c) { for (let i = 0; i < n; i++) { let x = r() * w, y = r() * h, a = r() * 6; g.strokeStyle = c; g.lineWidth = .8 + r() * 1.4; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { a += (r() - .5) * 1.2; x += Math.cos(a) * 16; y += Math.sin(a) * 16; g.lineTo(x, y) } g.stroke() } }
function stones(g, w, h, r, n, a, b) { for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, s = a + r() * (b - a), v = 90 + r() * 130; g.fillStyle = 'rgba(30,28,26,.4)'; g.beginPath(); g.ellipse(x + 1, y + 1.5, s, s * .75, r() * 3, 0, 7); g.fill(); g.fillStyle = `rgb(${v},${v * .97},${v * .92})`; g.beginPath(); g.ellipse(x, y, s * .9, s * .65, r() * 3, 0, 7); g.fill() } }
// What cloth, skin and guns are covered with. Red: threads and scratches. Green:
// large spots, for camouflage. Blue: drops and runs.
export function threads() {
  const N = 256, r = dice(91), out = new Uint8ClampedArray(N * N * 4), wrap = v => (v + N) % N
  const soft = cells => { const v = Array.from({ length: cells * cells }, () => r()), at = (x, y) => v[(y % cells) * cells + x % cells], s = t => t * t * (3 - 2 * t); return (x, y) => { const a = x / N * cells, b = y / N * cells, i = Math.floor(a), j = Math.floor(b), p = s(a - i), q = s(b - j); return (at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q } }
  const a = soft(6), b = soft(14), c = soft(34), d = soft(90), drops = new Float32Array(N * N)
  for (let i = 0; i < 150; i++) {
    const x = r() * N, y = r() * N, s = r() < .12 ? 12 + r() * 16 : 1.5 + r() * 5, l = r() < .3 ? s * (2 + r() * 5) : 0, top = .3 + r() * .7
    for (let v = -s * 1.3; v < s * 1.3 + l; v++) for (let u = -s * 1.3; u < s * 1.3; u++) {
      const o = Math.max(1 - Math.hypot(u, v) / s, v > 0 && l ? (1 - v / (l + s)) * (1 - Math.abs(u) / (s * .3 + 1)) : 0) + (c(wrap(x + u), wrap(y + v)) - .5) * .7, k = wrap(Math.round(y + v)) * N + wrap(Math.round(x + u))
      drops[k] = Math.max(drops[k], Math.min(1, o * 1.6) * top)
    }
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, weave = ((x + (y >> 1)) % 4 < 2 ? .06 : -.06) + ((x - y + N) % 8 < 1 ? -.05 : 0)
    out[i] = 255 * (.5 + weave + (c(x, y) - .5) * .38 + (d(x, y) - .5) * .34 + (r() - .5) * .12)
    out[i + 1] = 255 * (.5 + (a(x, y) * .55 + b(x, y) * .33 + c(x, y) * .12 - .5) * 1.7)
    out[i + 2] = 255 * drops[y * N + x]
    out[i + 3] = 255
  }
  const v = document.createElement('canvas')
  v.width = v.height = N
  v.getContext('2d').putImageData(new ImageData(out, N, N), 0, 0)
  const t = texture(v, 1)
  t.colorSpace = NoColorSpace
  t.anisotropy = 2
  return t
}

export const sign = s => texture(draw(512, Math.round(512 * s.h / s.w), (g, w, h) => {
  fill(g, w, h, s.bg); g.strokeStyle = '#e8e4d6'; g.lineWidth = 6; g.strokeRect(9, 9, w - 18, h - 18)
  g.fillStyle = '#f1ede0'; g.textAlign = 'center'; g.textBaseline = 'middle'
  let size = h * .56; g.font = `800 ${size}px system-ui, sans-serif`
  const wide = g.measureText(s.text).width; if (wide > w * .88) { size *= w * .88 / wide; g.font = `800 ${size}px system-ui, sans-serif` }
  g.fillText(s.text, w / 2, h / 2 + size * .05)
}), 1, 1, false)

export const label = (text, color) => texture(draw(256, 64, (g, w, h) => {
  g.font = '700 30px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.7)'; g.strokeText(text, w / 2, 24); g.fillStyle = color; g.fillText(text, w / 2, 24)
  g.beginPath(); g.moveTo(w / 2 - 8, 46); g.lineTo(w / 2 + 8, 46); g.lineTo(w / 2, 56); g.fill()
}), 1, 1, false)

// A bullet hole, a splash and a web. The last two are white, to be given a color.
export const hole = () => texture(draw(384, 128, (g, w, h, r) => {
  const star = (x, y, a, b, n, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i <= n; i++) { const t = i / n * 6.2832, s = i % 2 ? a : b * (.75 + r() * .5); g.lineTo(x + Math.cos(t) * s, y + Math.sin(t) * s) } g.fill() }
  star(64, 64, 30, 56, 18, 'rgba(225,222,214,.55)'); star(64, 64, 17, 34, 14, '#0c0b10'); star(64, 64, 10, 14, 10, '#000')
  g.fillStyle = '#fff'
  const spot = (x, y, s) => { g.beginPath(); g.arc(x, y, s, 0, 7); g.fill() }
  spot(192, 64, 24)
  for (let i = 0; i < 13; i++) { const t = r() * 6.28, d = 20 + r() * 22; spot(192 + Math.cos(t) * d * .6, 64 + Math.sin(t) * d * .6, 7 + r() * 8); if (d > 26) { g.lineWidth = 3 + r() * 4; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(192, 64); g.lineTo(192 + Math.cos(t) * d, 64 + Math.sin(t) * d); g.stroke() } spot(192 + Math.cos(t) * (d + 10), 64 + Math.sin(t) * (d + 10), 2 + r() * 5) }
  g.strokeStyle = '#fff'; g.lineCap = 'round'
  const a = Array.from({ length: 9 }, (_, i) => [(i + r() * .5) / 9 * 6.283, 46 + r() * 15]), at = ([t, d], k) => [320 + Math.cos(t) * d * k, 64 + Math.sin(t) * d * k]
  g.lineWidth = 2.6; for (const o of a) { g.beginPath(); g.moveTo(320, 64); g.lineTo(...at(o, 1)); g.stroke() }
  g.lineWidth = 1.8; for (const k of [.2, .38, .57, .77, .95]) { g.beginPath(); a.forEach((o, i) => { const e = a[(i + 1) % 9], [x, y] = at(o, k), [u, v] = at(e, k), c = .8; if (!i) g.moveTo(x, y); g.quadraticCurveTo(320 + ((x + u) / 2 - 320) * c, 64 + ((y + v) / 2 - 64) * c, u, v) }); g.stroke() }
}), 1, 1, false)
// The shade under who stands there: with an edge, as all else.
export const blob = () => texture(draw(64, 64, (g, w) => {
  const f = g.createRadialGradient(w / 2, w / 2, 4, w / 2, w / 2, 32)
  f.addColorStop(0, 'rgba(8,4,20,.62)'); f.addColorStop(.62, 'rgba(8,4,20,.5)'); f.addColorStop(.72, 'rgba(8,4,20,.16)'); f.addColorStop(.98, 'rgba(8,4,20,0)')
  g.fillStyle = f; g.fillRect(0, 0, w, w)
}), 1, 1, false)
