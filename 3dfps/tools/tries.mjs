// How often a layout that is drawn can be played, why not, and how long it takes to
// find that out. To look at after changing how maps are made:
//   node 3dfps/tools/tries.mjs [how many] [only these places ...]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { availableParallelism } from 'node:os'
import { SITES, MANY } from '../maps.js'
import { check } from '../find.js'

if (!isMainThread) {
  for (const [site, n] of workerData) {
    const r = { site, n, ok: 0, ms: 0, most: 0, kinds: {}, why: {}, extras: {} }
    for (let i = 0; i < n; i++) {
      const t = performance.now(), { bad, map } = check(site, Math.random() * MANY | 0), ms = performance.now() - t, k = r.kinds[map.kind] ??= [0, 0]
      r.ms += ms / n; r.most = Math.max(r.most, ms); k[1]++; for (const k in map.extras) r.extras[k] = (r.extras[k] || 0) + map.extras[k] / n
      if (!bad.length) { r.ok++; k[0]++ }
      for (const b of new Set(bad.map(b => b.replace(/\d+/g, '#')))) r.why[b] = (r.why[b] || 0) + 1
    }
    parentPort.postMessage(r)
  }
} else {
  const many = +process.argv[2] || 60, only = process.argv.slice(3), jobs = Object.keys(SITES).filter(s => !only.length || only.includes(s)).map(s => [s, many]), n = Math.max(1, availableParallelism() - 1)
  for (let k = 0; k < n; k++) new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, i) => i % n === k) }).on('message', r => console.log(`${r.site}: ${r.ok} of ${r.n} work, ${r.ms.toFixed(0)} ms each, ${r.most.toFixed(0)} at most, ${Object.entries(r.extras).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ')}\n  ${Object.entries(r.kinds).map(([k, [a, b]]) => `${k} ${a}/${b}`).join(', ')}\n  ${Object.entries(r.why).map(([k, v]) => `${k}: ${v}`).join(', ')}`))
}
