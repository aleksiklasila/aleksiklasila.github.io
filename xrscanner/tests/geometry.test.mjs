import test from 'node:test'
import assert from 'node:assert/strict'
import {chair,simulate} from '../src/demo.ts'
import {Fusion} from '../src/fusion.ts'
import {evaluate} from '../tools/validation.mjs'

function scene(i,noise=0){
  const a=.5+i*Math.PI*2/60
  const eye=[1.37*Math.sin(a),.92+.40*Math.cos(2*a),1.37*Math.cos(a)]
  return simulate(eye,[0,.46,0],chair,100*i,96,80,noise)
}

test('opposing free rays suppress only affected triangles and new support restores them',()=>{
  const m=new Fusion({cell:.02,robust:true,maxDepth:3})
  m.update(scene(0))
  const [id,b]=m.blocks.entries().next().value
  m.blocks.clear()
  m.blocks.set(id,b)
  b.support.fill(0)
  for(const k of [0,1,8,9]){
    b.support[k]=b.support[k+64]=12
    b.distance[k]=.01
    b.distance[k+64]=-.01
  }
  const original=m.mesh(id,b)
  assert.equal(original.positions.length,18)
  // Only one of the two triangles uses the vertical edge at x=1,y=0.
  // Even a long sweep and a quarter turn do not show space on both sides.
  for(let n=0;n<12;n++)assert.equal(b.observeFree(65,0,0,1),0)
  assert.equal(b.observeFree(65,1,0,0),0)
  assert.deepEqual(m.mesh(id,b),original)
  assert.ok(b.observeFree(65,0,0,-1))
  assert.equal(m.mesh(id,b).positions.length,9)
  assert.equal(b.distance[65],Math.fround(-.01))
  for(let n=0;n<5;n++)b.observeSurface(65)
  assert.deepEqual(m.mesh(id,b),original)

  // Clearing and rebuilding the sample must discard its old directions.
  for(let n=0;n<12;n++)b.miss(65,1,true)
  assert.equal(b.support[65],0)
  b.support[65]=12
  for(let n=0;n<9;n++)assert.equal(b.observeFree(65,0,n%2?1:-1,0),0)
  assert.ok(b.observeFree(65,0,1,0))
})

test('a partial cell emits triangles only between observed edge endpoints',()=>{
  const m=new Fusion({cell:.02,robust:true,maxDepth:3})
  m.update(scene(0))
  const [id,b]=m.blocks.entries().next().value
  m.blocks.clear()
  m.blocks.set(id,b)
  b.support.fill(0)
  // Two parallel layers bracket the middle of one cell. Leave one
  // vertical edge unobserved, with unusable values in its storage.
  for(const k of [0,8,9]){
    b.support[k]=b.support[k+64]=6
    b.distance[k]=.01
    b.distance[k+64]=-.01
  }
  b.distance[1]=b.distance[65]=NaN
  const patch=m.mesh(id,b)
  assert.equal(patch.positions.length,9)
  assert.ok(patch.positions.every(Number.isFinite))
  for(let i=2;i<9;i+=3)assert.ok(Math.abs(patch.positions[i]-(b.z*8+.5)*.02)<1e-6)
  assert.equal(patch.stats[0],6)
  m.options.consistency=false
  assert.equal(m.mesh(id,b).positions.length,0)
  m.options.consistency=true
  // Observed corners (two views) are enough to close the gap; a corner
  // seen once makes a third unknown corner and no face.
  b.support[0]=2
  assert.equal(m.mesh(id,b).positions.length,9)
  b.support[0]=1
  assert.equal(m.mesh(id,b).positions.length,0)
  b.support[0]=5
  // A complete cell still uses the normal two-observation minimum.
  b.distance[1]=.01
  b.distance[65]=-.01
  b.support[1]=b.support[65]=2
  assert.equal(m.mesh(id,b).positions.length,18)
})

// Model mixed foreground/background samples and a bias that persists for
// several updates. Only corrupt the training frames, never the references.
function corrupt(f){
  const raw=f.depth.slice(),w=f.width
  for(let i=0;i<raw.length;i++){
    const d=raw[i]
    if(!d)continue
    let sum=0,n=0
    for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++){
      const v=raw[i+j*w+k]
      if(v && i%w+k>=0 && i%w+k<w){sum+=v;n++}
    }
    f.depth[i]=.6*d+.4*sum/n+.022*Math.sin(f.time/390+i%w/12)
  }
  return f
}

test('noisy chair matches clean rays between training poses and incremental patches stay current',()=>{
  const m=new Fusion({cell:.02,robust:true,maxDepth:3})
  const patches=new Map()
  for(let i=0;i<60;i++){
    const r=m.update(corrupt(scene(i,.01)))
    assert.equal(r.state,'ok')
    for(const p of r.patches){
      if(p.positions.length)patches.set(p.id,p)
      else patches.delete(p.id)
    }
    // Rebuild every block independently of the dependency mask, including
    // borders where one corner changes cells in up to eight adjacent blocks.
    if(i%15===14){
      let total=0
      for(const [id,b] of m.blocks){
        const fresh=m.mesh(id,b)
        if(fresh.positions.length){
          total+=fresh.positions.length/9
          assert.deepEqual(patches.get(id),fresh)
        }else assert.ok(!patches.has(id))
      }
      assert.equal(total,r.triangles)
    }
  }
  const frames=Array.from({length:12},(_,k)=>({id:k,f:scene(k*5+.5)}))
  const result=evaluate(patches.values(),frames,3)
  assert.ok(result.coveragePct>=97)
  assert.ok(result.within10cmPct>=94)
  assert.ok(result.p95AbsCm!==null && result.p95AbsCm<4.5)
})
