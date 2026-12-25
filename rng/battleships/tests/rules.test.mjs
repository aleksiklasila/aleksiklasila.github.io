// node rng/battleships/tests/rules.test.mjs
import assert from 'node:assert/strict'
import * as R from '../rules.js'

let seed = 7
const rng = () => (seed = seed * 16807 % 2147483647) / 2147483647
const room = (k, cfg = {}) => {
  const S = R.lobby('0')
  S.cfg.m = 10
  while (S.cfg.m !== (cfg.m ?? 4)) R.nextOption(S, 'm')
  for (let i = 0; i < k; i++) R.join(S, String(i), 0)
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
{ // moves
  const S = room(3); R.start(S, rng); S.phase = 'move'; at(S, 0, 1, 8)
  const m = { game: 1, round: 1, phase: 'move' }
  assert.equal(R.valid(S, '0', { ...m, zone: 1 }), false, 'a neighbour is there')
  assert.equal(R.valid(S, '0', { ...m, zone: 8 }), true, 'the fog does not tell')
  assert.equal(R.valid(S, '0', { ...m, zone: 9 }), false)
  R.move(S, { 0: zone(4), 1: zone(4) }, rng)
  assert.ok(S.players[0].bumped && S.players[1].bumped && !S.players[2].bumped)
  assert.equal(new Set(S.players.map(p => p.zone)).size, 3)
  at(S, 0, 1, 8); R.move(S, { 0: zone(8) }, rng)
  assert.ok(S.players[0].bumped); assert.equal(S.players[2].zone, 8); assert.equal(S.players[1].zone, 1)
}
{ // shots, kills, cowards
  const S = room(3); R.start(S, rng); at(S, 0, 1, 8); S.phase = 'aim'
  const ship = [{ at: 0, len: 2, down: false }]
  S.players.forEach(p => { p.ships = ship })
  R.fire(S, { 0: { zone: 1, cell: 0 }, 2: { zone: 1, cell: 0 }, 1: { zone: 0, cell: 5 } })
  assert.deepEqual(S.players.map(p => p.score), [1, 0, 1], 'both hit the same cell at once')
  assert.deepEqual(S.players[0].misses, [5])
  assert.equal(R.news(S), true); assert.deepEqual(S.news, { dead: [], cowards: ['2'] })
  assert.equal(S.players[2].score, 0)
  R.fire(S, { 0: { zone: 1, cell: 0 } }); assert.equal(S.players[0].score, 1, 'a known hit gives nothing')
  R.fire(S, { 0: { zone: 1, cell: 1 }, 1: { zone: 0, cell: 0 } })
  assert.equal(S.players[1].alive, true, 'shown at the next round')
  R.news(S)
  assert.deepEqual(S.news.dead, [{ id: '1', by: ['0'] }])
  assert.equal(S.players[0].score, 5); assert.equal(S.players[1].score, 1, 'the dying still hit')
  assert.deepEqual(S.news.cowards, ['2'], 'the killer had a neighbour')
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
        const o = R.alive(S).find(o => R.near(o.zone, p.zone, n))
        const all = [...Array(m * m).keys()].filter(c => !o || !o.hits.includes(c) && !o.misses.includes(c))
        const next = all.filter(c => o?.hits.some(h => [1, m].includes(Math.abs(h - c))))
        const list = next.length ? next : all
        picks[p.id] = { zone: o ? o.zone : (p.zone + 1) % (n * n), cell: list[Math.floor(rng() * list.length)] }
      }
      R.fire(S, picks)
      assert.ok(R.fireTime(S) <= 5200)
      R.news(S)
      if (R.over(S)) break
    }
    assert.ok(S.round <= S.cfg.rounds + 1)
    rounds += S.round - 1; killed += k - R.alive(S).length
  }
  console.log(`${k} players, ${n}x${n} of ${m}x${m}: ${(rounds / 200).toFixed(1)} rounds, ${(killed / 200).toFixed(1)} killed`)
}
console.log('ok')
