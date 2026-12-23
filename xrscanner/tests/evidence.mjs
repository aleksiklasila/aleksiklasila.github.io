// Learns the table in src/chart.ts that says how much a pair of heights tells
// about whether two scans lie on top of each other. Two simulated phones with
// the depth errors of real ones look around in random rooms, and pairs at the
// true place are counted against pairs by chance.
//
//   node --experimental-strip-types tests/evidence.mjs [rooms]
import {Matrix4} from 'three'
import {GameScan} from '../src/gameScan.ts'
import {Ground} from '../src/ground.ts'
import {simulate} from '../src/demo.ts'
import {dirty} from './rough.mjs'
import {inverse,project} from '../src/alignment.ts'
import {Chart,level,outline,squeeze,survey,tall} from '../src/chart.ts'

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
// One room seen by two phones: the chart of one, the outline of the other and
// where that one really is.
export function pair(seed){
  let s=seed*48271
  const rnd=()=>(s=s*16807%2147483647)/2147483647
  for(let i=0;i<9;i++)rnd()
  const hx=1.7+1.3*rnd(),hz=1.7+1.3*rnd(),boxes=[]
  for(let i=1+Math.floor(rnd()*5);i--;){
    const w=.25+rnd()*.8,d=.25+rnd()*.6,x=(rnd()*2-1)*(hx-w),z=(rnd()*2-1)*(hz-d)
    boxes.push([x-w,0,z-d,x+w,.25+rnd()*.9,z+d])
  }
  const all=[[-hx,-.08,-hz,hx,0,hz],[-hx-.1,0,-hz,-hx,2.4,hz],[hx,0,-hz,hx+.1,2.4,hz],[-hx,0,-hz-.1,hx,2.4,-hz],[-hx,0,hz,hx,2.4,hz+.1],...boxes]
  const noise=[0,.03,.06][seed%3]
  const spot=()=>({x:(rnd()*2-1)*(hx-.6),y:0,z:(rnd()*2-1)*(hz-.6)}),origin=()=>({x:rnd()*4-2,y:rnd()*.4-.2,z:rnd()*4-2,yaw:rnd()*6-3})
  const scan=(own,at,turn,frames)=>{
    const g=new GameScan(),map=new Ground(),i=inverse(own),to=new Matrix4().makeRotationY(i.yaw).setPosition(i.x,i.y,i.z),c=project(i,at),start=rnd()*6
    for(let k=0;k<frames;k++){
      const a=start+turn*k/frames,r=.8+.7*Math.sin(k*.9)
      const f=dirty(simulate([at.x-.3*Math.sin(a),1.45,at.z-.3*Math.cos(a)],[at.x+r*Math.sin(a),0,at.z+r*Math.cos(a)],all,k*100,120,160,.004),noise,rnd)
      f.pose=to.clone().multiply(new Matrix4().fromArray(f.pose)).toArray()
      map.apply(g.update(f,[c.x,c.z]).changes)
    }
    return map
  }
  const a=origin(),b=origin(),here=spot(),host=scan(a,spot(),3+3.3*rnd(),40),guest=scan(b,here,1.5+4.7*rnd(),30),chart=new Chart()
  for(let u=-5;u<5;u++)for(let v=-5;v<5;v++){
    const {data,known}=survey(host,u,v,-a.y)
    if(known>=8)chart.store(u,v,-a.y,squeeze(data),0)
  }
  const back=inverse(a),center=project(inverse(b),here)
  return {chart,own:outline(guest,center,-b.y),center,y:chart.middle().y+b.y,truth:{...project(back,b),yaw:wrap(b.yaw+back.yaw)}}
}

if(process.argv[1]?.endsWith('evidence.mjs')){
  const rooms=Number(process.argv[2]??240),n=tall+1,both=new Float64Array(n*n),mine=new Float64Array(n),theirs=new Float64Array(n)
  let seed=5
  const rnd=()=>(seed=seed*16807%2147483647)/2147483647
  for(let k=1;k<=rooms;k++){
    const {chart,own,center,y,truth}=pair(k),{cells,width,height,left,near,base}=chart.flat(),p=project(truth,center)
    const count=cells.reduce((s,c)=>s+Number(c>0),0)
    for(const c of cells)if(c)theirs[c]+=1/count
    for(let i=0;i<own.length;i+=4)mine[level(own[i+1]+y-base)]+=4/own.length
    // A bit off, as the best place that is found will be.
    for(let r=0;r<6;r++){
      const yaw=truth.yaw+(rnd()-.5)*.06,x=p.x+(rnd()-.5)*.06,z=p.z+(rnd()-.5)*.06,c=Math.cos(yaw),s=Math.sin(yaw)
      for(let i=0;i<own.length;i+=4){
        const u=own[i]-center.x,v=own[i+2]-center.z,a=Math.floor((x+c*u+s*v-left)/.1),b=Math.floor((z-s*u+c*v-near)/.1)
        const l=a<0 || b<0 || a>=width || b>=height?0:cells[b*width+a]
        if(l)both[level(own[i+1]+y-base)*n+l]++
      }
    }
  }
  const sum=a=>a.reduce((s,v)=>s+v,0),pairs=sum(both),m=sum(mine),t=sum(theirs)
  for(let i=1;i<n;i++)console.log(Array.from({length:tall},(_,j)=>{
    const chance=(mine[i]/m+1e-4)*(theirs[j+1]/t+1e-4)
    // One big sofa is not a hundred proofs, so no pair says too much.
    return String(Math.round(10*Math.max(-1.5,Math.min(1.5,Math.log((both[i*n+j+1]+1)/(chance*pairs+1)))))).padStart(3)
  }).join(' '))
}
