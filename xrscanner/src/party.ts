import {aloft} from './derby.ts'
import * as T from 'three'
import {Ground} from './ground.ts'
import type {Point} from './alignment.ts'
import type {Arena,Racer} from './arena.ts'
import {blocks} from './pieces.ts'
import type {Rally} from './rally.ts'
import {spawn} from './round.ts'
import type {Site} from './site.ts'
import type {Solid} from './solids.ts'
import {goldBrick} from './toys.ts'

export type Show='vote'|'setup'|'ready'|'play'|'result'|'over'
const shows:Show[]=['vote','setup','ready','play','result','over']
export const games=[
  {name:'Drop tower',info:'Tiles fall after you step on them. Last one up wins',goal:'Stay up. Keep moving',color:0x5fd6ff,icon:'M4 6h6v3H4zM14 6h6v3h-6zM9 12h6v3H9zM5 18v3m7-3v3m7-9v9'},
  {name:'Dash',info:'First through the obstacles to the finish',goal:'Get to the finish first',color:0xffcb45,icon:'M5 21V4m0 1h14l-3 4 3 4H5M9 5v8m5-8v8'},
  {name:'Jump club',info:'Jump the bars. They get faster',goal:'Jump the bars, stay in the ring',color:0xff7a59,icon:'M12 13L3 9m9 4 9 4M12 11a2 2 0 1 0 .1 0M4 19h16'},
  {name:'Hot potato',info:'Tag someone before it blows up',goal:'Don’t be the one who has it',color:0xff4f6d,icon:'M12 8a6 6 0 1 0 .1 0M12 8V4h4l2-2M9 14h.1'},
  {name:'Gold rush',info:'Collect the most gold',goal:'Grab the gold',color:0xffc21f,icon:'M5 9l7-4 7 4-7 4zM5 9v7l7 4 7-4V9M12 13v7'},
  {name:'Last spot',info:'One spot too few. Get to one before the time runs out',goal:'Get on a spot when they light up',color:0xb07cff,icon:'M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-.1-1M19 16a2.5 2.5 0 1 1-.1-1'},
  {name:'Red light',info:'Collect gold, but freeze when the light turns red',goal:'Gold! And don’t move on red',color:0xff5a52,icon:'M8 3h8v18H8zM12 6.5h.1M12 12h.1M12 17.5h.1'}
]
export const [tower,dash,club,potato,gold,spots,freeze]=games.map((_,i)=>i)
// The card that leaves it to chance.
export const chance=15
const seats=[0,1,2,3],prizes=[5,3,2,1]
const voting=8,settle=1.8,showing=2
// The tower ------------------------------------------------------------
export const storey=.3
// Seconds of looking for room. After that it is the tower wherever there is
// the most: it hangs in the air and brings a floor of its own.
const patience=2.5
const rings=3,thick=.028,crumble=.95
export const levels=3
const cells:{u:number,v:number}[]=[]
for(let v=-rings;v<=rings;v++)for(let u=-rings;u<=rings;u++)if(Math.abs(u+v)<=rings)cells.push({u,v})
export const tiles=cells.length*levels
const tints=[0x5b7cff,0x2fc4c0,0xffb347]
// The club -------------------------------------------------------------
const bar=.013,second=12,chances=2
// The first bar waits a second before it starts.
export const sweep=(time:number)=>{const t=Math.max(0,time-1);return 1.3*t+.045*t*t}
export const counter=(t:number)=>{const s=Math.max(0,t-second);return -(.8*s+.03*s*s)}
// Alone there is nobody to beat but these marks, for 1, 3 and 5 points:
// seconds on the tower and in the club, and pieces of gold.
const marks:Record<number,number[]>={0:[8,20,35],2:[8,18,30],4:[5,10,16],5:[10,20,32],6:[4,8,13]}
// The spots ------------------------------------------------------------
export const spotRadius=.14
const pause=1.5
// Time to cross the whole place, and less of it every time.
const window=(k:number,size:number)=>(1+2.2*size/.72)*Math.max(.5,.93**k)
const lot=(n:number)=>{const v=Math.sin(n*127.1+3.7)*43758.5453;return v-Math.floor(v)}
// The light ------------------------------------------------------------
export const [green,amber,red]=[0,1,2]
const reaction=.45
// The potato -----------------------------------------------------------
const touch=.27

function bomb(){
  const b=blocks()
  b.tube(0x2a3038,0,.035,0,.03,.03,.045,10)
  b.tube(0x2a3038,0,.062,0,.045,.028,.03,10)
  b.tube(0xffd23f,0,.084,0,.014,.02,.014,8)
  const root=new T.Group(),spark=new T.Mesh(new T.OctahedronGeometry(.018),new T.MeshBasicMaterial({color:0xffb02e}))
  spark.position.y=.106
  root.add(b.bake(),spark)
  return root
}

// Short games one after the other. Between them everyone votes for the next
// one. Whoever collects the most points over all of them wins the evening.
export class Party {
  stage:Show='vote'
  no=1
  total=5
  until=0
  game=0
  options:number[]=[]
  // The card each player chose, one more than its number, 0 for none.
  votes=[0,0,0,0]
  playing=0
  out=0
  places=[0,0,0,0]
  notice=''
  center=new T.Vector3()
  // Distance between tiles, or the radius of the ring.
  size=.19
  began=0
  // Who has the potato, and when it goes off. Only the host knows that.
  holder=-1
  fuse=0
  coins=Array.from({length:10},()=>goldBrick())
  found=[0,0,0,0]
  // Knocks each player can still take in the club.
  lives=[0,0,0,0]
  // What the last game was worth to someone who plays alone.
  earned=0
  local=new T.Group()
  // The tile this player is about to shake.
  aimed=-1
  // Tiles: 0 stands, 1 shakes, 2 is gone.
  tile=new Uint8Array(tiles)
  // The course of the dash, shared with the rally.
  private course:Rally
  private due=new Float64Array(tiles)
  private fell=new Float64Array(tiles).fill(-1)
  private last=-1
  private tagged=0
  // When each player last had a tile below.
  private stood=[0,0,0,0]
  // Who gets put on the tower or into the club right now, in the middle of a
  // game, one bit each. And until when.
  landing=0
  private arrive=[0,0,0,0]
  private kept=0
  // How many times the spots have lit up, how many there are, and when.
  beat=0
  count=0
  private watching=0
  opens=0
  // The spots somebody stands on, for everyone to see.
  taken=0
  private lamp=new T.Group()
  private ring=new T.Mesh(new T.RingGeometry(.965,1,72).rotateX(-Math.PI/2).translate(0,.005,0),new T.MeshBasicMaterial({transparent:true,opacity:.8,depthWrite:false}))
  private lamps:T.Mesh<T.SphereGeometry,T.MeshBasicMaterial>[]=[]
  private marks:T.Group[]=[]
  private nextCoin=0
  private nextTry=0
  private clock=0
  private mesh:T.InstancedMesh
  private stand=new T.Group()
  private bars:T.Object3D[]
  private potato=bomb()
  private matrix=new T.Matrix4()
  private turn=new T.Quaternion()
  private at=new T.Vector3()
  private scale=new T.Vector3()
  constructor(course:Rally){
    this.course=course
    const g=new T.CylinderGeometry(1/Math.sqrt(3)-.012,1/Math.sqrt(3)-.07,1,6)
    this.mesh=new T.InstancedMesh(g,new T.MeshLambertMaterial({flatShading:true}),tiles)
    this.mesh.frustumCulled=false
    const color=new T.Color()
    for(let i=0;i<tiles;i++)this.mesh.setColorAt(i,color.setHex(tints[Math.floor(i/cells.length)]).multiplyScalar(i%3?1:.86))
    const b=blocks()
    b.tube(0x232b38,0,.03,0,.05,.06,.045,14)
    b.tube(0xffd23f,0,.085,0,.028,.05,.022,12)
    const post=b.bake(),floor=new T.Mesh(new T.RingGeometry(.955,1,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xff7a59,side:T.DoubleSide,transparent:true,opacity:.9}))
    const disc=new T.Mesh(new T.CircleGeometry(.95,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x2a3a52,transparent:true,opacity:.35,depthWrite:false}))
    floor.position.y=disc.position.y=.005
    this.bars=[0xff5a52,0x3fa7ff].map(c=>{
      for(const s of [-1,1])for(let i=0;i<6;i++)b.box(i%2?0xf4f7fa:c,s*(.11+.158*i),.05,0,.158,2*bar,2*bar)
      return b.bake()
    })
    this.stand.add(disc,floor,post,...this.bars)
    // It hangs over the middle, and a ring around the place has its color.
    this.lamp.add(new T.Mesh(new T.CylinderGeometry(.03,.03,.3,16).translate(0,.62,0),new T.MeshStandardMaterial({color:0x232b38,roughness:.6})),this.ring)
    for(let i=0;i<3;i++){
      const m=new T.Mesh(new T.SphereGeometry(.042,16,10),new T.MeshBasicMaterial())
      m.position.y=.53+.09*i
      this.lamps.push(m);this.lamp.add(m)
    }
    for(let i=0;i<3;i++){
      const g=new T.Group(),mat=new T.MeshBasicMaterial({color:0xb07cff,transparent:true,opacity:.75,side:T.DoubleSide,depthWrite:false})
      const disc=new T.Mesh(new T.CircleGeometry(spotRadius,32).rotateX(-Math.PI/2),mat),beam=new T.Mesh(new T.CylinderGeometry(spotRadius,spotRadius,1,24,1,true).translate(0,.5,0),mat.clone())
      disc.position.y=.006
      g.add(disc,beam)
      this.marks.push(g)
    }
    this.local.add(this.mesh,this.stand,this.potato,this.lamp,...this.marks)
    this.reset()
  }
  reset(total=5){
    this.stage='vote'
    this.no=1
    this.total=total
    this.ground=undefined
    this.waited=this.until=this.playing=this.out=this.nextTry=0
    this.last=this.holder=-1
    this.options=[]
    this.votes.fill(0);this.places.fill(0);this.found.fill(0)
    this.notice=''
    this.tile.fill(0);this.fell.fill(-1)
    for(const o of this.coins)o.visible=false
    this.local.visible=false
    this.placed=false
  }
  placed=false
  get racing(){return this.game===dash && this.stage!=='vote' && this.stage!=='over'}
  get over(){return this.stage==='over'}
  get live(){return this.stage==='play'}
  // Gold decides.
  get golden(){return this.game===gold || this.game===freeze}
  // On the platforms every tile counts, so nothing bridges a gap there.
  get exact(){return this.game===tower && (this.stage==='ready' || this.stage==='play' || this.stage==='result')}
  alive(id:number){return !!(this.playing&(1<<id)) && !(this.out&(1<<id))}
  get left(){return seats.filter(i=>this.alive(i)).length}
  // Tiles --------------------------------------------------------------
  private tileAt(i:number,out:T.Vector3){
    const {u,v}=cells[i%cells.length],n=Math.floor(i/cells.length)
    return out.set(this.center.x+this.size*(u+v/2),this.center.y+storey*(n+1),this.center.z+this.size*v*Math.sqrt(3)/2)
  }
  solids(out:Solid[]){
    if(!this.exact)return
    const w=this.size/2,d=this.size*Math.sqrt(3)/4
    for(let i=0;i<tiles;i++)if(this.tile[i]<2){
      this.tileAt(i,this.at)
      out.push({x:this.at.x,y:this.at.y-thick,z:this.at.z,yaw:0,w,d,h:thick,thin:true})
    }
  }
  // The tile under a ride, standing or shaking.
  under(p:Point){
    const n=Math.round((p.y-this.center.y)/storey)-1
    if(n<0 || n>=levels || Math.abs(p.y-this.center.y-storey*(n+1))>.05)return -1
    const v=Math.round((p.z-this.center.z)/(this.size*Math.sqrt(3)/2)),u=Math.round((p.x-this.center.x)/this.size-v/2)
    if(Math.abs(u)>rings || Math.abs(v)>rings || Math.abs(u+v)>rings)return -1
    const i=n*cells.length+cells.findIndex(c=>c.u===u && c.v===v)
    return this.tile[i]<2?i:-1
  }
  // A tile to go to next, for bots: one that stands, with others around it.
  escape(p:Point,out:T.Vector3){
    const n=T.MathUtils.clamp(Math.round((p.y-this.center.y)/storey)-1,0,levels-1),here=this.under(p)
    let best=-Infinity
    for(let k=0;k<cells.length;k++){
      const i=n*cells.length+k
      if(this.tile[i] || i===here)continue
      this.tileAt(i,this.at)
      const d=Math.hypot(this.at.x-p.x,this.at.z-p.z)
      if(d>this.size*1.6)continue
      let around=0
      const {u,v}=cells[k]
      for(let j=0;j<cells.length;j++){
        const c=cells[j],a=c.u-u,b=c.v-v
        if(Math.max(Math.abs(a),Math.abs(b),Math.abs(a+b))===1 && !this.tile[n*cells.length+j])around++
      }
      const value=around+Math.random()*1.5-d
      if(value>best){best=value;out.copy(this.at)}
    }
    return best>-Infinity
  }
  // Spots --------------------------------------------------------------
  get closes(){return this.opens+window(this.beat,this.size)}
  lit(now:number){return this.live && this.game===spots && this.count>0 && now>=this.opens && now<this.closes}
  // Everyone works out the same places.
  spot(i:number,out=new T.Vector3()){
    const seed=Math.round(this.center.x*100)*7+Math.round(this.center.z*100)*13+this.beat*31
    const a=Math.PI*2*(lot(seed)+(i+.2*lot(seed+i+5))/this.count),r=this.size*(this.count>1?.62+.28*lot(seed+i+9):.8*lot(seed+i+9))
    return out.set(this.center.x+r*Math.sin(a),this.center.y,this.center.z+r*Math.cos(a))
  }
  // The closest one to each spot has it.
  private seated(players:Racer[]){
    const safe=new Map<number,number>()
    for(let i=0;i<this.count;i++){
      this.spot(i,this.at)
      let best=spotRadius+.03,who=-1
      for(const p of players){
        const d=Math.hypot(p.position.x-this.at.x,p.position.z-this.at.z)
        if(d<best && !safe.has(p.id) && Math.abs(p.position.y-this.at.y)<.25){best=d;who=p.id}
      }
      if(who>=0)safe.set(who,i)
    }
    return safe
  }
  private music(now:number,players:Racer[],arena:Arena){
    if(!this.count){this.count=Math.max(1,Math.min(3,players.length-1));this.beat=0;this.opens=now+pause}
    const safe=this.seated(players)
    this.taken=now<this.opens?0:[...safe.values()].reduce((n,i)=>n|1<<i,0)
    if(now<this.closes)return
    // If nobody got there everyone gets another go.
    if(safe.size || players.length<2)for(const p of players)if(!safe.has(p.id)){
      if(--this.lives[p.id]<=0)this.lose(p.id,arena,'no spot left')
      else this.notice=this.name(arena,p.id)+(arena.practice && !p.id?' were':' was')+' too late'
    }
    this.beat++
    this.count=Math.max(1,Math.min(3,this.left-1))
    this.opens=now+pause
    this.taken=0
  }
  // Red light ----------------------------------------------------------
  // The same sequence for everyone: a while of green, a warning, then red.
  signal(now:number){
    const seed=Math.round(this.center.x*100)*3+Math.round(this.center.z*100)*11
    let t=now-this.began
    for(let k=0;k<40;k++){
      const go=2.6+2.6*lot(seed+k),stop=1.7+1.3*lot(seed+k+50)
      if(t<go)return green
      if(t<go+.7)return amber
      if(t<go+.7+stop)return red
      t-=go+.7+stop
    }
    return green
  }
  private still(now:number,players:Racer[],arena:Arena){
    // Red long enough for everyone to have seen it.
    if(this.signal(now)!==red || this.signal(now-reaction)!==red)return
    for(const p of players){
      const v=p.motion?.velocity
      if(!v || Math.hypot(v.x,v.z)<.12 || arena.stunned(p.id) || !arena.crash(p.id))continue
      const n=Math.min(2,this.found[p.id])
      this.found[p.id]-=n
      this.notice=this.name(arena,p.id)+' moved'+(n?' · −'+n+' gold':'')
    }
  }
  // Where a player starts.
  grid(id:number){
    if(this.game===dash)return this.course.grid(id)
    const a=Math.PI/4+id*Math.PI/2,r=this.game===tower?0:this.game===club?.55*this.size:.4
    const at=new T.Vector3(this.center.x+r*Math.sin(a),this.center.y,this.center.z+r*Math.cos(a))
    if(this.game===tower){
      const [u,v]=[[-2,0],[2,0],[0,-2],[0,2]][id]
      this.tileAt((levels-1)*cells.length+cells.findIndex(c=>c.u===u && c.v===v),at)
    }
    // Facing the middle.
    return {at,yaw:Math.atan2(at.x-this.center.x,at.z-this.center.z)}
  }
  private join(id:number,now:number,arena:Arena){
    this.arrive[id]=now+.7
    this.stood[id]=now+.7
    arena.settle(id)
  }
  // For whoever comes in late: a tile of the highest storey that has any left,
  // the closest to where they would have started.
  entry(id:number){
    const start=this.grid(id)
    if(this.game!==tower)return start
    for(let n=levels-1;n>=0;n--){
      let best=-1,least=Infinity
      for(let k=0;k<cells.length;k++){
        const i=n*cells.length+k
        if(this.tile[i])continue
        this.tileAt(i,this.at)
        const d=Math.hypot(this.at.x-start.at.x,this.at.z-start.at.z)
        if(d<least){least=d;best=i}
      }
      if(best>=0){this.tileAt(best,start.at);break}
    }
    return start
  }
  // The vote -----------------------------------------------------------
  private get deck(){return games.map((_,i)=>i).filter(i=>i!==this.last && (i!==potato || this.crowd>1))}
  private crowd=0
  private deal(now:number){
    this.stage='vote'
    this.until=now+voting
    const {deck}=this
    this.options=Array.from({length:3},()=>deck.splice(Math.floor(Math.random()*deck.length),1)[0]).concat(chance)
    this.votes.fill(0)
    this.playing=this.out=0
    this.places.fill(0)
  }
  vote(id:number,card:number){if(this.stage==='vote' && card<this.options.length)this.votes[id]=card+1}
  tally(card:number){return this.votes.filter(v=>v===card+1).length}
  private choose(arena:Arena,only?:number){
    const most=Math.max(...this.options.map((_,i)=>this.tally(i)))
    const tied=this.options.filter((_,i)=>this.tally(i)===most)
    let pick=most?tied[Math.floor(Math.random()*tied.length)]:chance
    // The last opponent may have left since the cards were dealt.
    if(pick===chance || pick===potato && this.crowd<2){
      const any=this.deck
      pick=any[Math.floor(Math.random()*any.length)]
    }
    if(only!==undefined)pick=only
    this.game=pick
    this.stage='setup'
    this.placed=false
    this.nextTry=0
    this.playing=arena.players.reduce((n,p)=>n|1<<p.id,0)
    this.out=0
    this.places.fill(0);this.found.fill(0);this.lives.fill(chances)
    this.tile.fill(0);this.fell.fill(-1);this.due.fill(0)
    this.holder=-1
    this.beat=this.count=this.taken=0
    for(const o of this.coins)o.visible=false
    if(pick===dash){this.course.auto=Math.min(12,5+this.no);this.course.reset(1)}
  }
  // Find room. Everything stands clear of real furniture and walls.
  private place(now:number,dt:number,arena:Arena,base:T.Vector3,site:Site):string|undefined{
    if(this.game===dash){
      const need=this.course.update(now,dt,arena,base,site)
      if(!this.course.placed)return need
      this.placed=this.course.stage==='ready'
      return
    }
    if(this.clock<this.nextTry)return this.need
    this.nextTry=this.clock+.15
    this.tries++
    const p=site.floor(base.x,base.y,base.z,.15,1.2)
    if(!p)return this.need='Walk around · Setting the stage'
    const high=this.game===tower,heights=high?[.36,.62,.95]:[.05,.14]
    let best:{p:T.Vector3,r:number}|undefined
    for(let i=0;i<14;i++){
      const a=i*2.4,d=i?.25+.08*i:0,q=site.floor(p.x+d*Math.sin(a),p.y,p.z+d*Math.cos(a),.15,.15)
      if(!q)continue
      let r=Infinity
      for(let k=0;k<8;k++){
        const yaw=k*Math.PI/4
        let free=site.room(q,yaw,.8,heights)
        // The others play on the floor itself, so it has to be there.
        if(!high)for(const s of [.35,.55,.75])if(s<free && !site.floor(q.x-s*Math.sin(yaw),q.y,q.z-s*Math.cos(yaw),.08,.08))free=s-.15
        r=Math.min(r,free)
      }
      if(!best || r>best.r+.03)best={p:q,r}
    }
    // Rather a bit smaller than waiting.
    const least=high?this.waited>patience?0:this.waited>1?.15*(rings+.6):.5:this.waited>1?.32:.38
    if(!best || best.r<least)return this.need='Needs a clear spot '+Math.round(200*least)+' cm wide'
    this.center.copy(best.p)
    this.size=high?T.MathUtils.clamp(best.r/(rings+.6),.15,.2):T.MathUtils.clamp(best.r-.06,.32,.7)
    this.placed=true
  }
  // The host may sit on a cupboard or in a corner. Then it goes where there
  // was room before, where the most room is, or where somebody else is.
  private tries=0
  private elsewhere(arena:Arena,base:T.Vector3,{map}:Site){
    const reach=map instanceof Ground && map.reach?.ready && map.reach.size>.5?map.reach:undefined
    const spots=[...this.ground?[this.ground]:[],...reach?[reach.heart,reach.pick(base,{ideal:.8})??reach.heart]:[],...arena.players.filter(p=>p.id).map(p=>p.position)]
    return spots[this.tries%(spots.length+1)]??base
  }
  private waited=0
  private ground?:T.Vector3
  private need='Looking for room'
  private failed=0
  // Returns what is missing.
  update(now:number,dt:number,arena:Arena,base:T.Vector3,site:Site):string|undefined{
    this.clock+=dt
    const {players}=arena
    this.crowd=players.length
    if(this.stage==='vote'){
      if(!this.options.length){this.deal(now);return}
      const in4=players.every(p=>this.votes[p.id])
      // Everyone has voted. A moment to see the result.
      if(in4 && this.until>now+.7)this.until=now+.7
      if(now>=this.until){this.choose(arena);this.failed=0}
    }else if(this.stage==='setup'){
      this.waited+=dt
      const need=this.place(now,dt,arena,this.waited>.2?this.elsewhere(arena,base,site):base,site)
      if(this.placed){
        this.waited=0
        this.ground=(this.game===dash?this.course.start.position:this.center).clone()
        this.stage='ready'
        this.until=this.game===dash?this.course.until:now+settle
        arena.revive()
        this.notice=''
        return
      }
      // No room for this one here. Take another rather than wait forever.
      if((this.failed+=dt)>1.5){this.last=this.game;this.choose(arena,this.waited>patience?tower:undefined);this.failed=0;this.notice='No room for that · '+games[this.game].name+' instead'}
      return need
    }else if(this.stage==='ready'){
      if(this.game===dash)this.course.update(now,dt,arena,base,site)
      if(this.game===dash?this.course.stage==='race':now>=this.until){
        this.stage='play'
        this.began=now
        this.until=this.game===dash?this.course.until:now+(this.game===gold?35:this.game===freeze?40:this.game===tower?100:90)
        this.nextCoin=0
        this.stood.fill(now)
        if(this.game===potato)this.light(now,players)
      }
    }else if(this.stage==='play'){
      const still=players.filter(p=>this.alive(p.id))
      if(this.game===dash){
        this.course.update(now,dt,arena,base,site)
        this.until=this.course.until
        if(this.course.notice){this.notice=this.course.notice;this.course.notice=''}
        if(this.course.stage==='result'){this.places=[...this.course.places];this.finish(now,arena,true)}
        return
      }
      // Whoever leaves the room is out.
      for(const i of seats)if(this.alive(i) && !players.some(p=>p.id===i))this.out|=1<<i
      // One can join in at any time, or take over from a bot.
      const {bots}=arena,staged=this.game===tower || this.game===club
      this.landing=0
      for(const {id,position:p} of players){
        const fresh=!(this.playing&(1<<id))
        if(fresh){this.playing|=1<<id;this.found[id]=0;this.lives[id]=chances}
        if(!staged || !this.alive(id))continue
        const off=this.game===tower?p.y<this.center.y+storey*.45:Math.hypot(p.x-this.center.x,p.z-this.center.z)>this.size
        if(fresh || this.kept&~bots&(1<<id) && off)this.join(id,now,arena)
        if(now<this.arrive[id])this.landing|=1<<id
      }
      this.kept=bots
      if(this.game===tower)this.drop(now,still,arena)
      else if(this.game===club)this.spin(now,still,arena)
      else if(this.game===potato)this.pass(now,still,arena)
      else if(this.game===spots)this.music(now,still,arena)
      else{
        this.collect(now,still,base,site)
        if(this.game===freeze)this.still(now,still,arena)
      }
      // With only bots left it is over soon.
      if(this.playing&~arena.bots && !(this.playing&~this.out&~arena.bots))this.until=Math.min(this.until,Math.max(now,(this.watching||=now)+4))
      else this.watching=0
      const first=seats.filter(i=>this.playing&(1<<i)).length,done=this.golden?false:this.left<=(first>1?1:0)
      if(done || now>=this.until)this.finish(now,arena,false)
    }else if(this.stage==='result' && now>=this.until){
      this.last=this.game
      if(this.no>=this.total)this.stage='over'
      else{this.no++;this.deal(now)}
    }
  }
  private name(arena:Arena,id:number){return arena.name(id)}
  private lose(id:number,arena:Arena,how:string){
    if(!this.alive(id))return
    // The first one out gets the last place.
    this.places[id]=this.left
    this.out|=1<<id
    this.notice=this.name(arena,id)+(arena.practice && !id?' are out':' is out')+' · '+how
  }
  private finish(now:number,arena:Arena,paid:boolean){
    if(!paid){
      if(this.golden){
        const ids=seats.filter(i=>this.playing&(1<<i))
        for(const i of ids)this.places[i]=1+ids.filter(k=>this.found[k]>this.found[i]).length
      }else for(const i of seats)if(this.alive(i))this.places[i]=1
      const n=seats.filter(i=>this.playing&(1<<i)).length
      if(n===1){
        const id=seats.find(i=>this.playing&(1<<i))!,did=this.golden?this.found[id]:now-this.began
        this.earned=[5,3,1][[2,1,0].findIndex(k=>did>=(marks[this.game]?.[k]??Infinity))]??0
        arena.scores[id]+=this.earned
      }else for(const i of seats)if(this.places[i])arena.scores[i]+=n>1 && this.places[i]===n?1:prizes[this.places[i]-1]
    }
    if(paid)this.earned=0
    this.stage='result'
    this.until=now+showing
    this.holder=-1
    for(const o of this.coins)o.visible=false
  }
  private drop(now:number,players:Racer[],arena:Arena){
    for(const p of players){
      if(this.landing&(1<<p.id))continue
      const i=this.under(p.position)
      if(i>=0)this.stood[p.id]=now
      // Furniture beside the tower doesn't save anyone either.
      if(p.position.y<this.center.y+storey*.45 || now-this.stood[p.id]>1.6){this.lose(p.id,arena,'fell off');continue}
      if(p.motion?.airborne)continue
      if(i>=0 && !this.tile[i]){this.tile[i]=1;this.due[i]=now+crumble}
    }
    for(let i=0;i<tiles;i++)if(this.tile[i]===1 && now>=this.due[i])this.tile[i]=2
    // Nobody can sit it out. After a while tiles go on their own.
    const t=now-this.began
    if(t>25 && now>=this.nextCoin){
      this.nextCoin=now+Math.max(.12,.7-.012*(t-25))
      const top=Math.max(...players.map(p=>Math.round((p.position.y-this.center.y)/storey)-1),0)
      const standing=cells.map((_,k)=>Math.min(levels-1,top)*cells.length+k).filter(i=>!this.tile[i])
      const i=standing[Math.floor(Math.random()*standing.length)]
      if(i!==undefined){this.tile[i]=1;this.due[i]=now+crumble}
    }
  }
  // Whoever is out gets to rattle the tiles of the others.
  haunt(aim:T.Vector3|undefined,now:number){
    const i=aim && this.live && this.game===tower?this.under(aim):-1
    if(i<0 || this.tile[i])return false
    this.tile[i]=1
    this.due[i]=now+.6
    return true
  }
  haunts(id:number){return this.live && this.game===tower && !!(this.playing&(1<<id)) && !this.alive(id)}
  // Angles of the bars that turn right now.
  arms(now:number){const t=Math.max(0,now-this.began);return t>second?[sweep(t),counter(t)]:[sweep(t)]}
  // A bar grows out of the middle, so nobody finds it under their feet.
  private long(i:number,now:number){return T.MathUtils.clamp((now-this.began-(i?second:0))/1.8,.05,1)}
  hits(p:Point,now:number,body=.055){
    if(p.y>this.center.y+.075)return false
    const x=p.x-this.center.x,z=p.z-this.center.z
    return this.arms(now).some((a,i)=>Math.abs(x*Math.cos(a)-z*Math.sin(a))<this.size*this.long(i,now) && Math.abs(x*Math.sin(a)+z*Math.cos(a))<body+bar)
  }
  private spin(now:number,players:Racer[],arena:Arena){
    for(const p of players){
      if(this.landing&(1<<p.id))continue
      if(this.hits(p.position,now) && !arena.stunned(p.id) && !arena.shielded(p.id)){
        if(--this.lives[p.id]<=0)this.lose(p.id,arena,'didn’t jump')
        else if(arena.crash(p.id))this.notice=this.name(arena,p.id)+(arena.practice && !p.id?' have':' has')+' one try left'
      }
      else if(Math.hypot(p.position.x-this.center.x,p.position.z-this.center.z)>this.size+.07)this.lose(p.id,arena,'left the ring')
    }
  }
  private light(now:number,players:Racer[]){
    const still=players.filter(p=>this.alive(p.id))
    this.holder=still[Math.floor(Math.random()*still.length)]?.id??-1
    this.fuse=now+9+7*Math.random()
    this.tagged=now
  }
  private pass(now:number,players:Racer[],arena:Arena){
    const has=players.find(p=>p.id===this.holder)
    if(!has){this.light(now,players);return}
    if(now>=this.fuse){
      this.lose(has.id,arena,'boom')
      if(this.left>1)this.light(now,players)
      else this.holder=-1
      return
    }
    // A moment to get away before it can come back.
    if(now<this.tagged+.7)return
    const next=players.find(p=>p.id!==has.id && Math.abs(p.position.y-has.position.y)<.2 && Math.hypot(p.position.x-has.position.x,p.position.z-has.position.z)<touch)
    if(next){this.holder=next.id;this.tagged=now}
  }
  private collect(now:number,players:Racer[],base:T.Vector3,site:Site){
    if(now>=this.nextCoin){
      this.nextCoin=now+.45
      const o=this.coins.find(o=>!o.visible),from=players[Math.floor(Math.random()*players.length)]?.position??base
      const p=o && spawn(from.y<this.center.y-.3?base:from,site.map,site.cell,Math.random()<.6,this.coins)
      if(o && p){o.position.copy(p);o.visible=true}
    }
    for(const o of this.coins)if(o.visible){
      const p=players.find(p=>!aloft(p.motion) && Math.abs(p.position.y-o.position.y)<.2 && Math.hypot(p.position.x-o.position.x,p.position.z-o.position.z)<.17)
      if(p){o.visible=false;this.found[p.id]++}
    }
  }
  // Drawing ------------------------------------------------------------
  // where tells the place of a player, for the potato on its back.
  draw(now:number,where:(id:number)=>Point|undefined){
    const show=this.stage==='ready' || this.stage==='play' || this.stage==='result'
    this.local.visible=show
    if(!show)return
    this.mesh.visible=this.game===tower
    this.stand.visible=this.game===club
    if(this.game===tower){
      for(let i=0;i<tiles;i++){
        this.tileAt(i,this.at)
        const state=this.tile[i]
        let size=1
        if(state===1){this.at.x+=.004*Math.sin(now*47+i);this.at.y-=.006+.003*Math.sin(now*61+i*2)}
        if(state===2){
          // Fall out of sight.
          if(this.fell[i]<0)this.fell[i]=now
          const t=now-this.fell[i]
          this.at.y-=4*t*t
          size=t>.7?0:1-t
        }else this.fell[i]=-1
        if(i===this.aimed && !state)this.at.y+=.012+.004*Math.sin(now*12)
        this.at.y-=thick/2
        this.mesh.setMatrixAt(i,this.matrix.compose(this.at,this.turn.identity(),this.scale.set(size*this.size,thick,size*this.size)))
      }
      this.mesh.instanceMatrix.needsUpdate=true
    }else if(this.game===club){
      this.stand.position.copy(this.center)
      this.stand.scale.set(this.size,1,this.size)
      const angles=this.arms(this.stage==='play'?now:this.began=now)
      this.bars.forEach((b,i)=>{b.visible=i<angles.length && this.stage!=='result';b.rotation.y=angles[i]??0;b.scale.x=this.long(i,now)})
    }
    this.lamp.visible=this.game===freeze
    if(this.game===freeze){
      this.lamp.position.copy(this.center)
      const on=this.stage==='play'?this.signal(now):red
      this.ring.scale.set(this.size+.12,1,this.size+.12)
      this.ring.material.color.setHex([0x3ddc6a,0xffc21f,0xff4a3d][on])
      for(const [i,m] of this.lamps.entries()){m.material.color.setHex(i===on?[0x3ddc6a,0xffc21f,0xff4a3d][i]:[0x123a20,0x4a3a10,0x4a1814][i]);m.scale.setScalar(i===on?1.15:.9)}
    }
    const lit=this.lit(now),share=lit?(this.closes-now)/(this.closes-this.opens):0
    for(const [i,g] of this.marks.entries()){
      if(!(g.visible=lit && i<this.count))continue
      this.spot(i,g.position)
      const mine=!!(this.taken&(1<<i))
      g.children[1].scale.y=.02+.5*share
      for(const o of g.children){const m=(o as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>).material;m.color.setHex(mine?0x3ddc6a:share<.3?0xff4a3d:0xb07cff);m.opacity=o===g.children[1]?.22:.55+.2*Math.sin(now*(share<.3?22:9))}
    }
    const at=this.game===potato && this.holder>=0?where(this.holder):undefined
    this.potato.visible=!!at
    if(at){
      this.potato.position.set(at.x,at.y+.3+.012*Math.sin(now*9),at.z)
      this.potato.rotation.y=now*2
      this.potato.children[1].scale.setScalar(1+.7*Math.abs(Math.sin(now*14)))
    }
    for(const [i,o] of this.coins.entries())if(o.visible)o.rotation.y=now*2.4+i
  }
  // The wire -------------------------------------------------------------
  snapshot(now:number){
    const pack=(list:number[],bits:number)=>list.reduce((n,v,i)=>n|v<<bits*i,0),cm=(v:number)=>Math.round(v*100)
    const words=[shows.indexOf(this.stage)|this.game<<3|this.no<<7,Math.max(0,Math.round((this.until-now)*10)),
      pack(this.options.slice(0,3),4),pack(this.votes,3),this.playing|this.out<<4|(this.holder+1)<<8|(this.live?this.landing:0)<<11,pack(this.places,3)]
    if(this.racing)return words.concat(this.course.snapshot(now))
    // The rest of the words depend on the game.
    words.push(cm(this.center.x),cm(this.center.y),cm(this.center.z),Math.round(this.size*1000),Math.max(0,Math.min(32767,Math.round((now-this.began)*100))))
    if(this.golden)return words.concat(this.found,this.earned)
    if(this.game===spots)return words.concat(this.beat|this.count<<8,Math.max(-32767,Math.min(32767,Math.round((this.opens-now)*100))),this.taken,this.lives.reduce((n,l,i)=>n|l<<i*2,0),this.earned)
    if(this.game===club)return words.concat(this.lives,this.earned)
    if(this.game===tower){
      // Two bits a tile, seven tiles a word.
      for(let i=0;i<tiles;i+=7){
        let word=0
        for(let k=0;k<7 && i+k<tiles;k++)word|=this.tile[i+k]<<2*k
        words.push(word)
      }
      words[5]|=this.earned<<12
    }
    return words
  }
  present(now:number,d:Int16Array){
    const list=(v:number,bits:number,n:number)=>Array.from({length:n},(_,i)=>(v>>bits*i)&((1<<bits)-1))
    this.stage=shows[d[0]&7]??'vote'
    this.game=Math.min(games.length-1,(d[0]>>3)&15)
    this.no=Math.max(1,d[0]>>7)
    this.until=now+Math.max(0,d[1])/10
    this.options=list(d[2],4,3).map(i=>Math.min(i,games.length-1)).concat(chance)
    this.votes=list(d[3],3,4)
    this.playing=d[4]&15;this.out=(d[4]>>4)&15;this.holder=((d[4]>>8)&7)-1;this.landing=(d[4]>>11)&15
    this.places=list(d[5],3,4)
    this.earned=(d[5]>>12)&7
    this.placed=this.stage!=='setup' && this.stage!=='vote'
    if(this.racing){this.course.auto=1;this.course.present(now,d.subarray(6));return}
    this.center.set(d[6]/100,d[7]/100,d[8]/100)
    this.size=T.MathUtils.clamp(d[9]/1000,.1,1)
    this.began=now-Math.max(0,d[10])/100
    if(this.game===spots){
      this.beat=d[11]&255;this.count=Math.min(3,(d[11]>>8)&3)
      this.opens=now+d[12]/100
      this.taken=d[13]&7
      this.lives=seats.map(i=>(d[14]>>i*2)&3)
      this.earned=d[15]&7
    }
    if(this.golden || this.game===club){
      const own=Array.from(d.subarray(11,15),n=>Math.max(0,n))
      if(this.golden)this.found=own;else this.lives=own
      this.earned=d[15]&7
    }
    if(this.game===tower)for(let i=0;i<tiles;i++)this.tile[i]=Math.min(2,(d[11+Math.floor(i/7)]>>2*(i%7))&3)
  }
}
