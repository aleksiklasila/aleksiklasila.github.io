// What was played: how each hole went, and which ones came lately.
// A hole keeps its name as long as it is made the same way, whatever level it is in.
export const idOf = h => h.place[0] + h.long + h.tier + h.seed.toString(36)
export const MEDALS = ['', 'Bronze', 'Silver', 'Gold', 'Hole in one']
// Bronze for getting in at all, silver for par, gold for less.
export const medal = (n, par) => !n ? 0 : n === 1 ? 4 : n < par ? 3 : n === par ? 2 : 1
const BEST = 3

export class Records {
  // data: { holes: { id: [how often it was played, [[strokes, who, day], ...]] }, seen: [ids], late: [ids] }
  constructor(data) { const o = data && typeof data === 'object' ? data : {}; this.holes = o.holes && typeof o.holes === 'object' ? o.holes : {}; this.seen = Array.isArray(o.seen) ? o.seen : []; this.late = Array.isArray(o.late) ? o.late : [] }
  // Someone is through with a hole. n: strokes, or 0 when it is not to count.
  // Tells the best before, and whether this one is better.
  note(h, n, who, day) {
    const r = this.holes[idOf(h)] ||= [0, []], was = r[1][0]?.[0] || 0
    r[0]++
    if (n) { r[1].push([n, who, day]); r[1].sort((a, b) => a[0] - b[0]); r[1].length = Math.min(BEST, r[1].length) }
    return { was, record: !!n && (!was || n < was) }
  }
  best(h) { return this.holes[idOf(h)]?.[1][0]?.[0] || 0 }
  plays(h) { return this.holes[idOf(h)]?.[0] || 0 }
  list(h) { return this.holes[idOf(h)]?.[1] || [] }
  // A hole was there. all: the holes it belongs with. Once all of them were there
  // they are shuffled by halves: the half that came last has to wait for the other
  // one, so that nothing comes back soon.
  met(h, all) {
    const seen = new Set(this.seen), ids = new Set(all.map(idOf))
    // One that came again goes to the end, or it would soon come once more.
    seen.delete(idOf(h)); seen.add(idOf(h))
    if ([...ids].every(id => seen.has(id))) {
      const order = [...seen].filter(id => ids.has(id))
      this.late = [...this.late.filter(id => !ids.has(id)), ...order.slice(Math.ceil(order.length / 2))]
      for (const id of ids) seen.delete(id)
    }
    this.seen = [...seen]
  }
  // How many of these are done, and with which medals.
  tally(l) { const out = { all: l.length, done: 0, medals: [0, 0, 0, 0, 0] }; for (const h of l) { const m = medal(this.best(h), h.par); out.medals[m]++; if (m) out.done++ } return out }
}
