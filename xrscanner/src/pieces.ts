import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Small, high-contrast toys. Bake static details so clones share a single
// geometry and material per moving part, even in a full wave.
// One material for all of them saves shader switches, and matte paint needs
// no costly specular term.
const paint=new T.MeshLambertMaterial({vertexColors:true})
export function blocks(){
  const parts:T.BufferGeometry[]=[]
  return {
    box(color:number,x:number,y:number,z:number,w:number,h:number,d:number,tilt=0){
      const shape=new T.BoxGeometry(w,h,d).rotateX(tilt).translate(x,y,z)
      const rgb=new T.Color(color),colors=new Float32Array(shape.attributes.position.count*3)
      for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i)
      shape.setAttribute('color',new T.BufferAttribute(colors,3))
      parts.push(shape)
    },
    // A round part along Y, tapered from r to top.
    tube(color:number,x:number,y:number,z:number,r:number,h:number,top=r,sides=8,tilt=0){
      const shape=new T.CylinderGeometry(top,r,h,sides).rotateX(tilt).translate(x,y,z)
      const rgb=new T.Color(color),colors=new Float32Array(shape.attributes.position.count*3)
      for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i)
      shape.setAttribute('color',new T.BufferAttribute(colors,3))
      parts.push(shape)
    },
    bake(material:T.Material=paint){
      return new T.Mesh(mergeGeometries(parts.splice(0)),material)
    }
  }
}

export function zombie(){
  const {box,bake}=blocks()
  const green=0x9ada55,dark=0x242036,coat=0x883774
  // Local +Z faces the player. A torn jacket, square skull and reaching arms.
  box(coat,0,.112,0,.096,.083,.061)
  box(dark,0,.08,0,.098,.017,.063)
  box(green,0,.174,.017,.107,.081,.088)
  box(0x365335,0,.212,.009,.111,.017,.086)
  box(0x365335,-.042,.2,.05,.024,.021,.023)
  box(dark,0,.151,.062,.051,.016,.005)
  box(0xfff7ce,.013,.155,.066,.012,.008,.003)
  for(const s of [-1,1]){
    box(dark,s*.026,.18,.062,.036,.027,.006)
    box(0xff5533,s*.026,.18,.066,.018,.014,.006)
    box(coat,s*.059,.14,.012,.029,.035,.067,-.15)
    box(green,s*.059,.15,.067,.024,.025,.069,-.15)
  }
  const body=bake()
  box(0x35405d,0,-.031,0,.037,.064,.043)
  box(dark,0,-.065,.01,.042,.024,.061)
  const leg=bake()
  for(const s of [-1,1]){
    const limb=leg.clone()
    limb.position.set(s*.025,.077,0)
    body.add(limb)
  }
  return body
}

// Open cockpit, exposed wheels and a striped ram. Local +Z is the nose.
// 0 is the usual one, then a racer, a truck and the boss.
export function zombieCar(kind=0){
  const {box,bake}=blocks()
  const body=[0xa42963,0xffb347,0x6b7f95,0xd22f2f][kind],trim=0x251d31,steel=0xa5adbc
  box(trim,0,.072,0,.18,.048,.29)
  box(body,0,.106,.007,.176,.045,.244)
  box(body,0,.135,.078,.147,.024,.094)
  box(steel,0,.075,.153,.245,.042,.024)
  box(trim,0,.106,.135,.083,.027,.014)
  for(let i=-3;i<=3;i++)box(trim,i*.033,.075,.166,.014,.042,.003)
  for(const s of [-1,1]){
    box(0xffcc48,.061*s,.111,.134,.03,.021,.012)
    box(0xff4a27,.057*s,.103,-.119,.042,.023,.014)
    box(steel,.073*s,.157,-.08,.014,.077,.014)
    box(trim,.06*s,.135,.008,.013,.013,.092)
  }
  box(trim,0,.196,-.08,.168,.013,.018)
  if(kind===2)for(let i=0;i<3;i++)box(i%2?0x8a5a2b:0x9c6b38,0,.135+i*.024,-.085,.15,.022,.09)
  if(kind===3){
    for(const x of [-.09,-.045,0,.045,.09])box(0xfff4d0,x,.085,.19,.014,.014,.05)
    for(const s of [-1,1]){box(0xffcc48,.095*s,.13,-.02,.012,.05,.16);box(steel,.05*s,.2,-.12,.02,.1,.02)}
  }
  const chassis=bake()
  const driver=zombie()
  driver.position.set(0,.026,-.036)
  chassis.add(driver)
  // Both wheels on an axle share one mesh.
  const tire=new T.CylinderGeometry(.056,.056,.05,12).rotateZ(Math.PI/2)
  const rubber=new T.MeshStandardMaterial({color:0x24222d,flatShading:true})
  const wheel=new T.Mesh(mergeGeometries([tire.clone().translate(-.109,0,0),tire.translate(.109,0,0)]),rubber)
  for(const s of [-1,1])box(steel,.136*s,0,0,.005,.017,.061)
  wheel.add(bake())
  for(const z of [-.094,.094]){
    const axle=wheel.clone()
    axle.position.set(0,.056,z)
    chassis.add(axle)
  }
  return chassis
}

// Guns with a kind launch something that flies (arsenal.ts). The others hit
// at once along a line.
export type Kind='rocket'|'ball'|'glob'|'shell'|'grenade'|'hole'
export const guns:{name:string,color:number,ammo:number,range:number,angle:number,cooldown:number,kind?:Kind,
  // What a hit takes in Zombie survival. Without a value it is 1.
  power?:number}[]=[
  {name:'Pistol',color:0xffae22,ammo:8,range:2.6,angle:.16,cooldown:.24},
  {name:'Shotgun',color:0xff6242,ammo:4,range:1.55,angle:.4,cooldown:.55,power:1.5},
  {name:'Railgun',color:0x55dbff,ammo:6,range:3.8,angle:.09,cooldown:.4,power:3},
  {name:'Flamethrower',color:0xff7629,ammo:32,range:1.05,angle:.52,cooldown:.14},
  {name:'Repeater',color:0xa7fb55,ammo:20,range:2.9,angle:.14,cooldown:.17},
  {name:'Knife',color:0xf7fbff,ammo:1,range:.36,angle:1.05,cooldown:.36},
  {name:'Rocket',color:0xff4f6d,ammo:5,range:3.2,angle:.12,cooldown:1.05,kind:'rocket'},
  {name:'Bouncer',color:0xd77bff,ammo:12,range:2.4,angle:.2,cooldown:.42,kind:'ball'},
  {name:'Brick gun',color:0x4fd1ff,ammo:12,range:1.7,angle:.3,cooldown:.5,kind:'glob'},
  {name:'Cannon',color:0xffc46b,ammo:1,range:3,angle:.2,cooldown:1.5,kind:'shell'},
  {name:'Minigun',color:0xffd23f,ammo:70,range:2.5,angle:.15,cooldown:.09,power:.6},
  {name:'Launcher',color:0x7ddc5a,ammo:9,range:2.3,angle:.2,cooldown:.7,kind:'grenade'},
  {name:'Frost ray',color:0x9fe8ff,ammo:34,range:1.8,angle:.3,cooldown:.18,power:.35},
  {name:'Lightning',color:0xb9a4ff,ammo:14,range:2.3,angle:.26,cooldown:.5,power:1.6},
  {name:'Black hole',color:0x9b5cff,ammo:4,range:2.4,angle:.2,cooldown:1.4,kind:'hole'}
]
export const cannon=9
// Crates in Zombie survival, and what everyone carries in Deathmatch and
// Capture the flag.
export const crates=[0,1,2,3,4,6,7,10,11,12,13,14]
// What a gun box holds in the games where everyone brings their own.
export const specials=[2,3,4,10,11,13,14]
export const loadout=[0,1,6,7,8]
export const ladder=[0,4,1,3,2,5]

// Held in the robot's right hand, local forward -Z.
export function weapon(index:number){
  const {box,bake}=blocks()
  const color=guns[index].color,steel=0x283444
  if(index===5){
    box(steel,0,0,0,.022,.023,.06)
    box(0xe4ab45,0,0,-.031,.055,.012,.008)
    box(color,0,0,-.084,.022,.006,.1)
    box(color,0,0,-.142,.011,.006,.017)
    return bake()
  }
  box(steel,0,-.013,0,.021,.045,.022)
  box(color,0,.008,-.019,.034,.031,.069)
  if(index===1){
    for(const s of [-1,1])box(steel,s*.013,.008,-.077,.023,.025,.073)
    box(color,0,-.008,-.067,.044,.014,.032)
  }else if(index===2){
    box(steel,0,.008,-.088,.025,.022,.113)
    for(const s of [-1,1])box(color,.014*s,.01,-.081,.007,.012,.09)
    box(steel,0,.031,-.018,.017,.016,.045)
  }else if(index===3){
    box(color,0,.024,-.032,.047,.05,.062)
    box(steel,0,.008,-.085,.024,.024,.076)
    box(0xffcb35,0,.008,-.127,.04,.04,.015)
  }else if(index===4){
    box(steel,0,.011,-.069,.026,.023,.067)
    box(color,0,-.014,-.044,.02,.046,.026)
  }else if(index===6){
    box(steel,0,.018,-.05,.045,.045,.13)
    box(color,0,.018,-.12,.034,.034,.03)
    box(0xffffff,0,.018,-.14,.016,.016,.016)
  }else if(index===7){
    box(steel,0,.008,-.066,.03,.03,.05)
    box(color,0,.012,-.1,.05,.05,.024)
    box(color,0,.045,-.02,.036,.036,.036)
  }else if(index===8){
    box(steel,0,.008,-.066,.04,.03,.05)
    box(0xffd23f,0,.034,-.03,.044,.02,.044)
    box(0xff5a52,0,.056,-.03,.044,.02,.044)
    box(color,0,.01,-.1,.054,.042,.02)
  }else if(index===10){
    for(let i=0;i<4;i++)box(steel,(i%2?.011:-.011),.008+(i<2?.011:-.011),-.09,.012,.012,.1)
    box(color,0,.008,-.075,.044,.044,.014)
    box(0x8a5a2b,-.035,-.004,-.02,.03,.04,.04)
  }else if(index===11){
    box(steel,0,.012,-.08,.04,.04,.09)
    box(color,0,-.004,-.05,.056,.05,.044)
    box(0x1d2a18,0,.012,-.126,.028,.028,.006)
  }else if(index===12){
    box(0xffffff,0,.03,-.03,.04,.026,.05)
    box(steel,0,.008,-.08,.022,.022,.08)
    for(const s of [-1,1])box(color,s*.02,.008,-.115,.01,.04,.012)
  }else if(index===13){
    box(steel,0,.008,-.075,.018,.018,.08)
    for(const z of [-.06,-.08,-.1])box(color,0,.008,z,.042,.042,.007)
    box(0xffffff,0,.008,-.125,.02,.02,.02)
  }else if(index===14){
    box(steel,0,.01,-.06,.046,.05,.06)
    for(const s of [-1,1]){box(color,s*.026,.01,-.105,.01,.05,.05);box(color,0,.01+s*.026,-.105,.05,.01,.05)}
    box(0x12081f,0,.01,-.1,.03,.03,.03)
  }else box(steel,0,.008,-.056,.023,.02,.023)
  return bake()
}

export function crate(medical:boolean,paint=medical?0x00b890:0xffae22){
  const {box,bake}=blocks()
  const trim=0x172333,mark=medical?0xffffff:trim
  box(trim,0,.047,0,.136,.094,.113)
  box(paint,0,.048,0,.122,.069,.118)
  box(paint,0,.096,0,.141,.014,.12)
  // Matching symbols on the lid and front, readable from above.
  for(const x of medical?[0]:[-.026,0,.026]){
    box(mark,x,.105,0,.014,.005,.056)
    box(mark,x,.049,.06,.014,.045,.005)
  }
  if(medical){
    box(mark,0,.105,0,.056,.005,.014)
    box(mark,0,.049,.06,.048,.014,.005)
  }
  return bake()
}

export function checkpoint(){
  const root=new T.Group()
  const gold=new T.MeshBasicMaterial({color:0xffbf22})
  const rim=new T.Mesh(new T.TorusGeometry(.193,.012,6,36),gold)
  rim.rotation.x=Math.PI/2
  rim.position.y=.018
  const halo=rim.clone()
  halo.scale.setScalar(.78)
  halo.material=new T.MeshBasicMaterial({color:0xfff7ce})
  const beacon=new T.Mesh(new T.ConeGeometry(.062,.09,6),gold)
  beacon.rotation.z=Math.PI
  root.add(rim,halo,beacon)
  return root
}

export function flag(color=0xff3262){
  const {box,bake}=blocks()
  box(0xe4f8ff,0,.2,0,.015,.4,.015)
  box(color,.092,.335,0,.18,.115,.015)
  box(0xffffff,.048,.335,0,.018,.115,.018)
  box(0xffffff,0,.012,0,.1,.024,.1)
  return bake()
}
export function goal(color:number){
  const {box,bake}=blocks()
  for(const z of [-.32,.32]){
    box(color,0,.185,z,.026,.37,.026)
    box(color,-.13,.185,z,.015,.37,.015)
    box(color,-.065,.36,z,.14,.02,.02)
  }
  box(color,0,.36,0,.026,.026,.66)
  box(color,0,.009,0,.03,.015,.64)
  for(let i=-5;i<=5;i++)box(0xbde6f0,-.13,.17,i*.055,.004,.34,.004)
  for(let i=1;i<=6;i++)box(0xbde6f0,-.13,i*.05,0,.004,.004,.64)
  return bake()
}

export function equipment(barrel:boolean){
  const {box,bake}=blocks()
  const h=barrel?.18:.034
  box(0x263345,0,h/2,0,.12,h,.12)
  box(barrel?0xe9342f:0x1deaae,0,h*.53,0,.124,h*.65,.124)
  box(0xffcb39,0,h+.006,0,.066,.012,.066)
  for(const z of [-.063,.063])box(0xffcb39,0,h*.5,z,.085,.018,.006)
  return bake()
}

export function tracer(){
  const beam=new T.Mesh(new T.BoxGeometry(.012,.012,1),new T.MeshBasicMaterial({color:0xffed86}))
  beam.visible=false
  return beam
}

export function sparks(){
  const rays=[]
  for(let i=0;i<12;i++){
    const length=i%2?.055:.085
    rays.push(new T.BoxGeometry(.012,.012,length).translate(0,0,.09)
      .rotateX(-.2-(i%3)*.35).rotateY(i*Math.PI/6))
  }
  return new T.Mesh(mergeGeometries(rays),new T.MeshBasicMaterial({color:0xffcb45}))
}
