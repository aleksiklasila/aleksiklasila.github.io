import {Vector3} from 'three'
import {angle} from './alignment.ts'
import {grain,type Pose} from './poses.ts'

// Where a ride is now, going by a pose from a moment ago. Longer predictions
// would push rides through walls whenever a connection stalls.
export const maxLead=.25
const gravity=9.81
// A turn goes on for a moment, but not for long.
const maxTurn=.12
export function predict({ride,position:p,motion,airborne}:Pose,age:number,out=new Vector3()){
  const t=Math.min(maxLead,Math.max(0,age))
  out.copy(p)
  // On the hook the helicopter sets the pace.
  if(motion.rescue)return out
  // On wheels the way curves with the heading. The straight line between
  // the ends points half as far around.
  const v=motion.velocity,curve=ride==='robot' || airborne?0:(motion.spin ?? 0)*Math.min(maxTurn,t)/2
  if(curve){
    const c=Math.cos(curve),s=Math.sin(curve)
    out.x+=(c*v.x+s*v.z)*t
    out.z+=(c*v.z-s*v.x)*t
  }else out.addScaledVector(v,t)
  if(airborne && motion.rise!==undefined){
    // Not below the launch height, or where it already fell to. What lies
    // below is only known to the ride itself.
    const y=p.y+motion.rise*t-gravity*t*t/2
    out.y=Math.max(y,Math.min(p.y,motion.floor??p.y))
  }
  return out
}
// Which way it faces by then.
export function heading({ride,yaw,motion}:Pose,age:number){
  return yaw+(motion.rescue?0:motion.spin ?? 0)*Math.min(ride==='robot'?maxTurn/2:maxTurn,Math.max(0,age))
}
// How fast it turns, from two poses and the seconds between them.
export function spin(before:Pose|undefined,next:Pose,seconds:number){
  if(!before || before.ride!==next.ride || next.motion.rescue || seconds>.35)return 0
  // The same pose once more, passed on by the host.
  if(seconds<.015)return before.motion.spin ?? 0
  return Math.max(-14,Math.min(14,angle(next.yaw-before.yaw)/seconds))
}
// What is left of the difference that new packets made, after a frame. A
// large one has to go fast. Around the size of the rounding it is mostly
// noise, and going after that only makes things tremble.
export function settle(error:Vector3,dt:number,rate=16){
  const e=error.length()
  return error.multiplyScalar(Math.exp(-dt*rate*e/(e+grain)))
}
