import test from 'node:test'
import assert from 'node:assert/strict'
import {simulate} from '../src/demo.ts'
import {View} from '../src/frame.ts'
import {Fusion} from '../src/fusion.ts'
import {detectDetail,detailMesh,replaceForeground} from '../src/detail.ts'
import {estimateSurfaces} from '../src/surfaces.ts'
import {textureHeight} from '../src/reference.ts'

const floor=[-2,-.05,-2,2,0,2]
// A rounded weight with a solid core and an open loop. Use different
// dimensions and viewing distances from the phone captures.
const weight=[floor,[-.14,.135,-.025,-.095,.31,.025],
  [.095,.135,-.025,.14,.31,.025],[-.14,.28,-.025,.14,.33,.025]]
function orbit(){
  return Array.from({length:28},(_,i)=>{
    const a=2*Math.PI*i/24
    const radius=i<24?.6:.18,height=i<24?.33+.12*Math.sin(a*3):.78
    const frame=simulate([radius*Math.sin(a),height,radius*Math.cos(a)],[0,.14,0],weight,i*120,96,96,.001)
    const v=new View(frame)
    for(let k=0;k<frame.depth.length;k++){
      const ray=v.point(k%96,Math.floor(k/96),1).sub(v.origin)
      const eye=v.origin.clone()
      eye.y-=.088
      const b=eye.dot(ray),d=b*b-(eye.lengthSq()-.112**2)*ray.lengthSq()
      if(d<0)continue
      const z=(-b-Math.sqrt(d))/ray.lengthSq()
      if(z>0 && (!frame.depth[k] || frame.depth[k]>z))frame.depth[k]=z
    }
    return frame
  })
}

test('multiple angles recover a solid weight with an open handle and closed surface',()=>{
  const frames=orbit(),planes=estimateSurfaces(frames,3)
  const d=detectDetail(frames,planes,.02)
  assert.ok(d)
  const inside=(x,y,z)=>d.field[Math.round(x/d.step)-d.x+d.w*(Math.round((y-d.floor)/d.step)+d.h*(Math.round(z/d.step)-d.z))]<0
  assert.ok(inside(0,.1,0) && inside(0,.3,0))
  for(let z=-.08;z<.08;z+=.005)assert.ok(!inside(0,.24,z))
  const mesh=detailMesh(d)
  const p=mesh.positions,edges=new Map()
  assert.ok(p.length>900 && p.every(Number.isFinite))
  const ys=p.filter((_,i)=>i%3===1)
  assert.ok(Math.abs(ys.reduce((a,b)=>Math.max(a,b))-.33)<.02)
  assert.ok(Math.abs(ys.reduce((a,b)=>Math.min(a,b)))<.003)
  for(let i=0;i<p.length;i+=9){
    const vertices=[0,3,6].map(k=>p.subarray(i+k,i+k+3).join(','))
    for(let j=0;j<3;j++){
      const a=vertices[j],b=vertices[(j+1)%3]
      assert.notEqual(a,b)
      const key=[a,b].sort().join('/')
      const edge=edges.get(key)??{n:0,direction:0}
      edge.n++;edge.direction+=a<b?1:-1
      edges.set(key,edge)
    }
  }
  for(const edge of edges.values())assert.ok(edge.n===2 && !edge.direction)
  const patch={id:1,positions:new Float32Array([0,.17,0,.01,.17,0,0,.17,.01,1,.05,1,1.1,.05,1,1,.05,1.1]),stats:new Float32Array(12)}
  const map=new Map([[1,patch]])
  const result=replaceForeground(map,mesh,.02)
  assert.equal(result.triangles,p.length/9+1)
  assert.deepEqual(map.get(1).positions,patch.positions.slice(9))
  assert.equal(patch.positions.length,18)
  assert.equal(detectDetail(Array(20).fill(frames[0]),planes,.02),undefined)
  assert.equal(detectDetail(frames.slice(23).concat(frames.slice(23)),planes,.02),undefined)
})

test('automatic support surfaces admit distinct tabletops and ignore untextured images',()=>{
  const boxes=[floor,[-.6,0,-.8,.1,.48,.2]]
  const frames=Array.from({length:16},(_,i)=>simulate([i/12-.65,1.12,.4],[0,.2,-.25],boxes,i*120,96,96,.001))
  const planes=estimateSurfaces(frames,3)
  for(const y of [0,.48])assert.ok(planes.some(p=>p.normal[1]===-1 && Math.abs(y+p.offset)<.005))
  const simple=new Fusion({cell:.02,robust:false,maxDepth:3},frames)
  assert.equal(simple.options.planes,undefined)
  const live=new Fusion({cell:.02,robust:true,maxDepth:3},[],true)
  for(const f of frames)live.update(f)
  assert.ok(live.options.planes?.length)
  live.interrupt()
  assert.equal(live.options.planes,undefined)
  assert.equal(textureHeight(frames.map(f=>({...f,gray:{w:96,h:96,data:new Uint8Array(96**2)}})),0),undefined)
})
