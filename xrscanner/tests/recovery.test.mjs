import test from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Scene,Vector3} from 'three'
import {Multiplayer} from '../src/multiplayer.ts'
import {Room,refusals,savedRoom,saveRoom} from '../src/room.ts'
import {Round,modes,swapSeats,header,validRound} from '../src/round.ts'
import {identity,inverse,project} from '../src/alignment.ts'
import {network} from './fake-peer.mjs'

// One storage per phone. The tests switch it before a phone acts.
const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}}
const still=()=>({velocity:new Vector3(),boost:false,descending:false})
const flat=new Map()
for(let i=-14;i<14;i++)for(let j=-14;j<14;j++){
  const x=i*.16,z=j*.16
  flat.set(flat.size,{positions:new Float32Array([x,0,z,x+.16,0,z,x+.16,0,z+.16,x,0,z,x,0,z+.16,x+.16,0,z+.16])})
}
const matrix=[1,0,0,0, 0,1,0,0, 0,0,1,0, 0,1,0,1]

// A phone as PlayMenu runs it, reduced to the round.
function phone(net,x=0){
  const nodes=new Map(),storage=store(),fired=[]
  const el=id=>{if(!nodes.has(id))nodes.set(id,{classList:{toggle(){}}});return nodes.get(id)}
  const me={storage,fired,round:undefined,replaced:[],resumed:0,el,applied:0,
    pose:{ride:'robot',position:new Vector3(x,0,0),yaw:0,pitch:0,roll:0,pivot:new Quaternion(),airborne:false,motion:still()}}
  const create=()=>{
    me.net=new Multiplayer(new Scene(),el,{
      snapshot:()=>me.round?.snapshot(false,false)??[0],ride:()=>me.round?.ride??'robot',busy:()=>false,title:()=>'',
      down:()=>false,gun:()=>0,team:()=>-1,
      apply:d=>{me.applied++;me.net.revision=d[0]},
      fire:(pose,slot,action)=>fired.push([slot,action]),
      replaced:(id,kicked)=>{me.replaced.push(id);me.round?.vacate(id,!kicked)},
      resume:saved=>me.resume(saved)
    },()=>{})
    me.net.load=async()=>net.Peer
  }
  me.resume=saved=>{
    me.resumed++
    me.net.start(undefined,{resume:saved})
    me.round=undefined
    if(saved.round){me.round=new Round();assert.ok(me.round.restore(saved.round))}
    me.net.revision=saved.revision+1
    me.net.prepare(true)
  }
  me.act=f=>{globalThis.sessionStorage=storage;return f()}
  me.start=(...a)=>me.act(()=>me.net.start(...a))
  me.tick=()=>me.act(()=>{
    if(me.off)return
    if(me.net.guest && !me.net.fixed && !me.loose)me.net.fixed=identity
    if(me.round && !me.net.phase && me.net.room?.host)me.round.update(performance.now(),me.pose.position,me.pose.position,flat,.02,still(),me.net.party)
    me.net.tick(.02,{transform:{matrix}},flat,.02,me.pose,0)
  })
  // The page is gone. Nothing gets sent, storage stays.
  me.crash=hold=>{me.net.room.peer?.die(hold);clearInterval(me.net.room.timer);me.net.room.stopped=true;me.off=true}
  me.reload=()=>{create();me.off=false}
  create()
  return me
}
function table(...phones){
  const timer=setInterval(()=>{for(const p of phones)p.tick()},20)
  return {
    async until(check,label,ms=9000){
      const end=performance.now()+ms
      while(!check()){
        assert.ok(performance.now()<end,label+' '+phones.map(p=>p.el('roomStatus').textContent).join(' / '))
        await new Promise(r=>setTimeout(r,15))
      }
    },
    end(){
      clearInterval(timer)
      for(const p of phones)p.act(()=>p.net.leave(true))
    }
  }
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms))

test('every press arrives exactly once on a lossy network that reorders packets',async()=>{
  const net=network({latency:30,jitter:60,loss:.3}),host=phone(net),guest=phone(net,1),t=table(host,guest)
  try{
    host.start()
    guest.start(host.net.room.key)
    await t.until(()=>host.net.party.length===1 && guest.net.remotes.size===1,'Join')
    const order=['fire','trap','grenade','fire','pass','fire','trap','fire','grenade','pass','fire','fire']
    const drive=setInterval(()=>{guest.pose.position.x+=.01},20)
    for(const action of order){guest.net.requestShot(action);await sleep(170)}
    await sleep(500)
    clearInterval(drive)
    assert.ok(net.lost>5)
    assert.deepEqual(host.fired.map(f=>f[1]),order)
    assert.equal(guest.net.actions.length,0,'all confirmed')
    assert.ok(host.net.room.rtt(1)>40 && host.net.room.rtt(1)<700)
  }finally{t.end()}
})

test('a press from a ride that stands still is repeated until it is confirmed',async()=>{
  const net=network({latency:20}),host=phone(net),guest=phone(net,1),t=table(host,guest)
  try{
    host.start();guest.start(host.net.room.key)
    await t.until(()=>host.net.party.length===1 && guest.net.remotes.size,'Join')
    await sleep(200)
    net.loss=.6
    for(let i=0;i<8;i++){guest.net.requestShot('fire');await sleep(230)}
    net.loss=0
    await sleep(300)
    assert.equal(host.fired.length,8)
  }finally{t.end()}
})

test('a stalled press expires instead of firing late',async()=>{
  const net=network(),host=phone(net),guest=phone(net,1),t=table(host,guest)
  try{
    host.start();guest.start(host.net.room.key)
    await t.until(()=>host.net.party.length===1 && guest.net.remotes.size,'Join')
    net.latency=900
    guest.net.requestShot('fire')
    await sleep(700)
    assert.equal(guest.net.actions.length,0)
  }finally{t.end()}
})

test('moving rides are shown where they are now, not where the packet saw them',async()=>{
  const net=network({latency:60,jitter:20}),host=phone(net),guest=phone(net,0),t=table(host,guest)
  try{
    host.start();guest.start(host.net.room.key)
    guest.pose.motion.velocity.x=.8
    const start=performance.now()
    const drive=setInterval(()=>{guest.pose.position.x=(performance.now()-start)*.0008},5)
    await t.until(()=>host.net.party.length===1,'Join')
    await sleep(900)
    let error=0,raw=0
    for(let i=0;i<30;i++){
      const x=(performance.now()-start)*.0008
      error+=Math.abs(host.net.party[0].position.x-x)/30
      raw+=Math.abs(host.net.remotes.get(1).pose.position.x-x)/30
      await sleep(17)
    }
    clearInterval(drive)
    assert.ok(error<.03 && raw>.055,JSON.stringify({error,raw}))
  }finally{t.end()}
})

test('a guest who reloads gets the same seat and score back, a new guest does not take it',async()=>{
  const net=network(),host=phone(net),a=phone(net,1),b=phone(net,-1),t=table(host,a,b)
  try{
    host.start()
    host.round=new Round();host.round.start('deathmatch','robot',240)
    a.start(host.net.room.key)
    await t.until(()=>host.net.party.length===1,'Join')
    host.round.arena.scores[1]=4
    const {key}=host.net.room
    a.crash(300)
    await t.until(()=>host.net.room.missing.length===1,'Notice the loss',7500)
    await t.until(()=>/P2 lost connection/.test(host.net.toast),'Say so',500)
    b.start(key)
    await t.until(()=>host.net.party.some(p=>p.id===2),'Second guest gets a free seat')
    a.reload()
    a.act(()=>{
      const saved=a.net.saved
      assert.ok(saved && !saved.host && saved.key===key)
      a.net.start(key)
    })
    await t.until(()=>host.net.party.some(p=>p.id===1) && a.net.slot===1,'Return')
    assert.equal(host.round.arena.scores[1],4)
    assert.ok(!host.replaced.slice(1).includes(1))
    // Leaving on purpose gives the seat up, but whoever comes back goes on
    // with the same points.
    a.act(()=>a.net.leave(true))
    await t.until(()=>!host.net.room.seats.some(([i])=>i===1),'Goodbye',1500)
    assert.equal(a.act(()=>a.net.saved),undefined,'nothing to offer')
    a.start(key)
    await t.until(()=>host.net.party.some(p=>p.id===1) && a.net.slot===1,'Changed their mind')
    assert.equal(host.round.arena.scores[1],4)
  }finally{t.end()}
})

test('a host who reloads continues the round, and guests align to its new origin',async()=>{
  const net=network(),host=phone(net),guest=phone(net,1),t=table(host,guest)
  try{
    host.start()
    host.round=new Round();host.round.start('deathmatch','robot',240)
    guest.start(host.net.room.key)
    await t.until(()=>guest.net.lastRound,'Join')
    host.round.arena.scores[0]=2;host.round.arena.scores[1]=5
    await sleep(1200)
    const {key}=host.net.room,frame=guest.net.hostFrame,aligned=guest.net.alignment
    host.crash(0)
    await sleep(300)
    host.reload()
    const saved=host.act(()=>host.net.saved)
    assert.ok(saved.host && saved.key===key)
    host.act(()=>host.resume(saved))
    await t.until(()=>host.net.party.length===1 && guest.net.hostFrame!==frame,'Resume')
    assert.deepEqual(host.round.arena.scores,[2,5,0,0])
    assert.ok(host.round.elapsed>.4)
    assert.notEqual(guest.net.alignment,aligned)
    assert.equal(guest.resumed,0)
    await t.until(()=>host.net.phase===0,'Goes on without anyone tapping Ready',6000)
  }finally{t.end()}
})

test('a guest takes over a lost host under the same invite, and the old host returns as a guest',async()=>{
  const net=network(),host=phone(net),a=phone(net,1),b=phone(net,-1),t=table(host,a,b)
  try{
    host.start()
    const {key}=host.net.room
    host.round=new Round();host.round.start('deathmatch','robot',240)
    a.start(key)
    await t.until(()=>a.net.slot===1,'First')
    b.start(key)
    await t.until(()=>b.net.slot===2 && host.net.party.length===2,'Second')
    host.round.arena.scores=[7,3,1,0]
    await sleep(1200)
    // The server still blocks the name when the first claim comes.
    host.crash(19000)
    // Whoever asks first once the name is free.
    const next=()=>[a,b].find(p=>p.net.room.host && p.net.party.length===1 && p.net.room.ready)
    await t.until(next,'Take over',45000)
    const heir=next(),other=heir===a?b:a,seat=heir===a?1:2,scores=heir===a?[3,7,1,0]:[1,3,7,0]
    assert.equal(heir.net.room.key,key)
    assert.ok(!other.net.room.host && other.net.slot===3-seat)
    assert.deepEqual(heir.round.arena.scores,scores)
    // Before its guest seat can go to someone else, the old host is back.
    host.reload()
    host.act(()=>host.resume(host.net.saved))
    await t.until(()=>!host.net.room.host && host.net.slot===seat && heir.net.party.length===2,'Old host rejoins',20000)
    assert.deepEqual(heir.round.arena.scores,scores)
    assert.equal([host,a,b].filter(p=>p.net.room.host).length,1)
  }finally{t.end()}
})

test('a host who leaves hands the room on, and everyone stays lined up',async()=>{
  const net=network(),host=phone(net),a=phone(net,1),b=phone(net,-1),t=table(host,a,b)
  const fa={x:1.2,y:.1,z:-.6,yaw:2.9},fb={x:-.7,y:-.05,z:2,yaw:-2.6}
  const lined=(p,f)=>{p.loose=true;p.net.fixed=undefined;p.net.alignment.frame=f;p.net.alignment.rough=false}
  try{
    host.start()
    const {key}=host.net.room
    host.round=new Round();host.round.start('deathmatch','robot',240)
    a.start(key)
    await t.until(()=>a.net.slot===1 && a.net.lastRound,'First')
    b.start(key)
    await t.until(()=>b.net.slot===2 && b.net.lastRound && host.net.party.length===2,'Second')
    lined(a,fa);lined(b,fb)
    host.round.arena.scores=[7,3,1,0]
    await sleep(600)
    const frame=b.net.hostFrame,since=performance.now()
    host.act(()=>host.net.leave(true))
    await t.until(()=>a.net.room.host && a.net.party.length===1,'Hand over',6000)
    assert.ok(performance.now()-since<5000)
    assert.equal(a.net.room.key,key)
    assert.deepEqual(a.round.arena.scores,[3,7,1,0])
    await t.until(()=>b.net.hostFrame!==frame && b.net.alignment.frame,'Lined up',3000)
    // The same spot of the room, seen by both.
    const p={x:.4,y:.2,z:1.3},old=project(fb,p),want=project(inverse(fa),old),got=project(b.net.alignment.frame,p)
    assert.ok(Math.hypot(want.x-got.x,want.y-got.y,want.z-got.z)<.01,JSON.stringify([want,got]))
    assert.ok(b.net.alignment.rough,'corners may still correct it')
    await t.until(()=>a.net.phase===0 && !b.net.phase,'Goes on by itself',6000)
    assert.ok(performance.now()-since<12000)
  }finally{t.end()}
})

test('whoever leaves, for a while or for good, the others go on and a return is welcome',async()=>{
  for(const good of [false,true]){
    const net=network(),host=phone(net),guest=phone(net,1),t=table(host,guest)
    try{
      host.start()
      const {key}=host.net.room
      host.round=new Round();host.round.start('deathmatch','robot',240)
      guest.start(key)
      await t.until(()=>guest.net.slot===1 && guest.net.lastRound,'Join')
      host.round.arena.scores=[7,3,0,0]
      await sleep(400)
      host.act(()=>host.net.leave(good))
      await t.until(()=>guest.net.room.host && guest.net.room.ready,'Carries on',3000)
      assert.deepEqual(guest.round.arena.scores,[3,7,0,0])
      // Leaving for good offers no way back, but the invite still works.
      const saved=host.act(()=>host.net.saved)
      assert.equal(!!saved,!good)
      if(good)host.start(key);else host.act(()=>host.resume(saved))
      await t.until(()=>guest.net.party.length===1 && host.net.guest && host.net.slot===1,'Back')
      assert.deepEqual(guest.round.arena.scores,[3,7,0,0])
    }finally{t.end()}
  }
})

test('the connection survives without display frames and notices a dead one quickly',async()=>{
  const net=network(),host=phone(net),guest=phone(net,1),t=table(host,guest)
  try{
    host.start();guest.start(host.net.room.key)
    await t.until(()=>host.net.party.length===1,'Join')
    host.off=guest.off=true
    await sleep(6500)
    assert.ok(host.net.room.slots.length===1 && guest.net.room.slots.length===1,'heartbeats')
    host.off=guest.off=false
    guest.net.room.peer.channels.at(-1).other.dataChannel.bufferedAmount=1e6
    guest.net.room.peer.channels.at(-1).dataChannel.bufferedAmount=1e6
    const since=performance.now()
    await t.until(()=>guest.net.room.peer.channels.length>1 && host.net.party.length===1 && guest.net.room.slots.length,'Reconnect',9000)
    assert.ok(performance.now()-since<8500)
    assert.equal(guest.net.slot,1)
  }finally{t.end()}
})

test('a full room, another version and a duplicate tab get a clear answer',async()=>{
  const net=network(),host=phone(net),t=table(host)
  const listener={receive(){},dropped(){},opened(){}},rooms=[]
  const join=(options={})=>{const r=new Room(host.net.room.key,listener,{load:async()=>net.Peer,...options});rooms.push(r);return r}
  try{
    host.start()
    await t.until(()=>host.net.room.ready,'Open')
    const first=join()
    join();join()
    await t.until(()=>host.net.room.slots.length===3,'Three guests')
    const late=join()
    await t.until(()=>late.notice===refusals[1],'Full')
    assert.equal(late.error,'')
    const twin=join({token:first.token})
    await t.until(()=>first.error===refusals[3],'Replaced')
    await t.until(()=>twin.slots.length===1,'Twin')
    assert.equal(host.net.room.slots.length,3)
    const raw=new net.Peer('old-version')
    let answer
    raw.on('open',()=>{
      const c=raw.connect('xr-play-'+host.net.room.key,{label:'xr-play-',serialization:'raw',metadata:{protocol:3}})
      c.on('data',d=>{answer=[...new Int16Array(d)]})
    })
    await t.until(()=>answer,'Version')
    assert.deepEqual(answer.slice(3),[6,2])
    await t.until(()=>/another version/.test(host.el('roomMessage').textContent),'The host hears of it as well')
  }finally{
    for(const r of rooms)r.close()
    t.end()
  }
})

test('a goodbye that gets lost is said again, so the next one finds a free seat',async()=>{
  const {virtualTime}=await import('./virtual.mjs'),time=virtualTime(),net=network(),phones=[0,1,2,3].map(()=>phone(net))
  const [host,...guests]=phones,tick=setInterval(()=>{for(const p of phones)p.tick()},50)
  try{
    host.start()
    await time.run(1000)
    for(const g of guests)g.start(host.net.room.key)
    await time.run(3000)
    assert.equal(host.net.room.slots.length,3)
    net.loss=1
    guests[2].act(()=>guests[2].net.leave(true))
    setTimeout(()=>{net.loss=0},100)
    await time.run(1500)
    assert.deepEqual(host.net.room.missing,[],'nobody is expected back')
    const next=phone(net);phones.push(next);next.start(host.net.room.key)
    await time.run(1500)
    assert.equal(next.net.slot,3)
    assert.equal(next.net.room.notice,'')
  }finally{clearInterval(tick);for(const p of phones)p.act(()=>p.net.leave(true));time.restore()}
})

test('networks that let nothing through are told apart from a room that is not there',async()=>{
  const {virtualTime}=await import('./virtual.mjs'),time=virtualTime(),net=network()
  net.walled=true
  const host=phone(net),guest=phone(net),tick=setInterval(()=>{host.tick();guest.tick()},50)
  try{
    host.start()
    await time.run(1000)
    guest.start(host.net.room.key)
    await time.run(6000)
    assert.ok(!guest.net.room.blocked && !/no way/.test(guest.el('roomStatus').textContent),'not too early')
    await time.run(30000)
    assert.ok(guest.net.room.blocked>1)
    assert.match(guest.el('roomStatus').textContent,/no way to it/)
    assert.match(guest.el('roomMessage').textContent,/same Wi-Fi/)
    assert.match(host.el('roomMessage').textContent,/get through.*same Wi-Fi/)
    assert.match(guest.net.mood,/hotspot/)
    // It keeps trying where the room is, so a change of network is enough.
    assert.equal(guest.net.room.turn,0)
    net.walled=false
    await time.run(16000)
    assert.equal(guest.net.room.slots.length,1)
    assert.equal(guest.net.room.blocked+host.net.room.blocked,0)
    assert.ok(!/Wi-Fi/.test(guest.el('roomMessage').textContent+host.el('roomMessage').textContent+host.net.mood))
    // No server at all.
    const lone=phone(net);lone.net.load=async()=>net.peerFor({up:false,peers:new Set()})
    lone.start('0123456789abcdef01234567')
    for(let i=0;i<20;i++){await time.run(1000);lone.tick()}
    assert.match(lone.el('roomStatus').textContent,/No connection to the server/)
    lone.act(()=>lone.net.leave())
  }finally{clearInterval(tick);for(const p of [host,guest])p.act(()=>p.net.leave(true));time.restore()}
})

test('the fullest possible round still reaches the guests',async()=>{
  const net=network(),host=phone(net),guest=phone(net,1),t=table(host,guest)
  try{
    host.start();guest.start(host.net.room.key)
    await t.until(()=>guest.net.slot===1,'Join')
    host.round=new Round()
    host.round.update=()=>{}
    for(const mode of modes.slice(1)){
      host.round.start(mode,'robot',60)
      for(const o of host.round.pieces)o.visible=true
      const words=host.round.snapshot(false,false)
      assert.ok(validRound(Int16Array.from(words)),mode)
      guest.net.lastRound=undefined
      await t.until(()=>guest.net.lastRound?.[0]===words[0],mode+' '+words.length*2+' bytes',2000)
    }
  }finally{t.end()}
})

test('swapping seats keeps scores and sets with their players',()=>{
  const r=new Round()
  r.start('flag','robot',60)
  r.arena.scores=[1,2,3,4];r.arena.joined=0b0111;r.arena.red=0b0100
  const d=swapSeats(r.snapshot(false,false),2)
  assert.equal(d.length,header)
  assert.ok(validRound(Int16Array.from(d)))
  assert.deepEqual(d.slice(14,18),[3,2,1,4])
  assert.equal(d[11],0b0111)
  assert.equal(d[18],0b0001)
})
