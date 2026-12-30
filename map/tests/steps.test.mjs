import assert from 'node:assert/strict';
import test from 'node:test';
import { flatten, lineBetween, mergeStops, middleOf, pullStop } from '../js/route.js';
import { createSteps } from '../js/steps.js';

test('undo goes back change by change, also over a moved point', () => {
  const steps = createSteps();
  steps.keep([]);
  steps.keep(['a']);
  steps.keep(['a', 'b'], 'moved');
  assert.deepEqual([steps.back(), steps.back()], [{ items: ['a', 'b'], more: 'moved' }, { items: ['a'], more: null }]);
  assert.equal(steps.size, 1);
  steps.clear();
  assert.equal(steps.back(), null);
});
test('only so many are kept', () => {
  const steps = createSteps();
  for (let i = 0; i < 80; i += 1) steps.keep([i]);
  assert.deepEqual([steps.size, steps.back().items], [50, [79]]);
});

test('the middle of a stretch lies halfway along its path and divides it', () => {
  const [from, a, b, to] = [60, 60.01, 60.04, 60.05].map((lat) => ({ lat, lon: 24 }));
  const bent = middleOf(lineBetween({ ...from, leg: [b] }, { ...to, leg: [a, b] }));
  assert.ok(Math.abs(bent.lat - 60.025) < 1e-6);
  assert.deepEqual([bent.before, bent.after], [[a], [b]]);
  const straight = middleOf(lineBetween(from, to));
  assert.ok(Math.abs(straight.lat - 60.025) < 1e-6);
  assert.deepEqual([straight.before, straight.after], [[], []]);
  assert.equal(middleOf(lineBetween(from, from)).lat, 60);
});

test('a long file gets a few stops at its corners and keeps every point', () => {
  const points = Array.from({ length: 600 }, (_, i) => ({ lat: 60 + Math.min(i, 300) * 1e-4 + (i % 2) * 1e-6, lon: 24 + Math.max(0, i - 300) * 2e-4 }));
  const stops = mergeStops(points, 40);
  assert.deepEqual(flatten(stops), points);
  assert.ok(stops.length <= 40 && stops.some(({ lat, lon }) => Math.abs(lat - 60.03) < 1e-3 && lon < 24.001));
  assert.deepEqual(flatten(mergeStops(stops, 2)), points);
});

test('pulling a point changes only what is seen', () => {
  const at = (lat) => ({ lat, lon: 24 });
  const stops = [at(0), { ...at(10), leg: [1, 2, 3, 4, 5, 6, 7, 8, 9].map(at) }, { ...at(20), leg: [11, 12, 13].map(at) }, { ...at(30), leg: [at(25)] }];
  const point = { lat: 10, lon: 25 };
  const lats = (list) => list.map(({ lat, leg = [] }) => [lat, ...leg.map((spot) => spot.lat)]);
  const near = pullStop(stops, 1, point, ({ lat }) => lat > 7.5 && lat < 11.5);
  assert.deepEqual(lats(near.stops), [[0], [7, 1, 2, 3, 4, 5, 6], [10], [12], [20, 13], [30, 25]]);
  assert.deepEqual([near.moved.lon, near.next.lat], [25, 12]);
  assert.deepEqual(lats(pullStop(stops, 1, point, () => true).stops), [[0], [10], [20], [30, 25]]);
  const last = pullStop(stops, 3, point, () => true);
  assert.deepEqual([last.stops.length, last.next], [4, undefined]);
  const split = { before: [1, 2, 3, 4].map(at), after: [5, 6, 7, 8, 9].map(at) };
  assert.deepEqual(lats(pullStop(stops, 1, { lat: 4.5, lon: 25 }, ({ lat }) => lat > 3.5 && lat < 6.5, split).stops).slice(0, 5), [[0], [3, 1, 2], [4.5], [7], [10, 8, 9]]);
});
