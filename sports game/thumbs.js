// What stands on the three buttons for thumbs, at each moment: on a phone there
// is no room for a line that explains it.
const FEET = ['Left', 'Right']
const SAYS = {
  sprint: (a, race) => [...FEET, race.phase !== 'go' ? 'Hold' : a.kicked ? 'Dip' : 'Kick'],
  hurdles: () => [...FEET, 'Jump'],
  swim: () => [...FEET, 'Breathe'],
  kayak: () => [...FEET, ''],
  long: a => [...FEET, a.phase === 'fly' ? 'Legs' : 'Jump'],
  triple: a => [...FEET, a.phase === 'hold' ? 'Let go' : a.phase === 'plant' ? 'Hold' : 'Jump'],
  high: a => [...FEET, a.phase === 'dip' || a.arched ? 'Let go' : a.phase === 'fly' ? 'Arch' : 'Jump'],
  vault: a => a.phase === 'bends' ? ['Legs', 'Legs', 'Let go'] : [...FEET, a.phase === 'fly' ? 'Push' : 'Plant'],
  shot: a => ['Leg', 'Hip', a.phase === 'run' ? 'Hold' : a.phase === 'sink' ? 'Let go' : 'Arm'],
  javelin: a => a.phase === 'fly' ? ['▲ Up', '▼ Down', ''] : [...FEET, 'Throw'],
  hammer: () => [...FEET, 'Let go'],
  archery: a => ['◀', '▶', a.phase === 'hold' ? 'Let go' : 'Draw'],
  lift: a => [...a.phase === 'hold' ? ['◀', '▶'] : FEET, 'Under'],
  ski: a => ['◀', '▶', a.phase === 'ready' ? 'Go' : a.phase === 'run' ? 'Push' : 'Land'],
  skeet: () => [...FEET, 'Gold'],
  tramp: a => [...a.way ? ['Twist', 'Twist'] : ['Back', 'Front'], a.bed >= 0 || !a.way ? 'Push' : 'Tuck']
}
export const thumbsFor = (id, act, race) => SAYS[id](act.now || act, race || { phase: 'go' })
export const ALL = Object.keys(SAYS)
