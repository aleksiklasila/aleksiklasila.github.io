import test from 'node:test'
import assert from 'node:assert/strict'
import {Fusion} from '../src/fusion.ts'
import {simulate} from '../src/demo.ts'
import {View} from '../src/frame.ts'
import {Vector3} from 'three'

// Inspired by the high and low sweeps in the stool clip. The dimensions,
// poses and injected depth errors are synthetic, so the empty volume is known.
const stool=[
  [-.24,.44,-.24,.24,.49,.24],
  [-.9,-.05,-.8,.9,0,.8],
  [-.63,0,-.52,-.37,.32,-.28],
  [.4,0,-.7,.77,.19,-.45],
  ...[-.19,.19].flatMap(x=>[
    [x-.024,0,-.214,x+.024,.44,-.166],
    [x-.024,0,.166,x+.024,.44,.214],
    [x-.018,.18,-.18,x+.018,.216,.18]
  ])
]
function sequence(){
  const frames=[]
  for(let i=0;i<18;i++){
    const angle=Math.max(0,i-7)*.126
    const f=simulate([-.21+i*.032, .34+1.07*Math.cos(angle),.47+.48*Math.sin(angle)],
      [0,.38,0],stool,i*110,112,96,.008)
    if(i>=5 && i<=7){
      const v=new View(f),p=new Vector3()
      for(let j=0;j<f.depth.length;j++){
        v.point(j%f.width,Math.floor(j/f.width),f.depth[j],p)
        if(Math.abs(p.y-.49)<.015 && Math.abs(p.x)<.11 && Math.abs(p.z)<.105)
          f.depth[j]+=.16
      }
    }
    frames.push(f)
  }
  return frames
}
function run(frames,consistency){
  const fusion=new Fusion({cell:.015,maxDepth:3,robust:true,consistency})
  const map=new Map()
  let vetoed=0
  for(const f of frames){
    const r=fusion.update(f)
    assert.equal(r.state,'ok')
    vetoed+=r.vetoed
    for(const p of r.patches)map.set(p.id,p)
  }
  let leaks=0,seat=0,leg=0,floor=0
  for(const {positions:p} of map.values()){
    for(let i=0;i<p.length;i+=3){
      const [x,y,z]=[Math.abs(p[i]),p[i+1],Math.abs(p[i+2])]
      if(x<.145 && z<.145 && y>.24 && y<.4)leaks++
      if(x<.22 && z<.22 && Math.abs(y-.49)<.02)seat++
      if(Math.abs(x-.19)<.035 && Math.abs(z-.19)<.035 && y>.04 && y<.35)leg++
      if(Math.abs(y)<.02)floor++
    }
  }
  return {consistency,vetoed,leaks,seat,leg,floor}
}
test('suppress repeated returns through a seat while retaining legs, seat and floor',()=>{
  const frames=sequence()
  const a=run(frames,false),b=run(frames,true)
  console.table([a,b])
  assert.ok(a.leaks>100 && b.leaks<a.leaks*.2)
  for(const key of ['seat','floor','leg'])assert.ok(b[key]>100 && b[key]>=.98*a[key],key)
})
