import {lean} from './lean.ts'
import {offers,speed} from './boons.ts'
import {fit,match,medium} from './rules.ts'
import {Group,MathUtils,Quaternion,Ray,Vector3} from 'three'
import {Avatar,colors} from './avatar.ts'
import {hurry,type Racer} from './arena.ts'
import {axle,Chassis,type Ride} from './chassis.ts'
import {Explored} from './explored.ts'
import {Ground,type World} from './ground.ts'
import {guns} from './pieces.ts'
import type {Pose} from './poses.ts'
import {Brawl} from './brawl.ts'
import {anywhere,domed,spawn,surface,type Round} from './round.ts'
import {terrain} from './terrain.ts'
import {Spring} from './spring.ts'
import {Squeeze} from './squeeze.ts'
import {club,freeze,green,potato,spots,tower} from './party.ts'
import {sink} from './royale.ts'
import {kindOf,laser,mine,obstacles,spinner} from './obstacles.ts'

const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const detours=[0,.5,-.5,1,-1,1.6,-1.6,2.4,-2.4]
const ray=new Ray(),tug=new Vector3()
// A little slower than a player with the stick at the end of its travel.
const pace={robot:.56,crawler:.62,bike:.92,tank:.45,train:.56}
const up=new Vector3(0,1,0)

class Bot {
  id:number
  pose:Pose
  avatar:Avatar
  chassis=new Chassis()
  explored=new Explored()
  placed=false
  nextTry=0
  nextThink=0
  nextShot=0
  nextSwap=0
  nextTurret=0
  heading=0
  side=1
  speed=0
  backing=0
  moved=new Vector3()
  movedAt=0
  fineAt=0
  // How often there was no spot to come back at.
  lost=0
  late=0
  lap=new Vector3()
  lapAt=0
  floor=0
  // How the ground tilts it, and the suspension.
  slope=0
  heave=new Spring()
  nod=new Spring()
  squeeze=new Squeeze()
  aimError=0
  form=0
  // Where to look, if that isn't where it goes.
  face=NaN
  // The last blow it has felt, and until when that keeps it from walking.
  felt=-1
  reel=0
  far=9
  aim=new Vector3()
  turret=new Quaternion()
  wish?:Vector3
  wishAt=0
  heat=0
  tries=0
  rise=0
  up=false
  sized=-1
  // What its ride can do: when again, and until when it lasts.
  powerAt=0
  ghostUntil=0
  slamming=false
  constructor(id:number,ride:Ride){
    this.id=id
    this.avatar=new Avatar(id)
    this.chassis.kind=this.explored.kind=ride
    this.pose={ride,position:new Vector3(),yaw:0,pitch:0,roll:0,pivot:new Quaternion(),airborne:false,
      motion:{velocity:this.chassis.velocity,boost:false,descending:false}}
  }
}

// Stand-ins for the other players, so the multiplayer modes can be played
// and tested alone. They act through the same calls as a guest's packets
// and respect the scan: walls, unknown space and their own cooldowns.
type Plan={goal:Vector3,stop:number,attack:boolean,rival?:Racer,kick?:Vector3}
export class Bots {
  // One came down hard.
  struck?:(p:Vector3)=>void
  root=lean(new Group())
  private bots:Bot[]=[]
  private time=0
  // The seats they take.
  start(ids:number[],ride:Ride){
    this.root.clear()
    this.time=0
    this.bots=ids.map(id=>new Bot(id,ride))
    for(const {avatar} of this.bots)this.root.add(avatar.root,avatar.helicopter.root)
  }
  // at: where whoever sat there was.
  add(id:number,ride:Ride,at?:{position:Vector3,yaw?:number}){
    if(this.bots.some(b=>b.id===id))return
    const b=new Bot(id,ride)
    this.bots.push(b)
    if(at)this.put(b,at.position,at.yaw??0)
    this.root.add(b.avatar.root,b.avatar.helicopter.root)
  }
  private put(b:Bot,p:Vector3,yaw:number){
    const {pose,chassis}=b,now=this.time
    pose.position.copy(p)
    b.floor=p.y
    b.placed=true
    b.lost=0
    b.moved.copy(p)
    b.movedAt=now
    b.nextSwap=now+5+6*Math.random()
    b.nextTurret=now+9+12*Math.random()
    b.side=Math.random()<.5?-1:1
    pose.yaw=b.heading=yaw
    b.explored.reset()
    b.explored.visit(p)
    chassis.velocity.setScalar(0)
  }
  // Everyone comes in anew.
  scatter(){for(const b of this.bots){b.placed=false;b.nextTry=0}}
  // Someone real sits down there.
  remove(id:number){
    for(const b of this.bots)if(b.id===id)this.root.remove(b.avatar.root,b.avatar.helicopter.root)
    this.bots=this.bots.filter(b=>b.id!==id)
  }
  // The seats in use, as bits.
  get seats(){return this.bots.reduce((n,b)=>n|1<<b.id,0)}
  poses(){return this.bots.filter(b=>b.placed).map(b=>({id:b.id,pose:b.pose}))}
  // The games of a party.
  private play(b:Bot,r:Round):{goal:Vector3,stop:number,attack:boolean,rival?:undefined,kick?:undefined}|undefined{
    const {party,arena}=r,p=b.pose.position
    if(party.haunts(b.id) && this.time>=b.nextShot){
      // Out, and in the mood for mischief.
      b.nextShot=this.time+5+5*Math.random()
      const up=arena.players.filter(q=>party.alive(q.id)),q=up[Math.floor(Math.random()*up.length)]
      if(q)r.act('trap',p,0,b.id,b.aim.copy(q.position).setY(q.position.y))
    }
    if(!party.live || !party.alive(b.id))return
    b.wish??=new Vector3()
    if(party.game===tower){
      // Move on before the tile gives way, sometimes a little late.
      if(this.time>b.wishAt){
        if(!party.escape(p,b.wish))return
        b.wishAt=this.time+.6+.3*Math.random()
      }
      return {goal:b.wish,stop:.03,attack:false}
    }
    const c=party.center,x=p.x-c.x,z=p.z-c.z,d=Math.hypot(x,z)||1
    if(party.game===club){
      b.wish.set(c.x+x/d*.6*party.size,p.y,c.z+z/d*.6*party.size)
      return {goal:b.wish,stop:.05,attack:false}
    }
    const rivals=arena.players.filter(q=>q.id!==b.id && party.alive(q.id)).sort((a,c)=>a.position.distanceToSquared(p)-c.position.distanceToSquared(p))
    if(party.game===potato){
      if(party.holder===b.id)return rivals[0] && {goal:rivals[0].position,stop:0,attack:false}
      const it=arena.players.find(q=>q.id===party.holder)
      if(!it || it.position.distanceTo(p)>1.1)return
      // Away from it, but not out of the room.
      const u=p.x-it.position.x,v=p.z-it.position.z,l=Math.hypot(u,v)||1,home=Math.max(0,d-.7)
      b.wish.set(p.x+.5*u/l-.4*b.side*v/l-home*x/d,p.y,p.z+.5*v/l+.4*b.side*u/l-home*z/d)
      return {goal:b.wish,stop:0,attack:false}
    }
    if(party.game===spots){
      const now=r.elapsed
      // Roam until they light up, then see one after a moment.
      if(!party.lit(now) || now<party.opens+.2+.5*(1-b.form)*Math.random()){
        if(this.time>b.wishAt){
          b.wishAt=this.time+.7+.6*Math.random()
          const a=Math.random()*Math.PI*2
          b.wish.set(c.x+.6*party.size*Math.sin(a),p.y,c.z+.6*party.size*Math.cos(a))
        }
        return {goal:b.wish,stop:.05,attack:false}
      }
      let best=Infinity
      for(let i=0;i<party.count;i++){
        const q=party.spot(i,b.aim),dist=Math.hypot(q.x-p.x,q.z-p.z)
        // Somebody closer has it.
        const lost=rivals.some(o=>Math.hypot(o.position.x-q.x,o.position.z-q.z)<Math.min(.11,dist))
        if(dist+(lost?1.5:0)<best){best=dist+(lost?1.5:0);b.wish.set(q.x,p.y,q.z)}
      }
      return {goal:b.wish,stop:.02,attack:false}
    }
    if(party.game===freeze){
      const now=r.elapsed,light=party.signal(now)
      // Brakes a moment after the warning, and now and then too late.
      if(light===green)b.late=0
      else{
        b.late||=now+(Math.random()<.25*(1-.8*b.form)?1.5:.15+.4*Math.random())
        if(now>b.late){b.backing=0;return}
      }
    }
    const o=party.coins.filter(o=>o.visible).sort((a,c)=>a.position.distanceToSquared(p)-c.position.distanceToSquared(p))[0]
    return o && {goal:o.position,stop:0,attack:false}
  }
  // A round of Rumble: stay on solid ground, stay clear of what comes, get
  // behind someone and get rid of them.
  private rumble(b:Bot,r:Round):Plan|undefined{
    const y=r.brawl,{arena}=r,p=b.pose.position,now=r.elapsed
    if(y.ghost(b.id) && y.live && this.time>=b.nextTurret){
      b.nextTurret=this.time+8+8*Math.random()
      const up=arena.players.filter(q=>y.fights(q.id)),q=up[Math.floor(Math.random()*up.length)]
      if(q)r.act('trap',p,0,b.id,b.aim.copy(q.position).add(new Vector3(Math.random()-.5,0,Math.random()-.5).multiplyScalar(.35)))
    }
    if(!y.live || !y.fights(b.id))return
    b.wish??=new Vector3()
    if(y.holder[b.id]>=0){
      if(this.time>=b.nextShot){b.nextShot=this.time+.55-.25*b.form;r.act('pass',p,0,b.id)}
      return
    }
    const foes=arena.players.filter(q=>q.id!==b.id && y.fights(q.id) && y.holder[q.id]<0).sort((a,c)=>a.position.distanceToSquared(p)-c.position.distanceToSquared(p)),foe=foes[0]
    if(y.carries(b.id)>=0){
      // To the closest edge, and over.
      if(this.time>=b.wishAt){
        b.wishAt=this.time+.4
        let far=9
        for(let k=0;k<12;k++){const a=k*Math.PI/6,d=y.edge(p,a,now);if(d<far){far=d;b.face=a}}
        b.far=far
      }
      if(b.far<.24 && Math.abs(wrap(b.face-b.pose.yaw))<.35 || this.time>b.nextSwap){r.act('trap',p,b.pose.yaw,b.id);b.nextShot=this.time+.5}
      return {goal:b.aim.set(p.x-.3*Math.sin(b.face),p.y,p.z-.3*Math.cos(b.face)),stop:b.far<.2?.35:0,attack:false}
    }
    // Good ones look ahead more carefully.
    if(this.time>=b.wishAt){
      b.wishAt=this.time+.16-.06*b.form
      const {jump}=y.seek(p,now,Math.sin(this.time*.6+b.id*2)>-.75?foe?.position:undefined,.75+.25*b.form,b.wish)
      if(jump && !b.up && Math.random()<.8+.2*b.form){
        // Over there, in about the time that it is in the air.
        const x=b.wish.x-p.x,z=b.wish.z-p.z,flow=y.feel(p,now)?.flow
        b.rise=2.35;b.up=true
        b.chassis.velocity.set(x/.44+.5*(flow?.x??0),0,z/.44+.5*(flow?.z??0)).clampLength(0,.85)
      }
    }
    const near=foe?Math.hypot(foe.position.x-p.x,foe.position.z-p.z):9
    b.face=foe && near<.42?Math.atan2(p.x-foe.position.x,p.z-foe.position.z):NaN
    if(foe && near<.25 && this.time>=b.nextShot && Math.abs(wrap(b.face-b.pose.yaw))<.5){
      const cold=arena.stunned(foe.id)
      b.nextShot=this.time+.95+1.7*Math.random()*(1-.7*b.form)
      if(cold && Math.random()<.7 || Math.random()<.1){r.act('trap',p,b.pose.yaw,b.id);b.nextSwap=this.time+1+.8*Math.random();b.wishAt=0}
      else r.act('fire',p,b.pose.yaw,b.id)
    }
    return {goal:b.wish,stop:0,attack:false}
  }
  // Jump the bar when it comes close. The faster it turns the more go wrong.
  private skip(b:Bot,r:Round){
    const {party}=r
    if(b.up || !party.live || party.game!==club || !party.alive(b.id))return
    const p=b.pose.position,soon=party.hits(p,r.elapsed+.1,.07)
    if(!soon){b.sized=-1;return}
    if(b.sized===1)return
    b.sized=1
    if(Math.random()>(.015+.003*(r.elapsed-party.began))*(1-.8*b.form)){b.rise=2.5;b.up=true}
  }
  // Back to base with a white flag. Around the castle, if there is one.
  private retreat(b:Bot,r:Round):Plan|undefined{
    const home=r.camp(b.id)
    if(!home)return
    return {goal:r.mode==='hill'?r.hill.route(b.pose.position,home,b.wish??=new Vector3()):home,stop:0,attack:false}
  }
  // Pick somewhere to go, and someone to attack on the way.
  private plan(b:Bot,r:Round):Plan|undefined{
    if(r.mode==='brawl')return this.rumble(b,r)
    const {arena,field}=r,p=b.pose.position,team=arena.team(b.id)
    const near=(a:{position:Vector3},c:{position:Vector3})=>a.position.distanceToSquared(p)-c.position.distanceToSquared(p)
    const rivals=arena.players.filter(q=>q.id!==b.id && !arena.allies(b.id,q.id) && !arena.stunned(q.id)).sort(near)
    // Nothing hits those who are just back.
    const rival=rivals.find(q=>!arena.shielded(q.id))??rivals[0]
    if(r.football){
      const goal=field.bases[1-team].position,ball=field.ball.position
      const mates=arena.players.filter(q=>arena.team(q.id)===team && !arena.stunned(q.id))
      const chasing=mates.sort((a,c)=>a.position.distanceToSquared(ball)-c.position.distanceToSquared(ball))[0]?.id===b.id
      // Get behind the ball first. The other one stays back to defend.
      const to=new Vector3().subVectors(goal,ball).setY(0).normalize()
      if(!chasing)return {goal:ball.clone().lerp(field.bases[team].position,.55),stop:.12,attack:false}
      const behind=new Vector3().subVectors(ball,p).setY(0).normalize().dot(to)
      if(behind>.55)return {goal:ball.clone(),stop:0,attack:false,kick:goal}
      const around=ball.clone().addScaledVector(to,-.33)
      if(behind<-.2)around.add(new Vector3(-to.z,0,to.x).multiplyScalar(b.side*.3))
      return {goal:around,stop:.04,attack:false}
    }
    if(r.mode==='flag'){
      const own=field.flags[team],lost=field.owners[team]>=0 || !!(field.dropped&(1<<team))
      if(field.owners[1-team]===b.id)return {goal:field.bases[team].position,stop:0,rival,attack:true}
      if(lost)return {goal:own.position,stop:0,rival,attack:true}
      // One of a team goes for the flag. The other one stays back most of the
      // time, whoever is closer to home, and joins in now and then.
      const theirs=field.bases[1-team].position,mate=arena.players.find(q=>q.id!==b.id && arena.team(q.id)===team && !arena.stunned(q.id))
      const ahead=mate && mate.position.distanceTo(theirs)+.1*Math.sign(mate.id-b.id)<p.distanceTo(theirs)
      if(ahead && Math.sin(this.time*.45+b.id)>-.6)return {goal:rival && rival.position.distanceTo(field.bases[team].position)<.9?rival.position:
        field.bases[team].position.clone().lerp(field.bases[1-team].position,.18),stop:.2,rival,attack:true}
      return {goal:field.owners[1-team]>=0?field.bases[1-team].position:field.flags[1-team].position,stop:.1,rival,attack:true}
    }
    if(r.mode==='hill'){
      const {hill}=r
      if(!hill.placed)return rival && {goal:rival.position,stop:.6,rival,attack:true}
      const c=hill.castle.position,within=hill.within(p),far=rival?rival.position.distanceTo(p):9
      // Throw out whoever is inside. Alone in there, keep an eye on the gates.
      if(within && rival && r.armed && hill.within(rival.position))return {goal:rival.position,stop:.3,rival,attack:true}
      const a=this.time*.5+b.id*1.7,d=within?.45*hill.half:0,to=b.aim.set(c.x+d*Math.sin(a),c.y,c.z+d*Math.cos(a))
      return {goal:hill.route(p,to,b.wish??=new Vector3()),stop:within?.05:0,rival:far<1.3?rival:undefined,attack:far<1.3}
    }
    if(r.mode==='tron'){
      // Cut in ahead of a rival on the move, else keep roaming the room.
      const prey=rivals.find(q=>(q.motion?.velocity.lengthSq()??0)>.1),v=prey?.motion?.velocity
      if(!prey || !v || Math.sin(this.time*.5+b.id*2)<-.3 || prey.position.distanceTo(p)>2.2){
        if(!b.wish || this.time>b.wishAt || Math.hypot(b.wish.x-p.x,b.wish.z-p.z)<.35){
          const a=b.pose.yaw+Math.PI+(Math.random()-.5)*2.6,far=.9+Math.random()*1.1
          b.wish=new Vector3(p.x+far*Math.sin(a),p.y,p.z+far*Math.cos(a))
          b.wishAt=this.time+2.4
        }
        return {goal:b.wish,stop:0,attack:false}
      }
      const lead=v.clone().multiplyScalar(.75)
      const side=new Vector3(lead.z,0,-lead.x).multiplyScalar(b.side*.35)
      return {goal:prey.position.clone().add(lead).add(side),stop:0,attack:false}
    }
    if(r.mode==='paint'){
      const far=rival?rival.position.distanceTo(p):9
      if(rival && far<1.3 && this.time>=b.nextTurret && r.elapsed>4){
        b.nextTurret=this.time+7+7*Math.random()*(1-.6*b.form)
        r.act('grenade',p,b.pose.yaw,b.id,b.aim.copy(rival.position).add(new Vector3(Math.random()-.5,0,Math.random()-.5).multiplyScalar(.5*(1-.6*b.form))))
      }
      // Now and then someone in the way gets rammed.
      if(rival && far<1.1 && !arena.shielded(rival.id) && Math.sin(this.time*.5+b.id*2.1)>.35-.3*b.form)return {goal:rival.position,stop:0,rival,attack:true}
      if(!b.wish || this.time>b.wishAt || Math.hypot(b.wish.x-p.x,b.wish.z-p.z)<.14){
        const q=r.turf.wish(b.id,p,b.pose.yaw,[0,1,2,3].reduce((n,i)=>n|(i===b.id || arena.allies(i,b.id)?1<<i:0),0))
        b.wish=q && new Vector3(q.x,p.y,q.z)
        b.wishAt=this.time+3
      }
      return {goal:b.wish??(rival?rival.position:p),stop:0,attack:false}
    }
    if(r.mode==='party' && !r.course)return this.play(b,r)
    if(r.mode==='royale'){
      const y=r.royale
      if(!y.fights(b.id))return
      b.wish??=new Vector3()
      const goal=y.goal(b.id,p,r.elapsed,b.wish),foe=rivals.find(q=>y.fights(q.id) && !y.has(y.gliding,q.id)),far=foe?foe.position.distanceTo(p):9
      const reach=Math.min(.95,guns[y.gun(b.id)].range*.62),armed=y.gun(b.id)!==5
      const rival=foe && far<1.7 && Math.abs(foe.position.y-p.y)<.3?foe:undefined
      // Hold on to a fight, but not outside the circle or with a knife.
      // Better loot comes before a fight that isn't close yet.
      if(goal && far>.8)return {goal,stop:0,rival:far<1.1?rival:undefined,attack:far<1.1}
      if(rival && armed && y.outside(p,y.zone(r.elapsed))<-.08)return {goal:rival.position,stop:reach,rival,attack:true}
      if(goal)return {goal,stop:0,rival,attack:!!rival}
      return foe && {goal:foe.position,stop:armed?reach:.2,rival,attack:true}
    }
    if(r.course){
      if(r.rally.stage!=='race' || r.rally.places[b.id])return
      b.wish??=new Vector3()
      const next=r.rally.goal(b.id).position
      return {goal:next.distanceTo(p)>.4 && r.rally.toward(b.id,p,b.wish)?b.wish:next,stop:0,attack:false}
    }
    if(r.mode==='train'){
      // Some bots cash in early, others risk a long train.
      const {railway}=r,open=(list:{visible:boolean,position:Vector3}[])=>list.filter(o=>o.visible).sort(near)[0]
      const stop=railway.cars[b.id]>1+b.id?open(railway.stations):undefined,goal=stop??open(railway.loose)??open(railway.stations)
      return goal && {goal:goal.position,stop:0,attack:false}
    }
    if(r.mode==='race' && r.target.visible)return {goal:r.target.position,stop:0,rival,attack:true}
    if(!rival)return
    const reach=r.armed?Math.min(.95,guns[r.gunFor(b.id)].range*.62):0
    return {goal:rival.position,stop:reach,rival,attack:true}
  }
  // Something to pick up on the way, unless there is a fight or a flag to
  // bring home. Not everyone cares every time.
  private detour(b:Bot,r:Round){
    if(!offers[r.mode] || !r.rules.boons || r.football || r.field.owners.includes(b.id) || Math.sin(this.time*.35+b.id*2.1)<-.35)return
    const p=b.pose.position,o=r.boons.orbs.filter(o=>o.visible).sort((a,c)=>a.position.distanceToSquared(p)-c.position.distanceToSquared(p))[0]
    return o && o.position.distanceTo(p)<1.2?o.position:undefined
  }
  private open(b:Bot,map:World,cell:number,angle:number,r:Round){
    const p=b.pose.position,x=Math.sin(angle),z=Math.cos(angle)
    // A wall of light a bike's turn ahead counts as a wall.
    if(r.mode==='tron' && this.time>=b.ghostUntil && r.trails.hit(p,{x:p.x+.62*x,y:p.y,z:p.z+.62*z},b.id)>=0)return false
    if(r.mode==='train' && [.2,.32,.44].some(d=>r.railway.touches({x:p.x+d*x,y:p.y,z:p.z+d*z},b.id,.11)>=0))return false
    // Another engine: where it will be when this one gets there.
    if(r.mode==='train' && r.arena.players.some(q=>q.id!==b.id && !r.arena.stunned(q.id) && [.2,.34,.48].some(d=>{
      const v=q.motion?.velocity,t=d/pace.train
      return Math.hypot(p.x+d*x-q.position.x-t*(v?.x??0),p.z+d*z-q.position.z-t*(v?.z??0))<.17
    })))return false
    if(r.mode==='train' && [.2,.32].some(d=>r.railway.meets({x:p.x+d*x,y:p.y,z:p.z+d*z})))return false
    let y=p.y
    for(const d of [.14,.28]){
      const hit=surface(map,cell,p.x+x*d,y,p.z+z*d,.13,.17)
      if(!hit)return false
      y=hit.y
    }
    ray.origin.copy(p).y+=.12
    ray.direction.set(x,0,z)
    return !terrain(ray,map,cell,.3,0)
  }
  // How hard a bot tries, from -1 to 1. Either the rules say so, or it
  // follows the score, so that people always have someone close by.
  private form(id:number,r:Round){
    const {arena}=r,people=arena.players.filter(p=>!(arena.bots>>p.id&1)),{level}=fit(r.rules,r.mode)
    // The level is about the opponents. A bot on the side of the people stays
    // in the middle, or it would cancel out.
    const ally=r.sided && people.length>0 && people.every(p=>arena.team(p.id)===arena.team(id))
    if(level!==match)return [0,-.6,.4,1][ally?medium:level]
    if(!people.length)return 0
    if(r.sided){
      const side=arena.team(people[0].id),mine=arena.team(id),score=r.teams?r.field.score:[r.tally(0),r.tally(1)]
      if(people.some(p=>arena.team(p.id)!==side))return 0
      return (score[1-mine]-score[mine])/(score[0]+score[1]+1)
    }
    const points=r.mode==='paint'?r.turf.counts:arena.scores,own=points[id]
    const theirs=people.reduce((n,p)=>n+points[p.id],0)/people.length
    return (theirs-own)/(theirs+own+(r.mode==='paint'?80:8))
  }
  private around(b:Bot,map:World,cell:number,wish:number,r:Round){
    const way=this.steer(b,map,cell,wish,r)
    // No way but back.
    return way===undefined || Math.cos(way-b.pose.yaw)>0 && !this.open(b,map,cell,b.pose.yaw+Math.PI,r)?this.escape(b,map,cell,wish,r)??way:way
  }
  // Cornered: a bike goes through, a train leaves by its other end.
  private escape(b:Bot,map:World,cell:number,wish:number,r:Round){
    const now=this.time,{pose}=b
    if(now<b.powerAt || r.elapsed<4)return
    if(r.mode==='tron'){
      b.ghostUntil=now+2
      const way=this.steer(b,map,cell,wish,r)
      if(way===undefined)b.ghostUntil=0
      else b.powerAt=now+2+r.recharge
      return way
    }
    const to=r.mode==='train' && r.railway.train(b.id).length>1 && r.railway.tail(b.id)
    if(!to)return
    const from=pose.position.clone()
    pose.position.copy(to.position)
    if(!this.open(b,map,cell,to.yaw+Math.PI,r)){pose.position.copy(from);return}
    b.powerAt=now+r.recharge
    b.floor=to.position.y
    pose.yaw=wrap(to.yaw)
    b.moved.copy(to.position);b.movedAt=now
    b.explored.visit(to.position)
    b.chassis.velocity.set(-Math.sin(pose.yaw),0,-Math.cos(pose.yaw)).multiplyScalar(b.speed)
    return pose.yaw+Math.PI
  }
  private steer(b:Bot,map:World,cell:number,wish:number,r:Round){
    for(const turn of detours){
      const angle=wish+turn*b.side
      if(!this.open(b,map,cell,angle,r))continue
      // Keep going around an obstacle on the side that worked.
      if(turn<0)b.side=-b.side
      return angle
    }
  }
  // Take a card and put it somewhere along the way.
  private build(b:Bot,r:Round,map:World,cell:number){
    const {rally}=r
    if(rally.stage!=='build' || rally.done(b.id) || this.time<b.nextTry)return
    if(b.heat!==rally.heat){b.heat=rally.heat;b.tries=0;b.nextTry=this.time+.6+1.2*Math.random();return}
    b.nextTry=this.time+.15
    if(++b.tries>40){rally.skip(b.id);return}
    const left=rally.cards.flatMap((_,i)=>rally.taken&(1<<i)?[]:[i]),way=rally.route
    if(!left.length || !way.length){rally.skip(b.id);return}
    r.act(`pick${left[Math.floor(Math.random()*left.length)] as 0}`,b.pose.position,0,b.id)
    if(Math.random()<.5)r.act('grenade',b.pose.position,0,b.id)
    const kind=rally.cards[rally.picks[b.id]],old=rally.slots.filter(s=>s.o.visible)
    b.aim.copy(obstacles[kind].reach || !old.length?way[Math.floor(way.length*(.15+.7*Math.random()))]:old[Math.floor(Math.random()*old.length)].o.position)
    b.aim.x+=(Math.random()-.5)*.2;b.aim.z+=(Math.random()-.5)*.2
    r.act('trap',b.pose.position,0,b.id,b.aim)
  }
  // Hop over what can be hopped over. Not always, that would be dull.
  private hop(b:Bot,r:Round){
    if(b.up || r.rally.stage!=='race' || b.speed<=0)return
    const p=b.pose.position,x=Math.sin(b.heading),z=Math.cos(b.heading)
    for(const [i,{o}] of r.rally.slots.entries()){
      if(!o.visible || ![spinner,mine,laser].includes(kindOf(o)))continue
      const dx=o.position.x-p.x,dz=o.position.z-p.z,ahead=dx*x+dz*z,{reach}=obstacles[kindOf(o)]
      if(ahead<0 || ahead>.36 || Math.abs(dx*z-dz*x)>reach)continue
      if(b.sized===i)return
      b.sized=i
      if(Math.random()<.5+.4*b.form){b.rise=2.5;b.up=true}
      return
    }
    b.sized=-1
  }
  update(dt:number,r:Round,player:Vector3,base:Vector3,map:World,cell:number){
    this.time+=dt
    const now=this.time,party:(Pose&{id:number})[]=[]
    const reach=map instanceof Ground?map.reach:undefined
    for(const b of this.bots){
      const {pose,chassis}=b,p=pose.position,v=chassis.velocity
      // Nobody can get at one that ended up on a table, nor can it get down.
      if(b.placed && reach?.ready && reach.size>.5 && !b.up && !r.exact && reach.covers(p) && !reach.near(p,.25)){
        if(now-b.fineAt>3)b.placed=false
      }else b.fineAt=now
      if(!b.placed){
        if(now>=b.nextTry && (!reach || reach.ready)){
          b.nextTry=now+.4
          const taken=this.bots.filter(o=>o.placed).map(o=>o.avatar.root)
          const spot=spawn(base,map,cell,true,taken,undefined,true)??(++b.lost>2?anywhere(base,map,cell,true,taken,undefined,true):undefined)
          if(spot){
            this.put(b,spot,Math.atan2(spot.x-player.x,spot.z-player.z))
            // Give the player a moment before the first shot.
            b.nextShot=now+3+Math.random()
          }
        }
        if(!b.placed){b.avatar.hide();continue}
      }
      if(r.mode==='party' && r.party.stage==='vote' && !r.party.votes[b.id] && now>=b.nextTry){
        if(b.tries!==-r.party.no){b.tries=-r.party.no;b.nextTry=now+.5+1.5*Math.random()}
        else r.act(`pick${Math.floor(Math.random()*4) as 0}`,p,0,b.id)
      }
      if(r.mode==='rally' || r.lineup){
        if(r.mode==='rally')this.build(b,r,map,cell)
        const place=r.lineup?.(b.id)
        if(place){
          const {at,yaw}=place
          p.copy(surface(map,cell,at.x,at.y,at.z,.12,.12)??at)
          b.floor=p.y
          pose.yaw=yaw
          b.heading=yaw+Math.PI
          v.setScalar(0)
          b.explored.visit(p)
          b.moved.copy(p)
          b.movedAt=now
          b.up=false
        }
      }
      if(r.mode==='brawl'){
        const y=r.brawl,by=y.live?y.holder[b.id]:-1,s=y.shoves[b.id]
        b.avatar.box(y.jabs[b.id])
        if(y.ghost(b.id)){
          this.plan(b,r)
          b.avatar.hide()
          b.up=false
          b.felt=s.serial
          party.push({...pose,id:b.id})
          continue
        }
        if(by>=0){
          const q=by?this.bots.find(o=>o.id===by)?.pose.position??r.arena.players.find(o=>o.id===by)?.position:player
          if(q)p.copy(q).setY(q.y+Brawl.carried)
          this.plan(b,r)
          v.setScalar(0)
          pose.airborne=b.up=true
          b.rise=0
          b.moved.copy(p);b.movedAt=now
        }
        if(s.serial!==b.felt){
          if(b.felt>=0 && y.live){
            v.set(s.x,0,s.z)
            b.reel=now+.2*s.up+.11
            if(s.up){b.rise=s.up;b.up=true}
          }
          b.felt=s.serial
        }
        if(by>=0 && y.holder[b.id]>=0){
          party.push({...pose,id:b.id})
          b.avatar.show(pose,dt,r.gunFor(b.id),r.arena.knocked(b.id),0)
          continue
        }
      }
      if(r.mode==='royale'){
        const y=r.royale
        if(y.ghost(b.id)){
          b.avatar.hide()
          b.up=false
          if(now>=b.nextTurret){
            b.nextTurret=now+9+9*Math.random()
            const up=r.arena.players.filter(q=>y.fights(q.id)),q=up[Math.floor(Math.random()*up.length)]
            if(q)r.act('trap',p,0,b.id,b.aim.copy(q.position).add(new Vector3(Math.random()-.5,0,Math.random()-.5).multiplyScalar(.7)))
          }
          party.push({...pose,id:b.id})
          continue
        }
        if(y.stage==='setup')b.heat=0
        if(y.has(y.aboard,b.id)){
          y.seat(b.id,r.elapsed,p)
          v.setScalar(0)
          pose.airborne=b.up=true
          pose.yaw=y.angle
          // Everyone has their own idea of a good spot.
          if(b.heat!==y.no){b.heat=y.no;b.wishAt=y.until-1-4.5*Math.random()}
          if((r.elapsed>=b.wishAt || !(y.aboard&~r.arena.bots) && Math.random()<2*dt))r.act('pass',p,0,b.id)
          b.rise=-.1
          b.moved.copy(p);b.movedAt=now
          party.push({...pose,id:b.id})
          b.avatar.show(pose,dt,-1,false,0)
          // The next shot waits until the feet are on the ground.
          b.nextShot=now+2.5
          continue
        }
      }
      const gliding=r.mode==='royale' && b.up && r.royale.has(r.royale.gliding,b.id)
      if(r.mode==='train' && now>=b.nextShot && r.railway.meets({x:p.x+.4*Math.sin(b.heading),y:p.y,z:p.z+.4*Math.cos(b.heading)},.3)){
        b.nextShot=now+2+3*Math.random()
        r.act('pass',p,pose.yaw,b.id)
      }
      const out=r.arena.walking(b.id),down=r.arena.stunned(b.id) && !out,plan=down || r.field.waiting || r.field.breakUntil?undefined:out?this.retreat(b,r):this.plan(b,r)
      const armed=r.armed,gun=guns[Math.max(0,r.gunFor(b.id))]
      let wish:number|undefined,face:number|undefined
      const extra=plan && !out && this.detour(b,r)
      if(plan && extra){plan.goal=extra;plan.stop=0}
      if(plan){
        const dx=plan.goal.x-p.x,dz=plan.goal.z-p.z,d=Math.hypot(dx,dz)
        if(d>plan.stop+.03)wish=Math.atan2(dx,dz)
        else if(plan.attack && armed && plan.stop)wish=Math.atan2(dx,dz)+Math.PI/2*Math.sign(Math.sin(now*1.1+b.id*2))
        const {rival}=plan
        if(r.equipped && rival){
          // Try the whole loadout, and hold ground with a turret now and then.
          if(armed && now>=b.nextSwap){b.nextSwap=now+7+8*Math.random();r.act('trap',p,pose.yaw,b.id)}
          if(now>=b.nextTurret && rival.position.distanceTo(p)<1.3){b.nextTurret=now+30+20*Math.random();r.act('grenade',p,pose.yaw,b.id)}
        }
        // What only this ride can do, not every time that it could.
        if(rival && now>=b.powerAt && !b.up && r.pvp && (pose.ride==='tank' || pose.ride==='crawler')){
          const far=rival.position.distanceTo(p),tank=pose.ride==='tank'
          if(far<(tank?1.1:.45)){
            b.powerAt=now+r.recharge+(tank?domed:0)+(3+9*Math.random())*(1-.6*b.form)
            if(tank)r.act('power',p,pose.yaw,b.id)
            else{b.rise=2.7;b.up=b.slamming=true}
          }
        }
        if(armed && rival){
          const x=rival.position.x-p.x,z=rival.position.z-p.z
          if(Math.hypot(x,z)<gun.range*.85){
            // Yaw points along -Z. Aim roughly, so running helps.
            face=Math.atan2(-x,-z)+b.aimError
            if(pose.ride==='tank'){
              // Only the turret follows. The hull keeps driving.
              b.aim.copy(rival.position).add(new Vector3(Math.sin(b.aimError*9),0,Math.cos(b.aimError*9)).multiplyScalar(.12+.3*Math.abs(b.aimError)))
              if(now>=b.nextShot){
                r.act('fire',p,pose.yaw,b.id,b.aim)
                b.nextShot=now+gun.cooldown+(.5+Math.random()*1.4)*(1-.7*b.form)
                b.aimError=(Math.random()-.5)*(gun.angle+.5)*(1-.6*b.form)
              }
            }else if(now>=b.nextShot && Math.abs(wrap(face-pose.yaw))<.1){
              r.act('fire',p,pose.yaw,b.id)
              b.nextShot=now+(r.mode!=='royale'?Math.max(gun.cooldown,.9)+Math.random()*1.1*(1-.7*b.form):gun.cooldown<.2 && Math.random()>.14?gun.cooldown*1.2:Math.max(gun.cooldown,.5)+.8*Math.random()*(1-.7*b.form))
              b.aimError=(Math.random()-.5)*(gun.angle+.22)*(1-.6*b.form)
            }
          }
        }
        if(plan.kick && now>=b.nextShot && r.field.ball.position.distanceTo(p)<.33){
          const aim=Math.atan2(p.x-plan.kick.x,p.z-plan.kick.z)
          if(Math.abs(wrap(aim-pose.yaw))<.6){
            r.act('fire',p,aim+(Math.random()-.5)*.7*(1-.6*b.form),b.id)
            b.nextShot=now+1.3+Math.random()*.8*(1-.7*b.form)
          }
        }
        // Back off for another run at someone in front. In a race there are
        // rings to get instead.
        if(!armed && r.mode!=='race' && plan.attack && rival && b.backing<=0 && rival.position.distanceTo(p)<.27 &&
          (p.x-rival.position.x)*Math.sin(pose.yaw)+(p.z-rival.position.z)*Math.cos(pose.yaw)>0)b.backing=.75
        // Something in a gap that is too narrow to go around: over it.
        if(r.course && now>b.lapAt+1.6){
          if(b.lap.distanceTo(p)<.3 && d>.3 && wish!==undefined && !b.up){
            b.rise=2.5;b.up=true
            b.heading=wish
            b.speed=pace[pose.ride]
            b.nextThink=now+.55
          }
          b.lap.copy(p);b.lapAt=now
        }
        // Make no progress for a while and start over somewhere else.
        if(p.distanceToSquared(b.moved)>.12**2 || d<plan.stop+.15){b.moved.copy(p);b.movedAt=now}
        else if(now-b.movedAt>3.5 && (r.course || r.mode==='party' || r.mode==='royale' || r.mode==='brawl')){b.moved.copy(p);b.movedAt=now;b.side=-b.side;if(Math.random()<.5)b.backing=.8;else if(!b.up){b.rise=2.5;b.up=true}}
        else if(now-b.movedAt>3.5){b.placed=false;b.nextTry=now;continue}
      }else b.movedAt=now
      if(now>=b.nextThink){
        b.nextThink=now+.12
        const free=wish===undefined || gliding || r.mode==='brawl'?wish:this.around(b,map,cell,wish,r)
        b.form=this.form(b.id,r)
        b.speed=free===undefined?0:(r.mode==='brawl' && r.brawl.carries(b.id)>=0?.65:1)*(r.mode==='paint' && r.turf.whose(p)>=0?r.arena.allies(r.turf.whose(p),b.id) || r.turf.whose(p)===b.id?1.18:.72:1)*pace[pose.ride]*(1+(b.form>0?.5:.35)*b.form)*(r.mode==='party' && r.party.live && r.party.holder===b.id?1.5:1)
        if(out)b.speed=Math.max(b.speed,hurry*pace[pose.ride])
        else if(r.boons.has(b.id,speed,r.elapsed))b.speed*=1.35
        if(free!==undefined)b.heading=free
        b.far=r.mode==='tron' || r.mode==='train' || !plan?9:Math.hypot(plan.goal.x-p.x,plan.goal.z-p.z)
      }
      if(pose.ride==='tank')pose.pivot.slerp(b.turret.setFromAxisAngle(up,wrap((face??pose.yaw)-pose.yaw)),1-Math.exp(-5*dt))
      b.backing=Math.max(0,b.backing-dt)
      const feel=r.course && !b.up?r.rally.feel(p):undefined,sole=r.mode==='brawl' && !b.up?r.brawl.feel(p,r.elapsed):undefined
      const rate=(1-Math.exp(-9*dt))*(now<b.reel?.04:b.up && !gliding?r.mode==='brawl'?.05:.15:Math.max(.1,feel?.grip??sole?.grip??1))
      if(r.course && !down)this.hop(b,r)
      if(r.mode==='party')this.skip(b,r)
      if(feel?.bounce && b.backing<=0)b.backing=.4
      if(feel?.launch && !down){b.rise=3.4;b.up=true}
      let turn:number
      if(pose.ride==='robot'){
        const speed=down?0:b.backing>0?-b.speed:b.speed
        v.x+=(Math.sin(b.heading)*speed-v.x)*rate
        v.z+=(Math.cos(b.heading)*speed-v.z)*rate
        if(r.mode==='brawl' && !Number.isNaN(b.face))face=b.face
        turn=down || (face===undefined && !speed)?0:wrap((face??b.heading+Math.PI)-pose.yaw)*rate
      }else{
        const off=wrap(b.heading+Math.PI-pose.yaw)
        turn=down?0:MathUtils.clamp(off,-(pose.ride==='bike'?3.6:2.6)*dt,(pose.ride==='bike'?3.6:2.6)*dt)
        if(pose.ride==='bike')pose.roll=MathUtils.damp(pose.roll,MathUtils.clamp(turn/Math.max(dt,.001)*.16,-.5,.5),9,dt)
        const rival=plan?.rival,ram=pose.ride==='crawler' && !!rival && Math.abs(off)<.25 && rival.position.distanceTo(p)<.75 && Math.sin(now*.7+b.id*2.4)>.35
        // In a race they boost on the straights, once someone gets away.
        const charge=ram || r.mode==='race' && b.form>.25 && Math.abs(off)<.3
        pose.motion.boost=charge
        // No faster than the turn to the goal allows, or it circles around it.
        const most=(pose.ride==='bike'?3.6:2.6)*b.far/(2*Math.max(.05,Math.abs(off)<Math.PI/2?Math.abs(Math.sin(off)):1))
        const speed=down?0:(feel?.drag?.4:1)*(b.backing>0?-.5:Math.max(Math.min(.15,b.speed),Math.min(most,b.speed*(charge?1.75:Math.max(.35,Math.cos(off))))))
        v.x+=(-Math.sin(pose.yaw)*speed-v.x)*rate
        v.z+=(-Math.cos(pose.yaw)*speed-v.z)*rate
      }
      if(r.arsenal.pull(p,tug))v.addScaledVector(tug,6*dt)
      if(feel?.push && !down){
        v.x-=Math.sin(feel.push.yaw)*feel.push.force*dt
        v.z-=Math.cos(feel.push.yaw)*feel.push.force*dt
      }
      if(sole?.flow){p.x+=sole.flow.x*dt;p.z+=sole.flow.z*dt}
      if(r.exact){/* The tiles are all there is. */}
      else if(gliding){
        const s=v.length()
        if(s>.05 && !surface(map,cell,p.x+.14*v.x/s,p.y,p.z+.14*v.z/s,.05,1.8))v.setScalar(0)
      }
      else if(map instanceof Ground)b.explored.limit(map,p,pose.yaw,v)
      else{
        // A mesh doesn't tell unknown space apart. Stay above its triangles,
        // also when backing off or charging.
        const speed=v.length()
        if(speed>.05 && !surface(map,cell,p.x+.14*v.x/speed,p.y,p.z+.14*v.z/speed,.15,1.4))v.setScalar(0)
      }
      chassis.move(p,pose.yaw,turn,p.y,p.y,dt,map)
      chassis.yawRate=0
      pose.yaw=wrap(pose.yaw+turn)
      if(!b.up && !r.exact && map instanceof Ground)b.squeeze.update(map,chassis,p,pose.yaw,dt)
      const hit=surface(map,cell,p.x,p.y,p.z,.15,gliding?2:1.4)
      if(hit){
        b.floor=hit.y
        b.explored.visit(gliding?hit:p)
        b.slope=0
        // On its wheels it stands on two axles. A robot rolls on a ball.
        if(!b.up && !r.exact && pose.ride!=='robot'){
          const sx=axle*Math.sin(pose.yaw),sz=axle*Math.cos(pose.yaw)
          const front=surface(map,cell,p.x-sx,hit.y,p.z-sz,.13,.13)?.y ?? hit.y,rear=surface(map,cell,p.x+sx,hit.y,p.z+sz,.13,.13)?.y ?? hit.y
          b.floor=(front+rear)/2
          b.slope=Math.atan((front-rear)/(2*axle))
        }
      }
      if(b.up){
        p.y+=b.rise*dt
        b.rise-=9.81*dt
        if(gliding)b.rise=Math.max(-sink,b.rise)
        if(b.slamming && b.rise<.3)b.rise=Math.min(-3.6,b.rise)
        if(b.rise<0 && p.y<=b.floor){
          p.y=b.floor;b.up=false
          if(b.slamming){b.slamming=false;this.struck?.(p);r.act('power',p,pose.yaw,b.id)}
        }
      }else p.y=b.heave.stand(p.y,b.floor,.9,1.8,dt)
      if(b.up)b.heave.speed=0
      pose.pitch=b.nod.to(pose.pitch,b.up?0:b.slope,27,dt)
      pose.airborne=b.up
      pose.motion.ghost=now<b.ghostUntil
      pose.motion.slam=b.slamming
      party.push({...pose,id:b.id})
      b.avatar.show(pose,dt,r.gunFor(b.id),r.arena.knocked(b.id),0,out)
      const coat=r.color(b.id)
      b.avatar.status(r.vitals(b.id))
      b.avatar.paint(coat,r.arena.knocked(b.id)?0xffcb25:out?0xffffff:coat)
    }
    return party
  }
}
