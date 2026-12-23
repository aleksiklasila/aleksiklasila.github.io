import {GameScan} from '../src/gameScan.ts'
import {Ground} from '../src/ground.ts'
import {simulate} from '../src/demo.ts'
// Depth like a phone makes it from motion: errors in blobs, a scale per
// picture, edges smeared. rel is the share of the distance it is off by.
export function dirty(f,rel,rand,blur=2){
  const {width:w,height:h,depth:d}=f,gw=Math.ceil(w/16)+2,gh=Math.ceil(h/16)+2
  const n=()=>Math.sqrt(-2*Math.log(1-rand()))*Math.cos(6.283*rand())
  const g=Float32Array.from({length:gw*gh},n),s=1+n()*rel*.4
  const t=new Float32Array(d)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let a=0,c=0;for(let k=-blur;k<=blur;k++){const q=x+k;if(q>=0&&q<w&&t[y*w+q]){a+=t[y*w+q];c++}}
    const u=x/16,v=y/16,i=u|0,j=v|0,p=u-i,r=v-j,e=(g[j*gw+i]*(1-p)+g[j*gw+i+1]*p)*(1-r)+(g[(j+1)*gw+i]*(1-p)+g[(j+1)*gw+i+1]*p)*r
    d[y*w+x]=c&&t[y*w+x]?a/c*s*(1+rel*e):0}
  return f
}
// A room the way the app scans it. look scans on during a game, from where
// the phone is.
export function live(half,boxes,rel=.03,frames=100,seed=1){
  let s=seed*7919;const rand=()=>(s=s*16807%2147483647)/2147483647
  const scan=new GameScan(),world=new Ground(),b3=[[-half,-.08,-half,half,0,half],[-half-.1,0,-half,-half,2.4,half],[half,0,-half,half+.1,2.4,half],[-half,0,-half-.1,half,2.4,-half],[-half,0,half,half,2.4,half+.1],...boxes.map(b=>[b[0],0,b[1],b[2],b[4],b[3]])]
  for(let i=0;i<frames;i++){
    const a=i/frames*Math.PI*4,r=half*(.35+.2*Math.sin(a*.7)),x=r*Math.sin(a),z=r*Math.cos(a),q=a+2.2+.7*Math.sin(a*3),l=.7+.7*rand()
    const f=dirty(simulate([x,1.4+.1*Math.sin(a*2),z],[x+l*Math.sin(q)*1.3,0,z+l*Math.cos(q)*1.3],b3,100*i,120,160,.004),rel,rand)
    world.apply(scan.update(f,[0,0]).changes)
  }
  let n=frames
  const look=(e,g,focus)=>{const a=n++*100,f=dirty(simulate(e.toArray(),g.toArray(),b3,a,120,160,.004),rel,rand);world.apply(scan.update(f,focus).changes)}
  return {world,look}
}
