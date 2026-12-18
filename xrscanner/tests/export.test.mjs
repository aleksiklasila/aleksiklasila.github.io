import test from 'node:test'
import assert from 'node:assert/strict'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {exportModel} from '../src/model.ts'
import {Fusion} from '../src/fusion.ts'
import {demoFrame} from '../src/demo.ts'
import {detailId} from '../src/detail.ts'

// Three's browser exporter uses FileReader even for binary output.
globalThis.FileReader=class {
  async readAsArrayBuffer(blob){
    this.result=await blob.arrayBuffer()
    this.onloadend()
  }
}
test('GLB reloads with exactly the committed triangles and world units',async()=>{
  const map=new Map(), worker=new Fusion({cell:.02,robust:true,maxDepth:3})
  for(let i=0;i<8;i++){
    for(const p of worker.update(demoFrame(i)).patches){
      if(p.positions.length)map.set(p.id,p)
      else map.delete(p.id)
    }
  }
  const bytes=await (await exportModel(map.values())).arrayBuffer()
  const header=new DataView(bytes)
  assert.equal(header.getUint32(0,true),0x46546c67)
  assert.equal(header.getUint32(8,true),bytes.byteLength)
  const {scene}=await new GLTFLoader().parseAsync(bytes,'')
  assert.equal(scene.children.length,1)
  const geometry=scene.children[0].geometry
  assert.ok(!geometry.getAttribute('evidence'))
  const positions=geometry.getAttribute('position')
  assert.equal(geometry.index.count,worker.triangles*3)
  assert.ok(positions.count<geometry.index.count/2)
  const expanded=geometry.toNonIndexed().getAttribute('position')
  let offset=0
  for(const p of map.values()){
    assert.deepEqual(expanded.array.subarray(offset,offset+p.positions.length),p.positions)
    offset+=p.positions.length
  }
  assert.ok(Math.abs(geometry.boundingBox.max.y-1.01)<.03)
})

test('a refined subject exports separately in the same world coordinates',async()=>{
  const triangle=(id,y)=>({id,positions:new Float32Array([0,y,0,.1,y,0,0,y,.1]),stats:new Float32Array(6)})
  const parts=[triangle(1,-1),triangle(detailId,-.75)]
  const bytes=await (await exportModel(parts)).arrayBuffer()
  const {scene}=await new GLTFLoader().parseAsync(bytes,'')
  assert.equal(scene.children.length,2)
  assert.equal(scene.getObjectByName('Subject').geometry.boundingBox.min.y,-.75)
  assert.equal(scene.getObjectByName('Surroundings').geometry.boundingBox.max.y,-1)
  const subject=await exportModel(parts,'subject')
  const loaded=await new GLTFLoader().parseAsync(await subject.arrayBuffer(),'')
  assert.deepEqual(loaded.scene.children.map(m=>m.name),['Subject'])
  assert.deepEqual(loaded.scene.children[0].geometry.attributes.position.array,parts[1].positions)
  await assert.rejects(exportModel([parts[0]],'subject'),/no isolated subject/)
})
