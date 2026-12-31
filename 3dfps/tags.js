// Kill confirmed: who falls leaves a tag. It counts when somebody of the other side
// picks it up, and never if one of their own is there first.
import { Game } from './sim.js'
import { STEP } from './shared.js'

const LIES = 30, TOUCH = 1.25, MOST = 14
const far = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.6, a.z - b.z)

export class Tags extends Game {
  constructor(o) { super(o); this.tags = []; this.tagId = 0 }
  fall(p, by, w, head) {
    super.fall(p, by, w, head)
    if (by === p || by.team === p.team) return
    // On the ground below, unless that is the sea.
    const y = this.world.under(p.x, p.y + .3, p.z, .1)
    if (y <= this.map.drowned) return
    if (this.tags.length >= MOST) this.tags.shift()
    this.tags.push({ id: ++this.tagId, x: p.x, y, z: p.z, team: p.team, left: LIES })
  }
  step(want) {
    super.step(want)
    if (this.over) return
    for (const t of this.tags) {
      t.left -= STEP
      // Not out of the hand of who just fell there.
      if (t.left > LIES - .4) continue
      const p = this.soldiers.find(p => p.alive && Math.hypot(p.x - t.x, p.z - t.z) < TOUCH && Math.abs(p.y - t.y) < 1.5)
      if (!p) continue
      t.left = 0
      const own = p.team === t.team
      if (!own) this.score[p.team]++
      p.frags++
      this.say({ e: 'tag', id: t.id, p: p.id, own, score: this.score.slice(), list: this.tally(), x: t.x, y: t.y, z: t.z })
      if (this.score[p.team] >= this.goal) { this.finish(); return }
    }
    this.tags = this.tags.filter(t => t.left > 0)
  }
  told() { return this.tags.map(t => [t.id, +t.x.toFixed(1), +t.y.toFixed(1), +t.z.toFixed(1), t.team]) }

  // Bots: for a tag that is near, theirs before the own ones.
  post(p) {
    // Theirs from far, as that is what wins it, the own ones only in passing.
    let to = null, d = 48
    for (const t of this.tags) { const own = t.team === p.team, v = far(p, t); if (own && v > 9) continue; const c = v + (own ? 14 : 0) + this.dice() * 5; if (c < d) { d = c; to = t } }
    if (to || p.hp > 55) return to
    d = 26
    for (const k of this.packs) { const v = far(p, k); if (v < d) { d = v; to = k } }
    return to
  }
  unsafe(p) { return this.tags.some(t => far(p, t) < 6) }
  stays() { return 0 }
}
export const tags = {
  start(f) { f.tags = [] },
  hears(f, h) { f.tags = h.map(([id, x, y, z, team]) => ({ id, x, y, z, team })) },
  happened(f, e) { if (e.e === 'tag') { f.tags = f.tags.filter(t => t.id !== e.id); f.score = e.score; f.count_(e.list) } }
}
