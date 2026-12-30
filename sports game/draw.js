// What one sees: the stadium, the pool, those who take part and the signs. One
// canvas for all, a part of it for each player who has an own view.
import { HURDLES, HIGH, ZONE, SECTOR, MEDALS, medal, target, show } from './events.js'
import { SCENES, kayak } from './scenes.js'
import { man, swimmer, run, mix, POSE, INK, TALL } from './man.js'

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, RAD = Math.PI / 180
const FONT = '"Trebuchet MS","Segoe UI",Verdana,sans-serif'
const GOLD = '#ffd23f'
// What the buttons do, in a word.
const WORDS = {
  sprint: ['Run', ''], hurdles: ['Run', 'Jump'], swim: ['Swim', 'Breathe'], kayak: ['Pull in rhythm', ''], long: ['Run', 'Hold: jump'], triple: ['Run', 'Hold: jump'], high: ['Run', 'Hold: jump'], vault: ['Run', 'Hold: plant'],
  javelin: ['Run', 'Hold: throw'], shot: ['Power', 'Hold: put'], hammer: ['Spin', 'Let go'], archery: ['Aim', 'Hold: draw'], lift: ['Pull, balance', 'Get under'], ski: ['Balance', 'Push off, land'], skeet: ['Shoot', 'Golden'], tramp: ['Spin', 'Push off, stretch']
}
const SIGNS = ['FASTER', 'HIGHER', 'STRONGER', 'GO! GO!', 'RUN!', 'JUMP!', 'SPORTS GAME']

// A picture that is made once and then only copied.
const kept = new Map()
function keep(key, w, h, f) {
  let o = kept.get(key)
  if (!o) {
    // Zooming and turning make new sizes: the old ones are not needed.
    if (kept.size > 24) kept.clear()
    o = document.createElement('canvas'); o.width = Math.ceil(w); o.height = Math.ceil(h); f(o.getContext('2d'), o.width, o.height); kept.set(key, o)
  }
  return o
}
function dice(a) { return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }

export class View {
  constructor(canvas) { this.canvas = canvas; this.c = canvas.getContext('2d', { alpha: false }); this.most = 2.1e6; this.opt = { bits: true, lively: true, blink: true, keys: true, hints: true }; this.resize() }
  resize() {
    const w = innerWidth, h = innerHeight, k = Math.min(devicePixelRatio || 1, Math.sqrt(this.most / (w * h)))
    this.canvas.width = Math.round(w * k); this.canvas.height = Math.round(h * k); this.k = k
    kept.clear()
  }
  // Where the views are, in parts of the screen. Those on a wide screen lie on
  // top of each other when there are two, as everything goes to the right.
  static split(n, w = innerWidth, h = innerHeight) {
    if (n < 2) return [[0, 0, 1, 1]]
    if (n === 2 || h > w) return Array.from({ length: n }, (_, i) => [0, i / n, 1, 1 / n])
    return Array.from({ length: n }, (_, i) => [i % 2 / 2, (i >> 1) / 2, n === 3 && i === 2 ? 1 : .5, .5])
  }
  begin(part) {
    const c = this.c, W = this.canvas.width, H = this.canvas.height, [x, y, w, h] = part
    c.save()
    const px = Math.round(x * W), py = Math.round(y * H)
    this.w = Math.round((x + w) * W) - px; this.h = Math.round((y + h) * H) - py
    c.beginPath(); c.rect(px, py, this.w, this.h); c.clip(); c.translate(px, py)
    this.u = clamp(Math.min(this.w / 860, this.h / 400) * (part[2] < 1 || part[3] < 1 ? 1.18 : 1) * (this.far ? 1.12 : 1), .8 * this.k, 2.6)
    return c
  }
  end() {
    const c = this.c
    c.strokeStyle = '#0b0f16'; c.lineWidth = 3; if (this.w < this.canvas.width || this.h < this.canvas.height) c.strokeRect(0, 0, this.w, this.h)
    c.restore()
  }

  // ---- behind it all

  sky(shift) {
    const { c, w, h } = this, hy = h * .5
    const g = keep(`sky${h}`, 4, h, (o, W, H) => { const l = o.createLinearGradient(0, 0, 0, H * .5); l.addColorStop(0, '#2f8fe0'); l.addColorStop(1, '#bfe6fb'); o.fillStyle = l; o.fillRect(0, 0, W, H) })
    c.drawImage(g, 0, 0, w, h)
    const cloud = keep(`cloud${h}`, h * .5, h * .16, (o, W, H) => { o.fillStyle = '#ffffffd0'; for (const [x, y, r] of [[.25, .68, .3], [.45, .45, .42], [.65, .6, .36], [.82, .74, .24]]) { o.beginPath(); o.arc(x * W, y * H, r * H, 0, 7); o.fill() } })
    const span = w + h
    for (let i = 0; i < 4; i++) c.drawImage(cloud, ((i * span / 4 - shift * .06) % span + span) % span - h * .5, h * (.03 + .07 * (i * 7 % 3)))
    // The stands, full of people.
    const sh = Math.round(h * .27), sw = Math.round(sh * 3.6)
    const stand = keep(`stand${h}`, sw, sh, (o, W, H) => {
      const r = dice(5), rows = 9, top = H * .16
      o.fillStyle = '#e8edf3'; o.fillRect(0, 0, W, top); o.fillStyle = '#c3ccd8'; o.fillRect(0, top * .7, W, top * .3)
      o.fillStyle = '#46536b'; o.fillRect(0, top, W, H)
      const size = (H - top) / rows
      for (let y = 0; y < rows; y++) {
        o.fillStyle = y % 2 ? '#3d495f' : '#4c5a74'; o.fillRect(0, top + y * size, W, size)
        const n = Math.round(W / size / .82)
        for (let x = 0; x < n; x++) {
          if (r() < .07) continue
          const cx = (x + .5) * W / n, cy = top + (y + .45) * size
          o.fillStyle = ['#e2574c', '#f2b134', '#4fb0c6', '#f7f7f2', '#7a5cc2', '#59b368', '#e98bb0', '#2f6fb0'][r() * 8 | 0]
          o.fillRect(cx - size * .32, cy, size * .64, size * .55)
          o.fillStyle = ['#f3c9a5', '#d9a077', '#8d5a3a', '#5d3a26'][r() * 4 | 0]
          o.beginPath(); o.arc(cx, cy - size * .08, size * .23, 0, 7); o.fill()
        }
      }
      o.fillStyle = '#5b6880'; for (const x of [0, .5]) o.fillRect(x * W, top, size * .7, H)
    })
    // They jump a little when it gets exciting.
    const wave = this.joy && this.opt.lively ? Math.abs(Math.sin(performance.now() / 90)) * this.joy * h * .008 : 0
    for (let x = -((shift * .3) % sw + sw) % sw; x < w; x += sw) c.drawImage(stand, Math.floor(x), hy - sh - wave)
    // Boards with words.
    const bh = Math.round(h * .055), bw = bh * 6
    const boards = keep(`boards${h}`, bw * SIGNS.length, bh, (o, W, H) => SIGNS.forEach((t, i) => {
      o.fillStyle = ['#d8343b', '#1f63b5', '#12805c', '#e08a12'][i % 4]; o.fillRect(i * bw, 0, bw - 2, H)
      o.fillStyle = '#fff'; o.font = `italic 800 ${H * .62}px ${FONT}`; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText(t, (i + .5) * bw, H * .54)
    }))
    const all = boards.width
    for (let x = -((shift * .6) % all + all) % all; x < w; x += all) c.drawImage(boards, Math.floor(x), hy - bh)
  }
  grass(shift, z) {
    const { c, w, h } = this, hy = h * .5, l = keep(`grass${h}`, 4, h * .5, (o, W, H) => { const g = o.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#5aa844'); g.addColorStop(1, '#3f8a34'); o.fillStyle = g; o.fillRect(0, 0, W, H) })
    c.drawImage(l, 0, hy, w, h - hy)
    const d = 5 * this.s
    c.fillStyle = '#ffffff12'
    for (let x = -((shift % (2 * d)) + 2 * d) % (2 * d); x < w; x += 2 * d) c.fillRect(x, hy, d, h - hy)
  }

  // ---- a race

  // lanes: { r, name, color, look, me } from far to near.
  race(e, lanes, me, cam, race, bare = false) {
    const { c, w, h } = this, swims = e.id === 'swim', rows = e.id === 'kayak', n = lanes.length
    const s = this.s = Math.min(w / 13, h / 6.4, h * .39 / n * 2.3)
    cam.x += (me.x + w / s * .14 + me.v * .12 - cam.x) * (cam.new ? 1 : .12); cam.new = false
    const X = x => (x - cam.x) * s + w * .5, shift = cam.x * s, top = h * .55, deep = h * .39, lane = deep / Math.max(n, 3), slant = .45
    if (swims) this.hall(shift, top); else { this.sky(shift); this.grass(shift) }
    const line = (x, col, wd) => { const a = X(x); if (a < -deep || a > w + deep) return; c.strokeStyle = col; c.lineWidth = wd; c.beginPath(); c.moveTo(a + deep * slant / 2, top); c.lineTo(a - deep * slant / 2, top + deep); c.stroke() }
    if (swims) this.pool(X, top, deep, lane, n, shift, e)
    else if (rows) this.lake(X, top, deep, lane, n, shift, e)
    else {
      c.fillStyle = '#c8553d'; c.fillRect(0, top, w, deep)
      c.fillStyle = '#ffffff10'; for (let x = Math.floor(cam.x / 4) * 4 - 20; x < cam.x + 24; x += 4) { const a = X(x); c.beginPath(); c.moveTo(a + deep * slant / 2, top); c.lineTo(a + 2 * s + deep * slant / 2, top); c.lineTo(a + 2 * s - deep * slant / 2, top + deep); c.lineTo(a - deep * slant / 2, top + deep); c.fill() }
      c.fillStyle = '#fff'; for (let i = 0; i <= Math.max(n, 3); i++) c.fillRect(0, top + i * lane - 1, w, Math.max(1.5, s * .03))
      line(0, '#fff', s * .06)
      for (let d = 10; d < e.length; d += 10) line(d, '#ffffff55', s * .03)
      c.textAlign = 'center'; c.fillStyle = '#ffffffd0'
      c.font = `800 ${s * .34}px ${FONT}`
      for (let d = 10; d < e.length; d += 10) c.fillText(d, X(d) - deep * slant * .54, top + deep + s * .34)
      // The finish.
      const f = X(e.length)
      if (f < w + deep) for (let i = 0, k = deep / 14; i < 14; i++) for (const j of [0, 1]) { c.fillStyle = (i + j) % 2 ? '#111' : '#fff'; c.fillRect(f + deep * slant * (.5 - i / 14) + j * s * .16, top + i * k, s * .17, k + 1) }
    }
    lanes.forEach((l, i) => {
      const r = l.r, y = top + (i + .82) * lane, off = deep * slant * (.5 - (i + .82) / (deep / lane)), x = X(r.x) + off
      if (e.id === 'hurdles') HURDLES.forEach((d, k) => { const a = X(d) + off; if (a > -s && a < w + s && d <= r.x + .1) this.hurdle(a, y, lane, slant, r.fell.has(k)) })
      if (x > -2 * s && x < w + 2 * s) {
        c.fillStyle = '#0003'; if (!swims && !rows) { c.beginPath(); c.ellipse(x, y, s * .36, s * .08, 0, 0, 7); c.fill() }
        if (l.me) { c.fillStyle = l.color; c.globalAlpha = .28; c.beginPath(); c.ellipse(x, y, s * .62, s * .15, 0, 0, 7); c.fill(); c.globalAlpha = 1 }
        c.globalAlpha = l.ghost ? .55 : 1
        this.wall = X(0) + off
        if (swims) this.swims(r, x, y, s, l, race)
        else if (rows) kayak(c, x, y - lane * .25, s * .95, this.swing(r), l.look, r.x)
        else man(c, x, y - r.y * s * .8, s, this.runs(r, race, l), l.look)
        c.globalAlpha = 1
        const tag = s * (rows ? 1.65 : swims && r.phase === 'swim' ? .75 : TALL + .12 + r.y * .8)
        if (!bare && (l.me || lane > 26 * this.u)) this.tag(l.name, x, y - tag, l.color, l.me ? 1 : .8)
      }
      if (e.id === 'hurdles') HURDLES.forEach((d, k) => { const a = X(d) + off; if (a > -s && a < w + s && d > r.x + .1) this.hurdle(a, y, lane, slant, r.fell.has(k)) })
    })
    this.bits(cam, X, () => top + (lanes.findIndex(l => l.r === me) + .82) * lane, s)
    if (!bare) this.way(e, lanes)
  }
  // Which blade is in the water.
  swing(r) { return r.side ? (r.side === 'l' ? 1 : -1) * Math.cos(Math.PI * clamp(r.mark, 0, 1)) * (r.steps ? 1 : .3) : Math.sin(r.x * 1.15) }
  lake(X, top, deep, lane, n, shift, e) {
    const { c, w, h, s } = this, t = performance.now() / 1000, y0 = top - deep * .12
    c.fillStyle = '#2f86b8'; c.fillRect(0, y0, w, h - y0); c.fillStyle = '#4c7d3a'; c.fillRect(0, y0 - s * .1, w, s * .12)
    c.lineWidth = s * .035
    for (let i = 0, y = y0 + s * .15; y < h; y += s * .2, i++) { const d = s * (1.3 + i * .12); c.strokeStyle = i % 3 ? '#ffffff30' : '#1d5f8c70'; c.beginPath(); for (let x = -((shift + i * d * .37 + Math.sin(t + i) * s * .3) % d + d) % d; x < w; x += d) { c.moveTo(x, y); c.quadraticCurveTo(x + d * .16, y - s * .06, x + d * .36, y) } c.stroke() }
    for (let i = 0; i <= Math.max(n, 3); i++) for (let m = Math.floor((shift - w * .6) / s / 5) * 5; X(m) < w + 9; m += 5) { const x = X(m) + deep * .45 * (.5 - i * lane / deep), y = top + i * lane; if (m < 0 || m > e.length) continue; c.fillStyle = m === e.length || !m ? '#ff3d30' : m % 50 ? '#ffd23f' : '#fff'; c.beginPath(); c.arc(x, y + Math.sin(t * 2 + m) * s * .02, s * (m % 50 ? .07 : .13), 0, 7); c.fill() }
    for (let d = 50; d < e.length; d += 50) this.text(`${d} m`, X(d) - deep * .24, top + deep + s * .2, s * .26)
    const a = X(e.length)
    if (a < w + deep) { c.strokeStyle = '#ffffffb0'; c.lineWidth = s * .1; c.setLineDash([s * .25, s * .2]); c.beginPath(); c.moveTo(a + deep * .225, top); c.lineTo(a - deep * .225, top + deep); c.stroke(); c.setLineDash([]) }
  }
  // People in a hall, only their heads.
  crowd(y0, y1) {
    const { c, w, h } = this, o = keep(`hall${w}x${h}`, w, y1 - y0, (o, W, H) => { const r = dice(9); for (let y = 0; y < 5; y++) for (let x = 0; x < W; x += H * .2) { o.fillStyle = ['#4a3d7d', '#54468c', '#41346f', '#5d4f98'][r() * 4 | 0]; const px = x + (y % 2) * H * .1, py = H * (.12 + y * .2); o.beginPath(); o.arc(px, py, H * .075, 0, 7); o.fill(); o.fillRect(px - H * .1, py + H * .06, H * .2, H * .3) } })
    c.drawImage(o, 0, y0)
  }
  runs(r, race, l) {
    if (race.phase !== 'go') return race.phase === 'set' ? POSE.set : POSE.marks
    if (r.done) return r.v < 2.2 ? (l.first ? POSE.won : POSE.stand) : l.first ? { ...run(r.x, r.v), la: POSE.won.la, ra: POSE.won.ra } : run(r.x, r.v)
    if (r.air >= 0) return POSE.hurdle
    if (r.trip > 0) return { ...run(r.x, r.v), lean: .7, la: [1.6, .4], ra: [-1.4, .4] }
    if (r.v < .3) return POSE.set
    // Out of the blocks one comes up slowly.
    const p = run(r.x, r.v)
    return r.x < 8 ? mix({ ...p, lean: 1.0 }, p, r.x / 8) : p
  }
  hurdle(x, y, lane, slant, fell) {
    const { c, s } = this, d = lane * .34, k = slant, H = HIGH * s * .8, a = [x + d * k, y - d], b = [x - d * k, y + d * .35], bar = (p, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); p.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.stroke() }
    c.lineCap = 'butt'
    if (fell) { const f = s * .75; bar([[a[0], a[1]], [a[0] + f, a[1]]], '#6b7484', s * .05); bar([[b[0], b[1]], [b[0] + f, b[1]]], '#6b7484', s * .05); bar([[a[0] + f, a[1]], [b[0] + f, b[1]]], '#fff', s * .12); return }
    for (const p of [a, b]) bar([[p[0] - s * .35, p[1]], [p[0], p[1]], [p[0], p[1] - H]], '#4d5666', s * .055)
    bar([[a[0], a[1] - H], [b[0], b[1] - H]], INK, s * .2); bar([[a[0], a[1] - H], [b[0], b[1] - H]], '#fff', s * .15)
    const m = (t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - H]
    bar([m(.35), m(.65)], '#e2574c', s * .15)
  }
  hall(shift, top) {
    const { c, w, h } = this
    c.fillStyle = '#d7e9ef'; c.fillRect(0, 0, w, h)
    const d = h * .5
    for (let x = -((shift * .5) % d + d) % d; x < w; x += d) { c.fillStyle = '#9fd3e8'; c.fillRect(x + d * .08, h * .06, d * .84, h * .2); c.fillStyle = '#ffffff70'; c.beginPath(); c.moveTo(x + d * .2, h * .26); c.lineTo(x + d * .4, h * .06); c.lineTo(x + d * .52, h * .06); c.lineTo(x + d * .32, h * .26); c.fill() }
    const bh = h * .09, bw = bh * 5
    for (let i = Math.floor(shift * .7 / bw), x = i * bw - shift * .7; x < w; i++, x += bw) { c.fillStyle = ['#d8343b', '#1f63b5', '#12805c', '#e08a12'][(i % 4 + 4) % 4]; c.fillRect(x, h * .33, bw - 3, bh); c.fillStyle = '#fff'; c.font = `italic 800 ${bh * .55}px ${FONT}`; c.textAlign = 'center'; c.fillText(['SWIM!', 'SPLASH', 'BREATHE', 'GO! GO!'][(i % 4 + 4) % 4], x + bw / 2, h * .33 + bh * .7) }
    c.fillStyle = '#eef6f8'; c.fillRect(0, h * .42, w, top - h * .42)
    c.fillStyle = '#b9d5dd'; c.fillRect(0, top - h * .02, w, h * .02)
  }
  pool(X, top, deep, lane, n, shift, e) {
    const { c, w, h, s } = this, sl = .45, edge = (x, d) => X(x) + deep * sl * (.5 - d / deep), t = performance.now() / 1000
    c.fillStyle = '#dfeaee'; c.fillRect(0, top, w, h - top)
    c.fillStyle = '#2aa0d8'; c.beginPath(); c.moveTo(edge(0, 0), top); c.lineTo(edge(e.length, 0), top); c.lineTo(edge(e.length, deep), top + deep); c.lineTo(edge(0, deep), top + deep); c.fill()
    c.save(); c.clip()
    c.strokeStyle = '#ffffff40'; c.lineWidth = s * .035
    for (let i = 0, y = top + s * .12; y < top + deep; y += s * .22, i++) { const d = s * 1.6; c.beginPath(); for (let x = -((shift + i * d * .37 + Math.sin(t + i) * s * .2) % d + d) % d; x < w; x += d) { c.moveTo(x, y); c.quadraticCurveTo(x + d * .16, y - s * .07, x + d * .34, y) } c.stroke() }
    // Lines with floats between the lanes.
    const f = s * .28
    for (let i = 1; i < Math.max(n, 3); i++) for (let x = Math.floor((shift - w) / f), px; (px = x * f - shift + w * .5) < w + f; x++) { c.fillStyle = x & 1 ? '#fff' : '#e2574c'; c.fillRect(px, top + i * lane - s * .035, f - 1, s * .07) }
    c.restore()
    // The blocks to start from.
    for (let i = 0; i < Math.max(n, 3); i++) { const y = (i + .82) * lane, x = edge(0, y); c.fillStyle = '#fff'; c.fillRect(x - s * .8, top + y - s * .5, s * .7, s * .5); c.fillStyle = '#1f63b5'; c.fillRect(x - s * .8, top + y - s * .56, s * .75, s * .1) }
    for (let d = 10; d < e.length; d += 10) { const x = X(d) - deep * sl * .54; c.fillStyle = '#4b6470'; c.font = `800 ${s * .34}px ${FONT}`; c.textAlign = 'center'; c.fillText(d, x, top + deep + s * .34) }
  }
  swims(r, x, y, s, l, race) {
    const { c, h } = this
    if (r.x <= 0 && !r.dive && r.phase !== 'dive' && r.phase !== 'swim') { man(c, x - s * .4, y - s * .56, s, race.phase === 'set' || race.phase === 'go' ? POSE.block : POSE.stand, l.look); return }
    if (r.phase === 'dive') { man(c, x, y - r.y * s + s * .3, s, { ...POSE.dive, rot: 1.35 + (1 - r.y / .9) * .35 }, l.look); return }
    if (r.done) { man(c, x - s * .1, y + s * 1.05, s, l.first ? POSE.won : POSE.stand, l.look) } else swimmer(c, x - s * .8, y - s * .02, s, r.x, l.look, r.breathes > 0)
    // Water over what is below it.
    c.fillStyle = '#2aa0d8c8'; const a = Math.max(x - s * 2.1, this.wall), b = Math.min(y + s * (r.done ? 1.19 : .54), h * .94); c.fillRect(a, y + s * .04, x + s * .5 - a, b - y - s * .04)
    c.fillStyle = '#ffffffc0'; if (!r.done && r.v > .4) for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(x - s * (1.9 + i * .12) + Math.sin(r.x * 9 + i) * s * .06, y - Math.abs(Math.sin(r.x * 11 + i * 2)) * s * .18, s * .05, 0, 7); c.fill() }
  }
  // How far everyone is.
  way(e, lanes) {
    const { c, w, u } = this, x = w * .3, d = w * .4, y = 20 * u
    c.fillStyle = '#0d1420a8'; this.round(x - 12 * u, y - 10 * u, d + 24 * u, 20 * u, 10 * u)
    c.fillStyle = '#ffffff60'; c.fillRect(x, y - 1.5 * u, d, 3 * u); c.fillStyle = '#fff'; c.fillRect(x + d - 2 * u, y - 7 * u, 3 * u, 14 * u)
    for (const me of [false, true]) for (const l of lanes) if (!!l.me === me) { c.fillStyle = l.color; c.strokeStyle = me ? '#fff' : INK; c.lineWidth = 2 * u; c.beginPath(); c.arc(x + d * clamp(l.r.x / e.length, 0, 1), y, (me ? 7 : 5) * u, 0, 7); c.fill(); c.stroke() }
  }

  // ---- jumps and throws

  field(turn, cam, who) {
    // A new attempt starts with a cut, and not with a ride back.
    if (cam.of !== turn.now) { cam.of = turn.now; cam.new = true; cam.way = [] }
    if (SCENES[turn.e.id]) { SCENES[turn.e.id](this, turn.now, turn, cam, who); return }
    const { c, w, h } = this, a = turn.now, id = a.id, o = a.thing, throws = !!o || ['javelin', 'shot', 'hammer'].includes(id)
    // Closer in a room for one, further away for what flies high.
    const base = Math.min(w / 14, h / (id === 'vault' ? 9.6 : 6.6)), tall = o ? (o.y + 2.2) * base / (h * .6) : 1, z = 1 / Math.max(1, tall)
    cam.z = cam.new ? 1 : Math.min(z, cam.z + (z - cam.z) * .06)
    const s = this.s = base * cam.z, look = o ? o.x + w / s * .06 : id === 'vault' || id === 'high' ? Math.min(a.x + w / s * .2, 1.2) : a.x + w / s * .2
    cam.x += (look - cam.x) * (cam.new ? 1 : o ? .2 : .14); cam.new = false
    const gy = h * .78, X = x => (x - cam.x) * s + w * .5, Y = y => gy - y * s, shift = cam.x * s, R = .5 * base * Math.sqrt(cam.z)
    this.sky(cam.x * base); this.grass(shift)
    const strip = (x0, x1, col, d = R) => { const p = Math.max(-9, X(x0)), q = Math.min(w + 9, X(x1)); if (q > p) { c.fillStyle = col; c.fillRect(p, gy - d * .6, q - p, d * 1.6) } }
    const across = (x, col, wd, d = R) => { c.fillStyle = col; c.fillRect(X(x) - wd / 2, gy - d * .6, wd, d * 1.6) }
    const runway = '#c8553d'
    if (!a.still) { strip(-60, id === 'high' ? 6 : 0, runway); c.fillStyle = '#fff'; if (X(id === 'high' ? 6 : 0) > 0) for (const y of [gy - R * .6, gy + R]) c.fillRect(0, y - 1, Math.min(w, X(id === 'high' ? 6 : 0)), 2.5) }
    if (id === 'long' || id === 'triple') {
      if (id === 'triple') { strip(0, 7, runway) }
      strip(id === 'triple' ? 7 : 1.2, 26, '#ecd49a', R * 1.25)
      c.fillStyle = '#d8bb78'; for (let i = 0; i < 60; i++) { const x = X((id === 'triple' ? 7.2 : 1.4) + i * .41); if (x > 0 && x < w) c.fillRect(x, gy + ((i * 37) % 17 / 17 - .3) * R, s * .07, s * .02) }
      if (id === 'long') strip(0, 1.2, runway)
      across(-.1, '#fff', s * .2); across(.04, '#e2574c', s * .08)
      this.marks(X, gy, s, 1, id === 'triple' ? 22 : 12, R)
    } else if (throws) {
      if (a.still) { c.fillStyle = '#d9dde3'; c.beginPath(); c.ellipse(X(-.1), gy, s * 1.25, R * .7, 0, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = s * .06; c.stroke() } else across(0, '#fff', s * .14)
      this.marks(X, gy, s, id === 'shot' ? 2 : 10, id === 'shot' ? 30 : 120, R)
    } else {
      const zone = ZONE[id]; strip(...zone, '#ffd23fa0'); this.stand(a, X, gy, s, R, true)
    }
    // Where the others and the attempts before came down.
    if (a.e.kind === 'far') {
      for (const r of turn.list) if (r !== 'x') this.flag(X(r), gy, s, who.color)
      if (turn.record) this.flag(X(turn.record), gy, s, GOLD)
    }
    if (a.still && id === 'hammer') { c.strokeStyle = '#5b677a90'; c.lineWidth = s * .04; for (let i = 0; i < 7; i++) { const x = X(-1.9 + i * .22); c.beginPath(); c.moveTo(x, gy - R * .3); c.lineTo(x, gy - 3.4 * s); c.stroke() } }
    this.athlete(a, X, Y, s, who, turn)
    if (ZONE[id]) this.stand(a, X, gy, s, R, false)
    if (o) {
      // The way it came, as a line of dots.
      const l = cam.way; if (!a.done && (!l.length || o.x - l.at(-1)[0] > .9)) l.push([o.x, o.y])
      c.fillStyle = '#ffffffb0'; l.forEach(([x, y], i) => { if (i % Math.max(1, Math.round(13 * this.u / s)) === 0) { c.beginPath(); c.arc(X(x), Y(y), 2 * this.u, 0, 7); c.fill() } })
      this.flies(a, o, X, Y, s)
    }
    this.bits(cam, X, () => gy, s)
    if (a.phase === 'hold') this.dial(X(a.x), Y(a.y + 1.05), Math.max(base, 60 * this.u), a)
    if (id === 'hammer' && a.phase === 'run') this.round360(a)
  }
  marks(X, gy, s, step, to, R) {
    const { c, w, u } = this
    c.textAlign = 'center'; c.font = `800 ${Math.max(13 * u, Math.min(.36 * s, 26 * u))}px ${FONT}`
    // Not more numbers than there is room for.
    let n = step; while (n * s < 44 * u) n += step
    for (let d = step; d <= to; d += step) { const x = X(d); if (x < -40 || x > w + 40) continue; c.fillStyle = '#ffffff90'; c.fillRect(x - 1, gy - R * .75, Math.max(1.5, 2 * u), R * 2); if (d % n === 0) { c.fillStyle = '#fff'; c.fillText(d, x, gy + R * 1.35 + 14 * u) } }
  }
  flag(x, y, s, col) { const { c, u } = this, k = Math.max(s, 40 * u); if (x < -k || x > this.w + k) return; c.fillStyle = '#fff'; c.fillRect(x - 1, y - k * .8, 2.5, k * .8); c.fillStyle = col; c.beginPath(); c.moveTo(x, y - k * .8); c.lineTo(x + k * .4, y - k * .66); c.lineTo(x, y - k * .5); c.fill() }
  // The two posts and the bar between them.
  stand(a, X, gy, s, R, far) {
    const { c } = this, x = X(0), k = .5 * R, top = Math.max(a.bar + .5, a.id === 'vault' ? 3 : 1.8), post = (px, py) => { c.fillStyle = INK; c.fillRect(px - s * .05, py - top * s, s * .1, top * s); c.fillStyle = '#f4f6f8'; c.fillRect(px - s * .032, py - top * s, s * .064, top * s) }
    const A = [x + k * .9, gy - R], B = [x - k * .9, gy + R * .8]
    if (far) {
      c.fillStyle = '#1f63b5'; c.fillRect(X(.35), gy - .7 * s - R * .6, 4 * s, .7 * s + R * 1.5); c.fillStyle = '#4b8fe0'; c.fillRect(X(.35), gy - .7 * s - R * .6, 4 * s, R * 1.1)
      c.strokeStyle = '#174a88'; c.lineWidth = 2; c.strokeRect(X(.35), gy - .7 * s - R * .6, 4 * s, .7 * s + R * 1.5)
      if (a.id === 'vault') { c.fillStyle = '#20242c'; c.beginPath(); c.moveTo(X(-.9), gy); c.lineTo(X(0), gy - R * .25); c.lineTo(X(0), gy + R * .4); c.fill() }
      post(...A)
    } else post(...B)
    if (far === !!a.fell) return
    if (!far && !a.fell) return
    const f = a.fell || 0, y = Math.max(.75, a.bar - 5 * f * f) * s, dx = f * s * 1.2
    this.bar = () => { for (const [col, wd] of [[INK, .1], ['#ff5a4f', .065]]) { c.strokeStyle = col; c.lineWidth = Math.max(2, wd * s); c.beginPath(); c.moveTo(A[0] + dx, A[1] - y); c.lineTo(B[0] + dx, B[1] - y + f * s * .2); c.stroke() } }
    this.bar()
  }
  athlete(a, X, Y, s, who, turn) {
    const { c } = this, id = a.id, good = a.done && a.result != null, look = a.done && !good ? { ...who.look, sad: true } : who.look
    let x = a.x, y = a.y, p = run(a.x, a.v), pole = null
    const moves = a.v > .4
    if (!moves && !a.still) p = POSE.stand
    if (id === 'javelin') {
      if (a.phase === 'hold') p = POSE.back; else if (a.thing) p = turn.rest > .6 && a.done ? good ? POSE.won : POSE.sad : POSE.threw; else if (moves) p = { ...p, ra: [-1.75, .15] }
    } else if (id === 'shot') p = a.thing ? turn.rest > .6 ? good ? POSE.won : POSE.sad : POSE.pushed : a.phase === 'hold' ? POSE.glide : { ...POSE.glide, lean: .35 + Math.sin(a.legs.steps * 1.6) * .08 }
    else if (id === 'hammer') p = a.thing ? turn.rest > .6 ? good ? POSE.won : POSE.sad : POSE.pushed : POSE.spin
    else if (a.phase === 'hold') p = POSE.plant
    else if (a.phase === 'plant') p = POSE.crouch
    else if (a.phase === 'fly' && id !== 'vault') {
      if (id === 'high') { const k = clamp((a.vy + 4) / 8, 0, 1); p = mix(POSE.fosbury, POSE.leap, clamp(k * 1.6 - .8, 0, 1)); p.rot = -lerp(1.75, .1, k); if (a.y < .9 && a.vy < 0) p.rot = -1.9 }
      else if (id === 'triple' && a.hops < 2) p = POSE.leap
      else p = a.vy > 1 ? mix(POSE.hang, POSE.leap, clamp(a.vy - 1, 0, 1)) : mix(POSE.reach, POSE.hang, clamp((a.vy + 2) / 3, 0, 1))
    } else if (id === 'vault' && (a.phase === 'swing' || a.phase === 'fly')) {
      if (a.phase === 'swing') {
        const k = clamp((a.swing - 28) / 60, 0, 1), g = a.swing * RAD
        pole = [-4.2 * Math.cos(g), 4.2 * Math.sin(g), Math.sin(k * Math.PI) * .7]
        x = lerp(a.x, pole[0], k ** .6); y = lerp(0, pole[1] - 1.4, k); p = { ...POSE.hangs, rot: -k * k * 2.6 }
      } else { const t = a.flown; p = { ...POSE.over, rot: lerp(-2.6, 0, clamp(t / .75, 0, 1)) }; if (t > .75) p = { ...POSE.fosbury, rot: -clamp((t - .75) * 5, 0, 1.6) }; const f = 90 + t * 70; pole = f < 175 ? null : null; if (t < .9) this.pole(X(0), Y(0), X(-4.2 * Math.cos((95 - t * 80) * RAD)), Y(4.2 * Math.sin((95 - t * 80) * RAD)), 0, s) }
    } else if (a.done) {
      if (id === 'high' || id === 'vault') p = a.cleared || a.x > .3 ? turn.rest > .5 && a.x > .3 ? good ? POSE.won : POSE.sit : { ...POSE.fosbury, rot: -1.6 } : POSE.sad
      else p = good ? turn.rest > .7 ? POSE.won : POSE.sit : a.v > 1 ? p : POSE.sad
    }
    c.fillStyle = '#0003'; c.beginPath(); c.ellipse(X(x), Y(0), s * .36, s * .07, 0, 0, 7); c.fill()
    const turned = id === 'hammer' && a.phase === 'run' && Math.cos(a.spin) < 0
    if (turned) { c.save(); c.translate(2 * X(x), 0); c.scale(-1, 1) }
    const h = man(c, X(x), Y(y), s, p, look)
    if (turned) c.restore()
    if (id === 'javelin' && !a.thing) { const t = a.phase === 'hold' ? a.angle * RAD : .16, l = 1.25 * s, [hx, hy] = h.ra; c.strokeStyle = INK; c.lineWidth = s * .06; c.beginPath(); c.moveTo(hx - Math.cos(t) * l, hy + Math.sin(t) * l); c.lineTo(hx + Math.cos(t) * l, hy - Math.sin(t) * l); c.stroke(); c.strokeStyle = GOLD; c.lineWidth = s * .035; c.stroke() }
    if (id === 'shot' && !a.thing) this.ball(...h.ra, s * .1)
    if (id === 'hammer' && !a.thing) { const [hx, hy] = turned ? [2 * X(x) - h.la[0], h.la[1]] : h.la, bx = X(x) + Math.cos(a.spin) * 1.75 * s, by = Y(1.1) + Math.sin(a.spin) * .42 * s; c.strokeStyle = '#30363f'; c.lineWidth = s * .025; c.beginPath(); c.moveTo(hx, hy); c.lineTo(bx, by); c.stroke(); this.ball(bx, by, s * .12) }
    if (id === 'vault' && (a.phase === 'run' || a.done && !a.flown)) { const [hx, hy] = h.la, t = a.phase === 'run' ? clamp(.5 + a.x / 60, .05, .5) : .05; c.strokeStyle = '#e9d9a6'; c.lineWidth = s * .06; c.beginPath(); c.moveTo(hx - 1.3 * s * Math.cos(t), hy + 1.3 * s * Math.sin(t)); c.lineTo(hx + 3 * s * Math.cos(t), hy - 3 * s * Math.sin(t)); c.stroke() }
    if (pole) this.pole(X(0), Y(0), X(pole[0]), Y(pole[1]), pole[2] * s, s)
  }
  pole(x0, y0, x1, y1, bend, s) { const { c } = this; c.lineCap = 'round'; for (const [col, w] of [[INK, .09], ['#e9d9a6', .055]]) { c.strokeStyle = col; c.lineWidth = w * s; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + bend, (y0 + y1) / 2 + bend * .4, x1, y1); c.stroke() } }
  ball(x, y, r, bright) { const { c } = this; r = Math.max(r, (bright ? 6 : 4) * this.u); if (bright) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r + 2.5 * this.u, 0, 7); c.fill() } c.fillStyle = INK; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = '#ffffff70'; c.beginPath(); c.arc(x - r * .3, y - r * .35, r * .3, 0, 7); c.fill() }
  flies(a, o, X, Y, s) {
    const { c, u } = this, x = X(o.x), y = Y(o.y)
    c.fillStyle = '#0004'; c.beginPath(); c.ellipse(x, Y(0), 10 * u, 3 * u, 0, 0, 7); c.fill()
    if (a.id === 'javelin') {
      const t = a.done ? -.6 : Math.atan2(o.vy, o.vx), l = Math.max(1.25 * s, 34 * u), at = a.done ? [x - Math.cos(t) * l, y + Math.sin(t) * l] : [x, y]
      for (const [col, w] of [[INK, 6], [GOLD, 3]]) { c.strokeStyle = col; c.lineWidth = w * u; c.beginPath(); c.moveTo(at[0] - Math.cos(t) * l, at[1] + Math.sin(t) * l); c.lineTo(at[0] + Math.cos(t) * l, at[1] - Math.sin(t) * l); c.stroke() }
    } else { if (a.id === 'hammer') { const t = a.done ? Math.PI * .95 : o.x * 1.1; c.strokeStyle = '#30363f'; c.lineWidth = 2.5 * u; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(t) * 26 * u, y - Math.sin(t) * 26 * u); c.stroke() } this.ball(x, y, .1 * s, !a.done) }
  }
  // The angle while one holds the button.
  dial(x, y, s, a) {
    const { c, u } = this, r = s * 1.35, g = v => -v * RAD, best = { long: 45, triple: 45, javelin: 43, shot: 42, high: 70 }[a.id]
    c.lineWidth = r * .16; c.lineCap = 'butt'
    c.strokeStyle = '#0d1420b0'; c.beginPath(); c.arc(x, y, r, 0, g(90), true); c.stroke()
    c.strokeStyle = '#4bd06a'; c.beginPath(); c.arc(x, y, r, g(best - 7), g(best + 7), true); c.stroke()
    const t = g(a.angle)
    for (const [col, w] of [[INK, 9], [GOLD, 5]]) { c.strokeStyle = col; c.lineWidth = w * u; c.beginPath(); c.moveTo(x + Math.cos(t) * r * .35, y + Math.sin(t) * r * .35); c.lineTo(x + Math.cos(t) * r * 1.12, y + Math.sin(t) * r * 1.12); c.stroke() }
    this.text(`${Math.round(a.angle)}°`, x + Math.cos(t) * r * 1.38, y + Math.sin(t) * r * 1.38, 22 * u, '#fff')
  }
  // The hammer from above, with the part of the field where it may go.
  round360(a) {
    const { c, w, h, u } = this, r = 62 * u, x = w * .5 + 150 * u, y = h * .42
    c.fillStyle = '#0d1420c0'; c.beginPath(); c.arc(x, y, r * 1.2, 0, 7); c.fill()
    c.fillStyle = '#3fa55a80'; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, -SECTOR * RAD, SECTOR * RAD); c.fill()
    c.fillStyle = '#5bea7e'; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, -13 * RAD, 13 * RAD); c.fill()
    const bx = x + Math.cos(a.spin) * r, by = y + Math.sin(a.spin) * r
    c.strokeStyle = '#fff'; c.lineWidth = 3 * u; c.beginPath(); c.moveTo(x, y); c.lineTo(bx, by); c.stroke()
    c.fillStyle = GOLD; c.beginPath(); c.arc(bx, by, 9 * u, 0, 7); c.fill(); c.strokeStyle = INK; c.stroke()
  }

  // ---- small things that fly

  bits(cam, X, gy, s) {
    if (!this.opt.bits) return
    const { c } = this, l = cam.bits
    for (const b of l) {
      const x = X(b.x), y = gy() - b.y * s
      c.globalAlpha = clamp(b.left * 2, 0, 1); c.fillStyle = b.col
      c.beginPath(); c.arc(x, y, b.r * s, 0, 7); c.fill()
    }
    c.globalAlpha = 1
  }

  // ---- signs

  round(x, y, w, h, r) { const c = this.c; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill() }
  text(t, x, y, size, col = '#fff', align = 'center', edge = .2) {
    const { c } = this
    c.font = `800 ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'
    if (edge) { c.strokeStyle = '#0d1420'; c.lineWidth = size * edge; c.strokeText(t, x, y) } c.fillStyle = col; c.fillText(t, x, y)
  }
  tag(t, x, y, col, k) {
    const { c, u } = this, size = Math.max(11, 13 * u * k)
    c.font = `800 ${size}px ${FONT}`
    const w = c.measureText(t).width + size
    c.fillStyle = '#0d1420b0'; this.round(x - w / 2, y - size * 1.1, w, size * 1.4, size * .4)
    c.fillStyle = col; c.fillRect(x - w / 2 + size * .3, y + size * .12, w - size * .6, 2 * u)
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText(t, x, y)
  }
  gauge(x, y, w, h, k, col, name) {
    const { c, u } = this
    c.fillStyle = '#0d1420c0'; this.round(x - 3 * u, y - 3 * u, w + 6 * u, h + 6 * u, 6 * u)
    c.fillStyle = '#ffffff22'; c.fillRect(x, y, w, h)
    c.fillStyle = col; c.fillRect(x, y, w * clamp(k, 0, 1), h)
    c.fillStyle = '#0d142060'; for (let i = 1; i < 10; i++) c.fillRect(x + w * i / 10 - 1, y, 2, h)
    this.text(name, x, y - 7 * u, 12 * u, '#fff', 'left')
  }
  key(t, x, y, on, s) {
    const { c } = this
    c.fillStyle = INK; this.round(x - s * .56, y - s * .56, s * 1.12, s * 1.2, s * .28)
    c.fillStyle = on ? GOLD : '#f2f4f7'; this.round(x - s * .5, y - s * .5 + (on ? s * .08 : 0), s, s, s * .24)
    c.fillStyle = INK; c.font = `800 ${s * .56}px ${FONT}`; c.textAlign = 'center'; c.fillText(t, x, y + s * .2 + (on ? s * .08 : 0))
  }

  // The mark of the kayak runs to the side that comes next.
  beat(o, p) {
    const { c, w, h, u } = this, bw = 280 * u, x = w / 2 - bw / 2, y = h * .15, H = 20 * u, right = o.side === 'r', k = clamp(o.mark / 1.25, 0, 1), at = v => x + (right ? v : 1 - v) * bw
    this.gauge(x, y, bw, H, 0, GOLD, o.row > 2 ? `${o.row} in rhythm` : 'Rhythm')
    const a = at(.8 - .13), b = at(.8 + .13); c.fillStyle = '#4bd06a'; c.fillRect(Math.min(a, b), y, Math.abs(a - b), H)
    c.fillStyle = '#fff'; c.fillRect(at(k) - 3 * u, y - 6 * u, 6 * u, H + 12 * u)
    if (!p.touch) { this.key(p.signs[0], x - 26 * u, y + H / 2, !right, 30 * u); this.key(p.signs[1], x + bw + 26 * u, y + H / 2, right, 30 * u) }
    if (o.steps && o.since < .25) this.text(o.last > .8 ? 'Perfect' : o.last > .5 ? 'Good' : 'Off', w / 2, y + H + 26 * u, 19 * u, o.last > .8 ? '#5bea7e' : o.last > .5 ? '#fff' : '#ff9d94')
  }
  // p: { name, color, signs, hand, touch, act (a race of one, or a Turn), note, called }
  hud(e, p, race) {
    const { c, w, h, u } = this, o = p.act, isRace = e.kind === 'race', a = isRace ? o : o.now, pad = 14 * u, now = performance.now(), own = !!SCENES[e.id], lit = !this.opt.blink || now % 300 < 150, hints = this.opt.hints
    // Who, and which medal comes next.
    c.font = `800 ${18 * u}px ${FONT}`
    const nw = c.measureText(p.name).width + 34 * u
    c.fillStyle = '#0d1420c8'; this.round(pad, pad, nw, 30 * u, 8 * u); c.fillStyle = p.color; this.round(pad + 8 * u, pad + 8 * u, 14 * u, 14 * u, 4 * u)
    c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText(p.name, pad + 28 * u, pad + 21.5 * u)
    const has = medal(e, isRace ? o.result : o.best), next = has < 0 ? 2 : has - 1
    if (next >= 0 && !o.done) { const [name, , col] = MEDALS[next]; c.fillStyle = INK; c.beginPath(); c.arc(pad + 9 * u, pad + 46 * u, 7.5 * u, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(pad + 9 * u, pad + 46 * u, 5.5 * u, 0, 7); c.fill(); this.text(`${name} ${show(e, target(e, next))}`, pad + 22 * u, pad + 51 * u, 14 * u, '#fff', 'left') }
    if (p.beat && !o.done) this.text(p.beat, pad, pad + 72 * u, 14 * u, '#dbe8f7', 'left')
    // The time or the attempts. The button to pause is in the corner of the first one.
    const right = w - pad - (p.corner ? 56 * this.k : 0), side = (t, y, size, col) => this.text(t, right, pad + y * u, size * u, col, 'right')
    if (isRace) side((o.result ?? o.t).toFixed(2), 27, 32, o.result ? GOLD : '#fff')
    else if (e.kind === 'score') { side(`${a.score}`, 30, 36, GOLD); side('points', 48, 14, '#fff') }
    else if (e.kind === 'high') {
      side(show(e, a.bar), 27, 30, '#fff')
      side(`Misses ${'✕'.repeat(o.misses)}${'·'.repeat(Math.max(0, 3 - o.misses))}`, 48, 15, '#ff9d94')
      if (o.best) side(`Best ${show(e, o.best)}`, 67, 15, GOLD)
    } else for (let i = 0; i < o.tries; i++) {
      const r = o.list[i]
      if (r === undefined) { // Still to come: a dot, a gold one for the attempt that is on.
        const on = i === o.list.length && !a.done, y = pad + (11 + i * 21) * u
        c.fillStyle = INK; c.beginPath(); c.arc(right - 7 * u, y, 7 * u, 0, 7); c.fill(); c.fillStyle = on ? GOLD : '#ffffff70'; c.beginPath(); c.arc(right - 7 * u, y, (on ? 5 : 3.5) * u, 0, 7); c.fill()
      } else side(r === 'x' ? 'Foul' : show(e, r), 17 + i * 21, 17, r === 'x' ? '#ff9d94' : r === o.best ? GOLD : '#fff')
    }
    // Speed, and the air of those who swim. Between the thumbs on a phone, and
    // on the wall of the pool, or it would hide the lane in front.
    const pool = e.id === 'swim', gx = p.touch && !pool ? w * .5 - 90 * u : pad, gy = pool ? pad + 118 * u : p.touch ? h - 24 * u : h - pad - 14 * u, v = a.v || 0, most = { swim: 2.6, kayak: 7, ski: 28 }[e.id] || 12
    if (!o.done && !a.done && (!own || e.id === 'ski') && a.phase !== 'fly') this.gauge(gx, gy, 180 * u, 14 * u, v / most, v / most > .8 ? '#ff5a4f' : v / most > .5 ? GOLD : '#4bd06a', a.still ? 'Power' : `${(v * 3.6).toFixed(0)} km/h`)
    if (e.id === 'swim' && !o.done) {
      const low = o.breath < .3
      this.gauge(gx, gy - 42 * u, 180 * u, 14 * u, o.breath, low && lit ? '#ff5a4f' : '#58c4f0', 'Air')
      if (hints && low && !(o.breathes > 0) && o.phase === 'swim') this.text(`Breathe! ${p.signs[2]}`, w * .5, h * .36, 30 * u, lit ? '#ff5a4f' : '#fff')
    }
    if (e.id === 'kayak' && !o.done && race.phase === 'go') this.beat(o, p)
    // Which keys. The sights of the clays have them already.
    if (this.opt.keys && !p.touch && !o.done && e.id !== 'skeet') {
      const [go, act] = WORDS[e.id], s = 26 * u, y = h - pad - s * .5, l = p.hand.lit
      let at = w - pad - s * .5
      if (act) { this.key(p.signs[2], at, y, p.hand.held, s); this.text(act, at - s * .75, y + s * .2, 14 * u, '#fff', 'right'); at -= s * .75 + c.measureText(act).width + s * .9 }
      this.key(p.signs[1], at, y, now - l.r < 90, s); this.key(p.signs[0], at - s * 1.25, y, now - l.l < 90, s)
      this.text(go, at - s * 2, y + s * .2, 14 * u, '#fff', 'right')
    }
    // What happens.
    let big = '', small = '', col = '#fff'
    if (isRace) {
      if (race.phase === 'marks') { big = 'On your marks' } else if (race.phase === 'set') { big = 'Set'; col = GOLD } else if (race.t < .8) { big = 'Go!'; col = '#5bea7e' }
      if (o.early && race.t < 1.6) { small = 'Too early! You start late'; if (race.phase !== 'go') big = 'False start' }
      if (o.done) { big = o.result ? show(e, o.result) : 'Out of time'; col = GOLD; small = p.note || '' }
    } else {
      const bad = '#ff9d94', well = '#5bea7e'
      if (o.done) { big = o.best == null ? 'No result' : show(e, o.best); col = GOLD; small = p.note || '' }
      else if (a.done) { if (e.kind === 'high') { big = a.result ? e.id === 'lift' ? 'Good lift!' : 'Cleared!' : a.foul || 'Knocked down'; col = a.result ? well : bad } else { big = a.foul ? 'Foul' : show(e, a.result); small = a.foul || a.rough || ''; col = a.foul ? bad : a.result === o.best ? GOLD : '#fff' } }
      else if (a.phase === 'fly' && a.thing) big = Math.max(0, a.thing.x).toFixed(1)
      else if (a.phase === 'fly' && e.id === 'ski') { if (a.x > 5) big = a.x.toFixed(0) }
      else if (hints && a.phase === 'plant') { big = `Hold ${p.signs[2]}!`; col = GOLD }
      // Until it went well once: when to press.
      else if (hints && a.phase === 'run' && o.best == null && (ZONE[e.id] ? a.x > ZONE[e.id][0] : ['long', 'triple', 'javelin'].includes(e.id) && a.x > -2.6)) { big = `Hold ${p.signs[2]}!`; col = GOLD }
      else if (e.id === 'ski' && a.phase === 'ready') { big = `Jump ${o.list.length + 1}`; small = `${p.signs[2]} to go` }
      else if ((a.phase === 'run' || a.phase === 'ready') && a.t < 2.2 && !(a.v > 1)) { big = e.kind === 'high' ? show(e, a.bar) : e.kind === 'score' ? 'Ready?' : `Attempt ${o.list.length + 1}`; small = e.tip.split('. ')[0] }
      else if (a.left < 10) small = `${Math.ceil(a.left)} seconds left`
    }
    // What is thrown flies high up: the number stays below it.
    const y = h * (a.phase === 'fly' && a.thing ? .93 : e.id === 'archery' ? .12 : e.id === 'ski' ? a.phase === 'fly' ? .7 : .2 : e.id === 'lift' ? .24 : e.id === 'kayak' ? .32 : .25)
    if (big) this.text(big, a.phase === 'fly' && a.thing && !p.touch ? w * .13 : w / 2, y, Math.min(46 * u, w * .09), col)
    if (small) this.text(small, w / 2, y + 30 * u, Math.min(19 * u, w * .036), '#fff')
    // Something that went very well.
    const since = (now - (p.called || -1e9)) / 1000
    if (since < 1.1 && a.shout) { const k = Math.min(1, since * 9), t = clamp((1.1 - since) * 4, 0, 1); c.globalAlpha = t; this.text(a.shout, w * (e.id === 'tramp' ? .24 : .5), h * (['archery', 'skeet'].includes(e.id) ? .15 : e.id === 'tramp' ? .62 : e.id === 'vault' ? .5 : e.id === 'lift' ? .33 : .37) - since * 26 * u, (30 + 14 * (1 - k)) * u, a.shout === 'Fell!' ? '#ff9d94' : GOLD); c.globalAlpha = 1 }
  }

  // The best three at the end.
  podium(l, cam) {
    const { c, w, h } = this, s = this.s = Math.min(w / 9, h / 6), gy = h * .86, t = performance.now() / 1000
    this.sky(t * 6); this.grass(0)
    for (const [i, x, y] of [[1, -1.5, .7], [2, 1.5, .45], [0, 0, 1.05]]) {
      const p = l[i], px = w / 2 + x * s
      c.fillStyle = INK; c.fillRect(px - s * .74, gy - y * s - 3, s * 1.48, y * s + 6); c.fillStyle = ['#f3c33c', '#c9d1da', '#cd8a52'][i]; c.fillRect(px - s * .72, gy - y * s, s * 1.44, y * s)
      this.text(i + 1, px, gy - y * s / 2 + s * .14, s * .42)
      if (!p) continue
      const j = i ? 0 : Math.abs(Math.sin(t * 4)) * .18
      man(c, px, gy - (y + j) * s, s, i ? { ...POSE.stand, ra: [-2.7, -.2] } : POSE.won, p.look)
      this.tag(p.name, px, gy - (y + j + TALL + .45) * s, p.color, 1.3)
    }
    this.bits(cam, x => w / 2 + x * s, () => gy, s)
  }
}

// A camera of one view, with the sand, water and paper that flies in it.
export class Cam {
  constructor() { this.x = 0; this.z = 1; this.new = true; this.bits = []; this.way = [] }
  burst(kind, x, y) {
    const n = { sand: 26, splash: 30, dust: 5, paper: 60, drop: 4 }[kind], cols = { sand: ['#ecd49a', '#d8bb78'], splash: ['#fff', '#bfe9fb'], drop: ['#fff', '#d5f1fc'], dust: ['#e0a08c80'], paper: ['#ffd23f', '#e2574c', '#4fb0c6', '#59b368', '#fff'] }[kind]
    for (let i = 0; i < n && this.bits.length < 240; i++) this.bits.push(kind === 'paper' ? { x: x + (Math.random() - .5) * 9, y: 4 + Math.random() * 3, vx: Math.random() - .5, vy: -1, g: .3, left: 2 + Math.random() * 2, r: .05, col: cols[i % 5] } : { x: x + (Math.random() - .5) * .4, y, vx: (Math.random() - .2) * (kind === 'dust' ? 1 : 3), vy: Math.random() * (kind === 'dust' || kind === 'drop' ? 1.5 : 4), g: 9, left: .3 + Math.random() * .6, r: .02 + Math.random() * .05, col: cols[i % cols.length] })
  }
  step(dt) { for (const b of this.bits) { b.vy -= b.g * dt; b.x += b.vx * dt; b.y = Math.max(0, b.y + b.vy * dt); b.left -= dt } this.bits = this.bits.filter(b => b.left > 0) }
}
