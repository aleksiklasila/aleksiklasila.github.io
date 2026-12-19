import test from 'node:test'
import assert from 'node:assert/strict'
import {inBrowser} from '../tools/browser.mjs'

// The photo stages run on the GPU, in Chrome as on the phone (tests/through.page.mjs).
test('the floor seen through an arch opens its hull, a solid block stays closed',async()=>{
  const {arch,block}=await inBrowser('tests/through.page.mjs')
  const all=JSON.stringify({arch,block})
  assert.ok(arch.log.verified>0,all)
  // A photo pixel is 1.5 cm there, so the rim of the gap keeps a voxel or two.
  assert.ok(arch.gap>.8,all)
  assert.ok(arch.body<.05,all)
  assert.ok(arch.gain.t>2,all)
  assert.equal(block.log.voxels,0,all)
  assert.equal(block.body,0,all)
  assert.ok(block.gain.t<-2,all)
})
