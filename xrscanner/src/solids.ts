import type {Ray} from 'three'
import type {Patch} from './fusion.ts'
import {project,type Frame} from './alignment.ts'

// Something built during a game that rides can stand on and bump into. x, y
// and z are the middle of the bottom face, w and d half the footprint. A
// slope rises from the bottom at local +Z to its full height at local -Z.
export type Solid={x:number,y:number,z:number,yaw:number,w:number,d:number,h:number,slope?:boolean,
  // Too flat to bump into. Only its top counts.
  thin?:boolean}
type Entry=Solid & {c:number,s:number,reach:number,sides?:Float32Array}
const none:Entry[]=[],pitch=.25
const spot=(x:number,z:number)=>Math.floor(x/pitch)*65536+Math.floor(z/pitch)

// Same layout as a column of ground.ts, holding only a wall segment.
const strip=.06
function sides(o:Solid,c:number,s:number){
  const data:number[]=[]
  const face=(x:number,z:number,nx:number,nz:number,length:number)=>{
    const n=Math.max(1,Math.ceil(length/strip))
    for(let i=0;i<n;i++){
      const t=((i+.5)/n-.5)*length,u=x+t*nz,v=z+t*nx
      const h=o.slope?o.h*(o.d-v)/(2*o.d):o.h
      data.push(NaN,NaN,o.y,o.y+h,o.x+c*u+s*v,o.z-s*u+c*v,c*nx+s*nz,-s*nx+c*nz,0)
    }
  }
  face(-o.w,0,-1,0,2*o.d)
  face(o.w,0,1,0,2*o.d)
  face(0,-o.d,0,-1,2*o.w)
  if(!o.slope)face(0,o.d,0,1,2*o.w)
  return new Float32Array(data)
}
function triangles(o:Solid,c:number,s:number){
  const at=(u:number,h:number,v:number)=>[o.x+c*u+s*v,o.y+h,o.z-s*u+c*v]
  const {w,d}=o,front=o.slope?0:o.h
  const A=at(-w,o.h,-d),B=at(w,o.h,-d),C=at(w,front,d),D=at(-w,front,d)
  const a=at(-w,0,-d),b=at(w,0,-d),e=at(w,0,d),f=at(-w,0,d)
  // The scan's patches are small, and searches reject them by the distance
  // to their first vertex. Cut each face in four to stay within that.
  const patches:Float32Array[]=[]
  const mix=(p:number[],q:number[],r:number[],t:number[],i:number,j:number)=>
    p.map((v,k)=>(1-j/2)*((1-i/2)*v+i/2*q[k])+j/2*((1-i/2)*t[k]+i/2*r[k]))
  const quad=(p:number[],q:number[],r:number[],t:number[])=>{
    for(let i=0;i<2;i++)for(let j=0;j<2;j++){
      const [e,f,g,h]=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(([i,j])=>mix(p,q,r,t,i,j))
      patches.push(new Float32Array([...e,...f,...g,...e,...g,...h]))
    }
  }
  quad(D,C,B,A);quad(A,B,b,a);quad(B,C,e,b);quad(D,A,a,f)
  if(!o.slope)quad(C,D,f,e)
  return patches
}

// The scan stays untouched. Queries on the world look here as well.
export class Solids {
  private entries:Entry[]=[]
  private key:number[]=[]
  private index=new Map<number,Entry[]>()
  private at(x:number,z:number){return this.index.get(spot(x,z))??none}
  private patches?:Patch[]
  get size(){return this.entries.length}
  // Positions are in the frame of the round. A guest has its own.
  set(list:Solid[],local?:Frame){
    const key=list.flatMap(o=>[o.x,o.y,o.z,o.yaw,o.h]).concat(local?[local.x,local.y,local.z,local.yaw]:[])
    if(key.length===this.key.length && key.every((v,i)=>v===this.key[i]))return
    this.key=key
    this.patches=undefined
    this.entries=[...list].sort((a,b)=>a.y-b.y).map(o=>{
      const p=local?{...o,...project(local,o),yaw:o.yaw+local.yaw}:o,c=Math.cos(p.yaw),s=Math.sin(p.yaw)
      return {...p,c,s,reach:Math.hypot(p.w,p.d)}
    })
    // A tower has a hundred pieces, and rides ask what is below them many
    // times a frame. Keep the pieces sorted by place.
    this.index.clear()
    for(const o of this.entries){
      const a=Math.floor((o.x-o.reach)/pitch),b=Math.floor((o.x+o.reach)/pitch),c=Math.floor((o.z-o.reach)/pitch),d=Math.floor((o.z+o.reach)/pitch)
      for(let u=a;u<=b;u++)for(let v=c;v<=d;v++){
        const k=u*65536+v,list=this.index.get(k)
        if(list)list.push(o);else this.index.set(k,[o])
      }
    }
  }
  // Height of a top face at this point, if the piece covers it.
  private top(o:Entry,x:number,z:number){
    const dx=x-o.x,dz=z-o.z
    if(Math.abs(dx)>o.reach || Math.abs(dz)>o.reach)return
    const u=o.c*dx-o.s*dz,v=o.s*dx+o.c*dz
    if(Math.abs(u)>o.w || Math.abs(v)>o.d)return
    return o.y+(o.slope?o.h*(o.d-v)/(2*o.d):o.h)
  }
  // Same contract as Ground.height, continuing from what the scan found.
  height(x:number,z:number,low:number,high:number,closest:number,best?:number){
    for(const o of this.at(x,z)){
      const y=this.top(o,x,z)
      if(y===undefined || y<low || y>high)continue
      // The scanned floor below a piece is still there, but covered. Where a
      // bump sticks out of it, as at the foot of a ramp, that is the ground.
      if(best!==undefined && best>o.y-.09 && best<Math.max(y,o.y+.05))best=Math.max(best,y)
      else if(best===undefined || (closest===Infinity?y>best:Math.abs(y-closest)<Math.abs(best-closest)))best=y
    }
    return best
  }
  // Ground to continue at, Infinity at a face that is too tall to climb.
  probe(x:number,z:number,level:number,climb:number,tall:number){
    let best:number|undefined
    for(const o of this.at(x,z)){
      const y=this.top(o,x,z)
      if(y===undefined || y<level-2.5)continue
      if(y<=level+climb)best=best===undefined?y:Math.max(best,y)
      else if(o.y<=level+tall)return Infinity
    }
    return best
  }
  // The slope under a ride, the direction it launches to and how far up it is.
  ramp(x:number,y:number,z:number){
    for(const o of this.at(x,z)){
      if(!o.slope)continue
      const h=this.top(o,x,z)
      if(h!==undefined && Math.abs(h-y)<.06)return {x:-o.s,z:-o.c,rise:(h-o.y)/o.h,drop:h-o.y,steep:o.h/(2*o.d)}
    }
  }
  hit({origin:p,direction:r}:Ray,range:number,walls:boolean){
    let best=range,found=false
    for(const o of this.entries){
      const dx=p.x-o.x,dz=p.z-o.z,reach=o.reach+best
      if(Math.abs(dx)>reach || Math.abs(dz)>reach)continue
      const start=[o.c*dx-o.s*dz,p.y-o.y,o.s*dx+o.c*dz],dir=[o.c*r.x-o.s*r.z,r.y,o.s*r.x+o.c*r.z]
      const low=[-o.w,0,-o.d],high=[o.w,o.h,o.d]
      let near=-Infinity,far=Infinity,axis=0
      for(let k=0;k<3;k++){
        if(Math.abs(dir[k])<1e-9){if(start[k]<low[k] || start[k]>high[k])far=-Infinity;continue}
        const a=(low[k]-start[k])/dir[k],b=(high[k]-start[k])/dir[k]
        if(Math.min(a,b)>near){near=Math.min(a,b);axis=k}
        far=Math.min(far,Math.max(a,b))
      }
      // From inside, as when standing in a fresh piece, nothing is hit.
      if(near>far || near<=0 || near>=best)continue
      if(o.slope){
        let t=near
        for(;t<=far;t+=.01)if(start[1]+t*dir[1]<=o.h*(o.d-start[2]-t*dir[2])/(2*o.d)+1e-6)break
        if(t>far || t>=best)continue
        if(t>near)axis=1
        near=t
      }
      if(!walls && !(axis===1 && dir[1]<0))continue
      best=near
      found=true
    }
    return found?best:undefined
  }
  // Whether something of radius r would be in one of them, from low to high.
  holds(x:number,z:number,r:number,low:number,high:number){
    for(const o of this.entries){
      const dx=x-o.x,dz=z-o.z
      if(o.thin || Math.abs(dx)>o.reach+r || Math.abs(dz)>o.reach+r || o.y>high)continue
      const u=o.c*dx-o.s*dz,v=o.s*dx+o.c*dz,a=Math.max(-o.w,Math.min(o.w,u)),b=Math.max(-o.d,Math.min(o.d,v))
      if((u-a)**2+(v-b)**2<r*r && o.y+(o.slope?o.h*(o.d-b)/(2*o.d):o.h)>low)return true
    }
    return false
  }
  *near(x:number,z:number,r:number){
    for(const o of this.entries)if(!o.thin && Math.hypot(x-o.x,z-o.z)<r+o.reach)yield o.sides??=sides(o,o.c,o.s)
  }
  // A scan mesh gets the pieces as extra patches in a view of the map.
  over(map:Map<number,Patch>):Map<number,Patch>{
    if(!this.entries.length)return map
    this.patches??=this.entries.flatMap(o=>triangles(o,o.c,o.s)).map((positions,i)=>({id:-1-i,positions,stats:new Float32Array()}))
    return new Layered(map,this.patches,this)
  }
}
export class Layered extends Map<number,Patch>{
  private base:Map<number,Patch>
  private extra:Patch[]
  readonly solids:Solids
  constructor(base:Map<number,Patch>,extra:Patch[],solids:Solids){
    super()
    this.solids=solids
    this.base=base
    this.extra=extra
  }
  get size(){return this.base.size+(this.extra?.length??0)}
  *values():MapIterator<Patch>{
    yield* this.base.values()
    yield* this.extra
  }
}
