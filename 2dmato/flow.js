// When to show what others tell. Messages come unevenly, on a phone network
// most of all, so the picture is a little late: no more than it has to be.
// Everything here is counted in steps of the host.
const KEEP = 240, LEAST = 6, MOST = 21
export class Flow {
  constructor(every) { this.every = every; this.list = []; this.best = null; this.delay = LEAST }

  // k: the step that a message is from, now: when it came.
  hear(k, now) {
    const l = this.list
    l.push([now, k - now])
    while (l[0][0] < now - KEEP) l.shift()
    const late = l.map(o => o[1]).sort((a, b) => b - a)
    this.best = late[0]
    // Nearly all of them should be there in time, and the next one as well.
    this.delay = Math.max(LEAST, Math.min(MOST, late[0] - late[Math.floor((late.length - 1) * .95)] + this.every + 2))
  }

  // Where the host is, as far as one can know here.
  there(now) { return now + this.best }

  // A little faster or slower, so that nobody sees it catch up.
  next(clock, now) {
    const off = this.there(now) - this.delay - clock
    return Math.abs(off) > 45 ? clock + off : clock + 1 + Math.max(-.2, Math.min(.2, (off - 1) * .05))
  }
}
