import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Pilot} from './pilot.mjs'
import {room} from './room.mjs'
import {virtualTime} from './virtual.mjs'
import {Builder,parts,remove} from '../src/builder.ts'
import {Solids} from '../src/solids.ts'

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
  play.assemble('trap')
  b.plan=b.look(at(0,0,0),eye,undefined,p.world,.05)
  assert.ok(b.plan.ok && b.place())
  play.assemble('pass')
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

test('Build opens the pieces, Place puts them where the phone points, Done puts the tools away',()=>phone(async p=>{
  const {play}=p.drive,text=id=>p.get(id+'Label').textContent,b=play.builder
  p.gaze.set(.2,0,-.2)
  await p.step(60)
  p.put(-1,.8)
  await p.step(3)
  assert.equal(text('trap'),'Build')
  assert.ok(p.get('grenade').hidden && p.get('passBall').hidden && p.get('cards').hidden)
  p.tap('trap')
  await p.step(5)
  assert.ok(!p.get('cards').hidden && p.get('card1Name').textContent==='Block')
  assert.ok(b.plan?.ok && text('trap')==='Place' && text('passBall')==='Done')
  p.get('card1').onclick()
  await p.step(3)
  assert.equal(b.kind,1)
  const yaw=b.plan.yaw
  p.tap('grenade')
  await p.step(3)
  assert.ok(Math.abs(b.plan.yaw-yaw-Math.PI/4)<1e-6)
  p.tap('trap')
  await p.step(3)
  assert.equal(b.items.length,1)
  assert.ok(Math.hypot(b.items[0].o.position.x-.2,b.items[0].o.position.z+.2)<.05)
  assert.ok(p.drive.solids.size===1)
  p.tap('pass')
  await p.step(3)
  assert.ok(p.get('cards').hidden && !b.plan && text('passBall')==='Clear')
  p.tap('pass')
  await p.step(3)
  assert.equal(b.items.length,0)
  // A game clears the floor.
  p.tap('trap');await p.step(3);p.tap('trap');await p.step(3)
  assert.equal(b.items.length,1)
  p.start('trial','crawler')
  await p.step(3)
  assert.ok(!b.items.length && !play.building && p.get('cards').hidden)
}))

test('in a fight a tap builds at once and holding offers the rest',()=>phone(async p=>{
  await p.step(30)
  p.start('deathmatch','robot',{limit:'240'})
  p.r.arena.hit=()=>false
  await p.step(60)
  const a=p.r.arsenal
  assert.equal(p.get('grenadeLabel').textContent,'Turret')
  p.tap('grenade')
  await p.step(2)
  assert.ok(a.turrets[0].visible && p.get('cards').hidden)
  a.ready[0]=0
  await p.step(2)
  p.hold('grenade',true)
  await p.step(30)
  assert.ok(!p.get('cards').hidden && !a.ramps[0].visible)
  p.hold('grenade',false)
  p.get('card2').onclick()
  await p.step(3)
  assert.ok(a.ramps[0].visible && p.get('cards').hidden)
  assert.equal(p.get('grenadeLabel').textContent,'Ramp')
}))
