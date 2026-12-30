import assert from 'node:assert/strict';
import test from 'node:test';
import { WHOLE, movedBy, sizeAfter, zoomedAt } from '../js/pinch.js';

test('a pinch changes the text by one step, within what there is', () => {
  assert.deepEqual([sizeAfter('usual', 1.1), sizeAfter('usual', 1.4), sizeAfter('large', 1.4), sizeAfter('larger', 3)], ['usual', 'large', 'larger', 'larger']);
  assert.deepEqual([sizeAfter('larger', 0.7), sizeAfter('usual', 0.5)], ['large', 'usual']);
});
test('a picture is enlarged around the fingers and never leaves its frame', () => {
  const near = zoomedAt(WHOLE, 2, 100, 50, 300, 200);
  assert.deepEqual(near, { scale: 2, x: -100, y: -50 });
  assert.deepEqual(movedBy(near, 500, -500, 300, 200), { scale: 2, x: 0, y: -200 });
  assert.equal(zoomedAt(near, 100, 0, 0, 300, 200).scale, 6);
  const back = zoomedAt(near, 0.1, 20, 20, 300, 200);
  assert.deepEqual([back.scale, Math.abs(back.x), Math.abs(back.y)], [1, 0, 0]);
});
