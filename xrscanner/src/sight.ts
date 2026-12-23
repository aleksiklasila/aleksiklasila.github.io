import {markWords,type Match} from './landmarks.ts'
import type {Answer,Order} from './memory.ts'
import type {Frame as Shot} from './frame.ts'
import type {Point} from './alignment.ts'
import {coords,grain} from './poses.ts'

export type Picture={pixels:Uint8Array,w:number,h:number}
const most=180 // marks in a packet of just under 4 kB
// Lets phones recognize the room by what it looks like.
export class Sight{
  private worker?:Worker
  private busy=0
  private since=0
  private nextLook=0
  private nextTell=0
  private recallAt=0
  private outbox:number[][]=[]
  private told=0
  // Pictures of the others that wait for their other half or for the worker.
  private asks=new Map<number,{no:number,eye:Point,parts:Int16Array[],n:number}>()
  // How many spots this phone knows.
  own=0
  // When it last knew its place for sure.
  sure=-Infinity
  // Since when it can tell anything.
  private first=0
  // While that hasn't told where this phone is, shape alone has to be very
  // clear: in a cluttered room it looks right in the wrong place too often.
  doubts(now:number){return this.first && this.sure===-Infinity?now-this.first<30000?Infinity:3:1}
  // Where this phone itself is after its poses jumped.
  recalled?:(m:Match|undefined|false)=>void
  // Someone was found, by this phone, in its coordinates.
  found?:(by:number,m:Match,eye:Point)=>void
  private post(o:Order,transfer:Transferable[]=[]){
    try{
      if(!this.worker){
        const w=this.worker=new Worker(new URL('./eyes.js?v='+__SCANNER_BUILD__,import.meta.url),{type:'module'})
        w.onmessage=({data}:{data:Answer})=>{if(this.worker===w)this.hear(data)}
        w.onerror=()=>{if(this.worker===w)this.stop()}
      }
      this.worker.postMessage(o,transfer)
      this.busy++
      this.since=performance.now()
    }catch{this.stop()}
  }
  private hear(a:Answer){
    this.busy=Math.max(0,this.busy-1)
    if(a.own!==undefined){this.own=a.own;if(a.own>=60)this.first||=performance.now()}
    if(a.marks?.length){
      // Only the newest picture is worth sending.
      const n=Math.ceil(a.marks.length/(most*markWords)),at=coords(a.eye!)
      this.told=this.told+1&32767
      this.outbox=Array.from({length:n},(_,i)=>[this.told,i,n,...at,...a.marks!.subarray(i*most*markWords,(i+1)*most*markWords)])
    }
    if('recalled' in a)this.recalled?.(a.recalled)
    if(a.found)this.found?.(a.by!,a.found,a.eye!)
    this.answer()
  }
  // Whether a picture would help now. They cost battery, so there are few of
  // them once everyone has found each other.
  wants(now:number,lost:boolean,searching:boolean,alone:boolean,astray=false){
    if(this.busy && now-this.since>8000)this.stop()
    if(astray)this.nextLook=Math.min(this.nextLook,this.recallAt)
    if(this.busy>1 || now<this.nextLook)return false
    this.recallAt=now+180
    this.nextLook=now+(lost?250:searching?700:alone?1200:3000)
    return true
  }
  // tell: the others should say where this is.
  see({pixels,w,h}:Picture,shot:Shot,tell:boolean,lost:boolean,recall=false){
    const now=performance.now()
    if(recall){this.post({see:{pixels,w,h,shot,at:now,tell:false,recall}},[pixels.buffer,shot.depth.buffer]);return}
    tell&&=lost || now>=this.nextTell
    if(tell)this.nextTell=now+(now-this.sure<40000?6000:3000)
    this.post({see:{pixels,w,h,shot,at:now,tell}},[pixels.buffer,shot.depth.buffer])
  }
  // What goes out now, as far as the connection takes it.
  flush(send:(words:number[])=>boolean){while(this.outbox.length && send(this.outbox[0]))this.outbox.shift()}
  // Someone else's picture, or half of it: its number, which part of how many
  // and where it was taken.
  ask(by:number,d:Int16Array){
    if(d.length<6+markWords || (d.length-6)%markWords || d[1]<0 || d[1]>=d[2] || d[2]>8)return
    let a=this.asks.get(by)
    if(a?.no!==d[0]){
      // The rest of the last one got lost.
      if(a)this.answer(by)
      this.asks.set(by,a={no:d[0],eye:{x:d[3]*grain,y:d[4]*grain,z:d[5]*grain},parts:[],n:d[2]})
    }
    a.parts.push(d.slice(6))
    this.answer()
  }
  private answer(now?:number){
    // With nothing to compare or a lot to do they wait, and a newer one takes
    // the place of an old one.
    if(this.busy>1 || this.own<60)return
    for(const [by,{parts,n,eye}] of this.asks){
      if(parts.length<n && by!==now)continue
      this.asks.delete(by)
      const data=new Int16Array(parts.reduce((s,p)=>s+p.length,0))
      parts.reduce((at,p)=>(data.set(p,at),at+p.length),0)
      this.post({ask:{data,by,at:performance.now(),eye}})
      return
    }
  }
  stop(){
    this.worker?.terminate()
    this.worker=undefined
    this.busy=this.own=this.first=0
    this.sure=-Infinity
    this.outbox=[]
    this.asks.clear()
  }
}
