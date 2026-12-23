import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Vector3} from 'three'
import {GameScan} from '../src/gameScan.ts'
import {Ground,layers,stride} from '../src/ground.ts'
import {Explored} from '../src/explored.ts'
import {Chassis,rides} from '../src/chassis.ts'
import {Rescue} from '../src/rescue.ts'
import {Round} from '../src/round.ts'
import {Bots} from '../src/bots.ts'
import {Field} from '../src/field.ts'
import {simulate} from '../src/demo.ts'
import {decodePose,encodePose} from '../src/poses.ts'
import {identity} from '../src/alignment.ts'

const floor=[-6,-.1,-6,6,0,3]
function look(world,scan,boxes,{from=[0,1.3,1],to=[0,0,-1],start=0,n=12,focus=[0,0]}={}){
  for(let i=0;i<n;i++){
    const x=.023*i
    const f=simulate([from[0]+x,from[1],from[2]],[to[0]+x,to[1],to[2]],boxes,(start+i)*50,160,120,.008)
    world.apply(scan.update(f,focus).changes)
  }
}
// Head for dir at top speed until the ride settles.
function push(world,kind,p,dir,{speed=1.4,seconds=2,explored=new Explored()}={}){
  const chassis=new Chassis(),yaw=Math.atan2(-dir[0],-dir[1])
  chassis.kind=explored.kind=kind
  explored.visit(p)
  for(let t=0;t<seconds;t+=.016){
    chassis.velocity.set(dir[0]*speed,0,dir[1]*speed)
    explored.limit(world,p,yaw,chassis.velocity)
    chassis.move(p,yaw,0,0,0,.016,world)
    explored.visit(p)
  }
  return {p,explored}
}

test('rides stop before unscanned space, follow its edge, and go on once it is scanned',()=>{
  for(const kind of ['crawler','robot']){
    const scan=new GameScan(),world=new Ground()
    look(world,scan,[floor])
    // Nothing is known about a strip across the route.
    const saved=[...world.near(0,-1,1)].filter(t=>t.z===-3).map(t=>[t,t.data.slice()])
    for(const [t] of saved)t.data.fill(NaN)
    const {p,explored}=push(world,kind,new Vector3(),[0,-1])
    assert.ok(p.z<-.55 && p.z>-.8+(kind==='robot'?.05:.15),kind+' stopped at '+p.z)
    assert.ok(Math.abs(Math.abs(explored.heading)-Math.PI)<.1)
    const x=p.x
    push(world,kind,p,[Math.SQRT1_2,-Math.SQRT1_2],{explored,seconds:.5})
    assert.ok(p.x>x+.25,'slides along the edge')
    push(world,kind,p,[0,1],{explored,seconds:.4})
    assert.ok(p.z>-.4,'can turn back')
    for(const [t,d] of saved)t.data.set(d)
    push(world,kind,p,[0,-1],{explored})
    assert.ok(p.z<-1.4,kind+' continues to '+p.z)
  }
})

test('missing ground is not a barrier where the camera looks through the space above it',()=>{
  const scan=new GameScan(),world=new Ground()
  look(world,scan,[floor])
  const need=layers(.1,.19)
  let clear=0,seen=0
  for(const {data} of world.near(0,0,.7))for(let i=0;i<data.length;i+=stride){
    if(!Number.isFinite(data[i]))continue
    seen++
    if((data[i+8]&need)===need)clear++
  }
  assert.ok(clear>.7*seen,clear+' of '+seen)
})

test('the space hidden behind a box stays unknown until it is seen from the side',()=>{
  const scan=new GameScan(),world=new Ground(),box=[-.5,0,-1.1,.5,.5,-.8]
  look(world,scan,[floor,box],{focus:[0,-1.5]})
  const e=new Explored()
  // Coming from the side, just behind the box and out of view.
  assert.ok(e.room(world,new Vector3(.8,0,-1.3),0,-1,0,.5)<.35)
  look(world,scan,[floor,box],{from:[1.6,1.3,-2.6],to:[0,0,-1.4],start:20,focus:[0,-1.5]})
  assert.equal(e.room(world,new Vector3(.8,0,-1.3),0,-1,0,.5),Infinity)
})

test('the scan boundary and scan noise never hold a ride back on open floor',()=>{
  for(const kind of ['crawler','robot']){
    const scan=new GameScan(),world=new Ground()
    look(world,scan,[floor])
    // Sprinkle single-column holes.
    let n=0
    for(const {data} of world.near(0,-.8,2))for(let i=0;i<data.length;i+=stride)if(n++%7===0)data.fill(NaN,i,i+stride)
    const p=new Vector3(),chassis=new Chassis(),e=new Explored()
    chassis.kind=e.kind=kind
    for(let i=0;i<60;i++){
      chassis.velocity.set(0,0,-1.4)
      e.limit(world,p,0,chassis.velocity)
      assert.ok(chassis.velocity.z<-1.39,'full speed at '+p.z)
      p.z-=.02;e.visit(p)
    }
  }
})

test('rescue takes longer than driving, stays on its leash and needs to recharge',()=>{
  const r=new Rescue(),from=new Vector3()
  assert.ok(r.call(from,1.5,20))
  assert.ok(!r.call(from,1.5,20))
  assert.equal(r.flag,1)
  // Knocked down before pickup: the wait starts over.
  for(let t=0;t<3;t+=.05)r.update(.05,true)
  assert.equal(r.phase,'call')
  r.goal.copy(r.reach(new Vector3(5,.3,0)))
  assert.ok(Math.abs(r.goal.x-1.5)<1e-6)
  let time=0,peak=0
  while(!r.update(.02)){
    time+=.02
    peak=Math.max(peak,r.height)
    assert.ok(time<12 && r.height>=-.001)
  }
  assert.ok(time>1.5/.72+2 && time<9,'took '+time)
  assert.ok(peak>.3)
  assert.ok(r.ground.distanceTo(new Vector3(1.5,.3,0))<1e-6)
  assert.ok(!r.active && !r.call(from,1.5,20))
  // Unless the game itself sends it.
  assert.ok(r.call(from,1.5,20,true))
  r.cancel()
  for(let t=0;t<20.1;t+=.05)r.update(.05)
  assert.ok(r.call(from,1.5,20))
})

const flat=(half=14)=>{
  const map=new Map()
  for(let i=-half;i<half;i++)for(let j=-half;j<half;j++){
    const x=i*.16,z=j*.16
    map.set(map.size,{positions:new Float32Array([x,0,z,x+.16,0,z,x+.16,0,z+.16,x,0,z,x,0,z+.16,x+.16,0,z+.16])})
  }
  return map
}
const still=rescue=>({velocity:new Vector3(),boost:false,descending:false,rescue})

test('a ride on the hook drops its flag, cannot score, be hit or shoot, and lands protected',()=>{
  const r=new Round(),map=flat(),host=new Vector3()
  r.start('flag','robot',60)
  const guest={id:1,ride:'robot',position:new Vector3(0,0,-.7),yaw:0,motion:still(0)}
  const tick=(t,rescue=0)=>r.update(t,host,host,map,.02,still(rescue),[guest])
  tick(0)
  host.copy(r.field.bases[1].position)
  tick(100)
  assert.equal(r.field.owners[1],0)
  tick(200,1)
  assert.equal(r.field.owners[1],0,'the call alone changes nothing')
  tick(300,2)
  assert.equal(r.field.owners[1],-1)
  assert.ok(r.field.dropped&2)
  assert.ok(!r.arena.knocked(0) && r.arena.stunned(0))
  assert.ok(!r.arena.hit(1,0,true) && !r.arena.hit(0,1,true))
  tick(400)
  assert.ok(!r.arena.stunned(0) && !r.arena.hit(1,0,true))
  tick(1600)
  assert.ok(r.arena.hit(1,0,true))
})

test('zombies cannot hurt a ride on the hook and it cannot collect pickups',()=>{
  for(const ride of ['robot','crawler'])for(const rescue of [0,2]){
    const r=new Round(),map=flat(),p=new Vector3()
    r.start('survival',ride,60)
    r.update(0,p,p,map,.02,still(rescue))
    r.enemies[0].position.set(0,0,.1)
    // The first one takes a moment before it comes.
    r.dazed.fill(0)
    for(const c of r.rivals)c.wait=0
    r.health=2
    r.medkit.visible=true
    r.medkit.position.set(0,0,0)
    r.update(40,p,p,map,.02,still(rescue))
    assert.equal(r.medkit.visible,rescue===2)
    assert.equal(r.health,2,ride)
  }
})

test('the network pose carries the rescue state',()=>{
  const pose={ride:'robot',position:new Vector3(),yaw:0,pitch:0,roll:0,pivot:{toArray:()=>[0,0,0,1]},airborne:true,motion:still(2)}
  for(const rescue of [0,1,2]){
    pose.motion=still(rescue)
    const p=decodePose(Int16Array.from(encodePose(pose,identity)),0)
    assert.equal(p.motion.rescue,rescue)
    assert.ok(p.airborne && !p.motion.boost && p.ride==='robot')
  }
})

test('an unreachable ring moves and an unreachable ball returns to midfield',()=>{
  const r=new Round(),map=flat(),p=new Vector3()
  r.start('trial','crawler',60)
  r.update(0,p,p,map,.02)
  const ring=r.target.position.clone()
  for(let t=100;t<=7900;t+=100)r.update(t,p,p,map,.02)
  assert.ok(r.target.position.distanceTo(ring)<.001)
  for(let t=8000;t<=12500;t+=100)r.update(t,p,p,map,.02)
  assert.ok(r.target.visible && r.target.position.distanceTo(ring)>.3)
  r.start('football','robot',60)
  const guest={id:1,ride:'robot',position:new Vector3(1,0,1),motion:still(0)}
  const away=new Vector3(-1,0,1)
  r.update(0,p,p,map,.02,still(0),[guest])
  r.field.ball.position.set(.4,.068,.4)
  for(let t=50;t<9000;t+=50)r.update(t,away,away,map,.02,still(0),[guest])
  assert.ok(r.field.ball.position.x>.3)
  for(let t=9000;t<11500;t+=50)r.update(t,away,away,map,.02,still(0),[guest])
  assert.ok(Math.abs(r.field.ball.position.x)<.01)
})

test('bots keep every multiplayer mode going against an idle player',()=>{
  const results={}
  for(const mode of ['race','deathmatch','gunGame','flag','football'])for(const ride of ['robot','crawler']){
    if(mode==='gunGame' && ride==='crawler')continue
    const r=new Round(),bots=new Bots(),map=flat(),p=new Vector3()
    r.start(mode,ride,120)
    r.arena.practice=true
    bots.start(r.teams?[1,2,3]:[1,2],ride);r.arena.bots=r.teams?14:6
    let distance=0,most=0
    const last=new Map()
    for(let t=0;t<90000 && !r.finished;t+=33){
      const party=bots.update(.033,r,p,p,map,.02)
      for(const b of party){
        const q=last.get(b.id)
        if(q)distance+=Math.min(.1,q.distanceTo(b.position))
        last.set(b.id,b.position.clone())
        assert.ok(b.position.toArray().every(Number.isFinite))
        assert.ok(Math.abs(b.position.x)<2.4 && Math.abs(b.position.z)<2.4,'stays on the scan')
      }
      most=Math.max(most,party.length)
      r.update(t,p,p,map,.02,still(0),party)
    }
    assert.equal(most,r.teams?3:2)
    const points=r.teams?r.field.score[0]+r.field.score[1]:r.arena.scores.reduce((a,b)=>a+b)
    results[mode+' '+ride]={points,scores:r.arena.scores.join(),field:r.field.score.join(),metres:Math.round(distance)}
    assert.ok(distance>8 && points>0,mode+' '+ride+' '+JSON.stringify(results[mode+' '+ride]))
    assert.match(r.arena.standings,/You · /)
  }
  console.table(results)
})

test('a goal belongs to whoever took the shot, also off a defender, and an own goal to nobody',()=>{
  const {arena}=new Round(),f=new Field(),map=flat(),run=(from,to)=>{for(let t=from;t<to;t+=.02)f.update(t,.02,120,arena,true)}
  arena.teams=true;arena.practice=true;arena.joined=15;arena.red=12
  assert.deepEqual([0,1,2,3].map(i=>arena.team(i)),[0,0,1,1])
  f.reset(1);f.place(1000,new Vector3(),map,.02,true)
  assert.ok(f.placed)
  const goal=[0,1].map(i=>f.bases[i].position),mid=f.ball.position.clone().setY(.07)
  const shoot=(id,team,through)=>{
    // Toward the goal of the other team, or its own.
    const to=goal[1-team],from=mid.clone().lerp(to,.55),dir=new Vector3().subVectors(to,from).setY(0).normalize()
    arena.players=[{id,position:from.clone().addScaledVector(dir,-.25)}]
    if(through!==undefined)arena.players.push({id:through,position:from.clone().addScaledVector(dir,.33)})
    f.ball.position.copy(from)
    const at=now
    f.kick(arena,id,arena.players[0].position,Math.atan2(-dir.x,-dir.z),false,at)
    if(through!==undefined){run(at+.02,at+.3);arena.players=[]}
    f.notice=''
    run(at+.3,at+6);now=at+6
    return f.notice
  }
  let now=5
  run(1,5)
  assert.equal(shoot(1,0),'Bot 1 scored')
  assert.deepEqual([arena.scores,f.score],[[0,1,0,0],[1,0]])
  assert.equal(shoot(0,0),'You scored')
  assert.equal(shoot(2,0),'Own goal by Bot 2')
  assert.deepEqual([arena.scores,f.score],[[1,1,0,0],[3,0]])
  // It touches a defender on the way.
  f.touches=[{id:-1,at:0},{id:-1,at:0}]
  f.touch(3,arena,now);f.touch(0,arena,now+1);f.touch(1,arena,now+2)
  assert.equal(f.scorer(1,now+2.4),3)
  assert.equal(f.scorer(1,now+4),1)
})

test('a ride with wheels slides along a wall at full speed instead of digging into it',async()=>{
  const {room}=await import('./room.mjs'),map=room(2.8,[[-2.8,-1.4,2.8,-1,2]])
  // The wall is at z=-1. 0 degrees is straight at it, 90 along it.
  const drive=(kind,degrees,steer=0,boost=false)=>{
    const c=new Chassis(),p=new Vector3(-1.2,0,-.45)
    c.kind=kind
    let yaw=-degrees*Math.PI/180,x=0
    for(let i=0;i<150;i++){
      if(i===90)x=p.x
      const turn=c.glance(yaw,c.drive(yaw,.62*steer,true,false,boost,1/60),steer,1/60)
      c.move(p,yaw,turn,0,0,1/60,map)
      yaw+=turn
    }
    return {speed:p.x-x,degrees:-yaw*180/Math.PI,z:p.z}
  }
  for(const kind of ['crawler','bike','train'])for(const boost of [false,true]){
    const free=drive(kind,88,0,boost).speed
    for(const a of [25,40,55,70])assert.ok(drive(kind,a,0,boost).speed>.85*free,kind+' at '+a)
    // Head-on it stays, until someone steers away.
    assert.ok(Math.abs(drive(kind,5,0,boost).speed)<.1)
    for(const s of [-.4,.4]){const o=drive(kind,3,s,boost);assert.ok(Math.abs(o.degrees)>60 && Math.sign(o.degrees)===-Math.sign(s),kind+' '+o.degrees)}
    // Leaning on the wall doesn't turn the nose into it.
    assert.ok(drive(kind,80,.3,boost).speed>.6*free,kind+' leaning')
  }
})

test('backing into a wall slides along it, and steering away from one is not held up by the tail',async()=>{
  const {room}=await import('./room.mjs'),map=room(2.8,[[-2.8,-1.4,2.8,-1,2]])
  const drive=(kind,yaw,z,steer,back,frames)=>{
    const c=new Chassis(),p=new Vector3(-1.2,0,z)
    c.kind=kind
    for(let i=0;i<frames;i++){
      const turn=c.glance(yaw,c.drive(yaw,.62*steer,!back,back,false,1/60),steer,1/60,undefined,back)
      c.move(p,yaw,turn,0,0,1/60,map)
      yaw+=turn
    }
    return {p,yaw}
  }
  for(const kind of ['crawler','bike']){
    // The wall is at z=-1, behind a ride that looks at yaw pi.
    for(const a of [35,55]){
      const yaw=Math.PI+a*Math.PI/180,{p}=drive(kind,yaw,-.6,0,true,240)
      assert.ok(Math.abs(p.x+1.2)>.8,kind+' backing at '+a+' got '+Math.abs(p.x+1.2).toFixed(2))
    }
    // Right beside the wall, nose along it, then hard away from it.
    const {radius}=rides[kind],{p,yaw}=drive(kind,-Math.PI/2,-1+radius+.002,-1,false,60)
    assert.ok(p.z>-.8 && yaw<-Math.PI/2-.8,kind+' leaves the wall '+p.z.toFixed(2)+' '+yaw.toFixed(2))
  }
})

test('the edge of the scanned floor is something to drive along as well',async()=>{
  const {room}=await import('./room.mjs'),map=room(2.8,[])
  // Nothing is known beyond z=-1.2.
  for(const [id,t] of [...map.tiles])if(t.z<-3)map.tiles.delete(id)
  const drive=(kind,degrees)=>{
    const c=new Chassis(),known=new Explored(),p=new Vector3(-1.2,0,-.45)
    c.kind=known.kind=kind
    let yaw=-degrees*Math.PI/180,x=0
    for(let i=0;i<150;i++){
      if(i===90)x=p.x
      const turn=c.glance(yaw,c.drive(yaw,0,true,false,false,1/60),0,1/60,known.edge)
      known.limit(map,p,yaw,c.velocity)
      c.move(p,yaw,turn,0,0,1/60,map)
      known.visit(p)
      yaw+=turn
      assert.ok(p.z>-1.1,'stays on known ground')
    }
    return p.x-x
  }
  for(const kind of ['crawler','bike','train']){
    const free=drive(kind,88)
    for(const a of [25,40,55,70])assert.ok(drive(kind,a)>.85*free,kind+' at '+a)
    assert.ok(drive(kind,5)<.1)
  }
})

test('the robot and the tank go along the edge of a real scan evenly, however it lies to the grid',()=>{
  const up=new Vector3(0,1,0)
  for(const degrees of [0,20,45]){
    const turned=degrees*Math.PI/180,scan=new GameScan(),map=new Ground(),rot=new Matrix4().makeRotationY(turned)
    // The floor ends at z=-1 in the frame of the room.
    for(let i=0;i<44;i++){
      const x=-1.6+.075*i,f=simulate([x,1.5,1.3],[x+.2,0,-.7],[[-6,-.1,-1,6,0,6]],i*100,160,120,.008)
      f.pose=rot.clone().multiply(new Matrix4().fromArray(f.pose)).toArray()
      map.apply(scan.update(f,[0,0]).changes)
    }
    const go=(kind,a)=>{
      const c=new Chassis(),known=new Explored(),p=new Vector3(-1.1,0,-.4).applyAxisAngle(up,turned),x=Math.sin(a),y=-Math.cos(a)
      c.kind=known.kind=kind
      let yaw=turned-a,shake=0,last,from
      for(let i=0;i<150;i++){
        const turn=kind==='robot'?c.walk(yaw,turned,x,y,1/60):c.crawl(yaw,turned,x,y,1/60,0,known.edge),was=p.clone()
        known.limit(map,p,yaw,c.velocity)
        c.move(p,yaw,turn,0,0,1/60,map)
        known.visit(p)
        yaw+=turn
        if(i<80)continue
        from??=was
        const v=p.clone().sub(was).multiplyScalar(60)
        if(last)shake+=v.distanceTo(last)
        last=v
      }
      assert.ok(p.clone().applyAxisAngle(up,-turned).z>-1.02,'stays on known ground')
      return {speed:p.distanceTo(from)/(70/60),shake}
    }
    for(const kind of ['robot','tank']){
      const free=go(kind,1.45).speed
      for(const a of [.52,.79,1.05]){
        const o=go(kind,a)
        assert.ok(o.speed>(kind==='robot'?.9:.65)*free*Math.sin(a),kind+' '+degrees+' '+a+' '+o.speed)
        assert.ok(o.shake<2.2,kind+' '+degrees+' '+a+' shakes '+o.shake)
      }
      assert.ok(go(kind,0).speed<.03)
    }
  }
})
