// How well do phones agree when nothing goes wrong? Everyone drives around
// for a while on an ordinary connection, and every frame each phone's
// picture of the others is compared with where they really are.
//
//   node --experimental-strip-types tests/sync.mjs [minutes]
import {network} from './fake-peer.mjs'
import {Phone,relative} from './fuzz.mjs'
import {virtualTime} from './virtual.mjs'
import {inverse,project} from '../src/alignment.ts'

export const connections={
  'same wifi':{latency:6,jitter:6,loss:.001},
  'mobile':{latency:45,jitter:30,loss:.01},
  'poor':{latency:120,jitter:80,loss:.05}
}
const spread=list=>{
  list.sort((a,b)=>a-b)
  const at=q=>list[Math.min(list.length-1,Math.floor(q*list.length))]??NaN
  return {median:at(.5),p95:at(.95),max:at(1)}
}

export async function measure(connection,{mode='deathmatch',ride='robot',players=4,seconds=40,seed=5,wrap=false,steady=false}={}){
  // Clocks and counters in packets have 15 bits. Start just before the end.
  const time=virtualTime(wrap?327680*3-12000:1e6)
  let s=seed*48271
  const random=()=>(s=s*16807%2147483647)/2147483647
  Math.random=random
  const net=network({...connection,random})
  const sim={random,net,phones:[],pointer:1,after:(ms,f)=>setTimeout(f,ms)}
  let failure,largest=0
  const guard=f=>()=>{if(!failure)try{f()}catch(e){failure=e}}
  try{
    const {phones}=sim
    for(let i=0;i<players;i++){
      const p=new Phone(sim,i)
      phones.push(p)
      p.spot.set((i-1.5)*.5,1,.3)
      setTimeout(()=>setInterval(guard(()=>p.tick(time.now)),1000/60),random()*16)
    }
    const [host,...guests]=phones
    host.menu();host.click('hostRoom')
    const began=time.now
    for(const p of guests)p.enter(host.room.key)
    const until=async(check,label)=>{
      for(let t=0;t<30000;t+=50){await time.run(50);if(failure)throw failure;if(check())return}
      throw Error('No '+label+' '+JSON.stringify(phones.map(p=>[p.net.phase,p.net.revision,p.play.round?.mode,p.play.mode,p.net.paused,p.play.openPopup])))
    }
    await until(()=>host.net.party.length===players-1 && guests.every(p=>p.net.transform),'join')
    const join=time.now-began
    host.choose('choice',ride)
    if(mode!=='free'){
      // Nobody walks home here. This is about presses and packets.
      host.play.rules.base=false
      host.choose('mode',mode);host.choose('limit','240');host.click('startRound')
      host.click('closeRides')
      await until(()=>guests.every(p=>p.net.phase===-1),'round')
      await until(()=>{for(const p of guests)p.click('playerReady');return phones.every(p=>!p.net.phase)},'start')
    }else host.click('closeRides')
    if(wrap)for(const p of phones){
      for(const link of p.room.links.values()){link.serial=32600}
      p.net.actionId=32755
    }
    if(wrap){
      // Let the packets with the old numbers arrive first.
      await time.run(400)
      for(const p of phones)for(const link of p.room.links.values())link.received.clear()
      await time.run(300)
    }
    if(wrap){host.net.handled.clear();for(const p of phones)p.net.actions.length=0}
    const rides=[],pieces=[],clocks=[],presses=[],jumps=[],last=new Map(),wobble=new Map(),shake=[]
    let paused=0,frames=0,drops=0
    for(const p of phones){
      const dropped=p.room.listener.dropped
      p.room.listener.dropped=i=>{drops++;dropped(i)}
    }
    // Presses are timed on their way into the host's round.
    const {fire}=host.net.game,pending=new Map()
    host.net.game.fire=(pose,slot,action,then)=>{
      const queue=pending.get(slot)
      if(queue?.length)presses.push(time.now-queue.shift())
      fire(pose,slot,action,then)
    }
    for(let t=0;t<seconds*1000;t+=1000/60){
      if(Math.floor(t/400)!==Math.floor((t-1000/60)/400))guard(()=>{
        for(const p of phones){
          // Steady: two seconds one way, two seconds back.
          p.press(['robot','tank'].includes(ride)?'move':random()<.75?'gas':'brake',(steady?t%4000<2000:random()<.5)?5:105)
          if(['crawler','bike','train'].includes(ride) && random()<.6)p.press('steer')
          if(!steady && random()<.1)p.press('jump')
          if(['robot','tank'].includes(ride) && mode!=='free' && random()<.5){
            const n=p.net.actionId
            p.press('shoot')
            if(p.net.actionId!==n)pending.set(p.net.slot,[...(pending.get(p.net.slot)??[]),time.now])
          }
        }
      })()
      await time.run(1000/60)
      if(failure)throw failure
      for(const viewer of phones){
        frames++
        if(viewer.net.paused || viewer.play.hostPaused)paused++
        for(const other of phones){
          if(other===viewer)continue
          const avatar=viewer.net.models.get(other.net.slot)
          if(!avatar?.root.visible || !other.drive.position())continue
          const real=project(relative(other.frame,host.frame),other.drive.car.root.position),shown=avatar.root.position
          if(steady && (t%2000<900 || other.drive.chassis.velocity.length()<.6))continue
          rides.push(Math.hypot(real.x-shown.x,real.y-shown.y,real.z-shown.z))
          // How unevenly it moves on screen while the real one drives steadily.
          const pair=viewer.name+other.name,off=[shown.x-real.x,shown.z-real.z],before=wobble.get(pair)
          if(steady && before && frames-before.at<20)shake.push(Math.hypot(off[0]-before.off[0],off[1]-before.off[1]))
          wobble.set(pair,{off,at:frames})
          // Sudden steps of a ride on screen, beyond what it could drive.
          const id=viewer.name+other.name,was=last.get(id)
          if(was && t>1500)jumps.push(was.distanceTo(shown))
          last.set(id,shown.clone())
        }
        if(viewer===host || !viewer.play.round || !host.play.round)continue
        clocks.push(Math.abs(viewer.play.round.elapsed-host.play.round.elapsed)*1000)
        viewer.play.round.pieces.forEach((o,i)=>{
          const h=host.play.round.pieces[i]
          if(o.visible && h.visible && !viewer.play.round.beams.includes(o))pieces.push(o.position.distanceTo(h.position))
        })
      }
    }
    const share=paused/frames
    largest=net.largest
    return {join,rides:spread(rides),jumps:spread(jumps),shake:spread(shake),pieces:spread(pieces),clock:spread(clocks),press:spread(presses),
      shots:presses.length,missed:[...pending.values()].flat().filter(t=>time.now-t>600).length,paused:share,drops,bytes:largest,
      packets:net.sent/players/((time.now-began)/1000)}
  }finally{time.restore();delete globalThis.sessionStorage}
}

if(process.argv[1]?.endsWith('sync.mjs')){
  const minutes=Number(process.argv[2]??0)
  const rows={},cm=x=>Math.round(x*1000)/10
  for(const [name,c] of Object.entries(connections))for(const [mode,ride] of [['deathmatch','robot'],['survival','robot'],['football','robot'],['siege','robot'],['deathmatch','crawler']]){
    const r=await measure(c,{mode,ride,seconds:minutes?minutes*60:40})
    rows[name+' · '+mode+' '+ride]={'ride cm':cm(r.rides.median)+' / '+cm(r.rides.p95)+' / '+cm(r.rides.max),'step cm':cm(r.jumps.p95)+' / '+cm(r.jumps.max),
      'piece cm':cm(r.pieces.median)+' / '+cm(r.pieces.p95)+' / '+cm(r.pieces.max),'clock ms':Math.round(r.clock.median)+' / '+Math.round(r.clock.p95),
      'press ms':Math.round(r.press.median)+' / '+Math.round(r.press.p95),missed:r.missed+'/'+(r.shots+r.missed),'paused %':cm(r.paused),drops:r.drops,'max B':r.bytes,'join s':(r.join/1000).toFixed(1),'pk/s':Math.round(r.packets)}
  }
  console.table(rows)
}
