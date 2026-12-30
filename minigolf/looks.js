// What each place looks like. Colours only, and what grows there.
export const LOOKS = {
  garden: {
    turf: '#4fa53f', edge: '#e9e2d0', side: '#a58a68', block: '#8a6242', ground: '#7db255', far: '#5c9447', sky: ['#5fb0e8', '#d8eef5'], sun: ['#fff1d2', 2.6, [6, 11, 4]], sky2: ['#d6ecff', '#7c9a58', 1.35],
    beast: 'duck', water: '#2f86b5', wet: 'Splash!', grow: ['tree', 'tree', 'bush', 'bush', 'flower', 'flower', 'rock']
  },
  canyon: {
    turf: '#7da646', edge: '#f0d9ae', side: '#a75f38', block: '#7c4a2d', ground: '#dfa468', far: '#c4713f', sky: ['#4a9fd8', '#f8dfb8'], sun: ['#ffe2b0', 3, [8, 9, -3]], sky2: ['#fbe4c4', '#b8703f', 1.2],
    beast: 'weed', water: '#3a1f18', wet: 'Into the gorge', deep: true, grow: ['cactus', 'cactus', 'rock', 'rock', 'dry', 'mesa']
  },
  winter: {
    turf: '#5b9f8b', edge: '#f7fbff', side: '#6d5443', block: '#47617e', ground: '#e9f1f8', far: '#cfdfec', sky: ['#86b4d8', '#eef5fa'], sun: ['#fff0dc', 2.1, [-7, 8, 5]], sky2: ['#e2efff', '#a9bdd0', 1.45],
    beast: 'penguin', water: '#1c4f73', wet: 'Through the ice', air: '#ffffff', grow: ['pine', 'pine', 'pine', 'rock', 'snowman']
  },
  volcano: {
    turf: '#5fa566', edge: '#c9b8a8', side: '#4a3f42', block: '#77707e', ground: '#5a4d52', far: '#3f353b', sky: ['#33222f', '#d5673a'], sun: ['#ffdcc0', 2.7, [-6, 9, -5]], sky2: ['#ffd2bd', '#6a5560', 1.9],
    beast: 'lava', water: '#ff6a1c', wet: 'Into the lava', glow: true, air: '#ff9a3c', grow: ['column', 'column', 'rock', 'dead', 'vent']
  }
}
export const COLORS = ['#ffffff', '#ff5d52', '#4fb2ff', '#ffd23f', '#b47cff', '#5fdc7d', '#ff9a3d', '#ff8fc7']
