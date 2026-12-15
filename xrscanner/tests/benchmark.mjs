import {Fusion} from '../src/fusion.ts'
import {simulate} from '../src/demo.ts'
import assert from 'node:assert/strict'

// Fixed, independent physical target: the front of a 2.4 m x 1.6 m wall at Z=-2.
// The false foreground patch is present only for the first four frames.
const wall=[-1.2,-.8,-2.1,1.2,.8,-2]
const ghost=[-.16,-.18,-1.45,.16,.18,-1.4]
const sequence=Array.from({length:18},(_,i)=>{
  const x=.32-.08*Math.abs(i%16-8)
  return simulate([x,0,0],[x,0,-2],i<4?[wall,ghost]:[wall],i*100,128,96,.026)
})
const results=[]
for(const robust of [false,true]){
  const fusion=new Fusion({cell:.02,maxDepth:3,robust})
  const map=new Map()
  for(const [index,f] of sequence.entries()){
    const r=fusion.update(f)
    assert.equal(r.state,'ok')
    for(const p of r.patches)map.set(p.id,p)
    if(![3,9,17].includes(index))continue
    let ghostVertices=0
    const errors=[],cells=new Set()
    for(const {positions:pos} of map.values()){
      for(let i=0;i<pos.length;i+=3){
        const x=pos[i],y=pos[i+1],z=pos[i+2]
        if(z> -1.7){ghostVertices++;continue}
        if(Math.abs(x)>=1 || Math.abs(y)>=.65)continue
        errors.push(Math.abs(z+2)*1000)
        cells.add(Math.floor(x*20)+100*Math.floor(y*20))
      }
    }
    errors.sort((a,b)=>a-b)
    const stat=q=>Number(errors[Math.floor(errors.length*q)].toFixed(2))
    results.push({robust,views:r.views,medianMm:stat(.5),p95Mm:stat(.95),ghostVertices,covered5cmCells:cells.size})
  }
}
console.table(results)
assert.ok(results[5].covered5cmCells>1000,'Must cover most of the wall')
assert.ok(results[5].p95Mm<results[2].p95Mm,'Compare both methods on the same observations')
assert.ok(results[5].ghostVertices<results[2].ghostVertices,'Clearing should remove the ghost')
