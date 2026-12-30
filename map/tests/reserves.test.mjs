import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calmName, easternBorder, flightChecks, nearestSpot, normalizeAreas, normalizeMapped, reserveType, reservesSql } from '../js/reserves.js';

const HERE = { lat: 60.3, lon: 24.5 };
const square = (lat, lon, size = 0.01) => ({ type: 'MultiPolygon', coordinates: [[[[lon, lat], [lon + size, lat], [lon + size, lat + size], [lon, lat + size], [lon, lat]]]] });
const area = (geometry, more = {}) => ({ geometry, properties: { nimi: 'Metsä', tyyppilyhenne: 'YSA', olotila: 'Voimassa', ...more } });
const none = { features: [] };

test('the register’s codes in English', () => {
  assert.deepEqual([reserveType('KPU'), reserveType('ERA'), reserveType('EMA'), reserveType('', 'PS.ProtectedSitesEramaaAlue.3'), reserveType('ESA')],
    ['national park', 'site of a protected species', 'wilderness area', 'wilderness area', 'nature reserve']);
});

test('reserves around a point, each once, with the nearest spot of its edge', () => {
  const areas = normalizeAreas([
    { features: [area(square(60.295, 24.495), { nimi: 'Nuuksion  kansallispuisto', tyyppilyhenne: 'KPU' })] },
    { features: [area(square(60.32, 24.5)), area(square(60.33, 24.5)), area(square(60.31, 24.5), { olotila: 'Lakkautettu', nimi: 'Vanha' }), area(square(61, 24.5), { nimi: 'Kaukana' }), { geometry: null, properties: {} }] },
    none, { features: [{ geometry: square(60.295, 24.495), properties: { nimisuomi: 'Nuuksio' } }] },
  ], HERE, 5000);
  assert.deepEqual(areas.map(({ name, type, birds }) => [name, type, birds]), [['Nuuksion kansallispuisto', 'national park', false], ['Nuuksio', 'bird protection area', true], ['Metsä', 'private nature reserve', false]]);
  assert.deepEqual([areas[0].distance, areas[0].lat], [0, 60.3]);
  assert.ok(Math.abs(areas[2].distance - 2224) < 20 && Math.abs(areas[2].lat - 60.32) < 1e-6);
  assert.throws(() => normalizeAreas([{}], HERE, 5000));
  assert.ok(nearestSpot(HERE, { type: 'Polygon', coordinates: square(60.4, 24.5).coordinates[0] }).distance > 11000);
});

test('the eastern border matters only near it', () => {
  assert.equal(easternBorder(HERE), null);
  assert.equal(easternBorder({ lat: 61.06, lon: 28.19 }), 20000); // Lappeenranta
  assert.equal(easternBorder({ lat: 61.17, lon: 28.76 }), 5000); // Imatra
  assert.equal(easternBorder({ lat: 65.96, lon: 29.18 }), 35000); // Kuusamo
  assert.equal(easternBorder({ lat: 62.6, lon: 29.76 }), null); // Joensuu
});

test('what to look into before flying', () => {
  const lines = flightChecks({ center: HERE, zones: [{ name: 'EFR1', restriction: 'prohibited', distance: 0 }, { name: 'Far', restriction: 'x', distance: 10 }], military: [{ name: 'Range', geometry: square(60.295, 24.495) }, { name: 'Other', geometry: square(61, 24) }],
    airfields: [{ name: 'Far field', lat: 60.5, lon: 24.5 }, { kind: 'Helipad', lat: 60.31, lon: 24.5 }], reserves: [{ name: 'Nuuksio', type: 'national park', distance: 0 }, { name: 'B', type: 'x', distance: 5 }] });
  assert.deepEqual(lines, ['Drone zone EFR1: prohibited', 'Inside a military area: Range', 'A helipad is only 1.1 km away', 'Inside a national park: Nuuksio']);
  assert.deepEqual(flightChecks({ center: HERE }), []);
  // Those without a name count too, but one with a name is what gets said.
  assert.deepEqual(flightChecks({ center: HERE, airfields: [{ kind: 'Helipad', lat: 60.31, lon: 24.5 }, { kind: 'Helipad', name: 'Hospital', lat: 60.32, lon: 24.5 }] }), ['Hospital is only 2.2 km away (2 airfields and helipads within 5 km)']);
});

test('no two sources of the app have the same name', async () => {
  const { readFile } = await import('node:fs/promises');
  const app = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
  const names = ['NATIONAL = \\{ (.*?) \\};', 'LOCAL = \\{\\n([\\s\\S]*?)\\n\\};', 'ON_DEMAND = \\{\\n([\\s\\S]*?)\\n\\};'].flatMap((block, i) => [...new RegExp(`const ${block}`).exec(app)[1].matchAll(i ? /^ {2}(\w+)(?::|\()/gm : /(\w+): /g)].map(([, name]) => name));
  assert.ok(names.length > 35, `only ${names.length} found`);
  assert.deepEqual(names.filter((name, i) => names.indexOf(name) !== i), []);
});

test('reserves from OpenStreetMap, for when the register does not answer', () => {
  const row = (name, lat, more) => ({ name, boundary: 'protected_area', class: null, shape: JSON.stringify(square(lat, 24.5)), ...more });
  const areas = normalizeMapped([row('Korpi', 60.33), row('Korpi', 60.32), row('Puisto', 60.295, { boundary: 'national_park' }), row('Aarni', 60.31, { class: '1a' }), row('Kaukana', 61), row(null, 60.34), { name: 'Tyhjä', shape: '{"type":"MultiPolygon","coordinates":[]}' }], HERE, 5000);
  assert.deepEqual(areas.map(({ name, type }) => [name, type]), [['Puisto', 'national park'], ['Aarni', 'strict nature reserve'], ['Korpi', 'nature reserve'], ['Unnamed', 'nature reserve']]);
  assert.deepEqual([areas[0].distance, Math.round(areas[2].distance / 100)], [0, 22], 'the nearest of several pieces');
  assert.match(reservesSql(HERE, 5000), /MakeEnvelope\(24\.4045,60\.2527,24\.5955,60\.3473,4326\)/);
});

test('names in capitals are calmed down, others are left alone', () => {
  assert.deepEqual(['HARAKAN SAAREN LUONNONSUO', 'PUOLIMATKANSAAREN JA PORM', 'ÄIJÄNPELTO', 'Nuuksion kansallispuisto', 'EFR1'].map(calmName), ['Harakan Saaren luonnonsuo', 'Puolimatkansaaren ja Porm', 'Äijänpelto', 'Nuuksion kansallispuisto', 'EFR1']);
});
