import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {network} from './fake-peer.mjs'
import {Phone,relative} from './fuzz.mjs'
import {virtualTime} from './virtual.mjs'
import {inverse,project} from '../src/alignment.ts'
import {rides} from '../src/chassis.ts'

async function party(mode,count,run){
  const time=virtualTime()
  let s=9
  const random=()=>(s=s*16807%2147483647)/2147483647
  Math.random=random
  try{
    const net=network({latency:15,jitter:10,loss:.005,random}),sim={random,net,phones:[],pointer:1,after:(ms,f)=>setTimeout(f,ms)}
    let failure
    for(let i=0;i<count;i++){
      const p=new Phone(sim,i)
      sim.phones.push(p)
      setInterval(()=>{if(!failure)try{p.tick(time.now)}catch(e){failure=e}},1000/50)
    }
    const {phones}=sim,[host,...guests]=phones
    const wait=async(check,label,seconds=20,each)=>{for(let t=0;t<seconds*1000;t+=50){await time.run(50);if(failure)throw failure;each?.();if(check())return t/1000}throw Error('No '+label)}
    host.menu();host.click('hostRoom')
    for(const p of guests)p.enter(host.room.key)
    await wait(()=>host.net.party.length===count-1 && guests.every(p=>p.net.transform),'join')
    host.choose('mode',mode);host.choose('choice','robot');host.choose('limit','240');host.click('startRound');host.click('closeRides')
    await wait(()=>guests.every(p=>p.net.phase===-1),'round')
    await wait(()=>{for(const p of guests)p.click('playerReady');return phones.every(p=>!p.net.phase && p.play.round)},'start')
    await time.run(1500)
    await run({phones,host,guests,wait,time,step:async ms=>{await time.run(ms);if(failure)throw failure}})
  }finally{time.restore();delete globalThis.sessionStorage}
}

test('a hand over the camera of the host stops nobody, and nobody can hit what hangs in the air',()=>party('flag',3,async({host,guests,wait,step})=>{
  const r=host.play.round,g=guests[0],clock=()=>g.play.round.elapsed
  // The host carries a flag.
  await wait(()=>r.field.placed && !r.field.waiting,'pitch')
  const mine=r.arena.team(0)
  r.field.owners[1-mine]=0
  await step(100)
  host.tracked=false
  await step(800)
  assert.ok(host.net.blind && !host.net.trackingLost && !g.play.hostPaused)
  const from=clock()
  await step(3000)
  assert.ok(clock()-from>2.6,'the clock runs on for the others: '+(clock()-from))
  assert.equal(r.field.owners[1-mine],0,'keeps the flag')
  const foe=[1,2].find(i=>r.arena.team(i)!==mine)
  assert.ok(!r.arena.hit(foe,0,true) && !r.arena.stunned(0))
  assert.ok(g.net.remotes.get(0).pose.motion.rescue===3 && g.net.models.get(0).helicopter.root.visible)
  assert.ok(host.drive.car.root.position.y>host.drive.anchor.y+.2)
  assert.match(host.get('roundNotice').textContent,/Out of sight/)
  host.tracked=true
  await step(1500)
  assert.ok(!host.net.blind && host.drive.car.root.position.y<host.drive.anchor.y+.05)
  assert.equal(r.field.owners[1-mine],0)
  // For longer than that the room has to wait.
  host.tracked=false
  await step(9000)
  assert.ok(host.net.trackingLost && g.play.hostPaused)
  const held=clock()
  // Waiting isn't dead time. One can still roll around on the spot.
  const spot=g.drive.anchor.clone(),lengths=4*(rides[g.drive.chassis.kind].radius+rides[g.drive.chassis.kind].offset)
  let way=0,far=0,last=spot.clone()
  for(let i=0;i<25;i++){
    if(i%5===0)g.press('move',5)
    await step(100)
    way+=g.drive.anchor.distanceTo(last);last.copy(g.drive.anchor)
    far=Math.max(far,Math.hypot(last.x-spot.x,last.z-spot.z))
  }
  assert.ok(way>.1 && far<lengths+.05,'moves '+way.toFixed(2)+' m, up to '+far.toFixed(2)+' away')
  assert.ok(clock()-held<.2)
  host.tracked=true
  await wait(()=>!host.net.trackingLost && !g.play.hostPaused,'return')
}))

test('a guest who sees nothing stays in the game and in its seat',()=>party('deathmatch',2,async({host,guests:[g],wait,step})=>{
  g.tracked=false
  await step(3500)
  assert.ok(g.net.blind && host.net.party.length===1 && host.net.party[0].motion.rescue===3)
  assert.ok(!host.play.round.arena.hit(0,1,true))
  assert.ok(!g.net.paused && g.play.round.elapsed>0)
  g.tracked=true
  await wait(()=>!g.net.blind && host.net.party[0]?.motion.rescue===0,'landing',4)
}))

test('a better alignment glides over instead of making everything jump',()=>party('deathmatch',2,async({host,guests:[g],step,time})=>{
  const {net}=g,truth=relative(g.frame,host.frame)
  // As if the matcher had found it, a bit off at first.
  net.alignment.frame={...truth,x:truth.x+.25,z:truth.z-.2,yaw:truth.yaw+.1}
  net.fixed=undefined
  await step(400)
  const here=()=>g.drive.car.root.position.clone(),see=()=>project(inverse(net.transform),host.drive.anchor)
  const off=()=>{const p=project(net.transform,here()),q=project(truth,here());return Math.hypot(p.x-q.x,p.z-q.z)}
  assert.ok(off()>.2)
  net.alignment.frame=truth
  net.alignment.confirmed=time.now
  let last=see(),jump=0,seconds=0
  while(off()>.02 && seconds<5){await step(20);seconds+=.02;const p=see();jump=Math.max(jump,Math.hypot(p.x-last.x,p.z-last.z));last=p}
  assert.ok(seconds>.3 && seconds<2.5,'took '+seconds)
  assert.ok(jump<.05,'largest step '+jump)
}))
