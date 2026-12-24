import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {play} from './pilot.mjs'
import {room} from './room.mjs'
import {Round,header,swapSeats,validRound} from '../src/round.ts'
import {fit,pack,standard,unpack} from '../src/rules.ts'
import {Steady} from '../src/steady.ts'
import {Site} from '../src/site.ts'
import {Chassis} from '../src/chassis.ts'
import {Solids} from '../src/solids.ts'

const still=()=>({velocity:new Vector3(),boost:false,descending:false})
function game(mode,ride='robot',rules={},n=2,limit=120){
  const map=room(2.4),r=new Round(),me=new Vector3(0,0,.3),others=[1,2,3].slice(0,n-1).map(id=>({id,ride,yaw:0,position:new Vector3(-.9+.6*id,0,-.6),motion:still()}))
  r.rules={...standard,...rules}
  r.start(mode,ride,limit)
  let t=0
  const step=seconds=>{for(let e=t+seconds*1000;t<e;t+=20)r.update(t,me,me,map,.05,still(),others)}
  step(2.5)
  return {map,r,me,others,step,at:i=>i?others[i-1].position:me}
}

test('after a knockdown it is back to base before anything else',()=>{
  const {r,step,at}=game('gunGame'),a=r.arena
  const home=r.camp(1)
  assert.ok(home && r.camp(0) && home.distanceTo(r.camp(0))>.6)
  const from=at(1).copy(home).add(new Vector3(home.x>0?-.9:.9,0,0)).clone()
  assert.ok(a.hit(0,1,true))
  assert.ok(a.knocked(1) && !a.walking(1))
  step(4)
  // Up again with a white flag, but not in the game.
  assert.ok(!a.knocked(1) && a.walking(1) && a.stunned(1))
  assert.ok(!a.canShoot(1) && !a.hit(0,1,true) && !a.hit(1,0,true))
  assert.equal(a.scores[0],1)
  // Everybody hears about it.
  const d=Int16Array.from(r.snapshot(false,false)),guest=new Round()
  assert.ok(validRound(d))
  guest.rules={...standard}
  guest.start('gunGame','robot',120)
  guest.present(d)
  assert.ok(guest.arena.walking(1) && !guest.arena.knocked(1) && guest.camp(1).distanceTo(home)<.01)
  const swapped=swapSeats(Array.from(d),1)
  assert.equal(swapped[12],1<<4)
  at(1).copy(home)
  step(.1)
  assert.ok(!a.stunned(1) && a.shielded(1),'back, and safe for a moment')
  step(2)
  assert.ok(!a.hit(0,1,true))
  const now=Int16Array.from(r.snapshot(false,false))
  assert.ok(validRound(now))
  guest.present(now)
  assert.equal(guest.boons.safe,2,'and everybody sees it')
  assert.ok(guest.boons.kind[1]<0 && !guest.boons.left(1,guest.elapsed))
  // Whoever attacks can be attacked.
  assert.ok(a.canShoot(1) && !a.fresh(1))
  step(1.1)
  assert.equal(r.boons.safe,0)
  assert.ok(a.hit(0,1,true))
  // Nobody waits for ever for a base that can't be reached.
  at(1).copy(from)
  step(27)
  assert.ok(!a.stunned(1))
})

test('without that rule everyone is back on the spot',()=>{
  const {r,step}=game('deathmatch','robot',{base:false}),a=r.arena
  assert.equal(r.camp(1),undefined)
  assert.ok(a.hit(0,1,true))
  step(1.7)
  assert.ok(!a.stunned(1))
})

test('a thief has to walk home as well, and a teammate shares the base',()=>{
  const {r,step}=game('flag','robot',{},4),a=r.arena
  assert.equal(r.camp(0),r.field.bases[a.team(0)].position)
  assert.equal(r.camp(0),r.camp(2))
  assert.notEqual(r.camp(0),r.camp(1))
  r.field.owners[1-a.team(1)]=1
  a.hit(0,1,false)
  step(2)
  assert.equal(r.field.owners[1-a.team(1)],-1)
  assert.ok(a.walking(1))
})

test('two against two: no friendly fire, one score, one winner',()=>{
  const {r,step}=game('deathmatch','robot',{teams:true},4),a=r.arena
  assert.ok(r.sided && !r.teams && a.teams)
  const mate=[1,2,3].filter(i=>a.team(i)===a.team(0)),foes=[1,2,3].filter(i=>a.team(i)!==a.team(0))
  assert.equal(mate.length,1);assert.equal(foes.length,2)
  assert.ok(!a.hit(0,mate[0],true) && a.hit(0,foes[0],true) && a.hit(mate[0],foes[1],true))
  assert.equal(r.tally(a.team(0)),2)
  assert.equal(r.tally(1-a.team(0)),0)
  assert.equal(r.color(0),r.color(mate[0]))
  step(1)
  const d=Int16Array.from(r.snapshot(false,false)),guest=new Round()
  guest.start('deathmatch','robot',120)
  guest.present(d)
  assert.ok(guest.sided && guest.arena.teams && guest.tally(a.team(0))===2)
  // Only where it means something.
  assert.ok(!fit({...standard,teams:true},'tron').teams)
  for(let n=0;n<2048;n++)assert.equal(pack(unpack(n)),n)
})

test('the castle has room for every ride, and pays whoever is inside and up',()=>{
  const {map,r,me,others,step}=game('hill'),{hill,arena}=r,c=hill.castle.position
  assert.ok(r.started && hill.placed && hill.half>=.35)
  const s=new Solids()
  map.solids=s
  s.set(r.solids())
  const site=new Site(map,.05),yaw=hill.castle.rotation.y
  let open=0
  for(let k=0;k<4;k++)open+=Number(site.free(c,yaw+k*Math.PI/2,1,.1)>hill.half+.2)
  assert.equal(open,4,'a gate on every side')
  assert.ok(site.free(c,yaw+.7,1,.1)<hill.half*1.5,'and walls between them')
  // Straight in through a gate with the widest ride.
  for(const kind of ['crawler','tank','robot']){
    const ride=new Chassis(),p=hill.route(new Vector3(c.x,0,c.z+2),c,new Vector3())
    ride.kind=kind
    const a=Math.atan2(p.x-c.x,p.z-c.z)
    for(let i=0;i<200;i++){
      ride.velocity.set(-Math.sin(a)*.5,0,-Math.cos(a)*.5)
      ride.move(p,a,0,0,0,.016,map)
      if(p.distanceTo(c)<.05)break
    }
    assert.ok(p.distanceTo(c)<.1,kind+' gets in')
  }
  const other=others[0].position,far=other.clone()
  me.copy(c)
  const was=arena.scores[0]
  step(4)
  assert.ok(Math.abs(arena.scores[0]-was-4)<=1,'a point a second')
  other.copy(c)
  const both=[...arena.scores]
  step(4)
  assert.ok(Math.abs(arena.scores[0]-both[0]-2)<=1 && Math.abs(arena.scores[1]-both[1]-2)<=1,'half with company')
  arena.hit(0,1,false)
  const out=[...arena.scores]
  step(4)
  assert.equal(arena.scores[1],out[1])
  assert.ok(arena.scores[0]-out[0]>=3)
  other.copy(far)
  const d=Int16Array.from(r.snapshot(false,false)),guest=new Round()
  assert.ok(validRound(d))
  guest.start('hill','robot',120)
  guest.present(d)
  assert.ok(guest.hill.placed && Math.abs(guest.hill.half-hill.half)<.01 && guest.hill.inside===hill.inside)
  assert.equal(guest.solids().length,r.solids().length)
  // It moves now and then.
  const old=c.clone()
  step(50)
  assert.ok(hill.placed && c.distanceTo(old)>.3)
})

test('the plan for a tower does not flicker at the edge of a bad spot',()=>{
  const steady=new Steady(),bad=p=>Math.hypot(p.x,p.z)<.2
  let flips=0,last,before
  for(let i=0;i<200;i++){
    const aim=new Vector3(.2+.012*Math.sin(i*2.1),0,.01*Math.cos(i*1.3)),s=steady.find(aim,.14,p=>bad(p)?undefined:p.clone())
    assert.ok(s,'there is a good spot right next to it')
    if(before && before.distanceTo(s)>.02)flips++
    before=s
  }
  assert.ok(flips<3,'moved '+flips+' times')
  assert.ok(!steady.find(new Vector3(9,0,0),.14,()=>undefined))
})

test('King of the hill is worth playing with every ride, for one or for a team',async()=>{
  for(const ride of ['robot','crawler','tank']){
    const o=await play('hill',ride,{teams:ride==='robot'?'1':undefined})
    assert.ok(o.ended && o.gap<15,ride+' gap '+o.gap)
    assert.ok(o.round.arena.scores.filter(n=>n>5).length>=2,ride+' '+o.score)
  }
})
