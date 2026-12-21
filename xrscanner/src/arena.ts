import type {Vector3} from 'three'
import type {Motion} from './derby.ts'

export type Racer={id:number,position:Vector3,motion?:Motion}

// Only the host resolves attacks. Player numbers are transport seats, so
// simultaneous claims have the same outcome on every phone.
export class Arena {
  players:Racer[]=[]
  scores=[0,0,0,0]
  joined=0
  down=0
  carrier=-1
  private until=[0,0,0,0]
  private dent=[0,0,0,0]
  private cooldown=[0,0,0,0]
  private now=0
  reset(id:number){
    this.scores[id]=this.until[id]=this.dent[id]=this.cooldown[id]=0
    this.joined&=~(1<<id)
    this.down&=~(1<<id)
    if(this.carrier===id)this.carrier=-1
  }
  get standings(){
    return this.scores.map((n,id)=>({n,id})).filter(p=>this.joined&(1<<p.id))
      .sort((a,b)=>b.n-a.n).map(p=>'P'+(p.id+1)+' · '+p.n).join('   ')
  }
  stunned(id:number){return !!(this.down&(1<<id))}
  canShoot(id:number){
    if(this.stunned(id) || this.cooldown[id]>this.now)return false
    this.cooldown[id]=this.now+.45
    return true
  }
  hit(attacker:number,victim:number,deathmatch:boolean){
    if(this.stunned(attacker) || this.until[victim]>this.now)return
    this.down|=1<<victim
    this.until[victim]=this.now+3
    if(deathmatch)this.scores[attacker]++
    if(this.carrier===victim)this.carrier=-1
  }
  update(now:number,players:Racer[],derby:boolean,deathmatch:boolean){
    this.now=now
    this.players=players
    this.down=0
    for(const p of players){
      this.joined|=1<<p.id
      // Recover control halfway through the three-second protection period.
      if(this.until[p.id]>now+1.5)this.down|=1<<p.id
    }
    if(!derby)return
    for(const a of players)for(const b of players){
      if(a.id===b.id || !a.motion || this.stunned(a.id) || this.until[b.id]>now || this.cooldown[a.id]>now)continue
      const x=b.position.x-a.position.x,z=b.position.z-a.position.z,y=a.position.y-b.position.y
      const d=Math.hypot(x,z)
      if(d>.295 || Math.abs(y)>.19)continue
      const {velocity:v,boost,descending}=a.motion
      const speed=(v.x*x+v.z*z)/(d||1)
      const smash=(descending && y>.055) || (boost && speed>.72)
      if(!smash && speed<.38)continue
      this.cooldown[a.id]=now+.65
      if(smash || this.dent[b.id]>now)this.hit(a.id,b.id,deathmatch)
      this.dent[b.id]=now+4
    }
  }
}
