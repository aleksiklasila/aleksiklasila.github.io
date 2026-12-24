import test from 'node:test'
import assert from 'node:assert/strict'
import {inBrowser} from '../tools/browser.mjs'
import {modes} from '../src/round.ts'

test('three phones play every game over real connections, and whoever drops out is back in the same seat',async()=>{
  const {errors,said}=await inBrowser('tests/games.page.mjs',{},{
    index:'index.html','peer.js':'build/peer.js','matcher.js':'build/matcher.js','eyes.js':'build/eyes.js',
    'worker.js':'build/worker.js','shared-chunk.js':'build/shared-chunk.js'
  },true)
  assert.deepEqual(errors,[])
  assert.equal(said.length,modes.filter(m=>m!=='free').length)
})
