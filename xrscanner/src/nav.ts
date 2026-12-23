import {Vector3} from 'three'
import {groundNormal} from './chassis.ts'
import type {Patch} from './fusion.ts'
import {Ground,type World} from './ground.ts'

const n=57,size=.1,half=(n-1)/2,cells=n*n
// What a brick bug can walk over, and the space it needs above the ground.
const climb=.12,drop=.35
const body={climb:drop,low:.06,high:.13,top:.13}
const around=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]
const du=Int8Array.from(around,a=>a[0]),dv=Int8Array.from(around,a=>a[1])
// The neighbors a step can reach: cell, height and length.
const reach=new Float64Array(24)

class Field {
  core=new Vector3()
  dist=new Float32Array(cells).fill(Infinity)
  height=new Float32Array(cells)
  next=new Int32Array(cells).fill(-1)
}
// A scan mesh sorted once into the cells of the search: two walkable levels
// and the height range of whatever stands upright there.
class Relief {
  private floors=new Float32Array(2*cells).fill(NaN)
  private low=new Float32Array(cells).fill(Infinity)
  private high=new Float32Array(cells).fill(-Infinity)
  private rest:Iterator<Patch>
  ready=false
  private x:number
  private z:number
  constructor(map:Map<number,Patch>,core:Vector3){
    this.rest=map.values()
    this.x=core.x-half*size
    this.z=core.z-half*size
  }
  private floor(c:number,y:number){
    const f=this.floors,i=2*c
    for(let k=i;k<i+2;k++)if(!(Math.abs(f[k]-y)>.06)){f[k]=f[k]>y?f[k]:y;return}
    // Keep the lowest two, where the bugs are.
    const k=f[i]>f[i+1]?i:i+1
    if(y<f[k])f[k]=y
  }
  sort(patches:number){
    while(patches-- && !this.ready){
      const {value,done}=this.rest.next()
      if(done){this.ready=true;return}
      const v=value.positions
      for(let i=0;i<v.length;i+=9){
        const ax=(v[i]-this.x)/size,az=(v[i+2]-this.z)/size,bx=(v[i+3]-this.x)/size,bz=(v[i+5]-this.z)/size,cx=(v[i+6]-this.x)/size,cz=(v[i+8]-this.z)/size
        const ay=v[i+1],by=v[i+4],cy=v[i+7],u=Math.round((ax+bx+cx)/3),w=Math.round((az+bz+cz)/3)
        if(u<0 || w<0 || u>=n || w>=n)continue
        const nx=((by-ay)*(cz-az)-(bz-az)*(cy-ay))*size,ny=((bz-az)*(cx-ax)-(bx-ax)*(cz-az))*size*size,nz=((bx-ax)*(cy-ay)-(by-ay)*(cx-ax))*size
        const up=Math.abs(ny)/(Math.hypot(nx,ny,nz)||1)
        if(up<groundNormal){
          const c=w*n+u
          this.low[c]=Math.min(this.low[c],ay,by,cy)
          this.high[c]=Math.max(this.high[c],ay,by,cy)
          continue
        }
        this.floor(w*n+u,(ay+by+cy)/3)
        // Larger triangles cover several cells.
        const area=(bx-ax)*(cz-az)-(bz-az)*(cx-ax)
        for(let q=Math.max(0,Math.ceil(Math.min(az,bz,cz)));q<=Math.min(n-1,Math.max(az,bz,cz));q++)
          for(let p=Math.max(0,Math.ceil(Math.min(ax,bx,cx)));p<=Math.min(n-1,Math.max(ax,bx,cx));p++){
            const s=((p-ax)*(cz-az)-(q-az)*(cx-ax))/area,t=((bx-ax)*(q-az)-(bz-az)*(p-ax))/area
            if(s>=0 && t>=0 && s+t<=1)this.floor(q*n+p,ay+s*(by-ay)+t*(cy-ay))
          }
      }
    }
  }
  level(c:number,y:number){
    if(this.low[c]<y+body.high && this.high[c]>y+body.low)return Infinity
    let best:number|undefined
    for(let k=2*c;k<2*c+2;k++){
      const h=this.floors[k]
      if(h<=y+drop && h>=y-climb && (best===undefined || Math.abs(h-y)<Math.abs(best-y)))best=h
    }
    return best
  }
}
// Shortest ways across the scanned room to one spot, by Dijkstra's method.
// The search is spread over frames and starts again when it is done, so a
// box put on the floor becomes an obstacle as soon as the scan sees it.
export class Nav {
  private ready=new Field()
  private work=new Field()
  private heap:number[]=[]
  private done=new Uint8Array(cells)
  private core=new Vector3()
  private pause=0
  private relief?:Relief
  private goals:Vector3[]=[]
  // Seconds between two searches, and a way to ask for one right now.
  rest=.6
  again(){this.pause=0}
  complete=0
  // Goals that move, the first in the middle of the search. The next pass
  // starts from where they are by then.
  chase(goals:Vector3[]){
    const fresh=!this.goals.length
    this.goals=goals
    if(fresh && goals.length){this.complete=0;this.ready=new Field();this.restart()}
  }
  begin(core:Vector3){
    this.goals=[]
    this.core.copy(core)
    this.complete=0
    this.ready=new Field()
    this.restart()
  }
  private restart(){
    if(this.goals.length)this.core.copy(this.goals[0])
    this.work.core.copy(this.core)
    this.work.dist.fill(Infinity)
    this.work.next.fill(-1)
    this.done.fill(0)
    const c=half*n+half
    this.work.dist[c]=0
    this.work.height[c]=this.core.y
    this.heap=[c]
    for(const p of this.goals.slice(1)){
      const e=this.index(p.x,p.z,this.core)
      if(e>=0 && e!==c){this.work.dist[e]=0;this.work.height[e]=p.y;this.heap.push(e)}
    }
    this.pause=0
    this.relief=undefined
  }
  private push(c:number){
    const h=this.heap,d=this.work.dist
    let i=h.push(c)-1
    while(i){
      const p=(i-1)>>1
      if(d[h[p]]<=d[c])break
      h[i]=h[p];i=p
    }
    h[i]=c
  }
  private pop(){
    const h=this.heap,d=this.work.dist,top=h[0],last=h.pop()!
    if(h.length){
      let i=0
      for(;;){
        let k=2*i+1
        if(k>=h.length)break
        if(k+1<h.length && d[h[k+1]]<d[h[k]])k++
        if(d[h[k]]>=d[last])break
        h[i]=h[k];i=k
      }
      h[i]=last
    }
    return top
  }
  private level(map:World,c:number,x:number,z:number,y:number){
    if(!(map instanceof Ground))return this.relief!.level(c,y)
    const h=map.probe(x,z,y,y,body)
    return h===undefined || h===Infinity || h>=y-climb?h:undefined
  }
  // extra makes a cell less attractive, as when something is built there.
  update(dt:number,map:World,extra:(x:number,z:number)=>number){
    this.pause-=dt
    if(this.pause>0)return false
    if(!(map instanceof Ground)){
      this.relief??=new Relief(map,this.core)
      if(!this.relief.ready){this.relief.sort(40);return false}
    }
    const {dist,height,next}=this.work
    const from=performance.now()
    for(let budget=220;budget && this.heap.length;){
      if(!(budget%20) && performance.now()-from>.7)break
      const c=this.pop()
      if(this.done[c])continue
      this.done[c]=1
      budget--
      const u=c%n,v=(c-u)/n,x=this.core.x+(u-half)*size,z=this.core.z+(v-half)*size
      let tight=0
      let open=0
      for(let k=0;k<8;k++){
        const i=du[k],j=dv[k],a=u+i,b=v+j
        if(a<0 || b<0 || a>=n || b>=n)continue
        // No cutting corners past an obstacle.
        if(k>3 && (tight&(i>0?1:2) || tight&(j>0?4:8)))continue
        const y=this.level(map,b*n+a,x+i*size,z+j*size,height[c])
        if(y===Infinity || y===undefined){if(k<4)tight|=1<<k;continue}
        const e=b*n+a
        if(this.done[e])continue
        reach[open++]=e;reach[open++]=y;reach[open++]=k<4?1:1.414
      }
      for(let k=0;k<open;k+=3){
        const e=reach[k],a=e%n,b=(e-a)/n
        const cost=dist[c]+reach[k+2]+(tight?.7:0)+extra(this.core.x+(a-half)*size,this.core.z+(b-half)*size)
        if(cost>=dist[e])continue
        dist[e]=cost
        height[e]=reach[k+1]
        next[e]=c
        this.push(e)
      }
    }
    if(this.heap.length)return false
    ;[this.ready,this.work]=[this.work,this.ready]
    this.complete++
    this.restart()
    this.pause=this.rest
    return true
  }
  private index(x:number,z:number,core=this.ready.core){
    const u=Math.round((x-core.x)/size)+half,v=Math.round((z-core.z)/size)+half
    return u<0 || v<0 || u>=n || v>=n?-1:v*n+u
  }
  // Steps left from here, infinite without a way.
  distance(x:number,z:number){
    const c=this.index(x,z)
    return c<0?Infinity:this.ready.dist[c]
  }
  // A few cells ahead, for a smooth walk around corners.
  toward(p:Vector3,out:Vector3,ahead=2){
    let c=this.index(p.x,p.z)
    if(c<0 || this.ready.dist[c]===Infinity)return false
    for(let i=0;i<ahead && this.ready.next[c]>=0;i++)c=this.ready.next[c]
    this.at(c,out)
    return true
  }
  private at(c:number,out:Vector3){
    const u=c%n
    return out.set(this.ready.core.x+(u-half)*size,this.ready.height[c],this.ready.core.z+((c-u)/n-half)*size)
  }
  // Somewhere far away with a way to the middle, apart from other spots.
  far(apart:Vector3[],reach=2.4){
    let best=-1,score=0
    for(let i=0;i<cells;i++){
      const d=this.ready.dist[i]
      if(d===Infinity)continue
      const u=i%n,x=(u-half)*size,z=((i-u)/n-half)*size,r=Math.hypot(x,z)
      if(r<.75 || r>reach)continue
      // A long way is good, but not one that takes a lap around the house.
      let value=Math.min(d*size,3.2)-Math.max(0,d*size-2*(Math.abs(x)+Math.abs(z)))+Math.random()*.25
      for(const p of apart)value+=Math.min(1.6,Math.hypot(x+this.core.x-p.x,z+this.core.z-p.z))
      if(value>score){score=value;best=i}
    }
    return best<0?undefined:this.at(best,new Vector3())
  }
  // Every place with a way to the middle, and the steps it takes.
  reached(){
    const out:{at:Vector3,steps:number}[]=[]
    for(let i=0;i<cells;i++)if(this.ready.dist[i]<Infinity)out.push({at:this.at(i,new Vector3()),steps:this.ready.dist[i]})
    return out
  }
  route(from:Vector3){
    const out:Vector3[]=[]
    let c=this.index(from.x,from.z)
    while(c>=0 && this.ready.dist[c]<Infinity && out.length<120){
      out.push(this.at(c,new Vector3()))
      c=this.ready.next[c]
    }
    return out
  }
}
