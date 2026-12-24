// Two to four phones play in one room while everything goes wrong: lost networks,
// dead batteries, reloads, closed AR, lost tracking, damaged packets, menus
// and buttons at any time. Then the faults stop. Whatever happened before,
// the phones have to end up in one room that agrees on everything.
//
//   node --experimental-strip-types tests/fuzz.mjs [runs] [first seed]
//
// A failing seed repeats exactly. TRACE=1 prints what happened.
// CORRUPT=.5 damages half of all packets. SECONDS sets the time under fire.
import {Matrix4,Scene,Vector3} from 'three'
import {TrailDrive} from '../src/drive.ts'
import {Ground,side,stride,tileLength} from '../src/ground.ts'
import {angle,inverse,project,scaled} from '../src/alignment.ts'
import {Stage} from '../src/games.ts'
import {modes} from '../src/round.ts'
import {rideNames} from '../src/chassis.ts'
import {network} from './fake-peer.mjs'
import {virtualTime} from './virtual.mjs'
import {readFileSync} from 'node:fs'

export class Failure extends Error{}
const world=new Ground()
{
  const tiles=[]
  for(let x=-10;x<10;x++)for(let z=-10;z<10;z++){
    const data=new Float32Array(tileLength).fill(NaN)
    for(let i=0;i<side*side;i++){data[i*stride]=0;data[i*stride+8]=2**24-1}
    tiles.push(x,z,...data)
  }
  world.apply({tiles:Float32Array.from(tiles),removed:[]})
}
// The page decides what is hidden at first.
const hiddenIds=new Set([...readFileSync(new URL('../index.html',import.meta.url),'utf8').matchAll(/<\w+[^>]*\bid="(\w+)"[^>]*\shidden\b/g)].map(m=>m[1]))
const down={forward:new Matrix4().makeRotationX(-Math.PI/2)}

export function panelFor(){
  const node=(dataset={})=>{
    const classes=new Set(),knob={offsetWidth:40,style:{}}
    return {dataset,style:{setProperty(){}},hidden:false,disabled:false,textContent:'',children:[],
      classList:{add:s=>classes.add(s),remove:s=>classes.delete(s),contains:s=>classes.has(s),toggle:(s,on)=>on?classes.add(s):classes.delete(s)},
      setAttribute(k,v){this[k]=v},focus(){},querySelector:()=>['steer','air','move'].includes(dataset.drive)?knob:null,
      getBoundingClientRect:()=>({left:0,top:0,width:110,height:110}),setPointerCapture(){}}
  }
  const ids=new Map(),lists={
    '[data-drive]':['steer','gas','brake','boost','jump','air','move','shoot','second','rope'].map(drive=>node({drive})),
    '[data-choice]':rideNames.map(choice=>node({choice})),
    '[data-mode]':modes.map(mode=>node({mode})),
    '[data-tab]':['free','action','race','party'].map(tab=>node({tab})),
    '[data-level]':['0','1','2','3'].map(level=>node({level})),
    '[data-rule]':['boons','finish','front','base'].map(rule=>node({rule})),
    '[data-charge]':['1','2','0','3'].map(charge=>node({charge})),
    '[data-lift]':['1','0','2','3'].map(lift=>node({lift})),
    '[data-side]':['0','1'].map(side=>node({side})),
    '[data-limit]':['30','60','120','240'].map(limit=>node({limit})),
    '[data-size]':['1','2','3','4','5'].map(size=>node({size})),
    '[data-taste]':['sound','buzz','landing','dust','blasts','flash','arrows','timers'].map(taste=>node({taste})),
    '[data-series]':['1','3','5'].map(series=>node({series}))
  }
  const panel={dataset:{},children:[],querySelectorAll:s=>lists[s],
    querySelector:id=>{if(!ids.has(id)){const n=node();n.hidden=hiddenIds.has(id.slice(1));ids.set(id,n)}return ids.get(id)}}
  return {panel,lists}
}

export class Phone{
  constructor(sim,index){
    this.sim=sim
    this.index=index
    this.name='ABCD'[index]
    const store=new Map()
    this.storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}
    this.device=sim.net.device()
    this.device.run=f=>{this.act(f);return true}
    this.held=[]
    this.boot()
  }
  boot(){
    this.dead=false
    const {panel,lists}=panelFor()
    this.panel=panel;this.lists=lists
    globalThis.window={addEventListener(){}}
    this.drive=new TrailDrive(new Scene(),panel)
    delete globalThis.window
    this.stage=new Stage()
    this.enter()
  }
  // Every AR session has its own origin and heading.
  enter(invite){
    const {random}=this.sim
    this.frame={x:random()*4-2,y:0,z:random()*4-2,yaw:random()*6-3}
    this.active=true
    this.tracked=true
    this.act(()=>{
      this.drive.setActive(true,true)
      if(!this.net.load){this.net.load=async()=>this.sim.net.peerFor(this.device)}
      if(invite){this.drive.setActive(true,true,invite)}
    })
    this.spot=new Vector3(random()*2-1,1,random()*2-1)
  }
  get play(){return this.drive.play}
  get net(){return this.play.shared}
  get room(){return this.net?.room}
  get(id){return this.panel.querySelector('#'+id)}
  act(f){
    const before=globalThis.sessionStorage
    globalThis.sessionStorage=this.storage
    try{return f()}finally{if(before)globalThis.sessionStorage=before}
  }
  // Buttons a person could reach.
  click(id){
    const b=this.get(id)
    if(b.hidden || b.disabled || !b.onclick)return false
    // Their parents are hidden instead.
    if(['startRound','closeRides','leaveRoom','hostRoom'].includes(id) && this.get('rideMenu').hidden)return false
    if(id==='leaveRoom' && this.get('roomActions').hidden)return false
    if(['retryRound','changeRound','ballot0','ballot1','ballot2','ballot3'].includes(id) && this.get('roundResult').hidden)return false
    if(id==='closeDriveMenu' && this.get('driveMenu').hidden)return false
    this.act(()=>b.onclick())
    return true
  }
  menu(){
    this.click('closeDriveMenu')
    if(this.play.ended && !this.get('roundResult').hidden)this.click('changeRound')
    else if(!this.play.openPopup)this.click('switchRide')
  }
  choose(key,value){
    const b=this.lists['[data-'+key+']'].find(b=>b.dataset[key]===value)
    // Open the part of the menu it is in.
    if(key==='mode')for(const tab of this.lists['[data-tab]'])if(b?.hidden && !tab.disabled)this.act(()=>tab.onclick())
    if(b && !b.disabled && !b.hidden)this.act(()=>b.onclick())
  }
  press(drive,y=0){
    // Wheels steer with the stick, as on the screen.
    const steer=drive==='steer',b=this.lists['[data-drive]'].find(b=>b.dataset.drive===(steer?'move':drive))
    const id=this.sim.pointer++,x=steer?20+70*this.sim.random():55
    if(steer)y=55
    this.act(()=>b.onpointerdown({pointerId:id,clientX:x,clientY:y,preventDefault(){}}))
    this.sim.after(150+this.sim.random()*1500,()=>this.act(()=>b.onpointerup({pointerId:id})))
  }
  tick(t){
    if(this.dead || !this.active || this.hidden)return
    const {net}=this
    this.act(()=>{
      // Depth matching has its own tests. Here an alignment comes up a while
      // after there is a host frame to align to, and it is the right one.
      if(net.guest && !net.fixed && !net.alignment.frame && net.hostFrame && this.tracked){
        if((this.aligning??=t)+400<t){
          const host=this.sim.phones.find(p=>p.room?.host && p.net.hostFrame===net.hostFrame)
          if(host)net.fixed=scaled(relative(this.frame,host.frame),1/net.size)
          this.aligning=undefined
        }
      }else this.aligning=undefined
      down.forward.setPosition(this.spot)
      this.stage.frame(this.drive,t,{transform:{matrix:down.forward.elements},tracked:this.tracked},world,.05)
    })
  }
  die(){
    this.thaw?.()
    for(const p of this.device.peers)p.die()
    // Nothing on this page runs again.
    const room=this.room
    for(const r of [room,this.net?.claim])if(r){clearInterval(r.timer);r.stopped=true}
    this.dead=true
    this.device=this.sim.net.device()
    this.device.run=f=>{this.act(f);return true}
  }
  // The system stops the page without a word. Whatever arrives has to wait.
  freeze(){
    if(this.dead || this.device.frozen)return
    const queue=[],{device}=this,rooms=[this.room,this.net?.claim].filter(Boolean)
    device.frozen=this.hidden=true
    device.run=f=>{queue.push(f);return true}
    for(const r of rooms)r.maintain=()=>{}
    this.thaw=()=>{
      this.thaw=undefined
      device.frozen=false
      for(const r of rooms)delete r.maintain
      if(device!==this.device)return
      device.run=f=>{this.act(f);return true}
      this.hidden=false
      for(const f of queue)this.act(f)
    }
  }
  leaveAR(){this.active=false;this.act(()=>this.drive.setActive(false))}
}
// Two sessions in the same room see the same place with other numbers.
export function relative(a,b){
  const inv=inverse(b),p=project(inv,a)
  return {...p,yaw:angle(a.yaw+inv.yaw)}
}

export async function fuzz(seed,{seconds=70,trace=false,corrupt=0,count=2+seed%3}={}){
  const time=virtualTime()
  let s=seed*48271%2147483647||1
  const random=()=>(s=s*16807%2147483647)/2147483647
  Math.random=random
  const log=[],note=text=>{const line=((time.now-1e6)/1000).toFixed(1)+' '+text;log.push(line);if(trace)console.log(line)}
  const pick=list=>list[Math.floor(random()*list.length)]
  const net=network({latency:10+random()*80,jitter:random()*60,loss:random()*.12,random})
  net.corrupt=corrupt
  net.hold=random()<.5?0:random()*60000
  const sim={random,net,phones:[],pointer:1,after:(ms,f)=>setTimeout(f,ms)}
  const check=(ok,text)=>{if(!ok)throw new Failure('seed '+seed+': '+text+'\n'+state()+'\n'+log.slice(-30).join('\n'))}
  const state=()=>sim.phones.map(p=>[p.name,p.dead?'dead':p.active?'':'out',p.room?(p.room.host?'HOST':'guest')+p.net.slot:'alone','links',p.room?.slots.join()??'',
    'rev',p.net?.revision,p.play.round?.mode??'free','phase',p.net?.phase,'paused',p.net?.paused,p.play.halted?'halted':'',p.play.openPopup?'popup':'',p.play.ended?'ended':'',p.net?.trackingLost?'lost':'',p.get('roomStatus').textContent,p.room?.error??''].join(' ')).join('\n')
  let failure,peace=false
  const guard=f=>(...a)=>{if(!failure)try{f(...a)}catch(e){failure=e}}
  try{
    for(let i=0;i<count;i++)sim.phones.push(new Phone(sim,i))
    const {phones}=sim
    // Phones don't draw in step.
    for(const p of phones)setTimeout(()=>setInterval(guard(()=>p.tick(time.now)),34),random()*34)
    let key
    const host=phones[0]
    host.click('switchRide');host.click('hostRoom');host.click('closeRides')
    key=host.room.key
    note('A hosts, latency '+Math.round(net.latency)+' loss '+net.loss.toFixed(2)+' hold '+Math.round(net.hold))
    for(const p of phones.slice(1))setTimeout(guard(()=>{note(p.name+' joins');p.enter(key)}),500+random()*6000)
    const faults={
      cut:p=>{note(p.name+' loses the network');net.cut(p.device);const d=p.device;setTimeout(()=>{net.heal(d);note(p.name+' network back')},pick([800,4000,9000,20000,35000])*(.5+random()))},
      crash:p=>{note(p.name+' crashes');p.die();setTimeout(guard(()=>{note(p.name+' reloads');p.boot()}),500+random()*25000)},
      out:p=>{note(p.name+' closes AR');p.leaveAR();setTimeout(guard(()=>{if(p.dead)return;note(p.name+' enters AR');p.enter()}),300+random()*20000)},
      hide:p=>{note(p.name+' hides the page');p.act(()=>p.drive.trackingLost());p.hidden=true;setTimeout(()=>{p.hidden=false},500+random()*15000)},
      freeze:p=>{note(p.name+' freezes');p.freeze();const {thaw}=p;setTimeout(guard(()=>{if(p.thaw===thaw){note(p.name+' wakes up');thaw?.()}}),pick([2000,8000,20000,40000])*(.5+random()))},
      blind:p=>{note(p.name+' loses tracking');p.tracked=false;setTimeout(()=>{p.tracked=true},200+random()*5000)},
      leave:p=>{if(!p.room?.host || p.room.slots.length){note(p.name+' leaves');p.menu();p.click('leaveRoom');p.click('closeRides')}},
      weather:()=>{net.latency=pick([5,30,80,200,450]);net.jitter=random()*150;net.loss=random()*random()*.4;note('latency '+net.latency+' loss '+net.loss.toFixed(2))},
      damage:()=>{net.corrupt=.05;note('damaged packets');setTimeout(()=>{if(!peace)net.corrupt=corrupt},4000)}
    }
    const back=p=>{
      if(p.dead || !p.active)return
      // Everyone who knew the room may have left it for good. People would
      // agree on a new one.
      if(p.room && !p.room.error && !(peace && !p.room.host && !p.room.slots.length && (phones.every(q=>!q.room || !q.room.host && !q.net.mayHost) || phones.some(q=>q.room?.host && q.room.key!==p.room.key))))return
      if(p.room && !p.room.error){note(p.name+' gives up');p.menu();p.click('leaveRoom');p.click('closeRides')}
      if(p.room?.error){note(p.name+' gives up: '+p.room.error);p.menu();p.click('leaveRoom');p.click('closeRides')}
      if(!p.get('resumePanel').hidden){note(p.name+' resumes');p.click('resumeRoom')}
      else if(phones.some(q=>q!==p && (q.room?.key===key && (q.room.host || q.net.mayHost || !peace) || q.storage.getItem('xr-play-room')?.includes(key) && (!peace || q.storage.getItem('xr-play-room').includes('"member":true'))))){note(p.name+' joins');p.enter(key)}
      else{note(p.name+' hosts a new room');p.menu();p.click('hostRoom');p.click('closeRides');key=p.room?.key??key}
    }
    const act=p=>{
      if(p.dead || !p.active || p.hidden)return
      const r=random()
      if(r<.45)p.press(['robot','tank'].includes(p.drive.chassis.kind)?'move':pick(['gas','boost','steer','brake']),pick([5,105]))
      else if(r<.62)p.press('shoot')
      else if(r<.68)p.press(pick(['second','second','rope','jump']))
      else if(r<.7)p.act(()=>p.play.pick(Math.floor(random()*6)))
      else if(r<.72)p.click('resetDrive')
      else if(r<.78){if(p.play.openPopup){p.click('closeRides');p.click('closeDriveMenu')}else p.click(pick(['switchRide','driveSettings']))}
      else if(r<.9)p.click('playerReady')
      else if(r<.93)back(p)
      else if(p.room && r<(p.room.host?.965:.945)){
        const mode=pick(modes)
        p.menu()
        p.choose('choice',pick(rideNames));p.choose('mode',mode);p.choose('limit',pick(['30','60']));p.choose('series',pick(['1','3']));p.choose('level',pick(['0','1','2','3']));if(random()<.3)p.choose('rule',pick(['boons','finish','front']));if(random()<.6)p.click('seat'+(1+Math.floor(random()*3)))
        if(random()<.4)p.choose('size',pick(['1','2','3','5']))
        p.click('startRound')
        note(p.name+' starts '+mode+' at size '+p.play.size+' rev '+p.net.revision)
      }else if(r<.98 && p.play.ended)p.click(pick(['retryRound','changeRound','ballot0','ballot1','ballot3']))
      else p.spot.set(random()*3-1.5,1,random()*3-1.5)
    }
    const kinds=Object.keys(faults)
    const sane=()=>{
      for(const p of phones){
        if(p.dead)continue
        const a=p.drive.anchor
        check([a.x,a.y,a.z,p.drive.yaw].every(Number.isFinite),p.name+' position')
        for(const r of p.net?.remotes.values()??[])check(r.pose.position.toArray().every(Number.isFinite),p.name+' remote position')
        const slots=p.room?.slots??[]
        check(new Set(slots).size===slots.length && slots.every(i=>p.room.host?i>0 && i<4:i===0),p.name+' slots '+slots)
        if(p.play.round){
          check(p.play.round.elapsed>=0 && Number.isFinite(p.play.round.elapsed),p.name+' clock '+p.play.round.elapsed)
          check(p.play.round.health>=0 && p.play.round.health<=(p.play.round.mode==='survival'?8:3),p.name+' health')
        }
      }
    }
    let nextFault=8000
    for(let t=0;t<seconds*1000;t+=250){
      await time.run(250)
    if(failure)throw failure
      guard(()=>{for(const p of phones)if(random()<.25)act(p)})()
      if(t>nextFault && t<seconds*1000-3000){
        nextFault=t+random()*9000
        guard(()=>{
          const p=pick(phones),kind=pick(kinds)
          if(!p.dead && p.active && !p.hidden && p.device.up)faults[kind](p)
        })()
      }
    if(failure)throw failure
      sane()
    }
    // Everything works again and everyone wants to play.
    note('--- calm')
    peace=true
    net.latency=30;net.jitter=20;net.loss=.01;net.corrupt=0
    await time.run(46000)
    for(const p of phones){p.thaw?.();net.heal(p.device);p.hidden=false;p.tracked=true}
    const settled=()=>{
      const hosts=phones.filter(p=>p.room?.host)
      if(hosts.length!==1)return hosts.length+' hosts'
      const h=hosts[0]
      if(h.net.party.length!==count-1)return h.name+' sees '+h.net.party.length+' players'
      const seats=phones.map(p=>p.net.slot)
      if(new Set(seats).size!==count)return 'seats '+seats
      for(const p of phones){
        if(p.net.paused)return p.name+' paused'
        if(p.play.size!==h.play.size || p.net.size!==h.net.size || p.net.size!==p.play.size)return p.name+' size'
        if(p.net.revision!==h.net.revision)return p.name+' revision'
        if(p.play.round?.mode!==h.play.round?.mode || p.play.ride!==h.play.ride)return p.name+' mode'
        if(p.net.phase)return p.name+' phase '+p.net.phase
        if(p.play.openPopup || p.play.ended)return p.name+' menu'
        // Guests see the bots of the host as rides like any other.
        const bots=p===h?0:[1,2,3].filter(i=>(h.play.round?.arena.bots??0)&(1<<i)).length
        if(p.net.remotes.size!==count-1+bots)return p.name+' shows '+[...p.net.remotes.keys()]+' rides, bots '+(h.play.round?.arena.bots??0)+' made '+h.play.bots?.seats
      }
      if(!h.play.round)return 'no round'
      return ''
    }
    let why='',calm=0
    for(let t=0;t<120000;t+=500){
      guard(()=>{
        for(const p of phones){
          if(p.dead || !p.active)continue
          if(p.play.ended && p.room?.host){p.click('changeRound');p.click('closeRides')}
          if(p.play.ballot.open && !p.play.ended)p.click('changeRound')
          if(p.play.openPopup && !p.play.ended){p.click('closeRides');p.click('closeDriveMenu')}
          back(p)
          if(!p.drive.position())p.spot.set(random()*2-1,1,random()*2-1)
          p.click('playerReady')
        }
        const h=phones.find(p=>p.room?.host && p.net.party.length===count-1)
        if(h && !h.play.round && !h.net.phase){
          h.menu();h.choose('choice','robot');h.choose('mode','deathmatch');h.choose('limit','240');h.click('startRound')
        }
      })()
      await time.run(500)
    if(failure)throw failure
      sane()
      why=settled()
      calm=why?0:calm+1
      if(calm>=4)break
    }
    check(calm>=4,'never settled: '+why)
    note('settled')
    // They agree on places, scores and time, and the game runs.
    const h=phones.find(p=>p.room.host),before=h.play.round.elapsed,frozen=h.play.round
    await time.run(3000)
    if(failure)throw failure
    if(h.play.round===frozen && !h.play.ended)check(h.play.round.elapsed>before+2 || h.play.round.field.waiting || !h.play.round.started,'clock stands at '+h.play.round.elapsed)
    for(const p of phones){
      if(p===h)continue
      const r=p.play.round
      // A point made this very moment is still on its way.
      check(r.arena.scores.every((n,i)=>Math.abs(n-h.play.round.arena.scores[i])<=6),p.name+' scores '+r.arena.scores+' / '+h.play.round.arena.scores)
      check(Math.abs(r.elapsed-h.play.round.elapsed)<.6,p.name+' clock '+r.elapsed+' / '+h.play.round.elapsed)
      const off=()=>{const seen=h.net.remotes.get(p.net.slot).pose.position,real=project(scaled(relative(p.frame,h.frame),1/h.net.size),p.drive.car.root.position);return Math.hypot(seen.x-real.x,seen.z-real.z)}
      // A game may put everyone on the grid this very moment.
      for(let k=0;k<4 && off()>=.45;k++)await time.run(250)
    if(failure)throw failure
      check(off()<.45,p.name+' stands elsewhere by '+off())
    }
    return {seed,sent:net.sent,lost:net.lost,corrupted:net.corrupted,events:log.length}
  }catch(e){
    if(!(e instanceof Failure)){e.message='seed '+seed+': '+e.message+'\n'+log.slice(-30).join('\n')}
    throw e
  }finally{time.restore();delete globalThis.sessionStorage}
}

if(process.argv[1]?.endsWith('fuzz.mjs')){
  const [runs=20,first=1]=process.argv.slice(2).map(Number)
  let failed=0
  const kinds=new Map()
  for(let seed=first;seed<first+runs;seed++){
    try{await fuzz(seed,{trace:!!process.env.TRACE,corrupt:Number(process.env.CORRUPT??0),seconds:Number(process.env.SECONDS??70)})}
    catch(e){
      failed++
      const kind=e.message.split('\n')[0].replace(/seed \d+: /,'').replace(/-?[\d.]+/g,'#')
      kinds.set(kind,[...(kinds.get(kind)??[]),seed])
      if(failed<=(Number(process.env.SHOW)||1))console.log(e.stack.slice(0,5000))
    }
  }
  console.log((runs-failed)+' of '+runs+' runs recovered')
  for(const [k,seeds] of kinds)console.log(seeds.length+'x '+k+'  seeds '+seeds.slice(0,12))
  process.exitCode=failed?1:0
}
