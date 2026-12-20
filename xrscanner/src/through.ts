import {Matrix4} from 'three'
import type {View} from './frame.ts'
import type {Reference} from './reference.ts'
import {Heap} from './kernels.ts'
import {paired} from './scale.ts'
import {storage,readBack,MeshRenderer} from './gpu.ts'

// Openings in a silhouette hull, from the background seen through them.
//
// A segmenter's mask often fills the gap under a handle, and a visual hull
// of such masks is a solid arch. The photos still show the known background
// there. Background subtraction with known geometry: warp the other photos
// onto the map behind the object (the map without it, closed by the support
// plane) and compare each mask cell with their median color. The residual
// below which background is likelier than object is learned from the
// recording (kernel open_regions).
// Three tests keep real openings only, without a size or color rule:
//   - The region is enclosed by the hull's projection. Clear plastic shows
//     the background too, but up to the object's own outline.
//   - Whole rays through the region are cleared by regions of other views.
//     Lining that happens to match the floor's color, or a highlight, clears
//     some voxels on a ray, not all of them. Regions that fail for most of
//     their rays are dropped and the others tested again until none fails.
//     This is free space confirmed by a surface seen behind it (Merrell et
//     al. 2007), asked of regions instead of depth samples.
//   - A voxel is cleared when more than the share 1 - q of the verified
//     views see through it: the hull's own robustness to pose errors.
// The same comparison judges a finished mesh (gain): it should stand in front
// of the background in exactly the cells that do not show it.
// Measured offline 2026-12-19: both kettlebells verify the gap under the grip
// (12 and 23 views), the boot, bottle and jar verify nothing.

// Views (V, stride 48): world to camera [16], projection terms 0, 5, 8, 9,
// near box in mask cells [4], camera to world [16], inverse projection terms
// 0, 5, 8, 9 (as scales and offsets of the ray), texture layer, 3 unused.
const residualCode=/* wgsl */`
struct U{mw:u32,mh:u32,views:u32,w:u32,h:u32,cell:f32,pad0:u32,pad1:u32}
@group(0) @binding(0) var photos:texture_2d_array<f32>;
@group(0) @binding(1) var linear:sampler;
@group(0) @binding(2) var<storage,read> back:array<f32>;
@group(0) @binding(3) var<storage,read> front:array<f32>;
@group(0) @binding(4) var<storage,read> masks:array<f32>;
@group(0) @binding(5) var<storage,read> sel:array<u32>;
@group(0) @binding(6) var<storage,read> V:array<f32>;
@group(0) @binding(7) var<storage,read_write> residual:array<f32>;
@group(0) @binding(8) var<storage,read_write> flags:array<u32>;
@group(0) @binding(9) var<uniform> u:U;
fn mat(o:u32)->mat4x4f{
  return mat4x4f(V[o],V[o+1u],V[o+2u],V[o+3u],V[o+4u],V[o+5u],V[o+6u],V[o+7u],
    V[o+8u],V[o+9u],V[o+10u],V[o+11u],V[o+12u],V[o+13u],V[o+14u],V[o+15u]);
}
fn pixel(v:u32,p:vec2f)->u32{
  let x=min(u32(max(p.x,0.0)),u.w-1u);let y=min(u32(max(p.y,0.0)),u.h-1u);
  return (v*u.h+y)*u.w+x;
}
fn masked(v:u32,c:vec2i)->bool{
  if(sel[v]>3u || c.x<0 || c.y<0 || c.x>=i32(u.mw) || c.y>=i32(u.mh)){return false;}
  return masks[(v*u.mh+u32(c.y))*u.mw+u32(c.x)]>0.0;
}
// The object, or within one mask cell of it, at photo position p of view v.
fn covered(v:u32,p:vec2f)->bool{
  for(var dy=-1;dy<=1;dy++){for(var dx=-1;dx<=1;dx++){
    let q=p+vec2f(f32(dx),f32(dy))*u.cell;
    if(q.x<0.0 || q.y<0.0 || q.x>=f32(u.w) || q.y>=f32(u.h)){continue;}
    if(front[pixel(v,q)]>0.0 || masked(v,vec2i(q/u.cell))){return true;}
  }}
  return false;
}
fn color(v:u32,p:vec2f)->vec3f{
  return 255.0*textureSampleLevel(photos,linear,p/vec2f(f32(u.w),f32(u.h)),u32(V[48u*v+44u]),0.0).rgb;
}
@compute @workgroup_size(8,8,1)
fn compare(@builtin(global_invocation_id) g:vec3u){
  let v=g.z;
  if(g.x>=u.mw || g.y>=u.mh){return;}
  let at=(v*u.mh+g.y)*u.mw+g.x;
  let p=(vec2f(g.xy)+0.5)*u.cell;
  var r=-1.0;var f=0u;
  if(p.x<f32(u.w) && p.y<f32(u.h)){
    let o=48u*v;
    if(front[pixel(v,p)]>0.0){f|=1u;}
    if(masked(v,vec2i(g.xy))){f|=2u;}
    if(f32(g.x)>=V[o+20u] && f32(g.y)>=V[o+21u] && f32(g.x)<=V[o+22u] && f32(g.y)<=V[o+23u]){f|=4u;}
    if(covered(v,p)){f|=8u;}
    let d=back[pixel(v,p)];
    if(d>0.0 && (f&13u)!=0u){
      let nx=2.0*p.x/f32(u.w)-1.0;let ny=1.0-2.0*p.y/f32(u.h);
      let toWorld=mat(o+24u);
      let world=toWorld*vec4f((nx+V[o+42u])/V[o+40u]*d,(ny+V[o+43u])/V[o+41u]*d,-d,1.0);
      var c:array<vec3f,64>;var n=0u;
      for(var j=0u;j<u.views && n<64u;j++){
        let b=48u*j;
        // The smallest baseline of the stereo sweep (mvs.ts): a photo from
        // the same place repeats the same view, not the background.
        if(j==v || distance(vec3f(V[b+36u],V[b+37u],V[b+38u]),toWorld[3].xyz)<0.04*d){continue;}
        let k=mat(b)*world;
        if(!(-k.z>0.1)){continue;}
        let q=vec2f(f32(u.w)*0.5*(1.0+(V[b+16u]*k.x+V[b+18u]*k.z)/(-k.z)),f32(u.h)*0.5*(1.0-(V[b+17u]*k.y+V[b+19u]*k.z)/(-k.z)));
        if(q.x<0.0 || q.y<0.0 || q.x>=f32(u.w) || q.y>=f32(u.h)){continue;}
        // Visible there: the map's depth agrees as in scale.ts, no object in front.
        if(abs(back[pixel(j,q)]+k.z)>0.03*(-k.z) || covered(j,q)){continue;}
        c[n]=color(j,q);n++;
      }
      if(n>=3u){
        // Median of each channel (insertion sort).
        for(var a=1u;a<n;a++){
          let x=c[a];
          for(var ch=0u;ch<3u;ch++){
            var m=a;
            loop{if(m==0u || c[m-1u][ch]<=x[ch]){break;}c[m][ch]=c[m-1u][ch];m--;}
            c[m][ch]=x[ch];
          }
        }
        let e=abs(color(v,p)-0.5*(c[(n-1u)/2u]+c[n/2u]));
        r=(e.x+e.y+e.z)/3.0;
      }
    }
  }
  residual[at]=r;flags[at]=f;
}`

// Voxel passes over the hull grid; project() follows objects.ts splat.
const voxelCode=/* wgsl */`
struct G{nx:u32,ny:u32,nz:u32,views:u32,ox:f32,oy:f32,oz:f32,step:f32,mw:u32,mh:u32,q:f32,cell:f32,w:f32,h:f32,pad0:f32,pad1:f32}
@group(0) @binding(0) var<storage,read_write> share:array<f32>;
@group(0) @binding(1) var<storage,read> V:array<f32>;
@group(0) @binding(2) var<storage,read> labels:array<u32>;
@group(0) @binding(3) var<storage,read> verified:array<u32>;
@group(0) @binding(4) var<storage,read_write> through:array<u32>;
@group(0) @binding(5) var<storage,read_write> rays:array<atomic<u32>>;
@group(0) @binding(6) var<storage,read_write> stats:array<atomic<u32>>;
@group(0) @binding(7) var<uniform> g_:G;
const NONE=0xffffffffu;
fn voxel(i:u32)->vec3f{
  let x=i%g_.nx;let y=(i/g_.nx)%g_.ny;let z=i/(g_.nx*g_.ny);
  return vec3f(g_.ox+f32(x)*g_.step,g_.oy+f32(y)*g_.step,g_.oz+f32(z)*g_.step);
}
// Mask cell of a world point in view v, NONE outside the photo.
fn cellOf(v:u32,p:vec3f)->u32{
  let o=48u*v;
  let cx=V[o]*p.x+V[o+4u]*p.y+V[o+8u]*p.z+V[o+12u];
  let cy=V[o+1u]*p.x+V[o+5u]*p.y+V[o+9u]*p.z+V[o+13u];
  let cz=V[o+2u]*p.x+V[o+6u]*p.y+V[o+10u]*p.z+V[o+14u];
  if(!(-cz>0.1)){return NONE;}
  let x=g_.w*0.5*(1.0+(V[o+16u]*cx+V[o+18u]*cz)/(-cz));
  let y=g_.h*0.5*(1.0-(V[o+17u]*cy+V[o+19u]*cz)/(-cz));
  if(x<0.0 || y<0.0 || x>=g_.w || y>=g_.h){return NONE;}
  return (v*g_.mh+min(u32(y/g_.cell),g_.mh-1u))*g_.mw+min(u32(x/g_.cell),g_.mw-1u);
}
fn index(g:vec3u)->u32{return g.x+g.y*65535u*64u;}
fn solid(i:u32)->bool{return i<g_.nx*g_.ny*g_.nz && share[i]>=g_.q-1e-4;}
// How many verified regions see through each voxel of the hull.
@compute @workgroup_size(64,1,1)
fn count(@builtin(global_invocation_id) g:vec3u){
  let i=index(g);
  if(!solid(i)){return;}
  let p=voxel(i);var n=0u;
  for(var v=0u;v<g_.views;v++){
    let c=cellOf(v,p);
    if(c==NONE){continue;}
    let l=labels[c];
    if(l!=0u && l!=NONE && verified[l]!=0u){n++;}
  }
  through[i]=n;
}
// Rays of verified regions: 1 where one crosses the hull, 2 where a voxel on
// it is cleared by its own region only.
@compute @workgroup_size(64,1,1)
fn cross_(@builtin(global_invocation_id) g:vec3u){
  let i=index(g);
  if(!solid(i) || through[i]==0u){return;}
  let c=cellOf(g.z,voxel(i));
  if(c==NONE){return;}
  let l=labels[c];
  if(l==0u || l==NONE || verified[l]==0u){return;}
  atomicOr(&rays[c],select(1u,3u,through[i]<2u));
}
// Per region the rays that cross the hull and those fully cleared by others.
@compute @workgroup_size(64,1,1)
fn tally(@builtin(global_invocation_id) g:vec3u){
  let c=index(g);
  if(c>=g_.views*g_.mw*g_.mh){return;}
  let r=atomicLoad(&rays[c]);
  if(r==0u){return;}
  atomicAdd(&stats[2u*labels[c]],1u);
  if(r==1u){atomicAdd(&stats[2u*labels[c]+1u],1u);}
}
// Clear the voxels that more than 1 - q of the verified views see through.
// verified[0] is unused by regions; verified[regions + 1 + v] marks views.
// A cleared voxel lies as far outside as a fully supported one lies inside,
// so that smoothing the field does not move the surface either way.
@compute @workgroup_size(64,1,1)
fn clear_(@builtin(global_invocation_id) g:vec3u){
  let i=index(g);
  if(!solid(i) || through[i]<2u){return;}
  let p=voxel(i);var seen=0u;
  for(var v=0u;v<g_.views;v++){
    if(verified[verified[0]+v]==0u){continue;}
    let c=cellOf(v,p);
    if(c!=NONE && labels[c]!=NONE){seen++;}
  }
  if(f32(through[i])>(1.0-g_.q)*f32(seen)){
    share[i]=2.0*g_.q-1.0;
    atomicAdd(&stats[0],1u);
  }
}`

// Cells where a mesh stands in front of the background (nearer by more than
// the 3 % its visibility test allows) and the photo does not show it, or
// neither: agreement of the old and the new mesh per view, and cells judged.
const agreeCode=/* wgsl */`
struct U{mw:u32,mh:u32,views:u32,w:u32,h:u32,cell:f32,threshold:f32,pad1:u32}
@group(0) @binding(0) var<storage,read> back:array<f32>;
@group(0) @binding(1) var<storage,read> before:array<f32>;
@group(0) @binding(2) var<storage,read> after:array<f32>;
@group(0) @binding(3) var<storage,read> residual:array<f32>;
@group(0) @binding(4) var<storage,read> flags:array<u32>;
@group(0) @binding(5) var<storage,read_write> counts:array<atomic<u32>>;
@group(0) @binding(6) var<uniform> u:U;
fn stands(z:f32,d:f32)->bool{return z>0.0 && z<0.97*d;}
@compute @workgroup_size(8,8,1)
fn agree(@builtin(global_invocation_id) g:vec3u){
  if(g.x>=u.mw || g.y>=u.mh){return;}
  let at=(g.z*u.mh+g.y)*u.mw+g.x;
  let r=residual[at];
  if(r<0.0 || (flags[at]&4u)==0u){return;}
  let p=vec2u((vec2f(g.xy)+0.5)*u.cell);
  let i=(g.z*u.h+min(p.y,u.h-1u))*u.w+min(p.x,u.w-1u);
  let object=r>=u.threshold;
  let a=stands(before[i],back[i]);let b=stands(after[i],back[i]);let o=4u*g.z;
  atomicAdd(&counts[o+2u],1u);
  if(a==object){atomicAdd(&counts[o],1u);}
  if(b==object){atomicAdd(&counts[o+1u],1u);}
  // Background inside the object's mask: seen through it, or a wrong mask.
  if(!object && (flags[at]&2u)!=0u){return;}
  if(b==object && a!=object){atomicAdd(&counts[o+3u],1u);}
  if(b!=object && a==object){atomicSub(&counts[o+3u],1u);}
}`

// Cells of the object's projection that the second mesh no longer covers, to
// within a mask cell, where the view's mask shows the object.
const lostCode=/* wgsl */`
struct U{mw:u32,mh:u32,views:u32,w:u32,h:u32,cell:f32,threshold:f32,pad1:u32}
@group(0) @binding(0) var<storage,read> before:array<f32>;
@group(0) @binding(1) var<storage,read> after:array<f32>;
@group(0) @binding(2) var<storage,read> flags:array<u32>;
@group(0) @binding(3) var<storage,read_write> counts:array<atomic<u32>>;
@group(0) @binding(4) var<uniform> u:U;
fn at(v:u32,c:vec2i)->u32{
  let p=vec2u((vec2f(c)+0.5)*u.cell);
  return (v*u.h+min(p.y,u.h-1u))*u.w+min(p.x,u.w-1u);
}
@compute @workgroup_size(8,8,1)
fn lost(@builtin(global_invocation_id) g:vec3u){
  if(g.x>=u.mw || g.y>=u.mh){return;}
  if(!(before[at(g.z,vec2i(g.xy))]>0.0)){return;}
  atomicAdd(&counts[2u*g.z],1u);
  if((flags[(g.z*u.mh+g.y)*u.mw+g.x]&2u)==0u){return;}
  for(var dy=-1;dy<=1;dy++){for(var dx=-1;dx<=1;dx++){
    let c=vec2i(g.xy)+vec2i(dx,dy);
    if(c.x<0 || c.y<0 || c.x>=i32(u.mw) || c.y>=i32(u.mh)){continue;}
    if(after[at(g.z,c)]>0.0){return;}
  }}
  atomicAdd(&counts[2u*g.z+1u],1u);
}`

// What each mask cell shows: 1 the background, 2 something else, 0 unknown.
// Where the background is a raised piece of the object's own surface in the
// map, which the hull did not replace, the photo shows the object too.
const shownCode=/* wgsl */`
struct U{mw:u32,mh:u32,views:u32,w:u32,h:u32,cell:f32,threshold:f32,pad1:u32}
@group(0) @binding(0) var<storage,read> back:array<f32>;
@group(0) @binding(1) var<storage,read> own:array<f32>;
@group(0) @binding(2) var<storage,read> residual:array<f32>;
@group(0) @binding(3) var<storage,read_write> out:array<u32>;
@group(0) @binding(4) var<uniform> u:U;
@compute @workgroup_size(8,8,1)
fn show(@builtin(global_invocation_id) g:vec3u){
  if(g.x>=u.mw || g.y>=u.mh){return;}
  let i=(g.z*u.mh+g.y)*u.mw+g.x;let p=vec2u((vec2f(g.xy)+0.5)*u.cell);
  let at=(g.z*u.h+min(p.y,u.h-1u))*u.w+min(p.x,u.w-1u);
  var s=select(1u,2u,residual[i]>=u.threshold);
  if(residual[i]<0.0){s=0u;}
  if(own[at]>0.0 && own[at]<=1.001*back[at]){s=2u;}
  out[i]=s;
}`

type Passes=Record<'count'|'cross_'|'tally'|'clear_',GPUComputePipeline>
const pipelines=new WeakMap<GPUDevice,{compare:GPUComputePipeline,agree:GPUComputePipeline,lost:GPUComputePipeline,show:GPUComputePipeline,layout:GPUBindGroupLayout,passes:Passes}>()
function compile(d:GPUDevice){
  let p=pipelines.get(d)
  if(!p){
    const entry=(binding:number,type:GPUBufferBindingType):GPUBindGroupLayoutEntry=>({binding,visibility:GPUShaderStage.COMPUTE,buffer:{type}})
    const layout=d.createBindGroupLayout({entries:[entry(0,'storage'),entry(1,'read-only-storage'),entry(2,'read-only-storage'),
      entry(3,'read-only-storage'),entry(4,'storage'),entry(5,'storage'),entry(6,'storage'),entry(7,'uniform')]})
    const module=d.createShaderModule({code:voxelCode}),pl=d.createPipelineLayout({bindGroupLayouts:[layout]})
    const pass=(entryPoint:string)=>d.createComputePipeline({layout:pl,compute:{module,entryPoint}})
    p={layout,compare:d.createComputePipeline({layout:'auto',compute:{module:d.createShaderModule({code:residualCode}),entryPoint:'compare'}}),
      agree:d.createComputePipeline({layout:'auto',compute:{module:d.createShaderModule({code:agreeCode}),entryPoint:'agree'}}),
      lost:d.createComputePipeline({layout:'auto',compute:{module:d.createShaderModule({code:lostCode}),entryPoint:'lost'}}),
      show:d.createComputePipeline({layout:'auto',compute:{module:d.createShaderModule({code:shownCode}),entryPoint:'show'}}),
      passes:{count:pass('count'),cross_:pass('cross_'),tally:pass('tally'),clear_:pass('clear_')}}
    pipelines.set(d,p)
  }
  return p
}

export interface OpeningLog {regions:number,verified:number,views:number,voxels:number,threshold:number,rounds:number}
interface Grid {nx:number,ny:number,nz:number,x:number,y:number,z:number,step:number,q:number}
interface Photo {W:number,H:number,scale:number,mw:number,mh:number}

// The photos of one object against the known background behind it.
export class Backdrop {
  private d:GPUDevice
  private views:View[]
  private frames:Reference[]
  private grid:Grid
  private photo:Photo
  threshold=0 // residual from which object is likelier than background
  residuals=new Float32Array(0) // per view and mask cell, below 0 for unknown
  private regions=0
  private labels=new Uint32Array(0)
  private owned:{destroy():void}[]=[]
  private Vb!:GPUBuffer
  private back!:GPUBuffer
  private residual!:GPUBuffer
  private flags!:GPUBuffer
  private constructor(d:GPUDevice,views:View[],frames:Reference[],grid:Grid,photo:Photo){
    this.d=d;this.views=views;this.frames=frames;this.grid=grid;this.photo=photo
  }
  private keep<T extends {destroy():void}>(b:T){this.owned.push(b);return b}
  destroy(){this.release(0)}
  // Frees what a step added to the first `count` lasting buffers.
  private release(count:number){for(const b of this.owned.splice(count))b.destroy()}
  // A mesh's depth in every view.
  private render(positions:Float32Array){
    const {d,views,frames,photo:{W,H}}=this,out=this.keep(storage(d,4*views.length*W*H))
    const renderer=this.keep(new MeshRenderer(d,positions)),encoder=d.createCommandEncoder(),mvp=new Matrix4()
    for(const [j,v] of views.entries())renderer.render(encoder,mvp.fromArray(frames[j].projection).multiply(v.toCamera).elements,W,H,out,j*W*H)
    d.queue.submit([encoder.finish()])
    return out
  }
  private uniform(){
    const {d,photo:{W,H,scale,mw,mh}}=this,data=new ArrayBuffer(32)
    const U=this.keep(d.createBuffer({size:32,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}))
    new Uint32Array(data).set([mw,mh,this.views.length,W,H]);new Float32Array(data).set([4/scale,this.threshold],5)
    d.queue.writeBuffer(U,0,data)
    return U
  }
  // `hull` is the mesh of the uncut hull, `background` the map without the
  // object. photos holds each view's photo in `layers`, masks the candidate
  // masks and sel each view's choice, as in objects.ts.
  static async create(d:GPUDevice,heap:Heap,views:View[],frames:Reference[],photos:GPUTexture,layers:number[],linear:GPUSampler,
      masks:GPUBuffer,sel:GPUBuffer,hull:Float32Array,background:Float32Array,grid:Grid,photo:Photo){
    const me=new Backdrop(d,views,frames,grid,photo)
    try{
      const {W,H,scale,mw,mh}=photo,n=views.length,cells=n*mw*mh,cell=4/scale,p=compile(d),{nx,ny,nz,step}=grid
      const V=new Float32Array(48*n)
      for(const [j,v] of views.entries()){
        const P=frames[j].projection,o=48*j,m=v.toCamera.elements
        V.set(m,o);V.set([P[0],P[5],P[8],P[9]],o+16)
        // The grid's corners bound the photo's part around the object.
        let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity
        for(let c=0;c<8;c++){
          const x=grid.x+(c&1?nx-1:0)*step,y=grid.y+(c&2?ny-1:0)*step,z=grid.z+(c&4?nz-1:0)*step
          const cz=Math.min(-.1,m[2]*x+m[6]*y+m[10]*z+m[14])
          const u=W*.5*(1+(P[0]*(m[0]*x+m[4]*y+m[8]*z+m[12])+P[8]*cz)/-cz)/cell
          const t=H*.5*(1-(P[5]*(m[1]*x+m[5]*y+m[9]*z+m[13])+P[9]*cz)/-cz)/cell
          x0=Math.min(x0,u);y0=Math.min(y0,t);x1=Math.max(x1,u);y1=Math.max(y1,t)
        }
        V.set([x0,y0,x1,y1],o+20);V.set(v.toWorld.elements,o+24)
        V.set([P[0],P[5],P[8],P[9],layers[j]],o+40)
      }
      const Vb=me.Vb=me.keep(storage(d,V.byteLength));d.queue.writeBuffer(Vb,0,V)
      const back=me.back=me.render(background)
      const residual=me.residual=me.keep(storage(d,4*cells)),flags=me.flags=me.keep(storage(d,4*cells))
      const lasting=me.owned.length,front=me.render(hull)
      const encoder=d.createCommandEncoder(),pass=encoder.beginComputePass()
      pass.setPipeline(p.compare)
      pass.setBindGroup(0,d.createBindGroup({layout:p.compare.getBindGroupLayout(0),entries:[{binding:0,resource:photos.createView({dimension:'2d-array'})},{binding:1,resource:linear},
        ...[back,front,masks,sel,Vb,residual,flags,me.uniform()].map((buffer,k)=>({binding:k+2,resource:{buffer}}))]}))
      pass.dispatchWorkgroups(Math.ceil(mw/8),Math.ceil(mh/8),n)
      pass.end()
      d.queue.submit([encoder.finish()])
      const [r,f]=await Promise.all([readBack(d,residual,4*cells),readBack(d,flags,4*cells)])
      me.release(lasting)
      // Regions (kernel open_regions). The smallest one fills its 3×3 median.
      const R=heap.space('open-residual',4*cells),F=heap.space('open-flags',cells),L=heap.space('open-labels',4*cells),
        S=heap.space('open-smooth',4*mw*mh),Q=heap.space('open-queue',4*mw*mh),E=heap.space('open-record',80)
      me.residuals=new Float32Array(r)
      new Float32Array(heap.buffer,R,cells).set(me.residuals)
      new Uint8Array(heap.buffer,F,cells).set(new Uint32Array(f))
      new Float64Array(heap.buffer,E,10).set([n,mw,mh,R,F,L,S,Q,9,0])
      me.regions=heap.kernels.open_regions(E)
      me.threshold=new Float64Array(heap.buffer,E,10)[9]
      me.labels=new Uint32Array(heap.buffer,L,cells).slice()
      return me
    }catch(e){me.destroy();throw e}
  }
  // Clears the hull's voxels (share, the grid's x, y, z) that the photos see
  // through. Without a verified opening share is unchanged.
  async open(share:GPUBuffer):Promise<OpeningLog>{
    const lasting=this.owned.length
    try{return await this.clear(share)}finally{this.release(lasting)}
  }
  private async clear(share:GPUBuffer):Promise<OpeningLog>{
    const {d,regions,labels:labelsOf,grid,photo:{W,H,scale,mw,mh},Vb}=this,n=this.views.length,cells=n*mw*mh,p=compile(d)
    const {nx,ny,nz,step}=grid,log:OpeningLog={regions,verified:0,views:0,voxels:0,threshold:this.threshold,rounds:0}
    if(!regions)return log
    const keep=(bytes:number)=>this.keep(storage(d,bytes))
    const labels=keep(4*cells);d.queue.writeBuffer(labels,0,labelsOf as Uint32Array<ArrayBuffer>)
    const verified=new Uint32Array(regions+1+n).fill(1);verified[0]=regions+1
    const Y=keep(verified.byteLength),through=keep(4*nx*ny*nz),rays=keep(4*cells),stats=keep(8*(regions+1))
    const G=this.keep(d.createBuffer({size:64,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})),gd=new ArrayBuffer(64)
    new Uint32Array(gd).set([nx,ny,nz,n]);new Float32Array(gd).set([grid.x,grid.y,grid.z,step],4);new Uint32Array(gd).set([mw,mh],8);new Float32Array(gd).set([grid.q,4/scale,W,H],10)
    d.queue.writeBuffer(G,0,gd)
    const group=d.createBindGroup({layout:p.layout,entries:[share,Vb,labels,Y,through,rays,stats,G].map((buffer,binding)=>({binding,resource:{buffer}}))})
    let pass:GPUComputePassEncoder
    const dispatch=(name:keyof Passes,items:number,z=1)=>{
      const groups=Math.ceil(items/64)
      pass.setPipeline(p.passes[name]);pass.dispatchWorkgroups(Math.min(groups,65535),Math.ceil(groups/65535),z)
    }
    const voxels=nx*ny*nz
    // Each round can only drop regions, so this ends.
    for(;;){
      log.rounds++
      d.queue.writeBuffer(Y,0,verified)
      const encoder=d.createCommandEncoder()
      encoder.clearBuffer(rays);encoder.clearBuffer(stats);encoder.clearBuffer(through)
      pass=encoder.beginComputePass();pass.setBindGroup(0,group)
      dispatch('count',voxels);dispatch('cross_',voxels,n);dispatch('tally',cells)
      pass.end();d.queue.submit([encoder.finish()])
      const s=new Uint32Array(await readBack(d,stats,8*(regions+1)))
      let dropped=0
      log.verified=0
      for(let l=1;l<=regions;l++){
        if(!verified[l])continue
        if(2*s[2*l+1]>s[2*l])log.verified++
        else{verified[l]=0;dropped++}
      }
      if(!log.verified)return log
      if(!dropped)break
    }
    const size=mw*mh
    for(let v=0;v<n;v++){
      let any=0
      for(let i=v*size;i<(v+1)*size && !any;i++)if(labelsOf[i] && labelsOf[i]!==0xffffffff && verified[labelsOf[i]])any=1
      verified[regions+1+v]=any;log.views+=any
    }
    d.queue.writeBuffer(Y,0,verified)
    const encoder=d.createCommandEncoder();encoder.clearBuffer(stats)
    pass=encoder.beginComputePass();pass.setBindGroup(0,group);dispatch('clear_',voxels);pass.end()
    d.queue.submit([encoder.finish()])
    log.voxels=new Uint32Array(await readBack(d,stats,4))[0]
    return log
  }
  // What the object's silhouettes lose from one mesh of it to another: the
  // median over the views of the share of its projection.
  async lost(before:Float32Array,after:Float32Array){
    const {d,photo:{mw,mh}}=this,n=this.views.length,p=compile(d)
    const lasting=this.owned.length,counts=this.keep(storage(d,8*n)),encoder=d.createCommandEncoder()
    const buffers=[this.render(before),this.render(after),this.flags,counts,this.uniform()]
    const pass=encoder.beginComputePass()
    pass.setPipeline(p.lost)
    pass.setBindGroup(0,d.createBindGroup({layout:p.lost.getBindGroupLayout(0),entries:buffers.map((buffer,binding)=>({binding,resource:{buffer}}))}))
    pass.dispatchWorkgroups(Math.ceil(mw/8),Math.ceil(mh/8),n)
    pass.end()
    d.queue.submit([encoder.finish()])
    const c=new Uint32Array(await readBack(d,counts,8*n)),share:number[]=[]
    this.release(lasting)
    for(let v=0;v<n;v++)if(c[2*v])share.push(c[2*v+1]/c[2*v])
    return share.sort((a,b)=>a-b)[share.length>>1]??0
  }
  // What every mask cell shows (shownCode), on the GPU and read back. `own`
  // holds the triangles of the object's raised surface in the map.
  async shown(own:Float32Array){
    const {d,photo:{mw,mh}}=this,n=this.views.length,p=compile(d),out=this.keep(storage(d,4*n*mw*mh))
    const lasting=this.owned.length,encoder=d.createCommandEncoder(),buffers=[this.back,this.render(own),this.residual,out,this.uniform()]
    const pass=encoder.beginComputePass()
    pass.setPipeline(p.show)
    pass.setBindGroup(0,d.createBindGroup({layout:p.show.getBindGroupLayout(0),entries:buffers.map((buffer,binding)=>({binding,resource:{buffer}}))}))
    pass.dispatchWorkgroups(Math.ceil(mw/8),Math.ceil(mh/8),n)
    pass.end()
    d.queue.submit([encoder.finish()])
    const cells=new Uint32Array(await readBack(d,out,4*n*mw*mh))
    this.release(lasting)
    return {buffer:out,cells}
  }
  // Paired comparison of two maps over the views, like PhotoPairs.gain: the
  // mean gain of `after` in the share of cells it and the photo agree on.
  // `clear` is the t value without the cells that show the background inside
  // the object's mask. Those say nothing certain against a mesh: either the
  // mask is wrong or the object is transparent.
  async gain(before:Float32Array,after:Float32Array){
    const {d,photo:{mw,mh}}=this,n=this.views.length,p=compile(d)
    // Threshold 0: this recording's colors do not tell object from background.
    if(!this.threshold)return {mean:0,t:0,clear:0}
    const lasting=this.owned.length,counts=this.keep(storage(d,16*n)),encoder=d.createCommandEncoder()
    const buffers=[this.back,this.render(before),this.render(after),this.residual,this.flags,counts,this.uniform()]
    const pass=encoder.beginComputePass()
    pass.setPipeline(p.agree)
    pass.setBindGroup(0,d.createBindGroup({layout:p.agree.getBindGroupLayout(0),entries:buffers.map((buffer,binding)=>({binding,resource:{buffer}}))}))
    pass.dispatchWorkgroups(Math.ceil(mw/8),Math.ceil(mh/8),n)
    pass.end()
    d.queue.submit([encoder.finish()])
    const c=new Int32Array(await readBack(d,counts,16*n)),dd:number[]=[],clear:number[]=[]
    this.release(lasting)
    for(let v=0;v<n;v++)if(c[4*v+2]){dd.push((c[4*v+1]-c[4*v])/c[4*v+2]);clear.push(c[4*v+3]/c[4*v+2])}
    return {...paired(dd),clear:paired(clear).t}
  }
}
