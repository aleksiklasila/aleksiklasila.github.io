import test from 'node:test'
import assert from 'node:assert/strict'
import {TrackingMessage} from '../src/hud.ts'

test('brief changes in tracking do not replace guidance, but urgent warnings appear immediately',()=>{
  const status=new TrackingMessage()
  assert.equal(status.update('Scanning',0),'Scanning')
  for(let i=1;i<=8;i++){
    assert.equal(status.update(i%2?'Move':'Scanning',i*100),'Scanning')
  }
  assert.equal(status.update('Move',900),'Scanning')
  assert.equal(status.update('Move',1300),'Move')
  assert.equal(status.update('Lost',1320,true),'Lost')
  assert.equal(status.update('Scanning',1400),'Lost')
  assert.equal(status.update('Scanning',1800),'Scanning')
})
