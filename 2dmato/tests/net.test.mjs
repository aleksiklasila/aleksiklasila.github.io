// The same round for a host and a guest, over a bad phone network.
//   node --test 2dmato/tests/net.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { dice } from '../shared.js'
import { Game } from '../sim.js'
import { Mirror, welcome, news, take, feed, arrive, EVERY, PRESS } from '../sync.js'
import { Flow } from '../flow.js'
import { Link } from '../net.js'
import { Net, Jerks, script, pick } from './lossy.mjs'

function play(o = {}) {
  const random = Math.random
  Math.random = dice(o.seed ?? 5)
  try {
    const net = new Net(o), names = ['Host', 'Guest', 'Bot', 'Bob'], g = new Game({ mode: 'kills', goal: 999, seed: 7, crates: 3, players: names.map((name, k) => ({ name, color: '#fff', light: '#fff', look: k, bot: k !== 1, weapons: ['shotgun', 'bazooka'] })) })
    g.log = []
    const w = g.worms[1], link = arrive({}, w)
    w.far = () => feed(link, g)
    let m = null, sent = 0, had = 0
    const toGuest = t => { had += t.t === 'o' ? t.o.length : 0; m?.apply(t) }
    link.send = text => { sent += JSON.parse(text).o.length; net.sure('down', text, toGuest) }
    link.quick = text => o.slow ? net.sure('down', text, toGuest) : net.quick(text, toGuest)
    Mirror.prototype.now = () => net.now
    net.sure('down', welcome(g, 1), t => { m = new Mirror(t) })
    const acts = script(3), mine = new Jerks(), theirs = new Jerks(), off = [], shown = new Map(), presses = { jump: 0, rope: 0 }, told = { jump: 0, rope: 0 }
    let snaps = 0, lives = 0, truth = new Map()
    for (let t = 1; t < (o.steps ?? 3600); t++) {
      net.run(t)
      if (!(o.gone && t > o.gone[0] && t < o.gone[1])) g.step()
      if (!w.dead) truth.set(link.ack, [w.x, w.y])
      if (g.tick % EVERY === 0) news(g, [link])
      g.events.length = 0
      o.each?.(g, t, w)
      if (!m) continue
      const a = acts(t), { me } = m
      Object.assign(me.in, { x: a.x, y: a.y, aim: a.aim, fire: a.fire, hop: a.hop })
      if (!me.dead) { if (a.jump) { me.in.jump = 9; m.press |= PRESS.jump } if (a.rope) { me.in.rope = 1; m.press |= PRESS.rope } }
      const life = me.life, before = [me.x, me.y]
      m.step()
      if (m.seq % 2 === 0) { const text = JSON.stringify(m.pack()), f = i => take(link, i, g); o.slow ? net.sure('up', text, f) : net.quick(text, f) }
      if (me.dead || life !== lives) mine.cut()
      lives = life
      if (!me.dead) { m.veil(1); mine.add(me.x, me.y); shown.set(m.seq, [me.x, me.y]); m.veil(-1); if (Math.hypot(me.x - before[0], me.y - before[1]) > 9) snaps++ }
      const b = m.worms[2]
      if (b.dead) theirs.cut(); else theirs.add(b.x, b.y)
      m.events.length = 0
      if (t % 8 === 0) assert.ok(Number.isFinite(me.x + me.y + b.x + b.y))
    }
    for (const [n, [x, y]] of shown) { const h = truth.get(n); if (h) off.push(Math.hypot(h[0] - x, h[1] - y)) }
    // What is still on its way arrives, and then both have to be the same.
    news(g, [link])
    net.run(1e9)
    return { g, m, link, mine, theirs, off, snaps, sent, had }
  } finally { Math.random = random }
}
const say = (name, r) => `${name}: own off mean ${(r.off.reduce((a, b) => a + b, 0) / r.off.length).toFixed(2)} p95 ${pick(r.off, .95).toFixed(2)}, own jerks >3px ${r.mine.over(3)}, others' jerks >3px ${r.theirs.over(3)} p99 ${pick(r.theirs.l, .99).toFixed(2)}, delay ${r.m.flow.delay.toFixed(1)}, deep ${r.link.deep}`

test('on a good network a guest is where the host has them', t => {
  const r = play({ late: [30, 34], loss: 0 })
  t.diagnostic(say('good', r))
  assert.ok(pick(r.off, .9) < 1)
})

test('on a bad network it stays even, and nothing that happened is lost', t => {
  for (const loss of [.05, .1]) for (const seed of [1, 2, 3]) {
    const r = play({ loss, seed })
    t.diagnostic(say(`${loss * 100} % lost`, r))
    assert.equal(r.had, r.sent)
    assert.deepEqual(r.m.cells, r.g.cells, 'the ground is the same')
    assert.ok(pick(r.off, .5) < 1)
    assert.ok(r.mine.over(6) < 12, `${r.mine.over(6)} own`)
    assert.ok(r.theirs.over(6) < 12, `${r.theirs.over(6)} others`)
  }
})

test('without the fast way all goes the other one', () => {
  const r = play({ loss: .03, slow: true })
  assert.equal(r.had, r.sent)
  assert.deepEqual(r.m.cells, r.g.cells)
  assert.ok(r.link.ack > 2800)
})

test('steps come once each, in order, and a press is not lost', () => {
  const g = { round_: 1, stride(w) { done.push([w.in.x, w.in.jump, w.in.rope]); w.in.jump = w.in.rope = 0 } }, done = [], l = arrive({}, { in: {}, slots: [{}] })
  const e = (x, bits = 0) => [x, 0, 0, bits, 0]
  take(l, { i: 1, s: 1, q: [e(10), 2, e(20, 2)] }, g)
  take(l, { i: 1, s: 1, q: [e(10), 2, e(20, 2), e(30, 4)] }, g)
  // Of a round before, or nonsense.
  take(l, { i: 2, s: 6, q: [e(99)] }, g)
  for (const q of [null, [5], [[1, 2]], [e('a')], [[1, 2, 3, 4, null]], [e(40), 1e9]]) take(l, { i: 1, s: 1, q }, g)
  assert.equal(l.got, 60)
  for (let k = 0; k < 9; k++) feed(l, g)
  assert.deepEqual(done.slice(0, 5), [[.1, undefined, undefined], [.1, 0, 0], [.1, 0, 0], [.2, 9, 0], [.3, 0, 1]])
})

test('nobody gets faster than time by sending more', () => {
  const g = { round_: 1, stride() { n++ } }, l = arrive({}, { in: {}, slots: [{}] })
  let n = 0, s = 1
  for (let k = 0; k < 600; k++) { take(l, { i: 1, s, q: [[100, 0, 0, 0, 0], 9] }, g); s = l.got + 1; feed(l, g) }
  assert.ok(n < 600 * 1.16 + 30, `${n}`)
})

test('the host idles a guest that is gone, and goes on when they are back', () => {
  const g = { round_: 1, stride() { n++ } }, w = { in: {}, slots: [{}] }, l = arrive({}, w)
  let n = 0
  take(l, { i: 1, s: 1, q: [[100, 0, 0, 1, 0]] }, g)
  feed(l, g)
  for (let k = 0; k < 20; k++) feed(l, g)
  assert.deepEqual([n, w.in.x, w.in.fire], [1, 1, false])
  for (let k = 0; k < 5; k++) feed(l, g)
  assert.deepEqual([n, w.in.x], [6, 0])
  take(l, { i: 1, s: 1, q: [[100, 0, 0, 1, 0], [50, 0, 0, 0, 0]] }, g)
  feed(l, g)
  assert.deepEqual([n, w.in.x, l.ack], [7, .5, 2])
})

test('the delay grows with how uneven it is, and not for ever', () => {
  const even = new Flow(3), odd = new Flow(3), awful = new Flow(3), r = dice(4)
  for (let k = 0; k < 300; k += 3) { even.hear(k, k + 5); odd.hear(k, k + 5 + r() * 6); awful.hear(k, k + r() * 90) }
  assert.equal(even.delay, 6)
  assert.ok(odd.delay > 9 && odd.delay < 13, `${odd.delay}`)
  assert.equal(awful.delay, 21)
})

test('what is only good when new does not queue up', () => {
  const sent = [], c = { open: true, dataChannel: { bufferedAmount: 0 }, send: t => sent.push(t) }, l = new Link(c, 1e5)
  l.quick('a')
  c.dataChannel.bufferedAmount = 9000
  l.quick('b')
  l.fast = { readyState: 'open', bufferedAmount: 0, send: t => sent.push('fast ' + t) }
  l.quick('c')
  l.fast.bufferedAmount = 9000
  l.quick('d')
  assert.deepEqual(sent, ['a', 'fast c'])
})
