import test from 'node:test'
import assert from 'node:assert/strict'
import {Ray,Vector3} from 'three'
import {Pilot} from './pilot.mjs'
import {room} from './room.mjs'
import {virtualTime} from './virtual.mjs'
import {Reach} from '../src/reach.ts'
import {Site} from '../src/site.ts'
import {Round,spawn,validRound} from '../src/round.ts'

// A wall across the room, with as much floor again behind it.
const wall=[-3,-1.05,3,-.95,1.9],table=[.6,-.2,1.3,.5,.7],boxes=[wall,table]
const eye=new Ray(new Vector3(0,1.5,1.4),new Vector3(0,-.75,-.66))
function look(map,ride,ray=eye){
  const r=new Reach()
  for(let i=0;i<60 && !r.ready;i++)r.update(.02,map,ray,ride,'crawler')
  assert.ok(r.ready)
  return r
}
async function phone(run,options={boxes,half:2.5}){
  const time=virtualTime(),before=Math.random
  let s=77
  Math.random=()=>(s=s*16807%2147483647)/2147483647
  try{
    const p=new Pilot(options)
    p.step=async(n,each)=>{while(n--){each?.();p.idle();await time.run(1000/60)}}
    // Hold the phone still and look at a spot.
    p.idle=()=>{
      p.time+=1/60
      p.matrix.lookAt(p.eye,p.gaze,new Vector3(0,1,0)).setPosition(p.eye)
      p.drive.frame(p.time*1000,{transform:{matrix:p.matrix.elements},tracked:true},p.world,.05)
    }
    await run(p)
  }finally{Math.random=before;time.restore()}
}
const put=(p,x,z)=>{const d=p.drive;d.anchor.set(x,0,z);d.supported.copy(d.anchor);d.stuckAt.copy(d.anchor);d.rideY=0;d.car.root.position.copy(d.anchor)}

test('only what people can get to counts, not the floor behind a wall',()=>{
  const map=room(2.5,boxes),r=look(map,new Vector3(0,0,.4))
  assert.ok(r.size>8 && r.size<21,'size '+r.size)
  assert.ok(r.near({x:0,y:0,z:0}) && !r.near({x:0,y:0,z:-1.4}))
  assert.ok(!r.near({x:0,y:1.9,z:-1}),'nor the top of it')
  // A thing may lie on the table, but nobody drives up there.
  assert.ok(!r.near({x:.9,y:.7,z:.1}) && r.holds({x:.9,y:.7,z:.1}))
  assert.ok(!r.penned && r.heart.z>-.9)
  map.reach=r
  for(let i=0;i<300;i++){
    const p=spawn(new Vector3(0,0,-.6),map,.05,i%2===0,[],i%3?undefined:[new Vector3()])
    assert.ok(!p || p.z>-1,'nothing appears behind the wall')
  }
  assert.ok(new Site(map,.05).open({x:0,y:0,z:1}) && !new Site(map,.05).open({x:0,y:0,z:-2}))
  // The ride itself on the wrong side: the game stays with the people.
  const away=look(map,new Vector3(0,0,-1.6))
  assert.ok(!away.near({x:0,y:0,z:-1.6}) && away.snap(new Vector3(0,0,-1.6)).z>-.9)
})

test('someone who faces a cupboard gets the floor beside them',()=>{
  const map=room(2.5,[[-1,.3,1,.6,2]])
  // Where they stand hasn't been seen.
  for(const {x,z,data} of map.tiles.values())for(let i=0;i<64;i++)if(Math.hypot((x*8+i%8+.5)/20,(z*8+(i>>3)+.5)/20-1.2)<.7)data.fill(NaN,i*9,i*9+9)
  const r=look(map,undefined,new Ray(new Vector3(0,1.5,1.2),new Vector3(0,-.4,-.92)))
  assert.ok(r.size>8,'size '+r.size)
  assert.ok(r.pick(new Vector3(0,1.5,1.2),{ideal:.95}).distanceTo(new Vector3(0,0,1.2))<1.4)
})
test('a tank shoots at whom the phone points at, over a table as well',()=>phone(async p=>{
  await p.start('tanks','tank')
  await p.step(200)
  const {drive:d}=p,rival=p.r.arena.players.find(q=>q.id===1)
  // From above the table the view of the far side goes through it.
  p.eye.set(.95,1.5,1.2)
  let over=0
  for(let i=0;i<60;i++){
    rival.position.set(.95,0,-.75)
    p.gaze.copy(rival.position).x+=.08
    await p.step(1)
    const q=p.r.arena.players.find(q=>q.id===1).position
    if(d.target && d.target.distanceTo(q)<.35)over++
    else if(d.target)assert.ok(d.target.y<.1 || q.distanceTo(p.gaze)>.3,'at the table '+d.target.toArray())
  }
  assert.ok(over>40,over+' of 60')
}))
test('a ride in a pocket gets fetched without a call, right after another trip as well',()=>phone(async p=>{
  const pocket=[[-3,-1.05,3,-.95,1.9],[-.6,-2.5,-.5,-1,1.9],[.5,-2.5,.6,-1,1.9],[-.6,-1.9,.6,-1.8,1.9]]
  p.world=room(2.5,pocket)
  await p.step(60)
  p.start('deathmatch','crawler',{limit:'240'})
  await p.step(60)
  p.drive.rescue.cooldown=8
  put(p,0,-1.4)
  let called=false
  await p.step(60*12,()=>{called||=p.drive.rescue.active})
  assert.ok(called)
  assert.ok(p.me.z>-.9 && Math.hypot(p.me.x-p.eye.x,p.me.z-p.eye.z)<2.7,'next to the player '+p.me.toArray())
  assert.ok(!p.drive.rescue.active)
}))

test('a game starts with the ride next to the player, wherever it was before',()=>phone(async p=>{
  await p.step(60)
  p.start('tron','bike')
  await p.step(60)
  put(p,0,-1.6)
  p.get('switchRide').onclick();p.choose('mode','paint');p.choose('mode','tron');p.choose('limit','60');p.get('startRound').onclick()
  if(p.drive.play.openPopup)p.get('closeRides').onclick()
  let first
  await p.step(90,()=>{if(p.r?.started && !first)first=p.me.clone()})
  assert.ok(first && first.z>-.9 && Math.hypot(first.x-p.eye.x,first.z-p.eye.z)<2.7,'at '+first?.toArray())
}))

test('the helicopter goes where the phone points, or as close as it gets',()=>phone(async p=>{
  await p.step(60)
  p.start('deathmatch','crawler',{limit:'240'})
  p.r.arena.hit=()=>false
  await p.step(90)
  const ride=async(x,z,y=0)=>{
    put(p,1.8,1.8)
    p.gaze.set(x,y,z)
    p.drive.rescue.cooldown=0
    await p.step(3)
    p.get('resetDrive').onclick()
    assert.ok(p.drive.rescue.active)
    let t=0,shown=false
    while(p.drive.rescue.active && t++<700){await p.step(1);shown||=p.drive.pad.root.visible}
    assert.ok(shown && t<60*8,'took '+t/60)
    return p.me
  }
  // Farther than it used to go in a fight.
  let at=await ride(-1.7,-.5)
  assert.ok(Math.hypot(at.x+1.7,at.z+.5)<.12,'at '+at.toArray())
  assert.ok(Math.abs(p.drive.rescue.cooldown-10)<.2)
  // Up at the wall: in front of it.
  at=await ride(.2,-1,1)
  assert.ok(at.z>-.95 && at.z<-.4 && Math.abs(at.x-.2)<.6,'at '+at.toArray())
}))

test('a ring that turns out to be behind a wall moves on',()=>phone(async p=>{
  await p.step(60)
  p.start('trial','crawler')
  await p.step(90)
  const {target}=p.r
  assert.ok(target.visible && target.position.z>-1)
  target.position.set(0,0,-1.7)
  p.r.drift.setScalar(0)
  await p.step(60*8)
  assert.ok(target.visible && target.position.z>-1,'now at '+target.position.toArray())
}))

test('with little floor a game warms up for a moment, but never waits for long',()=>phone(async p=>{
  await p.step(60)
  p.start('deathmatch','crawler')
  await p.step(60)
  const r=p.r
  assert.ok(r.scouting && !r.started && r.elapsed===0)
  // Something to go for in the meantime: a head start.
  const orb=r.boons.orbs.find(o=>o.visible)
  assert.ok(orb && r.boons.orbs.filter(o=>o.visible).length===1)
  put(p,orb.position.x,orb.position.z)
  await p.step(3)
  assert.ok(!orb.visible && r.boons.has(0,1,.5))
  await p.step(60*6)
  assert.ok(!r.scouting && r.started)
},{boxes:[[-3,-3,-.5,3,1.9],[.5,-3,3,3,1.9],[-3,-3,3,-.2,1.9]],half:1.6}))

test('nobody jumps off the plane into a wall, and the plane flies where there is floor',()=>{
  const map=room(2.5,boxes),r=new Round(),me=new Vector3(0,0,.4)
  map.reach=look(map,me)
  r.start('royale','robot',240,1)
  for(let t=0;t<4000 && r.royale.stage==='setup';t+=16)r.update(t,me,me,map,.05)
  const y=r.royale,site=new Site(map,.05)
  assert.equal(y.stage,'plane')
  assert.ok(y.spots.every(p=>p.z>-1))
  assert.ok(y.loot.every(l=>!l.o.visible || l.o.position.z>-1))
  const seat=y.seat
  y.seat=()=>new Vector3(0,1,-1.6)
  assert.ok(!y.jump(0,r.elapsed,site))
  y.seat=()=>new Vector3(0,1,0)
  assert.ok(y.jump(0,r.elapsed,site))
  y.seat=seat
})

test('a guest inside a wall of the host is noticed, one in the open is not',()=>{
  const map=room(2.5,boxes),r=new Round(),me=new Vector3(0,0,.4),still={velocity:new Vector3(),boost:false,descending:false}
  map.reach=look(map,me)
  r.start('race','crawler',240)
  const guest={id:1,ride:'crawler',yaw:0,position:new Vector3(.3,0,-.5),motion:still}
  let t=0
  const run=s=>{for(let e=t+s*1000;t<e;t+=16)r.update(t,me,me,map,.05,still,[guest])}
  run(4)
  assert.equal(r.adrift,0)
  guest.position.z=-1.5
  run(4)
  assert.equal(r.adrift,2)
  guest.position.z=-.5
  run(1)
  assert.equal(r.adrift,0)
})

test('a flag that dropped behind a wall is brought back, and a whole pitch moves over',()=>{
  const map=room(2.5,boxes),r=new Round(),me=new Vector3(0,0,1),still=()=>({velocity:new Vector3(),boost:false,descending:false})
  map.reach=look(map,me)
  r.start('flag','robot',240)
  const others=[1,2].map(id=>({id,ride:'robot',yaw:0,position:new Vector3(id-1.5,0,1.6),motion:still()}))
  let t=0
  const run=(s,each)=>{for(const e=t+s*1000;t<e;t+=20){r.update(t,me,me,map,.05,still(),others);each?.()}}
  run(1)
  const {field,ferry}=r,flag=field.flags[1]
  assert.ok(field.placed)
  field.dropped|=2;field.returnAt[1]=60
  flag.position.set(.4,0,-1.7)
  let flew=0,taken=false
  run(8,()=>{flew=Math.max(flew,ferry.pieces.filter(o=>o.visible).length);taken||=field.owners[1]>=0})
  assert.ok(flew===1 && !taken)
  assert.ok(map.reach.near(flag.position) && field.dropped&2,'back in the open, still up for grabs')
  assert.ok(!ferry.pieces.some(o=>o.visible),'and the drone is gone')
  // Everybody sees it.
  flag.position.set(.4,0,-1.7)
  run(3)
  const d=Int16Array.from(r.snapshot(false,false)),guest=new Round()
  assert.ok(validRound(d))
  guest.start('flag','robot',240)
  guest.present(d)
  assert.ok(guest.ferry.pieces.some(o=>o.visible))
  run(5)
  // The far base turns out to be behind the wall.
  field.score[0]=2
  const base=field.bases[0]
  base.position.set(0,0,-1.8);field.flags[0].position.copy(base.position)
  run(3.2)
  let far=0,last=base.position.clone()
  run(7,()=>{far=Math.max(far,last.distanceTo(base.position));last.copy(base.position)})
  assert.ok(field.bases.every(b=>map.reach.near(b.position,.25)) && far<.1,'it flies over, step '+far)
  assert.ok(field.flags[0].position.distanceTo(base.position)<.01 || field.owners[0]>=0)
  assert.equal(field.score[0],2)
})

test('a wall one column thick stops the walk wherever it stands',()=>{
  for(const w of [.05,.1])for(let o=0;o<4;o++){
    const x=.5+o*.05,g=room(2.6,[[x,-3,x+w,3,2]]),r=new Reach()
    for(let i=0;i<300 && !r.ready;i++)r.update(.02,g,{origin:new Vector3(-.5,1.45,.9),direction:new Vector3(0,-.8,-.4).normalize()},undefined,'crawler')
    assert.ok(r.near({x:-.5,y:0,z:0}))
    assert.ok(!r.near({x:1.5,y:0,z:0},.2),'leaked at '+x.toFixed(2)+' width '+w)
  }
})

test('a ride that hugs a wall is not cut off',()=>{
  const g=room(2.6,[[1.25,-3,1.4,3,2]]),r=new Reach()
  for(const x of [1.05,1.1,1.12,1.15,1.17]){
    r.reset()
    for(let i=0;i<300 && !r.ready;i++)r.update(.02,g,{origin:new Vector3(-.5,1.45,.9),direction:new Vector3(0,-.8,-.4).normalize()},new Vector3(x,0,.42),'crawler')
    assert.ok(!r.penned && !r.apart,'penned at '+x)
  }
  // On the other side it is.
  r.reset()
  for(let i=0;i<300 && !r.ready;i++)r.update(.02,g,{origin:new Vector3(-.5,1.45,.9),direction:new Vector3(0,-.8,-.4).normalize()},new Vector3(1.8,0,.42),'crawler')
  assert.ok(r.apart)
})

test('bugs that are far out dig themselves to a new way in',()=>{
  const g=room(2.6,[]),round=new Round(),{siege}=round
  round.configure?.('siege','robot',60)
  siege.reset?.()
  const base=new Vector3(),players=[{id:0,position:new Vector3(0,0,1),motion:undefined}]
  let t=0
  const run=s=>{for(let i=0;i<s*30;i++)siege.update(t+=1/30,1/30,players,base,g,.05)}
  run(3)
  assert.ok(siege.portals[0].visible)
  run(24)
  assert.ok(siege.creeps.some(o=>o.visible))
  const gate=siege.portals[0],bug=siege.creeps.find(o=>o.visible)
  // As if a wall had cut it off from the crystal.
  bug.position.set(9,0,9)
  siege.shift(gate,t)
  assert.ok(gate.visible)
  run(.4)
  assert.ok(bug.position.y<-.05,'sinks into the ground')
  run(.5)
  assert.ok(siege.portals.some(o=>o.visible && o.position.distanceTo(bug.position)<.4),'comes out of a portal')
})

test('all of what lies behind a wall counts as a detour, not only the part next to it',()=>{
  // A corridor along x < -.7 that a scan connects around the far end alone.
  const half=2.8,map=room(half,[[-.85,-2.2,-.7,2.8,2]]),reach=map.reach??=new Reach()
  const ray={origin:new Vector3(.3,1.45,1),direction:new Vector3(0,-.8,-.6).normalize()}
  for(let i=0;i<400 && !reach.ready;i++)reach.update(.02,map,ray,undefined,'robot')
  assert.ok(reach.ready && reach.size>15)
  for(const z of [2,1,0])assert.ok(reach.roundabout(new Vector3(-1.4,0,z)),'behind the wall at '+z)
  for(const [x,z] of [[.3,-2],[1.5,2],[.2,1],[-.3,-1.5]])assert.ok(!reach.roundabout(new Vector3(x,0,z)),'in the open at '+[x,z])
  assert.ok(!reach.sees(map,new Vector3(-1.4,0,1)) && reach.sees(map,new Vector3(1,0,-1)))
  // A ride that got there doesn't take the game along.
  const at=reach.middle(new Vector3(-1.4,0,1))
  assert.ok(at.x>-.5,'goes on at '+at.x)
})

test('a lift never brings a ride back to where it got stuck',()=>phone(async p=>{
  await p.step(60)
  p.start('deathmatch','robot')
  await p.step(120)
  const d=p.drive,from=d.anchor.clone()
  // The phone looks at the ride the whole time.
  p.gaze.copy(from)
  p.get('resetDrive').onclick()
  assert.ok(d.rescue.active)
  for(let i=0;i<900 && d.rescue.active;i++)await p.step(1,()=>p.gaze.copy(d.anchor))
  assert.ok(!d.rescue.active && d.anchor.distanceTo(from)>.3,'moved '+d.anchor.distanceTo(from))
}))
