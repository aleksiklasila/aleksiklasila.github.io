// Which match a mode is, for the host, and what of it a guest has to know.
import { Game } from './sim.js'
import { Horde, horde } from './horde.js'
import { Rounds, Bomb, Quarantine, rounds, bomb, quarantine } from './rounds.js'
import { Flags, flags } from './flags.js'
import { Points, points } from './points.js'
import { Tags, tags } from './tags.js'
import { Hill, hill } from './hill.js'
import { One, one } from './one.js'

const GAME = { horde: Horde, last: Rounds, bomb: Bomb, quarantine: Quarantine, flag: Flags, point: Points, tags: Tags, hill: Hill, one: One }
export const GUEST = { horde, last: rounds, bomb, quarantine, flag: flags, point: points, tags, hill, one }
export const open = o => new (GAME[o.mode] || Game)(o)
