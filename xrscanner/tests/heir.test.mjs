import test from 'node:test'
import assert from 'node:assert/strict'
import {inverse,project} from '../src/alignment.ts'
import {network} from './fake-peer.mjs'
import {Phone} from './fuzz.mjs'
import {virtualTime} from './virtual.mjs'

// The host leaves in the middle of a game. The next phone carries on with
// everything where it stands.
for(const mode of ['siege','flag','football','hill','tanks','paint'])test('a new host finds everything in its place: '+mode,async()=>{
  const time=virtualTime(),before=Math.random
  let s=977
  const random=()=>(s=s*16807%2147483647)/2147483647
  Math.random=random
  const net=network({latency:40,jitter:20,loss:.01,random}),sim={random,net,phones:[],pointer:1,after:(ms,f)=>setTimeout(f,ms)}
  let failure
  try{
    const {phones}=sim
    for(let i=0;i<3;i++){
      const p=new Phone(sim,i)
      phones.push(p);p.spot.set(i*.5-.5,1,.3)
      setTimeout(()=>setInterval(()=>{if(!failure)try{p.tick(time.now)}catch(e){failure=e}},1000/30),random()*16)
    }
    const [host,a,b]=phones
    const wait=async(done,label,ms=60000,each)=>{for(let t=0;t<ms;t+=50){await time.run(50);if(failure)throw failure;each?.();if(done())return t}assert.fail('No '+label)}
    host.menu();host.click('hostRoom')
    for(const p of [a,b])p.enter(host.room.key)
    // All of them have scanned the same part of the room.
    phones.forEach((p,i)=>Object.assign(p.frame,{x:.3*i-.3,z:.2*i}))
    await wait(()=>host.net.party.length===2 && a.net.transform && b.net.transform,'join')
    host.menu();host.choose('choice','robot');host.choose('mode',mode);host.choose('limit','240');host.click('startRound');host.click('closeRides')
    await wait(()=>[a,b].every(p=>p.play.round?.mode===mode),'round')
    const ready=()=>{for(const p of [a,b])p.click('playerReady')}
    await wait(()=>phones.every(p=>!p.net.phase) && host.play.round.started,'start',60000,ready)
    // A round is kept in the frame of its host.
    const things=(p,h=p)=>p.play.round.fixtures.map(o=>o.visible?{...project(h.frame,o.position),variant:o.userData.variant}:undefined)
    if(mode==='siege'){
      const {siege}=host.play.round,c=siege.core.position
      await wait(()=>siege.portals[0].visible,'way in')
      // A level one, a level three and one of another kind.
      for(const [k,i,x,z,v] of [[0,0,.35,0,0],[0,1,-.35,.1,2],[1,0,0,.4,1]]){
        const o=siege.towers[k][i]
        o.position.set(c.x+x,c.y,c.z+z);o.userData.variant=v;o.visible=true
      }
      siege.money=33
    }
    // Stars from the games before, which everyone hears of with a vote.
    for(const p of phones)p.play.ballot.wins=[1,2,3,0]
    if(mode==='flag'){host.play.round.field.wins=[1,0];host.play.round.field.score=[0,1]}
    // Some paint for everyone.
    if(mode==='paint')for(const [id,x,z,r] of [[0,1,1,.5],[1,-1,.5,.4],[2,.5,-1.2,.7]])host.play.round.turf.paint(id,{x,y:0,z},r)
    await time.run(mode==='paint'?5000:1500)
    const counts=[...host.play.round.turf.counts]
    const looks=p=>[p.net.who(p.net.slot),p.play.coat,p.play.round.arena.name(p.net.slot)],before2=new Map(phones.map(p=>[p,looks(p)]))
    const was=things(host),heir=phones.find(p=>p.net.slot===1),other=phones.find(p=>p.net.slot===2),old=heir.play.round,wave=host.play.round.siege.wave
    assert.ok(mode==='paint' || was.some(Boolean))
    host.menu();assert.ok(host.click('leaveRoom'))
    const mark={},note=(k,v)=>{if(v)mark[k]??=time.now-t0},t0=time.now
    const took=await wait(()=>heir.room?.host && heir.net.party.length===1 && other.net.transform && heir.play.round?.started && !heir.net.phase && !other.net.phase,'takeover',30000,()=>{note('host',heir.room?.host);note('party',heir.net.party.length===1);note('aligned',other.net.transform && other.net.hostFrame===heir.net.hostFrame);note('started',heir.play.round?.started);note('count',heir.net.phase>0);note('go',heir.net.room.host && !heir.net.phase)})
    if(process.env.SHOW)console.log(mode,mark)
    // The bugs have to find their way first, as at the start.
    assert.ok(took<(mode==='siege'?14000:7000),'took '+took)
    await time.run(600)
    const now=things(heir),seen=things(other,heir)
    // The crystal shows how much it can still take, the ways in may wait.
    was.forEach((o,i)=>{
      if(!o)return
      for(const q of [now[i],seen[i]]){
        assert.ok(q,'gone: '+i)
        assert.ok(Math.hypot(q.x-o.x,q.y-o.y,q.z-o.z)<.03,i+' moved by '+Math.hypot(q.x-o.x,q.z-o.z))
        assert.equal(q.variant,o.variant)
      }
    })
    assert.equal(now.filter(Boolean).length,was.filter(Boolean).length)
    // Everyone is still who they were, stars included.
    assert.deepEqual(heir.play.ballot.wins,[2,1,3,0])
    for(const p of [heir,other])assert.deepEqual(looks(p),before2.get(p))
    assert.deepEqual([heir.net.who(other.net.slot),other.net.who(0)],[before2.get(other)[0],before2.get(heir)[0]])
    const r=heir.play.round
    if(mode==='siege'){
      assert.ok(r.siege.wave>=wave-1)
      assert.ok(r.siege.money<33+40,'towers are not paid back as well: '+r.siege.money)
    }
    if(mode==='paint'){
      // Seats one and two swap, and a spot more or less gets lost in turning.
      const [x,y,z]=heir.play.round.turf.counts
      for(const [is,want] of [[x,counts[1]],[y,counts[0]],[z,counts[2]]])assert.ok(want>20 && Math.abs(is-want)<=.12*want+8,'paint '+is+' of '+want)
      const p=project(inverse(heir.frame),project(host.frame,{x:.5,y:0,z:-1.2}))
      assert.equal(heir.play.round.turf.whose(p),2)
    }
    if(mode==='flag'){assert.deepEqual(r.field.wins,[1,0]);assert.deepEqual(r.field.score,[0,1])}
    await time.run(4000)
    if(failure)throw failure
  }finally{Math.random=before;time.restore();delete globalThis.sessionStorage}
})

test('a host who leaves after a round leaves the vote to the others',async()=>{
  const time=virtualTime(),before=Math.random
  let s=31
  const random=()=>(s=s*16807%2147483647)/2147483647
  Math.random=random
  const net=network({latency:40,random}),sim={random,net,phones:[],pointer:1,after:(ms,f)=>setTimeout(f,ms)}
  let failure
  try{
    const {phones}=sim
    for(let i=0;i<3;i++){
      const p=new Phone(sim,i)
      phones.push(p);p.spot.set(i*.5-.5,1,.3)
      setTimeout(()=>setInterval(()=>{if(!failure)try{p.tick(time.now)}catch(e){failure=e}},1000/30),random()*16)
    }
    const [host,a,b]=phones
    const wait=async(done,label,each)=>{for(let t=0;t<60000;t+=50){await time.run(50);if(failure)throw failure;each?.();if(done())return}assert.fail('No '+label)}
    host.menu();host.click('hostRoom')
    for(const p of [a,b])p.enter(host.room.key)
    await wait(()=>host.net.party.length===2 && a.net.transform && b.net.transform,'join')
    host.menu();host.choose('mode','race');host.choose('limit','30');host.click('startRound');host.click('closeRides')
    await wait(()=>[a,b].every(p=>p.play.round?.mode==='race'),'round')
    await wait(()=>phones.every(p=>p.play.ended),'end',()=>{for(const p of [a,b])p.click('playerReady')})
    host.click('changeRound');host.menu();assert.ok(host.click('leaveRoom'))
    await wait(()=>[a,b].some(p=>p.room?.host) && [a,b].every(p=>p.play.ballot.open),'vote')
    await wait(()=>[a,b].every(p=>p.play.round?.started && !p.net.phase && !p.play.ended),'next game',()=>{for(const p of [a,b])p.click('ballot1')})
  }finally{Math.random=before;time.restore();delete globalThis.sessionStorage}
})

for(const loss of [.02,.15])test('a phone that drops off the network holds nobody up, and finds the others again: '+loss,async()=>{
  const time=virtualTime(),before=Math.random
  let s=77
  const random=()=>(s=s*16807%2147483647)/2147483647
  Math.random=random
  const net=network({latency:60,jitter:20,loss,random}),sim={random,net,phones:[],pointer:1,after:(ms,f)=>setTimeout(f,ms)}
  // The server keeps the name of a phone that went silent.
  net.hold=60000
  let failure
  try{
    const {phones}=sim
    for(let i=0;i<4;i++){
      const p=new Phone(sim,i)
      phones.push(p);p.spot.set(i*.5-.7,1,.3)
      setTimeout(()=>setInterval(()=>{if(!failure)try{p.tick(time.now)}catch(e){failure=e}},1000/30),random()*16)
    }
    const [host,a,b,late]=phones
    const wait=async(done,label,most=60)=>{for(let t=0;t<most*1000;t+=50){await time.run(50);if(failure)throw failure;if(done())return t/1000}assert.fail('No '+label)}
    host.menu();host.click('hostRoom')
    const {key}=host.room
    for(const p of [a,b])p.enter(key)
    await wait(()=>host.net.party.length===2 && a.net.transform && b.net.transform,'join')
    host.menu();host.choose('mode','deathmatch');host.choose('limit','240');host.click('startRound');host.click('closeRides')
    await wait(()=>[a,b].every(p=>p.play.round?.mode==='deathmatch'),'round')
    for(let i=0;i<60 && phones.slice(0,3).some(p=>p.net.phase);i++){for(const p of [a,b])p.click('playerReady');await time.run(200)}
    host.play.round.arena.scores=[5,3,1,0]
    await time.run(800)
    // One guest only has a hiccup. Nothing changes hands.
    const round=a.play.round,fixed=a.net.fixed
    a.room.links.get(0).channel.close()
    await wait(()=>a.room.slots.length && !a.net.paused,'hiccup',8)
    assert.ok(host.room.host && a.net.guest && a.play.round===round && a.net.fixed===fixed)
    net.cut(host.device)
    // Nobody stands around meanwhile: one drives in circles, the clock runs,
    // nothing vanishes and nothing jumps.
    let way=0,still=0,most=0,hidden=0,last=b.drive.anchor.clone(),turn=b.drive.yaw,clock=b.play.round.elapsed,back0=0,n=0
    const watch=()=>{
      if(n++%8===0)b.press('move',n%16?5:105)
      const d=b.drive.anchor.distanceTo(last)
      way+=d;most=Math.max(most,d);still=d<1e-4?still+.05:0;last.copy(b.drive.anchor)
      if(!b.play.round?.root.visible || !b.play.round.arena.players && 0)hidden+=.05
      const e=b.play.round?.elapsed??0
      back0=Math.max(back0,clock-e);clock=e
    }
    const took=await wait(()=>watch() || [a,b].some(p=>p.room.host && p.net.party.length===1) && ![a,b].some(p=>p.net.paused || p.net.phase),'others go on',30)
    assert.ok(took<10,'took '+took)
    if(process.env.SHOW)console.log({took,way,still,most,hidden,back0})
    assert.ok(way>1 && most<.12 && !hidden && back0<.4,JSON.stringify({way,most,hidden,back0}))
    const heir=a.room.host?a:b,other=heir===a?b:a
    // Who comes with the old invite finds them as well.
    late.enter(key)
    await wait(()=>late.net.guest && late.net.transform && heir.net.party.length===2,'late guest',20)
    // Meanwhile the one without a network plays on alone, against bots.
    await wait(()=>host.room.host && host.play.round.arena.bots,'alone',20)
    const from=host.play.round.elapsed
    await time.run(2000)
    assert.ok(host.play.round.elapsed>from+1.5)
    net.heal(host.device)
    const back=await wait(()=>host.net.guest && !host.net.paused && heir.net.party.length===3,'reunion',40)
    assert.equal(phones.filter(p=>p.room.host).length,1)
    await wait(()=>!heir.play.round.arena.bots,'bots make way',1)
    assert.equal(heir.play.round.arena.scores[host.net.slot]>=5,true,'keeps the points')
    assert.ok(!other.net.paused)
    assert.deepEqual([host,a,b].map(p=>p.net.who(p.net.slot)),['P1','P2','P3'])
    if(process.env.SHOW)console.log('others go on after',took,'s, back together after',back,'s')
  }finally{Math.random=before;time.restore();delete globalThis.sessionStorage}
})

// Who loses the network, when and for how long, in seconds.
for(const [name,plan] of Object.entries({
  'the counting phone and the next in line':[[0,[0,1],20]],
  'one after the other':[[0,[0],25],[9,[1],20]],
  'three of four':[[0,[0,1,2],20]],
  'the whole room for a moment':[[0,[0,1,2,3],5]],
  'the whole room for longer':[[0,[0,1,2,3],12]]
}))test('several phones drop off at once and find each other again: '+name,async()=>{
  for(const seed of [1,2]){
    const time=virtualTime(),before=Math.random
    let s=seed*7919+3
    const random=()=>(s=s*16807%2147483647)/2147483647
    Math.random=random
    const net=network({latency:50,jitter:20,loss:.02,random}),sim={random,net,phones:[],pointer:1,after:(ms,f)=>setTimeout(f,ms)}
    net.hold=60000
    let failure
    try{
      const phones=[0,1,2,3].map(i=>{
        const p=new Phone(sim,i)
        sim.phones.push(p);p.spot.set(i*.5-.7,1,.3)
        setTimeout(()=>setInterval(()=>{if(!failure)try{p.tick(time.now)}catch(e){failure=e}},1000/30),random()*16)
        return p
      }),[host,...guests]=phones
      const wait=async(done,label,most=60)=>{for(let t=0;t<most*1000;t+=50){await time.run(50);if(failure)throw failure;if(done())return t/1000}assert.fail('No '+label+' '+phones.map(p=>[p.room?.host?'host':'guest',p.room?.gen,p.net.party.length,p.net.paused].join('/')).join(' '))}
      host.menu();host.click('hostRoom')
      for(const p of guests)p.enter(host.room.key)
      await wait(()=>host.net.party.length===3 && guests.every(p=>p.net.transform),'join')
      host.menu();host.choose('mode','deathmatch');host.choose('limit','240');host.click('startRound');host.click('closeRides')
      await wait(()=>phones.every(p=>p.play.round?.mode==='deathmatch' && !p.net.phase),'round')
      host.play.round.arena.scores=[5,4,3,2]
      await time.run(1500)
      for(const [at,who,long] of plan)for(const i of who){
        setTimeout(()=>net.cut(phones[i].device),at*1000)
        setTimeout(()=>net.heal(phones[i].device),(at+long)*1000)
      }
      let without=0
      const watch=()=>{for(const p of phones)if(!p.play.round)without++}
      const end=Math.max(...plan.map(([at,,long])=>at+long))
      for(let t=0;t<end;t+=.05){await time.run(50);if(failure)throw failure;watch()}
      const took=await wait(()=>watch() || phones.filter(p=>p.room?.host).length===1 && phones.every(p=>p.net.party.length===3 && !p.net.paused && !p.net.phase),'reunion',30)
      if(process.env.SHOW)console.log(name,seed,took)
      assert.ok(took<20,'took '+took)
      assert.ok(!without,'someone was without a game')
      const heir=phones.find(p=>p.room.host)
      phones.forEach((p,i)=>assert.ok(heir.play.round.arena.scores[p.net.slot]>=5-i,'points of '+i))
    }finally{Math.random=before;time.restore();delete globalThis.sessionStorage}
  }
})

test('two groups of one room find each other, however far apart their names are',async()=>{
  const {Room}=await import('../src/room.ts')
  const time=virtualTime(),before=Math.random
  let s=31
  Math.random=()=>(s=s*16807%2147483647)/2147483647
  try{
    for(const [many,alone] of [[0,3],[0,6],[6,0],[4,0],[9,2]]){
      const net=network({latency:40}),key='a'.repeat(22)+many+alone,token=c=>c.repeat(24),rooms=[],load=async()=>net.peerFor(net.device())
      const idle={opened(){},dropped(){},receive(){}}
      const open=(gen,c,heard)=>{const r=new Room(undefined,{...idle,taken:g=>heard.push(g)},{resume:{key,token:token(c),host:true,at:Date.now(),seats:[],revision:0,gen},load});rooms.push(r);return r}
      const big=[],small=[],host=open(many,'b',big)
      await time.run(1000)
      for(const c of ['c','d'])rooms.push(new Room(key,idle,{token:token(c),gen:many,load}))
      await time.run(6000)
      assert.equal(host.slots.length,2,many+' '+alone)
      open(alone,'e',small)
      await time.run(90000)
      assert.ok(small.length>0 && small.every(g=>g===many),many+' '+alone+' heard '+small)
      assert.equal(big.length,0,'the larger group stays')
      for(const r of rooms)r.close()
      await time.run(2000)
    }
  }finally{Math.random=before;time.restore?.()}
})

test('all paint survives another phone taking over, whichever way that one sees the room, and a splash gets around first',async()=>{
  const {Turf}=await import('../src/turf.ts'),{inverse,project}=await import('../src/alignment.ts'),{Vector3}=await import('three')
  const host=new Turf([1,2,3,4])
  host.start({x:0,y:0,z:0})
  // Out where a square has its corners.
  for(const [id,x,z] of [[0,1.5,1.5],[1,-1.5,1.5],[2,-1.5,-1.5],[3,1.5,-1.5]])host.paint(id,{x,y:0,z},.3)
  for(let k=0;k<12;k++){
    const f={x:.3*k-1,y:0,z:1-.2*k,yaw:k*.55-3},back=inverse(f),heir=new Turf([1,2,3,4])
    heir.soak(host.wet,new Vector3().copy(project(f,host.wet.center)),p=>project(back,p),0,2)
    for(const [is,was] of [[0,2],[1,1],[2,0],[3,3]])assert.ok(Math.abs(heir.counts[is]-host.counts[was])<=4,'yaw '+f.yaw.toFixed(1)+' '+heir.counts+' of '+host.counts)
  }
  const guest=new Turf([1,2,3,4]),send=n=>{while(n--)guest.present(Int16Array.from(host.snapshot()))}
  send(200)
  assert.deepEqual(guest.counts,host.counts)
  host.paint(1,{x:.3,y:0,z:.4},.34)
  send(18)
  assert.deepEqual(guest.counts,host.counts,'known within a second')
})
