import * as T from 'three'

// Where players go back to after a knockdown, before they are in again.
export const campRadius=.24
function camp(){
  const root=new T.Group(),glow=new T.MeshBasicMaterial()
  const ring=new T.Mesh(new T.TorusGeometry(campRadius-.02,.011,6,36).rotateX(Math.PI/2).translate(0,.012,0),glow)
  root.add(ring)
  root.visible=false
  return {root,glow}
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
    for(const [i,c] of this.all.entries())if(c.root.visible)c.glow.color.setHex(colors[i])
    const b=this.beacon
    b.visible=!!home
    if(!home)return
    b.position.copy(home)
    b.material.color.setHex(color)
    b.scale.set(1+.06*Math.sin(now*5),.45,1+.06*Math.sin(now*5))
  }
}
