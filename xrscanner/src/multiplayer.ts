import * as T from 'three'
import {Alignment,angle,baseline,features,identity,inverse,manual,maxFeatures,project,type Frame,type Point} from './alignment.ts'
import {coords,decodePose,encodePose,point,poseSize,type Pose} from './poses.ts'
import {newer,Room,savedRoom,saveRoom,type RoomOptions,type Saved} from './room.ts'
import {Avatar,colors} from './avatar.ts'
import {terrain} from './terrain.ts'
import {predict} from './predict.ts'
import {Ground,type World} from './ground.ts'
import type {GameView} from './games.ts'
import {rideNames,type Ride} from './chassis.ts'
import {header,swapSeats,validRound} from './round.ts'
import type {Vitals} from './status.ts'
import {actions,type Action} from './gear.ts'
import {teamColors} from './field.ts'

const guess=new T.Vector3()
// at is when the pose was current on the other phone, in local time.
type Remote={pose:Pose,at:number,revision:number,ready:boolean}
function current({pose,at}:Remote,now:number):Pose{
  return {...pose,position:predict(pose,(now-at)/1000)}
}
type GameSync={
  snapshot:()=>number[]
  // lag is how long ago that was, in seconds.
  apply:(state:Int16Array,lag:number)=>void
  fire:(pose:Pose,slot:number,action:Action)=>void
  ghost?:(id:number)=>boolean
  vitals?:(id:number)=>Vitals|undefined
  team:(slot:number)=>number
  gun:(slot:number)=>number
  ride:()=>Ride
  // Rides the host moves itself, in seats nobody has.
  bots?:()=>{id:number,pose:Pose}[]
  // Someone real takes this seat.
  seated?:(slot:number)=>void
  replaced:(slot:number)=>void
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
const edges=1,marks=2,state=3,input=4,end=5,away=7,bye=8
// A guest's pose can carry one more spot: where its rope holds, or where
// the phone points while that matters.
const spotSize=4
const stale=1500,lost=2600
// Ages of relayed poses travel in steps of this many milliseconds.
const ageStep=5
export class Multiplayer {
  room?:Room
  revision=0
  private game:GameSync
  private world=new T.Group()
  private models=new Map<number,Avatar>()
  private remotes=new Map<number,Remote>()
  private alignment=new Alignment()
  private worker?:Worker
  private matching=false
  private matchTime=0
  private lostSince?:number
  private restored=0
  trackingLost=false
  suspend(){
    if(!this.room || this.trackingLost)return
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
      if(now-this.lostSince>350)this.suspend()
    }else{
      this.lostSince=undefined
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
  private linked=-1
  private toast=''
  private toastUntil=0
  private hostAway=false
  private nextSave=0
  // Guests remember enough of the round to carry it on without the host.
  private lastRound?:number[]
  private mayHost=false
  private hostGone=0
  private ui:(id:string)=>HTMLElement
  private elMessage=''
  private guestState?:Int16Array
  private guestAt=0
  private lastUI=''
  constructor(scene:T.Scene,el:(id:string)=>HTMLElement,game:GameSync,close:()=>void){
    this.ui=el
    this.game=game
    scene.add(this.world)
    el('playerReady').onclick=()=>{
      if(this.guest)this.ready=true
      else this.force=true
    }
    el('copyInvite').onclick=()=>void this.invite(false)
    el('shareInvite').onclick=()=>void this.invite(true)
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
  get transform(){return this.guest?this.fixed??this.alignment.frame:identity}
  get paused(){return this.trackingLost || this.guest && (!this.transform || performance.now()-this.lastState>2000)}
  get party(){
    return [...this.remotes].filter(([,r])=>r.revision===this.revision && performance.now()-r.at<stale)
      .map(([id,r])=>({...current(r,performance.now()),id}))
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
        if(!this.deadline)this.deadline=now+3000
        this.phase=Math.max(0,Math.ceil((this.deadline-now)/100))
      }
    }
    const el=this.ui
    el('readyPanel').hidden=!this.phase
    const seats=[0,1,2,3].filter(i=>this.roster&(1<<i))
    const label=this.phase>0?'Starting in '+Math.ceil(this.phase/10):
      !placed?'Scan ground to place your ride':this.roster===1?'Waiting for guests':
      seats.map(i=>'P'+(i+1)+(this.readyMask&(1<<i)?' ✓':' …')).join('  ')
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
    this.game.replaced(slot)
  }
  // A room this tab was in and didn't leave for good.
  get saved(){return this.room?undefined:savedRoom()}
  // Tests supply their own network.
  load?:RoomOptions['load']
  start(key?:string,options:RoomOptions={}){
    this.leave()
    const saved=savedRoom()
    // A guest who opens the same invite again gets the old seat.
    const before=key && saved && !saved.host && saved.key===key?saved:undefined
    if(before && !options.token)options={...options,token:before.token}
    this.lastRound=options.resume?.round
    const room=this.room=new Room(key,{
      opened:(slot,returning)=>{
        this.lastMap=-Infinity
        this.nextSend=0
        this.lastSend.delete(slot)
        if(this.guest)this.hostAway=false
        else{
          this.handled.delete(slot)
          // The seat may have gone to a bot in the meantime.
          this.game.seated?.(slot)
          if(!returning)this.game.replaced(slot)
        }
      },
      dropped:i=>{
        if(this.guest){
          this.remotes.clear()
          this.guestState=undefined
          this.lastState=-Infinity
          this.actions.length=0
        }else this.remotes.delete(i)
        this.lastSend.delete(i)
      },
      receive:(i,d)=>this.receive(i,d),
      taken:()=>{
        // The room went on with another host while this phone was gone.
        const {key,token}=room,seat=options.resume?.former??0
        if(this.room!==room)return
        this.start(key,{token,seat:()=>this.slot||seat})
        // Or the name is only blocked by a phone that crashed. Be ready to
        // try again.
        this.lastRound=options.resume?.round
        this.revision=options.resume?.revision??0
        this.slot=seat
        this.linked=1|1<<seat
        this.mayHost=true
        this.save()
        this.toast='Someone else hosts now · Joining'
        this.toastUntil=performance.now()+4000
      }
    },{seat:()=>this.slot||-1,load:this.load,...options})
    if(room.host){
      this.hostFrame=1+Math.floor(Math.random()*32000)
      if(options.resume)this.revision=options.resume.revision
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
  private save(){
    const room=this.room
    if(!room || room.error)return
    const round=room.host?this.game.snapshot():this.lastRound??[0]
    saveRoom({key:room.key,host:room.host,token:room.token,at:Date.now(),revision:this.revision,seats:room.host?room.seats:[],
      round:round.length>1?round.slice(0,header):undefined,former:room.host?0:this.slot,member:room.host || this.mayHost})
  }
  // Leaving for good ends the room or gives up the seat. Otherwise, as when
  // AR closes, both can be resumed.
  leave(forGood=false){
    const room=this.room
    if(room){
      if(forGood)saveRoom()
      else this.save()
      this.prepare(false)
      room.close([room.host?forGood?end:away:forGood?bye:input,this.revision])
    }
    this.room=undefined
    this.resetWorker()
    this.trackingLost=this.hostAway=false
    this.lostSince=undefined
    this.alignment=new Alignment()
    this.fixed=this.guestState=this.pending=undefined
    this.hostMarks=[]
    this.remotes.clear()
    this.lastSend.clear()
    this.handled.clear()
    this.lastState=this.lastMap=-Infinity
    this.told=undefined
    this.newsUntil=this.lastSent=0
    this.slot=this.revision=this.hostFrame=this.toastUntil=this.actionId=0
    this.linked=-1
    this.hostGone=0
    this.mayHost=false
    this.lastRound=undefined
    this.bearing=''
    this.world.visible=false
    for(const a of this.models.values())a.hide()
    this.cancel()
    this.elMessage=this.lastUI=''
    this.display()
  }
  // Announce who came and went. The host sends both groups to everyone.
  private presence(linked:number,missing:number,now:number){
    const before=this.linked,names=(mask:number)=>[0,1,2,3].filter(i=>mask&(1<<i) && i!==this.slot).map(i=>'P'+(i+1)).join(', ')
    this.linked=linked
    if(before<0 || before===linked)return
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
    if(!room || room.host || room.error || room.slots.length || !this.mayHost){this.hostGone=0;return}
    this.hostGone||=now
    const others=[1,2,3].filter(i=>i<this.slot && this.linked&(1<<i)).length
    if(!room.ready || now-this.hostGone<12000+9000*others)return
    const seat=this.slot,round=this.lastRound,revision=this.revision
    const {key,token}=room
    this.game.resume({key,token,host:true,at:Date.now(),revision,seats:[],former:seat,
      round:round && swapSeats(round,seat)})
    this.toast='The host is gone · You host now'
    this.toastUntil=now+5000
  }
  // The host restarted in another coordinate system.
  private rebase(frame:number){
    if(frame===this.hostFrame)return
    const again=!!this.hostFrame
    this.hostFrame=frame
    if(!again)return
    this.resetWorker()
    this.alignment=new Alignment()
    this.fixed=this.pending=undefined
    this.hostMarks=[]
    this.toast='Host is back · Aligning again'
    this.toastUntil=performance.now()+3500
  }
  private async invite(share:boolean){
    const room=this.room
    if(!room?.host)return
    const url=location.origin+location.pathname+'#play='+room.key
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
  private display(){
    const room=this.room,el=this.ui,now=performance.now()
    const n=room?.slots.length??0,host=room?.host
    const ready=!!host && !!room?.ready
    const status=!room?'':room.error || (this.trackingLost?'Tracking paused · revisit scanned ground':host?
      ready?'Hosting · '+(n+1)+'/4 · '+this.remotes.size+' aligned':n || room.reconnecting?'Restoring invites…':'Opening room…':
      !n?this.hostAway?'Host stepped out · Waiting':room.notice?room.notice+' · Retrying':
        !room.reconnecting?'Joining…':this.linked<0?'Host not found · Retrying':'Connection lost · Retrying':
      now-this.lastState>2000?'Waiting for host…':!this.transform?'Scan the same objects as the host':
      this.fixed?'Aligned by marks':now-this.alignment.confirmed>10000?'Using last match · rescan together':'Aligned')
    const toast=now<this.toastUntil?this.toast:'',held=host?room!.missing.map(i=>'P'+(i+1)).join(', '):''
    const weak=!!room && room.slots.some(i=>room.rtt(i)>350)
    const key=[status,toast,held,weak,this.slot,!!this.fixed,this.hostMarks.length,this.elMessage,this.bearing,!!this.marking].join('|')
    if(key===this.lastUI)return
    this.lastUI=key
    el('hostRoom').hidden=!!room
    el('roomActions').hidden=!room
    el('leaveRoom').textContent=host?'End room':'Leave room'
    el('copyInvite').hidden=!ready
    el('shareInvite').hidden=!ready || !navigator.share
    el('alignRoom').hidden=!room || (!host && !this.hostMarks.length)
    el('autoAlign').hidden=!this.fixed
    el('roomHelp').textContent=!room?'Invite up to 3 friends in the room.':
      host?'Scan distinct objects together. On flat ground, mark two spots, then have guests mark them in the same order.':
      this.hostMarks.length?'Mark the same A and B as the host to override automatic matching.':
      'The host chooses rounds. For flat ground, ask the host to mark two spots.'
    el('roomStatus').textContent=status
    el('roomMessage').textContent=this.elMessage || (held?'Holding a seat for '+held+'.':weak?'The connection is slow. Rides may lag behind.':'')
    el('roomHud').hidden=!room
    el('roomHud').classList.toggle('paused',!!room && this.paused)
    el('roomHud').textContent=this.marking?'':toast && !this.paused?toast:this.bearing && this.transform && !this.paused?
      'P'+(this.slot+1)+' · '+this.bearing+(status.startsWith('Using last')?' · Last match':'')+(weak?' · Slow connection':''):status
  }
  private pending?:Point[]
  private align(map:World,center:Point){
    if(this.trackingLost)return
    if(this.matching && performance.now()-this.matchTime>5000)this.resetWorker()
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
        if(!this.fixed)this.alignment.observe(data,anchor,performance.now())
      }
      worker.onerror=()=>{if(this.worker===worker){this.resetWorker();this.elMessage='Automatic alignment failed. Use marked spots.'}}
      worker.postMessage({local,host})
    }catch{this.resetWorker();this.elMessage='Use marked spots to align.'}
  }
  private receive(slot:number,d:Int16Array){
    const now=performance.now(),room=this.room
    if(!room)return
    const sent=now-room.age(slot)
    if(!this.guest){
      if(d[0]===bye){
        this.remotes.delete(slot)
        this.game.replaced(slot)
        room.release(slot)
        return
      }
      if(d[0]!==input || d[1]!==this.revision)return
      if(d.length===2){this.remotes.delete(slot);return}
      const spot=d.length===5+poseSize+spotSize
      if((d.length!==5+poseSize && !spot) || d[2]<0 || d[2]>1 || d[3]<0 || d[4]<0)return
      const pose=decodePose(d,5)
      if(!pose)return
      if(spot)pose.motion[d[5+poseSize]===1?'rope':'aim']=point(d,6+poseSize)
      const remote={pose,at:sent,revision:d[1],ready:!!d[2]},before=this.remotes.get(slot)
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
        if(!this.phase && !this.paused && pose.ride===this.game.ride())this.game.fire(current(remote,now),slot,actions[(d[4]>>4*i)&15]??'fire')
      }
      return
    }
    if(d[0]===end || d[0]===away){
      if(d.length!==2)return
      if(d[0]===away){this.hostAway=true;return}
      saveRoom()
      room.error='Host ended the room'
      room.close()
      this.prepare(false)
      return
    }
    if(d[0]===edges || d[0]===marks){
      if(d.length<2 || (d.length-2)%3 || d.length>2+3*maxFeatures || d[1]<1)return
      this.rebase(d[1])
      const points=[]
      for(let i=2;i<d.length;i+=3)points.push(point(d,i))
      if(d[0]===edges)this.pending=points
      else if(points.length===2)this.hostMarks=points
      return
    }
    if(d[0]!==state || d.length<7 || d[1]<1 || d[1]>3 || d[2]<0 || d[2]>15 || d[3]<0 || d[3]>255 || d[4]<1)return
    const next=new Map<number,Remote>()
    let index=6
    for(let i=0;i<4;i++)if(d[2]&(1<<i)){
      const pose=decodePose(d,index+1),age=d[index]
      if(!pose || i===d[1] || age<0)return
      next.set(i,{pose,at:sent-age*ageStep,revision:0,ready:false})
      index+=1+poseSize
    }
    if(index+5>=d.length || d[index+1]<0 || d[index+1]>=rideNames.length || d[index+2]<-1 || d[index+2]>30)return
    const data=d.subarray(index+5)
    if(data.length===1?data[0]!==0:!validRound(data) || data[1]!==d[index+1])return
    // Guest poses belong to the same round as the enclosing snapshot.
    // Keep party and scan priorities in sync after a round change.
    for(const remote of next.values())remote.revision=d[index]
    this.rebase(d[4])
    this.slot=d[1]
    this.hostAway=false
    this.presence(d[3]&15,d[3]>>4,now)
    // Everything up to the confirmed number has arrived.
    this.actions=this.actions.filter(a=>newer(a.id,d[5]))
    this.lastState=now
    this.mayHost=true
    this.remotes=next
    this.guestState=d.subarray(index)
    this.guestAt=sent
    this.lastRound=data.length>1 && !(data[10]&2)?Array.from(data.subarray(0,header)):undefined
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
    return predict(t.pose,(now-t.at)/1000,guess).distanceTo(pose.position)<.01 && Math.abs(angle(pose.yaw-t.pose.yaw))<.06 &&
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
    const words=[state,slot,0,linked|missing<<4,this.hostFrame,this.handled.get(slot)??-1]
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
    if(this.guest){
      this.align(map,center)
      if(this.transform && this.guestState){
        const d=this.guestState
        if(this.revision!==d[0]){this.ready=false;this.actions.length=0}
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
    }
    for(const [i,r] of this.remotes)if(now-r.at>lost)this.remotes.delete(i)
    for(const [i,avatar] of this.models)if(!this.remotes.has(i))avatar.hide()
    if(f)for(const [i,r] of this.remotes){
      let avatar=this.models.get(i)
      if(!avatar){
        avatar=new Avatar(i)
        this.models.set(i,avatar)
        this.world.add(avatar.root,avatar.helicopter.root)
      }
      if(this.game.ghost?.(i)){avatar.hide();continue}
      avatar.show(r.pose,dt,this.game.gun?.(i)??gun,this.game.down(i),(now-r.at)/1000)
      // Gray while nothing new arrives.
      const coat=teamColors[this.game.team?.(i)]??colors[i]
      avatar.status(this.game.vitals?.(i))
      avatar.paint(coat,now-r.at>1100?0x8a979c:this.game.down(i)?0xffcb25:coat)
    }
    if(f && now>=this.nextHud){
      this.nextHud=now+200
      const m=view.transform.matrix,yaw=Math.atan2(-m[2],m[0])+f.yaw
      const here=project(f,center)
      this.bearing=[...this.remotes].map(([i,{pose}])=>{
        const x=pose.position.x-here.x,z=pose.position.z-here.z
        const dir=Math.round((Math.atan2(x,-z)+yaw)*4/Math.PI)&7
        return 'P'+(i+1)+' '+'↑↗→↘↓↙←↖'[dir]+Math.hypot(x,z).toFixed(1)+'m'
      }).join('  ')
    }
    this.barrier(now,slots,!!pose)
    this.display()
    if(room.host && !slots.length)this.presence(1,room.missing.reduce((m,i)=>m|1<<i,0),now)
    if(!room.host){
      this.succeed(now)
      if(this.room!==room)return
    }
    if(now>=this.nextSave){this.nextSave=now+1000;this.save()}
    const known=!pose || this.expected(pose,now)
    if(!known)this.hurry(now)
    if(!slots.length || now<this.nextSend)return
    // 20 updates per second keep rides together, on slow links most of all.
    // Room skips a turn when the queue backs up.
    this.nextSend=now+(this.guest && known && now>this.newsUntil && !this.actions.length && !this.phase?Math.max(45,Math.min(135,190-room.rtt(0)/2)):45)
    this.lastSent=now
    if(pose)this.told={pose:{...pose,position:pose.position.clone(),pivot:pose.pivot.clone(),motion:{...pose.motion,velocity:pose.motion.velocity.clone(),aim:pose.motion.aim?.clone()}},at:now}
    if(room.host){
      if(!this.trackingLost && now-this.lastMap>=(this.remotes.size<slots.length?1400:3500)){
        this.lastMap=now
        const packet=[edges,this.hostFrame,...features(map instanceof Ground?map:map.values(),center).flatMap(coords)]
        for(const i of slots){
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
