// PeerJS on a simulated network. Names are unique on the signaling server.
// Packets take time, get lost (and resent late, as SCTP does) and overtake
// each other. A phone can lose its network, or die without a word.
export function network({latency=20,jitter=0,loss=0,random}={}){
  let seed=7
  random??=()=>(seed=seed*16807%2147483647)/2147483647
  // hold: how long the server keeps the name of a phone that went silent.
  const net={latency,jitter,loss,corrupt:0,hold:0,peers:new Map(),sent:0,largest:0,lost:0,corrupted:0}
  class Emitter{
    handlers={}
    on(name,f){
      // Callbacks of a phone see that phone's storage.
      const storage=globalThis.sessionStorage
      ;(this.handlers[name]??=[]).push((...a)=>{
        const other=globalThis.sessionStorage
        globalThis.sessionStorage=storage
        try{f(...a)}finally{globalThis.sessionStorage=other}
      })
    }
    emit(name,...a){for(const f of this.handlers[name]??[])f(...a)}
  }
  class Channel extends Emitter{
    open=false
    closed=false
    dataChannel={bufferedAmount:0}
    peerConnection={signalingState:'have-local-offer'}
    waiting=[]
    constructor(owner,peer,options){
      super()
      Object.assign(this,{owner,peer,label:options.label,serialization:options.serialization,metadata:options.metadata})
    }
    get cut(){return !this.owner.device.up || !this.other?.owner.device.up}
    send(data){
      if(!this.open)throw Error('closed')
      net.sent++
      net.largest=Math.max(net.largest,data.byteLength)
      let copy=data.slice(0),wait=net.latency+random()*net.jitter
      if(random()<net.loss){net.lost++;wait+=250+random()*300}
      if(random()<net.corrupt){
        net.corrupted++
        const words=new Int16Array(copy)
        const kind=random()
        if(kind<.6)for(let i=0;i<=random()*4;i++)words[3+Math.floor(random()*(words.length-3))]=random()<.5?Math.floor(random()*65536)-32768:Math.floor(random()*40)-3
        else if(kind<.8)copy=copy.slice(0,2*Math.floor(random()*words.length))
        else copy=Int16Array.from([...words,...Array.from({length:random()*20},()=>Math.floor(random()*65536)-32768)]).buffer
      }
      this.dataChannel.bufferedAmount+=copy.byteLength
      const arrive=()=>{
        if(this.closed || !this.open)return
        if(this.cut){this.waiting.push(arrive);return}
        this.dataChannel.bufferedAmount-=data.byteLength
        if(this.dataChannel.bufferedAmount<0)this.dataChannel.bufferedAmount=0
        if(this.other.open && !this.other.owner.dead)this.other.emit('data',copy)
      }
      setTimeout(arrive,wait)
    }
    heal(){for(const f of this.waiting.splice(0))setTimeout(f,net.latency+random()*200)}
    close(){
      if(this.closed)return
      const was=this.open
      this.closed=true
      this.open=false
      this.dataChannel=null
      if(this.owner.dead)return
      if(was)this.emit('close')
      setTimeout(()=>{if(!this.cut && !this.other?.owner.dead)this.other?.close()},net.latency)
    }
  }
  net.device=()=>({up:true,peers:new Set()})
  net.peerFor=device=>class extends Emitter{
    open=false
    disconnected=false
    destroyed=false
    registered=false
    channels=[]
    constructor(id){
      super()
      this.id=id
      this.device=device
      device.peers.add(this)
      this.register()
    }
    register(){
      setTimeout(()=>{
        if(this.destroyed || this.dead)return
        if(!device.up)return this.abort('network')
        const other=net.peers.get(this.id)
        if(other && other!==this)return this.abort('unavailable-id')
        net.peers.set(this.id,this)
        this.registered=this.open=true
        this.emit('open')
      },net.latency)
    }
    abort(type){
      this.emit('error',{type})
      if(this.registered)this.disconnect();else this.destroy()
    }
    disconnect(){
      if(this.disconnected)return
      this.open=false
      this.disconnected=true
      if(device.up && net.peers.get(this.id)===this)net.peers.delete(this.id)
      this.emit('disconnected')
    }
    reconnect(){
      if(!this.disconnected || this.destroyed)throw Error('cannot reconnect')
      this.disconnected=false
      this.register()
    }
    connect(id,options){
      if(this.disconnected){this.emit('error',{type:'disconnected'});return}
      const channel=new Channel(this,id,options)
      this.channels.push(channel)
      setTimeout(()=>{
        if(!device.up || this.dead || this.destroyed)return
        const host=net.peers.get(id)
        if(!host){this.emit('error',{type:'peer-unavailable'});return}
        if(host.dead || !host.device.up || !host.open)return
        const other=new Channel(host,this.id,options)
        host.channels.push(other)
        other.other=channel;channel.other=other
        other.peerConnection.signalingState=channel.peerConnection.signalingState='stable'
        host.emit('connection',other)
        setTimeout(()=>{
          if(channel.closed || other.closed || channel.cut)return
          channel.open=other.open=true
          other.emit('open');channel.emit('open')
        },net.latency)
      },net.latency)
      return channel
    }
    destroy(){
      if(this.destroyed)return
      this.destroyed=true
      this.open=false
      device.peers.delete(this)
      const release=()=>{if(net.peers.get(this.id)===this)net.peers.delete(this.id)}
      if(device.up)release()
      else setTimeout(release,net.hold)
      for(const c of this.channels)c.close()
      this.emit('close')
    }
    // The battery runs out. The server keeps the name for a while.
    die(hold=net.hold){
      this.dead=true
      setTimeout(()=>{if(net.peers.get(this.id)===this)net.peers.delete(this.id)},hold)
    }
  }
  net.Peer=net.peerFor(net.device())
  // No signaling, no data. The two ends find out at different times.
  net.cut=device=>{
    if(!device.up)return
    device.up=false
    const since=device.since={}
    setTimeout(()=>{
      if(device.since!==since || device.up)return
      for(const [id,p] of net.peers)if(p.device===device)net.peers.delete(id)
    },net.hold)
    for(const p of [...device.peers]){
      setTimeout(()=>{if(device.since===since && !device.up && !p.dead && p.open)p.disconnect()},1000+random()*20000)
      for(const c of p.channels)for(const end of [c,c.other])setTimeout(()=>{
        if(device.since===since && !device.up && end && !end.closed && !end.owner.dead)end.close()
      },15000+random()*10000)
    }
  }
  net.heal=device=>{
    if(device.up)return
    device.up=true
    for(const p of [...device.peers]){
      // The server gave the name away or forgot it.
      if(p.open && net.peers.get(p.id)!==p)setTimeout(()=>{if(!p.dead && p.open)p.disconnect()},300)
      for(const c of p.channels){c.heal();c.other?.heal()}
    }
  }
  return net
}
