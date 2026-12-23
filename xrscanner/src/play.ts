import {colors} from './avatar.ts'
import {Group,Vector3,type Scene} from 'three'
import {Ground,type World} from './ground.ts'
import {rideNames,type Ride} from './chassis.ts'
import {Round,competitive,garage,header,modes,surface,teamMode,validRound,type Kept,type Mode} from './round.ts'
import {teamColors,teamNames} from './field.ts'
import type {Action} from './gear.ts'
import {inverse,project} from './alignment.ts'
import {cannon,guns} from './pieces.ts'
import type {Motion} from './derby.ts'
import {call,Multiplayer} from './multiplayer.ts'
import {Bots} from './bots.ts'
import type {Rescue} from './rescue.ts'
import {savedSolo,saveRoom,saveSolo,type Saved,type Solo} from './room.ts'
import {Arsenal} from './arsenal.ts'
import {health,waves,type Offer} from './siege.ts'
import {towerKinds} from './toys.ts'
import {obstacles} from './obstacles.ts'
import {hurry} from './arena.ts'
import {boons,offers,power,speed} from './boons.ts'
import {applies,fit,foes,levels,load,match,matches,medium,pack,save,unpack,type Rule,type Rules} from './rules.ts'
import type {Load,Vitals} from './status.ts'
import {wares} from './horde.ts'
import {chance,club,dash,freeze,games,gold,potato,red,spots,storey} from './party.ts'
import {Site} from './site.ts'
import {Brawl} from './brawl.ts'
import {Ballot,surprise} from './ballot.ts'
import type {Spot} from './rally.ts'
import {scoop,worth} from './railway.ts'
import type {Solid} from './solids.ts'
import {Builder,parts,remove} from './builder.ts'
import type {Rope} from './rope.ts'
import type {Sound} from './sound.ts'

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
const traits:Record<Ride,string>={crawler:'Big tires, climbs steep slopes and does tricks.',robot:'Walks where you push the stick and carries the guns.',
  bike:'Fast and low. Leans into turns, flips off ramps.',tank:'Turns on the spot. The turret aims where the phone points.',
  train:'A little steam engine. Wide turns, steady pull.'}
const area=(cells:number)=>(cells/100).toFixed(1)+' m²'

const toolIcons:Record<string,string>={
  Rope:'M4 20c5 0 4-6 8-7s3-6 8-6M15 3l5 4-5 4',
  'Let go':'M5 5l14 14m0-14L5 19',
  Ramp:'M3 19h18V7zM21 7v12M13 12v7',
  Done:'M5 12l5 5L20 7',
  Remove:'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
  Brick:'M3 10h18v9H3zM6 10V7h4v3m4 0V7h4v3',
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
  Place:'M12 3v11m-5-5 5 5 5-5M4 19h16',
  Turn:'M19 12a7 7 0 1 1-2-5m0-4v5h-5',
  Shake:'M5 8h14v5H5zM3 17l2-1m14 0 2 1M8 17v3m8-3v3M4 4l2 1m14-1-2 1',
  Skip:'M5 5l8 7-8 7zM18 5v14',
  Horn:'M3 10v4h4l8 5V5l-8 5zM18 9q2 3 0 6M21 6q4 6 0 12',
  Pass:'M3 12h14m-5-5 5 5-5 5M20 5v14'
}
// What goes up at a tap in a fight.
const builds=[{name:'Turret',icon:toolIcons.Turret,color:0x8fcfff},{name:'Wall',icon:toolIcons.Wall,color:0xff8a70},{name:'Ramp',icon:toolIcons.Ramp,color:0xffb347}]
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
export class PlayMenu {
  ride:Ride='crawler'
  private chosen:Ride='crawler'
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
  private scene:Scene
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
  constructor(panel:HTMLElement,scene:Scene,release:()=>void,select:(ride:Ride)=>void,restart:()=>void,sound?:Sound){
    this.panel=panel
    this.scene=scene
    this.release=release
    this.select=select
    this.restart=restart
    this.sound=sound
    this.showSound()
    this.el('driveSound').onclick=()=>{
      this.sound?.toggle()
      this.showSound()
      this.sound?.play('score')
    }
    this.el('switchRide').onclick=()=>{
      this.chosen=this.ride
      this.mode=this.round?.mode??'free'
      this.limit=this.round?.limit??this.limit
      this.rounds=this.round?.field.bestOf??this.rounds
      this.menu()
    }
    this.el('driveSettings').onclick=()=>this.open('driveMenu','driveSettings','closeDriveMenu')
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
    }
    const leave=()=>{
      this.shared?.leave(true)
      this.ballot.wins=[0,0,0,0]
      this.stop()
      this.mode='free'
      this.chosen=this.ride
      this.menu()
    }
    this.el('leaveRoom').onclick=leave
    for(const button of this.all('choice'))button.onclick=()=>{
      this.chosen=button.dataset.choice as Ride
      if(!garage[this.mode].includes(this.chosen))this.mode='free'
      this.options()
    }
    for(const button of this.all('mode'))button.onclick=()=>{
      this.mode=button.dataset.mode as Mode
      if(!garage[this.mode].includes(this.chosen))this.chosen=garage[this.mode][0]
      this.options()
    }
    for(const button of this.all('tab')??[])button.onclick=()=>{
      const tab=button.dataset.tab as Tab
      if(tab===tabOf(this.mode))return
      this.mode=this.recent[tab]??tabs[tab][0]
      if(!garage[this.mode].includes(this.chosen))this.chosen=garage[this.mode][0]
      this.options()
    }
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
    for(let i=0;i<6;i++)this.el('card'+i).onclick=()=>{
      const r=this.round
      if(this.building){this.builder.kind=i;this.sound?.play('tick');return}
      if(!r || this.frozen)return
      if(r.equipped){this.take(i);return}
      if(this.shared?.guest)this.shared.requestShot(`pick${i as 0}`)
      else r.act(`pick${i as 0}`,r.root.position,0)
      this.sound?.play('tick')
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
    this.show('resumePanel',false)
    this.show('multiplayer',enabled)
    if(!enabled)return
    this.shared??=new Multiplayer(this.scene,this.el,{
      snapshot:()=>this.round?.snapshot(this.openPopup && this.single || !!this.shared?.trackingLost,this.ended)??[0],
      apply:(d,lag)=>this.follow(d,lag),
      fire:(p,id,action)=>{if(!this.halted)this.round?.act(action,p.position,p.yaw,id,p.motion.aim)},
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
        if(mode)this.text('resumeInfo',titles[mode]+' · '+clock(alone!.round[3])+' so far')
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
  shoot(player:Vector3,yaw:number,action:Action='fire',aim?:Vector3){
    if(this.frozen || this.down || this.out)return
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
  // Building there: Build opens the pieces, Place puts one down, Done is done.
  building=false
  private assemble(action:Action){
    const b=this.builder
    if(action==='pass'){
      if(this.building)this.building=false
      else{this.tidy();this.sound?.play('crumble')}
      b.hide()
    }else if(!this.building){if(action==='trap')this.building=true}
    else if(action==='grenade'){b.turns=(b.turns+1)%8;this.sound?.play('tick')}
    else if(action==='trap'){const gone=b.kind===remove;this.sound?.play(b.place()?gone?'crumble':'brick':'tick')}
  }
  private builder=new Builder()
  // The plan under the reticle, each frame.
  design(aim:Vector3|undefined,from:Vector3,ride:Vector3|undefined,world:World,cell:number){
    const b=this.builder,on=this.sandy && (this.building || b.items.length>0)
    if(!this.sandy)this.building=false
    if(on && !b.root.parent)this.scene.add(b.root)
    if(this.building && !this.openPopup)b.present(aim,from,ride,world,cell)
    else if(b.plan)b.hide()
  }
  tidy(){
    this.building=false
    this.builder.clear()
    this.scene.remove(this.builder.root)
  }
  solids():Solid[]{return this.round?.solids() ?? (this.sandy?this.builder.solids():undefined) ?? []}
  // The spot under the reticle matters for these.
  get aiming(){return this.building || this.round?.mode==='siege' || this.round?.mode==='rally' && this.round.rally.stage==='build' && !this.round.rally.done(this.shared?.slot??0) ||
    this.round?.mode==='party' && this.round.party.haunts(this.shared?.slot??0) || this.round?.mode==='paint' || this.localGun===8 || this.localGun===11 || this.localGun===14 || this.ride==='tank' || this.ghost(this.shared?.slot??0)}
  get roped(){return !this.round?.football && this.round?.mode!=='tron' && this.round?.mode!=='rally' && this.round?.mode!=='party' && this.round?.mode!=='brawl' && !(this.round?.mode==='royale' && (!this.round.royale.fights(this.shared?.slot??0) || this.gliding)) && this.ride!=='tank' && this.ride!=='train'}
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
  private rule(change:Partial<Rules>){
    if(this.locked)return
    this.rules={...this.rules,...change}
    save(this.rules)
    this.options()
  }
  private showSound(){
    this.el('driveSound').setAttribute('aria-pressed',String(!!this.sound?.on))
    this.text('soundState',this.sound?.on?'On':'Off')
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
        if(key==='mode' && !b.dataset.tab)b.hidden=!tabs[tab].includes(b.dataset.mode as Mode)
      }
    }
    this.el('roundLimits').hidden=this.mode==='survival' || this.mode==='free' || this.mode==='gunGame' || this.mode==='siege' || counted(this.mode)
    this.show('series',teamMode(this.mode) || counted(this.mode))
    this.players()
    this.house(locked)
    this.text('trialLabel',this.shared?.room?'Time trial · Team':'Time trial')
    const fresh:Partial<Record<Mode,string>>={
      royale:'Jump off the plane with nothing but a knife. Grab guns, armor and first aid from the floor and furniture, and stay in the shrinking circle. Last one standing wins.',
      party:'Short games one after the other: keep your feet on a tower that falls apart, dash through obstacles, jump the bars, pass on the bomb, grab the gold, freeze on red, get the last free spot. After each one everybody votes for the next. Most points win.',
      rally:'A start, a gate and a finish appear somewhere in the room. Before every race each player picks one obstacle, points the phone and plops it on the floor. Then you race through all of it. Points for the order at the finish, and one for everyone your obstacles knock over.',
      train:'Your train never stops and lays its own track. Drive over wagons to couple them, then through a station to deliver. The longer the train the more each wagon pays, but hitting any train, your own too, loses the lot. Hold Brake to stop and back up. Horn scares cows off the line, Boost sends them flying, and coal refills it.',
      tron:'Your bike never stops and draws a wall of light. Make others crash into it. Hop over walls with Jump, brake for tight turns, and ride close along a wall for extra speed.',
      hill:'A castle rises in the room. Every second you are alive inside is a point, half that if a rival is in there too. It moves now and then.'+(this.chosen==='robot'?' Throw the others out with guns and turrets.':this.chosen==='tank'?' Three hits wreck a tank.':' Throw the others out by ramming them.'),
      tanks:'Drive with the stick, aim with the phone. Three hits wreck a tank, a hit from behind counts double. Shells break the brick cover. Build your own with Wall.',
      paint:'Drive over the floor to paint it. The largest area wins. Splash throws paint where the phone points. You are faster on your own paint and slower on theirs. Ram rivals or splash them, and they go down in your color.',
      brawl:'Punch, grab and throw. Four hits knock someone out for a moment, and whoever is out cold can’t wriggle free. Twelve arenas come up at random: a wrestling ring, a high-rise in rising lava, a sinking boat with sharks, trucks, meteors and more. Fall off and you catch the edge, three times. Last one standing wins the round, and throwing someone out is worth a point.'}
    const help=this.mode==='free'?traits[this.chosen]+' '+'Explore the scan at your own pace. Alone you can also build ramps and bridges where the phone points.':
      this.mode==='trial'?'Collect rings before time runs out. Every fifth ring is worth two points. Jump through a ring or keep a streak going for extra points.':
      this.mode==='stunt'?'Hit the ramps with Boost, then flip or roll with the upper stick. Fly through the hoop and land on your wheels. Clean landings in a row multiply the score, new tricks earn the most, and the board above the hoops asks for one worth extra.':
      this.mode==='siege'?'Your room is the map. Point the phone at a floor, table or shelf and tap Build. Higher towers see farther. Bugs you point at take more damage. Put a real box in their way and they have to go around it.':
      this.chosen==='tank'?'Shell zombies where the phone points or roll over them. Choose a reward after every wave. Every fifth wave brings a boss.':
      this.chosen==='crawler'?'Ram zombie cars, lay traps or hit a red barrel to blast nearby rivals. Choose a reward after every wave. Every fifth wave brings the Road king.':
      'Move to aim, hold Shoot. Collect guns, drop traps and throw grenades. Choose a turret, a gun or a boost after every wave. Every fifth wave brings a boss.'
    const goal=this.mode==='race'?'Every fifth ring scores double.':this.mode==='flag'?'Steal their flag and bring it to your base while your flag is home. Touch your dropped flag to return it.':'Score a point for each knockdown.'
    const action=this.chosen==='tank'?'Three hits wreck a tank, hits from behind count double. Aim with the phone. Build walls and turrets.':this.chosen==='robot'?'Shoot to knock rivals down. Unlimited ammo.'+(this.mode==='race'?'':' Swap weapons, build with the brick gun, and stand on a turret to fire it.'):'Ram twice, boost or land on a rival to knock them down.'+(this.mode==='race'?'':' Drop ramps and turrets.')
    const team=this.mode==='stunt'?'Everyone’s tricks count for one score.':this.mode==='siege'?'Everyone builds from the same bricks.':this.mode==='trial'?'Everyone collects rings for one score.':this.mode==='survival'?'Everyone has a gun of their own and shares hearts, rewards and score. Stay close together.':'Share health, pickups and score. Stay close together.'
    const n=this.crowd.length,alone=!competitive(this.mode)?'':this.shared?.room?n?' '+['','One bot','Two bots','Three bots'][n]+(n>1?' take':' takes')+' empty seats.':'':n?' You play against '+(this.paired?'two bots with a bot on your team.':n===1?'a bot.':n===2?'two bots.':'three bots.'):' You play alone.'
    this.text('modeInfo',(this.mode==='gunGame'?'Scout bots only. Three knockdowns per weapon. Finish with one knife strike.':
      this.mode==='football'?'Dribble into range, face the other goal and tap Kick. Pass targets the nearest teammate. Ties go to sudden death.':
      competitive(this.mode)?fresh[this.mode]??goal+' '+action:help+(this.shared?.room && this.mode!=='free'?' '+team:''))+(this.rules.base && applies('base',this.mode)?' Knocked down? Walk back to your base before you can go on.':'')+(offers[this.mode] && this.rules.boons?' Grab the power-ups.':'')+alone)
    this.show('callVote',true)
    this.text('callLabel',this.shared?.room?'Let everyone vote':'Suggest a game')
    this.text('startRound',locked?'Back to game':this.sameGame()?'Resume':this.mode==='free'?'Play free roam':guest?'Start for everyone':this.shared?.room?'Ready up':this.round?'Start new round':'Start')
  }
  // The rules the host can choose, as far as they matter in this game.
  private house(locked:boolean){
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
    if(!this.shared?.guest)this.ballot.close()
    this.piece=this.choosing=0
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
    this.round.root.position.setScalar(0)
    this.round.root.rotation.set(0,0,0)
    this.round=undefined
    this.el('resign').hidden=this.el('roundHud').hidden=this.el('roundNotice').hidden=true
    this.weapon()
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
  private fill(){
    const r=this.round,s=this.shared,now=performance.now()
    if(!s?.room?.host || !r?.pvp || this.ended || s.phase || !this.bots)return
    for(const i of [1,2,3]){
      const here=s.party.some(p=>p.id===i),bot=!!(this.bots.seats&(1<<i))
      if(here && bot)this.bots.remove(i)
      if(here || bot || !(r.arena.joined&(1<<i)))this.absent[i]=0
      else if(!this.absent[i])this.absent[i]=now
      else if(now-this.absent[i]>2500){this.bench.add(i);this.bots.add(i,r.ride);this.absent[i]=0}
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
        if(!garage[this.mode].includes(this.chosen))this.chosen=garage[this.mode][0]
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
    const best=alone && !resigned && value>0?record([r.mode==='survival'?'horde':r.mode,r.ride,r.timed?r.limit:0,...foes(r.mode) && r.rules.level!==medium?[levels[r.rules.level]]:[]].join(),value):undefined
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
  private weapon(){
    const shoot=this.el('shoot') as HTMLButtonElement
    const r=this.round
    const fists=r?.mode==='brawl'
    this.show('boost',!r?.armed && !r?.football && !fists && this.ride!=='tank')
    this.show('shoot',!!r?.armed || !!r?.football || fists && !this.ghost(this.shared?.slot??0))
    if(r?.football || fists){
      shoot.classList.remove('empty')
      // The tank before may have left it half loaded.
      if(shoot.dataset && shoot.dataset.wait!=='0%'){shoot.dataset.wait='0%';shoot.style?.setProperty('--wait','0%')}
      this.text('shootLabel',fists?'Punch':'Kick')
      this.text('gunName','')
    }
    if(r?.armed){
      const tank=r.ride==='tank',wait=Math.max(0,this.loaded-performance.now()),load=tank?Math.round(wait/10/guns[cannon].cooldown/5)*5+'%':'0%'
      if(shoot.dataset && shoot.dataset.wait!==load){shoot.dataset.wait=load;shoot.style?.setProperty('--wait',load)}
      const free=r.pvp && r.mode!=='royale' || r.mode==='siege' || tank
      const ammo=r.mode==='royale'?r.royale.fights(this.shared?.slot??0)?r.royale.ammo(this.shared?.slot??0):0:r.ammoFor(this.shared?.slot??0),empty=!ammo && !this.riding
      // A disabled button would lose the finger that waits on it for more.
      shoot.classList.toggle('empty',empty)
      this.text('shootLabel',this.riding?'Fire':this.localGun===5?'Strike':this.localGun===8?'Build':tank?wait?'Loading':'Fire':free && !r.special[this.shared?.slot??0].ammo?'Shoot':ammo?'Shoot · '+ammo:'Empty')
      this.text('gunName',this.riding?'Turret':guns[this.localGun].name)
    }
  }
  private icons=new Map<string,string>()
  private tool(id:string,label:string,{sub='',wait=0,of=1,off=false,strong=false}:{sub?:string,wait?:number,of?:number,off?:boolean,strong?:boolean}={}){
    const button=this.el(id) as HTMLButtonElement
    this.show(id,!!label)
    if(!label)return
    this.text(id+'Label',label)
    const icon=toolIcons[label]??toolIcons.Build
    if(this.icons.get(id)!==icon){this.icons.set(id,icon);this.el(id+'Icon').setAttribute('d',icon)}
    this.text(id+'Info',wait>0?Math.ceil(wait)+' s':sub)
    const disabled=wait>0 || off
    if(button.disabled!==disabled)button.disabled=disabled
    const left=String(Math.round(100*Math.min(1,Math.max(0,wait/of))))
    if(button.dataset && button.dataset.wait!==left){
      button.dataset.wait=left
      button.style.setProperty('--wait',left+'%')
    }
    button.classList.toggle('strong',strong)
  }
  // The row of extra actions. What they do depends on the game.
  tools(rope:Rope,energy=1){
    this.count()
    const r=this.round,id=this.shared?.slot??0,now=r?.elapsed??0
    const aim=String(this.aiming && !this.openPopup)
    if(this.panel.dataset.aim!==aim)this.panel.dataset.aim=aim
    const game=r?.mode??'free',boost=this.el('boost'),spent=game==='tron' || game==='train'?Math.round((1-energy)*50)*2+'%':'0%'
    if(this.panel.dataset.game!==game)this.panel.dataset.game=game
    if(boost.dataset && boost.dataset.wait!==spent){boost.dataset.wait=spent;boost.style?.setProperty('--wait',spent)}
    const roped=this.roped && !this.openPopup
    this.show('gearPad',true)
    this.tool('rope',roped?rope.active?'Let go':'Rope':'',{off:!rope.active && rope.cooldown>0})
    this.cards(r,id)
    // People come and go while the menu is open.
    if(this.openPopup && performance.now()>this.nextList){this.nextList=performance.now()+500;this.players()}
    if(!r){
      const mine=this.sandy
      const on=this.building,plan=this.builder.plan
      this.tool('trap',mine?on?this.builder.kind===remove?'Remove':'Place':'Build':'',{off:on && !plan?.ok,strong:on && !!plan?.ok})
      this.tool('grenade',on && this.builder.kind!==remove?'Turn':'')
      this.tool('passBall',on?'Done':mine && this.builder.items.length?'Clear':'')
      return
    }
    if(r.mode==='survival'){
      this.tool('trap','Trap',{wait:r.gear.trapAt-now,of:6*r.gear.haste})
      this.tool('grenade',r.armed?'Grenade':'',{wait:r.gear.grenadeAt-now,of:4*r.gear.haste})
      this.tool('passBall','')
    }else if(r.equipped){
      const wait=r.arsenal.ready[id]-now
      if(r.ride==='tank')this.tool('trap','Wall',{wait,of:9})
      else if(r.armed)this.tool('trap','Swap',{sub:guns[r.arsenal.gun(id)].name})
      else this.tool('trap','Ramp',{wait,of:7})
      this.tool('grenade',builds[this.piece].name,{wait,of:26,sub:'Hold: more'})
      this.tool('passBall','')
    }else if(r.mode==='royale'){
      const y=r.royale,wait=r.arsenal.ready[id]-now,up=y.has(y.aboard,id),on=y.fights(id) && !y.has(y.gliding,id),other=y.other(id)
      const ghost=y.ghost(id) && y.live
      this.tool('trap',ghost?'Bomb':on?'Wall':'',{wait,of:ghost?7:9,strong:ghost && wait<=0})
      this.tool('grenade',on && (other>=0 || y.gun(id)!==5)?'Swap':'',{sub:guns[other<0?5:other].name})
      this.tool('passBall',up?'Jump out':'',{strong:true})
    }else if(r.mode==='party'){
      this.tool('trap',r.party.haunts(id)?'Shake':'',{wait:r.arsenal.ready[id]-now,of:4,strong:r.arsenal.ready[id]<=now})
      this.tool('grenade','')
      this.tool('passBall','')
    }else if(r.mode==='rally'){
      const busy=r.rally.stage==='build' && !r.rally.done(id)
      this.tool('trap',busy?'Place':'',{off:!this.plop?.ok,strong:!!this.plop?.ok})
      this.tool('grenade',busy?'Turn':'')
      this.tool('passBall',busy?'Skip':'')
    }else if(r.mode==='train'){
      this.tool('trap','')
      this.tool('grenade','')
      this.tool('passBall','Horn')
    }else if(r.mode==='siege'){
      const o=this.offer,kind=towerKinds[r.siege.pick[id]],calm=r.siege.nextAt>0
      this.tool('trap',o?.kind==='upgrade'?'Upgrade':o?.kind==='charge'?'Power up':o?.kind==='repair'?'Repair':o?.kind==='full'?'Powered':'Build',
        {sub:o?.kind==='full'?'':(o?.cost??kind.cost)+' bricks',off:!o || o.kind==='full' || o.kind==='blocked' || o.cost>r.siege.money,strong:!!o && o.kind!=='full' && o.kind!=='blocked'})
      this.tool('grenade',kind.name,{sub:'Change'})
      this.tool('passBall',calm?'Start wave':'',{sub:'+'+Math.max(0,Math.floor(r.siege.nextAt-now))})
    }else if(r.mode==='brawl'){
      const y=r.brawl,rest=y.ready(id,now),held=y.holder[id]>=0,ghost=y.ghost(id) && y.live
      this.tool('trap',ghost?'Bomb':!y.live || !y.fights(id)?'':held?'Wriggle':y.carries(id)>=0?'Throw':'Grab',{wait:ghost?r.arsenal.ready[id]-now:held || rest<.6?0:rest,of:ghost?3:1,strong:held || y.carries(id)>=0 || ghost})
      this.tool('grenade','')
      this.tool('passBall','')
    }else if(r.mode==='paint'){
      const wait=r.arsenal.ready[id]-now
      this.tool('trap','')
      this.tool('grenade','Splash',{wait,of:6})
      this.tool('passBall','')
    }else{
      this.tool('trap','')
      this.tool('grenade','')
      this.tool('passBall',r.football?'Pass':'')
    }
  }
  // One card for each obstacle on offer. Taken ones stay, crossed out.
  // What Build puts up in a fight. Holding the button shows the others.
  private piece=0
  private choosing=0
  get choice(){return !!this.round?.equipped && !this.frozen && !this.down && !this.out && this.lift==='idle'}
  choose(){this.choosing=performance.now()+3500;this.sound?.play('tick')}
  private take(i:number){
    // The cards of the building set may still be up.
    if(!builds[i])return
    this.piece=i
    this.choosing=0
    const act=(a:Action)=>this.shared?.guest?this.shared.requestShot(a):this.handy?.(a)
    act(`pick${i as 0}`);act('grenade')
  }
  // Runs an action with the ride where it is.
  handy?:(a:Action)=>void
  private shelf(ids:{name:string,icon:string,color:number}[],mine:number){
    for(let i=0;i<6;i++){
      const kind=ids[i],card=this.el('card'+i) as HTMLButtonElement
      this.show('card'+i,!!kind)
      if(!kind)continue
      this.text('card'+i+'Name',kind.name);this.text('card'+i+'Info','');this.text('card'+i+'Votes','')
      if(this.icons.get('card'+i)!==kind.icon){
        this.icons.set('card'+i,kind.icon)
        this.el('card'+i+'Icon').setAttribute('d',kind.icon)
        card.style.setProperty('--tint','#'+kind.color.toString(16).padStart(6,'0'))
      }
      if(card.disabled)card.disabled=false
      const on=String(i===mine)
      if(card.dataset.mine!==on){card.dataset.mine=on;card.setAttribute('aria-pressed',on)}
    }
  }
  private cards(r:Round|undefined,id:number){
    const shelf=this.openPopup || this.halted?undefined:this.building?parts:this.choosing>performance.now() && this.choice?builds:undefined
    if(shelf){
      this.show('cards',true)
      const row=this.el('cards')
      if(row.dataset && row.dataset.wide!=='false')row.dataset.wide='false'
      this.shelf(shelf,this.building?this.builder.kind:this.piece)
      return
    }
    const y=r?.mode==='rally'?r.rally:undefined,vote=r?.mode==='party'?r.party:undefined,h=r?.mode==='survival'?r.horde:undefined
    const open=(!!h && h.calm && h.cards.length>0 && !(h.chosen&(1<<id)) || !!y && y.stage==='build' && !y.done(id) || vote?.stage==='vote') && !this.openPopup && !this.halted
    this.show('cards',open)
    if(!open)return
    const wide=String(!!h),row=this.el('cards')
    if(row.dataset && row.dataset.wide!==wide)row.dataset.wide=wide
    for(let i=0;i<6;i++){
      const ware=h && wares[h.cards[i]]
      const kind=h?ware:vote?vote.options[i]===chance?{name:'Surprise',icon:'M8 9a4 4 0 1 1 5.5 3.7Q12 13.4 12 15.5M12 19.5h.1',color:0xffffff}:games[vote.options[i]]:obstacles[y!.cards[i]],card=this.el('card'+i) as HTMLButtonElement
      this.show('card'+i,!!kind)
      if(!kind)continue
      this.text('card'+i+'Name',kind.name)
      this.text('card'+i+'Info',ware?ware.info:'')
      if(this.icons.get('card'+i)!==kind.icon){
        this.icons.set('card'+i,kind.icon)
        this.el('card'+i+'Icon').setAttribute('d',kind.icon)
        card.style.setProperty('--tint','#'+kind.color.toString(16).padStart(6,'0'))
      }
      const taken=!!y && !!(y.taken&(1<<i)),mine=vote?vote.votes[id]===i+1:!!y && y.picks[id]===i,n=vote?.tally(i)??0
      this.text('card'+i+'Votes',n?'●'.repeat(n):'')
      if(card.disabled!==taken)card.disabled=taken
      if(card.dataset.mine!==String(mine)){card.dataset.mine=String(mine);card.setAttribute('aria-pressed',String(mine))}
    }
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
  private hud(r:Round){
    const trial=r.timed,siege=r.mode==='siege'
    const seconds=trial?Math.max(0,Math.ceil(r.limit+r.field.began-r.elapsed)):Math.floor(r.elapsed)
    this.text('roundClock',siege?'Wave '+Math.max(1,r.siege.wave+Number(r.siege.nextAt>0))+(r.siege.won?'':'/'+waves):r.mode==='survival'?'Wave '+r.horde.wave:
      r.mode==='royale'?r.royale.no+'/'+r.royale.total:r.mode==='brawl'?r.brawl.no+'/'+r.brawl.total:r.mode==='party'?r.party.no+'/'+r.party.total+(r.party.stage==='play' || r.party.stage==='vote'?' · '+clock(Math.max(0,Math.ceil(r.party.until-r.elapsed))):''):
      r.mode==='rally'?r.rally.heat+'/'+r.rally.heats+(r.rally.stage==='build' || r.rally.stage==='race'?' · '+clock(Math.max(0,Math.ceil(r.rally.until-r.elapsed))):''):clock(seconds))
    const id=this.shared?.slot??0
    const team=r.arena.team(id)
    this.text('roundScore',r.teams?teamNames[team]+' · '+r.field.score.join('–'):
      r.sided?teamNames[team]+' · '+(r.mode==='paint'?area(r.tally(team))+' – '+area(r.tally(1-team)):r.tally(team)+'–'+r.tally(1-team)):
      r.mode==='gunGame'?'Stage '+(1+Math.min(5,Math.floor(r.arena.scores[id]/3)))+'/6 · '+(this.localGun===5?'Knife':r.arena.scores[id]%3+'/3'):
      r.mode==='paint'?area(r.arena.scores[id])+' · '+this.place(r,id):
      r.mode==='royale' && r.royale.live?r.royale.left+' left · '+r.arena.scores[id]+(r.arena.scores[id]===1?' pt':' pts'):
      r.mode==='brawl' && r.brawl.live && r.brawl.left>1?r.brawl.left+' left · '+r.arena.scores[id]+(r.arena.scores[id]===1?' pt':' pts'):
      r.mode==='rally' || r.mode==='train' || r.mode==='party' || r.mode==='brawl' || r.mode==='royale'?r.arena.name(id)+' · '+r.arena.scores[id]+' · '+this.place(r,id):
      r.pvp?r.arena.name(id)+' · '+r.arena.scores[id]:siege?r.siege.money+' bricks':trial?r.points+(r.points===1?' pt':' pts'):(r.horde.calm || r.horde.boss>=0?'':r.horde.left+' left · ')+r.points+(r.points===1?' pt':' pts'))
    const hud=this.el('roundHud')
    hud.classList.toggle('urgent',trial && seconds<=10)
    hud.classList.toggle('double',r.frenzy)
    hud.classList.toggle('hurt',r.hurt || this.down || siege && r.siege.lives<=health*.25)
    this.show('roundDistance',r.target.visible || !!r.course && r.rally.stage==='race')
    const notice=this.hostPaused?'Paused':this.down?'Knocked down':this.shared?.blind?'Out of sight · Point at the room again':this.rescueNote || (this.out?'Hands up · Back to your base':'') || r.message || (r.teams?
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
    this.weapon()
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
    if(r.mode==='siege'){
      const guest=this.shared?.guest?this.shared.transform:undefined,aim=motion.aim
      const spot=aim && guest?aim.clone().copy(project(guest,aim) as Vector3):aim
      this.offer=r.siege.present(this.shared?.slot??0,this.down || this.frozen?undefined:spot,map,cell,r.elapsed,guest?inverse(guest):undefined)
    }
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
      r.strings(0,id=>party.find(p=>p.id===id)?.position)
      this.hud(r)
      if(r.finished){this.finish(false);return}
    }
    const goal=r.target.visible?r.target:r.course && r.rally.stage==='race'?r.rally.goal(this.shared?.slot??0):undefined
    if(goal){
      const {x,z}=goal.position
      const p=this.shared?.transform?project(this.shared.transform,player):player
      this.text('roundDistance',Math.hypot(x-p.x,z-p.z).toFixed(1)+' m')
    }
  }
}
