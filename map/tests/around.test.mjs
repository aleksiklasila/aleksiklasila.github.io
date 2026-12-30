import assert from 'node:assert/strict';
import test from 'node:test';
import { freeOf, roadsSql, scatter } from '../js/around.js';

test('spots spread out, however many lie close together', () => {
  const heap = Array.from({ length: 30 }, (_, i) => ({ lat: 60, lon: 25 + i * 0.0001 }));
  const far = [{ lat: 60.1, lon: 25 }, { lat: 59.9, lon: 25 }];
  const picked = scatter([...heap, ...far], 4);
  assert.equal(picked.length, 4);
  assert.ok(far.every((spot) => picked.includes(spot)));
  assert.equal(scatter(heap, 100).length, 30);
});

test('which spots are reached and left without the closed part', () => {
  // Start -- 100 s -- closed -- 100 s -- end. Spot 0 is on a road of its own, 1 behind the closed part, 2 before it, 3 out of reach.
  const { reached, left, between } = freeOf({
    there: [150, 180, 60, null], on: [140, 60, 180, null],
    inside: [{ past: 100, from: 100, after: [120, 80, 80, null], before: [120, 80, 80, null] }],
  });
  assert.deepEqual(reached, [true, false, true, false]);
  assert.deepEqual(left, [true, true, false, false]);
  // From the spot before it to the one behind it: by a small road, or straight through.
  assert.deepEqual([between(130, 2, 1), between(160, 2, 1), between(null, 2, 1)], [true, false, false]);
});

test('a place in the closed part that nothing goes to blocks nothing', () => {
  assert.deepEqual(freeOf({ there: [50], on: [50], inside: [{ past: null, from: 10, after: [0], before: [null] }] }).reached, [true]);
});

test('the question for roads holds plain numbers only', () => {
  assert.match(roadsSql({ west: 24, south: 60, east: 25, north: 61 }), /ST_MakeEnvelope\(24\.0000,60\.0000,25\.0000,61\.0000,4326\)/);
});
