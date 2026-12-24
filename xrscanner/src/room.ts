import type {DataConnection,Peer} from 'peerjs'
import type {Frame} from './alignment.ts'

const prefix='xr-play-'
// Raise with any change to the packets. Phones on different versions get
// told so instead of misreading each other.
export const protocol=32
const hex=(n:number)=>Array.from(crypto.getRandomValues(new Uint8Array(n)),v=>v.toString(16).padStart(2,'0')).join('')
export function invitation(hash:string){return /^#play=([0-9a-f]{24})$/.exec(hash)?.[1]}
export function roomKey(){return hex(12)}
const validKey=(key:unknown):key is string=>typeof key==='string' && /^[0-9a-f]{24}$/.test(key)

// How this phone lay in other coordinates before, or its guess at that.
export type Line={frame:number,f:Frame,guess?:boolean}
// What a phone needs to return to its room after a reload, a crash or a
// visit to another page. Session storage belongs to one tab, and is gone when
// the app gets closed. Then the copy counts, unless another tab is using it.
export type Saved={key:string,host:boolean,token:string,at:number,revision:number,seats:[number,string][],round?:number[],
  // The seat this phone had as a guest, before it took over as host.
  former?:number,
  // Whether it ever was in the room, and could carry it on.
  member?:boolean,
  // On taking over: how this phone was lined up with the host before.
  line?:Line,
  // Left on purpose. Nothing offers to go back, but who does gets the same
  // seat and points.
  left?:boolean,gen?:number,faces?:number[],
  // Games won by each seat.
  wins?:number[]}
const storageKey='xr-play-room',keep=30*60000
export function savedRoom():Saved|undefined{
  try{
    const mine=sessionStorage.getItem(storageKey),s=JSON.parse(mine??localStorage.getItem(storageKey)??'null') as Saved|null
    if(!mine && s && Math.abs(Date.now()-s.at)<3000)return
    if(!s || !validKey(s.key) || !validKey(s.token) || !(Math.abs(Date.now()-s.at)<keep) || s.faces && String([...s.faces].sort())!=='0,1,2,3' || !Array.isArray(s.seats) ||
      !Number.isInteger(s.revision) || s.gen!==undefined && !(Number.isInteger(s.gen) && s.gen>=0) || !s.seats.every(([i,t])=>[1,2,3].includes(i) && validKey(t)))return
    if(s.wins && !(Array.isArray(s.wins) && s.wins.length===4 && s.wins.every(n=>Number.isInteger(n) && n>=0 && n<1000)))delete s.wins
    return s
  }catch{return}
}
export function saveRoom(room?:Saved){
  try{
    const mine=sessionStorage.getItem(storageKey)
    if(room){const s=JSON.stringify(room);sessionStorage.setItem(storageKey,s);localStorage.setItem(storageKey,s)}
    else{sessionStorage.removeItem(storageKey);if(localStorage.getItem(storageKey)===mine)localStorage.removeItem(storageKey)}
  }catch{/* Private browsing. The room works, but can't be resumed. */}
}

type Link={channel:DataConnection,last:number,sent:number,serial:number,received:Map<number,number>,stamp:number,stampAt:number,rtt:number,near:number,skew:number,age:number,known:boolean,worked?:boolean,
  // The other side has replied through the server.
  answered?:boolean}
// Wrap at 15 bits. A reconnect always gets a new sequence window.
export function newer(value:number,previous:number){
  const delta=(value-previous)&32767
  return value>=0 && (previous<0 || (delta>0 && delta<16384))
}
type Listener={
  receive:(slot:number,packet:Int16Array)=>void
  dropped:(slot:number)=>void
  opened:(slot:number,returning:boolean)=>void
  // Another phone already hosts under this invite, maybe a later one.
  taken?:(gen?:number)=>void
  // This phone hosts now.
  named?:()=>void
}
export type RoomOptions={
  // Continue this room as its host, with the seats of its guests.
  resume?:Saved
  // Identifies a guest across connections and reloads.
  token?:string
  // The seat to ask for, 0 for a former host.
  seat?:()=>number
  // How often the room had to move to another name.
  gen?:number
  load?:()=>Promise<typeof Peer>
}
// Tells a phone how the outside sees it, so that two of them can find a way to
// each other. The relays PeerJS brings along (eu-0 and us-0.turn.peerjs.com)
// have no address any more, and every connection still asked for them. Two
// networks that let nothing in need a relay: it would go in here.
export const iceServers:RTCIceServer[]=[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}]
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
// Answer to a host who asks whether the others are here.
const here=5
// The server can hold a name for a minute after its phone has dropped off the
// network. The others don't wait for that and meet under the next one.
const named=(key:string,gen:number)=>prefix+key+(gen?'-'+gen:'')
const silence=4000 // several missed heartbeats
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
  gen:number
  // The name is taken, but nobody answers.
  ghost=false
  ghostAt=0
  // Has been with a host. Then it is known how quickly one answers.
  private met=false
  private turn=0
  private step=0
  private target=0
  private nextProbe=0
  private probes=0
  private claims=0
  private again=false
  // The seats of those who said goodbye.
  private past=new Map<string,number>()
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
  // How often in a row the other phone replied through the server, and no way
  // to it was found.
  blocked=0
  // Someone with another version of the app was turned away, and when.
  strangerAt=-Infinity
  private offlineSince=0
  // The server that introduces the phones to each other can't be reached.
  get offline(){return !this.ready && this.offlineSince>0 && performance.now()-this.offlineSince>7000}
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
  constructor(key:string|undefined,listener:Listener,{resume,token,seat,gen,load=loadPeer}:RoomOptions={}){
    this.host=!key
    this.key=key??resume?.key??roomKey()
    this.token=token??resume?.token??roomKey()
    this.gen=gen??resume?.gen??0
    this.peerId=named(this.key,this.gen)
    this.listener=listener
    this.hint=seat
    if(this.host && resume){this.former=resume.former??0;this.again=true;this.split=performance.now()}
    if(this.host && resume)for(const [i,owner] of resume.seats){
      this.owners.set(i,owner)
      this.left.set(i,performance.now())
    }
    globalThis.addEventListener?.('online',this.wake)
    globalThis.document?.addEventListener('visibilitychange',this.wake)
    void this.begin(load)
  }
  listen(listener:Listener){this.listener=listener}
  // The name this phone had until now takes a moment to come free.
  wait(ms:number){this.hold=performance.now()+ms}
  private hold=0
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
    const seats=[1,2,3],now=performance.now(),past=this.past.get(token)
    return seats.find(i=>this.owners.get(i)===token) ?? this.earlier(wish) ?? seats.find(i=>i===past && !this.owners.has(i)) ??
      // Rather one that nobody may come back to.
      seats.find(i=>!this.owners.has(i) && i!==this.former && ![...this.past.values()].includes(i)) ?? seats.find(i=>!this.owners.has(i)) ??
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
      // The server keeps a name for up to a minute after its phone has gone
      // silent. A guest takes another one each time, so that it never has to
      // wait for its own. The host needs the one from the invite, and shows
      // with the token that it is still the same phone.
      if(!this.host)this.peerId='xr-guest-'+roomKey()
      const peer=this.peer=new this.factory(this.peerId,{config:{iceServers},...(this.host?{token:this.token}:{})})
      this.opening=performance.now()
      const active=()=>!this.stopped && this.peer===peer
      peer.on('open',()=>{
        if(!active())return
        this.retry=this.claims=0
        this.maintain()
        if(this.host)this.listener.named?.()
      })
      peer.on('connection',c=>{
        if(!active() || !this.host || c.label!==prefix || c.serialization!=='raw'){c.close();return}
        const hello=c.metadata as {protocol?:unknown,token?:unknown,seat?:unknown,probe?:unknown,n?:unknown}|undefined
        if(hello?.protocol!==protocol || !validKey(hello.token)){this.strangerAt=performance.now();this.turnAway(c,version);return}
        if(typeof hello.probe==='number'){
          // The smaller group comes to the larger one, or to the later name.
          const n=this.slots.length,m=typeof hello.n==='number'?hello.n:0,theirs=hello.probe
          if(n>m || n===m && theirs<this.gen)this.turnAway(c,here)
          else{
            c.close()
            // They are the larger one, and now this phone knows their name. It
            // might never have asked for that one itself.
            if(theirs!==this.gen && Number.isInteger(theirs) && theirs>=0 && theirs<1000)setTimeout(()=>{if(active() && this.slots.length===n)this.listener.taken?.(theirs)},0)
          }
          return
        }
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
        this.strangerAt=-Infinity
        this.attach(slot,c,token,this.owners.get(slot)===token || slot===known || slot===this.past.get(token))
      })
      peer.on('error',e=>{
        if(!active())return
        // The news can be late, about a name tried before this one.
        if(e.type==='peer-unavailable' && !this.host && !this.links.get(0)?.channel.open && e.message.endsWith(named(this.key,this.target)))this.drop(0)
        // A reloaded page frees its name at once, but a crashed one can block
        // it for a minute. If it stays taken, someone else hosts. Whoever
        // carries a room on finds that out right away.
        if(e.type==='unavailable-id' && this.host && ++this.claims>=(this.again?1:3))this.listener.taken?.()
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
  // If the server still had this name on its list, it takes the phone back
  // without a word (PeerServer, _onSocketConnection), and PeerJS waits for
  // ever. A name that is taken it turns down at once. So no answer on an open
  // socket means yes.
  private mute=0
  private greet(peer:Peer|undefined,now:number){
    const p=peer as unknown as {socket?:{_socket?:{readyState:number}},_handleMessage?:(m:{type:string})=>void}|undefined
    if(!peer || peer.open || peer.destroyed || peer.disconnected || p?.socket?._socket?.readyState!==1){this.mute=0;return}
    this.mute||=now
    if(now-this.mute<900)return
    this.mute=0
    p._handleMessage?.({type:'OPEN'})
  }
  // Runs on a timer, because display frames stop when AR is hidden.
  private maintain(){
    const peer=this.peer,now=performance.now()
    if(this.stopped)return
    // After the page itself was frozen, wait for the packets in the queue
    // before calling the other side dead.
    const asleep=now-this.checked
    this.checked=now
    // Time spent frozen says nothing about the network.
    if(peer?.open)this.offlineSince=0
    else if(!this.offlineSince || asleep>2500)this.offlineSince=now
    if(asleep>2500)for(const link of this.links.values())link.last=Math.max(link.last,now-silence+1500)
    for(const [slot,link] of this.links){
      // An offer nobody answers went to a host that has just gone. Once there
      // is an answer, finding a path through the networks can take longer.
      const signaling=link.channel.peerConnection?.signalingState,unanswered=signaling==='have-local-offer'
      if(signaling==='stable')link.answered=true
      if(now-link.last>(link.channel.open?silence:unanswered?(this.met?2000:3000):12000)){
        if(!this.host && unanswered && !link.channel.open && this.target===this.gen && !this.ghost){this.ghost=true;this.ghostAt=now;this.step=-1}
        this.drop(slot)
        // It went silent without a goodbye. Ask again right away.
        if(!this.host && link.worked)this.retry=now+100
      }
      else if(link.channel.open && now-link.sent>900)this.send(slot,[])
    }
    this.greet(peer,now)
    if(now<this.retry || now<this.hold)return
    if(!peer){this.connect();return}
    if(peer.destroyed || (!peer.open && !this.slots.length && now-this.opening>12000)){this.recover();return}
    try{
      if(peer.disconnected && !peer.destroyed){
        this.retry=now+4000
        peer.reconnect()
      }else if(!this.host && peer.open && !this.links.has(0)){
        this.target=this.gen+this.turn
        const channel=peer.connect(named(this.key,this.target),{label:prefix,reliable:false,serialization:'raw',metadata:{protocol,token:this.token,seat:this.hint?.()??-1}})
        if(channel)this.attach(0,channel,'')
      }else if(this.host && peer.open && now>=this.nextProbe && now-this.split<180000)this.probe(peer,now)
    }catch{this.retry=now+4000}
  }
  // Someone is gone, or was before this phone took over. Maybe they are
  // together under another name.
  private split=-Infinity
  private probe(peer:Peer,now:number){
    this.nextProbe=now+(this.slots.length?4000:1800)
    // Mostly the names close to this one. Every sixth time one of the first
    // ones, since a group can also be many names away.
    const k=this.probes++,gen=k%6===3 && this.gen>2?Math.floor(k/6)%(this.gen-2):this.gen+[1,-1,2,1,-2,3][k%6]
    if(gen<0)return
    const c=peer.connect(named(this.key,gen),{label:prefix,reliable:false,serialization:'raw',metadata:{protocol,token:this.token,probe:this.gen,n:this.slots.length}})
    if(!c)return
    c.on('data',data=>{
      if(this.stopped || !(data instanceof ArrayBuffer) || data.byteLength!==10)return
      const d=new Int16Array(data)
      if(d[3]===refuse && d[4]===here){c.close();this.listener.taken?.(gen)}
    })
    c.on('error',()=>{})
    setTimeout(()=>c.close(),5000)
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
      this.attempts=this.blocked=0
      link.worked=true
      if(!this.host){this.gen=this.target;this.turn=this.step=0;this.ghost=false;this.met=true}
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
    const blocked=!link.worked && !!link.answered && !this.stopped
    if(blocked)this.blocked++
    if(!this.host){
      this.backoff()
      // Nobody there. Look under the next names as well, without delay.
      // Someone replied under this one, so that is where they are.
      if(blocked && !this.ghost)this.turn=this.step=0
      else if(!link.worked && !this.stopped){
        // Whoever takes over may have got the same name after all.
        const order=this.ghost?[1,1,1,0,1,2]:this.gen?[0,1,0,2]:[0,1,0,2,0,3]
        this.step=(this.step+1)%order.length
        this.turn=order[this.step]
        if(this.step || this.ghost)this.retry=performance.now()+(this.ghost?600:250)
      }
    }
    else if(link.known)this.left.set(slot,this.split=performance.now())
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
    const token=this.owners.get(slot)
    if(token)this.past.set(token,slot)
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
  // Someone hosts under that name. Go there now.
  move(gen:number){
    if(this.host)return
    this.drop(0)
    this.gen=gen
    this.turn=this.step=0
    this.ghost=false
    this.retry=0
    this.maintain()
  }
  // The host has gone. Look for the next one.
  adrift(){if(!this.host)this.drop(0)}
  close(words?:number[]){
    if(this.stopped)return
    const open=words?this.slots:[]
    if(words)for(const slot of open){
      const link=this.links.get(slot)!,c=link.channel
      this.send(slot,words)
      // Once more in case it gets lost, or the seat would be held for someone
      // who isn't coming back. There is no time to ask whether it arrived.
      const again=Int16Array.from([link.serial++&32767,clock(),-1,...words]).buffer
      setTimeout(()=>{try{if(c.open)void c.send(again)}catch{/* already gone */}},150)
    }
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

// A round alone, for after a reload or when AR closed by accident. Closing
// the whole app shouldn't lose it either.
export type Solo={round:number[],at:number}
const soloKey='xr-play-solo'
export function savedSolo():Solo|undefined{
  try{
    const s=JSON.parse(localStorage.getItem(soloKey)??'null') as Solo & {protocol:number}|null
    return s && s.protocol===protocol && Math.abs(Date.now()-s.at)<keep && Array.isArray(s.round) && s.round.every(Number.isInteger)?s:undefined
  }catch{return}
}
export function saveSolo(round?:number[]){
  try{
    if(round)localStorage.setItem(soloKey,JSON.stringify({protocol,round,at:Date.now()}))
    else localStorage.removeItem(soloKey)
  }catch{/* Private browsing. */}
}
