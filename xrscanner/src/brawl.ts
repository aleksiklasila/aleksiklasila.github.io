import * as T from 'three'
import {Ground} from './ground.ts'
import type {Point} from './alignment.ts'
import {arenas,deck,Scene} from './arenas.ts'
import type {Arena as Fighters,Racer} from './arena.ts'
import {aloft} from './derby.ts'
import type {Site} from './site.ts'
import type {Solid} from './solids.ts'

export type Bout='setup'|'ready'|'play'|'result'|'over'
const bouts:Bout[]=['setup','ready','play','result','over']
const seats=[0,1,2,3],prizes=[5,3,2,1]
// How long whoever comes back hangs in the air.
const falling=.5
const settle=1.8,showing=2,longest=80
// Alone the clock decides: seconds for 1, 3 and 5 points.
const marks=[12,26,45]
const catches=3,within=.36,tough=4
const arm=.27,carried=.27
// A blow that hits the ride of whoever it is for. The number goes up with
// each one, so every phone knows which it has felt already.
export type Shove={serial:number,x:number,z:number,up:number}
const speeds=.2,lifts=.8

// Rumble: short fights on platforms that fall apart, sink or fight back.
// Punch, grab and throw. Last one standing wins the round.
export class Brawl {
  stage:Bout='setup'
  no=1
  total=5
  level=0
  seed=0
  until=0
  began=0
  center=new T.Vector3()
  R=.5
  playing=0
  out=0
  places=[0,0,0,0]
  // Who carries each player, or -1.
  holder=[-1,-1,-1,-1]
  shoves:Shove[]=seats.map(()=>({serial:0,x:0,z:0,up:0}))
  // Punches so far, for the arms.
  jabs=[0,0,0,0]
  // Hits taken. The fourth one knocks out for a moment.
  hurt=[0,0,0,0]
  // How often each player can still catch the edge.
  saves=[0,0,0,0]
  earned=0
  notice=''
  placed=false
  local=new T.Group()
  scene=new Scene()
  private ahead=new Scene()
  private aheadAt=-1
  private order:number[]=[]
  private free=[0,0,0,0]
  private safe=[0,0,0,0]
  // On the way back up from below.
  private leap=[0,0,0,0]
  // Picked up while out cold: flies farther and can't catch the edge.
  private limp=[false,false,false,false]
  private hurtAt=[0,0,0,0]
  private nextJab=[0,0,0,0]
  private nextGrab=[0,0,0,0]
  // Who last laid hands on each player, and when.
  private by=seats.map(()=>({id:-1,at:-9}))
  private clock=0
  private nextTry=0
  private waited=0
  private need='Walk around · Setting up the arena'
  private ground?:T.Vector3
  private boxes:T.InstancedMesh
  private balls:T.InstancedMesh
  private pool:T.Mesh<T.CircleGeometry,T.ShaderMaterial>
  private stand=new T.Group()
  private matrix=new T.Matrix4()
  private turn=new T.Quaternion()
  private spot=new T.Vector3()
  private scale=new T.Vector3()
  private color=new T.Color()
  constructor(){
    const paint=new T.MeshLambertMaterial({flatShading:true})
    this.boxes=new T.InstancedMesh(new T.BoxGeometry(1,1,1),paint,170)
    this.balls=new T.InstancedMesh(new T.IcosahedronGeometry(1,2),paint,48)
    for(const m of [this.boxes,this.balls]){m.frustumCulled=false;m.setColorAt(0,this.color.setHex(0xffffff));m.count=0}
    this.pool=new T.Mesh(new T.CircleGeometry(1,56).rotateX(-Math.PI/2),new T.ShaderMaterial({transparent:true,
      uniforms:{time:{value:0},hot:{value:0},wide:{value:1}},vertexShader:`varying vec2 p;uniform float wide;
void main(){p=position.xz*wide;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`uniform float time,hot,wide;varying vec2 p;
float hash(vec2 v){return fract(sin(dot(v,vec2(41.3,289.1)))*43758.5);}
float noise(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 q=p*7.+vec2(sin(time*.31),cos(time*.27))*.7;
  float a=noise(q+noise(q*1.7-time*.35)*1.6),b=noise(p*19.-time*.5),rim=length(p)/wide;
  vec3 lava=mix(mix(vec3(1.,.24,.02),vec3(1.,.86,.25),smoothstep(.45,.12,a)),vec3(.2,.04,.03),smoothstep(.42,.62,a*.75+b*.25)*.85);
  vec3 water=mix(vec3(.02,.2,.42),vec3(.1,.55,.75),a)+.5*smoothstep(.6,.72,a*.6+b*.4);
  vec3 dirt=vec3(.09,.1,.13)*(1.+.25*b);
  gl_FragColor=vec4(hot>1.5?lava:hot>.5?water:dirt,(hot>.5?.93:.62)*smoothstep(1.,.93,rim));
  #include <colorspace_fragment>
}`}))
    this.stand.add(this.boxes,this.balls)
    this.local.add(this.pool,this.stand)
    this.reset()
  }
  reset(total=5){
    this.stage='setup'
    this.no=1
    this.total=total
    this.until=this.began=this.playing=this.used=this.out=this.nextTry=this.waited=this.earned=0
    this.placed=false
    this.order=[]
    this.ground=undefined
    this.notice=''
    this.places.fill(0);this.holder.fill(-1);this.hurt.fill(0)
    this.local.visible=false
    this.aheadAt=-1
  }
  get arena(){return arenas[this.level]}
  get over(){return this.stage==='over'}
  get live(){return this.stage==='play'}
  // The platforms are all there is, so nothing bridges a gap there.
  get exact(){return this.placed && (this.stage==='ready' || this.stage==='play' || this.stage==='result')}
  has(id:number){return !!(this.playing&(1<<id))}
  fights(id:number){return this.has(id) && !(this.out&(1<<id))}
  // Whoever is out and hits someone with a bomb drops back in, once a bout.
  // Until entering is over they hang above their spot.
  used=0
  private watching=0
  private entering=[0,0,0,0]
  private door=[0,0,0,0]
  private returned=-1
  private fresh=false
  private kept=0
  enters(id:number,now:number){return this.live && this.fights(id) && now<this.entering[id]}
  private comeback(id:number,now:number){
    if(!this.live || !this.ghost(id) || this.used&(1<<id))return
    this.used|=1<<id
    // Those who went out later move back one.
    for(const i of seats)if(!this.fights(i) && i!==id && this.places[i]<this.places[id])this.places[i]++
    this.places[id]=0
    this.out&=~(1<<id)
    this.land(id,now)
    this.hurt[id]=0
    this.saves[id]=1
    this.by[id]={id:-1,at:-9}
    this.returned=id
    this.fresh=false
  }
  private land(id:number,now:number){
    // The spot with solid ground now and in a moment, farthest from trouble.
    const here=this.now(now),{ahead}=this
    let best=-Infinity
    this.aheadAt=now
    ahead.at(this.level,this.R,this.time(now)+1,this.seed)
    for(let k=0;k<8;k++){
      const {x,z}=this.entrance(k),top=ahead.top(x,z)
      let n=(here.top(x,z)===undefined?-4:0)+(top===undefined?-4:top)
      for(let i=0;i<ahead.threats;i++)n-=Math.max(0,.3-ahead.near(ahead.dangers[i],x,z))
      if(n>best){best=n;this.door[id]=k}
    }
    this.entering[id]=now+falling
    // A guest hears about it a moment later.
    this.leap[id]=now+1.6
    this.safe[id]=now+1.8
    this.holder[id]=-1
  }
  // Whoever comes along in the middle of it drops in as well. That is their
  // way back in used up.
  private enter(id:number,now:number){
    this.playing|=1<<id;this.out|=1<<id;this.used&=~(1<<id)
    this.places[id]=this.left+1
    this.comeback(id,now)
    this.fresh=true
    this.nextJab[id]=this.nextGrab[id]=this.free[id]=0;this.limp[id]=false
  }
  private entrance(k:number){const a=k*Math.PI/4;return {x:.5*this.R*Math.sin(a),z:.5*this.R*Math.cos(a)}}
  entry(id:number,now:number){
    const {x,z}=this.entrance(this.door[id]),at=new T.Vector3(this.center.x+x,this.center.y+(this.now(now).top(x,z)??deck),this.center.z+z)
    return {at,yaw:Math.atan2(x,z)}
  }
  ghost(id:number){return this.has(id) && !this.fights(id) && this.placed && this.stage!=='ready'}
  carries(id:number){return this.holder.indexOf(id)}
  get left(){return seats.filter(i=>this.fights(i)).length}
  private time(now:number){return this.stage==='ready' || this.stage==='setup'?0:Math.max(0,now-this.began)}
  // The arena as it is now. Everything asks for the same moment in a frame.
  now(now:number){
    const s=this.scene,t=this.time(now)
    if(s.t!==t || s.level!==this.level || s.R!==this.R || s.seed!==this.seed || !s.count)s.at(this.level,this.R,t,this.seed)
    return s
  }
  solids(now:number,out:Solid[]){
    if(!this.exact)return
    const s=this.now(now),c=this.center
    for(let i=0;i<s.count;i++){
      const b=s.blocks[i]
      if(b.solid && b.y+b.h>s.sea)out.push({x:c.x+b.x,y:c.y+b.y,z:c.z+b.z,yaw:b.yaw,w:b.w/2,d:b.d/2,h:b.h,thin:true})
    }
  }
  // Below the platforms whoever fell off drives on the real floor.
  above(y:number){return y>this.center.y+deck*.5}
  // How the ground there moves and how well feet hold.
  feel(p:Point,now:number):{grip:number,flow?:{x:number,z:number}}|undefined{
    if(this.stage!=='play' || !this.above(p.y))return
    return {grip:this.arena.grip??1,flow:this.arena.flow?.(this.now(now),p.x-this.center.x,p.z-this.center.z)}
  }
  // Where a player starts, facing the middle.
  grid(id:number){
    const s=this.now(this.began),[u,v]=(this.arena.spots??[[-.55,-.55],[.55,-.55],[.55,.55],[-.55,.55]])[id]
    const x=u*this.R,z=v*this.R,at=new T.Vector3(this.center.x+x,this.center.y+(s.top(x,z)??deck),this.center.z+z)
    return {at,yaw:Math.atan2(at.x-this.center.x,at.z-this.center.z)}
  }
  // The rounds -----------------------------------------------------------
  private next(fighters:Fighters){
    if(!this.order.length){
      // Every arena once before any comes back.
      this.order=arenas.map((_,i)=>i).sort(()=>Math.random()-.5)
      if(this.order.at(-1)===this.level && arenas.length>1)this.order.unshift(this.order.pop()!)
    }
    this.level=this.order.pop()!
    this.seed=Math.floor(Math.random()*30000)
    this.playing=fighters.players.reduce((n,p)=>n|1<<p.id,0)
    this.out=this.used=this.watching=0
    this.entering.fill(0)
    this.places.fill(0);this.holder.fill(-1);this.hurt.fill(0);this.free.fill(0);this.safe.fill(0);this.leap.fill(0);this.limp.fill(false)
    this.nextJab.fill(0);this.nextGrab.fill(0);this.saves.fill(catches)
    for(const b of this.by){b.id=-1;b.at=-9}
  }
  // A clear spot for all of it. It need not be flat, only free.
  private tries=0
  private place(base:T.Vector3,site:Site){
    if(this.clock<this.nextTry)return
    this.nextTry=this.clock+.15
    const {map}=site,reach=map instanceof Ground && map.reach?.ready && map.reach.size>.5?map.reach:undefined
    const from=this.ground??(reach && this.tries++%2?reach.heart:base),p=site.floor(from.x,from.y,from.z,.15,1.2)
    if(!p){this.ground=undefined;return}
    let best:{p:T.Vector3,r:number}|undefined
    for(let i=0;i<20;i++){
      const a=i*2.4,d=i?.2+.05*i:0,q=site.floor(p.x+d*Math.sin(a),p.y,p.z+d*Math.cos(a),.15,.15)
      if(!q || !site.open(q))continue
      let r=Infinity
      for(let k=0;k<8;k++)r=Math.min(r,site.room(q,k*Math.PI/4,.85,[.06,.22,.42]))
      if(!best || r>best.r+.03)best={p:q,r}
      if(best.r>.78)break
    }
    // Rather a small one, or one with a table leg in it, than none at all.
    const least=this.waited>2?0:.46
    if(!best || best.r<least){this.need='Needs a clear spot about a metre wide';this.ground=undefined;return}
    this.center.copy(best.p)
    this.R=Math.round(100*T.MathUtils.clamp(best.r-.1,.38,.58))/100
    this.ground=best.p.clone()
    this.placed=true
  }
  update(now:number,dt:number,fighters:Fighters,base:T.Vector3,site:Site):string|undefined{
    this.clock+=dt
    const {players}=fighters
    if(this.stage==='setup'){
      this.waited+=dt
      if(!this.placed)this.place(base,site)
      if(!this.placed)return this.need
      this.waited=0
      this.next(fighters)
      this.stage='ready'
      this.began=this.until=now+settle
      fighters.revive()
      return
    }
    if(this.stage==='ready'){
      if(now>=this.until){this.stage='play';this.began=now;this.until=now+longest}
      return
    }
    if(this.stage==='play'){
      const {bots}=fighters
      for(const p of players){
        const {x,y,z}=p.position,c=this.center
        if(!this.has(p.id))this.enter(p.id,now)
        // Back in the seat a bot has kept warm, but not on the stage.
        else if(this.fights(p.id) && this.kept&~bots&(1<<p.id) && (!this.above(y) || Math.hypot(x-c.x,z-c.z)>this.R))this.land(p.id,now)
      }
      this.kept=bots
      this.fight(now,fighters)
      const first=seats.filter(i=>this.has(i)).length
      // Nobody wants to watch the bots for long. A chance to get back in is
      // worth a few more seconds.
      const people=seats.filter(i=>this.has(i) && !(fighters.bots&(1<<i)))
      if(!people.some(i=>this.fights(i)) && people.length){
        const wait=people.some(i=>!(this.used&(1<<i)))?12:4
        this.watching||=now
        this.until=Math.min(this.until,Math.max(now,this.watching+wait))
      }else if(this.watching){this.watching=0;this.until=this.began+longest}
      if(this.left<=(first>1?1:0) || now>=this.until)this.finish(now,fighters)
      return
    }
    if(this.stage==='result' && now>=this.until){
      if(this.no>=this.total)this.stage='over'
      else{this.no++;this.stage='setup';this.placed=false;this.nextTry=0}
    }
  }
  private fight(now:number,fighters:Fighters){
    const s=this.now(now),{players}=fighters,c=this.center,you=(i:number)=>fighters.practice && !i
    for(const i of seats)if(this.fights(i) && !players.some(p=>p.id===i)){this.places[i]=this.left;this.out|=1<<i;this.drop(i)}
    if(this.returned>=0){this.notice=you(this.returned)?this.fresh?'Welcome! Go':'You are back in!':fighters.name(this.returned)+(this.fresh?' drops in':' is back in!');this.returned=-1}
    for(const p of players){
      if(!this.fights(p.id))continue
      const held=this.holder[p.id]
      if(held>=0){
        if(!this.fights(held) || !players.some(q=>q.id===held) || fighters.stunned(held) || aloft(p.motion))this.release(p.id)
        else if(now>this.free[p.id]){
          // Wriggled out, and the other one stumbles.
          this.release(p.id)
          const q=players.find(q=>q.id===held)!,a=(q.yaw??0)+Math.PI
          this.shove(p.id,-Math.sin(a),-Math.cos(a),.8,1.6,now)
          this.shove(held,Math.sin(a),Math.cos(a),.6,0,now)
          this.nextGrab[held]=now+1.2
        }else continue
      }
      if(this.hurt[p.id] && now-this.hurtAt[p.id]>5)this.hurt[p.id]=0
      if(aloft(p.motion))continue
      const x=p.position.x-c.x,y=p.position.y-c.y,z=p.position.z-c.z,far=Math.hypot(x,z)
      if(now-this.began>.4 && (y<s.sink || far>2.1*this.R && !p.motion?.airborne)){
        // Fell close by? Then up again, unless out cold.
        if(now<this.leap[p.id])continue
        const edge=this.saves[p.id]>0 && !fighters.stunned(p.id) && !(this.limp[p.id] && now-this.by[p.id].at<1.2) && y>-.2?this.ledge(s,x,z):undefined
        if(edge){
          this.saves[p.id]--
          this.shove(p.id,edge.x,edge.z,T.MathUtils.clamp((edge.d+.12)/.32,.6,1.6),2.4,now)
          this.safe[p.id]=now+1.5
          this.leap[p.id]=now+.5
        }else this.lose(p.id,now,fighters,you(p.id))
        continue
      }
      if(now<this.safe[p.id])continue
      for(let i=0;i<s.threats;i++){
        const d=s.dangers[i]
        if(y>d.top || y+.2<d.y || s.near(d,x,z)>.055)continue
        let u=d.dx,v=d.dz
        if(!u && !v){u=x-d.x;v=z-d.z;const l=Math.hypot(u,v);if(l<.01){u=Math.sin(i+now);v=Math.cos(i+now)}else{u/=l;v/=l}}
        this.drop(p.id)
        this.shove(p.id,u,v,d.force,d.up,now)
        this.safe[p.id]=now+.7
        break
      }
    }
  }
  // The way to the closest solid ground.
  private ledge(s:Scene,x:number,z:number){
    for(let d=.03;d<within;d+=.03)for(let k=0;k<16;k++){
      const a=k*Math.PI/8,u=Math.sin(a),v=Math.cos(a)
      // Room for both feet.
      if(s.top(x+d*u,z+d*v)!==undefined && s.top(x+(d+.08)*u,z+(d+.08)*v)!==undefined)return {x:u,z:v,d}
    }
  }
  private lose(id:number,now:number,fighters:Fighters,you:boolean){
    this.places[id]=this.left
    this.out|=1<<id
    this.drop(id)
    const {id:by,at}=this.by[id],name=(i:number)=>fighters.practice && !i?'You':fighters.name(i)
    if(by>=0 && by!==id && now-at<5 && this.has(by)){
      fighters.scores[by]++
      this.notice=name(by)+(fighters.practice && !by?' throw ':' throws ')+(you?'you':name(id))+' out · +1'
    }else this.notice=name(id)+(you?' are':' is')+' out'
  }
  private finish(now:number,fighters:Fighters){
    const all=seats.filter(i=>this.has(i)),n=all.length
    for(const i of all)if(this.fights(i))this.places[i]=1
    this.earned=0
    if(n===1){
      const did=now-this.began
      this.earned=[5,3,1][[2,1,0].findIndex(k=>did>=marks[k])]??0
      fighters.scores[all[0]]+=this.earned
    }else for(const i of all)fighters.scores[i]+=this.places[i]===n?1:prizes[this.places[i]-1]
    this.holder.fill(-1)
    this.stage='result'
    this.until=now+showing
  }
  // Hands on ---------------------------------------------------------------
  private shove(id:number,x:number,z:number,force:number,up:number,now:number){
    const s=this.shoves[id]
    s.serial=(s.serial+1)&7
    // As it travels, so that everybody gets the same.
    const a=Math.round(Math.atan2(x,z)*32/Math.PI)*Math.PI/32,f=Math.min(3,Math.round(force/speeds)*speeds)
    s.x=f*Math.sin(a);s.z=f*Math.cos(a);s.up=Math.min(3,Math.round(up/lifts))*lifts
    this.safe[id]=Math.max(this.safe[id],now+.25)
  }
  private release(id:number){this.holder[id]=-1}
  // Whatever this player carries.
  private drop(id:number){const v=this.carries(id);if(v>=0)this.release(v);this.holder[id]=-1}
  private front(id:number,p:Point,yaw:number,fighters:Fighters,reach:number,wide:number){
    let best:Racer|undefined,near=reach
    for(const q of fighters.players){
      if(q.id===id || !this.fights(q.id) || this.holder[q.id]>=0 || Math.abs(q.position.y-p.y)>.16)continue
      const x=q.position.x-p.x,z=q.position.z-p.z,d=Math.hypot(x,z)
      if(d<near && (d<.07 || (-x*Math.sin(yaw)-z*Math.cos(yaw))/d>wide)){near=d;best=q}
    }
    return best
  }
  punch(id:number,p:Point,yaw:number,now:number,fighters:Fighters){
    if(!this.live || !this.fights(id))return
    if(this.holder[id]>=0){this.wriggle(id);return}
    if(this.carries(id)>=0){this.toss(id,yaw,now);return}
    if(fighters.stunned(id) || now<this.nextJab[id])return
    this.nextJab[id]=now+.36
    this.jabs[id]=(this.jabs[id]+1)&7
    const q=this.front(id,p,yaw,fighters,arm,.45)
    if(!q || fighters.stunned(q.id) || fighters.shielded(q.id) || now<this.safe[q.id])return
    const x=q.position.x-p.x,z=q.position.z-p.z,d=Math.hypot(x,z)||1,v=q.id
    // Half where it stands, half where the punch goes.
    let u=.5*x/d-.5*Math.sin(yaw),w=.5*z/d-.5*Math.cos(yaw)
    const l=Math.hypot(u,w)||1
    u/=l;w/=l
    this.drop(v)
    this.by[v]={id,at:now}
    this.hurtAt[v]=now
    if(++this.hurt[v]>=tough && fighters.crash(v)){this.hurt[v]=0;this.shove(v,u,w,.8,1.6,now)}
    else{this.shove(v,u,w,.4,.8,now);this.safe[v]=Math.max(this.safe[v],now+.55)}
  }
  grab(id:number,p:Point,yaw:number,now:number,fighters:Fighters){
    if(!this.live || !this.fights(id))return
    if(this.holder[id]>=0){this.wriggle(id);return}
    if(this.carries(id)>=0){this.toss(id,yaw,now);return}
    if(fighters.stunned(id) || now<this.nextGrab[id])return
    const q=this.front(id,p,yaw,fighters,arm,.2)
    this.nextGrab[id]=now+(q?.35:.5)
    if(!q || now<this.safe[q.id])return
    this.drop(q.id)
    this.holder[q.id]=id
    this.by[q.id]={id,at:now}
    // Whoever is out cold can't wriggle.
    this.free[q.id]=now+(fighters.stunned(q.id)?3.2:1.5)
    this.limp[q.id]=fighters.stunned(q.id)
  }
  private toss(id:number,yaw:number,now:number){
    const v=this.carries(id)
    this.release(v)
    this.by[v]={id,at:now}
    this.shove(v,-Math.sin(yaw),-Math.cos(yaw),this.limp[v]?2.2:1.6,1.6,now)
    this.safe[v]=now+.8
    this.nextGrab[id]=now+.9
    this.jabs[id]=(this.jabs[id]+1)&7
  }
  wriggle(id:number){if(this.holder[id]>=0)this.free[id]-=.3}
  ready(id:number,now:number){return Math.max(0,this.nextGrab[id]-now)}
  // What those who are out drop from above.
  blast(id:number,from:Point,p:Point,by:number,now:number){
    if(!this.live || !this.fights(id) || now<this.safe[id])return
    const x=p.x-from.x,z=p.z-from.z,d=Math.hypot(x,z)
    this.drop(id)
    this.shove(id,d>.01?x/d:1,d>.01?z/d:0,1.5,1.6,now)
    this.safe[id]=now+.7
    this.by[id]={id:by,at:now-3}
    this.comeback(by,now)
  }
  // For bots -----------------------------------------------------------------
  // Somewhere to be in a moment: on solid ground, clear of what comes, and
  // close to someone. Says how good it is, and whether it takes a jump.
  seek(p:Point,now:number,foe:Point|undefined,calm:number,out:T.Vector3){
    if(Math.abs(now-this.aheadAt)>.09){this.aheadAt=now;this.ahead.at(this.level,this.R,this.time(now)+.42,this.seed)}
    const s=this.ahead,here=this.now(now),c=this.center,x=p.x-c.x,z=p.z-c.z,y=p.y-c.y,flow=this.arena.flow?.(here,x,z)
    const score=(u:number,v:number)=>{
      const top=s.top(u,v)
      if(top===undefined)return -9
      let n=-.35*Math.hypot(u,v)
      if(top>y+.05)n+=.4+(this.arena.sea==='lava'?.8*s.t/40:0)
      for(const [a,b] of [[.085,0],[-.085,0],[0,.085],[0,-.085]])if(s.top(u+a,v+b)===undefined)n-=.55*calm
      for(let i=0;i<s.threats;i++)if(s.near(s.dangers[i],u,v)<.1 && s.dangers[i].top>top)n-=1.6*calm
      if(foe)n-=.9*Math.max(0,Math.hypot(u-foe.x+c.x,v-foe.z+c.z)-.17)
      return n
    }
    const dx=(flow?.x??0)*.42,dz=(flow?.z??0)*.42
    let best=score(x+dx,z+dz)+.12,to=0,far=0
    for(let k=0;k<10;k++)for(const r of [.13,.27]){
      const a=k*Math.PI/5,n=score(x+dx*.5+r*Math.sin(a),z+dz*.5+r*Math.cos(a))
      if(n>best){best=n;to=a;far=r}
    }
    out.set(p.x+far*Math.sin(to),p.y,p.z+far*Math.cos(to))
    const u=out.x-c.x,v=out.z-c.z,mid=here.top(x+(u-x)*.5,z+(v-z)*.5),end=s.top(u,v)
    let low=false
    for(let i=0;i<s.threats && !low;i++)low=s.near(s.dangers[i],x,z)<.09 && s.dangers[i].top<y+.09
    return {best,far,jump:far>0 && (mid===undefined || (end??0)>y+.05) || low}
  }
  // How far the edge is in a direction.
  edge(p:Point,yaw:number,now:number){
    const s=this.now(now),x=p.x-this.center.x,z=p.z-this.center.z
    for(let d=.06;d<1.2;d+=.06)if(s.top(x-d*Math.sin(yaw),z-d*Math.cos(yaw))===undefined)return d
    return 1.2
  }
  // Drawing ------------------------------------------------------------------
  draw(now:number){
    const on=this.placed && this.stage!=='over' && this.stage!=='setup'
    this.local.visible=on
    if(!on)return
    const s=this.now(now),{boxes,balls,matrix,turn,spot,scale,color,pool}=this
    this.local.position.copy(this.center)
    // It grows out of the floor.
    const up=this.stage==='ready'?T.MathUtils.smoothstep(now,this.until-settle,this.until-settle+.8):1
    this.stand.scale.set(1,Math.max(.02,up),1)
    this.stand.rotation.set(s.tip.z,0,s.tip.x)
    this.stand.position.set(s.tip.x*deck,0,-s.tip.z*deck)
    const axis=T.Object3D.DEFAULT_UP
    boxes.count=Math.min(s.count,170)
    for(let i=0;i<boxes.count;i++){
      const b=s.blocks[i]
      boxes.setMatrixAt(i,matrix.compose(spot.set(b.x,b.y+b.h/2,b.z),turn.setFromAxisAngle(axis,b.yaw),scale.set(b.w,b.h,b.d)))
      boxes.setColorAt(i,color.setHex(b.color))
    }
    balls.count=Math.min(s.round,48)
    turn.identity()
    for(let i=0;i<balls.count;i++){
      const b=s.balls[i]
      balls.setMatrixAt(i,matrix.compose(spot.set(b.x,b.y,b.z),turn,scale.setScalar(b.r)))
      balls.setColorAt(i,color.setHex(b.color))
    }
    for(const m of [boxes,balls]){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
    const wide=1.62*this.R*Math.max(.05,up),{uniforms:u}=pool.material
    pool.position.y=s.sea
    pool.scale.set(wide,1,wide)
    u.time.value=now;u.wide.value=wide
    u.hot.value=this.arena.sea==='lava'?2:this.arena.sea==='water'?1:0
  }
  // The wire -------------------------------------------------------------------
  snapshot(now:number){
    const {center:c}=this,three=(a:number[],plus=0)=>a.reduce((n,v,i)=>n|(v+plus&7)<<3*i,0)
    const cm=(v:number)=>Math.round(v*100)
    return [bouts.indexOf(this.stage)|this.no<<3|this.level<<7|Number(this.placed)<<12,this.seed,Math.round(Math.max(0,this.until-now)*10),cm(c.x),cm(c.y),cm(c.z),cm(this.R),
      this.playing|this.out<<4|this.used<<8|seats.reduce((n,i)=>n|Number(this.enters(i,now))<<i,0)<<12,three(this.places),Math.round(T.MathUtils.clamp(now-this.began,-300,300)*100),three(this.holder,1),
      ...this.shoves.map(s=>s.serial<<12|Math.round(s.up/lifts)<<10|Math.round(Math.hypot(s.x,s.z)/speeds)<<6|Math.round(Math.atan2(s.x,s.z)*32/Math.PI)&63),
      three(this.jabs),three(this.hurt),this.earned|three(this.door)<<3,...seats.map(i=>Math.round(10*Math.min(3,this.ready(i,now)))).reduce((n,v,i)=>{n[i>>1]|=v<<8*(i&1);return n},[0,0]),three(this.saves)]
  }
  present(now:number,d:ArrayLike<number>){
    const stage=bouts[d[0]&7]??'setup',level=Math.min(arenas.length-1,(d[0]>>7)&31),read=(w:number,i:number)=>(w>>3*i)&7
    this.stage=stage
    this.no=Math.max(1,(d[0]>>3)&15)
    this.level=level
    this.placed=!!(d[0]&4096)
    this.seed=d[1]
    this.until=now+d[2]/10
    this.center.set(d[3]/100,d[4]/100,d[5]/100)
    this.R=T.MathUtils.clamp(d[6]/100,.3,.7)
    this.playing=d[7]&15;this.out=(d[7]>>4)&15;this.used=(d[7]>>8)&15
    const began=now-d[9]/100
    // The clocks differ by a hair from packet to packet.
    if(Math.abs(began-this.began)>.06)this.began=began
    for(const i of seats){
      this.places[i]=Math.min(4,read(d[8],i))
      this.door[i]=read(d[17]>>3,i)
      this.entering[i]=d[7]>>12&(1<<i)?now+.15:0
      this.holder[i]=Math.min(3,read(d[10],i)-1)
      const w=d[11+i],a=(w&63)*Math.PI/32,f=((w>>6)&15)*speeds,s=this.shoves[i]
      s.serial=(w>>12)&7;s.x=f*Math.sin(a);s.z=f*Math.cos(a);s.up=((w>>10)&3)*lifts
      this.jabs[i]=read(d[15],i);this.hurt[i]=read(d[16],i)
      this.nextGrab[i]=now+((d[18+(i>>1)]>>8*(i&1))&255)/10
    }
    this.earned=Math.min(5,d[17]&7)
    for(const i of seats)this.saves[i]=read(d[20],i)
  }
  // How high above whoever carries it a player hangs.
  static carried=carried
}
