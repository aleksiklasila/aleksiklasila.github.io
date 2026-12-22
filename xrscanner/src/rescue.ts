import {Vector3} from 'three'

export type Phase='idle'|'call'|'lift'|'carry'|'lower'
const wait=1.6,lift=1,hold=1.4,down=1
const height=.36
// Slower than either ride under its own power, so being carried is never a
// shortcut. The ride stays open to attack until it leaves the ground.
const speed=.42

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
  get active(){return this.phase!=='idle'}
  get hoisted(){return this.phase==='lift' || this.phase==='carry' || this.phase==='lower'}
  get steerable(){return this.phase==='call' || this.phase==='lift' || (this.phase==='carry' && this.time<hold)}
  get flag(){return this.phase==='idle'?0:this.hoisted?2:1}
  call(from:Vector3,leash:number,rest:number){
    if(this.active || this.cooldown>0)return false
    this.phase='call'
    this.time=this.height=0
    this.ground.copy(from);this.goal.copy(from);this.origin.copy(from)
    this.leash=leash
    this.rest=rest
    return true
  }
  cancel(){this.phase='idle';this.height=0}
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
    const travel=Math.max(this.phase==='carry'?hold-this.time:hold,this.distance/speed)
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
      const d=this.distance,move=Math.min(d,speed*dt)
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
