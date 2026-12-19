// Runs a module in headless Chrome and returns what its `main` resolves to.
// The phone runs the scanner in Android Chrome: desktop Chrome has the same
// WebGPU implementation (Dawn) and JavaScript engine, so replays and tests
// that need the GPU run here, on the GPU, as on the phone (gpu.ts keeps the
// device at the default limits phones guarantee). The page is cross-origin
// isolated, so the kernels' helper threads share memory as in the app.
//
//   const value=await inBrowser('tools/replay-page.mjs',input,{recording:'a.zip'})
//
// The entry and src/helper.ts are bundled with esbuild; `files` are served
// at /file/<name>. Page console errors and warnings go to stderr. CHROME
// may point at the browser executable.
import {spawn} from 'node:child_process'
import {createServer} from 'node:http'
import {createReadStream} from 'node:fs'
import {mkdtemp,readFile,rm,stat} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'

const root=fileURLToPath(new URL('..',import.meta.url))
const chrome=process.env.CHROME??({
  win32:'C:/Program Files/Google/Chrome/Application/chrome.exe',
  darwin:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
}[process.platform]??'google-chrome')

// Chrome sometimes never starts the page's worker (seen once, 2026-12-20: its
// target had no script URL and used no CPU for ten minutes). Nothing has run
// then, so start over once.
class NotStarted extends Error{}
export async function inBrowser(entry,input={},files={}){
  try{return await attempt(entry,input,files)}
  catch(e){
    if(!(e instanceof NotStarted))throw e
    console.error('[chrome]',e.message+', starting again')
    return attempt(entry,input,files)
  }
}
async function attempt(entry,input,files){
  const {outputFiles}=await build({
    entryPoints:{main:resolve(root,entry),helper:join(root,'src/helper.ts')},bundle:true,format:'esm',platform:'browser',
    target:'es2022',write:false,outdir:'/out',sourcemap:'inline',logLevel:'error',
    define:{__SCANNER_BUILD__:'"browser-run"',__SCANNER_VERSION__:'"browser-run"'}
  })
  const scripts=new Map(outputFiles.map(f=>['/'+f.path.split(/[\\/]/).pop(),f.contents]))
  // The entry runs in a module worker, like the app's fusion: the kernels
  // wait on their helper threads with Atomics.wait, which a page may not.
  scripts.set('/runner.js',`import {main} from '/main.js'
for(const level of ['error','warn']){const log=console[level];console[level]=(...a)=>{postMessage({log:a.map(String).join(' ')});log(...a)}}
onmessage=async e=>{try{postMessage({value:await main(e.data)})}catch(err){postMessage({error:err?.stack??String(err)})}}
postMessage({ready:true})`)
  const html='<!doctype html><meta charset=utf-8><title>run</title>'
  const isolation={'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp','Cache-Control':'no-store'}
  const server=createServer(async(req,res)=>{
    const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
    if(path==='/')return res.writeHead(200,{'Content-Type':'text/html',...isolation}).end(html)
    if(scripts.has(path))return res.writeHead(200,{'Content-Type':'text/javascript',...isolation}).end(scripts.get(path))
    const file=path.startsWith('/file/')?files[path.slice(6)]:undefined
    if(!file)return res.writeHead(404).end()
    const {size}=await stat(file)
    res.writeHead(200,{'Content-Type':file.endsWith('.mjs')?'text/javascript':file.endsWith('.wasm')?'application/wasm':'application/octet-stream','Content-Length':size,...isolation})
    createReadStream(file).pipe(res)
  })
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
  const origin='http://127.0.0.1:'+server.address().port
  const profile=await mkdtemp(join(tmpdir(),'xrscanner-chrome-'))
  const proc=spawn(chrome,['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run',
    '--no-default-browser-check','--disable-extensions','--disable-background-timer-throttling','--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows','about:blank'],{stdio:'ignore'})
  let socket
  try{
    let target
    for(let i=0;i<300 && !target;i++){
      await new Promise(r=>setTimeout(r,50))
      try{
        const [port]=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')
        target=(await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t=>t.type==='page')
      }catch{}
    }
    if(!target)throw new Error('Chrome did not start: '+chrome)
    socket=new WebSocket(target.webSocketDebuggerUrl)
    await new Promise((ok,fail)=>{socket.onopen=ok;socket.onerror=fail})
    let id=0
    const pending=new Map()
    // A crashed page (out of memory, a lost GPU process) never answers: fail
    // instead of waiting forever.
    let crash
    const crashed=new Promise((_,fail)=>{crash=why=>fail(new Error('Chrome page failed: '+why))})
    crashed.catch(()=>{})
    socket.onclose=()=>crash('connection closed')
    socket.onmessage=e=>{
      const m=JSON.parse(e.data)
      if(m.method==='Inspector.targetCrashed')crash('renderer crashed')
      if(m.method==='Inspector.detached')crash(m.params.reason)
      if(m.id && pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id)}
      else if(m.method==='Runtime.consoleAPICalled' && (m.params.type==='error' || m.params.type==='warning'))
        console.error('[chrome]',...m.params.args.map(a=>a.value??a.description))
      else if(m.method==='Runtime.exceptionThrown')console.error('[chrome]',m.params.exceptionDetails.exception?.description??m.params.exceptionDetails.text)
    }
    const send=(method,params={})=>new Promise(ok=>{const i=++id;pending.set(i,ok);socket.send(JSON.stringify({id:i,method,params}))})
    await send('Inspector.enable')
    await send('Runtime.enable')
    await send('Page.enable')
    await send('Page.navigate',{url:origin+'/'})
    for(let i=0;i<200;i++){
      const ready=await send('Runtime.evaluate',{expression:'document.readyState==="complete" && location.origin',returnByValue:true})
      if(ready.result?.result?.value===origin)break
      await new Promise(r=>setTimeout(r,25))
    }
    const reply=await Promise.race([crashed,send('Runtime.evaluate',{awaitPromise:true,returnByValue:true,
      expression:`new Promise((ok,fail)=>{const w=new Worker('/runner.js',{type:'module'}),late=setTimeout(()=>fail(new Error('worker did not start')),30000);w.onerror=e=>fail(new Error(e.message));w.onmessage=({data})=>data.ready?clearTimeout(late):data.log!==undefined?console.error(data.log):data.error?fail(new Error(data.error)):ok(data.value);w.postMessage(${JSON.stringify(input)})})`})])
    const details=reply.result?.exceptionDetails
    if(details){
      const why=details.exception?.description??details.text
      throw /worker did not start/.test(why)?new NotStarted('worker did not start'):new Error(why)
    }
    if(reply.error)throw new Error(reply.error.message)
    return reply.result.result.value
  }finally{
    socket?.close()
    proc.kill()
    server.close()
    if(proc.exitCode===null && proc.signalCode===null)await new Promise(r=>proc.once('exit',r).once('error',r))
    await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:200}).catch(()=>{})
  }
}
