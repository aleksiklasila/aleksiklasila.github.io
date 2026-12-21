import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {axle,rides,type Ride} from './chassis.ts'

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
  pivot.add(body)
  let animate=(_dt:number,_speed:number,_jumping:boolean)=>{}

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
    let stride=0
    animate=(dt,speed,jumping)=>{
      stride+=dt*speed*19
      const swing=Math.sin(stride)*Math.min(.78,speed)
      body.position.y=-center+(jumping?0:Math.abs(swing)*.014)
      for(let i=0;i<2;i++){
        const side=i===0?1:-1
        legs[i].rotation.x=side*(jumping?.36:swing)
        arms[i].rotation.x=jumping?2.45:-side*swing
      }
    }
    return {root,pivot,wheels,animate}
  }
  if(kind==='plane'){
    // High-wing prop plane with a tapered fuselage and fixed landing gear.
    part(new T.CylinderGeometry(.019,.046,.293,12).rotateX(Math.PI/2),red,0,.096,.014)
    box(glass,0,.131,-.027,.073,.06,.098)
    box(cream,0,.162,-.04,.46,.014,.09)
    box(cream,0,.11,.14,.178,.009,.052)
    box(red,0,.14,.14,.01,.068,.054)
    for(const s of [-1,1]){
      box(red,s*.2,.162,-.04,.025,.016,.091)
      box(trim,s*.053,.052,-.068,.008,.07,.009)
      part(new T.CylinderGeometry(radius,radius,.015,12).rotateZ(Math.PI/2),trim,s*.053,radius,-.068)
    }
    part(new T.CylinderGeometry(.018,.012,.036,10).rotateX(Math.PI/2),cream,0,.096,-.147)
    body.add(bake())
    box(trim,0,0,0,.015,.151,.006)
    for(const s of [-1,1])box(amber,0,s*.072,0,.016,.016,.007)
    const prop=bake()
    prop.position.set(0,.096,-.158)
    body.add(prop)
    animate=(dt,speed)=>{prop.rotation.z+=dt*(2+speed*27)}
    return {root,pivot,wheels,animate}
  }
  if(kind==='crawler'){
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
  }else if(kind==='rally'){
    box(trim,0,.041,0,.177,.024,.311)
    box(blue,0,.061,0,.168,.042,.308)
    box(cream,0,.083,-.103,.039,.005,.102)
    box(glass,0,.092,.014,.145,.041,.134)
    box(blue,0,.116,.02,.146,.01,.094)
    box(cream,0,.122,.02,.039,.004,.094)
    box(trim,0,.117,.138,.199,.009,.036)
    for(const s of [-1,1]){
      box(trim,s*.053,.095,.138,.008,.04,.02)
      box(red,s*.056,.065,.155,.05,.014,.008)
      box(cream,s*.057,.063,-.155,.044,.017,.01)
      box(amber,s*.085,.056,0,.006,.02,.104)
    }
    part(new T.BoxGeometry(.144,.01,.051).rotateX(-.72),glass,0,.099,-.048)
  }else{
    box(trim,0,.052,0,.148,.038,.297)
    box(amber,0,.081,0,.164,.055,.28)
    box(amber,0,.113,-.087,.133,.026,.105)
    box(glass,0,.139,.043,.144,.069,.17)
    box(0xffe6b3,0,.178,.043,.158,.014,.184)
    box(trim,0,.089,-.142,.092,.049,.008)
    for(let i=-3;i<=3;i++)box(steel,.012*i,.089,-.147,.004,.039,.004)
    for(const s of [-1,1]){
      box(trim,0,.054,.15*s,.197,.025,.026)
      box(0xffefb5,.061*s,.093,-.145,.03,.026,.012)
      box(0xed3526,.064*s,.091,.143,.022,.025,.008)
      box(trim,.064*s,.192,.045,.009,.014,.145)
      for(const z of [-.04,.043,.124])box(amber,.073*s,.139,z,.008,.072,.009)
      for(const z of [-axle,axle])box(trim,.083*s,.093,z,.048,.013,.103)
    }
    part(new T.CylinderGeometry(radius,radius,.032,16).rotateX(Math.PI/2),trim,0,.112,.154)
    part(new T.CylinderGeometry(.021,.021,.034,12).rotateX(Math.PI/2),steel,0,.112,.154)
  }
  body.add(bake())
  const width=kind==='crawler'?.057:.042
  part(new T.CylinderGeometry(radius,radius,width,16).rotateZ(Math.PI/2),0x111518,0,0,0)
  part(new T.CylinderGeometry(radius*.57,radius*.57,width+.002,12).rotateZ(Math.PI/2),kind==='crawler'?amber:steel,0,0,0)
  part(new T.CylinderGeometry(.011,.011,width+.004,8).rotateZ(Math.PI/2),trim,0,0,0)
  if(kind==='crawler')for(let i=0;i<16;i++){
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
  return {root,pivot,wheels,animate}
}
