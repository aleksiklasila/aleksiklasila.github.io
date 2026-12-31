// Finds the holes that are good to play, and how hard each is: builds many, has
// the computer play all of them, as someone who plays well and as someone who
// plays now and then, and sorts them by what the strokes and the misses cost.
//   node minigolf/tools/seeds.mjs [how many of each kind, against 1] [a file]
// The file keeps what was played, so that a run can go on where another one ended.
// Has to run again whenever holes.js, field.js or physics.js change.
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { SPOTS, PLACES, PLAIN, KINDS, LEVELS, TIERS, LONGS, build, clash, kindOf } from '../holes.js'
import { judge } from '../bot.js'

// Holes of each kind, for each way to make them. More rough ones, as even of
// those many turn out to be easy.
const MANY = [1, 1, 1, 1, 2, 2]
// How hard the holes of each level are, from and to. It is the same for all
// lengths, but for what the way alone costs on a longer one (WAY). There is a gap
// between the levels, so that one feels the next one.
const BANDS = [[0, 3.1], [3.4, 5.9], [6.4, 9.6], [10.2, 13.8], [14.6, 99]], WAY = [0, .5, 1.2, 2.5]
// No more than so many holes for each place, level and length, and of each kind.
// NARROW: the part of them that may be hard by being narrow, there are better ways.
// A plain idea may be there SAME times, a showpiece twice: the third one is boring.
const MOST = 64, SAME = 4, NARROW = .12

if (isMainThread) {
  const k = +process.argv[2] || 1, began = Date.now(), file = process.argv[3], all = file && existsSync(file) ? JSON.parse(readFileSync(file)) : {}
  // Long ones take longest and come first, so that nothing is left over at the end.
  const jobs = [...LONGS.keys()].reverse().flatMap(long => [...TIERS.keys()].reverse().flatMap(tier => SPOTS.map(place => ({ place, tier, long, N: Math.max(1, Math.round((long > 2 ? 1 : MANY[tier]) * k)) })))).filter(j => !all[j.place + j.long]?.some(h => h.tier === j.tier)), total = jobs.length
  let done = 0
  await Promise.all(Array.from({ length: availableParallelism() }, () => new Promise((end, bad) => {
    const w = new Worker(fileURLToPath(import.meta.url)), next = () => { const j = jobs.shift(); if (j) w.postMessage(j); else w.terminate().then(end) }
    w.on('error', bad)
    w.on('message', r => { (all[r.place + r.long] ||= []).push(...r.good); if (file) writeFileSync(file, JSON.stringify(all)); console.log(`${++done}/${total} ${(Date.now() - began) / 6e4 | 0} min`, r.place, r.tier, r.long, r.says); next() })
    next()
  })))
  const GOOD = Object.fromEntries(SPOTS.map(p => [p, LEVELS.map((_, level) => LONGS.map((_, long) => {
    const [from, to] = BANDS[level], had = {}, fit = all[p + long].map(h => ({ ...h, hard: Math.max(0, h.hard - WAY[long]) })).filter(h => h.hard >= from && h.hard <= to).sort((a, b) => a.hard - b.hard || a.seed - b.seed)
    // Of each kind some from its whole range, and then as many as there is room for.
    const kinds = Map.groupBy(fit, h => h.kind), even = (l, n) => l.length <= n ? l : Array.from({ length: n }, (_, i) => l[Math.round(i * (l.length - 1) / (n - 1))]), sort = l => l.sort((a, b) => a.hard - b.hard || a.seed - b.seed), most = [...kinds.values()].flatMap(l => even(l, PLAIN.has(l[0].kind) ? SAME : 2)), wide = most.filter(h => h.style !== 'narrow'), some = sort([...even(sort(wide), MOST), ...even(sort(most.filter(h => h.style === 'narrow')), Math.round(Math.min(wide.length, MOST) * NARROW))])
    console.log(p, LONGS[long].name, LEVELS[level].name, some.length, 'holes of', fit.length, new Set(some.map(h => h.kind)).size, 'kinds, hard', some[0]?.hard.toFixed(1), 'to', some.at(-1)?.hard.toFixed(1))
    return some.map(h => h.tier + Math.min(1295, Math.round(h.hard * 20)).toString(36).padStart(2, '0') + h.par + h.seed.toString(36)).join(' ')
  }))]))
  writeFileSync(new URL('../good.js', import.meta.url), `// Made by tools/seeds.mjs: holes that were played and found good, by place, level\n// and length, each time the easiest first. For how to read them see courses.js.\nexport const GOOD = ${JSON.stringify(GOOD, null, 1)}\n`)
} else parentPort.on('message', ({ place, tier, long, N }) => {
  const kinds = Object.keys(PLACES[place].kinds).filter(k => tier >= (KINDS[k].from || 0)), have = Object.fromEntries(kinds.map(k => [k, 0])), tries = { ...have }, seen = { ...have }, good = [], no = {}
  let tried = 0
  for (let seed = 1; seed < 46655 && kinds.some(k => have[k] < N && tries[k] < 5 * N && seen[k] < 25 * N); seed++) {
    const k = kindOf(place, tier, seed)
    if (have[k] >= N || tries[k] >= 5 * N || seen[k]++ >= 25 * N) continue
    const hole = build(place, tier, seed, long), why = clash(hole) || judge(hole)
    tried++
    if (typeof why === 'string' || why.bad) { if (typeof why !== 'string') tries[k]++; const w = why.bad || why; no[w] = (no[w] || 0) + 1; continue }
    have[k]++; good.push({ tier, seed, par: why.par, hard: +why.hard.toFixed(2), kind: k, style: hole.style })
  }
  parentPort.postMessage({ place, tier, long, good, says: `${good.length} of ${tried} ${JSON.stringify(no)}` })
})
