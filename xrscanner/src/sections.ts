import {Vector3} from 'three'
import {View,type Frame} from './frame.ts'
import type {Recording} from './recording.ts'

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
function votes(view:View,refs:View[],far:number,step:number,visit:(i:number,p:Vector3,agree:number,clear:number)=>void){
  const {depth,width}=view.f
  const others=refs.filter(v=>v.origin.distanceTo(view.origin)>.12)
  const p=new Vector3(),q=new Vector3()
  for(let i=0;i<depth.length;i+=step){
    const d=depth[i]
    if(!(d>=.3 && d<=far))continue
    view.point(i%width,Math.floor(i/width),d,p)
    let agree=0,clear=0
    for(const v of others){
      q.copy(p).applyMatrix4(v.toCamera)
      if(q.z>-.3 || q.z< -far)continue
      const k=v.pixel(q.x,q.y,q.z)
      if(k<0)continue
      const z=v.f.depth[k]
      if(!(z>=.3 && z<=far))continue
      const tolerance=Math.max(.05,.035*z)
      if(Math.abs(z+q.z)<tolerance)agree++
      else if(z+q.z>tolerance)clear++
    }
    visit(i,p,agree,clear)
  }
}

export function filterForeground(view:View,refs:View[],far:number){
  const depth=view.f.depth.slice()
  let rejected=0
  votes(view,refs,far,1,(i,_,agree,clear)=>{
    if(clear>=3 && clear>2*agree && agree<3){depth[i]=0;rejected++}
  })
  return {depth,rejected}
}

// Count distinct supported 10 cm bins. A long stationary sequence or a
// single very noisy frame should not win just by generating more points.
function coverage(refs:View[],far:number){
  const bins=new Set<number>()
  for(const view of refs){
    const step=Math.max(1,Math.ceil(view.f.depth.length/1000))
    votes(view,refs,far,step,(_,p,agree,clear)=>{
      if(agree>=2 && agree>=clear){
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
