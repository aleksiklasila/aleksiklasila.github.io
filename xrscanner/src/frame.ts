import {Matrix4, Vector3} from 'three'
import {Heap,JOB_POINTS} from './kernels.ts'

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
  // Start tracking from this pose without requiring overlap with the old map.
  restart?: boolean
}

export function readFrame(time:number, view:XRView, info:XRCPUDepthInformation, format?:XRDepthDataFormat,maxSamples=Infinity,reuse?:ArrayBuffer):Frame {
  const {width:w,height:h,rawValueToMeters:scale,data} = info
  const buffer = format === 'float32' ? new Float32Array(data) : new Uint16Array(data)
  if (buffer.length !== w*h || !(scale>0)) throw new Error('Unsupported depth format')
  const ratio=Math.min(1,Math.sqrt(maxSamples/(w*h)))
  const width=Math.floor(w*ratio),height=Math.floor(h*ratio)
  // A buffer the worker is done with, so play leaves no garbage behind.
  const depth=reuse?.byteLength===4*width*height?new Float32Array(reuse):new Float32Array(width*height)
  if(ratio===1)for(let i=0;i<depth.length;i++)depth[i]=buffer[i]*scale
  else for(let y=0;y<height;y++){
    const row=Math.floor((y+.5)*h/height)*w
    for(let x=0;x<width;x++)depth[y*width+x]=buffer[row+Math.floor((x+.5)*w/width)]*scale
  }
  return {time,width,height,depth,pose:Array.from(view.transform.matrix),
    projection:Array.from(view.projectionMatrix),uv:Array.from(info.normDepthBufferFromNormView.matrix)}
}

export function validFrame(f:Frame,rolling=false) {
  return f && Number.isFinite(f.time) && Number.isInteger(f.width) && Number.isInteger(f.height)
    && f.width>=4 && f.height>=4 && f.width*f.height<=1024*1024
    && f.depth instanceof Float32Array && f.depth.length===f.width*f.height
    && [f.pose,f.projection,f.uv].every(m=>Array.isArray(m) && m.length===16 && m.every(Number.isFinite)
      && Math.abs(new Matrix4().fromArray(m).determinant())>1e-10)
    && f.pose.slice(12,15).every(n=>Math.abs(n)<(rolling?1e6:80))
}

let pointHeap:Heap|undefined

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
  private cached:{depth:Float32Array,points:Float64Array}[]=[]
  // World points of every pixel at the given depths, as View.point computes
  // them (kernel points in wasm/src/lib.rs), cached per depth array.
  points(depth=this.f.depth){
    const hit=this.cached.find(c=>c.depth===depth)
    if(hit)return hit.points
    const heap=pointHeap??=new Heap(false),n=depth.length
    const V=heap.space('view',50*8),D=heap.space('depth',n*4),O=heap.space('points',n*24)
    const buffer=heap.buffer,params=new Float64Array(buffer,V,50)
    params.set(this.toViewUV.elements,0)
    params.set(this.invProjection.elements,16)
    params.set(this.toWorld.elements,32)
    params[48]=this.f.width;params[49]=this.f.height
    new Float32Array(buffer,D,n).set(depth)
    heap.kernels.points(V,D,O)
    const points=new Float64Array(heap.buffer,O,n*3).slice()
    this.cached.unshift({depth,points})
    if(this.cached.length>3)this.cached.pop()
    return points
  }
  // World points of every pixel at the depth at address D, as f32 x, y and z
  // arrays at X, Y and Z of the heap (kernel frame_points, f32x4, bands of
  // whole cache lines on the threads).
  pointsInto(heap:Heap,D:number,X:number,Y:number,Z:number){
    const n=this.f.width*this.f.height
    const R=heap.space('points-record',50*8),record=new Float64Array(heap.buffer,R,50)
    record[0]=this.f.width;record[1]=this.f.height
    record.set(this.toViewUV.elements,2)
    record.set(this.invProjection.elements,18)
    record.set(this.toWorld.elements,34)
    const band=Math.ceil(n/heap.threads/16)*16,chunks=Math.ceil(n/band)
    heap.parallel(JOB_POINTS,[chunks,R,D,X,Y,Z,n,band],chunks)
  }
  // Three Matrix4.applyMatrix4 steps, inlined in the same order of operations.
  point(x:number,y:number,d:number,out=new Vector3()) {
    const a=this.toViewUV.elements,b=this.invProjection.elements,c=this.toWorld.elements
    const u=(x+.5)/this.f.width,v=(y+.5)/this.f.height
    let w=1/(a[3]*u+a[7]*v+a[11]*0+a[15])
    const s=2*((a[0]*u+a[4]*v+a[8]*0+a[12])*w)-1,t=1-2*((a[1]*u+a[5]*v+a[9]*0+a[13])*w)
    w=1/(b[3]*s+b[7]*t+b[11]*0+b[15])
    let px=(b[0]*s+b[4]*t+b[8]*0+b[12])*w,py=(b[1]*s+b[5]*t+b[9]*0+b[13])*w,pz=(b[2]*s+b[6]*t+b[10]*0+b[14])*w
    const k=-d/pz
    px*=k;py*=k;pz*=k
    w=1/(c[3]*px+c[7]*py+c[11]*pz+c[15])
    return out.set((c[0]*px+c[4]*py+c[8]*pz+c[12])*w,(c[1]*px+c[5]*py+c[9]*pz+c[13])*w,(c[2]*px+c[6]*py+c[10]*pz+c[14])*w)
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
