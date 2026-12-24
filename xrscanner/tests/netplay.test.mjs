import test from 'node:test'
import assert from 'node:assert/strict'
import {fuzz} from './fuzz.mjs'
import {connections,measure} from './sync.mjs'

// The virtual clock replaces the timers of the whole process, so none of
// these may overlap. node:test runs them in order.
test('phones agree on rides, pieces, clock and presses during ordinary play',async()=>{
  // Distances in metres, 95 % of frames. Rides turn every 0.4 s and jump.
  const limits={'same wifi':[.07,.03,40],'mobile':[.15,.06,120],'poor':[.36,.1,300]}
  for(const [name,[ride,piece,press]] of Object.entries(limits))for(const mode of ['deathmatch','siege']){
    const r=await measure(connections[name],{mode,seconds:25}),label=name+' '+mode+' '+JSON.stringify(r)
    assert.equal(r.drops,0,label)
    assert.equal(r.paused,0,label)
    assert.ok(r.shots>25 && r.missed===0,label)
    assert.ok(r.rides.p95<ride && r.press.p95<press && r.clock.p95<press,label)
    // A guest sees the time it is on the host, and nobody jumps.
    assert.ok(r.clock.p95<50 && r.jumps.max<.12,label)
    if(mode==='siege')assert.ok(r.pieces.p95<piece,label)
    assert.ok(r.join<2500,label)
  }
})

test('clocks and counters wrap around in the middle of a game without a hitch',async()=>{
  const r=await measure(connections.mobile,{mode:'deathmatch',seconds:40,wrap:true}),label=JSON.stringify(r)
  assert.equal(r.drops,0,label)
  assert.equal(r.paused,0,label)
  assert.ok(r.shots>50 && r.missed===0 && r.rides.p95<.15,label)
})

test('any mix of faults ends in one room that agrees on everything',async()=>{
  for(let seed=1;seed<=45;seed++)await fuzz(seed)
})

test('damaged packets never crash a phone or outlast the damage',async()=>{
  for(let seed=101;seed<=115;seed++)await fuzz(seed,{corrupt:.5})
})

test('a slow phone drives as far as a quick one',async()=>{
  const {network}=await import('./fake-peer.mjs'),{Phone}=await import('./fuzz.mjs'),{virtualTime}=await import('./virtual.mjs')
  const time=virtualTime()
  let s=5*48271
  const random=()=>(s=s*16807%2147483647)/2147483647
  Math.random=random
  try{
    const sim={random,net:network({latency:20,random}),phones:[],pointer:1,after:(ms,f)=>setTimeout(f,ms)}
    for(const [i,fps] of [60,12].entries()){
      const p=new Phone(sim,i)
      sim.phones.push(p)
      p.spot.set(i-.5,1,.3)
      setInterval(()=>p.tick(time.now),1000/fps)
    }
    const [host,guest]=sim.phones
    host.menu();host.click('hostRoom');guest.enter(host.room.key);host.click('closeRides')
    await time.run(4000)
    const way=[0,0],last=sim.phones.map(p=>p.drive.car.root.position.clone())
    for(let t=0;t<12000;t+=100){
      if(t%500===0)for(const p of sim.phones)p.press('gas',55)
      await time.run(100)
      sim.phones.forEach((p,i)=>{const q=p.drive.car.root.position;way[i]+=q.distanceTo(last[i]);last[i].copy(q)})
    }
    assert.ok(way[0]>3 && Math.abs(way[1]/way[0]-1)<.12,way.map(v=>v.toFixed(1))+' m')
  }finally{time.restore();delete globalThis.sessionStorage}
})
