import test from 'node:test'
import assert from 'node:assert/strict'
import {home,play} from './pilot.mjs'
import {live} from './rough.mjs'

// Sudden changes of vertical speed, more than 5 mm from one frame to the next.
class Jolts{
  y=[];count=0;frames=0
  add(y,ground){
    if(!ground){this.y.length=0;return}
    this.y.push(y)
    if(this.y.length>3)this.y.shift()
    if(this.y.length<3)return
    this.frames++
    if(Math.abs(this.y[0]-2*this.y[1]+this.y[2])>.005)this.count++
  }
  get minute(){return this.count/this.frames*3600}
}
test('rides and bots glide over the noise of a phone scan, and hardly get stuck in it',async()=>{
  for(const [mode,ride,seed] of [['trial','crawler',1],['race','bike',2],['deathmatch','robot',3]]){
    const random=Math.random
    let s=seed*7919
    Math.random=()=>(s=s*16807%2147483647)/2147483647
    try{
      const room=live(2.5,home,.03,100,seed),own=new Jolts(),bots=new Map()
      let tick=0
      const o=await play(mode,ride,{limit:'60',world:room.world,setup:p=>{
        const d=p.drive,frame=d.frame.bind(d)
        d.frame=(...a)=>{
          // Ten pictures a second.
          if(++tick%6===0)room.look(p.eye,p.gaze,[d.anchor.x,d.anchor.z])
          frame(...a)
          own.add(d.car.root.position.y,!d.airborne)
          for(const b of d.play.bots?.bots??[]){
            if(!bots.has(b.id))bots.set(b.id,new Jolts())
            bots.get(b.id).add(b.pose.position.y,!b.up && b.avatar.root.visible)
          }
        }
      }})
      const list=[own,...bots.values()].map(j=>Math.round(j.minute))
      assert.ok(Math.max(...list)<150,mode+' jolts a minute: '+list)
      assert.ok(o.stuck<=9,mode+' stuck '+o.stuck)
    }finally{Math.random=random}
  }
})

test('the castle finds a place on a noisy floor right away, and the next one as well',async()=>{
  const random=Math.random
  try{
    for(const seed of [1,2,3]){
      let s=seed*7919,tick=0,gone=0,most=0,from=0
      Math.random=()=>(s=s*16807%2147483647)/2147483647
      const room=live(2.5,home,.06,100,seed)
      await play('hill','robot',{limit:'60',world:room.world,setup:p=>{
        const d=p.drive,frame=d.frame.bind(d)
        from=p.time
        d.frame=(...a)=>{
          if(++tick%6===0)room.look(p.eye,p.gaze,[d.anchor.x,d.anchor.z])
          frame(...a)
          gone=p.r.hill.placed || p.drive.play.ended?0:gone+1/60
          most=Math.max(most,gone)
        }
      }})
      assert.ok(most<4,'without a castle for '+most.toFixed(1)+' s')
    }
  }finally{Math.random=random}
})
