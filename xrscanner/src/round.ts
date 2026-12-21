import * as T from 'three'
import type {Patch} from './fusion.ts'
import type {Ride} from './chassis.ts'
import {gapFloor,terrain} from './terrain.ts'
import {checkpoint,crate,flag,guns,sparks,tracer,zombie,zombieCar} from './pieces.ts'
import {Arena} from './arena.ts'
import {Rival,type Motion} from './derby.ts'
import {coords,point,radians,type Pose} from './poses.ts'

export const modes=['free','trial','survival','race','deathmatch','flag'] as const
export type Mode=typeof modes[number]
export function competitive(mode:Mode){return mode==='race' || mode==='deathmatch' || mode==='flag'}
type World=Map<number,Patch>
const down=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0))
const path=new T.Ray()
const cap=10
const carCap=6
const header=18
const pieceCount=1+guns.length+1+5+1+cap+carCap+1

// Host snapshots contain only visible pieces, indexed by the bounded
// pool below. Validate the entire packet before touching a guest scene.
export function validRound(d:Int16Array){
  if(d.length<header || (d.length-header)%5 || d.length>header+5*pieceCount ||
    d[0]<1 || d[0]>=modes.length || (d[1]!==0 && d[1]!==1) || ![30,60,120,240].includes(d[2]) ||
    d[3]<0 || d[4]<0 || d[4]>99 || d[5]<0 || d[6]<0 || d[6]>3 || d[7]<0 ||
    !guns[d[8]] || !guns[d[9]] || d[10]<0 || d[10]>15 || d[13]<-1 || d[13]>3)return false
  for(let i=header;i<d.length;i+=5)if(d[i]<0 || d[i]>=pieceCount)return false
  return true
}

function surface(map:World,cell:number,x:number,y:number,z:number,up:number,below:number){
  down.origin.set(x,y+up,z)
  return terrain(down,map,cell,up+below)
}

// Try a ring of separated directions, then a smaller radius for small scans.
// Require measured ground on the approach and reject walls across the route.
function spawn(from:T.Vector3,map:World,cell:number,far:boolean,occupied:T.Object3D[],trail?:T.Vector3[]){
  const start=Math.random()*Math.PI*2
  let best:T.Vector3|undefined,score=-Infinity
  for(let i=0;i<(trail?28:12);i++){
    const angle=start+2.4*i
    const ring=trail?(i<10?1.45:i<20?.98:.52):i<7?(far?1.05:.65):far?.55:.39
    const radius=ring*(.94+Math.random()*.32)
    const x=Math.sin(angle)*radius,z=Math.cos(angle)*radius
    const p=surface(map,cell,from.x+x,from.y,from.z+z,.17,.22)
    if(!p || occupied.some(o=>o.visible && o.position.distanceToSquared(p)<.29**2))continue
    // Keep checkpoints on measured ground, but favor routes away from
    // the whole trail, especially the last few turns. Prefer a scan edge
    // on a tie, so following the ring brings new ground into view.
    let value=0
    if(trail){
      let nearest=Infinity,recent=Infinity
      for(let j=0;j<trail.length;j++){
        const d=p.distanceToSquared(trail[j])
        nearest=Math.min(nearest,d)
        if(j>=trail.length-10)recent=Math.min(recent,d)
      }
      value=Math.sqrt(nearest)+.45*Math.sqrt(recent)+.18*radius
      if(value+.22<=score)continue
      if(!surface(map,cell,p.x+.32*x/radius,p.y,p.z+.32*z/radius,.17,.22))value+=.22
      if(value<=score)continue
    }
    if(!surface(map,cell,from.x+x*.5,from.y,from.z+z*.5,.17,.22))continue
    path.origin.copy(from)
    path.origin.y+=.16
    path.direction.set(x,p.y-from.y,z).normalize()
    if(terrain(path,map,cell,from.distanceTo(p),0))continue
    if(!trail)return p
    best=p
    score=value
  }
  return best
}

// The round owns only game pieces and the game clock. The scan is read-only.
// Reuse the same bounded pool across retries, tracking resets and game changes.
export class Round {
  root=new T.Group()
  mode:Mode='free'
  ride:Ride='crawler'
  limit=60
  elapsed=0
  points=0
  health=3
  ammo=0
  gun=0
  target=checkpoint()
  flag=flag()
  arena=new Arena()
  private boxes=guns.map(g=>crate(false,g.color))
  private nextGun=1
  get supplies(){return this.boxes[this.nextGun]}
  medkit=crate(true)
  private beams=Array.from({length:5},tracer)
  private impact=sparks()
  private impactTime=0
  private walkers:T.Object3D[]=[]
  private cars:T.Object3D[]=[]
  private rivals=Array.from({length:carCap},()=>new Rival())
  private get enemies(){return this.ride==='crawler'?this.cars:this.walkers}
  private last?:number
  private activeMs=0
  private nextSpawn=0
  private nextProbe=0
  private nextSupply=0
  private nextHealth=0
  private nextCheck=0
  private shotUntil=0
  private traceUntil=0
  private world?:World
  private cell=0
  private safeUntil=0
  private noticeUntil=0
  private notice=''
  private started=false
  private blocked=false
  private heights=new Float64Array(cap)
  private stalled=new Float64Array(cap)
  private trail:T.Vector3[]=[]

  constructor(){
    const first=zombie(),car=zombieCar()
    for(let i=0;i<cap;i++)this.walkers.push(i?first.clone():first)
    for(let i=0;i<carCap;i++)this.cars.push(i?car.clone():car)
    this.root.add(this.target,...this.boxes,this.medkit,...this.beams,this.impact,...this.walkers,...this.cars,this.flag)
    this.resetTerrain()
  }
  start(mode:Mode,ride:Ride,limit:number){
    this.root.visible=true
    this.mode=mode
    this.ride=ride
    this.limit=limit
    this.arena=new Arena()
    this.elapsed=this.points=this.safeUntil=this.noticeUntil=this.shotUntil=0
    this.health=3
    this.gun=0
    this.nextGun=1
    this.ammo=this.armed?guns[this.gun].ammo:0
    this.resetTerrain()
  }
  resetTerrain(){
    this.pause()
    this.started=false
    this.blocked=false
    this.activeMs=0
    this.world=undefined
    this.trail.length=0
    this.nextSpawn=this.nextSupply=this.nextHealth=this.nextCheck=this.nextProbe=0
    for(const o of this.root.children)o.visible=false
  }
  pause(){this.last=undefined}
  snapshot(paused:boolean,ended:boolean){
    const flags=Number(paused)+2*Number(ended)+4*Number(this.hurt)+8*Number(this.blocked)
    const d=[modes.indexOf(this.mode),Number(this.ride==='robot'),this.limit,Math.floor(this.elapsed),
      Math.floor((this.elapsed%1)*100),this.points,this.health,this.ammo,this.gun,this.nextGun,flags,
      this.arena.joined,this.arena.down,this.arena.carrier,...this.arena.scores]
    this.root.children.forEach((o,i)=>{
      if(!o.visible)return
      // Tracers use a byte each for heading and length.
      const beam=this.beams.some(b=>b===o)
      const direction=beam?new T.Vector3(0,0,1).applyQuaternion(o.quaternion):undefined
      const yaw=direction?((Math.round(Math.atan2(direction.x,direction.z)*128/Math.PI)&255)<<8) |
        Math.min(255,Math.round(o.scale.z*50)):radians(o.rotation.y)
      d.push(i,...coords(o.position),yaw)
    })
    return d
  }
  // The host simulates all contacts. Guest games only present snapshots,
  // even when a local patch is missing or disagrees about a pickup.
  present(d:Int16Array){
    this.elapsed=d[3]+d[4]/100
    this.points=d[5];this.health=d[6];this.ammo=d[7];this.gun=d[8];this.nextGun=d[9]
    this.safeUntil=d[10]&4?this.elapsed+1:0
    this.blocked=!!(d[10]&8)
    this.arena.joined=d[11];this.arena.down=d[12];this.arena.carrier=d[13]
    this.arena.scores=Array.from(d.subarray(14,18))
    for(const o of this.root.children)o.visible=false
    for(let i=header;i<d.length;i+=5){
      const o=this.root.children[d[i]],yaw=d[i+4]
      o.visible=true
      o.position.copy(point(d,i+1))
      const beam=this.beams.find(b=>b===o)
      if(beam){
        beam.rotation.set(0,(yaw>>8)*Math.PI/128,0)
        beam.scale.z=(yaw&255)/50
        beam.material.color.setHex(guns[this.gun].color)
      }else o.rotation.set(0,yaw/1000,0,'YXZ')
    }
    if(this.target.visible){
      this.target.children[2].rotation.y=this.elapsed*3
      this.target.children[2].position.y=.22+.035*Math.sin(this.elapsed*6)
    }
  }
  get timed(){return this.mode!=='survival'}
  get pvp(){return competitive(this.mode)}
  get finished(){return this.timed?this.elapsed>=this.limit:this.health<=0}
  get armed(){return (this.mode==='survival' || this.pvp) && this.ride==='robot'}
  get hurt(){return this.safeUntil-this.elapsed>.7}
  get message(){
    if(this.blocked)return 'Scan more ground nearby'
    return this.elapsed<this.noticeUntil?this.notice:''
  }
  private flash(text:string){
    this.notice=text
    this.noticeUntil=this.elapsed+.85
  }
  // Real elapsed XR time drives the clock. Cap motion on slow frames, and
  // exclude placement, menus and hidden sessions via pause().
  update(timestamp:number,player:T.Vector3,base:T.Vector3,map:World,cell:number,motion?:Motion,party:(Pose & {id:number})[]=[]){
    if(this.finished || this.mode==='free')return
    const delta=this.last===undefined?0:Math.max(0,timestamp-this.last)
    this.last=timestamp
    this.activeMs+=delta
    const time=this.activeMs
    const seconds=delta/1000
    if(this.started)this.elapsed+=seconds
    if(this.timed && this.finished){this.elapsed=this.limit;return}
    this.world=map
    this.cell=cell
    if(this.elapsed>=this.traceUntil)for(const beam of this.beams)beam.visible=false
    if(this.timed){
      this.arena.update(this.elapsed,[{id:0,position:player,motion},...party],this.pvp && this.ride==='crawler',this.mode==='deathmatch')
    }
    if(this.mode==='deathmatch'){
      this.started=true
    }else if(this.mode==='flag'){
      this.capture(time,base,map,cell)
    }else if(this.timed){
      const last=this.trail.at(-1)
      if(!last || base.distanceToSquared(last)>.32**2)this.trail.push(base.clone())
      const winner=this.target.visible?this.claim(this.target):undefined
      if(winner){
        this.trail.push(this.target.position.clone())
        this.points++
        this.arena.scores[winner.id]++
        this.flash(this.pvp?'P'+(winner.id+1)+' scored':'+1 point')
        this.target.visible=false
        this.nextSpawn=0
      }
      // After a drop, do not strand the next ring on the tabletop.
      if(this.target.visible && this.target.position.y-base.y>.45)this.target.visible=false
      if(!this.target.visible && time>=this.nextSpawn){
        const from=party.length && winner?this.trail.at(-1)!:base
        this.place(this.target,from,map,cell,true)
        this.nextSpawn=time+350
      }
      this.blocked=!this.target.visible
      if(this.target.visible){
        this.started=true
        this.target.children[2].position.y=.22+.035*Math.sin(time*.006)
        this.target.children[2].rotation.y=time*.003
      }
    }else{
      this.survive(time,Math.min(seconds,.08),player,base,map,cell,motion,party)
    }
    // A rolling scan can remove or refine the surface under a piece.
    if(time>=this.nextCheck){
      this.nextCheck=time+500
      for(const o of [this.target,this.supplies,this.medkit]){
        if(!o.visible)continue
        const {x,y,z}=o.position
        const p=surface(map,cell,x,y,z,.12,.12)
        if(p)o.position.copy(p)
        // A missing patch alone should not erase a checkpoint or pickup.
        else if((gapFloor(o.position,map,cell)??y)<y-.13 || base.distanceToSquared(o.position)>3.5**2)o.visible=false
      }
    }
  }
  private claim(o:T.Object3D){
    return this.arena.players.filter(p=>!this.arena.stunned(p.id) && this.near(p.position,o,.23))
      .sort((a,b)=>a.position.distanceToSquared(o.position)-b.position.distanceToSquared(o.position) || a.id-b.id)[0]
  }
  private capture(time:number,base:T.Vector3,map:World,cell:number){
    const {flag,target,arena}=this
    if(!target.visible){target.position.copy(base);target.visible=true}
    target.children[2].position.y=.22
    if(!flag.visible && time>=this.nextSpawn){
      this.place(flag,target.position,map,cell,true)
      this.nextSpawn=time+350
    }
    this.blocked=!flag.visible
    if(!flag.visible)return
    this.started=true
    if(arena.carrier<0)arena.carrier=this.claim(flag)?.id??-1
    const owner=arena.players.find(p=>p.id===arena.carrier)
    if(!owner){arena.carrier=-1;return}
    flag.position.copy(owner.position)
    if(this.near(owner.position,target,.23)){
      arena.scores[owner.id]++
      this.flash('P'+(owner.id+1)+' captured the flag')
      flag.visible=false
      arena.carrier=-1
      this.nextSpawn=time+650
    }
  }
  private place(o:T.Object3D,base:T.Vector3,map:World,cell:number,far:boolean){
    const p=spawn(base,map,cell,far,[...this.enemies,this.medkit,this.supplies],o===this.target?this.trail:undefined)
    if(!p)return false
    o.position.copy(p)
    o.visible=true
    return true
  }
  private near(player:T.Vector3,o:T.Object3D,radius:number){
    const p=o.position
    return Math.abs(player.y-p.y)<.24 && (player.x-p.x)**2+(player.z-p.z)**2<radius**2
  }
  private survive(time:number,dt:number,host:T.Vector3,base:T.Vector3,map:World,cell:number,drive:Motion|undefined,party:Pose[]){
    const derby=this.ride==='crawler'
    if(this.impact.visible){
      const t=(this.elapsed-this.impactTime)/.23
      this.impact.visible=t<1
      this.impact.scale.setScalar(.45+1.35*t)
      this.impact.rotation.y=t*.4
    }
    if(time>=this.nextSpawn){
      const i=this.enemies.findIndex(e=>!e.visible)
      if(i>=0 && this.place(this.enemies[i],base,map,cell,true)){
        this.started=true
        this.blocked=false
        this.heights[i]=this.enemies[i].position.y
        this.stalled[i]=0
        if(derby)this.rivals[i].start(this.enemies[i],host)
        this.nextSpawn=time+Math.max(900,3700-this.elapsed*38)/(1+.35*party.length)
      }else{
        this.blocked=!this.started
        this.nextSpawn=time+400
      }
    }
    if(!this.started)return
    if(!derby && !this.supplies.visible && time>=this.nextSupply){
      this.place(this.supplies,base,map,cell,false)
      this.nextSupply=time+500
    }
    if(this.health<3 && !this.medkit.visible && time>=this.nextHealth){
      this.place(this.medkit,base,map,cell,false)
      this.nextHealth=time+600
    }
    this.supplies.rotation.y=this.medkit.rotation.y=time*.0015
    const collected=(o:T.Object3D)=>this.near(host,o,.19) || party.some(p=>this.near(p.position,o,.19))
    if(this.supplies.visible && collected(this.supplies)){
      this.supplies.visible=false
      this.gun=this.nextGun
      this.nextGun=(this.gun+1)%guns.length
      this.ammo=guns[this.gun].ammo
      this.flash(guns[this.gun].name+' · '+this.ammo+' shots')
      this.nextSupply=time+3500
    }
    if(this.medkit.visible && this.health<3 && collected(this.medkit)){
      this.health++
      this.flash('+1 health')
      this.medkit.visible=false
      this.nextHealth=time+(derby?6500:12000)
    }
    const probe=time>=this.nextProbe
    if(probe)this.nextProbe=time+110
    const speed=Math.min(.57,.18+this.elapsed*.004)
    for(let i=0;i<this.enemies.length;i++){
      const e=this.enemies[i]
      if(!e.visible)continue
      let player=host,motion=drive
      const p=e.position
      for(const guest of party)if(guest.position.distanceToSquared(p)<player.distanceToSquared(p)){
        player=guest.position
        // The remote drive owns its velocity. Do not accumulate local
        // collision impulses into a cached network sample.
        motion={...guest.motion,velocity:guest.motion.velocity.clone()}
      }
      const dx=player.x-p.x,dz=player.z-p.z
      const d=Math.hypot(dx,dz)
      const step=derby?this.rivals[i].steer(e,dx,dz,dt,this.elapsed):Math.min(d,speed*dt)
      const x=derby?Math.sin(e.rotation.y):dx/(d||1),z=derby?Math.cos(e.rotation.y):dz/(d||1)
      if(probe){
        // Look just ahead of the feet. Climb the face before advancing
        // onto a raised top, or step down toward a lower scanned floor.
        const ahead=derby?(step<0?-.12:.12):Math.min(d,.075)
        const hit=surface(map,cell,p.x+x*ahead,p.y,p.z+z*ahead,1.1,1.4)
        this.heights[i]=hit?.y??gapFloor(p,map,cell)??p.y
      }
      const y=this.heights[i]
      if(d>3.5){
        this.stalled[i]+=dt
        if(this.stalled[i]>1.2)e.visible=false
        continue
      }
      this.stalled[i]=0
      p.y+=T.MathUtils.clamp(y-p.y,-dt*1.6,dt*.72)
      if(Math.abs(y-p.y)<.065){p.x+=x*step;p.z+=z*step}
      if(derby){
        // Separate overlapping fenders so a pack cannot drive as a stack.
        for(let j=0;j<i;j++){
          const other=this.cars[j],q=other.position
          if(!other.visible || Math.abs(q.y-p.y)>.16)continue
          const x=p.x-q.x,z=p.z-q.z,d=Math.hypot(x,z)
          if(d>=.27 || !d)continue
          const push=Math.min(.27-d,dt*1.6)/(2*d)
          p.x+=x*push;p.z+=z*push
          q.x-=x*push;q.z-=z*push
        }
        if(!motion)continue
        const impact=this.rivals[i].collide(e,player,motion)
        if(!impact)continue
        this.impact.visible=true
        this.impactTime=this.elapsed
        this.impact.position.lerpVectors(player,p,.65)
        this.impact.position.y+=.11
        this.impact.scale.setScalar(.45)
        this.impact.material.color.setHex(impact==='hit'?0xff6242:0xffcb45)
        if(impact==='ram'){this.flash('Ram! Hit it again');continue}
        if(impact!=='hit'){
          this.points++
          this.flash(impact==='smash'?'Smash! +1 wreck':'+1 wreck')
          e.visible=false
          continue
        }
      }else{
        const gait=Math.sin(this.elapsed*(6+speed*10)+i)
        e.rotation.set(-.08,Math.atan2(dx,dz),gait*.08,'YXZ')
        e.children[0].rotation.x=gait*.52
        e.children[1].rotation.x=-gait*.52
        if(!this.near(player,e,.175))continue
      }
      if(this.elapsed>=this.safeUntil){
        this.health--
        this.safeUntil=this.elapsed+1.15
        this.flash('Hit! −1 health')
        if(!derby)e.visible=false
      }
    }
  }
  shoot(player:T.Vector3,yaw:number,id=0){
    if(!this.armed || this.finished || !this.ammo)return
    if(this.pvp?!this.arena.canShoot(id):this.elapsed<this.shotUntil)return
    const gun=guns[this.gun],shotgun=this.gun===1
    if(!this.pvp)this.ammo--
    this.shotUntil=this.elapsed+gun.cooldown
    this.traceUntil=this.elapsed+.12
    const sin=Math.sin(yaw),cos=Math.cos(yaw)
    const muzzle=player.clone().add(new T.Vector3(.052*cos-.15*sin,.19,-.052*sin-.15*cos))
    // Test in the robot's local frame. The cone gives a little lateral
    // tolerance, but a miss still costs a round and travels straight ahead.
    const candidates=this.pvp?this.arena.players.filter(p=>p.id!==id && !this.arena.stunned(p.id)):
      this.enemies.flatMap((e,id)=>e.visible?[{id,position:e.position}]:[])
    const hits=candidates.filter(e=>{
      if(Math.abs(e.position.y-player.y)>.3)return false
      const x=e.position.x-player.x,z=e.position.z-player.z
      const forward=-x*sin-z*cos,side=x*cos-z*sin
      if(forward<=0 || x*x+z*z>gun.range**2 || Math.abs(side)>forward*Math.tan(gun.angle)+.035)return false
      if(this.world){
        path.origin.copy(muzzle)
        path.direction.subVectors(e.position,muzzle)
        path.direction.y+=.14
        const range=path.direction.length()
        path.direction.normalize()
        if(terrain(path,this.world,this.cell,range,0))return false
      }
      return true
    }).sort((a,b)=>a.position.distanceToSquared(player)-b.position.distanceToSquared(player))
    if(this.gun===0 && hits.length>1)hits.length=1
    if(this.pvp){
      for(const hit of hits)this.arena.hit(id,hit.id,this.mode==='deathmatch')
    }else{
      for(const enemy of hits)this.enemies[enemy.id].visible=false
      this.points+=hits.length
      if(hits.length)this.flash(hits.length===1?'Zombie down':hits.length+' zombies down')
    }
    const count=shotgun?this.beams.length:1
    for(let i=0;i<count;i++){
      const angle=yaw+(shotgun?(i-2)*gun.angle/2:0)
      const to=muzzle.clone().add(new T.Vector3(-Math.sin(angle),0,-Math.cos(angle)).multiplyScalar(gun.range))
      if(this.gun===0 && hits.length)to.copy(hits[0].position).y+=.14
      if(this.world){
        path.origin.copy(muzzle)
        path.direction.subVectors(to,muzzle).normalize()
        const wall=terrain(path,this.world,this.cell,muzzle.distanceTo(to),0)
        if(wall)to.copy(wall)
      }
      const beam=this.beams[i]
      beam.visible=true
      beam.material.color.setHex(gun.color)
      beam.position.lerpVectors(muzzle,to,.5)
      beam.scale.z=muzzle.distanceTo(to)
      beam.lookAt(to)
    }
  }
}
