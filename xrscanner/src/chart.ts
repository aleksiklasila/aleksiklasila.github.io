import {Ground} from './ground.ts'
import {heap} from './alike.ts'
import {project,type Frame,type Point} from './alignment.ts'

// What the phones tell each other about the room: a rough map of heights, 10
// cm a cell, 4 bits each. A tile of 1.6 by 1.6 m takes 128 bytes. That is
// enough to know where floor and furniture are that one's own phone hasn't
// seen, and to notice when two scans no longer lie on top of each other.
const pitch=.1,side=16,cells=side*side
export const tileSpan=pitch*side
export const chartWords=cells/4
// 0 is unknown. The rest are heights above the floor in metres, finer where
// it matters to a ride. The last one is anything taller, like a wall.
const steps=[NaN,-.14,-.07,-.03,0,.03,.07,.13,.2,.29,.4,.53,.7,.9,1.15,2]
export const tall=15
export const level=(y:number)=>{
  let best=1
  for(let k=2;k<=tall;k++)if(Math.abs(steps[k]-y)<Math.abs(steps[best]-y))best=k
  return best
}
const key=(u:number,v:number)=>(u+512)*1024+v+512

// Whether a wall stands in this column. Phones look down at the game, so of
// most walls only the lower part is seen. What goes up without a top next to
// it is one as well. With a top it is furniture.
const around=[[0,0],[.05,0],[-.05,0],[0,.05],[0,-.05],[.05,.05],[-.05,.05],[.05,-.05],[-.05,-.05]]
function upright(map:Ground,x:number,z:number,c:ArrayLike<number>,floor:number){
  const foot=c[2],top=c[3]
  if(!(top-foot>.25) || foot-floor>=.35)return false
  if(top-floor>1.1)return true
  for(const [a,b] of around){
    const d=map.own(x+a,z+b)
    if(d && (d[0]>top-.12 || d[1]>top-.12))return false
  }
  return true
}
// One tile of this phone's scan. frame takes the coordinates of the room to
// those of the scan, base is the height of the floor in the room.
export function survey(map:Ground,u:number,v:number,base:number,frame?:Frame){
  const out=new Uint8Array(cells)
  let known=0
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const x=(u*side+i+.5)*pitch,z=(v*side+j+.5)*pitch
    let best=0,wall=0
    const seen:number[]=[]
    for(const [a,b] of [[-.025,-.025],[.025,-.025],[-.025,.025],[.025,.025]]){
      const p=frame?project(frame,{x:x+a,y:base,z:z+b}):{x:x+a,y:base,z:z+b},c=map.own(p.x,p.z)
      if(!c)continue
      const [low,high]=c
      // The highest of what is there, but no ceiling.
      let y=-Infinity
      for(const h of [low,high])if(h-p.y>-.25 && h-p.y<1.6)y=Math.max(y,h-p.y)
      if(y>-Infinity)seen.push(y)
      if(upright(map,p.x,p.z,c,p.y))wall++
    }
    // What most of the cell is. Taking the highest would make everything
    // wider than it is.
    if(seen.length){seen.sort((a,b)=>a-b);best=level(seen[seen.length>>1])}
    if(wall>1 || wall && !best)best=tall
    if(best){out[j*side+i]=best;known++}
  }
  return {data:out,known}
}
export function squeeze(data:Uint8Array){
  const words=[]
  for(let i=0;i<cells;i+=4)words.push((data[i]|data[i+1]<<4|data[i+2]<<8|data[i+3]<<12)<<16>>16)
  return words
}

export class Chart {
  private tiles=new Map<number,{data:Uint8Array,base:number,at:number}>()
  get size(){return this.tiles.size}
  // For the worker, and back.
  export(){return [...this.tiles]}
  static from(tiles:ReturnType<Chart['export']>){const c=new Chart();c.tiles=new Map(tiles);return c}
  clear(){this.tiles.clear()}
  // Newer news wins, but not knowing is no news.
  store(u:number,v:number,base:number,words:ArrayLike<number>,now:number){
    const k=key(u,v),data=new Uint8Array(cells)
    for(let i=0;i<cells;i++)data[i]=(words[i>>2]>>4*(i&3))&15
    const old=this.tiles.get(k)
    if(old && now-old.at<45000 && Math.abs(old.base-base)<.02)for(let i=0;i<cells;i++)data[i]||=old.data[i]
    this.tiles.set(k,{data,base,at:now})
    // A room has a few dozen. More would be somebody's mistake.
    if(this.tiles.size>200)this.tiles.delete(this.tiles.keys().next().value!)
  }
  private cell(x:number,z:number){
    const u=Math.floor(x/tileSpan),v=Math.floor(z/tileSpan),t=this.tiles.get(key(u,v))
    if(!t)return
    const i=Math.min(side-1,Math.floor(x/pitch-u*side)),j=Math.min(side-1,Math.floor(z/pitch-v*side)),c=t.data[j*side+i]
    return c?{c,y:t.base+steps[c]}:undefined
  }
  // The height there, Infinity at a wall, undefined where nobody knows.
  height(x:number,z:number){
    const q=this.cell(x,z)
    return q && (q.c===tall?Infinity:q.y)
  }
  wall(x:number,z:number){return this.cell(x,z)?.c===tall}
  // Like Ground.probe, for a ride that comes from this level.
  probe(x:number,z:number,from:number,climb:number){
    const y=this.height(x,z)
    return y===undefined || y<=from+climb?y:Infinity
  }
  // Add what this knows to a tile that has gaps.
  // Returns how much that was.
  fill(data:Uint8Array,u:number,v:number,base:number){
    let n=0
    for(let i=0;i<cells;i++)if(!data[i]){
      const y=this.height((u*side+i%side+.5)*pitch,(v*side+Math.floor(i/side)+.5)*pitch)
      if(y!==undefined){data[i]=y===Infinity?tall:level(y-base);n++}
    }
    return n
  }
  // The middle of what is known, at the height of the floor.
  middle():Point{
    let x=0,y=0,z=0,n=0
    for(const [k,t] of this.tiles){
      const m=t.data.reduce((s,c)=>s+Number(c>0),0)
      x+=m*(Math.floor(k/1024)-512+.5)*tileSpan;z+=m*(k%1024-512+.5)*tileSpan;y+=m*t.base;n+=m
    }
    return n?{x:x/n,y:y/n,z:z/n}:{x:0,y:0,z:0}
  }
  // All tiles in one piece. Heights count from base.
  flat(){
    let u0=Infinity,v0=Infinity,u1=-Infinity,v1=-Infinity,base=0
    const at=(k:number)=>[Math.floor(k/1024)-512,k%1024-512]
    for(const [k,t] of this.tiles){
      const [u,v]=at(k)
      u0=Math.min(u0,u);v0=Math.min(v0,v);u1=Math.max(u1,u);v1=Math.max(v1,v)
      base+=t.base/this.tiles.size
    }
    // Strays far away would make it huge.
    if(!this.tiles.size || (u1-u0+1)*(v1-v0+1)>400)return {cells:new Uint8Array(0),heights:new Float32Array(0),width:0,height:0,left:0,near:0,base:0}
    const width=(u1-u0+1)*side,height=(v1-v0+1)*side,all=new Uint8Array(width*height),heights=new Float32Array(width*height)
    for(const [k,t] of this.tiles){
      const [u,v]=at(k)
      for(let j=0;j<side;j++)for(let i=0;i<side;i++){
        const at=((v-v0)*side+j)*width+(u-u0)*side+i,c=t.data[j*side+i]
        all[at]=c
        if(c)heights[at]=t.base+steps[c]
      }
    }
    return {cells:all,heights,width,height,left:u0*tileSpan,near:v0*tileSpan,base}
  }
  // Ground between two heights, for something to stand on.
  floor(x:number,z:number,low:number,high:number){
    const y=this.height(x,z)
    return y!==undefined && y>=low && y<=high?y:undefined
  }
  // Clear distance in a direction, at a height.
  free(p:Point,x:number,z:number,range:number){
    for(let d=pitch/2;d<range;d+=pitch/2){
      const y=this.height(p.x+d*x,p.z+d*z)
      if(y!==undefined && y>p.y)return d
    }
    return range
  }
  // How well this lies on a phone's own scan if the frame between them were
  // that one: the share of cells that both know and agree on, minus those that
  // contradict each other. Bare floor agrees with any floor and says little.
  // Gives a function, since many frames get tried with the same points.
  fitter(own:Float32Array){
    const {cells:map,heights,width,height,left,near}=this.flat(),k=heap(),n=own.length/4
    const M=k.space('map',map.length),H=k.space('heights',4*map.length),P=k.space('outline',4*own.length),O=k.space('fit',12)
    new Uint8Array(k.buffer,M,map.length).set(map)
    new Float32Array(k.buffer,H,map.length).set(heights)
    new Float32Array(k.buffer,P,own.length).set(own)
    const out=new Float32Array(k.buffer,O,3)
    return ({x,y,z,yaw}:Frame)=>{
      k.kernels.chart_fit(M,H,width,height,left,near,pitch,P,n,x,y,z,Math.cos(yaw),Math.sin(yaw),O)
      return {score:out[0],relief:out[1],raised:out[2]}
    }
  }
}
// Points of one's own scan to compare: x, y, z and how high above the floor.
export function outline(map:Ground,center:Point,floor:number,r=2.4){
  const out:number[]=[]
  let n=0
  for(let x=-r;x<=r;x+=.1)for(let z=-r;z<=r;z+=.1){
    if(x*x+z*z>r*r)continue
    const c=map.own(center.x+x,center.z+z)
    if(!c)continue
    let y=-Infinity
    for(const h of [c[0],c[1]])if(h-floor>-.25 && h-floor<1.6)y=Math.max(y,h)
    // By the same rule as in a tile, or edges would look wider here.
    if(upright(map,center.x+x,center.z+z,c,floor))y=floor+2
    const raised=y-floor>.1
    // Floor is plenty and says little. A third of it will do.
    if(y>-Infinity && (raised || !(n++%3)))out.push(center.x+x,y,center.z+z,raised?y-floor:0)
  }
  return new Float32Array(out)
}
// The frame close to this one that fits best, if it does so clearly.
export function realign(chart:Chart,own:Float32Array,center:Point,frame:Frame,reach=.4,twist=.21){
  // Turn about the player, not about a far away origin.
  const at=project(frame,center),make=(yaw:number,x:number,z:number):Frame=>{
    const c=Math.cos(yaw),s=Math.sin(yaw)
    return {yaw,x:at.x+x-c*center.x-s*center.z,y:frame.y,z:at.z+z+s*center.x-c*center.z}
  }
  // A place where they hardly overlap is easy to agree on. What both know of
  // the furniture counts as well.
  let n=0
  for(let i=3;i<own.length;i+=4)if(own[i])n++
  const fit=chart.fitter(own),rate=(f:Frame)=>{const {score,relief,raised}=fit(f);return {score:score*(.4+.6*raised/Math.max(1,n)),plain:score,relief}}
  const first=rate(frame)
  if(first.relief<25)return {score:first.plain,relief:first.relief}
  let best={f:frame,score:first.score,a:0,x:0,z:0}
  const look=(a:number,x:number,z:number)=>{
    const f=make(frame.yaw+a,x,z),{score,relief}=rate(f)
    const n=score-.03*(Math.hypot(x,z)/reach+Math.abs(a)/twist)
    if(relief>.6*first.relief && n>best.score+.004)best={f,score:n,a,x,z}
  }
  for(let a=-3;a<=3;a++)for(let u=-4;u<=4;u++)for(let v=-4;v<=4;v++)look(a*twist/3,u*reach/4,v*reach/4)
  for(let k=0,d=reach/8,e=twist/6;k<4;k++,d/=1.8,e/=1.8)for(let again=0;again<4;again++){
    const from=best
    for(const [a,x,z] of [[e,0,0],[-e,0,0],[0,d,0],[0,-d,0],[0,0,d],[0,0,-d],[e,d,0],[e,-d,0],[-e,d,0],[-e,-d,0],[e,0,d],[e,0,-d],[-e,0,d],[-e,0,-d]])look(from.a+a,from.x+x,from.z+z)
    if(best===from)break
  }
  return {score:first.plain,relief:first.relief,frame:best.f===frame?undefined:best.f,gain:best.f===frame?0:rate(best.f).plain-first.plain,shift:Math.hypot(best.x,best.z),turn:Math.abs(best.a)}
}
// How much more likely each pair of heights is where two scans lie on top of
// each other than anywhere else, as natural logarithms times ten: one row per
// height in one's own scan, one column per height in the map, both from the
// second step on. Learned from simulated rooms and phones by
// tests/evidence.mjs. Something as high as itself is good evidence, floor on
// floor hardly any, and a wall in the middle of the floor speaks against it.
export const evidence=Int8Array.from(`
 10   6   2  -7   3  10  14  -2  -4 -15  -6 -15 -15 -13  -8
 14  10   7  -7   6  10   9   2 -13 -15 -15 -13 -15 -15  -9
  4   4   7  -1   7   7   7  -6 -15 -15 -15 -15 -15 -15  -7
-10 -10  -4   7  -2  -4  -5 -12 -15 -15 -15 -15 -15 -15 -10
 -1   3   5  -2   7   7   7  -6 -15 -15 -15 -15 -15 -15 -15
  2   7   5  -5   7  12  11  -2 -15 -15 -15 -15 -15 -15 -15
 -1   9   4  -6   7  13  15  15  -5 -15 -15 -15 -15 -15 -15
  3  -4  -6  -9  -6   0  15  15  15   0 -14 -15 -14 -15  -2
-15 -15 -15 -15 -15 -15 -15  15  15  14 -15 -15 -15 -15 -15
-11 -15 -15 -15 -15 -15 -15  -4  15  15   9 -15 -15 -15 -15
-13 -15 -15 -15 -15 -15 -15 -15 -15   8  15   2 -15 -15 -15
-15 -15 -15 -15 -15 -15 -15 -15 -15 -15  -2  15  -2 -15 -15
-15 -15 -15 -15 -15 -15 -15 -15 -15 -15 -15  -2  15 -15 -12
-15 -15 -15 -15 -15 -15 -15 -13 -15 -15 -15 -15 -14  15  -7
 -2  -3  -2  -6  -7 -15 -12  -1 -15 -15 -15 -15 -11 -14  15`.trim().split(/\s+/),Number)
export type Place={
  frame:Frame
  // By how much it beats any other place, and the one asked about.
  gap:number,lead:number
}
// Where this phone stands on the map, without any idea where to begin or to
// check the place it has. All around and everywhere on the map, by adding up
// the evidence of all heights. Rooms can look alike from two sides, so the
// result comes with how clear it is.
export function locate(chart:Chart,own:Float32Array,center:Point,y:number,current?:Frame):Place|undefined{
  const {cells:map,width,height,left,near,base}=chart.flat(),n=own.length/4
  if(!width)return
  // Points around the player, in cells.
  const us=new Float32Array(n),vs=new Float32Array(n),levels=new Uint8Array(n)
  let raised=0
  for(let i=0;i<n;i++){
    us[i]=(own[4*i]-center.x)/pitch;vs[i]=(own[4*i+2]-center.z)/pitch
    levels[i]=level(own[4*i+1]+y-base)
    raised+=Number(own[4*i+3]>0)
  }
  if(raised<20)return
  const k=heap(),keep=40,given=Number(!!current),turns=36
  const M=k.space('map',map.length),U=k.space('u',4*n),V=k.space('v',4*n),L=k.space('levels',n),E=k.space('evidence',256)
  const S=k.space('scratch',9*n+64),O=k.space('found',16*(keep+1))
  new Uint8Array(k.buffer,M,map.length).set(map)
  new Float32Array(k.buffer,U,n).set(us)
  new Float32Array(k.buffer,V,n).set(vs)
  new Uint8Array(k.buffer,L,n).set(levels)
  // Rows and columns from 0, which is where nobody has seen anything.
  const table=new Int8Array(k.buffer,E,256).fill(0)
  for(let i=0;i<evidence.length;i++)table[(Math.floor(i/15)+1)*16+i%15+1]=evidence[i]
  if(current){const p=project(current,center);new Float32Array(k.buffer,O,4).set([current.yaw,(p.x-left)/pitch,(p.z-near)/pitch,0])}
  // Nobody stands far from where the others have looked.
  const step=Math.max(1,Math.floor(n/110)),stride=Math.max(2,Math.max(width,height)/40)
  const count=k.kernels.chart_search(M,width,height,U,V,L,n,E,turns,stride,step,keep,given,S,O)
  const found=new Float32Array(k.buffer,O,4*count),spot=(i:number)=>({yaw:found[4*i],u:found[4*i+1],v:found[4*i+2],sum:found[4*i+3]/10})
  const fine=Array.from({length:count-given},(_,i)=>spot(i+given)).sort((p,q)=>q.sum-p.sum),top=fine[0]
  const other=fine.find(o=>Math.hypot(o.u-top.u,o.v-top.v)*pitch>.3 || Math.abs(Math.sin((o.yaw-top.yaw)/2))>.12)
  const lead=current?top.sum-spot(0).sum:Infinity
  const {yaw}=top,c=Math.cos(yaw),s=Math.sin(yaw),x=left+top.u*pitch,z=near+top.v*pitch
  return {frame:{yaw:Math.atan2(s,c),x:x-c*center.x-s*center.z,y,z:z+s*center.x-c*center.z},gap:other?top.sum-other.sum:Infinity,lead}
}
