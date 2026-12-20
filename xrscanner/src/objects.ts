import {Matrix3,Matrix4,Vector3} from 'three'
import {View} from './frame.ts'
import type {Reference} from './reference.ts'
import type {Patch} from './fusion.ts'
import {cleanSubject,detailId,detailMesh,replaceForeground} from './detail.ts'
import {PhotoPairs} from './scale.ts'
import {Backdrop,type OpeningLog} from './through.ts'
import {hollow,type Solid,type HollowLog} from './hollow.ts'
import {Heap} from './kernels.ts'
import {MeshRenderer} from './gpu.ts'
import type {TrackModel} from './models.ts'
import {Smoother} from './smooth.ts'
import {loadTracker,merge,starts,track,type Start} from './track.ts'

// Objects the phone depth missed, rebuilt from their photo silhouettes.
//
// Motion-stereo depth blends a white cup or a low brush into the floor, and
// the photo points (mvs.ts) restore only their textured rims. The photos
// still show each object's outline. Each cluster of photo points above the
// support is an object proposal. Its box projected into six of the photos
// starts SAM 2.1's video tracker, which follows the object through the rest
// (track.ts), and a visual hull of the masks (Laurentini 1994) gives the
// shape. The hull is robust: a voxel is occupied when a share q of the views
// that see it put it inside their mask. q maximizes the median silhouette
// agreement (IoU of each view's mask with the hull's projection), and views
// far below the median agreement are dropped (median - 3 MAD), except where
// they show the known background through the hull. The surface
// follows the views' distances to their outlines, not the shares (depth), and
// is smoothed as far as views left out of it still agree (smooth.ts).
// Photos are a few pixels off their poses, so each round also shifts every
// mask to where it overlaps the hull best (align_outline), less what moving
// the whole object would explain (anchor).
// Holes of the masks that do not show the background, such as labels, are
// closed (close_holes), pieces apart from the object are emptied
// (drop_strays), and openings the masks filled, such as the gap under
// a handle, are cut out where the photos show the known background through
// them (through.ts).
// What the tracks left out, such as a cap, shows as space around the hull
// where most views see something other than the known background (evidence).
// It is tracked as well, and added when the photos prefer the larger hull.
// A hull replaces the fused mesh around it only where the training photos
// prefer it, by two paired t tests over photos: the texture its surface
// explains (PhotoPairs), and whether it stands in front of exactly the
// pixels that do not show the background (Backdrop.gain). Texture says
// nothing about a black grip, outlines nothing about a recess, so a gain is
// enough in either alone or in both together (Stouffer's method), as long as
// neither test is significantly against the hull.
//
// Open constants: proposal cells of one fusion cell with at least 3 points,
// 200 points an object and 0.7 m at most; a fifth of the photos must see an
// object; six starts; 5 views per voxel; q from 0.5 to 0.975 in 0.025 steps;
// 8 rounds; median agreement at least 0.5; ten folds for the smoothing; parts over 2 voxels in radius.

type Photo=Reference & {photo?:Blob}

interface Proposal {lo:Vector3,hi:Vector3,sample:Float32Array,subject:boolean,surface:Float32Array}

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
  const seen=new Set<number>(),out:Proposal[]=[],owner=new Map<number,number>()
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
    if(!subject)for(const c of cluster)owner.set(c,out.length)
    out.push({lo,hi,sample:new Float32Array(sample),subject,surface:subject && detail?detail:new Float32Array(0)})
  }
  // The map's own triangles of each object, raised above the noise band.
  const surfaces=out.map(()=>[] as number[])
  if(owner.size)for(const {positions:p} of patches)for(let i=0;i<p.length;i+=9){
    if(!((p[i+1]+p[i+4]+p[i+7])/3-floor>2*tolerance))continue
    const k=owner.get(key((p[i]+p[i+3]+p[i+6])/3,(p[i+2]+p[i+5]+p[i+8])/3))
    if(k!==undefined)for(let j=0;j<9;j++)surfaces[k].push(p[i+j])
  }
  for(const [k,o] of out.entries())if(!o.subject)o.surface=Float32Array.from(surfaces[k])
  return out
}

// Up to four points inside every object in every photo (pixels), where the
// map shows its surface (kernel prompt_points). A box alone leaves open
// which of the things in it is meant: a carton standing on a kettlebell, or
// the floor under a grip.
async function interiorPoints(d:GPUDevice,heap:Heap,objects:Proposal[],patches:Patch[],photos:Photo[],views:View[],boxes:(number[]|undefined)[][],mw:number,mh:number){
  const cells=mw*mh,n=photos.length,depth=buffer(d,4*cells*n*(1+objects.length)),encoder=d.createCommandEncoder(),mvp=new Matrix4()
  const renderers=[new MeshRenderer(d,meshPositions(patches)),...objects.map(o=>new MeshRenderer(d,o.surface))]
  const {w:W,h:H}=photos[0].gray!,scale=1024/Math.max(W,H),sx=W*scale/4/mw,sy=H*scale/4/mh
  try{
    for(const [k,r] of renderers.entries())for(const [j,f] of photos.entries()){
      if(k?!boxes[k-1][j]:!boxes.some(b=>b[j]))continue
      r.render(encoder,mvp.fromArray(f.projection).multiply(views[j].toCamera).elements,mw,mh,depth,(k*n+j)*cells)
    }
    d.queue.submit([encoder.finish()])
    const all=new Float32Array(await readBack(d,depth,4*cells*n*renderers.length))
    const own=heap.space('seed-object',4*cells),map=heap.space('seed-map',4*cells),scratch=heap.space('seed-scratch',4*cells),out=heap.space('seed-out',32)
    return objects.map((_,k)=>photos.map((_,j)=>{
      if(!boxes[k][j])return []
      const at=((k+1)*n+j)*cells
      new Float32Array(heap.buffer,own,cells).set(all.subarray(at,at+cells))
      new Float32Array(heap.buffer,map,cells).set(all.subarray(j*cells,(j+1)*cells))
      const count=heap.kernels.prompt_points(own,map,mw,mh,4,.3,scratch,out)
      // The render spans the photo with mw x mh cells, the masks are padded.
      return Array.from(new Float32Array(heap.buffer,out,2*count),(v,i)=>v*4/scale*(i&1?sy:sx))
    }))
  }finally{
    depth.destroy()
    for(const r of renderers)r.destroy()
  }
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
@group(0) @binding(0) var photo:texture_2d<f32>;
@group(0) @binding(1) var linear:sampler;
@group(0) @binding(2) var<storage,read_write> image:array<f32>;
// The photo stretched over 1024 x 1024 (bilinear), normalized with the
// ImageNet mean and deviation: the tracker's input.
@compute @workgroup_size(16,16,1)
fn prepare(@builtin(global_invocation_id) g:vec3u){
  let rgb=textureSampleLevel(photo,linear,(vec2f(g.xy)+0.5)/1024.0,0.0).rgb*255.0;
  let c=(rgb-vec3f(123.675,116.28,103.53))/vec3f(58.395,57.12,57.375);
  let i=g.y*1024u+g.x;
  image[i]=c.r;image[1048576u+i]=c.g;image[2097152u+i]=c.b;
}
// One answer of the tracker (256 x 256 logits over the photo) at the cells of
// the masks (4 / scale photo pixels), into its slot of the stack.
struct C{mw:u32,mh:u32,slot:u32,pad:u32,w:f32,h:f32,scale:f32,pad2:f32}
@group(0) @binding(0) var<storage,read> logits:array<f32>;
@group(0) @binding(1) var<storage,read_write> stack:array<f32>;
@group(0) @binding(2) var<uniform> c:C;
@compute @workgroup_size(16,16,1)
fn crop(@builtin(global_invocation_id) g:vec3u){
  if(g.x>=c.mw || g.y>=c.mh){return;}
  let p=clamp((vec2f(g.xy)+0.5)*4.0/c.scale/vec2f(c.w,c.h)*256.0-0.5,vec2f(0.0),vec2f(255.0));
  let a=vec2u(p);let b=min(a+1u,vec2u(255u));let f=p-vec2f(a);
  stack[(c.slot*c.mh+g.y)*c.mw+g.x]=mix(mix(logits[a.y*256u+a.x],logits[a.y*256u+b.x],f.x),mix(logits[b.y*256u+a.x],logits[b.y*256u+b.x],f.x),f.y);
}`

// Per voxel the share of views that put it inside their chosen mask; per
// voxel and view the hull's projection at every share threshold; per view
// the silhouette agreement at every threshold.
const hullCode=/* wgsl */`
struct U{nx:u32,ny:u32,nz:u32,views:u32,ox:f32,oy:f32,oz:f32,step:f32,
  mw:u32,mh:u32,minSeen:u32,pad:u32,w:f32,h:f32,scale:f32,q:f32}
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
fn logit(v:u32,x:u32,y:u32)->f32{return masks[v*u.mw*u.mh+y*u.mw+x];}
@compute @workgroup_size(64,1,1)
fn vote(@builtin(global_invocation_id) g:vec3u){
  let i=g.x+g.y*65535u*64u;
  let n=u.nx*u.ny*u.nz;
  if(i>=n){return;}
  let p=voxel(i);
  var seen=0u;var inside=0u;
  for(var v=0u;v<u.views;v++){
    if(sel[v]!=0u){continue;}
    let q=project(v,p);
    if(q.x<0.0){continue;}
    seen++;
    // Bilinear logit at the point; mask cells are 4 / scale photo pixels.
    let m=clamp(q*u.scale/4.0-0.5,vec2f(0.0),vec2f(f32(u.mw-1u),f32(u.mh-1u)));
    let x0=u32(m.x);let y0=u32(m.y);let x1=min(x0+1u,u.mw-1u);let y1=min(y0+1u,u.mh-1u);
    let f=m-vec2f(f32(x0),f32(y0));
    let l=mix(mix(logit(v,x0,y0),logit(v,x1,y0),f.x),mix(logit(v,x0,y1),logit(v,x1,y1),f.x),f.y);
    if(l>0.0){inside++;}
  }
  var s=0.0;
  if(seen>=u.minSeen){s=f32(inside)/f32(seen);}
  share[i]=s;
  atomicAdd(&counts[binOf(s)],1u);
}
// How deep each voxel lies in the hull, in voxels (negative inside): of its
// signed distances to the views' outlines (here masks holds those, in
// cells) the one that share q of the views exceeds. Shares jump from voxel to
// voxel, so a surface drawn through them would hug the innermost voxels at a
// strict q.
@group(0) @binding(6) var<storage,read_write> field:array<f32>;
@compute @workgroup_size(64,1,1)
fn depth(@builtin(global_invocation_id) g:vec3u){
  let i=g.x+g.y*65535u*64u;
  if(i>=u.nx*u.ny*u.nz){return;}
  let p=voxel(i);
  var low:array<f32,64>; // the smallest distances, ascending
  var n=0u;var seen=0u;
  for(var v=0u;v<u.views;v++){
    if(sel[v]!=0u){continue;}
    let q=project(v,p);
    if(q.x<0.0){continue;}
    seen++;
    let m=clamp(q*u.scale/4.0-0.5,vec2f(0.0),vec2f(f32(u.mw-1u),f32(u.mh-1u)));
    let x0=u32(m.x);let y0=u32(m.y);let x1=min(x0+1u,u.mw-1u);let y1=min(y0+1u,u.mh-1u);
    let f=m-vec2f(f32(x0),f32(y0));
    let l=mix(mix(logit(v,x0,y0),logit(v,x1,y0),f.x),mix(logit(v,x0,y1),logit(v,x1,y1),f.x),f.y);
    let o=24u*v;
    let far=-(V[o+2u]*p.x+V[o+6u]*p.y+V[o+10u]*p.z+V[o+14u]);
    let size=4.0/u.scale*far/(V[o+16u]*u.w*0.5)/u.step; // voxels a mask cell
    let s=l*size;
    var k=min(n,63u);
    if(n>=64u && s>=low[63]){continue;}
    while(k>0u && low[k-1u]>s){low[k]=low[k-1u];k--;}
    low[k]=s;n=min(n+1u,64u);
  }
  var s=-1.0;
  if(seen>=u.minSeen){s=low[min(u32((1.0-u.q)*f32(seen)+1e-3),63u)];}
  field[i]=-s;
}
// The share of the views with a known background at each voxel that do not
// show it there: inside their mask, or something else (Backdrop.shown).
@group(0) @binding(7) var<storage,read> shown:array<u32>;
@compute @workgroup_size(64,1,1)
fn evidence(@builtin(global_invocation_id) g:vec3u){
  let i=g.x+g.y*65535u*64u;
  if(i>=u.nx*u.ny*u.nz){return;}
  let p=voxel(i);
  var known=0u;var object=0u;
  for(var v=0u;v<u.views;v++){
    if(sel[v]!=0u){continue;}
    let q=project(v,p);
    if(q.x<0.0){continue;}
    let c=min(vec2u(q*u.scale/4.0),vec2u(u.mw-1u,u.mh-1u));
    let s=shown[(v*u.mh+c.y)*u.mw+c.x];
    let mask=logit(v,c.x,c.y)>0.0;
    if(s==0u && !mask){continue;}
    known++;
    if(mask || s==2u){object++;}
  }
  field[i]=select(0.0,f32(object)/f32(known),known>=u.minSeen);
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
// A field (negative inside) as shares for splat: one inside, zero outside.
@group(0) @binding(0) var<storage,read> level:array<f32>;
@group(0) @binding(1) var<storage,read_write> solid:array<f32>;
@compute @workgroup_size(64,1,1)
fn mark(@builtin(global_invocation_id) g:vec3u){
  let i=g.x+g.y*65535u*64u;
  if(i<arrayLength(&level)){solid[i]=select(0.0,1.0,level[i]<0.0);}
}
@group(0) @binding(0) var<storage,read> hmasks:array<f32>;
@group(0) @binding(1) var<storage,read> hbins:array<u32>;
@group(0) @binding(2) var<storage,read_write> hist:array<atomic<u32>>;
@group(0) @binding(3) var<uniform> hu:U;
var<workgroup> local:array<atomic<u32>,63>;
// Compare the projected hull at the mask's own resolution. A cell of the
// projection counts when any of the hull falls in it, so a cell of the mask
// counts when its centre or a corner is inside: counting centres only would
// reward a hull half a cell too small.
@group(0) @binding(4) var<storage,read> clear_:array<u32>; // 1 where a cell shows the background
fn inside(v:u32,c:u32)->bool{
  let x=i32(c%hu.mw);let y=i32(c/hu.mw);let n=v*hu.mw*hu.mh;
  var at:array<f32,9>;
  for(var k=0;k<9;k++){
    let q=clamp(vec2i(x+k%3-1,y+k/3-1),vec2i(0),vec2i(i32(hu.mw)-1,i32(hu.mh)-1));
    at[k]=hmasks[n+u32(q.y)*hu.mw+u32(q.x)];
  }
  return at[4]>0.0 || at[0]+at[1]+at[3]+at[4]>0.0 || at[1]+at[2]+at[4]+at[5]>0.0 ||
    at[3]+at[4]+at[6]+at[7]>0.0 || at[4]+at[5]+at[7]+at[8]>0.0;
}
@compute @workgroup_size(256,1,1)
fn histogram(@builtin(global_invocation_id) g:vec3u,@builtin(local_invocation_index) li:u32){
  if(li<63u){atomicStore(&local[li],0u);}
  workgroupBarrier();
  let n=hu.mw*hu.mh;let v=g.z;
  if(g.x<n){
    let d=hbins[v*n+g.x];
    atomicAdd(&local[21u+d],1u);
    if(inside(v,g.x)){atomicAdd(&local[d],1u);}
    else if(clear_[v*n+g.x]!=0u){atomicAdd(&local[42u+d],1u);}
  }
  workgroupBarrier();
  if(li<63u){
    let value=atomicLoad(&local[li]);
    if(value>0u){atomicAdd(&hist[128u*v+li],value);}
  }
}`

interface Pipelines {prepare:GPUComputePipeline,crop:GPUComputePipeline,vote:GPUComputePipeline,depth:GPUComputePipeline,evidence:GPUComputePipeline,splat:GPUComputePipeline,mark:GPUComputePipeline,histogram:GPUComputePipeline}
const pipelines=new WeakMap<GPUDevice,Pipelines>()
function compile(d:GPUDevice){
  let p=pipelines.get(d)
  if(!p){
    const a=d.createShaderModule({code:prepareCode}),b=d.createShaderModule({code:hullCode})
    const make=(module:GPUShaderModule,entryPoint:string)=>d.createComputePipeline({layout:'auto',compute:{module,entryPoint}})
    p={prepare:make(a,'prepare'),crop:make(a,'crop'),vote:make(b,'vote'),depth:make(b,'depth'),evidence:make(b,'evidence'),splat:make(b,'splat'),mark:make(b,'mark'),histogram:make(b,'histogram')}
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

interface PartLog {radius:number,starts:number,used?:number,agreement?:number,t?:number,clearT?:number,taken?:boolean,reason?:string}
export interface HullLog {
  proposals:number
  trackMs?:number
  objects:{
    views:number,tracks?:number,tracksAgree?:number,q?:number,agreement?:number,kept?:number,voxels?:number,smoothing?:number,smoothMs?:number,
    step?:number,sourceTriangles?:number,triangles?:number,error?:number,euler?:number,
    openings?:OpeningLog,hollow?:HollowLog,shift?:number,closed?:number,strays?:number,outline?:number,outlineT?:number,clearT?:number,parts?:PartLog[],missing?:number,gain?:number,t?:number,taken?:boolean,reason?:string
  }[]
  subject?:{step:number,photos:number,appearance:'silhouette',triangles:number}
  ms:number
}

// Hull meshes for the objects the photo points propose, each kept only
// where it explains the training photos better than the map it replaces.
// `patches` is the fused map; the meshes come back in the order to apply
// with replaceForeground.
export async function objectHulls(points:Float32Array,photos:Photo[],floor:number,tolerance:number,cell:number,patches:Patch[],model:TrackModel,select=true,adaptive=true,heap=new Heap(false)){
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
  const models=await loadTracker(model),{d}=models
  const p=compile(d)
  const scale=1024/Math.max(W,H),mw=Math.ceil(W*scale/4),mh=Math.ceil(H*scale/4),cells=mw*mh
  const slots=objects.map((_,k)=>boxes[k].map((b,j)=>b?j:-1).filter(j=>j>=0))
  const seeds=await interiorPoints(d,heap,objects,patches,same,views,boxes,mw,mh)
  // Photos that show the whole box of the object, if there are any.
  const whole=(k:number)=>{
    const all=slots[k].map((_,i)=>i),w=all.filter(i=>{const [a,b,c,e]=boxes[k][slots[k][i]]!;return a>0 && b>0 && c<W && e<H})
    return w.length?w:all
  }
  const begun=objects.map((_,k)=>slots[k].length<.2*same.length?[]:
    starts(slots[k],whole(k),i=>({box:boxes[k][slots[k][i]],inside:seeds[k][slots[k][i]]}),W,H))
  const linear=d.createSampler({magFilter:'linear',minFilter:'linear'})
  // Every photo goes to the GPU, where the openings compare them (through.ts).
  const texture=d.createTexture({size:[W,H,same.length],format:'rgba8unorm',usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT})
  const uploaded=new Set<number>()
  // Follows each group of starts, the starts of one object, and returns its
  // masks: logits by [view][mh][mw].
  const follow=async(groups:Start[][])=>{
    const before=performance.now(),all=groups.flatMap((list,k)=>list.map((s,i)=>({s,i,k})))
    const raw=groups.map(list=>list.length?buffer(d,4*cells*list[0].views.length*list.length):undefined)
    const image=buffer(d,4*3*1024*1024)
    try{
      await track(models,all.map(a=>a.s),image,async j=>{
        if(!uploaded.has(j)){
          const bitmap=await createImageBitmap(same[j].photo!,{colorSpaceConversion:'none',premultiplyAlpha:'none'})
          d.queue.copyExternalImageToTexture({source:bitmap},{texture,origin:[0,0,j]},[bitmap.width,bitmap.height])
          bitmap.close()
          uploaded.add(j)
        }
        const e=d.createCommandEncoder(),pass=e.beginComputePass()
        pass.setPipeline(p.prepare)
        pass.setBindGroup(0,d.createBindGroup({layout:p.prepare.getBindGroupLayout(0),entries:[{binding:0,resource:texture.createView({dimension:'2d',baseArrayLayer:j,arrayLayerCount:1})},{binding:1,resource:linear},{binding:2,resource:{buffer:image}}]}))
        pass.dispatchWorkgroups(64,64)
        pass.end()
        d.queue.submit([e.finish()])
      },(n,position,logits)=>{
        const {s,i,k}=all[n],u=d.createBuffer({size:32,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),values=new ArrayBuffer(32)
        new Uint32Array(values).set([mw,mh,i*s.views.length+position,0]);new Float32Array(values).set([W,H,scale,0],4)
        d.queue.writeBuffer(u,0,values)
        const e=d.createCommandEncoder(),pass=e.beginComputePass()
        pass.setPipeline(p.crop)
        pass.setBindGroup(0,d.createBindGroup({layout:p.crop.getBindGroupLayout(0),entries:[logits,raw[k]!,u].map((buffer,binding)=>({binding,resource:{buffer}}))}))
        pass.dispatchWorkgroups(Math.ceil(mw/16),Math.ceil(mh/16))
        pass.end()
        d.queue.submit([e.finish()])
        u.destroy()
      })
      const out:({logits:Float32Array,agreement:number}|undefined)[]=[]
      for(const [k,list] of groups.entries()){
        const V=list[0]?.views.length
        out.push(list.length?merge(heap,new Float32Array(await readBack(d,raw[k]!,4*cells*V*list.length)),list.length,V,cells):undefined)
      }
      return out
    }finally{
      image.destroy()
      for(const b of raw)b?.destroy()
      log.trackMs=(log.trackMs??0)+Math.round(performance.now()-before)
    }
  }
  const stacks:GPUBuffer[]=[]
  // Hulls, then selection on the training photos.
  const meshes:Patch[]=[],backdrops:Backdrop[]=[]
  try{
    const hulls:{mesh:Patch,solid:Solid,backdrop?:Backdrop,k:number}[]=[]
    for(const [k,o] of objects.entries()){
      const entry:HullLog['objects'][number]={views:slots[k].length,tracks:begun[k].length}
      log.objects.push(entry)
      if(!begun[k].length){entry.reason='few views';continue}
      // Two proposals can be pieces of the close-up subject.
      if(o.subject && hulls.some(h=>h.mesh.id===detailId && log.objects[h.k].clearT!>=2)){entry.reason='subject already rebuilt';continue}
      const masks=(await follow([begun[k]]))[0]!
      entry.tracksAgree=masks.agreement
      const build=(logits:Float32Array,entry:HullLog['objects'][number],smooth=false)=>{
        const stack=buffer(d,4*logits.length)
        stacks.push(stack)
        d.queue.writeBuffer(stack,0,logits as Float32Array<ArrayBuffer>)
        return hull(d,p,o,slots[k].map(j=>views[j]),slots[k].map(j=>same[j]),slots[k].map(j=>boxes[k][j]!),stack,logits,{W,H,scale,mw,mh,floor},entry,adaptive,
          {heap,texture,layers:slots[k],linear,patches,cell,backdrops},smooth)
      }
      let shape=await build(masks.logits,entry)
      // Parts the tracks left out, such as a cap or the second of two things
      // that touch: follow each as well, and keep it when the photos show the
      // background around the larger shape better than around the smaller.
      while(shape?.part && shape.backdrop){
        const {radius,points,shown}=shape.part,known=shape.logits
        // Whether most of what masks add in the views from v on shows
        // something other than the background.
        const object=(logits:Float32Array,v:number)=>{
          let n=0
          for(const [i,l] of logits.entries())if(l>0 && known[v*cells+i]<=0)n+=[0,-1,1][shown[v*cells+i]]
          return n>0
        }
        // First only the photos to start in: no need to follow the floor.
        let list=starts(slots[k],[...points.keys()],i=>({inside:points.get(i)!}),W,H)
        const step:PartLog={radius,starts:list.length};(entry.parts??=[]).push(step)
        const first=await follow(list.map(s=>[{...s,views:[slots[k][s.at]],at:0}]))
        list=list.filter((s,i)=>object(first[i]!.logits,s.at))
        step.used=list.length
        if(!list.length){step.reason='background';break}
        const found=(await follow([list]))[0]!
        step.agreement=found.agreement
        if(!object(found.logits,0)){step.reason='background';break}
        const larger:HullLog['objects'][number]={views:entry.views},next=await build(shape.logits.map((v,i)=>Math.max(v,found.logits[i])),larger)
        if(!next?.backdrop){step.reason=larger.reason;break}
        const scene=(mesh:Patch)=>{const m=new Map(patches.map(q=>[q.id,q]));replaceForeground(m,{...mesh,id:NaN},cell);return meshPositions([...m.values()])}
        const {t,clear}=await next.backdrop.gain(scene(shape.mesh),scene(next.mesh))
        Object.assign(step,{t,clearT:clear,taken:clear>=2 && t>-2})
        if(!step.taken)break
        shape=next
        Object.assign(entry,{...larger,parts:entry.parts})
      }
      // Smoothed last: the smooth body of a bottle hides where its cap is
      // missing.
      if(shape){
        const last:HullLog['objects'][number]={views:entry.views},smooth=await build(shape.logits,last,true)
        if(smooth){
          shape=smooth
          Object.assign(entry,{...last,parts:entry.parts})
        }
      }
      if(shape){
        const {mesh,solid,backdrop}=shape,primary=o.subject || (objects.length===1 && !patches.some(q=>q.id===detailId))
        mesh.id=primary?detailId:detailId+1+k
        hulls.push({mesh,solid,backdrop,k});entry.triangles=mesh.positions.length/9
      }
    }
    if(hulls.length){
      const map=new Map(patches.map(q=>[q.id,q]))
      const positions=(m:Map<number,Patch>)=>meshPositions([...m.values()])
      const pairs=await PhotoPairs.create(positions(map),photos,photos.length)
      if(pairs){
        try{
          let current=await pairs.score([1])
          for(const {mesh,solid,backdrop,k} of hulls){
            const entry=log.objects[k]
            if(mesh.id===detailId && log.subject){entry.reason='subject already rebuilt';continue}
            const trial=new Map(map)
            if(!replaceForeground(trial,mesh,cell)){entry.reason='triangle cap';continue}
            pairs.render(positions(trial))
            const scored=await pairs.score([1])
            const {mean,t}=pairs.gain(current,scored)
            entry.gain=mean;entry.t=t
            const outline=entry.clearT??0
            entry.taken=!select || Math.min(t,outline)>-2 && Math.max(t,outline,(t+outline)/Math.SQRT2)>=2
            if(!entry.taken)continue
            current=scored
            const inside=await hollow(pairs,heap,trial,mesh,solid,current,cell,adaptive,positions)
            entry.hollow=inside.log
            if(inside.result && backdrop){
              // A recess does not show in an outline, whereas emptying from
              // above also takes what stands on the object (a carton on a
              // kettlebell), which most views then miss.
              inside.log.lost=await backdrop.lost(mesh.positions,inside.result.patch.positions)
              if(inside.log.lost>0){inside.log.taken=false;inside.result=undefined}
            }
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
    for(const b of backdrops)b.destroy()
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

// Agreement (intersection over union) of view v's mask with the hull at
// share threshold k, from the histograms. `verified` leaves out cells seen to
// show the background.
function overlap(H:Uint32Array,v:number,k:number,verified=false){
  let inter=0,mask=0,proj=0
  for(let b=0;b<21;b++){
    const m=H[128*v+b],all=H[128*v+21+b]
    mask+=m
    if(b>=k+1){inter+=m;proj+=all-(verified?H[128*v+42+b]:0)}
  }
  const union=mask+proj-inter
  return union?inter/union:0
}

interface Frame2 {W:number,H:number,scale:number,mw:number,mh:number,floor:number}

// Takes the part of the views' shifts (pixels) that moving the whole object
// would explain out of them (least squares over the views used), so that the
// hull stays where the poses together put it.
function anchor(shift:Float32Array,views:View[],frames:Reference[],center:Vector3,g:Frame2,used:(v:number)=>boolean){
  const project=(v:number,p:Vector3)=>{
    const c=p.clone().applyMatrix4(views[v].toCamera),P=frames[v].projection
    return [g.W/2*(P[0]*c.x+P[8]*c.z)/-c.z,-g.H/2*(P[5]*c.y+P[9]*c.z)/-c.z]
  }
  const delta=1e-3,normal=new Float64Array(9),right=new Vector3()
  const slopes=views.map((_,v)=>{
    const at=project(v,center)
    return [0,1,2].map(a=>{const p=center.clone();p.setComponent(a,p.getComponent(a)+delta);const q=project(v,p);return [(q[0]-at[0])/delta,(q[1]-at[1])/delta]})
  })
  for(const [v,J] of slopes.entries()){
    if(!used(v))continue
    for(let a=0;a<3;a++){
      for(let b=0;b<3;b++)normal[3*a+b]+=J[a][0]*J[b][0]+J[a][1]*J[b][1]
      right.setComponent(a,right.getComponent(a)+J[a][0]*shift[2*v]+J[a][1]*shift[2*v+1])
    }
  }
  const m=new Matrix3().fromArray(Array.from(normal))
  if(!(Math.abs(m.determinant())>0))return
  const t=right.applyMatrix3(m.invert())
  for(const [v,J] of slopes.entries())for(let k=0;k<2;k++)shift[2*v+k]-=J[0][k]*t.x+J[1][k]*t.y+J[2][k]*t.z
}

async function hull(d:GPUDevice,p:Pipelines,o:Proposal,views:View[],frames:Reference[],boxes:number[][],stack:GPUBuffer,logits:Float32Array,g:Frame2,entry:HullLog['objects'][number],adaptive:boolean,
    scene:{heap:Heap,texture:GPUTexture,layers:number[],linear:GPUSampler,patches:Patch[],cell:number,backdrops:Backdrop[]},smooth:boolean){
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
    // Each view's mask, to align the views with the hull.
    const size=g.mw*g.mh
    const shift=new Float32Array(2*V) // of each view's projection, pixels
    let closed=false
    // Signed distances to the masks' outlines.
    const distances=buffer(d,4*V*size);owned.push(distances)
    const measure=(v:number)=>{
      const heap=scene.heap,m=heap.space('outline-mask',4*size),out=heap.space('outline-out',4*size),scratch=heap.space('outline-scratch',4*(32*size+12*g.mh+g.mw+1))
      new Float32Array(heap.buffer,m,size).set(logits.subarray(v*size,(v+1)*size))
      heap.kernels.outline_distance(m,g.mw,g.mh,out,scratch)
      d.queue.writeBuffer(distances,4*size*v,new Float32Array(heap.buffer,out,size).slice())
    }
    for(let v=0;v<V;v++)measure(v)
    // Cells seen to show the background, from the first hull's backdrop.
    const clear=buffer(d,4*V*size);owned.push(clear)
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
      const histGroup=d.createBindGroup({layout:p.histogram.getBindGroupLayout(0),entries:[stack,bins,hist,U,clear].map((buffer,binding)=>({binding,resource:{buffer}}))})
      sel.fill(0)
      let q=-1,agreement=0,kept=V
      const apply=()=>{
        for(let v=0;v<V;v++){
          const P=frames[v].projection
          record[24*v+18]=P[8]-2*shift[2*v]/g.W;record[24*v+19]=P[9]+2*shift[2*v+1]/g.H
        }
        d.queue.writeBuffer(Vb,0,record)
      }
      apply()
      const rounds=8
      for(let it=0;it<rounds;it++){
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
        // Agreement of view v's mask with the hull at threshold k.
        const iou=(v:number,k:number,verified=false)=>overlap(H,v,k,verified)
        let best=-1,bestK=-1,above=0
        for(let b=1;b<21;b++)above+=occupied[b]
        for(let k=0;k<20;k++){
          if(above<10)break
          const m=median([...Array(V).keys()].filter(v=>!sel[v]).map(v=>iou(v,k)))
          if(m>best){best=m;bestK=k}
          above-=occupied[k+1]
        }
        if(bestK<0)break
        q=.5+.025*bestK;agreement=best
        if(it===rounds-1)break
        // Views far below the median agreement at q are left out. Where a
        // view shows the background through the hull, as under a grip, the
        // hull is wrong and not the view.
        const scores=[...Array(V).keys()].map(v=>iou(v,bestK,true))
        const med=median(scores),mad=median(scores.map(s=>Math.abs(s-med)))
        kept=0
        for(const [v,s] of scores.entries()){sel[v]=s>=med-3*1.4826*mad?0:4;if(!sel[v])kept++}
        const projected=new Uint32Array(await readBack(d,bins,4*V*g.mw*g.mh))
        const size=g.mw*g.mh,mask=scene.heap.space('align-mask',4*size),hulls=scene.heap.space('align-bins',4*size),out=scene.heap.space('align-out',8)
        for(let v=0;v<V;v++){
          new Float32Array(scene.heap.buffer,mask,size).set(logits.subarray(v*size,(v+1)*size))
          new Uint32Array(scene.heap.buffer,hulls,size).set(projected.subarray(v*size,(v+1)*size))
          scene.heap.kernels.align_outline(mask,hulls,g.mw,g.mh,bestK+1,out)
          const [x,y]=new Float32Array(scene.heap.buffer,out,2)
          shift[2*v]+=x*4/g.scale;shift[2*v+1]+=y*4/g.scale
        }
        anchor(shift,views,frames,center,g,v=>!sel[v])
        apply()
      }
      const moved=[...Array(V).keys()].filter(v=>!sel[v]).map(v=>Math.hypot(shift[2*v],shift[2*v+1]))
      entry.shift=median(moved)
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
      uf[15]=q;d.queue.writeBuffer(U,0,u)
      const deep=buffer(d,4*n);owned.push(deep)
      // The field from the views `without` does not mark.
      const levels=(without:Uint32Array)=>{
        d.queue.writeBuffer(selb,0,without as Uint32Array<ArrayBuffer>)
        const e=d.createCommandEncoder(),pass=e.beginComputePass()
        pass.setPipeline(p.depth)
        pass.setBindGroup(0,d.createBindGroup({layout:p.depth.getBindGroupLayout(0),entries:[[0,distances],[1,Vb],[2,selb],[5,U],[6,deep]].map(([binding,buffer])=>({binding:binding as number,resource:{buffer:buffer as GPUBuffer}}))}))
        pass.dispatchWorkgroups(gx,gy)
        pass.end()
        d.queue.submit([e.finish()])
      }
      const smoother=new Smoother(d,deep,nx,ny,nz)
      let depths:Float32Array
      try{
        // How smooth: a tenth of the views judges the hull of the others, ten
        // times over. The strength doubles while the judges agree: the
        // greatest whose agreement is not below the best by more than one
        // standard error of the difference, paired over the views (the one
        // standard error rule, Breiman et al. 1984). Two halves ask for too
        // much: half of few views shape a hull badly (a stack of objects
        // seen in 11 photos became a blob). The first hull only serves to
        // find the background, so it is not smoothed.
        const marks=buffer(d,4*n);owned.push(marks)
        const used=[...Array(V).keys()].filter(v=>!sel[v]),scores:number[][]=[]
        const judge=async(field:GPUBuffer,rung:number,fold:number)=>{
          const e=d.createCommandEncoder()
          e.clearBuffer(bins);e.clearBuffer(hist)
          const pass=e.beginComputePass(),group=(q:GPUComputePipeline,list:GPUBuffer[])=>d.createBindGroup({layout:q.getBindGroupLayout(0),entries:list.map((buffer,binding)=>({binding,resource:{buffer}}))})
          pass.setPipeline(p.mark);pass.setBindGroup(0,group(p.mark,[field,marks]));pass.dispatchWorkgroups(gx,gy)
          pass.setPipeline(p.splat);pass.setBindGroup(0,group(p.splat,[marks,Vb,bins,U]));pass.dispatchWorkgroups(gx,gy,V)
          pass.setPipeline(p.histogram);pass.setBindGroup(0,histGroup);pass.dispatchWorkgroups(Math.ceil(g.mw*g.mh/256),1,V)
          pass.end()
          d.queue.submit([e.finish()])
          const H=new Uint32Array(await readBack(d,hist,4*128*V)),out=scores[rung]??=[]
          used.forEach((v,i)=>{if(i%tenths===fold)out[i]=overlap(H,v,19)})
        }
        const tenths=Math.min(10,used.length)
        const folds=Array.from({length:tenths},(_,fold)=>{
          const without=Uint32Array.from(sel);used.forEach((v,i)=>{if(i%tenths===fold)without[v]=4})
          return without
        })
        const mean=(x:number[])=>x.reduce((a,b)=>a+b,0)/x.length
        let best=0,pick=0
        const before=performance.now()
        for(let r=0;closed && smooth;r++){
          for(const [fold,without] of folds.entries()){
            levels(without)
            if(r)smoother.solve(2**(r-1),.5)
            await judge(r?smoother.result:deep,r,fold)
          }
          if(mean(scores[r])>mean(scores[best]))best=pick=r
          else if(r>best){
            const loss=scores[best].map((x,i)=>x-scores[r][i]),m=mean(loss)
            if(m>Math.sqrt(mean(loss.map(x=>(x-m)**2))/(loss.length-1)))break
            pick=r
          }
          if(2**r>=Math.max(nx,ny,nz))break
        }
        const strength=pick?2**(pick-1):0
        if(smooth){entry.smoothing=strength;entry.smoothMs=Math.round(performance.now()-before)}
        levels(sel)
        if(strength)smoother.solve(strength)
        depths=new Float32Array(await readBack(d,strength?smoother.result:deep,4*n))
      }finally{smoother.destroy()}
      const surface=(values:Float32Array,opened?:Float32Array)=>{
        // Voxels the openings cleared are outside.
        const field=Float32Array.from(depths,(s,i)=>opened && values[i]>=q-1e-4 && opened[i]<q-1e-4?Math.max(s,1):Math.max(-1,Math.min(1,s)))
        if(touches || !cleanSubject(field,nx,ny,nz,!!entry.smoothing)){entry.reason='incomplete shape';return}
        const mesh=detailMesh({step,x:x0,y:0,z:z0,w:nx,h:ny,l:nz,field,support:new Uint8Array(n).fill(255),floor:g.floor,threshold:0},adaptive)
        if(!mesh)entry.reason='too many triangles'
        return mesh && Object.assign(mesh,{field})
      }
      let mesh=surface(values),backdrop:Backdrop|undefined
      if(!mesh)return
      // The map without the object, closed by the support plane under it.
      const rest=new Map(scene.patches.map(q=>[q.id,q])),id=NaN
      if(replaceForeground(rest,{id,positions:mesh.positions,stats:mesh.stats},scene.cell)){
        rest.delete(id)
        const y=g.floor,plane=supportPlane(x0*step,z0*step,(x0+nx-1)*step,(z0+nz-1)*step,y,scene.cell)
        const aligned=frames.map((f,v)=>{
          const projection=[...f.projection]
          projection[8]=record[24*v+18];projection[9]=record[24*v+19]
          return {...f,projection}
        })
        backdrop=await Backdrop.create(d,scene.heap,views,aligned,scene.texture,scene.layers,scene.linear,stack,selb,mesh.positions,
          meshPositions([...rest.values(),{id,positions:plane,stats:new Float32Array(0)}]),{nx,ny,nz,x:x0*step,y,z:z0*step,step,q},g)
        scene.backdrops.push(backdrop)
        // Holes of the masks that do not show the background are labels or
        // highlights: close them. Pieces apart from the hull are other things:
        // empty them. The hull is then built once more, also to
        // choose its views knowing which cells show the background.
        if(!closed && backdrop.threshold){
          closed=true
          const heap=scene.heap,m=heap.space('close-mask',4*size),r=heap.space('close-residual',4*size),state=heap.space('close-state',size),queue=heap.space('close-queue',4*size)
          const projected=new Uint32Array(await readBack(d,bins,4*V*size)),b=heap.space('close-bins',4*size)
          let cells=0,strays=0
          for(let v=0;v<V;v++){
            const mask=logits.subarray(v*size,(v+1)*size)
            new Float32Array(heap.buffer,m,size).set(mask)
            new Float32Array(heap.buffer,r,size).set(backdrop.residuals.subarray(v*size,(v+1)*size))
            new Uint32Array(heap.buffer,b,size).set(projected.subarray(v*size,(v+1)*size))
            const stray=heap.kernels.drop_strays(m,b,Math.round((q-.5)/.025)+1,g.mw,g.mh,state,queue)
            const count=heap.kernels.close_holes(m,r,backdrop.threshold,g.mw,g.mh,state,queue)
            if(!count && !stray)continue
            cells+=count;strays+=stray
            mask.set(new Float32Array(heap.buffer,m,size))
            d.queue.writeBuffer(stack,4*size*v,mask as Float32Array<ArrayBuffer>)
            measure(v)
          }
          entry.closed=cells;entry.strays=strays
          const {residuals,threshold}=backdrop
          d.queue.writeBuffer(clear,0,Uint32Array.from(residuals,x=>+(x>=0 && x<threshold)))
          grow--
          continue
        }
        entry.openings=await backdrop.open(share)
        if(entry.openings.voxels){
          const open=surface(values,new Float32Array(await readBack(d,share,4*n)))
          if(open)mesh=open
          else entry.reason=undefined
        }
        const trial=new Map(scene.patches.map(q=>[q.id,q]))
        if(replaceForeground(trial,{id,positions:mesh.positions,stats:mesh.stats},scene.cell)){
          const {mean,t,clear}=await backdrop.gain(meshPositions(scene.patches),meshPositions([...trial.values()]))
          entry.outline=mean;entry.outlineT=t;entry.clearT=clear
        }
      }
      let part:{radius:number,points:Map<number,number[]>,shown:Uint32Array}|undefined
      if(backdrop?.threshold && !smooth){
        const shown=await backdrop.shown(o.surface),e=d.createCommandEncoder(),pass=e.beginComputePass()
        pass.setPipeline(p.evidence)
        pass.setBindGroup(0,d.createBindGroup({layout:p.evidence.getBindGroupLayout(0),entries:[[0,stack],[1,Vb],[2,selb],[5,U],[6,deep],[7,shown.buffer]].map(([binding,buffer])=>({binding:binding as number,resource:{buffer:buffer as GPUBuffer}}))}))
        pass.dispatchWorkgroups(gx,gy)
        pass.end()
        d.queue.submit([e.finish()])
        const heap=scene.heap,F=heap.space('part-field',4*n),E=heap.space('part-evidence',4*n),A=heap.space('part-far',4*n),Q=heap.space('part-queue',4*n),O=heap.space('part-out',4)
        const evidence=new Float32Array(await readBack(d,deep,4*n))
        new Float32Array(heap.buffer,F,n).set(mesh.field);new Float32Array(heap.buffer,E,n).set(evidence)
        const radius=heap.kernels.part_seed(F,E,nx,ny,nz,q,A,Q,O),at=new Uint32Array(heap.buffer,O,1)[0]
        entry.missing=radius
        // A mask cell is a voxel wide, and outlines are off by one on each
        // side: only more than that is a part.
        if(radius>2){
          const x=new Vector3((x0+at%nx)*step,g.floor+(Math.floor(at/nx)%ny)*step,(z0+Math.floor(at/(nx*ny)))*step),points=new Map<number,number[]>()
          for(let v=0;v<V;v++){
            if(sel[v])continue
            const c=x.clone().applyMatrix4(views[v].toCamera)
            if(!(-c.z>.1))continue
            const px=g.W*.5*(1+(record[24*v+16]*c.x+record[24*v+18]*c.z)/-c.z),py=g.H*.5*(1-(record[24*v+17]*c.y+record[24*v+19]*c.z)/-c.z)
            if(!(px>=0 && py>=0 && px<g.W && py<g.H))continue
            const cell=v*size+Math.min(g.mh-1,Math.floor(py*g.scale/4))*g.mw+Math.min(g.mw-1,Math.floor(px*g.scale/4))
            if(logits[cell]<=0 && shown.cells[cell]===2)points.set(v,[px,py])
          }
          if(points.size)part={radius,points,shown:shown.cells}
        }
      }
      Object.assign(entry,{sourceTriangles:mesh.sourceTriangles,error:mesh.error,euler:mesh.euler})
      const solid:Solid={field:mesh.field,nx,ny,nz,x:x0,z:z0,step,floor:g.floor}
      return {mesh:{id:0,positions:mesh.positions,stats:mesh.stats} as Patch,solid,backdrop,logits,part}
    }
  }finally{
    for(const b of owned)b.destroy()
  }
}
