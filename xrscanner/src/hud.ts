// Keep recording feedback independent of the rate of XR and worker callbacks.
export class TrackingMessage {
  private shown=''
  private candidate=''
  private since=0

  update(value:string,now:number,urgent=false){
    if(value!==this.candidate){
      this.candidate=value
      this.since=now
    }
    if(!this.shown || urgent || now-this.since>=400)this.shown=value
    return this.shown
  }
}
