import type {Recording} from './recording.ts'
import type {Section} from './sections.ts'
import {View,type Frame} from './frame.ts'
import type {Patch} from './fusion.ts'
import {renderDepth} from './raster.ts'

function depthAt(f:Frame,u:number,v:number){
  const m=f.uv
  const x=Math.floor(f.width*(m[0]*u+m[4]*v+m[12]))
  const y=Math.floor(f.height*(m[1]*u+m[5]*v+m[13]))
  return x>=0 && x<f.width && y>=0 && y<f.height ? f.depth[y*f.width+x] : 0
}

// Rectify the depth map for visual comparison only. The ZIP keeps the original array.
async function pair(r:Recording,i:number,longSide:number,positions?:Float32Array,layer='sensor'){
  const packet=r.packets[i]
  await packet.pending
  const f=await r.frame(i)
  const aspect=Math.min(3,Math.max(1/3,Math.abs(f.projection[5]/f.projection[0])))
  const w=Math.round(longSide*Math.min(1,aspect)),h=Math.round(w/aspect)
  const c=document.createElement('canvas')
  c.width=2*w;c.height=h
  const g=c.getContext('2d')!
  g.fillStyle='#192327'
  g.fillRect(0,0,w,h)
  const image=await (packet.photo?createImageBitmap(packet.photo).catch(()=>null):null)
  if(image){
    g.drawImage(image,0,0,w,h)
    image.close()
  }else{
    g.fillStyle='#cbdbdf'
    g.font='14px system-ui'
    g.textAlign='center'
    g.fillText('No color frame',w/2,h/2)
  }
  const mesh=positions?renderDepth(new View(f),positions,w,h):undefined
  const pixels=g.createImageData(w,h)
  let valid=0,matched=0,large=0,holes=0
  const far=r.info.options.maxDepth
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const sensor=depthAt(f,(x+.5)/w,(y+.5)/h)
    const model=mesh?.[y*w+x]??0
    const z=layer==='mesh'?model:sensor
    const k=4*(y*w+x)
    if(layer==='delta'){
      if(sensor>=.3 && sensor<=far){
        valid++
        if(!model){pixels.data.set(missing,k);holes++}
        else if(Math.abs(model-sensor)>.3){
          pixels.data.set(model<sensor?veryNear:veryFar,k)
          large++
        }
        else if(model<sensor-.1)pixels.data.set(near,k)
        else if(model>sensor+.1)pixels.data.set(behind,k)
        else{pixels.data.set(match,k);matched++}
      }
    }else if(z>0 && Number.isFinite(z)){
      const t=Math.min(z/far,1)
      pixels.data[k]=255*(1-2*t)
      pixels.data[k+1]=230-190*t
      pixels.data[k+2]=75+150*Math.sin(Math.PI*t*.75)
    }
    pixels.data[k+3]=255
  }
  g.putImageData(pixels,w,0)
  const percent=(n:number)=>(n*100/valid).toFixed(1)+'%'
  const agreement=valid?percent(matched)+' within 10 cm · '+percent(large)+' over 30 cm · '+percent(holes)+' missing':null
  return {c,f,mesh,w,h,agreement}
}
const missing=[69,74,79],near=[255,127,83],behind=[88,153,255],match=[82,213,167]
const veryNear=[216,13,51],veryFar=[143,52,224]

export async function overview(r:Recording){
  const indices=r.packets.flatMap((p,i)=>p.photo?[i]:[])
  if(!indices.length)indices.push(...r.packets.keys())
  const n=Math.min(8,indices.length)
  const c=document.createElement('canvas')
  c.width=1200;c.height=42+Math.ceil(n/2)*350
  const g=c.getContext('2d')!
  g.fillStyle='#101416';g.fillRect(0,0,c.width,c.height)
  g.font='19px monospace';g.fillStyle='#fff'
  g.fillText('XR Scanner   |   camera + depth   |   yellow near, blue ≥ '+r.info.options.maxDepth+' m, black missing',16,29)
  for(let k=0;k<n;k++){
    const i=indices[Math.round(k*(indices.length-1)/Math.max(1,n-1))]
    const {c:img,f}=await pair(r,i,310)
    const x=(k%2)*600,y=Math.floor(k/2)*350+42
    const scale=Math.min(580/img.width,304/img.height)
    g.fillStyle='#8de4cd'
    g.fillText('#'+i+'   '+((f.time-r.packets[0].entry.time)/1000).toFixed(2)+' s',x+16,y+24)
    g.drawImage(img,x+300-img.width*scale/2,y+34,img.width*scale,img.height*scale)
  }
  return new Promise<Blob|undefined>(resolve=>c.toBlob(b=>resolve(b??undefined),'image/jpeg',.9))
}

export function review(r:Recording,patches:Iterable<Patch>,pass:string,range?:Section){
  const dialog=document.querySelector<HTMLDialogElement>('#frames')!
  const seek=dialog.querySelector<HTMLInputElement>('#seek')!
  const canvas=dialog.querySelector('canvas')!
  const play=dialog.querySelector<HTMLButtonElement>('#play')!
  const details=dialog.querySelector('p')!
  const parts=Array.from(patches,p=>p.positions)
  const positions=new Float32Array(parts.reduce((n,a)=>n+a.length,0))
  let offset=0
  for(const a of parts){positions.set(a,offset);offset+=a.length}
  const tabs=dialog.querySelectorAll<HTMLButtonElement>('[data-layer]')
  dialog.querySelector<HTMLElement>('#comparison')!.hidden=!positions.length
  let layer='sensor'
  function select(name:string){
    layer=name
    for(const b of tabs)b.setAttribute('aria-pressed',String(b.dataset.layer===name))
  }
  select(layer)
  for(const b of tabs)b.onclick=()=>{pause();select(b.dataset.layer!);show(+seek.value)}
  seek.max=String(r.length-1)
  const usable=r.packets.findIndex((p,i)=>(!range || i>=range.start && i<range.end) &&
    p.entry.validPixels!==0 && (!r.images || p.photo))
  const first=usable>=0?usable:range?.start??0
  let last=r.length-1
  if(r.images>1)while(last>0 && !r.packets[last].photo)last--
  let playing=false,generation=0,timer=0
  function pause(){
    playing=false
    clearTimeout(timer)
    play.textContent='Play'
  }
  async function show(i:number){
    const token=++generation
    const start=performance.now()
    const outside=range && (i<range.start || i>=range.end)
    const mode=outside?'sensor':layer
    const {c,f,mesh,w,h,agreement}=await pair(r,i,512,mode==='sensor'?undefined:positions,mode)
    if(token!==generation || !dialog.open)return
    seek.value=String(i)
    canvas.width=c.width;canvas.height=c.height
    canvas.getContext('2d')!.drawImage(c,0,0)
    dialog.querySelector('output')!.textContent='#'+i+' · '+((f.time-r.packets[0].entry.time)/1000).toFixed(2)+' s'
    const e=r.packets[i].entry
    const state=e.submitted?e.outcome?.state??'submitted':'skipped live'
    const legend=mode==='delta'?
      (agreement??'No in-range depth')+'. Mint within 10 cm. Nearer in orange, farther in blue. Over 30 cm in red (nearer) or purple (farther). Gray gaps. ':
      'Yellow near, blue ≥ '+r.info.options.maxDepth+' m, black missing. '
    const caption=(outside?'Outside replay section · Depth only · ':'')+
      (mode==='sensor'?f.width+'×'+f.height+' · Live '+state:pass)+' · '+legend
    details.textContent=caption+'Tap either image for depth.'
    canvas.onclick=ev=>{
      const rect=canvas.getBoundingClientRect()
      const u=(2*(ev.clientX-rect.left)/rect.width)%1,v=(ev.clientY-rect.top)/rect.height
      const d=depthAt(f,u,v)
      const model=mesh?.[Math.floor(v*h)*w+Math.floor(u*w)]
      const format=(z?:number)=>z && z>0 && Number.isFinite(z)?z.toFixed(3)+' m':'—'
      details.textContent='Sensor '+format(d)+(mesh?' · Model '+format(model):'')+
        (model && d>0 && Number.isFinite(d)?' · Δ '+((model-d)*100).toFixed(1)+' cm':'')
    }
    // Play paired frames at their real timestamps without flashing a blank
    // image between photos. Scrubbing still exposes every depth sample.
    let next=i+1
    if(r.images>1)while(next<r.length && !r.packets[next].photo)next++
    if(next>=r.length)pause()
    if(playing)timer=window.setTimeout(()=>show(next),Math.max(0,r.packets[next].entry.time-f.time-(performance.now()-start)))
  }
  seek.oninput=()=>{pause();show(+seek.value)}
  play.onclick=()=>{
    if(playing){pause();return}
    play.textContent='Pause'
    playing=true
    show(+seek.value>=last?first:+seek.value)
  }
  dialog.onclose=()=>{
    generation++;pause();canvas.onclick=play.onclick=seek.oninput=null
    for(const b of tabs)b.onclick=null
    dialog.onclose=null
  }
  dialog.showModal()
  show(first)
}
