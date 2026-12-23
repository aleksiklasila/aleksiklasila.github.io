import test from 'node:test'
import assert from 'node:assert/strict'
import {reunite,there} from './reunion.mjs'

test('phones that look at the same things in a real, cluttered room find each other by sight, and those that don’t are not put anywhere wrong',{skip:!there && 'no recordings here'},async()=>{
  const say=o=>'plays after '+o.plays?.toFixed(1)+' s, '+(o.at===undefined?'not found':'found after '+o.at.toFixed(1)+' s, '+(o.last*100).toFixed(0)+' cm off')
  for(const who of [[2,0],[3,0],[1,2]]){
    const {out:[o]}=await reunite(who,{seconds:12,lead:8})
    console.log(who.join(),say(o))
    assert.ok(o.at<5 && o.last<.35 && Math.abs(o.up)<.15,who+' '+say(o))
  }
  // From opposite sides, with nothing in common. It plays along all the same.
  const {out:[o]}=await reunite([0,1],{seconds:12,lead:8})
  console.log('0,1',say(o))
  assert.equal(o.at,undefined)
  assert.ok(o.plays<4,say(o))
})
