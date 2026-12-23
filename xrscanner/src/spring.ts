// Follows a value like a damper with a weight on it: it neither overshoots
// nor starts with a jerk, so bumps in the scan are felt as less than they
// are. It is there after about two divided by the rate, in seconds.
export class Spring {
  speed=0
  to(from:number,target:number,rate:number,dt:number){
    // The exact solution, whatever the frame rate.
    const off=from-target,k=(this.speed+rate*off)*dt,e=Math.exp(-rate*dt)
    this.speed=(this.speed-rate*k)*e
    return target+(off+k)*e
  }
  // The height of someone on foot or wheels: bumps are swallowed, a step up
  // or down is taken at so many metres a second.
  stand(from:number,floor:number,up:number,down:number,dt:number,rate=30){
    const off=floor-from
    if(Math.abs(off)<.12)return this.to(from,floor,rate,dt)
    this.speed=0
    return from+Math.max(-down*dt,Math.min(up*dt,off))
  }
}
