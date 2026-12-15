import {Matrix4, Vector3} from 'three'

export interface Frame {
  time: number
  width: number
  height: number
  // Meters along negative camera Z, zero for missing data.
  depth: Float32Array
  pose: number[]
  projection: number[]
  uv: number[]
  interrupted?: boolean
}

export function readFrame(time:number, view:XRView, info:XRCPUDepthInformation, format?:XRDepthDataFormat):Frame {
  const {width,height,rawValueToMeters:scale,data} = info
  const buffer = format === 'float32' ? new Float32Array(data) : new Uint16Array(data)
  if (buffer.length !== width*height || !(scale>0)) throw new Error('Unsupported depth format')
  const depth = new Float32Array(buffer.length)
  for(let i=0;i<depth.length;i++) depth[i] = buffer[i]*scale
  return {time,width,height,depth,pose:Array.from(view.transform.matrix),
    projection:Array.from(view.projectionMatrix),uv:Array.from(info.normDepthBufferFromNormView.matrix)}
}

export function validFrame(f:Frame) {
  return f && Number.isFinite(f.time) && Number.isInteger(f.width) && Number.isInteger(f.height)
    && f.width>=4 && f.height>=4 && f.width*f.height<=1024*1024
    && f.depth instanceof Float32Array && f.depth.length===f.width*f.height
    && [f.pose,f.projection,f.uv].every(m=>Array.isArray(m) && m.length===16 && m.every(Number.isFinite)
      && Math.abs(new Matrix4().fromArray(m).determinant())>1e-10)
    && f.pose.slice(12,15).every(n=>Math.abs(n)<80)
}

export class View {
  f: Frame
  toCamera: Matrix4
  toWorld: Matrix4
  invProjection: Matrix4
  toViewUV: Matrix4
  origin: Vector3
  constructor(f:Frame) {
    this.f=f
    this.toWorld=new Matrix4().fromArray(f.pose)
    this.toCamera=this.toWorld.clone().invert()
    this.invProjection=new Matrix4().fromArray(f.projection).invert()
    this.toViewUV=new Matrix4().fromArray(f.uv).invert()
    this.origin=new Vector3().setFromMatrixPosition(this.toWorld)
  }
  point(x:number,y:number,d:number,out=new Vector3()) {
    out.set((x+.5)/this.f.width,(y+.5)/this.f.height,0).applyMatrix4(this.toViewUV)
    out.set(2*out.x-1,1-2*out.y,0).applyMatrix4(this.invProjection)
    return out.multiplyScalar(-d/out.z).applyMatrix4(this.toWorld)
  }
  // Input in camera space. Normalize from clip space before applying WebXR's UV transform.
  pixel(x:number,y:number,z:number) {
    const {projection:p,uv:m,width:w,height:h}=this.f
    const u=.5*(1+(p[0]*x+p[4]*y)/-z-p[8])
    const v=.5*(1-(p[1]*x+p[5]*y)/-z+p[9])
    const i=(u*m[0]+v*m[4]+m[12])*w, j=(u*m[1]+v*m[5]+m[13])*h
    return i>=0 && j>=0 && i<w && j<h ? Math.floor(j)*w+Math.floor(i) : -1
  }
  center() {
    const i=this.pixel(0,0,-1)
    return i<0?0:this.f.depth[i]
  }
}

export function compare(meters:number,referenceCm:number){
  if(!(referenceCm>0 && Number.isFinite(referenceCm))) return null
  const cm=meters*100-referenceCm
  return {cm,percent:100*cm/referenceCm}
}

// Cross-check direct buffer indexing against the browser's own sampling path.
// Neither path is an independent physical measurement.
export function checkSampling(f:Frame, info:XRCPUDepthInformation){
  const view=new View(f)
  let compared=0, mismatches=0, maxDeltaM=0
  for(const u of [.173,.5,.827])for(const v of [.239,.5,.761]){
    const ray=new Vector3(2*u-1,1-2*v,0).applyMatrix4(view.invProjection)
    const i=view.pixel(ray.x,ray.y,ray.z)
    if(i<0)continue
    const d=info.getDepthInMeters(u,v)
    if(!Number.isFinite(d)||!d)continue
    const delta=Math.abs(d-f.depth[i])
    compared++
    if(delta>.003)mismatches++
    maxDeltaM=Math.max(maxDeltaM,delta)
  }
  return {compared,mismatches,maxDeltaM}
}

// Compact, local-only test captures. Each record has a JSON header then float depth in meters.
export function encodeFrames(frames:Frame[]) {
  const parts:BlobPart[]=['XRD1']
  for(const {depth,...meta} of frames) {
    const header=new TextEncoder().encode(JSON.stringify(meta))
    parts.push(new Uint32Array([header.length]),header,depth.slice())
  }
  return new Blob(parts,{type:'application/octet-stream'})
}
export function decodeFrames(data:ArrayBuffer){
  const reader=new DataView(data), decoder=new TextDecoder()
  if(data.byteLength>48*1024**2 || decoder.decode(data.slice(0,4))!=='XRD1') throw Error('Invalid capture')
  const frames:Frame[]=[]
  let offset=4
  while(offset<data.byteLength){
    const len=reader.getUint32(offset,true)
    offset+=4
    if(len>4096 || frames.length>=500) throw Error('Invalid header')
    const m=JSON.parse(decoder.decode(data.slice(offset,offset+len)))
    offset+=len
    const end=offset+4*m.width*m.height
    const f={...m,depth:new Float32Array(data.slice(offset,end))}
    if(!validFrame(f)) throw Error('Invalid depth frame')
    frames.push(f)
    offset=end
  }
  if(!frames.length) throw Error('Empty capture')
  return frames
}
