// What the modes with rounds, flags or the infected say and sound like. The rules
// are in rounds.js and flags.js, survival has its own in calls.js.
import { SET, HEALS } from './rounds.js'
import { at } from './points.js'
import { on } from './hill.js'
import { left } from './one.js'
import { TEAMS } from './shared.js'

const clock = s => `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`
const gap = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.6, a.z - b.z)
const count = (g, t) => g.soldiers.filter(p => p.team === t && p.alive).length

// The line under the name of the mode when it begins.
export function intro(g, me) {
  const t = TEAMS[me.team].name
  if (g.mode === 'quarantine') return `${g.goal} rounds. Somebody will be infected`
  if (g.mode === 'last') return `You are ${t}. One life in each round, first to ${g.goal}`
  if (g.mode === 'bomb') return `You are ${t}. ${me.team === g.raids ? 'Set the bomb at A or B' : 'Keep them away from A and B'}`
  if (g.mode === 'flag') return `You are ${t}. First to ${g.goal} flags`
  if (g.mode === 'hold') return `You are ${t}. Hold the ${g.map.middle.name.toLowerCase()}`
  if (g.mode === 'point') return `You are ${t}. Take A, B and C, first to ${g.goal}`
  if (g.mode === 'tags') return `You are ${t}. Pick up their tags, first to ${g.goal}`
  if (g.mode === 'hill') return `You are ${t}. Be alone in the place that is marked`
  if (g.mode === 'one') return `${g.goal} lives, one bullet. A kill gives it back`
  if (g.mode === 'race') return 'A kill gives the next gun'
  return g.rules.teams ? `You are ${t}. First team to ${g.goal}` : `First to ${g.goal}`
}

// Tells what happened. True when there is nothing else to say about it.
export function briefed(g, e, { all, play, own }) {
  const p = g.find(e.p)
  if (e.e === 'phase') {
    if (e.to === 'wait') all((s, me) => s.hud.call(`Round ${e.n}`, g.mode === 'quarantine' ? 'Find a place to hold' : g.mode === 'bomb' ? me.team === g.raids ? 'You bring the bomb' : 'You guard A and B' : ''))
    else if (e.to === 'on') play(g.mode === 'quarantine' ? 'round' : 'go')
    else {
      const why = { clear: 'The bomb is cleared', boom: 'The bomb went off' }[e.why] || ''
      play('over', .6)
      all((s, me) => s.hud.call(g.mode === 'quarantine' ? e.won === 1 ? 'The living win' : 'All infected' : !e.won ? 'Nobody wins the round' : e.won === me.team ? 'Round won' : 'Round lost', why))
    }
  } else if (e.e === 'turn') {
    const by = g.find(e.by)
    play('shriek', 1, own(p) ? null : p)
    all((s, me) => {
      s.hud.fell(g, { ...e, w: 'turn' })
      if (p === me) { s.input.rumble(1, 400); s.hud.call('You are infected', e.by && by !== me ? `by ${by?.name}. Get the others` : 'Get the others'); s.hud.news(`You heal when you stand still for ${HEALS} seconds`, 4200) }
      else if (by === me) { play('kill'); s.hud.call(`${p.name} is infected`, '') }
      else if (!e.by) s.hud.call(`${p.name} is infected`, me.turned ? '' : 'Stay away from them')
    })
  } else if (e.e === 'bomb') {
    if (e.do === 'set') { play('multi', .8); all((s, me) => s.hud.call(`Bomb at ${e.s}`, me.team === g.raids ? 'Keep them away from it' : 'Clear it')) }
    else if (e.do !== 'clear') play('load', .8, p)
  } else if (e.e === 'point') {
    play(e.t ? 'multi' : 'tap', .5)
    all((s, me) => s.hud.news(!e.t ? me.team === e.by ? `${e.s} is nobody's now` : `You lost ${e.s}` : me.team === e.t ? `Your team has ${e.s}` : `${TEAMS[e.t].name} has ${e.s}`, 1800))
  } else if (e.e === 'tag') {
    if (own(p)) play(e.own ? 'tap' : 'kill', .7)
    all((s, me) => { if (p === me) s.hud.news(e.own ? 'Denied' : 'Confirmed', 1100) })
  } else if (e.e === 'hill') {
    if (e.do === 'moves') { play('multi', .7); all(s => s.hud.call('It moves', 'Look for the new place')) }
    else if (e.t === 1 || e.t === 2) { play('tap'); all((s, me) => s.hud.news(e.t === me.team ? 'Your team holds it' : `${TEAMS[e.t].name} holds it`, 1300)) }
  } else if (e.e === 'flag') {
    const flag = me => me.team === e.t ? 'your flag' : 'their flag'
    if (e.do === 'take') { play('multi', .5); all((s, me) => s.hud.news(p === me ? 'You have it: bring it to your own flag' : `${p?.name} has ${flag(me)}`, 2600)) }
    else if (e.do === 'drop') all((s, me) => s.hud.news(me.team === e.t ? 'Your flag lies there: touch it' : 'Their flag was dropped', 2200))
    else if (e.do === 'home') { play('tap'); all((s, me) => s.hud.news(me.team === e.t ? 'Your flag is home again' : 'Their flag is home again', 1800)) }
    else { play('over', .5); all((s, me) => s.hud.call(me.team === e.t ? 'They got your flag' : 'Flag captured', `${p?.name || ''} · ${e.score[1]} : ${e.score[2]}`)) }
  } else return false
  return true
}

// What someone could do right here, or should know now.
export function hint(g, me) {
  if (g.phase === 'wait') return g.mode === 'quarantine' ? `Someone turns in ${Math.max(0, Math.ceil(g.till - g.time))}` : `Starts in ${Math.max(0, Math.ceil(g.till - g.time))}`
  if (!me.alive) return ''
  if (g.mode === 'bomb' && g.phase === 'on') {
    const w = g.works
    if (w?.p === me) return `${g.bomb ? 'Clearing' : 'Setting'} the bomb: ${Math.round(w.t * 100)} %`
    if (g.bomb ? me.team !== g.raids && gap(me, g.bomb) < 3 : me.team === g.raids && g.sites.some(s => gap(me, s) < 3)) return g.bomb ? 'Stand still at the bomb to clear it' : `Stand still here for ${SET} seconds to set the bomb`
  }
  if (g.mode === 'point') {
    const o = g.points.find(o => at(me, o))
    if (o && o.team !== me.team) return g.soldiers.some(q => q.team !== me.team && at(q, o)) ? `They are at ${o.name} too` : `${o.team ? 'Clearing' : 'Taking'} ${o.name}: ${Math.round((o.by === me.team ? o.k : 0) * 100)} %`
  }
  if (g.mode === 'hill') {
    if (g.moves < 10) return `It moves in ${Math.ceil(g.moves)}`
    if (on(me, g.hill)) return g.holds === 3 ? 'They are in here too' : ''
  }
  if (g.mode === 'flag') {
    const own = g.flags[me.team - 1]
    if (g.flags[2 - me.team].by === me.id) return own.away ? 'Your own flag has to be home first' : 'Bring it to your flag'
  }
  return ''
}

// The middle of the line on top: [class, text] for each part.
export function headline(g, me) {
  const rest = Math.max(0, Math.ceil(g.till - g.time)), on = g.phase === 'on'
  if (g.mode === 'quarantine') return [[`t1${me.turned ? '' : ' mine'}`, count(g, 1)], ['', `${on ? clock(rest) : `Round ${g.round}`} · ${g.round} of ${g.goal}${g.score[1] + g.score[2] ? ` · ${me.frags} points` : ''}`], [`t2${me.turned ? ' mine' : ''}`, count(g, 2)]]
  if (g.mode === 'one') { const n = g.soldiers.filter(p => !p.away && left(g, p)).length, m = left(g, me); return [['t1 mine', `${m} ${m === 1 ? 'life' : 'lives'}`], ['', `${n} still in · ${me.frags} kills`]] }
  if (!g.rules.rounds) return null
  const t = i => [`t${i}${me.team === i ? ' mine' : ''}`, g.score[i]]
  return [t(1), ['', `${count(g, 1)} v ${count(g, 2)} · ${g.bomb ? `bomb ${Math.max(0, Math.ceil(g.bomb.at - g.time))}` : on ? clock(rest) : `round ${g.round}`} · to ${g.goal}`], t(2)]
}
// The bomb is heard, faster and faster.
let beep = 0
export function ticks(g, play) {
  const b = g.bomb
  if (!b) { beep = 0; return }
  if (g.time < beep && beep - g.time < 2) return
  beep = g.time + Math.max(.12, Math.min(1, (b.at - g.time) / 22))
  play('beep', 1.6, b)
}
export const caught = (f, e) => e.w === 'turn' ? 'infected' : e.w === 'claw' && f.find(e.by)?.turned ? 'got' : e.w === 'bomb' ? 'was at the bomb' : ''
