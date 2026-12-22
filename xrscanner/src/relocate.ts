import {Matrix4,Vector3} from 'three'
import {View,type Frame} from './frame.ts'
import type {Ground} from './ground.ts'

const eye=new Matrix4(),p=new Vector3()
// Depth samples in the camera's own frame, a few hundred over the image.
export function glimpse(f:Frame,most=420){
  const view=new View({...f,pose:eye.elements.slice()}),step=Math.max(1,Math.floor(Math.sqrt(f.width*f.height/most))),out:number[]=[]
  for(let y=step>>1;y<f.height;y+=step)for(let x=step>>1;x<f.width;x+=step){
    const d=f.depth[y*f.width+x]
    if(!(d>.3 && d<4))continue
    view.point(x,y,d,p)
    out.push(p.x,p.y,p.z)
  }
  return out
}
// How well the room fits what the camera sees from this pose: samples on
// known surfaces minus those that contradict the scan, as a share
// of those it knows anything about. Seeing more of it is no merit.
export function agreement(points:number[],camera:Matrix4,ground:Ground){
  const m=camera.elements
  let sum=0,known=0
  for(let i=0;i<points.length;i+=3){
    const x=points[i],y=points[i+1],z=points[i+2]
    const e=ground.explains(m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14])
    if(e){sum+=e;known++}
  }
  const n=points.length/3||1
  return {score:known?sum/known:-1,known:known/n}
}
// Turn and shift about the camera, keeping gravity.
const turned=(c:Matrix4,yaw:number,x:number,y:number,z:number)=>{
  const at=new Vector3().setFromMatrixPosition(c)
  return new Matrix4().makeRotationY(yaw).multiply(c).setPosition(at.x+x,at.y+y,at.z+z)
}
// Fit a pose that is roughly right to the scan, from coarse steps to fine.
export function refine(points:number[],camera:Matrix4,ground:Ground,reach=.4,twist=.35){
  const first=agreement(points,camera,ground),home=new Vector3().setFromMatrixPosition(camera)
  // Look where the scan can judge, and don't wander off for nothing.
  const rate=(list:number[],c:Matrix4,a:number)=>{
    const s=agreement(list,c,ground)
    return s.known<.7*first.known?-1:s.score-.06*(Math.hypot(c.elements[12]-home.x,c.elements[14]-home.z)/reach+Math.abs(a)/twist)
  }
  let best=camera,score=first.score,spin=0
  // The full search looks at every third sample.
  const few:number[]=[]
  for(let i=0;i<points.length;i+=9)few.push(points[i],points[i+1],points[i+2])
  const start=best
  let rough=rate(few,start,0)
  const n=4
  for(let a=-n;a<=n;a++)for(let u=-n;u<=n;u++)for(let v=-n;v<=n;v++){
    const c=turned(start,a*twist/n,u*reach/n,0,v*reach/n),s=rate(few,c,a*twist/n)
    if(s>rough+.01){rough=s;best=c;spin=a*twist/n}
  }
  score=rate(points,best,spin)
  let size=reach/n/2,angle=twist/n/2
  for(let k=0;k<5;k++,size/=2,angle/=2){
    for(let again=0;again<3;again++){
      const from=best,turn=spin
      for(const [a,x,y,z] of [[angle,0,0,0],[-angle,0,0,0],[0,size,0,0],[0,-size,0,0],[0,0,size,0],[0,0,-size,0],[0,0,0,size],[0,0,0,-size]]){
        const c=turned(from,a,x,y,z),s=rate(points,c,turn+a)
        if(s>score+.001){score=s;best=c;spin=turn+a}
      }
      if(best===from)break
    }
  }
  return {camera:best,score}
}
// The poses jumped. Either the phone really moved while it couldn't see, or
// its coordinates changed under it. The room knows. moved is the camera going
// by the old coordinates, held the one that stayed where it was.
export function settle(f:Frame,ground:Ground,moved:Matrix4,held:Matrix4,gap:boolean){
  const points=glimpse(f),a=agreement(points,moved,ground),b=agreement(points,held,ground)
  const guess=gap?moved:held
  // Nothing scanned here.
  if(points.length<120 || a.known<.12 && b.known<.12)return guess
  // Two poses can fit alike, as over a bare floor.
  // A pose that hardly sees any of the scan proves little.
  for(const s of [a,b])s.score-=.8*Math.max(0,.5-s.known)
  const first=Math.abs(a.score-b.score)<.08?guess:a.score>b.score?moved:held
  const start=first===moved?a:b,fit=refine(points,first,ground)
  if(fit.score>start.score+.06)return fit.camera
  if(start.score>.5)return first
  // Neither fits. Look around the other one as well.
  const other=refine(points,first===moved?held:moved,ground)
  return other.score>.5?other.camera:guess
}
