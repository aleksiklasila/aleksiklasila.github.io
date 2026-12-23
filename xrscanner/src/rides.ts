import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {axle,rides,type Ride} from './chassis.ts'
import {guns,weapon} from './pieces.ts'
import {shade} from './fx.ts'

const blob=new T.CircleGeometry(1,20).rotateX(-Math.PI/2),shadows=shade()
// Toy dimensions in XR meters. Local forward is -Z.
export function makeRide(kind:Ride){
  const {track,tire:radius,height}=rides[kind]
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
  const cream=0xfff4d0,red=0xef4338,blue=0x26b4ee,lime=0xbfea36
  // The panels that take the color of a player, where lights aren't enough.
  const panels=kind==='robot'?blue:kind==='crawler'?lime:kind==='tank'?0x6f8f3a:undefined
  const painted:{colors:T.BufferAttribute,at:number[]}[]=[]
  function bake(){
    const g=mergeGeometries(parts.splice(0))
    if(panels!==undefined){
      const colors=g.attributes.color as T.BufferAttribute,{r,g:green,b}=new T.Color(panels),at:number[]=[]
      const like=(x:number,y:number)=>Math.abs(x-y)<1e-5
      for(let i=0;i<colors.count;i++)if(like(colors.getX(i),r) && like(colors.getY(i),green) && like(colors.getZ(i),b))at.push(i)
      if(at.length)painted.push({colors,at})
    }
    return new T.Mesh(g,material)
  }
  const root=new T.Group(),pivot=new T.Group()
  const center=kind==='crawler'?.144:kind==='robot'?.1:kind==='bike' || kind==='train'?.085:height
  pivot.position.y=center
  body.position.y=-center
  // Without a contact shadow a ride seems to float over the camera image.
  const spread=kind==='robot'?.11:kind==='bike' || kind==='train'?.14:.2,shadow=new T.Mesh(blob,shadows)
  shadow.scale.setScalar(spread)
  shadow.position.y=.004
  shadow.renderOrder=-.5
  root.add(pivot,shadow)
  // Height of the ground below the wheels, zero or less.
  function cast(depth:number){
    shadow.position.y=depth+.004
    shadow.visible=depth>-1.4
    shadow.scale.setScalar(spread*(1-.4*Math.min(1,-depth*1.5)))
  }
  // Keep the hit reaction separate from the physical pivot used by
  // suspension, jump clearance and network poses.
  const reaction=new T.Group()
  pivot.add(reaction)
  reaction.add(body)
  let knocked=false,age=1,recoil=0,pain=0
  // Lights up red for a moment.
  const wince=()=>{pain=1}
  function react(dt:number,down:boolean,shot=false){
    if(down!==knocked){age=0;knocked=down}
    age+=dt
    recoil=shot?1:recoil*Math.exp(-dt*17)
    const fall=Math.min(1,age/(down?.32:.38))
    const roll=(down?1-(1-fall)**2:(1-fall)**2)*(kind==='tank'?.14:1)
    const bounce=down && age>.32?.14*Math.sin((age-.32)*27)*Math.exp(-8*(age-.32)):0
    reaction.rotation.z=(roll-bounce)*(kind==='robot'?1.5:Math.PI)
    reaction.rotation.x=.14*recoil+.19*Math.sin(Math.PI*fall)
    reaction.position.y=Math.sin(Math.PI*fall)*.086+(kind==='robot'?-.025:0)*roll
    material.emissive.setHex(0xff581f)
    pain*=Math.exp(-dt*7)
    material.emissiveIntensity=down?.5*Math.exp(-age*6)+.06*(1+Math.cos(14*age)):pain>.02?.85*pain:0
  }
  // On the way back to base nobody carries a gun.
  let given=false
  function surrender(on:boolean){given=on}
  let swing=()=>{}
  let animate=(_dt:number,_speed:number,_jumping:boolean,_gun=-1)=>{}
  // Lights in the color of the player.
  const glow=new T.MeshBasicMaterial({color:0xffad42})
  let coat=panels
  const tint=(color:number,all=true)=>{
    glow.color.setHex(color)
    const next=all && panels!==undefined?color:panels
    if(next===coat)return
    coat=next
    const {r,g,b}=new T.Color(next!)
    for(const {colors,at} of painted){
      for(const i of at)colors.setXYZ(i,r,g,b)
      colors.needsUpdate=true
    }
  }
  const lit=(shape:T.BufferGeometry[])=>new T.Mesh(mergeGeometries(shape.map(g=>g.index?g.toNonIndexed():g)),glow)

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
    // In a raised hand, which hangs down in its own frame.
    // Boxing gloves for a brawl, in the color of the player.
    let gloves:T.Mesh[]|undefined,hit=0,hand=0
    const dress=(on:boolean)=>{
      if(on && !gloves)gloves=arms.map(arm=>{
        const g=lit([new T.IcosahedronGeometry(.034,1).scale(1,1.15,1.05),new T.IcosahedronGeometry(.014,0).translate(.024,.008,-.014)])
        g.position.set(0,-.103,0)
        arm.add(g)
        return g
      })
      if(gloves && gloves[0].visible!==on)for(const g of gloves)g.visible=on
    }
    swing=()=>{hit=1;hand=1-hand}
    let stride=0
    animate=(dt,speed,jumping,gun=-1)=>{
      dress(gun<-1)
      hit*=Math.exp(-dt*9)
      stride+=dt*speed*19
      const swing=Math.sin(stride)*Math.min(.78,speed)
      body.position.y=-center+(jumping?0:Math.abs(swing)*.014)
      for(let i=0;i<2;i++){
        const side=i===0?1:-1
        legs[i].rotation.x=side*(jumping?.36:swing)
        arms[i].rotation.z=0
        arms[i].rotation.x=gun>=0 && !given && i===1?Math.PI/2+(gun===5?-1:.32)*recoil:jumping?2.45:-side*swing
        // Fists up, or someone in the air above.
        const jab=i===hand?hit:0
        if(gun<-1){arms[i].rotation.x=gun<-2?Math.PI:jumping?2.45:1.05-.12*side*swing+.55*jab;arms[i].rotation.z=gun<-2?0:-side*(.2-.35*jab)}
        arms[i].position.z=gun===-2?-.075*jab:0
      }
      for(let i=0;i<weapons.length;i++)weapons[i].visible=i===gun && !given
    }
    return {root,pivot,wheels,animate,react,cast,tint,wince,surrender,punch:()=>swing()}
  }
  if(kind==='bike'){
    // Two hoops of light, a low shell between them and a rider lying flat.
    const shell=0x1b242e,pale=0xdfe9ef
    box(shell,0,.075,0,.044,.04,.15)
    box(shell,0,.104,-.024,.05,.026,.11)
    part(new T.BoxGeometry(.04,.02,.09).rotateX(.42),pale,0,.112,-.082)
    part(new T.BoxGeometry(.034,.022,.08).rotateX(-.3),shell,0,.108,.078)
    box(glass,0,.13,-.062,.034,.016,.034)
    for(const s of [-1,1]){
      box(pale,s*.027,.082,.012,.008,.026,.1)
      box(trim,s*.03,.062,-.03,.01,.016,.06)
      part(new T.BoxGeometry(.012,.012,.066).rotateX(.5),trim,s*.024,.12,-.076)
      part(new T.BoxGeometry(.017,.022,.06).rotateX(-.5),shell,s*.025,.094,.052)
    }
    part(new T.BoxGeometry(.052,.03,.09).rotateX(-.26),shell,0,.142,.018)
    part(new T.SphereGeometry(.03,12,8),pale,0,.17,-.036)
    part(new T.SphereGeometry(.026,12,8).scale(1,.62,.8),glass,0,.17,-.051)
    body.add(bake())
    body.add(lit([new T.BoxGeometry(.046,.005,.152).translate(0,.093,0),new T.BoxGeometry(.006,.034,.004).rotateX(-.26).translate(0,.158,.04),
      new T.BoxGeometry(.03,.007,.004).translate(0,.106,.117),new T.BoxGeometry(.024,.007,.004).translate(0,.1,-.123)]))
    part(new T.CylinderGeometry(radius-.006,radius-.006,.03,20,1,true).rotateZ(Math.PI/2),0x10151a,0,0,0)
    part(new T.CylinderGeometry(radius*.45,radius*.45,.02,12).rotateZ(Math.PI/2),shell,0,0,0)
    for(let i=0;i<3;i++)part(new T.BoxGeometry(.012,radius*1.7,.01).rotateX(i*Math.PI/3),trim,0,0,0)
    const wheel=bake(),hoop=lit([-1,1].map(s=>new T.TorusGeometry(radius-.007,.006,6,24).rotateY(Math.PI/2).translate(s*.013,0,0)))
    for(const z of [-axle,axle]){
      const hub=new T.Group(),spin=new T.Group()
      spin.add(wheel.clone(),hoop.clone())
      hub.add(spin)
      hub.position.set(0,radius,z)
      body.add(hub)
      wheels.push(hub)
    }
    // Not quite there, for a while.
    const faces=new Map<T.Mesh,[T.Material,T.Material]>()
    let faded=false
    root.userData.fade=(on:boolean)=>{
      if(on===faded)return
      faded=on
      pivot.traverse(o=>{
        const m=o as T.Mesh<T.BufferGeometry,T.Material>
        if(!m.isMesh)return
        let pair=faces.get(m)
        if(!pair){
          const thin=m.material.clone()
          thin.transparent=true;thin.opacity=.2;thin.depthWrite=false
          faces.set(m,pair=[m.material,thin])
        }
        m.material=pair[Number(on)]
      })
    }
    return {root,pivot,wheels,animate,react,cast,tint,wince,surrender,punch:()=>swing()}
  }
  if(kind==='train'){
    // A steam engine: boiler, cab, chimney and coupled wheels.
    const green=0x2f8f6a,wheel=(r:number,x:number,z:number)=>{
      part(new T.CylinderGeometry(r,r,.012,14).rotateZ(Math.PI/2),0x15191c,x,r,z)
      part(new T.CylinderGeometry(r*.72,r*.72,.014,14).rotateZ(Math.PI/2),red,x,r,z)
      part(new T.BoxGeometry(.016,r*1.5,.006),steel,x,r,z)
    }
    const shake=new T.Group()
    body.add(shake)
    box(trim,0,.036,.004,.062,.016,.23)
    part(new T.CylinderGeometry(.036,.036,.135,16).rotateX(Math.PI/2),green,0,.082,-.03)
    for(const z of [-.075,-.03,.015])part(new T.CylinderGeometry(.0375,.0375,.007,16).rotateX(Math.PI/2),amber,0,.082,z)
    part(new T.CylinderGeometry(.0385,.0385,.014,16).rotateX(Math.PI/2),trim,0,.082,-.1)
    part(new T.CylinderGeometry(.026,.026,.004,14).rotateX(Math.PI/2),steel,0,.082,-.109)
    part(new T.CylinderGeometry(.017,.011,.045,12),trim,0,.137,-.075)
    part(new T.CylinderGeometry(.02,.02,.008,12),amber,0,.161,-.075)
    part(new T.SphereGeometry(.017,10,6),amber,0,.12,-.025)
    box(red,0,.09,.072,.084,.074,.07)
    box(glass,0,.106,.072,.087,.026,.044)
    box(trim,0,.132,.07,.1,.01,.094)
    box(trim,0,.06,.116,.074,.03,.022)
    part(new T.BoxGeometry(.074,.03,.012).rotateX(.6),red,0,.024,-.124)
    for(const s of [-1,1])box(cream,s*.022,.05,-.121,.014,.014,.008)
    shake.add(bake())
    shake.add(lit([new T.BoxGeometry(.088,.007,.073).translate(0,.074,.072),new T.CylinderGeometry(.011,.011,.006,12).rotateX(Math.PI/2).translate(0,.112,-.1)]))
    const turning=[-.045,.012,.066].map(z=>{
      const o=new T.Group()
      for(const s of [-1,1])wheel(.029,s*.04,0)
      const w=bake()
      w.position.y=-.029
      o.add(w)
      o.position.set(0,.031,z)
      shake.add(o)
      return o
    })
    const rods=[-1,1].map(s=>{
      box(steel,s*.049,0,.011,.005,.007,.135)
      const rod=bake()
      shake.add(rod)
      return rod
    })
    let roll=0
    animate=(dt,speed)=>{
      roll=(roll+speed*dt/.029)%(2*Math.PI)
      for(const o of turning)o.rotation.x=-roll
      for(const rod of rods)rod.position.set(0,.031+.014*Math.cos(roll),-.014*Math.sin(roll))
      shake.position.y=.0015*Math.abs(Math.sin(roll*2))
    }
    return {root,pivot,wheels,animate,react,cast,tint,wince,surrender,punch:()=>swing()}
  }
  if(kind==='tank'){
    // The hull stays with the tracks. The turret turns with the pivot.
    const olive=0x6f8f3a,moss=0x55702b,sand=0xe6d9a4
    const hull=new T.Group()
    box(olive,0,.082,0,.15,.05,.25)
    part(new T.BoxGeometry(.15,.045,.07).rotateX(.7),olive,0,.078,-.128)
    part(new T.BoxGeometry(.15,.04,.05).rotateX(-.6),moss,0,.08,.128)
    box(moss,0,.112,.01,.13,.014,.2)
    for(let i=-1;i<=1;i++)box(trim,i*.03,.121,.085,.018,.006,.045)
    for(const s of [-1,1]){
      box(moss,s*.103,.098,0,.068,.012,.28)
      box(sand,s*.05,.096,-.153,.022,.016,.008)
      box(red,s*.058,.092,.15,.02,.012,.006)
      box(0x15191c,s*.103,.048,0,.05,.076,.2)
      for(const z of [-1,1])part(new T.CylinderGeometry(.038,.038,.05,12).rotateZ(Math.PI/2),0x15191c,s*.103,.048,z*.1)
      for(let i=-1;i<=1;i++)part(new T.CylinderGeometry(.021,.021,.056,10).rotateZ(Math.PI/2),steel,s*.103,.036,i*.055)
      for(const z of [-1,1])part(new T.CylinderGeometry(.024,.024,.056,10).rotateZ(Math.PI/2),amber,s*.103,.048,z*.1)
    }
    hull.add(bake())
    // Links run along the top and bottom of the tracks.
    const gap=.032
    for(const s of [-1,1])for(let i=-3;i<=3;i++)for(const y of [.0885,.0075])box(0x39424a,s*.103,y,i*gap,.054,.007,.014)
    const links=bake()
    hull.add(links)
    // Beside the pivot, so that aiming leaves it alone.
    const shake=new T.Group()
    shake.add(hull)
    root.add(shake)
    box(olive,0,.142,.006,.112,.05,.12)
    part(new T.BoxGeometry(.1,.045,.05).rotateX(.5),olive,0,.14,-.06)
    box(moss,0,.17,.012,.085,.012,.09)
    part(new T.CylinderGeometry(.024,.026,.016,10),trim,-.024,.182,.02)
    box(trim,.034,.196,.05,.003,.075,.003)
    for(const s of [-1,1])part(new T.CylinderGeometry(.009,.009,.03,6).rotateX(Math.PI/2+.4),steel,s*.062,.15,-.03)
    body.add(bake())
    body.add(lit([new T.BoxGeometry(.115,.01,.122).translate(0,.156,.006),new T.BoxGeometry(.012,.012,.012).translate(.034,.236,.05)]))
    part(new T.CylinderGeometry(.013,.015,.15,10).rotateX(Math.PI/2),moss,0,0,-.075)
    part(new T.CylinderGeometry(.02,.02,.03,10).rotateX(Math.PI/2),trim,0,0,-.155)
    const barrel=bake()
    barrel.position.set(0,.146,-.07)
    body.add(barrel)
    let roll=0
    animate=(dt,speed)=>{
      roll=(roll+speed*dt)%gap
      links.position.z=roll
      barrel.position.z=-.07+.045*recoil
      shake.rotation.x=.05*recoil
      shake.rotation.z=reaction.rotation.z*.12
      shake.position.y=reaction.position.y
    }
    return {root,pivot,wheels,animate,react,cast,tint,wince,surrender,punch:()=>swing()}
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
  return {root,pivot,wheels,animate,react,cast,tint,wince,surrender,punch:()=>swing()}
}
