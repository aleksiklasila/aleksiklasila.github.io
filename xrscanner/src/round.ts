import * as T from 'three'
import {Ground,type World} from './ground.ts'
import {rideNames,rides,type Ride} from './chassis.ts'
import {colors} from './avatar.ts'
import {Trails} from './trails.ts'
import {Turf,type Wet} from './turf.ts'
import {Brawl} from './brawl.ts'
import {Nav} from './nav.ts'
import {Site} from './site.ts'
import {Rally} from './rally.ts'
import {Party,club,spots} from './party.ts'
import {Royale,damage as sting} from './royale.ts'
import {Railway} from './railway.ts'
import {gapFloor,terrain} from './terrain.ts'
import {cannon,checkpoint,crate,crates,guns,ladder,loadout,sparks,specials,tracer} from './pieces.ts'
import {applies,charges,pace,pack as packRules,standard,tough,unpack as unpackRules} from './rules.ts'
import {Boons,ammo as refill,box,freeze,nuke,offers,power,shield,speed as dash} from './boons.ts'
import {Label,type Vitals} from './status.ts'
import * as horde from './horde.ts'
import {Field,teamColors,teamNames} from './field.ts'
import {Gear,type Action} from './gear.ts'
import {Arena,memory} from './arena.ts'
import {aloft,Rival,type Motion} from './derby.ts'
import {lean} from './lean.ts'
import {Spring} from './spring.ts'
import {coords,grain,point,radians,type Pose} from './poses.ts'
import {settle} from './predict.ts'
import {inverse,project,type Frame} from './alignment.ts'
import {Arsenal,type Fight} from './arsenal.ts'
import {dares,Stunts,trickName} from './stunts.ts'
import {Siege} from './siege.ts'
import {Camps} from './camps.ts'
import {Ferry} from './ferry.ts'
import {Hill} from './hill.ts'
import {ropeLine,stretch} from './rope.ts'
import {hoopHeight,hoopRadius,pack,unpack,type Toy} from './toys.ts'
import type {Solid} from './solids.ts'
import {Finds,own,ownTool,ropeTool,toolAt} from './finds.ts'

export const modes=['free','trial','survival','race','deathmatch','flag','gunGame','football','stunt','siege','tron','tanks','paint','brawl','rally','train','party','royale','hill'] as const
export type Mode=typeof modes[number]
// Who can play what. The first one is the default.
export const garage:Record<Mode,Ride[]>={
  free:['crawler','robot','bike','tank','train'],trial:['crawler','robot','bike'],race:['crawler','robot','bike'],
  survival:['robot','crawler','tank'],siege:['robot','crawler','tank'],stunt:['crawler','bike'],brawl:['robot'],
  deathmatch:['robot','crawler','tank'],flag:['robot','crawler','tank'],gunGame:['robot'],football:['crawler','robot'],
  tron:['bike'],tanks:['tank'],paint:['crawler','robot','bike','tank'],rally:['crawler','bike','robot'],train:['train'],party:['robot','crawler'],royale:['robot'],hill:['robot','crawler','tank']
}
export function teamMode(mode:Mode){return mode==='flag' || mode==='football'}
export function competitive(mode:Mode){return mode==='race' || mode==='deathmatch' || mode==='gunGame' || mode==='tron' || mode==='tanks' || mode==='paint' || mode==='rally' || mode==='train' || mode==='party' || mode==='brawl' || mode==='royale' || mode==='hill' || teamMode(mode)}
const down=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0))
const path=new T.Ray(),motion=new T.Vector3()
const cap=14
const carCap=6
const lightning=13,frost=12
// 18 common words, team membership, shot style, ring count, field (14), gear (3),
// arsenal (5), stunts (4), siege (7), 31 that belong to the
// current mode, what players picked up (4), a note and the seats of bots
export const header=91
const boonAt=header-6
const arsenalAt=38,stuntsAt=43,siegeAt=47,labAt=54,noteAt=header-2,botsAt=header-1
// The text of a note follows the pieces, one word for each character.
const longest=48
// Where the guns of the other seats are in the words of Zombie survival.
const armsAt=labAt+16
const plating=3
// How much floor someone who goes down in a paint fight covers.
const burst=.46
// Damage of what flies, in Zombie survival. A walker takes 1.
const punch={rocket:5,ball:2,glob:0,bolt:1,shell:3,grenade:4,hole:6}
const pieceCount=1+guns.length+1+5+1+cap+carCap+8+5+72+4+54+23+20+10+10+3+30+5+2

// The shooter at the press of the button, and how many seconds ago it was.
// Every kind of ride can do one thing that no other can. All of them take the
// same time to charge, from the moment that it's over.
export const domed=4
const shock=.55
export type Past={position:T.Vector3,yaw:number,age:number}
// Host snapshots contain only visible pieces, indexed by the bounded
// pool below. Validate the entire packet before touching a guest scene.
export function validRound(d:Int16Array){
  const text=d[noteAt]&63,end=d.length-text
  if(d[noteAt]<0 || text>longest || end<header || (end-header)%5 || end>header+5*pieceCount ||
    d[0]<1 || d[0]>=modes.length || !rideNames[d[1]] || ![30,60,120,240].includes(d[2]) ||
    d[3]<0 || d[4]<0 || d[4]>99 || d[5]<0 || d[6]<0 || d[6]>(modes[d[0]]==='survival'?8:3) || d[7]<0 ||
    !guns[d[8]] || !guns[d[9]] || d[10]<0 || d[10]>15 || d[11]<0 || d[11]>15 || d[12]<0 || d[12]>255 ||
    d[18]<0 || d[18]>15 || !guns[d[19]] || ![1,3,5].includes(d[21]) || d[22]<1 || d[22]>d[21] ||
    d[27]<-1 || d[27]>3 || d[28]<-1 || d[28]>3 || d[30]<-1 || d[30]>1 || d[botsAt]<0)return false
  for(let i=14;i<18;i++)if(d[i]<0)return false
  for(let i=arsenalAt;i<labAt;i++)if(d[i]<0)return false
  for(let i=header;i<end;i+=5)if(d[i]<0 || d[i]>=pieceCount || i>header && d[i]<=d[i-5])return false
  return true
}

// Where the pieces of a game stand, for a phone that takes over.
export type Kept={mode:Mode,things:{i:number,at:{x:number,y:number,z:number},yaw:number,variant?:number}[],rest:number[],
  paint?:Wet,frame:Frame,seat:number}
// Seats swap when a guest takes over as host, since the host is always
// player 1. Exchange the scores and the bits of the player sets.
export function swapSeats(saved:number[],seat:number){
  const d=saved.slice(0,header)
  for(const [i,at] of [[11,0],[12,0],[12,4],[18,0],[botsAt,0]]){
    const v=d[i]>>at
    if((v&1)!==((v>>seat)&1))d[i]^=(1|1<<seat)<<at
  }
  const host=d[14]
  d[14]=d[14+seat]
  d[14+seat]=host
  if(modes[d[0]]==='survival'){
    const own=d[8]|d[7]<<4,other=d[armsAt+seat-1]
    d[8]=other&15;d[7]=other>>4
    d[armsAt+seat-1]=own
  }
  d[noteAt]=0
  return d
}

export function surface(map:World,cell:number,x:number,y:number,z:number,up:number,below:number){
  down.origin.set(x,y+up,z)
  const hit=terrain(down,map,cell,up+below)
  if(hit || !(map instanceof Ground) || !map.friends)return hit
  const h=map.friends.floor(x,z,y-below,y+up)
  return h===undefined?undefined:new T.Vector3(x,h,z)
}

// Try a ring of separated directions, then a smaller radius for small scans.
// Require measured ground on the approach and reject walls across the route.
export function spawn(from:T.Vector3,map:World,cell:number,far:boolean,occupied:T.Object3D[],trail?:T.Vector3[],ground=false){
  const reach=map instanceof Ground?map.reach:undefined,friends=map instanceof Ground && map.friends?.size?map.friends:undefined
  const start=Math.random()*Math.PI*2
  let best:T.Vector3|undefined,score=-Infinity
  for(let i=0;i<(trail?28:12);i++){
    const angle=start+2.4*i
    const ring=trail?(i<10?1.45:i<20?.98:.52):i<7?(far?1.05:.65):far?.55:.39
    const radius=ring*(.94+Math.random()*.32)
    const x=Math.sin(angle)*radius,z=Math.cos(angle)*radius
    const p=surface(map,cell,from.x+x,from.y,from.z+z,.17,.22)
    if(!p || reach && !(ground?reach.near(p,.1,.15):reach.holds(p)) || occupied.some(o=>o.visible && o.position.distanceToSquared(p)<.29**2))continue
    // Keep checkpoints on measured ground, but favor routes away from
    // the whole trail, especially the last few turns. Prefer a scan edge
    // on a tie, so following the ring brings new ground into view. Not with
    // others around: it would be the edge of one phone only, which has to slow
    // down there.
    let value=0
    if(trail){
      let nearest=Infinity,recent=Infinity
      for(let j=0;j<trail.length;j++){
        const d=p.distanceToSquared(trail[j])
        nearest=Math.min(nearest,d)
        if(j>=trail.length-10)recent=Math.min(recent,d)
      }
      value=Math.sqrt(nearest)+.45*Math.sqrt(recent)+.18*radius
      if(value+.22<=score)continue
      if(!surface(map,cell,p.x+.32*x/radius,p.y,p.z+.32*z/radius,.17,.22))value+=friends?-.22:.22
      if(value<=score)continue
    }
    if(!surface(map,cell,from.x+x*.5,from.y,from.z+z*.5,.17,.22))continue
    path.origin.copy(from)
    path.origin.y+=.16
    path.direction.set(x,p.y-from.y,z).normalize()
    if(terrain(path,map,cell,from.distanceTo(p),0) || map instanceof Ground && map.friends && map.friends.free(path.origin,x/radius,z/radius,radius)<radius)continue
    // Where only a long detour leads, up on furniture that nothing on wheels
    // climbs, wedged in a corner, or where none of the others has looked yet,
    // just if there is nothing else. Each of them counts, or a place that is
    // bad for one phone would do as well as one that is bad for none.
    const bad=reach?Number(reach.roundabout(p))+Number(!reach.roomy(p))+Number(!!friends && friends.floor(p.x,p.z,p.y-.2,p.y+.2)===undefined):0
    let open=true
    value-=2*bad
    if(friends && map instanceof Ground){
      // Fair to all: known all around by the one who knows it least. A ride
      // slows down next to what its phone hasn't seen.
      let mine=0,theirs=0
      for(let k=0;k<8;k++){
        const u=p.x+.3*Math.sin(k*Math.PI/4),v=p.z+.3*Math.cos(k*Math.PI/4)
        const c=map.own(u,v)
        if(c && (Math.abs(c[0]-p.y)<.2 || Math.abs(c[1]-p.y)<.2))mine++
        if(friends.floor(u,v,p.y-.2,p.y+.2)!==undefined)theirs++
      }
      const both=Math.min(mine,theirs)
      value-=.2*(8-both)+(both<7?2:0)
      open=both>6
    }
    if(!trail && !bad && open)return p
    if(value<=score)continue
    best=p
    score=value
  }
  return best
}

// For when there is no such spot around the players, like on a narrow stair:
// where the most room is, or any place that has a way there.
export function anywhere(from:T.Vector3,map:World,cell:number,far:boolean,occupied:T.Object3D[],trail?:T.Vector3[],ground=false){
  const reach=map instanceof Ground?map.reach:undefined
  if(!reach?.ready)return
  return spawn(reach.heart,map,cell,far,occupied,trail,ground)??
    reach.pick(from,{least:.5,ideal:far?1.1:.7,open:2,avoid:occupied.filter(o=>o.visible).map(o=>o.position)})
}

// The round owns only game pieces and the game clock. The scan is read-only.
// Reuse the same bounded pool across retries, tracking resets and game changes.
export class Round {
  root=lean(new T.Group())
  mode:Mode='free'
  ride:Ride='crawler'
  limit=60
  elapsed=0
  points=0
  health=3
  // In Zombie survival everyone carries a gun of their own. Seat 0 counts
  // where all share one or ammunition does not matter.
  arms=[0,1,2,3].map(()=>({gun:0,ammo:0,shot:0,reload:0}))
  get gun(){return this.arms[0].gun}
  set gun(n){this.arms[0].gun=n}
  get ammo(){return this.arms[0].ammo}
  set ammo(n){this.arms[0].ammo=n}
  // A gun out of a box, until it is empty.
  special=[0,1,2,3].map(()=>({gun:0,ammo:0}))
  ammoFor(id:number){return this.special[id].ammo || this.arms[this.mode==='survival' && this.ride!=='tank'?id:0].ammo}
  target=checkpoint()
  field=new Field()
  gear=new Gear()
  arsenal=new Arsenal()
  stunts=new Stunts()
  siege=new Siege()
  horde=new horde.Horde(cap,carCap)
  boons=new Boons()
  trails=new Trails(colors)
  turf=new Turf(colors)
  brawl=new Brawl()
  rally=new Rally()
  railway=new Railway(colors)
  party=new Party(this.rally)
  royale=new Royale()
  // Set before the start. Guests get them from the host.
  rules={...standard}
  // The track in use, if this is a race with obstacles.
  get course(){return this.mode==='rally' || this.mode==='party' && this.party.racing?this.rally:undefined}
  // Everyone stands at the start and waits for the lights.
  get lineup():((id:number)=>{at:T.Vector3,yaw:number}|undefined)|undefined{
    // In a race whoever has the fewest points starts in front, unless the
    // rules leave it to chance. A new track decides between equals, in the
    // same way on every phone.
    const place=(id:number)=>{
      const {x,z}=this.rally.start.position,lot=Math.abs(Math.round(x*100)+Math.round(z*100)),{scores,joined}=this.arena
      const key=(i:number)=>(this.rules.front?4*scores[i]:0)+(i+lot+this.rally.heat)%4
      return [0,1,2,3].filter(i=>i!==id && joined&(1<<i) && key(i)<key(id)).length
    }
    return this.mode==='rally' && this.rally.stage==='ready'?id=>this.rally.grid(place(id)):
      this.mode==='party' && this.party.stage==='ready'?id=>this.party.grid(this.party.racing?place(id):id):
      this.mode==='party' && this.party.live && this.party.landing?id=>this.party.landing&(1<<id)?this.party.entry(id):undefined:
      this.mode==='brawl'?this.brawl.stage==='ready'?id=>this.brawl.grid(id):this.brawl.live?id=>this.brawl.enters(id,this.elapsed)?this.brawl.entry(id,this.elapsed):undefined:undefined:undefined
  }
  // Hits a tank still takes.
  armor=[plating,plating,plating,plating]
  private loaded=[0,0,0,0]
  private before:(T.Vector3|undefined)[]=[]
  // Snapshots number the pieces in this order. The overlay is local.
  private pieces:T.Object3D[]
  private overlay=new T.Group()
  private coded:Set<T.Object3D>
  private moving:Set<T.Object3D>
  // Those that turn by themselves, and not just their head.
  private turning:Set<T.Object3D>
  private ropes=[0,1,2,3].map(ropeLine)
  private toughness=new Float64Array(cap)
  private sound=new Float64Array(cap).fill(1)
  // The score hangs above the goals and bases.
  private boards=[new Label(.12),new Label(.12)]
  private signs=[new Label(.05),new Label(.05)]
  private streak=0
  private streakUntil=0
  rings=0
  private traceGun=0
  arena=new Arena()
  camps=new Camps()
  hill=new Hill()
  private keepLabel=new Label(.055)
  private boxes=guns.map(g=>crate(false,g.color))
  get crates():T.Object3D[]{return this.boxes}
  private nextGun=1
  get supplies(){return this.boxes[this.nextGun]}
  medkit=crate(true)
  private beams=Array.from({length:5},tracer)
  private impact=sparks()
  private impactTime=0
  private walkers:T.Object3D[]=this.horde.bodies.map(b=>b.o)
  private cars:T.Object3D[]=this.horde.cars.map(c=>c.o)
  get bodies(){return {walkers:this.walkers,cars:this.cars}}
  // The latest shot of a gun that hits at once, for its flash and sound.
  get shot(){
    const b=this.beams[0]
    if(!b.visible)return
    const from=new T.Vector3(0,0,-b.scale.z/2).applyQuaternion(b.quaternion).add(b.position)
    return {gun:this.traceGun,from,key:[b.position.x,b.position.z,b.scale.z,this.traceUntil].map(n=>n.toFixed(2)).join()}
  }
  private rivals=Array.from({length:carCap},()=>new Rival())
  private get enemies():T.Object3D[]{return this.mode==='siege'?this.siege.creeps:this.ride==='crawler'?this.cars:this.walkers}
  interests(points:number[],local?:Frame){
    if(this.course && this.rally.placed)for(const o of [this.rally.start,this.rally.via,this.rally.finish])if(o.visible){
      const p=local?project(local,o.position):o.position
      points.push(p.x,p.z)
    }
    if(this.mode==='siege' && this.siege.placed){
      const p=local?project(local,this.siege.core.position):this.siege.core.position
      points.push(p.x,p.z)
    }
    if(this.mode!=='survival' && this.mode!=='siege')return
    for(const enemy of this.enemies)if(enemy.visible && points.length<32){
      const p=local?project(local,enemy.position):enemy.position
      points.push(p.x,p.z)
    }
  }
  private last?:number
  private activeMs=0
  private nextSpawn=0
  private nextProbe=0
  private nextSupply=0
  private nextHealth=0
  private nextCheck=0
  private placedAt=0
  // How close anyone has come to the ring, and when.
  private closest=Infinity
  private closerAt=0
  private traceUntil=0
  private world?:World
  private cell=0
  private safeUntil=0
  private noticeUntil=0
  private notice=''
  started=false
  blocked=false
  private heights=new Float64Array(cap)
  private stalled=new Float64Array(cap)
  // Ways around walls and furniture, to whoever is closest.
  private nav=new Nav()
  private headings=new Float64Array(cap)
  private stopped=new Uint8Array(cap)
  private trail:T.Vector3[]=[]
  // Paused or over on the host, so a guest's clock stands too.
  private held=false
  private guestTargets=new Map<T.Object3D,{at:T.Vector3,v:T.Vector3,off:T.Vector3,yaw?:number}>()
  private sentAt=0
  private lag=0
  private framed=0

  constructor(){
    // Both never run at the same time.
    this.stunts.bricks=this.party.coins.slice(0,6)
    this.pieces=[this.target,...this.boxes,this.medkit,...this.beams,this.impact,...this.walkers,...this.cars,...this.field.pieces,...this.gear.pieces,
      ...this.arsenal.pieces,...this.stunts.pieces,...this.siege.pieces,...this.rally.pieces,...this.railway.pieces,...this.party.coins,...this.horde.pieces,...this.boons.orbs,...this.royale.loot.map(l=>l.o),...this.camps.pieces,this.hill.castle,...this.ferry.pieces]
    this.coded=new Set<T.Object3D>([...this.arsenal.islands,...this.arsenal.turrets,...this.siege.coded,...this.rally.slots.map(s=>s.o),...this.railway.loose,...this.walkers,...this.cars,...this.horde.burners,...this.boons.orbs,...this.royale.loot.map(l=>l.o)])
    this.moving=new Set<T.Object3D>([this.target,this.field.ball,this.gear.bomb,...this.field.flags,...this.walkers,...this.cars,
      ...this.arsenal.shots.map(s=>s.o),...this.siege.creeps,...this.siege.shells.map(s=>s.o),...this.railway.cows,...this.horde.acid,...this.royale.loot.map(l=>l.o),...this.boons.orbs,...this.camps.pieces,...this.field.bases,...this.field.goals,...this.ferry.pieces])
    this.turning=new Set<T.Object3D>([...this.walkers,...this.cars,...this.siege.creeps,...this.railway.cows])
    this.overlay.add(this.siege.local,this.trails.root,this.turf.mesh,this.brawl.local,this.rally.local,this.railway.local,this.party.local,this.horde.local,this.boons.local,this.royale.local,this.camps.beacon,this.keepLabel.o,...[...this.boards,...this.signs].map(b=>b.o),...this.ropes)
    this.root.add(...this.pieces,this.overlay)
    this.resetTerrain()
  }
  start(mode:Mode,ride:Ride,limit:number,bestOf=1){
    this.root.visible=true
    this.mode=mode
    this.ride=garage[mode].includes(ride)?ride:garage[mode][0]
    this.limit=limit
    this.horde.tough=this.siege.tough=tough(this.rules)
    this.arena=new Arena()
    this.arena.teams=this.sided
    this.arena.home=id=>this.camp(id)
    this.spent.fill(-99)
    this.arena.guard=id=>{
      if(this.arena.players.find(p=>p.id===id)?.motion?.ghost)return true
      if(this.ride==='tank' && this.elapsed<this.spent[id]+domed)return true
      if(!this.boons.has(id,shield,this.elapsed))return false
      this.boons.drop(id)
      this.flash(this.arena.name(id)+' · Shield held',1.2)
      return true
    }
    // In a paint fight whoever goes down takes the color of the other.
    this.arena.felled=(by,id)=>{
      const p=this.mode==='paint' && this.arena.players.find(p=>p.id===id)
      if(!p)return
      this.turf.paint(by,p.position,burst)
      this.flash(this.arena.name(by)+' splashed '+(this.arena.practice && !id?'you':this.arena.name(id)),1.2)
    }
    this.arena.strong=id=>this.boons.has(id,power,this.elapsed)
    this.field.reset(bestOf)
    this.rally.heats=bestOf
    this.gear.reset()
    this.streak=this.streakUntil=0
    this.rings=this.traceGun=this.traceUntil=this.rush.left=this.far=0
    this.drift.setScalar(0)
    this.target.scale.setScalar(1)
    this.elapsed=this.points=this.safeUntil=this.noticeUntil=0
    this.health=3
    this.nextGun=1
    this.by=-1
    for(const s of this.special)s.ammo=0
    for(const a of this.arms){a.gun=a.shot=a.reload=0;a.ammo=this.armed?this.ride==='tank'?1:guns[0].ammo:0}
    this.resetTerrain()
    this.horde.reset()
    this.horde.base=this.ride==='tank'?5:3
    if(this.mode==='survival')this.health=this.horde.base
  }
  resetTerrain(){
    this.regroup()
    this.pause()
    this.guestTargets.clear()
    this.held=false
    this.started=false
    this.blocked=false
    this.activeMs=0
    this.world=undefined
    this.nav.chase([])
    this.trail.length=0
    this.nextSpawn=this.nextSupply=this.nextHealth=this.nextCheck=this.nextProbe=0
    for(const o of this.pieces)o.visible=false
    this.arsenal.reset()
    this.arsenal.piece.fill(own(this.mode,this.ride))
    this.finds.reset()
    this.stunts.reset()
    this.siege.reset()
    this.trails.clear()
    this.trails.reach=2.2
    this.turf.reset()
    this.brawl.reset(this.field.bestOf)
    this.rally.reset(this.field.bestOf)
    this.railway.reset()
    this.rally.auto=0
    this.party.reset(this.field.bestOf)
    this.boons.reset()
    this.royale.reset(this.field.bestOf)
    this.camps.reset()
    this.hill.reset()
    this.lostFor.clear()
    this.ferry.reset()
    this.field.flying=o=>this.ferry.busy(o) || this.field.bases.some((b,i)=>this.field.flags[i]===o && this.ferry.busy(b))
    this.driftFor.fill(0)
    this.seen.clear()
    this.scouting=''
    this.headStart=false
    this.adrift=this.nextPatrol=0
    this.armor.fill(plating)
    this.loaded.fill(0)
    this.before=[]
    for(const line of this.ropes)line.visible=false
  }
  pause(){this.last=undefined}
  snapshot(paused:boolean,ended:boolean){
    const flags=Number(paused)+2*Number(ended)+4*Number(this.hurt)+8*Number(this.blocked)
    const d=[modes.indexOf(this.mode),rideNames.indexOf(this.ride),this.limit,Math.floor(this.elapsed),
      Math.floor((this.elapsed%1)*100),this.points,this.health,this.ammo,this.gun,this.nextGun,flags,
      this.arena.joined,this.arena.down|this.arena.out<<4,Number(this.started),...this.arena.scores,
      this.arena.red,this.traceGun,this.rings,...this.field.snapshot(),...this.gear.snapshot(this.elapsed),
      ...this.arsenal.snapshot(this.elapsed),...this.stunts.snapshot(),...this.siege.snapshot(this.elapsed),...this.lab(),...this.boons.snapshot(this.elapsed),0,this.arena.bots|packRules(this.rules)<<4]
    this.pieces.forEach((o,i)=>{
      if(!o.visible)return
      if(this.coded.has(o)){d.push(i,...coords(o.position),pack(o as Toy));return}
      // Tracers use a byte each for heading and length.
      const beam=this.beams.some(b=>b===o)
      const direction=beam?new T.Vector3(0,0,1).applyQuaternion(o.quaternion):undefined
      const yaw=direction?((Math.round(Math.atan2(direction.x,direction.z)*128/Math.PI)&255)<<8) |
        Math.min(255,Math.round(o.scale.z*50)):radians(o.rotation.y)
      d.push(i,...coords(o.position),yaw)
    })
    const wait=this.blocked?this.message:'',text=(wait || (this.elapsed<this.noticeUntil?this.notice:'')).slice(0,longest)
    d[noteAt]=text.length|(wait?0:this.noticeFor+1)<<6
    for(let i=0;i<text.length;i++)d.push(text.charCodeAt(i)<<16>>16)
    return d
  }
  private lab(){
    const words=this.mode==='paint'?this.turf.snapshot():this.mode==='brawl'?this.brawl.snapshot(this.elapsed):
      this.mode==='rally'?this.rally.snapshot(this.elapsed):this.mode==='train'?this.railway.snapshot():
      this.mode==='party'?this.party.snapshot(this.elapsed):this.mode==='royale'?this.royale.snapshot(this.elapsed):this.mode==='survival'?[...this.horde.snapshot(this.elapsed),...this.arms.slice(1).map(a=>a.gun|Math.min(2047,a.ammo)<<4)]:[...this.armor,...this.special.map(s=>s.gun|s.ammo<<4),...this.mode==='hill'?this.hill.snapshot(this.elapsed):[]]
    return Array.from({length:boonAt-labAt},(_,i)=>words[i]??0)
  }
  // Continue a round after the host's page restarted. The room has a new
  // origin then, so scores, clock and settings survive and the pieces are
  // placed again on the new scan.
  restore(saved:number[],kept?:Kept){
    const d=Int16Array.from(saved.slice(0,header))
    if(d.length===header)d[noteAt]=0
    if(!validRound(d) || d[10]&2)return false
    this.rules=unpackRules(d[botsAt]>>4)
    this.start(modes[d[0]],rideNames[d[1]],d[2],d[21])
    d[10]=d[12]=d[13]=0
    const plan=d.slice(labAt,noteAt),heat=d[labAt]>>3,show=d[labAt]>>7,drop=(d[labAt]>>3)&15
    // Cooldowns and combos belong to a moment that has passed. What everyone
    // holds stays.
    for(let i=arsenalAt+1;i<siegeAt;i++)d[i]=i<stuntsAt?d[i]&~4095:0
    d.fill(0,labAt,noteAt)
    this.present(d)
    this.siege.resume(!!kept)
    // Those are its points.
    this.siege.kills=this.mode==='siege'?this.points:0
    if(this.mode==='survival'){this.horde.recall(plan);this.equip(plan);this.gear.haste=.5**this.horde.perks.hands}
    this.armor.fill(plating)
    if(this.mode==='paint')this.arena.scores.fill(0)
    // The new scan gets a new track, but the races so far count.
    this.rally.reset(d[21])
    if(this.mode==='rally')this.rally.heat=T.MathUtils.clamp(heat,1,d[21])
    this.railway.reset()
    this.party.reset(d[21])
    this.royale.reset(d[21])
    this.camps.reset()
    this.hill.reset()
    this.brawl.reset(d[21])
    if(this.mode==='brawl')this.brawl.no=T.MathUtils.clamp(drop,1,d[21])
    if(this.mode==='royale')this.royale.no=T.MathUtils.clamp(drop,1,d[21])
    if(this.mode==='party')this.party.no=T.MathUtils.clamp(show,1,d[21])
    this.field.owners.fill(-1)
    this.field.dropped=0
    this.nextSpawn=this.nextSupply=0
    if(kept && kept.mode===this.mode)this.stand(kept)
    return true
  }
  // What stays put during a game.
  private get fixtures(){
    const {mode}=this
    return this.teams?this.field.bases:mode==='siege'?[this.siege.core,...this.siege.portals,...this.siege.towers.flat()]:
      mode==='hill'?[this.hill.castle]:
      mode==='deathmatch' || mode==='tanks'?this.arsenal.islands:[]
  }
  // A guest takes over as host. It has seen where everything stands, in the
  // frame of the host before. Tell it in that of this phone.
  keep():Kept|undefined{
    const f={...this.root.position,yaw:this.root.rotation.y},all=this.fixtures
    const things=all.flatMap((o,i)=>o.visible && !this.ferry.busy(o) && !(all===this.arsenal.islands && o.userData.variant===2)?[{i,at:project(f,o.position),yaw:o.rotation.y+f.yaw,variant:o.userData.variant as number|undefined}]:[])
    // One base alone is no pitch.
    const paint=this.mode==='paint'?this.turf.wet:undefined
    return paint || things.length && !(this.teams && things.length<2) && !(this.mode==='siege' && things[0].i)?{mode:this.mode,things,rest:this.hill.rest(this.elapsed),paint,frame:f,seat:this.seat}:undefined
  }
  private stand({things,rest,paint,frame,seat}:Kept){
    if(paint){
      const back=inverse(frame)
      this.turf.soak(paint,project(frame,paint.center) as T.Vector3,p=>project(back,p),frame.y,seat)
      this.arena.scores=[...this.turf.counts]
    }
    const all=this.fixtures
    for(const {i,at,yaw,variant} of things){
      const o=all[i]
      o.position.set(at.x,at.y,at.z)
      o.rotation.set(0,yaw,0,'YXZ')
      if(variant!==undefined)o.userData.variant=variant
      o.visible=true
      if(all===this.arsenal.islands)this.arsenal.stand(o)
    }
    if(this.teams)this.field.stand(this.football)
    else if(this.mode==='siege')this.siege.stand()
    else if(this.mode==='hill')this.hill.stand(this.elapsed,rest)
    else if(this.mode==='tanks')this.started=true
  }
  // The host simulates all contacts. Guest games only present snapshots,
  // even when a local patch is missing or disagrees about a pickup.
  present(d:Int16Array,lag=0){
    // The clock of a guest shows the time it is on the host now, not when the
    // packet left. The host in turn judges a guest where it is by now, so a
    // hammer swings in the same place for both. Ease small differences in, so
    // animations don't stutter with the network.
    const time=d[3]+d[4]/100,runs=!!d[13] && !(d[10]&3) && !(teamMode(modes[d[0]]) && this.field.waiting)
    const off=time+(runs?lag:0)-this.elapsed
    this.elapsed=this.started && Math.abs(off)<.25?this.elapsed+.2*off:this.elapsed+off
    const since=time-this.sentAt,before=Math.min(.2,this.lag)
    this.sentAt=time
    // renderGuest adds this frame.
    this.lag=runs?Math.max(0,lag-this.framed):0
    const now=Math.min(.2,this.lag)
    this.points=d[5];this.health=d[6];this.ammo=d[7];this.gun=d[8];this.nextGun=d[9]
    this.safeUntil=d[10]&4?this.elapsed+1:0
    this.blocked=!!(d[10]&8)
    this.held=!!(d[10]&3)
    this.arena.joined=d[11];this.arena.down=d[12]&15;this.arena.out=d[12]>>4;this.started=!!d[13]
    this.arena.scores=Array.from(d.subarray(14,18))
    this.arena.bots=d[botsAt]&15
    this.rules=unpackRules(d[botsAt]>>4)
    this.arena.red=d[18];this.traceGun=d[19];this.rings=d[20]
    this.arena.teams=this.sided
    if(this.mode==='hill')this.hill.present(this.elapsed,d.subarray(labAt+8,labAt+12))
    this.field.present(d.subarray(21,35))
    for(const o of this.guestTargets.keys())if(!o.visible)this.guestTargets.delete(o)
    for(const o of this.pieces)o.visible=false
    const end=d.length-(d[noteAt]&63)
    this.notice=String.fromCharCode(...d.subarray(end))
    this.noticeUntil=this.notice?Infinity:0
    this.noticeFor=((d[noteAt]>>6)&7)-1
    // What it waits for, in the words of the host.
    this.scouting=this.blocked?this.notice:''
    for(let i=header;i<end;i+=5){
      const o=this.pieces[d[i]],yaw=d[i+4]
      o.visible=true
      const target=point(d,i+1)
      if(this.moving.has(o)){
        const old=this.guestTargets.get(o)
        if(!old || o.position.distanceToSquared(target)>.55**2){
          o.position.copy(target)
          this.guestTargets.set(o,{at:target,v:new T.Vector3(),off:new T.Vector3()})
        }else{
          // Where it would be at this moment without the news. The difference
          // fades while it moves on.
          old.off.add(old.at).addScaledVector(old.v,before)
          // Positions come in steps. Average the speed over a few, but
          // believe a change that is far beyond the rounding, like a kick.
          if(since>.01 && since<.5){
            const change=motion.subVectors(target,old.at).divideScalar(since).distanceTo(old.v)
            old.v.lerp(motion,Math.max(1-Math.exp(-since/.09),change/(change+4*grain/since))).clampLength(0,4)
          }
          old.at.copy(target)
          old.off.sub(target).addScaledVector(old.v,-now)
        }
      }else o.position.copy(target)
      const beam=this.beams.find(b=>b===o),known=this.guestTargets.get(o)
      if(known?.yaw!==undefined){
        // Turn there over the next frames instead of all at once.
        const turned=o.rotation.y
        if(this.coded.has(o)){unpack(o as Toy,yaw);known.yaw=o.rotation.y}
        else known.yaw=yaw/1000
        o.rotation.y=turned
      }else if(this.coded.has(o))unpack(o as Toy,yaw)
      else if(beam){
        beam.rotation.set(0,(yaw>>8)*Math.PI/128,0)
        beam.scale.z=(yaw&255)/50
        this.styleBeam(beam)
      }else o.rotation.set(0,yaw/1000,0,'YXZ')
      if(known && known.yaw===undefined && this.turning.has(o))known.yaw=o.rotation.y
      // No such kind: the packet was damaged.
      if(this.walkers.includes(o) && !horde.zombies[o.userData.variant] || this.cars.includes(o) && !horde.wrecks[o.userData.variant])o.visible=false
    }
    this.gear.present(time,d.subarray(35,38))
    this.boons.present(time,d.subarray(boonAt,noteAt))
    this.arsenal.present(time,d.subarray(arsenalAt,stuntsAt))
    this.stunts.present(d.subarray(stuntsAt,siegeAt))
    this.siege.follow(time,d.subarray(siegeAt,labAt))
    const lab=d.subarray(labAt,noteAt)
    if(this.mode==='paint')this.turf.present(lab)
    else if(this.mode==='brawl')this.brawl.present(this.elapsed,lab)
    else if(this.mode==='rally')this.rally.present(time,lab)
    else if(this.mode==='train')this.railway.present(lab)
    else if(this.mode==='party')this.party.present(time,lab)
    else if(this.mode==='royale')this.royale.present(time,lab)
    else if(this.mode==='survival'){this.horde.present(time,lab);this.equip(lab)}
    else{
      this.armor=Array.from(lab.subarray(0,4),n=>T.MathUtils.clamp(n,0,plating))
      this.special=[4,5,6,7].map(i=>{const n=Math.max(0,lab[i]);return {gun:Math.min(guns.length-1,n&15),ammo:n>>4}})
    }
    this.animate()
  }
  // What lies or walks on the floor. A guest shows it on its own, which has
  // other bumps than the one of the host.
  private grounded=new Set<T.Object3D>()
  private fits=new WeakMap<T.Object3D,{y:number,lift:number}>()
  private fit(dt:number,floor:(p:T.Vector3)=>number|undefined){
    if(!this.grounded.size)for(const o of [...this.walkers,...this.cars,this.target,this.medkit,this.supplies,...this.field.bases,...this.field.goals,...this.field.flags])this.grounded.add(o)
    for(const o of this.grounded){
      if(!o.visible)continue
      const moves=this.guestTargets.has(o),i=this.field.flags.indexOf(o as never)
      let f=this.fits.get(o)
      // A fresh packet has put it back to where the host has it.
      const y=moves || !f || o.position.y!==f.y+f.lift?o.position.y:f.y
      if(i>=0 && this.field.owners[i]>=0)continue
      o.position.y=y
      const to=floor(o.position)
      if(!f || Math.abs(f.y-y)>.4)this.fits.set(o,f={y,lift:to??0})
      f.y=y
      f.lift+=((to??f.lift)-f.lift)*(1-Math.exp(-dt*10))
      o.position.y=y+f.lift
    }
  }
  // Smooth only moving pieces. Large corrections, respawns and score
  // changes apply immediately and the host always uses measured positions.
  renderGuest(dt:number,floor?:(p:T.Vector3)=>number|undefined){
    // Carry on along their way for as long as the packet took.
    if(!this.held)this.lag+=dt
    this.framed=dt
    for(const [o,{at,v,off,yaw}] of this.guestTargets)if(o.visible){
      if(yaw!==undefined){const turn=yaw-o.rotation.y;o.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*16))}
      o.position.copy(at).addScaledVector(v,Math.min(.2,this.lag)).add(settle(off,dt,26))
    }
    if(floor)this.fit(dt,floor)
    if(this.started && !this.held && !this.finished && !this.field.waiting)this.elapsed+=dt
    this.animate()
  }
  get timed(){return this.mode!=='survival' && this.mode!=='gunGame' && this.mode!=='siege' && this.mode!=='brawl' && this.mode!=='rally' && this.mode!=='party' && this.mode!=='royale'}
  get pvp(){return competitive(this.mode)}
  // The end counts double, so nobody has won before it. Everything does,
  // except area and what is paid out as a whole.
  get frenzy(){return this.rules.finish && this.pvp && this.timed && !this.teams && this.mode!=='paint' && this.mode!=='train' && this.limit>30 && this.elapsed>this.limit-30}
  // Teams with goals of their own, played over rounds.
  get teams(){return teamMode(this.mode)}
  // Any kind of teams.
  get sided(){return this.teams || this.rules.teams && applies('teams',this.mode)}
  // What a team has together, outside of rounds.
  tally(team:number){return this.arena.scores.reduce((n,s,i)=>n+(this.arena.joined&(1<<i) && this.arena.team(i)===team?s:0),0)}
  color(id:number){return this.sided?teamColors[this.arena.team(id)]:colors[this.arena.faces[id]]}
  private get palette(){return this.arena.faces.map(i=>colors[i])}
  // The base a player goes back to after a knockdown.
  camp(id:number):T.Vector3|undefined{
    if(!this.rules.base || !applies('base',this.mode))return
    if(this.teams)return this.field.stands?this.field.bases[this.arena.team(id)].position:undefined
    const o=this.camps.pieces[this.sided?this.arena.team(id):id]
    return o.visible?o.position:undefined
  }
  get exact(){return this.mode==='party'?this.party.exact:this.mode==='brawl' && this.brawl.exact}
  get football(){return this.mode==='football'}
  get finished(){
    if(this.teams)return this.field.winner>=0
    if(this.mode==='gunGame')return this.arena.scores.some(n=>n>=16)
    if(this.mode==='siege')return this.siege.over
    if(this.mode==='brawl')return this.brawl.over
    if(this.mode==='rally')return this.rally.over
    if(this.mode==='party')return this.party.over
    if(this.mode==='royale')return this.royale.over
    return this.timed?this.elapsed>=this.limit:this.health<=0
  }
  get armed(){return !this.football && this.mode!=='tron' && this.mode!=='paint' && this.mode!=='rally' && this.mode!=='party' && this.mode!=='brawl' && (this.mode==='survival' || this.mode==='siege' || this.pvp) &&
    (this.ride==='robot' || this.ride==='tank')}
  // Everyone picks a weapon and can build.
  get equipped(){return this.mode==='deathmatch' || this.mode==='flag' || this.mode==='tanks' || this.mode==='hill'}
  // Waves, for the announcements.
  get surge(){return this.mode==='survival'?this.horde.wave:this.mode==='siege'?this.siege.wave:0}
  // How someone is doing, for the bars and rings. own is for things that all
  // share, which only show around one's own ride.
  vitals(id:number,own=false):Vitals|undefined{
    if(this.arena.stunned(id))return
    if(this.mode==='royale'){
      const y=this.royale
      return y.live && y.alive(id)?{health:y.hp[id]/100,armor:y.armor[id]/100}:undefined
    }
    if(this.ride==='tank' && this.pvp)return {health:this.armor[id]/plating,parts:plating}
    if(this.mode==='party')return (this.party.game===club || this.party.game===spots) && this.party.live && this.party.alive(id)?{health:this.party.lives[id]/2,parts:2}:undefined
    if(own && this.mode==='survival')return {health:this.health/this.horde.most,parts:this.horde.most}
    if(this.mode==='brawl')return this.brawl.live && this.brawl.fights(id)?{health:1-this.brawl.hurt[id]/4,armor:this.brawl.saves[id]/3,parts:4}:undefined
  }
  // What rides can stand on besides the scan, in the frame of the round.
  solids(){
    const out:Solid[]=[]
    this.arsenal.solids(out)
    if(this.mode==='stunt')this.stunts.solids(out)
    if(this.mode==='siege')this.siege.solids(out)
    if(this.course)this.rally.solids(out)
    if(this.mode==='party')this.party.solids(out)
    if(this.mode==='brawl')this.brawl.solids(this.elapsed,out)
    if(this.mode==='hill')this.hill.solids(this.elapsed,out)
    return out
  }
  // Ropes of the others. Each phone draws its own from the actual ride.
  strings(own:number,where:(id:number)=>T.Vector3|undefined){
    this.ropes.forEach((line,i)=>{
      const hook=this.arsenal.hooks[i]
      stretch(line,i!==own && hook.visible?where(i):undefined,hook.visible?hook.position:undefined)
    })
  }
  // Trails, paint and lava, on this phone's own scan. local takes the frame
  // of the round to the one of the map.
  scenery(map:World,cell:number,local?:Frame,where:(id:number)=>T.Vector3|undefined=id=>this.arena.players.find(p=>p.id===id)?.position){
    if(this.mode==='party')this.party.draw(this.elapsed,where)
    if(this.mode==='royale')this.royale.draw(this.elapsed,where,this.arena.faces)
    if(offers[this.mode])this.boons.draw(this.elapsed,where)
    if(this.mode==='tron')this.trails.draw()
    if(this.mode==='train')this.railway.draw(this.elapsed)
    // The host has looked already.
    if(this.course && local)this.rally.survey(new Site(map,cell,local))
    const floor=(x:number,y:number,z:number,up:number,down:number)=>{
      const p=local?project(local,{x,y,z}):{x,y,z},h=surface(map,cell,p.x,p.y,p.z,up,down)?.y
      return h===undefined?undefined:h-(local?.y??0)
    }
    this.arsenal.dress([0,1,2,3].map(i=>this.color(i)))
    if(this.mode==='paint')this.turf.dress(this.sided?[0,1,2,3].map(i=>this.color(i)):this.palette)
    if(this.mode==='tron')this.trails.dress(this.palette)
    if(this.mode==='train')this.railway.colors=this.palette
    if(this.mode==='rally' || this.mode==='party')for(const s of this.rally.slots)s.faces=this.arena.faces
    if(this.mode==='paint')this.turf.draw((x,y,z)=>floor(x,y,z,.12,.5))
    if(this.mode==='brawl')this.brawl.draw(this.elapsed)
  }
  private spot?:Site
  private site(map:World,cell:number){return this.spot?.map===map && this.spot.cell===cell?this.spot:this.spot=new Site(map,cell)}
  // What rides leave behind. Guests run this on the rides they see.
  trace(players:{id:number,position:T.Vector3,yaw?:number,motion?:Motion}[]){
    for(const p of players){
      const gone=this.arena.stunned(p.id) || p.motion?.rescue===2
      if(this.mode==='tron'){
        if(gone)this.trails.clear(p.id)
        else if(this.elapsed>1.5 && p.yaw!==undefined)this.trails.follow(p.id,p.position,p.yaw,this.elapsed,p.motion?.ghost)
      }else if(this.mode==='train'){
        if(p.motion?.rescue===2)this.railway.clear(p.id)
        else if(p.yaw!==undefined)this.railway.follow(p.id,p.position,p.yaw)
      }else if(this.mode==='paint' && !gone && !p.motion?.airborne && !p.motion?.ghost)this.turf.paint(p.id,p.position,(this.boons.has(p.id,power,this.elapsed)?1.7:1)*(this.ride==='robot'?.13:this.ride==='bike'?.11:.15))
    }
  }
  private lightTrails(){
    this.trails.reach=Math.min(7,2.4+this.elapsed*.09)
    this.trace(this.arena.players)
    for(const p of this.arena.players){
      const yaw=p.yaw??0,nose=p.position.clone().add(new T.Vector3(-.14*Math.sin(yaw),0,-.14*Math.cos(yaw))),from=this.before[p.id]
      this.before[p.id]=nose
      if(!from || from.distanceToSquared(nose)>.3**2 || this.arena.stunned(p.id) || this.arena.shielded(p.id) || p.motion?.ghost)continue
      const owner=this.trails.hit(from,nose,p.id)
      if(owner<0 || !this.arena.crash(p.id))continue
      this.trails.clear(p.id)
      const you=this.arena.practice,name=this.arena.name(p.id)
      if(owner===p.id){
        this.arena.scores[p.id]=Math.max(0,this.arena.scores[p.id]-1)
        this.flash(name+(you && !p.id?' hit your own wall':' hit their own wall'))
      }else{
        this.arena.scores[owner]+=this.arena.worth
        this.flash(name+' hit '+(you && !owner?'your':this.arena.name(owner)+'’s')+' wall')
      }
    }
  }
  // Some cover for tanks. Shells take it apart.
  private cover(base:T.Vector3,map:World,cell:number){
    const taken:T.Object3D[]=[]
    for(let i=0;i<6;i++){
      const p=spawn(base,map,cell,i%2===0,taken)??anywhere(base,map,cell,i%2===0,taken)
      if(!p)continue
      const mark=new T.Object3D()
      mark.position.copy(p)
      taken.push(mark)
      for(let k=0,top=p.clone();k<(i%3?2:3);k++){const o=this.arsenal.build(top,0,true);top=o.position.clone();top.y+=.05}
    }
    return taken.length
  }
  gunFor(id:number){
    // Boxing gloves, up in the air with someone in them.
    if(this.mode==='brawl')return this.brawl.carries(id)>=0?-3:-2
    if(!this.armed)return -1
    if(this.ride==='tank')return cannon
    if(this.mode==='royale')return this.royale.gun(id)
    return this.mode==='gunGame'?ladder[Math.min(5,Math.floor(this.arena.scores[id]/3))]:this.equipped?this.special[id].ammo?this.special[id].gun:this.arsenal.gun(id):this.arms[this.mode==='survival'?id:0].gun
  }
  get bonus(){return this.rings%5===4}
  // Now and then a few rings against the clock. The time comes from how far
  // apart they are and how fast the ride is, not from how well it goes.
  private far=0
  private rush={left:0,until:0}
  private hurry(){
    const {rush}=this,n=this.rings+1
    if(rush.left){
      if(this.elapsed>rush.until)rush.left=0
      else if(--rush.left)return ' · '+rush.left+' to go'
      else{this.points+=10;return ' · Rush done! +10'}
    }
    if(n%12 || this.limit-this.elapsed<15)return ''
    const seconds=Math.ceil(5*(this.far/n/rides[this.ride].pace[1]+.35))
    this.rush={left:5,until:this.elapsed+seconds}
    return ' · Rush! 5 rings in '+seconds+' s'
  }
  // Every third ring drifts from side to side once the first few are in.
  private drift=new T.Vector3()
  private home=new T.Vector3()
  private driftFrom=0
  private settle(map:World,cell:number,base:T.Vector3){
    const p=this.target.position,{drift}=this
    this.home.copy(p)
    this.driftFrom=this.elapsed
    drift.set(p.z-base.z,0,base.x-p.x).setLength(.27)
    const level=[-1,-.5,.5,1].every(s=>{const q=surface(map,cell,p.x+1.3*s*drift.x,p.y,p.z+1.3*s*drift.z,.08,.08);return q && Math.abs(q.y-p.y)<.05})
    if(this.rings<6 || this.rings%3 || !level)drift.setScalar(0)
  }
  get hurt(){return this.safeUntil-this.elapsed>.7}
  get message(){
    if(this.scouting && this.blocked)return this.scouting
    if(this.blocked)return this.teams?'Walk along the sides · Marking out the pitch':this.mode==='siege'?this.need:
      this.mode==='stunt'?'Walk around · The ramps need a run-up':this.mode==='brawl' || this.mode==='rally' || this.mode==='party' || this.mode==='royale' || this.mode==='hill'?this.need:'Walk around · Opening up the arena'
    if(this.target.visible && this.bonus)return 'Bonus ring · 2 points'
    return this.elapsed<this.noticeUntil && (this.noticeFor<0 || this.noticeFor===this.seat)?this.notice:''
  }
  // Whose phone this is, and who the note is for. -1 is everyone.
  seat=0
  private noticeFor=-1
  private need='Walk around · Opening up the arena'
  private equip(lab:Int16Array){
    for(const i of [1,2,3]){
      const word=Math.max(0,lab[armsAt-labAt+i-1])
      this.arms[i].gun=Math.min(guns.length-1,word&15)
      this.arms[i].ammo=word>>4
    }
  }
  // Somebody else sits here now.
  // The points and the team stay with the seat, unless told otherwise.
  vacate(id:number,keep=false){
    const {arena}=this,points=arena.scores[id],bits=1<<id,{joined,red}=arena
    arena.reset(id)
    if(!keep)this.seen.delete(id)
    if(keep){arena.scores[id]=points;arena.joined|=joined&bits;arena.red|=red&bits}
    this.arsenal.vacate(id,own(this.mode,this.ride))
    this.boons.drop(id)
    this.special[id].ammo=0
    if(this.mode==='survival'){this.arms[id].gun=0;this.arms[id].ammo=this.armed?guns[0].ammo:0}
  }
  private flash(text:string,seconds=.85,to=-1){
    // Something small for one player doesn't hide the news for everybody.
    if(to>=0 && this.noticeFor<0 && this.noticeUntil-this.elapsed>.5)return
    this.noticeFor=to
    this.notice=text
    this.noticeUntil=this.elapsed+seconds
  }
  // What it waits for before the start. A few seconds of looking around save
  // a game that is half behind a wall.
  scouting=''
  private scout(map:World,players:number){
    const reach=map instanceof Ground?map.reach:undefined,{radius,offset}=rides[this.ride]
    if(!reach || this.started || this.activeMs>2700)return ''
    // Every ride needs a few lengths of its own.
    const want=Math.max(1,players*(6*(radius+offset))**2)
    if(reach.ready && reach.size>=want)return ''
    return offers[this.mode] && this.rules.boons?'Warm-up · Grab the head start':'Warm-up · Have a drive around'
  }
  // One power-up lies at the edge of what is known. Whoever gets it starts
  // faster, and the way there shows the phones more of the room.
  private headStart=false
  private warmUp(map:World,player:T.Vector3,motion:Motion|undefined,party:(Pose & {id:number})[]){
    const reach=map instanceof Ground?map.reach:undefined,list=offers[this.mode]
    if(!list || !this.rules.boons || !reach?.ready)return
    const players=[{id:0,position:player,motion},...party]
    if(!this.headStart && reach.edges.length){
      const far=(p:T.Vector3)=>Math.min(...players.map(q=>q.position.distanceTo(p))),spots=reach.edges.filter(p=>far(p)<2.6).sort((a,b)=>far(b)-far(a))
      const at=spots[Math.floor(spots.length*.3*Math.random())]
      if(at && far(at)>.4){this.headStart=true;this.boons.leave(dash,at,0)}
    }
    const got=this.boons.update(0,'',players,()=>false,()=>false)
    if(got)this.flash((this.arena.practice && !got.id?'You have':this.arena.name(got.id)+' has')+' a head start',1.6)
    this.boons.animate(this.activeMs/1000)
  }
  // Tanks carry a shield that keeps everything off for a moment. A crawler
  // comes down so hard that whoever is close falls over.
  private spent=[0,0,0,0]
  // How long that takes to come back.
  get recharge(){return charges[this.rules.charge]}
  private power(id:number,at:T.Vector3){
    const tank=this.ride==='tank'
    // Clocks differ a little.
    if(!tank && this.ride!=='crawler' || this.elapsed<this.spent[id]+this.recharge-.5+(tank?domed:0))return
    this.spent[id]=this.elapsed
    if(tank){
      this.boons.kind[id]=shield
      this.boons.until[id]=this.elapsed+domed
      return
    }
    const close=(q:T.Vector3)=>Math.hypot(q.x-at.x,q.z-at.z)<shock && Math.abs(q.y-at.y)<.35
    if(this.mode==='paint')this.turf.paint(id,at,.34)
    if(this.pvp){if(!this.football)for(const p of this.arena.players)if(p.id!==id && close(p.position))this.arena.hit(id,p.id,this.mode==='deathmatch')}
    else{
      this.by=id
      for(const [i,e] of this.enemies.entries())if(e.visible && close(e.position))this.wound(i,3,at,true)
      this.by=-1
    }
  }
  ferry=new Ferry()
  private finds=new Finds()
  private get wheels(){return this.ride==='crawler' || this.ride==='bike'}
  // Into the hand it belongs in.
  private grab(id:number,kind:number){
    if(kind>=toolAt){
      this.arsenal.piece[id]=kind-toolAt
      // Good for once, so it's ready.
      if(this.wheels)this.arsenal.ready[id]=0
    }
    else{this.arsenal.pick[id]=Math.max(0,loadout.indexOf(kind));this.special[id].ammo=0}
  }
  // The ring flies to its next place, for everyone to see.
  private hop(base:T.Vector3,map:World,cell:number){
    const o=this.target,old=o.position.clone()
    this.trail.push(old)
    if(!this.place(o,base,map,cell,true)){o.visible=false;this.nextSpawn=0;return}
    const to=o.position.clone()
    o.position.copy(old)
    this.drift.setScalar(0)
    this.ferry.send(o,to,()=>this.settle(map,cell,base))
    this.flash('The ring moves on',1.2)
  }
  // Things that nobody can get to, for how long. What seemed to be floor can
  // turn out to be behind a wall once that has been scanned.
  private lostFor=new Map<T.Object3D,number>()
  // Guests that the scan of the host has inside a wall. They are not lined up
  // with it any more.
  adrift=0
  private driftFor=[0,0,0,0]
  private nextPatrol=0
  private patrol(map:World,base:T.Vector3,seconds:number){
    const reach=map instanceof Ground?map.reach:undefined
    if(!reach?.ready || reach.size<1 || (this.nextPatrol-=seconds)>0)return
    this.nextPatrol=.5
    const people=this.arena.players.filter(p=>p.id && !(this.arena.bots&(1<<p.id)))
    const {ferry}=this,lost=(o:T.Object3D,times=5)=>{
      const p=o.position
      let n=0
      if(o.visible && !ferry.busy(o) && reach.covers(p)){
        const was=this.lostFor.get(o)??0
        if(!reach.holds(p))n=was+1
        // The scan still shows a way, but only around many corners, and none
        // of the people is over there. Give it more time.
        else if(reach.roundabout(p) && !reach.sees(map as Ground,p) && !people.some(q=>q.position.distanceToSquared(p)<reach.size/9))n=was+.4
      }
      if(n)this.lostFor.set(o,n)
      else this.lostFor.delete(o)
      return n>=times
    }
    // The closest spot in the open.
    const open=(p:T.Vector3)=>reach.pick(p,{most:3.5,open:2})
    const fetch=(o:T.Object3D,done?:()=>void,times=5)=>{
      if(!lost(o,times))return false
      const to=open(o.position)
      this.lostFor.delete(o)
      if(to)ferry.send(o,to,done)
      else o.visible=false
      return true
    }
    if(lost(this.target) && this.world)this.hop(base,map,this.cell)
    for(const o of [this.supplies,this.medkit,...this.boons.orbs,...this.camps.pieces,...this.siege.gold,...this.mode==='party'?this.party.coins:[]])fetch(o)
    for(const l of this.royale.loot)if(!l.falling)fetch(l.o,()=>{l.floor=l.o.position.y})
    // Somewhere new comes by itself.
    for(const o of [...this.railway.loose,...this.railway.coal,...this.railway.stations])if(lost(o))o.visible=false
    if(this.course && this.rally.placed && this.rally.waits && lost(this.rally.start)){this.lostFor.clear();this.rally.redraw(this.elapsed)}
    if(this.course && this.rally.placed)for(const o of [this.rally.via,this.rally.finish])fetch(o,()=>this.rally.moved(o))
    if(this.teams && this.field.placed){
      const {field}=this
      for(const [i,f] of field.flags.entries())if(field.dropped&(1<<i) && fetch(f,undefined,3))this.flash('Flag delivery!',1.4)
      // Out of bounds. The next ball drops at midfield.
      if(field.ball.visible && lost(field.ball,4)){this.lostFor.delete(field.ball);field.restart(this.elapsed)}
      if(field.bases.map(b=>lost(b)).some(Boolean)){
        field.moveOut()
        this.flash('The bases are moving!',1.8)
      }
    }
    for(const k of this.stunts.kickers)if(lost(k.ramp))k.ramp.visible=k.hoop.visible=false
    if(this.mode==='siege' && this.siege.placed)for(const o of this.siege.portals)if(lost(o)){this.lostFor.delete(o);this.siege.shift(o,this.elapsed)}
    if(this.mode==='siege' && fetch(this.siege.core,()=>this.siege.moved(),8))this.flash('The crystal moves to a safer place',2)
    if(this.mode==='hill' && this.hill.placed){
      const {castle}=this.hill
      if(lost(castle)){this.lostFor.delete(castle);this.hill.moves=Math.min(this.hill.moves,this.elapsed+.6)}
    }
    this.adrift=0
    for(const p of this.arena.players){
      const at=p.position,out=p.id>0 && !(this.arena.bots&(1<<p.id)) && !p.motion?.airborne && !p.motion?.rescue && reach.covers(at) && !reach.holds(at)
      this.driftFor[p.id]=out?this.driftFor[p.id]+1:0
      if(this.driftFor[p.id]<5)continue
      this.adrift|=1<<p.id
    }
  }
  // Whoever drops out stands still for a second, since it may be no more than
  // a hiccup. Then the ride hangs in the air, out of reach, until the
  // connection is back or someone else takes the seat.
  private seen=new Map<number,{p:Pose & {id:number},at:number}>()
  private missed(party:(Pose & {id:number})[]){
    for(const p of party)if(!(this.arena.bots&(1<<p.id)))this.seen.set(p.id,{p,at:this.activeMs})
    const gone=[...this.seen.values()].filter(({p,at})=>this.activeMs-at<4000 && !party.some(q=>q.id===p.id) && this.arena.joined&(1<<p.id))
    return gone.length?[...party,...gone.map(({p,at})=>({...p,motion:{velocity:new T.Vector3(),boost:false,descending:false,rescue:this.activeMs-at>1000?3:p.motion?.rescue} as Motion}))]:party
  }
  // Real elapsed XR time drives the clock. Cap motion on slow frames, and
  // exclude placement, menus and hidden sessions via pause().
  update(timestamp:number,player:T.Vector3,base:T.Vector3,map:World,cell:number,motion?:Motion,party:(Pose & {id:number})[]=[]){
    if(this.finished || this.mode==='free')return
    // Whether a ride is in the air, and how it is turned, comes with its pose.
    for(const p of party)if(p.motion){p.motion.airborne=!!p.airborne;p.motion.pivot=p.pivot}
    if(this.pvp)party=this.missed(party)
    const delta=this.last===undefined?0:Math.max(0,timestamp-this.last)
    this.last=timestamp
    this.activeMs+=delta
    const time=this.activeMs
    const seconds=delta/1000
    if(this.started && !this.field.waiting)this.elapsed+=seconds
    if(!this.teams && this.timed && this.finished){this.elapsed=this.limit;return}
    this.world=map
    this.cell=cell
    const waited=!!this.scouting
    this.scouting=this.scout(map,party.length+1)
    if(waited)this.blocked=false
    if(this.scouting){this.blocked=true;this.warmUp(map,player,motion,party);return}
    if(map instanceof Ground && map.reach)base=map.reach.middle(base)
    this.patrol(map,base,seconds)
    this.arena.worth=this.frenzy?2:1
    if(this.elapsed>=this.traceUntil)for(const beam of this.beams)beam.visible=false
    if(this.mode!=='survival'){
      this.arena.update(this.elapsed,[{id:0,position:player,motion,yaw:motion?.yaw},...party],this.mode==='paint' || this.pvp && !this.football && this.mode!=='rally' && this.mode!=='party' && this.mode!=='brawl' &&
        !this.field.breakUntil && this.ride==='crawler',this.mode==='deathmatch')
    }
    this.boons.safe=this.arena.settled
    if(this.arena.back)for(const id of [0,1,2,3])if(this.arena.back&(1<<id))this.flash('Back in the game',1.2,id)
    if(this.rules.base && applies('base',this.mode) && !this.teams && this.started){
      const seats=[0,1,2,3].filter(i=>this.arena.joined&(1<<i)),{hill}=this
      this.camps.place(this.elapsed,this.sided?[0,1]:seats,[...this.arsenal.islands.filter(o=>o.visible).map(o=>({p:o.position,r:.1})),
        ...hill.placed?[{p:hill.castle.position,r:hill.half*1.42+.1}]:[]],()=>spawn(base,map,cell,true,[]))
    }
    if(this.mode==='deathmatch' || this.mode==='gunGame'){
      this.started=true
    }else if(this.mode==='hill'){
      const {hill}=this,need=hill.update(this.elapsed,Math.min(seconds,.08),this.arena,base,this.site(map,cell),this.camps.pieces.filter(o=>o.visible).map(o=>o.position),T.MathUtils.clamp(this.limit/3,20,45))
      // It moves within seconds. The clock only waits for the first one.
      this.blocked=!!need && !this.started
      if(need)this.need=need
      this.started||=hill.placed
      if(hill.notice){this.flash(hill.notice,1.6);hill.notice=''}
    }else if(this.mode==='tanks'){
      if(!this.started && time>=this.nextSpawn){this.nextSpawn=time+500;this.started=this.cover(base,map,cell)>0}
      this.blocked=!this.started
    }else if(this.mode==='tron'){
      this.started=true
      this.lightTrails()
    }else if(this.mode==='paint'){
      if(!this.turf.placed)this.turf.start(base)
      this.started=true
      this.trace(this.arena.players)
      this.arena.scores=[...this.turf.counts]
    }else if(this.mode==='rally'){
      const need=this.rally.update(this.elapsed+(this.started?0:time/1000),Math.min(seconds,.08),this.arena,base,this.site(map,cell))
      this.blocked=!!need
      if(need)this.need=need
      this.started||=this.rally.placed
      if(this.rally.notice){this.flash(this.rally.notice,2.2);this.rally.notice=''}
    }else if(this.mode==='party'){
      this.started=true
      const need=this.party.update(this.elapsed,Math.min(seconds,.08),this.arena,base,this.site(map,cell))
      this.blocked=!!need
      if(need)this.need=need
      if(this.party.notice){this.flash(this.party.notice,2.2);this.party.notice=''}
    }else if(this.mode==='royale'){
      const y=this.royale,need=y.update(this.elapsed+(this.started?0:time/1000),Math.min(seconds,.08),this.arena,base,this.site(map,cell))
      this.blocked=!!need
      if(need)this.need=need
      if(!this.started && y.stage!=='setup'){
        // The clock starts with the plane.
        this.started=true
        this.elapsed=time/1000
      }
      if(y.got){this.flash(y.got.text,1.1,y.got.id);y.got=undefined}
      if(y.notice){this.flash(y.notice,2);y.notice=''}
    }else if(this.mode==='train'){
      this.trace(this.arena.players)
      this.railway.update(time/1000,Math.min(seconds,.08),this.arena,base,this.site(map,cell))
      this.started||=this.railway.placed
      this.blocked=!this.started
      if(this.railway.notice){this.flash(this.railway.notice,1.8);this.railway.notice=''}
    }else if(this.mode==='brawl'){
      this.started=true
      const {brawl}=this,need=brawl.update(this.elapsed,Math.min(seconds,.08),this.arena,base,this.site(map,cell))
      this.blocked=!!need
      if(need)this.need=need
      if(brawl.notice){this.flash(brawl.notice,2.2);brawl.notice=''}
    }else if(this.mode==='stunt'){
      const players=this.arena.players
      this.stunts.update(time/1000,Math.min(seconds,.08),players,base,map,cell,t=>{
        this.points+=t.points
        this.arena.scores[t.id]+=t.points
        this.flash((t.id?this.arena.name(t.id)+' · ':'')+(t.dared?'Dare done! ':'')+trickName(t)+(t.points?' · +'+t.points:''))
      },(id,n)=>{this.points+=n;this.arena.scores[id]+=n})
      this.started||=this.stunts.placed
      this.blocked=!this.started
    }else if(this.mode==='siege'){
      if(this.siege.placed || time>=this.nextSpawn){
        if(!this.siege.placed)this.nextSpawn=time+300
        const need=this.siege.update(this.elapsed,Math.min(seconds,.08),this.arena.players,base,map,cell)
        this.started||=!need
        this.blocked=!!need
        if(need)this.need=need
        this.points=this.siege.kills
        if(this.siege.notice){this.flash(this.siege.notice);this.siege.notice=''}
      }else this.blocked=true
    }else if(this.teams){
      this.field.place(time,base,map,cell,this.football)
      const {former}=this.field
      if(former && this.field.placed){
        // Two drones bring the bases over, and the flags with them.
        this.field.former=undefined
        this.field.bases.forEach((b,i)=>{
          const to=b.position.clone(),f=this.field.flags[i]
          b.position.copy(former[i])
          f.position.copy(b.position)
          this.ferry.send(b,to,()=>f.position.copy(to),f)
        })
      }
      for(const [i,b] of this.field.bases.entries())if(this.ferry.busy(b)){
        this.field.flags[i].position.copy(b.position)
        this.field.goals[i].position.copy(b.position)
      }
      this.started=this.field.placed
      this.blocked=!this.started
      this.field.waiting=!party.some(p=>this.arena.team(p.id)!==this.arena.team(0))
      this.field.update(this.elapsed,seconds,this.limit,this.arena,this.football)
      if(this.field.notice){this.flash(this.field.notice,2);this.field.notice=''}
    }else if(this.timed){
      // A ride on a table shouldn't take the rings up there with it.
      const reach=map instanceof Ground?map.reach:undefined
      if(party.length && reach?.ready && reach.size>1 && base.y>reach.heart.y+.25)base=reach.heart
      const last=this.trail.at(-1)
      // With others around it isn't about where one of them has been.
      if(!party.length && (!last || base.distanceToSquared(last)>.32**2))this.trail.push(base.clone())
      if(this.target.visible && this.drift.x+this.drift.z)this.target.position.copy(this.home).addScaledVector(this.drift,Math.sin((this.elapsed-this.driftFrom)*1.7))
      const winner=this.target.visible && !this.ferry.busy(this.target)?this.claim(this.target):undefined
      if(winner){
        this.trail.push(this.target.position.clone())
        let value=this.bonus?2:1,extra=''
        if(this.mode==='trial'){
          // Style points for flying through and for keeping up the pace.
          this.streak=this.elapsed<this.streakUntil?this.streak+1:1
          this.streakUntil=this.elapsed+8
          if(winner.position.y-this.target.position.y>.09){value++;extra=' · Airborne'}
          if(this.streak>=3){value++;extra+=' · Streak ×'+this.streak}
          extra+=this.hurry()
        }
        value*=this.arena.worth
        this.rings++
        this.points+=value
        this.arena.scores[winner.id]+=value
        this.flash(this.pvp?this.arena.practice && !winner.id?'You scored':this.arena.name(winner.id)+' scored':'+'+value+(value===1?' point':' points')+extra,extra.includes('Rush')?2.4:undefined)
        this.target.visible=false
        this.nextSpawn=0
      }
      // After a drop, do not strand the next ring on the tabletop.
      if(this.target.visible && this.target.position.y-base.y>.45)this.target.visible=false
      // Nobody could get to it, perhaps because of furniture or a hole in
      // the scan. Offer another one instead of letting the clock run out.
      // Nobody gets any closer either, once it is hopeless.
      if(this.target.visible && !this.ferry.busy(this.target)){
        const d=Math.min(...this.arena.players.map(p=>p.position.distanceTo(this.target.position)))
        if(time-this.placedAt<100 || d<this.closest-.1){this.closest=d;this.closerAt=time}
      }
      if(this.target.visible && !this.ferry.busy(this.target) && (time-this.closerAt>5000 || time-this.placedAt>20000)){
        this.placedAt=this.closerAt=time
        this.closest=Infinity
        this.hop(base,map,cell)
      }
      if(!this.target.visible && time>=this.nextSpawn){
        const from=party.length && winner?this.trail.at(-1)!:base
        if(this.place(this.target,from,map,cell,true)){this.placedAt=time;this.far+=from.distanceTo(this.target.position);this.settle(map,cell,from)}
        this.nextSpawn=time+350
      }
      this.blocked=!this.target.visible
      if(this.target.visible){
        this.started=true
      }
    }else{
      this.survive(time,Math.min(seconds,.08),player,base,map,cell,motion,party)
    }
    if(this.mode==='survival')this.arena.players=[{id:0,position:player,motion},...party]
    if(this.started && (offers[this.mode] && this.rules.boons || this.mode==='survival') && !this.field.waiting && !this.field.breakUntil){
      const got=this.boons.update(this.elapsed,this.mode,this.arena.players,id=>this.arena.stunned(id),(o,near)=>this.place(o,near,map,cell,true))
      if(got)this.unpack(got.id,got.kind)
    }
    if(this.started && !this.field.waiting && !this.field.breakUntil){
      const got=this.finds.update(this.elapsed,this.royale.loot,this.mode,this.ride,this.arena.players,id=>!this.arena.stunned(id) && !this.arena.walking(id),
        (id,kind)=>kind>=toolAt?this.arsenal.piece[id]===kind-toolAt:!!this.special[id].ammo || this.arsenal.gun(id)===kind,(o,near)=>this.place(o,near,map,cell,true))
      if(got)this.grab(got.id,got.kind)
    }
    this.ferry.update(Math.min(seconds,.08))
    this.arsenal.update(this.elapsed,Math.min(seconds,.08),this.fight(map,cell))
    this.animate()
    // A rolling scan can remove or refine the surface under a piece.
    if(time>=this.nextCheck){
      this.nextCheck=time+500
      for(const o of [this.target,this.supplies,this.medkit]){
        if(!o.visible || this.ferry.busy(o))continue
        const {x,y,z}=o.position
        const p=surface(map,cell,x,y,z,.12,.12)
        if(p)o.position.copy(p)
        // A missing patch alone should not erase a checkpoint or pickup.
        else if((gapFloor(o.position,map,cell)??y)<y-.13 || base.distanceToSquared(o.position)>3.5**2)o.visible=false
      }
    }
  }
  private claim(o:T.Object3D){
    return this.arena.players.filter(p=>!this.arena.stunned(p.id) && this.near(p.position,o,.23))
      .sort((a,b)=>a.position.distanceToSquared(o.position)-b.position.distanceToSquared(o.position) || a.id-b.id)[0]
  }
  private fight(world:World,cell:number):Fight{
    return {world,cell,players:this.arena.players,
      targets:owner=>this.mode==='brawl'?this.arena.players.filter(p=>p.id!==owner && this.brawl.fights(p.id)):this.mode==='royale'?this.arena.players.filter(p=>p.id!==owner && this.royale.fights(p.id) && !this.arena.stunned(p.id)):this.pvp?this.arena.players.filter(p=>p.id!==owner && !this.arena.allies(owner,p.id) && !this.arena.stunned(p.id)):
        this.enemies.flatMap((e,id)=>e.visible?[{id,position:e.position,size:this.bulk(id)}]:[]),
      strike:(owner,id,from,kind)=>{
        if(this.mode==='royale'){this.royale.strike(id,owner,kind,this.arena);return}
        if(this.mode==='brawl'){
          const p=this.arena.players.find(p=>p.id===id)
          if(p)this.brawl.blast(id,from,p.position,owner,this.elapsed)
          return
        }
        if(this.pvp){
          if(this.ride==='tank' && !this.pierce(owner,id,from))return
          this.arena.hit(owner,id,this.mode==='deathmatch' || this.mode==='tanks')
        }else if(this.mode==='siege')this.wound(id,3)
        else if(kind==='bolt')this.wound(id,punch.bolt,from)
        else{this.by=owner;this.wound(id,punch[kind],from,kind!=='ball');this.by=-1}
      }}
  }
  // Armor is thinnest at the back. Returns whether it is gone.
  private pierce(owner:number,id:number,from:T.Vector3){
    const p=this.arena.players.find(p=>p.id===id)
    if(!p || this.arena.shielded(id) || this.arena.stunned(id))return false
    const yaw=p.yaw??0,x=from.x-p.position.x,z=from.z-p.position.z,d=Math.hypot(x,z)
    const rear=d>.02 && (x*Math.sin(yaw)+z*Math.cos(yaw))/d>.6
    if(this.arena.guard(id))return false
    this.armor[id]-=(rear?2:1)+Number(this.boons.has(owner,power,this.elapsed))
    if(this.armor[id]>0){
      this.flash(rear?'Rear hit!':'Hit',.85,owner)
      return false
    }
    this.armor[id]=plating
    return true
  }
  // Returns whether that was the end of it.
  private wound(i:number,damage=1,from?:T.Vector3,heavy=false){
    const e=this.enemies[i]
    if(!e.visible)return false
    if(this.mode==='siege')return this.siege.hurt(i,1.5*damage,this.elapsed)
    return this.harm(i,damage,from,heavy)
  }
  private animate(){
    if(this.teams)this.field.animate(this.elapsed)
    const own=this.arena.walking(this.seat)?this.camp(this.seat):undefined
    this.camps.animate(this.elapsed,this.sided?teamColors:this.palette,own,this.color(this.seat))
    this.keepLabel.hide()
    if(this.mode==='hill' && this.hill.placed){
      const {hill}=this,ids=[0,1,2,3].filter(i=>hill.inside&(1<<i)),alone=ids.length>0 && ids.every(i=>i===ids[0] || this.sided && this.arena.team(i)===this.arena.team(ids[0]))
      hill.animate(this.elapsed,alone?this.color(ids[0]):undefined)
      const left=hill.moves-this.elapsed
      // The last seconds before it moves. Its flag shows whose it is.
      this.keepLabel.set(left<6 && left>0?String(Math.ceil(left)):'')
      this.keepLabel.o.position.copy(hill.castle.position).y+=.6*hill.half/.5
    }
    for(const [i,b] of this.boards.entries()){
      const {hoop}=this.stunts.kickers[i],sign=this.signs[i]
      sign.set(this.mode==='stunt' && hoop.visible?dares[this.stunts.dare].text:'','#ffd76a')
      sign.o.position.copy(hoop.position).y+=hoopHeight+hoopRadius+.05
      if(!this.teams || !this.field.stands){b.hide();continue}
      b.set(String(this.field.score[i]),i?'#ff8a98':'#7fdcff')
      b.o.position.copy(this.field.bases[i].position).y+=.54
    }
    this.arsenal.animate(this.elapsed)
    this.boons.animate(this.elapsed)
    if(this.mode!=='royale')for(const [i,l] of this.royale.loot.entries())if(l.o.visible)l.dress(this.elapsed,i)
    this.ferry.animate(this.elapsed)
    if(this.mode==='stunt')this.stunts.animate(this.elapsed)
    if(this.mode==='siege')this.siege.animate(this.elapsed)
    if(this.mode==='survival'){this.horde.animate(this.elapsed);this.horde.bars(this.ride==='crawler')}
    if(this.course)this.rally.animate(this.elapsed)
    else if(this.mode==='party')this.rally.hide()
    if(this.mode==='train')this.railway.animate(this.elapsed)
    if(this.mode==='royale')this.royale.animate(this.elapsed)
    if(this.target.visible){
      this.target.scale.setScalar(this.bonus?1.12+.09*Math.sin(this.elapsed*9):1)
      this.target.children[2].rotation.y=this.elapsed*3
      this.target.children[2].position.y=.22+.035*Math.sin(this.elapsed*6)
    }
  }
  private styleBeam(beam:ReturnType<typeof tracer>){
    beam.material.color.setHex(guns[this.traceGun].color)
    const size=this.traceGun===3?4:this.traceGun===5?2:1
    beam.scale.x=beam.scale.y=size
  }
  act(action:Action,player:T.Vector3,yaw:number,id=0,aim?:T.Vector3,past?:Past){
    this.arsenal.pace=this.gear.pace=pace(this.rules)
    if(this.finished || this.arena.stunned(id) || this.field.waiting || this.field.breakUntil)return
    if(this.mode==='royale'){
      const y=this.royale
      if(action==='pass'){
        if(this.world && !y.jump(id,this.elapsed,this.site(this.world,this.cell)))this.flash('Not here · wait a moment',.8,id)
      }else if(y.ghost(id)){
        this.bomb(id,action,aim,7)
      }else if(!y.fights(id) || y.has(y.gliding,id))return
      else if(action==='fire')this.shoot(player,yaw,id,aim,past)
      else if(action==='grenade')y.swap(id)
      else if(action==='trap' && this.world)this.arsenal.wall(id,player,yaw,this.world,this.cell,this.elapsed)
      return
    }
    if(action==='power'){this.power(id,player);return}
    if(this.mode==='brawl'){
      const y=this.brawl
      if(y.ghost(id))this.bomb(id,action,aim,3)
      else if(action==='fire')y.punch(id,player,yaw,this.elapsed,this.arena)
      else if(action==='trap')y.grab(id,player,yaw,this.elapsed,this.arena)
      else if(action==='pass')y.wriggle(id)
      return
    }
    if(this.mode==='party'){
      if(action.startsWith('pick'))this.party.vote(id,Number(action[4]))
      else if(action==='trap' && this.party.haunts(id) && this.elapsed>=this.arsenal.ready[id] && this.party.haunt(aim,this.elapsed))this.arsenal.ready[id]=this.elapsed+4
    }else if(this.mode==='rally'){
      const {rally}=this
      if(action==='trap'){
        // A guest looks at the floor through its own scan.
        const local=!id || !!(this.arena.bots&(1<<id)) || !!aim && !!this.world && !!surface(this.world,this.cell,aim.x,aim.y,aim.z,.06,.06)
        rally.place(id,aim,local && this.world?this.site(this.world,this.cell):undefined)
      }else if(action==='grenade')rally.rotate(id)
      else if(action==='pass')rally.skip(id)
      else if(action.startsWith('pick'))rally.pick(id,Number(action[4]))
    }else if(this.mode==='train'){
      if(action==='pass')this.railway.honk(id,player,this.activeMs/1000)
    }else if(this.football && (action==='fire' || action==='pass'))this.field.kick(this.arena,id,player,yaw,action==='pass',this.elapsed)
    else if(action==='fire')this.shoot(player,yaw,id,aim,past)
    else if(this.equipped && action.startsWith('pick'))this.arsenal.piece[id]=Math.min(ropeTool,Number(action[4]))
    else if(this.equipped){
      if(action==='trap' && this.ride==='robot'){
        if(this.special[id].ammo)this.special[id].ammo=0
        else this.arsenal.swap(id)
      }
      else if(!this.world)return
      else if(action==='trap')this.arsenal.wedge(id,player,yaw,this.world,this.cell,this.elapsed)
      else if(action==='grenade'){
        const was=this.arsenal.ready[id]
        this.arsenal.raise(id,player,yaw,this.world,this.cell,this.fight(this.world,this.cell),this.elapsed)
        if(this.wheels && this.arsenal.ready[id]!==was)this.arsenal.piece[id]=ownTool
      }
    }else if(this.mode==='paint'){
      if(action==='grenade' && this.elapsed>=this.arsenal.ready[id]){
        const at=aim && aim.distanceTo(player)<1.7?aim:player.clone().add(new T.Vector3(-.6*Math.sin(yaw),0,-.6*Math.cos(yaw)))
        this.turf.paint(id,at,.36)
        // Right in the face.
        for(const p of this.arena.players)if(Math.hypot(p.position.x-at.x,p.position.z-at.z)<.24 && Math.abs(p.position.y-at.y)<.3)this.arena.hit(id,p.id,false)
        this.arsenal.ready[id]=this.elapsed+6*this.arsenal.pace
      }
    }else if(this.mode==='siege'){
      if(action==='trap' && this.world)this.siege.build(id,aim,this.world,this.cell)
      else if(action==='grenade')this.siege.cycle(id)
      else if(action.startsWith('pick'))this.siege.choose(id,Number(action[4]))
      else if(action==='pass')this.siege.early(this.elapsed)
    }
    else if(this.mode==='survival' && action.startsWith('pick'))this.choose(id,Number(action[4]))
    else if(this.mode==='survival' && this.world){
      this.gear.use(action,this.elapsed,player,yaw,this.world,this.cell,id)
      if(action==='trap' && this.wheels)this.arsenal.piece[id]=ownTool
    }
  }
  // Out, but not without a say.
  private bomb(id:number,action:Action,aim:T.Vector3|undefined,rest:number){
    if(action!=='trap' && action!=='fire' || !(this.mode==='brawl'?this.brawl:this.royale).live || !aim || !this.world || this.elapsed<this.arsenal.ready[id])return
    this.arsenal.ready[id]=this.elapsed+rest
    this.arsenal.shoot(11,aim.clone().add(new T.Vector3(0,1.3,0)),0,id,this.fight(this.world,this.cell),aim)
  }
  // On to others close to the last one, three at most.
  private leap<P extends {id:number,position:T.Vector3}>(hits:P[],all:P[]){
    while(hits.length && hits.length<4){
      const last=hits.at(-1)!.position
      const next=all.filter(e=>!hits.some(h=>h.id===e.id) && e.position.distanceTo(last)<.8)
        .sort((a,b)=>a.position.distanceToSquared(last)-b.position.distanceToSquared(last))[0]
      if(!next)return
      hits.push(next)
    }
  }
  // How often in a row there was no spot around the players.
  private cramped=0
  private place(o:T.Object3D,base:T.Vector3,map:World,cell:number,far:boolean){
    const taken=[...this.enemies,this.medkit,this.supplies],trail=o===this.target?this.trail:undefined
    let p=spawn(base,map,cell,far,taken,trail)
    if(p)this.cramped=0
    else if(++this.cramped>4)p=anywhere(base,map,cell,far,taken,trail)
    if(!p)return false
    o.position.copy(p)
    o.visible=true
    return true
  }
  private near(player:T.Vector3,o:T.Object3D,radius:number){
    const p=o.position
    return Math.abs(player.y-p.y)<.24 && (player.x-p.x)**2+(player.z-p.z)**2<radius**2
  }
  private tug=new T.Vector3()
  private kills=0
  // Who gets the credit, or -1 for a turret.
  private by=-1
  private pulse=0
  private burned=0
  private progress=0
  private began=0
  private dazed=new Float64Array(cap)
  private legs=Array.from({length:cap},()=>new Spring())
  private shields=new Float64Array(cap)
  private bossRest=0
  private bulk(i:number){
    return this.mode==='siege'?1:this.ride==='crawler'?horde.wrecks[this.horde.cars[i].kind].size:horde.zombies[this.horde.bodies[i].kind].size
  }
  private kindOf(i:number){return this.ride==='crawler'?this.horde.cars[i].kind:this.horde.bodies[i].kind}
  // Whoever has lost track or can't be placed anymore comes back later.
  private regroup(){
    if(this.mode!=='survival')return
    const back=this.enemies.flatMap((e,i)=>e.visible?[this.kindOf(i)]:[])
    this.horde.queue.unshift(...back)
    this.horde.boss=-1
    this.horde.act='walk'
  }
  // Returns whether it is gone for good.
  private harm(i:number,damage:number,from?:T.Vector3,heavy=false){
    const {horde:h}=this,e=this.enemies[i],p=e.position,wheels=this.ride==='crawler',kind=this.kindOf(i)
    if(!wheels && kind===horde.riot && this.shields[i]>0 && from){
      const x=from.x-p.x,z=from.z-p.z,d=Math.hypot(x,z)
      if(heavy){this.shields[i]=0;h.bare|=1<<i}
      else if(d<.05 || (x*Math.sin(e.rotation.y)+z*Math.cos(e.rotation.y))/d>.35){
        this.shields[i]-=damage
        if(this.shields[i]<=0){h.bare|=1<<i;this.flash('Shield broken',.85,this.by)}
        else this.flash('Blocked · get around it',.85,this.by)
        return false
      }
    }
    damage*=h.damage*(this.by>=0 && this.boons.has(this.by,power,this.elapsed)?2:1)
    const left=wheels?this.rivals[i].durability-=damage:this.toughness[i]-=damage
    this.progress=this.elapsed
    this.wear(i,left)
    if(i===h.boss)h.hp=Math.max(0,left)
    if(left>0){
      if(i!==h.boss && kind===horde.brute && !wheels)this.flash('Brute · keep shooting',.85,this.by)
      return false
    }
    this.fall(i)
    return true
  }
  private wear(i:number,left:number){this.horde.wear[i]=left>=this.sound[i]?0:T.MathUtils.clamp(Math.round(8*(1-left/this.sound[i])),1,7)}
  private fall(i:number){
    const {horde:h}=this,e=this.enemies[i],p=e.position,wheels=this.ride==='crawler',kind=this.kindOf(i)
    e.visible=false
    this.kills++
    if(this.by>=0)this.arena.scores[this.by]++
    this.progress=this.elapsed
    this.leavings(p)
    this.points+=(wheels?horde.wrecks:horde.zombies)[kind].points
    if(i===h.boss){
      h.boss=-1
      h.act='walk'
      this.flash((wheels?horde.wrecks:horde.zombies)[kind].name+' defeated!',2.4)
    }
    if(wheels)return
    if(kind===horde.splitter)for(const s of [-1,1]){
      const to=p.clone().add(new T.Vector3(s*.09*Math.cos(e.rotation.y),0,-s*.09*Math.sin(e.rotation.y)))
      if(!this.join(horde.runner,to,.35))h.queue.push(horde.runner)
    }
    if(kind===horde.bomber)this.burst(p.clone(),false)
  }
  // Every so often something useful stays behind. The longer it takes, the
  // more likely it gets.
  private luck=0
  private leavings(p:T.Vector3){
    if(this.horde.calm || Math.random()>.02+.012*this.luck++)return
    const kinds=[nuke,freeze,power,dash,...this.armed && this.ride!=='tank'?[refill,refill]:[]]
    this.luck=0
    this.boons.leave(kinds[Math.floor(Math.random()*kinds.length)],p,this.elapsed)
  }
  private unpack(id:number,kind:number){
    const who=this.arena.practice && !id || this.mode==='survival' && !this.crew?'':this.arena.name(id)+' · '
    if(kind===box){
      const s=this.special[id]
      s.gun=specials[Math.floor(Math.random()*specials.length)]
      s.ammo=Math.max(3,Math.ceil(guns[s.gun].ammo*.6))
      this.flash(guns[s.gun].name+'!',1.4,id)
    }else if(kind===nuke){
      this.flash(who+'Nuke!',1.6)
      this.by=id
      for(const [i,e] of this.enemies.entries())if(e.visible)this.wound(i,i===this.horde.boss?6:99,undefined,true)
      this.by=-1
    }else if(kind===freeze){
      this.flash(who+'Frozen!',1.6)
      for(const [i,e] of this.enemies.entries())if(e.visible){
        this.horde.chill(i,this.elapsed+7)
        if(i!==this.horde.boss)this.dazed[i]=Math.max(this.dazed[i],this.elapsed+3.5)
      }
    }else if(kind===refill){
      for(const a of this.arms)a.ammo=Math.max(a.ammo,Math.round(guns[a.gun].ammo*(1+.5*this.horde.perks.pockets)))
      this.flash('Full ammo for everyone',1.4)
    }
  }
  // Into the game, right here. False if the pool is full.
  private join(kind:number,at:T.Vector3,wait=0){
    const i=this.enemies.findIndex(e=>!e.visible)
    if(i<0)return false
    this.enemies[i].position.copy(at)
    this.enemies[i].visible=true
    this.enlist(i,kind)
    this.dazed[i]=this.elapsed+wait
    return true
  }
  private enlist(i:number,kind:number){
    const {horde:h}=this,wheels=this.ride==='crawler',e=this.enemies[i],crew=1+this.crew
    ;(e as Toy).userData.variant=kind
    this.heights[i]=e.position.y
    this.stalled[i]=this.stopped[i]=0
    this.fuse[i]=h.chilled[i]=0
    // The very first one gives everybody time to look around.
    const first=h.wave===1 && this.elapsed-this.began<1
    this.dazed[i]=first && !wheels?this.elapsed+1.2:0
    this.reach[i]=this.elapsed+1.5+Math.random()
    h.lit&=~(1<<i);h.bare&=~(1<<i)
    this.shields[i]=kind===horde.riot?3:0
    let hits=h.hits(kind,crew,wheels)*(this.ride==='tank' && this.horde.wave>3?1.3:1)
    if(wheels?kind===horde.king:horde.isBoss(kind)){
      // One that got lost comes back with its wounds.
      h.full=hits
      if(h.hp>0)hits=Math.min(h.hp,hits)
      h.hp=hits
      h.boss=i
      h.begin('walk',this.elapsed)
      this.bossRest=this.elapsed+3
    }
    this.toughness[i]=this.sound[i]=hits
    h.wear[i]=0
    if(wheels){
      this.horde.cars[i].dress()
      this.rivals[i].start(e,this.playing[0]?.position??e.position,hits,first?2.5:.5)
    }
  }
  private crew=0
  private team:{id:number,position:T.Vector3,yaw:number}[]=[]
  private playing:{id:number,position:T.Vector3,motion?:Motion}[]=[]
  private fuse=new Float64Array(cap)
  private reach=new Float64Array(cap)
  private lobs=this.horde.acid.map(o=>({o,v:new T.Vector3()}))
  private ouch(text:string){
    if(this.elapsed<this.safeUntil || this.finished)return false
    this.health--
    // Time to turn around for the crawler, to step aside on foot.
    this.safeUntil=this.elapsed+(this.ride==='crawler'?2.2:1.15)
    this.flash(text+' −1 health')
    return true
  }
  // A bomber. It hurts everyone around, but one shot in time only others.
  private burst(p:T.Vector3,players:boolean){
    this.gear.boom(p,this.elapsed)
    for(const [i,e] of this.enemies.entries())if(e.visible && e.position.distanceTo(p)<.45)this.wound(i,4,p,true)
    if(players && this.playing.some(q=>q.position.distanceTo(p)<.38))this.ouch('Boom!')
  }
  // One reward each, between two waves.
  private choose(id:number,n:number){
    const {horde:h}=this,card=h.cards[n],who=this.team.find(p=>p.id===id)
    if(!who || !h.calm || card===undefined || h.chosen&(1<<id))return
    const {name,gun}=horde.wares[card],{position:player,yaw}=who
    if(card===horde.sentry){
      if(!this.world || !this.arsenal.sentry(player,yaw,this.world,this.cell,75)){this.flash('No room here · turn around',1.2,id);return}
    }else if(card===horde.coil || card===horde.burner){
      const pool=card===horde.coil?h.coils:h.burners,at=this.world && surface(this.world,this.cell,player.x-.3*Math.sin(yaw),player.y,player.z-.3*Math.cos(yaw),.16,.4)
      if(!at){this.flash('No room here · turn around',1.2,id);return}
      const o=pool.find(o=>!o.visible)??[...pool].sort((a,b)=>h.posts.get(a)!-h.posts.get(b)!)[0]
      o.position.copy(at)
      o.visible=true
      h.posts.set(o,this.elapsed+75)
    }else if(gun!==undefined)this.arm(id,gun)
    else if(card===horde.aid)this.health=h.most
    else h.gain(card)
    if(card===horde.heart)this.health++
    if(card===horde.hands)this.gear.haste=.5**h.perks.hands
    h.chosen|=1<<id
    this.flash((id?this.arena.name(id)+' · ':'')+name,1.6)
  }
  private arm(id:number,gun:number){
    this.arms[id].gun=gun
    this.arms[id].ammo=Math.round(guns[gun].ammo*(1+.5*this.horde.perks.pockets))
  }
  private survive(time:number,dt:number,host:T.Vector3,base:T.Vector3,map:World,cell:number,drive:Motion|undefined,party:(Pose & {id:number})[]){
    const derby=this.ride==='crawler',{horde:h}=this
    this.crew=party.length
    this.arena.joined=1
    for(const p of party)this.arena.joined|=1<<p.id
    this.team=[{id:0,position:host,yaw:drive?.yaw??0},...party.map(p=>({id:p.id,position:p.position,yaw:p.yaw??0}))]
    // A ride on the rescue hook can't collect anything or be hit.
    const playing=this.playing=[{id:0,position:host,motion:drive},...party].filter(p=>!aloft(p.motion))
    if(this.impact.visible){
      const t=(this.elapsed-this.impactTime)/.23
      this.impact.visible=t<1
      this.impact.scale.setScalar(.45+1.35*t)
      this.impact.rotation.y=t*.4
    }
    if(!h.calm && h.planned!==h.wave){
      this.began=this.elapsed
      h.plan(h.wave,1+party.length,derby,this.ride!=='tank')
      this.progress=this.elapsed
    }
    const alive=()=>this.enemies.reduce((n,e)=>n+Number(e.visible),0)
    if(!h.calm && h.queue.length && time>=this.nextSpawn && (this.started?alive()<Math.min(this.enemies.length-2,derby?1+Math.ceil(h.wave/2):3+h.wave+party.length):true)){
      const i=this.enemies.findIndex(e=>!e.visible)
      if(i>=0 && this.place(this.enemies[i],base,map,cell,true)){
        this.started=true
        this.blocked=false
        this.enlist(i,h.queue.shift()!)
        this.nextSpawn=time+Math.max(750,2700-170*h.wave)/(1+.35*party.length)/h.tough
      }else{
        this.blocked=!this.started
        this.nextSpawn=time+400
      }
    }
    if(!this.started)return
    this.between(time,alive)
    // The pistol never runs dry for good.
    if(this.armed && this.ride!=='tank')for(const a of this.arms){
      if(this.elapsed<a.reload)continue
      if(!a.ammo){a.gun=0;a.ammo=4}
      else if(!a.gun && a.ammo<guns[0].ammo)a.ammo++
      a.reload=this.elapsed+.8
    }
    if(!derby && this.ride!=='tank' && !this.supplies.visible && time>=this.nextSupply){
      this.place(this.supplies,base,map,cell,false)
      this.nextSupply=time+500
    }
    if(this.health<h.most && !this.medkit.visible && time>=this.nextHealth){
      this.place(this.medkit,base,map,cell,false)
      this.nextHealth=time+600
    }
    this.supplies.rotation.y=this.medkit.rotation.y=time*.0015
    const collected=(o:T.Object3D)=>playing.find(p=>this.near(p.position,o,.19))
    const taker=this.supplies.visible?collected(this.supplies)?.id:undefined
    if(taker!==undefined){
      const got=this.nextGun
      this.supplies.visible=false
      this.arm(taker,got)
      // The first two in turn, then whatever is in the box.
      const others=crates.filter(g=>g && g!==got)
      this.nextGun=h.wave<3?crates[(crates.indexOf(got)+1)%crates.length]:others[Math.floor(Math.random()*others.length)]
      this.flash(guns[got].name+' · '+this.arms[taker].ammo+' shots',.85,taker)
      // A box for each player in the same time.
      this.nextSupply=time+3500/(1+party.length)
    }
    if(this.medkit.visible && this.health<h.most && collected(this.medkit)){
      this.health++
      this.flash('+1 health')
      this.medkit.visible=false
      this.nextHealth=time+(derby?6500:12000)
    }
    const before=this.kills
    this.by=this.gear.by
    this.gear.update(this.elapsed,this.enemies,derby?playing.map(p=>p.position):[],
      ()=>this.place(this.gear.barrel,base,map,cell,false),map,cell,(i,from)=>this.wound(i,5,from,true))
    if(this.kills>before)this.flash('Blast · '+(this.kills-before)+' down')
    this.by=-1
    this.guard(dt)
    const probe=time>=this.nextProbe
    if(probe)this.nextProbe=time+110
    this.nav.chase([base,...party.map(p=>p.position)])
    this.nav.update(dt,map,()=>0)
    // The last few don't keep anyone waiting.
    const pace=h.pace(this.elapsed-this.began)*(!h.queue.length && alive()<3?1.3:1)
    // Stuck somewhere out of reach. Try from another side.
    const lost=!h.calm && !h.queue.length && this.elapsed-this.progress>22
    if(lost)this.progress=this.elapsed
    h.cold=0
    for(let i=0;i<this.enemies.length;i++){
      const e=this.enemies[i]
      if(!e.visible)continue
      const p=e.position,kind=this.kindOf(i),info=(derby?horde.wrecks:horde.zombies)[kind]
      this.by=-1
      const cold=h.chilled[i]>this.elapsed
      if(cold)h.cold|=1<<i
      const speed=pace*info.speed*(cold?.4:1)
      let player=playing[0]?.position??host,motion=playing[0]?.motion,who=playing[0]?.id ?? -1
      for(const other of playing)if(other.position.distanceToSquared(p)<player.distanceToSquared(p)){
        player=other.position
        who=other.id
        motion=other.motion
      }
      // The remote drive owns its velocity. Do not accumulate local
      // collision impulses into a cached network sample.
      if(player!==host && motion)motion={...motion,velocity:motion.velocity.clone()}
      const dx=player.x-p.x,dz=player.z-p.z
      const d=Math.hypot(dx,dz)
      if(probe)this.look(i,p,player,d,derby?e.rotation.y:undefined,this.site(map,cell),speed)
      const way=this.headings[i],blocked=!!this.stopped[i]
      const from=derby?{x:p.x,z:p.z}:undefined
      let step=derby?this.rivals[i].steer(e,Math.sin(way),Math.cos(way),dt,h.wave*5,info.speed*(cold?.4:1)):Math.min(d,speed*dt),facing=way
      if(!derby){
        const act=this.behave(i,kind,p,player,d,dt,pace,this.site(map,cell),probe)
        if(!e.visible)continue
        if(act){step=act.step??step;facing=act.yaw??facing}
        if(this.elapsed<this.dazed[i])step=0
      }
      if(blocked && step>0 && !(i===h.boss && h.act==='charge')){step=0;if(derby)this.rivals[i].back()}
      const x=Math.sin(derby?e.rotation.y:facing),z=Math.cos(derby?e.rotation.y:facing)
      if(probe){
        // Look just ahead of the feet. Climb the face before advancing
        // onto a raised top, or step down toward a lower scanned floor.
        const ahead=derby?(step<0?-.12:.12):Math.min(d,.075)*(step<0?-1:1)
        const u=p.x+x*ahead,v=p.z+z*ahead
        const y=map instanceof Ground?map.height(u,v,p.y-1.4,p.y+1.1,p.y):surface(map,cell,u,p.y,v,1.1,1.4)?.y
        this.heights[i]=y??gapFloor(p,map,cell)??p.y
      }
      const y=this.heights[i]
      if(lost || d>3.5 && (this.stalled[i]+=dt)>1.2){
        e.visible=false
        h.queue.push(kind)
        if(i===h.boss){h.boss=-1;h.act='walk'}
        continue
      }
      if(d>3.5)continue
      this.stalled[i]=0
      if(this.arsenal.pull(p,this.tug)){
        // Into the black hole. Bosses hardly notice.
        const v=dt*1.3*(i===h.boss?.15:1),was={x:p.x,z:p.z}
        p.x+=this.tug.x*v;p.z+=this.tug.z*v
        this.keepOut(p,was,this.site(map,cell))
        if(i!==h.boss)step*=.15
      }
      p.y=this.legs[i].stand(p.y,y,.72,1.6,dt)
      if(Math.abs(y-p.y)<.065){p.x+=x*step;p.z+=z*step}
      if(derby){
        // Separate overlapping fenders so a pack cannot drive as a stack.
        for(let j=0;j<i;j++){
          const other=this.cars[j],q=other.position
          if(!other.visible || Math.abs(q.y-p.y)>.16)continue
          const x=p.x-q.x,z=p.z-q.z,d=Math.hypot(x,z)
          if(d>=.27 || !d)continue
          const push=Math.min(.27-d,dt*1.6)/(2*d)
          p.x+=x*push;p.z+=z*push
          q.x-=x*push;q.z-=z*push
        }
        if(from)this.keepOut(p,from,this.site(map,cell))
        if(!motion || !playing.length)continue
        const had=this.rivals[i].durability
        const impact=this.rivals[i].collide(e,player,motion)
        if(!impact)continue
        this.impact.visible=true
        this.impactTime=this.elapsed
        this.impact.position.lerpVectors(player,p,.65)
        this.impact.position.y+=.11
        this.impact.scale.setScalar(.45)
        this.impact.material.color.setHex(impact==='hit'?0xff6242:0xffcb45)
        if(impact!=='hit'){
          // Rewards count for rams as well.
          this.rivals[i].durability-=(had-this.rivals[i].durability)*(h.damage-1)
          this.progress=this.elapsed
          if(i===h.boss)h.hp=Math.max(0,this.rivals[i].durability)
          this.wear(i,this.rivals[i].durability)
          if(this.rivals[i].durability>0){this.flash('Ram! Hit it again');continue}
          this.flash(impact==='smash'?'Smash! '+info.name+' wrecked':info.name+' wrecked')
          this.by=who
          this.fall(i)
          continue
        }
        if(this.ouch('Hit!'))for(const [k,c] of this.cars.entries())if(k!==i && c.visible)this.rivals[k].yield(c,player)
        continue
      }
      e.rotation.y=facing
      if(!playing.length || this.elapsed<this.dazed[i] || !this.near(player,e,(this.ride==='tank'?.2:.175)+.07*(info.size-1)))continue
      // Tracks roll over whatever is in front of them.
      if(this.ride==='tank' && motion && motion.velocity.lengthSq()>.28**2){
        this.by=who
        if(this.wound(i,3,player,true))this.flash('Flattened',.85,who)
        else this.dazed[i]=this.elapsed+.5
        continue
      }
      if(this.ouch('Hit!')){
        // Small ones are gone after that, big ones catch their breath.
        if(horde.isBoss(kind) || kind===horde.brute || kind===horde.riot)this.dazed[i]=this.elapsed+1.4
        else if(kind===horde.bomber)this.fall(i)
        else{e.visible=false;this.progress=this.elapsed}
      }
    }
    this.spit(dt,map,cell)
  }
  // Counts down the wave, deals the rewards and starts the next one.
  private between(time:number,alive:()=>number){
    const {horde:h,team:players}=this
    h.left=h.queue.length+alive()
    if(!h.calm){
      if(h.left)return
      h.calm=true
      h.until=this.elapsed+14
      h.hp=0
      h.deal(this.ride,this.health)
      const bonus=h.wave%5===0?10:3
      this.points+=bonus
      // No guns, so a bit of help.
      if(this.ride==='crawler' && this.health<h.most)this.health++
      this.flash('Wave '+h.wave+' cleared · +'+bonus,2)
      return
    }
    // Nobody waits for the last tap.
    if(players.every(p=>h.chosen&(1<<p.id)))h.until=Math.min(h.until,this.elapsed+2)
    if(this.elapsed<h.until)return
    // Whoever hasn't chosen gets something all the same.
    for(const p of players)for(let k=0;k<3 && !(h.chosen&(1<<p.id));k++)this.choose(p.id,k)
    h.calm=false
    h.cards=[]
    h.wave++
    this.nextSpawn=time+600
  }
  // What stands around and helps.
  private guard(dt:number){
    const {horde:h}=this
    for(const [o,until] of h.posts)if(this.elapsed>=until){o.visible=false;h.posts.delete(o)}
    const pulse=Math.floor(this.elapsed/horde.coilEvery)
    if(pulse!==this.pulse){
      this.pulse=pulse
      for(const c of h.coils)if(c.visible)for(const [i,e] of this.enemies.entries())if(e.visible && e.position.distanceTo(c.position)<horde.coilReach){
        h.chill(i,this.elapsed+.5)
        this.wound(i,1,c.position,true)
      }
    }
    const burn=this.elapsed-this.burned>.5
    if(burn)this.burned=this.elapsed
    for(const b of h.burners)if(b.visible){
      const near=this.enemies.map((e,i)=>({e,i,d:e.position.distanceTo(b.position)})).filter(n=>n.e.visible && n.d<horde.burnReach).sort((a,b)=>a.d-b.d)
      const head=b.userData.head!
      if(!near.length){head.rotation.y+=dt*.6;continue}
      const q=near[0].e.position,wish=Math.atan2(b.position.x-q.x,b.position.z-q.z),off=Math.atan2(Math.sin(wish-head.rotation.y),Math.cos(wish-head.rotation.y))
      head.rotation.y+=T.MathUtils.clamp(off,-6*dt,6*dt)
      if(burn && Math.abs(off)<.5)for(const {i} of near.slice(0,3))this.wound(i,1,b.position,true)
    }
  }
  // What a kind does besides walking up to someone. step is along yaw.
  private behave(i:number,kind:number,p:T.Vector3,player:T.Vector3,d:number,dt:number,pace:number,site:Site,probe:boolean):{step?:number,yaw?:number}|undefined{
    const {horde:h}=this,now=this.elapsed,direct=Math.atan2(player.x-p.x,player.z-p.z)
    const sees=()=>Math.abs(player.y-p.y)<.45 && site.free(p,direct+Math.PI,d,.02)>=d-.06
    if(!this.playing.length)return
    if(kind===horde.spitter){
      if(probe){this.sight[i]=Number(d<1.5 && sees());this.backed[i]=Number(d<.65 && site.free(p,direct,.2,.11)<.2)}
      if(!this.sight[i])return
      if(now>=this.reach[i]){
        this.reach[i]=now+2.8+Math.random()
        this.lob(p,player)
      }
      return d>1.15?undefined:{step:d>.65 || this.backed[i]?0:-pace*.7*dt,yaw:direct}
    }
    if(kind===horde.bomber){
      if(!this.fuse[i] && d<.34 && Math.abs(player.y-p.y)<.25){this.fuse[i]=now+.6;h.lit|=1<<i}
      if(!this.fuse[i])return
      if(now>=this.fuse[i]){
        this.enemies[i].visible=false
        h.lit&=~(1<<i)
        this.progress=now
        this.burst(p.clone(),true)
      }
      return {step:0}
    }
    if(i!==h.boss)return
    const t=now-h.since,yaw=this.enemies[i].rotation.y
    if(kind===horde.butcher){
      if(h.act==='walk'){
        if(now>=this.bossRest && d<1.6 && d>.3 && sees())h.begin('aim',now)
        return
      }
      if(h.act==='aim'){
        // Follows for a moment and then commits.
        if(t>=.95)h.begin('charge',now)
        return {step:0,yaw:t<.55?direct:yaw}
      }
      const wall=site.free(p,yaw+Math.PI,.2,.11)<.14
      if(wall || t>.95){
        h.begin('walk',now)
        this.bossRest=now+3.2
        this.dazed[i]=now+(wall?2.2:1)
        if(wall){this.flash('It ran into the wall!',1.4);this.wound(i,2,p,true)}
        return {step:0,yaw}
      }
      return {step:1.5*dt,yaw}
    }
    if(kind===horde.brood){
      if(h.act==='walk'){
        if(now>=this.bossRest)h.begin('call',now)
        return
      }
      if(t>=.8){
        h.begin('walk',now)
        this.bossRest=now+6.5
        for(const s of [-1,1])if(this.enemies.filter(e=>e.visible).length<cap-3)
          this.join(Math.random()<.2?horde.bomber:horde.runner,p.clone().add(new T.Vector3(s*.16*Math.cos(yaw),0,-s*.16*Math.sin(yaw))),.4)
      }
      return {step:0}
    }
    if(h.act==='walk'){
      if(now>=this.bossRest && d<.95)h.begin('stomp',now)
      return
    }
    if(t>horde.quake.wait+horde.quake.time){h.begin('walk',now);this.bossRest=now+3.5}
    else if(this.playing.some(q=>h.shakes(p,q.position,now)))this.ouch('Shaken! Jump over the wave ·')
    return {step:0,yaw}
  }
  private sight=new Uint8Array(cap)
  private backed=new Uint8Array(cap)
  private lob(p:T.Vector3,player:T.Vector3){
    const lob=this.lobs.find(l=>!l.o.visible)
    if(!lob)return
    lob.o.position.copy(p).y+=.17
    lob.o.visible=true
    // Slow enough to drive out of the way.
    const t=.55+.35*Math.min(1.5,p.distanceTo(player))
    lob.v.subVectors(player,lob.o.position).divideScalar(t)
    lob.v.y+=2.4*t/2+.05/t
  }
  private spit(dt:number,map:World,cell:number){
    for(const {o,v} of this.lobs){
      if(!o.visible)continue
      v.y-=2.4*dt
      motion.copy(v).multiplyScalar(dt)
      const d=motion.length()
      path.origin.copy(o.position)
      path.direction.copy(motion).normalize()
      const hit=terrain(path,map,cell,d+.01,0)
      o.position.add(motion)
      const who=this.playing.find(q=>Math.hypot(q.position.x-o.position.x,q.position.z-o.position.z)<.13 && o.position.y-q.position.y<.2 && o.position.y-q.position.y>-.05)
      if(who)this.ouch('Acid!')
      if(who || hit || o.position.y<Math.min(...this.playing.map(q=>q.position.y),o.position.y)-1.5)o.visible=false
    }
  }
  // Straight at a player in sight, else along the way around. Furniture with
  // a scanned top can be climbed, a wall can't.
  private look(i:number,p:T.Vector3,player:T.Vector3,d:number,facing:number|undefined,site:Site,speed=0){
    const direct=Math.atan2(player.x-p.x,player.z-p.z)
    let way=direct
    if(d>.2 && site.free(p,direct+Math.PI,d,.11)<d-.06 && this.nav.toward(p,down.origin,3)){
      const x=down.origin.x-p.x,z=down.origin.z-p.z
      if(Math.hypot(x,z)>.03)way=Math.atan2(x,z)
    }
    // Walkers keep some room between them.
    if(facing===undefined && d>.3){
      let x=Math.sin(way),z=Math.cos(way)
      for(const [j,e] of this.walkers.entries()){
        if(j===i || !e.visible)continue
        const u=p.x-e.position.x,v=p.z-e.position.z,gap=Math.hypot(u,v),room=.1*(this.bulk(i)+this.bulk(j))
        if(gap<room && gap>1e-4){const push=1.2*(1-gap/room)/gap;x+=u*push;z+=v*push}
      }
      way=Math.atan2(x,z)
    }
    this.headings[i]=way
    const ahead=facing??way,reach=facing===undefined?Math.max(.11,.05+.14*speed):.19,near=site.free(p,ahead+Math.PI,reach,.11)
    this.stopped[i]=near<reach && !site.floor(p.x+(near+.06)*Math.sin(ahead),p.y,p.z+(near+.06)*Math.cos(ahead),1.1,0)?1:0
  }
  // Knocked back or in reverse, a car still can't enter a wall.
  private keepOut(p:T.Vector3,from:{x:number,z:number},site:Site){
    const x=p.x-from.x,z=p.z-from.z,d=Math.hypot(x,z)
    if(d<1e-5)return
    const o={x:from.x,y:p.y,z:from.z},near=site.free(o,Math.atan2(-x,-z),d+.1,.11)
    if(near<d+.1 && !site.floor(o.x+(near+.06)*x/d,p.y,o.z+(near+.06)*z/d,1.1,0)){p.x=from.x;p.z=from.z}
  }
  // past: how it was for whoever fired, if that took a while to get here.
  shoot(player:T.Vector3,yaw:number,id=0,aim?:T.Vector3,past?:Past){
    if(!this.armed || this.finished || this.field.breakUntil || this.field.waiting)return
    const post=this.world && !this.arena.stunned(id)?this.arsenal.mounted(player):undefined
    if(post && this.world){
      this.arena.engage(id)
      this.arsenal.volley(post,yaw,id,this.fight(this.world,this.cell))
      return
    }
    const at=this.elapsed-Math.min(memory,past?.age??0)
    const index=this.gunFor(id),gun=guns[index],spread=index===1 || index===3 || index===frost,survival=this.mode==='survival',royale=this.mode==='royale',arm=this.arms[survival || royale?id:0]
    if(royale?!this.royale.ammo(id):!arm.ammo)return
    const cooldown=gun.cooldown*(survival?this.horde.haste:1)
    if(this.ride==='tank'){
      if(this.arena.stunned(id) || at<this.loaded[id])return
      this.arena.engage(id)
      this.loaded[id]=at+cooldown*(this.boons.has(id,power,this.elapsed)?.6:1)
    }else if(this.pvp && !royale?!this.arena.canShoot(id,this.mode==='gunGame' || this.special[id].ammo?gun.cooldown:Math.max(.45,gun.cooldown),at):
      // Packets bunch up. One that comes a little early counts, and the next
      // one waits for it.
      at<this.arms[id].shot-.05)return
    if(royale)this.royale.spend(id)
    if(this.special[id].ammo)this.special[id].ammo--
    if(survival && this.ride!=='tank')arm.ammo--
    this.arms[id].shot=Math.max(at,this.arms[id].shot)+cooldown
    arm.reload=this.elapsed+1.6
    // A turret turns to where the phone points, whatever way the hull faces.
    if(this.ride==='tank' && aim)yaw=Math.atan2(player.x-aim.x,player.z-aim.z)
    const sin=Math.sin(yaw),cos=Math.cos(yaw)
    const muzzle=this.ride==='tank'?player.clone().add(new T.Vector3(-.2*sin,.15,-.2*cos)):player.clone().add(new T.Vector3(.052*cos-.15*sin,.19,-.052*sin-.15*cos))
    if(gun.kind){
      if(this.world)this.arsenal.shoot(index,muzzle,yaw,id,this.fight(this.world,this.cell),aim)
      return
    }
    this.traceGun=index
    this.traceUntil=this.elapsed+.12
    // Everyone as they were when the button was pressed.
    const back=(p:{id:number,position:T.Vector3})=>past && this.pvp?this.arena.then(p.id,at)??p.position:p.position
    const own=past?.position??player,way=past && this.ride!=='tank'?past.yaw:yaw,s=Math.sin(way),c=Math.cos(way)
    const eye=muzzle.clone().sub(player).add(own)
    // Test in the robot's local frame. The cone gives a little lateral
    // tolerance, but a miss still costs a round and travels straight ahead.
    const candidates=royale?this.fight(this.world!,this.cell).targets(id):this.pvp?this.arena.players.filter(p=>p.id!==id && !this.arena.allies(id,p.id) && !this.arena.stunned(p.id)):
      this.enemies.flatMap((e,id)=>e.visible?[{id,position:e.position,size:this.bulk(id)}]:[])
    const hits=candidates.filter(e=>{
      const q=back(e)
      if(Math.abs(q.y-own.y)>.3)return false
      const x=q.x-own.x,z=q.z-own.z
      const forward=-x*s-z*c,side=x*c-z*s
      if(forward<=0 || x*x+z*z>gun.range**2 || Math.abs(side)>forward*Math.tan(gun.angle)+.035*('size' in e?e.size ?? 1:1))return false
      if(this.world){
        path.origin.copy(eye)
        path.direction.subVectors(q,eye)
        path.direction.y+=.14
        const range=path.direction.length()
        path.direction.normalize()
        if(terrain(path,this.world,this.cell,range,0))return false
      }
      return true
    }).sort((a,b)=>a.position.distanceToSquared(player)-b.position.distanceToSquared(player))
    if(!spread && index!==2 && hits.length>1)hits.length=1
    if(index===lightning)this.leap(hits,candidates)
    if(royale){
      for(const hit of hits){
        this.royale.hurt(hit.id,id,sting(index),this.arena)
        if(index===frost)this.royale.chill(hit.id,this.elapsed)
      }
    }else if(this.pvp){
      for(const hit of hits){
        this.arena.hit(id,hit.id,this.mode==='deathmatch' || this.mode==='gunGame')
        // A piercing or spread shot cannot skip the knife stage.
        if(this.mode==='gunGame' && (this.gunFor(id)!==index || this.finished))break
      }
    }else if(survival){
      this.by=id
      const before=this.kills,pierce=index===2 || index===3 || index===frost || index===lightning
      for(const {id} of hits){
        // Only the ones that burst can be gone before their turn.
        if(index===frost && this.enemies[id].visible)this.horde.chill(id,this.elapsed+2.5)
        this.wound(id,gun.power??1,player,pierce)
      }
      const downed=this.kills-before
      this.by=-1
      if(downed>1)this.flash(downed+' zombies down',.85,id)
    }else for(const {id} of hits)this.wound(id)
    const count=spread?this.beams.length:index===lightning?Math.max(1,hits.length):1
    const from=muzzle.clone()
    for(let i=0;i<this.beams.length;i++){
      if(i>=count){this.beams[i].visible=false;continue}
      const angle=yaw+(spread?(i-2)*gun.angle/2:0)
      const to=muzzle.clone().add(new T.Vector3(-Math.sin(angle),0,-Math.cos(angle)).multiplyScalar(gun.range))
      if(!spread && index!==2 && hits.length)to.copy(hits[i].position).y+=.14
      if(this.world){
        path.origin.copy(from)
        path.direction.subVectors(to,from).normalize()
        const wall=terrain(path,this.world,this.cell,from.distanceTo(to),0)
        if(wall)to.copy(wall)
      }
      const beam=this.beams[i]
      beam.visible=true
      this.styleBeam(beam)
      beam.position.lerpVectors(from,to,.5)
      beam.scale.z=from.distanceTo(to)
      beam.lookAt(to)
      // Lightning goes on from the one it hit.
      if(index===lightning)from.copy(to)
    }
  }
}
