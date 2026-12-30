import assert from 'node:assert/strict';
import test from 'node:test';
import { createBackButton } from '../js/back.js';

test('the back button closes one thing at a time, and then leaves the page', async () => {
  const alive = new Set();
  class Watcher {
    constructor() { alive.add(this); }
    destroy() { alive.delete(this); }
    press() { alive.delete(this); this.onclose(); }
  }
  const open = [];
  const changed = createBackButton(() => (open.length ? () => open.pop() : null), Watcher);
  const settled = () => new Promise((done) => { setTimeout(done); });
  changed();
  await settled();
  assert.equal(alive.size, 0, 'nothing to close: the button is the browser’s');
  open.push('list', 'menu');
  changed(); changed();
  await settled();
  assert.equal(alive.size, 1);
  [...alive][0].press();
  assert.deepEqual([open, alive.size], [['list'], 1]);
  [...alive][0].press();
  assert.deepEqual([open, alive.size], [[], 0]);
  open.push('menu');
  changed();
  await settled();
  open.pop(); // closed by hand
  changed();
  await settled();
  assert.equal(alive.size, 0);
});

test('a browser without it is left alone', () => {
  assert.doesNotThrow(createBackButton(() => () => {}, undefined));
});
