import type {DataConnection,Peer} from 'peerjs'

const prefix='xr-play-'
// Raise with any change to the packets. Phones on different versions get
// told so instead of misreading each other.
export const protocol=23
const hex=(n:number)=>Array.from(crypto.getRandomValues(new Uint8Array(n)),v=>v.toString(16).padStart(2,'0')).join('')
export function invitation(hash:string){return /^#play=([0-9a-f]{24})$/.exec(hash)?.[1]}
export function roomKey(){return hex(12)}
const validKey=(key:unknown):key is string=>typeof key==='string' && /^[0-9a-f]{24}$/.test(key)

// What a phone needs to return to its room after a reload, a crash or a
// visit to another page. Session storage belongs to one tab.
export type Saved={key:string,host:boolean,token:string,at:number,revision:number,seats:[number,string][],round?:number[],
  // The seat this phone had as a guest, before it took over as host.
  former?:number,
  // Whether it ever was in the room, and could carry it on.
  member?:boolean}
const storageKey='xr-play-room',keep=30*60000
export function savedRoom():Saved|undefined{
  try{
    const s=JSON.parse(sessionStorage.getItem(storageKey)??'null') as Saved|null
    if(!s || !validKey(s.key) || !validKey(s.token) || !(Math.abs(Date.now()-s.at)<keep) || !Array.isArray(s.seats) ||
      !Number.isInteger(s.revision) || !s.seats.every(([i,t])=>[1,2,3].includes(i) && validKey(t)))return
    return s
  }catch{return}
}
export function saveRoom(room?:Saved){
  try{
    if(room)sessionStorage.setItem(storageKey,JSON.stringify(room))
    else sessionStorage.removeItem(storageKey)
  }catch{/* Private browsing. The room works, but can't be resumed. */}
}

type Link={channel:DataConnection,last:number,sent:number,serial:number,received:Map<number,number>,stamp:number,stampAt:number,rtt:number,near:number,skew:number,age:number,known:boolean}
// Wrap at 15 bits. A reconnect always gets a new sequence window.
export function newer(value:number,previous:number){
  const delta=(value-previous)&32767
  return value>=0 && (previous<0 || (delta>0 && delta<16384))
}
type Listener={
  receive:(slot:number,packet:Int16Array)=>void
  dropped:(slot:number)=>void
  opened:(slot:number,returning:boolean)=>void
  // Another phone already hosts under this invite.
  taken?:()=>void
}
export type RoomOptions={
  // Continue this room as its host, with the seats of its guests.
  resume?:Saved
  // Identifies a guest across connections and reloads.
  token?:string
  // The seat to ask for, 0 for a former host.
  seat?:()=>number
  load?:()=>Promise<typeof Peer>
}
const loadPeer=async():Promise<typeof Peer>=>(await import(new URL('./peer.js?v='+__SCANNER_BUILD__,import.meta.url).href)).Peer
// Send times in steps of 2 ms, which wrap after a minute.
const step=2
const clock=()=>Math.floor(performance.now()/step)&32767
// Difference of two such times, up to half a minute either way.
const between=(a:number,b:number)=>((a-b+16384)&32767)-16384
// First word of a packet from a host that turns a connection away.
export const refuse=6
export const refusals=['','Room is full','Different app versions. Reload the page on both phones.','Joined from another tab','The host removed you from the room.']
const full=1,version=2,replaced=3,removed=4
const silence=5000 // several missed heartbeats
// A round with every piece in view takes about 1.7 kB.
const maxPacket=4096

// Star topology. Slot 0 is always the host. A slot on an incoming channel
// is assigned here, never by a guest's packet. The channel is unordered, so
// one lost packet doesn't hold back the ones after it. Each kind of packet
// (its first word) replaces the previous one of that kind.
export class Room {
  readonly host:boolean
  readonly key:string
  readonly token:string
  private links=new Map<number,Link>()
  private owners=new Map<number,string>()
  private left=new Map<number,number>()
  private former?:number
  private hint?:()=>number
  private claims=0
  // Guests the host sent away. They can't come straight back.
  private banned=new Set<string>()
  private peerId:string
  private factory?:typeof Peer
  private opening=0
  private peer?:Peer
  private listener:Listener
  private timer?:ReturnType<typeof setInterval>
  private checked=0
  private stopped=false
  private retry=0
  private attempts=0
  private wake=()=>{
    // Back in view or on another network. Don't sit out the backoff.
    if(this.stopped || globalThis.document?.visibilityState==='hidden')return
    this.retry=Math.min(this.retry,performance.now()+200)
    this.maintain()
  }
  error=''
  // Why the last attempt was turned away, while retrying.
  notice=''
  get ready(){return !!this.peer?.open}
  get slots(){return [...this.links.keys()].filter(i=>this.links.get(i)!.channel.open)}
  get seats(){return [...this.owners]}
  // Seats held for guests who lost their connection.
  get missing(){return [...this.owners.keys()].filter(i=>!this.links.get(i)?.channel.open)}
  rtt(slot:number){return this.links.get(slot)?.rtt??0}
  // How long the packet being handled was under way, in milliseconds.
  age(slot:number){return this.links.get(slot)?.age??0}
  constructor(key:string|undefined,listener:Listener,{resume,token,seat,load=loadPeer}:RoomOptions={}){
    this.host=!key
    this.key=key??resume?.key??roomKey()
    this.token=token??resume?.token??roomKey()
    this.peerId=this.host?prefix+this.key:'xr-guest-'+roomKey()
    this.listener=listener
    this.hint=seat
    if(this.host && resume)this.former=resume.former??0
    if(this.host && resume)for(const [i,owner] of resume.seats){
      this.owners.set(i,owner)
      this.left.set(i,performance.now())
    }
    globalThis.addEventListener?.('online',this.wake)
    globalThis.document?.addEventListener('visibilitychange',this.wake)
    void this.begin(load)
  }
  private async begin(load:()=>Promise<typeof Peer>){
    // The script itself may fail to load on a poor connection.
    for(let i=0;!this.stopped;i++){
      try{
        const PeerClass=await load()
        if(this.stopped)return
        this.factory=PeerClass
        this.checked=performance.now()
        this.timer=setInterval(()=>this.maintain(),500)
        this.connect()
        return
      }catch{
        if(i>=3){this.fail('Cannot open multiplayer. Check your connection.');return}
        await new Promise(resolve=>setTimeout(resolve,1000*2**i))
      }
    }
  }
  private backoff(){
    // Spread the retries of several guests.
    this.retry=performance.now()+Math.min(6000,700*2**Math.min(5,this.attempts++))*(.75+.5*Math.random())
  }
  // The seat a guest already has, else a free one, else the one whose owner
  // has been gone longest, but at least 15 seconds.
  private seat(token:string,wish:unknown){
    const seats=[1,2,3],now=performance.now()
    return seats.find(i=>this.owners.get(i)===token) ?? this.earlier(wish) ?? seats.find(i=>!this.owners.has(i)) ??
      seats.filter(i=>!this.links.has(i) && now-(this.left.get(i)??0)>15000)
        .sort((a,b)=>this.left.get(a)!-this.left.get(b)!)[0]
  }
  // After a change of host nobody knows who sat where, except the guests.
  // The former host gets the seat its successor had.
  private earlier(wish:unknown){
    if(this.former===undefined)return
    const seat=wish===0?this.former:wish
    return [1,2,3].find(i=>i===seat && !this.owners.has(i))
  }
  private turnAway(c:DataConnection,reason:number){
    c.on('open',()=>{
      try{void c.send(Int16Array.from([0,clock(),-1,refuse,reason]).buffer)}catch{/* already gone */}
      setTimeout(()=>c.close(),600)
    })
    c.on('error',()=>{})
    setTimeout(()=>c.close(),12000)
  }
  private connect(){
    if(!this.factory || this.stopped)return
    try{
      const peer=this.peer=new this.factory(this.peerId)
      this.opening=performance.now()
      const active=()=>!this.stopped && this.peer===peer
      peer.on('open',()=>{if(active()){this.retry=this.claims=0;this.maintain()}})
      peer.on('connection',c=>{
        if(!active() || !this.host || c.label!==prefix || c.serialization!=='raw'){c.close();return}
        const hello=c.metadata as {protocol?:unknown,token?:unknown,seat?:unknown}|undefined
        if(hello?.protocol!==protocol || !validKey(hello.token)){this.turnAway(c,version);return}
        if(this.banned.has(hello.token)){this.turnAway(c,removed);return}
        const token=hello.token,known=this.earlier(hello.seat),slot=this.seat(token,hello.seat)
        if(!slot){this.turnAway(c,full);return}
        // A dropped data channel can stay half-open on the other phone.
        // Reclaim its own seat, invalidating callbacks from the old link.
        const old=this.links.get(slot)
        if(old){
          // Another tab with the same identity has to give up, or the two
          // would keep taking the seat from each other. A phone replacing
          // its own link has stopped listening to the old one.
          this.send(slot,[refuse,replaced])
          this.drop(slot,300)
        }
        this.attach(slot,c,token,this.owners.get(slot)===token || slot===known)
      })
      peer.on('error',e=>{
        if(!active())return
        if(e.type==='peer-unavailable' && !this.links.get(0)?.channel.open)this.drop(0)
        // A reloaded page frees its name at once, but a crashed one can block
        // it for a minute. If it stays taken, someone else hosts.
        if(e.type==='unavailable-id' && this.host && ++this.claims>=3)this.listener.taken?.()
        if(e.type==='browser-incompatible')this.fail('This browser cannot open WebRTC.')
      })
      peer.on('close',()=>{if(active())this.recover()})
    }catch{this.recover()}
  }
  private recover(){
    const peer=this.peer
    this.peer=undefined
    for(const slot of this.links.keys())this.drop(slot)
    peer?.destroy()
    this.backoff()
  }
  // Runs on a timer, because display frames stop when AR is hidden.
  private maintain(){
    const peer=this.peer,now=performance.now()
    if(this.stopped)return
    // After the page itself was frozen, wait for the packets in the queue
    // before calling the other side dead.
    const asleep=now-this.checked
    this.checked=now
    if(asleep>2500)for(const link of this.links.values())link.last=Math.max(link.last,now-silence+1500)
    for(const [slot,link] of this.links){
      // An offer nobody answers went to a host that has just gone. Once there
      // is an answer, finding a path through the networks can take longer.
      const unanswered=link.channel.peerConnection?.signalingState==='have-local-offer'
      if(now-link.last>(link.channel.open?silence:unanswered?4500:12000))this.drop(slot)
      else if(link.channel.open && now-link.sent>900)this.send(slot,[])
    }
    if(now<this.retry)return
    if(!peer){this.connect();return}
    if(peer.destroyed || (!peer.open && !this.slots.length && now-this.opening>12000)){this.recover();return}
    try{
      if(peer.disconnected && !peer.destroyed){
        this.retry=now+4000
        peer.reconnect()
      }else if(!this.host && peer.open && !this.links.has(0)){
        const channel=peer.connect(prefix+this.key,{label:prefix,reliable:false,serialization:'raw',metadata:{protocol,token:this.token,seat:this.hint?.()??-1}})
        if(channel)this.attach(0,channel,'')
      }
    }catch{this.retry=now+4000}
  }
  private attach(slot:number,channel:DataConnection,token:string,returning=false){
    const link:Link={channel,last:performance.now(),sent:0,serial:0,received:new Map(),stamp:-1,stampAt:0,rtt:0,near:0,skew:NaN,age:0,known:true}
    this.links.set(slot,link)
    const current=()=>this.links.get(slot)===link
    if(this.host){
      link.known=returning
      this.owners.set(slot,token)
    }
    channel.on('open',()=>{
      if(!current())return
      this.attempts=0
      link.known=true
      link.last=performance.now()
      this.listener.opened(slot,returning)
    })
    channel.on('data',data=>{
      if(!current() || !(data instanceof ArrayBuffer) || data.byteLength<6 || data.byteLength>maxPacket || data.byteLength%2)return
      const packet=new Int16Array(data),now=performance.now()
      link.last=now
      // The echo is our own clock when the other side sent this, so the
      // difference is the time in transit both ways.
      const transit=packet[2]<0?-1:(clock()-packet[2])&32767
      if(packet[1]>=0 && newer(packet[1],link.stamp)){link.stamp=packet[1];link.stampAt=now}
      if(transit>=0 && transit<5000){
        const ms=Math.max(1,transit*step)
        link.rtt=link.rtt?link.rtt+.12*(ms-link.rtt):ms
        // The quickest trip lately, without queues on the way.
        link.near=link.near?Math.min(ms,link.near+.02*(ms-link.near)):ms
      }
      // Arrival times jitter, send times don't. The two clocks run at the
      // same pace, so the smallest difference seen belongs to the quickest
      // trip, and whatever is above it was spent waiting.
      const skew=between(clock(),packet[1]),late=Number.isNaN(link.skew)?0:between(skew,Math.round(link.skew))
      if(packet[1]>=0){
        if(Number.isNaN(link.skew) || late<0 || late>16000/step)link.skew=skew
        else link.skew+=Math.min(late,.02)
        link.age=Math.min(400,link.near/2+Math.max(0,late)*step)
      }
      if(packet.length<4)return
      const kind=packet[3]
      if(!newer(packet[0],link.received.get(kind)??-1))return
      link.received.set(kind,packet[0])
      if(kind===refuse){
        if(!this.host && packet[4]>0 && packet[4]<refusals.length){
          this.notice=refusals[packet[4]]
          if(packet[4]!==full)this.fail(this.notice)
          else this.drop(0)
        }
        return
      }
      // Discard input queued during a stall. The timestamps above still
      // count, so neither endpoint waits on the other.
      if(transit*step>2200)return
      this.notice=''
      this.listener.receive(slot,packet.subarray(3))
    })
    const close=()=>{if(current())this.drop(slot)}
    channel.on('close',close)
    channel.on('error',close)
  }
  get reconnecting(){return this.attempts>0}
  send(slot:number,words:number[]){
    const link=this.links.get(slot),c=link?.channel
    if(!link || !c?.open || !c.dataChannel || c.dataChannel.bufferedAmount>2*maxPacket)return false
    try{
      const now=performance.now()
      // Move the echo forward by the time it waited here.
      const echo=link.stamp<0?-1:(link.stamp+Math.round((now-link.stampAt)/step))&32767
      link.sent=now
      const sent=c.send(Int16Array.from([link.serial++&32767,clock(),echo,...words]).buffer)
      sent?.catch(()=>{if(this.links.get(slot)?.channel===c)this.drop(slot)})
      return true
    }catch{this.drop(slot);return false}
  }
  private drop(slot:number,linger=0){
    const link=this.links.get(slot)
    if(!link)return
    this.links.delete(slot)
    if(!this.host)this.backoff()
    else if(link.known)this.left.set(slot,performance.now())
    else this.owners.delete(slot)
    if(linger)setTimeout(()=>link.channel.close(),linger)
    else link.channel.close()
    this.listener.dropped(slot)
  }
  // Send a guest away, or give up the seat held for one.
  kick(slot:number){
    const token=this.owners.get(slot)
    if(!this.host || !token)return
    this.banned.add(token)
    this.send(slot,[refuse,removed])
    this.owners.delete(slot)
    this.drop(slot,300)
    this.left.delete(slot)
  }
  // The guest said goodbye. Don't hold the seat.
  release(slot:number){
    this.owners.delete(slot)
    this.drop(slot)
    this.left.delete(slot)
  }
  private fail(reason:string){
    this.error=reason
    this.close()
  }
  // Closing a peer connection discards what it hasn't sent yet. Give the
  // last words a moment to leave.
  close(words?:number[]){
    if(this.stopped)return
    const open=words?this.slots:[]
    if(words)for(const slot of open)this.send(slot,words)
    this.stopped=true
    clearInterval(this.timer)
    globalThis.removeEventListener?.('online',this.wake)
    globalThis.document?.removeEventListener('visibilitychange',this.wake)
    for(const slot of [...this.links.keys()])this.drop(slot,open.length?400:0)
    const peer=this.peer
    this.peer=undefined
    if(open.length)setTimeout(()=>peer?.destroy(),450)
    else peer?.destroy()
  }
}

// A round alone, for after a reload or when AR closed by accident.
export type Solo={round:number[],at:number}
const soloKey='xr-play-solo'
export function savedSolo():Solo|undefined{
  try{
    const s=JSON.parse(sessionStorage.getItem(soloKey)??'null') as Solo & {protocol:number}|null
    return s && s.protocol===protocol && Math.abs(Date.now()-s.at)<keep && Array.isArray(s.round) && s.round.every(Number.isInteger)?s:undefined
  }catch{return}
}
export function saveSolo(round?:number[]){
  try{
    if(round)sessionStorage.setItem(soloKey,JSON.stringify({protocol,round,at:Date.now()}))
    else sessionStorage.removeItem(soloKey)
  }catch{/* Private browsing. */}
}
