// Do phones find each other in a real room? Every phone plays back a
// recording of its own, forth and back, through the real game code: depth,
// pictures and poses. The recordings show one room from different sides (0 to
// 3) and the landing of a staircase (4 and 5). Where they really lie to each
// other was worked out from thousands of points in the full pictures.
//
//   node --experimental-strip-types tests/reunion.mjs [host] [guests] [seconds]
import jpeg from 'jpeg-js'
import {Vector3} from 'three'
import {network} from './fake-peer.mjs'
import {Phone,relative} from './fuzz.mjs'
import {virtualTime} from './virtual.mjs'
import {inverse,project} from '../src/alignment.ts'
import {Chart,locate,realign} from '../src/chart.ts'
import {GameScan} from '../src/gameScan.ts'
import {Ground} from '../src/ground.ts'
import {match} from '../src/match.ts'
import {Memory} from '../src/memory.ts'
import {recording,truth} from './rooms.mjs'
export {there} from './rooms.mjs'

async function load(k){
  const r=await recording(k),out=[]
  for(let i=0;i<r.length;i++){
    const {photo,entry}=r.packets[i],shot=await r.frame(i)
    let picture
    if(photo){const p=jpeg.decode(new Uint8Array(await photo.arrayBuffer()),{useTArray:true});picture={pixels:p.data,w:p.width,h:p.height}}
    out.push({at:entry.time-r.packets[0].entry.time,shot,picture})
  }
  return out
}
class Bench{
  constructor(url){this.memory=String(url).includes('eyes')?new Memory():undefined}
  postMessage(d){
    d=structuredClone(d)
    setTimeout(()=>{
      if(this.gone)return
      if(this.memory){this.onmessage({data:this.memory.do(d)});return}
      if(!d.tiles){this.onmessage({data:match(d.local,d.host)});return}
      const chart=Chart.from(d.tiles)
      this.onmessage({data:d.search || !d.frame?{place:locate(chart,d.own,d.center,d.y,d.frame)}:realign(chart,d.own,d.center,d.frame)})
    },60)
  }
  terminate(){this.gone=true}
}
class Person extends Phone{
  watch(film,frame,start=0){this.film=film;this.frame=frame;this.scan=new GameScan();this.world=new Ground();this.start=start;this.last=-1}
  tick(t){
    if(!this.film)return
    // There and back again, with a rest of nothing in between.
    const long=this.film.at(-1).at,s=(t+this.start)%(2*long),at=s<long?s:2*long-s
    let i=this.film.findIndex(f=>f.at>=at)
    if(i<0)i=this.film.length-1
    const {shot}=this.film[i],c=this.drive.anchor
    if(i!==this.last){
      this.last=i
      const aim=new Vector3(shot.pose[12]-1.2*shot.pose[8],0,shot.pose[14]-1.2*shot.pose[10])
      this.world.apply(this.scan.update({...shot,time:t,depth:shot.depth.slice()},this.drive.car.root.visible?[c.x,c.z]:[aim.x,aim.z]).changes)
      const {picture}=this.film[i]
      if(picture && !this.blind && this.drive.glance(performance.now()))this.drive.see({...picture,pixels:Uint8Array.from(picture.pixels)},{...shot,depth:shot.depth.slice()})
    }
    this.act(()=>this.drive.frame(t,{transform:{matrix:shot.pose},tracked:true},this.world,.05))
  }
}
export async function reunite(who,{seconds=40,seed=1,blind=false,lead=1.5,log}={}){
  let s=seed*48271
  const random=()=>(s=s*16807%2147483647)/2147483647,films=[]
  for(const k of who)films.push(await load(k))
  const time=virtualTime(),before=[Math.random,globalThis.Worker]
  Math.random=random;globalThis.Worker=Bench;globalThis.__SCANNER_BUILD__='test'
  try{
    const sim={random,net:network({latency:20,jitter:15,loss:.02,random}),phones:[],pointer:1,after:(ms,f)=>setTimeout(f,ms)}
    for(let i=0;i<who.length;i++){const p=new Person(sim,i);p.blind=blind;sim.phones.push(p)}
    const [host,...others]=sim.phones
    let failure
    for(const p of sim.phones)setInterval(()=>{if(!failure)try{p.tick(time.now)}catch(e){failure=e}},1000/30)
    host.watch(films[0],truth[who[0]]);host.menu();host.click('hostRoom');host.click('closeRides')
    // How long the first phone has had a look around before anyone comes.
    await time.run(lead*1000)
    others.forEach((p,i)=>{p.enter(host.room.key);p.watch(films[i+1],truth[who[i+1]],700*i)})
    // Where the scan of the guest ends up, at the floor a step from the first
    // phone.
    const error=p=>{
      const to=p.net.fixed??p.net.alignment.frame
      if(!to)return
      const at=project(inverse(p.frame),{x:0,y:-1.2,z:-1}),a=project(to,at),b=project(relative(p.frame,host.frame),at)
      return {flat:Math.hypot(a.x-b.x,a.z-b.z),up:a.y-b.y}
    }
    if(log)globalThis.LOGB=(net,what,m,at)=>{const p=sim.phones.find(p=>p.net===net),T=relative(p.frame,host.frame),e=f=>{const a=project(f,at),b=project(T,at);return Math.hypot(a.x-b.x,a.z-b.z).toFixed(2)+'m '+(57.3*Math.atan2(Math.sin(f.yaw-T.yaw),Math.cos(f.yaw-T.yaw))).toFixed(0)+'°'};console.log('   ',(time.now/1000-1000).toFixed(0),p.name,what,m?.count===undefined?'':m.count+'/'+m.other,m?.frame?e(m.frame):'-','now',net.alignment.frame?e(net.alignment.frame):'-')}
    if(log){const nm=net=>sim.phones.find(p=>p.net===net).name,T=()=>(time.now/1000-1000-1.5).toFixed(2);globalThis.LOGC=(net,by,d)=>console.log('   ',T(),nm(net),'gets picture of',by,'part',d[3],'/',d[4],'busy',net.sight.busy,'own',net.sight.own);globalThis.LOGD=(net,by,m)=>console.log('   ',T(),nm(net),'found',by,m.count,m.other,'floors',sim.phones.map(p=>(p.net.sight.floor+p.frame.y).toFixed(2)).join())}
    const out=others.map(()=>({})),began=net=>net
    for(let t=0;t<seconds;t+=.2){
      await time.run(200)
      if(failure)throw failure
      others.forEach((p,i)=>{if(p.net.transform)out[i].plays??=t;const e=error(p);if(e){out[i].at??=t;out[i].first??=e.flat;out[i].last=e.flat;out[i].up=e.up}})
      if(log && Math.round(t*5)%25===0)console.log(t.toFixed(0),sim.phones.map(p=>[p.name,'own',p.net.sight.own,p===host?'':error(p)?.flat.toFixed(2)].join(' ')).join(' | '))
    }
    return {out,packets:sim.net.sent,bytes:sim.net.bytes}
  }finally{time.restore();[Math.random,globalThis.Worker]=before;delete globalThis.__SCANNER_BUILD__;delete globalThis.sessionStorage}
}
if(process.argv[1]?.endsWith('reunion.mjs')){
  const say=o=>'plays after '+o.plays?.toFixed(1)+' s, '+(o.at===undefined?'not found':'found ')+(o.at===undefined?'':o.at.toFixed(1)+' s, '+(o.first*100).toFixed(0)+' cm off, now '+(o.last*100).toFixed(0)+' cm, height '+(o.up*100).toFixed(0)+' cm')
  const [host,guests,seconds='40']=process.argv.slice(2),runs=host===undefined?[[0,2],[2,0],[0,3],[3,0],[1,2],[2,1],[0,1],[1,3],[2,3],[0,2,3],[2,0,1],[0,1,2,3]]:[[+host,...guests.split(',').map(Number)]]
  for(const who of runs)console.log('host',who[0],'guests',who.slice(1).join(),'·',(await reunite(who,{seconds:+seconds,blind:!!process.env.BLIND,log:!!process.env.LOG,lead:+(process.env.LEAD??1.5)})).out.map(say).join(' | '))
}
