import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Round} from '../src/round.ts'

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

test('robot ammo, one-shot crawler pickup, cooldown and retry use independent round state',()=>{
  const game=new Round(),p=new Vector3(),world=floor()
  const frame=t=>game.update(t,p,p,world,.02)
  game.start('survival','robot',60)
  frame(0)
  assert.ok(game.supplies.visible)
  const first=game.enemies.find(e=>e.visible)
  assert.ok(first)
  p.copy(game.supplies.position)
  frame(60)
  assert.equal(game.ammo,11)
  const close=game.enemies.find(e=>!e.visible)
  close.visible=true
  close.position.copy(p).add(new Vector3(.2,0,0))
  game.shoot(p)
  assert.ok(!close.visible && first.visible)
  game.shoot(p)
  assert.equal(game.points,1)
  assert.equal(game.ammo,10)
  p.setScalar(0)
  game.start('survival','crawler',60)
  frame(80)
  assert.equal(game.armed,false)
  p.copy(game.supplies.position)
  frame(100)
  assert.equal(game.armed,true)
  game.shoot(p)
  assert.equal(game.points,1)
  assert.equal(game.armed,false)
  assert.equal(game.ammo,0)
  game.start('survival','robot',60)
  assert.equal(game.ammo,6)
  assert.ok(game.root.children.every(o=>!o.visible))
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
  assert.equal(count(),3)
  for(let t=87000;t<105000;t+=1000)frame(t)
  assert.ok(count()<=10 && count()>=5)
  game.resetTerrain()
  assert.equal(count(),0)
  frame(110000)
  assert.equal(count(),1)
  assert.equal(game.elapsed,104)
})
