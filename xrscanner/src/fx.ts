import * as T from 'three'
import type {Taste} from './taste.ts'

const capacity=240
// Dice of their own, so that what one chooses to see can't change how a game
// goes.
let seed=1
const chance=()=>(seed=seed*16807%2147483647)/2147483647
type Burst={color:number,accent?:number,count?:number,speed?:number,up?:number,size?:number,life?:number,gravity?:number,spread?:number}

// Toy bricks that fly apart, shock rings and soft contact shadows. Purely
// local decoration: every phone derives its own from what happens in the
// round, so nothing here costs network traffic. One draw call each.
export class Effects {
  root=new T.Group()
  // Whether the player wants to see that kind.
  wanted=(_kind:Taste)=>true
  private bits=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),capacity)
  private position=new Float32Array(capacity*3)
  private velocity=new Float32Array(capacity*3)
  private info=new Float32Array(capacity*5) // age, life, size, gravity, spin
  private next=0
  private alive=0
  private rings=Array.from({length:8},()=>{
    const ring=new T.Mesh(new T.RingGeometry(.82,1,40).rotateX(-Math.PI/2),
      new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,depthWrite:false}))
    ring.visible=false
    return {ring,age:0,life:1,size:1}
  })
  private nextRing=0
  private blobs=new T.InstancedMesh(new T.CircleGeometry(1,20).rotateX(-Math.PI/2),shade(),24)
  private matrix=new T.Matrix4()
  private turn=new T.Quaternion()
  private axis=new T.Vector3()
  private at=new T.Vector3()
  private scale=new T.Vector3()
  private color=new T.Color()
  constructor(){
    this.root.name='effects'
    this.bits.frustumCulled=this.blobs.frustumCulled=false
    this.bits.count=this.blobs.count=0
    this.blobs.renderOrder=-.5
    this.root.add(this.bits,this.blobs,...this.rings.map(r=>r.ring))
  }
  // Nothing to draw. The owner can take the group out of the scene.
  get idle(){return !this.alive && !this.blobs.count && this.rings.every(r=>!r.ring.visible)}
  clear(){
    this.info.fill(0)
    this.alive=this.bits.count=this.blobs.count=0
    for(const r of this.rings)r.ring.visible=false
  }
  burst(p:{x:number,y:number,z:number},{color,accent=color,count=14,speed=.9,up=.8,size=.016,life=.6,gravity=3.2,spread=.02}:Burst,kind:Taste='blasts'){
    if(!this.wanted(kind))return
    for(let n=0;n<count;n++){
      const i=this.next,a=chance()*Math.PI*2,r=speed*(.35+.65*chance())
      this.next=(i+1)%capacity
      this.position[3*i]=p.x+spread*Math.cos(a)
      this.position[3*i+1]=p.y+spread*chance()
      this.position[3*i+2]=p.z+spread*Math.sin(a)
      this.velocity[3*i]=r*Math.cos(a)
      this.velocity[3*i+1]=up*(.3+chance())
      this.velocity[3*i+2]=r*Math.sin(a)
      this.info.set([1e-4,life*(.6+.4*chance()),size*(.6+.7*chance()),gravity,6+9*chance()],5*i)
      this.bits.setColorAt(i,this.color.setHex(n%3?color:accent))
    }
    if(this.bits.instanceColor)this.bits.instanceColor.needsUpdate=true
    this.alive=1
  }
  ring(p:{x:number,y:number,z:number},color:number,size=.35,life=.45,kind:Taste='blasts'){
    if(!this.wanted(kind))return
    const r=this.rings[this.nextRing]
    this.nextRing=(this.nextRing+1)%this.rings.length
    r.age=0;r.life=life;r.size=size
    r.ring.position.set(p.x,p.y+.015,p.z)
    r.ring.material.color.setHex(color)
    r.ring.visible=true
  }
  // Without a shadow a ride seems to float over the camera image.
  shadows(spots:{x:number,y:number,z:number,size:number}[]){
    const n=Math.min(24,spots.length)
    this.turn.identity()
    for(let i=0;i<n;i++){
      const s=spots[i]
      this.blobs.setMatrixAt(i,this.matrix.compose(this.at.set(s.x,s.y+.004,s.z),this.turn,this.scale.setScalar(s.size)))
    }
    this.blobs.count=n
    this.blobs.instanceMatrix.needsUpdate=true
  }
  update(dt:number){
    for(const r of this.rings)if(r.ring.visible){
      r.age+=dt
      const t=r.age/r.life
      r.ring.visible=t<1
      r.ring.scale.setScalar(r.size*(.25+.75*Math.sqrt(Math.min(1,t))))
      r.ring.material.opacity=.85*(1-t)
    }
    if(!this.alive)return
    const {position:p,velocity:v,info}=this
    let alive=0
    for(let i=0;i<capacity;i++){
      const k=5*i,age=info[k]
      if(!age)continue
      const life=info[k+1],now=age+dt
      if(now>=life){info[k]=0;continue}
      info[k]=now
      v[3*i+1]-=info[k+3]*dt
      const drag=Math.exp(-1.6*dt)
      v[3*i]*=drag;v[3*i+2]*=drag
      for(let j=0;j<3;j++)p[3*i+j]+=v[3*i+j]*dt
      this.turn.setFromAxisAngle(this.axis.set(Math.sin(i),Math.cos(i*1.7),Math.sin(i*2.3)).normalize(),now*info[k+4])
      const size=info[k+2]*(1-(now/life)**3)
      // Pack the visible ones to the front. Their colours follow along.
      if(alive!==i){
        for(let j=0;j<3;j++){p[3*alive+j]=p[3*i+j];v[3*alive+j]=v[3*i+j]}
        for(let j=0;j<5;j++)info[5*alive+j]=info[k+j]
        info[k]=0
        const c=this.bits.instanceColor
        if(c){(c.array as Float32Array).copyWithin(3*alive,3*i,3*i+3);c.needsUpdate=true}
      }
      this.bits.setMatrixAt(alive,this.matrix.compose(this.at.fromArray(p,3*alive),this.turn,this.scale.setScalar(size)))
      alive++
    }
    this.alive=this.bits.count=alive
    this.next=alive%capacity
    if(alive)this.bits.instanceMatrix.needsUpdate=true
  }
}
// Radial falloff without a texture.
export function shade(){
  const material=new T.MeshBasicMaterial({color:0x04080c,transparent:true,depthWrite:false})
  material.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 vSpot;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSpot=position.xz;')
    s.fragmentShader='varying vec2 vSpot;\n'+s.fragmentShader.replace('#include <opaque_fragment>','#include <opaque_fragment>\ngl_FragColor.a=.5*pow(max(0.,1.-dot(vSpot,vSpot)),1.4);')
  }
  return material
}
