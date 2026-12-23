import {aloft} from './derby.ts'
import * as T from 'three'
import {Preview,Steady} from './steady.ts'
import type {Point} from './alignment.ts'
import type {Arena,Racer} from './arena.ts'
import {Nav} from './nav.ts'
import {Slot,animate,bumper,booster,clears,gun,fan,gust,ice,kindOf,mine,mud,needs,obstacle,obstacles,ramp,seen,solidOf,spanOf,spring,strikes,wide,wrecker} from './obstacles.ts'
import {blocks} from './pieces.ts'
import type {Site} from './site.ts'
import type {Solid} from './solids.ts'
import type {Toy} from './toys.ts'

export type Stage='plan'|'build'|'ready'|'race'|'result'|'over'
const stages:Stage[]=['plan','build','ready','race','result','over']
const seats=[0,1,2,3],prizes=[5,3,2,1]
// Room to line up, and to get off the line.
const pit=.4,room=.05,post=.27
const planning=15,settle=1.8,late=8
export type Spot={kind:number,at:T.Vector3,yaw:number,ok:boolean,why:string}

function gate(color:number,post=color){
  const b=blocks(),root=new T.Group()
  for(const s of [-1,1]){
    b.box(0x232b38,s*.27,.012,0,.07,.024,.07)
    b.box(post,s*.27,.19,0,.022,.36,.022)
  }
  for(let r=0;r<2;r++)for(let i=0;i<10;i++)b.box((i+r)%2?0x16131f:color,-.243+.054*i,.345+.035*r,0,.054,.035,.014)
  root.add(b.bake())
  // The line on the floor.
  for(let r=0;r<2;r++)for(let i=0;i<10;i++)b.box((i+r)%2?0x16131f:color,-.243+.054*i,.003,-.014+.028*r,.054,.004,.028)
  root.add(b.bake())
  return root
}

// Build a track, then race it. The start and the finish are drawn by lot once
// and stay for the whole game. Before every race each player adds one
// obstacle, so the way between them gets worse and worse.
// Bots take a detour of so many steps of 10 cm around a bumper. Room for a
// ride next to one, from its middle.
const stubborn=25,past=.34
export class Rally {
  slots=Array.from({length:20},()=>new Slot())
  start=gate(0x37c978)
  finish=gate(0xffffff,0xffcb45)
  // On the way, so that the track fills the room.
  via=gate(0x3fa7ff)
  pieces:T.Object3D[]=[this.start,this.finish,this.via,...this.slots.map(s=>s.o)]
  // Shows where a piece would go, on this phone only.
  local=new T.Group()
  stage:Stage='plan'
  heat=1
  heats=5
  until=0
  cards:number[]=[]
  taken=0
  built=0
  racing=0
  picks=[0,1,2,3]
  turns=[0,0,0,0]
  // 1 for the winner of this race, 0 for who is still on the way.
  places=[0,0,0,0]
  // Who went through the gate on the way.
  passed=0
  // Seconds the winner took, and the fastest race so far.
  time=0
  best=0
  notice=''
  nav=new Nav()
  private detour=new Nav()
  private away=new Map<string,number>()
  private began=0
  // The way from the start to the finish, for bots.
  route:T.Vector3[]=[]
  // How wide each gate is, as a share of its model.
  widths=[1,1,1]
  // How far cannons shoot and fans blow before they meet the real room.
  private reach=this.slots.map(()=>Infinity)
  private looked=0
  // Pieces that stand there from the start, without a round of building.
  auto=0
  private spent=0
  private step=0
  private nextTry=0
  private queue:number[]=[]
  private ghosts=new Map<number,Toy>()
  private halo=new T.Mesh(new T.RingGeometry(.92,1,32).rotateX(-Math.PI/2),new T.MeshBasicMaterial({transparent:true,opacity:.9,side:T.DoubleSide,depthWrite:false}))
  // One of each obstacle, to prepare for drawing.
  samples(){return obstacles.map((_,i)=>obstacle(i))}
  constructor(){this.local.add(this.halo);this.halo.visible=false}
  reset(heats=5){
    this.nav.rest=this.detour.rest=.6
    this.tight=false
    this.avoid=[]
    this.stage='plan'
    this.heat=1
    this.heats=heats
    this.until=this.taken=this.built=this.racing=this.spent=this.step=this.nextTry=this.passed=this.time=this.best=0
    this.cards=[]
    this.route=[]
    this.queue=[]
    this.places.fill(0);this.turns.fill(0)
    this.notice=''
    for(const o of this.pieces)o.visible=false
    this.widths.fill(1)
    this.fit()
    this.reach.fill(Infinity)
    this.hide()
  }
  private get ends(){return [this.start,this.via,this.finish]}
  private fit(){this.ends.forEach((o,i)=>o.scale.setX(this.widths[i]))}
  private half(o:T.Object3D){return post*o.scale.x}
  hide(){for(const o of this.local.children)o.visible=false}
  placed=false
  private closest=9
  private tight=false
  private failed=0
  private closerAt=0
  get over(){return this.stage==='over'}
  // Before the race it is not too late for another track.
  get waits(){return this.stage==='build' || this.stage==='ready'}
  // The gates in order.
  private get gates(){return this.ends.filter(o=>o.visible).map(o=>o.position)}
  // Along the nearest leg of the track, the way pieces face at first.
  heading(p:Point){
    const g=this.gates
    let best=Infinity,yaw=0
    for(let i=1;i<g.length;i++){
      const a=g[i-1],b=g[i],x=b.x-a.x,z=b.z-a.z,t=T.MathUtils.clamp(((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1),0,1)
      const d=Math.hypot(a.x+t*x-p.x,a.z+t*z-p.z)
      if(d<best){best=d;yaw=Math.atan2(-x,-z)}
    }
    return yaw
  }
  // Where this player has to go next.
  goal(id:number){return this.via.visible && !(this.passed&(1<<id))?this.via:this.finish}
  // Spots to go around: x, z, the radius squared and what it is worth.
  private avoid:number[]=[]
  private shun=(x:number,z:number)=>{
    const a=this.avoid
    for(let i=0;i<a.length;i+=4)if((x-a[i])*(x-a[i])+(z-a[i+1])*(z-a[i+1])<a[i+2])return a[i+3]
    return 0
  }
  // The track changes only while people build.
  // A gate stands somewhere else now.
  moved(o:T.Object3D){
    if(o===this.finish)this.nav.begin(o.position)
    if(o===this.via)this.detour.begin(o.position)
    this.replan()
  }
  private replan(){
    this.avoid=this.slots.flatMap(({o})=>o.visible && [ramp,bumper,booster,gun].includes(kindOf(o))?[o.position.x,o.position.z,(obstacles[kindOf(o)].reach+.1)**2,kindOf(o)===bumper?stubborn:4]:[])
    this.nav.again();this.detour.again()
  }
  // The next stretch of the way there, for bots.
  toward(id:number,p:T.Vector3,out:T.Vector3){return (this.goal(id)===this.via?this.detour:this.nav).toward(p,out,3)}
  solids(out:Solid[]){
    for(const {o} of this.slots){
      const s=o.visible && solidOf(o)
      if(s)out.push(s)
    }
  }
  // Two by two behind the line.
  grid(id:number){
    const {position:p,rotation}=this.start,s=Math.sin(rotation.y),c=Math.cos(rotation.y)
    const u=id%2?.12:-.12,v=.12+(id>1?.24:0)
    return {at:new T.Vector3(p.x+c*u+s*v,p.y,p.z-s*u+c*v),yaw:rotation.y}
  }
  // Look along one piece after the other, since the scan keeps changing.
  survey(site:Site){
    const i=this.looked=(this.looked+1)%this.slots.length,{o}=this.slots[i],span=o.visible?spanOf(kindOf(o)):0
    this.reach[i]=span?site.free(o.position,o.rotation.y,span,.075):Infinity
  }
  private span(i:number){return Math.min(this.reach[i],spanOf(kindOf(this.slots[i].o)))}
  // Draw the lots. The way must exist, so both come from what a search over
  // the scanned floor reached, and lie far apart for this room.
  private draw(now:number,dt:number,base:T.Vector3,site:Site){
    const need='Walk around · Laying out the track'
    if(now<this.nextTry)return need
    const {nav}=this
    if(!this.step){
      const p=site.floor(base.x,base.y,base.z,.15,.3)
      if(!p){this.nextTry=now+.4;return need}
      nav.begin(p)
      this.step=1
    }
    const search=this.step===4?this.detour:nav
    if(!search.update(dt,site.map,()=>0))return this.step>1?'Laying out the track':need
    // The more often it didn't work out, the less it takes. A short track on
    // rough ground is better than none.
    const flat=site.level(room),spare=Math.min(3,this.failed>>1)
    const level=(p:Point,r:number)=>[[r,0],[-r,0],[0,r],[0,-r],[.7*r,.7*r],[-.7*r,.7*r],[.7*r,-.7*r],[-.7*r,-.7*r]].filter(([x,z])=>{
      const q=site.floor(p.x+x,p.y,p.z+z,.12,.12)
      return !q || Math.abs(q.y-p.y)>=flat
    }).length<=spare
    const draw=(from:{at:T.Vector3,steps:number}[],r:number,like=(_:T.Vector3)=>true)=>{
      const list=[...from]
      for(let i=0;i<60 && list.length;i++){
        const [q]=list.splice(Math.floor(Math.random()*list.length),1)
        const p=site.floor(q.at.x,q.at.y,q.at.z,.12,.12)
        if(p && level(p,r) && like(p))return p
      }
    }
    let spots=search.reached()
    // Rather not where only a long detour leads.
    const plain=spots.filter(s=>!site.far(s.at))
    if(plain.length>120)spots=plain
    if(this.tight){
      const far=spots.map(s=>Math.hypot(s.at.x-base.x,s.at.z-base.z)),half=[...far].sort((a,b)=>a-b)[far.length>>1]
      const near=spots.filter((_,i)=>far[i]<=half)
      // A small room needs all of it.
      if(near.length>120)spots=near
    }
    const key=(p:Point)=>Math.round(p.x*10)+','+Math.round(p.z*10),again=()=>{this.tight=false;this.step=0;this.failed++;this.nextTry=now+.1;return need}
    if(this.step===1){
      // Room for the whole grid if there is some.
      const p=draw(spots,.45)??draw(spots,.27)
      if(!p)return again()
      this.start.position.copy(p)
      nav.begin(p)
      this.step=2
      return need
    }
    if(this.step===3){
      // A gate off the straight line, where the way through it is long.
      const both=spots.flatMap(s=>{const a=this.away.get(key(s.at));return a===undefined?[]:[{at:s.at,steps:a+s.steps,least:Math.min(a,s.steps)}]})
      const direct=Math.min(...both.map(s=>s.steps)),apart=both.filter(s=>s.least>7),long=Math.max(...apart.map(s=>s.steps))
      const fit=apart.filter(s=>s.steps>.75*long && s.steps>1.2*direct),a=this.start.position,b=this.finish.position
      // Best behind something real, so that the way leads around it.
      const p=long>1.25*direct?draw(fit,.2,p=>site.hidden(a,p) || site.hidden(p,b))??draw(fit,.2):undefined
      this.route=nav.route(this.start.position)
      if(this.route.length<3)return again()
      if(!p){this.ready(site);return}
      this.via.position.copy(p)
      this.via.visible=true
      this.detour.begin(p)
      this.step=4
      return 'Laying out the track'
    }
    if(this.step===4){
      this.route=[...this.detour.route(this.start.position),...nav.route(this.via.position)]
      this.ready(site)
      return
    }
    const far=Math.max(...spots.map(s=>s.steps))
    const away=spots.filter(s=>s.steps>.6*far),from=this.start.position
    const p=far>=Math.max(6,13-this.failed)?draw(away,.2,p=>site.hidden(from,p))??draw(away,.2):undefined
    if(!p)return again()
    this.away=new Map(spots.map(s=>[key(s.at),s.steps]))
    this.finish.position.copy(p)
    nav.begin(p)
    this.step=3
    return 'Laying out the track'
  }
  // Turn the gates to face the way, and begin.
  redraw(now:number){
    // Closer to where people are this time. That floor is surely there.
    this.tight=true
    this.stage='plan'
    this.placed=false
    this.step=0
    this.nextTry=now
    this.best=0
    this.queue=[]
    for(const o of [...this.ends,...this.slots.map(s=>s.o)])o.visible=false
    this.notice='A new track!'
  }
  private ready(site:Site){
    const w=this.route
    const face=(o:T.Object3D)=>{
      const p=o.position
      let k=0
      for(let i=1;i<w.length;i++)if(w[i].distanceToSquared(p)<w[k].distanceToSquared(p))k=i
      const a=w[Math.max(0,k-(o===this.start?0:4))],b=w[Math.min(w.length-1,k+(o===this.finish?0:4))]
      if(a && b && a!==b)o.rotation.y=Math.atan2(a.x-b.x,a.z-b.z)
    }
    for(const [i,o] of this.ends.entries()){
      face(o)
      if(o!==this.via || o.visible)this.widths[i]=this.spread(site,o)
    }
    this.fit()
    this.start.visible=this.finish.visible=this.placed=true
    this.failed=0
    this.nav.rest=this.detour.rest=2.5
    this.away.clear()
  }
  // In a passage a gate spans it from side to side, elsewhere it keeps clear
  // of what stands next to it. Returns the width.
  private spread(site:Site,o:T.Object3D){
    const p=o.position,yaw=o.rotation.y,look=2*post,at=[.05,.2,.36],edge=.03
    const left=site.room(p,yaw+Math.PI/2,look,at)-edge,right=site.room(p,yaw-Math.PI/2,look,at)-edge
    let shift=0,half=post
    if(left+right<2*look*.85){shift=(right-left)/2;half=(left+right)/2}
    else if(left<post)shift=post-left
    else if(right<post)shift=right-post
    // Local +X is to the right of the way.
    const x=p.x+shift*Math.cos(yaw),z=p.z-shift*Math.sin(yaw),q=site.floor(x,p.y,z,.12,.12)
    if(q)p.copy(q)
    return T.MathUtils.clamp(half/post,.7,1.7)
  }
  private deal(now:number,players:number){
    this.stage='build'
    this.until=now+planning
    this.taken=this.built=this.racing=this.passed=this.time=0
    this.places.fill(0)
    const deck=obstacles.map((_,i)=>i).filter(i=>i!==wrecker || this.slots.filter(s=>s.o.visible).length>2)
    this.cards=Array.from({length:Math.min(6,players+2)},()=>deck.splice(Math.floor(Math.random()*deck.length),1)[0])
    this.picks=seats.map(i=>i%this.cards.length)
    this.turns.fill(0)
  }
  // The same track without anyone building. Pieces belong to nobody.
  private furnish(now:number,site:Site){
    const deck=obstacles.map((_,i)=>i).filter(i=>i!==wrecker)
    for(let n=0,tries=0;n<this.auto && tries<120;tries++){
      const p=this.route[Math.floor(this.route.length*(.12+.76*Math.random()))]
      if(!p)break
      this.stage='build'
      this.built=0
      this.cards=[deck[Math.floor(Math.random()*deck.length)]]
      this.taken=0
      this.picks[0]=0
      this.turns[0]=Math.floor(Math.random()*2)*4
      if(this.place(0,new T.Vector3(p.x+(Math.random()-.5)*.3,p.y,p.z+(Math.random()-.5)*.3),site))n++
    }
    this.stage='build'
    this.until=now
    this.cards=[]
  }
  // Choose one of the cards still on the table.
  pick(id:number,i:number){
    if(this.stage==='build' && i<this.cards.length && !(this.taken&(1<<i)) && !this.done(id))this.picks[id]=i
  }
  rotate(id:number){this.turns[id]=(this.turns[id]+1)%8}
  done(id:number){return !!(this.built&(1<<id))}
  skip(id:number){if(this.stage==='build')this.built|=1<<id}
  // What would happen at this spot.
  offer(id:number,aim:T.Vector3|undefined,site?:Site):Spot|undefined{
    if(this.stage!=='build' || this.done(id) || !aim)return
    const kind=this.cards[this.picks[id]]
    if(kind===undefined)return
    // Somewhere close by is good enough, unless it is about what is there.
    let first:Spot|undefined
    const near=kind===wrecker?undefined:this.spots[id].find(aim,Math.min(.16,obstacles[kind].reach),q=>{
      const s=this.fits(id,kind,q,site)
      first??=s
      return s.ok?s:undefined
    })
    return near??first??this.fits(id,kind,aim,site)
  }
  private spots=seats.map(()=>new Steady())
  private hint=new Preview()
  private fits(id:number,kind:number,aim:T.Vector3,site?:Site):Spot{
    // A cannon looks at who comes toward it, a fan blows across.
    const at=aim.clone(),yaw=this.heading(aim)+this.turns[id]*Math.PI/4+(kind===gun?Math.PI:kind===fan?Math.PI/2:0),{reach}=obstacles[kind]
    const no=(why:string)=>({kind,at,yaw,ok:false,why})
    if(site){
      const p=site.floor(at.x,at.y,at.z,.06,.06)
      if(!p)return no('Aim at the floor')
      at.copy(p)
      const s=Math.min(.12,reach*.6)
      if(kind!==wrecker && [[s,0],[-s,0],[0,s],[0,-s]].some(([x,z])=>{
        const q=site.floor(at.x+x,at.y,at.z+z,.12,.12)
        return !q || Math.abs(q.y-at.y)>room
      }))return no('Needs level ground')
      const n=needs(kind)
      if(n && (n.round?[0,1,2,3,4,5,6,7]:[2,6]).some(i=>site.room(at,yaw+i*Math.PI/4,n.r,n.at)<n.r))return no('Needs more room')
      // It throws back whoever comes, so there has to be a way past.
      const way=this.heading(aim)
      if(kind===bumper && [-1,1].every(s=>{
        const a=way+s*Math.PI/2
        return site.free(at,a,past,.075)<past || !site.floor(at.x-past*Math.sin(a),at.y,at.z-past*Math.cos(a),.12,.12)
      }))return no('Leave a way past it')
    }
    const flat=(p:Point)=>Math.hypot(p.x-at.x,p.z-at.z)
    if(kind===wrecker)return this.slots.some(s=>s.o.visible && flat(s.o.position)<clears)?{kind,at,yaw,ok:true,why:''}:no('Aim at the obstacles')
    if(flat(this.start.position)<pit+reach*.6)return no('Too close to the start')
    if(flat(this.finish.position)<this.half(this.finish)+reach)return no('Too close to the finish')
    if(this.via.visible && flat(this.via.position)<this.half(this.via)+reach)return no('Too close to the gate')
    if(this.slots.some(s=>s.o.visible && Math.abs(s.o.position.y-at.y)<.2 && flat(s.o.position)<.65*(reach+obstacles[kindOf(s.o)].reach)))return no('Something is in the way')
    return {kind,at,yaw,ok:true,why:''}
  }
  place(id:number,aim:T.Vector3|undefined,site?:Site){
    const spot=this.offer(id,aim,site)
    if(!spot?.ok)return false
    const card=this.picks[id]
    this.taken|=1<<card
    this.built|=1<<id
    // Whoever wanted the same one takes another.
    for(const i of seats)if(i!==id && this.picks[i]===card){
      const next=this.cards.findIndex((_,k)=>!(this.taken&(1<<k)))
      if(next>=0)this.picks[i]=next
    }
    if(spot.kind===wrecker){
      for(const {o} of this.slots)if(o.visible && Math.hypot(o.position.x-spot.at.x,o.position.z-spot.at.z)<clears)o.visible=false
      this.replan()
      return true
    }
    // With the pool used up the oldest piece makes room.
    this.queue=this.queue.filter(i=>this.slots[i].o.visible)
    const free=this.slots.findIndex(s=>!s.o.visible),i=free<0?this.queue.shift()!:free,{o}=this.slots[i]
    this.queue.push(i)
    o.position.copy(spot.at)
    o.rotation.set(0,spot.yaw,0)
    o.userData.variant=spot.kind
    this.slots[i].owner=id
    this.reach[i]=site?site.free(spot.at,spot.yaw,spanOf(spot.kind)||.1,.075):Infinity
    this.slots[i].dress()
    o.visible=true
    this.replan()
    return true
  }
  // Returns what is missing before the game can begin.
  update(now:number,dt:number,arena:Arena,base:T.Vector3,site:Site):string|undefined{
    const {players}=arena
    if(this.stage==='plan'){
      if(!this.placed)return this.draw(now,dt,base,site)
      if(this.auto){this.furnish(now,site);return}
      this.deal(now,players.length)
      return
    }
    this.survey(site)
    // Bots follow the ways this search finds. They go around what stops them
    // and run straight into everything else, as people do.
    if(!this.over){
      // Nobody else needs them, and they cost more than the rest of the game.
      if(arena.bots){
        this.nav.update(dt,site.map,this.shun)
        if(this.via.visible)this.detour.update(dt,site.map,this.shun)
      }
    }
    if(this.stage==='build'){
      if(players.every(p=>this.done(p.id)) || now>=this.until){
        this.stage='ready'
        this.until=now+settle
        this.spent=0
        this.racing=players.reduce((n,p)=>n|1<<p.id,0)
        arena.revive()
      }
    }else if(this.stage==='ready'){
      if(now>=this.until){
        this.stage='race'
        this.began=now
        // Time for the slowest ride to take the long way round.
        this.until=now+20+Math.max(10,this.route.length*.1/.22)
      }
    }else if(this.stage==='race'){
      const racers=players.filter(p=>this.racing&(1<<p.id))
      for(const p of racers)this.follow(p,now,arena,racers.length)
      // As long as someone gets closer there is hope. If not, the track itself
      // must be wrong, as when a gate stands behind a wall.
      const left=racers.filter(p=>!this.places[p.id])
      const d=Math.min(18,...left.map(p=>this.goal(p.id).position.distanceTo(p.position)+(this.passed&(1<<p.id)?0:9)))
      if(now-this.began<.1 || d<this.closest-.12){this.closest=d;this.closerAt=now}
      const hopeless=!this.places.some(Boolean) && now-this.closerAt>12
      // Once all the people are there, nobody wants to watch the bots.
      if(left.length<racers.length && left.every(p=>arena.bots&(1<<p.id)))this.until=Math.min(this.until,now+2)
      if(racers.every(p=>this.places[p.id]) || now>=this.until || hopeless){this.stage='result';this.until=now+2}
    }else if(this.stage==='result' && now>=this.until){
      if(this.heat>=this.heats)this.stage='over'
      else{
        this.heat++
        // Nobody got there: another track for everyone.
        if(!this.auto && !this.places.some(Boolean))this.redraw(now)
        else this.deal(now,players.length)
      }
    }
  }
  // Below the banner, or close enough to have gone through between frames.
  private under(o:T.Object3D,p:Point){
    const {u,v}=seen(o,p)
    return Math.abs(u)<this.half(o)+.02 && Math.abs(v)<.18
  }
  private follow(p:Racer,now:number,arena:Arena,racers:number){
    if(this.places[p.id] || aloft(p.motion))return
    const q=p.position,goal=this.goal(p.id),f=goal.position
    if(!arena.stunned(p.id) && Math.abs(q.y-f.y)<.35 && this.under(goal,q)){
      if(goal===this.via){this.passed|=1<<p.id;return}
      const place=1+Math.max(...this.places)
      this.places[p.id]=place
      // The last one home gets a consolation point, unless alone.
      // Alone the clock decides, by how long the way is.
      const prize=racers===1 && this.auto?(pace=>pace>.42?5:pace>.28?3:1)(this.route.length*.1/(now-this.began)):racers>1 && place===racers?1:prizes[place-1]
      arena.scores[p.id]+=prize
      this.notice=arena.name(p.id)+(arena.practice && !p.id?' finish ':' finishes ')+['1st','2nd','3rd','4th'][place-1]+' · +'+prize
      if(place===1){
        this.until=Math.min(this.until,now+late)
        this.time=now-this.began
        this.best=this.best?Math.min(this.best,this.time):this.time
      }
      return
    }
    for(const [i,{o,owner}] of this.slots.entries()){
      if(!o.visible || this.spent&(1<<i) || !strikes(o,q,now,undefined,this.span(i)) || !arena.crash(p.id))continue
      if(kindOf(o)===mine)this.spent|=1<<i
      const name=obstacles[kindOf(o)].name.toLowerCase(),own=owner===p.id
      // Building something mean pays off.
      if(this.auto){this.notice=arena.name(p.id)+' hit '+(/^[aei]/.test(name)?'an ':'a ')+name;return}
      if(!own && arena.joined&(1<<owner))arena.scores[owner]++
      this.notice=arena.name(p.id)+' hit '+(own?arena.practice && !p.id?'your own ':'their own ':arena.practice && !owner?'your ':arena.name(owner)+'’s ')+name
      return
    }
  }
  // What the floor does to a ride here. The phone that drives it asks.
  feel(p:Point,body=.07){
    let grip=1,drag=0
    let launch=false
    let push:{yaw:number,force:number}|undefined,bounce:T.Vector3|undefined
    for(const [i,{o}] of this.slots.entries()){
      if(!o.visible)continue
      const kind=kindOf(o)
      if(kind<ice || kind===wrecker || Math.abs(p.y-o.position.y)>.07)continue
      const {u,v}=seen(o,p),d=Math.hypot(u,v)
      if(kind===ice && d<.24)grip=.06
      else if(kind===mud && d<.22)drag=5
      else if(kind===booster && Math.abs(u)<.13 && Math.abs(v)<.15)push={yaw:o.rotation.y,force:7}
      else if(kind===spring && Math.max(Math.abs(u),Math.abs(v))<.11)launch=true
      else if(kind===fan && Math.abs(u)<wide && v<.02 && v>-this.span(i))push={yaw:o.rotation.y,force:4.5*(1+.8*v/gust)}
      else if(kind===bumper && d<.08+body)bounce=o.position
    }
    return {grip,drag,push,bounce,launch}
  }
  // Where a mine went off, for its bang.
  blown(){return this.slots.flatMap(({o},i)=>this.spent&(1<<i)?[{i,at:o.position}]:[])}
  // The piece in hand, under the reticle.
  preview(id:number,aim:T.Vector3|undefined,site:Site,now:number){
    const spot=this.offer(id,aim,site)
    this.hide()
    if(!spot)return
    let g=this.ghosts.get(spot.kind)
    if(!g){this.ghosts.set(spot.kind,g=obstacle(spot.kind));this.local.add(g)}
    g.visible=true
    g.rotation.y=spot.yaw
    const span=spanOf(spot.kind)
    animate(spot.kind,g,now,false,span && site.free(spot.at,spot.yaw,span,.075))
    this.halo.visible=true
    this.hint.show(spot.at,spot.kind===wrecker?clears:obstacles[spot.kind].reach+.03,spot.ok,g,this.halo)
    return spot
  }
  animate(now:number){
    for(const [i,s] of this.slots.entries())if(s.o.visible)animate(kindOf(s.o),s.dress(),now,!!(this.spent&(1<<i)),this.span(i))
  }
  snapshot(now:number){
    const pack=(list:number[],bits:number)=>list.reduce((n,v,i)=>n|v<<bits*i,0),cards=seats.concat(4,5).map(i=>1+(this.cards[i]??-1))
    return [stages.indexOf(this.stage)+8*this.heat,Math.max(0,Math.min(32767,Math.round((this.until-now)*10))),
      pack(cards.slice(0,3),4),pack(cards.slice(3),4),this.taken|this.built<<6|this.racing<<10,pack(this.places,3),
      this.spent&1023,this.spent>>10,pack(this.picks,3),pack(this.turns,3),this.heats,this.passed,
      ...[0,7,14].map(i=>pack(this.slots.slice(i,i+7).map(s=>s.owner),2)),Math.min(32767,Math.round(this.time*10)),Math.min(32767,Math.round(this.best*10)),
      pack(this.widths.map(w=>Math.round(w*10)),5)]
  }
  present(now:number,d:Int16Array){
    const list=(v:number,bits:number,n:number)=>Array.from({length:n},(_,i)=>(v>>bits*i)&((1<<bits)-1))
    this.stage=stages[d[0]&7]??'plan'
    this.heat=Math.max(1,d[0]>>3)
    const until=now+d[1]/10
    if(Math.abs(until-this.until)>.15)this.until=until
    this.cards=[...list(d[2],4,3),...list(d[3],4,3)].map(v=>v-1).filter(v=>v>=0 && v<obstacles.length)
    this.taken=d[4]&63;this.built=(d[4]>>6)&15;this.racing=(d[4]>>10)&15
    this.places=list(d[5],3,4)
    this.spent=(d[6]&1023)|(d[7]&1023)<<10
    this.picks=list(d[8],3,4);this.turns=list(d[9],3,4)
    this.heats=d[10]||5
    this.passed=d[11]&15
    this.slots.forEach((s,i)=>{s.owner=(d[12+Math.floor(i/7)]>>2*(i%7))&3})
    this.time=d[15]/10;this.best=d[16]/10
    this.widths=list(d[17],5,3).map(v=>v?v/10:1)
    this.fit()
    this.placed=this.stage!=='plan'
  }
}
