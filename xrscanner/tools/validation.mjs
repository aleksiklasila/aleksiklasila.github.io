import {View} from '../src/frame.ts'
import {renderDepth} from '../src/raster.ts'
import {Vector3} from 'three'
export {renderDepth}

function meshPositions(patches){
  const parts=Array.from(patches,p=>p.positions)
  const positions=new Float32Array(parts.reduce((n,a)=>n+a.length,0))
  let offset=0
  for(const a of parts){positions.set(a,offset);offset+=a.length}
  return positions
}

function distances(){
  const errors=[]
  let total=0,near=0,behind=0,within2=0,within5=0
  let near30=0,far30=0,over50=0
  return {
    add(z,reference){
      total++
      if(!(z>0 && Number.isFinite(z)))return false
      const diff=z-reference
      if(diff<-.3)near30++
      if(diff>.3)far30++
      if(Math.abs(diff)>.5)over50++
      if(Math.abs(diff)<=.02)within2++
      if(Math.abs(diff)<=.05)within5++
      if(diff<-.1)near++
      else if(diff>.1)behind++
      errors.push(Math.abs(diff)*100)
      return Math.abs(diff)<=.1
    },
    report(){
      errors.sort((a,b)=>a-b)
      const pct=n=>total?+(100*n/total).toFixed(2):null
      const q=p=>errors.length?+errors[Math.ceil(errors.length*p)-1].toFixed(2):null
      return {validRays:total,coveragePct:pct(errors.length),within2cmPct:pct(within2),within5cmPct:pct(within5),
        within10cmPct:pct(errors.length-near-behind),nearerOver10cmPct:pct(near),fartherOver10cmPct:pct(behind),
        nearerOver30cmPct:pct(near30),fartherOver30cmPct:pct(far30),over30cmPct:pct(near30+far30),
        over50cmPct:pct(over50),missingOrOver30cmPct:pct(total-errors.length+near30+far30),
        medianAbsCm:q(.5),p90AbsCm:q(.9),p95AbsCm:q(.95)}
    }
  }
}

export function evaluate(patches,frames,far){
  const positions=meshPositions(patches),scores=distances(),perFrame=[]
  // Report buckets by measured distance, so a resolution change can be
  // judged separately on close-up and far surfaces.
  const ranges=[.5,.8,1.2,2,Infinity],byRange=ranges.map(()=>({rays:0,within2:0,missOver30:0}))
  for(const {id,f} of frames){
    const ratio=Math.abs(f.projection[5]/f.projection[0])
    const w=Math.max(1,Math.round(96*Math.min(1,ratio)))
    const h=Math.max(1,Math.round(96*Math.min(1,1/ratio)))
    const rendered=renderDepth(new View(f),positions,w,h)
    let valid=0,hit=0,correct=0,nearerOver30cm=0,fartherOver30cm=0
    const m=f.uv
    for(let i=0;i<w*h;i++){
      const u=(i%w+.5)/w,v=(Math.floor(i/w)+.5)/h
      const x=Math.floor((u*m[0]+v*m[4]+m[12])*f.width)
      const y=Math.floor((u*m[1]+v*m[5]+m[13])*f.height)
      if(x<0||y<0||x>=f.width||y>=f.height)continue
      const z=f.depth[y*f.width+x]
      if(!(z>=.3&&z<=far))continue
      valid++
      const bucket=byRange[ranges.findIndex(r=>z<r)],e=rendered[i]?Math.abs(rendered[i]-z):Infinity
      bucket.rays++;if(e<=.02)bucket.within2++;if(e>.3)bucket.missOver30++
      if(rendered[i]){
        hit++
        if(rendered[i]-z<-.3)nearerOver30cm++
        if(rendered[i]-z>.3)fartherOver30cm++
      }
      if(scores.add(rendered[i],z))correct++
    }
    if(valid)perFrame.push({id,valid,hit,correct,nearerOver30cm,fartherOver30cm})
  }
  const large=f=>f.nearerOver30cm+f.fartherOver30cm
  const pct=(a,b)=>b?Math.round(1e4*a/b)/100:0
  return {frames:perFrame.length,...scores.report(),
    byDistance:byRange.map((b,k)=>({below:ranges[k],raysPct:pct(b.rays,byRange.reduce((s,q)=>s+q.rays,0)),within2cmPct:pct(b.within2,b.rays),missingOrOver30cmPct:pct(b.missOver30,b.rays)})),
    mostLargeErrors:perFrame.filter(f=>large(f)>0).sort((a,b)=>large(b)-large(a)).slice(0,4),
    worstFrames:perFrame.sort((a,b)=>a.correct/a.valid-b.correct/b.valid).slice(0,4)}
}

// The same photo rays score both the sensor and the reconstructed mesh.
// Include holes and exclude only startup frames without usable depth.
export async function evaluatePhotos(patches,recording,tracks){
  const positions=meshPositions(patches),sensor=distances(),mesh=distances()
  const far=recording.info.options.maxDepth
  let frames=0
  const seen=new Set()
  const largest=[]
  for(const {id,width:w,height:h,samples} of tracks){
    if(!Number.isInteger(id) || !recording.packets[id]?.photo || seen.has(id) ||
       ![w,h].every(n=>Number.isInteger(n) && n>0 && n<=2048) || !Array.isArray(samples)){
      throw Error('Invalid photo track frame')
    }
    seen.add(id)
    const f=await recording.frame(id)
    if(!f.depth.some(z=>z>=.3 && z<=far))continue
    const rendered=renderDepth(new View(f),positions,w,h)
    frames++
    const m=f.uv
    for(const [x,y,z] of samples){
      if(![x,y,z].every(Number.isFinite) || x<0 || x>=w || y<0 || y>=h || z<.3 || z>far){
        throw Error('Invalid photo sample')
      }
      const u=x/w,v=y/h
      const i=Math.floor((u*m[0]+v*m[4]+m[12])*f.width)
      const j=Math.floor((u*m[1]+v*m[5]+m[13])*f.height)
      const depth=i>=0 && j>=0 && i<f.width && j<f.height?f.depth[j*f.width+i]:0
      sensor.add(depth,z)
      const model=rendered[Math.floor(y)*w+Math.floor(x)]
      mesh.add(model,z)
      if(model && Math.abs(model-z)>.3){
        largest.push({id,x,y,referenceM:z,sensorM:depth||null,modelM:model,deltaCm:(model-z)*100})
        largest.sort((a,b)=>Math.abs(b.deltaCm)-Math.abs(a.deltaCm))
        if(largest.length>10)largest.pop()
      }
    }
  }
  if(!frames)throw Error('No photo tracks overlap usable depth frames')
  return {frames,sensor:sensor.report(),mesh:mesh.report(),largestOver30cm:largest}
}

// Occluding edges of the mesh against luminance edges in the photos. For
// each depth discontinuity, search along the depth gradient for the
// strongest photo edge. Positive offsets mean the photo edge lies on the
// far side, so the foreground is too small. Thresholds are geometric: a
// jump steeper than an 84 degree grazing surface between neighbors, or
// geometry against empty space. The search spans 1/24 of the image width.
export function evaluateEdges(patches,photos){
  const positions=meshPositions(patches),offsets=[],perFrame=[]
  const grazing=Math.tan(84*Math.PI/180)
  for(const {id,f,image} of photos){
    const {width:w,height:h,data}=image
    const depth=renderDepth(new View(f),positions,w,h)
    const fx=Math.abs(f.projection[0])*w/2,reach=Math.max(3,Math.round(w/24))
    const L=new Float32Array(w*h)
    for(let i=0;i<w*h;i++)L[i]=(data[i*4]+2*data[i*4+1]+data[i*4+2])/4
    const lum=(x,y)=>{
      if(!(x>=0 && y>=0 && x<w-1 && y<h-1))return NaN
      const x0=Math.floor(x),y0=Math.floor(y),a=x-x0,b=y-y0,i=x0+y0*w
      return (L[i]*(1-a)+L[i+1]*a)*(1-b)+(L[i+w]*(1-a)+L[i+w+1]*a)*b
    }
    const local=[]
    for(let y=reach+1;y<h-reach-1;y+=2)for(let x=reach+1;x<w-reach-1;x+=2){
      const i=x+y*w,d=depth[i]
      if(!d)continue
      // Direction toward farther or missing neighbors.
      let gx=0,gy=0
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const e=depth[i+dx+dy*w]
        if(!e || e-d>grazing*d/fx){gx+=dx;gy+=dy}
      }
      const g=Math.hypot(gx,gy)
      if(!g)continue
      gx/=g;gy/=g
      let best=0,at=0
      for(let t=-reach+1;t<reach;t++){
        const s=Math.abs(lum(x+gx*(t+1),y+gy*(t+1))-lum(x+gx*(t-1),y+gy*(t-1)))
        if(s>best){best=s;at=t}
      }
      if(!(best>=24) || Math.abs(at)>=reach-1)continue
      const mm=at*d/fx*1000
      offsets.push(mm);local.push(mm)
    }
    if(local.length){local.sort((a,b)=>a-b);perFrame.push({id,edges:local.length,medianMm:+local[local.length>>1].toFixed(1)})}
  }
  if(!offsets.length)return {frames:perFrame.length,edges:0}
  offsets.sort((a,b)=>a-b)
  const abs=offsets.map(Math.abs).sort((a,b)=>a-b)
  const q=(a,p)=>+a[Math.floor(p*(a.length-1))].toFixed(1)
  return {frames:perFrame.length,edges:offsets.length,medianMm:q(offsets,.5),medianAbsMm:q(abs,.5),p75AbsMm:q(abs,.75),
    worstFrames:perFrame.sort((a,b)=>Math.abs(b.medianMm)-Math.abs(a.medianMm)).slice(0,4)}
}

// Dense photo consistency of the mesh. Each scored photo is warped from its
// nearest other photos through the rendered mesh depth, with occluded
// pixels removed, and compared by zero-mean normalized cross-correlation in
// small windows. NCC ignores exposure and needs no depth sensor, so it can
// rank geometry where phone depth is smoothed. Pose errors lower it too.
export function evaluateConsistency(patches,photos,scored){
  const positions=meshPositions(patches),values=[]
  const luminance=({width:w,height:h,data})=>{
    const L=new Float32Array(w*h)
    for(let i=0;i<w*h;i++)L[i]=(data[i*4]+2*data[i*4+1]+data[i*4+2])/4
    return L
  }
  const cache=new Map()
  const prepared=item=>{
    let c=cache.get(item.id)
    if(!c){
      const {width:w,height:h}=item.image,view=new View(item.f)
      c={view,w,h,L:luminance(item.image),depth:renderDepth(view,positions,w,h),
        m:new Float32Array(item.f.projection)}
      cache.set(item.id,c)
    }
    return c
  }
  const ordered=[...photos].sort((a,b)=>a.id-b.id)
  const p=new Vector3()
  let pairs=0,textured=0,explained=0,partial=0
  for(const item of scored){
    const a=prepared(item),{w,h}=a
    // Neighbors in time on each side with parallax of about six degrees
    // or more at the photo's median phone depth. The recording alone fixes
    // the pairs, so every candidate mesh is scored on the same windows, and
    // a photo without any mesh counts as unexplained (2026-12-19; the mesh's
    // own median depth chose them before).
    const index=ordered.findIndex(o=>o.id===item.id)
    const seen=Array.from(item.f.depth).filter(z=>z>=.3 && Number.isFinite(z)).sort((x,y)=>x-y)
    if(!seen.length)continue
    const reach=.1*seen[seen.length>>1],others=[]
    for(const step of [-1,1])for(let j=index+step;j>=0 && j<ordered.length;j+=step){
      const o=ordered[j]
      if(new View(o.f).origin.distanceTo(a.view.origin)>=reach){others.push(o);break}
    }
    for(const other of others){
      const b=prepared(other)
      if(b.w!==w || b.h!==h)continue
      const warped=new Float32Array(w*h).fill(-1)
      for(let v=0;v<h;v++)for(let u=0;u<w;u++){
        const d=a.depth[u+v*w]
        if(!d)continue
        p.set(2*(u+.5)/w-1,1-2*(v+.5)/h,0).applyMatrix4(a.view.invProjection)
        p.multiplyScalar(-d/p.z).applyMatrix4(a.view.toWorld).applyMatrix4(b.view.toCamera)
        if(p.z>=-.05)continue
        const m=b.m,x=w*.5*(1+(m[0]*p.x+m[4]*p.y)/-p.z-m[8])-.5,y=h*.5*(1-(m[1]*p.x+m[5]*p.y)/-p.z+m[9])-.5
        if(!(x>=0 && y>=0 && x<w-1 && y<h-1))continue
        const x0=Math.floor(x),y0=Math.floor(y),k=x0+y0*w
        // Visible in the other photo: its own rendered depth agrees within
        // a few percent of the distance.
        const other=b.depth[Math.round(y)*w+Math.round(x)]
        if(!other || Math.abs(other+p.z)>.03*-p.z)continue
        const fx=x-x0,fy=y-y0
        warped[u+v*w]=(b.L[k]*(1-fx)+b.L[k+1]*fx)*(1-fy)+(b.L[k+w]*(1-fx)+b.L[k+w+1]*fx)*fy
      }
      pairs++
      const r=3
      for(let v=r;v<h-r;v+=2)for(let u=r;u<w-r;u+=2){
        let n=0,sa=0,sb=0,saa=0,sbb=0,sab=0,ok=true
        let pn=0,pa=0,pb=0,paa=0,pbb=0,pab=0
        for(let dv=-r;dv<=r;dv++)for(let du=-r;du<=r;du++){
          const i=u+du+(v+dv)*w,x=a.L[i],y=warped[i]
          if(y<0)ok=false
          else{pn++;pa+=x;paa+=x*x;pb+=y;pbb+=y*y;pab+=x*y}
          n++;sa+=x;saa+=x*x;sb+=y;sbb+=y*y;sab+=x*y
        }
        // The partial share also scores a window that only half warps, over
        // the pixels that do. A whole-window rule scores every window across
        // a depth edge zero, so it rewards missing thin foreground geometry
        // such as stool legs: without them the window warps through to the
        // background (2026-12-17, photo points).
        if(saa*n-sa*sa>=n*n*25 && pn>=25){
          const pva=paa*pn-pa*pa,pvb=pbb*pn-pb*pb
          if(pva>=pn*pn*25 && pvb>=pn*pn*25)partial+=Math.max(0,(pab*pn-pa*pb)/Math.sqrt(pva*pvb))
        }
        const va=saa*n-sa*sa
        // Textureless windows say nothing about geometry.
        if(va<n*n*25)continue
        // Every textured window of the scored photo counts toward the
        // explained share; one the mesh cannot warp explains nothing.
        textured++
        if(!ok)continue
        const vb=sbb*n-sb*sb
        if(vb<n*n*25)continue
        const value=(sab*n-sa*sb)/Math.sqrt(va*vb)
        values.push(value)
        explained+=Math.max(0,value)
      }
    }
  }
  if(!values.length)return {pairs,textured,windows:0,explained:0}
  values.sort((x,y)=>x-y)
  const q=t=>+values[Math.floor(t*(values.length-1))].toFixed(3)
  // The median rises when geometry is missing where photos are hard to
  // match. The explained share does not: missing geometry scores zero.
  return {pairs,textured,windows:values.length,median:q(.5),p25:q(.25),explained:+(explained/textured).toFixed(3),partial:+(partial/textured).toFixed(4),
    over08Pct:+(100*values.filter(x=>x>.8).length/values.length).toFixed(2)}
}
