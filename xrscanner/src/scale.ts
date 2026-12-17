import {Matrix4} from 'three'
import {View} from './frame.ts'
import {gpuDevice,storage,readBack,MeshRenderer} from './gpu.ts'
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
// photo resolution does not. Renders and scores run on the GPU (gpu.ts
// MeshRenderer, shaders score and total below).
// The scale is kept only where it beats the recorded scale consistently
// across photos (a paired t test over the chosen photos, t >= 2): estimates
// within about 0.5 % of 1 on close-ups scatter by about that much and cost
// their outlines more than they gain.

// Per pair 64 f32 (P): the scored photo's inverse projection [16], the other
// camera from the scored camera [16], the other projection's terms 0, 1, 4,
// 5, 8, 9. Per pair 8 u32 (PI): width, height, scored photo byte base, its
// depth base, other photo byte base, its depth base. Window centers every
// second pixel; one workgroup scores 16 × 16 centers of one (pair, scale)
// from a shared 37 × 37 tile of the scored photo and the warped other
// photo (11 KiB), and writes its sums of positive NCC and textured windows.
const scoreCode=/* wgsl */`
struct S{groupsX:u32,groupsY:u32,scales:u32,pad:u32}
@group(0) @binding(0) var<storage,read> gray:array<u32>;
@group(0) @binding(1) var<storage,read> depth:array<f32>;
@group(0) @binding(2) var<storage,read> P:array<f32>;
@group(0) @binding(3) var<storage,read> PI:array<u32>;
@group(0) @binding(4) var<storage,read> scales:array<f32>;
@group(0) @binding(5) var<uniform> s:S;
@group(0) @binding(6) var<storage,read_write> partial:array<vec2f>;
const T=37u;
var<workgroup> refT:array<f32,1369>;
var<workgroup> wrpT:array<f32,1369>;
var<workgroup> redE:array<f32,256>;
var<workgroup> redT:array<f32,256>;
fn byteAt(i:u32)->f32{return f32((gray[i>>2u]>>((i&3u)*8u))&255u);}
fn mat(o:u32)->mat4x4f{
  return mat4x4f(P[o],P[o+1u],P[o+2u],P[o+3u],P[o+4u],P[o+5u],P[o+6u],P[o+7u],
    P[o+8u],P[o+9u],P[o+10u],P[o+11u],P[o+12u],P[o+13u],P[o+14u],P[o+15u]);
}
@compute @workgroup_size(16,16,1)
fn score(@builtin(workgroup_id) wg:vec3u,@builtin(local_invocation_id) lid:vec3u,@builtin(local_invocation_index) li:u32){
  let pair=wg.z/s.scales;let k=wg.z%s.scales;
  let sc=scales[k];
  let w=PI[8u*pair];let h=PI[8u*pair+1u];
  let al=PI[8u*pair+2u];let ad=PI[8u*pair+3u];let bl=PI[8u*pair+4u];let bd=PI[8u*pair+5u];
  let o=64u*pair;
  let ip=mat(o);let tb=mat(o+16u);
  let m0=P[o+32u];let m1=P[o+33u];let m4=P[o+34u];let m5=P[o+35u];let m8=P[o+36u];let m9=P[o+37u];
  let wf=f32(w);let hf=f32(h);
  let x0=wg.x*32u;let y0=wg.y*32u;
  for(var t=li;t<T*T;t+=256u){
    let tx=x0+t%T;let ty=y0+t/T;
    var a=0.0;var v=-1.0;
    if(tx<w && ty<h){
      let i=ty*w+tx;
      a=byteAt(al+i);
      let d=depth[ad+i]*sc;
      if(d!=0.0){
        let q=ip*vec4f(2.0*(f32(tx)+0.5)/wf-1.0,1.0-2.0*(f32(ty)+0.5)/hf,0.0,1.0);
        let p=tb*vec4f(-q.x/q.z*d,-q.y/q.z*d,-d,1.0);
        if(p.z< -0.05){
          let x=wf*0.5*(1.0+(m0*p.x+m4*p.y)/(-p.z)-m8)-0.5;
          let y=hf*0.5*(1.0-(m1*p.x+m5*p.y)/(-p.z)+m9)-0.5;
          if(x>=0.0 && y>=0.0 && x<wf-1.0 && y<hf-1.0){
            // Visible in the other photo: its rendered depth at the same
            // scale agrees within a few percent.
            let other=depth[bd+u32(floor(y+0.5))*w+u32(floor(x+0.5))]*sc;
            if(other!=0.0 && abs(other+p.z)<=0.03*(-p.z)){
              let xi=u32(x);let yi=u32(y);let fx=x-f32(xi);let fy=y-f32(yi);
              let b=bl+yi*w+xi;
              v=(byteAt(b)*(1.0-fx)+byteAt(b+1u)*fx)*(1.0-fy)+(byteAt(b+w)*(1.0-fx)+byteAt(b+w+1u)*fx)*fy;
            }
          }
        }
      }
    }
    refT[t]=a;wrpT[t]=v;
  }
  workgroupBarrier();
  // The window centered at (x0 + 3 + 2·lx, y0 + 3 + 2·ly).
  var e=0.0;var tex=0.0;
  let cx=x0+3u+2u*lid.x;let cy=y0+3u+2u*lid.y;
  if(cx+3u<w && cy+3u<h){
    let c0=2u*lid.y*T+2u*lid.x;
    var a=0.0;var aa=0.0;var b=0.0;var bb=0.0;var ab=0.0;var bad=false;
    for(var dy=0u;dy<7u;dy++){for(var dx=0u;dx<7u;dx++){
      let tt=c0+dy*T+dx;let av=refT[tt];let bv=wrpT[tt];
      a+=av;aa+=av*av;
      if(bv<0.0){bad=true;}else{b+=bv;bb+=bv*bv;ab+=av*bv;}
    }}
    let n=49.0;let floorVar=n*n*25.0;
    let va=aa*n-a*a;
    // Textureless windows say nothing about geometry; a textured window the
    // warp cannot fill explains nothing.
    if(va>=floorVar){
      tex=1.0;
      if(!bad){let vb=bb*n-b*b;if(vb>=floorVar){e=max(0.0,(ab*n-a*b)/sqrt(va*vb));}}
    }
  }
  redE[li]=e;redT[li]=tex;
  workgroupBarrier();
  for(var step=128u;step>0u;step>>=1u){
    if(li<step){redE[li]+=redE[li+step];redT[li]+=redT[li+step];}
    workgroupBarrier();
  }
  if(li==0u){partial[wg.z*s.groupsX*s.groupsY+wg.y*s.groupsX+wg.x]=vec2f(redE[0],redT[0]);}
}

// Sums of each (pair, scale) over its workgroups, in a fixed order.
@group(0) @binding(0) var<storage,read> parts:array<vec2f>;
@group(0) @binding(1) var<uniform> ts:S;
@group(0) @binding(2) var<storage,read_write> totals:array<vec2f>;
var<workgroup> acc:array<vec2f,256>;
@compute @workgroup_size(256,1,1)
fn total(@builtin(workgroup_id) wg:vec3u,@builtin(local_invocation_index) li:u32){
  let n=ts.groupsX*ts.groupsY;
  var sum=vec2f(0.0);
  for(var i=li;i<n;i+=256u){sum+=parts[wg.x*n+i];}
  acc[li]=sum;
  workgroupBarrier();
  for(var step=128u;step>0u;step>>=1u){
    if(li<step){acc[li]+=acc[li+step];}
    workgroupBarrier();
  }
  if(li==0u){totals[wg.x]=acc[0];}
}`
const pipelines=new WeakMap<GPUDevice,{score:GPUComputePipeline,total:GPUComputePipeline}>()

export async function photoScale(positions:Float32Array,photos:Reference[],limit=48){
  const usable=photos.filter(f=>f.gray).sort((a,b)=>(a.id??0)-(b.id??0))
  const triangles=Math.floor(positions.length/9)
  if(usable.length<6 || !triangles)return
  const d=await gpuDevice()
  let p=pipelines.get(d)
  if(!p){
    const module=d.createShaderModule({code:scoreCode})
    p={score:d.createComputePipeline({layout:'auto',compute:{module,entryPoint:'score'}}),
      total:d.createComputePipeline({layout:'auto',compute:{module,entryPoint:'total'}})}
    pipelines.set(d,p)
  }
  const views=usable.map(f=>new View(f))
  const count=Math.min(limit,usable.length)
  // Each chosen photo and at most one neighbor on each side get a slot.
  const slots=Math.min(usable.length,3*count),pixels=usable.reduce((n,f)=>Math.max(n,f.gray!.w*f.gray!.h),0)
  const renderer=new MeshRenderer(d,positions),depth=storage(d,4*slots*pixels),mvp=new Matrix4()
  const slot=new Map<number,number>()
  const render=(encoder:GPUCommandEncoder,j:number)=>{
    let k=slot.get(j)
    if(k===undefined){
      k=slot.size
      const {w,h}=usable[j].gray!
      renderer.render(encoder,mvp.fromArray(usable[j].projection).multiply(views[j].toCamera).elements,w,h,depth,k*pixels)
      slot.set(j,k)
    }
    return k
  }
  // The chosen photos first: their median mesh distance sets the baseline.
  const chosen:number[]=[]
  const first=d.createCommandEncoder()
  for(let c=0;c<count;c++){const index=Math.floor((c+.5)*usable.length/count);chosen.push(index);render(first,index)}
  d.queue.submit([first.finish()])
  const rendered=new Float32Array(await readBack(d,depth,4*count*pixels))
  // Pairs: each chosen photo with its nearest neighbor on either side in
  // time that is about six degrees of parallax away at its median distance.
  const pairs:[number,number,number,number][]=[]
  const second=d.createCommandEncoder()
  for(const index of chosen){
    const a=slot.get(index)!,{w,h}=usable[index].gray!
    const seen=rendered.subarray(a*pixels,a*pixels+w*h).filter(Boolean).sort()
    if(seen.length<100)continue
    const reach=.1*seen[seen.length>>1]
    for(const step of [-1,1])for(let j=index+step;j>=0 && j<usable.length;j+=step){
      if(views[j].origin.distanceTo(views[index].origin)<reach)continue
      const g=usable[j].gray!
      if(g.w===w && g.h===h && (slot.has(j) || slot.size<slots))pairs.push([index,a,j,render(second,j)])
      break
    }
  }
  d.queue.submit([second.finish()])
  if(pairs.length<6){renderer.destroy();depth.destroy();return}
  // Photos of the slots, 4-byte aligned, at the slot's byte base.
  const stride=Math.ceil(pixels/4)*4,gray=storage(d,slot.size*stride)
  for(const [j,k] of slot){
    const data=usable[j].gray!.data,padded=new Uint8Array(Math.ceil(data.length/4)*4)
    padded.set(data)
    d.queue.writeBuffer(gray,k*stride,padded)
  }
  const P=new Float32Array(64*pairs.length),PI=new Uint32Array(8*pairs.length),toB=new Matrix4()
  let width=0,height=0
  for(const [k,[ia,a,ib,b]] of pairs.entries()){
    const {w,h}=usable[ia].gray!,o=64*k,pr=usable[ib].projection
    width=Math.max(width,w);height=Math.max(height,h)
    P.set(views[ia].invProjection.elements,o)
    P.set(toB.copy(views[ib].toCamera).multiply(views[ia].toWorld).elements,o+16)
    P.set([pr[0],pr[1],pr[4],pr[5],pr[8],pr[9]],o+32)
    PI.set([w,h,a*stride,a*pixels,b*stride,b*pixels],8*k)
  }
  const Pb=storage(d,P.byteLength),PIb=storage(d,PI.byteLength)
  d.queue.writeBuffer(Pb,0,P);d.queue.writeBuffer(PIb,0,PI)
  const groupsX=Math.ceil((width-6)/32),groupsY=Math.ceil((height-6)/32)
  const buffers:GPUBuffer[]=[]
  // Explained share at each scale over all pairs; out[p][k] = [explained, textured].
  let out=new Float32Array(0)
  const score=async(scales:number[])=>{
    const n=scales.length,z=pairs.length*n
    const S=storage(d,4*n),U=d.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
    const partial=storage(d,8*z*groupsX*groupsY),totals=storage(d,8*z)
    buffers.push(S,U,partial,totals)
    d.queue.writeBuffer(S,0,new Float32Array(scales))
    d.queue.writeBuffer(U,0,new Uint32Array([groupsX,groupsY,n,0]))
    const encoder=d.createCommandEncoder(),pass=encoder.beginComputePass()
    pass.setPipeline(p.score)
    pass.setBindGroup(0,d.createBindGroup({layout:p.score.getBindGroupLayout(0),entries:[gray,depth,Pb,PIb,S,U,partial].map((buffer,binding)=>({binding,resource:{buffer}}))}))
    pass.dispatchWorkgroups(groupsX,groupsY,z)
    pass.setPipeline(p.total)
    pass.setBindGroup(0,d.createBindGroup({layout:p.total.getBindGroupLayout(0),entries:[partial,U,totals].map((buffer,binding)=>({binding,resource:{buffer}}))}))
    pass.dispatchWorkgroups(z)
    pass.end()
    d.queue.submit([encoder.finish()])
    out=new Float32Array(await readBack(d,totals,8*z))
    return scales.map((_,k)=>{
      let explained=0,textured=0
      for(let q=0;q<pairs.length;q++){explained+=out[2*(q*n+k)];textured+=out[2*(q*n+k)+1]}
      return textured?explained/textured:0
    })
  }
  try{
    // Coarse to fine: 3 % steps over ±15 %, then 0.5 % steps around the
    // parabola through the best coarse step and its neighbors.
    const coarse:number[]=[]
    for(let k=-5;k<=5;k++)coarse.push(1+.03*k)
    const values=await score(coarse)
    const best=values.indexOf(Math.max(...values))
    if(best===0 || best===coarse.length-1)return {scale:undefined,estimate:coarse[best],t:0,photos:0}
    const center=Math.round(peak(coarse,values,best)/.005)*.005,fine:number[]=[]
    for(let k=-3;k<=3;k++)fine.push(center+.005*k)
    const near=await score(fine),J=near.indexOf(Math.max(...near))
    const scale=J===0 || J===fine.length-1?fine[J]:peak(fine,near,J)
    // Gain of each chosen photo (its pairs pooled) at the scale over 1.
    await score([1,scale])
    const gain=new Map<number,[number,number,number]>()
    for(const [q,[ia]] of pairs.entries()){
      const o=4*q,g=gain.get(ia)??[0,0,0]
      g[0]+=out[o];g[1]+=out[o+2];g[2]+=out[o+1]
      gain.set(ia,g)
    }
    const dd=[...gain.values()].filter(g=>g[2]>0).map(g=>(g[1]-g[0])/g[2])
    const mean=dd.reduce((a,b)=>a+b,0)/dd.length
    const sd=Math.sqrt(dd.reduce((a,b)=>a+(b-mean)**2,0)/Math.max(1,dd.length-1))
    const t=sd>0?mean/(sd/Math.sqrt(dd.length)):0
    return {scale:t>=2?scale:undefined,estimate:scale,t,photos:dd.length}
  }finally{
    for(const b of [...buffers,gray,depth,Pb,PIb])b.destroy()
    renderer.destroy()
  }
}

// Vertex of the parabola through samples J - 1, J and J + 1 (equal steps),
// kept within half a step of sample J.
function peak(x:number[],y:number[],J:number){
  const a=y[J-1],b=y[J],c=y[J+1],den=a-2*b+c,step=x[J+1]-x[J]
  return x[J]+(den<0?step*Math.max(-.5,Math.min(.5,.5*(a-c)/den)):0)
}
