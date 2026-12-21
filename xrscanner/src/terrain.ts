import * as T from 'three'
import type {Patch} from './fusion.ts'
import {groundNormal} from './chassis.ts'

// Live patches each cover one 8³ block. Reject whole patches by the
// distance to their first vertex before testing individual triangles.
// No collision mesh copy, index rebuild, or dependency on overlay visibility.
const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),p=new T.Vector3()
const normal=new T.Vector3()
export function terrain(ray:T.Ray,map:Map<number,Patch>,cell:number,range:number,minUp=groundNormal){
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
export function gapFloor(center:T.Vector3,map:Map<number,Patch>,cell:number){
  const top=center.y+.075,bottom=center.y-2.5
  const side=rings[rings.length-1]+8*cell*Math.sqrt(3)
  levels.fill(-Infinity)
  for(let i=0;i<rays.length;i++){
    const r=i===0?0:rings[Math.floor((i-1)/8)],angle=i*Math.PI/4
    rays[i].origin.set(center.x+r*Math.sin(angle),top,center.z+r*Math.cos(angle))
  }
  for(const {positions:v} of map.values()){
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
