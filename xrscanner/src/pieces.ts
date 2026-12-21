import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Small, high-contrast toys. Bake static details so clones share a single
// geometry and material per moving part, even in a full wave.
function blocks(){
  const parts:T.BufferGeometry[]=[]
  return {
    box(color:number,x:number,y:number,z:number,w:number,h:number,d:number,tilt=0){
      const shape=new T.BoxGeometry(w,h,d).rotateX(tilt).translate(x,y,z)
      const rgb=new T.Color(color),colors=new Float32Array(shape.attributes.position.count*3)
      for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i)
      shape.setAttribute('color',new T.BufferAttribute(colors,3))
      parts.push(shape)
    },
    bake(){
      return new T.Mesh(mergeGeometries(parts.splice(0)),new T.MeshStandardMaterial({vertexColors:true,roughness:.8}))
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

export function crate(medical:boolean){
  const {box,bake}=blocks()
  const paint=medical?0x00b890:0xffae22,trim=0x172333,mark=medical?0xffffff:trim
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

export function tracer(){
  const beam=new T.Mesh(new T.BoxGeometry(.012,.012,1),new T.MeshBasicMaterial({color:0xffed86}))
  beam.visible=false
  return beam
}
