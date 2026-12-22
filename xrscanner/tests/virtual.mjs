// A clock that only moves when told to. Minutes of play take seconds, and a
// seed always gives the same run.
export function virtualTime(start=1e6){
  const real={performance:globalThis.performance,setTimeout,clearTimeout,setInterval,clearInterval,now:Date.now,random:Math.random}
  let now=start,next=1
  const queue=new Map()
  const add=(f,ms=0,every=0)=>{queue.set(next,{at:now+Math.max(0,ms||0),f,every,storage:globalThis.sessionStorage});return next++}
  Object.defineProperty(globalThis,'performance',{value:{now:()=>now},configurable:true,writable:true})
  globalThis.setTimeout=(f,ms)=>add(f,ms)
  globalThis.setInterval=(f,ms)=>add(f,ms,Math.max(1,ms))
  globalThis.clearTimeout=globalThis.clearInterval=id=>{queue.delete(id)}
  Date.now=()=>1.79e12+now
  return {
    get now(){return now},
    async run(ms){
      const end=now+ms
      for(;;){
        let id,first
        for(const [i,t] of queue)if(t.at<=end && (!first || t.at<first.at)){id=i;first=t}
        if(!first)break
        now=Math.max(now,first.at)
        if(first.every)first.at=now+first.every
        else queue.delete(id)
        // A timer belongs to the phone that set it, and so does its storage.
        globalThis.sessionStorage=first.storage
        first.f()
        // Promises settle between timers.
        for(let i=0;i<4;i++)await null
      }
      now=end
    },
    restore(){
      Object.defineProperty(globalThis,'performance',{value:real.performance,configurable:true,writable:true})
      Object.assign(globalThis,{setTimeout:real.setTimeout,clearTimeout:real.clearTimeout,setInterval:real.setInterval,clearInterval:real.clearInterval})
      Date.now=real.now
      Math.random=real.random
    }
  }
}
