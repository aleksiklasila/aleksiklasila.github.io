import {Vector3} from 'three'

export type Phase='idle'|'call'|'lift'|'carry'|'lower'
const wait=1.2,lift=.8,hold=1,down=.8
// Seconds until it can come again.
export const rest=10
// How far it takes someone.
export const leash=5
const height=.36
// A short hop takes longer than driving there, so it is no shortcut, and a
// long one doesn't take forever. The ride stays open to attack until it
// leaves the ground.
const slow=.5,longest=2.4

// A stuck ride gets lifted out by helicopter. The player aims the phone at
// the landing spot until the flight there begins.
export class Rescue {
  phase:Phase='idle'
  cooldown=0
  height=0
  // The point below the ride, and where it is heading.
  ground=new Vector3()
  goal=new Vector3()
  leash=0
  private origin=new Vector3()
  private time=0
  private start=0
  private rest=0
  // Of the flight, fixed once the landing spot is.
  private get speed(){return Math.max(slow,Math.max(this.span,this.distance)/longest)}
  private span=0
  get active(){return this.phase!=='idle'}
  get hoisted(){return this.phase==='lift' || this.phase==='carry' || this.phase==='lower'}
  get steerable(){return this.phase==='call' || this.phase==='lift' || (this.phase==='carry' && this.time<hold)}
  get flag(){return this.phase==='idle'?0:this.hoisted?2:1}
  // free: the game sends it, whether the last trip was just now or not.
  call(from:Vector3,leash:number,rest:number,free=false){
    if(this.active || this.cooldown>0 && !free)return false
    this.phase='call'
    this.time=this.height=this.span=0
    this.ground.copy(from);this.goal.copy(from);this.origin.copy(from)
    this.leash=leash
    this.rest=rest
    return true
  }
  cancel(){this.phase='idle';this.height=0}
  // Far enough from the pickup to be of any help.
  helps(p:Vector3){return Math.hypot(p.x-this.origin.x,p.z-this.origin.z)>.3}
  // Keep the aimed spot within reach of the pickup.
  reach(p:Vector3){
    const dx=p.x-this.origin.x,dz=p.z-this.origin.z,d=Math.hypot(dx,dz)
    if(d>this.leash){
      p.x=this.origin.x+dx*this.leash/d
      p.z=this.origin.z+dz*this.leash/d
    }
    return p
  }
  // Seconds until the wheels are back on the ground.
  get remaining(){
    const travel=Math.max(this.phase==='carry'?hold-this.time:hold,this.distance/this.speed)
    switch(this.phase){
      case 'idle':return 0
      case 'call':return wait-this.time+lift+travel+down
      case 'lift':return lift-this.time+travel+down
      case 'carry':return travel+down
      case 'lower':return down-this.time
    }
  }
  private get distance(){return Math.hypot(this.goal.x-this.ground.x,this.goal.z-this.ground.z)}
  // Returns true once, on touchdown. A knockdown before pickup starts the
  // wait over.
  update(dt:number,knocked=false){
    if(!this.active){this.cooldown=Math.max(0,this.cooldown-dt);return false}
    this.time+=dt
    const next=(phase:Phase)=>{this.phase=phase;this.time=0}
    const ease=(t:number)=>t*t*(3-2*t)
    if(this.phase==='call'){
      if(knocked)this.time=0
      else if(this.time>=wait)next('lift')
    }else if(this.phase==='lift'){
      this.height=height*ease(Math.min(1,this.time/lift))
      if(this.time>=lift)next('carry')
    }else if(this.phase==='carry'){
      const d=this.distance
      if(this.steerable)this.span=Math.max(this.span,d)
      const speed=this.speed,move=Math.min(d,speed*dt)
      if(d>1e-6){
        this.ground.lerp(this.goal,move/d)
      }
      if(d<=speed*dt+1e-6 && this.time>=hold){
        this.start=this.height+=this.ground.y-this.goal.y
        this.ground.copy(this.goal)
        next('lower')
      }
    }else{
      this.height=this.start*(1-ease(Math.min(1,this.time/down)))
      if(this.time>=down){
        this.cancel()
        this.cooldown=this.rest
        return true
      }
    }
    return false
  }
}
