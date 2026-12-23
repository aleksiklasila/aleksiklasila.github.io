import * as T from 'three'
import type {Racer} from './arena.ts'
import {toy,type Toy} from './toys.ts'

export const [shield,speed,power,box,nuke,ammo,freeze]=[0,1,2,3,4,5,6]
export const boons=[
  {name:'Shield',color:0x5fd6ff,seconds:12},
  {name:'Speed',color:0xffd23f,seconds:7},
  {name:'Power',color:0xff5a6e,seconds:8},
  // These do their work at once.
  {name:'Gun box',color:0xff9635,seconds:0},
  {name:'Nuke',color:0xffe14d,seconds:0},
  {name:'Full ammo',color:0x35e2ae,seconds:0},
  {name:'Freeze',color:0x9fe8ff,seconds:0}
]
const held=3
// What turns up where. Power means faster guns, rams that hit at once,
// stronger shells or a wider brush. A shield also carries a bike through a
// wall of light.
export const offers:Record<string,number[]>={
  deathmatch:[shield,speed,power,box,box],gunGame:[shield,speed,power],flag:[shield,speed,power,box],tanks:[shield,speed,power],hill:[shield,speed,power,box],
  race:[shield,speed,power],tron:[shield,speed],paint:[speed,power],football:[speed]
}
const stay=22
// Where that bit is in what the host sends.
const flag=1<<12

function orb():Toy{
  const root=new T.Group(),core=new T.Group()
  const glow=()=>new T.MeshBasicMaterial({color:0xffffff})
  const shapes=[
    // A crest, two chevrons and a star.
    new T.Shape([[-.036,.04],[.036,.04],[.036,-.004],[0,-.046],[-.036,-.004]].map(([x,y])=>new T.Vector2(x,y))),
    new T.Shape([[-.04,.04],[-.012,.04],[.012,0],[-.012,-.04],[-.04,-.04],[-.016,0]].map(([x,y])=>new T.Vector2(x,y))),
    new T.Shape(Array.from({length:10},(_,i)=>new T.Vector2(Math.sin(i*Math.PI/5),Math.cos(i*Math.PI/5)).multiplyScalar(i%2?.021:.05)))
  ]
  const solid=(shape:T.Shape)=>new T.ExtrudeGeometry(shape,{depth:.016,bevelEnabled:false}).translate(0,0,-.008)
  const bar=(w:number,h:number,x=0,y=0,turn=0)=>new T.BoxGeometry(w,h,.018).translate(x,y,0).rotateZ(turn)
  const chevron=solid(shapes[1])
  const icons:T.BufferGeometry[][]=[
    [solid(shapes[0])],[chevron.clone().translate(-.008,0,0),chevron.translate(.026,0,0)],[solid(shapes[2])],
    // A pistol, a warning sign, three rounds and a snowflake.
    [bar(.09,.026,0,.014),bar(.026,.05,-.022,-.018,.2)],
    [new T.CylinderGeometry(.014,.014,.018,12).rotateX(Math.PI/2),...[0,1,2].map(k=>new T.CylinderGeometry(.05,.05,.016,8,1,false,k*2*Math.PI/3-.5,1).rotateX(Math.PI/2))],
    [-1,0,1].flatMap(k=>[bar(.02,.05,k*.03,-.012),new T.ConeGeometry(.01,.022,8).translate(k*.03,.024,0)]),
    [0,1,2].map(k=>bar(.012,.095,0,0,k*Math.PI/3))
  ]
  icons.forEach((parts,i)=>{
    const icon=new T.Group(),paint=glow()
    paint.color.setHex(boons[i].color)
    for(const g of parts)icon.add(new T.Mesh(g,paint))
    core.add(icon)
  })
  const ring=new T.Mesh(new T.TorusGeometry(.085,.006,6,28).rotateX(Math.PI/2),glow())
  ring.position.y=.01
  core.position.y=.12
  root.add(core,ring)
  return toy(root,undefined,[core,ring])
}

// Things to pick up in the games against each other, so there is always
// something worth a detour. The host decides who has what.
export class Boons {
  orbs=[orb(),orb(),orb()]
  local=new T.Group()
  // What each seat has and until when.
  kind=[-1,-1,-1,-1]
  until=[0,0,0,0]
  // Who is just back in the game and can't be hurt yet, one bit each.
  safe=0
  private nextAt=0
  private gone=new Map<Toy,number>()
  private auras=[0,1,2,3].map(()=>{
    const o=new T.Mesh(new T.TorusGeometry(.15,.009,6,32).rotateX(Math.PI/2),new T.MeshBasicMaterial({transparent:true,opacity:.85}))
    const dome=new T.Mesh(new T.SphereGeometry(.17,16,8,0,Math.PI*2,0,Math.PI/2),new T.MeshBasicMaterial({color:boons[shield].color,transparent:true,opacity:.2,depthWrite:false}))
    o.add(dome)
    o.visible=false
    return o
  })
  constructor(){this.local.add(...this.auras)}
  reset(){
    this.kind.fill(-1);this.until.fill(0);this.safe=0
    this.nextAt=7
    this.gone.clear()
    for(const o of [...this.orbs,...this.auras])o.visible=false
  }
  drop(id:number){this.kind[id]=-1;this.until[id]=0}
  has(id:number,kind:number,now:number){return this.kind[id]===kind && this.until[id]>now}
  left(id:number,now:number){return this.kind[id]<0?0:Math.max(0,this.until[id]-now)}
  // Returns who picked up what.
  update(now:number,mode:string,players:Racer[],stunned:(id:number)=>boolean,place:(o:T.Object3D,near:T.Vector3)=>boolean){
    const list=offers[mode]
    if(!players.length)return
    for(const [o,at] of this.gone)if(now>=at){o.visible=false;this.gone.delete(o)}
    for(let i=0;i<4;i++)if(this.kind[i]>=0 && now>=this.until[i])this.drop(i)
    if(list && now>=this.nextAt){
      this.nextAt=now+1
      const free=this.orbs.find(o=>!o.visible)
      if(free && this.orbs.filter(o=>o.visible).length<Math.min(3,1+players.length/2)){
        free.userData.variant=list[Math.floor(Math.random()*list.length)]
        // Close to someone at random, not always to the host.
        if(place(free,players[Math.floor(Math.random()*players.length)].position)){
          this.gone.set(free,now+stay)
          this.nextAt=now+6+5*Math.random()
        }
      }
    }
    for(const o of this.orbs)if(o.visible){
      const near=players.filter(p=>!stunned(p.id) && Math.abs(p.position.y-o.position.y)<.26 && Math.hypot(p.position.x-o.position.x,p.position.z-o.position.z)<.2)
        .sort((a,b)=>a.position.distanceToSquared(o.position)-b.position.distanceToSquared(o.position))[0]
      if(!near)continue
      o.visible=false
      this.gone.delete(o)
      if(o.userData.variant<held){
        this.kind[near.id]=o.userData.variant
        this.until[near.id]=now+boons[o.userData.variant].seconds
      }
      return {id:near.id,kind:o.userData.variant}
    }
  }
  // Something falls out of an enemy.
  leave(kind:number,at:T.Vector3,now:number){
    const o=this.orbs.find(o=>!o.visible)
    if(!o)return
    o.userData.variant=kind
    o.position.copy(at)
    o.visible=true
    this.gone.set(o,now+15)
  }
  // Runs on every phone.
  animate(now:number){
    for(const [i,o] of this.orbs.entries())if(o.visible){
      const [core,ring]=o.userData.parts!,kind=Math.min(boons.length-1,o.userData.variant)
      core.children.forEach((c,k)=>c.visible=k===kind)
      core.rotation.y=now*2.2+i
      core.position.y=.12+.02*Math.sin(now*3+i)
      ;(ring as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>).material.color.setHex(boons[kind].color)
    }
  }
  draw(now:number,where:(id:number)=>T.Vector3|undefined){
    for(const [i,o] of this.auras.entries()){
      const left=this.left(i,now),safe=!!(this.safe&(1<<i)),p=left || safe?where(i):undefined
      // Blinks before it runs out.
      o.visible=!!p && (safe || left>2 || Math.sin(now*18)>-.3)
      if(!p)continue
      o.position.copy(p).y+=.025
      const dome=o.children[0] as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>
      o.material.color.setHex(left?boons[this.kind[i]].color:0xffffff)
      dome.material.color.setHex(left?boons[shield].color:0xffffff)
      o.scale.setScalar(1+.06*Math.sin(now*6))
      dome.visible=safe || this.kind[i]===shield
    }
  }
  snapshot(now:number){return this.kind.map((k,i)=>(k<0?0:k+1|Math.max(1,Math.round((this.until[i]-now)*20))<<2)|(this.safe&(1<<i)?flag:0))}
  present(now:number,d:Int16Array){
    for(let i=0;i<4;i++){
      this.kind[i]=Math.min(held,d[i]&3)-1
      this.until[i]=this.kind[i]<0?0:now+((Math.max(0,d[i])&flag-1)>>2)/20
      this.safe=this.safe&~(1<<i)|(d[i]&flag?1<<i:0)
    }
  }
}
