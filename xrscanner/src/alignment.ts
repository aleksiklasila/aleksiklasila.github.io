import {Ground} from './ground.ts'

// Metric, gravity-aligned XR frames. A transform maps guest coordinates into
// host space. Three.js positive yaw rotates +Z towards +X.
export type Point={x:number,y:number,z:number}
export type Frame=Point & {yaw:number}
export const identity:Frame={x:0,y:0,z:0,yaw:0}
export function project(f:Frame,p:Point){
  const c=Math.cos(f.yaw),s=Math.sin(f.yaw)
  return {x:f.x+c*p.x+s*p.z,y:f.y+p.y,z:f.z-s*p.x+c*p.z}
}
export function inverse(f:Frame){
  const yaw=-f.yaw
  return {...project({...identity,yaw},{x:-f.x,y:-f.y,z:-f.z}),yaw}
}
export const scaled=(f:Frame,k:number):Frame=>({x:f.x*k,y:f.y*k,z:f.z*k,yaw:f.yaw})
export function angle(a:number){return Math.atan2(Math.sin(a),Math.cos(a))}

export function fit(a:Point[],b:Point[]):Frame{
  let x=0,y=0,z=0,u=0,v=0,w=0
  const n=a.length
  for(let i=0;i<n;i++){
    x+=a[i].x/n;y+=a[i].y/n;z+=a[i].z/n
    u+=b[i].x/n;v+=b[i].y/n;w+=b[i].z/n
  }
  let dot=0,cross=0
  for(let i=0;i<n;i++){
    dot+=(a[i].x-x)*(b[i].x-u)+(a[i].z-z)*(b[i].z-w)
    cross+=(a[i].z-z)*(b[i].x-u)-(a[i].x-x)*(b[i].z-w)
  }
  const yaw=Math.atan2(cross,dot),c=Math.cos(yaw),s=Math.sin(yaw)
  return {yaw,x:u-c*x-s*z,y:v-y,z:w+s*x-c*z}
}
export function baseline([a,b]:Point[]){return Math.hypot(a.x-b.x,a.z-b.z)}
export function manual(a:Point[],b:Point[]){
  if(a.length!==2 || b.length!==2 || Math.min(baseline(a),baseline(b))<.6 ||
    Math.abs(baseline(a)-baseline(b))>.1 || Math.abs(a[0].y-a[1].y-b[0].y+b[1].y)>.1)return
  return fit(a,b)
}

export function agrees(a:Frame,b:Frame,center:Point){
  const p=project(a,center),q=project(b,center)
  return Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<.15 && Math.abs(angle(a.yaw-b.yaw))<.13
}

// One bad fit must never teleport a player. Keep the last coordinate frame
// through map eviction and require repeated evidence before a large rebase.
export class Alignment {
  frame?:Frame
  private pending?:Frame
  private count=0
  private last=-Infinity
  confirmed=-Infinity
  // Found by the rough map of the room alone, good to about its cells.
  rough=false
  // What someone else worked out. Good enough to go on with until the corners
  // say more.
  adopt(frame:Frame,now:number){
    this.frame=frame
    this.rough=true
    this.confirm(now)
  }
  // Another estimate of about the same place. Each comes from a bit more of
  // the room, so their average is better than the last one.
  blend(next:Frame,center:Point,share:number,now:number){
    const old=this.frame!,yaw=old.yaw+share*angle(next.yaw-old.yaw)
    const p=project(old,center),q=project(next,center),r=project({...identity,yaw},center)
    this.frame={yaw,x:p.x+share*(q.x-p.x)-r.x,y:p.y+share*(q.y-p.y)-r.y,z:p.z+share*(q.z-p.z)-r.z}
    this.confirm(now)
  }
  // The same place in larger or smaller coordinates.
  scale(k:number){
    if(this.frame)this.frame=scaled(this.frame,k)
    this.pending=undefined
    this.count=0
  }
  // Both know the floor well, so its height doesn't depend on the rest.
  settle(y:number){
    if(this.frame && Math.abs(this.frame.y-y)>.004)this.frame={...this.frame,y}
  }
  // It still fits.
  confirm(now:number){
    this.confirmed=now
    this.pending=undefined
    this.count=0
  }
  observe(next:Frame|undefined,center:Point,now:number,rough=false){
    const old=this.frame
    if(next && !Object.values(next).every(Number.isFinite))next=undefined
    if(now-this.last>6500 || !next){
      this.pending=undefined
      this.count=0
    }
    this.last=now
    if(!next)return
    // Corners are far more exact than that.
    if(old && this.rough && agrees(old,next,center)){
      this.frame=next
      this.rough=rough
    }else if(old && agrees(old,next,center)){
      this.blend(next,center,.2,now)
    }else{
      if(!this.pending || !agrees(this.pending,next,center))this.count=0
      this.pending=next
      if(++this.count<(old && !this.rough?3:2))return
      this.frame=next
      this.rough=rough
    }
    this.confirmed=now
    this.pending=undefined
    this.count=0
  }
}

export const maxFeatures=48
// Sample vertical relief only. Flat floor coverage and arbitrary scan edges
// cannot constrain yaw. Reduce small columns to one upper edge each.
export function features(patches:Iterable<{positions:Float32Array}>|Ground,center:Point){
  const bins=new Map<number,Point & {low:number,n:number}>()
  function add(u:number,low:number,high:number,v:number,weight=1){
    const key=Math.floor(u/.13)*10000+Math.floor(v/.13)
    let bin=bins.get(key)
    if(!bin)bins.set(key,bin={x:0,y:high,z:0,low,n:0})
    bin.low=Math.min(bin.low,low)
    bin.y=Math.max(bin.y,high)
    bin.x+=u*weight;bin.z+=v*weight;bin.n+=weight
  }
  if(patches instanceof Ground){
    patches.visit(center,4,undefined,(x,lo,hi,z)=>{
      if((x-center.x)**2+(z-center.z)**2<=16)add(x,lo,hi,z,3)
    })
  }else for(const {positions:p} of patches){
    if(!p.length || (p[0]-center.x)**2+(p[2]-center.z)**2>16)continue
    for(let i=0;i<p.length;i+=9){
      const x=p[i],y=p[i+1],z=p[i+2]
      const ax=p[i+3]-x,ay=p[i+4]-y,az=p[i+5]-z
      const bx=p[i+6]-x,by=p[i+7]-y,bz=p[i+8]-z
      if((ax*bz-az*bx)**2> .55*((ay*bz-az*by)**2+(ax*by-ay*bx)**2))continue
      const u=x+(ax+bx)/3,v=z+(az+bz)/3
      add(u,Math.min(y,y+ay,y+by),Math.max(y,y+ay,y+by),v)
    }
  }
  const points:Point[]=[]
  for(const b of bins.values())if(b.n>=3 && b.y-b.low>.085)
    points.push({x:b.x/b.n,y:b.y,z:b.z/b.n})
  const distance=(p:Point)=>(p.x-center.x)**2+(p.z-center.z)**2
  points.sort((a,b)=>distance(a)-distance(b))
  const result:Point[]=[]
  for(const p of points){
    if(result.every(q=>(q.x-p.x)**2+(q.z-p.z)**2>.14**2))result.push(p)
    if(result.length===maxFeatures)break
  }
  return result
}
