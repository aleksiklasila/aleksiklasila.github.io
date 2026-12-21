import type {Scene,Vector3} from 'three'
import type {Patch} from './fusion.ts'
import type {Ride} from './chassis.ts'
import {Round,competitive,modes,validRound,type Mode} from './round.ts'
import {inverse,project} from './alignment.ts'
import {guns} from './pieces.ts'
import type {Motion} from './derby.ts'
import {Multiplayer} from './multiplayer.ts'

function clock(seconds:number){
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
}
const titles={free:'Free roam',trial:'Team time trial',survival:'Zombie survival',race:'PvP time trial',deathmatch:'Deathmatch',flag:'Capture the flag'}

// A selection is a draft until Start. Closing the menu resumes the current
// game without moving the player, spending ammo or resetting the clock.
export class PlayMenu {
  ride:Ride='crawler'
  private chosen:Ride='crawler'
  private mode:Mode='free'
  private limit=60
  private panel:HTMLElement
  private elements=new Map<string,HTMLElement>()
  private scene:Scene
  private pool?:Round
  round?:Round
  shared?:Multiplayer
  private ended=false
  private hostPaused=false
  private trigger?:HTMLElement
  private popup?:HTMLElement
  private release:()=>void
  private select:(ride:Ride)=>void
  private restart:()=>void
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
  constructor(panel:HTMLElement,scene:Scene,release:()=>void,select:(ride:Ride)=>void,restart:()=>void){
    this.panel=panel
    this.scene=scene
    this.release=release
    this.select=select
    this.restart=restart
    this.el('switchRide').onclick=()=>{
      this.chosen=this.ride
      this.mode=this.round?.mode??'free'
      this.limit=this.round?.limit??this.limit
      this.menu()
    }
    this.el('driveSettings').onclick=()=>this.open('driveMenu','driveSettings','closeDriveMenu')
    this.el('hostRoom').onclick=()=>{
      if(this.el('multiplayer').hidden || !this.shared || this.shared.room)return
      this.shared.start()
      if(this.round)this.shared.prepare(true)
      this.options()
    }
    const leave=()=>{
      const guest=this.shared?.guest
      this.shared?.leave()
      if(guest || this.round?.pvp){this.stop();this.mode='free';this.chosen=this.ride;this.menu()}
      else{
        if(competitive(this.mode))this.mode='free'
        this.options()
      }
    }
    this.el('leaveRoom').onclick=leave
    for(const button of this.all('choice'))button.onclick=()=>{
      this.chosen=button.dataset.choice as Ride
      this.options()
    }
    for(const button of this.all('mode'))button.onclick=()=>{
      this.mode=button.dataset.mode as Mode
      this.options()
    }
    for(const button of this.all('limit'))button.onclick=()=>{
      this.limit=Number(button.dataset.limit)
      this.options()
    }
    this.el('startRound').onclick=()=>{
      if(this.shared?.guest || this.sameGame())this.close()
      else this.start(false)
    }
    this.el('resign').onclick=()=>this.finish(true)
    this.el('retryRound').onclick=()=>this.shared?.guest?leave():this.start(true)
    this.el('changeRound').onclick=()=>{
      if(this.shared?.guest)this.close()
      else this.stop()
      this.menu()
    }
  }
  multiplayer(enabled:boolean,invite?:string){
    this.shared?.leave()
    this.show('multiplayer',enabled)
    if(!enabled)return
    this.shared??=new Multiplayer(this.scene,this.el,{
      snapshot:()=>this.round?.snapshot(this.openPopup,this.ended)??[0],
      apply:d=>this.follow(d),
      fire:(p,id)=>{if(!this.openPopup && !this.ended)this.round?.shoot(p.position,p.yaw,id)},
      ride:()=>this.ride,
      busy:()=>this.openPopup,
      replaced:id=>this.round?.arena.reset(id),
      down:id=>!!this.round?.arena.stunned(id),
      title:()=>this.round?titles[this.round.mode]+' · '+(this.ride==='robot'?'Scout bot':'Crawler'):'Free roam'
    },()=>this.close())
    if(invite)this.shared.start(invite)
    else this.shared.leave()
  }
  shoot(player:Vector3,yaw:number){
    if(this.shared?.phase || this.down)return
    if(this.shared?.guest){if(!this.hostPaused && !this.ended)this.shared.requestShot()}
    else this.round?.shoot(player,yaw)
  }
  private follow(packet:Int16Array){
    const shared=this.shared!,d=packet.subarray(5)
    if(d.length===1 && d[0]===0){
      if(this.round)this.stop()
      const ride=packet[1]?'robot':'crawler'
      if(this.ride!==ride){this.select(ride);this.chosen=ride;if(this.openPopup)this.options()}
      shared.revision=packet[0]
      return
    }
    if(!validRound(d))return
    const mode=modes[d[0]],ride=d[1]?'robot':'crawler'
    if(!this.round || shared.revision!==packet[0] || this.round.mode!==mode || this.ride!==ride){
      this.release()
      this.chosen=ride
      this.mode=mode
      this.limit=d[2]
      this.start(false)
      shared.revision=packet[0]
    }
    const r=this.round!,local=inverse(shared.transform!)
    r.root.position.copy(local)
    r.root.rotation.y=local.yaw
    r.present(d)
    if((d[10]&1) && !this.hostPaused)this.release()
    this.hostPaused=!!(d[10]&1)
    this.hud(r)
    if(!this.ended && (d[10]&2))this.finish(!r.finished)
  }
  get down(){return !!this.round?.arena.stunned(this.shared?.slot??0)}
  get frozen(){return this.openPopup || this.hostPaused || this.ended || this.shared?.paused || !!this.shared?.phase}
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
    this.el(focus).focus()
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
  private menu(){
    this.options()
    this.open('rideMenu','switchRide','closeRides')
  }
  private sameGame(){
    return this.round && this.ride===this.chosen && this.round.mode===this.mode &&
      (!this.round.timed || this.round.limit===this.limit)
  }
  private options(){
    const guest=!!this.shared?.guest
    for(const key of ['choice','mode','limit']){
      const value=key==='choice'?this.chosen:key==='mode'?this.mode:String(this.limit)
      for(const b of this.all(key)){
        b.setAttribute('aria-pressed',String(b.dataset[key]===value))
        const button=b as HTMLButtonElement
        button.disabled=guest
        if(key==='mode' && competitive(b.dataset.mode as Mode))b.hidden=!this.shared?.room
      }
    }
    this.el('roundLimits').hidden=this.mode==='survival' || this.mode==='free'
    this.text('trialLabel',this.shared?.room?'Time trial · Team':'Time trial')
    const help=this.mode==='free'?'Explore the scan at your own pace.':
      this.mode==='trial'?'Find the gold rings before time runs out. Scan ahead to open new routes.':
      this.chosen==='crawler'?'Wreck zombie cars. Ram twice, boost into them or land on top. Green boxes repair you.':
      'Move to aim, then tap Shoot. Collect guns for spread or piercing shots. Green boxes heal.'
    const goal=this.mode==='race'?'Race for the most rings.':this.mode==='flag'?'Bring the red flag to the gold ring. Hits drop the flag.':'Score a point for each knockdown.'
    const action=this.chosen==='robot'?'Shoot to knock rivals down for 1.5 s. Unlimited ammo.':'Ram twice, boost or land on a rival to knock them down for 1.5 s.'
    const team=this.mode==='trial'?'Everyone collects rings for one score.':'Share health, pickups, ammo and score. Stay near the host.'
    this.text('modeInfo',competitive(this.mode)?goal+' '+action:help+(this.shared?.room && this.mode!=='free'?' '+team:''))
    this.text('startRound',guest?'Back to game':this.sameGame()?'Resume':this.mode==='free'?'Play free roam':this.shared?.room?'Ready up':this.round?'Start new round':'Start')
  }
  private start(retry:boolean){
    this.stop()
    this.select(this.chosen)
    if(this.mode==='free')return
    if(retry)this.restart()
    const r=this.pool??=new Round()
    this.round=r
    r.start(this.mode,this.ride,this.limit)
    if(this.shared?.room?.host)this.shared.prepare(true)
    this.scene.add(r.root)
    this.el('resign').hidden=!!this.shared?.guest
    this.el('resetDrive').hidden=true
    this.el('roundHud').hidden=false
    this.hud(r)
  }
  stop(){
    this.close()
    this.ended=this.hostPaused=false
    if(this.shared?.room?.host){
      this.shared.revision=(this.shared.revision+1)&32767
      this.shared.prepare(false)
    }
    if(!this.round)return
    this.scene.remove(this.round.root)
    this.round.root.position.setScalar(0)
    this.round.root.rotation.set(0,0,0)
    this.round=undefined
    this.el('resign').hidden=this.el('roundHud').hidden=this.el('roundNotice').hidden=true
    this.el('resetDrive').hidden=false
    this.weapon()
  }
  private finish(resigned:boolean){
    const r=this.round!
    this.close()
    this.ended=true
    if(this.shared?.room?.host)this.shared.prepare(false)
    this.text('retryLabel',this.shared?.guest?'Leave room':'Retry')
    this.chosen=r.ride
    this.mode=r.mode
    this.limit=r.limit
    this.text('roundTitle',resigned?'Round resigned':r.timed?'Time’s up':r.armed?'Overrun':'Wrecked')
    const score=r.points+(r.points===1?' point':' points')
    this.text('roundSummary',r.pvp?r.arena.standings:r.timed?score+' in '+clock(Math.floor(r.elapsed)):
      'Survived '+clock(Math.floor(r.elapsed))+' · '+r.points+(r.armed?' zombie':' wreck')+(r.points===1?'':'s'))
    this.open('roundResult','switchRide','retryRound')
  }
  private weapon(){
    const shoot=this.el('shoot') as HTMLButtonElement
    const r=this.round
    this.show('boost',!r?.armed)
    this.show('shoot',!!r?.armed)
    if(r?.armed){
      if(shoot.disabled!==!r.ammo)shoot.disabled=!r.ammo
      this.text('shootLabel',r.pvp?'Shoot':r.ammo?'Shoot · '+r.ammo:'Empty')
      this.text('gunName',guns[r.gun].name)
    }
  }
  private hud(r:Round){
    const trial=r.timed
    const seconds=trial?Math.ceil(r.limit-r.elapsed):Math.floor(r.elapsed)
    this.text('roundClock',clock(seconds))
    const id=this.shared?.slot??0
    this.text('roundScore',r.pvp?'P'+(id+1)+' · '+r.arena.scores[id]:trial?r.points+(r.points===1?' pt':' pts'):'♥ '+r.health+' · '+r.points+(r.armed?' down':r.points===1?' wreck':' wrecks'))
    const hud=this.el('roundHud')
    hud.classList.toggle('urgent',trial && seconds<=10)
    hud.classList.toggle('hurt',r.hurt || this.down)
    this.show('roundDistance',r.target.visible)
    const notice=this.hostPaused?'Host paused':this.down?'Knocked down':r.message || (r.mode==='flag'?
      r.arena.carrier<0?'Find the red flag':r.arena.carrier===id?'Take the flag to the ring':'P'+(r.arena.carrier+1)+' has the flag':'')
    this.show('roundNotice',!!notice)
    this.text('roundNotice',notice)
    this.weapon()
  }
  frame(time:number,player:Vector3,base:Vector3,map:Map<number,Patch>,cell:number,motion:Motion){
    const r=this.round
    if(!r)return
    if(!this.shared?.guest){
      r.update(time,player,base,map,cell,motion,this.shared?.room?this.shared.party.filter(p=>p.ride===r.ride):[])
      this.hud(r)
      if(r.finished){this.finish(false);return}
    }
    if(r.target.visible){
      const {x,z}=r.target.position
      const p=this.shared?.transform?project(this.shared.transform,player):player
      this.text('roundDistance',Math.hypot(x-p.x,z-p.z).toFixed(1)+' m')
    }
  }
}
