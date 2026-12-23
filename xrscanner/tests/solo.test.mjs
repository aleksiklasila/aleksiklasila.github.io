import test from 'node:test'
import assert from 'node:assert/strict'
import {Object3D,Scene} from 'three'
import {Pilot} from './pilot.mjs'
import {garage,modes} from '../src/round.ts'
import {lean} from '../src/lean.ts'
import {virtualTime} from './virtual.mjs'

async function phone(run){
  const time=virtualTime(),before=Math.random
  let s=4321
  Math.random=()=>(s=s*16807%2147483647)/2147483647
  try{
    const kept=new Map(),storage={getItem:k=>kept.get(k)??null,setItem:(k,v)=>kept.set(k,String(v)),removeItem:k=>kept.delete(k)}
    const boot=()=>{
      const p=new Pilot()
      globalThis.sessionStorage=globalThis.localStorage=storage
      p.drive.setActive(true,true)
      p.step=async n=>{while(n--){p.frame();await time.run(1000/60)}}
      return p
    }
    await run(boot,kept)
  }finally{Math.random=before;time.restore();delete globalThis.sessionStorage;delete globalThis.localStorage}
}

test('a round alone goes on after a reload, in every game',()=>phone(async(boot,kept)=>{
  for(const mode of modes.slice(1)){
    let p=boot()
    await p.step(120)
    p.start(mode,garage[mode][0])
    await p.step(900)
    const r=p.r
    assert.ok(r.started,mode)
    if(p.drive.play.ended)continue
    p.drive.play.keep()
    const was={points:r.points,health:r.health,elapsed:r.elapsed,wave:r.horde.wave,scores:[...r.arena.scores],bots:r.arena.bots}
    // The tab is gone without a goodbye.
    p=boot()
    await p.step(60)
    assert.ok(!p.get('resumePanel').hidden,mode+' offers to go on')
    p.get('resumeRoom').onclick()
    assert.ok(p.get('resumePanel').hidden)
    const next=p.r
    assert.equal(next.mode,mode)
    assert.equal(next.ride,r.ride)
    assert.ok(Math.abs(next.elapsed-was.elapsed)<1.1,mode+' clock')
    if(mode!=='paint')assert.deepEqual([next.points,next.arena.scores,next.arena.bots],[was.points,was.scores,was.bots],mode)
    if(mode==='survival')assert.ok(next.health===was.health && next.horde.wave>=was.wave)
    for(let i=0;i<12 && !p.drive.play.ended && !(next.started && next.elapsed>was.elapsed+.5);i++)await p.step(100)
    assert.ok(p.drive.play.ended || next.started && next.elapsed>was.elapsed,mode+' runs')
    p.drive.setActive(false)
    kept.clear()
  }
}))

const solo=kept=>kept.has('xr-play-solo')
test('closing AR keeps the round, giving up or starting another one does not',()=>phone(async(boot,kept)=>{
  const p=boot()
  await p.step(120)
  p.start('survival','robot')
  await p.step(400)
  p.drive.setActive(false)
  assert.ok(!p.r)
  p.drive.setActive(true,true)
  assert.match(p.get('resumeInfo').textContent,/survival/i)
  p.get('forgetRoom').onclick()
  assert.ok(p.get('resumePanel').hidden && !solo(kept) && !p.get('rideMenu').hidden)
  p.start('race','robot')
  await p.step(400)
  assert.ok(solo(kept))
  p.get('resign').onclick()
  assert.ok(!solo(kept))
  // Something from another version is no use.
  kept.set('xr-play-solo',JSON.stringify({protocol:1,round:[1,2],at:Date.now()}))
  p.drive.setActive(false);p.drive.setActive(true,true)
  assert.ok(p.get('resumePanel').hidden)
}))

test('hidden pieces wait, and are in place in the frame that shows them',()=>{
  const scene=new Scene(),root=lean(new Object3D()),piece=new Object3D(),part=new Object3D()
  scene.add(root);root.add(piece);piece.add(part)
  piece.visible=false
  root.position.x=1;piece.position.y=2;part.position.z=3
  scene.updateMatrixWorld()
  assert.equal(part.matrixWorld.elements[13],0)
  piece.visible=true
  scene.updateMatrixWorld()
  assert.deepEqual([...part.matrixWorld.elements.slice(12,15)],[1,2,3])
  root.position.x=5
  scene.updateMatrixWorld()
  assert.equal(part.matrixWorld.elements[12],5)
})
