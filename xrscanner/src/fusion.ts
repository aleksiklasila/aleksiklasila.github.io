import {Vector3, Frustum, Sphere, Matrix4} from 'three'
import {triTable} from 'three/examples/jsm/objects/MarchingCubes.js'
import {View, validFrame, type Frame} from './frame.ts'

const table=triTable as unknown as Int32Array
const side=8, count=side**3, dx=1,dy=1024,dz=1024**2
const key=(x:number,y:number,z:number)=>x+dy*y+dz*z
const corners=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]]
const edges=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]]
const neighbors=corners.map(([x,y,z])=>key(x,y,z))

class Block {
  x:number; y:number; z:number
  distance=new Float32Array(count)
  weight=new Float32Array(count)
  variance=new Float32Array(count)
  support=new Uint8Array(count)
  misses=new Uint8Array(count)
  triangles=0
  constructor(x:number,y:number,z:number){this.x=x;this.y=y;this.z=z}
}
export interface Patch {
  id:number
  positions:Float32Array
  // Number of views and local residual spread (m) per vertex.
  stats:Float32Array
}
export interface Result {
  state:string
  patches:Patch[]
  views:number
  blocks:number
  triangles:number
  center:number
  predicted?:number
  vetoed?:number
  points?:Float32Array
}
export interface Options {
  cell:number
  maxDepth:number
  robust:boolean
  consistency?:boolean
  maxBlocks?:number
}
const inside=(d:number,far:number)=>d>=.3 && d<=far

// Reject isolated spikes and smooth only continuous regions. Keep unknown
// samples unknown and preserve discontinuities at silhouettes and doorways.
function smooth(depth:Float32Array,w:number,h:number){
  const out=depth.slice()
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const i=y*w+x,d=depth[i]
    if(!d)continue
    const tolerance=Math.max(.035,d*.025)
    let sum=0,n=0
    for(let j=i-w;j<=i+w;j+=w)for(let k=j-1;k<=j+1;k++){
      if(Math.abs(depth[k]-d)<tolerance){sum+=depth[k];n++}
    }
    if(n===9)out[i]=sum/n
    if(n===1)out[i]=0
  }
  return out
}

// A false return behind a tabletop can recur for several frames. Compare
// candidate world points with the last distinct views before integrating
// them OR using them to erase foreground. Keep unmasked history so that a
// genuine disocclusion or a moved object can quickly earn support.
function checkVisibility(view:View,depth:Float32Array,history:View[],far:number,confirmed:Uint8Array){
  if(history.length<2)return 0
  const p=new Vector3(),q=new Vector3()
  const origins=history.map(prev=>view.origin.clone().applyMatrix4(prev.toCamera))
  const w=view.f.width
  let vetoed=0
  for(let i=0;i<depth.length;i++){
    const d=depth[i]
    if(!inside(d,far))continue
    view.point(i%w,Math.floor(i/w),d,p)
    let nearer=0,agree=0,clear=0,repeat=false
    for(let j=0;j<history.length;j++){
      const prev=history[j]
      q.copy(p).applyMatrix4(prev.toCamera)
      if(q.z>=-.3)continue
      const k=prev.pixel(q.x,q.y,q.z)
      if(k<0)continue
      const {depth:a,width:b}=prev.f
      const z=a[k]
      if(!inside(z,far))continue
      const tol=Math.max(.04,.03*z)
      const error=z+q.z
      if(error>tol){
        // A prior ray passed through the proposed foreground into free space.
        clear++
      }else if(Math.abs(error)<tol){
        if(j===0 && Math.abs(error)<.015)repeat=true
        if(++agree>=2)break
      }else if(error < -tol && k>=b && k<a.length-b && k%b!==0 && k%b!==b-1 &&
        Math.abs(a[k-1]-z)<tol && Math.abs(a[k+1]-z)<tol &&
        Math.abs(a[k-b]-z)<tol && Math.abs(a[k+b]-z)<tol){
        // A sideways step may reveal a leg or the floor around an edge.
        // Require the old foreground to also cover today's line of sight
        // at the estimated occluder plane, not just the far endpoint.
        const o=origins[j]
        const t=(-z-o.z)/(q.z-o.z)
        if(t<=0 || t>=1)continue
        const hit=prev.pixel(o.x+t*(q.x-o.x),o.y+t*(q.y-o.y),-z)
        if(hit>=0 && Math.abs(a[hit]-z)<tol)nearer++
      }
    }
    // Let a precise repeat in the most recent view start accumulating
    // evidence again. Avoid charging the voxel's empty-space penalty twice.
    if(repeat && clear>=2)confirmed[i]=1
    if(agree<2 && (nearer>=2 || (clear>=2 && !repeat))){depth[i]=0;vetoed++}
  }
  return vetoed
}

// ARCore can report complete but rapidly changing depth maps while starting.
// Compare in world coordinates so sideways camera motion is allowed.
function steadyDepth(view:View,prev:View,far:number){
  const {depth,width}=view.f
  const p=new Vector3()
  let valid=0,agree=0
  const stride=Math.max(1,Math.floor(depth.length/800))
  for(let i=0;i<depth.length;i+=stride){
    const d=depth[i]
    if(!inside(d,far))continue
    view.point(i%width,Math.floor(i/width),d,p).applyMatrix4(prev.toCamera)
    if(p.z>=0)continue
    const k=prev.pixel(p.x,p.y,p.z)
    if(k<0)continue
    valid++
    const z=prev.f.depth[k]
    if(inside(z,far) && Math.abs(z+p.z)<Math.max(.06,.04*z))agree++
  }
  return agree>=10 && agree>=valid*.65
}

// With one owner per cell, the positive halo samples connect adjacent blocks.
export class Fusion {
  options:Options
  blocks=new Map<number,Block>()
  views=0
  triangles=0
  previous?:View
  recovering=false
  stable=0
  full=false
  private history:View[]=[]
  private warming=false
  private candidate?:View
  private consistent=0
  private weakAlignment=0
  private fingerprint?:number
  private lastInput?:number
  private lastOrigin?:Vector3
  constructor(options:Options){ this.options=options }
  interrupt(){
    this.history=[]
    this.candidate=undefined
    this.consistent=this.weakAlignment=0
    this.stable=0
    this.recovering=this.views>=2
  }
  // Predict center depth from the old map BEFORE integrating this observation.
  // A sign transition between supported samples brackets the visible surface.
  private predict(view:View){
    const {cell,maxDepth}=this.options
    const p=new Vector3()
    const ray=new Vector3(0,0,-1).applyMatrix4(view.invProjection)
    ray.multiplyScalar(-1/ray.z).applyMatrix4(view.toWorld).sub(view.origin)
    let last=0
    for(let t=.3;t<maxDepth;t+=cell*.5){
      p.copy(ray).multiplyScalar(t).add(view.origin).multiplyScalar(1/cell).round()
      const {x,y,z}=p
      const b=this.blocks.get(key(x>>3,y>>3,z>>3))
      const i=(x&7)+8*(y&7)+64*(z&7)
      if(!b || b.support[i]<2){last=0;continue}
      const d=b.distance[i]
      if(last>0 && d<=0)return t-cell*.5*(-d)/(last-d)
      last=d
    }
  }
  private checkAlignment(view:View){
    const {cell}=this.options
    const {depth,width,height}=view.f
    const p=new Vector3()
    let overlap=0, agree=0
    const normals:Vector3[]=[]
    // Test against near-surface samples retained in the existing map.
    for(const b of this.blocks.values()){
      for(let i=0;i<count;i+=this.recovering?5:13){
        if(b.support[i]<2 || Math.abs(b.distance[i])>cell*.65)continue
        const x=i%8,y=(i>>3)%8,z=i>>6
        p.set(8*b.x+x,8*b.y+y,8*b.z+z).multiplyScalar(cell).applyMatrix4(view.toCamera)
        if(p.z>-.3) continue
        const idx=view.pixel(p.x,p.y,p.z)
        const d=depth[idx]
        if(idx<0 || idx>=width*height || !inside(d,this.options.maxDepth))continue
        const diff=d+p.z
        // New foreground occludes the map. It cannot verify alignment.
        if(diff<-.18)continue
        overlap++
        if(Math.abs(diff)>Math.max(2.5*cell,.025*d))continue
        agree++
        if(this.recovering){
          const u=idx%width,v=Math.floor(idx/width)
          if(u<2 || v<2 || u>=width-2 || v>=height-2)continue
          const left=depth[idx-2],right=depth[idx+2],up=depth[idx-2*width],down=depth[idx+2*width]
          if([left,right,up,down].some(a=>!a||Math.abs(a-d)>.2*d))continue
          const U=view.point(u+2,v,right).sub(view.point(u-2,v,left))
          const V=view.point(u,v+2,down).sub(view.point(u,v-2,up))
          normals.push(U.cross(V).normalize())
        }
      }
    }
    const ratio=agree/Math.max(1,overlap)
    if(!this.recovering){
      if(this.weakAlignment>=3)return overlap>=45 && ratio>.23
      return overlap<45 || ratio>.23
    }
    // Require support along three directions before resuming after tracking loss.
    if(agree<22 || ratio<.65 || normals.length<12) return false
    // Cluster by normal direction so a single noisy edge cannot establish a corner.
    const groups:{axis:Vector3,n:number}[]=[]
    for(const n of normals){
      const group=groups.find(g=>Math.abs(g.axis.dot(n))>.94)
      if(group)group.n++
      else groups.push({axis:n,n:1})
    }
    const strong=groups.filter(g=>g.n>=4).sort((a,b)=>b.n-a.n)
    if(strong.length<3)return false
    const n=strong[0].axis
    return strong.some(g=>{
      const axis=n.clone().cross(g.axis)
      return strong.some(h=>Math.abs(h.axis.dot(axis))>.72)
    })
  }

  update(f:Frame):Result {
    const patches:Patch[]=[]
    let center=0
    const result=(state:string):Result=>({state,center,patches,views:this.views,blocks:this.blocks.size,triangles:this.triangles})
    if(this.full)return result('limit')
    if(!validFrame(f))return result('invalid')
    const view=new View(f)
    center=view.center()
    const {height:h,width:w}=f
    const {cell,maxDepth,robust,maxBlocks=4800}=this.options
    const multi=robust && this.options.consistency!==false
    // Narrow the fusion band on coarse grids, but preserve the full 2.5
    // cells on fine grids where thin structures have little support.
    const size=cell*side
    const band=multi?Math.min(cell*2.5,Math.max(cell*2,.04)):cell*2.5
    if(f.interrupted)this.interrupt()
    const last=this.previous
    const motion=last?view.origin.distanceTo(last.origin):0
    // Holding still is not a tracking interruption. lastInput advances even if
    // the depth image is repeated and therefore cannot add support.
    // A series of withheld observations can span a long sweep. Detect pose
    // jumps between inputs, independent of the last accepted mesh update.
    if(last && !this.recovering && (this.lastOrigin && view.origin.distanceTo(this.lastOrigin)>.45 ||
        this.lastInput!==undefined && f.time-this.lastInput>1800))this.interrupt()
    this.lastOrigin=view.origin
    this.lastInput=f.time
    let hash=2166136261, valid=0
    for(let i=0;i<f.depth.length;i+=3){
      if(inside(f.depth[i],maxDepth))valid++
      hash=Math.imul(hash^Math.round(f.depth[i]*1000),16777619)
    }
    if(valid<10){
      if(!this.views){
        this.warming=true
        this.candidate=undefined
        this.consistent=0
      }
      return result('waiting')
    }
    if(this.warming){
      this.consistent=this.candidate && steadyDepth(view,this.candidate,maxDepth)?this.consistent+1:0
      this.candidate=view
      if(this.consistent<3)return result('stabilizing')
      this.warming=false
      this.candidate=undefined
    }
    if(this.fingerprint===hash || (last && motion<.024 && !this.recovering))return result(this.recovering?'lost':'move')
    if(this.views>=2 && (this.recovering || this.weakAlignment || this.views%3===0 || motion>.12)){
      if(!this.checkAlignment(view)){
        // A single bad depth estimate is not a pose reset. Withhold it,
        // then check the next moving frame against the unchanged map.
        this.stable=0
        if(!this.recovering && ++this.weakAlignment<3)return result('unstable')
        return result('lost')
      }
      // Continuous poses with inconsistent depth need two renewed map
      // matches. Only genuine tracking interruptions require a corner.
      if((this.recovering || this.weakAlignment>=3) && ++this.stable<(this.recovering?3:2)){
        this.fingerprint=hash
        return result('lost')
      }
    }
    this.weakAlignment=this.stable=0
    this.recovering=false
    this.fingerprint=hash
    this.previous=view
    const predicted=this.predict(view)
    const depth=robust?smooth(f.depth,w,h):f.depth

    let vetoed=0
    const confirmed=multi?new Uint8Array(depth.length):undefined
    if(confirmed){
      vetoed=checkVisibility(view,depth,this.history,maxDepth,confirmed)
      this.history.unshift(view)
      if(this.history.length>4)this.history.pop()
    }

    // Allocate only blocks touching the observed surface band. Reproject older
    // blocks separately so points far in front of today's surface can disappear.
    const p=new Vector3(), points:number[]=[]
    const active=new Set<number>()
    const add=(x:number,y:number,z:number)=>{
      if(Math.max(Math.abs(x),Math.abs(y),Math.abs(z))>=510)return
      const id=key(x,y,z)
      if(!this.blocks.has(id)){
        if(this.blocks.size>=maxBlocks){this.full=true;return}
        this.blocks.set(id,new Block(x,y,z))
      }
      active.add(id)
    }
    const stride=Math.max(1,Math.floor(Math.sqrt(w*h/16000)))
    for(let j=0;j<h;j+=stride)for(let i=0;i<w;i+=stride){
      const d=depth[j*w+i]
      const raw=f.depth[j*w+i]
      if(!inside(raw,maxDepth))continue
      view.point(i,j,raw,p)
      points.push(p.x,p.y,p.z)
      if(!inside(d,maxDepth))continue
      if(d!==raw)view.point(i,j,d,p)
      const x=Math.floor(p.x/size),y=Math.floor(p.y/size),z=Math.floor(p.z/size)
      add(x,y,z)
      const margin=cell*1.1
      if(p.x-x*size<margin)add(x-1,y,z)
      if((x+1)*size-p.x<margin)add(x+1,y,z)
      if(p.y-y*size<margin)add(x,y-1,z)
      if((y+1)*size-p.y<margin)add(x,y+1,z)
      if(p.z-z*size<margin)add(x,y,z-1)
      if((z+1)*size-p.z<margin)add(x,y,z+1)
    }
    if(this.full)return result('limit')
    const dirty=new Set<number>()
    const frustum=new Frustum().setFromProjectionMatrix(new Matrix4().fromArray(f.projection).multiply(view.toCamera))
    const sphere=new Sphere(new Vector3(),size*.9)
    const m=view.toCamera.elements
    for(const [id,b] of this.blocks){
      const old=!active.has(id)
      if(old){
        if(!robust)continue
        sphere.center.set(b.x+.5,b.y+.5,b.z+.5).multiplyScalar(size)
        if(!frustum.intersectsSphere(sphere))continue
      }
      let changed=false
      for(let i=0;i<count;i++){
        const s=b.support[i]
        if(old && !s)continue
        const X=b.x*size+(i&7)*cell,Y=b.y*size+((i>>3)&7)*cell,Z=b.z*size+(i>>6)*cell
        const z=m[2]*X+m[6]*Y+m[10]*Z+m[14]
        if(z>-.25 || -z>maxDepth+band)continue
        const x=m[0]*X+m[4]*Y+m[8]*Z+m[12],y=m[1]*X+m[5]*Y+m[9]*Z+m[13]
        const idx=view.pixel(x,y,z)
        if(idx<0)continue
        const d=depth[idx]
        if(!inside(d,maxDepth))continue
        const residual=d+z
        if(residual < -band)continue
        if(residual>band && (!robust || (!s && !multi)))continue
        const threshold=Math.max(.06,d*.04)
        const edge=idx<w || idx>=w*(h-1) || idx%w===0 || idx%w===w-1 ||
          Math.abs(depth[idx-1]-d)>threshold || Math.abs(depth[idx+1]-d)>threshold ||
          Math.abs(depth[idx-w]-d)>threshold || Math.abs(depth[idx+w]-d)>threshold
        // Extend only the camera-facing side of the band on continuous
        // patches. A weak, capped positive sample can close a gap without
        // adding negative evidence behind thin objects or across edges.
        if(residual>band && (!multi || edge || residual>band*1.5)){
          // Remember repeated clear lines of sight even before a surface
          // forms. Only active blocks are visited for unsupported samples.
          if(!s){
            if(!edge && residual>.08)b.misses[i]=Math.min(3,b.misses[i]+1)
            continue
          }
          const required=multi?Math.min(12,Math.max(3,.8*s)):3
          const margin=threshold*(multi?.25:.5)
          if(!edge && residual>band+margin && ++b.misses[i]>=required){
            b.support[i]=0; b.weight[i]=0; b.variance[i]=0; b.distance[i]=0; changed=true
          }
          continue
        }
        // A new return in previously empty space needs one extra view.
        // Consume the prior so a real surface can still establish itself.
        if(multi && !s && b.misses[i]>=3 && !confirmed?.[idx]){b.misses[i]=0;continue}
        const delta=Math.min(residual,band)-b.distance[i]
        const reliability=residual>band ? .15 :
          robust ? (edge?.28:1)/(1+.18*d*d)/(1+(s?Math.abs(delta)/band:0)) : 1
        const weight=b.weight[i]+reliability
        const alpha=reliability/weight
        b.distance[i]+=alpha*delta
        b.variance[i]=(1-alpha)*(b.variance[i]+alpha*delta*delta)
        b.weight[i]=Math.min(8,weight)
        b.misses[i]=0
        b.support[i]=Math.min(255,s+1)
        if(s>=1)changed=true
      }
      if(changed)for(const off of neighbors)dirty.add(id-off)
    }
    this.views++
    for(const id of dirty){
      const b=this.blocks.get(id)
      if(!b)continue
      const patch=this.mesh(id,b)
      const n=patch.positions.length/9
      if(n || b.triangles)patches.push(patch)
      this.triangles+=n-b.triangles
      b.triangles=n
    }
    if(this.triangles>400000)this.full=true
    const output=result(this.full?'limit':'ok')
    output.predicted=predicted
    output.vetoed=vetoed
    output.points=new Float32Array(points)
    return output
  }

  private mesh(id:number,b:Block):Patch {
    const cell=this.options.cell
    const blocks=neighbors.map(o=>this.blocks.get(id+o))
    const positions:number[]=[],stats:number[]=[]
    const dist=new Float32Array(8),spread=new Float32Array(8),support=new Uint8Array(8)
    for(let i=0;i<count;i++){
      if(b.support[i]<2)continue
      const x=i&7,y=(i>>3)&7,z=i>>6
      let code=0
      for(let c=0;c<8;c++){
        const X=x+corners[c][0],Y=y+corners[c][1],Z=z+corners[c][2]
        // Neighbor order follows the cube corner order, not binary xyz order.
        const nx=X>>3,ny=Y>>3,nz=Z>>3
        const adj=blocks[(nx^ny)+2*ny+4*nz]
        const k=(X&7)+8*(Y&7)+64*(Z&7)
        if(!adj || adj.support[k]<2){code=0;break}
        dist[c]=adj.distance[k]; support[c]=adj.support[k];spread[c]=adj.variance[k]
        if(dist[c]<0)code|=1<<c
      }
      if(!code || code===255)continue
      for(let t=16*code;table[t]!==-1;t++){
        const [u,v]=edges[table[t]]
        const a=dist[u]/(dist[u]-dist[v])
        const from=corners[u],to=corners[v]
        positions.push((b.x*8+x+from[0]+a*(to[0]-from[0]))*cell,
          (b.y*8+y+from[1]+a*(to[1]-from[1]))*cell,(b.z*8+z+from[2]+a*(to[2]-from[2]))*cell)
        stats.push(Math.min(support[u],support[v]),Math.sqrt(spread[u]*(1-a)+spread[v]*a))
      }
    }
    return {id,positions:new Float32Array(positions),stats:new Float32Array(stats)}
  }
}
