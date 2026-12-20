import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Patch} from './fusion.ts'
import {axle,Chassis,groundNormal} from './chassis.ts'

// Toy dimensions in XR meters. Local forward is -Z.
const track=.086,radius=.042,gravity=9.81
const jumpSpeed=Math.sqrt(2*gravity*.34)
const clamp=T.MathUtils.clamp
function jeep(){
  const body=new T.Group(),wheels:T.Group[]=[]
  const amber=0xff9525,trim=0x20272b,steel=0xaac0c5,glass=0x173442
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,flatShading:true})
  // Bake the painted parts into one draw call per moving assembly.
  const parts:T.BufferGeometry[]=[]
  function part(geometry:T.BufferGeometry,color:number,x:number,y:number,z:number){
    const g=geometry.index?geometry.toNonIndexed():geometry
    const colors=new Float32Array(g.attributes.position.count*3),paint=new T.Color(color)
    for(let i=0;i<colors.length;i+=3)paint.toArray(colors,i)
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    parts.push(g.translate(x,y,z))
  }
  const box=(c:number,x:number,y:number,z:number,w:number,h:number,l:number)=>
    part(new T.BoxGeometry(w,h,l),c,x,y,z)
  function bake(){
    return new T.Mesh(mergeGeometries(parts.splice(0)),material)
  }
  box(trim,0,.052,0,.148,.038,.297)
  box(amber,0,.081,0,.164,.055,.28)
  box(amber,0,.113,-.087,.133,.026,.105)
  box(glass,0,.139,.043,.144,.069,.17)
  box(0xffe6b3,0,.178,.043,.158,.014,.184)
  box(trim,0,.089,-.142,.092,.049,.008)
  for(let i=-3;i<=3;i++)box(steel,.012*i,.089,-.147,.004,.039,.004)
  for(const s of [-1,1]){
    box(trim,0,.054,.15*s,.197,.025,.026)
    box(0xffefb5,.061*s,.093,-.145,.03,.026,.012)
    box(0xed3526,.064*s,.091,.143,.022,.025,.008)
    box(trim,.064*s,.192,.045,.009,.014,.145)
    for(const z of [-.04,.043,.124])box(amber,.073*s,.139,z,.008,.072,.009)
    for(const z of [-axle,axle])box(trim,.083*s,.093,z,.048,.013,.103)
  }
  part(new T.CylinderGeometry(radius,radius,.032,16).rotateX(Math.PI/2),trim,0,.112,.154)
  part(new T.CylinderGeometry(.021,.021,.034,12).rotateX(Math.PI/2),steel,0,.112,.154)
  body.add(bake())
  part(new T.CylinderGeometry(radius,radius,.042,16).rotateZ(Math.PI/2),0x111518,0,0,0)
  part(new T.CylinderGeometry(.024,.024,.044,12).rotateZ(Math.PI/2),steel,0,0,0)
  part(new T.CylinderGeometry(.011,.011,.046,8).rotateZ(Math.PI/2),trim,0,0,0)
  const tire=bake()
  for(const z of [-axle,axle])for(const x of [-track,track]){
    const hub=new T.Group()
    hub.add(tire.clone())
    hub.position.set(x,radius,z)
    body.add(hub)
    wheels.push(hub)
  }
  // Keep the ground reference at the tires, but spin about the body center.
  const root=new T.Group(),pivot=new T.Group()
  pivot.position.y=.1
  body.position.y=-.1
  root.add(pivot)
  pivot.add(body)
  return {root,pivot,wheels}
}

// Live patches each cover one 8³ block. Reject whole patches by the
// distance to their first vertex before testing individual triangles.
// No collision mesh copy, index rebuild, or dependency on overlay visibility.
const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),p=new T.Vector3()
const normal=new T.Vector3()
export function terrain(ray:T.Ray,map:Map<number,Patch>,cell:number,range:number){
  const reach=8*cell*Math.sqrt(3)
  let distance=range,found=false
  for(const {positions:v} of map.values()){
    if(!v.length)continue
    a.fromArray(v)
    if(a.distanceToSquared(ray.origin)>(distance+reach)**2 || ray.distanceSqToPoint(a)>reach*reach)continue
    for(let i=0;i<v.length;i+=9){
      a.fromArray(v,i);b.fromArray(v,i+3);c.fromArray(v,i+6)
      if(!ray.intersectTriangle(a,b,c,false,p))continue
      const d=p.distanceTo(ray.origin)
      if(d>=distance)continue
      T.Triangle.getNormal(a,b,c,normal)
      if(Math.abs(normal.y)<groundNormal)continue
      distance=d
      found=true
    }
  }
  return found?ray.at(distance,new T.Vector3()):undefined
}

// Nine vertical probes across the footprint, in a single pass through the
// nearby patches. Prefer the sheet closest to the previous ride height.
// Only the jeep reads these samples. Never fill gaps in the scan itself.
function contacts(center:T.Vector3,yaw:number,map:Map<number,Patch>,cell:number,probes:T.Ray[],heights:Float64Array){
  heights.fill(NaN)
  const sin=Math.sin(yaw),cos=Math.cos(yaw)
  const width=Math.hypot(track,axle),step=2*axle
  const reach=8*cell*Math.sqrt(3)+Math.hypot(width,step)
  let k=0
  for(const z of [-axle,0,axle])for(const x of [-track,0,track]){
    probes[k++].origin.set(center.x+cos*x+sin*z,center.y+step,center.z-sin*x+cos*z)
  }
  for(const {positions:v} of map.values()){
    if(!v.length || a.fromArray(v).distanceToSquared(center)>reach*reach)continue
    for(let i=0;i<v.length;i+=9){
      a.fromArray(v,i);b.fromArray(v,i+3);c.fromArray(v,i+6)
      const left=Math.min(a.x,b.x,c.x),right=Math.max(a.x,b.x,c.x)
      const near=Math.min(a.z,b.z,c.z),far=Math.max(a.z,b.z,c.z)
      if(left>center.x+width || right<center.x-width || near>center.z+width || far<center.z-width)continue
      for(let j=0;j<9;j++){
        const ray=probes[j],{x,z}=ray.origin
        if(x<left || x>right || z<near || z>far || !ray.intersectTriangle(a,b,c,false,p))continue
        const dy=Math.abs(p.y-center.y)
        if(dy>step || dy>=Math.abs(heights[j]-center.y))continue
        T.Triangle.getNormal(a,b,c,normal)
        if(Math.abs(normal.y)>=groundNormal)heights[j]=p.y
      }
    }
  }
  return heights
}

// Choose the plane supported by the most probes. There are just 84
// possible triples. Ignore isolated spikes and near-vertical surfaces.
// x and z are in half-track and half-wheelbase units respectively.
function groundPlane(h:Float64Array,cell:number,lastY:number){
  const tolerance=clamp(cell,radius/4,radius)
  let best=4,cost=Infinity,plane
  for(let i=0;i<7;i++){
    if(!Number.isFinite(h[i]))continue
    const x=i%3-1,z=Math.floor(i/3)-1
    for(let j=i+1;j<8;j++){
      if(!Number.isFinite(h[j]))continue
      const u=j%3-1-x,v=Math.floor(j/3)-1-z
      for(let k=j+1;k<9;k++){
        if(!Number.isFinite(h[k]))continue
        const s=k%3-1-x,t=Math.floor(k/3)-1-z,det=u*t-v*s
        if(!det)continue
        const dx=((h[j]-h[i])*t-(h[k]-h[i])*v)/det
        const dz=(u*(h[k]-h[i])-s*(h[j]-h[i]))/det
        if((dx/track)**2+(dz/axle)**2>1)continue
        const y=h[i]-dx*x-dz*z
        let matches=0,error=(y-lastY)**2
        for(let l=0;l<9;l++){
          const d=h[l]-y-dx*(l%3-1)-dz*(Math.floor(l/3)-1)
          if(Math.abs(d)<=tolerance){matches++;error+=d*d}
        }
        if(matches<best || matches===best && error>=cost)continue
        best=matches
        cost=error
        plane={y,pitch:-Math.atan(dz/axle),roll:Math.atan(dx/track)}
      }
    }
  }
  return plane
}

const messages={
  placing:'Point at a flat surface and move slowly to place the jeep.',
  ready:'Steer with the lower stick. In the air, push the upper stick sideways to roll or up and down to flip.',
  estimated:'Driving on estimated ground.',
  lost:'Waiting for tracking to resume.'
}

type TouchControl={button:HTMLElement,knob:HTMLElement|null,x:number,y:number}

// The steering stick travels along a rail. The air stick uses a circular
// gate, so diagonal inputs share the same maximum torque as a single axis.
function moveStick(key:TouchControl,e:PointerEvent){
  if(!key.knob)return
  const {left,top,width,height}=key.button.getBoundingClientRect()
  const travel=Math.max(1,(width-key.knob.offsetWidth)/2-5)
  const x=e.clientX-left-width/2
  const y=key.button.dataset.drive==='air'?e.clientY-top-height/2:0
  const distance=Math.hypot(x,y)
  const strength=clamp((distance/travel-.1)/.9,0,1)
  key.x=distance?x/distance*strength:0
  key.y=distance?y/distance*strength:0
  key.knob.style.transform=`translate(${key.x*travel}px,${key.y*travel}px)`
}

export class TrailDrive {
  private car=jeep()
  private chassis=new Chassis()
  private held=new Map<number,TouchControl>()
  private spin=new T.Vector3()
  private spinAxis=new T.Vector3()
  private delta=new T.Quaternion()
  private hint:HTMLElement
  private status:HTMLButtonElement
  private last=0
  private next=0
  private steer=0
  private yaw=0
  private angle=0
  private jumpTime=0
  private jumping=false
  private launchY=0
  private rideY=0
  private pitch=0
  private roll=0
  private probes=Array.from({length:9},()=>new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0)))
  private heights=new Float64Array(9)
  private lastContact=0
  private pose=new T.Matrix4()
  private ray=new T.Ray()
  private anchor=new T.Vector3()
  constructor(scene:T.Scene,panel:HTMLElement){
    scene.add(this.car.root)
    this.car.root.visible=false
    this.hint=panel.querySelector('#driveHint')!
    this.status=panel.querySelector('#driveStatus')!
    this.status.onclick=()=>this.showDetails(this.hint.hidden)
    panel.querySelector<HTMLElement>('#resetDrive')!.onclick=()=>this.restart()
    for(const button of panel.querySelectorAll<HTMLElement>('[data-drive]')){
      const knob=button.querySelector<HTMLElement>('.knob')
      button.oncontextmenu=e=>e.preventDefault()
      button.onpointerdown=e=>{
        e.preventDefault()
        if(button.classList.contains('held'))return
        if(!this.hint.hidden)this.showDetails(false)
        button.setPointerCapture(e.pointerId)
        const key={button,knob,x:0,y:0}
        this.held.set(e.pointerId,key)
        button.classList.add('held')
        moveStick(key,e)
        if(button.dataset.drive==='jump' && this.car.root.visible && !this.jumping){
          this.jumping=true
          this.jumpTime=0
          this.launchY=this.car.root.position.y
        }
      }
      if(knob)button.onpointermove=e=>{
        const key=this.held.get(e.pointerId)
        if(key?.button===button)moveStick(key,e)
      }
      button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{
        const key=this.held.get(e.pointerId)
        if(key?.button!==button)return
        this.held.delete(e.pointerId)
        this.unpress(key)
      }
    }
    window.addEventListener('blur',()=>this.release())
  }
  private unpress({button,knob}:TouchControl){
    button.classList.remove('held')
    if(knob)knob.style.transform=''
  }
  position(){return this.car.root.visible?this.anchor.toArray():undefined}
  private showDetails(open:boolean){
    this.hint.hidden=!open
    this.status.setAttribute('aria-expanded',String(open))
  }
  private indicate(state:keyof typeof messages){
    if(this.status.dataset.state===state)return
    this.status.dataset.state=state
    this.status.textContent=state==='ready'?'✓':'!'
    this.status.setAttribute('aria-label','Driving status. '+messages[state])
    this.hint.textContent=messages[state]
  }
  private stopMotion(){
    this.chassis.stop()
    this.spin.setScalar(0)
    this.car.pivot.quaternion.identity()
    this.steer=0
    this.jumping=false
  }
  trackingLost(){
    // Keep pointer capture so a pedal still held works on recovery.
    this.stopMotion()
    this.indicate('lost')
  }
  release(){
    for(const key of this.held.values())this.unpress(key)
    this.held.clear()
    this.stopMotion()
  }
  setActive(on:boolean){
    this.release()
    if(on)this.restart()
    else{
      this.car.root.visible=false
      this.showDetails(false)
    }
  }
  restart(){
    this.stopMotion()
    this.pitch=this.roll=0
    this.next=this.last=0
    this.car.root.visible=false
    this.showDetails(false)
    this.indicate('placing')
  }
  private surface(center:T.Vector3,yaw:number,map:Map<number,Patch>,cell:number,time:number){
    const h=contacts(center,yaw,map,cell,this.probes,this.heights)
    const ground=groundPlane(h,cell,center.y)
    // Across an unmeasured gap, keep the last ride height and relax the
    // suspension to level. Steering and throttle are independent of contact.
    if(ground){
      // Bound suspension travel when the new surface comes back into view.
      center.y+=clamp(ground.y-center.y,-radius,radius)
      this.lastContact=time
    }
    this.pitch=ground?.pitch??0
    this.roll=ground?.roll??0
    this.indicate(time-this.lastContact>500?'estimated':'ready')
  }
  frame(time:number,view:XRView,map:Map<number,Patch>,cell:number,lost:boolean){
    const {root,wheels,pivot}=this.car
    const dt=clamp((time-this.last)/1000,0,.06)
    this.last=time
    if(lost){this.trackingLost();return}
    if(!root.visible){
      if(time<this.next)return
      this.next=time+180
      this.indicate('placing')
      this.pose.fromArray(view.transform.matrix)
      this.ray.origin.setFromMatrixPosition(this.pose)
      this.ray.direction.set(0,0,-1).transformDirection(this.pose)
      const hit=terrain(this.ray,map,cell,8)
      if(!hit)return
      const dir=this.ray.direction
      this.yaw=Math.atan2(-dir.x,-dir.z)
      this.lastContact=time
      this.surface(hit,this.yaw,map,cell,time)
      this.anchor.copy(hit)
      root.position.copy(hit)
      this.rideY=hit.y
      root.rotation.set(this.pitch,this.yaw,this.roll,'YXZ')
      root.visible=true
      this.next=time+50
    }
    let steer=0,roll=0,flip=0,gas=false,brake=false,boost=false
    for(const key of this.held.values()){
      switch(key.button.dataset.drive){
        case 'steer':steer=-key.x;break
        case 'gas':gas=true;break
        case 'brake':brake=true;break
        case 'boost':boost=true;break
        case 'air':roll=-key.x;flip=key.y;break
      }
    }
    this.steer=T.MathUtils.damp(this.steer,steer*.52,12,dt)
    const turn=this.jumping?this.chassis.yawRate*dt:this.chassis.drive(this.yaw,this.steer,gas,brake,boost,dt)
    const t=this.jumpTime+dt
    const jumpY=this.jumping?this.launchY+jumpSpeed*t-gravity*t*t/2:this.rideY
    if(this.jumping)this.airControl(roll,flip,dt)
    else pivot.quaternion.slerp(this.delta.identity(),1-Math.exp(-18*dt))
    const q=pivot.quaternion
    // The nose or tail can touch down first during a flip.
    const clearance=this.chassis.orient(q)
    this.chassis.move(this.anchor,this.yaw,turn,root.position.y,Math.max(jumpY,this.rideY+clearance),dt,map)
    this.yaw+=turn
    const v=this.chassis.velocity
    this.angle+=(Math.sin(this.yaw)*v.x+Math.cos(this.yaw)*v.z)*dt/radius
    if(time>=this.next){
      this.next=time+50
      this.surface(this.anchor,this.yaw,map,cell,time)
    }
    // Keep probes on the ground while the visible body follows its arc.
    this.rideY=T.MathUtils.damp(this.rideY,this.anchor.y,18,dt)
    root.position.set(this.anchor.x,this.rideY+clearance,this.anchor.z)
    if(this.jumping){
      this.jumpTime=t
      if(jumpY<=root.position.y && gravity*t>=jumpSpeed){
        this.jumping=false
        this.spin.setScalar(0)
        // A sideways or inverted touchdown scrubs speed before self-righting.
        v.multiplyScalar(1-.65*(q.x*q.x+q.z*q.z))
      }else root.position.y=Math.max(root.position.y,jumpY)
    }
    // Smooth suspension tilt without letting visible steering lag the chassis.
    root.rotation.set(T.MathUtils.damp(root.rotation.x,this.jumping?0:this.pitch,16,dt),this.yaw,
      T.MathUtils.damp(root.rotation.z,this.jumping?0:this.roll,16,dt),'YXZ')
    for(const hub of wheels){
      hub.rotation.y=hub.position.z<0?this.steer:0
      hub.children[0].rotation.x=this.angle
    }
  }
  private airControl(roll:number,flip:number,dt:number){
    // Torque builds angular speed. Releasing allows the body to coast,
    // and opposite input actively brakes it.
    const {spin,spinAxis,delta}=this
    spinAxis.copy(spin)
    spin.x+=flip*125*dt
    spin.z+=roll*125*dt
    spin.multiplyScalar(Math.exp(-1.5*dt)).clampLength(0,13.5)
    spinAxis.add(spin).multiplyScalar(.5)
    const angle=spinAxis.length()*dt
    if(angle)this.car.pivot.quaternion.multiply(delta.setFromAxisAngle(spinAxis.normalize(),angle))
  }
}
