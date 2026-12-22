import {Mesh,MeshBasicMaterial,CylinderGeometry,Ray,Vector3} from 'three'
import {terrain} from './terrain.ts'
import type {World} from './ground.ts'

const pull=15,top=2.3,fly=5.5,limit=2.4
export const ropeRange=1.9
const ray=new Ray()

// A hook on an elastic rope. It bites into anything scanned or built and
// reels the ride in, so a tabletop is one shot away from the floor. Each
// phone moves its own ride. Others only need to know where the hook is.
export class Rope {
  phase:'idle'|'throw'|'reel'='idle'
  hook=new Vector3()
  cooldown=0
  private age=0
  private length=0
  private tip=new Vector3()
  get active(){return this.phase!=='idle'}
  // Where the rope ends right now, for drawing.
  get end(){return this.phase==='idle'?undefined:this.phase==='reel'?this.hook:this.tip}
  // Toward the aimed spot, or up ahead when the aim misses.
  shoot(from:Vector3,yaw:number,aim:Vector3|undefined,map:World,cell:number){
    if(this.active || this.cooldown>0)return false
    ray.origin.copy(from).y+=.15
    const tries:Vector3[]=[]
    if(aim)tries.push(new Vector3().subVectors(aim,ray.origin))
    for(const up of [.25,.7,0])tries.push(new Vector3(-Math.sin(yaw),up,-Math.cos(yaw)))
    for(const dir of tries){
      if(dir.lengthSq()<.01)continue
      ray.direction.copy(dir).normalize()
      const hit=terrain(ray,map,cell,ropeRange,0)
      if(!hit || hit.distanceTo(ray.origin)<.16)continue
      this.hook.copy(hit)
      this.tip.copy(ray.origin)
      this.phase='throw'
      this.age=0
      return true
    }
    this.cooldown=.4
    return false
  }
  release(){
    if(this.active)this.cooldown=.7
    this.phase='idle'
  }
  // Pulls on the horizontal velocity and returns the vertical speed. lift
  // tells that the ride has to leave the ground.
  update(dt:number,from:Vector3,velocity:Vector3,vertical:number){
    this.cooldown=Math.max(0,this.cooldown-dt)
    if(!this.active)return
    this.age+=dt
    const x=this.hook.x-from.x,y=this.hook.y-from.y-.1,z=this.hook.z-from.z,d=Math.hypot(x,y,z)
    if(this.phase==='throw'){
      const left=this.tip.distanceTo(this.hook)
      this.tip.lerp(this.hook,Math.min(1,fly*dt/(left||1)))
      if(left>fly*dt)return
      this.phase='reel'
      this.length=d
      return {vertical:Math.max(vertical,.9)}
    }
    // Arrived, or snagged below an edge. A last tug clears the lip.
    if(d<.2 || this.age>limit){
      const flat=Math.hypot(x,z)||1
      this.release()
      velocity.x+=.45*x/flat;velocity.z+=.45*z/flat
      return {vertical:this.hook.y>from.y-.05?Math.max(vertical,2.1):vertical}
    }
    const force=pull*dt*(d<this.length?1:1.6)
    this.length=Math.min(this.length,d)
    velocity.x+=force*x/d;velocity.z+=force*z/d
    let v=vertical+(force*y/d)+(y>0?9.81*dt*.85:0)
    const speed=Math.hypot(velocity.x,v,velocity.z)
    if(speed>top){velocity.multiplyScalar(top/speed);v*=top/speed}
    return {vertical:v}
  }
}

export function ropeLine(){
  const line=new Mesh(new CylinderGeometry(.004,.004,1,5).rotateX(Math.PI/2),new MeshBasicMaterial({color:0xffe9ad}))
  const claw=new Mesh(new CylinderGeometry(.017,.004,.03,6).rotateX(Math.PI/2),new MeshBasicMaterial({color:0xff9a3d}))
  line.add(claw)
  line.visible=false
  return line
}
const a=new Vector3(),b=new Vector3(),forward=new Vector3(0,0,1)
export function stretch(line:Mesh,from:Vector3|undefined,to:Vector3|undefined){
  line.visible=!!from && !!to
  if(!from || !to)return
  a.copy(from).y+=.13
  b.copy(to)
  const d=Math.max(.01,a.distanceTo(b))
  line.position.lerpVectors(a,b,.5)
  line.scale.z=d
  line.quaternion.setFromUnitVectors(forward,b.sub(a).divideScalar(d))
  const claw=line.children[0]
  claw.position.z=.5
  claw.scale.z=1/d
}
