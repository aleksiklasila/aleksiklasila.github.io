// As far for the one team as for the other: how places of a mode are weighed.
const flat = (p, s) => Math.hypot(p[0] - s[0], p[2] - s[2])
// How far a place is for each team, on foot where the ways are known. Only the
// host knows them, so it tells its guests what came out.
export function ways(map) {
  const walk = map.nav && [1, 2].map(t => map.nav.howFar(map.starts[t]))
  return (s, t) => { const v = walk ? walk[t - 1](s) : Infinity; return v < 1e4 ? v : Math.min(...map.starts[t].map(p => flat(p, s))) }
}
// What a difference costs: a few metres nothing, many of them a lot.
export const uneven = v => Math.max(0, Math.abs(v) - 4) * 3 + Math.max(0, Math.abs(v) - 8) * 12
