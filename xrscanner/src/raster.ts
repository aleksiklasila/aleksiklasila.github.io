import {Matrix4} from 'three'
import type {View} from './frame.ts'
import {Heap,JOB_RENDER} from './kernels.ts'

// One-thread kernels for renders outside a fusion, such as on the page.
let renderHeap:Heap|undefined

// Rasterize the actual triangles at normalized view pixel centers. Keep
// the nearest fragment on each ray, even when it comes from a back face.
// The kernel (wasm/src/lib.rs render_depth) splits the rows between the
// heap's threads.
export function renderDepth(view:View,positions:Float32Array,width:number,height:number,heap=renderHeap??=new Heap(false)){
  const V=placeTriangles(heap,positions),O=heap.space('render-out',Math.max(4,width*height*4))
  renderInto(heap,V,Math.floor(positions.length/9),view,width,height,O)
  return new Float32Array(heap.buffer,O,width*height).slice()
}

// Copy triangles into the heap's render space for renderInto, as
// structure of arrays: every vertex's x, then every y, then every z.
export function placeTriangles(heap:Heap,positions:Float32Array){
  const n=3*Math.floor(positions.length/9),V=heap.space('render-positions',Math.max(4,12*n))
  const out=new Float32Array(heap.buffer,V,3*n)
  for(let i=0;i<n;i++){out[i]=positions[3*i];out[n+i]=positions[3*i+1];out[2*n+i]=positions[3*i+2]}
  return V
}

// Render into heap memory at `out` (f32, width × height).
export function renderInto(heap:Heap,positions:number,triangles:number,view:View,width:number,height:number,out:number){
  const M=heap.space('render-mvp',128)
  new Float64Array(heap.buffer,M,16).set(new Matrix4().fromArray(view.f.projection).multiply(view.toCamera).elements)
  new Float32Array(heap.buffer,out,width*height).fill(0)
  // One band per thread: every band sets up each triangle again. Bands
  // start on 64-byte lines (16 floats), so threads never share one.
  const line=16/gcd(16,width),rows=Math.max(line,Math.ceil(height/heap.threads/line)*line),chunks=Math.ceil(height/rows)
  heap.parallel(JOB_RENDER,[chunks,positions,triangles,M,width,height,out,rows],chunks)
}

const gcd=(a:number,b:number):number=>b?gcd(b,a%b):a
