import { RAD } from './shared.js'

// dmg per bullet, rpm shots a minute, mag and spare bullets, reload and draw in
// seconds. far: full damage up to the first distance, the least from the second
// on. hip and ads: how far a bullet strays, in degrees. kick: up and sideways,
// in degrees. zoom: how much larger things look when aiming. slow: speed.
const gun = o => ({ slot: 0, auto: true, pellets: 1, head: 2, least: .6, slow: 1, bloom: .25, sight: .22, draw: .5, ...o, hip: o.hip * RAD, ads: o.ads * RAD })
export const WEAPONS = {
  mako: gun({ name: 'Mako', kind: 'Assault rifle', dmg: 26, rpm: 690, mag: 30, spare: 120, reload: 2.1, far: [28, 70], hip: 1.7, ads: .12, kick: [.42, .16], zoom: 1.45, slow: .96, about: 'Steady at every distance' }),
  ridge: gun({ name: 'Ridge', kind: 'Heavy rifle', dmg: 35, rpm: 560, mag: 30, spare: 90, reload: 2.5, far: [32, 80], hip: 2.1, ads: .16, kick: [.72, .3], zoom: 1.45, slow: .94, sight: .25, about: 'Three hits, and it kicks' }),
  wasp: gun({ name: 'Wasp', kind: 'Submachine gun', dmg: 21, rpm: 900, mag: 32, spare: 160, reload: 1.8, far: [13, 38], least: .5, hip: 1.35, ads: .35, kick: [.3, .2], zoom: 1.25, slow: 1.03, bloom: .14, sight: .16, draw: .4, about: 'Fast legs, for the corridors' }),
  breaker: gun({ name: 'Breaker', kind: 'Shotgun', dmg: 14, pellets: 9, head: 1.3, rpm: 78, auto: false, mag: 7, spare: 35, reload: 2.8, far: [7, 24], least: .25, hip: 3.1, ads: 2.3, kick: [2.4, .5], zoom: 1.15, slow: .98, bloom: 0, sight: .2, about: 'One shot, if you are close' }),
  longline: gun({ name: 'Longline', kind: 'Sniper rifle', dmg: 92, head: 2.5, rpm: 48, auto: false, mag: 5, spare: 30, reload: 2.9, far: [200, 300], least: 1, hip: 5, ads: 0, kick: [2.6, .3], zoom: 4.2, slow: .9, bloom: 0, sight: .32, draw: .7, scope: true, about: 'For the long lanes and roofs' }),
  marlin: gun({ name: 'Marlin', kind: 'Marksman rifle', dmg: 49, head: 2.1, rpm: 300, auto: false, mag: 15, spare: 75, reload: 2.3, far: [60, 120], least: .8, hip: 2.6, ads: .05, kick: [1.15, .25], zoom: 2.2, slow: .94, bloom: .5, sight: .25, about: 'Three taps, two with the head' }),
  drum: gun({ name: 'Drum', kind: 'Machine gun', dmg: 28, rpm: 640, mag: 80, spare: 160, reload: 4.2, far: [35, 80], least: .7, hip: 2.7, ads: .25, kick: [.4, .24], zoom: 1.35, slow: .85, sight: .36, draw: .8, about: 'Eighty bullets, heavy to carry' }),
  stub: gun({ slot: 1, name: 'Stub', kind: 'Pistol', dmg: 27, rpm: 400, auto: false, mag: 14, spare: 70, reload: 1.4, far: [16, 45], least: .55, hip: 1.2, ads: .3, kick: [.7, .2], zoom: 1.2, slow: 1.05, sight: .13, draw: .28, about: 'Quick to draw' }),
  anvil: gun({ slot: 1, name: 'Anvil', kind: 'Revolver', dmg: 56, rpm: 150, auto: false, mag: 6, spare: 36, reload: 2.4, far: [22, 60], hip: 1.8, ads: .2, kick: [2.2, .5], zoom: 1.25, slow: 1.02, sight: .18, draw: .4, about: 'Two hits' }),
  knife: gun({ slot: 2, name: 'Knife', kind: 'Knife', melee: true, dmg: 60, head: 1.6, rpm: 95, auto: true, mag: Infinity, spare: 0, reload: 0, far: [9, 9], least: 1, hip: 0, ads: 0, kick: [0, 0], zoom: 1, slow: 1.12, bloom: 0, draw: .25, reach: 2.3, about: 'From behind it is one stab' })
}
for (const k in WEAPONS) WEAPONS[k].key = k
export const NADE = { name: 'Grenade', fuse: 2.6, radius: 7, dmg: 130, speed: 17, count: 2 }
export const PRIMARY = Object.keys(WEAPONS).filter(k => WEAPONS[k].slot === 0)
export const SIDE = Object.keys(WEAPONS).filter(k => WEAPONS[k].slot === 1)
// What gun race goes through.
export const RACE = ['wasp', 'mako', 'breaker', 'ridge', 'marlin', 'drum', 'longline', 'anvil', 'stub', 'knife']
export const damage = (w, dist) => w.dmg * (dist <= w.far[0] ? 1 : dist >= w.far[1] ? w.least : 1 - (1 - w.least) * (dist - w.far[0]) / (w.far[1] - w.far[0]))
