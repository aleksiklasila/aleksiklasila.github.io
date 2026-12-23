import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Chassis,rides} from '../src/chassis.ts'
import {Solids} from '../src/solids.ts'
import {Squeeze} from '../src/squeeze.ts'
import {room} from './room.mjs'

const setup=(kind,solids,boxes=[])=>{
  const map=room(1.5,boxes),c=new Chassis(),p=new Vector3(),s=new Squeeze()
  c.kind=kind
  map.solids=new Solids()
  map.solids.set(solids)
  const free=()=>{const {radius,offset}=rides[kind];return ![-1,0,1].some(i=>map.solids.holds(p.x,p.z+i*offset,radius*.98,.14,.2))}
  return {map,c,p,s,free}
}
test('whoever a turret or a wall is built onto slides out of it, quickly but not at once',()=>{
  for(const kind of ['robot','crawler','bike','tank'])for(const at of [[0,0],[.05,.02],[-.03,.08]]){
    const {map,c,p,s,free}=setup(kind,[{x:at[0],y:0,z:at[1],yaw:.3,w:.1,d:.1,h:.2}])
    let last=p.clone(),frames=0
    for(;frames<60 && !free();frames++){
      s.update(map,c,p,0,1/60)
      assert.ok(p.distanceTo(last)<.02)
      last=p.clone()
    }
    assert.ok(free() && frames>2 && frames<30,kind+' '+frames)
  }
})
test('it goes to a side that is open, and leaves those alone who only touch something',()=>{
  // Furniture on one side, a second piece on the other.
  const {map,c,p,s,free}=setup('robot',[{x:0,y:0,z:0,yaw:0,w:.1,d:.1,h:.2},{x:.25,y:0,z:0,yaw:0,w:.1,d:.4,h:.2}],[[-1.4,-.4,-.12,.4,.5]])
  for(let i=0;i<60;i++)s.update(map,c,p,0,1/60)
  assert.ok(free() && p.x>-.06 && Math.abs(p.z)>.16,p.toArray().join())
  const beside=setup('robot',[{x:.16,y:0,z:0,yaw:0,w:.1,d:.1,h:.2}])
  beside.s.update(beside.map,beside.c,beside.p,0,1/60)
  assert.equal(beside.p.length(),0)
  // On top is fine too, and so is something low enough to climb.
  const low=setup('robot',[{x:0,y:0,z:0,yaw:0,w:.1,d:.1,h:.05}])
  low.s.update(low.map,low.c,low.p,0,1/60)
  assert.equal(low.p.length(),0)
})
