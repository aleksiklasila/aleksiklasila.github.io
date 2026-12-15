import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Vector3} from 'three'
import {View,compare,checkSampling,encodeFrames,decodeFrames,readFrame} from '../src/frame.ts'
import {simulate,demoFrame,demoCount} from '../src/demo.ts'
import {Fusion} from '../src/fusion.ts'
const defaults={cell:.02,maxDepth:4,robust:true}
const wall=[-.65,-.55,-2.05,.65,.55,-2]
const scan=(i,boxes=[wall])=>simulate([i*.04,0,0],[i*.04,0,-2],boxes,100*i,96,80)
test('axial depth round trips, including rotated and cropped depth maps',()=>{
  const f=scan(0)
  for(const uv of [new Matrix4(),new Matrix4().set(0,.8,0,.1,-.8,0,0,.9,0,0,1,0,0,0,0,1)]){
    f.uv=uv.toArray()
    const v=new View(f)
    for(const [x,y] of [[12,14],[45,40],[70,55]]){
      const p=v.point(x,y,2).applyMatrix4(v.toCamera)
      assert.ok(Math.abs(p.z+2)<1e-6)
      assert.equal(v.pixel(p.x,p.y,p.z),y*f.width+x)
    }
  }
})
test('browser data copied and scaled once',()=>{
  const m=new Matrix4()
  const a=new Uint16Array([0,1000,2250,2000])
  const f=readFrame(1,{transform:{matrix:m.elements},projectionMatrix:m.elements},
    {width:2,height:2,data:a.buffer,rawValueToMeters:.001,normDepthBufferFromNormView:{matrix:m.elements}})
  a.fill(0)
  assert.deepEqual([...f.depth],[0,1,2.25,2])
})
test('diagnostic detects a swapped depth orientation',()=>{
  const f=scan(0)
  f.depth=f.depth.map((_,i)=>.5+i*.0001)
  const api={getDepthInMeters:(u,v)=>f.depth[Math.floor(v*f.width)+Math.floor((1-u)*f.height)*f.width]}
  assert.ok(checkSampling(f,api).mismatches>=6)
  f.uv=new Matrix4().set(0,1,0,0,-1,0,0,1,0,0,1,0,0,0,0,1).toArray()
  assert.equal(checkSampling(f,api).mismatches,0)
})
test('tape error and recording round trip',async()=>{
  assert.equal(compare(1.18,120).cm,-2)
  assert.equal(compare(1.18,0),null)
  const fs=[scan(1),scan(2)]
  assert.deepEqual(decodeFrames(await encodeFrames(fs).arrayBuffer()),fs)
  assert.throws(()=>decodeFrames(new ArrayBuffer(16)))
})
function track(map){
  const patches=new Map()
  return {add:f=>{const r=map.update(f);for(const p of r.patches)patches.set(p.id,p);return r},
    count:z=>[...patches.values()].reduce((s,p)=>s+p.positions.filter((v,i)=>i%3===2&&Math.abs(v-z)<.03).length,0)}
}
test('distinct views form a measured wall, duplicates and gaps cannot promote geometry',()=>{
  const map=new Fusion(defaults),t=track(map)
  const a=scan(0)
  assert.equal(t.add(a).triangles,0)
  assert.equal(t.add({...a,time:200}).views,1)
  assert.equal(t.add({...a,depth:new Float32Array(a.depth.length)}).views,1)
  const r=t.add(scan(3))
  assert.ok(r.triangles>2000)
  assert.equal(t.count(-2),r.triangles*3)
})
test('nearer object leaves wall alone, clear rays subsequently erase object',()=>{
  const object=[-.18,-.18,-1.34,.18,.18,-1.3]
  const t=track(new Fusion(defaults))
  for(let i=0;i<4;i++)t.add(scan(i))
  const n=t.count(-2)
  for(let i=4;i<8;i++)t.add(scan(i,[wall,object]))
  assert.ok(t.count(-1.3)>100)
  assert.ok(t.count(-2)>=n*.97)
  for(let i=0;i<7;i++)t.add(scan(1+i))
  assert.equal(t.count(-1.3),0)
})
test('pose jumps and resource limits preserve the last completed mesh',()=>{
  const map=new Fusion(defaults)
  map.update(scan(0))
  const prev=map.update(scan(1))
  const jump=scan(2)
  jump.pose[12]+=2
  assert.equal(map.update(jump).state,'lost')
  assert.equal(map.update(scan(3)).triangles,prev.triangles)
  assert.equal(new Fusion({...defaults,maxBlocks:2}).update(scan(0)).state,'limit')
})
test('holding still does not trigger a tracking reset or add evidence',()=>{
  const map=new Fusion(defaults)
  map.update(scan(0))
  const hold=scan(1)
  map.update(hold)
  for(let i=2;i<=25;i++)assert.equal(map.update({...hold,time:i*100}).views,2)
  const resumed=map.update({...scan(2),time:2600})
  assert.equal(resumed.state,'ok')
  assert.ok(Math.abs(resumed.predicted-2)<.02)
})
test('interruption freezes updates until several matching views of a corner',()=>{
  const map=new Fusion(defaults)
  const corner=[wall,[-1,-1.2,-2.1,1,-.38,0],[.45,-1,-2,.55,.6,-.5]]
  for(let i=0;i<6;i++)map.update(scan(i,corner))
  map.interrupt()
  for(const i of [6,7])assert.equal(map.update(scan(i,corner)).state,'lost')
  assert.equal(map.update(scan(8,corner)).state,'ok')
})
test('synthetic chair reconstructs a seat and backrest',()=>{
  const map=new Fusion({...defaults,cell:.015})
  const parts=new Map()
  for(let i=0;i<demoCount;i++){
    const r=map.update(demoFrame(i))
    assert.equal(r.state,'ok','frame '+i)
    for(const p of r.patches)parts.set(p.id,p)
  }
  let seat=0,back=0
  for(const {positions:p} of parts.values())for(let i=0;i<p.length;i+=3){
    if(Math.abs(p[i+1]-.49)<.015)seat++
    if(p[i+1]>.8)back++
  }
  assert.ok(seat>300 && back>300)
  console.log({seat,back,blocks:map.blocks.size,triangles:map.triangles})
})

test('empty startup and rapidly changing depth cannot seed a stale map',()=>{
  const results=[]
  for(const skip of [false,true]){
    const map=new Fusion({...defaults,maxDepth:3})
    for(const [i,d] of [0,20,10,2.9,3.8,1.12,1.14,1.13,1.12,1.13,1.14,1.12,1.11].entries()){
      if(skip && i===4)continue // initial out-of-range frame skipped while worker is busy
      const f=scan(i)
      f.depth.fill(d)
      const r=map.update(f)
      if(i<8)assert.equal(r.blocks,0)
      assert.notEqual(r.state,'lost')
    }
    assert.ok(map.triangles>0)
    results.push([map.views,map.triangles,map.blocks.size])
  }
  assert.deepEqual(results[0],results[1])
})

test('one depth disagreement with continuous pose does not lock out later frames',()=>{
  const map=new Fusion(defaults)
  for(let i=0;i<3;i++)map.update(scan(i))
  const bad=scan(3)
  bad.depth.fill(2.4)
  assert.equal(map.update(bad).state,'unstable')
  assert.equal(map.views,3)
  assert.equal(map.update(scan(4)).state,'ok')
  assert.equal(map.views,4)
  map.update(scan(5))
  map.update(scan(6))
  for(let i=7;i<=9;i++){
    const f=scan(i)
    f.depth.fill(2.4+i*.01)
    assert.equal(map.update(f).state,i===9?'lost':'unstable')
  }
  assert.equal(map.update(scan(10)).state,'lost')
  assert.equal(map.update(scan(11)).state,'ok')
  assert.equal(map.views,7)
})

test('a surface in previously clear space needs another observation to appear',()=>{
  const map=new Fusion(defaults),t=track(map)
  // Place both surfaces in the same set of active blocks.
  const background=[-.6,-.5,-1.62,.6,.5,-1.58]
  const foreground=[-.18,-.18,-1.49,.18,.18,-1.47]
  for(let i=0;i<4;i++)t.add(scan(i,[background]))
  for(let i=4;i<6;i++)t.add(scan(i,[background,foreground]))
  assert.equal(t.count(-1.47),0)
  t.add(scan(6,[background,foreground]))
  assert.ok(t.count(-1.47)>100)
})

test('clear rays protect unallocated space from two false foreground frames',()=>{
  const object=[-.18,-.18,-1.34,.18,.18,-1.3]
  // The wall and object are in disjoint blocks. Evidence from previous
  // camera views must protect space without allocating the whole frustum.
  for(const consistency of [false,true]){
    const t=track(new Fusion({...defaults,consistency}))
    for(let i=0;i<4;i++)t.add(scan(i))
    const first=t.add(scan(4,[wall,object]))
    t.add(scan(5,[wall,object]))
    if(consistency){
      assert.ok(first.vetoed>100)
      assert.equal(t.count(-1.3),0)
    }else assert.ok(t.count(-1.3)>100)
    t.add(scan(6,[wall,object]))
    assert.ok(t.count(-1.3)>100)
    assert.ok(t.count(-2)>1000)
  }
})
