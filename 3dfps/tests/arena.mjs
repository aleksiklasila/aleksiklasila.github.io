// A plain floor with a few things on it, to try exact things on: a crate, a
// ledge, a high platform and a wall.
import { Build } from '../build.js'
import { World } from '../physics.js'
import { dice } from '../shared.js'

export function arena() {
  const b = new Build(dice(1))
  b.box(-20, -1, -20, 20, 0, 20, 'plate')
  b.box(-10, 0, -10, -8, 1.1, -8, 'crate')
  b.box(4, 0, -10, 8, 1.45, -6, 'crate')
  b.box(4, 0, 4, 8, 1.7, 8, 'crate')
  b.box(-10, 0, 12, 10, 8, 13, 'plate')
  const map = { site: 'rig', seed: 0, solids: b.solids, looks: b.looks, ladders: [], lamps: [], signs: [], spots: [], nests: [], sea: -8, drowned: -7, long: 20, wide: 20, levels: [0], middle: { name: 'Middle', x: 4, z: 4 }, starts: [[[0, 0, 0], [3, 0, 3]], [[-15, 0, 0]], [[15, 0, 0]]], supplies: [] }
  map.world = new World(map)
  return map
}
