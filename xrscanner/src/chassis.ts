import {Box3,MathUtils,Quaternion,Triangle,Vector3} from 'three'
import type {Patch} from './fusion.ts'

// The suspension handles driveable faces. A compound of three overlapping
// spheres handles chassis contacts, including corners and triangle edges.
export const groundNormal=.65
export const crawlerNormal=.49 // a little over 60 degrees
export const axle=.098
// Collision dimensions and wheel contact positions, in meters.
export const rides={
  crawler:{radius:.097,offset:.074,height:.192,track:.108,tire:.075},
  jeep:   {radius:.100,offset:.066,height:.120,track:.086,tire:.042},
  rally:  {radius:.088,offset:.078,height:.096,track:.084,tire:.036},
  plane:  {radius:.061,offset:.109,height:.098,track:.069,tire:.025},
  robot:  {radius:.064,offset:0,   height:.105,track:.037,tire:0}
}
export type Ride=keyof typeof rides
const inertia=(.32**2+.21**2)/12
const bounds=new WeakMap<Float32Array,Box3>()

export class Chassis {
  kind:Ride='crawler'
  velocity=new Vector3()
  yawRate=0
  altitude=0
  private climb=0
  private nearby:Float32Array[]=[]
  private box=new Box3()
  private centers=[new Vector3(),new Vector3(),new Vector3()]
  private axis=new Vector3()
  private triangle=new Triangle()
  private point=new Vector3()
  private normal=new Vector3()
  private lever=0

  stop(){
    this.stopContact()
    this.climb=0
    this.altitude=0
  }

  orient(rotation:Quaternion){
    this.axis.set(0,0,rides[this.kind].offset).applyQuaternion(rotation)
    return Math.abs(this.axis.y)
  }

  // Two-axle bicycle model. Forces are per unit mass. Each axle resists
  // sideways slip at its own contact point, limited by available grip.
  // Integrate in short steps so tire forces stay stable on slow frames.
  drive(yaw:number,steer:number,gas:boolean,brake:boolean,boost:boolean,dt:number,pitch=0){
    const steps=Math.max(1,Math.ceil(dt*120)),h=dt/steps
    const c=Math.cos(steer),s=Math.sin(steer),v=this.velocity
    const crawler=this.kind==='crawler',rally=this.kind==='rally'
    const cruise=crawler?.72:rally?1.65:1.05
    // Low gearing supplies tractive force against gravity from a standstill.
    // The ground solver advances in XZ, so project tire speed onto that plane.
    const grade=crawler?Math.sin(pitch):0
    const gearing=crawler?Math.cos(pitch):1
    const target=gearing*(brake?(boost?-1.25:-.55):boost?(crawler?1.55:rally?2.85:2.2):gas?cruise:0)
    const grip=crawler?22:rally?12:16
    let turn=0
    for(let i=0;i<steps;i++){
      const sin=Math.sin(yaw+turn),cos=Math.cos(yaw+turn)
      const speed=-sin*v.x-cos*v.z,side=cos*v.x-sin*v.z
      const power=boost?5:brake?(speed>0?3:1.1):gas?(crawler?2.6:rally?2.25:1.45):0
      let drive=power?MathUtils.clamp((target-speed)/h,-(brake?power:3),power):-5*speed
      if(crawler){
        const load=9.81*grade
        const torque=boost?17:12
        const motor=MathUtils.clamp((target-speed)*10/gearing+load,-torque,torque)
        drive=(motor-load)*gearing
      }
      const front=MathUtils.clamp(-grip*((side-axle*this.yawRate)*c+speed*s),-6,6)
      const rear=MathUtils.clamp(-grip*(side+axle*this.yawRate),-6,6)
      const lateral=front*c+rear,forward=drive+front*s
      v.x+=(cos*lateral-sin*forward)*h
      v.z-=(sin*lateral+cos*forward)*h
      this.yawRate+=(rear-front*c)*axle/inertia*h
      turn+=this.yawRate*h
    }
    return turn
  }

  walk(yaw:number,cameraYaw:number,x:number,y:number,dt:number){
    const s=Math.sin(cameraYaw),c=Math.cos(cameraYaw)
    const dx=c*x+s*y,dz=c*y-s*x
    this.velocity.x=MathUtils.damp(this.velocity.x,dx*.85,14,dt)
    this.velocity.z=MathUtils.damp(this.velocity.z,dz*.85,14,dt)
    const angle=Math.atan2(-dx,-dz)-yaw
    return x||y?Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-14*dt)):0
  }

  // Throttle provides lift. Releasing it glides back to the terrain.
  fly(yaw:number,x:number,y:number,gas:boolean,boost:boolean,brake:boolean,dt:number){
    const speed=this.velocity.length()
    const target=brake?0:boost?2.45:gas?1.25:this.altitude>0?.6:0
    const thrust=MathUtils.damp(speed,target,brake?6:3,dt)
    this.yawRate=MathUtils.damp(this.yawRate,-x*2.7*Math.min(1,thrust*2),6,dt)
    const turn=this.yawRate*dt
    this.velocity.set(-Math.sin(yaw+turn)*thrust,0,-Math.cos(yaw+turn)*thrust)
    const lift=brake?-.95:target<1?-.45:thrust<.7?0:Math.abs(y)>.05?-y:Math.max(0,.42-this.altitude)*2
    this.climb=MathUtils.damp(this.climb,lift,7,dt)
    this.altitude=MathUtils.clamp(this.altitude+this.climb*dt,0,4)
    return turn
  }

  get flightPitch(){return this.altitude>0?this.climb*.45:0}

  // Patches are replaced as the scan changes. Cache only their bounds so
  // discarded patches (including old game terrain) can be collected.
  private collect(map:Map<number,Patch>,position:Vector3,y:number,travel:number){
    const {radius,offset,height}=rides[this.kind]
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
    const {radius,height}=rides[this.kind]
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
        if(Math.abs(triangle.getNormal(point).y)>=(this.kind==='crawler'?crawlerNormal:groundNormal))continue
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
    const {radius,offset}=rides[this.kind]
    if(!dt || (velocity.lengthSq()<1e-10 && Math.abs(turn)<1e-6))return
    const travel=velocity.length()*dt+Math.abs(turn)*offset+Math.abs(y1-y0)
    const steps=Math.ceil(travel/(radius*.5))
    this.collect(map,position,y0,travel)
    for(let i=1;i<=steps;i++){
      const startX=position.x,startZ=position.z
      position.addScaledVector(velocity,dt/steps)
      if(!this.nearby.length)continue
      const dx=position.x-startX,dz=position.z-startZ
      const t=i/steps
      for(let pass=0;pass<3;pass++){
        const depth=this.contact(position,y0+(y1-y0)*t,yaw+turn*t)
        if(depth<1e-6)break
        // A new scan can leave the chassis already wedged between two
        // surfaces. Cancel travel into a contact but bleed off old overlap
        // slowly, without bouncing from side to side or pinning reverse.
        const into=-(position.x-startX)*this.normal.x-(position.z-startZ)*this.normal.z
        const settle=depth>.004?.012*dt/steps:0
        position.addScaledVector(this.normal,Math.min(depth,Math.max(0,into)+settle))
        // An off-center impulse also turns the chassis. Preserve tangent speed.
        const inward=velocity.dot(this.normal)+this.lever*this.yawRate
        if(inward<0){
          const impulse=-inward/(1+this.lever**2/inertia)
          velocity.addScaledVector(this.normal,impulse)
          this.yawRate+=this.lever*impulse/inertia
        }
        if(pass===2 && (position.x-startX)*dx+(position.z-startZ)*dz<=0){
          position.x=startX;position.z=startZ
          this.stopContact()
        }
      }
    }
    this.nearby.length=0
  }
  private stopContact(){
    this.velocity.setScalar(0)
    this.yawRate=0
  }
}
