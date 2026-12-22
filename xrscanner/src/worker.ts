import {Fusion,type Options,type Patch} from './fusion.ts'
import {downloader} from './models.ts'
import {demoFrame} from './demo.ts'
import type {Frame} from './frame.ts'
import type {Reference} from './reference.ts'
import {useHelpers} from './kernels.ts'
import {GameScan} from './gameScan.ts'

// Helper threads for the kernels, when the page is cross-origin isolated.
// Leave cores for the page, the XR compositor and this worker.
useHelpers(()=>new Worker(new URL('./helper.js?v='+__SCANNER_BUILD__,import.meta.url),{type:'module'}),
  Math.max(0,Math.min(4,(navigator.hardwareConcurrency||4)-3)))

let map:Fusion
let game:GameScan|undefined
// SAM 2.1 and its runtime (models.ts), downloaded only when the object stage
// runs.
const segmentModel=downloader(new URL('../models/memory_attention.onnx?v='+__SCANNER_BUILD__,import.meta.url).href,
  (done,total)=>self.postMessage({download:done/total,bytes:total,build:__SCANNER_BUILD__}))
// Mesh for display at most this often: integration runs every frame, and
// remeshing every changed block per depth frame cost more than integrating
// it (2026-12-17). flush meshes the rest before the mesh is used.
const meshPeriodMs=200
let meshed=0
self.onmessage=async({data}:{data:{start?:Options,live?:boolean,references?:Frame[],photos?:Reference[],refine?:boolean,scale?:Float32Array,objects?:Patch[],frame?:Frame,demo?:number,interrupt?:boolean,flush?:boolean,game?:boolean,focus?:number[]}})=>{
  if(data.start){
    game=data.game?new GameScan():undefined
    if(!game)map=new Fusion(data.start,data.references,data.live,data.photos)
    return
  }
  if(game){
    if(!data.frame)return
    if(data.frame.restart)game=new GameScan()
    const result=game.update(data.frame,data.focus)
    const spare=data.frame.depth.buffer as ArrayBuffer
    self.postMessage({...result,spare,build:__SCANNER_BUILD__},{transfer:[result.changes.tiles.buffer as ArrayBuffer,spare]})
    return
  }
  if(data.refine){
    const detail=map.refine(data.photos)
    const transfer=detail?[detail.mesh.positions.buffer,detail.mesh.stats.buffer]:[]
    self.postMessage({done:true,detail,build:__SCANNER_BUILD__},{transfer})
    return
  }
  if(data.scale){
    const photos=data.photos??[],scaled=(await map.photoScale(data.scale,photos))?.scale,points=await map.photoPoints(data.scale,photos)
    self.postMessage({scaled,points,build:__SCANNER_BUILD__},{transfer:points?[points.buffer]:[]})
    return
  }
  if(data.objects){
    // A failed segmenter (no WebGPU, models not reachable) keeps the map.
    let failed:string|undefined
    const found=await map.objectHulls(data.objects,data.photos??[],segmentModel)?.catch(e=>{console.warn('Object stage failed',e);failed=String(e?.message??e);return undefined})
    const meshes=found?.meshes??[]
    self.postMessage({hulls:meshes,log:found?.log,failed,build:__SCANNER_BUILD__},{transfer:meshes.flatMap(m=>[m.positions.buffer,m.stats.buffer])})
    return
  }
  if(data.interrupt){map.interrupt();return}
  const now=performance.now()
  if(data.flush){meshed=now;post({...map.flush(),flushed:true});return}
  const frame=data.frame??demoFrame(data.demo!)
  const mesh=now-meshed>=meshPeriodMs
  if(mesh)meshed=now
  post(map.update(frame,mesh))
}
function post(result:ReturnType<Fusion['flush']>&{flushed?:boolean}){
  const transfer:Transferable[]=result.patches.flatMap(p=>[p.positions.buffer,p.stats.buffer])
  if(result.points)transfer.push(result.points.buffer)
  self.postMessage({...result,build:__SCANNER_BUILD__},{transfer})
}
