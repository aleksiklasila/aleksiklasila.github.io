import {Vector3} from 'three'
import {View} from './frame.ts'
import type {Reference} from './reference.ts'
import type {Patch} from './fusion.ts'
import {cleanSubject,detailId,detailMesh,replaceForeground} from './detail.ts'
import {PhotoPairs} from './scale.ts'
import {Backdrop,type OpeningLog} from './through.ts'
import {hollow,type Solid,type HollowLog} from './hollow.ts'
import {Heap} from './kernels.ts'

// Objects the phone depth missed, rebuilt from their photo silhouettes.
//
// Motion-stereo depth blends a white cup or a low brush into the floor, and
// the photo points (mvs.ts) restore only their textured rims. The photos
// still show each object's outline. Each cluster of photo points above the
// support is an object proposal. Its box projected into every photo prompts
// EdgeSAM (Zhou et al. 2023, a distilled Segment Anything; ONNX through
// onnxruntime-web on WebGPU), and a visual hull of the masks (Laurentini
// 1994) gives the shape. The hull is robust: a voxel is occupied when a
// share q of the views that see it put it inside their mask. q maximizes the
// median silhouette agreement (IoU of each view's mask with the hull's
// projection); each view keeps the best of EdgeSAM's four candidate masks,
// and views far below the median agreement are dropped (median - 3 MAD).
// Openings the masks filled, such as the gap under a handle, are cut out of
// the hull where the photos show the known background through them
// (through.ts).
// A hull replaces the fused mesh around it only where the training photos
// prefer it, by two paired t tests over photos: the texture its surface
// explains (PhotoPairs), and whether it stands in front of exactly the
// pixels that do not show the background (Backdrop.gain). Texture says
// nothing about a black grip, outlines nothing about a recess, so a gain is
// enough in either alone or in both together (Stouffer's method), as long as
// neither test is significantly against the hull.
//
// Prototype measured offline (2026-12-17, cup recording 17T11-48-57): cup
// with open handle and the brush, photo edges 4.4 to 3.6 mm.
//
// Open constants: proposal cells of one fusion cell with at least 3 points,
// 200 points an object and 0.7 m at most; a fifth of the photos must see an
// object; 5 views per voxel; q from 0.5 to 0.975 in 0.025 steps; 4
// iterations; median agreement at least 0.5.

// URLs of the EdgeSAM encoder and decoder and of onnxruntime-web's WebGPU
// bundle and its wasm. The runtime is loaded from its URL when needed, not
// bundled into the app.
export interface SegmentModel {encoder:string,decoder:string,runtime:string,wasm:string,mjs:string}
type Photo=Reference & {photo?:Blob}

interface Proposal {lo:Vector3,hi:Vector3,sample:Float32Array,subject:boolean}

// Clusters of photo points above the support in xz cells of the grid. The
// photo points restore mostly an object's textured parts (a cup's rim), so
// its extent also takes the fused map's vertices raised above the support's
// noise band in the same cells (as far as depth saw the object) and the
// points' footprints on the support, which the object stands on.
export function proposals(points:Float32Array,floor:number,tolerance:number,cell:number,patches:Patch[],minPoints=200,maxSize=.7){
  const n=points.length/3,cells=new Map<number,number[]>()
  const key=(x:number,z:number)=>(Math.floor(x/cell)+32768)+65536*(Math.floor(z/cell)+32768)
  for(let i=0;i<n;i++){
    if(!(points[n+i]>floor))continue
    const k=key(points[i],points[2*n+i])
    let list=cells.get(k)
    if(!list)cells.set(k,list=[])
    list.push(i)
  }
  for(const [k,list] of cells)if(list.length<3)cells.delete(k)
  // The close-up pass already isolated one connected component. A cluster
  // mostly on it can use the whole component to prompt the segmenter.
  // The boot's cuff has texture but its toe has almost none.
  const detail=patches.find(p=>p.id===detailId)?.positions
  const footprint=new Set<number>()
  if(detail)for(let i=0;i<detail.length;i+=3)footprint.add(key(detail[i],detail[i+2]))
  // Raised map vertices by cell.
  const raised=new Map<number,number[]>()
  for(const {positions:p} of patches)for(let i=0;i<p.length;i+=3){
    if(!(p[i+1]-floor>2*tolerance))continue
    const k=key(p[i],p[i+2])
    if(!cells.has(k))continue
    let list=raised.get(k)
    if(!list)raised.set(k,list=[])
    list.push(p[i],p[i+1],p[i+2])
  }
  const seen=new Set<number>(),out:Proposal[]=[]
  for(const start of [...cells.keys()].sort((a,b)=>a-b)){
    if(seen.has(start))continue
    const members:number[]=[],queue=[start],xyz:number[]=[],cluster:number[]=[]
    let overlap=0
    seen.add(start)
    while(queue.length){
      const c=queue.pop()!
      cluster.push(c)
      if(footprint.has(c))overlap++
      for(const i of cells.get(c)!)members.push(i)
      const r=raised.get(c)
      if(r)for(const v of r)xyz.push(v)
      for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
        const q=c+dx+65536*dz
        if(cells.has(q) && !seen.has(q)){seen.add(q);queue.push(q)}
      }
    }
    if(members.length<minPoints)continue
    const subject=overlap>cluster.length/2
    if(subject && detail)for(const v of detail)xyz.push(v)
    for(const i of members)xyz.push(points[i],points[n+i],points[2*n+i])
    const count=xyz.length/3,lo=new Vector3(),hi=new Vector3()
    for(let a=0;a<3;a++){
      const v=Float32Array.from({length:count},(_,k)=>xyz[3*k+a]).sort()
      lo.setComponent(a,v[Math.floor(.02*(count-1))]);hi.setComponent(a,v[Math.ceil(.98*(count-1))])
    }
    if(Math.max(hi.x-lo.x,hi.z-lo.z)>maxSize)continue
    // At most 2048 points and their footprints for the photo boxes, in
    // coordinate order: the photo points come in GPU completion order.
    const order=Array.from({length:count},(_,k)=>k).sort((a,b)=>xyz[3*a]-xyz[3*b] || xyz[3*a+1]-xyz[3*b+1] || xyz[3*a+2]-xyz[3*b+2])
    const stride=Math.max(1,Math.floor(count/2048)),sample:number[]=[]
    for(let k=0;k<count;k+=stride){const i=3*order[k];sample.push(xyz[i],xyz[i+1],xyz[i+2],xyz[i],floor,xyz[i+2])}
    // The global percentile can cut off a sparsely textured top (a
    // transparent bottle above its label). If a cell still has support
    // beyond the noise band, search one more object height upward.
    // This only changes the prompt. The masks determine the actual top.
    if(!subject && cluster.some(c=>{
      let high=0
      for(const i of cells.get(c)!)if(points[n+i]>hi.y+tolerance && ++high>=3)return true
      return false
    })){
      const height=hi.y-floor
      for(let i=1;i<sample.length;i+=6)sample[i]+=height
      hi.y+=height
    }
    out.push({lo,hi,sample:new Float32Array(sample),subject})
  }
  return out
}

// The box of a proposal in a photo (pixels), from the 1st to 99th
// percentile of its projected points, or nothing if it is cut off.
function photoBox(view:View,f:Reference,W:number,H:number,sample:Float32Array){
  const m=view.toCamera.elements,P=f.projection,us:number[]=[],vs:number[]=[]
  let front=0
  const count=sample.length/3
  for(let i=0;i<sample.length;i+=3){
    const x=sample[i],y=sample[i+1],z=sample[i+2]
    const cx=m[0]*x+m[4]*y+m[8]*z+m[12],cy=m[1]*x+m[5]*y+m[9]*z+m[13],cz=m[2]*x+m[6]*y+m[10]*z+m[14]
    if(!(-cz>.1))continue
    front++
    us.push(W*.5*(1+(P[0]*cx+P[8]*cz)/-cz));vs.push(H*.5*(1-(P[5]*cy+P[9]*cz)/-cz))
  }
  if(front<.99*count)return
  us.sort((a,b)=>a-b);vs.sort((a,b)=>a-b)
  const q=(v:number[],p:number)=>v[Math.min(v.length-1,Math.max(0,Math.round(p*(v.length-1))))]
  const b=[q(us,.01),q(vs,.01),q(us,.99),q(vs,.99)]
  const visible=Math.max(0,Math.min(b[2],W)-Math.max(b[0],0))*Math.max(0,Math.min(b[3],H)-Math.max(b[1],0))
  const area=(b[2]-b[0])*(b[3]-b[1])
  return visible>0 && visible>.5*area?b:undefined
}

const prepareCode=/* wgsl */`
struct U{w:u32,h:u32,scale:f32,pad:u32}
@group(0) @binding(0) var photo:texture_2d<f32>;
@group(0) @binding(1) var linear:sampler;
@group(0) @binding(2) var<storage,read_write> image:array<f32>;
@group(0) @binding(3) var<uniform> u:U;
// The photo resized to 1024 on its long side (bilinear), normalized with
// the ImageNet mean and deviation, zero padded: EdgeSAM's input.
@compute @workgroup_size(16,16,1)
fn prepare(@builtin(global_invocation_id) g:vec3u){
  if(g.x>=1024u || g.y>=1024u){return;}
  let ew=u32(round(f32(u.w)*u.scale));let eh=u32(round(f32(u.h)*u.scale));
  var c=vec3f(0.0);
  if(g.x<ew && g.y<eh){
    let uv=(vec2f(g.xy)+0.5)/u.scale/vec2f(f32(u.w),f32(u.h));
    let rgb=textureSampleLevel(photo,linear,uv,0.0).rgb*255.0;
    c=(rgb-vec3f(123.675,116.28,103.53))/vec3f(58.395,57.12,57.375);
  }
  let i=g.y*1024u+g.x;
  image[i]=c.r;image[1048576u+i]=c.g;image[2097152u+i]=c.b;
}
// One decoder answer (4 candidates of 256 × 256 logits) cropped to the
// photo's part of the padded square, into its slot of the mask stack.
struct C{mw:u32,mh:u32,slot:u32,pad:u32}
@group(0) @binding(0) var<storage,read> logits:array<f32>;
@group(0) @binding(1) var<storage,read_write> stack:array<f32>;
@group(0) @binding(2) var<uniform> c:C;
@compute @workgroup_size(16,16,1)
fn crop(@builtin(global_invocation_id) g:vec3u){
  if(g.x>=c.mw || g.y>=c.mh){return;}
  let n=c.mw*c.mh;
  stack[(4u*c.slot+g.z)*n+g.y*c.mw+g.x]=logits[g.z*65536u+g.y*256u+g.x];
}`

// Per voxel the share of views that put it inside their chosen mask; per
// voxel and view the hull's projection at every share threshold; per view
// the silhouette agreement at every threshold for every candidate mask.
const hullCode=/* wgsl */`
struct U{nx:u32,ny:u32,nz:u32,views:u32,ox:f32,oy:f32,oz:f32,step:f32,
  mw:u32,mh:u32,minSeen:u32,pad:u32,w:f32,h:f32,scale:f32,pad2:f32}
@group(0) @binding(0) var<storage,read> masks:array<f32>;
@group(0) @binding(1) var<storage,read> V:array<f32>;
@group(0) @binding(2) var<storage,read> sel:array<u32>;
@group(0) @binding(3) var<storage,read_write> share:array<f32>;
@group(0) @binding(4) var<storage,read_write> counts:array<atomic<u32>>;
@group(0) @binding(5) var<uniform> u:U;
fn voxel(i:u32)->vec3f{
  let x=i%u.nx;let y=(i/u.nx)%u.ny;let z=i/(u.nx*u.ny);
  return vec3f(u.ox+f32(x)*u.step,u.oy+f32(y)*u.step,u.oz+f32(z)*u.step);
}
// Photo pixel coordinates of a world point in view v, or x < 0.
fn project(v:u32,p:vec3f)->vec2f{
  let o=24u*v;
  let cx=V[o]*p.x+V[o+4u]*p.y+V[o+8u]*p.z+V[o+12u];
  let cy=V[o+1u]*p.x+V[o+5u]*p.y+V[o+9u]*p.z+V[o+13u];
  let cz=V[o+2u]*p.x+V[o+6u]*p.y+V[o+10u]*p.z+V[o+14u];
  if(!(-cz>0.1)){return vec2f(-1.0);}
  let x=u.w*0.5*(1.0+(V[o+16u]*cx+V[o+18u]*cz)/(-cz));
  let y=u.h*0.5*(1.0-(V[o+17u]*cy+V[o+19u]*cz)/(-cz));
  if(x<0.0 || y<0.0 || x>=u.w || y>=u.h){return vec2f(-1.0);}
  return vec2f(x,y);
}
fn logit(v:u32,c:u32,x:u32,y:u32)->f32{return masks[(4u*v+c)*u.mw*u.mh+y*u.mw+x];}
@compute @workgroup_size(64,1,1)
fn vote(@builtin(global_invocation_id) g:vec3u){
  let i=g.x+g.y*65535u*64u;
  let n=u.nx*u.ny*u.nz;
  if(i>=n){return;}
  let p=voxel(i);
  var seen=0u;var inside=0u;
  for(var v=0u;v<u.views;v++){
    let c=sel[v];
    if(c>3u){continue;}
    let q=project(v,p);
    if(q.x<0.0){continue;}
    seen++;
    // Bilinear logit at the point; mask cells are 4 / scale photo pixels.
    let m=clamp(q*u.scale/4.0-0.5,vec2f(0.0),vec2f(f32(u.mw-1u),f32(u.mh-1u)));
    let x0=u32(m.x);let y0=u32(m.y);let x1=min(x0+1u,u.mw-1u);let y1=min(y0+1u,u.mh-1u);
    let f=m-vec2f(f32(x0),f32(y0));
    let l=mix(mix(logit(v,c,x0,y0),logit(v,c,x1,y0),f.x),mix(logit(v,c,x0,y1),logit(v,c,x1,y1),f.x),f.y);
    if(l>0.0){inside++;}
  }
  var s=0.0;
  if(seen>=u.minSeen){s=f32(inside)/f32(seen);}
  share[i]=s;
  atomicAdd(&counts[binOf(s)],1u);
}
@group(0) @binding(0) var<storage,read> sshare:array<f32>;
@group(0) @binding(1) var<storage,read> sV:array<f32>;
@group(0) @binding(2) var<storage,read_write> bins:array<atomic<u32>>;
@group(0) @binding(3) var<uniform> su:U;
@compute @workgroup_size(64,1,1)
fn splat(@builtin(global_invocation_id) g:vec3u){
  let n=su.nx*su.ny*su.nz;
  let i=g.x+g.y*65535u*64u;
  if(i>=n){return;}
  let b=binOf(sshare[i]);
  if(b==0u){return;}
  let v=g.z;
  let x=i%su.nx;let y=(i/su.nx)%su.ny;let z=i/(su.nx*su.ny);
  let p=vec3f(su.ox+f32(x)*su.step,su.oy+f32(y)*su.step,su.oz+f32(z)*su.step);
  let o=24u*v;
  let cx=sV[o]*p.x+sV[o+4u]*p.y+sV[o+8u]*p.z+sV[o+12u];
  let cy=sV[o+1u]*p.x+sV[o+5u]*p.y+sV[o+9u]*p.z+sV[o+13u];
  let cz=sV[o+2u]*p.x+sV[o+6u]*p.y+sV[o+10u]*p.z+sV[o+14u];
  if(!(-cz>0.1)){return;}
  let px=su.w*0.5*(1.0+(sV[o+16u]*cx+sV[o+18u]*cz)/(-cz));
  let py=su.h*0.5*(1.0-(sV[o+17u]*cy+sV[o+19u]*cz)/(-cz));
  if(px<0.0 || py<0.0 || px>=su.w || py>=su.h){return;}
  let mx=min(u32(px*su.scale/4.0),su.mw-1u);let my=min(u32(py*su.scale/4.0),su.mh-1u);
  atomicMax(&bins[v*su.mw*su.mh+my*su.mw+mx],b);
}
// Bin b >= 1 holds shares from 0.5 + 0.025 (b - 1); bin 0 is below 0.5.
fn binOf(s:f32)->u32{
  if(s<0.5){return 0u;}
  return min(20u,u32(floor((s-0.5)/0.025+1e-3))+1u);
}
@group(0) @binding(0) var<storage,read> hmasks:array<f32>;
@group(0) @binding(1) var<storage,read> hbins:array<u32>;
@group(0) @binding(2) var<storage,read_write> hist:array<atomic<u32>>;
@group(0) @binding(3) var<uniform> hu:U;
var<workgroup> local:array<atomic<u32>,105>;
// Compare the projected hull at the mask's own resolution. Dilating
// the projection here rewards a smaller hull and erodes the outline.
@compute @workgroup_size(256,1,1)
fn histogram(@builtin(global_invocation_id) g:vec3u,@builtin(local_invocation_index) li:u32){
  if(li<105u){atomicStore(&local[li],0u);}
  workgroupBarrier();
  let n=hu.mw*hu.mh;let v=g.z;
  if(g.x<n){
    let d=hbins[v*n+g.x];
    atomicAdd(&local[84u+d],1u);
    for(var c=0u;c<4u;c++){
      if(hmasks[(4u*v+c)*n+g.x]>0.0){atomicAdd(&local[21u*c+d],1u);}
    }
  }
  workgroupBarrier();
  if(li<105u){
    let value=atomicLoad(&local[li]);
    if(value>0u){atomicAdd(&hist[128u*v+li],value);}
  }
}`

interface Pipelines {prepare:GPUComputePipeline,crop:GPUComputePipeline,vote:GPUComputePipeline,splat:GPUComputePipeline,histogram:GPUComputePipeline}
const pipelines=new WeakMap<GPUDevice,Pipelines>()
function compile(d:GPUDevice){
  let p=pipelines.get(d)
  if(!p){
    const a=d.createShaderModule({code:prepareCode}),b=d.createShaderModule({code:hullCode})
    const make=(module:GPUShaderModule,entryPoint:string)=>d.createComputePipeline({layout:'auto',compute:{module,entryPoint}})
    p={prepare:make(a,'prepare'),crop:make(a,'crop'),vote:make(b,'vote'),splat:make(b,'splat'),histogram:make(b,'histogram')}
    pipelines.set(d,p)
  }
  return p
}
const median=(v:number[])=>{const s=[...v].sort((a,b)=>a-b);return s.length?(s[(s.length-1)>>1]+s[s.length>>1])/2:0}
async function readBack(d:GPUDevice,source:GPUBuffer,bytes:number){
  const staging=d.createBuffer({size:Math.max(16,Math.ceil(bytes/4)*4),usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST})
  const encoder=d.createCommandEncoder()
  encoder.copyBufferToBuffer(source,0,staging,0,Math.ceil(bytes/4)*4)
  d.queue.submit([encoder.finish()])
  await staging.mapAsync(GPUMapMode.READ)
  const out=staging.getMappedRange().slice(0)
  staging.destroy()
  return out
}
const buffer=(d:GPUDevice,bytes:number,extra=0)=>
  d.createBuffer({size:Math.max(16,Math.ceil(bytes/4)*4),usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC|extra})

type Ort=typeof import('onnxruntime-web/webgpu')
let runtime:Promise<{ort:Ort,encoder:import('onnxruntime-web').InferenceSession,decoder:import('onnxruntime-web').InferenceSession,d:GPUDevice}>|undefined
function load(model:SegmentModel){
  return runtime??=(async()=>{
    const ort=await import(/* @vite-ignore */ model.runtime) as Ort
    ort.env.wasm.wasmPaths={mjs:model.mjs,wasm:model.wasm}
    ort.env.wasm.numThreads=1
    // The WebGPU execution provider makes its own device: the hull's
    // buffers live on it too, so that masks never leave the GPU.
    const options={executionProviders:['webgpu']}
    const encoder=await ort.InferenceSession.create(model.encoder,{...options,preferredOutputLocation:'gpu-buffer'})
    const decoder=await ort.InferenceSession.create(model.decoder,{...options,preferredOutputLocation:{masks:'gpu-buffer',scores:'gpu-buffer'}})
    const d=await ort.env.webgpu.device as GPUDevice
    return {ort,encoder,decoder,d}
  })().catch(e=>{runtime=undefined;throw e})
}

export interface HullLog {
  proposals:number
  objects:{
    views:number,q?:number,agreement?:number,kept?:number,voxels?:number,
    step?:number,sourceTriangles?:number,triangles?:number,error?:number,euler?:number,
    openings?:OpeningLog,hollow?:HollowLog,outline?:number,outlineT?:number,gain?:number,t?:number,taken?:boolean,reason?:string
  }[]
  subject?:{step:number,photos:number,appearance:'silhouette',triangles:number}
  ms:number
}

// Hull meshes for the objects the photo points propose, each kept only
// where it explains the training photos better than the map it replaces.
// `patches` is the fused map; the meshes come back in the order to apply
// with replaceForeground.
export async function objectHulls(points:Float32Array,photos:Photo[],floor:number,tolerance:number,cell:number,patches:Patch[],model:SegmentModel,select=true,adaptive=true,heap=new Heap(false)){
  const started=performance.now()
  const log:HullLog={proposals:0,objects:[],ms:0}
  const usable=photos.filter(f=>f.photo && f.gray).sort((a,b)=>(a.id??0)-(b.id??0))
  const objects=proposals(points,floor,tolerance,cell,patches)
  log.proposals=objects.length
  if(!objects.length || usable.length<6){log.ms=Math.round(performance.now()-started);return {meshes:[],log}}
  const {W,H}={W:usable[0].gray!.w,H:usable[0].gray!.h}
  // Every second photo: on the cup, kettlebell and jar the hulls and their
  // selection came out the same (cup edges 3.9 to 3.6 mm) in three quarters
  // of the time, which goes to GPU round trips per decoder run.
  const same=usable.filter(f=>f.gray!.w===W && f.gray!.h===H).filter((_,i)=>i%2===0)
  const views=same.map(f=>new View(f))
  // Boxes of every object in every photo.
  const boxes=objects.map(o=>same.map((f,j)=>photoBox(views[j],f,W,H,o.sample)))
  const {ort,encoder,decoder,d}=await load(model)
  const p=compile(d)
  const scale=1024/Math.max(W,H),mw=Math.ceil(W*scale/4),mh=Math.ceil(H*scale/4)
  // Masks: per object a stack of [view slot][candidate][mh][mw] logits.
  const slots=objects.map((_,k)=>boxes[k].map((b,j)=>b?j:-1).filter(j=>j>=0))
  const stacks=objects.map((_,k)=>buffer(d,4*4*mw*mh*Math.max(1,slots[k].length)))
  const image=buffer(d,4*3*1024*1024)
  const prepareU=d.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
  const linear=d.createSampler({magFilter:'linear',minFilter:'linear'})
  const cropU=d.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
  const input=ort.Tensor.fromGpuBuffer(image,{dataType:'float32',dims:[1,3,1024,1024]})
  const labels=new ort.Tensor('float32',Float32Array.from([2,3]),[1,2])
  // Every photo stays on the GPU: the openings compare them (through.ts).
  const texture=d.createTexture({size:[W,H,same.length],format:'rgba8unorm',usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT})
  let segmented=false
  try{
    for(const [j,f] of same.entries()){
      if(!objects.some((_,k)=>boxes[k][j]))continue
      const bitmap=await createImageBitmap(f.photo!,{colorSpaceConversion:'none',premultiplyAlpha:'none'})
      d.queue.copyExternalImageToTexture({source:bitmap},{texture,origin:[0,0,j]},[bitmap.width,bitmap.height])
      bitmap.close()
      const uv=new ArrayBuffer(16)
      new Uint32Array(uv).set([W,H]);new Float32Array(uv)[2]=scale
      d.queue.writeBuffer(prepareU,0,uv)
      let encoderPass=d.createCommandEncoder(),pass=encoderPass.beginComputePass()
      pass.setPipeline(p.prepare)
      pass.setBindGroup(0,d.createBindGroup({layout:p.prepare.getBindGroupLayout(0),entries:[{binding:0,resource:texture.createView({dimension:'2d',baseArrayLayer:j,arrayLayerCount:1})},{binding:1,resource:linear},{binding:2,resource:{buffer:image}},{binding:3,resource:{buffer:prepareU}}]}))
      pass.dispatchWorkgroups(64,64)
      pass.end()
      d.queue.submit([encoderPass.finish()])
      const embedding=(await encoder.run({image:input})).image_embeddings
      const answers=[]
      for(const [k] of objects.entries()){
        const b=boxes[k][j]
        if(!b)continue
        const answer=await decoder.run({image_embeddings:embedding,point_coords:new ort.Tensor('float32',Float32Array.from(b.map(v=>v*scale)),[1,2,2]),point_labels:labels})
        d.queue.writeBuffer(cropU,0,new Uint32Array([mw,mh,slots[k].indexOf(j),0]))
        encoderPass=d.createCommandEncoder();pass=encoderPass.beginComputePass()
        pass.setPipeline(p.crop)
        pass.setBindGroup(0,d.createBindGroup({layout:p.crop.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:answer.masks.gpuBuffer as GPUBuffer}},{binding:1,resource:{buffer:stacks[k]}},{binding:2,resource:{buffer:cropU}}]}))
        pass.dispatchWorkgroups(Math.ceil(mw/16),Math.ceil(mh/16),4)
        pass.end()
        d.queue.submit([encoderPass.finish()])
        answers.push(answer)
      }
      // The crops must have read the answers before their buffers are reused.
      await d.queue.onSubmittedWorkDone()
      for(const a of answers){a.masks.dispose();a.scores.dispose()}
      embedding.dispose()
    }
    segmented=true
  }finally{
    image.destroy();prepareU.destroy();cropU.destroy()
    if(!segmented)texture.destroy()
  }
  // Hulls, then selection on the training photos.
  const meshes:Patch[]=[]
  try{
    const hulls:{mesh:Patch,solid:Solid,k:number}[]=[]
    for(const [k,o] of objects.entries()){
      const entry:HullLog['objects'][number]={views:slots[k].length}
      log.objects.push(entry)
      if(slots[k].length<.2*same.length){entry.reason='few views';continue}
      const shape=await hull(d,p,o,slots[k].map(j=>views[j]),slots[k].map(j=>same[j]),slots[k].map(j=>boxes[k][j]!),stacks[k],{W,H,scale,mw,mh,floor},entry,adaptive,
        {heap,texture,layers:slots[k],linear,patches,cell})
      if(shape){
        const {mesh,solid}=shape,primary=o.subject || (objects.length===1 && !patches.some(q=>q.id===detailId))
        mesh.id=primary?detailId:detailId+1+k
        hulls.push({mesh,solid,k});entry.triangles=mesh.positions.length/9
      }
    }
    if(hulls.length){
      const map=new Map(patches.map(q=>[q.id,q]))
      const positions=(m:Map<number,Patch>)=>meshPositions([...m.values()])
      const pairs=await PhotoPairs.create(positions(map),photos,photos.length)
      if(pairs){
        try{
          let current=await pairs.score([1])
          for(const {mesh,solid,k} of hulls){
            const entry=log.objects[k]
            if(mesh.id===detailId && log.subject){entry.reason='subject already rebuilt';continue}
            const trial=new Map(map)
            if(!replaceForeground(trial,mesh,cell)){entry.reason='triangle cap';continue}
            pairs.render(positions(trial))
            const scored=await pairs.score([1])
            const {mean,t}=pairs.gain(current,scored)
            entry.gain=mean;entry.t=t
            const outline=entry.outlineT??0
            entry.taken=!select || Math.min(t,outline)>-2 && Math.max(t,outline,(t+outline)/Math.SQRT2)>=2
            if(!entry.taken)continue
            current=scored
            const inside=await hollow(pairs,heap,trial,mesh,solid,current,cell,adaptive,positions)
            entry.hollow=inside.log
            if(inside.result){
              current=inside.result.scored
              trial.set(mesh.id,inside.result.patch)
              entry.triangles=inside.result.patch.positions.length/9
            }
            meshes.push(trial.get(mesh.id)!)
            if(mesh.id===detailId)log.subject={step:entry.step!,photos:entry.kept!,appearance:'silhouette',triangles:entry.triangles!}
            map.clear()
            for(const [id,q] of trial)map.set(id,q)
          }
        }finally{pairs.destroy()}
      }
    }
  }finally{
    texture.destroy()
    for(const s of stacks)s.destroy()
  }
  log.ms=Math.round(performance.now()-started)
  return {meshes,log}
}

// A rectangle of the support plane in squares of about one map cell: the
// renderer drops a whole triangle when one corner lies behind the camera.
export function supportPlane(x0:number,z0:number,x1:number,z1:number,y:number,cell:number){
  const nx=Math.ceil((x1-x0)/cell),nz=Math.ceil((z1-z0)/cell),out=new Float32Array(18*nx*nz)
  const x=(i:number)=>x0+(x1-x0)*i/nx,z=(k:number)=>z0+(z1-z0)*k/nz
  for(let k=0,o=0;k<nz;k++)for(let i=0;i<nx;i++,o+=18)
    out.set([x(i),y,z(k),x(i),y,z(k+1),x(i+1),y,z(k+1),x(i),y,z(k),x(i+1),y,z(k+1),x(i+1),y,z(k)],o)
  return out
}
function meshPositions(patches:Patch[]){
  const out=new Float32Array(patches.reduce((n,q)=>n+q.positions.length,0))
  let o=0
  for(const {positions} of patches){out.set(positions,o);o+=positions.length}
  return out
}

interface Frame2 {W:number,H:number,scale:number,mw:number,mh:number,floor:number}

async function hull(d:GPUDevice,p:Pipelines,o:Proposal,views:View[],frames:Reference[],boxes:number[][],stack:GPUBuffer,g:Frame2,entry:HullLog['objects'][number],adaptive:boolean,
    scene:{heap:Heap,texture:GPUTexture,layers:number[],linear:GPUSampler,patches:Patch[],cell:number}){
  const V=views.length
  // Voxels the size of a mask cell (4 / scale photo pixels) at the
  // object's median distance from the cameras, within a voxel budget.
  const center=o.lo.clone().add(o.hi).multiplyScalar(.5)
  const sizes=views.map((v,j)=>{
    const c=center.clone().applyMatrix4(v.toCamera)
    return 4/g.scale*-c.z/(frames[j].projection[0]*g.W/2)
  })
  const extent=Math.max(o.hi.x-o.lo.x,o.hi.y-o.lo.y,o.hi.z-o.lo.z)
  const margin=.25*extent
  const lo=o.lo.clone().subScalar(margin),hi=o.hi.clone().addScalar(margin)
  lo.y=g.floor
  const budget=2**21
  const record=new Float32Array(24*V)
  for(const [j,v] of views.entries()){
    record.set(v.toCamera.elements,24*j)
    const P=frames[j].projection
    record.set([P[0],P[5],P[8],P[9],...boxes[j]],24*j+16)
  }
  const Vb=buffer(d,record.byteLength);d.queue.writeBuffer(Vb,0,record)
  const sel=new Uint32Array(V),selb=buffer(d,4*V)
  const U=d.createBuffer({size:64,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
  const owned:GPUBuffer[]=[Vb,selb,U]
  try{
    for(let grow=0;grow<3;grow++){
      let step=median(sizes)
      const volume=(hi.x-lo.x)*(hi.y-lo.y)*(hi.z-lo.z)
      step=Math.max(step,Math.cbrt(volume/budget))
      const x0=Math.floor(lo.x/step),z0=Math.floor(lo.z/step)
      const nx=Math.ceil(hi.x/step)-x0+1,ny=Math.ceil((hi.y-g.floor)/step)+1,nz=Math.ceil(hi.z/step)-z0+1
      const n=nx*ny*nz
      entry.step=step
      const u=new ArrayBuffer(64),ui=new Uint32Array(u),uf=new Float32Array(u)
      ui.set([nx,ny,nz,V]);uf.set([x0*step,g.floor,z0*step,step],4);ui.set([g.mw,g.mh,5,0],8);uf.set([g.W,g.H,g.scale,0],12)
      d.queue.writeBuffer(U,0,u)
      const share=buffer(d,4*n),counts=buffer(d,4*32),bins=buffer(d,4*V*g.mw*g.mh),hist=buffer(d,4*128*V)
      owned.push(share,counts,bins,hist)
      const groups=Math.ceil(n/64),gx=Math.min(groups,65535),gy=Math.ceil(groups/65535)
      const voteGroup=d.createBindGroup({layout:p.vote.getBindGroupLayout(0),entries:[stack,Vb,selb,share,counts,U].map((buffer,binding)=>({binding,resource:{buffer}}))})
      const splatGroup=d.createBindGroup({layout:p.splat.getBindGroupLayout(0),entries:[share,Vb,bins,U].map((buffer,binding)=>({binding,resource:{buffer}}))})
      const histGroup=d.createBindGroup({layout:p.histogram.getBindGroupLayout(0),entries:[stack,bins,hist,U].map((buffer,binding)=>({binding,resource:{buffer}}))})
      sel.fill(0)
      let q=-1,agreement=0,kept=V
      for(let it=0;it<4;it++){
        d.queue.writeBuffer(selb,0,sel)
        const e=d.createCommandEncoder()
        e.clearBuffer(counts);e.clearBuffer(bins);e.clearBuffer(hist)
        const pass=e.beginComputePass()
        pass.setPipeline(p.vote);pass.setBindGroup(0,voteGroup);pass.dispatchWorkgroups(gx,gy)
        pass.setPipeline(p.splat);pass.setBindGroup(0,splatGroup);pass.dispatchWorkgroups(gx,gy,V)
        pass.setPipeline(p.histogram);pass.setBindGroup(0,histGroup);pass.dispatchWorkgroups(Math.ceil(g.mw*g.mh/256),1,V)
        pass.end()
        d.queue.submit([e.finish()])
        const occupied=new Uint32Array(await readBack(d,counts,4*32)),H=new Uint32Array(await readBack(d,hist,4*128*V))
        // Agreement of view v's candidate c with the hull at threshold k.
        const iou=(v:number,c:number,k:number)=>{
          let inter=0,mask=0,proj=0
          for(let b=0;b<21;b++){
            const m=H[128*v+21*c+b],all=H[128*v+84+b]
            mask+=m
            if(b>=k+1){inter+=m;proj+=all}
          }
          const union=mask+proj-inter
          return union?inter/union:0
        }
        let best=-1,bestK=-1,above=0
        for(let b=1;b<21;b++)above+=occupied[b]
        for(let k=0;k<20;k++){
          if(above<10)break
          const m=median([...Array(V).keys()].filter(v=>sel[v]<4).map(v=>iou(v,sel[v],k)))
          if(m>best){best=m;bestK=k}
          above-=occupied[k+1]
        }
        if(bestK<0)break
        q=.5+.025*bestK;agreement=best
        if(it===3)break
        // Each view's best candidate at q, and views far below the median.
        const scores=[...Array(V).keys()].map(v=>{
          let c=0,s=-1
          for(let k=0;k<4;k++){const value=iou(v,k,bestK);if(value>s){s=value;c=k}}
          return {c,s}
        })
        const med=median(scores.map(s=>s.s)),mad=median(scores.map(s=>Math.abs(s.s-med)))
        kept=0
        for(const [v,{c,s}] of scores.entries()){sel[v]=s>=med-3*1.4826*mad?c:4;if(sel[v]<4)kept++}
      }
      entry.q=q;entry.agreement=agreement;entry.kept=kept
      if(q<0 || agreement<.5){entry.reason='no agreement';return}
      const values=new Float32Array(await readBack(d,share,4*n))
      let touches=false,voxels=0
      for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
        if(values[i+nx*(j+ny*k)]<q-1e-4)continue
        voxels++
        if(i===0 || i===nx-1 || k===0 || k===nz-1 || j===ny-1)touches=true
      }
      entry.voxels=voxels
      if(touches && grow<2){
        lo.x-=margin;lo.z-=margin;hi.x+=margin;hi.z+=margin;hi.y+=margin
        continue
      }
      const surface=(values:Float32Array)=>{
        const field=new Float32Array(n)
        for(let i=0;i<n;i++)field[i]=q-1e-4-values[i]
        if(touches || !cleanSubject(field,nx,ny,nz)){entry.reason='incomplete shape';return}
        const mesh=detailMesh({step,x:x0,y:0,z:z0,w:nx,h:ny,l:nz,field,support:new Uint8Array(n).fill(255),floor:g.floor,threshold:0},adaptive)
        if(!mesh)entry.reason='too many triangles'
        return mesh && Object.assign(mesh,{field})
      }
      let mesh=surface(values)
      if(!mesh)return
      // The map without the object, closed by the support plane under it.
      const rest=new Map(scene.patches.map(q=>[q.id,q])),id=NaN
      if(replaceForeground(rest,{id,positions:mesh.positions,stats:mesh.stats},scene.cell)){
        rest.delete(id)
        const y=g.floor,plane=supportPlane(x0*step,z0*step,(x0+nx-1)*step,(z0+nz-1)*step,y,scene.cell)
        const backdrop=await Backdrop.create(d,scene.heap,views,frames,scene.texture,scene.layers,scene.linear,stack,selb,mesh.positions,
          meshPositions([...rest.values(),{id,positions:plane,stats:new Float32Array(0)}]),{nx,ny,nz,x:x0*step,y,z:z0*step,step,q},g)
        try{
          entry.openings=await backdrop.open(share)
          if(entry.openings.voxels){
            const open=surface(new Float32Array(await readBack(d,share,4*n)))
            if(open)mesh=open
            else entry.reason=undefined
          }
          const trial=new Map(scene.patches.map(q=>[q.id,q]))
          if(replaceForeground(trial,{id,positions:mesh.positions,stats:mesh.stats},scene.cell)){
            const {mean,t}=await backdrop.gain(meshPositions(scene.patches),meshPositions([...trial.values()]))
            entry.outline=mean;entry.outlineT=t
          }
        }finally{backdrop.destroy()}
      }
      Object.assign(entry,{sourceTriangles:mesh.sourceTriangles,error:mesh.error,euler:mesh.euler})
      const solid:Solid={field:mesh.field,nx,ny,nz,x:x0,z:z0,step,q,floor:g.floor}
      return {mesh:{id:0,positions:mesh.positions,stats:mesh.stats} as Patch,solid}
    }
  }finally{
    for(const b of owned)b.destroy()
  }
}
