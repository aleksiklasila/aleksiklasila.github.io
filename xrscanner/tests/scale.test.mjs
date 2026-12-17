import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {View} from '../src/frame.ts'
import {simulate} from '../src/demo.ts'
import {photoScale} from '../src/scale.ts'
import {Fusion} from '../src/fusion.ts'

// A textured wall at 2 m seen by a sideways sweep of photos, with the
// pixel mapping the kernels use (pixel centers, rows downward).
const texture=(x,y)=>Math.max(0,Math.min(255,Math.round(128+30*(Math.sin(37*x+3)+Math.sin(53*y)+Math.sin(29*x+41*y)+Math.sin(61*x-23*y)))))
function photo(i,w=96,h=128){
  const f=simulate([i*.04,0,0],[i*.04,0,-2],[],i,w,h)
  const view=new View(f),eye=new Vector3().fromArray([i*.04,0,0]),dir=new Vector3()
  const data=new Uint8Array(w*h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    dir.set(2*(x+.5)/w-1,1-2*(y+.5)/h,.5).applyMatrix4(view.invProjection).applyMatrix4(view.toWorld).sub(eye)
    const t=-2/dir.z
    data[y*w+x]=texture(eye.x+t*dir.x,eye.y+t*dir.y)
  }
  return {...f,id:i,gray:{w,h,data}}
}
const wall=z=>new Float32Array([-2,-2,z, 4,-2,z, 4,2,z, -2,-2,z, 4,2,z, -2,2,z])
const photos=Array.from({length:30},(_,i)=>photo(i))

test('photos recover a whole-recording depth scale and keep a right one',()=>{
  const wrong=photoScale(wall(-2.1),photos)
  assert.ok(wrong.t>=2)
  assert.ok(Math.abs(wrong.scale-2/2.1)<.004,String(wrong.scale))
  const right=photoScale(wall(-2),photos)
  assert.ok(Math.abs(right.estimate-1)<.004,String(right.estimate))
  assert.equal(right.scale,undefined)
})

test('a depth scale applies to every fused depth map',()=>{
  const fuse=depthScale=>{
    const map=new Fusion({cell:.02,maxDepth:4,robust:true,depthScale}),z=[]
    for(let i=0;i<6;i++)for(const p of map.update(simulate([i*.04,0,0],[i*.04,0,-2],[[-.65,-.55,-2.05,.65,.55,-2]],100*i,96,80)).patches)
      for(let k=2;k<p.positions.length;k+=3)z.push(p.positions[k])
    z.sort((a,b)=>a-b)
    return z[z.length>>1]
  }
  assert.ok(Math.abs(fuse(undefined)+2)<.02)
  assert.ok(Math.abs(fuse(.9)+1.8)<.02)
})
