import test from 'node:test'
import assert from 'node:assert/strict'
import {inBrowser} from '../tools/browser.mjs'

test('Playground invites, local WebRTC, shared games and reconnect in Chrome',async()=>{
  assert.equal(await inBrowser('tests/multiplayer.page.mjs',{},{
    index:'index.html',style:'style.css','peer.js':'build/peer.js','matcher.js':'build/matcher.js','eyes.js':'build/eyes.js',
    'worker.js':'build/worker.js','shared-chunk.js':'build/shared-chunk.js'
  },true),true)
})
