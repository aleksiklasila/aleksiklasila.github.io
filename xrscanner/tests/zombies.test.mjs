import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Ground,scale,tileLength} from '../src/ground.ts'
import {Round,validRound} from '../src/round.ts'
import * as horde from '../src/horde.ts'
import {guns} from '../src/pieces.ts'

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
const flat=()=>room(2.6,[])
const still=(more={})=>({velocity:new Vector3(),boost:false,descending:false,yaw:0,...more})
function game(ride='robot',wave=1,map=flat()){
  const r=new Round(),me=new Vector3(),motion=still()
  r.start('survival',ride,60)
  r.horde.wave=wave
  let t=0
  const party=[]
  const step=(n=1,each)=>{for(let i=0;i<n;i++){each?.(i);r.update(t,me,me,map,.05,motion,party);t+=33}}
  // Only one of this kind, right where it is wanted.
  const only=(kind,x,z)=>{
    step(2)
    for(const e of r.enemies)e.visible=false
    r.horde.boss=-1;r.horde.hp=0
    r.horde.queue=[kind];r.nextSpawn=0
    for(let i=0;i<60 && !r.enemies.some(e=>e.visible);i++)step()
    const i=r.enemies.findIndex(e=>e.visible),o=r.enemies[i]
    o.position.set(x,0,z)
    return {i,o}
  }
  return {r,me,motion,step,only,party,get t(){return t}}
}

test('waves bring new kinds, then a boss every fifth time, and never run out of room',()=>{
  const h=new horde.Horde(14,6)
  for(const wheels of [false,true])for(let wave=1;wave<=40;wave++){
    h.wave=wave
    h.plan(wave,1+wave%4,wheels)
    const list=wheels?horde.wrecks:horde.zombies
    assert.ok(h.queue.length>=4 && h.queue.length<=41)
    for(const k of h.queue)assert.ok(list[k].from<=wave)
    assert.equal(h.queue.filter(k=>wheels?k===horde.king:horde.isBoss(k)).length,Number(wave%5===0))
    const fresh=list.findIndex(k=>k.share && k.from===wave)
    if(fresh>0){assert.ok(h.queue.includes(fresh));assert.ok(h.news(wheels))}
  }
  h.wave=15
  h.plan(15,1,false,false)
  assert.notEqual(h.queue[0],horde.colossus,'a tank cannot jump')
})

test('a cleared wave deals three rewards, each player takes one, and the next wave follows',()=>{
  const g=game(),{r,step}=g
  g.party.push({id:1,position:new Vector3(.5,0,0),yaw:0,motion:still(),ride:'robot'})
  step(3)
  r.horde.queue=[]
  for(const e of r.enemies)e.visible=false
  step()
  assert.ok(r.horde.calm && r.horde.cards.length===3 && new Set(r.horde.cards).size===3)
  r.horde.cards=[horde.sentry,horde.heart,horde.power]
  r.act('pick1',g.me,0,0)
  r.act('pick0',g.me,0,0)
  assert.equal(r.health,4)
  assert.equal(r.horde.most,4)
  assert.ok(!r.arsenal.turrets.some(t=>t.visible),'one each')
  assert.ok(validRound(Int16Array.from(r.snapshot(false,false))))
  step(5)
  assert.ok(r.horde.calm)
  r.act('pick0',g.me,0,1)
  const sentry=r.arsenal.turrets.find(t=>t.visible)
  assert.ok(sentry && Math.abs(sentry.position.x-.5)<.05,'in front of whoever chose it')
  step(80)
  assert.ok(!r.horde.calm && r.horde.wave===2)
  // Whoever does not choose still gets something.
  r.horde.queue=[]
  for(const e of r.enemies)e.visible=false
  step()
  r.horde.cards=[horde.power,horde.pockets,horde.hands]
  step(460)
  assert.equal(r.horde.wave,3)
  assert.equal(r.horde.perks.power,2)
})

test('sentries, coils and burners hold a spot on their own',()=>{
  for(const [card,seconds] of [[horde.sentry,12],[horde.coil,14],[horde.burner,14]]){
    const g=game(),{r,step,me}=g
    step(3)
    r.horde.queue=[]
    for(const e of r.enemies)e.visible=false
    step()
    r.horde.cards=[card]
    r.act('pick0',me,0,0)
    step(90)
    const before=r.points
    me.set(0,0,-.05)
    r.health=3
    step(30*seconds,()=>{r.health=3})
    assert.ok(r.points>before,horde.wares[card].name)
  }
})

test('a shield stops bullets from the front, not from behind, and no explosion',()=>{
  const g=game('robot',6),{r,me,only}=g
  const {i,o}=only(horde.riot,0,-.9)
  o.rotation.y=0
  r.shoot(me,0)
  assert.equal(r.toughness[i],2)
  assert.equal(r.shields[i],2)
  o.rotation.y=Math.PI
  r.arms[0].shot=0
  r.shoot(me,0)
  assert.equal(r.toughness[i],1)
  o.rotation.y=0
  r.wound(i,4,me,true)
  assert.ok(!o.visible)
})

test('a splitter becomes two runners and a bomber takes its neighbors along',()=>{
  const g=game('robot',7),{r,me,only}=g
  const {i}=only(horde.splitter,0,-1)
  r.wound(i,5,me)
  assert.equal(r.enemies.filter(e=>e.visible).length,2)
  assert.ok(r.enemies.every(e=>!e.visible || e.userData.variant===horde.runner))
  const b=only(horde.bomber,0,-1)
  r.join(horde.walker,new Vector3(.2,0,-1));r.join(horde.walker,new Vector3(1.2,0,-1))
  const health=r.health
  r.wound(b.i,1,me)
  assert.equal(r.enemies.filter(e=>e.visible).length,1)
  assert.equal(r.health,health)
})

test('a bomber next to a player blows up after a moment, and one can still get away',()=>{
  for(const flee of [false,true]){
    const g=game('robot',5),{r,me,only,step}=g
    const {o}=only(horde.bomber,0,-.3)
    if(flee)step(3)
    step(30,()=>{if(flee)me.z+=.03})
    assert.ok(!o.visible)
    assert.equal(r.health,flee?3:2)
  }
})

test('spitters keep their distance and acid misses whoever keeps moving',()=>{
  for(const moving of [false,true]){
    const g=game('robot',4),{r,me,only,step}=g
    const {o}=only(horde.spitter,0,-1)
    let near=9
    step(200,i=>{if(moving)me.x=.5*Math.sin(i/14);near=Math.min(near,o.visible?o.position.distanceTo(me):9)})
    assert.ok(near>.4,String(near))
    assert.ok(moving?r.health>=1:r.health<3,moving+' '+r.health)
  }
})

test('the Butcher warns before it charges, and a wall stuns it',()=>{
  const g=game('robot',5),{r,me,only,step}=g
  const {i,o}=only(horde.butcher,0,-1.2)
  r.bossRest=0
  step(2)
  assert.equal(r.horde.act,'aim')
  assert.equal(r.horde.boss,i)
  step(20)
  me.x=.6
  const at=o.position.clone()
  let hit=false
  step(45,()=>{hit||=r.health<3})
  assert.ok(o.position.distanceTo(at)>.8,'a long way at once')
  assert.ok(!hit,'one step aside is enough')
})

test('the Broodmother calls runners and the Colossus shakes only those on the floor',()=>{
  const g=game('robot',10),{r,only,step}=g
  only(horde.brood,0,-1.4)
  r.bossRest=0
  step(40)
  assert.ok(r.enemies.filter(e=>e.visible).length>=3)
  for(const jump of [false,true]){
    const g=game('robot',15),{r,me,only,step}=g
    only(horde.colossus,0,-.6)
    r.bossRest=0
    step(1)
    assert.equal(r.horde.act,'stomp')
    step(45,()=>{me.y=jump?.2:0})
    assert.equal(r.health,jump?3:2)
  }
})

test('a boss that was lost comes back with its wounds',()=>{
  const g=game('robot',5),{r,me,only,step}=g
  const {i}=only(horde.butcher,0,-1)
  r.wound(i,10,me,true)
  const hp=r.horde.hp
  r.resetTerrain()
  assert.ok(r.horde.queue.includes(horde.butcher))
  for(let k=0;k<200 && r.horde.boss<0;k++)step()
  assert.equal(r.horde.hp,hp)
})

test('frost slows, lightning jumps on, the launcher lobs and the pistol refills',()=>{
  const g=game('robot',3),{r,me,only,step}=g
  const {o}=only(horde.brute,0,-1.5)
  const pace=()=>{const z=o.position.z;step(20);return o.position.z-z}
  const usual=pace()
  o.position.set(0,0,-1.3)
  r.gun=12;r.ammo=9;r.arms[0].shot=0
  r.shoot(me,0)
  assert.ok(pace()<usual*.6)
  only(horde.walker,0,-.9)
  for(const [x,z] of [[.5,-1.2],[.9,-1.6],[-1.7,-1]])r.join(horde.walker,new Vector3(x,0,z))
  r.gun=13;r.ammo=9;r.arms[0].shot=0
  r.shoot(me,0)
  assert.equal(r.enemies.filter(e=>e.visible).length,1)
  only(horde.brute,0,-1.2)
  r.gun=11;r.ammo=1;r.arms[0].shot=0
  const hp=r.toughness[r.enemies.findIndex(e=>e.visible)]
  r.shoot(me,0,0,new Vector3(0,0,-1.2))
  step(60)
  assert.equal(r.toughness[r.enemies.findIndex(e=>e.visible)],hp-4)
  assert.equal(r.gun,0)
  assert.ok(r.ammo>=4 && r.ammo<=guns[0].ammo)
})

test('guests see kinds, boss and rewards, and a restarted host goes on with the wave',()=>{
  const g=game('robot',5),{r,me,only,step}=g
  const {i}=only(horde.butcher,0,-1)
  r.horde.perks.power=2
  r.horde.perks.heart=1
  r.wound(i,5,me,true)
  r.horde.chill(i,r.elapsed+3)
  step()
  const d=Int16Array.from(r.snapshot(false,false)),guest=new Round()
  assert.ok(validRound(d))
  guest.start('survival','robot',60)
  guest.present(d)
  assert.equal(guest.horde.boss,i)
  assert.equal(guest.horde.wave,5)
  assert.ok(Math.abs(guest.horde.hp-r.horde.hp/r.horde.full)<.002)
  assert.equal(guest.bodies.walkers[i].userData.variant,horde.butcher)
  assert.ok(guest.horde.cold&(1<<i))
  const again=new Round()
  assert.ok(again.restore([...d]))
  assert.equal(again.horde.wave,5)
  assert.equal(again.horde.perks.power,2)
  for(let t=0;t<900;t+=33)again.update(t,me,me,flat(),.05,still())
  assert.ok(again.horde.boss>=0)
})

test('the Road king takes many rams and turrets help against cars',()=>{
  const g=game('crawler',5),{r,only}=g
  const {i}=only(horde.king,0,-1.5)
  assert.ok(r.rivals[i].durability>=14)
  assert.equal(r.horde.boss,i)
  r.wound(i,3)
  assert.ok(r.enemies[i].visible && r.horde.hp>=11)
})
