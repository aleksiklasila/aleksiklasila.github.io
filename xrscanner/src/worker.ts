import {Fusion,type Options} from './fusion.ts'
import {demoFrame} from './demo.ts'
import type {Frame} from './frame.ts'
import type {Reference} from './reference.ts'
import {useHelpers} from './kernels.ts'

// Helper threads for the kernels, when the page is cross-origin isolated.
// Leave cores for the page, the XR compositor and this worker.
useHelpers(()=>new Worker(new URL('./helper.js?v='+__SCANNER_BUILD__,import.meta.url),{type:'module'}),
  Math.max(0,Math.min(4,(navigator.hardwareConcurrency||4)-3)))

let map:Fusion
self.onmessage=async({data}:{data:{start?:Options,live?:boolean,references?:Frame[],photos?:Reference[],refine?:boolean,scale?:Float32Array,frame?:Frame,demo?:number,interrupt?:boolean}})=>{
  if(data.start){map=new Fusion(data.start,data.references,data.live,data.photos);return}
  if(data.refine){
    const detail=map.refine(data.photos)
    const transfer=detail?[detail.mesh.positions.buffer,detail.mesh.stats.buffer]:[]
    self.postMessage({done:true,detail,build:__SCANNER_BUILD__},{transfer})
    return
  }
  if(data.scale){
    const photos=data.photos??[],scaled=map.photoScale(data.scale,photos)?.scale,points=await map.photoPoints(data.scale,photos)
    self.postMessage({scaled,points,build:__SCANNER_BUILD__},{transfer:points?[points.buffer]:[]})
    return
  }
  if(data.interrupt){map.interrupt();return}
  const frame=data.frame??demoFrame(data.demo!)
  const result=map.update(frame)
  const transfer:Transferable[]=result.patches.flatMap(p=>[p.positions.buffer,p.stats.buffer])
  if(result.points)transfer.push(result.points.buffer)
  self.postMessage({...result,build:__SCANNER_BUILD__},{transfer})
}
