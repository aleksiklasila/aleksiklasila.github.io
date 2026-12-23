import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,PerspectiveCamera,Scene,Vector3} from 'three'
import {Fusion} from '../src/fusion.ts'
import {simulate} from '../src/demo.ts'
import {Recording,replayBudget} from '../src/recording.ts'
import {GameCamera} from '../src/games.ts'
import {TrailDrive} from '../src/drive.ts'
import {garage,modes} from '../src/round.ts'
import {Ground,stride} from '../src/ground.ts'
import {GameScan} from '../src/gameScan.ts'

function wall(i,start=0){
  const x=start+i*.13
  return simulate([x,0,0],[x,0,-1],[[start-4,-2,-1.92,start+50,2,-1.9]],i*100,48,42)
}
function inspect(map,r,blocks,triangles){
  for(const p of r.patches){
    if(!p.positions.length)map.delete(p.id)
    else map.set(p.id,p)
  }
  assert.notEqual(r.state,'limit')
  assert.ok(r.blocks<=blocks)
  assert.ok(r.triangles<=triangles)
  assert.equal([...map.values()].reduce((n,p)=>n+p.positions.length/9,0),r.triangles)
}

test('live block and triangle pressure preserves both ends of a wall in world space',()=>{
  for(const [maxBlocks,maxTriangles] of [[225,400000],[4800,11000]]){
    const m=new Fusion({cell:.02,robust:true,maxDepth:3,maxBlocks,maxTriangles},[],true)
    const map=new Map()
    for(let i=0;i<55;i++)inspect(map,m.update(wall(i),i%3===0),maxBlocks,maxTriangles)
    const r=m.flush()
    inspect(map,r,maxBlocks,maxTriangles)
    assert.ok(r.cell>.02 && r.triangles>1500)
    assert.equal(r.views,55)
    assert.ok([...map.values()].some(p=>p.positions[0]<0))
    assert.ok([...map.values()].some(p=>p.positions[0]>7))
    for(const {positions} of map.values()){
      for(let j=2;j<positions.length;j+=3)assert.ok(Math.abs(positions[j]+1.9)<.01)
    }
  }
})

test('rolling recycles the same voxel slots, protects crawler terrain and rebases across the old coordinate limit',()=>{
  const m=new Fusion({cell:.04,robust:false,maxDepth:3,maxBlocks:200,maxTriangles:14000},[],true)
  const map=new Map(),addresses=new Set()
  m.setFocus(true,[102.1,0,-1.9])
  for(let i=0;i<100;i++){
    const r=m.update(wall(i,101),i%2===0)
    inspect(map,r,200,14000)
    for(const b of m.blocks.values())addresses.add(b.addr)
    if(i===90){
      assert.ok(r.evicted>200)
      assert.ok([...map.values()].some(p=>Math.abs(p.positions[0]-102.1)<.4))
      assert.ok([...map.values()].some(p=>p.positions[0]>112))
      assert.equal(r.cell,.04)
      m.setFocus(false)
    }
  }
  assert.ok(addresses.size<=200)
  inspect(map,m.flush(),200,14000)
})

test('active play keeps its terrain while consistent views of a new area restore scanning',()=>{
  const m=new Fusion({cell:.04,robust:true,maxDepth:3},[],true)
  const map=new Map()
  m.setFocus(true,[0,0,-1.9])
  for(let i=0;i<5;i++)inspect(map,m.update(wall(i)),4800,400000)
  assert.ok(map.size)
  for(let i=5;i<26;i++){
    const r=m.update(wall(i,10))
    if(i<10)assert.equal(r.state,'lost')
    inspect(map,r,4800,400000)
    assert.ok([...map.values()].some(p=>p.positions[0]<2))
  }
  assert.ok([...map.values()].some(p=>p.positions[0]>10))
})

test('a fresh tracking section keeps survey geometry but recycles lobby terrain',()=>{
  for(const rolling of [false,true]){
    const m=new Fusion({cell:.04,robust:true,maxDepth:3,rolling},[],true)
    const map=new Map()
    for(let i=0;i<5;i++)inspect(map,m.update(wall(i)),4800,400000)
    const before=m.triangles
    assert.ok(before>0)
    const addresses=new Set([...m.blocks.values()].map(b=>b.addr))
    for(let i=5;i<9;i++)assert.equal(m.update(wall(i,10)).state,'lost')
    const first=m.update({...wall(9,10),interrupted:true,restart:true},false)
    assert.equal(first.state,'ok')
    assert.equal(first.views,rolling?1:6)
    assert.equal(first.triangles,rolling?0:before)
    inspect(map,first,4800,400000)
    if(rolling)assert.ok([...m.blocks.values()].some(b=>addresses.has(b.addr)))
    for(let i=10;i<20;i++)inspect(map,m.update(wall(i,10)),4800,400000)
    assert.equal([...map.values()].some(p=>p.positions[0]<2),!rolling)
    assert.ok([...map.values()].some(p=>p.positions[0]>10))
  }
})

test('replay budget keeps both endpoints, handles late photos and round-trips the sampled timeline',async()=>{
  assert.ok(replayBudget(2)<replayBudget(8))
  assert.ok(replayBudget()<=replayBudget(8))
  assert.ok(replayBudget(32)<=1024)
  const info={options:{cell:.02,maxDepth:3,robust:true},budgetMiB:.075,created:'',browser:'test',interruptions:[],truncated:false}
  const rec=new Recording(info)
  const jpeg=new Blob([new Uint8Array(1000)])
  for(let i=0;i<80;i++){
    const f=wall(i)
    if(i===33)f.restart=f.interrupted=true
    rec.append(f,f.depth.buffer,'float32',1,true,Promise.resolve(jpeg))
    if(i%3===0)await Promise.resolve()
  }
  await Promise.all(rec.packets.map(p=>p.pending))
  assert.ok(rec.bytes<=info.budgetMiB*1024**2)
  assert.equal(rec.images,rec.length)
  assert.equal(rec.info.droppedFrames,80-rec.length)
  assert.equal(rec.info.truncated,false)
  const copy=await Recording.open(await rec.file())
  assert.equal(copy.bytes,rec.bytes)
  assert.equal(copy.packets[0].entry.time,0)
  assert.equal(copy.packets.at(-1).entry.time,7900)
  const restarts=copy.packets.filter(p=>p.entry.restart)
  assert.equal(restarts.length,1)
  assert.ok(restarts[0].entry.interrupted && restarts[0].entry.time>=3300)
  assert.ok(copy.packets.some(p=>Math.abs(p.entry.time-4000)<1000))
})

function driveFixture(kind){
  const scene=new Scene()
  const buttons=['steer','gas','brake','boost','jump','air','move','shoot'].map(drive=>{
    const classes=new Set()
    const knob=['steer','air','move'].includes(drive)?{offsetWidth:40,style:{}}:null
    return {
      dataset:{drive},classList:{add:s=>classes.add(s),remove:s=>classes.delete(s),contains:s=>classes.has(s),toggle:(s,on)=>on?classes.add(s):classes.delete(s)},
      querySelector:()=>knob,getBoundingClientRect:()=>({left:45,top:45,width:110,height:110}),setPointerCapture(){}
    }
  })
  const status={dataset:{},setAttribute(name,value){this[name]=value}},hint={}
  const elements={'#driveStatus':status,'#driveHint':hint,'#boost':buttons[3],'#shoot':buttons[7]}
  const options={'[data-drive]':buttons}
  for(const [key,values] of Object.entries({choice:['crawler','robot'],mode:['free','trial','survival','deathmatch','flag'],limit:['30','60','120','240']})){
    options['[data-'+key+']']=values.map(value=>({dataset:{[key]:value},setAttribute(name,value){this[name]=value}}))
  }
  const panel={dataset:{},children:[],
    querySelector:id=>elements[id]??={hidden:true,dataset:{},style:{setProperty(){}},classList:{toggle(){}},focus(){},setAttribute(name,value){this[name]=value}},
    querySelectorAll:selector=>options[selector]}
  globalThis.window={addEventListener(){}}
  const drive=new TrailDrive(scene,panel)
  if(kind)drive.select(kind)
  delete globalThis.window
  const camera=new PerspectiveCamera()
  camera.position.set(0,1,1)
  camera.lookAt(new Vector3())
  camera.updateMatrixWorld()
  const view={transform:{matrix:camera.matrixWorld.elements}}
  const map=new Map()
  for(let x=-10;x<10;x++)for(let z=-10;z<10;z++){
    const vertices=[x,0,z,x+1,0,z,x+1,0,z+1,x,0,z,x,0,z+1,x+1,0,z+1]
    map.set(map.size,{positions:Float32Array.from(vertices,v=>v*.16)})
  }
  return {scene,buttons,status,hint,drive,view,map,panel}
}

function obstacle(z,height=1,slope=0){
  const a=[-2,0,z-2*slope],b=[2,0,z+2*slope]
  const c=[b[0],height,b[2]],d=[a[0],height,a[2]]
  return {positions:Float32Array.from([...a,...b,...c,...a,...c,...d])}
}

test('standalone rides bridge a scan gap, ignore airborne specks and stop at measured objects',()=>{
  const floor=[-6,-.1,-6,6,0,3]
  for(const barrier of [undefined,[-.3,0,-1.4,.3,.28,-1.15],[-3,0,-1.2,3,2,-1.15]]){
    const scan=new GameScan(),world=new Ground()
    for(let i=0;i<12;i++){
      const x=.023*i
      const f=simulate([x,1.3,1],[x,0,-1],barrier?[floor,barrier]:[floor],i*50,160,120,.008)
      // Isolated and changing short returns and a one-frame phantom wall.
      for(let j=i;j<f.depth.length;j+=29)f.depth[j]*=.65
      if(i===4)f.depth.fill(1.25)
      world.apply(scan.update(f,[0,0]).changes)
    }
    if(!barrier){
      let walls=0
      world.visit(new Vector3(),3,undefined,()=>walls++)
      assert.equal(walls,0)
      for(const {z,data} of world.near(0,-.8,1))if(z===-2)for(let i=0;i<data.length;i++)if(i%stride<8)data[i]=NaN
    }
    for(const kind of ['robot','crawler']){
      const {drive,buttons,view}=driveFixture(kind)
      drive.setActive(true,true)
      drive.frame(0,view,world,.05)
      assert.ok(drive.position())
      buttons[kind==='robot'?6:3].onpointerdown({pointerId:1,clientX:100,clientY:55,preventDefault(){}})
      for(let t=16;t<2200;t+=16)drive.frame(t,view,world,.05)
      const [x,y,z]=drive.position()
      assert.ok(Math.abs(y)<.025 && Math.abs(x)<.16,kind+' at '+[x,y,z])
      assert.ok(barrier?z<-.93 && z> -1.14:z< -1.5,kind+' at '+[x,y,z])
    }
  }
})

test('default crawler rolls up a 12 cm ledge and stops at a wall',()=>{
  const {drive,buttons,view,map,panel}=driveFixture()
  assert.equal(panel.dataset.ride,'crawler')
  drive.setActive(true)
  drive.frame(0,view,map,.02)
  for(const {positions:p} of map.values()){
    if(p[2]<-.65)for(let i=1;i<p.length;i+=3)p[i]=.12
  }
  map.set(-1,obstacle(-.64,.12))
  map.set(-2,obstacle(-1.43))
  const original=structuredClone(map)
  buttons[1].onpointerdown({pointerId:1,preventDefault(){}})
  let pitched=false
  for(let i=1;i<=180;i++){
    drive.frame(i*16,view,map,.02)
    if(drive.pitch>.25)pitched=true
  }
  const [x,y,z]=drive.position()
  assert.ok(Math.abs(x)<.01)
  assert.ok(pitched && Math.abs(y-.12)<.002 && z> -1.28 && z< -1.24)
  assert.deepEqual(map,original)
})

test('crawler pulls away from rest on a 55 degree hill in either direction without boost',()=>{
  for(const dir of [-1,1]){
    const {drive,buttons,view,map}=driveFixture('crawler')
    drive.setActive(true)
    drive.frame(0,view,map,.02)
    const grade=Math.tan(55*Math.PI/180)
    for(const {positions:p} of map.values()){
      for(let i=1;i<p.length;i+=3)p[i]=dir*grade*p[i+1]
    }
    for(let i=1;i<=25;i++)drive.frame(i*16,view,map,.02)
    const button=dir<0?1:2
    buttons[button].onpointerdown({pointerId:1,preventDefault(){}})
    for(let i=26;i<=112;i++)drive.frame(i*16,view,map,.02)
    const [x,y,z]=drive.position()
    assert.ok(Math.abs(x)<.01 && dir*z>.29 && y>.4 && Math.abs(y-dir*grade*z)<.05)
  }
})

test('opposing noisy contacts stay steady and let the crawler reverse out',()=>{
  const {drive,buttons,view,map}=driveFixture('crawler')
  drive.setActive(true)
  drive.frame(0,view,map,.02)
  map.set(-1,obstacle(-.63))
  buttons[1].onpointerdown({pointerId:1,preventDefault(){}})
  let prev=0
  for(let i=1;i<=150;i++){
    for(const dir of [-1,1]){
      const side=obstacle(dir*.075+(i%2?.005:-.005))
      const p=side.positions
      for(let j=0;j<p.length;j+=3)[p[j],p[j+2]]=[p[j+2],p[j]]
      map.set(dir-3,side)
    }
    drive.frame(i*16,view,map,.02)
    const [x]=drive.position()
    assert.ok(Math.abs(x-prev)<.001 && Math.abs(x)<.01)
    prev=x
  }
  const z=drive.position()[2]
  assert.ok(z<-.42 && z>-.51)
  buttons[1].onpointerup({pointerId:1})
  buttons[2].onpointerdown({pointerId:2,preventDefault(){}})
  for(let i=151;i<=190;i++)drive.frame(i*16,view,map,.02)
  assert.ok(drive.position()[2]>z+.2)
})

test('settings releases held controls, blocks new presses and closes on exit',()=>{
  const {drive,buttons,panel}=driveFixture()
  drive.setActive(true)
  const settings=panel.querySelector('#driveSettings'),menu=panel.querySelector('#driveMenu')
  const press=()=>buttons[1].onpointerdown({pointerId:1,preventDefault(){}})
  press()
  assert.equal(drive.held.size,1)
  settings.onclick()
  assert.equal(menu.hidden,false)
  assert.equal(settings['aria-expanded'],'true')
  press()
  assert.equal(drive.held.size,0)
  menu.onclick({target:menu})
  assert.equal(menu.hidden,true)
  press()
  assert.equal(drive.held.size,1)
  settings.onclick()
  drive.setActive(false)
  assert.equal(menu.hidden,true)
  assert.equal(settings['aria-expanded'],'false')
})

test('game menu starts, pauses, retries and clears rounds while keeping the scan',()=>{
  const {drive,scene,panel,view,map,buttons}=driveFixture()
  const el=id=>panel.querySelector('#'+id)
  const click=id=>el(id).onclick()
  const choose=(key,i)=>panel.querySelectorAll('[data-'+key+']')[i].onclick()
  const frame=t=>drive.frame(t,view,map,.02)
  drive.setActive(true)
  frame(10)
  click('switchRide')
  choose('mode',1)
  choose('limit',0)
  click('startRound')
  frame(30)
  assert.equal(el('roundClock').textContent,'0:30')
  assert.equal(el('rescueLabel').textContent,'Rescue')
  assert.ok(!el('resign').hidden)
  frame(1030)
  click('driveSettings')
  frame(2000)
  click('closeDriveMenu')
  frame(9000)
  assert.equal(el('roundClock').textContent,'0:29')
  frame(38000)
  assert.equal(el('roundResult').hidden,false)
  click('retryRound')
  frame(39000)
  assert.equal(el('roundClock').textContent,'0:30')
  click('resign')
  assert.equal(el('roundResult').hidden,false)
  click('changeRound')
  choose('choice',1)
  choose('mode',2)
  click('startRound')
  frame(40000)
  assert.equal(panel.dataset.ride,'robot')
  assert.equal(el('shoot').hidden,false)
  buttons[7].onpointerdown({preventDefault(){}})
  frame(40100)
  assert.equal(el('shootLabel').textContent,'Shoot')
  assert.equal(el('gunName').textContent,'7')
  click('switchRide')
  choose('mode',0)
  click('startRound')
  assert.equal(scene.children.filter(o=>o.name!=='effects').length,1)
  frame(40200)
  assert.equal(el('rescueLabel').textContent,'Recenter')
  // The same bar as in a game.
  assert.match(el('roundScore').textContent,/^\d+ m$/)
  // Nothing to shoot at in free roam, so there it builds.
  assert.equal(el('shootLabel').textContent,'Place')
  assert.equal(map.size,400)
})

test('the next game after each round is one that was not on yet',()=>{
  const {drive,panel,view,map}=driveFixture()
  const el=id=>panel.querySelector('#'+id),seen=new Set()
  drive.setActive(true)
  drive.frame(10,view,map,.02)
  el('switchRide').onclick()
  panel.querySelectorAll('[data-mode]')[1].onclick()
  el('startRound').onclick()
  let t=10,late=0
  const clock=performance.now
  performance.now=()=>clock.call(performance)+late
  for(let i=1;i<modes.length;i++){
    assert.ok(!seen.has(drive.play.round.mode))
    seen.add(drive.play.round.mode)
    drive.frame(t+=30,view,map,.02)
    el('resign').onclick()
    const fresh=[0,1,2].find(k=>!seen.has(modes[drive.play.ballot.options[k]]))
    assert.ok(i===modes.length-1 || fresh!==undefined && el('ballot'+fresh+'Name').textContent && el('ballot3Name').textContent==='Surprise')
    el('ballot'+(fresh??0)).onclick()
    // Alone there is nobody to wait for.
    drive.frame(t+=30,view,map,.02)
    late+=600
    drive.frame(t+=30,view,map,.02)
    assert.ok(!drive.play.ended && el('roundResult').hidden)
  }
  performance.now=clock
  assert.equal(seen.size,modes.length-1)
  assert.ok(garage[drive.play.round.mode].includes(drive.play.ride))
})

test('switching in place preserves the scan, drops old input and uses the selected controls',()=>{
  const {drive,scene,view,buttons,map,panel}=driveFixture()
  const original=structuredClone(map)
  drive.setActive(true)
  let time=0
  const step=n=>{while(n--)drive.frame(time+=16,view,map,.02)}
  const down=i=>buttons[i].onpointerdown({pointerId:i,clientX:100,clientY:55,preventDefault(){}})
  step(1)
  down(1)
  step(20)
  const here=drive.position()
  drive.select('robot')
  step(5)
  assert.deepEqual(drive.position(),here)
  assert.ok(!buttons[1].classList.contains('held'))
  down(6);step(20)
  assert.ok(drive.position()[2]<here[2]-.1)
  down(4);step(16)
  assert.ok(scene.children[0].position.y>.3)
  for(const kind of ['crawler','robot','crawler']){
    drive.select(kind)
    assert.equal(panel.dataset.ride,kind)
    assert.equal(scene.children.filter(o=>o.name!=='effects').length,1)
    assert.ok(scene.children[0].visible)
  }
  assert.equal(drive.models.size,2)
  assert.deepEqual(map,original)
  drive.setActive(false)
  assert.ok(!scene.children.some(o=>o.visible))
})

test('the chassis stops on both sides of thin geometry at boost speed and can back out',()=>{
  const {drive,buttons,view,map}=driveFixture()
  let time=0
  function step(n){while(n--)drive.frame(time+=60,view,map,.02)}
  drive.setActive(true)
  step(1)
  map.set(-1,obstacle(-.95))
  map.set(-2,obstacle(.7))
  const original=structuredClone(map)
  buttons[3].onpointerdown({pointerId:3,preventDefault(){}})
  step(20)
  const z=drive.position()[2]
  assert.ok(z>-.8 && z<-.75,`front bumper at ${z}`)
  step(12)
  assert.ok(Math.abs(drive.position()[2]-z)<.001,'no creeping through under sustained thrust')
  buttons[2].onpointerdown({pointerId:2,preventDefault(){}})
  step(2)
  assert.ok(drive.position()[2]>z+.02)
  step(30)
  assert.ok(drive.position()[2]>.5 && drive.position()[2]<.55,'rear bumper')
  assert.deepEqual(map,original)
  map.delete(-2)
  step(10)
  assert.ok(drive.position()[2]>.9,'removed patches stop colliding')
})

test('a wall reconstructed from depth stops the crawler at the floor edge',()=>{
  const {drive,buttons,view,map}=driveFixture()
  const m=new Fusion({cell:.02,robust:true,maxDepth:3,maxBlocks:4800,maxTriangles:400000},[],true)
  const patches=new Map()
  for(let i=0;i<8;i++){
    const x=i*.03
    const f=simulate([x,.2,0],[x,.2,-1],[[-1.2,-1,-1.72,1.2,1,-1.7]],i*100,80,54)
    inspect(patches,m.update(f),4800,400000)
  }
  inspect(patches,m.flush(),4800,400000)
  for(const p of patches.values())map.set(map.size,p)
  drive.setActive(true)
  drive.frame(0,view,map,.02)
  buttons[3].onpointerdown({pointerId:3,preventDefault(){}})
  for(let i=1;i<=130;i++)drive.frame(i*16,view,map,.02)
  const [x,,z]=drive.position()
  assert.ok(Math.abs(x)<.01 && Math.abs(z+1.529)<.01)
})

test('a glancing impact retains travel along the surface',()=>{
  const {drive,buttons,view,map}=driveFixture()
  drive.setActive(true)
  drive.frame(0,view,map,.02)
  map.set(-1,obstacle(-.65,1,1))
  buttons[1].onpointerdown({pointerId:1,preventDefault(){}})
  for(let i=1;i<=125;i++){
    drive.frame(16*i,view,map,.02)
    const [x,,z]=drive.position()
    const extent=.097+.074*Math.abs(Math.cos(drive.yaw+Math.PI/4))
    assert.ok((z-x+.65)/Math.SQRT2>=extent-1e-5,'rotated chassis stays on original side')
  }
  assert.ok(drive.position()[0]<-.2,'slides instead of sticking')
})

test('thumbsticks have a dead zone, proportional travel and independent pointer capture',()=>{
  const {drive,buttons,view,map}=driveFixture()
  drive.setActive(true)
  drive.frame(0,view,map,.02)
  const [steer,gas,,,,air]=buttons
  const touch=(pointerId,x,y)=>({pointerId,clientX:100+x,clientY:100+y,preventDefault(){}})
  gas.onpointerdown(touch(1,0,0))
  steer.onpointerdown(touch(2,2,70))
  drive.frame(16,view,map,.02)
  assert.equal(drive.steer,0)
  steer.onpointermove(touch(2,-15,75))
  for(let i=2;i<=20;i++)drive.frame(i*16,view,map,.02)
  assert.ok(drive.steer>.25 && drive.steer<.3,'half left even when the finger strays vertically')
  steer.onpointermove(touch(2,300,0))
  steer.onpointerdown(touch(3,-30,0))
  steer.onpointerup({pointerId:3})
  assert.equal(steer.querySelector().style.transform,'translate(30px,0px)')
  air.onpointerdown(touch(4,-100,-100))
  const input=drive.held.get(4)
  assert.ok(input.x<0 && input.y<0 && Math.abs(Math.hypot(input.x,input.y)-1)<1e-6)
  steer.onlostpointercapture({pointerId:2})
  assert.equal(steer.querySelector().style.transform,'')
  assert.ok(gas.classList.contains('held') && air.classList.contains('held'))
  drive.release()
  assert.equal(air.querySelector().style.transform,'')
  assert.ok(!gas.classList.contains('held'))
})

test('air controls apply torque about the center, right the ride on release and settle on landing',()=>{
  for(const [x,y,axis,sign] of [[-30,0,'z',1],[30,0,'z',-1],[0,-30,'x',-1],[0,30,'x',1]]){
    const {drive,scene,view,buttons,map}=driveFixture()
    const root=scene.children[0],pivot=root.children[0]
    let time=0
    const step=n=>{while(n--)drive.frame(time+=16,view,map,.02)}
    const press=i=>buttons[i].onpointerdown({pointerId:i,clientX:100,clientY:100,preventDefault(){}})
    drive.setActive(true)
    step(1)
    press(1)
    press(5)
    buttons[5].onpointermove({pointerId:5,clientX:100+x,clientY:100+y})
    step(12)
    assert.equal(pivot.quaternion.w,1,'no flips on the ground')
    press(4)
    step(10)
    assert.ok(sign*pivot.quaternion[axis]>.5)
    const tilt=()=>2*Math.acos(Math.min(1,Math.abs(pivot.quaternion.w))),before=tilt()
    buttons[5].onpointercancel({pointerId:5})
    assert.equal(buttons[5].querySelector().style.transform,'')
    step(16)
    assert.ok(tilt()<before && Math.abs(root.position.y)>.1,'rights itself in the air')
    step(36)
    assert.ok(Math.abs(pivot.quaternion.w)>.999 && Math.abs(root.position.y)<.001)
    assert.ok(root.position.z<-.2,'held throttle still works after landing')
  }
})

test('jump clears a low obstacle but still collides with tall geometry in the air',()=>{
  for(const height of [.16,1]){
    const {drive,buttons,view,map}=driveFixture()
    drive.setActive(true)
    drive.frame(0,view,map,.02)
    map.set(-1,obstacle(-1.1,height))
    buttons[3].onpointerdown({pointerId:3,preventDefault(){}})
    for(let i=1;i<=78;i++){
      if(i===30)buttons[4].onpointerdown({pointerId:4,preventDefault(){}})
      drive.frame(16*i,view,map,.02)
    }
    const [,,z]=drive.position()
    assert.ok(height<.2?z< -1.7:z>-.95 && z<-.9,`height ${height} stopped at ${z}`)
  }
})

test('driving or jumping off a table falls onto the scanned floor, even on slow frames',()=>{
  for(const [ms,height,jump,kind] of [[16,.76,false],[60,1.35,false],[32,.76,true],[16,.76,false,'robot'],[32,.76,true,'robot']]){
    const {drive,scene,view,buttons,map}=driveFixture(kind)
    // Keep the table and floor as separate patches, including directly under the table.
    for(const {positions:p} of [...map.values()]){
      if(p[2]>-.33)map.set(map.size,{positions:p.slice()})
      for(let j=1;j<p.length;j+=3)p[j]=-height
    }
    drive.setActive(true)
    drive.frame(0,view,map,.02)
    const root=scene.children[0]
    assert.ok(Math.abs(root.position.y)<.001)
    const press=i=>buttons[i].onpointerdown({pointerId:i,clientX:100,clientY:55,preventDefault(){}})
    press(kind==='robot'?6:1)
    let midair=false
    for(let time=ms;time<=1800;time+=ms){
      if(jump && time===320)press(4)
      drive.frame(time,view,map,.02)
      if(root.position.y<-.1 && root.position.y>-.6)midair=true
      assert.ok(root.position.y>=-height-.001,'no tunneling through the floor')
    }
    assert.ok(midair,'falls through intermediate heights')
    assert.ok(root.position.z<-.9 && Math.abs(root.position.y+height)<.001)
    assert.ok(Math.abs(drive.position()[1]+height)<.001)
  }
})

test('both rides stay on a broken floor, including on landing, until a lower level is measured',()=>{
  for(const kind of ['crawler','robot']){
    const {drive,scene,view,buttons,map}=driveFixture(kind)
    drive.setActive(true)
    drive.frame(0,view,map,.02)
    const root=scene.children[0]
    // Leave a 64 cm square gap around the player.
    const broken=new Map([...map].filter(([,p])=>Math.max(Math.abs(p.positions[0]+.08),Math.abs(p.positions[2]+.08))>.32))
    for(let i=1;i<=80;i++){
      if(i===28)buttons[4].onpointerdown({pointerId:1,preventDefault(){}})
      drive.frame(i*16,view,broken,.02)
      assert.ok(root.position.y>=-.001)
    }
    assert.ok(Math.abs(root.position.y)<.001)
    for(const [id,p] of map){
      if(broken.has(id))continue
      const positions=p.positions.slice()
      for(let j=1;j<positions.length;j+=3)positions[j]=-.76
      broken.set(id,{positions})
    }
    for(let i=81;i<=130;i++)drive.frame(i*16,view,broken,.02)
    assert.ok(Math.abs(root.position.y+.76)<.002)
  }
})

test('a crawler dropping from a table lands even over a hole in the lower scan',()=>{
  const {drive,scene,view,buttons,map}=driveFixture()
  for(const [id,{positions:p}] of [...map]){
    if(p[2]>-.33)map.set(id+1000,{positions:p.slice()})
    if(Math.abs(p[0]+.08)<.32 && Math.abs(p[2]+.08+.64)<.32)map.delete(id)
    else for(let j=1;j<p.length;j+=3)p[j]=-.76
  }
  drive.setActive(true)
  drive.frame(0,view,map,.02)
  buttons[1].onpointerdown({pointerId:1,preventDefault(){}})
  for(let i=1;i<=100;i++){
    drive.frame(i*16,view,map,.02)
    assert.ok(scene.children[0].position.y>=-.761,'never tunnels through the gap')
  }
  assert.ok(Math.abs(scene.children[0].position.y+.76)<.002)
})

test('both rides leave a ledge when the lower floor is scanned only beside the route',()=>{
  for(const kind of ['crawler','robot'])for(const jump of [false,true]){
    const {drive,scene,view,buttons,map}=driveFixture(kind)
    // The scan stops at the table edge. A broad strip of floor is visible
    // along the side of the room, outside all of the local probe rings.
    for(const [id,{positions:p}] of map){
      if(p[2]>-.33)continue
      if(p[0]<.79)map.delete(id)
      else for(let j=1;j<p.length;j+=3)p[j]=-.76
    }
    drive.setActive(true)
    drive.frame(0,view,map,.02)
    const root=scene.children[0]
    const press=i=>buttons[i].onpointerdown({pointerId:i,clientX:100,clientY:55,preventDefault(){}})
    press(kind==='robot'?6:1)
    let falling=false
    for(let i=1;i<=115;i++){
      if(jump && i===20)press(4)
      drive.frame(i*16,view,map,.02)
      if(root.position.y<-.05 && root.position.y>-.74)falling=true
      assert.ok(root.visible && root.position.y>=-.761)
    }
    assert.ok(falling && Math.abs(root.position.y+.76)<.002,kind+' at '+root.position.toArray())
  }
})

test('a hole enclosed by the current floor wins over a lower surface elsewhere in the room',()=>{
  for(const kind of ['crawler','robot'])for(const radius of [.32,.8]){
    const {drive,view,map}=driveFixture(kind)
    drive.setActive(true)
    drive.frame(0,view,map,.02)
    for(const [id,{positions:p}] of map){
      if(Math.max(Math.abs(p[0]+.08),Math.abs(p[2]+.08))<radius)map.delete(id)
      else if(p[0]>1.18)for(let j=1;j<p.length;j+=3)p[j]=-.76
    }
    for(let i=1;i<=110;i++)drive.frame(i*16,view,map,.02)
    assert.ok(Math.abs(drive.position()[1])<.001)
  }
})

test('a stray low triangle is not a landing, but a shallow measured step settles both rides',()=>{
  for(const kind of ['crawler','robot']){
    const {drive,view,map}=driveFixture(kind)
    drive.setActive(true)
    drive.frame(0,view,map,.02)
    const speck=new Map([[0,{positions:new Float32Array([0,-.8,0,.03,-.8,0,0,-.8,.03])}]])
    for(let i=1;i<=60;i++)drive.frame(i*16,view,speck,.02)
    assert.ok(Math.abs(drive.position()[1])<.001)
    for(const [id,{positions:p}] of map){
      if(Math.max(Math.abs(p[0]+.08),Math.abs(p[2]+.08))<.32)map.delete(id)
      else for(let j=1;j<p.length;j+=3)p[j]=-.09
    }
    for(let i=61;i<=110;i++)drive.frame(i*16,view,map,.02)
    assert.ok(Math.abs(drive.position()[1]+.09)<.002)
  }
})

test('both rides ease to the scan boundary and can return under their own control',()=>{
  for(const kind of ['crawler','robot']){
    const {drive,view,buttons,map}=driveFixture(kind)
    drive.setActive(true)
    drive.frame(0,view,map,.02)
    const press=(i,y)=>buttons[i].onpointerdown({pointerId:i,clientX:100,clientY:y,preventDefault(){}})
    const forward=kind==='robot'?6:1
    press(forward,55)
    for(let i=1;i<=200;i++)drive.frame(i*16,view,map,.02)
    const [x,y,z]=drive.position()
    assert.ok(Math.abs(x)<.01 && Math.abs(y)<.001 && z< -1.6 && z> -2.05)
    buttons[forward].onpointerup({pointerId:forward})
    press(kind==='robot'?6:2,145)
    for(let i=201;i<=275;i++)drive.frame(i*16,view,map,.02)
    assert.ok(drive.position()[2]>-1.6)
  }
})

test('both rides keep moving, jumping and landing through a scan outage',()=>{
  for(const kind of ['crawler','robot']){
    const {drive,scene,view,buttons,map}=driveFixture(kind)
    drive.setActive(true)
    const gap=new Map()
    const root=scene.children[0]
    drive.frame(0,view,map,.02)
    const i=kind==='robot'?6:1
    buttons[i].onpointerdown({pointerId:i,clientX:100,clientY:55,preventDefault(){}})
    for(let t=16;t<=3200;t+=16){
      if(t===320)buttons[4].onpointerdown({pointerId:4,preventDefault(){}})
      if(t===832)buttons[i].onpointerup({pointerId:i})
      drive.frame(t,view,gap,.02)
      assert.ok(root.visible && Math.abs(root.position.y)<.35 && root.position.y>=-.001)
      if(t===576)assert.ok(root.position.y>.32)
    }
    assert.ok(root.position.z<-.35)
    assert.ok(Math.abs(root.position.y)<.001)
    const before=root.position.clone()
    drive.frame(3260,view,map,.02)
    assert.ok(root.position.distanceTo(before)<.01)
  }
})

test('a single bad depth update cannot start a fall and a disappearing landing cannot extend it',()=>{
  for(const kind of ['crawler','robot']){
    const {drive,scene,view,map}=driveFixture(kind)
    drive.setActive(true)
    const root=scene.children[0], lower=structuredClone(map)
    for(const {positions:p} of lower.values())for(let j=1;j<p.length;j+=3)p[j]=-.8
    drive.frame(0,view,map,.02)
    drive.frame(60,view,lower,.02)
    drive.frame(120,view,lower,.02)
    drive.frame(180,view,lower,.02)
    drive.frame(240,view,map,.02)
    assert.ok(!drive.airborne && Math.abs(root.position.y)<.001)
    for(let t=300;t<=540;t+=60)drive.frame(t,view,lower,.02)
    assert.ok(drive.airborne)
    for(let t=600;t<=3000;t+=60){
      drive.frame(t,view,new Map(),.02)
      assert.ok(root.visible && root.position.y>=-.801)
    }
    assert.ok(!drive.airborne && Math.abs(root.position.y+.8)<.001)
  }
})

test('a missing pose or XR origin change keeps the game in the same coordinate system',()=>{
  const camera=new GameCamera()
  const pose=matrix=>({transform:{matrix:matrix.elements}})
  const original=new Matrix4().makeTranslation(0,1,1)
  assert.equal(camera.update(undefined,true),false)
  assert.equal(camera.ready,false)
  assert.ok(camera.update(pose(original),true))
  const expected=original.elements.slice()
  original.identity()
  const shifted=new Matrix4().makeRotationY(.8).setPosition(5,2,-1)
  const flipped=new Matrix4().makeRotationY(Math.PI).setPosition(0,1,1)
  for(const view of [undefined,pose(new Matrix4().makeScale(0,0,0)),pose(flipped),pose(shifted),pose(shifted)]){
    assert.equal(camera.update(view,true),false)
    assert.deepEqual(camera.transform.matrix,expected)
  }
  assert.ok(camera.update(pose(shifted),true))
  assert.ok(camera.transform.matrix.every((v,i)=>Math.abs(v-expected[i])<1e-6))
  shifted.multiply(new Matrix4().makeTranslation(0,0,-.05))
  assert.ok(camera.update(pose(shifted),true))
  assert.ok(Math.abs(camera.transform.matrix[14]-.95)<1e-6)
  assert.ok(camera.update(pose(shifted),false))
  assert.deepEqual(camera.transform.matrix,shifted.elements,'recorded views stay in native space')
})

test('jump adds only vertical motion, lands once and preserves momentum across gaps',()=>{
  const {scene,buttons,drive,view,map}=driveFixture()
  const root=scene.children[0]
  let time=0
  function step(n,terrain=map){while(n--)drive.frame(time+=16,view,terrain,.02)}
  const jump=()=>buttons[4].onpointerdown({pointerId:4,preventDefault(){}})
  drive.setActive(true)
  step(1)
  const start=root.position.clone()
  jump()
  step(16)
  assert.ok(root.position.y>.32 && root.position.y<.35)
  assert.equal(root.position.x,start.x)
  assert.equal(root.position.z,start.z)
  assert.equal(drive.position()[1],start.y,'ground focus stays on the terrain')
  buttons[4].onpointerup({pointerId:4})
  jump()
  step(20)
  assert.ok(root.position.distanceTo(start)<1e-5,'no double jump or horizontal kick')
  buttons[4].onpointerup({pointerId:4})
  buttons[1].onpointerdown({pointerId:1,preventDefault(){}})
  step(25)
  const takeoff=root.position.clone()
  jump()
  buttons[1].onpointerup({pointerId:1})
  step(16,new Map())
  assert.ok(root.position.y>.32 && root.position.z<takeoff.z-.12)
  step(20)
  assert.ok(Math.abs(root.position.y)<.001)
})

test('boost accelerates independently, reverses with brake, and a held pedal survives a restart',()=>{
  const {scene,buttons,drive,view,map}=driveFixture()
  const root=scene.children[0]
  let time=0
  function step(n){while(n--)drive.frame(time+=16,view,map,.02)}
  const press=i=>buttons[i].onpointerdown({pointerId:i,preventDefault(){}})
  drive.setActive(true)
  step(1)
  press(1)
  step(30)
  const normalDistance=-root.position.z
  drive.setActive(true)
  step(1)
  press(3)
  for(let i=0;i<30;i++){
    const z=root.position.z
    step(1)
    assert.ok(root.position.z<z,'continuous motion between terrain updates')
  }
  assert.ok(-root.position.z>2*normalDistance)
  drive.trackingLost()
  drive.restart()
  step(15)
  assert.ok(root.position.z<-.1)
  press(2)
  step(65)
  assert.ok(root.position.z>.2)
  buttons[3].onpointercancel({pointerId:3})
  buttons[2].onpointerup({pointerId:2})
  drive.restart()
  step(15)
  assert.ok(Math.abs(root.position.z)<.001)
})

test('sparse raised triangles do not tip the crawler, but real slopes still do',()=>{
  const {scene,drive,view,map}=driveFixture()
  const root=scene.children[0]
  drive.setActive(true)
  drive.frame(16,view,map,.02)
  const rough=new Map()
  for(const z of [-.098,0,.098])for(const x of [-.108,0,.108]){
    const y=x>0 && z!==0 ? .14 : 0
    rough.set(rough.size,{positions:Float32Array.from([x-.02,y,z-.02,x+.02,y,z-.02,x,y,z+.02])})
  }
  const original=structuredClone(rough)
  for(let i=2;i<=30;i++)drive.frame(i*16,view,rough,.02)
  assert.ok(Math.abs(root.rotation.x)<.001 && Math.abs(root.rotation.z)<.001)
  assert.ok(Math.abs(root.position.y)<.001)
  assert.deepEqual(rough,original)
  for(const {positions:p} of map.values()){
    for(let i=1;i<p.length;i+=3)p[i]=-.3*p[i+1]
  }
  for(let i=31;i<=60;i++)drive.frame(i*16,view,map,.02)
  assert.ok(Math.abs(root.rotation.x-Math.atan(.3))<.01)
})

test('crawler places on the mesh, steers with gas held, brakes, reverses and leaves no game object in review',()=>{
  const {scene,buttons,status,hint,drive,view,map}=driveFixture()
  drive.setActive(true)
  assert.equal(status.dataset.state,'placing')
  const note=drive.note
  let time=0
  function step(n){while(n--)drive.frame(time+=16,view,map,.02)}
  step(1)
  assert.equal(status.dataset.state,'ready')
  assert.equal(note.hidden,true)
  drive.frame(time+=80,view,new Map(),.02)
  assert.equal(status.dataset.state,'ready')
  drive.frame(time+=520,view,new Map(),.02)
  assert.equal(status.dataset.state,'edge')
  assert.equal(note.hidden,true)
  // The sign changes, and what it means comes with a tap.
  drive.heldBack=.6;drive.report();drive.pending.at=-1e9;drive.report()
  assert.equal(drive.shown,'scan')
  status.onclick()
  assert.equal(status['aria-expanded'],'true')
  assert.match(hint.textContent,/Point the phone/)
  status.onclick()
  drive.heldBack=0
  drive.trackingLost()
  assert.equal(status.dataset.state,'lost')
  assert.equal(note.hidden,true)
  step(5)
  assert.equal(status.dataset.state,'ready')
  assert.ok(Math.abs(drive.position()[2])<.001)
  const press=i=>buttons[i].onpointerdown({pointerId:i,clientX:70,clientY:100,preventDefault(){}})
  drive.showDetails(true)
  press(0);press(1)
  assert.equal(note.hidden,true)
  step(28)
  const [x,,z]=drive.position()
  assert.ok(x<0 && z<-.05)
  drive.release()
  press(2)
  step(20)
  assert.ok(drive.position()[2]>z)
  drive.release()
  drive.setActive(true)
  step(1)
  const original=structuredClone(map)
  press(1)
  const raised=structuredClone(map)
  for(const {positions} of raised.values()){
    for(let i=1;i<positions.length;i+=3)positions[i]=.11
  }
  drive.frame(time+=64,view,raised,.02)
  assert.ok(drive.position()[1]>0 && drive.position()[1]<.11)
  for(let i=0;i<12;i++)drive.frame(time+=16,view,raised,.02)
  assert.ok(Math.abs(drive.position()[1]-.11)<.001)
  assert.equal(status.dataset.state,'ready')
  assert.deepEqual(map,original)
  drive.setActive(false)
  assert.equal(drive.position(),undefined)
  assert.ok(!scene.children.some(o=>o.visible))
})

test('a wall that is scanned late appears in front of the ride, never around or behind it',()=>{
  const floor=[-6,-.1,-6,6,0,3],barrier=[-3,0,-1.5,3,2,-1.4]
  for(const kind of ['robot','crawler']){
    const {drive,buttons,view,panel}=driveFixture(kind)
    const cue=panel.querySelector('#scanCue'),scan=new GameScan(),world=new Ground()
    let n=0
    // The phone looks down at the ride first. The wall is out of view.
    const see=(z,count)=>{
      for(let i=0;i<count;i++,n++){
        const x=.023*(n%12)
        world.apply(scan.update(simulate([x,1.1,.5],[x,0,z],[floor,barrier],n*50,160,120,.008),drive.interests()).changes)
      }
    }
    see(.2,12)
    drive.setActive(true,true)
    view.transform.matrix=new Matrix4().makeRotationX(-Math.PI/2).setPosition(0,1,.2).elements
    drive.frame(0,view,world,.05)
    assert.ok(drive.position())
    const button=buttons[kind==='robot'?6:3]
    const forward=new Matrix4().makeRotationX(-.8).setPosition(0,1,.5).elements
    view.transform.matrix=forward
    button.onpointerdown({pointerId:1,clientX:100,clientY:55,preventDefault(){}})
    let t=16
    for(;t<2500;t+=16)drive.frame(t,view,world,.05)
    const waiting=drive.position()[2]
    assert.ok(waiting>-1.2,kind+' waits at '+waiting)
    assert.equal(cue.dataset.on,'true','asks to look there')
    see(-1,12)
    for(;t<6000;t+=16)drive.frame(t,view,world,.05)
    const z=drive.position()[2]
    assert.ok(z<waiting-.02 && z>-1.36,kind+' went from '+waiting+' to '+z)
  }
})

test('rescue lifts a stuck ride to the aimed spot in a round, takes time and recharges',()=>{
  for(const mode of [1,3]){
    const {drive,panel,view,map,buttons,scene}=driveFixture('robot')
    const el=id=>panel.querySelector('#'+id)
    let time=0
    const step=(n,ms=32)=>{while(n--)drive.frame(time+=ms,view,map,.02)}
    drive.setActive(true)
    step(1)
    el('resetDrive').onclick()
    assert.equal(drive.position(),undefined,'instant when alone in free roam')
    step(1)
    el('switchRide').onclick()
    panel.querySelectorAll('[data-choice]')[1].onclick()
    panel.querySelectorAll('[data-mode]')[mode].onclick()
    el('startRound').onclick()
    if(mode===3)assert.equal(drive.play.bots.bots.length,2)
    step(2)
    const start=new Vector3().fromArray(drive.position())
    buttons[6].onpointerdown({pointerId:1,clientX:100,clientY:55,preventDefault(){}})
    // Look at a spot 80 cm to the side.
    view.transform.matrix=new Matrix4().makeRotationX(-Math.PI/2).setPosition(start.x+.8,1,start.z).elements
    el('resetDrive').onclick()
    let peak=0,seconds=0
    while(drive.rescue.active && seconds<20){
      step(1);seconds+=.032
      peak=Math.max(peak,drive.car.root.position.y)
    }
    assert.ok(seconds>3.5 && seconds<7 && peak>.3,'took '+seconds)
    assert.ok(Math.abs(drive.position()[0]-start.x-.8)<.02 && Math.abs(drive.position()[1])<.001,'no driving during a rescue')
    const set=new Vector3().fromArray(drive.position())
    step(12)
    assert.ok(set.distanceTo(new Vector3().fromArray(drive.position()))>.05,'a stick held all along drives on')
    buttons[6].onpointerup({pointerId:1})
    assert.match(el('rescueLabel').textContent,/^Rescue \d+s$/)
    assert.ok(el('resetDrive').disabled)
    el('resetDrive').onclick()
    assert.ok(!drive.rescue.active)
    step(20)
    drive.setActive(false)
    assert.ok(!drive.helicopter.root.visible && !drive.pad.root.visible)
  }
})
