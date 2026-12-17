import {Vector3} from 'three'
import {View,type Frame} from './frame.ts'
import type {Recording} from './recording.ts'
import type {Section} from './sections.ts'

export type Reference=Frame & {
  id?:number,
  // The recorded JPEG, for the object silhouettes (objects.ts).
  photo?:Blob,colors?:Uint16Array,gray?:{w:number,h:number,data:Uint8Array,color?:Uint16Array},
  prediction?:Float32Array,mask?:Uint8Array,
  // Foreground probability at photo resolution, 0-255. 255 marks unknown.
  likelihood?:Uint8Array,
  // Agreement of this view's depth with the consensus silhouette, 0-1.
  trust?:number
}

// Same 12-bit color code as the depth-resolution samples, 0 for missing.
export const quantize=(r:number,g:number,b:number)=>1+((r>>4)*256+(g>>4)*16+(b>>4))
type Pixels={width:number,height:number,data:Uint8Array|Uint8ClampedArray}

async function browserPixels(blob:Blob):Promise<Pixels>{
  const image=await createImageBitmap(blob)
  try{
    const {width,height}=image
    if(width*height>1024*1024)throw Error('Large reference image')
    const canvas=document.createElement('canvas')
    canvas.width=width;canvas.height=height
    const ctx=canvas.getContext('2d')!
    ctx.drawImage(image,0,0)
    return ctx.getImageData(0,0,width,height)
  }finally{image.close()}
}

// Keep only quantized color at the original depth pixels. A photo and
// depth must belong to exactly the same camera pose, even for cropped UVs.
function colors(f:Frame,image:Pixels){
  const m=new View(f).toViewUV.elements
  const out=new Uint16Array(f.depth.length)
  for(let i=0;i<out.length;i++){
    const u=(i%f.width+.5)/f.width,v=(Math.floor(i/f.width)+.5)/f.height
    const x=Math.floor((m[0]*u+m[4]*v+m[12])*image.width)
    const y=Math.floor((m[1]*u+m[5]*v+m[13])*image.height)
    if(x<0 || y<0 || x>=image.width || y>=image.height)continue
    const k=4*(x+y*image.width),a=image.data
    out[i]=quantize(a[k],a[k+1],a[k+2])
  }
  return out
}

export function closeRange(frames:Frame[]){
  if(frames.length<10)return false
  let near=0,n=0
  for(const f of frames)for(let k=0;k<f.depth.length;k+=31){
    if(f.depth[k]>=.3 && f.depth[k]<.9)near++
    n++
  }
  return near>=n*.4
}

export async function photoReferences(r:Recording,plan:Section,
    include:(id:number)=>boolean=()=>true,decode:(photo:Blob)=>Promise<Pixels>=browserPixels){
  const refs:Reference[]=[]
  if(!r.images)return refs
  const ids:number[]=[]
  for(let i=plan.start;i<plan.end;i++)if(r.packets[i].photo && include(i))ids.push(i)
  // Photo-resolution color sharpens silhouettes well beyond the depth grid.
  const budget=32*1024**2
  let count=Math.min(64,ids.length),size=0
  for(let k=0;k<count;k++){
    const id=ids[Math.floor((k+.5)*ids.length/count)]
    const f=await r.frame(id)
    if(size+f.depth.length*6>budget)break
    try{
      const pixels=await decode(r.packets[id].photo!)
      const {width:w,height:h,data}=pixels
      const bytes=f.depth.length*6+w*h*3
      // Spread even a smaller sample across the orbit on devices with
      // large depth maps. Retain the hard cap if dimensions later change.
      if(!refs.length)count=Math.min(count,Math.floor(budget/bytes))
      size+=bytes
      if(size>budget)break
      const gray=new Uint8Array(w*h),color=new Uint16Array(w*h)
      for(let i=0;i<gray.length;i++){
        gray[i]=(data[i*4]+2*data[i*4+1]+data[i*4+2])>>2
        color[i]=quantize(data[i*4],data[i*4+1],data[i*4+2])
      }
      refs.push({...f,id,photo:r.packets[id].photo,colors:colors(f,pixels),gray:{w,h,data:gray,color}})
    }catch{ /* Missing or undecodable images can still use depth-only fusion. */ }
  }
  return refs
}

// Sweep a small range around an already detected support plane. Compare
// the same texture at two poses using normalized luminance correlation.
// Each pair contributes one normalized curve, regardless of how much of
// the plane it sees. Smoothed depth can place a floor 20 mm or more off,
// so search the plane's whole tolerance band in a fixed number of steps.
const bins=33,center=16,step=3
function bilinear(g:{w:number,h:number,data:Uint8Array},x:number,y:number){
  if(!(x>=0 && y>=0 && x<g.w-1 && y<g.h-1))return -1
  const x0=Math.floor(x),y0=Math.floor(y),a=x-x0,b=y-y0,i=x0+y0*g.w,d=g.data
  return (d[i]*(1-a)+d[i+1]*a)*(1-b)+(d[i+g.w]*(1-a)+d[i+g.w+1]*a)*b
}
export function textureHeight(frames:Reference[],floor:number,tolerance:number,votes?:number[]){
  const spacing=tolerance/center
  const views=frames.filter(f=>f.gray).map(f=>new View(f))
  const curves:number[][]=[]
  const p=new Vector3(),q=new Vector3(),ray=new Vector3()
  for(let i=0;i<views.length;i++){
    const a=views[i],f=a.f as Reference
    const b=views.slice(i+1,i+5).find(v=>{
      const distance=v.origin.distanceTo(a.origin)
      return distance>.08 && distance<.32
    })
    if(!b || a.origin.y-floor<.15)continue
    const g=(b.f as Reference).gray!,m=b.f.projection
    const cost=Array.from({length:bins},()=>({n:0,x:0,y:0,xx:0,xy:0,yy:0}))
    const im=f.gray!,uv=a.toViewUV.elements
    for(let k=0;k<f.depth.length;k+=step){
      const d=f.depth[k]
      if(!(d>=.3 && d<1.2))continue
      const u=k%f.width,v=Math.floor(k/f.width)
      a.point(u,v,d,p)
      // Clutter lies only above the support. The tolerance spans about
      // 3.5 standard deviations of plane noise, so admit one above it.
      if(p.y-floor< -tolerance || p.y-floor>tolerance/3.5)continue
      const s=(u+.5)/f.width,t=(v+.5)/f.height
      const ix=Math.floor((uv[0]*s+uv[4]*t+uv[12])*im.w)
      const iy=Math.floor((uv[1]*s+uv[5]*t+uv[13])*im.h)
      if(ix<0 || iy<0 || ix>=im.w || iy>=im.h)continue
      const x=im.data[ix+iy*im.w]
      ray.copy(p).sub(a.origin).divideScalar(p.y-a.origin.y)
      q.copy(a.origin).addScaledVector(ray,floor-a.origin.y).applyMatrix4(b.toCamera)
      const pixel=b.pixel(q.x,q.y,q.z)
      if(q.z>=-.2 || pixel<0 || Math.abs(b.f.depth[pixel]+q.z)>2*tolerance)continue
      for(let j=0;j<cost.length;j++){
        q.copy(a.origin).addScaledVector(ray,floor-a.origin.y+(j-center)*spacing).applyMatrix4(b.toCamera)
        // Interpolate between pixels so 2 mm steps change the sample.
        const y=bilinear(g,g.w*.5*(1+(m[0]*q.x+m[4]*q.y)/-q.z-m[8])-.5,g.h*.5*(1-(m[1]*q.x+m[5]*q.y)/-q.z+m[9])-.5)
        if(y<0)continue
        const c=cost[j]
        c.n++;c.x+=x;c.y+=y;c.xx+=x*x;c.xy+=x*y;c.yy+=y*y
      }
    }
    const scores=cost.map(({n,x,y,xx,xy,yy})=>{
      const variance=Math.sqrt((xx*n-x*x)*(yy*n-y*y))
      return n>200 && variance>16*n*n?(xy*n-x*y)/variance:0
    })
    curves.push(scores)
  }
  const offset=consensusOffset(curves,votes)
  if(offset!==undefined)return floor+offset*spacing
}

// Sum the qualifying correlation curves, centered so a high baseline
// cannot dominate, and refine the peak between bins. More than half of the
// pairs must peak within the half-width of the summed curve, its own
// measure of how sharply texture fixes the level. Returns bins from center.
export function consensusOffset(curves:number[][],votes?:number[]){
  const total=new Float64Array(curves[0]?.length??0),peaks:number[]=[]
  for(const scores of curves){
    const best=Math.max(...scores),index=scores.indexOf(best)
    if(!(best>.5 && index>0 && index<scores.length-1 && best-Math.min(...scores)>.06))continue
    const mean=scores.reduce((a,b)=>a+b,0)/scores.length
    for(let j=0;j<scores.length;j++)total[j]+=scores[j]-mean
    peaks.push(index)
  }
  votes?.push(...peaks.map(i=>i-(total.length>>1)))
  if(peaks.length<6)return
  let J=0,low=Infinity
  for(let j=0;j<total.length;j++){if(total[j]>total[J])J=j;low=Math.min(low,total[j])}
  if(J===0 || J===total.length-1)return
  const half=(total[J]+low)/2
  let left=J,right=J
  while(left>0 && total[left-1]>half)left--
  while(right<total.length-1 && total[right+1]>half)right++
  const width=Math.max(1,(right-left)/2)
  if(peaks.filter(i=>Math.abs(i-J)<=width).length*2<=peaks.length)return
  const a=total[J-1],b=total[J],c=total[J+1],den=a-2*b+c
  const shift=den<0?Math.max(-.5,Math.min(.5,.5*(a-c)/den)):0
  return J+shift-(total.length>>1)
}
