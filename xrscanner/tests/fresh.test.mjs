import test from 'node:test'
import assert from 'node:assert/strict'
import {outdated} from '../src/fresh.ts'

const mine='0123456789',next='abcdef0123'
function site({id=next,page=id,ok=true}={}){
  const m=new Map(),asked=[]
  return {asked,io:{storage:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)},fetch:async(url,{cache})=>{
    asked.push(url+' '+cache)
    return {ok,json:async()=>({version:'9.9.9',id}),text:async()=>'<script src="./build/app.js?v='+page+'">'}
  }}}
}
test('a new version is noticed once, past what the browser has kept',async()=>{
  const s=site()
  assert.equal(await outdated(mine,s.io),true)
  assert.deepEqual(s.asked,['./build/version.json no-store','./ reload'])
  // Reloading didn't help, so don't go around in circles.
  assert.equal(await outdated(mine,s.io),false)
})
test('no reload without a reason',async()=>{
  assert.equal(await outdated(next,site().io),false,'the same')
  assert.equal(await outdated(mine,site({page:mine}).io),false,'the page itself is not out yet')
  assert.equal(await outdated(mine,site({ok:false}).io),false)
  assert.equal(await outdated(mine,site({id:'nonsense'}).io),false)
  assert.equal(await outdated(mine,{...site().io,fetch:async()=>{throw Error('offline')}}),false)
})
