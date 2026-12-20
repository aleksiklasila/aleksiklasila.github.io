import type {Heap} from './kernels.ts'
import type {ModelFile,TrackModel} from './models.ts'

// Objects followed through a scan's photos with SAM 2.1 (Ravi et al. 2024,
// the small model; ONNX through onnxruntime-web on WebGPU).
//
// Asked about every photo on its own, a segmenter fills the gap under a
// handle in one photo, cuts off a cap in the next and takes a rim for the
// object in a third. The video model is asked once and carries what it
// selected through the other photos in its memory: the features and masks of
// the photo it was asked in and of the previous one, and sixteen object
// pointers. Every object is tracked from several photos, in
// both directions, and the tracks vote (kernel merge_tracks): bad starts
// rarely agree with each other. On 44 masks checked by hand (2026-12-20) the
// mean overlap with the true mask rose from 0.864 (EdgeSAM in every photo)
// to 0.922, and to 0.969 with the missing parts objects.ts looks for.
//
// The graphs are the fixed-shape export diffusionstudio/
// sam2.1-small-video-onnx-fp16 (Apache 2.0); its loop follows the video
// predictor of the transformers library.

type Ort=typeof import('onnxruntime-web/webgpu')
type Session=import('onnxruntime-web').InferenceSession
type Tensor=import('onnxruntime-web').Tensor

// Memory photos: the asked one and the previous one. The model was trained
// with seven; two follow as well once the tracks vote, at less than half the
// time (tools/export-memory-attention.py). steps is its table of photo ages.
const side=1024,tokens=4096,frames=2,steps=7,pointers=16,channels=64
const slotBytes=4*tokens*channels,bankBytes=frames*slotBytes+4*4*pointers*channels

// Image features as a sequence: [1, 256, 64, 64] to [4096, 1, 256].
const sequenceCode=/* wgsl */`
@group(0) @binding(0) var<storage,read> source:array<f32>;
@group(0) @binding(1) var<storage,read_write> out:array<f32>;
@compute @workgroup_size(64,4,1)
fn sequence(@builtin(global_invocation_id) g:vec3u){out[g.x*256u+g.y]=source[g.y*4096u+g.x];}`

export interface Models {ort:Ort,d:GPUDevice,encoder:Session,decoder:Session,memory:Session,attention:Session,pointer:Session,
  times:Float32Array,sequence:GPUComputePipeline}
let loading:Promise<Models>|undefined
export function loadTracker(model:TrackModel){
  return loading??=(async()=>{
    const script=URL.createObjectURL(new Blob([await model('runtime')],{type:'text/javascript'}))
    const ort=await import(/* @vite-ignore */ script).finally(()=>URL.revokeObjectURL(script)) as Ort
    ort.env.wasm.wasmBinary=(await model('wasm')).buffer
    ort.env.wasm.numThreads=1
    // The WebGPU execution provider makes its own device: the hull's
    // buffers live on it too, so that masks never leave the GPU.
    const open=async(file:ModelFile,location:'gpu-buffer'|'cpu'='gpu-buffer',externalData?:{path:string,data:Uint8Array}[])=>
      ort.InferenceSession.create(await model(file),{executionProviders:['webgpu'],preferredOutputLocation:location,externalData})
    const encoder=await open('encoder'),decoder=await open('decoder')
    const memory=await open('memory'),pointer=await open('pointer','cpu')
    const attention=await open('attention','gpu-buffer',[{path:'memory_attention.onnx',data:await model('weights')}])
    const constants=JSON.parse(new TextDecoder().decode(await model('constants')))
    const times=Float32Array.from(constants.memory_temporal_positional_encoding.flat(Infinity) as number[])
    if(times.length!==steps*channels)throw Error('Unexpected tracker constants')
    const d=await ort.env.webgpu.device as GPUDevice
    const sequence=d.createComputePipeline({layout:'auto',compute:{module:d.createShaderModule({code:sequenceCode}),entryPoint:'sequence'}})
    return {ort,d,encoder,decoder,memory,attention,pointer,times,sequence}
  })().catch(e=>{loading=undefined;throw e})
}

// One start: the photos that show the object (ascending), the position among
// them of the photo the model is asked in, and the prompt in pixels of the
// 1024 x 1024 input with labels 2 and 3 for the corners of a box, 1 on it.
export interface Start {views:number[],at:number,points:Float32Array,labels:Int32Array}
interface Memory {tokens?:Tensor,pointer:Tensor}

// Follows every start through its photos. prepare(j) fills `image` with photo
// j; found(start, position, logits) gets 256 x 256 logits over the photo and
// must submit its use of the buffer before it returns.
export async function track(m:Models,starts:Start[],image:GPUBuffer,prepare:(j:number)=>Promise<void>,found:(start:number,position:number,logits:GPUBuffer)=>void){
  const {ort,d}=m,owned:GPUBuffer[]=[]
  const storage=(bytes:number)=>{const b=d.createBuffer({size:bytes,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC});owned.push(b);return b}
  const current=storage(4*tokens*256),place=storage(4*tokens*256),bank=storage(bankBytes),where=storage(bankBytes),rows=storage(steps*slotBytes)
  const gpu=(b:GPUBuffer,dims:number[])=>ort.Tensor.fromGpuBuffer(b,{dataType:'float32',dims})
  const input=gpu(image,[1,3,side,side])
  const toSequence=(source:GPUBuffer,out:GPUBuffer)=>{
    const e=d.createCommandEncoder(),pass=e.beginComputePass()
    pass.setPipeline(m.sequence)
    pass.setBindGroup(0,d.createBindGroup({layout:m.sequence.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:source}},{binding:1,resource:{buffer:out}}]}))
    pass.dispatchWorkgroups(tokens/64,256/4)
    pass.end()
    d.queue.submit([e.finish()])
  }
  const states=starts.map(()=>new Map<number,Memory>())
  const encodings=new Map<string,Float32Array>()
  let placed=false,rowed=false
  const none=new ort.Tensor('float32',new Float32Array(2),[1,1,1,2]),noLabel=new ort.Tensor('int32',Int32Array.of(-1),[1,1,1])
  // The memory's place encoding is the same for every photo; with the seven
  // time steps added it is uploaded once.
  const fillRows=async(position:Tensor)=>{
    const staging=d.createBuffer({size:slotBytes,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST}),e=d.createCommandEncoder()
    e.copyBufferToBuffer(position.gpuBuffer as GPUBuffer,0,staging,0,slotBytes)
    d.queue.submit([e.finish()])
    await staging.mapAsync(GPUMapMode.READ)
    const p=new Float32Array(staging.getMappedRange()),all=new Float32Array(steps*p.length)
    for(let r=0;r<steps;r++)for(let i=0;i<p.length;i++)all[r*p.length+i]=p[i]+m.times[r*channels+i%channels]
    staging.destroy()
    d.queue.writeBuffer(rows,0,all)
    rowed=true
  }
  const recall=async(s:Start,state:Map<number,Memory>,at:number,step:number)=>{
    const e=d.createCommandEncoder(),asked=state.get(s.at)!
    const copy=(slot:number,memory:Memory,row:number)=>{
      e.copyBufferToBuffer(memory.tokens!.gpuBuffer as GPUBuffer,0,bank,slot*slotBytes,slotBytes)
      e.copyBufferToBuffer(rows,row*slotBytes,where,slot*slotBytes,slotBytes)
    }
    // The asked photo takes the last time step, the photo k back step k - 1.
    let last:[Memory,number]=[asked,steps-1],used=0
    const near:[Memory,number][]=[]
    for(let k=1;k<frames;k++){
      const p=at-step*k,memory=p===s.at?undefined:state.get(p)
      if(memory?.tokens)near.push([memory,k-1])
    }
    if(near.length)last=near[0]
    for(const [memory,row] of [[asked,steps-1] as [Memory,number],...near])copy(used++,memory,row)
    while(used<frames)copy(used++,...last)
    // Object pointers, four tokens each.
    const list:[Memory,number][]=[[asked,Math.abs(at-s.at)]],most=Math.min(s.views.length,pointers)
    for(let k=1;k<most;k++){
      const p=at-step*k,memory=p===s.at?undefined:state.get(p)
      if(memory)list.push([memory,k])
    }
    const end=list[Math.min(1,list.length-1)]
    while(list.length<pointers)list.push(end)
    const offsets=list.map(([,k])=>k/Math.max(1,most-1)),key=offsets.join()
    list.forEach(([memory],i)=>e.copyBufferToBuffer(memory.pointer.gpuBuffer as GPUBuffer,0,bank,frames*slotBytes+16*channels*i,16*channels))
    d.queue.submit([e.finish()])
    let encoding=encodings.get(key)
    if(!encoding){
      const answer=(await m.pointer.run({normalized_diffs:new ort.Tensor('float32',Float32Array.from(offsets),[pointers])})).pointer_pos
      const p=answer.data as Float32Array
      encoding=new Float32Array(4*pointers*channels)
      for(let i=0;i<pointers;i++)for(let t=0;t<4;t++)encoding.set(p.subarray(i*channels,(i+1)*channels),(4*i+t)*channels)
      encodings.set(key,encoding)
    }
    d.queue.writeBuffer(where,frames*slotBytes,encoding as Float32Array<ArrayBuffer>)
    return (await m.attention.run({current_vision_features:gpu(current,[tokens,1,256]),current_vision_position_embeddings:gpu(place,[tokens,1,256]),
      memory:gpu(bank,[frames*tokens+4*pointers,1,channels]),memory_pos:gpu(where,[frames*tokens+4*pointers,1,channels])})).conditioned_feats
  }
  try{
    const photos=[...new Set(starts.flatMap(s=>s.views))].sort((a,b)=>a-b)
    for(const step of [1,-1]){
      for(const j of step>0?photos:[...photos].reverse()){
        const active=starts.map((s,i)=>({s,i,at:s.views.indexOf(j)})).filter(({s,at})=>at>=0 && (step>0?at>=s.at:at<s.at))
        if(!active.length)continue
        await prepare(j)
        const f=await m.encoder.run({pixel_values:input})
        toSequence(f.feats2.gpuBuffer as GPUBuffer,current)
        if(!placed){toSequence(f.vision_pos_embed.gpuBuffer as GPUBuffer,place);placed=true}
        for(const {s,i,at} of active){
          const state=states[i],asked=at===s.at
          const features=asked?f.feats2_no_mem:await recall(s,state,at,step)
          const answer=await m.decoder.run({feats0:f.feats0,feats1:f.feats1,feats2_cond:features,
            input_points:asked?new ort.Tensor('float32',s.points,[1,1,s.labels.length,2]):none,
            input_labels:asked?new ort.Tensor('int32',s.labels,[1,1,s.labels.length]):noLabel})
          if(!asked)features.dispose()
          found(i,at,answer.low_res_mask.gpuBuffer as GPUBuffer)
          const kept=await m.memory.run({feats2:f.feats2,high_res_mask:gpu(answer.high_res_mask.gpuBuffer as GPUBuffer,[1,1,side,side]),
            object_score_logits:gpu(answer.object_score_logits.gpuBuffer as GPUBuffer,[1,1]),binarize:new ort.Tensor('float32',Float32Array.of(asked?1:0),[])})
          if(!rowed)await fillRows(kept.memory_pos)
          state.set(at,{tokens:kept.memory_tokens,pointer:answer.object_pointer})
          for(const t of [kept.memory_pos,answer.low_res_mask,answer.high_res_mask,answer.object_score_logits,answer.iou])t.dispose()
          // Memories no later photo asks for: the way back starts with the
          // photos that follow the asked one.
          for(const [p,memory] of state){
            if(!memory.tokens || p===s.at)continue
            if(step>0?p<=at-frames+1 && p>s.at+frames:p>=at+frames-1){memory.tokens.dispose();memory.tokens=undefined}
          }
        }
        for(const t of Object.values(f))t.dispose()
      }
    }
    await d.queue.onSubmittedWorkDone()
  }finally{
    for(const state of states)for(const memory of state.values()){memory.tokens?.dispose();memory.pointer.dispose()}
    for(const b of owned)b.destroy()
  }
}

// The starts of one object: up to `count` photos spread over those in `from`
// (positions in `views`). prompt gives the pixels of a box (x0, y0, x1, y1)
// and of points inside the object, either of which may be missing.
export function starts(views:number[],from:number[],prompt:(at:number)=>{box?:ArrayLike<number>,inside:ArrayLike<number>},W:number,H:number,count=6):Start[]{
  const chosen=[...new Set(Array.from({length:from.length?count:0},(_,a)=>from[Math.floor((a+.5)*from.length/count)]))]
  return chosen.map(at=>{
    const {box=[],inside}=prompt(at),p=[...Array.from(box),...Array.from(inside)],labels=new Int32Array(p.length/2).fill(1)
    if(box.length)labels.set([2,3])
    return {views,at,points:Float32Array.from(p,(v,i)=>v*side/(i%2?H:W)),labels}
  })
}

// The tracks of one object merged into one mask per photo (logits), with how
// well the chosen track agrees with the others.
export function merge(heap:Heap,tracks:Float32Array,count:number,views:number,cells:number){
  const size=count*views*cells,a=heap.space('track-masks',4*size),out=heap.space('track-merged',4*views*cells),agree=heap.space('track-agree',4*count*count)
  new Float32Array(heap.buffer,a,size).set(tracks)
  const agreement=heap.kernels.merge_tracks(a,count,views,cells,agree,out)
  return {logits:new Float32Array(heap.buffer,out,views*cells).slice(),agreement}
}
