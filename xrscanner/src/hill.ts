import * as T from 'three'
import type {Arena} from './arena.ts'
import type {Site} from './site.ts'
import type {Solid} from './solids.ts'
import {blocks} from './pieces.ts'

// King of the hill. A castle with a gate on every side stands somewhere in
// the room, and whoever is alive inside earns points for as long as it lasts.
//
// Half the length of a wall in the largest size. Smaller rooms get a smaller
// castle, down to the one with gates that every ride still fits through.
const full=.5
const sizes=[.5,.42,.35]
const tower=.075,wall=.018,gate=.21,high=.2,top=.3
const rising=1.2
const spots=26

function castle(){
  const root=new T.Group(),{box,tube,bake}=blocks(),stone=0xb9b2a4,dark=0x8f887b,light=0xd6cfbf
  for(const x of [-1,1])for(const z of [-1,1]){
    box(stone,x*full,top/2,z*full,2*tower,top,2*tower)
    box(dark,x*full,.02,z*full,2*tower+.02,.04,2*tower+.02)
    for(const u of [-1,1])for(const v of [-1,1])box(light,x*full+u*.055,top+.018,z*full+v*.055,.04,.036,.04)
  }
  const from=full-tower,w=from-gate
  for(let side=0;side<4;side++)for(const s of [-1,1]){
    const u=s*(gate+w/2),put=(c:number,u:number,y:number,along:number,h:number,d:number)=>side%2?box(c,(side>1?1:-1)*full,y,u,d,h,along):box(c,u,y,(side>1?1:-1)*full,along,h,d)
    put(stone,u,high/2,w,high,2*wall)
    put(dark,s*(gate+.012),high/2,.024,high+.02,2*wall+.016)
    for(const t of [-.3,.3])put(light,u+t*w,high+.013,.045,.026,2*wall)
  }
  tube(dark,0,.006,0,.1,.012,.09,20)
  tube(0xe4f8ff,0,.24,0,.008,.48,.008,8)
  root.add(bake())
  const cloth=new T.Mesh(new T.BoxGeometry(.19,.12,.006).translate(.1,.41,0),new T.MeshStandardMaterial({color:0xffffff,roughness:.8,emissive:0x222222}))
  // The floor inside takes the color of whoever holds it.
  const floor=new T.Mesh(new T.PlaneGeometry(2*(full-wall),2*(full-wall)).rotateX(-Math.PI/2).translate(0,.007,0),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.2,depthWrite:false}))
  root.add(cloth,floor)
  root.visible=false
  return {root,cloth,floor}
}

export class Hill {
  private model=castle()
  castle=this.model.root
  half=0
  // Who is inside and in the game.
  inside=0
  private rose=0
  moves=0
  notice=''
  private time=[0,0,0,0]
  private tries=0
  private best?:{c:T.Vector3,half:number,yaw:number,off:number}
  private last=''
  private lastFor=0
  private old?:T.Vector3
  get placed(){return this.castle.visible}
  // How large it is and how long it stays, for whoever hosts next.
  rest(now:number){return [this.half,this.moves-now]}
  stand(now:number,[half,left]:number[]){
    this.half=half
    this.rose=now-rising
    this.moves=now+Math.max(5,left)
  }
  reset(){
    this.half=this.inside=this.rose=this.moves=this.tries=this.lastFor=0
    this.notice=this.last=''
    this.old=this.best=undefined
    this.time.fill(0)
    this.castle.visible=false
  }
  // The walls count once they are up.
  solids(now:number,out:Solid[]){
    const o=this.castle
    if(!o.visible || now<this.rose+rising)return
    const k=this.half/full,{x,y,z}=o.position,yaw=o.rotation.y,s=Math.sin(yaw),c=Math.cos(yaw)
    const add=(u:number,v:number,w:number,d:number,h:number)=>out.push({x:x+k*(c*u+s*v),y,z:z+k*(c*v-s*u),yaw,w:k*w,d:k*d,h:k*h})
    for(const u of [-full,full])for(const v of [-full,full])add(u,v,tower,tower,top)
    const w=(full-tower-gate)/2,m=gate+w
    for(const s of [-1,1])for(const t of [-1,1]){add(t*m,s*full,w,wall,high);add(s*full,t*m,wall,w,high)}
  }
  private local(p:{x:number,z:number}){
    const o=this.castle.position,x=p.x-o.x,z=p.z-o.z,s=Math.sin(this.castle.rotation.y),c=Math.cos(this.castle.rotation.y)
    return {u:c*x-s*z,v:s*x+c*z}
  }
  private world(u:number,v:number,out:T.Vector3){
    const o=this.castle.position,s=Math.sin(this.castle.rotation.y),c=Math.cos(this.castle.rotation.y)
    return out.set(o.x+c*u+s*v,o.y,o.z+c*v-s*u)
  }
  within(p:T.Vector3,margin=0){
    if(!this.placed)return false
    const {u,v}=this.local(p),y=p.y-this.castle.position.y
    return Math.max(Math.abs(u),Math.abs(v))<this.half+margin && y>-.1 && y<.55
  }
  // Where to head first on the way somewhere: through a gate, or around.
  route(from:T.Vector3,to:T.Vector3,out:T.Vector3){
    if(!this.placed)return out.copy(to)
    const a=this.local(from),b=this.local(to),h=this.half,past=h+.17,g=gate*h/full
    const inA=Math.max(Math.abs(a.u),Math.abs(a.v))<h,inB=Math.max(Math.abs(b.u),Math.abs(b.v))<h
    if(inA===inB){
      if(inA)return out.copy(to)
      // Past the corners, if the castle is in between.
      let u=a.u,v=a.v,hit=false
      for(let i=1;i<12;i++){
        const t=i/12
        if(Math.max(Math.abs(a.u+t*(b.u-a.u)),Math.abs(a.v+t*(b.v-a.v)))<h+.08){hit=true;break}
      }
      if(!hit)return out.copy(to)
      let best=Infinity
      for(const x of [-1,1])for(const z of [-1,1]){
        const cu=x*past*1.1,cv=z*past*1.1,d=Math.hypot(cu-a.u,cv-a.v),blocked=[.3,.5,.7].some(t=>Math.max(Math.abs(a.u+t*(cu-a.u)),Math.abs(a.v+t*(cv-a.v)))<h+.05)
        const n=d+Math.hypot(cu-b.u,cv-b.v)+(blocked?5:0)+(d<.14?9:0)
        if(n<best){best=n;u=cu;v=cv}
      }
      return this.world(u,v,out)
    }
    let best=Infinity,gu=0,gv=0
    for(const [x,z] of [[0,1],[0,-1],[1,0],[-1,0]]){
      const n=Math.hypot(x*h-a.u,z*h-a.v)+Math.hypot(x*h-b.u,z*h-b.v)
      if(n<best){best=n;gu=x;gv=z}
    }
    // In front of the gate, then straight through it.
    const across=Math.abs(gu?a.v:a.u),along=gu?a.u*gu:a.v*gv,ready=across<g*.45 && (inA || along>0)
    const d=ready===inA?past:h-.17
    return this.world(gu*d,gv*d,out)
  }
  // Level ground with a way around it, away from whatever should stay clear.
  // A real room often has no such place. off tells what is wrong with this
  // one, as long as one can still play there: floor inside, and two gates that
  // lead somewhere.
  private find(base:T.Vector3,site:Site,busy:T.Vector3[]){
    const k=this.tries++,half=sizes[Math.floor(k/spots)%sizes.length],i=k%spots,a=i*2.4,d=1.5*Math.sqrt(i/spots)
    const c=site.floor(base.x+d*Math.sin(a),base.y,base.z+d*Math.cos(a),.15,.25)
    const flat=(p:T.Vector3)=>c?Math.hypot(p.x-c.x,p.z-c.z):0
    if(!c || !site.open(c) || k<spots*sizes.length && site.far(c) || busy.some(p=>flat(p)<half*1.42+.2) || this.old && flat(this.old)<half)return
    const yaw=k*1.1,reach=half*1.42,seen=[c.y]
    let off=0,holes=0,gates=0
    for(let j=0;j<12;j++){
      const b=yaw+j*Math.PI/6,x=Math.sin(b),z=Math.cos(b)
      const [q,o]=[half*.6,j%3?half:reach].map(r=>site.floor(c.x+r*x,c.y,c.z+r*z,.15,.15)),free=site.free(c,b,reach+.12,.1)>=half+.14
      if(q)seen.push(q.y);else holes++
      if(o)seen.push(o.y);else off++
      for(const p of [q,o])if(p && !site.shared(p))off+=2
      if(!free)off++
      if(!(j%3) && q && o && free)gates++
    }
    // Less will do with every time around.
    const again=Math.floor(k/(spots*sizes.length))
    if(holes>2+2*again || gates<(again?1:2))return
    off+=2*holes
    // It stands at the usual height, whatever the noise says in the middle.
    seen.sort((a,b)=>a-b)
    c.y=seen[seen.length>>1]
    const most=site.level(.035),uneven=Math.max(c.y-seen[0],seen[seen.length-1]-c.y)/most
    if(uneven>2.5+2*again)return
    if(uneven>1)off+=4*uneven
    return {c,half,yaw,off}
  }
  // Returns what is missing before the game can begin.
  update(now:number,dt:number,arena:Arena,base:T.Vector3,site:Site,camps:T.Vector3[],stay:number):string|undefined{
    if(!this.placed){
      const busy=[...camps,...arena.players.map(p=>p.position)]
      for(let n=site.quick?3:1;n--;){
        // Players run around. Rather in their midst than nowhere.
        const found=this.find(base,site,this.tries<spots*sizes.length?busy:camps),round=this.tries%(spots*sizes.length)===0
        if(found && found.off<(this.best?.off??Infinity))this.best=found
        // Nobody waits for a perfect place. Once around, the best one it is.
        const at=found?.off===0?found:round?this.best:undefined
        if(!at)continue
        const o=this.castle
        o.position.copy(at.c)
        o.rotation.y=Math.atan2(Math.sin(at.yaw),Math.cos(at.yaw))
        o.visible=true
        this.half=at.half
        this.rose=now
        this.moves=now+rising+stay
        this.tries=0
        this.best=undefined
        this.inside=0
        this.notice=this.old?'The castle rises somewhere else':''
        return
      }
      if(this.old && this.tries>=spots*sizes.length)this.old=undefined
      return 'Walk around · The castle needs open floor'
    }
    this.inside=0
    if(now<this.rose+rising)return
    let sides=0
    for(const p of arena.players)if(!arena.stunned(p.id) && this.within(p.position)){
      this.inside|=1<<p.id
      arena.engage(p.id)
      sides|=1<<(arena.teams?arena.team(p.id):p.id)
    }
    const alone=sides && !(sides&(sides-1))
    for(const p of arena.players)if(this.inside&(1<<p.id)){
      this.time[p.id]+=dt*(alone?1:.5)
      if(this.time[p.id]>=1){this.time[p.id]--;arena.scores[p.id]+=arena.worth}
    }
    const holder=alone?arena.teams?['Blue','Red'][Math.log2(sides)]:arena.name(Math.log2(sides)):''
    if(holder!==this.last){
      // News once it lasts for a moment.
      this.lastFor+=dt
      if(this.lastFor>.7){this.last=holder;this.lastFor=0;if(holder)this.notice=holder+(holder==='You'?' hold':' holds')+' the castle'}
    }else this.lastFor=0
    if(now>=this.moves){
      this.old=this.castle.position.clone()
      this.castle.visible=false
      this.tries=this.inside=0
    }
  }
  // Runs on every phone. color is that of whoever holds it alone.
  animate(now:number,color:number|undefined){
    const {root,cloth,floor}=this.model
    if(!root.visible)return
    const k=this.half/full,up=Math.min(1,Math.max(.02,(now-this.rose)/rising)),down=Math.min(1,Math.max(.02,(this.moves-now)/.6))
    // Shaking before it goes away.
    const left=this.moves-now,shake=left<3?.004*Math.sin(now*60):0
    root.scale.set(k,k*Math.min(up*(2-up),down),k)
    for(const o of root.children)o.position.x=shake
    cloth.rotation.y=.25*Math.sin(now*2.6)
    const held=this.inside>0,hue=color??(held && Math.sin(now*9)>0?0xff6b5e:0xffffff)
    cloth.material.color.setHex(hue)
    floor.material.color.setHex(hue)
    floor.material.opacity=held?.26+.08*Math.sin(now*5):.12
  }
  // Ages, not times: the clock of a guest is not exactly the one of the host.
  snapshot(now:number){
    return [Math.round(this.half*100),this.inside,Math.min(32767,Math.round((now-this.rose)*10)),Math.max(0,Math.min(32767,Math.round((this.moves-now)*10)))]
  }
  present(now:number,d:ArrayLike<number>){
    this.half=Math.min(60,Math.max(20,d[0]))/100
    this.inside=d[1]&15
    const rose=now-d[2]/10,moves=now+d[3]/10
    if(Math.abs(rose-this.rose)>.2)this.rose=rose
    if(Math.abs(moves-this.moves)>.2)this.moves=moves
  }
}
