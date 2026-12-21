import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {geometry} from './model.ts'
import type {Patch} from './fusion.ts'
import type {Ground} from './ground.ts'

export interface Pick {point:T.Vector3, views:number, spread:number}
export class Viewer {
  scene=new T.Scene()
  camera=new T.PerspectiveCamera(45,1,.025,100)
  renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'})
  controls:OrbitControls
  group=new T.Group()
  occluders=new T.Group()
  private depthMaterial=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
  guides=new T.Group()
  grid=new T.GridHelper(40,200,0x598589,0x537078)
  cloud=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({color:0x8bf5d6,size:.008}))
  fused=new T.Group()
  mat=new T.MeshStandardMaterial({color:0x75d9bf,side:T.DoubleSide,flatShading:true,roughness:.86})
  proof=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
  mode='mesh'
  measuring=false
  onPick?:(pick:Pick)=>void
  private needsDraw=true
  private live=false
  private fitted=false
  private subjectView=false
  private stage:HTMLElement
  private groups=new Map<number,T.Mesh>()
  private buckets=new Map<number,Map<number,Patch>>()
  private samplePoints?:Float32Array
  private debug?:T.Points<T.BufferGeometry,T.PointsMaterial>
  private depthPoints?:T.Points<T.BufferGeometry,T.PointsMaterial>
  private nextPoints=0

  constructor(stage:HTMLElement){
    this.stage=stage
    const r=this.renderer, canvas=r.domElement
    r.setPixelRatio(Math.min(2,devicePixelRatio))
    stage.appendChild(canvas)
    this.controls=new OrbitControls(this.camera,canvas)
    this.controls.minDistance=.05
    this.controls.maxDistance=40
    this.controls.target.set(0,.45,0)
    this.camera.position.set(1.38,1.36,2.1)
    this.controls.addEventListener('change',()=>this.needsDraw=true)
    this.controls.addEventListener('start',()=>this.fitted=false)
    const key=new T.DirectionalLight(0xfff9eb,2.35)
    key.position.set(3,5,4)
    const rim=new T.DirectionalLight(0x9be7ff,1.8)
    rim.position.set(-4,2,-3)
    this.grid.material.transparent=true
    this.grid.material.opacity=.19
    this.grid.material.depthWrite=false
    this.scene.fog=new T.FogExp2(0x111a20,.11)
    this.scene.add(this.group,this.fused,this.grid,this.cloud,this.guides,key,rim,new T.HemisphereLight(0xebffff,0x48677f,1.8))
    // Draw the same live geometry into depth before opaque game pieces.
    // The transparent debug overlay can still render separately afterwards.
    this.occluders.visible=false
    this.occluders.renderOrder=-1
    this.scene.add(this.occluders)
    this.cloud.visible=false
    r.xr.setReferenceSpaceType('local')
    let down=new T.Vector2()
    canvas.addEventListener('pointerdown',e=>down.set(e.clientX,e.clientY))
    canvas.addEventListener('pointerup',e=>{
      if(!this.measuring || this.live || down.distanceTo(new T.Vector2(e.clientX,e.clientY))>6)return
      const box=canvas.getBoundingClientRect()
      const ray=new T.Raycaster()
      ray.setFromCamera(new T.Vector2((e.clientX-box.left)*2/box.width-1,1-(e.clientY-box.top)*2/box.height),this.camera)
      const hit=ray.intersectObjects(this.group.children,false)[0]
      if(!hit?.face)return
      const stats=(hit.object as T.Mesh).geometry.getAttribute('evidence')
      const a=hit.face.a
      this.onPick?.({point:hit.point,views:stats.getX(a),spread:stats.getY(a)})
    })
    new ResizeObserver(()=>this.resize()).observe(stage)
    this.resize()
  }
  resize(){
    if(this.live||this.renderer.xr.isPresenting)return
    const w=this.stage.clientWidth,h=this.stage.clientHeight
    if(!w||!h)return
    this.renderer.setSize(w,h,false)
    // On phones the pass and download controls sit above the model.
    const offset=Math.min(h*.07,parseFloat(getComputedStyle(this.stage).getPropertyValue('--fit-offset'))||0)
    this.camera.setViewOffset(w,h,0,-offset,w,h)
    if(this.fitted)this.fit(this.subjectView)
    this.needsDraw=true
  }
  draw(){
    if(this.live || this.needsDraw){
      this.renderer.render(this.scene,this.camera)
      this.needsDraw=false
    }
  }
  setLive(live:boolean){
    const rebuild=this.live && !live
    this.live=live
    this.renderer.xr.enabled=live
    this.controls.enabled=!live
    this.grid.visible=!live
    this.mat.transparent=live
    this.mat.opacity=live?.38:1
    this.mat.needsUpdate=true
    this.group.visible=true
    this.occluders.visible=false
    if(!live){
      this.debug?.removeFromParent()
      this.depthPoints?.removeFromParent()
      this.debug?.geometry.dispose()
      this.debug?.material.dispose()
      this.depthPoints?.material.dispose()
      this.debug=this.depthPoints=undefined
      // Only the review mesh needs measurement attributes and normals.
      if(rebuild)this.replace(Array.from(this.buckets.values()).flatMap(bucket=>[...bucket.values()]),this.samplePoints)
      this.camera.near=.025
      this.camera.far=100
      this.camera.up.set(0,1,0)
      this.resize()
    }
    this.needsDraw=true
  }
  fit(subject=false){
    const bounds=new T.Box3().setFromObject(this.group)
    if(bounds.isEmpty())return
    const center=bounds.getCenter(new T.Vector3())
    // Fit the projected geometry in both axes. Axis-aligned box corners can
    // be far outside the actual scan, especially in a portrait viewport.
    const back=new T.Vector3(.56,subject?.2:.39,.87).normalize()
    const right=new T.Vector3().crossVectors(this.camera.up,back).normalize()
    const up=new T.Vector3().crossVectors(back,right)
    const slope=Math.tan(this.camera.fov*Math.PI/360)
    const horizontal=slope*this.camera.aspect*.9
    const height=Math.max(1,this.stage.clientHeight)
    const inset=48+Math.abs(this.camera.view?.offsetY??0)
    const vertical=slope*Math.max(.65,Math.min(.84,1-2*inset/height))
    const p=new T.Vector3()
    // At depth z the camera needs z more distance to enclose a vertex.
    // Balance the opposing frustum planes to center even asymmetric scans.
    let left=-Infinity,rightmost=-Infinity,top=-Infinity,bottom=-Infinity,nearest=-Infinity
    for(const mesh of this.groups.values()){
      const positions=mesh.geometry.getAttribute('position')
      for(let i=0;i<positions.count;i++){
        p.fromBufferAttribute(positions,i).sub(center)
        const x=p.dot(right)/horizontal,y=p.dot(up)/vertical,z=p.dot(back)
        left=Math.max(left,z-x)
        rightmost=Math.max(rightmost,z+x)
        top=Math.max(top,z+y)
        bottom=Math.max(bottom,z-y)
        nearest=Math.max(nearest,z)
      }
    }
    const d=Math.max(this.controls.minDistance,nearest+this.camera.near,(left+rightmost)/2,(top+bottom)/2)
    // Long walking scans can exceed the old orbit and clip distances.
    this.controls.maxDistance=Math.max(40,2*d)
    this.camera.far=Math.max(100,this.controls.maxDistance+bounds.min.distanceTo(bounds.max))
    this.camera.updateProjectionMatrix()
    center.addScaledVector(right,(rightmost-left)*horizontal/2)
    center.addScaledVector(up,(top-bottom)*vertical/2)
    this.grid.position.set(center.x,bounds.min.y-.012,center.z)
    this.controls.target.copy(center)
    this.camera.position.copy(back).multiplyScalar(d).add(center)
    this.controls.update()
    this.subjectView=subject
    this.fitted=true
    this.needsDraw=true
  }
  clear(){
    this.fitted=false
    for(const mesh of this.groups.values())mesh.geometry.dispose()
    this.group.clear()
    this.occluders.clear()
    this.fused.clear()
    this.groups.clear()
    this.buckets.clear()
    this.cloud.geometry.dispose()
    this.cloud.geometry=new T.BufferGeometry()
    this.samplePoints=undefined
    this.needsDraw=true
  }
  replace(patches:Iterable<Patch>,sample?:Float32Array){
    this.clear()
    this.update(patches,sample)
  }
  get terrainActive(){return this.group.visible || this.occluders.visible}
  // Standalone play has no terrain geometry unless diagnostics are on.
  // Reuse one local point buffer for both color and depth.
  showGround(show:boolean,occlude:boolean){
    this.group.visible=show
    this.occluders.visible=occlude
    this.nextPoints=0
    if(this.debug)this.debug.visible=show
    if(this.depthPoints)this.depthPoints.visible=occlude
  }
  drawGround(time:number,ground:Ground,pose:ArrayLike<number>){
    if(!this.terrainActive || time<this.nextPoints)return
    this.nextPoints=time+160
    if(!this.debug){
      const geometry=new T.BufferGeometry()
      geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(24000*3),3).setUsage(T.DynamicDrawUsage))
      this.debug=new T.Points(geometry,new T.PointsMaterial({color:0x75d9bf,size:.022,transparent:true,opacity:.65}))
      this.depthPoints=new T.Points(geometry,new T.PointsMaterial({size:.13,colorWrite:false}))
      this.depthPoints.renderOrder=-1
      this.depthPoints.frustumCulled=this.debug.frustumCulled=false
      this.scene.add(this.debug,this.depthPoints)
      this.debug.visible=this.group.visible
      this.depthPoints.visible=this.occluders.visible
    }
    const g=this.debug.geometry,attr=g.getAttribute('position') as T.BufferAttribute
    let n=0
    const add=(x:number,y:number,z:number)=>{if(n<attr.count)attr.setXYZ(n++,x,y,z)}
    ground.visit({x:pose[12],y:pose[13],z:pose[14]},3,add,(x,lo,hi,z)=>{
      for(let y=lo;y<=hi && n<attr.count;y+=.05)add(x,y,z)
    })
    g.setDrawRange(0,n)
    attr.clearUpdateRanges()
    if(n){attr.addUpdateRange(0,n*3);attr.needsUpdate=true}
  }
  setTerrain(show:boolean,occlude:boolean,patches:Iterable<Patch>,sample?:Float32Array){
    const active=this.terrainActive
    this.group.visible=show
    this.occluders.visible=occlude
    if(!active && this.terrainActive)this.replace(patches,sample)
    else if(active && !this.terrainActive)this.clear()
    else this.syncOccluders()
  }
  private syncOccluders(){
    // Reuse the depth meshes as live batches are replaced. Only the
    // corresponding display meshes own and dispose the shared buffers.
    const count=this.occluders.visible?this.groups.size:0
    const children=this.occluders.children
    while(children.length>count)this.occluders.remove(children[children.length-1])
    if(!count)return
    let i=0
    for(const mesh of this.groups.values()){
      const depth=children[i++] as T.Mesh|undefined
      if(depth)depth.geometry=mesh.geometry
      else this.occluders.add(new T.Mesh(mesh.geometry,this.depthMaterial))
    }
  }
  update(patches:Iterable<Patch>,sample?:Float32Array){
    // Batch blocks into groups so a room doesn't require thousands of draw calls.
    const changed=new Set<number>()
    for(const p of patches){
      const k=(Math.imul(p.id,0x9e3779b1)>>>26)
      let bucket=this.buckets.get(k)
      if(!bucket){bucket=new Map();this.buckets.set(k,bucket)}
      if(p.positions.length)bucket.set(p.id,p)
      else bucket.delete(p.id)
      changed.add(k)
    }
    for(const k of changed){
      const prev=this.groups.get(k)
      if(prev){
        prev.geometry.dispose()
        this.group.remove(prev)
        this.groups.delete(k)
      }
      const parts=this.buckets.get(k)!
      if(!parts.size)continue
      const geom=this.live?overlayGeometry(parts):geometry(parts.values())
      const mesh=new T.Mesh(geom,this.mat)
      this.group.add(mesh)
      this.groups.set(k,mesh)
    }
    if(changed.size && this.occluders.visible)this.syncOccluders()
    this.samplePoints=sample??this.samplePoints
    this.display(this.mode)
  }
  display(mode:string){
    this.mode=mode
    this.cloud.visible=mode==='raw'
    this.fused.visible=mode==='points'
    if(!this.live)this.group.visible=mode!=='points' && mode!=='raw'
    this.fused.clear()
    if(mode==='points'){
      for(const mesh of this.groups.values())this.fused.add(new T.Points(mesh.geometry,this.cloud.material))
    }
    if(mode==='raw'){
      this.cloud.geometry.dispose()
      this.cloud.geometry=new T.BufferGeometry()
      if(this.samplePoints)this.cloud.geometry.setAttribute('position',new T.BufferAttribute(this.samplePoints,3))
    }
    for(const mesh of this.groups.values()){
      if(mode==='support' && !mesh.geometry.hasAttribute('color')){
        const evidence=mesh.geometry.getAttribute('evidence')
        const color=new Float32Array(evidence.count*3)
        const hot=new T.Color(0xff9944),cool=new T.Color(0x63efd8)
        const c=new T.Color()
        for(let i=0;i<evidence.count;i++)c.lerpColors(hot,cool,Math.min(1,(evidence.getX(i)-2)/8)).toArray(color,i*3)
        mesh.geometry.setAttribute('color',new T.BufferAttribute(color,3))
      }
      mesh.material=mode==='support'?this.proof:this.mat
    }
    this.needsDraw=true
  }
  markers(picks:Pick[]){
    for(const child of this.guides.children){
      (child as T.Mesh).geometry.dispose()
      ;((child as T.Mesh).material as T.Material).dispose()
    }
    this.guides.clear()
    const style={color:0xffbb60,depthTest:false,transparent:true}
    for(const {point} of picks){
      const ball=new T.Mesh(new T.SphereGeometry(.012),new T.MeshBasicMaterial(style))
      ball.position.copy(point)
      ball.renderOrder=10
      this.guides.add(ball)
    }
    if(picks.length===2){
      const line=new T.Line(new T.BufferGeometry().setFromPoints(picks.map(p=>p.point)),new T.LineBasicMaterial(style))
      line.renderOrder=9
      this.guides.add(line)
    }
    this.needsDraw=true
  }
}

// Flat-shaded XR uses face derivatives, so skip the evidence copy and
// normal generation on each display update. Review rebuilds from patches.
function overlayGeometry(parts:Map<number,Patch>){
  let length=0
  for(const p of parts.values())length+=p.positions.length
  const positions=new Float32Array(length)
  let at=0
  for(const p of parts.values()){positions.set(p.positions,at);at+=p.positions.length}
  return new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(positions,3))
}
