import * as T from 'three'
import {Helicopter} from './helicopter.ts'
import {makeRide} from './rides.ts'
import {hitch} from './chassis.ts'
import type {Pose} from './poses.ts'
import {heading,predict,settle} from './predict.ts'
import {angle} from './alignment.ts'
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
  private high=0
  private fell=0
  private flew=false
  slam?:(p:T.Vector3)=>void
  private angles=new T.Euler()
  private destination=new T.Vector3()
  private error=new T.Vector3()
  // The way it turned off its course, like error.
  private twist=0
  private lean=new T.Vector2()
  private was=new T.Vector3()
  private source?:Pose
  private sourceAt=0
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
  // Throws a punch for each new one.
  private jabs=-1
  box(jabs?:number){
    if(jabs===undefined){this.jabs=-1;return}
    if(this.jabs>=0 && jabs!==this.jabs)for(const m of this.models.values())m.punch()
    this.jabs=jabs
  }
  status(v?:Vitals){
    const sum=v?v.health+(v.armor??0):0
    if(sum<this.sum-.004)for(const m of this.models.values())m.wince()
    this.sum=sum
    if(v)this.plate.set(v)
    else this.plate.hide()
  }
  show(p:Pose,dt:number,gun:number,down:boolean,age:number,out=false,lift=0){
    let model=this.models.get(p.ride)
    if(!model){
      model=makeRide(p.ride)
      model.tint(this.coat)
      this.root.add(model.root)
      this.models.set(p.ride,model)
    }
    for(const m of this.models.values())m.root.visible=m===model
    const {destination,error}=this,fresh=!this.root.visible
    const now=performance.now(),yaw=heading(p,down?0:age)
    predict(p,down?0:age,destination)
    // Follow the prediction itself. Smoothing it would leave the ride
    // trailing behind for good. Only the difference that a new packet makes
    // is spread over a few frames: where the last one would have it at this
    // very moment against where the new one does. Comparing with the frame
    // before instead would take a frame of driving for an error.
    if(p!==this.source || down!==this.stopped){
      const old=this.source,since=this.stopped?0:(now-this.sourceAt)/1000
      if(old && !fresh){
        error.add(predict(old,since,this.was)).sub(destination)
        this.twist=angle(this.twist+heading(old,since)-yaw)
      }
      // A train that turns around is at its other end from one moment to the next.
      if(fresh || error.lengthSq()>1 || p.ride==='train' && (Math.abs(this.twist)>Math.PI/2 || error.length()>.9*hitch)){error.setScalar(0);this.twist=0}
      this.source=p
      this.sourceAt=now-age*1000
      this.stopped=down
    }
    settle(error,dt)
    this.twist*=Math.exp(-dt*18)
    this.root.position.addVectors(destination,error)
    this.root.position.y+=lift
    const a=fresh?1:1-Math.exp(-dt*20)
    this.root.visible=true
    this.lean.x+=(p.pitch-this.lean.x)*a
    this.lean.y+=(p.roll-this.lean.y)*a
    model.root.quaternion.setFromEuler(this.angles.set(this.lean.x,yaw+this.twist,this.lean.y,'YXZ'))
    model.pivot.quaternion.slerp(p.pivot,a)
    const v=p.motion.velocity
    model.surrender(!!out && !down)
    model.animate(dt,v.length(),p.airborne,gun)
    model.react(dt,down)
    model.root.userData.fade?.(!!p.motion.ghost)
    // Came down hard: a slam, for everyone to see.
    const fall=this.root.position.y-this.high
    if(p.ride==='crawler' && !p.airborne && this.flew && this.fell<-2.4)this.slam?.(this.root.position)
    this.fell=dt>0?fall/dt:0
    this.high=this.root.position.y
    this.flew=p.airborne
    this.helicopter.update(dt,p.motion.rescue??0,this.root.position)
    for(const hub of model.wheels)hub.children[0].rotation.x+=(Math.sin(p.yaw)*v.x+Math.cos(p.yaw)*v.z)*dt/.075
  }
}
