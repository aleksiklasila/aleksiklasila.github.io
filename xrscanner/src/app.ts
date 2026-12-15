import {Viewer,type Pick} from './viewer.ts'
import {checkSampling,compare,decodeFrames,encodeFrames,readFrame,type Frame} from './frame.ts'
import type {Patch,Result,Options} from './fusion.ts'
import {demoCount} from './demo.ts'
import {exportModel} from './model.ts'

const $=(id:string)=>document.getElementById(id)!
const input=(id:string)=>$(id) as HTMLInputElement
const disable=(id:string,value=true)=>($(id) as HTMLButtonElement).disabled=value
const settings=$('settings') as HTMLDialogElement
const notice=$('notice') as HTMLDialogElement
const text=(id:string,value:string)=>$(id).textContent=value
const icons:Record<string,string>={
  settings:'M3 6h4m4 0h10M3 18h10m4 0h4M7 3v6h4V3zM13 15v6h4v-6z',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  mesh:'m12 2 9 5v10l-9 5-9-5V7zm-9 5 9 5 9-5m-9 5v10',
  points:'M5 5h.8M12 5h.8M19 5h.8M5 12h.8M12 12h.8M19 12h.8M5 19h.8M12 19h.8M19 19h.8',
  layers:'m12 3 10 5-10 5L2 8zm-10 9 10 5 10-5M2 16l10 5 10-5',
  frame:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  ruler:'M2 16 16 2l6 6L8 22zM6 12l3 3m0-6 2 2m1-5 3 3',
  replay:'M4 10a8 8 0 1 1 1 7M4 4v6h6',close:'M5 5l14 14m0-14L5 19'
}
const icon=(key:string)=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[key]+'"/></svg>'
document.querySelectorAll<HTMLElement>('[data-icon]').forEach(e=>e.insertAdjacentHTML('afterbegin',icon(e.dataset.icon!)))
document.querySelectorAll<HTMLElement>('[data-close]').forEach(e=>e.onclick=()=>e.closest('dialog')!.close())
function message(title:string,detail:string,confirm?:()=>void){
  text('reason',title)
  text('detail',detail)
  $('confirm').hidden=!confirm
  $('confirm').onclick=()=>{notice.close();confirm?.()}
  if(!notice.open)notice.showModal()
}
function save(blob:Blob,name:string){
  const link=document.createElement('a')
  link.download=name
  link.href=URL.createObjectURL(blob)
  document.body.append(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}
function initialize(){
  try{return new Viewer($('canvas'))}
  catch(e){message('3D viewer unavailable','This browser needs WebGL 2 with hardware acceleration.');throw e}
}
const viewer=initialize()
let session:XRSession|undefined, worker:Worker|undefined
let source:'demo'|'live'|'replay'='demo'
let options:Options, frames:Frame[]=[], bytes=0, capped=false
let running=false, busy=false, frameIndex=0, start=0, lastSample=0, lastPose=0, lost=false
let drops=0, resolution='', referenceSpace:XRReferenceSpace|undefined, manuallyMarked=false
let result:Result|undefined, samples:Float32Array|undefined
let map=new Map<number,Patch>()
type Snapshot={map:Map<number,Patch>,views:number,triangles:number,samples?:Float32Array}
let first:Snapshot|undefined, early=false
let picks:Pick[]=[]
let readings:{pass:string,views:number,meters:number,referenceCm:number|null,error:ReturnType<typeof compare>,picks:Pick[]}[]=[]
let latency:number[]=[], sent=0,reviewReady=false, unsaved=false
let probes:{timeMs:number,webxrM:number,mapM?:number,view:number}[]=[]
let currentTime=0
let sampling={compared:0,mismatches:0,maxDeltaM:0}
let droppedPause=false, pending=new Map<number,Patch>()
let captureFPS=0, fpsTime=0, fpsFrames=0
let mode='mesh'
const current=()=>early && first? first:{map,views:result?.views??0,triangles:result?.triangles??0,samples}
const isSupported=async()=>!!navigator.xr && await navigator.xr.isSessionSupported('immersive-ar').catch(()=>false)
isSupported().then(ok=>text('capability',ok?'AR available':'Viewer mode'))
const guide=()=>mode==='points'?'Single depth frame · Original samples':mode==='support'?'View count shows support, not accuracy':'Drag to orbit · Pinch or scroll to zoom'
const p95=()=>latency.length?[...latency].sort((a,b)=>a-b)[Math.ceil(latency.length*.95)-1]:0
function metrics(){
  const s=current()
  text('views',s.views.toLocaleString())
  text('tris',s.triangles.toLocaleString())
  text('grid',Math.round(options.cell*1000)+' mm')
  disable('early',running||!first)
  disable('latest',running)
  disable('measure',running||!s.triangles)
  disable('export',running||!s.triangles)
  disable('report',running||!result)
  disable('replay',running || (source!=='demo' && !frames.length))
  disable('save',!frames.length)
  $('early').setAttribute('aria-pressed',String(early))
  $('latest').setAttribute('aria-pressed',String(!early))
}
function updateError(){
  const reference=input('reference').valueAsNumber
  const meters=picks.length===2?picks[0].point.distanceTo(picks[1].point):0
  $('span').innerHTML=(meters?(meters*100).toFixed(1):'—')+' <small>cm</small>'
  const error=meters?compare(meters,reference):null
  text('error',error?(error.cm>0?'+':'')+error.cm.toFixed(1)+' cm ('+error.percent.toFixed(1)+'%)':'—')
  if(meters && readings.length){
    const row=readings[readings.length-1]
    row.error=error
    row.referenceCm=error?reference:null
  }
  $('history').replaceChildren()
  for(const row of readings.slice(-3)){
    const div=document.createElement('div')
    div.textContent=row.pass+' · '+(row.meters*100).toFixed(1)+' cm'+(row.error?' · Δ '+row.error.cm.toFixed(1)+' cm':'')
    $('history').append(div)
  }
}
input('reference').oninput=updateError
function measuring(active:boolean){
  picks=[]
  viewer.markers([])
  viewer.measuring=active
  viewer.renderer.domElement.style.cursor=active?'crosshair':'grab'
  $('measure').innerHTML=icon('ruler')+(active?'Cancel measurement':'Measure distance')
  $('clear').hidden=!readings.length && !active
  text('guide',active?'Tap the first point on the surface.':'Pick two points on the mesh to check a real-world distance.')
  if(!running)text('hint',active?'Pick the first point':guide())
  updateError()
}
viewer.onPick=pick=>{
  if(!viewer.measuring || running)return
  picks.push(pick)
  viewer.markers(picks)
  if(picks.length===1){
    text('guide','Tap the other end of the distance.')
    text('hint','Pick the second point')
    return
  }
  const meters=picks[0].point.distanceTo(pick.point)
  if(meters<.0001){measuring(true);return}
  readings.push({meters,views:current().views,pass:early?'First pass':'Latest',referenceCm:null,error:null,picks})
  viewer.measuring=false
  viewer.renderer.domElement.style.cursor='grab'
  $('measure').innerHTML=icon('ruler')+'Measure again'
  text('guide',Math.min(picks[0].views,pick.views)+'+ supporting views · Local depth spread up to '+(100*Math.max(picks[0].spread,pick.spread)).toFixed(1)+' cm. Spread is not accuracy.')
  text('hint','Distance between the two markers')
  updateError()
}
function display(value:string){
  mode=value
  if(mode==='points')measuring(false)
  viewer.display(mode)
  $('legend').hidden=mode!=='support'
  for(const btn of document.querySelectorAll<HTMLElement>('[data-mode]'))btn.setAttribute('aria-pressed',String(btn.dataset.mode===mode))
  if(!running && !viewer.measuring)text('hint',guide())
}
document.querySelectorAll<HTMLElement>('[data-mode]').forEach(btn=>btn.onclick=()=>display(btn.dataset.mode!))
$('measure').onclick=()=>{
  if(mode==='points')display('mesh')
  measuring(!viewer.measuring)
}
$('clear').onclick=()=>{readings=[];input('reference').value='';measuring(false)}
$('fit').onclick=()=>viewer.fit()
function selectPass(value:boolean){
  early=value
  viewer.replace(current().map.values(),current().samples)
  measuring(false)
  metrics()
}
$('early').onclick=()=>selectPass(true)
$('latest').onclick=()=>selectPass(false)
function snapshot(){
  if(!result?.triangles)return
  first={map:new Map(map),samples,triangles:result.triangles,views:result.views}
}
$('snapshot').onclick=()=>{
  snapshot()
  manuallyMarked=true
  text('snapshot','Marked ✓')
  disable('snapshot')
}

function interrupt(){
  if(!running || source!=='live' || lost)return
  lost=true
  droppedPause=true
  worker?.postMessage({interrupt:true})
  text('tracking','Tracking paused · Return to a familiar corner')
  text('depth','—')
}
function finish(reason?:string){
  running=false
  worker?.terminate()
  worker=undefined
  busy=false
  $('overlay').hidden=true
  $('progress').hidden=true
  viewer.setLive(false)
  viewer.display('mesh')
  display('mesh')
  viewer.fit()
  metrics()
  reviewReady=true
  if(source==='live')unsaved=!!map.size||!!frames.length
  const detail=source==='demo'?'Synthetic scan · Seat width 58 cm, seat height 49 cm.':'Depth '+resolution+' · '+drops+' skipped · '+p95().toFixed(0)+' ms p95 update.'
  const warning=sampling.compared && sampling.mismatches/sampling.compared>.1?' Depth lookup disagrees with WebXR. Check the report before trusting measurements.':''
  text('info',detail+warning+(capped?' Replay buffer full. Only initial frames retained.':''))
  text('hint',reason || (map.size?guide():'No confirmed surfaces. Move slowly across the scene and try again.'))
}
function stop(reason?:string){
  if(!running)return
  if(session){
    running=false
    worker?.terminate()
    endMessage=reason
    session.end().catch(()=>{if(session)message('Exit AR','Close the AR session using the browser controls.')})
  }else finish(reason)
}
let endMessage:string|undefined
function tickReplay(){
  if(!running || !worker)return
  const count=source==='demo'?demoCount:frames.length
  if(frameIndex===count){finish();return}
  sent=performance.now()
  currentTime=source==='demo'?frameIndex*100:frames[frameIndex].time
  worker.postMessage(source==='demo'?{demo:frameIndex}:{frame:frames[frameIndex]})
  frameIndex++
  ;($('progress').firstElementChild as HTMLElement).style.width=100*frameIndex/count+'%'
}
function received(r:Result){
  if(!running)return
  busy=false
  if(source==='live' && lost && !droppedPause && r.state==='ok')lost=false
  if(source==='live' && r.state!=='limit' && (droppedPause || r.state==='lost' || lost)){
    droppedPause=false
    lost=true
    for(const patch of r.patches)pending.set(patch.id,patch)
    text('tracking','Tracking paused · Return to a familiar corner')
    return
  }
  if(pending.size){
    r.patches=[...pending.values(),...r.patches]
    pending.clear()
  }
  result=r
  if(r.state==='ok' && r.center>0 && probes.length<12000){
    probes.push({timeMs:currentTime,webxrM:r.center,mapM:r.predicted,view:r.views})
  }
  samples=r.points??samples
  for(const patch of r.patches){
    if(patch.positions.length)map.set(patch.id,patch)
    else map.delete(patch.id)
  }
  if(r.patches.length || r.points)viewer.update(r.patches,r.points)
  latency.push(performance.now()-sent)
  if(!first && r.triangles && r.views>=8)snapshot()
  if(r.state==='limit'){stop('Scan limit reached. Your last complete mesh is ready to export.');return}
  if(source==='live'){
    text('depth',r.center>0?'Depth '+r.center.toFixed(2)+' m'+(r.predicted?' · Map '+r.predicted.toFixed(2)+' m':''):'—')
    text('liveStats',r.views+' views · '+Math.round(r.triangles/1000)+'k tris')
    text('tracking',r.state==='waiting' || !r.views?'Waiting for depth · Move sideways':r.state==='move' || !r.triangles?'Move slowly to a new viewpoint':'Scanning · '+resolution)
    disable('snapshot',manuallyMarked||!r.triangles)
  }else{
    if(r.views===2 || r.views===8)viewer.fit()
    if(r.state==='lost')text('hint','Replay · Checking alignment')
    metrics()
    tickReplay()
  }
}
function begin(type:typeof source,initial=false){
  worker?.terminate()
  const active=new Worker(new URL('./worker.js',import.meta.url),{type:'module'})
  worker=active
  active.onmessage=e=>{if(worker===active)received(e.data)}
  active.onerror=e=>{if(worker===active)stop('Reconstruction failed. '+e.message)}
  source=type
  options={cell:initial ? .015 : Number(input('resolution').value),maxDepth:Number(input('distance').value),robust:input('algorithm').value==='robust'}
  worker.postMessage({start:options})
  running=true
  lost=busy=early=droppedPause=reviewReady=manuallyMarked=false
  map.clear()
  pending.clear()
  viewer.clear()
  first=samples=result=undefined
  frameIndex=lastSample=drops=bytes=captureFPS=fpsFrames=0
  lastPose=start=fpsTime=performance.now()
  capped=false
  latency=[]
  probes=[]
  sampling={compared:0,mismatches:0,maxDeltaM:0}
  resolution=type==='demo'?'128×112':type==='replay'?frames[0].width+'×'+frames[0].height:''
  readings=[]
  endMessage=undefined
  input('reference').value=''
  if(type!=='replay')frames=[]
  display('mesh')
  measuring(false)
  metrics()
  text('title',type==='demo'?'Chair study':type==='replay'?'Depth replay':'Environment scan')
  text('source',type==='demo'?'SIMULATION':type==='live'?'WEBXR':'RECORDING')
  $('progress').hidden=type==='live'
  text('info',type==='demo'?'Synthetic depth frames · 58 cm seat width.':'All processing stays on this device.')
  if(type!=='live'){
    text('hint',type==='demo'?'Reconstructing example…':'Replaying capture…')
    tickReplay()
  }else{
    text('time','00:00');text('depth','—');text('liveStats','Starting')
    text('tracking','Move slowly from side to side');text('snapshot','Mark pass')
    disable('snapshot')
    text('show','Overlay on')
    viewer.setLive(true)
  }
}
function xrFrame(time:number,frame:XRFrame){
  if(!running||!session||!referenceSpace)return
  const now=performance.now()
  fpsFrames++
  if(now-fpsTime>1000){
    captureFPS=Math.round(fpsFrames*1000/(now-fpsTime));fpsFrames=0;fpsTime=now
    text('time',new Date(now-start).toISOString().slice(14,19))
  }
  if(session.visibilityState!=='visible'){interrupt();return}
  const pose=frame.getViewerPose(referenceSpace)
  if(!pose || pose.emulatedPosition || !pose.views[0]){interrupt();return}
  if(now-lastSample<95)return
  lastSample=now
  if(busy){drops++;return}
  const view=pose.views[0]
  const depth=frame.getDepthInformation(view)
  if(!depth){
    if(now-lastPose>800 && result?.triangles)interrupt()
    else if(!lost)text('tracking','Waiting for depth · Move slowly sideways')
    text('depth','—')
    return
  }
  lastPose=now
  const f=readFrame(time,view,depth,session.depthDataFormat)
  currentTime=time
  if(frameIndex++%10===0 && typeof depth.getDepthInMeters==='function'){
    const check=checkSampling(f,depth)
    sampling.compared+=check.compared
    sampling.mismatches+=check.mismatches
    sampling.maxDeltaM=Math.max(sampling.maxDeltaM,check.maxDeltaM)
  }
  resolution=f.width+'×'+f.height
  if(droppedPause)f.interrupted=true
  if(input('retain').checked){
    if(bytes+f.depth.byteLength<=40*1024**2 && frames.length<500){
      bytes+=f.depth.byteLength
      frames.push({...f,depth:f.depth.slice()})
    }else capped=true
  }
  busy=true
  sent=performance.now()
  worker!.postMessage({frame:f},[f.depth.buffer])
}
viewer.renderer.setAnimationLoop((time,frame)=>{
  if(frame && session){
    try{xrFrame(time,frame)}
    catch(e){stop('Capture interrupted. '+String(e))}
  }
  viewer.draw()
})
async function record(){
  if(session)return
  if(!window.isSecureContext || !navigator.xr){
    message('WebXR capture unavailable','Open this site over HTTPS in Chrome on an ARCore Depth phone. The synthetic scan and saved depth recordings work in the desktop viewer.')
    return
  }
  disable('record')
  try{
    const xr=await navigator.xr.requestSession('immersive-ar',{
      requiredFeatures:['depth-sensing','dom-overlay'],
      domOverlay:{root:$('overlay')},
      depthSensing:{usagePreference:['cpu-optimized'],dataFormatPreference:['luminance-alpha','float32']}
    })
    $('overlay').hidden=false
    viewer.renderer.xr.enabled=true
    session=xr
    await viewer.renderer.xr.setSession(xr)
    referenceSpace=viewer.renderer.xr.getReferenceSpace()??undefined
    if(!referenceSpace || xr.depthUsage!=='cpu-optimized')throw Error('CPU depth is unavailable.')
    xr.addEventListener('end',()=>{
      session=undefined
      referenceSpace=undefined
      finish(endMessage)
    },{once:true})
    referenceSpace.addEventListener('reset',interrupt)
    xr.addEventListener('visibilitychange',()=>{if(xr.visibilityState!=='visible')interrupt()})
    begin('live')
  }catch(e){
    if(session)await session.end().catch(()=>{})
    session=undefined
    viewer.renderer.xr.enabled=false
    $('overlay').hidden=true
    const denied=e instanceof DOMException && ['SecurityError','NotAllowedError'].includes(e.name)
    message(denied?'AR permission required':'Could not start AR',denied?'Allow AR and camera access in Chrome, then tap Record again.':'Use Android Chrome with Google Play Services for AR and WebXR depth support. '+String(e))
  }finally{disable('record',false)}
}
function replacing(fn:()=>void){
  if(unsaved)message('Replace this scan?','This will discard the current scan and its measurements. Save the model and any test frames you want to keep first.',()=>{unsaved=false;fn()})
  else fn()
}
$('record').onclick=()=>replacing(record)
$('stop').onclick=()=>stop()
$('overlay').addEventListener('beforexrselect',e=>e.preventDefault())
$('show').onclick=()=>{
  viewer.group.visible=!viewer.group.visible
  text('show',viewer.group.visible?'Overlay on':'Overlay off')
}
$('options').onclick=()=>settings.showModal()
$('demo').onclick=()=>{settings.close();replacing(()=>begin('demo'))}
$('save').onclick=()=>save(encodeFrames(frames),'depth.xrscan')
$('open').onclick=()=>input('file').click()
input('file').onchange=async()=>{
  const file=input('file').files?.[0]
  input('file').value=''
  if(!file)return
  settings.close()
  try{
    if(file.size>48*1024**2)throw Error('Recording exceeds 48 MB')
    const decoded=decodeFrames(await file.arrayBuffer())
    replacing(()=>{frames=decoded;resolution=frames[0].width+'×'+frames[0].height;begin('replay')})
  }catch(e){message('Could not read recording',String(e))}
}
$('replay').onclick=()=>replacing(()=>begin(source==='demo'?'demo':'replay'))
$('export').onclick=async()=>{
  disable('export')
  try{save(await exportModel(current().map.values()),early?'first-pass.glb':'scan.glb')}
  catch(e){message('Export failed',String(e))}
  finally{disable('export',!reviewReady)}
}
$('report').onclick=()=>{
  const report={source,options,resolution,views:result?.views,triangles:result?.triangles,firstPassViews:first?.views,
    lastRenderFPS:captureFPS,droppedFrames:drops,p95UpdateMs:p95(),frameHistoryCapped:capped,
    measurements:readings,centerDepthBeforeFusion:probes,webxrSamplingCheck:sampling,userAgent:navigator.userAgent}
  save(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}),'measurements.json')
}
begin('demo',true)
