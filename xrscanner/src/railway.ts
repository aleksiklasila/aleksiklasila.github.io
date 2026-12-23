import * as T from 'three'
import type {Point} from './alignment.ts'
import type {Arena,Racer} from './arena.ts'
import {hitch} from './chassis.ts'
import type {Site} from './site.ts'
import {blocks} from './pieces.ts'
import {spawn} from './round.ts'
import {brickColors,toy,type Toy} from './toys.ts'

type Spot={x:number,y:number,z:number}
export type Wagon=Spot&{yaw:number}
const seats=[0,1,2,3],spacing=.05,most=60
// From one wagon to the next.
const pitch=.145,nose=.13
export const longest=9
const reach=.19,platform=.24,golden=4

function wagon(color:number){
  const b=blocks()
  b.box(0x232b38,0,.028,0,.074,.014,.12)
  b.box(color,0,.06,0,.084,.05,.116)
  b.box(0xffffff,0,.06,0,.087,.012,.119)
  b.box(0x3a4452,0,.09,0,.07,.014,.1)
  for(const s of [-1,1]){
    for(const z of [-.036,.036]){b.box(0x15191c,s*.036,.018,z,.012,.034,.022);b.box(0x15191c,s*.036,.018,z,.012,.022,.034)}
    b.box(0x9fb2c0,0,.03,s*.066,.02,.012,.018)
  }
  return b.bake()
}
function loose():Toy{
  const root=new T.Group(),kinds=[...brickColors.slice(0,golden),0xffc21f].map(wagon)
  root.add(...kinds)
  // A glowing ring marks what can still be coupled.
  const ring=new T.Mesh(new T.RingGeometry(.1,.115,24).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffe08a,transparent:true,opacity:.8,side:T.DoubleSide}))
  ring.position.y=.006
  root.add(ring)
  return toy(root,undefined,[...kinds,ring])
}
function station(){
  const b=blocks(),root=new T.Group()
  // The platform stands beside the stop.
  b.box(0xb9c2c6,.215,.018,0,.1,.036,.34)
  b.box(0xffd23f,.168,.037,0,.008,.004,.34)
  b.box(0xff5a52,.23,.085,0,.05,.1,.16)
  b.box(0xf4f7fa,.204,.08,0,.004,.05,.05)
  b.box(0x3a4452,.215,.145,0,.13,.018,.26)
  for(const s of [-1,1])b.box(0x9fb2c0,.175,.09,s*.11,.01,.11,.01)
  b.box(0x232b38,.17,.21,0,.012,.12,.012)
  b.box(0xffffff,.17,.27,0,.014,.05,.12)
  root.add(b.bake())
  const ring=new T.Mesh(new T.RingGeometry(platform-.02,platform,40).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x72f1cd,transparent:true,side:T.DoubleSide,depthWrite:false}))
  const beam=new T.Mesh(new T.RingGeometry(.1,.12,24).rotateX(-Math.PI/2),ring.material)
  ring.position.y=beam.position.y=.008
  root.add(ring,beam)
  return root
}
function cow(){
  const b=blocks(),root=new T.Group(),white=0xf7f3ea,black=0x26222a
  // Local +Z is the front.
  b.box(white,0,.07,0,.07,.055,.115)
  b.box(black,.012,.08,-.02,.05,.038,.045)
  b.box(black,-.022,.066,.03,.03,.04,.035)
  b.box(0xf2a3a8,0,.04,-.025,.03,.012,.03)
  b.box(white,0,.085,-.06,.008,.03,.008)
  for(const x of [-.024,.024])for(const z of [-.042,.042])b.box(black,x,.02,z,.016,.04,.018)
  root.add(b.bake())
  b.box(white,0,0,.02,.046,.044,.05)
  b.box(0xf2a3a8,0,-.01,.048,.036,.022,.012)
  for(const s of [-1,1]){
    b.box(black,s*.024,.008,.042,.008,.01,.008)
    b.box(black,s*.033,.012,.008,.022,.012,.01)
    b.box(0xfff4d0,s*.018,.03,.012,.007,.018,.007)
  }
  const head=b.bake()
  head.position.set(0,.105,.055)
  root.add(head)
  return root
}
function coal(){
  const b=blocks()
  b.box(0x7a5230,0,.02,0,.1,.04,.1)
  b.box(0xffb347,0,.022,0,.104,.008,.104)
  for(const [x,y,z] of [[0,.05,0],[.025,.045,.02],[-.025,.046,-.018],[.02,.046,-.026],[-.022,.044,.026]])b.box(0x1c1f26,x,y,z,.034,.026,.034)
  return b.bake()
}
export const scoop=.19
export const worth=(cars:number,gold:number)=>cars*(cars+1)/2+3*gold

// Trains lay track wherever they go. Wagons follow the engine over the same
// track, so all phones can draw them from the engine's path alone. A longer
// train is worth more at the station and harder to keep out of everyone's way.
export class Railway {
  loose=Array.from({length:14},loose)
  stations=[station(),station()]
  // They wander about and don't mind the trains. The horn moves them along.
  cows=[cow(),cow()]
  coal=[coal(),coal()]
  pieces:T.Object3D[]=[...this.loose,...this.stations,...this.cows,...this.coal]
  // Counts the blasts of each horn, so that all phones hear them.
  horns=[0,0,0,0]
  cars=[0,0,0,0]
  gold=[0,0,0,0]
  delivered=0
  notice=''
  local=new T.Group()
  private tracks:Spot[][]=[[],[],[],[]]
  private heads:(Spot&{yaw:number}|undefined)[]=[]
  private trains:Wagon[][]=[[],[],[],[]]
  private rails:T.InstancedMesh
  private wagons:T.InstancedMesh
  private nextLoose=0
  private nextStop=0
  private nook=false
  private nextCow=6
  private nextCoal=4
  private nextHorn=[0,0,0,0]
  private herd=[0,1].map(()=>({pace:0,until:0,scared:0}))
  private nextGold=9
  private goldUntil=0
  private matrix=new T.Matrix4()
  private spin=new T.Quaternion()
  private spot=new T.Vector3()
  private size=new T.Vector3()
  private up=new T.Vector3(0,1,0)
  private paint=new T.Color()
  colors:number[]
  private painted:number[]=[]
  constructor(colors:number[]){
    this.colors=colors
    const b=blocks()
    b.box(0x8a5a2f,0,.003,0,.13,.006,.02)
    for(const s of [-1,1])b.box(0xc4d0d8,s*.036,.008,0,.009,.008,spacing*1.25)
    const tile=b.bake()
    this.rails=new T.InstancedMesh(tile.geometry,tile.material,4*most)
    const car=wagon(0xffffff)
    this.wagons=new T.InstancedMesh(car.geometry,car.material,4*longest)
    this.wagons.setColorAt(0,this.paint)
    this.rails.frustumCulled=this.wagons.frustumCulled=false
    this.local.add(this.rails,this.wagons)
  }
  reset(){
    this.cars.fill(0);this.gold.fill(0)
    this.nextLoose=this.nextStop=this.delivered=this.goldUntil=0
    this.nextGold=9
    this.nextCow=6
    this.nextCoal=4
    this.nextHorn.fill(0);this.horns.fill(0)
    this.herd=this.herd.map(()=>({pace:0,until:0,scared:0}))
    this.notice=''
    for(const i of seats)this.clear(i)
    for(const o of this.pieces)o.visible=false
    this.draw(0)
  }
  get placed(){return this.loose.some(o=>o.visible)}
  clear(id:number){this.tracks[id]=[];this.trains[id]=[];this.heads[id]=undefined}
  train(id:number){return this.trains[id]}
  // Lay track under the engine, and take it up again when it backs off.
  follow(id:number,p:Point,yaw:number){
    const was=this.heads[id],end=this.trains[id].at(-1)
    if(was && end && Math.cos(yaw-end.yaw)<0 && Math.hypot(p.x-end.x,p.z-end.z)<Math.hypot(p.x-was.x,p.z-was.z))this.reverse(id,was,end)
    const t=this.tracks[id],ahead={x:-Math.sin(yaw),z:-Math.cos(yaw)}
    let last=t.at(-1)
    if(last && Math.hypot(p.x-last.x,p.z-last.z)>.45){t.length=0;last=undefined}
    while(t.length>1 && (t.at(-1)!.x-p.x)*ahead.x+(t.at(-1)!.z-p.z)*ahead.z>0)t.pop()
    last=t.at(-1)
    const d=last?Math.hypot(p.x-last.x,p.z-last.z):Infinity
    if(!last)t.push({x:p.x,y:p.y,z:p.z})
    else if(d>=spacing){
      const n=Math.floor(d/spacing)
      for(let i=1;i<=n;i++){
        const f=i*spacing/d
        t.push({x:last.x+(p.x-last.x)*f,y:last.y+(p.y-last.y)*f,z:last.z+(p.z-last.z)*f})
      }
    }
    const keep=Math.min(most,Math.ceil((hitch+pitch*this.cars[id]+.7)/spacing))
    if(t.length>keep)t.splice(0,t.length-keep)
    this.heads[id]={x:p.x,y:p.y,z:p.z,yaw}
    this.couple(id)
  }
  // The engine went from one end of its train to the other. The same track then
  // runs the other way.
  private reverse(id:number,head:Spot,end:Spot){
    const spot=({x,y,z}:Spot)=>({x,y,z}),out=[spot(head)]
    let left=hitch+pitch*(this.cars[id]-1),a=head
    for(const b of [...this.tracks[id]].reverse()){
      const l=Math.hypot(a.x-b.x,a.z-b.z)
      if(l>=left)break
      if(l>1e-6)out.push(spot(b))
      left-=l
      a=b
    }
    this.tracks[id]=[...out,spot(end)]
  }
  // Where the engine goes when the train turns around: the last wagon's place.
  tail(id:number){
    const h=this.heads[id],w=this.trains[id].at(-1)??h
    return w && {position:new T.Vector3(w.x,w.y,w.z),yaw:w.yaw+Math.PI}
  }
  // Places of the wagons by the length of track behind the engine.
  private couple(id:number){
    const out:Wagon[]=[],t=this.tracks[id]
    let a:Spot=this.heads[id]!,done=0,k=0
    for(let i=t.length-1;i>=0 && k<this.cars[id];i--){
      const b=t[i],l=Math.hypot(a.x-b.x,a.z-b.z)
      while(k<this.cars[id] && l>1e-6 && done+l>=hitch+pitch*k){
        const f=(hitch+pitch*k-done)/l
        out.push({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f,yaw:Math.atan2(b.x-a.x,b.z-a.z)})
        k++
      }
      done+=l
      a=b
    }
    this.trains[id]=out
  }
  // Whose wagon is at this spot, or -1. The first two of the own train swing
  // in too close behind the engine to count.
  touches(p:Point,id:number,r=.075){
    for(const k of seats){
      const t=this.trains[k]
      for(let i=k===id?2:0;i<t.length;i++)if(Math.abs(t[i].y-p.y)<.1 && Math.hypot(t[i].x-p.x,t[i].z-p.z)<r)return k
    }
    return -1
  }
  private drop(at:Point,kind:number,yaw=Math.random()*6){
    const o=this.loose.find(o=>!o.visible)
    if(!o)return
    o.position.set(at.x,at.y,at.z)
    o.rotation.set(0,yaw,0)
    o.userData.variant=kind
    o.visible=true
    return o
  }
  // The wagons come off and lie where they were.
  private derail(id:number){
    this.trains[id].forEach((w,i)=>this.drop(w,i<this.gold[id]?golden:(id+i)%golden,w.yaw+(i%2?.5:-.5)))
    this.cars[id]=this.gold[id]=0
    this.trains[id]=[]
    this.nextLoose+=1.5
  }
  // A station likes its back to a wall and an open line in front, and never
  // stands in anything. The platform is on the local +X side.
  private settle(find:()=>T.Vector3|undefined,site:Site){
    let best:{p:T.Vector3,yaw:number}|undefined,score=-Infinity
    for(let i=0;i<(site.quick?5:1);i++){
      const p=find()
      if(!p)continue
      for(let k=0;k<12;k++){
        const yaw=k*Math.PI/6+(i%2)*.26,behind=site.room(p,yaw-Math.PI/2,.8,[.03,.14,.26])
        const line=Math.min(.7,site.free(p,yaw,.7,.08))+Math.min(.7,site.free(p,yaw+Math.PI,.7,.08))
        if(behind<.3)continue
        const value=line-(behind-.3)+.05*Math.random()
        if(value>score){score=value;best={p,yaw}}
      }
    }
    return best
  }
  honk(id:number,p:Point,now:number){
    if(now<this.nextHorn[id])return false
    this.nextHorn[id]=now+.9
    this.horns[id]=(this.horns[id]+1)&7
    for(const [i,o] of this.cows.entries()){
      const x=o.position.x-p.x,z=o.position.z-p.z
      if(!o.visible || Math.hypot(x,z)>1.1)continue
      // Away from the noise, and out of the way to one side.
      o.rotation.y=Math.atan2(x,z)+(i%2?.6:-.6)
      this.herd[i]={pace:.42,until:now+1.6,scared:now+1.6}
    }
    return true
  }
  private graze(now:number,dt:number,site:Site){
    for(const [i,o] of this.cows.entries()){
      const c=this.herd[i],p=o.position
      if(!o.visible)continue
      if(now>=c.until){
        c.pace=Math.random()<.45?0:.06+.05*Math.random()
        c.until=now+1.5+3*Math.random()
        if(c.pace)o.rotation.y+=(Math.random()-.5)*2.4
      }
      if(!c.pace)continue
      const x=Math.sin(o.rotation.y),z=Math.cos(o.rotation.y),q=site.floor(p.x+.13*x,p.y,p.z+.13*z,.1,.1)
      // Furniture and walls turn them around, holes in the scan as well.
      if(!q || site.free(p,o.rotation.y+Math.PI,.14,.08)<.14){o.rotation.y+=2.2*dt*(i?1:-1)*3;continue}
      p.x+=x*c.pace*dt;p.z+=z*c.pace*dt
      p.y+=T.MathUtils.clamp(q.y-p.y,-.5*dt,.5*dt)
    }
  }
  // A cow in front, for bots.
  meets(p:Point,r=.14){return this.cows.some(o=>o.visible && Math.abs(o.position.y-p.y)<.15 && Math.hypot(o.position.x-p.x,o.position.z-p.z)<r)}
  update(now:number,dt:number,arena:Arena,base:T.Vector3,site:Site){
    const {map,cell}=site,active=arena.players.filter(p=>!arena.stunned(p.id)),you=arena.practice
    const from=arena.players[Math.floor(Math.random()*arena.players.length)]?.position??base
    // Where nothing new may appear. Only looked up when something does.
    let around:T.Object3D[]|undefined
    const occupied=()=>around??=[...this.pieces,...this.trains.flat().map(w=>{const o=new T.Object3D();o.position.set(w.x,w.y,w.z);return o})]
    if(now>=this.nextStop)for(const [i,s] of this.stations.entries())if(!s.visible && (i===0 || this.stations[0].visible)){
      this.nextStop=now+.6
      const at=this.settle(()=>spawn(i?from:base,map,cell,true,occupied()),site)
      if(at){s.position.copy(at.p);s.rotation.y=at.yaw;s.visible=true}
      break
    }
    let lying=0
    for(const o of this.loose)if(o.visible)lying++
    if(now>=this.nextLoose && lying<4+arena.players.length){
      this.nextLoose=now+(lying<3?.25:1.1)
      // Every other one waits in a nook, if the room has any.
      const spots=Array.from({length:site.quick && this.nook?4:1},()=>spawn(from,map,cell,Math.random()<.7,occupied())).filter(p=>!!p)
      const tight=(p:Point)=>[0,1,2,3].reduce((n,k)=>n+site.free(p,k*Math.PI/2,.5,.08),0)
      const p=spots.length>1?spots.sort((a,b)=>tight(a)-tight(b))[0]:spots[0]
      this.nook=!this.nook
      if(p)this.drop(p,Math.floor(Math.random()*golden))
    }
    if(now>=this.nextGold){
      const p=spawn(from,map,cell,true,occupied())
      this.nextGold=now+(p?22:1)
      if(p && this.drop(p,golden)){this.goldUntil=now+12;this.notice='A golden wagon! Worth 3 extra'}
    }
    if(this.goldUntil && now>this.goldUntil){
      this.goldUntil=0
      for(const o of this.loose)if(o.userData.variant===golden)o.visible=false
    }
    if(now>=this.nextCow){
      const o=this.cows.find(o=>!o.visible),p=o && spawn(from,map,cell,true,occupied())
      this.nextCow=now+(p || !o?7+6*Math.random():.5)
      if(o && p){o.position.copy(p);o.rotation.set(0,Math.random()*6,0);o.visible=true}
    }
    if(now>=this.nextCoal){
      const o=this.coal.find(o=>!o.visible),p=o && spawn(from,map,cell,Math.random()<.5,occupied())
      this.nextCoal=now+(p || !o?9:.5)
      if(o && p){o.position.copy(p);o.rotation.set(0,Math.random()*6,0);o.visible=true}
    }
    this.graze(now,dt,site)
    for(const p of active){
      for(const o of this.coal)if(o.visible && Math.abs(o.position.y-p.position.y)<.15 && Math.hypot(o.position.x-p.position.x,o.position.z-p.position.z)<scoop)o.visible=false
      this.shove(p,arena)
    }
    for(const p of active){
      if(this.cars[p.id]>=longest)continue
      const o=this.loose.find(o=>o.visible && Math.abs(o.position.y-p.position.y)<.15 && Math.hypot(o.position.x-p.position.x,o.position.z-p.position.z)<reach)
      if(!o)continue
      o.visible=false
      this.cars[p.id]++
      if(o.userData.variant===golden)this.gold[p.id]++
      this.couple(p.id)
    }
    for(const p of active){
      const n=this.cars[p.id],s=n && this.stations.find(s=>s.visible && Math.abs(s.position.y-p.position.y)<.2 && Math.hypot(s.position.x-p.position.x,s.position.z-p.position.z)<platform)
      if(!s)continue
      const points=worth(n,this.gold[p.id])
      arena.scores[p.id]+=points
      this.delivered+=n
      this.notice=arena.name(p.id)+(you && !p.id?' deliver ':' delivers ')+n+(n===1?' wagon':' wagons')+' · +'+points
      this.cars[p.id]=this.gold[p.id]=0
      this.trains[p.id]=[]
      // The next train goes somewhere else.
      s.visible=false
      this.nextStop=now+1.2
    }
    for(const p of active)this.collide(p,arena,active)
  }
  // At full steam a cow flies. Otherwise the jolt costs the last wagon.
  private shove(p:Racer,arena:Arena){
    const h=this.heads[p.id]
    if(!h || arena.shielded(p.id))return
    const tip={x:p.position.x-.09*Math.sin(h.yaw),y:p.position.y,z:p.position.z-.09*Math.cos(h.yaw)}
    const o=this.cows.find(o=>o.visible && Math.abs(o.position.y-tip.y)<.12 && Math.hypot(o.position.x-tip.x,o.position.z-tip.z)<.115)
    if(!o)return
    o.visible=false
    const you=arena.practice && !p.id,name=arena.name(p.id)
    if(p.motion?.boost){
      arena.scores[p.id]+=2
      this.notice=name+(you?' send':' sends')+' a cow flying · +2'
    }else if(this.cars[p.id]){
      const w=this.trains[p.id].at(-1)
      this.cars[p.id]--
      if(this.gold[p.id]>this.cars[p.id])this.gold[p.id]--
      if(w)this.drop(w,p.id%golden,w.yaw)
      this.couple(p.id)
      this.notice='Moo! '+name+(you?' lose':' loses')+' a wagon'
    }else this.notice='Moo!'
  }
  private collide(p:Racer,arena:Arena,active:Racer[]){
    const h=this.heads[p.id]
    if(!h || arena.stunned(p.id) || arena.shielded(p.id))return
    const tip={x:p.position.x-nose*Math.sin(h.yaw),y:p.position.y,z:p.position.z-nose*Math.cos(h.yaw)}
    const you=arena.practice,name=arena.name(p.id)
    const engine=active.find(q=>q.id!==p.id && !arena.stunned(q.id) && Math.abs(q.position.y-tip.y)<.1 && Math.hypot(q.position.x-tip.x,q.position.z-tip.z)<.13)
    if(engine){
      if(!arena.crash(p.id))return
      this.derail(p.id)
      if(arena.crash(engine.id))this.derail(engine.id)
      this.notice=name+' and '+arena.name(engine.id).toLowerCase().replace(/^p/,'P')+' collided'
      return
    }
    const owner=this.touches(tip,p.id)
    if(owner<0 || !arena.crash(p.id))return
    this.derail(p.id)
    if(owner!==p.id)arena.scores[owner]++
    this.notice=name+' ran into '+(owner===p.id?you && !p.id?'your own train':'their own train':(you && !owner?'your':arena.name(owner)+'’s')+' train')
  }
  draw(now:number){
    let n=0,m=0
    for(const id of seats){
      const t=this.tracks[id]
      for(let i=0;i<t.length && n<4*most;i++){
        const a=t[Math.max(0,i-1)],b=t[Math.min(t.length-1,i+1)],s=Math.min(1,(i+1)/7)
        this.spin.setFromAxisAngle(this.up,Math.atan2(b.x-a.x,b.z-a.z))
        this.rails.setMatrixAt(n++,this.matrix.compose(this.spot.set(t[i].x,t[i].y+.002,t[i].z),this.spin,this.size.set(s,s,1)))
      }
      for(const [i,w] of this.trains[id].entries()){
        this.spin.setFromAxisAngle(this.up,w.yaw)
        const color=i<this.gold[id]?0xffc21f:this.colors[id]
        if(this.painted[m]!==color){
          this.painted[m]=color
          this.wagons.setColorAt(m,this.paint.setHex(color))
          this.wagons.instanceColor!.needsUpdate=true
        }
        this.wagons.setMatrixAt(m++,this.matrix.compose(this.spot.set(w.x,w.y+.004+.0015*Math.sin(now*23+i*2),w.z),this.spin,this.size.setScalar(1)))
      }
    }
    this.rails.count=n
    this.wagons.count=m
    this.rails.instanceMatrix.needsUpdate=this.wagons.instanceMatrix.needsUpdate=true
  }
  animate(now:number){
    for(const [i,o] of this.loose.entries())if(o.visible){
      const {parts,variant}=o.userData
      parts!.forEach((p,k)=>{if(k<=golden)p.visible=k===Math.min(golden,variant)})
      parts![golden+1].scale.setScalar(1+.12*Math.sin(now*4+i))
      // Gold hops to be noticed.
      parts![golden].position.y=.03*Math.abs(Math.sin(now*5))
    }
    // Heads go down to graze.
    for(const [i,o] of this.cows.entries())o.children[1].rotation.x=.45+.45*Math.sin(now*1.3+i*2)
    for(const s of this.stations)if(s.visible)s.children[2].scale.setScalar(1.2+.8*Math.sin(now*3))
  }
  snapshot(){return [...seats.map(i=>this.cars[i]|this.gold[i]<<4),this.horns.reduce((n,v,i)=>n|v<<3*i,0)]}
  present(d:Int16Array){
    for(const i of seats){
      this.cars[i]=Math.min(longest,d[i]&15)
      this.gold[i]=Math.min(this.cars[i],d[i]>>4&15)
      this.horns[i]=(d[4]>>3*i)&7
      if(this.heads[i])this.couple(i)
    }
  }
}
