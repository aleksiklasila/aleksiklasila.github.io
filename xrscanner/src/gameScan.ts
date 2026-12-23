import {Vector3} from 'three'
import {View,validFrame,type Frame} from './frame.ts'
import {Heap} from './kernels.ts'
import {key,layers,offset,scale,side,stride,tileLength,tileWidth,type Changes} from './ground.ts'

// Bound work per sensor frame independently of walk length. Clock
// eviction reuses old arrays without sorting or rebuilding the map.
export const gameRange=6
const capacity=1536,maxSent=64
const cells=side*side
// Depth comes from the motion of the phone. In the first seconds, and now and
// then later, all of it reads up to half again as far, and the floor ends up a
// metre too low. So what contradicts itself is weighed: by the number of
// views on either side, no more than two seconds of them.
const sure=40
// Nobody holds a phone this high above the floor they stand on. What lies
// deeper has to be seen for as long as that, next to a floor that doesn't.
const tall=2.3
// By how much a whole view may be off from the map, as a share of the
// distance. The usual noise of a median is half of that.
const off=.1
// How far apart two floors are at least.
const gap=.1
// Tiles one frame can touch. All of them within range are fewer.
const most=1024
class Block {
  x=0
  z=0
  id=0
  seen=0
  protectedUntil=0
  sent=false
  dirty=false
  active=false
  refresh=true
  distant=false
  data=new Float32Array(tileLength)
  // Per-frame accumulators for ground and upright returns.
  sum=new Float32Array(cells)
  count=new Uint16Array(cells)
  wallCount=new Uint16Array(cells)
  walls=new Float32Array(cells*6)
  // Independent observation counts and last frame, two floors + one wall.
  votes=new Uint8Array(cells*3)
  last=new Uint32Array(cells*3)
  candidate=new Float32Array(cells*2)
  wallRange=new Float32Array(cells*2)
  misses=new Uint8Array(cells*3)
  // In how many views it was there, up to a point, and from where the last
  // one looked. For the two floors.
  proof=new Uint8Array(cells*3)
  from=new Float32Array(cells*6)
  // Height layers crossed by sight lines: this frame, and in a recent one.
  air=new Uint32Array(cells)
  crossed=new Uint32Array(cells)
  airView=0
  reset(x:number,z:number){
    this.x=x;this.z=z;this.id=key(x,z)
    this.seen=this.protectedUntil=0
    this.sent=this.dirty=this.active=false
    this.data.fill(NaN)
    this.votes.fill(0)
    this.last.fill(0)
    this.misses.fill(0)
    this.proof.fill(0)
    this.air.fill(0)
    this.crossed.fill(0)
    this.airView=0
  }
}

export class GameScan {
  private heap=new Heap(false)
  private blocks=new Map<number,Block>()
  private slots:Block[]=[]
  private clock=0
  private touched:Block[]=[]
  private aired:Block[]=[]
  private queue=new Set<Block>()
  private removed:number[]=[]
  private views=0
  private evicted=0
  private lastPose=new Vector3(Infinity,0,0)
  private lastHash=0
  private point=new Vector3()
  private aim=new Vector3()
  private focus:number[]=[]
  private important(x:number,z:number){
    for(let i=0;i<this.focus.length;i+=2){
      if((x-this.focus[i])**2+(z-this.focus[i+1])**2<1.05**2)return true
    }
    return false
  }
  private acquire(x:number,z:number){
    let b:Block|undefined
    if(this.slots.length<capacity)this.slots.push(b=new Block())
    else{
      // Never sort or rebuild the world at capacity. Skip distant
      // additions under pressure instead of recycling current contacts.
      for(let j=0;j<12;j++){
        const old=this.slots[this.clock++%capacity]
        if(old.seen>=this.views-4 || old.protectedUntil>=this.views ||
          this.important((old.x+.5)*tileWidth,(old.z+.5)*tileWidth))continue
        b=old
        this.blocks.delete(b.id)
        this.queue.delete(b)
        if(b.sent)this.removed.push(b.id)
        this.evicted++
        break
      }
    }
    if(!b)return
    b.reset(x,z)
    this.blocks.set(b.id,b)
    return b
  }
  private protect(x:number,z:number,r:number,view:View){
    const u=Math.floor(x/tileWidth),v=Math.floor(z/tileWidth)
    for(let i=u-r;i<=u+r;i++)for(let j=v-r;j<=v+r;j++){
      const b=this.blocks.get(key(i,j))
      if(!b || b.protectedUntil===this.views+3)continue
      b.protectedUntil=this.views+3
      b.active=true
      // If an entire object disappeared there may be no new samples
      // in its tile. Check old contacts near actors for clear sight lines.
      if(b.sent && b.seen!==this.views && (i+j+this.views)%3===0){
        for(let c=0;c<cells;c++)for(let k=0;k<3;k++)this.clear(b,c,k,view)
        if(b.dirty)this.queue.add(b)
      }
    }
  }
  // Require support across columns as well as over time. One isolated
  // return, even if repeated, can't lift a wheel or become a barrier.
  private supported(b:Block,c:number,y:number,wall:boolean){
    const x=b.x*side+c%side,z=b.z*side+(c>>3)
    // At range, adjacent rays can land more than one cell apart.
    const r=b.distant?2:1
    let n=0
    for(let v=z-r;v<=z+r;v++)for(let u=x-r;u<=x+r;u++){
      if(u===x && v===z)continue
      const t=(u>>3)===b.x && (v>>3)===b.z?b:this.blocks.get(key(u>>3,v>>3))
      if(!t || t.seen!==this.views)continue
      const j=offset(u,v)/stride
      if(wall){
        if(t.wallCount[j]<3 || t.walls[j*6+1]-t.walls[j*6]<.045 ||
          t.walls[j*6]>y+.015 || t.walls[j*6+1]<y-.015)continue
      }else if(!t.count[j] || Math.abs(t.sum[j]/t.count[j]-y)>.07)continue
      if(++n>=(wall?2:3))return true
    }
    return false
  }
  private level(x:number,z:number,y:number,least:number){
    const b=this.blocks.get(key(x>>3,z>>3))
    if(!b)return false
    const c=offset(x,z)/stride,d=b.data
    for(let k=0;k<2;k++)if(Math.abs(d[c*stride+k]-y)<.07 && b.proof[3*c+k]>=least)return true
    return false
  }
  // Whether the line of sight to a floor goes through another one that is
  // known at least as well. Then this one can't be there. Edges are left
  // alone: right next to them one does look past.
  private behind(b:Block,c:number,k:number){
    const y=b.data[c*stride+k],j=6*c+3*k,x=(b.x*side+c%side+.5)/scale,z=(b.z*side+(c>>3)+.5)/scale
    return this.crosses(x,y,z,b.from[j],b.from[j+1],b.from[j+2],Math.max(3,b.proof[3*c+k]))
  }
  private crosses(x:number,y:number,z:number,ox:number,oy:number,oz:number,least:number){
    const rise=oy-y,far=Math.hypot(ox-x,oz-z)
    if(rise<gap)return false
    // Steps of one column, or of the gap on a steep line.
    const n=Math.min(160,Math.ceil(Math.max(far*scale,rise/gap)))
    for(let i=1;i<n;i++){
      const t=i/n,h=y+t*rise
      if(h>oy-.3)return false
      if(h<y+gap)continue
      const u=Math.floor((x+t*(ox-x))*scale),v=Math.floor((z+t*(oz-z))*scale),b=this.blocks.get(key(u>>3,v>>3))
      if(!b)continue
      const c=offset(u,v),half=.5*rise/n+.01
      for(let k=0;k<2;k++){
        const f=b.data[c+k]
        if(!(Math.abs(f-h)<=half) || b.proof[3*c/stride+k]<least)continue
        if(this.level(u+1,v,f,least) && this.level(u-1,v,f,least) && this.level(u,v+1,f,least) && this.level(u,v-1,f,least))return true
      }
    }
    return false
  }
  // The first views build a map, and later ones agree with it or not. If they
  // don't, the map was made while depth was still wrong, and goes. Once it has
  // proved itself it is the views that are wrong, for as long as it took.
  private trust=0
  private against=0
  private proven=false
  private believe(view:View){
    const list:number[]=[],{f,origin:o}=view,p=this.point,each=Math.max(1,Math.ceil(160/(this.slots.length||1)))
    for(const [n,b] of this.slots.entries()){
      if(this.blocks.get(b.id)!==b || (b.x+.5)*tileWidth-o.x>3.5 || o.x-(b.x+.5)*tileWidth>3.5 || Math.abs((b.z+.5)*tileWidth-o.z)>3.5)continue
      for(let e=0;e<each;e++){
        const c=(this.views*29+n*13+e*37)%cells,y=b.data[c*stride]
        if(!Number.isFinite(y))continue
        p.set((b.x*side+c%side+.5)/scale,y,(b.z*side+(c>>3)+.5)/scale).applyMatrix4(view.toCamera)
        if(p.z>-.25)continue
        const at=view.pixel(p.x,p.y,p.z),d=at<0?NaN:f.depth[at]/-p.z
        // Nearer than this it is something in front.
        if(d>.55 && d<2.2)list.push(d)
      }
    }
    if(list.length<24)return true
    list.sort((a,b)=>a-b)
    const ratio=list[list.length>>1]
    if(Math.abs(ratio-1)<off){
      this.against=0
      if(++this.trust>=sure)this.proven=true
      return true
    }
    this.against++
    if(this.proven)return this.against>sure
    if(this.against>=Math.max(4,this.trust))this.forget()
    return true
  }
  private fresh=false
  private forget(){
    this.fresh=true
    for(const b of this.blocks.values())if(b.sent)this.removed.push(b.id)
    this.blocks.clear();this.queue.clear()
    this.slots=[]
    this.clock=this.turn=this.trust=this.against=0
  }
  // A few of the known floors at a time, over and over.
  private turn=0
  private weigh(){
    for(let n=0;n<Math.min(6,this.slots.length);n++){
      const b=this.slots[this.turn=(this.turn+1)%this.slots.length]
      if(!this.blocks.has(b.id) || this.blocks.get(b.id)!==b)continue
      for(let c=0;c<cells;c++)for(let k=0;k<2;k++){
        if(!Number.isFinite(b.data[c*stride+k]) || !this.behind(b,c,k))continue
        b.data[c*stride+k]=NaN
        b.votes[3*c+k]=b.proof[3*c+k]=0
        b.dirty=true
      }
      if(b.dirty)this.queue.add(b)
    }
  }
  private floor(b:Block,c:number,o:Vector3){
    const y=b.sum[c]/b.count[c],i=c*stride
    let layer=-1,best=.062
    for(let k=0;k<2;k++){
      const j=2*c+k
      const d=Math.abs(y-b.candidate[j])
      if(b.votes[3*c+k] && d<best){best=d;layer=k}
    }
    if(layer<0){
      layer=b.votes[3*c]>b.votes[3*c+1]?1:0
      if(Number.isFinite(b.data[i+layer]))return
      b.votes[3*c+layer]=b.proof[3*c+layer]=0
    }
    const j=c*3+layer,k=c*2+layer
    if(this.views-b.last[j]>5 && !Number.isFinite(b.data[i+layer]))b.votes[j]=b.proof[j]=0
    b.last[j]=this.views
    b.misses[j]=0
    if(b.proof[j]<sure)b.proof[j]++
    const at=6*c+3*layer
    b.from[at]=o.x;b.from[at+1]=o.y;b.from[at+2]=o.z
    const n=b.votes[j]=Math.min(5,b.votes[j]+1)
    b.candidate[k]=n===1?y:b.candidate[k]+(y-b.candidate[k])/n
    if(n<2)return
    const prev=b.data[i+layer]
    if(Number.isFinite(prev)){
      if(Math.abs(prev-b.candidate[k])<(b.active?.006:.015))return
    }else if(!this.supported(b,c,y,false) || o.y-y>tall && b.proof[j]<sure || this.crosses((b.x*side+c%side+.5)/scale,y,(b.z*side+(c>>3)+.5)/scale,o.x,o.y,o.z,Math.max(3,b.proof[j])))return
    b.data[i+layer]=b.candidate[k]
    b.dirty=true
  }
  private wall(b:Block,c:number,view:View){
    const w=b.walls,i=c*6,m=c*stride+2,j=c*3+2,k=c*2,n=b.wallCount[c]
    let lo=w[i],hi=w[i+1]
    const len=Math.sqrt(w[i+4]**2+w[i+5]**2)
    // At a box edge the normal stencil loses the first and last row.
    // Allow a short face only with dense support on that face.
    if(hi-lo<.065 || (hi-lo<.1 && n<5) || len<.75*n || !this.supported(b,c,(lo+hi)*.5,true))return
    // Something stands where an earlier sight line passed.
    const bits=layers(lo,hi),free=c*stride+8
    b.crossed[c]&=~bits
    if(b.data[free]&bits){b.data[free]&=~bits;b.dirty=true}
    // Returns at unrelated heights must not confirm each other.
    if(this.views-b.last[j]>4 || lo>b.wallRange[k+1] || hi<b.wallRange[k])b.votes[j]=0
    b.wallRange[k]=lo;b.wallRange[k+1]=hi
    b.last[j]=this.views
    b.misses[j]=0
    if(b.votes[j]<3 && ++b.votes[j]<3)return
    const d=b.data
    const x=w[i+2]/n,z=w[i+3]/n
    if(Number.isFinite(d[m])){
      // Looking up a wall must not erase the part at bumper height.
      // Trim an endpoint only if the camera sees past it.
      if(lo<=d[m+1]+.03 && hi>=d[m]-.03){
        if(lo>d[m] && !this.seesThrough(view,d[m+2],d[m],d[m+3]))lo=d[m]
        if(hi<d[m+1] && !this.seesThrough(view,d[m+2],d[m+1],d[m+3]))hi=d[m+1]
      }else if(lo>d[m+1])return
      if(Math.abs(lo-d[m])<.035 && Math.abs(hi-d[m+1])<.035 &&
        (x-d[m+2])**2+(z-d[m+3])**2<.009**2)return
    }
    d[m]=lo;d[m+1]=hi
    d[m+2]=x;d[m+3]=z;d[m+4]=w[i+4]/len;d[m+5]=w[i+5]/len
    b.dirty=true
  }
  private seesThrough(view:View,x:number,y:number,z:number){
    const p=this.point.set(x,y,z).applyMatrix4(view.toCamera)
    if(p.z>-.25)return false
    const d=view.f.depth[view.pixel(p.x,p.y,p.z)]
    return d<=gameRange && d>-p.z+.09
  }
  // Clear a stale contact only when the sensor sees through it repeatedly.
  // Missing depth or a nearer occluder preserves the last good measurement.
  private clear(b:Block,c:number,k:number,view:View){
    const i=c*stride+k,y=b.data[i],j=c*3+k
    if(!Number.isFinite(y) || b.last[j]===this.views)return
    const clear=k===2?this.seesThrough(view,b.data[i+2],(y+b.data[i+1])*.5,b.data[i+3]):
      this.seesThrough(view,(b.x*side+c%side+.5)/scale,y,(b.z*side+(c>>3)+.5)/scale)
    if(!clear || ++b.misses[j]<Math.max(3,b.proof[j]))return
    b.data[i]=NaN
    b.votes[j]=b.proof[j]=0
    b.dirty=true
  }
  private integrate(view:View){
    const {width:w,height:h,depth}=view.f,heap=this.heap,n=w*h
    const D=heap.space('raw',n*4),S=heap.space('smooth',n*4)
    const X=heap.space('x',n*4),Y=heap.space('y',n*4),Z=heap.space('z',n*4)
    new Float32Array(heap.buffer,D,n).set(depth)
    heap.kernels.frame_smooth(D,S,w,h,0,h)
    view.pointsInto(heap,S,X,Y,Z)
    const r=Math.max(1,Math.floor(Math.min(w,h)/80)),o=view.origin,nf=Math.min(4,this.focus.length)>>1
    const keys=heap.space('keys',most*8),hash=heap.space('hash',4096*4),out=heap.space('tiles',most*2048),F=heap.space('focus',16)
    this.touched.length=this.aired.length=0
    // What the points say about the columns they lie in. Ground and upright
    // faces are told apart by normals from central differences on the
    // smoothed cloud, which never span a depth edge.
    let count=heap.kernels.game_columns(S,X,Y,Z,w,h,r,this.views,gameRange,keys,hash,out,most)
    let tiles=new Int32Array(heap.buffer,keys,2*count)
    for(let k=0;k<count;k++){
      const x=tiles[2*k],z=tiles[2*k+1],b=this.blocks.get(key(x,z))??this.acquire(x,z)
      if(!b)continue
      b.seen=this.views
      const cx=(b.x+.5)*tileWidth,cz=(b.z+.5)*tileWidth
      const distance=(cx-o.x)**2+(cz-o.z)**2
      b.distant=distance>2.8**2
      b.active=distance<1.25**2 || this.important(cx,cz)
      // Stagger refinements beyond the play area. Always seed new
      // tiles immediately and keep full cadence around active actors.
      b.refresh=!b.sent || b.active || !b.distant || ((b.x+b.z+this.views)&1)===0
      if(b.active)b.protectedUntil=this.views+3
      if(!b.refresh){b.count.fill(0);b.wallCount.fill(0);continue}
      const at=out+2048*k
      b.sum.set(new Float32Array(heap.buffer,at,cells))
      b.count.set(new Uint16Array(heap.buffer,at+256,cells))
      b.wallCount.set(new Uint16Array(heap.buffer,at+384,cells))
      b.walls.set(new Float32Array(heap.buffer,at+512,cells*6))
      this.touched.push(b)
    }
    // And which layers of the columns near the rides sight lines crossed.
    if(nf){
      new Float32Array(heap.buffer,F,2*nf).set(this.focus.slice(0,2*nf))
      count=heap.kernels.game_air(S,X,Y,Z,w,h,r,this.views,gameRange,o.x,o.y,o.z,F,nf,keys,hash,out,most)
      tiles=new Int32Array(heap.buffer,keys,2*count)
      for(let k=0;k<count;k++){
        const x=tiles[2*k],z=tiles[2*k+1],b=this.blocks.get(key(x,z))??this.acquire(x,z)
        if(!b)continue
        if(this.views-b.airView>5)b.crossed.fill(0)
        b.airView=this.views
        b.air.set(new Uint32Array(heap.buffer,out+256*k,cells))
        this.aired.push(b)
      }
    }
    // Two frames have to agree before a column counts as clear.
    for(const block of this.aired){
      for(let c=0;c<cells;c++){
        const now=block.air[c],m=c*stride+8
        if(!now)continue
        const fresh=now&block.crossed[c]&~block.data[m]
        if(fresh){block.data[m]|=fresh;block.dirty=true}
        block.crossed[c]|=now
        block.air[c]=0
      }
      if(block.dirty)this.queue.add(block)
    }
    for(const block of this.touched){
      for(let c=0;c<cells;c++){
        if(block.count[c])this.floor(block,c,o)
        if(block.wallCount[c]>=3)this.wall(block,c,view)
        if(block.sent && (block.active || (this.views+c)%3===0)){
          this.clear(block,c,0,view)
          this.clear(block,c,1,view)
          this.clear(block,c,2,view)
        }
      }
      if(block.dirty)this.queue.add(block)
    }
  }
  private changes():Changes{
    const tiles=new Float32Array(Math.min(maxSent,this.queue.size)*(tileLength+2))
    let i=0
    for(const hot of [true,false]){
      for(const b of this.queue){
        if(i===tiles.length)break
        if(hot && !b.active)continue
        tiles[i++]=b.x;tiles[i++]=b.z
        tiles.set(b.data,i);i+=tileLength
        b.dirty=false;b.sent=true
        this.queue.delete(b)
      }
    }
    const removed=this.removed
    this.removed=[]
    const {fresh}=this
    this.fresh=false
    return {tiles,removed,...fresh && {fresh}}
  }
  update(f:Frame,focus:number[]=[]){
    let center=0
    if(validFrame(f,true)){
      const view=new View(f)
      center=view.center()
      let hash=0
      for(let i=0;i<f.depth.length;i+=17)hash=Math.imul(hash^Math.round(f.depth[i]*1000),16777619)
      if(!this.views || hash!==this.lastHash || this.lastPose.distanceToSquared(view.origin)>.025**2){
        this.lastPose.copy(view.origin)
        this.lastHash=hash
        this.views++
        this.focus=focus
        if(!focus.length && center>=.25 && center<=gameRange){
          this.aim.set(0,0,-center).applyMatrix4(view.toWorld)
          this.focus=[this.aim.x,this.aim.z]
        }
        if(this.believe(view)){
          this.integrate(view)
          this.weigh()
        }
        this.protect(view.origin.x,view.origin.z,2,view)
        for(let i=0;i<focus.length;i+=2)this.protect(focus[i],focus[i+1],2,view)
      }
    }
    return {state:'ok',center,views:this.views,cell:1/scale,blocks:this.blocks.size,
      evicted:this.evicted,triangles:0,patches:[],changes:this.changes()}
  }
}
