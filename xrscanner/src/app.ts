import {outdated} from './fresh.ts'
import {journal} from './journal.ts'
import {Viewer,type Pick} from './viewer.ts'
import {Scene,type Object3D} from 'three'
import {GameCamera,Games} from './games.ts'
import {settle} from './relocate.ts'
import {Ground,type Changes} from './ground.ts'
import {invitation} from './room.ts'
import {checkSampling,compare,readFrame} from './frame.ts'
import type {Patch,Result,Options} from './fusion.ts'
import {Recording,replayBudget} from './recording.ts'
import {planReplay,sections,type Section} from './sections.ts'
import {closeRange,photoReferences} from './reference.ts'
import {detailId,replaceForeground} from './detail.ts'
import type {HullLog} from './objects.ts'
import {CameraRecorder} from './camera.ts'
import {review,overview} from './review.ts'
import {demoCount} from './demo.ts'
import {TrackingMessage} from './hud.ts'
import {exportModel} from './model.ts'

const $=(id:string)=>document.getElementById(id)!
const input=(id:string)=>$(id) as HTMLInputElement
const disable=(id:string,value=true)=>($(id) as HTMLButtonElement).disabled=value
const settings=$('settings') as HTMLDialogElement
const notice=$('notice') as HTMLDialogElement
function text(id:string,value:string){
  const el=$(id)
  if(el.textContent!==value)el.textContent=value
}
const icons:Record<string,string>={
  folder:'M2 6V4h7l2 3h11v13H2zm0 4h20',
  frames:'M3 4h18v16H3zM7 4v16M17 4v16M3 9h4m10 0h4M3 15h4m10 0h4',
  report:'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6m-6 4h6',
  zip:'M5 3h14v18H5zM11 3h2m-2 3h2m-2 3h2m-2 3h2v4h-2z',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.5',
  help:'M8.500 9a3.500 3.500 0 1 1 5.200 3Q12 13 12 15M12 18.500v.5',
  settings:'M3 6h4m4 0h10M3 18h10m4 0h4M7 3v6h4V3zM13 15v6h4v-6z',
  share:'M12 15V3m-5 5 5-5 5 5M6 11H3v10h18V11h-3',
  flag:'M5 22V3q4-2 7 0t8 0v11q-5 2-8 0t-7 0',
  skull:'M7 17a9 8 0 1 1 10 0v4H7zM8 11h2m4 0h2m-6 7v3m4-3v3',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  mesh:'m12 2 9 5v10l-9 5-9-5V7zm-9 5 9 5 9-5m-9 5v10',
  points:'M5 5h.8M12 5h.8M19 5h.8M5 12h.8M12 12h.8M19 12h.8M5 19h.8M12 19h.8M19 19h.8',
  layers:'m12 3 10 5-10 5L2 8zm-10 9 10 5 10-5M2 16l10 5 10-5',
  lift:'M3 4h18M12 4v5M7 9h10l-2 5H9zM12 14v3a2.500 2.500 0 1 1-2.500 2.500',
  frame:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  ruler:'M2 16 16 2l6 6L8 22zM6 12l3 3m0-6 2 2m1-5 3 3',
  replay:'M4 10a8 8 0 1 1 1 7M4 4v6h6',close:'M5 5l14 14m0-14L5 19',
  menu:'M4 6h16M4 12h16M4 18h16',back:'M20 12H4m7-7-7 7 7 7',
  games:'M6 6h12q3 0 4 11-1 4-6-1H8q-5 5-6 1Q3 6 6 6zm0 5h4M8 9v4m7-1h.1m2-2h.1',
  castle:'M3 21V7h3v2h2V7h3v2h2V7h3v2h2V7h3v14h-7v-5a2 2 0 0 0-4 0v5zM12 7V2h5l-2 1.5L17 5h-5',
  tower:'M6 21l1-10h10l1 10zM5 11V5h3v2h3V5h2v2h3V5h3v6M12 15v6',
  ramp:'M3 19h18V8zM5 8q5-6 10-3m0 0-3-2m3 2-2 3',
  ball:'M12 3a9 9 0 1 0 .1 0M12 8l4 3-1.5 5h-5L8 11zM12 3v5m9 3-5 0m2 7-3.5-2M6 18l3.5-2M3 11h5',
  target:'M12 4a8 8 0 1 0 .1 0M12 9a3 3 0 1 0 .1 0M12 1v5m0 12v5M1 12h5m12 0h5',
  ladder:'M4 20h5v-5h5v-5h5V5',
  sound:'M4 9v6h4l5 4V5L8 9zM16 9q2 3 0 6M19 6q4 6 0 12',
  buzz:'M8 3h8v18H8zM11 18h2M4.500 8v8M1.500 10v4M19.500 8v8M22.500 10v4',
  clock:'M12 3a9 9 0 1 0 .1 0M12 7v5l3 3',
  trail:'M3 18h7l4-9h7M3 13h4l4-9h10M18 16a3 3 0 1 0 .1 0',
  tank:'M4 14h16l1 4-2 2H5l-2-2zM8 14V9h7v5M15 11h7',
  paint:'M4 4h13v5H4zM17 6h3v6h-9v3M9 15h4v6H9z',
  vote:'M5 11h14v9H5zM8 11V4h8v7M10 7.500l1.500 1.500L14 6M9 14h6',
  glove:'M8 21h9v-4q3-2 3-7 0-7-7-7H9q-5 0-5 5 0 4 4 4h3M8 17h9M11 12q2-1 2-4',
  rally:'M5 21V4m0 1h14l-3 4 3 4H5M9 5v8m5-8v8',
  chute:'M3 11a9 8 0 0 1 18 0q-1.500-1.500-3 0-1.500-1.500-3 0-1.500-1.500-3 0-1.500-1.500-3 0-1.500-1.500-3 0-1.500-1.500-3 0M3 11l9 9 9-9M9 11l3 9 3-9',
  party:'M12 3l2.5 5.5 6 .6-4.5 4 1.300 5.900-5.300-3.100-5.300 3.100 1.300-5.900-4.500-4 6-.6z',
  train:'M4 16V8h9v8M13 5h7v11M4 16h16M6 8V4h3v4M7 16a2 2 0 1 0 .1 0M13 16a2 2 0 1 0 .1 0M18 16a2 2 0 1 0 .1 0',
  car:'M3 17V9h18v8zM5 9l2-5h10l2 5M5 17v3h2v-3m10 0v3h2v-3M6 13h1m10 0h1m-8-1v2m4-2v2'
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
const buildId=__SCANNER_BUILD__,version=__SCANNER_VERSION__
text('version','v'+version)
document.title='XR Scanner v'+version
text('buildId','Build '+buildId)
let session:XRSession|undefined, worker:Worker|undefined
let source:'demo'|'live'|'replay'='demo'
let options:Options, capture:Recording|undefined, camera:CameraRecorder|undefined
let replayRange:Section|undefined
let closeUp=false,refining=false,objectsChecked=false,photoObjects=0
let objectLog:HullLog|undefined
let objectFailure:string|undefined // why the object stage could not run
let refinement:{step:number,photos:number,appearance:string,triangles:number}|undefined
function setSections(recording:Recording){
  const parts=sections(recording)
  $('sections').hidden=parts.length<2
  $('section').replaceChildren(new Option('Auto · Most supported area','auto'),
    ...parts.map(({start,end},i)=>new Option('Section '+(i+1)+' · #'+start+'–'+(end-1),String(i+1))),
    new Option('All frames · Live alignment checks','all'))
  text('sectionInfo','Tracking interrupted. Replay can reconstruct one section at a time.')
}
let interrupted=false, restartPending=false, saving=false
let submitted:ReturnType<Recording['append']>
let preview=false,trianglesVisible=true
let purpose:'model'|'test'|'game'='model'
const emptyScene=new Scene()
// Games ask for their shaders when they start, not when a piece appears.
viewer.scene.userData.warm=(list:Object3D[])=>camera?.warm(viewer.renderer,viewer.scene,list)
const games=new Games(viewer.scene,playing=>liveView(playing?'playing':'lobby'),()=>purpose==='game')
let invite=invitation(location.hash)
if(invite)text('record','Join game in AR')
let gameCamera=new GameCamera()
let ground:Ground|undefined
let gamePose:number[]|undefined
let stillSince=0
let spareDepth:ArrayBuffer|undefined
// A renderer-process crash cannot be caught in JS. Leave only the last
// phase and counts in session storage for the user to see on reload.
const phaseKey='xrscanner.photoPhase'
function photoPhase(phase?:string){
  try{
    if(phase)sessionStorage.setItem(phaseKey,buildId+' · '+phase)
    else sessionStorage.removeItem(phaseKey)
  }catch{ /* Storage can be disabled. Capture errors still go to the UI. */ }
}
let photoStartupTimer=0
let previousPhase:string|null=null
try{previousPhase=sessionStorage.getItem(phaseKey)}catch{}
if(previousPhase){
  photoPhase()
  message('Photo session ended unexpectedly','Last recorded step — '+previousPhase+'. '+navigator.userAgent)
}
function captureFailed(reason:string){
  if(capture && source==='live')capture.info.failure=reason
  if(running && session)stop(reason)
  else message('Recording failed',reason)
}
function status(){
  if(!capture)return ''
  return (capture.info.droppedFrames?'Sampled · ':capture.info.truncated?'Full · ':'')+capture.length+' frames · '+capture.images+' photos · '+(capture.bytes/1024**2).toFixed(1)+' MiB'
}
let running=false, busy=false, frameIndex=0, start=0, lastSample=0, lastPose=0, lost=false
let drops=0, resolution='', referenceSpace:XRReferenceSpace|undefined, manuallyMarked=false
let result:Result|undefined, samples:Float32Array|undefined
let map=new Map<number,Patch>()
type Snapshot={map:Map<number,Patch>,views:number,triangles:number,cell:number,samples?:Float32Array}
let first:Snapshot|undefined, early=false, isolated=false
let picks:Pick[]=[]
let readings:{pass:string,views:number,meters:number,referenceCm:number|null,error:ReturnType<typeof compare>,picks:Pick[]}[]=[]
let latency:number[]=[], sent=0,reviewReady=false, unsaved=false
let probes:{timeMs:number,webxrM:number,mapM?:number,view:number}[]=[]
let currentTime=0
let sampling={compared:0,mismatches:0,maxDeltaM:0}
let droppedPause=false, pending=new Map<number,Patch>()
let captureFPS=0, fpsTime=0, fpsFrames=0
let exporting=false, mode='mesh'
const current=()=>early && first? first:{map,views:result?.views??0,triangles:result?.triangles??0,cell:result?.cell??options.cell,samples}
const isSupported=async()=>!!navigator.xr && await navigator.xr.isSessionSupported('immersive-ar').catch(()=>false)
isSupported().then(ok=>text('capability',ok?'AR available':'Viewer mode'))
const guide=()=>mode==='raw'?'Single depth frame · Original samples':mode==='points'?'Fused surface points':mode==='support'?'View count shows support, not accuracy':'Drag to orbit · Pinch or scroll to zoom'
const p95=()=>latency.length?[...latency].sort((a,b)=>a-b)[Math.ceil(latency.length*.95)-1]:0
function metrics(){
  const s=current()
  text('views',s.views.toLocaleString())
  const detail=isolated && mode!=='raw'?refinement:undefined
  text('tris',(detail?.triangles??s.triangles).toLocaleString())
  text('gridLabel',detail?'Detail grid':'Grid')
  text('grid',Math.round((detail?.step??s.cell)*1000)+' mm')
  disable('early',running||!first)
  disable('latest',running)
  disable('measure',running||!s.triangles)
  disable('export',exporting||!reviewReady||!s.triangles)
  // After a game there is no scan, but a log of the game.
  disable('report',running||!result&&!journal.any)
  text('reportLabel',result?'Save report':'Save game log')
  disable('replay',saving || running || (source!=='demo' && !capture?.length))
  disable('save',saving || !capture?.length)
  disable('open',saving)
  disable('demo',saving)
  disable('note',saving)
  disable('section',running || saving)
  disable('record',saving)
  const unavailable=purpose!=='test' || !capture?.length || source==='live' && running
  $('testDetails').hidden=$('review').hidden=$('save').hidden=unavailable
  $('passes').hidden=running || !first
  $('halt').hidden=source!=='replay'||!running
  $('replay').hidden=!$('halt').hidden
  text('captureInfo',status()+(source==='replay'?' · Recorded on '+(capture?.info.version?'v'+capture.info.version:capture?.info.build??'unversioned build'):'')+(capture?.info.failure?' · '+capture.info.failure:''))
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
  $('measurement').hidden=true
  $('measure').setAttribute('aria-pressed',String(active))
  $('measure').innerHTML=icon('ruler')+(active?'Cancel':'Measure')
  if(!running)text('hint',active?'Pick the first point':guide())
  updateError()
}
viewer.onPick=pick=>{
  if(!viewer.measuring || running)return
  picks.push(pick)
  viewer.markers(picks)
  if(picks.length===1){
    text('hint','Pick the second point')
    return
  }
  const meters=picks[0].point.distanceTo(pick.point)
  if(meters<.0001){measuring(true);return}
  readings.push({meters,views:current().views,pass:early?'First pass':'Latest',referenceCm:null,error:null,picks})
  viewer.measuring=false
  viewer.renderer.domElement.style.cursor='grab'
  $('measure').innerHTML=icon('ruler')+'Measure'
  $('measure').setAttribute('aria-pressed','false')
  $('measurement').hidden=false
  text('guide',picks.some(p=>p.spread<0)?'Includes an estimated silhouette. Hidden surfaces and contact points are uncertain.':
    Math.min(picks[0].views,pick.views)+'+ supporting views · Local depth spread up to '+(100*Math.max(picks[0].spread,pick.spread)).toFixed(1)+' cm. Spread is not accuracy.')
  text('hint','')
  updateError()
}
function display(value:string){
  const switchRaw=(value==='raw')!==(mode==='raw')
  mode=value
  if(mode==='points'||mode==='raw')measuring(false)
  viewer.display(mode)
  if(switchRaw && refinement && !early)showPass(isolated)
  $('legend').hidden=mode!=='support'
  for(const btn of document.querySelectorAll<HTMLElement>('[data-mode]'))btn.setAttribute('aria-pressed',String(btn.dataset.mode===mode))
  if(!running && !viewer.measuring && $('measurement').hidden)text('hint',guide())
}
document.querySelectorAll<HTMLElement>('[data-mode]').forEach(btn=>btn.onclick=()=>display(btn.dataset.mode!))
$('measure').onclick=()=>{
  if(mode==='points'||mode==='raw')display('mesh')
  measuring(!viewer.measuring)
}
$('again').onclick=()=>measuring(true)
$('dismiss').onclick=()=>measuring(false)
$('clear').onclick=()=>{readings=[];input('reference').value='';measuring(false)}
function fitLabel(toggle:boolean){
  $('focus').hidden=!toggle
  text('focus',isolated?'Show scene':'Show subject')
}
function showPass(focus:boolean){
  const s=current(),subject=s.map.get(detailId)
  isolated=!!subject && focus
  const patch=isolated && mode!=='raw'?subject:undefined
  viewer.replace(patch?[patch]:s.map.values(),s.samples)
  fitLabel(!!subject && mode!=='raw')
  viewer.fit(!!patch)
  metrics()
}
$('fit').onclick=()=>viewer.fit(isolated && mode!=='raw')
$('focus').onclick=()=>{
  measuring(false)
  showPass(!isolated)
}
function selectPass(value:boolean){
  early=value
  showPass(true)
  measuring(false)
}
$('early').onclick=()=>selectPass(true)
$('latest').onclick=()=>selectPass(false)
function snapshot(){
  if(!result?.triangles)return
  first={map:new Map(map),samples,triangles:result.triangles,views:result.views,cell:result.cell}
}
$('snapshot').onclick=()=>{
  snapshot()
  if(capture?.length)capture.info.markMs=currentTime-capture.packets[0].entry.time
  manuallyMarked=true
  text('snapshot','Marked ✓')
  disable('snapshot')
}

const tracking=new TrackingMessage()
function promptTracking(value:string,urgent=false){
  text('tracking',tracking.update(value,performance.now(),urgent))
}
let lastHud=0
function updateHud(now:number){
  if(now-lastHud<250)return
  lastHud=now
  const r=!lost && now-lastPose<500?result:undefined
  const elapsed=Math.floor((now-start)/1000)
  text('time',(elapsed>=3600?Math.floor(elapsed/3600)+':':'')+new Date(now-start).toISOString().slice(14,19))
  text('depth',r && r.center>0?r.center.toFixed(2):'—')
  text('liveFrames',String(capture?.length??0))
  text('storage',Math.round((capture?.bytes??0)/1024**2).toString())
  text('liveGrid',Math.round((result?.cell??options.cell)*1000)+' mm')
  if($('liveStats').hidden)return
  text('liveViews',String(result?.views??0))
  text('liveTris',Math.round((result?.triangles??0)/1000)+'k')
  text('photos',String(capture?.images??0))
  text('predicted',r?.predicted?r.predicted.toFixed(2):'—')
  text('sensor',resolution || '—')
  text('testStatus',capture?.info.droppedFrames?'Sampled':!capture?'Depth only':capture.images?'Camera on':'Starting')
}
function details(open:boolean){
  $('stats').setAttribute('aria-expanded',String(open))
  $('liveStats').hidden=!open
}
$('stats').onclick=()=>details($('liveStats').hidden)

function recoveryControls(show:boolean){
  $('resumeHere').hidden=!show
  $('snapshot').hidden=show
}
// Send the restart with a fresh pose, never with an in-flight frame or
// a Test-only sample skipped by the worker.
function restartTracking(){
  if(!running || !session || preview || restartPending)return
  if(purpose==='game' && (games.current || !worker))return
  restartPending=true
  droppedPause=busy
  lost=true
  menu(false)
  recoveryControls(false)
  if(purpose==='game'){
    ground=new Ground()
    map.clear()
    pending.clear()
    viewer.clear()
    samples=result=undefined
  }else{
    recordInterruption('manual restart')
    promptTracking('Restarting tracking · Move slowly',true)
  }
}
$('resumeHere').onclick=$('restartTracking').onclick=restartTracking
function recordInterruption(reason:string){
  if(capture && capture.info.interruptions.length>=2400)capture.info.interruptions.shift()
  capture?.info.interruptions.push({time:performance.now(),reason})
}
function trackingLost(){
  if(restartPending)return
  lost=true
  if(purpose==='game'){
    // Keep active game contacts. Only a lobby can start over here.
    restartTracking()
    return
  }
  recoveryControls(true)
  promptTracking('Checking alignment · Restart may shift the model',true)
}
function interrupt(reason='pose unavailable'){
  if(!running || source!=='live' || interrupted)return
  if(session?.visibilityState==='hidden')games.current?.trackingLost()
  recordInterruption(reason)
  interrupted=true
  droppedPause=busy
  if(purpose!=='game')worker?.postMessage({interrupt:true})
  trackingLost()
  text('depth','—');text('predicted','—')
}
function finish(reason?:string){
  refining=false
  running=false
  worker?.terminate()
  worker=undefined
  busy=false
  if(camera){
    clearTimeout(photoStartupTimer)
    photoPhase()
    if(purpose==='test' && capture && !capture.length && !capture.info.failure)capture.info.failure='Stopped before receiving any camera and depth pairs.'
  }
  camera?.dispose()
  camera=undefined
  if(purpose==='model' && source!=='demo'){
    // The correction pass has consumed its temporary inputs. No archive
    // or replay controls remain for a Model session.
    capture=undefined
    text('title','Environment scan')
  }
  $('overlay').hidden=true
  $('progress').hidden=true
  viewer.setLive(false)
  viewer.display('mesh')
  display('mesh')
  if(refinement)showPass(true)
  else viewer.fit()
  reviewReady=true
  metrics()
  if(source==='live'){
    unsaved=!!map.size||!!capture?.length
    if(capture){
      setSections(capture)
      capture.info.diagnostics=report()
      if(capture.info.failure)message('Recording failed',capture.info.failure)
      const done=capture
      Promise.all(done.packets.map(p=>p.pending)).then(()=>{if(done===capture)metrics()})
    }
  }
  const threads=result?.threads&&result.threads>1?' on '+result.threads+' threads':''
  const detail=source==='demo'?'Synthetic scan · Seat width 58 cm, seat height 49 cm · '+p95().toFixed(0)+' ms p95 update'+threads+'.':
    'Depth '+resolution+' · '+drops+' skipped · '+p95().toFixed(0)+' ms p95 update'+threads+'.'+
    (options.depthScale?' Depth scaled ×'+options.depthScale.toFixed(3)+' to match the photos.':'')+
    (options.photoPoints?' Depth corrected with '+(options.photoPoints.length/3).toLocaleString()+' photo points.':'')+
    (photoObjects?' '+photoObjects+(photoObjects===1?' object':' objects')+' rebuilt from photo outlines.':'')+
    (objectFailure?' Objects were not checked against the photos ('+objectFailure+'). Replay to try again.':'')
  const warning=sampling.compared && sampling.mismatches/sampling.compared>.1?' Depth lookup disagrees with WebXR. Check the report before trusting measurements.':''
  const focus=refinement?(refinement.photos?' Subject estimated from depth and photos.':' Depth-only estimate may miss openings.')+
    ' Download the subject alone or the full scene.':''
  const rolling=capture?.info.droppedFrames?' ZIP retains '+capture.length+' samples across the scan.':''
  const grid=result && result.cell!==options.cell?' Grid expanded to '+Math.round(result.cell*1000)+' mm.':''
  text('info',detail+focus+warning+grid+rolling+(capture?.info.truncated?' Test buffer full. Only initial frames retained.':''))
  text('hint',reason || (map.size?guide():'No confirmed surfaces. Move slowly across the scene and try again.'))
}
function stop(reason?:string){
  if(!running)return
  if(session){
    running=false
    endMessage=reason
    session.end().catch(()=>{if(session)message('Exit AR','Close the AR session using the browser controls.')})
  }else if(worker && result && !refining && (!reason || reason==='Replay stopped')){
    // During replay preparation the worker has no fusion map to flush yet.
    const active=worker
    running=false
    void flushMesh(active).then(()=>{if(worker===active)finish(reason)})
  }else finish(reason)
}
let endMessage:string|undefined
// The worker meshes on a display cadence (worker.ts): ask it to mesh the
// remaining changed blocks before the mesh is refined, rescaled or kept.
let flushed:(()=>void)|undefined
function flushMesh(active:Worker){
  return new Promise<void>(resolve=>{flushed=resolve;active.postMessage({flush:true})})
}
function applyPatches(r:Result){
  if(source==='live' && lost){
    for(const patch of r.patches)pending.set(patch.id,patch)
    return
  }
  for(const patch of r.patches){
    if(patch.positions.length)map.set(patch.id,patch)
    else map.delete(patch.id)
  }
  if((source!=='live' || viewer.terrainActive) && (r.patches.length || r.points))viewer.update(r.patches,r.points)
  samples=r.points??samples
  if(result)Object.assign(result,{triangles:r.triangles,cell:r.cell,evicted:r.evicted,blocks:r.blocks,views:r.views})
  else result=r
}
async function refine(active:Worker){
  if(source==='live' && capture){
    await Promise.all(capture.packets.map(p=>p.pending))
    if(worker!==active)return
  }
  // Never replace a live scan with a second pass from an incomplete ZIP.
  if(source==='live' && (capture?.info.droppedFrames || result?.evicted)){finish(endMessage);return}
  if(!options.consistency || !result?.triangles || endMessage || pending.size || lost ||
      source==='replay' && !closeUp){concluded(active);return}
  refining=running=true
  $('overlay').hidden=true
  text('hint','Checking close-up views…')
  try{
    let range:Section|undefined
    if(source==='live' && capture?.images && sections(capture).length===1){
      const plan=await planReplay(capture,options.maxDepth)
      if(closeRange(plan.references))range=plan
    }
    const photos=capture && range?await photoReferences(capture,range,()=>worker===active):undefined
    if(worker===active)active.postMessage({refine:true,photos},photos?.flatMap(f=>[f.depth.buffer,f.colors!.buffer,f.gray!.data.buffer,...(f.gray!.color?[f.gray!.color.buffer]:[])])??[])
  }catch{if(worker===active)finish('Close-up processing failed. Kept the depth mesh.')}
}
// After a live scan or a replay's first pass, the recorded photos give the
// depth scale the poses agree with for the fused mesh (scale.ts) and the
// geometry the depth missed (mvs.ts). Either fuses the recording again,
// with every depth map scaled and corrected.
async function concluded(active:Worker){
  const live=source==='live'
  if(options.photoPoints && !objectsChecked && !endMessage && options.consistency && capture?.images && !capture.info.truncated && map.size &&
      source==='replay' && replayRange){
    objectsChecked=true
    void objects(active,replayRange)
    return
  }
  if(endMessage || !options.consistency || options.depthScale || options.photoPoints || !capture?.images || capture.info.truncated || !map.size ||
      (live?lost || pending.size || sections(capture).length!==1:source!=='replay' || !replayRange)){
    finish(endMessage)
    return
  }
  refining=running=true
  text('hint','Checking depth against photos…')
  try{
    const range=replayRange??await planReplay(capture,options.maxDepth)
    if(worker!==active)return
    const photos=await photoReferences(capture,range,()=>worker===active)
    if(worker!==active)return
    const parts=[...map.values()].map(p=>p.positions),positions=new Float32Array(parts.reduce((n,a)=>n+a.length,0))
    let o=0
    for(const a of parts){positions.set(a,o);o+=a.length}
    active.postMessage({scale:positions,photos},[positions.buffer,...photos.flatMap(f=>[f.depth.buffer,f.colors!.buffer,f.gray!.data.buffer,...(f.gray!.color?[f.gray!.color.buffer]:[])])])
  }catch{if(worker===active)finish()}
}
// After the second pass: hulls of the objects the depth missed, from their
// photo silhouettes (objects.ts), each kept where it explains the photos.
async function objects(active:Worker,range:Section){
  refining=running=true
  text('hint','Checking objects against photos…')
  try{
    const photos=await photoReferences(capture!,range,()=>worker===active)
    if(worker!==active)return
    active.postMessage({objects:[...map.values()],photos},photos.flatMap(f=>[f.depth.buffer,f.colors!.buffer,f.gray!.data.buffer,...(f.gray!.color?[f.gray!.color.buffer]:[])]))
  }catch{if(worker===active)finish()}
}
// Fuse the recording again with every depth map scaled and corrected. A
// live scan becomes a replay of its own recording: close the camera first
// and keep the live diagnostics and the unsaved warning.
function rescale(depthScale:number|undefined,photoPoints:Float32Array|undefined){
  if(source==='live'){
    clearTimeout(photoStartupTimer)
    photoPhase()
    camera?.dispose()
    camera=undefined
    $('overlay').hidden=true
    viewer.setLive(false)
    if(capture && purpose==='test'){
      capture.info.diagnostics=report()
      setSections(capture)
    }
    unsaved=true
  }
  begin('replay',false,depthScale,photoPoints)
}
async function tickReplay(){
  if(!running || !worker)return
  const active=worker
  const count=source==='demo'?demoCount:replayRange!.end
  if(frameIndex===count){
    if(source==='replay' && input('loop').checked){
      window.setTimeout(()=>{if(worker===active && running)begin('replay')},500)
    }else{
      await flushMesh(active)
      if(worker!==active)return
      if(source==='replay')await refine(active)
      else finish()
    }
    return
  }
  try{
    const frame=source==='demo'?undefined:await capture!.frame(frameIndex)
    if(active!==worker||!running)return
    sent=performance.now()
    currentTime=frame?.time??frameIndex*100
    if(frame)active.postMessage({frame},[frame.depth.buffer])
    else active.postMessage({demo:frameIndex})
    frameIndex++
    const from=replayRange?.start??0
    ;($('progress').firstElementChild as HTMLElement).style.width=100*(frameIndex-from)/(count-from)+'%'
  }catch(e){if(active===worker)stop('Replay failed. '+String(e))}
}
async function prepareReplay(active:Worker){
  try{
    const choice=input('section').value
    const {start,end,section,references}=await planReplay(capture!,options.maxDepth,choice)
    if(worker!==active || !running)return
    replayRange={start,end}
    const longWalk=capture!.packets.slice(start,end).some(({entry})=>entry.pose.slice(12,15).some(x=>Math.abs(x)>300*options.cell*8))
    closeUp=!longWalk && !!options.consistency && closeRange(references)
    const photos=closeUp?await photoReferences(capture!,replayRange,()=>active===worker):[]
    if(worker!==active || !running)return
    frameIndex=start
    text('sectionInfo',section?'Showing section '+section+' · Frames #'+start+'–'+(end-1)+'. Other sections remain in the ZIP.':'Using all frames with live alignment checks.')
    text('hint','Replaying capture…')
    if(longWalk)active.postMessage({start:options,live:true})
    else active.postMessage({start:options,references,photos},[...references.map(f=>f.depth.buffer),
      ...photos.flatMap(f=>[f.depth.buffer,f.colors!.buffer,f.gray!.data.buffer,...(f.gray!.color?[f.gray!.color.buffer]:[])])])
    tickReplay()
  }catch(e){if(worker===active)stop('Replay failed. '+String(e))}
}
function received(r:Result){
  if(!running || refining){
    if(source==='live' && busy){busy=false;applyPatches(r)}
    return
  }
  busy=false
  if(source==='live' && submitted){
    const {state,views,triangles,center,predicted,vetoed}=r
    submitted.outcome={state,views,triangles,center,predicted,vetoed}
  }
  if(source==='live' && lost && !droppedPause && (r.state==='ok' || r.state==='move' || (!r.views && r.state!=='lost'))){
    lost=false
    recoveryControls(false)
    promptTracking('Tracking resumed',true)
  }
  if(source==='live' && (droppedPause || r.state==='lost' || lost)){
    droppedPause=false
    if(purpose!=='game' || games.current)for(const patch of r.patches)pending.set(patch.id,patch)
    trackingLost()
    return
  }
  if(pending.size){
    r.patches=[...pending.values(),...r.patches]
    pending.clear()
  }
  result=r
  if(purpose==='test' && r.state==='ok' && r.center>0 && probes.length<12000){
    probes.push({timeMs:currentTime,webxrM:r.center,mapM:r.predicted,view:r.views})
  }
  applyPatches(r)
  if(latency.length>=2400)latency.splice(0,1200)
  latency.push(performance.now()-sent)
  if(!first && purpose!=='game' && r.triangles && r.views>=8)snapshot()
  if(source==='live' && !games.current){
    promptTracking(r.state==='stabilizing'?'Depth settling · Move slowly':
      r.state==='unstable'?'Checking depth · Move slowly':
      r.state==='waiting' || !r.views?'Waiting for depth · Move sideways':
      r.state==='move' || !r.triangles?'Move slowly to a new viewpoint':'Scanning')
    disable('snapshot',manuallyMarked||!r.triangles)
  }else if(source!=='live'){
    if(r.views===2 || r.views===8)viewer.fit()
    if(r.state==='lost')text('hint','Replay · Checking alignment')
    metrics()
    tickReplay()
  }
}
function begin(type:typeof source,initial=false,depthScale?:number,photoPoints?:Float32Array){
  worker?.terminate()
  const active=new Worker(new URL('./worker.js?v='+buildId,import.meta.url),{type:'module'})
  worker=active
  active.onmessage=e=>{
    if(worker!==active)return
    if(e.data.build!==buildId){
      const reason='Scanner and reconstruction worker builds differ. Reload the page before recording.'
      if(type==='live')captureFailed(reason)
      else{stop(reason);message('Update required',reason)}
      return
    }
    if(ground && 'changes' in e.data){
      spareDepth=e.data.spare
      // Deltas may arrive during a tracking pause. Keep them unless this
      // world was explicitly reset while the frame was in flight.
      busy=false
      if(!restartPending){
        const {changes,...stats}=e.data as Result & {changes:Changes}
        ground.apply(changes)
        games.learn(ground,changes)
        result=stats
        if(!interrupted)lost=false
      }
      return
    }
    if('download' in e.data){
      text('hint','Downloading the object model (first time only, '+Math.round(e.data.bytes/1e6)+' MB)… '+Math.floor(100*e.data.download)+' %')
      if(e.data.download>=1)text('hint','Checking objects against photos…')
      return
    }
    if('hulls' in e.data){
      let changed=false
      objectLog=e.data.log
      objectFailure=e.data.failed
      for(const mesh of e.data.hulls as Patch[]){
        const change=replaceForeground(map,mesh,result?.cell??options.cell)
        if(!change)continue
        if(mesh.id===detailId)refinement=objectLog?.subject
        changed=true
        photoObjects++
        if(result)result.triangles=change.triangles
      }
      if(changed)viewer.replace(map.values(),samples)
      finish()
      return
    }
    if('scaled' in e.data){
      const points:Float32Array|undefined=e.data.points?.length?e.data.points:undefined
      if(e.data.scaled || points)rescale(e.data.scaled,points)
      else finish()
      return
    }
    if(e.data.flushed){
      applyPatches(e.data)
      const resolve=flushed
      flushed=undefined
      resolve?.()
      return
    }
    if(e.data.done){
      if(e.data.detail && result){
        const {mesh,step,photos}=e.data.detail
        const change=replaceForeground(map,mesh,result.cell)
        if(change){
          result.triangles=change.triangles
          refinement={step,photos,appearance:e.data.detail.appearance,triangles:mesh.positions.length/9}
        }
      }
      concluded(active)
    }else received(e.data)
  }
  active.onerror=e=>{
    if(worker!==active)return
    if(purpose==='game' && games.current?.position()){
      // A stopped scanner can no longer extend the world. The existing
      // terrain and XR rendering loop are independent of the worker.
      active.terminate()
      worker=undefined
      busy=false
      console.warn('Playing on the last known terrain.',e.message)
    }else stop('Reconstruction failed. '+e.message)
  }
  source=type
  options={cell:initial ? .015 : Number(input('resolution').value),maxDepth:Number(input('distance').value),robust:input('algorithm').value!=='simple',consistency:input('algorithm').value==='robust',depthScale,photoPoints}
  options.adaptive=type!=='demo'
  ground=type==='live' && purpose==='game'?new Ground():undefined
  gamePose=undefined
  replayRange=undefined
  if(type!=='replay')worker.postMessage({start:options,live:type==='live',game:!!ground})
  closeUp=refining=objectsChecked=false
  photoObjects=0
  objectLog=undefined
  objectFailure=undefined
  refinement=undefined
  isolated=false
  fitLabel(false)
  running=true
  lost=busy=early=droppedPause=reviewReady=manuallyMarked=false
  map.clear()
  pending.clear()
  viewer.clear()
  first=samples=result=undefined
  frameIndex=lastSample=drops=captureFPS=fpsFrames=0
  lastPose=start=fpsTime=performance.now()
  interrupted=restartPending=false
  gameCamera=new GameCamera()
  recoveryControls(false)
  submitted=undefined
  latency=[]
  probes=[]
  sampling={compared:0,mismatches:0,maxDeltaM:0}
  resolution=type==='demo'?'128×112':type==='replay'?capture!.packets[0].entry.width+'×'+capture!.packets[0].entry.height:''
  readings=[]
  endMessage=undefined
  input('reference').value=''
  if(type!=='replay'){
    capture=undefined
    input('loop').checked=false
  }
  // Only multi-view Model needs temporary inputs for the second fusion
  // pass. Test also records skipped frames and diagnostic metadata.
  if(type==='live' && (purpose==='test' || purpose==='model' && options.consistency && camera?.available)){
    const budget=replayBudget((navigator as Navigator & {deviceMemory?:number}).deviceMemory)
    capture=new Recording({options,build:buildId,version,previousPhotoPhase:previousPhase??undefined,created:new Date().toISOString(),browser:navigator.userAgent,
      depthType:(session as XRSession & {depthType?:string}).depthType,requestedDepthType:input('depthtype').value,requestedColor:true,
      interruptions:[],truncated:false,budgetMiB:purpose==='test'?budget:Math.min(budget,128)},purpose==='model')
    if(camera){
      const live=capture,modelOnly=purpose==='model'
      capture.info.photoPolicy='WebXR base layer, at most 4 JPEGs/s, 512 px long edge, one outstanding image'
      capture.onPhotoError=reason=>{
        if(modelOnly){if(capture===live)capture=undefined;return}
        if(capture===live && source==='live')captureFailed(reason)
        else message('Previous photo recording failed',reason)
      }
    }
  }
  input('note').value=capture?.info.note??''
  display('mesh')
  measuring(false)
  metrics()
  text('title',type==='demo'?'Demo chair':type==='replay'?'Depth replay':'Environment scan')
  $('progress').hidden=type==='live'
  text('info',type==='demo'?'Synthetic depth frames · 58 cm seat width.':'All processing stays on this device.')
  if(type!=='live'){
    ;($('progress').firstElementChild as HTMLElement).style.width='0%'
    text('hint',type==='demo'?'Reconstructing example…':'Checking tracking sections…')
    if(type==='demo')tickReplay()
    else prepareReplay(active)
  }else{
    details(false)
    lastHud=-Infinity
    updateHud(start)
    promptTracking('Move slowly from side to side',true)
    text('snapshot','Mark pass')
    disable('snapshot')
    viewer.setLive(true)
    trianglesVisible=!ground
    liveView(purpose==='game'?'lobby':'scanning')
    if(camera)viewer.renderer.xr.enabled=false
  }
}
// WebXR may temporarily deny access to a pose or depth buffer. Treat
// that sample like a missing one during play, without masking other errors.
function gameSample<T>(read:()=>T){
  try{return read()}
  catch(e){
    if((purpose==='game' || games.current) && e instanceof DOMException && e.name==='InvalidStateError')return null
    throw e
  }
}
let blindfold=false,failedGlimpses=0
function xrFrame(time:number,frame:XRFrame,pose:XRViewerPose|null|undefined){
  if(!running||!session||!referenceSpace)return
  const now=performance.now()
  fpsFrames++
  if(now-fpsTime>1000){
    captureFPS=Math.round(fpsFrames*1000/(now-fpsTime));fpsFrames=0;fpsTime=now
  }
  if(!games.current){
    updateHud(now)
    if($('overlay').classList.contains('lobby'))text('terrainStatus',!worker?'Scanner offline · Playing on saved terrain':lost?'Waiting for tracking':
      (ground?.size??result?.triangles)?'Scanning terrain · Choose a game':'Point at the ground and move sideways')
  }
  if(session.visibilityState!=='visible'){interrupt('hidden');return}
  if(purpose==='game' && !worker)return
  if(!pose || pose.emulatedPosition || !pose.views[0]){interrupt();return}
  // Just after a jump only a guess says where the phone is. A look around takes
  // a moment, and without one it has to do.
  if(gameCamera.astray && (now-gameCamera.astray>4000 || !ground || !camera?.available || blindfold || !games.current))gameCamera.astray=0
  const astray=gameCamera.astray>0
  if(ground){
    if(busy || now-lastSample<48)return
    const p=gameCamera.transform.matrix,q=gamePose
    // Follow walking motion at up to 20 Hz. Back off when the phone
    // settles, but keep sampling for dynamic objects and new contacts.
    if(!astray && q && ground.size && (p[12]-q[12])**2+(p[13]-q[13])**2+(p[14]-q[14])**2<.018**2 &&
      (p[8]-q[8])**2+(p[9]-q[9])**2+(p[10]-q[10])**2<.025**2){
      // Held still for a while there is little new to see, and in a menu
      // nothing depends on it. Depth costs battery and heat.
      stillSince||=now
      if(now-lastSample<(games.current?.resting()?600:now-stillSince>4000?300:155))return
    }else stillSince=0
  }else if(now-lastSample<95)return
  lastSample=now
  if(busy){
    drops++
    if(purpose!=='test' || !capture || capture.info.truncated)return
  }
  const view=pose.views[0]
  const depth=gameSample(()=>frame.getDepthInformation(view))
  if(!depth){
    if(purpose==='game' && games.current?.position())return
    if(now-lastPose>800 && result?.triangles)interrupt('depth unavailable')
    else if(!lost)promptTracking('Waiting for depth · Move sideways')
    return
  }
  lastPose=now
  const f=readFrame(time,view,depth,session.depthDataFormat,ground?256*192:Infinity,ground?spareDepth:undefined)
  spareDepth=undefined
  if(ground)gamePose=f.pose=gameCamera.transform.matrix.slice()
  if(purpose==='test' && frameIndex++%10===0 && typeof depth.getDepthInMeters==='function'){
    const check=checkSampling(f,depth)
    sampling.compared+=check.compared
    sampling.mismatches+=check.mismatches
    sampling.maxDeltaM=Math.max(sampling.maxDeltaM,check.maxDeltaM)
  }
  resolution=f.width+'×'+f.height
  if(astray && games.current?.glance(now,true) || ground && camera?.available && !blindfold && !astray && games.current?.glance(now,false)){
    // Phones know a room by what it looks like, each other's place in it and
    // their own after a jump. Without camera access they go by its shape alone.
    const playing=games.current!,shot={...f,depth:f.depth.slice()},{epoch}=gameCamera
    playing.recalled=at=>{
      if(epoch!==gameCamera.epoch || !gameCamera.astray)return
      if(at)gameCamera.correct(at)
      else if(at===false)gameCamera.astray=0
    }
    try{
      camera!.glimpse(viewer.renderer,view)?.then(p=>playing.see(p,shot,astray)).catch(()=>{if(++failedGlimpses>4)blindfold=true})
    }catch{blindfold=true}
  }
  // What depth says from a wrong place would only smear the scan.
  if(astray && now-gameCamera.astray<1500 || gameCamera.gliding)return
  if(interrupted){f.interrupted=true;interrupted=false}
  if(restartPending && !busy){
    f.restart=f.interrupted=true
    restartPending=lost=false
  }
  if(capture && !capture.info.truncated){
    const ready=!camera || f.depth.some(z=>z>0 && Number.isFinite(z))
    if(camera && !capture.images && ready)photoPhase('First camera image requested')
    let shot:ReturnType<CameraRecorder['capture']>
    try{if(ready)shot=camera?.capture(viewer.renderer,view,time)}
    catch(e){
      if(purpose==='test')throw e
      capture=undefined
    }
    if(shot && !capture?.images)photoPhase('First photo readback queued')
    else if(camera && capture && capture.length%20===0)photoPhase('Recording · '+status())
    const entry=capture?.append(f,depth.data,session.depthDataFormat??'luminance-alpha',depth.rawValueToMeters,
      !busy,shot?.photo,purpose==='test'?shot?.cameraSize:undefined,purpose==='test'?screen.orientation?.angle:undefined)
    if(purpose==='model' && capture?.info.droppedFrames)capture=undefined
    if(!busy)submitted=purpose==='test'?entry:undefined
  }else if(!busy)submitted=undefined
  if(busy)return
  currentTime=time
  busy=true
  sent=performance.now()
  worker!.postMessage({frame:f,focus:ground?games.interests():undefined},[f.depth.buffer])
}
// Scans draw through the camera recorder's XRWebGLLayer and XR callback
// (photoFrame); the page loop only draws the viewer outside AR.
viewer.renderer.setAnimationLoop(()=>{
  if(!camera)viewer.draw()
})
function photoFrame(time:number,frame:XRFrame){
  if((!preview && !running)||!session||!camera||!referenceSpace)return
  try{
    const space=referenceSpace
    const pose=gameSample(()=>frame.getViewerPose(space))
    if(preview){
      const view=pose?.views[0]
      if(view)camera.draw(viewer.renderer,emptyScene,view)
      session.requestAnimationFrame(photoFrame)
      return
    }
    const active=games.current,standalone=purpose==='game'
    const visible=session.visibilityState==='visible'
    const view=pose?.views[0]
    const playing=standalone || !!active
    const tracked=playing && visible && gameCamera.update(pose?.emulatedPosition?undefined:view,standalone,view && ((moved,held,gap)=>{
      if(!ground?.size)return
      const depth=gameSample(()=>frame.getDepthInformation(view))
      return depth?settle(readFrame(time,view,depth,session!.depthDataFormat,64*48),ground,moved,held,gap):undefined
    }))
    if(playing && !visible)gameCamera.tracked=false
    // Never feed a held pose to fusion. Model and Test still record actual
    // tracking interruptions, independently of the Playground display.
    if(!standalone || tracked || !visible)xrFrame(time,frame,pose)
    if(!running)return
    if(playing && session.visibilityState!=='hidden' && gameCamera.ready){
      // The game clock and controls depend on display frames, not on new
      // depth data or successful alignment with the previous scan.
      if(active)games.frame(time,gameCamera,ground??map,result?.cell??options.cell)
      if(ground)viewer.drawGround(time,ground,gameCamera.transform.matrix)
      camera.draw(viewer.renderer,viewer.scene,tracked?view:undefined,gameCamera.transform.matrix)
    }else if(!playing && view){
      camera.draw(viewer.renderer,viewer.scene,view)
    }
    session.requestAnimationFrame(photoFrame)
  }catch(e){
    if(preview){void session.end();message('AR preview failed',String(e))}
    else captureFailed('Photo recording stopped. '+String(e))
  }
}
viewer.renderer.domElement.addEventListener('webglcontextlost',()=>{
  if(preview)void session?.end()
  else if(session && running)captureFailed('WebGL context lost during recording.')
})
async function record(){
  if(session)return
  if(!window.isSecureContext || !navigator.xr){
    message('WebXR capture unavailable','Open this site over HTTPS in Chrome on an ARCore Depth phone. The synthetic scan and saved depth recordings work in the desktop viewer.')
    return
  }
  disable('record')
  photoPhase('Requesting camera and depth session')
  try{
    const xr=await navigator.xr.requestSession('immersive-ar',{
      requiredFeatures:['depth-sensing','dom-overlay'],optionalFeatures:['camera-access'],
      domOverlay:{root:$('overlay')},
      // Raw depth skips the runtime's smoothing (WebXR Depth Sensing,
      // depthTypeRequest; Chrome for Android since 139). The session's
      // depthType says which one the runtime chose, null if it ignored it.
      depthSensing:{usagePreference:['cpu-optimized'],dataFormatPreference:['luminance-alpha','float32'],depthTypeRequest:[input('depthtype').value as XRDepthType]}
    })
    if(running)finish()
    session=xr
    photoPhase('Preparing base layer')
    const gl=viewer.renderer.getContext()
    await gl.makeXRCompatible()
    referenceSpace=await xr.requestReferenceSpace('local')
    camera=new CameraRecorder(xr,gl)
    if(!referenceSpace || xr.depthUsage!=='cpu-optimized')throw Error('CPU depth is unavailable.')
    xr.addEventListener('end',()=>{
      session=undefined
      referenceSpace=undefined
      $('overlay').hidden=true
      clearTimeout(photoStartupTimer)
      if(preview){
        preview=false
        camera?.dispose()
        camera=undefined
        photoPhase()
        viewer.resize()
        return
      }
      games.close()
      if(purpose==='game'){
        ground=undefined
        map.clear();pending.clear()
        samples=result=first=undefined
        viewer.clear()
        finish(endMessage || 'Game ended')
        text('title','XR Scanner')
        text('info','Game terrain cleared. Start a new session to scan a model.')
        return
      }
      showTriangles(true)
      const active=worker
      if(active && !refining)void flushMesh(active).then(()=>{if(worker===active)void refine(active)})
      else finish(endMessage)
    },{once:true})
    referenceSpace.addEventListener('reset',()=>{if(!preview)interrupt('reference space reset')})
    xr.addEventListener('visibilitychange',()=>{if(!preview && xr.visibilityState!=='visible')interrupt('hidden')})
    preview=true
    photoPhase()
    input('gameMode').checked=true
    text('driveHelp',invite?'Start to join the invited Playground. Share your vehicle pose and game actions with the room. Scan the same objects as the host.':'Scan a play area, then choose a game. No recording or export.')
    disable('testMode',!camera.available)
    text('scanHelp',camera.available?'Scan a 3D model for GLB download. The grid adapts as the scan grows.':'Depth-only model. Test needs camera access.')
    $('overlay').className='preview'
    $('overlay').hidden=false
    xr.requestAnimationFrame(photoFrame)
  }catch(e){
    if(session)await session.end().catch(()=>{})
    photoPhase()
    camera?.dispose()
    camera=undefined
    referenceSpace=undefined
    session=undefined
    viewer.renderer.xr.enabled=false
    $('overlay').hidden=true
    const denied=e instanceof DOMException && ['SecurityError','NotAllowedError'].includes(e.name)
    const requirements='Scanning requires CPU depth and the AR overlay.'
    message(denied?'AR permission required':'Could not start AR',requirements+' '+String(e))
  }finally{disable('record',false)}
}
function replacing(fn:()=>void){
  if(unsaved)message('Replace this scan?','This will discard the current scan and its measurements. Save the model and any test frames you want to keep first.',()=>{if(fn!==record)unsaved=false;fn()})
  else fn()
}
$('record').onclick=()=>replacing(record)
$('cancelPreview').onclick=()=>{if(preview)void session?.end()}
$('start').onclick=()=>{
  if(!preview || !session)return
  const xr=session
  preview=false
  unsaved=false
  purpose=input('gameMode').checked?'game':input('testMode').checked?'test':'model'
  if(purpose!=='game')photoPhase('Waiting for first depth frame')
  begin('live')
  if(purpose==='game' && invite){
    games.join(invite)
    invite=undefined
    history.replaceState(null,'',location.pathname+location.search)
    text('record','Enter AR')
  }
  if(purpose==='test')photoStartupTimer=window.setTimeout(()=>{
    if(session===xr && running && !capture?.images)captureFailed('No camera and depth pair received within 12 seconds.')
  },12000)
}
$('stop').onclick=()=>stop()
$('overlay').addEventListener('beforexrselect',e=>e.preventDefault())
function toggleState(id:string,on:boolean){
  $(id).setAttribute('aria-pressed',String(on))
  $(id).querySelector('span')!.textContent=on?'On':'Off'
}
function showTriangles(show:boolean,occlude=false){
  if(ground)viewer.showGround(show,occlude)
  else viewer.setTerrain(show,occlude,map.values(),samples)
  toggleState('driveDebug',!!games.current && show)
  toggleState('driveOcclusion',occlude)
  toggleState('show',trianglesVisible)
  toggleState('gameMesh',trianglesVisible)
}
function menu(open:boolean){
  $('liveMenu').hidden=!open
  $('menu').setAttribute('aria-expanded',String(open))
}
function liveView(state:'scanning'|'lobby'|'playing'){
  $('gameMesh').querySelector('bdi')!.textContent=ground?'Terrain points':'Triangles'
  $('driveDebug').querySelector('bdi')!.textContent=ground?'Debug points':'Debug triangles'
  $('overlay').className=state
  $('overlay').classList.toggle('testing',purpose==='test')
  $('overlay').classList.toggle('gameOnly',purpose==='game')
  text('leaveGames',purpose==='game'?'End session':'Back to scan')
  menu(false)
  details(false)
  text('shareStatus','')
  showTriangles(state!=='playing' && trianglesVisible)
}
$('menu').onclick=()=>menu($('liveMenu').hidden)
$('games').onclick=()=>liveView('lobby')
$('leaveGames').onclick=()=>purpose==='game'?stop():liveView('scanning')
$('show').onclick=$('gameMesh').onclick=()=>showTriangles(trianglesVisible=!trianglesVisible)
$('driveDebug').onclick=()=>showTriangles(!viewer.group.visible,viewer.occluders.visible)
$('driveOcclusion').onclick=()=>showTriangles(viewer.group.visible,!viewer.occluders.visible)
$('driveShare').onclick=async()=>{
  const url=location.origin+location.pathname
  text('shareStatus','')
  if(navigator.share){
    try{
      await navigator.share({title:'XR Scanner Playground',url})
      return
    }catch(error){
      if(error instanceof DOMException && error.name==='AbortError')return
    }
  }
  try{
    await navigator.clipboard.writeText(url)
    text('shareStatus','App link copied.')
  }catch{
    text('shareStatus',url)
  }
}
$('options').onclick=()=>settings.showModal()
$('demo').onclick=()=>{settings.close();replacing(()=>{purpose='model';begin('demo')})}
input('note').oninput=()=>{
  if(capture){capture.info.note=input('note').value;unsaved=true}
}
$('review').onclick=()=>{if(capture?.length)review(capture,current().map.values(),early?'First pass':running?'Replay snapshot':'Latest',replayRange)}
$('save').onclick=async()=>{
  if(!capture?.length || saving)return
  saving=true;metrics()
  text('save','Saving…')
  try{
    if(source==='live')capture.info.diagnostics=report()
    else if(readings.length)capture.info.replayDiagnostics=report()
    await Promise.all(capture.packets.map(p=>p.pending))
    const sheet=await overview(capture)
    const zip=await capture.file(sheet,p=>text('save',Math.round(100*p)+'%'))
    save(zip,'xrscan-'+new Date().toISOString().slice(0,19).replaceAll(':','-')+'.zip')
  }catch(e){message('Could not save ZIP',String(e))}
  finally{saving=false;$('save').innerHTML=icon('zip')+'Save ZIP';metrics()}
}
$('open').onclick=()=>input('file').click()
input('file').onchange=()=>{
  const file=input('file').files?.[0]
  input('file').value=''
  if(!file || saving)return
  replacing(async()=>{
    saving=true;metrics();text('open','Loading…')
    try{
      const data=await Recording.open(file)
      purpose='test'
      capture=data
      setSections(data)
      const {cell,maxDepth,robust}=data.info.options
      input('resolution').value=String(cell).replace(/^0/,'')
      input('distance').value=String(maxDepth)
      input('algorithm').value=!robust?'simple':data.info.options.consistency===false?'weighted':'robust'
      begin('replay')
    }catch(e){message('Could not read recording',String(e))}
    finally{saving=false;metrics();$('open').innerHTML=icon('folder')+'Open file'}
  })
}
$('halt').onclick=()=>{input('loop').checked=false;stop('Replay stopped')}
$('replay').onclick=()=>replacing(()=>begin(source==='demo'?'demo':'replay'))
const downloads=$('downloads') as HTMLDialogElement
async function download(scope:'subject'|'scene'){
  if(exporting || !reviewReady)return
  const name=scope==='subject'?'subject.glb':early?'first-pass.glb':'scan.glb'
  exporting=true
  metrics()
  try{save(await exportModel(current().map.values(),scope),name)}
  catch(e){message('Export failed',String(e))}
  finally{exporting=false;metrics()}
}
$('export').onclick=()=>{
  if(!current().map.has(detailId)){void download('scene');return}
  $('subject').classList.toggle('primary',isolated && mode!=='raw')
  $('scene').classList.toggle('primary',!isolated || mode==='raw')
  downloads.showModal()
}
$('subject').onclick=()=>{downloads.close();void download('subject')}
$('scene').onclick=()=>{downloads.close();void download('scene')}
function report(){
  return {source,build:buildId,version,options,resolution,replayRange,refinement,objects:objectLog,objectFailure,views:result?.views,triangles:result?.triangles,firstPassViews:first?.views,
    gridMeters:result?.cell,evictedBlocks:result?.evicted,discardedFrames:capture?.info.droppedFrames,
    lastRenderFPS:captureFPS,droppedFrames:drops,p95UpdateMs:p95(),frameHistoryCapped:!!(capture?.info.truncated || capture?.info.droppedFrames),
    measurements:readings,centerDepthBeforeFusion:probes,webxrSamplingCheck:sampling,userAgent:navigator.userAgent}
}
function saveLog(){
  const about={version,build:buildId,userAgent:navigator.userAgent,cores:navigator.hardwareConcurrency,screen:screen.width+'x'+screen.height+' @'+devicePixelRatio}
  save(new Blob([journal.text(about)],{type:'application/json'}),'xr-game-log-'+new Date().toISOString().slice(0,19).replaceAll(':','-')+'.json')
}
$('driveLog').onclick=saveLog
addEventListener('error',e=>journal.error(e.error??e.message))
addEventListener('unhandledrejection',e=>journal.error(e.reason))
// The last chance before the system closes the page.
addEventListener('pagehide',()=>journal.save())
$('report').onclick=()=>{
  if(!result){saveLog();return}
  save(new Blob([JSON.stringify(report(),null,2)],{type:'application/json'}),'measurements.json')
}
begin('demo',true)
// The newest version, as long as nobody has begun with anything here.
let checked=0
async function freshen(){
  const now=performance.now()
  const idle=()=>!session && !preview && source==='demo' && !document.querySelector('dialog[open]') && !games.current
  if(document.visibilityState==='hidden' || checked && now-checked<60000 || !idle())return
  checked=now
  if(await outdated(buildId) && idle())location.reload()
}
document.addEventListener('visibilitychange',()=>void freshen())
void freshen()
