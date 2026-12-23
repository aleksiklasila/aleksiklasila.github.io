// Plays the games through the same buttons as a person: a stick, pedals and
// a phone that has to be pointed. It walks behind its ride in a furnished
// room and tells how each game went.
//
//   node --experimental-strip-types tests/pilot.mjs [modes] [rounds]
//
// LEVEL=0 to 3 sets how strong the others are: match, easy, medium, hard.
// TEAMS=1 plays two against two where that is a choice.
// TRACE=1 prints everything the screen says.
import {Matrix4,Scene,Vector3} from 'three'
import {TrailDrive} from '../src/drive.ts'
import {rides} from '../src/chassis.ts'
import {Site} from '../src/site.ts'
import {garage,modes} from '../src/round.ts'
import {guns} from '../src/pieces.ts'
import {towerKinds} from '../src/toys.ts'
import {panelFor} from './fuzz.mjs'
import {room} from './room.mjs'
import {virtualTime} from './virtual.mjs'

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
// A sofa, a table, a low box and a cupboard along the walls of a living room.
export const home=[[-2.4,.8,-1.7,2,.42],[.5,-1.9,1.5,-1.3,.72],[1.5,.9,1.9,1.3,.3],[-.6,-2.5,.2,-2.1,1.7]]

export class Pilot{
  constructor({boxes=home,half=2.5,world=room(half,boxes),eye,gaze}={}){
    const {panel,lists}=panelFor()
    panel.clientWidth=360;panel.clientHeight=740
    this.panel=panel;this.lists=lists
    globalThis.window={addEventListener(){}}
    this.drive=new TrailDrive(new Scene(),panel)
    delete globalThis.window
    globalThis.sessionStorage={getItem:()=>null,setItem(){},removeItem(){}}
    this.world=world
    this.site=new Site(this.world,.05)
    this.drive.setActive(true,true)
    this.eye=new Vector3(0,1.45,1);this.gaze=new Vector3(0,0,0)
    if(eye){this.eye.copy(eye);this.gaze.copy(gaze)}
    this.matrix=new Matrix4()
    this.keys=new Map();this.pointer=1
    this.time=0
    this.mind={id:0,side:1,wishAt:0,pose:{position:new Vector3(),yaw:0,ride:'robot',motion:{}},aim:new Vector3(),nextShot:0}
    this.said=new Map();this.stuck=0;this.moved=new Vector3();this.movedAt=0
  }
  get r(){return this.drive.play.round}
  get me(){return this.drive.car.root.position}
  get(id){return this.panel.querySelector('#'+id)}
  button(drive){return this.lists['[data-drive]'].find(b=>b.dataset.drive===drive)}
  hold(drive,on,x=0,y=0){
    const b=this.button(drive),id=this.keys.get(drive),at={clientX:55+32*x,clientY:55+32*y,preventDefault(){}}
    if(on && id===undefined){
      const pointerId=this.pointer++
      this.keys.set(drive,pointerId)
      b.onpointerdown({pointerId,...at})
    }else if(on)b.onpointermove?.({pointerId:id,...at})
    else if(id!==undefined){this.keys.delete(drive);b.onpointerup({pointerId:id})}
  }
  tap(drive){
    // Whichever hand has that at the moment.
    if(['trap','grenade','pass','rope','power'].includes(drive)){
      const {first,second,line}=this.drive.play,does=h=>h && !h.off && !(h.wait>0) && (drive==='power'?h.own:drive==='rope'?h.own && /Rope|Let go/.test(h.label):h.action===drive)
      const own=['robot','tank'].includes(this.drive.chassis.kind) && does(line)
      if(!own && !does(first) && !does(second))return false
      drive=own?'rope':does(first)?'shoot':'second'
    }
    this.hold(drive,true);this.hold(drive,false)
    return true
  }
  choose(key,value){
    const b=this.lists['[data-'+key+']'].find(b=>b.dataset[key]===value)
    if(key==='mode')for(const tab of this.lists['[data-tab]'])if(b.hidden)tab.onclick()
    b.onclick()
  }
  start(mode,ride,{limit='120',series,level=process.env.LEVEL,teams=process.env.TEAMS}={}){
    this.get('switchRide').onclick()
    this.choose('mode',mode);this.choose('choice',ride);this.choose('limit',limit);if(series)this.choose('series',series);if(level)this.choose('level',level)
    if(teams && !this.get('sides').hidden)this.choose('side','1')
    this.get('startRound').onclick()
    if(this.drive.play.openPopup)this.get('closeRides').onclick()
  }
  // Walk up behind the ride and look at it, or at what matters more.
  camera(dt,look){
    const p=this.me,d=this.drive
    const from=new Vector3(this.eye.x-p.x,0,this.eye.z-p.z),far=from.length()||1
    const want=new Vector3(p.x+from.x/far*1.05,1.45,p.z+from.z/far*1.05),step=want.sub(this.eye)
    this.eye.add(step.clampLength(0,1.1*dt))
    this.gaze.lerp(look??new Vector3(p.x,p.y+.05,p.z),1-Math.exp(-7*dt))
    this.matrix.lookAt(this.eye,this.gaze,new Vector3(0,1,0)).setPosition(this.eye)
    return {d}
  }
  // Around what stands in the way, on the side that worked before.
  clear(yaw,reach=.34){
    const p=this.me
    for(const turn of [0,.5,-.5,1,-1,1.6,-1.6,2.3,-2.3]){
      const a=yaw+turn*this.mind.side
      if(this.site.free(p,a,reach,.12)<reach-.02 || !this.site.floor(p.x-.25*Math.sin(a),p.y,p.z-.25*Math.cos(a),.13,.3))continue
      if(turn<0)this.mind.side*=-1
      return a
    }
    return yaw+Math.PI
  }
  // The way to a place as someone sees it who looks at the room: around
  // whatever the body would run into. Returns the furthest point of it that
  // one can head for directly.
  way(go){
    const map=this.site.map,p=this.me,n=61,h=30,{radius,height}=rides[this.drive.chassis.kind],climb=.12
    if(!map?.column || !map.size)return go
    const near=this.seen
    if(near && this.time<near.until && Math.hypot(near.go.x-go.x,near.go.z-go.z)<.15 && Math.hypot(near.at.x-p.x,near.at.z-p.z)>.12)return near.at
    const blocked=(x,z,y)=>{
      for(const [a,b] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){
        const c=map.column(x+a*radius,z+b*radius)
        if(c && c[2]<=y+height+.65*radius && c[3]>=y+height-radius)return true
      }
      return false
    }
    const from=new Int32Array(n*n).fill(-1),level=new Float32Array(n*n),queue=[h*n+h],at=c=>({x:p.x+(c%n-h)*.1,z:p.z+(Math.floor(c/n)-h)*.1})
    from[queue[0]]=queue[0];level[queue[0]]=p.y
    let best=queue[0],least=Infinity
    for(let k=0;k<queue.length;k++){
      const c=queue[k],q=at(c),d=Math.hypot(q.x-go.x,q.z-go.z)
      if(d<least-1e-6){least=d;best=c}
      if(d<.08)break
      for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
        const u=c%n+a,v=Math.floor(c/n)+b,j=v*n+u
        if(u<0 || v<0 || u>=n || v>=n || from[j]>=0)continue
        const o=at(j),y=map.height(o.x,o.z,level[c]-.3,level[c]+climb,level[c])
        if(y===undefined || blocked(o.x,o.z,y))continue
        from[j]=c;level[j]=y;queue.push(j)
      }
    }
    if(best===queue[0])return go
    const list=[]
    for(let c=best;c!==queue[0];c=from[c])list.push(c)
    // As far ahead as the straight line there stays clear.
    let to=at(list.at(-1))
    for(const c of list){
      const q=at(c),d=Math.hypot(q.x-p.x,q.z-p.z)
      let y=p.y,ok=true
      for(let s=.05;s<d && ok;s+=.05){
        const x=p.x+(q.x-p.x)*s/d,z=p.z+(q.z-p.z)*s/d
        const f=map.height(x,z,y-.3,y+climb,y)
        ok=f!==undefined && !blocked(x,z,f)
        y=f
      }
      if(ok){to=q;break}
    }
    if(Math.hypot(to.x-go.x,to.z-go.z)<.12)to=go
    this.seen={go:{x:go.x,z:go.z},at:to,until:this.time+.35}
    return to
  }
  // go: where to, stop: how close. face: a yaw to hold with a robot.
  steer({go,stop=.04,face,boost=false,straight=false},dt){
    const p=this.me,{kind}=this.drive.chassis,far=go?Math.hypot(go.x-p.x,go.z-p.z):0,moving=go && far>stop
    if(this.time>this.movedAt+3){
      if(moving && this.moved.distanceTo(p)<.07)this.stuck+=3
      this.moved.copy(p);this.movedAt=this.time
    }
    const to=moving && !straight && !this.r.exact?this.way(go):go
    const want=moving?Math.atan2(p.x-to.x,p.z-to.z):undefined,yaw=want===undefined?undefined:straight?want:to===go?this.clear(want):want
    if(kind==='robot' || kind==='tank'){
      const a=yaw??face
      if(a===undefined){this.hold('move',false);return}
      const e=this.matrix.elements,c=Math.atan2(e[8],e[10]),s=Math.sin(c),k=Math.cos(c),speed=yaw===undefined?.13:Math.min(1,.35+far*2)
      const dx=-Math.sin(a)*speed,dz=-Math.cos(a)*speed
      this.hold('move',true,k*dx-s*dz,s*dx+k*dz)
      return
    }
    const off=yaw===undefined?0:wrap(yaw-this.drive.yaw),v=this.drive.chassis.velocity.length()
    // Against something? Then the other way for a moment.
    this.still=v<.05?(this.still??0)+dt:0
    if(this.still>.7){this.still=0;this.other=this.time+.8;this.otherWay=!this.backing}
    // Nobody shifts gears several times a second.
    const before=this.backing
    const back=this.backing=this.time<(this.shifted??0)+.4 && !(this.time<(this.other??0))?this.backing:this.time<(this.other??0)?this.otherWay:Math.abs(off)>(this.backing?.5:far<.8?1.1:2.2)
    if(before!==back)this.shifted=this.time
    if(yaw===undefined){this.hold('gas',false);this.hold('steer',false);this.hold('boost',false);return}
    this.hold('steer',true,-Math.max(-1,Math.min(1,off*1.6))*(back?-1:1))
    this.hold('gas',!back);this.hold('brake',back)
    this.hold('boost',boost && Math.abs(off)<.35)
  }
  // What a person would do now.
  think(){
    const {r,me,mind}=this,play=this.drive.play,t=r.elapsed
    mind.pose.position.copy(me);mind.pose.yaw=this.drive.yaw;mind.pose.ride=r.ride
    const near=list=>list.filter(o=>o.visible).sort((a,b)=>a.position.distanceToSquared(me)-b.position.distanceToSquared(me))
    const toward=q=>Math.atan2(me.x-q.x,me.z-q.z),aimed=(q,by=.12)=>Math.abs(wrap(toward(q)-this.drive.yaw))<by
    if(r.mode==='trial')return {go:r.target.visible?r.target.position:undefined,boost:true}
    if(r.mode==='survival'){
      const h=r.horde,foes=near(r.enemies)
      if(h.calm && !(h.chosen&1) && Math.random()<.03)play.pick(Math.floor(Math.random()*3))
      const help=near([r.medkit,...r.boons.orbs,...r.ride==='robot'?[r.supplies]:[]])[0],foe=foes[0]
      if(r.ride==='crawler')return {go:(r.medkit.visible && r.medkit.position) || help?.position || foe?.position,boost:!!foe}
      if(r.ride==='tank')return {go:foe && foe.position.distanceTo(me)<.8 && foe.userData.variant<2?{x:2*foe.position.x-me.x,z:2*foe.position.z-me.z}:help?.position,look:foe?.position,fire:!!foe && this.gaze.distanceTo(foe.position)<.12}
      const away=this.fled=!!foe && foe.position.distanceTo(me)<(this.fled?.75:.5)
      if(away){
        const q=foe.position,d=Math.hypot(me.x-q.x,me.z-q.z)||1
        if(foes.filter(e=>e.position.distanceTo(me)<1.1).length>1)this.tap('trap')
        return {go:{x:me.x+(me.x-q.x)/d*.5-me.x*.2,z:me.z+(me.z-q.z)/d*.5-me.z*.2},fire:aimed(q,.3)}
      }
      if(foe && foe.position.distanceTo(me)<guns[play.localGun].range*.85)return {face:toward(foe.position),fire:aimed(foe.position),grenade:foes.length>3 && aimed(foe.position,.2)}
      return {go:help?.position,face:foe && toward(foe.position)}
    }
    if(r.mode==='siege'){
      const s=r.siege,bug=near(s.creeps)[0],o=play.offer
      this.plot??=undefined
      if(s.placed && s.money>=towerKinds[s.pick[0]].cost && (!this.plot || this.time>this.plotUntil)){
        const a=Math.random()*7,d=.55+.7*Math.random(),c=s.core.position,q=this.site.floor(c.x+d*Math.sin(a),c.y,c.z+d*Math.cos(a),1,.5)
        this.plot=q;this.plotUntil=this.time+1.6
      }else if(this.time>this.plotUntil)this.plot=undefined
      return {look:this.plot??bug?.position??s.core.position,trap:!!this.plot && (!play.planning && !o || o?.kind==='build' || o?.kind==='upgrade') && (!play.planning && !o || this.gaze.distanceTo(this.plot)<.05),
        grenade:Math.random()<.004,face:bug && toward(bug.position),fire:r.armed && !!bug && aimed(bug.position),go:bug && r.ride!=='robot'?bug.position:bug && bug.position.distanceTo(me)>1.4?bug.position:undefined,boost:true}
    }
    if(r.mode==='stunt'){
      const k=r.stunts.kickers.map(k=>k).filter(k=>k.ramp.visible)[0]
      if(!k)return {}
      const q=k.ramp.position,d=k.dir,run=(me.x-q.x)*d.x+(me.z-q.z)*d.z,side=(me.x-q.x)*d.z-(me.z-q.z)*d.x
      if(this.drive.airborne){this.upAt??=this.time;return {air:this.time-this.upAt<.36?this.tricks%2?1:-1:0}}
      this.upAt=undefined
      if(this.wasUp){this.tricks=(this.tricks??0)+1}
      this.wasUp=false
      // Between the ramps, hop and flip on the spot.
      if(process.env.HOP && this.time%2<.02)return {jump:true}
      const from={x:q.x-d.x*1.25,z:q.z-d.z*1.25},line=Math.atan2(-d.x,-d.z)
      if(Math.hypot(me.x-from.x,me.z-from.z)<.2)this.runup=true
      if(run>.15 || Math.abs(side)>.45 || run<-1.7)this.runup=false
      // Behind the ramp and roughly in line already.
      if(run<-.55 && run>-1.4 && Math.abs(side)<.15 && Math.abs(wrap(line-this.drive.yaw))<.6)this.runup=true
      if(!this.runup)return {go:from,stop:.05}
      const at=Math.max(run+.4,-.3)
      return {go:{x:q.x+d.x*at,z:q.z+d.z*at},boost:true,straight:true}
    }
    if(r.mode==='brawl'){
      const y=r.brawl,mine=this.brain??={next:0,wish:new Vector3(),jump:false,face:0,shot:0,until:0}
      if(y.live && y.ghost(0)){
        const q=[1,2,3].filter(i=>y.fights(i)).map(i=>play.where(i))[0]
        return {look:q,trap:!!q && this.gaze.distanceTo(q)<.1}
      }
      if(!y.live || !y.fights(0))return {look:y.placed?y.center:undefined}
      if(y.holder[0]>=0){const pass=this.time>mine.shot;if(pass){mine.shot=this.time+.3;this.drive.play.shoot(me,0,'pass')};return {look:y.center}}
      const foe=near([1,2,3].filter(i=>y.fights(i) && y.holder[i]<0).map(i=>({visible:true,position:play.where(i)??y.center})))[0]
      if(y.carries(0)>=0){
        let far=9
        for(let k=0;k<12;k++){const a=k*Math.PI/6,d=y.edge(me,a,t);if(d<far){far=d;mine.face=a}}
        return {go:{x:me.x-.3*Math.sin(mine.face),z:me.z-.3*Math.cos(mine.face)},stop:far<.2?.4:0,face:mine.face,look:y.center,trap:far<.25 && Math.abs(wrap(mine.face-this.drive.yaw))<.3 || this.time>mine.until}
      }
      if(this.time>mine.next){mine.next=this.time+.12;const q=y.seek(me,t,foe?.position,1,mine.wish);mine.jump=q.jump}
      const d=foe?Math.hypot(foe.position.x-me.x,foe.position.z-me.z):9,face=foe && d<.4?toward(foe.position):undefined,shot=foe && d<.25 && aimed(foe.position,.5) && this.time>mine.shot
      if(shot)mine.shot=this.time+.8+.6*Math.random()
      const id=foe && [1,2,3].find(i=>play.where(i)===foe.position),trap=shot && (r.arena.stunned(id) || Math.random()<.12)
      if(trap)mine.until=this.time+1.2
      const jump=mine.jump && !this.drive.airborne && this.time>(mine.hop??0)
      if(jump)mine.hop=this.time+.5
      return {go:mine.wish,stop:.03,straight:true,face,look:y.center,fire:!!shot && !trap,trap,jump}
    }
    if(r.mode==='rally' && r.rally.stage==='build'){
      const y=r.rally
      if(y.done(0))return {}
      if(y.picks[0]<0 && Math.random()<.02)play.pick(Math.floor(Math.random()*4))
      // It doesn't work out over there? Then closer to where one stands.
      if(this.heat!==y.heat){this.heat=y.heat;this.since=this.time}
      const here=this.time>this.since+5?y.route.filter(p=>this.site.floor(p.x,p.y,p.z,.1,.1) && Math.hypot(p.x-this.eye.x,p.z-this.eye.z)<1.2):[]
      if(here.length && this.time>this.plotUntil){this.plot=here[Math.floor(here.length*Math.random())].clone();this.plotUntil=this.time+1.5}
      if(!this.plot || this.time>this.plotUntil){this.plot=y.route[Math.floor(y.route.length*(.2+.6*Math.random()))]?.clone();this.plotUntil=this.time+1.5}
      return {look:this.plot,trap:y.picks[0]>=0 && this.gaze.distanceTo(this.plot??me)<.05}
    }
    if(r.mode==='party' && r.party.stage==='vote'){
      if(!r.party.votes[0] && Math.random()<.02)play.pick(Math.floor(Math.random()*4))
      return {}
    }
    if(r.mode==='royale'){
      const y=r.royale
      if(y.has(y.aboard,0))return {jump:y.stage==='plane' && y.until-t<4.5}
      if(y.ghost(0)){const q=[1,2,3].filter(i=>y.fights(i)).map(i=>play.where(i))[0];return {look:q,trap:!!q && this.gaze.distanceTo(q)<.2}}
    }
    if(r.arena.walking(0)){
      const home=r.camp(0)
      return {go:home && (r.mode==='hill'?r.hill.route(me,home,new Vector3()):home),stop:.03}
    }
    // For the rest the bots know what to do.
    const bots=play.bots,plan=bots && bots.plan(mind,r)
    if(!plan)return {}
    const q=plan.rival?.position,mine=play.where(0)??me
    const d=q?q.distanceTo(mine):9,gun=guns[Math.max(0,play.localGun)],inReach=q && r.armed && d<gun.range*.85
    const extra=bots.detour(mind,r)
    if(r.ride==='tank' && q)return {go:extra??plan.goal,stop:extra?0:plan.stop,look:q,fire:this.gaze.distanceTo(q)<.15}
    const club=r.mode==='party' && r.party.live && r.party.game===2
    return {go:extra??plan.goal,stop:extra?0:plan.stop,face:inReach?toward(q):undefined,hold:inReach && d<=(plan.stop||0)+.25,fire:inReach && aimed(q),
      kick:plan.kick && r.field.ball.position.distanceTo(me)<.33 && Math.abs(wrap(toward(plan.kick)-this.drive.yaw))<.5,
      boost:!!q && r.ride==='crawler' && d<.7 || r.mode==='race' || !!r.course || r.mode==='tron',jump:club && r.party.hits(me,t+.13,.07),
      trap:Math.random()<.002,grenade:Math.random()<.002}
  }
  frame(dt=1/60){
    const d=this.drive,play=d.play
    this.time+=dt
    const act=this.r && !play.ended && d.car.root.visible && !play.openPopup?this.think():{}
    if(d.car.root.visible)this.camera(dt,act.look)
    else this.matrix.lookAt(this.eye,this.gaze,new Vector3(0,1,0)).setPosition(this.eye)
    if(this.r && !play.ended){
      this.steer(act.hold?{face:act.face}:act,dt)
      this.hold('shoot',!!(act.fire || act.kick))
      if(act.air===0)this.hold('air',false)
      if(act.air){this.wasUp=true;this.hold('air',true,0,act.air)}else this.hold('air',false)
      if(act.jump || this.r.course && this.time>(this.lapAt??0)+1.6 && act.go && this.lap && this.lap.distanceTo(this.me)<.3)this.tap('jump')
      if(this.time>(this.lapAt??0)+1.6){this.lapAt=this.time;this.lap=this.me.clone()}
      if(act.rope && this.time>(this.roped??0)){this.roped=this.time+2;this.tap('rope')}
      for(const k of ['trap','grenade','pass'])if(act[k])this.tap(k)
      // Ask for a lift like a person who is fed up.
      const lift=this.get('resetDrive')
      if((d.stuckFor>4 || d.strayed>6) && !lift.disabled && !lift.hidden)lift.onclick()
    }else for(const k of [...this.keys.keys()])this.hold(k,false)
    d.frame(this.time*1000,{transform:{matrix:this.matrix.elements},tracked:true},this.world,.05)
    for(const id of ['roundNotice','driveHint'])if(!this.get(id).hidden && this.get(id).textContent){
      const text=this.get(id).textContent.replace(/\d+/g,'#')
      if(!this.said.has(text) && process.env.TRACE)console.log('   ',this.time.toFixed(1),id==='driveHint'?'HINT':'',this.get(id).textContent)
      this.said.set(text,(this.said.get(text)??0)+dt)
    }
  }
}

// One round. Returns what happened in it.
export async function play(mode,ride,{seconds=300,limit,series,boxes,half,world,eye,gaze,teams,setup}={}){
  const time=virtualTime()
  try{
    const p=new Pilot({boxes,half,world,eye,gaze}),out={mode,ride,events:0,gap:0,stuck:0}
    for(let i=0;i<120;i++){p.frame();await time.run(1000/60)}
    p.start(mode,ride,{limit,series,teams})
    setup?.(p)
    const r=p.r
    let key='',last=p.time,began=p.time
    for(;p.time-began<seconds && !p.drive.play.ended;){
      p.frame();await time.run(1000/60)
      const now=JSON.stringify([r.arena.scores,r.points,r.health,r.arena.down,r.boons.kind,r.field.score,r.field.owners,mode==='royale'?[r.royale.kits.map(k=>k.guns),r.royale.hp.map(h=>Math.ceil(h/10))]:0,mode==='siege'?[r.siege.kills,r.siege.money>>3,r.siege.lives]:0,mode==='paint'?Math.floor(r.turf.counts[0]/20):0,mode==='survival'?[r.kills,r.horde.wave,r.arms[0].gun]:0,mode==='party'?[r.party.stage,r.party.out]:0,mode==='rally'?[r.rally.stage,r.rally.places]:0])
      if(now!==key){out.events++;out.gap=Math.max(out.gap,p.time-last);last=p.time;key=now}
    }
    out.gap=Math.max(out.gap,p.time-last)
    Object.assign(out,{seconds:p.time-began,ended:p.drive.play.ended,stuck:p.stuck,said:p.said,round:r,pilot:p,score:r.pvp?r.arena.scores.join('/'):r.points,title:p.get('roundTitle').textContent,summary:p.get('roundSummary').textContent})
    return out
  }finally{time.restore()}
}

if(process.argv[1]?.endsWith('pilot.mjs')){
  const list=process.argv[2]?.split(',')??modes.slice(1),rounds=Number(process.argv[3]??2)
  for(const mode of list)for(const ride of garage[mode])for(let k=0;k<rounds;k++){
    try{
      const o=await play(mode,ride)
      console.log(mode.padEnd(10),ride.padEnd(8),(o.ended?'over ':'going')+' '+o.seconds.toFixed(0).padStart(3)+' s','score',String(o.score).padEnd(12),'events/min',String(Math.round(o.events/o.seconds*60)).padStart(4),'gap',o.gap.toFixed(0).padStart(3)+' s','stuck',o.stuck+' s',o.title?'· '+o.title+' · '+o.summary:'')
      if(k===0)console.log('     says:',[...o.said].sort((a,b)=>b[1]-a[1]).slice(0,7).map(([t,s])=>t+' '+s.toFixed(0)+'s').join(' | '))
    }catch(e){console.log(mode,ride,'FAILED',e.stack.split('\n').slice(0,4).join('\n'))}
  }
}
