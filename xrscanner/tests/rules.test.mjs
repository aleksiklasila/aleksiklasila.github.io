import test from 'node:test'
import {Vector3} from 'three'
import assert from 'node:assert/strict'
import {Round,validRound,modes} from '../src/round.ts'
import {applies,easy,fit,hard,match,medium,pack,standard,unpack} from '../src/rules.ts'
import {Bots} from '../src/bots.ts'
import {Pilot,play} from './pilot.mjs'
import {virtualTime} from './virtual.mjs'

const points=async(mode,ride,level,seconds=60)=>{
  const before=Math.random
  let s=20231,sum=0
  Math.random=()=>(s=s*16807%2147483647)/2147483647
  try{
    for(let k=0;k<2;k++){
      const o=await play(mode,ride,{seconds,setup(p){p.r.rules.level=level}})
      sum+=o.round.arena.scores[1]+o.round.arena.scores[2]
    }
  }finally{Math.random=before}
  return sum
}

test('rules fit into the packet and only count where they mean something',()=>{
  for(let n=0;n<2048;n++)assert.equal(pack(unpack(n)),n)
  const all={level:match,boons:false,finish:false,front:false,base:false,teams:true,charge:2,lift:1}
  assert.deepEqual(fit(all,'survival'),{...standard,charge:2,lift:1},'no score to match, nothing to switch off')
  assert.deepEqual(fit(all,'deathmatch'),{...all,front:true})
  assert.deepEqual(fit(all,'rally'),{level:match,boons:true,finish:true,front:false,base:true,teams:false,charge:2,lift:1})
  assert.ok(modes.every(m=>!applies('front',m) || m==='rally' || m==='party'))
})

test('guests and restored rounds get the rules of the host',()=>{
  const host=new Round(),guest=new Round()
  host.rules={level:hard,boons:false,finish:false,front:true,base:false,teams:true,charge:2,lift:1}
  host.start('deathmatch','robot',120)
  host.arena.bots=6
  const d=Int16Array.from(host.snapshot(false,false))
  assert.ok(validRound(d))
  guest.start('deathmatch','robot',120)
  guest.present(d)
  assert.deepEqual(guest.rules,host.rules)
  assert.equal(guest.arena.bots,6)
  const again=new Round()
  assert.ok(again.restore([...d]))
  assert.deepEqual(again.rules,host.rules)
})

test('the level stays put whatever the score, and match follows it',()=>{
  const bots=new Bots(),r=new Round()
  const form=(level,scores)=>{
    r.rules={...standard,level}
    r.start('race','robot',120)
    r.arena.bots=2
    r.arena.players=[{id:0},{id:1}]
    r.arena.scores=scores
    return bots.form(1,r)
  }
  for(const level of [easy,medium,hard])assert.equal(form(level,[40,0,0,0]),form(level,[0,40,0,0]))
  assert.ok(form(easy,[0,0,0,0])<form(medium,[0,0,0,0]) && form(medium,[0,0,0,0])<form(hard,[0,0,0,0]))
  assert.ok(form(match,[40,0,0,0])>.5 && form(match,[0,40,0,0])<-.5)
  // In teams the level is about the other side.
  r.rules={...standard,level:hard}
  r.start('football','robot',120)
  r.arena.bots=14
  r.arena.red=12
  r.arena.players=[0,1,2,3].map(id=>({id}))
  const [mate,foe]=[1,2,3].map(i=>[r.arena.team(i)===r.arena.team(0),bots.form(i,r)]).sort((a,b)=>b[0]-a[0]).filter((_,i)=>i!==1)
  assert.ok(mate[0] && !foe[0] && mate[1]<foe[1])
})

test('hard bots collect more rings than easy ones on every ride',async()=>{
  for(const ride of ['robot','crawler','bike']){
    const [low,high]=[await points('race',ride,easy),await points('race',ride,hard)]
    assert.ok(high>low*1.5,ride+' '+low+' against '+high)
  }
})

test('without power-ups none turn up, and without the double finish it stays single',async()=>{
  const o=await play('deathmatch','robot',{seconds:118,setup(p){Object.assign(p.r.rules,{boons:false,finish:false})
    const f=p.frame.bind(p);p.frame=dt=>{f(dt);assert.ok(!p.r.boons.orbs.some(o=>o.visible));assert.ok(!p.r.frenzy && p.r.arena.worth===1)}}})
  assert.ok(o.round.elapsed>100)
})

test('the menu remembers the rules, a change asks for a new round and guests can only look',async()=>{
  const time=virtualTime()
  try{
    const kept=new Map()
    globalThis.localStorage={getItem:k=>kept.get(k)??null,setItem:(k,v)=>kept.set(k,v),removeItem:k=>kept.delete(k)}
    const p=new Pilot(),level=()=>p.lists['[data-level]'].find(b=>b['aria-pressed']==='true').dataset.level
    for(let i=0;i<60;i++){p.frame();await time.run(17)}
    p.start('survival','robot',{level:'3'})
    assert.equal(p.r.rules.level,hard)
    p.get('switchRide').onclick()
    assert.equal(p.get('startRound').textContent,'Resume')
    p.choose('level','1')
    assert.notEqual(p.get('startRound').textContent,'Resume')
    p.choose('level','0')
    assert.equal(level(),'2','nothing to match against zombies')
    assert.ok(p.lists['[data-level]'][0].hidden)
    p.choose('mode','race')
    p.get('seat1').onclick()
    assert.equal(level(),'0')
    assert.ok(!p.get('levels').hidden && !p.lists['[data-level]'][0].hidden)
    assert.deepEqual(p.lists['[data-rule]'].map(b=>b.hidden),[false,false,true,true])
    p.choose('rule','boons')
    assert.equal(new Pilot().drive.play.rules.boons,false)
    assert.equal(new Pilot().drive.play.rules.level,match)
  }finally{time.restore();delete globalThis.localStorage}
})

test('how long abilities, tools and the helicopter take is a choice, for everyone and also in the middle of a game',async()=>{
  const {charges,lifts,pace,standard,pack,unpack}=await import('../src/rules.ts'),{Round}=await import('../src/round.ts')
  assert.deepEqual([charges[standard.charge],lifts[standard.lift],pace(standard)],[10,10,1])
  for(const [charge,s] of charges.entries()){
    const r=new Round()
    r.start('deathmatch','crawler',120);r.rules={...r.rules,charge,lift:3}
    assert.equal(r.recharge,s)
    // It reaches the guests with the next snapshot.
    const g=new Round();g.start('deathmatch','crawler',120);g.present(Int16Array.from(r.snapshot(false,false)))
    assert.deepEqual([g.rules.charge,g.rules.lift,g.recharge],[charge,3,s])
    r.act('fire',new Vector3(),0)
    assert.equal(r.arsenal.pace,s/10);assert.equal(r.gear.pace,s/10)
    assert.deepEqual(unpack(pack(r.rules)),r.rules)
  }
})
