import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Reach} from '../src/reach.ts'
import {garage,modes} from '../src/round.ts'
import {Pilot} from './pilot.mjs'
import {room} from './room.mjs'
import {virtualTime} from './virtual.mjs'

// Rooms as people have them. Half the width, then furniture as x0, z0, x1,
// z1 and height.
const chairs=[[-.5,-.3,.5,.4,.74],[-.9,-.2,-.6,.2,.9],[.65,-.2,.95,.2,.9],[-.2,.55,.2,.85,.9]]
const rooms={
  'a table with chairs':[1.4,chairs],
  'a metre and a half':[.7,[]],
  'a corridor':[2.4,[[-2.4,-2.4,-.55,2.4,2],[.55,-2.4,2.4,2.4,2]]],
  'the corner of a sofa':[1.5,[[-1.5,-1.5,1.5,-.7,.45],[-1.5,-.7,-.7,1.5,.45],[.2,.1,.9,.6,.4]]]
}
for(const [name,[half,boxes]] of Object.entries(rooms))test('every game gets going in '+name,async()=>{
  for(const mode of modes.slice(1)){
    const time=virtualTime(),before=Math.random
    let s=5
    Math.random=()=>(s=s*16807%2147483647)/2147483647
    try{
      const p=new Pilot({boxes,half}),step=async n=>{while(n--){p.frame();await time.run(1000/60)}}
      p.eye.set(0,1.45,half*.7)
      await step(60)
      p.start(mode,garage[mode][0],{limit:'60',series:'3'})
      let wait=0
      for(let t=0;t<30*60 && !p.drive.play.ended;t++){await step(1);if(p.r.blocked || !p.r.started)wait+=1/60}
      assert.ok(wait<9,mode+' waits '+wait.toFixed(0)+' s: '+p.r.need)
      // The bots take part. None of them sits on a table for long.
      const bots=p.drive.play.bots?.bots??[],reach=p.drive.reach
      if(p.r.pvp && !p.r.exact)assert.ok(bots.filter(b=>b.placed && b.pose.position.y>.5 && !b.up && !reach.near(b.pose.position,.3)).length<2,mode+' bots are stranded')
    }finally{Math.random=before;time.restore()}
  }
})

test('one can get down from a table but not back up, so it is no part of the floor',()=>{
  const map=room(1.4,chairs),reach=new Reach(),ray={origin:new Vector3(0,1.45,1.2),direction:new Vector3(0,-.8,-.5).normalize()}
  const on=new Vector3(.3,.74,0)
  for(let i=0;i<400 && !reach.ready;i++)reach.update(.02,map,ray,on,'robot')
  assert.ok(reach.ready && reach.apart && !reach.penned)
  assert.ok(!reach.near(on) && reach.near(new Vector3(1.2,0,1)))
})
