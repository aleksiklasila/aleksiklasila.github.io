// Runs in Chrome (tests/scale.test.mjs): the photo scale search on the GPU.
import {Vector3} from 'three'
import {View} from '../src/frame.ts'
import {simulate} from '../src/demo.ts'
import {photoScale} from '../src/scale.ts'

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


export async function main(){
  return {wrong:await photoScale(wall(-2.1),photos),right:await photoScale(wall(-2),photos)}
}
