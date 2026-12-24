import * as T from 'three'
import {equipment,sparks} from './pieces.ts'
import type {World} from './ground.ts'
import {terrain} from './terrain.ts'

// power is what only one kind of ride can do.
export type Action='fire'|'trap'|'grenade'|'pass'|'power'|`pick${0|1|2|3|4|5}`
export const actions:Action[]=['fire','trap','grenade','pass','pick0','pick1','pick2','pick3','pick4','pick5','power']

// All collision and cooldown decisions happen on the host. Clients animate
// the same bounded set of visible effects from the round clock.
export class Gear {
  traps=[equipment(false),equipment(false)]
  barrel=equipment(true)
  bomb=new T.Mesh(new T.IcosahedronGeometry(.043,1),new T.MeshStandardMaterial({color:0x493723,emissive:0xff5500}))
  burst=sparks()
  pieces=[...this.traps,this.barrel,this.bomb,this.burst]
  // Who used it last.
  by=0
  trapAt=0
  grenadeAt=0
  private barrelAt=0
  private exploded=-1
  private tossed=0
  private start=new T.Vector3()
  private end=new T.Vector3()
  private ray=new T.Ray()
  // Shorter waits, from a reward.
  haste=1
  // By the rules of the house.
  pace=1
  // Something else blew up.
  boom(p:T.Vector3,now:number){
    this.exploded=now
    this.burst.visible=true
    this.burst.position.copy(p);this.burst.position.y+=.08
  }
  reset(){
    this.haste=1
    this.trapAt=this.grenadeAt=0
    this.barrelAt=1.5
    this.exploded=-1
    for(const o of this.pieces)o.visible=false
  }
  use(action:Action,now:number,p:T.Vector3,yaw:number,world:World,cell:number,id=0){
    if(action==='trap'){
      if(now<this.trapAt)return
      const trap=this.traps.find(t=>!t.visible)??this.traps[0]
      this.traps.splice(this.traps.indexOf(trap),1)
      this.traps.push(trap)
      this.ray.origin.copy(p);this.ray.origin.y+=.12
      this.ray.direction.set(0,-1,0)
      trap.position.copy(terrain(this.ray,world,cell,1.2)??p)
      trap.visible=true
      this.by=id
      this.trapAt=now+6*this.haste*this.pace
    }else if(action==='grenade' && now>=this.grenadeAt){
      this.start.copy(p);this.start.y+=.21
      this.end.copy(p).add(new T.Vector3(-Math.sin(yaw),0,-Math.cos(yaw)).multiplyScalar(1.05))
      this.ray.origin.copy(this.end);this.ray.origin.y+=.35
      this.ray.direction.set(0,-1,0)
      const floor=terrain(this.ray,world,cell,.95)
      if(floor)this.end.copy(floor)
      this.end.y+=.045
      this.bomb.position.copy(this.start)
      this.bomb.visible=true
      this.by=id
      this.tossed=now
      this.grenadeAt=now+4*this.haste*this.pace
    }
  }
  update(now:number,enemies:T.Object3D[],drivers:T.Vector3[],place:()=>boolean,world:World,cell:number,
    hurt:(i:number,from:T.Vector3)=>void){
    const blast=(o:T.Object3D,radius:number)=>{
      o.visible=false
      this.boom(o.position,now)
      for(const [i,enemy] of enemies.entries())if(enemy.visible && o.position.distanceToSquared(enemy.position)<radius*radius){
        this.ray.origin.copy(this.burst.position)
        this.ray.direction.subVectors(enemy.position,this.ray.origin);this.ray.direction.y+=.1
        const range=this.ray.direction.length()
        this.ray.direction.normalize()
        if(terrain(this.ray,world,cell,range,0))continue
        hurt(i,o.position)
      }
    }
    if(this.bomb.visible){
      const t=Math.min(1,(now-this.tossed)/.72)
      const p=this.start.clone().lerp(this.end,t);p.y+=1.36*t*(1-t)
      this.ray.origin.copy(this.bomb.position)
      this.ray.direction.subVectors(p,this.ray.origin).normalize()
      if(terrain(this.ray,world,cell,p.distanceTo(this.ray.origin),0))blast(this.bomb,.65)
      else{
        this.bomb.position.copy(p)
        if(t===1)blast(this.bomb,.65)
      }
    }
    for(const t of this.traps)if(t.visible && enemies.some(e=>e.visible && e.position.distanceToSquared(t.position)<.2**2))blast(t,.49)
    if(drivers.length && !this.barrel.visible && now>=this.barrelAt){
      place()
      this.barrelAt=now+.8
    }
    if(this.barrel.visible && drivers.some(p=>p.distanceToSquared(this.barrel.position)<.245**2)){
      blast(this.barrel,.83)
      this.barrelAt=now+5
    }
    if(now-this.exploded>.38)this.burst.visible=false
    this.animate(now)
  }
  animate(now:number){
    if(this.burst.visible){
      const t=Math.max(0,Math.min(1,(now-this.exploded)/.38))
      this.burst.rotation.set(.7*t,2*t,0)
      this.burst.scale.setScalar(.6+3*Math.sin(Math.PI*t))
      this.burst.material.color.setHex(t<.35?0xffeb84:0xff6426)
    }
    for(const t of this.traps)t.rotation.y=now*1.7
    this.bomb.material.emissiveIntensity=1+Math.sin(now*30)
    this.barrel.scale.y=1+.07*Math.sin(now*5)
  }
  snapshot(now:number){
    return [this.trapAt,this.grenadeAt,this.exploded].map(t=>Math.round((t-now)*100)).map(t=>Math.max(-100,t))
  }
  present(now:number,d:Int16Array){
    this.trapAt=now+d[0]/100;this.grenadeAt=now+d[1]/100;this.exploded=now+d[2]/100
    this.animate(now)
  }
}
