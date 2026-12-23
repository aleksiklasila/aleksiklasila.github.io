import test from 'node:test'
import assert from 'node:assert/strict'
import {Landmarks,clarity,differ,pack,place,unpack} from '../src/landmarks.ts'
import {alike} from '../src/alike.ts'
import {inverse,project} from '../src/alignment.ts'

let s=9
const rnd=()=>(s=s*16807%2147483647)/2147483647
const code=()=>Uint32Array.from({length:4},()=>Math.floor(rnd()*2**32))
// The same spot seen again: some bits differ.
const again=(c,n=12)=>{const o=c.slice();for(let i=0;i<n;i++)o[Math.floor(rnd()*4)]^=1<<Math.floor(rnd()*32);return o}
// Seen from an eye, off by a few percent along the line of sight.
const seen=(p,eye,c,wrong=.05,n)=>{
  const u=[p.x-eye.x,p.y-eye.y,p.z-eye.z],l=Math.hypot(...u);for(let i=0;i<3;i++)u[i]/=l
  const a=1/(.008*l+.008)**2,b=1/(.07*l)**2-a,e=(rnd()*2-1)*wrong*l
  return {x:p.x+e*u[0],y:p.y+e*u[1],z:p.z+e*u[2],hits:1,at:0,code:again(c,n),sure:Float64Array.of(a+b*u[0]*u[0],a+b*u[1]*u[1],a+b*u[2]*u[2],b*u[0]*u[1],b*u[0]*u[2],b*u[1]*u[2])}
}
const things=Array.from({length:300},()=>({p:{x:rnd()*4-2,y:rnd()*1.2,z:rnd()*4-2},c:code()}))

test('a phone finds its place by what the room looks like, among things the other has not seen, or not at all',()=>{
  for(let k=0;k<5;k++){
    const f={x:rnd()*4-2,y:rnd()-.5,z:rnd()*4-2,yaw:rnd()*6-3},back=inverse(f)
    const theirs=things.map(({p,c})=>seen(p,{x:1.5,y:1.4,z:1.5},c)),shift=project(back,{x:-1.5,y:1.4,z:.5})
    // A tenth is in common.
    const mine=things.map(({p,c},i)=>seen(project(back,p),shift,i%10?code():c)),m=place(mine,theirs,shift,12000,rnd)
    const a=project(m.frame,shift),b=project(f,shift)
    assert.ok(clarity(m)>3,m.count+' '+m.other)
    assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<.08 && Math.abs(Math.sin((m.frame.yaw-f.yaw)/2))<.03)
  }
  const m=place(things.map(({p})=>seen(p,{x:0,y:1.4,z:0},code())),things.map(({p,c})=>seen(p,{x:0,y:1.4,z:0},c)),{x:0,y:0,z:0},12000,rnd)
  assert.ok(!m || !clarity(m))
})
test('looks from several sides make a place exact, and how sure it is follows from where it was seen',()=>{
  s=77
  const l=new Landmarks(),{p,c}=things[0]
  for(let i=0;i<8;i++)l.add([seen(p,{x:p.x+1.5*Math.sin(i),y:1.4,z:p.z+1.5*Math.cos(i)},c,.05,6)])
  assert.equal(l.list.length,1)
  const [m]=l.list
  assert.ok(Math.hypot(m.x-p.x,m.y-p.y,m.z-p.z)<.03 && m.hits===8)
  // From one picture, with the spot it was taken from.
  const eye={x:0,y:0,z:0},one=seen({x:0,y:0,z:-2},eye,c),[q]=unpack(pack([one]),eye,5)
  assert.ok(Math.hypot(q.x-one.x,q.y-one.y,q.z-one.z)<.01 && differ(q.code,one.code)===0)
  // Long along the line of sight.
  assert.ok(q.sure[2]<q.sure[1]/10 && q.sure[0]>5*q.sure[2])
  const full=new Landmarks(100)
  full.add(things.map(({p,c})=>seen(p,{x:0,y:1,z:0},c)))
  assert.ok(full.list.length<=100)
})
test('the kernel finds the same partners as comparing one by one',()=>{
  for(const [n,m] of [[37,51],[200,333],[5,3],[1,8],[0,9],[9,0]]){
    const a=Array.from({length:n},()=>({code:code()})),b=Array.from({length:m},()=>({code:code()}))
    for(let i=0;i<Math.min(n,m);i+=3)b[(i*7)%m]={code:again(a[i].code,5)}
    // Of equals the first one.
    if(m>8)b[8]=b[2]
    const to=[],first=[],low=Array(m).fill(129),from=Array(m).fill(-1)
    for(const [i,p] of a.entries()){
      let least=129,at=-1
      for(const [j,q] of b.entries()){const d=differ(p.code,q.code);if(d<least){least=d;at=j}if(d<low[j]){low[j]=d;from[j]=i}}
      to.push(at);first.push(least)
    }
    const r=alike(a,b)
    assert.deepEqual([[...r.to],[...r.first],[...r.from]],[to,first,from])
  }
})
