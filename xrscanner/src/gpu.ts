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
