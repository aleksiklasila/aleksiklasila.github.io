import {kernelsWasm} from './kernels_bin.ts'

// The Rust kernels (wasm/src/lib.rs). Each fusion gets its own memory:
// voxel blocks and frame inputs are allocated in it and passed to the
// kernels by address. Where shared memory is available (a cross-origin
// isolated page, or node) helper threads run the same module over that
// memory, each instance with its own stack, and split the per-block and
// per-pixel loops between them. Every chunk writes only its own outputs,
// so the result does not depend on the number of threads.
export interface Exports {
  __stack_pointer:WebAssembly.Global
  __heap_base:WebAssembly.Global
  integrate(tables:number,params:number,depth:number,clearTo:number,confirmed:number,labels:number,incidence:number,
    planes:number,list:number,n:number,out:number):void
  mesh(tables:number,blocks:number,ox:number,oy:number,oz:number,cell:number,partial:number,fitted:number,
    positions:number,stats:number):number
  points(view:number,depth:number,out:number):void
  frame_points(record:number,depth:number,x:number,y:number,z:number,from:number,to:number):void
  chart_search(map:number,width:number,height:number,u:number,v:number,levels:number,n:number,evidence:number,turns:number,stride:number,step:number,keep:number,given:number,scratch:number,out:number):number
  chart_fit(map:number,heights:number,width:number,height:number,left:number,near:number,pitch:number,own:number,n:number,x:number,y:number,z:number,cos:number,sin:number,out:number):void
  alike(a:number,na:number,b:number,nb:number,to:number,first:number,from:number,low:number):void
  look_gray(rgba:number,pixels:number,out:number):void
  look_corners(gray:number,width:number,height:number,cell:number,scratch:number,out:number):number
  look_sums(gray:number,width:number,height:number,out:number):void
  look_code(sums:number,width:number,height:number,pattern:number,x:number,y:number,ux:number,uy:number,r:number,code:number):number
  game_columns(depth:number,x:number,y:number,z:number,width:number,height:number,r:number,view:number,range:number,keys:number,hash:number,out:number,most:number):number
  game_air(depth:number,x:number,y:number,z:number,width:number,height:number,r:number,view:number,range:number,
    ox:number,oy:number,oz:number,focus:number,nfocus:number,keys:number,hash:number,out:number,most:number):number
  frame_smooth(source:number,out:number,width:number,height:number,from:number,to:number):void
  frame_incidence(record:number,from:number,to:number):void
  frame_blocks(record:number):number
  frame_visit(record:number):number
  align_check(record:number,from:number,to:number,out:number):void
  detail_field(grid:number,refs:number,nrefs:number,field:number,support:number,from:number,to:number):void
  votes(x:number,y:number,z:number,depth:number,pixels:number,refs:number,nrefs:number,step:number,far:number,enough:number,out:number,from:number,to:number):number
  voxel_observe_free(tables:number,block:number,i:number,x:number,y:number,z:number):number
  voxel_observe_surface(block:number,i:number):void
  voxel_miss(tables:number,block:number,i:number,clearance:number,multi:number,stableVariance:number):number
  vis_scale(record:number,view:number,scratch:number):void
  visibility(record:number,from:number,to:number):number
  snap_planes(record:number,from:number,to:number):void
  render_depth(positions:number,triangles:number,mvp:number,width:number,height:number,out:number,from:number,to:number):void
  mvs_splat(view:number,points:number,n:number,depth:number,zbuf:number,tol:number):number
  open_regions(record:number):number
  align_outline(mask:number,bins:number,w:number,h:number,least:number,out:number):void
  drop_strays(mask:number,bins:number,least:number,w:number,h:number,state:number,queue:number):number
  close_holes(mask:number,residual:number,threshold:number,w:number,h:number,state:number,queue:number):number
  prompt_points(object:number,map:number,w:number,h:number,most:number,least:number,scratch:number,out:number):number
  part_seed(depth:number,evidence:number,nx:number,ny:number,nz:number,q:number,far:number,queue:number,out:number):number
  merge_tracks(masks:number,tracks:number,views:number,cells:number,agree:number,out:number):number
  outline_distance(mask:number,w:number,h:number,out:number,scratch:number):void
  slice_distance(field:number,nx:number,ny:number,nz:number,out:number,scratch:number):number
  halve_field(src:number,nx:number,ny:number,nz:number,out:number):void
  smooth_levels(src:number,nx:number,ny:number,nz:number,out:number,levels:number):void
  hollow_field(field:number,distance:number,nx:number,ny:number,nz:number,wall:number,h:number,gain:number,out:number,above:number):void
}

const maxPages=16384 // 1 GiB, the module's declared maximum
const stackBytes=262144
const modules=new Map<boolean,WebAssembly.Module>()
// The module imports a plain memory. For shared memory the import's limits
// flags are patched to shared (3: a maximum and shared).
export function kernelModule(shared:boolean){
  let module=modules.get(shared)
  if(module)return module
  const text=atob(kernelsWasm),bytes=new Uint8Array(text.length)
  for(let i=0;i<text.length;i++)bytes[i]=text.charCodeAt(i)
  if(shared)shareMemoryImport(bytes)
  module=new WebAssembly.Module(bytes)
  modules.set(shared,module)
  return module
}
function shareMemoryImport(bytes:Uint8Array){
  const leb=(o:number)=>{let v=0,s=0,c;do{c=bytes[o++];v+=(c&127)*2**s;s+=7}while(c&128);return [v,o]}
  for(let o=8;o<bytes.length;){
    const id=bytes[o],[size,body]=leb(o+1)
    if(id===2){
      let [count,q]=leb(body)
      for(let i=0;i<count;i++){
        const [ml,a]=leb(q);q=a+ml
        const [nl,b]=leb(q);q=b+nl
        const kind=bytes[q++]
        if(kind===2){
          if(bytes[q]!==1)throw new Error('kernels: unexpected memory limits '+bytes[q])
          bytes[q]=3
          return
        }
        if(kind===0)q=leb(q)[1]
        else if(kind===1){q++;const f=bytes[q++];q=leb(q)[1];if(f&1)q=leb(q)[1]}
        else if(kind===3)q+=2
      }
    }
    o=body+size
  }
  throw new Error('kernels: no memory import')
}
export function instantiate(memory:WebAssembly.Memory,shared:boolean){
  return new WebAssembly.Instance(kernelModule(shared),{env:{memory}}).exports as unknown as Exports
}

// Byte offsets of the tables in the kernels' table block (lib.rs T_*).
export const TABLE_TRI=0,TABLE_TRICORNERS=16384,TABLE_PARTIAL=20480,TABLE_OWNER=22528,TABLE_SAMPLE=26624,
  TABLE_AFFECTED=34816,TABLE_EDGES=35328,TABLE_CORNERS=35352,TABLE_BYTES=35376
// A voxel block: distance, weight and variance (f32), support and misses
// (u8), free-space evidence (u16), 512 voxels each.
export const BLOCK_BYTES=8192

// Helper threads, set up once per worker before any fusion starts.
export type HelperFactory=()=>{postMessage(message:unknown):void}
let helperFactory:HelperFactory|undefined,helperCount=0
export function useHelpers(factory:HelperFactory,count:number){helperFactory=factory;helperCount=count}
const sharedAvailable=()=>typeof SharedArrayBuffer==='function' && (globalThis as {crossOriginIsolated?:boolean}).crossOriginIsolated!==false

// Control words (Int32) of a parallel job. NEXT holds the generation in its
// high bits and the next chunk in its low 20 bits, so a thread that is late
// for one job can never claim a chunk of the next.
export const CTL_GEN=0,CTL_NEXT=1,CTL_DONE=2,CTL_ARENA=3,CTL_WORDS=16
export const JOB_INTEGRATE=1,JOB_VOTES=2,JOB_MESH=3,JOB_DETAIL=4,JOB_RENDER=5,JOB_VIS_SCALE=6,JOB_VIS=7,JOB_SNAP=8,JOB_POINTS=9,JOB_SMOOTH=10,JOB_INCIDENCE=11,JOB_ALIGN=12
export const ARGS=32 // f64 job arguments after the control words

export class Heap {
  readonly kernels:Exports
  readonly memory:WebAssembly.Memory
  readonly shared:boolean
  readonly threads:number
  private top:number
  private scratch=new Map<string,{ptr:number,bytes:number}>()
  private copies=new WeakMap<Float32Array,number>()
  private control=0
  private generation=0
  // Called after the memory grows: typed views into the old buffer are detached.
  onGrow?:()=>void
  // threads=false: one thread, for small utility work outside fusion.
  constructor(threads=true){
    this.shared=threads && !!helperFactory && helperCount>0 && sharedAvailable()
    this.memory=new WebAssembly.Memory({initial:32,maximum:maxPages,...(this.shared?{shared:true}:{})})
    this.kernels=instantiate(this.memory,this.shared)
    this.top=this.kernels.__heap_base.value as number
    this.threads=1
    if(this.shared){
      this.control=this.alloc(CTL_WORDS*4+ARGS*8)
      for(let h=0;h<helperCount;h++){
        const stack=this.alloc(stackBytes)
        helperFactory!().postMessage({memory:this.memory,control:this.control,stack:stack+stackBytes,
          scratch:this.alloc(meshScratchBytes)})
      }
      this.threads=1+helperCount
    }
  }
  get buffer(){return this.memory.buffer}
  alloc(bytes:number){
    // Cache-line aligned, so that buffers of different threads never share a line.
    const ptr=(this.top+63)&~63
    const end=ptr+bytes,have=this.buffer.byteLength
    if(end>have){
      // Grow geometrically: blocks are allocated one at a time.
      const pages=Math.ceil((Math.max(end,have*1.5)-have)/65536)
      this.memory.grow(pages)
      this.onGrow?.()
    }
    this.top=end
    return ptr
  }
  // A lasting copy of an array that does not change, made once.
  copy(array:Float32Array){
    let ptr=this.copies.get(array)
    if(ptr===undefined){
      ptr=this.alloc(array.byteLength)
      new Float32Array(this.buffer,ptr,array.length).set(array)
      this.copies.set(array,ptr)
    }
    return ptr
  }
  // Reusable per-frame space, by name. Get typed views only after every
  // allocation of the call, since one can grow the memory.
  space(name:string,bytes:number){
    const s=this.scratch.get(name)
    if(s && s.bytes>=bytes)return s.ptr
    // This is a bump allocator. Growing by just one block or triangle every
    // time the live high-water mark changes would strand every prior buffer.
    if(s)bytes=Math.max(bytes,Math.ceil(s.bytes*1.5))
    const ptr=this.alloc(bytes)
    this.scratch.set(name,{ptr,bytes})
    return ptr
  }
  // Run `chunks` chunks of a job on every thread, this one included, and
  // return when all are done. Without helpers this is a plain loop.
  parallel(kind:number,args:number[],chunks:number,arena=0){
    if(!this.shared){
      for(let k=0;k<chunks;k++)runChunk(this.kernels,this.buffer,kind,args,k,undefined)
      return
    }
    const ctl=new Int32Array(this.buffer,this.control,CTL_WORDS)
    const gen=this.generation=(this.generation+1)&4095
    // A helper that woke late for the previous job may still be reading its
    // arguments. Close that job's claims first (the new generation with every
    // chunk taken), so such a helper can never claim a chunk with arguments
    // torn between two jobs.
    Atomics.store(ctl,CTL_NEXT,gen<<20|0xfffff)
    new Float64Array(this.buffer,this.control+CTL_WORDS*4,ARGS).set(args)
    Atomics.store(ctl,CTL_DONE,0)
    Atomics.store(ctl,CTL_ARENA,arena)
    Atomics.store(ctl,CTL_NEXT,gen<<20)
    Atomics.store(ctl,CTL_GEN,gen|kind<<12)
    Atomics.notify(ctl,CTL_GEN)
    work(this.kernels,this.memory,ctl,this.control,gen,kind,undefined)
    for(;;){
      const done=Atomics.load(ctl,CTL_DONE)
      if(done>=chunks)break
      Atomics.wait(ctl,CTL_DONE,done,50)
    }
  }
}
export const meshScratchBytes=512*5*3*(3+2)*4

// Claim and run chunks of the current job until none are left.
export function work(kernels:Exports,memory:WebAssembly.Memory,ctl:Int32Array,control:number,gen:number,kind:number,scratch:number|undefined){
  const args=Array.from(new Float64Array(memory.buffer,control+CTL_WORDS*4,ARGS))
  const chunks=args[0]
  for(;;){
    const next=Atomics.load(ctl,CTL_NEXT)
    if(next>>>20!==gen || (next&0xfffff)>=chunks)return
    if(Atomics.compareExchange(ctl,CTL_NEXT,next,next+1)!==next)continue
    runChunk(kernels,memory.buffer,kind,args,next&0xfffff,scratch,ctl)
    Atomics.add(ctl,CTL_DONE,1)
    Atomics.notify(ctl,CTL_DONE)
  }
}

// args[0] is always the chunk count; the rest depend on the job.
export function runChunk(k:Exports,buffer:ArrayBuffer|SharedArrayBuffer,kind:number,a:number[],chunk:number,
    scratch:number|undefined,ctl?:Int32Array){
  if(kind===JOB_INTEGRATE){
    // tables, params, depth, clear, confirmed, labels, incidence, planes, list, n, out, size
    const [,t,P,D,C,K,L,I,S,T,n,O,size]=a,from=chunk*size,count=Math.min(size,n-from)
    if(count>0)k.integrate(t,P,D,C,K,L,I,S,T+20*from,count,O+from)
  }else if(kind===JOB_VOTES){
    // x, y, z, depth, pixels, refs, nrefs, step, far, enough, out, measurements per chunk
    const [,X,Y,Z,D,n,R,nr,step,far,enough,O,size]=a
    k.votes(X,Y,Z,D,n,R,nr,step,far,enough,O,chunk*size,(chunk+1)*size)
  }else if(kind===JOB_RENDER){
    // positions, triangles, mvp, width, height, out, rows per chunk
    const [,V,n,M,w,h,O,rows]=a
    k.render_depth(V,n,M,w,h,O,chunk*rows,Math.min(h,(chunk+1)*rows))
  }else if(kind===JOB_VIS_SCALE){
    // record, scratch, scratch bytes per older view: one older view per chunk
    const [,R,S,stride]=a
    k.vis_scale(R,chunk,S+stride*chunk)
  }else if(kind===JOB_POINTS){
    // record, depth, x, y, z, pixels, pixels per band
    const [,R,D,X,Y,Z,n,band]=a
    k.frame_points(R,D,X,Y,Z,chunk*band,Math.min(n,(chunk+1)*band))
  }else if(kind===JOB_SMOOTH){
    // source, out, width, height, rows per band
    const [,S,O,w,h,band]=a
    k.frame_smooth(S,O,w,h,chunk*band,Math.min(h,(chunk+1)*band))
  }else if(kind===JOB_INCIDENCE){
    // record, height, rows per band
    const [,R,h,band]=a
    k.frame_incidence(R,chunk*band,Math.min(h,(chunk+1)*band))
  }else if(kind===JOB_ALIGN){
    // record, blocks, blocks per chunk, out (one cache line per chunk)
    const [,R,n,per,O]=a
    k.align_check(R,chunk*per,Math.min(n,(chunk+1)*per),O+64*chunk)
  }else if(kind===JOB_SNAP){
    // record, rows per band
    const [,R,band]=a
    k.snap_planes(R,chunk*band,(chunk+1)*band)
  }else if(kind===JOB_VIS){
    // record, pixels per band, out (one cache line per band)
    const [,R,band,O]=a
    new Uint32Array(buffer,O+64*chunk,1)[0]=k.visibility(R,chunk*band,(chunk+1)*band)
  }else if(kind===JOB_DETAIL){
    // grid, refs, count, field, support: one z-slice per chunk
    const [,G,R,n,F,S]=a
    k.detail_field(G,R,n,F,S,chunk,chunk+1)
  }else if(kind===JOB_MESH){
    // tables, blocks (8 addresses and the origin, 11 words each), cell, partial, fitted,
    // positions, stats (the dispatching thread's), results (offset and count per block), arena, capacity
    const [,t,B,cell,partial,fitted,V0,W0,R,arena,capacity]=a
    const b=B+44*chunk,words=new Int32Array(buffer,b+32,3)
    const V=scratch??V0,W=scratch!==undefined?scratch+512*5*3*3*4:W0
    const np=k.mesh(t,b,words[0],words[1],words[2],cell,partial,fitted,V,W)
    const results=new Int32Array(buffer,R+8*chunk,2)
    if(!ctl){
      // Single thread: the results stay in the dispatcher's scratch, one block at a time.
      results[0]=-1;results[1]=np
      return
    }
    const bytes=np*4+np/3*2*4
    const offset=Atomics.add(ctl,CTL_ARENA,bytes)
    if(offset+bytes>arena+capacity){results[0]=-2;results[1]=np;return}
    const u8=new Uint8Array(buffer)
    u8.copyWithin(offset,V,V+np*4)
    u8.copyWithin(offset+np*4,W,W+np/3*2*4)
    results[0]=offset;results[1]=np
  }
}
