import test from 'node:test'
import assert from 'node:assert/strict'
import {simulate} from '../src/demo.ts'
import {Fusion} from '../src/fusion.ts'
import {inBrowser} from '../tools/browser.mjs'

// The search runs on the GPU, in Chrome as on the phone (tests/scale.page.mjs).
test('photos recover a whole-recording depth scale and keep a right one',async()=>{
  const {wrong,right}=await inBrowser('tests/scale.page.mjs')
  assert.ok(wrong.t>=2)
  assert.ok(Math.abs(wrong.scale-2/2.1)<.004,String(wrong.scale))
  assert.ok(Math.abs(right.estimate-1)<.004,String(right.estimate))
  assert.equal(right.scale,undefined)
})

test('a depth scale applies to every fused depth map',()=>{
  const fuse=depthScale=>{
    const map=new Fusion({cell:.02,maxDepth:4,robust:true,depthScale}),z=[]
    for(let i=0;i<6;i++)for(const p of map.update(simulate([i*.04,0,0],[i*.04,0,-2],[[-.65,-.55,-2.05,.65,.55,-2]],100*i,96,80)).patches)
      for(let k=2;k<p.positions.length;k+=3)z.push(p.positions[k])
    z.sort((a,b)=>a-b)
    return z[z.length>>1]
  }
  assert.ok(Math.abs(fuse(undefined)+2)<.02)
  assert.ok(Math.abs(fuse(.9)+1.8)<.02)
})
