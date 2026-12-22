import * as T from 'three'

// What a player needs to know, shown on the thing it is about: rings on the
// floor around one's own ride, bars above everyone else.
export type Vitals={
  // Zero to one, or as many out of parts.
  health:number,parts?:number,armor?:number
}
export type Load={left:number,of:number,color:number,
  // The number to show, if it is worth counting.
  count?:number}

const good=0x5fe3a0,fair=0xffc94d,bad=0xff5a45,steel=0x6cc4ff
export const tone=(health:number)=>health>.6?good:health>.3?fair:bad
const flat=(color:number,opacity:number)=>new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide})

// A strip along a circle on the floor, in count pieces with gaps. Angles
// start toward +Z, which is turned to the camera, and grow to the right.
function strip(inner:number,outer:number,from:number,to:number,count:number){
  const quads=Math.max(2,Math.round((count>1?26:32)/count)),gap=count>1?Math.min(.05,.25*Math.abs(to-from)/count):0
  const p:number[]=[],index:number[]=[],turn=Math.sign(to-from),each=(Math.abs(to-from)-gap*(count-1))/count
  for(let k=0;k<count;k++)for(let i=0;i<=quads;i++){
    const a=from+turn*(k*(each+gap)+each*i/quads),n=p.length/3
    p.push(inner*Math.sin(a),0,inner*Math.cos(a),outer*Math.sin(a),0,outer*Math.cos(a))
    if(i<quads)index.push(n,n+1,n+2,n+1,n+3,n+2)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setIndex(index)
  return {g,quads}
}
class Gauge {
  root=new T.Group()
  private back=new T.Mesh(new T.BufferGeometry(),flat(0x0a1418,.55))
  private fill=new T.Mesh(new T.BufferGeometry(),flat(0xffffff,.95))
  private shape:[number,number,number,number]
  private count=0
  private quads=1
  constructor(...shape:[number,number,number,number]){
    this.shape=shape
    this.fill.position.y=.002
    this.root.add(this.back,this.fill)
  }
  hide(){this.root.visible=false}
  // left is zero to one.
  set(left:number,count:number,color:number,opacity=.95){
    this.root.visible=true
    if(count!==this.count){
      this.count=count
      this.back.geometry.dispose()
      const {g,quads}=strip(...this.shape,count)
      this.quads=quads
      this.back.geometry=g
      this.fill.geometry=g.clone()
    }
    const n=count>1?Math.ceil(left*count-1e-6)*this.quads:Math.round(left*this.quads)
    this.fill.geometry.setDrawRange(0,6*T.MathUtils.clamp(n,0,count*this.quads))
    this.fill.material.color.setHex(color)
    this.fill.material.opacity=opacity
  }
}

// A few words that hang in the room and face whoever looks.
export class Label {
  o:T.Sprite
  private canvas?:HTMLCanvasElement
  private shown=''
  private height:number
  constructor(height=.06){
    this.height=height
    this.o=new T.Sprite(new T.SpriteMaterial({transparent:true,depthWrite:false}))
    this.o.visible=false
    this.o.renderOrder=3
  }
  hide(){this.o.visible=false}
  set(text:string,color='#fff'){
    this.o.visible=!!text
    const key=text+color
    if(!text || key===this.shown)return
    this.shown=key
    // Tests run without a page.
    if(typeof document==='undefined' || !document.createElement)return
    const canvas=this.canvas??=document.createElement('canvas'),c=canvas.getContext?.('2d')
    if(!c)return
    const font='800 52px system-ui,sans-serif'
    c.font=font
    const w=Math.ceil((c.measureText(text).width+28)/32)*32
    if(canvas.width!==w || canvas.height!==72){canvas.width=w;canvas.height=72}
    else c.clearRect(0,0,w,72)
    c.font=font
    c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
    c.lineWidth=12;c.strokeStyle='#071218d9'
    c.strokeText(text,w/2,38)
    c.fillStyle=color
    c.fillText(text,w/2,38)
    const m=this.o.material,old=m.map
    // The size of a texture can't change once it is on the GPU.
    if(!old || old.image.width!==w || this.wide!==w){
      old?.dispose()
      m.map=new T.CanvasTexture(canvas)
      m.map.colorSpace=T.SRGBColorSpace
      m.map.generateMipmaps=false
      m.map.minFilter=T.LinearFilter
      m.needsUpdate=true
      this.wide=w
    }else old.needsUpdate=true
    this.o.scale.set(this.height*w/72,this.height,1)
  }
  private wide=0
}

const paint=(color:number,opacity=1)=>new T.SpriteMaterial({color,transparent:true,opacity,depthWrite:false})
const dark=paint(0x0a1418,.72),blue=paint(steel),fills=new Map<number,T.SpriteMaterial>()
const fillOf=(color:number)=>{let m=fills.get(color);if(!m)fills.set(color,m=paint(color));return m}
// Bars above a head. Sprites turn to the camera by themselves.
export class Plate {
  root=new T.Group()
  private back=new T.Sprite(dark)
  private fill=new T.Sprite(fillOf(good))
  private guard=new T.Sprite(blue)
  private w:number
  private h:number
  constructor(w=.17,h=.022){
    this.w=w;this.h=h
    this.back.renderOrder=1;this.fill.renderOrder=this.guard.renderOrder=2
    this.root.add(this.back,this.fill,this.guard)
    this.root.visible=false
  }
  hide(){this.root.visible=false}
  private span(o:T.Sprite,part:number,h:number,rise:number){
    o.visible=part>.005
    if(!o.visible)return
    const w=this.w*Math.min(1,part)
    o.scale.set(w,h,1)
    // Keeps the left end where it is, whatever the width.
    o.center.set(this.w/2/w,.5-rise/h)
  }
  set({health,parts,armor}:Vitals,color=tone(health)){
    this.root.visible=true
    const {w,h}=this,more=armor!==undefined
    this.back.scale.set(w+.4*h,h*(more?1.95:1.4),1)
    this.back.center.set(.5,more?.36:.5)
    this.fill.material=fillOf(color)
    this.span(this.fill,parts?Math.ceil(health*parts-1e-6)/parts:health,h,0)
    this.span(this.guard,armor??0,h*.42,h*.78)
  }
}

// Around one's own ride. The left side is health, the right side the gun.
const left=[-.95,-2.86] as const,right=[.95,2.86] as const
export class Halo {
  root=new T.Group()
  private health:Gauge
  private armor:Gauge
  private load:Gauge
  private boon:Gauge
  private count=new Label(.055)
  private pulse=0
  constructor(){
    // For a ride with a radius of one. The root is scaled to size.
    this.health=new Gauge(.9,1.04,...left)
    this.armor=new Gauge(1.08,1.15,...left)
    this.load=new Gauge(.9,1.04,...right)
    this.boon=new Gauge(1.21,1.27,Math.PI+1.5,Math.PI-1.5)
    this.root.add(this.health.root,this.armor.root,this.load.root,this.boon.root,this.count.o)
    this.root.visible=false
  }
  show(p:{x:number,y:number,z:number},facing:number,size:number,dt:number,vitals?:Vitals,load?:Load,boon?:{left:number,color:number}){
    this.root.visible=!!(vitals || load || boon)
    if(!this.root.visible)return
    this.pulse+=dt
    this.root.position.set(p.x,p.y+.014,p.z)
    this.root.rotation.y=facing
    this.root.scale.setScalar(size)
    if(vitals){
      const {health,parts}=vitals,low=health<=.34
      this.health.set(health,parts??1,parts?low?bad:0xff6d8a:tone(health),low?.7+.3*Math.sin(this.pulse*9):.95)
    }else this.health.hide()
    if(vitals?.armor)this.armor.set(vitals.armor,1,steel)
    else this.armor.hide()
    if(load){
      // Every shot is a piece of its own, as long as that can be seen.
      this.load.set(load.left/load.of,load.count!==undefined && load.of<=16?load.of:1,load.color)
      this.count.set(load.count!==undefined?String(load.count):'',load.left/load.of>.25?'#fff':'#ff9c8a')
      // Above the head, where no thumb is in the way.
      this.count.o.position.set(0,.37/size,0)
      // The label keeps its own size.
      const s=this.count.o.scale
      if(this.count.o.visible)s.set(s.x/s.y*.055/size,.055/size,1)
    }else{this.load.hide();this.count.hide()}
    if(boon)this.boon.set(boon.left,1,boon.color)
    else this.boon.hide()
  }
}
