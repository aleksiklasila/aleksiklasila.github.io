import test from 'node:test'
import assert from 'node:assert/strict'
import {Heap} from '../src/kernels.ts'
import {inBrowser} from '../tools/browser.mjs'

test('smoothing fills a photo border\'s trench and drops a flake, and keeps the shape',async()=>{
  const {before,after4,after1}=await inBrowser('tests/smooth.page.mjs'),all=JSON.stringify({before,after4,after1})
  assert.ok(before.trench>20 && before.flake>20,all)
  assert.equal(after4.trench,0,all)
  assert.equal(after4.flake,0,all)
  assert.ok(Math.abs(after4.volume-1)<.02,all)
  assert.ok(after4.off<.7*before.off,all)
  // A solver is used again for another strength.
  assert.ok(after1.off<before.off,all)
})

test('distances to an outline, between cells and at the photo border',()=>{
  const heap=new Heap(false),w=40,h=30,n=w*h
  const run=(cx,cy,r)=>{
    const m=heap.space('m',4*n),o=heap.space('o',4*n),s=heap.space('s',4*(32*n+12*h+w+1))
    new Float32Array(heap.buffer,m,n).set(Float32Array.from({length:n},(_,i)=>2*(r-Math.hypot(i%w-cx,Math.floor(i/w)-cy))))
    heap.kernels.outline_distance(m,w,h,o,s)
    let worst=0
    new Float32Array(heap.buffer,o,n).forEach((v,i)=>{
      const x=i%w,y=Math.floor(i/w),e=r-Math.hypot(x-cx,y-cy)
      if(e<r-2)worst=Math.max(worst,Math.abs(v-e))
    })
    return {worst,out:new Float32Array(heap.buffer,o,n).slice()}
  }
  assert.ok(run(20.3,14.8,9.4).worst<.3)
  // Cut off by the left border, which is no outline: inside it stays deep.
  const {out}=run(0,15,12)
  assert.ok(Math.abs(out[15*w]-12)<.4,String(out[15*w]))
  // A mask that fills the photo is inside everywhere.
  assert.ok(run(20,15,100).out.every(v=>v>100))
})
