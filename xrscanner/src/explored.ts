import {Ground,type Body} from './ground.ts'
import {groundNormal,rideNames,rides,type Ride} from './chassis.ts'
import type {Vector3} from 'three'

// Unmeasured space may hold a wall that depth has not confirmed yet. Slow
// down in time to stop in front of it, whatever the direction of travel.
const braking=6 // m/s², the sideways grip limit of a tire in chassis.ts
const step=.025 // half a terrain column
const headings=16
export const bodies=Object.fromEntries(rideNames.map(kind=>{
  const {radius,height,climbs}=rides[kind]
  // Anything lower than the chassis is up to the suspension. Obstacles stand
  // on the ground, so a clear lower half rules out taller ones. What hangs
  // stops the round body wherever the chassis would call it a wall.
  return [kind,{climb:climbs?.135:.09,low:height-radius,high:height,top:height+groundNormal*radius}]
})) as Record<Ride,Body>

const compass=Array.from({length:headings},(_,k)=>[Math.sin(k*2*Math.PI/headings),Math.cos(k*2*Math.PI/headings)])
// Room in each heading, NaN where nobody has looked. Used in every frame.
const rooms=new Float64Array(headings)
export class Explored {
  kind:Ride='crawler'
  // Heading of the unknown space that holds the ride back, if any.
  heading?:number
  // The way back from the edge that slows it down right now.
  edge?:{x:number,z:number}
  // It comes and goes from frame to frame. Believe it for a few more.
  private since=0
  // Where the ride has been is passable, even if the scan lost it.
  private trail=new Float64Array(128).fill(Infinity)
  private next=0
  reset(){this.trail.fill(Infinity);this.heading=this.edge=undefined}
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
  // How far it may go into it. Where the phone looks the scan is about to
  // catch up, and stopping for that is no fun.
  private trust=0
  room(map:Ground,p:Vector3,yaw:number,x:number,z:number,range:number){
    const {radius,offset}=rides[this.kind],body=bodies[this.kind]
    const extent=radius+offset*Math.abs(Math.sin(yaw)*x+Math.cos(yaw)*z)
    const side=radius*.75
    let level=p.y,gap=-1
    for(let s=0;s<=extent+range+radius+this.trust;s+=step){
      const u=p.x+s*x,v=p.z+s*z
      const y=map.probe(u,v,level,p.y,body)
      if(y===Infinity)return Infinity
      if(y!==undefined){level=y;gap=-1}
      else if(this.visited(u,v,radius*.8) || (map.probe(u+side*z,v-side*x,level,p.y,body)!==undefined &&
        map.probe(u-side*z,v+side*x,level,p.y,body)!==undefined))gap=-1
      else{
        if(gap<0)gap=s
        if(s-gap>=radius+this.trust)return Math.max(0,gap-step-extent+this.trust)
      }
    }
    return Infinity
  }
  // Limit only the part of the velocity that heads into the unknown, so the
  // ride can follow the edge of a scan at full speed.
  limit(map:Ground,p:Vector3,yaw:number,v:Vector3,trust=0){
    this.trust=trust
    this.heading=undefined
    if(++this.since>8)this.edge=undefined
    const {x:x0,z:z0}=v,speed=Math.hypot(x0,z0)
    if(speed<.01)return
    const range=speed*speed/(2*braking)+.1
    let near=false
    for(let k=0;k<headings;k++){
      const [x,z]=compass[k]
      rooms[k]=x0*x+z0*z<.02?NaN:this.room(map,p,yaw,x,z,range)
      if(rooms[k]<range)near=true
    }
    const straight=this.room(map,p,yaw,x0/speed,z0/speed,range)
    if(!near && straight>=range)return
    // Which way the edge is, from all around. Its steps are as large as a
    // cell of the scan, so the last frames have a say as well.
    let u=0,w=0
    for(let k=0;k<headings;k++){
      const [x,z]=compass[k]
      if(Number.isNaN(rooms[k]))rooms[k]=this.room(map,p,yaw,x,z,range)
      if(rooms[k]<range){u+=(range-rooms[k])*x;w+=(range-rooms[k])*z}
    }
    let all=Math.hypot(u,w)
    if(all<1e-6){u=x0;w=z0;all=speed}
    u/=all;w/=all
    if(this.edge && -(this.edge.x*u+this.edge.z*w)>.5){
      u-=3*this.edge.x;w-=3*this.edge.z
      all=Math.hypot(u,w)
      u/=all;w/=all
    }
    // How far it is, and how fast one can still go toward it.
    let far=Infinity
    for(let k=0;k<headings;k++){
      const cos=compass[k][0]*u+compass[k][1]*w
      if(cos>.35)far=Math.min(far,rooms[k]*cos)
    }
    const most=(d:number)=>Math.min(Math.sqrt(2*braking*d),10*d)
    const over=x0*u+z0*w-most(far)
    let stop=false
    if(over>0){
      v.x-=over*u;v.z-=over*w
      stop=most(far)<.6
    }
    // What is left may still lead into a corner.
    const rest=Math.hypot(v.x,v.z)
    if(rest>.01){
      const free=most(this.room(map,p,yaw,v.x/rest,v.z/rest,range))
      if(rest>free){v.x*=free/rest;v.z*=free/rest;stop||=free<.6}
    }
    if(stop && over>.02*speed){this.edge={x:-u,z:-w};this.since=0}
    // Report where it wanted to go, unless it only brushes past.
    const x=x0-v.x,z=z0-v.z
    if(stop && Math.hypot(x,z)>.5*speed)this.heading=Math.atan2(x,z)
  }
}
