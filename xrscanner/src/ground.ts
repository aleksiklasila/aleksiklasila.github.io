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
export type Body={climb:number,low:number,high:number}
export type Changes={tiles:Float32Array,removed:number[]}
export type World=Map<number,Patch>|Ground
export type Tile={x:number,z:number,data:Float32Array}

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
    for(const {data:a} of this.tiles.values()){
      if(k++%skip)continue
      for(let i=0;i<side*side;i+=5){
        const j=i%side<side/2?i+side/2:i-side/2,d=Math.abs(a[i*stride]-a[j*stride])
        if(d<.3)all.push(d)
      }
    }
    if(all.length>=30){all.sort((a,b)=>a-b);this.noise=all[all.length>>1]*1.4826/Math.SQRT2}
    return this.noise
  }
  apply({tiles,removed}:Changes){
    if(tiles.length || removed.length)this.changes++
    for(const id of removed)this.tiles.delete(id)
    for(let i=0;i<tiles.length;i+=tileLength+2){
      const x=tiles[i],z=tiles[i+1],id=key(x,z)
      let tile=this.tiles.get(id)
      if(!tile)this.tiles.set(id,tile={x,z,data:new Float32Array(tileLength)})
      // Don't retain the other tiles in a transfer through a subarray.
      tile.data.set(tiles.subarray(i+2,i+2+tileLength))
    }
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
  // What the scan says about driving into a column: the ground level to
  // continue at, Infinity at an upright face, or undefined if nothing was
  // measured there. Without ground, sight lines through the chassis' own
  // height still prove that no obstacle stands in the column.
  probe(x:number,z:number,level:number,origin:number,body:Body){
    if(this.solids?.size){
      const y=this.solids.probe(x,z,level,body.climb,body.high)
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
    if(a[i+2]<=level+high && a[i+3]>=level+low)return Infinity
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
    const u=Math.floor(x*scale),v=Math.floor(z*scale),a=this.tiles.get(key(u>>3,v>>3))?.data
    if(!a)return 0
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
    for(const {x,z,data:a} of this.scanned(center.x,center.z,r)){
      for(let i=0;i<a.length;i+=stride){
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
