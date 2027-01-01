// Finds the holes that are good to play, and how hard each is: builds many, has
// the computer play all of them, as someone who plays well and as someone who
// plays now and then, and sorts them by what the strokes and the misses cost.
//   node minigolf/tools/seeds.mjs list            plays none, under a minute: only looks
//     that nothing collides and that there is a way, and guesses the par
//   node minigolf/tools/seeds.mjs [minutes]       plays each quickly, 10 minutes at most
//   node minigolf/tools/seeds.mjs well [how many]  takes its time, which is hours
// The quick one is for as long as the holes still change all the time. It starts with
// some of everything. What it does not get to is left for the next run.
// played.json keeps how each hole went, by what it is made of. So a run can go on
// where another one ended, and after a change only what is different is played again.
// Has to run again whenever holes.js, wild.js, field.js, physics.js or bot.js change.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { SPOTS, PLACES, PLAIN, KINDS, LEVELS, TIERS, LONGS, build, clash, crowded, bareRun, kindOf } from '../holes.js'
import { judge, straight, careless, aceable, Flow } from '../bot.js'

// Holes of each kind, for each way to make them. More rough ones, as even of
// those many turn out to be easy.
const MANY = [1, 1, 1, 1, 2, 2]
// How hard the holes of each level are, from and to. It is the same for all
// lengths, but for what the way alone costs on a longer one (WAY). What lies between
// two levels is left out: a hole that is played again may come out two points off.
const BANDS = [[0, 4], [5.5, 9], [10.5, 99]], WAY = [0, .7, 2.2, 4.2]
// What a list without playing takes each hole for, by how rough it was made.
const GUESS = [[0, 2], [2, 4], [5.5, 9], [10.5, 13], [13, 16], [16, 22]]
// No more than so many holes for each place, level and length, and of each kind.
// NARROW: the part of them that may be hard by being narrow, there are better ways.
// A plain idea may be there SAME times, a showpiece twice: the third one is boring.
// The carousel once, as a round has no second one.
const MOST = 64, SAME = 4, NARROW = .12

// These are only in one of three lists, and once: nice to see, but not often.
const RARE = new Set(['orchard'])

// How many strokes it has to take someone who does not aim, see careless(): by how
// rough it was made, and how many more on longer ones.
const AIM = [2, 2, 3, 3, 4, 4], MORE_AIM = [0, 1, 2, 3]

// What a hole is made of, and the rules it was played by.
const hash = t => { let a = 2166136261, b = 5381; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b, 33) ^ c } return (a >>> 0).toString(36) + (b >>> 0).toString(36) }
const RULES = (process.argv[2] === 'well' ? 'well' : 'quick') + hash(['physics', 'field', 'bot', 'shared'].map(f => readFileSync(new URL(`../${f}.js`, import.meta.url), 'utf8')).join())
const made = ({ patches, segs, posts, boxes, movers, pipes, tracks, pools, hops, cup, tee, low, g, period }) => hash(JSON.stringify([patches, segs, posts, boxes, movers, pipes, tracks, pools, hops, cup, tee, low, g, period], (k, v) => typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v))

if (isMainThread) {
  const list = process.argv[2] === 'list', well = list || process.argv[2] === 'well', k = well && +process.argv[3] || 1, until = well ? Infinity : Date.now() + (+process.argv[2] || 10) * 6e4, began = Date.now(), file = new URL('./played.json', import.meta.url), kept = existsSync(file) ? JSON.parse(readFileSync(file)) : {}, old = kept.rules === RULES ? kept.holes : {}, now = {}, all = {}
  const keep = () => { writeFileSync(new URL('./played.new', import.meta.url), JSON.stringify({ rules: RULES, holes: { ...old, ...now } }).replaceAll('],', '],\n')); renameSync(new URL('./played.new', import.meta.url), file) }
  // Long ones take longest and come first, so that nothing is left over at the end.
  // Few long ones are easy and few short ones hard, so of those it plays two or three of a kind.
  // In a hurry first every other kind everywhere, and then the rest.
  const jobs = (well ? [null] : [0, 1]).flatMap(half => [...LONGS.keys()].reverse().flatMap(long => [...TIERS.keys()].reverse().flatMap(tier => SPOTS.map(place => ({ place, tier, long, half, well, list, until, N: well ? list ? 3 : Math.max(1, Math.round((long > 2 ? 1 : MANY[tier]) * k)) : tier < 2 && long > 1 ? long : tier > 3 && long < 2 ? 2 : 1 })))))
  if (!well) jobs.sort((a, b) => a.half - b.half || (a.tier * 5 + a.long * 3) % 6 - (b.tier * 5 + b.long * 3) % 6)
  const total = jobs.length
  let done = 0, fresh = 0, last = Date.now()
  await Promise.all(Array.from({ length: availableParallelism() }, () => new Promise((end, bad) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: old }), next = () => { const j = jobs.shift(); if (j) w.postMessage(j); else w.terminate().then(end) }
    w.on('error', bad)
    w.on('message', r => {
      if (r.one) { now[r.one] = r.was; fresh++; if (Date.now() - last > 3e4) { last = Date.now(); keep() } return }
      (all[r.place + r.long] ||= []).push(...r.good); console.log(`${++done}/${total} ${(Date.now() - began) / 6e4 | 0} min, ${fresh} played`, r.place, r.tier, r.long, r.says); next()
    })
    next()
  })))
  if (!list) keep()
  const GOOD = Object.fromEntries(SPOTS.map(p => [p, LEVELS.map((_, level) => LONGS.map((_, long) => {
    const [from, to] = BANDS[level], had = {}, fit = all[p + long].map(h => ({ ...h, hard: Math.max(0, h.hard - WAY[long]) })).filter(h => h.hard >= from && h.hard <= to && !(level && h.bare)).sort((a, b) => a.hard - b.hard || a.seed - b.seed)
    // Of each kind some from its whole range, and then as many as there is room for.
    const kinds = Map.groupBy(fit, h => h.kind), even = (l, n) => l.length <= n ? l : Array.from({ length: n }, (_, i) => l[Math.round(i * (l.length - 1) / (n - 1 || 1))]), sort = l => l.sort((a, b) => a.hard - b.hard || a.seed - b.seed), most = [...kinds.values()].flatMap(l => even(l, PLAIN.has(l[0].kind) ? SAME : l[0].kind === 'carousel' ? 1 : 2)), wide = most.filter(h => h.style !== 'narrow'), some = even(sort([...even(sort(wide), MOST), ...even(sort(most.filter(h => h.style === 'narrow')), Math.round(Math.min(wide.length, MOST) * NARROW))]), MOST)
    console.log(p, LONGS[long].name, LEVELS[level].name, some.length, 'holes of', fit.length, new Set(some.map(h => h.kind)).size, 'kinds, hard', some[0]?.hard.toFixed(1), 'to', some.at(-1)?.hard.toFixed(1))
    return some.map(h => h.tier + Math.min(1295, Math.round(h.hard * 20)).toString(36).padStart(2, '0') + h.par + h.seed.toString(36)).join(' ')
  }))]))
  writeFileSync(new URL('../good.js', import.meta.url), `// Made by tools/seeds.mjs: holes that were played and found good, by place, level\n// and length, each time the easiest first. For how to read them see courses.js.\nexport const GOOD = ${JSON.stringify(GOOD, null, 1)}\n`)
} else parentPort.on('message', ({ place, tier, long, half, well, list, until, N }) => {
  const kinds = Object.keys(PLACES[place].kinds).filter((k, i) => tier >= (KINDS[k].from || 0) && (!RARE.has(k) || (tier + long + SPOTS.indexOf(place)) % 3 === 0) && (well || (i + tier + long) % 2 === half)), have = Object.fromEntries(kinds.map(k => [k, 0])), tries = { ...have }, seen = { ...have }, good = [], no = {}
  const dull = {}
  let tried = 0, clear = 0
  const most = well ? 5 : 3
  for (let seed = 1; seed < 46655 && kinds.some(k => have[k] < N && tries[k] < most * N && seen[k] < 25 * N); seed++) {
    const k = kindOf(place, tier, seed)
    if (RARE.has(k) && have[k]) continue
    if (!(k in have) || have[k] >= N || tries[k] >= most * N || seen[k]++ >= 25 * N) continue
    const hole = build(place, tier, seed, long), why = clash(hole)
    tried++
    if (why) { no[why] = (no[why] || 0) + 1; continue }
    // One that needs no aiming is no idea. One easy one may be like that.
    const flow = new Flow(hole), way = flow.dist(hole.tee.x, hole.tee.y - .03, hole.tee.z)
    if (way >= 99) { tries[k]++; no['no way'] = (no['no way'] || 0) + 1; continue }
    // Things on top of each other look like a mistake, and a long lane with nothing on
    // it is a way past all the others. On the three bridges the lane is not the way.
    if (crowded(hole)) { no.crowded = (no.crowded || 0) + 1; continue }
    if (bareRun(hole) > 2.5 && !['pier', 'pipes'].includes(hole.kind)) { no.bare = (no.bare || 0) + 1; continue }
    if ((careless(hole, flow, AIM[tier] + MORE_AIM[long]) < AIM[tier] + MORE_AIM[long] || !long && straight(hole) >= .3) && (tier > 1 || clear++)) { no.straight = (no.straight || 0) + 1; continue }
    // A hole in one should be possible on a short one. But a good idea that has none may stay.
    if (!long && tier < 4 && (dull[k] || 0) < 2 && !aceable(hole, flow)) { dull[k] = (dull[k] || 0) + 1; no['no ace'] = (no['no ace'] || 0) + 1; continue }
    if (list) {
      // How rough it was made stands for how hard it is.
      const [from, to] = GUESS[tier]
      good.push({ tier, seed, par: Math.max(2, Math.min(9, Math.round(1.6 + way * .09 + tier * .25))), hard: WAY[long] + from + (to - from) * Math.min(.99, .1 + have[k] * .25 + way / 100), kind: k, style: hole.style }); have[k]++; continue
    }
    const id = made(hole)
    let was = workerData[id]
    if (!was && Date.now() > until) { tries[k]++; no.later = (no.later || 0) + 1; continue }
    if (!was) { const j = judge(hole, !well); was = j.bad ? [j.bad] : [j.par, +j.hard.toFixed(2)]; parentPort.postMessage({ one: id, was }) }
    if (was.length < 2) { tries[k]++; no[was[0]] = (no[was[0]] || 0) + 1; continue }
    // Gently made ones may need little aim, but then they are only easy.
    have[k]++; good.push({ bare: tier < 2 && careless(hole, flow, 3) < 3, tier, seed, par: was[0], hard: was[1], kind: k, style: hole.style })
  }
  parentPort.postMessage({ place, tier, long, good, says: `${good.length} of ${tried} ${JSON.stringify(no)}` })
})
