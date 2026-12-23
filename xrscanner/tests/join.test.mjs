import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from './join.mjs'

test('phones with noisy scans of their own find each other while people look around, and agree on the floor',async()=>{
  const all=[]
  for(const [seed,noise] of [[1,.03],[2,.03],[5,.03],[7,.06]])all.push(...await join(seed,noise,45))
  const inside=all.filter(o=>o.at!==undefined)
  console.log(all.map(o=>o.at===undefined?'never':o.at.toFixed(0)+' s '+(o.last*100).toFixed(0)+' cm').join(', '))
  assert.ok(inside.length>=7,inside.length+' of 8 joined')
  for(const o of inside){
    assert.ok(o.last<.25,'off by '+o.last)
    assert.ok(o.up<.03,'floor off by '+o.up)
  }
})
