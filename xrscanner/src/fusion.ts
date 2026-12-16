import {Vector3, Frustum, Sphere, Matrix4} from 'three'
import {triTable} from 'three/examples/jsm/objects/MarchingCubes.js'
import {View, validFrame, type Frame} from './frame.ts'
import {filterForeground} from './sections.ts'
import {constrainSurfaces,estimateSurfaces,type Surface} from './surfaces.ts'
import {detectDetail,detailMesh} from './detail.ts'
import {learnAppearance} from './appearance.ts'
import {closeRange,textureHeight,type Reference} from './reference.ts'

const table=triTable as unknown as Int32Array
const side=8, count=side**3, dx=1,dy=1024,dz=1024**2
const key=(x:number,y:number,z:number)=>x+dy*y+dz*z
const corners=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]]
const edges=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]]
const neighbors=corners.map(([x,y,z])=>key(x,y,z))
// Each Marching Cubes triangle uses both endpoints of three grid edges.
// Store their union at the first table entry of each triangle.
const triangleCorners=new Uint8Array(table.length)
for(let start=0;start<table.length;start+=16){
  for(let t=start;table[t]!==-1;t+=3)for(let j=t;j<t+3;j++){
    const [a,b]=edges[table[j]]
    triangleCorners[t]|=(1<<a)|(1<<b)
  }
}
// For one unknown corner either lookup sign is possible. Prefer the
// triangulation with more faces wholly on measured edges. Never interpolate
// through that corner, regardless of which case won.
const partialCase=new Uint8Array(256*8)
for(let c=0;c<8;c++)for(let code=0;code<256;code++){
  const mask=1<<c
  const faces=(k:number)=>{
    let n=0
    for(let t=16*k;table[t]!==-1;t+=3)if(!(triangleCorners[t]&mask))n++
    return n
  }
  partialCase[c*256+code]=faces(code)>faces(code|mask)?code:code|mask
}

// Each block owns the cells whose low corner it stores. Only changes on
// a low face, edge or corner can affect a neighboring block's triangles.
const affected=new Uint8Array(count)
const owner=new Uint8Array(count*8),sample=new Uint16Array(count*8)
for(let i=0;i<count;i++){
  const x=i&7,y=(i>>3)&7,z=i>>6
  for(let c=0;c<8;c++){
    const [u,v,w]=corners[c]
    if((!u || x===0) && (!v || y===0) && (!w || z===0))affected[i]|=1<<c
    const X=x+u,Y=y+v,Z=z+w
    owner[i*8+c]=corners.findIndex(([a,b,d])=>a===(X>>3) && b===(Y>>3) && d===(Z>>3))
    sample[i*8+c]=(X&7)+8*(Y&7)+64*(Z&7)
  }
}

// A depth edge can give wildly different background estimates from
// successive views. Even rejected estimates can agree on free space.
// The low byte counts contradictions. The high byte records viewing
// directions with three positive and three negative world-axis bits.
function opposed(evidence:number){
  const sides=evidence>>>8
  return (evidence&255)>=10 && (sides&(sides>>>3))!==0
}

class Block {
  x:number; y:number; z:number
  distance=new Float32Array(count)
  weight=new Float32Array(count)
  variance=new Float32Array(count)
  support=new Uint8Array(count)
  misses=new Uint8Array(count)
  private free?:Uint16Array
  triangles=0
  constructor(x:number,y:number,z:number){this.x=x;this.y=y;this.z=z}
  disputed(i:number){
    return this.free!==undefined && opposed(this.free[i])
  }
  observeFree(i:number,x:number,y:number,z:number){
    const free=this.free??=new Uint16Array(count)
    const old=free[i]
    // The opposing cones are separated by at least 97 degrees.
    // Multiple returns along one direction cannot trigger this test.
    const limit=.75*Math.sqrt(x*x+y*y+z*z)
    const side=(x>limit?1:x< -limit?8:0) | (y>limit?2:y< -limit?16:0) | (z>limit?4:z< -limit?32:0)
    const sides=(old>>>8)|side
    const next=(sides<<8)|Math.min(15,(old&255)+1)
    free[i]=next
    return opposed(next) && !opposed(old)?affected[i]:0
  }
  observeSurface(i:number){
    if(!this.free || !this.free[i])return
    const evidence=this.free[i]
    this.free[i]=(evidence&255)<=1?0:evidence-1
  }
  miss(i:number,clearance:number,multi:boolean){
    // Depth blending at a narrow object can cause modest overshoots.
    // Give established surfaces more chances to recover in that case.
    const s=this.support[i]
    const stable=s>=6 && this.variance[i]<.015**2
    const required=!multi?3:clearance>=.5?Math.min(12,Math.max(3,.8*s)):
      stable?Math.min(36,3*s):Math.min(24,Math.max(3,2*s))
    if(++this.misses[i]<required)return 0
    if(this.free)this.free[i]=0
    this.support[i]=0; this.weight[i]=0; this.variance[i]=0; this.distance[i]=0
    return affected[i]
  }
}
export interface Patch {
  id:number
  positions:Float32Array
  // Supporting views and local residual spread (m), or -1 for silhouette estimates.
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
  planes?:Surface[]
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

// Depth smoothing can put a return between a rail and the background.
// Check opposite sides of the pixel along the same axis. A thin rail
// with background on both sides is a local minimum, not a transition.
function mixedDepth(a:Float32Array,i:number,w:number,d:number){
  if(i<2*w || i>=a.length-2*w || i%w<2 || i%w>=w-2)return false
  const tol=Math.max(.015,.02*d)
  return straddles(a[i-2],a[i+2],d,tol) || straddles(a[i-2*w],a[i+2*w],d,tol)
}

function straddles(a:number,b:number,d:number,tol:number){
  return a>0 && b>0 && Number.isFinite(a) && Number.isFinite(b) &&
    Math.min(a,b)<d-tol && Math.max(a,b)>d+tol
}

function nearestDepth(a:Float32Array,i:number,w:number,far:number){
  if(i<w || i>=a.length-w || i%w===0 || i%w===w-1)return 0
  let nearest=far
  for(let j=i-w;j<=i+w;j+=w)for(let k=j-1;k<=j+1;k++){
    if(!inside(a[k],far))return 0
    nearest=Math.min(nearest,a[k])
  }
  return nearest
}

function matchesBackground(d:number,z:number,far:number){
  return inside(d,far) && Math.abs(d-z)<.015 ? 1 : 0
}

// Keep unmasked history so that a genuine disocclusion or a moved object
// can quickly earn support, even if its first observations were disputed.
function checkVisibility(view:View,depth:Float32Array,history:View[],far:number,confirmed:Uint8Array,clearTo:Float32Array){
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
      }else if(error < -tol && k>=b && k<a.length-b && k%b!==0 && k%b!==b-1){
        // A reprojected background point can land one pixel inside a
        // silhouette. Two close neighbors count as one supporting view.
        const matches=matchesBackground(a[k-1],-q.z,far)+matchesBackground(a[k+1],-q.z,far)
          + matchesBackground(a[k-b],-q.z,far)+matchesBackground(a[k+b],-q.z,far)
        if(matches>=2){
          if(++agree>=2)break
          continue
        }
        if(!(Math.abs(a[k-1]-z)<tol && Math.abs(a[k+1]-z)<tol &&
          Math.abs(a[k-b]-z)<tol && Math.abs(a[k+b]-z)<tol))continue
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
    // History is newest first. If a contradiction arrives before two
    // matches, withhold mixed returns even when older views agree. A
    // slope alone cannot veto a new wall, floor or other slanted plane.
    const disputed=(nearer>0 || clear>0) && (agree===0 || mixedDepth(view.f.depth,i,w,d))
    // Let a precise repeat in the most recent view start accumulating
    // evidence again. Avoid charging the voxel's empty-space penalty twice.
    if(repeat && clear>=2)confirmed[i]=1
    if(disputed || (agree<2 && (nearer>=2 || (clear>=2 && !repeat)))){
      // The background depth may be uncertain even when all nine rays
      // pass well behind an old foreground. Keep only a free-space bound.
      clearTo[i]=nearestDepth(view.f.depth,i,w,far)
      depth[i]=0
      vetoed++
    }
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
  // Up to five triangles per cell. Reuse this workspace and copy only
  // the populated range into each independently transferable patch.
  private positions=new Float32Array(count*5*3*3)
  private stats=new Float32Array(count*5*3*2)
  private references:View[]
  private frames:Frame[]
  private live:boolean
  private interval=1
  private collected=0
  private photos:Reference[]
  constructor(options:Options,references:Frame[]=[],live=false,photos:Reference[]=[]){
    const multi=options.robust && options.consistency!==false
    this.live=live && multi
    this.frames=multi?references:[]
    if(!multi)references=[]
    const planes=options.planes??(references.length?estimateSurfaces(references,options.maxDepth):undefined)
    if(multi && photos.length>=10 && !options.planes){
      for(const plane of planes??[]){
        if(plane.normal[1]!==-1 || plane.tolerance>=.08)continue
        const height=textureHeight(photos,-plane.offset)
        if(height!==undefined)plane.offset=-height
      }
    }
    this.photos=photos
    this.options={...options,planes}
    this.references=references.map(f=>constrainSurfaces(new View(f),planes??[],options.maxDepth))
  }
  interrupt(){
    if(this.live){
      this.frames=[]
      this.collected=0
      this.interval=1
      this.options.planes=undefined
    }
    this.history=[]
    this.candidate=undefined
    this.consistent=this.weakAlignment=0
    this.stable=0
    this.recovering=this.views>=2
  }
  private observe(frame:Frame){
    if(this.collected++%this.interval)return
    if(this.frames.length && this.frames[0].depth.length!==frame.depth.length){
      this.frames=[]
      this.interval=1
    }
    if(this.frames.length>=32 || (this.frames.length+1)*frame.depth.byteLength>8*1024**2){
      this.frames=this.frames.filter((_,i)=>i%2===0)
      this.interval*=2
    }
    this.frames.push(frame)
    if(this.frames.length===8 || this.frames.length===24 || this.frames.length===32)
      this.options.planes=estimateSurfaces(this.frames,this.options.maxDepth)
  }
  refine(photos:Reference[]=this.photos){
    if(this.full || this.views<8 || !closeRange(this.frames))return
    const refs=photos.length>=10?photos:this.frames
    const planes=this.live?estimateSurfaces(this.frames,this.options.maxDepth):this.options.planes
    const detail=detectDetail(refs,planes??[],this.options.cell)
    if(!detail)return
    const mesh=detailMesh(detail)
    if(!mesh)return
    const appearance=refs===photos?learnAppearance(photos,mesh):undefined
    if(appearance){
      const refined=detectDetail(appearance.frames,planes??[],this.options.cell)
      // Require the same detection, a stable topology and better photo
      // agreement. A failed refinement cannot remove the original mesh.
      if(refined && refined.x===detail.x && refined.z===detail.z && refined.floor===detail.floor &&
          refined.step===detail.step){
        const next=detailMesh(refined)
        if(next && next.euler===mesh.euler && appearance.improves(next))
          return {mesh:next,step:detail.step,photos:photos.length,
            appearance:appearance.modelViews?'hybrid':'local',modelViews:appearance.modelViews}
      }
    }
    return {mesh,step:detail.step,photos:refs===photos?photos.length:0,appearance:'initial'}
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
      if(!b || b.support[i]<2 || b.disputed(i)){last=0;continue}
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
        if(b.support[i]<2 || Math.abs(b.distance[i])>cell*.65 || b.disputed(i))continue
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
    const original=f,rawDepth=f.depth
    let view=new View(f)
    center=view.center()
    const {height:h,width:w}=f
    const {cell,maxDepth,robust,maxBlocks=4800}=this.options
    const multi=robust && this.options.consistency!==false
    let rejected=0
    let labels:Uint8Array|undefined
    const planes=this.options.planes
    if(multi && planes?.length){
      labels=new Uint8Array(f.depth.length)
      view=constrainSurfaces(view,planes,maxDepth,labels)
      f=view.f
    }
    if(multi && this.references.length>=3){
      const filtered=filterForeground(view,this.references,maxDepth)
      rejected=filtered.rejected
      f={...f,depth:filtered.depth}
      view=new View(f)
    }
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
    if(this.live)this.observe(original)
    this.previous=view
    const predicted=this.predict(view)
    const depth=robust?smooth(f.depth,w,h):f.depth

    let vetoed=0
    const confirmed=multi?new Uint8Array(depth.length):undefined
    const clearTo=multi?new Float32Array(depth.length):undefined
    if(confirmed && clearTo){
      vetoed=checkVisibility(view,depth,this.history,maxDepth,confirmed,clearTo)
      // Always keep two consecutive views to check short-lived errors.
      // Beyond that pair, retain older viewpoints at least 18 cm apart
      // so a slow pass doesn't immediately overwrite the earlier angle.
      const history=this.history
      if(history.length>2 && history[1].origin.distanceTo(history[2].origin)<.18)history.splice(1,1)
      history.unshift(view)
      if(history.length>6)history.pop()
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
      const raw=rawDepth[j*w+i]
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
      let changed=0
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
        if(!inside(d,maxDepth)){
          if(clearTo && s>0){
            const clearance=clearTo[idx]+z
            // A single sweep may see behind a real edge. Keep the
            // signed distances so later support can restore it.
            if(s>=6 && clearance>.5){
              changed|=b.observeFree(i,X-view.origin.x,Y-view.origin.y,Z-view.origin.z)
            }
            if(s<=8 && b.misses[i]>0 && clearance>.75)changed|=b.miss(i,clearance,multi)
          }
          continue
        }
        let residual=d+z
        // A grazing ray can skip the entire axial truncation band in one
        // grid step. Use perpendicular distance only for pixels actually
        // projected onto a plane, within a bounded interval along the ray.
        if(labels && labels[idx] && Math.abs(residual)<4*band){
          const {normal:n,offset}=planes![labels[idx]-1]
          residual=offset-n[0]*X-n[1]*Y-n[2]*Z
        }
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
          // At accepted depth edges require the full filtered neighborhood.
          if(edge && !multi)continue
          const clearance=edge?nearestDepth(depth,idx,w,maxDepth)+z:residual
          const margin=threshold*(multi?.25:.5)
          if(clearance>band+margin)changed|=b.miss(i,clearance,multi)
          continue
        }
        // A new return in previously empty space needs one extra view.
        // Consume the prior so a real surface can still establish itself.
        if(multi && !s && b.misses[i]>=3 && !confirmed?.[idx]){b.misses[i]=0;continue}
        const delta=Math.min(residual,band)-b.distance[i]
        // A clipped positive sample can otherwise eat through a thin
        // surface. Apply the same disagreement penalty across the sign
        // boundary as for in-band observations.
        const reliability=residual>band ? .15/(1+(b.distance[i]<0?delta/band:0)) :
          robust ? (edge?.28:1)/(1+.18*d*d)/(1+(s?Math.abs(delta)/band:0)) : 1
        const weight=b.weight[i]+reliability
        const alpha=reliability/weight
        b.distance[i]+=alpha*delta
        b.variance[i]=(1-alpha)*(b.variance[i]+alpha*delta*delta)
        b.weight[i]=Math.min(8,weight)
        if(s>=6)b.observeSurface(i)
        b.misses[i]=0
        b.support[i]=Math.min(255,s+1)
        if(s>=1)changed|=affected[i]
      }
      if(changed)for(let c=0;c<8;c++)if(changed&(1<<c))dirty.add(id-neighbors[c])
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
    output.vetoed=vetoed+rejected
    output.points=new Float32Array(points)
    return output
  }

  private mesh(id:number,b:Block):Patch {
    const cell=this.options.cell
    const partial=this.options.robust && this.options.consistency!==false
    const fitted=!!this.options.planes?.length
    const single=fitted?3:6
    const ox=b.x*8,oy=b.y*8,oz=b.z*8
    const blocks=neighbors.map(o=>this.blocks.get(id+o))
    const {positions,stats}=this
    let np=0,ns=0
    const dist=new Float32Array(8),spread=new Float32Array(8),support=new Uint8Array(8)
    cells:for(let i=0;i<count;i++){
      const x=i&7,y=(i>>3)&7,z=i>>6
      // An incomplete cell needs at least six strongly observed corners.
      // Skip empty interiors before looking up the remaining blocks.
      if(b.support[i]<2 && (!partial || (x<7 && y<7 && b.support[i+1]<single && b.support[i+8]<single)))continue
      let code=0,missing=0,disputed=0,unknown=0,minimum=255
      for(let c=0;c<8;c++){
        const adj=blocks[owner[i*8+c]]
        const k=sample[i*8+c]
        if(!adj || adj.support[k]<2){
          if(!partial || ++unknown>2 || minimum<(unknown===1?single:6))continue cells
          missing|=1<<c
          continue
        }
        minimum=Math.min(minimum,adj.support[k])
        if(unknown && minimum<(unknown===1?single:6))continue cells
        if(adj.support[k]>=6 && adj.disputed(k))disputed|=1<<c
        dist[c]=adj.distance[k]; support[c]=adj.support[k];spread[c]=adj.variance[k]
        if(dist[c]<0)code|=1<<c
      }
      // Only surface-guided fusion relaxes the single-corner rule. On fine objects
      // this extra coverage can close real gaps.
      if(!code)continue
      if(fitted && unknown===1)code=partialCase[(31-Math.clz32(missing))*256+code]
      else code|=missing
      if(code===255)continue
      for(let t=16*code;table[t]!==-1;t++){
        if(triangleCorners[t]&(missing|disputed)){t+=2;continue}
        const edge=edges[table[t]],u=edge[0],v=edge[1]
        const a=dist[u]/(dist[u]-dist[v])
        const from=corners[u],to=corners[v]
        positions[np++]=(ox+x+from[0]+a*(to[0]-from[0]))*cell
        positions[np++]=(oy+y+from[1]+a*(to[1]-from[1]))*cell
        positions[np++]=(oz+z+from[2]+a*(to[2]-from[2]))*cell
        stats[ns++]=Math.min(support[u],support[v])
        stats[ns++]=Math.sqrt(spread[u]*(1-a)+spread[v]*a)
      }
    }
    return {id,positions:positions.slice(0,np),stats:stats.slice(0,ns)}
  }
}
