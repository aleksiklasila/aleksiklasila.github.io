import {aloft} from './derby.ts'
import * as T from 'three'
import {flag,goal} from './pieces.ts'
import type {Arena,Racer} from './arena.ts'
import {Ground,type World} from './ground.ts'
import {terrain} from './terrain.ts'

export const teamColors=[0x31caff,0xff4961]
export const teamNames=['Blue','Red']
const radius=.068
const ray=new T.Ray()
function base(color:number){
  const ring=new T.Mesh(new T.TorusGeometry(.23,.015,8,36),new T.MeshBasicMaterial({color}))
  ring.geometry.rotateX(Math.PI/2).translate(0,.018,0)
  return ring
}
function football(){
  const ball=new T.Group()
  const shell=new T.Mesh(new T.IcosahedronGeometry(radius,2),new T.MeshStandardMaterial({color:0xffffff}))
  const patch=new T.Mesh(new T.CircleGeometry(.024,5),new T.MeshBasicMaterial({color:0x18202d}))
  for(let p=0;p<12;p++){
    const y=1-2*(p+.5)/12,r=Math.sqrt(1-y*y)
    const panel=patch.clone()
    panel.position.set(r*Math.cos(p*2.4),y,r*Math.sin(p*2.4)).multiplyScalar(radius+.0005)
    panel.lookAt(panel.position.clone().multiplyScalar(2))
    shell.add(panel)
  }
  ball.add(shell)
  return ball
}
function contact(a:T.Vector3,b:T.Vector3,r=.23){
  return Math.abs(a.y-b.y)<.26 && (a.x-b.x)**2+(a.z-b.z)**2<=r*r
}

// Gameplay runs in host metres. Guests get the same endpoints and moving
// pieces through Round's bounded snapshot, without recomputing the pitch.
export class Field {
  bases=teamColors.map(base)
  goals=teamColors.map(goal)
  flags=teamColors.map(flag)
  ball=football()
  lines=new T.Group()
  pieces=[...this.bases,...this.goals,...this.flags,this.ball,this.lines]
  constructor(){
    const paint=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.66})
    for(const z of [-1,1]){
      const line=new T.Mesh(new T.BoxGeometry(2,.005,.014),paint)
      line.position.z=z
      this.lines.add(line)
    }
    this.lines.add(new T.Mesh(new T.BoxGeometry(.012,.005,2),paint),
      new T.Mesh(new T.TorusGeometry(.24,.007,4,36).rotateX(Math.PI/2),paint))
  }
  sizeLines(){
    const half=this.bases[0].position.distanceTo(this.bases[1].position)*.5
    this.lines.scale.set(half,1,Math.max(.5,half*.72))
  }
  owners=[-1,-1]
  dropped=0
  private returnAt=[0,0]
  private velocity=new T.Vector3()
  private along=new T.Vector3()
  private across=new T.Vector3()
  private center=new T.Vector3()
  private half=0
  private noTouch=0
  private touched=0
  private resetAt=0
  private lastBall=new T.Vector3()
  private nextTry=0
  private tries=0
  score=[0,0]
  wins=[0,0]
  bestOf=1
  round=1
  began=0
  winner=-1
  breakUntil=0
  waiting=false
  get placed(){return this.half>0}
  // The same for a guest, who only gets to see the pieces.
  get stands(){return this.placed || this.bases[0].visible || this.goals[0].visible}
  reset(bestOf:number){
    this.former=undefined
    this.tries=this.half=this.began=this.breakUntil=this.nextTry=this.resetAt=this.noTouch=0
    this.winner=-1
    this.bestOf=bestOf
    this.round=1
    this.waiting=false
    this.wins.fill(0);this.score.fill(0)
    this.owners.fill(-1);this.dropped=0
    for(const o of this.pieces)o.visible=false
  }
  // Prefer a long, clear and level strip. The host can keep scanning
  // until at least one pair of opposing endpoints and a midpoint exist.
  place(t:number,origin:T.Vector3,map:World,cell:number,sport:boolean){
    if(this.placed || t<this.nextTry)return
    this.nextTry=t+80
    // Where everybody has floor, unless there is no such place.
    const friends=map instanceof Ground && map.friends?.size && this.tries<15?map.friends:undefined
    const known=(p:T.Vector3)=>!friends || friends.floor(p.x,p.z,p.y-.2,p.y+.2)!==undefined
    // Not here, then where most of the open floor is.
    const n=this.tries++,k=n%30,d=1.3*Math.sqrt(k/30),level=Math.min(.16,(map instanceof Ground?Math.max(.065,Math.min(.1,2.6*map.rough)):.065)*(1+Math.floor(n/16)*.25))
    if(k%2 && map instanceof Ground && map.reach?.ready)origin=map.reach.heart
    if(k){
      ray.direction.set(0,-1,0)
      ray.origin.set(origin.x+d*Math.sin(k*2.4),origin.y+.15,origin.z+d*Math.cos(k*2.4))
      const hit=terrain(ray,map,cell,.4)
      if(!hit || map instanceof Ground && map.reach && !map.reach.near(hit,.2))return
      origin=hit.clone()
    }
    for(const half of [1.18,.88,.62])for(let i=0;i<8;i++){
      const a=i*Math.PI/8
      this.along.set(Math.sin(a),0,-Math.cos(a))
      this.across.set(-this.along.z,0,this.along.x)
      const ends=[]
      for(const s of [-1,1]){
        ray.direction.set(0,-1,0)
        ray.origin.copy(origin).addScaledVector(this.along,s*half)
        ray.origin.y+=.13
        const hit=terrain(ray,map,cell,.26)
        if(!hit || Math.abs(hit.y-origin.y)>(sport?level:Math.max(.12,level)))break
        ray.direction.copy(this.along).multiplyScalar(s)
        ray.origin.copy(origin);ray.origin.y+=.13
        if(terrain(ray,map,cell,half,0))break
        if(map instanceof Ground && map.reach && !map.reach.near(hit,.2) || !known(hit))break
        ends.push(hit)
      }
      if(ends.length!==2)continue
      this.lay(origin,ends,half,sport)
      return
    }
  }
  private lay(origin:T.Vector3,ends:T.Vector3[],half:number,sport:boolean){
    this.half=half
    this.tries=0
    this.center.copy(origin)
    this.lines.visible=sport
    this.lines.position.copy(origin);this.lines.position.y+=.012
    this.lines.rotation.y=Math.atan2(-this.along.z,this.along.x)
    for(let j=0;j<2;j++){
      this.bases[j].position.copy(ends[j])
      this.bases[j].visible=true
      this.goals[j].visible=sport
      this.goals[j].position.copy(ends[j])
      this.goals[j].rotation.y=Math.atan2(-this.along.z,this.along.x)+j*Math.PI
    }
    this.sizeLines()
    this.kickoff(0,sport)
  }
  // Goes on between the bases of the host before.
  stand(sport:boolean){
    const [a,b]=this.bases.map(o=>o.position.clone())
    this.along.subVectors(b,a).setY(0)
    const half=this.along.length()/2
    if(!(half>.3)){for(const o of this.bases)o.visible=false;return}
    this.along.normalize()
    this.across.set(-this.along.z,0,this.along.x)
    this.lay(a.clone().add(b).multiplyScalar(.5),[a,b],half,sport)
  }
  // Whatever is on its way through the air can't be taken.
  flying:(o:T.Object3D)=>boolean=()=>false
  // Where the bases were before the pitch moved.
  former?:T.Vector3[]
  // Somewhere else, with the score as it is.
  moveOut(){
    this.former=this.bases.map(b=>b.position.clone())
    this.half=this.nextTry=0
    this.owners.fill(-1);this.dropped=0
    for(const o of this.pieces)o.visible=false
  }
  private home(i:number){
    this.owners[i]=-1
    this.dropped&=~(1<<i)
    this.flags[i].position.copy(this.bases[i].position)
  }
  restart(now:number){this.kickoff(now,true)}
  private kickoff(now:number,sport:boolean){
    for(let i=0;i<2;i++){
      this.home(i)
      this.flags[i].visible=!sport
    }
    this.ball.visible=sport
    this.ball.position.copy(this.center);this.ball.position.y+=.53
    this.lastBall.copy(this.ball.position)
    this.velocity.setScalar(0)
    this.noTouch=now+.34
    this.touched=now
    this.touches=[{id:-1,at:0},{id:-1,at:0}]
    this.resetAt=0
  }
  // Who had the ball last, and what to tell everyone.
  private touches=[{id:-1,at:0},{id:-1,at:0}]
  private touch(id:number,arena:Arena,now:number){this.touched=now;this.touches[arena.team(id)]={id,at:now}}
  // A shot that comes off a defender still belongs to whoever took it.
  private scorer(team:number,now:number){
    const [mine,theirs]=[this.touches[team],this.touches[1-team]]
    return mine.id>=0 && (mine.at>=theirs.at || now-mine.at<2.5)?mine.id:theirs.id
  }
  notice=''
  private point(team:number,now:number,arena:Arena,id:number,sport:boolean){
    this.score[team]++
    if(id>=0){
      const own=arena.team(id)!==team,you=arena.practice && !id
      if(!own)arena.scores[id]++
      this.notice=own?you?'Own goal!':'Own goal by '+arena.name(id):arena.name(id)+(sport?' scored':' brought it home')
    }
    this.resetAt=now+1.25
  }
  private capture(arena:Arena,now:number){
    for(let i=0;i<2;i++){
      const f=this.flags[i],id=this.owners[i]
      if(this.flying(f)){this.returnAt[i]=Math.max(this.returnAt[i],now+8);continue}
      const holder=arena.players.find(p=>p.id===id && !arena.stunned(id))
      if(holder && !this.waiting){
        f.position.copy(holder.position)
        if(contact(holder.position,this.bases[1-i].position) && this.owners[1-i]<0 && !(this.dropped&(1<<(1-i)))){
          this.point(1-i,now,arena,holder.id,false)
          return
        }
      }else if(!holder && id>=0){
        this.owners[i]=-1
        this.dropped|=1<<i
        this.returnAt[i]=now+12
        f.position.y=this.center.y
      }else if(!this.waiting){
        const loose=this.dropped&(1<<i)
        const close=arena.players.filter(p=>!arena.stunned(p.id) && contact(p.position,f.position))
        if(loose && (now>=this.returnAt[i] || close.some(p=>arena.team(p.id)===i))){this.home(i);continue}
        const thief=close.find(p=>arena.team(p.id)!==i)
        if(thief){arena.engage(thief.id);this.owners[i]=thief.id;this.dropped&=~(1<<i)}
      }
    }
  }
  kick(arena:Arena,id:number,player:T.Vector3,yaw:number,pass:boolean,now:number){
    if(!this.ball.visible || now<this.noTouch || this.resetAt || this.breakUntil || this.waiting ||
      !contact(player,this.ball.position,.34))return
    const direction=new T.Vector3(-Math.sin(yaw),0,-Math.cos(yaw))
    let speed=2.9
    if(pass){
      const team=arena.players.filter(p=>p.id!==id && arena.team(p.id)===arena.team(id) && !arena.stunned(p.id))
      const mate=team.sort((a,b)=>a.position.distanceToSquared(player)-b.position.distanceToSquared(player))[0]
      if(!mate)return
      direction.subVectors(mate.position,this.ball.position).setY(0)
      speed=Math.min(3,.8+direction.length()*1.25)
      direction.normalize()
    }
    this.velocity.copy(direction).multiplyScalar(speed)
    this.velocity.y=pass?.38:.93
    this.noTouch=now+.15
    this.touch(id,arena,now)
  }
  private physics(dt:number,arena:Arena,now:number){
    const {players}=arena,p=this.ball.position,v=this.velocity
    if(now>=this.noTouch)for(const {id,position:q,motion} of players){
      if(aloft(motion) || !contact(q,p,.196))continue
      this.touch(id,arena,now)
      const normal=new T.Vector3().subVectors(p,q).setY(0)
      const len=normal.length()
      if(len<.001)normal.copy(this.along)
      else normal.divideScalar(len)
      const speed=motion?.velocity.dot(normal)??0
      p.addScaledVector(normal,.196-len)
      v.addScaledVector(normal,Math.max(0,1.15*speed-v.dot(normal)+.13))
    }
    const floor=this.center.y+radius
    for(let left=Math.min(dt,.16);left>1e-6;){
      const h=Math.min(left,1/90);left-=h
      v.y-=5*h
      p.addScaledVector(v,h)
      if(p.y<=floor){
        p.y=floor
        v.y=v.y<-.26?-v.y*.39:0
        const drag=Math.exp(-1.32*h)
        v.x*=drag;v.z*=drag
      }
      const dx=p.x-this.center.x,dz=p.z-this.center.z
      for(const axis of [this.along,this.across]){
        const end=axis===this.along
        const limit=end?this.half:Math.max(.5,this.half*.72)
        const d=dx*axis.x+dz*axis.z
        if(Math.abs(d)<limit)continue
        if(end && Math.abs(dx*this.across.x+dz*this.across.z)<.29 && p.y<floor+.245){
          this.point(d>0?0:1,now,arena,this.scorer(d>0?0:1,now),true)
          return
        }
        p.addScaledVector(axis,Math.sign(d)*limit-d)
        if(v.dot(axis)*d>0)v.addScaledVector(axis,-1.69*v.dot(axis))
      }
    }
  }
  update(now:number,dt:number,limit:number,arena:Arena,sport:boolean){
    if(!this.placed || this.winner>=0)return
    if(this.waiting){
      if(!sport)this.capture(arena,now)
      return
    }
    if(this.breakUntil){
      if(now<this.breakUntil)return
      this.round++;this.score.fill(0);this.breakUntil=0
      this.began=now
      this.kickoff(now,sport)
      arena.revive()
    }
    if(this.resetAt && now>=this.resetAt)this.kickoff(now,sport)
    // The pitch is ideal but the room isn't: the ball can end up where no
    // ride gets to it. Drop it at midfield again.
    if(sport && !this.resetAt && now-this.touched>10)this.kickoff(now,sport)
    if(!this.resetAt){
      if(sport)this.physics(dt,arena,now)
      else this.capture(arena,now)
    }
    if(now-this.began>=limit && this.score[0]!==this.score[1]){
      const team=Number(this.score[1]>this.score[0])
      if(++this.wins[team]>this.bestOf/2)this.winner=team
      else this.breakUntil=now+2.5
    }
  }
  animate(now:number){
    if(this.ball.visible){
      this.sizeLines()
      const p=this.ball.position
      this.ball.children[0].rotation.x+=(p.z-this.lastBall.z)/radius
      this.ball.children[0].rotation.z-=(p.x-this.lastBall.x)/radius
      this.lastBall.copy(p)
    }
    for(let i=0;i<2;i++)if(this.flags[i].visible){
      this.flags[i].rotation.y=now*1.6+i*Math.PI
      this.flags[i].rotation.z=Math.sin(now*6)*.075
    }
  }
  hint(team:number,sport:boolean,now:number,limit:number){
    if(this.waiting)return 'Waiting for both teams'
    if(this.breakUntil)return 'Round '+this.round+' · '+this.wins.join(' – ')+' wins'
    if(this.resetAt>now)return (sport?'Goal!':'Captured!')+' · '+this.score.join(' – ')
    if(now-this.began>=limit)return 'Sudden death · Next point wins'
    if(sport)return 'Attack '+teamNames[1-team]+' · Round '+this.round
    if(this.owners[team]>=0 || (this.dropped&(1<<team)))return 'Recover your '+teamNames[team]+' flag'
    return this.owners[1-team]>=0?'Bring the flag home':'Steal the '+teamNames[1-team]+' flag'
  }
  snapshot(){
    return [this.bestOf,this.round,...this.score,...this.wins,...this.owners,this.dropped,this.winner,
      Math.round(this.began*10),Math.round(this.breakUntil*10),Math.round(this.resetAt*10),Number(this.waiting)]
  }
  present(d:Int16Array){
    this.bestOf=d[0];this.round=d[1]
    this.score=[d[2],d[3]];this.wins=[d[4],d[5]]
    this.owners=[d[6],d[7]];this.dropped=d[8];this.winner=d[9]
    this.began=d[10]/10;this.breakUntil=d[11]/10;this.resetAt=d[12]/10;this.waiting=!!d[13]
  }
}
