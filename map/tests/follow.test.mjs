import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPace, createTracker, routeUntil, whatIsLeft } from '../js/follow.js';
import { routeLength } from '../js/route.js';

// Metres east and north of a point in Nuuksio.
const at = (x, y, accuracy = 8) => ({ lat: 60.3 + y / 111195, lon: 24.5 + x / (111195 * Math.cos(60.3 * Math.PI / 180)), accuracy });
const near = (a, b, by = 5) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const walk = (tracker, places) => places.map((p) => tracker.update(p));
const range = (from, to, step) => Array.from({ length: Math.floor(Math.abs(to - from) / step) + 1 }, (_, i) => from + Math.sign(to - from) * i * step);

test('progress along a line, and straying from it', () => {
  const tracker = createTracker([at(0, 0), at(1000, 0)]);
  const [a, b] = walk(tracker, [at(100, 10), at(200, -10)]);
  near(a.at, 100); near(b.at, 200); near(b.distance, 10);
  assert.equal(b.off, false);
  const far = tracker.update(at(300, 90));
  assert.equal(far.off, true); near(far.distance, 90); near(far.at, 300);
  // Not back on it until it is clearly nearer, so that the warning does not flicker.
  assert.equal(tracker.update(at(310, 40)).off, true);
  assert.equal(tracker.update(at(320, 20)).off, false);
  // A poor position needs to be further away to count, and a very poor one says nothing.
  assert.equal(tracker.update(at(330, 90, 70)).off, false);
  assert.equal(tracker.update(at(330, 90, 400)), null);
});

test('there and back the same way', () => {
  const tracker = createTracker([at(0, 0), at(1000, 0), at(0, 0)]);
  const out = walk(tracker, range(0, 1000, 25).map((x) => at(x, 4)));
  out.forEach((one, i) => near(one.at, i * 25, 8));
  const back = walk(tracker, range(975, 0, 25).map((x) => at(x, -4)));
  // Turning round shows after a few steps.
  back.slice(3).forEach((one, i) => near(one.at, 1025 + (i + 3) * 25, 8));
  assert.equal(back.at(-1).arrived, true);
});

test('a loop does not end where it starts', () => {
  const loop = [at(0, 0), at(500, 0), at(500, 500), at(0, 500), at(0, 0)];
  const tracker = createTracker(loop);
  const first = tracker.update(at(3, 3));
  near(first.at, 3); assert.equal(first.arrived, false);
  const rest = walk(tracker, [...range(50, 500, 50).map((x) => at(x, 0)), ...range(50, 500, 50).map((y) => at(500, y)), ...range(450, 0, 50).map((x) => at(x, 500)), ...range(450, 0, 50).map((y) => at(0, y))]);
  assert.equal(rest.findIndex((one) => one.arrived), rest.length - 1);
  near(rest.at(-1).at, 2000);
});

test('a crossing does not jump to the other branch', () => {
  // Goes east, turns round and crosses itself from north to south.
  const tracker = createTracker([at(0, 0), at(600, 0), at(600, 300), at(300, 300), at(300, -300)]);
  const steps = walk(tracker, range(200, 400, 20).map((x) => at(x, 0)));
  steps.forEach((one, i) => near(one.at, 200 + i * 20, 8));
});

test('after a reload it goes on from where it was', () => {
  const line = [at(0, 0), at(1000, 0), at(0, 0)];
  near(createTracker(line, 1600).update(at(395, 0)).at, 1605);
  near(createTracker(line).update(at(395, 0)).at, 395);
});

test('the walked part of the route', () => {
  const points = [at(0, 0), at(100, 0), at(100, 100)];
  near(routeLength(routeUntil(points, 150)), 150, 0.5);
  assert.equal(routeUntil(points, 0).length, 2);
  near(routeLength(routeUntil(points, 9999)), 200, 0.5);
});

test('what is left counts the climb ahead only', () => {
  const samples = [0, 500, 1000, 1500, 2000].map((m, i) => ({ at: m, height: [0, 60, 60, 120, 120][i] }));
  const left = whatIsLeft(2000, 1000, samples, 5);
  assert.deepEqual([left.metres, left.up], [1000, 60]);
  near(left.hours, 0.2 + 0.1, 1e-9);
  near(whatIsLeft(2000, 1000, null, 5, 1.5).hours, 0.3, 1e-9);
});

test('your own pace, without breaks and jumps', () => {
  const pace = createPace();
  let time = 0;
  let metres = 0;
  const go = (steps, speed) => { for (let i = 0; i < steps; i++) { time += 15000; metres += speed / 3.6 * 15; pace.add(metres, time); } };
  go(20, 3);
  assert.equal(pace.known, false); assert.equal(pace.factor(6), 1);
  go(40, 3);
  near(pace.factor(6), 2, 0.05); near(pace.factor(4.5), 1.5, 0.05);
  go(200, 0);
  metres += 5000; pace.add(metres, time += 15000);
  near(pace.factor(4.5), 1.5, 0.05);
});
