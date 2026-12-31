// What the modes with rounds, flags or the infected sound like. On the screen there
// are numbers, marks and a call or two, never an explanation. The rules
// are in rounds.js and flags.js, survival has its own in calls.js.
import { at } from './points.js'
import { left } from './one.js'

const clock = s => `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`
const count = (g, t) => g.soldiers.filter(p => p.team === t && p.alive).length

// Tells what happened. True when there is nothing else to say about it.
export function briefed(g, e, { all, play, own }) {
  const p = g.find(e.p)
  if (e.e === 'phase') {
    if (e.to === 'wait') all(s => s.hud.call(`Round ${e.n}`))
    else if (e.to === 'on') play(g.mode === 'quarantine' ? 'round' : 'go')
    else {
      play('over', .6)
      all((s, me) => s.hud.call(g.mode === 'quarantine' ? e.won === 1 ? 'The living win' : 'All infected' : !e.won ? 'Nobody wins the round' : e.won === me.team ? 'Round won' : 'Round lost'))
    }
  } else if (e.e === 'turn') {
    const by = g.find(e.by)
    play('shriek', 1, own(p) ? null : p)
    all((s, me) => {
      s.hud.fell(g, { ...e, w: 'turn' })
      if (p === me) s.input.rumble(1, 400); else if (by === me) play('kill')
    })
  } else if (e.e === 'bomb') {
    if (e.do === 'set') { play('multi', .8); all(s => s.hud.call(`Bomb at ${e.s}`)) }
    else if (e.do !== 'clear') play('load', .8, p)
  } else if (e.e === 'point') play(e.t ? 'multi' : 'tap', .5)
  else if (e.e === 'tag') { if (own(p)) play(e.own ? 'tap' : 'kill', .7) }
  else if (e.e === 'hill') { if (e.do === 'moves') play('multi', .7); else if (e.t === 1 || e.t === 2) play('tap') }
  else if (e.e === 'flag') play(e.do === 'take' ? 'multi' : e.do === 'score' ? 'over' : 'tap', .5)
  else return false
  return true
}

// How far along it is, what someone does right here: from 0 to 1, or -1.
export function doing(g, me) {
  if (!me.alive) return -1
  if (g.mode === 'bomb' && g.phase === 'on' && g.works?.p === me) return g.works.t
  if (g.mode === 'point') { const o = g.points.find(o => at(me, o)); if (o && o.team !== me.team) return o.by === me.team ? o.k : 0 }
  return -1
}

// The middle of the line on top: [class, text] for each part.
export function headline(g, me) {
  const rest = Math.max(0, Math.ceil(g.till - g.time))
  if (g.mode === 'quarantine') return [[`t1${me.turned ? '' : ' mine'}`, count(g, 1)], ['', `${clock(rest)} · ${g.round} of ${g.goal}${g.score[1] + g.score[2] ? ` · ${me.frags} points` : ''}`], [`t2${me.turned ? ' mine' : ''}`, count(g, 2)]]
  if (g.mode === 'one') { const n = g.soldiers.filter(p => !p.away && left(g, p)).length, m = left(g, me); return [['t1 mine', `${m} ${m === 1 ? 'life' : 'lives'}`], ['', `${n} still in · ${me.frags} kills`]] }
  if (!g.rules.rounds) return null
  const t = i => [`t${i}${me.team === i ? ' mine' : ''}`, g.score[i]]
  return [t(1), ['', `${count(g, 1)} v ${count(g, 2)} · ${g.bomb ? `bomb ${Math.max(0, Math.ceil(g.bomb.at - g.time))}` : clock(rest)} · to ${g.goal}`], t(2)]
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
