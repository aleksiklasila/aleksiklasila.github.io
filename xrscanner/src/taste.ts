// What this phone shows, plays and shakes. Everyone decides that for
// themselves, also in a shared room: none of it is sent, and none of it
// changes a rule. All of it is on until someone turns it off.
export const tastes=['sound','buzz','landing','dust','blasts','flash','arrows','timers'] as const
export type Taste=typeof tastes[number]
const storageKey='xr-play-taste',oldSound='xr-play-sound'
const read=(key:string)=>{try{return localStorage.getItem(key)}catch{return null}}

export class Tastes {
  // Only what is off gets kept, so something new is on for everybody.
  private off=new Set<Taste>()
  constructor(){
    const kept=read(storageKey)
    if(kept===null){
      // Sound and vibration used to be one switch.
      if(read(oldSound)==='off')this.off.add('sound').add('buzz')
      return
    }
    try{
      const list:unknown=JSON.parse(kept)
      if(Array.isArray(list))for(const t of tastes)if(list.includes(t))this.off.add(t)
    }catch{/* Damaged. Keep the defaults. */}
  }
  on(t:Taste){return !this.off.has(t)}
  toggle(t:Taste){
    if(!this.off.delete(t))this.off.add(t)
    try{localStorage.setItem(storageKey,JSON.stringify([...this.off]))}catch{/* Applies to this visit only. */}
    return this.on(t)
  }
}
