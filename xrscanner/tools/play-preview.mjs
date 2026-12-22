// Playground on a computer, without a phone or AR: a made-up room, the real
// menus, controls and rules. Drag to look around, W A S D to walk, Q and E to
// go down and up.
//
//   node tools/play-preview.mjs [port]
//
// http://127.0.0.1:4180/?map=mesh plays on a scan mesh as in Model and Test.
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'

const root=new URL('..',import.meta.url),read=path=>readFile(new URL(path,root),'utf8')
export async function page(){
  const {outputFiles}=await build({entryPoints:[fileURLToPath(new URL('tools/play-preview-page.ts',root))],bundle:true,format:'esm',write:false,target:'es2022',
    define:{__SCANNER_BUILD__:'"preview"',__SCANNER_VERSION__:'"preview"'}})
  // The app draws its icons at startup. Borrow its table.
  const icons=/const icons.*?=(\{.*?\n\})/s.exec(await read('src/app.ts'))[1]
  const html=(await read('index.html')).replace(/<script.*?<\/script>/g,'').replace(/style\.css[^"]*/,'style.css')
    .replace('</body>',`<script>window.icons=${icons}</script><script type="module" src="/preview.js"></script></body>`)
  return {html,js:outputFiles[0].text,css:await read('style.css')}
}
export async function serve(port=4180){
  const server=createServer(async(req,res)=>{
    try{
      const path=new URL(req.url,'http://localhost').pathname,{html,js,css}=await page()
      const body=path==='/'?html:path==='/preview.js'?js:path==='/style.css'?css:undefined
      if(!body)return res.writeHead(404).end()
      res.writeHead(200,{'Content-Type':path==='/'?'text/html':path==='/style.css'?'text/css':'text/javascript','Cache-Control':'no-store'}).end(body)
    }catch(e){res.writeHead(500).end(String(e))}
  })
  await new Promise(ok=>server.listen(port,'127.0.0.1',ok))
  return server
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const port=Number(process.argv[2]||4180)
  await serve(port)
  console.log('http://127.0.0.1:'+port+'/')
}
