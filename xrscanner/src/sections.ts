import {Vector3} from 'three'
import {View,type Frame} from './frame.ts'
import type {Recording} from './recording.ts'
import {Heap,JOB_VOTES} from './kernels.ts'

export type Section={start:number,end:number} // original frame IDs, exclusive end

// Keep the same discontinuities as live tracking. Test consecutive recorded
// poses even when an input is excluded from training or skipped by the worker.
export function sections(recording:Recording){
  const parts:Section[]=[]
  const {packets}=recording
  let start=0
  for(let i=1;i<packets.length;i++){
    const a=packets[i-1].entry,b=packets[i].entry
    const step=Math.hypot(...[12,13,14].map(k=>a.pose[k]-b.pose[k]))
    if(b.interrupted || b.time-a.time>1800 || step>.45){
      parts.push({start,end:i})
      start=i
    }
  }
  parts.push({start,end:packets.length})
  return parts
}

// Test a measurement against other viewpoints from the same tracking run.
// Closer returns may just hide this point. Only rays going through it vote
// against it. Neither this test nor the section score uses the room size.
// The kernel (wasm/src/lib.rs votes) runs in the given heap; reference depth
// is copied into it once per view.
function votes(heap:Heap,view:View,refs:View[],far:number,step:number,visit:(i:number,agree:number,clear:number)=>void){
  const {depth}=view.f
  const others=refs.filter(v=>v.origin.distanceTo(view.origin)>.12)
  const depths=others.map(v=>heap.copy(v.f.depth))
  const V=heap.space('vote-view',50*8),D=heap.space('vote-depth',depth.length*4),
    R=heap.space('vote-refs',Math.max(1,others.length)*52*8),O=heap.space('vote-out',Math.ceil(depth.length/step)*4)
  const buffer=heap.buffer,params=new Float64Array(buffer,V,50)
  params.set(view.toViewUV.elements,0)
  params.set(view.invProjection.elements,16)
  params.set(view.toWorld.elements,32)
  params[48]=view.f.width;params[49]=view.f.height
  new Float32Array(buffer,D,depth.length).set(depth)
  const records=new Float64Array(buffer,R,others.length*52)
  for(const [k,v] of others.entries()){
    records.set(v.toCamera.elements,k*52)
    records.set(v.f.projection,k*52+16)
    records.set(v.f.uv,k*52+32)
    records[k*52+48]=v.f.width;records[k*52+49]=v.f.height;records[k*52+50]=depths[k]
  }
  // Measurements are independent: split them between the threads.
  const n=Math.ceil(depth.length/step),size=512,chunks=Math.ceil(n/size)
  heap.parallel(JOB_VOTES,[chunks,V,D,R,others.length,step,far,O,size],chunks)
  const counts=new Uint16Array(heap.buffer,O,n*2)
  for(let k=0,i=0;k<n;k++,i+=step){
    if(!(depth[i]>=.3 && depth[i]<=far))continue
    visit(i,counts[2*k],counts[2*k+1])
  }
}

// Reference depth is copied into the heap once: pass the same heap only
// while the references stay unchanged.
export function filterForeground(view:View,refs:View[],far:number,heap=new Heap()){
  const depth=view.f.depth.slice()
  let rejected=0
  votes(heap,view,refs,far,1,(i,agree,clear)=>{
    if(clear>=3 && clear>2*agree && agree<3){depth[i]=0;rejected++}
  })
  return {depth,rejected}
}

// Count distinct supported 10 cm bins. A long stationary sequence or a
// single very noisy frame should not win just by generating more points.
function coverage(refs:View[],far:number){
  const bins=new Set<number>(),heap=new Heap(),p=new Vector3()
  for(const view of refs){
    const step=Math.max(1,Math.ceil(view.f.depth.length/1000)),{depth,width}=view.f
    votes(heap,view,refs,far,step,(i,agree,clear)=>{
      if(agree>=2 && agree>=clear){
        view.point(i%width,Math.floor(i/width),depth[i],p)
        bins.add(Math.round(10*p.x)+2048*(Math.round(10*p.y)+2048*Math.round(10*p.z)))
      }
    })
  }
  return bins.size
}

export async function planReplay(recording:Recording,far:number,choice='auto',include: (id:number)=>boolean=()=>true){
  const parts=sections(recording)
  const whole={start:0,end:recording.length,references:[] as Frame[],section:0}
  if(choice==='all')return whole
  if(choice==='auto' && parts.length===1)choice='1'
  if(choice!=='auto' && !parts[Number(choice)-1])throw Error('Unknown replay section')
  let best=whole,score=0
  for(const [index,part] of parts.entries()){
    if(choice!=='auto' && Number(choice)!==index+1)continue
    const ids:number[]=[]
    let largest=1
    for(let i=part.start;i<part.end;i++){
      if(!include(i))continue
      ids.push(i)
      const e=recording.packets[i].entry
      largest=Math.max(largest,e.width*e.height)
    }
    // At most 32 reference frames and 8 MiB of float depth per candidate.
    const limit=Math.min(32,Math.floor(2**21/largest))
    const stride=Math.max(1,Math.ceil(ids.length/limit))
    const references=await Promise.all(ids.filter((_,i)=>i%stride===0).map(i=>recording.frame(i)))
    const candidate={...part,references,section:index+1}
    if(choice!=='auto')return candidate
    const supported=coverage(references.map(f=>new View(f)),far)
    if(supported>score){best=candidate;score=supported}
  }
  return best
}
