import {Matrix4,Vector3,type Scene} from 'three'
import type {World} from './ground.ts'
import {TrailDrive} from './drive.ts'

// Standalone games use terrain columns. An activity launched inside a
// model or test scan shares the existing world-space patches.
interface Activity {
  setActive(on:boolean,standalone?:boolean,invite?:string):void
  trackingLost():void
  position():number[]|undefined
  // Nothing moves right now, as in a menu.
  resting():boolean
  interests():number[]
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
    }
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
export class Games {
  current?:Activity
  private panel?:HTMLElement
  private invite?:string
  join(key:string){
    this.invite=key
    document.getElementById('playground')!.click()
    this.invite=undefined
  }
  constructor(scene:Scene,onChange:(playing:boolean)=>void,standalone:()=>boolean){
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
