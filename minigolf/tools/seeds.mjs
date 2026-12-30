// Finds the holes that are good to play: builds one after the other, lets the
// computer play each of them, and keeps those that can be done, with their par.
//   node minigolf/tools/seeds.mjs [holes for each place and difficulty]
// Has to run again whenever holes.js, field.js or physics.js change.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { SPOTS, KINDS, LEVELS, build, clash, kindOf } from '../holes.js'
import { judge } from '../bot.js'

if (isMainThread) {
  const N = +process.argv[2] || 152, jobs = SPOTS.flatMap(place => LEVELS.map((_, level) => ({ place, level, N }))), out = Object.fromEntries(SPOTS.map(p => [p, []]))
  await Promise.all(Array.from({ length: availableParallelism() }, () => new Promise((done, bad) => {
    const w = new Worker(fileURLToPath(import.meta.url)), next = () => { const j = jobs.shift(); if (j) w.postMessage(j); else w.terminate().then(done) }
    w.on('error', bad)
    w.on('message', r => { out[r.place][r.level] = r.good; console.log(r.place, r.level, r.says); next() })
    next()
  })))
  writeFileSync(new URL('../good.js', import.meta.url), `// Made by tools/seeds.mjs: holes that were played and found good. Each is its\n// seed, and in the last place its par.\nexport const GOOD = ${JSON.stringify(out, null, 1)}\n`)
} else parentPort.on('message', ({ place, level, N }) => {
  const kinds = Object.keys(KINDS), have = Object.fromEntries(kinds.map(k => [k, 0])), most = Math.ceil(N / kinds.length), good = [], no = {}
  let tried = 0
  // As many of each kind, so that a course can always have them all.
  for (let seed = 1; good.length < most * kinds.length && seed < 46655; seed++) {
    const k = kindOf(place, level, seed)
    if (have[k] >= most) continue
    const hole = build(place, level, seed), why = clash(hole) || judge(hole, 4, 60)
    tried++
    if (typeof why === 'string' || why.bad) { const w = `${k}: ${why.bad || why}`; no[w] = (no[w] || 0) + 1; continue }
    have[k]++; good.push(seed.toString(36) + why.par)
  }
  parentPort.postMessage({ place, level, good: good.join(' '), says: `${good.length} of ${tried}  ${JSON.stringify(no)}` })
})
