// Fewer pixels when a device cannot keep up, more again when it can. Every change
// can be seen, so there are few of them. What was too much is not tried again, and
// what did not help is taken back: then it was not the pixels.
export const LEAST = .5
export class Pace {
  constructor() { this.reset() }
  reset() { this.start(); this.good = 0; this.top = 1; this.from = 0; this.quick = 1000 / 60; this.stuck = 0; this.waits = 10; this.tried = null }
  // The first ones after a change are not counted.
  start(skip = 8) { this.sum = this.n = 0; this.skip = skip }
  // ms: how long the last picture took, scale: what is drawn now, best: what is
  // wanted. Gives another scale, or nothing.
  add(ms, scale, best) {
    if (ms > 250) return this.start()
    if (this.skip > 0) { this.skip--; return }
    this.sum += ms
    // Slow ones say it sooner.
    if (++this.n < 24 || this.sum < 900) return
    const mid = this.sum / this.n, { tried } = this
    this.start(0)
    this.tried = null
    // Screens with more pictures per second do not have to be filled.
    const goal = this.quick = Math.max(1000 / 62, Math.min(this.quick, mid))
    const go = v => { this.start(); return v }
    // It may also be that much more was to be seen, so this is tried again later.
    if (tried && mid > tried.ms * .96) { this.stuck = this.waits; this.waits *= 3; this.good = 0; return go(tried.scale) }
    if (this.stuck) this.stuck--
    if (mid > goal * 1.22 || mid > 20.5) {
      this.good = 0
      // More was tried and was too much: back, and that is it.
      if (this.from) { const s = this.top = this.from; this.from = 0; return go(s) }
      if (this.stuck || scale <= LEAST) return
      this.top = Math.min(this.top, scale - .01)
      this.tried = { ms: mid, scale }
      const next = scale * (mid > 28 ? .72 : .86)
      return go(next < LEAST * 1.2 ? LEAST : next)
    }
    if (++this.good < 14) return
    this.good = 0
    this.from = 0
    const next = Math.min(best, scale * 1.12)
    if (scale < best && next <= this.top) { this.from = scale; return go(next) }
  }
}
