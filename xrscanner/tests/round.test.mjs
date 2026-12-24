import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Round,header,validRound} from '../src/round.ts'

function floor(ledge=false){
  const map=new Map()
  for(let i=-12;i<12;i++)for(let j=-12;j<12;j++){
    const y=ledge && j<3?.65:0,x=i*.16,z=j*.16
    const positions=new Float32Array([x,y,z,x+.16,y,z,x+.16,y,z+.16,x,y,z,x,y,z+.16,x+.16,y,z+.16])
    map.set(map.size,{id:map.size,positions})
  }
  return map
}

test('trial waits for a measured target, awards one point per ring and excludes paused time',()=>{
  const game=new Round(),p=new Vector3(),world=floor(),original=structuredClone(world)
  game.start('trial','crawler',30)
  const frame=(t,map=world)=>game.update(t,p,p,map,.02)
  frame(100,new Map())
  frame(5100)
  assert.equal(game.elapsed,0)
  assert.ok(game.target.visible && game.target.position.distanceTo(p)>.5)
  p.copy(game.target.position)
  frame(6100)
  frame(6200)
  assert.equal(game.points,1)
  assert.ok(game.target.position.distanceTo(p)>.4)
  game.pause()
  frame(40000)
  assert.equal(game.elapsed,1.1)
  frame(68800)
  assert.equal(game.finished,false)
  p.copy(game.target.position)
  frame(69000)
  assert.equal(game.finished,true)
  assert.equal(game.elapsed,30)
  assert.equal(game.points,1,'no scoring after the buzzer')
  assert.deepEqual(world,original)
  for(const seconds of [30,60,120,240]){
    game.start('trial','robot',seconds)
    frame(0)
    assert.equal(game.points,0)
    frame(seconds*1000)
    assert.ok(game.finished)
  }
})

test('missing terrain keeps the clock, checkpoint, pickups and pursuing enemies active',()=>{
  const game=new Round(),p=new Vector3(),world=floor(),gap=new Map()
  game.start('trial','robot',60)
  game.update(0,p,p,world,.02)
  const target=game.target.position.clone()
  game.update(2000,p,p,gap,.02)
  assert.ok(game.target.visible && game.target.position.equals(target))
  assert.equal(game.elapsed,2)
  for(const ride of ['robot','crawler']){
    game.start('survival',ride,60)
    game.update(0,p,p,world,.02)
    const enemy=game.enemies[0],start=enemy.position.clone()
    for(let t=40;t<=2000;t+=40)game.update(t,p,p,gap,.02)
    // A car revs the engine a little longer before it comes.
    if(ride==='crawler')for(let t=2040;t<=4000;t+=40)game.update(t,p,p,gap,.02)
    assert.ok(enemy.visible && enemy.position.distanceTo(start)>.05)
    if(ride==='robot')assert.ok(game.supplies.visible)
    assert.ok(Math.abs(game.elapsed-(ride==='crawler'?4:2))<1e-6)
  }
})

test('time trial prefers new terrain over returning along the route',()=>{
  const game=new Round(),p=new Vector3(),world=floor()
  game.start('trial','crawler',60)
  for(let i=0;i<5;i++){
    p.x=-1.6+i*.32
    game.update(i*100,p,p,world,.02)
    game.target.position.set(0,0,-1.7)
  }
  game.target.position.copy(p)
  game.update(600,p,p,world,.02)
  assert.ok(game.target.visible)
  for(let x=-1.6;x<=-.32;x+=.32)assert.ok(game.target.position.distanceTo(new Vector3(x,0,0))>1)
  game.resetTerrain()
  assert.equal(game.trail.length,0)
})

test('shooting follows robot yaw, spends ammo on misses and hits only the first target with a pistol',()=>{
  const game=new Round(),p=new Vector3(),world=floor()
  game.start('survival','robot',60)
  game.update(0,p,p,world,.02)
  const [back,front,far]=game.enemies
  back.position.set(0,0,.4)
  front.position.set(.03,0,-1)
  far.position.set(0,0,-1.5)
  front.visible=far.visible=true
  game.shoot(p,0)
  assert.ok(back.visible && !front.visible && far.visible)
  game.shoot(p,0)
  assert.equal(game.ammo,7,'cooldown')
  game.update(300,p,p,world,.02)
  game.shoot(p,Math.PI/2)
  assert.equal(game.ammo,6)
  assert.ok(back.visible && far.visible)
  game.update(600,p,p,world,.02)
  game.shoot(p,Math.PI)
  assert.ok(!back.visible && far.visible)
  assert.equal(game.points,2)
})

test('weapon pickups provide a short spread and then a long piercing shot',()=>{
  const game=new Round(),p=new Vector3(),world=floor()
  game.start('survival','robot',60)
  const frame=t=>game.update(t,p,p,world,.02)
  frame(0)
  game.supplies.position.copy(p)
  frame(60)
  assert.equal(game.gun,1)
  assert.equal(game.ammo,4)
  const [a,b,c]=game.enemies
  b.visible=c.visible=true
  a.position.set(-.3,0,-1)
  b.position.set(.3,0,-1)
  c.position.set(0,0,-2)
  game.shoot(p,0)
  assert.ok(!a.visible && !b.visible && c.visible)
  frame(3600)
  game.supplies.position.copy(p)
  frame(3720)
  assert.equal(game.gun,2)
  assert.equal(game.ammo,6)
  a.visible=b.visible=true
  a.position.set(0,0,-1)
  b.position.set(.45,0,-1)
  game.shoot(p,0)
  assert.ok(!a.visible && b.visible && !c.visible)
  assert.equal(game.points,4)
})

test('a scanned wall blocks a shot even in the aim cone',()=>{
  const game=new Round(),p=new Vector3(),world=floor()
  game.start('survival','robot',60)
  game.update(0,p,p,world,.02)
  const e=game.enemies[0]
  e.position.set(0,0,-1)
  world.set(-1,{positions:Float32Array.from([-.1,.1,-.5,.1,.1,-.5,0,.3,-.5])})
  game.shoot(p,0)
  assert.ok(e.visible)
})

test('zombie derby rewards rams, boosted hits and jump landings, while enemy hits cost health',()=>{
  for(const [speed,boost,landing] of [[0,false,false],[.72,false,false],[1.3,true,false],[0,false,true]]){
    const game=new Round(),p=new Vector3(),world=floor()
    game.start('survival','crawler',60)
    const motion={velocity:new Vector3(0,0,-speed),boost,descending:landing}
    const frame=t=>game.update(t,p,p,world,.02,motion)
    frame(0)
    assert.ok(!game.armed && !game.supplies.visible)
    const enemy=game.enemies[0]
    assert.ok(enemy.visible && game.cars.includes(enemy))
    for(const c of game.rivals)c.wait=0
    enemy.position.set(0,0,-.24)
    if(landing)p.y=.14
    frame(40)
    if(boost || landing){
      assert.ok(!enemy.visible)
      assert.equal(game.points,1)
    }else if(speed){
      assert.equal(game.points,0)
      assert.ok(enemy.visible)
      for(let t=80;t<=840;t+=40)frame(t)
      enemy.position.set(0,0,-.24)
      motion.velocity.set(0,0,-.72)
      frame(880)
      assert.equal(game.points,1)
    }else{
      assert.equal(game.health,2)
      frame(80)
      assert.ok(game.medkit.visible)
      game.medkit.position.copy(p)
      frame(120)
    }
    assert.equal(game.health,3)
  }
})

test('zombies climb a scanned ledge before reaching a player on top',()=>{
  const game=new Round(),world=floor(true),p=new Vector3(0,.65,0)
  game.start('survival','robot',60)
  const frame=t=>game.update(t,p,p,world,.02)
  frame(0)
  const e=game.enemies.find(o=>o.visible)
  e.position.set(0,0,.65)
  let climbing=false
  for(let t=120;t<3300;t+=40){
    frame(t)
    if(e.position.y>.1 && e.position.y<.6){
      climbing=true
      assert.ok(e.position.z>.47)
    }
  }
  assert.ok(climbing)
  assert.ok(Math.abs(e.position.y-.65)<.001 && e.position.z<.4)
})

test('a contact grants brief immunity, first aid restores health, death ends the clock',()=>{
  const game=new Round(),world=floor(),p=new Vector3()
  game.start('survival','robot',60)
  function hit(t){
    const enemy=game.enemies[0]
    enemy.visible=true
    enemy.position.copy(p)
    game.dazed.fill(0)
    game.update(t,p,p,world,.02)
  }
  game.update(0,p,p,world,.02)
  hit(200)
  hit(400)
  assert.equal(game.health,2)
  assert.ok(game.medkit.visible)
  p.copy(game.medkit.position)
  game.update(600,p,p,world,.02)
  assert.equal(game.health,3)
  hit(1600)
  hit(3000)
  hit(4400)
  assert.equal(game.health,0)
  assert.equal(game.finished,true)
  const elapsed=game.elapsed
  game.update(8000,p,p,world,.02)
  assert.equal(game.elapsed,elapsed)
})

test('survival escalates, caps enemies, and discards stale placements on a tracking reset',()=>{
  const game=new Round(),world=floor(),p=new Vector3()
  game.start('survival','crawler',60)
  const count=()=>game.enemies.filter(e=>e.visible).length
  const frame=t=>game.update(t,p,p,world,.02)
  frame(0)
  frame(1000)
  assert.equal(count(),1)
  frame(85000)
  frame(86000)
  assert.equal(count(),2)
  game.horde.wave=8
  game.health=99
  for(let t=87000;t<105000;t+=1000)frame(t)
  assert.ok(count()<=6 && count()>=4)
  game.resetTerrain()
  assert.equal(count(),0)
  frame(110000)
  assert.equal(count(),1)
  assert.equal(game.elapsed,104)
})

test('the bugs squashed so far still count after a reload or on another phone',()=>{
  const r=new Round()
  r.start('siege','robot',120)
  r.siege.kills=r.points=37
  r.siege.wave=3
  const again=new Round()
  assert.ok(again.restore(r.snapshot(false,false)))
  assert.equal(again.siege.kills,37)
  assert.equal(again.points,37)
  // Nothing of it stays for the next game.
  again.start('siege','robot',120)
  assert.equal(again.siege.kills,0)
})

test('a packet can name every piece there is and none beyond, or a damaged one would crash a phone',()=>{
  const r=new Round()
  r.start('deathmatch','robot',120)
  const words=r.snapshot(false,false).slice(0,header),count=r.pieces.length
  words[header-2]&=~63
  assert.ok(validRound(Int16Array.from([...words,count-1,0,0,0,0])))
  assert.ok(!validRound(Int16Array.from([...words,count,0,0,0,0])))
})
