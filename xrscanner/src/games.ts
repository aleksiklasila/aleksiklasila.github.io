import type {Picture} from './sight.ts'
import type {Frame as Shot} from './frame.ts'
import {Group,Matrix4,Vector3,type Scene} from 'three'
import {angle,project,type Frame} from './alignment.ts'
import {Ground,type Changes,type World} from './ground.ts'
import {TrailDrive} from './drive.ts'

// Standalone games use terrain columns. An activity launched inside a
// model or test scan shares the existing world-space patches.
export interface Activity {
  setActive(on:boolean,standalone?:boolean,invite?:string):void
  trackingLost():void
  position():number[]|undefined
  // How large everything is, and that it has changed by this factor.
  size:number
  resized(k:number):void
  // Nothing moves right now, as in a menu.
  resting():boolean
  interests():number[]
  // astray: the poses jumped, and only what the room looks like can tell where
  // the phone really is.
  glance(now:number,astray:boolean):boolean
  see(picture:Picture,shot:Shot,astray:boolean):void
  // What came of that: from where the phone took itself to be to where it is,
  // undefined if there is no telling, false if another look may help.
  recalled?:(f:Frame|undefined|false)=>void
  frame(time:number,view:GameView,map:World,cell:number):void
}

export type GameView={transform:{matrix:ArrayLike<number>},tracked?:boolean}

// Keep only numbers from an XR frame. A lost or emulated pose must not
// replace the camera with the origin, or get submitted as a depth sample.
export class GameCamera {
  private current=new Matrix4()
  private next=new Matrix4()
  private offset=new Matrix4()
  private previous=new Vector3()
  private position=new Vector3()
  private pending=new Vector3()
  private forward=new Vector3()
  private previousForward=new Vector3()
  private pendingForward=new Vector3()
  private jumps=0
  readonly transform={matrix:this.current.elements}
  ready=false
  tracked=false

  // Since when it isn't sure where it is, 0 if it is. Depth only gave a guess.
  astray=0
  // Counts the jumps.
  epoch=0
  // What is still to come of a correction, which glides rather than jumps.
  private pull?:Matrix4
  private pulledAt=0
  get gliding(){return !!this.pull}
  // Where this phone is instead of where it takes itself to be.
  correct(f:Frame){
    this.astray=0
    const p=new Vector3().setFromMatrixPosition(this.current),q=project(f,p)
    // Looks are good to a few centimetres and a degree.
    if(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<.12 && Math.abs(angle(f.yaw))<.05)return
    this.pull=new Matrix4().makeRotationY(f.yaw).setPosition(f.x,f.y,f.z)
    this.pulledAt=performance.now()
  }
  private glide(m:Matrix4){
    const now=performance.now(),k=1-Math.exp(-Math.min(.1,(now-this.pulledAt)/1000)*8),e=this.pull!.elements
    this.pulledAt=now
    const p=this.position.setFromMatrixPosition(m),q=this.pending.copy(p).applyMatrix4(this.pull!).sub(p),yaw=Math.atan2(e[8],e[0])
    const all=q.length()<.004 && Math.abs(yaw)<.003?1:k
    const step=new Matrix4().makeRotationY(yaw*all).setPosition(q.multiplyScalar(all).add(p)).multiply(new Matrix4().makeTranslation(-p.x,-p.y,-p.z))
    this.offset.premultiply(step)
    m.premultiply(step)
    if(all===1)this.pull=undefined
    else this.pull!.multiply(step.invert())
  }
  // Poses were missing or unusable since the last good one.
  private gap=false
  // judge decides from depth which camera pose is right after a jump: the one
  // that moved, or the one held in place.
  update(view:GameView|undefined,standalone:boolean,judge?:(moved:Matrix4,held:Matrix4,gap:boolean)=>Matrix4|undefined){
    this.tracked=false
    if(!view){this.jumps=0;this.gap=true;return false}
    const m=this.next.fromArray(view.transform.matrix)
    if(!m.elements.every(Number.isFinite) || Math.abs(m.determinant()-1)>.01){this.jumps=0;return false}
    if(standalone)m.premultiply(this.offset)
    this.position.setFromMatrixPosition(m)
    this.forward.setFromMatrixColumn(m,2)
    const jump=this.position.distanceToSquared(this.previous)>.4**2 || this.forward.dot(this.previousForward)<.5
    // After a gap even a small step may be a change of coordinates.
    if(standalone && this.ready && (jump || this.gap && judge)){
      // Discard isolated outliers. For a sustained change of XR origin
      // keep the game world fixed, including gravity, and rebase future
      // poses and depth samples together. Never change a recorded scan.
      if(this.pending.distanceToSquared(this.position)>.15**2 || this.pendingForward.dot(this.forward)<.9)this.jumps=0
      this.pending.copy(this.position)
      this.pendingForward.copy(this.forward)
      if(jump && ++this.jumps<3)return false
      // The right axis is almost vertical in portrait. Use the stronger
      // horizontal projection of the two screen axes for the yaw delta.
      const prev=this.current.elements,next=m.elements
      const i=Math.abs(prev[1])+Math.abs(next[1])<Math.abs(prev[5])+Math.abs(next[5])?0:4
      const yaw=(a:number[])=>Math.atan2(-a[i+2],a[i])
      const shift=new Matrix4().makeRotationY(yaw(this.current.elements)-yaw(m.elements))
      shift.setPosition(this.previous.clone().sub(this.position.clone().applyMatrix4(shift)))
      const moved=m.clone(),held=shift.clone().multiply(moved),right=judge?judge(moved,held,this.gap):held
      // No depth yet. Hold the picture a little longer.
      if(!right && jump && this.jumps<30)return false
      if(right===moved || !right && this.gap)shift.identity()
      else if(right && right!==held)shift.copy(right).multiply(moved.invert())
      this.offset.premultiply(shift)
      m.premultiply(shift)
      this.pull=undefined
      this.epoch++
      this.astray=performance.now()
    }
    if(this.pull)this.glide(m)
    this.jumps=0
    this.gap=false
    this.current.copy(m)
    this.previous.setFromMatrixPosition(m)
    this.previousForward.setFromMatrixColumn(m,2)
    this.ready=true
    this.tracked=true
    return true
  }
}
// A game plays in a world of its own where a robot is always as tall as a
// hand. To make it larger the world around it shrinks: what is measured on the
// way in, and what it draws grows by the same on the way out. So every speed,
// distance and size in every game fits by itself.
export class Stage {
  readonly root=new Group()
  private size=1
  private small?:Ground
  private source?:World
  private eye={transform:{matrix:new Float64Array(16)},tracked:true}
  private rescale(a:Activity,map:World){
    const n=map instanceof Ground?a.size:1
    if(n===this.size && map===this.source)return
    this.small=map instanceof Ground && n>1?map.shrunk(n):undefined
    if(n!==this.size){
      a.resized(this.size/n)
      this.size=n
      this.root.scale.setScalar(n)
    }
    this.source=map
  }
  learn(map:Ground,changes:Changes){
    if(this.small && map===this.source)this.small.shrink(map,this.size,changes)
  }
  frame(a:Activity,time:number,view:GameView,map:World,cell:number){
    this.rescale(a,map)
    if(this.size===1){a.frame(time,view,map,cell);return}
    const m=this.eye.transform.matrix
    m.set(view.transform.matrix)
    for(let i=12;i<15;i++)m[i]/=this.size
    this.eye.tracked=view.tracked!==false
    a.frame(time,this.eye,this.small??map,cell)
  }
  interests(a:Activity){return a.interests().map(v=>v*this.size)}
}
export class Games {
  current?:Activity
  private stage=new Stage()
  learn(map:Ground,changes:Changes){this.stage.learn(map,changes)}
  frame(time:number,view:GameView,map:World,cell:number){if(this.current)this.stage.frame(this.current,time,view,map,cell)}
  interests(){return this.current && this.stage.interests(this.current)}
  private panel?:HTMLElement
  private invite?:string
  join(key:string){
    this.invite=key
    document.getElementById('playground')!.click()
    this.invite=undefined
  }
  constructor(root:Scene,onChange:(playing:boolean)=>void,standalone:()=>boolean){
    const scene=this.stage.root
    scene.userData=root.userData
    root.add(scene)
    const register=(choice:string,panel:string,exit:string,create:(el:HTMLElement)=>Activity)=>{
      const el=document.getElementById(panel)!
      let instance:Activity|undefined
      document.getElementById(choice)!.onclick=()=>{
        this.close()
        this.current=instance??=create(el)
        this.panel=el
        el.hidden=false
        this.current.setActive(true,standalone(),this.invite)
        onChange(true)
      }
      document.getElementById(exit)!.onclick=()=>{
        this.close()
        onChange(false)
      }
    }
    register('playground','drive','exitDrive',el=>new TrailDrive(scene,el))
  }
  close(){
    this.current?.setActive(false)
    if(this.panel)this.panel.hidden=true
    this.current=this.panel=undefined
  }
}
