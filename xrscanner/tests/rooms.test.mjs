import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import jpeg from 'jpeg-js'
import {Matrix4} from 'three'
import {real,recording,rooms,there,visit} from './rooms.mjs'
import {play} from './pilot.mjs'
import {GameCamera} from '../src/games.ts'
import {GameScan} from '../src/gameScan.ts'
import {clarity} from '../src/landmarks.ts'
import {Memory} from '../src/memory.ts'
import {settle} from '../src/relocate.ts'
import {room} from './room.mjs'
import {Reach} from '../src/reach.ts'
import {Ray} from 'three'
import {Ground,scale,tileLength} from '../src/ground.ts'

// A floor with heights of its own, NaN where nothing is known.
function terrain(half,height){
  const g=new Ground(),n=Math.ceil(half*scale/8),tiles=[]
  for(let v=-n;v<n;v++)for(let u=-n;u<n;u++){
    const data=new Float32Array(tileLength).fill(NaN)
    for(let i=0;i<64;i++){data[i*9]=height((u*8+i%8+.5)/scale,(v*8+(i>>3)+.5)/scale);data[i*9+8]=0}
    tiles.push(u,v,...data)
  }
  g.apply({tiles:Float32Array.from(tiles),removed:[]})
  return g
}
const at=(g,x,z)=>g.height(x,z,-2,2)

test('a hollow in the scan is filled up to the floor around it, steps and stairs stay',()=>{
  const trench=(x,z)=>Math.abs(x)<.25 && Math.abs(z)<.13?-.3:.02*Math.sin(3*x)
  const g=terrain(2,trench)
  for(const x of [-.2,0,.2])assert.ok(Math.abs(at(g,x,0))<.03,'filled to '+at(g,x,0))
  assert.ok(Math.abs(at(g,1.2,1)-.02*Math.sin(3.6))<.01)
  // The other half of the room lies lower for real.
  const step=terrain(2,x=>x>.9?-.17:0)
  assert.ok(Math.abs(at(step,1,.5)+.17)<.01 && Math.abs(at(step,1.6,.5)+.17)<.01)
  // The floor is seen first, and the rim of the hollow only later.
  const late=terrain(2,(x,z)=>x<.25 && x>-.4?NaN:trench(x,z)),data=new Float32Array(tileLength).fill(NaN)
  for(const [u,v] of [[-1,-1],[0,-1],[-1,0],[0,0]]){
    for(let i=0;i<64;i++)data[i*9]=trench((u*8+i%8+.5)/scale,(v*8+(i>>3)+.5)/scale)
    late.apply({tiles:Float32Array.from([u,v,...data]),removed:[]})
  }
  late.apply({tiles:new Float32Array(0),removed:[]})
  assert.ok(Math.abs(at(late,0,0))<.03,'late '+at(late,0,0))
})

test('without anywhere to stand nothing gets picked, least of all a spot without a height',()=>{
  const r=new Reach(),map=room(2,[]),eye=new Ray(new Vector3(0,1.5,1.2),new Vector3(0,-.75,-.66))
  const look=map=>{r.ready=false;for(let i=0;i<200 && !r.ready;i++)r.update(.05,map,eye,undefined,'crawler')}
  look(map)
  assert.ok(Number.isFinite(r.pick({x:0,y:0,z:0}).y))
  look(new Ground())
  const p=r.pick({x:0,y:0,z:0})
  assert.ok(!p || Number.isFinite(p.y))
  r.reset()
  assert.equal(r.pick({x:0,y:0,z:0}),undefined)
})

test('in a real room games begin within moments and nobody gets lost',{skip:!there},async()=>{
  for(const [mode,ride] of [['hill','robot'],['rally','crawler'],['football','crawler'],['brawl','robot'],['trial','crawler']])for(const which of rooms){
    const o=await visit(mode,ride,which,{seconds:45}),what=mode+' in room '+which.join('')
    assert.ok(o.waited<4,what+' waited '+o.waited.toFixed(1)+' s')
    assert.ok(!o.lost && o.lowest>-2,what+' fell to '+o.lowest)
  }
})

test('after the poses jump, one look at a real room tells where the phone is',{skip:!there},async t=>{
  let seed=5,now=1e6
  const random=()=>(seed=seed*16807%2147483647)/2147483647
  t.mock.method(performance,'now',()=>now)
  t.mock.method(Math,'random',random)
  for(const k of [0,3,5]){
    const r=await recording(k),F=[],P=[],ground=new Ground(),scan=new GameScan()
    for(let i=0;i<r.length;i++){
      const {photo}=r.packets[i],f=await r.frame(i)
      F.push(f)
      if(photo){const p=jpeg.decode(new Uint8Array(await photo.arrayBuffer()),{useTArray:true});P[i]={pixels:p.data,w:p.width,h:p.height}}
      ground.apply(scan.update({...f,depth:f.depth.slice()},[f.pose[12]-f.pose[8],f.pose[14]-f.pose[10]]).changes)
    }
    const errors=[],lost=10
    for(let i=8;i+lost+14<F.length;i+=12){
      const camera=new GameCamera(),memory=new Memory(),to=new Matrix4().makeRotationY(random()*6-3).setPosition(random()*4-2,random()*.6-.3,random()*4-2)
      const show=(pose,f)=>camera.update({transform:{matrix:pose}},true,(moved,held,gap)=>settle({...f,pose},ground,moved,held,gap))
      for(let j=0;j<F.length;j+=2)if(P[j] && (j<i || j>i+lost+18))memory.do({see:{...P[j],shot:F[j],at:now,tell:false}})
      for(let j=i-4;j<=i;j++){now+=100;show(F[j].pose,F[j])}
      // A second without a view, and then other coordinates.
      for(let j=0;j<30;j++){now+=33;camera.update(undefined,true)}
      for(let j=i+lost;j<i+lost+14;j++){
        for(let n=0;n<6;n++){now+=16;show([...to.clone().multiply(new Matrix4().fromArray(F[j].pose)).elements],F[j])}
        if(!camera.astray || !P[j])continue
        const m=memory.do({see:{...P[j],shot:{...F[j],pose:[...camera.transform.matrix]},at:now,tell:false,recall:true}}).recalled
        if(m && clarity(m))camera.correct(m.frame)
      }
      const at=new Vector3().setFromMatrixPosition(new Matrix4().fromArray(camera.transform.matrix)),was=F[i+lost+13].pose
      errors.push(at.distanceTo(new Vector3(was[12],was[13],was[14])))
      assert.equal(camera.astray,0,'recording '+k+' at '+i)
    }
    errors.sort((a,b)=>a-b)
    assert.ok(errors[errors.length>>1]<.12 && errors.at(-1)<.35,'recording '+k+': '+errors.map(e=>e.toFixed(2)))
  }
})

test('a robot walks over a real floor without jolts',{skip:!there},async()=>{
  const before=Math.random
  let s=7919,jolts=0,frames=0
  Math.random=()=>(s=s*16807%2147483647)/2147483647
  try{
    await play('flag','robot',{limit:'120',seconds:60,...await real([1]),setup:p=>{
      const d=p.drive,frame=d.frame.bind(d)
      let last,speed=0,calm=0
      d.frame=(...a)=>{
        frame(...a)
        const {y}=d.car.root.position,v=last===undefined?0:(y-last)*60
        // Jumps, landings, explosions and lifts may.
        calm=d.airborne || d.aboard || d.rescue.phase!=='idle' || p.time<4?0:calm+1
        if(calm>3){frames++;if(Math.abs(v-speed)>.6)jolts++}
        last=y;speed=v
      }
    }})
  }finally{Math.random=before}
  assert.ok(frames>1000,'walked '+frames)
  assert.ok(jolts<=2,jolts+' jolts')
})

test('checkpoints lie on ground with room for the ride, not on furniture or in a corner',{skip:!there},async()=>{
  const before=Math.random
  let s=7919,rings=0,good=0,last=''
  Math.random=()=>(s=s*16807%2147483647)/2147483647
  try{
    for(const k of [0,2])await play('trial','crawler',{limit:'60',seconds:62,...await real([k]),setup:p=>{
      const d=p.drive,frame=d.frame.bind(d)
      d.frame=(...a)=>{
        frame(...a)
        const {target:t,ferry}=p.r,{reach}=a[2]
        if(!t.visible || ferry.busy(t) || !reach.ready)return
        const at=t.position.x.toFixed(1)+t.position.z.toFixed(1)
        if(at===last)return
        last=at;rings++
        if(reach.near(t.position,.1,.15) && reach.roomy(t.position))good++
      }
    }})
  }finally{Math.random=before}
  assert.ok(rings>30,rings+' rings')
  assert.ok(good>.85*rings,good+' of '+rings)
})

test('a robot that walks into a low ledge hops onto it, but not onto a chair',async()=>{
  const walk=async rise=>{
    let x=0,lifts=0
    await play('trial','robot',{limit:'60',seconds:9,world:terrain(3,x=>x>.45?rise:0),eye:new Vector3(-1,1.45,0),gaze:new Vector3(0,0,0),setup:p=>{
      p.think=()=>({go:{x:1.6,z:0},straight:true})
      const d=p.drive,frame=d.frame.bind(d)
      d.frame=(...a)=>{frame(...a);if(p.time>3)x=Math.max(x,d.anchor.x);if(d.rescue.phase!=='idle')lifts++}
    }})
    if(rise<.2)assert.equal(lifts,0,'lift')
    return x
  }
  assert.ok(await walk(.07)>1.2,'a step')
  assert.ok(await walk(.14)>1.2,'a ledge')
  assert.ok(await walk(.4)<.6,'a chair')
})
test('where the most room was stays known while the ride hangs below the helicopter',()=>{
  // The player has walked off what is scanned.
  const g=terrain(1.6,()=>0),reach=new Reach(),ride=new Vector3(0,0,0),ray=new Ray(new Vector3(0,1.4,0),new Vector3(0,-.7,-.7).normalize())
  const look=(r,ride)=>{for(let i=0;i<4000;i++)reach.update(.05,g,r,ride,'robot')}
  look(ray,ride)
  assert.ok(reach.size>4,'size '+reach.size)
  const away=new Ray(new Vector3(0,1.4,2.6),new Vector3(0,-.5,1).normalize())
  look(away,undefined)
  assert.ok(reach.size>4,'then '+reach.size)
  assert.ok(reach.pick(away.origin),'nowhere to put it down')
})
test('on the stairs a round goes on to its end',{skip:!there},async()=>{
  for(const seed of [2,3]){
    const o=await visit('flag','robot',[4],{seed})
    assert.ok(o.ended && o.seconds<135,'round '+seed+' takes '+o.seconds.toFixed(0)+' s')
    assert.ok(o.lifts<6,o.lifts+' lifts')
  }
})
test('on the stairs nobody waits for zombies, a drop zone or a stage',{skip:!there},async()=>{
  for(const [mode,seed] of [['survival',7],['survival',3],['royale',1],['party',1],['party',4]]){
    let idle=0,most=0,last=0,score=-1
    const before=Math.random
    let s=7919*seed
    Math.random=()=>(s=s*16807%2147483647)/2147483647
    try{
      await play(mode,'robot',{limit:'120',seconds:130,...await real([4]),setup:p=>{
        const d=p.drive,frame=d.frame.bind(d)
        d.frame=(...a)=>{
          frame(...a)
          const {r}=p,now=p.time
          // Nothing to fight, or nowhere to play yet.
          const none=mode==='survival'?!r.horde.calm && !r.enemies.some(e=>e.visible) && r.points===score:r[mode].stage==='setup'
          idle=none && now>4?idle+now-last:0
          most=Math.max(most,idle)
          last=now;score=r.points
        }
      }})
    }finally{Math.random=before}
    assert.ok(most<8,mode+' '+seed+' waits '+most.toFixed(0)+' s')
  }
})
test('a ride one floor below the others is somewhere else',()=>{
  // An upper floor with a shaft next to it that leads nowhere.
  const g=terrain(2,(x,z)=>x>.6?-.9:0),reach=new Reach(),ray=new Ray(new Vector3(-.5,1.4,0),new Vector3(0,-.7,-.7).normalize())
  const look=ride=>{for(let i=0;i<4000;i++)reach.update(.05,g,ray,ride,'robot')}
  look(new Vector3(-.4,0,0))
  assert.ok(!reach.apart)
  look(new Vector3(-.4,-.9,0))
  assert.ok(reach.apart && reach.penned)
})
