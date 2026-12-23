// What happened in the games of the last minutes, to find out why something
// went wrong on a real phone. It holds frame times, the state of the room and
// of tracking, messages and errors. No pictures, no scan, no invite. It stays
// on the phone until someone saves it with the button.
const key='xr-play-log',most=600,samples=240,every=5000,resave=20000
type Line=[number,string,string]
type Sample={t:number,fps:number,gap95:number,gapMax:number,work95:number,workMax:number,[more:string]:number|string|undefined}
type Page={began:string,lines:Line[],samples:Sample[]}
export type State={seen:Record<string,string>,numbers:()=>Record<string,number|string|undefined>}
const store=()=>{try{return globalThis.localStorage}catch{return undefined}}
const at=(list:number[],q:number)=>Math.round(10*(list[Math.min(list.length-1,Math.floor(q*list.length))]??0))/10
export class Journal {
  private page:Page={began:new Date().toISOString(),lines:[],samples:[]}
  private was=new Map<string,string>()
  private gaps:number[]=[]
  private work:number[]=[]
  private next=0
  private nextSave=0
  // The page before this one, in case it crashed or was reloaded.
  private before=(()=>{try{return JSON.parse(store()?.getItem(key)??'null') as Page|null ?? undefined}catch{return undefined}})()
  private get now(){return Math.round(performance.now())/1000}
  get any(){return this.page.samples.length>0 || this.page.lines.length>0 || !!this.before}
  note(kind:string,text:string){
    const {lines}=this.page,last=lines.at(-1)
    // The same thing over and over is one line.
    if(last && last[1]===kind && last[2].replace(/ ×\d+$/,'')===text){
      last[2]=text+' ×'+(1+Number(last[2].match(/ ×(\d+)$/)?.[1]??1))
      return
    }
    lines.push([this.now,kind,text.slice(0,600)])
    // The first ones tell how it began.
    if(lines.length>most)lines.splice(40,60)
  }
  error(e:unknown){this.note('error',e instanceof Error?e.name+': '+e.message+'\n'+(e.stack??'').split('\n').slice(0,6).join('\n'):String(e));this.save()}
  // Every frame: the time since the last one, how long it took to work out,
  // and what is worth a line when it changes.
  frame(gap:number,work:number,{seen,numbers}:State){
    for(const k in seen)if(this.was.get(k)!==seen[k]){
      // Nothing special at the start isn't news.
      if(seen[k] || this.was.has(k) && k!=='says')this.note(k,seen[k] || '-')
      this.was.set(k,seen[k])
    }
    if(gap>0 && gap<3000)this.gaps.push(gap)
    this.work.push(work)
    const now=performance.now()
    if(now<this.next || this.gaps.length<2)return
    this.next=now+every
    const g=this.gaps.sort((a,b)=>a-b),w=this.work.sort((a,b)=>a-b)
    this.page.samples.push({t:this.now,fps:Math.round(1000*g.length/g.reduce((n,v)=>n+v,0)),gap95:at(g,.95),gapMax:at(g,1),work95:at(w,.95),workMax:at(w,1),...numbers()})
    if(this.page.samples.length>samples)this.page.samples.splice(12,24)
    this.gaps=[];this.work=[]
    if(now>=this.nextSave){this.nextSave=now+resave;this.save()}
  }
  // An empty one must not replace the one from before a crash.
  save(){if(this.page.samples.length || this.page.lines.length)try{store()?.setItem(key,JSON.stringify(this.page))}catch{/* full or private */}}
  text(about:Record<string,unknown>){
    return JSON.stringify({about,saved:new Date().toISOString(),page:this.page,before:this.before},null,1)
  }
}
export const journal=new Journal()
