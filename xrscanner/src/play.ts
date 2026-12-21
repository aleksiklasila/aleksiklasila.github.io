import type {Scene,Vector3} from 'three'
import type {Patch} from './fusion.ts'
import type {Ride} from './chassis.ts'
import {Round,type Mode} from './round.ts'
import {guns} from './pieces.ts'
import type {Motion} from './derby.ts'

function clock(seconds:number){
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
}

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
      if(this.sameGame())this.close()
      else this.start(false)
    }
    this.el('resign').onclick=()=>this.finish(true)
    this.el('retryRound').onclick=()=>this.start(true)
    this.el('changeRound').onclick=()=>{
      this.stop()
      this.menu()
    }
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
      (this.mode!=='trial' || this.round.limit===this.limit)
  }
  private options(){
    for(const key of ['choice','mode','limit']){
      const value=key==='choice'?this.chosen:key==='mode'?this.mode:String(this.limit)
      for(const b of this.all(key))b.setAttribute('aria-pressed',String(b.dataset[key]===value))
    }
    this.el('roundLimits').hidden=this.mode!=='trial'
    const help=this.mode==='free'?'Explore the scan at your own pace.':
      this.mode==='trial'?'Follow the arrow to gold rings. Scan ahead to open new routes.':
      this.chosen==='crawler'?'Wreck zombie cars. Ram twice, boost into them or land on top. Green boxes repair you.':
      'Move to aim, then tap Shoot. Collect guns for spread or piercing shots. Green boxes heal.'
    this.text('modeInfo',help)
    this.text('startRound',this.sameGame()?'Resume':this.mode==='free'?'Play free roam':this.round?'Start new round':'Start')
  }
  private start(retry:boolean){
    this.stop()
    this.select(this.chosen)
    if(this.mode==='free')return
    if(retry)this.restart()
    const r=this.pool??=new Round()
    this.round=r
    r.start(this.mode,this.ride,this.limit)
    this.scene.add(r.root)
    this.el('resign').hidden=false
    this.el('resetDrive').hidden=true
    this.el('roundHud').hidden=false
    this.hud(r)
  }
  stop(){
    this.close()
    if(!this.round)return
    this.scene.remove(this.round.root)
    this.round=undefined
    this.el('resign').hidden=this.el('roundHud').hidden=this.el('roundNotice').hidden=true
    this.el('resetDrive').hidden=false
    this.weapon()
  }
  private finish(resigned:boolean){
    const r=this.round!
    this.chosen=r.ride
    this.mode=r.mode
    this.limit=r.limit
    this.text('roundTitle',resigned?'Round resigned':r.mode==='trial'?'Time’s up':r.armed?'Overrun':'Wrecked')
    const score=r.points+(r.points===1?' point':' points')
    this.text('roundSummary',r.mode==='trial'?score+' in '+clock(Math.floor(r.elapsed)):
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
      this.text('shootLabel',r.ammo?'Shoot · '+r.ammo:'Empty')
      this.text('gunName',guns[r.gun].name)
    }
  }
  private hud(r:Round){
    const trial=r.mode==='trial'
    const seconds=trial?Math.ceil(r.limit-r.elapsed):Math.floor(r.elapsed)
    this.text('roundClock',clock(seconds))
    this.text('roundScore',trial?r.points+(r.points===1?' pt':' pts'):'♥ '+r.health+' · '+r.points+(r.armed?' down':r.points===1?' wreck':' wrecks'))
    const hud=this.el('roundHud')
    hud.classList.toggle('urgent',trial && seconds<=10)
    hud.classList.toggle('hurt',r.hurt)
    this.show('roundGuide',r.target.visible)
    this.show('roundNotice',!!r.message)
    this.text('roundNotice',r.message)
    this.weapon()
  }
  frame(time:number,view:XRView,player:Vector3,base:Vector3,map:Map<number,Patch>,cell:number,motion:Motion){
    const r=this.round
    if(!r)return
    r.update(time,player,base,map,cell,motion)
    this.hud(r)
    if(r.finished){this.finish(false);return}
    if(r.target.visible){
      const p=r.target.position,m=view.transform.matrix
      const x=p.x-player.x,z=p.z-player.z
      const angle=Math.atan2(x,-z)+Math.atan2(-m[2],m[0])
      this.el('roundArrow').style.transform='rotate('+angle+'rad)'
      this.text('roundDistance',Math.hypot(x,z).toFixed(1)+' m')
    }
  }
}
