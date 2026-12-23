import * as T from 'three'
import type {Arena,Racer} from './arena.ts'
import {Ground} from './ground.ts'
import {blocks,crate,guns,weapon} from './pieces.ts'
import type {Site} from './site.ts'
import {Label} from './status.ts'
import {ramp,rocket,toy,turret,type Toy} from './toys.ts'

export type Scene='setup'|'plane'|'play'|'result'|'over'
const scenes:Scene[]=['setup','plane','play','result','over']
const seats=[0,1,2,3],prizes=[5,3,1,0]
export const knife=5,full=100
// Armor from the start, so the first shots don't decide it.
const padding=50
const showing=3
// How fast a parachute sinks, and how high the plane flies.
export const sink=.42,altitude=1.22
// What a hit takes from a hundred. Guns that hit at once by index, what
// flies by its kind.
const direct=[6,11,16,2.4,3.6,18,0,0,0,0,2.2,0,1.5,9,0]
const flying:Record<string,number>={rocket:26,ball:10,glob:0,bolt:3,shell:15,grenade:22,hole:24}
export const damage=(gun:number)=>direct[gun]??10
// Loot ------------------------------------------------------------------
// The variants 0 to 14 are guns. More on top of that comes down on a
// parachute.
export const medkit=15,plates=16,chuted=24
const tier=[1,2,3,2,2,0,3,2,0,0,3,3,2,3,3]
export const worth=(gun:number)=>tier[gun]??0
const deck:[number,number][]=[[0,4],[1,4],[4,4],[2,1.5],[3,2],[7,2],[6,1],[11,1.5],[10,1],[12,1],[13,1.5],[14,1],[medkit,4],[plates,5]]
const treasure=[6,10,2,13,11,14]
const shine=[0x9fb2c0,0x5fd6ff,0xd78aff,0xffc21f]
// The circle ------------------------------------------------------------
// Share of the first radius, seconds until it closes in and what it costs a
// second to be outside. The edge moves slower than anyone walks.
const phases=[
  {to:.72,wait:26,hurt:4},
  {to:.48,wait:15,hurt:5},
  {to:.29,wait:11,hurt:7},
  {to:.13,wait:8,hurt:10},
  {to:.02,wait:6,hurt:16}
]
export type Kit={guns:number[],ammo:number[],held:number}
const empty=():Kit=>({guns:[-1,-1],ammo:[0,0],held:0})

function chute(color:number,size=1){
  const root=new T.Group(),n=8
  const cloth=new T.SphereGeometry(.2,n*2,5,0,Math.PI*2,0,Math.PI*.42),colors=new Float32Array(cloth.attributes.position.count*3),c=new T.Color()
  for(let i=0;i<cloth.attributes.position.count;i++){
    const a=Math.atan2(cloth.attributes.position.getX(i),cloth.attributes.position.getZ(i))
    c.setHex(Math.floor((a/Math.PI+1)*n/2+.01)%2?0xf7f3ea:color).toArray(colors,3*i)
  }
  cloth.setAttribute('color',new T.BufferAttribute(colors,3))
  const top=new T.Mesh(cloth,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true}))
  top.position.y=.27
  const lines:number[]=[]
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3
    lines.push(0,.13,0,.193*Math.sin(a),.32,.193*Math.cos(a))
  }
  root.add(top,new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(lines,3)),new T.LineBasicMaterial({color:0xe8eef0})))
  root.scale.setScalar(size)
  return root
}
function airplane(){
  const b=blocks(),root=new T.Group(),body=0x4f7f5c,light=0xf4f1e0,dark=0x232b38
  b.box(body,0,0,0,.15,.13,.5)
  b.box(light,0,-.045,0,.152,.03,.502)
  b.box(body,0,.012,-.28,.12,.1,.08)
  b.box(0x8fd3ff,0,.045,-.3,.1,.04,.07)
  b.box(body,0,.07,-.03,.95,.022,.15)
  b.box(0xffc21f,.4,.071,-.03,.12,.024,.152);b.box(0xffc21f,-.4,.071,-.03,.12,.024,.152)
  b.box(body,0,.05,.29,.05,.07,.14)
  b.box(0xffc21f,0,.15,.32,.02,.17,.09)
  b.box(body,0,.08,.32,.36,.018,.09)
  for(const x of [-.24,.24])b.box(dark,x,.045,-.1,.06,.06,.13)
  root.add(b.bake())
  const props=[-.24,.24].map(x=>{
    b.box(light,0,0,0,.17,.014,.006);b.box(light,0,0,0,.014,.17,.006)
    const p=b.bake()
    p.position.set(x,.045,-.172)
    root.add(p)
    return p
  })
  return toy(root,undefined,props)
}
function vest(){
  const b=blocks()
  b.box(0x2f6fb0,0,.05,0,.1,.085,.045)
  b.box(0x5fd6ff,0,.06,.024,.07,.045,.006)
  for(const s of [-1,1])b.box(0x2f6fb0,s*.036,.1,0,.022,.03,.045)
  return b.bake()
}
// Small ones of what they turn into: turret, wall, ramp, rope, trap, grenade.
function tool(n:number){
  const root=new T.Group(),b=blocks()
  if(n<3){
    const o=n===0?turret(0x8fcfff):n===1?rocket():ramp()
    o.visible=true
    if(n===1){o.position.y=.05;o.rotation.x=.5}
    o.scale.setScalar(n===0?.5:n===1?1.5:.42)
    root.add(o)
  }else if(n===3){
    const coil=new T.Mesh(new T.TorusGeometry(.036,.011,6,16),new T.MeshLambertMaterial({color:0xd9a45a}))
    coil.position.y=.055
    b.box(0x9fb2c0,.03,.095,0,.012,.05,.012);b.box(0x9fb2c0,.045,.118,0,.034,.012,.012);b.box(0x9fb2c0,.06,.104,0,.01,.026,.012)
    root.add(coil,b.bake())
  }else if(n===4){
    b.tube(0x232b38,0,.012,0,.055,.024,.05,10);b.tube(0xff4a3d,0,.03,0,.02,.014,.016,8)
    for(let i=0;i<5;i++)b.tube(0xffcb35,.045*Math.sin(i*1.257),.034,.045*Math.cos(i*1.257),.008,.022,.001,5)
    root.add(b.bake())
  }else{
    b.tube(0x4f7f5c,0,.045,0,.034,.06,.028,8);b.tube(0x232b38,0,.082,0,.014,.018,.014,6);b.box(0xffcb35,.022,.082,0,.03,.008,.012)
    root.add(b.bake())
  }
  return root
}
const models=new Map<number,T.Object3D>()
function good(kind:number){
  let m=models.get(kind)
  if(!m){
    const inner=kind===medkit?crate(true):kind===plates?vest():kind>plates?tool(kind-plates-1):weapon(kind)
    if(kind>plates){}
    else if(kind<medkit){inner.scale.setScalar(1.35);inner.position.set(0,.05,.06)}
    else if(kind===medkit)inner.scale.setScalar(.75)
    m=new T.Group()
    m.add(inner)
    models.set(kind,m)
  }
  return m.clone()
}
// Something to pick up, with a ring in the color of its worth.
export class Loot {
  o=toy(new T.Group())
  // Where it comes down.
  floor=0
  private worn=-1
  private ring=new T.Mesh(new T.TorusGeometry(.075,.006,6,24).rotateX(Math.PI/2),new T.MeshBasicMaterial())
  private canopy=chute(0xff6242,.7)
  private item?:T.Object3D
  constructor(){this.ring.position.y=.008;this.o.add(this.ring,this.canopy)}
  get kind(){return Math.min(chuted-2,this.o.userData.variant%chuted)}
  get falling(){return this.o.userData.variant>=chuted}
  dress(now:number,i:number){
    const {kind}=this
    if(kind!==this.worn){
      if(this.item)this.o.remove(this.item)
      this.worn=kind
      this.o.add(this.item=good(kind))
      this.ring.material.color.setHex(kind===medkit?0x35e2ae:kind===plates?0x5fd6ff:kind>plates?0xffd98a:shine[worth(kind)])
    }
    this.canopy.visible=this.falling
    this.ring.visible=!this.falling
    this.item!.rotation.y=now*1.6+i
    this.item!.position.y=kind<medkit || kind>plates?.05+.012*Math.sin(now*3+i):0
  }
}

const samples=440,farthest=5.5
type Circle={x:number,z:number,r:number}
// Everyone jumps off a plane with a knife. Find something better, stay in
// the circle and be the last one standing.
export class Royale {
  stage:Scene='setup'
  no=1
  total=1
  until=0
  began=0
  center=new T.Vector3()
  // The radius at the start, and the way of the plane.
  size=1.5
  angle=0
  playing=0
  out=0
  aboard=0
  gliding=0
  places=[0,0,0,0]
  hp=[full,full,full,full]
  armor=[padding,padding,padding,padding]
  kits=seats.map(empty)
  phase=0
  from:Circle={x:0,z:0,r:9}
  to:Circle={x:0,z:0,r:9}
  // When the circle starts to close in, and when it is done.
  closes=0
  closed=0
  loot=Array.from({length:30},()=>new Loot())
  local=new T.Group()
  notice=''
  private spots:T.Vector3[]=[]
  private nextTry=0
  private clock=0
  private jumped=[0,0,0,0]
  private nextRest=0
  private struck=[0,0,0,0]
  private plane=airplane()
  // The countdown hangs over the next circle.
  private timer=new Label(.1)
  private chutes=[0xffad42,0x55e6ff,0xd78aff,0xff7294].map(c=>chute(c))
  private wall:T.Mesh<T.CylinderGeometry,T.MeshBasicMaterial>
  private next:T.Mesh<T.RingGeometry,T.MeshBasicMaterial>
  private rim:T.Mesh<T.RingGeometry,T.MeshBasicMaterial>
  constructor(){
    const g=new T.CylinderGeometry(1,1,1,56,1,true).translate(0,.5,0),shade=new Float32Array(g.attributes.position.count*4)
    // Fades out toward the top.
    for(let i=0;i<g.attributes.position.count;i++)shade.set([.36,.68,1,g.attributes.position.getY(i)>.5?0:.62],4*i)
    g.setAttribute('color',new T.BufferAttribute(shade,4))
    this.wall=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false}))
    const flat=(color:number,opacity:number)=>new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide})
    this.next=new T.Mesh(new T.RingGeometry(.975,1,64).rotateX(-Math.PI/2),flat(0xffffff,.8))
    this.rim=new T.Mesh(new T.RingGeometry(.985,1,64).rotateX(-Math.PI/2),flat(0x7cc0ff,.95))
    this.wall.frustumCulled=false
    this.local.add(this.plane,...this.chutes,this.wall,this.next,this.rim,this.timer.o)
    this.reset()
  }
  reset(total=1){
    this.no=1
    this.spots=[]
    this.failed=0
    this.total=total
    this.notice=''
    this.clock=this.nextTry=0
    this.again()
  }
  // The next round, with everything back in the plane.
  private again(){
    this.stage='setup'
    this.haste=1
    this.until=this.playing=this.out=this.aboard=this.gliding=this.phase=this.began=0
    this.places.fill(0);this.hp.fill(full);this.armor.fill(padding);this.struck.fill(0)
    this.kits=seats.map(empty)
    if(this.spots.length)this.former=this.spots
    else this.former=[]
    this.spots=[]
    this.looked=0
    for(const l of this.loot)l.o.visible=false
    this.local.visible=false
  }
  get over(){return this.stage==='over'}
  get live(){return this.stage==='play' || this.stage==='plane'}
  has(mask:number,id:number){return !!(mask&(1<<id))}
  alive(id:number){return this.has(this.playing,id) && !this.has(this.out,id)}
  // Can hit and be hit.
  fights(id:number){return this.live && this.alive(id) && !this.has(this.aboard,id)}
  ghost(id:number){return this.stage!=='setup' && this.has(this.out,id)}
  get left(){return seats.filter(i=>this.alive(i)).length}
  gun(id:number){const k=this.kits[id];return k.guns[k.held]<0?knife:k.guns[k.held]}
  ammo(id:number){const k=this.kits[id];return k.guns[k.held]<0?1:k.ammo[k.held]}
  other(id:number){return this.kits[id].guns[1-this.kits[id].held]}
  spend(id:number){
    const k=this.kits[id],i=k.held
    if(k.guns[i]<0)return
    if(--k.ammo[i]<=0){k.guns[i]=-1;k.ammo[i]=0;if(k.guns[1-i]>=0)k.held=1-i}
  }
  swap(id:number){const k=this.kits[id];if(k.guns[1-k.held]>=0 || k.guns[k.held]>=0)k.held=1-k.held}
  // Picks it up if it is of any use.
  private take(id:number,kind:number){
    if(kind===medkit){
      if(this.hp[id]>=full)return
      this.hp[id]=Math.min(full,this.hp[id]+50)
      return 'First aid · +50'
    }
    if(kind===plates){
      if(this.armor[id]>=full)return
      this.armor[id]=Math.min(full,this.armor[id]+50)
      return 'Armor · +50'
    }
    const k=this.kits[id],same=k.guns.indexOf(kind)
    if(same>=0){
      if(k.ammo[same]>=2*guns[kind].ammo)return
      k.ammo[same]=Math.min(127,k.ammo[same]+guns[kind].ammo)
      return guns[kind].name+' · more ammo'
    }
    let i=k.guns.indexOf(-1)
    if(i<0){
      i=worth(k.guns[0])<=worth(k.guns[1])?0:1
      if(worth(kind)<=worth(k.guns[i]))return
    }
    k.guns[i]=kind
    k.ammo[i]=guns[kind].ammo
    // Straight into the hand if it beats what is there.
    if(k.guns[k.held]<0 || worth(kind)>worth(k.guns[k.held]))k.held=i
    return guns[kind].name
  }
  wants(id:number,kind:number){
    const k=this.kits[id]
    return kind===medkit?this.hp[id]<70:kind===plates?this.armor[id]<full:!k.guns.includes(kind) && (k.guns.includes(-1) || Math.min(...k.guns.map(worth))<worth(kind))
  }
  private lay(p:T.Vector3,kind:number,from?:number){
    const l=this.loot.find(l=>!l.o.visible) ?? this.loot[Math.floor(Math.random()*this.loot.length)]
    l.o.position.copy(p)
    l.floor=p.y
    if(from!==undefined)l.o.position.y=from
    l.o.userData.variant=kind+(from===undefined?0:chuted)
    l.o.visible=true
    return l
  }
  private draw1(){
    let r=Math.random()*deck.reduce((n,[,w])=>n+w,0)
    return (deck.find(([,w])=>(r-=w)<=0)??deck[0])[0]
  }
  // Look for ground all around, on the floor and on furniture, as far as the
  // room has been scanned. A part of it each frame.
  private seen:T.Vector3[]=[]
  private looked=0
  private span=farthest
  private origin=new T.Vector3()
  // Where the last round was, and how often nothing was found since.
  private former:T.Vector3[]=[]
  private failed=0
  // Around the players or around where the most room is, by turns. Before
  // anybody has to wait, the last round's place is good enough.
  private survey(base:T.Vector3,site:Site){
    const {map}=site,reach=map instanceof Ground?map.reach:undefined
    if(this.failed%2 && reach?.ready && reach.size>1)base=reach.heart
    const need=this.look(base,site)
    if(!need){this.failed=0;return}
    if(this.looked)return need
    if(++this.failed<2 || this.former.length<6)return need
    const good=this.former.filter(p=>site.open(p))
    this.settle(good.length<6?this.former:good,this.center.y)
    this.failed=0
  }
  private look(base:T.Vector3,site:Site){
    if(!this.looked){
      const floor=site.floor(base.x,base.y,base.z,.15,1.2)
      if(!floor)return 'Walk around · Mapping the drop zone'
      this.origin.copy(floor)
      this.seen=[]
    }
    const {origin:o,seen}=this
    for(let k=0;k<40 && this.looked<samples;k++){
      const i=this.looked++,a=i*2.39996,d=this.span*Math.sqrt((i+.5)/samples)
      const p=site.floor(o.x+d*Math.sin(a),o.y,o.z+d*Math.cos(a),1.05,1.35)
      // Room to stand, not the edge of a shelf.
      if(p && site.open(p) && [[.07,0],[-.07,0],[0,.07],[0,-.07]].every(([x,z])=>site.floor(p.x+x,p.y,p.z+z,.05,.05)))seen.push(p)
    }
    if(this.looked<samples)return 'Looking around'
    this.looked=0
    if(seen.length<12){
      // Most of them fell outside of a small room. Look closer by next time.
      this.span=this.span>1?.6*this.span:farthest
      return 'Walk around · Mapping the drop zone'
    }
    this.settle(seen,o.y)
  }
  private settle(seen:T.Vector3[],y:number){
    // The middle of what is known, and a circle around most of it.
    const c=seen.reduce((s,p)=>s.add(p),new T.Vector3()).divideScalar(seen.length)
    const far=seen.map(p=>Math.hypot(p.x-c.x,p.z-c.z)).sort((a,b)=>a-b)
    this.center.set(c.x,y,c.z)
    this.size=Math.max(.7,far[Math.floor(far.length*.95)]+.15)
    this.spots=seen.filter(p=>Math.hypot(p.x-c.x,p.z-c.z)<this.size)
  }
  private scatter(){
    const free=[...this.spots].sort(()=>Math.random()-.5),used:T.Vector3[]=[]
    const n=Math.min(this.loot.length-5,Math.max(8,Math.round(4+2*this.size*this.size)))
    for(const p of free){
      if(used.length>=n)break
      if(used.some(q=>q.distanceTo(p)<.32))continue
      // A gun for everybody comes first.
      this.lay(p,used.length<6?[0,1,4,1,4,plates][used.length]:this.draw1())
      used.push(p)
    }
  }
  private circle(now:number,first:boolean,site?:Site){
    // The scan has learned since the start, and some of it was behind walls.
    if(site){const good=this.spots.filter(p=>site.open(p));if(good.length>=6)this.spots=good}
    const phase=phases[this.phase]
    if(first)this.from={x:this.center.x,z:this.center.z,r:this.size*1.12}
    else this.from={...this.to}
    const r=this.size*phase.to
    let to={x:this.from.x,z:this.from.z,r}
    // Anywhere inside the old one, around ground that exists.
    const inside=this.spots.filter(p=>Math.hypot(p.x-this.from.x,p.z-this.from.z)<=this.from.r-r)
    if(inside.length){const p=inside[Math.floor(Math.random()*inside.length)];to={x:p.x,z:p.z,r}}
    this.to=to
    this.closes=now+phase.wait
    this.closed=this.closes+Math.max(7,(this.from.r-r)/.22)
  }
  // The circle as it is now.
  zone(now:number):Circle{
    const t=T.MathUtils.clamp((now-this.closes)/Math.max(.01,this.closed-this.closes),0,1),{from:a,to:b}=this
    return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,r:a.r+(b.r-a.r)*t}
  }
  // Positive outside.
  outside(p:{x:number,z:number},c:Circle){return Math.hypot(p.x-c.x,p.z-c.z)-c.r}
  // The plane, and the seat below it. Only over the area.
  private get crossing(){return T.MathUtils.clamp(3+2*this.size,5.5,13)}
  // A way over as much of the room as possible, and at the end as well,
  // where whoever is still aboard has to get off.
  private aim(){
    let best=0,top=-1
    for(let k=0,a=Math.random()*Math.PI*2;k<16;k++,a+=Math.PI/8){
      const over=(s:number)=>{const x=this.center.x-Math.sin(a)*s,z=this.center.z-Math.cos(a)*s;return this.spots.some(p=>Math.hypot(p.x-x,p.z-z)<.3)}
      let n=0
      for(let i=-6;i<=6;i++)if(over(i/6*this.size*.85))n++
      for(let i=0;i<4;i++)if(over(this.size*.85-.09*i))n+=2
      if(n>top){top=n;best=a}
    }
    return best
  }
  private way(now:number){
    const t=T.MathUtils.clamp(1-(this.until-now)/this.crossing,-.2,1.3)
    return (2*t-1)*(this.size+.15)
  }
  seat(id:number,now:number,out=new T.Vector3()){
    const s=T.MathUtils.clamp(this.way(now),-this.size*.85,this.size*.85)-.09*id
    return out.set(this.center.x-Math.sin(this.angle)*s,this.center.y+altitude,this.center.z-Math.cos(this.angle)*s)
  }
  jump(id:number,now:number,site?:Site){
    if(this.stage!=='plane' && this.stage!=='play' || !this.has(this.aboard,id))return false
    const p=this.seat(id,now)
    // Not into a wall, or behind one.
    const floor=site?.floor(p.x,p.y,p.z,.05,altitude+.6)
    if(site && (!floor || !site.open(floor)))return false
    this.aboard&=~(1<<id)
    this.gliding|=1<<id
    this.jumped[id]=now
    return true
  }
  slowed(id:number,now:number){return this.struck[id]>now}
  chill(id:number,now:number){this.struck[id]=now+1.2}
  // Returns whether that was the end.
  hurt(id:number,by:number,amount:number,arena:Arena,how='',through=false){
    if(!this.fights(id) || amount<=0 || this.has(arena.blind,id))return false
    // Ghosts only tease.
    if(by>=0 && this.ghost(by))amount*=.4
    else amount*=this.haste
    if(!through){
      const held=Math.min(this.armor[id],amount*.75)
      this.armor[id]-=held
      amount-=held
    }
    this.hp[id]-=amount
    if(this.hp[id]>0)return false
    const you=arena.practice,who=arena.name(id),mine=you && !id
    if(by>=0 && by!==id)arena.scores[by]++
    const cause=by>=0 && by!==id?arena.name(by)+' took out '+(mine?'you':who):who+(mine?' are out':' is out')+(how?' · '+how:'')
    this.notice=cause
    this.hp[id]=0
    this.places[id]=this.left
    this.out|=1<<id
    this.gliding&=~(1<<id)
    this.fallen.push(id)
    return true
  }
  strike(id:number,by:number,kind:string,arena:Arena){return this.hurt(id,by,flying[kind]??0,arena)}
  // What someone leaves behind.
  private spill(p:T.Vector3,id:number,site:Site){
    const items=[...this.kits[id].guns.filter(g=>g>=0),medkit]
    items.forEach((kind,i)=>{
      const a=i*2.1+id,q=site.floor(p.x+.13*Math.sin(a),p.y,p.z+.13*Math.cos(a),.1,1.4)
      if(q)this.lay(q,kind)
    })
    this.kits[id]=empty()
  }
  private fallen:number[]=[]
  // Returns what is missing.
  update(now:number,dt:number,arena:Arena,base:T.Vector3,site:Site):string|undefined{
    this.clock+=dt
    const {players}=arena
    if(this.stage==='setup'){
      if(this.clock<this.nextTry)return this.need
      const need=this.survey(base,site)
      if(need){
        if(!this.looked)this.nextTry=this.clock+.5
        return this.need=need
      }
      this.playing=this.aboard=players.reduce((n,p)=>n|1<<p.id,0)
      this.angle=this.aim()
      this.stage='plane'
      this.until=now+this.crossing+1.2
      this.scatter()
      this.circle(this.until,true)
      arena.revive()
      return
    }
    if(this.stage==='over')return
    if(this.stage==='result'){
      if(now<this.until)return
      if(this.no>=this.total)this.stage='over'
      else{this.no++;this.again()}
      return
    }
    for(const i of seats)if(this.alive(i) && !players.some(p=>p.id===i)){
      // Whoever leaves the room is out.
      this.places[i]=this.left
      this.out|=1<<i
      this.aboard&=~(1<<i);this.gliding&=~(1<<i)
    }
    this.board(now,players)
    if(now>=this.until-.5)for(const i of seats)if(this.has(this.aboard,i) && !this.jump(i,now,site) && now>=this.until+2)this.jump(i,now)
    if(this.stage==='plane'){
      // No need to wait for an empty plane.
      if(!this.aboard){
        this.stage='play'
        this.began=now
      }
    }
    for(const p of players){
      const id=p.id
      if(this.has(this.gliding,id) && now-this.jumped[id]>.5 && !p.motion?.airborne)this.gliding&=~(1<<id)
      if(this.fallen.includes(id))this.spill(p.position,id,site)
    }
    this.fallen=[]
    this.supply(now,dt,players,site)
    // Only bots left: they get it over with, so nobody waits for long.
    this.haste=seats.some(i=>this.fights(i) && !(arena.bots&(1<<i)))?1:2.5
    const c=this.zone(now),cost=phases[this.phase].hurt
    if(now>=this.closed && this.phase<phases.length-1){
      this.phase++
      this.circle(now,false,site)
      this.crate()
    }
    if(this.stage==='play')for(const p of players)if(this.fights(p.id) && !this.has(this.gliding,p.id) && !this.has(arena.away|arena.blind,p.id) && this.outside(p.position,c)>0)
      this.hurt(p.id,-1,cost*dt,arena,'outside the circle',true)
    const many=!!(this.playing&(this.playing-1))
    if(this.left<=(many?1:0))this.finish(now,arena,many)
  }
  // Whoever comes along while there is still something to win gets a plane of
  // their own, with supplies.
  private board(now:number,players:Racer[]){
    if(this.stage!=='play' || this.phase>phases.length-3)return
    const late=players.filter(p=>!this.has(this.playing,p.id))
    if(!late.length)return
    for(const {id} of late){
      this.playing|=1<<id;this.aboard|=1<<id;this.out&=~(1<<id)
      this.hp[id]=full;this.armor[id]=padding;this.kits[id]=empty();this.places[id]=0
    }
    this.angle=this.aim()
    this.until=now+this.crossing+1.2
    this.crate()
  }
  private haste=1
  private need='Looking around'
  // Loot on the ground and on its way down.
  private supply(now:number,dt:number,players:Racer[],site:Site){
    for(const l of this.loot){
      const {o}=l
      if(!o.visible)continue
      if(l.falling){
        o.position.y=Math.max(l.floor,o.position.y-dt*.4)
        if(o.position.y<=l.floor)o.userData.variant-=chuted
        else continue
      }
      for(const p of players){
        if(!this.fights(p.id) || Math.abs(p.position.y-o.position.y)>.2 || Math.hypot(p.position.x-o.position.x,p.position.z-o.position.z)>.17)continue
        const got=this.take(p.id,l.kind)
        if(!got)continue
        o.visible=false
        this.got={id:p.id,text:got}
        break
      }
    }
    if(now>=this.nextRest){
      this.nextRest=now+.7
      // The scan may have been corrected below it.
      for(const l of this.loot)if(l.o.visible && !l.falling){const y=site.floor(l.o.position.x,l.o.position.y,l.o.position.z,.1,.12)?.y;if(y!==undefined)l.o.position.y=l.floor=y}
    }
  }
  got?:{id:number,text:string}
  // Something good comes down inside the next circle.
  private crate(){
    const c=this.to,at=this.spots.filter(p=>this.outside(p,{...c,r:Math.max(.3,c.r)})<0)
    const p=at[Math.floor(Math.random()*at.length)]
    if(!p)return
    this.lay(p,treasure[Math.floor(Math.random()*treasure.length)],this.center.y+1.5)
    const q=at.filter(q=>q.distanceTo(p)>.2)[0]
    if(q)this.lay(q,Math.random()<.5?medkit:plates,this.center.y+1.7)
    this.notice='Supplies coming down'
  }
  private finish(now:number,arena:Arena,many:boolean){
    for(const i of seats)if(this.alive(i))this.places[i]=1
    if(many)for(const i of seats)if(this.places[i])arena.scores[i]+=prizes[this.places[i]-1]
    if(!many){const id=seats.find(i=>this.has(this.playing,i))??0;arena.scores[id]+=Math.floor((now-this.began)/10)}
    this.stage='result'
    this.until=now+showing
  }
  // Where a bot should be: into the next circle in time, else to whatever
  // it needs.
  goal(id:number,p:T.Vector3,now:number,out:T.Vector3){
    const c=this.zone(now),n=this.to,away=this.outside(p,{...n,r:n.r*.7})
    if(this.outside(p,c)>-.06 || away>0 && this.closed-now<5+away/.4){
      const d=Math.hypot(p.x-n.x,p.z-n.z)||1
      return out.set(n.x+(p.x-n.x)/d*n.r*.4,p.y,n.z+(p.z-n.z)/d*n.r*.4)
    }
    const high=this.has(this.gliding,id)
    let best:T.Vector3|undefined,least=Infinity
    for(const l of this.loot){
      const q=l.o.position
      if(!l.o.visible || l.falling || !high && Math.abs(q.y-p.y)>=.12 || !this.wants(id,l.kind) || this.outside(q,c)>-.05)continue
      const d=Math.hypot(q.x-p.x,q.z-p.z)/(1+.35*(l.kind===medkit?2:worth(l.kind)))
      if(d<least){least=d;best=q}
    }
    return best && out.copy(best)
  }
  // Runs on every phone.
  animate(now:number){
    this.local.visible=this.stage!=='setup' && this.stage!=='over'
    for(const [i,l] of this.loot.entries())if(l.o.visible)l.dress(now,i)
    if(!this.local.visible)return
    const way=this.way(now),{plane}=this
    plane.visible=this.stage==='plane' || this.stage==='play' && now<this.until+2.5
    if(plane.visible){
      plane.position.set(this.center.x-Math.sin(this.angle)*way,this.center.y+altitude+.24,this.center.z-Math.cos(this.angle)*way)
      plane.rotation.set(0,this.angle,.05*Math.sin(now*1.7),'YXZ')
      for(const p of plane.userData.parts!)p.rotation.z=now*38
    }
    const c=this.zone(now),y=this.center.y+.012,shown=this.stage!=='plane' || now>this.until-this.crossing*.5
    this.wall.visible=this.rim.visible=shown && this.stage!=='result'
    this.wall.position.set(c.x,y-.03,c.z)
    this.wall.scale.set(c.r,.75,c.r)
    this.wall.material.opacity=now>this.closes && now<this.closed?.85+.15*Math.sin(now*9):.75
    this.rim.position.set(c.x,y,c.z)
    this.rim.scale.setScalar(c.r)
    this.next.visible=this.wall.visible && now<this.closed
    this.next.position.set(this.to.x,y,this.to.z)
    this.next.scale.setScalar(this.to.r)
    this.timer.set(this.next.visible && this.stage==='play'?now<this.closes?String(Math.ceil(this.closes-now)):'':'',now<this.closes?'#fff':'#ffcb60')
    this.timer.o.position.set(this.to.x,y+.5,this.to.z)
  }
  draw(now:number,where:(id:number)=>T.Vector3|undefined,faces=seats){
    for(const i of seats){
      const o=this.chutes[faces[i]],p=this.has(this.gliding,i)?where(i):undefined
      o.visible=!!p
      if(!p)continue
      o.position.copy(p)
      o.rotation.set(.08*Math.sin(now*2.1+i),now*.3,.08*Math.sin(now*1.7+2*i))
    }
  }
  snapshot(now:number){
    const cm=(n:number)=>Math.max(-32767,Math.min(32767,Math.round(n*100))),ms=(t:number)=>Math.max(-300,Math.min(32767,Math.round((t-now)*50)))
    return [scenes.indexOf(this.stage)|this.no<<3|this.total<<7|this.phase<<11,ms(this.until),this.playing|this.out<<4,this.aboard|this.gliding<<4,
      this.places.reduce((n,p,i)=>n|p<<3*i,0),cm(this.center.x),cm(this.center.y),cm(this.center.z),cm(this.size),Math.round(this.angle*1000),
      cm(this.from.x),cm(this.from.z),cm(this.from.r),cm(this.to.x),cm(this.to.z),cm(this.to.r),ms(this.closes),ms(this.closed),
      ...seats.flatMap(i=>{const k=this.kits[i];return [k.guns[0]+1|k.guns[1]+1<<4|k.held<<8|Number(this.slowed(i,now))<<9,k.ammo[0]|k.ammo[1]<<7,Math.ceil(this.hp[i])|Math.ceil(this.armor[i])<<7]})]
  }
  present(now:number,d:Int16Array){
    const word=(i:number)=>Math.max(0,d[i])
    this.stage=scenes[word(0)&7]??'setup'
    this.no=(word(0)>>3)&15
    this.total=(word(0)>>7)&15
    this.phase=Math.min(phases.length-1,(word(0)>>11)&7)
    this.until=now+d[1]/50
    this.playing=d[2]&15
    this.out=(d[2]>>4)&15
    this.aboard=d[3]&15
    this.gliding=(d[3]>>4)&15
    this.places=seats.map(i=>(word(4)>>3*i)&7)
    this.center.set(d[5]/100,d[6]/100,d[7]/100)
    this.size=Math.max(.1,d[8]/100)
    this.angle=d[9]/1000
    this.from={x:d[10]/100,z:d[11]/100,r:Math.max(.01,d[12]/100)}
    this.to={x:d[13]/100,z:d[14]/100,r:Math.max(.01,d[15]/100)}
    this.closes=now+d[16]/50
    this.closed=now+d[17]/50
    for(const i of seats){
      const [a,b,c]=[18,19,20].map(k=>word(k+3*i)),gun=(n:number)=>Math.min(guns.length,n&15)-1
      this.kits[i]={guns:[gun(a),gun(a>>4)],ammo:[b&127,(b>>7)&127],held:(a>>8)&1}
      this.struck[i]=(a>>9)&1?now+.5:0
      this.hp[i]=Math.min(full,c&127)
      this.armor[i]=Math.min(full,(c>>7)&127)
    }
  }
}
