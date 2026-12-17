import {Matrix4} from 'three'
import {View} from './frame.ts'
import {Heap} from './kernels.ts'
import {gpuDevice,storage,readBack,MeshRenderer} from './gpu.ts'
import type {Frame} from './frame.ts'
import type {Reference} from './reference.ts'

// Motion-stereo depth can miss an object entirely: a white cup on a wooden
// floor blends into the floor in every depth map, while the photos show its
// rim and handle sharply. Multi-view stereo from the photos recovers such
// geometry (plane sweep, Collins 1996, on the GPU as in Yang and Pollefeys
// 2003; several baselines summed, Okutomi and Kanade 1993; as on phones in
// Mobile3DRecon, Yang et al. 2020):
//   1. Render the fused mesh into a set of photos and sweep each pixel's
//      depth over shares of the mesh depth. Neighbor photos at several
//      baselines on both sides in time are warped through each candidate
//      and compared in 7×7 zero-mean NCC windows; a pixel keeps the mean of
//      its better half of neighbors (occlusion) and its best depth where
//      that is a clear, unique peak that beats the mesh (shaders sweep and
//      pick).
//   2. Keep depths that the other photos' depths confirm (geometric
//      consistency, as in COLMAP: Schönberger et al. 2016) and that lie
//      well in front of the mesh (more than three times the recording's
//      learned relative depth noise). Smaller departures are no better than
//      the phone's own depth: on a jar they made the floor bumpy (shader
//      consistent).
//   3. A second fusion pass corrects each depth map where these points lie
//      in front of it (correctDepth): the phone blended the object into the
//      background there, and its many frames would otherwise carve the
//      object away as free space.
// Thresholds are NCC values and shares of depth, so they hold at any scale.
// Measured 2026-12-17 over the recordings: photo edges -5 mm summed (the
// cup 9.8 to 6.7 mm, the stool -1.7 mm), NCC +0.017.
export interface MvsOptions {
  photos?:number        // photos to sweep, spread over the recording
  near?:number          // sweep from this share of the mesh depth
  far?:number           // to this share
  step?:number          // in steps of this share (NCC peaks are broad: 1 %
                        // steps were no better than 2 %, 2026-12-17)
  away?:number          // a rival peak this far off in relative depth
  peak?:number          // best NCC at least
  unique?:number        // best above the rival by
  gain?:number          // best above the mesh's own score by
  agree?:number         // consistency: relative depth tolerance
  need?:number          // and photos that must agree
  baselines?:number[]   // neighbor baselines as shares of the median depth
}
const defaults:Required<MvsOptions>={photos:60,near:.5,far:1.1,step:.02,away:.06,peak:.5,unique:.15,gain:.1,
  agree:.02,need:4,baselines:[.04,.1,.2]}
const MAXK=8

// Per swept photo: a record of f32 (F) and one of u32 (I), bound at a
// dynamic offset. F: inverse projection [16], near, step, away, peak,
// unique, gain, then per neighbor from 32 (stride 24): camera from the
// swept camera [16], projection terms 0, 1, 4, 5, 8, 9. I: width, height,
// scales, neighbors, photo byte base, mesh depth base, confident depth base,
// index of scale 1, then per neighbor its photo byte base.
const F_BYTES=2048,I_BYTES=256

const common=/* wgsl */`
fn mat(o:u32)->mat4x4f{
  return mat4x4f(F[o],F[o+1u],F[o+2u],F[o+3u],F[o+4u],F[o+5u],F[o+6u],F[o+7u],
    F[o+8u],F[o+9u],F[o+10u],F[o+11u],F[o+12u],F[o+13u],F[o+14u],F[o+15u]);
}`

// One dispatch per photo, every scale on z. A 16×16 tile of pixels shares
// the reference photo, depths and rays of its 22×22 window footprint and
// one warped neighbor at a time in workgroup memory (9.7 KiB).
const sweepCode=/* wgsl */`
@group(0) @binding(0) var<storage,read> gray:array<u32>;
@group(0) @binding(1) var<storage,read> mesh:array<f32>;
@group(0) @binding(2) var<storage,read_write> scores:array<f32>;
@group(0) @binding(3) var<storage,read> F:array<f32>;
@group(0) @binding(4) var<storage,read> I:array<u32>;
${common}
const T=22u;
var<workgroup> refT:array<f32,484>;
var<workgroup> wrpT:array<f32,484>;
var<workgroup> rayX:array<f32,484>;
var<workgroup> rayY:array<f32,484>;
var<workgroup> depT:array<f32,484>;
fn byteAt(i:u32)->f32{return f32((gray[i>>2u]>>((i&3u)*8u))&255u);}

@compute @workgroup_size(16,16,1)
fn sweep(@builtin(workgroup_id) wg:vec3u,@builtin(local_invocation_id) lid:vec3u,@builtin(local_invocation_index) li:u32){
  let w=I[0];let h=I[1];let kn=I[3];let refBase=I[4];let meshBase=I[5];
  let si=wg.z;
  let sc=F[16]+f32(si)*F[17];
  let x0=i32(wg.x*16u)-3;let y0=i32(wg.y*16u)-3;
  let ip=mat(0u);
  for(var t=li;t<484u;t+=256u){
    let tx=x0+i32(t%T);let ty=y0+i32(t/T);
    var r=0.0;var d=0.0;var rx=0.0;var ry=0.0;
    if(tx>=0 && ty>=0 && tx<i32(w) && ty<i32(h)){
      let i=u32(ty)*w+u32(tx);
      r=byteAt(refBase+i);
      d=mesh[meshBase+i]*sc;
      let q=ip*vec4f(2.0*(f32(tx)+0.5)/f32(w)-1.0,1.0-2.0*(f32(ty)+0.5)/f32(h),0.0,1.0);
      rx=-q.x/q.z;ry=-q.y/q.z;
    }
    refT[t]=r;depT[t]=d;rayX[t]=rx;rayY[t]=ry;
  }
  workgroupBarrier();
  let x=i32(wg.x*16u+lid.x);let y=i32(wg.y*16u+lid.y);
  let inner=x>=3 && y>=3 && x+3<i32(w) && y+3<i32(h);
  let c0=lid.y*T+lid.x;
  var a=0.0;var aa=0.0;
  for(var dy=0u;dy<7u;dy++){for(var dx=0u;dx<7u;dx++){let v=refT[c0+dy*T+dx];a+=v;aa+=v*v;}}
  let n=49.0;let floorVar=n*n*25.0;
  let va=aa*n-a*a;
  let textured=inner && va>=floorVar;
  var vals:array<f32,${MAXK}>;
  for(var k=0u;k<kn;k++){
    let o=32u+24u*k;
    let rel=mat(o);
    let m0=F[o+16u];let m1=F[o+17u];let m4=F[o+18u];let m5=F[o+19u];let m8=F[o+20u];let m9=F[o+21u];
    let nb=I[8u+k];
    for(var t=li;t<484u;t+=256u){
      var v=-1.0;
      let d=depT[t];
      if(d>0.0){
        let p=rel*vec4f(rayX[t]*d,rayY[t]*d,-d,1.0);
        if(p.z< -0.05){
          let px=f32(w)*0.5*(1.0+(m0*p.x+m4*p.y)/(-p.z)-m8)-0.5;
          let py=f32(h)*0.5*(1.0-(m1*p.x+m5*p.y)/(-p.z)+m9)-0.5;
          if(px>=0.0 && py>=0.0 && px<f32(w)-1.0 && py<f32(h)-1.0){
            let xi=u32(px);let yi=u32(py);let fx=px-f32(xi);let fy=py-f32(yi);
            let b=nb+yi*w+xi;
            v=(byteAt(b)*(1.0-fx)+byteAt(b+1u)*fx)*(1.0-fy)+(byteAt(b+w)*(1.0-fx)+byteAt(b+w+1u)*fx)*fy;
          }
        }
      }
      wrpT[t]=v;
    }
    workgroupBarrier();
    var sb=0.0;var sbb=0.0;var sab=0.0;var bad=false;
    for(var dy=0u;dy<7u;dy++){for(var dx=0u;dx<7u;dx++){
      let tt=c0+dy*T+dx;let bv=wrpT[tt];
      if(bv<0.0){bad=true;}else{sb+=bv;sbb+=bv*bv;sab+=refT[tt]*bv;}
    }}
    var s=-1.0;
    if(!bad){let vb=sbb*n-sb*sb;if(vb>=floorVar){s=(sab*n-a*sb)/sqrt(va*vb);}}
    vals[k]=s;
    workgroupBarrier();
  }
  if(x<i32(w) && y<i32(h)){
    var score=-2.0;
    if(textured && kn>0u){
      // Mean of the better half (partial selection sort).
      let keep=(kn+1u)/2u;var sum=0.0;
      for(var t=0u;t<keep;t++){
        var m=t;
        for(var q=t+1u;q<kn;q++){if(vals[q]>vals[m]){m=q;}}
        let tmp=vals[t];vals[t]=vals[m];vals[m]=tmp;
        sum+=vals[t];
      }
      score=sum/f32(keep);
    }
    scores[si*w*h+u32(y)*w+u32(x)]=score;
  }
}`

// The best scale per pixel, kept where it is a clear unique peak above the
// mesh's own score; counts the confident pixels.
const pickCode=/* wgsl */`
@group(0) @binding(0) var<storage,read> mesh:array<f32>;
@group(0) @binding(1) var<storage,read> scores:array<f32>;
@group(0) @binding(2) var<storage,read_write> conf:array<f32>;
@group(0) @binding(3) var<storage,read> F:array<f32>;
@group(0) @binding(4) var<storage,read> I:array<u32>;
@group(0) @binding(5) var<storage,read_write> count:atomic<u32>;
@compute @workgroup_size(16,16,1)
fn pick(@builtin(global_invocation_id) g:vec3u){
  let w=I[0];let h=I[1];
  if(g.x>=w || g.y>=h){return;}
  let N=w*h;let px=g.y*w+g.x;let ns=I[2];
  var best=-2.0;var bi=0u;
  for(var i=0u;i<ns;i++){let s=scores[i*N+px];if(s>best){best=s;bi=i;}}
  var out=0.0;
  if(best>F[19] && best-scores[I[7]*N+px]>F[21]){
    var other=-1.0;
    for(var i=0u;i<ns;i++){
      if(abs(f32(i)-f32(bi))*F[17]>F[18]){other=max(other,scores[i*N+px]);}
    }
    if(best-other>F[20]){
      out=mesh[I[5]+px]*(F[16]+f32(bi)*F[17]);
      atomicAdd(&count,1u);
    }
  }
  conf[I[6]+px]=out;
}`

// Per pixel of every swept photo (z): the confident depth well in front of
// the mesh that at least \`need\` other photos' confident depths confirm
// (3×3 neighborhood of the reprojected pixel) becomes a world point.
// C per photo (stride 48): inverse projection [16], camera to world [16],
// projection terms 0, 1, 4, 5, 8, 9. CI per photo (stride 4): width,
// height, confident depth base, mesh depth base. pairs: camera c2 from
// camera c, at c·count + c2.
const consistentCode=/* wgsl */`
struct Params{tol:f32,need:u32,rel:f32,count:u32,cap:u32}
@group(0) @binding(0) var<storage,read> conf:array<f32>;
@group(0) @binding(1) var<storage,read> mesh:array<f32>;
@group(0) @binding(2) var<storage,read> F:array<f32>;
@group(0) @binding(3) var<storage,read> CI:array<u32>;
@group(0) @binding(4) var<storage,read> pairs:array<mat4x4f>;
@group(0) @binding(5) var<uniform> P:Params;
@group(0) @binding(6) var<storage,read_write> outp:array<f32>;
@group(0) @binding(7) var<storage,read_write> count:atomic<u32>;
${common}
@compute @workgroup_size(16,16,1)
fn consistent(@builtin(global_invocation_id) g:vec3u){
  let c=g.z;let w=CI[4u*c];let h=CI[4u*c+1u];
  if(g.x>=w || g.y>=h){return;}
  let px=g.y*w+g.x;
  let d=conf[CI[4u*c+2u]+px];let m=mesh[CI[4u*c+3u]+px];
  if(!(d>0.0) || !(m>0.0) || abs(1.0-d/m)<P.rel){return;}
  let q=mat(48u*c)*vec4f(2.0*(f32(g.x)+0.5)/f32(w)-1.0,1.0-2.0*(f32(g.y)+0.5)/f32(h),0.0,1.0);
  let cam=vec4f(-q.x/q.z*d,-q.y/q.z*d,-d,1.0);
  var agree=0u;
  for(var o=0u;o<P.count;o++){
    if(o==c){continue;}
    let p=pairs[c*P.count+o]*cam;
    if(p.z>= -0.05){continue;}
    let ow=CI[4u*o];let oh=CI[4u*o+1u];let ob=CI[4u*o+2u];let f=48u*o+32u;
    let xx=floor(f32(ow)*0.5*(1.0+(F[f]*p.x+F[f+2u]*p.y)/(-p.z)-F[f+4u]));
    let yy=floor(f32(oh)*0.5*(1.0-(F[f+1u]*p.x+F[f+3u]*p.y)/(-p.z)+F[f+5u]));
    if(xx<0.0 || yy<0.0 || xx>=f32(ow) || yy>=f32(oh)){continue;}
    var ok=false;
    for(var dy=-1;dy<=1;dy++){for(var dx=-1;dx<=1;dx++){
      let u=i32(xx)+dx;let v=i32(yy)+dy;
      if(u>=0 && v>=0 && u<i32(ow) && v<i32(oh)){
        let db=conf[ob+u32(v)*ow+u32(u)];
        if(db>0.0 && abs(db+p.z)<P.tol*db){ok=true;}
      }
    }}
    if(ok){agree++;}
  }
  if(agree>=P.need){
    let i=atomicAdd(&count,1u);
    if(i<P.cap){
      let wp=mat(48u*c+16u)*cam;
      outp[i]=wp.x;outp[P.cap+i]=wp.y;outp[2u*P.cap+i]=wp.z;
    }
  }
}`

interface Pipelines {sweep:GPUComputePipeline,pick:GPUComputePipeline,consistent:GPUComputePipeline,sweepLayout:GPUBindGroupLayout,pickLayout:GPUBindGroupLayout}
const pipelines=new WeakMap<GPUDevice,Pipelines>()
function compile(d:GPUDevice):Pipelines{
  const known=pipelines.get(d)
  if(known)return known
  const entry=(binding:number,type:GPUBufferBindingType,hasDynamicOffset=false):GPUBindGroupLayoutEntry=>({binding,visibility:GPUShaderStage.COMPUTE,buffer:{type,hasDynamicOffset}})
  const sweepLayout=d.createBindGroupLayout({entries:[entry(0,'read-only-storage'),entry(1,'read-only-storage'),entry(2,'storage'),
    entry(3,'read-only-storage',true),entry(4,'read-only-storage',true)]})
  const pickLayout=d.createBindGroupLayout({entries:[entry(0,'read-only-storage'),entry(1,'read-only-storage'),entry(2,'storage'),
    entry(3,'read-only-storage',true),entry(4,'read-only-storage',true),entry(5,'storage')]})
  const made:Pipelines={sweepLayout,pickLayout,
    sweep:d.createComputePipeline({layout:d.createPipelineLayout({bindGroupLayouts:[sweepLayout]}),compute:{module:d.createShaderModule({code:sweepCode}),entryPoint:'sweep'}}),
    pick:d.createComputePipeline({layout:d.createPipelineLayout({bindGroupLayouts:[pickLayout]}),compute:{module:d.createShaderModule({code:pickCode}),entryPoint:'pick'}}),
    consistent:d.createComputePipeline({layout:'auto',compute:{module:d.createShaderModule({code:consistentCode}),entryPoint:'consistent'}})}
  pipelines.set(d,made)
  return made
}

// World points (SoA: every x, then y, then z) that the photos place at
// least `front` of the depth in front of the fused mesh.
export async function photoPoints(positions:Float32Array,photos:Reference[],front:number,options:MvsOptions={}){
  const o={...defaults,...options}
  const usable=photos.filter(f=>f.gray).sort((a,b)=>(a.id??0)-(b.id??0))
  const triangles=Math.floor(positions.length/9)
  if(usable.length<o.need+1 || !triangles)return new Float32Array(0)
  const d=await gpuDevice(),p=compile(d)
  const views=usable.map(f=>new View(f))
  const count=Math.min(o.photos,usable.length)
  const chosen:number[]=[]
  for(let c=0;c<count;c++)chosen.push(Math.floor((c+.5)*usable.length/count))
  const ns=Math.floor((o.far-o.near)/o.step+1e-6)+1
  const one=Math.round((1-o.near)/o.step)
  const pixels=usable.reduce((n,f)=>Math.max(n,f.gray!.w*f.gray!.h),0)
  // The mesh depth of each swept photo, then its neighbors.
  const renderer=new MeshRenderer(d,positions),mesh=storage(d,4*count*pixels)
  const renders=d.createCommandEncoder(),mvp=new Matrix4()
  for(const [c,index] of chosen.entries()){
    const {w,h}=usable[index].gray!
    renderer.render(renders,mvp.fromArray(usable[index].projection).multiply(views[index].toCamera).elements,w,h,mesh,c*pixels)
  }
  d.queue.submit([renders.finish()])
  const meshDepth=new Float32Array(await readBack(d,mesh,4*count*pixels))
  renderer.destroy()
  const neighborsOf:number[][]=[]
  for(const [c,index] of chosen.entries()){
    const {w,h}=usable[index].gray!
    const depth=meshDepth.subarray(c*pixels,c*pixels+w*h)
    // Median mesh depth from every 7th pixel.
    const seen:number[]=[]
    for(let i=0;i<w*h;i+=7)if(depth[i])seen.push(depth[i])
    const neighbors:number[]=[]
    if(seen.length>=15){
      seen.sort((a,b)=>a-b)
      const median=seen[seen.length>>1]
      // On each side in time, the first photo at each baseline.
      for(const step of [-1,1])for(const share of o.baselines){
        for(let j=index+step;j>=0 && j<usable.length;j+=step){
          if(neighbors.includes(j) || views[j].origin.distanceTo(views[index].origin)<share*median)continue
          const g=usable[j].gray!
          if(g.w===w && g.h===h && neighbors.length<MAXK)neighbors.push(j)
          break
        }
      }
    }
    neighborsOf.push(neighbors)
  }
  // Photos on the GPU: the swept ones and their neighbors, 4-byte aligned.
  const used=[...new Set([...chosen,...neighborsOf.flat()])]
  const base=new Map<number,number>()
  let grayBytes=0
  for(const j of used){base.set(j,grayBytes);grayBytes+=Math.ceil(usable[j].gray!.data.length/4)*4}
  const gray=storage(d,grayBytes)
  for(const j of used){
    const data=usable[j].gray!.data,padded=data.length%4?new Uint8Array(Math.ceil(data.length/4)*4):undefined
    padded?.set(data)
    d.queue.writeBuffer(gray,base.get(j)!,(padded??data) as Uint8Array<ArrayBuffer>)
  }
  const conf=storage(d,4*count*pixels),scores=storage(d,4*ns*pixels)
  const F=storage(d,count*F_BYTES),I=storage(d,count*I_BYTES)
  const fRec=new Float32Array(count*F_BYTES/4),iRec=new Uint32Array(count*I_BYTES/4)
  const relative=new Matrix4()
  for(const [c,index] of chosen.entries()){
    const f=c*F_BYTES/4,i=c*I_BYTES/4,{w,h}=usable[index].gray!
    fRec.set(views[index].invProjection.elements,f)
    fRec.set([o.near,o.step,o.away,o.peak,o.unique,o.gain],f+16)
    iRec.set([w,h,ns,neighborsOf[c].length,base.get(index)!,c*pixels,c*pixels,one],i)
    for(const [k,j] of neighborsOf[c].entries()){
      const b=f+32+24*k,pr=usable[j].projection
      fRec.set(relative.copy(views[j].toCamera).multiply(views[index].toWorld).elements,b)
      fRec.set([pr[0],pr[1],pr[4],pr[5],pr[8],pr[9]],b+16)
      iRec[i+8+k]=base.get(j)!
    }
  }
  d.queue.writeBuffer(F,0,fRec)
  d.queue.writeBuffer(I,0,iRec)
  const confident=storage(d,4)
  const sweepGroup=d.createBindGroup({layout:p.sweepLayout,entries:[{binding:0,resource:{buffer:gray}},{binding:1,resource:{buffer:mesh}},
    {binding:2,resource:{buffer:scores}},{binding:3,resource:{buffer:F,size:F_BYTES}},{binding:4,resource:{buffer:I,size:I_BYTES}}]})
  const pickGroup=d.createBindGroup({layout:p.pickLayout,entries:[{binding:0,resource:{buffer:mesh}},{binding:1,resource:{buffer:scores}},
    {binding:2,resource:{buffer:conf}},{binding:3,resource:{buffer:F,size:F_BYTES}},{binding:4,resource:{buffer:I,size:I_BYTES}},{binding:5,resource:{buffer:confident}}]})
  const encoder=d.createCommandEncoder()
  const pass=encoder.beginComputePass()
  for(const [c,index] of chosen.entries()){
    if(!neighborsOf[c].length)continue
    const {w,h}=usable[index].gray!,offsets=[c*F_BYTES,c*I_BYTES]
    pass.setPipeline(p.sweep)
    pass.setBindGroup(0,sweepGroup,offsets)
    pass.dispatchWorkgroups(Math.ceil(w/16),Math.ceil(h/16),ns)
    pass.setPipeline(p.pick)
    pass.setBindGroup(0,pickGroup,offsets)
    pass.dispatchWorkgroups(Math.ceil(w/16),Math.ceil(h/16))
  }
  pass.end()
  d.queue.submit([encoder.finish()])
  const cap=new Uint32Array(await readBack(d,confident,4))[0]
  let points=new Float32Array(0)
  if(cap){
    // Consistency between the swept photos.
    const C=new Float32Array(48*count),CI=new Uint32Array(4*count),pairs=new Float32Array(16*count*count)
    for(const [c,index] of chosen.entries()){
      const pr=usable[index].projection
      C.set(views[index].invProjection.elements,48*c)
      C.set(views[index].toWorld.elements,48*c+16)
      C.set([pr[0],pr[1],pr[4],pr[5],pr[8],pr[9]],48*c+32)
      CI.set([usable[index].gray!.w,usable[index].gray!.h,c*pixels,c*pixels],4*c)
      for(const [c2,j] of chosen.entries())pairs.set(relative.copy(views[j].toCamera).multiply(views[index].toWorld).elements,16*(c*count+c2))
    }
    const Cb=storage(d,C.byteLength),CIb=storage(d,CI.byteLength),pairsb=storage(d,pairs.byteLength)
    d.queue.writeBuffer(Cb,0,C);d.queue.writeBuffer(CIb,0,CI);d.queue.writeBuffer(pairsb,0,pairs)
    const params=d.createBuffer({size:32,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
    const pv=new ArrayBuffer(32),pf=new Float32Array(pv),pu=new Uint32Array(pv)
    pf[0]=o.agree;pu[1]=o.need;pf[2]=front;pu[3]=count;pu[4]=cap
    d.queue.writeBuffer(params,0,pv)
    const out=storage(d,12*cap),n=storage(d,4)
    const width=Math.max(...chosen.map(j=>usable[j].gray!.w)),height=Math.max(...chosen.map(j=>usable[j].gray!.h))
    const group=d.createBindGroup({layout:p.consistent.getBindGroupLayout(0),entries:[conf,mesh,Cb,CIb,pairsb,params,out,n].map((buffer,binding)=>({binding,resource:{buffer}}))})
    const e2=d.createCommandEncoder(),pass2=e2.beginComputePass()
    pass2.setPipeline(p.consistent)
    pass2.setBindGroup(0,group)
    pass2.dispatchWorkgroups(Math.ceil(width/16),Math.ceil(height/16),count)
    pass2.end()
    d.queue.submit([e2.finish()])
    const total=Math.min(cap,new Uint32Array(await readBack(d,n,4))[0])
    const all=new Float32Array(await readBack(d,out,12*cap))
    points=new Float32Array(3*total)
    for(let a=0;a<3;a++)points.set(all.subarray(a*cap,a*cap+total),a*total)
    for(const b of [Cb,CIb,pairsb,params,out,n])b.destroy()
  }
  for(const b of [gray,mesh,conf,scores,F,I,confident])b.destroy()
  return points
}

// A depth map corrected by photo points: where a point lies more than `tol`
// of the depth in front of the measured depth, it replaces it (kernel
// mvs_splat). Pixels without depth stay empty.
export function correctDepth<T extends Frame>(f:T,points:Float32Array,heap:Heap,tol=.03):T{
  const n=points.length/3
  if(!n)return f
  const {width:w,height:h}=f,view=new View(f)
  const P=heap.copy(points),VW=heap.space('mvs-view',8*50),DP=heap.space('mvs-frame',4*w*h),Z=heap.space('mvs-zbuffer',4*w*h)
  const v=new Float64Array(heap.buffer,VW,50)
  v.set(view.toCamera.elements,0);v.set(f.projection,16);v.set(f.uv,32);v[48]=w;v[49]=h
  new Float32Array(heap.buffer,DP,w*h).set(f.depth)
  heap.kernels.mvs_splat(VW,P,n,DP,Z,tol)
  return {...f,depth:new Float32Array(heap.buffer,DP,w*h).slice()}
}
