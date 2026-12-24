import * as T from 'three'
import type {Point} from './alignment.ts'

const n=50,size=.1,cells=n*n
// Paint sticks on a disc within these cells. Every phone sees the room turned
// some other way, and the corners of a square would be lost when another one
// takes over.
const inside=Array.from({length:cells},(_,i)=>Math.hypot(i%n-n/2+.5,Math.floor(i/n)-n/2+.5)<n/2)
const share=5,chunk=8
export type Wet={owner:Uint8Array,height:Float32Array,center:Point}
// The share of the floor each player has painted. The host counts. Guests
// paint along from the poses they see, and every packet carries a part of
// the true picture, which repeats within a few seconds.
export class Turf {
  owner=new Uint8Array(cells)
  counts=[0,0,0,0]
  private height=new Float32Array(cells).fill(NaN)
  private center={x:0,y:0,z:0}
  private next=0
  // The parts that have changed since they were sent, the oldest first. They
  // take every other packet, so a splash gets around quickly.
  private fresh=new Set<number>()
  private odd=false
  private colors:T.Color[]
  private dirty=new Set<number>()
  private matrix=new T.Matrix4()
  private turn=new T.Quaternion()
  private at=new T.Vector3()
  private scale=new T.Vector3()
  mesh=new T.InstancedMesh(new T.CircleGeometry(.074,10).rotateX(-Math.PI/2),new T.MeshLambertMaterial({emissive:0x222222}),cells)
  placed=false
  constructor(colors:number[]){
    this.colors=colors.map(c=>new T.Color(c))
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=-.6
    this.mesh.visible=false
    for(let i=0;i<cells;i++)this.mesh.setColorAt(i,this.colors[0])
  }
  reset(){
    this.owner.fill(0);this.counts.fill(0);this.height.fill(NaN)
    this.placed=this.mesh.visible=false
    this.next=0
    this.fresh.clear()
    for(let i=0;i<cells;i++)this.dirty.add(i)
  }
  // In the colors of the players, or of their teams.
  dress(colors:number[]){
    if(this.colors.every((c,i)=>c.getHex()===colors[i]))return
    colors.forEach((c,i)=>this.colors[i].setHex(c))
    for(let i=0;i<cells;i++)if(this.owner[i])this.dirty.add(i)
  }
  start(p:Point){
    this.center={x:Math.round(p.x/size)*size,y:p.y,z:Math.round(p.z/size)*size}
    this.placed=this.mesh.visible=true
  }
  private index(x:number,z:number){
    const u=Math.floor((x-this.center.x)/size)+n/2,v=Math.floor((z-this.center.z)/size)+n/2
    return u<0 || v<0 || u>=n || v>=n || !inside[v*n+u]?-1:v*n+u
  }
  private spot(i:number){return {x:this.center.x+(i%n-n/2+.5)*size,z:this.center.z+(Math.floor(i/n)-n/2+.5)*size}}
  // All of it, for a phone that takes over.
  get wet():Wet|undefined{return this.placed?{owner:this.owner.slice(),height:this.height.slice(),center:{...this.center}}:undefined}
  // Goes on with it in another frame: back tells where a spot was in the old
  // one, up how much lower that was. Two players swap seats.
  soak({owner,height,center}:Wet,at:Point,back:(p:Point)=>Point,up:number,seat:number){
    this.reset()
    this.start(at)
    for(let i=0;i<cells;i++){
      if(!inside[i])continue
      const {x,z}=this.spot(i),p=back({x,y:0,z}),u=Math.floor((p.x-center.x)/size)+n/2,v=Math.floor((p.z-center.z)/size)+n/2
      if(u<0 || v<0 || u>=n || v>=n)continue
      const k=v*n+u,o=owner[k]
      this.height[i]=height[k]+up
      this.set(i,o===1?seat+1:o===seat+1?1:o)
    }
  }
  private set(i:number,o:number){
    const old=this.owner[i]
    if(old===o)return
    if(old)this.counts[old-1]--
    if(o)this.counts[o-1]++
    this.owner[i]=o
    this.dirty.add(i)
    this.fresh.add(Math.floor(i/(chunk*share)))
  }
  paint(id:number,p:Point,radius:number){
    if(!this.placed)return
    const r=Math.ceil(radius/size)
    for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
      const k=this.index(p.x+i*size,p.z+j*size)
      if(k<0)continue
      const q=this.spot(k)
      if(Math.hypot(q.x-p.x,q.z-p.z)>radius)continue
      this.height[k]=p.y
      this.set(k,id+1)
    }
  }
  // Whose paint is there, -1 for nobody's.
  whose(p:Point){const k=this.index(p.x,p.z);return k<0?-1:this.owner[k]-1}
  // Somewhere near that isn't painted in this color yet.
  // Mostly ahead, since not every ride can turn on the spot.
  wish(id:number,p:Point,yaw=0,mates=1<<id,random=Math.random):Point|undefined{
    let best:Point|undefined,score=-Infinity
    for(let i=0;i<36;i++){
      const a=random()*Math.PI*2,r=.4+random()*1.2,x=p.x+r*Math.sin(a),z=p.z+r*Math.cos(a),k=this.index(x,z)
      if(k<0 || mates&(this.owner[k]?1<<(this.owner[k]-1):0))continue
      const value=(this.owner[k]?1.2:.8)-.5*r+.3*random()-.5*Math.cos(a-yaw)
      if(value>score){score=value;best={x,y:p.y,z}}
    }
    return best
  }
  draw(floor:(x:number,y:number,z:number)=>number|undefined){
    if(!this.dirty.size)return
    let budget=260
    for(const i of this.dirty){
      if(!budget--)break
      this.dirty.delete(i)
      const o=this.owner[i],{x,z}=this.spot(i)
      let y=this.height[i]
      if(o && !Number.isFinite(y))y=this.height[i]=floor(x,this.center.y,z)??this.center.y
      this.turn.setFromAxisAngle(this.at.set(0,1,0),i*2.4)
      // Irregular blots that overlap read as wet paint.
      this.mesh.setMatrixAt(i,this.matrix.compose(this.at.set(x,o?y+.005+.0004*(i%5):0,z),this.turn,this.scale.setScalar(o?1+.16*Math.sin(i*7.3):0)))
      if(o)this.mesh.setColorAt(i,this.colors[o-1])
    }
    this.mesh.instanceMatrix.needsUpdate=true
    if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true
  }
  snapshot(){
    if(!this.placed)return []
    this.odd=!this.odd
    const news:number|undefined=this.odd?this.fresh.values().next().value:undefined,part=news??this.next
    this.fresh.delete(part)
    const {x,y,z}=this.center,words=[Math.round(x*100),Math.round(y*100),Math.round(z*100),1+part]
    for(let w=0;w<chunk;w++){
      let v=0
      for(let k=0;k<share;k++)v|=(this.owner[(part*chunk+w)*share+k]??0)<<3*k
      words.push(v)
    }
    if(news===undefined)this.next=(this.next+1)%Math.ceil(cells/(chunk*share))
    return words
  }
  present(d:Int16Array){
    if(d[3]<1){if(this.placed)this.reset();return}
    if(!this.placed || Math.abs(this.center.x*100-d[0])>1 || Math.abs(this.center.z*100-d[2])>1){
      this.reset()
      this.start({x:d[0]/100,y:d[1]/100,z:d[2]/100})
    }
    for(let w=0;w<chunk;w++)for(let k=0;k<share;k++){
      const i=((d[3]-1)*chunk+w)*share+k
      if(i<cells)this.set(i,Math.min(4,(d[4+w]>>3*k)&7))
    }
  }
}
