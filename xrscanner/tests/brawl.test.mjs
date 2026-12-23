import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {arenas,deck,Scene} from '../src/arenas.ts'
import {Bots} from '../src/bots.ts'
import {Round,header,validRound} from '../src/round.ts'
import {Solids} from '../src/solids.ts'
import {network} from './fake-peer.mjs'
import {Phone} from './fuzz.mjs'
import {room} from './room.mjs'
import {virtualTime} from './virtual.mjs'

const still=(extra={})=>({velocity:new Vector3(),boost:false,descending:false,yaw:0,...extra})
// Players that stand where they are put, in the arena of choice.
function bout(level,n=2){
  const r=new Round(),map=room(2.2,[]),b=r.brawl,at=Array.from({length:4},()=>new Vector3()),yaw=[0,0,0,0]
  r.start('brawl','robot',60,1)
  const next=b.next.bind(b)
  b.next=f=>{b.order=[level];next(f)}
  let t=0
  let away=0
  const step=()=>r.update(t+=20,at[0],new Vector3(),map,.05,still({yaw:yaw[0]}),Array.from({length:n-1},(_,i)=>({id:i+1,ride:'robot',position:at[i+1],yaw:yaw[i+1],motion:still({yaw:yaw[i+1]})})).filter(p=>!(away&(1<<p.id))))
  const run=(s,each)=>{for(let i=0;i<s*50;i++){step();each?.()}}
  for(let i=0;i<500 && b.stage!=='ready';i++)step()
  assert.equal(b.stage,'ready')
  for(let i=0;i<n;i++)at[i].copy(b.grid(i).at)
  while(b.stage==='ready')step()
  assert.equal(b.stage,'play')
  const c=b.center,put=(i,x,z,y=deck)=>at[i].set(c.x+x,c.y+y,c.z+z)
  return {r,b,at,yaw,run,step,put,leave:bits=>{away=bits}}
}

test('every arena has room to start in, is the same on every phone and never lasts',()=>{
  const a=new Scene(),b=new Scene(),seen=new Set()
  for(const [k,arena] of arenas.entries()){
    assert.ok(arena.name && arena.info.length<60 && /^[Mm]/.test(arena.icon))
    seen.add(arena.name)
    a.at(k,.5,0,77)
    for(const [u,v] of arena.spots??[[-.55,-.55],[.55,-.55],[.55,.55],[-.55,.55]]){
      const top=a.top(u*.5,v*.5)
      assert.ok(top>a.sink,arena.name+' has no ground at '+[u,v])
      for(let i=0;i<a.threats;i++)assert.ok(a.near(a.dangers[i],u*.5,v*.5)>.05,arena.name+' hits right away')
    }
    for(let t=0;t<80;t+=.37){
      a.at(k,.5,t,77);b.at(k,.5,t+5,3);b.at(k,.5,t,77)
      assert.ok(a.count<=170 && a.round<=48,arena.name+' has '+a.count+' pieces')
      assert.deepEqual([a.count,a.round,a.threats,a.sea],[b.count,b.round,b.threats,b.sea])
      for(let i=0;i<a.count;i++)assert.ok(Object.values(a.blocks[i]).every(v=>typeof v==='boolean' || Number.isFinite(v)) && a.blocks[i].w>0 && a.blocks[i].h>0)
      assert.deepEqual(a.dangers.slice(0,a.threats),b.dangers.slice(0,b.threats))
    }
  }
  assert.equal(seen.size,12)
})

test('punch, knock out, carry, throw, wriggle and catch the edge',()=>{
  const {r,b,at,yaw,run,put}=bout(0)
  put(0,0,0);put(1,0,-.2)
  // Facing away hits nobody.
  yaw[0]=Math.PI
  r.act('fire',at[0],yaw[0],0)
  assert.equal(b.hurt[1],0)
  run(.5)
  yaw[0]=0
  for(let i=0;i<3;i++){r.act('fire',at[0],0,0);run(.7);assert.ok(!r.arena.stunned(1))}
  assert.equal(b.hurt[1],3)
  assert.ok(b.shoves[1].z<0 && Math.abs(b.shoves[1].x)<.05,'away from the fist')
  r.act('fire',at[0],0,0);run(.1)
  assert.ok(r.arena.stunned(1))
  run(.5)
  r.act('trap',at[0],0,0);run(.1)
  assert.equal(b.holder[1],0)
  assert.equal(r.gunFor(0),-3)
  const serial=b.shoves[1].serial
  // The one in the air can do nothing about it while out cold.
  r.act('trap',at[0],Math.PI/2,0);run(.04)
  assert.equal(b.holder[1],-1)
  assert.notEqual(b.shoves[1].serial,serial)
  assert.ok(b.shoves[1].x<-1.5,'where the thrower looks')
  // Over the ropes, and gone.
  const before=r.arena.scores[0]
  put(1,-.8,0,.05);run(.1)
  assert.ok(!b.fights(1) && b.places[1]===2 && b.stage==='result')
  assert.equal(r.arena.scores[0],before+1+5)
  assert.match(r.message,/throw/)

  const c=bout(0,3)
  c.put(0,0,0);c.put(1,0,-.2);c.put(2,.3,.3)
  c.r.act('trap',c.at[0],0,0);c.run(.1)
  assert.equal(c.b.holder[1],0)
  for(let i=0;i<4;i++)c.r.act('pass',c.at[1],0,1)
  c.run(.5)
  assert.equal(c.b.holder[1],-1,'wriggled out')
  c.run(2)
  // Next to the edge there are three more chances.
  for(let i=2;i>=0;i--){
    c.put(1,-.56,0,.05);c.run(.04)
    assert.equal(c.b.saves[1],i)
    assert.ok(c.b.fights(1) && c.b.shoves[1].up>2 && c.b.shoves[1].x>0,'back up')
    c.run(.1);c.put(1,0,-.3);c.run(1.7)
  }
  c.put(1,-.56,0,.05);c.run(.1)
  assert.ok(!c.b.fights(1) && c.b.stage==='play')
  // Out, but not without a say.
  c.r.act('trap',c.at[1],0,1,c.at[2].clone())
  const n=c.b.shoves[2].serial
  c.run(1.5)
  assert.notEqual(c.b.shoves[2].serial,n,'the bomb hits')
})

test('trucks, logs and belts do what they say, and a guest sees the same fight',()=>{
  for(const level of [4,5,8]){
    const {r,b,at,step}=bout(level,3),g=new Round()
    g.start('brawl','robot',60,1)
    if(level===5)at[0].z=b.center.z
    let hit=0,seen=0,edge=0,last=b.shoves.map(s=>s.serial)
    for(let i=0;i<50*20 && b.stage==='play';i++){
      for(let k=0;k<3;k++){
        const f=b.feel(at[k],r.elapsed)
        if(f?.flow){at[k].x+=.02*f.flow.x;at[k].z+=.02*f.flow.z}
        at[k].y=b.center.y+(b.scene.top(at[k].x-b.center.x,at[k].z-b.center.z)??0)
      }
      step()
      if(b.shoves.some((s,k)=>s.serial!==last[k]))hit++
      last=b.shoves.map(s=>s.serial)
      if(i%25)continue
      const d=Int16Array.from(r.snapshot(false,false))
      assert.ok(validRound(d))
      g.present(d)
      const a=b.now(r.elapsed),c=g.brawl.now(g.elapsed)
      assert.equal(g.brawl.level,level)
      // The clocks differ by a hair, in which a truck can drive in or out.
      seen++
      if(c.count!==a.count){edge++;continue}
      for(let k=0;k<a.count;k++)assert.ok(Math.abs(a.blocks[k].x-c.blocks[k].x)<.12 || Math.abs(Math.abs(a.blocks[k].x-c.blocks[k].x))>.6,'moved apart '+(a.blocks[k].x-c.blocks[k].x))
      assert.deepEqual([g.brawl.out,g.brawl.holder,g.brawl.saves,g.brawl.places],[b.out,b.holder,b.saves,b.places])
    }
    assert.ok(hit>0,arenas[level].name+' is harmless')
    assert.ok(edge<=Math.max(1,seen*.2),edge+' of '+seen+' apart')
  }
})

test('bots fight it out in all of them',()=>{
  let seed=11
  const before=Math.random
  Math.random=()=>(seed=seed*16807%2147483647)/2147483647
  try{
    const r=new Round(),bots=new Bots(),map=room(2.2,[]),s=new Solids()
    map.solids=s
    r.start('brawl','robot',60,5)
    r.brawl.total=12
    r.arena.bots=14;bots.start([1,2,3],'robot')
    const lasted=[],me=new Vector3(0,0,2),levels=new Set()
    let t=0,stage=''
    for(let i=0;i<30*60*14 && !r.finished;i++){
      s.set(r.solids())
      const party=bots.update(1/30,r,me,new Vector3(),map,.05)
      r.update(t+=1000/30,me,new Vector3(),map,.05,still(),party)
      const b=r.brawl
      for(const p of party)assert.ok(p.position.toArray().every(Number.isFinite) && p.position.length()<3)
      // Nobody at the controls: out right away.
      if(b.stage==='ready')me.copy(b.grid(0).at)
      else if(b.stage==='play' && r.elapsed-b.began>.5)me.set(3,0,3)
      if(b.stage!==stage){stage=b.stage;if(stage==='play')levels.add(b.level);if(stage==='result')lasted.push(+(r.elapsed-b.began).toFixed(1))}
    }
    console.log('rounds lasted',lasted.join(' '))
    assert.ok(r.finished && levels.size===12,'all twelve, none twice')
    assert.ok(Math.max(...lasted)<81)
  }finally{Math.random=before}
})

test('three phones brawl over a bad connection',async()=>{
  const time=virtualTime(),before=Math.random
  let s=4711
  const random=()=>(s=s*16807%2147483647)/2147483647
  Math.random=random
  const net=network({latency:45,jitter:30,loss:.02,random}),sim={random,net,phones:[],pointer:1,after:(ms,f)=>setTimeout(f,ms)}
  let failure
  try{
    const {phones}=sim
    for(let i=0;i<3;i++){
      const p=new Phone(sim,i)
      phones.push(p);p.spot.set(i*.5-.5,1,.3)
      setTimeout(()=>setInterval(()=>{if(!failure)try{p.tick(time.now)}catch(e){failure=e}},1000/60),random()*16)
    }
    const [host,...guests]=phones
    const wait=async(done,label,each)=>{for(let t=0;t<60000;t+=50){await time.run(50);if(failure)throw failure;each?.();if(done())return}assert.fail('No '+label)}
    host.menu();host.click('hostRoom')
    for(const p of guests)p.enter(host.room.key)
    await wait(()=>host.net.party.length===2 && guests.every(p=>p.net.transform),'join')
    host.choose('mode','brawl');host.choose('series','1');host.click('startRound');host.click('closeRides')
    await wait(()=>guests.every(p=>p.net.phase===-1),'round')
    const b=host.play.round.brawl,next=b.next.bind(b)
    b.next=f=>{b.order=[0];next(f)}
    await wait(()=>{for(const p of guests)p.click('playerReady');return phones.every(p=>!p.net.phase)},'start')
    await wait(()=>b.stage==='play','fight')
    await time.run(200)
    // Everybody stands on the platform on their own scan.
    for(const p of phones)assert.ok(Math.abs(p.drive.anchor.y-(p.net.transform?-p.net.transform.y:0)-b.center.y-deck)<.03,'on deck')
    const g=guests[0],id=g.net.slot,was=g.drive.anchor.clone()
    host.play.round.arena.players
    b.shove(id,1,0,1.2,1.6,host.play.round.elapsed)
    await time.run(500)
    assert.ok(g.drive.anchor.distanceTo(was)>.2,'the blow moves the ride on its own phone')
    // Carried over the head of the host.
    b.holder[id]=0;b.free[id]=1e9
    await time.run(400)
    const at=host.net.remotes.get(id).pose.position,mine=host.drive.car.root.position
    assert.ok(Math.hypot(at.x-mine.x,at.z-mine.z)<.06 && at.y-mine.y>.2,'in the air above')
    assert.ok(host.net.models.get(id).root.position.distanceTo(mine)<.3)
    b.toss(0,0,host.play.round.elapsed)
    await wait(()=>!b.fights(id) || b.saves[id]<3 || b.holder[id]<0,'landing')
    await time.run(800)
    assert.ok(g.drive.anchor.y<9 && !g.drive.aboard)
  }finally{time.restore();delete globalThis.sessionStorage;Math.random=before}
})

test('in a paint fight a ram or a splash leaves a big blot, and paint is slick or sticky',()=>{
  const r=new Round(),map=room(2.2,[]),me=new Vector3(),foe=new Vector3(.5,0,0)
  r.start('paint','crawler',60)
  let t=0
  const step=(v=0,n=1)=>{for(let i=0;i<n;i++)r.update(t+=20,me,new Vector3(),map,.05,still({yaw:0,velocity:new Vector3(v,0,0),boost:v>1}),[{id:1,ride:'crawler',position:foe,yaw:0,motion:still()}])}
  step(0,300)
  const own=r.turf.counts[0]
  me.set(.25,0,0);step(1.4,2)
  assert.ok(r.arena.stunned(1))
  assert.ok(r.turf.counts[0]>own+30,'blot of '+(r.turf.counts[0]-own))
  assert.equal(r.turf.whose(foe),0)
  step(0,200)
  me.set(-1,0,-1);step(0,5)
  assert.ok(!r.arena.stunned(1))
  r.act('grenade',me,0,0,foe.clone().add(new Vector3(-.05,0,0)))
  step(0,2)
  assert.ok(!r.arena.stunned(1),'too far to aim there')
})

test('a bout count survives a change of host',()=>{
  const {r,b}=bout(0,3)
  r.field.bestOf=b.total=5
  b.no=3
  r.arena.scores=[2,1,0,0]
  const next=new Round()
  assert.ok(next.restore(r.snapshot(false,false).slice(0,header)))
  assert.deepEqual([next.mode,next.brawl.no,next.brawl.stage,next.brawl.placed],['brawl',3,'setup',false])
  assert.deepEqual(next.arena.scores,[2,1,0,0])
})

test('whoever is out gets back in by hitting someone, once, and the places still add up',()=>{
  const {r,b,at,run,put}=bout(0,4)
  put(0,0,0);put(1,.2,.2);put(2,-.2,.2);put(3,.2,-.2)
  run(.6)
  const over=i=>{b.saves[i]=0;put(i,-.9,0,.05);run(.1)}
  over(3);over(2)
  assert.deepEqual([b.places[3],b.places[2],b.left],[4,3,2])
  // Next to everyone hits nobody.
  r.act('trap',at[3],0,3,at[0].clone().setX(at[0].x+3));run(1.5)
  assert.ok(b.ghost(3))
  run(2)
  r.act('trap',at[3],0,3,at[0].clone())
  for(let i=0;i<100 && b.ghost(3);i++)run(.02)
  assert.ok(b.fights(3) && b.left===3)
  // The other one moves back a place.
  assert.deepEqual([b.places[3],b.places[2]],[0,4])
  run(.04)
  assert.match(r.message,/back in/)
  const g=new Round();g.start('brawl','robot',60,1);g.present(Int16Array.from(r.snapshot(false,false)))
  const e=r.lineup(3),f=g.lineup(3)
  assert.ok(e && f && e.at.distanceTo(f.at)<.03 && !r.lineup(0) && !g.lineup(0))
  assert.ok(b.scene.top(e.at.x-b.center.x,e.at.z-b.center.z)!==undefined,'on solid ground')
  // It is on its way for a while, on a slow connection.
  run(1)
  assert.ok(b.fights(3))
  at[3].copy(e.at);run(1)
  over(3)
  assert.equal(b.places[3],3)
  run(3)
  put(0,0,0)
  r.act('trap',at[3],0,3,at[0].clone());run(1.6)
  assert.ok(b.ghost(3),'only once')
  put(0,0,0);over(1)
  assert.deepEqual(b.places,[1,2,4,3])
})
test('a short dropout costs nobody the bout, and whoever comes along drops in at once',()=>{
  const {r,b,at,run,put,leave}=bout(0,4)
  for(const i of [0,1,2,3])put(i,...[[-.25,-.25],[.25,-.25],[.25,.25],[-.25,.25]][i])
  leave(2)
  run(3)
  assert.ok(b.fights(1),'three seconds without a word')
  leave(0);run(.1)
  assert.ok(b.fights(1))
  // For good, and with nobody to stand in.
  leave(2);run(4.3)
  assert.ok(!b.fights(1) && b.live)
  // Someone new.
  b.playing&=~8
  put(3,2,2,0)
  run(.1)
  assert.ok(b.fights(3) && b.enters(3,r.elapsed) && r.lineup(3).at.y>b.center.y)
  put(3,.1,.1)
  run(2)
  assert.ok(b.fights(3))
  // A player takes over from the bot that stood in, on the floor beside it.
  r.arena.bots=8;run(.1)
  put(3,1.2,1.2,0)
  r.arena.bots=0;run(.04)
  assert.ok(b.fights(3) && b.enters(3,r.elapsed))
  at[3].copy(b.entry(3,r.elapsed).at)
  run(1)
  assert.ok(b.fights(3))
})
