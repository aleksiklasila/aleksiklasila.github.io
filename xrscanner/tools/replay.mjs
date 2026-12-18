// Stream a compact JSON comparison to stdout so this can run in batch jobs.
// The replay itself (tools/replay-run.mjs) runs in headless Chrome
// (tools/browser.mjs): the photo stages need WebGPU, as on the phone.
import {createHash} from 'node:crypto'
import {createReadStream} from 'node:fs'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {inBrowser} from './browser.mjs'

const [file,...args]=process.argv.slice(2)
const option=key=>args.find(a=>a.startsWith('--'+key+'='))?.split('=').slice(1).join('=')
const method=option('method'),out=option('glb'),trackPath=option('tracks'),maskPath=option('masks')
if(!file || (method && !['simple','weighted','multi'].includes(method)) || (out && (!method || !out.endsWith('.glb'))) ||
    args.some(a=>a!=='--submitted' && a!=='--past-only' && a!=='--edges' && a!=='--uncapped' && !/^--section=(auto|all|[1-9]\d*)$/.test(a) &&
      !/^--holdout(=[0-6])?$/.test(a) && !/^--(method|glb|tracks|masks|cell|blocks|threads|scale)=.+$/.test(a) && a!=='--no-scale' && a!=='--no-mvs' && a!=='--no-objects' && a!=='--all-objects' && a!=='--dense-hulls' && a!=='--no-snap')){
  console.error('node tools/replay.mjs recording.zip [--submitted] [--section=auto|all|N] [--past-only] [--holdout[=0..6]] [--tracks=tracks.json] [--masks=masks.json] [--edges] [--cell=meters] [--blocks=N] [--uncapped] [--threads=N] [--scale=s|--no-scale] [--no-mvs] [--no-objects|--all-objects] [--dense-hulls] [--no-snap] [--method=multi|weighted|simple [--glb=out.glb]]')
  process.exit(2)
}
if(trackPath || maskPath){
  const hash=createHash('sha256')
  for await(const chunk of createReadStream(file))hash.update(chunk)
  const digest=hash.digest('hex')
  const tracks=trackPath?JSON.parse(await readFile(trackPath,'utf8')):undefined
  const masks=maskPath?JSON.parse(await readFile(maskPath,'utf8')):undefined
  if(trackPath && tracks?.sha256!==digest)throw Error('Photo tracks belong to a different recording')
  if(maskPath && (masks?.sha256!==digest || masks.model!=='u2netp'))
    throw Error('Expected U²-NetP masks for this recording')
}
const files={recording:resolve(file)}
if(trackPath)files.tracks=resolve(trackPath)
if(maskPath)files.masks=resolve(maskPath)
// The object silhouettes' segmenter (src/objects.ts): EdgeSAM and the
// onnxruntime-web WebGPU runtime.
const ort=fileURLToPath(new URL('../node_modules/onnxruntime-web/dist/',import.meta.url))
Object.assign(files,{samEncoder:fileURLToPath(new URL('../models/edgesam/encoder.onnx',import.meta.url)),
  samDecoder:fileURLToPath(new URL('../models/edgesam/decoder.onnx',import.meta.url)),
  ortRuntime:ort+'ort.webgpu.bundle.min.mjs',ortMjs:ort+'ort-wasm-simd-threaded.asyncify.mjs',ortWasm:ort+'ort-wasm-simd-threaded.asyncify.wasm'})
const {glb,report}=await inBrowser('tools/replay-page.mjs',{args,tracks:!!trackPath,masks:!!maskPath},files)
if(out)await writeFile(out,Buffer.from(glb,'base64'),{flag:'wx'})
console.log(JSON.stringify(report,null,2))
