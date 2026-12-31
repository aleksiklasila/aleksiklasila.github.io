// The graphics chip may throw everything away: the driver was reset, there was no
// memory left, or another program took it. The browser mostly gives it back after
// a moment, and else another canvas gets it. Until then there is no picture.
const PATIENCE = 2500, MOST = 10000

export class Back {
  // on: isLost() whether it is gone, renew() takes another canvas and says whether
  // that went well, back() once there is a chip again, which knows nothing yet.
  constructor(on) { this.on = on; this.lost = false }
  gone(now) { if (this.lost) return; this.lost = true; this.wait = PATIENCE; this.next = now + this.wait }
  came() { if (!this.lost) return; this.lost = false; this.on.back() }
  // Once per picture. True when nothing can be drawn.
  check(now) {
    if (!this.lost && this.on.isLost()) this.gone(now)
    if (this.lost && now >= this.next) {
      if (this.on.renew()) this.came()
      else { this.wait = Math.min(MOST, this.wait * 1.6); this.next = now + this.wait }
    }
    return this.lost
  }
}
