// Short synthesized effects. No files to download, and nothing plays before
// the first touch, as browsers require.
type Tone={f:number,to?:number,t?:number,at?:number,type?:OscillatorType,v?:number}
type Noise={noise:number,to?:number,t?:number,at?:number,v?:number,q?:number}
const sounds={
  shot:[{f:760,to:180,t:.1,type:'square',v:.16},{noise:2400,to:600,t:.07,v:.2}],
  heavy:[{noise:1500,to:220,t:.2,v:.45},{f:210,to:60,t:.17,type:'square',v:.2}],
  zap:[{f:1900,to:320,t:.2,type:'sawtooth',v:.15}],
  flame:[{noise:900,to:420,t:.13,v:.2}],
  frost:[{noise:6200,to:3800,t:.16,v:.12,q:3},{f:1500,to:2100,t:.1,type:'triangle',v:.06}],
  warp:[{f:90,to:420,t:1.7,type:'sawtooth',v:.12},{f:60,to:210,t:1.8,v:.3},{noise:300,to:1900,t:1.8,v:.16}],
  hit:[{f:1450,to:900,t:.045,type:'square',v:.1}],
  roar:[{f:150,to:62,t:.7,type:'sawtooth',v:.26},{f:97,to:48,t:.8,type:'square',v:.14},{noise:600,to:160,t:.6,v:.3}],
  rocket:[{noise:700,to:2300,t:.3,v:.25},{f:130,to:260,t:.22,type:'sawtooth',v:.12}],
  cannon:[{noise:1100,to:90,t:.32,v:.6},{f:150,to:40,t:.24,type:'square',v:.3}],
  clang:[{f:620,to:540,t:.2,type:'square',v:.16},{f:931,to:880,t:.28,type:'triangle',v:.25},{noise:2600,to:900,t:.06,v:.3}],
  bounce:[{f:330,to:560,t:.07,v:.2}],
  slash:[{noise:5200,to:1800,t:.09,v:.25,q:2}],
  blast:[{noise:900,to:70,t:.55,v:.75},{f:120,to:34,t:.42,v:.5}],
  splat:[{noise:1300,to:260,t:.13,v:.32},{f:260,to:90,t:.12,type:'square',v:.12}],
  brick:[{f:520,t:.03,type:'square',v:.12},{f:790,t:.04,at:.045,type:'square',v:.12}],
  crumble:[{noise:700,to:160,t:.24,v:.22}],
  ring:[{f:880,t:.08,type:'triangle',v:.3},{f:1320,t:.17,at:.07,type:'triangle',v:.3}],
  bonus:[{f:784,t:.07,type:'triangle',v:.3},{f:1047,t:.07,at:.07,type:'triangle',v:.3},{f:1568,t:.24,at:.14,type:'triangle',v:.3}],
  pickup:[{f:520,to:1040,t:.14,type:'triangle',v:.3}],
  jump:[{f:270,to:560,t:.12,v:.18}],
  land:[{noise:420,to:120,t:.09,v:.25}],
  rope:[{noise:3000,to:900,t:.12,v:.18},{f:420,to:900,t:.1,type:'triangle',v:.14}],
  down:[{f:440,to:90,t:.42,type:'sawtooth',v:.2},{noise:900,to:200,t:.2,v:.3}],
  hurt:[{f:190,to:80,t:.26,type:'square',v:.26}],
  score:[{f:660,t:.08,type:'triangle',v:.3},{f:990,t:.17,at:.08,type:'triangle',v:.3}],
  goal:[{f:523,t:.11,type:'triangle',v:.32},{f:659,t:.11,at:.1,type:'triangle',v:.32},{f:784,t:.11,at:.2,type:'triangle',v:.32},{f:1047,t:.4,at:.3,type:'triangle',v:.32}],
  wave:[{f:220,t:.2,type:'sawtooth',v:.16},{f:330,t:.32,at:.17,type:'sawtooth',v:.16}],
  whistle:[{f:740,to:760,t:.42,type:'triangle',v:.2},{f:932,to:950,t:.42,type:'triangle',v:.16},{f:1109,to:1120,t:.4,type:'triangle',v:.12},{noise:2600,to:2300,t:.4,v:.08}],
  moo:[{f:150,to:205,t:.22,type:'sawtooth',v:.14},{f:205,to:125,t:.5,at:.2,type:'sawtooth',v:.15}],
  tick:[{f:990,t:.05,type:'triangle',v:.2}],
  over:[{f:523,t:.17,type:'triangle',v:.3},{f:415,t:.17,at:.16,type:'triangle',v:.3},{f:330,t:.44,at:.32,type:'triangle',v:.3}]
} satisfies Record<string,(Tone|Noise)[]>
export type SoundName=keyof typeof sounds
const buzz:Partial<Record<SoundName,number|number[]>>={down:[60,40,90],roar:[40,30,60],hurt:70,clang:50,cannon:25,blast:45,goal:[30,40,30],land:12,bonus:20}
const storageKey='xr-play-sound'

export class Sound {
  private context?:AudioContext
  private out?:GainNode
  private hiss?:AudioBuffer
  private last=new Map<string,number>()
  on=true
  constructor(){
    try{this.on=localStorage.getItem(storageKey)!=='off'}catch{/* Not available. Keep the default. */}
  }
  toggle(){
    this.on=!this.on
    try{localStorage.setItem(storageKey,this.on?'on':'off')}catch{/* Applies to this visit only. */}
    if(this.on)this.unlock()
    return this.on
  }
  // Call from a touch.
  unlock(){
    if(!this.on || !globalThis.AudioContext)return
    if(!this.context){
      const c=this.context=new AudioContext({latencyHint:'interactive'})
      this.out=c.createGain()
      this.out.gain.value=.5
      const limit=c.createDynamicsCompressor()
      this.out.connect(limit).connect(c.destination)
      const {data,buffer}=(()=>{
        const buffer=c.createBuffer(1,c.sampleRate*.6,c.sampleRate)
        return {buffer,data:buffer.getChannelData(0)}
      })()
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
      this.hiss=buffer
    }
    if(this.context.state==='suspended')void this.context.resume().catch(()=>{})
  }
  // distance is in meters. Far-off events are quieter.
  play(name:SoundName,distance=0,pitch=1){
    if(!this.on)return
    const now=performance.now()
    if(now-(this.last.get(name)??-1000)<45)return
    this.last.set(name,now)
    const pulse=buzz[name]
    if(pulse && distance<.6)globalThis.navigator?.vibrate?.(pulse)
    const c=this.context,out=this.out
    if(!c || !out || c.state!=='running')return
    const near=1/(1+.8*distance*distance)
    for(const part of sounds[name] as (Tone|Noise)[]){
      const start=c.currentTime+(part.at??0),length=part.t??.1,gain=c.createGain()
      gain.gain.setValueAtTime(Math.max(1e-4,(part.v??.3)*near),start)
      gain.gain.exponentialRampToValueAtTime(1e-4,start+length)
      gain.connect(out)
      if('noise' in part){
        const source=c.createBufferSource(),filter=c.createBiquadFilter()
        source.buffer=this.hiss!
        filter.type='bandpass'
        filter.Q.value=part.q??.8
        filter.frequency.setValueAtTime(part.noise,start)
        filter.frequency.exponentialRampToValueAtTime(part.to??part.noise,start+length)
        source.connect(filter).connect(gain)
        source.start(start,Math.random()*.05)
        source.stop(start+length)
      }else{
        const source=c.createOscillator()
        source.type=part.type??'sine'
        source.frequency.setValueAtTime(part.f*pitch,start)
        source.frequency.exponentialRampToValueAtTime((part.to??part.f)*pitch,start+length)
        source.connect(gain)
        source.start(start)
        source.stop(start+length)
      }
    }
  }
}
