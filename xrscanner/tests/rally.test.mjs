import test from 'node:test'
import assert from 'node:assert/strict'
import {Object3D,Vector3} from 'three'
import {Ground,scale,tileLength} from '../src/ground.ts'
import {Solids} from '../src/solids.ts'
import {Round,header,validRound} from '../src/round.ts'
import {Site} from '../src/site.ts'
import {Bots} from '../src/bots.ts'
import {Railway,worth} from '../src/railway.ts'
import {kindOf,obstacles,obstacle,seen,strikes} from '../src/obstacles.ts'
import {inverse,project} from '../src/alignment.ts'
import {network} from './fake-peer.mjs'
import {Phone} from './fuzz.mjs'
import {virtualTime} from './virtual.mjs'

const furniture=[[.6,-1.4,1.2,-.9,.4]]
// A floor with boxes [x0, z0, x1, z1, top] on it, like the scan delivers it.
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
const still=(extra={})=>({velocity:new Vector3(),boost:false,descending:false,yaw:0,...extra})
function game(mode,ride,series=3,limit=60){
  const r=new Round(),bots=new Bots(),map=room(),s=new Solids()
  map.solids=s
  r.start(mode,ride,limit,series)
  r.arena.practice=true
  r.arena.bots=6;bots.start([1,2],r.ride)
  let t=0
  const me=new Vector3()
  return {r,me,map,bots,step(motion=still()){
    s.set(r.solids())
    const party=bots.update(.033,r,me,me,map,.05)
    r.update(t+=33,me,me,map,.05,motion,party)
    return party
  }}
}
const until=(g,done,seconds=90,each=()=>{})=>{
  for(let i=0;i<seconds*30;i++){if(done())return i/30;each(g.step());assert.ok(!g.bad)}
  assert.fail('waited '+seconds+' s in '+g.r.mode+' '+g.r.rally.stage)
}

test('a rally draws one start and finish, collects an obstacle from everyone and pays for the race',()=>{
  const lengths=[],times=[]
  let hits=0
  for(const ride of ['crawler','bike','robot'])for(let n=0;n<4;n++){
    const g=game('rally',ride),{r,me}=g,{rally}=r
    until(g,()=>rally.stage==='build',8)
    const start=rally.start.position.clone(),finish=rally.finish.position.clone()
    lengths.push(rally.route.length/10+(rally.via.visible?'v':''))
    assert.ok(rally.route.length>8 && start.distanceTo(finish)>.5)
    assert.equal(rally.cards.length,5)
    assert.equal(new Set(rally.cards).size,5,'no card twice')
    // Too close to the line, then somewhere on the way.
    assert.equal(rally.place(0,start,new Site(g.map,.05)),false)
    for(let heat=1;heat<=3;heat++){
      until(g,()=>rally.stage==='build' && rally.heat===heat,60)
      const before=rally.slots.filter(s=>s.o.visible).length
      let mine=false
      for(let i=0;i<400 && !mine;i++){
        r.act('pick'+i%5,me,0,0)
        const p=rally.route[Math.floor(Math.random()*rally.route.length)].clone()
        p.x+=(Math.random()-.5)*.5
        r.act('trap',me,0,0,p)
        mine=rally.done(0)
      }
      assert.ok(mine,'found a place')
      assert.ok(!rally.place(0,me,new Site(g.map,.05)),'one each')
      until(g,()=>rally.stage==='ready',40)
      const seats=[0,1,2,3].map(i=>rally.grid(i).at)
      for(const a of seats)for(const b of seats)assert.ok(a===b || a.distanceTo(b)>.2)
      if(!rally.cards.includes(10))assert.ok(rally.slots.filter(s=>s.o.visible).length>before)
      me.copy(rally.grid(0).at)
      until(g,()=>rally.stage==='race',5)
      let down=0
      const went=until(g,()=>rally.stage==='result',90,()=>{if(r.arena.down&~down)hits++;down=r.arena.down})
      times.push(went)
      assert.ok(start.equals(rally.start.position) && finish.equals(rally.finish.position))
      const words=Int16Array.from(r.snapshot(false,false))
      assert.ok(validRound(words))
      const guest=new Round()
      guest.start('rally',ride,60,3)
      guest.present(words)
      assert.deepEqual([guest.rally.stage,guest.rally.heat,guest.rally.places,guest.rally.cards,guest.rally.taken],['result',heat,rally.places,rally.cards,rally.taken])
      assert.deepEqual(guest.rally.slots.map(s=>s.o.visible && s.o.userData.variant),rally.slots.map(s=>s.o.visible && s.o.userData.variant))
    }
    until(g,()=>r.finished,10)
    assert.ok(r.arena.scores.slice(1,3).some(n=>n>0),ride+' '+r.arena.scores)
  }
  console.log('start to finish',lengths.join(' '),'· races',times.map(t=>t.toFixed(0)).join(' '),'s · knocked over',hits)
  assert.ok(hits>0)
})

test('obstacles hit what touches them and miss a jump',()=>{
  for(const [kind,{name}] of obstacles.entries()){
    const o=obstacle(kind)
    o.userData.variant=kind
    o.rotation.y=.7
    assert.equal(kindOf(o),kind)
    // Go across the middle and note when it strikes, on the ground and high up.
    const hits=y=>{let n=0;for(let t=0;t<8;t+=.05)for(let d=-.4;d<=.4;d+=.05)for(const [x,z] of [[Math.cos(.7),-Math.sin(.7)],[Math.sin(.7),Math.cos(.7)]])if(strikes(o,{x:d*x,y,z:d*z},t))n++;return n}
    const ground=hits(0),air=hits(.24)
    console.log(name.padEnd(8),ground,air)
    if(['Spinner','Hammer','Cannon','Mine','Laser'].includes(name))assert.ok(ground>0)
    else assert.equal(ground,0)
    if(name!=='Hammer')assert.equal(air,0)
  }
  const o=new Object3D()
  o.position.set(1,0,2);o.rotation.y=.4
  const p=new Vector3(.3,.1,-.2),q=o.localToWorld((o.updateMatrixWorld(),p.clone())),s=seen(o,q)
  assert.ok(Math.abs(s.u-.3)+Math.abs(s.h-.1)+Math.abs(s.v+.2)<1e-9)
})

test('wagons follow the engine over its own track, back up with it and break when hit',()=>{
  const w=new Railway([1,2,3,4])
  w.cars[0]=4
  // Straight ahead along -Z, then a quarter turn to the right.
  for(let i=0;i<40;i++)w.follow(0,{x:0,y:0,z:-i*.03},0)
  assert.equal(w.train(0).length,4)
  for(const [i,c] of w.train(0).entries())assert.ok(Math.abs(c.x)<1e-6 && Math.abs(c.z-(-1.17+.215+.145*i))<.002)
  const last=w.train(0)[3].z
  for(let i=0;i<8;i++)w.follow(0,{x:0,y:0,z:-1.17+i*.03},0)
  assert.ok(Math.abs(w.train(0)[3].z-last-.21)<.06,'backs up')
  assert.equal(w.touches({x:0,y:0,z:w.train(0)[3].z},1),0)
  assert.equal(w.touches({x:0,y:0,z:w.train(0)[0].z},0),-1,'not the own coupling')
  assert.equal(w.touches({x:.2,y:0,z:w.train(0)[2].z},1),-1)
  w.follow(0,{x:3,y:0,z:0},0)
  assert.equal(w.train(0).length,0,'no train across a gap')
  assert.deepEqual([1,2,3,5].map(n=>worth(n,0)),[1,3,6,15])
})

test('pieces, gates, stations and cows respect the real room',()=>{
  // A wall with a doorway 80 cm wide in it, and a cupboard.
  const map=room(2.4,[[-2.4,-.1,-.4,.1,1],[.4,-.1,2.4,.1,1],[1.3,1.2,2,1.8,.8]]),site=new Site(map,.05),at=(x,z)=>new Vector3(x,0,z)
  assert.ok(Math.abs(site.free(at(-1,.8),0,2,.08)-.7)<.05)
  assert.equal(site.free(at(0,.8),0,1.5,.08),1.5)
  assert.ok(site.hidden(at(-1,.8),at(-1,-.8)) && !site.hidden(at(0,.8),at(0,-.8)))
  const r=new Round(),y=r.rally,put=(o,x,z,yaw=0)=>{o.position.set(x,0,z);o.rotation.y=yaw;o.visible=true}
  put(y.start,0,2);put(y.finish,0,-2)
  y.stage='build'
  const spot=(kind,x,z)=>{y.cards=[obstacles.findIndex(o=>o.name===kind)];y.picks[0]=0;return y.fits(0,y.cards[0],at(x,z),site)}
  assert.equal(spot('Hammer',1.12,1.5).why,'Needs more room')
  assert.equal(spot('Spinner',-1,.33).why,'Needs more room')
  assert.ok(spot('Hammer',-1,.7).ok && spot('Spinner',-1,.7).ok && spot('Wall',0,0).ok)
  // The ball stops at the wall, and nobody behind it is hit.
  const o=obstacle(4);o.userData.variant=4;put(o,-1,.8)
  const reach=site.free(o.position,0,1.5,.075)
  let near=0,behind=0
  for(let t=0;t<8;t+=.02){if(strikes(o,at(-1,.4),t,.07,reach))near++;if(strikes(o,at(-1,-.3),t,.07,reach))behind++}
  assert.ok(near>0 && behind===0)
  // A gate in the doorway spans it, one beside the wall steps away from it.
  y.via.position.set(.08,0,0);y.via.rotation.y=0
  const wide=y.spread(site,y.via)
  assert.ok(Math.abs(y.via.position.x)<.03 && Math.abs(wide*.27-.37)<.04,[y.via.position.x,wide].join())
  y.via.position.set(1.15,0,1.5)
  y.spread(site,y.via)
  assert.ok(y.via.position.x<1.05 && y.via.position.x>.95)
  // Stations never stand in anything and prefer their back to a wall.
  let backed=0
  for(let n=0;n<40;n++){
    const s=r.railway.settle(()=>at(Math.random()*4-2,(Math.random()<.5?1:-1)*(.35+Math.random()*1.5)),site)
    const gap=site.room(s.p,s.yaw-Math.PI/2,.8,[.03,.14,.26])
    assert.ok(gap>=.3)
    if(gap<.6)backed++
  }
  assert.ok(backed>20,'backed '+backed)
  // Ten minutes of cows.
  const w=r.railway
  for(const [i,c] of w.cows.entries())put(c,i?1:-1,.6)
  for(let t=0;t<600;t+=.05){
    w.graze(t,.05,site)
    if(t%20<.05)for(const c of w.cows)w.honk(0,at(c.position.x+.2,c.position.z),t)
    for(const {position:p} of w.cows)assert.ok(map.height(p.x,p.z,-.1,1.2,0)===0 && p.y===0,'cow at '+p.toArray())
  }
})

test('zombies and their cars go around real walls to reach a player',()=>{
  const share={}
  for(const ride of ['robot','crawler']){
    const map=room(2.4,[[-.5,-.9,.5,-.4,1.6]]),r=new Round(),me=new Vector3()
    r.start('survival',ride,60)
    r.horde.wave=4
    let inside=0,frames=0,hits=0
    for(let t=0;t<60000;t+=33){
      const a=t/2600,safe=r.safeUntil
      r.health=3
      me.set(1.05*Math.sin(a),0,-.65+.85*Math.cos(a))
      r.update(t,me,me,map,.05,still())
      if(r.safeUntil>safe)hits++
      for(const e of [...r.bodies.walkers,...r.bodies.cars])if(e.visible){
        frames++
        if(Math.abs(e.position.x)<.5 && e.position.z>-.9 && e.position.z<-.4)inside++
      }
    }
    share[ride]=inside/frames
    assert.ok(hits>3,ride+' hits '+hits)
  }
  assert.ok(share.robot<.025 && share.crawler<.03,JSON.stringify(share))
})

test('cows stand in the way, flee from the horn and fly off a boosted engine',()=>{
  const g=game('train','train',1),{r,me}=g,w=r.railway
  g.bots.start([],'train')
  until(g,()=>w.cows[0].visible,40)
  const cow=w.cows[0],ahead=()=>cow.position.set(me.x,me.y,me.z-.15)
  w.cars[0]=2;w.gold[0]=1
  // Nothing else on the line.
  const clear=()=>{for(const o of [...w.loose,...w.stations,w.cows[1]])o.position.set(9,0,9)}
  for(let i=0;i<30;i++){clear();me.z-=.02;if(i<29)cow.position.set(9,0,9);else ahead();g.step(still({velocity:new Vector3(0,0,-.6)}))}
  assert.equal(cow.visible,false)
  assert.equal(w.cars[0],1,'the jolt costs a wagon')
  const before=r.arena.scores[0]
  cow.visible=true;ahead();clear()
  g.step(still({boost:true}))
  assert.equal(cow.visible,false)
  assert.deepEqual([w.cars[0],r.arena.scores[0]],[1,before+2])
  me.set(0,0,0)
  cow.visible=true;cow.position.set(0,0,-.5)
  r.act('pass',me,0,0)
  assert.equal(w.horns[0],1)
  r.act('pass',me,0,0)
  assert.equal(w.horns[0],1,'it needs a breath')
  for(let i=0;i<30;i++)g.step()
  assert.ok(cow.position.distanceTo(me)>.75,'fled to '+cow.position.toArray())
})

test('bots run a railway: they couple, deliver and collide',()=>{
  const total={scores:[0,0,0],crashes:0,longest:0}
  for(let n=0;n<4;n++){
    const g=game('train','train',1,120),{r}=g
    let down=0
    until(g,()=>r.finished,130,party=>{
      for(const b of party)assert.ok(b.position.toArray().every(Number.isFinite) && Math.abs(b.position.x)<2.6 && Math.abs(b.position.z)<2.6)
      if(r.arena.down&~down)total.crashes++
      down=r.arena.down
      total.longest=Math.max(total.longest,...r.railway.cars)
    })
    const words=Int16Array.from(r.snapshot(false,true)),guest=new Round()
    assert.ok(validRound(words) && words.length<header+5*30)
    guest.start('train','train',60)
    guest.present(words)
    assert.deepEqual(guest.railway.cars,r.railway.cars)
    r.arena.scores.slice(0,3).forEach((s,i)=>total.scores[i]+=s)
  }
  console.log(total)
  assert.ok(total.scores[1]>10 && total.scores[2]>10)
})

test('a restored rally keeps its race number and scores on a new track',()=>{
  const g=game('rally','bike',5),{r}=g
  until(g,()=>r.rally.stage==='build',8)
  r.rally.heat=4;r.arena.scores=[3,8,1,0]
  const saved=r.snapshot(false,false),again=new Round()
  assert.ok(again.restore(saved))
  assert.deepEqual([again.rally.stage,again.rally.heat,again.rally.heats,...again.arena.scores],['plan',4,5,3,8,1,0])
})

// Three phones with their own frames on a mobile connection.
async function party(mode,ride,play){
  const time=virtualTime()
  let s=1234567
  const random=()=>(s=s*16807%2147483647)/2147483647,before=Math.random
  Math.random=random
  const net=network({latency:45,jitter:30,loss:.02,random}),sim={random,net,phones:[],pointer:1,after:(ms,f)=>setTimeout(f,ms)}
  let failure
  try{
    const {phones}=sim
    for(let i=0;i<3;i++){
      const p=new Phone(sim,i)
      phones.push(p)
      p.spot.set(i*.5-.5,1,.3)
      setTimeout(()=>setInterval(()=>{if(!failure)try{p.tick(time.now)}catch(e){failure=e}},1000/60),random()*16)
    }
    const [host,...guests]=phones
    const wait=async(done,label,each)=>{
      for(let t=0;t<90000;t+=50){await time.run(50);if(failure)throw failure;each?.();if(done())return}
      assert.fail('No '+label+' '+JSON.stringify(phones.map(p=>[p.net.phase,p.play.round?.mode,p.play.round?.rally.stage,p.get('roundNotice').textContent])))
    }
    host.menu();host.click('hostRoom')
    for(const p of guests)p.enter(host.room.key)
    await wait(()=>host.net.party.length===2 && guests.every(p=>p.net.transform),'join')
    host.choose('mode',mode);host.choose('choice',ride);host.choose('limit','60');host.choose('series','3');host.click('startRound');host.click('closeRides')
    await wait(()=>guests.every(p=>p.net.phase===-1),'round')
    await wait(()=>{for(const p of guests)p.click('playerReady');return phones.every(p=>!p.net.phase)},'start')
    await play({phones,host,guests,wait,random,time,net,round:p=>p.play.round})
  }finally{time.restore();delete globalThis.sessionStorage;Math.random=before}
}
// Where a spot of the round is for this phone, and the other way round.
const mine=(p,at)=>p.net.transform?project(inverse(p.net.transform),at):at
const shared=(p,at)=>p.net.transform?project(p.net.transform,at):at

test('everyone in a room picks and places an obstacle, starts on the grid and sees the same track',async()=>{
  await party('rally','bike',async({phones,host,wait,random,round})=>{
    for(let heat=1;heat<=3;heat++){
      await wait(()=>phones.every(p=>round(p).rally.stage==='build' && round(p).rally.heat===heat),'build '+heat)
      const {rally}=round(host)
      let n=0
      await wait(()=>phones.every(p=>round(p).rally.stage==='ready'),'ready '+heat,()=>{
        if(n++%6)return
        for(const p of phones){
          const y=round(p).rally
          if(y.stage!=='build' || y.done(p.net.slot))continue
          if(!p.play.second)continue
          if(p.play.plop?.ok){assert.equal(p.get('shootLabel').textContent,'Place');p.press('shoot');continue}
          p.press('second')
          const q=mine(p,rally.route[Math.floor(random()*rally.route.length)])
          p.spot.set(q.x+(random()-.5)*.5,1,q.z+(random()-.5)*.5)
        }
      })
      assert.equal(rally.built,0b111,'everyone had a turn')
      let held
      await wait(()=>phones.every(p=>round(p).rally.stage==='race'),'race',()=>{
        if(phones.some(p=>round(p).rally.stage!=='ready'))return
        held=phones.map(p=>{const q=shared(p,p.drive.anchor),g=round(phones[0]).lineup(p.net.slot).at;return Math.hypot(q.x-g.x,q.z-g.z)})
      })
      // Where a phone's own scan ends, the start line has to do.
      assert.ok(held.every(d=>d<.18) && held.filter(d=>d<.05).length>1,'on the grid '+held)
      for(const p of phones){
        assert.deepEqual(round(p).rally.slots.map(s=>s.o.visible && s.o.userData.variant),rally.slots.map(s=>s.o.visible && s.o.userData.variant))
        assert.deepEqual(round(p).rally.slots.map(s=>s.o.visible && s.owner),rally.slots.map(s=>s.o.visible && s.owner))
        assert.equal(p.drive.solids.size,round(host).solids().length)
        assert.ok(p.get('shoot').hidden)
      }
      // The guests are carried through the gates, the host stays behind.
      const carry=o=>{for(const p of phones.slice(1)){const q=mine(p,o.position);p.drive.anchor.set(q.x,q.y,q.z);p.drive.supported.copy(p.drive.anchor)}}
      if(rally.via.visible){
        carry(rally.via)
        await wait(()=>phones.every(p=>(round(p).rally.passed&6)===6),'gate')
        assert.deepEqual(rally.places,[0,0,0,0])
      }
      carry(rally.finish)
      await wait(()=>phones.every(p=>round(p).rally.stage==='result'),'result')
      assert.ok(phones.every(p=>round(p).rally.time>0))
      assert.deepEqual([...rally.places].sort(),[0,0,1,2])
    }
    await wait(()=>phones.every(p=>p.play.ended),'end')
    assert.ok(round(host).arena.scores[1]+round(host).arena.scores[2]>=24)
  })
})

test('trains are drawn at the same place on every phone',async()=>{
  await party('train','train',async({phones,host,wait,random,round,time})=>{
    const off=[]
    let seen=0,k=0
    await wait(()=>round(host).elapsed>45,'end',()=>{
      if(k++%8===0)for(const p of phones)if(random()<.6)p.press('steer')
      // Long trains, so that there is something to compare.
      if(k%100===0)for(const i of [0,1,2])if(!round(host).arena.stunned(i))round(host).railway.cars[i]=5
      for(const p of phones.slice(1))for(const id of [0,1,2]){
        const a=round(host).railway.train(id),b=round(p).railway.train(id)
        for(let i=0;i<Math.min(a.length,b.length);i++){off.push(Math.hypot(a[i].x-b[i].x,a[i].z-b[i].z));seen++}
      }
    })
    off.sort((a,b)=>a-b)
    const at=q=>off[Math.floor(q*off.length)]
    console.log('wagons apart',at(.5).toFixed(3),at(.95).toFixed(3),'m of',seen)
    assert.ok(seen>2000 && at(.5)<.06 && at(.95)<.25)
  })
})
