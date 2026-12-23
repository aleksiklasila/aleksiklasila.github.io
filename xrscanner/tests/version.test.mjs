import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

test('the shipped page, app and worker use one release and shared module cache key',async()=>{
  const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8')
  const {version,id}=JSON.parse(await read('build/version.json'))
  const [html,app,worker]=await Promise.all(['index.html','build/app.js','build/worker.js'].map(read))
  assert.match(version,/^\d+\.\d+\.\d+$/)
  assert.match(id,/^[a-f0-9]{10}$/)
  assert.ok(html.includes('<title>XR Scanner v'+version+'</title>'))
  assert.ok(html.includes('./build/app.js?v='+id))
  assert.ok(html.includes('./style.css?v='+id))
  assert.ok(app.includes(version))
  assert.ok(app.includes('./worker.js?v='))
  for(const name of ['peer','matcher','eyes']){
    assert.ok(app.includes('./'+name+'.js?v='))
    assert.ok((await read('build/'+name+'.js')).length>0)
  }
  for(const entry of [app,worker]){
    assert.ok(entry.includes('./shared-chunk.js?v='+id))
    assert.ok(entry.includes('"'+id+'"'))
    assert.ok(!entry.includes('__XR_BUILD_ID__'))
  }
})

test('PeerJS still has what a phone needs to notice that the server took it back',async()=>{
  // Room.greet in src/room.ts. The server says nothing in that case.
  const peer=await readFile(new URL('../build/peer.js',import.meta.url),'utf8')
  for(const name of ['get socket()','_handleMessage(','this._socket=','"OPEN"'])assert.ok(peer.replace(/\s/g,'').includes(name.replace(/\s/g,'')),name)
})
