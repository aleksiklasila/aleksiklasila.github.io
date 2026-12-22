import {Vector3} from 'three'
import type {Pose} from './poses.ts'

// Where a ride is now, going by a pose from a moment ago. Longer predictions
// would push rides through walls whenever a connection stalls.
export const maxLead=.25
const gravity=9.81
export function predict({position:p,motion,airborne}:Pose,age:number,out=new Vector3()){
  const t=Math.min(maxLead,Math.max(0,age))
  out.copy(p)
  // On the hook the helicopter sets the pace.
  if(motion.rescue)return out
  out.addScaledVector(motion.velocity,t)
  if(airborne && motion.rise!==undefined){
    // Not below the launch height, or where it already fell to. What lies
    // below is only known to the ride itself.
    const y=p.y+motion.rise*t-gravity*t*t/2
    out.y=Math.max(y,Math.min(p.y,motion.floor??p.y))
  }
  return out
}
