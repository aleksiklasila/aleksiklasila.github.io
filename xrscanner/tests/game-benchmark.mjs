import {Fusion} from '../src/fusion.ts'
import {GameScan} from '../src/gameScan.ts'
import {Ground} from '../src/ground.ts'
import {simulate} from '../src/demo.ts'

// Same 1.5 m/s walk for both paths. Time processing and applying updates
// in one thread, excluding sensor simulation, messaging, rendering and XR.
const floor=[-9,-.08,-100,9,0,9]
const frames=Array.from({length:120},(_,i)=>{
  const z=1-i*.15
  return simulate([0,1.5,z],[0,0,z-2.7],[floor],100*i,160,120,.01)
})
function measure(name,step){
  const times=[]
  let result
  for(const [i,frame] of frames.entries()){
    const z=frame.pose[14]-1.6
    const start=performance.now()
    result=step(frame,z,i)
    if(i>=20)times.push(performance.now()-start)
  }
  times.sort((a,b)=>a-b)
  const ms=i=>Number(times[i].toFixed(2))
  return {name,views:result.views,triangles:result.triangles,medianMs:ms(49),p95Ms:ms(94),maxMs:ms(99)}
}
const fusion=new Fusion({cell:.02,robust:true,consistency:true,maxDepth:3,adaptive:true},[],true)
const patches=new Map(),scan=new GameScan(),world=new Ground()
console.table([
  measure('Rolling mesh',(frame,z,i)=>{
    fusion.setFocus(true,[0,0,z])
    const r=fusion.update(frame,i%2===0)
    for(const p of r.patches){
      if(p.positions.length)patches.set(p.id,p)
      else patches.delete(p.id)
    }
    return r
  }),
  measure('Game',(frame,z)=>{
    const r=scan.update(frame,[0,z])
    world.apply(r.changes)
    return r
  })
])
