// The computer's worms. They use the same inputs as a player.
import { ROCK, AIR, ZONE, turn } from './shared.js'

const CELL = 8
const wide = g => Math.ceil(g.w / CELL), high = g => Math.ceil(g.h / CELL)
const rand = (a, b) => a + Math.random() * (b - a)
// How fast they turn, how far they miss, how readily they shoot.
const LEVELS = [
  { turn: .035, miss: .3, trigger: .45 },
  { turn: .07, miss: .14, trigger: .8 },
  { turn: .13, miss: .05, trigger: 1 }
]

// What it takes to get through each square: dirt is slow, rock is closed.
function costs(g) {
  if (g.map && g.tick - g.map.at < 45) return g.map.cost
  const CW = wide(g), CH = high(g), cost = new Uint8Array(CW * CH)
  for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CW; cx++) {
    let dirt = 0, rock = 0
    for (let y = 1; y < CELL; y += 2) for (let x = 1; x < CELL; x += 2) {
      const c = g.cells[(cy * CELL + y) * g.w + cx * CELL + x]
      if (c === ROCK) rock++
      else if (c !== AIR) dirt++
    }
    cost[cy * CW + cx] = rock > 2 ? 0 : 1 + (dirt > 2) + (dirt > 9)
  }
  g.map = { at: g.tick, cost }
  return cost
}

// Distances to a point from everywhere, going around rocks.
function field(g, x, y) {
  const CW = wide(g), CH = high(g), cost = costs(g), dist = new Uint16Array(CW * CH).fill(65535)
  const start = Math.min(CH - 1, y / CELL | 0) * CW + Math.min(CW - 1, x / CELL | 0)
  dist[start] = 0
  const rings = [[start]]
  for (let d = 0; d < rings.length; d++) for (const c of rings[d] ?? []) {
    if (dist[c] !== d) continue
    const cx = c % CW
    for (const n of [cx ? c - 1 : -1, cx < CW - 1 ? c + 1 : -1, c - CW, c + CW]) {
      if (n < 0 || n >= CW * CH || !cost[n] || dist[n] <= d + cost[n]) continue
      dist[n] = d + cost[n];
      (rings[dist[n]] ??= []).push(n)
    }
  }
  return dist
}

// A few squares down the way to the target.
function ahead(w, dist, g) {
  const CW = wide(g), CH = high(g)
  let c = (w.y / CELL | 0) * CW + (w.x / CELL | 0)
  for (let k = 0; k < 4 && dist[c]; k++) {
    let best = c
    const cx = c % CW
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
      const n = c + v * CW + u
      if (cx + u < 0 || cx + u >= CW || n < 0 || n >= CW * CH) continue
      if (dist[n] < dist[best]) best = n
    }
    if (best === c) break
    c = best
  }
  return { x: (c % CW + .5) * CELL, y: ((c / CW | 0) + .5) * CELL }
}

const pick = list => { const a = [...list]; return a[Math.random() * a.length | 0] }

// A crate worth a detour. A trap looks just the same to a bot.
function wish(w, g) {
  const crates = [...g.crates.filter(c => c.kind !== 'ammo' && (c.kind !== 'health' || w.hp < g.full * .6)), ...g.shots.filter(s => s.def.look === 'trap' && s.owner !== w && !g.pals(s.owner, w) && w.hp < g.full * .6)]
  let best = null, near = w.hp < g.full * .6 ? 230 : 130
  for (const c of crates) { const d = Math.hypot(c.x - w.x, c.y - w.y); if (d < near) { near = d; best = c } }
  return best
}

export function think(w, g) {
  const i = w.in, ai = w.ai, level = LEVELS[w.level]
  i.x = i.y = 0
  i.fire = false
  i.aim = w.aim

  let t = null, near = Infinity
  for (const o of g.worms) {
    const d = Math.hypot(o.x - w.x, o.y - w.y)
    // Whoever can't be seen is found only up close.
    if (o !== w && !g.pals(o, w) && !o.dead && d < near && (!o.ghost || d < 45)) { near = d; t = o }
  }
  // With nobody to fight there is still the zone.
  if (!t && !g.zone) return
  t ??= { x: g.zone.x, y: g.zone.y, vx: 0, vy: 0 }

  ai.mood = (ai.mood ?? 0) - 1
  if (ai.mood <= 0) { ai.mood = rand(35, 90); ai.side = Math.random() < .5 ? -1 : 1; ai.slip = rand(-1, 1) * level.miss; ai.eager = Math.random() < level.trigger }
  if (!(g.tick % 60)) {
    ai.stuck = ai.px !== undefined && Math.hypot(w.x - ai.px, w.y - ai.py) < 9 ? (ai.stuck ?? 0) + 1 : 0
    ai.px = w.x; ai.py = w.y
  }

  const wall = g.between(w.x, w.y, t.x, t.y)
  let s = w.slots[w.cur]
  const risky = d => d.blast && near < d.blast * 1.7 + 6
  if (s.load || risky(s.def) || near > (s.def.reach ?? 190) || !(g.tick % 400)) {
    const good = pick([...w.slots.keys()].filter(k => !w.slots[k].load && !risky(w.slots[k].def) && near < (w.slots[k].def.reach ?? 190)))
    if (good !== undefined && good !== w.cur && !(g.tick % 12)) { w.cur = good; s = w.slots[good] }
  }

  const zone = g.zone, away = zone && Math.hypot(zone.x - w.x, zone.y - w.y)
  const d = s.def, fight = near < 190 && (wall === 0 || (d.blast || d.saw) && wall < 12 || d.through && wall < 60) && !(zone && away > 90 && near > 80)
  if (fight) {
    // Ahead of a moving target, and above it for what falls.
    const time = d.beam ? 0 : near / (d.top ? d.top * .8 : d.speed)
    const x = t.x + t.vx * time * .8, y = t.y + (t.ground ? 0 : t.vy * time * .4) - .5 * (d.grav ?? 0) * g.rules.gravity * time * time
    const want = Math.atan2(y - w.y, x - w.x) + ai.slip
    i.aim = w.aim + Math.max(-level.turn, Math.min(level.turn, turn(w.aim, want)))
    i.fire = ai.eager && !risky(d) && Math.abs(turn(i.aim, want)) < .12
    if (w.rope?.on && near < 60) i.rope = 1
    i.x = near < 45 ? Math.sign(w.x - t.x) : near > 120 ? Math.sign(t.x - w.x) : ai.side
    // Whoever holds the zone fights from inside.
    if (zone && away < ZONE + 10) i.x = Math.abs(zone.x - w.x) > 12 ? Math.sign(zone.x - w.x) : 0
    if (Math.random() < .015) i.jump = 4
    if (near > 110 && !w.rope && Math.random() < .01) hook(w, g, t.x, Math.min(t.y, w.y) - 60)
    return
  }

  if (zone && away < 12) return
  if (!ai.dist || g.tick % 30 === w.id * 5 % 30) {
    const to = wish(w, g) ?? (zone && !(near < 90) ? zone : t)
    ai.dist = field(g, to.x, to.y)
  }
  const to = ahead(w, ai.dist, g), dx = to.x - w.x, dy = to.y - w.y
  if (ai.stuck > 1) {
    // Something is in the way: try anything for a while.
    if (w.rope?.on && ai.mood < 5) i.rope = 1
    i.x = ai.side
    i.y = ai.stuck % 3 === 2 ? 1 : -1
    if (!w.rope && Math.random() < .05) hook(w, g, w.x + ai.side * 40, w.y - rand(20, 70))
    return
  }
  i.x = Math.abs(dx) > 2 ? Math.max(-1, Math.min(1, dx / 5)) : 0
  if (dy < -7) {
    i.y = -1
    if (!w.rope && !w.hop) hook(w, g, to.x + dx * .4, to.y - 26)
  } else if (w.rope?.on) i.rope = 1
  else if (dy > 7 && w.ground) i.y = 1
  i.aim = w.aim + Math.max(-level.turn, Math.min(level.turn, turn(w.aim, Math.atan2(dy, dx))))
}

function hook(w, g, x, y) {
  const a = Math.atan2(y - w.y, x - w.x), hit = g.cast(w.x, w.y, a, 130)
  if (!hit || hit.d < 12) return
  w.in.rope = 1
  w.in.ropeAim = a
}
