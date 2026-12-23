import {aloft} from './derby.ts'
import {Plate} from './status.ts'
import * as T from 'three'
import {project,type Frame} from './alignment.ts'
import {Preview,Steady} from './steady.ts'
import type {Racer} from './arena.ts'
import {Nav} from './nav.ts'
import {Spring} from './spring.ts'
import {anywhere,spawn,surface} from './round.ts'
import {terrain} from './terrain.ts'
import type {World} from './ground.ts'
import type {Solid} from './solids.ts'
import {bolt,creep,creepKinds,crystal,glob,goldBrick,plinth,portal,tower,towerKinds,type Toy} from './toys.ts'

const seats=[0,1,2,3]
export const waves=10,health=20
// What one repair gives back to the crystal.
const mending=4
// Every wave has its own mix, so no single kind of tower stops them all.
type Theme='mixed'|'swarm'|'flyers'|'brutes'
export const theme=(wave:number):Theme=>wave%5===0?'brutes':wave>5 && wave%5===3?'flyers':wave>3 && wave%5===2?'swarm':'mixed'
export const news=(wave:number)=>wave===waves+1?'From here on it never ends':theme(wave)==='brutes'?wave>5?'Brutes are coming':'A brute is coming':
  theme(wave)==='flyers'?'All of them fly':theme(wave)==='swarm'?'A swarm of runners':wave===3?'They can fly now':''
const pools=[7,7,2,6]
const bar=8
const ray=new T.Ray(),a=new T.Vector3(),b=new T.Vector3()
type Shell={o:T.Object3D,mortar:boolean,to:number,from:T.Vector3,at:T.Vector3,start:number,time:number,damage:number}
type Bug={hp:number,full:number,slow:number,rammed:number,dig:number,heading:number,lift:number,legs:Spring}
// A tower past the top level is overcharged for so many seconds.
const hot=3,charged=15
// From here on it is still being built, in so many steps. Whoever stands next
// to it does it in a moment. If nobody comes the bricks fly in by themselves.
export const site=4
const steps=4,byHand=1.1,byAir=2.2,patience=3.5,arm=.42
export type Offer={kind:'build'|'upgrade'|'charge'|'repair'|'full'|'blocked',cost:number,at:T.Vector3,tower?:Toy,why?:string}

// The room is the map. Bugs walk the shortest way over the scanned floor to
// the crystal and go around furniture. Towers can stand on anything, see
// farther from higher up, and need a clear line of sight. Move a real box
// into the way, and the bugs look for another one once the scan has it.
const cheapest=Math.min(...towerKinds.map(t=>t.cost))
export class Siege {
  core=crystal()
  portals=[portal(),portal()]
  towers=towerKinds.map((_,k)=>Array.from({length:5},()=>tower(k)))
  creeps=pools.flatMap((n,k)=>Array.from({length:n},()=>creep(k)))
  gold=[goldBrick(),goldBrick(),goldBrick()]
  shells:Shell[]=Array.from({length:11},(_,i)=>({o:i<3?glob():bolt(),mortar:i<3,to:0,from:new T.Vector3(),at:new T.Vector3(),start:0,time:1,damage:0}))
  pieces=[this.core,...this.portals,...this.towers.flat(),...this.creeps,...this.gold,...this.shells.map(s=>s.o)]
  coded:Toy[]=[this.core,...this.towers.flat(),...this.creeps]
  wave=0
  lives=health
  money=0
  // When the next wave starts, in round time. Zero during a wave.
  nextAt=0
  pick=[0,0,0,0]
  won=false
  kills=0
  left=0
  private bugs:Bug[]=this.creeps.map(()=>({hp:0,full:1,slow:0,rammed:0,dig:0,heading:0,lift:0,legs:new Spring()}))
  private kind=pools.flatMap((n,k)=>Array.from({length:n},()=>k))
  private bars:T.Mesh[]
  private queue:number[]=[]
  private nextBug=0
  private reload=new Map<Toy,number>()
  private dropped=[0,0,0]
  private nav=new Nav()
  private length=0
  private marks=new Set<number>()
  notice=''
  // Shown on one phone only: the plan for a tower, the aim and the route.
  local=new T.Group()
  // What the crystal can still take.
  private plate=new Plate(.3,.028)
  private ghost:Toy[]=towerKinds.map((_,k)=>tower(k))
  private reach=new T.Mesh(new T.RingGeometry(.985,1,64).rotateX(-Math.PI/2),new T.MeshBasicMaterial({transparent:true,opacity:.8,side:T.DoubleSide,depthWrite:false}))
  private mark=new T.Mesh(new T.RingGeometry(.075,.095,4).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xff4f6d,side:T.DoubleSide,depthWrite:false,transparent:true}))
  private dots=new T.InstancedMesh(new T.CircleGeometry(.014,8).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xff9ad0,transparent:true,opacity:.75,depthWrite:false}),160)
  private paths:T.Vector3[][]=[]
  constructor(){
    // Health bars belong to their bugs and need no pieces of their own.
    const shape=new T.BoxGeometry(1,1,1),good=new T.MeshBasicMaterial({color:0x7dff6a})
    this.bars=this.creeps.map((o,i)=>{
      const m=new T.Mesh(shape,good)
      m.position.y=this.kind[i]===3?.29:.16
      m.visible=false
      o.add(m)
      return m
    })
    const see=new T.MeshLambertMaterial({vertexColors:true,transparent:true,opacity:.6})
    for(const g of this.ghost)g.traverse(o=>{if(o instanceof T.Mesh)o.material=see})
    this.dots.frustumCulled=false
    this.dots.count=0
    this.local.add(...this.ghost,this.reach,this.mark,this.dots,this.plate.root)
    this.hide()
  }
  kindOf(i:number){return this.kind[i]}
  hide(){
    for(const o of this.local.children)o.visible=false
  }
  reset(){
    this.wave=this.nextAt=this.kills=this.left=this.nextBug=this.length=0
    this.lives=health
    this.sought=0
    this.money=70
    this.pick.fill(0)
    this.won=false
    this.queue=[]
    this.paths=[]
    this.known=[]
    this.reload.clear()
    this.cools.clear()
    this.jobs.clear()
    this.marks.clear()
    this.notice=''
    for(const o of this.pieces)o.visible=false
    this.hide()
  }
  // After a restart everything stands somewhere else. Pay the towers back,
  // unless they could stay.
  resume(stays=false){
    const lost=Math.max(0,this.wave-1)*30
    if(!stays)this.money=Math.min(999,this.money+60+lost)
    this.wave=Math.max(0,this.wave-Number(!this.nextAt))
    this.nextAt=0
  }
  // Everything stands where it was for the host before. The ways in open again
  // once the bugs know their way around, where they can.
  stand(){
    this.core.userData.variant=this.lives
    this.nav.begin(this.core.position)
    this.known=this.portals.filter(o=>o.visible)
    for(const o of this.known)o.visible=false
  }
  private known:T.Object3D[]=[]
  get placed(){return this.core.visible}
  get over(){return this.lives<=0}
  get running(){return this.placed && !this.nextAt && this.wave>0}
  solids(out:Solid[]=[]){
    for(const o of this.towers.flat())if(o.visible)out.push({x:o.position.x,y:o.position.y,z:o.position.z,yaw:0,...plinth})
    return out
  }
  // On to the next kind there are some left of.
  // Until when an overcharged tower fires twice as fast.
  private cools=new Map<Toy,number>()
  private now=0
  cycle(id:number){
    for(let n=1;n<=towerKinds.length;n++){
      const k=(this.pick[id]+n)%towerKinds.length
      if(this.towers[k].some(o=>!o.visible)){this.pick[id]=k;return}
    }
    this.pick[id]=(this.pick[id]+1)%towerKinds.length
  }
  // Range grows with the height above the crystal, up to double on a shelf.
  range(kind:number,level:number,y:number){
    return towerKinds[kind].range*(1+.12*level)*(1+Math.max(0,Math.min(1,(y-this.core.position.y-.06)*1.1)))
  }
  // What a tap on Build would do at this spot.
  // The map of a guest has another origin. local takes the frame of the round
  // to it.
  offer(id:number,aim:T.Vector3|undefined,map:World|undefined,cell:number,local?:Frame):Offer|undefined{
    if(!aim || !this.placed)return
    const near=this.towers.flat().filter(o=>o.visible).sort((p,q)=>p.position.distanceToSquared(aim)-q.position.distanceToSquared(aim))[0]
    if(near && Math.hypot(near.position.x-aim.x,near.position.z-aim.z)<.13 && Math.abs(aim.y-near.position.y)<.3){
      const level=near.userData.variant,kind=this.towers.findIndex(t=>t.includes(near))
      if(level>=site)return {kind:'full',cost:0,at:near.position,tower:near}
      if(level===2)return {kind:'charge',cost:30+2*this.wave,at:near.position,tower:near}
      if(level>2)return {kind:'full',cost:0,at:near.position,tower:near}
      return {kind:'upgrade',cost:Math.round(towerKinds[kind].cost*(level?1.6:1)),at:near.position,tower:near}
    }
    const kind=this.pick[id],{cost}=towerKinds[kind],c=this.core.position
    const no=(why:string,at=aim):Offer=>({kind:'blocked',cost,at,why})
    if(Math.hypot(aim.x-c.x,aim.z-c.z)<.24 && this.lives<health)return {kind:'repair',cost:20+5*this.wave,at:c}
    if(this.towers[kind].every(o=>o.visible))return no(this.towers.flat().some(o=>!o.visible)?'No '+towerKinds[kind].name+' left':'Aim at a tower to upgrade it')
    // Say what is wrong with the spot itself if there is none next to it.
    let why=''
    const others=this.towers.flat().filter(o=>o.visible)
    const at=this.spots[id].find(aim,2*plinth.w,q=>{
      const floor=this.floor(q,map,cell,local),fault=!floor?'Aim at the top of something':
        Math.hypot(floor.x-c.x,floor.z-c.z)<.24?'Too close to the crystal':
        Math.hypot(floor.x-c.x,floor.z-c.z)>2.6?'Too far from the crystal':
        this.portals.some(p=>p.visible && p.position.distanceTo(floor)<.28)?'Too close to a portal':
        others.some(o=>Math.hypot(o.position.x-floor.x,o.position.z-floor.z)<.16 && Math.abs(o.position.y-floor.y)<.1)?'Too close to a tower':''
      if(!fault)return floor
      why||=fault
    })
    return at?{kind:'build',cost,at}:no(why)
  }
  private spots=seats.map(()=>new Steady())
  private floor(q:T.Vector3,map:World|undefined,cell:number,local?:Frame){
    if(!map)return q.clone()
    const p=local?project(local,q):q,hit=surface(map,cell,p.x,p.y,p.z,.05,.05)
    return hit && q.clone().setY(hit.y-(local?.y??0))
  }
  build(id:number,aim:T.Vector3|undefined,map:World,cell:number){
    const o=this.offer(id,aim,map,cell)
    if(!o || o.kind==='full')return false
    if(o.kind==='blocked'){this.notice=o.why!;return false}
    if(this.money<o.cost){this.notice='Not enough bricks';return false}
    this.money-=o.cost
    if(o.kind==='repair'){this.lives=Math.min(health,this.lives+mending);return true}
    if(o.tower){
      if(++o.tower.userData.variant===hot)this.cools.set(o.tower,this.now+charged)
      return true
    }
    const t=this.towers[this.pick[id]].find(t=>!t.visible)!
    t.position.copy(o.at)
    t.userData.variant=site
    this.jobs.set(t,{done:0,since:this.now})
    t.visible=true
    // The last one of its kind.
    if(this.towers[this.pick[id]].every(t=>t.visible))for(const [i,k] of this.pick.entries())if(k===this.pick[id] && i!==id)this.cycle(i)
    if(this.towers[this.pick[id]].every(t=>t.visible))this.cycle(id)
    return true
  }
  private jobs=new Map<Toy,{done:number,since:number}>()
  private work(now:number,dt:number,players:Racer[]){
    for(const t of this.towers.flat())if(t.visible && t.userData.variant>=site){
      let job=this.jobs.get(t)
      // Whoever takes over sees how far it is.
      if(!job)this.jobs.set(t,job={done:(t.userData.variant-site)/steps,since:now})
      const {x,y,z}=t.position,near=players.some(p=>Math.hypot(p.position.x-x,p.position.z-z)<arm && Math.abs(p.position.y-y)<1.2)
      job.done+=near?dt/byHand:now-job.since>patience?dt/byAir:0
      t.userData.variant=job.done>=1?0:site+Math.floor(job.done*steps)
      if(job.done>=1)this.jobs.delete(t)
    }
  }
  // The closest one of those around a spot that still needs hands.
  unfinished(at:{x:number,z:number}){return this.towers.flat().find(t=>t.visible && t.userData.variant>=site && Math.hypot(t.position.x-at.x,t.position.z-at.z)<.05)}
  choose(id:number,kind:number){if(this.towers[kind]?.some(o=>!o.visible))this.pick[id]=kind}
  early(now:number){
    if(!this.nextAt || this.over || !this.portals[0].visible || this.nextAt-now<1.2)return
    this.money=Math.min(999,this.money+Math.floor(this.nextAt-now))
    this.nextAt=now+.5
  }
  hurt(i:number,damage:number,now:number){
    const bug=this.bugs[i],o=this.creeps[i]
    if(!o.visible)return false
    bug.hp-=damage*(this.marks.has(i)?1.6:1)
    if(bug.hp>0)return false
    o.visible=false
    this.kills++
    this.money=Math.min(999,this.money+creepKinds[this.kind[i]].bounty)
    if(this.kills%6===0 && this.kind[i]!==3){
      const k=this.gold.findIndex(g=>!g.visible)
      if(k>=0){this.gold[k].visible=true;this.gold[k].position.copy(o.position);this.dropped[k]=now}
    }
    return true
  }
  private start(party:number){
    this.wave++
    this.nextAt=0
    const w=this.wave,q:number[]=[]
    const add=(kind:number,n:number)=>{for(let i=0;i<n;i++)q.push(kind)}
    // The later ones get tougher rather than longer.
    const n=Math.min(w,14),kind=theme(w)
    if(kind==='swarm')add(1,8+2*n)
    else if(kind==='flyers'){add(3,4+n);add(0,3)}
    else{
      add(0,5+n)
      if(w>1)add(1,Math.floor(n*1.2))
      if(w>2)add(3,Math.floor(n*.9))
      if(kind==='brutes')add(2,1+Math.min(4,w/5))
      else if(w>6)add(2,2)
    }
    // Mix, but let the big ones come last.
    this.queue=q.filter(k=>k!==2).sort(()=>Math.random()-.5).concat(q.filter(k=>k===2))
    // Towers cost the same all along and three levels are all they have, so
    // sooner or later every fortress falls.
    this.strength=1.22**(w-1)*(1+.35*party)*this.tough
  }
  private strength=1
  // From the rules.
  tough=1
  private sought=0
  private open(now:number){
    // Keep the ways in that still work, so towers next to them stay useful.
    const spots=this.portals.filter(o=>(o.visible || this.known.includes(o)) && this.nav.distance(o.position.x,o.position.z)<Infinity).map(o=>o.position.clone())
    while(spots.length<(this.wave>=3?2:1)){
      const p=this.nav.far(spots)
      if(!p)break
      spots.push(p)
    }
    if(!spots.length)return false
    this.known=[]
    this.portals.forEach((o,i)=>{
      o.visible=!!spots[i]
      if(!spots[i])return
      o.position.copy(spots[i])
      if(this.nav.toward(spots[i],a,4))o.rotation.y=Math.atan2(a.x-o.position.x,a.z-o.position.z)
    })
    this.trace()
    if(!this.nextAt)this.nextAt=now+(this.wave?9:14)
    return true
  }
  // The crystal stands somewhere else now, and the bugs start over from there.
  moved(){
    this.nav.begin(this.core.position)
    for(const o of this.portals)o.visible=false
    this.length=0
  }
  // A wall turned up between this portal and the crystal. The bugs dig another
  // one, and those that are still far out come through it as well.
  shift(o:T.Object3D,now:number){
    o.visible=false
    if(!this.open(now)){o.visible=true;return}
    this.length=this.trace()
    const long=Math.max(...this.paths.map(p=>p.length))
    for(const [i,c] of this.creeps.entries())if(c.visible && this.kind[i]!==3 && !this.bugs[i].dig && !(this.nav.distance(c.position.x,c.position.z)<Infinity && this.nav.route(c.position).length<=long))this.bugs[i].dig=now
    this.notice='The bugs dig a new way in'
  }
  private trace(){
    this.paths=this.portals.filter(o=>o.visible).map(o=>this.nav.route(o.position))
    return this.paths.reduce((n,p)=>n+p.length,0)
  }
  // Returns what is missing, if anything.
  update(now:number,dt:number,players:Racer[],base:T.Vector3,map:World,cell:number){
    if(!this.placed){
      const p=spawn(base,map,cell,false,[])??(++this.sought>1?anywhere(base,map,cell,false,[]):undefined)
      if(!p)return 'Walk around · Finding a place for the crystal'
      this.core.position.copy(p)
      this.core.visible=true
      this.core.userData.variant=health
      this.nav.begin(p)
    }
    const fresh=this.nav.update(dt,map,(x,z)=>{
      for(const kind of this.towers)for(const o of kind)
        if(o.visible && Math.abs(o.position.x-x)<.1 && Math.abs(o.position.z-z)<.1)return 14
      return 0
    })
    if(fresh && this.portals[0].visible){
      const n=this.trace()
      if(this.length && Math.abs(n-this.length)>.25*this.length && this.portals.every(o=>!o.visible || this.nav.distance(o.position.x,o.position.z)<Infinity))this.notice='The bugs found another way'
      this.length=n
    }
    if(!this.portals[0].visible){
      if(!this.nav.complete || !this.open(now))return 'Walk around · The bugs need a way in'
      this.length=this.trace()
    }
    // A break is for building. Without the bricks for it the bugs may come.
    if(this.nextAt && this.wave && this.money<cheapest)this.nextAt=Math.min(this.nextAt,now+3.5)
    if(this.nextAt && now>=this.nextAt)this.start(players.length-1)
    else if(this.running && !this.queue.length && !this.creeps.some(o=>o.visible)){
      if(this.wave>=waves)this.won=true
      this.money=Math.min(999,this.money+14+2*this.wave)
      if(!this.open(now))this.nextAt=now+9
      this.length=this.trace()
      this.notice=this.wave===waves?'The crystal is safe · How long can it hold?':'Wave cleared'
    }
    if(this.queue.length && now>=this.nextBug){
      const kind=this.queue[0],i=this.creeps.findIndex((o,i)=>!o.visible && this.kind[i]===kind)
      if(i<0)this.queue.push(this.queue.shift()!)
      else{
        this.queue.shift()
        const gates=this.portals.filter(o=>o.visible),gate=gates[Math.floor(Math.random()*gates.length)],o=this.creeps[i],bug=this.bugs[i]
        o.position.copy(gate.position)
        o.position.x+=(Math.random()-.5)*.08;o.position.z+=(Math.random()-.5)*.08
        bug.hp=bug.full=creepKinds[kind].hp*this.strength
        bug.slow=bug.rammed=bug.dig=0
        bug.heading=gate.rotation.y
        o.visible=true
      }
      this.nextBug=now+Math.max(.42,1-.05*this.wave)
    }
    this.marks.clear()
    for(const p of players)if(p.motion?.aim){
      const i=this.aimed(p.motion.aim)
      if(i>=0)this.marks.add(i)
    }
    this.walk(now,dt,players)
    this.now=now
    this.work(now,dt,players)
    this.shootAll(now,dt,map,cell)
    for(let i=0;i<this.gold.length;i++){
      const g=this.gold[i]
      if(!g.visible)continue
      if(now-this.dropped[i]>15)g.visible=false
      else if(players.some(p=>!aloft(p.motion) && Math.abs(p.position.y-g.position.y)<.25 && Math.hypot(p.position.x-g.position.x,p.position.z-g.position.z)<.21)){
        g.visible=false
        this.money=Math.min(999,this.money+12)
        this.notice='+12 bricks'
      }
    }
    this.left=this.queue.length+this.creeps.filter(o=>o.visible).length
    this.core.userData.variant=Math.max(0,this.lives)
  }
  // The bug closest to the spot a phone points at.
  private aimed(aim:T.Vector3){
    let best=.22,found=-1
    for(let i=0;i<this.creeps.length;i++){
      const o=this.creeps[i]
      if(!o.visible)continue
      const d=Math.hypot(o.position.x-aim.x,o.position.z-aim.z)
      if(d<best){best=d;found=i}
    }
    return found
  }
  private walk(now:number,dt:number,players:Racer[]){
    const c=this.core.position
    for(let i=0;i<this.creeps.length;i++){
      const o=this.creeps[i],bug=this.bugs[i],kind=this.kind[i]
      if(!o.visible)continue
      if(bug.dig){
        o.position.y-=.2*dt
        o.rotation.y=bug.heading+=9*dt
        if(now>bug.dig+.6){
          const gates=this.portals.filter(o=>o.visible),gate=gates[Math.floor(Math.random()*gates.length)]
          if(gate){o.position.copy(gate.position);bug.heading=gate.rotation.y}
          bug.dig=0
        }
        continue
      }
      const p=o.position,spec=creepKinds[kind],flat=Math.hypot(c.x-p.x,c.z-p.z)
      if(flat<.17){
        this.lives=Math.max(0,this.lives-spec.hurts)
        o.visible=false
        continue
      }
      const speed=spec.speed*(now<bug.slow?.45:1)
      if(kind===3 || flat<.3 || !this.nav.toward(p,a))a.copy(c)
      const want=Math.atan2(a.x-p.x,a.z-p.z),turn=Math.atan2(Math.sin(want-bug.heading),Math.cos(want-bug.heading))
      bug.heading+=T.MathUtils.clamp(turn,-6*dt,6*dt)
      const step=speed*dt*Math.max(.25,Math.cos(turn))
      p.x+=Math.sin(bug.heading)*step;p.z+=Math.cos(bug.heading)*step
      // Flyers clear a table and come down to the crystal.
      const y=kind===3?c.y+Math.min(.62,flat*.7):a.y
      p.y=bug.legs.stand(p.y,y,.7,.7,dt)
      o.rotation.y=bug.heading
      // A pack spreads out instead of walking as one.
      for(let j=0;j<i;j++){
        const q=this.creeps[j].position,x=p.x-q.x,z=p.z-q.z,d=Math.hypot(x,z)
        if(!this.creeps[j].visible || d>.075 || !d)continue
        p.x+=x/d*dt*.09;p.z+=z/d*dt*.09
      }
      if(kind!==3)for(const {position:q,motion} of players){
        if(!motion || aloft(motion) || now<bug.rammed || Math.abs(q.y-p.y)>.2 || Math.hypot(q.x-p.x,q.z-p.z)>.19)continue
        const speed=motion.velocity.length()
        if(speed<.32)continue
        bug.rammed=now+.45
        p.addScaledVector(motion.velocity,.09)
        if(this.hurt(i,motion.boost?4:2,now))break
      }
      if(o.visible)o.userData.variant=Math.max(1,Math.ceil(bar*bug.hp/bug.full))+(now<bug.slow?20:0)
    }
  }
  private shootAll(now:number,dt:number,map:World,cell:number){
    this.now=now
    for(let kind=0;kind<towerKinds.length;kind++)for(const t of this.towers[kind]){
      if(!t.visible || t.userData.variant>=site)continue
      if(t.userData.variant===hot){
        // Whoever takes over only knows that it is.
        if(!this.cools.has(t))this.cools.set(t,now+charged/2)
        if(now>=this.cools.get(t)!){t.userData.variant=2;this.cools.delete(t)}
      }
      const spec=towerKinds[kind],level=Math.min(2,t.userData.variant),haste=t.userData.variant===hot?.5:1,range=this.range(kind,level,t.position.y),head=t.userData.head!
      const power=spec.damage*1.7**level,p=t.position
      const inReach=(i:number)=>this.creeps[i].visible && Math.hypot(this.creeps[i].position.x-p.x,this.creeps[i].position.z-p.z)<range
      if(kind===2){
        head.rotation.y+=dt*1.5
        if(now<(this.reload.get(t)??0))continue
        this.reload.set(t,now+spec.every*haste)
        for(let i=0;i<this.creeps.length;i++)if(inReach(i)){this.bugs[i].slow=now+.8;this.hurt(i,power,now)}
        continue
      }
      // Marked bugs first, then whoever is closest to the crystal.
      let best=-1,value=Infinity
      for(let i=0;i<this.creeps.length;i++){
        if(!inReach(i) || (kind===1 && this.kind[i]===3))continue
        const q=this.creeps[i].position,v=q.distanceTo(this.core.position)-(this.marks.has(i)?10:0)
        if(v>=value || (kind===1 && Math.hypot(q.x-p.x,q.z-p.z)<.24))continue
        best=i;value=v
      }
      if(best<0)continue
      const q=this.creeps[best].position,want=Math.atan2(p.x-q.x,p.z-q.z),turn=Math.atan2(Math.sin(want-head.rotation.y),Math.cos(want-head.rotation.y))
      head.rotation.y+=T.MathUtils.clamp(turn,-9*dt,9*dt)
      if(now<(this.reload.get(t)??0) || Math.abs(turn)>.2)continue
      a.set(p.x,p.y+.14,p.z)
      if(kind===0){
        b.copy(q).y+=this.kind[best]===3?.16:.07
        ray.origin.copy(a)
        ray.direction.subVectors(b,a)
        const d=ray.direction.length()
        ray.direction.divideScalar(d)
        // Clear the tower's own base before looking for obstacles.
        ray.origin.addScaledVector(ray.direction,.1)
        if(terrain(ray,map,cell,Math.max(0,d-.15),0)){this.reload.set(t,now+.12);continue}
      }
      const s=this.shells.find(s=>!s.o.visible && s.mortar===(kind===1))
      if(!s)continue
      this.reload.set(t,now+spec.every*.9**level*haste)
      s.from.copy(a);s.at.copy(q)
      s.to=best
      s.start=now
      s.time=kind===1?.75:Math.max(.08,a.distanceTo(q)/4)
      s.damage=power
      s.o.position.copy(a)
      s.o.visible=true
    }
    for(const s of this.shells)if(s.o.visible){
      const t=Math.min(1,(now-s.start)/s.time),target=this.creeps[s.to]
      // Darts follow their bug. A mortar round lands where it was sent.
      if(!s.mortar && target.visible)s.at.copy(target.position).y+=this.kind[s.to]===3?.16:.07
      s.o.position.lerpVectors(s.from,s.at,t)
      if(s.mortar)s.o.position.y+=2*t*(1-t)
      s.o.rotation.y=Math.atan2(s.at.x-s.from.x,s.at.z-s.from.z)
      if(t<1)continue
      s.o.visible=false
      if(!s.mortar)this.hurt(s.to,s.damage,now)
      else for(let i=0;i<this.creeps.length;i++)
        if(this.kind[i]!==3 && this.creeps[i].visible && this.creeps[i].position.distanceTo(s.at)<.27)this.hurt(i,s.damage,now)
    }
  }
  // Runs on every phone, from the pieces alone.
  animate(now:number){
    const gem=this.core.userData.parts![0]
    gem.rotation.y=now*1.1
    gem.position.y=.17+.012*Math.sin(now*2.2)
    if(this.core.visible){this.plate.root.position.copy(this.core.position).y+=.34;this.plate.set({health:Math.max(0,this.core.userData.variant/health)})}
    else this.plate.hide()
    gem.scale.setScalar(.7+.3*this.core.userData.variant/health)
    for(const o of this.portals)if(o.visible){o.children[2].rotation.z=-now*3;o.children[0].rotation.z=now*.8}
    for(const o of this.gold)if(o.visible){o.rotation.y=now*2.4;o.scale.setScalar(1+.1*Math.sin(now*7))}
    for(const t of this.towers.flat())if(t.visible){
      // It grows out of the floor, brick by brick.
      const n=t.userData.variant-site,want=n<0?1:.16+.2*n+.02*Math.sin(now*38)
      t.scale.y+=(want-t.scale.y)*.3
      t.userData.head!.visible=n<0 || n>1
    }else t.scale.y=.1
    for(const t of this.towers.flat())if(t.visible)t.userData.parts!.forEach((ring,i)=>{
      ring.visible=t.userData.variant>i && t.userData.variant<site
      const k=t.userData.variant===hot?1.16+.09*Math.sin(now*11+i*2):1
      ring.scale.set(k,1,k)
    })
    for(let i=0;i<this.creeps.length;i++){
      const o=this.creeps[i]
      if(!o.visible)continue
      const parts=o.userData.parts!,life=o.userData.variant%20,cold=o.userData.variant>=20,t=now*(cold?6:14)*(this.kind[i]===2?.6:1)+i
      if(this.kind[i]===3)parts.forEach((w,k)=>{w.rotation.z=(k?1:-1)*(.2+.6*Math.sin(now*42+i))})
      else{
        parts.forEach((f,k)=>{f.position.z=(k?1:-1)*.012*Math.sin(t);f.position.y=Math.max(0,(k?1:-1)*.012*Math.cos(t))})
        o.children[0].rotation.z=.06*Math.sin(t)
      }
      const m=this.bars[i]
      m.visible=life>0 && life<bar
      m.scale.set(.09*life/bar,.012,.012)
    }
  }
  // The plan under the reticle. The round itself is not touched.
  private preview=new Preview()
  private recent?:{o:Offer,at:number}
  present(id:number,aim:T.Vector3|undefined,map:World|undefined,cell:number,now:number,local?:Frame,planning=true){
    let o=this.offer(id,aim,map,cell,local)
    // The ray misses the scan for a frame now and then.
    if(o)this.recent={o,at:now}
    else if(this.placed && this.recent && now-this.recent.at>=0 && now-this.recent.at<.2)o=this.recent.o
    this.hide()
    // Without the plan out only what already stands is of interest.
    if(!planning && !o?.tower && o?.kind!=='repair')o=undefined
    if(aim){
      const i=this.aimed(aim)
      if(i>=0){
        this.mark.visible=true
        this.mark.position.copy(this.creeps[i].position).y+=.02
        this.mark.rotation.y=now*3
      }
    }
    if(o){
      const kind=o.tower?this.towers.findIndex(t=>t.includes(o.tower!)):this.pick[id],good=o.kind!=='full' && o.kind!=='blocked'
      const r=this.range(kind,o.tower?Math.min(2,o.tower.userData.variant+Number(o.kind==='upgrade')):0,o.at.y)
      const g=this.ghost[kind],size=o.kind==='blocked'?.09:o.kind==='repair'?.2:planning?r:.13
      this.reach.visible=true
      this.preview.show(o.at,size,good && this.money>=o.cost,g,this.reach,o.kind==='full'?0xffd23f:undefined)
      if(!o.tower && o.kind==='build'){
        g.visible=true
        for(const ring of g.userData.parts!)ring.visible=false
      }
    }
    let n=0
    const m=new T.Matrix4()
    for(const path of this.paths)for(let i=1;i<path.length && n<160;i++){
      // Beads run along the route toward the crystal.
      const f=(now*2.2)%1,p=path[i-1],q=path[i]
      this.dots.setMatrixAt(n++,m.makeTranslation(p.x+(q.x-p.x)*f,p.y+(q.y-p.y)*f+.012,p.z+(q.z-p.z)*f))
    }
    this.dots.count=n
    this.dots.visible=n>0
    if(n)this.dots.instanceMatrix.needsUpdate=true
    return o
  }
  snapshot(now:number){
    return [this.wave,this.lives,this.money,this.nextAt?Math.max(1,Math.round((this.nextAt-now)*10)):0,
      this.pick.reduce((n,p,i)=>n|p<<2*i,0),this.left,Number(this.won)]
  }
  follow(now:number,d:Int16Array){
    this.wave=d[0];this.lives=d[1];this.money=d[2]
    this.nextAt=d[3]?now+d[3]/10:0
    this.pick=seats.map(i=>Math.min(towerKinds.length-1,(d[4]>>2*i)&3))
    this.left=d[5];this.won=!!d[6]
  }
}
