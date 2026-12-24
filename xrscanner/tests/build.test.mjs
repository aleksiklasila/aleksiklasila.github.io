import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Pilot} from './pilot.mjs'
import {room} from './room.mjs'
import {virtualTime} from './virtual.mjs'
import {Builder,parts,remove} from '../src/builder.ts'
import {Solids} from '../src/solids.ts'
import {toolAt} from '../src/finds.ts'

async function phone(run,options={boxes:[],half:3}){
  const time=virtualTime(),before=Math.random
  let s=5
  Math.random=()=>(s=s*16807%2147483647)/2147483647
  try{
    const p=new Pilot(options)
    p.step=async(n,each)=>{while(n--){
      p.time+=1/60
      p.matrix.lookAt(p.eye,p.gaze,new Vector3(0,1,0)).setPosition(p.eye)
      p.drive.frame(p.time*1000,{transform:{matrix:p.matrix.elements},tracked:true},p.world,.05)
      await time.run(1000/60)
      each?.()
    }}
    p.put=(x,z,yaw=0)=>{
      const d=p.drive,y=p.world.height(x,z,-1,.1)??0
      d.anchor.set(x,y,z);d.supported.copy(d.anchor);d.stuckAt.copy(d.anchor);d.rideY=y;d.yaw=yaw;d.airborne=false
      d.car.root.position.copy(d.anchor);d.explored.reset();d.chassis.stop()
    }
    await run(p)
  }finally{Math.random=before;time.restore()}
}
// Bumps of a few centimetres and holes, like a rug in a real scan.
function rough(map,bump){
  for(const t of map.tiles.values())for(let i=0;i<64;i++){
    const x=t.x*8+i%8,z=t.z*8+(i>>3)
    t.data[i*9]=(x*7+z*13)%11===0?NaN:bump*(.6*Math.sin(x*1.1)+.6*Math.sin(z*1.7+x*.3)+.5*Math.sin(x*5.3+z*3.1))
  }
  return map
}
const at=(x,y,z)=>new Vector3(x,y,z),eye=at(0,1.5,1.4)

test('a ramp takes every ride up and off, on rough ground and at an angle',()=>phone(async p=>{
  rough(p.world,.022)
  await p.step(30)
  const b=p.drive.play.builder,play=p.drive.play
  play.piece=0;b.kind=0
  b.plan=b.look(at(0,0,0),eye,undefined,p.world,.05)
  assert.ok(b.plan.ok && b.place())
  play.piece=-1
  for(const ride of ['crawler','bike','robot','tank'])for(const [off,angle] of [[-.08,.1],[0,0],[.08,-.18]]){
    p.drive.select(ride)
    p.put(off+1.1*Math.sin(angle),1.1,angle)
    await p.step(4)
    if(ride==='robot' || ride==='tank')p.hold('move',true,-Math.sin(angle),-Math.cos(angle))
    else p.hold('gas',true)
    let high=0,flew=false,sunk=0
    await p.step(150,()=>{
      const q=p.me,{airborne,solids}=p.drive
      flew||=airborne;high=Math.max(high,q.y)
      const deck=solids.height(q.x,q.z,-1,1,Infinity)
      if(!airborne && deck!==undefined)sunk=Math.max(sunk,deck-q.y)
    })
    for(const k of ['move','gas'])p.hold(k,false)
    assert.ok(flew && high>.3,`${ride} ${off} ${angle} got ${high.toFixed(2)} m up`)
    assert.ok(sunk<.02,`${ride} sinks ${(sunk*100).toFixed(1)} cm into the deck`)
  }
}))

test('a ramp, two blocks and a bridge line up into a road',()=>phone(async p=>{
  await p.step(30)
  const b=new Builder(),{world}=p,s=new Solids()
  world.solids=s
  const put=(name,aim)=>{
    b.kind=parts.findIndex(q=>q.name===name)
    const plan=b.look(aim,eye,undefined,world,.05)
    assert.ok(plan.ok,name+': '+plan.why)
    b.plan=plan
    b.place()
    s.set(b.solids())
    return b.items.at(-1).o
  }
  const block=put('Block',at(0,0,.3)),h=parts[1].h
  // A sloppy aim is close enough.
  const ramp=put('Ramp',at(.04,0,.3+.15+.27+.06))
  assert.ok(Math.abs(ramp.position.x-block.position.x)<.002 && Math.abs(ramp.position.z-block.position.z-.42)<.002)
  assert.ok(Math.abs(Math.sin(ramp.rotation.y-block.rotation.y))<1e-6)
  const bridge=put('Bridge',at(0,h,.2))
  assert.ok(Math.abs(bridge.position.y-h)<.002 && Math.abs(bridge.position.x-block.position.x)<.03,'rests on the block')
  assert.ok(bridge.position.z<block.position.z-.1,'and reaches out over the edge')
  // Nothing goes where something is.
  b.kind=1
  const inside=b.look(at(0,0,.3),eye,undefined,world,.05)
  assert.ok(!inside.ok || inside.at.distanceTo(block.position)>.2)
  // Up the ramp, over the block and onto the bridge.
  p.drive.play.builder.items=b.items
  p.drive.select('crawler')
  p.put(0,1.35)
  let up=0
  p.hold('gas',true)
  await p.step(110,()=>{if(p.me.z<block.position.z && p.me.y>h-.03)up++})
  p.hold('gas',false)
  assert.ok(up>5,'on top for '+up+' frames')
  b.kind=remove
  const gone=b.look(ramp.position.clone(),eye,undefined,world,.05)
  assert.equal(gone.item.o,ramp)
  b.plan=gone
  b.place()
  assert.equal(b.items.length,2)
}))

test('the second hand holds the rope or a piece, and nothing else shows up on the screen',()=>phone(async p=>{
  const {play}=p.drive,b=play.builder,hand=()=>play.second?.label
  const next=async()=>{p.hold('second',true);await p.step(22);p.hold('second',false);await p.step(3)}
  p.gaze.set(.2,0,-.2)
  await p.step(60)
  p.put(-1,.8)
  await p.step(3)
  assert.equal(hand(),'Slam')
  assert.ok(p.get('shoot').hidden && !b.plan)
  // A finger that stays there takes the next thing.
  await next()
  assert.equal(hand(),'Ramp')
  await next()
  assert.equal(hand(),'Block')
  assert.ok(b.plan?.ok)
  p.tap('trap')
  await p.step(3)
  assert.equal(b.items.length,1)
  assert.ok(Math.hypot(b.items[0].o.position.x-.2,b.items[0].o.position.z+.2)<.05)
  assert.ok(p.drive.solids.size===1)
  for(let i=0;i<5;i++)await next()
  assert.equal(hand(),'Slam')
  assert.ok(!b.plan && b.items.length===1)
  // A game clears the floor.
  p.start('trial','crawler')
  await p.step(3)
  assert.ok(!b.items.length && hand()==='Slam')
}))

test('in a fight tools and guns lie around, and driving over one takes it into its hand',()=>phone(async p=>{
  await p.step(30)
  p.start('deathmatch','robot',{limit:'240'})
  p.r.arena.hit=()=>false
  p.think=()=>({});p.steer=()=>{}
  await p.step(200)
  const {r}=p,{arsenal}=r,{play}=p.drive,lying=()=>r.royale.loot.filter(l=>l.o.visible)
  assert.ok(lying().length>=3,lying().length+' things')
  assert.equal(play.second.label,'Turret')
  assert.equal(play.line.label,'Rope')
  const take=async kind=>{
    const l=r.royale.loot[0]
    for(const o of r.royale.loot)o.o.visible=false
    l.o.userData.variant=kind;l.o.position.set(.6,0,.4);l.o.visible=true
    p.put(.6,.4)
    await p.step(4)
    assert.ok(!l.o.visible || l.kind!==kind,'taken')
  }
  await take(toolAt+1)
  assert.equal(play.second.label,'Missile')
  await take(toolAt)
  assert.equal(play.second.label,'Turret')
  p.tap('grenade')
  await p.step(3)
  assert.ok(arsenal.turrets[0].visible)
  assert.ok(play.second.wait>20,'takes a while until the next one')
  await take(toolAt+2)
  assert.equal(play.second.label,'Ramp')
  await take(6)
  assert.equal(arsenal.gun(0),6)
  assert.equal(play.second.label,'Ramp','the other hand keeps what it has')
}))

test('one stick: a short tap on its middle jumps, a drag steers, and in the air it does the tricks',()=>phone(async p=>{
  await p.step(60)
  const {drive}=p,b=p.button('move'),at=(x,y)=>({pointerId:91,clientX:55+x,clientY:55+y,preventDefault(){}})
  for(const ride of ['crawler','robot','bike']){
    drive.select(ride)
    p.put(0,.8)
    await p.step(5)
    // Not quite still, as thumbs are.
    b.onpointerdown(at(4,-3));await p.step(5);b.onpointermove(at(8,0));await p.step(4)
    assert.ok(!drive.airborne)
    b.onpointerup({pointerId:91,type:'pointerup'})
    assert.ok(drive.airborne,ride+' jumps')
    await p.step(90)
    assert.ok(!drive.airborne)
    // Held for longer, or dragged, it is no jump.
    b.onpointerdown(at(0,0));await p.step(30);b.onpointerup({pointerId:91,type:'pointerup'})
    assert.ok(!drive.airborne,ride+' held')
    b.onpointerdown(at(0,0));await p.step(4);b.onpointermove(at(30,0));await p.step(4);b.onpointerup({pointerId:91,type:'pointerup'})
    assert.ok(!drive.airborne,ride+' dragged')
  }
  // Steering.
  drive.select('crawler');p.put(0,.8);await p.step(5)
  const yaw=drive.yaw
  b.onpointerdown(at(0,0));b.onpointermove(at(32,0));p.hold('gas',true)
  await p.step(40)
  assert.ok(drive.yaw<yaw-.3,'to the right')
  // The turn from the ground doesn't roll it, moving the finger does.
  p.tap('jump')
  await p.step(8)
  assert.ok(drive.airborne && drive.spin.length()<.5,'spin '+drive.spin.length())
  b.onpointermove(at(0,-34))
  await p.step(6)
  assert.ok(Math.abs(drive.spin.x)>1,'flips '+drive.spin.x)
}))

test('the shield of a tank keeps hits off for a while and has to charge again',()=>phone(async p=>{
  await p.step(30)
  p.start('tanks','tank',{limit:'240'})
  p.think=()=>({});p.steer=()=>{}
  await p.step(150)
  const {r}=p,{play}=p.drive
  assert.equal(play.line.label,'Shield')
  assert.ok(p.tap('power'))
  await p.step(3)
  assert.ok(r.boons.auras[0].visible)
  for(let i=0;i<4;i++)assert.ok(!r.arena.hit(1,0,false))
  assert.ok(play.line.wait>13 && !p.tap('power'))
  await p.step(270)
  assert.ok(!r.boons.has(0,0,r.elapsed))
  await p.step(60*10)
  assert.ok(play.line.wait<=0)
}))

test('a car slams down on whoever is close, and a missile finds its way',()=>phone(async p=>{
  await p.step(30)
  p.start('deathmatch','crawler',{limit:'240'})
  p.think=()=>({});p.steer=()=>{}
  // Nothing else to pick up.
  p.r.finds.update=()=>undefined
  const {drive}=p,{play}=drive,by=[],{hit}=p.r.arena
  p.r.arena.hit=(a,b)=>{if(!a)by.push(b);return false}
  await p.step(260)
  const near=drive.anchor.clone().add(new Vector3(.3,0,0))
  assert.equal(play.second.label,'Slam')
  drive.play.bots.poses().forEach(b=>b.pose.position.copy(near))
  assert.ok(p.tap('power') && drive.airborne)
  for(let i=0;i<120 && drive.airborne;i++){drive.play.bots.poses().forEach(b=>b.pose.position.copy(near));await p.step(1)}
  await p.step(2)
  assert.ok(by.length>0,'someone fell over')
  assert.ok(play.second.wait>4)
  // Picked up, used once, and the slam is back.
  p.r.arsenal.piece[0]=1;p.r.arsenal.ready[0]=0
  await p.step(2)
  assert.equal(play.second.label,'Missile')
  by.length=0
  p.tap('grenade')
  await p.step(2)
  assert.equal(play.second.label,'Slam')
  const s=p.r.arsenal.shots.find(s=>s.o.visible && s.kind==='rocket')
  assert.ok(s && s.prey>0)
  for(let i=0;i<260 && !by.length;i++)await p.step(1)
  assert.ok(by.length,'it got someone')
  p.r.arena.hit=hit
}))

test('a ghost leaves a gap in its light trail and nothing touches it',()=>phone(async p=>{
  await p.step(30)
  p.start('tron','bike')
  p.think=()=>({});p.steer=()=>{}
  await p.step(170)
  const {drive}=p,{play}=drive,track=()=>p.r.trails.get(0)
  assert.equal(play.second.label,'Ghost')
  assert.ok(p.tap('power'))
  await p.step(20)
  assert.ok(track().some(s=>s.gone))
  assert.ok(!p.r.arena.hit(1,0,false))
  await p.step(120)
  assert.ok(!track().at(-1)?.gone && play.second.wait>5)
}))

test('a train turns around: its last wagon becomes the engine, on the same track',()=>phone(async p=>{
  await p.step(30)
  p.start('train','train',{limit:'240'})
  p.think=()=>({});p.steer=()=>{}
  await p.step(230)
  const {drive}=p,{play}=drive,w=p.r.railway
  w.cars[0]=4
  // Bent, so that the ends don't simply point away from each other.
  p.hold('move',true,1,0)
  await p.step(100)
  assert.equal(w.train(0).length,4)
  const head=p.me.clone(),before=w.train(0).map(c=>({...c})),end=before.at(-1)
  assert.equal(play.second.label,'Turn around')
  assert.ok(p.tap('power'))
  assert.ok(Math.hypot(p.me.x-end.x,p.me.z-end.z)<.02)
  await p.step(1)
  const after=w.train(0),off=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
  assert.equal(after.length,4)
  assert.ok(off(after[3],head)<.05,'the engine is the last wagon now')
  for(let i=0;i<3;i++)assert.ok(off(after[i],before[2-i])<.09,'wagon '+i+' stays about where it was')
  await p.step(20)
  assert.ok(!p.r.arena.stunned(0) && drive.chassis.velocity.length()>.2)
  assert.ok(play.second.wait>9 && !p.tap('power'))
}))

test('the rope charges like every other ability, but only once it held on to something',()=>phone(async p=>{
  await p.step(30)
  const {drive}=p,{play}=drive
  play.ride=drive.chassis.kind='robot'
  p.start('deathmatch','robot',{limit:'240'})
  p.think=()=>({});p.steer=()=>{}
  await p.step(260)
  p.r.arena.hit=()=>false
  assert.equal(play.line.label,'Rope')
  // Up at the sky: nothing there, nothing spent.
  assert.ok(p.tap('power'))
  await p.step(40)
  assert.ok(!(play.line.wait>0))
  p.gaze.copy(p.me).add(new Vector3(0,0,-.8))
  await p.step(5)
  assert.ok(p.tap('power') && drive.rope.active)
  for(let i=0;i<300 && drive.rope.active;i++){await p.step(1)}
  await p.step(1)
  assert.equal(play.line.label,'Rope')
  assert.ok(play.line.wait>8 && play.line.of===10)
}))

test('the sign at the top says what is wrong, and nothing when all is well',()=>phone(async p=>{
  await p.step(30)
  const {drive}=p,{play}=drive
  assert.deepEqual(play.news([]).map(n=>n.kind),['ok'])
  assert.equal(play.news([{kind:'scan',text:'x'}])[0].kind,'scan')
  p.start('deathmatch','robot')
  await p.step(60)
  assert.equal(drive.shown,'ok')
  let stuck=3
  Object.defineProperty(drive,'stuckFor',{get:()=>stuck,set(){}})
  drive.report()
  assert.equal(drive.shown,'ok','not for a moment only')
  await p.step(60)
  assert.equal(drive.shown,'lift')
  p.get('driveStatus').onclick()
  assert.match(p.get('driveHint').textContent,/helicopter/)
  stuck=0
  await p.step(90)
  assert.equal(drive.shown,'ok')
  assert.ok(p.get('driveNote').hidden,'the note goes when it is over')
}))

test('every game has a line about it, and every button a word on what it does',async()=>{
  const {goals,hints,does,what}=await import('../src/help.ts'),{modes}=await import('../src/round.ts')
  for(const m of ['free',...modes]){
    assert.ok(goals[m]?.length>10 && goals[m].length<75,m)
    assert.ok((hints[m]??[]).length<3)
  }
  for(const [k,v] of Object.entries(does))assert.ok(v.length<50,k)
  assert.ok(what('Blaster','siege') && what('Hammer','rally'))
})

test('jumps and landings show on the floor unless one turns that off, a slam always does, on the phones of others too',()=>phone(async p=>{
  const {Avatar}=await import('../src/avatar.ts')
  await p.step(30)
  const {drive}=p,{juice,play}=drive,heard=[],rings=[]
  for(const [mode,ride] of [['deathmatch','robot'],['deathmatch','crawler'],['race','bike']]){
    p.start(mode,ride,{limit:'240'})
    p.think=()=>({});p.steer=()=>{}
    p.r.finds.update=()=>undefined
    p.r.arena.hit=()=>false
    await p.step(260)
    play.bots?.bots.forEach(b=>b.powerAt=1e12)
    const {ring}=juice.fx,sound=juice.sound.play
    juice.sound.play=n=>{heard.push(n)}
    juice.fx.ring=(...a)=>{rings.push(a)}
    for(const show of [true,false]){
      if(juice.tastes.on('landing')!==show)p.lists['[data-taste]'].find(b=>b.dataset.taste==='landing').onclick()
      heard.length=rings.length=0
      drive.hopUp()
      assert.ok(heard.join()==='jump' && !rings.length)
      assert.ok(drive.airborne)
      for(let i=0;i<200 && drive.airborne;i++)await p.step(1)
      assert.ok(!drive.airborne)
      const landings=rings.filter(r=>r[4]==='landing').length
      assert.ok(!heard.some(n=>n==='heavy') && landings===1 && (mode==='race' || rings.length===1),ride+' '+heard)
      // What is asked for and what shows are two things.
      juice.fx.clear();ring.apply(juice.fx,[new Vector3(),0xffffff,.3,.3,'landing'])
      assert.equal(juice.fx.idle,!show)
      juice.fx.clear()
      await p.step(20)
    }
    p.lists['[data-taste]'].find(b=>b.dataset.taste==='landing').onclick()
    if(ride==='crawler'){
      drive.special()
      for(let i=0;i<200 && drive.airborne;i++)await p.step(1)
      assert.ok(heard.includes('heavy'))
    }
    juice.fx.ring=ring;juice.sound.play=sound
  }
  // Changing rides in the middle of a slam leaves the slam behind.
  play.stop()
  drive.select('crawler')
  await p.step(60)
  drive.special()
  await p.step(3)
  assert.ok(drive.airborne && drive.slamming)
  drive.select('robot')
  assert.ok(!drive.slamming)
  const {play:sound}=juice.sound
  heard.length=0
  juice.sound.play=n=>{heard.push(n)}
  await p.step(60)
  drive.hopUp()
  assert.ok(drive.airborne)
  for(let i=0;i<200 && drive.airborne;i++)await p.step(1)
  assert.deepEqual(heard,['jump','land'])
  juice.sound.play=sound
  // Someone else's crawler: the same fall, with and without meaning it.
  for(const slam of [false,true]){
    const a=new Avatar(1);let thuds=0
    a.slam=()=>thuds++
    const pose=(y,airborne)=>({ride:'crawler',position:new Vector3(0,y,0),yaw:0,pitch:0,roll:0,pivot:drive.car.pivot.quaternion.clone(),airborne,motion:{velocity:new Vector3(),boost:false,descending:airborne,slam:slam && airborne}})
    for(const y of [.5,.4,.3,.2,.1])a.show(pose(y,true),1/60,-1,false,0)
    for(let i=0;i<5;i++)a.show(pose(0,false),1/60,-1,false,0)
    assert.equal(thuds,Number(slam))
  }
}))

test('the settings change how long an ability takes, and the button counts it down unless one turns that off',()=>phone(async p=>{
  await p.step(30)
  const {drive}=p,{play}=drive,pick=(key,v)=>p.lists['[data-'+key+']'].find(b=>b.dataset[key]===v)
  p.start('deathmatch','crawler',{limit:'240'})
  p.think=()=>({});p.steer=()=>{}
  p.r.arena.hit=()=>false
  // Nothing to pick up instead.
  p.r.finds.update=()=>undefined
  await p.step(260)
  p.get('driveSettings').onclick()
  assert.equal(pick('charge','0')['aria-pressed'],'true')
  pick('charge','1').onclick();pick('lift','1').onclick()
  assert.equal(pick('charge','1')['aria-pressed'],'true')
  p.get('closeDriveMenu').onclick()
  await p.step(3)
  assert.ok(p.tap('power'))
  await p.step(3)
  assert.equal(play.second.of,3)
  assert.equal(p.get('second').dataset.left,'3')
  pick('taste','timers').onclick()
  await p.step(2)
  assert.equal(p.get('second').dataset.left,'')
  pick('taste','timers').onclick()
  await p.step(60)
  assert.equal(p.get('second').dataset.left,'2')
  await p.step(140)
  assert.equal(p.get('second').dataset.left,'')
  assert.ok(!(play.second.wait>0) && p.tap('power'),'again after three seconds')
  assert.equal(play.awaits,5)
}))
