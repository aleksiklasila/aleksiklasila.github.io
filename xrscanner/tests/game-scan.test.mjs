import test from 'node:test'
import assert from 'node:assert/strict'
import {Ray,Vector3} from 'three'
import {GameScan} from '../src/gameScan.ts'
import {Ground,tileLength} from '../src/ground.ts'
import {simulate} from '../src/demo.ts'
import {Chassis} from '../src/chassis.ts'

const floor=[-9,-.08,-100,9,0,9]
const forward=new Ray(new Vector3(0,.15,0),new Vector3(0,0,-1))

test('walking at 1.5 m/s keeps multiple actors supported through bounded recycling',()=>{
  const scan=new GameScan(),world=new Ground()
  let r
  for(let i=0;i<240;i++){
    const z=1-i*.15
    const f=simulate([0,1.5,z],[0,0,z-2.7],[floor],100*i,160,120,.01)
    r=scan.update(f,[0,-1.5,0,-6,0,z-1.6])
    assert.equal(r.triangles,0)
    assert.equal(r.patches.length,0)
    assert.ok(r.changes.tiles.length<=64*(tileLength+2))
    world.apply(r.changes)
    assert.ok(world.size<=1536 && r.blocks<=1536)
    if(i>1)assert.ok(Math.abs(world.height(0,z-1.6,-1,1))<.02,'moving actor at frame '+i)
    if(i>=30)for(const z of [-1.5,-6])assert.ok(Math.abs(world.height(0,z,-1,1))<.02)
  }
  assert.ok(r.evicted>500)
})

test('wall returns beyond five metres are usable without bringing the phone closer',()=>{
  const scan=new GameScan(),world=new Ground()
  for(let i=0;i<10;i++){
    const x=i*.023
    const f=simulate([x,1.3,0],[x,0,-5.5],[floor,[-3,0,-5.6,3,2,-5.5]],i*50,160,120,.012)
    world.apply(scan.update(f,[0,-5.5]).changes)
  }
  assert.ok(Math.abs(world.hit(forward,6,true)?.z+5.5)<.03)
  assert.equal(world.hit(forward,4,true),undefined)
})

test('looking up a wall preserves the section at bumper height',()=>{
  const scan=new GameScan(),world=new Ground()
  for(let i=0;i<14;i++){
    const x=.01*i
    const f=simulate([x,1.3,1],[x,i<7?0:1.75,-1],[floor,[-3,0,-1.45,3,3,-1.15]],i*70,160,120,.008)
    world.apply(scan.update(f,[0,-1.1]).changes)
    if(i>=2)assert.ok(Math.abs(world.hit(forward,3,true)?.z+1.15)<.02)
  }
})

test('a short box stops both rides until repeated clear views remove it',()=>{
  const scan=new GameScan(),world=new Ground()
  function frame(i,box){
    const x=.02*i
    const f=simulate([x,1.5,1.1],[x,0,-1],box?[floor,[-.08,0,-1.16,.08,.16,-1]]:[floor],50*i,160,120,.01)
    world.apply(scan.update(f,[0,-1]).changes)
  }
  for(let i=0;i<12;i++)frame(i,true)
  const drive=kind=>{
    const chassis=new Chassis(),p=new Vector3()
    chassis.kind=kind
    for(let i=0;i<50;i++){
      chassis.velocity.set(0,0,-1)
      chassis.move(p,0,0,0,0,.033,world)
    }
    return p.z
  }
  frame(12,false)
  for(const kind of ['robot','crawler'])assert.ok(drive(kind)>-1)
  for(let i=13;i<20;i++)frame(i,false)
  for(const kind of ['robot','crawler'])assert.ok(drive(kind)<-1.5)
})
