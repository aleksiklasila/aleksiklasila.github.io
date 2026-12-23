import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Vector3} from 'three'
import {network} from './fake-peer.mjs'
import {Phone,relative} from './fuzz.mjs'
import {home} from './pilot.mjs'
import {room} from './room.mjs'
import {virtualTime} from './virtual.mjs'
import {Alignment,inverse,project} from '../src/alignment.ts'
import {Chart,chartWords,locate,outline,realign,squeeze,survey,tall} from '../src/chart.ts'
import {Ground,scale,tileLength} from '../src/ground.ts'
import {match} from '../src/match.ts'
import {Reach} from '../src/reach.ts'
import {spawn} from '../src/round.ts'

let seed=3
const rnd=()=>(seed=seed*16807%2147483647)/2147483647
// How a phone with its own origin scans the room, with noise, holes and only
// what lies around a spot.
function scan(frame,{boxes=home,half=2.6,at={x:0,z:0},r=9,noise=.02,holes=.12}={}){
  const g=new Ground(),tiles=[],n=13,step=1/scale
  const what=(x,z)=>{
    const p=project(frame,{x,y:0,z})
    if(Math.abs(p.x)>half || Math.abs(p.z)>half || Math.hypot(p.x-at.x,p.z-at.z)>r)return
    return boxes.find(o=>p.x>o[0] && p.x<o[2] && p.z>o[1] && p.z<o[3])?.[4]??0
  }
  for(let v=-n;v<n;v++)for(let u=-n;u<n;u++){
    tiles.push(u,v)
    for(let i=0;i<64;i++){
      const x=(u*8+i%8+.5)/scale,z=(v*8+(i>>3)+.5)/scale,h=what(x,z)
      const c=[h===undefined || rnd()<holes?NaN:h+(rnd()-.5)*noise-frame.y,NaN,NaN,NaN,0,0,0,0,h===undefined?0:2**24-1]
      if(h===0)for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const k=what(x+dx*step,z+dz*step)
        if(k>.1){c[2]=-frame.y;c[3]=k-frame.y;c[4]=x+dx*step/2;c[5]=z+dz*step/2;c[6]=-dx;c[7]=-dz}
      }
      tiles.push(...c)
    }
  }
  g.apply({tiles:new Float32Array(tiles),removed:[]})
  return g
}
const fill=(chart,map,base=0,frame)=>{let bytes=0;for(let u=-3;u<3;u++)for(let v=-3;v<3;v++){const {data,known}=survey(map,u,v,base,frame);if(known){chart.store(u,v,base,squeeze(data),0);bytes+=10+2*chartWords}}return bytes}
const off=(a,b,at={x:0,y:0,z:0})=>{const p=project(a,at),q=project(b,at);return Math.hypot(p.x-q.x,p.z-q.z)}

test('a chart of the whole room is small and says what is where',()=>{
  const chart=new Chart(),bytes=fill(chart,room(2.4,home))
  assert.ok(bytes<6000,bytes+' bytes')
  assert.ok(Math.abs(chart.height(0,0))<.001 && Math.abs(chart.height(-2,1.4)-.42)<.03)
  assert.equal(chart.height(9,0),undefined)
  assert.ok(chart.floor(0,0,-.1,.1)!==undefined && chart.floor(-2,1.4,-.1,.1)===undefined)
  assert.ok(Math.abs(chart.free({x:-1,y:.1,z:1.4},-1,0,2)-.7)<.1)
  // Whatever the bits, it can be read.
  for(let k=0;k<50;k++){
    chart.store(0,0,.3,Int16Array.from({length:chartWords},()=>Math.floor(rnd()*65536)-32768),0)
    const y=chart.height(.8*rnd(),.8*rnd())
    assert.ok(y===undefined || y===Infinity || Number.isFinite(y))
  }
  assert.equal(tall,15)
})

test('two scans that slipped apart are put back, and two that fit are left alone',()=>{
  const truth={x:.7,y:.4,z:-.5,yaw:.8},chart=new Chart(),guest=scan(truth,{at:{x:.6,z:.3},r:2.1})
  fill(chart,scan({x:0,y:0,z:0,yaw:0},{at:{x:-.4,z:-.2},r:2.2}))
  const me=project(inverse(truth),{x:.3,y:0,z:.2}),own=outline(guest,me,-truth.y)
  let near=0
  for(let k=0;k<20;k++){
    const x=(rnd()-.5)*.6,z=(rnd()-.5)*.6,yaw=(rnd()-.5)*.36,start={x:truth.x+x,y:truth.y,z:truth.z+z,yaw:truth.yaw+yaw}
    // A second look settles what the first one began.
    const r=realign(chart,own,me,start),end=realign(chart,own,me,r.frame??start).frame??r.frame??start
    assert.ok(off(end,truth,me)<.18,`from ${off(start,truth,me).toFixed(2)} to ${off(end,truth,me).toFixed(2)}`)
    if(off(end,truth,me)<.08 && Math.abs(end.yaw-truth.yaw)<.05)near++
  }
  assert.ok(near>=13,near+' of 20 within 8 cm')
  const fine=realign(chart,own,me,truth)
  assert.ok(fine.score>.35 && !(fine.gain>.1 && fine.shift>.08),JSON.stringify(fine))
})

test('a phone that joins finds its place from the charts alone, and rather none than a wrong one',()=>{
  let found=0
  for(let k=0;k<20;k++){
    const truth={x:rnd()*4-2,y:rnd()-.5,z:rnd()*4-2,yaw:rnd()*6-3},chart=new Chart()
    fill(chart,scan({x:0,y:0,z:0,yaw:0},{at:{x:-.3,z:-.1},r:2.3}))
    const at={x:rnd()*1.4-.7,y:0,z:rnd()*1.4-.7},me=project(inverse(truth),at),own=outline(scan(truth,{at,r:2.3}),me,-truth.y)
    const place=locate(chart,own,me,truth.y),r=place?.frame
    if(!r || place.gap<20)continue
    found++
    assert.ok(off(r,truth,me)<.12 && Math.abs(Math.sin((r.yaw-truth.yaw)/2))<.05,'off by '+off(r,truth,me))
  }
  assert.ok(found>=14,'found '+found+' of 20')
  // Another room, and one that looks the same from both ends.
  const elsewhere=scan({x:0,y:0,z:0,yaw:.4},{boxes:[[-1.5,-.2,-.4,.9,.7],[.9,-1.6,1.3,-.3,.3],[.2,1.2,1.8,1.6,1.7]]}),chart=new Chart()
  fill(chart,scan({x:0,y:0,z:0,yaw:0}))
  const gap=(chart,map)=>locate(chart,outline(map,{x:0,y:0,z:0},0),{x:0,y:0,z:0},0)?.gap ?? 0
  assert.ok(gap(chart,elsewhere)<20,'another room '+gap(chart,elsewhere))
  const twin=[[-1.8,-.4,-1.1,.4,.5],[1.1,-.4,1.8,.4,.5]],c=new Chart()
  fill(c,scan({x:0,y:0,z:0,yaw:0},{boxes:twin}))
  assert.ok(gap(c,scan({x:.3,y:0,z:0,yaw:1},{boxes:twin}))<20,'twins')
})

test('the host plays where only its guests have scanned',()=>{
  const host=scan({x:0,y:0,z:0,yaw:0},{at:{x:-1.2,z:0},r:1.1}),chart=new Chart(),ray={origin:new Vector3(-1.2,1.5,.9),direction:new Vector3(0,-.8,-.6)}
  const look=()=>{const r=new Reach();for(let i=0;i<80 && !r.ready;i++)r.update(.02,host,ray,new Vector3(-1.2,0,0),'crawler');return r}
  const before=look()
  assert.ok(!before.near({x:.8,y:0,z:0}))
  fill(chart,scan({x:0,y:0,z:0,yaw:0},{at:{x:.8,z:0},r:1.6}))
  host.friends=chart
  const after=look()
  assert.ok(after.size>before.size*1.5 && after.near({x:.8,y:0,z:0}))
  // Not into the furniture there.
  assert.ok(!after.near({x:1.7,y:0,z:1.1},.1,.1))
  host.reach=after
  // Best where both have looked, but without such a place over there as well.
  const there=(x,n=200)=>{let k=0;for(let i=0;i<n;i++){const p=spawn(new Vector3(x,0,0),host,.05,true,[]);if(p && p.x>.6)k++}return k}
  assert.ok(there(1.7)>100,there(1.7)+' over there')
  assert.ok(there(-.6)<20,there(-.6)+' far from the host')
})

// Matching for real, on the main thread.
class Matcher {
  postMessage(data){
    setTimeout(()=>{
      if(this.gone)return
      if(!data.tiles){this.onmessage({data:Matcher.corners?match(data.local,data.host):undefined});return}
      const chart=Chart.from(data.tiles)
      this.onmessage({data:data.search || !data.frame?{place:locate(chart,data.own,data.center,data.y,data.frame)}:realign(chart,data.own,data.center,data.frame)})
    },60)
  }
  terminate(){this.gone=true}
}
// Each phone holds its own scan and looks around, as people do.
class Real extends Phone {
  look(at,r=2.3){
    this.at=at;this.r=r
    this.world=scan(this.frame,{at,r})
  }
  // The coordinates of this phone jump, as they do when tracking is off by a
  // bit after a moment in the dark. The person hasn't moved.
  slip(x,z,yaw){this.frame={...this.frame,x:this.frame.x+x,z:this.frame.z+z,yaw:this.frame.yaw+yaw};this.world=scan(this.frame,{at:this.at,r:this.r})}
  tick(t){
    if(!this.world)return
    const {net}=this,to=inverse(this.frame),eye=project(to,{x:this.at.x,y:1.5,z:this.at.z+.8}),spin=.5*Math.sin(t/1700+this.index)
    const aim=project(to,{x:this.at.x+1.1*Math.sin(spin),y:0,z:this.at.z+.8-1.1*Math.cos(spin)}),m=new Matrix4()
    m.lookAt(new Vector3(eye.x,eye.y,eye.z),new Vector3(aim.x,aim.y,aim.z),new Vector3(0,1,0)).setPosition(eye.x,eye.y,eye.z)
    this.act(()=>this.drive.frame(t,{transform:{matrix:m.elements},tracked:true},this.world,.05))
  }
}

test('phones line up by themselves, share what they see and find back together after a slip',async()=>{
  const time=virtualTime(),random=rnd,old=globalThis.Worker
  Math.random=random
  globalThis.Worker=Matcher
  globalThis.__SCANNER_BUILD__='test'
  try{
    const net=network({latency:30,jitter:20,loss:.02,random}),sim={random,net,phones:[],pointer:1,after:(ms,f)=>setTimeout(f,ms)}
    const [host,guest]=[0,1].map(i=>{const p=new Real(sim,i);sim.phones.push(p);return p})
    let failure
    for(const p of [host,guest])setInterval(()=>{if(!failure)try{p.tick(time.now)}catch(e){failure=e}},1000/30)
    const until=async(check,label,most=30)=>{for(let t=0;t<most*1000;t+=100){await time.run(100);if(failure)throw failure;if(check())return t/1000}throw Error('No '+label+' '+JSON.stringify([guest.net.quality,guest.net.chart.size,host.net.chart.size]))}
    host.menu();host.click('hostRoom');host.click('closeRides')
    host.look({x:-.5,z:0})
    await time.run(1500)
    guest.enter(host.room.key)
    guest.look({x:.5,z:.2})
    // They see more as they look around.
    setTimeout(()=>{host.look({x:-.4,z:.1},2.9);guest.look({x:.4,z:.1},2.9)},5000)
    const truth=()=>relative(guest.frame,host.frame),error=()=>guest.net.alignment.frame?off(guest.net.alignment.frame,truth(),project(inverse(guest.frame),{x:.5,y:0,z:.2})):9
    const joined=await until(()=>guest.net.alignment.frame,'alignment')
    assert.ok(error()<.12,'joined off by '+error())
    await until(()=>host.net.chart.size>3 && guest.net.quality>.35,'charts')
    // The host now has floor on the far side, where only the guest stands.
    const far=project(inverse(host.frame),{x:1.2,y:0,z:-.2})
    assert.ok(Math.abs(host.net.chart.height(far.x,far.z)-far.y)<.05)
    const before=guest.net.quality
    guest.slip(.22,-.16,.09)
    assert.ok(error()>.2)
    const healed=await until(()=>error()<.1,'recovery',20)
    await time.run(6000)
    assert.ok(error()<.1 && guest.net.quality>.35)
    // Then they leave it alone.
    let worst=0
    for(let k=0;k<100;k++){await time.run(200);worst=Math.max(worst,error())}
    assert.ok(worst<.12,'wanders to '+worst)
    console.log('joined in',joined,'s, fit',before.toFixed(2)+', back together after',healed,'s, stays within',(worst*100).toFixed(0),'cm')
  }finally{time.restore();globalThis.Worker=old;delete globalThis.__SCANNER_BUILD__;delete globalThis.sessionStorage}
})

test('a wall that only a guest has scanned counts for the host as well',()=>{
  // The host sees floor all over, through a glass front.
  const wall=[[.8,-3,.95,3,2]],mine=room(2.6,[]),theirs=room(2.6,wall),r=new Reach(),chart=new Chart()
  const eye={origin:new Vector3(-.5,1.45,.9),direction:new Vector3(0,-.8,-.4).normalize()}
  const walk=ride=>{r.reset();for(let i=0;i<300 && !r.ready;i++)r.update(.02,mine,eye,ride,'crawler')}
  walk()
  assert.ok(r.near({x:1.6,y:0,z:0}))
  fill(chart,theirs)
  mine.friends=chart
  walk()
  assert.ok(!r.near({x:1.6,y:0,z:0},.2) && r.near({x:0,y:0,z:0}))
  // Close to it nobody is taken for cut off, wherever the cells end.
  for(let x=.5;x<.79;x+=.03){walk(new Vector3(x,0,.42));assert.ok(!r.apart && !r.penned && !r.near({x:1.6,y:0,z:0},.2),'cut off at '+x)}
  walk(new Vector3(1.6,0,0))
  assert.ok(r.apart)
})

test('the first corners replace a place found by the rough map alone',()=>{
  const a=new Alignment(),center={x:0,y:0,z:0},frame=(x,yaw)=>({yaw,x,y:0,z:0})
  a.observe(frame(.11,.05),center,0,true)
  a.observe(frame(.11,.05),center,1000,true)
  assert.ok(a.frame && a.rough)
  a.observe(frame(0,0),center,2000)
  assert.ok(!a.rough && Math.abs(a.frame.x)<1e-9 && !a.frame.yaw)
  // From there on one result moves it only a little.
  a.observe(frame(.1,0),center,3000)
  assert.ok(a.frame.x<.03)
})

test('floor that only others have seen is lent, and never passed on',()=>{
  const own=scan({x:0,y:0,z:0,yaw:0},{at:{x:-1.2,z:0},r:1.1}),chart=new Chart(),body={climb:.135,low:.1,high:.19,top:.25}
  // Their floor seems 4 cm higher from here.
  fill(chart,scan({x:0,y:0,z:0,yaw:0},{at:{x:.4,z:0},r:1.8}))
  const seen=(x,z)=>{const y=chart.height(x,z);return y===undefined?y:y+.04},size=own.size
  const spot=(x,z)=>own.probe(x,z,0,0,body),before=spot(-1.2,.1),told=JSON.stringify([...survey(own,0,0,0).data]),level=own.floor
  assert.equal(spot(.8,.2),undefined)
  for(let i=0;i<200;i++)own.borrow(seen,{x:0,y:0,z:0})
  assert.ok(Math.abs(spot(.8,.2))<.02,'lent at '+spot(.8,.2))
  assert.equal(spot(-1.2,.1),before)
  // This phone still only tells what it has seen itself.
  assert.equal(own.own(.8,.2),undefined)
  assert.equal(JSON.stringify([...survey(own,0,0,0).data]),told)
  assert.equal(own.explains(.8,0,.2),0)
  assert.ok(Math.abs(own.floor-level)<.01)
  // News of its own wins, and leaves the rest as it is.
  const tiles=new Float32Array(tileLength+2).fill(NaN);tiles[0]=2;tiles[1]=0;for(let i=0;i<64;i++)tiles[2+9*i+8]=0
  tiles[2]=.02
  own.apply({tiles,removed:[]})
  assert.ok(Math.abs(own.own(.82,.02)[0]-.02)<1e-6 && own.own(.98,.18)===undefined && spot(.98,.18)!==undefined)
  own.giveBack()
  assert.ok(spot(1.3,.2)===undefined && Math.abs(spot(.82,.02)-.02)<1e-6 && spot(-1.2,.1)===before && own.size<=size+1)
})
