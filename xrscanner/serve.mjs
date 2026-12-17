import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
const types={html:'text/html',css:'text/css',js:'text/javascript',mjs:'text/javascript',wasm:'application/wasm',onnx:'application/octet-stream'}
const port=Number(process.argv[2]||4173)
// --no-isolation: without the headers, to check the single-thread path.
const isolation=process.argv.includes('--no-isolation')?{}:{'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'}
createServer(async(req,res)=>{
  let path=new URL(req.url,'http://localhost').pathname.replace(/^\/xrscanner\//,'/')
  if(path==='/')path='/index.html'
  if(!(Object.keys(isolation).length && path==='/coi-serviceworker.min.js') && !/^\/(index\.html|style\.css|build\/[\w-]+\.js|models\/(edgesam\/\w+\.onnx|ort\/[\w.-]+\.(mjs|wasm)))$/.test(path))return res.writeHead(404).end()
  try{
    const body=await readFile(new URL('.'+path,import.meta.url))
    // Cross-origin isolated, for shared memory between the fusion threads.
    res.writeHead(200,{'Content-Type':types[path.split('.').pop()],'Cache-Control':'no-store',...isolation}).end(body)
  }catch{res.writeHead(404).end()}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/xrscanner/'))
