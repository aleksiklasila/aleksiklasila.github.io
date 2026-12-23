// Where a Rumble takes place. Each arena is a function of time alone: its
// size, how long it has been going and a seed. So every phone builds the same
// one, moving parts and all, and nothing of it has to be sent around.
export type Block={x:number,y:number,z:number,w:number,h:number,d:number,color:number,yaw:number,solid:boolean}
export type Ball={x:number,y:number,z:number,r:number,color:number}
// Something that knocks people away. A point or a bar from x, z to u, v, from
// y up to top. Without a direction it pushes outward.
export type Danger={x:number,z:number,u:number,v:number,r:number,y:number,top:number,dx:number,dz:number,force:number,up:number}
export type Sea='lava'|'water'|'ground'

// Decks stand this high above the real floor.
export const deck=.2
export const hash=(seed:number,i:number)=>{
  let n=Math.imul(seed+1,374761393)+Math.imul(i+1,668265263)|0
  n=Math.imul(n^n>>>13,1274126177)
  return ((n^n>>>16)>>>0)/4294967296
}
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
const mod=(v:number,n:number)=>(v%n+n)%n
const ease=(t:number)=>{const k=clamp(t,0,1);return k*k*(3-2*k)}

// One arena at one moment.
export class Scene {
  R=.5
  t=0
  seed=0
  level=0
  blocks:Block[]=[]
  balls:Ball[]=[]
  dangers:Danger[]=[]
  count=0
  round=0
  threats=0
  // How high it stands in the pool below.
  sea=.02
  // How it leans, for the eye.
  tip={x:0,z:0}
  at(level:number,R:number,t:number,seed:number){
    this.level=level;this.R=R;this.t=Math.max(0,t);this.seed=seed
    this.count=this.round=this.threats=0
    this.sea=.02
    this.tip.x=this.tip.z=0
    arenas[level].build(this)
    return this
  }
  rnd(i:number){return hash(this.seed,i)}
  // y is the bottom. Pieces are kept for the next frame.
  box(color:number,x:number,y:number,z:number,w:number,h:number,d:number,solid=false,yaw=0){
    const b=this.blocks[this.count]??={} as Block
    this.count++
    b.x=x;b.y=y;b.z=z;b.w=w;b.h=h;b.d=d;b.color=color;b.yaw=yaw;b.solid=solid
  }
  ball(color:number,x:number,y:number,z:number,r:number){
    const b=this.balls[this.round]??={} as Ball
    this.round++
    b.x=x;b.y=y;b.z=z;b.r=r;b.color=color
  }
  danger(x:number,z:number,r:number,y:number,top:number,force:number,up:number,dx=0,dz=0,u=x,v=z){
    const b=this.dangers[this.threats]??={} as Danger
    this.threats++
    b.x=x;b.z=z;b.u=u;b.v=v;b.r=r;b.y=y;b.top=top;b.dx=dx;b.dz=dz;b.force=force;b.up=up
  }
  // The top of whatever one could stand on there.
  top(x:number,z:number){
    let best:number|undefined
    for(let i=0;i<this.count;i++){
      const b=this.blocks[i]
      if(!b.solid)continue
      let u=x-b.x,v=z-b.z
      if(b.yaw){const c=Math.cos(b.yaw),s=Math.sin(b.yaw),a=c*u-s*v;v=s*u+c*v;u=a}
      if(Math.abs(u)<b.w/2 && Math.abs(v)<b.d/2 && (best===undefined || b.y+b.h>best))best=b.y+b.h
    }
    return best!==undefined && best>this.sea?best:undefined
  }
  // How close a danger is, below zero when it hits.
  near(d:Danger,x:number,z:number){
    const a=d.u-d.x,b=d.v-d.z,l=a*a+b*b,t=l?clamp(((x-d.x)*a+(z-d.z)*b)/l,0,1):0
    return Math.hypot(x-d.x-t*a,z-d.z-t*b)-d.r
  }
  // Whoever is below this is out.
  get sink(){return Math.max(this.sea-.012,deck*.5)}
}

const five=[-2,-1,0,1,2]
// A deck of five by five tiles, each of which stands until its time is up. It
// shakes before it goes.
function tiles(s:Scene,falls:(i:number,ring:number)=>number,color:(i:number,ring:number)=>number){
  const w=.4*s.R
  for(const v of five)for(const u of five){
    const i=(v+2)*5+u+2,ring=Math.max(Math.abs(u),Math.abs(v)),left=falls(i,ring)-s.t
    if(left<-.7)continue
    const warn=left<1.3,shake=warn && left>0?.004*Math.sin(s.t*70+i):0,down=left<0?4*left*left:0
    s.box(warn?0xff6a4d:color(i,ring),u*w+shake,deck-.07-down,v*w-shake,w-.006,.07,w-.006,left>0)
  }
}
// The outer tiles go first, the one in the middle never.
const outside=(s:Scene,from:number,pace:number)=>(i:number,ring:number)=>ring?from+pace*(8*(2-ring)*(ring<2?1.1:1)+(ring===2?16:8)*s.rnd(i+300)):Infinity
const legs=(s:Scene,color:number,r=.62*s.R)=>{for(const x of [-1,1])for(const z of [-1,1])s.box(color,x*r,0,z*r,.05,deck-.07,.05)}

type Flow={x:number,z:number}
export type Arena={name:string,info:string,color:number,icon:string,sea:Sea,
  // How well feet hold, 1 is normal.
  grip?:number,
  build(s:Scene):void,
  // What the ground does to someone who stands on it, in m/s.
  flow?(s:Scene,x:number,z:number):Flow|undefined,
  // Where the four start, in units of the radius.
  spots?:[number,number][]
}
const street=[-.8,-.4,0,.4,.8],river=[-.75,-.25,.25,.75]
// How far trucks and logs have come, faster all the time.
const trucks=(t:number)=>.36*t+.0085*t*t,logs=(t:number)=>.1*t+.0019*t*t
const spun=(t:number)=>.35*t+.011*t*t,spin=(t:number)=>.35+.022*t
// When and where the meteors come down.
const meteor=(s:Scene,k:number)=>{
  let at=3
  for(let i=0;i<k;i++)at+=Math.max(.5,1.7-.055*i)
  return {at,i:Math.floor(25*s.rnd(k*3+7))}
}
const signs=(s:Scene,k:number)=>{let at=3.5;for(let i=0;i<k;i++)at+=Math.max(1.35,3.2-.13*i);return at}
const uncouple=26

export const arenas:Arena[]=[
  {name:'Wrestling ring',info:'The ropes hold whoever walks. Not whoever flies',color:0xff5a6e,sea:'ground',
    icon:'M4 19V6m16 13V6M4 9h16M4 13h16M3 19h18',
    build(s){
      // Later on the ropes come off, and then the edges.
      const S=s.R*(s.t<42?.86:s.t<56?.7:.52),on=s.t<30,warn=s.t>39 && s.t<42 || s.t>53 && s.t<56
      s.box(0x2c3a63,0,0,0,2*S-.04,deck-.03,2*S-.04)
      s.box(0xeef3f7,0,deck-.03,0,2*S,.03,2*S,true)
      const rim=warn && Math.sin(s.t*14)>0?0xffb02e:0xff5a6e
      for(const e of [-1,1]){s.box(rim,e*(S-.02),deck,0,.04,.002,2*S);s.box(rim,0,deck,e*(S-.02),2*S,.002,.04)}
      s.box(0x5b7cff,0,deck,0,.16,.002,.16,false,Math.PI/4)
      for(const x of [-1,1])for(const z of [-1,1])s.box(x*z>0?0xff5a6e:0x3fa7ff,x*S,deck-.03,z*S,.035,on?.23:.05,.035)
      if(on)for(const [k,h] of [.07,.12,.17].entries())for(const e of [-1,1]){
        const c=[0xffffff,0xff5a6e,0xffffff][k]
        s.box(c,e*S,deck+h,0,.009,.009,2*S);s.box(c,0,deck+h,e*S,2*S,.009,.009)
      }
    },
    flow(s,x,z){
      if(s.t>=30)return
      const S=.86*s.R-.065,u=Math.abs(x)-S,v=Math.abs(z)-S
      return u>0 || v>0?{x:u>0?-1.1*Math.sign(x):0,z:v>0?-1.1*Math.sign(z):0}:undefined
    }},
  {name:'High-rise',info:'The lava climbs. So should you',color:0xff7a1f,sea:'lava',
    icon:'M4 21v-6h4v-5h4V5h4v5h2v5h2v6zM2 21h20',
    build(s){
      const tops=[.14,.27,.4],size=[1,.66,.36]
      for(let k=0;k<3;k++){
        const r=size[k]*s.R,y=k?tops[k-1]:0,h=tops[k]-y
        s.box([0x5f6f8c,0x74869f,0x8fa3b8][k],0,y,0,2*r,h,2*r,true)
        // Windows, and a parapet to see the edge.
        for(let i=-2;i<=2;i++)for(const e of [-1,1]){
          const c=s.rnd(i+k*7+e*3+40)>.45?0xffe08a:0x2a3648
          s.box(c,i*.38*r,y+.045,e*r,.17*r,.045,.008);s.box(c,e*r,y+.045,i*.38*r,.008,.045,.17*r)
        }
        for(const e of [-1,1]){s.box(0xe8eef2,e*(r-.008),y+h,0,.016,.004,2*r);s.box(0xe8eef2,0,y+h,e*(r-.008),2*r,.004,.016)}
      }
      s.box(0xff5a6e,0,.4,0,.13*s.R,.003,.5*s.R)
      s.sea=.025+Math.max(0,s.t-7)*.0085+.004*Math.sin(s.t*2)
    },spots:[[-.83,-.83],[.83,-.83],[.83,.83],[-.83,.83]]},
  {name:'Meteor shower',info:'Watch the shadows. Every hit costs a tile',color:0xffa531,sea:'lava',
    icon:'M14 14a4 4 0 1 1-6 5.300 4 4 0 0 1 6-5.300M14 12l7-9M10 11l5-7M17 16l4-5',
    build(s){
      const gone=new Float64Array(25).fill(Infinity),w=.4*s.R
      for(let k=0;k<90;k++){
        const {at,i}=meteor(s,k)
        if(at>s.t+1.4)break
        // Two to break a tile, one for those in a hurry at the end.
        if(gone[i]>at)gone[i]=at
        const left=at-s.t,x=(i%5-2)*w,z=(Math.floor(i/5)-2)*w
        if(left>0){
          const r=.17*(1-.75*left/1.4)
          for(let j=0;j<3;j++)s.box(0x3a0d08,x,deck+.002+.0003*j,z,1.85*r,.002,1.1*r,false,j*Math.PI/3)
          s.ball(0xff7a1f,x+.5*left,deck+.045+1.5*left,z+.25*left,.05)
          s.ball(0xffd23f,x+.5*left+.05,deck+.125+1.5*left,z+.25*left+.025,.03)
          s.ball(0xffe9b0,x+.5*left+.09,deck+.19+1.5*left,z+.25*left+.045,.018)
        }else if(left>-.16)s.danger(x,z,.13,deck-.05,deck+.2,1.4,1.6)
      }
      tiles(s,i=>gone[i]+(gone[i]<Infinity?.45:0),i=>i%2?0x8a6f5c:0x9c806a)
      legs(s,0x4c3b31)
    }},
  {name:'Shark boat',info:'It rolls, it breaks up, and they are hungry',color:0x3fa7ff,sea:'water',
    icon:'M3 14h18l-3 5H6zM12 14V4l6 7h-6M2 21q3-2 5 0t5 0 5 0 5 0',
    build(s){
      const long=1.12*s.R,wide=.7*s.R,n=8,d=2*long/n,swell=Math.min(1,.35+s.t/45),bob=.012*Math.sin(s.t*1.3)
      s.sea=.045
      s.tip.x=.055*swell*Math.sin(s.t*.95)
      for(let i=0;i<n;i++){
        // Planks go from both ends.
        const z=-long+(i+.5)*d,end=Math.min(i,n-1-i),at=13+11*end+(i>=n/2?5.5:0),left=end>2?Infinity:at-s.t
        if(left<-.8)continue
        const warn=left<1.5,down=left<0?3*left*left:0,shake=warn && left>0?.004*Math.sin(s.t*60):0,slim=end?1:.72
        s.box(warn?0xff6a4d:i%2?0xb98247:0xc8925a,shake,deck-.05+bob-down,z,2*wide*slim,.05,d-.006,left>0)
        for(const e of [-1,1])s.box(0x7a4a2a,e*(wide*slim-.012),deck-.13+bob-down,z,.024,.08,d)
      }
      s.box(0xe8eef2,0,deck+bob,0,.02,.42,.02)
      s.box(0xff5a6e,.07,deck+.32+bob,0,.12,.08,.006)
      // Fins go round, and now and then one of them jumps over.
      const around=s.t*(.5+.012*s.t)
      for(let k=0;k<3;k++){
        const a=around+k*2.1,x=1.0*s.R*Math.sin(a),z=1.45*s.R*Math.cos(a)
        s.box(0x4d6478,x,.03,z,.012,.075,.055,false,a+Math.PI/2)
        s.box(0x4d6478,x,.03,z,.03,.03,.11,false,a+Math.PI/2)
      }
      for(let k=0;k<9;k++){
        const at=8+k*Math.max(4.2,6.2-.3*k),u=s.t-at
        if(u<-1.2 || u>1.25)continue
        const z=(s.rnd(k+60)-.5)*1.1*s.R,e=k%2?1:-1
        if(u<0){s.box(0xffe08a,0,deck+bob+.002,z,1.3*wide,.002,.03+.05*(1+u/1.2));continue}
        const v=u/1.25,x=e*(1.5*v-.75)*2*s.R,y=.02+.62*4*v*(1-v)*.62
        s.box(0x5f7c93,x,y,z,.21,.07,.075,false,0);s.box(0xe8eef2,x,y-.006,z,.18,.02,.06)
        s.box(0x5f7c93,x-e*.12,y+.01,z,.05,.1,.015);s.box(0x4d6478,x,y+.07,z,.05,.045,.012)
        s.danger(x,z,.09,y-.02,y+.1,1.4,1.6,e,0)
      }
    },
    flow(s){const swell=Math.min(1,.35+s.t/45);return {x:.3*swell*Math.sin(s.t*.95+.5),z:0}},
    spots:[[-.35,-.6],[.35,-.6],[.35,.6],[-.35,.6]]},
  {name:'Log river',info:'Keep hopping. It all goes over the edge',color:0x2fc4c0,sea:'water',
    icon:'M3 8h11a3 3 0 0 1 0 6H3M10 14h11M3 20q3-2 5 0t5 0 5 0 3 0M5 11h6',
    build(s){
      const w=.5*s.R,long=1.05*s.R*Math.max(.55,1-.009*s.t),gap=1.5*s.R,edge=1.5*s.R
      s.sea=.05
      for(const [k,v] of river.entries()){
        const way=k%2?1:-1,go=way*logs(s.t)*(1+.18*k),n=3
        for(let i=0;i<n;i++){
          const x=mod(go+i*gap+n*gap/2,n*gap)-n*gap/2,y=deck-.09
          if(Math.abs(x)>edge)continue
          const half=long/2
          s.box(k%2?0x9a6a3c:0x8a5c33,x,y,v*s.R,long,.09,w-.012,true)
          for(const e of [-1,1])s.box(0xe6c79a,x+e*half,y+.012,v*s.R,.006,.066,w-.04)
          for(let j=-1;j<=1;j++)s.box(0x6e4726,x+j*long*.3,y+.09,v*s.R+.03*j,.05,.003,.02)
        }
      }
      for(const e of [-1,1])for(const f of [-1,1])s.box(0x7c8a90,e*1.45*s.R,0,f*1.12*s.R,.09,.17,.08,false,.4*e*f)
    },
    flow(s,x,z){
      const k=clamp(Math.floor((z/s.R+1)*2),0,3)
      return {x:(k%2?1:-1)*(.1+.0038*s.t)*(1+.18*k),z:0}
    },spots:[[0,-.75],[0,-.25],[0,.25],[0,.75]]},
  {name:'Rush hour',info:'Mind the trucks. Later they use the sidewalk too',color:0xffd23f,sea:'ground',
    icon:'M2 8h11v8H2zM13 11h5l3 3v2h-8M6 18.500a1.500 1.500 0 1 0 .1 0M17 18.500a1.500 1.500 0 1 0 .1 0',
    build(s){
      s.box(0x3d454d,0,deck-.05,0,2*s.R,.05,2*s.R,true)
      s.box(0x2b3138,0,0,0,1.7*s.R,deck-.05,1.7*s.R)
      for(const e of [-1,1])s.box(0xb9c2c6,0,deck,e*.8*s.R,2*s.R,.003,.4*s.R)
      for(const z of [-.6,-.2,.2,.6])for(let i=-2;i<=2;i++)s.box(0xffffff,i*.4*s.R,deck,z*s.R,.16*s.R,.004,.012)
      for(const [k,v] of street.entries()){
        const walk=Math.abs(v)>.5
        if(walk && s.t<24)continue
        const way=k%2?1:-1,gap=3.6*s.R,x=mod(trucks(s.t)*(1+.12*k%.3)+gap*s.rnd(k+20),gap)-gap/2
        // Lamps where the next one comes from.
        const soon=x>gap/2-.5*s.R || x<-1.05*s.R
        s.box(soon && Math.sin(s.t*18)>0?0xff4a3d:0x5a2a26,-way*1.06*s.R,deck+.02,v*s.R,.02,.045,.045)
        if(Math.abs(x)>1.5*s.R)continue
        const X=way*x,z=v*s.R,c=[0x3fa7ff,0xff5a6e,0xffb347,0x5fd38a,0xb57bff][k]
        s.box(c,X-way*.03,deck+.025,z,.15,.12,.115);s.box(0xf4f7fa,X+way*.08,deck+.025,z,.06,.085,.105)
        s.box(0x20303c,X+way*.112,deck+.065,z,.004,.035,.09)
        for(const a of [-.07,.075])for(const e of [-1,1])s.box(0x1b2024,X+a,deck,z+e*.052,.045,.045,.02)
        s.danger(X-way*.05,z,.065,deck,deck+.14,1.2,1.6,way,0,X+way*.07,z)
      }
    },spots:[[-.6,-.8],[.6,-.8],[.6,.8],[-.6,.8]]},
  {name:'Turntable',info:'It turns faster and faster. Jump the bar',color:0xb57bff,sea:'ground',
    icon:'M12 3a9 9 0 1 0 .1 0M12 9a3 3 0 1 0 .1 0M12 12l6-6',
    build(s){
      const a=spun(s.t),wide=.536*s.R
      for(let i=0;i<6;i++)s.box(i%2?0x7b56d9:0x8d69e6,0,deck-.045-.0004*i,0,2*s.R,.045,wide,true,a+i*Math.PI/6)
      for(let i=0;i<6;i++){const b=a+i*Math.PI/3;s.box(0xffe08a,.82*s.R*Math.cos(b),deck,-.82*s.R*Math.sin(b),.12*s.R,.003,.05*s.R,false,b)}
      s.box(0x2b2f45,0,0,0,.3*s.R,deck-.05,.3*s.R)
      s.box(0xffd23f,0,deck,0,.1,.07,.1,false,-a)
      if(s.t<6)return
      // Against the turn, and longer all the time.
      const b=-.9*(s.t-6)-.012*(s.t-6)**2,l=s.R*Math.min(.98,.35+.05*(s.t-6)),x=l*Math.cos(b),z=-l*Math.sin(b)
      for(const e of [1,-1])for(let i=0;i<4;i++)s.box(i%2?0xf4f7fa:0xff5a52,e*x*(i+.5)/4,deck+.03,e*z*(i+.5)/4,l/4,.026,.026,false,b)
      const w=-.9-.024*(s.t-6)
      for(const e of [1,-1])s.danger(e*.12*x,e*.12*z,.018,deck+.01,deck+.06,1,.8,Math.sign(w)*e*z/l,-Math.sign(w)*e*x/l,e*x,e*z)
    },
    flow(s,x,z){const w=spin(s.t);return {x:w*z+.085*w*w*x,z:-w*x+.085*w*w*z}}},
  {name:'Thin ice',info:'Slippery, and there is less of it all the time',color:0x9fe8ff,sea:'water',grip:.16,
    icon:'M12 2v20M3.500 7l17 10M20.500 7l-17 10',
    build(s){
      s.sea=.06
      tiles(s,outside(s,7,1.05),i=>i%2?0xdff5ff:0xc7ecfb)
      for(let i=0;i<4;i++){
        const a=i*1.6+.3+.05*Math.sin(s.t*.4+i),r=1.32*s.R
        s.box(0xeefaff,r*Math.sin(a),.02+.008*Math.sin(s.t+i),r*Math.cos(a),.13,.07,.1,false,a*3)
      }
    }},
  {name:'Factory',info:'The belts want you off. They change their mind',color:0xff9635,sea:'lava',
    icon:'M4 9h16a3 3 0 0 1 0 6H4a3 3 0 0 1 0-6zM7 12h.1M12 12h.1M17 12h.1M9 5l3-2-3-2M12 3H5',
    build(s){
      const w=.5*s.R
      for(const [k,v] of river.entries()){
        s.box(0x343c44,0,deck-.06,v*s.R,2*s.R,.06,w-.006,true)
        const way=belt(s,k),at=mod(moved(s,k),.4*s.R),stop=mod(s.t,7)>5.8
        for(let i=-3;i<=2;i++){
          const x=i*.4*s.R+at+.2*s.R
          if(Math.abs(x)<.97*s.R)for(const e of [-1,1])s.box(stop && Math.sin(s.t*16)>0?0xff5a3d:0xffb02e,x-way*.02,deck,v*s.R+e*.055*s.R*1.6,.11*s.R,.003,.03,false,e*way*.75)
        }
        for(const e of [-1,1])s.box(0x9fb2c0,e*s.R,deck-.055,v*s.R,.02,.05,w-.02)
      }
      legs(s,0x4a545c,.8*s.R)
      // A press comes down in the middle for those who sit it out.
      const k=Math.floor((s.t-12)/6),u=mod(s.t-12,6)
      if(k<0)return
      const x=(s.rnd(k+80)-.5)*1.1*s.R,z=(s.rnd(k+90)-.5)*1.1*s.R,h=u<4?.75:u<4.15?.75*(1-(u-4)/.15):u<4.7?0:.75*(u-4.7)/1.3
      s.box(0xff4a3d,x,deck+.002,z,.26,.002,.26)
      s.box(0x8a979c,x,deck+h,z,.24,.09,.24);s.box(0xffd23f,x,deck+h,z,.245,.02,.245);s.box(0x6b767c,x,deck+h+.09,z,.05,.75,.05)
      if(u>4.08 && u<4.3)s.danger(x,z,.14,deck-.02,deck+.12,1.2,1.6)
    },
    flow(s,_x,z){return {x:belt(s,clamp(Math.floor((z/s.R+1)*2),0,3))*pull(s.t),z:0}}},
  {name:'Wrecking ball',info:'Duck, jump, or push someone else in front',color:0x9fb2c0,sea:'ground',
    icon:'M12 2l-5 9M6 11a5 5 0 1 0 .1 0M3 2h18',
    build(s){
      tiles(s,outside(s,22,1.3),i=>i%2?0xd9b36c:0xcaa35c)
      legs(s,0x5a4a30)
      for(let k=0;k<(s.t>28?2:1);k++){
        const pace=1.35+.02*s.t,a=s.t*.17+k*Math.PI/2,at=swing(s.t)+k*1.2,l=1.35*s.R*Math.sin(at),v=Math.cos(at)*pace
        const x=l*Math.cos(a),z=l*Math.sin(a),y=deck+.1+.42*l*l,on=Math.min(1,s.t/2.5)
        s.ball(0x4b555c,x,y+.9*(1-ease(on)),z,.085)
        const n=9
        for(let i=1;i<=n;i++)s.ball(0x9fb2c0,x*(1-i/n),y+(1.15-y)*i/n+.9*(1-ease(on)),z*(1-i/n),.01)
        if(on===1 && Math.abs(v)>.25)s.danger(x,z,.08,y-.085,y+.085,1+.25*Math.abs(v),1.6,Math.sign(v)*Math.cos(a),Math.sign(v)*Math.sin(a))
      }
    }},
  {name:'Pinball',info:'Bumpers send you flying. Use them',color:0xff4fa3,sea:'lava',
    icon:'M7 7a2.500 2.500 0 1 0 .1 0M17 7a2.500 2.500 0 1 0 .1 0M12 13a2.500 2.500 0 1 0 .1 0M5 21l5-2M19 21l-5-2',
    build(s){
      tiles(s,outside(s,24,1.2),i=>i%2?0x31407a:0x2a376b)
      legs(s,0x1b2447)
      const a=s.t*.22
      for(let i=0;i<4;i++){
        const r=i?.58*s.R:0,b=a+i*2*Math.PI/3,x=r*Math.sin(b),z=r*Math.cos(b),c=[0xffd23f,0xff4fa3,0x5fd6ff,0x72f1cd][i]
        if(s.top(x,z)===undefined)continue
        const beat=1+.05*Math.sin(s.t*9+i*2)
        s.box(0xf4f7fa,x,deck,z,.095,.03,.095,false,b);s.ball(c,x,deck+.065,z,.055*beat)
        s.danger(x,z,.062,deck-.01,deck+.12,1.2,.8)
      }
    }},
  {name:'Train roof',info:'Jump the signs. The last car won’t stay',color:0x72f1cd,sea:'ground',
    icon:'M5 5h14v10H5zM8 19l-2 2m10-2 2 2M9 15h.1M15 15h.1M12 5v10',
    build(s){
      const wide=.58*s.R,car=1.1*s.R,off=Math.max(0,s.t-uncouple),gone=.05*off*off+.04*off
      // The track rushes by below.
      for(let i=0;i<9;i++){
        const z=mod(i*.36*s.R+1.1*s.t,3.24*s.R)-1.62*s.R
        s.box(0x6e5a44,0,.004,z,1.5*wide,.012,.05)
      }
      for(const e of [-1,1])s.box(0xb9c2c6,e*.5*wide,.016,0,.014,.014,3*s.R)
      for(const [k,c] of [0x2f9e8a,0xd8574a].entries()){
        const z=(k?1:-1)*car/2+(k?.02+gone:0)
        if(z>2.2*s.R)continue
        const warn=k && s.t>uncouple-3 && s.t<uncouple+4 && Math.sin(s.t*14)>0
        s.box(warn?0xffb02e:c,0,.05,z,2*wide,deck-.05,car-.025,true)
        s.box(0xf4f7fa,0,deck,z,.3*wide,.003,car-.06)
        for(const e of [-1,1])for(let i=-1;i<=1;i++)s.box(0x20303c,e*wide,.1,z+i*car*.28,.006,.055,car*.18)
      }
      for(let k=0;k<40;k++){
        const u=s.t-signs(s,k)
        if(u<-1.6)break
        const pace=1.05+.03*k,z=u*pace
        if(z<-1.7*s.R || z>2*s.R)continue
        s.box(0xffd23f,0,deck+.03,z,2.5*wide,.035,.02);s.box(0x20262b,0,deck+.031,z-.011,2*wide,.012,.004)
        for(const e of [-1,1])s.box(0x7c8a90,e*1.25*wide,0,z,.025,deck+.1,.025)
        s.danger(-1.2*wide,z,.018,deck+.015,deck+.07,1,.8,0,1,1.2*wide,z)
      }
    },
    flow(s,_x,z){const off=s.t-uncouple;return off>0 && z>.02*s.R+.05*off*off?{x:0,z:.1*off+.04}:undefined},
    spots:[[-.3,-.75],[.3,-.35],[-.3,.35],[.3,.75]]}
]
// Which way a belt runs. They swap every seven seconds.
function belt(s:Scene,k:number){return (k+Math.floor(s.t/7))%2?1:-1}
function pull(t:number){return .16+.007*t}
// How far its pattern has moved.
function moved(s:Scene,k:number){
  const n=Math.floor(s.t/7),far=(t:number)=>.16*t+.0035*t*t
  let d=0
  for(let i=0;i<=n;i++)d+=((k+i)%2?1:-1)*(far(Math.min(s.t,7*(i+1)))-far(7*i))
  return d
}
// The phase of the pendulum, which speeds up.
function swing(t:number){return 1.35*t+.01*t*t}
