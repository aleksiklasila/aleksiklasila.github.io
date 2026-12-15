import {Matrix4} from 'three'
import type {View} from './frame.ts'

// Rasterize the actual triangles at normalized view pixel centers. Keep
// the nearest fragment on each ray, even when it comes from a back face.
export function renderDepth(view:View,positions:Float32Array,width:number,height:number){
  const m=new Matrix4().fromArray(view.f.projection).multiply(view.toCamera).elements
  const depth=new Float32Array(width*height)
  const x=[],y=[],inv=[]
  for(let i=0;i<positions.length;i+=9){
    for(let j=0;j<3;j++){
      const k=i+j*3,X=positions[k],Y=positions[k+1],Z=positions[k+2]
      inv[j]=1/(m[3]*X+m[7]*Y+m[11]*Z+m[15])
      x[j]=width*.5*(1+(m[0]*X+m[4]*Y+m[8]*Z+m[12])*inv[j])-.5
      y[j]=height*.5*(1-(m[1]*X+m[5]*Y+m[9]*Z+m[13])*inv[j])-.5
    }
    if(Math.min(inv[0],inv[1],inv[2])<=0 || Math.max(inv[0],inv[1],inv[2])>10)continue
    const x0=Math.max(0,Math.ceil(Math.min(x[0],x[1],x[2])))
    const x1=Math.min(width-1,Math.floor(Math.max(x[0],x[1],x[2])))
    if(x1<x0)continue
    const y0=Math.max(0,Math.ceil(Math.min(y[0],y[1],y[2])))
    const y1=Math.min(height-1,Math.floor(Math.max(y[0],y[1],y[2])))
    if(y1<y0)continue
    const ax=x[1]-x[0],ay=y[1]-y[0],bx=x[2]-x[0],by=y[2]-y[0]
    const det=ax*by-bx*ay
    if(Math.abs(det)<1e-8)continue
    for(let v=y0;v<=y1;v++)for(let u=x0;u<=x1;u++){
      const a=((u-x[0])*by-(v-y[0])*bx)/det
      const b=((v-y[0])*ax-(u-x[0])*ay)/det
      if(a< -1e-6||b< -1e-6||a+b>1.000001)continue
      const z=1/((1-a-b)*inv[0]+a*inv[1]+b*inv[2])
      const ix=v*width+u
      if(!depth[ix] || z<depth[ix])depth[ix]=z
    }
  }
  return depth
}
