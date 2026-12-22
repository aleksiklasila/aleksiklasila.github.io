// Games in rooms that turn out to be different from what the scan said at
// first: floor all over, seen through walls that only show up as the phone
// looks at them. Prints how long rides and goals were out of reach.
//
//   node --experimental-strip-types tests/chaos.mjs [modes] [rounds]
import {Vector3} from 'three'
import {Pilot} from './pilot.mjs'
import {room} from './room.mjs'
import {virtualTime} from './virtual.mjs'
import {garage,modes} from '../src/round.ts'

const rooms=[
  // A wall right behind the start with a door, and furniture.
  [[-3,-.75,-.3,-.6,2],[.5,-.75,3,-.6,2],[-1.7,.5,-1.1,1.4,.45],[1.1,.3,1.8,1,.72]],
  // A narrow corridor with a niche.
  [[-3,-3,-.7,3,2],[.8,-3,3,-.2,2],[1.6,-.2,3,3,2],[-.2,-2.6,.4,-2.1,.8]],
  // A wall all across, everything beyond it is a mirage.
  [[-3,-.9,3,-.75,2],[-.9,.9,-.3,1.5,.4],[1.2,-.4,1.7,.4,.9]],
  // Small, with mirages on three sides.
  [[-1.4,-3,-1.25,3,2],[1.25,-3,1.4,3,2],[-3,-1.3,3,-1.15,2]]
]
export async function chaos(mode,ride,k=0,{seconds=110,quick=1}={}){
  const time=virtualTime(),before=Math.random
  let s=1+k*7919
  Math.random=()=>(s=s*16807%2147483647)/2147483647
  try{
    const boxes=rooms[k%rooms.length],half=2.8,truth=room(half,boxes),early=room(half,[])
    const p=new Pilot({boxes:[],half})
    p.world=early
    p.site.map=early
    p.eye.set(0,1.45,.9)
    const learned=new Set(),look=new Vector3(),to=new Vector3(),learn=()=>{
      // Rays like those of a depth camera. What they hit first becomes true,
      // tile by tile. What is behind a wall stays the mirage it was.
      look.subVectors(p.gaze,p.eye).normalize()
      const side=new Vector3(-look.z,0,look.x).normalize(),top=new Vector3().crossVectors(side,look)
      for(let n=0;n<14*quick;n++){
        to.copy(look).addScaledVector(side,(Math.random()-.5)*.8).addScaledVector(top,(Math.random()-.5)*1.3).normalize()
        for(let f=.2;f<4;f+=.05){
          const x=p.eye.x+f*to.x,y=p.eye.y+f*to.y,z=p.eye.z+f*to.z
          if(y>0 && !boxes.some(o=>x>o[0] && x<o[2] && z>o[1] && z<o[3] && y<o[4]))continue
          for(const [id,t] of truth.tiles)if(!learned.has(id) && Math.floor(x/.4)===t.x && Math.floor(z/.4)===t.z){learned.add(id);early.tiles.get(id)?.data.set(t.data)}
          break
        }
      }
    }
    // People don't walk through walls either.
    const stood=p.eye.clone(),stay=()=>{
      // The outer walls.
      if(Math.max(Math.abs(p.eye.x),Math.abs(p.eye.z))>half-.15)p.eye.copy(stood)
      if(boxes.some(o=>o[4]>1.2 && p.eye.x>o[0]-.15 && p.eye.x<o[2]+.15 && p.eye.z>o[1]-.15 && p.eye.z<o[3]+.15))p.eye.copy(stood)
      stood.copy(p.eye)
    }
    const step=async n=>{while(n--){p.frame();stay();learn();await time.run(1000/60)}}
    await step(50)
    p.start(mode,ride,{limit:'240'})
    const r=p.r,out={mode,ride,room:k%rooms.length,lost:0,longest:0,trapped:0,far:0,rescues:0,wrong:0,gap:0,events:0}
    const inWall=q=>boxes.some(o=>q.x>o[0] && q.x<o[2] && q.z>o[1] && q.z<o[3] && q.y<o[4]-.05)
    // Reachable for real, from where the person stands.
    const {Reach}=await import('../src/reach.ts'),real=new Reach(),ray=p.drive.ray
    truth.solids=early.solids
    for(let i=0;i<200 && !real.ready;i++)real.update(.02,truth,{origin:new Vector3(0,1.45,.9),direction:new Vector3(0,-.8,-.4).normalize()},undefined,'crawler')
    const goals=()=>{
      if(r.mode==='hill')return r.hill.placed?[r.hill.castle]:[]
      if(r.teams)return [...r.field.bases,...r.football?[]:r.field.flags.filter((_,i)=>r.field.owners[i]<0)]
      if(r.course)return [r.rally.finish,...r.rally.via.visible?[r.rally.via]:[]]
      return [r.target,...r.camps.pieces,...r.boons.orbs,...r.party.coins,...r.siege.gold]
    }
    let miss=0,pen=0,active=false,key='',last=0,t=0
    for(;t<seconds && !p.drive.play.ended;t+=1/60){
      await step(1)
      const lost=goals().some(o=>o.visible && !r.ferry.busy(o) && !real.holds(o.position))
      miss=lost?miss+1/60:0
      out.lost+=lost/60;out.longest=Math.max(out.longest,miss)
      const q=p.drive.anchor,bad=p.drive.car.root.visible && !p.drive.rescue.active && !p.drive.airborne && !p.drive.aboard && (inWall(q) || !real.near(q,.3,1.3))
      pen=bad?pen+1/60:0
      out.trapped=Math.max(out.trapped,pen)
      // Said to be cut off while it stands where people get to.
      if((p.drive.reach.penned || p.drive.reach.apart) && !bad && p.drive.car.root.visible && !p.drive.rescue.active && !p.drive.airborne)out.wrong+=1/60
      if(p.drive.rescue.active && !active)out.rescues++
      active=p.drive.rescue.active
      const now=JSON.stringify([r.arena.scores,r.points,r.health,r.arena.down,r.field.score,r.field.owners,r.rally.stage,r.rally.places,r.party.stage,r.party.out,r.siege.kills,r.royale.out])
      if(now!==key){key=now;out.events++;out.gap=Math.max(out.gap,t-last);last=t}
    }
    out.gap=Math.max(out.gap,t-last)
    out.seconds=t;out.size=p.drive.reach.size;out.said=p.said
    return out
  }finally{Math.random=before;time.restore()}
}
if(process.argv[1]?.endsWith('chaos.mjs')){
  const list=process.argv[2]?.split(',')??modes.slice(1),n=Number(process.argv[3]??4)
  for(const mode of list)for(const ride of garage[mode])for(let k=0;k<n;k++){
    try{
      const o=await chaos(mode,ride,k)
      console.log(mode.padEnd(10),ride.padEnd(8),'room',o.room,'goals lost',o.lost.toFixed(0).padStart(3)+' s','longest',o.longest.toFixed(1).padStart(5)+' s','ride cut off',o.trapped.toFixed(1).padStart(5)+' s','lifts',o.rescues,'false',o.wrong.toFixed(0)+' s','events',String(o.events).padStart(4),'gap',o.gap.toFixed(0).padStart(3)+' s','area',o.size.toFixed(1))
      if(process.env.TRACE)console.log('   ',[...o.said].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([t,s])=>t+' '+s.toFixed(0)+'s').join(' | '))
    }catch(e){console.log(mode,ride,k,'FAILED',e.stack.split('\n').slice(0,4).join('\n'))}
  }
}
