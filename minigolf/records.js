// What was played: how each hole went, and which ones came lately.
// A hole keeps its name as long as it is made the same way.
export const idOf = h => h.place[0] + h.long + h.tier + h.seed.toString(36)
export const MEDALS = ['', 'Bronze', 'Silver', 'Gold', 'Hole in one']
// Bronze for getting in at all, silver for par, gold for less.
export const medal = (n, par) => !n ? 0 : n === 1 ? 4 : n < par ? 3 : n === par ? 2 : 1
const BEST = 3, LATELY = 60, KEPT = 400, VERSION = 6

export class Records {
  // data: { v, holes: { id: [how often it was played, [[strokes, who, day], ...], its par] }, kinds: [the last ones] }
  // The holes are in the order they were played in. Older versions were for other holes.
  constructor(data) { const o = data?.v === VERSION ? data : {}; this.v = VERSION; this.holes = o.holes && typeof o.holes === 'object' ? o.holes : {}; this.kinds = Array.isArray(o.kinds) ? o.kinds : [] }
  // Someone is through with a hole. n: strokes, or 0 when it is not to count.
  // Tells the best before, and whether this one is better.
  note(h, n, who, day) {
    const id = idOf(h), r = this.holes[id] || [0, [], h.par], was = r[1][0]?.[0] || 0
    delete this.holes[id]; this.holes[id] = r; r[0]++
    if (n) { r[1].push([n, who, day]); r[1].sort((a, b) => a[0] - b[0]); r[1].length = Math.min(BEST, r[1].length) }
    for (const k of Object.keys(this.holes).slice(0, -KEPT)) delete this.holes[k]
    return { was, record: !!n && (!was || n < was) }
  }
  best(h) { return this.holes[idOf(h)]?.[1][0]?.[0] || 0 }
  plays(h) { return this.holes[idOf(h)]?.[0] || 0 }
  list(h) { return this.holes[idOf(h)]?.[1] || [] }
  // A hole of this kind was there, so that another one comes next.
  met(h) { this.kinds.push(h.kind); this.kinds.splice(0, this.kinds.length - LATELY) }
  // What was played, the last one first: [id, par].
  get played() { return Object.entries(this.holes).map(([id, r]) => [id, r[2]]).reverse() }
}
