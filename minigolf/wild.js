// What only some places have: floors of any outline, platforms that move, lifts,
// cannons, gates to elsewhere, tracks that wind down. MORE has whole holes, WAYS and
// SPICE what longer ones are put together from. All of them are built with the
// Builder in holes.js, and like there each one has an idea of its own.
import { TAU, RAD, BALL, clamp, lerp } from './shared.js'
import { track } from './field.js'

const all = [-9, 9]
// ---- outlines, as corners around a middle, about as large as R
const round = (f, n = 48) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, r = f(a); return [Math.cos(a) * r, Math.sin(a) * r] })
const spiky = (n, k, turn = 0) => R => Array.from({ length: n * 2 }, (_, i) => { const a = (i / n / 2 + turn) * TAU, r = i % 2 ? R * k : R; return [Math.cos(a) * r, Math.sin(a) * r] })
const box = (L, W, c = 0) => [[-L + c, -W], [L - c, -W], [L, -W + c], [L, W - c], [L - c, W], [-L + c, W], [-L, W - c], [-L, -W + c]].filter((p, i, l) => c || i % 2 === 0)
const OUTLINES = {
  clover: R => round(a => R * (.74 + .3 * Math.cos(a * 4))),
  flower: R => round(a => R * (.86 + .15 * Math.cos(a * 6)), 60),
  heart: R => round(a => { const c = Math.cos(a), s = Math.abs(Math.sin(a)); return R * .52 * (2 - 2 * c + c * s ** .5 * -1 / (Math.max(-c, 0) + 1.4) * -1) * .62 + R * .28 }),
  bean: (R, b) => { const k = b.r(.18, .3), g = b.r(0, TAU); return round(a => R * (.86 + k * Math.cos(a * 2 + g) + .08 * Math.cos(a * 3))) },
  egg: R => round(a => R * (.92 + .12 * Math.cos(a)), 36),
  cross: R => { const k = R * .42; return [[-R, -k], [-k, -k], [-k, -R], [k, -R], [k, -k], [R, -k], [R, k], [k, k], [k, R], [-k, R], [-k, k], [-R, k]] },
  flake: R => round(a => R * (.72 + .28 * Math.abs(Math.cos(a * 3)) ** 3), 72),
  star: spiky(5, .58), burst: spiky(8, .74, .06), gear: R => { const l = []; for (let i = 0; i < 9; i++) for (const [u, r] of [[0, 1], [.5, 1], [.5, .78], [1, .78]]) { const a = (i + u) / 9 * TAU; l.push([Math.cos(a) * R * r, Math.sin(a) * R * r]) } return l },
  hex: R => round(() => R, 6), shard: (R, b) => { const n = 9; return Array.from({ length: n }, (_, i) => { const a = (i + b.r(-.25, .25)) / n * TAU, r = R * b.r(.72, 1.08); return [Math.cos(a) * r, Math.sin(a) * r] }) },
  shield: R => [[-R, -.8 * R], [-.2 * R, -.95 * R], [.5 * R, -.7 * R], [R, 0], [.5 * R, .7 * R], [-.2 * R, .95 * R], [-R, .8 * R]],
  key: R => [[-R, -.45 * R], ...Array.from({ length: 31 }, (_, i) => { const a = (i / 15 - 1) * 2.5; return [.22 * R + Math.cos(a) * .78 * R, Math.sin(a) * .78 * R] }), [-R, .45 * R]], hall: (R, b) => box(R, R * b.r(.7, 1), R * .25),
  cloud: R => round(a => R * (.78 + .2 * Math.abs(Math.cos(a * 2.5))), 60), three: (R, b) => { const g = b.r(0, TAU); return round(a => R * (.9 + .13 * Math.cos(a * 3 + g))) }, eight: R => round(() => R, 8),
  // A drop with its point at the far end, a fan that opens, a shell, and a stone cut to a point.
  drop: R => round(a => R * (.72 + .36 * Math.max(0, Math.cos(a)) ** 5), 56), fan: R => [[-R, -.45 * R], ...Array.from({ length: 13 }, (_, i) => { const a = (i / 6 - 1) * .62; return [-R + Math.cos(a) * 1.95 * R, Math.sin(a) * 1.75 * R] }), [-R, .45 * R]],
  shell: R => [[-R, -.45 * R], ...Array.from({ length: 41 }, (_, i) => { const u = i / 20 - 1, a = u * .66, k = 1.8 + .17 * Math.abs(Math.cos(u * Math.PI * 2.5)); return [-R + Math.cos(a) * k * R, Math.sin(a) * k * .95 * R] }), [-R, .45 * R]],
  cut: (R, b) => { const q = b.maybe(.5) ? 1 : -1; return [[-R, -.55 * R], [.1 * R, -R], [R, -.35 * R], [.55 * R, .9 * R], [-.45 * R, .9 * R], [-R, .4 * R]].map(([s, t]) => [s, t * q]) },
  // Around a corner.
  foot: (R, b) => { const q = b.maybe(.5) ? 1 : -1; return [[-R, -.5 * R], [.95 * R, -.5 * R], [.95 * R, 1.05 * R], [-.1 * R, 1.05 * R], [-.1 * R, .5 * R], [-R, .5 * R]].map(([s, t]) => [s, t * q]) }
}
// Each place has its own, and one or two of them have points or teeth.
const LIKE = { garden: ['clover', 'flower', 'heart', 'bean', 'cloud'], canyon: ['fan', 'shard', 'egg', 'cut', 'three'], winter: ['flake', 'star', 'cloud', 'drop', 'egg'], volcano: ['gear', 'burst', 'shard', 'cut', 'eight'], harbor: ['shell', 'hall', 'egg', 'fan'], fort: ['shield', 'cross', 'foot', 'hall', 'eight'], orbit: ['star', 'hex', 'drop', 'three', 'bean'] }
export const outline = (b, R, k = b.pick(LIKE[b.place])) => OUTLINES[k](R, b)
const SLIP = { winter: 'ice', garden: 'sand', canyon: 'sand', orbit: 'ice' }, soft = b => SLIP[b.place] || 'rough'

// ---- what goes on them
// Hills and hollows, but level where the cup and the doors are.
export function hills(b, p, n, h, edge = .1) {
  const { cup } = b.hole, l = {}, keep = (p.doors || []).map(d => [d.s, d.t, d.w / 2 + .06])
  if (cup) { p.local(cup.x, cup.z, l); if (p.inside(l.s, l.t)) keep.push([l.s, l.t, .22]) }
  for (let i = 0, had = 0; i < n * 9 && had < n; i++) {
    const s = p.kind === 'disc' ? b.r(-p.R, p.R) : b.r(0, p.L), t = b.r(-.5, .5) * p.w, r = Math.min(b.r(.55, 1.05), ...keep.map(([x, y, k]) => Math.hypot(s - x, t - y) - k))
    if (r < .42 || !p.inside(s, t, -edge)) continue
    p.bumps.push({ s, t, rs: r, rt: r, h: h * r * b.r(.8, 1.2) * (b.maybe(.72) ? 1 : -.8) }); had++
  }
}
// What stands about in an open place, by what is liked there.
function litter(b, p, much = 1) {
  const { d, taste } = b, k = b.weigh({ posts: 1, kick: 1 * (taste.kick || 1), drops: (d ? 1.2 : .3) * (taste.pit || 1), hills: 1.2 * (taste.hump || 1), walk: 1 * (taste.walk || 1), spin: .8 * (taste.spin || 1), patch: 1 })
  if (k === 'posts') { const r = b.r(.065, .1); b.lay(p, 3 + d * much | 0, .56, (s, t) => b.post(p, s, t, r)) }
  else if (k === 'kick') { const r = b.r(.1, .14); b.lay(p, 2 + d * much | 0, .7, (s, t) => b.post(p, s, t, r, 1.45)) }
  else if (k === 'drops') { const r = b.r(.14, .19); b.lay(p, 2 + d * much | 0, .66, (s, t) => b.drop(p, s, t, r), .34) }
  else if (k === 'hills') hills(b, p, 3 + d * much | 0, .16 + d * .035)
  else if (k === 'walk') b.strew(p, 1 + d * .7 * much | 0, 1, (s, t) => b.mover(p, s, t, { kind: 'walk', y: .1, r: .1, len: 0, far: .3, flat: 1, w: 1.3 }), .5)
  else if (k === 'spin') b.strew(p, 1 + (d > 1), 1.1, (s, t) => b.mover(p, s, t, { kind: 'spin', y: .08, r: .045, arms: b.pick([2, 3]), len: .42, w: 1.5 }), .55)
  else b.strew(p, 2 + (d > 1), .8, (s, t) => b.zone(p, soft(b), s, t, .34, .28), .4)
}
const water = (b, from, more) => b.under(from, more)
// On the other side of a gap: nothing is there to join.
const over = (b, L, o) => { b.last = null; const p = b.line(L, o); p.opens[0].push(all); return p }
const open = b => { if (b.last?.opens?.[1]) b.last.opens[1].push(all) }
const go = (b, d, side = 0) => { const { x, z, a } = b.at; b.at.x = x + Math.cos(a) * d - Math.sin(a) * side; b.at.z = z + Math.sin(a) * d + Math.cos(a) * side }

// ---- ways across

// A row of platforms that sink and come up again, one after the other.
function sinkers(b, n = 2 + (b.d > 1) + (b.d > 2)) {
  const from = { ...b.at }, w = Math.min(b.w, [1.2, 1.05, .9, .8][b.d]), f = b.r(0, TAU), deep = b.g < 9 ? -1.6 : -1.1
  open(b)
  for (let i = 0; i < n; i++) { b.last = null; const p = b.raft(b.r(.72, .85), w, { y: deep, one: true, w: .8 + b.d * .12, stay: 2.2, bias: [-1.2, -1, -.7, -.5][b.d], f: f - i * .4 }, { bare: true, roll: 0 }); p.opens[0].push(all); p.opens[1].push(all); go(b, .02) }
  water(b, from, 1.1); return over(b, .5)
}
// A bridge that goes from side to side.
function shuttle(b, L = b.r(1.1, 1.5)) {
  const { d } = b, w = [.85, .72, .62, .54][d], far = [.35, .45, .55, .62][d], from = { ...b.at }
  open(b); b.last = null
  const p = b.raft(L, w, { x: -Math.sin(b.at.a) * far, z: Math.cos(b.at.a) * far, w: .9 + d * .14 }, { bare: true, roll: 1 + d * .1 }); p.opens[0].push(all); p.opens[1].push(all)
  water(b, from, 1.4); return over(b, .95, { w: Math.max(b.w, w + .6) })
}
// A platform that goes up by itself, with a belt that takes the ball off it there.
function elevator(b, H = b.r(.45, .7) + b.d * .06) {
  const { y } = b.at, w = Math.min(b.w, 1.25), L = .95
  const at = { ...b.at }, shaft = b.line(L, { w }); shaft.stack = true
  b.at = at; b.last = null
  const p = b.raft(L - .02, w - .02, { y: H, one: true, w: .85 + b.d * .1, stay: 1.7 }, { stack: true, keys: [[0, y + .004], [L, y + .004]], roll: .8 })
  p.opens[0].push(all); p.opens[1].push(all)
  b.at = { ...b.at, y: y + H }; go(b, .02)
  const [x, z] = p.world(L * .7, 0), q = over(b, .9), e = q.world(.25, 0)
  b.hole.hops.push({ a: [x, y, z], b: [e[0], y + H, e[1]] }); b.hole.deco.push({ kind: 'shaft', p: b.hole.patches.indexOf(p), h: H }); return q
}
// Small platforms with gaps between them. Quick enough, and one hardly notices.
function stones(b, n = 3 + (b.d > 1)) {
  const { d } = b, from = { ...b.at }, gap = [.09, .11, .125, .14][d]; open(b)
  for (let i = 0; i < n; i++) { go(b, gap); const p = over(b, b.r(.5, .75), { w: b.r(.7, .95) - d * .08 + (b.style === 'narrow' ? -.1 : .15), bare: true }); p.opens[1].push(all); const a = b.r(-.16, .16); b.at.a += a }
  go(b, gap); water(b, from, 1.6); return over(b, .5)
}
// Pads that throw the ball on, always as far.
function springs(b, n = 1 + (b.d > 1)) {
  const from = { ...b.at }, T = b.g < 9 ? .75 : .56, v = T * b.g / 2, D = b.r(1.15, 1.45), w = Math.min(1.1, b.w)
  const pad = p => b.zone(p, 'spring', p.L - .3, 0, .3, p.w / 2, { box: true, v, on: D / T, land: p.L - .55 + D, time: T })
  let p = b.line(.75, { w }); p.opens[1].push(all); pad(p)
  for (let i = 0; i < n; i++) {
    const a = [...b.at.x !== undefined ? [b.at.x, b.at.y, b.at.z] : []]
    // It is thrown from where the pad begins, and comes down just past where the next one does.
    go(b, D - .6 - .3); p = over(b, .6, { w: w + .1, bare: b.d > 1 })
    if (i < n - 1 || n === 1) { p.opens[1].push(all); pad(p) }
    b.hole.hops.push({ a, b: [b.at.x - Math.cos(b.at.a) * .3, b.at.y, b.at.z - Math.sin(b.at.a) * .3] })
  }
  if (n === 1) { const a = [b.at.x, b.at.y, b.at.z]; go(b, D - .6 - .3); p = over(b, 1.3, { w: b.w + .15 }); const e = p.world(.35, 0); b.hole.hops.push({ a, b: [e[0], b.at.y, e[1]] }) } else b.line(.9, { w: b.w })
  water(b, from, .9); return p
}
// A round place that leads down into its middle, and a hole there.
function dish(b, R = b.r(.85, 1)) { if (b.last && b.last.w > .95) b.line(.35, { w: .9 }); const p = b.disc(R); p.bumps.push({ s: 0, t: 0, rs: R - .03, rt: R - .03, h: -b.r(.15, .2), p: .28 }); return p }
// Shot over a gap, and down on the other side.
function cannon(b, D = b.r(2.6, 3.8) + b.d * .2, turn = 0) {
  const p = dish(b), a = p.a + turn * b.m, v = b.g < 9 ? 2.4 : 2.9, y = p.h(0, 0), x = p.x + Math.cos(a) * (p.R + .3), z = p.z + Math.sin(a) * (p.R + .3), top = b.at.y + .3, low = b.at.y - b.r(0, .3), T = D / v, up = (low + BALL - top + b.g / 2 * T * T) / T
  const X = x + Math.cos(a) * D, Z = z + Math.sin(a) * D
  b.gate(p, 0, 0, 'cannon', [x, top, z], a, { time: .8, v, up, land: [X, low, Z], color: '#ff8a3a' })
  b.hole.deco.push({ kind: 'cannon', x, z, y: top, a, tilt: Math.atan2(up, v), foot: y })
  b.pool((x + X) / 2 - Math.cos(a) * .2, (z + Z) / 2 - Math.sin(a) * .2, a, D - .7, b.w + 1)
  b.at = { x: X - Math.cos(a) * .7, z: Z - Math.sin(a) * .7, a, y: low }; b.last = null
  const l = b.line(2.3, { w: Math.max(b.w, 1.15) + .3 }); b.zone(l, 'rough', 1.15, 0, .7, l.w / 2, { box: true }); return l
}
// In at one gate, out at the other.
function portal(b) {
  const p = dish(b, b.r(.8, .95)), deg = b.r(20, 110), q = b.side(deg), a = p.a, far = b.r(1.9, 2.9), off = b.r(-1.3, 1.3), y = b.at.y + b.r(-.5, .6), color = b.pick(['#a46bff', '#38e0d0', '#ff5ca8'])
  b.at = { x: p.x + Math.cos(a) * far - Math.sin(a) * off, z: p.z + Math.sin(a) * far + Math.cos(a) * off, a: a + q * b.m * deg * RAD, y }; b.last = null
  const l = b.line(b.r(1.3, 1.8)), [x, z] = l.world(.16, 0); b.gate(p, 0, 0, 'portal', [x, y + BALL, z], b.at.a, { time: .4, v: 1.7, color }); b.hole.deco.push({ kind: 'portal', x, z, y, a: b.at.a, color }); return l
}
// Round and round a post, on the way down. deg: how far around.
function helix(b, deg = b.pick([360, 360, 450, 540]), o = {}) {
  const { d } = b, w = o.w || [.17, .155, .14, .125][d], R = b.r(.72, .86), H = deg / 360 * b.r(.6, .68), q = (o.q || (b.maybe(.5) ? 1 : -1)) * b.m, run = 1.15, W = Math.min(.7, b.w), p = b.line(run, { w: W, thin: true }); p.opens[1].push(all)
  for (const e of [-1, 1]) { b.bar(p, .35, e * W / 2, run - .12, e * w); b.bar(p, run - .12, e * w, run, e * w) }
  const { x, z, a, y } = b.at, end = deg * RAD, n = Math.ceil(deg / 6), pts = [], ups = [], c = Math.cos(a), s = Math.sin(a), put = (u, v, h, tilt, g) => { pts.push([x + c * u - s * v, y + h + BALL, z + s * u + c * v]); const i = q * tilt, nu = -Math.sin(g * q) * i, nv = Math.cos(g * q) * i; ups.push([c * nu - s * nv, 1, s * nu + c * nv]) }
  put(-.03, 0, 0, 0, 0)
  for (let i = 0; i <= n; i++) { const g = end * i / n, u = i / n; put(.12 + Math.sin(g) * R, q * (1 - Math.cos(g)) * R, -H * (u * .85 + .15 * u * u), .5 * Math.sin(Math.min(1, u * 6, (1 - u) * 6) * Math.PI / 2), g) }
  const u = .12 + Math.sin(end) * R, v = q * (1 - Math.cos(end)) * R, g = q * end, ex = Math.cos(g), en = Math.sin(g)
  for (const k of [.1, .22]) put(u + ex * k, v + en * k, -H, 0, end)
  b.hole.tracks.push(track(pts, ups, { w, wind: true }))
  b.hole.deco.push({ kind: 'mast', x: x + c * .12 - s * q * R, z: z + s * .12 + c * q * R, y: y - H, h: H + .7, r: .07 })
  const fx = u + ex * .08, fz = v + en * .08
  b.pool(x + c * .12 - s * q * R, z + s * .12 + c * q * R, a, R * 2 + .6, R * 2 + .6)
  b.at = { x: x + c * fx - s * fz, z: z + s * fx + c * fz, a: a + g, y: y - H }; b.turned = 0
  // It arrives with some speed.
  const l = over(b, 1.7, { w: b.w + .1 }); if (d < 3) b.zone(l, 'rough', 1.2, 0, .4, l.w / 2, { box: true }); return l
}
// A field with something on it to get past, with the way out at a side.
function plaza(b, R = b.r(1.25, 1.6)) {
  const deg = b.r(45, 110), q = b.side(deg), p = b.shape(outline(b, R), [[q * deg * RAD, b.w]]); litter(b, p); b.door(p, 1); b.line(b.r(.4, .7)); return p
}

// ---- how the way winds, for each place in its own manner
const bendy = {
  roundabout: { home: true, in: ['garden'], make(b) {
    // Around a flower bed, on either side.
    const R = b.r(1.15, 1.35), r = b.r(.32, .45), deg = b.r(60, 120), q = b.side(deg), p = b.disc(R), n = 14
    for (let i = 0; i < n; i++) b.bar(p, Math.cos(i / n * TAU) * r, Math.sin(i / n * TAU) * r, Math.cos((i + 1) / n * TAU) * r, Math.sin((i + 1) / n * TAU) * r)
    b.hole.deco.push({ kind: 'bed', p: b.hole.patches.indexOf(p), s: 0, t: 0, r }); b.leave(p, q * deg * RAD); b.line(b.r(.4, .7))
  } },
  mound: { home: true, in: ['garden'], make(b) {
    // A round lawn that rises in the middle: over the side of it, or around.
    const R = b.r(1.15, 1.3), deg = b.r(45, 100), q = b.side(deg), p = b.disc(R); p.bumps.push({ s: 0, t: 0, rs: R - .3, rt: R - .3, h: .15 + b.d * .025 }); b.leave(p, q * deg * RAD); b.line(b.r(.4, .7))
  } },
  wash: { home: true, in: ['canyon'], make(b) {
    // A bend with a groove that water has left. What rolls gently in it is led around.
    const deg = b.r(70, 115), q = b.side(deg), p = b.arc(b.r(1.25, 1.5), q * deg, { w: b.w + .25 }), n = Math.ceil(p.L / .14), k = b.r(-.12, .12) * b.w
    for (let i = 3; i < n - 2; i++) p.bumps.push({ s: i / n * p.L, t: k, rs: .3, rt: .3, h: -.05 - b.d * .003 }); b.line(b.r(.4, .8))
  } },
  drift: { home: true, in: ['winter'], make(b) {
    // Snow has blown against the outer wall of a bend: up there it slows down, and comes back.
    const deg = b.r(75, 120), q = b.side(deg), w = b.w + .35, p = b.arc(b.r(1.3, 1.55), q * deg, { w }), n = Math.round(p.L / .3)
    for (let i = 2; i < n - 1; i++) p.bumps.push({ s: i / n * p.L, t: -p.q * w / 2, rs: .48, rt: w * .52, h: .1 + b.d * .008 }); b.line(b.r(.4, .8))
  } },
  cracks: { home: true, in: ['volcano'], make(b) {
    // Lava holes in a row across a wide floor, at a slant: around one end of it or the other.
    const W = b.w + .5, p = b.line(1.8, { w: W, flat: true }), q = b.maybe(.5) ? 1 : -1, k = W / 2 - [.38, .34, .31, .29][b.d], n = Math.round(k * 2 / .33), r = k * 1.02 / n
    for (let i = 0; i < n; i++) { const t = (i * 2 + 1 - n) * k / n; b.drop(p, .85 + t * .45, q * t, r); b.hole.pools.at(-1).y += .08 }
    b.corner(b.side(90), 'cut'); b.line(b.r(.4, .7))
  } },
  mast: { home: true, in: ['harbor'], make(b) {
    // A deck with cut corners and the foot of a mast, just where one would like to roll.
    const deg = b.r(50, 100), q = b.side(deg), p = b.shape(OUTLINES.eight(b.r(1.15, 1.3)), [[q * deg * RAD, b.w]]), a = q * b.m * deg * RAD; b.post(p, p.mid + Math.cos(a) * .12 - .1, Math.sin(a) * .12, .15 + b.d * .015); b.door(p, 1); b.line(b.r(.4, .8))
  } },
  bastion: { home: true, in: ['fort'], make(b) {
    // A wall in the corner keeps one from cutting it. So off the far side, or around its end.
    const q = b.side(90), R = b.r(1.25, 1.4), p = b.shape(OUTLINES.eight(R), [[q * Math.PI / 2, b.w]]), a = q * b.m * Math.PI * .75, k = [-.02, -.08, -.14, -.18][b.d]; b.bar(p, p.mid + Math.cos(a) * R * .95, Math.sin(a) * R * .95, p.mid + Math.cos(a) * k, Math.sin(a) * k); b.door(p, 1); b.line(b.r(.4, .8))
  } },
  pull: { home: true, in: ['orbit'], make(b) {
    // A shallow crater bends the way of whatever passes it.
    const R = b.r(1.15, 1.3), deg = b.r(45, 95), q = b.side(deg), p = b.disc(R); p.bumps.push({ s: 0, t: 0, rs: R - .28, rt: R - .28, h: -.14 - b.d * .02 }); b.leave(p, q * deg * RAD); b.line(b.r(.4, .7))
  } },
  fall: { home: true, in: ['canyon'], make(b) {
    // Over a ledge, down to a wide floor, and on to a side from there.
    const h = b.r(.25, .4), deg = b.r(60, 105), q = b.side(deg), l = b.line(b.r(.5, .8)); open(b); go(b, .02); b.at.y -= h; b.last = { kind: 'disc', w: b.w }
    const p = b.shape(OUTLINES.shard(b.r(1.3, 1.5), b), [[q * deg * RAD, b.w]], { apart: 'open' }); if (b.d) b.strew(p, 1, .8, (s, t) => b.post(p, s, t, .1), .35); b.door(p, 1); b.line(b.r(.4, .7))
  } },
  jag: { home: true, in: ['volcano'], make(b) {
    // Sharp corners, like a crack in the ground.
    let q = b.pick([-1, 1]); for (let i = 0; i < 2 + b.maybe(.5); i++, q = -q) { const p = b.shape(spiky(5, .72, b.r(0, .2))(b.w * .5 + .5), [[q * b.r(50, 80) * RAD, b.w * .9]]); b.door(p, 1); b.line(b.r(.35, .8)) }
  } },
  dock: { home: true, in: ['harbor'], make(b) {
    // A square landing with bollards, and off it at a right angle, not in its middle.
    const q = b.side(90), X = b.r(.95, 1.2), Z = b.r(.85, 1.1), p = b.shape(box(X, Z), [[q * Math.PI / 2, b.w]]); for (const e of [-1, 1]) b.post(p, p.mid + e * (X - .2), -q * b.m * (Z - .2), .08); if (b.d) b.strew(p, 1, .7, (s, t) => b.post(p, s, t, .1), .4); b.door(p, 1); b.line(b.r(.5, 1))
  } },
  yard: { home: true, in: ['fort'], make(b) {
    // A courtyard with a pillar in each quarter.
    const q = b.side(90), X = b.r(1.05, 1.25), k = X * .48, p = b.shape(box(X, X, .16), [[q * Math.PI / 2, b.w]]); for (const e of [-1, 1]) for (const f of [-1, 1]) b.block(p, p.mid + e * k, f * k, .2, .2); b.door(p, 1); b.line(b.r(.5, .9))
  } },
  comb: { home: true, in: ['orbit'], make(b) {
    // Cells like in a honeycomb, each off another side of the last one.
    let q = b.side(60); for (let i = 0; i < 2; i++) { const p = b.shape(round(() => b.w * .5 + .42, 6), [[q * Math.PI / 3, b.w * .85]]); if (b.maybe(.5)) b.post(p, p.mid, 0, .1, 1.3); b.door(p, 1); b.line(.3); if (b.maybe(.4)) q = -q }
  } }
}

export const WAYS = {
  ...bendy,
  plaza: { often: 1.5, make: b => plaza(b) },
  fold: { often: 1.3, from: 3, make(b) {
    // There and back again, close enough for a shortcut.
    const q = b.side(180), L = b.r(1.5, 2.1), p = b.line(L); if (b.maybe(.5)) b.dress(p, .3, L - .6, .8, ['mill', 'pit']); b.arc(b.w / 2 + b.r(.25, .55), q * 180, { bank: .14, to: b.at.y - (b.maybe(.5) ? b.r(.15, .3) : 0) }); b.line(L * b.r(.75, 1))
  } },
  helix: { often: .7, from: 3, once: true, in: ['winter'], like_: ['helix'], make(b) { helix(b, b.pick([360, 450])) } },
  portal: { often: .9, in: ['orbit'], like_: ['portals'], once: true, make: portal },
  cannon: { often: .7, from: 3, once: true, in: ['harbor'], like_: ['cannon'], make(b) { const deg = b.r(0, 50); cannon(b, undefined, b.side(deg) * deg * RAD) } },
  chute: { often: 1, like: 'ice', in: ['winter'], like_: ['bob'], make(b) {
    const q = b.maybe(.5) ? 1 : -1, h = b.r(.2, .32), w = Math.max(b.w, 1.1); for (const e of [1, -1]) { const { y } = b.at, deg = b.r(60, 95), R = b.r(1.3, 1.7), L = R * deg * RAD; b.arc(R, e * q * deg, { w, bank: .3, keys: [[0, y], [L, y - h]] }) }
  } }
}
export const SPICE = {
  balcony: { often: 1.3, make(b) {
    // Two ways side by side: up onto a narrow shelf and off its end, or along below it, past what stands there.
    const W = b.w + .55, L = b.r(2.4, 2.8), q = b.maybe(.5) ? 1 : -1, c = q * W * .06, p = b.line(L, { w: W }), h = .17 + b.d * .02; p.bumps.push({ s: L * .5, t: q * W / 2, rs: L * .36, rt: W * .62, h, p: .5 })
    b.bar(p, L * .2, c, L * .74, c); for (let i = 0; i < 2; i++) { const e = i ? c : -q * W / 2, k = (i ? -q : q) * W * [.17, .2, .22, .24][b.d]; b.bar(p, L * (.36 + i * .24), e, L * (.36 + i * .24), e + k) } b.line(.4)
  } },
  hogback: { often: .8, make(b) {
    // A short stretch with a round back and no walls.
    const { d } = b, w = [.8, .7, .62, .56][d], L = b.r(1.1, 1.4), from = { ...b.at }, p = b.line(L, { w, bare: true, thin: true }); p.bumps.push({ s: L / 2, t: 0, rs: 1e6, rt: w * .7, h: .035 + d * .008 }); water(b, from, 1); b.line(.45)
  } },
  curl: { often: .9, in: ['canyon'], like_: ['wave'], make(b) {
    // A wall closes the floor, and beside it the side curls up like a wave: past it up there.
    const W = b.w + .45, L = b.r(2.3, 2.6), q = b.maybe(.5) ? 1 : -1, p = b.line(L, { w: W }); p.bumps.push({ s: L / 2, t: q * W / 2, rs: L / 2 - .05, rt: W * .72, h: .24 + b.d * .03, p: .08 }); b.bar(p, L * .45, -q * W / 2, L * .45, q * W * [-.04, .02, .07, .1][b.d]); b.line(.4)
  } },
  bulwark: { often: .9, in: ['winter'], like_: ['forts'], make(b) {
    // A bent wall of snow with its hollow side to the ball.
    const W = b.w + .5, r = [.38, .42, .46, .5][b.d], p = b.line(b.r(1.8, 2.1), { w: W }), t = b.r(-.12, .12) * W; for (let j = 0; j < 8; j++) { const a = (j / 4 - 1) * 1.05, z = ((j + 1) / 4 - 1) * 1.05; b.bar(p, .6 + Math.cos(a) * r, t + Math.sin(a) * r, .6 + Math.cos(z) * r, t + Math.sin(z) * r) } b.line(.4)
  } },
  planks: { often: 1, in: ['harbor'], make(b) {
    // A deck where some planks are gone, each time on the other side, and one sees the water.
    const W = b.w + .35, n = 2 + (b.d > 1), p = b.line(n * .7 + .6, { w: W }), o = [.72, .62, .54, .47][b.d]; let q = b.maybe(.5) ? 1 : -1
    for (let i = 0; i < n; i++, q = -q) b.pit(p, .5 + i * .7, .72 + i * .7, q * (W / 2 - .1), q * (o - W / 2)); b.line(.4)
  } },
  steps: { often: .9, in: ['fort'], like_: ['stair'], make(b) {
    // Three steps down at a slow bend. The ball is faster after each.
    const { y } = b.at, h = b.r(.1, .12), deg = b.r(50, 80), q = b.side(deg), R = b.r(1.6, 1.9), L = R * deg * RAD, keys = [[0, y]]; for (let i = 0; i < 3; i++) { const s = L * (i + .6) / 3; keys.push([s, y - i * h], [s + .05, y - (i + 1) * h]) }
    const p = b.arc(R, q * deg, { keys: [...keys, [L, y - 3 * h]] }); p.steps = true; if (b.d > 1) b.open(p, -q, L * .5, L * .75); b.line(b.r(.4, .6))
  } },
  ropeway: { often: .9, in: ['canyon'], like_: ['ropes'], make(b) { ropes(b); b.line(.4) } },
  shuttle: { often: .8, in: ['harbor'], like_: ['raft', 'pier'], make: b => shuttle(b) },
  sinkers: { often: .8, in: ['volcano'], like_: ['sinkers'], make: b => sinkers(b, 2 + (b.d > 1)) },
  elevator: { often: .8, in: ['fort'], like_: ['lift'], once: true, make: b => elevator(b) },
  stones: { often: .8, in: ['garden'], like_: ['stones'], make: b => stones(b, 3) },
  springway: { often: .7, in: ['orbit'], like_: ['springs'], once: true, make: b => springs(b) },
  court: { often: 1, make(b) { const W = b.w + .9, p = b.line(b.r(1.9, 2.5), { w: W }); litter(b, p); b.line(.35) } },
  dunesway: { often: .7, like: 'slope', make(b) { const p = b.line(b.r(2, 2.6), { w: b.w + .6 }); p.doors = [{ s: 0, t: 0, w: b.w }, { s: p.L, t: 0, w: b.w }]; hills(b, p, 4 + b.d, .2 + b.d * .03); if (soft(b) === 'sand') b.strew(p, 2, .7, (s, t) => b.zone(p, 'sand', s, t, .34, .26), .35) } },
  deckway: { often: .8, in: ['harbor'], like_: ['deck'], make(b) {
    const from = { ...b.at }, p = b.line(b.r(1.7, 2.3), { w: b.w + .1, thin: true }); p.move = { tip: .07 + b.d * .013, w: .9 + b.d * .1, f: b.r(0, TAU) }; if (b.d > 1) b.open(p, b.maybe(.5) ? 1 : -1, .3, p.L - .3); water(b, from, 1); b.line(.4)
  } },
  doorway: { often: .7, in: ['fort'], like_: ['doors'], once: true, make(b) { const W = Math.max(1.15, b.w), p = b.line(1.3, { w: W }); for (const e of [-1, 1]) b.bar(p, .65, e * W / 2, .65, e * .5, .2); b.mover(p, .65, 0, { kind: 'spin', y: .08, r: .035, arms: 3, len: .42, w: b.pick([-1, 1]) * (.75 + b.d * .1) }, 1) } },
  ventway: { often: 1, in: ['volcano'], like_: ['vents'], make(b) { const W = b.w + .3, p = b.line(1.9, { w: W }), f = b.r(0, TAU), w = 1.1 + b.d * .1; for (let i = 0; i < 4; i++) b.zone(p, 'spring', .5 + (i >> 1) * .7, (i % 2 - .5) * W * .48 + (i >> 1) * .1, .19, .19, { v: 1.7, pulse: { w, f: f + i * 1.5 } }) } },
  brook: { often: .8, in: ['garden'], like_: ['creek'], make(b) { const p = b.line(b.r(1.5, 1.9), { w: b.w + .3 }), q = b.maybe(.5) ? 1 : -1; b.zone(p, 'belt', p.L / 2, 0, .3, p.w / 2, { box: true, a: q * Math.PI / 2, v: 1 + b.d * .25, water: true }); if (b.d) b.open(p, q * b.m, p.L / 2 - .3, p.L / 2 + .3) } },
  wellway: { often: 1, in: ['orbit'], like_: ['wells', 'slingshot'], make(b) {
    const W = b.w + .5, p = b.line(b.r(2.1, 2.6), { w: W }); let q = b.maybe(.5) ? 1 : -1
    for (const s of [.32, .7]) { const t = q * W * .24; hole(b, p, p.L * s, t); q = -q }
  } }
}
// What only one place has comes more often there than what all of them have. A hole gets one of those at most.
for (const o of Object.values(SPICE)) if (o.in) o.often *= 2.4
// A bridge of planks and ropes, that swings.
function ropes(b) { const { d } = b, w = [.9, .76, .64, .55][d]; const from = { ...b.at }, p = b.line(b.r(1.5, 2), { w, bare: true, thin: true }); p.keys = [[0, b.at.y], [p.L / 2, b.at.y - .16], [p.L, b.at.y]]; p.move = { tip: .06 + d * .02, w: 1.1 + d * .12, f: b.r(0, TAU) }; b.hole.deco.push({ kind: 'ropes', p: b.hole.patches.indexOf(p) }); water(b, from, 1.6) }
// A black hole: pulls in what comes near, and what gets to its middle is gone.
function hole(b, p, s, t, r = .42 + b.d * .04) { b.zone(p, 'well', s, t, r, r, { v: 2.3 + b.d * .35 }); b.drop(p, s, t, .1 + b.d * .008) }

// ---- whole holes

// A ramp at the end of a lane, a gap with something below, and the place where it goes on, lower or higher by rise.
// Gives the lane. What comes next has to be made at b.at with nothing to join.
const kicker = (b, L, ramp, up, gap, rise = 0, w = b.w) => {
  const { y } = b.at, p = b.line(L, { w, keys: [[0, y], [L - ramp, y], [L, y + up, 'k']] }); p.opens[1].push(all)
  const { x, z, a } = b.at, c = Math.cos(a), n = Math.sin(a); b.pool(x + c * gap / 2, z + n * gap / 2, a, gap + .1, w + .7)
  go(b, gap); b.at.y = y + rise; b.last = null; b.hole.hops.push({ a: [x, y + up, z], b: [x + c * (gap + .3), y + rise, z + n * (gap + .3)] }); return p
}
const start = (b, L = b.r(1.3, 1.8)) => { const p = b.line(L); b.tee(p); return p }
export const MORE = {
  meadow: { name: 'The meadow', make(b) {
    start(b, 1.25)
    const { d } = b, k = b.r(.1, .2), g = b.r(0, TAU), e = b.r(0, TAU), R = b.r(1.85, 2.2) + d * .15, p = b.shape(round(a => R * (.95 + k * Math.cos(a * 2 + g) + .07 * Math.cos(a * 3 + e)), 52))
    b.far(p, .5, 1 - d * .28); hills(b, p, 6 + d * 2, .17 + d * .055); b.cupAt(p)
    if (!d || b.maybe(.5)) b.lay(p, 1 + d, .7, (s, t) => b.post(p, s, t, .08)); else b.lay(p, d * 2 - 1 + b.x * 2, .62, (s, t) => b.drop(p, s, t, .15 + d * .012), .32)
  } },
  parade: { name: 'The parade', make(b) {
    const { d } = b; start(b)
    if (b.maybe(.5)) {
      // In rows across, each a little later than the last one.
      const n = 2 + (d > 0) + (d > 2) + b.x, p = b.line(n * .72 + .7, { w: b.w + .55 }), f = b.r(0, TAU), w = (1 + d * .16) * b.level.pace ** .3, h = p.w / 2 - .13
      for (let i = 0; i < n; i++) for (let j = 0; j < 1 + (d > 1) + (d > 2); j++) b.mover(p, .6 + i * .72, 0, { kind: 'walk', y: .1, r: .1, len: 0, far: h, flat: 0, w, f: f + i * .9 + j * TAU / (1 + (d > 1) + (d > 2)) }, 1)
      b.green()
    } else {
      // Around the cup, in a ring.
      const p = b.disc(b.r(1.55, 1.75)), n = 3 + d * 1.5 + b.x | 0, w = (b.maybe(.5) ? 1 : -1) * (.75 + d * .14 + b.x * .12), f = b.r(0, TAU); b.cup(p, 0, 0)
      for (let i = 0; i < n; i++) b.mover(p, 0, 0, { kind: 'walk', y: .1, r: .1, len: 0, far: .82, flat: 1, w, f: f + i / n * TAU }, 1)
      if (d > 1) for (let i = 0; i < 2 + b.x; i++) b.mover(p, 0, 0, { kind: 'walk', y: .1, r: .085, len: 0, far: .42, flat: 1, w: -w * 1.2, f: f + i / (2 + b.x) * TAU }, 1)
    }
  } },
  stones: { name: 'Stepping stones', make(b) { start(b, b.r(1.6, 2)); stones(b); if (b.d > 1) { b.arc(b.r(1, 1.3), b.side(60) * b.r(45, 70)); stones(b, 2) } b.green() } },
  ring: { name: 'Around or across', make(b) {
    const { d } = b, W = [.95, .82, .72, .62][d], R = b.r(1.9, 2.1), r = R - W; start(b)
    const p = b.disc(R), i = b.hole.patches.indexOf(p); b.drop(p, 0, 0, r)
    // The ring leads there on both sides, and the short way moves.
    const g = b.r(-.35, .35), at = { ...b.at }; b.at = { x: p.x - Math.cos(p.a) * (r + .04), z: p.z - Math.sin(p.a) * (r + .04), a: p.a, y: p.keys[0][1] }; b.last = null
    const w = [.62, .52, .45, .4][d], far = [.12, .3, .42, .5][d], q = b.raft(r * 2 + .08, w, { x: -Math.sin(p.a) * far, z: Math.cos(p.a) * far, w: .8 + d * .13 }, { bare: true, roll: 1.1 }); q.link = [i]; q.opens[0].push(all); q.opens[1].push(all)
    b.at = at; b.last = p; b.cup(p, Math.cos(g) * (R - W / 2), Math.sin(g) * (R - W / 2))
    for (const e of [-1, 1]) if (d || e > 0) { const a = e * b.r(1.3, 1.9), u = Math.cos(a) * (R - W / 2), v = Math.sin(a) * (R - W / 2); if (b.maybe(.5)) b.post(p, u, v, .08); else b.zone(p, soft(b), u, v, .26, .26) }
    if (d > 1) p.opens.o.push([b.pick([-1, 1]) * b.r(.9, 1.2), .3])
  } },
  rooms: { name: 'The rooms', make(b) {
    const { d } = b, c = b.r(1.05, 1.2), nx = 3 + (d > 1 && b.maybe(.6)), nz = 3, L = nx * c, W = nz * c, o = clamp(b.level.gate * 1.25 + .08, .32, .62)
    start(b, 1.1); b.line(.35, { w: Math.min(b.w, c * .8) })
    const p = b.line(L, { w: W }), key = (i, j) => i * nz + j, seen = new Set([key(0, 1)]), doors = new Map(), way = new Map([[key(0, 1), 0]]), walk = [[0, 1]], door = (i, j, k, l) => `${Math.min(i, k)},${Math.min(j, l)},${i === k ? 'z' : 'x'}`
    p.opens[1] = []
    // One way leads from room to room, as in a real house, and then there are some more doors.
    while (walk.length) { const [i, j] = walk.at(-1), next = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([u, v]) => [i + u, j + v]).filter(([u, v]) => u >= 0 && v >= 0 && u < nx && v < nz && !seen.has(key(u, v))); if (!next.length) { walk.pop(); continue } const n = b.pick(next); seen.add(key(...n)); way.set(key(...n), way.get(key(i, j)) + 1); doors.set(door(i, j, ...n), o); walk.push(n) }
    const last = [...way].sort((a, b) => b[1] - a[1])[0][0], goal = [Math.floor(last / nz), last % nz]
    const rest = []; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) for (const [k, l] of [[i + 1, j], [i, j + 1]]) if (k < nx && l < nz && !doors.has(door(i, j, k, l))) rest.push([door(i, j, k, l), Math.abs(way.get(key(i, j)) - way.get(key(k, l)))])
    // The ones that save most are narrow.
    rest.sort((a, b) => b[1] - a[1]); for (const [k] of rest.slice(0, 2 + (d < 2))) doors.set(k, [.42, .32, .27, .23][d])
    const wall = (s0, t0, s1, t1, w) => { if (!w) return b.bar(p, s0, t0, s1, t1, .2); const l = Math.hypot(s1 - s0, t1 - t0), k = b.r(.3, .7), m = [clamp(k - w / l / 2, .06, 1), 0]; m[1] = Math.min(.94, m[0] + w / l); const at = u => [lerp(s0, s1, u), lerp(t0, t1, u)]; b.bar(p, s0, t0, ...at(m[0]), .2); b.bar(p, ...at(m[1]), s1, t1, .2) }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const s = i * c, t = j * c - W / 2; if (i + 1 < nx) wall(s + c, t, s + c, t + c, doors.get(`${i},${j},x`)); if (j + 1 < nz) wall(s, t + c, s + c, t + c, doors.get(`${i},${j},z`)) }
    b.cup(p, (goal[0] + b.r(.35, .65)) * c, (goal[1] + b.r(.35, .65)) * c - W / 2)
    // The walls are the idea. A few rooms have something, and the same in all of them.
    const what = b.pick(d ? ['post', 'hump', 'drop', 'walk', 'none'] : ['post', 'hump', 'none']), full = [...way].filter(([k, n]) => n && k !== last).map(([k]) => k)
    if (what !== 'none') for (let i = 0; i < 1 + (d > 0) + (d > 2) && full.length; i++) {
      const k = full.splice(Math.floor(b.rnd() * full.length), 1)[0], s = (Math.floor(k / nz) + .5) * c, t = (k % nz + .5) * c - W / 2
      if (what === 'post') b.post(p, s, t, .1); else if (what === 'drop') b.drop(p, s, t, .15); else if (what === 'walk') b.mover(p, s, t, { kind: 'walk', y: .1, r: .09, len: 0, far: c * .27, flat: 1, w: 1.2 }); else p.bumps.push({ s, t, rs: c * .45, rt: c * .45, h: b.r(.06, .13) })
    }
  } },
  springs: { name: 'The trampolines', make(b) { start(b, b.r(1.5, 2)); springs(b, 1 + (b.d > 0) + (b.d > 2)); if (b.d > 1) { b.arc(b.r(1, 1.3), b.side(70) * b.r(50, 80)) } b.green() } },
  cascade: { name: 'The cascade', make(b) {
    const { d } = b, n = 3 + (d > 1), h = b.r(.22, .3)
    b.shift(n * h); b.at.y = n * h
    let p = b.line(b.r(2, 2.4), { w: 1.3 }), q = b.maybe(.5) ? 1 : -1; b.tee(p)
    // Each lies beside the last one, and a little lower. One leaves over the side.
    for (let i = 0; i < n; i++) {
      const w = i === n - 1 ? 1.9 : b.r(1.15, 1.45), s0 = p.L * b.r(.3, .5), last = i === n - 1; p.opens[q > 0 ? 'l' : 'r'].push([p.L * .45, p.L])
      const [x, z] = p.world(s0, q * (p.w / 2 + w / 2)); b.at = { x, z, a: p.a, y: (n - i - 1) * h }; b.last = null
      p = b.line(b.r(1.9, 2.4), { w })
      if (last) { b.cup(p, p.L * b.r(.55, .8), q * b.r(.1, .5)); if (d) b.strew(p, d, .6, (s, t) => b.post(p, s, t, .07)) } else if (d) b.dress(p, .9, p.L - .2, .8, ['mill', 'hump', 'slope', 'pit', 'swing', 'wind', 'lift', 'ram', 'slide'])
      if (b.maybe(.45)) q = -q
    }
  } },
  dunes: { name: 'The dunes', make(b) {
    start(b, 1.25); const { d } = b, p = b.shape(box(b.r(1.7, 2.1), b.r(1.25, 1.5), .4)); b.far(p, .45, 1 - d * .28); hills(b, p, 7 + d * 2, .24 + d * .06); b.cupAt(p); 
    // The hills are the idea, with some holes or some sand between them.
    if (d > 1 && b.maybe(.5)) b.lay(p, d + b.x, .6, (s, t) => b.drop(p, s, t, .17), .32); else if (b.maybe(.6)) b.strew(p, 2 + (d > 1), .8, (s, t) => b.zone(p, soft(b), s, t, b.r(.28, .42), b.r(.24, .34)), .38)
  } },
  cart: { name: 'The mine cart', make(b) {
    const { d } = b, w = [.18, .16, .145, .13][d], H = b.r(.9, 1.2), W = .75; b.shift(H); b.at.y = H; start(b, b.r(1.3, 1.7))
    const e = b.line(.75, { w: W, thin: true }); e.opens[1].push(all); for (const q of [-1, 1]) { b.bar(e, .08, q * W / 2, .63, q * w); b.bar(e, .63, q * w, .75, q * w) }
    // A track with bends, that never goes up as high as it came from.
    const { x, z, a } = b.at, D = b.r(4, 5), off = b.r(-1.2, 1.2), k = b.r(.35, .75) * b.m, n = 110, c = Math.cos(a), s = Math.sin(a), pts = [], ups = [], in_ = u => u * u * (3 - 2 * u)
    const flat = u => [D * u - .03, (off * in_(u) + k * Math.sin(u * TAU) * Math.sin(u * Math.PI)) ]
    for (let i = 0; i <= n; i++) { const u = i / n, [l, t] = flat(u), [, t0] = flat(u - .01), [, t1] = flat(u + .01), bend = clamp((t0 + t1 - 2 * t) / (D * .01) ** 2 * .35, -.6, .6) * Math.sin(u * Math.PI), y = H * (1 - in_(clamp(u * 1.02, 0, 1))) + .12 * Math.sin(u * Math.PI) ** 2 * Math.sin(u * TAU * 2.5) * (1 - u); pts.push([x + c * l - s * t, y + BALL, z + s * l + c * t]); ups.push([-s * bend, 1, c * bend]) }
    b.hole.tracks.push(track(pts, ups, { rail: true, w }))
    b.at = { x: x + c * (D - .15) - s * off, z: z + s * (D - .15) + c * off, a, y: 0 }; b.pool(x + c * D / 2 - s * off / 2, z + s * D / 2 + c * off / 2, a, D - .5, Math.abs(off) + 1.6)
    const l = over(b, 1.8, { w: b.w + .2 }); b.zone(l, 'rough', 1.1, 0, .55, l.w / 2, { box: true }); b.green({ R: b.r(1.15, 1.35) })
  } },
  ropes: { name: 'The rope bridge', make(b) {
    const { d } = b, part = () => ropes(b)
    start(b, b.r(1.4, 1.8)); part(); const p = b.shape(outline(b, .95), [[b.pick([-1, 1]) * b.r(.4, 1.2), Math.min(b.w, .95)]]); if (d) b.post(p, p.mid, 0, .1); b.door(p); if (d || b.maybe(.5)) part(); b.green({ R: b.r(1.1, 1.25) })
  } },
  helix: { name: 'The spiral slide', make(b) { b.shift(2); b.at.y = 2; start(b); helix(b, b.pick(b.d ? [450, 540, 720, 810] : [360, 450, 540])); b.shift(-b.at.y); if (b.d > 1) b.dress(b.line(1.3), .3, 1.2, 1, ['mill', 'swing']); b.green() } },
  cannon: { name: 'The cannon', make(b) {
    b.shift(.3); b.at.y = .3; const l = b.line(b.r(1.9, 2.5)); b.tee(l); b.dress(l, .95, l.L - .2, b.level.things * .6, ['mill', 'boost']); cannon(b, b.r(3, 4.4)); b.shift(-b.at.y)
    if (b.d) { const p = b.shape(outline(b, b.r(1.35, 1.6))); b.far(p, .36); litter(b, p); b.cupAt(p) } else b.green()
  } },
  rink: { name: 'The ice rink', make(b) {
    const { d } = b; start(b, b.r(1.3, 1.8)); const X = b.r(1.75, 2.1), Z = b.r(1.15, 1.4), p = b.shape(round(a => { const c = Math.abs(Math.cos(a)) / X, s = Math.abs(Math.sin(a)) / Z; return (c ** 4 + s ** 4) ** -.25 }, 40))
    const s = p.mid + b.r(.4, X - .6), t = b.r(-.4, .4) * Z; b.cup(p, s, t); b.hole.deco.push({ kind: 'target', p: b.hole.patches.indexOf(p), s, t })
    // Stones on guard before the target, as in curling: in an arc, all alike.
    const n = 2 + (d > 0) + (d > 2), m = b.r(-.25, .25); for (let i = 0; i < n; i++) { const g = Math.PI + m + (i - (n - 1) / 2) * .62, u = s + Math.cos(g) * .85, v = t + Math.sin(g) * .85; if (p.inside(u, v, -.2)) b.post(p, u, v, .12, 1.1) }
    if (d > 2) b.strew(p, 1, .9, (u, v) => b.mover(p, u, v, { kind: 'walk', y: .1, r: .1, len: 0, far: .32, flat: 1, w: 1.2 }), .5)
    b.zone(p, 'slick', p.L / 2, 0, p.L, p.w, { box: true, whole: true })
  } },
  slalom: { name: 'The slalom', make(b) {
    const { d } = b, n = 3 + (d > 0) + (d > 2), W = b.r(1.75, 2), L = n * .85 + .7, H = L * b.r(.13, .17), o = [.62, .5, .4, .34][d]; b.shift(H); b.at.y = H; start(b, 1.2)
    const p = b.line(L, { w: W, keys: [[0, H], [.2, H], [L - .25, 0], [L, 0]] }); let q = b.maybe(.5) ? 1 : -1
    for (let i = 0; i < n; i++, q = -q) { const s = .75 + i * .85, t = q * W * b.r(.12, .24); for (const e of [-1, 1]) { b.post(p, s, t + e * o / 2, .035); b.hole.deco.push({ kind: 'pennant', p: b.hole.patches.indexOf(p), s, t: t + e * o / 2, color: i % 2 ? '#2f7fe0' : '#e8342f' }) } if (d) b.zone(p, 'rough', s, -q * W * .33, .22, W * .14) }
    if (d > 1) b.open(p, q, L * .3, L * .8)
    b.line(.4); b.green({ s: b.r(0, .4) })
  } },
  jump: { name: 'The ski jump', make(b) {
    const { d } = b, H = b.r(.85, 1), gap = b.r(.72, .84) + d * .05, W = Math.max(1.05, b.w), run = 1.7; b.shift(H); b.at.y = H; start(b, b.r(1.2, 1.5))
    const p = b.line(run + .75, { w: W, keys: [[0, H], [.1, H], [run, .12], [run + .75, .3, 'k']] }); p.opens[1].push(all)
    const { x, z, a } = b.at, e = [x + Math.cos(a) * gap, z + Math.sin(a) * gap]; b.hole.hops.push({ a: [x, .3, z], b: [e[0] + Math.cos(a) * .3, .06, e[1] + Math.sin(a) * .3] }); b.pool((x + e[0]) / 2, (z + e[1]) / 2, a, gap + .1, W + .9)
    b.at = { x: e[0], z: e[1], a, y: .12 }; const L = b.r(2.2, 2.8), l = over(b, L, { w: W + [.6, .4, .3, .2][d], keys: [[0, .16], [.7, .08], [L - .4, 0], [L, 0]] }); b.zone(l, 'rough', L - .6, 0, .35, l.w / 2, { box: true }); if (d > 1) b.post(l, L - .55, b.pick([-1, 1]) * l.w * .26, .09); b.green({ R: b.r(1.15, 1.35) })
  } },
  floes: { name: 'The floes', make(b) {
    const { d } = b, n = 2 + (d > 0) + (d > 2), gap = [.09, .11, .125, .14][d]; start(b, b.r(1.5, 1.9)); const from = { ...b.at }; open(b)
    let w = b.w, q = b.maybe(.5) ? 1 : -1
    for (let i = 0; i < n; i++, q = -q) {
      go(b, gap); b.last = null; const R = b.r(.68, .92), g = q * b.r(.15, .8), p = b.shape(Array.from({ length: 9 }, (_, i) => { const a = (i + b.r(-.2, .2)) / 9 * TAU, r = R * b.r(.85, 1.08); return [Math.cos(a) * r, Math.sin(a) * r] }), [[g, .75]], { enter: .75, bare: true, thin: true, apart: true, move: { tip: .035 + d * .012, w: .9 + d * .1, f: b.r(0, TAU) } })
      if (b.place === 'winter' && b.maybe(.5)) b.zone(p, 'slick', p.L / 2, 0, p.L, p.w, { box: true, whole: true }); else if (d > 1 && b.maybe(.5)) b.post(p, p.mid, 0, .08)
      b.door(p)
    }
    go(b, gap); water(b, from, 2); over(b, .5); b.green({ R: b.r(1.1, 1.3) })
  } },
  bob: { name: 'The bobsled run', make(b) {
    const { d } = b, n = 3 + (d > 0), h = b.r(.26, .34), w = [1.25, 1.1, .98, .88][d]; b.shift(n * h); b.at.y = n * h; start(b, 1.3)
    let q = b.maybe(.5) ? 1 : -1; const keep = b.w; b.w = w
    for (let i = 0; i < n; i++, q = -q) { const y = b.at.y, deg = b.r(70, 125), R = b.r(1.15, 1.6), L = R * deg * RAD, p = b.arc(R, q * deg, { bank: .34, keys: [[0, y], [L, y - h, 'l']] }); b.zone(p, 'slick', L / 2, 0, L / 2, w / 2, { box: true, whole: true }); if (d > 1 && i && b.maybe(.5)) b.post(p, L / 2, b.r(-.2, .2) * w, .07) }
    b.w = keep; const l = b.line(.9); b.zone(l, 'rough', .5, 0, .35, l.w / 2, { box: true }); b.green({ R: b.r(1.15, 1.35) })
  } },
  crater: { name: 'The crater', make(b) {
    const { d } = b, R = b.r(1.65, 1.85), H = [.26, .34, .42, .5][d], l = b.line(b.r(1.9, 2.5)); b.tee(l); if (d) b.dress(l, 1, l.L - .2, b.level.things * .4, ['mill'])
    // Up the mountain, and what gets over its rim rolls down inside.
    const p = b.disc(R), r = [.62, .56, .5, .46][d], [s, t] = [0, 0]; p.bumps.push({ s, t, rs: R - .15, rt: R - .15, h: H, p: (r + .04) / (R - .15) }, { s, t, rs: r, rt: r, h: -H * .8, p: .19 / r }); b.cup(p, s, t)
    if (d > 1) { const g = b.r(0, TAU); for (let i = 0; i < d; i++) b.post(p, Math.cos(g + i * TAU / d) * (R - .35), Math.sin(g + i * TAU / d) * (R - .35), .1, 1.4) }
    if (d > 0) p.opens.o.push([b.r(-1, 1), .3 + d * .1])
  } },
  sinkers: { name: 'The sinking stones', make(b) { start(b, b.r(1.6, 2)); sinkers(b); if (b.d > 1 && b.maybe(.6)) { b.arc(b.r(1, 1.3), b.side(60) * b.r(50, 80)); sinkers(b, 2) } b.green() } },
  pistons: { name: 'The pistons', make(b) {
    // They stand in a ring around the cup, and come up one after the other. So the gap goes around like a hand of a clock.
    const { d } = b, R = b.r(1.5, 1.62), q = b.maybe(.5) ? 1 : -1, c = [b.r(.2, .35), q * b.r(.2, .4)], w = (.8 + d * .14) * (b.maybe(.5) ? 1 : -1), f = b.r(0, TAU); start(b); const p = b.disc(R); b.cup(p, ...c)
    for (const [r, n, turns] of [[.5, 7, 1], ...(d > 1 ? [[.98, 9, 2]] : [])]) for (let i = 0; i < n; i++) { const a = i / n * TAU, x = c[0] + Math.cos(a) * r, z = c[1] + Math.sin(a) * r; if (Math.hypot(x, z) < R - .2) b.mover(p, x, z, { kind: 'pop', y: 0, r: .08 + d * .006, len: .02, far: 0, w, f: f + a * turns }, 1) }
  } },
  gears: { name: 'The gears', make(b) {
    const { d } = b, v = b.pick([-1, 1]) * b.r(1.1, 1.4 + d * .2); start(b); let q = b.maybe(.5) ? 1 : -1
    b.line(.35, { w: Math.min(b.w, 1) })
    for (let i = 0; i < 2 + (d > 1); i++, q = -q) { const p = b.disc(b.r(.95, 1.15)); b.table(p, 0, 0, p.R - .16, i % 2 ? -v : v); if (d > 1) for (let j = 0; j < 3; j++) b.post(p, Math.cos(j / 3 * TAU + 1) * p.R * .55, Math.sin(j / 3 * TAU + 1) * p.R * .55, .06); b.leave(p, q * b.r(.3, .9), Math.min(b.w, 1)); b.line(.35, { w: Math.min(b.w, 1) }) }
    b.green()
  } },
  lift: { name: 'The lift', make(b) {
    const { d } = b; start(b, b.r(1.7, 2.1)); elevator(b, b.r(.6, .85)); const y = b.at.y
    if (d > 1) { const from = { ...b.at }; b.arc(b.r(1, 1.3), b.side(80) * b.r(60, 90), { bare: true, thin: true, w: [1, .9, .75, .62][d] }); water(b, from, .8) } else b.line(.7)
    // Down again: over the edge, by the spiral, or not at all.
    const how = b.pick(['edge', 'edge', 'spiral', 'stay']); if (how === 'spiral') helix(b, b.pick([360, 450])); else if (how === 'edge') { open(b); b.last = null; b.at.y = Math.max(0, y - .6); over(b, 1.4, { w: b.w + .5 }) }
    b.shift(-Math.min(b.at.y, 0)); b.green()
  } },
  deck: { name: 'The ship', make(b) {
    const { d } = b, X = b.r(1.9, 2.3), W = b.r(.85, 1) + (b.style === 'broad' ? .15 : 0); start(b, b.r(1.1, 1.4)); const from = { ...b.at }; b.line(.55, { w: Math.min(b.w, .95), bare: d > 0, thin: true }); water(b, from, .8)
    // It lies in the water, and rolls from side to side.
    const p = b.shape([[-X, -W * .8], [-X * .5, -W], [X * .3, -W * .97], [X * .72, -W * .62], [X, -.1], [X, .1], [X * .72, W * .62], [X * .3, W * .97], [-X * .5, W], [-X, W * .8]], [], { thin: true, move: { tip: .05 + d * .017, w: .85 + d * .1, f: b.r(0, TAU) } })
    b.cup(p, p.mid + X * b.r(.55, .7), 0); b.hole.deco.push({ kind: 'hull', p: b.hole.patches.indexOf(p) })
    b.post(p, p.mid - X * .15, 0, .09); b.hole.deco.push({ kind: 'rig', p: b.hole.patches.indexOf(p), s: p.mid - X * .15, t: 0 })
    b.strew(p, 1 + d, .75, (s, t) => { if (b.maybe(.55)) b.block(p, s, t, b.r(.2, .32), b.r(.2, .32), .2, 'crate'); else if (d && b.maybe(.5)) b.drop(p, s, t, .15); else b.post(p, s, t, .09) }, .3)
    // A weight on a rope right before the cup. The bow is narrow there, so there is no
    // way around it, only a right moment. On the easy ones it is slow.
    const cup = p.local(b.hole.cup.x, b.hole.cup.z, {}); b.mover(p, cup.s - .36, 0, { kind: 'swing', y: 1.05, r: .15, len: .88, far: .62, w: 1.25 + d * .22, f: b.r(0, TAU) }, 1)
    if (d > 1) for (const e of [-1, 1]) if (d > 2 || e > 0) b.hatch(p, { s: p.mid - X * .05, t: e * W * .985 }, .9 + d * .1)
  } },
  raft: { name: 'The ferry', make(b) { start(b, b.r(1.6, 2.1)); shuttle(b); if (b.d) { if (b.maybe(.6)) b.arc(b.r(1, 1.3), b.side(70) * b.r(40, 80)); shuttle(b) } b.green() } },
  pier: { name: 'Three bridges', make(b) {
    const { d } = b, L = b.r(3.7, 4.3), G = b.r(.8, 1.15), w = Math.min(b.w, 1.15), A = b.line(L, { w, flat: true }), at = [.85, L * .52, L - .5], wide = [[.42, .6, .85], [.34, .5, .75], [.28, .42, .66], [.24, .36, .6]][d], q = b.maybe(.5) ? 1 : -1; b.tee(A)
    // The first one is the shortest way and the narrowest one, the last one is wide.
    const m = A.world(L / 2, q * b.m * (w / 2 + G / 2)); b.pool(m[0], m[1], A.a, L, G + .2)
    const [x, z] = A.world(0, q * b.m * (w + G)), B = b.add({ kind: 'line', x, z, a: A.a, L, w, keys: [[0, 0], [L, 0]] })
    at.forEach((s, i) => { const v = wide[i]; b.branch(A, s, q, v); const p = b.off(G, { bare: true, thin: true }); p.opens[1].push(all); B.opens[q * b.m > 0 ? 'r' : 'l'].push([s - v / 2, s + v / 2]); if (i === 1 && d) { p.timed = { w: .95 + d * .14, f: b.r(0, TAU) } } })
    b.last = B; b.cup(B, b.r(.42, .6), b.r(-.15, .15)); if (d) b.dress(B, 1.4, L - .9, 1, ['mill', 'pit', 'swing', 'boost', 'wind']); if (d > 1) b.dress(A, 1.3, L * .45, .8, ['mill', 'pit', 'swing', 'boost', 'wind'])
    if (d > 0) b.open(B, q, L * .3, L * .7)
  } },
  barrels: { name: 'The barrels', make(b) {
    const { d } = b, n = 3 + (d > 1), W = b.w + .55, L = n * .8 + .7, H = L * b.r(.08, .13); start(b, b.r(1.5, 1.9)); const p = b.line(L, { w: W, keys: [[0, 0], [.2, 0], [L - .3, H], [L, H]] }), f = b.r(0, 3)
    for (let i = 0; i < n; i++) b.mover(p, .65 + i * .8, 0, { kind: 'slide', y: .09, r: .085, len: W * [.13, .15, .17, .19][d], far: W * [.34, .33, .31, .29][d], w: (1.2 + d * .14) * (i % 2 ? 1 : -1), f: (f + i * .8) % 3.1 }, 1)
    b.green()
  } },
  gatehouse: { name: 'The keep', make(b) {
    const { d } = b; start(b, b.r(1.6, 2)); const from = { ...b.at }, w = Math.min(b.w, [1.1, .95, .8, .7][d]), p = b.line(1.15, { w, bare: true, thin: true }); if (d) p.timed = { w: .9 + d * .13, f: b.r(0, TAU) }; water(b, from, 1.8)
    const R = b.r(1.4, 1.55), q = b.shape(box(R, R)), k = b.r(.6, .7), o = clamp(b.level.gate * 1.3, .3, .6), side = d ? b.pick([1, -1, 1, -1, 2]) : b.pick([0, 1, -1])
    // A small house within the walls, with a door that is seldom in front.
    for (let i = 0; i < 4; i++) { const g = i * Math.PI / 2, c = Math.round(Math.cos(g)), n = Math.round(Math.sin(g)), at = v => [q.mid + c * k - n * v, n * k + c * v], gap = i === (2 + side + 4) % 4 || !d && i === 2; if (gap) { b.bar(q, ...at(-k), ...at(-o / 2), .22); b.bar(q, ...at(o / 2), ...at(k), .22) } else b.bar(q, ...at(-k), ...at(k), .22) }
    b.cup(q, q.mid, 0); if (d) b.lay(q, 1 + d, .6, (s, t) => { if (Math.max(Math.abs(s - q.mid), Math.abs(t)) > k + .2) b.post(q, s, t, .09) }, .22)
    for (const u of [-1, 1]) for (const v of [-1, 1]) b.hole.deco.push({ kind: 'turret', p: b.hole.patches.indexOf(q), s: q.mid + u * (R + .1), t: v * (R + .1) })
  } },
  chess: { name: 'The chessboard', make(b) {
    const { d } = b, n = 6, c = b.r(.44, .5), R = n * c / 2; start(b); const p = b.shape(box(R, R)); b.far(p, .3, .6); b.hole.deco.push({ kind: 'board', p: b.hole.patches.indexOf(p), n, c })
    const l = {}; p.local(b.hole.cup.x, b.hole.cup.z, l); const at = i => (i + .5 - n / 2) * c
    for (let i = 1; i < n; i++) for (let j = 0; j < n; j++) { const s = p.mid + at(i), t = at(j); if (b.maybe(.17 + d * .035) && Math.hypot(s - l.s, t - l.t) > .34) { b.post(p, s, t, .1); b.hole.deco.push({ kind: 'piece', p: b.hole.patches.indexOf(p), s, t, dark: (i + j) % 2 > 0, how: b.rnd() * 3 | 0 }) } }
    // Some of them take their turn all the time.
    for (let i = 0; i < d; i++) b.mover(p, p.mid + at(1 + (i * 2 + 1) % (n - 1)) + c / 2, 0, { kind: 'walk', y: .1, r: .09, len: 0, far: R - .16, flat: 0, w: 1.1 + d * .1 })
  } },
  wells: { name: 'Black holes', make(b) {
    const { d } = b; start(b); const p = b.shape(outline(b, b.r(1.95, 2.2))); b.far(p, .36, 1 - d * .28)
    // At least one, closer to the edge if there is no room otherwise.
    const one = (s, t, i) => i % 3 === 2 ? b.zone(p, 'well', s, t, .5, .5, { v: -3 }) : hole(b, p, s, t)
    if (!b.strew(p, 1 + (d > 0) + (d > 1) + (d > 2) + b.x, .98, one, .42)) for (let i = 0; i < 4 && !b.strew(p, 1, .7, one, .3 - i * .05); i++);
  } },
  portals: { name: 'The portals', make(b) {
    const { d } = b; b.shift(.8); b.at.y = .8; start(b); const p = b.shape(outline(b, b.r(1.35, 1.55), 'hex')), a = p.a, far = b.r(3.6, 4.4)
    b.at = { x: p.x + Math.cos(a) * far, z: p.z + Math.sin(a) * far, a, y: 0 }; b.last = null; const q = b.shape(outline(b, b.r(1.5, 1.75)), [], { enter: .5, apart: true }), g = b.r(-.5, .5), s = q.mid + Math.cos(g) * .5, t = Math.sin(g) * .8; b.cup(q, s, t)
    // Three of them. The smallest one leads right to the cup.
    const to = (u, v, e, way, r, color, sp = 1.5) => { const [x, z] = q.world(u, v); b.gate(p, e[0], e[1], 'portal', [x, q.h(u, v) + BALL, z], q.a + way, { r, v: sp, color }); b.hole.deco.push({ kind: 'portal', x, z, y: 0, a: q.a + way, color }) }
    to(s - .75, t, [p.mid + b.r(.5, .7), 0], 0, b.level.cup * [1.15, 1.05, .98, .95][d], '#ff5c5c', 1.75)
    const e = b.r(.62, .75); to(q.mid - .9, .55, [p.mid + .15, e], b.r(-.5, .3), .19, '#38a0ff'); to(q.mid - .9, -.55, [p.mid + .15, -e], b.r(-.3, .5), .19, '#38a0ff')
    if (d) p.bumps.push({ s: p.mid + .55, t: 0, rs: .42, rt: .42, h: .03 + d * .02, p: .5 }); for (const o of b.hole.pipes.slice(-3)) o.y = p.h(...Object.values(p.local(o.x, o.z, {}))); if (d > 1) b.strew(q, d, .55, (u, v) => b.post(q, u, v, .06)); if (d > 1) for (const v of [-1, 1]) b.post(p, p.mid + .1, v * .22, .06)
  } },
  moons: { name: 'The moons', make(b) {
    const { d } = b, n = 1 + (d > 0) + (d > 2); start(b, b.r(1.4, 1.8)); let q = b.maybe(.5) ? 1 : -1
    // Small as they are, one flies far there.
    for (let i = 0; i < n; i++, q = -q) {
      const { y } = b.at, r = b.line(.8, { to: y + b.r(.12, .17), how: 'k', w: Math.min(1, b.w) }); r.opens[1].push(all); const gap = b.r(.55, .75) + d * .07, { x, z, a } = b.at; b.pool(x + Math.cos(a) * gap / 2, z + Math.sin(a) * gap / 2, a, gap, 1.3)
      const g = q * b.r(.2, .75); go(b, gap); b.at.y = y - b.r(0, .1); b.last = null; const Y = b.at.y, R = b.r(.95, 1.15), p = b.shape(round(() => R, 40), i < n - 1 ? [[g, Math.min(1, b.w)]] : [], { enter: 1.2, apart: 'open', high: d > 1 && b.maybe(.5) ? -.012 : undefined })
      b.hole.hops.push({ a: [x, y + .14, z], b: [x + Math.cos(a) * (gap + .3), Y, z + Math.sin(a) * (gap + .3)] }); b.zone(p, 'rough', p.mid - .1, 0, .5, .45)
      if (i < n - 1) b.door(p); else b.cup(p, p.mid + R * .5, b.r(-.3, .3))
    }
  } },
  creek: { name: 'The creek', make(b) {
    const { d } = b, n = 2 + (d > 1), L = n * .95 + 1.3, W = b.r(1.95, 2.2), q = b.maybe(.5) ? 1 : -1, r = b.r(.3, .36); start(b, b.r(1.2, 1.5)); const p = b.line(L, { w: W, flat: true }), e = W / 2 - r * 2
    // Through the gaps on the bank, or up the water past all the walls. But it runs towards
    // the ball, so a weak stroke comes back.
    b.zone(p, 'belt', L / 2, q * (W / 2 - r), L / 2, r, { box: true, a: Math.PI, v: .7 + d * .1, water: true }); if (d > 2) p.opens[1].push(q > 0 ? [e, W / 2] : [-W / 2, -e])
    const o = [.55, .44, .36, .3][d]; for (let i = 0; i < n; i++) { const s = .7 + i * .95, k = b.r(-W / 2 + .1, e - o - .1); b.bar(p, s, -q * W / 2, s, q * k); b.bar(p, s, q * (k + o), s, q * (e - .03)) }
    b.cup(p, L - b.r(.35, .5), -q * b.r(.05, .55)); b.last = null
  } },
  trapdoors: { name: 'The trapdoors', make(b) {
    const { d } = b, n = 2 + (d > 0) + (d > 1) + b.x, W = [1.5, 1.35, 1.2, 1.05][d], l = b.r(.7, .8); start(b, b.r(1.6, 1.9)); const from = { ...b.at }, w = .7 + d * .09, f = b.r(0, TAU); open(b)
    // Two in each row. While the one is up the other one mostly lies.
    for (let i = 0; i < n; i++) { for (const e of [-1, 1]) { const at = { ...b.at }; go(b, 0, e * W / 4); b.last = null; const p = b.line(l, { w: W / 2, bare: true, thin: true, flat: true }); p.opens[0].push(all); p.opens[1].push(all); p.timed = { w, f: f + i * 1.1 + (e > 0 ? Math.PI : 0) }; b.at = at } go(b, l) }
    water(b, from, 1.6); over(b, .5); b.green({ R: b.r(1.1, 1.3) })
  } },
  snail: { name: 'The snail shell', make(b) {
    const { d } = b, R = b.r(1.7, 1.9), turns = [1.1, 1.3, 1.5, 1.6][d], r = .42, q = b.maybe(.5) ? 1 : -1; b.w = Math.min(b.w, .95); start(b, b.r(1.3, 1.7)); const p = b.disc(R), n = Math.round(turns * 18), w = Math.asin(b.w / 2 / R) + .06
    // One wall that winds from beside the door to the middle, with a crack on the way.
    const at = i => { const a = Math.PI + q * (w - i / n * turns * TAU) * -1, k = lerp(R, r, (i / n) ** .85); return [Math.cos(a) * k, Math.sin(a) * k] }, crack = d < 3 ? Math.round(n * b.r(.22, .42)) : -9
    for (let i = 0; i < n; i++) if (Math.abs(i - crack) > (d < 2 ? 1 : 0)) b.bar(p, ...at(i), ...at(i + 1))
    b.cup(p, 0, 0); if (d > 1) p.bumps.push({ s: 0, t: 0, rs: .4, rt: .4, h: .035, p: .5 })
  } },
  mirrors: { name: 'The mirrors', make(b) {
    const { d } = b, n = 2 + (d > 0) + (d > 2) + b.x; b.w = Math.max(.8, Math.min(b.w, 1)); start(b, b.r(1.2, 1.7)); let q = b.maybe(.5) ? 1 : -1
    // With the right speed one stroke goes around all corners.
    for (let i = 0; i < n; i++, q = -q) { b.corner(q, 'cut'); const l = b.line(b.r(.6, 1.1)); if (d > 1 && i === 1) b.post(l, l.L / 2, 0, .07); if (d && i === n - 2) b.open(l, -q, .15, l.L - .1) }
    b.green()
  } },
  pendulums: { name: 'The pendulums', make(b) {
    const { d } = b, n = 2 + d, g = .62, w = [1.1, .95, .8, .7][d], f = b.r(0, TAU), lag = b.pick([.7, 1.05, Math.PI]); start(b, b.r(1.4, 1.8)); const from = { ...b.at }, p = b.line(n * g + .5, { w, bare: d > 0, thin: d > 0 })
    for (let i = 0; i < n; i++) b.mover(p, .5 + i * g, 0, { kind: 'swing', y: 1.05, r: .12, len: .9, far: .7, w: 1.7 + d * .14, f: f + i * lag }, 1)
    if (d) { p.opens[1].push(all); water(b, from, 1.2) } b.green()
  } },
  vents: { name: 'The vents', make(b) {
    const { d } = b, n = 3 + (d > 0) + (d > 2), W = b.w + .7, w = 1.1 + d * .12, f = b.r(0, TAU); start(b); const p = b.line(n * .72 + .6, { w: W })
    // What blows throws the ball up and over whatever comes next.
    for (let i = 0; i < n; i++) { const k = 2 + i % 2; for (let j = 0; j < k; j++) b.zone(p, 'spring', .6 + i * .72, (j + .5 - k / 2) * W / k, .2, .2, { v: 1.7 + d * .15, pulse: { w, f: f + i * 1.4 + j * 2.1 } }) }
    if (d) for (let i = 1; i < n; i += 2) { const s = .24 + i * .72, o = Math.max(.55, b.level.gate * 2), t = b.r(-W / 2 + o, W / 2 - o); b.bar(p, s, -W / 2, s, t - o / 2); b.bar(p, s, t + o / 2, s, W / 2) }
    if (d > 1) b.open(p, b.pick([-1, 1]), .5, p.L - .3); b.green()
  } },
  orchard: { name: 'The orchard', make(b) {
    const { d } = b; start(b); const p = b.shape(b.maybe(.5) ? outline(b, b.r(1.9, 2.2)) : box(b.r(1.9, 2.2), b.r(1.3, 1.6), .3)); b.far(p, .42, 1 - d * .28); if (d > 1) hills(b, p, 3, .16); b.cupAt(p)
    // In rows, as one plants them, each row before the gaps of the last, and no tree quite in line.
    const g = [.66, .6, .55, .51][d], room = b.room(p, g * .8, .2), plant = (s, t) => { b.post(p, s, t, .065); b.hole.deco.push({ kind: 'trunk', p: b.hole.patches.indexOf(p), s, t, h: b.r(.62, .8), r: b.r(.17, .24) }) }
    for (let i = 0, s = .45; s < p.L - .3; i++, s += g * .95) for (let k = -4; k <= 4; k++) { const u = s + b.r(-.05, .05), v = (k + i % 2 / 2) * g * 1.15 + b.r(-.06, .06); if (room(u, v)) plant(u, v) }
  } },
  doors: { name: 'The revolving doors', make(b) {
    const { d } = b, n = 1 + (d > 0) + (d > 2), W = Math.max(1.3, b.w), o = .5; start(b, b.r(1.2, 1.6)); const p = b.line(n * 1.25 + .35, { w: W, flat: true }); let v = b.pick([-1, 1])
    // Each turns in a doorway that is just as wide.
    for (let i = 0; i < n; i++, v = -v) { const s = .75 + i * 1.25, t = i || d > 1 ? b.r(-1, 1) * (W / 2 - o - .02) : 0; for (const e of [-1, 1]) b.bar(p, s, e * W / 2, s, t + e * o, .2); b.mover(p, s, t, { kind: 'spin', y: .08, r: .035, arms: 3 + (d > 1), len: o - .08, w: v * (.75 + d * .12) }, 1) }
    b.green()
  } },
  // ---- centrepieces
  seesaw: { name: 'The seesaw', make(b) {
    // One gets on while this end is down, and then it is a ramp up or down.
    const { d } = b, W = [1, .9, .8, .7][d], L = b.r(2, 2.4); start(b); const from = { ...b.at }; open(b); go(b, .03); b.last = null
    const p = b.line(L, { w: W, bare: true, thin: true, flat: true }); p.opens[0].push(all); p.opens[1].push(all); p.move = { nod: .085 + d * .012, w: .75 + d * .1, f: b.r(0, TAU) }; p.box()
    b.hole.deco.push({ kind: 'pivot', p: b.hole.patches.indexOf(p), s: L / 2, t: 0, w: W }); water(b, from, 1.4); go(b, .03); over(b, .55); b.green()
  } },
  igloo: { name: 'The igloo', make(b) {
    // The cup is inside, and there is one door, or two.
    const { d } = b, R = b.r(1.65, 1.85), r = .72, o = [.36, .3, .25, .21][d], g = [0, .7, 1.5, 2.2][d] * b.pick([-1, 1]) + b.r(-.3, .3), doors = d < 2 ? [Math.PI + g] : [Math.PI + g, g * .6]; start(b); const p = b.disc(R), n = 28
    for (let i = 0; i < n; i++) { const a = i / n * TAU, e = (i + 1) / n * TAU, m = (a + e) / 2; if (doors.every(k => Math.abs(Math.atan2(Math.sin(m - k), Math.cos(m - k))) > Math.asin(Math.min(1, o / r)))) b.bar(p, Math.cos(a) * r, Math.sin(a) * r, Math.cos(e) * r, Math.sin(e) * r, .2) }
    b.cup(p, b.r(-.15, .15), b.r(-.15, .15)); b.hole.deco.push({ kind: 'dome', p: b.hole.patches.indexOf(p), s: 0, t: 0, r, doors, o })
    if (d) b.lay(p, 1 + d, .6, (s, t) => { if (Math.hypot(s, t) > r + .35) b.post(p, s, t, .1) }, .3)
  } },
  beacon: { name: 'The lighthouse', make(b) {
    // The tower is in the way, and its beam sweeps around it.
    const { d } = b, R = b.r(1.6, 1.8), g = b.r(-.5, .5); start(b); const p = b.disc(R), v = (.62 + d * .13) * b.pick([-1, 1]); b.post(p, 0, 0, .34); b.hole.deco.push({ kind: 'beacon', p: b.hole.patches.indexOf(p), s: 0, t: 0, r: .34 })
    b.cup(p, Math.cos(g) * (R - .42), Math.sin(g) * (R - .42)); b.mover(p, 0, 0, { kind: 'spin', y: .08, r: .04, arms: 1 + (d > 1), len: R - [.62, .5, .42, .36][d], w: v }, 1)
    if (d > 0) p.opens.o.push([b.pick([-1, 1]) * b.r(1.2, 1.6), .25 + d * .1])
  } },
  moat: { name: 'The keep', make(b) {
    // An island in a moat, with a drawbridge in front and another one behind.
    const { d } = b, R = b.r(1.95, 2.1), r = R - [.7, .62, .55, .5][d], k = .46, i = b.hole.patches.length + 1; start(b); const p = b.disc(R); b.drop(p, 0, 0, r)
    const at = { ...b.at }, w = [.92, .8, .68, .56][d], f = b.r(0, TAU), v = .55 + d * .14, turn = d > 1 ? b.pick([-1, 1]) * b.r(.5, 1.1) : 0
    const lay = (a, s0, L, o) => { b.at = { x: p.x + Math.cos(a) * s0, z: p.z + Math.sin(a) * s0, a, y: p.keys[0][1] }; b.last = null; const q = b.line(L, { bare: true, thin: true, flat: true, ...o }); q.opens[0].push(all); q.opens[1].push(all); q.link = [i]; return q }
    const mid = lay(p.a + turn, -k, k * 2, { w: k * 2 }), id = b.hole.patches.indexOf(mid)
    for (const e of [0, 1]) { const q = lay(p.a + turn + e * Math.PI, -r - .03, r - k + .04, { w }); q.link = [i, id]; if (d || e) q.timed = { w: v, f: f + e * Math.PI } }
    b.at = at; b.last = p; b.cup(mid, k + b.r(-.12, .12), b.r(-.12, .12))
  } },
  orrery: { name: 'The planets', make(b) {
    // They go around the sun in the middle, each on its own way.
    const { d } = b, R = b.r(1.8, 2), n = 2 + (d > 1), g = b.r(-.7, .7); start(b); const p = b.disc(R), v = b.pick([-1, 1]); b.post(p, 0, 0, .2, 1.5)
    for (let i = 0; i < n; i++) { const r = lerp(.55, R - .5, n < 2 ? 0 : i / (n - 1)); for (let j = 0; j < 1 + (i > 0 && d > 0) + (i > 1); j++) b.mover(p, 0, 0, { kind: 'walk', y: .1, r: .08 + i * .012, len: 0, far: r, flat: 1, w: v * (1.15 - i * .3) * (.8 + d * .12), f: i * 2 + j * TAU / (1 + (i > 0 && d > 0) + (i > 1)) }, 1) }
    b.cup(p, Math.cos(g) * (R - .27), Math.sin(g) * (R - .27)); if (d > 1) p.opens.o.push([(g > 0 ? -1 : 1) * b.r(1.1, 1.6), .3])
  } },
  flows: { name: 'The lava stream', make(b) {
    // It comes down the middle of a winding way, and takes the ball back with it. So one rolls
    // along the still banks, or across it hard enough to get to the other one.
    const { d } = b, W = b.r(1.75, 1.9), k = [.17, .2, .23, .26][d], v = .7 + d * .2; let q = b.maybe(.5) ? 1 : -1; b.w = W; start(b, 1.2)
    for (let i = 0; i < 2; i++, q = -q) {
      const p = b.arc(b.r(1.45, 1.65), q * b.r(62, 80), { w: W }), n = Math.round(p.L / .5), a = i ? 0 : .35, e = i ? .25 : 0, l = (p.L - a - e) / n
      for (let j = 0; j < n; j++) b.zone(p, 'belt', a + (j + .5) * l, 0, l / 2 + .004, W * k, { box: true, a: Math.PI, v, water: true })
      if (d > 1) b.open(p, q, p.L * .25, p.L * .75)
    }
    b.green({ R: 1.2 })
  } },
  quarry: { name: 'The quarry', make(b) {
    // Down in steps, and the cup may be on any of them.
    const { d } = b, R = b.r(1.7, 1.9), n = d === 1 ? 3 : 2, h = .1 + d * .02; b.shift(n * h); b.at.y = n * h; start(b); const p = b.disc(R)
    for (let i = 0; i < n; i++) { const r = R - .35 - i * (R - .7) / n; p.bumps.push({ s: 0, t: 0, rs: r, rt: r, h: -h, p: 1 - .17 / r }) }
    const low = R - .35 - (n - 1) * (R - .7) / n, a = b.r(.5, 1.5) * (b.maybe(.5) ? 1 : -1), k = d < 2 ? low - .42 : R - .435 - (R - .7) / 4; b.cup(p, Math.cos(a) * k, Math.sin(a) * k); if (d) b.lay(p, 1 + d, .6, (s, t) => b.post(p, s, t, .09), .35)
  } },
  // Plain ones: one floor, one thought.
  gates: { name: 'The two gates', make(b) {
    // The floor leans, so the way through both of them is a curve.
    const { d } = b, W = b.w + .6, L = b.r(2.7, 3.1), q = b.maybe(.5) ? 1 : -1, o = [.62, .52, .43, .36][d]; start(b, b.r(1.2, 1.5)); const p = b.line(L, { w: W, flat: true }); p.bumps.push({ s: L * .5, t: q * W / 2, rs: L * .48, rt: W * 1.02, h: b.r(.13, .17) + d * .02 })
    for (const [s, t] of [[L * .3, q * b.r(.02, .14) * W], [L * .68, q * b.r(-.06, .1) * W]]) { b.bar(p, s, -W / 2, s, t - o / 2); b.bar(p, s, t + o / 2, s, W / 2) }
    b.green()
  } },
  boxes: { name: 'The boxes', make(b) {
    // Over them with speed, or around them with care.
    const { d } = b, n = 2 + (d > 1), W = b.w + .5, L = n * .95 + .7; start(b); const p = b.line(L, { w: W, flat: true }); let q = b.maybe(.5) ? 1 : -1
    for (let i = 0; i < n; i++, q = -q) p.bumps.push({ s: .75 + i * .95, t: q * W * (.1 + d * .02), rs: .38, rt: W * .42, h: .12 + d * .022, p: .55 })
    if (d > 1) b.open(p, b.pick([-1, 1]), L * .35, L * .65); b.green()
  } },
  middle: { name: 'Halfway down', make(b) {
    // The cup is on a landing, and too much goes on down to the next floor.
    const { d } = b, W = b.w + .4, h = .22 + d * .05, y = h * 2, t = b.r(-.28, .28) * W; b.shift(y); b.at.y = y; start(b); const L = 3.6 + b.r(0, .3), p = b.line(L, { w: W, keys: [[0, y], [.35, y], [1.25, h], [2, h], [2.7, 0], [L, 0]] })
    b.cup(p, 1.66, t); if (d) b.post(p, 1.3, t + b.r(-.06, .06), .07 + d * .01); if (d > 1) p.opens[1].push([-W * .3, W * .3])
  } },
  dish: { name: 'The dish', make(b) {
    // The end is a curve that sends whatever comes straight to one point, as in a dish for
    // signals, and there is the cup. A board keeps one from it the other way.
    const { d } = b, Z = b.r(.95, 1.1), f = b.r(.5, .58), X = b.r(1.15, 1.35), end = t => X - t * t / (4 * f), n = 14, far = Array.from({ length: n + 1 }, (_, i) => { const t = -Z + i / n * 2 * Z; return [end(t), t] })
    start(b); const p = b.shape([[-X, -Z], ...far, [-X, Z]]), s = p.mid + X - f, k = [.24, .32, .4, .46][d]; b.cup(p, s, 0); b.bar(p, s - .24, -k, s - .24, k)
  } },
  keep: { name: 'The keep', make(b) {
    // Walls around the cup on three sides. The door is at the back, so off the end wall.
    const { d } = b, W = b.r(1.8, 2.1), L = b.r(2.7, 3), e = [.36, .33, .3, .27][d], t = b.r(-.14, .14) * W, s = L - .62 - e; start(b); const p = b.line(L, { w: W, flat: true }); b.cup(p, s, t)
    b.bar(p, s - e, t - e, s - e, t + e, .2); for (const q of [-1, 1]) b.bar(p, s - e, t + q * e, s + e * .9, t + q * e, .2); if (d > 2) b.bar(p, s + e * .9, t - e, s + e * .9, t - e * .35, .2)
  } },
  breakwater: { name: 'The breakwater', make(b) {
    // Two boards like an arrow towards the ball, and the cup in their lee: off a side wall.
    const { d } = b, W = b.r(1.8, 2), L = b.r(2.7, 3), t = b.r(-.08, .08) * W, k = W * [.2, .24, .27, .29][d], s = L - b.r(1.25, 1.4); start(b); const p = b.line(L, { w: W, flat: true })
    for (const q of [-1, 1]) b.bar(p, s, t, s + k * 1.1, t + q * k); b.cup(p, s + k * 1.1 + b.r(.02, .1), t); if (d > 1) p.opens[1].push([t - .3, t + .3])
  } },
  slash: { name: 'The slash', make(b) {
    // One long slanting wall. It sends the ball to the gap at its end, and the cup is back behind it.
    const { d } = b, W = b.r(1.6, 1.85), L = b.r(3, 3.3), q = b.maybe(.5) ? 1 : -1, o = [.5, .42, .36, .31][d], s = .75; start(b); const p = b.line(L, { w: W, flat: true }), u = s + b.r(1, 1.2)
    b.bar(p, s, -q * W / 2, u, q * (W / 2 - o)); b.cup(p, s + b.r(.95, 1.15), -q * W * b.r(.24, .32)); if (d > 1) p.opens[1].push(q > 0 ? [0, W * .36] : [-W * .36, 0])
  } },
  mitten: { name: 'The mitten', make(b) {
    // One comes in at the cuff, and the cup is in the thumb. The other side or the fingertips send the ball there.
    const { d } = b, q = b.maybe(.5) ? 1 : -1, k = b.r(.96, 1.08), Z = b.r(.68, .76), r = [.34, .31, .29, .27][d], g = b.r(46, 56) * RAD, c = Math.cos(g), n = Math.sin(g), C = [.42, Z + .6]
    // A line along the thumb, e: on which side of it, and where it meets the hand.
    const edge = e => { const p = [C[0] - n * r * e, C[1] + c * r * e], l = (p[1] - Z) / n; return [p[0] - c * l, Z] }, arc = (x, y, R, a, z, m) => Array.from({ length: m + 1 }, (_, i) => { const u = lerp(a, z, i / m); return [x + Math.cos(u) * R, y + Math.sin(u) * R] })
    start(b); const p = b.shape([[-1.3, -.5], [-.95, -.5], [-.7, -Z], ...arc(.75, 0, Z, -Math.PI / 2, Math.PI / 2, 12), edge(-1), ...arc(...C, r, g - Math.PI / 2, g + Math.PI / 2, 8), edge(1), [-.7, Z], [-.95, .5], [-1.3, .5]].map(([s, t]) => [s * k, t * k * q]))
    b.cup(p, p.mid + C[0] * k, b.t(C[1] * k * q)); if (d) b.post(p, p.mid + b.r(.45, .7) * k, b.t(-q * b.r(0, .25)), .07 + d * .01)
  } },
  boot: { name: 'The boot', make(b) {
    // Down the leg of a boot, and the cup is in its toe. Off the sole or the back of the leg.
    const { d } = b, q = b.maybe(.5) ? 1 : -1, k = b.r(.98, 1.1), w = .5, T = b.r(1.7, 1.95), h = [.72, .66, .6, .55][d]; start(b)
    const p = b.shape([[-1.4, -w], [.45, -w], [.8, -w - .14], [1.35, -w - .18], [1.35, -.18], [1.22, -.1], [1.22, .22], [1.35, .46], [1.35, T - .5], [1.2, T - .12], [1, T], [.86, T - .12], [1.35 - h, T - .75], [.5, w + .1], [.3, w], [-1.4, w]].map(([s, t]) => [s * k, t * k * q]))
    b.cup(p, p.mid + 1.03 * k, b.t((T - .42) * k * q)); if (d > 1) b.post(p, p.mid + .95 * k, b.t(.3 * k * q), .07 + d * .01)
  } },
  plough: { name: 'The snow plough', make(b) {
    // It stands in the way with its point to the ball, and the cup is right behind it. So along
    // a side, and the cut corner sends the ball across behind it.
    const { d } = b, X = b.r(1.4, 1.5), Z = b.r(.95, 1.02), c = b.r(.68, .76), k = [.42, .48, .54, .6][d], e = X - c * .64; start(b)
    const p = b.shape([[-X, -Z], [X - c, -Z], [X, c - Z], [X, Z - c], [X - c, Z], [-X, Z]]), m = p.mid, back = e - .32 + d * .02
    for (const q of [-1, 1]) { b.bar(p, m + back - .75, 0, m + back - .12, q * k); b.bar(p, m + back - .12, q * k, m + back, q * k) }
    b.cup(p, m + e + b.r(-.02, .04), b.r(-.1, .1)); if (d > 1) b.post(p, m + b.r(-.75, -.55), b.pick([-1, 1]) * Z * .62, .07)
  } },
  spiral: { name: 'The spiral', make(b) {
    // One comes in at the edge of a hollow, not in the middle. So the ball goes around along the wall, and further in
    // with each turn. How hard it was says where it ends.
    const { d } = b, R = b.r(1.32, 1.45), w = b.w = b.r(.72, .8), q = b.maybe(.5) ? 1 : -1, c = R - w / 2, X = R + .25, g = Math.asin((w / 2 - c) / R), n = 40; start(b)
    const p = b.shape([[-X, -w / 2], ...Array.from({ length: n + 1 }, (_, i) => { const a = -Math.PI / 2 + i / n * (Math.PI * 1.5 - g); return [Math.cos(a) * R, c + Math.sin(a) * R] }), [-X, w / 2]].map(([s, t]) => [s, t * q])), a = b.r(0, TAU), k = [.3, .36, .42, .46][d]
    const C = [p.mid, b.t(c * q)], h = -.1 - d * .012
    // A ring that leans in, and a level floor inside it.
    p.bumps.push({ s: C[0], t: C[1], rs: R - .04, rt: R - .04, h, p: .5 }); b.cup(p, C[0] + Math.cos(a) * k, C[1] + Math.sin(a) * k); if (d > 1) b.post(p, C[0] - Math.cos(a) * .12, C[1] - Math.sin(a) * .12, .08)
  } },
  leaf: { name: 'The leaf', make(b) {
    // A leaf with its rib as a ridge down the middle. The cup is on one half, and one starts at the stalk.
    const { d } = b, X = b.r(1.6, 1.75), Z = b.r(.98, 1.1), n = 16, q = b.maybe(.5) ? 1 : -1, edge = i => Z * Math.sin(Math.PI * (i / n) ** .8) ** .8 + .03, l = Array.from({ length: n + 1 }, (_, i) => [-X + 2 * X * i / n, edge(i)]); start(b)
    const p = b.shape([...l.map(([s, t]) => [s, -t]), ...l.slice().reverse()]), h = .1 + d * .016
    // The rib bends a little, and the veins go off it.
    for (let i = 0; i <= 12; i++) { const u = i / 12; p.bumps.push({ s: p.mid - X * .5 + u * X * 1.25, t: -q * Math.sin(u * Math.PI) * .12, rs: .24, rt: .24, h }) }
    b.cup(p, p.mid + X * b.r(.2, .42), q * Z * b.r(.5, .58)); if (d > 1) b.post(p, p.mid - X * .1, q * Z * .5, .07)
  } },
  riverbed: { name: 'The dry riverbed', make(b) {
    // It winds through a wide field, and what rolls gently in it gets to the cup.
    const { d } = b, W = b.w + .9, L = b.r(3.2, 3.6), q = b.maybe(.5) ? 1 : -1, k = W * b.r(.2, .26), f = b.r(.85, 1.05), way = s => q * k * Math.sin(s / L * TAU * f), N = Math.ceil(L / .14); start(b); const y = b.at.y; const p = b.line(L, { w: W, flat: true }), e = L - .6
    for (let i = 0; i <= N; i++) { const s = i / N * L; if (s > .4 && s < e - .56) p.bumps.push({ s, t: way(s), rs: .34, rt: .34, h: -.078 - d * .004 }) }
    // It ends in a pan as deep as itself, and there is the cup.
    p.bumps.push({ s: e, t: way(e), rs: .68, rt: .68, h: p.h(L / 2, way(L / 2)) - y, p: .5 })
    b.cup(p, e, way(e)); if (d) b.strew(p, d, .7, (s, t) => b.post(p, s, t, b.r(.08, .11)), .25)
  } },
  snowman: { name: 'The snowman', make(b) {
    // Three balls of snow, one after the other, and leaning. From the large one to the head.
    const { d } = b, R = [b.r(.98, 1.06), b.r(.72, .78), .5], q = b.maybe(.5) ? 1 : -1, lean = b.r(16, 24) + d * 2, c = [[0, 0]]; start(b)
    for (const i of [1, 2]) { const a = q * (i < 2 ? lean : -lean * .9) * RAD, l = (R[i - 1] + R[i]) * (.9 - .012 * d); c.push([c[i - 1][0] + Math.cos(a) * l, c[i - 1][1] + Math.sin(a) * l]) }
    // Around all three: what lies in none of the others.
    const cut = i => { const [x, z] = c[i], [u, v] = c[i + 1], l = Math.hypot(u - x, v - z), a = Math.atan2(v - z, u - x), m = (l * l + R[i] ** 2 - R[i + 1] ** 2) / 2 / l; return { a, out: Math.acos(m / R[i]), in: Math.acos((l - m) / R[i + 1]) } }
    const A = cut(0), B = cut(1), on = (i, g) => [c[i][0] + Math.cos(g) * R[i], c[i][1] + Math.sin(g) * R[i]], run = (i, g, h, n) => Array.from({ length: n + 1 }, (_, j) => on(i, lerp(g, h, j / n)))
    const p = b.shape([...run(0, -Math.PI, A.a - A.out, 16), ...run(1, A.a - Math.PI + A.in, B.a - B.out, 9).slice(1), ...run(2, B.a - Math.PI + B.in, B.a + Math.PI - B.in, 18).slice(1), ...run(1, B.a + B.out, A.a + Math.PI - A.in, 9).slice(1), ...run(0, A.a + A.out, Math.PI, 16).slice(1, -1)])
    b.cup(p, p.mid + c[2][0] + .06, b.t(c[2][1])); if (d) b.post(p, p.mid + c[1][0], b.t(c[1][1]), .07 + d * .012)
  } },
  berth: { name: 'The berth', make(b) {
    // The cup lies in a berth beside the way, and across from it a slanted board sends the ball in there.
    const { d } = b, h = b.r(.58, .66), X = b.r(1.45, 1.6), D = .68, o = [.84, .74, .64, .58][d], m = X * b.r(.2, .35), q = b.maybe(.5) ? 1 : -1, k = [.42, .38, .34, .3][d]; start(b)
    const p = b.shape([[-X, -h], [X, -h], [X, h], [m + o / 2, h], [m + o / 2, h + D], [m - o / 2, h + D], [m - o / 2, h], [-X, h]].map(([s, t]) => [s, t * q])), c = p.mid + m
    b.cup(p, c, b.t(q * (h + D - .3))); b.bar(p, c - k / 2, b.t(-q * h), c + k / 2, b.t(-q * (h - k))); if (d > 1) b.post(p, c - o / 2 - .5, b.t(q * .1), .07)
  } },
  swell: { name: 'The swell', make(b) {
    // Waves that run across at a slant. Each of them takes the ball a bit to the side.
    const { d } = b, W = b.w + .6, n = 2 + (d > 1), L = n * .85 + 1.55, q = b.maybe(.5) ? 1 : -1, h = .085 + d * .014; start(b); const p = b.line(L, { w: W, flat: true })
    for (let i = 0; i < n; i++) for (let j = 0, N = Math.ceil(W / .2); j <= N; j++) { const t = (j / N - .5) * W; p.bumps.push({ s: .7 + i * .85 + q * t * .55, t, rs: .3, rt: .3, h }) }
    b.cup(p, L - .42, q * W * b.r(.12, .26)); if (d > 1) b.open(p, -q * b.m, L * .4, L * .75)
  } },
  cloister: { name: 'The cloister', make(b) {
    // A way around a closed yard. To the left or to the right, and the cut corners help.
    const { d } = b, X = b.r(1.3, 1.42), k = b.r(.56, .64), q = b.maybe(.5) ? 1 : -1; start(b); const p = b.shape(box(X, X, b.r(.4, .5)), [], { enter: Math.min(b.w, 1.2) })
    b.block(p, p.mid, 0, k * 2, k * 2, .17, 'yard'); b.cup(p, p.mid + (X + k) / 2, q * b.r(0, .45)); if (d) b.post(p, p.mid + b.r(-.3, .3), q * (X + k) / 2, .08 + d * .012); if (d > 2) b.post(p, p.mid + b.r(-.3, .3), -q * (X + k) / 2, .08)
  } },
  halls: { name: 'The two halls', make(b) {
    // Two halls that touch at a corner, and there is the doorway: one goes through it at a slant.
    const { d } = b, X = b.r(.95, 1.1), Z = b.r(.72, .82), o = [.62, .54, .47, .42][d], q = b.maybe(.5) ? 1 : -1, A = b.r(1.5, 1.7), B = b.r(1.3, 1.5); start(b)
    const p = b.shape([[-X, -Z], [X, -Z], [X, Z - o], [X + A, Z - o], [X + A, Z - o + B], [X - o, Z - o + B], [X - o, Z], [-X, Z]].map(([s, t]) => [s, t * q]))
    b.cup(p, p.mid + X + A * b.r(.4, .7), b.t(q * (Z - o + B * b.r(.35, .65)))); if (d > 1) b.post(p, p.mid + X + .22, b.t(q * (Z + .35)), .07)
  } },
  around: { name: 'Once around', make(b) {
    // A steep hill in the middle of a dish, and the cup behind it. The edge leans in, so that
    // a ball goes around the hill like a moon: to the left or to the right of it, never over it.
    const { d } = b, R = b.r(1.6, 1.72), g = b.r(-.5, .5); start(b)
    // It sinks from where the lane ends.
    const e = Math.sqrt(R * R - (b.last.w / 2 + .05) ** 2) - .03, p = b.disc(R)
    p.bumps.push({ s: 0, t: 0, rs: e, rt: e, h: -.2 - d * .02, p: .76 }, { s: 0, t: 0, rs: .68 + d * .02, rt: .68 + d * .02, h: .42 + d * .06, p: .12 })
    // All around the hill it is level, and there is the cup.
    b.cup(p, Math.cos(g) * (.9 + d * .01), Math.sin(g) * (.9 + d * .01))
  } },
  crescent: { name: 'The crescent', make(b) {
    // A moon that is wide in the middle and narrow at its ends. The wall on the outside leads around it.
    const { d } = b, R = b.r(1.6, 1.75), r = R * b.r(.62, .67), c = R * .16, low = -.42, q = b.maybe(.5) ? 1 : -1, n = 22, out = Math.asin(low / R), pts = []
    for (let i = 0; i <= n; i++) { const a = Math.PI - out + (out * 2 - Math.PI) * i / n; pts.push([Math.cos(a) * R, Math.sin(a) * R * q]) }
    const e = Math.asin((low + c) / r); for (let i = 0; i <= n; i++) { const a = e + (Math.PI - 2 * e) * i / n; pts.push([Math.cos(a) * r, (Math.sin(a) * r - c) * q]) }
    b.w = .62; start(b); const p = b.shape(pts); b.cup(p, p.mid + (Math.cos(e) * r + Math.cos(out) * R) / 2, b.t(q * (low + .27))); if (d) b.strew(p, d > 2 ? 2 : 1, .5, (s, t) => b.post(p, s, t, .08), .2)
  } },
  cape: { name: 'The cape', make(b) {
    // A wide bend around lava, without a wall on the inside. The closer one dares to go, the shorter.
    const { d } = b, W = [1.25, 1.15, 1.05, .95][d], deg = b.r(95, 130), q = b.side(deg), R = b.r(1.25, 1.4); b.w = W; start(b, 1.1); const from = { ...b.at }, p = b.arc(R, q * deg, { w: W }); b.open(p, q, .15, p.L - (d ? .1 : .5))
    b.under(from, .3); const l = b.line(b.r(1, 1.3), { w: W }); b.cup(l, l.L - .45, q * b.m * W * b.r(.05, .2))
  } },
  shelf: { name: 'The shelf', make(b) {
    // The cup lies on a shelf along one side. One has to get up there from the side, and not too hard.
    const { d } = b, W = b.r(1.85, 2), L = b.r(3, 3.3), q = b.maybe(.5) ? 1 : -1, h = .18 + d * .02; start(b); const p = b.line(L, { w: W, flat: true })
    p.bumps.push({ s: L * .62, t: q * W / 2, rs: L * .3, rt: W * .54, h, p: .74 }); b.cup(p, L * b.r(.58, .7), q * W * .33); if (d > 1) b.open(p, q * b.m, L * .5, L * .76)
  } },
  furrows: { name: 'The furrows', make(b) {
    // Long ridges side by side, like a field. The ball stays in the furrow it gets into,
    // and the cup is at the end of one at the side.
    const { d } = b, n = 3 + (d > 1) * 2, w = [.56, .52, .42, .4][d], W = n * w, L = b.r(2.9, 3.3), q = b.maybe(.5) ? 1 : -1, h = w * .27 + d * .008; start(b); const p = b.line(L, { w: W, flat: true })
    for (let i = 1; i < n; i++) p.bumps.push({ s: L * .5 - .05, t: i * w - W / 2, rs: L * .5 - .5, rt: w * .38, h, p: .1 })
    b.cup(p, L - b.r(.75, .95), q * w * (n > 3 && b.maybe(.5) ? 2 : 1)); if (d > 1) p.opens[1].push([-w * .45, w * .45])
  } },
  rim: { name: 'The rim', make(b) {
    // All of it leans towards the edge, where there is a wall only on the easy ones. Aim high.
    const { d } = b, W = b.w + .5, L = b.r(3.1, 3.6), q = b.maybe(.5) ? 1 : -1, h = .2 + d * .03; start(b); const p = b.line(L, { w: W, flat: true })
    p.bumps.push({ s: (L - .8) / 2, t: q * W / 2, rs: (L - .8) / 2, rt: W, h, p: .06 }); b.cup(p, L - b.r(.5, .65), q * W * b.r(-.1, .1)); if (d) b.open(p, -q * b.m, L * .3, L * (.52 + d * .07))
  } },
  snowbank: { name: 'The snow bank', make(b) {
    // A board before the cup and a steep bank behind it: past the board, up, and back down to the cup.
    const { d } = b, W = b.r(1.75, 2), H = .42 + d * .03, L = b.r(3.2, 3.4), k = W * [.24, .29, .33, .36][d], t = b.r(-.06, .06) * W; start(b); const p = b.line(L, { w: W, keys: [[0, 0], [L - .95, 0], [L - .1, H], [L, H]] })
    b.cup(p, L - 1.15, t); b.bar(p, L - 1.45, t - k, L - 1.45, t + k); if (d > 1) p.opens[1].push([-W * .4, W * .4])
  } },
  step: { name: 'The long step', make(b) {
    // Low on one side and high on the other, all the way. The ball starts low, the cup is up there.
    const { d } = b, W = b.r(1.7, 1.95), L = b.r(3, 3.4), q = b.maybe(.5) ? 1 : -1, h = .28 + d * .02; start(b); const p = b.line(L, { w: W, flat: true })
    p.bumps.push({ s: L * .5 + .45, t: q * W / 2, rs: L * .5 - .2, rt: W * .78, h, p: .58 }); b.cup(p, L - b.r(.85, 1.1), q * W * b.r(.24, .32))
    if (d > 1) p.opens[1].push(q > 0 ? [.1, W / 2 - .12] : [-W / 2 + .12, -.1])
  } },
  alps: { name: 'The alps', make(b) {
    // A hill one cannot see over, higher on one side, so that it turns the ball. And a hollow behind it, off to a side.
    const { d } = b, W = b.w + .3, H = b.r(.34, .4) + d * .04, y = .25; b.shift(y); b.at.y = y; const q = b.maybe(.5) ? 1 : -1; start(b, b.r(1.4, 1.8)); const l = b.line(2.15, { w: W, keys: [[0, y], [.1, y], [.8, y + H], [.95, y + H], [1.6, y], [2.15, y]] }); l.bumps.push({ s: .95, t: q * W / 2, rs: .9, rt: W * .9, h: .13 + d * .02 })
    const R = W / 2 + b.r(.4, .5), p = b.disc(R), g = q * b.r(.9, 1.7), k = b.r(.2, .28), r = Math.sqrt(R * R - W * W / 4) - .02; p.bumps.push({ s: 0, t: 0, rs: r, rt: r, h: -.23, p: .4 }); b.cup(p, Math.cos(g) * k, Math.sin(g) * k)
    if (d > 1) p.opens.o.push([b.r(-.4, .4), .5 + d * .12])
  } },
  camber: { name: 'The wrong lean', make(b) {
    // A bend that leans outwards: close along the inside, or off the outer wall if there is one.
    const { d } = b, w = b.w + .25, q = b.side(90); start(b, b.r(1.5, 1.9)); const p = b.arc(b.r(1.35, 1.6), q * b.r(95, 130), { w, bank: -(.17 + d * .025) }); if (d > 1) b.open(p, -Math.sign(q), p.L * .3, p.L * (.5 + d * .07)); b.line(.3); b.green({ s: b.r(-.1, .4) })
  } },
  redan: { name: 'The redan', make(b) {
    // As on old links: the whole green leans, and a wall guards the cup on the low side.
    // So not at the cup, but up the slope, which brings the ball there.
    const { d } = b, W = b.r(1.7, 1.95), L = b.r(2.9, 3.3), q = b.maybe(.5) ? 1 : -1, h = .24 + d * .03; start(b); const p = b.line(L, { w: W, flat: true }), k = W * [.42, .5, .56, .6][d], s = L - b.r(.6, .75)
    p.bumps.push({ s: L * .55, t: q * W / 2, rs: L * .55, rt: W * .8, h, p: .1 }); b.cup(p, s, -q * W * .32)
    b.bar(p, s - .55 - b.r(0, .1), -q * W / 2, s - .38, -q * (W / 2 - k)); if (d > 1) p.opens[1].push(q > 0 ? [-W / 2 + .1, -W * .05] : [W * .05, W / 2 - .1])
  } },
  biarritz: { name: 'The gully', make(b) {
    // A deep gully right across, and the cup soon after it: too soft rolls back into it.
    const { d } = b, W = b.w + .6, D = .13 + d * .025, n = 1 + (d > 2), y = D; b.shift(y); b.at.y = y; start(b); const keys = [[0, y], [.5, y]]; let s = .5
    for (let i = 0; i < n; i++) { keys.push([s + .5, 0], [s + .6, 0], [s + 1.1, y]); s += 1.1; if (i + 1 < n) keys.push([s += .25, y]) }
    const L = s + 1.25; keys.push([L, y]); const p = b.line(L, { w: W, keys }); b.cup(p, s + .5 - d * .05, b.r(-.3, .3) * W); if (d > 1) p.opens[1].push([-W * .35, W * .35])
  } },
  horseshoe: { name: 'The horseshoe', make(b) {
    // A low ridge around the cup, open on one side. Over it, or in by the opening off a wall.
    const { d } = b, R = b.r(1.45, 1.6), g = b.pick(d ? [1.7, -1.7, 2.3, -2.3, .7] : [1.2, -1.2]), k = .66, r = .26, h = .14 + d * .03, n = Math.round(TAU * k / r), gap = 3 - (d > 1); start(b); const p = b.disc(R), c = .12
    for (let i = 0; i < n; i++) { if (i < gap) continue; const a = Math.PI + g + (i - (gap - 1) / 2) / n * TAU; p.bumps.push({ s: c + Math.cos(a) * k, t: Math.sin(a) * k, rs: r, rt: r, h }) }
    b.cup(p, c, 0)
  } },
  offwall: { name: 'Off the wall', make(b) {
    // The cup is right behind a wall, and the only way there is off another one.
    const { d } = b, W = b.r(1.5, 1.8), L = b.r(2.3, 2.7), q = b.maybe(.5) ? 1 : -1, o = [.55, .46, .4, .34][d], s = L * b.r(.42, .5); start(b); const p = b.line(L, { w: W, flat: true })
    b.bar(p, s, -q * W / 2, s + b.r(-.12, .12), q * (W / 2 - o)); b.cup(p, s + b.r(.35, .5), -q * W * b.r(.2, .32)); if (d > 1) b.bar(p, s + .72, q * W / 2, s + .72, q * W * .12); if (d) b.post(p, s - .55, q * W * b.r(.05, .25), .08)
  } },
  swerves: { name: 'The swerves', make(b) {
    // It leans one way, then the other. Straight is never straight.
    const { d } = b, n = 2 + (d > 1), W = b.w + .55, L = n * 1.15 + .3, h = .17 + d * .025; start(b); const p = b.line(L, { w: W, flat: true }); let q = b.maybe(.5) ? 1 : -1
    for (let i = 0; i < n; i++, q = -q) { const s = .7 + i * 1.15; p.bumps.push({ s, t: q * W / 2, rs: .62, rt: W * .98, h }); if (d) b.drop(p, s + .1, -q * W * .3, .13 + d * .012) } b.green()
  } },
  pocket: { name: 'The billiards', make(b) {
    // A room with walls at a slant, and the cup around the corner of it.
    const { d } = b, q = b.maybe(.5) ? 1 : -1, X = b.r(1.3, 1.5), Z = b.r(1.2, 1.4); start(b); const p = b.shape([[-X, -Z * .45], [X * .55, -Z * .45], [X, 0], [X, Z], [-X * .1, Z], [-X * .1, Z * .45], [-X, Z * .45]].map(([s, t]) => [s, q * t])), m = p.mid
    b.cup(p, m + X * b.r(.05, .2), q * b.m * Z * .76); b.bar(p, m + X * .32, q * b.m * Z * .42, m + X * (.55 + d * .05), q * b.m * Z * .5); if (d) b.lay(p, d, .55, (s, t) => b.post(p, s, t, .08, b.maybe(.4) ? 1.2 : 0))
  } },
  funnel: { name: 'The funnel', make(b) {
    // All of it leads to the cup, or to what is behind it.
    const { d } = b, L = b.r(1.9, 2.4), W = b.r(1.8, 2.1), o = [.52, .44, .38, .34][d]; start(b, b.r(1.2, 1.6)); const p = b.line(L, { w: W, flat: true }), t = b.r(-.35, .35), s = L - .75
    for (const e of [-1, 1]) b.bar(p, .35, e * W / 2, s, t + e * o / 2); b.cup(p, s + (d > 1 ? .4 : -.12), t); if (d > 1) p.opens[1].push([t - .3, t + .3])
  } },
  bullseye: { name: 'The bullseye', make(b) {
    const { d } = b, R = b.r(1.5, 1.75); start(b); const p = b.disc(R), n = 1 + (d > 0) + (d > 2); b.cup(p, 0, 0)
    // Low ridges all around. Enough to get over them, but not more.
    for (let i = 0; i < n; i++) { const r = R - .3 - i * .42; p.bumps.push({ s: 0, t: 0, rs: r, rt: r, h: .055 + d * .012, p: 1 - .16 / r }, { s: 0, t: 0, rs: r - .18, rt: r - .18, h: -.055 - d * .012, p: 1 - .16 / (r - .18) }) }
    if (d > 1) p.opens.o.push([b.r(-.8, .8), .3 + d * .08])
  } },
  banana: { name: 'The banked turn', make(b) {
    const { d } = b, q = b.maybe(.5) ? 1 : -1, R = b.r(1.2, 1.5), deg = b.r(130, 200), w = [1.3, 1.2, 1.1, 1][d], L = R * deg * RAD; start(b, b.r(1.4, 1.8)); b.w = w; const y = b.at.y
    const p = b.arc(R, q * deg, { w, bank: .22 + d * .03, keys: [[0, y], [L, y]] }); if (d > 1) b.open(p, -q, L * .3, L * .6); if (d) b.post(p, L * b.r(.6, .8), b.r(-.2, .2) * w, .07); b.green({ R: b.r(1, 1.2) })
  } },
  bottle: { name: 'The bottle', make(b) {
    // In through the neck, and then there is much room to be wrong in.
    const { d } = b, w = [.6, .5, .42, .36][d]; start(b, b.r(1.5, 1.9)); b.line(b.r(.6, .9), { w, flat: true }); const p = b.shape(box(b.r(1.2, 1.4), b.r(.85, 1), .35)); b.far(p, .3, .6); if (d) b.strew(p, 1 + (d > 1), .6, (s, t) => b.post(p, s, t, .08))
  } },
  saddle: { name: 'The saddle', make(b) {
    // Between two hills it is easy, over them it is not.
    const { d } = b, W = b.w + .7, h = .16 + d * .04; start(b); const p = b.line(b.r(2, 2.4), { w: W, flat: true }), t = b.r(-.12, .12) * W; for (const e of [-1, 1]) p.bumps.push({ s: p.L / 2, t: t + e * W * .42, rs: .85, rt: W * .34, h }); if (d > 1) b.drop(p, p.L - .3, t, .15); b.green()
  } },
  anchor: { name: 'The anchor', make(b) {
    // Down the shank of an anchor, and the cup is at the end of one of its arms. The round wall leads there.
    const { d } = b, q = b.maybe(.5) ? 1 : -1, k = b.r(.96, 1.06), w = [.5, .47, .45, .43][d], R = 1.55, r = [.8, .85, .9, .94][d], end = b.r(100, 108) * RAD, a = Math.asin(w / r), m = (R + r) / 2
    const half = [[-1.75, w], [-1.5, w], [-1.5, .82], [-1.16, .82], [-1.16, w]]; for (let i = 0; i <= 10; i++) { const u = lerp(a, end, i / 10); half.push([Math.cos(u) * r, Math.sin(u) * r]) }
    // The tip of the arm, as broad as a fluke, and back along the outside to the crown, which has a point.
    half.push([Math.cos(end + .3) * m, Math.sin(end + .3) * m]); for (let i = 0; i <= 14; i++) { const u = lerp(end, .16, i / 14); half.push([Math.cos(u) * R, Math.sin(u) * R]) }
    half.push([R + .12, 0]); start(b); const p = b.shape([...half, ...half.slice(0, -1).reverse().map(([s, t]) => [s, -t])].map(([s, t]) => [s * k, t * k]), [], { enter: w * 1.9 * k })
    b.cup(p, p.mid + Math.cos(end - .12) * m * k, b.t(q * Math.sin(end - .12) * m * k)); if (d) b.post(p, p.mid + Math.cos(.75) * (m + .1) * k, b.t(q * Math.sin(.75) * (m + .1) * k), .06 + d * .012)
  } },
  pass: { name: 'The pass', make(b) {
    // A ridge right across, with one low place in it, off to a side. Through there with a good aim, or over the top with a good pace.
    const { d } = b, W = b.w + .75, L = b.r(3.2, 3.5), q = b.maybe(.5) ? 1 : -1, H = .34 + d * .05, g = [.44, .38, .34, .3][d], m = b.r(1.25, 1.4), t = q * W * b.r(.2, .26); start(b)
    const p = b.line(L, { w: W, keys: [[0, 0], [m - .62, 0], [m - .05, H], [m + .05, H], [m + .62, 0], [L, 0]] })
    p.notch = [t, g]
    b.cup(p, L - b.r(.5, .75), -q * W * b.r(.12, .24)); if (d > 1) b.post(p, m + 1, t, .07)
  } },
  tracks: { name: 'The ski tracks', make(b) {
    // Two tracks in the snow that cross. What rolls gently stays in the one it gets into, and only one of them leads to the cup.
    const { d } = b, W = b.r(1.75, 1.95), L = b.r(3.4, 3.7), q = b.maybe(.5) ? 1 : -1, k = W * .29, h = -.075 - d * .005, e = L - .6, N = Math.ceil(L / .14); start(b); const p = b.line(L, { w: W, flat: true }), m = L * b.r(.44, .5), way = s => k * Math.tanh((s - m) * 1.9)
    for (const o of [1, -1]) for (let i = 0; i <= N; i++) { const s = i / N * L; if (s > .45 && s < e - .42 && (o > 0 || Math.abs(way(s)) > .2)) p.bumps.push({ s, t: o * way(s), rs: .25, rt: .25, h: h * .85 }) }
    b.cup(p, e, q * k); if (d > 1) b.post(p, e - .45, 0, .08); if (d) b.open(p, -q * b.m, L * .6, L * (.66 + d * .06))
  } },
  airlock: { name: 'The airlock', make(b) {
    // A small room with a door on both sides, and when one is open the other one shuts. So in, wait there, and out to the other side.
    const { d } = b, W = b.r(1.7, 1.85), L = 3.3, q = b.maybe(.5) ? 1 : -1, o = [.58, .52, .46, .42][d], s = .8, room = b.r(1, 1.12), w = .75 + d * .1, f = b.r(0, TAU); start(b); const p = b.line(L, { w: W, flat: true })
    for (const i of [0, 1]) {
      const u = s + i * room, e = i ? -q : q, c = e * W * .2, l = c - o / 2, r = c + o / 2; b.bar(p, u, -W / 2, u, l); b.bar(p, u, r, u, W / 2)
      // Each door slides along behind its wall, from in front of the gap to beside it.
      b.mover(p, u + .1, b.t(c - e * o * .55), { kind: 'slide', y: .08, r: .05, len: o / 2 - .02, far: o * .55, w, f: f + i * Math.PI }, 1)
    }
    b.cup(p, L - b.r(.45, .55), q * W * b.r(.15, .28))
  } },
  flame: { name: 'The flame', make(b) {
    // Wide where it burns, and then it curls over to its tip, where the cup is. The outer wall leads around.
    const { d } = b, q = b.maybe(.5) ? 1 : -1, k = b.r(.98, 1.08), R = .98, e = [.36, .33, .3, .28][d], n = 18, at = u => [u * 2, -.42 * Math.sin(u * Math.PI * .9) + 1.15 * u ** 3], wide = u => lerp(R, e, u ** .8), side = o => Array.from({ length: n }, (_, i) => {
      const u = (i + 1) / n, [x, y] = at(u), [v, w] = at(u - .02), a = Math.atan2(y - w, x - v); return [x - Math.sin(a) * o * wide(u), y + Math.cos(a) * o * wide(u)] })
    const [x, y] = at(1), [v, w] = at(.97), a = Math.atan2(y - w, x - v), l = side(1), r = side(-1); start(b)
    const p = b.shape([...Array.from({ length: 15 }, (_, i) => { const g = Math.PI / 2 + Math.PI * i / 14; return [Math.cos(g) * R, Math.sin(g) * R] }), ...r, [x + Math.cos(a) * .5, y + Math.sin(a) * .5], ...l.reverse()].map(([s, t]) => [s * k, t * k * q])), c = at(.97)
    b.cup(p, p.mid + c[0] * k, b.t(c[1] * k * q)); if (d) { const o = at(.45); b.post(p, p.mid + o[0] * k, b.t((o[1] + .1) * k * q), .07 + d * .012) }
  } },
  stair: { name: 'The winding stair', make(b) {
    // Broad steps around a bend, each a little lower. Every step makes the ball faster, and the cup is not far behind the last one.
    const { d } = b, n = 3 + (d > 0), h = b.r(.11, .13) + d * .006, w = b.w = [1.3, 1.2, 1.1, 1][d], deg = b.r(130, 165), q = b.side(deg), R = b.r(1.25, 1.4), L = R * deg * RAD, H = n * h; b.shift(H); b.at.y = H; start(b, b.r(1.3, 1.7)); const keys = [[0, H]]
    for (let i = 0; i < n; i++) { const s = L * (i + .6) / n; keys.push([s, H - i * h], [s + .05, H - (i + 1) * h]) }
    const p = b.arc(R, q * deg, { w, keys: [...keys, [L, 0]] }); p.steps = true; if (d > 1) b.open(p, -q, L * .55, L * (.66 + d * .04)); if (d) b.post(p, L * 1.1 / n, b.r(-.15, .15), .07)
    const g = b.disc(b.r(1, 1.15)), a = q * b.m * b.r(.5, 1.1); b.cup(g, Math.cos(a) * .5, Math.sin(a) * .5)
  } },
  butterfly: { name: 'The butterfly', make(b) {
    // In between the lower wings, through the waist on one side of the body, and the cup is in an upper wing. Off the body or off the wing.
    const { d } = b, q = b.maybe(.5) ? 1 : -1, R = b.r(1.62, 1.72), keys = [[0, .5], [55, 1.18], [98, [.46, .41, .37, .34][d]], [132, 1], [180, .6]], g = 62 * RAD
    const far = a => { const u = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / RAD, i = Math.max(1, keys.findIndex(k => k[0] >= u - 1e-6)), [x, y] = keys[i - 1], [v, w] = keys[i]; return R * lerp(y, w, (1 - Math.cos((u - x) / (v - x) * Math.PI)) / 2) }
    b.w = .92; start(b); const p = b.shape(round(far, 120)); b.bar(p, p.mid - .45, 0, p.mid + R * .52, 0); b.post(p, p.mid - .45, 0, .09)
    b.cup(p, p.mid + Math.cos(g) * R * .92, b.t(q * Math.sin(g) * R * .92)); if (d > 1) b.post(p, p.mid + Math.cos(g) * R * .5, b.t(q * Math.sin(g) * R * .62), .07)
  } },
  satellite: { name: 'The satellite', make(b) {
    // A body with a wing on each side, and the cup is out in one of them. A slanted wall in the body sends the ball there,
    // or to the wrong one: then it has to come off the back.
    const { d } = b, X = b.r(.95, 1.05), B = .62, h = [.42, .38, .35, .32][d], T = b.r(1.85, 2), q = b.maybe(.5) ? 1 : -1, kind = d > 1 || b.maybe(.35) ? -1 : 1, m = .18; b.w = Math.min(b.w, 1.1); start(b)
    const half = [[-X, B], [m - .2, B], [m - .2, B + .22], [m - h - .2, B + .22], [m - h - .2, T], [m + h + .2, T], [m + h + .2, B + .22], [m + .2, B + .22], [m + .2, B], [X, B]], o = h + .02
    for (const l of half) if (l[1] === B && l[0] > -X && l[0] < X) l[0] = l[0] < m ? m - o : m + o
    for (const l of half) if (l[1] === B + .22) l[0] = l[0] < m - h ? l[0] : l[0] > m + h ? l[0] : l[0] < m ? m - o : m + o
    const p = b.shape([...half, ...half.slice().reverse().map(([s, t]) => [s, -t])]), k = .3
    b.bar(p, p.mid + m - k, b.t(-q * kind * k), p.mid + m + k, b.t(q * kind * k)); b.cup(p, p.mid + m + b.r(-.1, .1), b.t(q * (T - b.r(.32, .45))))
    if (d) b.post(p, p.mid + m, b.t(q * (B + .5)), .06 + d * .01)
  } },
  wave: { name: 'The wave', make(b) {
    // One side curls up like a wave of stone, and a wall closes the floor beside it. So up on the wave, past the wall, and
    // it brings the ball back down to the cup. Too gentle and it turns back before, too hard and it comes down far behind.
    const { d } = b, W = b.r(1.9, 2.05), L = b.r(3.5, 3.8), q = b.maybe(.5) ? 1 : -1, H = .38 + d * .03, s = b.r(1.35, 1.5), e = W * [-.02, .05, .1, .14][d]; start(b); const p = b.line(L, { w: W, flat: true })
    p.bumps.push({ s: L / 2, t: q * W / 2, rs: L * .46, rt: W * .74, h: H, p: .08 }); b.bar(p, s, -q * W / 2, s, q * e); b.cup(p, s + b.r(.95, 1.25), -q * W * b.r(.28, .34)); if (d > 1) b.open(p, -q * b.m, L - .75, L - .2)
  } },
  forts: { name: 'The snow forts', make(b) {
    // Bent walls with their hollow side to the ball, as one builds them for a snowball fight. What rolls into one is sent back,
    // so around their ends, or off the back of one into the next.
    const { d } = b, W = b.r(1.9, 2.05), n = 2 + (d > 0), L = n * .95 + 1.35, r = [.4, .46, .5, .54][d], g = 1.05; let q = b.maybe(.5) ? 1 : -1; start(b); const p = b.line(L, { w: W, flat: true })
    for (let i = 0; i < n; i++, q = -q) { const s = .55 + i * .95, t = i === n - 1 ? 0 : q * W * .2; for (let j = 0; j < 8; j++) { const a = lerp(-g, g, j / 8), z = lerp(-g, g, (j + 1) / 8); b.bar(p, s + Math.cos(a) * r, t + Math.sin(a) * r, s + Math.cos(z) * r, t + Math.sin(z) * r) } }
    b.cup(p, L - b.r(.42, .5), b.r(-.12, .12)); if (d > 1) b.open(p, b.pick([-1, 1]), L * .3, L * (.4 + d * .05))
  } },
  fault: { name: 'The fault', make(b) {
    // The ground has split at a slant, and the far half stands higher. Going up there at a slant bends the way of the ball,
    // the more so the slower it is.
    const { d } = b, W = b.r(1.9, 2.1), L = b.r(3.3, 3.6), q = b.maybe(.5) ? 1 : -1, h = .13 + d * .022, R = 7, g = b.r(38, 46) * RAD, m = b.r(1.35, 1.55); start(b); const p = b.line(L, { w: W, flat: true })
    p.bumps.push({ s: m + Math.cos(g) * R, t: q * Math.sin(g) * R, rs: R, rt: R, h, p: 1 - .34 / R })
    b.cup(p, L - b.r(.45, .6), q * W * b.r(.2, .28)); if (d) b.strew(p, d > 2 ? 2 : 1, .6, (s, t) => b.post(p, s, t, .08), .3); if (d > 1) b.open(p, -q * b.m, L * .62, L * (.72 + d * .05))
  } },
  helm: { name: 'The ship\'s wheel', make(b) {
    // The hub is in the middle, and the handles stick in from the rim. The cup lies between two of them.
    const { d } = b, R = b.r(1.6, 1.75), n = [7, 8, 8, 9][d], l = [.34, .4, .46, .5][d], f = Math.PI + Math.PI / n + b.r(-.12, .12), i = b.maybe(.7) ? Math.round(n / 2) - 1 : b.pick([2, n - 3]), at = i => f + i / n * TAU; start(b); const p = b.disc(R)
    b.post(p, 0, 0, .3 + d * .015); for (let j = 0; j < n; j++) { const a = at(j), c = Math.cos(a), s = Math.sin(a); if (c < -.5 && Math.abs(s) * R < b.last.w / 2 + .1) continue; b.bar(p, c * (R - l), s * (R - l), c * R, s * R); b.post(p, c * (R - l), s * (R - l), .055) }
    const a = at(i + .5); b.cup(p, Math.cos(a) * (R - .3), Math.sin(a) * (R - .3))
  } },
  towers: { name: 'The round towers', make(b) {
    // Half a tower stands out of the wall, now on the left and now on the right. Off a round wall the ball goes another way each time.
    const { d } = b, W = b.r(1.48, 1.6), h = W / 2, o = [.68, .6, .53, .47][d], r = W - o, k = Math.sqrt((r * 2 + o) ** 2 - W * W), q = b.maybe(.5) ? 1 : -1, c = [.35 + r, .35 + r + k], L = c[1] + r + b.r(.62, .72), m = .3, e = L - m; start(b)
    const side = (o, s) => [[-m, o * h], ...Array.from({ length: 19 }, (_, i) => { const a = i / 18 * Math.PI; return [s - m - Math.cos(a) * r, o * (h - Math.sin(a) * r)] }), [e, o * h]]
    const p = b.shape([...side(-1, c[0]), ...side(1, c[1]).reverse()].map(([s, t]) => [s, t * q])); b.cup(p, p.mid + e - .36, b.t(q * (h - b.r(.32, .45))))
  } },
  swirl: { name: 'The swirl', make(b) {
    // A hedge winds through a round lawn like an S, from one side nearly to the other. Its bends send the ball back, so
    // it goes along the rim and around the end.
    const { d } = b, R = b.r(1.5, 1.65), g = [1, .92, .84, .77][d], k = b.r(.3, .4), q = b.maybe(.5) ? 1 : -1, n = 22; start(b); const p = b.disc(R), at = i => { const t = R - (R * 2 - g) * i / n; return [-Math.sin(t / R * Math.PI) * k - .05, q * t] }
    for (let i = 0; i < n; i++) { const A = at(i), B = at(i + 1); b.bar(p, ...A, ...B) }
    b.cup(p, R * b.r(.3, .5), q * R * b.r(-.08, .25)); if (d > 1) b.post(p, R * .72, -q * R * .3, .07)
  } },
  eight: { name: 'The figure eight', make(b) {
    // As one draws it on skates: around one heap of snow, through the waist, and around the next.
    const { d } = b, R = b.r(1.02, 1.1), o = R * b.r(.84, .88), r = [.36, .42, .47, .5][d], q = b.maybe(.5) ? 1 : -1, K = o * 2, g = .3, l = [], a0 = Math.acos(o / R); start(b)
    for (let i = 0; i <= 20; i++) { const a = Math.PI - .35 - (Math.PI - .35 - a0) * i / 20; l.push([R + Math.cos(a) * R - g, -Math.sin(a) * R]) }
    for (let i = 1; i <= 24; i++) { const a = Math.PI - a0 - (Math.PI - a0) * i / 24; l.push([R + K + Math.cos(a) * R - g, -Math.sin(a) * R]) }
    const p = b.shape([...l, ...l.slice(0, -1).reverse().map(([s, t]) => [s, -t])]), at = p.mid + R - g
    for (const [i, c] of [at, at + K].entries()) for (let j = 0; j < 14; j++) { const t = (i ? -1 : 1) * b.t(q * .06), a = j / 14 * TAU, z = (j + 1) / 14 * TAU; b.bar(p, c + Math.cos(a) * r, t + Math.sin(a) * r, c + Math.cos(z) * r, t + Math.sin(z) * r) }
    if (d) b.zone(p, 'ice', at, 0, R * .9, R * .9); b.cup(p, at + K + (R + r) / 2, b.r(-.15, .15))
  } },
  flyby: { name: 'The flyby', make(b) {
    // A wall hides the cup, and a hollow at its end bends the way of whatever flies past, in behind the wall. Too fast, and it hardly bends.
    const { d } = b, W = b.r(1.95, 2.1), L = b.r(3.4, 3.7), q = b.maybe(.5) ? 1 : -1, s = L * .47, e = [.02, .1, .16, .2][d]; start(b); const p = b.line(L, { w: W, flat: true })
    b.bar(p, s, -q * W / 2, s, q * e); p.bumps.push({ s: s + .25, t: q * (e - .05), rs: .85, rt: .85, h: -.17 - d * .015 })
    b.cup(p, s + b.r(1.15, 1.35), -q * W * b.r(.24, .31)); if (d > 1) b.open(p, q * b.m, L * .62, L * (.78 + d * .03)); if (d) b.post(p, L - .4, q * W * .1, .1)
  } },
  barchan: { name: 'The crescent dune', make(b) {
    // A dune bent like a sickle lies around the cup, and a rock stands on top of it. So up beside the rock with just the right
    // speed, or around one of its horns and back.
    const { d } = b, W = b.r(2.15, 2.3), L = b.r(3.5, 3.8), q = b.maybe(.5) ? 1 : -1, r = .62, S = L * b.r(.56, .6), T = q * b.r(.05, .25), f = Math.PI + q * b.r(-.3, .5), g = [1.35, 1.5, 1.65, 1.8][d], n = Math.round(g * 2 * r / .2); start(b); const p = b.line(L, { w: W, flat: true })
    for (let i = 0; i <= n; i++) { const a = f + (i * 2 / n - 1) * g, k = 1 - Math.abs(i * 2 / n - 1) ** 3 * .5; p.bumps.push({ s: S + Math.cos(a) * r, t: T + Math.sin(a) * r, rs: .36, rt: .36, h: (.085 + d * .012) * k }) }
    b.cup(p, S, T); b.post(p, S - r, T * .6, .13 + d * .01); if (d > 1) b.open(p, -q * b.m, L * .6, L * (.76 + d * .04)); if (d > 2) b.post(p, S + .75, T - q * .3, .09)
  } },
  ash: { name: 'The ash bed', make(b) {
    // Downhill towards an open edge, and only the ash in front of the cup slows the ball. A rock stands where one would like to go.
    const { d } = b, W = b.r(1.7, 1.9), L = b.r(3.2, 3.5), q = b.maybe(.5) ? 1 : -1, h = .2 + d * .05, k = W * b.r(.16, .24); b.shift(h); start(b); const Y = b.at.y, p = b.line(L, { w: W, keys: [[0, Y], [.5, Y], [L - 1.3, Y - h], [L, Y - h]] })
    b.zone(p, 'rough', L - 1.2 - d * .04, 0, [.3, .26, .22, .18][d], W / 2, { box: true }); b.cup(p, L - .5, q * k); b.block(p, L * .46, q * k * .68, .2, [.66, .72, .78, .84][d]); p.opens[1].push([-9, 9]); if (d > 1) b.post(p, L * .62, -q * W * .3, .09)
  } },
  dipper: { name: 'The Big Dipper', make(b) {
    // Stars joined by lines. The cup lies in the ladle, which is open to a side or to the back, and the handle leads the ball into it.
    const { d } = b, W = b.r(2.1, 2.25), L = b.r(3.5, 3.8), q = b.maybe(.5) ? 1 : -1, f = q * [1.95, 1.6, 1.3, 1.05][d] * b.r(.92, 1.08), h = [.4, .37, .34, .32][d], S = L * .6, T = -q * .22; start(b); const p = b.line(L, { w: W, flat: true })
    const at = (u, v) => [S + Math.cos(f) * u - Math.sin(f) * v * q, T + Math.sin(f) * u + Math.cos(f) * v * q], l = [at(h, h * 1.1), at(-h, h * .85), at(-h, -h * .85), at(h, -h * 1.1), at(h + .3, -h - .22), at(h + .55, -h - .24), at(h + .82, -h - .1)]
    for (let i = 0; i < l.length; i++) { if (i && Math.abs(l[i][1]) < W / 2 - .02 && l[i][0] < L) b.bar(p, ...l[i - 1], ...l[i]); if (Math.abs(l[i][1]) < W / 2 - .1 && l[i][0] < L - .1) b.post(p, ...l[i], .06) }
    b.cup(p, ...at(-h * .2, 0))
  } },
  key: { name: 'The key', make(b) {
    // Around the eye of a big key, down its shaft, and in between its teeth.
    const { d } = b, h = [.5, .45, .41, .38][d], R = b.r(1.08, 1.16), c = .95, e = c + Math.sqrt(R * R - h * h), E = e + b.r(1.75, 1.9), T = h + b.r(.5, .58), k = b.r(.68, .74), q = b.maybe(.5) ? 1 : -1, far = d > 1 || b.maybe(.5), v = [.62, .58, .52, .46][d]; b.w = Math.min(b.w, 1.3); start(b)
    const rim = o => Array.from({ length: 19 }, (_, i) => { const u = Math.PI - .6, a = u - (u - Math.asin(h / R)) * i / 18; return [c + Math.cos(a) * R, o * Math.sin(a) * R] })
    const p = b.shape([[-.3, Math.sin(.6) * R], ...rim(1), [E - k * 2 - .22, h], [E - k * 2 - .22, T], [E - k - .22, T], [E - k - .22, h], [E - k, h], [E - k, T], [E, T], [E, v - h], [E - v, -h], ...rim(-1).reverse(), [-.3, -Math.sin(.6) * R]].map(([s, t]) => [s, t * q])), r = [.26, .29, .32, .35][d], y = q * b.m * b.r(.12, .2)
    for (let j = 0; j < 12; j++) b.bar(p, p.mid + c + Math.cos(j / 12 * TAU) * r, y + Math.sin(j / 12 * TAU) * r, p.mid + c + Math.cos((j + 1) / 12 * TAU) * r, y + Math.sin((j + 1) / 12 * TAU) * r)
    b.cup(p, p.mid + E - k / 2 - (far ? 0 : k + .22), b.t(q * (T - .38)))
  } },
  fish: { name: 'The fish', make(b) {
    // In at the mouth, past the eye, through the narrow part, and into one of the tail fins.
    const { d } = b, A = b.r(1.25, 1.4), B = b.r(.82, .92), h = [.38, .34, .31, .28][d], c = A * .8, q = b.maybe(.5) ? 1 : -1, F = b.r(.95, 1.08); b.w = Math.min(b.w, 1.05); start(b)
    const g = Math.asin(h / B), e = c + Math.cos(g) * A, half = [...Array.from({ length: 23 }, (_, i) => { const u = Math.PI - .55, a = u - (u - g) * i / 22; return [c + Math.cos(a) * A, Math.sin(a) * B] }), [e + .12, h], [e + .62, F], [e + 1.12, F + .06], [e + .92, .3], [e + .86, 0]]
    const p = b.shape([...half, ...half.slice(0, -1).reverse().map(([s, t]) => [s, -t])]); b.cup(p, p.mid + e + .76, b.t(q * (F - .34)))
    b.post(p, p.mid + c - A * .35, b.t(q * B * .38), .1); if (d) b.post(p, p.mid + c + A * .3, b.t(-q * B * .12), .1 + d * .015); if (d > 2) b.post(p, p.mid + c + A * .1, b.t(-q * B * .6), .09)
  } },
  fir: { name: 'The fir tree', make(b) {
    // In at the trunk and up through the branches, which get narrower, to the very top. Balls hang in the tree.
    const { d } = b, h = [.4, .36, .32, .29][d], n = 3, l = b.r(.88, .98), W = [1.05, .88, .7], half = [[-.3, .55], [0, .55]], q = b.maybe(.5) ? 1 : -1; b.w = Math.min(b.w, 1.05); start(b)
    for (let i = 0; i < n; i++) half.push([i * l, W[i]], [(i + 1) * l + (i === n - 1 ? .15 : 0), i === n - 1 ? .16 : h])
    const p = b.shape([...half, ...half.slice().reverse().map(([s, t]) => [s, -t])]), o = p.mid; b.cup(p, o + n * l - .22, 0)
    b.post(p, o + l * .55, b.t(q * .1), .11 + d * .01); b.post(p, o + l * 1.5, b.t(-q * b.r(.12, .2)), .1 + d * .01); if (d > 1) b.post(p, o + l * .3, b.t(-q * .6), .09)
  } },
  whale: { name: 'The whale', make(b) {
    // It opens and shuts its mouth. Who gets in is blown out at the top, over to the cup. Who does not has to go around it, past the fins.
    const { d } = b, W = Math.max(2.35, b.w + .9), o = [.5, .44, .38, .34][d], m = b.r(1.25, 1.5), L = m + 1.75, q = b.side(80), B = .56; b.tee(b.line(b.r(1.1, 1.4))); const p = b.line(L, { w: W })
    for (const e of [-1, 1]) { const l = [[m, o / 2], [m + .06, .4], [m + .5, B], [m + .95, .36], [m + 1.35, .02]]; for (let i = 0; i < 4; i++) b.bar(p, l[i][0], e * l[i][1], l[i + 1][0], e * l[i + 1][1], .2); b.bar(p, m, e * o / 2, m + .5, e * o / 2, .2)
      // The fins: in the ways beside it, one further back than the other.
      const s = m + (e > 0 ? .5 : .95), far = W / 2 - (e > 0 ? B : .36), way = [.46, .4, .34, .3][d]; b.bar(p, s, e * W / 2, s - .12, e * (W / 2 - far + way), .14) }
    b.bar(p, m + .52, -o / 2, m + .52, o / 2, .2); b.mover(p, m + .03, 0, { kind: 'lift', y: .07, r: .035, len: o / 2 - .04, far: 0, w: 1.05, jaw: true }, 1 + d * .12)
    b.arc(b.r(1, 1.2), q * b.r(60, 95)); b.green({ R: b.r(1.15, 1.35) })
    const { cup } = b.hole, [x, z] = p.world(m + .8, 0), c = p.world(m + .3, 0), y = p.h(m, 0), a = Math.atan2(cup.z - z, cup.x - x), D = Math.hypot(cup.z - z, cup.x - x) - .5, n = 12, top = .5 + D * .18
    // Up through the whale and over in an arc, so that it always comes down by the cup.
    const path = [[c[0], y - .06, c[1]], [x, y + .1, z]]; for (let i = 0; i <= n; i++) { const u = i / n; path.push([x + Math.cos(a) * D * u, lerp(y + .62, cup.y + BALL, u) + top * 4 * u * (1 - u), z + Math.sin(a) * D * u]) }
    b.gate(p, m + .3, 0, 'spout', null, a, { time: 1.1 + D * .1, v: .5, path, color: '#9fe3ff' })
    b.hole.deco.push({ kind: 'whale', p: b.hole.patches.indexOf(p), s: m, t: 0, o })
  } },
  moles: { name: 'The moles', make(b) {
    // Three holes, and moles that look out of them in turn. Where none is the ball drops in, and comes out again by the cup. Past them it is a longer way, through the gap in the hedge.
    const { d } = b, W = Math.max(2.05, b.w + .7), m = b.r(1.3, 1.6), q = b.side(90), g = [.56, .48, .4, .34][d], f = b.r(0, TAU), v = .95 + d * .15; b.tee(b.line(b.r(1.1, 1.4))); const p = b.line(m + 1.15, { w: W }), at = [-1, 0, 1].map(k => [m + (k ? .1 : -.08), k * W * .31])
    b.bar(p, m + .55, q * b.m * W / 2, m + .55, -q * b.m * (W / 2 - g), .2); b.arc(b.r(1, 1.25), q * b.r(75, 110)); const l = b.line(b.r(.5, .8)); if (d > 1) b.post(l, l.L / 2, 0, .1); b.green({ R: b.r(1.15, 1.35), t: b.r(-.2, .2) })
    const { cup } = b.hole, a = l.a + b.r(-.3, .3), y = cup.y, x = cup.x - Math.cos(a) * .62, z = cup.z - Math.sin(a) * .62
    at.forEach(([s, t], i) => { b.mover(p, s, t, { kind: 'pop', y: 0, r: .1, len: .02, far: 0, w: 1, f: f + i * TAU / 3, mole: true }, v); b.gate(p, s, t, 'hole', [x, y + BALL, z], a, { r: .15, time: .7, v: [.55, .7, .8, .9][d] }); b.hole.deco.push({ kind: 'molehill', p: b.hole.patches.indexOf(p), s, t, r: .15 }) })
    b.hole.deco.push({ kind: 'molehill', x, z, y, a, r: .15, out: true })
  } },
  railway: { name: 'The little railway', make(b) {
    // A train goes around the cup, and its cars leave one gap. The rails are no wall: only the train is.
    const { d } = b, R = [.62, .66, .7, .74][d], n = 4 + d, q = b.side(80), v = (.62 + d * .1) * b.pick([-1, 1]), f = b.r(0, TAU), step = .3 / R; b.tee(b.line(b.r(1.2, 1.5))); b.arc(b.r(1, 1.3), q * b.r(50, 90)); b.line(b.r(.3, .6))
    const p = b.shape(round(a => 1.5 + .1 * Math.cos(a * 3 + f), 44)), s = p.mid; b.cup(p, s, 0); b.hole.deco.push({ kind: 'rails', p: b.hole.patches.indexOf(p), s, t: 0, r: R })
    for (let i = 0; i < n; i++) b.mover(p, s, 0, { kind: 'walk', y: .1, r: .115, len: 0, far: R, flat: 1, w: 1, f: f - Math.sign(v) * i * step, train: i }, v)
    // A water tower, and a shed: to go past or to bounce off.
    b.post(p, s + b.pick([-1, 1]) * b.r(.1, .4), b.pick([-1, 1]) * b.r(1.08, 1.15), .12); if (d) b.post(p, s - 1.05, b.r(-.3, .3), .09 + d * .01)
  } },
  goalie: { name: 'The goalie', make(b) {
    // A goal on the ice with the cup in it, and someone who keeps it. It looks to a side, so one may come off the boards.
    const { d } = b, q = b.side(70), X = b.r(1.6, 1.75), Z = b.r(1.1, 1.2); b.tee(b.line(b.r(1.1, 1.4))); b.arc(b.r(.95, 1.2), q * b.r(50, 80)); b.line(.3)
    const p = b.shape(round(a => { const c = Math.abs(Math.cos(a)) / X, s = Math.abs(Math.sin(a)) / Z; return (c ** 4 + s ** 4) ** -.25 }, 40)), g = b.pick([-1, 1]) * b.r(.1, [.25, .5, .8, 1][d]), s = p.mid + .62, t = g * -.25, u = -Math.cos(g), v = Math.sin(g), at = (f, e) => [s + u * f - v * e, t + v * f + u * e], h = .36
    // Two sides and a back. f: how far out of it, e: to the side.
    for (const [a, c] of [[at(.2, h), at(-.24, h)], [at(-.24, h), at(-.24, -h)], [at(-.24, -h), at(.2, -h)]]) b.bar(p, ...a, ...c, .16)
    b.cup(p, ...at(-.03, 0)); const a = p.a + Math.atan2(v, u), m = at(.32, 0); b.mover(p, ...m, { kind: 'slide', a, y: .1, r: .095, len: [.03, .05, .07, .09][d], far: .25, w: 1.25, keeper: true }, 1 + d * .14)
    b.hole.deco.push({ kind: 'goal', p: b.hole.patches.indexOf(p), s, t, turn: Math.atan2(v, u), h }); b.zone(p, 'slick', p.L / 2, 0, p.L, p.w, { box: true, whole: true })
  } },
  dragon: { name: 'The dragon', make(b) {
    // It sleeps around the cup. In front one gets in under its neck, when it breathes in. Otherwise all the way around to where its tail ends.
    const { d } = b, R = b.r(1.75, 1.9), r = .74, q = b.pick([-1, 1]), o = [.3, .27, .24, .22][d], front = Math.PI + q * b.r(-.2, .35), back = front + q * b.r(2.6, 3.1), w = [.62, .54, .46, .4][d], turn = b.side(60); b.tee(b.line(b.r(1, 1.3))); b.arc(b.r(1, 1.3), turn * b.r(40, 75))
    const p = b.disc(R), from = front + q * Math.asin(o / r), long = Math.abs(back - front) - Math.asin(o / r) - w / r / 2, far = TAU - Math.abs(back - front) - Math.asin(o / r) - w / r / 2, n = 12
    // Its body from the neck to the back, and from there on, past the gap, its tail.
    const body = []; for (const [a0, L] of [[from, long], [back + q * w / r / 2, far]]) { const k = Math.max(2, Math.round(L / .24)); for (let i = 0; i < k; i++) { const a = a0 + q * L * i / k, e = a0 + q * L * (i + 1) / k; b.bar(p, Math.cos(a) * r, Math.sin(a) * r, Math.cos(e) * r, Math.sin(e) * r, .18) } body.push([a0, q * L]) }
    b.mover(p, Math.cos(front) * r, Math.sin(front) * r, { kind: 'lift', a: p.a + front, y: .08, r: .06, len: o - .03, far: 0, w: 1, neck: q }, .95 + d * .12)
    b.cup(p, b.r(-.15, .15), b.r(-.15, .15)); b.hole.deco.push({ kind: 'dragon', p: b.hole.patches.indexOf(p), s: 0, t: 0, r, q, front, o, body })
  } },
  saucer: { name: 'The saucer', make(b) {
    // It hovers over a mound. Whoever gets up there is beamed up and put down by the cup. All others have to go the long way around.
    const { d } = b, R = b.r(1.3, 1.45), q = b.side(100); b.tee(b.line(b.r(1.2, 1.5))); const p = b.disc(R), h = .15 + d * .022; p.bumps.push({ s: 0, t: 0, rs: .78, rt: .78, h, p: .45 }, { s: 0, t: 0, rs: .3, rt: .3, h: -.06 })
    b.leave(p, q * b.m * b.r(.9, 1.35)); b.line(b.r(.4, .7)); b.arc(b.r(.95, 1.2), q * b.r(70, 100)); const l = b.line(b.r(.9, 1.3)); b.dress(l, .2, l.L - .1, .6 + d * .25, ['mill']); b.green({ R: b.r(1.1, 1.3) })
    const { cup } = b.hole, y = p.h(0, 0), a = b.at.a + b.r(-.4, .4), x = cup.x - Math.cos(a) * .55, z = cup.z - Math.sin(a) * .55, top = y + 1.15
    b.gate(p, 0, 0, 'beam', [x, cup.y + BALL, z], a, { r: .19, time: 2.1, v: .55, color: '#8dffb0', path: [[p.x, y + BALL, p.z], [p.x, top, p.z], [x, top, z], [x, cup.y + BALL, z]] })
    b.hole.deco.push({ kind: 'saucer', p: b.hole.patches.indexOf(p), s: 0, t: 0, x1: x, z1: z, y1: cup.y })
  } },
  banquet: { name: 'The banquet', make(b) {
    // Up onto the long table, between the plates and the candles, and off its end, where the cup is. Or along the floor on either side, past the chairs and around the benches.
    const { d } = b, W = b.r(2.3, 2.45), w = [.7, .62, .54, .47][d], L = b.r(2.2, 2.6), h = .2, f = (W - w) / 2, q = b.side(70), keep = b.w; b.tee(b.line(b.r(1, 1.2))); b.arc(b.r(1, 1.2), q * b.r(50, 80)); b.w = W
    const a = b.line(.7); a.opens[1].push(all); const at = { ...b.at }, lane = (t, w, o) => { b.at = { ...at, x: at.x - Math.sin(at.a) * t, z: at.z + Math.cos(at.a) * t }; b.last = null; const p = b.line(L, { w, ...o }); p.opens[0].push(all); p.opens[1].push(all); return p }
    const top = lane(0, w, { keys: [[0, 0], [.5, h], [L, h]], bare: true }); top.opens.l.push([-1, L + 1]); top.opens.r.push([-1, L + 1])
    // The table has no walls, but from the floor one runs into its side.
    for (const e of [-1, 1]) { const p = lane(e * (w + f) / 2, f), n = 2 + (d > 1); p.opens[e > 0 ? 'r' : 'l'].push([-1, L + 1]); p.wall('side', -e * (f / 2 - .012), .2, L, h - .015); for (let i = 0; i < n; i++) b.post(p, L * (i + .7) / n - .1, (i % 2 ? -1 : 1) * e * f * .24, .1 + d * .008) }
    b.at = { ...at, x: at.x + Math.cos(at.a) * L, z: at.z + Math.sin(at.a) * L }; b.last = null; const p = b.line(1.25, { w: W }); p.opens[0].push(all); b.w = keep
    for (const e of [-1, 1]) b.bar(p, .04, e * (w / 2 + .03), .3, e * (W / 2 - [.44, .38, .33, .29][d]), .14)
    b.cup(p, .62 + d * .04, b.r(-.06, .06)); const k = b.hole.patches.indexOf(top); b.hole.deco.push({ kind: 'table', p: k, s: 0, t: 0, L, w, h })
    for (let i = 0; i < 2 + d; i++) { const s = .85 + (L - 1.15) * i / (1 + d), e = i % 2 ? 1 : -1; b.post(top, s, e * (w / 2 - .09), .045 + (i % 3 === 0) * .02) }
  } },
  fossil: { name: 'The fossil', make(b) {
    // Old bones lie there in a curve. In at the tail the ribs lead the ball around and right into the jaws, where the cup is. From outside one has to get to the front of the skull.
    const { d } = b, R = b.r(1.98, 2.1), q = b.side(70), e = q * b.m, r = b.r(.84, .92), o = [.28, .25, .225, .2][d], c0 = -.5, turn = b.r(104, 116) * RAD; b.tee(b.line(b.r(1, 1.3))); b.arc(b.r(1, 1.2), -q * b.r(40, 70)); const p = b.disc(R)
    const at = (a, k) => [c0 + Math.sin(a) * k, e * (r - Math.cos(a) * k)], n = 9, wall = (k, a0, a1, w) => b.bar(p, ...at(a0, k), ...at(a1, k), w)
    for (let i = 0; i < n; i++) { const a = turn * i / n, g = turn * (i + .97) / n; wall(r + o, a, g, .14); if (i % 2 === 0 || d < 2) wall(r - o, a, turn * (i + .72) / n, .14) }
    // The skull goes on straight from there, and its mouth is open.
    const [x, z] = at(turn, r), f = turn * e, go = (l, t) => [x + Math.cos(f) * l - Math.sin(f) * t, z + Math.sin(f) * l + Math.cos(f) * t], l = [.34, .42, .48, .52][d]
    // Whatever comes around runs along the outer side, so the cup lies there, and the jaw goes out around it.
    const c = o - .09; b.bar(p, ...go(0, -e * o), ...go(.12, -e * (c + .24)), .2); b.bar(p, ...go(.12, -e * (c + .24)), ...go(l, -e * (c + .24)), .2); b.bar(p, ...go(0, e * o), ...go(.14, e * (.25 - c)), .2); b.bar(p, ...go(.14, e * (.25 - c)), ...go(l, e * (.25 - c)), .2)
    b.cup(p, ...go(.32, -e * c)); if (d) b.lay(p, 1 + d, .55, (s, t) => { if (Math.hypot(s - c0, t - e * r) > r + o + .3 && Math.hypot(s + R, t) > .7) b.post(p, s, t, .09) }, .3)
    b.hole.deco.push({ kind: 'bones', p: b.hole.patches.indexOf(p), s: 0, t: 0, ribs: Array.from({ length: n + 1 }, (_, i) => [...at(turn * i / n, r), turn * i / n * e]), o, skull: [...go(0, -e * c), f, l] })
  } },
  octopus: { name: 'The octopus', make(b) {
    // Its eight arms all curl the same way, and whatever rolls in between two of them is led to its head. The cup lies there, between two on the far side.
    const { d } = b, R = b.r(1.85, 1.98), q = b.pick([-1, 1]), n = 8, out = [1.2, 1.26, 1.32, 1.36][d], curl = [.9, 1.05, 1.2, 1.35][d], f = b.r(0, TAU); b.tee(b.line(b.r(1, 1.3))); b.arc(b.r(1, 1.25), b.side(60) * b.r(45, 75)); const p = b.disc(R), arms = []
    const at = (a, u) => { const k = .27 + (out - .27) * u, g = a + q * curl * u ** 1.3; return [Math.cos(g) * k, Math.sin(g) * k] }; b.post(p, 0, 0, .25)
    for (let i = 0; i < n; i++) { const a = f + i / n * TAU, l = []; for (let j = 0; j <= 8; j++) l.push(at(a, j / 8 * (i % 2 ? .86 : 1))); for (let j = 0; j < 8; j++) b.bar(p, ...l[j], ...l[j + 1], .1); arms.push(l) }
    // Between which two: what opens towards the back.
    const open = i => { const [s] = at(f + (i + .5) / n * TAU, 1); return s }, order = [...Array(n).keys()].sort((a, c) => open(c) - open(a)), i = order[b.maybe(.5) ? 0 : 1]; b.cup(p, ...at(f + (i + .5) / n * TAU, .46))
    b.hole.deco.push({ kind: 'octopus', p: b.hole.patches.indexOf(p), s: 0, t: 0, arms, face: Math.PI })
  } },
  saturn: { name: 'The ringed planet', make(b) {
    // Fast enough, a ball goes up onto the ring, all around the planet, and is let go where the cup is. On the floor one has to go around the back of its pen.
    const { d } = b, R = b.r(2.05, 2.15), q = b.side(70), e = q * b.m, r = .86, width = [.16, .145, .13, .12][d], c0 = .05, turn = b.r(196, 206) * RAD, H = .2 + d * .03; b.tee(b.line(b.r(1, 1.3))); b.arc(b.r(1, 1.2), -q * b.r(40, 70)); const p = b.disc(R), f = p.a, n = 90, pts = [], ups = [], run = .55, all_ = run + turn * r + .12
    const put = (s, t, l, a) => { const [x, z] = p.world(s, t), u = Math.sin(l / all_ * Math.PI), g = f + e * (a + Math.PI / 2), lean = .55 * clamp((l - run * .6) / .5, 0, 1) * clamp((all_ - l) / .5, 0, 1); pts.push([x, p.h(s, t) + BALL + H * u * u, z]); ups.push([Math.cos(g) * Math.sin(lean), Math.cos(lean), Math.sin(g) * Math.sin(lean)]) }
    for (let i = 0; i <= n; i++) { const l = all_ * i / n, a = clamp((l - run) / r, 0, turn), over = Math.max(0, l - run - turn * r); put(c0 - Math.max(0, run - l) + Math.sin(a) * r + Math.cos(turn) * over, e * (r - Math.cos(a) * r + Math.sin(turn) * over), l, a) }
    b.hole.tracks.push(track(pts, ups, { w: width, ring: true }))
    // Two boards lead onto it.
    for (const t of [-1, 1]) b.bar(p, c0 - run - .32, t * (width + [.2, .15, .11, .08][d]), c0 - run + .02, t * (width + .02), .1)
    b.post(p, c0, e * r, .44)
    const out = at => [c0 + Math.sin(turn) * r + Math.cos(turn) * at, e * (r - Math.cos(turn) * r + Math.sin(turn) * at)], cup = out(.46), g = e * turn, pen = [.36, .34, .32, .31][d], gap = 1.1, m = 9, side = a => [cup[0] + Math.cos(a) * pen, cup[1] + Math.sin(a) * pen]
    b.cup(p, ...cup); for (let i = 0; i < m; i++) { const a = g + Math.PI + gap + (TAU - gap * 2) * i / m, z = a + (TAU - gap * 2) / m; b.bar(p, ...side(a), ...side(z), .14) }
    b.hole.deco.push({ kind: 'saturn', p: b.hole.patches.indexOf(p), s: c0, t: e * r, r: .44 })
  } },
  pools: { name: 'The hot springs', make(b) {
    // Round pools one below the other, in a zigzag. Each holds the ball, and with enough speed it gets over the rim and falls into the next one.
    const { d } = b, n = 2 + (d > 0) + (d > 2), fall = b.r(.2, .26), w = [.85, .74, .64, .56][d]; b.shift(n * fall - fall); b.at.y = (n - 1) * fall; b.tee(b.line(b.r(1.1, 1.4))); let q = b.side(70)
    for (let i = 0; i < n; i++) {
      const last = i === n - 1, R = b.r(.82, .95) + last * .2, p = b.disc(R, i ? { enter: w + .06, apart: true } : {}), k = b.hole.patches.indexOf(p)
      p.bumps.push({ s: 0, t: 0, rs: R * .88, rt: R * .88, h: last ? -.035 : -.05 - d * .008 }); b.hole.deco.push({ kind: 'pool', p: k, s: 0, t: 0, r: R * .66, y: last ? .016 : .03 + d * .005 })
      if (last) { const a = b.pick([-1, 1]) * b.r(.7, 2.2), u = [.25, .36, .46, .54][d]; b.cup(p, Math.cos(a) * u, Math.sin(a) * u); b.cupAt(p); continue }
      b.leave(p, q * b.r(.95, 1.35), w); q = -q; const { y } = b.at, rim = b.line(.36, { w, thin: true, keys: [[0, y], [.2, y + .045 + d * .012], [.36, y + .03]] }); rim.link = [k + 2]; open(b); b.last = null; b.at.y = y - fall
    }
  } },
  rainbow: { name: 'The rainbow', make(b) {
    // Over the rainbow lies a pot of gold. Too soft and the ball rolls back down, and next to it is a pond. The path around the pond is longer.
    const { d } = b, D = b.r(2.3, 2.6), w = [.74, .64, .54, .46][d], H = .36 + d * .045; b.tee(b.line(b.r(.9, 1.1))); b.arc(b.r(1, 1.2), b.side(70) * b.r(40, 75)); let p
    const g = b.fork(D, ({ at }) => {
      p = b.line(D + .05, { w, bare: true, thin: true, keys: [[0, 0], [D / 2, H], [D, 0], [D + .05, 0]] }); b.open(p, 1, .1, D - .1); b.open(p, -1, .1, D - .1); p.opens[1].push(all); b.pool(at.x + Math.cos(at.a) * D / 2, at.z + Math.sin(at.a) * D / 2, at.a, D - .5, b.w + .5)
    }, { enter: w, s: -.05, t: b.r(-.1, .1), plain: true })
    // The green rises towards the back, and sinks towards the cup. So whatever comes over ends near it.
    for (const a of [-.7, -.35, 0, .35, .7]) g.bumps.push({ s: Math.cos(a) * g.R, t: Math.sin(a) * g.R, rs: .62, rt: .62, h: .1 }); g.bumps.push({ s: -.05, t: 0, rs: g.R * 1.05, rt: g.R * 1.05, h: -.1 + d * .014 }); b.cupAt(g)
    b.hole.deco.push({ kind: 'rainbow', p: b.hole.patches.indexOf(p), s: 0, t: 0, L: D, w })
  } },
  yeti: { name: 'The yeti', make(b) {
    // It marches on the spot, and lifts one foot after the other. Under the one that is up one gets right to the cup. There is also a gap by the wall, on the other side.
    const { d } = b, W = b.r(1.95, 2.1), L = b.r(2.3, 2.6), q = b.pick([-1, 1]), s = b.r(.95, 1.1), o = [.24, .22, .2, .185][d], e = o + .035, gap = [.42, .36, .3, .27][d], f = b.r(0, TAU), keep = b.w; b.tee(b.line(b.r(1, 1.3))); b.arc(b.r(1, 1.2), b.side(70) * b.r(45, 80)); b.line(.25); const p = b.line(L, { w: W, flat: true }); b.w = keep
    b.bar(p, s, -q * W / 2, s, -q * (e + o + .03), .26); b.bar(p, s, q * (e + o + .03), s, q * (W / 2 - gap), .26); b.post(p, s, 0, .035)
    for (const k of [-1, 1]) b.mover(p, s, k * e, { kind: 'lift', y: .08, r: .07, len: o - .07, far: 0, w: 1, f: f + (k > 0 ? Math.PI : 0), foot: k }, 1.1 + d * .16)
    b.cup(p, s + b.r(.6, .8), -q * b.r(.2, .35)); if (d) b.post(p, s + .5, q * (W / 2 - gap * .6), .07)
    b.hole.deco.push({ kind: 'yeti', p: b.hole.patches.indexOf(p), s, t: 0, e })
  } },
  joust: { name: 'The joust', make(b) {
    // Two knights ride at each other, one on each side of the fence, and each rides aslant: near you he is by the fence, and at the far end by the wall, or the other way around.
    // So there is room to pass him on the one side and then on the other. The cup is behind the end of the fence.
    const { d } = b, W = [1.9, 1.78, 1.68, 1.6][d], L = b.r(3.1, 3.4), q = b.pick([-1, 1]), keep = b.w, far = b.r(.8, .9), f = b.r(0, TAU), m = L * .48, lean = [.2, .2, .19, .18][d] * b.m; b.tee(b.line(b.r(1, 1.3))); b.arc(b.r(1, 1.2), b.side(70) * b.r(45, 80)); b.line(.2); const p = b.line(L, { w: W, flat: true }); b.w = keep
    b.bar(p, .55, 0, L - .95, 0, .2); b.bar(p, L - .95, -q * .02, L - .8, -q * .34, .2)
    for (const e of [-1, 1]) b.mover(p, m, e * (W / 4 + .02), { kind: 'slide', a: p.a - Math.PI / 2 + lean * e, y: .1, r: .1 + d * .006, len: .1, far, w: 1.15, f: f + (e > 0 ? Math.PI : 0), knight: e }, 1 + d * .15)
    b.cup(p, L - .42, -q * b.r(.1, .25)); b.hole.deco.push({ kind: 'joust', p: b.hole.patches.indexOf(p), s: 0, t: 0, a: .55, b: L - .95 })
  } },
  hat: { name: 'The cowboy hat', make(b) {
    // The cup lies in the dent on top of the crown. Too soft rolls back down, and the brim, which curls up at both sides, brings it around again.
    const { d } = b, X = b.r(1.75, 1.9), Z = b.r(1.42, 1.52), H = [.2, .25, .3, .34][d]; b.tee(b.line(b.r(1, 1.3))); b.arc(b.r(1, 1.2), b.side(70) * b.r(45, 80)); const p = b.shape(round(a => 1 / Math.hypot(Math.cos(a) / X, Math.sin(a) / Z), 48)), m = p.mid
    p.bumps.push({ s: m, t: 0, rs: 1.12, rt: .86, h: H, p: .45 }, { s: m, t: 0, rs: .44, rt: .3, h: [-.07, -.06, -.05, -.042][d] }); for (const e of [-1, 1]) for (const u of [-.6, 0, .6]) p.bumps.push({ s: m + u, t: e * Z * (u ? .93 : 1), rs: .62, rt: .5, h: .1 })
    b.cup(p, m, 0); b.cupAt(p); b.hole.deco.push({ kind: 'hat', p: b.hole.patches.indexOf(p), s: m, t: 0, rs: 1.12, rt: .86, X, Z })
  } },
  pillar: { name: 'The pillar', make(b) {
    // A ramp, a gap, and on the other side a pillar of rock with a hollow top. Whoever lands on it has the cup at the bottom of the hollow.
    const { d } = b, W = Math.max(1, b.w), R = [1.15, 1.05, .98, .92][d], h = .5; b.shift(h); b.tee(b.line(b.r(1.2, 1.5)))
    kicker(b, b.r(1.5, 1.8), .8, .24, b.r(.75, .9) + d * .12, -.06, W); const e = b.maybe(.5) ? 1 : -1; go(b, 0, e * R * .36); const p = b.shape(round(() => R, 40), [], { enter: W, apart: 'open' }); p.bumps.push({ s: p.mid, t: 0, rs: R, rt: R, h: -.13 })
    b.zone(p, 'rough', p.mid - R * .62, 0, R * .32, R * .8, { box: true }); b.cup(p, p.mid + b.r(0, .06), 0); b.cupAt(p); if (d > 1) b.post(p, p.mid - R * .3, -e * R * .3, .08)
  } },
  stepup: { name: 'The leap of faith', make(b) {
    // Over the lava and up: the other side lies higher than the ramp. Too slow is as bad as a bad aim.
    const { d } = b, W = Math.max(1, b.w), g = b.r(.5, .62) + d * .07, up = .3 + d * .02; b.tee(b.line(b.r(1.2, 1.5)))
    kicker(b, b.r(1.5, 1.8), .75, up, g, up + .02 + d * .015, W + .05); const l = b.line(b.r(1.3, 1.5), { w: W + .25 }); l.opens[0].push(all); b.zone(l, 'rough', .8, 0, .3, l.w / 2, { box: true })
    const p = b.shape(outline(b, b.r(1.1, 1.25))); b.far(p, .36, b.r(.5, 1)); b.cupAt(p); if (d) b.strew(p, 1, .5, (s, t) => b.post(p, s, t, .08))
  } },
  rooftops: { name: 'The rooftops', make(b) {
    // From roof to roof, each a bit lower. One has to land on the next, so not too fast, and then turn.
    const { d } = b, n = 2 + (d > 0) + (d > 2), h = b.r(.17, .21), gap = [.12, .16, .2, .24][d]; b.shift(n * h); start(b, b.r(1.2, 1.5)); let q = b.maybe(.5) ? 1 : -1; b.last.opens[1].push(all)
    for (let i = 0; i < n; i++, q = -q) {
      const { x, y, z, a } = b.at, last = i === n - 1, X = last ? 1.15 : b.r(.72, .85), g = q * b.r(.5, .95); go(b, gap); b.at.y = y - h; b.last = null
      const Y = b.at.y, p = b.shape(last ? box(X, 1, .25) : round(() => X + .1, 8), last ? [] : [[g, .8]], { enter: 1.15, apart: 'open' }), e = .3; b.hole.hops.push({ a: [x, y, z], b: [x + Math.cos(a) * (gap + e), Y, z + Math.sin(a) * (gap + e)] })
      if (!last) { if (d) b.post(p, p.mid + .05, b.t(-q * .15), .08 + d * .01); b.door(p) } else { b.cup(p, p.mid + b.r(.3, .6), b.r(-.45, .45)); if (d) b.post(p, p.mid - .1, b.r(-.2, .2), .1) }
    }
  } },
  pen: { name: 'Over the hedge', make(b) {
    // The cup lies within a round hedge. One jumps in over it from a ramp, or rolls around it to the gap at the back.
    const { d } = b, W = b.r(2.2, 2.35), L = b.r(2.7, 2.9), h = .2, T = (b.maybe(.5) ? 1 : -1) * b.r(.34, .46), R = [.6, .55, .5, .46][d], o = [.42, .38, .35, .32][d], q = b.maybe(.5) ? 1 : -1; b.shift(h); b.tee(b.line(b.r(1.2, 1.5)))
    const r = b.line(1.3, { keys: [[0, h], [.65, h], [1.3, h + .12 + d * .02, 'k']] }); r.opens[1].push(all); b.at.y = 0; b.last = null; const p = b.line(L, { w: W, flat: true }); p.opens[0].push([-r.w / 2, r.w / 2]); const s = b.r(1.25, 1.4) + d * .06, g = q * b.r(.1, .7), n = 20
    for (let i = 0; i < n; i++) { const a = g + o / 2 / R + (TAU - o / R) * i / n, z = g + o / 2 / R + (TAU - o / R) * (i + 1) / n; b.bar(p, s + Math.cos(a) * R, T + Math.sin(a) * R, s + Math.cos(z) * R, T + Math.sin(z) * R) }
    b.hole.hops.push({ a: [r.world(1.3, 0)[0], h + .12, r.world(1.3, 0)[1]], b: [p.world(s, T)[0], 0, p.world(s, T)[1]] }); b.cup(p, s + .06, T)
  } },
  log: { name: 'The log', make(b) {
    // A round trunk that floats in the harbour. On its top one goes straight, and everything else rolls off it.
    const { d } = b, L = [1.55, 1.7, 1.85, 2][d] * b.r(.97, 1.05), w = [.62, .58, .54, .5][d], h = [.02, .03, .04, .05][d]; b.fork(L, ({ at }) => {
      const keep = b.w, p = b.line(L, { w, bare: true, thin: true, keys: [[0, -h], [L, -h]] }); b.at.y = 0; p.opens[1].push(all); p.bumps.push({ s: L / 2, t: 0, rs: 1e6, rt: w * .62, h }); b.hole.deco.push({ kind: 'log', p: b.hole.patches.indexOf(p), s: L / 2, t: 0, l: L, w, h })
      b.last = { meets: true, kind: 'line', w, opens: { 1: [] } }; b.w = keep; const m = L / 2; b.pool(at.x + Math.cos(at.a) * m, at.z + Math.sin(at.a) * m, at.a, L + .1, b.w + .4)
    }, { enter: w, s: b.r(-.1, .5) })
  } },
  corkscrew: { name: 'The corkscrew', make(b) {
    // A track that turns over sideways on its way. Only speed holds the ball in it where it hangs upside down.
    const { d } = b, run = .7, width = [.16, .14, .125, .11][d], D = b.r(2.7, 3.1), w = [.6, .56, .52, .5][d], r = [.3, .34, .38, .42][d], q = b.maybe(.5) ? 1 : -1; b.fork(D, ({ at }) => {
      const p = b.line(run, { w }); p.opens[1].push(all); b.last = null
      for (const e of [-1, 1]) { b.bar(p, .12, e * w / 2, run - .1, e * width); b.bar(p, run - .1, e * width, run, e * width) }
      const long = D - run + .12, pts = [], ups = [], n = 90, c = Math.cos(at.a), v = Math.sin(at.a), ease = u => u < .15 ? u * u / .3 : u > .85 ? .85 - (1 - u) ** 2 / .3 : u - .075
      for (let i = 0; i <= n; i++) { const u = i / n, g = ease(u) / ease(1) * TAU, l = u * long - .02, t = q * Math.sin(g) * r, y = r * (1 - Math.cos(g)); pts.push([at.x + c * (run + l) - v * t, BALL + y, at.z + v * (run + l) + c * t]); ups.push([v * q * Math.sin(g), Math.cos(g), -c * q * Math.sin(g)]) }
      b.hole.tracks.push(track(pts, ups, { loop: r, w: width })); const m = run + (D - run) / 2; b.pool(at.x + c * m, at.z + v * m, at.a, D - run + .1, b.w + .4)
    }, { enter: w })
  } },
  crevice: { name: 'The crevice', make(b) {
    // The road is split right across, and bends soon after. It takes speed to get over, and that speed has to come off the far wall the right way.
    const { d } = b, W = b.w + .1, g = [.2, .25, .3, .35][d], q = b.side(90), up = .07, { y } = b.at, L = b.r(1.5, 1.8); b.tee(b.line(b.r(1, 1.2), { w: W }))
    const p = b.line(L, { w: W, keys: [[0, y], [L - .5, y], [L, y + up, 'k']] }); p.opens[1].push(all); const { x, z, a } = b.at, c = Math.cos(a), n = Math.sin(a); b.pool(x + c * g / 2, z + n * g / 2, a, g + .1, W + 1.2); go(b, g); b.at.y = y; b.last = null
    b.hole.hops.push({ a: [x, y + up, z], b: [x + c * (g + .25), y, z + n * (g + .25)] }); const l = b.line(b.r(.5, .7), { w: W }); l.opens[0].push(all); b.corner(q, b.pick(['cut', 'round'])); b.line(b.r(.5, .9)); b.green({ R: b.r(1.05, 1.25) })
  } },


  slingshot: { name: 'The slingshot', make(b) {
    const { d } = b, R = b.r(1.75, 1.95); start(b, b.r(1.2, 1.6)); const p = b.disc(R), r = [.75, .85, .95, 1][d], g = b.r(-.4, .4), k = R - .42
    // Straight on it falls in. Past it, it is thrown around to the other side.
    b.zone(p, 'well', 0, 0, r, r, { v: 2.1 + d * .3 }); b.drop(p, 0, 0, .13 + d * .025); b.cup(p, Math.cos(g) * k, Math.sin(g) * k)
    for (const e of [-1, 1]) if (d > 1 || e > 0) { const a = g + e * b.r(.85, 1.2); b.post(p, Math.cos(a) * (R - .35), Math.sin(a) * (R - .35), .08, d > 1 ? 1.3 : 0) }
    if (d) p.opens.o.push([g + b.pick([-1, 1]) * b.r(1.3, 1.6), .25 + d * .08])
  } }
}
