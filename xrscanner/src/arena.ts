import type {Vector3} from 'three'
import type {Motion} from './derby.ts'

export type Racer={id:number,position:Vector3,motion?:Motion,yaw?:number}

// How much faster a ride goes on the way back to its base.
export const hurry=1.6
// Counted from the knockdown. Close to the base one is back sooner, but nobody
// is out of the game for longer than this.
const patience=4.5
// Down for half of it, and safe for all of it.
const knocked=2
// Back in the game one can pick a direction before anyone may shoot. It ends
// with the first shot of one's own, or on touching what the game is about.
const settling=3
// A shot counts as of when it was fired, up to so many seconds ago. More
// would hit people who have long been behind a wall.
export const memory=.3
// Only the host resolves attacks. Player numbers are transport seats, so
// simultaneous claims have the same outcome on every phone.
export class Arena {
  players:Racer[]=[]
  scores=[0,0,0,0]
  joined=0
  down=0
  away=0
  // On the way back to base after a knockdown, with a white flag. They can
  // move, but nothing else, and nothing happens to them.
  out=0
  // Held up while their phone can't see. Nobody can hurt them.
  blind=0
  // Where that is. Nowhere means they are back in the game right away.
  home:(id:number)=>Vector3|undefined=()=>undefined
  // Who just got there.
  back=0
  private since=[0,0,0,0]
  red=0
  // Practice rounds have bots in the other seats.
  practice=false
  // What a knockdown is worth right now.
  worth=1
  // Seats that bots fill, alone or in a room.
  bots=0
  name(id:number){return this.practice?id?'Bot '+id:'You':(this.bots&(1<<id)?'Bot ':'P')+(this.faces[id]+1)}
  // Who sits in each seat, see Multiplayer.
  faces=[0,1,2,3]
  teams=false
  // Asked before a hit counts. Takes the hit instead if there is a shield.
  guard:(id:number)=>boolean=()=>false
  // Who knocked whom down.
  felled:(by:number,id:number)=>void=()=>{}
  // Who rams at full strength and shoots twice as fast.
  strong:(id:number)=>boolean=()=>false
  private until=[0,0,0,0]
  private calm=[0,0,0,0]
  private dent=[0,0,0,0]
  private cooldown=[0,0,0,0]
  private now=0
  reset(id:number){
    this.scores[id]=this.calm[id]=this.until[id]=this.dent[id]=this.cooldown[id]=0
    this.bots&=~(1<<id)
    this.joined&=~(1<<id)
    this.away&=~(1<<id)
    this.down&=~(1<<id)
    this.out&=~(1<<id)
    this.red&=~(1<<id)
  }
  team(id:number){return (this.red>>id)&1}
  allies(a:number,b:number){return this.teams && this.team(a)===this.team(b)}
  revive(){
    this.down=this.out=0
    this.until.fill(0);this.calm.fill(0);this.cooldown.fill(0);this.dent.fill(0)
  }
  get standings(){
    return this.scores.map((n,id)=>({n,id})).filter(p=>this.joined&(1<<p.id))
      .sort((a,b)=>b.n-a.n).map(p=>this.name(p.id)+' · '+p.n).join('   ')
  }
  knocked(id:number){return !!(this.down&(1<<id))}
  // Just hit or set down, and safe for the moment.
  shielded(id:number){return this.until[id]>this.now || this.fresh(id)}
  // Back since a moment ago and hasn't attacked.
  fresh(id:number){return this.calm[id]>this.now}
  settle(id:number){this.calm[id]=this.now+settling}
  engage(id:number){this.calm[id]=0}
  get settled(){return this.calm.reduce((bits,_,i)=>bits|(this.fresh(i)?1<<i:0),0)}
  // Out of the game for a moment without anyone's doing.
  crash(id:number){
    if(this.stunned(id) || this.shielded(id) || this.save(id))return false
    this.fall(id)
    return true
  }
  private fall(id:number){
    this.down|=1<<id
    this.until[id]=this.now+knocked
    if(!this.home(id))return
    this.out|=1<<id
    this.since[id]=this.now
  }
  private save(id:number){
    if(!this.guard(id))return false
    this.until[id]=this.now+1.2
    return true
  }
  // Out of play: knocked down, on the way back to base, or hanging from the
  // rescue helicopter.
  stunned(id:number){return !!((this.down|this.away|this.out)&(1<<id))}
  walking(id:number){return !!(this.out&~this.down&(1<<id))}
  // at: when the button was pressed, on the clock of the round. Packets bunch
  // up on the way, and that is no reason to lose a shot.
  canShoot(id:number,delay=.45,at=this.now){
    if(this.stunned(id) || this.cooldown[id]>at)return false
    this.cooldown[id]=at+(this.strong(id)?delay/2:delay)
    this.engage(id)
    return true
  }
  hit(attacker:number,victim:number,deathmatch:boolean){
    if(attacker===victim || this.allies(attacker,victim) || this.stunned(attacker) || this.stunned(victim) || this.blind&(1<<victim) || this.shielded(victim) || this.save(victim))return false
    this.engage(attacker)
    this.fall(victim)
    this.felled(attacker,victim)
    if(deathmatch)this.scores[attacker]+=this.worth
    return true
  }
  // Where everybody was a moment ago, for shots that took a while to get here.
  private trail:{at:number,spots:Vector3[]}[]=[]
  private record(){
    const {trail,now,players}=this
    if(trail.length && trail[trail.length-1].at>now)trail.length=0
    // What is over is used again.
    const o=trail.length && now-trail[0].at>memory?trail.shift()!:{at:0,spots:[]}
    o.at=now
    for(const id of [0,1,2,3]){
      const p=players.find(p=>p.id===id)
      if(p)o.spots[id]?o.spots[id].copy(p.position):o.spots[id]=p.position.clone()
      else delete o.spots[id]
    }
    trail.push(o)
  }
  // The position of a player at some time, as far back as it goes.
  then(id:number,at:number):Vector3|undefined{
    const {trail}=this
    let i=trail.length-1
    while(i>0 && trail[i].at>at)i--
    const a=trail[i]?.spots[id],b=trail[i+1]?.spots[id]
    if(!a || !b)return a
    const t=(at-trail[i].at)/(trail[i+1].at-trail[i].at||1)
    return a.clone().lerp(b,Math.min(1,Math.max(0,t)))
  }
  update(now:number,players:Racer[],derby:boolean,deathmatch:boolean){
    this.now=now
    this.players=players
    this.record()
    this.down=this.back=this.blind=0
    for(const p of players){
      if(this.teams && !(this.joined&(1<<p.id))){
        const present=players.filter(q=>this.joined&(1<<q.id))
        if(present.filter(q=>this.team(q.id)).length*2<present.length)this.red|=1<<p.id
      }
      this.joined|=1<<p.id
      if(p.motion?.rescue===3){
        this.blind|=1<<p.id
        this.until[p.id]=Math.max(this.until[p.id],now+1)
      }
      if(p.motion?.rescue===2)this.away|=1<<p.id
      else if(this.away&(1<<p.id)){
        // A moment to drive off before anyone can attack the drop zone.
        this.away&=~(1<<p.id)
        this.until[p.id]=Math.max(this.until[p.id],now+1)
      }
      // Recover control halfway through the protection period.
      if(this.until[p.id]>now+knocked/2)this.down|=1<<p.id
      if(!(this.out&(1<<p.id)) || this.stunned(p.id) && !this.walking(p.id) || this.away&(1<<p.id))continue
      const h=this.home(p.id),gone=now-this.since[p.id]
      // Not everybody can get everywhere, so after a while it's enough.
      if(gone<knocked*.75 || h && gone<patience && (Math.abs(h.y-p.position.y)>.3 || Math.hypot(h.x-p.position.x,h.z-p.position.z)>.24))continue
      this.out&=~(1<<p.id)
      this.back|=1<<p.id
      this.until[p.id]=Math.max(this.until[p.id],now+knocked/2)
      if(h)this.calm[p.id]=now+settling
    }
    if(!derby)return
    for(const a of players)for(const b of players){
      if(a.id===b.id || this.allies(a.id,b.id) || !a.motion || this.stunned(a.id) || this.stunned(b.id) || this.blind&(1<<b.id) || this.shielded(b.id) || this.cooldown[a.id]>now)continue
      const x=b.position.x-a.position.x,z=b.position.z-a.position.z,y=a.position.y-b.position.y
      const d=Math.hypot(x,z)
      if(d>.295 || Math.abs(y)>.19)continue
      const {velocity:v,boost,descending}=a.motion
      const speed=(v.x*x+v.z*z)/(d||1)
      const smash=(descending && y>.055) || (boost && speed>.72)
      if(!smash && speed<.38)continue
      this.cooldown[a.id]=now+.65
      if(smash || this.strong(a.id) || this.dent[b.id]>now)this.hit(a.id,b.id,deathmatch)
      this.dent[b.id]=now+4
    }
  }
}
