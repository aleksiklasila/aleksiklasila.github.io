// Runs in Chrome (tests/mvs.test.mjs): photo points on the GPU for a
// textured wall at 2 m seen by a sideways sweep of photos (as in
// scale.test.mjs), with a mesh that places it right or 40 cm too far back.
import {Vector3} from 'three'
import {View} from '../src/frame.ts'
import {simulate} from '../src/demo.ts'
import {photoPoints} from '../src/mvs.ts'
import {Heap} from '../src/kernels.ts'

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
const wall=z=>new Float32Array([-3,-3,z, 4,-3,z, 4,3,z, -3,-3,z, 4,3,z, -3,3,z])

export async function main(){
  const photos=Array.from({length:30},(_,i)=>photo(i)),heap=new Heap(false)
  const back=await photoPoints(wall(-2.4),photos,.05,heap)
  const n=back.length/3,z=Array.from(back.subarray(2*n)).sort((a,b)=>a-b)
  const right=await photoPoints(wall(-2),photos,.05,heap)
  return {n,median:z[n>>1],q10:z[Math.floor(.1*n)],q90:z[Math.floor(.9*n)],right:right.length/3}
}
