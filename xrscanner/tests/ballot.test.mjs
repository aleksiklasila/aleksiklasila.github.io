import test from 'node:test'
import assert from 'node:assert/strict'
import {Ballot,surprise} from '../src/ballot.ts'
import {modes} from '../src/round.ts'
import {network} from './fake-peer.mjs'
import {Phone} from './fuzz.mjs'
import {virtualTime} from './virtual.mjs'

test('the majority decides, ties and surprises are drawn, and games that were on come last',()=>{
  const b=new Ballot(),all=[1,2,3,4,5,6]
  b.deal(all,3)
  assert.ok(b.options.length===4 && b.options[3]===surprise && !b.options.includes(3) && new Set(b.options).size===4)
  // Nobody has to.
  assert.equal(b.update(100,[0,1,2]),undefined)
  b.vote(1,0,100);b.vote(2,1,101)
  assert.equal(b.update(105,[0,1,2]),undefined)
  b.vote(0,1,106)
  assert.equal(b.update(106,[0,1,2]),undefined)
  const pick=b.options[1]
  assert.equal(b.update(107.3,[0,1,2]),pick)
  assert.ok(!b.open)
  // Time runs out with one vote missing, and someone who left doesn't count.
  b.deal(all,pick);b.vote(0,3,0);b.vote(1,0,0)
  assert.equal(b.update(14,[0,2]),undefined)
  assert.equal(b.votes[1],0)
  const got=b.update(15.1,[0,2])
  assert.ok(all.includes(got) && !b.options.includes(got),'something that was not on offer')
  const seen=new Set()
  for(let i=0,last=0;i<6;i++){b.deal(all,last);last=b.options[0];assert.ok(!seen.has(last) || i>3);seen.add(last)}
  // The wire.
  const g=new Ballot()
  b.deal(all,1,true);b.vote(2,1,50);b.wins[1]=2
  const w=Int16Array.from(b.words(52))
  assert.ok(g.read(w,9,modes.length) && g.called)
  assert.deepEqual([g.options,g.votes,g.wins,Math.round(g.until)],[b.options,b.votes,b.wins,22])
  for(const [i,v] of [[2,99],[6,5],[0,9],[10,-1]]){const x=w.slice();x[i]=v;assert.ok(!g.read(x,9,modes.length))}
})

test('a room votes after a round and from free roam, and whoever has voted is ready',async()=>{
  const time=virtualTime(),before=Math.random
  let s=99
  const random=()=>(s=s*16807%2147483647)/2147483647
  Math.random=random
  const net=network({latency:40,jitter:20,loss:.03,random}),sim={random,net,phones:[],pointer:1,after:(ms,f)=>setTimeout(f,ms)}
  let failure
  try{
    const phones=[0,1,2].map(i=>{const p=new Phone(sim,i);sim.phones.push(p);p.spot.set(i*.5-.5,1,.3);return p}),[host,...guests]=phones
    for(const p of phones)setInterval(()=>{if(!failure)try{p.tick(time.now)}catch(e){failure=e}},1000/50)
    const wait=async(done,label,most=40)=>{for(let t=0;t<most*1000;t+=50){await time.run(50);if(failure)throw failure;if(done())return t/1000}assert.fail('No '+label+' '+phones.map(p=>[p.play.round?.mode,p.net.phase,p.get('roundResult').hidden,p.get('ballotInfo').textContent]).join(' | '))}
    const open=p=>!p.get('roundResult').hidden && !p.get('ballot').hidden
    host.menu();host.click('hostRoom')
    for(const p of guests)p.enter(host.room.key)
    await wait(()=>host.net.party.length===2 && guests.every(p=>p.net.transform),'join')
    // From free roam, called by the host.
    host.menu();host.click('callVote')
    await wait(()=>phones.every(open),'vote')
    assert.deepEqual(guests.map(g=>g.play.ballot.options),[host.play.ballot.options,host.play.ballot.options])
    assert.ok(guests.every(g=>g.get('retryRound').hidden))
    const first=modes[host.play.ballot.options[1]]
    guests[0].click('ballot1');guests[1].click('ballot1')
    await time.run(900)
    assert.equal(host.play.ballot.tally(1),2)
    assert.equal(guests[1].get('ballot1Votes').textContent,'●●')
    assert.ok(!host.play.round)
    host.click('ballot0')
    const took=await wait(()=>phones.every(p=>p.play.round?.mode===first && !p.net.phase),'start without anyone tapping Ready',30)
    assert.ok(phones.every(p=>p.get('roundResult').hidden))
    console.log('from the last vote to the start',took.toFixed(1),'s')
    // After a round.
    await time.run(1500)
    host.menu();host.click('closeRides');host.click('resign')
    await wait(()=>phones.every(open),'vote after the round')
    assert.ok(guests.every(g=>!g.get('retryRound').hidden))
    guests[0].click('ballot2')
    const second=modes[host.play.ballot.options[2]]
    // The others don't care, so it goes on without them.
    await wait(()=>phones.every(p=>p.play.round?.mode===second),'next game',25)
    // Not now: gone for everyone.
    host.play.stop()
    await time.run(800)
    host.menu();host.click('callVote')
    await wait(()=>guests.every(open),'third vote')
    guests[0].click('changeRound')
    await time.run(1500)
    assert.ok(guests[0].get('roundResult').hidden && !guests[1].get('roundResult').hidden,'one guest passes')
    host.click('changeRound')
    await wait(()=>guests.every(g=>g.get('roundResult').hidden),'end of it')
    // It doesn't take a host to ask.
    await time.run(3000)
    guests[1].menu();assert.ok(guests[1].click('callVote'))
    await wait(()=>phones.every(open),'vote called by a guest')
    host.click('changeRound')
    await wait(()=>guests.every(g=>g.get('roundResult').hidden),'dropped')
    // Nor to start a game, as long as none is on.
    const [g,other]=guests
    g.menu();g.choose('choice','robot');g.choose('mode','hill');g.choose('limit','60')
    assert.equal(g.get('startRound').textContent,'Start for everyone')
    g.click('startRound')
    await wait(()=>phones.every(p=>p.play.round?.mode==='hill'),'a game started by a guest')
    assert.equal(host.play.round.limit,60)
    // Nobody has to tap anything. A menu is the only thing that holds it up.
    other.menu()
    await time.run(6000)
    assert.ok(other.net.phase===-1)
    other.click('closeRides')
    const begun=await wait(()=>phones.every(p=>!p.net.phase),'ready')
    assert.ok(begun<8,'begins after '+begun)
    // A bot for the empty seat, added by one guest and sent off by the other.
    g.menu()
    assert.equal(g.get('seat3Name').textContent,'Add bot')
    assert.ok(g.get('seat0').disabled && !g.get('seat3').disabled)
    g.click('seat3')
    await wait(()=>phones.every(p=>p.play.round.arena.bots===8),'bot')
    await time.run(4500)
    assert.equal(host.play.round.arena.bots,8)
    g.click('closeRides');other.menu();other.click('seat3')
    await wait(()=>phones.every(p=>!p.play.round.arena.bots),'no bot')
    other.click('closeRides')
    // Not over the heads of those who are playing.
    g.menu()
    assert.equal(g.get('startRound').textContent,'Back to game')
    g.choose('mode','race');g.click('startRound')
    g.net.propose([4,0,60,1,0,0])
    await time.run(1500)
    assert.ok(phones.every(p=>p.play.round?.mode==='hill'))
    host.play.finish(true)
    await wait(()=>phones.every(p=>p.play.ended),'end')
    other.click('changeRound');other.menu();other.choose('mode','race');other.click('startRound')
    await wait(()=>phones.every(p=>p.play.round?.mode==='race' && !p.play.ended),'the next one, by the other guest')
  }finally{time.restore();delete globalThis.sessionStorage;Math.random=before}
})
