import type {Object3D,Vector3} from 'three'
import type {Racer} from './arena.ts'
import type {Ride} from './chassis.ts'
import {loadout} from './pieces.ts'
import type {Loot} from './royale.ts'

// What the second hand can hold. The first one shoots.
export const [turretTool,missileTool,rampTool,ropeTool,trapTool,bombTool,ownTool]=[0,1,2,3,4,5,6]
// Things on the floor are numbered like the loot of Last one standing: guns,
// first aid, armor, then these.
export const toolAt=17
const fights=['deathmatch','flag','hill','tanks']
export const scattered=(mode:string)=>fights.includes(mode) || mode==='survival'
// What everybody comes with. Rides with wheels have a trick of their own, and
// what they pick up takes its place until it is used. The robot has its rope on
// a button of its own, and the tank its shield, or its traps.
export const own=(mode:string,ride:Ride)=>ride==='tank'?missileTool:mode==='survival'?ride==='robot'?bombTool:ownTool:ride==='robot'?turretTool:ownTool
function goods(mode:string,ride:Ride):number[]{
  const tools=(ride==='tank'?mode==='survival'?[]:[missileTool,turretTool]:mode==='survival'?ride==='robot'?[bombTool,trapTool]:[trapTool]:
    [turretTool,missileTool,rampTool]).map(t=>t+toolAt)
  return ride==='robot' && mode!=='survival'?[...tools,...loadout]:tools
}
const reach=.18
// Guns and tools lie around, and driving over one takes it into the hand it
// belongs in. The host decides who got what.
export class Finds {
  private nextAt=0
  private moved=new Map<Object3D,number>()
  reset(){this.nextAt=0;this.moved.clear()}
  update(now:number,loot:Loot[],mode:string,ride:Ride,players:Racer[],free:(id:number)=>boolean,has:(id:number,kind:number)=>boolean,place:(o:Object3D,near:Vector3)=>boolean){
    if(!scattered(mode) || !players.length)return
    const all=loot.slice(0,Math.min(7,3+players.length)),lying=all.filter(l=>l.o.visible)
    if(now>=this.nextAt){
      // The first ones are there from the start.
      this.nextAt=now+(now<3?.12:.9)
      const l=all.find(l=>!l.o.visible)
      if(l){
        // Whatever there is least of.
        const list=goods(mode,ride)
        if(!list.length)return
        const count=(k:number)=>lying.filter(l=>l.kind===k).length+Math.random()*.8
        l.o.userData.variant=list.map(k=>({k,n:count(k)})).sort((a,b)=>a.n-b.n)[0].k
        if(place(l.o,players[Math.floor(Math.random()*players.length)].position) && lying.some(q=>Math.hypot(q.o.position.x-l.o.position.x,q.o.position.z-l.o.position.z)<.3))l.o.visible=false
        if(l.o.visible){l.floor=l.o.position.y;this.moved.set(l.o,now+30+15*Math.random())}
      }else{
        // Nobody wants that one, so something else comes up elsewhere.
        const old=lying.find(l=>now>(this.moved.get(l.o)??0) && !players.some(p=>p.position.distanceTo(l.o.position)<.6))
        if(old)old.o.visible=false
      }
    }
    for(const {o,kind} of lying)for(const p of players){
      const q=p.position
      if(!free(p.id) || Math.abs(q.y-o.position.y)>.2 || Math.hypot(q.x-o.position.x,q.z-o.position.z)>reach || has(p.id,kind))continue
      o.visible=false
      this.nextAt=Math.max(this.nextAt,now+2.5)
      return {id:p.id,kind}
    }
  }
}
