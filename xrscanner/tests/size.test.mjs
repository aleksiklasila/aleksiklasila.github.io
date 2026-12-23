import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Vector3} from 'three'
import {simulate} from '../src/demo.ts'
import {GameScan} from '../src/gameScan.ts'
import {Ground,key} from '../src/ground.ts'
import {Stage} from '../src/games.ts'
import {project,scaled} from '../src/alignment.ts'
import {garage,modes} from '../src/round.ts'
import {Phone,relative} from './fuzz.mjs'
import {network} from './fake-peer.mjs'
import {Pilot,home,play} from './pilot.mjs'
import {room} from './room.mjs'
import {virtualTime} from './virtual.mjs'

const boxes=[[-3,-.1,-3,3,0,3],[.4,0,-1.2,1.2,.45,-.4]]
const tiles=g=>[...g.tiles].sort((a,b)=>a[0]-b[0])

test('a room gets smaller for larger rides, all at once or bit by bit',()=>{
  const scan=new GameScan(),map=new Ground(),small=new Map([2,3,5].map(n=>[n,new Ground()]))
  for(let i=0;i<60;i++){
    const a=i*.21,f=simulate([1.3*Math.sin(a),1.4,1.3*Math.cos(a)],[.3*Math.sin(a+2),0,.3*Math.cos(a+2)],boxes,i*50,160,120,.01),{changes}=scan.update(f,[0,0])
    map.apply(changes)
    for(const [n,g] of small)g.shrink(map,n,changes)
  }
  for(const [n,g] of small){
    assert.ok(Math.abs(g.floor)<.02/n+.004,n+' floor '+g.floor)
    const table=g.height(.8/n,-.8/n,.2/n,.6/n)
    assert.ok(Math.abs(table*n-.45)<.03,n+' table at '+table*n)
    // Upright faces stay where they are.
    let faces=0
    for(const {data:a} of g.tiles.values())for(let i=0;i<a.length;i+=9)if(a[i+2]===a[i+2]){
      faces++
      const x=a[i+4]*n,z=a[i+5]*n
      assert.ok(x>.3 && x<1.3 && z>-1.3 && z<-.3,`${n} face at ${x} ${z}`)
    }
    assert.ok(faces>4,n+' faces')
    const whole=tiles(map.shrunk(n)),parts=tiles(g)
    assert.deepEqual(parts.map(([id])=>id),whole.map(([id])=>id))
  }
})

test('every game can be played with rides of any size',async()=>{
  const world=room(6,home.map(b=>b.map((v,i)=>i<4?v*2.2:v)))
  for(const n of [2,4])for(const mode of modes.slice(1)){
    const o=await play(mode,garage[mode][0],{limit:'60',seconds:22,world:world.shrunk(n),eye:new Vector3(0,1.45/n,1/n),gaze:new Vector3()})
    assert.ok(o.round.started && o.events>0,mode+' at '+n+'×: '+o.events)
  }
})

test('the ride stays where the phone points when everything grows, and the round goes on',async()=>{
  const time=virtualTime()
  try{
    const p=new Pilot({half:5}),stage=new Stage(),{drive}=p
    const frame=drive.frame.bind(drive)
    let inside=false
    // The way the app does it.
    drive.frame=(...a)=>{if(inside)return frame(...a);inside=true;try{stage.frame(drive,...a)}finally{inside=false}}
    const step=async n=>{while(n--){p.frame();await time.run(1000/60)}}
    await step(60)
    p.start('deathmatch','robot',{limit:'240'})
    p.think=()=>({});p.steer=()=>{}
    await step(200)
    p.r.arena.scores=[4,2,1,0]
    const clock=p.r.elapsed
    for(const n of [3,5,1]){
      p.lists['[data-size]'][n-1].onclick()
      await step(90)
      assert.equal(stage.root.scale.x,n)
      assert.ok(drive.position(),n+'× is there')
      const [x,,z]=drive.position()
      assert.ok(Math.hypot(x*n-p.gaze.x,z*n-p.gaze.z)<2.5,`${n}× at ${x*n} ${z*n}`)
      assert.ok(p.r.arena.scores.every((s,i)=>s>=[4,2,1,0][i]) && p.r.elapsed>clock,'the round goes on')
      assert.equal(p.r.arena.name(0),'You')
    }
  }finally{time.restore()}
})

test('in a room everyone has the size of the host, and nobody loses their place when it changes',async()=>{
  const time=virtualTime(),before=Math.random
  let s=9
  const random=()=>(s=s*16807%2147483647)/2147483647
  Math.random=random
  const net=network({latency:50,jitter:20,loss:.03,random}),sim={random,net,phones:[],pointer:1,after:(ms,f)=>setTimeout(f,ms)}
  let failure
  try{
    for(let i=0;i<3;i++){
      const p=new Phone(sim,i)
      sim.phones.push(p);p.spot.set(i*.6-.6,1,.3)
      setTimeout(()=>setInterval(()=>{if(!failure)try{p.tick(time.now)}catch(e){failure=e}},1000/30),random()*16)
    }
    const [host,...guests]=sim.phones,wait=async(done,label,most=40)=>{for(let t=0;t<most*1000;t+=50){await time.run(50);if(failure)throw failure;if(done())return t/1000}assert.fail('No '+label)}
    host.menu();host.click('hostRoom')
    for(const p of guests)p.enter(host.room.key)
    await wait(()=>host.net.party.length===2 && guests.every(p=>p.net.transform),'join')
    host.menu();host.choose('mode','deathmatch');host.choose('limit','240');host.click('startRound');host.click('closeRides')
    await wait(()=>{for(const p of guests)p.click('playerReady');return sim.phones.every(p=>p.play.round?.mode==='deathmatch' && !p.net.phase)},'round')
    for(const n of [4,2,1]){
      const toasts=guests.map(p=>p.net.fixed)
      host.act(()=>host.lists['[data-size]'][n-1].onclick())
      const took=await wait(()=>sim.phones.every(p=>p.play.size===n && p.net.size===n && p.drive.position() && p.net.transform && p.net.remotes.size===2),'size '+n,8)
      assert.ok(took<2,'took '+took)
      assert.ok(guests.every((p,i)=>p.net.fixed && Math.abs(p.net.fixed.yaw-toasts[i].yaw)<1e-9),'nobody looks for their place again')
      await time.run(1500)
      if(failure)throw failure
      for(const p of guests){
        const seen=host.net.remotes.get(p.net.slot).pose.position,real=project(scaled(relative(p.frame,host.frame),1/n),p.drive.car.root.position)
        assert.ok(Math.hypot(seen.x-real.x,seen.z-real.z)<.05,n+'× '+p.name+' is seen in the right place')
        assert.equal(p.play.round.mode,'deathmatch')
      }
      // Only the host decides.
      guests[0].act(()=>guests[0].lists['[data-size]'][4].onclick())
      assert.equal(guests[0].play.size,n)
    }
  }finally{Math.random=before;time.restore();delete globalThis.sessionStorage}
})

test('depth that reads too far in the first seconds leaves no floor below the real one',()=>{
  const scan=new GameScan(),map=new Ground()
  for(let i=0;i<120;i++){
    const a=i*.05,f=simulate([.5*Math.sin(a),1.4,1.2+.3*Math.cos(a)],[.4*Math.sin(a*1.7),0,-.2],[[-3,-.1,-3,3,0,3]],i*50,160,120,.008)
    if(i<20)for(let k=0;k<f.depth.length;k++)f.depth[k]*=1.45-.01*i
    map.apply(scan.update(f,[0,0]).changes)
  }
  let low=0,all=0
  for(const {data:a} of map.tiles.values())for(let i=0;i<a.length;i+=9)for(const y of [a[i],a[i+1]])if(y===y){all++;if(y<-.12)low++}
  assert.ok(all>500 && low<all*.01,low+' of '+all+' spots are too low')
  assert.ok(Math.abs(map.floor)<.02,'floor at '+map.floor)
})

test('the controls turn with the phone, and the stick with them',async()=>{
  const time=virtualTime()
  try{
    const p=new Pilot({half:4}),{drive}=p
    const step=async(n,roll=0)=>{while(n--){
      p.time+=1/60
      p.matrix.lookAt(p.eye,p.gaze,new Vector3(0,1,0)).multiply(new Matrix4().makeRotationZ(roll)).setPosition(p.eye)
      drive.frame(p.time*1000,{transform:{matrix:p.matrix.elements},tracked:true},p.world,.05)
      await time.run(1000/60)
    }}
    drive.select('robot')
    await step(60)
    const turned=()=>p.panel.dataset.turned??'0',stick=()=>[...drive.held.values()][0]
    assert.equal(turned(),'0')
    // Held at an angle nothing happens, and looking down there is no up.
    await step(60,.7)
    assert.equal(turned(),'0')
    for(const [roll,name,x,y] of [[-Math.PI/2,'270',0,1],[Math.PI/2,'90',0,-1],[0,'0',1,0]]){
      await step(60,roll)
      assert.equal(turned(),name)
      // The finger goes to the right on the glass.
      p.hold('move',true,1,0)
      const s=stick()
      assert.ok(Math.abs(s.x-x)<.01 && Math.abs(s.y-y)<.01,name+' '+s.x+' '+s.y)
      p.hold('move',false)
    }
  }finally{time.restore()}
})
