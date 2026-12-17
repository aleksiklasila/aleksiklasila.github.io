import {instantiate,work,CTL_GEN,CTL_WORDS} from './kernels.ts'

// A helper thread of the fusion worker: the kernels over the fusion's shared
// memory with a stack of its own, running chunks of each posted job.
type Start={memory:WebAssembly.Memory,control:number,stack:number,scratch:number}
function start({memory,control,stack,scratch}:Start){
  const kernels=instantiate(memory,true)
  kernels.__stack_pointer.value=stack
  const ctl=new Int32Array(memory.buffer,control,CTL_WORDS)
  let seen=Atomics.load(ctl,CTL_GEN)
  for(;;){
    Atomics.wait(ctl,CTL_GEN,seen)
    seen=Atomics.load(ctl,CTL_GEN)
    work(kernels,memory,ctl,control,seen&4095,seen>>>12,scratch)
  }
}

const g=globalThis as unknown as {onmessage?:unknown,process?:unknown}
if(typeof g.process==='object' && !('WorkerGlobalScope' in globalThis)){
  // node worker_threads, for tools/replay.mjs --threads.
  const name='node:worker_threads'
  const {parentPort}=await import(/* @vite-ignore */ name) as {parentPort:{once(e:string,f:(d:Start)=>void):void}}
  parentPort.once('message',start)
}else{
  self.onmessage=({data}:MessageEvent<Start>)=>start(data)
}
