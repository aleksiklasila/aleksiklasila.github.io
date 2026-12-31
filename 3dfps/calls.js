// What a survival says and sounds like: the texts and noises for all that only
// it has. main.js hands over what happened, with who sits at this screen.
import { TELL } from './giants.js'
import { WEAPONS } from './weapons.js'
import { ZEDS, formOf } from './zeds.js'
import { caught } from './brief.js'
import { GRACE } from './stage.js'

const HOW = { heat: 'burnt', gas: 'stayed outside too long', sea: 'drowned', nade: 'blew up', fall: 'fell' }
// How someone fell, or '' when it is not one of these.
export const how = (f, e) => { const by = f.find(e.by), c = caught(f, e); return c ? c : e.w === 'claw' ? `torn down by ${by?.zed ? (ZEDS[by.zed].boss ? by.name : `a ${by.name.toLowerCase()}`) : 'the dead'}` : f.rules.horde ? HOW[e.w] || '' : '' }
export const named = (g, kind) => kind === 'boss' ? g.map.boss : ZEDS[kind]?.name || ''

// Gives true when there is nothing else to do about it. all(f): for each of the
// screens.
export function called(g, e, { all, play, own }) {
  const p = g.find(e.p)
  if (e.e === 'round') {
    const z = ZEDS[e.boss]
    play('round', e.boss ? 1 : .7)
    if (e.boss) play('roar', .8)
    all(s => s.hud.call(`Round ${e.n}`, z ? `${named(g, e.boss)}${z.tell ? `: ${z.tell}` : z.boss ? `: ${TELL[g.map.cast?.boss] || 'bring it down'}` : ''}` : e.n === g.goal ? 'The last one' : ''))
  } else if (e.e === 'stage') {
    play('over', .5)
    const opens = g.map.regions.some(o => o.from === e.n), lost = g.map.regions.some(o => o.until === e.n - 1), lift = g.map.lifts?.some(l => l.from === e.n)
    all((s, me) => { if (me.alive) s.input.rumble(.3, 200); s.hud.call('Round over', lift ? 'The lift works now' : opens ? 'The way on is open' : 'All bullets are back'); if (lost) s.hud.news(`This part is lost in ${GRACE} seconds: go on`, 5200) })
  } else if (e.e === 'lift') play('lift', 1, e.ids.some(id => own(g.find(id))) ? null : p)
  else if (e.e === 'claw') play('claw', .8, p)
  else if (e.e === 'quake') { play('thud', 2, e); play('boom', .5, e) }
  else if (e.e === 'slam') { play('thud', 1.2, p); play('roar', .8, p) }
  else if (e.e === 'roar') play(ZEDS[p?.zed]?.boss ? 'roar' : VOICE[p?.zed] || 'roar', 1.5, p)
  else if (e.e === 'spit') play('spit', 1, p)
  else if (e.e === 'boom' && e.acid) play('burst', 1.3, e)
  else if (e.e === 'took' && e.what) all((s, me) => { if (me === p) { play('take'); s.hud.news({ heal: 'Health', few: 'Bullets for this gun', all: 'All bullets and grenades' }[e.what] || `${WEAPONS[e.what]?.name}: a ${WEAPONS[e.what]?.kind.toLowerCase()}, until it is empty`, 1200) } })
  else if (e.e === 'kill' && p?.zed) {
    play('fallen', .8, p)
    all((s, me) => {
      if (e.by !== me.id) return
      play(e.multi > 3 ? 'multi' : 'kill', .5)
      if (ZEDS[p.zed].boss) s.hud.call(`${p.name} is down`, 'Well done')
      else if (e.multi === 4) s.hud.call('Four in a row')
    })
  } else return false
  return true
}
const VOICE = { rats: 'squeak', hound: 'growl', crawler: 'click', spider: 'click', brood: 'click', crab: 'click', raptor: 'shriek', spitter: 'hiss' }
// Now and then one of them is heard.
let next = 0
export function moans(g, ears, play) {
  if (g.time < next && next - g.time < 3) return
  next = g.time + .35 + Math.random() * .8
  const l = g.soldiers.filter(p => p.zed && p.alive && ears.some(e => Math.hypot(p.x - e.x, p.z - e.z) < 22))
  if (l.length) { const p = l[Math.random() * l.length | 0]; play(VOICE[p.zed === 'boss' ? { rex: 'raptor', queen: 'spider', king: 'crab' }[formOf(p.zed, p.look)] || 'hulk' : p.zed] || 'groan', p.size > 1.2 ? 1.2 : .7, p) }
}
export const ended = (g, team) => g.over.team === team ? ['You made it', `All ${g.goal} rounds`] : [`Overrun in round ${g.round}`, '']
