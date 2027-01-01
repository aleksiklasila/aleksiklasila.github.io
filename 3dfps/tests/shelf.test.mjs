// Layouts that are made ahead, without a helper on another thread.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Shelf } from '../shelf.js'
import { SITES, planOf } from '../maps.js'
import { check } from '../find.js'

const calm = async s => { do await new Promise(r => setTimeout(r, 20)); while (s.runs) }

test('each time another layout that works, and never the same kind twice in a row', async () => {
  const s = new Shelf({ worker: false }), had = []
  for (let i = 0; i < 6; i++) { const o = await s.take('lock'); assert.deepEqual(check(o.site, o.seed).bad, []); assert.ok(!had.some(h => h.seed === o.seed)); const kind = planOf('lock', o.seed); assert.notEqual(kind, had.at(-1)?.kind); had.push({ seed: o.seed, kind }) }
  assert.equal(new Set(had.slice(0, 4).map(h => h.kind)).size, 4, 'all kinds come before one comes again')
})
test('what is left out does not come', async () => {
  const s = new Shelf({ worker: false }), no = Object.keys(SITES.lock.plans).filter(k => k !== 'drain').map(k => `lock/${k}`)
  s.stock(['lock']); await calm(s); assert.equal(s.has('lock').length, 3)
  for (let i = 0; i < 3; i++) assert.equal(planOf('lock', (await s.take('lock', no)).seed), 'drain')
})
test('what is ready is kept for the next visit, but not for another version', async () => {
  const store = {}, s = new Shelf({ worker: false, store, version: 'a' })
  s.stock(['lock', 'yard']); await calm(s)
  assert.deepEqual([s.has('lock').length, s.has('yard').length], [3, 1])
  const t = new Shelf({ worker: false, store, version: 'a' }), one = t.has('yard')[0]
  assert.deepEqual(t.ready.lock, s.ready.lock)
  assert.equal((await t.take('yard')).seed, one.seed)
  assert.equal(new Shelf({ worker: false, store, version: 'a' }).has('yard').length, 0, 'not again')
  assert.equal(new Shelf({ worker: false, store, version: 'b' }).has('lock').length, 0)
  for (const rigmade of ['', '{', '{"version":"a"}', '{"version":"a","ready":{"lock":[{"seed":"x"}]},"past":{}}']) assert.equal(new Shelf({ worker: false, store: { rigmade }, version: 'a' }).has('lock').length, 0)
})
test('two who ask at once each get their own, and a code is looked at', async () => {
  const s = new Shelf({ worker: false }), l = await Promise.all([s.take('lock'), s.take('lock'), s.take('yard')])
  assert.equal(new Set(l.map(o => o.site + o.seed)).size, 3)
  assert.equal(await s.works(l[0]), true)
  let bad = 0; while (!check('yard', bad).bad.length) bad++
  assert.equal(await s.works({ site: 'yard', seed: bad }), false)
})
