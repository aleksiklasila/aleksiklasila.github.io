import test from 'node:test'
import assert from 'node:assert/strict'
import {qr,qrPath} from '../src/qr.ts'

// Reads a code the way the standard says, without the error correction: the
// format, the mask, the zigzag and the blocks.
function read(m){
  const n=m.length,version=(n-17)/4
  let f=0
  for(let i=0;i<8;i++)f|=Number(m[8][n-1-i])<<i
  for(let i=8;i<15;i++)f|=Number(m[n-15+i][8])<<i
  f=(f^0x5412)>>10
  assert.equal(f>>3,0,'level M')
  const mask=[(x,y)=>(x+y)%2,(x,y)=>y%2,x=>x%3,(x,y)=>(x+y)%3,(x,y)=>((y>>1)+Math.floor(x/3))%2,(x,y)=>x*y%2+x*y%3,(x,y)=>(x*y%2+x*y%3)%2,(x,y)=>((x+y)%2+x*y%3)%2][f&7]
  const last=n-7,places=version<2?[]:version<7?[6,last]:[6,(6+last)/2,last]
  const taken=(x,y)=>x===6 || y===6 || x<9 && y<9 || x<9 && y>n-9 || x>n-9 && y<9 || version>6 && (x<6 && y>n-12 || y<6 && x>n-12) ||
    places.some(u=>places.some(v=>!(u===6 && v===6 || u===6 && v===last || u===last && v===6) && Math.abs(x-u)<3 && Math.abs(y-v)<3))
  const bits=[]
  for(let right=n-1,up=true;right>0;right-=2,up=!up){
    if(right===6)right--
    for(let k=0;k<n;k++)for(const x of [right,right-1]){const y=up?n-1-k:k;if(!taken(x,y))bits.push(Number(m[y][x])^Number(!mask(x,y)))}
  }
  const words=Array.from({length:bits.length>>3},(_,i)=>bits.slice(8*i,8*i+8).reduce((s,b)=>s*2+b,0))
  const [a,b,c=0,d=0]=[[1,16],[1,28],[1,44],[2,32],[2,43],[4,27],[4,31],[2,38,2,39],[3,36,2,37],[4,43,1,44]][version-1]
  const blocks=Array.from({length:a+c},()=>[])
  let at=0
  for(let i=0;i<Math.max(b,d);i++)for(let k=0;k<a+c;k++)if(i<(k<a?b:d))blocks[k].push(words[at++])
  const all=blocks.flat(),wide=version>9
  assert.equal(all[0]>>4,4,'bytes')
  const length=wide?(all[0]&15)<<12|all[1]<<4|all[2]>>4:(all[0]&15)<<4|all[1]>>4,from=wide?2:1
  return new TextDecoder().decode(Uint8Array.from({length},(_,i)=>(all[from+i]&15)<<4|all[from+i+1]>>4))
}

test('an invite of any length can be read back from its code',()=>{
  const link='https://aleksiklasila.github.io/xrscanner/#play=0123456789abcdef01234567'
  assert.equal(read(qr(link)),link)
  assert.equal(qr(link).length,37)
  for(let n=1;n<=213;n++){const t='abcdefghij'.repeat(22).slice(0,n);assert.equal(read(qr(t)),t,n+' bytes')}
  assert.equal(read(qr('Käyttäjä 🎲')),'Käyttäjä 🎲')
  assert.equal(qr('x'.repeat(214)),undefined)
})
test('the picture has every dark square once and a margin of four',()=>{
  const m=qr('hello'),{size,d}=qrPath(m)
  let dark=0
  for(const [,x,y,w] of d.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)){
    dark+=+w
    assert.ok(+x>3 && +y>3 && +x + +w<=size-4 && +y<size-4)
  }
  assert.equal(dark,m.flat().filter(Boolean).length)
})
