import {colors} from './avatar.ts'
import {Group,Vector3,type Object3D} from 'three'
import {Ground,type World} from './ground.ts'
import {rideNames,type Ride} from './chassis.ts'
import {Round,competitive,domed,garage,header,modes,surface,teamMode,validRound,type Kept,type Mode} from './round.ts'
import {teamColors,teamNames} from './field.ts'
import type {Action} from './gear.ts'
import {goals,hints,named,stick,what,wheels,type News} from './help.ts'
import {inverse,project} from './alignment.ts'
import {cannon,guns} from './pieces.ts'
import type {Motion} from './derby.ts'
import {call,Multiplayer} from './multiplayer.ts'
import {Bots} from './bots.ts'
import type {Rescue} from './rescue.ts'
import {savedSolo,saveRoom,saveSolo,type Saved,type Solo} from './room.ts'
import {Arsenal,snap} from './arsenal.ts'
import {health,site,waves,type Offer} from './siege.ts'
import {towerKinds} from './toys.ts'
import {obstacles} from './obstacles.ts'
import {hurry} from './arena.ts'
import {boons,offers,power,speed} from './boons.ts'
import {applies,charges,fit,foes,levels,lifts,load,match,matches,medium,pace,pack,save,unpack,type Rule,type Rules} from './rules.ts'
import type {Load,Vitals} from './status.ts'
import {wares} from './horde.ts'
import {chance,club,dash,freeze,games,gold,potato,red,spots,storey} from './party.ts'
import {Site} from './site.ts'
import {Stalls} from './stalls.ts'
import {Brawl} from './brawl.ts'
import {Ballot,surprise} from './ballot.ts'
import type {Spot} from './rally.ts'
import {scoop,worth} from './railway.ts'
import type {Solid} from './solids.ts'
import {Builder,parts,remove} from './builder.ts'
import type {Rope} from './rope.ts'
import {bombTool,missileTool,rampTool,trapTool} from './finds.ts'
import {knife} from './royale.ts'
import type {Sound} from './sound.ts'
import type {Taste,Tastes} from './taste.ts'

function clock(seconds:number){
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
}
const titles={free:'Free roam',trial:'Team time trial',survival:'Zombie survival',race:'PvP time trial',deathmatch:'Deathmatch',flag:'Capture the flag',football:'Football',gunGame:'Gun game',stunt:'Stunt show',siege:'Tower defence',
  tron:'Light trails',tanks:'Tank battle',paint:'Paint the floor',brawl:'Rumble',
  rally:'Obstacle rally',train:'Steam trains',party:'Party mix',royale:'Last one standing',hill:'King of the hill'}
const up=new Vector3(0,1,0)
// A direction in the round, in the frame of a guest's scan.
const turned=(x:number,z:number,yaw:number)=>({x:Math.cos(yaw)*x-Math.sin(yaw)*z,z:Math.sin(yaw)*x+Math.cos(yaw)*z})
// How the menu sorts the games. The first one of each is the suggestion.
type Tab='free'|'action'|'race'|'party'
const tabs:Record<Tab,Mode[]>={free:['free'],action:['royale','survival','siege','hill','deathmatch','gunGame','flag','tanks'],
  race:['rally','trial','race','tron','train'],party:['party','brawl','football','paint','stunt']}
const tabOf=(mode:Mode)=>(Object.keys(tabs) as Tab[]).find(t=>tabs[t].includes(mode))!
// Played over a number of races or shows.
const counted=(mode:Mode)=>mode==='rally' || mode==='party' || mode==='brawl' || mode==='royale'
const names:Record<Ride,string>={crawler:'Rock crawler',robot:'Scout bot',bike:'Light bike',tank:'Tank',train:'Steam engine'}
const horn='M3 10v4h4l8 5V5l-8 5zM18 9q2 3 0 6'
const recall=(key:string):string[]=>{try{const v=JSON.parse(localStorage.getItem(key)??'[]');return Array.isArray(v)?v:[]}catch{return []}}
const area=(cells:number)=>(cells/100).toFixed(1)+' m²'

const sights='M12 5a7 7 0 1 0 .1 0M12 2v5m0 10v5M2 12h5m10 0h5M12 12h.1'
const toolIcons:Record<string,string>={
  Slam:'M12 3v10m-4.500-4.500L12 13l4.500-4.500M5 20h14M3 15l2 1.500M21 15l-2 1.500',
  Ghost:'M5 21V10a7 7 0 0 1 14 0v11l-2.300-2-2.300 2-2.400-2-2.400 2-2.300-2zM9.500 10v1m5-1v1',
  Missile:'M19 5c-5 0-8 2-10 6l-4 1-1 3 4 1 1 4 3-1 1-4c4-2 6-5 6-10zM14.500 9.500h.1M5 19l-2 2',
  Shield:'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z',
  Punch:'M6 12V8.500a2 2 0 0 1 4 0V7.500a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0V14a6 6 0 0 1-12 0v-2h7a1.800 1.800 0 0 0 0-3.500',
  Kick:'M15 7a5 5 0 1 0 .1 0M3 8h4M2 12h4M3 16h4',
  Strike:'M4 20l4-4M7 13l4 4M9 15 20 4l-1 6-7 7',
  Rope:'M12 8v13M5 13a7 7 0 0 0 14 0M5 13l-2.500 2.500M5 13l3 2M19 13l2.500 2.500M19 13l-3 2M12 8a2.500 2.500 0 1 1 .1 0',
  'Let go':'M5 5l14 14m0-14L5 19',
  Ramp:'M3 19h18V7zM21 7v12M13 12v7',
  Done:'M5 12l5 5L20 7',
  Remove:'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
  Brick:'M3 10h18v9H3zM6 10V7h4v3m4 0V7h4v3',
  Close:'M5 5l14 14m0-14L5 19',
  'Power up':'M14 2 4 14h7l-1 8 10-13h-7z',
  Clear:'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
  Wall:'M3 6h18v6H3zM3 12h18v6H3zM12 6v6M8 12v6m8-6v6',
  Splash:'M12 3q6 8 6 12a6 6 0 0 1-12 0q0-4 6-12z',
  Grab:'M7 12V6a1.500 1.500 0 0 1 3 0v5V4.500a1.500 1.500 0 0 1 3 0V11V6a1.500 1.500 0 0 1 3 0v6V9a1.500 1.500 0 0 1 3 0v6q0 6-6 6-4 0-6-4l-3-5q1-2 3 0z',
  Throw:'M4 20q2-9 11-10M11 5l6 5-5 6M18 4v3m3 1h-3',
  Wriggle:'M3 12q3-7 6 0t6 0 6 0M5 5l2 2m12-2-2 2M5 19l2-2m12 2-2-2',
  Trap:'M4 15l4-7 4 7 4-7 4 7M3 19h18',
  Bomb:'M12 9a6 6 0 1 0 .1 0M12 9V5h5l2 3',
  'Jump out':'M3 11a9 8 0 0 1 18 0zM3 11l9 9 9-9M12 11v9',
  Grenade:'M12 9a6 6 0 1 0 .1 0M12 9V5h5l2 3',
  Swap:'M4 8h14l-4-4M20 16H6l4 4',
  Turret:'M5 20h14l-2-6H7zM9 14V9h6v5M12 9V3',
  Build:'M3 10h18v9H3zM6 10V7h4v3m4 0V7h4v3',
  Repair:'M12 21C5 15 3 12 3 8.5a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1C21 12 19 15 12 21M12 9v6M9 12h6',
  Upgrade:'M12 20V6m-7 7 7-7 7 7M5 3h14',
  'Top level':'m12 3 3 6 6 1-4.5 4 1 7-5.5-3-5.5 3 1-7-4.5-4 6-1z',
  Blaster:'M12 3v5m0 8v5M3 12h5m8 0h5M12 9a3 3 0 1 0 .1 0',
  Mortar:'M4 20h16M7 20l3-9 5 2-2 7M12 6c2-4 6-4 8 0',
  Frost:'M12 2v20M3.5 7l17 10M20.5 7l-17 10',
  'Start wave':'M6 4l13 8-13 8z',
  Place:'M12 21q-7-6.500-7-11a7 7 0 0 1 14 0q0 4.500-7 11zM12 7.500a2.500 2.500 0 1 0 .1 0',
  Turn:'M19 12a7 7 0 1 1-2-5m0-4v5h-5',
  Shake:'M5 8h14v5H5zM3 17l2-1m14 0 2 1M8 17v3m8-3v3M4 4l2 1m14-1-2 1',
  Skip:'M5 5l8 7-8 7zM18 5v14',
  'Turn around':'M7 4 3 8l4 4M3 8h12a5 5 0 0 1 0 10H8',
  Pass:'M3 12h14m-5-5 5 5-5 5M20 5v14'
}
type Hand={label:string,own?:boolean,action?:Action,icon?:string,wait?:number,of?:number,off?:boolean,strong?:boolean,tap?:()=>void,hold?:()=>void}
// Best results on this phone, per game, ride and length.
const recordKey='xr-play-best',assistKey='xr-play-assist'
function record(key:string,score:number){
  try{
    const all=JSON.parse(localStorage.getItem(recordKey)??'{}') as Record<string,number>,old=all[key]??0
    if(score>old)localStorage.setItem(recordKey,JSON.stringify({...all,[key]:score}))
    return {old,fresh:score>old}
  }catch{return {old:0,fresh:false}}
}

// A selection is a draft until Start. Closing the menu resumes the current
// game without moving the player, spending ammo or resetting the clock.
const rideKey='xr-play-ride'
function savedRide():Ride|undefined{
  try{const r=localStorage.getItem(rideKey) as Ride;return rideNames.includes(r)?r:undefined}catch{return}
}
const sizeKey='xr-play-size'
function savedSize(){
  try{const n=Number(localStorage.getItem(sizeKey));return [1,2,3,4,5].includes(n)?n:1}catch{return 1}
}
export class PlayMenu {
  ride:Ride='crawler'
  // The one the player picked. Some games take another, but only for a while.
  liked=savedRide()
  private chosen:Ride=this.liked??'crawler'
  private suited(mode:Mode):Ride{return this.liked && garage[mode].includes(this.liked)?this.liked:garage[mode][0]}
  private suit(){this.chosen=this.suited(this.mode)}
  private mode:Mode='free'
  private limit=60
  private bestOf=1
  private heats=5
  private drops=3
  private get rounds(){return this.mode==='royale'?this.drops:counted(this.mode)?this.heats:this.bestOf}
  private set rounds(n:number){if(this.mode==='royale')this.drops=n;else if(counted(this.mode))this.heats=n;else this.bestOf=n}
  // What the reticle offers in the building phase of a rally.
  private plop?:Spot
  // The game last looked at in each part of the menu.
  private recent:Partial<Record<Tab,Mode>>={}
  private bots?:Bots
  // The seats bots sit in: alone, and in a room with others.
  private benches={alone:new Set([1,2]),room:new Set<number>()}
  private get bench(){return this.shared?.room?this.benches.room:this.benches.alone}
  // Two against two takes all four, also alone.
  private picked=false
  private get crowd(){
    const room=this.shared?.room,taken=this.shared?.others.map(p=>p.id)??[]
    // A plane needs passengers. Three bots, until someone changes it.
    const full=!room && this.mode==='royale' && !this.picked
    return [1,2,3].filter(i=>!taken.includes(i) && (this.bench.has(i) || full || !room && this.paired))
  }
  // Two teams, always or by choice.
  private get paired(){return teamMode(this.mode) || this.rules.teams && applies('teams',this.mode)}
  private asking=-1
  private nextList=0
  private last=0
  private panel:HTMLElement
  private elements=new Map<string,HTMLElement>()
  private scene:Object3D
  private pool?:Round
  round?:Round
  shared?:Multiplayer
  ended=false
  private hostPaused=false
  private trigger?:HTMLElement
  private popup?:HTMLElement
  private release:()=>void
  private select:(ride:Ride)=>void
  private restart:()=>void
  private sound?:Sound
  private tastes?:Tastes
  private offer?:Offer
  private el=(id:string)=>{
    let node=this.elements.get(id)
    if(!node){
      node=this.panel.querySelector<HTMLElement>('#'+id)!
      this.elements.set(id,node)
    }
    return node
  }
  private all=(key:string)=>this.panel.querySelectorAll<HTMLElement>('[data-'+key+']')
  private text(id:string,value:string){
    const el=this.el(id)
    if(el.textContent!==value)el.textContent=value
  }
  private show(id:string,visible:boolean){
    const el=this.el(id)
    if(el.hidden!==!visible)el.hidden=!visible
  }
  constructor(panel:HTMLElement,scene:Object3D,release:()=>void,select:(ride:Ride)=>void,restart:()=>void,sound?:Sound,tastes?:Tastes){
    this.panel=panel
    this.scene=scene
    this.release=release
    this.select=select
    this.restart=restart
    this.sound=sound
    this.tastes=tastes
    for(const button of this.all('taste')??[])button.onclick=()=>{
      const kind=button.dataset.taste as Taste
      if(this.tastes?.toggle(kind) && (kind==='sound' || kind==='buzz')){
        this.sound?.unlock()
        // Something one can both hear and feel.
        this.sound?.play('bonus')
      }
      this.showTastes()
    }
    this.showTastes()
    this.el('switchRide').onclick=()=>{
      this.chosen=this.ride
      this.mode=this.round?.mode??'free'
      this.limit=this.round?.limit??this.limit
      this.rounds=this.round?.field.bestOf??this.rounds
      this.menu()
    }
    this.el('gameHelp').onclick=()=>this.explain()
    this.el('driveSettings').onclick=()=>{this.showTimes();this.open('driveMenu','driveSettings','closeDriveMenu')}
    for(const key of ['charge','lift'] as const)for(const b of this.all(key)??[])b.onclick=()=>this.time({[key]:Number(b.dataset[key])})
    this.el('hostRoom').onclick=()=>{
      if(this.el('multiplayer').hidden || !this.shared || this.shared.room)return
      this.show('resumePanel',false)
      this.shared.start()
      this.ballot.wins.fill(0)
      // Real players take the seats of the bots.
      if(this.round?.arena.practice){this.stop();this.mode='free'}
      if(this.round)this.shared.prepare(true)
      this.options()
    }
    this.el('resumeRoom').onclick=()=>{
      const saved=this.shared?.saved,alone=savedSolo()
      // It may have expired while the panel was open.
      this.show('resumePanel',false)
      if(saved){this.stop();this.resume(saved)}
      else if(alone)this.carryOn(alone)
    }
    this.el('forgetRoom').onclick=()=>{
      if(this.shared?.saved)saveRoom()
      else saveSolo()
      this.show('resumePanel',false)
      this.menu()
    }
    const leave=()=>{
      this.shared?.leave(true)
      this.size=savedSize()
      this.ballot.wins=[0,0,0,0]
      this.stop()
      this.mode='free'
      this.chosen=this.ride
      this.menu()
    }
    this.el('leaveRoom').onclick=leave
    for(const button of this.all('choice'))button.onclick=()=>{
      this.liked=this.chosen=button.dataset.choice as Ride
      try{localStorage.setItem(rideKey,this.liked)}catch{/* Private browsing. */}
      if(!garage[this.mode].includes(this.chosen))this.mode='free'
      this.options()
    }
    for(const button of this.all('mode'))button.onclick=()=>{
      this.mode=button.dataset.mode as Mode
      this.suit()
      this.options()
    }
    for(const button of this.all('tab')??[])button.onclick=()=>{
      const tab=button.dataset.tab as Tab
      if(tab===tabOf(this.mode))return
      this.mode=this.recent[tab]??tabs[tab][0]
      this.suit()
      this.options()
    }
    for(const button of this.all('size')??[])button.onclick=()=>this.resize(Number(button.dataset.size))
    for(const button of this.all('level')??[])button.onclick=()=>this.rule({level:Number(button.dataset.level)})
    for(const button of this.all('side')??[])button.onclick=()=>this.rule({teams:button.dataset.side==='1'})
    for(const button of this.all('rule')??[])button.onclick=()=>{
      const k=button.dataset.rule as Rule
      this.rule({[k]:!this.rules[k]})
    }
    this.el('driveHelp').onclick=()=>{
      this.assist=!this.assist
      try{localStorage.setItem(assistKey,String(Number(this.assist)))}catch{}
      this.showAssist()
    }
    this.showAssist()
    for(const button of this.all('series')??[])button.onclick=()=>{
      this.rounds=Number(button.dataset.series)
      this.options()
    }
    for(let i=1;i<4;i++)this.el('seat'+i).onclick=()=>this.seat(i)
    for(const button of this.all('limit'))button.onclick=()=>{
      this.limit=Number(button.dataset.limit)
      this.options()
    }
    this.el('startRound').onclick=()=>{
      if(this.locked || this.sameGame() && !this.ended)this.close()
      else if(this.shared?.guest){
        if(this.mode!=='free')this.shared.propose([modes.indexOf(this.mode),rideNames.indexOf(this.chosen),this.limit,this.rounds,pack(fit(this.rules,this.mode)),this.crowd.reduce((n,i)=>n|1<<i,0)])
        this.close()
      }else this.start(false)
    }
    this.el('resign').onclick=()=>this.finish(true)
    this.el('retryRound').onclick=()=>this.shared?.guest?leave():this.start(true)
    for(let i=0;i<4;i++)this.el('ballot'+i).onclick=()=>{
      const {ballot,shared}=this
      if(!ballot.open)return
      // Shown at once. The host has the last word.
      ballot.vote(shared?.slot??0,i,performance.now()/1000)
      if(shared?.guest)shared.cast(i)
      this.sound?.play('tick')
      this.booth()
    }
    this.el('callVote').onclick=()=>{
      if(this.shared?.guest){this.shared.callVote();this.close()}else this.askAll()
    }
    this.el('changeRound').onclick=()=>{
      const called=this.ballot.open && this.ballot.called
      if(!this.shared?.guest)this.ballot.close()
      else this.passed=called
      if(this.shared?.guest || called)this.close()
      else this.stop()
      if(!called)this.menu()
    }
  }
  multiplayer(enabled:boolean,invite?:string){
    this.shared?.leave()
    this.size=savedSize()
    this.show('resumePanel',false)
    this.show('multiplayer',enabled)
    if(!enabled)return
    this.shared??=new Multiplayer(this.scene,this.el,{
      snapshot:()=>this.round?.snapshot(this.openPopup && this.single || !!this.shared?.trackingLost,this.ended)??[0],
      apply:(d,lag)=>this.follow(d,lag),
      fire:(p,id,action,then)=>{if(!this.halted)this.round?.act(action,p.position,p.yaw,id,p.motion.aim,{position:then.pose.position,yaw:then.pose.yaw,age:then.age})},
      team:id=>this.round?.sided?this.round.arena.team(id):-1,
      gun:id=>this.round?.gunFor(id)??-1,
      ride:()=>this.ride,
      busy:()=>this.openPopup,
      bots:()=>this.round?.pvp && this.round.arena.bots && !this.ended?this.bots?.poses()??[]:[],
      replaced:(id,kicked)=>{
        if(kicked)this.bots?.remove(id)
        // Stars belong to people, not to seats.
        this.ballot.wins[id]=0
        this.round?.vacate(id,!kicked)
      },
      resume:saved=>{
        // The clock went on while nobody answered.
        const r=this.round,s=saved.round
        if(r && s && !this.ended){s[3]=Math.floor(r.elapsed);s[4]=Math.floor(r.elapsed%1*100)}
        const kept=r?.keep(),over=this.ended,last=this.round?modes.indexOf(this.round.mode):0
        this.stop()
        this.resume(saved,kept)
        // The host left after the end of a round, so ask what's next.
        if(over && !this.round){this.ballot.deal(this.playable,last,true);this.poll()}
      },
      down:id=>!!this.round?.arena.knocked(id),
      out:id=>!!this.round?.arena.walking(id),
      adrift:()=>!!this.round?.adrift,
      ghost:id=>this.ghost(id),
      exact:()=>this.exact,
      size:()=>this.size,
      slam:p=>this.struck?.(p),
      sized:n=>{this.size=n;this.revision++;if(this.openPopup)this.options()},
      vitals:id=>this.round?.vitals(id),
      jabs:id=>this.round?.mode==='brawl'?this.round.brawl.jabs[id]:undefined,
      holder:id=>this.round?.mode==='brawl' && this.round.brawl.live?this.round.brawl.holder[id]:-1,
      wins:()=>[...this.ballot.wins],
      ballot:()=>this.ballot.open?this.ballot.words(performance.now()/1000):undefined,
      polled:d=>this.polled(d),
      proposed:(_,d)=>this.proposed(d),
      voted:(slot,card)=>{if(card===call)this.askAll();else this.ballot.vote(slot,card,performance.now()/1000)},
      title:()=>this.round?titles[this.round.mode]+' · '+names[this.ride]:'Free roam'
    },()=>this.close())
    const saved=this.shared.saved
    if(invite && !(saved?.host && saved.key===invite))this.shared.start(invite)
    else if(invite)this.resume(saved!)
    else{
      this.shared.leave()
      // Back after a reload, a crash or closing AR.
      if(saved){
        this.text('resumeInfo',saved.host?'Your room is still open':'You can go back to your room')
        this.show('resumePanel',true)
      }else{
        const alone=savedSolo(),mode=alone && modes[alone.round[0]]
        if(mode)this.text('resumeInfo','Go on where you were? '+titles[mode]+' · '+clock(alone!.round[3]))
        this.show('resumePanel',!!mode)
      }
    }
  }
  private nextKeep=0
  // Remember a round alone while it runs, in case the page goes away.
  keep(now=Infinity){
    const r=this.round
    if(!r || this.ended || !r.started || this.shared?.room || r.elapsed<3 || now<this.nextKeep)return
    this.nextKeep=now===Infinity?0:now+1000
    saveSolo(r.snapshot(false,false).slice(0,header))
  }
  // Scores, wave, clock and rewards go on. The pieces find new places, since
  // the scan is a new one.
  private carryOn(saved:Solo){
    const r=this.pool??=new Round()
    if(!r.restore(saved.round))return
    this.stop()
    this.chosen=r.ride
    this.mode=r.mode
    this.limit=r.limit
    this.rounds=r.field.bestOf
    const rules=this.rules
    this.rules=r.rules
    this.benches.alone=new Set([1,2,3].filter(i=>r.arena.bots&(1<<i)))
    this.picked=true
    this.start(false)
    this.rules=rules
    r.restore(saved.round)
    r.arena.practice=true
    r.arena.bots=r.pvp?this.bots!.seats:0
    // Until it runs again.
    saveSolo(saved.round)
  }
  // The first look at the room was wrong, and so is where everything stands.
  // It gets put up again, and the score stays.
  replant(){
    const r=this.round
    if(!r || this.shared?.guest || this.ended || !r.restore(r.snapshot(false,false)))return
    r.arena.bots=r.pvp?this.bots?.seats??0:0
    r.arena.practice=r.pvp && !this.shared?.room
    this.bots?.scatter()
  }
  // Continue with the same invite, seats and scores. Also used by a guest
  // who takes over from a lost host.
  private resume(saved:Saved,kept?:Kept){
    const shared=this.shared!
    this.mode='free'
    this.show('resumePanel',false)
    if(saved.wins){
      // Whoever takes over changes seats with the host before.
      const wins=[...saved.wins],f=saved.host && saved.former || 0
      ;[wins[0],wins[f]]=[wins[f],wins[0]]
      this.ballot.wins=wins
    }
    if(!saved.host){shared.start(saved.key,{token:saved.token,seat:()=>shared.slot||saved.former||-1});return}
    shared.start(undefined,{resume:saved})
    const r=this.pool??=new Round()
    if(saved.round && r.restore(saved.round)){
      this.chosen=r.ride
      this.mode=r.mode
      this.limit=r.limit
      this.rounds=r.field.bestOf
      // Starts with a new revision and the ready check.
      this.rules=r.rules
      // Bots stay in the seats they had.
      this.benches.room=new Set([1,2,3].filter(i=>r.arena.bots&(1<<i)))
      this.start(false)
      r.restore(saved.round,kept)
      r.arena.bots=r.pvp?this.bots!.seats:0
      // Taking over is no reason to stop.
      if(kept || saved.former)shared.prepare(false)
    }else shared.revision=(shared.revision+1)&32767
  }
  get localGun(){return this.round?.gunFor(this.shared?.slot??0)??-1}
  // The plan for a tower is only out while someone wants to build one.
  planning=false
  // Where this player's own ride has a tower to finish.
  private errand?:{at:Vector3,until:number}
  // In the frame of the scan, while there is still something to do.
  chore():Vector3|undefined{
    const r=this.round,e=this.errand
    if(!e)return
    if(r?.mode!=='siege' || r.elapsed>e.until || r.elapsed>e.until-7 && !r.siege.unfinished(e.at)){this.errand=undefined;return}
    const f=this.shared?.guest?this.shared.transform:undefined
    return f?e.at.clone().copy(project(inverse(f),e.at) as Vector3):e.at
  }
  // Returns whether that was all there is to do.
  private plan(action:Action){
    const o=this.offer,r=this.round!
    if(action==='pass' && this.planning){this.planning=false;return true}
    if(action!=='trap')return false
    if(!this.planning && !o?.tower && o?.kind!=='repair'){this.planning=true;this.sound?.play('tick');return true}
    if(this.planning && o?.kind==='build' && r.siege.money>=o.cost){this.planning=false;this.errand={at:o.at.clone(),until:r.elapsed+8}}
    return false
  }
  shoot(player:Vector3,yaw:number,action:Action='fire',aim?:Vector3){
    if(this.frozen || this.down || this.out)return
    if(this.round?.mode==='siege' && this.plan(action))return
    if(action==='grenade' && this.laying && !this.turning){this.next();return}
    if(action==='fire' && this.ride==='tank' && this.round){
      if(performance.now()<this.loaded)return
      this.loaded=performance.now()+1000*guns[cannon].cooldown*(this.boosted(power)?.6:1)
    }
    if(this.shared?.guest)this.shared.requestShot(action)
    else if(this.round)this.round.act(action,player,yaw,0,aim)
    else if(this.sandy)this.assemble(action)
  }
  // Free roam alone, with nothing on that others would miss.
  private get sandy(){return !this.round && !this.shared?.room}
  // What is in the second hand there: the rope, or one of the pieces.
  private piece=-1
  private get building(){return this.sandy && this.piece>=0}
  private assemble(action:Action){
    const b=this.builder
    if(action==='trap' && this.building){const gone=b.kind===remove;this.sound?.play(b.place()?gone?'crumble':'brick':'tick')}
    else if(action==='grenade')this.other()
  }
  private other(){
    this.piece=this.piece+1<parts.length?this.piece+1:-1
    if(this.piece>=0)this.builder.kind=this.piece
    this.sound?.play('tick')
  }
  private builder=new Builder()
  // The plan under the reticle, each frame.
  design(aim:Vector3|undefined,from:Vector3,ride:Vector3|undefined,world:World,cell:number){
    const b=this.builder,on=this.sandy && (this.building || b.items.length>0)
    if(!this.sandy)this.piece=-1
    if(on && !b.root.parent)this.scene.add(b.root)
    if(this.building && !this.openPopup)b.present(aim,from,ride,world,cell)
    else if(b.plan)b.hide()
  }
  tidy(){
    this.piece=-1
    this.builder.clear()
    this.scene.remove(this.builder.root)
  }
  solids():Solid[]{return this.round?.solids() ?? (this.sandy?this.builder.solids():undefined) ?? []}
  // The spot under the reticle matters for these.
  get aiming(){return this.building || this.round?.mode==='siege' || this.round?.mode==='rally' && this.round.rally.stage==='build' && !this.round.rally.done(this.shared?.slot??0) ||
    this.round?.mode==='party' && this.round.party.haunts(this.shared?.slot??0) || this.round?.mode==='paint' || this.localGun===8 || this.localGun===11 || this.localGun===14 || this.ride==='tank' || this.ghost(this.shared?.slot??0)}
  get roped(){return this.ride==='robot' && !this.round?.football && this.round?.mode!=='tron' && this.round?.mode!=='rally' && this.round?.mode!=='party' && this.round?.mode!=='brawl' && !(this.round?.mode==='royale' && (!this.round.royale.fights(this.shared?.slot??0) || this.gliding))}
  // Bikes in a trail race never stop.
  get cruising(){return this.round?.mode==='tron' && !this.frozen && this.round.elapsed>1.2}
  get chugging(){return this.round?.mode==='train' && !this.frozen && !this.down}
  // A box of coal under the engine fills up the boost.
  coal(p:Vector3){
    const r=this.round,f=this.shared?.guest?this.shared.transform:undefined
    if(r?.mode!=='train')return false
    const q=f?project(f,p):p
    return r.railway.coal.some(o=>o.visible && Math.abs(o.position.y-q.y)<.15 && Math.hypot(o.position.x-q.x,o.position.z-q.z)<scoop+.02)
  }
  // The place on the starting grid while the lights are on, on this phone's
  // own scan. A new key means a new race.
  grid(map:World,cell:number){
    const r=this.round
    if(!r?.lineup || this.halted)return
    const f=this.shared?.guest?this.shared.transform:undefined,local=f && inverse(f)
    const find=(p:{x:number,y:number,z:number})=>{const q=local?project(local,p):p;return surface(map,cell,q.x,q.y,q.z,.15,.15)}
    const id=this.shared?.slot??0,place=r.lineup(id)
    if(!place)return
    const {at,yaw}=place
    // Back in the ring, from above.
    if(r.mode==='brawl' && r.brawl.live)return {key:this.revision+' back '+r.brawl.no,position:at.clone().copy((local?project(local,at):at) as Vector3).add(new Vector3(0,.45,0)),yaw:yaw+(local?.yaw??0)}
    const position=find(at)??(r.course && find(r.rally.start.position))??at.clone().copy((local?project(local,at):at) as Vector3)
    // A new track for the same race starts elsewhere.
    const {x,z}=r.rally.start.position,race=r.course?r.rally.heat+' '+Math.round(x*50)+' '+Math.round(z*50):''
    return {key:this.revision+' '+(r.mode==='party'?r.party.no+' ':r.mode==='brawl'?r.brawl.no:'')+race,position,yaw:yaw+(local?.yaw??0)}
  }
  // Platforms are exact, so there are no holes in a scan to fill.
  // A place in the plane, on this phone's own scan.
  berth(){
    const r=this.round,id=this.shared?.slot??0
    // In the hands of someone else, above their head.
    if(r?.mode==='brawl' && r.brawl.live && r.brawl.holder[id]>=0){
      const p=this.where(r.brawl.holder[id])?.clone()
      if(!p)return
      p.y+=Brawl.carried
      const f=this.shared?.guest?this.shared.transform:undefined
      return f?p.copy(project(inverse(f),p) as Vector3):p
    }
    if(r?.mode!=='royale' || !r.royale.has(r.royale.aboard,id))return
    const f=this.shared?.guest?this.shared.transform:undefined,p=r.royale.seat(id,r.elapsed)
    return f?p.copy(project(inverse(f),p) as Vector3):p
  }
  get fists(){return this.round?.mode==='brawl'}
  // A blow that this ride has not felt yet, in the frame of the scan.
  private felt=-1
  private feltIn=-1
  shove():{x:number,z:number,up:number}|undefined{
    const r=this.round,id=this.shared?.slot??0
    if(r?.mode!=='brawl')return
    const s=r.brawl.shoves[id],key=this.revision*16+id
    // What happened before this phone looked is over.
    if(this.feltIn!==key){this.feltIn=key;this.felt=s.serial;return}
    if(s.serial===this.felt)return
    this.felt=s.serial
    if(!r.brawl.live || !r.brawl.fights(id))return
    return {...turned(s.x,s.z,this.shared?.guest?this.shared.transform?.yaw??0:0),up:s.up}
  }
  // What the ring around this ride shows.
  get state():{vitals?:Vitals,load?:Load,boon?:{left:number,color:number}}{
    const r=this.round,id=this.shared?.slot??0
    if(!r || !r.started || this.ended || this.down || this.ghost(id) || this.berth())return {}
    const kind=r.boons.kind[id],rest=r.boons.left(id,r.elapsed),boon=rest>0?{left:rest/boons[kind].seconds,color:boons[kind].color}:undefined
    let load:Load|undefined
    if(r.armed && !this.riding){
      const gun=guns[this.localGun],special=r.special[id].ammo,mine=(ammo:number,of:number)=>({left:ammo,of,color:gun.color,count:ammo})
      if(r.ride==='tank'){
        const whole=1000*guns[cannon].cooldown*(this.boosted(power)?.6:1)
        load={left:1-Math.min(1,Math.max(0,this.loaded-performance.now())/whole),of:1,color:gun.color}
      }else if(special)load=mine(special,Math.max(3,Math.ceil(gun.ammo*.6)))
      else if(r.mode==='royale' && this.localGun!==5)load=mine(r.royale.ammo(id),gun.ammo)
      else if(r.mode==='survival')load=mine(r.ammoFor(id),Math.max(r.ammoFor(id),Math.round(gun.ammo*(1+.5*r.horde.perks.pockets))))
    }
    return {vitals:r.vitals(id,true),load,boon}
  }
  // Which way a black hole drags this ride, in the frame of the scan.
  tug(p:Vector3,out:Vector3){
    const r=this.round
    if(!r || r.mode==='siege')return false
    const f=this.shared?.guest?this.shared.transform:undefined
    if(!r.arsenal.pull(f?project(f,p):p,out))return false
    if(f)out.applyAxisAngle(up,-f.yaw)
    return true
  }
  // Whether someone to hit stands where the gun points. For the aim guide.
  // Who is in line of the gun on this phone, no farther than reach.
  sights(p:Vector3,yaw:number,reach=Infinity):Vector3|undefined{
    const r=this.round,gun=guns[this.localGun],id=this.shared?.slot??0
    if(!r || !gun)return
    const f=this.shared?.guest?this.shared.transform:undefined,q=f?project(f,p):p,a=yaw+(f?.yaw??0),sin=Math.sin(a),cos=Math.cos(a)
    const ahead=(o:{x:number,y:number,z:number})=>{
      const x=o.x-q.x,z=o.z-q.z,forward=-x*sin-z*cos
      return Math.abs(o.y-q.y)<.3 && forward>0 && x*x+z*z<gun.range**2 && Math.abs(x*cos-z*sin)<forward*Math.tan(gun.angle)+.035
    }
    let best:Vector3|undefined,d=reach
    const take=(o:Vector3)=>{const n=Math.hypot(o.x-q.x,o.z-q.z);if(n<d && ahead(o)){d=n;best=o}}
    if(r.pvp){for(let i=0;i<4;i++){
      const o=i!==id && !r.arena.allies(id,i) && !r.arena.stunned(i) && (r.mode!=='royale' || r.royale.fights(i)) && this.where(i)
      if(o)take(o)
    }}else for(const e of r.mode==='siege'?r.siege.creeps:r.bodies.walkers)if(e.visible)take(e.position)
    return best && f?best.clone().copy(project(inverse(f),best) as Vector3):best
  }
  // Whom the phone points at. Furniture in between doesn't hide them on the
  // screen, so it is them and not the furniture that is meant.
  marked(ray:{origin:Vector3,direction:Vector3}):Vector3|undefined{
    const r=this.round,id=this.shared?.slot??0
    if(!r || r.mode==='siege' || !(r.armed && r.ride==='tank' || r.mode==='paint' || this.ghost(id)))return
    const f=this.shared?.guest?this.shared.transform:undefined,local=f && inverse(f),{origin:o,direction:d}=ray
    let best:Vector3|undefined,off=snap
    const take=(q:Vector3)=>{
      const p=local?q.clone().copy(project(local,q) as Vector3):q,x=p.x-o.x,y=p.y+.08-o.y,z=p.z-o.z,along=x*d.x+y*d.y+z*d.z
      const away=Math.sqrt(Math.max(0,x*x+y*y+z*z-along*along))
      if(along>0 && away<off){off=away;best=p}
    }
    if(r.pvp){for(let i=0;i<4;i++){
      const p=i!==id && !r.arena.allies(id,i) && !r.arena.stunned(i) && this.where(i)
      if(p)take(p)
    }}else for(const e of [...r.bodies.walkers,...r.bodies.cars])if(e.visible)take(e.position)
    return best?.clone()
  }
  // The color of this player among others. Alone a ride keeps its own.
  get coat(){
    const r=this.round,id=this.shared?.slot??0
    return r?.sided?teamColors[r.arena.team(id)]:r?.pvp || this.shared?.room?colors[this.shared?.faces[id]??id]:undefined
  }
  get gliding(){const r=this.round;return r?.mode==='royale' && r.royale.has(r.royale.gliding,this.shared?.slot??0)}
  // Out of the round, and only there to watch and tease.
  ghost(id:number){return this.round?.mode==='royale' && this.round.royale.ghost(id) || this.round?.mode==='brawl' && this.round.brawl.ghost(id)}
  get exact(){return !!this.round?.exact}
  // Up on them. Whoever fell off drives on the scanned floor again.
  tiled(p:Vector3){
    if(!this.exact)return false
    const f=this.shared?.guest?this.shared.transform:undefined
    const y=f?project(f,p).y:p.y,r=this.round!
    return r.mode==='brawl'?r.brawl.above(y):y>r.party.center.y+.5*storey
  }
  // No helicopter out of trouble in the games it would spoil.
  get grounded(){return this.round?.mode==='royale' && (this.round.royale.stage==='plane' || this.round.royale.stage==='setup') || this.round?.mode==='brawl' && this.round.brawl.placed || this.round?.mode==='party' && (this.round.party.exact || this.round.party.stage==='ready' || this.round.party.game===club && this.round.party.live)}
  // How the floor of a rally treats the ride, in this phone's frame.
  feel(p:Vector3){
    const r=this.round
      if(r?.mode==='brawl'){
      const f=this.shared?.guest?this.shared.transform:undefined,out=r.brawl.feel(f?project(f,p):p,r.elapsed)
      if(!out)return
      const flow=out.flow && turned(out.flow.x,out.flow.z,f?.yaw??0)
      return {grip:out.grip,drag:0,push:undefined,bounce:undefined,launch:false,hot:false,flow}
    }
    if(!r?.course || r.rally.stage==='plan')return
    const f=this.shared?.guest?this.shared.transform:undefined,out=r.rally.feel(f?project(f,p):p)
    if(!f)return {...out,hot:false}
    const local=inverse(f)
    return {...out,hot:false,push:out.push && {...out.push,yaw:out.push.yaw+local.yaw},bounce:out.bounce && out.bounce.clone().copy(project(local,out.bounce) as Vector3)}
  }
  // How much to turn to meet the ramp ahead straight on. Nobody hits a ramp
  // the size of a hand from across the room without a little help.
  guide(p:Vector3,yaw:number){
    const r=this.round
    if(r?.mode!=='stunt' || !this.assist)return 0
    const f=this.shared?.transform,q=f?project(f,p):p
    return r.stunts.guide(q,yaw+(f?.yaw??0))
  }
  // Extra speed from riding along a wall of light, zero to one.
  slip(p:Vector3,yaw:number){
    const r=this.round,f=this.shared?.transform
    return r?.mode==='tron'?r.trails.slip(f?project(f,p):p,yaw+(f?.yaw??0),this.shared?.slot??0):0
  }
  // Until the cannon is loaded again, on this phone's clock.
  private loaded=0
  private boosted(kind:number){const r=this.round;return !!r && r.boons.has(this.shared?.slot??0,kind,r.elapsed)}
  // How much faster this ride goes right now.
  get zip(){
    const r=this.round,id=this.shared?.slot??0
    if(r?.mode==='brawl')return r.brawl.carries(id)>=0?.65:1
    // Nobody wants to be on the way for long.
    if(r?.arena.walking(id))return hurry
    // One's own paint is slick, that of the others sticks.
    if(r?.mode==='paint' && this.spot){
      const at=r.turf.whose(this.spot)
      return (this.boosted(speed)?1.35:1)*(at<0?1:at===id || r.arena.allies(at,id)?1.18:.72)
    }
    return this.boosted(speed)?1.35:r?.mode==='royale' && r.royale.slowed(this.shared?.slot??0,r.elapsed)?.5:1
  }
  // Hold to keep firing, as fast as the gun goes. Undefined for what should
  // happen once per touch. In milliseconds.
  get burst(){
    if(this.riding)return 185
    if(this.round?.mode==='brawl')return 380
    const r=this.round,gun=guns[this.localGun]
    if(!r || !gun || this.localGun===5 || this.localGun===8)return
    return 1000*(this.boosted(power) && r.mode!=='survival'?this.ride==='tank'?.6:.5:1)*(r.pvp && this.ride!=='tank' && r.mode!=='royale' && !r.special[this.shared?.slot??0].ammo?Math.max(r.mode==='gunGame'?gun.cooldown:.45,gun.cooldown):gun.cooldown*(r.mode==='survival'?r.horde.haste:1))
  }
  riding=false
  // Counts the rounds that started here, retries too.
  revision=0
  // Where another player is, in the frame of the round.
  where(id:number){return (this.shared?.guest || !this.round?.pvp?this.shared?.room?this.shared.party:[]:this.round.arena.players).find(p=>p.id===id)?.position}
  // Everyone decides for themselves how much the ride helps along.
  assist=(()=>{try{return localStorage.getItem(assistKey)!=='0'}catch{return true}})()
  private showAssist(){
    this.el('driveHelp').setAttribute('aria-pressed',String(this.assist))
    this.text('helpState',this.assist?'On':'Off')
  }
  private rules=load()
  // How large the rides are and all that goes with them: 1 is a robot as tall
  // as a hand, 5 one of 1.3 m. In a room it is the same for everyone.
  size=savedSize()
  private resize(n:number,keep=true){
    if(this.shared?.guest)return
    if(keep)try{localStorage.setItem(sizeKey,String(n))}catch{/* Private browsing. */}
    if(n===this.size)return
    this.size=n
    this.revision++
    this.shared?.resize(n)
    this.options()
  }
  private rule(change:Partial<Rules>){
    if(this.locked)return
    this.rules={...this.rules,...change}
    save(this.rules)
    this.options()
  }
  // How long things take to come back counts from now on, also in the middle of
  // a game, and for everyone in the room.
  private time(change:{charge?:number,lift?:number}){
    if(this.locked)return
    this.rule(change)
    if(this.round)this.round.rules={...this.round.rules,...change}
    this.showTimes()
  }
  private showTimes(){
    const {locked,timing}=this
    for(const [key,now] of [['charge',timing.charge],['lift',timing.lift]] as const)for(const b of this.all(key)??[]){
      b.setAttribute('aria-pressed',String(Number(b.dataset[key])===now))
      ;(b as HTMLButtonElement).disabled=locked
    }
    this.text('timeNote',locked?'Whoever counts in this room decides':this.shared?.guest?'For the games you start':this.shared?.room?'The same for everyone in the room':'')
  }
  private showTastes(){
    for(const button of this.all('taste')??[]){
      const on=!!this.tastes?.on(button.dataset.taste as Taste),label=button.querySelector('span')
      button.setAttribute('aria-pressed',String(on))
      if(label)label.textContent=on?'On':'Off'
    }
  }
  private follow(packet:Int16Array,lag=0){
    const shared=this.shared!,d=packet.subarray(5)
    if(d.length===1 && d[0]===0){
      if(this.round)this.stop()
      const ride=rideNames[packet[1]]
      if(this.ride!==ride){this.select(ride);this.chosen=ride;if(this.openPopup)this.options()}
      shared.revision=packet[0]
      return
    }
    if(!validRound(d))return
    const mode=modes[d[0]],ride=rideNames[d[1]]
    if(!this.round || shared.revision!==packet[0] || this.round.mode!==mode || this.ride!==ride){
      if(!shared.carried || this.round?.mode!==mode)this.release()
      this.chosen=ride
      this.mode=mode
      this.limit=d[2]
      this.rounds=d[21]
      this.start(false)
      shared.revision=packet[0]
    }
    const r=this.round!,local=inverse(shared.transform!)
    r.strings(shared.slot,id=>shared.party.find(p=>p.id===id)?.position)
    r.root.position.copy(local)
    r.root.rotation.y=local.yaw
    r.seat=shared.slot
    r.present(d,lag)
    if((d[10]&1) && !this.hostPaused)this.release()
    this.hostPaused=!!(d[10]&1)
    this.hud(r)
    if(!this.ended && (d[10]&2))this.finish(!r.finished)
    else if(this.ended && !(d[10]&2)){
      // The host plays on, so the result shown here was wrong.
      this.ended=false
      this.close()
    }
  }
  // What the host is told: the spot that the plan here has found, not the one
  // under the reticle. It gets built where the player sees it.
  intent(aim?:Vector3){
    const r=this.round,at=r?.mode==='rally' && this.plop?.ok?this.plop.at:r?.mode==='siege' && this.offer?.kind==='build'?this.offer.at:undefined
    if(!at || !aim)return aim
    const f=this.shared?.guest?this.shared.transform:undefined
    return f?at.clone().copy(project(inverse(f),at) as Vector3):at
  }
  // Where the others are, on this phone's own scan.
  company():Vector3[]{
    const me=this.shared?.slot??0,f=this.shared?.guest?this.shared.transform:undefined,local=f && inverse(f)
    return [0,1,2,3].flatMap(i=>{
      const p=i===me?undefined:this.where(i)
      return p?[local?p.clone().copy(project(local,p) as Vector3):p]:[]
    })
  }
  // Games that put everybody somewhere themselves.
  get placesRides(){const m=this.round?.mode;return m==='royale' || m==='rally' || m==='party' || m==='brawl'}
  get out(){return !!this.round?.arena.walking(this.shared?.slot??0)}
  get down(){return !!this.round?.arena.knocked(this.shared?.slot??0)}
  get frozen(){return this.openPopup || this.hostPaused || this.ended || this.shared?.stuck || !!this.shared?.phase}
  // The game waits for a phone, and this one is fine. Rides may roll around a
  // little where they are, unless the game says where everybody stands.
  get idling(){
    const s=this.shared,m=this.round?.mode
    return !!m && !!s && !this.openPopup && !this.ended && !this.down && !s.trackingLost && (this.hostPaused || s.stuck || !!s.phase) && !this.placesRides && m!=='tron' && m!=='train'
  }
  // A guest's own menu only blocks that guest's controls. The ride keeps
  // falling, landing or flying, since the round goes on without them.
  get halted(){return this.hostPaused || this.ended || !!this.shared?.stuck || !!this.shared?.phase || (this.openPopup && this.single)}
  // Nobody else is here, so a menu may stop the game.
  private get single(){return !this.shared?.guest && !this.shared?.room?.slots.length}
  recovery(rescue:Rescue,stuck:boolean){
    const instant=!this.round && !this.shared?.room,button=this.el('resetDrive') as HTMLButtonElement
    const left=Math.ceil(rescue.active?rescue.remaining:rescue.cooldown)
    const label=instant?'Recenter':rescue.active?'Landing '+left+'s':'Rescue'+(left>0?' '+left+'s':'')
    this.text('rescueLabel',label)
    button.style?.setProperty('--wait',!instant && left>0?Math.min(100,Math.round(100*left/(rescue.active?lifts[0]:this.awaits)))+'%':'0%')
    this.tell(button,instant?0:left)
    const disabled=!instant && (rescue.active || left>0 || this.down || !!this.halted)
    if(button.disabled!==disabled)button.disabled=disabled
    button.classList.toggle('suggest',stuck && !disabled)
    this.lift=rescue.phase
    if(this.lift==='idle')this.sent=false
    if(!this.round && this.shared?.room){
      const note=this.rescueNote
      this.show('roundNotice',!!note)
      this.text('roundNotice',note)
    }
  }
  private lift:Rescue['phase']='idle'
  private sent=false
  // The helicopter came without a call.
  fetched(){this.sent=true}
  private get rescueNote(){
    return this.sent && (this.lift==='call' || this.lift==='lift')?'Airlift! · Aim where to land':this.lift==='call'?'Helicopter inbound · Aim where to land':this.lift==='lift' || this.lift==='carry'?'Hooked · Aim where to land':
      this.lift==='lower'?'Setting you down':''
  }
  get openPopup(){return !!this.popup}
  private open(id:string,trigger:string,focus:string){
    this.release()
    this.round?.pause()
    const popup=this.popup=this.el(id)
    this.trigger=this.el(trigger)
    this.trigger.setAttribute('aria-expanded','true')
    for(const child of this.panel.children){
      if(child instanceof HTMLElement && child!==popup)child.inert=true
    }
    popup.hidden=false
    this.el(focus).focus({preventScroll:true})
    popup.children?.[0]?.scrollTo?.(0,0)
    if(id!=='roundResult'){
      this.el(focus).onclick=()=>this.close()
      popup.onclick=e=>{if(e.target===popup)this.close()}
      popup.onkeydown=e=>{if(e.key==='Escape')this.close()}
    }
  }
  // What the game is about, and what each button does right now.
  // The same bar outside of games: how long one has been around, how far that
  // went, and who else is there.
  private roamed=0
  private roaming=0
  private roamAt=0
  stroll(dt:number,speed:number){
    this.roaming+=dt
    this.roamed+=speed*dt
    const now=performance.now()
    if(this.round || now<this.roamAt)return
    this.roamAt=now+250
    const s=this.shared?.room?this.shared:undefined,hud=this.el('roundHud'),tint=(i:number)=>'#'+colors[i].toString(16).padStart(6,'0')
    this.show('roundHud',true)
    if(hud.dataset && hud.dataset.unit)hud.dataset.unit=''
    hud.style?.setProperty('--team',tint(s?.slot??0))
    hud.classList.remove?.('urgent','double','hurt')
    this.text('roundClock',clock(Math.floor(this.roaming)))
    this.text('roundScore',Math.floor(this.roamed)+' m')
    this.show('alive',!!s)
    const dots=this.el('alive').children
    for(let i=0;s && dots && i<4;i++){
      const o=dots[i] as HTMLElement
      if(!o)break
      o.hidden=i!==s.slot && !s.others.some(p=>p.id===i)
      o.classList.remove('gone')
      o.style.setProperty('--c',tint(i))
    }
  }
  explain(){
    const mode=this.round?.mode??'free',list=this.el('helpList')
    this.el('driveStatus').classList.remove('fresh')
    this.text('helpTitle',titles[mode])
    this.text('helpGoal',goals[mode])
    const rows=[{face:'M12 4v16M4 12h16M12 4l-2.500 2.500M12 4l2.500 2.500M12 20l-2.500-2.500M12 20l2.500-2.500M4 12l2.500-2.500M4 12l2.500 2.500M20 12l-2.500-2.500M20 12l-2.500 2.500',name:'Stick',text:stick(this.ride),place:'stick'}]
    // In the order of their places, whichever way the phone is held.
    const places=['11','12','21','22'],area=(b:HTMLElement)=>{const s=getComputedStyle(b);return s.gridRowStart+s.gridColumnStart}
    for(const {b,at} of [...this.panel.querySelectorAll<HTMLElement>('.pedals button')??[]].filter(b=>b.offsetWidth>0).map(b=>({b,at:places.indexOf(area(b))})).sort((x,y)=>x.at-y.at)){
      const name=named(b)
      rows.push({face:b.dataset.drive==='jump' && mode==='train'?horn:b.querySelector('path')?.getAttribute('d')??'',name,text:what(name,mode),place:String(at+1)})
    }
    if(this.round)rows.push({face:'M4 20 12 4l8 16-8-5z',name:'White arrows',text:'Go there now',place:'sign'})
    const extra=!this.legs && (mode!=='free' || this.sandy) && wheels[mode]
    for(const t of [...hints[mode]??[],...extra?[extra]:[]])rows.push({face:'M12 3a6 6 0 0 1 3.500 11v3h-7v-3A6 6 0 0 1 12 3zM9.500 20.500h5',name:'',text:t,place:'sign'})
    list.replaceChildren?.(...rows.map(({face,name,text,place})=>{
      const li=document.createElement('li')
      li.dataset.place=place
      li.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+face+'"/></svg><span><b></b><i></i></span>'
      li.querySelector('b')!.textContent=name
      li.querySelector('i')!.textContent=text
      return li
    }))
    this.open('helpCard','driveStatus','closeHelp')
  }
  // How things stand, the most important first. drive: what the ride has to say.
  news(drive:News[]):News[]{
    const out:News[]=[],{shared:s,round:r}=this
    if(s?.room && !s.fine)out.push({kind:'link',text:s.mood})
    if(s?.blind)out.push({kind:'eye',text:'Can’t see. Point the phone at the room.'})
    out.push(...drive)
    if(this.hostPaused)out.push({kind:'pause',text:'The game is paused.'})
    else if(r?.blocked)out.push({kind:'room',text:r.message.replace(' · ','. ')+'.'})
    if(this.rescueNote)out.push({kind:'lift',text:this.rescueNote.replace(' · ','. ')+'.'})
    if(!out.length)out.push({kind:'ok',text:s?.room?'All good. '+s.mood:'All good.'})
    return out
  }
  private close(){
    if(!this.popup)return
    this.popup.hidden=true
    this.popup=undefined
    for(const child of this.panel.children)if(child instanceof HTMLElement)child.inert=false
    this.trigger?.setAttribute('aria-expanded','false')
    this.trigger?.focus()
    this.trigger=undefined
  }
  // Tap a free seat to add a bot, a bot to take it out, and a guest twice to
  // send them away. Works in the middle of a round as well.
  private seat(i:number){
    if(this.shared?.guest){
      if(this.shared.others.some(p=>p.id===i) || i===this.shared.slot)return
      if(this.locked){
        const bit=1<<i,on=!(this.round!.arena.bots&bit)
        this.shared.propose([i,Number(on)],()=>!!this.round && !!(this.round.arena.bots&bit)===on)
      }else if(this.bench.has(i))this.bench.delete(i)
      else this.bench.add(i)
      this.sound?.play('tick')
      this.options()
      return
    }
    const other=this.shared?.others.find(p=>p.id===i)
    if(other){
      if(this.asking!==i){this.asking=i;setTimeout(()=>{if(this.asking===i){this.asking=-1;this.players()}},3000)}
      else{this.asking=-1;this.shared!.kick(i)}
      this.players()
      return
    }
    const r=this.round,on=!this.crowd.includes(i)
    if(!this.shared?.room && this.paired)return
    if(!this.picked && !this.shared?.room && this.mode==='royale')for(const k of this.crowd)this.bench.add(k)
    this.picked=true
    if(on)this.bench.add(i);else this.bench.delete(i)
    if(r?.pvp && !this.ended && this.bots && r.mode===this.mode){
      if(on)this.bots.add(i,r.ride)
      else{this.bots.remove(i);r.vacate(i)}
      r.arena.bots=this.bots.seats
    }
    this.sound?.play(on?'pickup':'tick')
    this.options()
  }
  private players(){
    const net=this.shared,room=net?.room,guest=!!net?.guest,me=net?.slot??0,versus=competitive(this.mode)
    this.show('players',!!room || versus)
    if(!room && !versus)return
    const others=net?.others??[],bots=guest && this.locked?this.round?.arena.bots??0:versus?this.crowd.reduce((n,i)=>n|1<<i,0):0
    for(let i=0;i<4;i++){
      const p=others.find(p=>p.id===i),bot=!!(bots&(1<<i)),mine=i===me,b=this.el('seat'+i) as HTMLButtonElement
      const kind=mine?'me':p?p.away?'away':'guest':bot?'bot':'free'
      const name=mine?room?'You · '+net!.who(i):'You':p?net!.who(i):bot?'Bot '+(room?net!.faces[i]+1:i):versus && i?'Add bot':'Free'
      this.text('seat'+i+'Name',name)
      this.text('seat'+i+'Info',p?this.asking===i?'Remove?':p.away?'Lost connection':p.ms?Math.round(p.ms)+' ms':'':'')
      this.text('seat'+i+'Mark',mine || guest && p || kind==='free' && !versus || !i?'':kind==='free'?'+':'×')
      if(b.dataset && b.dataset.kind!==kind)b.dataset.kind=kind
      const off=guest && !!p || mine || !i || kind==='free' && !versus || !room && this.paired
      if(b.disabled!==off)b.disabled=off
    }
  }
  private menu(){
    this.options()
    this.open('rideMenu','switchRide','closeRides')
  }
  private sameGame(){
    return this.round && this.ride===this.chosen && this.round.mode===this.mode &&
      (!this.round.timed || this.round.limit===this.limit) && (!this.round.teams && !counted(this.mode) || this.round.field.bestOf===this.rounds) &&
      pack(this.round.rules)===pack(fit(this.rules,this.mode))
  }
  // One of several phones, while a game is on. Changing it takes a vote.
  private get locked(){return !!this.shared?.guest && !!this.round && !this.ended}
  private options(){
    const guest=!!this.shared?.guest,locked=this.locked,tab=tabOf(this.mode)
    this.recent[tab]=this.mode
    for(const b of this.all('tab')??[]){
      b.setAttribute('aria-pressed',String(b.dataset.tab===tab))
      ;(b as HTMLButtonElement).disabled=locked
    }
    for(const key of ['choice','mode','limit','series']){
      const value=key==='choice'?this.chosen:key==='mode'?this.mode:String(key==='series'?this.rounds:this.limit)
      for(const b of this.all(key)??[]){
        b.setAttribute('aria-pressed',String(b.dataset[key]===value))
        const button=b as HTMLButtonElement
        button.disabled=locked
        // Only the rides that fit, and none if there is no choice.
        if(key==='choice')b.hidden=!garage[this.mode].includes(b.dataset.choice as Ride) || garage[this.mode].length<2
        if(key==='series')b.textContent=(counted(this.mode)?'':Number(b.dataset.series)>1?'Best of ':'')+b.dataset.series+(counted(this.mode)?Number(b.dataset.series)>1?' rounds':' round':Number(b.dataset.series)>1?'':' round')
        if(key!=='mode' || b.dataset.tab)continue
        const mode=b.dataset.mode as Mode,best=this.suited(mode),other=best===(this.liked??this.ride)?undefined:best
        b.hidden=!tabs[tab].includes(mode)
        // With what one plays there, if it isn't the ride one has.
        const note=b.querySelector?.('.instead')
        if(note && note.getAttribute('data-ride')!==(other??'')){
          note.setAttribute('data-ride',other??'')
          note.innerHTML=other?'<svg viewBox="0 0 64 36">'+(this.panel.querySelector('[data-choice='+other+'] svg')?.innerHTML??'')+'</svg>'+names[other]:''
        }
      }
    }
    this.el('roundLimits').hidden=this.mode==='survival' || this.mode==='free' || this.mode==='gunGame' || this.mode==='siege' || counted(this.mode)
    this.show('series',teamMode(this.mode) || counted(this.mode))
    this.players()
    this.house(locked)
    this.text('trialLabel',this.shared?.room?'Time trial · Team':'Time trial')
    this.text('modeInfo',goals[this.mode])
    this.show('callVote',true)
    this.text('callLabel',this.shared?.room?'Let everyone vote':'Suggest a game')
    this.text('startRound',locked?'Back to game':this.sameGame()?'Resume':this.mode==='free'?'Play free roam':guest?'Start for everyone':this.shared?.room?'Ready up':this.round?'Start new round':'Start')
  }
  // The rules the host can choose, as far as they matter in this game.
  private house(locked:boolean){
    for(const b of this.all('size')??[]){
      b.setAttribute('aria-pressed',String(Number(b.dataset.size)===this.size))
      ;(b as HTMLButtonElement).disabled=!!this.shared?.guest
    }
    const rules=locked && this.round?this.round.rules:fit(this.rules,this.mode),bots=competitive(this.mode) && (locked?!!this.round?.arena.bots:this.crowd.length>0)
    this.show('levels',foes(this.mode) || bots)
    this.text('levelLabel',bots?'Bots':this.mode==='survival'?'Zombies':'Bugs')
    for(const b of this.all('level')??[]){
      const n=Number(b.dataset.level)
      b.setAttribute('aria-pressed',String(n===rules.level))
      b.hidden=n===match && !matches(this.mode)
      ;(b as HTMLButtonElement).disabled=locked
    }
    let any=false
    for(const b of this.all('rule')??[]){
      const k=b.dataset.rule as Rule
      b.setAttribute('aria-pressed',String(rules[k]))
      b.hidden=!applies(k,this.mode)
      any||=!b.hidden
      ;(b as HTMLButtonElement).disabled=locked
    }
    this.show('rules',any)
    this.show('sides',applies('teams',this.mode))
    for(const b of this.all('side')??[]){
      b.setAttribute('aria-pressed',String((b.dataset.side==='1')===rules.teams))
      ;(b as HTMLButtonElement).disabled=locked
    }
  }
  private start(retry:boolean){
    this.stop()
    saveSolo()
    this.show('resumePanel',false)
    this.select(this.chosen)
    if(this.mode==='free')return
    this.tidy()
    if(retry)this.restart()
    const r=this.pool??=new Round()
    this.round=r
    this.revision++
    r.seat=0
    r.rules=fit(this.rules,this.mode)
    r.start(this.mode,this.ride,this.limit,this.rounds)
    if(r.pvp && !this.shared?.guest){
      r.arena.practice=!this.shared?.room
      this.bots??=new Bots()
      this.bots.struck=p=>this.struck?.(p)
      this.bots.start(this.crowd,r.ride)
      r.arena.bots=this.bots.seats
      this.scene.add(this.bots.root)
    }
    if(this.shared?.room?.host)this.shared.prepare(true)
    this.scene.add(r.root)
    this.scene.userData?.warm?.([r.root,...(r.mode==='rally' || r.mode==='party'?r.rally.samples():r.mode==='survival'?r.horde.samples():[]),...(this.bots?[this.bots.root]:[])])
    this.el('resign').hidden=!!this.shared?.guest
    this.el('roundHud').hidden=false
    this.hud(r)
  }
  stop(){
    this.close()
    this.spentAt=-Infinity
    this.roaming=this.roamed=this.roamAt=0
    if(!this.shared?.guest)this.ballot.close()
    this.piece=-1
    this.offer=this.plop=undefined
    this.riding=false
    this.ended=this.hostPaused=false
    this.loaded=0
    if(this.shared?.room?.host){
      this.shared.revision=(this.shared.revision+1)&32767
      this.shared.prepare(false)
    }
    if(this.bots)this.scene.remove(this.bots.root)
    if(!this.round)return
    this.scene.remove(this.round.root)
    this.stalls.close()
    this.planning=false
    this.round.root.position.setScalar(0)
    this.round.root.rotation.set(0,0,0)
    this.round=undefined
    this.el('resign').hidden=this.el('roundHud').hidden=this.el('roundNotice').hidden=true
  }
  // The vote on what comes next: after a round, or when someone calls one.
  private ballot=new Ballot()
  private get playable(){return modes.flatMap((_,i)=>i?[i]:[])}
  // Someone else has picked a game. Fine, unless one is on.
  private proposed(d:ArrayLike<number>){
    // A bot for an empty seat, or one less.
    if(d.length===2){
      const i=d[0],on=!!d[1]
      if(i>0 && i<4 && this.round?.pvp && !this.shared!.others.some(p=>p.id===i) && !!(this.round.arena.bots&(1<<i))!==on){
        if(on)this.bench.delete(i);else this.bench.add(i)
        this.seat(i)
      }
      return
    }
    const mode=modes[d[0]],ride=rideNames[d[1]]
    if(d.length!==6 || this.round && !this.ended || !mode || mode==='free' || !garage[mode].includes(ride) || ![30,60,120,240].includes(d[2]) || ![1,3,5].includes(d[3]) || d[4]<0)return
    this.mode=mode
    this.chosen=ride
    this.limit=d[2]
    this.rounds=d[3]
    this.rules=unpack(d[4])
    this.benches.room=new Set([1,2,3].filter(i=>d[5]&(1<<i)))
    this.start(false)
  }
  private asked=-Infinity
  private askAll(){
    const now=performance.now()
    if(this.ballot.open || now-this.asked<3000)return
    this.asked=now
    this.ballot.deal(this.playable,this.round?modes.indexOf(this.round.mode):0,true)
    this.poll()
  }
  private poll(){
    if(this.openPopup)this.close()
    this.text('roundTitle','What’s next?')
    this.show('roundBest',false);this.show('roundSummary',false);this.show('ranks',false)
    this.booth()
    this.open('roundResult','switchRide','ballot0')
  }
  private booth(){
    const {ballot,shared}=this,me=shared?.slot??0,now=performance.now()/1000
    this.show('ballot',ballot.open)
    this.show('retryRound',!ballot.called || !ballot.open)
    this.text('changeLabel',ballot.called && ballot.open?'Not now':'Game menu')
    if(!ballot.open)return
    const voters=this.voters,n=voters.filter(i=>ballot.votes[i]).length,room=voters.length>1
    this.text('ballotTitle',room?'Vote for the next game':'Play next')
    for(let i=0;i<4;i++){
      const m=ballot.options[i],any=m===surprise
      this.text('ballot'+i+'Name',any?'Surprise':titles[modes[m]])
      this.text('ballot'+i+'Votes','●'.repeat(ballot.tally(i)))
      const icon=any?'M8 9a4 4 0 1 1 5.5 3.7Q12 13.4 12 15.5M12 19.5h.1':[...this.all('mode')].find(b=>b.dataset.mode===modes[m])?.querySelector?.('svg path')?.getAttribute('d')??''
      if(this.icons.get('ballot'+i)!==icon){this.icons.set('ballot'+i,icon);this.el('ballot'+i+'Icon').setAttribute('d',icon)}
      this.el('ballot'+i).setAttribute('aria-pressed',String(ballot.votes[me]===i+1))
    }
    this.text('ballotInfo',room && ballot.until!==undefined?n+' of '+voters.length+' voted · '+Math.max(0,Math.ceil(ballot.until-now))+' s':'')
  }
  // Whoever left or can't play for a while gets a bot to stand in, with the
  // same points and team, until somebody sits down there again.
  private absent=[0,0,0,0]
  private stood:({position:Vector3,yaw:number}|undefined)[]=[]
  private fill(){
    const r=this.round,s=this.shared,now=performance.now()
    if(!s?.room?.host || !r?.pvp || this.ended || s.phase || !this.bots)return
    for(const i of [1,2,3]){
      const p=s.party.find(p=>p.id===i),here=!!p,bot=!!(this.bots.seats&(1<<i))
      if(p)this.stood[i]={position:p.position.clone(),yaw:p.yaw}
      if(here && bot)this.bots.remove(i)
      if(here || bot || !(r.arena.joined&(1<<i)))this.absent[i]=0
      else if(!this.absent[i])this.absent[i]=now
      else if(now-this.absent[i]>2500){this.bench.add(i);this.bots.add(i,r.ride,this.stood[i]);this.absent[i]=0}
    }
    r.arena.bots=this.bots.seats
  }
  private get voters(){return [this.shared?.slot??0,...(this.shared?.room?this.shared.others.filter(p=>!p.away).map(p=>p.id):[])]}
  private nextCount=0
  // This guest doesn't care for the vote that is on.
  private passed=false
  // Runs all the time, also while the menus are open.
  private count(){
    if(this.round)this.round.arena.faces=this.shared?.faces ?? [0,1,2,3]
    this.fill()
    const {ballot,shared}=this
    if(!ballot.open)return
    const now=performance.now()/1000
    if(!this.openPopup || this.popup!==this.el('roundResult')){
      // The host went on with something else.
      if(!shared?.guest)ballot.close()
      return
    }
    if(!shared?.guest){
      const next=ballot.update(now,this.voters)
      if(next!==undefined){
        this.mode=modes[next]
        this.suit()
        this.start(false)
        return
      }
    }
    if(now>=this.nextCount){this.nextCount=now+.2;this.booth()}
  }
  // What a guest hears from the host.
  private polled(d:ArrayLike<number>){
    const {ballot}=this,shared=this.shared!,own=ballot.votes[shared.slot],before=ballot.wins.join()
    const fresh=ballot.read(d,performance.now()/1000,modes.length)
    const mine=ballot.votes[shared.slot]
    shared.heard(mine-1)
    // Not counted yet, but it will be.
    if(!fresh && ballot.open && own && !mine)ballot.votes[shared.slot]=own
    if(!ballot.open)this.passed=false
    if(ballot.open && ballot.called && !this.passed && !(this.popup===this.el('roundResult')))this.poll()
    else if(!ballot.open && this.popup===this.el('roundResult') && !this.ended)this.close()
    if(this.popup===this.el('roundResult')){this.booth();if(this.round && this.ended && before!==ballot.wins.join())this.ranks(this.round)}
  }
  private sums(r:Round){const [a,b]=[0,1].map(t=>r.mode==='paint'?area(r.tally(t)):String(r.tally(t)));return 'Blue '+a+' – '+b+' Red'}
  private winner(r:Round){
    // Alone there is no one to beat.
    if(!(r.arena.joined&(r.arena.joined-1)))return r.arena.scores[0]+(r.arena.scores[0]===1?' point':' points')+(r.mode==='party'?' of '+5*r.party.total:r.mode==='brawl'?' of '+5*r.brawl.total:'')
    if(r.sided){const [a,b]=[r.tally(0),r.tally(1)];return a===b?'It’s a draw':teamNames[Number(b>a)]+' wins'}
    const top=Math.max(...r.arena.scores),ids=[0,1,2,3].filter(i=>(r.arena.joined&(1<<i)) && r.arena.scores[i]===top)
    if(ids.length!==1)return 'It’s a draw'
    return r.arena.name(ids[0])+(r.arena.practice && !ids[0]?' win':' wins')
  }
  private finish(resigned:boolean){
    const r=this.round!
    saveSolo()
    this.close()
    this.ended=true
    if(this.shared?.room?.host)this.shared.prepare(false)
    this.text('retryLabel',this.shared?.guest?'Leave room':'Retry')
    if(!this.shared?.guest){
      // Who has won how often tonight.
      if(r.pvp && !resigned){
        const all=[0,1,2,3].filter(i=>r.arena.joined&(1<<i)),of=(i:number)=>r.teams?r.field.wins[r.arena.team(i)]:r.sided?r.tally(r.arena.team(i)):r.arena.scores[i],top=Math.max(...all.map(of))
        const first=all.filter(i=>of(i)===top)
        if(all.length>1 && (r.sided || r.teams?first.length<all.length:first.length===1))for(const i of first)this.ballot.wins[i]++
      }
      this.ballot.deal(this.playable,modes.indexOf(r.mode))
    }
    this.booth()
    this.chosen=r.ride
    this.mode=r.mode
    this.limit=r.limit
    this.text('roundTitle',resigned?'Round resigned':r.teams?teamNames[r.field.winner]+' wins':
      r.mode==='siege'?r.siege.won?'It held for '+r.siege.wave+' waves':'The crystal broke':
      r.pvp && r.mode!=='gunGame' && !resigned?this.winner(r):
      r.mode==='gunGame'?r.arena.name(r.arena.scores.indexOf(16))+(r.arena.practice && r.arena.scores[0]===16?' win':' wins'):r.timed?'Time’s up':r.armed?'Overrun':'Wrecked')
    const score=r.points+(r.points===1?' point':' points')
    const alone=!r.pvp && !this.shared?.room,value=r.mode==='siege'?r.siege.wave*1e4+Math.min(9999,r.siege.kills):r.mode==='survival'?r.horde.wave*1e5+Math.min(99999,r.points):r.points
    const best=alone && !resigned && value>0?record([r.mode==='survival'?'horde':r.mode,r.ride,r.timed?r.limit:0,...foes(r.mode) && r.rules.level!==medium?[levels[r.rules.level]]:[],...r.rules.charge?['charge'+r.rules.charge]:[]].join(),value):undefined
    this.show('roundBest',!!best && (best.fresh || best.old>0))
    if(best)this.text('roundBest',best.fresh?best.old?'New best':'First result':'Best · '+(r.mode==='siege'?best.old<1e4?'wave '+Math.floor(best.old/100):'wave '+Math.floor(best.old/1e4)+', '+best.old%1e4+' bugs':r.mode==='survival'?'wave '+Math.floor(best.old/1e5)+', '+best.old%1e5+' points':best.old))
    this.el('roundBest').classList.toggle('fresh',!!best?.fresh)
    this.sound?.play(r.mode==='siege'?r.siege.won?'goal':'over':r.finished && r.timed && !r.teams?'goal':'over')
    this.text('roundSummary',r.teams?'Blue '+r.field.wins[0]+' – '+r.field.wins[1]+' Red · Best of '+r.field.bestOf:r.sided?this.sums(r):r.pvp?'':r.mode==='siege'?'Wave '+r.siege.wave+' · '+r.siege.kills+' bugs':r.timed?score+' in '+clock(Math.floor(r.elapsed)):
      'Wave '+r.horde.wave+' · '+score+' in '+clock(Math.floor(r.elapsed)))
    if(foes(r.mode) && r.rules.level!==medium)this.text('roundSummary',this.el('roundSummary').textContent+' · '+(r.rules.level<medium?'Easy':'Hard'))
    this.ranks(r)
    this.open('roundResult','switchRide','retryRound')
  }
  // Who still has to choose a reward.
  private thinking(r:Round){
    const left=[0,1,2,3].filter(i=>r.arena.joined&(1<<i) && !(r.horde.chosen&(1<<i)))
    return this.shared?.room && left.length?left.map(i=>r.arena.name(i)).join(', ')+(left.length>1?' choose · ':' chooses · '):''
  }
  // One line for each player, the best first.
  private ranks(r:Round){
    const all=[0,1,2,3].filter(i=>r.arena.joined&(1<<i)).sort((a,b)=>r.arena.scores[b]-r.arena.scores[a])
    const on=all.length>1 && (r.pvp || r.mode==='survival'),me=this.shared?.slot??0
    this.show('ranks',on)
    this.show('roundSummary',!(on && r.pvp) || r.sided || r.teams)
    if(!on)return
    for(let i=0;i<4;i++){
      const id=all[i],row=this.el('rank'+i)
      this.show('rank'+i,id!==undefined)
      if(id===undefined)continue
      const n=r.arena.scores[id]
      this.text('rank'+i+'Name',r.arena.name(id)+(id===me && !r.arena.practice?' · You':'')+(r.sided || r.teams?' · '+teamNames[r.arena.team(id)]:'')+(this.ballot.wins[id]?'  '+(this.ballot.wins[id]>3?'★×'+this.ballot.wins[id]:'★'.repeat(this.ballot.wins[id])):''))
      this.text('rank'+i+'Score',r.mode==='paint'?area(n):n+(r.mode==='survival'?' down':''))
      row.classList.toggle('mine',id===me)
      row.style?.setProperty('--tint','#'+r.color(id).toString(16).padStart(6,'0'))
    }
  }
  // The two hands, each with a button that never moves. The first one shoots,
  // or does what else there is to do right now.
  get first():Hand|undefined{
    const r=this.round,id=this.shared?.slot??0
    if(this.openPopup)return
    // Nothing to shoot at in free roam, so there it builds.
    if(!r)return this.legs && this.sandy?this.piecing??{label:'Place',action:'trap',off:true}:undefined
    const now=r.elapsed,wait=r.arsenal.ready[id]-now
    if(r.mode==='siege'){
      const o=this.offer
      return this.planning?{label:'Place',action:'trap',off:!o || o.kind==='full' || o.kind==='blocked' || o.cost>r.siege.money}:undefined
    }
    if(r.mode==='brawl')return r.brawl.live && r.brawl.ghost(id)?{label:'Bomb',action:'trap',wait,of:3}:undefined
    if(r.mode==='royale')return r.royale.ghost(id) && r.royale.live?{label:'Bomb',action:'trap',wait,of:7}:undefined
    if(r.mode==='paint' && this.legs)return {label:'Splash',action:'grenade',wait,of:6*pace(r.rules)}
    if(r.mode==='party')return r.party.haunts(id)?{label:'Shake',action:'trap',wait,of:4}:undefined
    if(r.mode==='rally' && r.rally.stage==='build' && !r.rally.done(id))return {label:'Place',action:'trap',off:!this.plop?.ok}
  }
  private get legs(){return this.ride==='robot' || this.ride==='tank'}
  // What a ride on legs or tracks always has with it: a rope, a shield or traps.
  private spentAt=-Infinity
  // What only this kind of ride can do charges on this phone's clock, from when
  // it is over.
  // What counts right now: those of the game, else one's own.
  private get timing(){return this.round?.rules??this.rules}
  private get recharge(){return charges[this.timing.charge]}
  // How long the helicopter takes to come back.
  get awaits(){return lifts[this.timing.lift]}
  spend(lasts=0){this.spentAt=performance.now()/1000+lasts}
  get charged(){return performance.now()/1000>=this.spentAt+this.recharge}
  private get ability():Hand|undefined{
    const label=({robot:'Rope',tank:'Shield',crawler:'Slam',bike:'Ghost',train:'Turn around'})[this.ride],robot=this.ride==='robot'
    if(this.openPopup || this.round?.football || robot && !this.roped)return
    if(robot && this.cord?.active)return {label:'Let go',own:true}
    return {label,own:true,off:robot && this.cord!.cooldown>0,wait:this.spentAt+this.recharge-performance.now()/1000,of:this.recharge}
  }
  get line():Hand|undefined{
    return this.legs?this.ability:undefined
  }
  // The place and the way for a train that turns around.
  tail(){
    const r=this.round,f=this.shared?.guest?this.shared.transform:undefined
    const t=r?.railway.tail(this.shared?.slot??0)
    if(t && f){t.position.copy(project(inverse(f),t.position) as Vector3);t.yaw-=f.yaw}
    return t
  }
  // Alone in free roam: pieces to build with, one after the other.
  private get piecing():Hand|undefined{
    if(!this.sandy)return
    const kind=parts[this.piece],hold=this.legs?undefined:()=>this.other(),own=this.legs?undefined:this.ability
    return kind?{label:kind.name,icon:kind.icon,action:'trap',off:!this.builder.plan?.ok,hold}:own && {...own,hold}
  }
  // The second one holds a tool. In a fight they lie around, and driving over
  // one takes it. hold is for a finger that stays on the button.
  get second():Hand|undefined{
    const r=this.round,id=this.shared?.slot??0
    if(this.openPopup)return
    const own=this.legs?undefined:this.ability
    if(!r)return this.legs?this.sandy?{label:'Build',tap:()=>this.other()}:undefined:this.piecing??own
    const slower=pace(r.rules),now=r.elapsed,wait=r.arsenal.ready[id]-now,tool=r.arsenal.piece[id]
    if(r.mode==='survival')return own && tool!==trapTool?own:tool===bombTool && r.armed?{label:'Grenade',action:'grenade',wait:r.gear.grenadeAt-now,of:4*r.gear.haste*slower}:{label:'Trap',action:'trap',wait:r.gear.trapAt-now,of:6*r.gear.haste*slower}
    if(r.equipped){
      if(own && tool>rampTool)return own
      const k=tool===missileTool?1:tool===rampTool?2:0
      return {label:['Turret','Missile','Ramp'][k],action:'grenade',wait,of:[26,14,7][k]*slower}
    }
    if(r.mode==='royale'){
      const y=r.royale,on=y.fights(id) && !y.has(y.gliding,id),wall=()=>this.hand('trap')
      if(!on)return
      return y.other(id)>=0 || y.gun(id)!==knife?{label:'Swap',action:'grenade',hold:wall}:{label:'Wall',action:'trap',wait,of:9*slower}
    }
    if(r.mode==='siege'){
      if(this.planning){
        const k=r.siege.pick[id]
        return {label:towerKinds[k].name,action:'grenade',hold:()=>{this.planning=false}}
      }
      const o=this.offer,early=r.siege.nextAt>0?()=>this.hand('pass'):undefined
      if(!o)return {label:'Build',action:'trap',hold:early}
      return {label:o.kind==='upgrade'?'Upgrade':o.kind==='charge'?'Power up':o.kind==='repair'?'Repair':o.kind==='full'?'Top level':'Build',action:'trap',
        off:o.kind==='full' || o.kind==='blocked' || o.cost>r.siege.money,strong:o.kind!=='full' && o.kind!=='blocked',hold:early}
    }
    if(r.mode==='brawl'){
      const y=r.brawl
      if(!y.live || !y.fights(id))return
      if(y.holder[id]>=0)return {label:'Wriggle',action:'trap',strong:true}
      return y.carries(id)>=0?{label:'Throw',action:'trap',strong:true}:{label:'Grab',action:'trap',wait:y.ready(id,now),of:1}
    }
    if(r.mode==='rally'){
      const kind=obstacles[r.rally.cards[r.rally.picks[id]]]
      return this.laying?{label:kind?.name??'Turn',icon:kind?.icon,action:'grenade',hold:()=>{this.turning=true;this.hand('grenade');this.turning=false}}:undefined
    }
    if(r.football)return {label:'Pass',action:'pass'}
    if(r.mode==='paint' && !this.legs)return {label:'Splash',action:'grenade',wait,of:6*pace(r.rules)}
    return own
  }
  private cord?:Rope
  private hand(a:Action){this.sound?.play('tick');this.handy?.(a)}
  // Runs an action with the ride where it is.
  handy?:(a:Action)=>void
  // Somebody else came down hard.
  struck?:(p:Vector3)=>void
  private icons=new Map<string,string>()
  private button(id:string,h:Hand|undefined){
    const b=this.el(id) as HTMLButtonElement
    this.show(id,!!h)
    if(!h)return
    const {label,wait=0,of=1,off,strong}=h,face=h.icon??toolIcons[label]??sights,load=Math.round(20*Math.min(1,Math.max(0,wait/of)))*5+'%'
    this.text(id+'Label',label)
    if(this.icons.get(id)!==face){this.icons.set(id,face);b.querySelector?.('path')?.setAttribute('d',face)}
    if(b.dataset && b.dataset.wait!==load){b.dataset.wait=load;b.style?.setProperty('--wait',load)}
    // Short waits are over before one has read them. The gun of a tank counts in
    // milliseconds.
    this.tell(b,of<1000 && of>2 && wait>0?Math.ceil(wait):0)
    // A disabled button would lose the finger that waits on it for more.
    b.classList.toggle('empty',!!off)
    b.classList.toggle('strong',!!strong)
  }
  // Seconds to go, on the button itself.
  private tell(b:HTMLElement,seconds:number){
    const left=seconds>0 && this.tastes?.on('timers')?String(seconds):''
    if(b.dataset && b.dataset.left!==left)b.dataset.left=left
  }
  // A game that this phone hasn't seen before: the question mark glows once.
  private met?:string[]
  private newTo(mode:string){
    this.met??=recall('xr-games')
    const fresh=mode!=='free' && !this.met.includes(mode)
    this.el('driveStatus').classList?.toggle('fresh',fresh)
    if(!fresh)return
    this.met.push(mode)
    try{localStorage.setItem('xr-games',JSON.stringify(this.met))}catch{/* Then it glows again next time. */}
  }
  hands(rope:Rope,energy=1){
    this.count()
    this.cord=rope
    const r=this.round,id=this.shared?.slot??0
    const aim=String(this.aiming && !(r?.mode==='siege' && !this.planning && this.ride!=='tank') && !this.openPopup)
    if(this.panel.dataset.aim!==aim)this.panel.dataset.aim=aim
    const game=r?.mode??'free',boost=this.el('boost'),spent=game==='tron' || game==='train'?Math.round((1-energy)*50)*2+'%':'0%'
    if(this.panel.dataset.game!==game){
      this.panel.dataset.game=game
      this.newTo(game)
      this.panel.querySelector('[data-drive=jump]')?.setAttribute?.('aria-label',game==='train'?'Horn':'Jump')
    }
    if(boost.dataset && boost.dataset.wait!==spent){boost.dataset.wait=spent;boost.style?.setProperty('--wait',spent)}
    // People come and go while the menu is open.
    if(this.openPopup && performance.now()>this.nextList){this.nextList=performance.now()+500;this.players()}
    this.button('second',this.second)
    this.button('rope',this.legs?this.line:undefined)
    const {first}=this,fists=r?.mode==='brawl' && !first
    this.show('boost',!r?.armed && !r?.football && !fists && !first || this.ride==='tank')
    let ammo=''
    if(first)this.button('shoot',first)
    else if(r?.football || fists)this.button('shoot',{label:fists?'Punch':'Kick'})
    else if(r?.armed){
      const tank=r.ride==='tank',free=r.pvp && r.mode!=='royale' || r.mode==='siege' || tank
      const left=r.mode==='royale'?r.royale.fights(id)?r.royale.ammo(id):0:r.ammoFor(id)
      this.button('shoot',{label:this.riding || tank?'Fire':this.localGun===knife?'Strike':'Shoot',off:!left && !this.riding,wait:tank?Math.max(0,this.loaded-performance.now()):0,of:1000*guns[cannon].cooldown})
      // Only where it can run out.
      if(!this.riding && left && (!free || r.special[id].ammo) && this.localGun!==knife)ammo=String(left)
    }else this.button('shoot',undefined)
    this.text('gunName',ammo)
  }
  private get laying(){const r=this.round;return r?.mode==='rally' && r.rally.stage==='build' && !r.rally.done(this.shared?.slot??0) && !this.frozen}
  private turning=false
  // The next obstacle that nobody has taken.
  private next(){
    const {cards,taken,picks}=this.round!.rally,mine=picks[this.shared?.slot??0]
    for(let n=1;n<=cards.length;n++){const i=(mine+n)%cards.length;if(!(taken&(1<<i))){this.pick(i);return}}
  }
  // One of the things on offer. The host decides.
  pick(i:number){
    const r=this.round
    if(!r || this.frozen)return
    const act=`pick${i as 0}` as Action
    if(this.shared?.guest)this.shared.requestShot(act)
    else r.act(act,r.root.position,0)
    this.sound?.play('tick')
  }
  private stalls=new Stalls()
  // Which way the phone looks.
  heading=0
  // What there is to choose from stands around the ride.
  private offerings(r:Round,ride:Vector3,look:number,map:World,cell:number){
    const id=this.shared?.slot??0,{stalls}=this,h=r.mode==='survival' && r.horde.calm && !(r.horde.chosen&(1<<id))?r.horde:undefined,vote=r.mode==='party' && r.party.stage==='vote'?r.party:undefined
    if(!h && !vote || this.halted || this.openPopup || this.lift!=='idle'){if(stalls.open)stalls.close();return}
    if(!stalls.root.parent)this.scene.add(stalls.root)
    const offers=h?h.cards.map(c=>wares[c]):vote!.options.map((o,i)=>o===chance?{name:'Surprise',icon:'M8 9a4 4 0 1 1 5.5 3.7Q12 13.4 12 15.5M12 19.5h.1',color:0xffffff,votes:vote!.tally(i)}:{...games[o],info:'',votes:vote!.tally(i)})
    const got=stalls.update(r.mode+(h?h.wave:vote!.no),offers,vote?vote.votes[id]-1:-1,ride,look,new Site(map,cell),performance.now()/1000)
    if(got>=0)this.pick(got)
  }
  private drop(r:Round,id:number){
    const y=r.royale,now=r.elapsed,wait=Math.ceil(y.closes-now),place=['','1st','2nd','3rd','4th'][y.places[id]]
    if(y.stage==='setup')return 'Getting the plane ready'
    if(y.stage==='result')return place?'You came '+place:''
    if(!y.live)return ''
    if(!y.has(y.playing,id))return 'You join in the next round'
    if(y.ghost(id))return 'You’re out. Aim and drop bombs · '+y.left+' left'
    if(y.has(y.aboard,id))return 'Tap Jump when you like the spot'
    if(y.has(y.gliding,id))return 'Steer to where the loot is'
    const p=this.spot,away=p?y.outside(p,y.zone(now)):-1,next=p?y.outside(p,y.to):-1
    if(away>0)return 'Outside! '+Math.round(away*100)+' cm to the circle'
    // The countdown and the way there show in the room. Only what is urgent
    // needs words.
    if(next>0 && wait<6 && now<y.closed)return wait>0?'Get to the next circle · '+wait+' s':'The circle is closing · '+Math.round(next*100)+' cm to go'
    return y.gun(id)===5 && y.other(id)<0?'Find a gun':''
  }
  // Where this player is, in the frame of the round.
  private spot?:Vector3
  private program(r:Round,id:number){
    const y=r.party,left=Math.max(0,Math.ceil(y.until-r.elapsed)),game=games[y.game],place=['','1st','2nd','3rd','4th'][y.places[id]]
    if(y.stage==='vote'){
      const mine=y.options[y.votes[id]-1]
      return mine===undefined?'Vote for the next game':mine===chance?'A surprise it is':games[mine].info
    }
    if(y.stage==='setup')return game.name+' · Getting ready'
    if(y.stage==='ready')return game.name+' · '+game.goal
    if(y.stage==='play'){
      if(!(y.playing&(1<<id)))return 'You join in the next game'
      if(y.game===dash)return this.stage(r,id)
      if(y.haunts(id))return 'You’re out. Aim at a tile and shake it'
      if(y.out&(1<<id))return 'You came '+place+' · '+y.left+' left'
      if(y.game===freeze && y.signal(r.elapsed)===red)return 'Freeze!'
      if(y.golden)return y.found[id]+' gold · '+left+' s'
      if(y.game===spots)return y.lit(r.elapsed)?'Get on a spot!':(y.lives[id]<2?'One try left':'Stay ready')+(y.left>1?' · '+y.left+' left':'')
      if(y.game===potato)return y.holder===id?'You have it! Tag someone':r.arena.name(y.holder)+' has it. Keep away'
      if(y.game===club && y.lives[id]<2)return 'One try left'+(y.left>1?' · '+y.left+' left':'')
      return game.goal+(y.left>1?' · '+y.left+' left':'')
    }
    // Nobody to come first against.
    if(y.stage==='result' && !(y.playing&(y.playing-1)))return y.game===dash?place?'You made it in '+r.rally.time.toFixed(1)+' s':'Not this time':y.earned?'+'+y.earned+(y.earned===1?' point':' points'):'Try to last longer'
    return y.stage==='result'?place?'You came '+place:'':''
  }
  private bout(r:Round,id:number){
    const y=r.brawl,{name,info}=y.arena,place=['','1st','2nd','3rd','4th'][y.places[id]]
    if(y.stage==='ready')return name+' · '+info
    if(y.stage==='play'){
      if(!y.has(id))return 'You join in the next round'
      if(!y.fights(id))return y.used&(1<<id)?'You’re out. Aim and drop bombs · '+y.left+' left':'Hit someone with a bomb to get back in'
      return y.holder[id]>=0?'Wriggle! Tap Jump, quick':y.carries(id)>=0?'Turn to the edge and throw':''
    }
    if(y.stage!=='result')return ''
    return y.playing&(y.playing-1)?place?'You came '+place:'':y.earned?'+'+y.earned+(y.earned===1?' point':' points'):'Try to last longer'
  }
  private stage(r:Round,id:number){
    const y=r.rally,left=Math.max(0,Math.ceil(y.until-r.elapsed)),place=['','1st','2nd','3rd','4th'][y.places[id]]
    if(y.stage==='build'){
      const waiting=[0,1,2,3].filter(i=>(r.arena.joined&(1<<i)) && !y.done(i)).length
      if(y.done(id))return 'Waiting for '+waiting+(waiting===1?' player':' players')+' · '+left+' s'
      const kind=obstacles[y.cards[y.picks[id]]]
      return this.plop?.why || (kind?kind.name+' · '+kind.info:'Pick an obstacle')
    }
    if(y.stage==='ready')return 'Get ready · '+left
    if(y.stage==='race')return y.places[id]?'You finished '+place+' · '+left+' s left':y.places.some(Boolean)?'Hurry! '+left+' s left':y.racing&(1<<id)?y.goal(id)===y.via?'Through the blue gate first':'Now to the finish':'You join in the next race'
    return y.stage==='result'?y.places.some(Boolean)?place?'You finished '+place:'Not this time':'Nobody made it':''
  }
  private place(r:Round,id:number){
    const n=1+r.arena.scores.filter((s,i)=>i!==id && (r.arena.joined&(1<<i)) && s>r.arena.scores[id]).length
    return ['1st','2nd','3rd','4th'][n-1]
  }
  private cramped=0
  // A game that finds no room at this size takes the next smaller one.
  private squeeze(r:Round,dt:number){
    this.cramped=r.started || this.size===1 || this.halted?0:this.cramped+dt
    if(this.cramped<6)return
    this.cramped=0
    this.resize(this.size-1,false)
  }
  private hud(r:Round){
    const trial=r.timed,siege=r.mode==='siege'
    const seconds=trial?Math.max(0,Math.ceil(r.limit+r.field.began-r.elapsed)):Math.floor(r.elapsed)
    this.text('roundClock',siege?r.siege.nextAt>0?clock(Math.max(0,Math.ceil(r.siege.nextAt-r.elapsed))):Math.max(1,r.siege.wave)+(r.siege.won?'':'/'+waves):r.mode==='survival'?r.horde.calm?clock(Math.max(0,Math.ceil(r.horde.until-r.elapsed))):String(Math.max(1,r.horde.wave)):
      r.mode==='royale'?r.royale.no+'/'+r.royale.total:r.mode==='brawl'?r.brawl.no+'/'+r.brawl.total:r.mode==='party'?r.party.no+'/'+r.party.total+(r.party.stage==='play' || r.party.stage==='vote'?' · '+clock(Math.max(0,Math.ceil(r.party.until-r.elapsed))):''):
      r.mode==='rally'?r.rally.heat+'/'+r.rally.heats+(r.rally.stage==='build' || r.rally.stage==='race'?' · '+clock(Math.max(0,Math.ceil(r.rally.until-r.elapsed))):''):clock(seconds))
    const id=this.shared?.slot??0
    const team=r.arena.team(id)
    // A dot in one's own color and a number say it all.
    this.text('roundScore',r.teams?r.field.score[team]+' – '+r.field.score[1-team]:r.sided?r.mode==='paint'?area(r.tally(team)).slice(0,-3)+' – '+area(r.tally(1-team)).slice(0,-3):r.tally(team)+' – '+r.tally(1-team):
      siege?String(r.siege.money):r.mode==='survival' && !r.horde.calm && r.horde.boss<0?String(r.horde.left):r.mode==='paint'?area(r.arena.scores[id]):r.mode==='gunGame'?r.arena.scores[id]+'/16':r.pvp?String(r.arena.scores[id]):String(r.points))
    const stage=r.mode==='royale'?r.royale:r.mode==='brawl'?r.brawl:r.mode==='party'?r.party:undefined,some=!!stage && (stage.stage==='play' || stage.stage==='plane')
    this.show('alive',some)
    if(some){const dots=this.el('alive').children;for(let i=0;dots && i<4;i++){
      const o=dots[i] as HTMLElement,on=!!(stage!.playing&(1<<i))
      if(!o)break
      if(o.hidden===on)o.hidden=!on
      o.classList.toggle('gone',!!(stage!.out&(1<<i)))
      o.style.setProperty('--c','#'+r.color(i).toString(16).padStart(6,'0'))
    }}
    const hud=this.el('roundHud')
    const unit=siege?'bricks':r.mode==='survival'?'foes':''
    if(hud.dataset && hud.dataset.unit!==unit)hud.dataset.unit=unit
    hud.style?.setProperty('--team','#'+r.color(id).toString(16).padStart(6,'0'))
    hud.classList.toggle('urgent',trial && seconds<=10)
    hud.classList.toggle('double',r.frenzy)
    hud.classList.toggle('hurt',r.hurt || this.down || siege && r.siege.lives<=health*.25)
    const notice=this.hostPaused?'Paused':this.down?'Knocked down':this.shared?.blind?'Out of sight · Point at the room again':this.rescueNote || (this.out?'Back to your base':'') || r.message || (r.teams?
      r.field.hint(team,r.football,r.elapsed,r.limit):r.mode==='gunGame'?(this.localGun===5?'Finish with the knife':''):
      siege?this.offer?.why && !(this.offer.why.startsWith('Aim') && !r.siege.nextAt) && this.offer.why!=='Aim at the top of something' && this.offer.why!=='Too close to the crystal'?this.offer.why:r.siege.nextAt?'Next wave in '+Math.max(0,Math.ceil(r.siege.nextAt-r.elapsed))+' s':r.siege.left+(r.siege.left===1?' bug left':' bugs left'):
      r.mode==='survival'?!r.started?'':r.horde.calm?(r.horde.chosen&(1<<id)?this.thinking(r) || 'Next wave in ':'Choose a reward · ')+Math.max(0,Math.ceil(r.horde.until-r.elapsed))+' s':'':
      r.mode==='rally'?this.stage(r,id):r.mode==='party'?this.program(r,id):r.mode==='brawl'?this.bout(r,id):r.mode==='royale'?this.drop(r,id):
      r.mode==='train'?r.railway.cars[id]?r.railway.cars[id]+(r.railway.cars[id]===1?' wagon':' wagons')+' · A station pays '+worth(r.railway.cars[id],r.railway.gold[id]):'Couple some wagons':
      r.mode==='tron'?r.elapsed<1.5?'Get ready':'':r.mode==='tanks'?'':
      r.mode==='hill'?r.hill.placed?r.hill.inside&(1<<id)?'':'Get into the castle':'The castle moves':
      r.mode==='stunt'?r.stunts.combo[id]>1?'Combo ×'+r.stunts.combo[id]:'':'')
    this.show('roundNotice',!!notice)
    this.text('roundNotice',notice)
  }
  // The parts of the round that lie on the floor of the scan.
  scenery(map:World,cell:number,dt:number,me:{position:Vector3,yaw:number,motion:Motion}|undefined){
    const r=this.round
    if(!r || !['tron','paint','brawl','train','rally','party','royale','hill'].includes(r.mode) && !offers[r.mode])return
    const guest=this.shared?.guest?this.shared.transform:undefined
    if(guest && !this.halted){
      const all=this.shared!.party.map(p=>({...p}) as {id:number,position:Vector3,yaw?:number,motion?:Motion})
      if(me)all.push({id:this.shared!.slot,position:me.position.clone().copy(project(guest,me.position) as Vector3),yaw:me.yaw+guest.yaw,motion:me.motion})
      r.trace(all)
    }
    const mine=this.shared?.slot??0,here=me && (guest?project(guest,me.position) as Vector3:me.position)
    this.spot=here
    r.scenery(map,cell,guest?inverse(guest):undefined,id=>id===mine?here:this.where(id))
  }
  frame(time:number,player:Vector3,base:Vector3,map:World,cell:number,motion:Motion){
    const r=this.round
    if(!r)return
    this.keep(time)
    this.riding=r.armed && !!r.arsenal.mounted(this.shared?.transform?player.clone().copy(project(this.shared.transform,player) as Vector3):player)
    this.offerings(r,player,this.heading,map,cell)
    if(r.mode==='siege'){
      const guest=this.shared?.guest?this.shared.transform:undefined,aim=motion.aim
      const spot=aim && guest?aim.clone().copy(project(guest,aim) as Vector3):aim
      this.offer=r.siege.present(this.shared?.slot??0,this.down || this.frozen?undefined:spot,map,cell,r.elapsed,guest?inverse(guest):undefined,this.planning)
    }else this.planning=false
    if(r.mode==='rally'){
      const guest=this.shared?.guest?this.shared.transform:undefined,aim=motion.aim
      // Guests check the piece against their own scan.
      this.plop=r.rally.preview(this.shared?.slot??0,this.frozen?undefined:aim && guest?aim.clone().copy(project(guest,aim) as Vector3):aim,new Site(map,cell,guest && inverse(guest)),r.elapsed)
    }
    if(r.mode==='party'){
      const guest=this.shared?.guest?this.shared.transform:undefined,aim=motion.aim
      r.party.aimed=aim && r.party.haunts(this.shared?.slot??0)?r.party.under(guest?project(guest,aim):aim):-1
    }
    if(!this.shared?.guest){
      const dt=Math.min(.06,Math.max(0,(time-this.last)/1000))
      this.last=time
      // The game stays where people are, wherever one's own ride ended up.
      // A spot inside furniture that wasn't scanned before is no place to
      // start a search from.
      if(map instanceof Ground && map.reach){
        base=map.reach.snap(base)
        if(map.reach.size>.5 && !surface(map,cell,base.x,base.y,base.z,.15,.3))base=map.reach.heart
      }
      const party=this.shared?.room?this.shared.party.filter(p=>p.ride===r.ride):[]
      if(r.arena.bots && this.bots)party.push(...this.bots.update(dt,r,player,base,map,cell))
      r.update(time,player,base,map,cell,motion,party)
      this.squeeze(r,dt)
      r.strings(0,id=>party.find(p=>p.id===id)?.position)
      this.hud(r)
      if(r.finished){this.finish(false);return}
    }
  }
}
