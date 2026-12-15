// Stream a compact JSON comparison to stdout so this can run in batch jobs.
import {createHash} from 'node:crypto'
import {createReadStream,openAsBlob} from 'node:fs'
import {readFile,writeFile} from 'node:fs/promises'
import {Recording} from '../src/recording.ts'
import {Fusion} from '../src/fusion.ts'
import {evaluate,evaluatePhotos} from './validation.mjs'
import {exportModel} from '../src/model.ts'

const [file,...args]=process.argv.slice(2)
const methods={
  simple:{robust:false,consistency:false},
  weighted:{robust:true,consistency:false},
  multi:{robust:true,consistency:true}
}
const option=key=>args.find(a=>a.startsWith('--'+key+'='))?.split('=').slice(1).join('=')
const holdout=args.includes('--holdout')||option('holdout')!==undefined
const offset=Number(option('holdout')??6)
const method=option('method'),out=option('glb'),trackPath=option('tracks')
if(!file || (method && !Object.hasOwn(methods,method)) || (out && (!method || !out.endsWith('.glb'))) ||
    args.some(a=>a!=='--submitted' && !/^--holdout(=[0-6])?$/.test(a) && !/^--(method|glb|tracks)=.+$/.test(a))){
  console.error('node tools/replay.mjs recording.zip [--submitted] [--holdout[=0..6]] [--tracks=tracks.json] [--method=multi|weighted|simple [--glb=out.glb]]')
  process.exit(2)
}
const recording=await Recording.open(await openAsBlob(file))
let tracks
if(trackPath){
  tracks=JSON.parse(await readFile(trackPath,'utf8'))
  const hash=createHash('sha256')
  for await(const chunk of createReadStream(file))hash.update(chunk)
  if(tracks.sha256!==hash.digest('hex'))throw Error('Photo tracks belong to a different recording')
}
const submitted=args.includes('--submitted')
async function run(name){
  const {cell,maxDepth}=recording.info.options
  const fusion=new Fusion({cell,maxDepth,...methods[name]})
  const withheld=[]
  const map=new Map(),states={},errors=[],times=[],interesting=[]
  let interrupted=false, vetoed=0,lastFrame=-1,readyFrames=0,patchBytes=0
  for(const [id,p] of recording.packets.entries()){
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
    const start=performance.now()
    const result=fusion.update(f)
    const {state,center,predicted}=result
    times.push(performance.now()-start)
    lastFrame=id
    states[state]=(states[state]??0)+1
    vetoed+=result.vetoed??0
    for(const patch of result.patches){
      patchBytes+=patch.positions.byteLength+patch.stats.byteLength
      if(!out && !holdout && !tracks)continue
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
  const photos=tracks?await evaluatePhotos(map.values(),recording,tracks.frames):undefined
  if(out){
    if(!fusion.triangles)throw Error('No confirmed geometry to export')
    // Three's binary exporter expects the browser FileReader interface.
    globalThis.FileReader=class {
      async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
    }
    await writeFile(out,new Uint8Array(await (await exportModel(map.values())).arrayBuffer()),{flag:'wx'})
  }
  const p95=a=>a.length?Number(a.sort((a,b)=>a-b)[Math.ceil(.95*a.length)-1].toFixed(2)):null
  return {method:name,photos,holdout:holdout?evaluate(map.values(),withheld,maxDepth):undefined,views:fusion.views,triangles:fusion.triangles,blocks:fusion.blocks.size,
    lastFrame,states,vetoed,patchBytes,p95UpdateMs:p95(times),centerComparisons:errors.length,
    p95CenterDisagreementCm:p95(errors),
    largestDisagreements:interesting.sort((a,b)=>Math.abs(b.deltaCm)-Math.abs(a.deltaCm)).slice(0,5)}
}
const results=[]
for(const name of method?[method]:Object.keys(methods))results.push(await run(name))
console.log(JSON.stringify({frames:recording.length,photos:recording.images,seconds:recording.duration,
  truncated:recording.info.truncated,recordedSettings:recording.info.options,
  input:submitted?'submitted':'all',holdout:holdout?{every:7,offset}:undefined,results},null,2))
