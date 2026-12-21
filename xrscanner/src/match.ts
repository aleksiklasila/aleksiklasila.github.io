import {agrees,fit,type Frame,type Point} from './alignment.ts'

// Generate hypotheses from invariant horizontal distances and height
// differences. Sample the source pairs, try both orders at the destination.
function pairs(points:Point[]){
  const out=[]
  for(let i=0;i<points.length;i++)for(let j=0;j<i;j++){
    const a=points[i],b=points[j],d=Math.hypot(a.x-b.x,a.z-b.z)
    if(d>.55)out.push({a,b,d,h:a.y-b.y})
  }
  return out
}

// Score unique correspondences. Reject a single wall even when it fits
// exactly (a scan can end anywhere along it).
function score(src:Point[],dst:Point[],f:Frame,r:number){
  const c=Math.cos(f.yaw),s=Math.sin(f.yaw)
  const indices=new Int16Array(dst.length).fill(-1)
  const errors=new Float64Array(dst.length).fill(r*r)
  for(let i=0;i<src.length;i++){
    const p=src[i],x=f.x+c*p.x+s*p.z,y=f.y+p.y,z=f.z-s*p.x+c*p.z
    let best=r*r,k=-1
    for(let j=0;j<dst.length;j++){
      const q=dst[j],dx=x-q.x
      if(Math.abs(dx)>=r)continue
      const d=dx*dx+(y-q.y)**2+(z-q.z)**2
      if(d<best){best=d;k=j}
    }
    if(k>=0 && best<errors[k]){indices[k]=i;errors[k]=best}
  }
  const a:Point[]=[],b:Point[]=[]
  let total=0,x=0,z=0
  for(let j=0;j<dst.length;j++)if(indices[j]>=0){
    a.push(src[indices[j]]);b.push(dst[j])
    total+=1-.65*errors[j]/(r*r)
    x+=dst[j].x;z+=dst[j].z
  }
  const n=a.length
  if(n<Math.max(7,.38*Math.min(src.length,dst.length)))return
  let xx=0,xz=0,zz=0
  for(const p of b){
    const u=p.x-x/n,v=p.z-z/n
    xx+=u*u;xz+=u*v;zz+=v*v
  }
  if(xx+zz<n*.095 || xx*zz-xz*xz<n*.016*(xx+zz))return
  return {f:fit(a,b),total}
}

export function match(local:Point[],host:Point[]):Frame|undefined{
  if(Math.min(local.length,host.length)<7)return
  const src=pairs(local),dst=pairs(host)
  const candidates:{f:Frame,total:number}[]=[]
  const center=local[0]
  for(let i=0;i<src.length;i+=Math.max(1,Math.ceil(src.length/140))){
    const {a,b,d,h}=src[i]
    for(const q of dst){
      if(Math.abs(q.d-d)>.12)continue
      for(const sign of [1,-1]){
        if(Math.abs(q.h*sign-h)>.105)continue
        const f=fit([a,b],sign===1?[q.a,q.b]:[q.b,q.a])
        const hit=score(local,host,f,.145)
        if(!hit)continue
        const duplicate=candidates.findIndex(t=>agrees(t.f,hit.f,center))
        if(duplicate>=0){
          if(candidates[duplicate].total>=hit.total)continue
          candidates.splice(duplicate,1)
        }
        candidates.push(hit)
        candidates.sort((a,b)=>b.total-a.total)
        if(candidates.length>16)candidates.pop()
      }
    }
  }
  const refined=[]
  for(let {f} of candidates){
    for(const radius of [.13,.11,.095]){
      const hit=score(local,host,f,radius)
      if(!hit)break
      f=hit.f
      if(radius===.095)refined.push(hit)
    }
  }
  refined.sort((a,b)=>b.total-a.total)
  const best=refined[0]
  if(!best || best.total<6 || refined.some(t=>t.total>best.total*.84 && !agrees(t.f,best.f,center)))return
  return best.f
}
