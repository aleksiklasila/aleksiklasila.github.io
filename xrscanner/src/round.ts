import * as T from 'three'
import type {Patch} from './fusion.ts'
import type {Ride} from './chassis.ts'
import {terrain} from './terrain.ts'
import {checkpoint,crate,tracer,zombie} from './pieces.ts'

export type Mode='free'|'trial'|'survival'
type World=Map<number,Patch>
const down=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0))
const path=new T.Ray()
const cap=10

function surface(map:World,cell:number,x:number,y:number,z:number,up:number,below:number){
  down.origin.set(x,y+up,z)
  return terrain(down,map,cell,up+below)
}

// Try a ring of separated directions, then a smaller radius for small scans.
// Require measured ground on the approach and reject walls across the route.
function spawn(from:T.Vector3,map:World,cell:number,far:boolean,occupied:T.Object3D[]){
  const start=Math.random()*Math.PI*2
  for(let i=0;i<12;i++){
    const angle=start+2.4*i
    const radius=(i<7?(far?1.05:.65):far?.55:.39)*(.94+Math.random()*.32)
    const x=Math.sin(angle)*radius,z=Math.cos(angle)*radius
    const p=surface(map,cell,from.x+x,from.y,from.z+z,.17,.22)
    if(!p || occupied.some(o=>o.visible && o.position.distanceToSquared(p)<.29**2))continue
    if(!surface(map,cell,from.x+x*.5,from.y,from.z+z*.5,.17,.22))continue
    path.origin.copy(from)
    path.origin.y+=.16
    path.direction.set(x,p.y-from.y,z).normalize()
    if(!terrain(path,map,cell,from.distanceTo(p),0))return p
  }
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
  target=checkpoint()
  supplies=crate(false)
  medkit=crate(true)
  private beam=tracer()
  private enemies:ReturnType<typeof zombie>[]=[]
  private last?:number
  private activeMs=0
  private nextSpawn=0
  private nextProbe=0
  private nextSupply=0
  private nextHealth=0
  private nextCheck=0
  private shotUntil=0
  private safeUntil=0
  private noticeUntil=0
  private notice=''
  private started=false
  private blocked=false
  private heights=new Float64Array(cap)
  private stalled=new Float64Array(cap)

  constructor(){
    const first=zombie()
    for(let i=0;i<cap;i++)this.enemies.push(i?first.clone():first)
    this.root.add(this.target,this.supplies,this.medkit,this.beam,...this.enemies)
    this.resetTerrain()
  }
  start(mode:Mode,ride:Ride,limit:number){
    this.mode=mode
    this.ride=ride
    this.limit=limit
    this.elapsed=this.points=this.safeUntil=this.noticeUntil=this.shotUntil=0
    this.health=3
    this.ammo=ride==='robot'?6:0
    this.resetTerrain()
  }
  resetTerrain(){
    this.pause()
    this.started=false
    this.blocked=false
    this.activeMs=0
    this.nextSpawn=this.nextSupply=this.nextHealth=this.nextCheck=this.nextProbe=0
    for(const o of this.root.children)o.visible=false
  }
  pause(){this.last=undefined}
  get finished(){return this.mode==='trial'?this.elapsed>=this.limit:this.health<=0}
  get armed(){return this.mode==='survival' && (this.ride==='robot' || this.ammo>0)}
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
  // exclude placement, menus and tracking interruptions via pause().
  update(timestamp:number,player:T.Vector3,base:T.Vector3,map:World,cell:number){
    if(this.finished || this.mode==='free')return
    const delta=this.last===undefined?0:Math.max(0,timestamp-this.last)
    this.last=timestamp
    this.activeMs+=delta
    const time=this.activeMs
    const seconds=delta/1000
    if(this.started)this.elapsed+=seconds
    if(this.mode==='trial'){
      if(this.finished){this.elapsed=this.limit;return}
      if(this.target.visible && this.near(player,this.target,.23)){
        this.points++
        this.flash('+1 point')
        this.target.visible=false
        this.nextSpawn=0
      }
      // After a drop, do not strand the next ring on the tabletop.
      if(this.target.visible && this.target.position.y-base.y>.45)this.target.visible=false
      if(!this.target.visible && time>=this.nextSpawn){
        this.place(this.target,base,map,cell,true)
        this.nextSpawn=time+350
      }
      this.blocked=!this.target.visible
      if(this.target.visible){
        this.started=true
        this.target.children[2].position.y=.22+.035*Math.sin(time*.006)
        this.target.children[2].rotation.y=time*.003
      }
    }else{
      this.survive(time,Math.min(seconds,.08),player,base,map,cell)
    }
    // A rolling scan can remove or refine the surface under a piece.
    if(time>=this.nextCheck){
      this.nextCheck=time+500
      for(const o of [this.target,this.supplies,this.medkit]){
        if(!o.visible)continue
        const {x,y,z}=o.position
        const p=surface(map,cell,x,y,z,.12,.12)
        if(p)o.position.copy(p)
        else o.visible=false
      }
    }
  }
  private place(o:T.Object3D,base:T.Vector3,map:World,cell:number,far:boolean){
    const p=spawn(base,map,cell,far,this.root.children)
    if(!p)return false
    o.position.copy(p)
    o.visible=true
    return true
  }
  private near(player:T.Vector3,o:T.Object3D,radius:number){
    const p=o.position
    return Math.abs(player.y-p.y)<.24 && (player.x-p.x)**2+(player.z-p.z)**2<radius**2
  }
  private survive(time:number,dt:number,player:T.Vector3,base:T.Vector3,map:World,cell:number){
    if(this.elapsed>=this.shotUntil)this.beam.visible=false
    if(time>=this.nextSpawn){
      const i=this.enemies.findIndex(e=>!e.visible)
      if(i>=0 && this.place(this.enemies[i],base,map,cell,true)){
        this.started=true
        this.blocked=false
        this.heights[i]=this.enemies[i].position.y
        this.stalled[i]=0
        this.nextSpawn=time+Math.max(900,3700-this.elapsed*38)
      }else{
        this.blocked=!this.started
        this.nextSpawn=time+400
      }
    }
    if(!this.started)return
    if(!this.supplies.visible && time>=this.nextSupply){
      this.place(this.supplies,base,map,cell,false)
      this.nextSupply=time+500
    }
    if(this.health<3 && !this.medkit.visible && time>=this.nextHealth){
      this.place(this.medkit,base,map,cell,false)
      this.nextHealth=time+600
    }
    this.supplies.rotation.y=this.medkit.rotation.y=time*.0015
    if(this.supplies.visible && this.near(player,this.supplies,.19) && (this.ride==='robot'||!this.ammo)){
      this.ammo=this.ride==='robot'?this.ammo+5:1
      this.flash(this.ride==='robot'?'+5 ammo':'Gun ready')
      this.supplies.visible=false
      this.nextSupply=time+(this.ride==='robot'?6000:2800)
    }
    if(this.medkit.visible && this.health<3 && this.near(player,this.medkit,.19)){
      this.health++
      this.flash('+1 health')
      this.medkit.visible=false
      this.nextHealth=time+12000
    }
    const probe=time>=this.nextProbe
    if(probe)this.nextProbe=time+110
    const speed=Math.min(.57,.18+this.elapsed*.004)
    for(let i=0;i<this.enemies.length;i++){
      const e=this.enemies[i]
      if(!e.visible)continue
      const p=e.position,dx=player.x-p.x,dz=player.z-p.z
      const d=Math.hypot(dx,dz),step=Math.min(d,speed*dt)
      const x=dx/(d||1),z=dz/(d||1)
      if(probe){
        // Look just ahead of the feet. Climb the face before advancing
        // onto a raised top, or step down toward a lower scanned floor.
        const ahead=Math.min(d,.075)
        const hit=surface(map,cell,p.x+x*ahead,p.y,p.z+z*ahead,1.1,1.4)
        this.heights[i]=hit?.y??NaN
      }
      const y=this.heights[i]
      if(!Number.isFinite(y) || d>3.5){
        this.stalled[i]+=dt
        if(this.stalled[i]>1.2)e.visible=false
        continue
      }
      this.stalled[i]=0
      p.y+=T.MathUtils.clamp(y-p.y,-dt*1.6,dt*.72)
      if(Math.abs(y-p.y)<.065){p.x+=x*step;p.z+=z*step}
      const gait=Math.sin(this.elapsed*(6+speed*10)+i)
      e.rotation.set(-.08,Math.atan2(dx,dz),gait*.08,'YXZ')
      e.children[0].rotation.x=gait*.52
      e.children[1].rotation.x=-gait*.52
      if(this.elapsed>=this.safeUntil && this.near(player,e,.175)){
        this.health--
        this.safeUntil=this.elapsed+1.15
        this.flash('Hit! −1 health')
        e.visible=false
      }
    }
  }
  shoot(player:T.Vector3){
    if(!this.armed || this.finished || !this.ammo || this.elapsed<this.shotUntil)return
    let victim:T.Object3D|undefined,best=2.6**2
    for(const e of this.enemies){
      if(!e.visible)continue
      const d=player.distanceToSquared(e.position)
      if(d<best){victim=e;best=d}
    }
    if(!victim){this.flash('No zombie in range');return}
    this.ammo--
    this.points++
    this.flash('Zombie down')
    victim.visible=false
    this.shotUntil=this.elapsed+.16
    const from=player.clone(),to=victim.position.clone()
    from.y+=.18
    to.y+=.14
    this.beam.visible=true
    this.beam.position.lerpVectors(from,to,.5)
    this.beam.scale.z=from.distanceTo(to)
    this.beam.lookAt(to)
  }
}
