import {journal} from './journal.ts'
import {Halo} from './status.ts'
import {guns} from './pieces.ts'
import {sink} from './royale.ts'
import * as T from 'three'
import {Ground,type World} from './ground.ts'
import {axle,Chassis,crawlerNormal,groundNormal,rides,type Ride} from './chassis.ts'
import {PlayMenu} from './play.ts'
import {makeRide} from './rides.ts'
import {landingFloor,terrain} from './terrain.ts'
import {surface} from './round.ts'
import type {GameView} from './games.ts'
import {inverse,project,type Frame} from './alignment.ts'
import {clarity} from './landmarks.ts'
import {bodies,Explored} from './explored.ts'
import {Helicopter} from './helicopter.ts'
import {Rescue,leash,rest as recharge} from './rescue.ts'
import {Reach} from './reach.ts'
import {LandingPad,Sight} from './marks.ts'
import {Layered,Solids} from './solids.ts'
import {Rope,ropeLine,stretch} from './rope.ts'
import {Juice} from './juice.ts'
import {Spring} from './spring.ts'
import type {Picture} from './sight.ts'
import type {Frame as Shot} from './frame.ts'
import {Squeeze} from './squeeze.ts'
import {colors} from './avatar.ts'

const gravity=9.81
const jumpSpeed=Math.sqrt(2*gravity*.34)
const clamp=T.MathUtils.clamp
const rest=new T.Vector3()

const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),p=new T.Vector3()
const normal=new T.Vector3()

// One pass through nearby patches for the footprint and (on the crawler)
// an extra row at the leading edge of each pair of tires.
const rows=[-axle,0,axle,-axle-.06,axle+.06]
function contacts(center:T.Vector3,yaw:number,map:World,cell:number,probes:T.Ray[],heights:Float64Array,kind:Ride,drop?:number){
  heights.fill(NaN)
  const sin=Math.sin(yaw),cos=Math.cos(yaw)
  const {track,climbs:crawler}=rides[kind]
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
  if(map instanceof Layered && drop===undefined)for(let k=0;k<count;k++){
    const {x,z}=probes[k].origin,y=heights[k]
    heights[k]=map.solids.height(x,z,center.y-step,center.y+(crawler?.135:step),center.y,Number.isFinite(y)?y:undefined)??NaN
  }
  return heights
}

// Choose the plane supported by the most probes. There are just 84
// possible triples. Ignore isolated spikes and near-vertical surfaces.
// x and z are in half-track and half-wheelbase units respectively.
function groundPlane(h:Float64Array,cell:number,lastY:number,kind:Ride){
  const {track}=rides[kind]
  const tolerance=clamp(cell,.0105,.042)
  const limit=rides[kind].climbs?1/crawlerNormal**2-1:1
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
  edge:'Not scanned yet. Scan more ground ahead with the phone or drive another way.',
  lost:'Waiting for tracking to resume.'
}

// Controls that work for as long as they are held.
const steady=new Set(['steer','move','gas','brake','boost','air'])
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

// How wide the ring around each ride is.
const sizes={robot:.2,crawler:.27,tank:.27,bike:.21,train:.21}
// Guns that hit one spot, where it matters what is in line.
const singles=[0,2,4,6,10,13]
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
  private level=new T.Vector3()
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
  private aboard=false
  private gliding=false
  private probe=new T.Vector3()
  private drag=new T.Vector3()
  // A faint fan on the floor: how far and how wide the gun in hand reaches.
  private guide=new T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>(new T.BufferGeometry(),new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide}))
  private guided=-1
  private halo=new Halo()
  private sum=0
  private nextSmoke=0
  private nextGuide=0
  private muzzle=new T.Vector3()
  private muzzleWay=new T.Vector3()
  private shot=new T.Ray()
  private verticalSpeed=0
  private landingY=0
  private edge=false
  private pendingDrop?:number
  private dropSince=0
  private landingProbe=new T.Vector3()
  private rideY=0
  private squeeze=new Squeeze()
  // The suspension, for height, pitch and roll.
  private heave=new Spring()
  private nod=new Spring()
  private sway=new Spring()
  // The slope a robot climbs along, since it stands upright itself.
  private incline=new Spring()
  private slope=0
  // How far the body still is from where it caught hold of an edge.
  private short=0
  private pitch=0
  private roll=0
  private probes=Array.from({length:15},()=>new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0)))
  private heights=new Float64Array(15)
  private lastContact=0
  private supported=new T.Vector3()
  private pose=new T.Matrix4()
  private ray=new T.Ray()
  private anchor=new T.Vector3()
  // What lies ahead may be unknown even where the ground continues.
  private explored=new Explored()
  private frontier=new T.Mesh(new T.RingGeometry(.3,.34,20,1,Math.PI/2-.7,1.4).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0xffc04d,transparent:true,side:T.DoubleSide,depthWrite:false}))
  private rescue=new Rescue()
  // Where people can get to on this phone's scan.
  private reach=new Reach()
  private trapped=0
  private trappedAt=new T.Vector3()
  // Until when a blow keeps it from walking.
  private reel=0
  private idle=false
  private idleAt=new T.Vector3()
  private strayed=0
  // A finger on Build, which may stay for more.
  private tap?:{id:number,at:number,go:()=>void}
  private mustered=-1
  private helicopter=new Helicopter()
  private pad=new LandingPad()
  private sightline=new Sight()
  private clearAhead=0
  private sighted?:T.Vector3
  private effects=new T.Group()
  private aim=new T.Vector3()
  private nextAim=0
  // Recent places with measured ground, a fallback for the landing.
  private safe:T.Vector3[]=[]
  private stuckAt=new T.Vector3()
  private stuckFor=0
  private heldBack=0
  private tip=''
  private message=''
  private seekGoal=false
  private solids=new Solids()
  private rope=new Rope()
  private line=ropeLine()
  private juice:Juice
  // The spot under the reticle, scanned or built, and what it was looked up in.
  private target?:T.Vector3
  private nextTarget=0
  private world?:World
  private cell=0
  private nextDust=0
  private turret=0
  private slip=0
  private energy=.6
  private gone=0
  private raceKey=''
  // Whether the boost button does anything right now.
  private boosted=false
  private lined=false
  private yawTurn=new T.Quaternion()
  constructor(scene:T.Scene,panel:HTMLElement){
    this.panel=panel
    this.scene=scene
    scene.add(this.car.root)
    this.effects.name='effects'
    this.effects.add(this.helicopter.root,this.frontier,this.pad.root,this.line,this.guide,this.halo.root,this.sightline.root)
    this.guide.visible=false
    this.juice=new Juice(scene,panel,(p,radius)=>this.blown(p,radius))
    this.car.root.visible=this.frontier.visible=false
    this.hint=panel.querySelector('#driveHint')!
    this.status=panel.querySelector('#driveStatus')!
    this.status.onclick=()=>this.showDetails(this.hint.hidden)
    panel.querySelector<HTMLElement>('#resetDrive')!.onclick=()=>this.recover()
    this.play=new PlayMenu(panel,scene,()=>{
      this.showDetails(false)
      this.releaseTouches()
    },ride=>this.select(ride),()=>this.restart(),this.juice.sound)
    this.play.handy=a=>this.play.shoot(this.car.root.position,this.yaw,a,this.target)
    this.select('crawler')
    for(const button of panel.querySelectorAll<HTMLElement>('[data-drive]')){
      const knob=button.querySelector<HTMLElement>('.knob')
      button.oncontextmenu=e=>e.preventDefault()
      button.onpointerdown=e=>{
        e.preventDefault()
        this.juice.sound.unlock()
        if(this.play.openPopup || button.classList.contains('held'))return
        const action=button.dataset.drive
        // A stick or pedal held down while nothing moves counts as soon as
        // the ride is back.
        if((this.rescue.active || this.play.round && (this.play.down || this.play.frozen)) && !steady.has(action!))return
        if(!this.hint.hidden)this.showDetails(false)
        if(action==='trap' || action==='grenade' || action==='pass'){
          this.look()
          if(!this.car.root.visible)return
          const go=()=>this.play.shoot(this.car.root.position,this.yaw,action as 'trap',this.target)
          // Held for a moment it offers what else there is to build.
          if(action==='grenade' && this.play.choice){
            button.setPointerCapture?.(e.pointerId)
            this.tap={id:e.pointerId,at:this.last,go}
          }else go()
          return
        }
        if(action==='rope'){this.throwRope();return}
        if(action==='shoot'){
          if(!this.car.root.visible || this.status.dataset.state==='lost')return
          this.look()
          this.play.shoot(this.car.root.position,this.yaw,'fire',this.target)
          this.fired=true
          if(!this.play.burst)return
          this.nextBurst=this.last+this.play.burst
        }
        button.setPointerCapture(e.pointerId)
        const key={button,knob,x:0,y:0}
        this.held.set(e.pointerId,key)
        button.classList.add('held')
        moveStick(key,e)
        if(button.dataset.drive==='jump' && this.aboard){this.play.shoot(this.car.root.position,this.yaw,'pass');return}
        if(button.dataset.drive==='jump' && this.car.root.visible && !this.airborne && !this.lined && this.chassis.kind!=='tank' && !this.play.chugging){
          this.airborne=true
          this.verticalSpeed=jumpSpeed
          this.juice.jump(this.car.root.position)
          this.landingY=this.anchor.y
          this.pendingDrop=undefined
          this.leap=this.chassis.kind==='robot'
        }
      }
      if(knob)button.onpointermove=e=>{
        const key=this.held.get(e.pointerId)
        if(key?.button===button)moveStick(key,e)
      }
      button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{
        if(this.tap?.id===e.pointerId){const {go}=this.tap;this.tap=undefined;if(e.type!=='pointercancel')go()}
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
      this.chassis.kind=this.explored.kind=kind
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
  resting(){return this.play.openPopup || !!this.play.round && !!this.play.halted}
  // Pictures for finding each other in a shared room.
  glance(now:number,astray=false){return this.play.shared?.glance(now,astray)??false}
  recalled?:(f:Frame|undefined|false)=>void
  see(picture:Picture,shot:Shot,astray=false){
    const {shared}=this.play
    if(!shared)return
    shared.sight.recalled=m=>this.recalled?.(m?clarity(m)?m.frame:undefined:m)
    shared.see(picture,shot,astray)
  }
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
    this.tip=''
    if(open)this.hint.textContent=this.message
    this.hint.hidden=!open
    this.status.setAttribute('aria-expanded',String(open))
  }
  private indicate(state:keyof typeof messages,force=false){
    if(!force && this.status.dataset.state===state)return
    this.status.dataset.state=state
    this.status.textContent=state==='ready'?'✓':'!'
    let message=messages[state]
    if(state==='ready' && this.chassis.kind==='robot')message='Move with the stick relative to your view. Tap Jump to hop.'
    if(state==='ready' && this.chassis.kind==='tank')message='The tank goes where the stick points. The turret follows the phone.'
    this.status.setAttribute('aria-label','Playground status. '+message)
    this.message=message
    if(!this.tip)this.hint.textContent=message
  }
  // The reticle moves with the phone. Look it up when something needs it.
  private look(){
    this.target=undefined
    if(!this.world)return
    this.sight()
    const hit=terrain(this.ray,this.world,this.cell,6,0)
    if(hit)this.target=hit
  }
  private sight(){
    this.ray.origin.setFromMatrixPosition(this.pose)
    this.ray.direction.set(0,0,-1).transformDirection(this.pose)
  }
  private throwRope(){
    if(this.rope.active){this.rope.release();return}
    if(!this.car.root.visible || !this.world || !this.play.roped)return
    this.look()
    if(this.rope.shoot(this.car.root.position,this.yaw,this.target,this.world,this.cell))this.juice.sound.play('rope')
  }
  // A nearby explosion throws the ride away from it, its own as well.
  private blown(p:T.Vector3,radius:number){
    const q=this.car.root.position,d=q.distanceTo(p),reach=radius*1.25
    if(!this.car.root.visible || this.rescue.active || d>reach)return
    const force=1-.6*d/reach,x=q.x-p.x,z=q.z-p.z,flat=Math.hypot(x,z)||1
    this.chassis.velocity.x+=1.5*force*x/flat
    this.chassis.velocity.z+=1.5*force*z/flat
    if(!this.airborne)this.landingY=this.anchor.y
    this.airborne=true
    this.pendingDrop=undefined
    this.verticalSpeed=Math.max(this.verticalSpeed,2.5*force)
  }
  // Off a bumper, faster than it came.
  private rebound(p:T.Vector3){
    const v=this.chassis.velocity,x=this.anchor.x-p.x,z=this.anchor.z-p.z,d=Math.hypot(x,z)||1,out=(v.x*x+v.z*z)/d
    if(out>.6)return
    const kick=Math.max(1.3,.6-out)-out
    v.x+=kick*x/d;v.z+=kick*z/d
    this.juice.boing(p)
  }
  // Thrown up by lava. The only jump that can be steered.
  private scalded=false
  private pinned=0
  private peelTo=1
  // A bike or train that never stops can't steer while something holds it. It
  // peels off along the obstacle, toward the side with more room.
  private peel(map:World,cell:number,steer:number,dt:number){
    const {ray}=this,{velocity:v}=this.chassis,p=this.anchor
    if(-Math.sin(this.yaw)*v.x-Math.cos(this.yaw)*v.z>.3){this.pinned=0;return 0}
    // Look again now and then, since the first choice may lead into a corner.
    if(!this.pinned || Math.floor(this.pinned/.4)<Math.floor((this.pinned+dt)/.4)){
      const room=(yaw:number)=>{
        const x=-Math.sin(yaw),z=-Math.cos(yaw)
        ray.origin.set(p.x,p.y+.09,p.z)
        ray.direction.set(x,0,z)
        const free=terrain(ray,map,cell,1,0)?.distanceTo(ray.origin)??1
        let far=0
        while(far<free && surface(map,cell,p.x+(far+.15)*x,p.y,p.z+(far+.15)*z,.12,.25))far+=.15
        return Math.min(far,free)
      }
      const [left,right]=[1,-1].map(s=>room(this.yaw+.9*s)+room(this.yaw+1.6*s)),wish=Math.sign(steer)
      this.peelTo=Math.abs(steer)>.3 && (wish>0?left:right)>.6?wish:left<right?-1:1
    }
    this.pinned+=dt
    if(this.pinned<.15)return 0
    this.chassis.yawRate=0
    return this.peelTo*3.4*dt
  }
  private stopMotion(){
    this.rope.release()
    this.chassis.stop()
    this.spin.setScalar(0)
    this.car.pivot.quaternion.identity()
    this.steer=0
    this.airborne=false
    this.verticalSpeed=this.short=0
  }
  trackingLost(){
    if(this.play.shared?.room)this.play.shared.suspend()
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
    journal.note('play',on?'opens':'closes')
    if(!on)journal.save()
    // A room saves its round on the way out and restores it on the way in.
    if(!on){this.play.keep();this.play.multiplayer(false)}
    this.play.stop()
    if(on)this.play.multiplayer(standalone,invite)
    this.release()
    if(on){
      this.scene.userData?.warm?.([this.effects,this.juice.fx.root,this.car.root])
      this.restart()
    }else{
      this.helicopter.hide()
      this.rescue.cancel()
      this.solids.set([])
      this.line.visible=false
      this.juice.clear()
      this.frontier.visible=false
      this.pad.hide();this.sightline.hide()
      this.car.root.visible=false
      this.showDetails(false)
    }
  }
  // Alone in free roam the ride can be put down anywhere at once. In a
  // round or a room it takes the helicopter, which costs time and has to
  // come back from its last trip first.
  // free: the ride got somewhere it can't leave, which is nobody's fault.
  private recover(free=false){
    const {round,shared}=this.play
    if((!round && !shared?.room) || !this.car.root.visible){this.restart();return}
    if(this.play.halted || this.play.down || this.play.grounded || shared?.trackingLost || this.airborne && !free)return
    if(!this.rescue.call(this.anchor,leash,recharge,free))return
    this.traps.push(this.anchor.clone())
    if(this.traps.length>6)this.traps.shift()
    this.stopMotion()
    this.showDetails(false)
    this.seekGoal=true
    this.nextAim=0
    this.scene.add(this.effects)
  }
  // One of the measured spots near the aimed point, or undefined.
  private landing(map:World,cell:number){
    this.rescue.reach(this.aim)
    const y=map instanceof Ground?map.height(this.aim.x,this.aim.z,this.aim.y-.35,this.aim.y+.35,this.aim.y):this.aim.y
    if(y===undefined)return
    this.aim.y=y
    const ground=this.ground(this.aim,map,cell)
    if(!ground || Math.abs(ground.y-y)>.1)return
    this.aim.y=ground.y
    // It has to be able to turn around there.
    return this.chassis.fits(this.aim,this.yaw,map) && this.chassis.fits(this.aim,this.yaw+Math.PI/2,map) && !(map instanceof Ground && map.reach && !map.reach.holds(this.aim))?this.aim:undefined
  }
  // The same, or the closest one that works. Aimed at a wall it comes down
  // in front of it.
  private nearest(map:World,cell:number){
    const {x,y,z}=this.aim
    for(const r of [0,.12,.24,.36])for(let k=0;k<(r?8:1);k++){
      this.aim.set(x+r*Math.sin(k*Math.PI/4),y,z+r*Math.cos(k*Math.PI/4))
      const spot=this.landing(map,cell)
      if(spot)return spot
    }
    const p=map instanceof Ground?map.reach?.pick({x,y,z},{most:1.6,open:2}):undefined
    if(!p)return
    this.aim.copy(p)
    return this.landing(map,cell)
  }
  // Where someone got stuck before. No good place to be put down again.
  private traps:T.Vector3[]=[]
  // Close to whoever holds this phone, out of the way of the others.
  private beside(){
    const o=this.ray.origin
    return this.reach.pick(o,{least:.35,most:2.6,ideal:.95,avoid:[...this.play.company(),...this.traps],apart:.6})??this.reach.pick(o,{ideal:.95})
  }
  // Every game starts with the rides next to the players. One that is still
  // far away or behind a wall from before gets fetched.
  private mustering?:string
  private muster(time:number){
    const {play,reach}=this
    // The same game under someone else is no new start.
    const same=play.shared?.carried && this.mustering===play.round?.mode
    if(!play.round || play.placesRides || same){this.mustered=play.revision;this.mustering=play.round?.mode;return}
    if(this.mustered===play.revision || !reach.ready || reach.size<.6)return
    this.mustered=play.revision
    this.mustering=play.round.mode
    const o=this.ray.origin,p=this.anchor,away=Math.hypot(p.x-o.x,p.z-o.z),rolling=play.round.mode==='tron' || play.round.mode==='train'
    const good=away<2.4 && reach.near(p,.15) && !play.company().some(q=>q.distanceTo(p)<.3) && (!rolling || reach.run(p,this.yaw)>.6)
    const at=good?p.clone():this.beside()
    if(!at)return
    const d=this.ray.direction,yaw=rolling?reach.heading(at,Math.atan2(-d.x,-d.z)):good?this.yaw:Math.atan2(-d.x,-d.z)
    if(good && Math.abs(Math.sin((yaw-this.yaw)/2))<.05)return
    this.lineUp({key:'aim '+play.revision,position:at,yaw},time)
  }
  private hoist(time:number,view:GameView,map:World,cell:number,dt:number){
    const r=this.rescue,{root,pivot}=this.car
    if(this.seekGoal){
      // Without a better spot in view, go back along the route.
      this.seekGoal=false
      this.sight()
      const spot=map instanceof Ground && map.reach?this.beside():undefined
      if(spot)r.goal.copy(r.reach(spot))
      else       for(let i=this.safe.length-1;i>=0;i--){
        const d=this.safe[i].distanceTo(this.anchor)
        if(d<.4 || d>r.leash)continue
        this.aim.copy(this.safe[i])
        const spot=this.landing(map,cell)
        if(spot){r.goal.copy(spot);break}
      }
    }
    if(r.steerable && time>=this.nextAim){
      this.nextAim=time+80
      this.sight()
      // At a wall it hits none of the floor. Walls count as well, then.
      const hit=terrain(this.ray,map,cell,8)??terrain(this.ray,map,cell,8,0)
      const spot=hit && (this.aim.copy(hit),this.nearest(map,cell))
      // Whoever looks at the ride itself has no place in mind.
      if(spot && r.helps(spot))r.goal.copy(spot)
    }
    const landed=r.update(dt,this.play.down)
    this.anchor.copy(r.ground)
    this.rideY=this.anchor.y+r.height
    // The ride dangles, more so while it travels.
    const sway=Math.min(1,r.height*4),t=time*.001
    pivot.quaternion.slerp(this.delta.setFromEuler(new T.Euler(.16*sway*Math.sin(t*3.1),0,.2*sway*Math.sin(t*2.3))),1-Math.exp(-9*dt))
    root.position.set(this.anchor.x,this.rideY,this.anchor.z)
    if(r.hoisted)root.rotation.set(0,this.yaw,0,'YXZ')
    if(r.active)this.pad.show(r.goal,this.play.coat??colors[0],r.remaining,!r.steerable,Math.atan2(view.transform.matrix[8],view.transform.matrix[10]),dt,t)
    else this.pad.hide()
    if(landed){
      this.supported.copy(this.anchor)
      this.lastContact=time
      this.landingY=this.anchor.y
      this.edge=false
      this.pendingDrop=undefined
      this.next=0
      this.explored.visit(this.anchor)
      this.stuckFor=0
      this.stuckAt.copy(this.anchor)
    }
    this.chassis.velocity.setScalar(0)
    this.play.frame(time,root.position,this.anchor,map,cell,{velocity:this.chassis.velocity,boost:false,descending:false,rescue:r.flag,pivot:pivot.quaternion,yaw:this.yaw})
    this.car.animate(dt,0,r.hoisted,this.play.localGun)
  }
  // Whether a wall stands between the phone and the ride. Over there may be a
  // room of its own, but one that nobody can walk into.
  private hidden=false
  private nextPeek=0
  private behind(time:number,map:World,cell:number){
    if(time<this.nextPeek)return this.hidden
    this.nextPeek=time+400
    this.sight()
    const o=this.ray.origin,to=this.probe.copy(this.anchor)
    to.y+=.12
    const d=to.distanceTo(o)
    this.shot.set(o,this.muzzleWay.subVectors(to,o).divideScalar(d||1))
    const hit=d<6?terrain(this.shot,map,cell,d,0):undefined
    return this.hidden=d>=6 || !!hit && hit.distanceTo(o)<d-.3
  }
  // The phone sees nothing for a moment, because of a hand or a quick turn.
  // The ride waits in the air, safe from everyone, and the game goes on.
  private hover(time:number,dt:number,map:World,cell:number){
    const {root}=this.car
    this.last=time
    if(this.play.halted && this.play.round)return
    if(this.rescue.active)this.rescue.cancel()
    this.chassis.velocity.setScalar(0)
    this.chassis.yawRate=0
    this.airborne=false
    this.rideY=T.MathUtils.damp(this.rideY,this.anchor.y+.3,4,dt)
    root.position.set(this.anchor.x,this.rideY+.01*Math.sin(time*.004),this.anchor.z)
    this.landingY=this.anchor.y
    this.play.frame(time,root.position,this.anchor,map,cell,{velocity:this.chassis.velocity,boost:false,descending:false,rescue:3,yaw:this.yaw})
    this.car.animate(dt,0,true,this.play.localGun)
  }
  // Say why the ride isn't moving while the player asks it to.
  private advise(time:number,dt:number){
    let pushing=false
    for(const {button,x,y} of this.held.values()){
      const action=button.dataset.drive
      if(action==='gas' || action==='brake' || action==='boost' || (action==='move' && Math.hypot(x,y)>.3))pushing=true
    }
    const blocked=pushing && this.explored.heading!==undefined
    this.heldBack=blocked?Math.min(.6,this.heldBack+dt):Math.max(0,this.heldBack-2*dt)
    this.frontier.visible=this.heldBack>.05
    if(this.frontier.visible && !this.effects.parent)this.scene.add(this.effects)
    if(blocked && this.explored.heading!==undefined){
      this.frontier.position.copy(this.anchor).y+=.02
      this.frontier.rotation.y=this.explored.heading+Math.PI
    }
    this.frontier.material.opacity=Math.min(1,this.heldBack*3)*(.65+.35*Math.sin(time*.008))
    if(!pushing || this.airborne || this.play.down || this.anchor.distanceToSquared(this.stuckAt)>.06**2){
      this.stuckAt.copy(this.anchor)
      this.stuckFor=0
    }else this.stuckFor+=dt
    const shared=!!this.play.round || !!this.play.shared?.room
    const tip=this.stuckFor>2.5?(shared?this.rescue.cooldown?'Stuck? The helicopter is back in '+Math.ceil(this.rescue.cooldown)+' s.':
      'Stuck? Tap Rescue for a lift.':'Stuck? Tap Recenter.'):this.heldBack>.35?'Not scanned yet. Point the phone there to open the way.':''
    if(tip===this.tip || (!tip && this.heldBack>0))return
    if(!tip)this.showDetails(false)
    else if(this.hint.hidden || this.tip){
      this.hint.hidden=false
      this.hint.textContent=tip
      this.tip=tip
    }
  }
  restart(){
    this.play.round?.resetTerrain()
    this.stopMotion()
    this.juice.clear()
    this.rescue.cancel()
    this.explored.reset()
    this.safe.length=0
    this.frontier.visible=false
    this.pad.hide()
    this.traps.length=0
    this.heldBack=this.stuckFor=0
    this.pitch=this.roll=0
    this.edge=false
    this.energy=.6
    this.slip=0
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
    const ground=rides[kind].climbs?crawlerGround(h,plane):plane
    // A slope may cross the falling body one row at a time. Catch the
    // center crossing, then let the full suspension solve the tilt.
    if(drop!==undefined && !ground && Number.isFinite(h[4]))return {y:h[4],pitch:0,roll:0}
    return ground
  }
  // The platform or floor below the body, nothing guessed.
  private below(p:T.Vector3,map:World,cell:number,up:number){
    let best:number|undefined
    for(let i=0;i<5;i++){
      const y=surface(map,cell,p.x+(i===1?.03:i===2?-.03:0),p.y,p.z+(i===3?.03:i===4?-.03:0),up,2.5)?.y
      if(y!==undefined && (best===undefined || y>best))best=y
    }
    return best
  }
  // On foot a jump from a standstill goes where the stick points, and pushing
  // against a low ledge hops onto it: twice as high as a step at most.
  private leap=false
  private balked=0
  private hopAt=0
  private hop(x:number,z:number,map:World,dt:number,time:number){
    const v=this.chassis.velocity,want=.85*this.chassis.zip*Math.hypot(x,z),{anchor:p}=this
    this.balked=want>.3 && Math.hypot(v.x,v.z)<.3*want?this.balked+dt:0
    if(this.balked<.2 || time<this.hopAt || !(map instanceof Ground))return
    const a=Math.atan2(x,z),dx=Math.sin(a),dz=Math.cos(a),{climb}=bodies.robot
    for(let s=.05,last=NaN;s<.24;s+=.05){
      const y=map.height(p.x+s*dx,p.z+s*dz,p.y+climb-.02,p.y+2*climb)
      if(y!==undefined && Math.abs(y-last)<.05 && this.chassis.fits(this.risen.set(p.x+s*dx,y,p.z+s*dz),this.yaw,map)){
        this.hopAt=time+900
        this.balked=0
        this.airborne=this.leap=true
        this.verticalSpeed=Math.sqrt(2*gravity*(y-p.y+.07))
        this.landingY=p.y
        this.pendingDrop=undefined
        return
      }
      last=y??NaN
    }
    this.hopAt=time+150
  }
  // A floor measured right through the body, under nearly all of it: the ride
  // has sunk into a groove or a gap of the scan, and can't step up again.
  private sunk=0
  private risen=new T.Vector3()
  private buried(p:T.Vector3,map:Ground){
    const {kind}=this.chassis,{climb,high}=bodies[kind],{radius}=rides[kind],up:number[]=[]
    for(let i=0;i<5;i++){
      const y=map.height(p.x+(i===1?radius:i===2?-radius:0),p.z+(i===3?radius:i===4?-radius:0),p.y+.03,p.y+high)
      if(y!==undefined)up.push(y)
    }
    if(up.length<4)return
    const y=up.sort((a,b)=>a-b)[up.length>>1]
    // Lower than that the suspension takes it.
    return y>p.y+Math.min(climb,.08)?y:undefined
  }
  private surface(center:T.Vector3,map:World,cell:number,time:number){
    if(this.play.tiled(center)){
      const y=this.below(center,map,cell,.06)
      this.edge=false
      this.pendingDrop=undefined
      this.pitch=this.roll=0
      this.lastContact=time
      this.supported.copy(center)
      if(y===undefined)return
      if(y<center.y-.06){this.landingY=y;this.airborne=true;this.verticalSpeed=0}
      else center.y=y
      this.indicate('ready')
      return
    }
    const above=map instanceof Ground?this.buried(center,map):undefined
    this.sunk=above===undefined?0:this.sunk+1
    if(this.sunk>3 && this.chassis.fits(this.risen.copy(center).setY(above!),this.yaw,map)){center.y=above!;this.sunk=0}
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
      // Keep climbing for a moment off the end of a slope.
      const v=this.chassis.velocity,along=-Math.sin(this.yaw)*v.x-Math.cos(this.yaw)*v.z
      this.verticalSpeed=this.pitch>.12?clamp(along*Math.tan(this.pitch),0,1.4):0
      return
    }
    // Follow small steps down even if only the surrounding mesh sees them.
    // Only direct contact can lift the suspension.
    const travel=rides[this.chassis.kind].climbs?.105:.042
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
    this.explored.visit(center)
    const last=this.safe.at(-1)
    if(ground && (!last || last.distanceToSquared(center)>.15**2)){
      this.safe.push(center.clone())
      if(this.safe.length>24)this.safe.shift()
    }
    this.indicate(this.explored.heading===undefined?'ready':'edge')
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
    const began=performance.now(),gap=time-this.last
    this.step(time,view,map,cell)
    const {play,rescue,reach}=this,r=play.round,net=play.shared,room=net?.room
    journal.frame(gap,performance.now()-began,{
      seen:{
        game:r?r.mode+' '+this.chassis.kind+(play.ended?' over':''):'',
        room:room?(room.host?'counts':'guest')+' as '+net!.who(net!.slot)+', '+(net!.party.length+1)+' here'+(room.error?', '+room.error:''):'',
        link:net?.cut?'the others are gone':net?.stuck?'waiting for the others':'',
        tracking:net?.trackingLost?'lost':net?.blind || !view.tracked?'blind':'',
        lift:rescue.active?'on':'',
        way:reach.penned?'shut in':reach.apart?'cut off':'',
        says:r?.message??''
      },
      numbers:()=>({
        ...room && {rtt:Math.round(Math.max(0,...room.slots.map(i=>room.rtt(i)))),party:net!.party.length},
        ...r && {elapsed:Math.round(r.elapsed)},
        floor:Math.round(10*reach.size)/10,
        ...(m=>m?{heapMB:Math.round(m.usedJSHeapSize/1e6)}:{})((performance as unknown as {memory?:{usedJSHeapSize:number}}).memory)
      })
    })
  }
  private step(time:number,view:GameView,map:World,cell:number){
    const dt=clamp((time-this.last)/1000,0,.06)
    const net=this.play.shared
    this.pose.fromArray(view.transform.matrix)
    // Pieces built in the round join the scan for everything that moves.
    this.solids.set(this.play.solids(),net?.guest && net.transform?inverse(net.transform):undefined)
    if(map instanceof Ground)map.solids=this.solids
    const world=map instanceof Ground?map:this.solids.over(map)
    if(map instanceof Ground){
      const on=!!this.play.round || !!net?.room
      if(on){
        this.sight()
        this.reach.update(dt,map,this.ray,this.car.root.visible && !this.airborne && !this.aboard && !this.rescue.active?this.anchor:undefined,this.chassis.kind)
      }else this.reach.reset()
      map.reach=on?this.reach:undefined
    }
    this.world=world
    this.cell=cell
    if(time>=this.nextTarget){
      this.nextTarget=time+45
      if(this.play.aiming)this.look()
      else this.target=undefined
    }
    if(net?.room)net.tracking(view.tracked!==false,performance.now())
    if(net?.trackingLost){this.last=time;this.trackingLost()}
    else if(net?.blind && this.car.root.visible)this.hover(time,dt,world,cell)
    else this.simulate(time,view,world,cell,dt)
    const {root,pivot}=this.car
    const {rescue}=this
    // While play is paused the ride keeps its speed for later. The others
    // must not see it move on.
    const standing=this.play.halted && !!this.play.round && !this.idle
    // A rope pulls where gravity alone would not.
    const ballistic=this.airborne && !this.gliding && !standing && this.rope.phase!=='reel'
    if(!net?.trackingLost && !(this.play.halted && this.play.round) && !rescue.active)rescue.update(dt)
    const lift=net?.blind?3:rescue.flag
    this.helicopter.update(dt,root.visible?lift:0,root.position)
    if(!rescue.active || !root.visible)this.pad.hide()
    if(!root.visible)this.frontier.visible=false
    // In a pocket that nothing leads out of, like behind a wall that wasn't
    // there a moment ago. The helicopter comes by itself.
    const cut=(this.reach.penned || this.reach.apart && this.behind(time,world,cell)) && this.play.round && root.visible && !this.airborne && !this.aboard && !rescue.active && !this.play.down && !this.play.frozen && !this.lined && !this.play.exact &&
      map instanceof Ground && !this.reach.near(this.anchor,.2)
    // Whoever still gets around isn't trapped, whatever the scan says.
    if(!cut || this.anchor.distanceTo(this.trappedAt)>.35){this.trapped=0;this.trappedAt.copy(this.anchor)}
    else this.trapped+=dt
    // Far off and out of reach, but perhaps on purpose. Only point at the
    // button.
    const away=this.play.round && root.visible && this.reach.ready && this.reach.size>1 && !rescue.active && !this.airborne && !this.aboard &&
      Math.hypot(this.anchor.x-this.pose.elements[12],this.anchor.z-this.pose.elements[14])>3 && !this.reach.near(this.anchor,.3)
    // The same for a place that only a doubtful detour leads out of.
    const unseen=(this.reach.apart || this.reach.roundabout(this.anchor)) && this.behind(time,world,cell) && !!this.play.round && root.visible && !rescue.active && !this.airborne && !this.aboard
    this.strayed=away || unseen?this.strayed+dt:0
    if(this.trapped>(this.reach.penned?2.5:3.5)){this.trapped=0;this.recover(true);this.play.fetched()}
    this.play.recovery(rescue,this.stuckFor>2.5 || this.strayed>4)
    if(this.play.shared?.room)this.play.shared.tick(dt,view,map,cell,root.visible?{
      ride:this.chassis.kind,position:root.position,yaw:this.yaw,pitch:root.rotation.x,roll:root.rotation.z,
      pivot:pivot.quaternion,airborne:this.airborne || this.aboard || lift>1,motion:{velocity:standing?rest:this.chassis.velocity,
        boost:this.play.chugging?this.boosted:[...this.held.values()].some(k=>k.button.dataset.drive==='boost'),descending:this.airborne && this.verticalSpeed<0,rescue:lift,
        rise:ballistic?this.verticalSpeed:0,floor:standing || this.aboard || this.airborne && !ballistic?root.position.y:this.anchor.y,
        rope:this.rope.phase==='reel'?this.rope.hook:undefined,aim:this.play.intent(this.target)}
    }:undefined,this.play.localGun)
    if(this.tap && time-this.tap.at>330){this.tap=undefined;this.play.choose()}
    this.pointGun(time,dt)
    const state=root.visible && !rescue.active?this.play.state:{},m=view.transform.matrix
    this.halo.show({x:root.position.x,y:this.anchor.y,z:root.position.z},Math.atan2(m[8],m[10]),sizes[this.chassis.kind],dt,state.vitals,state.load,state.boon)
    if(this.halo.root.visible && !this.effects.parent)this.scene.add(this.effects)
    const v=state.vitals,sum=v?v.health+(v.armor??0):0
    if(v && sum<this.sum-.004)this.car.wince()
    this.sum=sum
    // Not much left. Smoke tells it better than a number.
    if(v && v.health<=.34 && time>=this.nextSmoke){this.nextSmoke=time+230;this.juice.smoke(root.position,this.yaw)}
    if(this.line.visible=root.visible && this.rope.active){
      stretch(this.line,root.position,this.rope.end)
      if(!this.effects.parent)this.scene.add(this.effects)
    }
    if(this.fired && this.play.fists)this.car.punch()
    this.car.react(dt,this.play.down && !rescue.hoisted,this.fired && !this.play.fists)
    this.car.surrender(this.play.out,dt)
    // Whoever is out of a brawl only watches.
    const gone=this.play.fists && this.play.ghost(net?.slot??0)
    pivot.visible=!gone
    this.car.cast(gone?-9:Math.min(0,this.anchor.y-root.position.y))
    this.fired=false
    if(net?.guest && this.play.round){
      // A blink of the connection isn't worth hiding anything.
      this.gone=net.stuck?this.gone+dt:0
      this.play.round.root.visible=this.gone<.3
      if(!net.stuck)this.play.round.renderGuest(dt,p=>net.uneven(world,p))
    }
    this.sight()
    this.play.design(this.target,this.ray.origin,root.visible?root.position:undefined,world,cell)
    this.play.scenery(world,cell,dt,root.visible?{position:root.position,yaw:this.yaw,motion:{velocity:this.chassis.velocity,boost:false,descending:false,rescue:rescue.flag,airborne:this.airborne}}:undefined)
    this.play.tools(this.rope,this.energy)
    this.juice.update(dt,this.play,view.transform.matrix,root.visible?{position:root.position}:undefined,world,
      net?.guest && net.transform?inverse(net.transform):undefined)
  }
  // A race begins with everyone on the grid, wherever they were.
  private pointGun(time:number,dt:number){
    const {guide,play}=this,gun=play.localGun,{root}=this.car
    const on=root.visible && gun>=0 && this.chassis.kind==='robot' && !play.halted && !play.down && !play.out && !this.rescue.active && !this.aboard && !this.gliding && !play.riding && !play.ghost(play.shared?.slot??0)
    guide.visible=on
    if(!on){this.sightline.hide();return}
    if(!this.effects.parent)this.scene.add(this.effects)
    if(gun!==this.guided){
      this.guided=gun
      const {range,angle}=guns[gun],half=Math.min(.6,angle),near=.13
      guide.geometry.dispose()
      // Fades out with the distance. -Z is ahead.
      const g=new T.RingGeometry(near,range,20,8,Math.PI/2-half,2*half).rotateX(-Math.PI/2),p=g.attributes.position,shade=new Float32Array(p.count*4)
      for(let i=0;i<p.count;i++){const d=Math.hypot(p.getX(i),p.getZ(i));shade.set([1,1,1,1-.85*(d-near)/(range-near)],4*i)}
      g.setAttribute('color',new T.BufferAttribute(shade,4))
      guide.geometry=g
      guide.material.vertexColors=true
      guide.material.needsUpdate=true
    }
    guide.position.set(root.position.x,this.anchor.y+.012,root.position.z)
    guide.rotation.y=this.yaw
    const single=singles.includes(gun),from=this.muzzle.set(root.position.x+.052*Math.cos(this.yaw)-.15*Math.sin(this.yaw),root.position.y+.19,root.position.z-.052*Math.sin(this.yaw)-.15*Math.cos(this.yaw))
    if(single)this.sightline.show(from,this.yaw,this.clearAhead,this.sighted,this.ray.origin,dt)
    else this.sightline.hide()
    if(time<this.nextGuide)return
    this.nextGuide=time+60
    // No farther than the next wall.
    const {range}=guns[gun],wall=this.world && terrain(this.shot.set(from,this.muzzleWay.set(-Math.sin(this.yaw),0,-Math.cos(this.yaw))),this.world,this.cell,range,0)
    this.clearAhead=wall?wall.distanceTo(from):range
    const hit=this.sighted=play.sights(root.position,this.yaw,wall?this.clearAhead+.15:range)
    guide.material.color.setHex(hit?0xff5a3d:0xffffff)
    guide.material.opacity=hit?.42:.17
  }
  private lineUp({key,position,yaw}:{key:string,position:T.Vector3,yaw:number},time:number){
    if(this.raceKey===key && this.car.root.visible)return
    this.raceKey=key
    this.rescue.cancel()
    this.stopMotion()
    this.explored.reset()
    this.anchor.copy(position)
    this.supported.copy(position)
    this.stuckAt.copy(position)
    this.explored.visit(position)
    this.yaw=yaw
    this.rideY=this.landingY=position.y
    this.pitch=this.roll=this.stuckFor=this.next=0
    this.edge=false
    this.pendingDrop=undefined
    this.lastContact=time
    const {root}=this.car
    root.position.copy(position)
    root.rotation.set(0,yaw,0,'YXZ')
    root.visible=true
    this.juice.lift(position)
  }
  private simulate(time:number,view:GameView,map:World,cell:number,dt:number){
    const {root,wheels,pivot}=this.car
    const {kind}=this.chassis
    const robot=kind==='robot',crawler=kind==='crawler'
    this.last=time
    // While the game waits for someone, rides roll around on the spot.
    const idle=!!this.play.halted && !!this.play.round && root.visible && this.play.idling && !this.rescue.active && !this.aboard && (this.idle || !this.airborne)
    if(!idle)this.idle=false
    else if(!this.idle){this.idle=true;this.idleAt.copy(this.anchor)}
    if(this.play.halted && this.play.round && root.visible && !idle)return
    const grid=this.play.grid(map,cell)
    this.lined=!!grid
    if(grid)this.lineUp(grid,time)
    if(root.visible)this.muster(time)
    if(!root.visible){
      if(time<this.next)return
      this.next=time+(map instanceof Ground?50:180)
      this.indicate('placing')
      this.sight()
      let hit=terrain(this.ray,map,cell,8)
      const dir=this.ray.direction,o=this.ray.origin
      this.yaw=Math.atan2(-dir.x,-dir.z)
      if(this.play.round && map instanceof Ground && map.reach){
        // Next to the player, on ground that others can get to as well.
        if(!this.reach.ready)return
        if(this.reach.size>.6 && (!hit || Math.hypot(hit.x-o.x,hit.z-o.z)>2.4 || !this.reach.near(hit) || !this.chassis.fits(hit,this.yaw,map)))hit=this.beside()??hit
      }
      if(!hit)return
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
    if(this.play.halted && this.play.round && !idle)return
    if(this.rescue.active){
      this.hoist(time,view,map,cell,dt)
      return
    }
    const coat=this.play.coat
    this.car.tint(coat??colors[0],coat!==undefined)
    const seat=this.play.berth()
    if(seat){
      // Along for the ride, until it is time to jump.
      this.aboard=true
      this.rope.release()
      this.anchor.copy(seat)
      this.rideY=this.landingY=seat.y
      this.airborne=this.edge=false
      this.verticalSpeed=0
      this.chassis.velocity.setScalar(0)
      root.position.copy(seat)
      root.rotation.set(0,this.yaw,0,'YXZ')
      this.play.frame(time,root.position,this.anchor,map,cell,{velocity:this.chassis.velocity,boost:false,descending:false,airborne:true,pivot:pivot.quaternion,yaw:this.yaw})
      this.car.animate(dt,0,true,-1)
      return
    }
    if(this.aboard){
      this.aboard=false
      this.airborne=true
      this.verticalSpeed=-.1
      this.pendingDrop=undefined
      this.landingY=surface(map,cell,this.anchor.x,this.anchor.y,this.anchor.z,.05,3)?.y ?? this.anchor.y-1.2
      this.explored.reset()
      this.explored.visit(this.probe.set(this.anchor.x,this.landingY,this.anchor.z))
      this.supported.copy(this.probe)
      this.lastContact=time
      this.juice.jump(root.position)
    }
    const gliding=this.airborne && this.play.gliding
    this.gliding=gliding
    // A blow. It takes the ride off its feet, or lets it slide.
    const blow=this.play.shove()
    if(blow && root.visible){
      this.chassis.velocity.set(blow.x,0,blow.z)
      // In the air, and a moment to find its feet.
      this.reel=time+200*blow.up+110
      if(blow.up){
        if(!this.airborne)this.landingY=this.anchor.y
        this.airborne=true
        this.edge=false
        this.pendingDrop=undefined
        this.verticalSpeed=blow.up
      }
      this.juice.thump(root.position,Math.hypot(blow.x,blow.z))
    }
    const reeling=time<this.reel
    if(this.play.down && !(reeling || this.play.fists && this.airborne))this.stopMotion()
    if(!this.play.roped)this.rope.release()
    let steer=0,roll=0,flip=0,gas=false,brake=false,boost=false,mx=0,my=0
    if(!this.play.down)for(const key of this.held.values()){
      switch(key.button.dataset.drive){
        case 'shoot':
          if(time>=this.nextBurst && this.play.burst){
            // Keep the beat, whatever the frame rate.
            this.nextBurst=Math.max(time-30,this.nextBurst)+this.play.burst
            this.play.shoot(root.position,this.yaw,'fire',this.target)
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
    if(reeling)mx=my=0
    if(grid){gas=brake=boost=false;mx=my=0;this.chassis.velocity.setScalar(0)}
    if(!this.airborne)this.scalded=false
    const feel=this.airborne?undefined:this.play.feel(root.position)
    this.chassis.hold=reeling?.1:feel?.grip??1
    this.chassis.zip=this.play.zip
    this.steer=T.MathUtils.damp(this.steer,steer*.62,12,dt)
    let turn=this.chassis.yawRate*dt
    if(!this.airborne)this.leap=false
    if(robot && !gliding && !reeling && !grid && !this.play.exact && !this.play.down && !this.play.halted && !this.lined){
      const m=view.transform.matrix,a=Math.atan2(m[8],m[10]),s=Math.sin(a),c=Math.cos(a),x=c*mx+s*my,z=c*my-s*mx,v=this.chassis.velocity
      if(!this.airborne)this.hop(x,z,map,dt,time)
      const want=.7*this.chassis.zip
      if(this.leap && Math.hypot(v.x,v.z)<.5*want*Math.hypot(x,z)){v.x=want*x;v.z=want*z}
    }
    if(!this.airborne || gliding || this.scalded){
      const m=view.transform.matrix
      if(robot)turn=this.chassis.walk(this.yaw,Math.atan2(m[8],m[10]),mx,my,dt)
      else if(kind==='tank')turn=this.chassis.crawl(this.yaw,Math.atan2(m[8],m[10]),mx,my,dt,this.pitch,this.explored.edge)
      else{
        const cruising=this.play.cruising && !this.play.down,racing=this.play.round?.mode==='tron' || this.play.chugging
        if(this.play.coal(root.position) && !this.play.down){
          if(this.energy<.98)this.juice.stoke(root.position)
          this.energy=1
        }
        // In a trail race speed is earned next to the walls.
        if(racing){
          boost&&=this.energy>.02 && !brake
          this.energy=clamp(this.energy+dt*(boost?-.42:(this.play.chugging?.14:.05)+.6*this.slip),0,1)
        }
        if(cruising)gas=true
        // The throttle of a train stays open.
        if(this.play.chugging)gas=!brake
        turn=this.chassis.drive(this.yaw,this.steer,gas,brake && !cruising,boost,dt,this.pitch,cruising && brake?.5:1)
        if((gas || boost) && !brake && !this.airborne)turn+=clamp(this.play.guide(root.position,this.yaw)*6,-2.2,2.2)*(1-.7*Math.abs(steer))*dt
        if((gas || boost || cruising || brake) && !this.airborne)turn=this.chassis.glance(this.yaw,turn,steer,dt,this.explored.edge,brake && !cruising)
        if((cruising || this.play.chugging && !brake) && !this.airborne && !this.play.down)turn+=this.peel(map,cell,steer,dt)
        // Riding the slipstream of a wall.
        this.slip=T.MathUtils.damp(this.slip,this.play.slip(root.position,this.yaw),6,dt)
        if(this.slip>.05){
          const push=2.6*this.slip*dt
          this.chassis.velocity.x-=Math.sin(this.yaw)*push
          this.chassis.velocity.z-=Math.cos(this.yaw)*push
        }
      }
    }
    if(feel && !grid){
      const v=this.chassis.velocity
      if(feel.drag)v.multiplyScalar(Math.exp(-feel.drag*dt))
      if(feel.push){
        v.x-=Math.sin(feel.push.yaw)*feel.push.force*dt
        v.z-=Math.cos(feel.push.yaw)*feel.push.force*dt
        this.juice.sparks(root.position)
      }
      if(feel.bounce)this.rebound(feel.bounce)
    }
    if(!grid && this.play.tug(root.position,this.drag)){
      this.chassis.velocity.addScaledVector(this.drag,(robot?6:3)*dt)
      this.juice.sparks(root.position)
    }
    const pulled=this.rope.update(dt,root.position,this.chassis.velocity,this.airborne?this.verticalSpeed:0)
    if(pulled){
      if(!this.airborne)this.landingY=this.anchor.y
      this.airborne=true
      this.edge=false
      this.pendingDrop=undefined
      this.verticalSpeed=pulled.vertical
    }
    // A built ramp has a spring under its lip.
    const lip=!this.airborne && this.solids.size?this.solids.ramp(this.anchor.x,this.anchor.y,this.anchor.z):undefined
    if(lip && lip.rise>.7 && lip.x*this.chassis.velocity.x+lip.z*this.chassis.velocity.z>.35){
      this.landingY=this.anchor.y-lip.drop
      this.airborne=true
      this.pendingDrop=undefined
      // The steeper the ramp, the higher it goes.
      this.verticalSpeed=this.play.round?.mode==='stunt'?3:3*Math.sqrt(1+1.6*(lip.steep-.3))
      this.juice.jump(root.position,true)
    }
    if(feel?.launch && !this.airborne && !grid){
      this.landingY=this.anchor.y
      this.airborne=true
      this.pendingDrop=undefined
      this.verticalSpeed=3.6
      this.scalded=feel.hot
      this.juice.jump(root.position,true)
    }
    const dy=this.airborne?(this.verticalSpeed-gravity*dt/2)*dt:0
    if(kind==='tank'){
      const aim=this.target
      if(aim){
        const want=Math.atan2(root.position.x-aim.x,root.position.z-aim.z)-this.yaw
        this.turret+=clamp(Math.atan2(Math.sin(want-this.turret),Math.cos(want-this.turret)),-4.5*dt,4.5*dt)
      }
      pivot.quaternion.copy(this.yawTurn.setFromAxisAngle(root.up,this.turret))
    }else if(this.airborne)this.airControl(roll,flip,dt)
    else pivot.quaternion.slerp(this.delta.identity(),1-Math.exp(-18*dt))
    const q=pivot.quaternion
    // The nose or tail can touch down first during a flip.
    const clearance=this.chassis.orient(kind==='tank'?this.delta.identity():q)
    const exact=this.play.tiled(this.anchor)
    if(this.edge && map.size && !exact)this.limitEdgeSpeed()
    if(gliding){
      // Below a parachute there has to be ground. Stay above what is known.
      const v=this.chassis.velocity,s=v.length()
      if(s>.05 && !surface(map,cell,this.anchor.x+.12*v.x/s,this.rideY,this.anchor.z+.12*v.z/s,.05,2.6))v.setScalar(0)
      else if(dy<0)this.landingY=surface(map,cell,this.anchor.x,this.rideY,this.anchor.z,.05,2.6)?.y ?? this.landingY
    }else if(!exact && map instanceof Ground && this.rope.phase!=='reel')
      // From up in the air one sees the floor of a ledge as well.
      this.explored.limit(map,this.airborne?this.landingProbe.copy(this.anchor).setY(Math.max(this.anchor.y,this.rideY)):this.anchor,this.yaw,this.chassis.velocity)
    if(idle){
      // A few lengths of the ride around where it was, so that nobody gets
      // ahead meanwhile.
      const x=this.anchor.x-this.idleAt.x,z=this.anchor.z-this.idleAt.z,d=Math.hypot(x,z),v=this.chassis.velocity,out=d?(v.x*x+v.z*z)/d:0
      const left=4*(rides[kind].radius+rides[kind].offset)-d
      if(out>0 && out>4*Math.max(0,left)){const cut=out-4*Math.max(0,left);v.x-=cut*x/d;v.z-=cut*z/d}
    }
    const {x:fromX,z:fromZ}=this.anchor
    // Ground that moves takes along whoever stands on it.
    if(feel?.flow){this.anchor.x+=feel.flow.x*dt;this.anchor.z+=feel.flow.z*dt}
    this.chassis.move(this.anchor,this.yaw,turn,root.position.y,this.rideY+dy+clearance,dt,map)
    this.yaw+=turn
    if(!this.airborne && !exact && !grid && map instanceof Ground)this.squeeze.update(map,this.chassis,this.anchor,this.yaw,dt)
    // In the air just below an edge, a round body slips past it and into
    // the furniture. It gets hold of the edge instead.
    if(this.airborne && map instanceof Ground && !exact){
      const {height,radius}=rides[kind],{x,z}=this.anchor,low=this.rideY+radius/3,high=this.rideY+height+radius
      const top=map.height(x,z,low,high)
      if(top!==undefined && map.height(fromX,fromZ,low,high)===undefined && map.height(x,z,this.landingY-radius,low)===undefined){
        this.short+=this.rideY-top
        this.rideY=this.landingY=top
        this.verticalSpeed=0
      }
    }
    const v=this.chassis.velocity
    const {tire}=rides[kind]
    if(wheels.length)this.angle+=(Math.sin(this.yaw)*v.x+Math.cos(this.yaw)*v.z)*dt/tire
    if(this.airborne){
      this.verticalSpeed-=gravity*dt
      if(gliding)this.verticalSpeed=Math.max(-sink,this.verticalSpeed)
      const probe=this.landingProbe.copy(this.anchor)
      probe.y=this.rideY
      let ground=dy<0?this.ground(probe,map,cell,-dy):undefined
      this.rideY+=dy
      if(ground && (ground.y<this.rideY || ground.y>probe.y+.025))ground=undefined
      if(this.play.exact){
        // What was there at the start of the fall may be gone by now.
        const y=dy<0?this.below(probe,map,cell,.025):undefined
        if(y!==undefined)this.landingY=y
        // Off the arena there may be a hole in the scan. Nobody falls forever.
        const least=y??this.landingY-1
        ground=this.rideY<=least?{y:least,pitch:0,roll:0}:undefined
      }
      if(ground)this.edge=false
      else if(dy<0 && this.rideY<=this.landingY && !this.play.exact){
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
        this.juice.land(root.position,-this.verticalSpeed)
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
      // Up a slope the body has to climb along, not after it.
      const steep=robot?this.slope:root.rotation.x
      const climb=-(Math.sin(this.yaw)*v.x+Math.cos(this.yaw)*v.z)*Math.tan(steep)
      this.rideY=this.heave.to(this.rideY+climb*dt,this.anchor.y+climb*clamp((time-this.next)/1000+.04,0,.04),30,dt)
    }
    if(this.airborne)this.heave.speed=0
    this.slope=this.incline.to(this.slope,this.airborne?0:this.pitch,27,dt)
    this.short*=Math.exp(-14*dt)
    root.position.set(this.anchor.x,this.rideY+clearance+this.short,this.anchor.z)
    // Smooth suspension tilt without letting visible steering lag the chassis.
    const level=this.airborne || robot
    const pitch=level?0:this.pitch
    // A bike leans into its turn, the faster the more.
    const lean=kind==='bike' && !this.airborne?clamp(this.chassis.yawRate*this.chassis.velocity.length()*.17,-.62,.62):0
    const bank=(level?0:this.roll)+lean
    root.rotation.set(this.nod.to(root.rotation.x,pitch,27,dt),this.yaw,
      this.sway.to(root.rotation.z,bank,27,dt),'YXZ')
    this.boosted=boost
    if(!idle)this.play.frame(time,root.position,this.anchor,map,cell,{velocity:v,boost,descending:dy<0,pivot:pivot.quaternion,airborne:this.airborne,yaw:this.yaw,
      rope:this.rope.phase==='reel'?this.rope.hook:undefined,aim:this.target})
    if(this.slip>.3 && !this.airborne && time>=this.nextDust){
      this.nextDust=time+40
      this.juice.sparks(root.position)
    }else if(kind==='train' && time>=this.nextDust && v.length()>.12){
      this.nextDust=time+170
      this.juice.smoke(root.position,this.yaw)
    }else if((crawler || kind==='bike') && !this.airborne && time>=this.nextDust && v.length()>(boost?.55:.68)){
      this.nextDust=time+(boost?45:110)
      this.juice.dust(root.position,this.yaw,boost)
    }
    this.advise(time,dt)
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
    // Torque builds angular speed, and opposite input actively brakes it.
    // With the stick released the ride rights itself, unless the player
    // turned the help off. Going by where it is
    // about to be, letting go near halfway completes the flip.
    const {spin,spinAxis,delta}=this,q=this.car.pivot.quaternion
    spinAxis.copy(spin)
    if(!roll && !flip && this.play.assist){
      const s=Math.hypot(q.x,q.y,q.z),w=q.w-.05*(q.x*spin.x+q.y*spin.y+q.z*spin.z),way=w<0?-1:1
      const back=s>1e-4?-way*Math.min(13.5,18*Math.atan2(s,q.w*way))/s:0
      spin.lerp(this.level.set(q.x,q.y,q.z).multiplyScalar(back),1-Math.exp(-14*dt))
    }
    spin.x+=flip*125*dt
    spin.z+=roll*125*dt
    spin.multiplyScalar(Math.exp(-1.5*dt)).clampLength(0,13.5)
    spinAxis.add(spin).multiplyScalar(.5)
    const angle=spinAxis.length()*dt
    if(angle)this.car.pivot.quaternion.multiply(delta.setFromAxisAngle(spinAxis.normalize(),angle))
  }
}
