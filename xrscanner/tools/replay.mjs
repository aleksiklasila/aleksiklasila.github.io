// Stream a compact JSON comparison to stdout so this can run in batch jobs.
import {createHash} from 'node:crypto'
import {inflateSync} from 'node:zlib'
import {createReadStream,openAsBlob} from 'node:fs'
import {readFile,writeFile} from 'node:fs/promises'
import {Recording} from '../src/recording.ts'
import {Fusion} from '../src/fusion.ts'
import {closeRange,photoReferences} from '../src/reference.ts'
import {replaceForeground} from '../src/detail.ts'
import jpeg from 'jpeg-js'
import {planReplay,sections} from '../src/sections.ts'
import {evaluate,evaluateConsistency,evaluateEdges,evaluatePhotos} from './validation.mjs'
import {exportModel} from '../src/model.ts'
import {useHelpers} from '../src/kernels.ts'
import {Worker} from 'node:worker_threads'

const [file,...args]=process.argv.slice(2)
const methods={
  simple:{robust:false,consistency:false},
  weighted:{robust:true,consistency:false},
  multi:{robust:true,consistency:true}
}
const option=key=>args.find(a=>a.startsWith('--'+key+'='))?.split('=').slice(1).join('=')
const holdout=args.includes('--holdout')||option('holdout')!==undefined
const offset=Number(option('holdout')??6)
const method=option('method'),out=option('glb'),trackPath=option('tracks'),maskPath=option('masks')
if(!file || (method && !Object.hasOwn(methods,method)) || (out && (!method || !out.endsWith('.glb'))) ||
    args.some(a=>a!=='--submitted' && a!=='--past-only' && a!=='--edges' && a!=='--uncapped' && !/^--section=(auto|all|[1-9]\d*)$/.test(a) &&
      !/^--holdout(=[0-6])?$/.test(a) && !/^--(method|glb|tracks|masks|cell|blocks|threads|scale)=.+$/.test(a) && a!=='--no-scale')){
  console.error('node tools/replay.mjs recording.zip [--submitted] [--section=auto|all|N] [--past-only] [--holdout[=0..6]] [--tracks=tracks.json] [--masks=masks.json] [--edges] [--cell=meters] [--blocks=N] [--uncapped] [--threads=N] [--scale=s|--no-scale] [--method=multi|weighted|simple [--glb=out.glb]]')
  process.exit(2)
}
// --threads=N: N-1 helper threads share the kernels' work, as in the browser.
if(Number(option('threads'))>1)useHelpers(()=>{
  const worker=new Worker(new URL('../src/helper.ts',import.meta.url))
  worker.unref()
  return worker
},Number(option('threads'))-1)
const recording=await Recording.open(await openAsBlob(file))
const tracks=trackPath?JSON.parse(await readFile(trackPath,'utf8')):undefined
const masks=maskPath?JSON.parse(await readFile(maskPath,'utf8')):undefined
if(trackPath || maskPath){
  const hash=createHash('sha256')
  for await(const chunk of createReadStream(file))hash.update(chunk)
  const digest=hash.digest('hex')
  if(trackPath && tracks?.sha256!==digest)throw Error('Photo tracks belong to a different recording')
  if(maskPath && (masks?.sha256!==digest || masks.model!=='u2netp'))
    throw Error('Expected U²-NetP masks for this recording')
}
const submitted=args.includes('--submitted')
const choice=option('section')??(submitted?'all':'auto')
const include=id=>(!holdout || id%7!==offset) && (!submitted || recording.packets[id].entry.submitted)
const {start,end,section,references}=await planReplay(recording,recording.info.options.maxDepth,choice,include)
const refs=args.includes('--past-only')?[]:references
const edges=args.includes('--edges')
const decodePhoto=async blob=>jpeg.decode(new Uint8Array(await blob.arrayBuffer()),{useTArray:true,maxMemoryUsageInMB:48,maxResolutionInMP:1})
// The multi-reference method runs twice when photos exist: the first mesh
// gives the depth scale the training photos agree with (scale.ts), and the
// second pass fuses every depth map at that scale. --scale=s fixes the
// scale, --no-scale keeps one pass at the recorded scale.
async function run(name,depthScale=option('scale')?Number(option('scale')):undefined){
  const {maxDepth}=recording.info.options,cell=Number(option('cell')??recording.info.options.cell)
  const images=name==='multi' && closeRange(refs)?await photoReferences(recording,{start,end},include,decodePhoto):[]
  if(masks)for(const f of images){
    const encoded=masks.masks[f.id]
    if(!encoded)throw Error('Missing mask for frame '+f.id)
    f.mask=inflateSync(Buffer.from(encoded,'base64'),{maxOutputLength:320*320})
    if(f.mask.length!==320*320)throw Error('Invalid mask dimensions')
  }
  // --uncapped lifts the phone memory budgets, for comparing grid sizes.
  const uncapped=args.includes('--uncapped')
  const maxBlocks=option('blocks')?Number(option('blocks')):uncapped?Infinity:undefined
  const maxTriangles=uncapped?Infinity:undefined
  const fusion=new Fusion({cell,maxDepth,maxBlocks,maxTriangles,depthScale,...methods[name]},name==='multi'?refs:[],false,images)
  const withheld=[]
  const map=new Map(),states={},errors=[],times=[],interesting=[]
  let interrupted=false, vetoed=0,lastFrame=-1,readyFrames=0,patchBytes=0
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
    const result=fusion.update(f)
    const {state,center,predicted}=result
    times.push(performance.now()-before)
    lastFrame=id
    states[state]=(states[state]??0)+1
    vetoed+=result.vetoed??0
    for(const patch of result.patches){
      patchBytes+=patch.positions.byteLength+patch.stats.byteLength
      if(!out && !holdout && !tracks && !edges && !refs.length)continue
      if(patch.positions.length)map.set(patch.id,patch)
      else map.delete(patch.id)
    }
    if(predicted && center>0 && Number.isFinite(center)){
      const deltaCm=Math.round(1000*(center-predicted))/10
      errors.push(Math.abs(deltaCm))
      interesting.push({id,elapsedMs:Math.round(f.time-recording.packets[0].entry.time),deltaCm,photo:!!p.photo})
    }
    if(state==='limit' && !holdout)break
  }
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
  let scaleEstimate
  if(name==='multi' && depthScale===undefined && !args.includes('--no-scale')){
    const before=performance.now()
    const photos=images.length?images:await photoReferences(recording,{start,end},include,decodePhoto)
    const found=fusion.photoScale(meshPositions(map.values()),photos),s=found?.scale
    scaleEstimate={...found,ms:Math.round(performance.now()-before)}
    // The estimate's resolution is half its finest step (0.5 %).
    if(s!==undefined && Math.abs(s-1)>=.0025)return {...await run(name,s),scaleEstimate}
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
    // Three's binary exporter expects the browser FileReader interface.
    globalThis.FileReader=class {
      async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
    }
    await writeFile(out,new Uint8Array(await (await exportModel(map.values())).arrayBuffer()),{flag:'wx'})
  }
  const p95=a=>a.length?Number(a.sort((a,b)=>a-b)[Math.ceil(.95*a.length)-1].toFixed(2)):null
  return {method:name,depthScale,scaleEstimate,detail,edges:edgeScore,surfaces:fusion.options.planes?.map(({tiles,...plane})=>({...plane,tiles:tiles.size})),photos,holdout:holdout?evaluate(map.values(),withheld,maxDepth):undefined,views:fusion.views,triangles:fusion.triangles,blocks:fusion.blocks.size,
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
console.log(JSON.stringify({frames:recording.length,photos:recording.images,seconds:recording.duration,
  sections:sections(recording),replay:{section:section||'all',start,end,multiReferenceFrames:refs.length},
  truncated:recording.info.truncated,recordedSettings:recording.info.options,
  input:submitted?'submitted':'all',holdout:holdout?{every:7,offset}:undefined,results},null,2))
