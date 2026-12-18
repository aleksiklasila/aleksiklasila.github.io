import test from 'node:test'
import assert from 'node:assert/strict'
import {proposals} from '../src/objects.ts'
import {detailId} from '../src/detail.ts'

// Photo points as the multi-view stereo returns them: every x, then y, then z.
function soa(list){
  const n=list.length,out=new Float32Array(3*n)
  list.forEach(([x,y,z],i)=>{out[i]=x;out[n+i]=y;out[2*n+i]=z})
  return out
}
// A ring of points 8 cm across at the rim height of a cup on the floor.
function rim(cx,cz,count,height=.08){
  return Array.from({length:count},(_,k)=>{
    const a=2*Math.PI*k/count
    return [cx+.04*Math.cos(a),height,cz+.04*Math.sin(a)]
  })
}

test('photo points above the support form one proposal per object, reaching down to the support', ()=>{
  const points=soa([...rim(0,0,400),...rim(.5,0,400)])
  const found=proposals(points,0,.02,.02,[])
  assert.equal(found.length,2)
  for(const o of found){
    assert.ok(o.hi.y>.07 && o.lo.y>.07,'extent from the points')
    // Every point comes with its footprint on the support for the photo box.
    let low=0
    for(let i=1;i<o.sample.length;i+=3)if(o.sample[i]===0)low++
    assert.equal(low,o.sample.length/6)
  }
})

test('points below the support, sparse cells and large clusters make no proposal', ()=>{
  const below=rim(0,0,400,-.05)
  const sparse=Array.from({length:150},(_,k)=>[1+.02*k,.05,1])
  // A 1 m line of points: wider than an object.
  const wall=Array.from({length:2000},(_,k)=>[-2+k/2000,.1,-1])
  assert.equal(proposals(soa([...below,...sparse,...wall]),0,.02,.02,[]).length,0)
})

test('a textured rim inherits the full depth subject but a neighbor stays separate',()=>{
  const shape=[...rim(0,0,300),...rim(.12,0,300,.03)]
  const detail={id:detailId,positions:new Float32Array(shape.flat()),stats:new Float32Array(2*shape.length)}
  const points=soa([...rim(0,0,400),...rim(.5,0,400)])
  const found=proposals(points,0,.02,.02,[detail])
  const main=found.find(o=>o.subject),other=found.find(o=>!o.subject)
  assert.ok(main.hi.x>.14 && main.hi.x<.2)
  assert.ok(other.lo.x>.4)
})

test('a supported sparse top can extend a prompt, isolated high points cannot',()=>{
  const label=rim(0,0,1000,.12)
  const high=[[.035,.2,.002],[.036,.2,.003],[.034,.201,.004]]
  const proposal=n=>proposals(soa([...label,...high.slice(0,n)]),0,.02,.02,[])[0]
  assert.ok(proposal(2).hi.y<.13)
  assert.ok(proposal(3).hi.y>.2)
  assert.deepEqual(proposal(3),proposals(soa([...label,...high].reverse()),0,.02,.02,[])[0])
})

test('raised map vertices in the cluster extend it, those elsewhere do not', ()=>{
  const points=soa(rim(0,0,400))
  // The cup body seen by depth below the rim, and a raised patch far away.
  const body=[],far=[]
  for(let k=0;k<300;k++){const a=k/300*2*Math.PI;body.push(.04*Math.cos(a),.03,.04*Math.sin(a))}
  for(let k=0;k<300;k++)far.push(2,.3,2)
  const found=proposals(points,0,.005,.02,[{id:1,positions:new Float32Array(body),stats:new Float32Array(200)},{id:2,positions:new Float32Array(far),stats:new Float32Array(200)}])
  assert.equal(found.length,1)
  assert.ok(found[0].lo.y<.035,'the body lowers the extent')
  assert.ok(found[0].hi.x<.1,'the far patch is not part of it')
})
