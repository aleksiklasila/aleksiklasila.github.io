import {Vector3} from 'three'
import {View,type Frame} from './frame.ts'
import type {Recording} from './recording.ts'
import type {Section} from './sections.ts'

export type Reference=Frame & {
  id?:number,colors?:Uint16Array,gray?:{w:number,h:number,data:Uint8Array},
  prediction?:Float32Array,mask?:Uint8Array
}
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
    out[i]=1+((a[k]>>4)*256+(a[k+1]>>4)*16+(a[k+2]>>4))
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
  const budget=16*1024**2
  let count=Math.min(64,ids.length),size=0
  for(let k=0;k<count;k++){
    const id=ids[Math.floor((k+.5)*ids.length/count)]
    const f=await r.frame(id)
    if(size+f.depth.length*6>budget)break
    try{
      const pixels=await decode(r.packets[id].photo!)
      const {width:w,height:h,data}=pixels
      const bytes=f.depth.length*6+w*h
      // Spread even a smaller sample across the orbit on devices with
      // large depth maps. Retain the hard cap if dimensions later change.
      if(!refs.length)count=Math.min(count,Math.floor(budget/bytes))
      size+=bytes
      if(size>budget)break
      const gray=new Uint8Array(w*h)
      for(let i=0;i<gray.length;i++)gray[i]=(data[i*4]+2*data[i*4+1]+data[i*4+2])>>2
      refs.push({...f,id,colors:colors(f,pixels),gray:{w,h,data:gray}})
    }catch{ /* Missing or undecodable images can still use depth-only fusion. */ }
  }
  return refs
}

// Sweep a small range around an already detected support plane. Compare
// the same texture at two poses using normalized luminance correlation.
// Each pair votes once, regardless of how much of the plane it sees.
export function textureHeight(frames:Reference[],floor:number){
  const views=frames.filter(f=>f.gray).map(f=>new View(f))
  const heights:number[]=[]
  const p=new Vector3(),q=new Vector3(),ray=new Vector3()
  for(let i=0;i<views.length;i++){
    const a=views[i],f=a.f as Reference
    const b=views.slice(i+1,i+5).find(v=>{
      const distance=v.origin.distanceTo(a.origin)
      return distance>.08 && distance<.32
    })
    if(!b || a.origin.y-floor<.15)continue
    const g=(b.f as Reference).gray!,m=b.f.projection
    const cost=Array.from({length:33},()=>({n:0,x:0,y:0,xx:0,xy:0,yy:0}))
    const im=f.gray!,uv=a.toViewUV.elements
    for(let k=0;k<f.depth.length;k+=7){
      const d=f.depth[k]
      if(!(d>=.3 && d<1.2))continue
      const u=k%f.width,v=Math.floor(k/f.width)
      a.point(u,v,d,p)
      if(Math.abs(p.y-floor)>.035)continue
      const s=(u+.5)/f.width,t=(v+.5)/f.height
      const ix=Math.floor((uv[0]*s+uv[4]*t+uv[12])*im.w)
      const iy=Math.floor((uv[1]*s+uv[5]*t+uv[13])*im.h)
      if(ix<0 || iy<0 || ix>=im.w || iy>=im.h)continue
      const x=im.data[ix+iy*im.w]
      ray.copy(p).sub(a.origin).divideScalar(p.y-a.origin.y)
      q.copy(a.origin).addScaledVector(ray,floor-a.origin.y).applyMatrix4(b.toCamera)
      const pixel=b.pixel(q.x,q.y,q.z)
      if(q.z>=-.2 || pixel<0 || Math.abs(b.f.depth[pixel]+q.z)>.065)continue
      for(let j=0;j<cost.length;j++){
        q.copy(a.origin).addScaledVector(ray,floor-a.origin.y+(j-16)*.002).applyMatrix4(b.toCamera)
        const u=Math.floor(g.w*.5*(1+(m[0]*q.x+m[4]*q.y)/-q.z-m[8]))
        const v=Math.floor(g.h*.5*(1-(m[1]*q.x+m[5]*q.y)/-q.z+m[9]))
        if(u<0 || v<0 || u>=g.w || v>=g.h)continue
        const y=g.data[u+g.w*v],c=cost[j]
        c.n++;c.x+=x;c.y+=y;c.xx+=x*x;c.xy+=x*y;c.yy+=y*y
      }
    }
    const scores=cost.map(({n,x,y,xx,xy,yy})=>{
      const variance=Math.sqrt((xx*n-x*x)*(yy*n-y*y))
      return n>90 && variance>16*n*n?(xy*n-x*y)/variance:0
    })
    const best=Math.max(...scores),index=scores.indexOf(best)
    if(best>.5 && index>0 && index<32 && best-Math.min(...scores)>.06)
      heights.push((index-16)*.002)
  }
  heights.sort((a,b)=>a-b)
  const offset=heights[heights.length>>1]
  if(heights.length>=6 && heights.filter(h=>Math.abs(h-offset)<=.006).length>=heights.length*.6)
    return floor+offset
}
