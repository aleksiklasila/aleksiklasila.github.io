import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { PLACE_CATEGORIES } from '../js/config.js';
import { ON_THE_WAY, SHORT, addDetours, bestStops, boxesAlong, findStops, normalizeFound, spread, stopsQuery, stopsSql } from '../js/on-the-way.js';
import { saveTrail } from '../js/packs.js';
import { routeLength } from '../js/route.js';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
const points = Array.from({ length: 11 }, (_, i) => ({ lat: 60 + i / 10, lon: 24.9 })); // 111 km north
const total = routeLength(points);
const at = (lat, more) => ({ lat, lon: 24.901, at: (lat - 60) * total, distance: 60, category: 'fuel', ...more });
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

test('every offered kind exists and can be asked from both servers', () => {
  for (const { kinds, reach } of Object.values(ON_THE_WAY)) for (const kind of kinds) {
    assert.ok(PLACE_CATEGORIES[kind] && SHORT[kind], kind);
    assert.match(stopsSql(points, [kind], reach), /AND \(\(tags->>'[a-z_]+' IN \('/);
    assert.match(stopsQuery(points, [kind], reach), /nwr\["[a-z_]+"~"\^\(/);
  }
});

test('the boxes cover everything near a winding way', () => {
  const winding = Array.from({ length: 300 }, (_, i) => ({ lat: 60 + i / 1000, lon: 24.9 + Math.sin(i / 9) / 20 }));
  const boxes = boxesAlong(winding, 1000);
  for (const { lat, lon } of winding) for (const [dy, dx] of [[0, 0], [0.0088, 0], [-0.0088, 0], [0, 0.0175], [0, -0.0175]]) {
    assert.ok(boxes.some((box) => lat + dy >= box.south && lat + dy <= box.north && lon + dx >= box.west && lon + dx <= box.east));
  }
});

test('reads services and outdoor places from either server', () => {
  assert.deepEqual(normalizeFound([{ type: 'N', id: 1, lat: '60.1', lon: '24.9', tags: { amenity: 'fuel', name: 'Neste' } }], ['fuel']).map((p) => [p.name, p.kind]), [['Neste', 'Fuel station']]);
  assert.deepEqual(normalizeFound([{ type: 'W', id: 2, lat: '60.1', lon: '24.9', tags: { amenity: 'toilets' } }, { type: 'way', id: 3, center: { lat: 60.2, lon: 24.9 }, tags: { amenity: 'toilets' } }], ['toilet']).map((p) => [p.id, p.lat]), [['way/2', 60.1], ['way/3', 60.2]]);
});

test('takes stops from all along the trip, not only from where there are most', () => {
  const town = Array.from({ length: 20 }, (_, i) => at(60.001 + i / 1000, { detour: i }));
  const few = [at(60.4, { detour: 300 }), at(60.9, { detour: 500 })];
  const some = spread([...town, ...few], total, 4, (a, b) => a.detour - b.detour);
  assert.deepEqual(some.map((p) => p.detour), [0, 300, 500, 1]);
});

test('the first ones shown are open by then, and in the order they are passed', () => {
  const noon = Date.UTC(2027, 0, 5, 12);
  const list = [at(60.95, { detour: 60, arrival: noon }), at(60.01, { detour: 30, arrival: noon, hours: 'Mo-Su 18:00-22:00', id: 'shut' }), at(60.02, { detour: 90, arrival: noon, hours: '24/7', id: 'open' })];
  assert.deepEqual(bestStops(list, total, 0, 2).map((p) => p.id), ['open', undefined]);
});

const trip = (named) => ({ mode: 'car', start: 1e12, seconds: 6000, legs: [{ points, named }] });
test('the detour is the way there and on, minus the way without it, between the right stops', async () => {
  const asked = [];
  globalThis.fetch = async (url) => {
    const query = new URL(url).searchParams;
    asked.push(`${query.get('one')} ${query.get('arriveBy')}`);
    const many = query.get('many').split(',');
    return json(many.map((_, i) => (query.get('arriveBy') === 'true' ? { duration: 700 } : i === many.length - 1 ? { duration: 1200 } : i === 1 ? {} : { duration: 800 })));
  };
  const stop = { name: 'Lunch', at: total / 2, index: 5 };
  const { places, rough } = await addDetours(trip([stop]), [points[0], points[5], points[10]], [at(60.7), at(60.8), at(60.9)]);
  assert.equal(rough, false);
  assert.deepEqual(asked, ['60.50000;24.90000 false', '61.00000;24.90000 true']);
  assert.deepEqual(places.map((p) => [p.part, p.detour, Math.round((p.arrival - 1e12) / 1000)]), [[1, 300, 3800], [1, 300, 3800]]); // the one without a way is gone
});

test('without the planner the detour is a guess and says so', async () => {
  globalThis.fetch = async () => json({}, 503);
  const { places, rough } = await addDetours(trip(), [points[0], points[10]], [at(60.5, { distance: 1400 })]);
  assert.deepEqual([rough, places[0].part, Math.round(places[0].detour)], [true, 0, 260]);
});

test('the second server, then what is already loaded; closed for good is left out', async () => {
  const fuel = (id, more) => ({ type: 'node', id, lat: 60.5, lon: 24.901, tags: { amenity: 'fuel', ...more } });
  globalThis.fetch = async (url) => (/postpass/.test(url) ? json({}, 503) : json({ elements: [fuel(1), fuel(2, { access: 'private' }), fuel(3, { motorcar: 'no' })] }));
  assert.deepEqual((await findStops(points, 'fuel', 'car')).places.map((p) => p.id), ['service/node/1']);
  globalThis.fetch = async () => json({}, 503);
  const found = await findStops(points, 'fuel', 'car', undefined, [at(60.5, { id: 'here' }), at(60.5, { category: 'food' })]);
  assert.deepEqual([found.partial, found.places.map((p) => p.id)], [true, ['here']]);
  await assert.rejects(findStops(points, 'fuel', 'car'), /not working right now/);
});

test('several kinds in one question, each with its own nearest places', () => {
  const sql = stopsSql(points, ['water', 'food'], 1500);
  assert.match(sql, /PARTITION BY kind/);
  assert.match(sql, /THEN 'water'/);
  assert.match(sql, /THEN 'food'/);
  const query = stopsQuery(points, ['water', 'food'], 1500);
  assert.match(query, /drinking_water/);
  assert.match(query, /restaurant/);
  assert.match(query, /out center tags 3000/);
});

test('what was kept for a route is found when no server answers, also after a small change of the route', async (t) => {
  const files = new Map();
  const memory = new Map();
  globalThis.caches = { open: async () => ({ put: async (url, file) => files.set(url, file), match: async (url) => files.get(url)?.clone(), keys: async () => [], delete: async () => true }) };
  globalThis.localStorage = { getItem: (key) => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value), removeItem: (key) => memory.delete(key) };
  t.after(() => { delete globalThis.caches; delete globalThis.localStorage; });
  const walk = Array.from({ length: 6 }, (_, i) => ({ lat: 60 + i / 200, lon: 24.9 }));
  const water = { id: 'node/1', category: 'water', name: 'Spring', lat: 60.01, lon: 24.901 };
  const ways = [{ p: '', t: '' }];
  assert.deepEqual(await saveTrail(walk, async () => ways, async () => [water]), { ways: true, stops: true });
  globalThis.fetch = async () => { throw new TypeError('offline'); };

  const found = await findStops(walk, 'water', 'foot');
  assert.equal(found.places.length, 1);
  assert.ok(found.saved && !found.partial);
  // Kept for this route, so "none" is an answer here too.
  assert.deepEqual((await findStops(walk, 'toilet', 'foot')).places, []);

  const down = async () => { throw new TypeError('offline'); };
  const aside = [...walk.slice(0, 3), water, ...walk.slice(2)];
  assert.deepEqual(await saveTrail(aside, down, down), { ways: true, stops: true });
  const elsewhere = walk.map(({ lat, lon }) => ({ lat, lon: lon + 0.1 }));
  await assert.rejects(saveTrail(elsewhere, down, down));
  await assert.rejects(findStops(elsewhere, 'water', 'foot'));
});
