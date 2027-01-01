export const TAU = Math.PI * 2, RAD = Math.PI / 180
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v
export const lerp = (a, b, t) => a + (b - a) * t
// Moves a towards b by at most d.
export const near = (a, b, d) => a < b ? Math.min(b, a + d) : Math.max(b, a - d)
// The short way round from one angle to another.
export function turn(a, b) {
  const d = (b - a) % TAU
  return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d
}
// Where someone looks who has this yaw and pitch. North is -z.
export const ahead = (yaw, pitch) => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)]
export const yawTo = (dx, dz) => Math.atan2(-dx, -dz)

// The same row of random numbers for the same seed.
export function dice(seed) {
  let a = seed >>> 0
  return () => {
    a = a + 0x6d2b79f5 | 0
    let t = Math.imul(a ^ a >>> 15, 1 | a)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}

export const STEP = 1 / 60
export const MOST = 12
export const MODES = {
  tdm: { name: 'Crew War', short: 'Crews', teams: true, kills: true, goals: [20, 40, 60, 100], goal: 40, unit: 'kills', about: 'Team deathmatch: two teams, each from its own end. The first one to the kills wins.' },
  ffa: { name: 'Every Hand', short: 'Solo', teams: false, kills: true, goals: [15, 30, 45], goal: 15, unit: 'kills', about: 'Free for all: everyone for themselves. First to the kills wins.' },
  hold: { name: 'Core Hold', short: 'Hold', teams: true, goals: [60, 100, 150], goal: 100, unit: 'points', about: 'A point for every second that only your team is in the middle. Kills help, but do not count.' },
  point: { name: 'Three Valves', short: 'Valves', teams: true, points: true, goals: [60, 100, 150], goal: 100, unit: 'points', about: 'Three places. Stand at one to make it yours: each gives your team points as long as you have it.' },
  tags: { name: 'Tag Haul', short: 'Tags', teams: true, goals: [15, 30, 50], goal: 30, unit: 'tags', about: 'Who falls leaves a tag. Pick up those of the others for a point, and your own so that they get none.' },
  hill: { name: 'Moving Shift', short: 'Shift', teams: true, goals: [60, 100, 150], goal: 100, unit: 'points', about: 'One place at a time: a point for every second that only your team is in it. After 45 seconds it is somewhere else.' },
  flag: { name: 'Flag Run', short: 'Flag', teams: true, goals: [3, 5, 7], goal: 3, unit: 'flags', about: 'Take the flag of the others and bring it to your own, which has to be at home.' },
  bomb: { name: 'Blast Crew', short: 'Blast', teams: true, rounds: true, freeze: true, wait: 4, time: 180, goals: [3, 5, 7, 9], goal: 5, unit: 'rounds', about: 'One life. One side sets a bomb at A or B, the other one stops it. Then the sides change.' },
  last: { name: 'Last Crew', short: 'Crew', teams: true, rounds: true, freeze: true, wait: 4, time: 180, goals: [5, 7, 9], goal: 5, unit: 'rounds', about: 'Two teams, and one life in each round. The side that is left wins it.' },
  quarantine: { name: 'Blight', short: 'Blight', teams: true, single: true, rounds: true, wait: 20, time: 160, goals: [5, 7, 9], goal: 7, unit: 'rounds', about: 'One of you is infected, and whoever they get is too. Hold out until the time is up. They heal when they stand still.' },
  one: { name: 'Single Round', short: 'Single', teams: false, bare: true, goals: [3, 5, 7], goal: 3, unit: 'lives', asks: 'Lives', about: 'One bullet and a knife. Every hit kills, and a kill gives the bullet back. The last one with a life left wins.' },
  race: { name: 'Rack Run', short: 'Rack', bare: true, teams: false, goals: [], goal: 0, unit: 'guns', about: 'Every kill gives the next gun. The one who wins with the last one, the knife, wins it all.' },
  horde: { name: 'Night Shift', short: 'Night', teams: true, horde: true, goals: [10, 15, 20], goal: 10, unit: 'rounds', about: 'Together against what comes at night: soldiers that fell, and what lives where you are. Every round there are more of them, every fifth one brings something worse, and the place opens up as you go.' }
}
// Whether it is a side that wins, not one person.
export const sided = r => r.teams && !r.single
export const TEAMS = [{ name: '', color: '#ffb84d' }, { name: 'Blue', color: '#5ab0ff' }, { name: 'Red', color: '#ff6b57' }]
export const LEVELS = ['Easy', 'Normal', 'Hard', 'Expert']
// How health comes back by itself: so many seconds after the last hit, so much
// per second.
export const HEALING = [
  { name: 'None', after: Infinity, rate: 0 },
  { name: 'Low', after: 10, rate: 4 },
  { name: 'Medium', after: 7, rate: 8 },
  { name: 'High', after: 5, rate: 14 },
  { name: 'Very high', after: 3, rate: 28 }
]
export const HEALS_AS = 3
// One number for all that is solid in a layout: whether two are the same.
export function sum(map) {
  let h = 2166136261
  for (const b of map.solids) for (const k of ['x1', 'y1', 'z1', 'x2', 'y2', 'z2']) h = Math.imul(h ^ Math.round(b[k] * 1000), 16777619)
  return h >>> 0
}
