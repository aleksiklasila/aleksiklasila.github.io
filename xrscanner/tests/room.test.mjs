import test from 'node:test'
import assert from 'node:assert/strict'
import {simulate} from '../src/demo.ts'
import {View} from '../src/frame.ts'
import {Fusion} from '../src/fusion.ts'
import {sections,planReplay,filterForeground} from '../src/sections.ts'
import {estimateSurfaces,constrainSurfaces} from '../src/surfaces.ts'
import {Heap} from '../src/kernels.ts'

const wall=[-2,-2,-2.05,2,2,-2]
const scan=(x,time=0)=>simulate([x,0,0],[x,0,-1],[wall],time,80,64,0)
test('tracking sections isolate pose jumps and gaps and never read excluded depths',async()=>{
  const frames=[0,0,0,.7,.7,.7,0,.16,.32,.48,.64,.8,.8].map((x,i)=>scan(x,i*100))
  frames[6].interrupted=true
  frames[12].time+=2000
  const recording={length:frames.length,packets:frames.map(entry=>({entry})),
    frame:async i=>{assert.notEqual(i,8);return frames[i]}}
  assert.deepEqual(sections(recording),[{start:0,end:3},{start:3,end:6},{start:6,end:12},{start:12,end:13}])
  const plan=await planReplay(recording,3,'auto',id=>id!==8)
  assert.equal(plan.section,3)
  assert.deepEqual(plan.references.map(f=>f.time),[600,700,900,1000,1100])
  assert.equal((await planReplay(recording,3,'all')).references.length,0)
  await assert.rejects(planReplay(recording,3,'5'),/Unknown/)
})

test('separated clear rays reject phantom foreground while occluded and missing rays do not vote',()=>{
  const refs=[-.28,-.16,.19,.3].map(x=>new View(scan(x)))
  const f=scan(0),i=32*80+40
  f.depth[i]=1.4
  assert.equal(filterForeground(new View(f),refs,3).depth[i],0)
  assert.equal(f.depth[i],Math.fround(1.4))
  refs[0].f.depth.fill(0)
  refs[1].f.depth.fill(1)
  assert.equal(filterForeground(new View(f),refs,3).depth[i],f.depth[i])
})

// Different dimensions from either phone estimate. The foreground box and
// open doorway must survive a correction for slant in both horizontal planes.
const hall=[
  [-1,-.05,-3.3,1,0,1.2],[-1,2.55,-3.3,1,2.6,1.2],
  [-.86,0,-3.3,-.8,2.55,1.2],[.8,0,-3.3,.86,2.55,1.2],
  [-.8,0,-2.65,-.35,2.55,-2.6],[.35,0,-2.65,.8,2.55,-2.6],
  [-.8,2.05,-2.65,.8,2.55,-2.6],[-.7,0,-1.7,-.38,.55,-1.2]
]
function sweep(){
  return Array.from({length:30},(_,i)=>{
    const x=-.38+.76*i/29,y=1.28
    const f=simulate([x,y,.15],[x,1.28-1.6*Math.cos(i*Math.PI/14.5),-1.35],hall,i*110,96,96,.001)
    const v=new View(f)
    for(let k=0;k<f.depth.length;k++){
      if(!f.depth[k])continue
      const p=v.point(k%96,Math.floor(k/96),f.depth[k])
      if(Math.abs(p.y)<.005 || Math.abs(p.y-2.55)<.005){
        f.depth[k]*=1+.1*p.x
      }
    }
    return f
  })
}

test('room fit levels a distorted hallway without inventing depth across a door',()=>{
  const frames=sweep(),planes=estimateSurfaces(frames,3)
  assert.deepEqual(estimateSurfaces(Array(6).fill(frames[0]),3),[])
  const floor=planes.find(p=>p.normal[1]===-1),ceiling=planes.find(p=>p.normal[1]===1)
  assert.ok(Math.abs(floor.offset)<.04 && Math.abs(ceiling.offset-2.55)<.04)
  const sides=planes.filter(p=>Math.abs(p.normal[0])>.95)
  assert.equal(sides.length,2)
  assert.ok(Math.abs(sides[0].offset+sides[1].offset-1.6)<.04)
  const original=frames[0].depth.slice()
  const adjusted=constrainSurfaces(new View(frames[0]),planes,3,new Heap(false))
  assert.deepEqual(frames[0].depth,original)
  assert.ok(adjusted.f.depth.every((d,i)=>original[i] || d===0))
  function reconstruct(planes){
    const fusion=new Fusion({cell:.03,robust:true,maxDepth:3,planes},frames)
    const patches=new Map()
    for(const f of frames)for(const p of fusion.update(f).patches)patches.set(p.id,p)
    const covered=new Set()
    let count=0,error=0,box=0,blocked=0
    for(const {positions:p} of patches.values())for(let i=0;i<p.length;i+=3){
      const x=p[i],y=p[i+1],z=p[i+2]
      if(Math.abs(x)<.68 && z> -2.35 && Math.min(Math.abs(y),Math.abs(y-2.55))<.2){
        covered.add([Math.round(x/.06),Math.round(z/.06),Math.round(y)].join(','))
        count++
        error+=Math.min(Math.abs(y),Math.abs(y-2.55))
      }
      if(x<-.4 && x>-.67 && Math.abs(y-.55)<.025 && z< -1.23 && z> -1.67)box++
      if(Math.abs(x)<.27 && y>.1 && y<1.95 && z< -2.45)blocked++
    }
    return {bins:covered.size,error:error/count,box,blocked}
  }
  const before=reconstruct([]),after=reconstruct(planes)
  console.log({before,after})
  assert.ok(after.bins>500 && after.bins>.95*before.bins)
  // The synthetic distortion is a symmetric depth scale error, not the
  // one-sided clutter the level estimate is built for. Real recordings
  // decide that trade-off (README); here leveling must still cut the error.
  assert.ok(after.error<before.error*.65)
  assert.ok(after.box>100)
  assert.equal(after.blocked,0)
})
