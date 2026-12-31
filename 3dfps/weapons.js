import { RAD } from './shared.js'

// dmg per bullet, rpm shots a minute, mag and spare bullets, reload and draw in
// seconds. far: full damage up to the first distance, the least from the second
// on. hip and ads: how far a bullet strays, in degrees. kick: up and sideways,
// in degrees. burst: how many bullets one pull gives, with a gap after them. zoom: how much larger things look when aiming. slow: speed.
const gun = o => ({ slot: 0, auto: true, pellets: 1, head: 2, least: .6, slow: 1, bloom: .25, sight: .22, draw: .5, ...o, hip: o.hip * RAD, ads: o.ads * RAD })
export const WEAPONS = {
  mako: gun({ name: 'Mako', kind: 'Assault rifle', dmg: 26, rpm: 690, mag: 30, spare: 120, reload: 2.1, far: [28, 70], hip: 1.7, ads: .12, kick: [.42, .16], zoom: 1.45, slow: .96, about: 'Steady at every distance' }),
  ridge: gun({ name: 'Ridge', kind: 'Heavy rifle', dmg: 35, rpm: 560, mag: 30, spare: 90, reload: 2.5, far: [32, 80], hip: 2.1, ads: .16, kick: [.72, .3], zoom: 1.45, slow: .94, sight: .25, about: 'Three hits, and it kicks' }),
  kestrel: gun({ name: 'Kestrel', kind: 'Assault rifle', dmg: 25, rpm: 710, mag: 30, spare: 120, reload: 2.3, far: [34, 78], hip: 2.2, ads: .1, kick: [.46, .2], zoom: 1.95, slow: .95, sight: .26, about: 'Its own small scope, less from the hip' }),
  talon: gun({ name: 'Talon', kind: 'Assault rifle', dmg: 21, rpm: 960, mag: 25, spare: 125, reload: 2.4, far: [24, 60], hip: 1.55, ads: .2, kick: [.5, .3], zoom: 1.4, slow: .98, sight: .2, about: 'Short and very fast, soon empty' }),
  trident: gun({ name: 'Trident', kind: 'Assault rifle', dmg: 30, rpm: 900, auto: false, burst: 3, gap: .17, mag: 30, spare: 120, reload: 2.2, far: [42, 95], hip: 2, ads: .06, kick: [.34, .12], zoom: 1.55, slow: .96, bloom: .3, sight: .24, about: 'Three bullets with each pull, best from afar' }),
  wasp: gun({ name: 'Wasp', kind: 'Submachine gun', dmg: 21, rpm: 900, mag: 32, spare: 160, reload: 1.8, far: [13, 38], least: .5, hip: 1.35, ads: .35, kick: [.3, .2], zoom: 1.25, slow: 1.03, bloom: .14, sight: .16, draw: .4, about: 'Fast legs, for the corridors' }),
  hornet: gun({ name: 'Hornet', kind: 'Submachine gun', dmg: 19, rpm: 900, mag: 50, spare: 150, reload: 2.5, far: [15, 42], least: .55, hip: 1.45, ads: .3, kick: [.24, .18], zoom: 1.35, slow: 1.01, bloom: .12, sight: .17, draw: .42, about: 'Fifty bullets, hardly any kick' }),
  tug: gun({ name: 'Tug', kind: 'Submachine gun', dmg: 30, rpm: 560, mag: 25, spare: 125, reload: 1.9, far: [16, 44], least: .5, hip: 1.25, ads: .28, kick: [.48, .16], zoom: 1.25, slow: 1.02, bloom: .18, sight: .16, draw: .4, about: 'Slow and heavy hits up close' }),
  breaker: gun({ name: 'Breaker', kind: 'Shotgun', dmg: 16, pellets: 9, head: 1.3, rpm: 84, auto: false, mag: 7, spare: 35, reload: 2.8, far: [9, 27], least: .25, hip: 2.7, ads: 2, kick: [2.4, .5], zoom: 1.15, slow: .98, bloom: 0, sight: .2, about: 'One shot, if you are close' }),
  squall: gun({ name: 'Squall', kind: 'Shotgun', dmg: 11, pellets: 9, head: 1.3, rpm: 235, auto: false, mag: 8, spare: 32, reload: 3.1, far: [10, 27], least: .22, hip: 2.8, ads: 2.1, kick: [1.7, .6], zoom: 1.15, slow: .96, bloom: 0, sight: .2, about: 'Two quick shots instead of one' }),
  longline: gun({ name: 'Longline', kind: 'Sniper rifle', dmg: 104, head: 2.5, rpm: 48, auto: false, mag: 5, spare: 30, reload: 2.9, far: [200, 300], least: 1, hip: 5, ads: 0, kick: [2.6, .3], zoom: 4.2, slow: .9, bloom: 0, sight: .32, draw: .7, scope: true, about: 'One hit, on the long lanes and roofs' }),
  harpoon: gun({ name: 'Harpoon', kind: 'Sniper rifle', dmg: 64, head: 2.2, rpm: 145, auto: false, mag: 8, spare: 40, reload: 3, far: [150, 260], least: .85, hip: 5, ads: 0, kick: [1.6, .35], zoom: 3.4, slow: .88, bloom: .6, sight: .34, draw: .75, scope: true, about: 'Loads itself: two hits, or one in the head' }),
  marlin: gun({ name: 'Marlin', kind: 'Marksman rifle', dmg: 49, head: 2.1, rpm: 300, auto: false, mag: 15, spare: 75, reload: 2.3, far: [60, 120], least: .8, hip: 2.6, ads: .05, kick: [1.15, .25], zoom: 2.2, slow: .94, bloom: .5, sight: .25, about: 'Three taps, two with the head' }),
  drum: gun({ name: 'Drum', kind: 'Machine gun', dmg: 28, rpm: 640, mag: 80, spare: 160, reload: 4.2, far: [35, 80], least: .7, hip: 2.7, ads: .25, kick: [.4, .24], zoom: 1.35, slow: .85, sight: .36, draw: .8, about: 'Eighty bullets, heavy to carry' }),
  barge: gun({ name: 'Barge', kind: 'Machine gun', dmg: 32, rpm: 580, mag: 45, spare: 135, reload: 3, far: [38, 90], least: .7, hip: 2.5, ads: .18, kick: [.56, .28], zoom: 1.45, slow: .9, sight: .3, draw: .65, about: 'Half a machine gun, half a rifle' }),
  // lob: thrown in an arc, this fast, and goes off where it lands. limit: no further
  // than this. hush: how far bots hear it.
  barb: gun({ name: 'Barb', kind: 'Crossbow', dmg: 104, head: 2.2, rpm: 60, auto: false, mag: 1, spare: 26, reload: 1.3, far: [26, 80], least: .8, hip: 2.2, ads: .03, kick: [.9, .15], zoom: 1.9, slow: 1, bloom: 0, sight: .26, draw: .5, hush: 9, about: 'One bolt at a time, and nobody hears it' }),
  urchin: gun({ name: 'Urchin', kind: 'Grenade launcher', dmg: 92, lob: 30, radius: 4.4, rpm: 72, auto: false, mag: 6, spare: 12, reload: 3.6, far: [30, 60], least: 1, hip: 1.4, ads: .5, kick: [2, .4], zoom: 1.25, slow: .9, bloom: 0, sight: .3, draw: .7, about: 'Six grenades. Mind your own feet' }),
  salamander: gun({ name: 'Salamander', kind: 'Flamethrower', dmg: 7.4, pellets: 4, head: 1, limit: 11, rpm: 600, mag: 100, spare: 200, reload: 3.2, far: [5, 11], least: .5, hip: 6, ads: 4.6, kick: [.06, .06], zoom: 1.1, slow: .9, bloom: 0, sight: .3, draw: .7, hush: 30, about: 'Burns all that is near, and nothing else' }),
  stub: gun({ slot: 1, name: 'Stub', kind: 'Pistol', dmg: 27, rpm: 400, auto: false, mag: 14, spare: 70, reload: 1.4, far: [16, 45], least: .55, hip: 1.2, ads: .3, kick: [.7, .2], zoom: 1.2, slow: 1.05, sight: .13, draw: .28, about: 'Quick to draw' }),
  anvil: gun({ slot: 1, name: 'Anvil', kind: 'Revolver', dmg: 56, rpm: 150, auto: false, mag: 6, spare: 36, reload: 2.4, far: [22, 60], hip: 1.8, ads: .2, kick: [2.2, .5], zoom: 1.25, slow: 1.02, sight: .18, draw: .4, about: 'Two hits' }),
  sprat: gun({ slot: 1, name: 'Sprat', kind: 'Machine pistol', dmg: 17, rpm: 980, mag: 20, spare: 80, reload: 1.7, far: [10, 30], least: .45, hip: 2, ads: .6, kick: [.55, .4], zoom: 1.15, slow: 1.04, bloom: .3, sight: .14, draw: .3, about: 'Empties itself in a second' }),
  snub: gun({ slot: 1, name: 'Snub', kind: 'Sawn-off', dmg: 11.5, pellets: 9, head: 1.2, rpm: 170, auto: false, mag: 2, spare: 16, reload: 2.2, far: [4, 14], least: .12, hip: 5.2, ads: 4.4, kick: [3, .8], zoom: 1.1, slow: 1.02, bloom: 0, sight: .16, draw: .38, about: 'Two shells, right in front of you' }),
  knife: gun({ slot: 2, name: 'Knife', kind: 'Knife', melee: true, dmg: 60, head: 1.6, rpm: 95, auto: true, mag: Infinity, spare: 0, reload: 0, far: [9, 9], least: 1, hip: 0, ads: 0, kick: [0, 0], zoom: 1, slow: 1.12, bloom: 0, draw: .25, reach: 2.3, about: 'From behind it is one stab' })
}
// What the infected have instead of guns.
WEAPONS.claws = gun({ slot: 3, name: 'Claws', kind: 'Claws', melee: true, dmg: 100, head: 1, rpm: 75, mag: Infinity, spare: 0, reload: 0, far: [9, 9], least: 1, hip: 0, ads: 0, kick: [0, 0], zoom: 1, slow: 1.2, bloom: 0, draw: .1, reach: 2.2 })
for (const k in WEAPONS) WEAPONS[k].key = k
export const NADE = { name: 'Grenade', fuse: 2.6, radius: 7, dmg: 130, speed: 17, count: 2 }
export const PRIMARY = Object.keys(WEAPONS).filter(k => WEAPONS[k].slot === 0)
export const SIDE = Object.keys(WEAPONS).filter(k => WEAPONS[k].slot === 1)
// Matches with only some of the guns. main and side: what one may have, first the
// one for who has something else.
const of = (...kinds) => PRIMARY.filter(k => kinds.includes(WEAPONS[k].kind))
export const ARMS = {
  all: { name: 'All guns', main: PRIMARY, side: SIDE, nades: true },
  sniper: { name: 'Snipers only', main: of('Sniper rifle', 'Marksman rifle'), side: SIDE.slice(0, 1) },
  rifle: { name: 'Rifles only', main: of('Assault rifle', 'Heavy rifle'), side: SIDE },
  smg: { name: 'Submachine guns', main: of('Submachine gun'), side: SIDE },
  shotgun: { name: 'Shotguns only', main: of('Shotgun'), side: [] },
  heavy: { name: 'Machine guns', main: of('Machine gun'), side: [] },
  odd: { name: 'Odd guns only', main: ['barb', 'urchin', 'salamander'], side: SIDE.slice(0, 1) },
  pistol: { name: 'Pistols only', main: [], side: SIDE.filter(k => WEAPONS[k].pellets < 2) },
  knife: { name: 'Knives only', main: [], side: [] },
  calm: { name: 'No grenades', main: PRIMARY, side: SIDE }
}
// What someone comes in with who has chosen these two.
export function given(arms, kit) {
  const a = ARMS[arms] || ARMS.all, one = (l, k) => l.includes(k) ? [k] : l.slice(0, 1)
  return [...one(a.main, kit[0]), ...one(a.side, kit[1]), 'knife']
}
// What gun race goes through.
export const RACE = ['wasp', 'mako', 'breaker', 'ridge', 'marlin', 'drum', 'longline', 'anvil', 'stub', 'knife']
export const damage = (w, dist) => w.dmg * (dist <= w.far[0] ? 1 : dist >= w.far[1] ? w.least : 1 - (1 - w.least) * (dist - w.far[0]) / (w.far[1] - w.far[0]))
