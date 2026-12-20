// Runs in Chrome (tests/smooth.test.mjs): a ball whose field has noise, a
// trench one voxel wide as a photo's border leaves, and a thin flake.
import {gpuDevice,storage,readBack} from '../src/gpu.ts'
import {Smoother} from '../src/smooth.ts'

export async function main(){
  const d=await gpuDevice(),n=48,c=23.5,r=14,field=new Float32Array(n**3)
  let seed=1
  const random=()=>(seed=seed*16807%2147483647)/2147483647-.5
  for(let z=0,i=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++,i++){
    let f=Math.hypot(x-c,y-c,z-c)-r+random()
    if(x===24 && y>30)f=Math.max(f,.5)
    if(y===24 && x>36 && x<46 && Math.abs(z-c)<5)f=Math.min(f,-.5)
    field[i]=f
  }
  const source=storage(d,4*n**3)
  d.queue.writeBuffer(source,0,field)
  const smoother=new Smoother(d,source,n,n,n)
  const measure=f=>{
    let trench=0,flake=0,volume=0,off=0,near=0
    for(let z=0,i=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++,i++){
      const e=Math.hypot(x-c,y-c,z-c)-r
      volume+=f[i]<0
      if(x===24 && y>30 && e<-1.5)trench+=f[i]>=0
      if(y===24 && x>40 && x<46 && Math.abs(z-c)<5)flake+=f[i]<0
      if(Math.abs(e)<1){near++;off+=Math.abs(f[i]-e)}
    }
    return {trench,flake,volume:volume/(4/3*Math.PI*r**3),off:off/near}
  }
  const out={before:measure(field)}
  for(const lambda of [4,1]){smoother.solve(lambda);out['after'+lambda]=measure(new Float32Array(await readBack(d,smoother.result,4*n**3)))}
  smoother.destroy();source.destroy()
  return out
}
