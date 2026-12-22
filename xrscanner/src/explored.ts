import {Ground,type Body} from './ground.ts'
import {rideNames,rides,type Ride} from './chassis.ts'
import type {Vector3} from 'three'

// Unmeasured space may hold a wall that depth has not confirmed yet. Slow
// down in time to stop in front of it, whatever the direction of travel.
const braking=6 // m/s², the sideways grip limit of a tire in chassis.ts
const step=.025 // half a terrain column
const headings=16
export const bodies=Object.fromEntries(rideNames.map(kind=>{
  const {radius,height,climbs}=rides[kind]
  // Anything lower than the chassis is up to the suspension. Obstacles stand
  // on the ground, so a clear lower half rules out taller ones.
  return [kind,{climb:climbs?.135:.09,low:height-radius,high:height}]
})) as Record<Ride,Body>

// Direction and speed limit of each heading. Used in every frame.
const limits=new Float64Array(3*(headings+1))
export class Explored {
  kind:Ride='crawler'
  // Heading of the unknown space that holds the ride back, if any.
  heading?:number
  // Where the ride has been is passable, even if the scan lost it.
  private trail=new Float64Array(128).fill(Infinity)
  private next=0
  reset(){this.trail.fill(Infinity);this.heading=undefined}
  visit({x,z}:Vector3){
    const last=(this.next+126)%128
    if((x-this.trail[last])**2+(z-this.trail[last+1])**2<.05**2)return
    this.trail[this.next]=x;this.trail[this.next+1]=z
    this.next=(this.next+2)%128
  }
  private visited(x:number,z:number,r:number){
    for(let i=0;i<128;i+=2)if((x-this.trail[i])**2+(z-this.trail[i+1])**2<r*r)return true
    return false
  }
  // Room ahead of the body before it would enter unknown space. Holes
  // narrower than the body and gaps in front of a measured wall are ignored.
  room(map:Ground,p:Vector3,yaw:number,x:number,z:number,range:number){
    const {radius,offset}=rides[this.kind],body=bodies[this.kind]
    const extent=radius+offset*Math.abs(Math.sin(yaw)*x+Math.cos(yaw)*z)
    const side=radius*.75
    let level=p.y,gap=-1
    for(let s=0;s<=extent+range+radius;s+=step){
      const u=p.x+s*x,v=p.z+s*z
      const y=map.probe(u,v,level,p.y,body)
      if(y===Infinity)return Infinity
      if(y!==undefined){level=y;gap=-1}
      else if(this.visited(u,v,radius*.8) || (map.probe(u+side*z,v-side*x,level,p.y,body)!==undefined &&
        map.probe(u-side*z,v+side*x,level,p.y,body)!==undefined))gap=-1
      else{
        if(gap<0)gap=s
        if(s-gap>=radius)return Math.max(0,gap-step-extent)
      }
    }
    return Infinity
  }
  // Limit only the part of the velocity that heads into the unknown, so the
  // ride can follow the edge of a scan at full speed.
  limit(map:Ground,p:Vector3,yaw:number,v:Vector3){
    this.heading=undefined
    const {x:x0,z:z0}=v,speed=Math.hypot(x0,z0)
    if(speed<.01)return
    const range=speed*speed/(2*braking)+.1
    let n=0
    for(let k=0;k<=headings;k++){
      const a=k*2*Math.PI/headings
      const x=k<headings?Math.sin(a):x0/speed,z=k<headings?Math.cos(a):z0/speed
      if(x0*x+z0*z<.02)continue
      const d=this.room(map,p,yaw,x,z,range)
      if(d<Infinity){limits[n++]=x;limits[n++]=z;limits[n++]=Math.min(Math.sqrt(2*braking*d),10*d)}
    }
    // Apply the most violated limit first. In heading order, a head-on
    // approach would be deflected to one side.
    let stop=false
    for(let i=0;i<4;i++){
      let worst=-1,most=.001
      for(let l=0;l<n;l+=3){
        const excess=v.x*limits[l]+v.z*limits[l+1]-limits[l+2]
        if(excess>most){most=excess;worst=l}
      }
      if(worst<0)break
      v.x-=most*limits[worst];v.z-=most*limits[worst+1]
      if(limits[worst+2]<.6)stop=true
    }
    // Report where it wanted to go, unless it only brushes past.
    const x=x0-v.x,z=z0-v.z
    if(stop && Math.hypot(x,z)>.5*speed)this.heading=Math.atan2(x,z)
  }
}
