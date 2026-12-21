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
