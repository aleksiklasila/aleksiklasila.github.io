import * as T from 'three'
import {blocks} from './pieces.ts'

// Rescue helicopter with a winch. It follows whatever ride it is given, so
// the same model serves the local ride and the ones received from others.
export class Helicopter {
  root=new T.Group()
  private rotor:T.Mesh
  private tail:T.Mesh
  private body=new T.Group()
  private rope:T.Mesh
  private hook:T.Mesh
  // 1 is out of sight above, 0 is hovering over the ride.
  private away=1
  private reach=0
  private time=0
  private last=new T.Vector3()
  constructor(){
    const {box,bake}=blocks()
    const red=0xff5a3c,white=0xfff4d0,dark=0x20272b,glass=0x2f6f8f
    box(red,0,0,.02,.1,.075,.15)
    box(white,0,-.012,.02,.103,.02,.152)
    box(glass,0,.008,-.06,.086,.056,.05)
    box(red,0,.012,.165,.026,.03,.17)
    box(white,0,.045,.24,.012,.065,.04)
    box(dark,0,.05,.02,.02,.03,.02)
    for(const s of [-1,1]){
      box(dark,s*.05,-.066,.01,.01,.01,.19)
      for(const z of [-.035,.055])box(dark,s*.047,-.05,z,.008,.032,.008)
    }
    this.body.add(bake())
    box(dark,0,0,0,.42,.005,.024)
    box(dark,0,0,0,.024,.005,.42)
    this.rotor=bake()
    this.rotor.position.set(0,.068,.02)
    box(white,0,0,0,.004,.09,.012)
    this.tail=bake()
    this.tail.position.set(.012,.05,.25)
    this.body.add(this.rotor,this.tail)
    box(0xffcb45,0,0,0,.03,.016,.03)
    this.hook=bake()
    this.rope=new T.Mesh(new T.CylinderGeometry(.0025,.0025,1,5),new T.MeshBasicMaterial({color:0xf2e6c4}))
    this.root.add(this.body,this.rope,this.hook)
    this.root.visible=false
  }
  hide(){this.away=1;this.reach=0;this.root.visible=false}
  // rescue: 0 leaves, 1 approaches and lowers the hook, 2 carries the ride.
  update(dt:number,rescue:number,ride:T.Vector3){
    if(!rescue && !this.root.visible)return
    this.time+=dt
    if(rescue){
      if(!this.root.visible)this.last.copy(ride)
      this.root.visible=true
      this.away=T.MathUtils.damp(this.away,0,3.2,dt)
      this.reach=T.MathUtils.damp(this.reach,rescue===2?1:Math.max(0,1-3*this.away),7,dt)
    }else{
      this.away=Math.min(1,this.away+dt*(.25+this.away*1.6))
      this.reach=T.MathUtils.damp(this.reach,0,8,dt)
      if(this.away>=1){this.hide();return}
    }
    const t=this.time,p=this.root.position
    if(rescue){
      const vx=(ride.x-this.last.x)/Math.max(dt,.001),vz=(ride.z-this.last.z)/Math.max(dt,.001)
      this.last.copy(ride)
      p.copy(ride)
      // Nose down into the direction of travel.
      const speed=Math.hypot(vx,vz)
      if(speed>.03){
        const turn=Math.atan2(-vx,-vz)-this.body.rotation.y
        this.body.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-4*dt))
      }
      this.body.rotation.x=T.MathUtils.damp(this.body.rotation.x,-Math.min(.3,speed*.5),4,dt)
    }
    const high=.56+this.away*1.5+.012*Math.sin(t*3.3),top=.24
    this.body.position.set(this.away*.7,high,-this.away*.5)
    this.body.rotation.z=.05*Math.sin(t*2.3)
    this.rotor.rotation.y=t*31
    this.tail.rotation.x=t*37
    const y=T.MathUtils.lerp(high-.05,top,this.reach)
    this.hook.position.set(this.body.position.x,y,this.body.position.z)
    this.rope.position.set(this.body.position.x,(y+high)/2,this.body.position.z)
    this.rope.scale.y=Math.max(.01,high-y)
    const size=1-.6*Math.max(0,this.away-.5)*2
    this.body.scale.setScalar(size)
  }
}
