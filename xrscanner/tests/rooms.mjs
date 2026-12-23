// Plays the games on floors as phones really scan them, with their dips,
// bumps and gaps, from the recordings in tests/export: a cluttered room, and
// the landing of a staircase with a glass railing and tall windows.
//
//   node --experimental-strip-types tests/rooms.mjs [mode[:ride],...] [rooms] [rounds]
//
// rooms: 0 to 3 for one recording of the room each, 0123 for all of them
// together, 4, 5 and 45 for the stairs.
import {Matrix4,Vector3} from 'three'
import fs from 'node:fs'
import {play} from './pilot.mjs'
import {GameScan} from '../src/gameScan.ts'
import {Ground} from '../src/ground.ts'
import {Recording} from '../src/recording.ts'
import {garage,modes} from '../src/round.ts'

const folder=k=>new URL(k<4?'./export/room1/':'./export/room2/',import.meta.url)
export const there=fs.existsSync(folder(0)) && fs.existsSync(folder(4))
export const rooms=[[0],[1],[2],[3],[0,1,2,3],[4],[5],[4,5]]
// From each recording to the first of the same place.
export const truth=[{x:0,y:0,z:0,yaw:0},
  {x:0.220,y:0.120,z:0.226,yaw:0.2301},
  {x:0.608,y:0.112,z:-0.938,yaw:1.7168},
  {x:-0.803,y:-0.048,z:-0.742,yaw:-1.0586},
  {x:0,y:0,z:0,yaw:0},
  {x:-1.612,y:-1.556,z:-0.696,yaw:-0.5992}]
const films=[]
export const matrix=({x,y,z,yaw})=>new Matrix4().makeRotationY(yaw).setPosition(x,y,z)
export async function recording(k){
  const name=fs.readdirSync(folder(k)).filter(n=>n.endsWith('.zip')).sort()[k%4]
  return Recording.open(new Blob([fs.readFileSync(new URL(name,folder(k)))]))
}
export async function film(k){
  if(films[k])return films[k]
  const r=await recording(k),out=[]
  for(let i=0;i<r.length;i++)out.push(await r.frame(i))
  return films[k]=out
}
// The floor comes to height 0, and the phone starts where it was held.
export async function real(which,lift){
  if(lift===undefined)lift=-(await real(which,0)).world.floor
  const scan=new GameScan(),world=new Ground()
  let eye,gaze,time=0
  for(const k of which){
    const to=new Matrix4().makeTranslation(0,lift,0).multiply(matrix(truth[which[0]]).invert()).multiply(matrix(truth[k]))
    for(const f of await film(k)){
      const e=to.clone().multiply(new Matrix4().fromArray(f.pose)).elements
      world.apply(scan.update({...f,time:time+=66,pose:[...e],depth:f.depth.slice()},[e[12]-1.2*e[8],e[14]-1.2*e[10]]).changes)
      if(k!==which[0])continue
      eye=new Vector3(e[12],e[13],e[14])
      const d=new Vector3(-e[8],-e[9],-e[10])
      if(d.y<-.2)gaze=eye.clone().addScaledVector(d,-e[13]/d.y)
    }
  }
  return {world,eye,gaze:gaze??eye.clone().setY(0)}
}
// waited: the longest time for a game to set itself up. stuck: seconds of wanting to move without doing so.
export async function visit(mode,ride,which,{seed=1,seconds=200}={}){
  let s=seed*7919,waited=0,lifts=0,was='idle',lowest=0,lost=false
  const before=Math.random,room=await real(which)
  Math.random=()=>(s=s*16807%2147483647)/2147483647
  try{
    const o=await play(mode,ride,{limit:'120',seconds,...room,setup:p=>{
      const d=p.drive,frame=d.frame.bind(d)
      let last=p.time,wait=0
      d.frame=(...a)=>{
        frame(...a)
        const {y}=d.car.root.position,{phase}=d.rescue
        if(!p.r.started || p.r.mode==='rally' && !p.r.rally.placed && p.r.rally.stage==='plan' || p.r.mode==='hill' && !p.r.hill.placed)waited=Math.max(waited,wait+=p.time-last)
        else wait=0
        last=p.time
        if(phase!=='idle' && was==='idle')lifts++
        was=phase
        if(Number.isFinite(y))lowest=Math.min(lowest,y);else lost=true
      }
    }})
    return {...o,waited,lifts,lowest,lost}
  }finally{Math.random=before}
}
if(process.argv[1]?.endsWith('rooms.mjs')){
  const [list,where,rounds=1]=process.argv.slice(2)
  for(const m of list?.split(',')??modes.slice(1))for(const which of where?where.split(',').map(w=>[...w].map(Number)):rooms)for(let seed=1;seed<=rounds;seed++){
    const [mode,ride=garage[mode][0]]=m.split(':')
    const o=await visit(mode,ride,which,{seed})
    console.log(mode.padEnd(10),ride.padEnd(8),which.join('').padEnd(5),(o.ended?'over ':'going'),o.seconds.toFixed(0).padStart(3)+' s','waited',o.waited.toFixed(1).padStart(5)+' s','stuck',String(o.stuck).padStart(3)+' s','lifts',o.lifts,'gap',o.gap.toFixed(0).padStart(3)+' s','score',String(o.score),o.lost?'LOST':'',o.lowest<-1.5?'FELL '+o.lowest.toFixed(1):'')
  }
}
