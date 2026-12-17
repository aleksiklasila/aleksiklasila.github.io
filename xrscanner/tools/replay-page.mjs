// Page side of tools/replay.mjs: the recording, tracks and masks come from
// the launcher's server, the helper threads are module workers as in the app.
import {replay} from './replay-run.mjs'

export async function main({args,tracks,masks}){
  const file=await (await fetch('/file/recording')).blob()
  const json=async name=>(await fetch('/file/'+name)).json()
  const {glb,report}=await replay({file,args,tracks:tracks?await json('tracks'):undefined,masks:masks?await json('masks'):undefined,
    helper:()=>new Worker('/helper.js',{type:'module'})})
  // Binary through the DevTools protocol as base64.
  let glb64
  if(glb){
    let s=''
    for(let i=0;i<glb.length;i+=0x8000)s+=String.fromCharCode(...glb.subarray(i,i+0x8000))
    glb64=btoa(s)
  }
  return {glb:glb64,report}
}
