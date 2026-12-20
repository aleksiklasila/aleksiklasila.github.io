import {Vector3} from 'three'
import {MeshoptSimplifier} from 'meshoptimizer'
import {View} from './frame.ts'
import type {Surface} from './surfaces.ts'
import type {Reference} from './reference.ts'
import type {Patch} from './fusion.ts'
import {Heap,JOB_DETAIL} from './kernels.ts'

await MeshoptSimplifier.ready

// A near planar background gives a silhouette even when a depth sensor
// blends a small foreground object into it. Keep the individual masks
// separate so a sweep from one direction cannot determine the shape.
type Mask={view:View,raised:Uint8Array,confidence?:Float32Array}
type Bin={views:Set<View>,x:number,z:number,heights:number[]}
const stride=4096

function colorMask(colors:Uint16Array,raised:Uint8Array,ground:Uint8Array){
  const fg=new Uint32Array(4097),bg=new Uint32Array(4097)
  let a=0,b=0
  for(let i=0;i<colors.length;i++){
    const c=colors[i]
    if(!c)continue
    if(raised[i]){fg[c]++;a++}
    if(ground[i]){bg[c]++;b++}
  }
  if(a<100 || b<100)return
  let overlap=0
  for(let c=1;c<fg.length;c++)overlap+=Math.min(fg[c]/a,bg[c]/b)
  if(overlap>.6)return
  return Float32Array.from(colors,c=>{
    const p=fg[c]/a,q=bg[c]/b
    return (p-q)/(p+q+.001)
  })
}

function observations(frames:Reference[],floor:number,threshold:number,tolerance:number){
  const bins=new Map<number,Bin>(),masks:Mask[]=[]
  const p=new Vector3()
  for(const f of frames){
    const view=new View(f)
    if(view.origin.y-floor<.15)continue
    const raised=new Uint8Array(f.depth.length),ground=new Uint8Array(f.depth.length)
    let flat=0
    for(let i=0;i<f.depth.length;i++){
      const d=f.depth[i]
      if(!(d>=.3 && d<1.5))continue
      view.point(i%f.width,Math.floor(i/f.width),d,p)
      const h=p.y-floor
      // A view must show enough of the plane, judged by the plane's own
      // noise band. The raised threshold can be tighter than that band.
      if(Math.abs(h)<tolerance)flat++
      if(Math.abs(h)<threshold)ground[i]=1
      else if(h>threshold)raised[i]=1
    }
    if(flat<f.depth.length*.15)continue
    const confidence=f.colors?colorMask(f.colors,raised,ground):undefined
    masks.push({view,raised,confidence})
    for(let i=0;i<f.depth.length;i+=3){
      if(!raised[i])continue
      view.point(i%f.width,Math.floor(i/f.width),f.depth[i],p)
      const h=p.y-floor
      if(h<2*threshold || h>.4)continue
      const x=Math.round(p.x/.05),z=Math.round(p.z/.05),id=x+stride*z
      let bin=bins.get(id)
      if(!bin)bins.set(id,bin={x,z,views:new Set(),heights:[]})
      bin.views.add(view)
      bin.heights.push(h)
    }
  }
  return {bins,masks}
}

function clusters(bins:Map<number,Bin>,minimum:number){
  const groups:Bin[][]=[]
  for(const [id,b] of bins)if(b.views.size<minimum || b.heights.length<minimum*4)bins.delete(id)
  for(const [id,b] of bins){
    bins.delete(id)
    const group=[b]
    for(const {x,z} of group)for(const delta of [1,-1,stride,-stride]){
      const key=x+stride*z+delta,next=bins.get(key)
      if(next){group.push(next);bins.delete(key)}
    }
    if(group.length>=2)groups.push(group)
  }
  return groups.sort((a,b)=>Math.max(...b.map(q=>q.views.size))-Math.max(...a.map(q=>q.views.size)))
}

export type Detail={
  step:number,x:number,y:number,z:number,w:number,h:number,l:number,
  field:Float32Array,support:Uint8Array,floor:number,
  // Height above the support that counts as raised, from the plane noise.
  threshold:number
}

// Keep one supported component on the base. The other clusters may be
// background clutter, and must remain in the ordinary depth mesh.
function connected(field:Float32Array,w:number,h:number,l:number){
  const label=new Int32Array(field.length),queue=new Int32Array(field.length)
  const offsets=[-1,1,-w,w,-w*h,w*h]
  let best=0,size=0
  for(let i=0;i<field.length;i++){
    if(field[i]>=0 || label[i])continue
    let n=1
    queue[0]=i
    label[i]=i+1
    for(let a=0;a<n;a++){
      const p=queue[a]
      for(const delta of offsets){
        // All borders except the support plane were set positive above.
        if(delta===-w && Math.floor(p/w)%h===0)continue
        const q=p+delta
        if(field[q]<0 && !label[q]){
          label[q]=i+1
          queue[n++]=q
        }
      }
    }
    if(n>size){size=n;best=i+1}
  }
  if(size<100)return false
  let contact=0,top=0,clipped=0,outside=0
  for(let i=0;i<field.length;i++){
    if(label[i]!==best){
      if(field[i]<0)field[i]=.7
      // Include the underside. A recess open at the support plane
      // still belongs to the exterior of the object.
      label[i]=0
      if(Math.floor(i/w)%h===0){label[i]=-1;queue[outside++]=i}
      continue
    }
    const x=i%w,y=Math.floor(i/w)%h,z=Math.floor(i/(w*h))
    if(!y)contact++
    if(x===1 || z===1 || x===w-2 || z===l-2 || y===h-2)clipped++
    top=Math.max(top,y)
  }
  if(contact<4 || top<5 || clipped>=size*.01)return false
  // Keep the outside surface and all reachable tunnels. An entirely
  // sealed air pocket has no observed boundary and produces a second,
  // spurious shell. Side and top borders are all exterior, so crossing
  // a row or layer at those borders can only reach another exterior cell.
  for(let i=0;i<outside;i++)for(const delta of offsets){
    const q=queue[i]+delta
    if(label[q]===0){label[q]=-1;queue[outside++]=q}
  }
  for(let i=0;i<field.length;i++)if(label[i]===0)field[i]=-.7
  return true
}

// Two diagonally opposed inside samples create four quads sharing one
// edge in a surface net. Remove the weaker sample, then retest neighbors.
// Each edit strictly decreases the occupied set and never bridges a gap.
function separateDiagonals(field:Float32Array,w:number,h:number,l:number){
  const strides=[1,w,w*h]
  for(let pass=0;pass<8;pass++){
    let changed=false
    for(let k=0;k<l-1;k++)for(let j=0;j<h-1;j++)for(let i=0;i<w-1;i++){
      const p=i+w*(j+h*k)
      for(let a=0;a<3;a++){
        const u=p+strides[a],v=p+strides[(a+1)%3],q=u+v-p
        if((field[p]<0)!==(field[q]<0) || (field[u]<0)!==(field[v]<0) || (field[u]<0)===(field[p]<0))continue
        const index=field[p]<0?(field[p]>field[q]?p:q):(field[u]>field[v]?u:v)
        field[index]=-field[index]
        changed=true
      }
    }
    if(!changed)return true
  }
  return false
}

function reconstruct(group:Bin[],masks:Mask[],floor:number,cell:number,tolerance:number,threshold:number,heap:Heap):Detail|undefined{
  const xs=group.map(b=>b.x*.05),zs=group.map(b=>b.z*.05)
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...zs),bottom=Math.max(...zs)
  const width=right-left+.05,length=bottom-top+.05
  if(Math.max(width,length)>.7)return
  const heights=group.flatMap(b=>b.heights).sort((a,b)=>a-b)
  const height=heights[Math.floor(.95*heights.length)]
  const budget=Math.cbrt((width+.07)*(length+.07)*(height*1.6+.04)/450000)
  const step=Math.min(cell,Math.max(.005,budget,Math.max(width,length,height)/72))
  const x=Math.floor((left-.06)/step),y=floor/step,z=Math.floor((top-.06)/step)
  const w=Math.ceil((right+.06)/step)-x,h=Math.ceil((height*1.6+.04)/step),l=Math.ceil((bottom+.06)/step)-z
  if(w*h*l>500000)return
  const cx=(left+right)/2,cz=(top+bottom)/2
  const directions=new Set<number>()
  for(const view of new Set(group.flatMap(b=>[...b.views]))){
    const dx=view.origin.x-cx,dz=view.origin.z-cz
    if(Math.hypot(dx,dz)>.55*(view.origin.y-floor))
      directions.add((Math.round(Math.atan2(dx,dz)*4/Math.PI)+8)%8)
  }
  if(directions.size<4)return
  const field=new Float32Array(w*h*l),support=new Uint8Array(field.length)
  // With no useful color contrast, scale the free-space margin with
  // measured depth scatter. Accurate depths can carve much closer.
  const margin=masks.some(m=>m.confidence)?height:Math.min(height,3*tolerance)
  // Each voxel's vote over every view (kernel detail_field in
  // wasm/src/lib.rs), split between the threads by slices. Each side has a
  // limited vote. Nearly overhead views share one bin.
  const n=masks.length,G=heap.space('detail-grid',10*8),R=heap.space('detail-refs',Math.max(1,n)*64*8)
  const arrays=masks.map(({view,raised,confidence},k)=>{
    const f=view.f as Reference
    const put=(name:string,a:ArrayBufferView|undefined)=>a?heap.space('detail-'+name+k,a.byteLength):0
    return {view,raised,confidence,f,
      depth:put('depth',f.depth),raisedPtr:put('raised',raised),confidencePtr:put('confidence',confidence),
      prediction:put('prediction',f.prediction),likelihood:put('likelihood',f.likelihood),mask:put('mask',f.mask)}
  })
  const F=heap.space('detail-field',field.length*4),S=heap.space('detail-support',support.length)
  const buffer=heap.buffer
  new Float64Array(buffer,G,10).set([x,y,z,w,h,l,step,height,margin,tolerance])
  const records=new Float64Array(buffer,R,n*64)
  const copy=(ptr:number,a:ArrayBufferView|undefined)=>{
    if(a)new Uint8Array(buffer,ptr,a.byteLength).set(new Uint8Array(a.buffer,a.byteOffset,a.byteLength))
  }
  for(const [k,r] of arrays.entries()){
    const {view,f}=r,o=k*64
    records.set(view.toCamera.elements,o)
    records.set(f.projection,o+16)
    records.set(f.uv,o+32)
    const dx=view.origin.x-cx,dz=view.origin.z-cz
    const sector=Math.hypot(dx,dz)<.55*(view.origin.y-floor)?8:(Math.round(Math.atan2(dx,dz)*4/Math.PI)+8)%8
    records.set([f.width,f.height,r.depth,r.raisedPtr,r.confidencePtr,r.prediction,r.likelihood,r.mask,
      f.gray?.w??0,f.gray?.h??0,f.trust??NaN,sector],o+48)
    copy(r.depth,f.depth);copy(r.raisedPtr,r.raised);copy(r.confidencePtr,r.confidence)
    copy(r.prediction,f.prediction);copy(r.likelihood,f.likelihood);copy(r.mask,f.mask)
  }
  heap.parallel(JOB_DETAIL,[l,G,R,n,F,S],l)
  field.set(new Float32Array(heap.buffer,F,field.length))
  support.set(new Uint8Array(heap.buffer,S,support.length))
  if(!cleanSubject(field,w,h,l))return
  return {step,x,y,z,w,h,l,field,support,floor,threshold}
}

// A field changed after cleaning still needs one piece with no pinched edges.
export const closeSubject=(field:Float32Array,w:number,h:number,l:number)=>separateDiagonals(field,w,h,l) && connected(field,w,h,l)
// `smooth`: the field has no irregular votes left (smooth.ts).
export function cleanSubject(field:Float32Array,w:number,h:number,l:number,smooth=false){
  if(smooth){
    for(let k=0;k<l;k++)for(let j=0;j<h;j++)for(let i=0;i<w;i++)
      if(!i || i===w-1 || !k || k===l-1 || j===h-1)field[i+w*(j+h*k)]=.7
    return separateDiagonals(field,w,h,l) && connected(field,w,h,l)
  }
  // A single irregular vote should not punch a hole or create a spike.
  const temp=new Float32Array(field.length)
  for(const [src,dest] of [[field,temp],[temp,field]]){
    for(let k=0;k<l;k++)for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const index=i+w*(j+h*k)
      if(!i || i===w-1 || !k || k===l-1 || j===h-1){
        dest[index]=.7
        continue
      }
      const adj=src[index-1]+src[index+1]+src[index-w*h]+src[index+w*h]+src[index+w]+src[j?index-w:index]
      dest[index]=(adj+2*src[index])/8
    }
  }
  return separateDiagonals(field,w,h,l) && connected(field,w,h,l)
}

// The fusion's heap lets the voxel votes use its helper threads.
export function detectDetail(frames:Reference[],planes:Surface[],cell:number,heap=new Heap(false)){
  if(frames.length<10)return
  for(const base of planes){
    if(base.normal[1]!==-1)continue
    const floor=-base.offset
    const threshold=Math.max(.018,Math.min(.032,base.tolerance))
    const {bins,masks}=observations(frames,floor,threshold,base.tolerance)
    if(masks.length<10)continue
    // When sparse clutter links the subject to the background try again
    // using only bins supported by a larger fraction of the views.
    for(const fraction of [.18,.3]){
      const groups=clusters(new Map(bins),Math.max(4,Math.ceil(masks.length*fraction)))
      for(const group of groups.slice(0,3)){
        const detail=reconstruct(group,masks,floor,cell,base.tolerance,threshold,heap)
        if(detail)return detail
      }
    }
  }
}

export const detailId=-2147483648

// With ambiguous faces removed, a cell can still have two separate
// surfaces around opposite corners of a body diagonal. This applies to
// both signs of the field. Sharing a vertex would pinch them together.
const diagonal=new Uint8Array(256)
for(let c=0;c<4;c++){
  const mask=(1<<c)|(1<<(7-c))
  diagonal[mask]=diagonal[255-mask]=7-c
}

// At each vertex the incident triangles must form a single oriented
// ring. Walk their opposite edges to detect pinches, folds onto a shared
// edge and open seams. Also check V - F/2 so a narrow tunnel cannot be
// lost through an otherwise manifold collapse.
function closedSurface(faces:Uint32Array,vertices:number,euler:number){
  const head=new Int32Array(vertices).fill(-1),next=new Int32Array(faces.length)
  let used=0
  for(let i=0;i<faces.length;i++){
    const v=faces[i]
    if(head[v]<0)used++
    next[i]=head[v]
    head[v]=i
  }
  if(used-faces.length/6!==euler || !used)return false
  const link=new Int32Array(vertices).fill(-1)
  for(let v=0;v<vertices;v++){
    if(head[v]<0)continue
    let start=-1,n=0
    for(let i=head[v];i>=0;i=next[i]){
      const a=faces[i%3===2?i-2:i+1],b=faces[i%3===0?i+2:i-1]
      if(link[a]>=0 || a===b || a===v || b===v)return false
      link[a]=b
      start=a
      n++
    }
    let a=start
    do{
      const b=link[a]
      if(b<0)return false
      link[a]=-1
      a=b
    }while(--n)
    if(a!==start)return false
  }
  return true
}

// Surface nets. Each sheet gets a vertex at the mean of its zero crossings.
// Each sign-changing edge joins the four surrounding cells, including a
// virtual layer below the contact patch to close it exactly at the plane.
export function detailMesh(d:Detail,adaptive?:boolean){
  const {w,h,l,step,field,support}=d
  const strides=[1,w,w*h],layer=w*h
  const ids=new Int32Array(field.length)
  const second=new Uint8Array(field.length)
  const vertices:number[]=[],indices:number[]=[]
  const values=new Float32Array(8)
  for(let k=0;k<l-1;k++)for(let j=-1;j<h-1;j++)for(let i=0;i<w-1;i++){
    const base=i+w*(j+h*k)
    let x=0,y=0,z=0,n=0,votes=255,mask=0
    for(let c=0;c<8;c++){
      const u=c&1,v=(c>>1)&1,t=c>>2
      const p=base+u+v*w+t*layer
      const value=values[c]=j+v<0?.7:field[p]
      if(value<0){mask|=1<<c;votes=Math.min(votes,support[p])}
      for(let a=0;a<3;a++){
        if(!(c&(1<<a)))continue
        const other=values[c^(1<<a)]
        if((value<0)===(other<0))continue
        const f=value/(value-other)
        x+=u-(a===0?f:0)
        y+=v-(a===1?f:0)
        z+=t-(a===2?f:0)
        n++
      }
    }
    if(!n)continue
    const id=base+w
    ids[id]=vertices.length
    // Keep distinct cells distinct even if a vote was exactly at zero.
    if(diagonal[mask]){
      second[id]=diagonal[mask]
      for(const corner of [7-second[id],second[id]]){
        const v=values[corner]
        const at=(bit:number)=>{
          const offset=v/(v-values[corner^bit])/3
          return interior(corner&bit?1-offset:offset)
        }
        vertices.push((d.x+i+at(1))*step,d.floor+(j+at(2))*step,(d.z+k+at(4))*step,votes)
      }
    }else{
      vertices.push((d.x+i+interior(x/n))*step,d.floor+Math.max(0,j+interior(y/n))*step,(d.z+k+interior(z/n))*step,votes)
    }
    for(let a=0;a<3;a++){
      if((mask&1)===((mask>>(1<<a))&1))continue
      const u=(a+(mask&1?1:2))%3,v=(a+(mask&1?2:1))%3
      const b=id-strides[u],c=b-strides[v],e=id-strides[v]
      // Identify the shared grid edge by its local lower endpoint in
      // each of the four cells. Both endpoints differ only in bit a.
      for(const q of [id,b,c,id,c,e]){
        let p=ids[q]
        if(second[q]){
          const corner=(q===b || q===c?1<<u:0)|(q===e || q===c?1<<v:0)
          if((second[q]&~(1<<a))===corner)p+=4
        }
        indices.push(p/4)
      }
      // Bound the temporary indexed surface by the entire scene budget.
      if(indices.length>3*sceneTriangles)return
    }
  }
  // For a closed triangulation, E = 3F/2, so V - E + F = V - F/2.
  const sourceTriangles=indices.length/3
  const euler=vertices.length/4-sourceTriangles/2
  let faces:Uint32Array=new Uint32Array(indices),error=0
  if((adaptive??(sourceTriangles>80000)) && sourceTriangles){
    // Garland & Heckbert (1997). Collapse edges between surface cells
    // in order of quadric error, in world units. Keep the fine votes
    // and spend triangles on the parts that actually need them.
    const data=new Float32Array(vertices)
    // At 1/16 cell the boot retained 99% silhouette overlap with its
    // dense mesh. Try tighter tolerances from the original if necessary.
    for(let limit=step/16;limit>=step/64;limit/=2){
      const [candidate,estimate]=MeshoptSimplifier.simplify(faces,data,4,0,limit,['ErrorAbsolute','LockBorder'])
      if(candidate.length===faces.length)break
      if(!closedSurface(candidate,data.length/4,euler))continue
      faces=candidate
      error=estimate
      break
    }
  }
  const positions=new Float32Array(3*faces.length),stats=new Float32Array(2*faces.length)
  for(let i=0;i<faces.length;i++){
    const p=faces[i]*4
    positions[3*i]=vertices[p];positions[3*i+1]=vertices[p+1];positions[3*i+2]=vertices[p+2]
    stats[2*i]=vertices[p+3];stats[2*i+1]=-1
  }
  return {id:detailId,positions,stats,euler,sourceTriangles,error}
}
const interior=(v:number)=>Math.max(.01,Math.min(.99,v))
const sceneTriangles=400000

// Replace the coarse foreground only where the new component projects
// onto the support. Copy changed patches so saved first passes stay intact.
export function replaceForeground(map:Map<number,Patch>,mesh:Patch,cell:number){
  const footprint=new Set<number>(),p=mesh.positions
  let floor=Infinity,top=-Infinity
  const key=(x:number,z:number)=>Math.round(x/cell)+65536*Math.round(z/cell)
  for(let i=0;i<p.length;i+=3){
    floor=Math.min(floor,p[i+1]);top=Math.max(top,p[i+1])
    const id=key(p[i],p[i+2])
    for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++)footprint.add(id+x+65536*z)
  }
  const changed:Patch[]=[mesh]
  let triangles=p.length/9
  for(const patch of map.values()){
    if(patch.id===mesh.id)continue
    const {positions:p,stats}=patch
    let out:Patch|undefined,n=0
    for(let i=0;i<p.length;i+=9){
      const y=(p[i+1]+p[i+4]+p[i+7])/3
      if(y>floor+.005 && y<top+2*cell && footprint.has(key((p[i]+p[i+3]+p[i+6])/3,(p[i+2]+p[i+5]+p[i+8])/3))){
        out??={id:patch.id,positions:p.slice(),stats:stats.slice()}
        // Keep shallow parts of the measured base. Removing the entire
        // blended transition leaves an open ring around the subject.
        if(y-floor>2*cell)continue
        const area=(p[i+3]-p[i])*(p[i+8]-p[i+2])-(p[i+6]-p[i])*(p[i+5]-p[i+2])
        if(Math.abs(area)<1e-8)continue
      }
      if(out){
        out.positions.set(p.subarray(i,i+9),n*9)
        out.stats.set(stats.subarray(i/9*6,i/9*6+6),n*6)
      }
      for(let j=0;j<3;j++){
        const k=i+j*3
        if(p[k+1]<=floor+.001 || p[k+1]>floor+3*cell || !footprint.has(key(p[k],p[k+2])))continue
        out??={id:patch.id,positions:p.slice(),stats:stats.slice()}
        out.positions[n*9+j*3+1]=floor
        out.stats[n*6+j*2+1]=-1
      }
      n++
    }
    if(out)changed.push({id:patch.id,positions:out.positions.slice(0,n*9),stats:out.stats.slice(0,n*6)})
    triangles+=n
  }
  if(triangles>sceneTriangles)return
  for(const patch of changed){
    if(patch.positions.length)map.set(patch.id,patch)
    else map.delete(patch.id)
  }
  return {triangles}
}
