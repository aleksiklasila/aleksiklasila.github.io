import * as T from 'three'
import {Nav} from './nav.ts'
import type {World} from './ground.ts'

const most=26,gap=.13
// One sign for everything that says: go here now. Arrows run over the floor
// from the ride to the goal, around whatever stands in between.
export class Way {
  root:T.InstancedMesh<T.BufferGeometry,T.MeshBasicMaterial>
  private nav=new Nav()
  private goal=new T.Vector3(Infinity,0,0)
  private nextLook=0
  private line:T.Vector3[]=[]
  private matrix=new T.Matrix4()
  private at=new T.Vector3()
  private turn=new T.Quaternion()
  private size=new T.Vector3()
  private up=new T.Vector3(0,1,0)
  private shown=0
  constructor(){
    // White with a dark rim, so that it stands out from any floor.
    const arrow=(k:number,y:number,color:number)=>{
      const g=new T.ShapeGeometry(new T.Shape([[0,.034+k],[.034+k,-.012],[.034+k,-.034-k*.6],[0,-.004-k],[-.034-k,-.034-k*.6],[-.034-k,-.012]].map(([a,b])=>new T.Vector2(a,b)))).rotateX(-Math.PI/2).translate(0,y,0)
      const c=new T.Color(color),n=g.attributes.position.count,all=new Float32Array(3*n)
      for(let i=0;i<n;i++)c.toArray(all,3*i)
      return g.setAttribute('color',new T.BufferAttribute(all,3))
    }
    const a=arrow(.009,0,0x10212b),b=arrow(0,.002,0xffffff),g=new T.BufferGeometry()
    for(const k of ['position','color'] as const){
      const p=a.attributes[k].array as Float32Array,q=b.attributes[k].array as Float32Array,all=new Float32Array(p.length+q.length)
      all.set(p);all.set(q,p.length)
      g.setAttribute(k,new T.BufferAttribute(all,3))
    }
    const n=a.attributes.position.count
    g.setIndex([...a.index!.array,...[...b.index!.array].map(i=>i+n)])
    this.root=new T.InstancedMesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide}),most)
    this.root.frustumCulled=this.root.visible=false
    this.root.name='effects'
    this.nav.rest=1.5
  }
  hide(){this.root.visible=false;this.shown=0;this.goal.setX(Infinity)}
  // Both in the frame of the scan.
  show(dt:number,now:number,from:T.Vector3,goal:T.Vector3|undefined,map:World,near=.3){
    if(!goal || Math.hypot(goal.x-from.x,goal.z-from.z)<near){this.shown=Math.max(0,this.shown-4*dt);if(!this.shown)this.root.visible=false;if(!goal)this.goal.setX(Infinity)}
    else this.shown=Math.min(1,this.shown+4*dt)
    if(!goal || !this.shown)return
    if(this.goal.distanceTo(goal)>.2){this.goal.copy(goal);this.nav.begin(goal);this.nextLook=0}
    this.nav.update(dt,map,()=>0)
    if(now>=this.nextLook){
      this.nextLook=now+.12
      const way=this.nav.route(from)
      const p=way.length>1?[from.clone(),...way.slice(1),goal.clone()]:[from.clone(),goal.clone()]
      // Cells make stairs of it.
      for(let k=0;k<4;k++)for(let i=1;i<p.length-1;i++)p[i].add(p[i-1]).add(p[i+1]).multiplyScalar(1/3)
      this.line=p
    }
    const {line,root,at}=this
    line[0].copy(from)
    let n=0,left=.17+(now*.45)%gap,along=0
    for(let i=1;i<line.length && n<most;i++){
      const a=line[i-1],b=line[i],l=a.distanceTo(b),yaw=Math.atan2(a.x-b.x,a.z-b.z)
      while(left<=l && n<most){
        along+=n?gap:left
        at.lerpVectors(a,b,left/l).y+=.016
        // Small where it begins and where it runs out.
        const s=this.shown*Math.min(1,(along-.1)/.15,(most-n)/5)
        root.setMatrixAt(n++,this.matrix.compose(at,this.turn.setFromAxisAngle(this.up,yaw),this.size.setScalar(Math.max(.01,s))))
        left+=gap
      }
      left-=l
    }
    root.count=n
    root.visible=n>0
    root.instanceMatrix.needsUpdate=true
  }
}
// For whoever leads, and whoever has won.
export function crown(){
  const g=new T.CylinderGeometry(.04,.034,.03,10,1,true).toNonIndexed(),p=g.attributes.position
  for(let i=0;i<p.count;i++)if(p.getY(i)>0){const a=Math.atan2(p.getX(i),p.getZ(i));p.setY(i,Math.round(a/(Math.PI/5))%2?.036:.008)}
  g.computeVertexNormals()
  const o=new T.Mesh(g,new T.MeshStandardMaterial({color:0xffc83d,emissive:0x7a4a00,roughness:.35,metalness:.5,flatShading:true,side:T.DoubleSide}))
  o.name='effects'
  o.visible=false
  return o
}
