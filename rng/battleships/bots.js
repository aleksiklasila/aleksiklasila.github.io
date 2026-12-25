// Simple computer players, run by the host. They go by what a player in their
// place would see: who is in sight, and the marks on a fleet they can reach.
import { SIZE, pack } from './draw.js'
import { alive, inLine, lengths, line, near, reach, sees, shipCells, valid } from './rules.js'

const pick = (list, rng) => list[Math.floor(rng() * list.length)]
const all = n => Array.from({ length: n }, (_, i) => i)

export function move(S, p, rng = Math.random) {
  const { cfg } = S, seen = alive(S).filter(o => o !== p && sees(o.zone, p.zone, cfg))
  const free = all(cfg.n ** 2).filter(zone => valid(S, p.id, { game: S.game, round: S.round, phase: 'move', zone }))
  const close = free.filter(z => seen.some(o => inLine(z, o.zone, cfg)))
  return { zone: pick(close.length && rng() < .7 ? close : free, rng) }
}

// How many ways a ship could still lie on each cell, more so next to a hit.
function odds(hits, misses, cfg) {
  const { m } = cfg, sum = new Float64Array(m * m), hit = new Set(hits), miss = new Set(misses)
  for (const len of lengths(cfg)) for (const down of [false, true]) for (let at = 0; at < m * m; at++) {
    if ((down ? Math.floor(at / m) : at % m) + len > m) continue
    const cells = shipCells({ at, len, down }, m), found = cells.filter(c => hit.has(c)).length
    if (found < len && !cells.some(c => miss.has(c))) for (const c of cells) if (!hit.has(c)) sum[c] += 8 ** found
  }
  return sum
}

export function aim(S, p, rng = Math.random) {
  const { cfg } = S, { m } = cfg, seen = alive(S).filter(o => o !== p && inLine(o.zone, p.zone, cfg) && sees(o.zone, p.zone, cfg))
  // Someone in sight, rather the one hit most; else a shot into the dark.
  const o = seen.sort((a, b) => b.hits.length - a.hits.length)[rng() < .7 ? 0 : Math.floor(rng() * seen.length)]
  const zone = o ? o.zone : pick(all(cfg.n ** 2).filter(z => z !== p.zone && inLine(p.zone, z, cfg) && !near(z, p.zone, cfg)), rng)
    ?? pick(all(cfg.n ** 2).filter(z => z !== p.zone && inLine(p.zone, z, cfg)), rng)
  const sum = odds(o?.hits ?? [], o?.misses ?? [], cfg), open = all(m * m).filter(c => sum[c] > 0)
  if (!open.length) return { zone, cells: [Math.floor(rng() * m * m)] }
  // Now and then anywhere, so that they can be beaten.
  const best = Math.max(...sum), from = pick(rng() < .25 ? open : open.filter(c => sum[c] >= best * .8), rng)
  const ways = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => {
    const cells = line(from, x, y, reach(cfg), m), end = cells.findIndex(c => o?.misses.includes(c))
    return end > 0 ? cells.slice(0, end) : cells
  }).sort((a, b) => b.slice(1).reduce((s, c) => s + sum[c], 0) - a.slice(1).reduce((s, c) => s + sum[c], 0))
  const power = o && p.powers[0]
  return { zone, power, cells: power === 'bomb' ? [from] : ways[0] }
}

// A robot's face, never quite the same.
export function portrait(rng = Math.random) {
  const dots = new Uint8Array(SIZE * SIZE), box = (x, y, w, h, d) => { for (let v = y; v < y + h; v++) for (let u = x; u < x + w; u++) dots[v * SIZE + u] = d }
  const wide = 16 + 2 * Math.floor(rng() * 4), left = 16 - wide / 2, eye = 3 + Math.floor(rng() * 3), gap = 2 + Math.floor(rng() * 2), mouth = 6 + 2 * Math.floor(rng() * 3)
  box(15, 3, 2, 6, 1); box(14, 2, 4, 3, 1)                       // antenna
  box(left - 2, 14, wide + 4, 6, 1); box(left, 8, wide, 20, 1)   // ears, head
  if (rng() < .5) box(left + 2, 10, wide - 4, 16, 2)
  const ink = dots[12 * SIZE + 16] === 2 ? 1 : 2
  box(16 - gap - eye, 13, eye, eye, ink); box(16 + gap, 13, eye, eye, ink)
  box(16 - mouth / 2, 21, mouth, 2, ink)
  if (rng() < .5) for (let u = 16 - mouth / 2; u < 16 + mouth / 2; u += 2) box(u, 23, 1, 1, ink)
  return pack(dots)
}
