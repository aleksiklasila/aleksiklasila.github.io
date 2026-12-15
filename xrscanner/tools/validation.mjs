import {View} from '../src/frame.ts'
import {renderDepth} from '../src/raster.ts'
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
  return {frames:perFrame.length,...scores.report(),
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
