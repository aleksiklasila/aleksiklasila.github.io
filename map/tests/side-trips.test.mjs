import assert from 'node:assert/strict';
import { test } from 'node:test';
import { passing } from '../js/on-the-way.js';
import { pathsQuery, pathsSql } from '../js/paths.js';
import { boxBeside, measureSides } from '../js/side-trips.js';

// Metres north and east of a corner. The route is a path 2 km straight east.
const at = (north, east) => ({ lat: 60 + north / 111195, lon: 24 + east / 55597 });
const path = (...line) => ({ tags: { highway: 'path' }, line });
const route = [at(0, 0), at(0, 2000)];
const crossing = at(0, 700);
const ways = [
  path(at(0, 0), crossing, at(0, 2000)),
  path(crossing, at(200, 700), at(200, 1000)), // leaves the route early and leads to the hut
  path(at(-280, 1500), at(-280, 1600)), // hangs together with nothing
];
const hut = { id: 'hut', ...at(200, 1000), at: 1000, distance: 200 };
const measure = (places, more) => measureSides(route, places, 'foot', async () => ({ ways, ...more }));

test('the way to a place is measured along the paths, from where it is best to leave the route', async () => {
  const [{ side }] = await measure([hut]);
  assert.ok(Math.abs(side.at - 700) < 20, `left at ${side.at}`);
  assert.ok(Math.abs(side.metres - 500) < 25, `${side.metres} m`);
  assert.ok(side.off < 5);
  assert.deepEqual(side.way.at(-1), { lat: hut.lat, lon: hut.lon });
  const [passed] = passing([{ ...hut, side }], { from: 100, start: 0, speed: 1 });
  assert.ok(Math.abs(passed.at - 800) < 20 && Math.abs(passed.detour - 1000) < 50 && Math.abs(passed.arrival - 1200000) < 40000);
});

test('no path, places without a known way, and those right beside the route', async () => {
  const island = { id: 'island', ...at(-600, 1550), at: 1550, distance: 600 };
  const spring = { id: 'spring', ...at(0, 700), at: 700, distance: 10 };
  const [noPath, beside] = await measure([island, spring]);
  assert.equal(noPath.side, null);
  assert.equal('side' in beside, false);
  // Only the paths close to the route were saved, so nothing can be said about this one.
  assert.equal('side' in (await measure([island], { reach: 500 }))[0], false);
  assert.ok(passing([noPath], { start: 0, speed: 1 })[0].detour > 1e6);
  // Nothing to ask when everything is beside the route.
  await measureSides(route, [spring], 'foot', async () => assert.fail('asked'));
});

test('a place in the woods: the last part has no path', async () => {
  const [{ side }] = await measure([{ id: 'rock', ...at(120, 1700), at: 1700, distance: 120 }]);
  assert.ok(Math.abs(side.at - 1700) < 20 && Math.abs(side.off - 120) < 5 && Math.abs(side.metres - 120) < 20);
});

test('one question for several boxes', () => {
  const boxes = [boxBeside(route, hut), boxBeside(route, { ...hut, at: 1500 })];
  assert.equal(pathsSql(boxes).match(/ST_MakeEnvelope/g).length, 2);
  assert.equal(pathsQuery(boxes).match(/way\[highway\]/g).length, 2);
  assert.equal(pathsSql(boxes[0]).match(/ST_MakeEnvelope/g).length, 1);
});

test('on from the place where that is shorter, but never past a stop, a spur or against a one-way street', async () => {
  // A path that leaves the route at 600, passes the kiosk 250 m to the north, and comes back at 1200.
  const [out, back] = [at(0, 600), at(0, 1200)];
  const loop = [path(at(0, 0), out, back, at(0, 2000)), path(out, at(250, 850)), path(at(250, 850), back)];
  const kiosk = { id: 'kiosk', ...at(250, 850), at: 850, distance: 250 };
  const find = async (points, list, keep, mode = 'foot') => (await measureSides(points, [kiosk], mode, async () => ({ ways: list }), keep))[0].side;
  const side = await find(route, loop);
  assert.ok(side.back && Math.abs(side.at - 600) < 20 && Math.abs(side.back.at - 1200) < 20, JSON.stringify([side.at, side.back?.at]));
  assert.ok(Math.abs(side.added - (side.metres + side.back.metres - (side.back.at - side.at))) < 5);
  assert.ok(side.added < 2 * side.metres - 50);
  assert.equal((await find(route, loop, [900])).back, null);
  assert.ok((await find(route, loop, [1500])).back);

  // The same piece of the route, now with a spur to a viewpoint in it.
  const view = at(-300, 900);
  const spur = [path(at(0, 0), out, at(0, 900), back, at(0, 2000)), path(at(0, 900), view), ...loop.slice(1)];
  const scenic = await find([at(0, 0), at(0, 900), view, at(0, 900), at(0, 2000)], spur);
  assert.ok(!scenic.back || scenic.at >= 890 + 600 || scenic.back.at <= 910, JSON.stringify([scenic.at, scenic.back?.at]));

  // By bike only the way out is allowed on the first path, so back is along the second one.
  const oneway = [loop[0], { tags: { highway: 'residential', oneway: 'yes' }, line: loop[1].line }, { tags: { highway: 'residential' }, line: loop[2].line }];
  const ride = await find(route, oneway, [], 'bike');
  assert.ok(ride.back && Math.abs(ride.at - 600) < 20);
});
