import {Fusion,type Options} from './fusion.ts'
import {demoFrame} from './demo.ts'
import type {Frame} from './frame.ts'

let map:Fusion
self.onmessage=({data}:{data:{start?:Options,frame?:Frame,demo?:number,interrupt?:boolean}})=>{
  if(data.start){map=new Fusion(data.start);return}
  if(data.interrupt){map.interrupt();return}
  const frame=data.frame??demoFrame(data.demo!)
  const result=map.update(frame)
  const transfer:Transferable[]=result.patches.flatMap(p=>[p.positions.buffer,p.stats.buffer])
  if(result.points)transfer.push(result.points.buffer)
  self.postMessage({...result,build:__SCANNER_BUILD__},{transfer})
}
