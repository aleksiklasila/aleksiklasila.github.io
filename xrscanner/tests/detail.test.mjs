import test from 'node:test'
import assert from 'node:assert/strict'
import {simulate} from '../src/demo.ts'
import {View} from '../src/frame.ts'
import {Fusion} from '../src/fusion.ts'
import {detectDetail,detailId,detailMesh,replaceForeground} from '../src/detail.ts'
import {estimateSurfaces} from '../src/surfaces.ts'
import {textureHeight,photoReferences} from '../src/reference.ts'
import {learnAppearance} from '../src/appearance.ts'
import {renderDepth} from '../src/raster.ts'

const floor=[-2,-.05,-2,2,0,2]

test('a dense tube keeps the through hole, wall thickness and contact plane above the old cap',()=>{
  const w=104,h=104,l=w,step=.003
  const field=new Float32Array(w*h*l)
  for(let k=0;k<l;k++)for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const r=Math.hypot(i-w/2,k-l/2)
    field[i+w*(j+h*k)]=Math.max(32.5-r,r-46.5,j-98.5)
  }
  const mesh=detailMesh({step,x:-w/2,y:0,z:-l/2,w,h,l,field,support:new Uint8Array(field.length).fill(17),floor:0,threshold:0})
  assert.ok(mesh.sourceTriangles>80000)
  assert.ok(mesh.positions.length/9<mesh.sourceTriangles/2)
  assert.ok(mesh.error<=step/16)
  assert.equal(mesh.euler,0)
  const p=mesh.positions
  let low=Infinity,high=-Infinity
  for(let i=0;i<p.length;i+=9){
    for(let j=i;j<i+9;j+=3){
      low=Math.min(low,p[j+1]);high=Math.max(high,p[j+1])
      assert.equal(mesh.stats[j/3*2],17)
      assert.equal(mesh.stats[j/3*2+1],-1)
    }
    // Sample the faces as well as their vertices. A collapsed chord
    // across the bore would pass a vertex-only check.
    const x=(p[i]+p[i+3]+p[i+6])/3,z=(p[i+2]+p[i+5]+p[i+8])/3
    const r=Math.hypot(x,z)/step
    assert.ok(r>=31.5 && r<=47.5,String(r))
  }
  assert.equal(low,0)
  assert.ok(Math.abs(high/step-98.5)<.01)
})

test('a replacement subject leaves no old fragments and counts the background exactly once',()=>{
  const triangle=(id,x)=>({id,positions:new Float32Array([x,0,0,x,.2,0,x,0,.2]),stats:new Float32Array(6)})
  const old=triangle(detailId,0),background=triangle(4,1),subject=triangle(detailId,.01)
  const map=new Map([[detailId,old],[4,background]])
  assert.equal(replaceForeground(map,subject,.02).triangles,2)
  assert.equal(map.get(detailId),subject)
  assert.equal(map.get(4),background)
})

// A rounded weight with a solid core and an open loop. Use different
// dimensions and viewing distances from the phone captures.
const weight=[floor,[-.14,.135,-.025,-.095,.31,.025],
  [.095,.135,-.025,.14,.31,.025],[-.14,.28,-.025,.14,.33,.025]]
function orbit(){
  return Array.from({length:28},(_,i)=>{
    const a=2*Math.PI*i/24
    const radius=i<24?.6:.18,height=i<24?.33+.12*Math.sin(a*3):.78
    const frame=simulate([radius*Math.sin(a),height,radius*Math.cos(a)],[0,.14,0],weight,i*120,96,96,.001)
    const v=new View(frame)
    for(let k=0;k<frame.depth.length;k++){
      const ray=v.point(k%96,Math.floor(k/96),1).sub(v.origin)
      const eye=v.origin.clone()
      eye.y-=.088
      const b=eye.dot(ray),d=b*b-(eye.lengthSq()-.112**2)*ray.lengthSq()
      if(d<0)continue
      const z=(-b-Math.sqrt(d))/ray.lengthSq()
      if(z>0 && (!frame.depth[k] || frame.depth[k]>z))frame.depth[k]=z
    }
    return frame
  })
}

test('multiple angles recover a solid weight with an open handle and closed surface',()=>{
  const frames=orbit(),planes=estimateSurfaces(frames,3)
  const d=detectDetail(frames,planes,.02)
  assert.ok(d)
  const inside=(x,y,z)=>d.field[Math.round(x/d.step)-d.x+d.w*(Math.round((y-d.floor)/d.step)+d.h*(Math.round(z/d.step)-d.z))]<0
  assert.ok(inside(0,.1,0) && inside(0,.3,0))
  for(let z=-.08;z<.08;z+=.005)assert.ok(!inside(0,.24,z))
  const mesh=detailMesh(d)
  assert.equal(mesh.euler,0)
  const p=mesh.positions,edges=new Map()
  assert.ok(p.length>900 && p.every(Number.isFinite))
  const ys=p.filter((_,i)=>i%3===1)
  assert.ok(Math.abs(ys.reduce((a,b)=>Math.max(a,b))-.33)<.02)
  assert.ok(Math.abs(ys.reduce((a,b)=>Math.min(a,b)))<.003)
  for(let i=0;i<p.length;i+=9){
    const vertices=[0,3,6].map(k=>p.subarray(i+k,i+k+3).join(','))
    for(let j=0;j<3;j++){
      const a=vertices[j],b=vertices[(j+1)%3]
      assert.notEqual(a,b)
      const key=[a,b].sort().join('/')
      const edge=edges.get(key)??{n:0,direction:0}
      edge.n++;edge.direction+=a<b?1:-1
      edges.set(key,edge)
    }
  }
  for(const edge of edges.values())assert.ok(edge.n===2 && !edge.direction)
  const patch={id:1,positions:new Float32Array([0,.17,0,.01,.17,0,0,.17,.01,1,.05,1,1.1,.05,1,1,.05,1.1]),stats:new Float32Array(12)}
  const map=new Map([[1,patch]])
  const result=replaceForeground(map,mesh,.02)
  assert.equal(result.triangles,p.length/9+1)
  assert.deepEqual(map.get(1).positions,patch.positions.slice(9))
  assert.equal(patch.positions.length,18)
  assert.equal(detectDetail(Array(20).fill(frames[0]),planes,.02),undefined)
  assert.equal(detectDetail(frames.slice(23).concat(frames.slice(23)),planes,.02),undefined)
})

test('automatic support surfaces admit distinct tabletops and ignore untextured images',()=>{
  const boxes=[floor,[-.6,0,-.8,.1,.48,.2]]
  const frames=Array.from({length:16},(_,i)=>simulate([i/12-.65,1.12,.4],[0,.2,-.25],boxes,i*120,96,96,.001))
  const planes=estimateSurfaces(frames,3)
  for(const y of [0,.48])assert.ok(planes.some(p=>p.normal[1]===-1 && Math.abs(y+p.offset)<.005))
  const simple=new Fusion({cell:.02,robust:false,maxDepth:3},frames)
  assert.equal(simple.options.planes,undefined)
  const live=new Fusion({cell:.02,robust:true,maxDepth:3},[],true)
  for(const f of frames)live.update(f)
  assert.ok(live.options.planes?.length)
  live.interrupt()
  assert.equal(live.options.planes,undefined)
  assert.equal(textureHeight(frames.map(f=>({...f,gray:{w:96,h:96,data:new Uint8Array(96**2)}})),0),undefined)
})

test('a seat too small for a plane is offered only as a weak level for photo confirmation',()=>{
  const seat=[-.125,.4,-.125,.125,.45,.125]
  const frames=Array.from({length:24},(_,i)=>{
    const a=2*Math.PI*i/24
    return simulate([1.1*Math.sin(a),1.2,1.1*Math.cos(a)],[0,.2,0],[floor,seat],i*120,96,96,.001)
  })
  const weak=[]
  const planes=estimateSurfaces(frames,3,weak)
  assert.deepEqual(planes.map(p=>Math.round(-p.offset*1000)),[0])
  assert.deepEqual(estimateSurfaces(frames,3).length,1)
  assert.ok(weak.some(p=>p.normal[1]===-1 && Math.abs(p.offset+.45)<.005))
  // Without photos to confirm it, fusion keeps only the floor.
  assert.equal(new Fusion({cell:.02,robust:true,maxDepth:3},frames).options.planes.length,1)
})

test('coherent ramps stay inclined even with broad spatial coverage',()=>{
  const frames=Array.from({length:12},(_,i)=>{
    const f=simulate([i/15-.35,.85,.3],[0,0,-.2],[floor],i*100,80,80,0)
    const v=new View(f)
    for(let k=0;k<f.depth.length;k++){
      const ray=v.point(k%80,Math.floor(k/80),1).sub(v.origin)
      f.depth[k]=(.16*v.origin.x-v.origin.y)/(ray.y-.16*ray.x)
    }
    return f
  })
  assert.ok(!estimateSurfaces(frames,3).some(p=>p.normal[1]===-1))
})

test('photo sampling respects withheld IDs and estimates a textured support independently of depth bias',async()=>{
  const frames=Array.from({length:24},(_,i)=>{
    const x=i*.056-.6
    const f=simulate([x,.62,.18],[x,0,0],[floor],i*100,128,112,0)
    const v=new View(f),data=new Uint8Array(4*f.depth.length)
    for(let k=0;k<f.depth.length;k++){
      const p=v.point(k%128,Math.floor(k/128),f.depth[k])
      const color=128+55*Math.sin(260*p.x+140*p.z)+40*Math.cos(160*p.x-105*p.z)
      data.fill(color,k*4,k*4+3)
      data[k*4+3]=255
      f.depth[k]*=1+.016/.62
    }
    return {f,photo:{width:128,height:112,data}}
  })
  const recording={images:frames.length,packets:frames,frame:async i=>frames[i].f}
  const refs=await photoReferences(recording,{start:1,end:23},i=>i%7!==2,async photo=>photo)
  assert.equal(refs.length,19)
  assert.ok(refs.every(f=>f.time/100%7!==2 && f.colors.every(Boolean)))
  // The search spans the fitted plane's tolerance, here wider than the bias.
  const y=textureHeight(refs,-.016,.03)
  assert.ok(Math.abs(y)<.005,String(y))
})

test('a large depth map still samples the end of the camera path within the photo budget',async()=>{
  const f=simulate([0,.6,.4],[0,0,0],[floor],0,480,270,0)
  const photo={width:2,height:2,data:new Uint8Array(16)}
  const packets=Array.from({length:128},()=>({photo}))
  const refs=await photoReferences({images:128,packets,frame:async()=>f},{start:0,end:128},
    ()=>true,async p=>p)
  assert.ok(refs.length<64 && refs.length>=10)
  assert.ok(refs[0].id<3 && refs.at(-1).id>=125)
  assert.ok(refs.length*(f.depth.length*6+12)<=32*1024**2)
})

test('learned appearance needs consistent image evidence and rejects unrelated masks',()=>{
  function solid(distorted){
    const step=.006,w=36,l=30,h=40,floor=0
    const field=new Float32Array(w*h*l)
    for(let k=0;k<l;k++)for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const dx=i-18,dz=k-15,taper=distorted?Math.max(0,7-j)*.55:0
      field[i+w*(j+h*k)]=.05*Math.max(Math.abs(dx)-12+taper,Math.abs(dz)-8+taper,
        j-28+(distorted?.16*(dx+12):0))
    }
    return detailMesh({x:-18,y:0,z:-15,step,w,h,l,field,floor,support:new Uint8Array(field.length).fill(15)})
  }
  const truth=solid(false),initial=solid(true)
  assert.equal(truth.euler,2)
  const frames=Array.from({length:12},(_,i)=>{
    const a=2*Math.PI*i/12,w=192,h=192
    const f=simulate([.48*Math.sin(a),.33,.48*Math.cos(a)],[0,.09,0],[],i*100,w,h,0)
    const view=new View(f),depth=renderDepth(view,truth.positions,w,h)
    const mask=Uint8Array.from(renderDepth(view,truth.positions,320,320),d=>d?255:0)
    if(i===0)mask.fill(0)
    return {...f,mask,colors:Uint16Array.from(depth,d=>d?12:2500),
      gray:{w,h,data:Uint8Array.from(depth,d=>d?45:190)}}
  })
  assert.equal(learnAppearance(frames.slice(0,9),initial),undefined)
  const result=learnAppearance(frames,initial)
  assert.equal(result.modelViews,11)
  assert.equal(result.frames[0].mask,undefined)
  assert.equal(frames[0].prediction,undefined)
  assert.ok(result.frames[0].prediction.some(p=>p>.9))
  assert.equal(result.improves(initial),false)
  assert.equal(result.improves(truth),true)
  for(const frame of frames)frame.gray.data.fill(100)
  assert.equal(learnAppearance(frames,initial).improves(truth),false)
})
