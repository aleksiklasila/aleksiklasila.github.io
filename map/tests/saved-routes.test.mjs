import assert from 'node:assert/strict';
import test from 'node:test';
import { readBackup, writeBackup } from '../js/backup.js';
import { MOST_ROUTES, freeName, nearFirst, openRoute, packRoute, replaceRoute, shapeOf, withRoute } from '../js/saved-routes.js';

const line = (n, lat = 65) => Array.from({ length: n }, (_, i) => ({ lat: lat + i / 1000, lon: 25.4 }));
const kept = (name, lat) => openRoute(packRoute({ name, points: line(5, lat), stops: [0, 2, 4] }));

test('a kept route comes back as it was', () => {
  const route = kept('Evening walk');
  assert.deepEqual([route.name, route.points, route.stops], ['Evening walk', line(5), [0, 2, 4]]);
  assert.ok(Math.abs(route.metres - 445) < 5, String(route.metres));
  assert.deepEqual(openRoute(JSON.parse(JSON.stringify(packRoute(route)))), route);
});

test('what cannot be a route is left out, and odd stops are put right', () => {
  for (const bad of [null, {}, { path: 5 }, { path: '' }, packRoute({ points: line(1), stops: [0] })]) assert.equal(openRoute(bad), null);
  const { path } = kept('x');
  assert.deepEqual(openRoute({ path, stops: [3, -1, 99, 'a', 3, 1.5] }), { ...kept('Route'), stops: [0, 3, 4] });
  assert.deepEqual(openRoute({ path }).stops, [0, 4]);
});

test('the newest stands first, the same line only once, and there is an end to it', () => {
  const list = withRoute(withRoute([], kept('A', 60)), kept('B', 61));
  assert.deepEqual(list.map((one) => one.name), ['B', 'A']);
  assert.deepEqual(withRoute(list, kept('A again', 60)).map((one) => one.name), ['A again', 'B']);
  let many = [];
  for (let i = 0; i < MOST_ROUTES + 5; i++) many = withRoute(many, kept(String(i), 30 + i));
  assert.deepEqual([many.length, many[0].name], [MOST_ROUTES, String(MOST_ROUTES + 4)]);
});

test('a backup takes them along', () => {
  const file = writeBackup({ saved: [], notes: [], route: { points: [] }, myRoutes: [kept('A')] });
  assert.deepEqual(readBackup(file).myRoutes, [kept('A')]);
});

test('a changed route takes the place of the old one, or gets a name of its own', () => {
  const list = [kept('A', 60), kept('B', 61), kept('C', 62)];
  const changed = kept('B', 63);
  assert.deepEqual(replaceRoute(list, list[1].path, changed).map((one) => [one.name, one.points[0].lat]), [['A', 60], ['B', 63], ['C', 62]]);
  // It became the same line as another: that one goes.
  assert.deepEqual(replaceRoute(list, list[1].path, kept('B', 62)).map((one) => one.name), ['A', 'B']);
  assert.deepEqual(replaceRoute(list, list[1].path, list[1]), list);
  assert.deepEqual(['D', 'A', 'Trip 9', 'Lap 2026'].map((name) => freeName(name, [...list, { name: 'Trip 9' }, { name: 'Lap 2026' }])), ['D', 'A 2', 'Trip 2', 'Lap 2026 2']);
});

test('routes in the area come first, then the nearest', () => {
  const list = [kept('Far', 60), kept('Here, newer', 65), kept('Near', 65.5), kept('Here, older', 65.001)];
  const order = nearFirst(list, { lat: 65, lon: 25.4 }, 5000);
  assert.deepEqual(order.map(({ route }) => route.name), ['Here, newer', 'Here, older', 'Near', 'Far']);
  assert.deepEqual(order.map(({ away }) => Math.round(away / 1000)), [0, 0, 56, 556]);
});

test('the outline of a route fills its box and keeps its form', () => {
  const box = [[65, 25], [65, 25 + 0.02 / Math.cos(65 * Math.PI / 180)], [65.01, 25]].map(([lat, lon]) => ({ lat, lon }));
  assert.equal(shapeOf(box, 40), 'M3.0 28.5L37.0 28.5L3.0 11.5');
  assert.equal(shapeOf([box[0], box[0]], 40), 'M20.0 20.0L20.0 20.0');
});
