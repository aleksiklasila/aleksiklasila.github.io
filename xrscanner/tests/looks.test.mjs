import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Scene,Vector3} from 'three'
import {Juice} from '../src/juice.ts'
import {makeRide} from '../src/rides.ts'
import {rideNames} from '../src/chassis.ts'
import {Round} from '../src/round.ts'
import {Halo,Plate} from '../src/status.ts'
import * as horde from '../src/horde.ts'

const paints=ride=>{
  const seen=new Set()
  ride.root.traverse(o=>{
    const c=o.geometry?.attributes.color
    if(c)for(let i=0;i<c.count;i++)seen.add([c.getX(i),c.getY(i),c.getZ(i)].map(v=>v.toFixed(3)).join())
    else if(o.material?.color)seen.add(o.material.color.toArray().map(v=>v.toFixed(3)).join())
  })
  return seen
}

test('every ride shows the color of its player and gets its own look back',()=>{
  for(const kind of rideNames){
    const a=makeRide(kind),b=makeRide(kind),before=paints(a)
    a.tint(0xd78aff)
    const after=paints(a)
    assert.ok([...after].some(c=>!before.has(c)),kind+' changes')
    assert.deepEqual(paints(b),before,kind+' leaves others alone')
    a.tint(0xffad42,false)
    assert.deepEqual(paints(a),before,kind)
  }
})

test('the arrow leads to a lost ride first, then to the goal, in any frame of a guest',()=>{
  const style={setProperty(){}},pointer={dataset:{},style,hidden:true,animate(){}}
  const panel={clientWidth:360,clientHeight:740,querySelector:id=>id==='#pointer'?pointer:{dataset:{},style,children:[{},{}]}}
  const juice=new Juice(new Scene(),panel,()=>{}),mine=new Vector3(0,0,-1)
  const r=new Round()
  r.start('trial','crawler',60)
  r.started=true
  r.target.visible=true
  const camera=(x,z)=>new Matrix4().lookAt(new Vector3(0,.8,.2),new Vector3(x,0,z),new Vector3(0,1,0)).setPosition(0,.8,.2).elements
  juice.round=r
  for(const frame of [undefined,{x:3,y:0,z:-2,yaw:1.2}]){
    juice.frame=frame
    const show=(goal,looking)=>{
      const p=new Vector3(...goal)
      // The goal of the round lies in the frame of the host.
      if(frame){p.x-=frame.x;p.y-=frame.y;p.z-=frame.z;p.applyAxisAngle(new Vector3(0,1,0),-frame.yaw)}
      r.target.position.copy(p)
      juice.point({openPopup:false},camera(...looking),mine)
      return pointer.hidden?'none':pointer.dataset.tone
    }
    assert.equal(show([0,0,-1.3],[0,-1]),'none')
    assert.equal(show([4,0,-1],[0,-1]),'gold')
    assert.equal(show([4,0,-1],[0,3]),'me')
  }
})

test('the last one starts a race in front, and a new track decides between equals',()=>{
  const r=new Round()
  r.start('rally','crawler',60,3)
  r.rally.stage='ready'
  r.arena.joined=15
  const {start}=r.rally,row=id=>{const {at}=r.lineup(id);return Math.round(at.distanceTo(start.position)*100)>20}
  r.arena.scores=[9,2,5,0]
  assert.deepEqual([0,1,2,3].map(row),[true,false,true,false])
  r.arena.scores.fill(0)
  const front=[0,0,0,0]
  for(let i=0;i<40;i++){start.position.set(i*.01,0,0);for(const k of [0,1,2,3])if(!row(k))front[k]++}
  assert.deepEqual(front,[20,20,20,20])
  // Two of them share the front row, whatever their seats are.
  r.arena.joined=0b1010
  assert.ok(!row(1) && !row(3))
})

test('rings and bars show as much as is left',()=>{
  const plate=new Plate(.2,.02),[back,fill,guard]=plate.root.children
  plate.set({health:.5})
  // Starts at the left end of the back, whatever its width.
  assert.ok(Math.abs(fill.scale.x-.1)<1e-9 && Math.abs(fill.center.x*fill.scale.x-.1)<1e-9 && !guard.visible && back.visible)
  plate.set({health:.34,parts:3,armor:.25})
  assert.ok(Math.abs(fill.scale.x-.4/3)<1e-9 && guard.visible,'whole parts only')
  plate.set({health:0})
  assert.ok(!fill.visible)
  const halo=new Halo(),drawn=k=>{const g=halo.root.children[k].children[1].geometry;return g.drawRange.count/g.index.count}
  halo.show({x:1,y:0,z:2},.4,.2,.016,{health:.5},{left:3,of:4,color:0xffffff,count:3})
  assert.ok(Math.abs(drawn(0)-.5)<.03 && Math.abs(drawn(2)-.75)<.03)
  assert.ok(halo.root.visible && !halo.root.children[1].visible)
  halo.show({x:1,y:0,z:2},.4,.2,.016,{health:2/3,parts:3,armor:1})
  assert.ok(Math.abs(drawn(0)-2/3)<.03 && drawn(1)===1 && !halo.root.children[2].visible)
  halo.show({x:0,y:0,z:0},0,.2,.016)
  assert.ok(!halo.root.visible)
})

test('bars above zombies and rivals are the same for guests',()=>{
  const map=new Map(),me=new Vector3()
  for(let i=-14;i<14;i++)for(let j=-14;j<14;j++){const x=i*.16,z=j*.16;map.set(map.size,{positions:new Float32Array([x,0,z,x+.16,0,z,x+.16,0,z+.16,x,0,z,x,0,z+.16,x+.16,0,z+.16])})}
  const r=new Round(),guest=new Round()
  r.start('survival','robot',60)
  for(let t=0;t<6000 && !r.started;t+=33)r.update(t,me,me,map,.02)
  for(const e of r.enemies)e.visible=false
  r.join(horde.brute,new Vector3(0,0,-1));r.join(horde.walker,new Vector3(1,0,-1))
  r.wound(0,2.5)
  assert.equal(r.horde.wear[0],4)
  assert.equal(r.horde.wear[1],0)
  guest.start('survival','robot',60)
  guest.present(Int16Array.from(r.snapshot(false,false)))
  assert.deepEqual([...guest.horde.wear],[...r.horde.wear])
  assert.deepEqual(guest.vitals(0,true),{health:1,parts:3})
  assert.equal(guest.vitals(1),undefined,'hearts are shared and show once')
  const shown=guest.horde.plates.filter(p=>p.root.visible)
  assert.equal(shown.length,1)
  assert.ok(Math.abs(shown[0].root.position.z+1)<.02)
})

test('a turret takes the color of its player or team',async()=>{
  const {Arsenal}=await import('../src/arsenal.ts'),{Color}=await import('three')
  const a=new Arsenal(),want=[0x31caff,0xff4961,0x31caff,0xd78aff]
  const has=(o,hex)=>{
    const c=new Color(hex);let n=0
    o.traverse(m=>{const v=m.geometry?.getAttribute('color');for(let i=0;v && i<v.count;i++)if(Math.abs(v.getX(i)-c.r)+Math.abs(v.getY(i)-c.g)+Math.abs(v.getZ(i)-c.b)<1e-3)n++})
    return n
  }
  const before=has(a.turrets[0],0xffad42)
  assert.ok(before>0)
  a.dress(want);a.dress(want)
  for(const [i,c] of want.entries())assert.equal(has(a.turrets[i],c),before,'turret '+i)
  assert.equal(has(a.turrets[0],0xffad42),0)
})
