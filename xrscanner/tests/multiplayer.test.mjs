import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Quaternion,Scene,Matrix4} from 'three'
import {simulate} from '../src/demo.ts'
import {Fusion} from '../src/fusion.ts'
import {GameScan} from '../src/gameScan.ts'
import {Ground} from '../src/ground.ts'
import {Round,header,modes,validRound} from '../src/round.ts'
import {Alignment,angle,features,identity,inverse,manual,project} from '../src/alignment.ts'
import {match} from '../src/match.ts'
import {decodePose,encodePose} from '../src/poses.ts'
import {Multiplayer} from '../src/multiplayer.ts'
import {invitation,roomKey,newer} from '../src/room.ts'

const frame={x:1.75,y:-.74,z:-2.32,yaw:1.83}
const boxes=[[-2,-.08,-2,2,0,2],[-1.2,0,-.8,-.72,.39,-.24],[.2,0,-1,.86,.54,-.58],[.72,0,.39,1.14,.28,.96],[-.61,0,.42,-.45,.64,.78]]
const area=(frame,offset,n=16,game=false)=>{
 const map=new Map(),fusion=new Fusion({cell:.025,maxDepth:4,robust:true,rolling:true})
 const t=new Matrix4().makeRotationY(frame.yaw).setPosition(frame.x,frame.y,frame.z)
 const scan=game?new GameScan():undefined,ground=new Ground()
 for(let i=0;i<n;i++){
   const a=offset+i*.26,f=simulate([1.98*Math.sin(a),1.28+.18*Math.cos(2*a),1.98*Math.cos(a)],[0,.15,0],boxes,100*i+Math.round(offset*100),96,80,.008)
   f.pose=new Matrix4().fromArray(f.pose).premultiply(t).toArray()
   if(scan)ground.apply(scan.update(f,[frame.x,frame.z]).changes)
   else for(const p of fusion.update(f).patches)map.set(p.id,p)
 }
 return features(game?ground:map.values(),frame)
}

test('standalone point columns align across independent guest scans without a mesh',()=>{
  const host=area(identity,0,16,true).map(p=>vec(p).multiplyScalar(100).round().multiplyScalar(.01))
  for(const [yaw,offset] of [[1.83,.42],[.25,1.15],[-1.1,2.4],[2.5,.15]]){
    const guestFrame={...frame,yaw}
    const f=match(area(guestFrame,offset,16,true),host)
    assert.ok(f)
    near(project(f,guestFrame),identity,.045)
    assert.ok(Math.abs(angle(f.yaw+yaw))<.035)
  }
})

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
  assert.equal(words.byteLength,30)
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
  const el=id=>{if(!nodes.has(id))nodes.set(id,{classList:{toggle(){}}});return nodes.get(id)}
  return new Multiplayer(new Scene(),el,{title:()=>'',snapshot:()=>[0],ride:()=>'crawler',down:()=>false,busy:()=>false,apply:()=>{},fire:()=>{}},()=>{})
}
test('free roam relays aligned rides through the host, never echoes self or sends terrain',t=>{
  // A busy computer must not make anyone's pose look old.
  let clock=20000
  t.mock.method(performance,'now',()=>clock+=.5)
  const host=player(),a=player(),b=player(),packets=[]
  const wire=(to,from)=> (slot,words)=>{
    packets.push(words)
    to[slot].receive(from,Int16Array.from(words))
    return true
  }
  const extra={missing:[],rtt:()=>0,age:()=>0}
  host.hostFrame=1
  host.room={...extra,host:true,slots:[1,2],send:wire({1:a,2:b},0)}
  a.room={...extra,host:false,slots:[0],send:wire([host],1)}
  b.room={...extra,host:false,slots:[0],send:wire([host],2)}
  const tick=(p,r)=>{p.nextSend=0;p.tick(.03,{transform:{matrix:new Array(16).fill(0)}},new Map(),.02,r,-1)}
  tick(host,pose)
  tick(a,pose)
  assert.equal(host.party.length,0)
  a.fixed=frame;b.fixed=identity
  tick(a,pose)
  tick(b,{...pose,ride:'robot'})
  tick(host,pose)
  assert.equal(host.party.length,2)
  near(host.party[0].position,project(frame,pose.position),.08)
  assert.deepEqual([...a.remotes.keys()],[0,2])
  assert.deepEqual([...b.remotes.keys()],[0,1])
  assert.equal(a.remotes.get(2).pose.ride,'robot')
  near(b.remotes.get(1).pose.position,project(frame,pose.position))
  assert.ok(packets.every(p=>p.length<=50))
  const n=packets.length
  tick(host,pose)
  assert.equal(packets.length,n,'stationary suppression')
  for(const r of host.remotes.values())r.at=-9000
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

test('two flags drop on a hit or lost guest, return on defense and score only with home flag safe',()=>{
  const {r,guest,host,tick}=game('flag')
  const {field,arena}=r
  r.rules.base=false
  assert.ok(field.bases.every(o=>o.visible) && field.flags.every(o=>o.visible))
  assert.equal(arena.team(1),1)
  guest.position.copy(field.bases[0].position)
  tick(100)
  assert.equal(field.owners[0],1)
  guest.position.set(.4,0,-.55)
  tick(150)
  // Gone for good, not just for a moment.
  r.seen.clear()
  tick(200,[])
  assert.equal(field.owners[0],-1)
  assert.ok(field.dropped&1)
  near(field.flags[0].position,guest.position)
  guest.position.copy(field.bases[1].position)
  host.copy(field.flags[0].position)
  tick(300)
  assert.equal(field.dropped,0)
  host.set(0,0,0)
  guest.position.copy(field.bases[0].position)
  tick(350)
  r.shoot(host,Math.PI)
  tick(400)
  assert.ok(arena.stunned(1) && (field.dropped&1))
  tick(2200)
  assert.equal(field.owners[0],1)
  host.copy(field.bases[1].position)
  tick(2300)
  guest.position.copy(field.bases[1].position)
  tick(2400)
  assert.deepEqual(field.score,[0,0])
  assert.equal(field.owners[1],0)
  arena.hit(1,0,false)
  tick(2500);tick(2600);tick(2700)
  assert.deepEqual(field.score,[0,1])
})

test('football drops at midfield, passes to a teammate and scores into either goal',()=>{
  for(const side of [0,1]){
    const {r,host,guest,tick}=game('football')
    const f=r.field,sidekick={...guest,id:2,position:new Vector3(.65,0,0)}
    const party=[guest,sidekick]
    assert.ok(f.ball.visible && f.ball.position.y>.4 && f.goals.every(g=>g.visible))
    guest.position.set(-.6,0,.4)
    host.set(0,0,.25)
    for(let i=1;i<=60;i++)tick(i*20,party)
    assert.equal(r.arena.team(2),0)
    r.act('pass',host,0)
    tick(1300,party)
    assert.ok(f.ball.position.x>.07)
    f.ball.position.set(0,.068,0)
    tick(1500,party)
    f.ball.position.set(0,.068,0)
    const p=side?guest.position:host
    p.set(0,0,side?-.22:.22)
    if(side)host.set(.6,0,0)
    r.act('fire',p,side?Math.PI:0,side)
    for(let i=1;i<45;i++)tick(1500+i*20,party)
    assert.equal(f.score[side],1)
    assert.equal(f.score[1-side],0)
  }
})

test('who drops out hangs in the air for a moment, keeps the flag and can not be hit',()=>{
  const {r,guest,tick}=game('flag'),{field,arena}=r
  r.rules.base=false
  guest.position.copy(field.bases[0].position)
  tick(100)
  guest.position.set(.4,0,-.55)
  tick(150)
  for(let t=200;t<3900;t+=100)tick(t,[])
  assert.equal(field.owners[0],1)
  assert.ok(!arena.hit(0,1,true) && !arena.stunned(1))
  for(let t=3900;t<4600;t+=100)tick(t,[])
  assert.equal(field.owners[0],-1)
  // Another one knows nothing of that.
  r.start('flag','robot',60)
  tick(5000,[])
  assert.ok(!arena.players.some(p=>p.id===1))
})

test('best of three pauses on missing opposition, breaks ties and ends after two wins',()=>{
  const {r,tick}=game('football')
  r.field.bestOf=3
  r.seen.clear()
  tick(100,[])
  const elapsed=r.elapsed
  tick(11000,[])
  assert.equal(r.elapsed,elapsed)
  tick(11100)
  tick(42000)
  assert.equal(r.field.winner,-1)
  assert.match(r.field.hint(0,true,r.elapsed,30),/Sudden death/)
  r.field.score[0]++
  tick(42100)
  assert.deepEqual(r.field.wins,[1,0])
  tick(45000)
  assert.equal(r.field.round,2)
  assert.deepEqual(r.field.score,[0,0])
  r.field.score[0]++
  tick(76000)
  assert.equal(r.finished,true)
  assert.equal(r.field.winner,0)
})

test('gun game awards three eliminations per stage then requires a close knife strike',()=>{
  const {r,guest,host,tick}=game('gunGame')
  r.rules.base=false
  guest.position.set(0,0,-.7)
  const order=[0,4,1,3,2,5]
  for(let n=0;n<15;n++){
    tick(3200*(n+1))
    assert.equal(r.gunFor(0),order[Math.floor(n/3)])
    r.shoot(host,0)
    assert.equal(r.arena.scores[0],n+1)
    assert.equal(r.gunFor(1),0)
  }
  tick(51200)
  r.shoot(host,0)
  assert.equal(r.finished,false)
  guest.position.z=-.26
  tick(52000)
  r.shoot(host,0)
  assert.equal(r.finished,true)
  assert.equal(r.arena.scores[0],16)
})

test('survival traps, timed grenade, flames and crawler barrels clear nearby enemies',()=>{
  for(const action of ['trap','grenade','flame','barrel']){
    const {r,host,tick}=game('survival',action==='barrel'?'crawler':'robot')
    const enemy=r.enemies[0]
    // It takes a few tries to find a place now and then.
    let from=0
    while(!enemy.visible && from<9000)tick(from+=50)
    assert.ok(enemy.visible)
    if(action==='trap'){
      r.act('trap',host,0)
      r.act('trap',host,0)
      assert.equal(r.gear.traps.filter(o=>o.visible).length,1)
      enemy.position.copy(host)
    }else if(action==='grenade'){
      r.act('grenade',host,0)
      tick(from+360)
      assert.ok(r.gear.bomb.position.y>.3)
      enemy.position.set(0,0,-1)
    }else if(action==='flame'){
      r.gun=3
      enemy.position.set(.25,0,-.68)
      r.shoot(host,0)
    }else{
      r.gear.barrel.visible=true
      r.gear.barrel.position.copy(host)
      enemy.position.set(.45,0,0)
    }
    tick(from+760)
    assert.equal(r.points,1,action)
    assert.equal(enemy.visible,false)
  }
})

test('full snapshots restore late joiners, including pickups, effects, flags and scores',()=>{
  for(const mode of modes.slice(1)){
    const {r,host,tick}=game(mode)
    tick(1200)
    r.shoot(host,0)
    const d=Int16Array.from(r.snapshot(true,false))
    assert.ok(validRound(d))
    assert.ok(!validRound(d.slice(0,10)))
    const end=d.length-(d[header-2]&63)
    assert.ok(!validRound(Int16Array.from([...d.slice(0,end),999,0,0,0,0,...d.slice(end)])))
    const guest=new Round()
    guest.start(modes[d[0]],d[1]?'robot':'crawler',d[2])
    assert.equal(guest.mode,mode)
    guest.present(d)
    assert.deepEqual(guest.arena.scores,r.arena.scores)
    assert.deepEqual(guest.field.score,r.field.score)
    assert.deepEqual(guest.field.owners,r.field.owners)
    assert.equal(guest.arena.red,r.arena.red)
    assert.equal(guest.arena.down,r.arena.down)
    assert.equal(guest.ammo,r.ammo)
    r.root.children.forEach((obj,i)=>{
      const copy=guest.root.children[i]
      assert.equal(copy.visible,obj.visible)
      if(obj.visible)near(copy.position,obj.position)
    })
  }
})

test('guest movement eases between snapshots but snaps on a reset',()=>{
  const {r,tick}=game('football')
  tick(1000)
  const guest=new Round()
  guest.start('football','robot',60)
  const sync=()=>guest.present(Int16Array.from(r.snapshot(false,false)))
  const ball=guest.field.ball.position
  sync()
  r.field.ball.position.x=.25
  sync()
  guest.renderGuest(.02)
  assert.ok(ball.x>0 && ball.x<.25)
  guest.renderGuest(.2)
  near(ball,r.field.ball.position)
  r.field.ball.position.x=-1
  sync()
  near(ball,r.field.ball.position)
})

test('the host can start without a guest who never gets ready, but not alone',()=>{
  const p=player()
  p.room={host:true,slots:[1,2]}
  p.prepare(true)
  const button=p.ui('playerReady'),remote=(id,ready)=>p.remotes.set(id,{pose,at:0,revision:0,ready})
  p.barrier(0,[1,2],true)
  p.barrier(7000,[1,2],true)
  assert.ok(button.hidden,'nobody else is ready')
  remote(1,true);remote(2,false)
  p.remotes.get(1).at=p.remotes.get(2).at=7000
  p.barrier(7100,[1,2],true)
  assert.ok(button.hidden)
  const later=t=>{for(const r of p.remotes.values())r.at=t;p.barrier(t,[1,2],true)}
  later(13200)
  assert.ok(!button.hidden && button.textContent==='Start now')
  assert.equal(p.phase,-1)
  button.onclick()
  later(13300)
  assert.equal(p.phase,18)
  later(15100)
  assert.equal(p.phase,0)
})

test('ordering wraps correctly and brief tracking glitches do not release an alignment',()=>{
  assert.ok(newer(0,32767) && !newer(32767,0) && !newer(10,10) && !newer(-1,5))
  const p=player()
  p.room={host:true,slots:[]}
  p.fixed=frame
  p.tracking(false,0);p.tracking(false,300)
  assert.ok(!p.trackingLost)
  assert.ok(!p.blind)
  // For a while the game goes on without it.
  p.tracking(false,400)
  assert.ok(p.blind && !p.trackingLost)
  for(let i=0;i<3;i++)p.tracking(true,450+i*20)
  assert.ok(!p.blind)
  p.tracking(false,1000);p.tracking(false,7900)
  assert.ok(p.blind)
  p.tracking(false,8100)
  assert.ok(p.trackingLost && !p.blind)
  for(let i=0;i<3;i++)p.tracking(true,8150+i*20)
  assert.ok(p.trackingLost)
  p.tracking(true,8220)
  assert.ok(!p.trackingLost && p.fixed===frame)
})

test('a guess stays a guess when another phone takes over',()=>{
  const near=(a,b)=>['x','y','z','yaw'].every(k=>Math.abs(a[k]-b[k])<.01)
  // What the new host says about itself, for a phone that is sure of its
  // place or not. The coordinates of the new host turn around those of the old.
  const run=(own,heir)=>{
    const g=player(),h=player(),old={x:.4,y:0,z:-1.1,yaw:.7}
    const extra={missing:[],rtt:()=>0,age:()=>0,slots:[0],host:false,send:()=>true}
    g.room={...extra};h.room={...extra}
    for(const p of [g,h])p.hostFrame=35
    if(own)g.guess=frame;else g.fixed=frame
    if(heir)h.guess=old;else h.fixed=old
    h.rebase(45)
    g.receive(0,Int16Array.from(h.bridge(h.line)))
    assert.equal(g.hostFrame,45)
    // Either way the game goes on where it was.
    const p=project(inverse(old),frame)
    assert.ok(near(g.transform,{...p,yaw:angle(frame.yaw-old.yaw)}),JSON.stringify(g.transform))
    return !!g.alignment.frame
  }
  assert.ok(run(false,false))
  assert.ok(!run(true,false))
  assert.ok(!run(false,true))
})
