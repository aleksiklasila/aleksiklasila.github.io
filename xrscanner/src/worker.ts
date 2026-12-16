import {Fusion,type Options} from './fusion.ts'
import {demoFrame} from './demo.ts'
import type {Frame} from './frame.ts'
import type {Reference} from './reference.ts'

let map:Fusion
self.onmessage=({data}:{data:{start?:Options,live?:boolean,references?:Frame[],photos?:Reference[],refine?:boolean,frame?:Frame,demo?:number,interrupt?:boolean}})=>{
  if(data.start){map=new Fusion(data.start,data.references,data.live,data.photos);return}
  if(data.refine){
    const detail=map.refine(data.photos)
    const transfer=detail?[detail.mesh.positions.buffer,detail.mesh.stats.buffer]:[]
    self.postMessage({done:true,detail,build:__SCANNER_BUILD__},{transfer})
    return
  }
  if(data.interrupt){map.interrupt();return}
  const frame=data.frame??demoFrame(data.demo!)
  const result=map.update(frame)
  const transfer:Transferable[]=result.patches.flatMap(p=>[p.positions.buffer,p.stats.buffer])
  if(result.points)transfer.push(result.points.buffer)
  self.postMessage({...result,build:__SCANNER_BUILD__},{transfer})
}
