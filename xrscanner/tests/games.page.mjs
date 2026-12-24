import {Matrix4,Scene} from 'three'
import {TrailDrive} from '../src/drive.ts'
import {garage,modes} from '../src/round.ts'
import {area,signaling} from './multiplayer.page.mjs'

// Three phones go through every game over real data channels, and in each one
// somebody loses the connection for a moment. Returns what went wrong.
export async function main({only}={}){
  signaling()
  const html=await (await fetch('/file/index')).text(),errors=[],said=[]
  addEventListener('error',e=>errors.push(e.message))
  addEventListener('unhandledrejection',e=>errors.push(String(e.reason?.stack??e.reason)))
  const wrap=m=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}),empty=new Map()
  let who
  Object.defineProperty(window,'sessionStorage',{get:()=>wrap(who??empty)})
  const map=await area(0),phones=[]
  const create=invite=>{
    const store=new Map(),panel=new DOMParser().parseFromString(html,'text/html').getElementById('drive'),x=(phones.length-1)*.45
    who=store
    document.body.append(panel)
    panel.hidden=false
    Object.assign(panel.style,{width:'360px',height:'640px'})
    const drive=new TrailDrive(new Scene(),panel),get=id=>panel.querySelector('#'+id)
    const p={drive,get,panel,play:drive.play,store,held:0,
      click:id=>{who=store;const b=get(id);if(!b.hidden && !b.disabled)b.click()},
      pick:(key,v)=>{who=store;panel.querySelector(`[data-${key}="${v}"]`)?.click()},
      frame:()=>{who=store;drive.frame(performance.now(),{transform:{matrix:new Matrix4().makeRotationX(-Math.PI/2).setPosition(x,1,.2).elements},tracked:true},map,.05)},
      touch(name,on,dx=0,dy=0){
        who=store
        const b=panel.querySelector(`[data-drive=${name}]`)
        if(b.hidden)return
        const r=b.getBoundingClientRect(),e={pointerId:77,clientX:r.left+r.width/2+dx,clientY:r.top+r.height/2+dy,preventDefault(){}}
        b.setPointerCapture=()=>{}
        on?b.onpointerdown?.(e):b.onpointerup?.(e)
      }}
    drive.setActive(true,true,invite)
    // All phones have the same coordinates here.
    phones.push(p)
    return p
  }
  const net=p=>p.play.shared,wait=async(check,label,ms=20000,each)=>{
    const until=performance.now()+ms
    for(;;){
      for(const p of phones){p.frame();const n=net(p);if(n?.guest && n.hostFrame)n.fixed??={x:0,y:0,z:0,yaw:0}}
      each?.()
      if(check())return true
      if(performance.now()>until){
        errors.push(label+': '+phones.map(p=>[p.get('roomStatus').textContent,net(p).room?.slots.join(),net(p).phase,p.play.round?.mode,p.play.round?.elapsed.toFixed(1),net(p).paused].join(' ')).join(' / '))
        return false
      }
      await new Promise(r=>setTimeout(r,16))
    }
  }
  let h=create()
  h.click('switchRide');h.click('hostRoom')
  await wait(()=>net(h).room.ready,'Open')
  h.click('closeRides')
  let guests=[create(net(h).room.key),create(net(h).room.key)]
  await wait(()=>net(h).party.length===2 && guests.every(g=>net(g).transform && !net(g).paused),'Join')
  let n=0
  for(const mode of only??modes){
    if(mode==='free')continue
    h.click('switchRide');h.pick('tab',[...h.panel.querySelectorAll('[data-tab]')].find((_,i)=>{h.panel.querySelectorAll('[data-tab]')[i].click();return !h.panel.querySelector(`[data-mode=${mode}]`)?.hidden})?.dataset.tab)
    h.pick('mode',mode);h.pick('choice',garage[mode][n%garage[mode].length]);h.pick('limit','60')
    h.click('startRound');h.click('closeRides')
    const began=await wait(()=>phones.every(p=>p.play.round?.mode===mode && !net(p).phase),mode+' begins')
    if(!began)continue
    // Drive about and press everything.
    let k=0
    const t0=h.play.round.elapsed,dropped=guests[n++%2],seat=net(dropped).slot,press=()=>{
      if(k++%20)return
      for(const p of phones){
        const names=['gas','move','shoot','second','boost','rope','jump'],b=names[Math.floor(Math.random()*names.length)]
        p.touch(b,true,b==='move'?60*Math.random()-30:0,b==='move'?-30:0)
        setTimeout(()=>p.touch(b,false),200+300*Math.random())
      }
    }
    await wait(()=>h.play.round?.elapsed>t0+2 || h.play.ended,mode+' runs',15000,press)
    net(dropped).room.links.get(0)?.channel.close()
    await wait(()=>!net(dropped).room.slots.length,mode+' link lost',5000,press)
    await wait(()=>net(dropped).room.slots.length && net(h).room.slots.length===2 && phones.every(p=>!net(p).paused),mode+' back in',15000,press)
    await wait(()=>h.play.ended || guests.every(g=>g.play.round?.mode===mode && Math.abs(g.play.round.elapsed-h.play.round.elapsed)<.4 &&
      g.play.round.arena.scores.every((v,i)=>Math.abs(v-h.play.round.arena.scores[i])<4)),mode+' agrees',6000,press)
    if(net(dropped).slot!==seat)errors.push(mode+' other seat')
    // The phone that counts closes AR. Someone else goes on with the game, and
    // the first one comes back to it.
    if(!h.play.ended){
      const old=h,scores=[...h.play.round.arena.scores],points=h.play.round.points,clock=h.play.round.elapsed,name=net(h).who(0)
      who=h.store;h.drive.setActive(false);phones.splice(phones.indexOf(h),1)
      await wait(()=>phones.some(p=>net(p).room.host && net(p).room.ready) && phones.every(p=>!net(p).paused && !net(p).phase && net(p).room.slots.length===1),mode+' handed over',25000,press)
      h=phones.find(p=>net(p).room.host)??phones[0]
      // The heir may have been away a moment ago, and missed some of the paint.
      const r=h.play.round
      if(!h.play.ended && (r?.mode!==mode || // A drop starts over, with the scan of another phone.
        mode!=='royale' && r.elapsed<clock-1 || r.points<points-3 || [...scores].sort().join()!==[...r.arena.scores].sort().join() && r.arena.scores.reduce((a,b)=>a+b,0)<scores.reduce((a,b)=>a+b,0)*(mode==='paint'?.75:1)-3))
        errors.push(mode+' lost something: '+[r?.mode,clock.toFixed(1),r?.elapsed.toFixed(1),points,r?.points,scores,r?.arena.scores].join(' '))
      phones.push(old)
      who=old.store;old.drive.setActive(true,true)
      if(old.get('resumePanel').hidden)errors.push(mode+' no way back')
      old.click('resumeRoom')
      await wait(()=>phones.every(p=>!net(p).paused) && net(h).room.slots.length===2 && phones.filter(p=>net(p).room.host).length===1,mode+' all back',25000,press)
      h=phones.find(p=>net(p).room.host)??h
      guests=phones.filter(p=>p!==h)
      if(net(old).who(net(old).slot)!==name)errors.push(mode+' came back as '+net(old).who(net(old).slot)+' instead of '+name)
      if(new Set(phones.map(p=>net(p).slot)).size!==3)errors.push(mode+' two in one seat')
    }
    said.push(mode+' '+h.play.round?.elapsed.toFixed(0)+' s')
    if(h.play.ended)h.click('changeRound')
    else{h.click('switchRide');h.click('resign')}
    await wait(()=>h.play.ended || !h.play.round,mode+' ends',5000)
    h.click('changeRound');h.click('closeRides')
  }
  for(const p of phones){who=p.store;p.drive.setActive(false)}
  return {errors:errors.slice(0,12),said}
}
