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

// Chrome sometimes gets stuck: the worker has started, but blocks inside a
// call into the browser and never answers again (seen twice, 2026-12-20).
// How long a run takes says nothing, but a stuck one uses no CPU: about 1 ms
// in 6 s over the page's and GPU's processes. After 30 s under 1 % of a core,
// start over once. The runs have no side effects.
class Stuck extends Error{}
const idleLimit=30000
export async function inBrowser(entry,input={},files={},inPage=false){
  try{return await attempt(entry,input,files,inPage)}
  catch(e){
    if(!(e instanceof Stuck))throw e
    console.error('[chrome]',e.message+', starting again')
    return attempt(entry,input,files,inPage)
  }
}
async function attempt(entry,input,files,inPage){
  const {outputFiles}=await build({
    entryPoints:{main:resolve(root,entry),helper:join(root,'src/helper.ts')},bundle:true,format:'esm',platform:'browser',
    target:'es2022',write:false,outdir:'/out',sourcemap:'inline',logLevel:'error',
    define:{__SCANNER_BUILD__:'"browser-run"',__SCANNER_VERSION__:'"browser-run"'}
  })
  const scripts=new Map(outputFiles.map(f=>['/'+f.path.split(/[\\/]/).pop(),f.contents]))
  if(inPage)for(const [name,path] of Object.entries(files))if(name.endsWith('.js'))scripts.set('/'+name,await readFile(path))
  // The entry runs in a module worker, like the app's fusion: the kernels
  // wait on their helper threads with Atomics.wait, which a page may not.
  scripts.set('/runner.js',`import {main} from '/main.js'
for(const level of ['error','warn']){const log=console[level];console[level]=(...a)=>{postMessage({log:a.map(String).join(' ')});log(...a)}}
onmessage=async e=>{try{postMessage({value:await main(e.data)})}catch(err){postMessage({error:err?.stack??String(err)})}}`)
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
  let giveUp
  const stuck=new Promise((_,fail)=>{giveUp=fail})
  stuck.catch(()=>{})
  // Until the watch below runs, a plain limit.
  const late=setTimeout(()=>giveUp(new Stuck('Chrome did not answer')),idleLimit)
  let socket,watch,poll
  try{
    let target,browser
    for(let i=0;i<300 && !target;i++){
      await new Promise(r=>setTimeout(r,50))
      try{
        const [port]=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')
        const list=fetch(`http://127.0.0.1:${port}/json/list`).then(r=>r.json())
        target=(await Promise.race([stuck,list])).find(t=>t.type==='page')
        browser=(await Promise.race([stuck,fetch(`http://127.0.0.1:${port}/json/version`).then(r=>r.json())])).webSocketDebuggerUrl
      }catch(e){if(e instanceof Stuck)throw e}
    }
    if(!target)throw new Error('Chrome did not start: '+chrome)
    socket=new WebSocket(target.webSocketDebuggerUrl)
    watch=new WebSocket(browser)
    await Promise.race([stuck,Promise.all([socket,watch].map(s=>new Promise((ok,fail)=>{s.onopen=ok;s.onerror=fail})))])
    clearTimeout(late)
    let used=0,busy=performance.now()
    watch.onmessage=e=>{
      const now=performance.now(),cpu=JSON.parse(e.data).result?.processInfo.filter(p=>p.type==='renderer' || p.type==='GPU').reduce((n,p)=>n+p.cpuTime*1000,0)
      if(cpu===undefined || cpu-used>.01*(now-busy)){used=cpu??used;busy=now}
    }
    poll=setInterval(()=>{
      if(performance.now()-busy>idleLimit)giveUp(new Stuck('Chrome is stuck (no CPU use)'))
      else watch.send('{"id":1,"method":"SystemInfo.getProcessInfo"}')
    },2000)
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
    const start=(async()=>{
      await send('Inspector.enable')
      await send('Runtime.enable')
      await send('Page.enable')
      await send('Page.navigate',{url:origin+'/'})
      for(let i=0;i<200;i++){
        const ready=await send('Runtime.evaluate',{expression:'document.readyState==="complete" && location.origin',returnByValue:true})
        if(ready.result?.result?.value===origin)break
        await new Promise(r=>setTimeout(r,25))
      }
    })()
    await Promise.race([crashed,stuck,start])
    const reply=await Promise.race([crashed,stuck,send('Runtime.evaluate',{awaitPromise:true,returnByValue:true,
      expression:inPage?`import('/main.js').then(m=>m.main(${JSON.stringify(input)}))`:
        `new Promise((ok,fail)=>{const w=new Worker('/runner.js',{type:'module'});w.onerror=e=>fail(new Error(e.message));w.onmessage=({data})=>data.log!==undefined?console.error(data.log):data.error?fail(new Error(data.error)):ok(data.value);w.postMessage(${JSON.stringify(input)})})`})])
    const details=reply.result?.exceptionDetails
    if(details)throw new Error(details.exception?.description??details.text)
    if(reply.error)throw new Error(reply.error.message)
    return reply.result.result.value
  }finally{
    clearTimeout(late)
    clearInterval(poll)
    socket?.close()
    watch?.close()
    proc.kill()
    server.close()
    if(proc.exitCode===null && proc.signalCode===null)await new Promise(r=>proc.once('exit',r).once('error',r))
    await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:200}).catch(()=>{})
  }
}
