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
  tdm: { name: 'Team deathmatch', short: 'TDM', teams: true, goals: [20, 40, 60, 100], goal: 40, unit: 'kills', about: 'Two teams, each from its own end. The first one to the kills wins.' },
  ffa: { name: 'Free for all', short: 'FFA', teams: false, goals: [10, 20, 30, 50], goal: 20, unit: 'kills', about: 'Everyone for themselves. First to the kills wins.' },
  hold: { name: 'Hold the middle', short: 'Hold', teams: true, goals: [60, 100, 150], goal: 100, unit: 'points', about: 'A point for every second that only your team is in the middle. Kills help, but do not count.' },
  race: { name: 'Gun race', short: 'Race', teams: false, goals: [], goal: 0, unit: 'guns', about: 'Every kill gives the next gun. The one who wins with the last one, the knife, wins it all.' },
  horde: { name: 'Survival', short: 'Survival', teams: true, horde: true, goals: [10, 15, 20], goal: 10, unit: 'rounds', about: 'Together against the dead. Every round there are more of them, every fifth one brings something worse, and the place opens up as you go.' }
}
export const TEAMS = [{ name: '', color: '#ffb84d' }, { name: 'Blue', color: '#5ab0ff' }, { name: 'Red', color: '#ff6b57' }]
export const LEVELS = ['Easy', 'Normal', 'Hard', 'Expert']
