import * as T from 'three'
import {blocks} from './pieces.ts'
import {angle} from './alignment.ts'

// Pieces that need more than a position and a heading on the wire put a
// small number (level, health, state) in the same word as the heading. A
// piece with a head turns only that and keeps its base in line.
export type Toy=T.Object3D & {userData:{variant:number,head?:T.Object3D,parts?:T.Object3D[]}}
export function toy(o:T.Object3D,head?:T.Object3D,parts?:T.Object3D[]):Toy{
  o.userData={variant:0,head,parts}
  return o as Toy
}
const turning=(o:Toy)=>o.userData.head??o
export function pack(o:Toy){return Math.round((angle(turning(o).rotation.y)+Math.PI)*100)+700*o.userData.variant}
export function unpack(o:Toy,word:number){
  o.userData.variant=Math.floor(Math.max(0,word)/700)
  turning(o).rotation.y=(Math.max(0,word)%700)/100-Math.PI
}

const glow=(color:number,opacity=1)=>new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,side:T.DoubleSide,depthWrite:opacity===1})
const dark=0x232b38,steel=0x9fb2c0
export const brickColors=[0xff5a52,0xffd23f,0x37c978,0x3fa7ff,0xff9635]
const studs=(b:ReturnType<typeof blocks>,color:number,y:number,n:number,pitch=.06)=>{
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)b.tube(color,(i-(n-1)/2)*pitch,y+.006,(j-(n-1)/2)*pitch,.018,.012,.018,8)
}

// Deathmatch, free roam ------------------------------------------------
export const slab={w:.12,d:.12,h:.05}
export function island(i:number):Toy{
  const b=blocks(),color=brickColors[i%brickColors.length]
  b.box(color,0,.025,0,.24,.05,.24)
  b.box(dark,0,.002,0,.225,.004,.225)
  studs(b,color,.05,4)
  const root=new T.Group(),body=b.bake()
  // Bolts mark a slab that was hit twice and stays.
  for(const x of [-1,1])for(const z of [-1,1])b.box(0xf6fbff,x*.1,.034,z*.1,.05,.022,.05)
  const bolts=b.bake()
  root.add(body,bolts)
  return toy(root,undefined,[body,bolts])
}
// Wider than any ride by half, so that it takes a sloppy approach.
export const wedge={w:.19,d:.27,h:.16}
export function ramp(color=0xff9635,wedge={w:.19,d:.27,h:.16}){
  const b=blocks(),n=6
  // Steps under a smooth deck.
  for(let i=0;i<n;i++){
    const h=wedge.h*(i+.5)/n
    b.box(i%2?0xffd23f:color,0,h/2,wedge.d-(i+.5)*2*wedge.d/n,2*wedge.w-.01,h,2*wedge.d/n)
  }
  const tilt=Math.atan(wedge.h/(2*wedge.d)),length=2*Math.hypot(wedge.d,wedge.h/2)
  b.box(dark,0,wedge.h/2-.003,0,2*wedge.w,.008,length,tilt)
  for(let i=-1;i<=1;i++)for(const s of [-1,1])b.box(0xfff4d0,s*.05,wedge.h/2+.003+.12*i*Math.sin(tilt),-.12*i*Math.cos(tilt),.105,.006,.026,tilt)
  const root=new T.Group()
  root.add(b.bake())
  return root
}
export const post={w:.095,d:.095,h:.15}
export function turret(color:number):Toy{
  const b=blocks()
  b.box(dark,0,.02,0,.19,.04,.19)
  b.box(0xffd23f,0,.06,0,.13,.04,.13)
  b.box(color,0,.1,0,.13,.04,.13)
  // Phones look down on it: the owner's color goes on top, in a dark frame.
  b.box(dark,0,.134,0,.19,.02,.19)
  b.box(color,0,.146,0,.16,.008,.16)
  b.tube(steel,0,.1505,0,.05,.05,.003,16)
  const root=new T.Group()
  root.add(b.bake())
  // The gun hangs in front, so there is room on top for a rider.
  const head=new T.Group()
  b.box(steel,0,.1,-.118,.13,.054,.05)
  b.box(color,0,.13,-.122,.03,.012,.03)
  for(const s of [-1,1]){
    b.box(dark,s*.036,.102,-.18,.024,.024,.11)
    b.box(steel,s*.036,.102,-.16,.034,.034,.03)
    b.box(dark,s*.036,.102,-.236,.036,.036,.02)
  }
  head.add(b.bake())
  root.add(head)
  return toy(root,head)
}
// Another color for the parts of a baked piece that have one.
export function repaint(root:T.Object3D,from:number,to:number){
  const a=new T.Color(from).toArray(),b=new T.Color(to),same=(x:number,y:number)=>Math.abs(x-y)<1e-4
  root.traverse(o=>{
    const c=(o as T.Mesh).geometry?.getAttribute('color') as T.BufferAttribute|undefined
    if(!c)return
    for(let i=0;i<c.count;i++)if(same(c.getX(i),a[0]) && same(c.getY(i),a[1]) && same(c.getZ(i),a[2]))c.setXYZ(i,b.r,b.g,b.b)
    c.needsUpdate=true
  })
}
export function rocket(){
  const b=blocks()
  b.box(0xf4f7fa,0,0,0,.026,.026,.07)
  b.box(0xff4f6d,0,0,-.043,.018,.018,.02)
  for(const s of [-1,1]){b.box(0xff4f6d,s*.02,0,.026,.018,.006,.02);b.box(0xff4f6d,0,s*.02,.026,.006,.018,.02)}
  b.box(0xffc83d,0,0,.046,.016,.016,.022)
  return b.bake()
}
export function shell(){
  const b=blocks()
  b.tube(0xffc46b,0,0,0,.013,.03,.013,8,Math.PI/2)
  b.tube(0xfff4d0,0,0,-.022,.013,.016,.003,8,-Math.PI/2)
  return b.bake()
}
export function ball(){return new T.Mesh(new T.IcosahedronGeometry(.03,1),new T.MeshLambertMaterial({color:0xd77bff,emissive:0x5a1f80}))}
// Pulls everything in for a moment. The rings turn against each other.
export function hole(){
  const root=new T.Group()
  root.add(new T.Mesh(new T.IcosahedronGeometry(.05,2),new T.MeshBasicMaterial({color:0x0b0416})))
  for(const [r,c] of [[.085,0x9b5cff],[.125,0xd9b8ff]]){
    const ring=new T.Mesh(new T.TorusGeometry(r,.006,6,32),new T.MeshBasicMaterial({color:c}))
    ring.rotation.x=1.1
    root.add(ring)
  }
  const swirl=new T.Mesh(new T.RingGeometry(.14,.6,36,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x7a3fe0,transparent:true,opacity:.22,side:T.DoubleSide,depthWrite:false}))
  swirl.position.y=-.09
  root.add(swirl)
  return root
}
export function pellet(){
  const o=new T.Mesh(new T.CylinderGeometry(.02,.02,.05,8).rotateX(Math.PI/2),new T.MeshLambertMaterial({color:0x5fae43,emissive:0x1d4a10}))
  o.add(new T.Mesh(new T.CylinderGeometry(.0215,.0215,.012,8).rotateX(Math.PI/2),new T.MeshBasicMaterial({color:0xffe14d})))
  return o
}
export function glob(){
  const b=blocks()
  b.box(0x4fd1ff,0,0,0,.05,.03,.05)
  studs(b,0x4fd1ff,.015,2,.026)
  return b.bake()
}
export function bolt(){
  const o=new T.Mesh(new T.BoxGeometry(.012,.012,.05),glow(0xfff08a))
  return o
}

// Stunt show -----------------------------------------------------------
export const hoopHeight=.66,hoopRadius=.22
export function hoop(){
  const root=new T.Group(),b=blocks()
  const ring=new T.Mesh(new T.TorusGeometry(hoopRadius,.014,6,32),glow(0xff7a2f))
  const inner=new T.Mesh(new T.TorusGeometry(hoopRadius-.016,.005,5,32),glow(0xfff0a8))
  ring.position.y=inner.position.y=hoopHeight
  for(const s of [-1,1]){
    b.box(steel,s*(hoopRadius+.02),hoopHeight/2,0,.014,hoopHeight,.014)
    b.box(dark,s*(hoopRadius+.02),.01,0,.06,.02,.09)
  }
  root.add(ring,inner,b.bake())
  return root
}

// Tower defence --------------------------------------------------------
export function crystal():Toy{
  const root=new T.Group(),b=blocks()
  b.tube(dark,0,.015,0,.13,.03,.12,8)
  b.tube(0xffd23f,0,.04,0,.095,.02,.085,8)
  for(let i=0;i<4;i++){const a=Math.PI/4+i*Math.PI/2;b.box(steel,.085*Math.sin(a),.07,.085*Math.cos(a),.02,.08,.02)}
  const gem=new T.Mesh(new T.OctahedronGeometry(.075).scale(.8,1.35,.8),
    new T.MeshLambertMaterial({color:0x62f5dc,emissive:0x1c9f94,flatShading:true}))
  gem.position.y=.17
  root.add(b.bake(),gem)
  return toy(root,undefined,[gem])
}
export function portal(){
  const root=new T.Group()
  const ring=new T.Mesh(new T.TorusGeometry(.15,.018,6,8),glow(0xff4fa3)),swirl=new T.Mesh(new T.CircleGeometry(.14,24),glow(0x5b1690,.75))
  const arms=new T.Mesh(new T.RingGeometry(.05,.12,3,1),glow(0xff8bd0,.6))
  ring.position.y=swirl.position.y=arms.position.y=.17
  arms.position.z=.004
  root.add(ring,swirl,arms)
  return root
}
export const towerKinds=[
  {name:'Blaster',cost:20,color:0x3fa7ff,range:.95,every:.55,damage:1,info:'Fast single shots'},
  {name:'Mortar',cost:35,color:0xff9635,range:1.35,every:2.1,damage:2.6,info:'Lobs over furniture'},
  {name:'Frost',cost:30,color:0x8fe9ff,range:.6,every:.5,damage:.15,info:'Slows everything near it'}
]
export const plinth={w:.07,d:.07,h:.12}
export function tower(kind:number):Toy{
  const b=blocks(),{color}=towerKinds[kind]
  b.box(dark,0,.015,0,.14,.03,.14)
  b.box(color,0,.05,0,.11,.04,.11)
  b.box(0xf4f7fa,0,.09,0,.09,.04,.09)
  const root=new T.Group()
  root.add(b.bake())
  const rings=[1,2].map(n=>{
    b.box(0xffd23f,0,.028+.04*n,0,.122,.011,.122)
    const o=b.bake()
    root.add(o)
    return o
  })
  const head=new T.Group()
  if(kind===0){
    b.box(color,0,.135,.005,.075,.05,.075)
    b.box(dark,0,.137,-.06,.024,.024,.07)
    b.box(0xfff08a,0,.137,-.098,.03,.03,.01)
    b.box(dark,0,.142,-.034,.05,.014,.005)
  }else if(kind===1){
    b.tube(dark,0,.15,-.012,.036,.09,.042,8,-.6)
    b.tube(color,0,.183,-.035,.046,.018,.046,8,-.6)
    b.box(color,0,.122,.02,.07,.03,.06)
  }else{
    b.tube(0xffffff,0,.13,0,.03,.04,.02,6)
    for(let i=0;i<3;i++){const a=i*2.1;b.tube(color,.026*Math.sin(a),.16,.026*Math.cos(a),.013,.07,.002,5)}
    b.tube(color,0,.175,0,.02,.11,.002,5)
  }
  head.add(b.bake())
  root.add(head)
  return toy(root,head,rings)
}
// One brick bug per role. Their size and gait tell them apart at a glance.
export const creepKinds=[
  {name:'Grunt',hp:4,speed:.2,color:0x9ada55,size:1,bounty:4,hurts:1},
  {name:'Runner',hp:2.5,speed:.36,color:0xffd23f,size:.78,bounty:4,hurts:1},
  {name:'Brute',hp:20,speed:.13,color:0xc45bd6,size:1.65,bounty:15,hurts:4},
  {name:'Flyer',hp:3,speed:.24,color:0xff6d8a,size:.95,bounty:5,hurts:1}
]
export function creep(kind:number):Toy{
  const b=blocks(),{color,size}=creepKinds[kind],flies=kind===3
  // Local +Z is the front.
  b.box(color,0,.062,-.004,.082,.044,.1)
  b.box(dark,0,.042,-.004,.086,.012,.104)
  b.box(color,0,.084,.04,.07,.05,.05)
  for(const s of [-1,1]){
    b.box(0xffffff,s*.018,.092,.067,.022,.022,.006)
    b.box(0x16131f,s*.016,.09,.071,.01,.012,.004)
    if(kind!==3)b.tube(0xfff4d0,s*.026,.118,.04,.009,.034,.001,5,-.25)
  }
  if(kind===2)for(let i=-1;i<=1;i++)b.tube(0xfff4d0,0,.098,-.02+i*.026,.014,.036,.001,5)
  else for(const x of [-.02,.02])for(const z of [-.034,-.004])b.tube(color,x,.089,z,.011,.01,.011,7)
  const root=new T.Group(),body=b.bake(),parts:T.Object3D[]=[]
  body.position.y=flies?.12:0
  root.add(body)
  if(flies){
    for(const s of [-1,1]){
      const wing=new T.Mesh(new T.PlaneGeometry(.09,.06).rotateX(-Math.PI/2).translate(s*.045,0,0),glow(0xd8f6ff,.6))
      wing.position.set(s*.036,.085,-.012)
      body.add(wing)
      parts.push(wing)
    }
  }else for(const s of [-1,1]){
    for(const z of [-.034,.026])b.box(dark,s*.032,.02,z*s,.022,.04,.024)
    const feet=b.bake()
    root.add(feet)
    parts.push(feet)
  }
  root.scale.setScalar(size)
  return toy(root,undefined,parts)
}
export function goldBrick(){
  const b=blocks()
  b.box(0xffc21f,0,.03,0,.07,.034,.07)
  studs(b,0xffdc6b,.047,2,.034)
  return b.bake()
}
