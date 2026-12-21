import type {DataConnection,Peer} from 'peerjs'

const prefix='xr-play-v1-'
export function invitation(hash:string){return /^#play=([0-9a-f]{24})$/.exec(hash)?.[1]}
export function roomKey(){
  return Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('')
}

type Link={channel:DataConnection,last:number}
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
    this.listener=listener
    void loadPeer().then(PeerClass=>{
      if(this.stopped)return
      const peer=this.peer=new PeerClass(this.host?prefix+this.key:'xr-guest-'+roomKey())
      peer.on('open',()=>{this.retry=0;this.maintain()})
      peer.on('connection',c=>{
        // A dropped data channel can stay half-open on the other phone.
        // Reclaim its own seat, invalidating callbacks from the old link.
        const seats=[1,2,3]
        const slot=seats.find(i=>this.owners.get(i)===c.peer) ??
          seats.find(i=>!this.links.has(i) && !this.owners.has(i)) ?? seats.find(i=>!this.links.has(i))
        if(this.stopped || !this.host || !slot || c.label!==prefix || c.serialization!=='raw' || !c.reliable){
          c.close()
          return
        }
        this.drop(slot)
        this.attach(slot,c)
      })
      peer.on('error',e=>{
        if(e.type==='peer-unavailable')this.drop(0)
        else if(e.type==='unavailable-id')this.fail('Room unavailable. Try hosting again.')
      })
      peer.on('close',()=>{if(!this.stopped)this.fail('Connection lost. Leave and try again.')})
      this.timer=window.setInterval(()=>this.maintain(),1000)
    }).catch(()=>this.fail('Cannot open multiplayer. Check your connection.'))
  }
  private maintain(){
    const peer=this.peer,now=performance.now()
    if(!peer || this.stopped)return
    for(const [slot,link] of this.links)if(now-link.last>15000)this.drop(slot)
    if(now<this.retry)return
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
    const link={channel,last:performance.now()}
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
      link.last=performance.now()
      this.listener.receive(slot,new Int16Array(data))
    })
    const close=()=>{if(current())this.drop(slot)}
    channel.on('close',close)
    channel.on('error',close)
  }
  get reconnecting(){return this.attempts>0}
  send(slot:number,words:number[]){
    const c=this.links.get(slot)?.channel
    if(!c?.open || !c.dataChannel || c.dataChannel.bufferedAmount>4096)return false
    try{
      const sent=c.send(Int16Array.from(words).buffer)
      sent?.catch(()=>{if(this.links.get(slot)?.channel===c)this.drop(slot)})
      return true
    }catch{this.drop(slot);return false}
  }
  private drop(slot:number){
    const link=this.links.get(slot)
    if(!link)return
    this.links.delete(slot)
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
