// node rng/battleships/tests/rules.test.mjs
import assert from 'node:assert/strict'
import * as R from '../rules.js'
import * as Bots from '../bots.js'
import { isPic, pack, unpack } from '../draw.js'

let seed = 7
const rng = () => (seed = seed * 16807 % 2147483647) / 2147483647
const room = (k, cfg = {}) => {
  const S = R.lobby('0')
  S.cfg.m = 10
  while (S.cfg.m !== (cfg.m ?? 4)) R.nextOption(S, 'm')
  for (let i = 0; i < k; i++) R.join(S, String(i), 0)
  for (const p of S.players) p.pic = 'x'
  Object.assign(S.cfg, cfg)
  return S
}
const at = (S, ...zones) => S.players.forEach((p, i) => { p.zone = zones[i] })
const zone = z => ({ zone: z })

{ // faces differ, nine don't fit, and more players get a larger world
  const S = room(9)
  assert.equal(S.players.length, 8)
  assert.equal(new Set(S.players.map(p => p.face)).size, 8)
  assert.equal(S.cfg.n, 4)
  assert.equal(R.start(room(1), rng), false)
  const shy = room(2); shy.players[1].pic = ''; assert.equal(R.start(shy, rng), false, 'draws first')
  shy.players[1].on = false; assert.equal(R.start(shy, rng), false); assert.equal(shy.players.length, 2)
}
{ // colours: first come, first served
  const S = room(2), [a, b] = S.players
  assert.equal(a.face, 0); assert.equal(b.face, 1, 'the wish was taken')
  assert.equal(R.paint(S, '1', 0), false); assert.equal(R.paint(S, '1', 5), true); assert.equal(R.paint(S, '0', 5), false)
  for (const bad of [8, -1, 1.5, '2', undefined]) assert.equal(R.paint(S, '0', bad), false)
}
{ // pictures
  const dots = new Uint8Array(1024).map((_, i) => i % 3), pic = pack(dots)
  assert.ok(isPic(pic) && pic.length < 350); assert.deepEqual(unpack(pic), dots)
  assert.equal(pack(new Uint8Array(1024)), ''); assert.deepEqual(unpack(''), new Uint8Array(1024))
  const S = room(2)
  assert.equal(R.draw(S, '0', pic), true)
  for (const bad of [pic + 'A', pic.replace(/^./, '<'), 5, null, undefined]) assert.equal(R.draw(S, '0', bad), false)
  assert.equal(S.players[0].pic, pic)
  R.start(S, rng); assert.equal(R.draw(S, '0', ''), false, 'only before the game')
}
{ // how many ships of each length
  const S = room(2, { m: 10 }), was = R.lengths(S.cfg)
  assert.deepEqual(was, [5, 4, 3, 3, 2])
  R.nextCount(S, 5); assert.deepEqual(R.lengths(S.cfg), [5, 5, 4, 3, 3, 2])
  R.nextCount(S, 6); assert.equal(S.cfg.ships[6], undefined)
  // Whatever the host taps, there is a fleet, and it fits.
  for (const m of R.OPTIONS.m) {
    const S = room(2, { m })
    for (let i = 0; i < 300; i++) {
      R.nextCount(S, R.SHIPS[Math.floor(rng() * 4)])
      const list = R.lengths(S.cfg), sum = list.reduce((a, b) => a + b, 0)
      assert.ok(list.length > 0 && sum <= m * m / 2 && list.every(l => l <= m))
      const ships = R.fleet(S.cfg, rng)
      assert.deepEqual(ships.map(s => s.len), list)
      assert.ok(ships.every((s, i) => R.fits(s, ships.slice(0, i), m)))
    }
  }
  S.phase = 'move'; R.nextCount(S, 5); assert.equal(S.cfg.ships[5], 2)
}
{ // placing: the standard fleet, and only what fits
  const S = room(2, { m: R.DEFAULTS.m }); R.start(S, rng)
  assert.equal(S.phase, 'place')
  assert.deepEqual(S.players[0].ships.map(s => s.len), [5, 4, 3, 3, 2])
  const rows = [5, 4, 3, 3, 2].map((len, i) => ({ at: i * 10, len, down: false })), put = (ships, more) => R.place(S, '0', { game: 1, ships, ...more })
  assert.equal(put(rows), true); assert.deepEqual(S.players[0].ships, rows); assert.equal(S.players[0].ready, false)
  assert.equal(put(rows, { done: true }), true); assert.equal(S.players[0].ready, true)
  const but = s => [...rows.slice(0, 4), { ...rows[4], ...s }]
  for (const bad of [rows.slice(1), but({ at: 0 }), but({ at: 49 }), but({ at: 95, down: true }), but({ len: 1 }), but({ at: 1.5 }), but({ at: -1 }), [null], 'x']) assert.equal(put(bad), false)
  assert.equal(put(rows, { game: 2 }), false)
  assert.deepEqual(R.turn(rows[0], [], 10, 2), { at: 2, len: 5, down: true }, 'turns around the cell, kept inside')
  assert.deepEqual(R.turn({ at: 42, len: 3, down: false }, [], 10, 43), { at: 33, len: 3, down: true })
  assert.ok(R.fits(R.turn(rows[4], rows.slice(0, 4), 10), rows.slice(0, 4), 10))
  S.phase = 'move'; assert.equal(put(rows), false, 'too late')
}
{ // straight ahead only, unless the host allows more
  const S = room(2, { sight: 0 }); R.start(S, rng); at(S, 0, 5)
  const m = { game: 1, round: 1, cells: [0] }, zones = phase => { S.phase = phase; return [...Array(9).keys()].filter(z => R.valid(S, '0', { ...m, phase, zone: z })) }
  assert.deepEqual(zones('move'), [0, 1, 3], 'only next to it'); assert.deepEqual(zones('aim'), [1, 2, 3, 6])
  const next = z => [...Array(9).keys()].filter(b => R.near(z, b, S.cfg))
  assert.deepEqual(next(4), [1, 3, 5, 7]); assert.deepEqual(next(0), [1, 3])
  S.cfg.diagonal = 1
  assert.deepEqual(next(0), [1, 3, 4])
  assert.deepEqual(zones('move'), [0, 1, 3, 4]); assert.equal(zones('aim').length, 8)
}
{ // the script: in turn, nobody left out, never too long
  const S = room(8, { m: 10 }); R.start(S, rng); S.phase = 'aim'
  R.fire(S, { 0: { zone: S.players[1].zone, cells: [0] }, 1: { zone: S.players[0].zone, cells: [5] } }, rng)
  const { lines, shots, end } = R.script(S)
  assert.equal(lines.length, 2); assert.ok(lines[1].start >= lines[0].start + lines[0].length && shots.at(-1) + R.FLIGHT < end)
  for (const p of S.players) p.powers = ['rain']
  R.fire(S, Object.fromEntries(S.players.map(p => [p.id, { zone: (p.zone + 4) % 16, cells: [0, 1, 2, 3, 4], power: 'rain' }])), rng)
  assert.ok(R.fireTime(S) < 9500); assert.equal(R.script(S).lines.length, 8)
  S.shots = []; assert.equal(R.fireTime(S), 400)
}
{ // moves
  const S = room(3); R.start(S, rng); S.phase = 'move'; at(S, 0, 1, 8)
  const m = { game: 1, round: 1, phase: 'move' }
  assert.equal(R.valid(S, '0', { ...m, zone: 1 }), false, 'someone is there')
  assert.equal(R.valid(S, '0', { ...m, zone: 3 }), true); assert.equal(R.valid(S, '0', { ...m, zone: 9 }), false)
  R.move(S, { 0: zone(3) }, rng); assert.deepEqual(S.players.map(p => p.zone), [3, 1, 8])
  // Both want the middle: one may get it, nobody ends up far away or on another.
  const ends = new Set()
  for (let i = 0; i < 300; i++) {
    at(S, 3, 1, 8); R.move(S, { 0: zone(4), 1: zone(4) }, rng)
    const [a, b, c] = S.players.map(p => p.zone)
    assert.ok([3, 0, 4, 6].includes(a) && [1, 0, 2, 4].includes(b) && c === 8 && a !== b, [a, b, c].join())
    assert.deepEqual(S.players.map(p => p.bumped), [a !== 4, b !== 4, false])
    ends.add(a)
  }
  assert.equal(ends.size, 4)
}
{ // shots, kills, and who comes first
  const S = room(3, { when: 1 }); R.start(S, rng); at(S, 0, 1, 8); S.phase = 'aim'
  S.players.forEach(p => { p.ships = [{ at: 0, len: 2, down: false }] })
  R.fire(S, { 0: { zone: 1, cells: [0] }, 2: { zone: 1, cells: [0] }, 1: { zone: 0, cells: [5] } })
  assert.deepEqual(S.players.map(p => p.score), [1, 0, 1], 'both hit the same cell at once')
  assert.deepEqual(S.players[0].misses, [5])
  assert.equal(R.news(S), false); assert.deepEqual(S.news, { dead: [], gifts: [] })
  R.fire(S, { 0: { zone: 1, cells: [0] } }); assert.equal(S.players[0].score, 1, 'a known hit gives nothing')
  R.fire(S, { 0: { zone: 1, cells: [1] }, 1: { zone: 0, cells: [0] } })
  assert.equal(S.players[1].alive, true, 'shown at the next round')
  assert.equal(R.news(S, rng), true)
  assert.deepEqual(S.news.dead, [{ id: '1', by: ['0'] }]); assert.equal(S.players[0].kills, 1)
  assert.equal(S.players[1].score, 1, 'the dying still hit')
  assert.equal(S.news.gifts.length, 1); assert.deepEqual(S.players[0].powers, [S.news.gifts[0].kind])
  S.players[1].score = 99
  assert.deepEqual(R.ranking(S).map(r => [r.p.id, r.place]), [['0', 1], ['2', 2], ['1', 3]], 'alive first, whatever the hits')
  S.players[2].score = S.players[0].score; assert.deepEqual(R.ranking(S).map(r => r.place), [1, 2, 3], 'a kill decides')
  S.players[2].kills = 1
  assert.deepEqual(R.ranking(S).map(r => r.place), [1, 1, 3])
  Object.assign(S.players[2], { alive: false, died: 1 }); assert.deepEqual(R.ranking(S).map(r => r.p.id), ['0', '1', '2'], 'first to die is last')
}
{ // powers
  const S = room(2, { m: 10 }); R.start(S, rng); at(S, 0, 1); S.phase = 'aim'
  const [a, b] = S.players, m = { game: 1, round: 1, phase: 'aim', zone: 1 }
  b.ships = [{ at: 11, len: 3, down: false }, { at: 90, len: 2, down: false }]
  assert.equal(R.valid(S, '0', { ...m, cells: [5], power: 'bomb' }), false, 'has none')
  a.powers = ['bomb', 'torpedo', 'rain']
  assert.ok(R.valid(S, '0', { ...m, cells: [5], power: 'bomb' }) && !R.valid(S, '0', { ...m, cells: [5, 6], power: 'bomb' }) && !R.valid(S, '0', { ...m, cells: [5], power: 'x' }))
  assert.deepEqual([R.blast(0, 10).length, R.blast(55, 10).length, R.blast(5, 4)], [4, 9, [1, 4, 5, 6, 9]])
  R.fire(S, { 0: { zone: 1, cells: [0], power: 'bomb' } })
  assert.deepEqual([S.shots.length, b.hits, a.powers], [4, [11], ['torpedo', 'rain']])
  R.fire(S, { 0: { zone: 1, cells: [10, 11, 12, 13, 14], power: 'torpedo' } })
  assert.deepEqual([S.shots.length, b.hits, a.powers], [5, [11, 12, 13], ['rain']])
  R.news(S, rng); assert.equal(S.news.gifts.length, 1, 'a ship sunk')
  a.powers = ['rain']
  R.fire(S, { 0: { zone: 1, cells: [50, 51], power: 'rain' } }, rng)
  assert.equal(S.shots.length, 5); assert.equal(new Set(S.shots.map(s => s.cell)).size, 5); assert.deepEqual(a.powers, [])
  S.shots = []; R.news(S, rng); assert.equal(S.news.gifts.length, 0)
  for (const [gift, when, got] of [[0, 0, 0], [3, 0, 1], [3, 1, 0], [3, 2, 0]]) {
    Object.assign(S.cfg, { gift, when }); a.powers = []; b.hits = []
    R.fire(S, { 0: { zone: 1, cells: [11] } }); R.news(S, rng)
    assert.deepEqual(a.powers, got ? ['bomb'] : [], `${gift} ${when}`)
  }
}
{ // a line of shots: up to the longest ship, until the first miss
  const S = room(2, { m: 10 }); R.start(S, rng); at(S, 0, 1); S.phase = 'aim'
  const m = { game: 1, round: 1, phase: 'aim', zone: 1 }, ok = (...cells) => R.valid(S, '0', { ...m, cells })
  assert.ok(ok(5) && ok(5, 6, 7, 8, 9) && ok(5, 4) && ok(5, 15, 25) && ok(95, 85))
  for (const bad of [[], [9, 10], [5, 7], [5, 6, 5], [5, 6, 16], [0, 11], [0, 1, 2, 3, 4, 5], [95, 105], [0, -1], ['0'], [5, 5]]) assert.equal(ok(...bad), false, String(bad))
  assert.equal(R.valid(S, '0', { ...m, cells: 'x' }), false)
  const p = S.players[1]
  p.ships = [{ at: 10, len: 3, down: false }, { at: 50, len: 2, down: false }]
  R.fire(S, { 0: { zone: 1, cells: [10, 11, 12, 13, 14] } })
  assert.deepEqual(S.shots.map(s => s.hit), [true, true, true, false], 'the fifth is not shot')
  assert.deepEqual([p.hits, p.misses, S.players[0].score], [[10, 11, 12], [13], 3])
  R.fire(S, { 0: { zone: 1, cells: [12, 11] } }); assert.equal(S.players[0].score, 3, 'nothing for old hits')
  R.fire(S, { 0: { zone: 1, cells: [49, 50, 51] } }); assert.equal(S.shots.length, 1); assert.equal(S.players[0].score, 3)
  R.fire(S, { 0: { zone: 1, cells: [50, 51] } }); R.news(S)
  assert.deepEqual(S.news.dead, [{ id: '1', by: ['0'] }])
}
// The way with the most room for a ship.
const aim = (o, cell, cfg) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => R.line(cell, x, y, R.reach(cfg), cfg.m))
  .map(l => { const i = l.findIndex(c => o?.misses.includes(c)); return i > 0 ? l.slice(0, i) : l }).sort((a, b) => b.length - a.length)[0]
{ // bots: make way for people, choose only what is allowed, and end their games
  const S = room(8); S.players[3].bot = S.players[6].bot = true
  assert.equal(R.join(S, 'late', 0).id, 'late'); assert.deepEqual([S.players.length, S.players.some(p => p.id === '6')], [8, false])
  assert.equal(new Set(Array.from({ length: 30 }, () => Bots.portrait(rng))).size > 5 && isPic(Bots.portrait(rng)), true)
  for (const [k, n, m, diagonal] of [[2, 3, 10, 0], [4, 3, 10, 0], [4, 3, 6, 1], [3, 3, 4, 0], [8, 4, 4, 0], [4, 6, 5, 0], [5, 3, 3, 1]]) {
    let rounds = 0, darts = 0, used = 0
    const games = m > 6 ? 15 : 60
    for (let g = 0; g < games; g++) {
      const S = room(k, { n, m, diagonal, sight: g % 2 }); R.start(S, rng)
      while (!R.over(S) && S.round < 1000) {
        for (const phase of ['move', 'aim']) {
          S.phase = phase
          const picks = {}
          for (const p of R.alive(S)) {
            const a = picks[p.id] = Bots[phase](S, p, rng)
            assert.ok(R.valid(S, p.id, { ...a, game: S.game, round: S.round, phase }), JSON.stringify([phase, a, p]))
            if (a.power) used++
          }
          phase === 'move' ? R.move(S, picks, rng) : R.fire(S, picks, rng)
        }
        darts += S.shots.length
        R.news(S, rng)
      }
      assert.ok(S.round < 1000); rounds += S.round - 1
    }
    assert.ok(used > 0)
    console.log(`${k} bots, ${n}x${n} of ${m}x${m}: ${(rounds / games).toFixed(1)} rounds`)
  }
  const T = room(3); R.start(T, rng); T.players[1].bot = T.players[2].bot = true
  assert.equal(R.over(T), false); T.players[0].alive = false; assert.equal(R.over(T), true, 'only bots left')
}
// Whole games of simple players: always end, never share a zone.
for (const [k, n, m] of [[2, 3, 10], [4, 3, 10], [4, 3, 8], [4, 3, 6], [2, 3, 4], [3, 3, 4], [5, 3, 4], [8, 4, 4], [4, 3, 3], [4, 6, 5]]) {
  let rounds = 0, killed = 0
  for (let g = 0; g < 200; g++) {
    const S = room(k, { n, m }); R.start(S, rng)
    for (const p of S.players) {
      const cells = p.ships.flatMap(s => R.shipCells(s, m))
      assert.ok(new Set(cells).size === cells.length && cells.every(c => c >= 0 && c < m * m))
      for (const s of p.ships) if (!s.down) assert.ok(s.at % m + s.len <= m)
    }
    for (;;) {
      S.phase = 'move'
      let picks = {}
      for (const p of R.alive(S)) { const z = Math.floor(rng() * n * n); if (R.valid(S, p.id, { game: 1, round: S.round, phase: 'move', zone: z })) picks[p.id] = zone(z) }
      R.move(S, picks, rng)
      assert.equal(new Set(R.alive(S).map(p => p.zone)).size, R.alive(S).length)
      S.phase = 'aim'; picks = {}
      for (const p of R.alive(S)) {
        const o = R.alive(S).find(o => R.near(o.zone, p.zone, S.cfg))
        const all = [...Array(m * m).keys()].filter(c => !o || !o.hits.includes(c) && !o.misses.includes(c))
        const next = all.filter(c => o?.hits.some(h => [1, m].includes(Math.abs(h - c))))
        const list = next.length ? next : all
        const power = o && p.powers[0]
        picks[p.id] = { power, zone: o ? o.zone : (p.zone + n) % (n * n), cells: aim(o, list[Math.floor(rng() * list.length)], S.cfg).slice(0, power === 'bomb' ? 1 : 9) }
      }
      for (const id in picks) assert.ok(R.valid(S, id, { game: 1, round: S.round, phase: 'aim', ...picks[id] }))
      R.fire(S, picks, rng)
      assert.ok(R.fireTime(S) <= 9500)
      R.news(S, rng)
      if (R.over(S)) break
    }
    assert.ok(!S.cfg.rounds || S.round <= S.cfg.rounds + 1)
    rounds += S.round - 1; killed += k - R.alive(S).length
  }
  console.log(`${k} players, ${n}x${n} of ${m}x${m}: ${(rounds / 200).toFixed(1)} rounds, ${(killed / 200).toFixed(1)} killed`)
}
console.log('ok')
