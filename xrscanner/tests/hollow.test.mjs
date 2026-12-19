import test from 'node:test'
import assert from 'node:assert/strict'
import {Heap} from '../src/kernels.ts'

// A field (negative inside) on a small grid in the kernels' memory.
function grid(nx,ny,nz,inside){
  const heap=new Heap(false),n=nx*ny*nz,at=(i,j,k)=>i+nx*(j+ny*k)
  const F=heap.space('f',4*n),D=heap.space('d',4*n),O=heap.space('o',4*n),S=heap.space('s',16*Math.max(nx,ny,nz)+16)
  const field=new Float32Array(heap.buffer,F,n)
  for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)field[at(i,j,k)]=inside(i,j,k)?-.1:.5
  return {heap,n,at,F,D,O,S,field,read:p=>new Float32Array(heap.buffer,p,n)}
}

test('slice distance is the exact distance to the nearest open voxel of the slice',()=>{
  const nx=23,ny=3,nz=19
  // An ellipse with a notch, a different one in each slice.
  const g=grid(nx,ny,nz,(i,j,k)=>((i-11)/(9-j))**2+((k-9)/7)**2<1 && !(i>12 && Math.abs(k-9)<1+j))
  const most=g.heap.kernels.slice_distance(g.F,nx,ny,nz,g.D,g.S),d=g.read(g.D)
  let largest=0
  for(let j=0;j<ny;j++)for(let k=0;k<nz;k++)for(let i=0;i<nx;i++){
    let best=Infinity
    for(let c=-1;c<=nz;c++)for(let a=-1;a<=nx;a++){
      const open=a<0 || c<0 || a===nx || c===nz || g.field[g.at(a,j,c)]>=0
      if(open)best=Math.min(best,Math.hypot(a-i,c-k))
    }
    assert.ok(Math.abs(d[g.at(i,j,k)]-best)<1e-4,[i,j,k,d[g.at(i,j,k)],best].join())
    largest=Math.max(largest,best)
  }
  assert.ok(Math.abs(most-largest)<1e-4)
})

test('hollowing keeps a wall and a base and opens a narrowing dome',()=>{
  const nx=31,ny=24,nz=31,radius=j=>j<15?11:11-1.5*(j-14)
  const g=grid(nx,ny,nz,(i,j,k)=>j<21 && Math.hypot(i-15,k-15)<radius(j)),{kernels}=g.heap
  kernels.slice_distance(g.F,nx,ny,nz,g.D,g.S)
  kernels.hollow_field(g.F,g.D,nx,ny,nz,3,4,.1,g.O,g.S)
  const out=g.read(g.O)
  assert.ok(out[g.at(15,3,15)]<0,'base')
  for(let j=5;j<21;j++)assert.ok(out[g.at(15,j,15)]>0,'open above the base at '+j)
  // Above the wall's top the dome inside the wall is gone as well.
  assert.ok(g.field[g.at(20,16,15)]<0 && out[g.at(20,16,15)]>0,'dome')
  for(let j=0;j<14;j++)assert.ok(out[g.at(25,j,15)]<0,'wall at '+j)
  // Nothing outside the solid is filled, and a wall wider than it changes nothing.
  for(let p=0;p<g.n;p++)assert.ok(out[p]>=g.field[p])
  kernels.hollow_field(g.F,g.D,nx,ny,nz,Infinity,0,.1,g.O,g.S)
  assert.deepEqual(g.read(g.O),g.field)
})
