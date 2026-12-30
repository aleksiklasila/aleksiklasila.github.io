// Aiming by turning the phone. All browsers give the turning speed around the
// axes of the phone itself: alpha around x (to the right of it, held upright),
// beta around y (its top), gamma around z (out of the screen), in degrees per
// second. What a player means is something else: "left" is around whatever is up
// in the room, no matter how far the phone leans back. So gravity is used too.
import { RAD } from './shared.js'

// Slower than this is a hand that is not quite still.
const CALM = 1.5
const fine = (...l) => l.every(v => typeof v === 'number' && Number.isFinite(v))

export class Tilt {
  constructor() { this.up = null; this.sign = 0 }

  // rate and pull: from the event, angle: how the picture is turned on the
  // phone. Gives how far the view turns to the left and up, or null.
  turn(rate, pull, angle, dt) {
    if (!rate || !fine(rate.alpha, rate.beta, rate.gamma)) return null
    const c = Math.round(Math.cos(angle * RAD)), s = Math.round(Math.sin(angle * RAD))
    // From the axes of the phone to those of the picture: right, up, to the eye.
    const seen = (x, y, z) => [x * c - y * s, x * s + y * c, z], w = seen(rate.alpha, rate.beta, rate.gamma)
    if (this.angle !== angle) { this.angle = angle; this.up = null }
    if (pull && fine(pull.x, pull.y, pull.z)) this.lean(seen(pull.x, pull.y, pull.z), w, dt)
    const u = this.up || [0, 1, 0]
    // Around the line that goes up, and never more than the phone really turned.
    const round = w[1] * u[1] + w[2] * u[2], left = Math.sign(round) * Math.min(Math.abs(round) * 1.41, Math.hypot(w[1], w[2]))
    const speed = Math.hypot(left, w[0]), k = RAD * dt * Math.min(1, speed / CALM)
    return { left: left * k, up: w[0] * k }
  }

  // Which way is up, smoothed: a hand that moves shakes the sensor. Some phones
  // say where up is, some where down is. Whoever plays has the top of the picture
  // up, so that tells which kind this is.
  lean(g, w, dt) {
    const l = Math.hypot(...g)
    if (l < 3 || l > 25) return
    let n = g.map(v => v / l)
    if (!this.sure) {
      this.sign = n[1] + n[2] * .5 < 0 ? -1 : 1
      if (Math.abs(n[1]) > .5) this.sure = true
      else this.up = null
    }
    n = n.map(v => v * this.sign)
    if (!this.up) { this.up = n; return }
    // It stays where it is in the room while the phone turns under it.
    const [x, y, z] = this.up, [a, b, c] = w.map(v => v * RAD * dt), k = Math.min(1, dt * 2)
    const next = [x - (b * z - c * y), y - (c * x - a * z), z - (a * y - b * x)].map((v, i) => v + (n[i] - v) * k), m = Math.hypot(...next) || 1
    this.up = next.map(v => v / m)
  }
}
