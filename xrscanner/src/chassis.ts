import {Box3,MathUtils,Quaternion,Triangle,Vector3} from 'three'
import {Ground,stride,type World} from './ground.ts'

// The suspension handles driveable faces. A compound of three overlapping
// spheres handles chassis contacts, including corners and triangle edges.
export const groundNormal=.65
export const crawlerNormal=.49 // a little over 60 degrees
// From the middle of an engine to its first wagon.
export const hitch=.215
export const axle=.098
// Collision dimensions and wheel contact positions, in meters. Rides that
// climb get the long-travel suspension. pace is the speed with gas, boost
// and in reverse, in m/s.
type Spec={radius:number,offset:number,height:number,track:number,tire:number,climbs:boolean,pace:number[]}
export const rides={
  crawler:{radius:.097,offset:.074,height:.192,track:.108,tire:.075,climbs:true,pace:[.72,1.55,-.55]},
  robot:  {radius:.064,offset:0,   height:.105,track:.037,tire:0,climbs:false,pace:[.85,.85,-.85]},
  bike:   {radius:.055,offset:.105,height:.11,track:.026,tire:.062,climbs:false,pace:[1,1.75,-.4]},
  tank:   {radius:.1,offset:.06,height:.19,track:.098,tire:.03,climbs:true,pace:[.6,1.15,-.5]},
  train:  {radius:.055,offset:.085,height:.11,track:.036,tire:.03,climbs:false,pace:[.6,1.05,-.32]}
} satisfies Record<string,Spec>
export type Ride=keyof typeof rides
// Their numbers on the wire.
export const rideNames=Object.keys(rides) as Ride[]
// How fast it loses speed on its own with the gas down, and without.
const roughly=.9,coast=1.8
const inertia=(.32**2+.21**2)/12
const bounds=new WeakMap<Float32Array,Box3>()

export class Chassis {
  kind:Ride='crawler'
  velocity=new Vector3()
  yawRate=0
  // More than one with a speed boost.
  zip=1
  // Less than one on slippery ground.
  hold=1
  private nearby:Float32Array[]=[]
  private walls:number[]=[]
  private box=new Box3()
  private centers=[new Vector3(),new Vector3(),new Vector3()]
  private axis=new Vector3()
  private triangle=new Triangle()
  private point=new Vector3()
  private normal=new Vector3()
  private lever=0

  orient(rotation:Quaternion){
    this.axis.set(0,0,rides[this.kind].offset).applyQuaternion(rotation)
    return Math.abs(this.axis.y)
  }

  // Two-axle bicycle model. Forces are per unit mass. Each axle resists
  // sideways slip at its own contact point, limited by available grip.
  // Integrate in short steps so tire forces stay stable on slow frames.
  drive(yaw:number,steer:number,gas:boolean,brake:boolean,boost:boolean,dt:number,pitch=0,ease=1){
    const steps=Math.max(1,Math.ceil(dt*120)),h=dt/steps
    const c=Math.cos(steer),s=Math.sin(steer),v=this.velocity
    // Low gearing supplies tractive force against gravity from a standstill.
    // The ground solver advances in XZ, so project tire speed onto that plane.
    const load=9.81*Math.sin(pitch),gearing=Math.cos(pitch)
    const [cruise,sprint,back]=rides[this.kind].pace
    const target=gearing*(brake?(boost?-1.25:back):this.zip*ease*(boost?sprint:gas?cruise:0))
    const grip=22*this.hold,most=6*this.hold,torque=(boost?17:12)*Math.sqrt(this.hold)
    // Without the brake it only rolls to a slower pace, and a corner costs
    // no speed: more fun than a real car.
    const roll=brake || ease<1?torque:gas || boost?roughly:coast,before=Math.hypot(v.x,v.z)
    let turn=0
    for(let i=0;i<steps;i++){
      const sin=Math.sin(yaw+turn),cos=Math.cos(yaw+turn)
      const speed=-sin*v.x-cos*v.z,side=cos*v.x-sin*v.z
      const motor=MathUtils.clamp((target-speed)*10/gearing+load,speed>target?Math.min(load,0)-roll:-torque,torque)
      const drive=(motor-load)*gearing
      const front=MathUtils.clamp(-grip*((side-axle*this.yawRate)*c+speed*s),-most,most)
      const rear=MathUtils.clamp(-grip*(side+axle*this.yawRate),-most,most)
      const lateral=front*c+rear,forward=drive+front*s
      v.x+=(cos*lateral-sin*forward)*h
      v.z-=(sin*lateral+cos*forward)*h
      this.yawRate+=(rear-front*c)*axle/inertia*h
      turn+=this.yawRate*h
    }
    // What the tires take in a corner goes into the way ahead, not into the
    // slide, or it would only swing wider.
    const sin=Math.sin(yaw+turn),cos=Math.cos(yaw+turn),ahead=-sin*v.x-cos*v.z,side=cos*v.x-sin*v.z,keep=Math.min(before,Math.abs(target))
    if((gas || boost) && !brake && ahead>.05){
      const more=Math.sqrt(Math.max(0,keep*keep-side*side))-ahead
      if(more>0){v.x-=sin*more;v.z-=cos*more}
    }
    return turn
  }

  // A tank goes where the stick points, like the robot, but at its own pace:
  // the hull has to come around first. Pulled back it reverses, which keeps
  // the thick armor in front.
  private reversing=false
  crawl(yaw:number,cameraYaw:number,x:number,y:number,dt:number,pitch=0,edge?:{x:number,z:number},boost=false){
    const [cruise,sprint,back]=rides.tank.pace,v=this.velocity,s=Math.sin(cameraYaw),c=Math.cos(cameraYaw)
    let dx=c*x+s*y,dz=c*y-s*x
    // Up against something the hull goes along it, not into it, unless the
    // stick points almost straight there.
    const n=edge && !this.touch.lengthSq()?edge:this.touch,into=-(dx*n.x+dz*n.z),all=Math.hypot(dx,dz)
    if(into>0 && into<.94*all){dx+=into*n.x;dz+=into*n.z}
    const push=Math.min(1,Math.hypot(dx,dz))
    let off=0
    if(push>.05){
      off=Math.atan2(-dx,-dz)-yaw
      off=Math.atan2(Math.sin(off),Math.cos(off))
      this.reversing=Math.abs(off)>(this.reversing?1.3:2.2)
      if(this.reversing)off-=Math.sign(off)*Math.PI
    }else this.reversing=false
    this.yawRate=MathUtils.damp(this.yawRate,push>.05?MathUtils.clamp(off*5,-2.6,2.6):0,12,dt)
    const turn=this.yawRate*dt,sin=Math.sin(yaw+turn),cos=Math.cos(yaw+turn)
    const target=Math.cos(pitch)*push*Math.max(0,Math.cos(off))*(this.reversing?back:boost?sprint:cruise)*this.zip
    // Up to speed quickly, and it rolls on for a while.
    const old=-sin*v.x-cos*v.z,speed=MathUtils.damp(old,target,Math.abs(target)>=Math.abs(old)?7:push>.05?2:4.5,dt),side=(cos*v.x-sin*v.z)*Math.exp(-16*dt)
    v.x=-sin*speed+cos*side
    v.z=-cos*speed-sin*side
    return turn
  }

  walk(yaw:number,cameraYaw:number,x:number,y:number,dt:number){
    const s=Math.sin(cameraYaw),c=Math.cos(cameraYaw)
    const dx=c*x+s*y,dz=c*y-s*x
    this.velocity.x=MathUtils.damp(this.velocity.x,dx*.85*this.zip,14*this.hold,dt)
    this.velocity.z=MathUtils.damp(this.velocity.z,dz*.85*this.zip,14*this.hold,dt)
    const angle=Math.atan2(-dx,-dz)-yaw
    return x||y?Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-14*dt)):0
  }

  // Patches are replaced as the scan changes. Cache only their bounds so
  // discarded patches (including old game terrain) can be collected.
  private collect(map:World,position:Vector3,y:number,travel:number){
    const {radius,offset,height}=rides[this.kind]
    const r=radius+offset+travel
    this.box.min.set(position.x-r,y+height-r,position.z-r)
    this.box.max.set(position.x+r,y+height+r,position.z+r)
    if(map instanceof Ground){
      for(const {data:a} of map.near(position.x,position.z,r+.04)){
        for(let i=2;i<a.length;i+=stride){
          if(!Number.isFinite(a[i]) || a[i+1]<this.box.min.y || a[i]>this.box.max.y ||
            Math.abs(a[i+2]-position.x)>r+.04 || Math.abs(a[i+3]-position.z)>r+.04)continue
          // The normal stencil clips the top edge of a measured face.
          // Recover at most half a cell when a box top confirms the lip.
          const x=a[i+2],z=a[i+3],nx=a[i+4],nz=a[i+5],hi=a[i+1]
          const lip=map.height(x+.065*nx,z+.065*nz,hi,hi+.06)??map.height(x-.065*nx,z-.065*nz,hi,hi+.06)
          this.walls.push(a[i],lip===undefined?hi:Math.min(hi+.025,lip),x,z,nx,nz)
        }
      }
      return
    }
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
    // Closest point on a short upright strip per occupied column. Use
    // the measured normal so glancing hits slide along a continuous wall.
    const w=this.walls
    for(let i=0;i<w.length;i+=6){
      if(w[i]>top || w[i+1]<bottom)continue
      const nx=w[i+4],nz=w[i+5]
      for(let j=this.kind==='robot'?1:0;j<(this.kind==='robot'?2:3);j++){
        const center=centers[j],x=center.x-w[i+2],z=center.z-w[i+3]
        const tangent=MathUtils.clamp(x*nz-z*nx,-.036,.036)
        const px=x-tangent*nz,pz=z+tangent*nx
        const py=center.y-MathUtils.clamp(center.y,w[i],w[i+1])
        const d=px*px+py*py+pz*pz
        if(d>=best || d<1e-12 || py*py>=groundNormal*groundNormal*d)continue
        best=d
        normal.set(px,0,pz)
        this.lever=(center.z-position.z)*px-(center.x-position.x)*pz
      }
    }
    for(const v of this.nearby){
      for(let i=0;i<v.length;i+=9){
        a.fromArray(v,i);b.fromArray(v,i+3);c.fromArray(v,i+6)
        if(Math.max(a.y,b.y,c.y)<bottom || Math.min(a.y,b.y,c.y)>top)continue
        if(Math.abs(triangle.getNormal(point).y)>=(rides[this.kind].climbs?crawlerNormal:groundNormal))continue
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

  // The wall the last move ran into, by its normal.
  private touch=new Vector3()
  // Frames since then. Sliding along, it comes and goes.
  private apart=0
  // Wheels only roll forward, so a ride that meets a wall at an angle would
  // scrape along it at a crawl. It turns along the wall instead, as if the
  // bumper slid off. Head-on it stays until someone steers, from -1 to 1.
  // Returns the turn to make.
  // The edge of what is known works the same, and so does backing up, with
  // the tail first.
  glance(yaw:number,turn:number,steer:number,dt:number,edge?:{x:number,z:number},back=false){
    const {x,z}=edge && !this.touch.lengthSq()?edge:this.touch
    if(back){yaw+=Math.PI;steer=-steer}
    const s=Math.sin(yaw),c=Math.cos(yaw),into=s*x+c*z
    if(into<.02)return turn
    if(into>.94)return Math.abs(steer)>.1?turn+2.6*steer*dt:turn
    const away=-Math.sign(c*x-s*z)
    // The more someone steers toward it, the more they mean it, as at the end
    // of a short wall.
    const meant=Math.max(0,-steer*away)
    if(turn*away<0)turn*=meant
    if(this.yawRate*away<0)this.yawRate*=meant
    return turn+away*(1-meant)*Math.min(3.4*dt,Math.asin(into))
  }

  // Horizontal motion is constrained by contacts. Substep translation,
  // steering and the jump arc so boost cannot tunnel through a thin mesh.
  move(position:Vector3,yaw:number,turn:number,y0:number,y1:number,dt:number,map:World){
    const {velocity}=this
    const {radius,offset}=rides[this.kind]
    if(++this.apart>6)this.touch.setScalar(0)
    if(!dt || (velocity.lengthSq()<1e-10 && Math.abs(turn)<1e-6))return
    const travel=velocity.length()*dt+Math.abs(turn)*offset+Math.abs(y1-y0)
    const steps=Math.ceil(travel/(radius*.5))
    this.collect(map,position,y0,travel)
    for(let i=1;i<=steps;i++){
      const startX=position.x,startZ=position.z
      position.addScaledVector(velocity,dt/steps)
      if(!this.nearby.length && !this.walls.length)continue
      const dx=position.x-startX,dz=position.z-startZ
      const t=i/steps
      for(let pass=0;pass<3;pass++){
        const depth=this.contact(position,y0+(y1-y0)*t,yaw+turn*t)
        if(depth<1e-6)break
        this.touch.copy(this.normal)
        this.apart=0
        // A new scan can leave the chassis already wedged between two
        // surfaces. Cancel travel into a contact but bleed off old overlap
        // slowly, without bouncing from side to side or pinning reverse.
        const into=-(position.x-startX)*this.normal.x-(position.z-startZ)*this.normal.z
        const settle=depth>.004?.012*dt/steps:0
        // Turning away from a wall swings the tail into it. That moves the
        // ride off the wall, or it would hang there.
        const c=yaw+turn*t,{x:nx,z:nz}=this.normal,s=Math.sin(c),k=Math.cos(c)
        const leaves=(s*velocity.x+k*velocity.z)*(k*nx-s*nz)*turn>0
        const swing=leaves?Math.max(0,-this.lever*turn/steps):0
        position.addScaledVector(this.normal,Math.min(depth,Math.max(0,into)+swing+settle))
        // An off-center impulse also turns the chassis. Preserve tangent speed.
        const inward=velocity.dot(this.normal)+(leaves?0:this.lever*this.yawRate)
        if(inward<0){
          const impulse=-inward/(1+this.lever**2/inertia)
          velocity.addScaledVector(this.normal,impulse)
          this.yawRate+=this.lever*impulse/inertia
        }
        if(pass===2 && (position.x-startX)*dx+(position.z-startZ)*dz<=0){
          position.x=startX;position.z=startZ
          this.stop()
        }
      }
    }
    this.nearby.length=0
    this.walls.length=0
  }
  // Whether the body fits upright at a landing spot without touching a wall.
  fits(position:Vector3,yaw:number,map:World){
    const {offset}=rides[this.kind]
    this.axis.set(0,0,offset)
    this.collect(map,position,position.y,0)
    const free=this.contact(position,position.y,yaw)<1e-6
    this.nearby.length=0
    this.walls.length=0
    return free
  }
  stop(){
    this.velocity.setScalar(0)
    this.yawRate=0
  }
}
