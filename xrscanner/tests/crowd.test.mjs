import test from 'node:test'
import assert from 'node:assert/strict'
import {there} from './rooms.mjs'
import {crowd} from './crowd.mjs'

test('phones with different scans of one room race on equal terms',{skip:!there},async()=>{
  let host=0,all=0,lost=0
  for(const [who,seed] of [[[0,2],1],[[2,0],1],[[2,0],3],[[1,3],2],[[3,1],2]]){
    const o=await crowd('race',who,{seed}),[a,b]=o.scores
    host+=a;all+=a+b
    // One ring in an unlucky spot makes up a lot of a single game.
    lost+=o.lost/5
    assert.ok(o.lost<.35,who+' rings where one of them has no floor: '+(o.lost*100).toFixed(0)+'%')
    assert.ok(o.height[0]>-.1 && o.height[2]<.1,who+' the others stand '+o.height.map(v=>v.toFixed(2))+' m off the floor')
    assert.ok(o.item[0]>-.08 && o.item[2]<.16,who+' things lie '+o.item.map(v=>v.toFixed(2))+' m off the floor')
    assert.ok(o.lag[1]<.08,who+' the others are '+o.lag[1].toFixed(2)+' m off')
  }
  assert.ok(lost<.1,'rings where one of them has no floor: '+(lost*100).toFixed(0)+'%')
  assert.ok(all>250,all+' points')
  assert.ok(host/all>.35 && host/all<.65,'the host gets '+(100*host/all).toFixed(0)+'%')
})
test('four phones in one room all get to play',{skip:!there},async()=>{
  const race=await crowd('race',[0,1,2,3])
  assert.ok(Math.min(...race.scores)>.25*Math.max(...race.scores),'race '+race.scores)
  const flag=await crowd('flag',[0,1,2,3],{seconds:40})
  assert.ok(flag.idle<6,'waits '+flag.idle.toFixed(0)+' s')
})
test('tanks hit what their phones point at, whoever is the host',{skip:!there},async()=>{
  const sum=[0,0,0,0],who=[0,2,3]
  for(const order of [[0,2,3],[2,3,0]]){const o=await crowd('tanks',order,{seconds:80});order.forEach((k,i)=>{sum[k]+=o.scores[i]})}
  const all=who.map(k=>sum[k])
  assert.ok(Math.min(...all)>.35*Math.max(...all) && Math.max(...all)>8,all.join('/'))
})
test('nobody is left out of King of the hill because their phone has seen less',{skip:!there},async()=>{
  let host=0,guest=0
  for(const who of [[1,3],[3,1],[0,2]]){const o=await crowd('hill',who);host+=o.scores[0];guest+=o.scores[1];assert.ok(Math.min(...o.scores.slice(0,2))>2,who+' '+o.scores)}
  assert.ok(host/(host+guest)>.25 && host/(host+guest)<.75,host+' to '+guest)
})
test('Tower defence and Tanks begin at once for four phones',{skip:!there},async()=>{
  for(const mode of ['siege','tanks']){const o=await crowd(mode,[0,1,2,3],{seconds:12});assert.ok(o.idle<4.5,mode+' waits '+o.idle.toFixed(1)+' s')}
})
test('phones that have hardly scanned anything play at once and learn on the way',{skip:!there},async()=>{
  for(const [mode,who] of [['race',[0,2]],['hill',[0,1,2,3]]]){
    const o=await crowd(mode,who,{live:true})
    assert.ok(o.idle<4.5,mode+' waits '+o.idle.toFixed(1)+' s')
    assert.ok(o.scores.reduce((a,b)=>a+b,0)>(mode==='race'?35:6),mode+' '+o.scores)
    assert.ok(Math.max(...o.stuck)<20,mode+' stuck '+o.stuck)
    assert.ok(o.bytes<60000,mode+' '+(o.bytes/1000).toFixed(0)+' kB/s')
  }
})
test('the host leaves, and the others drive on without a stop',{skip:!there},async()=>{
  let had
  const o=await crowd('race',[0,1,2,3],{seconds:35,event:{at:15,run:sim=>{const [h]=sim.phones;had=h.play.round.arena.scores.reduce((a,b)=>a+b,0);h.menu();assert.ok(h.click('leaveRoom'));h.gone=true}}})
  assert.ok(o.scores.reduce((a,b)=>a+b,0)>had+10,'from '+had+' to '+o.scores)
  assert.ok(o.idle<6,'waits '+o.idle.toFixed(1)+' s')
})
