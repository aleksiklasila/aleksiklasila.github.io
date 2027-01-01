// What a survival says and sounds like: the texts and noises for all that only
// it has. main.js hands over what happened, with who sits at this screen.
import { ZEDS, formOf } from './zeds.js'
import { caught } from './brief.js'

const HOW = { heat: 'burnt', gas: 'stayed outside too long', sea: 'drowned', nade: 'blew up', fall: 'fell', wire: 'cut by the wire', spikes: 'run through', train: 'met the train', hook: 'hit by the hook', steam: 'boiled', blade: 'cut in two' }
// How someone fell, or '' when it is not one of these.
export const how = (f, e) => { const by = f.find(e.by), c = caught(f, e); return c ? c : e.w === 'claw' ? `torn down by ${by?.zed ? (ZEDS[by.zed].boss ? by.name : `a ${by.name.toLowerCase()}`) : 'the dead'}` : f.rules.horde ? HOW[e.w] || '' : '' }
export const named = (g, kind) => kind === 'boss' ? g.map.boss : ZEDS[kind]?.name || ''

// Gives true when there is nothing else to do about it. all(f): for each of the
// screens.
export function called(g, e, { all, play, own }) {
  const p = g.find(e.p)
  if (e.e === 'round') {
    play('round', e.boss ? 1 : .7)
    if (e.boss) play('roar', .8)
    // Where that is on the way out, if there is one: see mark in the maps.
    const at = g.map.mark?.(g.stage.n)
    all(s => s.hud.call(at || e.odd ? `Round ${e.n} · ${e.odd || at}` : `Round ${e.n}`))
  } else if (e.e === 'stage') {
    play('over', .5)
    if (e.out) { play('round', 1); all(s => s.hud.call(g.map.exit.text)) }
    if (g.map.shifts) { play('lift', 1.4); play('thud', 1.6) }
    all((s, me) => { if (me.alive) s.input.rumble(.3, 200) })
  } else if (e.e === 'lift') play('lift', 1, e.ids.some(id => own(g.find(id))) ? null : p)
  else if (e.e === 'hush') { play('click', 1.6, e); play('thud', .6, e) }
  else if (e.e === 'claw') play('claw', .8, p)
  else if (e.e === 'enter') play(e.how === 'drop' ? 'thud' : e.how === 'rise' ? 'hit-dirt' : 'step-wood', e.how === 'drop' ? .7 : 1.1, e)
  else if (e.e === 'quake') { play('thud', 2, e); play('boom', .5, e) }
  else if (e.e === 'slam') { play('thud', 1.2, p); play('roar', .8, p) }
  else if (e.e === 'roar') play(ZEDS[p?.zed]?.boss ? 'roar' : VOICE[p?.zed] || 'roar', 1.5, p)
  else if (e.e === 'spit') play('spit', 1, p)
  else if (e.e === 'boom' && e.acid) play('burst', 1.3, e)
  else if (e.e === 'took' && (e.gun || e.what)) all((s, me) => { if (me === p) play('take') })
  else if (e.e === 'kill' && p?.zed) {
    play('fallen', .8, p)
    all((s, me) => {
      if (e.by !== me.id) return
      play(e.multi > 3 ? 'multi' : 'kill', .5)
    })
  } else return false
  return true
}
const VOICE = { rats: 'squeak', hound: 'growl', crawler: 'click', spider: 'click', brood: 'click', crab: 'click', raptor: 'shriek', spitter: 'hiss' }
// Now and then one of them is heard.
let next = 0
export function moans(g, ears, play) {
  if (g.time < next && next - g.time < 3) return
  next = g.time + .7 + Math.random() * 1.3
  const l = g.soldiers.filter(p => p.zed && p.alive && ears.some(e => Math.hypot(p.x - e.x, p.z - e.z) < 22))
  if (l.length) { const p = l[Math.random() * l.length | 0]; play(VOICE[p.zed === 'boss' ? { rex: 'raptor', queen: 'spider', king: 'crab' }[formOf(p.zed, p.look)] || 'hulk' : p.zed] || 'groan', p.size > 1.2 ? 1.2 : .7, p) }
}
export const ended = (g, team) => g.over.team === team ? [g.map.ends || 'You made it', `All ${g.goal} rounds`] : [`Overrun in round ${g.round}`, '']
