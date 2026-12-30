import assert from 'node:assert/strict';
import test from 'node:test';
import { createRetries, isPartial, lost } from '../js/retry.js';

test('a failed source is asked again ever more seldom', () => {
  const retries = createRetries();
  const asked = [];
  for (let s = 0; s <= 1200; s += 5) if (retries.due('forecast', s * 1000)) asked.push(s);
  assert.equal(asked[0], 15);
  const gaps = asked.slice(1).map((s, i) => s - asked[i]);
  assert.ok(gaps[0] >= 40 && gaps[0] <= 55 && gaps[1] >= 105 && gaps[1] <= 140, String(gaps));
  assert.ok(gaps.slice(2).every((gap) => gap >= 270 && gap <= 335), String(gaps));
});

test('back in reach all are asked at once, but not one that is over its limit', () => {
  const retries = createRetries();
  retries.due('traffic', 0);
  retries.due('news', 0, 429);
  retries.hurry(1000);
  assert.equal(retries.due('traffic', 1000), true);
  assert.equal(retries.due('news', 1000, 429), false);
  assert.equal(retries.due('news', 301000, 429), true);
  retries.answered('traffic');
  assert.equal(retries.due('traffic', 400000), false);
});

test('most is lost only when many failed', () => {
  const states = (...list) => Object.fromEntries(list.map((state, i) => [`s${i}`, { state }]));
  assert.equal(lost(states('error', 'error', 'ready')).most, false);
  assert.equal(lost(states('error', 'error', 'error', 'error', 'ready', 'loading', 'idle')).most, true);
  assert.equal(lost(states('error', 'error', 'error', 'error', 'ready', 'ready', 'ready', 'ready')).most, false);
  assert.deepEqual(lost({ a: { state: 'ready', failing: true }, b: { state: 'ready' } }).failed, ['a']);
});

test('an answer without one of its parts is asked for again too', () => {
  assert.equal(isPartial({ state: 'ready', data: { parts: { land: { error: 'x' }, sea: {} } } }), true);
  assert.equal(isPartial({ state: 'ready', data: { parts: { land: {}, sea: {} } } }), false);
  assert.equal(isPartial({ state: 'ready', data: { cityFailed: true } }), true);
  assert.equal(isPartial({ state: 'ready', data: null }), false);
  assert.equal(isPartial({ state: 'loading', data: { cityFailed: true } }), false);
});
