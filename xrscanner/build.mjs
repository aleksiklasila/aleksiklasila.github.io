import {build} from 'esbuild'
import {createHash} from 'node:crypto'
import {readFile,writeFile} from 'node:fs/promises'

// The site is served from a static subdirectory. Keep filenames stable in
// git, but give every import in a release the same content-based cache key.
const {outputFiles}=await build({
  entryPoints:['src/app.ts','src/worker.ts'],bundle:true,splitting:true,format:'esm',
  minify:true,target:'es2022',outdir:'build',chunkNames:'shared-[name]',write:false,
  define:{__SCANNER_BUILD__:JSON.stringify('__XR_BUILD_ID__'),__SCANNER_VERSION__:JSON.stringify('__XR_VERSION__')}
})
// Standalone workers and the opt-in networking library load independently.
const helper=await build({
  entryPoints:['src/helper.ts','src/matcher.ts','src/eyes.ts','src/peer.ts'],bundle:true,format:'esm',minify:true,target:'es2022',outdir:'build',write:false
})
outputFiles.push(...helper.outputFiles)
const index=await readFile('index.html','utf8')
const template=index.replace(/<title>XR Scanner.*?<\/title>/,'<title>XR Scanner v__XR_VERSION__</title>')
  .replace(/(\.\/(?:style\.css|build\/app\.js))(\?v=[0-9a-f]+)?"/g,'$1?v=__XR_BUILD_ID__"')
const hash=createHash('sha256')
for(const src of [template,await readFile('style.css','utf8'),...outputFiles.map(f=>f.text)]){
  hash.update(src.replaceAll('\r\n','\n'))
}
const id=hash.digest('hex').slice(0,10)
// The tracked release record advances only for changed deployable content.
// Repeated builds of the same sources (including CRLF checkouts) are stable.
const releasePath='build/version.json'
const previous=await readFile(releasePath,'utf8').then(JSON.parse).catch(err=>{
  if(err.code!=='ENOENT')throw err
  return {version:'0.0.2'}
})
const [major,minor,patch]=previous.version.split('.').map(Number)
const version=previous.id===id?previous.version:[major,minor,patch+1].join('.')
const stamp=text=>text.replaceAll('__XR_BUILD_ID__',id).replaceAll('__XR_VERSION__',version)
for(const file of outputFiles){
  const js=stamp(file.text)
    .replaceAll('"./shared-chunk.js"','"./shared-chunk.js?v='+id+'"')
  await writeFile(file.path,js)
}
const html=stamp(template)
if(html!==index)await writeFile('index.html',html)
if(id!==previous.id)await writeFile(releasePath,JSON.stringify({version,id},null,2)+'\n')
// The page downloads onnxruntime-web from a CDN (src/models.ts): the types and
// this checkout must be of the version it names.
const runtime=JSON.parse(await readFile('node_modules/onnxruntime-web/package.json','utf8')).version
if(!(await readFile('src/models.ts','utf8')).includes('onnxruntime-web@'+runtime+'/'))
  throw Error('src/models.ts does not download onnxruntime-web '+runtime)
console.log('XR Scanner v'+version+' · '+id)
