import {Landmarks,look,pack,place,unpack,type Match} from './landmarks.ts'
import type {Frame as Shot} from './frame.ts'
import type {Point} from './alignment.ts'

// What a phone remembers of how the room looks, off the main thread. Someone
// who doesn't know where they are sends what they see, and every phone looks
// for it in its own memory. So only a few pictures travel, never a whole room.
export type Order={
  see?:{pixels:Uint8Array,w:number,h:number,shot:Shot,at:number,tell:boolean,
    // Where is this? Until that is known it is no memory.
    recall?:boolean},
  // What someone else sees, and from where, in their coordinates.
  ask?:{data:Int16Array,by:number,at:number,eye:Point}}
export type Answer={own?:number,marks?:Int16Array,by?:number,found?:Match,eye?:Point,
  recalled?:Match|false}
// Tracking holds together for longer, but a jump of it should be forgotten
// soon.
const recent=12000 // ms
export class Memory{
  private mine=new Landmarks(6000)
  private asked=new Map<number,Landmarks>()
  private fresh?:Landmarks
  do({see,ask}:Order):Answer{
    if(see){
      const {pixels,w,h,shot,at,tell,recall}=see,marks=look(pixels,w,h,shot,at),[x,y,z]=[shot.pose[12],shot.pose[13],shot.pose[14]]
      if(recall){
        const own=this.mine.list.length,fresh=this.fresh??=new Landmarks(2000)
        fresh.add(marks)
        return {own,recalled:own>99 && place(fresh.list,this.mine.list,{x,y,z})}
      }
      this.fresh=undefined
      const data=tell?pack(marks):undefined
      this.mine.add(marks)
      return {own:this.mine.list.length,marks:data,eye:{x,y,z}}
    }
    if(!ask)return {}
    // All recent pictures together see far more than one, and the same spot
    // from two sides is a better one.
    const {data,by,at,eye}=ask
    let seen=this.asked.get(by)
    if(!seen)this.asked.set(by,seen=new Landmarks(4000))
    seen.since(at-recent)
    seen.add(unpack(data,eye,at))
    return {by,eye,found:place(seen.list,this.mine.list,eye)}
  }
}
