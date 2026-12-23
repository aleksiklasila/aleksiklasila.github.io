import {aloft} from './derby.ts'
import {MathUtils,Quaternion,Ray,Vector3,type Object3D} from 'three'
import type {Racer} from './arena.ts'
import {surface} from './round.ts'
import {terrain} from './terrain.ts'
import {Ground,type World} from './ground.ts'
import type {Solid} from './solids.ts'
import {bed} from './builder.ts'
import {hoop,hoopHeight,hoopRadius,ramp,wedge} from './toys.ts'

export type Trick={id:number,flips:number,rolls:number,hoop:boolean,clean:boolean,points:number,dared:boolean}
const count=['','','Double ','Triple ']
// What the board above the hoops asks for, from easy to hard. Whoever does
// it first gets the prize, and then it is something else.
type Dare={text:string,flip?:number,roll?:boolean,hoop?:boolean}
export const dares:Dare[]=[
  {text:'Jump through the hoop',hoop:true},{text:'Front flip off a ramp',flip:-1},{text:'Backflip off a ramp',flip:1},
  {text:'Barrel roll off a ramp',roll:true},{text:'Backflip through the hoop',flip:1,hoop:true},
  {text:'Barrel roll through the hoop',roll:true,hoop:true},{text:'Front flip through the hoop',flip:-1,hoop:true},
  {text:'Corkscrew off a ramp',flip:0,roll:true},{text:'Corkscrew through the hoop',flip:0,roll:true,hoop:true}]
const prize=15
// More run-up than this doesn't make a ride any faster. Seconds until the
// gold on a line is there again.
const plenty=1.35,again=7
const meets=({flip,roll,hoop}:Dare,t:{flips:number,rolls:number,hoop:boolean})=>
  (flip===undefined || (flip?Math.sign(t.flips)===flip:!!t.flips)) && (!roll || !!t.rolls) && (!hoop || t.hoop)
export function trickName({flips,rolls,hoop,clean}:Trick){
  if(!clean)return 'Bail!'
  const flip=flips && count[Math.min(3,Math.abs(flips))]+(flips>0?'backflip':'front flip')
  const roll=rolls && count[Math.min(3,rolls)]+'barrel roll'
  const name=flip && roll?'Corkscrew '+flip:flip || roll || (hoop?'Hoop':'Big air')
  return name[0].toUpperCase()+name.slice(1)+(hoop && (flip || roll)?' through the hoop':'')
}

// Adds up the rotation of a body in the air. It works from poses alone, so
// guests are judged by the same rules as the host.
const delta=new Quaternion()
class Judge {
  air=false
  time=0
  flip=0
  roll=0
  hoop=false
  private last=new Quaternion()
  private before=new Vector3()
  // Returns the jump that just ended.
  watch({position:p,motion}:Racer,dt:number,hoops:{passed:(a:Vector3,b:Vector3)=>boolean}){
    const pivot=motion?.pivot,airborne=!!motion?.airborne && !aloft(motion)
    let done:{flips:number,rolls:number,hoop:boolean,clean:boolean,time:number}|undefined
    if(airborne && pivot){
      if(!this.air){this.air=true;this.time=this.flip=this.roll=0;this.hoop=false;this.last.identity();this.before.copy(p)}
      delta.copy(this.last).invert().multiply(pivot)
      if(delta.w<0)delta.set(-delta.x,-delta.y,-delta.z,-delta.w)
      const s=Math.sqrt(Math.max(1e-12,1-delta.w*delta.w)),angle=2*Math.acos(Math.min(1,delta.w))
      this.flip+=delta.x/s*angle
      this.roll+=delta.z/s*angle
      this.last.copy(pivot)
      this.time+=dt
      if(hoops.passed(this.before,p))this.hoop=true
    }else if(this.air){
      this.air=false
      // A rough touchdown within about 60 degrees still counts.
      const up=1-2*(this.last.x**2+this.last.z**2),turns=(a:number)=>Math.trunc((a+Math.sign(a)*1.1)/(2*Math.PI))
      done={flips:turns(this.flip),rolls:Math.abs(turns(this.roll)),hoop:this.hoop,clean:up>.45,time:this.time}
    }
    this.before.copy(p)
    return done
  }
}

const ray=new Ray()
class Kicker {
  ramp=ramp()
  hoop=hoop()
  dir=new Vector3()
  placedAt=0
  // How often in a row the way over it wasn't free.
  shut=0
  // Free floor before and behind it.
  back=.6
  front=.6
  laidAt=0
}
// Ramps and hoops on the scanned floor. Tricks score more in a row.
export class Stunts {
  kickers=[new Kicker(),new Kicker()]
  pieces=this.kickers.flatMap(k=>[k.ramp,k.hoop])
  combo=[0,0,0,0]
  last:Trick={id:0,flips:0,rolls:0,hoop:false,clean:true,points:0,dared:false}
  dare=0
  private daredAt=0
  private level=0
  private ramped=[false,false,false,false]
  serial=0
  private judges=[0,1,2,3].map(()=>new Judge())
  private until=[0,0,0,0]
  private recent:string[][]=[[],[],[],[]]
  private nextTry=0
  private tight=1
  private vain=0
  reset(){
    this.combo.fill(0);this.until.fill(0);this.recent=[[],[],[],[]]
    this.tight=1
    this.vain=0
    this.serial=this.nextTry=this.dare=this.level=0
    this.daredAt=-1
    this.ramped.fill(false)
    this.judges=this.judges.map(()=>new Judge())
    for(const o of [...this.pieces,...this.bricks])o.visible=false
  }
  get placed(){return this.kickers.some(k=>k.ramp.visible)}
  solids(out:Solid[]=[]){
    for(const {ramp:o} of this.kickers)if(o.visible)out.push({x:o.position.x,y:o.position.y,z:o.position.z,yaw:o.rotation.y,...wedge,slope:true})
    return out
  }
  // Needs a level run-up and landing strip without a wall in between.
  private strip(p:Vector3,dir:Vector3,map:World,cell:number,over=.17){
    const k=this.tight
    if([-.6,-.3,.35,.6,.95].map(d=>k*d).some(d=>{
      const q=surface(map,cell,p.x+d*dir.x,p.y,p.z+d*dir.z,.14,.2)
      return !q || Math.abs(q.y-p.y)>.09
    }))return false
    ray.origin.copy(p).addScaledVector(dir,-.5*k).y+=over
    ray.direction.copy(dir)
    return !terrain(ray,map,cell,1.5*k,0)
  }
  // Free floor before and behind a ramp, up to where a longer way makes no
  // difference any more.
  private reach(p:Vector3,dir:Vector3,map:World,cell:number,side:number){
    let far=.6
    while(far<plenty){
      const d=side*(far+.15),q=surface(map,cell,p.x+d*dir.x,p.y,p.z+d*dir.z,.14,.2)
      if(!q || Math.abs(q.y-p.y)>.09)break
      far+=.15
    }
    ray.origin.copy(p).y+=.17
    ray.direction.copy(dir).multiplyScalar(side)
    const wall=terrain(ray,map,cell,far+.1,0)
    return wall?Math.max(0,Math.min(far,Math.hypot(wall.x-p.x,wall.z-p.z)-.1)):far
  }
  private place(k:Kicker,base:Vector3,map:World,cell:number,now:number){
    const start=Math.random()*Math.PI*2,dir=new Vector3(),hoop=new Vector3()
    let best=0,at:Vector3|undefined
    // In a corner there is no room to speed up. Look toward the middle of the
    // floor as well.
    const heart=map instanceof Ground && map.reach?.ready?map.reach.heart:base,middle=base.clone().lerp(heart,.6)
    for(let i=0;i<24;i++){
      const a=start+2.4*i,from=i%3?base:middle,r=i<18?.95:.6,heading=a+(i%2?.5:-.5)+(i%4>1?Math.PI:0)
      const p=surface(map,cell,from.x+r*Math.sin(a),base.y,from.z+r*Math.cos(a),.17,.22)
      if(p && map instanceof Ground && map.reach && (!map.reach.near(p) || i<20 && map.reach.roundabout(p)))continue
      if(!p || this.kickers.some(o=>o!==k && o.ramp.visible && o.ramp.position.distanceTo(p)<1))continue
      dir.set(Math.sin(heading),0,Math.cos(heading))
      if(!this.strip(p,dir,map,cell))continue
      // Speed comes from the way to the ramp, so that counts most.
      const back=this.reach(p,dir,map,cell,-1),front=this.reach(p,dir,map,cell,1),ring=wedge.d+.37
      // Not through the other hoop, and not on top of whoever plays.
      hoop.copy(p).addScaledVector(dir,ring)
      const other=this.kickers.find(o=>o!==k && o.ramp.visible),apart=(a:Vector3,b:Vector3,d:number)=>Number(Math.hypot(a.x-b.x,a.z-b.z)<d)
      const crowded=(other?apart(hoop,other.hoop.position,.7)+apart(hoop,other.ramp.position,.6)+apart(p,other.hoop.position,.6):0)+apart(hoop,base,.35)
      const value=back+.6*front+.3*Math.random()-.8*crowded+4
      if(value<=best)continue
      best=value
      at=p.clone()
      k.dir.copy(dir)
      k.back=back;k.front=front
      if(back>=plenty && front>=plenty && !crowded)break
    }
    if(!at)return false
    const p=at
    k.ramp.position.copy(p)
    k.ramp.position.y=bed(map,cell,p,Math.atan2(-k.dir.x,-k.dir.z),wedge,true)??p.y
    k.ramp.rotation.y=k.hoop.rotation.y=Math.atan2(-k.dir.x,-k.dir.z)
    k.hoop.position.copy(p).addScaledVector(k.dir,wedge.d+.37)
    k.hoop.position.y=surface(map,cell,k.hoop.position.x,p.y,k.hoop.position.z,.14,.2)?.y??p.y
    k.ramp.visible=k.hoop.visible=true
    k.placedAt=now
    k.shut=0
    k.laidAt=0
    return true
  }
  // Gold along the way to the ramp and behind the hoop. It shows the line,
  // keeps a streak alive and is worth as much as the multiplier.
  bricks:Object3D[]=[]
  private line(i:number){return this.bricks.slice(3*i,3*i+3)}
  private lay(now:number,map:World,cell:number){
    for(const [i,k] of this.kickers.entries()){
      const line=this.line(i)
      if(!k.ramp.visible){for(const o of line)o.visible=false;k.laidAt=0;continue}
      if(k.laidAt && (now<k.laidAt || line.some(o=>o.visible)))continue
      k.laidAt=now+again
      const p=k.ramp.position,ahead=Math.min(k.back,1.1)
      for(const [n,d] of [-ahead,-.5*(ahead+wedge.d),Math.min(k.front,1.05)].entries()){
        const o=line[n],q=surface(map,cell,p.x+d*k.dir.x,p.y,p.z+d*k.dir.z,.2,.25)
        if(!o)continue
        if(o.visible=!!q)o.position.copy(q!)
      }
    }
  }
  update(now:number,dt:number,players:Racer[],base:Vector3,map:World,cell:number,award:(t:Trick)=>void,found?:(id:number,n:number)=>void){
    if(now>=this.nextTry){
      this.nextTry=now+.5
      for(const k of this.kickers){
        // Move on when nobody comes by, or the route leads elsewhere, or a
        // wall turned up across the way.
        k.shut=!k.ramp.visible || this.strip(k.ramp.position,k.dir,map,cell,.05+wedge.h)?0:k.shut+1
        if(k.ramp.visible && k.shut<5 && now-k.placedAt<(k.back<.9?14:25) && base.distanceTo(k.ramp.position)<3)continue
        if(k.ramp.visible && players.some(p=>p.position.distanceTo(k.ramp.position)<.6))continue
        k.ramp.visible=k.hoop.visible=false
        if(this.place(k,base,map,cell,now)){this.vain=0;break}
        // No room for a full run-up. Less of it is better than no ramp.
        if(!this.placed && ++this.vain>5){this.vain=0;this.tight=Math.max(.55,this.tight-.15)}
      }
    }
    this.lay(now,map,cell)
    for(const [i,k] of this.kickers.entries())for(const o of this.line(i))if(o.visible)for(const p of players){
      if(aloft(p.motion) || Math.abs(p.position.y-o.position.y)>.3 || Math.hypot(p.position.x-o.position.x,p.position.z-o.position.z)>.18)continue
      o.visible=false
      k.laidAt=now+again
      if(this.combo[p.id])this.until[p.id]=Math.max(this.until[p.id],now+6)
      found?.(p.id,Math.max(1,this.combo[p.id]))
      break
    }
    if(this.daredAt<0)this.daredAt=now
    // Too hard, or nobody cares. Ask for something else.
    if(now>this.daredAt+35)this.ask(now)
    const used=new Set<Kicker>()
    for(const p of players){
      if(!p.motion?.airborne)this.ramped[p.id]=this.kickers.some(k=>k.ramp.visible && k.ramp.position.distanceTo(p.position)<wedge.d+.12)
      const done=this.judges[p.id].watch(p,dt,{passed:(a,b)=>this.kickers.some(k=>{
        if(!k.hoop.visible)return false
        const h=k.hoop.position,side=(q:Vector3)=>(q.x-h.x)*k.dir.x+(q.z-h.z)*k.dir.z
        const s=side(a),t=side(b)
        if(s*t>0 || s===t || Math.abs(s)>.5 || Math.abs(t)>.5)return false
        const f=s/(s-t),x=MathUtils.lerp(a.x,b.x,f)-h.x,z=MathUtils.lerp(a.z,b.z,f)-h.z
        const across=x*k.dir.z-z*k.dir.x,up=MathUtils.lerp(a.y,b.y,f)+.13-h.y-hoopHeight
        if(Math.hypot(across,up)>hoopRadius+.04)return false
        used.add(k)
        return true
      })})
      if(now>this.until[p.id])this.combo[p.id]=0
      if(!done)continue
      const {flips,rolls,hoop,clean,time}=done
      // A ramp makes any trick worth twice as much as a hop on the spot.
      const ramped=this.ramped[p.id] || hoop,dared=clean && ramped && meets(dares[this.dare],done)
      const base=clean?(Math.abs(flips)*5+rolls*4+(flips && rolls?3:0)+(time>.72?1:0))*(ramped?2:1)+(hoop?6:0):0
      if(!base && clean || !clean && !flips && !rolls)continue
      let points=0
      if(clean){
        const key=Math.sign(flips)+' '+Math.sign(rolls)+' '+hoop,recent=this.recent[p.id]
        // Hops keep a streak going from ramp to ramp. Only ramps raise it.
        this.combo[p.id]=Math.min(5,Math.max(1,this.combo[p.id]+Number(ramped)))
        // The crowd wants to see something new.
        points=Math.max(1,Math.round(base*this.combo[p.id]*.5**recent.filter(k=>k===key).length))+(dared?prize:0)
        recent.push(key)
        if(recent.length>4)recent.shift()
        if(dared){this.level++;this.ask(now)}
        this.until[p.id]=now+9
      }else this.combo[p.id]=0
      this.last={id:p.id,flips,rolls,hoop,clean,points,dared}
      this.serial=(this.serial+1)&255
      award(this.last)
    }
    // A cleared hoop invites everyone to the next spot.
    for(const k of used)k.placedAt=now-22
  }
  // Harder ones join in as they get done.
  private ask(now:number){
    const n=Math.min(dares.length,3+this.level)
    this.daredAt=now
    this.dare=(this.dare+1+Math.floor(Math.random()*(n-1)))%n
  }
  guide(p:{x:number,y:number,z:number},yaw:number){
    for(const {ramp:o,dir} of this.kickers){
      const x=o.position.x-p.x,z=o.position.z-p.z,run=x*dir.x+z*dir.z,side=x*dir.z-z*dir.x
      if(!o.visible || run<wedge.d*.5 || run>1.2 || Math.abs(side)>.45*run+.05 || Math.abs(o.position.y-p.y)>.1)continue
      // Aim for the middle line a bit ahead rather than for the ramp.
      const ahead=Math.max(run*.5,.12),off=Math.atan2(-(x-dir.x*(run-ahead)),-(z-dir.z*(run-ahead)))-yaw
      const turn=Math.atan2(Math.sin(off),Math.cos(off))
      if(Math.abs(turn)<.7)return turn
    }
    return 0
  }
  snapshot(){
    const {id,flips,rolls,hoop,clean,points,dared}=this.last
    return [this.combo.reduce((n,c,i)=>n|c<<3*i,0),(flips+4&7)|Math.min(7,rolls)<<3|Number(hoop)<<6|Number(clean)<<7|id<<8|Number(dared)<<10,points,this.serial|this.dare<<8]
  }
  present(d:Int16Array){
    this.combo=[0,1,2,3].map(i=>(d[0]>>3*i)&7)
    this.last={flips:(d[1]&7)-4,rolls:(d[1]>>3)&7,hoop:!!(d[1]&64),clean:!!(d[1]&128),id:(d[1]>>8)&3,points:d[2],dared:!!(d[1]&1024)}
    this.serial=d[3]&255
    this.dare=Math.min(dares.length-1,d[3]>>8)
  }
  animate(now:number){
    for(const [i,o] of this.bricks.entries())if(o.visible)o.rotation.y=now*2.4+i
    for(const {hoop:o} of this.kickers)if(o.visible){
      const pulse=1+.03*Math.sin(now*9)
      o.children[0].scale.setScalar(pulse)
      o.children[1].rotation.z=now*2
    }
  }
}
