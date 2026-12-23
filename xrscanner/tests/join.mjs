// How long do phones take to find each other when every one of them has its own
// scan, with the depth errors of a real phone? People stand around in the same
// room and look about. Prints when each guest was in, how far off, and how far
// off it is at the end.
//
//   node --experimental-strip-types tests/join.mjs [noise] [seeds] [seconds] [room]
import {Matrix4,Vector3} from 'three'
import {network} from './fake-peer.mjs'
import {Phone,relative} from './fuzz.mjs'
import {home} from './pilot.mjs'
import {dirty} from './rough.mjs'
import {virtualTime} from './virtual.mjs'
import {inverse,project} from '../src/alignment.ts'
import {Chart,locate,realign} from '../src/chart.ts'
import {simulate} from '../src/demo.ts'
import {GameScan} from '../src/gameScan.ts'
import {Ground} from '../src/ground.ts'
import {match} from '../src/match.ts'

// Half the size and the furniture: [x0, z0, x1, z1, height].
export const rooms={
  square:[2.5,2.5,home],
  bedroom:[1.6,2.1,[[-.7,-2,.8,-.1,.5],[-1.6,-2,-1.2,-1.6,.5],[-1.6,.6,-1.05,2.1,2]]],
  open:[3.6,2.6,[[-3.4,.8,-2.5,2.4,.45],[-2,1.2,-1.3,1.8,.4],[1.2,-.6,2.6,.4,.74],[1.5,-1.1,1.9,-.75,.9],[2,.55,2.4,.9,.9],[-3.6,-2.6,-1.5,-2,.9],[2.9,1.6,3.6,2.6,1.9]]],
  hallway:[.75,3,[[-.75,-1.2,-.4,-.3,.9],[.45,1.4,.75,2.2,.45]]],
  bare:[2,1.6,[[1.3,-1.6,2,-.9,.5]]]
}
class Matcher{
  postMessage(d){
    setTimeout(()=>{
      if(this.gone)return
      if(!d.tiles){this.onmessage({data:match(d.local,d.host)});return}
      const chart=Chart.from(d.tiles)
      this.onmessage({data:d.search || !d.frame?{place:locate(chart,d.own,d.center,d.y,d.frame)}:realign(chart,d.own,d.center,d.frame)})
    },60)
  }
  terminate(){this.gone=true}
}
class Person extends Phone{
  stand(at){
    this.at=at;this.scan=new GameScan();this.world=new Ground()
    this.eye=new Vector3();this.gaze=new Vector3();this.frames=0
  }
  tick(t){
    if(!this.world)return
    const a=t/1000*.45*(1+.25*this.index)+this.index*2,r=.9+.7*Math.sin(a*2.3),back=inverse(this.frame),{random,noise}=this.sim
    this.eye.set(this.at.x+.25*Math.sin(a*.7),1.45,this.at.z+.25*Math.cos(a*.6))
    this.gaze.set(this.eye.x+r*Math.sin(a),0,this.eye.z+r*Math.cos(a))
    const place=new Matrix4().makeRotationY(back.yaw).setPosition(back.x,back.y,back.z)
    if(this.frames++%3===0){
      const f=dirty(simulate(this.eye.toArray(),this.gaze.toArray(),this.sim.solid,t,120,160,.004),noise,random),c=this.drive.anchor
      f.pose=place.clone().multiply(new Matrix4().fromArray(f.pose)).toArray()
      this.world.apply(this.scan.update(f,[c.x,c.z]).changes)
    }
    const look=new Matrix4().lookAt(this.eye,this.gaze,new Vector3(0,1,0)).setPosition(this.eye)
    this.act(()=>this.drive.frame(t,{transform:{matrix:place.multiply(look).elements},tracked:true},this.world,.05))
  }
}
export async function join(seed,noise,seconds=60,guests=2,room='square'){
  const [hx,hz,boxes]=rooms[room],solid=[[-hx,-.08,-hz,hx,0,hz],[-hx-.1,0,-hz,-hx,2.4,hz],[hx,0,-hz,hx+.1,2.4,hz],[-hx,0,-hz-.1,hx,2.4,-hz],
    [-hx,0,hz,hx,2.4,hz+.1],...boxes.map(b=>[b[0],0,b[1],b[2],b[4],b[3]])]
  let s=seed*48271
  const random=()=>(s=s*16807%2147483647)/2147483647,time=virtualTime(),before=[Math.random,globalThis.Worker]
  Math.random=random;globalThis.Worker=Matcher;globalThis.__SCANNER_BUILD__='test'
  try{
    for(let i=0;i<9;i++)random()
    const sim={random,noise,solid,net:network({latency:20,jitter:15,loss:.01,random}),phones:[],pointer:1,after:(ms,f)=>setTimeout(f,ms)}
    for(let i=0;i<=guests;i++)sim.phones.push(new Person(sim,i))
    const [host,...others]=sim.phones,free=(x,z)=>!boxes.some(b=>x>b[0]-.2 && x<b[2]+.2 && z>b[1]-.2 && z<b[3]+.2)
    const spot=()=>{for(;;){const x=(random()*2-1)*Math.max(.1,hx-.7),z=(random()*2-1)*Math.max(.1,hz-.7);if(free(x,z))return {x,z}}}
    let failure
    for(const p of sim.phones)setInterval(()=>{if(!failure)try{p.tick(time.now)}catch(e){failure=e}},1000/30)
    host.stand(spot());host.menu();host.click('hostRoom');host.click('closeRides')
    await time.run(1500)
    for(const p of others){p.enter(host.room.key);p.stand(spot())}
    // In the middle of the room, and how far apart they think the floor is.
    const error=p=>{
      const to=p.net.fixed??p.net.alignment.frame
      if(!to)return
      const at=project(inverse(p.frame),{x:0,y:0,z:0}),a=project(to,at),b=project(relative(p.frame,host.frame),at)
      return {flat:Math.hypot(a.x-b.x,a.z-b.z),up:Math.abs(a.y-b.y)}
    }
    const out=others.map(()=>({}))
    for(let t=0;t<seconds;t+=.2){
      await time.run(200)
      if(failure)throw failure
      others.forEach((p,i)=>{const e=error(p);if(e){out[i].at??=t;out[i].first??=e.flat;out[i].last=e.flat;out[i].up=e.up}})
    }
    return out
  }finally{time.restore();[Math.random,globalThis.Worker]=before;delete globalThis.__SCANNER_BUILD__;delete globalThis.sessionStorage}
}
if(process.argv[1]?.endsWith('join.mjs')){
  const [noise='.03',seeds='8',seconds='60',name]=process.argv.slice(2),cm=v=>(v*100).toFixed(0)+' cm'
  for(const room of name?[name]:Object.keys(rooms))for(let k=1;k<=+seeds;k++)console.log(room.padEnd(8),k,(await join(k,+noise,+seconds,2,room)).map(o=>o.at===undefined?'never':o.at.toFixed(1)+' s, '+cm(o.first)+' off, now '+cm(o.last)+', height '+cm(o.up)).join(' | '))
}
