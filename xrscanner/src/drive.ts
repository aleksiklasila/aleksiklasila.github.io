import * as T from 'three'
import {Ground,type World} from './ground.ts'
import {axle,Chassis,crawlerNormal,groundNormal,rides,type Ride} from './chassis.ts'
import {PlayMenu} from './play.ts'
import {makeRide} from './rides.ts'
import {landingFloor,terrain} from './terrain.ts'
import type {GameView} from './games.ts'
import {inverse,project} from './alignment.ts'

const gravity=9.81
const jumpSpeed=Math.sqrt(2*gravity*.34)
const clamp=T.MathUtils.clamp

const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),p=new T.Vector3()
const normal=new T.Vector3()

// One pass through nearby patches for the footprint and (on the crawler)
// an extra row at the leading edge of each pair of tires.
const rows=[-axle,0,axle,-axle-.06,axle+.06]
function contacts(center:T.Vector3,yaw:number,map:World,cell:number,probes:T.Ray[],heights:Float64Array,kind:Ride,drop?:number){
  heights.fill(NaN)
  const sin=Math.sin(yaw),cos=Math.cos(yaw)
  const {track}=rides[kind],crawler=kind==='crawler'
  const count=crawler?15:9
  const width=Math.hypot(track,crawler?rows[4]:axle),step=crawler?.32:2*axle
  // When descending, sweep the full frame even if it exceeds suspension
  // travel. Only accept surfaces crossed from above, with a little scan noise.
  const reach=8*cell*Math.sqrt(3)+Math.hypot(width,drop===undefined?step:drop+.025)
  for(let k=0;k<count;k++){
    const z=rows[Math.floor(k/3)],x=(k%3-1)*track
    probes[k].origin.set(center.x+cos*x+sin*z,center.y+step,center.z-sin*x+cos*z)
  }
  if(map instanceof Ground){
    const lift=drop!==undefined?.025:crawler?.135:.09
    const low=center.y-(drop!==undefined?drop+.025:crawler?.135:step)
    for(let k=0;k<count;k++){
      const {x,z}=probes[k].origin
      heights[k]=map.height(x,z,low,center.y+lift,drop!==undefined?Infinity:center.y)??NaN
    }
    return heights
  }
  for(const {positions:v} of map.values()){
    if(!v.length || a.fromArray(v).distanceToSquared(center)>reach*reach)continue
    for(let i=0;i<v.length;i+=9){
      a.fromArray(v,i);b.fromArray(v,i+3);c.fromArray(v,i+6)
      const left=Math.min(a.x,b.x,c.x),right=Math.max(a.x,b.x,c.x)
      const near=Math.min(a.z,b.z,c.z),far=Math.max(a.z,b.z,c.z)
      if(left>center.x+width || right<center.x-width || near>center.z+width || far<center.z-width)continue
      for(let j=0;j<count;j++){
        const ray=probes[j],{x,z}=ray.origin
        if(x<left || x>right || z<near || z>far || !ray.intersectTriangle(a,b,c,false,p))continue
        const dy=Math.abs(p.y-center.y)
        if(drop===undefined?dy>step:p.y>center.y+.025 || p.y<center.y-drop-.025)continue
        T.Triangle.getNormal(a,b,c,normal)
        const up=Math.abs(normal.y)
        if(drop!==undefined){
          if(up<(crawler?crawlerNormal:groundNormal) || p.y<=heights[j])continue
        }else if(crawler){
          // A tread can reach a low shelf or a continuous incline. Do
          // not pull the wheels onto a high horizontal surface overhead.
          if(up<crawlerNormal || (dy>.135 && up>.85) || p.y<=heights[j])continue
        }else if(up<groundNormal || dy>=Math.abs(heights[j]-center.y))continue
        heights[j]=p.y
      }
    }
  }
  return heights
}

// Choose the plane supported by the most probes. There are just 84
// possible triples. Ignore isolated spikes and near-vertical surfaces.
// x and z are in half-track and half-wheelbase units respectively.
function groundPlane(h:Float64Array,cell:number,lastY:number,kind:Ride){
  const {track}=rides[kind]
  const tolerance=clamp(cell,.0105,.042)
  const limit=kind==='crawler'?1/crawlerNormal**2-1:1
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
        if((dx/track)**2+(dz/axle)**2>limit)continue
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

// On a step the axles sit on different planes. Use at least two contacts
// per row so a single tall triangle can't lift the entire axle.
function rowHeight(h:Float64Array,i:number){
  const a=h[i],b=h[i+1],c=h[i+2]
  if(!Number.isFinite(a))return (b+c)/2
  if(!Number.isFinite(b))return (a+c)/2
  if(!Number.isFinite(c))return (a+b)/2
  return Math.max(Math.min(a,b),Math.min(Math.max(a,b),c))
}
function crawlerGround(h:Float64Array,plane:ReturnType<typeof groundPlane>){
  // At 6 cm from the axle the rounded tread is 3 cm off the ground.
  const front=rowHeight(h,0),rear=rowHeight(h,6)
  if(!Number.isFinite(front+rear))return plane
  const nose=rowHeight(h,9),tail=rowHeight(h,12)
  const f=Number.isFinite(nose)?Math.max(front,nose-.03):front
  const r=Number.isFinite(tail)?Math.max(rear,tail-.03):rear
  return {y:(f+r)/2,pitch:Math.atan((f-r)/(2*axle)),roll:plane?.roll??0}
}

const messages={
  placing:'Point at a flat surface and move sideways to place your selection.',
  ready:'Steer with the lower stick. In the air, push the upper stick sideways to roll or up and down to flip.',
  edge:'Scan more ground ahead or move back onto the scanned area.',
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
  const y=key.button.dataset.drive==='steer'?0:e.clientY-top-height/2
  const distance=Math.hypot(x,y)
  const strength=clamp((distance/travel-.1)/.9,0,1)
  key.x=distance?x/distance*strength:0
  key.y=distance?y/distance*strength:0
  key.knob.style.transform=`translate(${key.x*travel}px,${key.y*travel}px)`
}

export class TrailDrive {
  private car=makeRide('crawler')
  private models=new Map<Ride,ReturnType<typeof makeRide>>([['crawler',this.car]])
  private chassis=new Chassis()
  private scene:T.Scene
  private panel:HTMLElement
  private play:PlayMenu
  private held=new Map<number,TouchControl>()
  private spin=new T.Vector3()
  private spinAxis=new T.Vector3()
  private delta=new T.Quaternion()
  private hint:HTMLElement
  private status:HTMLButtonElement
  private last=0
  private nextBurst=0
  private fired=false
  private next=0
  private steer=0
  private yaw=0
  private angle=0
  private airborne=false
  private verticalSpeed=0
  private landingY=0
  private edge=false
  private pendingDrop?:number
  private dropSince=0
  private landingProbe=new T.Vector3()
  private rideY=0
  private pitch=0
  private roll=0
  private probes=Array.from({length:15},()=>new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0)))
  private heights=new Float64Array(15)
  private lastContact=0
  private supported=new T.Vector3()
  private pose=new T.Matrix4()
  private ray=new T.Ray()
  private anchor=new T.Vector3()
  constructor(scene:T.Scene,panel:HTMLElement){
    this.panel=panel
    this.scene=scene
    scene.add(this.car.root)
    this.car.root.visible=false
    this.hint=panel.querySelector('#driveHint')!
    this.status=panel.querySelector('#driveStatus')!
    this.status.onclick=()=>this.showDetails(this.hint.hidden)
    panel.querySelector<HTMLElement>('#resetDrive')!.onclick=()=>this.restart()
    this.play=new PlayMenu(panel,scene,()=>{
      this.showDetails(false)
      this.releaseTouches()
    },ride=>this.select(ride),()=>this.restart())
    this.select('crawler')
    for(const button of panel.querySelectorAll<HTMLElement>('[data-drive]')){
      const knob=button.querySelector<HTMLElement>('.knob')
      button.oncontextmenu=e=>e.preventDefault()
      button.onpointerdown=e=>{
        e.preventDefault()
        if(this.play.openPopup || (this.play.round && (this.play.down || this.play.frozen)) || button.classList.contains('held'))return
        if(!this.hint.hidden)this.showDetails(false)
        const action=button.dataset.drive
        if(action==='trap' || action==='grenade' || action==='pass'){
          if(this.car.root.visible)this.play.shoot(this.car.root.position,this.yaw,action)
          return
        }
        if(action==='shoot'){
          if(!this.car.root.visible || this.status.dataset.state==='lost')return
          this.play.shoot(this.car.root.position,this.yaw)
          this.fired=true
          if(![3,4].includes(this.play.localGun))return
          this.nextBurst=this.last+180
        }
        button.setPointerCapture(e.pointerId)
        const key={button,knob,x:0,y:0}
        this.held.set(e.pointerId,key)
        button.classList.add('held')
        moveStick(key,e)
        if(button.dataset.drive==='jump' && this.car.root.visible && !this.airborne){
          this.airborne=true
          this.verticalSpeed=jumpSpeed
          this.landingY=this.anchor.y
          this.pendingDrop=undefined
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
    window.addEventListener('blur',()=>this.releaseTouches())
  }
  select(kind:Ride){
    if(this.chassis.kind!==kind){
      const old=this.car.root
      this.release()
      this.scene.remove(old)
      this.car=this.models.get(kind)??makeRide(kind)
      this.models.set(kind,this.car)
      const {root,pivot}=this.car
      this.scene.add(root)
      this.chassis.kind=kind
      root.visible=old.visible
      root.position.copy(this.anchor)
      this.rideY=this.anchor.y
      this.pitch=this.roll=this.angle=0
      root.rotation.set(0,this.yaw,0,'YXZ')
      pivot.quaternion.identity()
      this.next=0
    }
    this.panel.dataset.ride=kind
    this.play.ride=kind
    this.indicate(this.car.root.visible?'ready':'placing',true)
  }
  private unpress({button,knob}:TouchControl){
    button.classList.remove('held')
    if(knob)knob.style.transform=''
  }
  position(){return this.car.root.visible?this.anchor.toArray():undefined}
  interests(){
    const points:number[]=[]
    if(!this.car.root.visible)return points
    const v=this.chassis.velocity,p=this.anchor
    points.push(p.x,p.z)
    if(v.lengthSq()>.09)points.push(p.x+.5*v.x,p.z+.5*v.z)
    const net=this.play.shared
    const local=net?.guest && net.transform?inverse(net.transform):undefined
    if(net?.room && net.transform)for(const {position} of net.party){
      const q=local?project(local,position):position
      points.push(q.x,q.z)
    }
    if(!net?.guest || local)this.play.round?.interests(points,local)
    return points
  }
  private showDetails(open:boolean){
    this.hint.hidden=!open
    this.status.setAttribute('aria-expanded',String(open))
  }
  private indicate(state:keyof typeof messages,force=false){
    if(!force && this.status.dataset.state===state)return
    this.status.dataset.state=state
    this.status.textContent=state==='ready'?'✓':'!'
    let message=messages[state]
    if(state==='ready' && this.chassis.kind==='robot')message='Move with the stick relative to your view. Tap Jump to hop.'
    this.status.setAttribute('aria-label','Playground status. '+message)
    this.hint.textContent=message
  }
  private stopMotion(){
    this.chassis.stop()
    this.spin.setScalar(0)
    this.car.pivot.quaternion.identity()
    this.steer=0
    this.airborne=false
    this.verticalSpeed=0
  }
  trackingLost(){
    if(this.play.shared?.room){
      this.play.shared.suspend()
      this.releaseTouches()
    }
    this.play.round?.pause()
    // Freeze a jump in place. Cancelling its arc here would pull the ride
    // straight back to the launch height as soon as tracking returns.
    if(!this.airborne)this.stopMotion()
    this.indicate('lost')
  }
  private releaseTouches(){
    for(const key of this.held.values())this.unpress(key)
    this.held.clear()
  }
  release(){
    this.releaseTouches()
    this.stopMotion()
  }
  setActive(on:boolean,standalone=false,invite?:string){
    this.play.multiplayer(on && standalone,invite)
    this.play.stop()
    this.release()
    if(on)this.restart()
    else{
      this.car.root.visible=false
      this.showDetails(false)
    }
  }
  restart(){
    this.play.round?.resetTerrain()
    this.stopMotion()
    this.pitch=this.roll=0
    this.edge=false
    this.pendingDrop=undefined
    this.next=this.last=0
    this.car.root.visible=false
    this.showDetails(false)
    this.indicate('placing')
  }
  private ground(center:T.Vector3,map:World,cell:number,drop?:number){
    const {kind}=this.chassis
    const h=contacts(center,this.yaw,map,cell,this.probes,this.heights,kind,drop)
    const plane=groundPlane(h,cell,center.y,kind)
    const ground=kind==='crawler'?crawlerGround(h,plane):plane
    // A slope may cross the falling body one row at a time. Catch the
    // center crossing, then let the full suspension solve the tilt.
    if(drop!==undefined && !ground && Number.isFinite(h[4]))return {y:h[4],pitch:0,roll:0}
    return ground
  }
  private surface(center:T.Vector3,map:World,cell:number,time:number){
    const ground=this.ground(center,map,cell)
    let floor=ground?.y??landingFloor(center,map,cell)
    if(floor===undefined && map instanceof Ground){
      // Bridge a hole when the route resumes ahead at the same level.
      // Never use inferred support for placement or to invent a landing.
      const v=this.chassis.velocity,speed=v.length()
      if(speed>.02){
        let hits=0
        for(let i=1;i<=12;i++){
          const d=i*.08/speed
          if(map.height(center.x+d*v.x,center.z+d*v.z,center.y-.09,center.y+.09)!==undefined && ++hits>=2){
            floor=center.y
            break
          }
        }
      }
    }
    if(floor===undefined){
      // Unknown space isn't evidence of a drop. Allow a short approach
      // to the scan boundary without advancing the support reference.
      this.edge=true
      this.pendingDrop=undefined
      if(time-this.lastContact>180)this.indicate('edge')
      return
    }
    if(floor<center.y-.13){
      // A single replacement patch can briefly expose a lower layer.
      // Confirm the landing height on the next independent probe.
      if(this.pendingDrop===undefined || Math.abs(floor-this.pendingDrop)>.1){
        this.pendingDrop=floor
        this.dropSince=time
        return
      }
      // At rest wait through a mesh refresh before trusting a sudden pit.
      if(this.chassis.velocity.lengthSq()<.0025 && time-this.dropSince<240)return
      this.landingY=floor
      this.pendingDrop=undefined
      this.edge=false
      this.airborne=true
      this.verticalSpeed=0
      return
    }
    // Follow small steps down even if only the surrounding mesh sees them.
    // Only direct contact can lift the suspension.
    const travel=this.chassis.kind==='crawler'?.105:.042
    const change=floor-center.y
    if(!ground)center.y+=clamp(change,-.02,0)
    else if(Math.abs(change)>.006 || this.chassis.velocity.lengthSq()>.0025){
      center.y+=clamp(change,-travel,travel)
    }
    this.pendingDrop=undefined
    this.edge=false
    this.lastContact=time
    this.supported.copy(center)
    this.pitch=ground?.pitch??0
    this.roll=ground?.roll??0
    this.indicate('ready')
  }
  private limitEdgeSpeed(){
    // Ease to a stop near the last support. Preserve motion back toward
    // the scan and along its edge, even with input held.
    const x=this.anchor.x-this.supported.x,z=this.anchor.z-this.supported.z
    const distance=Math.hypot(x,z)
    if(distance<1e-5)return
    const v=this.chassis.velocity
    const outward=(x*v.x+z*v.z)/distance
    const excess=outward-Math.max(0,.18-distance)*10
    if(excess>0){
      v.x-=excess*x/distance
      v.z-=excess*z/distance
    }
  }
  frame(time:number,view:GameView,map:World,cell:number){
    const dt=clamp((time-this.last)/1000,0,.06)
    const net=this.play.shared
    if(net?.room)net.tracking(view.tracked!==false,performance.now())
    if(net?.trackingLost){this.last=time;this.trackingLost()}
    else this.simulate(time,view,map,cell,dt)
    const {root,pivot}=this.car
    if(this.play.shared?.room)this.play.shared.tick(dt,view,map,cell,root.visible?{
      ride:this.chassis.kind,position:root.position,yaw:this.yaw,pitch:root.rotation.x,roll:root.rotation.z,
      pivot:pivot.quaternion,airborne:this.airborne,motion:{velocity:this.chassis.velocity,
        boost:[...this.held.values()].some(k=>k.button.dataset.drive==='boost'),descending:this.airborne && this.verticalSpeed<0}
    }:undefined,this.play.localGun)
    this.car.react(dt,this.play.down,this.fired)
    this.fired=false
    if(net?.guest && this.play.round){
      this.play.round.root.visible=!net.paused
      if(!net.paused)this.play.round.renderGuest(dt)
    }
  }
  private simulate(time:number,view:GameView,map:World,cell:number,dt:number){
    const {root,wheels,pivot}=this.car
    const {kind}=this.chassis
    const robot=kind==='robot',crawler=kind==='crawler'
    this.last=time
    if(this.play.frozen && this.play.round && root.visible)return
    if(!root.visible){
      if(time<this.next)return
      this.next=time+(map instanceof Ground?50:180)
      this.indicate('placing')
      this.pose.fromArray(view.transform.matrix)
      this.ray.origin.setFromMatrixPosition(this.pose)
      this.ray.direction.set(0,0,-1).transformDirection(this.pose)
      const hit=terrain(this.ray,map,cell,8)
      if(!hit)return
      const dir=this.ray.direction
      this.yaw=Math.atan2(-dir.x,-dir.z)
      this.lastContact=time
      this.supported.copy(hit)
      this.surface(hit,map,cell,time)
      this.anchor.copy(hit)
      root.position.copy(hit)
      this.rideY=hit.y
      root.rotation.set(this.pitch,this.yaw,this.roll,'YXZ')
      root.visible=true
      this.next=time+50
    }
    if(this.play.frozen && this.play.round)return
    if(this.play.down)this.release()
    let steer=0,roll=0,flip=0,gas=false,brake=false,boost=false,mx=0,my=0
    for(const key of this.held.values()){
      switch(key.button.dataset.drive){
        case 'shoot':
          if(time>=this.nextBurst && [3,4].includes(this.play.localGun)){
            this.nextBurst=time+(this.play.localGun===3?150:185)
            this.play.shoot(root.position,this.yaw)
            this.fired=true
          }
          break
        case 'steer':steer=-key.x;break
        case 'move':mx=key.x;my=key.y;break
        case 'gas':gas=true;break
        case 'brake':brake=true;break
        case 'boost':boost=true;break
        case 'air':roll=-key.x;flip=key.y;break
      }
    }
    this.steer=T.MathUtils.damp(this.steer,steer*.62,12,dt)
    let turn=this.chassis.yawRate*dt
    if(!this.airborne){
      if(robot){
        const m=view.transform.matrix
        turn=this.chassis.walk(this.yaw,Math.atan2(m[8],m[10]),mx,my,dt)
      }else turn=this.chassis.drive(this.yaw,this.steer,gas,brake,boost,dt,this.pitch)
    }
    const dy=this.airborne?(this.verticalSpeed-gravity*dt/2)*dt:0
    if(this.airborne)this.airControl(roll,flip,dt)
    else pivot.quaternion.slerp(this.delta.identity(),1-Math.exp(-18*dt))
    const q=pivot.quaternion
    // The nose or tail can touch down first during a flip.
    const clearance=this.chassis.orient(q)
    if(this.edge && map.size)this.limitEdgeSpeed()
    this.chassis.move(this.anchor,this.yaw,turn,root.position.y,this.rideY+dy+clearance,dt,map)
    this.yaw+=turn
    const v=this.chassis.velocity
    const {tire}=rides[kind]
    if(wheels.length)this.angle+=(Math.sin(this.yaw)*v.x+Math.cos(this.yaw)*v.z)*dt/tire
    if(this.airborne){
      this.verticalSpeed-=gravity*dt
      const probe=this.landingProbe.copy(this.anchor)
      probe.y=this.rideY
      let ground=dy<0?this.ground(probe,map,cell,-dy):undefined
      this.rideY+=dy
      if(ground && (ground.y<this.rideY || ground.y>probe.y+.025))ground=undefined
      if(ground)this.edge=false
      else if(dy<0 && this.rideY<=this.landingY){
        const y=landingFloor(probe,map,cell)
        // If a landing patch disappears mid-flight, finish the arc at its
        // last known height. Keep the player and round in the same place.
        const supported=y!==undefined && y<=probe.y+.025
        if(supported)this.landingY=y
        ground={y:Math.min(probe.y,this.landingY),pitch:0,roll:0}
        this.edge=!supported
      }
      // Keep the rolling scan focused on the launch surface until we fall below it.
      this.anchor.y=Math.min(this.anchor.y,this.rideY)
      if(ground && ground.y>=this.rideY){
        this.airborne=false
        this.verticalSpeed=0
        this.rideY=this.anchor.y=ground.y
        this.pitch=ground.pitch
        this.roll=ground.roll
        if(!this.edge){
          this.supported.copy(this.anchor)
          this.lastContact=time
        }
        this.indicate('ready')
        this.spin.setScalar(0)
        // A sideways or inverted touchdown scrubs speed before self-righting.
        v.multiplyScalar(1-.65*(q.x*q.x+q.z*q.z))
      }
    }else{
      if(time>=this.next){
        this.next=time+(crawler?32:50)
        this.surface(this.anchor,map,cell,time)
      }
      this.rideY=T.MathUtils.damp(this.rideY,this.anchor.y,18,dt)
    }
    root.position.set(this.anchor.x,this.rideY+clearance,this.anchor.z)
    // Smooth suspension tilt without letting visible steering lag the chassis.
    const level=this.airborne || robot
    const pitch=level?0:this.pitch
    const bank=level?0:this.roll
    root.rotation.set(T.MathUtils.damp(root.rotation.x,pitch,16,dt),this.yaw,
      T.MathUtils.damp(root.rotation.z,bank,16,dt),'YXZ')
    this.play.frame(time,root.position,this.anchor,map,cell,{velocity:v,boost,descending:dy<0})
    this.car.animate(dt,v.length(),this.airborne,this.play.localGun)
    for(const hub of wheels){
      hub.rotation.y=hub.position.z<0?this.steer:0
      hub.children[0].rotation.x=this.angle
      if(crawler){
        const {x,z}=hub.position
        const y=this.heights[(z<0?0:6)+(x<0?0:2)]
        const ground=this.anchor.y-z*Math.tan(this.pitch)+x*Math.tan(this.roll)
        const compression=this.airborne || !Number.isFinite(y)?0:clamp(y-ground,-.024,.028)
        hub.position.y=T.MathUtils.damp(hub.position.y,tire+compression,20,dt)
      }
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
