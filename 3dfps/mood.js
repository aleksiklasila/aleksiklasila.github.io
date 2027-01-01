// Weather and time of day. sun: where it stands. low and top: the sky at the
// horizon and above. wet: puddles, fall: what comes down. lamps: how much of
// their light one notices.
const M = {
  noon: { name: 'Clear', sun: [-.62, .6, .5], glow: '#ffe4c0', power: 3.7, low: [.56, .71, .79], top: [.10, .30, .58], haze: '#aec7d2', far: [70, 460], clouds: .5, above: '#c9dcea', below: '#7f8784', fill: 3.9, wet: .25, lamps: 1 },
  dusk: { name: 'Evening', sun: [-.78, .3, -.42], glow: '#ffb070', power: 4.1, low: [.93, .60, .40], top: [.16, .24, .44], haze: '#cfa58c', far: [60, 420], clouds: .46, above: '#b9b4cf', below: '#8d7468', fill: 3.2, wet: .3, lamps: 1.5 },
  rain: { name: 'Rain', sun: [.4, .75, .45], glow: '#c4d2da', power: 1.1, low: [.47, .54, .58], top: [.24, .30, .35], haze: '#7f8f98', far: [26, 230], clouds: .2, above: '#b8c8d2', below: '#6d777a', fill: 3.5, wet: 1, fall: 'rain', lamps: 1.5 },
  frost: { name: 'Clear and cold', sun: [.55, .5, .6], glow: '#fff0d8', power: 3.5, low: [.70, .81, .89], top: [.16, .37, .66], haze: '#c4d6e2', far: [60, 420], clouds: .56, above: '#cfe0f2', below: '#a3adb8', fill: 3.5, wet: 0, lamps: 1 },
  snow: { name: 'Snowfall', sun: [-.3, .7, .6], glow: '#dfe6ec', power: 1.2, low: [.66, .71, .75], top: [.46, .53, .60], haze: '#a9b6bf', far: [20, 190], clouds: .15, above: '#d3dde6', below: '#a4acb2', fill: 3, wet: 0, fall: 'snow', lamps: 1.4 },
  dawn: { name: 'Early morning', sun: [.8, .33, .4], glow: '#ffc894', power: 3.9, low: [.90, .72, .56], top: [.22, .36, .56], haze: '#cdb9a6', far: [50, 330], clouds: .5, above: '#c4c6d8', below: '#8f7f70', fill: 3.4, wet: .45, lamps: 1.3 },
  gray: { name: 'Overcast', sun: [-.5, .72, -.4], glow: '#dfe3e2', power: 1.7, low: [.62, .67, .69], top: [.38, .46, .52], haze: '#a3adb0', far: [45, 300], clouds: .2, above: '#cdd6da', below: '#85837c', fill: 3.9, wet: .6, lamps: 1.2 },
  heat: { name: 'Hot and clear', sun: [.42, .78, -.46], glow: '#fff0cf', power: 3.5, low: [.80, .80, .74], top: [.20, .42, .66], haze: '#dccfae', far: [55, 380], clouds: .3, above: '#cfe0ea', below: '#b59a72', fill: 3.8, wet: 0, lamps: 1 },
  // Weather one does not see far in. wind: where to what comes down is blown, flecks: its color.
  sand: { name: 'Sandstorm', sun: [.42, .78, -.46], glow: '#ffd7a0', power: 1.7, low: [.76, .59, .38], top: [.55, .43, .29], haze: '#c8a676', far: [5, 66], clouds: .2, above: '#d8c3a0', below: '#a98a60', fill: 3.5, wet: 0, fall: 'snow', wind: [9, -.9, 4], flecks: '#ecd2a0', lamps: 1.6 },
  mist: { name: 'Morning mist', sun: [.8, .4, .4], glow: '#ffe6c4', power: 2, low: [.76, .78, .75], top: [.46, .56, .63], haze: '#bcc4c1', far: [4, 68], clouds: .3, above: '#cad5da', below: '#83867c', fill: 3.6, wet: .8, lamps: 1.6 },
  gale: { name: 'Blizzard', sun: [-.3, .7, .6], glow: '#dfe6ec', power: 1, low: [.63, .69, .74], top: [.5, .57, .64], haze: '#aab7c1', far: [4, 60], clouds: .15, above: '#d3dde6', below: '#a4acb2', fill: 3.1, wet: 0, fall: 'snow', wind: [8, -3.2, 3.5], lamps: 1.7 },
  // Dark ones: what one sees by are the lamps, and the eyes of whoever comes.
  // Which map gets which is a matter of the place, never of the mode.
  moon: { name: 'Full moon', sun: [-.5, .62, .55], glow: '#a9c4f4', power: 2.1, low: [.2, .27, .4], top: [.05, .08, .17], haze: '#2e3a50', far: [20, 170], clouds: .42, above: '#93abd8', below: '#66738c', fill: 4.3, wet: .35, lamps: 2 },
  night: { name: 'Night', sun: [-.5, .62, .55], glow: '#8fa8d4', power: .6, low: [.085, .11, .165], top: [.02, .032, .066], haze: '#121820', far: [8, 58], clouds: .42, above: '#7f93b8', below: '#444a54', fill: 2.3, wet: .35, lamps: 2.3 },
  fog: { name: 'Fog', sun: [.5, .7, -.4], glow: '#aab4b8', power: .35, low: [.15, .175, .185], top: [.09, .105, .12], haze: '#262e31', far: [4, 42], clouds: .2, above: '#8a989e', below: '#4c5353', fill: 2.1, wet: .6, lamps: 2.1 },
  storm: { name: 'Storm at night', sun: [.45, .7, .5], glow: '#a4b6c8', power: .5, low: [.11, .14, .18], top: [.04, .055, .08], haze: '#1a222b', far: [9, 80], clouds: .2, above: '#8b9cb2', below: '#474f56', fill: 2.2, wet: 1, fall: 'rain', lamps: 2.2 },
  // Two that come with the place, see LAND in shelter.js.
  bog: { name: 'Mist over the marsh', sun: [-.5, .62, .55], glow: '#9dbfae', power: .55, low: [.14, .185, .165], top: [.05, .075, .075], haze: '#1f2b27', far: [5, 46], clouds: .3, above: '#82a394', below: '#434f48', fill: 2.3, wet: .9, lamps: 2.3 },
  white: { name: 'Snow at night', sun: [.5, .62, -.45], glow: '#b8cdf0', power: .7, low: [.2, .235, .29], top: [.06, .08, .125], haze: '#2b3442', far: [7, 62], clouds: .2, above: '#94a9cc', below: '#6a7488', fill: 2.3, wet: 0, fall: 'snow', lamps: 2.2 },
  ember: { name: 'The city burns', sun: [-.7, .32, -.4], glow: '#ff9a5c', power: 1.2, low: [.42, .2, .12], top: [.08, .07, .1], haze: '#4a2e28', far: [12, 85], clouds: .3, above: '#a08a94', below: '#5d4c46', fill: 2.6, wet: .4, lamps: 2 },
  under: { name: 'Under ground', sun: [.2, .95, .2], glow: '#000000', power: .001, low: [.05, .06, .07], top: [.02, .02, .03], haze: '#15191c', far: [10, 60], clouds: .2, above: '#8c98a4', below: '#6c6a66', fill: 1.5, wet: 0, lamps: 1.2 },
  // Inside of something: white light, and the colors of the walls.
  clean: { name: 'Inside', sun: [.2, .95, .2], glow: '#000000', power: .001, low: [.09, .1, .11], top: [.04, .05, .06], haze: '#101417', far: [14, 70], clouds: .2, above: '#c3ccd2', below: '#a7abad', fill: 2.7, wet: 0, lamps: 1.5, lampInk: [.94, .97, 1] },
  // No light but the one in the hand.
  black: { name: 'Pitch dark', sun: [.2, .95, .2], glow: '#000000', power: .001, low: [.012, .014, .016], top: [.005, .005, .008], haze: '#07090a', far: [9, 44], clouds: .2, above: '#73818c', below: '#5a5650', fill: .42, wet: .5, lamps: 1, torch: 1.5, lampInk: [1, .66, .34] },
  // A ship whose lights are about to go.
  wreck: { name: 'Storm at sea', sun: [.45, .7, .5], glow: '#9fb6cc', power: .6, low: [.1, .135, .18], top: [.035, .05, .08], haze: '#16202a', far: [9, 85], clouds: .2, above: '#7d93ac', below: '#3d474f', fill: 1.25, wet: 1, fall: 'rain', lamps: 1.35, torch: .75, lampInk: [1, .58, .42] },
  // Other nights at sea: fog that lies on the water, drifting ice, and oil that burns.
  shoal: { name: 'Fog at sea', sun: [-.5, .62, .55], glow: '#9fb4b8', power: .5, low: [.17, .2, .21], top: [.08, .1, .115], haze: '#27323a', far: [3, 38], clouds: .2, above: '#82959e', below: '#3f494c', fill: 1.3, wet: .8, lamps: 1.5, torch: .8, lampInk: [1, .68, .46] },
  icy: { name: 'Snow at sea', sun: [.5, .62, -.45], glow: '#bcd0f2', power: .9, low: [.19, .24, .3], top: [.06, .085, .13], haze: '#2a3644', far: [6, 62], clouds: .2, above: '#8ea4c8', below: '#4e5a6e', fill: 1.45, wet: 0, fall: 'snow', lamps: 1.35, torch: .7, lampInk: [1, .7, .5] },
  slick: { name: 'The sea burns', sun: [-.7, .32, -.4], glow: '#ff8a4c', power: 1.3, low: [.44, .19, .09], top: [.07, .05, .07], haze: '#43261d', far: [10, 90], clouds: .3, above: '#94808a', below: '#5a4038', fill: 1.35, wet: .5, lamps: 1.2, torch: .6, lampInk: [1, .6, .4] },
  lit: { name: 'Under a roof', sun: [.2, .95, .2], glow: '#000000', power: .001, low: [.2, .24, .27], top: [.1, .12, .14], haze: '#39434a', far: [16, 95], clouds: .2, above: '#aebac4', below: '#7d7c78', fill: 2.6, wet: 0, lamps: 1.5 },
  hum: { name: 'Server hall', sun: [.2, .95, .2], glow: '#000000', power: .001, low: [.12, .17, .22], top: [.06, .09, .12], haze: '#25323d', far: [14, 85], clouds: .2, above: '#9ab4cc', below: '#68747e', fill: 2.1, wet: 0, lamps: 1.25, lampInk: [.72, .87, 1] },
  bath: { name: 'Old baths', sun: [.2, .95, .2], glow: '#000000', power: .001, low: [.22, .32, .33], top: [.12, .18, .19], haze: '#48605f', far: [12, 80], clouds: .2, above: '#b4d4d2', below: '#7d908c', fill: 2.7, wet: .8, lamps: 1.5, lampInk: [1, .96, .84] },
  chill: { name: 'Cold store', sun: [.2, .95, .2], glow: '#000000', power: .001, low: [.28, .34, .39], top: [.16, .2, .24], haze: '#6a7d8a', far: [8, 58], clouds: .2, above: '#c6d8e6', below: '#8a98a2', fill: 2.8, wet: 0, lamps: 1.4, lampInk: [.86, .95, 1] }
}
// What there is at each place, by time of day. any: how often which, when the
// layout decides.
const OF = {
  yard: { any: ['dawn', 'gray', 'dusk', 'noon', 'rain'], day: ['noon', 'gray', 'rain'], dusk: ['dusk'], night: ['moon'] },
  rig: { any: ['noon', 'dusk', 'rain', 'noon', 'dawn', 'mist'], day: ['noon', 'rain'], dusk: ['dusk'], night: ['moon', 'storm'] },
  bridge: { any: ['frost', 'snow', 'dawn', 'frost', 'gale', 'dusk'], day: ['frost', 'snow', 'gale'], dusk: ['dusk', 'dawn'], night: ['moon'] },
  dune: { any: ['heat', 'dusk', 'dawn', 'heat', 'sand'], day: ['heat', 'heat', 'sand'], dusk: ['dusk', 'dawn'], night: ['moon'] },
  missile: { any: ['gray', 'dawn', 'moon', 'dusk', 'mist', 'rain'], day: ['gray', 'noon', 'mist'], dusk: ['dusk', 'dawn'], night: ['moon'] },
  ice: { any: ['frost', 'snow', 'moon', 'dawn', 'gale', 'frost'], day: ['frost', 'snow', 'gale'], dusk: ['dusk', 'dawn'], night: ['moon'] },
  park: { any: ['noon', 'dawn', 'gray', 'dusk', 'rain', 'mist'], day: ['noon', 'gray', 'rain'], dusk: ['dusk', 'dawn'], night: ['moon', 'fog'] },
  apex: { any: ['dusk', 'noon', 'moon', 'dawn', 'rain'], day: ['noon', 'gray', 'rain'], dusk: ['dusk', 'dawn'], night: ['moon', 'storm'] },
  lock: { any: ['lit'] },
  house: { any: ['night', 'fog', 'night', 'storm'], day: ['gray', 'rain'], dusk: ['dusk'], night: ['night', 'fog', 'storm'] },
  street: { any: ['ember', 'night', 'dusk', 'fog'], day: ['gray', 'rain'], dusk: ['dusk', 'ember'], night: ['night', 'fog'] },
  ferry: { any: ['wreck', 'shoal', 'slick', 'icy'], day: ['rain', 'gray'], dusk: ['dusk'], night: ['wreck', 'moon'] },
  tunnel: { any: ['black'] },
  cube: { any: ['clean'] }
}
export const TIMES = { any: 'By layout', day: 'Day', dusk: 'Evening', night: 'Night' }
export const timesOf = site => Object.keys(TIMES).filter(k => OF[site][k])
// time: what was chosen for the match, if the place has it.
export const moodOf = (site, seed, time) => { const o = OF[site], l = Object.hasOwn(TIMES, time) && o[time] || o.any; return M[l[(Math.imul(seed ^ seed >>> 9, 2654435761) >>> 12) % l.length]] }
// Some layouts bring their own, unless another time of day was chosen.
export const mood = map => map.sky && (!OF[map.site][map.time] || map.time === 'any' || map.time === 'night') ? M[map.sky] : moodOf(map.site, map.seed, map.time)
// How dark it is, from 0 to 1.
export const dark = m => Math.max(0, Math.min(1, 1.25 - m.low[1] * 2.2))
