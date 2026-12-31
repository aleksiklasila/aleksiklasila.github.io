// One in the chamber: a pistol with a single bullet, and a knife. Everything that
// hits kills, and whoever kills gets the bullet back. Everyone has the same number
// of lives; the last one with any left wins.
import { Game } from './sim.js'

const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const more = p => { const g = p?.alive && p.guns.find(g => g.key !== 'knife'); if (g) g.mag++ }
export const left = (g, p) => Math.max(0, g.goal - p.deaths)
const out = (g, p) => { if (!left(g, p)) p.back = Infinity }

export class One extends Game {
  // Whoever comes later has lost as many as the others have.
  add(info) { const l = this.soldiers, n = l.length ? Math.floor(l.reduce((s, p) => s + Math.min(p.deaths, this.goal), 0) / l.length) : 0, p = super.add(info); p.deaths = Math.min(n, this.goal - 1); return p }
  hurt(p, sum, by, w, head) { super.hurt(p, by !== p ? 999 : sum, by, w, head) }
  lets(p) { if (left(this, p)) return true; p.back = Infinity; return false }
  fall(p, by, w, head) {
    this.falls(p, by, head)
    if (by === p) p.frags--; else more(by)
    out(this, p)
    this.tells(p, by, w, head)
  }
  // Bots: the last few of them look for each other.
  post(p) {
    const l = this.soldiers.filter(q => q !== p && q.alive)
    return l.length < 4 && l.length ? l.reduce((a, b) => far(p, a) < far(p, b) ? a : b) : null
  }
  stays() { return this.dice() * 2 }
  step(want) {
    super.step(want)
    if (this.over || this.time < 1) return
    const l = this.soldiers.filter(p => !p.away && left(this, p))
    if (l.length < 2 && this.soldiers.length > 1) this.finish(l[0])
  }
}
export const one = {
  hears() { },
  happened(f, e) { if (e.e === 'kill') { const p = f.find(e.p), by = f.find(e.by); if (by !== p && by?.here) more(by); if (p) out(f, p) } }
}
