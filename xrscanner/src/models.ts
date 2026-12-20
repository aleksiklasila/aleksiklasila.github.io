// The object stage's segmenter (track.ts), downloaded when it first runs and
// kept in the browser's cache: the SAM 2.1 graphs from Hugging Face, pinned
// to one revision, and the onnxruntime-web runtime from jsDelivr, the same
// version as in node_modules. Each file must match its SHA-256, so neither
// host can change what runs here. memory_attention.onnx in this repository
// is our own graph over the weights of the published one (`weights`;
// tools/export-memory-attention.py).
export interface Remote {url:string,bytes:number,sha256:string}
const sam='https://huggingface.co/diffusionstudio/sam2.1-small-video-onnx-fp16/resolve/927ecec6e6ae2727d0af7720eefdb07f2efe4689/'
const ort='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/'
export const remote={
  encoder:{url:sam+'onnx/vision_encoder.onnx',bytes:83679474,sha256:'fb570036f5afac59ef20848958b075c84da746e333efd863104d94604652efc4'},
  decoder:{url:sam+'onnx/mask_decoder.onnx',bytes:8910345,sha256:'999b3b47bf2e924d522ed6cc011fa2c9b651754cc07895eb0da16a28a5ce7c4d'},
  memory:{url:sam+'onnx/memory_encoder.onnx',bytes:2807884,sha256:'f36324e383dbf21fcd549169aedf698db00c307fd9a49538c0e5f0aa168e4f99'},
  weights:{url:sam+'onnx/memory_attention.onnx',bytes:16175204,sha256:'6666be8ca502b5c16e9a113d3d3934996d32f27e93bee5e66a8317fcceec9985'},
  pointer:{url:sam+'onnx/pointer_tpos.onnx',bytes:34228,sha256:'f9c1b36e0aa9dc6b7c05b02a8fdaa17cc671d967ffcacc14fcd3177e65ec25e9'},
  constants:{url:sam+'constants.json',bytes:9820,sha256:'09397f7251c159b64a2d581cc3ea0dbb3cf720c2e60777cb14e244405ed1c305'},
  runtime:{url:ort+'ort.webgpu.bundle.min.mjs',bytes:122491,sha256:'c90275ffcd0e74e8929f527840ce9339399bfd45f11a74887e4b81a893907b70'},
  wasm:{url:ort+'ort-wasm-simd-threaded.asyncify.wasm',bytes:28747738,sha256:'ca319e9539cd0f1e291cf56074760121eaf39650f5dbf84b6e52c07f4b2944ec'}
} satisfies Record<string,Remote>
export type ModelFile=keyof typeof remote|'attention'
export type TrackModel=(file:ModelFile)=>Promise<Uint8Array<ArrayBuffer>>

const store='xrscanner-models'
export async function sha256(data:Uint8Array<ArrayBuffer>){
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('')
}
// Reads files from the cache or the network; progress gets the bytes
// downloaded so far and in total while anything is missing.
export function downloader(attention:string,progress:(done:number,total:number)=>void):TrackModel{
  const total=Object.values(remote).reduce((n,f)=>n+f.bytes,0)
  let ready=0,network=false
  const advance=(bytes:number)=>{ready+=bytes;if(network)progress(ready,total)}
  // Private browsing may refuse the cache: then every visit downloads.
  const cache=globalThis.caches?.open(store).catch(()=>undefined)
  void cache?.then(async c=>{
    const known=new Set(Object.values(remote).map(f=>f.url as string))
    for(const old of await c?.keys()??[])if(!known.has(old.url))await c!.delete(old)
  }).catch(()=>{})
  return async file=>{
    if(file==='attention'){
      const r=await fetch(attention)
      if(!r.ok)throw Error('Could not load '+attention+': '+r.status)
      return new Uint8Array(await r.arrayBuffer())
    }
    const {url,bytes,sha256:expected}=remote[file],c=await cache
    const hit=await c?.match(url).catch(()=>undefined)
    if(hit){
      const data=new Uint8Array(await hit.arrayBuffer())
      if(await sha256(data)===expected){advance(bytes);return data}
      await c!.delete(url)
    }
    network=true
    const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer'})
    if(!r.ok || !r.body)throw Error('Could not download '+url+': '+r.status)
    const data=new Uint8Array(bytes),reader=r.body.getReader()
    let at=0
    for(;;){
      const {done,value}=await reader.read()
      if(done)break
      if(at+value.length>bytes)throw Error('Unexpected size of '+url)
      data.set(value,at);at+=value.length;advance(value.length)
    }
    if(at!==bytes || await sha256(data)!==expected)throw Error('Unexpected content of '+url)
    // A full disk only costs the next visit a download.
    await c?.put(url,new Response(data)).catch(()=>{})
    return data
  }
}
