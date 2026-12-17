import {Matrix4} from 'three'
import {View} from './frame.ts'
import {placeTriangles,renderInto} from './raster.ts'
import {Heap,JOB_SCALE} from './kernels.ts'
import type {Reference} from './reference.ts'

// Motion-stereo depth can carry a scale error of its own for a whole
// recording: withheld photos agreed best with a table fused at 0.975 of
// its depth and a dark hallway at about 0.93, while close-ups were right at
// 1. ARCore poses are photo-consistent, so photos fix the scale. Render the
// fused mesh into the photos, scale each photo's rendered depth about its
// camera and warp its time neighbors through it: the share of textured
// 7×7 windows the warp explains (zero-mean NCC, missing geometry counting
// zero) peaks at the depth scale the poses agree with. A single frame's own
// depth gives a biased answer (about 0.98 everywhere), and half-resolution
// photos lose the hallway (0.985 instead of 0.954); the fused mesh at full
// photo resolution does not. Renders and scores run in the kernels
// (render_depth by row bands, scale_score one photo pair per chunk).
// The scale is kept only where it beats the recorded scale consistently
// across photos (a paired t test over the chosen photos, t >= 2): estimates
// within about 0.5 % of 1 on close-ups scatter by about that much and cost
// their outlines more than they gain.
export function photoScale(positions:Float32Array,photos:Reference[],heap=new Heap(false),limit=48){
  const usable=photos.filter(f=>f.gray).sort((a,b)=>(a.id??0)-(b.id??0))
  const triangles=Math.floor(positions.length/9)
  if(usable.length<6 || !triangles)return
  const views=usable.map(f=>new View(f))
  const count=Math.min(limit,usable.length)
  // Each chosen photo and at most one neighbor on each side get a slot.
  const slots=Math.min(usable.length,3*count),bytes=usable.reduce((n,f)=>Math.max(n,f.gray!.w*f.gray!.h),0)
  const line=(n:number)=>Math.ceil(n/64)*64
  const V=placeTriangles(heap,positions)
  const D=heap.space('scale-depth',slots*line(4*bytes)),L=heap.space('scale-gray',slots*line(bytes))
  const slot=new Map<number,number>()
  const render=(j:number)=>{
    let k=slot.get(j)
    if(k===undefined){
      k=slot.size
      const {w,h,data}=usable[j].gray!
      renderInto(heap,V,triangles,views[j],w,h,D+k*line(4*bytes))
      new Uint8Array(heap.buffer,L+k*line(bytes),w*h).set(data)
      slot.set(j,k)
    }
    return k
  }
  // Pairs: each chosen photo with its nearest neighbor on either side in
  // time that is about six degrees of parallax away at its median distance.
  const pairs:[number,number,number,number][]=[]
  for(let c=0;c<count;c++){
    const index=Math.floor((c+.5)*usable.length/count),a=render(index)
    const {w,h}=usable[index].gray!
    const seen=new Float32Array(heap.buffer,D+a*line(4*bytes),w*h).filter(Boolean).sort()
    if(seen.length<100)continue
    const reach=.1*seen[seen.length>>1]
    for(const step of [-1,1])for(let j=index+step;j>=0 && j<usable.length;j+=step){
      if(views[j].origin.distanceTo(views[index].origin)<reach)continue
      const g=usable[j].gray!
      if(g.w===w && g.h===h && slot.size<slots)pairs.push([index,a,j,render(j)])
      break
    }
  }
  if(pairs.length<6)return
  // Pair records, 64 f64 each (lib.rs S_*).
  const P=heap.space('scale-pairs',pairs.length*512)
  const records=new Float64Array(heap.buffer,P,pairs.length*64),toB=new Matrix4()
  for(const [k,[ia,a,ib,b]] of pairs.entries()){
    const {w,h}=usable[ia].gray!,o=64*k
    records.set(views[ia].invProjection.elements,o)
    records.set(toB.copy(views[ib].toCamera).multiply(views[ia].toWorld).elements,o+16)
    records.set(usable[ib].projection,o+32)
    records[o+48]=w;records[o+49]=h
    records[o+50]=L+a*line(bytes);records[o+51]=D+a*line(4*bytes)
    records[o+52]=L+b*line(bytes);records[o+53]=D+b*line(4*bytes)
  }
  // Explained share at each scale over all pairs. Each pair's outputs are
  // padded to whole cache lines, so threads never write one line together.
  let out=new Float64Array(0),stride=0
  const score=(scales:number[])=>{
    const n=scales.length
    stride=line(16*n)
    const S=heap.space('scale-candidates',8*n),O=heap.space('scale-out',pairs.length*stride)
    new Float64Array(heap.buffer,S,n).set(scales)
    heap.parallel(JOB_SCALE,[pairs.length,P,S,n,O,stride],pairs.length)
    out=new Float64Array(heap.buffer,O,pairs.length*stride/8)
    return scales.map((_,k)=>{
      let explained=0,textured=0
      for(let p=0;p<pairs.length;p++){explained+=out[p*stride/8+2*k];textured+=out[p*stride/8+2*k+1]}
      return textured?explained/textured:0
    })
  }
  // Coarse to fine: 3 % steps over ±15 %, then 0.5 % steps around the
  // parabola through the best coarse step and its neighbors.
  const coarse:number[]=[]
  for(let k=-5;k<=5;k++)coarse.push(1+.03*k)
  const values=score(coarse)
  const best=values.indexOf(Math.max(...values))
  if(best===0 || best===coarse.length-1)return {scale:undefined,estimate:coarse[best],t:0,photos:0}
  const center=Math.round(peak(coarse,values,best)/.005)*.005,fine:number[]=[]
  for(let k=-3;k<=3;k++)fine.push(center+.005*k)
  const near=score(fine),J=near.indexOf(Math.max(...near))
  const scale=J===0 || J===fine.length-1?fine[J]:peak(fine,near,J)
  // Gain of each chosen photo (its pairs pooled) at the scale over 1.
  score([1,scale])
  const gain=new Map<number,[number,number,number]>()
  for(const [p,[ia]] of pairs.entries()){
    const o=p*stride/8,g=gain.get(ia)??[0,0,0]
    g[0]+=out[o];g[1]+=out[o+2];g[2]+=out[o+1]
    gain.set(ia,g)
  }
  const d=[...gain.values()].filter(g=>g[2]>0).map(g=>(g[1]-g[0])/g[2])
  const mean=d.reduce((a,b)=>a+b,0)/d.length
  const sd=Math.sqrt(d.reduce((a,b)=>a+(b-mean)**2,0)/Math.max(1,d.length-1))
  const t=sd>0?mean/(sd/Math.sqrt(d.length)):0
  return {scale:t>=2?scale:undefined,estimate:scale,t,photos:d.length}
}

// Vertex of the parabola through samples J - 1, J and J + 1 (equal steps),
// kept within half a step of sample J.
function peak(x:number[],y:number[],J:number){
  const a=y[J-1],b=y[J],c=y[J+1],den=a-2*b+c,step=x[J+1]-x[J]
  return x[J]+(den<0?step*Math.max(-.5,Math.min(.5,.5*(a-c)/den)):0)
}
