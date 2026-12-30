import assert from 'node:assert/strict';
import test from 'node:test';
import { climbAhead, climbSoon, climbStory, climbsIn } from '../js/climbs.js';

const along = (heights, step = 100) => heights.map((height, i) => ({ at: i * step, height }));

test('climbs begin where the flat ends, and a dip does not cut them', () => {
  const samples = along([10, 11, 10, 10, 20, 30, 27, 40, 50, 48, 30, 10, 12, 11, 12]);
  assert.deepEqual(climbsIn(samples), [{ start: 300, end: 800, up: 40 }]);
  assert.deepEqual(climbsIn(along([0, 20, 40, 10, 5, 30, 60])).map(({ start, end, up }) => [start, end, up]), [[0, 200, 40], [400, 600, 55]]);
});
test('low hills and long gentle rises are no climbs', () => {
  assert.deepEqual(climbsIn(along([10, 14, 20, 12, 10])), []);
  assert.deepEqual(climbsIn(along([0, 5, 10, 15, 20, 25], 1000)), []);
  assert.deepEqual(climbsIn([]), []);
});
test('what is said about the climb ahead', () => {
  const samples = along([10, 10, 10, 10, 10, 10, 20, 30, 40, 50, 50, 50, 50]);
  const climbs = climbsIn(samples);
  assert.deepEqual(climbs, [{ start: 500, end: 900, up: 40 }]);
  const say = (at) => [climbSoon(climbAhead(climbs, samples, at)), climbStory(climbAhead(climbs, samples, at))];
  assert.deepEqual(say(0), ['', 'The next climb begins in 500 m: 40 m up over 400 m, 10 % on average.']);
  assert.equal(say(300)[0], 'a climb of 40 m in 200 m');
  assert.deepEqual(say(700), ['uphill 200 m more, 20 m up', 'On a climb now: 200 m more, 20 m up.']);
  assert.deepEqual(say(890), ['', 'No climb of 15 m or more is left.']);
});
