import test from 'node:test'
import assert from 'node:assert/strict'
import {Object3D,Quaternion,Ray,Scene,Vector3} from 'three'
import {Ground,scale,stride,tileLength} from '../src/ground.ts'
import {Solids} from '../src/solids.ts'
import {Trails} from '../src/trails.ts'
import {Turf} from '../src/turf.ts'
import {rideNames,rides} from '../src/chassis.ts'
import {decodePose,encodePose} from '../src/poses.ts'
import {identity,project} from '../src/alignment.ts'
import {terrain} from '../src/terrain.ts'
import {Chassis} from '../src/chassis.ts'
import {Round,garage,header,modes,validRound} from '../src/round.ts'
import {Arsenal} from '../src/arsenal.ts'
import {Nav} from '../src/nav.ts'
import {Rope} from '../src/rope.ts'
import {Multiplayer} from '../src/multiplayer.ts'
import {Bots} from '../src/bots.ts'
import {dares,trickName} from '../src/stunts.ts'
import {pack,toy,unpack} from '../src/toys.ts'

// Measured columns: a floor, and boxes [x0, z0, x1, z1, top] standing on it.
function room(boxes=[],half=3){
  const g=new Ground(),n=Math.ceil(half*scale/8),tiles=[]
  for(let v=-n;v<n;v++)for(let u=-n;u<n;u++){
    tiles.push(u,v)
    for(let i=0;i<64;i++){
      const x=(u*8+i%8+.5)/scale,z=(v*8+(i>>3)+.5)/scale
      const inside=(a,b)=>boxes.find(o=>a>o[0] && a<o[2] && b>o[1] && b<o[3])
      const box=inside(x,z),c=[box?box[4]:0,NaN,NaN,NaN,0,0,0,0,0]
      const step=1/scale
      for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])if(!box && inside(x+dx*step,z+dz*step)){
        c[2]=0;c[3]=inside(x+dx*step,z+dz*step)[4];c[4]=x+dx*step/2;c[5]=z+dz*step/2;c[6]=-dx;c[7]=-dz
      }
      tiles.push(...c)
    }
  }
  assert.equal(tiles.length%(tileLength+2),0)
  assert.equal(stride,9)
  g.apply({tiles:new Float32Array(tiles),removed:[]})
  return g
}
const still=(extra={})=>({velocity:new Vector3(),boost:false,descending:false,...extra})
const slab=(o={})=>({x:0,y:0,z:0,yaw:0,w:.12,d:.12,h:.05,...o})

test('built pieces carry, block and hide the floor below them, and leave the scan alone',()=>{
  const g=room(),s=new Solids(),before=[...g.near(0,0,.5)].map(t=>t.data.slice())
  s.set([slab({y:.05}),slab(),slab({x:1,h:.13,d:.19,w:.13,slope:true})])
  g.solids=s
  // Stacked in any order, whichever level the ride came from.
  assert.ok(Math.abs(g.height(0,0,-.1,.2,0)-.1)<1e-6)
  assert.equal(g.height(.2,0,-.1,.2,0),0)
  // The ramp rises toward local -Z.
  assert.ok(g.height(1,.15,-.1,.2,0)<.03 && g.height(1,-.15,-.1,.2,0)>.1)
  assert.ok(s.ramp(1,g.height(1,-.15,-.1,.2),-.15).rise>.8)
  const down=new Ray(new Vector3(0,1,0),new Vector3(0,-1,0)),flat=new Ray(new Vector3(-1,.06,0),new Vector3(1,0,0))
  assert.ok(Math.abs(terrain(down,g,.02,2).y-.1)<1e-6)
  assert.ok(Math.abs(terrain(flat,g,.02,2,0).x+.12)<1e-6)
  assert.equal(terrain(flat,g,.02,2),undefined,'sides are not ground')
  s.set([slab({h:.4})])
  const c=new Chassis(),p=new Vector3(0,0,.6)
  c.velocity.set(0,0,-1)
  for(let i=0;i<60;i++)c.move(p,0,0,0,0,.016,g)
  assert.ok(p.z>.2 && p.z<.4,'stopped at '+p.z)
  s.set([])
  assert.deepEqual([...g.near(0,0,.5)].map(t=>t.data),before)
  // Turned and moved with the frame of a guest.
  s.set([slab({x:1})],{x:0,y:.5,z:0,yaw:Math.PI/2})
  assert.ok(Math.abs(g.height(0,-1,.4,.7)-.55)<1e-6)
})

test('a piece keeps its heading and state in one word',()=>{
  for(const yaw of [-3.1,-1,0,2.2])for(const variant of [0,1,8,28,45]){
    const a=toy(new Object3D()),b=toy(new Object3D())
    a.rotation.y=yaw;a.userData.variant=variant
    const word=pack(a)
    assert.ok(word>=0 && word<=32767)
    unpack(b,word)
    assert.equal(b.userData.variant,variant)
    assert.ok(Math.abs(b.rotation.y-yaw)<.011)
  }
})

test('the rope pulls either ride onto a tabletop and lets go by itself',()=>{
  const g=room([[-.4,-1.4,.4,-.7,.42]]),r=new Rope(),p=new Vector3(0,0,0),v=new Vector3()
  assert.ok(r.shoot(p,0,new Vector3(0,.42,-.8),g,.02))
  let vy=0,peak=0
  for(let i=0;i<200 && (r.active || i<3);i++){
    const pull=r.update(.016,p,v,vy)
    if(pull)vy=pull.vertical
    vy-=9.81*.016
    p.addScaledVector(v,.016);p.y=Math.max(0,p.y+vy*.016)
    peak=Math.max(peak,p.y)
  }
  assert.ok(!r.active && vy>1,'a last tug over the edge')
  assert.ok(p.y>.12 && p.z<-.4)
  assert.equal(r.shoot(p,0,undefined,g,.02),false,'recharges')
  assert.equal(new Rope().shoot(new Vector3(0,0,2),Math.PI,undefined,g,.02),false,'nothing to hold on to')
})

function arena(boxes){
  const r=new Round(),map=room(boxes),host=new Vector3(),guest={id:1,ride:'robot',yaw:0,position:new Vector3(0,0,-1.2),motion:still()}
  r.start('deathmatch','robot',120)
  let t=0
  const s=new Solids()
  map.solids=s
  const run=(ms,motion=still())=>{for(let end=t+ms;t<end;){t+=25;s.set(r.solids());r.update(t,host,host,map,.02,motion,[guest])}}
  const pick=(id,name)=>{for(let i=0;i<5 && r.gunFor(id)!==name;i++)r.act('trap',id?guest.position:host,0,id)}
  run(50)
  return {r,map,host,guest,run,pick}
}
test('rockets hit around their impact, bouncers go around corners and bricks stop both',()=>{
  const {r,host,guest,run,pick}=arena()
  pick(0,6)
  r.act('fire',host,0)
  assert.ok(r.arsenal.shots.some(s=>s.o.visible && s.kind==='rocket'))
  run(900)
  assert.equal(r.arena.scores[0],1)
  run(4000)
  // A wall of three slabs, reinforced by the same hit twice.
  pick(0,8)
  for(let i=0;i<4;i++){r.act('fire',host,0,0,new Vector3(0,.05*Math.min(i,2),-.6));run(700)}
  const built=r.arsenal.islands.filter(o=>o.visible)
  assert.ok(built.length && built.some(o=>o.userData.variant===1),'reinforced')
  assert.ok(r.solids().length>=built.length)
  run(36000)
  assert.deepEqual(r.arsenal.islands.filter(o=>o.visible).map(o=>o.userData.variant),built.filter(o=>o.visible).map(()=>1),'loose slabs crumble')
  pick(0,6)
  // From a little lower, so the muzzle is level with the wall.
  host.y=-.16
  guest.position.set(1.8,0,1.8)
  run(50)
  r.act('fire',host,0)
  run(1500)
  assert.ok(r.arsenal.islands.filter(o=>o.visible).every(o=>o.userData.variant!==1),'a blast loosens them')
})

test('a turret guards by itself and obeys whoever stands on it',()=>{
  const {r,host,guest,run}=arena()
  r.rules.base=false
  r.act('grenade',host,0)
  const t=r.arsenal.turrets[0]
  assert.ok(t.visible && Math.abs(t.position.z+.3)<.01)
  r.act('grenade',host,0)
  assert.ok(r.arsenal.ready[0]>20)
  run(3000)
  assert.ok(r.arena.scores[0]>=1,'automatic fire')
  run(3500)
  const before=r.arena.scores[1]
  // The guest takes it over and turns it on the host.
  guest.position.set(0,.15,-.3)
  host.set(0,0,1)
  for(let i=0;i<60;i++){r.act('fire',guest.position,Math.PI,1);run(50)}
  assert.ok(r.arena.scores[1]>before)
  run(20000)
  assert.ok(!t.visible)
})

test('stunts count turns from the pose, multiply different tricks and punish a crash',()=>{
  const r=new Round(),map=room(),p=new Vector3()
  r.start('stunt','robot',120)
  assert.equal(r.ride,'crawler')
  let t=0
  const tick=motion=>{t+=33;r.update(t,p,p,map,.02,motion)}
  for(let i=0;i<60;i++)tick(still())
  assert.ok(r.started && r.stunts.placed)
  // By the first ramp, with a dare that none of these answer.
  const spot=r.stunts.kickers.find(k=>k.ramp.visible).ramp.position
  p.copy(spot)
  r.stunts.dare=dares.length-1
  const jump=(axis,turns)=>{
    const n=18,q=new Quaternion()
    for(let i=0;i<=n;i++){p.y=spot.y+.3;tick(still({airborne:true,pivot:q.setFromAxisAngle(axis,2*Math.PI*turns*i/n)}))}
    p.y=spot.y
    tick(still({airborne:false,pivot:q}))
    return r.stunts.last
  }
  const x=new Vector3(1,0,0),z=new Vector3(0,0,1)
  assert.equal(trickName(jump(x,1)),'Backflip')
  assert.equal(r.points,10)
  assert.equal(trickName(jump(z,-2)),'Double barrel roll')
  assert.equal(r.points,10+16*2)
  assert.equal(jump(z,-2).points,16*3/2)
  assert.equal(trickName(jump(x,-1.5)),'Bail!')
  assert.equal(r.stunts.combo[0],0)
  assert.equal(trickName(jump(x,-1)),'Front flip')
  assert.equal(r.arena.scores[0],r.points)
  // Answering the dare pays extra and brings the next one.
  r.stunts.dare=2
  const dared=jump(x,1)
  assert.ok(dared.dared && dared.points>=15)
  assert.notEqual(r.stunts.dare,2)
  // On the spot a trick is worth half and doesn't raise the streak.
  const ramps=r.stunts.kickers.filter(k=>k.ramp.visible).map(k=>k.ramp.position),away=q=>Math.min(...ramps.map(o=>Math.hypot(o.x-q.x,o.z-q.z)))
  const spots=[-1.2,-.6,0,.6,1.2].flatMap(x=>[-1.2,-.6,0,.6,1.2].map(z=>new Vector3(x,spot.y,z)))
  p.copy(spots.sort((a,b)=>away(b)-away(a))[0])
  tick(still())
  r.stunts.dare=dares.length-1
  const streak=r.stunts.combo[0]
  assert.equal(jump(z,1).dared,false)
  assert.equal(r.stunts.combo[0],streak)
})

test('bugs walk around furniture and notice when it moves',()=>{
  const core=new Vector3(0,0,0),from=new Vector3(0,0,-2),free=()=>0
  const walk=map=>{
    const nav=new Nav()
    nav.begin(core)
    for(let i=0;i<80 && !nav.complete;i++)nav.update(.02,map,free)
    assert.ok(nav.complete)
    return nav
  }
  const clear=walk(room()),straight=clear.route(from),short=clear.distance(0,-2)
  assert.ok(Math.max(...straight.map(p=>Math.abs(p.x)))<.35)
  const wall=[-.8,-1.2,.8,-.9,.5]
  const nav=walk(room([wall])),around=nav.route(from)
  assert.ok(nav.distance(0,-2)>short+3)
  for(const p of around)assert.ok(!(p.x>-.8 && p.x<.8 && p.z>-1.2 && p.z<-.9),'through the box at '+p.x+' '+p.z)
  assert.equal(walk(room([[-3,-1.2,3,-.9,.5]])).distance(0,-2),Infinity)
  // The box is gone after a while. The same search finds the short way.
  const open=room()
  for(let i=0;i<200;i++)nav.update(.02,open,free)
  assert.ok(nav.distance(0,-2)<short+.5)
})

function siege(boxes=[[.7,-.9,1.3,-.3,.45]]){
  const r=new Round(),map=room(boxes),host=new Vector3(0,0,.4),s=new Solids()
  map.solids=s
  r.start('siege','crawler',60)
  let t=0
  const run=(ms,motion=still())=>{for(let end=t+ms;t<end && !r.finished;){t+=33;s.set(r.solids());r.update(t,host,host,map,.02,motion)}}
  run(1500)
  return {r,map,host,run}
}
test('towers go where the phone points, cost bricks, upgrade and see farther from a table',()=>{
  const {r,map,run}=siege(),s=r.siege,c=s.core.position
  assert.ok(s.placed && s.portals[0].visible && r.started)
  const floor=new Vector3(c.x+.4,0,c.z+.1),table=new Vector3(1,.45,-.6)
  assert.equal(s.offer(0,c.clone(),map,.02).kind,'blocked')
  r.act('trap',new Vector3(),0,0,floor)
  assert.equal(s.money,50)
  run(100)
  const first=s.towers[0].find(o=>o.visible)
  // It goes up on its own as well, only slower than with a hammer.
  assert.ok(s.unfinished(first.position) && s.offer(0,first.position,map,.02).kind==='full')
  run(9000)
  assert.ok(!s.unfinished(first.position))
  s.money=50
  assert.equal(s.offer(0,first.position,map,.02).kind,'upgrade')
  r.act('trap',new Vector3(),0,0,first.position)
  assert.equal(first.userData.variant,1)
  assert.equal(s.money,30)
  r.act('trap',new Vector3(),0,0,table)
  const high=s.towers[0].find(o=>o.visible && o!==first)
  assert.ok(Math.abs(high.position.y-.45)<.01)
  assert.ok(s.range(0,0,high.position.y)>1.3*s.range(0,0,c.y))
  r.act('grenade',new Vector3(),0)
  assert.equal(s.pick[0],1)
  r.act('trap',new Vector3(),0,0,new Vector3(c.x-.4,0,c.z))
  assert.ok(s.towers[1].every(o=>!o.visible),'not enough bricks')
})

test('a tower at the top level can be powered up for a while, also after another phone took over',()=>{
  const {r,map,run}=siege(),s=r.siege,c=s.core.position
  s.build(0,new Vector3(c.x+.4,0,c.z+.1),map,.02)
  const t=s.towers[0].find(o=>o.visible)
  run(9000)
  s.money=900
  for(const kind of ['upgrade','upgrade','charge','full']){
    assert.equal(s.offer(0,t.position,map,.02).kind,kind)
    s.build(0,t.position,map,.02)
  }
  assert.equal(t.userData.variant,3)
  const guest=new Round()
  guest.start('siege','robot',240)
  guest.present(Int16Array.from(r.snapshot(false,false)))
  assert.equal(guest.siege.towers[0].find(o=>o.visible).userData.variant,3)
  run(16000)
  assert.equal(t.userData.variant,2)
  t.userData.variant=3
  run(9000)
  assert.equal(t.userData.variant,2)
  // The last one of a kind goes up: on to the next kind.
  for(const o of s.towers[0]){if(!o.visible)o.position.set(9,0,9);o.visible=true}
  s.pick[0]=2
  s.cycle(0)
  assert.equal(s.pick[0],1)
})

test('a defended crystal outlasts an open one, and guests see the same siege',()=>{
  const play=build=>{
    const {r,map,run}=siege(),s=r.siege
    for(let i=0;i<80 && !r.finished;i++){
      const c=s.core.position
      if(build)for(let k=0;k<12;k++){
        const a=k*2.4,p=new Vector3(c.x+.42*Math.cos(a),0,c.z+.42*Math.sin(a)),o=s.offer(0,p,map,.02)
        if(o && o.kind!=='blocked' && o.kind!=='full' && o.cost<=s.money)s.build(0,p,map,.02)
        else if(k%4===3)s.cycle(0)
      }
      run(3000)
    }
    return s
  }
  const lazy=play(false),busy=play(true)
  assert.ok(lazy.lives<=0 && lazy.wave<=4,'undefended until wave '+lazy.wave)
  assert.ok(busy.wave>lazy.wave+1 && busy.kills>30,JSON.stringify({wave:busy.wave,kills:busy.kills,lives:busy.lives}))
  console.log('open: wave',lazy.wave,'· defended: wave',busy.wave,'lives',busy.lives,'kills',busy.kills)
})

test('snapshots of the busiest rounds fit into a packet and reproduce every piece',()=>{
  const limit=(1024-6)/2-6-3*14-5
  let most=0
  for(const mode of modes.slice(1))for(const ride of ['robot','crawler']){
    const r=new Round(),map=room(),host=new Vector3(),bots=new Bots()
    r.start(mode,ride,240)
    r.arena.practice=true
    if(r.pvp){r.arena.bots=14;bots.start([1,2,3],r.ride)}
    const s=new Solids()
    map.solids=s
    for(let t=0;t<60000 && !r.finished;t+=40){
      s.set(r.solids())
      const party=r.pvp?bots.update(.04,r,host,host,map,.02):[]
      r.update(t,host,host,map,.02,still(),party)
      if(t%2000===0){
        if(r.siege.placed){r.siege.money=200;r.siege.lives=20;r.siege.build(0,new Vector3(r.siege.core.position.x+.5*Math.cos(t),0,r.siege.core.position.z+.5*Math.sin(t)),map,.02);r.siege.cycle(0)}
        r.act('grenade',host,t);r.act('fire',host,t,0,new Vector3(Math.cos(t),0,Math.sin(t)));if(t%6000===0)r.act('trap',host,0)
      }
      if(t%400)continue
      const d=Int16Array.from(r.snapshot(false,false))
      most=Math.max(most,d.length)
      assert.ok(validRound(d) && d.length<=limit,mode+' '+d.length)
      if(t%4000)continue
      const g=new Round()
      g.start(mode,ride,240)
      g.present(d)
      g.pieces.forEach((o,i)=>assert.equal(o.visible,r.pieces[i].visible))
      assert.deepEqual(g.arsenal.pick,r.arsenal.pick)
      assert.equal(g.siege.money,r.siege.money)
      g.siege.creeps.forEach((o,i)=>assert.ok(!o.visible || o.userData.variant===r.siege.creeps[i].userData.variant))
      // Times are rounded on the way, so the walls of a castle may stand a few
      // milliseconds earlier for one of them.
      if(mode!=='hill' || Math.abs(r.elapsed-r.hill.rose-1.4)>2)assert.deepEqual(g.solids().map(o=>o.h),r.solids().map(o=>o.h))
    }
  }
  assert.ok(most>header)
  console.log('largest round snapshot',most,'of',limit,'words')
})

test('a guest sends the aimed spot or the hook of its rope in the frame of the host',()=>{
  const nodes=new Map(),fired=[]
  const el=id=>{if(!nodes.has(id))nodes.set(id,{classList:{toggle(){}}});return nodes.get(id)}
  const phone=()=>new Multiplayer(new Scene(),el,{title:()=>'',snapshot:()=>[0],ride:()=>'robot',down:()=>false,busy:()=>false,apply(){},gun:()=>0,team:()=>-1,
    fire:(pose,slot,action)=>fired.push([pose.motion,slot,action])},()=>{})
  const host=phone(),guest=phone(),extra={missing:[],rtt:()=>0,age:()=>0},frame={x:.4,y:-.2,z:1,yaw:.9}
  host.room={...extra,host:true,slots:[1],send:()=>true}
  let words
  guest.room={...extra,host:false,slots:[0],send:(slot,w)=>{words=w;host.receive(1,Int16Array.from(w));return true}}
  guest.fixed=frame
  guest.lastState=performance.now()
  const spot=new Vector3(.3,.1,-.7),pose={ride:'robot',position:new Vector3(),yaw:0,pitch:0,roll:0,pivot:new Quaternion(),airborne:false}
  for(const key of ['aim','rope']){
    guest.requestShot('trap')
    guest.nextSend=0
    guest.tick(.02,{transform:{matrix:new Array(16).fill(0)}},new Map(),.02,{...pose,motion:still({[key]:spot})},0)
    const [motion,slot,action]=fired.at(-1)
    assert.deepEqual([slot,action],[1,'trap'])
    assert.ok(new Vector3().copy(project(frame,spot)).distanceTo(motion[key])<.01)
    assert.equal(motion[key==='aim'?'rope':'aim'],undefined)
  }
  const n=fired.length
  host.receive(1,Int16Array.from(words.slice(0,-1)))
  assert.equal(fired.length,n,'cut off')
})

test('every ride survives the trip over the network and drives with its own temper',()=>{
  for(const ride of rideNames)for(const rescue of [0,1,2]){
    const pose={ride,position:new Vector3(.4,0,1),yaw:1,pitch:0,roll:.2,pivot:new Quaternion(0,.6,0,.8),airborne:true,motion:still({rescue,boost:true})}
    const p=decodePose(Int16Array.from(encodePose(pose,identity)),0)
    assert.equal(p.ride,ride)
    assert.equal(p.motion.rescue,rescue)
    assert.ok(p.airborne && p.motion.boost && !p.motion.descending)
  }
  const speed=(kind,boost)=>{
    const c=new Chassis()
    c.kind=kind
    for(let i=0;i<120;i++)c.drive(0,0,true,false,boost,.016)
    return -c.velocity.z
  }
  assert.ok(speed('bike',true)>speed('crawler',true) && speed('bike',false)>speed('crawler',false))
  const tank=new Chassis()
  tank.kind='tank'
  let yaw=0
  // The stick to the left: the hull comes around, then drives that way.
  let far=0
  for(let i=0;i<30;i++){yaw+=tank.crawl(yaw,0,-1,0,.016);far=Math.max(far,Math.abs(tank.velocity.z))}
  assert.ok(yaw>.8 && far<.25,'turns more or less on the spot')
  for(let i=0;i<60;i++)yaw+=tank.crawl(yaw,0,-1,0,.016)
  assert.ok(Math.abs(yaw-Math.PI/2)<.08 && tank.velocity.x<-.5)
  // Pulled back it reverses, with the front where it was.
  const front=yaw
  for(let i=0;i<60;i++)yaw+=tank.crawl(yaw,0,1,0,.016)
  assert.ok(Math.abs(yaw-front)<.05 && tank.velocity.x>.35)
  for(let i=0;i<90;i++)yaw+=tank.crawl(yaw,0,-1,0,.016)
  assert.ok(Math.abs(tank.velocity.length()-rides.tank.pace[0])<.03)
  for(const mode of modes)assert.ok(garage[mode].length)
})

test('a wall of light stops a bike on the ground, not in the air, and pulls it along its side',()=>{
  const t=new Trails([0,0,0,0])
  for(let i=0;i<40;i++)t.follow(1,{x:-1+i*.05,y:0,z:0},-Math.PI/2,i*.05)
  assert.ok(t.length(1)>1.5)
  const from={x:0,y:0,z:.1},to={x:0,y:0,z:-.1},up=y=>[{...from,y},{...to,y}]
  assert.equal(t.hit(from,to,0),1)
  assert.equal(t.hit(...up(.2),0),-1)
  assert.equal(t.hit(from,{...from,z:.05},0),-1)
  const tail=t.get(1).at(-2)
  assert.equal(t.hit({x:tail.x,y:0,z:.1},{x:tail.x,y:0,z:-.1},1),-1,'the fresh end of the own wall')
  assert.ok(t.slip({x:0,y:0,z:.08},-Math.PI/2,0)>.8)
  assert.equal(t.slip({x:0,y:0,z:.08},0,0),0,'only alongside')
  assert.equal(t.slip({x:0,y:0,z:.4},-Math.PI/2,0),0)
  t.follow(1,{x:3,y:0,z:3},0,3)
  assert.equal(t.get(1).length,1,'no line across a gap')
})

test('crashing into a wall scores for its owner, an own goal costs a point',()=>{
  const r=new Round(),map=room(),host=new Vector3(0,0,1),guest={id:1,ride:'bike',yaw:-Math.PI/2,position:new Vector3(-1.2,0,0),motion:still()}
  r.start('tron','robot',60)
  assert.equal(r.ride,'bike')
  let t=0
  const tick=yaw=>{t+=40;r.update(t,host,host,map,.02,still({yaw}),[guest])}
  while(r.elapsed<1.6)tick(0)
  for(let i=0;i<50;i++){guest.position.x+=.04;tick(0)}
  for(let i=0;i<40 && !r.arena.knocked(0);i++){host.z-=.04;tick(0)}
  assert.ok(r.arena.knocked(0))
  assert.deepEqual(r.arena.scores,[0,1,0,0])
  assert.equal(r.trails.length(0),0)
  // Around in a tight circle, into the own wall.
  r.arena.scores[1]=2
  for(let i=0;i<400 && !r.arena.knocked(1);i++){
    const a=i*.12
    guest.position.set(.8+(.36-i*.001)*Math.sin(a),0,-1+(.36-i*.001)*Math.cos(a))
    guest.yaw=a-Math.PI/2
    tick(0)
  }
  assert.ok(r.arena.knocked(1))
  assert.deepEqual(r.arena.scores,[0,1,0,0])
})

test('paint covers the floor once, changes hands and reaches a guest who joins late',()=>{
  const a=new Turf([0,1,2,3]),b=new Turf([0,1,2,3])
  a.reset();b.reset()
  a.start({x:.33,y:.1,z:-.2})
  a.paint(0,{x:.3,y:.1,z:0},.36)
  const first=a.counts[0]
  assert.ok(first>30)
  a.paint(0,{x:.3,y:.1,z:0},.36)
  assert.equal(a.counts[0],first)
  a.paint(2,{x:.6,y:.1,z:0},.36)
  assert.ok(a.counts[0]<first && a.counts[2]===first)
  for(let i=0;i<60;i++){
    const words=a.snapshot()
    assert.ok(words.length===12 && words.every(w=>Number.isInteger(w) && Math.abs(w)<32768))
    b.present(Int16Array.from(words))
  }
  assert.deepEqual(b.counts,a.counts)
  assert.deepEqual(b.owner,a.owner)
  const q=a.wish(0,{x:.3,y:.1,z:0})
  assert.ok(q && Math.hypot(q.x-.3,q.z)<1.6)
})

test('three shells wreck a tank, fewer from behind, and bricks take the hit instead',()=>{
  const {map}=arena(),r=new Round(),host=new Vector3(),guest={id:1,ride:'tank',yaw:Math.PI,position:new Vector3(0,0,-1.3),motion:still()},s=new Solids()
  map.solids=s
  r.rules.base=false
  r.start('tanks','robot',120)
  let t=0
  const run=ms=>{for(const end=t+ms;t<end;){t+=25;s.set(r.solids());r.update(t,host,host,map,.02,still({yaw:0}),[guest])}}
  run(100)
  assert.ok(r.started && r.arsenal.islands.some(o=>o.visible),'cover')
  for(const o of r.arsenal.islands)o.visible=false
  const fire=()=>{r.act('fire',host,0,0,guest.position.clone());run(1700)}
  // Facing the host.
  fire()
  assert.equal(r.armor[1],2)
  r.act('fire',host,0,0,guest.position.clone());r.act('fire',host,0,0,guest.position.clone())
  assert.equal(r.arsenal.shots.filter(s=>s.o.visible).length,1,'one shell at a time')
  run(1700)
  fire()
  assert.equal(r.arena.scores[0],1)
  assert.equal(r.armor[1],3)
  run(3000)
  guest.yaw=0
  fire()
  assert.equal(r.armor[1],1,'from behind')
  r.arsenal.wall(0,host,0,r.world,r.cell,r.elapsed)
  run(100)
  const wall=r.arsenal.islands.filter(o=>o.visible).length
  assert.ok(wall>=4)
  run(1000)
  r.act('fire',host,0,0,new Vector3(0,.05,-.6))
  run(1200)
  assert.equal(r.armor[1],1)
  assert.ok(r.arsenal.islands.filter(o=>o.visible).length<wall)
})

test('bots race, shoot and paint against an idle player',()=>{
  const out={}
  for(const mode of ['tron','tanks','paint']){
    const r=new Round(),bots=new Bots(),map=room([[.6,-1.4,1.2,-.9,.4]]),p=new Vector3(),s=new Solids()
    map.solids=s
    r.start(mode,'robot',90)
    r.arena.practice=true
    r.arena.bots=6;bots.start([1,2],r.ride)
    let distance=0,falls=0,down=0
    const last=new Map()
    for(let t=0;t<90000 && !r.finished;t+=33){
      s.set(r.solids())
      const party=bots.update(.033,r,p,p,map,.02)
      for(const b of party){
        const q=last.get(b.id)
        if(q)distance+=Math.min(.1,q.distanceTo(b.position))
        last.set(b.id,b.position.clone())
        assert.ok(b.position.toArray().every(Number.isFinite) && Math.abs(b.position.x)<3.3 && Math.abs(b.position.z)<3.3)
      }
      r.update(t,p,p,map,.02,still({yaw:0}),party)
      if(r.arena.down&~down)falls++
      down=r.arena.down
    }
    out[mode]={metres:Math.round(distance),falls,scores:r.arena.scores.join()}
    assert.ok(distance>(mode==='tanks'?6:40) && (mode==='tron'?falls>0:r.arena.scores[1]+r.arena.scores[2]>(mode==='paint'?200:0)),mode+JSON.stringify(out[mode]))
  }
  console.table(out)
})

test('the siege goes on after the tenth wave, brings themed waves and lets bricks mend the crystal',()=>{
  const {r,map,run}=siege(),s=r.siege
  run(1000)
  assert.ok(s.placed)
  const seen={}
  for(let n=1;n<=12;n++){
    s.nextAt=r.elapsed+.01
    run(120)
    assert.equal(s.wave,n)
    seen[n]=[0,1,2,3].map(k=>s.queue.filter(q=>q===k).length+s.creeps.filter((o,i)=>o.visible && s.kindOf(i)===k).length)
    s.queue=[]
    for(const o of s.creeps)o.visible=false
    run(120)
    assert.equal(s.won,n>=10)
    assert.ok(!r.finished && s.nextAt>0,'another wave is coming after '+n)
  }
  assert.ok(seen[5][2]===2 && seen[10][2]===3,'brutes every fifth wave')
  assert.ok(seen[8][3]>10 && !seen[8][1] && seen[7][1]>20 && !seen[7][3],JSON.stringify(seen))
  s.lives=3;s.money=200
  const c=s.core.position,o=s.offer(0,c.clone(),map,.02)
  assert.equal(o.kind,'repair')
  assert.ok(s.build(0,c.clone(),map,.02) && s.lives===7 && s.money===200-o.cost)
  s.lives=20
  assert.equal(s.offer(0,c.clone(),map,.02).kind,'blocked')
})

test('a time trial brings drifting rings, and rushes that ask the same of everyone',()=>{
  const run=pace=>{
    const r=new Round(),map=room(),me=new Vector3(),notes=[],last=new Vector3()
    let seed=99,drifted=0,was=-1
    const before=Math.random
    Math.random=()=>(seed=seed*16807%2147483647)/2147483647
    r.start('trial','crawler',120)
    for(let t=0;!r.finished;t+=33){
      r.update(t,me,me,map,.02,still())
      if(r.message && r.message!==notes.at(-1))notes.push(r.message)
      const o=r.target
      if(!o.visible)continue
      if(was===r.rings)drifted=Math.max(drifted,last.distanceTo(o.position))
      last.copy(o.position);was=r.rings
      const d=o.position.clone().sub(me).setY(0)
      me.add(d.clampLength(0,pace*.033))
    }
    Math.random=before
    assert.ok(drifted>0 && drifted<.03,'glides '+drifted)
    return [/Rush! 5 rings in \d+ s/,/Rush done/].map(x=>notes.filter(n=>x.test(n)).length)
  }
  // At a stroll nobody makes it. With boost, a good driver does.
  const [slow,none]=run(.6),[fast,done]=run(1.45)
  assert.ok(slow>0 && none===0,slow+' '+none)
  assert.ok(fast>0 && done>=fast/2,fast+' '+done)
})

test('ramps stand where there is room for a run-up, with gold along the way that keeps a streak alive',()=>{
  let short=0
  for(let n=0;n<12;n++){
    const r=new Round(),map=room(),p=new Vector3(),run=(from,to)=>{for(let t=from;t<=to;t+=40)r.update(t,p,p,map,.02,still())}
    r.start('stunt','crawler',120)
    run(0,1500)
    const y=r.stunts,k=y.kickers.find(k=>k.ramp.visible)
    assert.ok(k)
    if(k.back<.9)short++
    const i=y.kickers.indexOf(k),line=y.bricks.slice(3*i,3*i+3).filter(o=>o.visible)
    assert.ok(line.length>1)
    // In line with the ramp.
    for(const o of line)assert.ok(Math.abs((o.position.x-k.ramp.position.x)*k.dir.z-(o.position.z-k.ramp.position.z)*k.dir.x)<.02)
    const g=new Round()
    g.start('stunt','crawler',120)
    g.present(Int16Array.from(r.snapshot(false,false)))
    assert.deepEqual(g.stunts.bricks.map(o=>o.visible),y.bricks.map(o=>o.visible))
    y.combo[0]=3;y.until[0]=1.6
    const had=r.points
    p.copy(line[0].position)
    run(1540,1580)
    // Two of them may lie close together.
    assert.ok(r.points-had>=3 && (r.points-had)%3===0)
    assert.ok(!line[0].visible)
    run(1620,4000)
    assert.equal(y.combo[0],3)
  }
  assert.ok(short<4,short+' of 12 without a run-up')
})
