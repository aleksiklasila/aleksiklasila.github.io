import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLineIndex, lineOf, nearestName, packBox, packQueries } from '../js/packs.js';
import { createPathfinder } from '../js/paths.js';
import { placeNames, styleOf, tileBox } from '../js/saved-map.js';
import { terrainUrls } from '../js/terrain.js';
import { boxAround } from '../js/util.js';

test('saved lines: only those near the box, unpacked with their tags', () => {
  // encodeRoute-style text for (60.30, 24.50)-(60.31, 24.50) and a line far away.
  const encode = (points) => { let out = ''; let last = [0, 0]; for (const p of points) { const next = p.map((v) => Math.round(v * 1e5)); next.forEach((v, i) => { const d = v - last[i]; let bits = d < 0 ? ~(d << 1) : d << 1; for (; bits >= 0x20; bits >>>= 5) out += String.fromCharCode((0x20 | (bits & 0x1f)) + 63); out += String.fromCharCode(bits + 63); }); last = next; } return out; };
  const find = createLineIndex([{ p: encode([[60.3, 24.5], [60.31, 24.5]]), k: 'stream' }, { p: encode([[60.5, 24.9], [60.51, 24.9]]), k: 'rail' }, { p: null, k: 'rail' }], 1e5, ({ k }) => ({ kind: k }));
  const box = { west: 24.49, east: 24.51, south: 60.304, north: 60.306 };
  assert.deepEqual(find(box).map(({ tags, line }) => [tags.kind, line.length, line[1].lat]), [['stream', 2, 60.31]]);
  assert.deepEqual(find(box, ({ kind }) => kind === 'rail'), []);
});

test('what an area needs: heights at every level, one question per kind of thing', () => {
  const box = boxAround({ lat: 60.31, lon: 24.53 }, 10000);
  const urls = terrainUrls(box);
  assert.ok(urls.length > 25 && urls.length < 70, String(urls.length));
  assert.equal(new Set(urls).size, urls.length);
  assert.deepEqual(Object.keys(packQueries(box)), ['ways', 'lines', 'water', 'cover', 'buildings', 'sea', 'names']);
});

test('the drawn map', () => {
  assert.equal(styleOf('trunk_link').from, 5);
  assert.equal(styleOf('proposed'), undefined);
  const { west, east, south, north } = tileBox({ x: 0, y: 0, z: 1 });
  assert.deepEqual([west, east, Math.round(south)], [-180, 0, 0]);
  assert.ok(north > 85);
});

test('names that would touch: the more important one stays', () => {
  const at = (name, kind, lon) => ({ name, kind, lat: 60, lon });
  const box = { west: 24.9, east: 25, south: 60, north: 60.02 };
  const shown = placeNames({ names: [at('Pikkukylä', 'hamlet', 24.5), at('Kaupunki', 'town', 24.501), at('Kaukana', 'hamlet', 24.7)], water: [{ name: 'Iso järvi', box }, { name: 'Lampi', box: { ...box, west: 24.7, east: 24.7001 } }] }, 13);
  assert.deepEqual(shown.map(({ name }) => name), ['Kaupunki', 'Kaukana', 'Iso järvi']);
});

test('a saved area is named after a town nearby rather than a part of it', () => {
  const at = (n, k, lat) => ({ n, k, lat: String(lat), lon: '23' });
  assert.equal(nearestName([at('Keskusta', 'suburb', 59.835), at('Hanko', 'town', 59.83), at('Ranta', 'locality', 59.84)], { lat: 59.84, lon: 23 }), 'Hanko');
  assert.equal(nearestName([], { lat: 59.84, lon: 23 }), undefined);
});

test('along a route: a narrow box, and every question only asks for what is near', () => {
  const points = Array.from({ length: 900 }, (_, i) => ({ lat: 60.2 + i * 0.0001, lon: 24.5 + Math.sin(i / 40) * 0.01 }));
  const line = lineOf(points);
  assert.ok(line.length <= 150);
  const box = packBox({ line, reach: 1000, lat: 60.245, lon: 24.5 });
  assert.ok(box.south < 60.192 && box.north > 60.298 && box.west < 24.475 && box.west > 24.46, JSON.stringify(box));
  for (const [key, sql] of Object.entries(packQueries(box, line))) assert.equal(sql.includes('LINESTRING'), key !== 'sea', key);
  assert.ok(!packQueries(box).ways.includes('LINESTRING'));
});

test('saved paths with gaps are used once, and long steps only where paths are saved', async () => {
  const at = (north, east) => ({ lat: 60 + north / 111320, lon: 24 + east / 55660 });
  let asked = 0;
  const way = { tags: { highway: 'path' }, line: [at(0, 0), at(12000, 0)] };
  const find = (partial, saved) => createPathfinder(async () => { asked++; return Object.assign([way], { partial }); }, async () => saved);
  const partial = find(true, false);
  await partial(at(0, 10), at(500, 10), 'foot');
  await partial(at(0, 10), at(500, 10), 'foot');
  assert.equal(asked, 2);
  const whole = find(false, false);
  await whole(at(0, 10), at(500, 10), 'foot');
  await whole(at(0, 10), at(500, 10), 'foot');
  assert.equal(asked, 3);
  await assert.rejects(whole(at(0, 0), at(11000, 0), 'foot'), /over 8 km/);
  assert.ok((await find(false, true)(at(0, 0), at(11000, 0), 'foot')).length >= 2);
  await assert.rejects(partial(at(0, 2000), at(500, 2000), 'foot'), /no saved path/);
});
