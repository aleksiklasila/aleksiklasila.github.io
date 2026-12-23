import test from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {Ground,scale,tileLength} from '../src/ground.ts'
import {Round,validRound} from '../src/round.ts'
import {Bots} from '../src/bots.ts'
import {altitude,knife,medkit,plates} from '../src/royale.ts'
import {network} from './fake-peer.mjs'
import {Phone} from './fuzz.mjs'
import {virtualTime} from './virtual.mjs'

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
const still=(more={})=>({velocity:new Vector3(),boost:false,descending:false,yaw:0,airborne:false,...more})
const box=[[.8,-1.6,1.4,-1.1,.4],[-1.8,.7,-1.2,1.6,.75]],map=room(2.2,box)
// Two players who stand where the test puts them.
function game(){
  const r=new Round(),me=new Vector3(),foe={id:1,ride:'robot',position:new Vector3(0,0,-1),yaw:0,motion:still()},base=new Vector3()
  r.start('royale','robot',240,1)
  let t=0
  const step=(n=1)=>{for(let i=0;i<n;i++){r.update(t,me,base,map,.05,still(),[foe]);t+=33}}
  step(16)
  const land=()=>{r.royale.aboard=r.royale.gliding=0;r.royale.stage='play';r.royale.began=r.elapsed;for(const l of r.royale.loot)l.o.visible=false}
  return {r,y:r.royale,me,foe,step,land}
}

test('bots fly in, loot, fight and leave one winner in every round',()=>{
  const r=new Round(),bots=new Bots(),me=new Vector3(9,0,9),base=new Vector3(),y=r.royale
  r.start('royale','robot',240,3)
  r.arena.practice=true
  bots.start([1,2,3],'robot');r.arena.bots=14
  let armed=0,no=0,winners=0,t=0
  for(;t<500000 && !r.finished;t+=33){
    r.update(t,me,base,map,.05,still(),bots.update(.033,r,me,base,map,.05))
    if(y.no!==no && y.stage==='plane'){no=y.no;assert.ok(y.loot.filter(l=>l.o.visible).length>=8);assert.equal(y.aboard,15)}
    for(const i of [1,2,3])if(y.gun(i)!==knife)armed|=1<<i
    if(y.stage==='result' && !winners)winners=y.places.filter(p=>p===1).length
    if(t%990===0){
      const d=Int16Array.from(r.snapshot(false,false))
      assert.ok(validRound(d) && d.length*2<1000)
    }
  }
  assert.ok(r.finished && y.no===3)
  assert.equal(armed,14)
  assert.equal(winners,1)
  assert.ok(r.arena.scores.reduce((a,b)=>a+b)>=24)
})

test('whoever falls is out, leaves the loot behind and drops bombs as a ghost',()=>{
  const {r,y,step,land}=game()
  land()
  y.kits[1]={guns:[4,-1],ammo:[9,0],held:0}
  y.hurt(1,0,500,r.arena)
  assert.ok(y.ghost(1) && !y.hurt(1,0,500,r.arena))
  assert.equal(y.places[1],2)
  step()
  assert.ok(y.loot.some(l=>l.o.visible && l.kind===4),'the gun stays behind')
  assert.equal(y.stage,'result')
  assert.deepEqual(r.arena.scores,[1+5,3,0,0])

  const b=game()
  b.land()
  b.y.playing=7
  b.y.out=2
  b.y.hp[0]=60
  b.y.armor[0]=0
  b.r.act('trap',b.foe.position,0,1,b.me.clone())
  b.y.playing=3|4
  for(let i=0;i<60;i++){b.y.playing=7;b.y.stage='play';b.r.arsenal.update(b.r.elapsed+=.033,.033,b.r.fight(map,.05))}
  assert.ok(b.y.hp[0]<60 && b.y.hp[0]>45,'a bomb of a ghost only teases '+b.y.hp[0])
})

test('the next circle always lies within the last, and only outside it hurts',()=>{
  for(let k=0;k<20;k++){
    const {r,y,me,foe,step,land}=game()
    land()
    let last={...y.from}
    for(let phase=0;phase<5;phase++){
      assert.ok(Math.hypot(y.to.x-last.x,y.to.z-last.z)<=last.r-y.to.r+.001)
      last={...y.to}
      if(phase<4){r.elapsed=y.closed;me.set(y.to.x,0,y.to.z);foe.position.copy(me);step()}
    }
    me.set(y.to.x,0,y.to.z)
    foe.position.set(y.to.x+y.from.r+.4,0,y.to.z)
    y.armor[1]=100;y.hp[0]=y.hp[1]=100
    step(30)
    assert.equal(y.hp[0],100)
    assert.ok(y.hp[1]<95 && y.armor[1]===100,'armor is no help there')
  }
})

test('loot goes where it helps and stays where it does not',()=>{
  const {y,me,step,land}=game()
  land()
  const put=kind=>{const l=y.loot[0];l.o.userData.variant=kind;l.o.position.copy(me);l.floor=0;l.o.visible=true;step();return !l.o.visible}
  assert.ok(put(0) && y.gun(0)===0)
  assert.ok(put(6) && y.gun(0)===6,'a better one goes into the hand')
  assert.ok(put(1) && !y.kits[0].guns.includes(0) && y.kits[0].guns.includes(1))
  assert.ok(!put(0),'nothing worse')
  const rockets=y.ammo(0)
  assert.ok(put(6) && y.ammo(0)===2*rockets)
  assert.ok(!put(medkit) && put(plates) && !put(plates))
  y.hp[0]=40
  assert.ok(put(medkit) && y.hp[0]===90)
  y.swap(0)
  assert.equal(y.gun(0),1)
  for(let i=0;i<4;i++)y.spend(0)
  assert.equal(y.gun(0),6,'an empty gun is dropped')
})

test('guests see the plane, the circle, health and loot like the host',()=>{
  const {r,y}=game(),guest=new Round()
  y.hp[1]=33.4;y.armor[1]=50;y.kits[1]={guns:[13,4],ammo:[14,20],held:1}
  guest.start('royale','robot',240,1)
  guest.present(Int16Array.from(r.snapshot(false,false)))
  const g=guest.royale
  assert.equal(g.stage,'plane')
  assert.deepEqual([g.hp[1],g.armor[1],g.gun(1),g.ammo(1),g.other(1)],[34,50,4,20,13])
  for(const at of [0,1]){
    const a=y.seat(at,r.elapsed),b=g.seat(at,guest.elapsed)
    assert.ok(a.distanceTo(b)<.03)
  }
  const a=y.zone(y.closed-3),b=g.zone(g.closed-3)
  assert.ok(Math.hypot(a.x-b.x,a.z-b.z,a.r-b.r)<.03)
  assert.equal(g.loot.filter(l=>l.o.visible).length,y.loot.filter(l=>l.o.visible).length)
  const again=new Round()
  assert.ok(again.restore([...r.snapshot(false,false)]))
  assert.equal(again.royale.stage,'setup')
})

test('host and guest jump out, glide down slowly and land on real ground',async()=>{
  const time=virtualTime(),{random:usual}=Math
  let s=99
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
    a.choose('mode','royale');a.click('startRound');a.click('closeRides')
    await until(()=>b.net.phase===-1,'round')
    await until(()=>{b.click('playerReady');return !a.net.phase && !b.net.phase},'start')
    const y=a.play.round.royale
    await until(()=>y.aboard===3 && b.play.round?.royale.aboard===3,'aboard')
    await time.run(2500)
    for(const [i,p] of [[0,a],[1,b]]){
      const root=p.drive.car.root
      await until(()=>root.visible && p.play.berth(),'seated '+i)
      const top=root.position.y
      p.press('jump')
      await until(()=>!y.has(y.aboard,i),'out of the plane '+i)
      await until(()=>root.position.y<top-.1,'falling '+i)
      const from=root.position.y
      await time.run(1000)
      const fell=from-root.position.y
      assert.ok(fell>.3 && fell<.55,'fell '+fell)
      await until(()=>!y.has(y.gliding,i),'landed '+i)
      await time.run(400)
      assert.ok(top-root.position.y>altitude-.9 && !p.drive.airborne,'on the ground '+(top-root.position.y))
      const seen=(i?a:b).net.models.get(i)
      assert.ok(seen.root.visible)
    }
  }finally{time.restore();Math.random=usual;delete globalThis.sessionStorage}
})

test('the host sees when a guest is in the air: tricks count and paint waits',()=>{
  const r=new Round(),me=new Vector3(),guest={id:1,ride:'crawler',position:new Vector3(.4,0,0),yaw:0,pivot:new Quaternion(),airborne:false,motion:{velocity:new Vector3(),boost:false,descending:false}}
  r.start('stunt','crawler',240)
  let t=0
  const step=()=>r.update(t+=33,me,me,map,.05,still(),[guest])
  for(let i=0;i<60;i++)step()
  const flip=new Vector3(1,0,0)
  guest.airborne=true
  for(let i=1;i<=30;i++){guest.position.y=.3;guest.pivot.setFromAxisAngle(flip,i/30*2*Math.PI);step()}
  guest.airborne=false;guest.position.y=0
  step()
  assert.ok(r.arena.scores[1]>0,'a flip of a guest scores')
})
test('a short dropout is no defeat, and a latecomer gets a plane',()=>{
  const {r,y,me,foe,step,land}=game(),third={id:2,ride:'robot',position:new Vector3(.6,0,.6),yaw:0,motion:still()}
  land()
  let t=r.elapsed*1000+1000,who=[]
  const run=(s,after)=>{for(let i=0;i<s*30;i++){r.update(t+=33,me,new Vector3(),map,.05,still(),who);after?.()}}
  who=[foe];run(.2)
  who=[];run(3.5)
  assert.ok(y.fights(1) && y.stage==='play')
  who=[foe,third];run(.1)
  assert.ok(y.alive(2) && y.has(y.aboard,2) && y.stage==='play' && !y.has(y.aboard,0))
  assert.ok(y.loot.some(l=>l.falling),'supplies')
  // It carries them over the room, and out at the end.
  let top=0
  run(y.crossing+3,()=>{if(y.has(y.aboard,2)){top=Math.max(top,y.seat(2,r.elapsed).y);y.seat(2,r.elapsed,third.position)}else third.motion=still({airborne:false})})
  assert.ok(top>=altitude && !y.has(y.aboard,2) && y.fights(2))
  assert.ok(validRound(Int16Array.from(r.snapshot(false,false))))
  // Near the end there is nothing left to win.
  y.playing&=~4;y.phase=3
  run(.1)
  assert.ok(!y.alive(2))
})
