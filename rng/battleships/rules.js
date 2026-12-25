import { isPic } from './draw.js'

// The rules, without network or page. The host runs them; all see the result.
// No blue: that is the sea. No red: that is a hit.
export const COLORS = ['#e2608f', '#a6cf3f', '#2f8f4e', '#ee8a2c', '#e6c02a', '#9a62d6', '#8a5a3c', '#a9a9a9']
export const MAX_PLAYERS = COLORS.length
// What each setting can be; the first list entry follows the last.
export const OPTIONS = {
  n: [3, 4, 5, 6], m: [3, 4, 5, 6, 8, 10], t: [5, 10, 15, 20, 30], rounds: [10, 20, 30, 0],
  diagonal: [0, 1], sight: [1, 2, 0], // the map shows everyone, their ships and hits too, or only who is near
  gift: [1, 2, 3, 4, 0], // any power, always the same one, or none
  when: [0, 1, 2]        // for any hit, a ship sunk, or a fleet sunk
}
export const DEFAULTS = { n: 3, m: 10, t: 10, rounds: 0, diagonal: 0, sight: 1, gift: 1, when: 0 }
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
// Next to each other: how far a fleet moves, and what a player sees in the fog.
export const near = (a, b, { n, diagonal }) => a !== b && inLine(a, b, { n, diagonal }) &&
  Math.abs(a % n - b % n) < 2 && Math.abs(Math.floor(a / n) - Math.floor(b / n)) < 2
// Fleets shoot along their row and column, or anywhere if the host allows.
export const inLine = (a, b, { n, diagonal }) => !!diagonal || a % n === b % n || Math.floor(a / n) === Math.floor(b / n)
export const sees = (a, b, cfg) => cfg.sight > 0 || near(a, b, cfg)
export const player = (S, id) => S.players.find(p => p.id === id)
export const alive = S => S.players.filter(p => p.alive)
export const shipCells = (s, m) => Array.from({ length: s.len }, (_, i) => s.at + i * (s.down ? m : 1))
export const isShip = (p, cell, m) => p.ships.some(s => shipCells(s, m).includes(cell))

export const lobby = host => ({ game: 0, phase: 'lobby', round: 0, host, cfg: { ...DEFAULTS, ships: usual(DEFAULTS.m) }, players: [], shots: [], news: null })

export function join(S, id, face) {
  let p = player(S, id)
  if (p) { p.on = true; return p }
  if (S.players.length >= MAX_PLAYERS) {
    // A bot makes way for a person.
    const bot = S.phase === 'lobby' ? S.players.findLastIndex(p => p.bot) : -1
    if (bot < 0) return
    S.players.splice(bot, 1)
  }
  const free = COLORS.map((_, i) => i).filter(i => !S.players.some(p => p.face === i))
  p = { id, face: free.includes(face) ? face : free[0], pic: '', on: true, alive: false, zone: -1, ships: [], hits: [], misses: [], score: 0, kills: 0, died: 0, powers: [], ready: false }
  S.players.push(p)
  fit(S)
  return p
}
export function draw(S, id, pic) {
  const p = player(S, id)
  if (!p || !isPic(pic) || p.pic === pic || !['lobby', 'end'].includes(S.phase)) return false
  p.pic = pic
  return true
}
// Whoever comes first has the colour.
export function paint(S, id, face) {
  const p = player(S, id)
  if (!p || !whole(face, COLORS.length) || !['lobby', 'end'].includes(S.phase) || S.players.some(o => o.face === face)) return false
  p.face = face
  return true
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

// Everyone here has drawn a picture, and there is someone to play with.
export const canStart = S => { const list = S.players.filter(p => p.on); return list.length > 1 && list.every(p => p.pic) }
export function start(S, rng = Math.random) {
  if (!canStart(S)) return false
  S.players = S.players.filter(p => p.on)
  fit(S)
  const zones = Array.from({ length: S.cfg.n ** 2 }, (_, i) => i)
  for (const p of S.players) {
    const zone = pick(zones, rng)
    zones.splice(zones.indexOf(zone), 1)
    Object.assign(p, { alive: true, zone, ships: fleet(S.cfg, rng), hits: [], misses: [], score: 0, kills: 0, died: 0, powers: [], ready: false, bumped: false })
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
  if (!p?.alive || !m || m.round !== S.round || m.game !== S.game || m.phase !== S.phase || !whole(m.zone, S.cfg.n ** 2)) return false
  if (S.phase === 'move') return m.zone === p.zone || near(p.zone, m.zone, S.cfg) && !alive(S).some(o => o !== p && o.zone === m.zone && sees(o.zone, p.zone, S.cfg))
  return S.phase === 'aim' && m.zone !== p.zone && inLine(p.zone, m.zone, S.cfg) && isLine(m.cells, S.cfg) &&
    (!m.power || p.powers.includes(m.power) && (m.power !== 'bomb' || m.cells.length === 1))
}

// Two for one place: chance sends each to a free zone next to it, back to
// where it came from, or lets it through.
export function move(S, picks, rng = Math.random) {
  const list = alive(S), want = new Map(list.map(p => [p, picks[p.id]?.zone ?? p.zone])), taken = new Set(), lost = []
  S.moves = list.map(p => ({ id: p.id, from: p.zone, want: want.get(p) }))
  for (const p of list) {
    const z = want.get(p)
    if (z !== p.zone && list.some(o => o !== p && (o.zone === z || want.get(o) === z))) lost.push(p); else taken.add(z)
  }
  // Nobody loses the place they could go back to.
  const home = new Set(lost.map(p => p.zone))
  for (const p of list) if (!lost.includes(p)) p.zone = want.get(p)
  for (const p of lost) {
    const from = p.zone
    p.zone = pick(Array.from({ length: S.cfg.n ** 2 }, (_, z) => z).filter(z => z === from || near(from, z, S.cfg) && !taken.has(z) && !home.has(z)), rng)
    taken.add(p.zone)
  }
  for (const p of list) p.bumped = p.zone !== want.get(p)
}

// What attacking earns, one use each:
//   torpedo  the whole line is shot, misses don't stop it
//   bomb     a square of 3x3 around one cell, a cross on small boards
//   rain     the line, and four cells more at random
export const POWERS = ['torpedo', 'bomb', 'rain']
const MOST = 3, DROPS = 4, STEP = 280
export function blast(cell, m) {
  const x = cell % m, y = Math.floor(cell / m), cells = []
  for (let v = y - 1; v <= y + 1; v++) for (let u = x - 1; u <= x + 1; u++)
    if (u >= 0 && v >= 0 && u < m && v < m && (m > 6 || u === x || v === y)) cells.push(v * m + u)
  return cells
}
export const targets = (a, m) => a.power === 'bomb' ? blast(a.cells[0], m) : a.cells
function gift(S, p, rng) {
  if (!S.cfg.gift || !p.alive || p.powers.length >= MOST) return
  const kind = S.cfg.gift === 1 ? pick(POWERS, rng) : POWERS[S.cfg.gift - 2]
  p.powers.push(kind)
  S.news.gifts.push({ id: p.id, kind })
}

// A line of shots goes on until the first miss. What others hit in the same
// round changes nothing for it, so the dying still hit.
export function fire(S, picks, rng = Math.random) {
  const { m } = S.cfg, list = alive(S), marks = o => new Set([...o.hits, ...o.misses]), before = new Map(list.map(p => [p, marks(p)]))
  S.shots = []
  let line = 0
  for (const p of list) {
    const a = picks[p.id]
    if (!a) continue
    const o = list.find(o => o !== p && o.zone === a.zone)
    let at = 0
    const shoot = (cell, next) => {
      // A cell hit in an earlier round counts for nothing, but the line passes.
      const hit = !!o && isShip(o, cell, m), fresh = !!o && !before.get(o).has(cell)
      S.shots.push({ by: p.id, line, at, zone: a.zone, cell, hit, fresh, on: hit ? o.id : null })
      at += next
      if (fresh && !marks(o).has(cell)) (hit ? o.hits : o.misses).push(cell)
      if (hit && fresh) p.score++
      return hit
    }
    const used = p.powers.indexOf(a.power)
    if (used >= 0) p.powers.splice(used, 1)
    if (a.power === 'bomb') targets(a, m).forEach(c => shoot(c, 50))
    else for (const c of a.cells) if (!shoot(c, STEP) && a.power !== 'torpedo') break
    if (a.power === 'rain') {
      const rest = Array.from({ length: m * m }, (_, c) => c).filter(c => !a.cells.includes(c) && !(o && before.get(o).has(c)))
      for (let i = 0; i < DROPS && rest.length; i++) shoot(rest.splice(Math.floor(rng() * rest.length), 1)[0], 110)
    }
    line++
  }
}

// Nobody has to watch bots fight it out.
export const over = S => alive(S).length < 2 || alive(S).every(p => p.bot) || S.cfg.rounds > 0 && S.round > S.cfg.rounds
// Start of a round: who died in the last one, and what the attackers earned.
export function news(S, rng = Math.random) {
  const { m, when } = S.cfg, list = alive(S), hits = S.shots.filter(s => s.hit && s.fresh)
  const sunk = p => p.ships.map(s => shipCells(s, m)).filter(cells => cells.every(c => p.hits.includes(c)))
  const dead = list.filter(p => sunk(p).length === p.ships.length).map(p => ({ id: p.id, by: [...new Set(hits.filter(s => s.on === p.id).map(s => s.by))] }))
  for (const d of dead) {
    Object.assign(player(S, d.id), { alive: false, died: S.round, powers: [] })
    for (const id of d.by) player(S, id).kills++
  }
  S.news = { dead, gifts: [] }
  for (const p of list) {
    const mine = hits.filter(s => s.by === p.id)
    const earned = when === 0 ? mine.length > 0 : when === 2 ? dead.some(d => d.by.includes(p.id))
      : mine.some(s => sunk(player(S, s.on)).some(cells => cells.includes(s.cell)))
    if (earned) gift(S, p, rng)
  }
  S.round++
  return dead.length > 0
}
// The last one afloat is first. Kills, then hits, only decide between those who are level.
const level = (a, b) => (b.alive - a.alive) || (a.alive ? 0 : b.died - a.died) || b.kills - a.kills || b.score - a.score
export function ranking(S) {
  const list = S.players.filter(p => p.zone >= 0).sort(level)
  return list.map(p => ({ p, place: 1 + list.findIndex(o => !level(o, p)) }))
}

// How a round plays out on every screen, in ms: the fleets sail; then one
// attacker after the other takes aim, shoots, and sees what it did. With many
// of them the next one starts before the last is through.
export const SAIL = 1300
export const AIM = 450, FLIGHT = 420, REST = 650, LONGEST = 6000
export function script(S) {
  const lines = []
  for (const s of S.shots) (lines[s.line] ??= { by: s.by, zone: s.zone, hits: 0, last: 0 }, lines[s.line].hits += s.hit, lines[s.line].last = Math.max(lines[s.line].last, s.at))
  let sum = 0
  for (const l of lines) { l.start = sum; l.length = AIM + l.last + FLIGHT + REST; sum += l.length }
  const squeeze = Math.min(1, LONGEST / sum)
  for (const l of lines) l.start = 200 + l.start * squeeze
  return { lines, shots: S.shots.map(s => lines[s.line].start + AIM + s.at), end: Math.max(400, ...lines.map(l => l.start + l.length + 300)) }
}
export const fireTime = S => script(S).end
