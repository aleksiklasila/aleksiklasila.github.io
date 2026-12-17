import {Vector3, Frustum, Sphere, Matrix4} from 'three'
import {triTable} from 'three/examples/jsm/objects/MarchingCubes.js'
import {View, validFrame, type Frame} from './frame.ts'
import {filterForeground} from './sections.ts'
import {constrainSurfaces,estimateSurfaces,type Surface} from './surfaces.ts'
import {detectDetail,detailMesh} from './detail.ts'
import {learnAppearance} from './appearance.ts'
import {closeRange,textureHeight,type Reference} from './reference.ts'
import {photoScale} from './scale.ts'
import {photoPoints,correctDepth} from './mvs.ts'
import {Heap,JOB_INTEGRATE,JOB_MESH,meshScratchBytes,BLOCK_BYTES,TABLE_TRI,TABLE_TRICORNERS,TABLE_PARTIAL,TABLE_OWNER,TABLE_SAMPLE,TABLE_AFFECTED,
  TABLE_EDGES,TABLE_CORNERS,TABLE_BYTES} from './kernels.ts'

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

// A voxel block in the kernels' memory (wasm/src/lib.rs integrate and mesh
// update it). The typed views are renewed whenever that memory grows.
class Block {
  x:number; y:number; z:number
  addr:number
  distance!:Float32Array
  weight!:Float32Array
  variance!:Float32Array
  support!:Uint8Array
  misses!:Uint8Array
  free!:Uint16Array
  triangles=0
  private heap:Heap
  private tables:number
  constructor(x:number,y:number,z:number,heap:Heap,tables:number){
    this.x=x;this.y=y;this.z=z;this.heap=heap;this.tables=tables
    this.addr=heap.alloc(BLOCK_BYTES)
    this.bind(heap.buffer)
  }
  bind(buffer:ArrayBuffer){
    const a=this.addr
    this.distance=new Float32Array(buffer,a,count)
    this.weight=new Float32Array(buffer,a+2048,count)
    this.variance=new Float32Array(buffer,a+4096,count)
    this.support=new Uint8Array(buffer,a+6144,count)
    this.misses=new Uint8Array(buffer,a+6656,count)
    this.free=new Uint16Array(buffer,a+7168,count)
  }
  disputed(i:number){
    return opposed(this.free[i])
  }
  // The kernels' evidence rules for one voxel, for tests.
  observeFree(i:number,x:number,y:number,z:number){return this.heap.kernels.voxel_observe_free(this.tables,this.addr,i,x,y,z)}
  observeSurface(i:number){this.heap.kernels.voxel_observe_surface(this.addr,i)}
  miss(i:number,clearance:number,multi:boolean,stable=.015**2){return this.heap.kernels.voxel_miss(this.tables,this.addr,i,clearance,multi?1:0,stable)}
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
  // Threads the kernels run on: 1 without cross-origin isolation.
  threads?:number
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
  maxTriangles?:number
  // Factor for every depth measurement, learned from photos for a whole
  // recording (scale.ts photoScale, a second pass). 1 when absent.
  depthScale?:number
  // World points the photos place in front of the first pass's mesh (SoA,
  // mvs.ts photoPoints, a second pass). Each depth map is corrected with them.
  photoPoints?:Float32Array
}
const inside=(d:number,far:number)=>d>=.3 && d<=far

// Reject isolated spikes and smooth only continuous regions. Keep unknown
// samples unknown and preserve discontinuities at silhouettes and doorways.
// Tolerances here are shares of the depth: motion-stereo error grows with
// distance, and a floor in centimeters would mean a different test at 30 cm
// than at 3 m. Removing the old floors (3.5 and 1.5 cm) was neutral on the
// recordings (explained -0.002, NCC -0.001 summed, 2026-12-17).
function smooth(depth:Float32Array,w:number,h:number){
  const out=depth.slice()
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const i=y*w+x,d=depth[i]
    if(!d)continue
    const tolerance=.025*d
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
  const tol=.02*d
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
  return inside(d,far) && Math.abs(d-z)<.02*z ? 1 : 0
}

// Keep unmasked history so that a genuine disocclusion or a moved object
// can quickly earn support, even if its first observations were disputed.
function checkVisibility(view:View,depth:Float32Array,history:View[],far:number,cell:number,confirmed:Uint8Array,clearTo:Float32Array,planar?:Uint8Array){
  if(history.length<2)return 0
  const p=new Vector3(),q=new Vector3()
  const origins=history.map(prev=>view.origin.clone().applyMatrix4(prev.toCamera))
  const w=view.f.width
  let vetoed=0
  const P=view.points(depth)
  // Motion-stereo depth carries a per-frame scale error: hallway frames
  // read 0.87 to 1.04 of the map, and one pair in ten differs by over 13 %.
  // Compare each older view at the pair's median depth ratio, so that only
  // local contradictions such as a blended silhouette veto a pixel.
  const ratios=history.map(prev=>relativeScale(P,depth,prev,far))
  for(let i=0;i<depth.length;i++){
    const d=depth[i]
    if(!inside(d,far))continue
    p.set(P[3*i],P[3*i+1],P[3*i+2])
    let nearer=0,agree=0,clear=0,repeat=false
    for(let j=0;j<history.length;j++){
      const prev=history[j]
      q.copy(p).applyMatrix4(prev.toCamera)
      if(q.z>=-.3)continue
      q.multiplyScalar(ratios[j])
      const k=prev.pixel(q.x,q.y,q.z)
      if(k<0)continue
      const {depth:a,width:b}=prev.f
      const z=a[k]
      if(!inside(z,far))continue
      // Agreement within 3 % of the depth, and never below two cells: the
      // map cannot place a surface closer than its own grid.
      const tol=Math.max(2*cell,.03*z)
      const error=z+q.z
      if(error>tol){
        // A prior ray passed through the proposed foreground into free space.
        clear++
      }else if(Math.abs(error)<tol){
        if(j===0 && Math.abs(error)<.02*z)repeat=true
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
    // A pixel on a detected plane already has support from many views: the
    // fit needs repeated tiles across the scan. Blank walls and doors give
    // motion stereo too little texture to agree from frame to frame, so a
    // planar prior stands in for the second view there, as in planar-prior
    // multi-view stereo (Xu and Tao, ACMP, AAAI 2020).
    if(planar?.[i])continue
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

// Median ratio of an older view's depth to this view's points seen from it,
// over every third pixel, or 1 with too little overlap to tell.
function relativeScale(P:Float64Array,depth:Float32Array,prev:View,far:number){
  const q=new Vector3(),r:number[]=[]
  for(let i=0;i<depth.length;i+=3){
    if(!inside(depth[i],far))continue
    q.set(P[3*i],P[3*i+1],P[3*i+2]).applyMatrix4(prev.toCamera)
    if(q.z>=-.3)continue
    const k=prev.pixel(q.x,q.y,q.z)
    if(k<0)continue
    const z=prev.f.depth[k]
    if(inside(z,far))r.push(z/-q.z)
  }
  if(r.length<50)return 1
  r.sort((a,b)=>a-b)
  return r[r.length>>1]
}

// Relative disagreement of a view with the map, in 0.25 % bins up to 50 %.
const noiseBin=.0025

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
// Appearance rounds after the first silhouette. Each must improve photo contrast.
const rounds=3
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
  private heap=new Heap()
  private tables:number
  private references:View[]
  private frames:Frame[]
  private live:boolean
  private interval=1
  private collected=0
  private photos:Reference[]
  // Histogram of a new view's relative disagreement with the map surface.
  private noise=new Float64Array(200)
  // Phone depth noise grows about linearly with distance, with a
  // coefficient that differs per recording (2 % on a close jar, 7 % in a
  // dark hallway). Consecutive depth maps share their errors, so measure
  // each view against the accumulated surface instead.
  relativeNoise(){
    let total=0
    for(const n of this.noise)total+=n
    if(total<500)return
    let sum=0,i=0
    while(sum+this.noise[i]<total/2)sum+=this.noise[i++]
    return 1.4826*(i+(total/2-sum)/Math.max(1,this.noise[i]))*noiseBin
  }
  constructor(options:Options,references:Frame[]=[],live=false,photos:Reference[]=[]){
    const s=options.depthScale
    if(s!==undefined && s!==1){
      references=references.map(f=>scaleDepth(f,s))
      photos=photos.map(f=>scaleDepth(f,s))
    }
    const multi=options.robust && options.consistency!==false
    this.live=live && multi
    this.frames=multi?references:[]
    if(!multi)references=[]
    const confirm=multi && photos.length>=10 && !options.planes
    const weak:Surface[]=[]
    const planes=options.planes??(references.length?estimateSurfaces(references,options.maxDepth,confirm?weak:undefined):undefined)
    if(confirm){
      for(const plane of planes??[]){
        if(plane.normal[1]!==-1)continue
        const height=textureHeight(photos,-plane.offset,plane.tolerance)
        if(height!==undefined)plane.offset=-height
      }
      // Small levels such as a seat or a shelf are too sparse in depth
      // alone. Keep one only when photo texture pooled over many pairs
      // agrees on its height.
      for(const level of weak){
        if(level.normal[1]!==-1)continue
        const height=textureHeight(photos,-level.offset,level.tolerance)
        if(height!==undefined)planes!.push({...level,offset:-height})
      }
    }
    this.photos=photos
    this.heap.onGrow=()=>{for(const b of this.blocks.values())b.bind(this.heap.buffer)}
    this.tables=writeTables(this.heap)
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
  // The depth scale the photos agree with for the fused mesh (scale.ts),
  // relative to this fusion's own scale. Uses this fusion's kernel threads.
  photoScale(positions:Float32Array,photos:Reference[]){
    return photoScale(positions,photos,this.heap)
  }
  // Points the photos place well in front of the fused mesh (mvs.ts, on the
  // GPU): more than three times this recording's learned relative depth
  // noise.
  async photoPoints(positions:Float32Array,photos:Reference[]){
    const noise=this.relativeNoise()
    if(noise===undefined)return
    return photoPoints(positions,photos,3*noise,this.heap)
  }
  refine(given?:Reference[]){
    const scale=this.options.depthScale
    const photos=!given?this.photos:scale!==undefined && scale!==1?given.map(f=>scaleDepth(f,scale)):given
    if(this.full || this.views<8 || !closeRange(this.frames))return
    const refs=photos.length>=10?photos:this.frames
    const planes=this.live?estimateSurfaces(this.frames,this.options.maxDepth):this.options.planes
    const detail=detectDetail(refs,planes??[],this.options.cell,this.heap)
    if(!detail)return
    const mesh=detailMesh(detail)
    if(!mesh)return
    if(refs!==photos)return {mesh,step:detail.step,photos:0,appearance:'initial'}
    // Alternate between learning colors from the current silhouette and
    // reconstructing with them. Depth can blend a dark or glossy surface
    // into its support, so the first labels can be wrong in some views.
    let best:{mesh:typeof mesh,step:number,photos:number,appearance:string,modelViews?:number}=
      {mesh,step:detail.step,photos:photos.length,appearance:'initial'}
    for(let round=0;round<rounds;round++){
      const appearance=learnAppearance(photos,best.mesh,{threshold:detail.threshold,step:detail.step})
      if(!appearance)break
      const refined=detectDetail(appearance.frames,planes??[],this.options.cell,this.heap)
      // Compare only the same detection. An additional opening needs
      // corroboration from separate viewpoints in the appearance check.
      if(!refined || refined.x!==detail.x || refined.z!==detail.z || refined.floor!==detail.floor ||
          refined.step!==detail.step || refined.w!==detail.w || refined.h!==detail.h || refined.l!==detail.l)break
      const next=detailMesh(refined)
      if(!next || !appearance.improves(next))break
      best={mesh:next,step:detail.step,photos:photos.length,
        appearance:appearance.modelViews?'hybrid':'local',modelViews:appearance.modelViews}
    }
    return best
  }
  // Predict center depth from the old map BEFORE integrating this observation.
  // A sign transition between supported samples brackets the visible surface.
  private predict(view:View){return this.cast(view,0,0)}
  // Compare a sparse grid of rays with the map along the same lines of
  // sight, as a withheld view would be, before this view joins the map.
  private sampleNoise(view:View,depth:Float32Array){
    const {maxDepth}=this.options,n=8,q=new Vector3()
    for(let a=0;a<n;a++)for(let c=0;c<n;c++){
      const x=(2*a+1)/n-1,y=(2*c+1)/n-1
      q.set(x,y,-1).applyMatrix4(view.invProjection)
      q.multiplyScalar(-1/q.z)
      const k=view.pixel(q.x,q.y,q.z)
      const d=k<0?0:depth[k]
      if(!inside(d,maxDepth))continue
      // Search only the range the histogram records.
      const range=noiseBin*this.noise.length
      const t=this.cast(view,x,y,d*(1-range),d*(1+range))
      if(t!==undefined)this.noise[Math.min(this.noise.length-1,Math.floor(Math.abs(d-t)/d/noiseBin))]++
    }
  }
  private cast(view:View,nx:number,ny:number,from=.3,to=this.options.maxDepth){
    const {cell}=this.options
    const p=new Vector3()
    const ray=new Vector3(nx,ny,-1).applyMatrix4(view.invProjection)
    ray.multiplyScalar(-1/ray.z).applyMatrix4(view.toWorld).sub(view.origin)
    let last=0
    for(let t=Math.max(.3,from);t<to;t+=cell*.5){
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
    const result=(state:string):Result=>({state,center,patches,views:this.views,blocks:this.blocks.size,triangles:this.triangles,threads:this.heap.threads})
    if(this.full)return result('limit')
    if(!validFrame(f))return result('invalid')
    if(this.options.depthScale!==undefined && this.options.depthScale!==1)f=scaleDepth(f,this.options.depthScale)
    if(this.options.photoPoints?.length)f=correctDepth(f,this.options.photoPoints,this.heap)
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
      const filtered=filterForeground(view,this.references,maxDepth,this.heap)
      rejected=filtered.rejected
      f={...f,depth:filtered.depth}
      view=new View(f)
    }
    // The fusion band is two cells, widened below where the learned depth
    // noise is wider (bandAt). It used to keep a 4 cm floor, which only
    // acted on grids finer than 2 cm: the noise term covers that case.
    const size=cell*side
    const fixedBand=multi?cell*2:cell*2.5
    // Widen the band to one measured noise width where the depth is that
    // noisy. Never narrow it: thin structures need the grid-based band.
    const noise=multi?this.relativeNoise():undefined
    const bandAt=(d:number)=>noise!==undefined?Math.max(fixedBand,noise*d):fixedBand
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
    if(multi && this.views>=3)this.sampleNoise(view,original.depth)
    const depth=robust?smooth(f.depth,w,h):f.depth

    let vetoed=0
    const confirmed=multi?new Uint8Array(depth.length):undefined
    const clearTo=multi?new Float32Array(depth.length):undefined
    if(confirmed && clearTo){
      vetoed=checkVisibility(view,depth,this.history,maxDepth,cell,confirmed,clearTo,labels)
      // Always keep two consecutive views to check short-lived errors.
      // Beyond that pair, retain older viewpoints at least 18 cm apart
      // so a slow pass doesn't immediately overwrite the earlier angle.
      const history=this.history
      if(history.length>2 && history[1].origin.distanceTo(history[2].origin)<.18)history.splice(1,1)
      history.unshift(view)
      if(history.length>6)history.pop()
    }

    // Cosine between each pixel's line of sight and the surface normal from
    // its depth neighbors. Smeared depth at an object's outline forms skirts
    // that every view sees edge-on, while a real surface is seen squarely
    // from somewhere; lateral depth error grows as the incidence flattens
    // (Nguyen et al. 2012; Bylow et al. 2013 weigh samples the same way).
    let incidence:Float32Array|undefined
    if(robust){
      incidence=new Float32Array(depth.length).fill(1)
      // Camera-space points; the cosine does not depend on the pose.
      const xyz=new Float32Array(depth.length*3),q=new Vector3(),P=view.points(depth)
      for(let i=0;i<depth.length;i++){
        if(!inside(depth[i],maxDepth))continue
        q.set(P[3*i],P[3*i+1],P[3*i+2]).sub(view.origin)
        xyz[i*3]=q.x;xyz[i*3+1]=q.y;xyz[i*3+2]=q.z
      }
      for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){
        const i=x+y*w
        if(!inside(depth[i],maxDepth) || !inside(depth[i+1],maxDepth) || !inside(depth[i+w],maxDepth))continue
        const o=i*3,r=o+3,d=o+3*w,px=xyz[o],py=xyz[o+1],pz=xyz[o+2]
        const ax=xyz[r]-px,ay=xyz[r+1]-py,az=xyz[r+2]-pz,bx=xyz[d]-px,by=xyz[d+1]-py,bz=xyz[d+2]-pz
        const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx
        const l=Math.hypot(nx,ny,nz)*Math.hypot(px,py,pz)
        if(l)incidence[i]=Math.abs(nx*px+ny*py+nz*pz)/l
      }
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
        this.blocks.set(id,new Block(x,y,z,this.heap,this.tables))
      }
      active.add(id)
    }
    const stride=Math.max(1,Math.floor(Math.sqrt(w*h/16000)))
    const rawPoints=view.points(rawDepth),depthPoints=view.points(depth)
    for(let j=0;j<h;j+=stride)for(let i=0;i<w;i+=stride){
      const d=depth[j*w+i]
      const raw=rawDepth[j*w+i]
      if(!inside(raw,maxDepth))continue
      const k=3*(j*w+i)
      p.set(rawPoints[k],rawPoints[k+1],rawPoints[k+2])
      points.push(p.x,p.y,p.z)
      if(!inside(d,maxDepth))continue
      if(d!==raw)p.set(depthPoints[k],depthPoints[k+1],depthPoints[k+2])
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
    const visit:[number,Block][]=[]
    for(const [id,b] of this.blocks){
      if(!active.has(id)){
        if(!robust)continue
        sphere.center.set(b.x+.5,b.y+.5,b.z+.5).multiplyScalar(size)
        if(!frustum.intersectsSphere(sphere))continue
      }
      visit.push([id,b])
    }
    const heap=this.heap,n=depth.length,nPlanes=labels?planes!.length:0
    const P=heap.space('params',64*8),D=heap.space('depth',n*4),C=heap.space('clear',n*4),
      K=heap.space('confirmed',n),L=heap.space('labels',n),I=heap.space('incidence',n*4),
      S=heap.space('planes',Math.max(1,nPlanes)*32),T=heap.space('list',visit.length*20),O=heap.space('changed',visit.length)
    const buffer=heap.buffer,params=new Float64Array(buffer,P,64)
    params.set(view.toCamera.elements,0)
    params.set(f.projection,16)
    params.set(f.uv,32)
    params[48]=w;params[49]=h;params[50]=cell;params[51]=size;params[52]=maxDepth;params[53]=fixedBand
    params[54]=noise??NaN;params[55]=robust?1:0;params[56]=multi?1:0
    params[57]=view.origin.x;params[58]=view.origin.y;params[59]=view.origin.z
    params[60]=clearTo?1:0;params[61]=labels?1:0;params[62]=(.75*cell)**2
    new Float32Array(buffer,D,n).set(depth)
    if(clearTo)new Float32Array(buffer,C,n).set(clearTo)
    if(confirmed)new Uint8Array(buffer,K,n).set(confirmed)
    if(labels)new Uint8Array(buffer,L,n).set(labels)
    if(incidence)new Float32Array(buffer,I,n).set(incidence)
    const surfaces=new Float64Array(buffer,S,nPlanes*4)
    for(let k=0;k<nPlanes;k++){const {normal:q,offset}=planes![k];surfaces.set([q[0],q[1],q[2],offset],k*4)}
    const list=new Int32Array(buffer,T,visit.length*5)
    for(let k=0;k<visit.length;k++){
      const [id,b]=visit[k]
      list.set([b.addr,b.x,b.y,b.z,active.has(id)?0:1],k*5)
    }
    // Blocks are independent: split them between the threads.
    const per=16,chunks=Math.ceil(visit.length/per)
    heap.parallel(JOB_INTEGRATE,[chunks,this.tables,P,D,C,K,L,I,S,T,visit.length,O,per],chunks)
    const changes=new Uint8Array(heap.buffer,O,visit.length)
    for(let k=0;k<visit.length;k++){
      const changed=changes[k]
      if(changed)for(let c=0;c<8;c++)if(changed&(1<<c))dirty.add(visit[k][0]-neighbors[c])
    }
    this.views++
    for(const [id,patch] of this.meshAll(dirty)){
      const b=this.blocks.get(id)!
      const n=patch.positions.length/9
      if(n || b.triangles)patches.push(patch)
      this.triangles+=n-b.triangles
      b.triangles=n
    }
    if(this.triangles>(this.options.maxTriangles??400000))this.full=true
    const output=result(this.full?'limit':'ok')
    output.predicted=predicted
    output.vetoed=vetoed+rejected
    output.points=new Float32Array(points)
    return output
  }

  // Mesh the given blocks, split between the threads. Each thread copies its
  // triangles into a shared arena; a block that does not fit is meshed again here.
  private meshAll(ids:Iterable<number>):[number,Patch][]{
    const heap=this.heap,list=[...ids].filter(id=>this.blocks.has(id))
    if(!heap.shared)return list.map(id=>[id,this.mesh(id,this.blocks.get(id)!)])
    const n=list.length
    const partial=this.options.robust && this.options.consistency!==false
    const fitted=!!this.options.planes?.length
    const capacity=Math.max(1<<20,this.arenaBytes)
    const B=heap.space('mesh-blocks',Math.max(1,n)*44),R=heap.space('mesh-results',Math.max(1,n)*8),
      A=heap.space('mesh-arena',capacity),V=heap.space('mesh-own',meshScratchBytes)
    const words=new Int32Array(heap.buffer,B,n*11)
    for(let k=0;k<n;k++){
      const id=list[k],b=this.blocks.get(id)!
      for(let c=0;c<8;c++)words[k*11+c]=this.blocks.get(id+neighbors[c])?.addr??0
      words[k*11+8]=b.x*8;words[k*11+9]=b.y*8;words[k*11+10]=b.z*8
    }
    heap.parallel(JOB_MESH,[n,this.tables,B,this.options.cell,partial?1:0,fitted?1:0,V,V+512*5*3*3*4,R,A,capacity],n,A)
    const results=new Int32Array(heap.buffer,R,n*2).slice()
    let used=0
    const out:[number,Patch][]=[]
    for(let k=0;k<n;k++){
      const id=list[k],offset=results[2*k],np=results[2*k+1]
      used+=np*4+np/3*2*4
      if(offset<0){out.push([id,this.mesh(id,this.blocks.get(id)!)]);continue}
      out.push([id,{id,positions:new Float32Array(heap.buffer,offset,np).slice(),
        stats:new Float32Array(heap.buffer,offset+np*4,np/3*2).slice()}])
    }
    // Room for the next frame's triangles.
    this.arenaBytes=Math.max(this.arenaBytes,Math.ceil(used*1.25))
    return out
  }
  private arenaBytes=0
  private mesh(id:number,b:Block):Patch {
    const heap=this.heap
    const partial=this.options.robust && this.options.consistency!==false
    const fitted=!!this.options.planes?.length
    const A=heap.space('neighbors',32),V=heap.space('positions',count*5*3*3*4),W=heap.space('stats',count*5*3*2*4)
    const addresses=new Uint32Array(heap.buffer,A,8)
    for(let c=0;c<8;c++)addresses[c]=this.blocks.get(id+neighbors[c])?.addr??0
    const np=heap.kernels.mesh(this.tables,A,b.x*8,b.y*8,b.z*8,this.options.cell,partial?1:0,fitted?1:0,V,W)
    return {id,positions:new Float32Array(heap.buffer,V,np).slice(),stats:new Float32Array(heap.buffer,W,np/3*2).slice()}
  }
}

function scaleDepth<T extends Frame>(f:T,s:number):T{
  return {...f,depth:f.depth.map(d=>d*s)}
}

// The kernels' lookup tables, written once per memory.
function writeTables(heap:Heap){
  const ptr=heap.alloc(TABLE_BYTES),buffer=heap.buffer
  new Int32Array(buffer,ptr+TABLE_TRI,4096).set(table.subarray(0,4096))
  new Uint8Array(buffer,ptr+TABLE_TRICORNERS,4096).set(triangleCorners.subarray(0,4096))
  new Uint8Array(buffer,ptr+TABLE_PARTIAL,2048).set(partialCase)
  new Uint8Array(buffer,ptr+TABLE_OWNER,4096).set(owner)
  new Uint16Array(buffer,ptr+TABLE_SAMPLE,4096).set(sample)
  new Uint8Array(buffer,ptr+TABLE_AFFECTED,512).set(affected)
  new Uint8Array(buffer,ptr+TABLE_EDGES,24).set(edges.flat())
  new Uint8Array(buffer,ptr+TABLE_CORNERS,24).set(corners.flat())
  return ptr
}
