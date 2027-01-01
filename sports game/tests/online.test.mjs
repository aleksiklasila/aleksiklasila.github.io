// Rooms without a net: what one sends the other gets a moment later.
import test, { mock, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { Party, Remote, GRACE, MOST, pack, movesFrom, stateFrom, namesFrom, likely } from '../online.js'
import { eventOf, racer, EVENTS, STEP } from '../events.js'
import { thumbsFor, ALL } from '../thumbs.js'

afterEach(() => mock.timers.reset())
const copy = m => JSON.parse(typeof m === 'string' ? m : JSON.stringify(m))
class Wire {
  constructor(on) { this.on = on; this.links = new Set(); this.closed = false }
  tell(m) { for (const l of this.links) l.send(JSON.stringify(m)) }
  close() { this.closed = true }
}
// A host, and guests that are connected to it by hand.
function rooms() {
  const ends = [], make = (c, on) => (ends.push(new Wire(on)), ends.at(-1)), log = []
  const host = new Party('', ['Host'], { change() { }, moves: l => log.push(l), ended() { } }, make)
  const wire = host.room; wire.on.ready('ABCDE')
  const meet = (p, token) => {
    const a = { token, cut: false }, b = { token: 'host', cut: false }
    a.send = a.quick = t => { if (!a.cut) p.room.on.message(b, copy(t)) }; b.send = b.quick = t => { if (!a.cut) wire.on.message(a, copy(t)) }
    wire.links.add(a); p.room.links.add(b); p.room.on.join(b); wire.on.join(a)
    return () => { a.cut = true; wire.links.delete(a); p.room.links.delete(b); wire.on.leave(a); p.room.on.leave(b) }
  }
  const guest = (names, token) => { const o = { moves: [], ended: '' }, p = new Party('ABCDE', names, { change() { }, moves: l => o.moves.push(...l), ended: t => { o.ended = t } }, make); p.seen = o; p.cut = meet(p, token); clearInterval(p.asks); return p }
  return { host, guest, meet, log }
}
const ks = p => p.mine.map(o => o.k)

test('two devices play a race and a throw, and have the same table', () => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  const { host, guest } = rooms(), g = guest(['Anna', 'Player 1'], 'a')
  assert.deepEqual(g.state.people.map(p => p.name), ['Host', 'Anna', 'Player 3'])
  host.begin(['sprint', 'shot'], 'normal')
  assert(g.state.phase === 'intro' && g.state.rivals.length === 3)
  g.ready(); assert.deepEqual(host.state.ready, [1])
  host.go()
  assert(g.state.phase === 'play' && g.state.set === host.state.set && g.state.at === host.state.at && g.state.seed === host.state.seed)
  const [a, b] = ks(g)
  g.reach([[a, 11, true], [b, null, false]]); host.reach([[0, 10.5, true]])
  mock.timers.tick(9000); assert.equal(host.state.phase, 'play', 'one still runs')
  g.reach([[a, 11, true], [b, 14, true]]); mock.timers.tick(3000)
  assert.equal(g.state.phase, 'results')
  assert.deepEqual(g.state.got[0].filter(o => o[0] >= 0), [[0, 10.5], [a, 11], [b, 14]])
  host.next(); assert(g.state.phase === 'intro' && g.state.n === 1)
  host.go(); host.reach([[0, 15, true]]); g.reach([[a, 12, true], [b, null, true]]); mock.timers.tick(3000)
  host.next(); assert.equal(g.state.phase, 'end'); assert.deepEqual(g.state.got, host.state.got)
  host.back(); assert.equal(g.state.phase, 'lobby')
  host.close(); assert.match(g.seen.ended, /closed/)
})
test('who loses the line is waited for, comes back to the same place, and is gone in the end', () => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  const { host, guest, meet } = rooms(), g = guest(['Anna'], 'a'), [k] = ks(g)
  host.begin(['shot'], 'off'); host.go(); host.reach([[0, 15, true]])
  g.cut(); assert.equal(host.person(k).here, 2)
  g.reach([[k, 12, true]]); mock.timers.tick(5000); assert.equal(host.state.phase, 'play')
  const cut = meet(g, 'a'); clearInterval(g.asks)
  assert(host.person(k).here === 1 && ks(g)[0] === k, 'the same one')
  mock.timers.tick(3000); assert.deepEqual(host.state.got[0], [[0, 15], [k, 12]], 'what was reached meanwhile counts')
  host.sport(0); host.go(); host.reach([[0, 15, true]]); cut()
  mock.timers.tick(GRACE); mock.timers.tick(3000)
  assert(host.state.phase === 'results' && host.person(k).here === 0); assert.deepEqual(host.state.got[0], [[0, 15], [k, null]])
})
test('a page loaded again in the middle does not lose what was reached', () => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  const { host, guest } = rooms(), g = guest(['Anna'], 'a'), [k] = ks(g)
  host.begin(['long'], 'off'); host.go(); g.reach([[k, 5.5, false]]); g.cut()
  const again = guest(['Anna'], 'a'); assert.deepEqual(ks(again), [k])
  again.reach([[k, null, true]]); host.reach([[0, 6, true]]); mock.timers.tick(3000)
  assert.deepEqual(host.state.got[0], [[0, 6], [k, 5.5]])
})
test('who comes late plays from the next sport on, who goes is not waited for', () => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  const { host, guest } = rooms(), g = guest(['Anna'], 'a')
  host.begin(['shot', 'long'], 'off'); host.go()
  const l = guest(['Late'], 'b'); assert(l.state.phase === 'play' && !l.state.take.includes(ks(l)[0]))
  host.reach([[0, 15, true]]); g.room.tell({ t: 'bye' }); mock.timers.tick(3000)
  assert.equal(host.state.phase, 'results')
  host.next(); host.go(); assert.deepEqual(l.state.take, [0, ks(l)[0]])
})
test('sitting out: one does not hold up the others, and all of them skip the sport', () => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  const { host, guest } = rooms(), g = guest(['Anna'], 'a'), [k] = ks(g)
  host.begin(['shot', 'long'], 'easy'); g.reach([[k, null, true, true]]); host.go(); host.reach([[0, 15, true]]); mock.timers.tick(3000)
  assert.equal(host.state.phase, 'results')
  host.sport(0); g.reach([[k, null, true, true]]); host.reach([[0, null, true, true]]); host.go()
  assert(host.state.n === 1 && host.state.phase === 'intro' && !host.state.got[0].length)
})
test('no more people than there is room for', () => {
  const { host, guest } = rooms(), four = ['A', 'B', 'C', 'D'], g = guest(four, 'a'), h = guest(four, 'b')
  assert(ks(g).length === 4 && ks(h).length === 3)
  assert.match(guest(['X'], 'c').seen.ended, /full/)
  assert.equal(new Set(host.state.people.map(p => p.c)).size, MOST); assert.equal(new Set(host.state.people.map(p => p.name)).size, MOST)
  g.call(['A']); assert.equal(ks(g).length, 1)
  for (const p of [host, g, h]) p.close()
})
test('nonsense from others does no harm', () => {
  const { host, guest } = rooms(), g = guest(['Anna'], 'a'), [k] = ks(g), say = m => g.room.tell(m)
  host.begin(['sprint'], 'off'); host.go()
  for (const l of [null, 'x', [[k]], [[0, 9.9, true]], [[k, 1, false]], [[k, '9', false]], [[k, -5, false]], [{}]]) say({ t: 'b', run: host.state.run, l })
  assert(!host.now.has(0) && host.now.get(k)[0] === null && !host.now.get(k)[1])
  say({ t: 'b', run: 99, l: [[k, 10, true]] }); assert(!host.now.get(k)[1])
  say({ t: 'hi', names: 'x' }); say({ t: 'hi', names: [] }); say({ t: 'hi', names: [7, '\n\u202eAnna\u0000 with a long name'] }); assert(host.state.people.every(p => p.name.length <= 12 && !/\p{C}/u.test(p.name)))
  assert.deepEqual(namesFrom(['a', 'b', 'c', 'd', 'e']).length, 4)
  const s = g.state; for (const m of [{}, { phase: 'x' }, { phase: 'play', run: 1, you: 1, n: 4, list: ['sprint'] }, { phase: 'play', run: 1, you: 1, n: 0, list: ['nothing'] }]) { assert.equal(stateFrom(m), undefined); g.room.on.message({}, { t: 's', ...m }) }
  assert.equal(g.state, s)
  assert(!likely(eventOf('sprint'), 3) && !likely(eventOf('long'), 99) && !likely(eventOf('long'), NaN) && !likely(eventOf('long'), 1e999))
  assert.deepEqual(movesFrom({ l: [[1, 2, 3], [1, 1, 1e999, 0, 5, 1, 0, 0], ['a', 1, 1, 0, 5, 1, 0, 0]] }), [])
  for (const p of [host, g]) p.close()
})
test('where others are goes around, but only from those whose people they are', () => {
  const { host, guest, log } = rooms(), g = guest(['Anna'], 'a'), h = guest(['Ben'], 'b')
  host.begin(['sprint'], 'off'); host.go()
  g.move([[ks(g)[0], 1, 5, 0, 8, 1, 0, 0], [0, 1, 99, 0, 8, 1, 0, 0]])
  assert.deepEqual(h.seen.moves, [[ks(g)[0], 1, 5, 0, 8, 1, 0, 0]]); assert.deepEqual(log[0], h.seen.moves); assert.equal(g.seen.moves.length, 0)
  for (const p of [host, g, h]) p.close()
})
test('a runner from far away is drawn where they are, in every race, with messages late and lost', () => {
  for (const e of EVENTS.filter(e => e.kind === 'race')) {
    const me = racer(e), far = new Remote(e), way = []; let n = 0, off = 0, jump = 0
    while (!me.done && n++ < 2e4) {
      const inp = { feet: n % 13 === 0 ? n % 26 ? 'l' : 'r' : '', hit: n % 400 === 0, held: false, let: false }
      me.step(STEP, inp)
      if (n % 10 === 0 && n % 70) { const m = JSON.parse(JSON.stringify(pack(1, me))); assert.equal(movesFrom({ l: [m] }).length, 1, `${e.id} ${m}`); way.push([n + 10, m]) }
      while (way[0]?.[0] <= n) far.hear(way.shift()[1])
      const was = far.x; far.step(STEP); jump = Math.max(jump, far.x - was); if (n > 240) off = Math.max(off, Math.abs(far.x - me.x))
    }
    assert(off < 1.6 && jump < .5, `${e.id} ${off} ${jump}`)
    far.end(me.result); far.step(STEP); assert(far.done && (me.result == null || far.x >= e.length))
  }
})
test('each button for thumbs says what it does', () => {
  assert.deepEqual([...ALL].sort(), EVENTS.map(e => e.id).sort())
  for (const p of ['run', 'hold', 'fly', 'plant', 'bends', 'sink', 'chain', 'ready', 'dip']) for (const e of EVENTS) { const l = thumbsFor(e.id, { phase: p }); assert(l.length === 3 && l[0] && l[1] && l.every(t => t.length < 9)); if (!e.act) assert(!l[2]) }
})
