// When what comes over a network was sent, as far as one can tell. The way is
// never the same for long, least of all for a phone, so what counts is how much
// later than the quickest ones the others come.
import { clamp } from './shared.js'

const KEPT = 3, LATELY = .5
export class Flow {
  // least, most: how late the picture of the others may be.
  constructor(least = .1, most = .35) { this.least = least; this.most = most; this.l = []; this.best = null; this.late = least; this.t = null; this.was = 0 }

  // k: the time of the sender, now: one's own. Gives how late it is.
  heard(k, now) {
    const { l } = this, off = k - now
    l.push({ now, off })
    while (l[0].now < now - KEPT) l.shift()
    let best = -Infinity, near = -Infinity, n = 0
    for (const o of l) { best = Math.max(best, o.off); if (o.now > now - LATELY) { near = Math.max(near, o.off); n++ } }
    // The sender stood still for a moment, or the way is another one now.
    if (n > 5 && near < best - this.most && now - l[0].now > LATELY) { best = near; this.l = l.filter(o => o.now > now - LATELY) }
    this.best = best
    // As late as nearly all of them are, and then the time to the next one.
    const by = this.l.map(o => best - o.off).sort((a, b) => a - b), most = by[Math.min(by.length - 1, Math.ceil(by.length * .94) - 1)]
    this.late = clamp(most + .06, this.least, this.most)
    return best - off
  }

  // The time of the sender to show now. It runs a little faster or slower to get
  // where it should be, and only jumps when that is far.
  at(now) {
    const want = now + this.best - this.late, dt = now - this.was
    this.was = now
    if (this.t === null || Math.abs(want - this.t - dt) > .6) return this.t = want
    const off = want - this.t - dt
    return this.t += dt + clamp(off * (1 - Math.exp(-dt * 4)), -dt * .3, dt * .15)
  }
}
