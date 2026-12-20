import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Scene,Vector3} from 'three'
import {Fusion} from '../src/fusion.ts'
import {simulate} from '../src/demo.ts'
import {Recording,replayBudget} from '../src/recording.ts'
import {TrailDrive} from '../src/drive.ts'

function wall(i,start=0){
  const x=start+i*.13
  return simulate([x,0,0],[x,0,-1],[[start-4,-2,-1.92,start+50,2,-1.9]],i*100,48,42)
}
function inspect(map,r,blocks,triangles){
  for(const p of r.patches){
    if(!p.positions.length)map.delete(p.id)
    else map.set(p.id,p)
  }
  assert.notEqual(r.state,'limit')
  assert.ok(r.blocks<=blocks)
  assert.ok(r.triangles<=triangles)
  assert.equal([...map.values()].reduce((n,p)=>n+p.positions.length/9,0),r.triangles)
}

test('live block and triangle pressure preserves both ends of a wall in world space',()=>{
  for(const [maxBlocks,maxTriangles] of [[225,400000],[4800,11000]]){
    const m=new Fusion({cell:.02,robust:true,maxDepth:3,maxBlocks,maxTriangles},[],true)
    const map=new Map()
    for(let i=0;i<55;i++)inspect(map,m.update(wall(i),i%3===0),maxBlocks,maxTriangles)
    const r=m.flush()
    inspect(map,r,maxBlocks,maxTriangles)
    assert.ok(r.cell>.02 && r.triangles>1500)
    assert.equal(r.views,55)
    assert.ok([...map.values()].some(p=>p.positions[0]<0))
    assert.ok([...map.values()].some(p=>p.positions[0]>7))
    for(const {positions} of map.values()){
      for(let j=2;j<positions.length;j+=3)assert.ok(Math.abs(positions[j]+1.9)<.01)
    }
  }
})

test('rolling recycles the same voxel slots, protects jeep terrain and rebases across the old coordinate limit',()=>{
  const m=new Fusion({cell:.04,robust:false,maxDepth:3,maxBlocks:200,maxTriangles:14000},[],true)
  const map=new Map(),addresses=new Set()
  m.setFocus(true,[102.1,0,-1.9])
  for(let i=0;i<100;i++){
    const r=m.update(wall(i,101),i%2===0)
    inspect(map,r,200,14000)
    for(const b of m.blocks.values())addresses.add(b.addr)
    if(i===90){
      assert.ok(r.evicted>200)
      assert.ok([...map.values()].some(p=>Math.abs(p.positions[0]-102.1)<.4))
      assert.ok([...map.values()].some(p=>p.positions[0]>112))
      assert.equal(r.cell,.04)
      m.setFocus(false)
    }
  }
  assert.ok(addresses.size<=200)
  inspect(map,m.flush(),200,14000)
})

test('a fresh tracking section keeps survey geometry but recycles game terrain',()=>{
  for(const rolling of [false,true]){
    const m=new Fusion({cell:.04,robust:true,maxDepth:3,rolling},[],true)
    const map=new Map()
    for(let i=0;i<5;i++)inspect(map,m.update(wall(i)),4800,400000)
    const before=m.triangles
    assert.ok(before>0)
    const addresses=new Set([...m.blocks.values()].map(b=>b.addr))
    for(let i=5;i<9;i++)assert.equal(m.update(wall(i,10)).state,'lost')
    const first=m.update({...wall(9,10),interrupted:true,restart:true},false)
    assert.equal(first.state,'ok')
    assert.equal(first.views,rolling?1:6)
    assert.equal(first.triangles,rolling?0:before)
    inspect(map,first,4800,400000)
    if(rolling)assert.ok([...m.blocks.values()].some(b=>addresses.has(b.addr)))
    for(let i=10;i<20;i++)inspect(map,m.update(wall(i,10)),4800,400000)
    assert.equal([...map.values()].some(p=>p.positions[0]<2),!rolling)
    assert.ok([...map.values()].some(p=>p.positions[0]>10))
  }
})

test('replay budget keeps both endpoints, handles late photos and round-trips the sampled timeline',async()=>{
  assert.ok(replayBudget(2)<replayBudget(8))
  assert.ok(replayBudget()<=replayBudget(8))
  assert.ok(replayBudget(32)<=1024)
  const info={options:{cell:.02,maxDepth:3,robust:true},budgetMiB:.075,created:'',browser:'test',interruptions:[],truncated:false}
  const rec=new Recording(info)
  const jpeg=new Blob([new Uint8Array(1000)])
  for(let i=0;i<80;i++){
    const f=wall(i)
    if(i===33)f.restart=f.interrupted=true
    rec.append(f,f.depth.buffer,'float32',1,true,Promise.resolve(jpeg))
    if(i%3===0)await Promise.resolve()
  }
  await Promise.all(rec.packets.map(p=>p.pending))
  assert.ok(rec.bytes<=info.budgetMiB*1024**2)
  assert.equal(rec.images,rec.length)
  assert.equal(rec.info.droppedFrames,80-rec.length)
  assert.equal(rec.info.truncated,false)
  const copy=await Recording.open(await rec.file())
  assert.equal(copy.bytes,rec.bytes)
  assert.equal(copy.packets[0].entry.time,0)
  assert.equal(copy.packets.at(-1).entry.time,7900)
  const restarts=copy.packets.filter(p=>p.entry.restart)
  assert.equal(restarts.length,1)
  assert.ok(restarts[0].entry.interrupted && restarts[0].entry.time>=3300)
  assert.ok(copy.packets.some(p=>Math.abs(p.entry.time-4000)<1000))
})

function driveFixture(){
  const scene=new Scene()
  const buttons=['left','gas','brake','boost','jump'].map(drive=>({dataset:{drive},classList:{add(){},remove(){}},setPointerCapture(){}}))
  const status={dataset:{},setAttribute(name,value){this[name]=value}},hint={}
  const panel={querySelector:id=>id==='#driveStatus'?status:id==='#driveHint'?hint:{},querySelectorAll:()=>buttons}
  globalThis.window={addEventListener(){}}
  const drive=new TrailDrive(scene,panel)
  delete globalThis.window
  const camera=new PerspectiveCamera()
  camera.position.set(0,1,1)
  camera.lookAt(new Vector3())
  camera.updateMatrixWorld()
  const view={transform:{matrix:camera.matrixWorld.elements}}
  const map=new Map()
  for(let x=-10;x<10;x++)for(let z=-10;z<10;z++){
    const vertices=[x,0,z,x+1,0,z,x+1,0,z+1,x,0,z,x,0,z+1,x+1,0,z+1]
    map.set(map.size,{positions:Float32Array.from(vertices,v=>v*.16)})
  }
  return {scene,buttons,status,hint,drive,view,map}
}

test('jump adds only vertical motion, lands once and preserves momentum across gaps',()=>{
  const {scene,buttons,drive,view,map}=driveFixture()
  const root=scene.children[0]
  let time=0
  function step(n,terrain=map){while(n--)drive.frame(time+=16,view,terrain,.02,false)}
  const jump=()=>buttons[4].onpointerdown({pointerId:4,preventDefault(){}})
  drive.setActive(true)
  step(1)
  const start=root.position.clone()
  jump()
  step(16)
  assert.ok(root.position.y>.32 && root.position.y<.35)
  assert.equal(root.position.x,start.x)
  assert.equal(root.position.z,start.z)
  assert.equal(drive.position()[1],start.y,'ground focus stays on the terrain')
  buttons[4].onpointerup({pointerId:4})
  jump()
  step(20)
  assert.ok(root.position.distanceTo(start)<1e-5,'no double jump or horizontal kick')
  buttons[4].onpointerup({pointerId:4})
  buttons[1].onpointerdown({pointerId:1,preventDefault(){}})
  step(25)
  const takeoff=root.position.clone()
  jump()
  buttons[1].onpointerup({pointerId:1})
  step(16,new Map())
  assert.ok(root.position.y>.32 && root.position.z<takeoff.z-.12)
  step(20)
  assert.ok(Math.abs(root.position.y)<.001)
})

test('boost accelerates independently, reverses with brake, and a held pedal survives a restart',()=>{
  const {scene,buttons,drive,view,map}=driveFixture()
  const root=scene.children[0]
  let time=0
  function step(n){while(n--)drive.frame(time+=16,view,map,.02,false)}
  const press=i=>buttons[i].onpointerdown({pointerId:i,preventDefault(){}})
  drive.setActive(true)
  step(1)
  press(1)
  step(30)
  const normalDistance=-root.position.z
  drive.setActive(true)
  step(1)
  press(3)
  for(let i=0;i<30;i++){
    const z=root.position.z
    step(1)
    assert.ok(root.position.z<z,'continuous motion between terrain updates')
  }
  assert.ok(-root.position.z>2*normalDistance)
  drive.trackingLost()
  drive.restart()
  step(15)
  assert.ok(root.position.z<-.1)
  press(2)
  step(65)
  assert.ok(root.position.z>.2)
  buttons[3].onpointercancel({pointerId:3})
  buttons[2].onpointerup({pointerId:2})
  drive.restart()
  step(15)
  assert.ok(Math.abs(root.position.z)<.001)
})

test('sparse raised triangles do not tip the jeep, but real slopes still do',()=>{
  const {scene,drive,view,map}=driveFixture()
  const root=scene.children[0]
  drive.setActive(true)
  drive.frame(16,view,map,.02,false)
  const rough=new Map()
  for(const z of [-.098,0,.098])for(const x of [-.086,0,.086]){
    const y=x>0 && z!==0 ? .14 : 0
    rough.set(rough.size,{positions:Float32Array.from([x-.02,y,z-.02,x+.02,y,z-.02,x,y,z+.02])})
  }
  const original=structuredClone(rough)
  for(let i=2;i<=30;i++)drive.frame(i*16,view,rough,.02,false)
  assert.ok(Math.abs(root.rotation.x)<.001 && Math.abs(root.rotation.z)<.001)
  assert.ok(Math.abs(root.position.y)<.001)
  assert.deepEqual(rough,original)
  for(const {positions:p} of map.values()){
    for(let i=1;i<p.length;i+=3)p[i]=-.3*p[i+1]
  }
  for(let i=31;i<=60;i++)drive.frame(i*16,view,map,.02,false)
  assert.ok(Math.abs(root.rotation.x-Math.atan(.3))<.01)
})

test('jeep places on the mesh, steers with gas held, brakes, reverses and leaves no game object in review',()=>{
  const {scene,buttons,status,hint,drive,view,map}=driveFixture()
  drive.setActive(true)
  assert.equal(status.dataset.state,'placing')
  assert.equal(hint.hidden,true)
  let time=0
  function step(n){while(n--)drive.frame(time+=16,view,map,.02,false)}
  step(1)
  assert.equal(status.dataset.state,'ready')
  assert.equal(hint.hidden,true)
  drive.frame(time+=80,view,new Map(),.02,false)
  assert.equal(status.dataset.state,'ready')
  drive.frame(time+=520,view,new Map(),.02,false)
  assert.equal(status.dataset.state,'estimated')
  assert.equal(hint.hidden,true)
  status.onclick()
  assert.equal(status['aria-expanded'],'true')
  assert.match(hint.textContent,/estimated ground/)
  status.onclick()
  drive.trackingLost()
  assert.equal(status.dataset.state,'lost')
  assert.equal(hint.hidden,true)
  step(5)
  assert.equal(status.dataset.state,'ready')
  assert.ok(Math.abs(drive.position()[2])<.001)
  const press=i=>buttons[i].onpointerdown({pointerId:i,preventDefault(){}})
  status.onclick()
  press(0);press(1)
  assert.equal(hint.hidden,true)
  step(28)
  const [x,,z]=drive.position()
  assert.ok(x<0 && z<-.05)
  drive.release()
  press(2)
  step(20)
  assert.ok(drive.position()[2]>z)
  drive.release()
  drive.setActive(true)
  step(1)
  const original=structuredClone(map)
  press(1)
  const gap=new Map()
  for(let i=0;i<60;i++)drive.frame(time+=16,view,gap,.02,false)
  assert.equal(status.dataset.state,'estimated')
  const across=drive.position()
  assert.ok(across[2]<-.5 && Math.abs(across[1])<.001)
  press(0)
  for(let i=0;i<10;i++)drive.frame(time+=16,view,gap,.02,false)
  assert.ok(drive.position()[0]<-.01 && drive.position()[2]<across[2])
  assert.equal(gap.size,0)
  const raised=structuredClone(map)
  for(const {positions} of raised.values()){
    for(let i=1;i<positions.length;i+=3)positions[i]=.11
  }
  drive.frame(time+=64,view,raised,.02,false)
  assert.ok(drive.position()[1]>0 && drive.position()[1]<.11)
  for(let i=0;i<12;i++)drive.frame(time+=16,view,raised,.02,false)
  assert.ok(Math.abs(drive.position()[1]-.11)<.001)
  assert.equal(status.dataset.state,'ready')
  assert.deepEqual(map,original)
  drive.setActive(false)
  assert.equal(drive.position(),undefined)
  assert.ok(!scene.children.some(o=>o.visible))
})
