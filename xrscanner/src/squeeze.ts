import {Vector3} from 'three'
import {rides,type Chassis} from './chassis.ts'
import {bodies} from './explored.ts'
import type {Ground} from './ground.ts'

const step=.03,most=.6,pace=1
const spot=new Vector3()
// Turrets and walls can go up right where someone stands. Nobody can drive out
// of a wall, so such a ride slides to the closest spot that has room for it.
export class Squeeze {
  private goal=new Vector3()
  private busy=false
  private rest=0
  private inside(map:Ground,c:Chassis,p:Vector3,y:number,yaw:number,slack:number){
    const {radius,offset}=rides[c.kind],{climb,high}=bodies[c.kind],s=Math.sin(yaw),k=Math.cos(yaw)
    for(let i=-1;i<2;i++)if(map.solids!.holds(p.x+i*offset*s,p.z+i*offset*k,radius*(1-slack),y+climb,y+high))return true
    return false
  }
  // Moves p. Returns whether it is being pushed out right now.
  update(map:Ground,c:Chassis,p:Vector3,yaw:number,dt:number){
    this.rest-=dt
    if(!map.solids?.size || !this.busy && (this.rest>0 || !this.inside(map,c,p,p.y,yaw,.25)))return this.busy=false
    if(!this.busy){
      // Not in every frame, should there be no way out.
      this.rest=.2
      this.busy=this.find(map,c,p,yaw)
      if(!this.busy)return false
    }
    const x=this.goal.x-p.x,z=this.goal.z-p.z,d=Math.hypot(x,z),go=Math.min(1,pace*dt/(d||1))
    p.x+=x*go;p.z+=z*go
    if(go===1)this.busy=false
    return true
  }
  private find(map:Ground,c:Chassis,p:Vector3,yaw:number){
    // First where it is heading.
    const a=Math.atan2(c.velocity.x,c.velocity.z)
    for(let r=step;r<=most;r+=step)for(let k=0;k<16;k++){
      const b=a+(k&1?1:-1)*Math.ceil(k/2)*Math.PI/8
      spot.set(p.x+r*Math.sin(b),p.y,p.z+r*Math.cos(b))
      if(this.inside(map,c,spot,p.y,yaw,0))continue
      const y=map.height(spot.x,spot.z,p.y-.09,p.y+.09)
      if(y===undefined || map.reach && !map.reach.near(spot,.1,.15) || !c.fits(spot,yaw,map))continue
      this.goal.copy(spot)
      return true
    }
    return false
  }
}
