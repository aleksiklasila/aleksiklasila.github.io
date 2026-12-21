import {Vector3,type Ray} from 'three'
import type {Patch} from './fusion.ts'
import type {Point} from './alignment.ts'

// A column holds two independent ground levels (e.g. table and floor)
// and an optional wall segment [bottom, top, x, z, nx, nz]. NaN = absent.
// Only confirmed columns cross the worker boundary. No render data here.
export const scale=20,side=8,stride=8,tileWidth=side/scale
export const tileLength=side*side*stride
export const key=(x:number,z:number)=>x*16777216+z
export const offset=(x:number,z:number)=>((z&7)*side+(x&7))*stride
export type Changes={tiles:Float32Array,removed:number[]}
export type World=Map<number,Patch>|Ground
export type Tile={x:number,z:number,data:Float32Array}

export class Ground {
  private tiles=new Map<number,Tile>()
  get size(){return this.tiles.size}
  apply({tiles,removed}:Changes){
    for(const id of removed)this.tiles.delete(id)
    for(let i=0;i<tiles.length;i+=tileLength+2){
      const x=tiles[i],z=tiles[i+1],id=key(x,z)
      let tile=this.tiles.get(id)
      if(!tile)this.tiles.set(id,tile={x,z,data:new Float32Array(tileLength)})
      // Don't retain the other tiles in a transfer through a subarray.
      tile.data.set(tiles.subarray(i+2,i+2+tileLength))
    }
  }
  *near(x:number,z:number,r:number){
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
    const u=Math.floor(x*scale),v=Math.floor(z*scale)
    const a=this.tiles.get(key(u>>3,v>>3))?.data
    if(!a)return
    const i=offset(u,v),p=a[i],q=a[i+1]
    if(q>=low && q<=high && (!(p>=low && p<=high) ||
      (closest===Infinity?q>p:Math.abs(q-closest)<Math.abs(p-closest))))return q
    if(p>=low && p<=high)return p
  }
  // Downward probes use a single column. Other rays walk only the cells
  // along their path (reticle, line of sight, projectiles).
  hit(ray:Ray,range:number,walls:boolean){
    const {origin:o,direction:d}=ray
    if(d.y===-1 && !walls){
      const y=this.height(o.x,o.z,o.y-range,o.y)
      return y===undefined?undefined:new Vector3(o.x,y,o.z)
    }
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
    for(const {x,z,data:a} of this.near(center.x,center.z,r)){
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
