export const TAU = Math.PI * 2, RAD = Math.PI / 180
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v
export const lerp = (a, b, t) => a + (b - a) * t
// Much quicker than Math.hypot.
export const len = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z)
// The short way round from one angle to another.
export function turn(a, b) {
  const d = (b - a) % TAU
  return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d
}
// The same row of random numbers for the same seed.
export function dice(seed) {
  let a = seed >>> 0
  return () => {
    a = a + 0x6d2b79f5 | 0
    let t = Math.imul(a ^ a >>> 15, 1 | a)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}
// The size of things, in units of about a metre at a course for giants.
export const BALL = .05, WALL = .16, STEP = 1 / 240, FAST = 8
// A stroke is this fast for a power from 0 to 1. The low end is spread out, as
// that is where putts are won.
export const speedOf = p => FAST * p ** 1.25
export const powerOf = v => clamp(v / FAST, 0, 1) ** (1 / 1.25)
// One can take no more strokes than this on a hole, or three times its par if that is more.
export const LIMIT = 10
export const limitOf = par => Math.max(LIMIT, par * 3)
