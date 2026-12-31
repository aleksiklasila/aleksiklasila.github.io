// The athletes. A pose is a set of angles: arms and legs from hanging straight
// down, ahead is positive, first the upper part and then how far the lower one
// is bent. Sizes are in metres.
const THIGH = .44, SHIN = .46, BACK = .54, ARM = .28, FORE = .27, HEAD = .165
export const TALL = THIGH + SHIN + BACK + HEAD * 2
const sin = Math.sin, cos = Math.cos, max = Math.max

export const mix = (a, b, k) => {
  const m = (p, q) => Array.isArray(p) ? p.map((v, i) => v + (q[i] - v) * k) : (p || 0) + ((q || 0) - (p || 0)) * k
  return Object.fromEntries(Object.keys({ ...a, ...b }).map(n => [n, m(a[n] ?? 0, b[n] ?? 0)]))
}
export const run = (x, v) => {
  const k = Math.min(1, .25 + v / 9), p = x * 1.55, leg = q => [.18 + .85 * k * sin(q), .25 + 1.5 * k * max(0, cos(q + .25))], arm = q => [-.1 - .95 * k * sin(q), 1.45]
  return { lean: .06 + .16 * k, ll: leg(p), rl: leg(p + Math.PI), la: arm(p), ra: arm(p + Math.PI) }
}
const P = (lean, ll, rl, la, ra, rot = 0) => ({ lean, ll, rl, la, ra, rot })
export const POSE = {
  stand: P(.02, [.06, .05], [-.06, .05], [.08, .2], [-.08, .2]),
  marks: P(1.15, [1.5, 1.95], [.5, 1.75], [-1.0, 0], [-1.05, 0]),
  set: P(1.35, [1.2, 1.45], [.35, 1.05], [-1.1, 0], [-1.2, 0]),
  plant: P(-.12, [.75, .35], [-.35, .7], [-.9, .6], [.9, 1.2]),
  leap: P(.05, [1.5, 1.5], [-.7, .5], [2.3, .3], [-1.2, .5]),
  hang: P(-.25, [.1, 1.1], [-.2, 1.2], [2.9, .2], [2.5, .2]),
  reach: P(.75, [1.75, .15], [1.65, .15], [1.5, .1], [1.7, .1]),
  sit: P(.5, [1.8, 1.0], [1.7, 1.1], [.6, .3], [-.6, .3]),
  hurdle: P(.65, [1.65, .15], [-.5, 1.5], [1.4, .5], [-.7, 1.2]),
  crouch: P(.45, [.9, 1.3], [.2, 1.0], [-.8, .7], [.7, 1.2]),
  fosbury: P(-.55, [.2, 1.5], [.1, 1.4], [-.3, .3], [.2, .3]),
  back: P(-.18, [.5, .25], [-.45, .45], [1.3, .3], [-1.75, .05]),
  threw: P(.55, [.55, .7], [-.6, .3], [-.4, .5], [1.1, .2]),
  glide: P(.35, [.75, 1.2], [-.1, .5], [1.2, .5], [.35, 2.55]),
  pushed: P(.12, [.35, .25], [-.3, .2], [-.6, .6], [2.2, .05]),
  spin: P(-.22, [.35, .6], [-.1, .5], [1.45, .02], [1.55, .02]),
  hangs: P(0, [.4, .5], [-.1, .8], [3.05, .05], [3.1, .1]),
  over: P(.7, [.5, .2], [.4, .2], [1.8, .2], [1.2, .4]),
  won: P(-.06, [.12, .1], [-.12, .1], [2.6, .25], [-2.6, -.25]),
  sad: P(.32, [.1, .15], [-.1, .1], [.3, .1], [.1, .1]),
  dive: P(.1, [-.05, .1], [0, .1], [2.95, 0], [3.05, 0]),
  block: P(1.3, [.75, .9], [.35, .8], [-.3, 0], [-.2, 0])
}

const dark = new Map()
function shade(c) {
  if (!dark.has(c)) { const n = parseInt(c.slice(1), 16), f = s => Math.round((n >> s & 255) * .72); dark.set(c, `rgb(${f(16)},${f(8)},${f(0)})`) }
  return dark.get(c)
}
export const INK = '#1d2430'

// Draws one who stands at (x, y) on the screen, s pixels to the metre. Gives
// where the hands are, for what is in them.
export function man(c, x, y, s, pose, look) {
  const { lean = 0, ll, rl, la, ra, rot = 0 } = pose, skin = look.skin, S2 = shade(skin)
  const leg = ([t, k]) => { const a = [sin(t) * THIGH, -cos(t) * THIGH], b = [a[0] + sin(t - k) * SHIN, a[1] - cos(t - k) * SHIN]; return [a, b, [b[0] + cos(t - k) * .13, b[1] + sin(t - k) * .13 + .01]] }
  const L = leg(ll), R = leg(rl), hip = max(-L[1][1], -R[1][1], .3) + .03, neck = [sin(lean) * BACK, cos(lean) * BACK]
  const arm = ([t, e]) => { const a = [neck[0] * .94 + sin(t) * ARM, neck[1] * .94 - cos(t) * ARM]; return [a, [a[0] + sin(t + e) * FORE, a[1] - cos(t + e) * FORE]] }
  const A = arm(la), B = arm(ra), sh = [neck[0] * .94, neck[1] * .94], head = [neck[0] + sin(lean * .7) * (HEAD + .05), neck[1] + cos(lean * .7) * (HEAD + .05)]
  c.save()
  c.translate(x, y - hip * s); c.rotate(rot); c.scale(s, -s)
  c.lineCap = c.lineJoin = 'round'
  const line = (pts, w, col) => { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.stroke() }
  const limb = (pts, w, col) => { line(pts, w + .045, INK); line(pts, w, col) }
  const half = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]
  const legs = (g, sk, short, shoe) => { limb([[0, 0], g[0], g[1]], .125, sk); line([[0, 0], half([0, 0], g[0], .62)], .165, short); limb([g[1], g[2]], .085, shoe) }
  limb([sh, B[0], B[1]], .088, S2)
  legs(R, S2, shade(look.short), '#c9ccd2')
  limb([[0, .02], [neck[0] * .86, neck[1] * .86]], .24, look.shirt)
  line([[0, 0], [neck[0] * .1, neck[1] * .1]], .23, look.short)
  // A stripe, and the head with hair.
  line([half([0, 0], neck, .52), half([0, 0], neck, .55)], .2, '#ffffffb0')
  legs(L, skin, look.short, '#ffffff')
  limb([neck, half(neck, head, .5)], .09, skin)
  c.lineWidth = .025; c.strokeStyle = INK
  c.save(); c.translate(...head); c.rotate(-lean * .5)
  c.fillStyle = skin; c.beginPath(); c.arc(0, 0, HEAD, 0, 7); c.fill(); c.stroke()
  if (look.cap) { c.fillStyle = look.shirt; c.beginPath(); c.arc(0, 0, HEAD + .012, -.15, Math.PI + .35); c.closePath(); c.fill(); c.stroke() }
  else { c.fillStyle = look.hair; c.beginPath(); c.arc(0, 0, HEAD + .012, .35, Math.PI + .75); c.quadraticCurveTo(-.03, .03, HEAD * .95, .06); c.closePath(); c.fill() }
  c.fillStyle = INK; c.beginPath(); c.arc(HEAD * .55, -.005, .023, 0, 7); c.fill()
  c.lineWidth = .02; c.beginPath(); if (look.sad) c.arc(HEAD * .6, -.12, .04, .6, 2.6); else c.arc(HEAD * .5, -.05, .05, -1.9, -.4); c.stroke()
  c.restore()
  limb([sh, A[0], A[1]], .088, skin)
  c.restore()
  const put = p => { const px = p[0] * s, py = -p[1] * s; return [x + px * cos(rot) - py * sin(rot), y - hip * s + px * sin(rot) + py * cos(rot)] }
  return { la: put(A[1]), ra: put(B[1]), head: put(head), neck: put(neck) }
}

// One who swims, seen from the side: the body lies in the water.
export function swimmer(c, x, y, s, at, look, breathes) {
  const p = at * 2.4, w = q => [cos(q) * .5 + .52, sin(q) * .42], line = (pts, wd, col) => { for (const [ww, cc] of [[wd + .045, INK], [wd, col]]) { c.lineWidth = ww; c.strokeStyle = cc; c.beginPath(); pts.forEach((t, i) => i ? c.lineTo(...t) : c.moveTo(...t)); c.stroke() } }
  c.save(); c.translate(x, y); c.scale(s, -s); c.lineCap = c.lineJoin = 'round'
  const one = (q, col) => { const h = w(q), e = [.52 + (h[0] - .52) * .5, h[1] * .5 + .1]; line([[.5, -.02], e, h], .085, col) }
  one(-p + Math.PI, shade(look.skin))
  const kick = sin(p * 3) * .1
  line([[-.35, -.08], [-.8, -.08 + kick], [-1.15, -.1 + kick * 1.4]], .1, look.skin)
  line([[-.35, -.08], [.45, -.02]], .22, look.skin); line([[-.38, -.08], [-.22, -.07]], .2, look.short)
  c.save(); c.translate(.72, breathes ? .1 : .03); c.rotate(breathes ? .7 : -.2)
  c.fillStyle = look.skin; c.strokeStyle = INK; c.lineWidth = .025; c.beginPath(); c.arc(0, 0, HEAD * .95, 0, 7); c.fill(); c.stroke()
  c.fillStyle = look.shirt; c.beginPath(); c.arc(0, 0, HEAD, .2, Math.PI + .5); c.closePath(); c.fill(); c.stroke()
  c.fillStyle = INK; c.fillRect(.05, -.03, .1, .05)
  c.restore()
  one(-p, look.skin)
  c.restore()
}

// One in the air, from the points the body really has: head, neck, hips, knees and
// feet, on the screen. hands: where they are, as [x, y] on the screen.
export function flyer(c, p, s, look, hands) {
  const [head, neck, hip, knee, foot] = p, S2 = shade(look.skin), to = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
  const line = (l, w, col) => { c.lineWidth = w * s; c.strokeStyle = col; c.beginPath(); l.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.stroke() }, limb = (l, w, col) => { line(l, w + .045, INK); line(l, w, col) }
  const len = Math.hypot(foot[0] - knee[0], foot[1] - knee[1]) || 1, n = [-(foot[1] - knee[1]) / len * s * .1, (foot[0] - knee[0]) / len * s * .1], off = q => [q[0] + n[0], q[1] + n[1]]
  c.lineCap = c.lineJoin = 'round'
  const arm = (h, k, col) => { const m = to(neck, h, .5); limb([neck, [m[0] + k * s * .06, m[1] + s * .05], h], .088, col) }
  arm(hands[1], 1, S2)
  limb([hip, off(knee), off(foot)], .115, S2)
  limb([hip, to(neck, hip, .08)], .24, look.shirt); line([hip, to(hip, neck, .12)], .23, look.short)
  line([to(hip, neck, .52), to(hip, neck, .56)], .2, '#ffffffb0')
  limb([hip, knee, foot], .125, look.skin); line([hip, to(hip, knee, .62)], .165, look.short); limb([foot, to(knee, foot, 1.16)], .085, '#fff')
  limb([neck, to(neck, head, .5)], .09, look.skin)
  const t = Math.atan2(head[1] - neck[1], head[0] - neck[0]) + Math.PI / 2
  c.save(); c.translate(...head); c.rotate(t); c.scale(s, -s); c.lineWidth = .025; c.strokeStyle = INK
  c.fillStyle = look.skin; c.beginPath(); c.arc(0, 0, HEAD, 0, 7); c.fill(); c.stroke()
  c.fillStyle = look.hair; c.beginPath(); c.arc(0, 0, HEAD + .012, .35, Math.PI + .75); c.quadraticCurveTo(-.03, .03, HEAD * .95, .06); c.closePath(); c.fill()
  c.fillStyle = INK; c.beginPath(); c.arc(HEAD * .55, -.005, .023, 0, 7); c.fill(); c.restore()
  arm(hands[0], -1, look.skin)
}
