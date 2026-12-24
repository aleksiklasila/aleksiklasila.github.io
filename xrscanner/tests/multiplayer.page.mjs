import {Matrix4,Scene,Vector3} from 'three'
import {TrailDrive} from '../src/drive.ts'
import {invitation} from '../src/room.ts'
import {Ground} from '../src/ground.ts'
import {simulate} from '../src/demo.ts'

// Only signaling is simulated. Run the shipped PeerJS bundle, local ICE,
// ordered RTCDataChannels and alignment workers without an external service.
export function signaling(){
  const sockets=new Map()
  window.WebSocket=class {
    constructor(url){
      this.id=new URL(url).searchParams.get('id')
      this.token=new URL(url).searchParams.get('token')
      setTimeout(()=>{
        this.readyState=1
        this.onopen?.()
        // Like PeerServer: a name belongs to one socket until it closes, but
        // whoever knows its token takes it over, without a word.
        const old=sockets.get(this.id)
        if(old && old.token===this.token){sockets.set(this.id,this);return}
        if(old){this.onmessage?.({data:'{"type":"ID-TAKEN","payload":{"msg":"taken"}}'});return}
        sockets.set(this.id,this)
        this.onmessage?.({data:'{"type":"OPEN"}'})
      })
    }
    send(text){
      const msg=JSON.parse(text)
      msg.src=this.id
      setTimeout(()=>{
        const to=sockets.get(msg.dst)
        if(to)to.onmessage?.({data:JSON.stringify(msg)})
        else if(msg.type==='OFFER')setTimeout(()=>this.onmessage?.({data:JSON.stringify({type:'EXPIRE',src:msg.dst})}),5000)
      })
    }
    close(){this.readyState=3;if(sockets.get(this.id)===this)sockets.delete(this.id)}
  }
  window.RTCPeerConnection=class extends RTCPeerConnection {
    constructor(config){super({...config,iceServers:[]})}
  }
}

export async function area(dx){
  const map=new Ground(),worker=new Worker('/worker.js',{type:'module'})
  const boxes=[[-3,-.08,-3,3,0,3],[-1.2,0,-.8,-.72,.39,-.24],[.2,0,-1,.86,.54,-.58],
    [.72,0,.39,1.14,.28,.96],[-.61,0,.42,-.45,.64,.78]]
  try{
    worker.postMessage({start:{cell:.02,robust:true,maxDepth:3},live:true,game:true})
    for(let i=0;i<16;i++){
      const a=i*.26
      const frame=simulate([1.98*Math.sin(a),1.28+.18*Math.cos(2*a),1.98*Math.cos(a)],[0,.15,0],boxes,100*i,96,80,.008)
      frame.pose[12]+=dx
      const result=await new Promise((resolve,reject)=>{
        worker.onmessage=e=>resolve(e.data)
        worker.onerror=e=>reject(Error(e.message))
        worker.postMessage({frame,focus:[dx,0]},[frame.depth.buffer])
      })
      if(result.triangles || !result.changes)throw Error('Missing game terrain update')
      map.apply(result.changes)
    }
    return map
  }finally{worker.terminate()}
}
export async function main(){
  signaling()
  const html=await (await fetch('/file/index')).text()
  if(!new DOMParser().parseFromString(html,'text/html').getElementById('gameMode').checked)throw Error('AR default')
  const style=document.createElement('style')
  style.textContent=await (await fetch('/file/style')).text()
  document.head.append(style)
  // Both phones share this tab. Keep their storage apart.
  const stores=[],empty=new Map()
  let who
  const wrap=m=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)})
  Object.defineProperty(window,'sessionStorage',{get:()=>wrap(who??empty)})
  const create=async(dx,invite)=>{
    const store=new Map()
    stores.push(store)
    who=store
    const panel=new DOMParser().parseFromString(html,'text/html').getElementById('drive')
    document.body.append(panel)
    panel.hidden=false
    panel.style.width='360px'
    panel.style.height='640px'
    const drive=new TrailDrive(new Scene(),panel)
    const get=id=>panel.querySelector('#'+id)
    const click=id=>{who=store;get(id).click()}
    drive.setActive(true,false)
    if(!get('multiplayer').hidden)throw Error('Room controls in scan')
    drive.setActive(false)
    drive.setActive(true,true,invite)
    const matrix=new Matrix4().makeRotationX(-Math.PI/2).setPosition(dx,1,0).elements
    const map=await area(dx)
    const view={transform:{matrix},tracked:true}
    const frame=()=>{who=store;drive.frame(performance.now(),view,map,.05)}
    const mark=()=>{
      click('switchRide');click('alignRoom')
      frame();click('markSpot')
      matrix[12]+=1
      frame();click('markSpot')
      matrix[12]-=1
      if(!get('markPanel').hidden)throw Error(get('markInfo').textContent)
    }
    const active=(...a)=>{who=store;drive.setActive(...a)}
    return {active,drive,menu:drive.play,net:drive.play.shared,get,click,frame,mark,panel,view}
  }
  const h=await create(0)
  let g
  const wait=async(check,label)=>{
    const until=performance.now()+12000
    do{
      h.frame();g?.frame()
      if(check())return
      await new Promise(resolve=>setTimeout(resolve,30))
    }while(performance.now()<until)
    throw Error(label+' '+h.get('roomStatus').textContent+' / '+g?.get('roomStatus').textContent+' '+g?.get('roomMessage').textContent)
  }
  try{
    h.click('switchRide');h.click('hostRoom')
    await wait(()=>!h.get('copyInvite').hidden,'Host')
    for(const [w,height] of [[320,568],[360,640],[740,360]]){
      h.panel.style.width=w+'px'
      h.panel.style.height=height+'px'
      const menu=h.get('rideMenu').firstElementChild
      if(menu.scrollWidth>menu.clientWidth+1 || menu.clientHeight>height)throw Error('Game menu overflows '+w)
      const rect=sel=>h.panel.querySelector(sel).getBoundingClientRect()
      const boost=rect('#boost'),gas=rect('[data-drive=gas]'),brake=rect('[data-drive=brake]'),bar=rect('#roundHud'),all=h.panel.getBoundingClientRect()
      if(!boost.width || Math.abs(boost.left-gas.left)>1 || boost.bottom>gas.top || brake.right>gas.left || rect('[data-drive=move]').right>brake.left)throw Error('Button places '+w)
      if(Math.abs(bar.left+bar.right-all.left-all.right)>4 || rect('#switchRide').left<all.left || rect('#driveSettings').right>all.right || rect('#driveStatus').right>bar.left || rect('#resetDrive').left<bar.right)throw Error('Top bar '+[w,...[all,rect('#switchRide'),rect('#driveStatus'),bar,rect('#resetDrive'),rect('#driveSettings')].map(r=>Math.round(r.left)+'-'+Math.round(r.right))].join(' '))
    }
    const code=h.get('codeImage').getBoundingClientRect()
    if(code.width<100 || Math.abs(code.width-code.height)>1 || getComputedStyle(h.get('codePath')).stroke!=='none' || !h.get('codePath').getAttribute('d'))throw Error('QR code '+code.width+' x '+code.height)
    let url
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{url=text}}})
    h.click('copyInvite')
    const key=invitation(new URL(url).hash)
    if(!key)throw Error('Invite')
    h.click('closeRides')
    g=await create(.65,key)
    await wait(()=>h.net.party.length===1 && g.net.models.get(0)?.root.visible,'Free roam')
    if(!h.get('inviteCode').hidden || h.get('showCode').hidden || g.get('showCode').hidden)throw Error('QR code stays')
    g.click('switchRide');g.click('showCode')
    if(g.get('inviteCode').hidden || !g.get('codePath').getAttribute('d'))throw Error('A guest can invite as well')
    g.click('closeRides')
    // It plays from a guess at first.
    await wait(()=>g.net.alignment.frame && !g.net.guess,'Alignment')
    await wait(()=>h.net.party[0]?.position.distanceTo(new Vector3())<.05,'Glide over')
    if(h.net.party[0].position.distanceTo(new Vector3())>.05)throw Error('Misaligned')
    // Pictures go through the real worker and over the real connection: both
    // look at the same made-up wall from different places.
    const glance=(p,x)=>{
      const shot=simulate([x,1.4,1],[x,.6,-1.2],[[-3,-.1,-1.3,3,3,-1.2],[-3,-.1,-3,3,0,3]],performance.now(),160,120,0),w=384,h=288,pixels=new Uint8Array(w*h*4)
      const back=new Matrix4().fromArray(shot.pose),P=shot.projection,v=new Vector3(),eye=new Vector3(x,1.4,1)
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        v.set((2*(i+.5)/w-1)/P[0],(1-2*(j+.5)/h)/P[5],-1).transformDirection(back)
        // Tiles of 6 cm in random grays.
        const t=Math.min(v.z<0?(-1.2-eye.z)/v.z:Infinity,v.y<0?-eye.y/v.y:Infinity),a=Math.floor((eye.x+t*v.x)/.06),b=Math.floor((eye.y+t*v.y)/.06),c=Math.floor((eye.z+t*v.z)/.06)
        const s=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453,k=(j*w+i)*4
        pixels[k]=pixels[k+1]=pixels[k+2]=255*(s-Math.floor(s))
      }
      // This phone's own coordinates.
      shot.pose[12]-=p===g?.65:0
      p.net.see({pixels,w,h},shot)
    }
    glance(h,0)
    await wait(()=>h.net.sight.own>60,'The worker sees')
    glance(g,.3)
    await wait(()=>g.net.sight.sure>0,'Found by sight')
    h.mark()
    await wait(()=>!g.get('alignRoom').hidden,'Reference pair')
    g.mark()
    if(Math.abs(g.net.fixed.x+.65)>.01)throw Error('Manual alignment')
    g.view.tracked=false
    await wait(()=>g.net.trackingLost && !h.net.party.length,'Withdraw stale ride')
    g.view.tracked=true
    await wait(()=>!g.net.trackingLost && h.net.party.length===1,'Tracking recovery')
    h.click('switchRide');h.get('rideMenu').querySelector('[data-mode=trial]').click();h.click('startRound')
    await wait(()=>g.net.phase===-1,'Waiting for readiness')
    if(h.menu.round.target.visible || h.menu.round.elapsed)throw Error('Started too early')
    g.click('playerReady')
    await wait(()=>h.net.phase>0 && g.net.phase>0,'Synced countdown')
    h.click('switchRide')
    await wait(()=>h.net.phase===-1 && g.net.phase===-1,'Cancel countdown while host is in menu')
    h.click('closeRides')
    await wait(()=>g.menu.round?.target.visible,'Shared trial')
    const checkpoint=h.menu.round.target.position.clone()
    g.menu.round.root.updateMatrix()
    const seen=g.menu.round.target.position.clone().applyMatrix4(g.menu.round.root.matrix)
    if(seen.distanceTo(checkpoint.clone().add(new Vector3(.65,0,0)))>.05)throw Error('Guest ring')
    g.drive.anchor.copy(seen)
    await wait(()=>g.menu.round.points>0,'Guest collection')
    h.click('resign')
    await wait(()=>!g.get('roundResult').hidden,'Result')
    h.click('changeRound')
    h.get('rideMenu').querySelector('[data-choice=robot]').click()
    h.get('rideMenu').querySelector('[data-mode=survival]').click()
    h.click('startRound')
    await wait(()=>g.net.phase===-1 && g.menu.ride==='robot','New round')
    g.click('playerReady')
    await wait(()=>g.menu.round?.armed && g.menu.round.enemies.some(e=>e.visible),'Survival')
    await wait(()=>!g.get('resetDrive').disabled,'Rescue available')
    g.click('resetDrive')
    await wait(()=>h.net.party[0]?.motion.rescue===2 && h.net.party[0].position.y>.1 &&
      h.net.models.get(1).helicopter.root.visible && !h.menu.halted,'Rescue seen by the host')
    // The guest's own menu must not keep the ride hanging out of reach.
    g.click('switchRide')
    await wait(()=>!g.drive.rescue.active && h.net.party[0]?.motion.rescue===0,'Rescue lands')
    g.click('closeRides')
    if(!g.get('resetDrive').disabled || !g.drive.rescue.cooldown)throw Error('Rescue cooldown')
    if(h.drive.interests().length<6 || g.drive.interests().length<6)throw Error('Missing ride or zombie focus')
    const ammo=g.menu.round.ammoFor(1)
    if(ammo!==8)throw Error('Ammo '+ammo)
    g.menu.shoot(g.drive.anchor,0)
    await wait(()=>g.menu.round.ammoFor(1)<ammo && h.menu.round.ammoFor(1)<ammo && h.menu.round.ammo===8,'Own shot')
    g.menu.shoot(g.drive.anchor,0,'trap')
    await wait(()=>g.menu.round.gear.trapAt>0 && h.menu.round.gear.trapAt>0,'Trap')
    h.click('switchRide')
    const clock=g.menu.round.elapsed
    await wait(()=>g.menu.round.elapsed>clock+.5 && !g.menu.hostPaused,'A menu stops nobody else')
    g.net.room.links.get(0).channel.close()
    await wait(()=>!g.net.room.slots.length,'Lost link')
    await wait(()=>g.net.room.slots.length && h.net.party.length===1 && !g.net.paused,'Reconnect')
    if(g.net.slot!==1)throw Error('Reconnected in a different seat')
    const previous=g.net.room.peer
    previous.destroy()
    await wait(()=>g.net.room.peer!==previous && g.net.room.slots.length && h.net.party.length===1 && !g.net.paused,'Peer restart')
    if(g.net.slot!==1 || g.menu.round.gear.trapAt<=0)throw Error('Lost seat or game state after restart')
    h.get('rideMenu').querySelector('[data-mode=deathmatch]').click()
    h.click('startRound')
    await wait(()=>g.net.phase===-1 && g.menu.round.mode==='deathmatch','Competitive mode')
    g.click('playerReady')
    await wait(()=>g.net.phase===0 && g.menu.round.elapsed>0,'PvP clock')
    h.drive.anchor.set(0,0,0);h.drive.yaw=0
    g.drive.anchor.set(.65,0,-1)
    await wait(()=>h.net.party[0]?.position.z<-.95 && Math.abs(h.net.party[0]?.position.x)<.05,'Aim')
    // The game sees the new place with the next frame.
    await wait(()=>{if(!h.menu.round.arena.scores[0])h.menu.shoot(h.drive.anchor,0);return g.menu.down && g.menu.round.arena.scores[0]===1},'Knockdown')
    h.click('switchRide')
    h.get('rideMenu').querySelector('[data-mode=football]').click()
    h.get('rideMenu').querySelector('[data-series="3"]').click()
    h.click('startRound')
    await wait(()=>g.net.phase===-1 && g.menu.round.football,'Football settings')
    if(g.menu.round.field.bestOf!==3 || g.get('shootLabel').textContent!=='Kick')throw Error('Kick control')
    g.click('playerReady')
    await wait(()=>g.menu.round.field.ball.visible && g.menu.round.elapsed>.6,'Kickoff')
    if(g.menu.round.arena.team(1)===g.menu.round.arena.team(0))throw Error('Teams')
    g.drive.anchor.set(.65,0,-.17)
    g.drive.yaw=Math.PI
    h.drive.anchor.set(.7,0,0)
    await wait(()=>Math.abs(h.net.party[0]?.position.z+.17)<.04,'Kick pose')
    const ball=h.menu.round.field.ball.position
    ball.set(0,.068,0)
    g.menu.shoot(g.drive.anchor,Math.PI)
    await wait(()=>h.menu.round.field.velocity.z>1,'Guest kick')
    await wait(()=>g.menu.round.field.score[1]===1,'Goal')
    // One phone closes AR. The other goes on with the game, and a bot plays
    // until the first one is back in its seat.
    const goals=[...h.menu.round.field.score]
    h.active(false)
    await wait(()=>g.net.room.host && g.net.room.ready && !g.net.phase && g.menu.round?.football,'Carries on')
    await wait(()=>g.menu.round.arena.bots===2,'Stand-in')
    if(g.menu.round.field.score.join()!==goals.join())throw Error('Lost the score')
    h.active(true,true)
    if(h.get('resumePanel').hidden || h.net.room)throw Error('Resume offer')
    h.click('resumeRoom')
    if(!h.get('resumePanel').hidden || h.net.room.key!==key)throw Error('Resumed another room')
    await wait(()=>h.net.guest && h.net.slot===1 && g.net.party.length===1 && h.menu.round?.football && !h.net.phase,'Back in')
    await wait(()=>!g.menu.round.arena.bots && h.menu.round.field.ball.visible,'Play on')
    g.click('switchRide');g.click('leaveRoom')
    await wait(()=>h.net.room.host && !h.net.room.slots.length,'Leave')
    g.active(false)
    g.active(true,false)
    g.click('switchRide')
    return !g.net.room && !g.menu.round && !g.net.world.visible && g.get('multiplayer').hidden &&
      g.get('rideMenu').querySelector('[data-mode=deathmatch]').hidden
  }finally{h.drive.setActive(false);g?.drive.setActive(false)}
}
