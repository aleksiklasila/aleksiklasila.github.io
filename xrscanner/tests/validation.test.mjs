import test from 'node:test'
import assert from 'node:assert/strict'
import {View} from '../src/frame.ts'
import {simulate} from '../src/demo.ts'
import {evaluate,evaluateConsistency,evaluatePhotos,renderDepth} from '../tools/validation.mjs'

const plane=d=>new Float32Array([-2,-2,-d,2,-2,-d,2,2,-d, -2,-2,-d,2,2,-d,-2,2,-d])
const frame=simulate([0,0,0],[0,0,-1],[[-3,-3,-1.1,3,3,-1]],0,64,64,0)

test('validation reads the nearest triangle on each ray, independent of order',()=>{
  const view=new View(frame)
  for(const order of [[1,2],[2,1]]){
    const positions=new Float32Array([...plane(order[0]),...plane(order[1])])
    const z=renderDepth(view,positions,64,64)
    assert.ok(z.every(v=>v===1))
  }
})

test('missing geometry cannot improve agreement by removing difficult pixels',()=>{
  const data=d=>evaluate(d?[{positions:plane(d)}]:[],[{id:1,f:frame}],3)
  assert.equal(data(1).within10cmPct,100)
  assert.equal(data(1.03).within2cmPct,0)
  assert.equal(data(1.03).within5cmPct,100)
  assert.equal(data(1.07).within5cmPct,0)
  assert.equal(data(.8).nearerOver10cmPct,100)
  assert.equal(data(1.3).fartherOver10cmPct,100)
  assert.equal(data(1.3).medianAbsCm,30)
  assert.equal(data(0).coveragePct,0)
  assert.equal(data(0).within10cmPct,0)
  assert.equal(data(0).within2cmPct,0)
  assert.equal(data(0).within5cmPct,0)
  assert.equal(data(0).medianAbsCm,null)
})

test('large errors are split by direction and cannot be hidden by deleting geometry',()=>{
  const score=d=>evaluate(d?[{positions:plane(d)}]:[],[{id:17,f:frame}],3)
  const front=score(.48),back=score(1.4),hole=score(0)
  assert.equal(front.nearerOver30cmPct,100)
  assert.equal(front.over50cmPct,100)
  assert.equal(back.fartherOver30cmPct,100)
  assert.equal(back.over50cmPct,0)
  assert.equal(back.mostLargeErrors[0].id,17)
  assert.equal(back.mostLargeErrors[0].fartherOver30cm,back.validRays)
  assert.equal(hole.over30cmPct,0)
  assert.equal(hole.missingOrOver30cmPct,front.missingOrOver30cmPct)
  assert.equal(hole.missingOrOver30cmPct,100)
  assert.equal(score(1).missingOrOver30cmPct,0)
})

test('photo comparison uses the recorded UV transform and counts holes on both paths',async()=>{
  const f={...frame,depth:new Float32Array(64*64),uv:frame.uv.slice()}
  // Flip U. The first feature sees a false depth, the second is missing.
  f.uv[0]=-1
  f.uv[12]=1
  f.depth[32*64+47]=1.25
  const rec={info:{options:{maxDepth:3}},packets:[{photo:true}],frame:async()=>f}
  const samples=[{id:0,width:64,height:64,samples:[[16.5,32.5,1],[32.5,32.5,1]]}]
  const {mesh,sensor}=await evaluatePhotos([{positions:plane(1)}],rec,samples)
  assert.equal(mesh.within10cmPct,100)
  assert.equal(sensor.coveragePct,50)
  assert.equal(sensor.fartherOver10cmPct,50)
  assert.equal(sensor.medianAbsCm,25)
  const outliers=await evaluatePhotos([{positions:plane(1.5)}],rec,samples)
  assert.equal(outliers.largestOver30cm[0].deltaCm,50)
  assert.equal(outliers.largestOver30cm[0].sensorM,1.25)
  assert.equal(outliers.largestOver30cm[1].sensorM,null)
  assert.equal((await evaluatePhotos([],rec,samples)).mesh.within10cmPct,0)
  await assert.rejects(evaluatePhotos([],rec,[...samples,...samples]),/Invalid photo track/)
})

// A textured floor photographed from a ring of cameras. Each photo can be
// rendered with its principal point moved by a known number of pixels.
async function texturedFloor(shifts=[]){
  const {PerspectiveCamera,Vector3}=await import('three')
  const W=96,H=128,texture=(x,z)=>128+50*Math.sin(x*97+Math.sin(z*67)*2)*Math.cos(z*131+x*29)
  return Array.from({length:8},(_,k)=>{
    const camera=new PerspectiveCamera(60,W/H,.05,10),angle=k/8*Math.PI*2
    camera.position.set(.25*Math.cos(angle),.6,.25*Math.sin(angle))
    camera.lookAt(0,0,0);camera.updateMatrixWorld();camera.updateProjectionMatrix()
    const projection=camera.projectionMatrix.toArray(),[dx,dy]=shifts[k]??[0,0]
    const shifted=[...projection];shifted[8]-=2*dx/W;shifted[9]+=2*dy/H
    const inverse=camera.projectionMatrix.clone().fromArray(shifted).invert()
    const data=new Uint8Array(W*H*4),p=new Vector3(),depth=new Float32Array(W*H)
    const forward=camera.getWorldDirection(new Vector3())
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      p.set(2*(x+.5)/W-1,1-2*(y+.5)/H,0).applyMatrix4(inverse).applyMatrix4(camera.matrixWorld).sub(camera.position)
      const t=-camera.position.y/p.y,value=texture(camera.position.x+p.x*t,camera.position.z+p.z*t)
      data.set([value,value,value,255],(x+y*W)*4)
      depth[x+y*W]=t*p.dot(forward)
    }
    return {id:k,f:{time:k,width:W,height:H,pose:camera.matrixWorld.toArray(),projection,uv:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],depth},
      image:{width:W,height:H,data}}
  })
}
const floor=y=>new Float32Array([-1,y,-1,-1,y,1,1,y,-1, 1,y,-1,-1,y,1,1,y,1])

test('photo consistency peaks at the photographed surface',async()=>{
  const photos=await texturedFloor(),scored=photos.filter(p=>p.id%2===0)
  const score=y=>evaluateConsistency([{positions:floor(y)}],photos,scored).median
  assert.ok(score(0)>.9,String(score(0)))
  assert.ok(score(0)>score(.01)+.05 && score(0)>score(-.01)+.05)
})

test('the explained photo share falls when geometry is missing, unlike the median',async()=>{
  const photos=await texturedFloor(),scored=photos.filter(p=>p.id%2===0)
  const whole=evaluateConsistency([{positions:floor(0)}],photos,scored)
  // Keep only a quarter of the floor: what remains still matches perfectly.
  const part=evaluateConsistency([{positions:new Float32Array([0,0,0,0,0,1,1,0,0, 1,0,0,0,0,1,1,0,1])}],photos,scored)
  assert.ok(whole.explained>.6,String(whole.explained))
  assert.ok(part.median>=whole.median-.02)
  assert.ok(part.explained<whole.explained*.6,JSON.stringify({part,whole}))
  const none=evaluateConsistency([],photos,scored)
  // The recording fixes the windows, so no mesh can drop a photo.
  assert.equal(none.explained,0)
  assert.equal(none.textured,whole.textured)
  assert.equal(part.textured,whole.textured)
})

test('photo registration recovers per-photo pixel shifts up to a common offset',async()=>{
  const {registerPhotos}=await import('../tools/registration.ts')
  // Up to about 1/40 of the image width, as measured on real scans.
  const shifts=[[0,0],[1,-.5],[-.5,1],[1.5,.5],[0,-1],[-1,0],[.5,.5],[-1.5,-.5]]
  const photos=(await texturedFloor(shifts)).map(({f,image})=>{
    const luminance=Float32Array.from({length:image.width*image.height},(_,i)=>image.data[i*4])
    return {f,width:image.width,height:image.height,luminance}
  })
  const result=registerPhotos(floor(0),photos)
  assert.ok(result.pairs>=8)
  const found=result.photos.map((p,i)=>[(photos[i].f.projection[8]-p.f.projection[8])*p.width/2,(p.f.projection[9]-photos[i].f.projection[9])*p.height/2])
  const mean=[0,1].map(a=>found.reduce((s,v)=>s+v[a],0)/8-shifts.reduce((s,v)=>s+v[a],0)/8)
  for(let i=0;i<8;i++)for(const a of [0,1])assert.ok(Math.abs(found[i][a]-shifts[i][a]-mean[a])<.6,JSON.stringify([i,found[i],shifts[i]]))
})
