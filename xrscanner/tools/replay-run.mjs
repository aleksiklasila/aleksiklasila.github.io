// A replay of a recording with its comparison, run in Chrome (WebGPU for
// the photo stages, shared memory for the kernels' threads) by
// tools/replay.mjs. No Node APIs here.
import {Recording} from '../src/recording.ts'
import {Fusion} from '../src/fusion.ts'
import {closeRange,photoReferences} from '../src/reference.ts'
import {replaceForeground} from '../src/detail.ts'
import jpeg from 'jpeg-js'
import {planReplay,sections} from '../src/sections.ts'
import {evaluate,evaluateConsistency,evaluateEdges,evaluatePhotos} from './validation.mjs'
import {exportModel} from '../src/model.ts'
import {useHelpers} from '../src/kernels.ts'

export const methods={
  simple:{robust:false,consistency:false},
  weighted:{robust:true,consistency:false},
  multi:{robust:true,consistency:true}
}
// file: the recording as a Blob; tracks, masks: parsed JSON (their hashes
// checked by the caller); helper: makes a helper thread for --threads.
export async function replay({file,args,tracks,masks,helper}){
const option=key=>args.find(a=>a.startsWith('--'+key+'='))?.split('=').slice(1).join('=')
const holdout=args.includes('--holdout')||option('holdout')!==undefined
const offset=Number(option('holdout')??6)
const method=option('method'),out=option('glb')
// --threads=N: N-1 helper threads share the kernels' work, as in the app.
if(Number(option('threads'))>1)useHelpers(helper,Number(option('threads'))-1)
const recording=await Recording.open(file)
let glb
const submitted=args.includes('--submitted')
const choice=option('section')??(submitted?'all':'auto')
const include=id=>(!holdout || id%7!==offset) && (!submitted || recording.packets[id].entry.submitted)
const {start,end,section,references}=await planReplay(recording,recording.info.options.maxDepth,choice,include)
const refs=args.includes('--past-only')?[]:references
const edges=args.includes('--edges')
const decodePhoto=async blob=>jpeg.decode(new Uint8Array(await blob.arrayBuffer()),{useTArray:true,maxMemoryUsageInMB:48,maxResolutionInMP:1})
// The multi-reference method runs twice when photos exist: the first mesh
// gives the depth scale the training photos agree with (scale.ts) and the
// points they place in front of it (mvs.ts), and the second pass fuses
// every depth map at that scale and corrected with those points. --scale=s
// fixes the scale, --no-scale keeps the recorded scale, --no-mvs skips the
// photo points.
async function run(name,depthScale=option('scale')?Number(option('scale')):undefined,photoPoints,second=false){
  const {maxDepth}=recording.info.options,cell=Number(option('cell')??recording.info.options.cell)
  const images=name==='multi' && closeRange(refs)?await photoReferences(recording,{start,end},include,decodePhoto):[]
  if(masks)for(const f of images){
    const encoded=masks.masks[f.id]
    if(!encoded)throw Error('Missing mask for frame '+f.id)
    f.mask=await inflate(encoded)
    if(f.mask.length!==320*320)throw Error('Invalid mask dimensions')
  }
  // --uncapped lifts the phone memory budgets, for comparing grid sizes.
  const uncapped=args.includes('--uncapped')
  const maxBlocks=option('blocks')?Number(option('blocks')):uncapped?Infinity:undefined
  const maxTriangles=uncapped?Infinity:undefined
  const fusion=new Fusion({cell,maxDepth,maxBlocks,maxTriangles,depthScale,photoPoints,snap:!args.includes('--no-snap'),...methods[name]},name==='multi'?refs:[],false,images)
  const withheld=[]
  const map=new Map(),states={},errors=[],times=[],interesting=[]
  let interrupted=false, vetoed=0,lastFrame=-1,readyFrames=0,patchBytes=0
  let meshedViews=0
  const keep=patches=>{
    for(const patch of patches){
      patchBytes+=patch.positions.byteLength+patch.stats.byteLength
      if(!out && !holdout && !tracks && !edges && !refs.length)continue
      if(patch.positions.length)map.set(patch.id,patch)
      else map.delete(patch.id)
    }
  }
  for(const [id,p] of recording.packets.entries()){
    if(id<start || id>=end)continue
    if(p.entry.interrupted)interrupted=true
    if(submitted && !p.entry.submitted)continue
    const f=await recording.frame(id)
    if(holdout){
      // Use the same evaluation frames across methods, including after a
      // map fills up. Exclude sensor startup before two usable inputs.
      if(id%7===offset){
        if(readyFrames>=2)withheld.push({id,f})
        continue
      }
      if(fusion.full)continue
      if(readyFrames<2){
        let n=0
        for(let i=0;i<f.depth.length;i+=3)if(f.depth[i]>=.3 && f.depth[i]<=maxDepth)n++
        if(n>=10)readyFrames++
      }
    }
    if(interrupted){f.interrupted=true;interrupted=false}
    const before=performance.now()
    // The app meshes on a display cadence (worker.ts, every 200 ms); here
    // every 8 integrated views, so that runs are repeatable and the
    // triangle cap still acts during the recording.
    const mesh=fusion.views-meshedViews>=8
    if(mesh)meshedViews=fusion.views
    const result=fusion.update(f,mesh)
    const {state,center,predicted}=result
    times.push(performance.now()-before)
    lastFrame=id
    states[state]=(states[state]??0)+1
    vetoed+=result.vetoed??0
    keep(result.patches)
    if(predicted && center>0 && Number.isFinite(center)){
      const deltaCm=Math.round(1000*(center-predicted))/10
      errors.push(Math.abs(deltaCm))
      interesting.push({id,elapsedMs:Math.round(f.time-recording.packets[0].entry.time),deltaCm,photo:!!p.photo})
    }
    if(state==='limit' && !holdout)break
  }
  keep(fusion.flush().patches)
  let detail
  if(name==='multi' && closeRange(refs)){
    const before=performance.now()
    const refined=fusion.refine()
    if(refined){
      const {mesh,step,photos}=refined
      const change=replaceForeground(map,mesh,cell)
      if(change){
        patchBytes+=mesh.positions.byteLength+mesh.stats.byteLength
        fusion.triangles=change.triangles
        detail={step,photos,appearance:refined.appearance,modelViews:refined.modelViews,
          triangles:mesh.positions.length/9,ms:Math.round(performance.now()-before)}
      }
    }
  }
  // Objects the depth missed, from their photo silhouettes (objects.ts),
  // in the pass that has the photo points. --no-objects skips them.
  let objects
  if(name==='multi' && second && photoPoints && !args.includes('--no-objects')){
    const before=performance.now()
    const photos=images.length?images:await photoReferences(recording,{start,end},include,decodePhoto)
    const found=await fusion.objectHulls([...map.values()],photos,{encoder:'/file/samEncoder',decoder:'/file/samDecoder',runtime:'/file/ortRuntime',mjs:'/file/ortMjs',wasm:'/file/ortWasm'},!args.includes('--all-objects'),!args.includes('--dense-hulls'))
    if(found){
      for(const mesh of found.meshes){
        const change=replaceForeground(map,mesh,cell)
        if(change){fusion.triangles=change.triangles;patchBytes+=mesh.positions.byteLength+mesh.stats.byteLength}
      }
      objects={...found.log,taken:found.meshes.length,totalMs:Math.round(performance.now()-before)}
      if(found.log.subject)detail=found.log.subject
    }
  }
  let scaleEstimate,mvs
  const wantScale=depthScale===undefined && !args.includes('--no-scale'),wantPoints=!args.includes('--no-mvs')
  if(name==='multi' && !second && (wantScale || wantPoints)){
    const photos=images.length?images:await photoReferences(recording,{start,end},include,decodePhoto)
    const positions=meshPositions(map.values())
    let s,points
    if(wantScale){
      const before=performance.now(),found=await fusion.photoScale(positions,photos)
      scaleEstimate={...found,ms:Math.round(performance.now()-before)}
      // The estimate's resolution is half its finest step (0.5 %).
      if(found?.scale!==undefined && Math.abs(found.scale-1)>=.0025)s=found.scale
    }
    if(wantPoints){
      const before=performance.now()
      points=await fusion.photoPoints(positions,photos)
      mvs={points:points?points.length/3:0,ms:Math.round(performance.now()-before)}
      if(!points?.length)points=undefined
    }
    if(s!==undefined || points)return {...await run(name,s??depthScale,points,true),scaleEstimate,mvs}
  }
  const samples=tracks?.frames.filter(f=>f.id>=start && f.id<end)
  const photos=samples?.length?await evaluatePhotos(map.values(),recording,samples):tracks?null:undefined
  let edgeScore
  if(edges){
    // Withheld photos with --holdout, otherwise every photo in the section.
    const views=[],all=[]
    for(let id=start;id<end;id++){
      if(!recording.packets[id].photo)continue
      const image=jpeg.decode(new Uint8Array(await recording.packets[id].photo.arrayBuffer()),{useTArray:true,maxMemoryUsageInMB:48,maxResolutionInMP:1})
      const item={id,f:await recording.frame(id),image}
      all.push(item)
      if(!holdout || id%7===offset)views.push(item)
    }
    edgeScore={...evaluateEdges(map.values(),views),consistency:evaluateConsistency(map.values(),all,views)}
  }
  if(out){
    if(!fusion.triangles)throw Error('No confirmed geometry to export')
    glb=new Uint8Array(await (await exportModel(map.values())).arrayBuffer())
  }
  const p95=a=>a.length?Number(a.sort((a,b)=>a-b)[Math.ceil(.95*a.length)-1].toFixed(2)):null
  return {method:name,depthScale,scaleEstimate,mvs,detail,objects,edges:edgeScore,surfaces:fusion.options.planes?.map(({tiles,...plane})=>({...plane,tiles:tiles.size})),photos,holdout:holdout?evaluate(map.values(),withheld,maxDepth):undefined,views:fusion.views,triangles:fusion.triangles,blocks:fusion.blocks.size,
    lastFrame,states,vetoed,patchBytes,p95UpdateMs:p95(times),centerComparisons:errors.length,
    p95CenterDisagreementCm:p95(errors),
    largestDisagreements:interesting.sort((a,b)=>Math.abs(b.deltaCm)-Math.abs(a.deltaCm)).slice(0,5)}
}
function meshPositions(patches){
  const parts=[...patches].map(p=>p.positions)
  const out=new Float32Array(parts.reduce((n,a)=>n+a.length,0))
  let o=0
  for(const a of parts){out.set(a,o);o+=a.length}
  return out
}
const results=[]
for(const name of method?[method]:Object.keys(methods))results.push(await run(name))
return {glb,report:{frames:recording.length,photos:recording.images,seconds:recording.duration,
  sections:sections(recording),replay:{section:section||'all',start,end,multiReferenceFrames:refs.length},
  truncated:recording.info.truncated,recordedSettings:recording.info.options,
  input:submitted?'submitted':'all',holdout:holdout?{every:7,offset}:undefined,results}}
}
// A zlib stream in base64 (photo masks).
async function inflate(encoded){
  const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
  const out=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())
  if(out.length>320*320)throw Error('Invalid mask dimensions')
  return out
}
