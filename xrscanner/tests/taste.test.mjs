import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Vector3} from 'three'
import {Effects} from '../src/fx.ts'
import {Sound} from '../src/sound.ts'
import {Tastes,tastes} from '../src/taste.ts'

function kept(start={}){
  const store=new Map(Object.entries(start)),before=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)}})
  return {store,done(){if(before)Object.defineProperty(globalThis,'localStorage',before);else delete globalThis.localStorage}}
}

test('everything is on at first, and what one turns off stays off on that phone',()=>{
  const k=kept()
  try{
    const a=new Tastes()
    for(const t of tastes)assert.ok(a.on(t),t)
    assert.equal(a.toggle('landing'),false)
    a.toggle('buzz')
    const b=new Tastes()
    assert.deepEqual(tastes.filter(t=>!b.on(t)),['buzz','landing'])
    b.toggle('landing');b.toggle('buzz')
    assert.ok(tastes.every(t=>new Tastes().on(t)))
  }finally{k.done()}
  // The one switch there used to be, and anything unreadable.
  for(const [start,off] of [[{'xr-play-sound':'off'},['sound','buzz']],[{'xr-play-sound':'on'},[]],[{'xr-play-sound':'off','xr-play-taste':'[]'},[]],[{'xr-play-taste':'{"a'},[]],[{'xr-play-taste':'["dust","gone"]'},['dust']]]){
    const k=kept(start)
    try{const a=new Tastes();assert.deepEqual(tastes.filter(t=>!a.on(t)),off)}finally{k.done()}
  }
})

test('each switch hides its own kind and nothing else',()=>{
  const list=new Tastes(),fx=new Effects(),p=new Vector3()
  fx.wanted=k=>list.on(k)
  for(const kind of ['landing','dust','blasts']){
    fx.ring(p,0xffffff,.3,.3,kind);assert.ok(!fx.idle,kind);fx.clear()
    list.toggle(kind)
    fx.ring(p,0xffffff,.3,.3,kind);fx.burst(p,{color:0xffffff},kind);assert.ok(fx.idle,kind+' off')
    fx.ring(p,0xffffff,.3,.3,kind==='dust'?'landing':'dust')
    assert.ok(!fx.idle);fx.clear()
    list.toggle(kind)
  }
})

test('sound and vibration are two switches',()=>{
  const nav=Object.getOwnPropertyDescriptor(globalThis,'navigator'),list=new Tastes()
  let buzzed=0
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{vibrate:()=>{buzzed++}}})
  try{
    const s=new Sound(list)
    list.toggle('sound');assert.ok(!s.on);s.play('hurt');assert.equal(buzzed,1)
    list.toggle('buzz');s.play('blast');assert.equal(buzzed,1)
    list.toggle('sound');assert.ok(s.on);s.play('goal');assert.equal(buzzed,1)
  }finally{Object.defineProperty(globalThis,'navigator',nav)}
})

test('the settings have a switch for each of them, all shown as on',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
  const found=[...html.matchAll(/data-taste="(\w+)"[^>]*aria-pressed="(\w+)"/g)]
  assert.deepEqual(found.map(m=>m[1]).sort(),[...tastes].sort())
  assert.ok(found.every(m=>m[2]==='true'))
})
