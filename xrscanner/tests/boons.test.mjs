import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Ground,scale,tileLength} from '../src/ground.ts'
import {Round,modes,header,swapSeats,validRound} from '../src/round.ts'
import {Bots} from '../src/bots.ts'
import {network} from './fake-peer.mjs'
import {Phone} from './fuzz.mjs'
import {virtualTime} from './virtual.mjs'
import {offers,power,shield,speed} from '../src/boons.ts'

const furniture=[]
function room(half=2.2,boxes=furniture){
  const g=new Ground(),n=Math.ceil(half*scale/8),tiles=[]
  for(let v=-n;v<n;v++)for(let u=-n;u<n;u++){
    tiles.push(u,v)
    for(let i=0;i<64;i++){
      const x=(u*8+i%8+.5)/scale,z=(v*8+(i>>3)+.5)/scale,inside=(a,b)=>boxes.find(o=>a>o[0] && a<o[2] && b>o[1] && b<o[3])
      const box=inside(x,z),c=[box?box[4]:0,NaN,NaN,NaN,0,0,0,0,2**24-1],step=1/scale
      for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])if(!box && inside(x+dx*step,z+dz*step)){
        c[2]=0;c[3]=inside(x+dx*step,z+dz*step)[4];c[4]=x+dx*step/2;c[5]=z+dz*step/2;c[6]=-dx;c[7]=-dz
      }
      tiles.push(...c)
    }
  }
  assert.equal(tiles.length%(tileLength+2),0)
  g.apply({tiles:new Float32Array(tiles),removed:[]})
  return g
}
const map=room(2.6,[]),still=(more={})=>({velocity:new Vector3(),boost:false,descending:false,yaw:0,...more})
function game(mode,ride){
  const r=new Round(),me=new Vector3(),guest={id:1,ride,position:new Vector3(0,0,-1),yaw:0,motion:still()}
  r.start(mode,ride,240)
  let t=0
  const step=(n=1)=>{for(let i=0;i<n;i++){r.update(t,me,me,map,.05,still(),[guest]);t+=33}}
  step(2)
  const give=(id,kind)=>{r.boons.kind[id]=kind;r.boons.until[id]=r.elapsed+5}
  return {r,me,guest,step,give}
}

test('power-ups turn up, one player gets each, and they run out',()=>{
  const {r,me,step}=game('deathmatch','robot')
  let seen=false
  for(let i=0;i<900 && !seen;i++){step();seen=r.boons.orbs.some(o=>o.visible)}
  assert.ok(seen)
  // A gun box has a test of its own.
  const o=r.boons.orbs.find(o=>o.visible),kind=o.userData.variant%3
  o.userData.variant=kind
  o.position.copy(me)
  step()
  assert.ok(!o.visible && r.boons.kind[0]===kind && r.boons.kind[1]===-1)
  step(30*13)
  assert.equal(r.boons.left(0,r.elapsed),0)
})

test('a shield takes one hit, power doubles the fire rate and rams at once',()=>{
  const {r,me,guest,step,give}=game('deathmatch','robot')
  give(1,shield)
  r.shoot(me,0)
  assert.ok(!r.arena.knocked(1) && !r.arena.scores[0] && r.boons.kind[1]===-1)
  assert.equal(r.message,'P2 · Shield held')
  step(45)
  r.shoot(me,0)
  step()
  assert.ok(r.arena.knocked(1) && r.arena.scores[0]===1)
  step(20)
  give(0,power)
  assert.ok(r.arena.canShoot(0,1))
  step(16)
  assert.ok(r.arena.canShoot(0,1))
  const c=game('deathmatch','crawler')
  c.give(1,power)
  c.guest.position.set(0,0,-.25)
  c.guest.motion.velocity.set(0,0,.6)
  c.step()
  assert.ok(c.r.arena.knocked(0))
  assert.equal(guest.id,1)
})

test('a shield stops a shell and power makes shells stronger',()=>{
  const {r,me,give}=game('tanks','tank')
  give(1,shield)
  assert.equal(r.pierce(0,1,me),false)
  assert.equal(r.armor[1],3)
  give(0,power)
  assert.equal(r.pierce(0,1,me),true,'two from behind and one for the power')
})

test('guests get power-ups, notes meant for them and their own gun',()=>{
  const {r,step,give}=game('deathmatch','robot'),guest=new Round()
  give(1,speed)
  r.flash('Everybody · 5 ×',2)
  guest.start('deathmatch','robot',240)
  const send=()=>{const d=Int16Array.from(r.snapshot(false,false));assert.ok(validRound(d));guest.present(d);return d}
  const d=send()
  assert.ok(guest.boons.has(1,speed,guest.elapsed))
  assert.equal(guest.message,'Everybody · 5 ×')
  assert.ok(!validRound(d.slice(0,-1)))
  step(70)
  r.flash('Only you',.8,1)
  send()
  guest.seat=1
  assert.equal(guest.message,'Only you')
  assert.equal(r.message,'')
  guest.seat=2
  assert.equal(guest.message,'')
  step(60)
  send()
  guest.seat=1
  assert.equal(guest.message,'')

  const z=game('survival','robot'),g2=new Round()
  z.r.arm(1,12)
  z.step()
  g2.start('survival','robot',60)
  g2.present(Int16Array.from(z.r.snapshot(false,false)))
  assert.equal(g2.gunFor(1),12)
  assert.equal(g2.gunFor(0),0)
  const ammo=z.r.ammoFor(1)
  z.r.act('fire',z.guest.position,0,1)
  assert.equal(z.r.ammoFor(1),ammo-1)
  assert.equal(z.r.ammoFor(0),8)
  // The guest takes over as host and keeps its gun.
  const again=new Round()
  assert.ok(again.restore(swapSeats(z.r.snapshot(false,false),1)))
  assert.equal(again.gunFor(0),12)
  assert.equal(again.gunFor(1),0)
})

test('every kill in a shared survival round counts for whoever made it',()=>{
  const {r,me,guest,step}=game('survival','robot')
  for(let i=0;i<200 && !r.enemies.some(e=>e.visible);i++)step()
  const e=r.enemies.find(e=>e.visible)
  e.position.set(0,0,-1.8)
  r.act('fire',guest.position,0,1)
  assert.deepEqual(r.arena.scores,[0,1,0,0])
  assert.equal(r.arena.joined,3)
  assert.ok(me)
})

test('bots pick power-ups up too, in every game that has them',()=>{
  for(const [mode,ride] of [['deathmatch','robot'],['tanks','tank'],['tron','bike'],['paint','crawler'],['race','bike']]){
    const r=new Round(),bots=new Bots(),me=new Vector3(9,0,9),base=new Vector3()
    r.start(mode,ride,240)
    r.arena.practice=true
    bots.start([1,2,3],ride)
    r.arena.bots=14
    let taken=0
    const update=r.boons.update.bind(r.boons)
    r.boons.update=(...a)=>{const got=update(...a);if(got){taken++;assert.ok(offers[mode].includes(got.kind))}return got}
    for(let t=0;t<120000;t+=33)r.update(t,me,base,map,.05,still(),bots.update(.033,r,me,base,map,.05))
    assert.ok(taken>1,mode+' '+taken)
  }
})

test('holding Shoot fires as fast as the gun goes, for the host and over the network',async()=>{
  const time=virtualTime(),{random:usual}=Math
  let s=4711
  const random=()=>(s=s*16807%2147483647)/2147483647
  Math.random=random
  try{
    const net=network({latency:45,jitter:30,loss:.01,random}),sim={random,net,phones:[],pointer:1,after:(ms,f)=>setTimeout(f,ms)}
    for(let i=0;i<2;i++){
      const p=new Phone(sim,i)
      sim.phones.push(p)
      p.spot.set(i*.5,1,.3)
      setInterval(()=>p.tick(time.now),1000/60)
    }
    const [a,b]=sim.phones,until=async(check,label)=>{for(let i=0;i<600 && !check();i++)await time.run(50);assert.ok(check(),label)}
    a.menu();a.click('hostRoom')
    b.enter(a.room.key)
    await until(()=>a.net.party.length===1 && b.net.transform,'join')
    a.choose('choice','robot');a.choose('mode','survival');a.click('startRound');a.click('closeRides')
    await until(()=>b.net.phase===-1,'round')
    await until(()=>{b.click('playerReady');return !a.net.phase && !b.net.phase},'start')
    const r=a.play.round
    await until(()=>r.started && b.play.round?.started && a.drive.car.root.visible && b.drive.car.root.visible,'zombies')
    for(const [p,id] of [[a,0],[b,1]]){
      r.arm(id,10)
      r.health=3
      await time.run(500)
      const before=r.ammoFor(id),button=p.lists['[data-drive]'].find(b=>b.dataset.drive==='shoot'),e={pointerId:900+id,clientX:55,clientY:0,preventDefault(){}}
      p.act(()=>button.onpointerdown(e))
      await time.run(2000)
      p.act(()=>button.onpointerup(e))
      await time.run(300)
      const shots=before-r.ammoFor(id)
      assert.ok(shots>=(id?18:20) && shots<=24,(id?'guest ':'host ')+shots)
    }
  }finally{time.restore();Math.random=usual;delete globalThis.sessionStorage}
})
