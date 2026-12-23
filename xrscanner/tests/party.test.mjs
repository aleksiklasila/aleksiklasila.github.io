import test from 'node:test'
import assert from 'node:assert/strict'
import {Object3D,Vector3} from 'three'
import {Ground,scale,tileLength} from '../src/ground.ts'
import {Solids} from '../src/solids.ts'
import {Round,header,validRound} from '../src/round.ts'
import {Site} from '../src/site.ts'
import {Bots} from '../src/bots.ts'
import {club,dash,freeze,games,gold,red,spots,tiles,tower} from '../src/party.ts'
import {inverse,project} from '../src/alignment.ts'
import {network} from './fake-peer.mjs'
import {Phone} from './fuzz.mjs'
import {virtualTime} from './virtual.mjs'

const furniture=[[1.2,-1.8,1.8,-1.3,.4]]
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

// Three phones with their own frames on a mobile connection.
async function party(mode,ride,play,bots=0){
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
    host.choose('mode',mode);host.choose('choice',ride);host.choose('limit','60');host.choose('series','1');for(let i=1;i<4;i++)if(bots&(1<<i))host.click('seat'+i);host.click('startRound');host.click('closeRides')
    await wait(()=>guests.every(p=>p.net.phase===-1),'round')
    await wait(()=>{for(const p of guests)p.click('playerReady');return phones.every(p=>!p.net.phase)},'start')
    await play({phones,host,guests,wait,random,time,net,sim,round:p=>p.play.round})
  }finally{time.restore();delete globalThis.sessionStorage;Math.random=before}
}
// Where a spot of the round is for this phone, and the other way round.
const mine=(p,at)=>p.net.transform?project(inverse(p.net.transform),at):at
const shared=(p,at)=>p.net.transform?project(p.net.transform,at):at


const tick=(g,n,each)=>{for(let i=0;i<n;i++){const p=g.step();each?.(p)}}
// Skip the vote and go straight to one game.
function show(which,ride='robot',series=1){
  const g=game('party',ride,series),y=g.r.party
  g.step()
  y.options=[which,which,which,15];y.votes=[1,1,1,0]
  return {...g,y}
}

test('every game of the party runs to its end and pays by place',()=>{
  const lengths={}
  for(const [i,{name}] of games.entries())for(let n=0;n<4;n++){
    const g=show(i),{r,y,me}=g
    until(g,()=>y.stage==='ready',9)
    assert.equal(y.game,i,name)
    assert.equal(y.playing,7)
    me.copy(y.grid(0).at)
    until(g,()=>y.stage==='play',5)
    const seen=until(g,()=>y.stage==='result',130,()=>{
      const words=Int16Array.from(r.snapshot(false,false))
      assert.ok(validRound(words))
      if(i!==dash)assert.ok(y.left>=0)
    })
    ;(lengths[name]??=[]).push(seen.toFixed(0))
    const places=y.places.slice(0,3)
    if(i!==gold && i!==dash && i!==freeze)assert.deepEqual([...places].sort(),y.out===7?[1,2,3]:places.slice().sort(),name)
    // Once in a while nobody makes it through the obstacles.
    assert.ok(places.includes(1) || i===dash,name+' '+places)
    if(i!==dash)assert.deepEqual(r.arena.scores.slice(0,3),places.map(p=>p===3?1:[0,5,3][p]),name)
    until(g,()=>r.finished,8)
  }
  console.table(lengths)
})

test('the vote: most votes win, ties and surprises stay among the games, and nothing comes twice in a row',()=>{
  const count=games.map(()=>0)
  for(let n=0;n<90;n++){
    const g=game('party','robot',3),y=g.r.party
    g.r.arena.bots=0;g.bots.start([],'robot')
    g.step()
    assert.equal(new Set(y.options).size,4)
    assert.equal(y.options[3],15)
    const card=n%4
    y.last=n%games.length
    if(card<3 && y.options[card]===y.last)continue
    g.r.act('pick'+card,g.me,0,0)
    assert.equal(y.votes[0],card+1)
    const want=y.options[card]
    until(g,()=>y.stage!=='vote',14)
    if(card<3)assert.equal(y.game,want)
    else assert.notEqual(y.game,n%games.length)
    count[y.game]++
  }
  // Alone there is nobody to hand the potato to.
  assert.ok(count.every((n,i)=>i===3?n===0:n>0),count.join())
  const lone=show(3)
  lone.r.arena.bots=0;lone.bots.start([],'robot')
  until(lone,()=>lone.y.stage==='ready',9)
  assert.notEqual(lone.y.game,3)
  // Votes for different cards are counted.
  const y=new Round().party
  y.stage='vote';y.options=[0,1,2,15]
  y.vote(0,1);y.vote(1,1);y.vote(2,0);y.vote(3,7)
  assert.deepEqual([y.tally(0),y.tally(1),y.tally(3)],[1,2,0])
})

test('tiles hold, give way after a step and drop the ride one storey, and guests see the same tower',()=>{
  const g=show(tower),{r,y,me}=g
  until(g,()=>y.stage==='ready',9)
  me.copy(y.grid(0).at)
  until(g,()=>y.stage==='play',5)
  assert.equal(r.solids().length,tiles)
  assert.ok(Math.abs(me.y-y.center.y-.9)<1e-6)
  const i=y.under(me)
  assert.ok(i>=0)
  g.step()
  assert.equal(y.tile[i],1,'shakes')
  tick(g,15)
  assert.equal(y.tile[i],1)
  tick(g,15)
  assert.equal(y.tile[i],2,'gone')
  assert.equal(y.under(me),-1)
  const words=Int16Array.from(r.snapshot(false,false)),guest=new Round()
  guest.start('party','robot',60,1)
  guest.present(words)
  assert.deepEqual([...guest.party.tile],[...y.tile])
  assert.equal(guest.solids().length,r.solids().length)
  assert.ok(guest.party.center.distanceTo(y.center)<.01)
  me.y=y.center.y
  g.step()
  assert.ok(!y.alive(0) && y.places[0]===3,'on the floor means out')
})

test('alone a game pays for how well you did, not for being the only one',()=>{
  for(const [seconds,want] of [[2,0],[10,1],[22,3],[37,5]]){
    const g=show(tower),{r,y,me}=g
    r.arena.bots=0;g.bots.start([],'robot')
    until(g,()=>y.stage==='ready',9)
    me.copy(y.grid(0).at)
    until(g,()=>y.stage==='play',5)
    // Hovers, then falls.
    const from=r.elapsed
    until(g,()=>r.elapsed-from>=seconds,60,()=>{me.set(y.center.x,y.center.y+.6,y.center.z);y.stood[0]=r.elapsed})
    me.copy(y.center)
    until(g,()=>y.stage==='result',3)
    assert.equal(r.arena.scores[0],want,seconds+' s')
    assert.equal(y.earned,want)
    const guest=new Round();guest.start('party','robot',60,1);guest.present(Int16Array.from(r.snapshot(false,false)))
    assert.equal(guest.party.earned,want)
    assert.deepEqual(guest.party.places,y.places)
  }
})

test('the first knock in the club leaves another try, and who is out can shake the tiles of the others',()=>{
  const c=show(club),y=c.y
  until(c,()=>y.stage==='ready',9)
  c.me.copy(y.grid(0).at)
  until(c,()=>y.stage==='play',5)
  const start=c.r.elapsed
  until(c,()=>y.lives[0]===1,9)
  assert.ok(c.r.elapsed-start>1.3,'time to look around: '+(c.r.elapsed-start))
  assert.ok(y.alive(0) && c.r.arena.knocked(0))
  until(c,()=>!y.alive(0),12)
  const g=show(tower),t=g.y,{r}=g
  until(g,()=>t.stage==='play',14)
  g.me.copy(t.center);g.step()
  assert.ok(t.haunts(0) && !t.haunts(1))
  const free=t.tile.findIndex((s,i)=>!s && i>40),spot=new Vector3()
  t.tileAt(free,spot)
  r.act('trap',g.me,0,0,spot)
  assert.equal(t.tile[free],1)
  const next=t.tile.findIndex((s,i)=>!s && i>40);t.tileAt(next,spot)
  r.act('trap',g.me,0,0,spot)
  assert.equal(t.tile[next],0,'not twice in a row')
})

test('landing on a sofa next to the tower is out as well',()=>{
  const g=show(tower),{y,me}=g
  until(g,()=>y.stage==='ready',9)
  me.copy(y.grid(0).at)
  until(g,()=>y.stage==='play',5)
  me.set(y.center.x+1,y.center.y+.45,y.center.z)
  tick(g,30)
  assert.ok(y.alive(0),'a long fall is fine')
  tick(g,30)
  assert.ok(!y.alive(0))
})

test('a real ride stands on the tower, falls through a gap and lands on the storey below',async()=>{
  await party('party','robot',async({phones,host,wait,round,time})=>{
    const y=round(host).party
    await wait(()=>y.options.length,'vote')
    y.options=[tower,tower,tower,15]
    await wait(()=>y.stage==='ready','setup',()=>phones.forEach(p=>p.play.pick(0)))
    await wait(()=>phones.every(p=>round(p).party.stage==='play'),'play')
    const high=p=>shared(p,p.drive.car.root.position).y-y.center.y
    for(const p of phones)assert.ok(Math.abs(high(p)-.9)<.03,p.name+' stands at '+high(p))
    // Nobody touches anything: the first tile goes, everyone drops.
    const lowest=phones.map(()=>9),stood=phones.map(()=>new Set())
    await wait(()=>phones.every(p=>round(p).party.stage==='result'),'result',()=>phones.forEach((p,i)=>{
      const h=high(p)
      lowest[i]=Math.min(lowest[i],h)
      if(!p.drive.airborne && Math.abs(h/.3-Math.round(h/.3))<.07)stood[i].add(Math.round(h/.3))
    }))
    for(const [i,s] of stood.entries())assert.ok(s.has(3) && s.has(2) && s.has(1),phones[i].name+' stood on '+[...s])
    assert.ok(lowest.filter(h=>h<.05).length>=2,lowest.join())
    assert.deepEqual([...y.places].sort().slice(1),[1,2,3])
    assert.ok(phones.every(p=>round(p).party.places.join()===y.places.join()))
  })
})

test('bots take the empty seats of a room when asked to, and give them up',async()=>{
  await party('rally','crawler',async({phones,host,guests,wait,round,sim,net})=>{
      assert.equal(round(host).arena.bots,0b1000)
    await wait(()=>phones.every(p=>round(p).rally.stage==='race'),'race',()=>phones.forEach(p=>round(p)?.rally.stage==='build' && p.act(()=>p.play.shoot(p.drive.anchor,0,'pass'))))
    for(const p of guests){
      assert.equal(round(p).arena.name(3),'Bot 4')
      assert.ok(p.net.party.some(q=>q.id===3),'a guest sees the bot')
      const seen=p.net.party.find(q=>q.id===3).position,real=host.play.bots.poses()[0].pose.position
      assert.ok(seen.distanceTo(real)<.2)
    }
    assert.ok(host.play.where(3))
    host.net.game.replaced(3)
    assert.equal(round(host).arena.bots,0)
    await wait(()=>guests.every(p=>!p.net.party.some(q=>q.id===3)),'gone')
  },0b1000)
})

test('the player list adds and removes bots in the middle of a game, and sends a guest away after a second tap',async()=>{
  await party('rally','crawler',async({phones,host,guests,wait,round,time})=>{
    const text=id=>host.get(id).textContent
    host.menu()
    assert.deepEqual([0,1,2,3].map(i=>text('seat'+i+'Name')),['You · P1','P2','P3','Add bot'])
    assert.ok(host.click('seat3'))
    assert.equal(text('seat3Name'),'Bot 4')
    assert.equal(round(host).arena.bots,0b1000)
    host.click('closeRides')
    await wait(()=>guests.every(p=>p.net.party.some(q=>q.id===3)),'the bot arrives')
    host.menu();host.click('seat3');host.click('closeRides')
    assert.equal(round(host).arena.bots,0)
    await wait(()=>guests.every(p=>!p.net.party.some(q=>q.id===3)),'the bot leaves')
    // Everyone may add bots, but not send people away.
    guests[0].menu()
    assert.equal(guests[0].get('seat3').disabled,false)
    assert.ok([0,1,2].every(i=>guests[0].get('seat'+i).disabled))
    assert.equal(guests[0].get('seat0Name').textContent,'P1')
    guests[0].click('closeRides')
    const seat=guests[1].net.slot
    host.menu();host.click('seat'+seat)
    assert.equal(text('seat'+seat+'Info'),'Remove?')
    assert.equal(host.net.others.length,2,'one tap does nothing')
    host.click('seat'+seat)
    await wait(()=>guests[1].room?.error,'told')
    assert.match(guests[1].room.error,/removed/)
    assert.equal(host.net.others.length,1)
    host.click('closeRides')
    await time.run(4000)
    assert.equal(host.net.others.length,1,'stays away')
  })
})

test('alone the list starts with two bots, and without any you race the clock',()=>{
  const g=game('rally','crawler',1),{r,me}=g,y=r.rally
  g.bots.start([],'crawler');r.arena.bots=0
  until(g,()=>y.stage==='build',8)
  y.skip(0)
  until(g,()=>y.stage==='race',8)
  if(y.via.visible){me.copy(y.via.position);g.step()}
  me.copy(y.finish.position)
  until(g,()=>y.stage==='result',3)
  assert.equal(r.arena.scores[0],5)
})

test('a party goes on under a new host, with the scores and the number of games it had',async()=>{
  await party('party','robot',async({phones,host,guests,wait,round,time,net})=>{
    const y=round(host).party
    y.total=5;round(host).field.bestOf=5;y.no=3
    round(host).arena.scores=[4,9,2,0]
    await wait(()=>guests.every(p=>round(p).party.no===3 && round(p).arena.scores[1]===9),'scores')
    const heir=guests.find(p=>p.net.slot===1)
    host.die()
    await wait(()=>heir.room?.host && heir.play.round,'takeover',()=>{for(const p of guests)p.click('playerReady')})
    await wait(()=>guests.every(p=>!p.net.phase && round(p)?.party.stage==='vote' && !p.net.paused),'resume',()=>{
      for(const p of guests){p.click('playerReady');if(p.play.openPopup)p.click('closeRides')}
    })
    assert.equal(round(heir).party.no,3)
    assert.deepEqual(round(heir).arena.scores.slice(0,3),[9,4,2])
    const other=guests.find(p=>p!==heir)
    await wait(()=>round(other).party.no===3 && round(other).arena.scores[0]===9,'the other one')
    // And it can be played on.
    await wait(()=>round(heir).party.stage==='play','play',()=>guests.forEach(p=>p.play.pick(3)))
  })
})

test('a host who got on top of a small cupboard does not hold up the next party game',()=>{
  const g=game('party','crawler')
  until(g,()=>g.r.party.stage==='play')
  // Too small up here for any game.
  until(g,()=>g.r.party.stage==='vote')
  let waited=0,no=g.r.party.no
  until(g,()=>g.r.party.no===no && g.r.party.stage==='play',90,()=>{
    if(g.r.lineup || g.r.party.stage==='play')return
    g.me.set(1.5,.4,-1.55)
    if(g.r.party.stage==='setup')waited+=.033
  })
  assert.ok(waited<9,'waited '+waited.toFixed(1))
})

test('one spot fewer than players: whoever is late is out, and every phone lights the same spots',()=>{
  const g=show(spots),{r,y,me}=g
  until(g,()=>y.stage==='play',12)
  until(g,()=>y.lit(r.elapsed),4)
  assert.equal(y.count,2)
  // Stay away from all of them.
  const guest=new Round();guest.start('party','robot',60,1)
  until(g,()=>y.beat===1,8,()=>{
    me.set(y.center.x+1.5,y.center.y,y.center.z)
    guest.present(Int16Array.from(r.snapshot(false,false)))
    const a=guest.party
    assert.equal(a.count,y.count)
    assert.deepEqual(a.lives.map(n=>n>0),y.lives.map(n=>n>0))
    if(y.lit(r.elapsed))for(let i=0;i<y.count;i++)assert.ok(a.spot(i).distanceTo(y.spot(i))<.02 && a.spot(i).distanceTo(a.center)<=y.size+.01)
    if(Math.abs(y.opens-r.elapsed)>.1 && Math.abs(y.closes-r.elapsed)>.1)assert.equal(a.lit(guest.elapsed),y.lit(r.elapsed))
  })
  assert.equal(y.lives[0],1)
  assert.deepEqual(guest.party.lives,y.lives)
  until(g,()=>!y.alive(0) || y.stage==='result',10,()=>me.set(y.center.x+1.5,y.center.y,y.center.z))
  assert.ok(y.places[0]>=2)
  until(g,()=>y.stage==='result',60)
})

test('on red whoever moves is knocked down and loses gold, on green nobody is',()=>{
  const g=show(freeze),{r,y,me}=g
  until(g,()=>y.stage==='play',12)
  y.found[0]=5
  const go=speed=>g.step({...still(),velocity:new Vector3(speed,0,0)})
  let caught=0,safe=0
  for(let i=0;i<33*30 && y.stage==='play';i++){
    const before=y.found[0],light=y.signal(r.elapsed)
    me.copy(y.center).setX(y.center.x+.9)
    go(light===red && caught>0?0:.5)
    if(light!==red)assert.ok(y.found[0]>=before,'punished at '+light)
    if(y.found[0]<before)caught++
    else if(light===red && caught)safe++
  }
  assert.equal(caught,1)
  assert.ok(safe>30 && y.found[0]>=3)
})
test('someone whose phone restarts gets back onto the tower and into the club, right where the game is',async()=>{
  for(const which of [tower,club])await party('party','robot',async({host,guests,wait,round})=>{
    const y=round(host).party,[p,q]=guests
    await wait(()=>y.options.length,'vote')
    y.options=[which,which,which,15];y.votes=[1,1,1,0]
    await wait(()=>y.stage==='play','play')
    const key=host.room.key,seat=q.net.slot
    // Everybody else hovers where nothing can happen to them, and the bars rest.
    y.spin=()=>{};y.drop=()=>{}
    q.die()
    await wait(()=>round(host).arena.bots&(1<<seat),'bot')
    assert.ok(y.alive(seat) && y.stage==='play','the bot plays on')
    q.boot();q.enter(key)
    await wait(()=>!(round(host).arena.bots&(1<<seat)) && q.net?.transform && round(q)?.started && !q.net.phase,'back')
    let on=false
    await wait(()=>{
      const c=round(host).party.center,at=round(host).arena.players.find(p=>p.id===q.net.slot)?.position
      on=!!at && (which===tower?at.y>c.y+.3:Math.hypot(at.x-c.x,at.z-c.z)<y.size)
      return on || y.stage!=='play'
    },'stage')
    assert.ok(on && y.alive(q.net.slot),games[which].name)
  })
})
