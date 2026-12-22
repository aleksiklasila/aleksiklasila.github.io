import * as T from 'three'
import {Helicopter} from './helicopter.ts'
import {makeRide} from './rides.ts'
import type {Pose} from './poses.ts'
import {predict} from './predict.ts'
import {Plate,type Vitals} from './status.ts'

export const colors=[0xffad42,0x55e6ff,0xd78aff,0xff7294]

// Another player's ride, remote or simulated, with a marker above it.
export class Avatar {
  models=new Map<string,ReturnType<typeof makeRide>>()
  root=new T.Group()
  marker:T.Mesh<T.OctahedronGeometry,T.MeshBasicMaterial>
  helicopter=new Helicopter()
  private plate=new Plate()
  private sum=0
  private rotation=new T.Quaternion()
  private angles=new T.Euler()
  private destination=new T.Vector3()
  private error=new T.Vector3()
  private source?:Pose
  private stopped=false
  constructor(slot:number){
    this.coat=colors[slot]
    this.marker=new T.Mesh(new T.OctahedronGeometry(.034),new T.MeshBasicMaterial({color:colors[slot]}))
    this.marker.position.y=.38
    this.plate.root.position.y=.325
    this.root.add(this.marker,this.plate.root)
    this.root.visible=false
  }
  hide(){
    this.root.visible=false
    this.helicopter.hide()
  }
  private coat:number
  // In the colors of a player or a team, with another marker if need be.
  paint(coat:number,marker=coat){
    this.marker.material.color.setHex(marker)
    if(coat===this.coat)return
    this.coat=coat
    for(const m of this.models.values())m.tint(coat)
  }
  status(v?:Vitals){
    const sum=v?v.health+(v.armor??0):0
    if(sum<this.sum-.004)for(const m of this.models.values())m.wince()
    this.sum=sum
    if(v)this.plate.set(v)
    else this.plate.hide()
  }
  show(p:Pose,dt:number,gun:number,down:boolean,age:number){
    let model=this.models.get(p.ride)
    if(!model){
      model=makeRide(p.ride)
      model.tint(this.coat)
      this.root.add(model.root)
      this.models.set(p.ride,model)
    }
    for(const m of this.models.values())m.root.visible=m===model
    const {destination,error}=this,fresh=!this.root.visible
    predict(p,down?0:age,destination)
    // Follow the prediction itself. Smoothing it would leave the ride
    // trailing behind for good. Only the difference that a new packet makes
    // is spread over a few frames.
    if(p!==this.source || down!==this.stopped){
      this.source=p
      this.stopped=down
      error.subVectors(this.root.position,destination)
      if(fresh || error.lengthSq()>1)error.setScalar(0)
    }
    error.multiplyScalar(Math.exp(-dt*14))
    this.root.position.addVectors(destination,error)
    const a=fresh?1:1-Math.exp(-dt*20)
    this.root.visible=true
    model.root.quaternion.slerp(this.rotation.setFromEuler(this.angles.set(p.pitch,p.yaw,p.roll,'YXZ')),a)
    model.pivot.quaternion.slerp(p.pivot,a)
    const v=p.motion.velocity
    model.animate(dt,v.length(),p.airborne,gun)
    model.react(dt,down)
    this.helicopter.update(dt,p.motion.rescue??0,this.root.position)
    for(const hub of model.wheels)hub.children[0].rotation.x+=(Math.sin(p.yaw)*v.x+Math.cos(p.yaw)*v.z)*dt/.075
  }
}
