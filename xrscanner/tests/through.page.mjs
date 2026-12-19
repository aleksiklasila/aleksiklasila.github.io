// Runs in Chrome (tests/through.test.mjs): an arch, or a solid block of the
// same outline, on a textured floor seen by a ring of photos. The masks fill
// the gap in both, as a segmenter does, so only the photos tell them apart.
import {Vector3} from 'three'
import {View} from '../src/frame.ts'
import {simulate} from '../src/demo.ts'
import {Heap} from '../src/kernels.ts'
import {gpuDevice,storage,readBack} from '../src/gpu.ts'
import {Backdrop} from '../src/through.ts'
import {supportPlane} from '../src/objects.ts'

const W=96,H=80,N=24
const texture=(x,z)=>Math.max(0,Math.min(255,Math.round(150+25*(Math.sin(17*x+3)+Math.sin(23*z)+Math.sin(13*x+19*z)))))
const floor=[-3,-.1,-3,3,0,3],block=[-.2,0,-.05,.2,.4,.05]
const arch=[[-.2,0,-.05,-.12,.4,.05],[.12,0,-.05,.2,.4,.05],[-.2,.32,-.05,.2,.4,.05]]

// The faces of boxes as triangles.
function mesh(boxes){
  const out=[]
  for(const b of boxes)for(let a=0;a<3;a++)for(const side of [0,3]){
    const u=(a+1)%3,v=(a+2)%3
    const corner=(i,j)=>{const p=[];p[a]=b[a+side];p[u]=b[u+i];p[v]=b[v+j];return p}
    out.push(...corner(0,0),...corner(3,0),...corner(3,3),...corner(0,0),...corner(3,3),...corner(0,3))
  }
  return new Float32Array(out)
}

async function run(d,boxes){
  const frames=[],p=new Vector3()
  const photos=d.createTexture({size:[W,H,N],format:'rgba8unorm',usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST})
  const masks=new Float32Array(4*N*W*H).fill(-1)
  for(let i=0;i<N;i++){
    const a=2*Math.PI*i/N,eye=[1.1*Math.sin(a),.75+.15*Math.cos(3*a),1.1*Math.cos(a)],target=[0,.15,0]
    const ground=simulate(eye,target,[floor],i,W,H,0),object=simulate(eye,target,boxes,i,W,H,0),filled=simulate(eye,target,[block],i,W,H,0)
    const view=new View(ground),rgba=new Uint8Array(4*W*H)
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const k=y*W+x,z=ground.depth[k]
      view.point(x,y,z||1,p)
      const value=object.depth[k]?20:z?texture(p.x,p.z):0
      rgba.set([value,value,value,255],4*k)
      if(filled.depth[k])masks[4*i*W*H+k]=1
    }
    d.queue.writeTexture({texture:photos,origin:[0,0,i]},rgba,{bytesPerRow:4*W},[W,H,1])
    frames.push(ground)
  }
  const step=.01,grid={nx:61,ny:51,nz:31,x:-.3,y:0,z:-.15,step,q:.9}
  const inside=(b,x,y,z)=>x>b[0] && x<b[3] && y>=b[1] && y<b[4] && z>b[2] && z<b[5]
  const at=f=>{for(let k=0,i=0;k<grid.nz;k++)for(let j=0;j<grid.ny;j++)for(let l=0;l<grid.nx;l++,i++)f(i,grid.x+l*step,j*step,grid.z+k*step)}
  const votes=new Float32Array(grid.nx*grid.ny*grid.nz)
  at((i,x,y,z)=>{votes[i]=inside(block,x,y,z)?1:0})
  const share=storage(d,votes.byteLength),stack=storage(d,masks.byteLength),sel=storage(d,4*N)
  d.queue.writeBuffer(share,0,votes);d.queue.writeBuffer(stack,0,masks)
  const ground=supportPlane(-3,-3,3,3,0,.1),join=b=>{const a=mesh(b),o=new Float32Array(a.length+ground.length);o.set(a);o.set(ground,a.length);return o}
  const solid=join([block]),open=join(arch)
  const backdrop=await Backdrop.create(d,new Heap(false),frames.map(f=>new View(f)),frames,photos,frames.map((_,i)=>i),d.createSampler({magFilter:'linear',minFilter:'linear'}),
    stack,sel,mesh([block]),ground,grid,{W,H,scale:4,mw:W,mh:H})
  const log=await backdrop.open(share),after=new Float32Array(await readBack(d,share,votes.byteLength))
  const gain=await backdrop.gain(solid,open)
  // Cleared shares of the gap's core and of the arch itself.
  let gap=0,gapOpen=0,body=0,bodyOpen=0
  at((i,x,y,z)=>{
    if(!votes[i])return
    const cleared=after[i]<grid.q
    if(arch.some(b=>inside(b,x,y,z))){body++;if(cleared)bodyOpen++}
    else if(Math.abs(x)<.1 && y<.28){gap++;if(cleared)gapOpen++}
  })
  backdrop.destroy();photos.destroy()
  for(const b of [share,stack,sel])b.destroy()
  return {log,gain,gap:gapOpen/gap,body:bodyOpen/body}
}

export async function main(){
  const d=await gpuDevice()
  return {arch:await run(d,arch),block:await run(d,[block])}
}
