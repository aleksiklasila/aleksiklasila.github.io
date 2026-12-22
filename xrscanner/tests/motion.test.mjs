import test from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {Avatar} from '../src/avatar.ts'
import {Round} from '../src/round.ts'
import {coords,grain,point} from '../src/poses.ts'
import {heading,predict,settle,spin} from '../src/predict.ts'
import {virtualTime} from './virtual.mjs'

const pose=(x,z,yaw,vx,vz,ride='crawler')=>({ride,position:new Vector3(x,0,z),yaw,pitch:0,roll:0,pivot:new Quaternion(),airborne:false,
  motion:{velocity:new Vector3(vx,0,vz),boost:false,descending:false}})
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))

// Poses leave every 50 ms and take a while. way gives the pose at a time.
async function watch(way,{delay=30,jitter=0,seconds=3}={}){
  const time=virtualTime(5000),steps=[],off=[],turns=[]
  try{
    const a=new Avatar(1),frame=1000/60,queue=[]
    let last,sent=0,got
    for(let t=0;t<seconds*1000;t+=frame){
      await time.run(frame)
      const now=time.now
      if(now-sent>=50){
        sent=now
        const p=way(now/1000)
        p.position=point(Int16Array.from(coords(p.position)),0)
        queue.push({p,at:now,due:now+delay+jitter*((queue.length*7)%5)/5})
      }
      while(queue[0]?.due<=now){
        const {p,at}=queue.shift()
        p.motion.spin=spin(got?.p,p,got?(at-got.at)/1000:1)
        got={p,at}
      }
      if(!got)continue
      a.show(got.p,frame/1000,0,false,(now-got.at)/1000)
      const real=way(now/1000),q=a.root.position.clone(),{y,w}=[...a.models.values()][0].root.quaternion,face=2*Math.atan2(y,w)
      if(t>500){
        if(last)steps.push(q.distanceTo(last))
        off.push(q.distanceTo(real.position))
        turns.push(Math.abs(wrap(face-real.yaw)))
      }
      last=q
    }
  }finally{time.restore()}
  return {steps,off:Math.max(...off),turn:Math.max(...turns)}
}

test('a ride that drives steadily moves evenly on the other phones',async()=>{
  for(const options of [{delay:5},{delay:60},{delay:60,jitter:60}]){
    const {steps,off}=await watch(t=>pose(.8*t-4,.3*t,0,.8,.3),options),even=Math.hypot(.8,.3)/60
    // It used to stand still for most of a frame with every packet.
    assert.ok(steps.every(s=>Math.abs(s-even)<.0016),'steps '+Math.min(...steps).toFixed(4)+' to '+Math.max(...steps).toFixed(4)+', '+even.toFixed(4))
    assert.ok(off<.006,'off by '+off)
  }
})

test('a curve goes on between packets, in place and in heading',async()=>{
  const w=1.8,r=.4
  const {off,turn}=await watch(t=>pose(r*Math.cos(w*t),-r*Math.sin(w*t),w*t,-r*w*Math.sin(w*t),-r*w*Math.cos(w*t)),{delay:60})
  assert.ok(turn<.03,'heading off by '+turn)
  assert.ok(off<.012,'off by '+off)
})

test('turning speed comes from two poses and is not made up',()=>{
  const a=pose(0,0,3.1,0,0),b=pose(0,0,-3.1,0,0)
  assert.ok(Math.abs(spin(a,b,.05)-(2*Math.PI-6.2)/.05)<1e-9,'the short way around')
  assert.equal(spin(undefined,b,.05),0)
  assert.equal(spin(a,b,2),0,'too long ago')
  a.motion.spin=1.5
  assert.equal(spin(a,a,.004),1.5,'the same pose passed on again')
  assert.ok(heading({...a,yaw:0},5)<.2,'a turn does not go on for long')
  assert.ok(predict({...pose(0,0,0,0,-1),motion:{...a.motion,velocity:new Vector3(0,0,-1),spin:2}},.1).x<0)
})

test('large differences go fast and rounding hardly moves anything',()=>{
  const big=new Vector3(.2,0,0),small=new Vector3(grain/4,0,0)
  settle(big,1/60);settle(small,1/60)
  assert.ok(big.x<.2*.79 && small.x>grain/4*.94)
})

test('zombies walk evenly on a guest',()=>{
  const host=new Round(),guest=new Round()
  for(const r of [host,guest]){r.start('survival','robot',120);r.started=true}
  const o=host.enemies[0],g=guest.enemies[0],steps=[]
  o.visible=true
  let last,clock=0,sent=-1
  for(let n=0;n<240;n++){
    clock+=1/60
    host.elapsed=clock
    o.position.set(.31*clock-.6,0,.12*clock)
    if(n%3===0){guest.present(Int16Array.from(host.snapshot(false,false)),.03);sent=n}
    guest.renderGuest(1/60)
    if(n>60)steps.push(g.position.distanceTo(last))
    last=g.position.clone()
  }
  const even=Math.hypot(.31,.12)/60
  assert.ok(steps.every(s=>Math.abs(s-even)<.0022),'steps '+Math.min(...steps).toFixed(4)+' to '+Math.max(...steps).toFixed(4)+', '+even.toFixed(4))
})
