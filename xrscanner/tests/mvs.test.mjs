import test from 'node:test'
import assert from 'node:assert/strict'
import {simulate} from '../src/demo.ts'
import {correctDepth} from '../src/mvs.ts'
import {Heap} from '../src/kernels.ts'
import {inBrowser} from '../tools/browser.mjs'

// The photo stages run on the GPU, in Chrome as on the phone (tests/mvs.page.mjs).
test('photos place a wall the mesh put too far back, and add nothing to a right mesh',async()=>{
  const {n,median,q10,q90,right}=await inBrowser('tests/mvs.page.mjs')
  assert.ok(n>1000,String(n))
  assert.ok(Math.abs(median+2)<.03,String(median))
  assert.ok(q10>-2.08 && q90<-1.92,q10+' '+q90)
  assert.ok(right<.01*n,String(right))
})

test('photo points replace measured depth behind them, never fill empty pixels',()=>{
  const f=simulate([0,0,0],[0,0,-2],[],1,96,80)
  const depth=new Float32Array(f.depth.length).fill(2.4)
  for(let i=0;i<depth.length;i+=5)depth[i]=0
  const points=[]
  for(let x=-1.5;x<=1.5;x+=.01)for(let y=-1.5;y<=1.5;y+=.01)points.push([x,y,-2])
  const soa=new Float32Array(3*points.length)
  points.forEach(([x,y,z],k)=>{soa[k]=x;soa[points.length+k]=y;soa[2*points.length+k]=z})
  const out=correctDepth({...f,depth},soa,new Heap(false)).depth
  let replaced=0
  for(let i=0;i<out.length;i++){
    if(i%5===0){assert.equal(out[i],0);continue}
    if(Math.abs(out[i]-2)<.01)replaced++
    else assert.equal(out[i],2.4)
  }
  assert.ok(replaced>.9*(out.length-Math.ceil(out.length/5)),String(replaced))
  // Points behind the measured depth change nothing.
  const behind=correctDepth({...f,depth:new Float32Array(f.depth.length).fill(1.5)},soa,new Heap(false)).depth
  assert.ok(behind.every(d=>d===1.5))
})
