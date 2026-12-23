import test from 'node:test'
import assert from 'node:assert/strict'
import {Spring} from '../src/spring.ts'

test('the suspension starts softly, never overshoots and does not depend on the frame rate',()=>{
  const at=(fps,rate=30)=>{const s=new Spring();let y=0,top=0;for(let i=0;i<fps/10;i++){y=s.to(y,1,rate,1/fps);top=Math.max(top,y)}return {y,top}}
  assert.ok(Math.abs(at(20).y-at(120).y)<1e-9)
  assert.ok(at(60).y>.79 && at(60).top<=1)
  // A bump of 2 cm shows up as less than 2 mm in the first frame.
  assert.ok(new Spring().to(0,.02,30,1/60)<.002)
})

test('a high step is climbed at a steady pace, scan noise is swallowed',()=>{
  const s=new Spring()
  let y=0,jerk=0,a=.4,b=.4
  for(let i=0;i<30;i++){const before=y;y=s.stand(y,.4,.9,1.8,1/60);if(.4-before>.12)assert.ok(Math.abs(y-before-.015)<1e-9)}
  for(let i=0;i<120;i++){y=s.stand(y,.4,.9,1.8,1/60)}
  assert.ok(Math.abs(y-.4)<1e-4)
  for(let i=0;i<300;i++){
    const next=s.stand(y,.4+(i%3?-.01:.01),.9,1.8,1/60)
    jerk=Math.max(jerk,Math.abs(next-2*b+a))
    a=b;b=y=next
  }
  assert.ok(jerk<.004,String(jerk))
})
