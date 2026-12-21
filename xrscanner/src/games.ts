import type {Scene} from 'three'
import type {Patch} from './fusion.ts'
import {TrailDrive} from './drive.ts'

// Activities share the live world-space patches, never the recording or
// export pipeline. Keep their meshes outside the scan's display group.
interface Activity {
  setActive(on:boolean):void
  restart():void
  trackingLost():void
  position():number[]|undefined
  frame(time:number,view:XRView,map:Map<number,Patch>,cell:number,lost:boolean):void
}
export class Games {
  current?:Activity
  private panel?:HTMLElement
  constructor(scene:Scene,onChange:(playing:boolean)=>void){
    const register=(choice:string,panel:string,exit:string,create:(el:HTMLElement)=>Activity)=>{
      const el=document.getElementById(panel)!
      let instance:Activity|undefined
      document.getElementById(choice)!.onclick=()=>{
        this.close()
        this.current=instance??=create(el)
        this.panel=el
        el.hidden=false
        this.current.setActive(true)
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
