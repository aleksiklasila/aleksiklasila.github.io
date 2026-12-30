import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLoopFinder, findLoops, lengthsFor, withoutSpurs } from '../js/loops.js';
import { buildNetwork, pathsSql } from '../js/paths.js';
import { routeLength } from '../js/route.js';
import { distance } from '../js/util.js';

const at = (x, y) => ({ lat: 60.3 + y / 111195, lon: 24.5 + x / (111195 * Math.cos(60.3 * Math.PI / 180)) });
/** Paths every 200 m both ways, 4 km across, plus a dead end and a lone path. */
const range = Array.from({ length: 21 }, (_, i) => -2000 + i * 200);
const ways = [
  ...range.map((y) => ({ tags: { highway: 'path' }, line: range.map((x) => at(x, y)) })),
  ...range.map((x) => ({ tags: { highway: 'path' }, line: range.map((y) => at(x, y)) })),
  { tags: { highway: 'path' }, line: [at(30, 30), at(40, 40)] },
];

test('round trips of about the wanted length, that differ and do not repeat', async () => {
  const loops = await findLoops(buildNetwork(ways, 'foot'), at(10, 10), 4000);
  assert.equal(loops.length, 3);
  for (const { points, metres, repeated, stops } of loops) {
    assert.ok(Math.abs(metres - 4000) < 600, String(metres));
    assert.ok(Math.abs(routeLength(points) - metres) < 1);
    assert.ok(repeated < 0.1);
    assert.ok(distance(points[0], points.at(-1)) < 1 && distance(points[0], at(10, 10)) < 20);
    assert.ok(stops[0] === 0 && stops.at(-1) === points.length - 1 && stops.every((s, i) => !i || s > stops[i - 1]));
  }
});

test('one long path cannot make a round trip, and far from paths there is none', async () => {
  const line = buildNetwork([{ tags: { highway: 'path' }, line: range.map((x) => at(x, 0)) }], 'foot');
  assert.deepEqual(await findLoops(line, at(0, 0), 3000), []);
  await assert.rejects(findLoops(line, at(0, 1500), 3000), /no connected paths/);
});

test('detours that come back the same way are cut out', () => {
  assert.deepEqual(withoutSpurs([1, 2, 3, 4, 3, 2, 5, 1]), [1, 2, 5, 1]);
  assert.deepEqual(withoutSpurs([1, 2, 3, 4, 5, 3, 2, 1]), [1, 2, 3, 4, 5, 3, 2, 1]);
  assert.deepEqual(withoutSpurs([1, 2, 3, 1]), [1, 2, 3, 1]);
});

test('asking again uses the same paths, stopping stops', async () => {
  let asked = 0;
  const suggest = createLoopFinder(async () => { asked++; return ways; });
  await suggest(at(0, 0), 4000, 'foot', 0);
  await suggest(at(0, 0), 3000, 'foot', 13);
  assert.equal(asked, 1);
  await suggest(at(0, 0), 3000, 'bike', 0);
  assert.equal(asked, 2);
  await assert.rejects(suggest(at(0, 0), 3000, 'bike', 0, AbortSignal.abort()), { name: 'AbortError' });
});

test('lengths and what is asked for', () => {
  assert.ok(lengthsFor('cycling').includes(20) && lengthsFor('hiking').includes(8));
  const box = { west: 24, south: 60, east: 24.1, north: 60.1 };
  assert.match(pathsSql(box, 'bike'), /NOT IN \('footway'/);
  assert.doesNotMatch(pathsSql(box, 'foot'), /footway/);
  assert.doesNotMatch(pathsSql(box), /driveway/);
});
