import {Matrix4,Vector3} from 'three'
import {alike,heap} from './alike.ts'
import {View,type Frame as Shot} from './frame.ts'
import {angle,project,type Frame,type Point} from './alignment.ts'
import {coords,grain} from './poses.ts'

// What a spot in the room looks like, in 128 bits, and where it is. Heights
// alone say little in a cluttered room, where every side of the clutter looks
// different to the depth sensor. Pictures of the same book spines or the same
// chair leg agree far better.
//
// Phones know which way is down and how far away things are. So each spot is
// cut out upright and at its true size, and the bits need no guess about
// turn or zoom, unlike in ORB (Rublee et al. 2011). They compare pairs of
// small patches as BRIEF does (Calonder et al. 2010).
export type Mark={x:number,y:number,z:number,
  // How sure its place is: the inverse of its covariance, xx yy zz xy xz yz.
  // A picture tells the direction exactly, but how far away something is comes
  // from the depth map, which is off by several percent. So the error is long
  // along the line of sight and thin across it, and a few looks from
  // different places pin a spot down.
  sure:Float64Array,
  code:Uint32Array,
  // In how many pictures.
  hits:number,
  at:number}
const size=.25 // what it looks at, in metres
const words=4
// The error of one look, as a share of the distance: across the line of sight
// (a pixel and the pose) and along it.
const across=.008,along=.07
function certainty(d:number,u:Vector3){
  const a=1/(across*d+.008)**2,b=1/(along*d)**2-a
  return Float64Array.of(a+b*u.x*u.x,a+b*u.y*u.y,a+b*u.z*u.z,b*u.x*u.y,b*u.x*u.z,b*u.y*u.z)
}
// The inverse of a symmetric matrix in that order.
function invert(m:ArrayLike<number>,out=new Float64Array(6)){
  const [a,b,c,d,e,f]=[m[0],m[1],m[2],m[3],m[4],m[5]],A=b*c-f*f,D=e*f-d*c,E=d*f-b*e,k=1/(a*A+d*D+e*E)
  out[0]=A*k;out[1]=(a*c-e*e)*k;out[2]=(a*b-d*d)*k;out[3]=D*k;out[4]=E*k;out[5]=(d*e-a*f)*k
  return out
}
// Pairs of spots around the middle, denser there, the same on every phone.
const pattern=(()=>{
  let s=20261223
  const rnd=()=>(s=Math.imul(s,48271)%2147483647,((s+2147483647)%2147483647)/2147483647)
  const one=()=>Math.max(-.46,Math.min(.46,.2*Math.sqrt(-2*Math.log(rnd()+1e-9))*Math.cos(2*Math.PI*rnd())))
  return Float32Array.from({length:words*32*4},one)
})()
const v=new Vector3(),ray=new Vector3(),down=new Vector3(),back=new Matrix4()

// Corners of a picture that was taken together with this depth map.
export function look(rgba:Uint8Array,w:number,h:number,f:Shot,now:number,most=320):Mark[]{
  const k=heap(),cell=10,all=Math.floor((w-8)/cell)*Math.floor((h-8)/cell)
  const R=k.space('rgba',4*w*h),G=k.space('gray',w*h),S=k.space('sums',4*(w+1)*(h+1)),T=k.space('scores',28*w+64),C=k.space('corners',8*all),Q=k.space('pattern',4*pattern.length),D=k.space('code',4*words)
  new Uint8Array(k.buffer,R,4*w*h).set(rgba)
  new Float32Array(k.buffer,Q,pattern.length).set(pattern)
  k.kernels.look_gray(R,w*h,G)
  k.kernels.look_sums(G,w,h,S)
  // The best of each small square, so that they are spread out.
  const n=k.kernels.look_corners(G,w,h,cell,T,C),at=new Uint32Array(k.buffer,C,2*n),score=new Float32Array(k.buffer,C,2*n)
  const spots=Array.from({length:n},(_,i)=>({x:at[2*i]%w,y:Math.floor(at[2*i]/w),score:score[2*i+1]})).sort((a,b)=>b.score-a.score)
  const view=new View(f),out:Mark[]=[],P=f.projection,U=f.uv,{depth,width,height}=f
  back.copy(view.toWorld).invert()
  down.set(0,-1,0).transformDirection(back)
  for(const {x,y} of spots){
    if(out.length>=most)break
    const s=(x+.5)/w,t=(y+.5)/h,a=Math.floor((U[0]*s+U[4]*t+U[12])*width),b=Math.floor((U[1]*s+U[5]*t+U[13])*height)
    if(a<1 || b<1 || a>=width-1 || b>=height-1)continue
    const d=depth[b*width+a]
    if(!(d>.3 && d<4.5))continue
    // At the edge of something it could belong to either side.
    let lo=d,hi=d
    for(const o of [-1,1,-width,width]){const q=depth[b*width+a+o];if(q>0){lo=Math.min(lo,q);hi=Math.max(hi,q)}}
    if(hi-lo>.12*d)continue
    // In the coordinates of the camera, and where straight down points there.
    const cx=((2*s-1)+P[8])*d/P[0],cy=((1-2*t)+P[9])*d/P[5],cz=-d
    const qx=cx+.05*down.x,qy=cy+.05*down.y,qz=cz+.05*down.z
    let ux=((P[0]*qx+P[8]*qz)/-qz+1)/2*w-x-.5,uy=(1-(P[5]*qy+P[9]*qz)/-qz)/2*h-y-.5
    const n=Math.hypot(ux,uy),wide=size*P[0]*w/2/d
    // Seen from straight above there is no down.
    if(n<.15*wide*.05/size || wide<10)continue
    ux*=wide/n;uy*=wide/n
    // All of it has to be in the picture, and something there to see.
    if(!k.kernels.look_code(S,w,h,Q,x,y,ux,uy,.04*wide,D))continue
    const code=new Uint32Array(k.buffer,D,words).slice()
    v.set(cx,cy,cz).applyMatrix4(view.toWorld)
    const l=ray.subVectors(v,view.origin).length()
    out.push({x:v.x,y:v.y,z:v.z,sure:certainty(l,ray.divideScalar(l)),code,hits:1,at:now})
  }
  return out
}
function bits(n:number){
  n-=n>>>1&0x55555555
  n=(n&0x33333333)+(n>>>2&0x33333333)
  return Math.imul(n+(n>>>4)&0xf0f0f0f,0x1010101)>>>24
}
export function differ(a:Uint32Array,b:Uint32Array,most=128){
  let n=0
  for(let i=0;i<words && n<most;i++)n+=bits(a[i]^b[i])
  return n
}
// The same spot in two pictures differs in fewer bits than this, two spots
// picked at random hardly ever do: they differ in 64 give or take 6.
const same=22

// The spots a phone knows by sight.
export class Landmarks{
  list:Mark[]=[]
  private cells=new Map<number,Mark[]>()
  private most:number
  constructor(most=2500){this.most=most}
  private key(x:number,y:number,z:number){return (Math.floor(x/.15)*73856093^Math.floor(y/.15)*19349663^Math.floor(z/.15)*83492791)|0}
  private near(p:Point){
    const out:Mark[]=[]
    for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(let k=-1;k<2;k++){const l=this.cells.get(this.key(p.x+.15*i,p.y+.15*j,p.z+.15*k));if(l)out.push(...l)}
    return out
  }
  // Only what was seen since then.
  since(at:number){
    if(!this.list.some(m=>m.at<at))return
    const rest=this.list.filter(m=>m.at>=at)
    this.list=[];this.cells.clear()
    for(const m of rest)this.put(m)
  }
  add(marks:Mark[]){
    for(const m of marks){
      let best:Mark|undefined,least=same
      for(const o of this.near(m)){
        if(Math.hypot(o.x-m.x,o.y-m.y,o.z-m.z)>.15)continue
        const d=differ(o.code,m.code,least)
        if(d<least){least=d;best=o}
      }
      if(!best){this.put(m);continue}
      // Both together, each counting where it is sure. Whatever is wrong with
      // the tracking doesn't average out, so there is an end to it.
      const a=best.sure,b=m.sure,dx=m.x-best.x,dy=m.y-best.y,dz=m.z-best.z
      const gx=b[0]*dx+b[3]*dy+b[4]*dz,gy=b[3]*dx+b[1]*dy+b[5]*dz,gz=b[4]*dx+b[5]*dy+b[2]*dz
      for(let i=0;i<6;i++)a[i]+=b[i]
      const c=invert(a)
      this.take(best)
      best.x+=c[0]*gx+c[3]*gy+c[4]*gz;best.y+=c[3]*gx+c[1]*gy+c[5]*gz;best.z+=c[4]*gx+c[5]*gy+c[2]*gz
      const most=Math.max(a[0],a[1],a[2])
      if(most>1e4)for(let i=0;i<6;i++)a[i]*=1e4/most
      best.hits+=m.hits;best.at=m.at
      this.put(best,false)
    }
    // Those seen only once go first, the oldest of them.
    if(this.list.length>this.most){
      this.list.sort((a,b)=>Math.min(3,b.hits)-Math.min(3,a.hits) || b.at-a.at)
      for(const o of this.list.splice(Math.floor(.9*this.most)))this.take(o)
    }
  }
  private put(m:Mark,fresh=true){
    const k=this.key(m.x,m.y,m.z),l=this.cells.get(k)
    if(l)l.push(m);else this.cells.set(k,[m])
    if(fresh)this.list.push(m)
  }
  private take(m:Mark){
    const k=this.key(m.x,m.y,m.z),l=this.cells.get(k)
    if(!l)return
    const i=l.indexOf(m)
    if(i>=0)l.splice(i,1)
    if(!l.length)this.cells.delete(k)
  }
}
// For the way to the other phones, 22 bytes each, after the spot they were
// seen from. How sure their places are follows from that.
export const markWords=3+2*words
export function pack(marks:Mark[]){
  const out=new Int16Array(marks.length*markWords)
  marks.forEach((m,i)=>{
    out.set(coords(m),i*markWords)
    out.set(new Int16Array(m.code.buffer,m.code.byteOffset,2*words),i*markWords+3)
  })
  return out
}
export function unpack(d:Int16Array,eye:Point,at:number){
  const out:Mark[]=[]
  for(let i=0;i+markWords<=d.length;i+=markWords){
    const x=d[i]*grain,y=d[i+1]*grain,z=d[i+2]*grain,l=ray.set(x-eye.x,y-eye.y,z-eye.z).length()
    if(!(l>.2 && l<8))continue
    out.push({x,y,z,sure:certainty(l,ray.divideScalar(l)),code:new Uint32Array(Int16Array.from(d.subarray(i+3,i+markWords)).buffer),hits:1,at})
  }
  return out
}
// The same certainty in coordinates that are turned against these.
function turned(m:ArrayLike<number>,yaw:number,out=new Float64Array(6)){
  const c=Math.cos(yaw),s=Math.sin(yaw),[a,b,d,xy,xz,yz]=[m[0],m[1],m[2],m[3],m[4],m[5]]
  out[0]=c*c*a+2*c*s*xz+s*s*d;out[1]=b;out[2]=s*s*a-2*c*s*xz+c*c*d
  out[3]=c*xy+s*yz;out[4]=(c*c-s*s)*xz+c*s*(d-a);out[5]=c*yz-s*xy
  return out
}
function solve(H:Float64Array,g:Float64Array){
  for(let i=0;i<4;i++){
    if(!(H[5*i]>1e-9))return
    for(let k=i+1;k<4;k++){
      const m=H[4*k+i]/H[5*i]
      for(let j=i;j<4;j++)H[4*k+j]-=m*H[4*i+j]
      g[k]-=m*g[i]
    }
  }
  for(let i=3;i>=0;i--){for(let j=i+1;j<4;j++)g[i]-=H[4*i+j]*g[j];g[i]/=H[5*i]}
  return g
}
export type Match={frame:Frame,
  // How many different spots agree on it, and on the best place elsewhere.
  count:number,other:number}
// How far a place stands out, 0 if that isn't enough to believe it. How many
// spots agree on a wrong one by chance varies by about the square root of
// that. In two real places 52 of 54 right answers got past this and none of 83
// wrong ones.
export const clarity=(m:Match)=>m.count-m.other>4 && standsOut(m)>=2.5?standsOut(m):0
const standsOut=({count,other}:Match)=>(count-other)/Math.sqrt(Math.max(4,other))
// Good enough to stand there for now, but not to rely on: 45 right and 4 wrong
// with a few pictures.
export const likely=(m:Match)=>m.count-m.other>3?standsOut(m):0
// How the marks of one phone lie on those of another: the turn and the shift
// from mine to theirs that most pairs agree on (RANSAC, Fischler and Bolles
// 1981). Pairs are each other's best.
export function place(mine:Mark[],theirs:Mark[],center:Point,tries=12000,random=Math.random):Match|undefined{
  const {to,first,from}=alike(mine,theirs)
  const pairs:{a:Mark,b:Mark,d:number,t:number,k:number,A:Float64Array,B:Float64Array}[]=[]
  for(let i=0;i<mine.length;i++){
    const b=theirs[to[i]],a=mine[i]
    if(!b || from[to[i]]!==i)continue
    // Spots next to each other are one piece of evidence.
    const A=invert(a.sure),B=invert(b.sure)
    pairs.push({a,b,A,B,d:first[i],t:Math.max(A[0]+A[2],B[0]+B[2]),k:Math.floor(a.x/.08)*73856093^Math.floor(a.y/.08)*19349663^Math.floor(a.z/.08)*83492791})
  }
  const n=pairs.length
  if(n<8)return
  // The most alike first. Those are more often right, so guesses start there.
  pairs.sort((p,q)=>p.d-q.d)
  const spots=new Set<number>()
  // How far apart the two are, measured by how sure both places are. On top
  // comes what tracking and tiny differences in what is seen do.
  const C=new Float64Array(6),W=new Float64Array(6),slack=.0004
  const off=(p:typeof pairs[number],x:number,y:number,z:number,yaw:number)=>{
    turned(p.A,yaw,C)
    const {B}=p
    for(let i=0;i<6;i++)C[i]+=B[i]+(i<3?slack:0)
    invert(C,W)
    return W[0]*x*x+W[1]*y*y+W[2]*z*z+2*(W[3]*x*y+W[4]*x*z+W[5]*y*z)
  }
  const agree=({yaw,x,y,z}:Frame,list?:typeof pairs)=>{
    const c=Math.cos(yaw),s=Math.sin(yaw)
    spots.clear()
    for(const p of pairs){
      const {a,b}=p,u=x+c*a.x+s*a.z-b.x,v=y+a.y-b.y,w=z-s*a.x+c*a.z-b.z
      if(u*u+v*v+w*w<.09 && off(p,u,v,w,yaw)<5){spots.add(p.k);list?.push(p)}
    }
    return spots.size
  }
  const make=(yaw:number,a:Point,b:Point):Frame=>{const c=Math.cos(yaw),s=Math.sin(yaw);return {yaw,x:b.x-c*a.x-s*a.z,y:b.y-a.y,z:b.z+s*a.x-c*a.z}}
  const top:{frame:Frame,count:number}[]=[],pool=Math.max(8,Math.ceil(n/2))
  const near=(f:Frame,g:Frame)=>{const p=project(f,center),q=project(g,center);return Math.hypot(p.x-q.x,p.z-q.z)<.6 && Math.abs(angle(f.yaw-g.yaw))<.45}
  // The more pairs agree, the sooner two right ones come up. So many tries
  // that it would have happened forty times over, and enough for the runner-up.
  for(let i=0;i<tries;i++){
    const p=pairs[Math.floor(random()*pool)],q=pairs[Math.floor(random()*pool)],{a,b}=p,e=q.a,g=q.b
    const x=e.x-a.x,z=e.z-a.z,u=g.x-b.x,w=g.z-b.z,l=Math.hypot(x,z),m=Math.hypot(u,w),give=Math.min(.5,1.5*(Math.sqrt(p.t)+Math.sqrt(q.t)))
    if(l<.25 || Math.abs(l-m)>give || Math.abs(e.y-a.y-g.y+b.y)>give)continue
    const frame=make(Math.atan2(z*u-x*w,x*u+z*w),{x:(a.x+e.x)/2,y:(a.y+e.y)/2,z:(a.z+e.z)/2},{x:(b.x+g.x)/2,y:(b.y+g.y)/2,z:(b.z+g.z)/2})
    const count=agree(frame)
    if(count<4 || top.length>=6 && count<=top[top.length-1].count)continue
    const same=top.findIndex(o=>near(o.frame,frame))
    if(same>=0){if(top[same].count>=count)continue;top.splice(same,1)}
    top.push({frame,count})
    top.sort((a,b)=>b.count-a.count)
    tries=Math.min(tries,Math.max(5000,40*(n/top[0].count)**2))
    if(top.length>6)top.pop()
  }
  if(!top.length)return
  // All pairs together, each counting in the directions it is sure about
  // (Gauss-Newton).
  for(const o of top)for(let i=0;i<8;i++){
    const list:typeof pairs=[],f=o.frame
    agree(f,list)
    if(list.length<4)break
    const c=Math.cos(f.yaw),s=Math.sin(f.yaw),H=new Float64Array(16),g=new Float64Array(4)
    // Turn about the middle of them.
    let mx=0,mz=0
    for(const {b} of list){mx+=b.x/list.length;mz+=b.z/list.length}
    for(const p of list){
      const {a,b}=p,rx=c*a.x+s*a.z,rz=c*a.z-s*a.x,x=f.x+rx-b.x,y=f.y+a.y-b.y,z=f.z+rz-b.z
      off(p,0,0,0,f.yaw)
      // How it moves with the yaw and the three shifts.
      const J=[[f.z+rz-mz,0,-(f.x+rx-mx)],[1,0,0],[0,1,0],[0,0,1]]
      const w=(v:number[])=>[W[0]*v[0]+W[3]*v[1]+W[4]*v[2],W[3]*v[0]+W[1]*v[1]+W[5]*v[2],W[4]*v[0]+W[5]*v[1]+W[2]*v[2]]
      const e=w([x,y,z])
      for(let i=0;i<4;i++){
        const q=w(J[i])
        g[i]-=J[i][0]*e[0]+J[i][1]*e[1]+J[i][2]*e[2]
        for(let j=0;j<4;j++)H[4*i+j]+=q[0]*J[j][0]+q[1]*J[j][1]+q[2]*J[j][2]
      }
    }
    const d=solve(H,g)
    if(!d)break
    const C=Math.cos(d[0]),S=Math.sin(d[0]),px=f.x-mx,pz=f.z-mz
    const frame={yaw:f.yaw+d[0],x:mx+C*px+S*pz+d[1],y:f.y+d[2],z:mz-S*px+C*pz+d[3]},count=agree(frame)
    if(count<o.count-2)break
    o.frame=frame;o.count=Math.max(o.count,count)
  }
  top.sort((a,b)=>b.count-a.count)
  const [best]=top
  return {frame:{...best.frame,yaw:angle(best.frame.yaw)},count:best.count,other:Math.max(4,top.find(o=>!near(o.frame,best.frame))?.count??0)}
}
