import {Vector3} from 'three'
import {View} from './frame.ts'
import type {Reference} from './reference.ts'
import {renderDepth} from './raster.ts'
import {corroborated,openingWitness} from './openings.ts'
import type {Patch} from './fusion.ts'

type Pair={frame:Reference,view:View,fg:Uint32Array,bg:Uint32Array,samples:number[],before:number,neural:boolean,
  fine?:{fg:Uint32Array,bg:Uint32Array},box:number[],trust:number}

// Compare luminance across the projected silhouette, including internal
// openings. Cap the contribution of any one highlight or shadow.
function contrast(frame:Reference,depth:Float32Array){
  const {w,h,data}=frame.gray!
  let sum=0,n=0
  const neighbors=[-1,1,-w,w]
  for(let y=3;y<h-3;y++)for(let x=3;x<w-3;x++){
    const i=x+y*w
    if(!depth[i])continue
    for(const delta of neighbors){
      if(depth[i+delta])continue
      const diff=data[i-delta]+data[i-2*delta]-data[i+2*delta]-data[i+3*delta]
      sum+=Math.min(90,Math.abs(diff)*.5)
      n++
    }
  }
  return n>=80?sum/n:undefined
}

type Subject=Patch & {euler:number}

// Render the initial mesh into each paired image to obtain approximate
// foreground and nearby background labels. Train on the interior of
// each region and leave uncertain edge pixels out of the color counts.
// threshold: height above the support that counts as raised. step: the
// grid spacing, the resolution of the silhouette being learned from.
export function learnAppearance(frames:Reference[],mesh:Subject,scale?:{threshold:number,step:number}){
  const P=mesh.positions
  // Without a detection, use the mesh resolution: surface-net edges span about one step.
  let edge=0
  for(let i=0;i<P.length;i+=9)edge+=Math.hypot(P[i+3]-P[i],P[i+4]-P[i+1],P[i+5]-P[i+2])
  const step=scale?.step??edge/Math.max(1,P.length/9),threshold=scale?.threshold??step
  const pairs:Pair[]=[],positive=new Uint32Array(4097),negative=new Uint32Array(4097)
  const finePositive=new Uint32Array(4097),fineNegative=new Uint32Array(4097)
  const updated=frames.slice()
  const point=new Vector3()
  let floor=Infinity
  for(let i=1;i<mesh.positions.length;i+=3)floor=Math.min(floor,mesh.positions[i])
  for(const f of frames){
    if(!f.gray || !f.colors)continue
    const {w,h}=f.gray
    const view=new View(f),m=view.toViewUV.elements
    const depth=renderDepth(view,mesh.positions,w,h)
    let n=0,x0=w,x1=0,y0=h,y1=0
    for(let i=0;i<depth.length;i++)if(depth[i]){
      const x=i%w,y=Math.floor(i/w)
      x0=Math.min(x0,x);y0=Math.min(y0,y)
      x1=Math.max(x1,x);y1=Math.max(y1,y);n++
    }
    if(n<1000)continue
    const before=contrast(f,depth)
    if(before===undefined)continue
    const radius=Math.sqrt(n)*.35
    const fg=new Uint32Array(4097),bg=new Uint32Array(4097),samples:number[]=[]
    let agree=0,union=0
    for(let i=0;i<f.colors.length;i++){
      const c=f.colors[i]
      if(!c)continue
      const u=(i%f.width+.5)/f.width,v=(Math.floor(i/f.width)+.5)/f.height
      const x=Math.floor((m[0]*u+m[4]*v+m[12])*w),y=Math.floor((m[1]*u+m[5]*v+m[13])*h)
      if(x<x0-radius || x>x1+radius || y<y0-radius || y>y1+radius)continue
      samples.push(i)
      if(x<4 || y<4 || x>=w-4 || y>=h-4)continue
      const p=x+w*y
      // Does this view's own depth see the consensus silhouette?
      const d=f.depth[i]
      const raised=d>=.3 && d<1.5 && view.point(i%f.width,Math.floor(i/f.width),d,point).y>floor+threshold
      if(raised && depth[p])agree++
      if(raised || depth[p])union++
      const sum=Number(!!depth[p])+Number(!!depth[p-4])+Number(!!depth[p+4])+
        Number(!!depth[p-4*w])+Number(!!depth[p+4*w])
      if(sum>=4){fg[c]++;positive[c]++}
      if(!sum){bg[c]++;negative[c]++}
    }
    // The same labels at photo resolution, with a wider uncertain band.
    const fine=f.gray.color?{fg:new Uint32Array(4097),bg:new Uint32Array(4097)}:undefined
    if(fine){
      // Leave out one grid step either side of the projected edge.
      let zs=0,zn=0
      for(let i=0;i<depth.length;i+=7)if(depth[i]){zs+=depth[i];zn++}
      zs/=Math.max(1,zn)
      const color=f.gray.color!,r=Math.max(1,Math.round(step*Math.abs(f.projection[0])*w/2/zs))
      const X0=Math.max(r,Math.floor(x0-radius)),X1=Math.min(w-r-1,Math.ceil(x1+radius))
      const Y0=Math.max(r,Math.floor(y0-radius)),Y1=Math.min(h-r-1,Math.ceil(y1+radius))
      for(let y=Y0;y<=Y1;y+=2)for(let x=X0;x<=X1;x+=2){
        const p=x+w*y,c=color[p]
        const sum=Number(!!depth[p])+Number(!!depth[p-r])+Number(!!depth[p+r])+
          Number(!!depth[p-r*w])+Number(!!depth[p+r*w])
        if(sum===5){fine.fg[c]++;finePositive[c]++}
        if(!sum){fine.bg[c]++;fineNegative[c]++}
      }
    }
    // A salient object in a photo may be unrelated to the geometry.
    // Only use a supplied model mask if it overlaps this subject.
    let both=0,either=0
    if(f.mask)for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
      const a=depth[x+y*w]>0,b=f.mask[Math.floor((y+.5)*320/h)*320+Math.floor((x+.5)*320/w)]>=128
      if(a && b)both++
      if(a || b)either++
    }
    pairs.push({frame:f,view,fg,bg,samples,before,neural:both>.5*either,fine,box:[x0-radius,x1+radius,y0-radius,y1+radius],
      trust:union?agree/union:0})
  }
  if(pairs.length<10)return

  // Relative to a typical view, since smoothed depth never matches exactly.
  const typical=pairs.map(p=>p.trust).sort((a,b)=>a-b)[pairs.length>>1]
  for(const {frame,fg,bg,samples,neural,fine,box,trust:overlap} of pairs){
    const trust=typical>0?Math.min(1,overlap/typical):1
    let likelihood:Uint8Array|undefined
    if(fine){
      const {w,h,color}=frame.gray!
      likelihood=new Uint8Array(w*h).fill(255)
      const X0=Math.max(0,Math.floor(box[0])),X1=Math.min(w-1,Math.ceil(box[1]))
      const Y0=Math.max(0,Math.floor(box[2])),Y1=Math.min(h-1,Math.ceil(box[3]))
      for(let y=Y0;y<=Y1;y++)for(let x=X0;x<=X1;x++){
        const p=x+w*y,c=color![p],a=fine.fg[c]+finePositive[c]*.15,b=fine.bg[c]+fineNegative[c]*.15
        if(a+b>=2)likelihood[p]=Math.round(254*(a+.5)/(a+.5+.2*(b+.5)))
      }
    }
    const prediction=new Float32Array(frame.depth.length).fill(-1)
    for(const i of samples){
      // A color seen only once in one view is weak evidence. Pool the
      // scan's histograms with extra weight on this camera's illumination.
      const c=frame.colors![i],a=fg[c]+positive[c]*.15,b=bg[c]+negative[c]*.15
      // Balance the larger background sample and calibrate equal counts
      // near the occupancy threshold. -1 leaves the original vote alone.
      if(a+b>=2)prediction[i]=(a+.5)/(a+.5+.2*(b+.5))
    }
    updated[frames.indexOf(frame)]={...frame,prediction,likelihood,trust,mask:neural?frame.mask:undefined}
  }
  return {
    frames:updated,
    modelViews:pairs.filter(p=>p.neural).length,
    improves(candidate:Subject){
      // On a single closed exterior, one additional tunnel decreases
      // the Euler characteristic by two. A new opening needs a contrasting
      // rim from separate viewpoints. Sealing one is allowed only when the
      // photos give the old opening no such support.
      const change=mesh.euler-candidate.euler
      if(change!==0 && Math.abs(change)!==2)return false
      const evidence=[]
      let gain=0,wins=0
      for(const {frame,view,before} of pairs){
        const {w,h}=frame.gray!
        const depth=renderDepth(view,candidate.positions,w,h)
        const after=contrast(frame,depth)
        if(after===undefined)return false
        if(change){
          const old=renderDepth(view,mesh.positions,w,h)
          const vote=change>0?openingWitness(view,old,depth):openingWitness(view,depth,old)
          if(vote)evidence.push(vote)
        }
        const delta=after-before
        gain+=Math.max(-5,Math.min(5,delta))
        if(delta>0)wins++
      }
      return wins>pairs.length*.55 && gain>pairs.length*.25 && (!change || corroborated(evidence)===(change>0))
    }
  }
}
