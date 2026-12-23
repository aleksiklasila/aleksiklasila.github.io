import * as T from 'three'
import type {Site} from './site.ts'

// Something to choose from stands around the ride, and whoever drives up to it
// takes it. Each phone puts up its own, since only its player has to choose.
export type Ware={name:string,info?:string,icon:string,color:number,votes?:number}
const reach=.13,rows=3
class Stand {
  root=new T.Group()
  color=-1
  private ring=new T.Mesh(new T.TorusGeometry(.1,.008,6,36).rotateX(Math.PI/2),new T.MeshBasicMaterial())
  private pad=new T.Mesh(new T.CircleGeometry(.1,36).rotateX(-Math.PI/2),new T.MeshBasicMaterial({transparent:true,opacity:.3,depthWrite:false}))
  private sign=new T.Sprite(new T.SpriteMaterial({transparent:true,depthWrite:false}))
  private canvas?:HTMLCanvasElement
  private shown=''
  constructor(){
    this.ring.position.y=.012;this.pad.position.y=.008
    this.sign.renderOrder=3
    this.root.add(this.ring,this.pad,this.sign)
  }
  dress({name,info='',icon,color,votes=0}:Ware){
    this.color=color
    this.ring.material.color.setHex(color);this.pad.material.color.setHex(color)
    const key=name+info+votes
    if(key===this.shown || typeof document==='undefined' || !document.createElement)return
    this.shown=key
    const c=(this.canvas??=Object.assign(document.createElement('canvas'),{width:320,height:256})).getContext?.('2d')
    if(!c)return
    const tint='#'+color.toString(16).padStart(6,'0')
    c.clearRect(0,0,320,256)
    c.save()
    // The icons are drawn on 24 by 24.
    c.translate(106,4);c.scale(4.5,4.5)
    c.lineJoin=c.lineCap='round'
    for(const [w,s] of [[4.6,'#071218e6'],[2,tint]] as const){c.lineWidth=w;c.strokeStyle=s;c.stroke(new Path2D(icon))}
    c.restore()
    c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
    const write=(text:string,y:number,size:number,fill:string)=>{
      c.font=`${size>30?800:650} ${size}px system-ui,sans-serif`
      c.lineWidth=size/4;c.strokeStyle='#071218e6';c.strokeText(text,160,y,316)
      c.fillStyle=fill;c.fillText(text,160,y,316)
    }
    write(name,138,40,'#fff')
    if(votes)write('●'.repeat(votes),176,30,tint)
    // As many lines as it takes.
    c.font='650 24px system-ui,sans-serif'
    const lines:string[]=[]
    for(const word of info.split(' ')){
      const last=lines[lines.length-1]
      if(last && c.measureText(last+' '+word).width<290)lines[lines.length-1]=last+' '+word
      else if(word)lines.push(word)
    }
    lines.slice(0,rows).forEach((l,i)=>write(l,174+27*i,24,'#dfe9ec'))
    const m=this.sign.material
    if(m.map)m.map.needsUpdate=true
    else{
      m.map=new T.CanvasTexture(this.canvas)
      m.map.colorSpace=T.SRGBColorSpace
      m.map.generateMipmaps=false
      m.map.minFilter=T.LinearFilter
      m.needsUpdate=true
    }
  }
  animate(now:number,i:number,state:'open'|'mine'|'other',grown:number){
    const k=grown*(state==='mine'?1.15:1)
    this.root.scale.setScalar(Math.max(.001,k))
    this.sign.position.y=.13+.01*Math.sin(now*2.4+i)
    this.sign.scale.set(.25,.2,1)
    this.sign.material.opacity=state==='other'?.6:1
    this.pad.material.opacity=state==='mine'?.75:.22+.1*Math.sin(now*3+i)
  }
}
export class Stalls {
  root=new T.Group()
  private stands=[0,1,2,3].map(()=>new Stand())
  private key=''
  private count=0
  private since=0
  // Whoever starts on top of one has to step off it first.
  private on=-1
  constructor(){for(const s of this.stands)this.root.add(s.root);this.root.visible=false}
  get open(){return this.root.visible}
  close(){this.root.visible=false;this.key=''}
  // key: another one means another choice. mine: what was taken, or -1.
  // Returns what the ride has just driven up to.
  update(key:string,wares:Ware[],mine:number,ride:T.Vector3,yaw:number,site:Site,now:number){
    if(!wares.length){this.close();return -1}
    if(key!==this.key){
      this.key=key
      this.count=Math.min(this.stands.length,wares.length)
      this.since=now
      this.on=-1
      this.place(ride,yaw,site)
      this.root.visible=true
    }
    let hit=-1
    for(let i=0;i<this.stands.length;i++){
      const s=this.stands[i],ware=wares[i]
      s.root.visible=i<this.count && !!ware
      if(!s.root.visible)continue
      s.dress(ware)
      s.animate(now,i,mine<0?'open':mine===i?'mine':'other',Math.min(1,(now-this.since)*3))
      const p=s.root.position
      if(Math.hypot(p.x-ride.x,p.z-ride.z)<reach && Math.abs(p.y-ride.y)<.3)hit=i
    }
    const fresh=hit!==this.on
    this.on=hit
    return fresh && hit>=0 && hit!==mine && now-this.since>.35?hit:-1
  }
  // Around the ride where the phone sees them, to the sides rather than
  // behind it, or else wherever there is room.
  private place(o:T.Vector3,yaw:number,site:Site){
    const spots:T.Vector3[]=[],n=this.count,put=(d:number,a:number)=>{
      const p=site.floor(o.x-d*Math.sin(yaw+a),o.y,o.z-d*Math.cos(yaw+a),.12,.15)
      return !!p && site.open(p) && spots.every(q=>q.distanceTo(p)>.25) && !!spots.push(p)
    }
    for(let i=0;i<n;i++){
      const a=(n===3?[-1.75,0,1.75]:[-1.9,-.62,.62,1.9])[i] ?? 0
      ;[.36,.5,.7].some(d=>[0,.25,-.25,.5,-.5].some(e=>put(d,a+e)))
    }
    for(let k=0;k<48 && spots.length<n;k++)put(.4+.2*Math.floor(k/16),k*Math.PI/8)
    // No room at all: in a ring, over whatever is there.
    for(let k=0;spots.length<n;k++){const a=yaw+k*2.1;spots.push(new T.Vector3(o.x-.4*Math.sin(a),o.y,o.z-.4*Math.cos(a)))}
    // From left to right as the player sees them.
    const side=(p:T.Vector3)=>(p.x-o.x)*Math.cos(yaw)-(p.z-o.z)*Math.sin(yaw)
    spots.sort((p,q)=>side(p)-side(q)).forEach((p,i)=>this.stands[i].root.position.copy(p))
  }
}
