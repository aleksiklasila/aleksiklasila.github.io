import assert from 'node:assert/strict';
import test from 'node:test';
import { inTurn } from '../js/util.js';
import { firstOf } from '../js/sources.js';

const after = (ms, value, seen) => (signal) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => (value instanceof Error ? reject(value) : resolve(value)), ms);
  signal.addEventListener('abort', () => { clearTimeout(timer); seen?.push(value); reject(new Error('stopped')); });
});

test('the next server is asked when one fails or is slow', async () => {
  const stopped = [];
  assert.equal(await inTurn([after(5, 'first'), () => assert.fail('not asked')], undefined, 50), 'first');
  assert.equal(await inTurn([after(5, new Error('no')), after(5, 'second')], undefined, 500), 'second');
  assert.equal(await inTurn([after(300, 'first', stopped), after(5, 'second')], undefined, 20), 'second');
  assert.deepEqual(stopped, ['first']);
  assert.equal(await inTurn([after(60, 'first'), after(5, new Error('no'))], undefined, 20), 'first');
  await assert.rejects(inTurn([after(5, new Error('one')), after(5, new Error('two'))], undefined, 50), /one/);
});

test('it stops when nobody wants the answer any more', async () => {
  const stop = new AbortController();
  setTimeout(() => stop.abort(), 10);
  await assert.rejects(inTurn([after(500, 'first'), () => assert.fail('not asked')], stop.signal, 300), /stopped/);
});

test('sources: a slow first one does not hold the answer back, and what was saved comes last', async () => {
  const later = (value, ms) => new Promise((resolve) => { setTimeout(resolve, ms, value); });
  const quick = async () => 'second';
  assert.equal(await firstOf([() => later('first', 80), quick], null, 10), 'second');
  assert.equal(await firstOf([() => later('first', 5), quick], null, 40), 'first');
  let stopped = false;
  await firstOf([(fresh, signal) => new Promise((_, reject) => { signal.addEventListener('abort', () => { stopped = true; reject(signal.reason); }); }), quick], null, 5);
  assert.ok(stopped, 'the one that lost is not read to its end');
  const old = async (fresh) => { if (fresh) throw Object.assign(new Error('only saved'), { saved: true }); return 'saved'; };
  const down = async () => { throw new Error('down'); };
  assert.equal(await firstOf([old, quick]), 'second');
  assert.equal(await firstOf([down, old]), 'saved');
  await assert.rejects(firstOf([down, async () => { throw new Error('other'); }]), /down/);
});
