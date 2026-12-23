import * as T from 'three'
import type {Point} from './alignment.ts'

type Spot={x:number,y:number,z:number,at:number,gone?:boolean}
const spacing=.05,most=150,tall=.085,behind=.13
// Walls of light behind the bikes. Every phone draws them from the rides it
// sees, so they cost no traffic. Only the host decides who ran into one.
export class Trails {
  root=new T.Group()
  private tracks:Spot[][]=[[],[],[],[]]
  private meshes:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>[]=[]
  private dirty=[false,false,false,false]
  // Grows during a round, so the room fills up.
  reach=2.2
  constructor(colors:number[]){
    for(const color of colors){
      const g=new T.BufferGeometry(),index:number[]=[],shades=new Float32Array(most*9)
      for(let i=0;i<most;i++){
        shades.fill(.28,9*i,9*i+3)
        shades.fill(.75,9*i+3,9*i+6)
        shades.fill(1.7,9*i+6,9*i+9)
        if(i)for(const k of [0,1]){const a=3*i-3+k,b=3*i+k;index.push(a,b,a+1,b,b+1,a+1)}
      }
      g.setAttribute('position',new T.BufferAttribute(new Float32Array(most*9),3).setUsage(T.DynamicDrawUsage))
      g.setAttribute('color',new T.BufferAttribute(shades,3))
      g.setIndex(index)
      g.setDrawRange(0,0)
      const m=new T.Mesh(g,new T.MeshBasicMaterial({color,vertexColors:true,transparent:true,opacity:.82,side:T.DoubleSide}))
      m.frustumCulled=false
      this.meshes.push(m)
      this.root.add(m)
    }
  }
  dress(colors:number[]){for(const [i,m] of this.meshes.entries())m.material.color.setHex(colors[i])}
  clear(id?:number){
    for(let i=0;i<4;i++)if(id===undefined || i===id){this.tracks[i].length=0;this.dirty[i]=true}
    this.draw()
  }
  length(id:number){return this.tracks[id].length*spacing}
  get(id:number){return this.tracks[id]}
  // Extend one wall to the tail of its bike and let the far end fade.
  // gone: it drives on without leaving anything, so there is a way through.
  follow(id:number,p:Point,yaw:number,now:number,gone=false){
    const track=this.tracks[id],x=p.x+behind*Math.sin(yaw),z=p.z+behind*Math.cos(yaw),last=track.at(-1)
    const d=last?Math.hypot(x-last.x,z-last.z):Infinity
    // A gap in the poses or a rescue lift must not draw a line through the room.
    if(d>.45 && last)track.length=0
    if(d>=spacing*.98){
      const n=last && d<=.45?Math.max(1,Math.round(d/spacing)):1
      for(let i=1;i<=n;i++){
        const t=i/n
        track.push(last && d<=.45?{x:last.x+(x-last.x)*t,y:last.y+(p.y-last.y)*t,z:last.z+(z-last.z)*t,at:now,gone}:{x,y:p.y,z,at:now,gone})
      }
      this.dirty[id]=true
    }
    while(track.length && (track.length>Math.min(most-1,this.reach/spacing) || now-track[0].at>16)){track.shift();this.dirty[id]=true}
  }
  // Whose wall lies across the way from a to b, or -1. A hop clears it, and
  // the fresh end of the own wall doesn't count.
  hit(a:Point,b:Point,id:number,low=.06){
    for(let k=0;k<4;k++){
      const t=this.tracks[k],end=t.length-(k===id?Math.ceil(.3/spacing):0)
      for(let i=1;i<end;i++){
        const p=t[i-1],q=t[i]
        if(p.gone || q.gone)continue
        if(Math.abs(p.x-a.x)>.8 || Math.abs(p.z-a.z)>.8)continue
        const rx=b.x-a.x,rz=b.z-a.z,sx=q.x-p.x,sz=q.z-p.z,det=rx*sz-rz*sx
        if(Math.abs(det)<1e-9)continue
        const u=((p.x-a.x)*sz-(p.z-a.z)*sx)/det,v=((p.x-a.x)*rz-(p.z-a.z)*rx)/det
        if(u<0 || u>1 || v<0 || v>1)continue
        const y=a.y+(b.y-a.y)*u
        if(y<p.y+low && y>p.y-tall-.02)return k
      }
    }
    return -1
  }
  // Riding close along any wall gives speed. Zero to one.
  slip(p:Point,yaw:number,id:number){
    const dx=-Math.sin(yaw),dz=-Math.cos(yaw)
    let best=0
    for(let k=0;k<4;k++){
      const t=this.tracks[k],end=t.length-(k===id?14:0)
      for(let i=2;i<end;i+=2){
        const q=t[i],x=q.x-p.x,z=q.z-p.z,d=Math.abs(x*dz-z*dx)
        if(q.gone || d<.03 || d>.17 || Math.abs(x*dx+z*dz)>.1 || Math.abs(q.y-p.y)>.1)continue
        const o=t[i-2],l=Math.hypot(q.x-o.x,q.z-o.z)
        if(l && Math.abs((q.x-o.x)*dx+(q.z-o.z)*dz)/l>.85)best=Math.max(best,1-Math.max(0,d-.07)/.1)
      }
    }
    return best
  }
  draw(){
    for(let id=0;id<4;id++){
      if(!this.dirty[id])continue
      this.dirty[id]=false
      const t=this.tracks[id],g=this.meshes[id].geometry,p=g.attributes.position as T.BufferAttribute,a=p.array as Float32Array
      for(let i=0;i<t.length;i++){
        const {x,y,z,gone}=t[i],h=gone?0:tall*Math.min(1,(i+1)/8)
        a.set([x,y+.004,z,x,y+h*.84,z,x,y+h,z],9*i)
      }
      p.needsUpdate=true
      g.setDrawRange(0,Math.max(0,t.length-1)*12)
    }
  }
}
