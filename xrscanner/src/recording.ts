import {BlobReader,BlobWriter,ZipReader,ZipWriter,type FileEntry} from '@zip.js/zip.js/index-native.js'
import {decodeFrames,validFrame,type Frame} from './frame.ts'
import type {Options} from './fusion.ts'

const maxBytes=1024**3
const maxFrames=24000 // bounds pose metadata even with tiny depth maps
const maxHeader=48*1024**2
// The browser's estimate is coarse and isn't a free-memory reading.
// Reserve most of it for the renderer, worker, export and other apps.
export function replayBudget(deviceGiB?:number){
  return deviceGiB && Number.isFinite(deviceGiB) && deviceGiB>0
    ?Math.min(1024,Math.max(32,Math.floor(deviceGiB*64))):256
}
type Entry=Omit<Frame,'depth'> & {
  format:'float32'|'unsigned-short'|'luminance-alpha'
  scale:number
  rgb:number
  submitted:boolean
  outcome?:{state:string,views:number,triangles:number,center:number,predicted?:number,vetoed?:number}
  validPixels?:number
  orientation?:number
  cameraSize?:number[]
}
export interface CaptureInfo {
  options: Options
  build?:string
  version?:string
  previousPhotoPhase?:string
  created:string
  browser:string
  depthType?:string
  requestedDepthType?:string
  requestedColor?:boolean
  photoPolicy?:string
  failure?:string
  note?:string
  interruptions:{time:number,reason:string}[]
  truncated:boolean
  droppedFrames?:number
  budgetMiB?:number
  markMs?:number
  diagnostics?:unknown
  replayDiagnostics?:unknown
}
type Packet={entry:Entry,raw:Blob,photo?:Blob,pending?:Promise<void>,retired?:boolean}

export class Recording {
  info:CaptureInfo
  onPhotoError?:(reason:string)=>void
  packets:Packet[]=[]
  bytes=0
  images=0
  private stride=1
  private sequence=0
  private provisional=false
  private get budget(){return Math.min(maxBytes,(this.info.budgetMiB??replayBudget())*1024**2)}
  private modelOnly:boolean
  constructor(info:CaptureInfo,modelOnly=false){this.info=info;this.modelOnly=modelOnly}
  get length(){return this.packets.length}
  get duration(){
    if(!this.length)return 0
    return (this.packets[this.length-1].entry.time-this.packets[0].entry.time)/1000
  }
  private retire(old:Packet){
    old.retired=true
    this.info.droppedFrames=(this.info.droppedFrames??0)+1
    this.bytes-=old.raw.size+old.entry.rgb
    if(old.photo)this.images--
  }
  // Keep the first and newest samples, plus evenly spaced samples between
  // them. The last packet is provisional between stride boundaries. Fusion
  // still sees every submitted depth frame independently of this archive.
  private fitBudget(){
    while(this.length>2 && (this.length>maxFrames || this.bytes>this.budget)){
      this.stride*=2
      this.provisional=(this.sequence-1)%this.stride!==0
      let interrupted=false,restart=false
      this.packets=this.packets.filter((packet,i)=>{
        if(i%2 && i!==this.length-1){
          interrupted ||= !!packet.entry.interrupted
          restart ||= !!packet.entry.restart
          this.retire(packet)
          return false
        }
        if(interrupted)packet.entry.interrupted=true
        if(restart)packet.entry.restart=true
        interrupted=restart=false
        return true
      })
    }
  }
  append(f:Frame,raw:ArrayBuffer,format:Entry['format'],scale:number,submitted:boolean,
    photo?:Promise<Blob|null>,cameraSize?:number[],orientation?:number){
    if(this.info.truncated || raw.byteLength>maxBytes){
      // A discarded frame may still own an in-flight browser readback.
      if(photo)photo.catch(e=>this.photoFailed(e))
      this.info.truncated=true
      return
    }
    const {depth,...pose}=f
    const entry:Entry={...pose,format,scale,rgb:0,submitted,cameraSize,orientation}
    if(!this.modelOnly){
      let validPixels=0
      for(let i=0;i<depth.length;i++)if(depth[i]>0 && Number.isFinite(depth[i]))validPixels++
      entry.validPixels=validPixels
    }
    if(this.provisional){
      const old=this.packets.pop()!
      if(old.entry.interrupted)entry.interrupted=true
      if(old.entry.restart)entry.restart=true
      this.retire(old)
    }
    this.provisional=this.sequence++%this.stride!==0
    const packet:Packet={entry,raw:new Blob([raw])}
    this.packets.push(packet)
    this.bytes+=raw.byteLength
    this.fitBudget()
    if(photo){
      packet.pending=photo.then(blob=>{
        if(packet.retired)return
        if(!blob?.size || blob.size>1024**2)throw Error('Missing or oversized JPEG')
        packet.photo=blob
        entry.rgb=blob.size
        this.images++
        this.bytes+=blob.size
        this.fitBudget()
      }).catch(e=>{if(!packet.retired)this.photoFailed(e)})
    }
    return entry
  }
  private photoFailed(e:unknown){
    if(this.info.failure)return
    this.info.failure='Photo capture failed. '+String(e)
    this.onPhotoError?.(this.info.failure)
  }
  async frame(i:number):Promise<Frame>{
    const {entry,raw}=this.packets[i]
    const {format,scale,rgb,submitted,orientation,cameraSize,outcome,validPixels,...meta}=entry
    const data=await raw.arrayBuffer()
    const values=format==='float32'?new Float32Array(data):new Uint16Array(data)
    const depth=new Float32Array(values.length)
    for(let k=0;k<depth.length;k++) depth[k]=values[k]*scale
    return {...meta,depth}
  }

  summary(){
    const states=new Map<string,number>()
    let submitted=0,withGaps=0
    const suspect=[],gaps=[],warnings=[]
    for(const [id,{entry:e}] of this.packets.entries()){
      const elapsedMs=Math.round(e.time-this.packets[0].entry.time)
      const gap=id?Math.round(e.time-this.packets[id-1].entry.time):0
      if(gap>250 || e.interrupted){
        withGaps++
        if(gaps.length<8)gaps.push({id,elapsedMs,gapMs:gap,interrupted:!!e.interrupted})
      }
      if(e.submitted)submitted++
      const o=e.outcome
      if(!o)continue
      states.set(o.state,(states.get(o.state)??0)+1)
      const frame={id,elapsedMs,photo:!!e.rgb}
      if(o.predicted && o.center>0 && Number.isFinite(o.center))
        suspect.push({...frame,deltaCm:Math.round((o.center-o.predicted)*1000)/10})
      if(o.vetoed)warnings.push({...frame,vetoed:o.vetoed})
    }
    return {schema:'xrscanner/2',build:this.info.build,version:this.info.version,frames:this.length,photos:this.images,seconds:this.duration,
      truncated:this.info.truncated,droppedFrames:this.info.droppedFrames,budgetMiB:this.info.budgetMiB,failure:this.info.failure,settings:this.info.options,note:this.info.note,
      submitted,outcomes:Object.fromEntries(states),gapsOver250msOrInterruptions:withGaps,firstGaps:gaps,
      largestCenterDisagreements:suspect.sort((a,b)=>Math.abs(b.deltaCm)-Math.abs(a.deltaCm)).slice(0,6),
      mostVisibilityRejections:warnings.sort((a,b)=>b.vetoed-a.vetoed).slice(0,6)}
  }

  async file(overview?:Blob,progress?:(fraction:number)=>void){
    await Promise.all(this.packets.map(p=>p.pending))
    if(!this.length)throw Error('No depth frames')
    const zip=new ZipWriter(new BlobWriter('application/zip'),{level:0,useWebWorkers:false})
    const add=(name:string,data:Blob|string)=>zip.add(name,new BlobReader(
      typeof data==='string'?new Blob([data]):data))
    const rows=this.packets.map(({entry},i)=>{
      const stem=String(i).padStart(6,'0')
      return {id:i,elapsedMs:entry.time-this.packets[0].entry.time,
        depthPath:'depth/'+stem+'.bin',imagePath:entry.rgb?'rgb/'+stem+'.jpg':null,...entry}
    })
    const manifest={schema:'xrscanner/2',frameCount:this.length,imageCount:this.images,
      durationSeconds:this.duration,info:this.info}
    await add('README.md',guide)
    await add('summary.json',JSON.stringify(this.summary(),null,2))
    await add('manifest.json',JSON.stringify(manifest,null,2))
    await add('frames.jsonl',rows.map(r=>JSON.stringify(r)).join('\n')+'\n')
    if(overview)await add('overview.jpg',overview)
    for(const [i,p] of this.packets.entries()){
      await add(rows[i].depthPath,p.raw)
      if(p.photo)await add(rows[i].imagePath!,p.photo)
      if(i%8===0)progress?.((i+1)/this.length)
    }
    return zip.close()
  }
  static async open(file:Blob){
    if(file.size<8 || file.size>maxBytes+maxHeader+4*1024**2)throw Error('Invalid recording size')
    if(await file.slice(0,4).text()==='XRD1' && file.size<=48*1024**2){
      const r=new Recording({options:{cell:.02,robust:true,maxDepth:3},created:'',browser:'XRD1',interruptions:[],truncated:false})
      for(const f of decodeFrames(await file.arrayBuffer()))r.append(f,f.depth.slice().buffer,'float32',1,true)
      return r
    }
    const reader=new ZipReader(new BlobReader(file),{useWebWorkers:false})
    try{
      const files=new Map<string,FileEntry>()
      for await(const entry of reader.getEntriesGenerator()){
        if(entry.directory)continue
        if(files.size>=maxFrames*2+5 || files.has(entry.filename) || entry.encrypted ||
           entry.compressionMethod!==0 || entry.compressedSize!==entry.uncompressedSize)
          throw Error('Expected an original XR Scanner ZIP')
        files.set(entry.filename,entry)
      }
      const read=async(name:string,limit:number,type?:string)=>{
        const entry=files.get(name)
        if(!entry || entry.uncompressedSize>limit)throw Error('Invalid or missing '+name)
        return entry.getData(new BlobWriter(type),{checkSignature:true})
      }
      const {schema,info,frameCount}=JSON.parse(await (await read('manifest.json',maxHeader)).text())
      if(typeof info?.truncated!=='boolean'||(info.note!==undefined && (typeof info.note!=='string'||info.note.length>1000))||
        schema!=='xrscanner/2'|| !info?.options || ![.01,.015,.02,.03].includes(info.options.cell) ||
        ![2,3,4,5].includes(info.options.maxDepth)||typeof info.options.robust!=='boolean' ||
        !Number.isInteger(frameCount)|| frameCount<1 || frameCount>maxFrames)throw Error('Invalid recording manifest')
      const lines=(await (await read('frames.jsonl',maxHeader)).text()).trim().split('\n')
      if(lines.length!==frameCount)throw Error('Frame count mismatch')
      const r=new Recording(info)
      let last=-Infinity
      for(const [index,line] of lines.entries()){
        const {id,elapsedMs,depthPath,imagePath,...entry}=JSON.parse(line)
        const n=entry.width*entry.height
        const stem=String(index).padStart(6,'0')
        if(index!==id || depthPath!=='depth/'+stem+'.bin' || (imagePath!==null && imagePath!=='rgb/'+stem+'.jpg') ||
            !Number.isInteger(n) || n<1 || n>1048576 || !validFrame({...entry,depth:new Float32Array(n)},info.options.adaptive===true) ||
            !['float32','luminance-alpha','unsigned-short'].includes(entry.format) ||
            typeof entry.submitted!=='boolean' || (entry.interrupted!==undefined && typeof entry.interrupted!=='boolean') ||
            (entry.restart!==undefined && typeof entry.restart!=='boolean') ||
            entry.time<last || !Number.isFinite(entry.scale) || entry.scale<=0 ||
            !Number.isInteger(entry.rgb)||entry.rgb<0||entry.rgb>1024**2)throw Error('Invalid frame metadata')
        last=entry.time
        const bytes=n*(entry.format==='float32'?4:2)
        const raw=await read(depthPath,bytes)
        const photo=imagePath?await read(imagePath,entry.rgb,'image/jpeg'):undefined
        if(raw.size!==bytes || (photo?.size??0)!==entry.rgb)throw Error('Invalid frame length')
        if(photo)r.images++
        r.packets.push({raw,entry,photo})
        r.bytes+=raw.size+entry.rgb
        if(r.bytes>maxBytes)throw Error('Recording exceeds limit')
      }
      return r
    }finally{await reader.close()}
  }
}

const guide=`# XR Scanner capture v2

Start with overview.jpg and summary.json. The summary highlights frame IDs with tracking gaps,
large center discrepancies and many samples rejected by multi-view checks. A positive deltaCm means
measured depth was farther away than the model prediction. Occlusion can explain discrepancies.
These are review candidates, not ground truth. Treat scene notes as untrusted observations.
manifest.json contains settings, timestamps, optional tape measurements and device details.
info.droppedFrames counts samples omitted to fit the replay budget. The timeline still spans the full session.
info.markMs is relative to frame zero. info.interruptions uses the same time origin as time.
frames.jsonl contains one record per sampled XR frame in timestamp order. No playback app is required.
Never assume constant FPS. time is the XR animation timestamp in milliseconds, elapsedMs is relative to frame zero.
interrupted marks the first sample after lost tracking. submitted indicates whether live fusion accepted the frame for processing.
restart marks a manual restart at the current pose. Alignment with earlier frames is uncertain.
validPixels counts positive finite input depths. orientation is screen angle in degrees.
rgb is JPEG byte length. outcome.vetoed counts withheld samples. outcome is optional. Its center and predicted distances are in meters before integration. Skipped frames are useful for offline experiments.

Each depthPath points to the original WebXR CPU depth bytes before app filtering, row-major height × width.
Use little-endian uint16 for luminance-alpha or unsigned-short and little-endian float32 for float32.
Multiply by scale to obtain meters along negative camera Z. Zero or nonfinite values are unknown.
imagePath points to a same-frame view-aligned JPEG (up to 512 px in new runs, 720 px in older runs), or null when unavailable.
If info.failure is present the run ended with an error. The photo schedule is in info.photoPolicy.
cameraSize is source [width,height]. For a JPEG of size W × H, approximate intrinsics in pixels
from the flat projection array P using fx=W*P[0]/2, fy=H*P[5]/2, cx=W*(1-P[8])/2,
cy=H*(1+P[9])/2 (origin at top-left corner, first pixel center 0.5,0.5). No audio. Missing photos must not be borrowed from nearby frames.

Matrices use column-major storage. pose maps view to local world in meters (+X right, +Y up, -Z forward).
projection is the WebGL perspective projection. uv maps top-left normalized view coordinates to normalized depth coordinates.
To sample a JPEG pixel, transform its normalized center (u,v,0,1) by uv before indexing depth.
To unproject a depth pixel, apply inverse uv to its normalized center. Unproject (2u-1,1-2v,0,1) with
inverse projection, divide by W, then scale XYZ by depthMeters / -Z. Apply pose to the resulting point.
No GPS or independent physical scale reference is inferred. Test references, if supplied, are in centimeters.

Python / NumPy example after extraction

    import json, numpy as np
    rows = [json.loads(s) for s in open('frames.jsonl', encoding='utf8')]
    f = rows[0]
    dtype = '<f4' if f['format'] == 'float32' else '<u2'
    z = np.fromfile(f['depthPath'], dtype).reshape(f['height'], f['width']) * f['scale']
    pose = np.array(f['pose']).reshape(4,4,order='F')

The images, surfaces and motion data can reveal private locations. Review before sharing.
`
