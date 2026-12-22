import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Pilot,play} from './pilot.mjs'
import {garage,modes} from '../src/round.ts'
import {virtualTime} from './virtual.mjs'

// Seeded, so a failure can be repeated.
function seeded(seed,run){
  const before=Math.random
  let s=seed
  Math.random=()=>(s=s*16807%2147483647)/2147483647
  return run().finally(()=>{Math.random=before})
}
async function drive(seed,run){
  const time=virtualTime()
  try{
    await seeded(seed,async()=>{
      const p=new Pilot(),step=async(n,each)=>{while(n--){each?.();p.frame();await time.run(1000/60)}}
      await step(120)
      await run(p,step)
    })
  }finally{time.restore()}
}

test('every game can be played through its buttons with every ride and keeps going',async()=>{
  const rows=[]
  for(const mode of modes.slice(1))for(const ride of garage[mode]){
    const o=await seeded(4711,()=>play(mode,ride,{seconds:50}))
    rows.push({mode,ride,seconds:Math.round(o.seconds),score:o.score,events:o.events,'longest gap':Math.round(o.gap),stuck:o.stuck})
    assert.ok(o.round.started,mode+' '+ride+' never started')
    assert.ok(o.events>1,mode+' '+ride+': nothing happened')
    assert.ok(o.stuck<45,mode+' '+ride+' stuck for '+o.stuck+' s')
  }
  console.table(rows)
})

test('a stick held through a knockdown keeps working afterwards',()=>drive(7,async(p,step)=>{
  p.start('race','robot')
  await step(60)
  const {arena}=p.r,stick=()=>p.hold('move',true,.6,-.6)
  p.think=()=>({})
  p.steer=stick
  await step(30)
  arena.hit(1,0,p.r.elapsed)
  for(let i=0;i<600 && !p.drive.play.down;i++){arena.hit(1,0,p.r.elapsed);await step(1)}
  assert.ok(p.drive.play.down)
  const lying=p.me.clone()
  await step(20)
  assert.ok(p.me.distanceTo(lying)<.03,'no driving while down')
  for(let i=0;i<600 && p.drive.play.down;i++)await step(1)
  const up=p.me.clone()
  await step(40)
  assert.ok(p.me.distanceTo(up)>.15,'moved '+p.me.distanceTo(up))
}))

test('a light bike held up by a wall peels off along it by itself',()=>drive(11,async(p,step)=>{
  p.start('tron','bike')
  p.think=()=>({})
  p.steer=()=>{}
  let held=0,most=0
  await step(60*25,()=>{
    const v=p.drive.chassis.velocity.length()
    held=!p.drive.play.down && p.r.elapsed>2 && v<.1?held+1/60:0
    most=Math.max(most,held)
  })
  assert.ok(most<1.6,'held up for '+most.toFixed(1)+' s')
}))
