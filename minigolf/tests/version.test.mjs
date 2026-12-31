// Whoever changes something has to say so, or browsers would keep the old files.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { made } from '../tools/version.mjs'

test('the version belongs to these files (if not: node minigolf/tools/version.mjs)', () => {
  const { page } = made(), at = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8')
  assert.equal(at('index.html'), page)
})
