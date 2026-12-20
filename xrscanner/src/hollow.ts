import type {Heap} from './kernels.ts'
import type {Patch} from './fusion.ts'
import {closeSubject,detailMesh} from './detail.ts'
import {paired,type PhotoPairs} from './scale.ts'

// Recesses in an outline shape, such as the inside of a cup.
//
// No outline shows a recess, so a visual hull closes it with a dome. One pixel
// of plain glaze or dark lining says nothing about its depth either, but the
// photos as a whole tell a dome from a cavity. So the choice is between few
// shapes, judged on all pixels together: the hull itself, or the hull emptied
// from above, which leaves a wall of one thickness around it and a base of one
// height below. Upward, because what stands on a support is filled and emptied
// from there; a container on its side keeps its dome.
//
// The photos select the wall and base whose shape explains the largest share of
// their texture (PhotoPairs). A paired t test over the photos then decides
// whether that beats the hull, cross-validated in two folds: every photo
// judges the shape chosen by the other fold's photos, so trying many shapes
// cannot produce a gain by chance.
// Measured offline 2026-12-19: the cup prefers the cavity (t 16, withheld
// photos 9), both kettlebells and the bottle reject every one (t -4 to -21).

// A cleaned subject field (negative inside) on its grid.
export interface Solid {field:Float32Array,nx:number,ny:number,nz:number,x:number,z:number,step:number,floor:number}
export interface HollowLog {tried:number,wall?:number,base?:number,gain?:number,t?:number,lost?:number,taken?:boolean,ms:number}

// Voxels of a trial at most: a compute budget, a quarter of the hull's own.
const trialVoxels=2**19

// `map` is the scene with the hull `whole` in it, scored as `current`.
export async function hollow(pairs:PhotoPairs,heap:Heap,map:Map<number,Patch>,whole:Patch,solid:Solid,current:Float32Array<ArrayBuffer>,cell:number,adaptive:boolean,positions:(m:Map<number,Patch>)=>Float32Array){
  const started=performance.now(),{field,nx,ny,nz,step,floor}=solid,n=field.length,log:HollowLog={tried:0,ms:0}
  const F=heap.space('hollow-field',4*n),D=heap.space('hollow-distance',4*n),O=heap.space('hollow-out',4*n),S=heap.space('hollow-scratch',16*Math.max(nx,ny,nz)+16)
  new Float32Array(heap.buffer,F,n).set(field)
  heap.kernels.slice_distance(F,nx,ny,nz,D,S)
  // The outline is a staircase of voxels. Smooth its distance as the hull
  // itself is (cleanSubject), which leaves a straight slope unchanged.
  heap.kernels.smooth_levels(D,nx,ny,nz,O,S)
  heap.kernels.smooth_levels(O,nx,ny,nz,D,S)
  // The highest slice with a cavity inside each wall.
  const deepest=new Float32Array(heap.buffer,S,ny).slice(),reach=deepest.reduce((a,b)=>Math.max(a,b),0)
  const top=(wall:number)=>{let j=ny-1;while(j>=0 && deepest[j]<=wall)j--;return j}
  // Trials only rank shapes, so a large grid is tried at half its resolution.
  let grid={F,D,nx,ny,nz,n,r:1}
  if(n>trialVoxels){
    const [x,y,z]=[nx,ny,nz].map(m=>Math.ceil(m/2)),m=x*y*z
    grid={F:heap.space('hollow-field-half',4*m),D:heap.space('hollow-distance-half',4*m),nx:x,ny:y,nz:z,n:m,r:2}
    heap.kernels.halve_field(F,nx,ny,nz,grid.F);heap.kernels.halve_field(D,nx,ny,nz,grid.D)
  }
  // A trial is only rendered, so it need not be one closed piece.
  const mesh=(wall:number,base:number,trial:boolean)=>{
    const {F:f,D:e,nx:x,ny:y,nz:z,n:m,r}=trial?grid:{F,D,nx,ny,nz,n,r:1}
    heap.kernels.hollow_field(f,e,x,y,z,wall,base/r,1,O,S)
    const out=new Float32Array(heap.buffer,O,m).slice()
    if(!trial && !closeSubject(out,x,y,z))return
    const t=detailMesh({step:step*r,x:solid.x/r,y:0,z:solid.z/r,w:x,h:y,l:z,field:out,support:new Uint8Array(m).fill(255),floor,threshold:0},!trial && adaptive)
    return t && {id:whole.id,positions:t.positions,stats:t.stats} as Patch
  }
  const place=(m:Patch)=>{const trial=new Map(map);trial.set(m.id,m);return trial}
  // Trials compare with the hull at their own resolution.
  const plain=grid.r>1 && mesh(Infinity,0,true)
  if(plain)pairs.render(positions(place(plain)))
  const reference=plain?await pairs.score([1]):current
  // Gain of each photo by shape. Walls in voxels, bases as voxel levels.
  interface Trial {wall:number,base:number,gains:number[]}
  const trials=new Map<string,Trial>()
  const score=async(wall:number,base:number)=>{
    if(!(wall>=grid.r) || wall>=reach || base<1 || base>=top(wall))return
    const key=wall.toFixed(2)+'/'+base.toFixed(1)
    let trial=trials.get(key)
    if(!trial){
      const m=mesh(wall,base,true)
      if(m)pairs.render(positions(place(m)))
      trial={wall,base,gains:m?pairs.gains(reference,await pairs.score([1])):[]}
      trials.set(key,trial)
    }
    return trial
  }
  // Mean gain over the photos of a fold: 0 or 1 every other one, 2 all.
  const value=(t:Trial|undefined,fold:number)=>{
    let sum=0,count=0
    t?.gains.forEach((g,i)=>{if(fold===2 || i%2===fold){sum+=g;count++}})
    return count?sum/count:-Infinity
  }
  // Walls in octaves with four bases each, then per fold the neighbors of the
  // best at half the spacing down to a voxel.
  const spacing=top(grid.r)/4
  for(let wall=1.5*grid.r;wall<reach;wall*=2)for(let b=0;b<4;b++)await score(wall,Math.max(1,b*top(wall)/4))
  const ladder=[...trials.values()]
  const search=async(fold:number)=>{
    let best:Trial|undefined
    const consider=(t?:Trial)=>{if(value(t,fold)>Math.max(0,value(best,fold)))best=t}
    ladder.forEach(consider)
    if(best)for(let ratio=Math.SQRT2,d=spacing/2;d>=grid.r;d/=2,ratio=Math.sqrt(ratio)){
      const {wall,base}=best as Trial
      for(const w of [wall*ratio,wall/ratio])consider(await score(w,base))
      for(const b of [base+d,base-d])consider(await score((best as Trial).wall,Math.max(1,b)))
    }
    return best as Trial|undefined
  }
  const best=await search(2)
  let result:{patch:Patch,scored:Float32Array<ArrayBuffer>}|undefined
  if(best){
    // Each photo judges the shape that the other fold chose.
    const picks=[await search(1),await search(0)]
    const judged=best.gains.map((_,i)=>picks[i%2]?.gains[i]??0),{mean,t}=paired(judged)
    Object.assign(log,{wall:best.wall*step,base:best.base*step,gain:mean,t,taken:false})
    const patch=t>=2 && mesh(best.wall,best.base,false)
    if(patch){
      pairs.render(positions(place(patch)))
      const scored=await pairs.score([1])
      log.taken=pairs.gain(current,scored).mean>0
      if(log.taken)result={patch,scored}
    }
  }
  log.tried=trials.size
  log.ms=Math.round(performance.now()-started)
  return {log,result}
}
