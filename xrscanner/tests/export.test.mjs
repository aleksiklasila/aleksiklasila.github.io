import test from 'node:test'
import assert from 'node:assert/strict'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {exportModel} from '../src/model.ts'
import {Fusion} from '../src/fusion.ts'
import {demoFrame} from '../src/demo.ts'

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
  assert.equal(positions.count,worker.triangles*3)
  let offset=0
  for(const p of map.values()){
    assert.deepEqual(positions.array.subarray(offset,offset+p.positions.length),p.positions)
    offset+=p.positions.length
  }
  assert.ok(Math.abs(geometry.boundingBox.max.y-1.01)<.03)
})
