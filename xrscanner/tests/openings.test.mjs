import test from 'node:test'
import assert from 'node:assert/strict'
import {simulate} from '../src/demo.ts'
import {View} from '../src/frame.ts'
import {detailMesh} from '../src/detail.ts'
import {learnAppearance} from '../src/appearance.ts'
import {renderDepth} from '../src/raster.ts'
import {consensusOffset} from '../src/reference.ts'
import {openingWitness,corroborated} from '../src/openings.ts'

test('support consensus sums pair curves, tolerates pose noise and rejects competing layers',()=>{
  // One correlation curve per camera pair, peaking at a 2 mm bin offset.
  const curves=peaks=>peaks.map(p=>Array.from({length:49},(_,j)=>.2+.6*Math.exp(-((j-24-p)**2)/32)))
  assert.equal(consensusOffset(curves([1,1,1,1,1])),undefined)
  assert.equal(consensusOffset(curves([-12,-12,-12,-12,-12,6,6,6,6,6])),undefined)
  assert.equal(consensusOffset(curves([0,0,0,0,0,0])),0)
  // Spread from short baselines still has one clear center.
  const spread=consensusOffset(curves([-3,-1,0,1,2,3,4,5,7,9]))
  assert.ok(Math.abs(spread-2)<=1)
  // A pair peaking at the window edge has no defined maximum.
  assert.equal(consensusOffset(curves([24,24,24,24,24,24])),undefined)
  // Flat or weak curves cannot vote.
  assert.equal(consensusOffset(Array(8).fill(Array(49).fill(.7))),undefined)
})

function mesh(w,h,l,inside){
  const field=new Float32Array(w*h*l)
  for(let k=0;k<l;k++)for(let j=0;j<h;j++)for(let i=0;i<w;i++)
    field[i+w*(j+h*k)]=inside(i,j,k)?-1:1
  return detailMesh({x:-w/2,y:0,z:-l/2,step:.006,w,h,l,field,floor:0,
    support:new Uint8Array(field.length).fill(10)})
}

test('opposite corners never weld two separate sheets at one vertex',()=>{
  for(let corner=0;corner<4;corner++)for(const cavities of [false,true]){
    const m=mesh(8,8,8,(x,y,z)=>{
      if(Math.min(x,y,z)<1 || Math.max(x,y,z)>6)return false
      const c=(x-3)+2*(y-3)+4*(z-3)
      const isolated=Math.min(x,y,z)>=3 && Math.max(x,y,z)<=4 && (c===corner || c===7-corner)
      return isolated!==cavities
    })
    // The test passes a raw scalar field directly to the mesher, bypassing
    // the reconstruction stage that removes fully enclosed cavities.
    assert.equal(m.euler,cavities?6:4)
    const p=m.positions,edges=new Set(),verts=new Set()
    for(let i=0;i<p.length;i+=9){
      const ids=[0,3,6].map(j=>p.subarray(i+j,i+j+3).join(','))
      for(let j=0;j<3;j++){
        const a=ids[j],b=ids[(j+1)%3]
        assert.notEqual(a,b)
        assert.ok(!edges.has(a+'/'+b))
        edges.add(a+'/'+b)
        verts.add(a)
      }
    }
    assert.equal(verts.size-p.length/18,m.euler)
    for(const edge of edges)assert.ok(edges.has(edge.split('/').reverse().join('/')))
  }
})

test('changing the number of loops needs distinct viewpoints and photo evidence at the rim',()=>{
  const slab=(kind)=>mesh(40,40,16,(x,y,z)=>{
    if(x<4 || x>36 || y>32 || z<6 || z>10)return false
    if(kind==='solid')return true
    if(kind==='gap' && x>16 && x<24 && y>19)return false
    return !(x>9 && x<31 && y>9 && y<26)
  })
  const gap=slab('gap'),ring=slab('ring'),solid=slab('solid')
  assert.equal(gap.euler,2)
  assert.equal(ring.euler,0)
  function photo(degrees,truth){
    const a=degrees*Math.PI/180,w=224,h=224
    const f=simulate([.48*Math.sin(a),.1,.48*Math.cos(a)],[0,.1,0],[],0,w,h,0)
    const depth=renderDepth(new View(f),truth.positions,w,h)
    return {...f,colors:Uint16Array.from(depth,d=>d?12:2500),gray:{w,h,data:Uint8Array.from(depth,d=>d?45:190)}}
  }
  const views=Array.from({length:13},(_,i)=>photo(i*6-36,ring))
  assert.ok(learnAppearance(views,gap).improves(ring))
  assert.equal(learnAppearance(Array(12).fill(views[6]),gap).improves(ring),false)
  const filled=views.map((_,i)=>photo(i*6-36,solid))
  // Sealing a loop is accepted only when the photos show no opening.
  assert.ok(learnAppearance(filled,ring).improves(solid))
  assert.equal(learnAppearance(views,ring).improves(gap),false)
  const vote=(f,old)=>{
    const view=new View(f),render=m=>renderDepth(view,m.positions,224,224)
    return openingWitness(view,render(old),render(ring))
  }
  assert.equal(vote(filled[6],solid),undefined)
  assert.equal(vote(views[6],ring),undefined)
  const votes=[0,6,12].map(i=>vote(views[i],gap))
  assert.ok(corroborated(votes))
  votes[0].center.x+=1
  assert.ok(!corroborated(votes))
})
