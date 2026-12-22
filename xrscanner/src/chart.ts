import {Ground} from './ground.ts'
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
const level=(y:number)=>{
  let best=1
  for(let k=2;k<=tall;k++)if(Math.abs(steps[k]-y)<Math.abs(steps[best]-y))best=k
  return best
}
const key=(u:number,v:number)=>(u+512)*1024+v+512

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
      const p=frame?project(frame,{x:x+a,y:base,z:z+b}):{x:x+a,y:base,z:z+b},c=map.column(p.x,p.z)
      if(!c)continue
      const [low,high,foot,top]=c
      // The highest of what is there, but no ceiling.
      let y=-Infinity
      for(const h of [low,high])if(h-p.y>-.25 && h-p.y<1.6)y=Math.max(y,h-p.y)
      if(y>-Infinity)seen.push(y)
      if(top-foot>.25 && foot-p.y<.35 && top-p.y>1.1)wall++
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
  fill(data:Uint8Array,u:number,v:number,base:number){
    for(let i=0;i<cells;i++)if(!data[i]){
      const y=this.height((u*side+i%side+.5)*pitch,(v*side+Math.floor(i/side)+.5)*pitch)
      if(y!==undefined)data[i]=y===Infinity?tall:level(y-base)
    }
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
  fit(own:Float32Array,frame:Frame){
    let sum=0,weight=0,relief=0,raisedKnown=0
    for(let i=0;i<own.length;i+=4){
      const p=project(frame,{x:own[i],y:own[i+1],z:own[i+2]}),q=this.cell(p.x,p.z)
      if(!q)continue
      const raised=own[i+3],w=raised || q.c>7?1:.12
      weight+=w
      if(w===1)relief++
      if(raised)raisedKnown++
      const wall=q.c===tall,off=wall?raised>1?0:1:Math.abs(q.y-p.y)/(.06+.35*Math.max(0,raised))
      sum+=w*(1-2*Math.min(1,off))
    }
    return {score:weight?sum/weight:-1,relief,raised:raisedKnown}
  }
}
// Points of one's own scan to compare: x, y, z and how high above the floor.
export function outline(map:Ground,center:Point,floor:number,r=2.4){
  const out:number[]=[]
  let n=0
  for(let x=-r;x<=r;x+=.1)for(let z=-r;z<=r;z+=.1){
    if(x*x+z*z>r*r)continue
    const c=map.column(center.x+x,center.z+z)
    if(!c)continue
    let y=-Infinity
    for(const h of [c[0],c[1]])if(h-floor>-.25 && h-floor<1.6)y=Math.max(y,h)
    // By the same rule as in a tile, or edges would look wider here.
    if(c[3]-c[2]>.25 && c[2]-floor<.35 && c[3]-floor>1.1)y=Math.min(floor+2,c[3])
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
  const rate=(f:Frame)=>{const {score,relief,raised}=chart.fit(own,f);return {score:score*(.4+.6*raised/Math.max(1,n)),plain:score,relief}}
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
// The same without any idea where to begin, for a phone that just joined and
// finds no corners to go by. All around and a good way in each direction, by
// what stands on the floor. Rooms can look alike from two sides, so the best
// place has to be clearly better than any other.
export function locate(chart:Chart,own:Float32Array,center:Point,middle:Point,y:number):Frame|undefined{
  const all:number[]=[]
  for(let i=0;i<own.length;i+=4)if(own[i+3])all.push(i)
  if(all.length<45)return
  const floor:number[]=[]
  for(let i=0;i<own.length;i+=4)if(!own[i+3])floor.push(i)
  // Where there is nothing counts as well, further on.
  const pick=(n:number,flat:number)=>{
    const out:number[]=[]
    for(const [list,m] of [[all,n],[floor,Math.min(flat,floor.length)]] as const)
      for(let k=0;k<m;k++){const i=list[Math.floor(k*list.length/m)];out.push(own[i],own[i+1],own[i+2],own[i+3])}
    return new Float32Array(out)
  }
  const few=pick(Math.min(60,all.length),30),most=pick(Math.min(220,all.length),260),found:{f:Frame,score:number}[]=[]
  const make=(yaw:number,x:number,z:number):Frame=>{const c=Math.cos(yaw),s=Math.sin(yaw);return {yaw,x:x-c*center.x-s*center.z,y,z:z+s*center.x-c*center.z}}
  // Whatever the other phone hasn't seen neither helps nor hurts, but it has
  // to know most of it.
  const n1=Math.min(60,all.length),n2=Math.min(220,all.length)
  const rate=(list:Float32Array,f:Frame)=>{const {score,raised}=chart.fit(list,f);const n=list===few?n1:n2;return raised<.5*n?-1:score*(.5+.5*raised/n)}
  for(let a=0;a<36;a++)for(let x=-2.4;x<=2.41;x+=.2)for(let z=-2.4;z<=2.41;z+=.2){
    const f=make(a*Math.PI/18,middle.x+x,middle.z+z),score=rate(few,f)
    if(score<.05 || found.length>=24 && score<=found.at(-1)!.score)continue
    found.push({f,score})
    found.sort((p,q)=>q.score-p.score)
    if(found.length>24)found.pop()
  }
  const fine=found.map(({f})=>{
    const at=project(f,center)
    let best={f,score:rate(most,f)}
    for(let d=.1,e=.09,k=0;k<4;k++,d/=1.8,e/=1.8)for(let again=0;again<3;again++){
      const from=best,p=project(from.f,center)
      for(const [a,x,z] of [[e,0,0],[-e,0,0],[0,d,0],[0,-d,0],[0,0,d],[0,0,-d],[e,d,0],[-e,d,0],[e,-d,0],[-e,-d,0],[e,0,d],[-e,0,d],[e,0,-d],[-e,0,-d]]){
        const g=make(from.f.yaw+a,p.x+x,p.z+z),score=rate(most,g)
        if(score>best.score)best={f:g,score}
      }
      if(best===from)break
    }
    return {...best,at}
  }).sort((p,q)=>q.score-p.score)
  const top=fine[0],alike=(a:Frame,b:Frame)=>{
    const p=project(a,center),q=project(b,center)
    return Math.hypot(p.x-q.x,p.z-q.z)<.3 && Math.abs(Math.sin((a.yaw-b.yaw)/2))<.12
  }
  if(!top || top.score<.42 || fine.some(o=>!alike(o.f,top.f) && o.score>top.score-.07))return
  return top.f
}
