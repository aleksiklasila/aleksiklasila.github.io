import {Matrix4, PerspectiveCamera,Vector3} from 'three'
import {View,type Frame} from './frame.ts'

// Synthetic depth source for the same scanner. All dimensions in meters.
export const chair=[
  [-.29,.43,-.255,.29,.49,.255],
  [-.29,.91,-.255,.29,1.01,-.195],
  [-.29,.52,-.255,.29,.56,-.195],
  [-.24,.34,-.23,.24,.43,-.19],
  [-.24,.34,.19,.24,.43,.23],
  ...[-1,1].flatMap(s=>[
    [s*.235-.034,0,.175,s*.235+.034,.43,.243],
    [s*.235-.034,0,-.25,s*.235+.034,1.01,-.182],
    [s*.235-.025,.14,-.2,s*.235+.025,.19,.2],
    [s*.235-.026,.34,-.2,s*.235+.026,.43,.2]
  ]),
  ...[-2,-1,0,1,2].map(n=>[n*.083-.021,.56,-.238,n*.083+.021,.91,-.195]),
  [-.67,-.05,-.62,.67,0,.62]
]
export function simulate(eye:number[],target:number[],boxes:number[][],time:number,width=128,height=112,noise=.002):Frame{
  const c=new PerspectiveCamera(55,width/height,.05,12)
  c.position.fromArray(eye)
  c.lookAt(new Vector3().fromArray(target))
  c.updateMatrixWorld()
  const f:Frame={time,width,height,depth:new Float32Array(width*height),pose:c.matrixWorld.toArray(),
    projection:c.projectionMatrix.toArray(),uv:new Matrix4().toArray()}
  const view=new View(f),dir=new Vector3()
  let seed=1+time
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    view.point(x,y,1,dir).sub(c.position)
    const ix=1/(dir.x||1e-10),iy=1/(dir.y||1e-10),iz=1/(dir.z||1e-10)
    let hit=Infinity
    for(const b of boxes){
      const x0=(b[0]-eye[0])*ix,x1=(b[3]-eye[0])*ix
      const y0=(b[1]-eye[1])*iy,y1=(b[4]-eye[1])*iy
      const z0=(b[2]-eye[2])*iz,z1=(b[5]-eye[2])*iz
      const near=Math.max(Math.min(x0,x1),Math.min(y0,y1),Math.min(z0,z1))
      if(near>0 && near<hit && near<=Math.min(Math.max(x0,x1),Math.max(y0,y1),Math.max(z0,z1)))hit=near
    }
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    if(isFinite(hit))f.depth[y*width+x]=hit+noise*(seed/2147483648-1)
  }
  return f
}
export const demoCount=40
export function demoFrame(index:number) {
  const angle=.62+index*Math.PI*2/demoCount
  return simulate([1.37*Math.sin(angle),1.02+.32*Math.cos(2*angle),1.37*Math.cos(angle)],[0,.46,0],chair,100*index)
}
