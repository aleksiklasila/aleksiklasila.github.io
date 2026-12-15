import test from 'node:test'
import assert from 'node:assert/strict'
import {Recording} from '../src/recording.ts'
import {encodeFrames} from '../src/frame.ts'
import {Fusion} from '../src/fusion.ts'
import {demoFrame} from '../src/demo.ts'

const info=()=>({options:{cell:.02,robust:true,maxDepth:3},created:'2026-12-15',browser:'test',
  interruptions:[{time:95,reason:'hidden'}],truncated:false})
test('ZIP preserves raw samples, missing photos, time, orientation, decisions and exact re-fusion',async()=>{
  const rec=new Recording(info())
  const frames=[]
  const jpg=new Blob([new Uint8Array([255,216,255,217])],{type:'image/jpeg'})
  for(let i=0;i<5;i++){
    const f=demoFrame(i)
    const raw=Uint16Array.from(f.depth,v=>Math.round(v*1000))
    if(i===1)f.interrupted=true
    if(i%2===0)f.depth=Float32Array.from(raw,v=>v*.001)
    frames.push(f)
    rec.append(f,i%2?f.depth.buffer:raw.buffer,i%2?'float32':'luminance-alpha',i%2?1:.001,
      i!==2,i===0?Promise.resolve(jpg):undefined,[720,540],90)
    raw.fill(0)
  }
  rec.packets[0].entry.outcome={state:'ok',center:1,views:1,triangles:0}
  rec.info.note='Seat width 45 cm'
  const zip=await rec.file()
  assert.equal(await zip.slice(0,2).text(),'PK')
  const r=await Recording.open(zip)
  assert.equal(r.images,1)
  assert.equal(r.info.failure,undefined)
  assert.equal(r.summary().submitted,4)
  assert.equal(r.summary().firstGaps[0].id,1)
  assert.deepEqual(r.summary().outcomes,{ok:1})
  assert.equal(r.summary().note,rec.info.note)
  assert.equal(r.packets[0].entry.validPixels,frames[0].depth.filter(v=>v>0).length)
  assert.equal(r.duration,.4)
  assert.deepEqual(r.info,rec.info)
  assert.equal(r.packets[2].entry.submitted,false)
  assert.equal(r.packets[0].entry.orientation,90)
  assert.deepEqual(r.packets[0].entry.outcome,rec.packets[0].entry.outcome)
  assert.deepEqual(await r.packets[0].photo.arrayBuffer(),await jpg.arrayBuffer())
  const a=new Fusion(r.info.options),b=new Fusion(r.info.options)
  for(const [i,f] of frames.entries()){
    const out=await r.frame(i)
    assert.deepEqual(f,out)
    assert.deepEqual(a.update(f),b.update(out))
  }
  await assert.rejects(Recording.open(zip.slice(0,-40)))
  const data=new Uint8Array(await zip.arrayBuffer())
  const at=Buffer.from(data).indexOf(Buffer.from(await jpg.arrayBuffer()))
  assert.ok(at>0)
  data[at]^=1
  await assert.rejects(Recording.open(new Blob([data])))
})

test('old XRD1 recordings open and can be re-saved',async()=>{
  const f=demoFrame(2)
  const rec=await Recording.open(encodeFrames([f]))
  assert.deepEqual(await (await Recording.open(await rec.file())).frame(0),f)
})

test('reject inconsistent raw lengths and invalid settings on import',async()=>{
  const r=new Recording(info())
  const f=demoFrame(0)
  r.append(f,new ArrayBuffer(16),'unsigned-short',.001,true)
  await assert.rejects(Recording.open(await r.file()),/length/)
  r.info.options.cell=-1
  await assert.rejects(Recording.open(await r.file()),/manifest/)
})

test('camera or JPEG errors notify the live app and mark the saved partial recording',async()=>{
  for(const shot of [()=>Promise.reject(Error('readback failed')),()=>Promise.resolve(null)]){
    const rec=new Recording({...info(),requestedColor:true})
    const alerts=[]
    rec.onPhotoError=msg=>alerts.push(msg)
    const f=demoFrame(0)
    rec.append(f,f.depth.buffer,'float32',1,true,shot())
    const file=await rec.file()
    assert.equal(alerts.length,1)
    assert.match(alerts[0],/Photo capture failed/)
    const read=await Recording.open(file)
    assert.equal(read.summary().failure,alerts[0])
    assert.equal(read.images,0)
    assert.deepEqual(await read.frame(0),f)
  }
})
