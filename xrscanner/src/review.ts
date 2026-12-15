import type {Recording} from './recording.ts'
import type {Frame} from './frame.ts'

function depthAt(f:Frame,u:number,v:number){
  const m=f.uv
  const x=Math.floor(f.width*(m[0]*u+m[4]*v+m[12]))
  const y=Math.floor(f.height*(m[1]*u+m[5]*v+m[13]))
  return x>=0 && x<f.width && y>=0 && y<f.height ? f.depth[y*f.width+x] : 0
}

// Rectify the depth map for visual comparison only. The ZIP keeps the original array.
async function pair(r:Recording,i:number,longSide:number){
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
  const pixels=g.createImageData(w,h)
  const far=r.info.options.maxDepth
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const z=depthAt(f,(x+.5)/w,(y+.5)/h)
    const k=4*(y*w+x)
    if(z>0 && Number.isFinite(z)){
      const t=Math.min(z/far,1)
      pixels.data[k]=255*(1-2*t)
      pixels.data[k+1]=230-190*t
      pixels.data[k+2]=75+150*Math.sin(Math.PI*t*.75)
    }
    pixels.data[k+3]=255
  }
  g.putImageData(pixels,w,0)
  return {c,f}
}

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

export function review(r:Recording){
  const dialog=document.querySelector<HTMLDialogElement>('#frames')!
  const seek=dialog.querySelector<HTMLInputElement>('#seek')!
  const canvas=dialog.querySelector('canvas')!
  const play=dialog.querySelector<HTMLButtonElement>('#play')!
  const details=dialog.querySelector('p')!
  seek.max=String(r.length-1)
  const first=r.images>1?r.packets.findIndex(p=>p.photo):0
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
    const {c,f}=await pair(r,i,720)
    if(token!==generation || !dialog.open)return
    seek.value=String(i)
    canvas.width=c.width;canvas.height=c.height
    canvas.getContext('2d')!.drawImage(c,0,0)
    dialog.querySelector('output')!.textContent='#'+i+' · '+((f.time-r.packets[0].entry.time)/1000).toFixed(2)+' s'
    const e=r.packets[i].entry
    const state=e.submitted?e.outcome?.state??'submitted':'skipped live'
    const caption=f.width+'×'+f.height+' · '+state+' · Yellow near, blue ≥ '+r.info.options.maxDepth+' m, black missing. '
    details.textContent=caption+'Tap either image for depth.'
    canvas.onclick=ev=>{
      const rect=canvas.getBoundingClientRect()
      const d=depthAt(f,(2*(ev.clientX-rect.left)/rect.width)%1,(ev.clientY-rect.top)/rect.height)
      details.textContent=caption+(d>0 && Number.isFinite(d)?d.toFixed(3)+' m along camera Z':'Unknown depth')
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
  dialog.onclose=()=>{generation++;pause();canvas.onclick=null}
  dialog.showModal()
  show(first)
}
