import test from 'node:test'
import assert from 'node:assert/strict'
import {Worker} from 'node:worker_threads'
import {Fusion} from '../src/fusion.ts'
import {simulate,chair} from '../src/demo.ts'
import {useHelpers} from '../src/kernels.ts'

// An orbit around the chair with a sweep that leaves free space to carve.
function frames(){
  return Array.from({length:30},(_,i)=>{
    const a=.5+i*Math.PI*2/30
    return simulate([1.3*Math.sin(a),.9+.35*Math.cos(2*a),1.3*Math.cos(a)],[0,.46,0],chair,110*i,96,80,.004)
  })
}
function scan(references){
  const m=new Fusion({cell:.02,robust:true,maxDepth:3},references)
  const latest=new Map()
  let threads=1
  for(const f of frames()){
    const r=m.update(f)
    threads=r.threads??1
    for(const p of r.patches)latest.set(p.id,p)
  }
  return {m,latest,threads}
}

test('helper threads give the same voxels and triangles as one thread',()=>{
  const references=frames().filter((_,i)=>i%5===0)
  const one=scan(references)
  assert.equal(one.threads,1)
  useHelpers(()=>{
    const worker=new Worker(new URL('../src/helper.ts',import.meta.url))
    worker.unref()
    return worker
  },3)
  const many=scan(references)
  assert.equal(many.threads,4)
  assert.ok(one.m.triangles>1000)
  assert.equal(many.m.triangles,one.m.triangles)
  assert.deepEqual([...many.latest.keys()],[...one.latest.keys()])
  for(const [id,p] of one.latest){
    assert.deepEqual(many.latest.get(id).positions,p.positions)
    assert.deepEqual(many.latest.get(id).stats,p.stats)
  }
  for(const [id,b] of one.m.blocks){
    const c=many.m.blocks.get(id)
    assert.deepEqual(c.distance,b.distance)
    assert.deepEqual(c.support,b.support)
    assert.deepEqual(c.free,b.free)
  }
})
