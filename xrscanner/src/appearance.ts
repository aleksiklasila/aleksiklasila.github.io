import {View} from './frame.ts'
import type {Reference} from './reference.ts'
import {renderDepth} from './raster.ts'
import type {Patch} from './fusion.ts'

type Pair={frame:Reference,view:View,fg:Uint32Array,bg:Uint32Array,samples:number[],before:number,neural:boolean}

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

// Render the initial mesh into each paired image to obtain approximate
// foreground and nearby background labels. Train on the interior of
// each region and leave uncertain edge pixels out of the color counts.
export function learnAppearance(frames:Reference[],mesh:Patch){
  const pairs:Pair[]=[],positive=new Uint32Array(4097),negative=new Uint32Array(4097)
  const updated=frames.slice()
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
    for(let i=0;i<f.colors.length;i++){
      const c=f.colors[i]
      if(!c)continue
      const u=(i%f.width+.5)/f.width,v=(Math.floor(i/f.width)+.5)/f.height
      const x=Math.floor((m[0]*u+m[4]*v+m[12])*w),y=Math.floor((m[1]*u+m[5]*v+m[13])*h)
      if(x<x0-radius || x>x1+radius || y<y0-radius || y>y1+radius)continue
      samples.push(i)
      if(x<4 || y<4 || x>=w-4 || y>=h-4)continue
      const p=x+w*y
      const sum=Number(!!depth[p])+Number(!!depth[p-4])+Number(!!depth[p+4])+
        Number(!!depth[p-4*w])+Number(!!depth[p+4*w])
      if(sum>=4){fg[c]++;positive[c]++}
      if(!sum){bg[c]++;negative[c]++}
    }
    // A salient object in a photo may be unrelated to the geometry.
    // Only use a supplied model mask if it overlaps this subject.
    let both=0,either=0
    if(f.mask)for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
      const a=depth[x+y*w]>0,b=f.mask[Math.floor((y+.5)*320/h)*320+Math.floor((x+.5)*320/w)]>=128
      if(a && b)both++
      if(a || b)either++
    }
    pairs.push({frame:f,view,fg,bg,samples,before,neural:both>.5*either})
  }
  if(pairs.length<10)return

  for(const {frame,fg,bg,samples,neural} of pairs){
    const prediction=new Float32Array(frame.depth.length).fill(-1)
    for(const i of samples){
      // A color seen only once in one view is weak evidence. Pool the
      // scan's histograms with extra weight on this camera's illumination.
      const c=frame.colors![i],a=fg[c]+positive[c]*.15,b=bg[c]+negative[c]*.15
      // Balance the larger background sample and calibrate equal counts
      // near the occupancy threshold. -1 leaves the original vote alone.
      if(a+b>=2)prediction[i]=(a+.5)/(a+.5+.2*(b+.5))
    }
    updated[frames.indexOf(frame)]={...frame,prediction,mask:neural?frame.mask:undefined}
  }
  return {
    frames:updated,
    modelViews:pairs.filter(p=>p.neural).length,
    improves(candidate:Patch){
      let gain=0,wins=0
      for(const {frame,view,before} of pairs){
        const {w,h}=frame.gray!
        const after=contrast(frame,renderDepth(view,candidate.positions,w,h))
        if(after===undefined)return false
        const delta=after-before
        gain+=Math.max(-5,Math.min(5,delta))
        if(delta>0)wins++
      }
      return wins>pairs.length*.55 && gain>pairs.length*.25
    }
  }
}
