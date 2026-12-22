import * as T from 'three'
import {blocks} from './pieces.ts'

// A scan is never quite right, so now and then something lies where nobody
// can get to: a flag behind a wall that wasn't there a moment ago, loot below
// a couch. A little drone picks it up and brings it back into the game. The
// host decides, and everyone sees the same flight.
const rise=.5,settle=.5,pace=1.1,over=.34,cable=.13

// How high something solid reaches above its origin.
const box=new T.Box3(),step=new T.Matrix4()
function top(o:T.Object3D){
  let y=0
  const look=(p:T.Object3D,m:T.Matrix4)=>{
    const g=(p as T.Mesh).geometry,material=(p as T.Mesh).material
    if(g && !Array.isArray(material) && !material.transparent){
      if(!g.boundingBox)g.computeBoundingBox()
      y=Math.max(y,box.copy(g.boundingBox!).applyMatrix4(m).max.y)
    }
    for(const c of p.children)if(c.visible){c.updateMatrix();look(c,m.clone().multiply(c.matrix))}
  }
  look(o,step.makeScale(o.scale.x,o.scale.y,o.scale.z))
  return y
}

function drone(){
  const root=new T.Group(),{box,bake}=blocks()
  box(0x2a333d,0,0,0,.075,.03,.1)
  box(0xffc21f,0,.017,0,.05,.012,.07)
  box(0x5fd6ff,0,.004,-.05,.04,.014,.006)
  for(const x of [-1,1])for(const z of [-1,1]){
    box(0x2a333d,x*.045,.004,z*.05,.05,.01,.014)
    box(0x9fb2c0,x*.07,.012,z*.055,.014,.022,.014)
  }
  // The cable with its hook.
  box(0xcfd8de,0,-.015-cable/2,0,.005,cable,.005)
  box(0xffc21f,0,-.018-cable,0,.022,.016,.012)
  root.add(bake())
  const props=[-1,1].flatMap(x=>[-1,1].map(z=>{
    const p=new T.Mesh(new T.BoxGeometry(.085,.003,.009),new T.MeshBasicMaterial({color:0xe9f1f4,transparent:true,opacity:.75}))
    p.position.set(x*.07,.025,z*.055)
    root.add(p)
    return p
  }))
  root.visible=false
  return {root,props}
}
type Job={o:T.Object3D,from:T.Vector3,to:T.Vector3,time:number,long:number,d:number,top:number,done?:()=>void}
export class Ferry {
  private drones=[drone(),drone()]
  pieces=this.drones.map(d=>d.root)
  private jobs:(Job|undefined)[]=[undefined,undefined]
  // Without a load it still has to get out of the way.
  private leaving=[0,0]
  private queue:Job[]=[]
  reset(){
    this.jobs.fill(undefined);this.leaving.fill(0)
    this.queue=[]
    for(const o of this.pieces)o.visible=false
  }
  busy(o:T.Object3D){return this.jobs.some(j=>j?.o===o) || this.queue.some(j=>j.o===o)}
  // on is something that stands on it and comes along.
  send(o:T.Object3D,to:T.Vector3,done?:()=>void,on?:T.Object3D){
    if(this.busy(o))return
    const d=Math.hypot(to.x-o.position.x,to.z-o.position.z)
    this.queue.push({o,from:o.position.clone(),to:to.clone(),time:0,long:Math.max(.7,Math.min(2.6,d/pace)),d,top:Math.max(top(o),on?.visible?top(on):0),done})
  }
  // Somebody took it, or it is gone.
  drop(o:T.Object3D){
    this.queue=this.queue.filter(j=>j.o!==o)
    this.jobs.forEach((j,i)=>{if(j?.o===o){this.jobs[i]=undefined;this.leaving[i]=.01}})
  }
  update(dt:number){
    for(const [i,{root}] of this.drones.entries()){
      let j=this.jobs[i]
      if(!j && !this.leaving[i] && this.queue.length){
        j=this.jobs[i]=this.queue.shift()!
        j.from.copy(j.o.position)
        root.visible=true
      }
      if(!j){
        if(!this.leaving[i])continue
        this.leaving[i]+=dt
        root.position.y+=dt*(.3+2*this.leaving[i])
        if(this.leaving[i]>.9){this.leaving[i]=0;root.visible=false}
        continue
      }
      j.time+=dt
      // Come down on it, lift, cross, set down.
      const arrive=.6,{time,from,to,long}=j,ease=(t:number)=>t*t*(3-2*t),clamp=(t:number)=>ease(Math.min(1,Math.max(0,t)))
      const go=clamp((time-arrive-rise*.6)/long),up=over*Math.min(clamp((time-arrive)/rise),clamp((arrive+rise*.6+long+settle-time)/settle))
      const p=j.o.position.lerpVectors(from,to,go)
      p.y+=up
      root.position.copy(p).y+=j.top+cable+.02+.7*(1-clamp(time/arrive))
      if(j.d>.05)root.rotation.y=Math.atan2(from.x-to.x,from.z-to.z)
      if(time>=arrive+rise*.6+long+settle){
        j.o.position.copy(to)
        this.jobs[i]=undefined
        this.leaving[i]=.01
        j.done?.()
      }
    }
  }
  // On every phone.
  animate(now:number){
    for(const {root,props} of this.drones)if(root.visible){
      props.forEach((p,i)=>{p.rotation.y=now*(i%2?47:-43)})
      root.rotation.z=.05*Math.sin(now*5)
    }
  }
}
