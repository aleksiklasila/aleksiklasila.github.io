import {aloft} from './derby.ts'
import * as T from 'three'
import type {Point} from './alignment.ts'
import type {Racer} from './arena.ts'
import type {Arsenal} from './arsenal.ts'
import {spawn,surface} from './round.ts'
import {terrain} from './terrain.ts'
import type {World} from './ground.ts'
import {goldBrick,slab} from './toys.ts'

const n=60,size=.1,cells=n*n
export type Phase='calm'|'rise'|'hold'|'fall'
const phases:Phase[]=['calm','rise','hold','fall']
// Heights that count as furniture, and how far away it may be.
const shelf=.22,reach=2.3
// From stack to stack, well within a jump.
const hopping=.44
type Stack={at:T.Vector3,tall:number,back:number,slabs:T.Object3D[]}
const ray=new T.Ray(),from=new T.Vector3(),dir=new T.Vector3()

// The floor is lava. It rises in waves, and only what stands above it is
// safe: a real table, a book, or the bricks that appear in time. The lava
// flows around everything the scan knows.
export class Lava {
  coins=Array.from({length:7},()=>goldBrick())
  wave=0
  phase:Phase='calm'
  until=0
  base=0
  // Height of the surface and of this wave's crest, above the base.
  level=0
  crest=0
  // How little time there is, from the rules.
  tough=1
  placed=false
  coinsTaken=0
  private center={x:0,z:0}
  private stacks:Stack[]=[]
  private rich=[false,false,false,false,false,false,false]
  private nextCoin=0
  private roomy=false
  // Local picture of it, cell by cell.
  mesh:T.InstancedMesh
  private wet=new Uint8Array(cells)
  private scan=0
  private time={value:0}
  private matrix=new T.Matrix4()
  constructor(){
    const material=new T.ShaderMaterial({uniforms:{time:this.time},transparent:true,vertexShader:`varying vec2 p;
void main(){
  vec4 w=instanceMatrix*vec4(position,1.);
  p=w.xz;
  gl_Position=projectionMatrix*modelViewMatrix*w;
}`,fragmentShader:`uniform float time;varying vec2 p;
float hash(vec2 v){return fract(sin(dot(v,vec2(41.3,289.1)))*43758.5);}
float noise(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 q=p*7.+vec2(sin(time*.31),cos(time*.27))*.7;
  float a=noise(q+noise(q*1.7-time*.35)*1.6),b=noise(p*19.-time*.5);
  float crust=smoothstep(.42,.62,a*.75+b*.25);
  vec3 hot=mix(vec3(1.,.24,.02),vec3(1.,.86,.25),smoothstep(.45,.12,a));
  gl_FragColor=vec4(mix(hot,vec3(.2,.04,.03),crust*.85),.93);
  #include <colorspace_fragment>
}`})
    this.mesh=new T.InstancedMesh(new T.PlaneGeometry(size*1.02,size*1.02).rotateX(-Math.PI/2),material,cells)
    this.mesh.frustumCulled=false
    this.mesh.count=0
    this.mesh.visible=false
  }
  reset(){
    this.wave=this.until=this.level=this.crest=this.nextCoin=this.coinsTaken=0
    this.phase='calm'
    this.stacks=[]
    this.placed=this.roomy=false
    this.wet.fill(0)
    this.mesh.visible=false
    this.mesh.count=0
    for(const o of this.coins)o.visible=false
  }
  get danger(){return this.phase==='rise' || this.phase==='hold'}
  private go(phase:Phase,until:number){this.phase=phase;this.until=until}
  // Stacks of slabs, a hop apart, laid anew before each wave.
  private rafts(count:number,p:T.Vector3,map:World,cell:number,arsenal:Arsenal){
    for(const o of arsenal.islands)o.visible=false
    this.stacks=[]
    // Too high for one jump? Then there is a step next to it.
    const tall=Math.ceil((this.crest+.025)/slab.h),step=tall*slab.h>.27?Math.ceil(tall/2):0,marks:T.Object3D[]=[]
    for(let i=0;i<count && (i+1)*(tall+step)<=arsenal.islands.length;i++){
      // The next one lies next to the last one if there is room.
      const last=this.stacks.at(-1)?.at
      let at:T.Vector3|undefined
      for(let k=0,start=Math.random()*7;last && !at && k<12;k++){
        const x=last.x+hopping*Math.sin(start+2.4*k),z=last.z+hopping*Math.cos(start+2.4*k),q=surface(map,cell,x,last.y,z,.1,.1)
        if(q && this.stacks.every(s=>s.at.distanceTo(q)>.4) && !terrain(ray.set(from.copy(last).setY(last.y+.12),dir.copy(q).sub(last).normalize()),map,cell,hopping,0))at=q
      }
      at??=spawn(p,map,cell,i%2===0,marks)
      if(!at)continue
      const mark=new T.Object3D()
      mark.position.copy(at)
      marks.push(mark)
      const s={at,tall,back:0,slabs:[] as T.Object3D[]}
      this.stacks.push(s)
      this.raise(s,arsenal)
      for(let k=0;step && k<8;k++){
        const q=surface(map,cell,at.x+.24*Math.sin(k*Math.PI/4),at.y,at.z+.24*Math.cos(k*Math.PI/4),.05,.05)
        if(!q || k%2)continue
        this.raise({at:q,tall:step,back:0,slabs:[]},arsenal)
        break
      }
    }
  }
  private raise(s:Stack,arsenal:Arsenal){
    const top=s.at.clone()
    s.slabs=[]
    for(let k=0;k<s.tall;k++){const o=arsenal.build(top,0,true);s.slabs.push(o);top.copy(o.position).y+=slab.h}
  }
  // From the third wave on nobody rests. A stack cracks under whoever
  // stands on it, crumbles, and comes back a little later.
  private crumble(now:number,players:Racer[],arsenal:Arsenal){
    for(const s of this.stacks){
      const top=s.slabs.at(-1)!
      if(!top.visible){
        if(!s.back)s.back=now+4
        else if(now>=s.back){s.back=0;for(const o of s.slabs)o.visible=false;this.raise(s,arsenal)}
      }else if(this.wave>=3 && this.danger && players.some(({position:q})=>Math.hypot(q.x-top.position.x,q.z-top.position.z)<.15 && Math.abs(q.y-top.position.y-slab.h)<.06))
        arsenal.crack(top,Math.max(1.8,3.6-.2*this.wave)/this.tough)
    }
  }
  // Is there real furniture to climb? Then the lava may rise higher.
  private survey(p:T.Vector3,map:World,cell:number){
    let high=0
    for(let i=0;i<60;i++){
      const a=i*2.4,r=reach*Math.sqrt((i+.5)/60)
      if(surface(map,cell,p.x+r*Math.sin(a),this.base+shelf,p.z+r*Math.cos(a),.7,0))high++
    }
    this.roomy=high>=3
  }
  update(now:number,dt:number,players:Racer[],p:T.Vector3,map:World,cell:number,arsenal:Arsenal):{need?:string,coins:number,wave?:boolean}{
    let coins=0
    if(!this.placed){
      const at=surface(map,cell,p.x,p.y,p.z,.1,.1)
      if(!at || !spawn(p,map,cell,false,[]))return {need:'Walk around · Finding safe ground',coins}
      this.base=at.y
      this.center={x:at.x,z:at.z}
      this.placed=true
      this.begin(now,players.length,p,map,cell,arsenal)
    }
    let survived=false
    if(this.phase==='rise')this.level=Math.min(this.crest,this.level+dt*this.crest/2.4)
    if(this.phase==='fall')this.level=Math.max(0,this.level-dt*this.crest/1.3)
    if(now>=this.until){
      if(this.phase==='calm')this.go('rise',now+2.4)
      else if(this.phase==='rise'){this.level=this.crest;this.go('hold',now+Math.min(9,3.6+this.wave*.45))}
      else if(this.phase==='hold')this.go('fall',now+1.4)
      else{survived=true;this.begin(now,players.length,p,map,cell,arsenal)}
    }
    if(now>=this.nextCoin){
      this.nextCoin=now+.7
      const i=this.coins.findIndex(o=>!o.visible)
      if(i>=0)this.drop(i,p,map,cell)
    }
    this.crumble(now,players,arsenal)
    for(const [i,o] of this.coins.entries())if(o.visible){
      const q=o.position
      if(q.y<this.base+this.level-.02 || q.distanceTo(p)>3.4){o.visible=false;continue}
      if(!players.some(({position:s,motion})=>!aloft(motion) && Math.abs(s.y-q.y)<.2 && Math.hypot(s.x-q.x,s.z-q.z)<.2))continue
      o.visible=false
      this.coinsTaken++
      coins+=this.rich[i]?3:1
    }
    return {coins,wave:survived}
  }
  private begin(now:number,players:number,p:T.Vector3,map:World,cell:number,arsenal:Arsenal){
    this.wave++
    this.center={x:p.x,z:p.z}
    this.wet.fill(0)
    this.survey(p,map,cell)
    this.crest=Math.min(this.roomy?.3:.13,.05+.025*this.wave)
    const low=this.crest<=.18
    this.rafts(low?Math.min(5,1+players+Math.min(2,this.wave>>1)):2,p,map,cell,arsenal)
    this.go('calm',now+Math.max(7,13-.6*this.wave)/this.tough)
  }
  private drop(i:number,p:T.Vector3,map:World,cell:number){
    if(this.danger){
      // While the lava is up, gold lies on what sticks out of it.
      const dry=this.stacks.map(s=>s.slabs.at(-1)!).filter(o=>o.visible && Math.hypot(o.position.x-p.x,o.position.z-p.z)>.25),o=dry[Math.floor(Math.random()*dry.length)]
      const a=Math.random()*7,r=.3+Math.random(),at=o?o.position.clone().setY(o.position.y+slab.h):surface(map,cell,p.x+r*Math.sin(a),this.base+this.crest+.1,p.z+r*Math.cos(a),.7,.08)
      if(!at || this.coins.some(c=>c.visible && c.position.distanceTo(at)<.15))return
      this.rich[i]=true
      this.coins[i].position.copy(at)
      this.coins[i].visible=true
      return
    }
    const a=Math.random()*Math.PI*2,r=.4+1.3*Math.random()
    // Every third one lies on something high, if there is anything.
    const top=i%3===0 && this.roomy?surface(map,cell,p.x+r*Math.sin(a),this.base+shelf,p.z+r*Math.cos(a),.7,0):undefined
    const at=top??spawn(p,map,cell,Math.random()<.5,this.coins)
    if(!at)return
    this.rich[i]=!!top
    this.coins[i].position.copy(at)
    this.coins[i].visible=true
  }
  // Touching it hurts, a jump over it doesn't.
  burns(p:Point){return this.level>.02 && p.y<this.base+this.level-.012}
  // floor looks for measured ground below the surface at a place.
  draw(now:number,floor:(x:number,y:number,z:number,down:number)=>number|undefined,budget:number){
    this.time.value=now
    const on=this.placed && this.level>.004
    if(!on && this.mesh.visible){this.wet.fill(0);this.mesh.count=0}
    this.mesh.visible=on
    if(!on)return
    this.mesh.position.y=this.base+this.level+.004*Math.sin(now*2.1)
    const y=this.base+this.level
    let changed=false
    for(let k=0;k<budget;k++){
      const i=this.scan=(this.scan+1)%cells,u=i%n,v=(i-u)/n
      const x=this.center.x+(u-n/2+.5)*size,z=this.center.z+(v-n/2+.5)*size
      let is=Math.hypot(u-n/2,v-n/2)<n/2 && floor(x,y,z,this.level+.25)!==undefined?1:0
      // Small holes in the scan fill up.
      if(!is && u && v && u<n-1 && v<n-1){
        let around=0
        for(const j of [-n-1,-n,-n+1,-1,1,n-1,n,n+1])around+=this.wet[i+j]&1
        if(around>=6)is=2
      }
      if(this.wet[i]!==is){this.wet[i]=is;changed=true}
    }
    if(!changed)return
    let count=0
    for(let i=0;i<cells;i++)if(this.wet[i]){
      const u=i%n,v=(i-u)/n
      this.mesh.setMatrixAt(count++,this.matrix.makeTranslation(this.center.x+(u-n/2+.5)*size,0,this.center.z+(v-n/2+.5)*size))
    }
    this.mesh.count=count
    this.mesh.instanceMatrix.needsUpdate=true
  }
  animate(now:number){
    for(const [i,o] of this.coins.entries())if(o.visible){o.rotation.y=now*2.4+i;o.scale.setScalar(1+.08*Math.sin(now*6+i))}
  }
  snapshot(now:number){
    if(!this.placed)return []
    return [this.base,this.level,this.crest,this.center.x,this.center.z].map(v=>Math.round(v*100))
      .concat(phases.indexOf(this.phase),Math.max(0,Math.round((this.until-now)*10)),this.wave)
  }
  present(now:number,d:Int16Array){
    this.placed=d[7]>0
    if(!this.placed)return
    if(this.wave!==d[7])this.wet.fill(0)
    this.base=d[0]/100;this.level=d[1]/100;this.crest=d[2]/100
    this.center={x:d[3]/100,z:d[4]/100}
    this.phase=phases[d[5]]??'calm'
    this.until=now+d[6]/10
    this.wave=d[7]
  }
}
