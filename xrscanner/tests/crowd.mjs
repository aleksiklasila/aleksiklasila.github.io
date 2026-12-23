// Several phones in one real room, each with a scan and coordinates of its
// own from another recording, play against each other over a network. A
// driver sits at each of them. Tells how well what one phone shows of the
// others fits the room as that phone knows it.
//
//   node --experimental-strip-types tests/crowd.mjs [modes] [recordings] [seconds] [rounds]
//
// LIVE=1 lets them start with a second and a half of scan and look around
// while they play, as people do.
//
// OFF=.12 puts everyone that far (and ten degrees a metre) from where they
// really are, as when phones find each other by sight.
import {Matrix4,Vector3} from 'three'
import {network} from './fake-peer.mjs'
import {Phone,relative} from './fuzz.mjs'
import {virtualTime} from './virtual.mjs'
import {Pilot} from './pilot.mjs'
import {film,real,truth} from './rooms.mjs'
import {GameScan} from '../src/gameScan.ts'
import {Ground} from '../src/ground.ts'
import {Bots} from '../src/bots.ts'
import {Site} from '../src/site.ts'
import {garage} from '../src/round.ts'
import {inverse,project} from '../src/alignment.ts'

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
// The brain of the test pilot in a phone that is in a room with others.
class Mate extends Phone{
  settle({world,eye,gaze},frame,off){
    this.world=world;this.frame=frame;this.off=off
    const p=this.pilot=Object.create(Pilot.prototype)
    Object.assign(p,{panel:this.panel,lists:this.lists,drive:this.drive,world,site:new Site(world,.05),eye:eye.clone(),gaze:gaze.clone(),matrix:new Matrix4(),keys:new Map(),pointer:1000*(this.index+1),
      time:performance.now()/1000,mind:{id:0,side:1,wishAt:0,pose:{position:new Vector3(),yaw:0,ride:'robot',motion:{}},aim:new Vector3(),nextShot:0},said:new Map(),stuck:0,moved:new Vector3(),movedAt:0})
    p.think=()=>this.think()
    this.brain=new Bots()
  }
  // The recording runs along, there and back again.
  look(now){
    const {film,low}=this.live,at=Math.max(0,Math.floor((now-this.live.from)/100)),n=film.length,i=at%(2*n),f=film[i<n?i:2*n-1-i]
    if(at===this.live.at)return
    this.live.at=at
    const e=new Matrix4().makeTranslation(0,-low,0).multiply(new Matrix4().fromArray(f.pose)).elements,c=this.drive.anchor,seen=this.drive.car.root.visible
    this.world.apply(this.scan.update({...f,time:now,pose:[...e],depth:f.depth.slice()},seen?[c.x,c.z]:[e[12]-1.2*e[8],e[14]-1.2*e[10]]).changes)
  }
  // To the coordinates of the round, and back.
  get to(){return this.net?.guest?this.net.transform:undefined}
  think(){
    const {pilot:p,to,net}=this,r=p.r,id=net?.slot??0
    if(!r || !r.started)return {}
    const local=to && inverse(to),here=q=>q && (local?{...q,...project(local,q)}:q)
    const {mind}=p,me=to?project(to,p.me):p.me
    mind.id=id;mind.pose.position.set(me.x,me.y,me.z);mind.pose.yaw=this.drive.yaw+(to?.yaw??0);mind.pose.ride=r.ride
    if(this.net.guest)r.arena.players=[...this.net.party,{id,position:mind.pose.position,motion:{}}]
    if(r.arena.walking(id)){const home=r.camp(id);return {go:here(home),stop:.03}}
    let plan
    try{plan=this.brain.plan(mind,r)}catch{}
    if(!plan)return {}
    const q=plan.rival?.position,d=q?q.distanceTo(mind.pose.position):9,toward=q=>Math.atan2(mind.pose.position.x-q.x,mind.pose.position.z-q.z)
    const inReach=q && r.armed && d<.95,extra=this.brain.detour(mind,r)
    const face=inReach?toward(q)-(to?.yaw??0):undefined
    return {go:here(extra??plan.goal),stop:extra?0:plan.stop,face,hold:inReach && d<=(plan.stop||0)+.25,fire:inReach && Math.abs(wrap(face-this.drive.yaw))<.12,
      kick:plan.kick && r.field.ball.position.distanceTo(mind.pose.position)<.33,boost:r.mode==='race' || r.mode==='tron' || !!q && r.ride==='crawler' && d<.7}
  }
  tick(){
    if(!this.pilot || this.dead || this.gone)return
    const {net}=this
    if(this.live)this.look(performance.now())
    this.act(()=>{
      if(net.guest && !net.fixed && net.hostFrame){
        const host=this.sim.phones.find(p=>p.room?.host)
        if(host){
          const f=relative(this.frame,host.frame),{x,y,yaw}=this.off,at=this.drive.anchor,c=Math.cos(yaw),s=Math.sin(yaw)
          const q=project(f,at)
          const turned={yaw:f.yaw+yaw,x:0,y:f.y+y,z:0},w=project(turned,at)
          net.fixed={...turned,x:q.x-w.x+x,z:q.z-w.z}
        }
      }
      this.pilot.frame(1/60)
    })
  }
}
const pct=(a,k)=>{a.sort((p,q)=>p-q);return a[Math.min(a.length-1,Math.floor(k*a.length))]??NaN}
export async function crowd(mode,who,{seconds=60,seed=1,off=+(process.env.OFF??0),live=!!process.env.LIVE,ride=garage[mode][0],event}={}){
  let s=seed*48271
  const random=()=>(s=s*16807%2147483647)/2147483647,rooms=[]
  // Each scan is lifted so that its floor is at height 0.
  for(const k of who){const low=(await real([k],0)).world.floor;rooms.push({...await real([k],-low),low,film:live && await film(k)})}
  const time=virtualTime(),before=Math.random
  Math.random=random
  globalThis.__SCANNER_BUILD__='test'
  try{
    const sim={random,net:network({latency:20,jitter:15,loss:.02,random}),phones:[],pointer:1,after:(ms,f)=>setTimeout(f,ms)}
    for(let i=0;i<who.length;i++)sim.phones.push(new Mate(sim,i))
    const [host,...guests]=sim.phones
    let failure
    sim.phones.forEach((p,i)=>{
      const t=truth[who[i]]
      if(i){p.enter(host.room.key)}else{host.click('switchRide');host.click('hostRoom');host.click('closeRides')}
      const a=random()*6.3
      p.settle(rooms[i],{...t,y:t.y+rooms[i].low},i?{x:off*Math.sin(a),y:off*.3*Math.cos(a),yaw:off*.17*(random()<.5?-1:1)}:{x:0,y:0,yaw:0})
      if(live){
        p.world=p.pilot.world=new Ground();p.pilot.site=new Site(p.world,.05);p.scan=new GameScan()
        p.live={film:rooms[i].film,low:rooms[i].low,from:performance.now()+(i?500+700*i:0),at:-1}
        // Where the phone was when it began.
        const f=rooms[i].film[0].pose
        p.pilot.eye.set(f[12],f[13]-rooms[i].low,f[14]);p.pilot.gaze.set(f[12]-1.1*f[8],0,f[14]-1.1*f[10])
      }
    })
    for(const p of sim.phones)setTimeout(()=>setInterval(()=>{if(!failure)try{p.tick()}catch(e){failure=e}},1000/60),random()*16)
    await time.run(live?1500+700*who.length:5000)
    if(failure)throw failure
    host.menu();host.choose('mode',mode);host.choose('choice',ride);host.choose('limit',String(seconds>60?120:60));host.click('startRound');host.click('closeRides')
    const heights=[],inside=[],kicks=[],items=[],lag=[],last=new Map()
    let shown=0,seen=0,idle=0
    for(let t=0;t<seconds;t+=1/30){
      await time.run(1000/30)
      if(failure)throw failure
      // Something happens in the middle of it.
      if(event && t>=event.at){const {run}=event;event=undefined;run(sim)}
      if(!(Math.round(t*30)%15))for(const p of sim.phones)p.click('playerReady')
      const r=(sim.phones.find(p=>!p.gone && p.room?.host)??host).play.round
      if(!r?.started){idle++;continue}
      for(const p of sim.phones)if(!p.gone){
        const {net,to}=p,f=net.guest?to:undefined
        if(net.guest && !f)continue
        const local=f && inverse(f)
        for(const [i,m] of net.models){
          seen++
          if(!m.root.visible)continue
          shown++
          const w=m.root.position,q=local?project(local,w):w,k=p.name+i,was=last.get(k)
          const v=was && [(w.x-was.w.x)*30,(w.y-was.w.y)*30,(w.z-was.w.z)*30]
          if(was?.v)kicks.push(Math.hypot(v[0]-was.v[0],v[1]-was.v[1],v[2]-was.v[2]))
          last.set(k,{w:{x:w.x,y:w.y,z:w.z},v})
          const pose=net.remotes.get(i)?.pose
          if(!pose || pose.airborne || pose.motion.rescue)continue
          const y=p.world.height(q.x,q.z,q.y-.25,q.y+.25,q.y)
          if(y!==undefined)heights.push(q.y-y)
          const c=p.world.column(q.x,q.z)
          inside.push(+(!!c && c[2]<q.y+.1 && c[3]>q.y+.12))
          // Where that ride really is.
          const o=sim.phones.find(o=>!o.gone && o.net.slot===i)
          if(o && !(p.play.round?.arena.bots&(1<<i))){
            const real=project(relative(o.frame,p.frame),o.drive.car.root.position)
            lag.push(Math.hypot(real.x-q.x,real.z-q.z))
          }
        }
        if(local){
          const g=p.play.round
          if(!g)continue
          const list=[g.target,g.medkit,g.supplies,...g.field.flags,...g.field.bases,...g.railway?.coal??[],...g.railway?.stations??[]]
          for(const o of list)if(o?.visible){const q=project(local,o.position),y=p.world.height(q.x,q.z,q.y-.3,q.y+.3,q.y);items.push(y===undefined?NaN:q.y-y)}
        }
      }
    }
    const r=(sim.phones.find(p=>!p.gone && p.room?.host)??host).play.round,known=items.filter(v=>v===v)
    return {scores:r?.arena.scores.slice(),stuck:sim.phones.map(p=>p.pilot.stuck),shown:shown/seen,idle:idle/30,
      height:[pct(heights,.05),pct(heights,.5),pct(heights,.95)],inside:inside.reduce((a,b)=>a+b,0)/inside.length,
      kick:[pct(kicks,.5),pct(kicks,.99)],lag:[pct(lag,.5),pct(lag,.95)],item:[pct(known,.05),pct(known,.5),pct(known,.95)],lost:1-known.length/(items.length||1),bytes:(sim.net.bytes??0)/seconds}
  }finally{time.restore();Math.random=before;delete globalThis.__SCANNER_BUILD__}
}
if(process.argv[1]?.endsWith('crowd.mjs')){
  const [modes='race,deathmatch,flag,paint,hill,train',list='02,20,13,0123',seconds='60',rounds='1']=process.argv.slice(2),cm=a=>a.map(v=>(100*v).toFixed(0)).join('/')
  for(const mode of modes.split(','))for(const who of list.split(','))for(let seed=1;seed<=+rounds;seed++){
    const o=await crowd(mode,[...who].map(Number),{seconds:+seconds,seed})
    console.log(mode.padEnd(10),who.padEnd(5),'scores',o.scores?.join('/').padEnd(12),'stuck',o.stuck.join('/'),'idle',o.idle.toFixed(1),'· others: height',cm(o.height),'cm, in walls',(o.inside*100).toFixed(0)+'%, off',cm(o.lag),'cm, kicks',o.kick.map(v=>v.toFixed(2)).join('/'),'m/s · things: height',cm(o.item),'cm, no floor',(o.lost*100).toFixed(0)+'%','·',(o.bytes/1000).toFixed(1),'kB/s')
  }
}
