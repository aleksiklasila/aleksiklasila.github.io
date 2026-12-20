// The segmenter files of src/models.ts for replays in Node-started browsers:
// downloaded once into .models/ (not in git) and checked by SHA-256.
import {mkdir,readFile,rename,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {remote,sha256} from '../src/models.ts'

const folder=fileURLToPath(new URL('../.models/',import.meta.url))
export async function localModels(){
  await mkdir(folder,{recursive:true})
  const entries=await Promise.all(Object.entries(remote).map(async([name,{url,bytes,sha256:expected}])=>{
    const path=folder+name+'-'+expected.slice(0,12)
    const held=await readFile(path).catch(()=>undefined)
    if(held?.length!==bytes || await sha256(held)!==expected){
      console.error('Downloading '+url)
      const r=await fetch(url)
      if(!r.ok)throw Error('Could not download '+url+': '+r.status)
      const data=new Uint8Array(await r.arrayBuffer())
      if(await sha256(data)!==expected)throw Error('Unexpected content of '+url)
      // Replays run side by side: never show one a half-written file.
      const part=path+'.'+process.pid
      await writeFile(part,data)
      await rename(part,path)
    }
    return [name,path]
  }))
  return {...Object.fromEntries(entries),attention:fileURLToPath(new URL('../models/memory_attention.onnx',import.meta.url))}
}
