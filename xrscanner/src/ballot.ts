// The vote on the next game, after a round or whenever someone calls one. The
// host counts. Bots have no say.
export const surprise=0
const patience=15,moment=1.2
export type News={called:boolean,left:number,options:number[],votes:number[],wins:number[]}
export class Ballot {
  open=false
  // Called from the menu, so there is no result to show with it.
  called=false
  // Numbers of modes. 0 stands for a surprise.
  options:number[]=[]
  // One more than the card each seat chose, 0 for none.
  votes=[0,0,0,0]
  // Rounds won since the room opened.
  wins=[0,0,0,0]
  // When it closes, in seconds. Undefined until the first vote.
  until?:number
  private played:number[]=[]
  // Three games and a surprise. What was on lately comes up last.
  deal(all:number[],last:number,called=false,random=Math.random){
    if(last>0)this.played=[...this.played.filter(m=>m!==last),last]
    const rank=(m:number)=>{const i=this.played.indexOf(m);return i<0?random():1+i+random()*2}
    const pool=all.filter(m=>m!==last).map(m=>({m,at:rank(m)})).sort((a,b)=>a.at-b.at)
    this.options=[...pool.slice(0,3).map(p=>p.m).sort(()=>random()-.5),surprise]
    this.votes.fill(0)
    this.until=undefined
    this.open=true
    this.called=called
    this.rest=pool.slice(3).map(p=>p.m)
  }
  private rest:number[]=[]
  close(){this.open=false;this.votes.fill(0);this.until=undefined}
  vote(seat:number,card:number,now:number){
    if(!this.open || !(card>=0 && card<this.options.length) || seat<0 || seat>3)return
    this.votes[seat]=card+1
    this.until??=now+patience
  }
  tally(card:number){return this.votes.filter(v=>v===card+1).length}
  // The game to play once everyone has voted or the time is up.
  update(now:number,voters:number[],random=Math.random):number|undefined{
    if(!this.open)return
    for(let i=0;i<4;i++)if(this.votes[i] && !voters.includes(i))this.votes[i]=0
    if(this.until===undefined)return
    if(!this.votes.some(Boolean)){this.until=undefined;return}
    if(voters.every(i=>this.votes[i]))this.until=Math.min(this.until,now+(voters.length>1?moment:.45))
    if(now<this.until)return
    const most=Math.max(...this.options.map((_,i)=>this.tally(i))),tied=this.options.filter((_,i)=>this.tally(i)===most)
    const pick=tied[Math.floor(random()*tied.length)],any=this.rest.length?this.rest:this.options.slice(0,3)
    this.open=false
    return pick===surprise?any[Math.floor(random()*any.length)]:pick
  }
  // The wire: whether it is open, tenths of a second left, cards, votes, wins.
  words(now:number){
    return [Number(this.open)|2*Number(this.called),this.until===undefined?-1:Math.max(0,Math.round((this.until-now)*10)),
      ...Array.from({length:4},(_,i)=>this.options[i]??0),...this.votes,...this.wins]
  }
  read(d:ArrayLike<number>,now:number,most:number){
    if(d.length!==14 || d[0]<0 || d[0]>3)return false
    for(let i=2;i<14;i++)if(d[i]<0 || i<6 && d[i]>=most || i>5 && i<10 && d[i]>4)return false
    const was=this.open
    this.open=!!(d[0]&1);this.called=!!(d[0]&2)
    this.until=d[1]<0?undefined:now+d[1]/10
    this.options=[d[2],d[3],d[4],d[5]]
    this.votes=[d[6],d[7],d[8],d[9]]
    this.wins=[d[10],d[11],d[12],d[13]]
    return this.open && !was
  }
}
