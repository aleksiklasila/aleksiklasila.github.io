import * as T from 'three'
import type {Point} from './alignment.ts'
import {colors} from './avatar.ts'
import {blocks} from './pieces.ts'
import type {Solid} from './solids.ts'
import {ramp as wedgeModel,toy,wedge,type Toy} from './toys.ts'

// What players put on a rally track. Everything that moves follows the clock
// of the round, so each phone draws it alone and only the place of a piece
// goes over the network. Local -Z points along the track.
const dark=0x232b38,steel=0x9fb2c0,sun=0xffd23f
type Kind={name:string,info:string,color:number,reach:number,icon:string}
// reach is the radius of the footprint, for the room between pieces.
export const obstacles:Kind[]=[
  {name:'Wall',info:'Jump over it or go around',color:0xff5a52,reach:.18,icon:'M3 6h18v6H3zM3 12h18v6H3zM12 6v6M8 12v6m8-6v6'},
  {name:'Ramp',info:'Throws rides into the air',color:0xff9635,reach:.2,icon:'M3 19h18V7zM21 7v12M13 12v7'},
  {name:'Spinner',info:'A low bar that goes round. Jump it',color:0x3fa7ff,reach:.29,icon:'M12 12L3 8m9 4 9 4M12 10a2 2 0 1 0 .1 0M5 17a9 9 0 0 0 8 4M19 7a9 9 0 0 0-8-4'},
  {name:'Hammer',info:'Swings across the track',color:0xd59bff,reach:.28,icon:'M4 4h16M12 4l4 9M12 13l7-3 3 6-7 3z'},
  {name:'Cannon',info:'Fires along its barrel',color:0x5a6472,reach:.12,icon:'M4 17l11-9 4 5-11 7zM7 16a3 3 0 1 0 .1 0M19 6l2-2m0 6h2m-6-7V1'},
  {name:'Mine',info:'One bang a round',color:0xff4f6d,reach:.1,icon:'M12 7a6 6 0 1 0 .1 0M12 2v5m0 12v3M3 13h3m12 0h3M6 7l2 2m8 0 2-2'},
  {name:'Ice',info:'No grip at all',color:0x8fe9ff,reach:.25,icon:'M12 2v20M3.5 7l17 10M20.5 7l-17 10'},
  {name:'Mud',info:'Slows everyone down',color:0x8a5a2f,reach:.23,icon:'M3 15q3-5 6-2t5-2 7 3q0 5-9 5t-9-4zM8 8h.1M14 6h.1'},
  {name:'Booster',info:'Kicks rides forward',color:0x72f1cd,reach:.15,icon:'M6 19l6-6 6 6M6 12l6-6 6 6'},
  {name:'Bumper',info:'Bounces rides back',color:0xff8ad1,reach:.12,icon:'M12 5a7 7 0 1 0 .1 0M12 9a3 3 0 1 0 .1 0M3 5l2 2m14 0 2-2'},
  {name:'Wrecker',info:'Clears what is near it',color:0xffffff,reach:0,icon:'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13'},
  {name:'Spring',info:'Launches rides high up',color:0xa7e05c,reach:.13,icon:'M5 20h14M7 20l10-3-10-3 10-3-10-3M6 6h12'},
  {name:'Fan',info:'Blows rides off course',color:0x9fd8e8,reach:.14,icon:'M12 11a1 1 0 1 0 .1 0M12 11c-5-1-5-7-1-8 3 1 3 5 1 8m1 1c5-1 8 3 6 6-3 1-6-2-6-6m-2 1c-1 5-6 6-8 3 0-3 4-5 8-3'},
  {name:'Laser',info:'Blinks. Go while it is off',color:0xff3355,reach:.24,icon:'M4 5v14m16-14v14M4 9h16M7 15h2m3 0h2m3 0h1'}
]
export const [wall,ramp,spinner,hammer,gun,mine,ice,mud,booster,bumper,wrecker,spring,fan,laser]=obstacles.map((_,i)=>i)
export const clears=.42
const brick={w:.17,d:.035,h:.13},carriage={w:.05,d:.05,h:.1}
const arm=.27,pivot=.42,rope=.33,every=1.9,pace=.85
// How far a cannon shoots and a fan blows in an empty room.
export const range=1.5
export const spanOf=(kind:number)=>kind===gun?range:kind===fan?gust:0
// Clear space a piece needs, to each side or all around, at these heights.
export const needs=(kind:number):{r:number,round:boolean,at:number[]}|undefined=>
  kind===spinner?{r:arm+.02,round:true,at:[.056]}:kind===hammer?{r:.29,round:false,at:[.05,.4]}:kind===laser?{r:.25,round:false,at:[.06]}:undefined
// Where the moving parts are, seconds into the round.
const turn=(now:number)=>now*2.3
const swing=(now:number)=>.72*Math.sin(now*2.5)
const flight=(now:number)=>{const t=now%every;return t*pace<range?.1+t*pace:undefined}
// A laser rests for almost as long as it burns, and warns before it does.
const cycle=2.1,burning=1.1
export const lit=(now:number)=>now%cycle<burning
export const gust=.75,wide=.13
export const kindOf=(o:Toy)=>Math.min(obstacles.length-1,o.userData.variant)

function disc(color:number,r:number,opacity:number){
  // An uneven edge, the same on every phone.
  const shape=new T.Shape(),n=22
  for(let i=0;i<=n;i++){
    const a=i%n/n*2*Math.PI,d=r*(1+.09*Math.sin(a*3+1)+.06*Math.sin(a*5))
    if(i)shape.lineTo(d*Math.cos(a),d*Math.sin(a));else shape.moveTo(d*Math.cos(a),d*Math.sin(a))
  }
  const m=new T.Mesh(new T.ShapeGeometry(shape).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide}))
  m.position.y=.006
  return m
}
// parts[0] is what moves.
function model(kind:number){
  const b=blocks(),root=new T.Group(),{color}=obstacles[kind]
  let part:T.Object3D|undefined,more:T.Object3D|undefined
  if(kind===wall){
    const {w,d,h}=brick
    for(let r=0;r<3;r++)for(let i=0;i<(r%2?4:3);i++){
      const wide=2*w/3,x=r%2?-w+wide*(i?i===3?2.75:i:.25):-w+wide*(i+.5),l=r%2 && (i===0 || i===3)?wide/2:wide
      b.box((i+r)%2?color:0xe2453f,x,h*(r+.5)/3,0,l-.005,h/3-.005,2*d)
    }
    b.box(0xf4f7fa,0,h/2,0,2*w-.012,h-.012,2*d-.012)
    root.add(b.bake())
  }else if(kind===ramp)root.add(wedgeModel())
  else if(kind===spinner){
    b.tube(dark,0,.012,0,.075,.024,.065,12)
    b.tube(sun,0,.05,0,.026,.09,.02,10)
    root.add(b.bake())
    b.tube(color,0,.056,0,.034,.04,.034,10)
    for(const s of [-1,1])for(let i=0;i<4;i++)b.box(i%2?0xf4f7fa:color,s*(.05+.06*i),.056,0,.06,.026,.026)
    for(const s of [-1,1])b.box(0xff5a52,s*(arm-.004),.056,0,.022,.036,.036)
    part=b.bake()
  }else if(kind===hammer){
    for(const s of [-1,1]){
      b.box(dark,s*.265,.01,0,.05,.02,.12)
      b.box(steel,s*.265,pivot/2,0,.02,pivot,.02)
    }
    b.box(sun,0,pivot,0,.56,.026,.026)
    root.add(b.bake())
    b.box(steel,0,-rope/2,0,.014,rope,.014)
    b.box(color,0,-rope,0,.1,.085,.085)
    for(const s of [-1,1])b.box(0xf4f7fa,s*.055,-rope,0,.02,.1,.1)
    part=b.bake()
    part.position.y=pivot
  }else if(kind===gun){
    for(const s of [-1,1])b.tube(0x7a5230,s*.052,.038,.01,.038,.016,.038,10)
    b.box(0x7a5230,0,.045,.012,.08,.03,.09)
    b.tube(dark,0,.075,-.03,.036,.13,.028,10,-Math.PI/2)
    b.tube(sun,0,.075,-.09,.034,.014,.034,10,-Math.PI/2)
    root.add(b.bake())
    part=new T.Mesh(new T.IcosahedronGeometry(.032,1),new T.MeshLambertMaterial({color:0x2c3440,emissive:0x5a1408}))
    part.position.y=.075
  }else if(kind===mine){
    b.tube(dark,0,.012,0,.075,.024,.06,12)
    for(let i=0;i<6;i++){const a=i*Math.PI/3;b.box(sun,.062*Math.sin(a),.02,.062*Math.cos(a),.016,.014,.016)}
    root.add(b.bake())
    part=new T.Mesh(new T.SphereGeometry(.022,10,6),new T.MeshBasicMaterial({color}))
    part.position.y=.028
  }else if(kind===ice){
    root.add(disc(color,.25,.62),disc(0xffffff,.15,.4))
    root.children[1].position.y=.008
  }else if(kind===mud){
    root.add(disc(0x5b3a1e,.23,.92),disc(color,.14,.8))
    root.children[1].position.y=.008
  }else if(kind===booster){
    b.box(dark,0,.004,0,.22,.008,.24)
    root.add(b.bake())
    part=new T.Group()
    for(let i=0;i<3;i++){
      const v=new T.Shape([[-.07,0],[0,-.05],[.07,0],[.07,.025],[0,-.022],[-.07,.025]].map(([x,y])=>new T.Vector2(x,-y)))
      const arrow=new T.Mesh(new T.ShapeGeometry(v).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color,transparent:true,side:T.DoubleSide}))
      arrow.position.set(0,.011,.06-.065*i)
      part.add(arrow)
    }
  }else if(kind===bumper){
    b.tube(dark,0,.01,0,.105,.02,.095,16)
    b.tube(0xffffff,0,.05,0,.06,.06,.06,14)
    root.add(b.bake())
    b.tube(color,0,.055,0,.082,.026,.082,16)
    b.tube(sun,0,.088,0,.05,.016,.03,12)
    part=b.bake()
  }else if(kind===spring){
    b.box(dark,0,.006,0,.2,.012,.2)
    root.add(b.bake())
    part=new T.Group()
    for(let i=0;i<4;i++){
      const coil=new T.Mesh(new T.TorusGeometry(.045,.007,5,18).rotateX(Math.PI/2-.12),new T.MeshLambertMaterial({color:steel}))
      coil.position.y=.02+.014*i
      part.add(coil)
    }
    b.box(color,0,.076,0,.17,.014,.17)
    b.box(0xf4f7fa,0,.084,0,.1,.004,.1)
    part.add(b.bake())
  }else if(kind===fan){
    b.box(dark,0,.01,.03,.13,.02,.1)
    b.box(steel,0,.07,.045,.02,.12,.02)
    root.add(b.bake())
    const cage=new T.Mesh(new T.TorusGeometry(.085,.007,6,24),new T.MeshLambertMaterial({color}))
    cage.position.set(0,.12,.02)
    root.add(cage)
    // The strip where it blows.
    const wind=new T.Mesh(new T.PlaneGeometry(2*wide,gust).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color,transparent:true,opacity:.22,depthWrite:false,side:T.DoubleSide}))
    wind.position.set(0,.006,-gust/2)
    root.add(wind)
    more=wind
    part=new T.Group()
    for(let i=0;i<3;i++){
      const blade=new T.Mesh(new T.BoxGeometry(.034,.076,.006).translate(0,.04,0).rotateZ(i*2.1),new T.MeshLambertMaterial({color:0xf4f7fa}))
      part.add(blade)
    }
    part.position.set(0,.12,.02)
  }else if(kind===laser){
    for(const s of [-1,1]){
      b.box(dark,s*.22,.012,0,.06,.024,.07)
      b.box(steel,s*.22,.07,0,.03,.12,.03)
      b.box(color,s*.202,.06,0,.008,.03,.02)
      b.tube(sun,s*.22,.138,0,.014,.018,.01,8)
    }
    root.add(b.bake())
    part=new T.Mesh(new T.BoxGeometry(.4,.012,.012),new T.MeshBasicMaterial({color:0xff6680,transparent:true}))
    part.position.y=.06
  }else{
    b.tube(dark,0,.05,0,.045,.09,.045,12)
    b.tube(0xff5a52,0,.05,0,.047,.03,.047,12)
    root.add(b.bake())
  }
  if(part)root.add(part)
  return toy(root,undefined,part?more?[part,more]:[part]:[])
}
// Clones share geometry, but each piece needs its own moving part.
const models=new Map<number,Toy>()
export function obstacle(kind:number):Toy{
  let base=models.get(kind)
  if(!base)models.set(kind,base=model(kind))
  const o=base.clone(true)
  return toy(o,undefined,base.userData.parts!.map(p=>o.children[base.children.indexOf(p)]))
}
// A place in the pool. It dresses as whatever is put there.
const bands=colors.map(color=>new T.MeshBasicMaterial({color,transparent:true,opacity:.85,side:T.DoubleSide}))
const band=new T.RingGeometry(.9,1,28).rotateX(-Math.PI/2)
export class Slot {
  o=toy(new T.Group())
  // Who put it there.
  owner=0
  private worn=-1
  private body?:Toy
  private ring=new T.Mesh(band,bands[0])
  constructor(){this.ring.position.y=.004;this.o.add(this.ring)}
  faces=[0,1,2,3]
  dress(){
    const v=this.o.userData.variant
    this.ring.material=bands[this.faces[this.owner]]
    if(v===this.worn)return this.body!
    if(this.body)this.o.remove(this.body)
    this.worn=v
    this.body=obstacle(kindOf(this.o))
    this.o.add(this.body)
    this.ring.scale.setScalar(obstacles[kindOf(this.o)].reach+.03)
    return this.body
  }
}
export function animate(kind:number,body:Toy,now:number,spent=false,reach=spanOf(kind)){
  const part=body.userData.parts?.[0]
  if(!part)return
  if(kind===spinner)part.rotation.y=turn(now)
  else if(kind===hammer)part.rotation.z=swing(now)
  else if(kind===gun){
    const d=flight(now)
    // Something real stopped it.
    part.visible=d!==undefined && d<reach
    if(d!==undefined)part.position.z=-d
  }else if(kind===mine){
    body.visible=!spent
    part.scale.setScalar(1+.35*Math.max(0,Math.sin(now*7)))
  }else if(kind===booster)part.children.forEach((c,i)=>{((c as T.Mesh).material as T.MeshBasicMaterial).opacity=.35+.65*Math.max(0,Math.sin(now*8-i*1.1))})
  else if(kind===spring)part.scale.y=1+.12*Math.sin(now*4)
  else if(kind===fan){
    part.rotation.z=now*17
    const wind=body.userData.parts![1]
    wind.scale.z=Math.max(.01,reach/gust)
    wind.position.z=-reach/2
  }
  else if(kind===laser){
    const on=lit(now),{material}=part as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>
    // A thin flicker says that it is about to burn.
    const soon=now%cycle>cycle-.4
    part.visible=on || soon && Math.sin(now*60)>0
    part.scale.set(1,on?1+.3*Math.sin(now*40):.3,on?1:.3)
    material.opacity=on?.95:.5
  }
  else if(kind===bumper)part.scale.setScalar(1+.05*Math.sin(now*5))
}
export function solidOf(o:Toy):Solid|undefined{
  const kind=kindOf(o),{x,y,z}=o.position,at={x,y,z,yaw:o.rotation.y}
  return kind===wall?{...at,...brick}:kind===ramp?{...at,...wedge,slope:true}:kind===gun?{...at,...carriage}:undefined
}
// The place of a ride seen from a piece.
export function seen(o:T.Object3D,p:Point){
  const c=Math.cos(o.rotation.y),s=Math.sin(o.rotation.y),dx=p.x-o.position.x,dz=p.z-o.position.z
  return {u:c*dx-s*dz,h:p.y-o.position.y,v:s*dx+c*dz}
}
// Does it knock this ride over right now? body is the ride's radius.
export function strikes(o:Toy,p:Point,now:number,body=.07,reach=range){
  const {u,h,v}=seen(o,p),kind=kindOf(o)
  if(h<-.1 || h>.6)return false
  if(kind===spinner){
    if(h>.075)return false
    // The bar runs along local X, turned by the same angle as the model.
    const a=turn(now),along=u*Math.cos(a)-v*Math.sin(a),off=u*Math.sin(a)+v*Math.cos(a)
    return Math.abs(along)<arm+body*.5 && Math.abs(off)<body+.012
  }
  if(kind===hammer){
    const a=swing(now),x=rope*Math.sin(a),y=pivot-rope*Math.cos(a)
    return Math.hypot(u-x,v)<body+.05 && y-.05<h+.17 && y+.05>h
  }
  if(kind===gun){
    const d=flight(now)
    return d!==undefined && d>.13 && d<reach && Math.hypot(u,v+d)<body+.03 && h<.1
  }
  if(kind===laser)return lit(now) && h<.066 && Math.abs(u)<.2 && Math.abs(v)<body+.01
  return kind===mine && h<.06 && Math.hypot(u,v)<body+.06
}
