// What each place looks like. Colours, what grows there, and what its ground, walls
// and sides are made of: floor and side are patterns, see view.js. trim: what stands
// on the walls, slab: a lane is only a deck, on stilts or on nothing. moods: some
// skies for each place, a hole gets one of them by its seed. falls: what is in the
// air, dark: one that is not for everybody, see settings.
export const LOOKS = {
  garden: {
    turf: '#4fa53f', edge: '#e9e2d0', side: '#a58a68', block: '#8a6242', ground: '#7db255', far: '#5c9447', sky: ['#5fb0e8', '#d8eef5'], sun: ['#fff1d2', 2.6, [6, 11, 4]], sky2: ['#d6ecff', '#7c9a58', 1.35],
    floor: 1, wall: 1, trim: 'hedge', beast: 'duck', water: '#2f86b5', grow: ['tree', 'tree', 'bush', 'bush', 'flower', 'flower', 'rock', 'mushroom'], marks: ['gazebo', 'mill', 'greenhouse', 'fountain'],
    moods: [
      { falls: 'petals' },
      { sky: ['#e58a5c', '#ffe0b0'], sun: ['#ffc98a', 2.7, [9, 5, 3]], sky2: ['#ffe2c8', '#7c8a58', 1.3], turf: '#6ea23a', falls: 'leaves' },
      { sky: ['#7c93a4', '#c3ced3'], sun: ['#e8eef2', 1.3, [4, 11, 5]], sky2: ['#d5e0e8', '#6f8660', 1.7], turf: '#3f9348', falls: 'rain' }
    ]
  },
  canyon: {
    rough: '#8b7a3c', sand: '#f0d59a', turf: '#d39a55', edge: '#8c4a2c', side: '#b8663c', block: '#7c4a2d', ground: '#dfa468', far: '#c4713f', sky: ['#4a9fd8', '#f8dfb8'], sun: ['#ffe2b0', 3, [8, 9, -3]], sky2: ['#fbe4c4', '#b8703f', 1.2],
    floor: 5, wall: 2, trim: 'stones', beast: 'weed', water: '#3a1f18', deep: true, grow: ['cactus', 'cactus', 'rock', 'rock', 'dry', 'mesa'], marks: ['arch', 'spire', 'arch', 'wagon'],
    moods: [
      { falls: 'dust' },
      { sky: ['#a03f52', '#ffb26a'], sun: ['#ff9c5a', 3, [10, 4, -4]], sky2: ['#ffc9a0', '#8a4a3a', 1.3], turf: '#c57f48' },
      { sky: ['#3a7fc0', '#e8f0ea'], sun: ['#fff4dc', 3.2, [3, 12, -2]], turf: '#b9826a', edge: '#f0d9ae' }
    ]
  },
  winter: {
    rough: '#f3f8fc', sand: '#dfe9f2', turf: '#a9d3e2', edge: '#f7fbff', side: '#8fb4cc', block: '#47617e', ground: '#e9f1f8', far: '#cfdfec', sky: ['#86b4d8', '#eef5fa'], sun: ['#fff0dc', 2.1, [-7, 8, 5]], sky2: ['#e2efff', '#a9bdd0', 1.45],
    floor: 7, wall: 5, trim: 'snow', beast: 'penguin', water: '#1c4f73', grow: ['pine', 'pine', 'pine', 'rock', 'snowman', 'crystal'], marks: ['cabin', 'igloo', 'cabin', 'liftmast'],
    moods: [
      { falls: 'snow' },
      { sky: ['#5fa2dc', '#dff0fb'], sun: ['#fff6e0', 2.5, [-5, 10, 6]], turf: '#6fae9d' },
      { sky: ['#0d1f3c', '#3f7f88'], sun: ['#bcd6ff', 1.7, [-6, 9, 4]], sky2: ['#a9cbe8', '#5d7892', 1.7], ground: '#b9cfe2', far: '#8aa8c4', falls: 'snow', dark: true, aurora: true }
    ]
  },
  volcano: {
    rough: '#2c2529', stream: '#ff7a2a', sand: '#9b8a86', turf: '#6d6068', edge: '#c98a5a', side: '#3c3236', block: '#8a7f90', ground: '#5a4d52', far: '#3f353b', sky: ['#33222f', '#d5673a'], sun: ['#ffdcc0', 2.7, [-6, 9, -5]], sky2: ['#ffd2bd', '#6a5560', 1.9],
    floor: 6, wall: 4, trim: 'spikes', beast: 'lava', water: '#ff6a1c', glow: true, rivers: '#ff7a2a', grow: ['column', 'column', 'rock', 'dead', 'vent'], marks: ['cone', 'geyser', 'cone', 'columns'],
    moods: [
      { falls: 'embers' },
      { sky: ['#4a5a66', '#c9b7a4'], sun: ['#fff0da', 2.6, [-5, 10, -4]], sky2: ['#e6e0da', '#6a5a58', 1.6], turf: '#56656f', edge: '#d8b04a', falls: 'ash' },
      { sky: ['#1a0f18', '#a8321e'], sun: ['#ffb890', 2.3, [-7, 7, -5]], sky2: ['#ffb8a0', '#6a4048', 1.7], falls: 'embers', dark: true }
    ]
  },
  harbor: {
    rough: '#4f7f5c', turf: '#c39a68', edge: '#f2f0e6', side: '#6b4a30', block: '#2f6f9f', ground: '#e3cf9d', far: '#6f9a58', sky: ['#3f9fe0', '#e4f4fa'], sun: ['#fff2d6', 2.8, [5, 10, 6]], sky2: ['#dff2ff', '#5f94a8', 1.4],
    floor: 2, wall: 3, trim: 'rope', slab: 'stilts', sea: '#2a8fb8', beast: 'crab', water: '#2a8fb8', grow: ['palm', 'palm', 'rock', 'reed', 'barrel'], marks: ['lighthouse', 'boat', 'crane', 'boat'],
    moods: [
      {},
      { sky: ['#d9705a', '#ffd9a0'], sun: ['#ffc080', 2.8, [9, 4, 5]], sky2: ['#ffe0c4', '#5f7488', 1.35], sea: '#3a6f94', water: '#3a6f94' },
      { sky: ['#5d707c', '#a9b8bc'], sun: ['#e4ecf0', 1.4, [4, 11, 5]], sky2: ['#d0dde2', '#50707c', 1.6], sea: '#35697a', water: '#35697a', falls: 'rain' }
    ]
  },
  fort: {
    rough: '#4c7f3a', turf: '#8d8a94', edge: '#cfc8b8', side: '#8c8476', block: '#8f2f38', ground: '#8f9162', far: '#6f6c4e', sky: ['#6d9bc8', '#e9e4d4'], sun: ['#ffeccb', 2.6, [7, 9, -5]], sky2: ['#e4ecf6', '#76705f', 1.45],
    floor: 3, wall: 6, trim: 'crenel', beast: 'knight', water: '#2c6470', grow: ['cypress', 'cypress', 'ruin', 'pillar', 'rock', 'heather', 'heather', 'heather', 'banner', 'torch'], marks: ['castle', 'watchtower', 'castle', 'tent'],
    moods: [
      {},
      { sky: ['#141b38', '#4a4f7c'], sun: ['#c4d2ff', 1.9, [6, 9, -4]], sky2: ['#b4c0ea', '#5c5a6c', 1.6], ground: '#565b52', far: '#3f4145', turf: '#7a7a92', dark: true, falls: 'fireflies', stars: true },
      { sky: ['#8c8f98', '#cfd0cc'], sun: ['#f0eee6', 1.6, [5, 11, -3]], sky2: ['#dcdfe4', '#6e6c62', 1.6], turf: '#9a4048', falls: 'rain' }
    ]
  },
  orbit: {
    rough: '#221d44', sand: '#a9a3cf', turf: '#4a4488', edge: '#38e0d0', side: '#2a2750', block: '#8a7be0', ground: '#12102a', far: '#201c44', sky: ['#070618', '#1c1846'], sun: ['#fff4ff', 2.6, [-6, 10, 4]], sky2: ['#c4c8ff', '#4a3f8c', 1.8],
    floor: 4, wall: 7, trim: 'lamps', slab: 'float', void: true, stars: true, beast: 'robot', water: '#05040f', deep: true, grow: ['asteroid', 'asteroid', 'crystal'], marks: ['planet', 'ringed', 'station', 'planet'],
    moods: [
      { beneath: 'moon' },
      { beneath: 'giant', turf: '#7a3f78', edge: '#ffb0e8', side: '#3a1f4c', sky: ['#12041c', '#4c1a4a'], sky2: ['#ffd0f4', '#7a3f8c', 1.8] },
      { beneath: 'blue', turf: '#8a919c', edge: '#f2f4f8', side: '#4a505c', block: '#e07a3a', sky: ['#04060c', '#14202e'], sky2: ['#e4ecff', '#4c5868', 1.7] }
    ]
  }
}
// The looks of one hole. day: never one of the dark ones, unless all of them are.
export function lookOf(hole, day = false) {
  const look = LOOKS[hole.place], l = look.moods.filter(m => !day || !m.dark), n = Math.imul((hole.seed || 0) + 7 * (hole.long || 0) + 13, 2654435761) >>> 8
  return { ...look, ...l[n % l.length] }
}
export const COLORS = ['#ffffff', '#ff5d52', '#4fb2ff', '#ffd23f', '#b47cff', '#5fdc7d', '#ff9a3d', '#ff8fc7', '#3f4756']
