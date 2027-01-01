// A player who is a computer: it tries strokes out on a copy of the ball and
// takes the one that would still be good if it went a little wrong. It also
// finds out whether a hole can be played, and its par.
import { BALL, STEP, TAU, clamp, dice, speedOf, powerOf, LIMIT } from './shared.js'
import { Ball, roll } from './physics.js'

// How far it is to the cup from anywhere, along the ground.
export class Flow {
  constructor(hole) {
    this.hole = hole
    // Platforms are where one gets on, and hops tell where they go.
    hole.at()
    // Finer where the ways through are narrow.
    const gap = (hole.tier ?? hole.level) > 3 ? .15 : .24, nodes = this.nodes = [], cell = this.cell = new Map()
    for (const p of hole.patches) {
      const put = (s, t) => {
        if (!p.inside(s, t, -.03)) return
        const [x, z] = p.world(s, t), y = p.h(s, t)
        if (hole.taken(x, y + BALL, z, BALL * .8)) return
        const k = `${Math.floor(x / .5)},${Math.floor(z / .5)}`
        if (!cell.has(k)) cell.set(k, [])
        cell.get(k).push(nodes.length)
        nodes.push({ x, y, z, d: Infinity, sand: hole.zone(p, s, t)?.type === 'sand' })
      }
      if (p.kind === 'disc') { put(0, 0); for (let r = p.R - .07; r > .1; r -= gap * .9) { const n = Math.ceil(TAU * r / gap); for (let i = 0; i < n; i++) put(Math.cos(i / n * TAU) * r, Math.sin(i / n * TAU) * r) } }
      else { const n = Math.max(1, Math.ceil((p.L - .06) / gap)), m = Math.max(1, Math.ceil((p.w - .16) / gap)); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) put(.03 + (p.L - .06) * i / n, (p.w / 2 - .07) * (j / m * 2 - 1)) }
    }
    const { cup } = hole, open = []
    nodes.push({ x: cup.x, y: cup.y, z: cup.z, d: 0 })
    open.push(nodes.length - 1)
    // From the cup backwards: up a slope costs more, over an edge it only goes down.
    const heap = open
    while (heap.length) {
      const n = nodes[heap[0]], last = heap.pop()
      if (heap.length) {
        let i = 0
        for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && nodes[heap[c + 1]].d < nodes[heap[c]].d) c++; if (nodes[heap[c]].d >= nodes[last].d) break; heap[i] = heap[c]; i = c }
        heap[i] = last
      }
      if (n.done) continue
      n.done = true
      const go = (i, much) => { const m = nodes[i]; if (!m.done && n.d + much < m.d) { m.d = n.d + much; m.next = n; let k = heap.push(i) - 1; while (k) { const u = k - 1 >> 1; if (nodes[heap[u]].d <= m.d) break; heap[k] = heap[u]; k = u } heap[k] = i } }
      for (const i of this.around(n.x, n.z)) {
        const m = nodes[i], l = Math.hypot(m.x - n.x, m.z - n.z)
        if (m.done || l > Math.max(gap * 1.65, .32) || n.y - m.y > .06 + l * .75 || m.y - n.y > 1.6 || !this.clear(m, n)) continue
        go(i, l + (m.y - n.y > .35 ? 2.5 : 0) + Math.max(0, n.y - m.y) * 1.5 + (m.sand ? l : 0))
      }
      for (const p of hole.pipes) { const e = p.land || p.path.at(-1); if (Math.hypot(n.x - e[0], n.z - e[2]) < (p.land ? .45 : .3) && Math.abs(n.y - e[1]) < .2) for (const i of this.around(p.x, p.z)) if (Math.hypot(nodes[i].x - p.x, nodes[i].z - p.z) < .35 && Math.abs(nodes[i].y - p.y) < .15) go(i, .3) }
      for (const { a, b } of hole.hops) if (Math.hypot(n.x - b[0], n.z - b[2]) < .5 && Math.abs(n.y - b[1]) < .1) for (const i of this.around(a[0], a[2])) if (Math.hypot(nodes[i].x - a[0], nodes[i].z - a[2]) < .5 && Math.abs(nodes[i].y - a[1]) < .15) go(i, 1)
      for (const k of hole.tracks) { const e = k.pts.at(-1), p = k.pts[0]; if (Math.hypot(n.x - e[0], n.z - e[2]) < .3 && Math.abs(n.y - e[1]) < .15) for (const i of this.around(p[0], p[2])) if (Math.hypot(nodes[i].x - p[0], nodes[i].z - p[2]) < .3 && Math.abs(nodes[i].y - p[1]) < .15) go(i, k.long) }
    }
  }
  around(x, z) { const out = [], a = Math.floor(x / .5), b = Math.floor(z / .5); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = this.cell.get(`${a + i},${b + j}`); if (l) out.push(...l) } return out }
  clear(a, b) { const y = Math.max(a.y, b.y) + BALL + .01; for (const u of [.25, .5, .75]) if (this.hole.taken(a.x + (b.x - a.x) * u, y, a.z + (b.z - a.z) * u, .035)) return false; return true }
  at(x, y, z) {
    let best = null, d = 1e9
    for (const i of this.around(x, z)) { const n = this.nodes[i], l = Math.hypot(n.x - x, n.z - z) + Math.abs(n.y - y) * 2; if (l < d && n.d < Infinity) { d = l; best = n } }
    return best
  }
  dist(x, y, z) { const n = this.at(x, y, z); return n ? n.d + Math.hypot(n.x - x, n.z - z) : 99 }
}

// About how many strokes it still takes from somewhere.
const worth = d => d < .3 ? 1.02 : d < 5 ? 1.05 + d * .3 : 2.55 + (d - 5) * .12
const bell = rnd => (rnd() + rnd() + rnd() + rnd() - 2) * 1.75

export class Mind {
  // off: how far it misses by, in radians and in parts of the power.
  constructor(hole, rnd = Math.random, off = { a: .02, p: .035 }, flow = new Flow(hole)) { Object.assign(this, { hole, rnd, off, flow }); this.ghost = new Ball(hole, 0, 0, 0); this.ghost.rough = true }
  try(from, a, p, t) {
    const b = roll(this.ghost.put(from.x, from.y, from.z), a, speedOf(p), t)
    if (b.state === 'in') return 0
    if (b.state === 'out') return 1.1 + worth(this.flow.dist(from.x, from.y - BALL, from.z))
    return worth(this.flow.dist(b.x, b.y - BALL, b.z))
  }
  // Finds a stroke, a little at a time: each next() is about one try. when: from
  // what time on it could be made. Gives { a, p, t, v }.
  *think(from, when, tries = 130, few = 12, again = 6) {
    const { rnd, hole, flow } = this, { cup } = hole, all = [], wide = hole.period > 1 ? hole.period * 1.2 : 0
    const direct = Math.atan2(cup.z - from.z, cup.x - from.x), dist = Math.hypot(cup.z - from.z, cup.x - from.x), ways = []
    // Where the way goes that leads along the ground.
    let n = flow.at(from.x, from.y - BALL, from.z)
    for (let i = 0; n && i < 60; i++, n = n.next) if (i % 3 === 2) ways.push([Math.atan2(n.z - from.z, n.x - from.x), Math.hypot(n.z - from.z, n.x - from.x)])
    for (let i = 0; i < tries; i++) {
      let a, p
      const k = rnd()
      if (k < .3) { a = direct + bell(rnd) * .06; p = powerOf(Math.sqrt(2 * 1.05 * (dist + .1 + rnd() * .9) + rnd() * rnd() * 30)) }
      else if (k < .72 && ways.length) { const w = ways[rnd() * ways.length | 0]; a = w[0] + bell(rnd) * .09; p = powerOf(Math.sqrt(2 * 1.05 * w[1] + rnd() * rnd() * 45)) }
      else { a = rnd() * TAU; p = .15 + rnd() * .85 }
      p = clamp(p, .04, 1)
      const t = when + rnd() * wide
      all.push({ a, p, t, v: this.try(from, a, p, t) })
      yield
    }
    all.sort((x, y) => x.v - y.v)
    // The best ones once more, each a little off.
    const { off } = this, top = all.slice(0, few)
    for (const o of top) { let v = o.v; for (let i = 0; i < again; i++) { v += this.try(from, o.a + bell(rnd) * off.a, clamp(o.p * (1 + bell(rnd) * off.p), .02, 1), o.t + (rnd() - .5) * .2); yield } o.v = v / (again + 1) }
    return top.reduce((x, y) => y.v < x.v ? y : x)
  }
  slip(o) { return { ...o, a: o.a + bell(this.rnd) * this.off.a, p: clamp(o.p * (1 + bell(this.rnd) * this.off.p), .02, 1) } }
  best(...how) { const g = this.think(...how); for (;;) { const r = g.next(); if (r.done) return r.value } }
}

// Someone who plays now and then, and someone who plays well.
const SOME = { a: .036, p: .1 }, GOOD = { a: .015, p: .035 }
// Plays a hole some times: how many strokes it took, and how often it was out.
function games(hole, off, rounds, tries, limit, rnd, flow, must, ...check) {
  const { tee } = hole, mind = new Mind(hole, rnd, off, flow), all = []
  let outs = 0, first = null
  for (let i = 0; i < rounds; i++) {
    const b = new Ball(hole, tee.x, tee.y, tee.z)
    let n = 0, t = 0
    // Each plan for the tee is good for two rounds.
    if (i % 2 === 0) first = mind.best(tee, rnd() * 9, Math.round(tries * 1.5), ...check)
    while (b.state !== 'in' && n < limit) {
      const from = { x: b.x, y: b.y, z: b.z }, s = mind.slip(n ? mind.best(from, t, tries, ...check) : first)
      roll(b, s.a, speedOf(s.p), s.t); t = s.t + b.time; n++
      if (b.state === 'out') { n++; outs++; b.put(from.x, from.y, from.z) }
    }
    all.push(b.state === 'in' ? n : limit + 2)
    // Once is enough to know that it cannot be done.
    if (must && b.state !== 'in') break
  }
  return { mean: all.reduce((a, b) => a + b) / all.length, worst: Math.max(...all), least: Math.min(...all), outs: outs / all.length, mind }
}
// Says how a hole is. hard: the strokes it takes someone, with all that misses
// cost, and once more those that someone good would not have needed.
// quick: about ten times as fast. It says less surely how hard a hole is, but as
// surely that it can be done.
export function judge(hole, quick = false, rnd = dice(hole.seed * 31 + 7)) {
  const flow = new Flow(hole), { tee } = hole, way = flow.dist(tee.x, tee.y - BALL, tee.z), limit = LIMIT + 2 * (hole.long || 0) + ((hole.tier ?? hole.level) > 3 ? 6 : 0)
  if (way >= 99) return { bad: 'no way to the cup' }
  const good = quick ? games(hole, GOOD, 2, 28, limit, rnd, flow, true, 4, 3) : games(hole, GOOD, hole.long > 1 ? 3 : 4, 70, limit, rnd, flow, true)
  if (good.worst > limit) return { bad: 'not done' }
  const par = clamp(Math.round(good.mean + .2), 2, 9)
  // Whether it can be done with one stroke, and how likely by chance.
  let aces = 0
  const N = quick ? 45 : hole.long > 1 ? 90 : hole.long ? 200 : 500, { ghost } = good.mind
  for (let i = 0; i < N; i++) { const k = i % 3, a = k ? tee.a + bell(rnd) * (k === 1 ? .25 : .06) : rnd() * TAU; roll(ghost.put(tee.x, tee.y, tee.z), a, speedOf(.2 + rnd() * .8), rnd() * hole.period * 3); if (ghost.state === 'in') aces++ }
  if (!quick && aces === 0 && good.least >= par && par < 5) return { bad: 'no way under par' }
  if (aces / N > .3) return { bad: 'too easy' }
  const some = quick ? games(hole, SOME, 4, 12, limit, rnd, flow, false, 3, 2) : games(hole, SOME, hole.long > 1 ? 6 : 8, 45, limit, rnd, flow, false)
  return { way, par, good: good.mean, some: some.mean, outs: some.outs, aces: aces / N, hard: some.mean * 2 - good.mean, bad: '' }
}

// Whether it is enough to aim at the cup and hit it well: of some strokes straight at
// it, or just beside, how many go in. From 0 to 1.
export function straight(hole) {
  const { tee, cup } = hole, a = Math.atan2(cup.z - tee.z, cup.x - tee.x), far = Math.hypot(cup.z - tee.z, cup.x - tee.x), ball = new Ball(hole, 0, 0, 0)
  let most = 0
  // Any power counts, as one finds the right one after a try.
  for (const more of [.3, .9, 2, 4]) { let n = 0; for (const off of [-.012, 0, .012]) for (const t of [0, hole.period * .37]) if (roll(ball.put(tee.x, tee.y, tee.z), a + off, Math.sqrt(2 * 1.05 * (far + more)), t).state === 'in') n++; most = Math.max(most, n / 6) }
  return most
}

// Whether one stroke can be enough, if one finds it: along the way, at the cup, off any
// wall. It stops at the first one that goes in.
export function aceable(hole, flow = new Flow(hole), tries = 260, rnd = dice(hole.seed * 17 + 3)) {
  const { tee, cup } = hole, ball = new Ball(hole, 0, 0, 0), ways = [], direct = Math.atan2(cup.z - tee.z, cup.x - tee.x), l = Math.hypot(cup.z - tee.z, cup.x - tee.x)
  for (let n = flow.at(tee.x, tee.y - BALL, tee.z), i = 0; n && i < 40; i++, n = n.next) if (i % 3 === 2) ways.push(Math.atan2(n.z - tee.z, n.x - tee.x))
  for (let i = 0; i < tries; i++) { const k = i % 4, a = k === 0 ? direct + bell(rnd) * .08 : k === 1 && ways.length ? ways[rnd() * ways.length | 0] + bell(rnd) * .07 : direct + (rnd() - .5) * 3, v = Math.min(speedOf(1), Math.sqrt(2 * 1.05 * (l + .2 + rnd() * rnd() * 9))); if (roll(ball.put(tee.x, tee.y, tee.z), a, v, rnd() * hole.period).state === 'in') return true }
  return false
}

// The strokes of someone who does not think: always at full force to the furthest
// place in sight, and only softly when the cup is right there. If that is as good as
// anything, there is nothing to aim for, no wall to use and no slope to read.
export function careless(hole, flow = new Flow(hole), most = 12) {
  const { tee, cup } = hole, b = new Ball(hole, tee.x, tee.y, tee.z), over = (p, q) => {
    const l = Math.hypot(q.x - p.x, q.z - p.z), n = Math.ceil(l / .14), far = Math.max(p.y - BALL, q.y)
    for (let i = 1; i < n; i++) { const x = p.x + (q.x - p.x) * i / n, z = p.z + (q.z - p.z) * i / n, m = flow.at(x, p.y - BALL + (q.y - p.y + BALL) * i / n, z); if (!m || Math.hypot(m.x - x, m.z - z) > .3 || hole.taken(x, m.y + BALL + .01, z, .03)) return false }
    return far > -99
  }
  let t = 0
  for (let n = 1; n <= most; n++) {
    const from = { x: b.x, y: b.y, z: b.z }, sees = over(from, cup); let to = cup
    if (!sees) { let m = flow.at(b.x, b.y - BALL, b.z); if (!m) return most; to = m.next || m; for (let i = 0; m && i < 90; i++, m = m.next) if (i % 2 && over(from, m)) to = m }
    const l = Math.hypot(to.x - b.x, to.z - b.z), soft = Math.sqrt(2 * 1.05 * (l + .9))
    for (const v of [sees ? soft : speedOf(1), soft]) { roll(b, Math.atan2(to.z - from.z, to.x - from.x), v, t); t += b.time; if (b.state === 'in') return n; if (b.state !== 'out') break; b.put(from.x, from.y, from.z); n++ }
  }
  return most
}
