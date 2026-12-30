// Whoever changes something has to say so, or browsers would keep the old files.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { made } from '../tools/version.mjs'

test('the version belongs to these files (if not: node 3dfps/tools/version.mjs)', () => {
  const { version, page } = made(), at = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8')
  assert.equal(JSON.parse(at('version.json')).version, version)
  assert.equal(at('index.html'), page)
})
