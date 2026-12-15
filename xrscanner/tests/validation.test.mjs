import test from 'node:test'
import assert from 'node:assert/strict'
import {View} from '../src/frame.ts'
import {simulate} from '../src/demo.ts'
import {evaluate,renderDepth} from '../tools/validation.mjs'

const plane=d=>new Float32Array([-2,-2,-d,2,-2,-d,2,2,-d, -2,-2,-d,2,2,-d,-2,2,-d])
const frame=simulate([0,0,0],[0,0,-1],[[-3,-3,-1.1,3,3,-1]],0,64,64,0)

test('validation reads the nearest triangle on each ray, independent of order',()=>{
  const view=new View(frame)
  for(const order of [[1,2],[2,1]]){
    const positions=new Float32Array([...plane(order[0]),...plane(order[1])])
    const z=renderDepth(view,positions,64,64)
    assert.ok(z.every(v=>v===1))
  }
})

test('missing geometry cannot improve agreement by removing difficult pixels',()=>{
  const data=d=>evaluate(d?[{positions:plane(d)}]:[],[{id:1,f:frame}],3)
  assert.equal(data(1).within10cmPct,100)
  assert.equal(data(.8).nearerOver10cmPct,100)
  assert.equal(data(1.3).fartherOver10cmPct,100)
  assert.equal(data(1.3).medianAbsCm,30)
  assert.equal(data(0).coveragePct,0)
  assert.equal(data(0).within10cmPct,0)
  assert.equal(data(0).medianAbsCm,null)
})
