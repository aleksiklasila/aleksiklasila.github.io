import {Box3,MathUtils,Quaternion,Triangle,Vector3} from 'three'
import type {Patch} from './fusion.ts'

// The suspension handles driveable faces. A compound of three overlapping
// spheres handles chassis contacts, including corners and triangle edges.
export const groundNormal=.65
const radius=.1,offset=.066,height=.12
export const axle=.098
const inertia=(.32**2+.21**2)/12
const bounds=new WeakMap<Float32Array,Box3>()

export class Chassis {
  velocity=new Vector3()
  yawRate=0
  private nearby:Float32Array[]=[]
  private box=new Box3()
  private centers=[new Vector3(),new Vector3(),new Vector3()]
  private axis=new Vector3()
  private triangle=new Triangle()
  private point=new Vector3()
  private normal=new Vector3()
  private lever=0

  stop(){
    this.velocity.setScalar(0)
    this.yawRate=0
  }

  orient(rotation:Quaternion){
    this.axis.set(0,0,offset).applyQuaternion(rotation)
    return Math.abs(this.axis.y)
  }

  // Two-axle bicycle model. Forces are per unit mass. Each axle resists
  // sideways slip at its own contact point, limited by available grip.
  // Integrate in short steps so tire forces stay stable on slow frames.
  drive(yaw:number,steer:number,gas:boolean,brake:boolean,boost:boolean,dt:number){
    const steps=Math.max(1,Math.ceil(dt*120)),h=dt/steps
    const c=Math.cos(steer),s=Math.sin(steer),v=this.velocity
    const target=brake?(boost?-1.25:-.55):boost?2.2:gas?1.05:0
    let turn=0
    for(let i=0;i<steps;i++){
      const sin=Math.sin(yaw+turn),cos=Math.cos(yaw+turn)
      const speed=-sin*v.x-cos*v.z,side=cos*v.x-sin*v.z
      const power=boost?5:brake?(speed>0?3:1.1):gas?1.45:0
      const drive=power?MathUtils.clamp((target-speed)/h,-(brake?power:3),power):-5*speed
      const front=MathUtils.clamp(-16*((side-axle*this.yawRate)*c+speed*s),-6,6)
      const rear=MathUtils.clamp(-16*(side+axle*this.yawRate),-6,6)
      const lateral=front*c+rear,forward=drive+front*s
      v.x+=(cos*lateral-sin*forward)*h
      v.z-=(sin*lateral+cos*forward)*h
      this.yawRate+=(rear-front*c)*axle/inertia*h
      turn+=this.yawRate*h
    }
    return turn
  }

  // Patches are replaced as the scan changes. Cache only their bounds so
  // discarded patches (including old game terrain) can be collected.
  private collect(map:Map<number,Patch>,position:Vector3,y:number,travel:number){
    const r=radius+offset+travel
    this.box.min.set(position.x-r,y+height-r,position.z-r)
    this.box.max.set(position.x+r,y+height+r,position.z+r)
    for(const {positions} of map.values()){
      let box=bounds.get(positions)
      if(!box){
        box=new Box3().setFromArray(positions)
        bounds.set(positions,box)
      }
      if(this.box.intersectsBox(box))this.nearby.push(positions)
    }
  }

  // Resolve the deepest contact first, then recheck for a second surface
  // (e.g. at a corner). Closest points work from either side of the mesh.
  private contact(position:Vector3,y:number,yaw:number){
    const {centers,triangle,point,normal}=this
    const {a,b,c}=triangle
    const {x:ox,y:dy,z:oz}=this.axis
    const s=Math.sin(yaw),cYaw=Math.cos(yaw)
    const dx=cYaw*ox+s*oz,dz=cYaw*oz-s*ox
    for(let i=0;i<3;i++)centers[i].set(position.x+(i-1)*dx,y+height+(i-1)*dy,position.z+(i-1)*dz)
    const bottom=y+height-radius-Math.abs(dy),top=y+height+radius+Math.abs(dy)
    let best=radius*radius
    for(const v of this.nearby){
      for(let i=0;i<v.length;i+=9){
        a.fromArray(v,i);b.fromArray(v,i+3);c.fromArray(v,i+6)
        if(Math.max(a.y,b.y,c.y)<bottom || Math.min(a.y,b.y,c.y)>top)continue
        if(Math.abs(triangle.getNormal(point).y)>=groundNormal)continue
        for(const center of centers){
          triangle.closestPointToPoint(center,point)
          const d=center.distanceToSquared(point)
          if(d>=best || d<1e-12)continue
          point.subVectors(center,point)
          // Leave upward support to the wheels when rolling over a lip.
          if(point.y*point.y>=groundNormal*groundNormal*d)continue
          best=d
          normal.set(point.x,0,point.z)
          this.lever=(center.z-position.z)*normal.x-(center.x-position.x)*normal.z
        }
      }
    }
    if(best===radius*radius)return 0
    const horizontal=normal.length()
    normal.divideScalar(horizontal)
    this.lever/=horizontal
    return Math.sqrt(radius*radius-best+horizontal*horizontal)-horizontal
  }

  // Horizontal motion is constrained by contacts. Substep translation,
  // steering and the jump arc so boost cannot tunnel through a thin mesh.
  move(position:Vector3,yaw:number,turn:number,y0:number,y1:number,dt:number,map:Map<number,Patch>){
    const {velocity}=this
    if(!dt || (velocity.lengthSq()<1e-10 && Math.abs(turn)<1e-6))return
    const travel=velocity.length()*dt+Math.abs(turn)*offset+Math.abs(y1-y0)
    const steps=Math.ceil(travel/(radius*.5))
    this.collect(map,position,y0,travel)
    for(let i=1;i<=steps;i++){
      position.addScaledVector(velocity,dt/steps)
      if(!this.nearby.length)continue
      const t=i/steps
      for(let pass=0;pass<3;pass++){
        const depth=this.contact(position,y0+(y1-y0)*t,yaw+turn*t)
        if(depth<1e-6)break
        position.addScaledVector(this.normal,depth)
        // An off-center impulse also turns the jeep. Preserve tangent speed.
        const inward=velocity.dot(this.normal)+this.lever*this.yawRate
        if(inward<0){
          const impulse=-inward/(1+this.lever**2/inertia)
          velocity.addScaledVector(this.normal,impulse)
          this.yawRate+=this.lever*impulse/inertia
        }
      }
    }
    this.nearby.length=0
  }
}
