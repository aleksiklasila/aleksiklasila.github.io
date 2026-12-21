import {MathUtils,Vector3,type Object3D} from 'three'

export type Motion={velocity:Vector3,boost:boolean,descending:boolean}
export type Impact='wreck'|'ram'|'smash'|'hit'

// Rival cars steer toward the player with a limited turning circle. After
// a collision they back off before lining up another run.
export class Rival {
  private speed=0
  private reverse=0
  private durability=2
  private kick=new Vector3()
  start(car:Object3D,player:Vector3){
    this.speed=.16
    this.reverse=0
    this.durability=2
    this.kick.setScalar(0)
    car.rotation.set(0,Math.atan2(player.x-car.position.x,player.z-car.position.z),0)
  }
  steer(car:Object3D,dx:number,dz:number,dt:number,elapsed:number){
    const error=Math.atan2(dx,dz)-car.rotation.y
    const turn=Math.atan2(Math.sin(error),Math.cos(error))
    const backing=this.reverse>0
    this.reverse=Math.max(0,this.reverse-dt)
    car.rotation.y+=MathUtils.clamp(turn,-dt*3.6,dt*3.6)
    const target=backing?-.45:Math.min(1.05,.44+elapsed*.007)*Math.max(.26,Math.cos(turn))
    this.speed=MathUtils.damp(this.speed,target,5,dt)
    car.position.addScaledVector(this.kick,dt)
    this.kick.multiplyScalar(Math.exp(-7*dt))
    const travel=this.speed*dt
    car.children[1].rotation.x+=travel/.056
    car.children[2].rotation.x+=travel/.056
    return travel
  }
  collide(car:Object3D,player:Vector3,motion:Motion):Impact|undefined{
    const p=car.position,dx=p.x-player.x,dz=p.z-player.z
    const d=Math.hypot(dx,dz)
    if(this.reverse>0 || d>.295 || Math.abs(player.y-p.y)>.19)return
    const x=d?dx/d:0,z=d?dz/d:1
    const {velocity,boost,descending}=motion
    const closing=velocity.x*x+velocity.z*z
    const slam=descending && player.y>p.y+.055
    const hard=slam || (boost && closing>.72)
    const attack=hard || closing>.38
    this.reverse=.68
    this.kick.set(x,0,z).multiplyScalar(attack?1.35:.65)
    const bounce=attack?.45:.88
    velocity.x-=x*bounce
    velocity.z-=z*bounce
    if(!attack)return 'hit'
    this.durability-=hard?2:1
    if(this.durability>0)return 'ram'
    return hard?'smash':'wreck'
  }
}
