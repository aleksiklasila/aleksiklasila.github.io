// The rules: whose turn it is, and what a stroke costs. Knows nothing of balls.
import { limitOf } from './shared.js'

export class Round {
  // whole: everyone plays a hole to its end before the next one starts.
  constructor(players, pars, whole = false) {
    this.players = players; this.pars = pars; this.whole = whole
    this.cards = players.map(() => [])
    this.order = players.map((_, i) => i)
    this.hole = -1
    this.next()
  }
  get now() { return this.order[this.turn] }
  get par() { return this.pars[this.hole] }
  get limit() { return limitOf(this.par) }
  // On to the next hole. Who did best on the last one starts, as is custom.
  next() {
    if (this.hole + 1 >= this.pars.length) return false
    const h = this.hole++
    if (h >= 0) { const was = [...this.order]; this.order.sort((a, b) => this.cards[a][h] - this.cards[b][h] || was.indexOf(a) - was.indexOf(b)) }
    this.strokes = this.players.map(() => 0); this.done = this.players.map(() => false)
    this.turn = 0
    return true
  }
  // how: 'in', 'still' or 'out', which costs one more.
  stroke(how) {
    const i = this.now
    this.strokes[i] = Math.min(this.limit, this.strokes[i] + (how === 'out' ? 2 : 1))
    if (how === 'in' || this.strokes[i] >= this.limit) { this.done[i] = true; this.cards[i][this.hole] = this.strokes[i] }
    const over = this.done.every(Boolean)
    if (!over && (this.done[i] || !this.whole)) do this.turn = (this.turn + 1) % this.order.length; while (this.done[this.now])
    return { player: i, done: this.done[i], picked: this.done[i] && how !== 'in', over, end: over && this.hole + 1 >= this.pars.length }
  }
  total(i) { return this.cards[i].reduce((a, b) => a + b, 0) }
  // Over or under par, for the holes one has finished.
  versus(i) { return this.cards[i].reduce((a, b, h) => a + b - this.pars[h], 0) }
  // Places: the same total is the same place.
  ranking() { const l = this.players.map((_, i) => ({ i, total: this.total(i), versus: this.versus(i) })).sort((a, b) => a.total - b.total); for (const o of l) o.place = l.findIndex(p => p.total === o.total) + 1; return l }
}
export const signed = n => n > 0 ? `+${n}` : n < 0 ? `−${-n}` : 'E'
export const term = (n, par) => n === 1 ? 'Hole in one!' : ({ '-3': 'Albatross!', '-2': 'Eagle!', '-1': 'Birdie!', 0: 'Par', 1: 'Bogey', 2: 'Double bogey' })[n - par] || (n < par ? 'Unbelievable!' : `${signed(n - par)}`)
