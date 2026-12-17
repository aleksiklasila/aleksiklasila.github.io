import {Vector3} from 'three'
import {View,type Frame} from './frame.ts'

// Outward unit normal and signed distance from the world origin.
export type Surface={normal:number[],offset:number,tolerance:number,tiles:Set<number>}
type Sample={p:Vector3,n:Vector3,view:View}

// 15 cm tiles on the plane, in world coordinates. Never extrapolate one
// tabletop or landing across the entire scene.
function tile(axis:Vector3,p:Vector3){
  const u=axis.y?p.x:p.x*axis.z-p.z*axis.x
  const v=axis.y?p.z:p.y
  return Math.round(u/.15)+2048*Math.round(v/.15)
}

// A broader stencil than a triangle normal tolerates quantized phone depth.
// Avoid estimating a slope across silhouettes or missing measurements.
function surfaces(view:View,far:number,step:number,visit:(p:Vector3,n:Vector3,i:number)=>void){
  const {depth,width:w,height:h}=view.f
  const r=Math.max(1,Math.round(Math.min(w,h)/32))
  const p=new Vector3(),u=new Vector3(),v=new Vector3(),other=new Vector3()
  const P=view.points(depth),at=(k:number,out:Vector3)=>out.set(P[3*k],P[3*k+1],P[3*k+2])
  for(let y=r;y<h-r;y+=step)for(let x=r;x<w-r;x+=step){
    const i=y*w+x,d=depth[i]
    if(!(d>=.3 && d<=far))continue
    const a=depth[i-r],b=depth[i+r],c=depth[i-r*w],e=depth[i+r*w]
    if(!(Math.max(Math.abs(d-a),Math.abs(d-b),Math.abs(d-c),Math.abs(d-e))<.17*d))continue
    at(i,p)
    at(i+r,u).sub(at(i-r,other))
    at(i+r*w,v).sub(at(i-r*w,other))
    u.cross(v).normalize()
    if(u.dot(other.copy(p).sub(view.origin))<0)u.negate()
    visit(p,u,i)
  }
}

// The level of a support surface and its noise, from sorted samples along
// the outward axis. Clutter and blended edges lie between the surface and
// the cameras, at smaller values. Nothing is observed behind the surface,
// so the far side of the peak measures the noise alone, at any scale.
function level(points:{d:number}[]){
  const n=points.length,half=Math.ceil(n/2)
  let low=0,width=Infinity
  for(let a=0;a+half<=n;a++)if(points[a+half-1].d-points[a].d<width){width=points[a+half-1].d-points[a].d;low=a}
  let offset=points[low+(half>>1)].d,sigma=width/1.349
  for(let k=0;k<12;k++){
    // Half-normal: the median distance beyond the level is 0.674 sigma.
    const far=points.filter(s=>s.d>offset && s.d<offset+4*sigma).map(s=>s.d-offset)
    if(far.length<10)break
    far.sort((x,y)=>x-y)
    const next=Math.max(1e-4,far[far.length>>1]*1.4826)
    // The densest window two sigma wide, then its median.
    let start=0,count=0
    for(let a=0,b=0;b<n;b++){
      while(points[b].d-points[a].d>2*next)a++
      if(b-a+1>count){count=b-a+1;start=a}
    }
    const moved=points[start+(count>>1)].d
    const done=Math.abs(next-sigma)<.02*sigma && Math.abs(moved-offset)<.1*next
    sigma=next;offset=moved
    if(done)break
  }
  return {offset,tight:1.349*sigma}
}

// Fit parallel levels separately. Reject coherent slopes (e.g. ramps) and
// require repeated spatial support, not just many pixels from one view.
function fit(samples:Sample[],axis:Vector3,planes:Surface[],weak?:Surface[]){
  const firstPlane=planes.length
  let peak=0
  let candidates=samples.filter(({n})=>axis.dot(n)>.85)
    .map(s=>({...s,d:axis.dot(s.p)})).sort((a,b)=>a.d-b.d)
  for(let pass=0;pass<(weak?8:4) && candidates.length>=50;pass++){
    let start=0,count=0
    for(let a=0,b=0;b<candidates.length;b++){
      while(candidates[b].d-candidates[a].d>.10)a++
      if(b-a+1>count){count=b-a+1;start=a}
    }
    peak=Math.max(peak,count)
    // Levels much smaller than the largest are kept apart as weak
    // candidates, for a caller that can confirm them another way.
    const small=count<Math.max(80,peak*.08) || pass>=4
    if(small && (!weak || count<50))break
    const points=candidates.slice(start,start+count)
    // Clutter on a tabletop lifts the median of the wide window and widens
    // its spread. Measure the level and its noise from the uncluttered side.
    const {offset,tight}=level(points)
    // The wide spread still rejects noisy secondary levels below.
    const spread=points[Math.floor(.75*count)].d-points[Math.floor(.25*count)].d
    const tolerance=Math.min(axis.y?.15:.085,Math.max(.012,tight*2.6))
    candidates=candidates.filter(s=>Math.abs(s.d-offset)>Math.max(.095,tolerance*2))
    if(!small && planes.length>firstPlane && spread>.03)continue
    const observations=new Map<number,Set<View>>(),views=new Set<View>()
    const normal=new Vector3()
    for(const {p,n,d,view} of points){
      if(Math.abs(d-offset)>tolerance || offset-axis.dot(view.origin)<.12)continue
      const k=tile(axis,p)
      if(!observations.has(k))observations.set(k,new Set())
      observations.get(k)!.add(view)
      views.add(view)
      normal.add(n)
    }
    const coherent=normal.length()/count>.9995
    const threshold=coherent?.999:axis.y && spread>.03 && views.size>=6?.94:.97
    if(views.size<3 || normal.normalize().dot(axis)<threshold)continue
    const first=views.values().next().value!
    if(![...views].some(v=>v.origin.distanceTo(first.origin)>.12))continue
    const tiles=new Set<number>()
    let supported=0
    for(const [k,seen] of observations){
      if(seen.size<2)continue
      supported++
      for(const delta of [0,-1,1,-2048,2048])tiles.add(k+delta)
    }
    if(!small && supported>=(tight<.015?8:18))planes.push({normal:axis.toArray(),offset,tolerance,tiles})
    else if(weak && supported>=2)weak.push({normal:axis.toArray(),offset,tolerance,tiles})
  }
}

export function estimateSurfaces(frames:Frame[],far:number,weak?:Surface[]){
  const horizontal:Sample[]=[],vertical:Sample[]=[]
  for(const f of frames){
    const view=new View(f)
    surfaces(view,far,Math.max(1,Math.round(Math.sqrt(f.depth.length/1500))),(p,n)=>{
      const sample={p:p.clone(),n:n.clone(),view}
      if(Math.abs(n.y)>.8)horizontal.push(sample)
      else if(Math.abs(n.y)<.35)vertical.push(sample)
    })
  }
  const planes:Surface[]=[]
  for(const sign of [-1,1])fit(horizontal,new Vector3(0,sign,0),planes,weak)
  // Vote for each vertical orientation independently. Parallel walls
  // reinforce each other but there is no shared rectangular room template.
  for(let pass=0;pass<4 && vertical.length>=100;pass++){
    let best=0,axis=new Vector3()
    for(let degrees=0;degrees<180;degrees+=2){
      const t=degrees*Math.PI/180,norm=new Vector3(Math.cos(t),0,Math.sin(t))
      const bins=new Map<number,number>()
      let score=0
      for(const {p,n} of vertical){
        if(Math.abs(norm.dot(n))<.9)continue
        const k=Math.round(norm.dot(p)*20)
        const old=bins.get(k)??0
        score+=old
        bins.set(k,old+1)
      }
      if(score>best){best=score;axis=norm}
    }
    if(!best)break
    fit(vertical,axis,planes)
    fit(vertical,axis.clone().negate(),planes)
    for(let i=vertical.length-1;i>=0;i--)if(Math.abs(axis.dot(vertical[i].n))>.85){
      vertical[i]=vertical[vertical.length-1]
      vertical.pop()
    }
  }
  return planes
}

export function constrainSurfaces(view:View,planes:Surface[],far:number,labels?:Uint8Array){
  if(!planes.length)return view
  const depth=view.f.depth.slice()
  const targets=planes.map(({normal,offset,tolerance,tiles},index)=>{
    const axis=new Vector3().fromArray(normal)
    return {axis,offset,tolerance,tiles,distance:offset-axis.dot(view.origin),label:index+1}
  })
  surfaces(view,far,1,(p,n,i)=>{
    let best=Infinity
    for(const {axis,offset,distance,label,tolerance,tiles} of targets){
      if(distance<.12 || axis.dot(n)<.8)continue
      const error=axis.dot(p)-offset
      // Behind a large noisy patch a grazing ray can falsely extend the
      // surface. Limit corrections to tiles seen from multiple views.
      const limit=axis.y && error>0 && tolerance>.08?tolerance*1.6:tolerance
      if(Math.abs(error)>=best || Math.abs(error)>limit || !tiles.has(tile(axis,p)))continue
      const d=view.f.depth[i]*distance/(distance+error)
      if(d>=.3 && d<=far && Math.abs(d-view.f.depth[i])<Math.min(.3,2*tolerance)){
        best=Math.abs(error)
        depth[i]=d
        if(labels)labels[i]=label
      }
    }
  })
  return new View({...view.f,depth})
}
