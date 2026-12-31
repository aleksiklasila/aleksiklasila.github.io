// How the sports of arena.js look: one camera that comes close, follows what flies
// up into the sky, and the moments that go by slowly.
import { ZONE, CHAIN, LIFT, TARGETS, FLIGHT, BED, JUMPS } from './arena.js'
import { land } from './scenes.js'
import { man, flyer, mix, run, POSE, INK } from './man.js'
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2, RAD = Math.PI / 180
const GOLD = '#ffd23f', GOOD = '#5bea7e', TRACK = '#c8553d'
const disc = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, 7); c.fill() }
const line = (c, pts, w, col, edge = 0) => { c.lineCap = c.lineJoin = 'round'; for (const [ww, cc] of edge ? [[w + edge, INK], [w, col]] : [[w, col]]) { c.lineWidth = ww; c.strokeStyle = cc; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.stroke() } }

// Moves the camera to where it should be, and draws the stadium behind. s: pixels to
// the metre, x: what is in the middle, up: how many pixels the ground sinks.
function place(v, cam, a, s, x, up = 0, gy = .78, quick = .12) {
  const { c, w, h } = v, k = cam.new ? 1 : quick
  if (cam.new) { cam.s = s; cam.up = up; cam.trail = []; cam.next = 0 }
  cam.s += (s - cam.s) * k; cam.x += (x - cam.x) * k; cam.up += (up - cam.up) * k; cam.new = false
  v.s = s = cam.s; up = cam.up
  const shift = cam.x * s
  if (up > 1) {
    // Higher than the stands there is only sky, darker and darker.
    const g = c.createLinearGradient(0, up - h * 2, 0, up + 1); g.addColorStop(0, '#0f4f9c'); g.addColorStop(1, '#2f8fe0'); c.fillStyle = g; c.fillRect(0, 0, w, Math.min(h, up + 2))
    c.fillStyle = '#ffffffb8'; for (let i = 0; i < 9; i++) { const span = w + h, x = ((i * span * .37 - shift * .12) % span + span) % span - h * .25, y = up - h * (.12 + i * .23), r = h * (.035 + i * 7 % 4 * .012); if (y > -r * 2 && y < h + r) for (const [dx, k] of [[-1.3, .7], [0, 1], [1.2, .8]]) { c.beginPath(); c.arc(x + dx * r, y, r * k, 0, 7); c.fill() } }
  }
  c.save(); c.translate(0, up); v.sky(shift * .8); v.grass(shift); c.restore()
  const base = h * gy + up, X = q => (q - cam.x) * s + w * .5, Y = q => base - q * s, R = Math.min(h * .09, s * .55)
  const strip = (x0, x1, col, d = R) => { const p = Math.max(-9, X(x0)), q = Math.min(w + 9, X(x1)); if (q > p) { c.fillStyle = col; c.fillRect(p, base - d * .6, q - p, d * 1.6) } }
  return { X, Y, s, R, gy: base, strip, shade(x, y = 0) { const k = clamp(1 - y / 9, .35, 1); c.fillStyle = '#0003'; c.beginPath(); c.ellipse(X(x), base, s * .4 * k, s * .08 * k, 0, 0, 7); c.fill() } }
}
const lanes = (v, o, to) => { const { c, w } = v; o.strip(-70, to, TRACK); c.fillStyle = '#fff'; const e = Math.min(w, o.X(to)); if (e > 0) for (const y of [o.gy - o.R * .6, o.gy + o.R]) c.fillRect(0, y - 1, e, 2.5) }
// Dark towards the edges while time goes slowly.
function slowly(v, a) {
  const k = clamp((1 - a.pace) * 1.7, 0, 1); if (a.done || k < .05) return
  const { c, w, h } = v, g = c.createRadialGradient(w / 2, h * .5, h * .35, w / 2, h * .5, Math.max(w, h) * .72)
  g.addColorStop(0, '#0b1a2e00'); g.addColorStop(1, '#0b1a2ec0'); c.globalAlpha = k; c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalAlpha = 1
}
// Pictures of the body on its way, as from a camera with a flash.
function trail(v, cam, a, what, every = .1) { if (a.done) return; if (a.t >= cam.next) { cam.next = a.t + every * (a.pace || 1); cam.trail.push(what); if (cam.trail.length > 12) cam.trail.shift() } }
const flags = (v, o, a, turn, who) => { for (const r of turn.list) if (r !== 'x') v.flag(o.X(r), o.gy, o.s, who.color); if (turn.record) v.flag(o.X(turn.record), o.gy, o.s, GOLD) }

function long(v, a, turn, cam, who) {
  const { c, w, h, u } = v, near = a.pace < .8, base = Math.min(w / 12.5, h / 5.6), fly = a.phase === 'fly'
  const o = place(v, cam, a, base * (near ? 1.3 : a.done ? 1.12 : 1), a.x + w / base * (fly || a.done ? .1 : .17), Math.max(0, a.y - .9) * base * .6), { X, Y, s, R, gy } = o
  lanes(v, o, 1.2); o.strip(1.2, 26, '#ecd49a', R * 1.25)
  c.fillStyle = '#d8bb78'; for (let i = 0; i < 60; i++) { const x = X(1.4 + i * .41); if (x > 0 && x < w) c.fillRect(x, gy + ((i * 37) % 17 / 17 - .3) * R, s * .07, s * .02) }
  // The board, and the line that must not be crossed.
  c.fillStyle = '#fff'; c.fillRect(X(-.2), gy - R * .6, s * .2, R * 1.6); c.fillStyle = '#e2574c'; c.fillRect(X(0), gy - R * .6, s * .1, R * 1.6)
  v.marks(X, gy, s, 1, 12, R); flags(v, o, a, turn, who)
  let p = a.v > .4 ? run(a.x, a.v) : POSE.stand
  if (fly) {
    const q = a.cycle * 2.6, leg = z => [.35 + .95 * Math.sin(z), .5 + .7 * Math.max(0, Math.cos(z))]
    p = { lean: -.08, ll: leg(q), rl: leg(q + Math.PI), la: [2.2 + Math.sin(q) * 1.3, .3], ra: [2.2 - Math.sin(q) * 1.3, .3], rot: 0 }
    if (a.legsOut >= 0) { const k = clamp(a.legsOut / .16, 0, 1), back = clamp((a.legsOut - .4) * 2, 0, 1); p = mix(p, POSE.reach, k); p.rot = -back * .5 }
    trail(v, cam, a, [a.x, a.y, p])
  } else if (a.done) p = a.result == null ? a.v > 1 ? p : POSE.sad : turn.rest > .8 ? POSE.won : { ...POSE.sit, rot: a.back ? -.55 : 0 }
  cam.trail.forEach(([x, y, q], i) => { c.globalAlpha = .05 + i * .01; man(c, X(x), Y(y), s, q, who.look) }); c.globalAlpha = 1
  o.shade(a.x, a.y); man(c, X(a.x), Y(a.y), s, p, a.foul ? { ...who.look, sad: true } : who.look)
  // The mark in the sand: where it was measured.
  if (a.result) { c.fillStyle = '#b9975a'; c.beginPath(); c.ellipse(X(a.result), gy + R * .1, s * .3, R * .3, 0, 0, 7); c.fill(); line(c, [[X(0), gy + R * .8], [X(a.result), gy + R * .8]], 3 * u, GOLD, 3 * u) }
  if (near && a.phase === 'run') v.text(`${Math.max(0, -a.x * 100).toFixed(0)} cm`, X(-.1), gy + R * 1.5 + 20 * u, 22 * u, -a.x < .4 ? GOOD : '#fff')
  v.bits(cam, X, () => gy, s); slowly(v, a)
}

// The posts, the mat, and the bar where it is right now.
function bar(v, o, a, far) {
  const { c, u } = v, { X, Y, s, R, gy } = o, k = R * .45, r = a.rod, top = a.bar + .35, A = [X(0) + k, gy - R], B = [X(0) - k, gy + R * .85], post = p => { line(c, [p, [p[0], p[1] - top * s]], s * .07, '#f4f6f8', s * .04); line(c, [[p[0] - s * .2, p[1]], [p[0] + s * .2, p[1]]], s * .06, '#5b677a', s * .03) }
  if (far) {
    const x = X(.3), W = (a.e.id === 'vault' ? 5 : 3.6) * s, H = .72 * s
    c.fillStyle = INK; c.fillRect(x - 2, gy - H - R * .6 - 2, W + 4, H + R * 1.5 + 4); c.fillStyle = '#1f63b5'; c.fillRect(x, gy - H - R * .6, W, H + R * 1.5); c.fillStyle = '#4b8fe0'; c.fillRect(x, gy - H - R * .6, W, R * 1.05)
    c.fillStyle = '#ffffff30'; for (let i = 1; i < 4; i++) c.fillRect(x + W * i / 4, gy - H - R * .6, 2, H + R * 1.5)
    post(A)
    // How high it lies.
    v.text(`${a.bar.toFixed(2)} m`, A[0] + s * .15, A[1] - (a.bar + .08) * s, Math.max(15 * u, s * .2), '#fff', 'left')
  } else post(B)
}
function rod(v, o, a) {
  const { c } = v, { X, gy, s, R } = o, r = a.rod, k = R * .45, wob = r.shiver && r.shiver < 1.4 && !r.off ? Math.sin(r.shiver * 60) * .045 * (1 - r.shiver / 1.4) : 0, t = Math.sin(r.rot) * .35
  const p = [X(r.x) + k, gy - R - (r.y + wob + t) * s], q = [X(r.x) - k, gy + R * .85 - (r.y - wob - t) * s]
  line(c, [p, q], Math.max(3, s * .065), '#ff5a4f', s * .04); for (const z of [.25, .5, .75]) line(c, [[lerp(p[0], q[0], z - .06), lerp(p[1], q[1], z - .06)], [lerp(p[0], q[0], z + .06), lerp(p[1], q[1], z + .06)]], Math.max(3, s * .065), '#fff')
}
// Who is on the mat, or in front of it.
function after(v, o, a, turn, who) {
  const { c } = v, { X, Y, s } = o, on = a.x > .3, y = on ? .72 : 0, sad = { ...who.look, sad: true }
  if (a.phase === 'done' && !a.air) { man(c, X(a.x), Y(0), s, { ...POSE.sad, rot: clamp((a.lies || 0) * 3, 0, 1.35) }, sad); return }
  const up = clamp((turn.rest - .55) * 3, 0, 1)
  if (a.result) { const j = up === 1 ? Math.abs(Math.sin(turn.rest * 7)) * .25 : 0; man(c, X(a.x), Y(y + j), s, up ? mix(POSE.sit, POSE.won, up) : { ...POSE.fosbury, rot: -1.6 }, who.look) }
  else man(c, X(a.x), Y(y), s, up ? POSE.sit : { ...POSE.fosbury, rot: -1.6 }, sad)
}
const body = (v, o, a, who, hands, look = who.look) => flyer(v.c, a.points.map(([x, y]) => [o.X(x), o.Y(y)]), o.s, look, hands.map(([x, y]) => [o.X(x), o.Y(y)]))
function ghosts(v, o, cam, who) { const { c } = v; cam.trail.forEach((p, i) => { c.globalAlpha = .07 + i * .012; const l = p.map(([x, y]) => [o.X(x), o.Y(y)]); line(c, l.slice(1), o.s * .2, who.color); disc(c, ...l[0], o.s * .16, who.color) }); c.globalAlpha = 1 }

function high(v, a, turn, cam, who) {
  const { c, w, h, u } = v, base = Math.min(w / 9.5, h / 4.5), fly = a.phase === 'fly', close = fly || a.phase === 'dip'
  const o = place(v, cam, a, base * (close ? 1.14 : 1), a.phase === 'run' ? Math.min(a.x + w / base * .22, .1) : .15, Math.max(0, a.bar + .75 - h * .74 / base) * base, .86), { X, Y, s, R, gy } = o
  o.strip(-70, .3, TRACK, R * 1.2); o.strip(...ZONE.high, '#ffd23fb0', R * 1.2)
  bar(v, o, a, true)
  let hands = null
  if (fly) { trail(v, cam, a, a.points); const [, n, hip] = a.points, t = a.turn, k = Math.sin(clamp(t, 0, Math.PI)); hands = [[lerp(n[0] + .25, hip[0] + .1, k), lerp(n[1] + .55, hip[1] - .22, k)], [lerp(n[0] - .2, hip[0] + .2, k), lerp(n[1] + .4, hip[1] - .28, k)]] }
  ghosts(v, o, cam, who); o.shade(a.x, a.y)
  if (fly && a.points[2][1] < a.rod.y) rod(v, o, a)
  if (fly) body(v, o, a, who, hands)
  else if (a.done) after(v, o, a, turn, who)
  else man(c, X(a.x), Y(0), s, a.phase === 'dip' ? { ...POSE.crouch, lean: -.05, la: [-1, .6], ra: [-1.2, .6] } : a.v > .4 ? run(a.x, a.v) : POSE.stand, who.look)
  if (!(fly && a.points[2][1] < a.rod.y)) rod(v, o, a)
  bar(v, o, a, false)
  if (a.phase === 'dip') ring(v, X(a.x) + s * .75, Y(1.2), 26 * u, clamp(a.dips / .28, 0, 1), a.dips > .09 && a.dips < .28)
  v.bits(cam, X, () => gy, s); slowly(v, a)
}
// A ring that fills up; green when it is time.
function ring(v, x, y, r, k, now) { const { c, u } = v; c.lineCap = 'butt'; c.lineWidth = 11 * u; c.strokeStyle = '#0d1420c0'; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.lineWidth = 7 * u; c.strokeStyle = now ? GOOD : GOLD; c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * k); c.stroke() }

function vault(v, a, turn, cam, who) {
  const { c, w, h, u } = v, fly = a.phase === 'fly', bends = a.phase === 'bends', base = Math.min(w / 12, h / 5.4), L = 4.6
  const g = a.swing * RAD, k = clamp((a.swing - 26) / 62, 0, 1), flex = Math.sin(clamp((a.swing - 20) / 72, 0, 1) * Math.PI), len = Math.min(L, (a.top || 9) * .8 + .5) * (1 - .24 * flex), tip = [-len * Math.cos(g), len * Math.sin(g)]
  const y = bends ? tip[1] - .6 : a.y, o = place(v, cam, a, base * (fly ? 1.12 : 1), a.phase === 'run' ? Math.min(a.x + w / base * .2, .3) : .2, Math.max(0, Math.max(y + 1.2, bends || fly ? a.bar * .8 : 0) - h * .62 / base) * base, .84), { X, Y, s, R, gy } = o
  lanes(v, o, 0); o.strip(...ZONE.vault, '#ffd23fb0')
  bar(v, o, a, true)
  c.fillStyle = INK; c.beginPath(); c.moveTo(X(-.8), gy); c.lineTo(X(0), gy - R * .3); c.lineTo(X(0), gy + R * .45); c.fill()
  const pole = (t, bend) => { const e = [X(t[0]), Y(t[1])], m = [(X(0) + e[0]) / 2 + bend * s * .9, (Y(0) + e[1]) / 2 + bend * s * .9]; for (const [col, wd] of [[INK, .1], ['#f0e0ac', .06]]) { c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = Math.max(2, wd * s); c.beginPath(); c.moveTo(X(-.05), Y(0)); c.quadraticCurveTo(...m, ...e); c.stroke() } }
  ghosts(v, o, cam, who); o.shade(fly || a.done ? a.x : bends ? tip[0] : a.x, y)
  if (bends) {
    pole(tip, flex * -1.0)
    // Hanging from the pole by the hands: the legs swing up until the head is below.
    const f = -.15 + 2.95 * a.up * clamp(k * 1.7, 0, 1) + k * .3, to = (p, l, q) => [p[0] + Math.sin(q) * l, p[1] - Math.cos(q) * l], neck = to(tip, .5, .1 - a.up * k * .5), hip = to(neck, .52, f), kn = 1 - a.up, knee = to(hip, .45, f + .5 * kn + .15), foot = to(knee, .45, f - 1.0 * kn), head = to(neck, .26, f + Math.PI)
    flyer(c, [head, neck, hip, knee, foot].map(p => [X(p[0]), Y(p[1])]), s, who.look, [[X(tip[0]), Y(tip[1])], [X(tip[0] + .16 * Math.cos(g)), Y(tip[1] - .3 * Math.sin(g))]])
  } else if (fly) {
    // The pole falls back to where it came from.
    pole([-Math.cos((92 - a.air * 75) * RAD) * L, Math.sin((92 - a.air * 75) * RAD) * L], 0); trail(v, cam, a, a.points)
    const n = a.points[1], q = clamp(-a.bend, 0, 1); body(v, o, a, who, [[n[0] - .1 + q * .1, n[1] + lerp(-.55, .5, q)], [n[0] + .05 - q * .4, n[1] + lerp(-.5, .42, q)]])
  } else if (a.done) after(v, o, a, turn, who)
  else {
    const p = a.v > .4 ? run(a.x, a.v) : POSE.stand, q = man(c, X(a.x), Y(0), s, { ...p, la: [.9, .9], ra: [-.5, 1.2] }, who.look), t = clamp(.55 + a.x / 34, .04, .55), [hx, hy] = q.la
    for (const [col, wd] of [[INK, .1], ['#f0e0ac', .06]]) { c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = Math.max(2, wd * s); c.beginPath(); c.moveTo(hx - 1.1 * s * Math.cos(t), hy + 1.1 * s * Math.sin(t)); c.lineTo(hx + 3.3 * s * Math.cos(t), hy - 3.3 * s * Math.sin(t)); c.stroke() }
  }
  rod(v, o, a); bar(v, o, a, false)
  if (bends) ring(v, w * .5 + 130 * u, h * .36, 30 * u, k, a.swing > 78 && a.swing < 99)
  v.bits(cam, X, () => gy, s); slowly(v, a)
}

function shot(v, a, turn, cam, who) {
  const { c, w, h, u } = v, th = a.thing, big = Math.min(w / 5.4, h / 3.05), far = Math.min(w / 13, h / 6.2), z = th ? Math.min(far, h * .58 / (th.y + 2)) : big
  const o = place(v, cam, a, z, th ? th.x + w / z * .06 : .15, 0, .84, th ? .07 : .12), { X, Y, s, R, gy } = o
  c.fillStyle = '#aab3bf'; c.beginPath(); c.ellipse(X(-.35), gy + R * .1, s * 1.35, Math.min(s * .24, R), 0, 0, 7); c.fill(); c.fillStyle = '#dfe4ea'; c.beginPath(); c.ellipse(X(-.35), gy, s * 1.3, Math.min(s * .22, R * .9), 0, 0, 7); c.fill()
  line(c, [[X(.86), gy + R * .3], [X(.98), gy - R * .3]], s * .09, '#fff', s * .03)
  v.marks(X, gy, s, 2, 30, R); flags(v, o, a, turn, who)
  const load = clamp(a.load, 0, 1), k = a.phase === 'chain' ? a.c : 0, low = { lean: .75, ll: [1.25, 1.95], rl: [-.35, .75], la: [.5, .5], ra: [.35, 2.55] }, ready = { lean: .12, ll: [.15, .3], rl: [-.2, .3], la: [1.2, .4], ra: [.35, 2.55] }
  let p = mix(ready, low, load), x = -.95
  if (a.phase === 'chain') { const g = (i, d = .16) => clamp((k - CHAIN[i][1] + d) / d, 0, 1); x = lerp(-.95, .25, clamp(k / .5, 0, 1)); p = mix(mix(low, POSE.glide, g(0)), { ...POSE.glide, lean: 0, ll: [.3, .3], rl: [-.4, .3] }, g(1)); p = mix(p, POSE.pushed, g(2, .1)) }
  if (th) { x = .25; p = a.done && turn.rest > .5 ? a.result ? POSE.won : POSE.sad : POSE.pushed }
  if (a.phase === 'sink' && a.load > 1.04) x += Math.sin(performance.now() / 18) * .015
  o.shade(x); const g = man(c, X(x), Y(0), s, p, who.look)
  if (!th) { v.ball(...g.ra, s * .1) }
  if (a.phase === 'sink' || a.phase === 'run') { const H = Math.min(h * .36, 170 * u), W = 20 * u, gx = X(x) - s * .85 - 40 * u, y = h * .8; c.fillStyle = '#0d1420c0'; v.round(gx - 4 * u, y - H - 4 * u, W + 8 * u, H + 8 * u, 7 * u); const top = 1.15, f = q => y - H * q / top; c.fillStyle = GOOD; c.fillRect(gx, f(1.07), W, f(.93) - f(1.07)); c.fillStyle = a.load > 1.07 ? '#ff5a4f' : GOLD; const l = Math.min(top, a.load); c.fillRect(gx + 4 * u, f(l), W - 8 * u, y - f(l)) }
  // The force goes up through the body: a ring closes at each place.
  if (a.phase === 'chain') {
    const spots = [[X(x) - s * .12, Y(.42)], [X(x), Y(1.02)], g.ra], r = clamp(s * .13, 17 * u, 30 * u)
    CHAIN.forEach(([key, at], i) => {
      const [px, py] = [spots[i][0] - (i < 2 ? s * .0 : 0), spots[i][1]], d = at - a.c, got = a.got[i]
      if (got != null) { disc(c, px, py, r * 1.15, got > .75 ? '#5bea7ec0' : got > .3 ? '#ffd23fc0' : '#ff5a4fc0'); return }
      c.globalAlpha = clamp(1.4 - d * 1.3, .25, 1); v.key(who.signs[{ l: 0, r: 1, act: 2 }[key]], px, py, Math.abs(d) < .06, r * 1.5)
      c.lineWidth = 5 * u; c.strokeStyle = Math.abs(d) < .06 ? GOOD : '#fff'; c.beginPath(); c.arc(px, py, r * (1.15 + Math.max(0, d) * 4.2), 0, 7); c.stroke(); c.globalAlpha = 1
    })
  }
  if (th) { arc(v, o, cam, a, th); disc(c, X(th.x), Y(th.y), Math.max(s * .1, 7 * u) + 2.5 * u, '#fff'); v.ball(X(th.x), Y(th.y), s * .1, !a.done); if (a.done) v.bits(cam, X, () => gy, s) }
}
// The way something flew, as dots.
function arc(v, o, cam, a, th) { const { c, u } = v, l = cam.way; if (!a.done && (!l.length || th.x - l.at(-1)[0] > .7)) l.push([th.x, th.y]); const n = Math.max(1, Math.round(16 * u / o.s)); l.forEach(([x, y], i) => { if (i % n === 0) disc(c, o.X(x), o.Y(y), 2.4 * u, '#ffffffc0') }) }

function javelin(v, a, turn, cam, who) {
  const { c, w, h, u } = v, th = a.thing, near = a.pace < .8, base = Math.min(w / 12.5, h / 5.6)
  const z = th ? Math.min(w / 13, h / 6.8) : base * (near ? 1.25 : 1), o = place(v, cam, a, z, th ? th.x + w / z * .08 : a.x + w / z * .17, th ? Math.max(0, th.y * z - h * .36) : 0, .8, th ? .16 : .12), { X, Y, s, R, gy } = o
  lanes(v, o, 0); c.fillStyle = '#fff'; c.fillRect(X(0) - s * .07, gy - R * .8, s * .14, R * 2); v.marks(X, gy, s, 5, 120, R); flags(v, o, a, turn, who)
  let p = a.v > .4 ? run(a.x, a.v) : POSE.stand, good = a.done && a.result
  if (th) p = a.done ? good ? POSE.won : POSE.sad : POSE.threw; else if (a.done) p = POSE.sad; else p = { ...p, ra: near ? [-2, .05] : [-1.75, .15], la: near ? [1.4, .2] : p.la, lean: near ? -.15 : p.lean }
  o.shade(a.x); const g = man(c, X(a.x), Y(0), s, p, who.look)
  const spear = (x, y, t, l, k = 1) => { const e = q => [x + Math.cos(t) * l * q, y - Math.sin(t) * l * q]; line(c, [e(-1), e(.86)], Math.max(3 * u, s * .055) * k, GOLD, 3 * u); line(c, [e(.86), e(1.08)], Math.max(2 * u, s * .035) * k, '#e8edf3', 3 * u); line(c, [e(-.12), e(.12)], Math.max(4 * u, s * .075) * k, '#d8343b', 2 * u) }
  if (!th) { spear(g.ra[0], g.ra[1], near ? .5 : .16, 1.3 * s); v.bits(cam, X, () => gy, s); slowly(v, a); return }
  const V = Math.hypot(th.vx, th.vy), way = Math.atan2(th.vy, th.vx), wob = a.done && th.stuck ? Math.sin(turn.rest * 38) * .1 * Math.exp(-turn.rest * 4) : 0, x = X(th.x), y = Y(Math.max(th.y, 0)) - (a.done && !th.stuck ? 4 * u : 0), L = 1.45 * s
  if (!a.done) {
    // Air that rushes by, along the way it flies.
    c.strokeStyle = '#ffffff70'; c.lineWidth = 2 * u; for (let i = 0; i < 12; i++) { const q = ((i * .618 + a.long * 1.7) % 1), d = (i * 37 % 12 / 12 - .5) * h * .9, r = (1 - q * 2) * w * .6, l = w * .07, cs = Math.cos(way), sn = Math.sin(way), px = x + r * cs + d * sn, py = y - r * sn + d * cs; c.beginPath(); c.moveTo(px, py); c.lineTo(px - l * cs, py + l * sn); c.stroke() }
    // Where the nose should be.
    const on = a.tilt > LIFT[0] && a.tilt < LIFT[1], r = L * 1.32
    c.lineCap = 'butt'; c.lineWidth = 13 * u; c.strokeStyle = '#0d142090'; c.beginPath(); c.arc(x, y, r, -(way + 28 * RAD), -(way - 20 * RAD)); c.stroke()
    c.lineWidth = 9 * u; c.strokeStyle = on ? GOOD : '#4bd06a90'; c.beginPath(); c.arc(x, y, r, -(way + LIFT[1] * RAD), -(way + LIFT[0] * RAD)); c.stroke()
    disc(c, x + Math.cos(th.pitch) * r, y - Math.sin(th.pitch) * r, 7 * u, '#fff')
    if (!who.touch) { c.globalAlpha = .9; v.key(who.signs[0], x - L * 1.35, y - 22 * u, performance.now() - who.hand.lit.l < 90, 24 * u); v.key(who.signs[1], x - L * 1.35, y + 22 * u, performance.now() - who.hand.lit.r < 90, 24 * u); v.text('▲', x - L * 1.35 - 26 * u, y - 15 * u, 16 * u); v.text('▼', x - L * 1.35 - 26 * u, y + 29 * u, 16 * u); c.globalAlpha = 1 }
    arc(v, o, cam, a, th)
  } else arc(v, o, cam, a, th)
  c.fillStyle = '#0004'; c.beginPath(); c.ellipse(x, gy, s * .9 * clamp(1 - th.y / 30, .3, 1), 4 * u, 0, 0, 7); c.fill()
  spear(x - (a.done && th.stuck ? Math.cos(th.pitch) * L * .1 : 0), y, a.done ? th.stuck ? Math.min(th.pitch, -.35) + wob : 0 : th.pitch, L)
  v.bits(cam, X, () => gy, s)
}

const RINGS = ['#f4f4f0', '#f4f4f0', '#22262e', '#22262e', '#3f9fdc', '#3f9fdc', '#e2473d', '#e2473d', '#ffd23f', '#ffd23f']
function archery(v, a, turn, cam, who) {
  const { c, w, h, u } = v, far = a.goal.size, k = Math.min(h * .27, w * .17) / 10, cx = w * .56, cy = h * .47, s = v.s = h * .3, hit = a.stuck, frozen = hit ? a.held : a.t, [mx, my] = a.spot(frozen), R = 10 * k * far, tx = cx + mx * k, ty = cy - my * k
  c.save()
  // After a hit one looks closer.
  const zoom = hit ? 1 + .45 * Math.sin(clamp((a.wait - FLIGHT) / 1.5, 0, 1) * Math.PI) ** .6 : 1; if (zoom > 1) { c.translate(tx, ty); c.scale(zoom, zoom); c.translate(-tx, -ty) }
  { const g = c.createLinearGradient(0, 0, 0, h * .6); g.addColorStop(0, '#57a7e4'); g.addColorStop(1, '#dff2fb'); c.fillStyle = g; c.fillRect(0, 0, w, h); land(v, 0, ['#a7c6d4', '#7fae92', '#5a9460'], .52) }
  c.fillStyle = '#66b04c'; c.fillRect(0, h * .56, w, h)
  c.fillStyle = '#5ba443'; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(cx - w * .02 * i, h * .56); c.lineTo(cx - w * .16 * i - w * .1, h); c.lineTo(cx - w * .16 * i, h); c.lineTo(cx - w * .02 * i + w * .01, h * .56); c.fill() }
  const m = a.goal.move, foot = cy + (10 * k * .62 + 10 * k) * Math.min(1, far + .1)
  if (m && !m[2]) { line(c, [[cx - (m[0] + 6) * k, foot], [cx + (m[0] + 6) * k, foot]], 7 * u, '#6b7484', 4 * u); for (const d of [-1, 1]) { line(c, [[tx + d * R * .5, foot - 8 * u], [tx + d * R * .4, ty]], 8 * u, '#a5783f', 4 * u); disc(c, tx + d * R * .5, foot - 5 * u, 9 * u, INK) } }
  else if (m) { const top = [cx, -h * .1]; for (const d of [-1, 1]) line(c, [top, [tx + d * R * .6, ty - R * .7]], 3 * u, '#d9b26a', 2 * u) }
  else for (const d of [-1, 1]) line(c, [[cx + d * R * .3, cy + R * .4], [cx + d * R * .9, foot]], 9 * u * far, '#a5783f', 4 * u)
  disc(c, tx, ty, R * 1.12, INK); disc(c, tx, ty, R * 1.08, a.goal.gold ? GOLD : '#d9b26a')
  RINGS.forEach((col, i) => { disc(c, tx, ty, R * (1 - i / 10), a.goal.gold && i < 8 ? i % 4 < 2 ? '#fff4c8' : '#e0a21c' : a.goal.gold ? '#d8343b' : col); c.lineWidth = 1; c.strokeStyle = i === 3 || i === 2 ? '#fff6' : '#0005'; c.stroke() })
  const arrow = (px, py, z) => { const q = u * z; line(c, [[px, py], [px - 26 * q, py + 15 * q]], 3.5 * q, '#e9d9a6', 2 * u); line(c, [[px - 19 * q, py + 11 * q], [px - 27 * q, py + 15.5 * q]], 7 * q, who.color) }
  const x = Math.max(w * .15, s * .6), y = h * .97
  if (hit) { const q = a.shots.at(-1); if (q.p) arrow(tx + q.x * k, ty - q.y * k, 1); else v.text('Missed', tx, ty - R * 1.3, 22 * u, '#ff9d94') }
  else if (a.phase === 'fly') { const t = clamp(a.wait / FLIGHT, 0, 1), px = cx + (a.aimed[0] + a.wind * t * t) * k, py = cy - a.aimed[1] * k; arrow(lerp(x + s * .7, px, t), lerp(y - s * 1.35, py, t) - Math.sin(t * Math.PI) * h * .05, 1.7 - .7 * t) }
  c.restore()
  if (!a.done && a.phase !== 'fly') {
    const [sx, sy] = a.sight, px = cx + sx * k, py = cy - sy * k, r = 17 * u, hold = a.phase === 'hold'
    // The curve it swings in, so that one sees it come.
    if (hold && a.drawn > .5) { c.strokeStyle = '#ffffff70'; c.lineWidth = 2 * u; c.beginPath(); for (let i = 0; i <= 40; i++) { const q = i / 40 * TAU, e = [cx + (a.ax + Math.sin(q) * a.swing) * k, cy - Math.sin(q * 2) * a.swing * .45 * k]; i ? c.lineTo(...e) : c.moveTo(...e) } c.stroke() }
    if (hold) for (const [lw, cc] of [[6, INK], [3, '#fff']]) { c.lineWidth = lw * u; c.strokeStyle = cc; c.beginPath(); c.arc(px, py, r, 0, 7); c.stroke(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.beginPath(); c.moveTo(px + dx * r * .5, py + dy * r * .5); c.lineTo(px + dx * r * 1.5, py + dy * r * 1.5); c.stroke() } }
    else { const ax = cx + a.ax * k; line(c, [[ax, cy - R * 1.25], [ax, cy - R * 1.12]], 5 * u, '#ff5a4f', 3 * u); c.fillStyle = '#ff5a4f' }
    if (hold) disc(c, px, py, 3 * u, '#ff5a4f')
    if (a.wind) { const n = Math.abs(a.wind), d = Math.sign(a.wind), y0 = cy - 10 * k * 1.32; v.text(`Wind: ${n} rings`, cx, y0 - 14 * u, 18 * u); for (let i = 0; i < n; i++) { const q = cx + (i - (n - 1) / 2) * 18 * u; line(c, [[q - d * 5 * u, y0 - 6 * u], [q + d * 5 * u, y0], [q - d * 5 * u, y0 + 6 * u]], 4 * u, '#58c4f0', 3 * u) } }
  }
  if (zoom === 1) {
    const pull = a.phase === 'hold' ? clamp(a.drawn / .4, 0, 1) : a.phase === 'fly' ? .1 : 0, tired = a.drawn > 2.8 && a.phase === 'hold' ? Math.sin(performance.now() / 22) * .02 : 0
    const g = man(c, x, y, s, { lean: -.03, ll: [.24, .05], rl: [-.24, .05], la: [1.62 + tired, .02], ra: [lerp(1.2, -1.75, pull), lerp(.4, 3.05, pull)] }, who.look), [hx, hy] = g.la, b = s * .52
    for (const [lw, cc] of [[.075, INK], [.045, '#c4793a']]) { c.lineWidth = lw * s; c.strokeStyle = cc; c.beginPath(); c.moveTo(hx - s * .16, hy - b); c.quadraticCurveTo(hx + s * .16, hy, hx - s * .16, hy + b); c.stroke() }
    const back = pull > .2 ? g.ra : [hx - s * .16, hy]
    line(c, [[hx - s * .16, hy - b], back, [hx - s * .16, hy + b]], 1.5 * u, '#fff'); if (a.phase !== 'fly') line(c, [back, [hx + s * .12, hy]], 3 * u, '#e9d9a6', 2 * u)
  }
  if (!a.done) v.text(a.goal.name, w / u < 760 ? w * .36 : w * .56, h - 48 * u, 17 * u, a.goal.gold ? GOLD : '#fff')
  // Beside the signs for the buttons, where there is little room.
  const mid = w / u < 760 ? w * .36 : w * .56
  TARGETS.forEach((q, i) => { const px = mid + (i - 2.5) * 32 * u, py = h - 24 * u, z = a.shots[i]; disc(c, px, py, 14 * u, INK); disc(c, px, py, 12 * u, z ? z.p ? RINGS[Math.min(9, (q.gold ? z.p / 2 : z.p) - 1)] : '#7a8494' : i === a.shots.length ? '#ffffff60' : '#ffffff25'); if (z) v.text(z.p, px, py + 5.5 * u, 15 * u) })
}

function tramp(v, a, turn, cam, who) {
  const { c, w, h, u } = v, z = Math.min(w / 8, h / 6.2), up = 1.15, o = place(v, cam, a, z * (a.y > 2.5 ? .92 : 1), 0, Math.max(0, a.y - 1.6) * z * .86, .88, .2), { X, Y, s, gy } = o
  const dip = a.bed >= 0 ? Math.sin(clamp(a.bed / BED, 0, 1) * Math.PI) * .75 * clamp((a.hard || 5) / 9, .4, 1) : a.done ? .1 : 0, by = Y(up), l = 2.3
  c.fillStyle = '#0004'; c.beginPath(); c.ellipse(X(0), gy, s * 2.9, s * .25, 0, 0, 7); c.fill()
  for (let m = 1; m < 8; m++) { c.fillStyle = '#ffffff70'; c.fillRect(X(-2.5), by - m * s, s * .25, 2 * u); v.text(`${m} m`, X(-2.6), by - m * s + 5 * u, 13 * u, '#fff', 'right') }
  for (const x of [-l, l]) line(c, [[X(x), gy], [X(x), by]], s * .1, '#5d6f86', s * .04)
  c.lineCap = 'round'; for (const [lw, col] of [[.12, INK], [.06, '#58c4f0']]) { c.lineWidth = lw * s; c.strokeStyle = col; c.beginPath(); c.moveTo(X(-l), by); c.quadraticCurveTo(X(-.7), by, X(0), by + dip * s); c.quadraticCurveTo(X(.7), by, X(l), by); c.stroke() }
  for (const x of [-1, 1]) line(c, [[X(x * l - .35 * x), by], [X(x * l + .1 * x), by]], s * .16, '#e2473d', s * .04)
  const tuck = { lean: .8, ll: [2.2, 2.3], rl: [2.1, 2.3], la: [1.4, .9], ra: [1.3, .9] }, open = { lean: 0, ll: [.03, .03], rl: [-.03, .03], la: [2.9, .05], ra: [3.0, .05] }, turned = Math.cos(a.twist)
  let p = a.bed >= 0 ? mix(POSE.stand, { lean: .2, ll: [.6, 1.1], rl: [.5, 1.1], la: [.9, .3], ra: [-.6, .3] }, dip) : mix(open, tuck, a.tuck), rot = a.rot
  if (a.twists && a.bed < 0 && a.tuck < .5) p = { ...p, la: [.4, 2.2], ra: [.3, 2.2] }
  if (a.down > 0) { p = POSE.sit; rot = -1.45 } else if (a.done) { p = POSE.won; rot = 0 }
  if (a.bed < 0 && !a.done && a.down <= 0) trail(v, cam, a, [a.y, p, rot], .06); else cam.trail = []
  const px = X(0), body = (y, q, r) => { c.save(); c.translate(px, 0); c.scale(Math.sign(turned) * Math.max(.45, Math.abs(turned)) || 1, 1); man(c, 0, by - (y - dip) * s, s, { ...q, rot: r }, who.look); c.restore() }
  cam.trail.slice(-6).forEach(([y, q, r], i) => { c.globalAlpha = .05 + i * .02; body(y, q, r) }); c.globalAlpha = 1
  body(a.y, p, rot); v.bits(cam, X, () => by, s)
  // What the last one was called, small, for a moment.
  const did = a.list.at(-1)
  if (did && a.t - a.at < 1.6) v.text(`${did.name}  ${did.again ? '½ ' : ''}+${did.p}`, w / 2, h * .16, 18 * u, '#fff')
  if (a.done) return
  if (a.bed >= 0 && a.down <= 0 && !a.pressed) { const d = (BED / 2 - a.bed) / BED; c.lineWidth = 5 * u; c.strokeStyle = Math.abs(d) < .16 ? GOOD : '#fff'; c.beginPath(); c.arc(px, by + s * .55, 20 * u * (1 + Math.max(0, d) * 3), 0, 7); c.stroke(); v.key(who.signs[2], px, by + s * .55, Math.abs(d) < .16, 26 * u) }
  // Where the feet point now, and where they will if one opens up now.
  const x = w - 74 * u, y = h * .46, r = 42 * u, at = q => [x + Math.cos(Math.PI / 2 + q) * r, y + Math.sin(Math.PI / 2 + q) * r], part = (q, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, Math.PI / 2 - q * RAD, Math.PI / 2 + q * RAD); c.fill() }, off = Math.abs(Math.atan2(Math.sin(a.lands), Math.cos(a.lands))) / RAD
  disc(c, x, y, r * 1.25, '#0d1420c0'); part(60, '#f0a732'); part(32, '#4bd06a'); part(14, GOOD)
  if (a.bed < 0 && a.way) { c.setLineDash([5 * u, 5 * u]); line(c, [[x, y], at(a.lands)], 3 * u, off < 32 ? '#fff' : '#ffffff80'); c.setLineDash([]); disc(c, ...at(a.lands), 6 * u, off < 32 ? GOOD : '#ff9d94') }
  line(c, [[x, y], at(a.rot)], 4 * u, '#fff', 3 * u)
  if (who.learn && a.bed < 0 && a.way && a.tuck > .5 && off < 25 && a.vy < 3) v.text('Open!', px, by - a.y * s - s * 1.5, 26 * u, GOOD)
  v.text(`${Math.max(0, JUMPS - a.count)} left`, x, y + r * 1.25 + 18 * u, 14 * u)
}
export const STAGE = { long, high, vault, shot, javelin, archery, tramp }
