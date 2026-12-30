// The places of the sports that need another look than the stadium from the side.
import { SIGHTS, SIGHT, DRIFT, BED, hill, ramp, steep } from './more.js'
import { man, mix, POSE, INK } from './man.js'
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2, GOLD = '#ffd23f'

const disc = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, 7); c.fill() }
const line = (c, pts, w, col, edge = 0) => { c.lineCap = c.lineJoin = 'round'; for (const [ww, cc] of edge ? [[w + edge, INK], [w, col]] : [[w, col]]) { c.lineWidth = ww; c.strokeStyle = cc; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.stroke() } }
// Hills and trees far away.
function land(v, shift, colors, base = .56, snow = false) {
  const { c, w, h } = v
  colors.forEach((col, k) => {
    c.fillStyle = col; c.beginPath(); c.moveTo(0, h)
    for (let i = 0; i <= 40; i++) { const x = i / 40 * w, a = (x + shift * (.05 + k * .07)) / h; c.lineTo(x, h * (base - .17 + k * .075 + Math.sin(a * 2.3 + k * 2) * .045 + Math.sin(a * 5.1 + k) * .025)) }
    c.lineTo(w, h); c.fill()
  })
  const d = h * .11
  for (let i = Math.floor(shift * .3 / d) - 1, x; (x = i * d - shift * .3) < w + d; i++) { const k = .7 + ((i * 53 % 17 + 17) % 17) / 28, y = h * (base + .045), tw = d * .42 * k, th = d * 1.25 * k; c.fillStyle = snow ? '#4d7480' : '#2f6b3a'; c.beginPath(); c.moveTo(x, y - th); c.lineTo(x + tw, y); c.lineTo(x - tw, y); c.fill(); if (snow) { c.fillStyle = '#ffffffb0'; c.beginPath(); c.moveTo(x, y - th); c.lineTo(x + tw * .42, y - th * .58); c.lineTo(x - tw * .42, y - th * .58); c.fill() } }
}
function air(v, a, b) { const { c, w, h } = v, g = c.createLinearGradient(0, 0, 0, h * .6); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, w, h) }
function windy(v, wind, x, y) {
  const { c, u } = v, t = performance.now() / 160, l = wind * 13 * u
  c.fillStyle = '#0d1420c0'; v.round(x - 62 * u, y - 26 * u, 124 * u, 52 * u, 9 * u)
  line(c, [[x - l / 2 - Math.sign(wind) * 8 * u, y - 7 * u], [x + l / 2, y - 7 * u]], 4 * u, '#58c4f0')
  c.fillStyle = '#58c4f0'; const s = Math.sign(wind) * 9 * u, e = x + l / 2 + Math.sin(t) * 1.5 * u; c.beginPath(); c.moveTo(e + s, y - 7 * u); c.lineTo(e, y - 14 * u); c.lineTo(e, y); c.fill()
  v.text(`Wind ${Math.abs(wind).toFixed(1)}`, x, y + 18 * u, 14 * u)
}

function skeet(v, a, turn, cam, who) {
  const { c, w, h, u } = v, s = v.s = Math.min(w / 8.4, h / 4.9), cx = w / 2, cy = h * .5, X = x => cx + x * s, Y = y => cy - y * s
  air(v, '#3b7fc4', '#ffe3b0'); land(v, 0, ['#8fb3c9', '#6d9c86', '#4d8554'])
  c.fillStyle = '#5aa844'; c.fillRect(0, h * .6, w, h); c.fillStyle = '#ffffff10'; for (let i = 0; i < 7; i++) c.fillRect(0, h * (.6 + i * i * .012), w, h * .012)
  for (const k of [-1, 1]) { c.fillStyle = INK; c.fillRect(X(k * 3.7) - s * .3, h * .6 - s * .5, s * .6, s * .62); c.fillStyle = '#e8edf3'; c.fillRect(X(k * 3.7) - s * .27, h * .6 - s * .47, s * .54, s * .56); c.fillStyle = INK; c.fillRect(X(k * 3.7) - s * .13, h * .6 - s * .36, s * .26, s * .16) }
  for (const q of a.clays) {
    const age = a.t - q.at
    if (q.hit) {
      const d = a.t - q.hit; if (d > .7) continue
      for (let i = 0; i < 12; i++) { const n = i / 12 * TAU; disc(c, X(q.out[0]) + Math.cos(n) * d * s * (1 + i % 3 * .5), Y(q.out[1]) + (Math.sin(n) * d * (1 + i % 2) + d * d * 3) * s * .8, s * .06 * (1 - d), q.side === 'act' ? GOLD : i % 2 ? '#ff7a3d' : INK) }
      continue
    }
    if (age < -1.3 || age > 1.6) continue
    const [x, y] = a.where(q), k = lerp(1.2, .75, clamp((age + 1.3) / 2.6, 0, 1))
    c.fillStyle = INK; c.beginPath(); c.ellipse(X(x), Y(y), s * .19 * k, s * .1 * k, 0, 0, 7); c.fill(); c.fillStyle = q.side === 'act' ? GOLD : '#ff7a3d'; c.beginPath(); c.ellipse(X(x), Y(y), s * .155 * k, s * .07 * k, 0, 0, 7); c.fill(); c.fillStyle = '#ffffff60'; c.beginPath(); c.ellipse(X(x), Y(y) - s * .025 * k, s * .09 * k, s * .025 * k, 0, 0, 7); c.fill()
  }
  const signs = { l: 0, r: 1, act: 2 }
  for (const k in SIGHTS) {
    const [x, y] = SIGHTS[k], px = X(x), py = Y(y), r = SIGHT * s, busy = a.load[k] > 0, soon = k !== 'act' || a.clays.some(q => q.side === 'act' && !q.hit && Math.abs(a.t - q.at) < 1.3)
    c.globalAlpha = soon ? 1 : .3
    c.lineWidth = 5 * u; c.strokeStyle = INK; c.beginPath(); c.arc(px, py, r, 0, 7); c.stroke(); c.lineWidth = 2.5 * u; c.strokeStyle = busy ? '#ff5a4f' : k === 'act' ? GOLD : '#fff'; c.stroke()
    c.beginPath(); c.arc(px, py, r * .36, 0, 7); c.stroke()
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.beginPath(); c.moveTo(px + dx * r * .8, py + dy * r * .8); c.lineTo(px + dx * r * 1.15, py + dy * r * 1.15); c.stroke() }
    if (!who.touch) v.key(who.signs[signs[k]], px, py + r + 24 * u, busy, 24 * u)
    c.globalAlpha = 1
  }
  for (const q of a.shots) { const d = a.t - q.t; if (d > .8) continue; if (d < .07) disc(c, X(q.x), Y(q.y), SIGHT * s * .8, '#fff6'); v.text(q.got < 0 ? '−1' : `+${q.got}`, X(q.x), Y(q.y) - (SIGHT + .15 + d * .4) * s, 24 * u, q.got < 0 ? '#ff9d94' : q.got > 3 ? GOLD : '#fff') }
  // The one who shoots, from behind.
  const last = a.shots.at(-1), aim = last && a.t - last.t < .5 ? SIGHTS[last.side] : [0, .6], fx = lerp(cam.gx ?? 0, aim[0], .3), fy = lerp(cam.gy ?? .6, aim[1], .3), kick = last && a.t - last.t < .12 ? .12 : 0
  cam.gx = fx; cam.gy = fy
  const bx = cx, by = h * .99, g = [bx + fx * s * .42 + s * .12, by - s * (1.32 - kick) - fy * s * .2]
  line(c, [[bx + s * .2, by - s * .62], g], s * .09, '#4a5160', s * .05)
  c.fillStyle = INK; c.beginPath(); c.ellipse(bx, by + s * .1, s * .62, s * .82, 0, 0, 7); c.fill(); c.fillStyle = who.look.shirt; c.beginPath(); c.ellipse(bx, by + s * .1, s * .57, s * .77, 0, 0, 7); c.fill()
  c.fillStyle = '#ffffffc0'; c.fillRect(bx - s * .17, by - s * .42, s * .34, s * .26); v.text(who.i + 1, bx, by - s * .2, s * .24, INK, 'center', 0)
  disc(c, bx, by - s * .86, s * .3, INK); disc(c, bx, by - s * .86, s * .26, who.look.hair); disc(c, bx - s * .27, by - s * .84, s * .08, '#e2574c'); disc(c, bx + s * .27, by - s * .84, s * .08, '#e2574c')
}

const RINGS = ['#f4f4f0', '#f4f4f0', '#22262e', '#22262e', '#3f9fdc', '#3f9fdc', '#e2473d', '#e2473d', '#ffd23f', '#ffd23f']
function archery(v, a, turn, cam, who) {
  const { c, w, h, u } = v, R = Math.min(h * .29, w * .2), k = R / 10, cx = w * .56, cy = h * .46, s = v.s = h * .3
  air(v, '#57a7e4', '#dff2fb'); land(v, 0, ['#a7c6d4', '#7fae92', '#5a9460'], .52)
  c.fillStyle = '#66b04c'; c.fillRect(0, h * .56, w, h)
  c.fillStyle = '#5ba443'; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(cx - w * .02 * i, h * .56); c.lineTo(cx - w * .16 * i - w * .1, h); c.lineTo(cx - w * .16 * i, h); c.lineTo(cx - w * .02 * i + w * .01, h * .56); c.fill() }
  for (const d of [-1, 1]) line(c, [[cx + d * R * .3, cy + R * .4], [cx + d * R * .95, cy + R * 1.65]], 9 * u, '#a5783f', 4 * u)
  disc(c, cx, cy, R * 1.12, INK); disc(c, cx, cy, R * 1.08, '#d9b26a')
  RINGS.forEach((col, i) => { disc(c, cx, cy, R * (1 - i / 10), col); c.lineWidth = 1; c.strokeStyle = i === 3 || i === 2 ? '#fff6' : '#0005'; c.stroke() })
  const arrow = (x, y, z = 1) => { const px = cx + x * k, py = cy - y * k; line(c, [[px, py], [px - 26 * u * z, py + 15 * u * z]], 3.5 * u * z, '#e9d9a6', 2 * u); line(c, [[px - 19 * u * z, py + 11 * u * z], [px - 27 * u * z, py + 15.5 * u * z]], 7 * u * z, who.color) }
  for (const q of a.shots) if (q.p) arrow(q.x, q.y)
  if (a.phase === 'fly' && !a.stuck) { const t = clamp(a.wait / .45, 0, 1), [x, y] = a.mark; arrow(lerp(x - a.wind * DRIFT, x, t * t) - (1 - t) * 14, y - (1 - t) * 6 + Math.sin(t * Math.PI) * 3, 1 + (1 - t) * .9) }
  if (!a.done && a.phase !== 'fly') {
    const [x, y] = a.sight, px = cx + x * k, py = cy - y * k, r = 20 * u, col = a.phase === 'hold' ? '#fff' : '#ffffffb0'
    for (const [lw, cc] of [[6, INK], [3, col]]) { c.lineWidth = lw * u; c.strokeStyle = cc; c.beginPath(); c.arc(px, py, r, 0, 7); c.stroke(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.beginPath(); c.moveTo(px + dx * r * .45, py + dy * r * .45); c.lineTo(px + dx * r * 1.5, py + dy * r * 1.5); c.stroke() } }
    disc(c, px, py, 3 * u, '#ff5a4f')
  }
  windy(v, a.wind, cx + R * 1.12 + 75 * u > w ? w - 70 * u : cx + R * 1.12 + 75 * u, cy)
  const pull = a.phase === 'hold' ? clamp(a.drawn / .4, 0, 1) : a.phase === 'fly' ? .1 : 0, x = Math.max(w * .15, s * .6), y = h * .97
  const g = man(c, x, y, s, { lean: -.03, ll: [.24, .05], rl: [-.24, .05], la: [1.62, .02], ra: [lerp(1.2, -1.75, pull), lerp(.4, 3.05, pull)] }, who.look)
  const [hx, hy] = g.la, b = s * .52
  for (const [lw, cc] of [[.075, INK], [.045, '#c4793a']]) { c.lineWidth = lw * s; c.strokeStyle = cc; c.beginPath(); c.moveTo(hx - s * .16, hy - b); c.quadraticCurveTo(hx + s * .16, hy, hx - s * .16, hy + b); c.stroke() }
  const back = pull > .2 ? g.ra : [hx - s * .16, hy]
  line(c, [[hx - s * .16, hy - b], back, [hx - s * .16, hy + b]], 1.5 * u, '#fff')
  if (a.phase !== 'fly') line(c, [back, [hx + s * .12, hy]], 3 * u, '#e9d9a6', 2 * u)
  a.shots.forEach((q, i) => { const px = w / 2 + (i - 2.5) * 34 * u, py = h - 24 * u; disc(c, px, py, 15 * u, INK); disc(c, px, py, 13 * u, q.p ? RINGS[q.p - 1] : '#7a8494'); v.text(q.p, px, py + 6 * u, 16 * u, '#fff') })
}

function lift(v, a, turn, cam, who) {
  const { c, w, h, u } = v, s = v.s = Math.min(w / 6.5, h / 3.5), cx = w / 2, gy = h * .9
  c.fillStyle = '#2c2350'; c.fillRect(0, 0, w, h)
  for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? '#3a2e69' : '#33285d'; c.fillRect(i * w / 9, 0, w / 9 + 1, h * .74) }
  for (const d of [-1, 1]) { c.fillStyle = '#fff2b01c'; c.beginPath(); c.moveTo(cx + d * w * .4, 0); c.lineTo(cx - d * w * .02, gy + 20 * u); c.lineTo(cx + d * w * .3, gy + 20 * u); c.fill() }
  v.crowd(h * .52, h * .74)
  c.fillStyle = '#1c1636'; c.fillRect(0, h * .74, w, h); c.fillStyle = '#b8864e'; c.beginPath(); c.moveTo(cx - s * 2.3, h * .78); c.lineTo(cx + s * 2.3, h * .78); c.lineTo(cx + s * 2.9, h); c.lineTo(cx - s * 2.9, h); c.fill()
  // How high the bar is, and how deep one sits.
  let bar = .24, sit = .62, tilt = 0, sad = false
  const now = performance.now(), shake = Math.sin(now / 28) * .012
  if (a.phase === 'run') { bar = .24 + a.power * .5; sit = .62 - a.power * .5 }
  else if (a.phase === 'catch') { bar = .74 + Math.sin(clamp(a.mark, 0, 1) * 2.4) * .75; sit = clamp(a.mark * 1.1 - .35, 0, .7) }
  else if (a.phase === 'hold') { const k = clamp(a.steady / .7, 0, 1); sit = .7 * (1 - k); bar = 1.98 - sit * .75 + shake * .5; tilt = a.tilt }
  else { const k = clamp(turn.rest * 3, 0, 1); if (a.result) { sit = 0; bar = 1.98; tilt = a.tilt * (1 - k) } else { sad = true; sit = 0; bar = lerp(1.2, .24, k * k) } }
  const L = who.look, hip = .92 - sit * .55, sh = hip + .55, lean = a.phase === 'run' ? sit * .2 : 0, X = x => cx + x * s, Y = y => gy - y * s, hold = !(sad && turn.rest > .15)
  const end = d => [d * .42, bar + d * tilt * .2], T = d => [X(d * 1.02), Y(bar + d * tilt * .48)]
  c.fillStyle = '#0005'; c.beginPath(); c.ellipse(cx, gy, s * 1.1, s * .1, 0, 0, 7); c.fill()
  const lw = s * .14
  for (const d of [-1, 1]) { line(c, [[X(d * .11), Y(hip)], [X(d * (.2 + sit * .4)), Y(hip * .5 + sit * .1)], [X(d * .26), Y(.05)]], lw, L.skin, s * .05); line(c, [[X(d * .11), Y(hip)], [X(d * (.16 + sit * .3)), Y(hip * .68 + sit * .07)]], lw * 1.25, L.short); line(c, [[X(d * .26), Y(.04)], [X(d * .36), Y(.04)]], s * .09, '#fff', s * .04) }
  line(c, [[X(0), Y(hip + .06)], [X(0), Y(sh - .1 - lean)]], s * .34, L.shirt, s * .05); line(c, [[X(-.15), Y(sh - .06 - lean)], [X(.15), Y(sh - .06 - lean)]], s * .17, L.shirt, 0); line(c, [[X(-.12), Y(hip + .06)], [X(.12), Y(hip + .06)]], s * .09, '#8a5a2b')
  const hy = sh + .2 - lean, red = a.phase === 'hold' || a.phase === 'run' && a.power > .4
  const arms = () => { for (const d of [-1, 1]) { const S = [X(d * .23), Y(sh - .05 - lean)], [ex, ey] = hold ? end(d) : [d * .4, hip - .05], H = [X(ex), Y(ey)], out = Math.abs(ey - sh) < .35 ? .16 : .04; line(c, [S, [(S[0] + H[0]) / 2 + d * out * s, (S[1] + H[1]) / 2 + out * s], H], s * .1, L.skin, s * .045) } }
  if (bar > sh) arms()
  disc(c, X(0), Y(hy), s * .185, INK); disc(c, X(0), Y(hy), s * .16, red ? '#e88a6a' : L.skin)
  c.fillStyle = L.hair; c.beginPath(); c.arc(X(0), Y(hy), s * .165, Math.PI * 1.02, -.06); c.fill()
  for (const d of [-1, 1]) disc(c, X(d * .06), Y(hy - .005), s * .018, INK)
  c.lineWidth = s * .02; c.strokeStyle = INK; c.beginPath(); if (a.done && a.result) c.arc(X(0), Y(hy - .04), s * .06, .3, 2.8); else if (sad) c.arc(X(0), Y(hy - .13), s * .05, 3.5, 5.9); else { c.moveTo(X(-.05), Y(hy - .08)); c.lineTo(X(.05), Y(hy - .08)) } c.stroke()
  line(c, [T(-1), T(1)], s * .045, '#d5dce4', s * .03)
  const n = clamp(Math.round((a.bar - 60) / 35), 1, 6)
  for (const d of [-1, 1]) for (let i = 0; i < n; i++) { const p = T(d * (.72 + i * .085)), r = s * (.235 - (i > 3 ? .05 : 0)); line(c, [[p[0], p[1] - r], [p[0], p[1] + r]], s * .055, ['#e2473d', '#3f7fdc', '#ffd23f', '#3fa55a'][i % 4], s * .03) }
  if (bar <= sh) arms()
  const bw = 260 * u, x = cx - bw / 2, y = h * .16
  if (a.phase === 'run') v.gauge(x, y, bw, 20 * u, a.power, a.power > .7 ? '#ff5a4f' : GOLD, 'Pull!')
  if (a.phase === 'catch') { v.gauge(x, y, bw, 20 * u, 0, GOLD, 'Now, in the green'); const [p, q] = a.zone; c.fillStyle = '#4bd06a'; c.fillRect(x + p * bw, y, (q - p) * bw, 20 * u); c.fillStyle = '#fff'; c.fillRect(x + a.mark * bw - 3 * u, y - 6 * u, 6 * u, 32 * u) }
  if (a.phase === 'hold') { level(v, cx, y + 10 * u, bw, a.tilt); v.text((3 - Math.min(3, a.steady)).toFixed(1), cx, y - 14 * u, 30 * u, GOLD) }
}
// Which way one leans, and where it gets dangerous.
function level(v, x, y, w, t) {
  const { c, u } = v, h = 14 * u
  c.fillStyle = INK; v.round(x - w / 2 - 4 * u, y - h / 2 - 4 * u, w + 8 * u, h + 8 * u, 6 * u)
  for (const [a, b, col] of [[-1, 1, '#e2473d'], [-.7, .7, '#f0a732'], [-.35, .35, '#4bd06a']]) { c.fillStyle = col; c.fillRect(x + a * w / 2, y - h / 2, (b - a) * w / 2, h) }
  disc(c, x + clamp(t, -1, 1) * w / 2, y, 13 * u, INK); disc(c, x + clamp(t, -1, 1) * w / 2, y, 10 * u, '#fff')
}

function ski(v, a, turn, cam, who) {
  const { c, w, h, u } = v, flies = a.phase === 'fly', z = flies ? clamp(11 / (a.high + 8.5), .42, 1) : 1, first = cam.new
  cam.z = first ? 1 : lerp(cam.z, z, .05)
  const s = v.s = Math.min(w / 17, h / 9.5) * cam.z, ly = flies ? a.y - a.high * .4 : a.y
  cam.x = first ? a.x + 4 : lerp(cam.x, a.x + w / s * .12, .2); cam.y = first ? ly : lerp(cam.y, ly, .2); cam.new = false
  const X = x => (x - cam.x) * s + w * .5, Y = y => h * .56 - (y - cam.y) * s, from = Math.floor(cam.x - w / s / 2) - 2, to = from + w / s + 5
  air(v, '#4a8fd0', '#e6f3fb'); land(v, cam.x * s, ['#c6d8e8', '#a9c2d6', '#87a6bd'], .6, true)
  // The hill.
  c.fillStyle = '#f5faff'; c.strokeStyle = '#a8c4d8'; c.lineWidth = 3 * u; c.beginPath(); c.moveTo(X(Math.max(from, 0)), h + 9)
  for (let x = Math.max(from, 0); x <= to; x++) c.lineTo(X(x), Y(hill(x)))
  c.lineTo(X(to), h + 9); c.fill(); c.stroke()
  for (let d = 10; d < 190; d += 10) if (d > from && d < to) {
    const n = steep(d), k = d === 100 ? '#e2473d' : '#3f7fdc'
    line(c, [[X(d), Y(hill(d))], [X(d) - n * s * .8, Y(hill(d)) + s * .9]], (d % 50 ? 2.5 : 5) * u, k)
    if (d % 20 === 0 || s > 40 * u) v.text(d, X(d) + n * -s * 1.1, Y(hill(d)) + s * 1.1 + 12 * u, 15 * u, k, 'center', 0)
  }
  // The tower and the way down.
  if (from < 0) {
    c.fillStyle = '#5d6f86'; for (let x = -74; x < -2; x += 8) if (x > from - 1) c.fillRect(X(x) - s * .12, Y(ramp(x)), s * .24, h)
    const pts = []; for (let x = Math.max(from, -80); x <= 0; x++) pts.push([X(x), Y(ramp(x))])
    if (pts.length > 1) { line(c, pts.map(([x, y]) => [x, y + s * .22]), s * .5, '#dfeaf3', s * .12); line(c, pts, s * .08, '#fff') }
    line(c, [[X(-1.6), Y(0) - 1], [X(0), Y(0) - 1]], s * .16, '#4bd06a')
    line(c, [[X(0), Y(0)], [X(0), Y(0) + s * 1.1]], s * .1, '#e2473d')
  }
  for (const r of turn.list) if (r !== 'x') v.flag(X(r), Y(hill(r)), s, who.color)
  if (turn.record) v.flag(X(turn.record), Y(hill(turn.record)), s, GOLD)
  const ground = -Math.atan(steep(a.x)), sl = a.done ? Math.atan(-steep(a.x)) : flies ? 0 : ground
  let p, rot, skis
  if (a.fell) { p = POSE.sit; rot = turn.rest < 1 ? turn.rest * 11 : 1.4; skis = null }
  else if (a.done) { p = turn.rest > .8 ? { ...POSE.won, ll: [.5, .7], rl: [-.2, .7] } : { lean: .1, ll: [.7, 1], rl: [-.3, 1.1], la: [1.6, .1], ra: [-1.6, -.1] }; rot = 0; skis = sl }
  else if (flies) { const k = clamp((-a.x + 8) / 8, 0, 1); p = a.ready ? { lean: .15, ll: [.6, .7], rl: [-.2, .8], la: [1.5, .1], ra: [-1.5, -.1] } : mix({ lean: .1, ll: [0, .05], rl: [-.05, .05], la: [-.25, .1], ra: [-.3, .1] }, POSE.crouch, k); rot = a.ready ? .15 + a.tilt * .5 : lerp(.95, .4, k) + a.tilt * .55; skis = -.12 + a.tilt * .55 }
  else { p = a.phase === 'ready' ? POSE.stand : { lean: 1.25, ll: [1.05, 1.75], rl: [1.0, 1.75], la: [-1.2, .1], ra: [-1.25, .1] }; rot = 0; skis = ground }
  const px = X(a.x), py = Y(a.y)
  c.fillStyle = '#2b4a6630'; c.beginPath(); c.ellipse(px, a.x < 0 ? py : Y(hill(a.x)), s * .7, s * .12, ground, 0, 7); c.fill()
  c.save(); c.translate(px, py)
  // In the air one lies over the skis: the feet stay on them.
  if (skis !== null) { c.rotate(skis); for (const [o, col] of [[-.05, '#a63830'], [0, '#ff5a4f']]) line(c, [[-s * 1.0, o * s * 2], [s * 1.15, o * s * 2], [s * 1.35, o * s * 2 - s * .13]], s * .07, col, s * .04) }
  const hip = .85, r = skis === null ? rot : rot - (flies ? skis : 0), fx = Math.sin(r) * hip * s, fy = hip * s * (1 - Math.cos(r))
  man(c, flies || a.done ? fx : 0, -s * .04 + (a.fell ? 0 : fy), s, { ...p, rot: r }, { ...who.look, cap: true })
  c.restore()
  v.bits(cam, X, () => Y(a.y), s)
  if (flies) { level(v, w / 2, h * .8, 220 * u, a.tilt); if (v.opt.hints && !a.ready && a.high < 3.4 && a.x > 45) v.text(`${who.signs[2]} Land!`, w / 2, h * .34, 26 * u, GOLD) }
  if (v.opt.hints && a.phase === 'run' && a.x > -28) v.text(a.pushed ? '' : `${who.signs[2]} at the edge!`, w / 2, h * .36, 26 * u, GOLD)
  if (!a.done) windy(v, a.wind, w - 78 * u, h * .34)
}

function tramp(v, a, turn, cam, who) {
  const { c, w, h, u } = v, s = v.s = Math.min(w / 8, h / 8.4), gy = h * .9, up = 1.15, X = x => w / 2 + x * s
  v.sky(0); v.grass(0)
  const dip = a.bed >= 0 ? Math.sin(clamp(a.bed / BED, 0, 1) * Math.PI) * .75 * clamp((a.hard || 5) / 9, .4, 1) : a.done ? .1 : 0, by = gy - up * s, l = 2.3
  c.fillStyle = '#0004'; c.beginPath(); c.ellipse(X(0), gy, s * 2.9, s * .25, 0, 0, 7); c.fill()
  // Marks for the height.
  for (let m = 1; m < 5; m++) { c.fillStyle = '#ffffff50'; c.fillRect(X(-3.1), by - m * s, s * .3, 2 * u); v.text(`${m} m`, X(-3.35), by - m * s + 5 * u, 13 * u, '#fff') }
  for (const x of [-l, l]) line(c, [[X(x), gy], [X(x), by]], s * .1, '#5d6f86', s * .04)
  c.lineCap = 'round'; for (const [lw, col] of [[.12, INK], [.06, '#58c4f0']]) { c.lineWidth = lw * s; c.strokeStyle = col; c.beginPath(); c.moveTo(X(-l), by); c.quadraticCurveTo(X(-.7), by, X(0), by + dip * s); c.quadraticCurveTo(X(.7), by, X(l), by); c.stroke() }
  for (const x of [-1, 1]) line(c, [[X(x * l - .35 * x), by], [X(x * l + .1 * x), by]], s * .16, '#e2473d', s * .04)
  const fast = Math.abs(a.spin), tuck = { lean: .7, ll: [2.1, 2.2], rl: [2.0, 2.2], la: [1.5, .9], ra: [1.4, .9] }, long = { lean: 0, ll: [.03, .03], rl: [-.03, .03], la: [2.9, .05], ra: [3.0, .05] }
  let p = a.bed >= 0 ? mix(POSE.stand, { lean: .2, ll: [.6, 1.1], rl: [.5, 1.1], la: [.9, .3], ra: [-.6, .3] }, dip) : mix(long, tuck, a.open ? 0 : clamp(fast / 5, 0, 1)), rot = a.rot
  if (a.down > 0) { p = POSE.sit; rot = -1.45 } else if (a.done) { p = a.result ? POSE.won : POSE.sad; rot = 0 }
  man(c, X(0), by - (a.y - dip) * s, s, { ...p, rot }, who.look)
  v.bits(cam, X, () => by, s)
  if (a.done) return
  const n = Math.abs(a.rot) / TAU
  if (a.bed < 0 && n > .4) v.text(`${Math.round(n)}×`, X(0) + s * 1.5, by - a.y * s - s, 34 * u, GOLD)
  if (v.opt.hints && a.bed >= 0 && !a.pressed) v.text(who.signs[2], X(0), by + s * .95, 30 * u, Math.abs(a.bed - BED / 2) < .07 ? '#5bea7e' : '#fff')
  // Where the feet point: they should be in the green when one comes down.
  const x = w - 70 * u, y = h * .42, r = 38 * u
  disc(c, x, y, r * 1.25, '#0d1420c0'); c.fillStyle = '#f0a732'; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, Math.PI / 2 - 1.08, Math.PI / 2 + 1.08); c.fill(); c.fillStyle = '#4bd06a'; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, Math.PI / 2 - .42, Math.PI / 2 + .42); c.fill()
  line(c, [[x, y], [x + Math.cos(Math.PI / 2 + a.rot) * r, y + Math.sin(Math.PI / 2 + a.rot) * r]], 4 * u, '#fff', 3 * u)
  v.text(`${Math.max(0, 10 - a.count)} left`, x, y + r * 1.25 + 18 * u, 14 * u)
}

export const SCENES = { skeet, archery, lift, ski, tramp }

// One in a kayak. swing: which blade is in the water, from -1 to 1.
export function kayak(c, x, y, s, swing, look, move) {
  const bob = Math.sin(move * 2) * .02 * s
  const g = man(c, x, y + s * .28 + bob, s, { lean: .12 + Math.abs(swing) * .06, ll: [1.62, .1], rl: [1.58, .1], la: [1.25 + swing * .35, .5], ra: [1.25 - swing * .35, .5] }, look)
  c.fillStyle = INK; c.beginPath(); c.moveTo(x - s * 1.75, y - s * .16 + bob); c.quadraticCurveTo(x, y + s * .36 + bob, x + s * 2.05, y - s * .2 + bob); c.quadraticCurveTo(x, y - s * .2 + bob, x - s * 1.75, y - s * .16 + bob); c.fill()
  c.fillStyle = look.shirt; c.beginPath(); c.moveTo(x - s * 1.65, y - s * .13 + bob); c.quadraticCurveTo(x, y + s * .3 + bob, x + s * 1.93, y - s * .16 + bob); c.quadraticCurveTo(x, y - s * .15 + bob, x - s * 1.65, y - s * .13 + bob); c.fill()
  c.fillStyle = '#ffffffb0'; c.fillRect(x - s * .9, y + s * .005 + bob, s * 1.9, s * .035)
  const mx = (g.la[0] + g.ra[0]) / 2, my = (g.la[1] + g.ra[1]) / 2, t = swing * .85, d = [Math.cos(t) * s * .95, Math.sin(t) * s * .95]
  line(c, [[mx - d[0], my - d[1]], [mx + d[0], my + d[1]]], s * .045, '#e9d9a6', s * .035)
  for (const k of [-1, 1]) line(c, [[mx + k * d[0] * .85, my + k * d[1] * .85], [mx + k * d[0] * 1.15, my + k * d[1] * 1.15]], s * .13, '#ff7a3d', s * .04)
}
