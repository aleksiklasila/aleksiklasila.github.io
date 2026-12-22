import * as T from 'three'
import {Preview,Steady} from './steady.ts'
import type {Solid} from './solids.ts'
import type {World} from './ground.ts'
import {terrain} from './terrain.ts'
import {blocks} from './pieces.ts'
import {ramp,wedge} from './toys.ts'

// Building in free roam: pick a piece, point the phone, place it. Pieces have
// matching sizes and snap to each other, so a ramp, two blocks and a bridge
// make a road.
type Size={w:number,d:number,h:number}
export type Part=Size & {name:string,info:string,color:number,icon:string,slope?:boolean}
export const parts:Part[]=[
  {name:'Ramp',info:'',color:0xff9635,icon:'M3 19h18V7zM21 7v12',...wedge,slope:true},
  {name:'Block',info:'',color:0x3fa7ff,icon:'M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9',w:.15,d:.15,h:wedge.h},
  {name:'Bridge',info:'',color:0x37c978,icon:'M2 9h20v4H2zM5 13v7m14-7v7',w:.15,d:.36,h:.024},
  {name:'Wall',info:'',color:0xff5a52,icon:'M3 6h18v6H3zM3 12h18v6H3zM12 6v6M8 12v6m8-6v6',w:.24,d:.045,h:.2},
  {name:'Big jump',info:'',color:0xd78aff,icon:'M3 20c9 0 15-5 17-15v15z',w:wedge.w,d:.26,h:.25,slope:true},
  {name:'Remove',info:'',color:0xa9b8bb,icon:'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',w:0,d:0,h:0}
]
export const remove=parts.length-1
const most=40,far=3.2

function model(kind:number){
  const {w,d,h,slope,color}=parts[kind]
  if(slope)return ramp(color,{w,d,h})
  const {box,tube,bake}=blocks(),root=new T.Group(),dark=0x232b38,light=new T.Color(color).lerp(new T.Color(0xffffff),.25).getHex()
  if(kind===2){
    box(dark,0,h*.35,0,2*w-.03,h*.7,2*d)
    for(let i=0;i<9;i++)box(i%2?color:light,0,h*.62,-d+(i+.5)*2*d/9,2*w,h*.76,2*d/9-.006)
  }else if(kind===3){
    for(let r=0;r<4;r++)for(let i=0;i<(r%2?4:3);i++){
      const wide=2*w/3,x=r%2?-w+wide*(i?i===3?2.75:i:.25):-w+wide*(i+.5),l=r%2 && (i===0 || i===3)?wide/2:wide
      box((i+r)%2?color:light,x,h*(r+.5)/4,0,l-.005,h/4-.005,2*d)
    }
    box(0xf4f7fa,0,h/2,0,2*w-.012,h-.012,2*d-.012)
  }else{
    for(let i=0;i<3;i++)box(i%2?light:color,0,h*(i+.5)/3,0,2*w,h/3-.004,2*d)
    box(dark,0,h/2,0,2*w-.01,h-.01,2*d-.01)
    for(let i=0;i<4;i++)for(let j=0;j<4;j++)tube(light,(i-1.5)*.07,h+.003,(j-1.5)*.07,.02,.006,.02,8)
  }
  root.add(bake())
  return root
}
// How high something stands that covers more than a point. Floors are bumpy
// and scans are too. A ramp has to begin at the ground or below it, or it
// starts with a step, so it goes by the lower part of its near end.
const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0))
export function bed(world:World,cell:number,p:T.Vector3,yaw:number,{w,d}:Size,slope=false){
  const s=Math.sin(yaw),c=Math.cos(yaw),all:number[]=[]
  for(let j=-2;j<=2;j++)for(let i=-1;i<=1;i++){
    const u=i*w*.8,v=(slope?.55+.22*j:j*.45)*d
    ray.origin.set(p.x+c*u+s*v,p.y+.1,p.z-s*u+c*v)
    const y=terrain(ray,world,cell,.2)?.y
    if(y!==undefined)all.push(y)
  }
  if(all.length<5)return
  all.sort((a,b)=>a-b)
  return all[Math.floor(all.length*(slope?.2:.6))]-(slope?.004:0)
}

type Item={kind:number,o:T.Object3D}
export type Plan={kind:number,at:T.Vector3,yaw:number,ok:boolean,why:string,item?:Item}
export class Builder {
  root=new T.Group()
  items:Item[]=[]
  // The piece in hand, and by how many eighths of a turn.
  kind=0
  turns=0
  plan?:Plan
  private ghosts=new Map<number,T.Object3D>()
  private foots=new Map<number,T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>>()
  private hint=new Preview()
  private steady=new Steady()
  private heading=0
  solids(out:Solid[]=[]){
    for(const {kind,o} of this.items){
      const {w,d,h,slope}=parts[kind]
      out.push({x:o.position.x,y:o.position.y,z:o.position.z,yaw:o.rotation.y,w,d,h,slope})
    }
    return out
  }
  clear(){
    for(const {o} of this.items)this.root.remove(o)
    this.items=[]
    this.hide()
  }
  hide(){
    this.plan=undefined
    for(const g of this.ghosts.values())g.visible=false
    for(const f of this.foots.values())f.visible=false
  }
  private local(o:T.Object3D,p:{x:number,z:number}){
    const x=p.x-o.position.x,z=p.z-o.position.z,s=Math.sin(o.rotation.y),c=Math.cos(o.rotation.y)
    return {u:c*x-s*z,v:s*x+c*z}
  }
  // The piece under a spot, or right next to it.
  private touched(p:T.Vector3,by=.06){
    return this.items.find(({kind,o})=>{
      const {u,v}=this.local(o,p),{w,d,h}=parts[kind]
      return Math.abs(u)<w+by && Math.abs(v)<d+by && p.y>o.position.y-.05 && p.y<o.position.y+h+.05
    })
  }
  // Next to a piece it lines up with that, edge to edge or on top.
  private snap(p:T.Vector3,yaw:number){
    const {kind}=this,me=parts[kind]
    let best:{at:T.Vector3,yaw:number}|undefined,near=.13
    for(const {kind:k,o} of this.items){
      const it=parts[k],{u,v}=this.local(o,p)
      if(Math.hypot(u,v)>it.w+it.d+me.d+me.w)continue
      const quarter=Math.round((yaw-o.rotation.y)/(Math.PI/2)),turned=quarter%2!==0,w=turned?me.d:me.w,d=turned?me.w:me.d
      const top=p.y>o.position.y+it.h-.04 && Math.abs(u)<it.w+.03 && Math.abs(v)<it.d+.03
      const spots:[number,number,number,number][]=[]
      if(top && !it.slope){
        // A bridge starts on a block and reaches out over the edge.
        if(kind===2)for(const s of [-1,1])spots.push(turned?[s*(w-it.w),0,o.position.y+it.h,quarter]:[0,s*(d-it.d),o.position.y+it.h,quarter])
        if(kind!==2 || Math.hypot(u,v)<.05)spots.push([0,0,o.position.y+it.h,quarter])
      }else for(const s of [-1,1]){
        // A ramp turns its high end toward what it leads up to.
        const up=me.slope && !it.slope && Math.abs(me.h-it.h)<.03 || me.slope && k===2
        spots.push([s*(it.w+(up?me.d:w)),Math.abs(v)<.12?0:v,o.position.y,up?s:quarter])
        spots.push([Math.abs(u)<.12?0:u,s*(it.d+(up?me.d:d)),o.position.y,up?s>0?0:2:quarter])
      }
      for(const [a,b,y,q] of spots){
        const n=top && kind===2?Math.hypot(u-a,v-b)*.35:Math.hypot(u-a,v-b)
        if(n>=near || Math.abs(y-p.y)>.12)continue
        near=n
        const s=Math.sin(o.rotation.y),c=Math.cos(o.rotation.y)
        best={at:new T.Vector3(o.position.x+c*a+s*b,y,o.position.z-s*a+c*b),yaw:o.rotation.y+q*Math.PI/2}
      }
    }
    return best
  }
  private clash(p:T.Vector3,yaw:number,skip?:Item){
    const me=parts[this.kind],s=Math.sin(yaw),c=Math.cos(yaw)
    return this.items.some(i=>{
      if(i===skip)return false
      const it=parts[i.kind],y=i.o.position.y
      if(p.y>y+it.h-.015 || p.y+me.h<y+.015)return false
      // Points inside each other, a little short of the edges.
      for(const [a,b] of [[0,0],[1,1],[1,-1],[-1,1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]]){
        const u=a*(me.w-.015),v=b*(me.d-.015),q=this.local(i.o,{x:p.x+c*u+s*v,z:p.z-s*u+c*v})
        if(Math.abs(q.u)<it.w-.01 && Math.abs(q.v)<it.d-.01)return true
        const x=a*(it.w-.015),z=b*(it.d-.015),S=Math.sin(i.o.rotation.y),C=Math.cos(i.o.rotation.y),dx=i.o.position.x+C*x+S*z-p.x,dz=i.o.position.z-S*x+C*z-p.z
        if(Math.abs(c*dx-s*dz)<me.w-.01 && Math.abs(s*dx+c*dz)<me.d-.01)return true
      }
      return false
    })
  }
  // What a tap on Place would do. from is whoever builds.
  look(aim:T.Vector3|undefined,from:T.Vector3,ride:T.Vector3|undefined,world:World,cell:number):Plan|undefined{
    const {kind}=this
    if(!aim || aim.distanceTo(from)>far+1.5)return
    if(kind===remove){
      const item=this.touched(aim)
      return {kind,at:item?.o.position??aim,yaw:0,ok:!!item,why:item?'':'Aim at a piece',item}
    }
    const me=parts[kind],wish=Math.atan2(from.x-aim.x,from.z-aim.z)
    // It faces away from whoever builds, in steps, so that it doesn't wobble.
    if(Math.abs(Math.atan2(Math.sin(wish-this.heading),Math.cos(wish-this.heading)))>.35)this.heading=Math.round(wish/(Math.PI/12))*Math.PI/12
    const yaw=this.heading+this.turns*Math.PI/4
    let why=''
    const spot=this.steady.find(aim,.12,q=>{
      const s=this.snap(q,yaw),at=s?.at??q.clone(),turn=s?.yaw??yaw,on=this.touched(at,-.02)
      if(!(on && at.y>on.o.position.y+.02)){
        const y=bed(world,cell,at,turn,me,me.slope)
        if(y===undefined){why||='Aim at the floor or a table';return}
        // In line with its neighbor, unless the floor is higher.
        at.y=s && Math.abs(y-at.y)<.045?at.y:y
      }else if(!s)at.y=on.o.position.y+parts[on.kind].h
      const fault=this.clash(at,turn,at.y>=(on?on.o.position.y+parts[on.kind].h-.02:Infinity)?on:undefined)?'Something is in the way':ride && Math.hypot(ride.x-at.x,ride.z-at.z)<Math.min(me.w,me.d)+.12 && Math.abs(ride.y-at.y)<.3?'Too close to your ride':''
      if(fault){why||=fault;return}
      return {at,yaw:turn}
    })
    return spot?{kind,...spot,ok:true,why:''}:{kind,at:aim.clone(),yaw,ok:false,why}
  }
  present(aim:T.Vector3|undefined,from:T.Vector3,ride:T.Vector3|undefined,world:World,cell:number){
    // The plan must not stand on itself, and doesn't: it is no solid.
    const p=this.look(aim,from,ride,world,cell)
    this.hide()
    this.plan=p
    if(!p)return
    let g=this.ghosts.get(p.kind),f=this.foots.get(p.kind)
    if(!g || !f){
      const {w,d}=p.kind===remove?{w:.12,d:.12}:parts[p.kind]
      g=p.kind===remove?new T.Group():model(p.kind)
      g.traverse(o=>{if(o instanceof T.Mesh)o.material=new T.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.6,flatShading:true})})
      const edge=.014,shape=new T.Shape().moveTo(-w-edge,-d-edge).lineTo(w+edge,-d-edge).lineTo(w+edge,d+edge).lineTo(-w-edge,d+edge)
      shape.holes.push(new T.Path().moveTo(-w,-d).lineTo(-w,d).lineTo(w,d).lineTo(w,-d))
      f=new T.Mesh(new T.ShapeGeometry(shape).rotateX(-Math.PI/2),new T.MeshBasicMaterial({transparent:true,opacity:.9,side:T.DoubleSide,depthWrite:false}))
      this.ghosts.set(p.kind,g);this.foots.set(p.kind,f)
      this.root.add(g,f)
    }
    g.visible=f.visible=true
    this.hint.show(p.at,1,p.ok,g,f)
    g.rotation.y=f.rotation.y=p.yaw
    if(p.kind===remove && p.item){f.position.copy(p.item.o.position).y+=.03;f.rotation.y=p.item.o.rotation.y}
    return p
  }
  // Returns whether something changed.
  place(){
    const p=this.plan
    if(!p?.ok)return false
    if(p.item){this.root.remove(p.item.o);this.items=this.items.filter(i=>i!==p.item);return true}
    const o=model(p.kind)
    o.position.copy(p.at)
    o.rotation.y=p.yaw
    this.root.add(o)
    this.items.push({kind:p.kind,o})
    if(this.items.length>most)this.root.remove(this.items.shift()!.o)
    return true
  }
}
