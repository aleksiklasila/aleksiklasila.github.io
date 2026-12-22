import * as T from 'three'
import {blocks} from './pieces.ts'

// What a phone shows only to whoever holds it.

const glow=(color:number,opacity=1)=>new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide})
// Where the helicopter puts a ride down: a landing pad with lights in the
// color of the player, and a ring that closes in as it comes down.
export class LandingPad {
  root=new T.Group()
  private paint=glow(0xffffff,.95)
  private outer=new T.Mesh(new T.RingGeometry(.975,1,48).rotateX(-Math.PI/2),glow(0xffffff,.6))
  private lamps:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>[]
  private at=new T.Vector3()
  constructor(){
    const {tube,bake}=blocks(),flat=(g:T.BufferGeometry,y=.013)=>new T.Mesh(g.rotateX(-Math.PI/2).translate(0,y,0),this.paint)
    tube(0x2a333d,0,.005,0,.2,.01,.196,36)
    const bar=(x:number,w:number,h:number)=>new T.PlaneGeometry(w,h).translate(x,0,0)
    this.lamps=[0,1,2,3].map(i=>{
      const m=new T.Mesh(new T.CylinderGeometry(.009,.012,.014,10),glow(0xffffff))
      m.position.set(.182*Math.sin(i*Math.PI/2+Math.PI/4),.017,.182*Math.cos(i*Math.PI/2+Math.PI/4))
      return m
    })
    this.outer.position.y=.012
    this.root.add(bake(),flat(new T.RingGeometry(.15,.164,40)),flat(bar(-.045,.024,.15)),flat(bar(.045,.024,.15)),flat(bar(0,.07,.024)),this.outer,...this.lamps)
    this.root.visible=false
  }
  hide(){this.root.visible=false}
  // left in seconds until touchdown. fixed once it can't be moved any more.
  show(p:T.Vector3,color:number,left:number,fixed:boolean,yaw:number,dt:number,t:number){
    if(!this.root.visible || this.at.distanceTo(p)>2.5)this.at.copy(p)
    this.root.visible=true
    // It slides over rather than jumping from spot to spot.
    this.at.lerp(p,1-Math.exp(-14*dt))
    this.root.position.copy(this.at)
    this.root.rotation.y=yaw
    this.paint.color.setHex(color)
    this.outer.material.color.setHex(color)
    this.outer.scale.setScalar(.2+.08*Math.min(5,left))
    this.outer.material.opacity=fixed?.9:.45
    for(const [i,m] of this.lamps.entries()){m.material.color.setHex(color);m.material.opacity=Math.sin(t*(fixed?14:7)+i*Math.PI/2)>0?1:.25}
  }
}

// A faint line from the barrel to what the next shot would run into. It only
// tells, it doesn't help to turn.
export class Sight {
  root=new T.Group()
  private line:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>
  private dot=new T.Mesh(new T.CircleGeometry(.011,14),glow(0xffffff,.8))
  private marks=new T.Mesh(new T.BufferGeometry(),glow(0xff5a3d,.85))
  private on=0
  private far=1
  constructor(){
    const g=new T.PlaneGeometry(.007,1).rotateX(-Math.PI/2).translate(0,0,-.5),p=g.attributes.position,shade=new Float32Array(p.count*4)
    // Fades in away from the barrel.
    for(let i=0;i<p.count;i++)shade.set([1,1,1,p.getZ(i)<-.5?1:.12],4*i)
    g.setAttribute('color',new T.BufferAttribute(shade,4))
    this.line=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.4,depthWrite:false,side:T.DoubleSide}))
    // Four short arcs around a target.
    const arcs=[0,1,2,3].map(i=>new T.RingGeometry(.105,.114,6,1,i*Math.PI/2+.45,Math.PI/2-.9)),all:number[]=[]
    for(const a of arcs){const n=a.toNonIndexed().attributes.position;for(let i=0;i<n.count;i++)all.push(n.getX(i),n.getY(i),n.getZ(i))}
    this.marks.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(all),3))
    this.root.add(this.line,this.dot,this.marks)
    this.root.visible=false
  }
  hide(){this.root.visible=false;this.on=0}
  // far: how long until something real stops it. target: who it would hit.
  show(from:T.Vector3,yaw:number,far:number,target:T.Vector3|undefined,eye:T.Vector3,dt:number){
    this.root.visible=true
    const d=target?Math.hypot(target.x-from.x,target.z-from.z):far
    this.far+=(d-this.far)*(1-Math.exp(-dt*22))
    this.on+=((target?1:0)-this.on)*(1-Math.exp(-dt*16))
    const {line,dot,marks}=this
    line.position.copy(from)
    line.rotation.y=yaw
    line.scale.z=Math.max(.05,this.far-.08)
    line.material.opacity=.34+.16*this.on
    line.material.color.setHex(target?0xff8a70:0xffffff)
    dot.visible=!target
    dot.position.set(from.x-Math.sin(yaw)*this.far,from.y,from.z-Math.cos(yaw)*this.far)
    dot.lookAt(eye)
    marks.visible=this.on>.05
    marks.material.opacity=.85*this.on
    if(target)marks.position.copy(target).y+=.13
    marks.scale.setScalar(1.5-.5*this.on)
    marks.lookAt(eye)
  }
}
