// The rules: whose turn it is, and what a stroke costs. Knows nothing of balls.
import { limitOf } from './shared.js'

// turns: 'one' stroke each, a 'whole' hole each, or 'all' at once. limit: after how
// many strokes the ball is picked up, 'normal', 'tight' or 'none'. out: what it
// costs to leave the course. score: fewest 'strokes', or most 'holes' won.
export const RULES = { turns: 'one', limit: 'normal', out: 1, score: 'strokes' }
export class Round {
  // pars: of the holes that are known, count: how many there will be. More pars come with next().
  constructor(players, pars, rules, count = pars.length) {
    this.count = count
    this.players = players; this.pars = pars; this.rules = { ...RULES, ...rules }
    this.cards = players.map(() => [])
    this.order = players.map((_, i) => i)
    this.hole = -1
    this.next()
  }
  get now() { return this.order[this.turn] }
  get par() { return this.pars[this.hole] }
  // The computer never goes on for ever.
  limit(i) { const { limit } = this.rules; return limit === 'tight' ? Math.max(6, this.par * 2) : limit === 'none' && !this.players[i].bot ? Infinity : limitOf(this.par) }
  get over() { return this.done.every(Boolean) }
  get end() { return this.over && this.hole + 1 >= this.count }
  // On to the next hole. Who did best on the last one starts, as is custom.
  next(par) {
    if (this.hole + 1 >= this.count) return false
    const h = this.hole++; this.pars[this.hole] ??= par
    if (h >= 0) { const was = [...this.order]; this.order.sort((a, b) => this.cards[a][h] - this.cards[b][h] || was.indexOf(a) - was.indexOf(b)) }
    this.strokes = this.players.map(() => 0); this.done = this.players.map(() => false)
    this.turn = 0
    return true
  }
  // Another hole in place of this one, from the start.
  redo(par) {
    this.pars[this.hole] = par; this.cards.forEach(c => { c.length = Math.min(c.length, this.hole) })
    this.strokes.fill(0); this.done.fill(false); this.turn = 0
  }
  // That was enough. The hole that one is on does not count.
  stop() { this.pars.length = this.count = this.hole--; this.cards.forEach(c => { c.length = Math.min(c.length, this.count) }); this.done.fill(true) }
  // how: 'in', 'still', 'out', which may cost more, or 'late', a stroke not made in time.
  stroke(how, i = this.now) {
    this.strokes[i] = Math.min(this.limit(i), this.strokes[i] + 1 + (how === 'out' ? this.rules.out : 0))
    if (how === 'in' || this.strokes[i] >= this.limit(i)) this.finish(i)
    if (this.rules.turns !== 'all' && i === this.now && !this.over && (this.done[i] || this.rules.turns !== 'whole')) this.pass()
    return { player: i, done: this.done[i], picked: this.done[i] && how !== 'in', over: this.over, end: this.end }
  }
  finish(i) { this.done[i] = true; this.cards[i][this.hole] = this.strokes[i] }
  // To the next one who still plays.
  pass() { if (!this.over) do this.turn = (this.turn + 1) % this.order.length; while (this.done[this.now]) }
  // Someone else's ball knocked this one in. That is luck, and costs nothing.
  sink(i) { if (this.done[i]) return; this.strokes[i] = Math.max(1, this.strokes[i]); this.finish(i); if (this.done[this.now]) this.pass() }
  total(i) { return this.cards[i].reduce((a, b) => a + b, 0) }
  // Over or under par, for the holes one has finished.
  versus(i) { return this.cards[i].reduce((a, b, h) => a + b - this.pars[h], 0) }
  // The holes where nobody else was as good.
  won(i) { return this.cards[i].filter((n, h) => this.cards.every((c, k) => k === i || c[h] > n)).length }
  // Places: as good as someone else is the same place.
  ranking() {
    const by = this.rules.score === 'holes' ? (a, b) => b.won - a.won : (a, b) => a.total - b.total
    const l = this.players.map((_, i) => ({ i, total: this.total(i), versus: this.versus(i), won: this.won(i) })).sort((a, b) => by(a, b) || a.total - b.total)
    for (const o of l) o.place = l.findIndex(p => by(p, o) === 0) + 1
    return l
  }
}
export const signed = n => n > 0 ? `+${n}` : n < 0 ? `−${-n}` : 'E'
export const term = (n, par) => n === 1 ? 'Hole in one!' : ({ '-3': 'Albatross!', '-2': 'Eagle!', '-1': 'Birdie!', 0: 'Par', 1: 'Bogey', 2: 'Double bogey' })[n - par] || (n < par ? 'Unbelievable!' : `${signed(n - par)}`)
