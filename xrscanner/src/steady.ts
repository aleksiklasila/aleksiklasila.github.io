import {Color,Vector3,type Object3D} from 'three'

// Where something goes that is built under the reticle. A hand is never
// quite still and a scan is never quite even, so asking only about the exact
// spot flips between yes and no many times a second.
const rings=3,around=8
export class Steady {
  private kept=new Vector3()
  private fineAt=-Infinity
  private probe=new Vector3()
  // test says what a spot is good for, or nothing. size is the footprint.
  find<S>(aim:Vector3,size:number,test:(at:Vector3)=>S|undefined):S|undefined{
    const now=performance.now(),{kept,probe}=this,far=Math.hypot(aim.x-kept.x,aim.z-kept.z),level=Math.abs(aim.y-kept.y)<size
    const again=()=>{const s=test(probe.copy(kept));if(s)this.fineAt=now;return s}
    const fresh=now-this.fineAt<600
    // Stay until the reticle has clearly moved on.
    if(fresh && level && far<size*.3){const s=again();if(s)return s}
    const take=(x:number,z:number)=>{
      const s=test(probe.set(aim.x+x,aim.y,aim.z+z))
      if(s){kept.set(aim.x+x,aim.y,aim.z+z);this.fineAt=now}
      return s
    }
    const s=take(0,0)
    if(s)return s
    // Better the last place than hopping around between others.
    if(fresh && level && far<size*rings/2){const s=again();if(s)return s}
    for(let r=1;r<=rings;r++)for(let k=0;k<around;k++){
      const a=2*Math.PI*(k+r/2)/around,d=r*size/2,s=take(d*Math.sin(a),d*Math.cos(a))
      if(s)return s
    }
  }
}

// How it looks: it glides from place to place, and only turns red after a
// moment of nothing but no.
const good=new Color(0x72f1cd),bad=new Color(0xff6b5e)
export class Preview {
  private at=new Vector3()
  private color=good.clone()
  private size=0
  private last=-Infinity
  private fine=-Infinity
  private target=new Color()
  // Returns whether it still counts as fine.
  show(at:Vector3,size:number,ok:boolean,o:Object3D,ring:Object3D & {material:{color:Color}},tone?:number){
    const now=performance.now(),dt=Math.min(.1,(now-this.last)/1000),fresh=now-this.last>400
    this.last=now
    if(ok)this.fine=now
    const calm=ok || now-this.fine<180
    if(fresh || this.at.distanceTo(at)>.5){this.at.copy(at);this.size=size}
    const k=1-Math.exp(-dt*18)
    this.at.lerp(at,k)
    this.size+=(size-this.size)*k
    this.target.copy(calm?good:bad)
    if(tone!==undefined)this.target.setHex(tone)
    if(fresh)this.color.copy(this.target)
    else this.color.lerp(this.target,1-Math.exp(-dt*9))
    o.position.copy(this.at)
    ring.position.copy(this.at).y+=.02
    ring.scale.setScalar(this.size)
    ring.material.color.copy(this.color)
    return calm
  }
}
