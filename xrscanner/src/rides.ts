import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {axle,rides,type Ride} from './chassis.ts'
import {guns,weapon} from './pieces.ts'

// Toy dimensions in XR meters. Local forward is -Z.
export function makeRide(kind:Ride){
  const {track,tire:radius}=rides[kind]
  const body=new T.Group(),wheels:T.Group[]=[]
  const amber=0xff9525,trim=0x20272b,steel=0xaac0c5,glass=0x173442
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,flatShading:true})
  // Bake the painted parts into one draw call per moving assembly.
  const parts:T.BufferGeometry[]=[]
  function part(geometry:T.BufferGeometry,color:number,x:number,y:number,z:number){
    const g=geometry.index?geometry.toNonIndexed():geometry
    const colors=new Float32Array(g.attributes.position.count*3),paint=new T.Color(color)
    for(let i=0;i<colors.length;i+=3)paint.toArray(colors,i)
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    parts.push(g.translate(x,y,z))
  }
  const box=(c:number,x:number,y:number,z:number,w:number,h:number,l:number)=>
    part(new T.BoxGeometry(w,h,l),c,x,y,z)
  function bake(){
    return new T.Mesh(mergeGeometries(parts.splice(0)),material)
  }
  const cream=0xfff4d0,red=0xef4338,blue=0x26b4ee,lime=0xbfea36
  const root=new T.Group(),pivot=new T.Group()
  const center=kind==='crawler'?.144:.1
  pivot.position.y=center
  body.position.y=-center
  root.add(pivot)
  // Keep the hit reaction separate from the physical pivot used by
  // suspension, jump clearance and network poses.
  const reaction=new T.Group()
  pivot.add(reaction)
  reaction.add(body)
  let knocked=false,age=1,recoil=0
  function react(dt:number,down:boolean,shot=false){
    if(down!==knocked){age=0;knocked=down}
    age+=dt
    recoil=shot?1:recoil*Math.exp(-dt*17)
    const fall=Math.min(1,age/(down?.32:.38))
    const roll=down?1-(1-fall)**2:(1-fall)**2
    const bounce=down && age>.32?.14*Math.sin((age-.32)*27)*Math.exp(-8*(age-.32)):0
    reaction.rotation.z=(roll-bounce)*(kind==='robot'?1.5:Math.PI)
    reaction.rotation.x=.14*recoil+.19*Math.sin(Math.PI*fall)
    reaction.position.y=Math.sin(Math.PI*fall)*.086+(kind==='robot'?-.025:0)*roll
    material.emissive.setHex(0xff581f)
    material.emissiveIntensity=down?.5*Math.exp(-age*6)+.06*(1+Math.cos(14*age)):0
  }
  let animate=(_dt:number,_speed:number,_jumping:boolean,_gun=-1)=>{}

  if(kind==='robot'){
    // Helmet, visor, backpack and hinged limbs.
    box(cream,0,.151,0,.077,.089,.056)
    box(trim,0,.153,.036,.061,.071,.028)
    box(blue,0,.16,.052,.04,.034,.006)
    part(new T.SphereGeometry(.057,16,10),cream,0,.239,0)
    part(new T.SphereGeometry(.052,16,10).scale(.98,.68,.76),glass,0,.239,-.021)
    for(const s of [-1,1]){
      box(0x75fff7,s*.018,.239,-.06,.009,.014,.006)
      box(blue,s*.055,.236,0,.012,.039,.037)
    }
    body.add(bake())
    const legs:T.Group[]=[],arms:T.Group[]=[]
    for(const s of [-1,1]){
      const leg=new T.Group(),arm=new T.Group()
      leg.position.set(s*.022,.112,0)
      arm.position.set(s*.052,.18,0)
      box(trim,0,-.045,0,.026,.092,.03)
      box(cream,0,-.071,0,.034,.046,.039)
      box(blue,0,-.099,-.009,.038,.026,.057)
      leg.add(bake())
      box(blue,0,-.012,0,.032,.039,.04)
      box(cream,0,-.049,0,.028,.052,.029)
      box(trim,0,-.086,0,.03,.027,.032)
      arm.add(bake())
      body.add(leg,arm)
      legs.push(leg);arms.push(arm)
    }
    const weapons=guns.map((_,i)=>weapon(i))
    for(const gun of weapons){
      gun.position.set(0,-.091,-.012)
      gun.rotation.x=-Math.PI/2
      gun.visible=false
      arms[1].add(gun)
    }
    let stride=0
    animate=(dt,speed,jumping,gun=-1)=>{
      stride+=dt*speed*19
      const swing=Math.sin(stride)*Math.min(.78,speed)
      body.position.y=-center+(jumping?0:Math.abs(swing)*.014)
      for(let i=0;i<2;i++){
        const side=i===0?1:-1
        legs[i].rotation.x=side*(jumping?.36:swing)
        arms[i].rotation.x=gun>=0 && i===1?Math.PI/2+(gun===5?-1:.32)*recoil:jumping?2.45:-side*swing
      }
      for(let i=0;i<weapons.length;i++)weapons[i].visible=i===gun
    }
    return {root,pivot,wheels,animate,react}
  }
  // Short overhangs leave the tread out front. Exposed axle links, cage and roof lights.
  box(trim,0,.129,0,.126,.038,.213)
  box(lime,0,.158,-.024,.139,.034,.196)
  box(glass,0,.193,.018,.116,.061,.107)
  box(lime,0,.228,.018,.132,.013,.124)
  box(trim,0,.238,-.031,.127,.013,.017)
  for(let i=-2;i<=2;i++)box(cream,i*.023,.238,-.042,.016,.01,.009)
  for(const z of [-axle,axle]){
    box(steel,0,radius,z,.216,.018,.02)
    box(trim,0,radius,z,.048,.042,.044)
    for(const s of [-1,1]){
      part(new T.BoxGeometry(.012,.088,.012).rotateX(-Math.sign(z)*.42),amber,s*.063,.109,z*.81)
    }
  }
  for(const s of [-1,1]){
    box(cream,.049*s,.159,-.126,.03,.016,.01)
    box(red,.048*s,.145,.108,.026,.015,.009)
    for(const z of [-.032,.024,.069])box(trim,.06*s,.195,z,.009,.069,.009)
    part(new T.BoxGeometry(.011,.013,.092).rotateX(.88),trim,.06*s,.19,.097)
  }
  body.add(bake())
  const width=.057
  part(new T.CylinderGeometry(radius,radius,width,16).rotateZ(Math.PI/2),0x111518,0,0,0)
  part(new T.CylinderGeometry(radius*.57,radius*.57,width+.002,12).rotateZ(Math.PI/2),amber,0,0,0)
  part(new T.CylinderGeometry(.011,.011,width+.004,8).rotateZ(Math.PI/2),trim,0,0,0)
  for(let i=0;i<16;i++){
    const angle=i*Math.PI/8
    part(new T.BoxGeometry(.061,.009,.016).rotateX(angle),trim,0,radius*Math.cos(angle),radius*Math.sin(angle))
  }
  const tire=bake()
  for(const z of [-axle,axle])for(const x of [-track,track]){
    const hub=new T.Group()
    hub.add(tire.clone())
    hub.position.set(x,radius,z)
    body.add(hub)
    wheels.push(hub)
  }
  return {root,pivot,wheels,animate,react}
}
