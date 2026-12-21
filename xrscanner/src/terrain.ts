import * as T from 'three'
import {Ground,type World} from './ground.ts'
import {groundNormal} from './chassis.ts'

// Live patches each cover one 8³ block. Reject whole patches by the
// distance to their first vertex before testing individual triangles.
// No collision mesh copy, index rebuild, or dependency on overlay visibility.
const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),p=new T.Vector3()
const normal=new T.Vector3()
export function terrain(ray:T.Ray,map:World,cell:number,range:number,minUp=groundNormal){
  if(map instanceof Ground)return map.hit(ray,range,minUp===0)
  const reach=8*cell*Math.sqrt(3)
  let distance=range,found=false
  for(const {positions:v} of map.values()){
    if(!v.length)continue
    a.fromArray(v)
    if(a.distanceToSquared(ray.origin)>(distance+reach)**2 || ray.distanceSqToPoint(a)>reach*reach)continue
    for(let i=0;i<v.length;i+=9){
      a.fromArray(v,i);b.fromArray(v,i+3);c.fromArray(v,i+6)
      if(!ray.intersectTriangle(a,b,c,false,p))continue
      const d=p.distanceTo(ray.origin)
      if(d>=distance)continue
      T.Triangle.getNormal(a,b,c,normal)
      if(Math.abs(normal.y)<minUp)continue
      distance=d
      found=true
    }
  }
  return found?ray.at(distance,new T.Vector3()):undefined
}

// Only used when the footprint has lost contact. Sample wider rings
// in one pass so a missing patch under the wheels doesn't look like a pit.
const rings=[.19,.43,.68]
const rays=Array.from({length:1+8*rings.length},()=>new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0)))
const levels=new Float64Array(rays.length)
export function gapFloor(center:T.Vector3,map:World,cell:number){
  const top=center.y+.075,bottom=center.y-2.5
  const side=rings[rings.length-1]+8*cell*Math.sqrt(3)
  levels.fill(-Infinity)
  for(let i=0;i<rays.length;i++){
    const r=i===0?0:rings[Math.floor((i-1)/8)],angle=i*Math.PI/4
    rays[i].origin.set(center.x+r*Math.sin(angle),top,center.z+r*Math.cos(angle))
  }
  if(map instanceof Ground){
    for(let i=0;i<rays.length;i++){
      const {x,z}=rays[i].origin
      levels[i]=map.height(x,z,bottom,top)??-Infinity
    }
  }else for(const {positions:v} of map.values()){
    if(!v.length || Math.abs(v[0]-center.x)>side || Math.abs(v[2]-center.z)>side ||
      v[1]>top+side || v[1]<bottom-side)continue
    for(let i=0;i<v.length;i+=9){
      a.fromArray(v,i);b.fromArray(v,i+3);c.fromArray(v,i+6)
      const left=Math.min(a.x,b.x,c.x),right=Math.max(a.x,b.x,c.x)
      const near=Math.min(a.z,b.z,c.z),far=Math.max(a.z,b.z,c.z)
      if(Math.abs(T.Triangle.getNormal(a,b,c,normal).y)<groundNormal)continue
      for(let j=0;j<rays.length;j++){
        const ray=rays[j],{x,z}=ray.origin
        if(x<left || x>right || z<near || z>far)continue
        if(ray.intersectTriangle(a,b,c,false,p) && p.y>bottom && p.y>levels[j])levels[j]=p.y
      }
    }
  }
  // Distinguish a hole surrounded by the current floor from open space
  // beyond a ledge. Distant lower patches off to one side are not a pit.
  let same:number|undefined,lower:number|undefined
  let sameVotes=0,lowerVotes=0,lowerNearby=false
  for(const y of levels){
    if(!Number.isFinite(y))continue
    let directions=0,count=0,sum=0,close=0
    for(let j=0;j<levels.length;j++){
      if(Math.abs(levels[j]-y)>.065)continue
      if(j<=8)close++
      if(j)directions|=1<<(j%8)
      sum+=levels[j]
      count++
    }
    const across=(directions & (directions>>4))!==0
    if(count<3 || (directions & (directions-1))===0)continue
    const level=sum/count
    if(level<center.y-.13){
      const nearby=close>=3 || (close>=2 && Math.abs(levels[0]-level)<.065)
      const votes=count+close*3
      if((nearby || across) && votes>lowerVotes){
        lower=level
        lowerVotes=votes
        lowerNearby=nearby
      }
    }else if((across || close>=5) && count>sameVotes){
      same=level
      sameVotes=count
    }
  }
  return lowerNearby?lower:same??lower
}

// The live mesh replaces whole patches. Cache each patch's horizontal
// surface area so a denser mesh doesn't get more votes for the same floor.
const horizontal=new WeakMap<Float32Array,{x:number,y:number,z:number,area:number}>()
function horizontalPatch(v:Float32Array){
  const cached=horizontal.get(v)
  if(cached)return cached
  let x=0,y=0,z=0,area=0
  for(let i=0;i<v.length;i+=9){
    a.fromArray(v,i);b.fromArray(v,i+3);c.fromArray(v,i+6)
    if(Math.abs(T.Triangle.getNormal(a,b,c,normal).y)<.85)continue
    const weight=Math.abs((b.x-a.x)*(c.z-a.z)-(c.x-a.x)*(b.z-a.z))*.5
    x+=(a.x+b.x+c.x)*weight
    y+=(a.y+b.y+c.y)*weight
    z+=(a.z+b.z+c.z)*weight
    area+=weight
  }
  const scale=area?1/(3*area):0
  const patch={x:x*scale,y:y*scale,z:z*scale,area}
  horizontal.set(v,patch)
  return patch
}

// Only the player needs this wider search, and only after losing both
// footprint contact and local ring support. A strip of floor beside a
// table can establish a landing even when every ray below the ride misses.
export function landingFloor(center:T.Vector3,map:World,cell:number){
  const local=gapFloor(center,map,cell)
  if(local!==undefined)return local
  const bands=new Map<number,{area:number,height:number,near:number}>()
  const reach=2.4+8*cell*Math.sqrt(3)
  const support=new Float64Array(8)
  function vote(x:number,y:number,z:number,area:number){
    if(!area)return
    const dx=x-center.x,dz=z-center.z,d2=dx*dx+dz*dz,drop=center.y-y
    if(d2>2.4**2 || drop>2.5 || drop<-.075)return
    if(drop<=.13){
      if(d2<1.2**2)support[Math.round(Math.atan2(dx,dz)*4/Math.PI)&7]+=area
      return
    }
    // Overlapping height bands keep a noisy floor together at bin edges.
    const bin=Math.floor(drop/.06)
    for(let i=bin-1;i<=bin;i++){
      let band=bands.get(i)
      if(!band)bands.set(i,band={area:0,height:0,near:0})
      band.area+=area
      band.height+=area*y
      if(d2<.35**2)band.near+=area
    }
  }
  if(map instanceof Ground){
    // Sample a fixed lattice only on a complete loss of local contact.
    for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++){
      const x=center.x+i*.2,z=center.z+j*.2
      const y=map.height(x,z,center.y-2.5,center.y+.075)
      if(y!==undefined)vote(x,y,z,.04)
    }
  }else for(const {positions:v} of map.values()){
    if(!v.length || Math.abs(v[0]-center.x)>reach || Math.abs(v[2]-center.z)>reach)continue
    const {x,y,z,area}=horizontalPatch(v)
    vote(x,y,z,area)
  }
  // A single opposite pair can come from the ends of the same long
  // ledge behind us. A hole has support across more than one axis.
  let across=0
  for(let i=0;i<4;i++){
    if(support[i]>.01 && support[i+4]>.01 && ++across>=2)return
  }
  let floor:number|undefined,best=0
  for(const {area,height,near} of bands.values()){
    // A distant surface needs more measured area than one under the ride.
    if(near<.04 && area<.24)continue
    const score=Math.min(area,1)+near*12
    if(score>best){best=score;floor=height/area}
  }
  return floor
}
