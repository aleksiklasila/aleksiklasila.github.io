import {Matrix4,Vector3,type Object3D} from 'three'
import {inverse,project,type Frame} from './alignment.ts'
import {Effects} from './fx.ts'
import {teamColors} from './field.ts'
import {Ground,type World} from './ground.ts'
import {boons,freeze,nuke} from './boons.ts'
import {burnReach,bomber,quake,wrecks,zombies} from './horde.ts'
import {guns} from './pieces.ts'
import type {PlayMenu} from './play.ts'
import {amber,club,dash,freeze as redLight,games,potato,red,spots,tower} from './party.ts'
import type {Round} from './round.ts'
import {Sound,type SoundName} from './sound.ts'
import {Tastes} from './taste.ts'
import {medkit} from './royale.ts'
import {crown,Way} from './way.ts'
import {news} from './siege.ts'
import {trickName} from './stunts.ts'
import {brickColors,creepKinds} from './toys.ts'

// A damaged packet can name a kind that doesn't exist.
const body=(kind:string,o:Object3D)=>{const all=kind==='car'?wrecks:zombies;return all[Math.min(all.length-1,o.userData.variant ?? 0)]}
type Kind='walker'|'car'|'creep'|'rocket'|'ball'|'glob'|'bolt'|'island'|'turret'|'ramp'|'tower'|'supply'|'gold'|'ring'|'mine'|'bomb'|'portal'|'dart'|'shell'|'cow'|'grenade'|'acid'|'boon'|'hole'|'void'
type Watched={o:Object3D,kind:Kind,i:number,seen:boolean,at:Vector3,age:number}
const shots:SoundName[]=['shot','heavy','zap','flame','shot','slash','rocket','bounce','bounce','cannon','shot','rocket','frost','zap','rocket']
const solid=new Set<Kind>(['island','turret','ramp','tower'])

// Effects, sound and vibration. Compares the round with the frame before,
// so it works the same for the host, for guests who only get snapshots and
// for practice alone, and the rules never have to know about it.
export class Juice {
  // What the player wants to see and hear.
  tastes=new Tastes()
  fx=new Effects()
  sound=new Sound(this.tastes)
  private scene:Object3D
  private panel:HTMLElement
  private blown:(p:Vector3,radius:number)=>void
  private round?:Round
  private revision=0
  private watched:Watched[]=[]
  private last={points:0,health:3,down:0,out:0,surge:0,serial:0,lives:0,rings:0,seconds:0,goals:0,mine:0,calm:false,beam:'',armor:3,stage:'',mines:0,passed:false,horns:'',act:'walk',hp:0,thud:false,frenzy:false}
  private frame?:Frame
  private seat=0
  private view=new Matrix4()
  private spot=new Vector3()
  private nodes=new Map<string,HTMLElement>()
  private nextPointer=0
  constructor(scene:Object3D,panel:HTMLElement,blown:(p:Vector3,radius:number)=>void){
    this.scene=scene
    this.panel=panel
    this.blown=blown
    this.fx.wanted=kind=>this.tastes.on(kind)
  }
  private el(id:string){
    let e=this.nodes.get(id)
    if(!e)this.nodes.set(id,e=this.panel.querySelector<HTMLElement>('#'+id)!)
    return e
  }
  private show(id:string,on:boolean){
    const e=this.el(id)
    if(e && e.hidden!==!on)e.hidden=!on
  }
  clear(){
    this.fx.clear()
    this.scene.remove(this.fx.root)
    this.round=undefined
    this.show('pointer',false)
    this.way.hide()
    this.scene.remove(this.way.root,...this.crowns)
  }
  // No words in a game. The score jumps, and what happened shows in the room.
  pop(text:string,tone=''){
    const e=this.el('roundHud')
    if(!e?.animate || !this.tastes.on('flash'))return
    e.animate([{transform:'scale(1)',boxShadow:'0 0 0 0 transparent'},{transform:'scale(1.13)',boxShadow:'0 0 0 5px '+(tone==='bad'?'#ff938388':'#ffd76a88'),offset:.25},{transform:'scale(1)',boxShadow:'0 0 0 14px transparent'}],{duration:480,easing:'ease-out'})
  }
  // Floats up from whatever was hit. p is where, in the scan.
  private marks=0
  private lens=new Matrix4()
  private mark(p:Vector3,text:string,tone=''){
    const e=this.el('mark'+(this.marks=(this.marks+1)%6))
    if(!e?.animate || !this.tastes.on('flash'))return
    const q=p.clone().applyMatrix4(this.lens),long=.86*Math.max(this.panel.clientWidth,this.panel.clientHeight)
    if(q.z>-.05)return
    const at=`translate(${(q.x/-q.z*long).toFixed(0)}px,${(-q.y/-q.z*long).toFixed(0)}px) translate(-50%,-50%)`
    e.textContent=text
    e.dataset.tone=tone
    e.animate([{opacity:0,transform:at+' scale(.5)'},{opacity:1,transform:at+' translateY(-12px) scale(1.15)',offset:.18},{opacity:0,transform:at+' translateY(-46px) scale(.9)'}],{duration:760,easing:'ease-out'})
  }
  // Only for those who have the screen read to them.
  banner(text:string,sub=''){
    const e=this.el('banner')
    if(e?.dataset)e.textContent=text+(sub?'. '+sub:'')
  }
  private flash(color:string){
    const e=this.el('vignette')
    if(!e?.animate || !this.tastes.on('flash'))return
    e.style.color=color
    e.animate([{opacity:.6},{opacity:0}],{duration:480,easing:'ease-out'})
  }
  jump(p:Vector3){
    this.attach()
    this.sound.play('jump')
    this.fx.burst(p,{color:0xd7e4ea,accent:0x9fb2c0,count:6,speed:.5,up:.25,size:.012,life:.35},'landing')
  }
  // The harder, the wider.
  land(p:Vector3,speed:number){
    if(speed<1.1)return
    this.attach()
    this.sound.play('land')
    this.fx.ring(p,0xdfeaf0,Math.min(.34,.1+.08*speed),.35,'landing')
    this.fx.burst(p,{color:0xd7e4ea,accent:0x8c9aa5,count:8,speed:.6,up:.2,size:.012,life:.3},'landing')
  }
  // Thrown off a ramp or a spring.
  launch(p:Vector3){
    this.attach()
    this.sound.play('pickup')
    this.fx.burst(p,{color:0xd7e4ea,accent:0x9fb2c0,count:12,speed:.5,up:.25,size:.012,life:.35},'landing')
    this.fx.ring(p,0xffd23f,.25,.35,'landing')
  }
  shell(p:Vector3){
    this.attach()
    this.sound.play('bonus')
    this.fx.ring(p,0x8fdcff,.3,.4)
  }
  steam(p:Vector3){
    this.attach()
    this.fx.burst(p,{color:0xffffff,accent:0xd7e2ea,count:18,speed:.7,up:.9,size:.03,life:.6},'dust')
  }
  slam(p:Vector3){
    this.attach()
    this.sound.play('heavy')
    this.fx.ring(p,0xffd23f,.55,.4)
    this.fx.ring(p,0xffffff,.38,.3)
    this.fx.burst(p,{color:0xd7c7a4,accent:0xffb347,count:26,speed:1.5,up:.6,size:.018,life:.5})
  }
  dust(p:Vector3,yaw:number,boost:boolean){
    this.attach()
    const back=.13
    this.fx.burst({x:p.x+back*Math.sin(yaw),y:p.y+.02,z:p.z+back*Math.cos(yaw)},
      {color:boost?0xffb347:0xc7d2d8,accent:boost?0xff6a3d:0x9aa8b0,count:boost?2:1,speed:.22,up:.3,size:boost?.013:.011,life:.32,gravity:1,spread:.06},'dust')
  }
  sparks(p:Vector3){
    this.attach()
    this.fx.burst({x:p.x,y:p.y+.05,z:p.z},{color:0xbdf6ff,accent:0xffffff,count:2,speed:.5,up:.5,size:.009,life:.25,gravity:1.5,spread:.05},'dust')
  }
  smoke(p:Vector3,yaw:number){
    this.attach()
    this.fx.burst({x:p.x-.075*Math.sin(yaw),y:p.y+.17,z:p.z-.075*Math.cos(yaw)},{color:0xe9eef0,accent:0xa9b4ba,count:2,speed:.1,up:.35,size:.02,life:.8,gravity:-.25,spread:.01},'dust')
  }
  stoke(p:Vector3){
    this.attach()
    this.sound.play('bonus')
    this.fx.burst({x:p.x,y:p.y+.1,z:p.z},{color:0xffb347,accent:0xff5a1f,count:16,speed:.6,up:1.4,size:.014,life:.5})
  }
  // Set down on the starting grid.
  lift(p:Vector3){
    this.attach()
    this.sound.play('land')
    this.fx.ring(p,0x72f1cd,.28,.45)
  }
  boing(p:Vector3){
    this.attach()
    this.sound.play('bounce')
    this.fx.ring(p,0xff8ad1,.24,.3,'landing')
    this.fx.burst({x:p.x,y:p.y+.06,z:p.z},{color:0xff8ad1,accent:0xffffff,count:7,speed:.8,up:.5,size:.012,life:.3},'landing')
  }
  private attach(){if(!this.fx.root.parent)this.scene.add(this.fx.root)}
  private at(p:{x:number,y:number,z:number}){return this.frame?this.spot.copy(project(this.frame,p) as Vector3):this.spot.set(p.x,p.y,p.z)}
  private blast(p:Vector3,radius:number,mine:Vector3|undefined,push=true){
    this.fx.burst(p,{color:0xffa531,accent:0xff5533,count:26,speed:1.5,up:1.5,size:.024,life:.6})
    this.fx.burst(p,{color:0x4a5058,accent:0x2c3238,count:8,speed:.6,up:1,size:.03,life:.8,gravity:.6})
    this.fx.ring(p,0xffe08a,radius*1.4,.4)
    this.sound.play('blast',mine?mine.distanceTo(p):1)
    if(push)this.blown(p,radius)
  }
  private watch(r:Round){
    this.round=r
    const add=(kind:Kind,list:Object3D[])=>{for(const [i,o] of list.entries())this.watched.push({o,kind,i,seen:o.visible,at:o.position.clone(),age:1})}
    this.watched=[]
    const {arsenal:a,siege:s,gear:g}=r
    add('ring',[r.target])
    add('boon',r.boons.orbs);add('void',a.holes.map(h=>h.o))
    add('supply',r.royale.loot.map(l=>l.o))
    add('supply',[r.medkit,...r.crates])
    add('walker',r.bodies.walkers);add('car',r.bodies.cars)
    add('mine',[...g.traps,g.barrel]);add('bomb',[g.bomb])
    for(const kind of ['rocket','ball','glob','bolt','shell','grenade','hole'] as const)add(kind,a.shots.filter(s=>s.kind===kind).map(s=>s.o))
    add('island',a.islands);add('turret',[...a.turrets,...r.horde.coils,...r.horde.burners]);add('acid',r.horde.acid);add('ramp',[...a.ramps,...r.stunts.kickers.map(k=>k.ramp)])
    add('tower',s.towers.flat());add('creep',s.creeps);add('gold',s.gold);add('portal',s.portals)
    add('dart',s.shells.map(s=>s.o))
    if(r.mode==='stunt')add('gold',r.stunts.bricks)
    add('gold',r.railway.loose);add('portal',r.railway.stations);add('cow',r.railway.cows);add('tower',r.rally.slots.map(s=>s.o))
  }
  private compare(r:Round,dt:number,mine:Vector3|undefined,where:(id:number)=>Vector3|undefined){
    const gained=r.points>this.last.points
    // Hundreds of pieces, and most of them stay hidden for the whole round.
    const all=this.watched
    for(let n=0;n<all.length;n++){
      const w=all[n],{o,kind}=w
      if(!o.visible && !w.seen)continue
      const moved=o.visible && w.seen && o.position.distanceToSquared(w.at)>.5**2
      if(w.seen && (!o.visible || moved)){
        const p=this.at(w.at),far=mine?mine.distanceTo(p):1
        if(kind==='walker' || kind==='creep' || kind==='car'){
          const foe=body(kind,o)
          if(kind==='walker' && o.userData.variant===bomber)this.blast(p.clone(),.42,mine)
          const reached=kind==='creep' && w.at.distanceTo(r.siege.core.position)<.3
          if((gained || kind==='creep') && !reached){
            const color=kind==='creep'?creepKinds[r.siege.kindOf(w.i)].color:foe.color,size=kind==='creep'?1:foe.size
            this.fx.burst(p.setY(p.y+.07*size),{color,accent:kind==='car'?0xa5adbc:0x883774,count:size>1.8?60:kind==='car'?22:15,speed:size,up:1.2*size,size:.02*Math.sqrt(size)})
            this.sound.play('splat',far,(.9+Math.random()*.25)/size)
          }
        }else if(kind==='rocket' || kind==='mine' || kind==='bomb' || kind==='shell' || kind==='grenade'){
          if(!moved || kind==='rocket' || kind==='shell' || kind==='grenade')this.blast(p.clone(),kind==='mine'?.5:kind==='bomb'?.6:kind==='shell'?.23:kind==='grenade'?.44:.36,mine,kind!=='shell')
        }else if(kind==='void'){
          this.fx.burst(p,{color:0x9b5cff,accent:0xe9d8ff,count:40,speed:1.7,up:1.2,size:.02,life:.6})
          this.fx.ring(p,0xb98bff,.65,.45)
          this.sound.play('blast',far,.7)
        }else if(kind==='boon' && o.userData.variant>2){
          if([0,1,2,3].some(i=>{const q=i===this.seat?undefined:where(i);return q && q.distanceTo(w.at)<.4}) || mine && mine.distanceTo(p)<.4){
            const {color}=boons[o.userData.variant]
            this.fx.burst(p.setY(p.y+.1),{color,accent:0xffffff,count:22,up:1.5,speed:.8})
            this.sound.play('bonus',far)
            if(o.userData.variant===nuke){this.flash('#fff3b0');this.sound.play('blast',.2,.6);this.fx.ring(p,0xffe14d,1.6,.7)}
            if(o.userData.variant===freeze){this.flash('#bfefff');this.sound.play('frost');this.fx.ring(p,0x9fe8ff,1.6,.7)}
          }
        }else if(kind==='boon'){
          const id=[0,1,2,3].find(i=>r.boons.kind[i]===o.userData.variant && r.boons.left(i,r.elapsed)>boons[o.userData.variant].seconds-1)
          if(id!==undefined){
            const {color,name}=boons[o.userData.variant]
            this.fx.burst(p.setY(p.y+.1),{color,accent:0xffffff,count:18,up:1.4,speed:.7})
            this.fx.ring(p,color,.35,.4)
            this.sound.play('bonus',far)
            if(id===this.seat)this.pop(name)
          }
        }else if(kind==='acid'){
          this.fx.burst(p,{color:0xb9ff3a,accent:0x6ee7a8,count:12,speed:.7,up:.7,size:.014,life:.4})
          this.sound.play('splat',far+.2,1.4)
        }else if(kind==='ball' || kind==='bolt')this.fx.burst(p,{color:kind==='ball'?0xd77bff:0xfff08a,count:5,speed:.6,up:.5,size:.01,life:.25})
        else if(kind==='dart'){
          this.fx.burst(p,{color:w.i<3?0xff9635:0xfff08a,count:w.i<3?14:3,speed:w.i<3?1:.4,up:.7,size:w.i<3?.018:.009,life:.35})
          if(w.i<3){this.fx.ring(p,0xffb347,.3,.35);this.sound.play('splat',far+.4,.6)}
        }else if(kind==='cow'){
          this.fx.burst(p.setY(p.y+.08),{color:0xf7f3ea,accent:0x26222a,count:20,speed:1.1,up:2.4,size:.024,life:.9})
          this.sound.play('moo',far)
        }else if(solid.has(kind)){
          this.fx.burst(p.setY(p.y+.03),{color:brickColors[w.i%5],accent:0xf4f7fa,count:14,speed:.7,up:.8,size:.026,life:.6})
          this.sound.play('crumble',far)
        }else if(kind==='supply' || kind==='gold'){
          const who=mine && mine.distanceTo(p)<.45 || [0,1,2,3].some(i=>{const q=i!==this.seat && where(i);return q && q.distanceTo(w.at)<.45})
          if(who){this.fx.burst(p,{color:kind==='gold'?0xffc21f:o===r.medkit?0x35e2ae:0xffb347,accent:0xffffff,count:12,up:1.3,speed:.5});this.sound.play('pickup',far)}
        }
      }
      if(o.visible && (!w.seen || moved)){
        const p=this.at(o.position),far=mine?mine.distanceTo(p):1
        w.age=0
        if(solid.has(kind)){
          this.fx.burst(p,{color:0xf4f7fa,accent:brickColors[w.i%5],count:8,speed:.6,up:.4,size:.014,life:.35})
          this.sound.play('brick',far,kind==='tower'?.8:1)
        }else if(kind==='rocket' || kind==='grenade' || kind==='hole')this.sound.play('rocket',far,kind==='grenade'?.7:kind==='hole'?.45:1)
        else if(kind==='void'){this.sound.play('warp',far);this.fx.ring(p,0x9b5cff,.8,.6)}
        else if(kind==='acid')this.sound.play('bounce',far,.5)
        else if(kind==='ball')this.sound.play('bounce',far)
        else if(kind==='glob')this.sound.play('bounce',far,.6)
        else if(kind==='bolt' || kind==='dart' && w.i>2)this.sound.play('shot',far+.5,1.3)
        else if(kind==='dart')this.sound.play('heavy',far+.6,.8)
        else if(kind==='shell'){
          this.sound.play('cannon',far)
          this.fx.burst(p,{color:0xffe08a,accent:0xffffff,count:10,speed:.7,up:.4,size:.018,life:.22,gravity:0})
          this.fx.burst(p,{color:0xb9c2c6,count:5,speed:.25,up:.35,size:.026,life:.6,gravity:-.2})
        }
        else if(kind==='walker' || kind==='car')this.fx.ring(p,body(kind,o).color,.17*body(kind,o).size,.5)
        else if(kind==='boon'){this.fx.ring(p,boons[Math.min(boons.length-1,o.userData.variant)].color,.3,.6);this.sound.play('ring',far+.5)}
        else if(kind==='portal')this.fx.ring(p,r.mode==='train'?0x72f1cd:0xff4fa3,.4,.7)
      }
      w.seen=o.visible
      if(!o.visible)continue
      w.at.copy(o.position)
      // Snap into place like a brick.
      if(solid.has(kind) && w.age<1){
        w.age=Math.min(1,w.age+dt/.28)
        const t=w.age-1
        o.scale.setScalar(1+2.4*t*t*t+1.4*t*t)
      }
    }
  }
  private events(play:PlayMenu,r:Round,mine:Vector3|undefined){
    const {last}=this,id=play.shared?.slot??0,a=r.arena
    const beam=r.shot
    if(beam && beam.key!==last.beam){
      const gun=guns[beam.gun],p=this.at(beam.from)
      this.fx.burst(p,{color:gun.color,accent:0xffffff,count:beam.gun===3?5:4,speed:.35,up:.3,size:.013,life:.16,gravity:0})
      this.sound.play(shots[beam.gun]??'shot',mine?mine.distanceTo(p):1)
    }
    last.beam=beam?.key??''
    if(r.rings>last.rings){
      const p=this.at(this.watched[0].at)
      this.fx.burst(p.setY(p.y+.1),{color:0xffbf22,accent:0xfff7ce,count:24,speed:.9,up:1.6,size:.018,life:.7})
      this.fx.ring(p,0xffd76a,.5,.5)
      this.sound.play(r.points-last.points>1?'bonus':'ring')
      if(!r.pvp)this.pop('+'+Math.max(1,r.points-last.points),'gold')
    }
    last.rings=r.rings
    const fresh=a.down&~last.down
    for(let i=0;i<4;i++)if(fresh&(1<<i)){
      const p=i===id?mine?.clone():play.where(i)
      if(p){
        const q=i===id?p:this.at(p).clone()
        this.fx.burst(q.setY(q.y+.12),{color:0xffcb45,accent:0xff6242,count:20,speed:1.1,up:1.2})
        this.fx.ring(q.setY(q.y-.12),0xffcb45,.35)
      }
      if(p && r.mode==='paint'){
        const by=r.turf.whose(i===id && this.frame?project(inverse(this.frame),p):p)
        if(by>=0){
          this.fx.burst(i===id?p:this.at(p).clone(),{color:r.color(by),accent:0xffffff,count:40,speed:1.2,up:1.7,size:.024,life:.7})
          this.sound.play('splat',mine && i!==id?mine.distanceTo(this.at(p)):0)
        }
      }
      if(i===id){this.sound.play('down');this.flash('#ff4a3d')}
    }
    last.down=a.down
    // Back in the game, for everybody to see.
    const free=last.out&~a.out
    for(let i=0;i<4;i++)if(free&(1<<i)){
      const p=i===id?mine?.clone():play.where(i),tone=r.color(i)
      if(p){const q=i===id?p:this.at(p).clone();this.fx.ring(q,tone,.4,.5);this.fx.burst(q.setY(q.y+.1),{color:tone,accent:0xffffff,count:12,speed:.7,up:1.3,size:.014,life:.6})}
      if(i===id)this.sound.play('pickup')
    }
    last.out=a.out
    const own=a.scores[id]
    if(own>last.mine && r.pvp && r.mode!=='paint'){
      this.sound.play('score')
      this.pop('+'+(own-last.mine),'gold')
    }
    last.mine=own
    const goals=r.field.score[0]*100+r.field.score[1]
    if(r.teams && goals!==last.goals && goals>0){
      const team=Math.floor(goals/100)>Math.floor(last.goals/100)?0:1
      const p=this.at(r.field.bases[1-team].position)
      this.fx.burst(p.setY(p.y+.15),{color:teamColors[team],accent:0xffffff,count:60,speed:1.4,up:2.6,size:.02,life:1.3})
      this.sound.play('goal')
      this.banner(r.football?'Goal!':'Captured!',r.field.score.join(' – '))
    }
    last.goals=goals
    if(r.mode==='brawl')this.bout(play,r,mine)
    if(r.mode==='party')this.program(play,r,mine)
    if(r.mode==='royale')this.drop(play,r,mine)
    if(r.course){
      const y=r.rally,mines=y.blown()
      if(mines.length>last.mines)this.blast(this.at(mines.at(-1)!.at).clone(),.3,mine,false)
      last.mines=mines.length
      const left=Math.ceil(y.until-r.elapsed)
      if((y.stage==='ready' || y.stage==='race' && left<=5) && left!==last.seconds && left>0)this.sound.play('tick')
      last.seconds=left
      if(y.passed&(1<<id) && !last.passed && y.stage==='race'){
        this.sound.play('ring')
        const p=this.at(y.via.position)
        this.fx.burst(p.setY(p.y+.2),{color:0x3fa7ff,accent:0xffffff,count:18,speed:.9,up:1.3,size:.016,life:.6})
      }
      last.passed=!!(y.passed&(1<<id))
      if(y.stage!==last.stage && r.mode==='rally'){
        if(y.stage==='build'){this.sound.play('wave')}
        else if(y.stage==='race'){this.sound.play('bonus');this.banner('Go!')}
        else if(y.stage==='result'){
          const first=y.places.indexOf(1)
          this.sound.play(first<0?'over':'goal')
          this.banner(first<0?'Nobody made it':a.name(first)+(a.practice && !first?' win in ':' wins in ')+y.time.toFixed(1)+' s'+(y.heat>1 && y.time<=y.best?' · Fastest yet':''),a.standings)
          if(first>=0){const p=this.at(y.finish.position);this.fx.burst(p.setY(p.y+.35),{color:0xffd23f,accent:0xffffff,count:50,speed:1.2,up:2,size:.018,life:1.2})}
        }
        last.stage=y.stage
      }
    }
    if(r.mode==='train'){
      const horns=r.railway.horns.join('')
      if(last.horns && horns!==last.horns)for(let i=0;i<4;i++)if(horns[i]!==last.horns[i]){
        const p=i===id?mine:play.where(i)
        this.sound.play('whistle',p && mine?mine.distanceTo(i===id?p:this.at(p)):1,1-.07*i)
        if(p)this.fx.ring(i===id?p:this.at(p).clone(),0xffffff,.5,.45)
      }
      last.horns=horns
    }
    if(r.ride==='tank' && r.pvp){
      const plates=r.armor[id]
      if(plates<last.armor){this.sound.play('clang');this.flash('#ff9a3d')}
      last.armor=plates
    }
    if(r.health<last.health && r.mode==='survival'){this.sound.play('hurt');this.flash('#ff4a3d')}
    last.health=r.health
    if(r.mode==='survival' && r.started)this.horde(r,mine)
    if(r.mode==='siege'){
      const s=r.siege
      if(s.lives<last.lives){
        this.sound.play('hurt');this.flash('#ff4fa3')
        const p=this.at(s.core.position)
        this.fx.burst(p.setY(p.y+.15),{color:0x62f5dc,accent:0xffffff,count:18,speed:.9,up:1})
      }
      last.lives=s.lives
      const calm=s.nextAt>0
      if(calm && !last.calm && s.wave){this.sound.play('bonus')}
      last.calm=calm
    }
    if(r.frenzy && !last.frenzy && !r.finished){this.sound.play('wave');this.banner('Last 30 seconds','Everything counts double')}
    last.frenzy=r.frenzy
    const surge=r.surge
    if(surge>last.surge && r.started){
      this.sound.play('wave')
      this.banner('Wave '+surge,r.mode==='siege'?news(surge):r.horde.news(r.ride==='crawler',r.ride!=='tank')??'')
    }
    if(r.started)last.surge=surge
    if(r.stunts.serial!==last.serial){
      const t=r.stunts.last
      if(t.id===id){
        this.pop((t.dared?'Dare! ':'')+trickName(t)+(t.points?' +'+t.points:''),t.clean?'gold':'bad')
        this.sound.play(t.clean?t.dared || t.hoop || r.stunts.combo[id]>2?'bonus':'score':'over')
        if(mine && t.clean)this.fx.burst(mine,{color:0xffd23f,accent:0xff7a2f,count:20,speed:1,up:1.4})
      }
    }
    last.serial=r.stunts.serial
    if(r.timed && r.started){
      const left=Math.ceil(r.limit+r.field.began-r.elapsed)
      if(left!==last.seconds && left<=5 && left>0)this.sound.play('tick',0,left===1?1.5:1)
      last.seconds=left
    }
    last.points=r.points
  }
  // A blow that landed on this ride.
  thump(p:Vector3,force:number){
    this.attach()
    this.sound.play(force>1.4?'heavy':'hit')
    this.flash(force>1.4?'#ff4a3d':'#ffb347')
    this.fx.burst({x:p.x,y:p.y+.16,z:p.z},{color:0xffe08a,accent:0xffffff,count:force>1.4?22:9,speed:1,up:.8,size:.016,life:.35,gravity:1.5})
  }
  private bouts={stage:'',no:0,out:0,shoves:[0,0,0,0],holder:[-1,-1,-1,-1],jabs:[0,0,0,0],seconds:0}
  private bout(play:PlayMenu,r:Round,mine:Vector3|undefined){
    const y=r.brawl,last=this.bouts,id=play.shared?.slot??0,a=r.arena,left=Math.ceil(y.until-r.elapsed)
    const spot=(i:number)=>{const p=i===id?mine:play.where(i);return p && (i===id?p.clone():this.at(p).clone())}
    if(y.stage!==last.stage || y.no!==last.no){
      if(y.stage==='ready'){this.sound.play('wave');this.banner(y.arena.name,y.no===y.total && y.total>1?'Last round':'Round '+y.no)}
      else if(y.stage==='play'){this.sound.play('bonus');this.banner('Fight!')}
      else if(y.stage==='result'){
        const alone=!(y.playing&(y.playing-1)),first=[0,1,2,3].filter(i=>y.places[i]===1),won=alone?y.earned>0:y.places[id]===1
        this.sound.play(won?'goal':'over')
        this.banner(alone?y.earned>4?'Perfect!':y.earned?'Well done':'Try again':first.length!==1?'A draw':won?a.practice?'You win!':'Last one standing!':a.name(first[0])+' wins!',alone?'+'+y.earned:a.standings)
        if(won && mine)this.fx.burst({x:mine.x,y:mine.y+.25,z:mine.z},{color:0xffd23f,accent:0xffffff,count:50,speed:1.2,up:2,size:.018,life:1.2})
      }
      Object.assign(last,{stage:y.stage,no:y.no,out:y.out,shoves:y.shoves.map(s=>s.serial),holder:[...y.holder],jabs:[...y.jabs]})
    }
    if(y.stage==='ready' && left!==last.seconds && left>0)this.sound.play('tick')
    last.seconds=left
    if(y.stage==='play' || y.out!==last.out)for(let i=0;i<4;i++){
      const p=spot(i)
      if(y.out&~last.out&(1<<i)){
        const q=p??this.at(y.center).clone(),wet=y.arena.sea==='water',hot=y.arena.sea==='lava'
        this.fx.burst(q,{color:wet?0xd9f4ff:hot?0xff7a1f:0xffcb45,accent:wet?0x3fa7ff:hot?0xffd23f:0xff6242,count:34,speed:.9,up:2.2,size:.02,life:.8})
        this.fx.ring(q,wet?0xd9f4ff:hot?0xffa531:0xffcb45,.45,.5)
        this.sound.play(i===id?'down':wet?'land':'crumble',i===id || !mine?0:mine.distanceTo(q))
        if(i===id)this.flash('#ff4a3d')
      }
      if(!p || i===id && y.shoves[i].serial!==last.shoves[i])continue
      if(y.shoves[i].serial!==last.shoves[i]){
        const f=Math.hypot(y.shoves[i].x,y.shoves[i].z)
        this.sound.play(f>1.4?'heavy':'hit',mine?mine.distanceTo(p):1)
        this.fx.burst(p.setY(p.y+.16),{color:0xffe08a,accent:0xffffff,count:f>1.4?18:8,speed:.9,up:.7,size:.015,life:.3,gravity:1.5})
      }
      if(y.jabs[i]!==last.jabs[i])this.sound.play('jump',mine && i!==id?mine.distanceTo(p):0,1.5)
      if(y.holder[i]>=0 && last.holder[i]!==y.holder[i]){
        this.sound.play('pickup',mine && i!==id?mine.distanceTo(p):0,i===id?.7:1)
        if(i===id)this.flash('#ff4a3d')
      }
    }
    last.out=y.out
    last.shoves=y.shoves.map(s=>s.serial);last.holder=[...y.holder];last.jabs=[...y.jabs]
  }
  // Points before this game.
  private was=0
  private party={stage:'',out:0,holder:-1,seconds:0,gone:0,gold:0,cue:0}
  private program(play:PlayMenu,r:Round,mine:Vector3|undefined){
    const y=r.party,last=this.party,id=play.shared?.slot??0,a=r.arena,left=Math.ceil(y.until-r.elapsed)
    if(y.stage!==last.stage){
      if(y.stage==='vote'){this.sound.play('wave')}
      else if(y.stage==='ready')this.banner(games[y.game].name,games[y.game].info)
      else if(y.stage==='play'){this.sound.play('bonus');this.banner('Go!');this.was=r.arena.scores[id]}
      else if(y.stage==='result'){
        const first=[0,1,2,3].filter(i=>y.places[i]===1)
        const alone=!(y.playing&(y.playing-1)),points=y.game===dash?r.arena.scores[id]-this.was:y.earned
        this.sound.play(alone?points>2?'goal':points?'score':'over':y.places[id]===1?'goal':first.length?'score':'over')
        if(alone)this.banner(points>4?'Perfect!':points>2?'Well done':points?'Not bad':'Try again','+'+points)
        else this.banner(!first.length?'Nobody made it':first.length>1?'Shared first place':a.name(first[0])+(a.practice && !first[0]?' win!':' wins!'),a.standings)
        if((alone?points>4:y.places[id]===1) && mine)this.fx.burst({x:mine.x,y:mine.y+.25,z:mine.z},{color:0xffd23f,accent:0xffffff,count:50,speed:1.2,up:2,size:.018,life:1.2})
      }
      last.stage=y.stage
      last.out=0
      last.holder=-1
      last.gone=0
      last.gold=0
    }
    if(left!==last.seconds && left>0 && (y.stage==='ready' || y.stage==='vote' && left<=3 || y.stage==='play' && (left<=5 && y.game!==tower || y.game===potato && y.holder>=0)))this.sound.play('tick')
    last.seconds=left
    if(y.stage!=='play')return
    const fresh=y.out&~last.out
    for(let i=0;i<4;i++)if(fresh&(1<<i)){
      const p=i===id?mine:play.where(i)
      const q=p && (i===id?p.clone():this.at(p).clone())
      if(y.game===potato && q)this.blast(q,.45,mine,false)
      else if(q)this.fx.burst(q,{color:0xffcb45,accent:0xff6242,count:18,speed:1,up:1.1})
      if(i===id){this.sound.play('down');this.flash('#ff4a3d')}
    }
    last.out=y.out
    if(y.holder!==last.holder){
      if(y.holder===id){this.sound.play('hurt');this.flash('#ff4a3d')}
      else if(last.holder===id && y.holder>=0){this.sound.play('score');this.pop('Passed on!','gold')}
      last.holder=y.holder
    }
    if(y.game===tower){
      let gone=0
      for(const t of y.tile)if(t===2)gone++
      if(gone>last.gone)this.sound.play('crumble',.8,1.1+.3*Math.random())
      last.gone=gone
    }
    const cue=y.game===spots?Number(y.lit(r.elapsed)):y.game===redLight?y.signal(r.elapsed):0
    if(cue!==last.cue){
      if(y.game===spots && cue)this.sound.play('bonus')
      if(y.game===redLight)this.sound.play(cue===red?'down':cue===amber?'tick':'pickup')
      last.cue=cue
    }
    if(y.found[id]<last.gold)this.pop('−'+(last.gold-y.found[id]),'bad')
    if(y.found[id]>last.gold){this.sound.play('pickup');this.pop('+'+(y.found[id]-last.gold),'gold')}
    last.gold=y.found[id]
  }
  private fight={stage:'',no:0,hp:[100,100,100,100],out:0,phase:0,tick:0,gliding:0,shut:false}
  private drop(play:PlayMenu,r:Round,mine:Vector3|undefined){
    const y=r.royale,last=this.fight,id=play.shared?.slot??0,a=r.arena,now=r.elapsed
    const spot=(i:number)=>{const p=i===id?mine:play.where(i);return p && (i===id?p.clone():this.at(p).clone())}
    if(y.stage!==last.stage || y.no!==last.no){
      if(y.stage==='plane'){this.sound.play('wave');this.banner(y.total>1?'Round '+y.no:'Last one standing','Jump out and find a gun')}
      if(y.stage==='result'){
        const first=[0,1,2,3].find(i=>y.places[i]===1),won=y.places[id]===1
        this.sound.play(won?'goal':'over')
        this.banner(first===undefined?'Nobody made it':won?'Last one standing!':a.name(first)+' wins',a.standings)
        if(won && mine)this.fx.burst({x:mine.x,y:mine.y+.25,z:mine.z},{color:0xffd23f,accent:0xffffff,count:50,speed:1.2,up:2,size:.018,life:1.2})
      }
      Object.assign(last,{stage:y.stage,no:y.no,hp:y.hp.map((n,i)=>n+y.armor[i]),out:y.out,phase:y.phase,gliding:y.gliding})
    }
    if(!y.live)return
    for(let i=0;i<4;i++){
      const loss=last.hp[i]-y.hp[i]-y.armor[i],fell=(y.out&~last.out)&(1<<i),p=loss>0 || fell?spot(i):undefined
      if(fell){
        if(p)this.fx.burst(p.setY(p.y+.1),{color:0x5fd6ff,accent:0xffffff,count:34,speed:1.1,up:1.6,size:.018,life:.8})
        this.sound.play(i===id?'down':'splat',i===id?0:.4)
        if(i===id){this.flash('#ff4a3d');this.banner('You’re out','Drop bombs on the others')}
      }else if(loss>0 && p){
        if(i===id){
          // The circle hurts all the time. A pulse a second is enough.
          if(loss>1.5 || now>last.tick+.8 || now<last.tick){last.tick=now;this.flash('#ff4a3d');this.sound.play('hurt')}
        }else{
          this.fx.burst(p.setY(p.y+.12),{color:0xff5a3d,accent:0xffffff,count:Math.min(12,3+Math.round(loss/3)),speed:.6,up:.6,size:.012,life:.3})
          // The circle nibbles. Only hits get a number.
          if(loss>=1.5)this.mark(p.setY(p.y+.16),String(Math.round(loss)))
          this.sound.play('hit',mine?mine.distanceTo(p):1)
        }
      }else if(loss<-5 && i===id)this.pop('+'+Math.round(-loss),'gold')
      last.hp[i]=y.hp[i]+y.armor[i]
    }
    if((y.gliding&~last.gliding)&(1<<id))this.sound.play('rope')
    if(y.phase>last.phase){this.sound.play('wave');this.banner('Circle '+(y.phase+1),'Supplies coming down')}
    const shut=now>y.closes && now<y.closed
    if(shut && !last.shut)this.sound.play('roar',.8,1.6)
    Object.assign(last,{out:y.out,phase:y.phase,gliding:y.gliding,shut})
  }
  // Bosses, fire and frost.
  private horde(r:Round,mine:Vector3|undefined){
    const {horde:h}=r,{last}=this,boss=h.boss<0?undefined:r.ride==='crawler'?h.cars[h.boss].o:h.bodies[h.boss].o
    if(h.calm && !last.calm){this.sound.play('bonus')}
    last.calm=h.calm
    const far=boss && mine?mine.distanceTo(this.at(boss.position)):1
    const act=h.boss<0?'walk':h.act
    if(act!==last.act){
      if(act==='aim' || act==='call' || act==='charge')this.sound.play('roar',far*.5,act==='charge'?1.4:1)
      last.act=act
      last.thud=false
    }
    if(boss && act==='stomp' && !last.thud && r.elapsed-h.since>quake.wait){
      last.thud=true
      this.sound.play('cannon',far*.5,.7)
      this.fx.burst(this.at(boss.position),{color:0xc7b299,accent:0x8c7a66,count:26,speed:1.2,up:.8,size:.018,life:.5})
    }
    const hp=boss?h.hp/h.full:0
    if(boss && hp<last.hp-.001){
      this.fx.burst(this.at(boss.position).setY(this.at(boss.position).y+.25),{color:0xffffff,accent:0xff5a3d,count:5,speed:.7,up:.6,size:.014,life:.3})
      this.sound.play('splat',far+.3,.6)
      const loss=Math.round((last.hp-hp)*100)
      if(loss)this.mark(this.at(boss.position).clone().setY(this.at(boss.position).y+.45),'−'+loss+' %','gold')
    }
    last.hp=hp
    const foes=r.ride==='crawler'?r.bodies.cars:r.bodies.walkers
    for(const b of h.burners)if(b.visible && foes.some(o=>o.visible && o.position.distanceTo(b.position)<burnReach)){
      const yaw=b.userData.head!.rotation.y,p=this.at(b.position)
      this.fx.burst({x:p.x-.2*Math.sin(yaw),y:p.y+.12,z:p.z-.2*Math.cos(yaw)},{color:0xff7629,accent:0xffd23f,count:2,speed:.5,up:.3,size:.022,life:.3,gravity:-.4,spread:.09})
      if(Math.random()<.12)this.sound.play('flame',mine?mine.distanceTo(p)+.4:1)
    }
    if(h.cold)for(const [i,o] of foes.entries())if(o.visible && h.cold&(1<<i) && Math.random()<.25){
      const p=this.at(o.position)
      this.fx.burst({x:p.x,y:p.y+.12,z:p.z},{color:0xdff6ff,accent:0x8fe9ff,count:1,speed:.2,up:.2,size:.012,life:.5,gravity:.3,spread:.1})
    }
  }
  private way=new Way()
  private crowns=[0,1,2,3].map(crown)
  // Where to go right now, if there is one place. The rest is up to everyone.
  private duty(play:PlayMenu,r:Round,mine:Vector3):Vector3|undefined{
    const id=play.shared?.slot??0
    if(play.down || play.halted || r.finished || !r.started)return
    if(r.arena.walking(id))return r.camp(id)
    if(r.mode==='hill' || r.mode==='trial' || r.mode==='race')return this.goal(play,r,mine)?.p
    if(r.course)return this.goal(play,r,mine)?.p
    if(r.mode==='flag' && r.field.stands)return this.goal(play,r,mine)?.p
    if(r.mode==='party' && r.party.game===spots)return this.goal(play,r,mine)?.p
    if(r.mode==='royale'){const g=this.goal(play,r,mine);return g && g.tone!=='bad' && !r.royale.has(r.royale.gliding|r.royale.aboard,id)?g.p:undefined}
    if(r.mode==='train' && r.railway.cars[id]>2)return this.goal(play,r,mine)?.p
    if(r.mode==='survival' && r.health<=1 && r.medkit.visible)return r.medkit.position
    if(r.mode==='stunt' && !r.points)return this.goal(play,r,mine)?.p
  }
  private lead(dt:number,play:PlayMenu,ride:Vector3,map:World){
    const r=this.round!,own=this.frame?ride.clone().copy(project(inverse(this.frame),ride) as Vector3):ride,to=this.duty(play,r,own)
    if(to && !this.way.root.parent)this.scene.add(this.way.root)
    this.way.show(dt,performance.now()/1000,ride,to && this.at(to).clone(),map,r.arena.walking(play.shared?.slot??0)?.24:.35)
  }
  // Whoever leads wears a crown, and so does whoever has won.
  private honor(play:PlayMenu,r:Round,mine:Vector3|undefined){
    const id=play.shared?.slot??0,s=r.arena.scores,top=Math.max(...s),first=s.filter(n=>n===top).length===1 && top>0 && r.pvp && !r.sided && !r.teams?s.indexOf(top):-1
    const stage=r.mode==='party'?r.party:r.mode==='brawl'?r.brawl:r.mode==='royale'?r.royale:r.mode==='rally'?r.rally:undefined
    for(const [i,o] of this.crowns.entries()){
      const on=stage?.stage==='result'?stage.places[i]===1:i===first,q=on?i===id?mine:play.where(i):undefined
      o.visible=!!q
      if(!q)continue
      if(!o.parent)this.scene.add(o)
      o.position.copy(i===id?q:this.at(q)).y+=(r.ride==='robot'?.33:.27)+.01*Math.sin(r.elapsed*4)
      o.rotation.y=r.elapsed*1.5
    }
  }
  // What to walk toward, when it isn't in view.
  private goal(play:PlayMenu,r:Round,mine:Vector3){
    const near=(list:Object3D[])=>list.filter(o=>o.visible).sort((a,b)=>a.position.distanceToSquared(mine)-b.position.distanceToSquared(mine))[0]
    const seat=play.shared?.slot??0,camp=r.arena.walking(seat) && r.camp(seat)
    if(camp)return {p:camp,tone:'me'}
    if(r.mode==='hill' && r.hill.placed && !(r.hill.inside&(1<<seat)))return {p:r.hill.castle.position,tone:'gold'}
    if(r.target.visible)return {p:r.target.position,tone:'gold'}
    if(r.mode==='survival'){
      const e=near([...r.bodies.walkers,...r.bodies.cars])
      return e && {p:e.position,tone:'bad'}
    }
    if(r.mode==='siege'){
      const s=r.siege,e=s.creeps.filter(o=>o.visible).sort((a,b)=>a.position.distanceToSquared(s.core.position)-b.position.distanceToSquared(s.core.position))[0]
      return s.placed?{p:(e??s.core).position,tone:e?'bad':'mint'}:undefined
    }
    if(r.mode==='paint' || r.mode==='tron')return
    if(r.mode==='party' && !r.course){
      const y=r.party,id=play.shared?.slot??0
      if(y.stage!=='play' || !y.alive(id))return
      if(y.golden){const o=near(y.coins);return o && {p:o.position,tone:'gold'}}
      if(y.game===spots){
        const free=[0,1,2].filter(i=>i<y.count && !(y.taken&(1<<i))).map(i=>y.spot(i))
        const p=y.lit(r.elapsed)?free.sort((a,b)=>a.distanceToSquared(mine)-b.distanceToSquared(mine))[0]:undefined
        return p && {p,tone:'gold'}
      }
      if(y.game===club)return {p:y.center,tone:'mint'}
      if(y.game!==potato)return
      const them=y.holder===id?[0,1,2,3].filter(i=>i!==id && y.alive(i)):[y.holder]
      const p=them.flatMap(i=>play.where(i)??[]).sort((a,b)=>a.distanceToSquared(mine)-b.distanceToSquared(mine))[0]
      return p && {p,tone:y.holder===id?'gold':'bad'}
    }
    if(r.mode==='royale'){
      const y=r.royale,id=play.shared?.slot??0
      if(!y.fights(id))return
      if(r.elapsed<y.closed && y.outside(mine,y.to)>0)return {p:new Vector3(y.to.x,y.center.y,y.to.z),tone:'mint'}
      if(y.gun(id)===5 && y.other(id)<0){const o=near(y.loot.filter(l=>l.kind<medkit && !l.falling).map(l=>l.o));return o && {p:o.position,tone:'gold'}}
      const p=[0,1,2,3].filter(i=>i!==id && y.fights(i)).flatMap(i=>play.where(i)??[]).sort((a,b)=>a.distanceToSquared(mine)-b.distanceToSquared(mine))[0]
      return p && {p,tone:'bad'}
    }
    if(r.course)return r.rally.stage==='race' && !r.rally.places[play.shared?.slot??0]?{p:r.rally.goal(play.shared?.slot??0).position,tone:r.rally.goal(play.shared?.slot??0)===r.rally.finish?'gold':'mint'}:undefined
    if(r.mode==='train'){
      const full=r.railway.cars[play.shared?.slot??0]>2,o=near(full?r.railway.stations:r.railway.loose)??near(r.railway.stations)
      return o && {p:o.position,tone:full?'mint':'gold'}
    }
    if(r.mode==='brawl')return
    if(r.mode==='stunt'){const k=near(r.stunts.kickers.map(k=>k.ramp));return k && {p:k.position,tone:'gold'}}
    if(r.football)return r.field.ball.visible?{p:r.field.ball.position,tone:'mint'}:undefined
    if(r.mode==='flag' && r.field.stands){
      const id=play.shared?.slot??0,team=r.arena.team(id),mineToo=r.field.owners[1-team]===id
      return {p:mineToo?r.field.bases[team].position:r.field.flags[1-team].position,tone:'mint'}
    }
    const id=play.shared?.slot??0
    const rivals=[0,1,2,3].filter(i=>i!==id).flatMap(i=>{const p=play.where(i);return p?[p]:[]})
    const p=rivals.sort((a,b)=>a.distanceToSquared(mine)-b.distanceToSquared(mine))[0]
    return p && {p,tone:'bad'}
  }
  private point(play:PlayMenu,matrix:ArrayLike<number>,mine:Vector3){
    const e=this.el('pointer'),r=this.round
    if(!e?.animate)return
    if(play.openPopup){this.show('pointer',false);return}
    // Camera space, with -Z ahead. AR phones see about 60 degrees along the
    // long side of the screen.
    this.view.fromArray(matrix).invert()
    const w=this.panel.clientWidth,h=this.panel.clientHeight,long=Math.max(w,h)
    const look=(q:Vector3)=>{
      const p=q.clone().applyMatrix4(this.view),depth=Math.max(.05,-p.z),x=p.x/depth*long*.86,y=-p.y/depth*long*.86
      return {p,x,y,inside:p.z<-.1 && Math.abs(x)<w*.46 && Math.abs(y)<h*.44}
    }
    // One's own ride comes first. Nobody can steer what they can't find.
    let seen=look(mine),tone='me'
    if(seen.inside){
      // Everything in the round is in its own frame, for a guest as well.
      // The arrows on the floor lead there already.
      const goal=r && r.started && !this.way.root.visible && this.goal(play,r,this.frame?mine.clone().copy(project(inverse(this.frame),mine) as Vector3):mine)
      if(goal){seen=look(this.at(goal.p).clone());tone=goal.tone}
    }
    this.show('pointer',!seen.inside)
    if(seen.inside)return
    const {p,x,y}=seen,a=p.z<-.1?Math.atan2(y,x):Math.atan2(-p.y,p.x),r0=.3*Math.min(w,h)
    if(e.dataset.tone!==tone)e.dataset.tone=tone
    e.style.setProperty('--turn',(-a).toFixed(3)+'rad')
    e.style.transform=`translate(${(Math.cos(a)*r0).toFixed(1)}px,${(Math.sin(a)*r0).toFixed(1)}px) rotate(${a.toFixed(3)}rad)`
  }
  update(dt:number,play:PlayMenu,matrix:ArrayLike<number>,ride:{position:Vector3}|undefined,map:World,local?:Frame){
    const r=play.round
    this.frame=local
    this.lens.fromArray(matrix).invert()
    if(r && (r!==this.round || play.revision!==this.revision)){
      this.revision=play.revision
      this.watch(r)
      this.party={stage:'',out:0,holder:-1,seconds:0,gone:0,gold:0,cue:0}
      this.last={points:r.points,health:r.health,down:r.arena.down,out:r.arena.out,surge:0,serial:r.stunts.serial,lives:r.siege.lives,rings:r.rings,seconds:0,
        goals:r.field.score[0]*100+r.field.score[1],mine:r.arena.scores[play.shared?.slot??0],calm:true,beam:'',armor:3,stage:'',mines:0,passed:false,horns:'',act:'walk',hp:0,thud:false,frenzy:r.frenzy}
    }
    if(!r)this.round=undefined
    if(r){
      this.attach()
      this.seat=play.shared?.slot??0
      this.compare(r,dt,ride?.position,id=>play.where(id))
      this.events(play,r,ride?.position)
      this.honor(play,r,ride?.position)
    }else for(const o of this.crowns)o.visible=false
    if(r && ride && !play.openPopup && this.tastes.on('arrows'))this.lead(dt,play,ride.position,map)
    else this.way.hide()
    const now=performance.now()
    if(now>=this.nextPointer){
      this.nextPointer=now+50
      if(ride)this.point(play,matrix,ride.position)
      else this.show('pointer',false)
    }
    const spots:{x:number,y:number,z:number,size:number}[]=[]
    const drop=(p:{x:number,y:number,z:number},size:number)=>{
      const y=map instanceof Ground?map.height(p.x,p.z,p.y-1.3,p.y+.06)??p.y:p.y
      spots.push({x:p.x,y,z:p.z,size:size*(1-.35*Math.min(1,(p.y-y)*1.4))})
    }
    if(ride && r){
      // A shadow tells where something in the air comes down.
      for(const o of [...r.horde.acid,r.gear.bomb])if(o.visible)drop(this.at(o.position),.06)
      for(const o of [...r.bodies.walkers,...r.bodies.cars])if(o.visible)drop(this.at(o.position),.11*((r.ride==='crawler'?wrecks:zombies)[o.userData.variant ?? 0]?.size??1)+.03)
      if(r.mode==='siege')for(const [i,o] of r.siege.creeps.entries())if(o.visible)drop(this.at(r.siege.kindOf(i)===3?{...o.position,y:o.position.y+.05}:o.position),.085*o.scale.x)
      if(r.field.ball.visible)drop(this.at(r.field.ball.position),.09)
    }
    if(this.fx.root.parent){
      this.fx.shadows(spots)
      this.fx.update(dt)
      if(this.fx.idle && !r)this.scene.remove(this.fx.root)
    }
  }
}
