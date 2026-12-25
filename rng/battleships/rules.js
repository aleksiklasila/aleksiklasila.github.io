import { isPic } from './draw.js'

// The rules, without network or page. The host runs them; all see the result.
// Colours, and what stands there until the player has drawn something.
export const FACES = [
  ['🐙', '#e2557b'], ['🦈', '#4a5fe0'], ['🐢', '#3f9d52'], ['🦀', '#ee7a2c'],
  ['🐳', '#12a594'], ['🐠', '#d9a51f'], ['🦑', '#9a62d6'], ['🚤', '#77889a']
]
export const MAX_PLAYERS = FACES.length
// What each setting can be; the first list entry follows the last.
export const OPTIONS = {
  n: [3, 4, 5, 6], m: [3, 4, 5, 6, 8, 10], t: [5, 10, 15, 20, 30], rounds: [10, 20, 30, 0],
  hit: [1, 2, 3, 0], kill: [3, 4, 5, 0, 1, 2], coward: [1, 2, 3, 0], diagonal: [0, 1], marks: [0, 1]
}
export const DEFAULTS = { n: 3, m: 10, t: 10, rounds: 20, hit: 1, kill: 3, coward: 1, diagonal: 0, marks: 0 }
// Ten by ten is the board game.
const FLEETS = { 3: [2, 2], 4: [3, 2], 5: [3, 2, 2], 6: [3, 3, 2], 8: [4, 3, 3, 2], 10: [5, 4, 3, 3, 2] }
export const SHIPS = [5, 4, 3, 2]
const usual = m => Object.fromEntries(SHIPS.map(len => [len, FLEETS[m].filter(l => l === len).length]))
// The lengths of a fleet, longest first.
export const lengths = cfg => SHIPS.flatMap(len => Array(cfg.ships[len]).fill(len))
// The next count of ships of one length: up to five, and at most half the board in all.
export function nextCount(S, len) {
  const { cfg } = S
  if (S.phase !== 'lobby' || !SHIPS.includes(len) || len > cfg.m) return
  const rest = lengths(cfg).filter(l => l !== len), used = rest.reduce((a, b) => a + b, 0), n = cfg.ships[len] + 1
  cfg.ships[len] = n > 5 || used + n * len > cfg.m ** 2 / 2 ? (rest.length ? 0 : 1) : n
}
export const placeTime = S => S.cfg.m > 5 ? 60000 : 30000

const pick = (list, rng) => list[Math.floor(rng() * list.length)]
// Next to each other: what a player sees, and who counts as company.
export const near = (a, b, { n, diagonal }) => a !== b && inLine(a, b, { n, diagonal }) &&
  Math.abs(a % n - b % n) < 2 && Math.abs(Math.floor(a / n) - Math.floor(b / n)) < 2
// Fleets move and shoot along their row and column, or anywhere if the host allows.
export const inLine = (a, b, { n, diagonal }) => !!diagonal || a % n === b % n || Math.floor(a / n) === Math.floor(b / n)
export const player = (S, id) => S.players.find(p => p.id === id)
export const alive = S => S.players.filter(p => p.alive)
export const shipCells = (s, m) => Array.from({ length: s.len }, (_, i) => s.at + i * (s.down ? m : 1))
export const isShip = (p, cell, m) => p.ships.some(s => shipCells(s, m).includes(cell))

export const lobby = host => ({ game: 0, phase: 'lobby', round: 0, host, cfg: { ...DEFAULTS, ships: usual(DEFAULTS.m) }, players: [], shots: [], news: null })

export function join(S, id, face) {
  let p = player(S, id)
  if (p) { p.on = true; return p }
  if (S.players.length >= MAX_PLAYERS) return
  const free = FACES.map((_, i) => i).filter(i => !S.players.some(p => p.face === i))
  p = { id, face: free.includes(face) ? face : free[0], pic: '', on: true, alive: false, zone: -1, ships: [], hits: [], misses: [], score: 0, ready: false }
  S.players.push(p)
  fit(S)
  return p
}
export function draw(S, id, pic) {
  const p = player(S, id)
  if (!p || !isPic(pic) || p.pic === pic || S.phase !== 'lobby' && p.pic) return false
  p.pic = pic
  return true
}
export function nextFace(S, id) {
  const p = player(S, id)
  if (!p || S.phase !== 'lobby') return
  for (let i = 1; i < FACES.length; i++) {
    const f = (p.face + i) % FACES.length
    if (!S.players.some(o => o.face === f)) { p.face = f; return }
  }
}
// Room to move: a full 3x3 holds five.
function fit(S) { if (S.players.length > 5 && S.cfg.n < 4) S.cfg.n = 4 }
export function nextOption(S, key) {
  const list = Object.hasOwn(OPTIONS, key) && OPTIONS[key]
  if (!list || S.phase !== 'lobby') return
  S.cfg[key] = list[(list.indexOf(S.cfg[key]) + 1) % list.length]
  if (key === 'm') S.cfg.ships = usual(S.cfg.m)
  fit(S)
}

// Inside the board and not on another ship.
export function fits(s, others, m) {
  const x = s.at % m, y = Math.floor(s.at / m)
  if ((s.down ? y : x) + s.len > m) return false
  const cells = shipCells(s, m)
  return !others.some(o => shipCells(o, m).some(c => cells.includes(c)))
}
// Turned around the cell that was touched, or as near to it as there is room.
export function turn(s, others, m, cell = s.at) {
  const k = Math.max(0, shipCells(s, m).indexOf(cell)), down = !s.down
  const x = cell % m - (down ? 0 : k), y = Math.floor(cell / m) - (down ? k : 0)
  return Array.from({ length: m * m }, (_, at) => ({ at, len: s.len, down }))
    .filter(t => fits(t, others, m))
    .sort((a, b) => Math.hypot(a.at % m - x, Math.floor(a.at / m) - y) - Math.hypot(b.at % m - x, Math.floor(b.at / m) - y))[0] ?? s
}
// A player's own arrangement, before the first round.
export function place(S, id, m) {
  const p = player(S, id), want = lengths(S.cfg)
  if (S.phase !== 'place' || !p?.alive || m.game !== S.game || !Array.isArray(m.ships) || m.ships.length !== want.length) return false
  const ships = m.ships.map(s => ({ at: s?.at, len: s?.len, down: s?.down === true }))
  if (!ships.every((s, i) => s.len === want[i] && whole(s.at, S.cfg.m ** 2) && fits(s, ships.slice(0, i), S.cfg.m))) return false
  p.ships = ships
  p.ready = m.done === true
  return true
}

export function fleet(cfg, rng = Math.random) {
  const { m } = cfg, every = Array.from({ length: m * m * 2 }, (_, i) => ({ at: i >> 1, down: !(i & 1) }))
  for (;;) {
    const ships = []
    for (const len of lengths(cfg)) {
      const room = every.map(p => ({ at: p.at, len, down: p.down })).filter(s => fits(s, ships, m))
      if (!room.length) break
      ships.push(pick(room, rng))
    }
    if (ships.length === lengths(cfg).length) return ships
  }
}

export function start(S, rng = Math.random) {
  S.players = S.players.filter(p => p.on)
  if (S.players.length < 2) return false
  fit(S)
  const zones = Array.from({ length: S.cfg.n ** 2 }, (_, i) => i)
  for (const p of S.players) {
    const zone = pick(zones, rng)
    zones.splice(zones.indexOf(zone), 1)
    Object.assign(p, { alive: true, zone, ships: fleet(S.cfg, rng), hits: [], misses: [], score: 0, ready: false, bumped: false })
  }
  S.game++; S.round = 1; S.phase = 'place'; S.shots = []; S.news = null
  return true
}

// As many shots as the longest ship is long, in a row from the first one.
export const reach = cfg => lengths(cfg)[0]
export function line(from, dx, dy, n, m) {
  const x = from % m, y = Math.floor(from / m), cells = []
  for (let i = 0; i < n; i++) {
    const u = x + i * dx, v = y + i * dy
    if (u < 0 || v < 0 || u >= m || v >= m) break
    cells.push(v * m + u)
  }
  return cells
}
const isLine = (cells, cfg) => Array.isArray(cells) && cells.length > 0 && cells.length <= reach(cfg) && whole(cells[0], cfg.m ** 2) &&
  [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => String(line(cells[0], dx, dy, cells.length, cfg.m)) === String(cells))
const whole = (v, end) => Number.isInteger(v) && v >= 0 && v < end
export function valid(S, id, m) {
  const p = player(S, id)
  if (!p?.alive || !m || m.round !== S.round || m.game !== S.game || m.phase !== S.phase || !whole(m.zone, S.cfg.n ** 2) || !inLine(p.zone, m.zone, S.cfg)) return false
  if (S.phase === 'move') return !alive(S).some(o => o !== p && o.zone === m.zone && near(o.zone, p.zone, S.cfg))
  return S.phase === 'aim' && m.zone !== p.zone && isLine(m.cells, S.cfg)
}

// Two for one place, or a place that was taken in the fog: both, or the
// newcomer, land on a random free one.
export function move(S, picks, rng = Math.random) {
  const list = alive(S), want = new Map(list.map(p => [p, picks[p.id]?.zone ?? p.zone])), lost = []
  const taken = new Set()
  for (const p of list) {
    const z = want.get(p)
    p.bumped = z !== p.zone && list.some(o => o !== p && (o.zone === z || want.get(o) === z))
    if (p.bumped) lost.push(p); else taken.add(z)
  }
  const free = Array.from({ length: S.cfg.n ** 2 }, (_, i) => i).filter(i => !taken.has(i))
  for (const p of list) if (!p.bumped) p.zone = want.get(p)
  for (const p of lost) { const line = free.filter(z => inLine(p.zone, z, S.cfg)); p.zone = pick(line.length ? line : free, rng); free.splice(free.indexOf(p.zone), 1) }
}

// A line of shots goes on until the first miss. What others hit in the same
// round changes nothing for it, so the dying still hit.
export function fire(S, picks) {
  const list = alive(S), marks = o => new Set([...o.hits, ...o.misses]), before = new Map(list.map(p => [p, marks(p)]))
  S.shots = []
  let line = 0
  for (const p of list) {
    const a = picks[p.id]
    if (!a) continue
    const o = list.find(o => o !== p && o.zone === a.zone)
    for (const [step, cell] of a.cells.entries()) {
      // A cell hit in an earlier round gives no points, but the line passes.
      const hit = !!o && isShip(o, cell, S.cfg.m), fresh = !!o && !before.get(o).has(cell)
      S.shots.push({ by: p.id, line, step, zone: a.zone, cell, hit, fresh, on: hit ? o.id : null })
      if (fresh && !marks(o).has(cell)) (hit ? o.hits : o.misses).push(cell)
      if (!hit) break
      if (fresh) p.score += S.cfg.hit
    }
    line++
  }
}

export const over = S => alive(S).length < 2 || S.cfg.rounds > 0 && S.round > S.cfg.rounds
// Start of a round: who died in the last one, and who hides from everyone.
export function news(S) {
  const list = alive(S), hides = list.filter(p => !list.some(o => near(o.zone, p.zone, S.cfg)))
  const dead = list.filter(p => p.ships.every(s => shipCells(s, S.cfg.m).every(c => p.hits.includes(c)))).map(p => {
    const by = [...new Set(S.shots.filter(s => s.on === p.id && s.fresh).map(s => s.by))]
    return { id: p.id, by }
  })
  for (const d of dead) {
    player(S, d.id).alive = false
    for (const id of d.by) player(S, id).score += S.cfg.kill
  }
  S.round++
  const cowards = S.cfg.coward && !over(S) ? hides.filter(p => p.alive).map(p => p.id) : []
  for (const id of cowards) player(S, id).score -= S.cfg.coward
  S.news = { dead, cowards }
  return dead.length > 0 || cowards.length > 0
}

// How the shots play out on every screen, in ms.
export const FLIGHT = 750
export const shotAt = (S, i) => 250 + S.shots[i].line * Math.min(450, 1800 / (S.shots.at(-1).line + 1)) + S.shots[i].step * 450
export const fireTime = S => S.shots.length ? Math.max(...S.shots.map((_, i) => shotAt(S, i))) + FLIGHT + 1500 : 500
