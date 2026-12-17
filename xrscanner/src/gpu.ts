// The WebGPU device for the photo stages (mvs.ts). Phones run them on their
// GPU (Android Chrome); replays and tests run in desktop Chrome with the
// same WebGPU implementation (tools/browser.mjs). There is no CPU path.
//
// The device is requested with the default limits, which every WebGPU
// implementation guarantees and phones do not exceed (128 MiB storage
// bindings, 16 KiB workgroup memory, 256 invocations per workgroup), so a
// shader that fits on the desktop fits on the phone.
let device:Promise<GPUDevice>|undefined

export function gpuDevice():Promise<GPUDevice>{
  return device??=(async()=>{
    const gpu=(globalThis.navigator as Navigator|undefined)?.gpu
    if(!gpu)throw new Error('WebGPU is not available: the photo stages need it')
    const adapter=await gpu.requestAdapter({powerPreference:'high-performance'})
    if(!adapter)throw new Error('No WebGPU adapter')
    const d=await adapter.requestDevice()
    d.lost.then(()=>{device=undefined})
    return d
  })().catch(e=>{device=undefined;throw e})
}

// A storage buffer sized up to a multiple of 4 bytes.
export function storage(d:GPUDevice,bytes:number,extra=0){
  return d.createBuffer({size:Math.max(16,Math.ceil(bytes/4)*4),usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC|extra})
}

// Copies `bytes` from a GPU buffer to the CPU.
export async function readBack(d:GPUDevice,source:GPUBuffer,bytes:number,offset=0){
  const size=Math.ceil(bytes/4)*4
  const staging=d.createBuffer({size:Math.max(16,size),usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST})
  const encoder=d.createCommandEncoder()
  encoder.copyBufferToBuffer(source,offset,staging,0,size)
  d.queue.submit([encoder.finish()])
  await staging.mapAsync(GPUMapMode.READ)
  const out=staging.getMappedRange().slice(0)
  staging.destroy()
  return out
}

// Renders a mesh's nearest view depth into photos on the GPU, for the photo
// stages. Same rules as the CPU rasterizer (raster.ts render_depth): no
// face culling, and a triangle with a vertex behind the camera or nearer
// than 10 cm is dropped whole (each vertex reads its whole triangle and
// collapses it). Depth is interpolated perspective-correctly; the depth
// test keys on 1 - 0.1/depth, which stays within the clip range. Pixels
// without geometry hold 0.
const renderCode=/* wgsl */`
struct U{mvp:mat4x4f,width:u32,height:u32,base:u32}
@group(0) @binding(0) var<storage,read> pos:array<f32>;
@group(0) @binding(1) var<uniform> u:U;
struct V{@builtin(position) p:vec4f,@location(0) depth:f32}
@vertex fn vs(@builtin(vertex_index) vi:u32)->V{
  let t=vi/3u;
  var ok=true;var me=vec4f(0.0);
  for(var j=0u;j<3u;j++){
    let b=3u*(3u*t+j);
    let c=u.mvp*vec4f(pos[b],pos[b+1u],pos[b+2u],1.0);
    let inv=1.0/c.w;
    if(!(inv>0.0) || inv>10.0){ok=false;}
    if(j==vi%3u){me=c;}
  }
  var o:V;
  if(!ok){o.p=vec4f(0.0,0.0,0.0,1.0);o.depth=0.0;return o;}
  o.p=vec4f(me.x,me.y,me.w-0.1,me.w);o.depth=me.w;
  return o;
}
@fragment fn fs(i:V)->@location(0) vec4f{return vec4f(i.depth,0.0,0.0,0.0);}

@group(0) @binding(0) var tex:texture_2d<f32>;
@group(0) @binding(1) var<uniform> pu:U;
@group(0) @binding(2) var<storage,read_write> outp:array<f32>;
@compute @workgroup_size(16,16,1)
fn pack(@builtin(global_invocation_id) g:vec3u){
  if(g.x>=pu.width || g.y>=pu.height){return;}
  outp[pu.base+g.y*pu.width+g.x]=textureLoad(tex,vec2i(g.xy),0).r;
}`
interface RenderPipelines {draw:GPURenderPipeline,pack:GPUComputePipeline}
const renderPipelines=new WeakMap<GPUDevice,RenderPipelines>()

export class MeshRenderer {
  d:GPUDevice
  triangles:number
  positions:GPUBuffer
  private targets=new Map<string,{color:GPUTexture,depth:GPUTexture}>()
  private uniforms:GPUBuffer[]=[]
  private p:RenderPipelines
  constructor(d:GPUDevice,positions:Float32Array){
    this.d=d
    this.triangles=Math.floor(positions.length/9)
    this.positions=storage(d,4*9*this.triangles)
    d.queue.writeBuffer(this.positions,0,positions as Float32Array<ArrayBuffer>,0,9*this.triangles)
    let p=renderPipelines.get(d)
    if(!p){
      const module=d.createShaderModule({code:renderCode})
      p={draw:d.createRenderPipeline({layout:'auto',vertex:{module,entryPoint:'vs'},fragment:{module,entryPoint:'fs',targets:[{format:'r32float'}]},
          primitive:{topology:'triangle-list',cullMode:'none'},depthStencil:{format:'depth32float',depthWriteEnabled:true,depthCompare:'less'}}),
        pack:d.createComputePipeline({layout:'auto',compute:{module,entryPoint:'pack'}})}
      renderPipelines.set(d,p)
    }
    this.p=p
  }
  // Encode a render of `view` into `out` at f32 index `base` (w × h).
  render(encoder:GPUCommandEncoder,mvp:ArrayLike<number>,w:number,h:number,out:GPUBuffer,base:number){
    const key=w+'x'+h
    let t=this.targets.get(key)
    if(!t){
      t={color:this.d.createTexture({size:[w,h],format:'r32float',usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),
        depth:this.d.createTexture({size:[w,h],format:'depth32float',usage:GPUTextureUsage.RENDER_ATTACHMENT})}
      this.targets.set(key,t)
    }
    const data=new ArrayBuffer(80),f=new Float32Array(data),i=new Uint32Array(data)
    f.set(Array.from(mvp),0);i[16]=w;i[17]=h;i[18]=base
    const uniform=this.d.createBuffer({size:80,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
    this.d.queue.writeBuffer(uniform,0,data)
    this.uniforms.push(uniform)
    const pass=encoder.beginRenderPass({colorAttachments:[{view:t.color.createView(),clearValue:[0,0,0,0],loadOp:'clear',storeOp:'store'}],
      depthStencilAttachment:{view:t.depth.createView(),depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'discard'}})
    pass.setPipeline(this.p.draw)
    pass.setBindGroup(0,this.d.createBindGroup({layout:this.p.draw.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.positions}},{binding:1,resource:{buffer:uniform}}]}))
    if(this.triangles)pass.draw(3*this.triangles)
    pass.end()
    const pack=encoder.beginComputePass()
    pack.setPipeline(this.p.pack)
    pack.setBindGroup(0,this.d.createBindGroup({layout:this.p.pack.getBindGroupLayout(0),entries:[{binding:0,resource:t.color.createView()},
      {binding:1,resource:{buffer:uniform}},{binding:2,resource:{buffer:out}}]}))
    pack.dispatchWorkgroups(Math.ceil(w/16),Math.ceil(h/16))
    pack.end()
  }
  destroy(){
    this.positions.destroy()
    for(const t of this.targets.values()){t.color.destroy();t.depth.destroy()}
    for(const u of this.uniforms)u.destroy()
  }
}
