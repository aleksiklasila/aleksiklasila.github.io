// Finds the holes that are good to play, and how hard each is: builds many, has
// the computer play all of them, as someone who plays well and as someone who
// plays now and then, and sorts them by what the strokes and the misses cost.
//   node minigolf/tools/seeds.mjs [how many of each kind, against 1]
// Has to run again whenever holes.js, field.js or physics.js change.
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { SPOTS, KINDS, LEVELS, TIERS, LONGS, build, clash, kindOf } from '../holes.js'
import { judge } from '../bot.js'

// Holes of each kind, for each way to make them. More rough ones, as even of
// those many turn out to be easy.
const MANY = [1, 1, 2, 2]
// Which part of all holes each level gets, from the easiest to the hardest.
// There is a gap between them, so that one feels the next level.
const PARTS = [[0, .24], [.28, .5], [.56, .75], [.81, 1]]

if (isMainThread) {
  const k = +process.argv[2] || 1, began = Date.now(), all = {}
  // Long ones take longest and come first, so that nothing is left over at the end.
  const jobs = [...LONGS.keys()].reverse().flatMap(long => [...TIERS.keys()].reverse().flatMap(tier => SPOTS.map(place => ({ place, tier, long, N: Math.max(1, Math.round(MANY[tier] * k)) })))), total = jobs.length
  let done = 0
  await Promise.all(Array.from({ length: availableParallelism() }, () => new Promise((end, bad) => {
    const w = new Worker(fileURLToPath(import.meta.url)), next = () => { const j = jobs.shift(); if (j) w.postMessage(j); else w.terminate().then(end) }
    w.on('error', bad)
    w.on('message', r => { (all[r.place + r.long] ||= []).push(...r.good); console.log(`${++done}/${total} ${(Date.now() - began) / 6e4 | 0} min`, r.place, r.tier, r.long, r.says); next() })
    next()
  })))
  const GOOD = Object.fromEntries(SPOTS.map(p => [p, LEVELS.map((_, level) => LONGS.map((_, long) => {
    const l = all[p + long].sort((a, b) => a.hard - b.hard || a.seed - b.seed), n = l.length, some = l.slice(Math.round(PARTS[level][0] * n), Math.round(PARTS[level][1] * n))
    console.log(p, long, LEVELS[level].name, some.length, 'holes,', new Set(some.map(h => h.kind)).size, 'kinds, hard', some[0].hard, 'to', some.at(-1).hard)
    return some.map(h => h.tier + Math.min(1295, Math.round(h.hard * 20)).toString(36).padStart(2, '0') + h.par + h.seed.toString(36)).join(' ')
  }))]))
  writeFileSync(new URL('../good.js', import.meta.url), `// Made by tools/seeds.mjs: holes that were played and found good, by place, level\n// and length, each time the easiest first. For how to read them see courses.js.\nexport const GOOD = ${JSON.stringify(GOOD, null, 1)}\n`)
} else parentPort.on('message', ({ place, tier, long, N }) => {
  const kinds = Object.keys(KINDS), have = Object.fromEntries(kinds.map(k => [k, 0])), tries = { ...have }, good = [], no = {}
  let tried = 0
  for (let seed = 1; seed < 46655 && kinds.some(k => have[k] < N && tries[k] < 8 * N); seed++) {
    const k = kindOf(place, tier, seed)
    if (have[k] >= N || tries[k] >= 8 * N) continue
    const hole = build(place, tier, seed, long), why = clash(hole) || judge(hole)
    tried++
    if (typeof why === 'string' || why.bad) { if (typeof why !== 'string') tries[k]++; const w = why.bad || why; no[w] = (no[w] || 0) + 1; continue }
    have[k]++; good.push({ tier, seed, par: why.par, hard: +why.hard.toFixed(2), kind: k })
  }
  parentPort.postMessage({ place, tier, long, good, says: `${good.length} of ${tried} ${JSON.stringify(no)}` })
})
