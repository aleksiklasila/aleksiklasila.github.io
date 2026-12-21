import type {DataConnection,Peer} from 'peerjs'

const prefix='xr-play-v2-'
export function invitation(hash:string){return /^#play=([0-9a-f]{24})$/.exec(hash)?.[1]}
export function roomKey(){
  return Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('')
}

type Link={channel:DataConnection,last:number,serial:number,received:number,echo:number}
// Wrap at 15 bits. A reconnect always gets a new sequence window.
export function newer(value:number,previous:number){
  const delta=(value-previous)&32767
  return value>=0 && (previous<0 || (delta>0 && delta<16384))
}
type Listener={
  receive:(slot:number,packet:Int16Array)=>void
  dropped:(slot:number)=>void
  opened:(slot:number,returning:boolean)=>void
}
const loadPeer=async():Promise<typeof Peer>=>(await import(new URL('./peer.js?v='+__SCANNER_BUILD__,import.meta.url).href)).Peer

// Star topology. Slot 0 is always the host. A slot on an incoming channel
// is assigned here, never by a guest's packet. Use a single ordered channel
// with replaceable snapshots and skip sends when its queue backs up.
export class Room {
  readonly host:boolean
  readonly key:string
  private links=new Map<number,Link>()
  private owners=new Map<number,string>()
  private reserved=new Map<number,number>()
  private peerId:string
  private factory?:typeof Peer
  private opening=0
  private peer?:Peer
  private listener:Listener
  private timer?:number
  private stopped=false
  private retry=0
  private attempts=0
  error=''
  get ready(){return !!this.peer?.open}
  get slots(){return [...this.links.keys()].filter(i=>this.links.get(i)!.channel.open)}
  constructor(key:string|undefined,listener:Listener){
    this.host=!key
    this.key=key??roomKey()
    this.peerId=this.host?prefix+this.key:'xr-guest-'+roomKey()
    this.listener=listener
    void loadPeer().then(PeerClass=>{
      if(this.stopped)return
      this.factory=PeerClass
      this.timer=window.setInterval(()=>this.maintain(),750)
      this.connect()
    }).catch(()=>this.fail('Cannot open multiplayer. Check your connection.'))
  }
  private connect(){
    if(!this.factory || this.stopped)return
    try{
      const peer=this.peer=new this.factory(this.peerId)
      this.opening=performance.now()
      const active=()=>!this.stopped && this.peer===peer
      peer.on('open',()=>{if(active()){this.retry=0;this.maintain()}})
      peer.on('connection',c=>{
        // A dropped data channel can stay half-open on the other phone.
        // Reclaim its own seat, invalidating callbacks from the old link.
        const seats=[1,2,3]
        const slot=seats.find(i=>this.owners.get(i)===c.peer) ??
          seats.find(i=>!this.links.has(i) && (this.reserved.get(i)??0)<=performance.now())
        if(!active() || !this.host || !slot || c.label!==prefix || c.serialization!=='raw' || !c.reliable){
          c.close()
          return
        }
        this.drop(slot)
        this.attach(slot,c)
      })
      peer.on('error',e=>{
        if(!active())return
        if(e.type==='peer-unavailable' && !this.links.get(0)?.channel.open)this.drop(0)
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
    this.retry=performance.now()+Math.min(8000,1000*2**this.attempts++)
  }
  private maintain(){
    const peer=this.peer,now=performance.now()
    if(this.stopped)return
    for(const [slot,link] of this.links)if(now-link.last>(link.channel.open?6500:12000))this.drop(slot)
    if(now<this.retry)return
    if(!peer){this.connect();return}
    if(peer.destroyed || (!peer.open && !this.slots.length && now-this.opening>16000)){this.recover();return}
    try{
      if(peer.disconnected && !peer.destroyed){
        this.retry=now+4000
        peer.reconnect()
      }else if(!this.host && peer.open && !this.links.has(0)){
        const channel=peer.connect(prefix+this.key,{label:prefix,reliable:true,serialization:'raw'})
        if(channel)this.attach(0,channel)
      }
    }catch{this.retry=now+4000}
  }
  private attach(slot:number,channel:DataConnection){
    const link:Link={channel,last:performance.now(),serial:0,received:-1,echo:-1}
    this.links.set(slot,link)
    const current=()=>this.links.get(slot)===link
    channel.on('open',()=>{
      if(!current())return
      this.attempts=0
      link.last=performance.now()
      const returning=this.owners.get(slot)===channel.peer
      this.owners.set(slot,channel.peer)
      this.listener.opened(slot,returning)
    })
    channel.on('data',data=>{
      if(!current() || !(data instanceof ArrayBuffer) || !data.byteLength || data.byteLength>1024 || data.byteLength%2)return
      const packet=new Int16Array(data)
      if(packet.length<4 || !newer(packet[0],link.received))return
      link.last=performance.now()
      link.received=packet[0]
      link.echo=packet[1]
      // Discard input queued during a stall. Keep exchanging timestamps
      // even when discarding so neither endpoint waits on the other.
      if(packet[2]>=0 && (((Math.floor(link.last/10)&32767)-packet[2])&32767)>220)return
      this.listener.receive(slot,packet.subarray(3))
    })
    const close=()=>{if(current())this.drop(slot)}
    channel.on('close',close)
    channel.on('error',close)
  }
  get reconnecting(){return this.attempts>0}
  send(slot:number,words:number[]){
    const link=this.links.get(slot),c=link?.channel
    if(!link || !c?.open || !c.dataChannel || c.dataChannel.bufferedAmount>2048)return false
    try{
      const sent=c.send(Int16Array.from([link.serial++&32767,Math.floor(performance.now()/10)&32767,link.echo,...words]).buffer)
      sent?.catch(()=>{if(this.links.get(slot)?.channel===c)this.drop(slot)})
      return true
    }catch{this.drop(slot);return false}
  }
  private drop(slot:number){
    const link=this.links.get(slot)
    if(!link)return
    this.links.delete(slot)
    if(this.host && this.owners.get(slot)===link.channel.peer)this.reserved.set(slot,performance.now()+15000)
    if(!this.host)this.retry=performance.now()+Math.min(8000,1000*2**this.attempts++)
    link.channel.close()
    this.listener.dropped(slot)
  }
  private fail(reason:string){
    this.error=reason
    this.close()
  }
  close(){
    this.stopped=true
    clearInterval(this.timer)
    for(const slot of this.links.keys())this.drop(slot)
    this.peer?.destroy()
  }
}
