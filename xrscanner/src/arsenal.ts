import {Group,Ray,Vector3,type Object3D} from 'three'
import type {Racer} from './arena.ts'
import {ownTool} from './finds.ts'
import {guns,loadout,type Kind} from './pieces.ts'
import type {Solid} from './solids.ts'
import {terrain} from './terrain.ts'
import {bed} from './builder.ts'
import {ball,bolt,glob,hole,island,pellet,post,ramp,rocket,shell,slab,repaint,turret,wedge,type Toy} from './toys.ts'
import type {World} from './ground.ts'

export type Target={id:number,position:Vector3,size?:number}
export type Fight={
  world:World,cell:number,players:Racer[],team?:(id:number)=>number
  // Who this player can hit, and what happens when it does.
  targets:(owner:number)=>Target[]
  strike:(owner:number,id:number,from:Vector3,kind:Shot['kind'])=>void
}
type Shot={o:Object3D,kind:Kind|'bolt',owner:number,v:Vector3,born:number,prey:number}
const flight={
  rocket:{speed:2.1,gravity:0,life:2.2,radius:.36},
  ball:{speed:2.3,gravity:4.2,life:2.6,radius:0},
  glob:{speed:2,gravity:3.4,life:.62,radius:0},
  bolt:{speed:3.1,gravity:0,life:.75,radius:0},
  shell:{speed:3,gravity:3.4,life:1.6,radius:.23},
  grenade:{speed:1.9,gravity:4.4,life:1.8,radius:.44},
  hole:{speed:2,gravity:4,life:1.8,radius:0}
}
const pools={rocket:4,ball:6,glob:4,bolt:8,shell:6,grenade:4,hole:2}
// How far a black hole reaches, how long it lasts and what it takes along.
export const grasp=.85
const lasting=2.1,collapse=.5
const fleeting=35,crumbling=4,watch=1.75
const ray=new Ray(),from=new Vector3(),step=new Vector3()
const seats=[0,1,2,3]
const seatColors=[0xffad42,0x55e6ff,0xd78aff,0xff7294]

// Everything that flies, gets built or shoots by itself. Only the host
// simulates it. The pieces travel in the snapshot of the round.
// A shell at a spot this close to someone is meant for them.
export const snap=.3
export class Arsenal {
  shots:Shot[]=(['rocket','ball','glob','bolt','shell','grenade','hole'] as const).flatMap(kind=>Array.from({length:pools[kind]},()=>
    ({o:kind==='rocket'?rocket():kind==='ball'?ball():kind==='glob'?glob():kind==='shell'?shell():kind==='grenade' || kind==='hole'?pellet():bolt(),kind,owner:0,v:new Vector3(),born:0,prey:-1})))
  islands=Array.from({length:24},(_,i)=>island(i))
  ramps=seats.map(()=>ramp())
  turrets=seats.map(i=>turret(seatColors[i]))
  private coats=[...seatColors]
  // In the color of the player or the team.
  dress(colors:number[]){
    for(const i of seats)if(this.coats[i]!==colors[i]){repaint(this.turrets[i],this.coats[i],colors[i]);this.coats[i]=colors[i]}
  }
  holes=[0,1].map(()=>({o:hole() as Object3D,owner:0,until:0}))
  hooks:Object3D[]=seats.map(()=>new Group())
  pieces:Object3D[]=[...this.shots.map(s=>s.o),...this.islands,...this.ramps,...this.turrets,...this.hooks,...this.holes.map(h=>h.o)]
  // Position in the loadout and when the next turret or ramp is ready.
  pick=[0,0,0,0]
  // What each has in the second hand, one of the tools in finds.ts.
  piece=[0,0,0,0]
  ready=[0,0,0,0]
  now=0
  private until=new Map<Object3D,number>()
  private next=[0,0,0,0]
  reset(){
    this.pick.fill(0);this.piece.fill(0);this.ready.fill(0);this.next.fill(0)
    this.now=0
    this.until.clear()
    for(const o of this.pieces)o.visible=false
  }
  // A player who left takes nothing along, but the seat starts fresh.
  // How long everything takes to be ready again, by the rules of the house.
  pace=1
  vacate(id:number,tool=0){this.piece[id]=tool;this.pick[id]=this.ready[id]=0;this.turrets[id].visible=this.hooks[id].visible=false}
  gun(id:number){return loadout[this.pick[id]]}
  swap(id:number){this.pick[id]=(this.pick[id]+1)%loadout.length}
  solids(out:Solid[]=[]){
    const add=(o:Object3D,size:{w:number,d:number,h:number},slope?:boolean)=>{
      if(o.visible)out.push({x:o.position.x,y:o.position.y,z:o.position.z,yaw:o.rotation.y,...size,slope})
    }
    for(const o of this.islands)add(o,slab)
    for(const o of this.ramps)add(o,wedge,true)
    for(const o of this.turrets)add(o,post)
    return out
  }
  // Whoever stands on a turret controls it, whoever built it.
  mounted(p:Vector3){
    return this.turrets.find(t=>t.visible && Math.abs(p.x-t.position.x)<.14 && Math.abs(p.z-t.position.z)<.14 &&
      p.y-t.position.y>.08 && p.y-t.position.y<.32)
  }
  private launch(kind:Shot['kind'],p:Vector3,v:Vector3,owner:number){
    const free=this.shots.filter(s=>s.kind===kind)
    const s=free.find(s=>!s.o.visible)??free.sort((a,b)=>a.born-b.born)[0]
    s.owner=owner
    s.born=this.now
    s.v.copy(v)
    s.prey=-1
    s.o.position.copy(p)
    s.o.rotation.set(0,Math.atan2(-v.x,-v.z),0)
    s.o.visible=true
    return s
  }
  // Rides aim with their heading only. Tilt a shot toward a target close to
  // that line, so a rival on a table or below one can be hit.
  shoot(index:number,muzzle:Vector3,yaw:number,owner:number,fight:Fight,aim?:Vector3){
    const kind=guns[index].kind!,f=flight[kind]
    const v=new Vector3(-Math.sin(yaw),0,-Math.cos(yaw))
    if(kind==='glob'){
      // Bricks go where the phone points, as far as they reach.
      const to=aim && aim.distanceTo(muzzle)<guns[index].range?aim.clone():muzzle.clone().addScaledVector(v,.75).setY(muzzle.y-.16)
      const t=Math.max(.16,Math.min(f.life-.02,to.distanceTo(muzzle)/f.speed))
      v.subVectors(to,muzzle).divideScalar(t)
      v.y+=f.gravity*t/2
      this.launch(kind,muzzle,v,owner)
      return
    }
    if(kind==='shell' || kind==='grenade' || kind==='hole'){
      // A low arc to the spot in the sights, or to a rival right next to it.
      const to=aim?aim.clone():muzzle.clone().addScaledVector(v,1.5).setY(muzzle.y-.14)
      const rival=aim && fight.targets(owner).map(t=>t.position).filter(q=>q.distanceTo(to)<snap).sort((a,b)=>a.distanceToSquared(to)-b.distanceToSquared(to))[0]
      if(rival)to.copy(rival).y+=.07
      const far=to.distanceTo(muzzle),range=guns[index].range
      if(far>range)to.lerp(muzzle,1-range/far)
      const t=Math.max(.1,to.distanceTo(muzzle)/f.speed)
      v.subVectors(to,muzzle).divideScalar(t)
      v.y+=f.gravity*t/2
      this.launch(kind,muzzle,v,owner)
      return
    }
    let rise=kind==='ball'?.16:0
    for(const {position:q} of fight.targets(owner)){
      const dx=q.x-muzzle.x,dz=q.z-muzzle.z,d=Math.hypot(dx,dz),along=dx*v.x+dz*v.z
      if(along>0 && d<guns[index].range && Math.abs(dx*v.z-dz*v.x)<.12+.16*along){rise+=(q.y+.12-muzzle.y)/d;break}
    }
    v.y=Math.max(-.8,Math.min(.8,rise))
    this.launch(kind,muzzle,v.normalize().multiplyScalar(f.speed),owner)
  }
  // Slabs lie on a common grid, so their studs line up and a second hit on
  // the same spot either reinforces a slab or stacks another one on top.
  build(hit:Vector3,now=this.now,permanent=false){
    const x=Math.round(hit.x/.12)*.12,z=Math.round(hit.z/.12)*.12
    let y=hit.y
    for(const o of this.islands)if(o.visible){
      const p=o.position
      if(Math.abs(p.x-x)>.2 || Math.abs(p.z-z)>.2)continue
      const same=Math.abs(p.x-x)<.01 && Math.abs(p.z-z)<.01
      if(same && !permanent && y>p.y-.03 && y<p.y+slab.h+.03 && o.userData.variant!==1){
        o.userData.variant=1
        this.until.set(o,Infinity)
        return o
      }
      // Level with a neighbor, or on top of it.
      if(Math.abs(y-p.y-slab.h)<.03)y=same || Math.abs(hit.x-p.x)<slab.w && Math.abs(hit.z-p.z)<slab.d?p.y+slab.h:p.y
      else if(Math.abs(y-p.y)<.03)y=p.y
    }
    const spare=this.islands.find(o=>!o.visible)??[...this.islands].sort((a,b)=>(this.until.get(a)??0)-(this.until.get(b)??0))[0]
    spare.position.set(x,y,z)
    spare.rotation.set(0,0,0)
    spare.userData.variant=permanent?1:0
    spare.visible=true
    this.until.set(spare,permanent?Infinity:now+fleeting)
    return spare
  }
  // A wall that stood there before this phone hosted.
  stand(o:Object3D){this.until.set(o,o.userData.variant===1?Infinity:this.now+fleeting)}
  // It gives way in a moment, unless it already does.
  crack(o:Object3D,seconds:number){
    if(o.userData.variant===2)return
    o.userData.variant=2
    this.until.set(o,this.now+seconds)
  }
  // Ahead of the ride, on whatever ground is there.
  private ahead(p:Vector3,yaw:number,distance:number,world:World,cell:number){
    ray.origin.set(p.x-distance*Math.sin(yaw),p.y+.16,p.z-distance*Math.cos(yaw))
    ray.direction.set(0,-1,0)
    return terrain(ray,world,cell,.5)
  }
  // Rises away from the ride. Placing it at an aimed spot works as well.
  wedge(id:number,p:Vector3,yaw:number,world:World,cell:number,now=this.now,aim?:Vector3){
    if(now<this.ready[id])return
    // With some room to get up to speed.
    const at=aim ?? this.ahead(p,yaw,wedge.d+.34,world,cell)??this.ahead(p,yaw,wedge.d+.2,world,cell)
    if(!at)return
    const o=this.ramps[id]
    o.position.copy(at)
    o.position.y=bed(world,cell,at,yaw,wedge,true)??at.y
    o.rotation.set(0,yaw,0)
    o.visible=true
    this.until.set(o,aim?Infinity:now+14)
    this.ready[id]=aim?now+.4:now+7*this.pace
    return o
  }
  // Two slabs side by side and two high, across the way of the ride.
  wall(id:number,p:Vector3,yaw:number,world:World,cell:number,now=this.now){
    if(now<this.ready[id])return
    for(const side of [-.12,.12]){
      const at=this.ahead(p.clone().add(new Vector3(side*Math.cos(yaw),0,-side*Math.sin(yaw))),yaw,.36,world,cell)
      if(!at)continue
      const low=this.build(at,now),top=low.position.clone()
      top.y+=slab.h
      const high=this.stack(top,now)
      this.stack(high.position.clone().setY(high.position.y+slab.h),now)
    }
    this.ready[id]=now+9*this.pace
  }
  private stack(p:Vector3,now:number){
    const o=this.islands.find(o=>!o.visible)??[...this.islands].sort((a,b)=>(this.until.get(a)??0)-(this.until.get(b)??0))[0]
    o.position.copy(p)
    o.rotation.set(0,0,0)
    o.userData.variant=0
    o.visible=true
    this.until.set(o,now+fleeting)
    return o
  }
  // One tap for whatever is in hand.
  // Goes up first, then after whoever is in front, as well as it can turn. One
  // can shake it off around a corner.
  private seeker(id:number,p:Vector3,yaw:number,fight:Fight,now=this.now){
    if(now<this.ready[id])return
    const sin=Math.sin(yaw),cos=Math.cos(yaw)
    const prey=fight.targets(id).map(t=>{const x=t.position.x-p.x,z=t.position.z-p.z,d=Math.hypot(x,z)||1;return {id:t.id,d:d*(1.6-(-x*sin-z*cos)/d),far:d}}).filter(t=>t.far<5).sort((a,b)=>a.d-b.d)[0]
    const s=this.launch('rocket',new Vector3(p.x-.08*sin,p.y+.24,p.z-.08*cos),new Vector3(-.35*sin,1.1,-.35*cos),id)
    if(prey)s.prey=prey.id
    else s.v.set(-1.5*sin,0,-1.5*cos)
    this.ready[id]=now+14*this.pace
  }
  raise(id:number,p:Vector3,yaw:number,world:World,cell:number,fight:Fight,now=this.now){
    if(this.piece[id]===1)this.seeker(id,p,yaw,fight,now)
    else if(this.piece[id]===2)this.wedge(id,p,yaw,world,cell,now)
    else this.deploy(id,p,yaw,world,cell,now)
  }
  deploy(id:number,p:Vector3,yaw:number,world:World,cell:number,now=this.now){
    if(now<this.ready[id])return
    const at=this.ahead(p,yaw,.3,world,cell)
    if(!at)return
    const t=this.turrets[id]
    t.position.copy(at)
    t.rotation.set(0,0,0)
    t.userData.head!.rotation.y=yaw
    t.userData.variant=0
    t.visible=true
    this.until.set(t,now+18)
    this.next[id]=now+.9
    this.ready[id]=now+26*this.pace
    return t
  }
  // One that nobody carries. It takes the place of the oldest one if need be.
  sentry(p:Vector3,yaw:number,world:World,cell:number,life:number){
    const old=(o:Object3D)=>o.visible?this.until.get(o)??0:-1
    const i=seats.slice().sort((a,b)=>old(this.turrets[a])-old(this.turrets[b]))[0]
    this.ready[i]=0
    const t=this.deploy(i,p,yaw,world,cell)
    if(t)this.until.set(t,this.now+life)
    return t
  }
  // Fired by the rider. Two barrels, no cooldown to speak of.
  volley(t:Toy,yaw:number,id:number,fight:Fight){
    const i=this.turrets.indexOf(t)
    if(this.now<this.next[i])return false
    this.next[i]=this.now+.17
    t.userData.head!.rotation.y=yaw
    this.bolt(t,yaw,id,fight,(Math.random()-.5)*.05)
    return true
  }
  private bolt(t:Toy,yaw:number,owner:number,fight:Fight,off:number,target?:Vector3){
    const sin=Math.sin(yaw+off),cos=Math.cos(yaw+off)
    from.copy(t.position).add(step.set(-.21*sin,.1,-.21*cos))
    let rise=0
    for(const {position:q} of target?[{position:target}]:fight.targets(owner)){
      const dx=q.x-from.x,dz=q.z-from.z,d=Math.hypot(dx,dz),along=-dx*sin-dz*cos
      if(along>0 && d<2.2 && Math.abs(dx*cos-dz*sin)<.1+.14*along){rise=(q.y+.1-from.y)/d;break}
    }
    this.launch('bolt',from,new Vector3(-sin,Math.max(-.7,Math.min(.7,rise)),-cos).normalize().multiplyScalar(flight.bolt.speed),owner)
  }
  // Knock down everyone in reach with a clear line, and break what is built.
  private blast(p:Vector3,radius:number,owner:number,fight:Fight,kind:Shot['kind']){
    for(const o of this.islands)if(o.visible && o.position.distanceTo(p)<radius){
      if(o.userData.variant===1){o.userData.variant=0;this.until.set(o,this.now+fleeting/2)}
      else o.visible=false
    }
    for(const o of [...this.turrets,...this.ramps])if(o.visible && o.position.distanceTo(p)<radius*.9)o.visible=false
    for(const {id,position} of fight.targets(owner)){
      if(position.distanceTo(p)>=radius)continue
      ray.origin.copy(p).y+=.05
      ray.direction.subVectors(position,ray.origin);ray.direction.y+=.1
      const d=ray.direction.length()
      ray.direction.normalize()
      if(!terrain(ray,fight.world,fight.cell,Math.max(0,d-.03),0))fight.strike(owner,id,p,kind)
    }
  }
  private land(s:Shot,p:Vector3,fight:Fight){
    s.o.visible=false
    if(s.kind==='glob'){this.build(p);return}
    if(s.kind==='hole'){
      const h=this.holes.find(h=>!h.o.visible)??this.holes[0]
      h.o.position.copy(p).y+=.12
      h.o.visible=true
      h.owner=s.owner
      h.until=this.now+lasting
      return
    }
    const {radius}=flight[s.kind]
    if(radius)this.blast(p,radius,s.owner,fight,s.kind)
  }
  // Which way and how hard the holes pull at a spot, from zero to one.
  pull(p:{x:number,y:number,z:number},out:Vector3){
    out.setScalar(0)
    for(const {o} of this.holes)if(o.visible){
      const x=o.position.x-p.x,z=o.position.z-p.z,d=Math.hypot(x,z)
      if(d>grasp || d<.03 || Math.abs(o.position.y-p.y-.1)>.4)continue
      const force=(.35+.65*(1-d/grasp))/d
      out.x+=x*force;out.z+=z*force
    }
    return out.x!==0 || out.z!==0
  }
  private fly(s:Shot,dt:number,fight:Fight){
    const f=flight[s.kind],p=s.o.position,{world,cell}=fight
    const blocked=(x:number,y:number,z:number)=>{
      const d=Math.hypot(x,y,z)
      if(d<1e-6)return
      ray.origin.copy(p)
      ray.direction.set(x/d,y/d,z/d)
      return terrain(ray,world,cell,d+.02,0)
    }
    const age=this.now-s.born
    if(s.prey>=0 && age>.32){
      const all=fight.targets(s.owner),q=(all.find(t=>t.id===s.prey) ?? all.map(t=>({t,d:t.position.distanceTo(p)})).filter(t=>t.d<1.5).sort((a,b)=>a.d-b.d)[0]?.t)?.position
      if(q){
        const want=step.set(q.x-p.x,q.y+.1-p.y,q.z-p.z).normalize(),way=s.v.clone().normalize(),off=way.angleTo(want)
        way.lerp(want,Math.min(1,3.6*dt/Math.max(.05,off))).normalize()
        // Slower where it has to turn hard, or it would circle around whoever
        // is inside its turning circle until its time is up.
        s.v.copy(way.multiplyScalar(1.45*Math.max(.4,Math.cos(off))))
        // Past the closest point, and close enough.
        if(off>Math.PI/2 && Math.hypot(q.x-p.x,q.y+.1-p.y,q.z-p.z)<.8*f.radius){this.land(s,p.clone(),fight);return}
      }
    }
    if(age>(s.prey>=0?4.2:f.life)){this.land(s,p.clone(),fight);return}
    const n=Math.max(1,Math.ceil(s.v.length()*dt/.06)),h=dt/n
    for(let i=0;i<n;i++){
      s.v.y-=f.gravity*h
      const hit=blocked(s.v.x*h,s.v.y*h,s.v.z*h)
      if(hit){
        if(s.kind!=='ball'){this.land(s,hit,fight);return}
        // Turn back only the part that runs into something.
        const v=s.v
        if(blocked(0,v.y*h,0))v.y*=-.78
        else if(blocked(v.x*h,0,0))v.x*=-.9
        else if(blocked(0,0,v.z*h))v.z*=-.9
        else v.multiplyScalar(-.8)
        continue
      }
      p.addScaledVector(s.v,h)
      if(s.kind==='glob')continue
      for(const {id,position:q,size=1} of fight.targets(s.owner)){
        if(Math.abs(q.y+.12*size-p.y)>.16*size || (q.x-p.x)**2+(q.z-p.z)**2>(.105*size)**2)continue
        s.o.visible=false
        if(f.radius)this.blast(p,f.radius,s.owner,fight,s.kind)
        else fight.strike(s.owner,id,p,s.kind)
        return
      }
    }
    s.o.rotation.y=Math.atan2(-s.v.x,-s.v.z)
  }
  update(now:number,dt:number,fight:Fight){
    this.now=now
    for(const s of this.shots)if(s.o.visible)this.fly(s,dt,fight)
    for(const h of this.holes)if(h.o.visible && now>=h.until){
      h.o.visible=false
      this.blast(h.o.position,collapse,h.owner,fight,'hole')
    }
    for(const o of [...this.islands,...this.ramps,...this.turrets]){
      if(!o.visible)continue
      const left=(this.until.get(o)??Infinity)-now
      if(left<=0)o.visible=false
      else if(left<crumbling && o.userData.variant===0 && this.islands.includes(o as Toy))o.userData.variant=2
    }
    for(let i=0;i<4;i++){
      const player=fight.players.find(p=>p.id===i),rope=player?.motion?.rope
      this.hooks[i].visible=!!rope
      if(rope)this.hooks[i].position.copy(rope)
      const t=this.turrets[i]
      if(!t.visible)continue
      if(fight.players.some(p=>this.mounted(p.position)===t))continue
      const p=t.position,head=t.userData.head!
      const target=fight.targets(i).filter(q=>q.position.distanceTo(p)<watch).sort((a,b)=>a.position.distanceToSquared(p)-b.position.distanceToSquared(p))[0]
      if(!target){head.rotation.y+=dt*.8;continue}
      const wish=Math.atan2(p.x-target.position.x,p.z-target.position.z),off=Math.atan2(Math.sin(wish-head.rotation.y),Math.cos(wish-head.rotation.y))
      head.rotation.y+=Math.max(-4*dt,Math.min(4*dt,off))
      if(now<this.next[i] || Math.abs(off)>.12)continue
      this.next[i]=now+.85
      this.bolt(t,head.rotation.y,i,fight,(Math.random()-.5)*.12,target.position)
    }
  }
  // Runs on every phone.
  animate(now:number){
    for(const o of this.islands)if(o.visible){
      const {variant,parts}=o.userData
      parts![1].visible=variant===1
      o.scale.setScalar(variant===2?.96+.04*Math.sin(now*22):1)
    }
    for(const {o,kind} of this.shots)if(o.visible && (kind==='ball' || kind==='glob'))o.rotation.x=now*9
    for(const {o} of this.holes)if(o.visible){
      o.children[1].rotation.z=now*7;o.children[1].rotation.y=.5*Math.sin(now*4)
      o.children[2].rotation.z=-now*5;o.children[2].rotation.y=.5*Math.cos(now*3)
      o.children[3].scale.setScalar(1-.65*((now*1.4)%1))
      o.children[0].scale.setScalar(1+.15*Math.sin(now*19))
    }
  }
  snapshot(now:number){
    return [this.pick.reduce((n,p,i)=>n|p<<3*i,0),...this.ready.map((t,i)=>Math.max(0,Math.min(3000,Math.round((t-now)*10)))|this.piece[i]<<12)]
  }
  present(now:number,d:Int16Array){
    this.pick=seats.map(i=>Math.min(loadout.length-1,(d[0]>>3*i)&7))
    this.ready=seats.map(i=>now+(d[1+i]&4095)/10)
    this.piece=seats.map(i=>Math.min(ownTool,Math.max(0,d[1+i])>>12))
    this.now=now
  }
}
