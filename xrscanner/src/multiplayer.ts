import * as T from 'three'
import {Alignment,angle,baseline,features,identity,inverse,manual,maxFeatures,project,scaled,type Frame,type Point} from './alignment.ts'
import {coords,decodePose,encodePose,point,poseSize,radians,type Pose} from './poses.ts'
import {qr,qrPath} from './qr.ts'
import {newer,Room,savedRoom,saveRoom,type RoomOptions,type Saved,type Line} from './room.ts'
import {Avatar,colors} from './avatar.ts'
import {terrain} from './terrain.ts'
import {lean} from './lean.ts'
import {heading,predict,spin} from './predict.ts'
import {Spring} from './spring.ts'
import {Ground,type World} from './ground.ts'
import type {GameView} from './games.ts'
import {rideNames,type Ride} from './chassis.ts'
import {header,swapSeats,validRound} from './round.ts'
import type {Vitals} from './status.ts'
import {actions,type Action} from './gear.ts'
import {teamColors} from './field.ts'
import {Brawl} from './brawl.ts'
import {Sight,type Picture} from './sight.ts'
import type {Frame as Shot} from './frame.ts'
import {clarity,likely,type Match} from './landmarks.ts'
import {Chart,chartWords,outline,squeeze,survey,tileSpan,type Place} from './chart.ts'

const guess=new T.Vector3()
// at is when the pose was current on the other phone, in local time.
type Remote={pose:Pose,at:number,revision:number,ready:boolean}
// One wrong number in here would put a phone somewhere else for good.
function signed(words:number[]){return [...words,words.reduce((n,w)=>(n*31+w+7)&32767,1)]}
function current({pose,at}:Remote,now:number):Pose{
  const age=(now-at)/1000
  return {...pose,position:predict(pose,age),yaw:heading(pose,age)}
}
type GameSync={
  // The vote on the next game: what the host says about it, and what a guest
  // chose, by the number of the vote.
  ballot?:()=>number[]|undefined
  polled?:(words:Int16Array)=>void
  // Games won by each seat since the room opened.
  wins?:()=>number[]
  voted?:(slot:number,card:number)=>void
  // A guest would like to play this.
  proposed?:(slot:number,words:Int16Array)=>void
  snapshot:()=>number[]
  // lag is how long ago that was, in seconds.
  apply:(state:Int16Array,lag:number)=>void
  // then: the pose at the press of the button, and how long ago that was.
  fire:(pose:Pose,slot:number,action:Action,then:{pose:Pose,age:number})=>void
  ghost?:(id:number)=>boolean
  // Everyone stands on pieces of the game, which are the same for all.
  exact?:()=>boolean
  // Punches thrown, and who carries whom.
  jabs?:(id:number)=>number|undefined
  holder?:(id:number)=>number
  vitals?:(id:number)=>Vitals|undefined
  // On the way back to base.
  out?:(slot:number)=>boolean
  // Whether a guest seems to be in the wrong place on the scan of the host.
  adrift?:()=>boolean
  // How large everything is here, and that the host wants it otherwise.
  size?:()=>number
  // A crawler of someone else came down hard there, in the frame of the scan.
  slam?:(p:T.Vector3)=>void
  sized?:(n:number)=>void
  team:(slot:number)=>number
  gun:(slot:number)=>number
  ride:()=>Ride
  // Rides the host moves itself, in seats nobody has.
  bots?:()=>{id:number,pose:Pose}[]
  // Someone else sits there now. Kicked out leaves nothing behind.
  replaced:(slot:number,kicked?:boolean)=>void
  resume:(saved:Saved)=>void
  down:(slot:number)=>boolean
  title:()=>string
  busy:()=>boolean
}
const up=new T.Vector3(0,1,0)

// Wire messages (signed 16-bit words): upper edges, manual reference pair,
// host snapshot, guest pose and goodbyes. Keep geometry out of the motion
// stream. 6 is refuse in room.ts. After end a room is gone. After away its
// host may come back, and a guest who says bye gives up the seat.
const edges=1,marks=2,state=3,input=4,end=5,bye=8,tile=9,poll=10,link=11,wish=12,views=13,found=14
// Not a card, but the wish for a vote.
export const call=9
// A guest's pose can carry one more spot: where its rope holds, or where
// the phone points while that matters.
const spotSize=4
const stale=1500,lost=2600
// How far the floors of two scans may be apart at the same place, a bit more
// than half a stair.
const uneven=.2
// Ages of relayed poses travel in steps of this many milliseconds.
const ageStep=5
const blackout=7000
// Tiles of the chart, from the middle outward.
// By how much the best place in the room has to beat all others to count
// when it comes up twice in a row. Twice that will do at once.
const doubt=20
// How long a guest looks for its place before it starts without it.
const patience=1200
const spiral=Array.from({length:25},(_,i)=>[i%5-2,Math.floor(i/5)-2]).sort((a,b)=>Math.hypot(...a)-Math.hypot(...b))
const sizes=5
const sizeOf=(frame:number)=>(frame%sizes+sizes)%sizes+1
const sameFrame=(a:number,b:number)=>!!b && Math.floor(a/sizes)===Math.floor(b/sizes)
export class Multiplayer {
  room?:Room
  revision=0
  private game:GameSync
  private world=lean(new T.Group())
  private models=new Map<number,Avatar>()
  private remotes=new Map<number,Remote>()
  private alignment=new Alignment()
  private worker?:Worker
  private matching=false
  private matchTime=0
  private lostSince?:number
  private restored=0
  trackingLost=false
  // It can't see for a moment. The game goes on without it, and its ride
  // waits in the air. Only after a while does the room have to stop.
  blind=false
  // The others go on without waiting for this phone. It stays as a guest.
  private stepDown(){
    const room=this.room!
    if(!room.host || !room.slots.length)return
    const {key,token}=room,faces=this.faces,frame=this.hostFrame,round=this.game.snapshot(),revision=this.revision
    this.start(key,{token,seat:()=>this.slot,gen:room.gen})
    this.room!.wait(1200)
    this.faces=faces
    this.line={frame,f:identity}
    this.lastRound=round.length>1 && !(round[10]&2)?round.slice(0,header):undefined
    this.revision=revision
    this.mayHost=true
    this.heir=-1
    this.hostGone=0
  }
  suspend(){
    if(!this.room || this.trackingLost)return
    this.stepDown()
    this.trackingLost=true
    this.restored=this.deadline=0
    this.ready=false
    this.actions.length=0
    this.aim=this.pending=undefined
    this.resetWorker()
    this.alignment.observe(undefined,identity,performance.now())
    // Hidden XR sessions can stop delivering frames immediately.
    if(this.guest)this.room.send(0,[input,this.revision])
    // Tell everyone that play is paused before frames stop.
    else for(const i of this.room.slots)this.room.send(i,this.hostState(i,this.common(undefined,performance.now()),performance.now()))
  }
  tracking(ok:boolean,now:number){
    if(!ok){
      this.restored=0
      this.lostSince??=now
      this.blind=!this.trackingLost && now-this.lostSince>350
      if(now-this.lostSince>blackout){this.blind=false;this.suspend()}
    }else{
      this.lostSince=undefined
      if(this.blind && ++this.restored>=3)this.blind=false
      if(this.trackingLost && ++this.restored>=4){
        this.trackingLost=false
        this.lastMap=-Infinity
        this.nextSend=0
      }
    }
  }
  private resetWorker(){
    this.worker?.terminate()
    this.worker=undefined
    this.matching=false
  }
  private hostMarks:Point[]=[]
  private fixed?:Frame
  private marking?:Point[]
  private aim?:T.Vector3
  private ray=new T.Ray()
  private camera=new T.Matrix4()
  private lastMap=-Infinity
  private lastState=-Infinity
  private nextSend=0
  private lastSent=0
  // The own pose as the others know it, and until when it is news to them.
  private told?:{pose:Pose,at:number}
  private newsUntil=0
  private lastSend=new Map<number,{at:number,words:number[]}>()
  slot=0
  // -1 waits for each current seat, positive values count down in tenths.
  phase=0
  private deadline=0
  private ready=false
  private readyMask=0
  private roster=0
  // The host can go ahead when someone in the room doesn't get ready.
  private force=false
  private waitingSince=0
  private nextHud=0
  private bearing=''
  // Button presses wait here until the host confirms them. Poses may get
  // lost, a press may not, and it must not count twice.
  private actions:{id:number,action:Action,at:number}[]=[]
  private actionId=0
  private handled=new Map<number,number>()
  // Changes with the host's coordinate system. Alignments don't outlive it.
  private hostFrame=0
  // How large rides are in the room. It is part of the number of the host's
  // coordinates, so nothing in other units is ever mistaken for the present.
  size=1
  // The host wants another size.
  resize(n:number){
    if(this.room?.host){
      this.hostFrame+=n-sizeOf(this.hostFrame)
      this.revision=(this.revision+1)&32767
      this.lastMap=-Infinity
    }
    this.scale(n)
  }
  private scale(n:number){
    const k=this.size/n
    if(k===1)return
    this.size=n
    this.alignment.scale(k)
    for(const f of ['eased','fixed','guess','rough'] as const)if(this[f])this[f]=scaled(this[f]!,k)
    if(this.line)this.line={...this.line,f:scaled(this.line.f,k)}
    this.hostMarks=this.hostMarks.map(p=>({x:p.x*k,y:p.y*k,z:p.z*k}))
    for(const r of this.remotes.values()){r.pose.position.multiplyScalar(k);r.pose.motion.velocity.multiplyScalar(k)}
    this.pending=this.lender=this.told=undefined
    this.lifts.clear()
    this.chart.clear()
    this.charted.clear()
    this.resetWorker()
    this.cancel()
    this.game.sized?.(n)
  }
  // Finds the place of this phone by what the room looks like.
  readonly sight=new Sight()
  // What the others know about the room, in its coordinates.
  readonly chart=new Chart()
  // When each tile of the own scan went out, and what it said.
  private charted=new Map<string,{at:number,sum:number}>()
  private nextTile=0
  private around=0
  private nextCompare=0
  // How well the two scans fit, 1 at best. Undefined if that can't be told.
  quality?:number
  // How often in a row they didn't fit at all. Then it looks everywhere.
  private poor=0
  // Tries to line up by corners that found none in common.
  private cornerless=0
  private nextSearch=0
  private searches=0
  private trusted=0
  private linked=-1
  private toast=''
  private toastUntil=0
  private nextSave=0
  // Guests remember enough of the round to carry it on without the host.
  private lastRound?:number[]
  private mayHost=false
  private hostGone=0
  // Who takes over from a host that said goodbye.
  private heir=0
  private ui:(id:string)=>HTMLElement
  private elMessage=''
  private guestState?:Int16Array
  private guestAt=0
  private lastUI=''
  constructor(scene:T.Object3D,el:(id:string)=>HTMLElement,game:GameSync,close:()=>void){
    this.ui=el
    this.game=game
    scene.add(this.world)
    this.sight.found=(by,m)=>this.spot(by,m)
    el('playerReady').onclick=()=>{
      if(this.guest)this.ready=true
      else this.force=true
    }
    el('copyInvite').onclick=()=>void this.invite(false)
    el('shareInvite').onclick=()=>void this.invite(true)
    el('showCode').onclick=()=>{this.coded=!this.coding;this.display()}
    el('alignRoom').onclick=()=>{
      this.marking=[]
      this.aim=undefined
      el('markPanel').hidden=false
      el('markInfo').textContent='Aim at the first shared spot'
      el('markSpot').textContent='Mark A'
      close()
    }
    el('markSpot').onclick=()=>this.mark()
    el('cancelMarks').onclick=()=>this.cancel()
    el('autoAlign').onclick=()=>{
      this.fixed=undefined
      this.alignment=new Alignment()
      this.elMessage=''
    }
  }
  get guest(){return !!this.room && !this.room.host}
  get transform(){return this.guest?this.fixed??this.eased??this.alignment.frame??this.guess:identity}
  // Where it really is, not where it shows itself on the way there. Only this
  // is for the others.
  private get known(){return this.fixed??(this.tentative?undefined:this.alignment.frame)}
  private tentative=false
  // A better alignment moves everything the others do. Let it glide over
  // rather than jump.
  private eased?:Frame
  // Nobody waits for that. Until a phone knows where it is, it plays as if it
  // stood with the others, and everything moves to its place later on.
  private guess?:Frame
  private lostAt=0
  private rough?:Frame
  private get guessing(){return !this.known}
  private suppose(map:World,center:Point,now:number){
    if(this.alignment.frame || this.fixed || !this.guestState && !this.mayHost){this.lostAt=0;return}
    this.lostAt||=now
    const floor=map instanceof Ground?map.floor:center.y
    if(this.guess || now-this.lostAt<patience || Number.isNaN(floor))return
    // The best place by shape makes most of the floor and the furniture fit,
    // even if it may be the wrong one.
    if(this.rough){this.guess=this.rough;return}
    const all=[...this.remotes.values()].map(r=>r.pose.position),n=all.length,known=this.chart.size>0
    if(!n && !known)return
    const at=n?{x:all.reduce((s,p)=>s+p.x,0)/n,y:Math.min(...all.map(p=>p.y)),z:all.reduce((s,p)=>s+p.z,0)/n}:this.chart.middle()
    const a=this.slot*2.1
    this.guess={x:at.x+.5*Math.sin(a)-center.x,y:(known?this.chart.middle().y:at.y)-floor,z:at.z+.5*Math.cos(a)-center.z,yaw:0}
  }
  private ease(dt:number,center:Point){
    const to=this.alignment.frame,from=this.eased??this.guess,guessed=!!this.guess
    if(!to || this.fixed){this.eased=undefined;if(this.fixed)this.guess=undefined;return}
    if(!from){this.eased=to;return}
    if(from===to)return
    const p=project(from,center),q=project(to,center),turn=angle(to.yaw-from.yaw),far=Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)
    if(!guessed && (far>1.5 || Math.abs(turn)>1) || far<.002 && Math.abs(turn)<.002){this.eased=to;this.guess=undefined;return}
    const k=1-Math.exp(-(guessed?6:3.5)*dt),yaw=from.yaw+k*turn,c=Math.cos(yaw),s=Math.sin(yaw)
    this.eased={yaw,x:p.x+k*(q.x-p.x)-c*center.x-s*center.z,y:from.y+k*(to.y-from.y),z:p.z+k*(q.z-p.z)+s*center.x-c*center.z}
  }
  // Nothing has come in for a while, but the game is known well enough to
  // drive on in it until the connection or someone else is back.
  get cut(){return !!this.guest && !this.trackingLost && !!this.transform && this.mayHost && !this.phase && performance.now()-this.lastState>2000}
  // The others can't go on, or this phone can't.
  get stuck(){return this.paused && !this.cut}
  // The game changed hands just now. It is the same game.
  private carrying=-Infinity
  // The number and color of the player in each seat. Seats swap when another
  // phone takes over, people stay who they are.
  faces=[0,1,2,3]
  who(i:number){return 'P'+(this.faces[i]+1)}
  get carried(){return performance.now()<this.carrying}
  get paused(){return this.trackingLost || this.guest && (!this.transform || performance.now()-this.lastState>2000)}
  get party(){
    return [...this.remotes].filter(([,r])=>r.revision===this.revision && performance.now()-r.at<stale)
      .map(([id,r])=>({...this.lifted(id,r,performance.now()),id}))
  }
  // By how much the floor here is higher than something of the round that lies
  // on it for the host.
  uneven(map:World,p:Point){
    const f=this.transform
    if(!f || !(map instanceof Ground))return
    const q=project(inverse(f),p),y=map.height(q.x,q.z,q.y-uneven,q.y+uneven,q.y)
    return y===undefined?undefined:y-q.y
  }
  private lifted(id:number,r:Remote,now:number){
    const p=current(r,now)
    p.position.y+=this.lifts.get(id)??0
    return p
  }
  // Every scan has bumps of its own, so a ride that stands on the floor of
  // one phone floats above that of another or sinks into it. Everybody puts
  // the others on their own floor. In the air, and where there is no floor
  // yet, the last difference still holds.
  private lifts=new Map<number,number>()
  private springs=[0,1,2,3].map(()=>new Spring())
  // The same for a spot that a guest points at on its own floor.
  private landed(p:T.Vector3){
    const map=this.map
    if(map instanceof Ground && !this.game.exact?.())p.y=map.height(p.x,p.z,p.y-uneven,p.y+uneven,p.y)??p.y
    return p
  }
  private map?:World
  private level(map:World,f:Frame,now:number,dt:number){
    const local=inverse(f)
    this.map=map
    for(const [i,r] of this.remotes){
      const {pose}=r,old=this.lifts.get(i)
      let to=old??0
      if(this.game.exact?.())to=0
      else if(map instanceof Ground && !pose.airborne && !pose.motion.rescue){
        const q=project(local,predict(pose,(now-r.at)/1000,guess)),y=map.height(q.x,q.z,q.y-uneven,q.y+uneven,q.y+to)
        if(y!==undefined)to=y-q.y
      }
      if(old===undefined)this.springs[i].speed=0
      this.lifts.set(i,old===undefined?to:this.springs[i].to(old,to,14,dt))
    }
  }
  prepare(wait:boolean){
    this.phase=wait?-1:0
    this.deadline=this.readyMask=this.roster=0
    this.actions.length=0
    this.ready=this.force=false
    this.waitingSince=0
    this.ui('readyPanel').hidden=!wait
  }
  private barrier(now:number,slots:number[],placed:boolean){
    if(!this.phase)return
    if(!this.guest){
      this.roster=1
      this.readyMask=placed && !this.game.busy() && !this.marking?1:0
      for(const i of slots){
        this.roster|=1<<i
        const r=this.remotes.get(i)
        if(r?.ready && r.revision===this.revision && r.pose.ride===this.game.ride() && now-r.at<stale)this.readyMask|=1<<i
      }
      const some=(this.readyMask&1) && this.readyMask!==1
      if(!some)this.waitingSince=0
      else this.waitingSince||=now
      if(this.roster===1 || (this.readyMask!==this.roster && !(this.force && some))){
        this.deadline=0
        this.phase=-1
      }else{
        if(!this.deadline)this.deadline=now+1800
        this.phase=Math.max(0,Math.ceil((this.deadline-now)/100))
      }
    }
    const el=this.ui
    el('readyPanel').hidden=!this.phase
    const seats=[0,1,2,3].filter(i=>this.roster&(1<<i))
    const label=this.phase>0?'Starting in '+Math.ceil(this.phase/10):
      !placed?'Scan ground to place your ride':this.roster===1?'Waiting for guests':
      seats.map(i=>this.who(i)+(this.readyMask&(1<<i)?' ✓':' …')).join('  ')
    const info=this.game.title()+' · '+label
    if(el('readyInfo').textContent!==info)el('readyInfo').textContent=info
    const button=this.guest?'Ready':'Start now'
    if(el('playerReady').textContent!==button)el('playerReady').textContent=button
    el('playerReady').hidden=this.guest?this.ready || !placed || this.paused:
      this.force || this.phase>0 || !this.waitingSince || now-this.waitingSince<6000
  }
  // Everyone else in the room as this phone knows it: linked, or expected back.
  get others(){
    const room=this.room
    if(!room)return []
    const slots=room.host?room.slots:[0,1,2,3].filter(i=>i!==this.slot && this.linked>0 && this.linked&(1<<i))
    return [...slots.map(id=>({id,away:false,ms:room.host?room.rtt(id):id?0:room.rtt(0)})),...(room.host?room.missing:[]).map(id=>({id,away:true,ms:0}))]
  }
  kick(slot:number){
    this.room?.kick(slot)
    this.remotes.delete(slot)
    this.game.replaced(slot,true)
  }
  // A room this tab was in and didn't leave for good.
  get saved(){const s=this.room?undefined:savedRoom();return s?.left?undefined:s}
  // Tests supply their own network.
  load?:RoomOptions['load']
  start(key?:string,options:RoomOptions={}){
    // The room this phone has just claimed.
    const own=options.resume && this.claim?.ready?this.claim:undefined
    if(own)this.claim=undefined
    this.leave()
    const saved=savedRoom()
    // A guest who opens the same invite again gets the old seat.
    const before=key && saved && (!saved.host || saved.left) && saved.key===key?saved:undefined
    if(before && !options.token)options={...options,token:before.token,gen:before.gen}
    if(before?.host && !options.seat)options={...options,seat:()=>this.slot}
    this.lastRound=options.resume?.round
    const listener:ConstructorParameters<typeof Room>[1]={
      opened:(slot,returning)=>{
        this.lastMap=-Infinity
        this.nextSend=this.nextGreet=0
        this.greet=performance.now()+2000
        this.lastSend.delete(slot)
        if(this.guest)this.heir=0
        else{
          this.handled.delete(slot)
          if(!returning)this.game.replaced(slot)
        }
      },
      dropped:i=>{
        if(this.guest){
          // The others stand where they were seen last.
          if(!this.mayHost)this.remotes.clear()
          this.guestState=undefined
          this.lastState=-Infinity
          this.actions.length=0
        }else this.remotes.delete(i)
        this.lastSend.delete(i)
      },
      receive:(i,d)=>this.receive(i,d),
      taken:gen=>{
        // The room went on with another host while this phone was gone.
        const {key,token}=room,seat=options.resume?.former??0,frame=this.hostFrame
        if(this.room!==room)return
        this.going=gen
        const faces=this.faces
        this.start(key,{token,seat:()=>this.slot||seat,gen:gen??room.gen})
        this.faces=faces
        // The others were lined up with this phone, if AR kept running.
        this.line={frame,f:identity}
        // Or the name is only blocked by a phone that crashed. Be ready to
        // try again.
        this.lastRound=options.resume?.round
        this.revision=options.resume?.revision??0
        this.slot=seat
        this.linked=1|1<<seat
        this.mayHost=true
        this.save()
      }
    }
    this.size=this.game.size?.()??1
    const room=this.room=own??new Room(key,listener,{seat:()=>this.slot||-1,load:this.load,...options})
    own?.listen(listener)
    if(room.host){
      this.hostFrame=sizes*(1+Math.floor(Math.random()*6400))+this.size-1
      if(options.resume){this.revision=options.resume.revision;this.line=options.resume.line;this.faces=options.resume.faces??[0,1,2,3]}
    }else if(before?.member){
      // The host may be gone by now, and the others may have reloaded as
      // well. Whoever remembers the room can still carry it on.
      this.mayHost=true
      this.slot=before.former??0
      this.revision=before.revision
      this.lastRound=before.round
    }
    this.save()
    this.display()
  }
  private save(left=false){
    const room=this.room
    if(!room || room.error)return
    const round=room.host?this.game.snapshot():this.lastRound??[0]
    saveRoom({key:room.key,host:room.host,token:room.token,at:Date.now(),revision:this.revision,seats:room.host?room.seats:[],
      round:round.length>1?round.slice(0,header):undefined,former:room.host?0:this.slot,member:room.host || this.mayHost,left:left || undefined,gen:room.gen,faces:this.faces,wins:this.game.wins?.()})
  }
  // Leaving for good ends the room or gives up the seat. Otherwise, as when
  // AR closes, both can be resumed.
  leave(forGood=false){
    this.unclaim()
    const room=this.room
    if(room){
      // Sent away, or another version. Start afresh next time.
      if(forGood && room.error)saveRoom();else this.save(forGood)
      this.prepare(false)
      room.close(room.host?this.going===undefined?[end,this.revision,Math.min(3,...room.slots)]:[end,this.revision,0,this.going]:[forGood?bye:input,this.revision])
    }
    this.room=this.going=undefined
    this.resetWorker()
    this.sight.stop()
    this.trackingLost=this.blind=false
    this.eased=undefined
    this.lostSince=undefined
    this.alignment=new Alignment()
    this.fixed=this.guestState=this.pending=undefined
    this.hostMarks=[]
    this.forget(this.staying)
    this.remotes.clear()
    this.lastSend.clear()
    this.handled.clear()
    this.lastState=this.lastMap=-Infinity
    this.told=undefined
    this.newsUntil=this.lastSent=0
    this.slot=this.revision=this.hostFrame=this.toastUntil=this.actionId=0
    this.linked=-1
    this.hostGone=this.heir=0
    this.faces=[0,1,2,3]
    this.mayHost=false
    this.line=undefined
    this.lastRound=undefined
    this.bearing=''
    this.world.visible=false
    for(const a of this.models.values())a.hide()
    this.cancel()
    this.elMessage=this.lastUI=''
    this.coded=undefined
    this.display()
  }
  // Announce who came and went. The host sends both groups to everyone.
  private presence(linked:number,missing:number,now:number){
    const before=this.linked,names=(mask:number)=>[0,1,2,3].filter(i=>mask&(1<<i) && i!==this.slot).map(i=>this.who(i)).join(', ')
    this.linked=linked
    // Everyone finds each other again after someone took over. That's no news.
    if(before<0 || before===linked || now<this.eager && !(before&~linked))return
    const gone=names(before&~linked&missing),quit=names(before&~linked&~missing),joined=names(linked&~before)
    this.toast=gone?gone+' lost connection':quit?quit+' left':joined?joined+' connected':''
    this.toastUntil=now+3500
  }
  // Without its host a room would be over. The guests take turns, lowest
  // number first, at claiming the name the invite points to. The signaling
  // server gives it to one phone only, and the others find that phone
  // there. If the old host still holds the name, the claim fails and this
  // phone goes back to waiting.
  private succeed(now:number){
    const room=this.room
    if(!room || room.host || room.error || room.slots.length || !this.mayHost){this.hostGone=0;this.unclaim();return}
    this.hostGone||=now
    if(this.claim)return
    // Nobody has to say again that they are ready.
    this.eager=this.carrying=now+25000
    const others=[1,2,3].filter(i=>i<this.slot && this.linked&(1<<i)).length
    // One who said goodbye won't be back. The name of the room belongs to one
    // phone at a time, so two can't host by mistake.
    if(!room.ready || (this.heir===this.slot?now-this.hostGone<500:room.ghost?now-room.ghostAt<200+2500*others:now-this.hostGone<1500+2500*others))return
    // Ask for the name first. The game only changes hands once it is there, so
    // a phone that merely lost its own connection notices nothing.
    const {key,token}=room,gen=room.gen+Number(room.ghost),basis={key,token,host:true,at:Date.now(),seats:[],revision:0,former:this.slot,gen,wins:this.game.wins?.()}
    const claim:Room=this.claim=new Room(undefined,{
      opened(){},dropped(){},receive(){},
      named:()=>{if(this.claim===claim && this.room===room && !room.slots.length)this.takeOver(basis);else claim.close()},
      taken:()=>{
        claim.close()
        if(this.claim!==claim)return
        this.claim=undefined
        this.hostGone=performance.now()
        if(gen>room.gen && !room.slots.length)room.move(gen)
      }
    },{resume:basis,load:this.load})
  }
  private claim?:Room
  // Under which name the others are that this group joins.
  private going?:number
  private unclaim(){this.claim?.close();this.claim=undefined}
  private takeOver(basis:Saved){
    const now=performance.now(),seat=this.slot,round=this.lastRound,f=this.known??this.transform,toast=this.heir?this.toast:this.who(0)+' lost connection',faces=[...this.faces]
    ;[faces[0],faces[seat]]=[faces[seat],faces[0]]
    this.staying=true
    this.game.resume({...basis,faces,revision:this.revision,former:seat,
      round:round && swapSeats(round,seat),line:f && this.hostFrame?{frame:this.hostFrame,f,guess:this.guessing}:undefined})
    this.staying=false
    this.toast=toast
    this.toastUntil=now+2500
    this.eager=this.carrying=now+25000
  }
  // How this phone was lined up with the host before. Whoever takes over sends
  // the same, so the others know right away where they are in the new room.
  private line?:Line
  private relink(d:Int16Array){
    const {line}=this,from=point(d,3)
    if(!line || line.frame!==d[2] || d[1]!==this.hostFrame || this.fixed || this.alignment.frame && !this.alignment.rough)return
    const heir={...from,yaw:d[6]/1000},p=project(inverse(heir),line.f),f={x:p.x,y:p.y,z:p.z,yaw:angle(line.f.yaw-heir.yaw)}
    // If either of them only guessed where it stands, this is a guess too.
    // Good enough to go on with, but still to be found out.
    if(line.guess || d[7])this.guess??=f
    else this.alignment.adopt(f,performance.now())
    this.line=undefined
    this.toastUntil=0
  }
  private bridge(line:Line){return signed([link,this.hostFrame,line.frame,...coords(line.f),radians(line.f.yaw),line.guess?1:0])}
  // Whoever just came in gets it a few times, in case one gets lost.
  private greet=0
  private nextGreet=0
  // The host restarted in another coordinate system.
  // Another phone counts now, in its own coordinates. How the two fit comes in
  // a packet of its own, which may be late or lost. Until then this phone goes
  // on with what it has instead of showing nothing.
  private next={frame:0,at:0}
  private early(frame:number){
    if(frame===this.hostFrame || sameFrame(frame,this.hostFrame) || !this.hostFrame || !this.transform || !this.mayHost)return false
    const now=performance.now()
    if(this.next.frame!==frame)this.next={frame,at:now}
    return now-this.next.at<1500
  }
  private rebase(frame:number){
    if(frame===this.hostFrame || !(frame>0))return
    const same=sameFrame(frame,this.hostFrame)
    this.scale(sizeOf(frame))
    if(same){this.hostFrame=frame;return}
    const f=this.known??this.transform
    if(this.hostFrame && f && !this.room?.host)this.line={frame:this.hostFrame,f,guess:this.guessing}
    const again=!!this.hostFrame
    this.hostFrame=frame
    this.forget(again && !!this.line && this.line.f===f && !this.guessing)
    if(!again)return
    this.resetWorker()
    this.alignment=new Alignment()
    this.eased=this.fixed=this.pending=undefined
    this.hostMarks=[]
    this.toast='Aligning again'
    this.toastUntil=performance.now()+2500
  }
  // The scan with floor of the others in it.
  private lender?:Ground
  // When another phone takes over, that floor is still where it was. Only what
  // the new one says differently changes, for a while.
  private keep=0
  private staying=false
  private forget(handover=false){
    if(handover)this.keep=performance.now()+12000
    else{this.lender?.giveBack();this.lender=undefined}
    this.sight.sure=-Infinity
    this.surest=0
    this.tentative=false
    this.guess=this.rough=undefined
    this.lostAt=0
    this.chart.clear()
    this.charted.clear()
    this.quality=undefined
    this.poor=0
    this.nextTile=this.around=this.nextCompare=this.cornerless=this.nextSearch=this.searches=this.trusted=0
  }
  // Pass on what this phone has scanned, one small tile after another, those
  // close by first, and only what is new.
  private spread(map:World,center:Point,now:number){
    const room=this.room!,f=this.guest?this.known:identity,floor=map instanceof Ground?map.reach?.ready && map.reach.size>.5?map.floor:undefined:undefined
    if(!(map instanceof Ground) || floor===undefined || Number.isNaN(floor) || !f || !room.slots.length || now<this.nextTile)return
    // Someone who is out of line would only confuse the others.
    if(this.guest && (now-Math.max(this.alignment.confirmed,this.fixed?now:0)>8000 || this.game.adrift?.()))return
    this.nextTile=now+110
    const at=project(f,center),frame=this.guest?inverse(f):undefined,base=Math.round((floor+f.y)/.005)*.005
    for(let tries=0;tries<2;tries++){
      const [a,b]=spiral[this.around++%spiral.length],u=Math.floor(at.x/tileSpan)+a,v=Math.floor(at.z/tileSpan)+b
      const {data,known}=survey(map,u,v,base,frame)
      // With several guests the host knows more than it has seen itself.
      if(known+(room.host && room.slots.length>1?this.chart.fill(data,u,v,base):0)<8)continue
      const words=squeeze(data),sum=words.reduce((n,w)=>(n*31+w)|0,known),k=u+','+v,old=this.charted.get(k)
      if(old && now-old.at<(old.sum===sum?15000:1500))continue
      this.charted.set(k,{at:now,sum})
      for(const i of room.slots)room.send(i,[tile,this.hostFrame,u,v,Math.round(base/.005),...words])
      return
    }
    // Everything is said for now.
    this.nextTile=now+250
  }
  private hear(d:Int16Array,now:number){
    if(d.length!==5+chartWords || Math.abs(d[2])>100 || Math.abs(d[3])>100)return
    this.chart.store(d[2],d[3],d[4]*.005,d.subarray(5),now)
  }
  // Whether the player wants to see the code. Without a say it is there as long
  // as nobody else is.
  private coded?:boolean
  private coding=false
  private drawn=''
  private address(key:string){const {origin='',pathname='/'}=globalThis.location ?? {};return origin+pathname+'#play='+key}
  private draw(key:string){
    if(this.drawn===key)return
    this.drawn=key
    const rows=qr(this.address(key))
    if(!rows)return
    const {size,d}=qrPath(rows)
    this.ui('codeImage').setAttribute?.('viewBox',`0 0 ${size} ${size}`)
    this.ui('codePath').setAttribute?.('d',d)
  }
  // Anyone in the room can bring someone along.
  private async invite(share:boolean){
    const room=this.room
    if(!room)return
    const url=this.address(room.key)
    try{
      if(share && navigator.share)await navigator.share({title:'Join my XR Playground',url})
      else await navigator.clipboard.writeText(url)
      if(this.room===room)this.elMessage=share?'Invite shared':'Invite link copied'
    }catch(e){
      if(this.room===room && !(e instanceof DOMException && e.name==='AbortError'))this.elMessage=url
    }
  }
  private cancel(){
    this.marking=undefined
    this.ui('markPanel').hidden=true
  }
  private mark(){
    const pair=this.marking,room=this.room
    if(!pair || !room)return
    const say=(s:string)=>this.ui('markInfo').textContent=s
    if(!this.aim)return say('Point at scanned ground')
    if(!pair.length){
      pair.push(this.aim.clone())
      this.ui('markSpot').textContent='Mark B'
      return say('Aim at B, ideally 1–2 m from A')
    }
    const points=[pair[0],this.aim.clone()]
    if(baseline(points)<.6)return say('Choose B at least 60 cm from A')
    if(room.host){
      this.hostMarks=points
      this.lastMap=-Infinity
      this.elMessage='A and B set. Guests can mark the same spots in order.'
    }else{
      const frame=manual(points,this.hostMarks)
      if(!frame){pair.length=0;this.ui('markSpot').textContent='Mark A';return say('Spots disagree. Start again at A.')}
      this.fixed=frame
      this.elMessage='Using marked spots'
    }
    this.cancel()
  }
  // How the room is doing, and whether that is as it should be.
  mood=''
  fine=true
  private display(){
    const room=this.room,el=this.ui,now=performance.now()
    const n=room?.slots.length??0,host=room?.host
    const ready=!!host && !!room?.ready
    const status=!room?'':room.error || (this.trackingLost?'Tracking paused · revisit scanned ground':host?
      ready?(n+1)+'/4 in the room'+(n?' · '+this.remotes.size+' aligned':''):room.offline && !n?'No connection to the server · Retrying':n || room.reconnecting?'Restoring invites…':'Opening room…':
      !n?room.offline?'No connection to the server · Retrying':room.blocked>1?'Found the room, but no way to it · Retrying':this.heir?'Carrying on…':room.notice?room.notice+' · Retrying':
        !room.reconnecting?'Joining…':this.linked<0?'Nobody there yet · Retrying':'Connection lost · Retrying':
      now-this.lastState>2000?'Waiting for the others…':!this.transform?'Joining the others…':this.lost && !this.alignment.frame?'Finding your spot · Look around the room':
      this.fixed?'Aligned by marks':now-this.alignment.confirmed>10000?'Using last match · rescan together':'Aligned')
    const toast=now<this.toastUntil?this.toast:'',held=host?room!.missing.map(i=>this.who(i)).join(', '):''
    // Both are online, but their networks let nothing through.
    const strange=!!room && now-room.strangerAt<60000
    const walled=!!room && room.blocked>1 && !toast
    const advice=walled?(host?'Someone found the room but can’t get through. ':'')+'Take the same Wi-Fi on all phones, or the hotspot of one of them.':''
    const weak=!!room && room.slots.some(i=>room.rtt(i)>350)
    const key=[status,toast,held,weak,walled,strange,this.slot,!!this.fixed,this.hostMarks.length,this.coded,n,this.elMessage,this.bearing,!!this.marking].join('|')
    if(key===this.lastUI)return
    this.lastUI=key
    const open=ready || !host && n>0
    this.coding=open && n<3 && (this.coded ?? !n)
    if(this.coding)this.draw(room!.key)
    el('inviteCode').hidden=!this.coding
    el('showCode').hidden=!open || n>2
    el('showCode').setAttribute?.('aria-expanded',String(this.coding))
    el('hostRoom').hidden=!!room
    el('roomActions').hidden=!room
    el('copyInvite').hidden=!open
    el('shareInvite').hidden=!open || !navigator.share
    el('alignRoom').hidden=!room || (!host && !this.hostMarks.length)
    el('autoAlign').hidden=!this.fixed
    el('roomHelp').textContent=!room?'Invite up to 3 friends.':!host && this.hostMarks.length?'Mark the same two spots as the host.':''
    el('roomStatus').textContent=status
    el('roomMessage').textContent=this.elMessage || (strange?'Someone has another version of the app. Reload the page on both phones.':walled?advice:held?'Holding a seat for '+held+'.':weak?'The connection is slow. Rides may lag behind.':'')
    this.fine=!room || host && ready || /^(Aligned|Using)/.test(status)
    this.mood=!room?'':toast && !this.paused?toast:!this.fine?status+(walled?'. '+advice:''):walled?advice:weak?'The connection is slow. Rides may lag behind.':host?status:'In the room · '+(room.slots.length+1)+' phones'
    this.fine&&=!weak
  }
  private pending?:Point[]
  // The rough maps of the room tell whether both scans still lie on top of
  // each other, more often and with less to go by than corners do.
  private compare(map:World,center:Point){
    const now=performance.now(),{frame}=this.alignment,floor=map instanceof Ground && map.reach?.ready?map.floor:undefined
    // Corners are more exact, so they get the first try.
    if(this.fixed || this.matching || this.chart.size<2 || !frame && !this.cornerless || floor===undefined || Number.isNaN(floor) || !(map instanceof Ground) || now<this.nextCompare)return false
    this.nextCompare=now+(frame?2100:1700)
    const own=outline(map,center,floor),anchor={x:center.x,y:center.y,z:center.z}
    if(own.length<4*60)return false
    // Now and then look everywhere again, more often in the beginning. The
    // first place was found with little to go by.
    const y=this.chart.middle().y-floor,astray=this.poor>2,search=!frame || astray || now>=this.nextSearch
    try{
      const worker=this.worker??=new Worker(new URL('./matcher.js?v='+__SCANNER_BUILD__,import.meta.url),{type:'module'})
      this.matching=true
      this.matchTime=now
      worker.onmessage=({data}:{data:{place?:Place,frame?:Frame,score?:number,relief?:number,gain?:number,shift?:number,turn?:number}})=>{
        if(this.worker!==worker)return
        this.matching=false
        const t=performance.now(),seen=t-this.sight.sure<40000,{place,frame:next,score=-1,relief=0,gain=0,shift=0,turn=0}=data
        if(place)this.rough=place.frame
        if(this.fixed)return
        if(seen){
          this.nextSearch=t+20000
          if(!search && relief>=25){this.quality=score;this.alignment.confirm(t)}
          return
        }
        if(search){
          // The evidence is in natural logarithms, but neighboring cells say
          // much the same.
          const at=place && project(place.frame,anchor),was=frame && project(frame,anchor)
          const near=!!at && !!was && Math.hypot(at.x-was.x,at.z-was.z)<.3 && Math.abs(angle(place!.frame.yaw-frame!.yaw))<.24
          const least=doubt*this.sight.doubts(t),clear=!!place && !near && place.gap>least && place.lead>least
          // Noise makes a good place look poor from close by.
          if(near && place!.gap>doubt/2){this.poor=0;this.trusted=t+25000}
          if(near && this.alignment.rough && place!.gap>doubt/2)this.alignment.blend(place!.frame,anchor,1/(2+Math.min(3,this.searches)),t)
          else if(clear && !frame && place!.gap>2*least)this.alignment.adopt(place!.frame,t)
          else if(clear)this.alignment.observe(place!.frame,anchor,t,true)
          // Look close by again in between.
          else if(astray)this.poor=1
          this.alignment.settle(y)
          // Has it another place in mind, then ask again soon.
          const waits=clear && !!frame && this.alignment.frame?.x===frame.x
          if(!waits)this.searches++
          this.nextSearch=waits?t:t+(this.searches<8?6000:20000)
          return
        }
        if(relief<25 || this.alignment.frame!==frame)return
        this.quality=score+(gain>.1?gain:0)
        this.poor=this.quality<.12 && relief>50?this.poor+1:0
        // Clearly better somewhere else, or fine where it is.
        const rough=this.alignment.rough
        if(next && score+gain>.35 && (rough?gain>.02:gain>.1 && (shift>.08 || turn>.04)))this.alignment.observe({...next,y},anchor,t,true)
        else if(score>.35 || t<this.trusted && score>0)this.alignment.confirm(t)
        this.alignment.settle(y)
      }
      worker.onerror=()=>{if(this.worker===worker)this.resetWorker()}
      worker.postMessage({tiles:this.chart.export(),own,center:anchor,frame,search,y})
      return true
    }catch{this.resetWorker();return false}
  }
  // Whether to take a picture for that now.
  // Alone they only serve to find back after the phone lost track of itself.
  glance(now:number,astray=false){
    const room=this.room
    if(astray || !room)return this.sight.wants(now,false,false,false,astray)
    return !this.trackingLost && !this.blind && this.sight.wants(now,this.lost,!this.guest && this.remotes.size<room.slots.length,!room.slots.length)
  }
  private get lost(){return this.guest && !this.fixed && this.sight.sure===-Infinity}
  // Pictures and what is known from them stay in metres.
  see(picture:Picture,shot:Shot,astray=false){this.sight.see(picture,shot,this.guest && !this.fixed && !!this.room?.slots.length,this.lost,astray)}
  // Around where this phone is, in its own coordinates.
  private last:Point=identity
  // This phone knows where someone else stands. They are told, in the
  // coordinates of the room.
  private spot(by:number,m:Match){
    const room=this.room,f=this.guest?this.known:identity
    if(!room || !f || this.guest && this.sight.sure===-Infinity && !this.fixed || !likely(m))return
    const p=project(f,scaled(m.frame,1/this.size)),words=[found,by,this.hostFrame,Math.min(999,m.count),Math.min(999,m.other),...coords(p),radians(angle(f.yaw+m.frame.yaw))]
    // Once more in case it gets lost.
    room.send(this.guest?0:by,words)
  }
  // What looks the same lies in the same place. That says more than heights
  // and corners, so while it holds those only watch.
  private sighted(m:Match,center:Point,now:number){
    if(!this.guest || this.fixed || this.trackingLost)return
    const near=(a:Frame,b:Frame)=>{const p=project(a,center),q=project(b,center);return Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<.45 && Math.abs(angle(a.yaw-b.yaw))<.35}
    // The clearest one of the last minute counts, whoever it came from.
    const old=this.alignment.frame,z=clarity(m)
    if(!z){
      // It keeps looking, but whoever has no place yet stands there meanwhile.
      const maybe=likely(m)
      if(this.sight.sure===-Infinity && (!old || this.tentative) && maybe>this.surest){
        if(old && near(old,m.frame))this.alignment.blend(m.frame,center,.5,now)
        else this.alignment.adopt(m.frame,now)
        this.surest=maybe
        this.tentative=true
      }
      return
    }
    if(old && near(old,m.frame))this.alignment.blend(m.frame,center,this.sight.sure>0?.3:.6,now)
    else if(!old || this.sight.sure===-Infinity || now-this.sight.sure>60000 || z>this.surest){this.alignment.adopt(m.frame,now);this.surest=0}
    else return
    this.surest=Math.max(this.surest,z)
    this.tentative=false
    this.sight.sure=now
  }
  // How clear the present place was.
  private surest=0
  private align(map:World,center:Point){
    if(this.trackingLost)return
    if(this.matching && performance.now()-this.matchTime>5000)this.resetWorker()
    if(this.compare(map,center))return
    const host=this.pending
    if(!host || this.matching || this.fixed)return
    this.pending=undefined
    const local=features(map instanceof Ground?map:map.values(),center)
    const anchor={x:center.x,y:center.y,z:center.z}
    try{
      const worker=this.worker??=new Worker(new URL('./matcher.js?v='+__SCANNER_BUILD__,import.meta.url),{type:'module'})
      this.matching=true
      this.matchTime=performance.now()
      worker.onmessage=({data})=>{
        if(this.worker!==worker)return
        this.matching=false
        if(!data)this.cornerless++
        // No corners in common is no news while the charts are at it.
        if(!this.fixed && performance.now()-this.sight.sure>40000 && this.sight.doubts(performance.now())===1 && (data || this.chart.size<2))this.alignment.observe(data,anchor,performance.now())
      }
      worker.onerror=()=>{if(this.worker===worker){this.resetWorker();this.elMessage='Automatic alignment failed. Use marked spots.'}}
      worker.postMessage({local,host})
    }catch{this.resetWorker();this.elMessage='Use marked spots to align.'}
  }
  private receive(slot:number,d:Int16Array){
    const now=performance.now(),room=this.room
    if(!room)return
    const sent=now-room.age(slot)
    if(d[0]===tile){
      if(this.guest)this.rebase(d[1])
      if(d[1]===this.hostFrame)this.hear(d,now)
      return
    }
    if(d[0]===views){
      // A guest's picture reaches the other guests through the host.
      const by=this.guest?d[1]:slot
      if(d.length<3 || by<1 || by>3 || by===this.slot)return
      this.sight.ask(by,d.subarray(2))
      if(!this.guest)for(const i of room.slots)if(i!==slot && this.remotes.has(i))room.send(i,[views,slot,...d.subarray(2)])
      return
    }
    if(d[0]===found){
      if(d.length!==9 || !this.hostFrame && !this.guest)return
      if(!this.guest){if(d[2]===this.hostFrame && room.slots.includes(d[1]) && d[1]!==slot)room.send(d[1],[...d]);return}
      if(d[1]!==this.slot)return
      this.rebase(d[2])
      if(d[2]===this.hostFrame)this.sighted({count:d[3],other:d[4],frame:{...point(d,5),yaw:d[8]/1000}},this.last,now)
      return
    }
    if(d[0]===poll){
      if(this.guest){if(d[1]&1)this.calling=0;this.game.polled?.(d.subarray(1))}
      else if(d.length===2)this.game.voted?.(slot,d[1])
      return
    }
    if(!this.guest){
      if(d[0]===wish){this.game.proposed?.(slot,d.subarray(1));return}
      if(d[0]===bye){
        // The seat keeps its points, for a bot or whoever comes back.
        this.remotes.delete(slot)
        room.release(slot)
        return
      }
      if(d[0]!==input || d[1]!==this.revision)return
      if(d.length===2){this.remotes.delete(slot);return}
      const spot=d.length===5+poseSize+spotSize
      if((d.length!==5+poseSize && !spot) || d[2]<0 || d[2]>1 || d[3]<0 || d[4]<0)return
      const pose=decodePose(d,5)
      if(!pose)return
      if(spot)if(d[5+poseSize]===1)pose.motion.rope=point(d,6+poseSize)
      else pose.motion.aim=this.landed(point(d,6+poseSize))
      const remote={pose,at:sent,revision:d[1],ready:!!d[2]},before=this.remotes.get(slot)
      pose.motion.spin=spin(before?.pose,pose,before?(sent-before.at)/1000:1)
      // Pass on a change of course right away.
      if(!before || before.pose.airborne!==pose.airborne || before.pose.motion.velocity.distanceTo(pose.motion.velocity)>.2)this.hurry(now)
      this.remotes.set(slot,remote)
      // Up to three presses, oldest first. The last one has the number d[3].
      const count=d[4]>>12
      for(let i=0;i<count;i++){
        const id=(d[3]-count+1+i)&32767
        if(!newer(id,this.handled.get(slot)??-1))continue
        this.handled.set(slot,id)
        this.hurry(now)
        if(!this.phase && !this.paused && pose.ride===this.game.ride())this.game.fire(this.lifted(slot,remote,now),slot,actions[(d[4]>>4*i)&15]??'fire',{pose:this.lifted(slot,remote,sent),age:Math.max(0,now-sent)/1000})
      }
      return
    }
    if(d[0]===end){
      if(d.length===4 && !d[2] && d[3]>=0){
        // Back together with the rest.
        this.eager=now+25000
        room.move(d[3])
        return
      }
      if(d.length!==3 || d[2]<1 || d[2]>3)return
      // One player less. The game goes on.
      this.heir=d[2]
      this.eager=this.carrying=now+25000
      this.toast=this.who(0)+' left'
      this.toastUntil=now+3500
      room.adrift()
      return
    }
    if(d[0]===link){
      if(d.length!==9 || d[1]<1 || signed([...d.subarray(0,8)])[8]!==d[8])return
      // Made for the coordinates this phone still has.
      if(this.hostFrame?d[2]===this.hostFrame && this.transform:d[2]===this.line?.frame)this.rebase(d[1])
      this.relink(d)
      return
    }
    if(d[0]===edges || d[0]===marks){
      if(d.length<2 || (d.length-2)%3 || d.length>2+3*maxFeatures || d[1]<1)return
      if(this.early(d[1]))return
      this.rebase(d[1])
      const points=[]
      for(let i=2;i<d.length;i+=3)points.push(point(d,i))
      if(d[0]===edges)this.pending=points
      else if(points.length===2)this.hostMarks=points
      return
    }
    if(d[0]!==state || d.length<7 || d[1]<1 || d[1]>3 || d[2]<0 || d[2]>15 || d[3]<0 || d[3]>16383 || d[4]<1)return
    const faces=[d[3]>>8&3,d[3]>>10&3,d[3]>>12&3]
    faces.push(6-faces[0]-faces[1]-faces[2])
    if(new Set(faces).size<4)return
    const next=new Map<number,Remote>()
    let index=6
    for(let i=0;i<4;i++)if(d[2]&(1<<i)){
      const pose=decodePose(d,index+1),age=d[index]
      if(!pose || i===d[1] || age<0)return
      const at=sent-age*ageStep,before=this.remotes.get(i)
      pose.motion.spin=spin(before?.pose,pose,before?(at-before.at)/1000:1)
      next.set(i,{pose,at,revision:0,ready:false})
      index+=1+poseSize
    }
    if(index+5>=d.length || d[index+1]<0 || d[index+1]>=rideNames.length || d[index+2]<-1 || d[index+2]>30)return
    const data=d.subarray(index+5)
    if(data.length===1?data[0]!==0:!validRound(data) || data[1]!==d[index+1])return
    if(this.early(d[4]))return
    // Guest poses belong to the same round as the enclosing snapshot.
    // Keep party and scan priorities in sync after a round change.
    for(const remote of next.values())remote.revision=d[index]
    this.rebase(d[4])
    this.slot=d[1]
    this.faces=faces
    this.presence(d[3]&15,d[3]>>4&15,now)
    // Everything up to the confirmed number has arrived.
    this.actions=this.actions.filter(a=>newer(a.id,d[5]))
    this.lastState=now
    this.mayHost=true
    this.remotes=next
    this.guestState=d.subarray(index)
    this.guestAt=sent
    this.lastRound=data.length>1 && !(data[10]&2)?Array.from(data.subarray(0,header)):undefined
  }
  // Each packet has all of it, so a lost one doesn't matter.
  private nextPoll=0
  private polling=0
  private card=-1
  // Since when this phone could begin.
  private standing=0
  // Whoever has voted for the next game is ready for it.
  private eager=0
  cast(card:number){this.card=card;this.nextPoll=0;this.eager=performance.now()+25000}
  // Anyone can start a game while none is running. Says what, until it comes.
  private wanted?:{words:number[],until:number,done:()=>boolean}
  propose(words:number[],done=()=>!!this.lastRound){
    const now=performance.now()
    this.wanted={words,until:now+4000,done}
    this.nextPoll=0
    this.eager=now+25000
  }
  heard(card:number){if(this.card===card)this.card=-1}
  // Anyone may ask for a vote.
  private calling=0
  callVote(){this.calling=performance.now()+3000;this.nextPoll=0}
  private canvass(now:number){
    const room=this.room!
    if(now<this.nextPoll)return
    if(room.host){
      const words=this.game.ballot?.()
      if(words)this.polling=now+2500
      else if(now>this.polling)return
      this.nextPoll=now+300
      for(const i of room.slots)room.send(i,[poll,...words??new Array(14).fill(0)])
    }else if(this.wanted){
      this.nextPoll=now+300
      if(now>this.wanted.until || this.wanted.done())this.wanted=undefined
      else room.send(0,[wish,...this.wanted.words])
    }else if(now<this.calling){this.nextPoll=now+250;room.send(0,[poll,call])
    }else if(this.card>=0){this.nextPoll=now+250;room.send(0,[poll,this.card])}
  }
  requestShot(action:Action='fire'){
    if(this.paused || this.phase)return
    this.actionId=(this.actionId+1)&32767
    this.actions.push({id:this.actionId,action,at:performance.now()})
    if(this.actions.length>3)this.actions.shift()
    this.nextSend=0
  }
  // Something the others can't guess. Tell them now rather than on the beat.
  private hurry(now:number){
    this.newsUntil=now+120
    this.nextSend=Math.min(this.nextSend,this.lastSent+20)
  }
  // The others carry a ride on along its way. As long as they get that right
  // within a centimetre, and a lost packet can't make them stop, every third
  // update is enough.
  private expected(pose:Pose,now:number){
    const t=this.told
    if(!t)return false
    const v=pose.motion.velocity,u=t.pose.motion.velocity,a=pose.motion,b=t.pose.motion
    if(t.pose.airborne!==pose.airborne || a.rescue!==b.rescue || a.boost!==b.boost || !!a.rope!==!!b.rope || Math.hypot(v.x-u.x,v.z-u.z)>.12)return false
    return predict(t.pose,(now-t.at)/1000,guess).distanceTo(pose.position)<.01 && Math.abs(angle(pose.yaw-heading(t.pose,(now-t.at)/1000)))<.06 &&
      Math.abs(pose.pivot.dot(t.pose.pivot))>.999 && (!a.aim || !!b.aim && a.aim.distanceTo(b.aim)<.05)
  }
  // The age of a pose changes all the time. Don't resend a still scene
  // because of it.
  private transmit(slot:number,words:number[],now:number,same=words){
    const old=this.lastSend.get(slot)
    if(old && now-old.at<600 && old.words.length===same.length && same.every((v,i)=>v===old.words[i]))return false
    if(!this.room?.send(slot,words))return false
    this.lastSend.set(slot,{at:now,words:same})
    return true
  }
  // Everything all guests get, built once for all of them.
  private common(pose:Pose|undefined,now:number){
    const poses:{id:number,age:number,words:number[]}[]=[]
    const add=(id:number,p:Pose,at:number)=>poses.push({id,age:Math.min(1000,Math.max(0,Math.round((now-at)/ageStep))),words:encodePose(p,identity)})
    if(pose)add(0,pose,now)
    for(let j=1;j<=3;j++){
      const remote=this.remotes.get(j)
      if(remote)add(j,remote.pose,remote.at)
    }
    for(const b of this.game.bots?.()??[])if(!poses.some(p=>p.id===b.id))add(b.id,b.pose,now)
    return {poses,tail:[this.revision,rideNames.indexOf(this.game.ride()),this.phase,this.readyMask,this.roster,...this.game.snapshot()]}
  }
  private hostState(slot:number,{poses,tail}:ReturnType<Multiplayer['common']>,now:number,ages=true){
    const room=this.room!
    let linked=1,missing=0
    for(const i of room.slots)linked|=1<<i
    for(const i of room.missing)missing|=1<<i
    if(slot===room.slots[0])this.presence(linked,missing,now)
    const [a,b,c]=this.faces,words=[state,slot,0,linked|missing<<4|a<<8|b<<10|c<<12,this.hostFrame,this.handled.get(slot)??-1]
    for(const p of poses)if(p.id!==slot){
      words[2]|=1<<p.id
      words.push(ages?p.age:0,...p.words)
    }
    return words.concat(tail)
  }
  tick(dt:number,view:GameView,map:World,cell:number,pose:Pose|undefined,gun:number){
    const room=this.room
    if(!room)return
    const now=performance.now(),slots=room.slots
    const camera=this.camera.fromArray(view.transform.matrix)
    this.ray.origin.setFromMatrixPosition(camera)
    this.ray.direction.set(0,0,-1).transformDirection(camera)
    if(this.trackingLost)pose=undefined
    if(this.marking && !this.trackingLost)this.aim=terrain(this.ray,map,cell,8)
    const center=pose?.position??this.ray.origin
    if(map instanceof Ground){
      map.friends=room.host && this.chart.size?this.chart:undefined
      const f=this.guest?this.known:identity
      if(f && this.chart.size && !this.trackingLost){
        this.lender=map
        const c=Math.cos(f.yaw),s=Math.sin(f.yaw),{chart}=this
        map.borrow((x,z)=>{const y=chart.height(f.x+c*x+s*z,f.z-s*x+c*z);return y===undefined?y:y-f.y},pose?.position??this.ray.origin,now<this.keep)
      }
    }
    if(!this.trackingLost && !this.blind)this.spread(map,this.ray.origin,now)
    this.last=center
    this.sight.flush(words=>room.slots.includes(0) && room.send(0,[views,this.slot,...words]))
    if(this.guest){
      if(!this.blind)this.align(map,center)
      this.suppose(map,center,now)
      this.ease(dt,center)
      if(this.transform && this.guestState){
        const d=this.guestState
        if(this.revision!==d[0]){this.ready=now<this.eager;this.actions.length=0}
        this.phase=d[2]
        this.readyMask=d[3]
        this.roster=d[4]
        this.ui('readyPanel').hidden=!this.phase
        this.game.apply(d,Math.min(.5,(now-this.guestAt)/1000))
        this.guestState=undefined
      }
    }
    const f=this.transform
    this.world.visible=!!f
    if(f){
      const local=inverse(f)
      this.world.position.copy(local)
      this.world.quaternion.setFromAxisAngle(up,local.yaw)
      this.level(map,f,now,dt)
    }
    for(const [i,r] of this.remotes)if(now-r.at>(this.guest && this.cut?20000:lost))this.remotes.delete(i)
    for(const [i,avatar] of this.models)if(!this.remotes.has(i)){avatar.hide();this.lifts.delete(i)}
    if(f)for(const [i,r] of this.remotes){
      let avatar=this.models.get(i)
      if(!avatar){
        avatar=new Avatar(i)
        avatar.slam=p=>{const f=this.transform;if(f)this.game.slam?.(p.clone().copy(project(inverse(f),p) as T.Vector3))}
        this.models.set(i,avatar)
        this.world.add(avatar.root,avatar.helicopter.root)
      }
      if(this.game.ghost?.(i)){avatar.hide();continue}
      avatar.show(r.pose,dt,this.game.gun?.(i)??gun,this.game.down(i),(now-r.at)/1000,this.game.out?.(i),this.lifts.get(i))
      // Gray while nothing new arrives.
      const coat=teamColors[this.game.team?.(i)]??colors[this.faces[i]]
      avatar.box(this.game.jabs?.(i))
      avatar.status(this.game.vitals?.(i))
      avatar.paint(coat,now-r.at>1100?0x8a979c:this.game.down(i)?0xffcb25:this.game.out?.(i)?0xffffff:coat)
    }
    // Those in the hands of someone stay there, whatever their own phone says
    // a moment later.
    if(f)for(const [i,avatar] of this.models){
      const by=avatar.root.visible?this.game.holder?.(i)??-1:-1
      if(by<0)continue
      const at=by===this.slot?pose && project(f,pose.position):this.models.get(by)?.root.position
      if(at)avatar.root.position.set(at.x,at.y+Brawl.carried,at.z)
    }
    if(f && now>=this.nextHud){
      this.nextHud=now+200
      const m=view.transform.matrix,yaw=Math.atan2(-m[2],m[0])+f.yaw
      const here=project(f,center)
      this.bearing=[...this.remotes].map(([i,{pose}])=>{
        const x=pose.position.x-here.x,z=pose.position.z-here.z
        const dir=Math.round((Math.atan2(x,-z)+yaw)*4/Math.PI)&7
        return this.who(i)+' '+'↑↗→↘↓↙←↖'[dir]+Math.hypot(x,z).toFixed(1)+'m'
      }).join('  ')
    }
    this.barrier(now,slots,!!pose)
    this.display()
    if(room.host && !slots.length)this.presence(1,room.missing.reduce((m,i)=>m|1<<i,0),now)
    if(!room.host){
      this.succeed(now)
      if(this.room!==room)return
    }
    this.canvass(now)
    if(now>=this.nextSave){this.nextSave=now+1000;this.save()}
    const known=!pose || this.expected(pose,now)
    if(!known)this.hurry(now)
    if(room.host && this.line && now<this.greet && now>=this.nextGreet){
      this.nextGreet=now+200
      for(const i of slots)room.send(i,this.bridge(this.line))
    }
    if(!slots.length || now<this.nextSend)return
    // 20 updates per second keep rides together, on slow links most of all.
    // Room skips a turn when the queue backs up.
    this.nextSend=now+(this.guest && known && now>this.newsUntil && !this.actions.length && !this.phase?Math.max(45,Math.min(135,190-room.rtt(0)/2)):45)
    this.lastSent=now
    if(pose)this.told={pose:{...pose,position:pose.position.clone(),pivot:pose.pivot.clone(),motion:{...pose.motion,velocity:pose.motion.velocity.clone(),spin:spin(this.told?.pose,pose,this.told?(now-this.told.at)/1000:1),aim:pose.motion.aim?.clone()}},at:now}
    if(room.host){
      if(!this.trackingLost && !this.blind && now-this.lastMap>=(this.remotes.size<slots.length || this.game.adrift?.()?1400:3500)){
        this.lastMap=now
        const packet=[edges,this.hostFrame,...features(map instanceof Ground?map:map.values(),center).flatMap(coords)]
        for(const i of slots){
          if(this.line)room.send(i,this.bridge(this.line))
          if(this.hostMarks.length)room.send(i,[marks,this.hostFrame,...this.hostMarks.flatMap(coords)])
          room.send(i,packet)
        }
      }
      const all=this.common(pose,now)
      for(const i of slots)this.transmit(i,this.hostState(i,all,now),now,this.hostState(i,all,now,false))
    }else{
      // A press that couldn't be delivered in time would come as a surprise.
      this.actions=this.actions.filter(a=>now-a.at<500)
      const words=[input,this.revision]
      // A ride that stands there, with nobody in a menu, is as ready as it gets.
      // The button only saves the wait.
      if(this.phase!==-1 || !pose || !f || this.paused || this.marking || this.game.busy())this.standing=now
      else if(now-this.standing>1000)this.ready=true
      const ready=this.ready && !this.marking && !this.game.busy()
      if(pose && f && !this.paused){
        const packed=this.actions.reduce((n,a,i)=>n|actions.indexOf(a.action)<<4*i,this.actions.length<<12)
        words.push(Number(ready),this.actionId,packed,...encodePose(pose,f))
        const {rope,aim}=pose.motion,spot=rope??aim
        if(spot)words.push(Number(!!rope),...coords(project(f,spot)))
      }
      // Repeat a press until it is confirmed, even if nothing else changes.
      if(this.actions.length){
        if(room.send(0,words))this.lastSend.delete(0)
      }else this.transmit(0,words,now)
    }
  }
}
