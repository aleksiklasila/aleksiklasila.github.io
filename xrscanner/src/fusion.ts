import {Vector3, Frustum, Matrix4} from 'three'
import {triTable} from 'three/examples/jsm/objects/MarchingCubes.js'
import {View, validFrame, type Frame} from './frame.ts'
import {filterForeground} from './sections.ts'
import {constrainSurfaces,estimateSurfaces,type Surface} from './surfaces.ts'
import {detectDetail,detailMesh} from './detail.ts'
import {learnAppearance} from './appearance.ts'
import {closeRange,textureHeight,type Reference} from './reference.ts'
import {photoScale} from './scale.ts'
import {photoPoints,correctDepth} from './mvs.ts'
import {objectHulls} from './objects.ts'
import type {TrackModel} from './models.ts'
import {Heap,JOB_INTEGRATE,JOB_MESH,JOB_VIS,JOB_VIS_SCALE,JOB_SMOOTH,JOB_INCIDENCE,JOB_ALIGN,meshScratchBytes,BLOCK_BYTES,TABLE_TRI,TABLE_TRICORNERS,TABLE_PARTIAL,TABLE_OWNER,TABLE_SAMPLE,TABLE_AFFECTED,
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
  seen=0
  private heap:Heap
  private tables:number
  constructor(x:number,y:number,z:number,heap:Heap,tables:number,reuse?:number){
    this.x=x;this.y=y;this.z=z;this.heap=heap;this.tables=tables
    this.addr=reuse??heap.alloc(BLOCK_BYTES)
    if(reuse!==undefined)new Uint8Array(heap.buffer,reuse,BLOCK_BYTES).fill(0)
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
  cell:number
  evicted:number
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
  adaptive?:boolean
  rolling?:boolean
  planes?:Surface[]
  // false: fitted planes are not snapped onto (diagnosis: replay --no-snap).
  snap?:boolean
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
// Distinct blocks one frame can touch, and the bits of its hash table.
const blockHashBits=16,blockLimit=1<<15
const focusRadius=.32 // one vehicle length around its center

// Reject isolated spikes and smooth only continuous regions (kernel
// frame_smooth): the mean where all nine neighbors lie within 2.5 % of the
// depth, zero where none but the pixel itself does. Keep unknown samples
// unknown and preserve discontinuities at silhouettes and doorways.
// Tolerances here are shares of the depth: motion-stereo error grows with
// distance, and a floor in centimeters would mean a different test at 30 cm
// than at 3 m. Removing the old floors (3.5 and 1.5 cm) was neutral on the
// recordings (explained -0.002, NCC -0.001 summed, 2026-12-17).

// Keep unmasked history so that a genuine disocclusion or a moved object
// can quickly earn support, even if its first observations were disputed.
// Per pixel, each older view (newest first) reprojects the pixel's point:
// agreement within 3 % of the depth (never below two cells: the map cannot
// place a surface closer than its own grid), a ray that passed through the
// proposed foreground into free space, or an older foreground also covering
// today's line of sight (a sideways step may reveal a leg or the floor
// around an edge; a reprojected background point landing one pixel inside a
// silhouette counts as support when two close neighbors match). If a
// contradiction arrives before two matches, mixed returns are withheld even
// when older views agree; a slope alone cannot veto a new wall, floor or
// slanted plane. A precise repeat in the most recent view restarts evidence.
// A pixel on a detected plane already has support from many views: blank
// walls and doors give motion stereo too little texture to agree from frame
// to frame, so a planar prior stands in for the second view there, as in
// planar-prior multi-view stereo (Xu and Tao, ACMP, AAAI 2020). A vetoed
// pixel keeps only a free-space bound at its nearest neighbor depth.
// Motion-stereo depth carries a per-frame scale error: hallway frames read
// 0.87 to 1.04 of the map, and one pair in ten differs by over 13 %. Each
// older view is compared at the pair's median depth ratio, so that only
// local contradictions such as a blended silhouette veto a pixel.
// Kernels vis_scale (one older view per chunk) and visibility (pixel bands
// on cache-line boundaries) in wasm/src/lib.rs.
function checkVisibility(view:View,history:View[],far:number,cell:number,heap:Heap,
    a:{D:number,F:number,X:number,Y:number,Z:number,K:number,C:number,L:number}){
  if(history.length<2)return 0
  const {width:w,height:h}=view.f,n=w*h,nh=history.length
  const line=(x:number)=>Math.ceil(x/64)*64
  const scratch=line(8*(Math.floor(n/3)+1)),band=Math.ceil(n/heap.threads/64)*64,chunks=Math.ceil(n/band)
  const sizes=history.map(prev=>line(4*prev.f.depth.length))
  // Allocate first: an allocation can grow the memory.
  const R=heap.space('vis-record',8*(16+40*nh)),H=heap.space('vis-history',sizes.reduce((x,y)=>x+y,0)),
    S=heap.space('vis-scratch',nh*scratch),O=heap.space('vis-out',chunks*64)
  const buffer=heap.buffer,rec=new Float64Array(buffer,R,16+40*nh)
  rec.set([n,w,h,far,cell,nh,a.X,a.D,a.F,a.K,a.C,a.L,a.Y,a.Z])
  let at=H
  for(const [j,prev] of history.entries()){
    const {projection:p,uv:m,width,height,depth:d}=prev.f,o=view.origin.clone().applyMatrix4(prev.toCamera),r=16+40*j
    new Float32Array(buffer,at,d.length).set(d)
    rec.set(prev.toCamera.elements,r)
    rec.set([p[0],p[1],p[4],p[5],p[8],p[9],m[0],m[1],m[4],m[5],m[12],m[13],width,height,at,o.x,o.y,o.z,1],r+16)
    at+=sizes[j]
  }
  heap.parallel(JOB_VIS_SCALE,[nh,R,S,scratch],nh)
  heap.parallel(JOB_VIS,[chunks,R,band,O],chunks)
  const counts=new Uint32Array(heap.buffer,O,chunks*16)
  let vetoed=0
  for(let c=0;c<chunks;c++)vetoed+=counts[16*c]
  return vetoed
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
  private unaligned?:View
  private steadyFrames=0
  private resumedAt=0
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
  private freeBlocks:number[]=[]
  private evicted=0
  private offset=new Vector3()
  private removed=new Set<number>()
  private focus?:Vector3
  setFocus(rolling:boolean,position?:number[]){
    this.options.rolling=rolling
    this.focus=rolling && position?new Vector3().fromArray(position):undefined
  }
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
    // The reference frames carry the same photo corrections as the inputs.
    // Uncorrected, they see only the background behind an object the phone
    // missed, and the foreground filter rejected what the photos restored
    // (the cup: photo edges 6.4 to 4.5 mm, 2026-12-17).
    if(options.photoPoints?.length)references=references.map(f=>correctDepth(f,options.photoPoints!,this.heap))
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
    this.options={adaptive:live,...options,planes}
    this.references=references.map(f=>constrainSurfaces(new View(f),planes??[],options.maxDepth,this.heap))
  }
  interrupt(){
    if(this.live){
      this.frames=[]
      this.collected=0
      this.interval=1
      this.options.planes=undefined
    }
    this.history=[]
    this.unaligned=undefined
    this.steadyFrames=0
    this.candidate=undefined
    this.consistent=this.weakAlignment=0
    this.stable=0
    this.recovering=this.views>=2 && (this.triangles>0 || this.dirty.size>0)
  }
  private restartTracking(keepTerrain=false){
    this.interrupt()
    this.recovering=this.warming=false
    this.lastOrigin=this.lastInput=this.previous=this.fingerprint=undefined
    if(this.options.rolling && !keepTerrain){
      // Only a lobby restart retires the terrain and reuses its slots.
      for(const b of this.takeBlocks().values())this.freeBlocks.push(b.addr)
      this.focus=undefined
      this.noise.fill(0)
      this.views=0
    }
    this.resumedAt=this.views
  }
  private observe(frame:Frame){
    if(this.collected++%this.interval)return
    if(this.frames.length && this.frames[0].depth.length!==frame.depth.length){
      this.frames=[]
      this.interval=1
    }
    if(this.frames.length>=32 || (this.frames.length+1)*frame.depth.byteLength>8*1024**2){
      if(this.options.rolling || this.evicted)this.frames.splice(0,Math.ceil(this.frames.length/2))
      else{
        this.frames=this.frames.filter((_,i)=>i%2===0)
        this.interval*=2
      }
    }
    this.frames.push(frame)
    if(this.frames.length===8 || this.frames.length===24 || this.frames.length===32)
      this.options.planes=estimateSurfaces(this.frames,this.options.maxDepth)
  }
  // The depth scale the photos agree with for the fused mesh (scale.ts),
  // relative to this fusion's own scale. Uses this fusion's kernel threads.
  photoScale(positions:Float32Array,photos:Reference[]){
    return photoScale(positions,photos)
  }
  // Points the photos place well in front of the fused mesh (mvs.ts, on the
  // GPU): more than three times this recording's learned relative depth
  // noise.
  async photoPoints(positions:Float32Array,photos:Reference[]){
    const noise=this.relativeNoise()
    if(noise===undefined)return
    return photoPoints(positions,photos,3*noise)
  }
  // Hulls of the objects the photo points propose above the support, kept
  // where they explain the photos better than the fused map (objects.ts).
  objectHulls(patches:Patch[],photos:Reference[],model:TrackModel,select=true,adaptive=true){
    const points=this.options.photoPoints,floor=this.options.planes?.find(p=>p.normal[1]===-1)
    if(!points?.length || !floor)return
    return objectHulls(points,photos,-floor.offset,floor.tolerance,this.options.cell,patches,model,select,adaptive,this.heap)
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
    if(!this.recovering){
      const {overlap,agree}=this.alignment(view)
      const ratio=agree/Math.max(1,overlap)
      if(this.weakAlignment>=3)return overlap>=45 && ratio>.23
      return overlap<45 || ratio>.23
    }
    // A brief camera interruption often leaves only a floor or wall in
    // view. Near the last accepted pose, allow broad map agreement across
    // successive mutually consistent depth frames. A distant pose still
    // needs a corner to constrain motion parallel to a plane.
    const {overlap,agree}=this.alignment(view,5)
    if(agree<22 || agree<.65*overlap){
      this.candidate=undefined
      return false
    }
    if(overlap>=45 && this.previous && view.origin.distanceTo(this.previous.origin)<=.45){
      const prev=this.candidate
      this.candidate=view
      if(prev && !steadyDepth(view,prev,this.options.maxDepth))this.stable=0
      return true
    }
    this.candidate=undefined
    const {cell}=this.options
    const {depth,width,height}=view.f
    const p=new Vector3()
    const normals:Vector3[]=[]
    // Test against near-surface samples retained in the existing map.
    for(const b of this.blocks.values()){
      for(let i=0;i<count;i+=5){
        if(b.support[i]<2 || Math.abs(b.distance[i])>cell*.65 || b.disputed(i))continue
        const x=i%8,y=(i>>3)%8,z=i>>6
        p.set(8*b.x+x,8*b.y+y,8*b.z+z).multiplyScalar(cell).applyMatrix4(view.toCamera)
        if(p.z>-.3) continue
        const idx=view.pixel(p.x,p.y,p.z)
        const d=depth[idx]
        if(idx<0 || idx>=width*height || !inside(d,this.options.maxDepth))continue
        const diff=d+p.z
        if(diff<-.18 || Math.abs(diff)>Math.max(2.5*cell,.025*d))continue
        const u=idx%width,v=Math.floor(idx/width)
        if(u<2 || v<2 || u>=width-2 || v>=height-2)continue
        const left=depth[idx-2],right=depth[idx+2],up=depth[idx-2*width],down=depth[idx+2*width]
        if([left,right,up,down].some(a=>!a||Math.abs(a-d)>.2*d))continue
        const U=view.point(u+2,v,right).sub(view.point(u-2,v,left))
        const V=view.point(u,v+2,down).sub(view.point(u,v-2,up))
        normals.push(U.cross(V).normalize())
      }
    }
    // Otherwise require support along three directions.
    if(normals.length<12)return false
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

  // Integrate one frame. Meshing runs on a display cadence instead of per
  // frame: with mesh=false the changed blocks wait for the next meshing
  // update or flush(); a limit always meshes them, since nothing follows it.
  update(f:Frame,mesh=true):Result {
    const patches:Patch[]=[]
    let center=0
    const result=(state:string):Result=>{
      if(state==='limit' || this.removed.size)patches.push(...this.meshDirty())
      return this.result(state,center,patches)
    }
    if(this.full)return result('limit')
    if(!validFrame(f,this.options.adaptive))return result('invalid')
    if(f.restart)this.restartTracking()
    else if(f.interrupted)this.interrupt()
    if(this.options.adaptive && !this.references.length)f=this.localFrame(f)
    if(this.options.depthScale!==undefined && this.options.depthScale!==1)f=scaleDepth(f,this.options.depthScale)
    if(this.options.photoPoints?.length)f=correctDepth(f,this.options.photoPoints,this.heap)
    const original=f,rawDepth=f.depth
    let view=new View(f)
    center=view.center()
    const {height:h,width:w}=f
    const {maxDepth,robust,maxBlocks=4800,adaptive,rolling}=this.options
    let {cell}=this.options
    const multi=robust && this.options.consistency!==false
    let rejected=0
    let labels:Uint8Array|undefined
    const planes=this.options.planes
    if(multi && planes?.length && this.options.snap!==false){
      labels=new Uint8Array(f.depth.length)
      view=constrainSurfaces(view,planes,maxDepth,this.heap,labels)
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
    let size=cell*side
    // Widen the band to one measured noise width where the depth is that
    // noisy. Never narrow it: thin structures need the grid-based band.
    const noise=multi?this.relativeNoise():undefined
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
    const checking=this.recovering || this.weakAlignment>=3
    if(this.fingerprint===hash)return result(checking?'lost':'move')
    if(last && motion<.024 && !checking)return result('move')
    // Give a manually restarted section a short run of fresh observations
    // before comparing it with geometry from the previous section.
    const seeded=this.views-this.resumedAt>=(this.resumedAt?6:2)
    if(this.recovering || seeded && (this.weakAlignment || this.views%3===0 || motion>.12)){
      if(!this.checkAlignment(view)){
        // A single bad depth estimate is not a pose reset. Withhold it,
        // then check the next moving frame against the unchanged map.
        this.stable=0
        if(!this.recovering && ++this.weakAlignment<3)return result('unstable')
        // After walking into an unscanned area we may never get enough
        // overlap to relocalize. In an active game only, let successive
        // consistent depth views seed new terrain alongside the old map.
        if(rolling && this.focus){
          const prev=this.unaligned
          this.unaligned=view
          this.steadyFrames=prev && f.time-prev.f.time<500 && steadyDepth(view,prev,maxDepth)?this.steadyFrames+1:0
          if(this.steadyFrames>=8 && this.alignment(view).overlap<45)this.restartTracking(true)
        }
        return result('lost')
      }
      // Require more consecutive matches after a pose interruption.
      if((this.recovering || this.weakAlignment>=3) && ++this.stable<(this.recovering?3:2)){
        this.fingerprint=hash
        return result('lost')
      }
    }
    this.weakAlignment=this.stable=0
    this.unaligned=undefined
    this.steadyFrames=0
    this.recovering=false
    this.candidate=undefined
    this.fingerprint=hash
    if(last && motion<.024)return result('move')
    if(this.live)this.observe(original)
    this.previous=view
    const predicted=this.predict(view)
    if(multi && this.views>=3)this.sampleNoise(view,original.depth)
    // One frame's images stay in the kernels' memory from here through
    // integration: smoothing, points, the visibility veto, incidence and
    // the block list are kernels (wasm/src/lib.rs) over f32 arrays.
    const heap=this.heap,n=w*h,nPlanes=labels?planes!.length:0
    const RAW=heap.space('frame-raw',4*n),F=heap.space('frame-filtered',4*n),D=heap.space('depth',4*n),
      RX=heap.space('frame-rx',4*n),RY=heap.space('frame-ry',4*n),RZ=heap.space('frame-rz',4*n),
      X=heap.space('frame-x',4*n),Y=heap.space('frame-y',4*n),Z=heap.space('frame-z',4*n),
      C=heap.space('clear',4*n),K=heap.space('confirmed',n),L=heap.space('labels',n),I=heap.space('incidence',4*n),
      IR=heap.space('incidence-record',11*8),BR=heap.space('blocks-record',20*8),
      PO=heap.space('blocks-points',12*n),BO=heap.space('blocks-out',12*blockLimit),
      HK=heap.space('blocks-keys',4<<blockHashBits),HS=heap.space('blocks-stamps',4<<blockHashBits)
    {
      const buffer=heap.buffer
      new Float32Array(buffer,RAW,n).set(rawDepth)
      new Float32Array(buffer,F,n).set(f.depth)
      if(labels)new Uint8Array(buffer,L,n).set(labels)
      if(multi){new Uint8Array(buffer,K,n).fill(0);new Float32Array(buffer,C,n).fill(0)}
    }
    // Rows per band for the row kernels: one band per thread.
    const rows=Math.ceil(h/heap.threads),rowChunks=Math.ceil(h/rows)
    if(robust)heap.parallel(JOB_SMOOTH,[rowChunks,F,D,w,h,rows],rowChunks)
    else new Float32Array(heap.buffer,D,n).set(f.depth)
    view.pointsInto(heap,D,X,Y,Z)

    let vetoed=0
    if(multi){
      vetoed=checkVisibility(view,this.history,maxDepth,cell,heap,{D,F,X,Y,Z,K,C,L:labels?L:0})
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
    // Kernel frame_incidence; the cosine does not depend on the pose.
    if(robust){
      const o=view.origin
      new Float64Array(heap.buffer,IR,11).set([w,h,maxDepth,X,Y,Z,D,o.x,o.y,o.z,I])
      heap.parallel(JOB_INCIDENCE,[rowChunks,IR,h,rows],rowChunks)
    }
    // Allocate only blocks touching the observed surface band (kernel
    // frame_blocks). Reproject older blocks separately so points far in
    // front of today's surface can disappear.
    view.pointsInto(heap,RAW,RX,RY,RZ)
    const stride=Math.max(1,Math.floor(Math.sqrt(w*h/16000)))
    // Re-bin the same depth frame if we have to change grid spacing.
    // Count before allocating so even a single wide view fits the budget.
    for(;;){
      cell=this.options.cell
      size=cell*side
      this.stamp=(this.stamp+1)>>>0 || 1
      const record=new Float64Array(heap.buffer,BR,20)
      record.set([w,h,stride,maxDepth,size,cell,RAW,D,RX,RY,RZ,X,Y,Z,PO,BO,HK,HS,this.stamp,0])
      const nb=heap.kernels.frame_blocks(BR)
      const coords=new Int32Array(heap.buffer,BO,3*nb).slice()
      let needed=nb
      for(let k=0;k<coords.length;k+=3){
        const b=this.blocks.get(key(coords[k],coords[k+1],coords[k+2]))
        if(b){b.seen=this.views+1;needed--}
      }
      if(this.blocks.size+needed>maxBlocks && !rolling && adaptive){
        // A transient depth return can allocate a block without ever
        // contributing a single confirmed voxel. Reclaim those first.
        const unused:number[]=[]
        for(const [id,b] of this.blocks){
          if(!b.triangles && b.seen+6<this.views && !b.support.some(n=>n>=2))unused.push(id)
        }
        if(unused.length)this.discard(unused)
      }
      if(this.blocks.size+needed>maxBlocks){
        if(!adaptive){this.full=true;return result('limit')}
        if(this.canCompact() && (!rolling || nb>maxBlocks)){
          this.compact()
          continue
        }
        // Even a single frame may be larger than the entire map. Keep
        // the central subject instead of the first rows of the image.
        if(nb>maxBlocks){
          const order=Array.from({length:nb},(_,i)=>i*3)
          const distance=order.map(i=>this.distance(coords[i],coords[i+1],coords[i+2]))
          order.sort((a,b)=>distance[a/3]-distance[b/3])
          const sorted=coords.slice()
          for(let i=0;i<maxBlocks;i++)coords.set(sorted.subarray(order[i],order[i]+3),3*i)
          const keep=new Set<number>()
          for(let i=0;i<3*maxBlocks;i+=3)keep.add(key(coords[i],coords[i+1],coords[i+2]))
          this.discard([...this.blocks.keys()].filter(id=>!keep.has(id)))
        }else this.trim(maxBlocks-needed,Infinity)
      }
      for(let k=0;k<3*Math.min(nb,maxBlocks);k+=3){
        const x=coords[k],y=coords[k+1],z=coords[k+2],id=key(x,y,z)
        if(this.blocks.has(id))continue
        const b=new Block(x,y,z,this.heap,this.tables,this.freeBlocks.pop())
        b.seen=this.views+1
        this.addBlock(id,b)
      }
      break
    }
    const fixedBand=multi?cell*2:cell*2.5
    const np=new Float64Array(heap.buffer,BR,20)[19]
    const points=new Float32Array(heap.buffer,PO,3*np).slice()
    this.toWorld(points)
    const dirty=this.dirty
    // The blocks to integrate (kernel frame_visit): this frame's band, and
    // older blocks in the view frustum, in creation order.
    const frustum=new Frustum().setFromProjectionMatrix(new Matrix4().fromArray(f.projection).multiply(view.toCamera))
    const nBlocks=this.blocks.size
    const VR=heap.space('visit-record',32*8),T=heap.space('list',nBlocks*20),O=heap.space('changed',nBlocks),
      P=heap.space('params',64*8),S=heap.space('planes',Math.max(1,nPlanes)*32)
    const visitRecord=new Float64Array(heap.buffer,VR,32)
    visitRecord.set([nBlocks,this.blockList,robust?1:0,size,HK,HS,this.stamp,T])
    frustum.planes.forEach((q,k)=>visitRecord.set([q.normal.x,q.normal.y,q.normal.z,q.constant],8+4*k))
    const visits=heap.kernels.frame_visit(VR)
    const buffer=heap.buffer,params=new Float64Array(buffer,P,64)
    params.set(view.toCamera.elements,0)
    params.set(f.projection,16)
    params.set(f.uv,32)
    params[48]=w;params[49]=h;params[50]=cell;params[51]=size;params[52]=maxDepth;params[53]=fixedBand
    params[54]=noise??NaN;params[55]=robust?1:0;params[56]=multi?1:0
    params[57]=view.origin.x;params[58]=view.origin.y;params[59]=view.origin.z
    params[60]=multi?1:0;params[61]=labels?1:0;params[62]=(.75*cell)**2
    const surfaces=new Float64Array(buffer,S,nPlanes*4)
    for(let k=0;k<nPlanes;k++){const {normal:q,offset}=planes![k];surfaces.set([q[0],q[1],q[2],offset],k*4)}
    // Blocks are independent: split them between the threads.
    const per=16,chunks=Math.ceil(visits/per)
    heap.parallel(JOB_INTEGRATE,[chunks,this.tables,P,D,C,K,L,I,S,T,visits,O,per],chunks)
    const changes=new Uint8Array(heap.buffer,O,visits),list=new Int32Array(heap.buffer,T,5*visits)
    for(let k=0;k<visits;k++){
      const changed=changes[k]
      if(!changed)continue
      const id=key(list[5*k+1],list[5*k+2],list[5*k+3])
      for(let c=0;c<8;c++)if(changed&(1<<c))dirty.add(id-neighbors[c])
    }
    this.views++
    if(mesh)patches.push(...this.meshDirty())
    const output=result(this.full?'limit':'ok')
    output.predicted=predicted
    output.vetoed=vetoed+rejected
    output.points=points
    return output
  }

  // Overlap and agreement of the map's near-surface voxels with a new depth
  // map, every 13th voxel or every 5th during recovery (kernel align_check, blocks split
  // between the threads).
  private alignment(view:View,step=13){
    const heap=this.heap,n=this.blocks.size,{depth,projection:p,uv:m,width,height}=view.f
    const per=64,chunks=Math.max(1,Math.ceil(n/per))
    const R=heap.space('align-record',40*8),D=heap.space('align-depth',4*depth.length),O=heap.space('align-out',64*chunks)
    const buffer=heap.buffer,record=new Float64Array(buffer,R,40)
    new Float32Array(buffer,D,depth.length).set(depth)
    record.set([this.blockList,this.options.cell,this.options.maxDepth,step,D])
    record.set(view.toCamera.elements,8)
    record.set([p[0],p[1],p[4],p[5],p[8],p[9],m[0],m[1],m[4],m[5],m[12],m[13],width,height],24)
    heap.parallel(JOB_ALIGN,[chunks,R,n,per,O],chunks)
    const counts=new Uint32Array(heap.buffer,O,16*chunks)
    let overlap=0,agree=0
    for(let c=0;c<chunks;c++){overlap+=counts[16*c];agree+=counts[16*c+1]}
    return {overlap,agree}
  }
  // The kernel hash has ten bits per axis. Move its origin by whole blocks
  // on long walks. Patches and raw points stay in the original XR space.
  private localFrame(f:Frame){
    const pose=f.pose.slice()
    const origin=new Vector3().fromArray(pose,12).sub(this.offset)
    const extent=Math.max(Math.abs(origin.x),Math.abs(origin.y),Math.abs(origin.z))
    // Keep earlier survey blocks in range of the kernel's coordinate hash.
    while(!this.options.rolling && this.blocks.size && extent>320*this.options.cell*side && this.canCompact())this.compact()
    const size=this.options.cell*side
    if(extent>320*size){
      const shift=origin.clone().divideScalar(size).round()
      const delta=shift.clone().multiplyScalar(size)
      this.offset.add(delta)
      origin.sub(delta)
      const old=this.takeBlocks()
      for(const b of old.values()){
        b.x-=shift.x;b.y-=shift.y;b.z-=shift.z
        if(Math.max(Math.abs(b.x),Math.abs(b.y),Math.abs(b.z))>=510){
          this.freeBlocks.push(b.addr)
          this.evicted++
          continue
        }
        const id=key(b.x,b.y,b.z)
        this.addBlock(id,b)
        this.dirty.add(id)
      }
      this.lastOrigin?.sub(delta)
      if(this.previous && this.previous.origin!==this.lastOrigin)this.previous.origin.sub(delta)
      this.frames=[];this.history=[];this.candidate=undefined
      this.interval=1;this.collected=0
      this.options.planes=undefined
    }
    origin.toArray(pose,12)
    return {...f,pose}
  }
  private toWorld(p:Float32Array){
    const {x,y,z}=this.offset
    if(!x && !y && !z)return
    for(let i=0;i<p.length;i+=3){p[i]+=x;p[i+1]+=y;p[i+2]+=z}
  }
  private takeBlocks(){
    const old=this.blocks
    for(const [id,b] of old){
      if(b.triangles)this.removed.add(id)
      b.triangles=0
    }
    this.blocks=new Map()
    this.triangles=0
    this.dirty.clear()
    return old
  }
  private canCompact(){
    // Stop before a single block spans the entire depth range. Even
    // extreme settings must leave enough samples for a usable surface.
    return this.options.adaptive && this.options.cell*2*side<=this.options.maxDepth
  }
  private compact(){
    // Every second grid sample lies exactly on the coarser grid, including
    // across negative block boundaries. Keep its distances (already meters),
    // variance, support and clearing evidence together. Reuse one child's
    // allocation per parent and return all other slots to the pool.
    const parents=new Map<number,Block[]>()
    for(const b of this.takeBlocks().values()){
      const id=key(b.x>>1,b.y>>1,b.z>>1)
      const group=parents.get(id)
      if(group)group.push(b)
      else parents.set(id,[b])
    }
    this.options.cell*=2
    const temp=new Uint8Array(BLOCK_BYTES)
    const src=new Uint32Array(this.heap.buffer),dst=new Uint32Array(temp.buffer)
    for(const [id,children] of parents){
      temp.fill(0)
      const parent=children[0]
      for(const b of children){
        const base=(b.x&1)*4+(b.y&1)*32+(b.z&1)*256
        const addr=b.addr/4
        for(let k=0;k<64;k++){
          const j=(k&3)+((k&12)<<1)+((k&48)<<2),i=j*2,o=base+j
          dst[o]=src[addr+i]
          dst[o+512]=src[addr+512+i]
          dst[o+1024]=src[addr+1024+i]
          temp[6144+o]=b.support[i]
          temp[6656+o]=b.misses[i]
          temp[7168+2*o]=b.free[i]&255
          temp[7169+2*o]=b.free[i]>>8
        }
        parent.seen=Math.max(parent.seen,b.seen)
        if(b!==parent)this.freeBlocks.push(b.addr)
      }
      new Uint8Array(this.heap.buffer,parent.addr,BLOCK_BYTES).set(temp)
      parent.x>>=1;parent.y>>=1;parent.z>>=1
      this.addBlock(id,parent)
      this.dirty.add(id)
    }
  }
  private distance(x:number,y:number,z:number){
    const view=this.previous!,size=this.options.cell*side
    const p=new Vector3(x+.5,y+.5,z+.5).multiplyScalar(size)
    if(this.focus){
      const d=p.clone().add(this.offset).distanceToSquared(this.focus)
      if(d<=(size+focusRadius)**2)return -1+d/(size+focusRadius)**2
    }
    p.applyMatrix4(view.toCamera)
    return p.x**2+p.y**2+(p.z+(view.center()||this.options.maxDepth/2))**2
  }
  private trim(blocks:number,triangles:number){
    const order=Array.from(this.blocks,([id,b])=>({id,b,d:this.distance(b.x,b.y,b.z)}))
    order.sort((a,b)=>Number(a.d<0)-Number(b.d<0) || a.b.seen-b.b.seen || b.d-a.d)
    let remaining=this.triangles
    const remove:number[]=[]
    for(const {id,b} of order){
      if(this.blocks.size-remove.length<=blocks && remaining<=triangles)break
      remove.push(id)
      remaining-=b.triangles
    }
    this.discard(remove)
  }
  private discard(ids:number[]){
    for(const id of ids){
      const b=this.blocks.get(id)!
      this.blocks.delete(id)
      this.freeBlocks.push(b.addr)
      this.evicted++
      this.triangles-=b.triangles
      if(b.triangles)this.removed.add(id)
      // Cells in lower neighbors can depend on samples in this block.
      for(const delta of neighbors)this.dirty.add(id-delta)
    }
    const list=new Int32Array(this.heap.buffer,this.blockList,4*this.blocks.size)
    let i=0
    for(const b of this.blocks.values()){list.set([b.addr,b.x,b.y,b.z],i);i+=4}
  }
  // Dense list in the kernels' memory: i32 address, x, y, z each.
  private blockList=0
  private blockCapacity=0
  private addBlock(id:number,b:Block){
    this.blocks.set(id,b)
    const n=this.blocks.size
    if(n>this.blockCapacity){
      const capacity=Math.max(1024,2*this.blockCapacity),at=this.heap.alloc(16*capacity)
      if(this.blockCapacity)new Uint8Array(this.heap.buffer).copyWithin(at,this.blockList,this.blockList+16*this.blockCapacity)
      this.blockList=at
      this.blockCapacity=capacity
    }
    new Int32Array(this.heap.buffer,this.blockList+16*(n-1),4).set([b.addr,b.x,b.y,b.z])
  }
  // Mesh every block changed since the last meshing, and apply the triangle cap.
  flush():Result {
    const patches=this.meshDirty()
    return this.result(this.full?'limit':'ok',0,patches)
  }
  private result(state:string,center:number,patches:Patch[]):Result{
    return {state,center,patches,views:this.views,blocks:this.blocks.size,triangles:this.triangles,
      threads:this.heap.threads,cell:this.options.cell,evicted:this.evicted}
  }
  private dirty=new Set<number>()
  private meshDirty(){
    const patches=new Map<number,Patch>(),limit=this.options.maxTriangles??400000
    while(this.dirty.size){
      for(const [id,patch] of this.meshAll(this.dirty)){
        const b=this.blocks.get(id)!
        const n=patch.positions.length/9
        if(n || b.triangles)patches.set(id,patch)
        this.triangles+=n-b.triangles
        b.triangles=n
      }
      this.dirty.clear()
      if(this.triangles<=limit)break
      if(this.options.rolling)this.trim(Infinity,Math.floor(limit*.9))
      else if(this.canCompact())this.compact()
      else if(this.options.adaptive)this.trim(Infinity,Math.floor(limit*.9))
      else this.full=true
    }
    for(const id of this.removed){
      if(!this.blocks.get(id)?.triangles)patches.set(id,{id,positions:new Float32Array(),stats:new Float32Array()})
    }
    this.removed.clear()
    for(const p of patches.values())this.toWorld(p.positions)
    return [...patches.values()]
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
  // Generation of the block hash table in the kernels' memory.
  private stamp=0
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
