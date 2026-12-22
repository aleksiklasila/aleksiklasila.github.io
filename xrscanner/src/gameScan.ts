import {Vector3} from 'three'
import {View,validFrame,type Frame} from './frame.ts'
import {Heap} from './kernels.ts'
import {key,layers,offset,scale,side,stride,tileLength,tileWidth,type Changes} from './ground.ts'

// Bound work per sensor frame independently of walk length. Clock
// eviction reuses old arrays without sorting or rebuilding the map.
export const gameRange=6
const capacity=1536,maxSent=64
const cells=side*side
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
    this.air.fill(0)
    this.crossed.fill(0)
    this.airView=0
  }
  begin(frame:number){
    this.seen=frame
    this.count.fill(0)
    this.wallCount.fill(0)
  }
  surface(c:number,y:number){
    if(!this.count[c])this.sum[c]=y
    else if(Math.abs(y-this.sum[c]/this.count[c])<.055)this.sum[c]+=y
    else return
    this.count[c]++
  }
  upright(c:number,x:number,y:number,z:number,nx:number,nz:number){
    const i=c*6,w=this.walls
    if(!this.wallCount[c]){
      w[i]=w[i+1]=y
      w[i+2]=x;w[i+3]=z;w[i+4]=nx;w[i+5]=nz
    }else{
      w[i]=Math.min(y,w[i]);w[i+1]=Math.max(y,w[i+1])
      w[i+2]+=x;w[i+3]+=z;w[i+4]+=nx;w[i+5]+=nz
    }
    this.wallCount[c]++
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
  private floor(b:Block,c:number){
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
      b.votes[3*c+layer]=0
    }
    const j=c*3+layer,k=c*2+layer
    if(this.views-b.last[j]>5 && !Number.isFinite(b.data[i+layer]))b.votes[j]=0
    b.last[j]=this.views
    b.misses[j]=0
    const n=b.votes[j]=Math.min(5,b.votes[j]+1)
    b.candidate[k]=n===1?y:b.candidate[k]+(y-b.candidate[k])/n
    if(n<2)return
    const prev=b.data[i+layer]
    if(Number.isFinite(prev)){
      if(Math.abs(prev-b.candidate[k])<(b.active?.006:.015))return
    }else if(!this.supported(b,c,y,false))return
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
    if(!clear || ++b.misses[j]<3)return
    b.data[i]=NaN
    b.votes[j]=0
    b.dirty=true
  }
  // Follow a sight line back from its return and note the height layers it
  // crosses near this player's ride. Occluded columns get no evidence.
  private carve(o:Vector3,x:number,y:number,z:number,d:number){
    const dx=x-o.x,dy=y-o.y,dz=z-o.z,flat=Math.hypot(dx,dz)
    if(flat<.05)return
    const step=.8/scale/flat,focus=this.focus,n=Math.min(4,focus.length)
    // Stop short of the return by more than its depth noise.
    let f=1-(.04+.03*d)/Math.hypot(flat,dy),last=y+(f-1)*dy
    let b:Block|undefined
    for(;f>0 && (1-f)*flat<1.5;f-=step){
      const h=o.y+f*dy,u=o.x+f*dx,v=o.z+f*dz,from=last
      if(h>y+.6)return
      last=h
      let near=false
      for(let i=0;i<n;i+=2)if((u-focus[i])**2+(v-focus[i+1])**2<1.05**2)near=true
      if(!near)continue
      const gx=Math.floor(u*scale),gz=Math.floor(v*scale),id=key(gx>>3,gz>>3)
      if(!b || b.id!==id){
        b=this.blocks.get(id)??this.acquire(gx>>3,gz>>3)
        if(!b)continue
        if(b.airView!==this.views){
          if(this.views-b.airView>5)b.crossed.fill(0)
          b.airView=this.views
          this.aired.push(b)
        }
      }
      b.air[offset(gx,gz)/stride]|=layers(Math.min(from,h),Math.max(from,h))
    }
  }
  private integrate(view:View){
    const {width:w,height:h,depth}=view.f,heap=this.heap,n=w*h
    const D=heap.space('raw',n*4),S=heap.space('smooth',n*4)
    const X=heap.space('x',n*4),Y=heap.space('y',n*4),Z=heap.space('z',n*4)
    new Float32Array(heap.buffer,D,n).set(depth)
    heap.kernels.frame_smooth(D,S,w,h,0,h)
    view.pointsInto(heap,S,X,Y,Z)
    const xs=new Float32Array(heap.buffer,X,n),ys=new Float32Array(heap.buffer,Y,n)
    const zs=new Float32Array(heap.buffer,Z,n),ds=new Float32Array(heap.buffer,S,n)
    this.touched.length=this.aired.length=0
    // Central differences on the smoothed cloud. Never span a depth edge.
    const r=Math.max(1,Math.floor(Math.min(w,h)/80)),row=w*r
    let b:Block|undefined
    for(let v=r;v<h-r;v++)for(let u=r;u<w-r;u++){
      const i=v*w+u,d=ds[i]
      if(!(d>=.25 && d<=gameRange))continue
      // Thin oversampled near pixels. Keep distant returns where adjacent
      // sensor rays already span several centimetres.
      if(d<1.8 && h>=120 && ((u^v^this.views)&1))continue
      const l=i-r,t=i-row,a=i+r,f=i+row,limit=.06+d*.06
      if(!(Math.abs(ds[l]-d)<limit && Math.abs(ds[a]-d)<limit &&
        Math.abs(ds[t]-d)<limit && Math.abs(ds[f]-d)<limit))continue
      const ax=xs[a]-xs[l],ay=ys[a]-ys[l],az=zs[a]-zs[l]
      const bx=xs[f]-xs[t],by=ys[f]-ys[t],bz=zs[f]-zs[t]
      const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx
      const horizontal=nx*nx+nz*nz
      if(!(horizontal+ny*ny>1e-14))continue
      const x=xs[i],y=ys[i],z=zs[i],gx=Math.floor(x*scale),gz=Math.floor(z*scale)
      const id=key(gx>>3,gz>>3)
      if(!b || b.id!==id){
        b=this.blocks.get(id)??this.acquire(gx>>3,gz>>3)
        if(!b)continue
        if(b.seen!==this.views){
          b.begin(this.views)
          const cx=(b.x+.5)*tileWidth,cz=(b.z+.5)*tileWidth
          const distance=(cx-view.origin.x)**2+(cz-view.origin.z)**2
          b.distant=distance>2.8**2
          b.active=distance<1.25**2 || this.important(cx,cz)
          // Stagger refinements beyond the play area. Always seed new
          // tiles immediately and keep full cadence around active actors.
          b.refresh=!b.sent || b.active || !b.distant || ((b.x+b.z+this.views)&1)===0
          if(b.active)b.protectedUntil=this.views+3
          if(b.refresh)this.touched.push(b)
        }
      }
      if(!b.refresh)continue
      const c=offset(gx,gz)/stride
      if(ny*ny>=horizontal*.32)b.surface(c,y)
      else if(ny*ny<horizontal*.16){
        const len=Math.sqrt(horizontal)
        b.upright(c,x,y,z,nx/len,nz/len)
      }
    }
    // A separate pass keeps the tile lookups of both walks coherent.
    for(let v=r+((r^this.views)&1);v<h-r;v+=2)for(let u=r+2*(this.views&1);u<w-r;u+=4){
      const i=v*w+u,d=ds[i],limit=.06+d*.06
      if(d>=.25 && d<=gameRange && Math.abs(ds[i-r]-d)<limit && Math.abs(ds[i+r]-d)<limit &&
        Math.abs(ds[i-row]-d)<limit && Math.abs(ds[i+row]-d)<limit)this.carve(view.origin,xs[i],ys[i],zs[i],d)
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
        if(block.count[c])this.floor(block,c)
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
    return {tiles,removed}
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
        this.integrate(view)
        this.protect(view.origin.x,view.origin.z,2,view)
        for(let i=0;i<focus.length;i+=2)this.protect(focus[i],focus[i+1],2,view)
      }
    }
    return {state:'ok',center,views:this.views,cell:1/scale,blocks:this.blocks.size,
      evicted:this.evicted,triangles:0,patches:[],changes:this.changes()}
  }
}
