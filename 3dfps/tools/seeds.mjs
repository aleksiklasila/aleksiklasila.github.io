// Tries layouts and writes down which are good to play, so that no phone has to
// find out. Run it after changing how maps are made:
//   node 3dfps/tools/seeds.mjs [how many] [only these places ...]
import { writeFileSync } from 'node:fs'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { availableParallelism } from 'node:os'
import { sum } from './sum.mjs'
import { GOOD, SUMS } from '../good.js'

// The maps of a survival take longer to try, round by round, so fewer of them.
const { build, judge, SITES: ALL } = await import('../maps.js')
const only = process.argv.slice(3), SITES = Object.keys(ALL).filter(s => !only.length || only.includes(s)), MOST = s => (+process.argv[2] || 600) * (ALL[s].horde ? .4 : 1)
if (!isMainThread) {
  for (const [site, seed] of workerData) parentPort.postMessage([site, seed, judge(build(site, seed)).bad.length === 0])
} else {
  const jobs = SITES.flatMap(s => Array.from({ length: MOST(s) }, (_, i) => [s, i])), n = Math.max(1, availableParallelism() - 1), good = Object.fromEntries(SITES.map(s => [s, []]))
  await Promise.all(Array.from({ length: n }, (_, k) => new Promise((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, i) => i % n === k), argv: process.argv.slice(2) })
    w.on('message', ([site, seed, ok]) => { if (ok) good[site].push(seed) }); w.on('error', fail); w.on('exit', done)
  })))
  for (const s of SITES) good[s].sort((a, b) => a - b)
  const sums = Object.fromEntries(SITES.map(s => [s, sum(build(s, good[s][0]))])), all = Object.keys(ALL), of = (s, a, b) => a[s] ?? b[s]
  writeFileSync(new URL('../good.js', import.meta.url), `// Made by tools/seeds.mjs: the layouts that are good to play.\nexport const GOOD = {\n${all.map(s => `  ${s}: ${JSON.stringify(of(s, good, GOOD) || [])}`).join(',\n')}\n}\n// What the first of them has to look like, see tests/maps.test.mjs.\nexport const SUMS = { ${all.map(s => `${s}: ${of(s, sums, SUMS) || 0}`).join(', ')} }\n`)
  for (const s of SITES) console.log(s, good[s].length, 'of', MOST(s))
}
