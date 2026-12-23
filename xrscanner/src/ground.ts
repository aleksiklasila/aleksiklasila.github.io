import {Vector3,type Ray} from 'three'
import type {Patch} from './fusion.ts'
import type {Point} from './alignment.ts'
import type {Solids} from './solids.ts'
import type {Reach} from './reach.ts'
import type {Chart} from './chart.ts'

// A column holds two independent ground levels (e.g. table and floor)
// and an optional wall segment [bottom, top, x, z, nx, nz]. NaN = absent.
// The last value is a bit set of the height layers sight lines have crossed.
// Only confirmed columns cross the worker boundary. No render data here.
export const scale=20,side=8,stride=9,tileWidth=side/scale
export const tileLength=side*side*stride
export const key=(x:number,z:number)=>x*16777216+z
export const offset=(x:number,z:number)=>((z&7)*side+(x&7))*stride
// Seen free space repeats every 24 layers (1.92 m), the integers a float32
// holds exactly. A layer is thinner than either chassis.
const layer=.08
export function layers(low:number,high:number){
  const first=Math.floor(low/layer),last=Math.min(Math.floor(high/layer),first+23)
  let bits=0
  for(let k=first;k<=last;k++)bits|=1<<((k%24+24)%24)
  return bits
}
// Neither ground nor a wall in this column.
const empty=(a:Float32Array,i:number)=>a[i]!==a[i] && a[i+1]!==a[i+1] && a[i+2]!==a[i+2]
// The eight directions around a cell. z is x two steps on.
const ring=[0,1,1,1,0,-1,-1,-1,0,1]
export type Body={climb:number,low:number,high:number,top:number}
// fresh: all that was known before turned out to be wrong.
export type Changes={tiles:Float32Array,removed:number[],fresh?:boolean}
export type World=Map<number,Patch>|Ground
// raw has what was measured, two levels a column, once some of them were
// raised to the floor around them. lent marks columns with a floor that only
// other phones have seen.
export type Tile={x:number,z:number,data:Float32Array,raw?:Float32Array,lent?:Uint8Array}

export class Ground {
  private tiles=new Map<number,Tile>()
  // Pieces built during a game. The scan itself never contains them.
  solids?:Solids
  // What other phones know about places this one hasn't seen.
  friends?:Chart
  // Where people can get to, as far as that is known.
  reach?:Reach
  get size(){return this.tiles.size}
  private changes=0
  // Goes up when the map starts over.
  era=0
  private measuredAt=-Infinity
  private noise=0
  // How uneven the scan of the ground is: the robust deviation of a height
  // from its surroundings, in metres. Most of a room is flat, so the median
  // difference between spots 20 cm apart tells the noise, not the furniture.
  get rough(){
    if(this.changes-this.measuredAt<40)return this.noise
    this.measuredAt=this.changes
    const all:number[]=[],skip=Math.ceil(this.tiles.size/60)
    let k=0
    for(const {data:a,lent} of this.tiles.values()){
      if(k++%skip)continue
      for(let i=0;i<side*side;i+=5){
        const j=i%side<side/2?i+side/2:i-side/2
        if(lent && (lent[i] || lent[j]))continue
        const d=Math.abs(a[i*stride]-a[j*stride])
        if(d<.3)all.push(d)
      }
    }
    if(all.length>=30){all.sort((a,b)=>a-b);this.noise=all[all.length>>1]*1.4826/Math.SQRT2}
    return this.noise
  }
  private levelAt=-Infinity
  private flat=NaN
  // The height of the floor, from all that was measured. A single spot can be
  // off by several centimetres, and the largest surface around may be a bed.
  // So it is the lowest level that takes up a good part of what is known.
  get floor(){
    // More often while little is known.
    if(this.changes-this.levelAt<(this.flat===this.flat?Math.min(40,3+this.tiles.size/4):2))return this.flat
    const all:number[]=[]
    // As measured. What was filled in follows from the floor itself.
    for(const {data:a,raw,lent} of this.tiles.values())for(let c=0;c<side*side;c+=3)if(!lent?.[c])for(let k=0;k<2;k++){const y=raw?raw[2*c+k]:a[c*stride+k];if(y===y)all.push(y)}
    this.levelAt=this.changes
    if(all.length<30)return this.flat=NaN
    all.sort((a,b)=>a-b)
    // How many lie within 12 cm above each.
    let most=0
    const count=all.map((y,i)=>{
      let a=i,b=all.length
      while(a<b){const m=(a+b)>>1;if(all[m]<y+.12)a=m+1;else b=m}
      return most=Math.max(most,a-i),a-i
    })
    const i=count.findIndex(n=>n>.3*most)
    // The densest spot from there on, not where it only begins.
    let k=i
    for(let n=i;n<all.length && all[n]<all[i]+.12;n++)if(count[n]>count[k])k=n
    return this.flat=all[k+(count[k]>>1)]
  }
  apply({tiles,removed,fresh:over}:Changes){
    if(over)this.era++
    if(tiles.length || removed.length)this.changes++
    const fresh:number[]=[]
    for(const id of removed)this.tiles.delete(id)
    for(let i=0;i<tiles.length;i+=tileLength+2){
      const x=tiles[i],z=tiles[i+1],id=key(x,z)
      let tile=this.tiles.get(id)
      if(!tile)this.tiles.set(id,tile={x,z,data:new Float32Array(tileLength)})
      // Don't retain the other tiles in a transfer through a subarray.
      const {data:a,lent}=tile,kept=lent && Array.from(lent,(on,n)=>on?a[n*stride]:NaN)
      a.set(tiles.subarray(i+2,i+2+tileLength))
      tile.raw=undefined
      // What is borrowed stays where this news has nothing to say.
      if(kept)for(let n=0;n<kept.length;n++)if(lent![n]){
        if(empty(a,n*stride))a[n*stride]=kept[n]
        else lent![n]=0
      }
      this.hollows.delete(id)
      fresh.push(id)
    }
    const f=this.floor
    if(f!==f){for(const id of fresh)this.hollows.add(id);return}
    // In the first seconds the floor itself is not certain yet, and on stairs
    // it may be another landing later on.
    if(Math.abs(f-this.mended)>.03 || this.mended!==this.mended){
      this.mended=f
      for(const [id,t] of this.tiles){
        // Back to what was measured, and once more.
        if(t.raw){for(let n=0;n<t.raw.length;n++)t.data[(n>>1)*stride+(n&1)]=t.raw[n];t.raw=undefined}
        this.hollows.add(id)
      }
    }
    // What is left from before, a few at a time and in turn.
    const late=[]
    for(const id of this.hollows)if(late.push(id)>=24)break
    for(const id of late)this.mend(id,f)
    for(const id of fresh)this.mend(id,f)
  }
  // The same room for rides n times as large: everything is that much smaller,
  // so n by n measured columns make one here. What they agree on counts, and
  // that leaves less noise than a scan with coarser columns would.
  shrink(from:Ground,n:number,{tiles,removed,fresh}:Changes){
    const ids=new Set<number>(),mark=(x:number,z:number)=>ids.add(key(Math.floor(x/n),Math.floor(z/n)))
    for(let i=0;i<tiles.length;i+=tileLength+2)mark(tiles[i],tiles[i+1])
    for(const id of removed){const x=Math.round(id/16777216);mark(x,id-x*16777216)}
    const out=new Float32Array(ids.size*(tileLength+2)),gone:number[]=[]
    let at=0
    for(const id of ids){
      const x=Math.round(id/16777216),z=id-x*16777216
      if(from.block(x,z,n,out.subarray(at+2,at+2+tileLength))){out[at]=x;out[at+1]=z;at+=tileLength+2}
      else if(this.tiles.has(id))gone.push(id)
    }
    this.apply({tiles:out.subarray(0,at),removed:gone,...fresh && {fresh}})
  }
  // All of it, for a new size.
  shrunk(n:number){
    const g=new Ground(),tiles=new Float32Array(this.tiles.size*(tileLength+2))
    let i=0
    for(const {x,z} of this.tiles.values()){tiles[i]=x;tiles[i+1]=z;i+=tileLength+2}
    g.shrink(this,n,{tiles,removed:[]})
    return g
  }
  private heights:number[]=[]
  private block(x:number,z:number,n:number,out:Float32Array){
    const h=this.heights,own=new Array<Float32Array|undefined>(n*n)
    let any=false
    for(let i=0;i<n*n;i++)any=!!(own[i]=this.tiles.get(key(x*n+i%n,z*n+Math.floor(i/n)))?.data) || any
    if(!any)return false
    out.fill(NaN)
    any=false
    // Two floors are further apart than the noise of one.
    const apart=.07,least=Math.max(1,Math.floor(n*n/4))
    for(let c=0;c<side*side;c++){
      const u=(c%side)*n,v=(c>>3)*n,o=c*stride
      let foot=Infinity,top=-Infinity,walls=0,wx=0,wz=0,nx=0,nz=0
      h.length=0
      for(let j=0;j<n;j++)for(let i=0;i<n;i++){
        const p=u+i,q=v+j,a=own[Math.floor(q/side)*n+Math.floor(p/side)]
        if(!a)continue
        const k=((q&7)*side+(p&7))*stride
        if(a[k]===a[k])h.push(a[k])
        if(a[k+1]===a[k+1])h.push(a[k+1])
        if(a[k+2]===a[k+2]){
          // Of several above each other the lowest is in the way.
          if(walls && (a[k+2]>top+apart || a[k+3]<foot-apart)){
            if(a[k+2]>foot)continue
            foot=Infinity;top=-Infinity;walls=wx=wz=nx=nz=0
          }
          foot=Math.min(foot,a[k+2]);top=Math.max(top,a[k+3])
          wx+=a[k+4];wz+=a[k+5];nx+=a[k+6];nz+=a[k+7];walls++
        }
      }
      out[o+8]=0
      // A face runs through at least half of a column. Less is a speck.
      if(walls>=n/2){
        const l=Math.hypot(nx,nz)
        out[o+2]=foot/n;out[o+3]=top/n;out[o+4]=wx/walls/n;out[o+5]=wz/walls/n
        out[o+6]=l>.01?nx/l:1;out[o+7]=l>.01?nz/l:0
        any=true
      }
      // The two levels most of them are at.
      h.sort((a,b)=>a-b)
      let first=0,second=0,y=0,w=0
      for(let i=0;i<h.length;){
        let j=i+1
        while(j<h.length && h[j]-h[j-1]<apart)j++
        const m=j-i,mid=h[(i+j)>>1]
        if(m>first){second=first;w=y;first=m;y=mid}
        else if(m>second){second=m;w=mid}
        i=j
      }
      if(first>=least){out[o]=y/n;any=true}
      if(second>=least)out[o+1]=w/n
    }
    return any
  }
  // Floor that others have seen and this phone hasn't, or its ride would stop
  // where theirs drive on. seen gives the height there, Infinity for a wall,
  // where it stays unknown. With keep, not knowing takes nothing back. A few
  // tiles around the player at a time. Nothing
  // borrowed gets passed on or tells where this phone is.
  private turn=0
  // By how much their floor lies above the one here where both know it.
  private step=0
  private steps:number[]=[]
  borrow(seen:(x:number,z:number)=>number|undefined,at:Point,keep=false,tiles=10,r=3){
    const n=Math.ceil(2*r/tileWidth),x0=Math.floor((at.x-r)/tileWidth),z0=Math.floor((at.z-r)/tileWidth)
    while(tiles--){
      const k=this.turn=(this.turn+1)%(n*n),x=x0+k%n,z=z0+Math.floor(k/n),id=key(x,z)
      if(!k && this.steps.length>40){
        this.steps.sort((a,b)=>a-b)
        this.step=this.steps[this.steps.length>>1]
      }
      if(!k)this.steps=[]
      let tile=this.tiles.get(id)
      for(let i=0;i<side*side;i++){
        const y=seen((x*side+i%side+.5)/scale,(z*side+(i>>3)+.5)/scale),q=i*stride,a=tile?.data
        const own=!!a && !tile!.lent?.[i] && !empty(a,q)
        if(own){
          if(!(i%5) && y!==undefined && Math.abs(a![q]-y)<.1)this.steps.push(y-a![q])
          continue
        }
        if(y===undefined || y===Infinity){
          if(tile?.lent?.[i] && !(keep && y===undefined)){tile.lent[i]=0;tile.data[q]=NaN}
          continue
        }
        if(!tile){
          this.tiles.set(id,tile={x,z,data:new Float32Array(tileLength).fill(NaN)})
          for(let c=0;c<side*side;c++)tile.data[c*stride+8]=0
        }
        tile.lent??=new Uint8Array(side*side)
        tile.lent[i]=1
        tile.data[q]=y-this.step
      }
    }
  }
  // Without the others there is only what was measured.
  giveBack(){
    this.step=0
    for(const [id,t] of this.tiles)if(t.lent){
      let left=false
      for(let i=0;i<side*side;i++){
        if(t.lent[i])t.data[i*stride]=NaN
        left||=!empty(t.data,i*stride) || t.data[i*stride+8]!==0
      }
      t.lent=undefined
      if(!left)this.tiles.delete(id)
    }
  }
  // Depth from motion puts dark or shiny spots of a floor far below it. A ride
  // drives in and never gets out again. So a hollow with floor around it is
  // filled up to its rim, while steps and stairs stay, since they go on down
  // to one side.
  private hollows=new Set<number>()
  private mended=NaN
  private mend(id:number,f:number){
    this.hollows.delete(id)
    const t=this.tiles.get(id),deep=f-.08
    let left=false
    if(t)for(let i=0;i<side*side;i++){
      const k=i*stride,a=t.data,p=a[k],q=a[k+1]
      if(!(p<deep) && !(q<deep))continue
      // Another level at the usual height is the floor.
      const other=p<deep?q:p,y=other>=deep && other<f+.12?other:this.rim(t.x*side+i%side,t.z*side+(i>>3),deep,f+.12)
      if(y===undefined){left=true;continue}
      t.raw??=Float32Array.from({length:2*side*side},(_,n)=>a[(n>>1)*stride+(n&1)])
      if(p<deep)a[k]=y
      if(q<deep)a[k+1]=y
    }
    // The floor around it may be seen later.
    if(left)this.hollows.add(id)
  }
  private rim(u:number,v:number,deep:number,top:number){
    let sum=0,weight=0,found=0,down=0
    for(let j=0;j<8;j++){
      const x=ring[j],z=ring[j+2]
      let low=0,last=false,k=1
      for(;k<=9;k++){
        const c=u+x*k,d=v+z*k,a=this.tiles.get(key(c>>3,d>>3))?.data
        if(!a)continue
        const i=offset(c,d),p=a[i],q=a[i+1],y=p>=deep && p<=top?p:q>=deep && q<=top?q:undefined
        if(y!==undefined){sum+=y/k;weight+=1/k;found++;break}
        if(p<deep || q<deep){low++;last=true}
        else if(p>top || a[i+3]>top)break
      }
      // Low as far as anyone has seen: this may lead down for real.
      if(k>9 && last && low>1)down++
    }
    return found>4 && !down?sum/weight:undefined
  }
  // Measured columns, then the upright faces of built pieces.
  *near(x:number,z:number,r:number):Generator<Tile>{
    yield* this.scanned(x,z,r)
    if(this.solids?.size)for(const data of this.solids.near(x,z,r))yield {x:NaN,z:NaN,data}
  }
  private *scanned(x:number,z:number,r:number){
    const right=Math.floor((x+r)/tileWidth),far=Math.floor((z+r)/tileWidth)
    for(let v=Math.floor((z-r)/tileWidth);v<=far;v++){
      for(let u=Math.floor((x-r)/tileWidth);u<=right;u++){
        const tile=this.tiles.get(key(u,v))
        if(tile)yield tile
      }
    }
  }
  // Constant-time lookup, including while the camera is facing away.
  height(x:number,z:number,low:number,high:number,closest=Infinity){
    const y=this.level(x,z,low,high,closest)
    return this.solids?.size?this.solids.height(x,z,low,high,closest,y):y
  }
  private level(x:number,z:number,low:number,high:number,closest:number){
    const u=Math.floor(x*scale),v=Math.floor(z*scale)
    const a=this.tiles.get(key(u>>3,v>>3))?.data
    if(!a)return
    const i=offset(u,v),p=a[i],q=a[i+1]
    if(q>=low && q<=high && (!(p>=low && p<=high) ||
      (closest===Infinity?q>p:Math.abs(q-closest)<Math.abs(p-closest))))return q
    if(p>=low && p<=high)return p
  }
  // Both levels and the wall segment of a column: low, high, foot, top.
  column(x:number,z:number){
    const u=Math.floor(x*scale),v=Math.floor(z*scale),a=this.tiles.get(key(u>>3,v>>3))?.data
    if(!a)return
    const i=offset(u,v)
    return a[i]===a[i] || a[i+1]===a[i+1] || a[i+2]===a[i+2]?a.subarray(i,i+4):undefined
  }
  // Only if this phone has seen it itself.
  own(x:number,z:number){
    const u=Math.floor(x*scale),v=Math.floor(z*scale)
    return this.tiles.get(key(u>>3,v>>3))?.lent?.[(v&7)*side+(u&7)]?undefined:this.column(x,z)
  }
  // What the scan says about driving into a column: the ground level to
  // continue at, Infinity at an upright face, or undefined if nothing was
  // measured there. Without ground, sight lines through the chassis' own
  // height still prove that no obstacle stands in the column.
  probe(x:number,z:number,level:number,origin:number,body:Body){
    if(this.solids?.size){
      const y=this.solids.probe(x,z,level,body.climb,body.top)
      if(y!==undefined)return y
    }
    return this.measured(x,z,level,origin,body)
  }
  private measured(x:number,z:number,level:number,origin:number,body:Body){
    const climb=body.climb,low=body.low,high=body.high
    const u=Math.floor(x*scale),v=Math.floor(z*scale)
    const a=this.tiles.get(key(u>>3,v>>3))?.data
    if(!a)return
    const i=offset(u,v)
    if(a[i+2]<=level+body.top && a[i+3]>=level+low)return Infinity
    // Runs hundreds of times a frame, so nothing here may allocate.
    for(let pass=0;pass<2;pass++){
      const y=pass?origin:level
      let best:number|undefined
      for(let k=i;k<=i+1;k++){
        if(a[k]>y+climb || !(a[k]>y-2.5))continue
        if(best===undefined || Math.abs(a[k]-y)<Math.abs(best-y))best=a[k]
      }
      if(best!==undefined)return best
    }
    const need=layers(level+low,level+high)
    if((a[i+8]&need)===need)return level
  }
  // Whether a measured point lies on something known (1), where the scan says
  // there is nothing (-1), or somewhere it can't tell (0).
  explains(x:number,y:number,z:number){
    const u=Math.floor(x*scale),v=Math.floor(z*scale),t=this.tiles.get(key(u>>3,v>>3)),a=t?.data
    if(!a || t!.lent?.[(v&7)*side+(u&7)])return 0
    const i=offset(u,v),p=a[i],q=a[i+1]
    if(Math.abs(p-y)<.055 || Math.abs(q-y)<.055)return 1
    if(y>a[i+2]-.05 && y<a[i+3]+.05 && Math.abs((x-a[i+4])*a[i+6]+(z-a[i+5])*a[i+7])<.055)return 1
    const low=Number.isNaN(q) || p<q?p:q,high=Number.isNaN(q) || p>q?p:q
    if(y<low-.12 || y>high+.12 && !(y<a[i+3]+.12))return -1
    return a[i+8]&layers(y,y)?-1:0
  }
  // Downward probes use a single column. Other rays walk only the cells
  // along their path (reticle, line of sight, projectiles).
  hit(ray:Ray,range:number,walls:boolean){
    const {origin:o,direction:d}=ray
    if(d.y===-1 && !walls){
      const y=this.height(o.x,o.z,o.y-range,o.y)
      return y===undefined?undefined:new Vector3(o.x,y,o.z)
    }
    const built=this.solids?.size?this.solids.hit(ray,range,walls):undefined
    return this.trace(ray,built??range,walls)??(built===undefined?undefined:ray.at(built,new Vector3()))
  }
  private trace(ray:Ray,range:number,walls:boolean){
    const {origin:o,direction:d}=ray
    let u=Math.floor(o.x*scale),v=Math.floor(o.z*scale)
    const sx=Math.sign(d.x),sz=Math.sign(d.z)
    const dx=1/(Math.abs(d.x)*scale),dz=1/(Math.abs(d.z)*scale)
    let tx=sx?((u+(sx>0?1:0))/scale-o.x)/d.x:Infinity
    let tz=sz?((v+(sz>0?1:0))/scale-o.z)/d.z:Infinity
    for(let t=0;t<range;){
      const end=Math.min(tx,tz,range)
      const a=this.tiles.get(key(u>>3,v>>3))?.data
      if(a){
        const i=offset(u,v)
        let best=Infinity
        if(d.y)for(let k=i;k<=i+1;k++){
          const h=(a[k]-o.y)/d.y
          // Overlap by 1 cm along the ray so small height differences
          // across a column boundary don't open cracks at the reticle.
          if(h>=t-.01 && h<=end+.01 && h>=0 && h<range && h<best)best=h
        }
        if(walls && Number.isFinite(a[i+2])){
          const nx=a[i+6],nz=a[i+7]
          const h=((a[i+4]-o.x)*nx+(a[i+5]-o.z)*nz)/(d.x*nx+d.z*nz)
          const y=o.y+h*d.y
          if(h>=t-.01 && h<=end+.01 && h>=0 && h<range && y>=a[i+2] && y<=a[i+3])best=Math.min(best,h)
        }
        if(best<Infinity)return ray.at(best,new Vector3())
      }
      t=end
      if(tx<=tz){tx+=dx;u+=sx}
      else{tz+=dz;v+=sz}
    }
  }

  // Optional display and multiplayer alignment read the same local columns.
  // Alignment needs vertical relief only.
  visit(center:Point,r:number,floor:((x:number,y:number,z:number)=>void)|undefined,
    wall:(x:number,low:number,high:number,z:number)=>void){
    for(const {x,z,data:a,lent} of this.scanned(center.x,center.z,r)){
      for(let i=0;i<a.length;i+=stride){
        if(lent?.[i/stride])continue
        if(floor){
          const u=(x*side+(i/stride)%side+.5)/scale,v=(z*side+Math.floor(i/stride/side)+.5)/scale
          if(Number.isFinite(a[i]))floor(u,a[i],v)
          if(Number.isFinite(a[i+1]))floor(u,a[i+1],v)
        }
        if(Number.isFinite(a[i+2]))wall(a[i+4],a[i+2],a[i+3],a[i+5])
      }
    }
  }
}
