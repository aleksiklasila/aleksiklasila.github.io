import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Vector3} from 'three'
import {GameScan} from '../src/gameScan.ts'
import {Ground} from '../src/ground.ts'
import {simulate} from '../src/demo.ts'
import {GameCamera} from '../src/games.ts'
import {settle} from '../src/relocate.ts'

// Sofa, table on legs, cabinet and two walls, scanned with noisy depth.
const boxes=[[-6,-.1,-6,6,0,6],[-1.9,0,-1.6,-.9,.45,-.4],[.5,.68,-.2,1.5,.72,.5],[.5,0,-.2,.55,.68,-.15],[1.45,0,-.2,1.5,.68,-.15],[.5,0,.45,.55,.68,.5],[1.45,0,.45,1.5,.68,.5],[.2,0,-2.2,1.1,.9,-1.8],[-2.4,0,-2.3,2.4,2.2,-2.2],[-2.5,0,-2.3,-2.4,2.2,2.4]]
const scan=new GameScan(),ground=new Ground()
let t=0
for(let k=0;k<420;k++){
  const a=k/420*Math.PI*4,x=1.3*Math.sin(a),z=.3+1.3*Math.cos(a),look=a+Math.PI+.7*Math.sin(k/9)
  ground.apply(scan.update(simulate([x,1.45,z],[x+1.2*Math.sin(look),.1,z+1.2*Math.cos(look)],boxes,t+=50,160,120,.012),[0,0]).changes)
}
let seed=11
const random=()=>(seed=seed*16807%2147483647)/2147483647
const frame=(eye,to)=>simulate(eye,to,boxes,t+=33,64,48,.02)
// The phone reports poses in coordinates that may have changed.
const shown=(f,change)=>({...f,pose:change.clone().multiply(new Matrix4().fromArray(f.pose)).elements.slice()})
function drive(change,moves,lose){
  const camera=new GameCamera(),spot=(d=0)=>{const a=random()*6.28;return [[-.1+.6*Math.sin(a)*random()+d,1.4,.6+.5*Math.cos(a)*random()],[]]}
  const [eye]=spot(),look=random()*6.28,to=[eye[0]+1.1*Math.sin(look),.2,eye[2]+1.1*Math.cos(look)]
  const judge=f=>(moved,held,gap)=>settle(f,ground,moved,held,gap)
  for(let i=0;i<5;i++)camera.update({transform:{matrix:frame(eye,to).pose}},true,judge(frame(eye,to)))
  if(lose)for(let i=0;i<20;i++)camera.update(undefined,true)
  const a=random()*6.28,by=[moves*Math.sin(a),0,moves*Math.cos(a)],eye2=eye.map((v,i)=>v+by[i]),to2=to.map((v,i)=>v+by[i])
  for(let i=0;i<6;i++){
    const f=shown(frame(eye2,to2),change)
    camera.update({transform:{matrix:f.pose}},true,judge(f))
  }
  assert.ok(camera.tracked)
  const at=new Vector3().setFromMatrixPosition(new Matrix4().fromArray(camera.transform.matrix))
  return at.distanceTo(new Vector3(...eye2))
}
const spread=list=>{list.sort((a,b)=>a-b);return {median:+list[list.length>>1].toFixed(3),p90:+list[Math.floor(.9*list.length)].toFixed(3),max:+list.at(-1).toFixed(3)}}

test('after a loss the game stays where it was in the room',()=>{
  const n=30,run=(change,moves,lose)=>spread(Array.from({length:n},()=>drive(change(),moves,lose)))
  const same=()=>new Matrix4(),other=()=>new Matrix4().makeRotationY(random()*6-3).setPosition(random()*4-2,random()*.6-.3,random()*4-2)
  const out={
    'walked 80 cm unseen':run(same,.8,true),
    'coordinates changed':run(other,0,false),
    'changed while lost':run(other,0,true),
    'changed and moved 25 cm':run(other,.25,true)
  }
  const began=performance.now()
  for(let i=0;i<10;i++)settle(shown(frame([0,1.4,.6],[.5,.2,-.4]),new Matrix4().makeTranslation(.3,0,.2)),ground,new Matrix4().makeTranslation(3,0,0),new Matrix4().makeTranslation(-3,0,0),false)
  console.table(out)
  console.log('worst case',((performance.now()-began)/10).toFixed(1),'ms')
  assert.ok(out['walked 80 cm unseen'].p90<.05)
  assert.ok(out['coordinates changed'].p90<.05 && out['changed while lost'].p90<.05)
  assert.ok(out['changed and moved 25 cm'].median<.12)
})
