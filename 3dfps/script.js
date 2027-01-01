// What makes one layout of a survival go differently from the next: some of its
// rounds are of their own kind, and every layout has others, in another order.
// All of it follows from the number of the layout, so a guest knows it as well.
import { dice } from './shared.js'

// much: how many of them, pace: on top of the one of the map (see stage.js), only:
// who comes, by a list of what there has to be one of. dim: how far the lights go
// out, mist: how close the fog comes.
export const TWISTS = {
  dark: { name: 'Lights out', dim: 1, much: .85 },
  mist: { name: 'Fog', mist: 1, much: .9 },
  swarm: { name: 'Swarm', only: ['rats', 'crawler'], much: 1.3, pace: { gap: .45, most: 1.4 } },
  pack: { name: 'The pack', only: ['hound', 'raptor', 'spider'], much: .55, pace: { gap: .8, burst: 4, lull: 5 } },
  march: { name: 'The march', only: ['walker'], much: 1.25, pace: { gap: .5, most: 1.35, swift: .8 } },
  fever: { name: 'Fever', much: .7, pace: { gap: 1.1, most: .8, swift: 1.35 } },
  heavy: { name: 'Heavyweights', only: ['hulk', 'brood', 'crab', 'gasser'], much: .28, pace: { gap: 2, most: .6 } },
  ambush: { name: 'Too quiet', much: .9, pace: { gap: .16, most: 1.5, burst: 7, lull: 11 } }
}
const ONES = {
  house: ['dark', 'dark', 'mist', 'march', 'pack', 'fever', 'ambush', 'swarm', 'heavy'],
  street: ['mist', 'mist', 'march', 'pack', 'fever', 'swarm', 'heavy', 'ambush'],
  tunnel: ['dark', 'swarm', 'swarm', 'ambush', 'pack', 'march', 'heavy', 'mist'],
  cube: ['dark', 'dark', 'fever', 'heavy', 'pack', 'ambush', 'swarm'],
  ferry: ['dark', 'dark', 'swarm', 'march', 'fever', 'heavy', 'ambush']
}
// Who of those comes in round n, if there is one that is known by then.
export const who = (map, t, n) => t.only?.filter(z => z === 'walker' || map.cast.pests.slice(0, n > 3 ? 2 : 1).includes(z) || map.foes.slice(0, Math.floor((n - 1) / 5)).includes(z))

// { round: which }. Never two in a row, never with a boss, and no kind again before
// most of the others were there.
export function script(site, seed, map) {
  const r = dice(seed ^ 0x71a3c5), out = {}
  let bag = [], n = 2 + (r() * 2 | 0)
  while (n < 20) {
    if (n % 5) {
      if (bag.length < 2) bag = [...ONES[site], ...bag]
      const l = bag.filter(k => who(map, TWISTS[k], n)?.length !== 0), k = l[r() * l.length | 0]
      if (k) { out[n] = k; bag = bag.filter((b, i) => b !== k || i !== bag.indexOf(k)) }
      n += 2
    } else n++
    if (r() < .4) n++
  }
  return out
}
export const twist = (map, n) => TWISTS[map.script?.[n]]
