import {Vector3} from 'three'
import {View} from './frame.ts'
import type {Surface} from './surfaces.ts'
import type {Reference} from './reference.ts'
import type {Patch} from './fusion.ts'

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

function observations(frames:Reference[],floor:number,threshold:number){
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
      if(Math.abs(h)<threshold){ground[i]=1;flat++}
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
  field:Float32Array,support:Uint8Array,floor:number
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
  let contact=0,top=0,clipped=0
  for(let i=0;i<field.length;i++){
    if(label[i]!==best){
      if(field[i]<0)field[i]=.7
      continue
    }
    const x=i%w,y=Math.floor(i/w)%h,z=Math.floor(i/(w*h))
    if(!y)contact++
    if(x===1 || z===1 || x===w-2 || z===l-2 || y===h-2)clipped++
    top=Math.max(top,y)
  }
  return contact>=4 && top>=5 && clipped<size*.01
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

function reconstruct(group:Bin[],masks:Mask[],floor:number,cell:number,tolerance:number):Detail|undefined{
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
  const p=new Vector3(),q=new Vector3()
  // Give each side a limited vote. Nearly overhead views share one bin.
  const counts=new Uint8Array(9),hits=new Float32Array(9)
  // With no useful color contrast, scale the free-space margin with
  // measured depth scatter. Accurate depths can carve much closer.
  const margin=masks.some(m=>m.confidence)?height:Math.min(height,3*tolerance)
  const refs=masks.map(({view,raised,confidence})=>{
    const dx=view.origin.x-cx,dz=view.origin.z-cz
    const sector=Math.hypot(dx,dz)<.55*(view.origin.y-floor)?8:(Math.round(Math.atan2(dx,dz)*4/Math.PI)+8)%8
    return {view,raised,sector,confidence}
  })
  for(let k=0;k<l;k++)for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const index=i+w*(j+h*k)
    p.set((x+i)*step,(y+j)*step,(z+k)*step)
    counts.fill(0);hits.fill(0)
    let votes=0,near=0
    for(const {view,raised,sector,confidence} of refs){
      q.copy(p).applyMatrix4(view.toCamera)
      if(q.z>=-.15)continue
      const pixel=view.pixel(q.x,q.y,q.z)
      if(pixel<0)continue
      const d=view.f.depth[pixel],delta=d+q.z
      if(!(d>=.3 && d<1.5) || delta< -height*1.5)continue
      counts[sector]++
      const color=confidence?.[pixel]??0
      const visible=(delta<margin || (delta<height*2.5 && color>.65)) && (raised[pixel] || color>.6)
      let hit=visible?(raised[pixel]?1+Math.min(0,color):color):0
      const {prediction,mask,projection:m}=view.f as Reference
      if(prediction){
        let probability=prediction[pixel]
        if(mask){
          const x=Math.floor(160*(1+(m[0]*q.x+m[4]*q.y)/-q.z-m[8]))
          const y=Math.floor(160*(1-(m[1]*q.x+m[5]*q.y)/-q.z+m[9]))
          if(x>=0 && y>=0 && x<320 && y<320)
            probability=mask[x+y*320]/255*(1+.7*Math.min(0,color))
        }
        if(probability>=0)hit=.55*hit+.45*probability
      }
      hits[sector]+=hit
      if(prediction?hit>.5:visible){
        votes++
        if(Math.abs(delta)<height*.52)near++
      }
    }
    let score=0,weight=0
    for(let s=0;s<9;s++)if(counts[s]){
      const v=Math.min(counts[s],3)
      score+=v*hits[s]/counts[s]
      weight+=v
    }
    support[index]=votes
    // At contact, even valid object pixels can blend into the support.
    // Taper the required agreement only within that uncertainty band.
    const contact=Math.max(0,1-j*step/Math.min(.04,2*tolerance))
    field[index]=votes>=5 && near>=2 && weight>=6 ? .83-.15*contact-score/weight : .7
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
  if(!separateDiagonals(field,w,h,l) || !connected(field,w,h,l))return
  return {step,x,y,z,w,h,l,field,support,floor}
}

export function detectDetail(frames:Reference[],planes:Surface[],cell:number){
  if(frames.length<10)return
  for(const base of planes){
    if(base.normal[1]!==-1 || base.tolerance>=.08)continue
    const floor=-base.offset
    const {bins,masks}=observations(frames,floor,Math.max(.018,Math.min(.032,base.tolerance)))
    if(masks.length<10)continue
    // When sparse clutter links the subject to the background try again
    // using only bins supported by a larger fraction of the views.
    for(const fraction of [.18,.3]){
      const groups=clusters(new Map(bins),Math.max(4,Math.ceil(masks.length*fraction)))
      for(const group of groups.slice(0,3)){
        const detail=reconstruct(group,masks,floor,cell,base.tolerance)
        if(detail)return detail
      }
    }
  }
}

export const detailId=-2147483648

// Surface nets. A cell gets one vertex at the mean of its zero crossings.
// Each sign-changing edge joins the four surrounding cells, including a
// virtual layer below the contact patch to close it exactly at the plane.
export function detailMesh(d:Detail){
  const {w,h,l,step,field,support}=d
  const strides=[1,w,w*h],layer=w*h
  const ids=new Int32Array(field.length)
  const vertices:number[]=[],positions:number[]=[],stats:number[]=[]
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
    vertices.push((d.x+i+interior(x/n))*step,d.floor+Math.max(0,j+interior(y/n))*step,(d.z+k+interior(z/n))*step,votes)
    for(let a=0;a<3;a++){
      if((mask&1)===((mask>>(1<<a))&1))continue
      const u=strides[(a+1)%3],v=strides[(a+2)%3]
      const b=id-(mask&1?u:v),c=id-u-v,e=id-(mask&1?v:u)
      for(const q of [id,b,c,id,c,e]){
        const p=ids[q]
        positions.push(vertices[p],vertices[p+1],vertices[p+2])
        stats.push(vertices[p+3],-1) // estimated silhouette, no depth residual
      }
      if(positions.length>9*80000)return
    }
  }
  // For a closed triangulation, E = 3F/2, so V - E + F = V - F/2.
  const euler=vertices.length/4-positions.length/18
  return {id:detailId,positions:new Float32Array(positions),stats:new Float32Array(stats),euler}
}
const interior=(v:number)=>Math.max(.01,Math.min(.99,v))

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
  if(triangles>400000)return
  for(const patch of changed){
    if(patch.positions.length)map.set(patch.id,patch)
    else map.delete(patch.id)
  }
  return {triangles}
}
