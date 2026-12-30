// How large the ground can be, and what it is made of.
export const SIZES = { small: [480, 300], normal: [640, 400], large: [960, 600], huge: [1280, 800] }
export const fits = (w, h) => Object.values(SIZES).some(s => s[0] === w && s[1] === h)
export const AIR = 0, DIRT = 1, ROCK = 2
// Radius of the zone to hold.
export const ZONE = 26

// ink is color again, in the order that the ground keeps its pixels.
const paint = ([color, light]) => {
  const n = parseInt(color.slice(1), 16)
  return { color, light, ink: (0xff000000 | (n & 255) << 16 | n & 0xff00 | n >> 16) >>> 0 }
}
// What a worm can look like, and what everybody of a team looks like.
export const LOOKS = [['#63d68b', '#c2f5d3'], ['#5ea9ff', '#c7e1ff'], ['#ff7f6b', '#ffd2c9'], ['#f0c44c', '#fff0bf'], ['#c58bff', '#ecd9ff'], ['#ff9fcf', '#ffe1f0'], ['#52d6d6', '#c9f7f7'], ['#dcd6cf', '#ffffff']].map(paint)
export const TEAMS = [null, { name: 'Blue', ...paint(['#5ea9ff', '#c7e1ff']) }, { name: 'Red', ...paint(['#ff7f6b', '#ffd2c9']) }]

// The short way round from one angle to another.
export function turn(a, b) {
  const d = (b - a) % (Math.PI * 2)
  return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d
}

// The same row of random numbers for the same seed, on every phone.
export function dice(seed) {
  let a = seed >>> 0
  return () => {
    a = a + 0x6d2b79f5 | 0
    let t = Math.imul(a ^ a >>> 15, 1 | a)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}
export const seed = () => Math.random() * 4294967296 >>> 0
