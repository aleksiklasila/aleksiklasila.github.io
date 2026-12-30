import assert from 'node:assert/strict';
import test from 'node:test';
import { HOLD_MS, SETTLE_MS, createHolds, createSteady, isWaiting, keepPlaces } from '../js/hold.js';

test('a section keeps the room it had last time while it loads, but not for ever', () => {
  const holds = createHolds({ now: 312 }, () => {});
  assert.equal(holds.room('now', true, 1000), 312);
  assert.equal(holds.room('now', true, 1000 + HOLD_MS - 1), 312);
  assert.equal(holds.room('now', true, 1000 + HOLD_MS), 0);
  assert.equal(holds.room('now', false, 2000), 0);
  assert.equal(holds.room('now', true, 90000), 312, 'another area is another wait');
  assert.ok(createHolds({}, () => {}).room('roadsnow', true) > 0);
  assert.equal(createHolds({}, () => {}).room('kiosks', true), 0);
});

test('the first height of a visit is remembered', () => {
  const kept = [];
  const holds = createHolds({ now: 300 }, (saved) => kept.push(saved));
  holds.settled('now', 0); // folded or in another tab
  holds.settled('now', 341.6);
  holds.settled('now', 900); // somebody opened a list
  assert.deepEqual(kept, [{ now: 342 }]);
});

test('waiting is over when every asked source has answered', () => {
  assert.equal(isWaiting(['ready', 'loading']), true);
  assert.equal(isWaiting(['idle', 'idle']), true);
  assert.equal(isWaiting(['ready', 'idle', 'error']), false);
  assert.equal(isWaiting([]), false);
});

test('what is on the screen keeps its place when more is found', () => {
  const id = ({ url }) => url;
  const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((url) => ({ url }));
  assert.deepEqual(keepPlaces([], [a, b], [a, b], id), [a, b]);
  assert.deepEqual(keepPlaces(['b'], [a, b, c], [a, b, c, d], id), [b, a, c], 'the new one comes after it, however important');
  assert.deepEqual(keepPlaces(['d', 'a'], [b, c], [a, b, c, d], id), [d, a], 'nothing is pushed out');
  assert.deepEqual(keepPlaces(['gone'], [a], [a], id), [a]);
});

test('the quick sources are waited for, the slow ones are not', () => {
  const asked = [];
  const steady = createSteady((key, ms) => asked.push([key, ms]));
  const [oulu, paris] = [{}, {}];
  const same = (one) => one;
  assert.equal(steady.waits('rows', oulu, true, false, 0), true);
  assert.deepEqual(asked, [], 'the wait begins when somebody looks');
  assert.equal(steady.waits('rows', oulu, true, true, 0), true);
  assert.deepEqual(asked, [['rows', SETTLE_MS + 50]], 'drawn again when the wait is over');
  assert.equal(steady.waits('rows', oulu, true, true, SETTLE_MS), false);
  assert.deepEqual(steady.order('rows', ['b'], same, true), ['b']);
  assert.deepEqual(steady.order('rows', ['a', 'b'], same, true), ['b', 'a']);
  assert.deepEqual(steady.order('rows', ['a', 'b'], same, false), ['a', 'b'], 'nobody is looking, so nothing is held');
  assert.deepEqual(steady.order('rows', ['a', 'b'], same, true), ['a', 'b'], 'the usual order stays');
  assert.equal(steady.waits('rows', oulu, true, true, 99), false, 'a refresh hides nothing');
  assert.equal(steady.waits('rows', paris, true, true, 100000), true, 'another area starts afresh');
  assert.equal(steady.waits('rows', oulu, false, true, 100000), false, 'nothing to wait for');
  assert.equal(steady.waits('rows', oulu, true, true, 100001), false, 'a refresh hides nothing, also where nothing was found');
});
