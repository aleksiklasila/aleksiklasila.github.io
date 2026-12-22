import * as T from 'three'
import {TrailDrive} from '../src/drive.ts'
import {GameScan} from '../src/gameScan.ts'
import {Ground} from '../src/ground.ts'
import {Fusion} from '../src/fusion.ts'
import {simulate} from '../src/demo.ts'

const icons=(window as unknown as {icons:Record<string,string>}).icons
for(const e of document.querySelectorAll<HTMLElement>('[data-icon]'))
  e.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[e.dataset.icon!]+'"/></svg>')

// Floor, table, sofa, a low box and two walls, in meters.
const furniture:[number[],number][]=[
  [[-2.6,-.08,-2.6,2.6,0,2.2],0x9a8468],[[-1.5,0,-1.9,-.6,.42,-1.2],0xc79a63],[[1,0,-1.5,2.2,.36,-.8],0x5d7ca8],
  [[.5,0,.5,.8,.12,.9],0xd8c38f],[[-2.6,0,-2.7,2.6,1.6,-2.6],0xd9d5cc],[[-2.7,0,-2.6,-2.6,1.6,2.2],0xcfd3d6]
]
const boxes=furniture.map(([b])=>b),mesh=new URLSearchParams(location.search).get('map')==='mesh'
const map=new Ground(),scan=new GameScan(),patches=new Map(),fusion=new Fusion({cell:.02,robust:true,maxDepth:4,maxBlocks:4800,maxTriangles:400000},[],true)
for(let i=0;i<(mesh?30:64);i++){
  const a=i*.39,r=i%3===0?.9:1.8,f=simulate([r*Math.sin(a),1.45,r*Math.cos(a)],[1.3*Math.sin(a+2.6),0,1.3*Math.cos(a+2.6)],boxes,i*50,mesh?96:160,mesh?80:120,.006)
  if(mesh)for(const p of fusion.update(f).patches)p.positions.length?patches.set(p.id,p):patches.delete(p.id)
  else map.apply(scan.update(f,[0,0]).changes)
}
const world=mesh?patches:map

const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
const scene=new T.Scene(),room=new T.Group(),camera=new T.PerspectiveCamera(60,1,.03,30)
scene.background=new T.Color(0x8d9aa3)
for(const [[x0,y0,z0,x1,y1,z1],color] of furniture){
  const m=new T.Mesh(new T.BoxGeometry(x1-x0,y1-y0,z1-z0),new T.MeshStandardMaterial({color,roughness:.95}))
  m.position.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2)
  room.add(m)
}
// The lights of viewer.ts.
const key=new T.DirectionalLight(0xfff9eb,2.35),rim=new T.DirectionalLight(0x9be7ff,1.8)
key.position.set(3,5,4);rim.position.set(-4,2,-3)
scene.add(room,key,rim,new T.HemisphereLight(0xebffff,0x48677f,1.8))
renderer.domElement.style.cssText='position:fixed;inset:0;width:100%;height:100%;touch-action:none'
for(const e of document.querySelectorAll<HTMLElement>('body>header,body>main'))e.hidden=true
document.body.prepend(renderer.domElement)

const overlay=document.getElementById('overlay')!,panel=document.getElementById('drive')!
overlay.hidden=panel.hidden=false
overlay.className='playing gameOnly'
const drive=new TrailDrive(scene,panel)
drive.setActive(true,true)
const look={yaw:0,pitch:-.72,eye:new T.Vector3(0,1.15,1.35)},keys=new Set<string>()
function resize(){
  renderer.setPixelRatio(Math.min(2,devicePixelRatio))
  renderer.setSize(innerWidth,innerHeight,false)
  camera.aspect=innerWidth/innerHeight
  // 60 degrees along the long side, as on a phone.
  camera.fov=camera.aspect>1?2*Math.atan(Math.tan(Math.PI/6)/camera.aspect)*180/Math.PI*1.15:60
  camera.updateProjectionMatrix()
}
addEventListener('resize',resize)
resize()
let time=0
function step(ms=16){
  time+=ms
  const s=ms*.0012,sin=Math.sin(look.yaw),cos=Math.cos(look.yaw)
  const x=Number(keys.has('d'))-Number(keys.has('a')),z=Number(keys.has('s'))-Number(keys.has('w'))
  look.eye.x+=s*(cos*x+sin*z);look.eye.z+=s*(cos*z-sin*x);look.eye.y+=s*(Number(keys.has('e'))-Number(keys.has('q')))
  camera.position.copy(look.eye)
  camera.rotation.set(look.pitch,look.yaw,0,'YXZ')
  camera.updateMatrixWorld()
  drive.frame(time,{transform:{matrix:camera.matrixWorld.elements},tracked:true},world,.02)
}
const draw=()=>renderer.render(scene,camera)
let drag:number|undefined
const surface=renderer.domElement
document.addEventListener('pointerdown',e=>{if(e.target===panel || e.target===surface || (e.target as HTMLElement).id==='overlay')drag=e.pointerId})
document.addEventListener('pointermove',e=>{
  if(e.pointerId!==drag)return
  look.yaw+=e.movementX*.004
  look.pitch=Math.max(-1.5,Math.min(.6,look.pitch+e.movementY*.004))
})
document.addEventListener('pointerup',()=>{drag=undefined})
addEventListener('keydown',e=>keys.add(e.key.toLowerCase()))
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
let running=!new URLSearchParams(location.search).has('manual'),last=performance.now()
renderer.setAnimationLoop(running?now=>{step(Math.min(60,now-last));last=now;draw()}:null)
Object.assign(window,{preview:{drive,step,draw,look,scene,renderer,camera,world,run(on:boolean){running=on;renderer.setAnimationLoop(on?now=>{step(Math.min(60,now-last));last=now;draw()}:null)}}})
