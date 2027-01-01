import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { render, many, loads, NAMES, GROUND, GUNS } from '../noises.js'
import { measure } from '../tools/hear.mjs'
import { WEAPONS } from '../weapons.js'

test('every sound can be made, is not silent and does not clip', () => {
  for (const k of NAMES) for (const l of render(k)) {
    const top = l.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
    assert.ok(top > .01 && top <= .96, `${k} ${top}`)
    assert.ok(Math.abs(l.at(-1)) < .01, `${k} ends with a click`)
  }
})
test('every gun, part and ground has its sound', () => {
  for (const [k, w] of Object.entries(WEAPONS)) if (!w.melee) { assert.ok(many(k), k); for (const [p, at] of loads(k)) assert.ok(many(p) && at > 0 && at < 1, `${k} ${p}`) }
  for (const g of new Set(Object.values(GROUND))) assert.ok(many('step-' + g) && many('hit-' + g), g)
  for (const f of ['main.js', 'brief.js', 'calls.js']) for (const [, k] of readFileSync(new URL('../' + f, import.meta.url), 'utf8').matchAll(/\bplay\('([\w-]+)'[,)]/g)) assert.ok(many(k), `${f} plays ${k}`)
})
test('shots are full: neither a thin click nor only a rumble', () => {
  for (const k in GUNS) { const m = measure(render(k)[0]); assert.ok(m.crest < 16, `${k} ${m.crest}`); assert.ok(Math.max(...m.bands.slice(3, 6)) > -13, `${k} ${m.bands}`) }
})
