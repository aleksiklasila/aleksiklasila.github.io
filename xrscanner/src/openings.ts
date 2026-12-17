import {Vector3} from 'three'
import type {View} from './frame.ts'
import type {Reference} from './reference.ts'

// A change in the number of loops needs local evidence. Look for an
// enclosed patch of background with a newly visible rim. An improvement
// on some other edge of the subject cannot support this change.
type Witness={center:Vector3,radius:number,eye:Vector3}
export function openingWitness(view:View,before:Float32Array,after:Float32Array){
  const {w,h,data}=(view.f as Reference).gray!
  const seen=new Uint8Array(after.length),queue=new Int32Array(after.length)
  const offsets=[-1,1,-w,w]
  let best:Witness|undefined,score=0
  // Mark enclosed background in the old projection so a small shift
  // of an existing opening cannot justify another one elsewhere.
  const existing=new Uint8Array(after.length)
  for(const image of [before,after]){
    seen.fill(0)
    for(let i=0;i<image.length;i++){
      if(image[i] || seen[i])continue
      let n=1,clipped=false
      queue[0]=i
      seen[i]=1
      for(let k=0;k<n;k++){
        const p=queue[k],x=p%w
        if(!x || x===w-1 || p<w || p>=after.length-w)clipped=true
        for(const d of offsets){
          const q=p+d
          if(q<0 || q>=image.length || seen[q] || image[q] ||
            (d===-1 && !x) || (d===1 && x===w-1))continue
          queue[n++]=q
          seen[q]=1
        }
      }
      if(clipped)continue
      if(image===before){
        for(let k=0;k<n;k++)existing[queue[k]]=1
        continue
      }
      if(n<80)continue
      let overlap=0
      for(let k=0;k<n;k++)overlap+=existing[queue[k]]
      if(overlap*2>=n)continue
      let edges=0,sum=0,strong=0,x=0,y=0,z=0
      for(let k=0;k<n;k++){
        const p=queue[k],u=p%w,v=Math.floor(p/w)
        if(u<3 || u>=w-3 || v<3 || v>=h-3)continue
        for(const d of offsets){
          const q=p+d
          if(!after[q] || (!before[p] && before[q]))continue
          // Both sides must be resolved. Ignore a one-pixel sliver and
          // require consistent polarity across the changed part of the rim.
          if(after[p-d] || !after[p+2*d])continue
          const delta=(data[p]+data[p-d]-data[p+2*d]-data[p+3*d])*.5
          sum+=Math.max(-80,Math.min(80,delta))
          if(Math.abs(delta)>=12)strong++
          edges++
          x+=u;y+=v;z+=after[q]
        }
      }
      if(edges<16 || strong*3<edges || Math.abs(sum)<12*edges || Math.abs(sum)<=score)continue
      score=Math.abs(sum)
      const ray=new Vector3(2*(x/edges+.5)/w-1,1-2*(y/edges+.5)/h,0).applyMatrix4(view.invProjection)
      const center=ray.multiplyScalar(-z/edges/ray.z).applyMatrix4(view.toWorld)
      const radius=Math.sqrt(n/Math.PI)*2*z/edges/(w*Math.abs(view.f.projection[0]))
      best={center,radius,eye:view.origin}
    }
  }
  return best
}

// Compare camera positions around the same repair. Turning in place or
// adding duplicate frames must never supply another independent vote.
export function corroborated(witnesses:Witness[]){
  const separated=(a:Witness,b:Witness)=>{
    const mid=a.center.clone().lerp(b.center,.5)
    return a.center.distanceTo(b.center)<=a.radius+b.radius &&
      a.eye.clone().sub(mid).angleTo(b.eye.clone().sub(mid))>=Math.PI/12
  }
  for(let i=0;i<witnesses.length;i++)for(let j=0;j<i;j++){
    if(!separated(witnesses[i],witnesses[j]))continue
    for(let k=0;k<j;k++)
      if(separated(witnesses[i],witnesses[k]) && separated(witnesses[j],witnesses[k]))return true
  }
  return false
}
