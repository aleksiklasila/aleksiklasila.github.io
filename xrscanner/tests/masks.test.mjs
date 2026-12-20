import test from 'node:test'
import assert from 'node:assert/strict'
import {Heap} from '../src/kernels.ts'
import {merge,starts} from '../src/track.ts'

const w=40,h=32
const mask=inside=>Float32Array.from({length:w*h},(_,i)=>inside(i%w,Math.floor(i/w))?3:-3)
const disc=(cx,cy,r)=>(x,y)=>Math.hypot(x-cx,y-cy)<r
const overlap=(a,b)=>{let i=0,u=0;for(let k=0;k<a.length;k++){const p=a[k]>0,q=b[k]>0;i+=p&&q;u+=p||q}return i/u}
const put=(heap,name,values)=>{const p=heap.space(name,4*values.length);new values.constructor(heap.buffer,p,values.length).set(values);return p}

test('tracks that agree outvote tracks that went elsewhere',()=>{
  const heap=new Heap(false),views=3
  const good=v=>[12+v,14,8],truth=[0,1,2].map(v=>mask(disc(...good(v))))
  // Three tracks of the object with small errors, one lost, two on other
  // things: no majority, but only the good ones agree with each other.
  const tracks=[
    v=>disc(12+v,14,8.4),()=>()=>false,v=>disc(12+v,14.3,8),v=>disc(30-v,20,6),v=>disc(11.8+v,14,8),v=>disc(28,8+v,5)
  ].map(t=>truth.map((_,v)=>mask(t(v))))
  const all=new Float32Array(tracks.length*views*w*h)
  tracks.flat().forEach((m,i)=>all.set(m,i*w*h))
  const {logits,agreement}=merge(heap,all,tracks.length,views,w*h)
  for(let v=0;v<views;v++){
    const q=overlap(logits.subarray(v*w*h,(v+1)*w*h),truth[v])
    assert.ok(q>.9,'view '+v+' '+q)
  }
  assert.ok(agreement>=0 && agreement<=1)
})

test('a track that lost the object in a view does not vote there',()=>{
  const here=mask(disc(20,15,9)),gone=new Float32Array(w*h).fill(-1024)
  const tracks=[[here,here],[here,gone],[here,here],[here,gone]].flat(),all=new Float32Array(tracks.length*w*h)
  tracks.forEach((m,i)=>all.set(m,i*w*h))
  const {logits}=merge(new Heap(false),all,4,2,w*h)
  assert.deepEqual(logits.subarray(w*h),here)
})

test('one track is its own answer',()=>{
  const one=mask(disc(20,15,9))
  const {logits,agreement}=merge(new Heap(false),one,1,1,w*h)
  assert.deepEqual(logits,one)
  assert.equal(agreement,1)
})

test('tracks start in the photos asked for, spread over them',()=>{
  const W=200,H=400,views=[...Array(20).keys()].map(i=>2*i),from=[...Array(10).keys()].map(i=>10+i)
  const list=starts(views,from,()=>({box:[20,40,120,240],inside:[70,140]}),W,H)
  assert.equal(list.length,6)
  assert.ok(list.every(s=>s.at>=10))
  assert.equal(new Set(list.map(s=>s.at)).size,6)
  assert.deepEqual([...list[0].labels],[2,3,1])
  assert.deepEqual([...list[0].points].map(Math.round),[102,102,614,614,358,358])
  // Few photos are not asked twice, and a point needs no box.
  const few=starts([0,4],[0,1],()=>({inside:[50,100]}),W,H)
  assert.equal(few.length,2)
  assert.deepEqual([...few[0].labels],[1])
  assert.equal(starts([0,4],[],()=>({inside:[]}),W,H).length,0)
})

test('a missing part connects to the hull, and its middle is found',()=>{
  const heap=new Heap(false),nx=20,ny=30,nz=20,n=nx*ny*nz,grid=f=>Float32Array.from({length:n},(_,i)=>f(i%nx,Math.floor(i/nx)%ny,Math.floor(i/(nx*ny))))
  const body=(x,y,z)=>Math.hypot(x-9,z-9)<4 && y<15,cap=(x,y,z)=>Math.abs(x-9)<4 && Math.abs(z-9)<4 && y>=15 && y<22
  const apart=(x,y,z)=>x>14 && y>3 && y<27 && z>11
  const depth=put(heap,'d',grid((...p)=>body(...p)?-1:1)),evidence=put(heap,'e',grid((...p)=>body(...p) || cap(...p) || apart(...p)?.95:.4))
  const F=heap.space('f',4*n),Q=heap.space('q',4*n),O=heap.space('o',4)
  const find=q=>heap.kernels.part_seed(depth,evidence,nx,ny,nz,q,F,Q,O)
  assert.equal(find(.9),4)
  const at=new Uint32Array(heap.buffer,O,1)[0]
  assert.deepEqual([at%nx,Math.floor(at/nx)%ny,Math.floor(at/(nx*ny))],[9,18,9])
  assert.equal(find(.96),0)
})

test('a projection is moved to where it overlaps its mask, between cells too',()=>{
  const heap=new Heap(false),m=put(heap,'m',mask(disc(22.5,15,9)))
  const bins=put(heap,'b',Uint32Array.from({length:w*h},(_,i)=>disc(17,18,9)(i%w,Math.floor(i/w))?7:2)),out=heap.space('o',8)
  heap.kernels.align_outline(m,bins,w,h,7,out)
  const [x,y]=new Float32Array(heap.buffer,out,2)
  assert.ok(Math.abs(x-5.5)<.6 && Math.abs(y+3)<.6,x+','+y)
})

test('only holes that do not show the background are closed',()=>{
  const heap=new Heap(false)
  const label=disc(12,15,3),grip=disc(27,15,3),body=(x,y)=>x>4 && x<35 && y>5 && y<26
  const m=put(heap,'m',mask((x,y)=>body(x,y) && !label(x,y) && !grip(x,y)))
  // The label differs from the background, the grip shows it, and the open
  // surroundings are never closed.
  const r=put(heap,'r',Float32Array.from({length:w*h},(_,i)=>label(i%w,Math.floor(i/w))?60:grip(i%w,Math.floor(i/w))?4:90))
  const closed=heap.kernels.close_holes(m,r,30,w,h,heap.space('s',w*h),heap.space('q',4*w*h))
  assert.deepEqual(new Float32Array(heap.buffer,m,w*h).map(v=>v>0?1:0),mask((x,y)=>body(x,y) && !grip(x,y)).map(v=>v>0?1:0))
  assert.equal(closed,mask(label).filter(v=>v>0).length)
})

test('pieces of a mask apart from the hull are emptied',()=>{
  const heap=new Heap(false),own=disc(14,16,8),spur=(x,y)=>y===16 && x>=20 && x<26,other=disc(33,8,4)
  const m=put(heap,'m',mask((x,y)=>own(x,y) || spur(x,y) || other(x,y)))
  const b=put(heap,'b',Uint32Array.from({length:w*h},(_,i)=>disc(13,16,7)(i%w,Math.floor(i/w))?5:4))
  const n=heap.kernels.drop_strays(m,b,5,w,h,heap.space('s',w*h),heap.space('q',4*w*h))
  assert.equal(n,mask(other).filter(v=>v>0).length)
  assert.deepEqual(new Float32Array(heap.buffer,m,w*h).map(v=>v>0?1:0),mask((x,y)=>own(x,y) || spur(x,y)).map(v=>v>0?1:0))
})

test('prompt points lie inside the visible part, apart from each other',()=>{
  const heap=new Heap(false),bar=(x,y)=>y>12 && y<19 && x>3 && x<36,hidden=x=>x>30
  const own=Float32Array.from({length:w*h},(_,i)=>bar(i%w,Math.floor(i/w))?1:0)
  const map=own.map((z,i)=>hidden(i%w)?.5:z||2),out=heap.space('o',32)
  const n=heap.kernels.prompt_points(put(heap,'a',own),put(heap,'b',map),w,h,4,.3,heap.space('s',4*w*h),out)
  const p=new Float32Array(heap.buffer,out,2*n)
  assert.ok(n>=2)
  for(let i=0;i<n;i++){
    assert.ok(bar(p[2*i],p[2*i+1]) && !hidden(p[2*i]),[p[2*i],p[2*i+1]].join())
    for(let j=0;j<i;j++)assert.ok(Math.hypot(p[2*i]-p[2*j],p[2*i+1]-p[2*j+1])>3)
  }
})
