import test from 'node:test'
import assert from 'node:assert/strict'
import {Journal} from '../src/journal.ts'
import {play} from './pilot.mjs'
import {virtualTime} from './virtual.mjs'

const seen=(over={})=>({seen:{game:'',link:'',...over},numbers:()=>({rtt:12})})
test('the game log keeps what changed, sums up the frames and stays small',async()=>{
  const time=virtualTime(),kept=new Map()
  globalThis.localStorage={getItem:k=>kept.get(k)??null,setItem:(k,v)=>kept.set(k,v)}
  try{
    const j=new Journal()
    assert.ok(!j.any)
    const run=async(n,state,gap=16)=>{for(let i=0;i<n;i++){await time.run(gap);j.frame(gap,2,state)}}
    await run(400,seen())
    await run(400,seen({game:'party robot'}))
    await run(1,seen({game:'party robot'}),240)
    await run(400,seen({game:'party robot',link:'the others are gone'}))
    await run(400,seen({game:'party robot'}))
    const read=()=>JSON.parse(j.text({version:'1'}))
    const {page,about,before}=read()
    assert.deepEqual(page.lines.map(l=>[l[1],l[2]]),[['game','party robot'],['link','the others are gone'],['link','-']])
    assert.ok(page.samples.length>3 && page.samples.every(s=>s.fps>40 && s.fps<70 && s.work95===2 && s.rtt===12))
    assert.equal(Math.max(...page.samples.map(s=>s.gapMax)),240)
    assert.ok(about.version==='1' && !before)
    // Hours of trouble.
    for(let i=0;i<5000;i++){j.note('says','message '+i);if(i%10===0)await run(40,seen(),160)}
    for(let i=0;i<9;i++)j.note('says','again')
    j.error(new TypeError('broken'))
    const long=read()
    assert.ok(long.page.lines.length<=600 && long.page.samples.length<=240 && j.text({}).length<200000)
    assert.equal(long.page.lines[0][2],'party robot','how it began')
    assert.equal(long.page.lines.at(-2)[2],'again ×9')
    assert.match(long.page.lines.at(-1)[2],/^TypeError: broken\n/)
    // The page is loaded again after a crash.
    const next=new Journal()
    assert.ok(next.any)
    assert.match(JSON.parse(next.text({})).before.lines.at(-1)[2],/broken/)
    next.save()
    assert.match(kept.get('xr-play-log'),/broken/)
    kept.set('xr-play-log','{')
    assert.ok(!new Journal().any)
  }finally{time.restore();delete globalThis.localStorage}
})

test('a real round leaves a readable log without the invite',async()=>{
  const {journal}=await import('../src/journal.ts')
  await play('deathmatch','robot',{limit:'30',seconds:45})
  const text=journal.text({}),{page}=JSON.parse(text)
  if(process.env.SHOW)console.log(text.slice(0,3000))
  assert.ok(page.lines.some(l=>l[1]==='game' && l[2]==='deathmatch robot') && page.lines.some(l=>l[2]==='deathmatch robot over') && page.lines.some(l=>l[1]==='says'))
  assert.ok(page.samples.length>4)
})
