import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Ground,scale,tileLength} from '../src/ground.ts'
import {Round,validRound} from '../src/round.ts'
import {Bots} from '../src/bots.ts'
import {box,freeze,ammo,nuke,power} from '../src/boons.ts'
import {guns,specials} from '../src/pieces.ts'
import * as horde from '../src/horde.ts'

const furniture=[]
function room(half=2.2,boxes=furniture){
  const g=new Ground(),n=Math.ceil(half*scale/8),tiles=[]
  for(let v=-n;v<n;v++)for(let u=-n;u<n;u++){
    tiles.push(u,v)
    for(let i=0;i<64;i++){
      const x=(u*8+i%8+.5)/scale,z=(v*8+(i>>3)+.5)/scale,inside=(a,b)=>boxes.find(o=>a>o[0] && a<o[2] && b>o[1] && b<o[3])
      const box=inside(x,z),c=[box?box[4]:0,NaN,NaN,NaN,0,0,0,0,2**24-1],step=1/scale
      for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])if(!box && inside(x+dx*step,z+dz*step)){
        c[2]=0;c[3]=inside(x+dx*step,z+dz*step)[4];c[4]=x+dx*step/2;c[5]=z+dz*step/2;c[6]=-dx;c[7]=-dz
      }
      tiles.push(...c)
    }
  }
  assert.equal(tiles.length%(tileLength+2),0)
  g.apply({tiles:new Float32Array(tiles),removed:[]})
  return g
}
const map=room(2.6,[]),still=(more={})=>({velocity:new Vector3(),boost:false,descending:false,yaw:0,...more})
function game(mode,ride='robot'){
  const r=new Round(),me=new Vector3(),foe={id:1,ride,position:new Vector3(0,0,-1.2),yaw:0,motion:still()}
  r.start(mode,ride,240)
  let t=0
  const step=(n=1,each)=>{for(let i=0;i<n;i++){each?.(i);r.update(t,me,me,map,.05,still(),r.pvp?[foe]:[]);t+=33}}
  step(3)
  return {r,me,foe,step}
}
const crowd=(g,kind,spots)=>{
  const {r}=g
  for(let i=0;i<100 && !r.started;i++)g.step()
  for(const e of r.enemies)e.visible=false
  r.horde.queue=[0];r.nextSpawn=Infinity
  for(const [x,z] of spots)r.join(kind,new Vector3(x,0,z))
  return r.enemies.filter(e=>e.visible)
}

test('a black hole drags a crowd together and then takes it along',()=>{
  const g=game('survival'),{r,me,step}=g
  const all=crowd(g,horde.walker,[[-.6,-1.3],[.6,-1.3],[0,-1.9],[.3,-.8]])
  const spread=()=>Math.max(...all.filter(e=>e.visible).map(e=>e.position.distanceTo(new Vector3(0,0,-1.3))))
  r.arms[0].gun=14;r.arms[0].ammo=2
  r.act('fire',me,0,0,new Vector3(0,0,-1.3))
  for(let i=0;i<60 && !r.arsenal.holes.some(h=>h.o.visible);i++)step()
  assert.ok(r.arsenal.holes.some(h=>h.o.visible))
  const before=spread()
  step(45)
  assert.ok(spread()<before*.6,before+' '+spread())
  step(30)
  assert.ok(all.every(e=>!e.visible))
  assert.equal(r.arena.scores[0],4)
})

test('a black hole pulls whoever is close and nobody else',()=>{
  const {r}=game('deathmatch'),out=new Vector3(),h=r.arsenal.holes[0].o
  h.position.set(0,.12,0);h.visible=true
  assert.ok(r.arsenal.pull({x:.5,y:0,z:0},out) && out.x<-.3 && !out.z)
  assert.ok(!r.arsenal.pull({x:1.5,y:0,z:0},out) && !r.arsenal.pull({x:.3,y:.8,z:0},out))
})

test('a gun box gives a special gun for a few shots, and guests know which',()=>{
  const {r,me,foe,step}=game('deathmatch')
  // What lies around is somewhere else each time, sometimes right here.
  r.finds.update=()=>undefined
  for(let k=0;k<30;k++){
    r.unpack(1,box)
    assert.ok(specials.includes(r.gunFor(1)) && r.ammoFor(1)>=3)
  }
  r.special[1]={gun:2,ammo:2}
  const guest=new Round()
  guest.start('deathmatch','robot',240)
  const d=Int16Array.from(r.snapshot(false,false))
  assert.ok(validRound(d))
  guest.present(d)
  assert.equal(guest.gunFor(1),2)
  assert.equal(guest.ammoFor(1),2)
  assert.equal(guest.gunFor(0),0)
  for(let i=0;i<2;i++){r.act('fire',foe.position,0,1);step(20)}
  assert.equal(r.gunFor(1),0,'back to the usual one')
  assert.ok(me)
})

test('zombies leave something behind now and then, and each of it works',()=>{
  const g=game('survival'),{r,step}=g,left=[]
  const {leave}=r.boons
  r.boons.leave=kind=>left.push(kind)
  for(let i=0;i<600;i++)r.leavings(new Vector3())
  assert.ok(left.length>40 && left.length<130,String(left.length))
  assert.ok([nuke,freeze,power,ammo].every(k=>left.includes(k)))
  r.boons.leave=leave
  let all=crowd(g,horde.walker,[[-.6,-1.3],[.6,-1.3],[0,-1.9]])
  r.boons.leave(nuke,new Vector3(),r.elapsed)
  step()
  assert.ok(all.every(e=>!e.visible))
  all=crowd(g,horde.brute,[[0,-1.6]])
  r.boons.leave(freeze,new Vector3(),r.elapsed)
  step()
  const z=all[0].position.z
  step(60)
  assert.ok(Math.abs(all[0].position.z-z)<.01,'frozen')
  r.arms[0].gun=4;r.arms[0].ammo=1
  r.boons.leave(ammo,new Vector3(),r.elapsed)
  step()
  assert.equal(r.ammoFor(0),guns[4].ammo)
  const i=r.enemies.indexOf(all[0]),hp=r.toughness[i]
  r.by=0
  r.boons.leave(power,new Vector3(),r.elapsed)
  step()
  r.by=0
  r.wound(i,1)
  assert.equal(r.toughness[i],hp-2)
})

test('bots use gun boxes, and a chain of lightning reaches the next rival',()=>{
  const r=new Round(),bots=new Bots(),me=new Vector3(9,0,9),base=new Vector3()
  r.start('deathmatch','robot',240)
  bots.start([1,2,3],'robot');r.arena.bots=14
  let used=0
  for(let t=0;t<120000;t+=33){
    const before=r.special.map(s=>s.ammo)
    r.update(t,me,base,map,.05,still(),bots.update(.033,r,me,base,map,.05))
    r.special.forEach((s,i)=>{if(s.ammo<before[i])used++})
  }
  assert.ok(used>2,String(used))
  const g=game('deathmatch'),hits=[{id:1,position:new Vector3(0,0,-1)}],all=[...hits,{id:2,position:new Vector3(.4,0,-1.3)},{id:3,position:new Vector3(3,0,0)}]
  g.r.leap(hits,all)
  assert.deepEqual(hits.map(h=>h.id),[1,2])
})
