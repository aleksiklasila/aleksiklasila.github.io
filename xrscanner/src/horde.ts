import * as T from 'three'
import type {Point} from './alignment.ts'
import {blocks,guns,zombieCar} from './pieces.ts'
import {Plate} from './status.ts'
import {toy,type Toy} from './toys.ts'

// Who comes. from is the first wave with this kind, share how common it is.
type Kind={name:string,hp:number,speed:number,size:number,points:number,from:number,share:number,color:number,hint?:string}
export const zombies:Kind[]=[
  {name:'Walker',hp:1,speed:1,size:1,points:1,from:1,share:10,color:0x9ada55},
  {name:'Runner',hp:1,speed:1.6,size:.8,points:1,from:2,share:5,color:0xffb347,hint:'Runners are quick'},
  {name:'Brute',hp:5,speed:.68,size:1.55,points:3,from:3,share:2.5,color:0xb56bd6,hint:'Brutes take five hits'},
  {name:'Spitter',hp:2,speed:.8,size:1.05,points:2,from:4,share:3,color:0x6ee7a8,hint:'Spitters keep their distance. Dodge the acid'},
  {name:'Bomber',hp:1,speed:1.15,size:1,points:2,from:5,share:3,color:0xff5a3d,hint:'Bombers blow up. Shoot them in a crowd'},
  {name:'Riot zombie',hp:2,speed:.85,size:1.1,points:3,from:6,share:2.5,color:0x5aa2ff,hint:'Shields stop bullets. Flank them or use explosives'},
  {name:'Splitter',hp:2,speed:.9,size:1.15,points:2,from:7,share:2.5,color:0xff8ad1,hint:'Splitters become two'},
  {name:'Butcher',hp:26,speed:.75,size:2.1,points:20,from:5,share:0,color:0xef4338,hint:'Step aside when it lowers its head'},
  {name:'Broodmother',hp:24,speed:.5,size:2,points:20,from:10,share:0,color:0xc77dff,hint:'It keeps calling runners'},
  {name:'Colossus',hp:36,speed:.55,size:2.4,points:25,from:15,share:0,color:0x8fa3ad,hint:'Jump over the shock wave'}
]
export const [walker,runner,brute,spitter,bomber,riot,splitter,butcher,brood,colossus]=zombies.map((_,i)=>i)
const bosses=[butcher,brood,colossus]
export const isBoss=(kind:number)=>kind>=butcher
// The same idea on wheels, for the crawler: hits to wreck, pace and size.
export const wrecks:Kind[]=[
  {name:'Driver',hp:2,speed:1,size:1,points:1,from:1,share:10,color:0xa42963},
  {name:'Racer',hp:1,speed:1.35,size:.82,points:1,from:2,share:5,color:0xffb347,hint:'Racers wreck in one hit'},
  {name:'Truck',hp:5,speed:.8,size:1.25,points:3,from:4,share:3,color:0x6b7f95,hint:'Trucks take a few rams'},
  {name:'Road king',hp:16,speed:.95,size:1.6,points:20,from:5,share:0,color:0xef4338,hint:'Boost into it. Turrets help'}
]
export const king=3

// Rewards between the waves -----------------------------------------------
type Ware={name:string,info:string,color:number,icon:string,gun?:number,rides?:string[]}
const [mini,launcher,frost,bolt,abyss]=[10,11,12,13,14]
export const wares:Ware[]=[
  {name:'Sentry',info:'A turret that shoots by itself for a minute',color:0x3fa7ff,icon:'M5 20h14l-2-6H7zM9 14V9h6v5M12 9V3'},
  {name:'Coil',info:'Shocks everything close to it',color:0x8fe9ff,icon:'M8 20h8M10 20V9m4 11V9M8 9h8M12 9V6M9 3l3 3 3-3'},
  {name:'Burner',info:'Sets fire to what comes near',color:0xff7629,icon:'M12 3q5 5 3 9a4 4 0 0 1-7 0q-1-3 2-5 0 2 1 2 1-2 1-6M6 20h12'},
  {name:'Minigun',info:guns[mini].ammo+' rounds in a hurry',color:guns[mini].color,icon:'M3 9h12M3 12h12M3 15h12M15 7h4v10h-4zM17 17v4',gun:mini,rides:['robot']},
  {name:'Launcher',info:'Grenades where the phone points',color:guns[launcher].color,icon:'M3 15l11-7 3 5-11 7zM17 8l3-2m-2 5h3',gun:launcher,rides:['robot']},
  {name:'Frost ray',info:'Slows down whatever it hits',color:guns[frost].color,icon:'M12 2v20M3.5 7l17 10M20.5 7l-17 10',gun:frost,rides:['robot']},
  {name:'Lightning',info:'Jumps from one to the next',color:guns[bolt].color,icon:'M13 2L5 13h6l-1 9 9-12h-6z',gun:bolt,rides:['robot']},
  {name:'Power',info:'Everything hits a third harder',color:0xff4f6d,icon:'M12 3l3 6 6 1-4.5 4 1 7-5.5-3-5.5 3 1-7L3 10l6-1z'},
  {name:'Rapid fire',info:'Guns fire a quarter faster',color:0xffd23f,icon:'M4 6l7 6-7 6zM13 6l7 6-7 6z',rides:['robot','tank']},
  {name:'Extra heart',info:'One more heart for the team',color:0xff6d8a,icon:'M12 20s-8-5-8-11a4 4 0 0 1 8-2 4 4 0 0 1 8 2c0 6-8 11-8 11zM12 10v5m-2.5-2.5h5'},
  {name:'First aid',info:'All hearts back',color:0x35e2ae,icon:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'},
  {name:'Big pockets',info:'Half as much ammo again',color:0xc9a26b,icon:'M5 8h14v12H5zM8 8V5h8v3M9 13h6'},
  {name:'Quick hands',info:'Traps and grenades twice as often',color:0xa7fb55,icon:'M12 4a8 8 0 1 0 .1 0M12 8v5l3 2'},
  {name:'Black hole',info:'Pulls them in, then collapses',color:guns[abyss].color,icon:'M12 9a3 3 0 1 0 .1 0M4 12a8 8 0 0 1 14-5M20 12a8 8 0 0 1-14 5',gun:abyss,rides:['robot']}
]
export const [sentry,coil,burner,,,,,power,rapid,heart,aid,pockets,hands]=wares.map((_,i)=>i)

// Models -------------------------------------------------------------------
const dark=0x242036,steel=0x9fb2c0
// Local +Z is the front. parts are the two legs, then what else moves.
function model(kind:number):Toy{
  const b=blocks(),root=new T.Group(),{color,size}=zombies[kind]
  const skin=kind===colossus?0x7d8f99:kind===butcher?0xd98a7a:kind===spitter?0x7fe0a0:0x9ada55
  const coat=kind===walker?0x883774:kind===riot?0x2c3c5c:kind===butcher?0xf0e6da:color,wide=kind===brute || kind===colossus?1.35:kind===runner?.85:1
  b.box(coat,0,.112,0,.096*wide,.083,.061)
  b.box(dark,0,.08,0,.098*wide,.017,.063)
  const heads=kind===splitter?[-.034,.034]:[0]
  for(const x of heads){
    const s=heads.length>1?.68:1
    b.box(skin,x,.174,.017,.107*s,.081*s,.088*s)
    if(kind===riot)b.box(0x1d2a40,x,.2,.012,.12,.05,.1)
    else b.box(kind===runner?0xd9480f:0x365335,x,.174+.038*s,.009,.111*s,.017,.086*s)
    b.box(dark,x,.151,.062*(s<1?.8:1),.051*s,.016,.005)
    for(const e of [-1,1]){
      b.box(dark,x+e*.026*s,.18,.062*(s<1?.8:1),.036*s,.027*s,.006)
      b.box(kind===spitter?0xd8ff3a:kind===bomber?0xffe14d:0xff5533,x+e*.026*s,.18,.066*(s<1?.82:1),.018*s,.014*s,.006)
    }
  }
  for(const s of [-1,1]){
    b.box(coat,s*.059*wide,.14,.012,.029*wide,.035,.067,-.15)
    b.box(skin,s*.059*wide,.15,.067,.024*wide,.025*wide,.069,-.15)
  }
  let more:T.Object3D|undefined
  if(kind===brute)for(const s of [-1,1])b.box(0x7a3f99,s*.07,.165,-.004,.05,.03,.06)
  if(kind===spitter)b.box(0x4fae7a,0,.115,.032,.074,.06,.03)
  if(kind===riot){
    // The shield breaks off, so it is a part of its own.
    root.add(b.bake())
    b.box(0x27405f,0,.12,.115,.15,.19,.012)
    b.box(0x9fc7ff,0,.17,.119,.1,.04,.01)
    b.box(steel,0,.09,.122,.12,.012,.008)
    more=b.bake()
  }
  if(kind===butcher){
    b.box(0xb3261e,.02,.1,.032,.03,.03,.006);b.box(0xb3261e,-.02,.13,.032,.018,.024,.006)
    b.box(0x6b4a2f,.079,.15,.1,.012,.012,.05);b.box(0xdfe7ec,.079,.17,.14,.008,.06,.05)
    for(const s of [-1,1])b.tube(0xfff4d0,s*.05,.222,.02,.014,.04,.002,6,.3)
  }
  if(kind===brood){
    b.box(0xa25bd9,0,.1,-.05,.12,.09,.08)
    for(const [x,y] of [[-.03,.12],[.03,.12],[0,.085],[-.045,.08],[.045,.08]])b.box(0xf0c8ff,x,y,-.093,.022,.022,.008)
    b.box(0xffd23f,0,.226,.01,.07,.02,.05)
  }
  if(kind===colossus)for(const [x,y,z] of [[-.06,.17,-.01],[.06,.17,-.01],[0,.23,0],[-.05,.1,-.03],[.05,.1,-.03]])b.box(0x5f707a,x,y,z,.045,.04,.05)
  if(!more)root.add(b.bake())
  if(kind===bomber){
    b.box(0x2a3038,0,.112,.036,.1,.03,.02)
    for(const x of [-.03,0,.03])b.box(0xff3b2f,x,.112,.05,.02,.045,.018)
    more=b.bake(new T.MeshBasicMaterial({vertexColors:true}))
  }
  if(more)root.add(more)
  const pants=kind===butcher?0x3b2a2a:kind===colossus?0x5f707a:0x35405d
  b.box(pants,0,-.031,0,.037*wide,.064,.043)
  b.box(dark,0,-.065,.01,.042*wide,.024,.061)
  const leg=b.bake(),legs=[-1,1].map(s=>{const l=leg.clone();l.position.set(s*.025*wide,.077,0);root.add(l);return l})
  root.scale.setScalar(size)
  return toy(root,undefined,more?[...legs,more]:legs)
}
const models=new Map<number,Toy>()
export function monster(kind:number):Toy{
  let base=models.get(kind)
  if(!base)models.set(kind,base=model(kind))
  const o=base.clone(true)
  return toy(o,undefined,base.userData.parts!.map(p=>o.children[base.children.indexOf(p)]))
}
// One of the pool. It looks like whatever it is right now.
export class Body {
  o=toy(new T.Group())
  private worn=-1
  private body?:Toy
  get kind(){return Math.min(zombies.length-1,this.o.userData.variant)}
  dress(){
    const {kind}=this
    if(kind===this.worn)return this.body!
    if(this.body)this.o.remove(this.body)
    this.worn=kind
    this.o.add(this.body=monster(kind))
    return this.body
  }
}

const garage=new Map<number,T.Object3D>()
// The same for cars. Rival turns the axles, which are children 1 and 2.
export class Car {
  o=toy(new T.Group())
  private worn=-1
  get kind(){return Math.min(wrecks.length-1,this.o.userData.variant)}
  dress(){
    const {kind}=this
    if(kind===this.worn)return
    this.worn=kind
    let base=garage.get(kind)
    if(!base)garage.set(kind,base=zombieCar(kind))
    const c=base.clone(),[,...axles]=c.children
    this.o.clear()
    this.o.add(c,...axles)
    this.o.scale.setScalar(wrecks[kind].size)
  }
}

export function coilPost(){
  const b=blocks(),root=new T.Group()
  b.tube(dark,0,.012,0,.075,.024,.065,10)
  b.tube(0x3a4452,0,.09,0,.022,.14,.016,8)
  for(let i=0;i<4;i++)b.tube(0xd98a3a,0,.05+.028*i,0,.034,.01,.034,10)
  root.add(b.bake())
  const top=new T.Mesh(new T.IcosahedronGeometry(.032,1),new T.MeshBasicMaterial({color:0x8fe9ff}))
  top.position.y=.18
  root.add(top)
  return toy(root,undefined,[top])
}
export function burnerPost(){
  const b=blocks(),root=new T.Group(),head=new T.Group()
  b.tube(dark,0,.012,0,.08,.024,.07,10)
  b.box(0x8a3a1c,0,.06,0,.08,.08,.08)
  b.tube(0xff7629,.05,.07,.03,.022,.09,.022,8)
  root.add(b.bake())
  b.box(0x3a4452,0,.12,0,.06,.04,.07)
  b.tube(0xffcb35,0,.12,-.07,.02,.09,.028,8,-Math.PI/2)
  head.add(b.bake())
  root.add(head)
  return toy(root,head)
}
export function acid(){
  const o=new T.Mesh(new T.IcosahedronGeometry(.026,1),new T.MeshLambertMaterial({color:0xb9ff3a,emissive:0x4a7a00}))
  return o
}
export const coilReach=.62,coilEvery=1.15,burnReach=.6

// What a boss is up to. Every phone draws the warning from this.
export type Act='walk'|'aim'|'charge'|'call'|'stomp'
const acts:Act[]=['walk','aim','charge','call','stomp']
export const quake={wait:.75,time:.85,reach:1.05}

// The plan of a round of Zombie survival: which wave, who comes, what can be
// chosen in between and what was chosen. Movement and hits are up to Round.
export class Horde {
  bodies:Body[]
  cars:Car[]
  acid=Array.from({length:6},()=>acid())
  coils=[coilPost(),coilPost()]
  burners=[burnerPost(),burnerPost()]
  pieces:T.Object3D[]
  local=new T.Group()
  wave=1
  calm=false
  until=0
  queue:number[]=[]
  // Enemies of this wave that are still to beat, and the wave in queue.
  left=0
  planned=0
  cards:number[]=[]
  // Who has chosen a reward, as bits.
  chosen=0
  // How often each lasting reward was taken.
  perks={power:0,rapid:0,heart:0,pockets:0,hands:0}
  // The pool index of the boss, or -1.
  boss=-1
  hp=0
  full=1
  act:Act='walk'
  since=0
  // Slowed until, by pool index, and the bits of it for the guests.
  chilled=new Float64Array(16)
  cold=0
  // Bombers about to blow, and riot zombies without a shield.
  lit=0
  bare=0
  // How much each one has lost, in eighths, for the bars above them.
  wear=new Uint8Array(15)
  private plates=Array.from({length:14},()=>new Plate(.12,.016))
  private crown=new Plate(.42,.036)
  // When the turrets of this phase are gone.
  posts=new Map<T.Object3D,number>()
  private line:T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>
  private wavefront:T.Mesh<T.RingGeometry,T.MeshBasicMaterial>
  private arcs:T.Mesh<T.RingGeometry,T.MeshBasicMaterial>[]
  constructor(count:number,cars:number){
    this.bodies=Array.from({length:count},()=>new Body())
    this.cars=Array.from({length:cars},()=>new Car())
    for(const c of this.cars)c.dress()
    this.pieces=[...this.acid,...this.coils,...this.burners]
    const flat=(color:number)=>new T.MeshBasicMaterial({color,transparent:true,opacity:.6,depthWrite:false,side:T.DoubleSide})
    this.line=new T.Mesh(new T.PlaneGeometry(.26,1.1).rotateX(-Math.PI/2).translate(0,0,.55),flat(0xff3b2f))
    this.wavefront=new T.Mesh(new T.RingGeometry(.93,1,48).rotateX(-Math.PI/2),flat(0xffb347))
    this.arcs=this.coils.map(()=>new T.Mesh(new T.RingGeometry(.9,1,32).rotateX(-Math.PI/2),flat(0x8fe9ff)))
    this.local.add(this.line,this.wavefront,...this.arcs,...this.plates.map(p=>p.root),this.crown.root)
    this.reset()
  }
  reset(){
    this.wave=1
    this.calm=false
    this.until=this.left=this.planned=this.chosen=this.hp=this.since=this.cold=this.lit=this.bare=0
    this.full=1
    this.boss=-1
    this.act='walk'
    this.queue=[]
    this.cards=[]
    this.perks={power:0,rapid:0,heart:0,pockets:0,hands:0}
    this.chilled.fill(0)
    this.wear.fill(0)
    this.posts.clear()
    for(const o of [...this.pieces,...this.local.children])o.visible=false
  }
  get damage(){return 1+.35*this.perks.power}
  get haste(){return .78**this.perks.rapid}
  // Hearts to begin with. A tank can't get out of the way and takes more.
  base=3
  // How strong they are, from the rules.
  tough=1
  get most(){return this.base+this.perks.heart}
  // They get impatient when a wave takes long.
  pace(seconds:number){return Math.min(.57,(.2+.022*this.wave+.004*seconds)*this.tough**.5)}
  // Who comes in this wave. Every fifth one brings a boss.
  plan(wave:number,players:number,wheels:boolean,jumps=true){
    const list=wheels?wrecks:zombies,known=list.map((k,i)=>({...k,i})).filter(k=>k.share && k.from<=wave)
    const big=wave%5===0,count=Math.round((big?3+wave*.5:4+wave*1.6)*(1+.45*(players-1)))
    const total=known.reduce((n,k)=>n+k.share,0),out:number[]=[]
    for(let n=0;n<Math.min(count,wheels?18:40);n++){
      let r=Math.random()*total
      out.push(known.find(k=>(r-=k.share)<=0)?.i??0)
    }
    // What is new comes for sure, and not first.
    const fresh=known.find(k=>k.from===wave && wave>1)
    if(fresh)out[Math.min(1,out.length-1)]=fresh.i
    if(big)out.unshift(wheels?king:this.chief(jumps))
    this.queue=out
    this.planned=wave
    this.left=out.length
  }
  // Who leads this wave. Nobody has to jump who can't.
  private chief(jumps:boolean){const some=jumps?bosses:bosses.slice(0,2);return some[(this.wave/5-1)%some.length]}
  // What is new about this wave, for the announcement.
  news(wheels:boolean,jumps=true){
    const list=wheels?wrecks:zombies,big=this.wave%5===0
    const kind=big?list[wheels?king:this.chief(jumps)]:list.find(k=>k.share && k.from===this.wave)
    return kind?.hint && (big?kind.name+' · '+kind.hint:kind.hint)
  }
  // A lasting reward. Returns what it adds to the hearts.
  gain(card:number){
    if(card===power)this.perks.power++
    if(card===rapid)this.perks.rapid++
    if(card===pockets)this.perks.pockets++
    if(card===hands)this.perks.hands++
    if(card===heart)this.perks.heart++
  }
  // A round that goes on after the host's page restarted starts the wave anew.
  recall(d:Int16Array){
    this.present(0,d)
    this.wave=Math.min(999,this.wave+Number(this.calm))
    this.calm=false
    this.boss=-1
    this.until=this.left=this.planned=this.chosen=this.hp=this.cold=this.lit=this.bare=0
    this.cards=[]
    this.act='walk'
  }
  // How much a kind can take in this wave.
  hits(kind:number,players:number,wheels=false){
    const k=(wheels?wrecks:zombies)[kind],big=wheels?kind===king:isBoss(kind)
    // Rewards pile up, so everyone gets tougher after a while.
    const tough=(1+.09*Math.max(0,this.wave-7))*(k.hp>2?this.tough:1)
    return Math.round(10*k.hp*tough*(big?1+.5*(players-1):1))/10
  }
  // Three rewards that make sense for this ride right now.
  deal(ride:string,health:number){
    const deck=wares.map((_,i)=>i).filter(i=>(!wares[i].rides || wares[i].rides!.includes(ride)) &&
      (i!==aid || health<this.most) && (i!==heart || this.perks.heart<3) && (i!==rapid || this.perks.rapid<4) && (i!==hands || this.perks.hands<2))
    // Something that stands, something else, and one more of anything.
    const take=(ok:(i:number)=>boolean)=>{
      const some=deck.filter(ok),i=some[Math.floor(Math.random()*some.length)]
      deck.splice(deck.indexOf(i),1)
      return i
    }
    this.cards=[take(i=>i<=burner),take(i=>i>burner),take(()=>true)]
    this.chosen=0
  }
  chill(i:number,until:number){this.chilled[i]=Math.max(this.chilled[i],until)}
  // One of each, to have them ready before the first one comes.
  samples():T.Object3D[]{return [...zombies.map((_,i)=>monster(i)),...wrecks.map((_,i)=>{const c=new Car();c.o.userData.variant=i;c.dress();return c.o})]}
  // The shock wave passes someone who stands on the floor right now.
  shakes(from:Point,p:Point,now:number){
    if(this.act!=='stomp')return false
    const t=now-this.since-quake.wait,r=quake.reach*t/quake.time,d=Math.hypot(p.x-from.x,p.z-from.z)
    return t>0 && t<quake.time && Math.abs(d-r)<.07 && p.y-from.y<.07
  }
  begin(act:Act,now:number){this.act=act;this.since=now}
  // The bars above whoever has been hit. A boss always has one.
  bars(wheels:boolean){
    const list:{o:Toy,kind:number}[]=wheels?this.cars:this.bodies
    this.crown.hide()
    for(const [i,plate] of this.plates.entries()){
      const e=list[i],worn=this.wear[i]
      if(!e?.o.visible || !worn && i!==this.boss){plate.hide();continue}
      const size=(wheels?wrecks:zombies)[e.kind].size,own=i===this.boss?this.crown:plate
      if(own!==plate)plate.hide()
      own.root.position.copy(e.o.position).y+=.245*size+(i===this.boss?.07:.03)
      if(i===this.boss)own.set({health:this.hp/this.full},0xff6a3d)
      else own.set({health:1-worn/8})
    }
  }
  // Runs on every phone, with the clock of the round.
  animate(now:number){
    for(const c of this.cars)if(c.o.visible)c.dress()
    for(const [i,{o}] of this.bodies.entries()){
      if(!o.visible)continue
      const {kind}=this.bodies[i],body=this.bodies[i].dress(),parts=body.userData.parts!,frozen=!!(this.cold&(1<<i))
      const gait=Math.sin(now*(6+6*zombies[kind].speed)*(frozen?.4:1)+i)
      parts[0].rotation.x=gait*.52
      parts[1].rotation.x=-gait*.52
      body.rotation.x=-.08
      body.rotation.z=gait*.08
      body.position.y=0
      if(kind===riot)parts[2].visible=!(this.bare&(1<<i))
      if(kind===bomber)parts[2].scale.setScalar(this.lit&(1<<i)?1.25+.3*Math.sin(now*40):1+.06*Math.sin(now*6))
      if(i===this.boss){
        const t=now-this.since
        if(this.act==='aim'){body.rotation.x=.3;body.position.x=.008*Math.sin(now*50)}
        else body.position.x=0
        if(this.act==='charge')body.rotation.x=.35
        if(this.act==='call')body.rotation.x=-.4*Math.sin(Math.min(1,t/.8)*Math.PI)
        // Up, and down with a thud.
        if(this.act==='stomp')body.position.y=t<quake.wait?.09*Math.sin(Math.min(1,t/quake.wait)*Math.PI):0
      }
    }
    const boss=this.boss>=0?this.bodies[this.boss].o:undefined,t=now-this.since
    this.line.visible=!!boss?.visible && this.act==='aim'
    if(boss && this.line.visible){
      this.line.position.copy(boss.position).y+=.012
      this.line.rotation.y=boss.rotation.y
      this.line.material.opacity=.35+.3*Math.sin(now*25)
    }
    const q=(t-quake.wait)/quake.time
    this.wavefront.visible=!!boss?.visible && this.act==='stomp' && q>0 && q<1
    if(boss && this.wavefront.visible){
      this.wavefront.position.copy(boss.position).y+=.02
      this.wavefront.scale.setScalar(Math.max(.01,q*quake.reach))
      this.wavefront.material.opacity=.85*(1-q*.6)
    }
    for(const [i,o] of this.coils.entries()){
      const f=(now%coilEvery)/coilEvery
      this.arcs[i].visible=o.visible && f<.3
      if(!o.visible)continue
      o.userData.parts![0].scale.setScalar(.8+.7*f)
      this.arcs[i].position.copy(o.position).y+=.05
      this.arcs[i].scale.setScalar(Math.max(.02,coilReach*f/.3))
    }
    for(const [i,o] of this.acid.entries())if(o.visible)o.rotation.set(now*7+i,now*5,0)
  }
  snapshot(now:number){
    const p=this.perks,time=(t:number)=>Math.max(0,Math.min(32767,Math.round(t)))
    return [this.wave|Number(this.calm)<<10,Math.min(999,this.left),time((this.until-now)*10),this.cards.reduce((n,c,i)=>n|(c+1)<<4*i,0),this.chosen,
      Math.min(7,p.power)|Math.min(7,p.rapid)<<3|p.heart<<6|Math.min(7,p.pockets)<<8|p.hands<<11,
      this.boss+1,time(1000*this.hp/this.full),acts.indexOf(this.act),time((now-this.since)*100),this.cold,this.lit,this.bare,...[0,5,10].map(k=>[0,1,2,3,4].reduce((n,i)=>n|this.wear[k+i]<<3*i,0))]
  }
  present(now:number,d:Int16Array){
    this.wave=Math.max(1,d[0]&1023)
    this.calm=!!(d[0]&1024)
    this.left=d[1]
    this.until=now+d[2]/10
    this.cards=[0,1,2].map(i=>((d[3]>>4*i)&15)-1).filter(i=>i>=0 && i<wares.length)
    this.chosen=d[4]&15
    this.perks={power:d[5]&7,rapid:(d[5]>>3)&7,heart:(d[5]>>6)&3,pockets:(d[5]>>8)&7,hands:(d[5]>>11)&3}
    this.boss=Math.min(this.bodies.length,Math.max(0,d[6]))-1
    this.full=1
    this.hp=Math.max(0,Math.min(1,d[7]/1000))
    this.act=acts[d[8]]??'walk'
    this.since=now-Math.max(0,d[9])/100
    this.cold=d[10];this.lit=d[11];this.bare=d[12]
    for(let i=0;i<15;i++)this.wear[i]=Math.max(0,d[13+Math.floor(i/5)])>>3*(i%5)&7
  }
}
