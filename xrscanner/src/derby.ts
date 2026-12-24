import {MathUtils,Vector3,type Object3D,type Quaternion} from 'three'

// rescue: 1 while the helicopter is on its way, 2 on the hook. rope: where
// the hook of the rope holds. aim: the spot the phone points at. pivot and
// airborne: what the body does during a jump. rise: speed upward in a jump.
// floor: ground height below it.
// Out of reach of everything: on the hook of the helicopter (2), or held up
// while its phone can't see the room (3). That one keeps what it carries.
export const aloft=(m?:{rescue?:number})=>(m?.rescue ?? 0)>1
export type Motion={velocity:Vector3,boost:boolean,descending:boolean,rescue?:number,rope?:Vector3,aim?:Vector3,
  pivot?:Quaternion,airborne?:boolean,rise?:number,floor?:number,yaw?:number,
  // Turning speed, worked out by whoever receives the poses.
  spin?:number,
  // Not really there for a moment: nothing touches it, and it leaves no trail.
  ghost?:boolean,
  // About to come down hard, on purpose. Any other landing is a quiet one.
  slam?:boolean}
export type Impact='wreck'|'ram'|'smash'|'hit'

// Rival cars steer toward the player with a limited turning circle. After
// a collision they back off before lining up another run.
export class Rival {
  private speed=0
  private reverse=0
  durability=2
  private kick=new Vector3()
  // Revs the engine for a moment before it comes.
  private wait=0
  start(car:Object3D,player:Vector3,durability=2,wait=0){
    this.wait=wait
    this.speed=.16
    this.reverse=0
    this.durability=durability
    this.kick.setScalar(0)
    car.rotation.set(0,Math.atan2(player.x-car.position.x,player.z-car.position.z),0)
  }
  steer(car:Object3D,dx:number,dz:number,dt:number,elapsed:number,pace=1){
    const error=Math.atan2(dx,dz)-car.rotation.y
    const turn=Math.atan2(Math.sin(error),Math.cos(error))
    const backing=this.reverse>0
    this.reverse=Math.max(0,this.reverse-dt)
    this.wait=Math.max(0,this.wait-dt)
    car.rotation.y+=MathUtils.clamp(turn,-dt*3.6,dt*3.6)
    const target=backing?-.45:this.wait?0:pace*Math.min(1.05,.44+elapsed*.007)*Math.max(.26,Math.cos(turn))
    this.speed=MathUtils.damp(this.speed,target,5,dt)
    car.position.addScaledVector(this.kick,dt)
    this.kick.multiplyScalar(Math.exp(-7*dt))
    const travel=this.speed*dt
    car.children[1].rotation.x+=travel/.056
    car.children[2].rotation.x+=travel/.056
    return travel
  }
  // Ran into something real.
  back(){if(!this.reverse)this.reverse=.45}
  // Somebody just got hit. Leave room to turn around.
  yield(car:Object3D,player:Vector3){
    const x=car.position.x-player.x,z=car.position.z-player.z,d=Math.hypot(x,z)
    if(!d || d>.75)return
    this.reverse=Math.max(this.reverse,.68)
    this.kick.set(x/d,0,z/d).multiplyScalar(.65)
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
    if(!attack && this.wait)return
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
