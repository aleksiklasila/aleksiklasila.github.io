import {Ray,Vector3} from 'three'
import type {Ground} from './ground.ts'
import type {Point} from './alignment.ts'
import {rides,type Ride} from './chassis.ts'
import {bodies} from './explored.ts'

// Where people can actually get to. Depth sees floor through glass, in
// mirrors, and beyond walls that aren't scanned yet, so ground alone doesn't
// mean that anyone gets there. This walks the measured floor from where the
// player stands and from the ride, and keeps the part they have in common.
// A bit of it each frame, over and over, since the scan keeps growing.
const n=96,cells=n*n,pitch=.1,budget=420,slice=.7 // milliseconds
const line=new Ray()
const around=[[1,0],[-1,0],[0,1],[0,-1]]
const up=.9 // the least an eye is above what someone stands on

// Where this phone hasn't been, the word of the others counts. If one of them
// measured a wall, what looks like floor from here is a reflection.
const ask=(map:Ground,x:number,z:number,l:number,body:(typeof bodies)[Ride],alone=false)=>!alone && map.friends?.wall(x,z)?Infinity:map.probe(x,z,l,l,body)??map.friends?.probe(x,z,l,body.climb)

export class Reach {
  // Usable area in m².
  size=0
  ready=false
  // The ride sits in a small pocket, away from where people are.
  penned=false
  // The ride is somewhere that isn't connected to where people are, as far as
  // the scan goes.
  apart=false
  // The roomiest spot near the middle.
  heart=new Vector3()
  private levels=new Float32Array(cells).fill(NaN)
  private margins=new Float32Array(cells)
  // The same being prepared.
  private backLevels=new Float32Array(cells)
  private backMargins=new Float32Array(cells)
  private backBent=new Uint8Array(cells)
  private x0=0
  private z0=0
  // The walk that is going on.
  private next=new Float32Array(cells)
  private label=new Uint8Array(cells)
  // How many cells it took to get there.
  private walk=new Uint16Array(cells)
  // From which cell, and whether a detour is part of the way: 1 no, 2 yes.
  private came=new Int32Array(cells)
  private bent=new Uint8Array(cells)
  // Where the phone was.
  eye=new Vector3()
  private from=0
  private starts:number[]=[]
  private queue=new Int32Array(cells)
  private head=0
  private tail=0
  private seeds:Vector3[]=[]
  private at=-1
  private sizes:number[]=[]
  private joined:number[]=[]
  // Where one can drop down to, but not come back up from.
  private below:number[]=[]
  private fell=new Uint8Array(cells)
  private own=0
  private u0=0
  private v0=0
  private rest=0
  // Where the known floor ends without a wall.
  edges:Vector3[]=[]
  private open=new Uint8Array(cells)
  reset(){
    this.size=this.rest=0
    this.at=-1
    this.ending=undefined
    this.ready=this.penned=this.apart=false
    this.levels.fill(NaN)
    this.margins.fill(0)
    this.edges=[]
  }
  private index(x:number,z:number,x0=this.x0,z0=this.z0){
    const u=Math.floor((x-x0)/pitch),v=Math.floor((z-z0)/pitch)
    return u<0 || v<0 || u>=n || v>=n?-1:v*n+u
  }
  // From the middle of the ride to its nose.
  private length=0
  // ray is where the phone looks. dt in seconds.
  update(dt:number,map:Ground,ray:Ray,ride:Vector3|undefined,kind:Ride){
    this.length=rides[kind].radius+rides[kind].offset
    if(this.at<0){
      if((this.rest-=dt)>0)return
      this.begin(map,ray,ride)
    }
    // A part of it per frame, and less of it on a slow phone.
    const from=performance.now()
    let left=budget
    while(left>0){
      if(!(left%24) && performance.now()-from>slice)return
      if(this.ending){
        if(this.ending.next().done){this.ending=undefined;return}
        if(performance.now()-from>slice)return
        continue
      }
      if(this.head>=this.tail){
        if(!this.sow(map,kind))this.ending=this.finish()
        continue
      }
      left--
      this.step(map,kind,this.queue[this.head++])
    }
  }
  private begin(map:Ground,{origin:o,direction:d}:Ray,ride:Vector3|undefined){
    const far=Math.hypot(d.x,d.z)||1,x=d.x/far,z=d.z/far
    this.u0=(Math.floor(o.x/pitch)-n/2)*pitch
    this.v0=(Math.floor(o.z/pitch)-n/2)*pitch
    this.label.fill(0)
    this.open.fill(0)
    this.eye.copy(o)
    this.sizes=[]
    this.joined=[]
    this.below=[]
    this.seeds=[]
    this.starts=[]
    // The feet are rarely in the scan. The floor in front of them is.
    const look=new Vector3(x,0,z),from=new Vector3()
    const free=map.hit(line.set(from.copy(o).setY(o.y-.25),look),1.7,true)?.distanceTo(from)??9
    for(const s of [0,.4,.7,1,1.3,1.6]){
      if(s>free-.1)break
      const y=map.height(o.x+s*x,o.z+s*z,o.y-2.3,o.y-up)
      if(y!==undefined)this.seeds.push(new Vector3(o.x+s*x,y,o.z+s*z))
    }
    // Nothing known in front of the player: where the most room was before is
    // still a place to go, while a ride hangs below the helicopter as well.
    if(!this.seeds.length && this.ready && this.size>.5)this.seeds.push(this.heart.clone())
    if(!this.seeds.length && !ride)this.about(map,o)
    if(ride)this.seeds.push(ride.clone())
    this.own=ride?this.seeds.length:0
    this.at=this.head=this.tail=0
  }
  // Someone who faces a cupboard still has a floor beside them. The closest in
  // plain view in every direction, since any one of them may be a speck.
  private about(map:Ground,o:Vector3){
    for(let a=0;a<2*Math.PI;a+=Math.PI/6)for(let far=.5;far<n*pitch/2;far+=.3){
      const x=o.x+far*Math.cos(a),z=o.z+far*Math.sin(a),y=map.height(x,z,o.y-2.3,o.y-up)
      if(y===undefined)continue
      const p=new Vector3(x,y,z)
      if(this.sees(map,p))this.seeds.push(p)
      break
    }
  }
  private sow(map:Ground,kind:Ride){
    while(this.at<this.seeds.length){
      const k=++this.at,p=this.seeds[k-1],i=this.index(p.x,p.z,this.u0,this.v0)
      this.sizes[k]=0
      if(i<0)continue
      // The floor above it is another place. Down from a table one gets.
      if(this.label[i]){if(this.next[i]-p.y<.3)this.sizes[k]=-this.label[i];continue}
      // The walls of others are drawn with a broad brush, so a ride next to
      // one can be in it. It belongs to the floor beside it.
      if(map.friends?.wall(p.x,p.z)){
        let beside=0,close=3
        for(let v=-2;v<=2;v++)for(let u=-2;u<=2;u++){
          const j=this.index(p.x+u*pitch,p.z+v*pitch,this.u0,this.v0),d=Math.hypot(u,v)
          if(j>=0 && this.label[j] && d<close){close=d;beside=this.label[j]}
        }
        if(beside){this.sizes[k]=-beside;continue}
      }
      const y=ask(map,p.x,p.z,p.y,bodies[kind],true)
      if(y===undefined || y===Infinity)continue
      this.label[i]=k;this.next[i]=y;this.walk[i]=0;this.came[i]=i;this.fell[i]=0
      this.starts[k]=i
      this.head=this.tail=0
      this.queue[this.tail++]=i
      return true
    }
    return false
  }
  private step(map:Ground,kind:Ride,i:number){
    const k=this.at,body=bodies[kind],r=rides[kind].radius,u=i%n,v=(i-u)/n,l=this.next[i]
    this.sizes[k]++
    const inside=!!map.friends?.wall(this.u0+(u+.5)*pitch,this.v0+(v+.5)*pitch)
    for(const [a,b] of around)for(let far=1;far<3;far++){
      const p=u+far*a,q=v+far*b
      if(p<0 || q<0 || p>=n || q>=n)break
      const j=q*n+p,x=this.u0+(p+.5)*pitch,z=this.v0+(q+.5)*pitch
      const other=this.label[j]
      if(other===k)break
      // A wall may be thinner than the steps of this walk.
      if(ask(map,x-.5*pitch*a,z-.5*pitch*b,l,body,inside)===Infinity)break
      // Another walk came by here, so both are the same place.
      if(other){if(Math.abs(this.next[j]-l)<body.climb)(this.fell[i]?this.below:this.joined)[k]=other;break}
      const y=ask(map,x,z,l,body)
      // A hole narrower than a body is no obstacle.
      if(y===undefined){if(far===2)this.open[i]=1;continue}
      // Next to what it drops off there is always a wall.
      if(y===Infinity || y>l-.1 && around.some(([s,t])=>map.probe(x+r*s,z+r*t,y,y,body)===Infinity))break
      this.label[j]=k;this.next[j]=y;this.walk[j]=this.walk[i]+far;this.came[j]=i;this.fell[j]=this.fell[i] || y<l-body.climb?1:0
      this.queue[this.tail++]=j
      break
    }
  }
  // The last part, in pieces. What the game sees changes at once at the end.
  private ending?:Generator<void>
  private wide=0
  private *finish():Generator<void>{
    const {sizes,label,joined}=this
    for(let k=sizes.length-1;k>1;k--){
      const to=joined[k]
      if(!to || !(sizes[k]>0))continue
      sizes[to]+=sizes[k]
      sizes[k]=-to
      for(let j=k+1;j<sizes.length;j++)if(sizes[j]===-k)sizes[j]=-to
      for(let i=0;i<cells;i++)if(label[i]===k)label[i]=to
      yield
    }
    // Where most of the spots in front of the player are, unless that is
    // next to nothing.
    const votes=sizes.map((s,k)=>k && s>0?(k===this.own?0:1)+sizes.filter((t,j)=>t===-k && j!==this.own).length:0)
    let best=0
    const worth=(k:number)=>Math.min(1,sizes[k]/90)*(1+votes[k])+sizes[k]*1e-4
    for(let k=1;k<sizes.length;k++)if(sizes[k]>0 && (!best || worth(k)>worth(best)))best=k
    this.wide=best?sizes[best]*pitch*pitch:0
    yield
    let edges:Vector3[]=[]
    if(best){
      edges=yield* this.measure(best)
      yield* this.follow(this.starts[best])
      ;[this.levels,this.backLevels]=[this.backLevels,this.levels]
      ;[this.margins,this.backMargins]=[this.backMargins,this.margins]
      ;[this.bent,this.backBent]=[this.backBent,this.bent]
      this.from=this.starts[best]
      if(this.top>=0)this.heart.copy(this.top3)
    }else{
      // Both, or a lift would pick a spot without a height.
      this.levels.fill(NaN)
      this.margins.fill(0)
    }
    this.edges=edges
    this.at=-1
    this.rest=this.ready?.7:.15
    this.x0=this.u0;this.z0=this.v0
    this.size=this.wide
    const mine=this.own?Math.max(0,sizes[this.own]??0):0,off=!!this.own && !!best && best!==this.own && sizes[this.own]!==-best
    // Beyond a door there may be a room of its own. A pocket is small.
    // Down from a table one gets without help.
    const down=this.own?this.below[this.own]:0,drop=!!down && (down===best || sizes[down]===-best)
    this.penned=off && !drop && this.size>1 && mine*pitch*pitch<Math.min(1,.4*this.size)
    this.apart=off && this.size>1
    this.ready=true
    label.fill(0)
  }
  // How far each spot is from the edge, and which one has the most room.
  private *measure(best:number):Generator<void,Vector3[]>{
    const {backLevels:levels,backMargins:margins,label,next}=this,part=cells/6
    let sx=0,sz=0,m=0
    for(let i=0;i<cells;i++){
      const on=label[i]===best
      levels[i]=on?next[i]:NaN
      margins[i]=on?99:0
      if(on){sx+=i%n;sz+=Math.floor(i/n);m++}
    }
    yield
    for(let i=n;i<cells;i++){
      if(margins[i])margins[i]=Math.min(margins[i],1+Math.min(margins[i-1],margins[i-n]),1.41+Math.min(margins[i-n-1],margins[i-n+1]))
      if(!(i%part))yield
    }
    yield
    for(let i=cells-n-1;i>=0;i--){
      if(margins[i])margins[i]=Math.min(margins[i],1+Math.min(margins[i+1],margins[i+n]),1.41+Math.min(margins[i+n+1],margins[i+n-1]))
      if(!(i%part))yield
    }
    sx/=m;sz/=m
    const at=(i:number,out=new Vector3())=>out.set(this.u0+(i%n+.5)*pitch,levels[i],this.v0+(Math.floor(i/n)+.5)*pitch),edges:Vector3[]=[]
    let top=-Infinity,k=-1
    for(let i=0;i<cells;i++){
      if(!(i%part))yield
      if(!margins[i])continue
      const s=Math.min(8,margins[i])-.12*Math.hypot(i%n-sx,Math.floor(i/n)-sz)
      if(s>top){top=s;k=i}
      if(this.open[i])edges.push(at(i))
    }
    this.top=k
    if(k>=0)at(k,this.top3)
    return edges
  }
  private top=-1
  private top3=new Vector3()
  private spot(i:number,out=new Vector3()){return out.set(this.x0+(i%n+.5)*pitch,this.levels[i],this.z0+(Math.floor(i/n)+.5)*pitch)}
  // Whether it can tell. Ways may lead around outside of its map.
  covers(p:Point){
    const u=(p.x-this.x0)/pitch,v=(p.z-this.z0)/pitch,m=n/12
    return u>m && v>m && u<n-m && v<n-m
  }
  // Whether someone can get there, or right next to it.
  near(p:Point,r=.15,rise=.3){
    if(!this.ready)return true
    const m=Math.ceil(r/pitch)
    for(let v=-m;v<=m;v++)for(let u=-m;u<=m;u++){
      if(Math.hypot(u,v)*pitch>r)continue
      const i=this.index(p.x+u*pitch,p.z+v*pitch)
      if(i>=0 && Math.abs(this.levels[i]-p.y)<rise)return true
    }
    return false
  }
  // Whether a ride fits there with its nose toward the wall and can turn.
  roomy(p:Point){
    const i=this.index(p.x,p.z)
    return !this.ready || i>=0 && this.margins[i]*pitch>=this.length && Math.abs(this.levels[i]-p.y)<.15
  }
  // The same for something to put there, which may be on furniture that
  // stands at the edge of the floor.
  holds(p:Point){
    if(this.near(p,.15,.15))return true
    for(let v=-4;v<=4;v++)for(let u=-4;u<=4;u++){
      const i=this.index(p.x+u*pitch,p.z+v*pitch),y=i<0?NaN:p.y-this.levels[i]
      if(y>=.15 && y<1.2 && Math.hypot(u,v)<=4)return true
    }
    return false
  }
  // Whether the way there is a detour, longer than the direct way and long for
  // this room. Mostly it lies behind a wall, and what is called floor there
  // may be no more than a reflection.
  roundabout(p:Point){
    if(!this.ready || this.size<1)return false
    const i=this.index(p.x,p.z)
    return i>=0 && this.margins[i]>0 && this.bent[i]===2
  }
  // Whether nothing known stands between the phone and that spot.
  sees(map:Ground,p:Point){
    line.origin.copy(this.eye)
    line.direction.set(p.x-this.eye.x,p.y+.1-this.eye.y,p.z-this.eye.z)
    const far=line.direction.length()
    return !map.hit(line.set(line.origin,line.direction.divideScalar(far||1)),Math.max(0,far-.15),true)
  }
  // Where the game goes on: at the ride, or in front of its player if that has
  // got behind a wall.
  middle(p:Vector3){return this.roundabout(p)?this.pick(this.eye)??p:p}
  // What lies further along behind such a wall is no better, even if the way
  // looks shorter there for how far it is.
  private *follow(from:number):Generator<void>{
    const {backBent:bent,came,backMargins:margins,queue,walk}=this
    bent.fill(0)
    for(let i=0;i<cells;i++){
      if(!(i%(cells/6)))yield
      if(!margins[i])continue
      let m=0,j=i
      while(!bent[j]){
        queue[m++]=j
        if(came[j]===j)break
        j=came[j]
      }
      let b=bent[j]||1
      while(m){
        j=queue[--m]
        if(b===1 && this.bends(j,walk,from))b=2
        bent[j]=b
      }
    }
  }
  private bends(i:number,walk:Uint16Array,from:number){
    const a=i%n-from%n,b=Math.floor(i/n)-Math.floor(from/n),direct=Math.abs(a)+Math.abs(b),extra=walk[i]-direct
    return extra>direct && extra*pitch>Math.sqrt(this.wide)/3
  }
  // The closest such spot if the game would otherwise go on where nobody is.
  snap(p:Vector3){return !this.ready || this.size<.5 || this.near(p,.25)?p:this.heart}
  // The best place to stand: close to from, with room around and away from
  // the others.
  pick(from:Point,{least=0,most=9,ideal=0,avoid=[],apart=.45,open=3}:{least?:number,most?:number,ideal?:number,avoid?:Point[],apart?:number,open?:number}={}){
    let best=-1,top=-Infinity
    for(let i=0;i<cells;i++){
      const m=this.margins[i]
      if(m<1.5)continue
      const x=this.x0+(i%n+.5)*pitch,z=this.z0+(Math.floor(i/n)+.5)*pitch,d=Math.hypot(x-from.x,z-from.z)
      if(d<least || d>most)continue
      let s=1.2*Math.min(open,m)/open-Math.abs(d-ideal)-(this.size>1 && this.bent[i]===2?3:0)
      for(const q of avoid){const e=Math.hypot(q.x-x,q.z-z);if(e<apart)s-=3*(1-e/apart)}
      if(s>top){top=s;best=i}
    }
    return best<0?undefined:this.spot(best)
  }
  // How far one gets in a direction.
  run(p:Point,yaw:number,range=2.5){
    const x=-Math.sin(yaw),z=-Math.cos(yaw)
    let d=0
    for(;d<range;d+=pitch){const i=this.index(p.x+x*(d+pitch),p.z+z*(d+pitch));if(i<0 || !(this.margins[i]>=1))break}
    return d
  }
  // The direction with the most room, rather straight ahead.
  heading(p:Point,yaw:number){
    let best=yaw,top=-Infinity
    for(let k=-6;k<=6;k++){
      const a=yaw+k*Math.PI/6,s=Math.min(2.2,this.run(p,a))-.12*Math.abs(k)
      if(s>top){top=s;best=a}
    }
    return best
  }
}
