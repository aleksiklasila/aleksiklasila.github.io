import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildNetwork, costOf, createPathfinder, findWay, fromPostpassLines } from '../js/paths.js';
import { encodeRoute, flatten, stopIndexes, toStops } from '../js/route.js';

// A square of about 550 m by 550 m: a main road along the south, paths around the other three sides.
const P = { sw: { lat: 60, lon: 24 }, se: { lat: 60, lon: 24.01 }, ne: { lat: 60.005, lon: 24.01 }, nw: { lat: 60.005, lon: 24 } };
const ways = [
  { tags: { highway: 'path' }, line: [P.sw, P.nw] }, { tags: { highway: 'path' }, line: [P.nw, P.ne] }, { tags: { highway: 'path' }, line: [P.ne, P.se] },
  { tags: { highway: 'primary' }, line: [P.sw, P.se] },
  { tags: { highway: 'path' }, line: [{ lat: 60.0001, lon: 23.9999 }, { lat: 60.0002, lon: 23.9998 }] },
];
const round = (points) => points.map(({ lat, lon }) => `${lat.toFixed(4)},${lon.toFixed(4)}`);

test('walkers take the paths, cyclists the road, and nobody gets stuck on a loose end', () => {
  const [from, to] = [{ lat: 60.0001, lon: 23.99995 }, { lat: 60.0001, lon: 24.0101 }];
  assert.deepEqual(round(findWay(buildNetwork(ways, 'foot'), from, to)).slice(1, -1), ['60.0050,24.0000', '60.0050,24.0100']);
  assert.ok(findWay(buildNetwork(ways, 'bike'), from, to).every(({ lat }) => lat < 60.001));
  assert.equal(findWay(buildNetwork(ways, 'foot'), from, { lat: 60.05, lon: 24 }), null);
});

test('private ways and one-way streets', () => {
  assert.equal(costOf({ highway: 'service', access: 'private' }, 'foot').forward, 0);
  assert.ok(costOf({ highway: 'service', access: 'private', foot: 'yes' }, 'foot').forward > 0);
  assert.equal(costOf({ highway: 'motorway' }, 'foot').forward, 0);
  assert.equal(costOf({ highway: 'path', bicycle: 'no' }, 'bike').forward, 0);
  const street = { highway: 'residential', oneway: 'yes' };
  assert.equal(costOf(street, 'bike').back, 0);
  assert.ok(costOf(street, 'foot').back > 0 && costOf({ ...street, 'oneway:bicycle': 'no' }, 'bike').back > 0);
  const oneway = buildNetwork([{ tags: street, line: [P.sw, P.se] }], 'bike');
  assert.equal(findWay(oneway, P.sw, P.se).length >= 2, true);
  assert.equal(findWay(oneway, P.se, P.sw), null);
});

test('paths are fetched once for steps close together, and again after a failure', async () => {
  let asked = 0;
  const between = createPathfinder(async () => { if (++asked === 1) throw new Error('busy'); return ways; });
  await assert.rejects(between(P.sw, P.ne, 'foot'), /busy/);
  await between(P.sw, P.ne, 'foot');
  await between(P.sw, P.nw, 'foot');
  assert.equal(asked, 2);
  await assert.rejects(between(P.sw, { lat: 60.2, lon: 24 }, 'foot'), /8 km/);
});

test('a route remembers its stops, also when stored', () => {
  const stops = [P.sw, { ...P.ne, leg: [P.sw, P.nw] }, { ...P.se }];
  const points = flatten(stops);
  assert.equal(points.length, 5);
  const again = toStops(points, JSON.parse(JSON.stringify(stopIndexes(stops))));
  assert.deepEqual(again.map(({ leg }) => leg.length), [0, 2, 0]);
  assert.deepEqual(flatten(again), points);
  assert.equal(stopIndexes([P.sw, P.ne]), null);
  for (const bad of [null, [0, 9], [4, 0], 'x', [4, 4]]) assert.equal(toStops(points, bad).length, 5);
});

test('paths as Postpass sends them', () => {
  const [way] = fromPostpassLines({ result: [{ p: encodeRoute([{ lat: 600, lon: 240 }, { lat: 600.05, lon: 240.1 }].map(({ lat, lon }) => ({ lat, lon }))), t: 'path|yes||||||' }] });
  assert.deepEqual(way.line, [{ lat: 60, lon: 24 }, { lat: 60.005, lon: 24.01 }]);
  assert.equal(way.tags.highway, 'path');
  assert.equal(way.tags.access, undefined);
});
