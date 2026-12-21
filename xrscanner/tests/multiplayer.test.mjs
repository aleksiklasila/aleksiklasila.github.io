import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Quaternion,Scene,Matrix4} from 'three'
import {simulate} from '../src/demo.ts'
import {Fusion} from '../src/fusion.ts'
import {Round,modes,validRound} from '../src/round.ts'
import {Alignment,angle,features,identity,inverse,manual,project} from '../src/alignment.ts'
import {match} from '../src/match.ts'
import {decodePose,encodePose} from '../src/poses.ts'
import {Multiplayer} from '../src/multiplayer.ts'
import {invitation,roomKey} from '../src/room.ts'

const frame={x:1.75,y:-.74,z:-2.32,yaw:1.83}
const boxes=[[-2,-.08,-2,2,0,2],[-1.2,0,-.8,-.72,.39,-.24],[.2,0,-1,.86,.54,-.58],[.72,0,.39,1.14,.28,.96],[-.61,0,.42,-.45,.64,.78]]
const area=(frame,offset,n=16)=>{
 const map=new Map(),fusion=new Fusion({cell:.025,maxDepth:4,robust:true,rolling:true})
 const t=new Matrix4().makeRotationY(frame.yaw).setPosition(frame.x,frame.y,frame.z)
 for(let i=0;i<n;i++){
   const a=offset+i*.26,f=simulate([1.98*Math.sin(a),1.28+.18*Math.cos(2*a),1.98*Math.cos(a)],[0,.15,0],boxes,100*i+Math.round(offset*100),96,80,.008)
   f.pose=new Matrix4().fromArray(f.pose).premultiply(t).toArray()
   for(const p of fusion.update(f).patches)map.set(p.id,p)
 }
 return features(map.values(),frame)
}

test('independent rolling meshes from noisy depth agree across different camera paths and XR origins',()=>{
  const host=area(identity,0)
  for(const [yaw,offset] of [[1.83,.42],[.25,1.15],[-1.1,2.4],[2.5,.15]]){
    const guestFrame={...frame,yaw}
    const guest=area(guestFrame,offset)
    const rounded=host.map(p=>vec(p).multiplyScalar(100).round().multiplyScalar(.01))
    const f=match(guest,rounded)
    assert.ok(f)
    near(project(f,guestFrame),identity,.045)
    assert.ok(Math.abs(angle(f.yaw+yaw))<.035)
  }
})
const vec=p=>new Vector3().copy(p)
const near=(p,q,d=.01)=>assert.ok(vec(p).distanceTo(q)<d,JSON.stringify({p,q}))
const points=Array.from({length:26},(_,i)=>({x:1.4*Math.cos(2.4*i),z:Math.sin(1.7*i),y:.2+(i*7%11)*.064}))
const pose={ride:'crawler',position:new Vector3(.3,1,.12),yaw:-2.5,pitch:.1,roll:-.2,
  pivot:new Quaternion().setFromAxisAngle(new Vector3(1,0,0),1.1),airborne:true,
  motion:{velocity:new Vector3(.32,0,-.8),boost:true,descending:false}}

test('compact poses rotate velocity and orientation, preserve jumps, and reject malformed input',()=>{
  const words=Int16Array.from(encodePose(pose,frame))
  assert.equal(words.byteLength,26)
  const p=decodePose(words,0)
  near(p.position,project(frame,pose.position))
  near(project(inverse(frame),p.position),pose.position)
  near(p.motion.velocity,project({...identity,yaw:frame.yaw},pose.motion.velocity))
  assert.ok(Math.abs(angle(p.yaw-frame.yaw-pose.yaw))<.001)
  assert.ok(p.pivot.angleTo(pose.pivot)<.001 && p.airborne && p.motion.boost)
  assert.equal(decodePose(words.slice(1),0),undefined)
  words.fill(0)
  assert.equal(decodePose(words,0),undefined)
})

test('relief from separate partial scans with different sampling, noise and outliers',()=>{
  function scene(list,transform,count){
    return list.map((p,i)=>{
      const q=project(transform,p),x=q.x+.012*Math.sin(i),y=q.y+.015*Math.cos(i),z=q.z
      const positions=[]
      for(let j=0;j<count;j++){
        const a=y-j*.2/count,b=a-.2/count
        positions.push(x,a,z,x+.018,a,z,x,b,z)
      }
      return {positions:new Float32Array(positions)}
    })
  }
  const guest=features(scene(points.slice(0,22),identity,9),identity)
  const host=features(scene(points.slice(5),frame,7),frame)
  const f=match(guest,host)
  assert.ok(f)
  for(const p of points)near(project(f,p),project(frame,p),.05)
  assert.equal(match(guest,host.map((p,i)=>({...p,y:i*.9}))),undefined)
})

test('flat, linear and symmetric scans do not establish an arbitrary origin',()=>{
  assert.deepEqual(features([{positions:[0,0,0,1,0,0,0,0,1]}],identity),[])
  const line=points.map((_,x)=>({x:x*.2,y:.8,z:0}))
  const circle=points.map((_,i)=>({x:Math.cos(i*Math.PI/13),y:0,z:Math.sin(i*Math.PI/13)}))
  for(const list of [[],line,circle])assert.equal(match(list,list),undefined)
})

test('hold a lock through gaps, reject isolated jumps and reacquire a changed frame',()=>{
  const a=new Alignment()
  a.observe(frame,identity,0)
  assert.equal(a.frame,undefined)
  a.observe(frame,identity,1)
  a.observe(undefined,identity,6000)
  a.observe(identity,identity,7000)
  assert.deepEqual(a.frame,frame)
  a.observe(undefined,identity,8000)
  for(let i=0;i<3;i++)a.observe(identity,identity,9000+i)
  assert.deepEqual(a.frame,identity)
  assert.equal(a.confirmed,9002)
})

test('two shared spots work on flat ground and reject baseline errors',()=>{
  const a=[identity,{x:1,y:0,z:0}],b=a.map(p=>project(frame,p))
  near(manual(a,b),frame)
  assert.equal(manual(a,[b[0],b[0]]),undefined)
  assert.equal(manual(a,[b[0],{...b[1],y:1}]),undefined)
  const key=roomKey()
  assert.equal(invitation('#play='+key),key)
  assert.equal(invitation('#play='+key+'/extra'),undefined)
})

function player(){
  const nodes=new Map()
  const el=id=>{if(!nodes.has(id))nodes.set(id,{});return nodes.get(id)}
  return new Multiplayer(new Scene(),el,{snapshot:()=>[0],ride:()=>'crawler',down:()=>false,busy:()=>false,apply:()=>{},fire:()=>{}},()=>{})
}
test('free roam relays aligned rides through the host, never echoes self or sends terrain',()=>{
  const host=player(),a=player(),b=player(),packets=[]
  const wire=(to,from)=> (slot,words)=>{
    packets.push(words)
    to[slot].receive(from,Int16Array.from(words))
    return true
  }
  host.room={host:true,slots:[1,2],send:wire({1:a,2:b},0)}
  a.room={host:false,slots:[0],send:wire([host],1)}
  b.room={host:false,slots:[0],send:wire([host],2)}
  const tick=(p,r)=>{p.nextSend=0;p.tick(.03,{transform:{matrix:new Array(16).fill(0)}},new Map(),.02,r,-1)}
  tick(host,pose)
  tick(a,pose)
  assert.equal(host.party.length,0)
  a.fixed=frame;b.fixed=identity
  tick(a,pose)
  tick(b,{...pose,ride:'robot'})
  tick(host,pose)
  assert.equal(host.party.length,2)
  near(host.party[0].position,project(frame,pose.position))
  assert.deepEqual([...a.remotes.keys()],[0,2])
  assert.deepEqual([...b.remotes.keys()],[0,1])
  assert.equal(a.remotes.get(2).pose.ride,'robot')
  near(b.remotes.get(1).pose.position,project(frame,pose.position))
  assert.ok(packets.every(p=>p.length<=35))
  const n=packets.length
  tick(host,pose)
  assert.equal(packets.length,n,'stationary suppression')
  for(const r of host.remotes.values())r.at=-5000
  tick(host,pose)
  assert.equal(host.party.length,0)
  assert.ok([...host.models.values()].every(m=>!m.root.visible))
})

function game(mode,ride='robot'){
  const map=new Map(),host=new Vector3()
  for(let i=-12;i<12;i++)for(let j=-12;j<12;j++){
    const x=i*.16,z=j*.16
    map.set(map.size,{positions:[x,0,z,x+.16,0,z,x+.16,0,z+.16,x,0,z,x,0,z+.16,x+.16,0,z+.16]})
  }
  const r=new Round(),guest={...pose,ride,id:1,position:new Vector3(0,0,-1),
    motion:{velocity:new Vector3(),boost:false,descending:false}}
  r.start(mode,ride,30)
  const tick=(t,party=[guest])=>r.update(t,host,host,map,.02,undefined,party)
  tick(0)
  return {r,guest,host,tick,map}
}

test('race resolves a single claim, excludes stunned players, and ends on the host clock',()=>{
  const {r,guest,host,tick}=game('race')
  r.shoot(host,0)
  assert.ok(r.arena.stunned(1))
  guest.position.copy(r.target.position)
  tick(300)
  assert.equal(r.points,0)
  tick(1550)
  assert.equal(r.arena.scores[1],1)
  host.copy(r.target.position)
  guest.position.copy(host)
  tick(2100)
  assert.equal(r.points,2)
  assert.deepEqual(r.arena.scores,[1,1,0,0])
  tick(30100)
  assert.ok(r.finished)
})

test('deathmatch credits the shooter, grants protection and restores control before vulnerability',()=>{
  const {r,host,guest,tick}=game('deathmatch')
  r.shoot(guest.position,Math.PI,1)
  assert.ok(r.arena.stunned(0))
  r.shoot(host,0)
  assert.equal(r.arena.scores[0],0)
  tick(1700)
  assert.ok(!r.arena.stunned(0))
  r.shoot(guest.position,Math.PI,1)
  assert.equal(r.arena.scores[1],1)
  tick(3150)
  r.shoot(guest.position,Math.PI,1)
  assert.equal(r.arena.scores[1],2)
  assert.equal(r.ammo,8)
  assert.equal(r.arena.standings,'P2 · 2   P1 · 0')
})

test('derby guest can ram twice, boost or land on a rival, without scoring repeated hits',()=>{
  for(const kind of ['ram','boost','jump']){
    const {r,guest,tick}=game('deathmatch','crawler')
    guest.position.set(0,kind==='jump'?.1:0,-.25)
    guest.motion.velocity.z=1
    guest.motion.boost=kind==='boost'
    guest.motion.descending=kind==='jump'
    tick(50)
    assert.equal(r.arena.stunned(0),kind!=='ram')
    tick(800)
    tick(1000)
    assert.equal(r.arena.scores[1],1)
  }
})

test('flag follows a carrier, drops on a hit or lost guest and scores only at the goal',()=>{
  const {r,host,guest,tick}=game('flag')
  assert.ok(r.target.visible && r.flag.visible)
  guest.position.copy(r.flag.position)
  tick(100)
  assert.equal(r.arena.carrier,1)
  tick(200,[])
  assert.equal(r.arena.carrier,-1)
  tick(300)
  const yaw=Math.atan2(-guest.position.x,-guest.position.z)
  r.shoot(host,yaw)
  assert.equal(r.arena.carrier,-1)
  tick(2000)
  guest.position.copy(r.target.position)
  tick(2100)
  assert.equal(r.arena.scores[1],1)
  assert.ok(!r.flag.visible)
})

test('full snapshots restore late joiners, including pickups, effects, flags and scores',()=>{
  for(const mode of ['race','deathmatch','flag','trial','survival']){
    const {r,host,tick}=game(mode)
    tick(1200)
    r.shoot(host,0)
    const d=Int16Array.from(r.snapshot(true,false))
    assert.ok(validRound(d))
    assert.ok(!validRound(d.slice(0,10)))
    assert.ok(!validRound(Int16Array.from([...d,99,0,0,0,0])))
    const guest=new Round()
    guest.start(modes[d[0]],d[1]?'robot':'crawler',d[2])
    assert.equal(guest.mode,mode)
    guest.present(d)
    assert.deepEqual(guest.arena.scores,r.arena.scores)
    assert.equal(guest.arena.down,r.arena.down)
    assert.equal(guest.ammo,r.ammo)
    r.root.children.forEach((obj,i)=>{
      const copy=guest.root.children[i]
      assert.equal(copy.visible,obj.visible)
      if(obj.visible)near(copy.position,obj.position)
    })
  }
})
