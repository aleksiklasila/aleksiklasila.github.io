import * as T from 'three'
import {blocks} from './pieces.ts'

// Where players go back to after a knockdown, before they are in again.
export const campRadius=.24
const plain=new T.MeshStandardMaterial({color:0xffffff,roughness:.8,flatShading:true})

function camp(){
  const root=new T.Group(),glow=new T.MeshBasicMaterial(),{box,bake}=blocks()
  const ring=new T.Mesh(new T.TorusGeometry(campRadius-.02,.011,6,36).rotateX(Math.PI/2).translate(0,.012,0),glow)
  // A pole with a pennant, off to the side so that it is never in the way.
  box(0xe4f8ff,0,.17,0,.012,.34,.012)
  box(0xffffff,0,.01,0,.07,.02,.07)
  const pole=bake(),cloth=new T.Mesh(new T.ConeGeometry(.052,.15,3,1).rotateZ(-Math.PI/2).scale(1,1,.12).translate(.08,.285,0),glow)
  pole.add(cloth)
  pole.position.set(campRadius-.02,0,0)
  root.add(ring,pole)
  root.visible=false
  return {root,glow,cloth}
}
// Fades out toward the top.
function column(){
  const g=new T.CylinderGeometry(campRadius-.02,campRadius-.02,1,28,1,true).translate(0,.5,0),p=g.attributes.position,shade=new Float32Array(p.count*4)
  for(let i=0;i<p.count;i++)shade.set([1,1,1,p.getY(i)>.5?0:.3],4*i)
  g.setAttribute('color',new T.BufferAttribute(shade,4))
  const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide}))
  m.visible=false
  m.renderOrder=2
  return m
}

export class Camps {
  private all=[0,1,2,3].map(camp)
  pieces=this.all.map(c=>c.root)
  // Shows the way home. Only for whoever looks at this phone.
  beacon=column()
  private nextTry=0
  reset(){
    this.nextTry=0
    this.beacon.visible=false
    for(const o of this.pieces)o.visible=false
  }
  // Far from each other, so that nobody comes back into the arms of a rival.
  // find offers a spot that can be reached.
  place(now:number,wanted:number[],keep:{p:T.Vector3,r:number}[],find:()=>T.Vector3|undefined){
    if(now<this.nextTry)return
    const i=wanted.find(i=>!this.pieces[i].visible)
    if(i===undefined)return
    this.nextTry=now+.25
    const flat=(a:T.Vector3,b:T.Vector3)=>Math.hypot(a.x-b.x,a.z-b.z),others=this.pieces.filter(o=>o.visible)
    let best:T.Vector3|undefined,far=-1
    for(let k=0;k<8;k++){
      const p=find()
      if(!p || keep.some(o=>flat(o.p,p)<o.r+campRadius))continue
      const d=others.reduce((n,o)=>Math.min(n,flat(o.position,p)),9)
      if(d>far && d>2*campRadius){far=d;best=p}
    }
    if(!best)return
    this.pieces[i].position.copy(best)
    this.pieces[i].visible=true
  }
  animate(now:number,colors:number[],home?:T.Vector3,color=0xffffff){
    for(const [i,c] of this.all.entries())if(c.root.visible){
      c.glow.color.setHex(colors[i])
      c.cloth.rotation.y=.35*Math.sin(now*3+i)
    }
    const b=this.beacon
    b.visible=!!home
    if(!home)return
    b.position.copy(home)
    b.material.color.setHex(color)
    b.scale.set(1+.06*Math.sin(now*5),.45,1+.06*Math.sin(now*5))
  }
}

// What everybody sees of a player who is on the way back.
export function whiteFlag(size=1){
  const {box,bake}=blocks(),root=new T.Group()
  box(0x9aa7ad,0,.1*size,0,.008,.2*size,.008)
  const cloth=new T.Mesh(new T.BoxGeometry(.11*size,.075*size,.004).translate(.058*size,.16*size,0),plain)
  root.add(bake(),cloth)
  root.visible=false
  return {root,wave(t:number){cloth.rotation.y=.3*Math.sin(t*6)}}
}
