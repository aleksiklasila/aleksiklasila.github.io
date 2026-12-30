import assert from 'node:assert/strict';
import { test } from 'node:test';
import { summarizeDays, summarizeHours } from '../js/conditions.js';
import { EMERGENCY_NUMBERS } from '../js/config.js';
import { degreesMinutes, findHazards, helpMessage, normalizeLightning, normalizeQuakes, normalizeRadiation, nearestHelp, normalizeRescue, officialPages, rescueQuery, rescueSql } from '../js/safety.js';

const center = { lat: 60.29, lon: 24.56 };

test('coordinates for the emergency centre', () => {
  assert.equal(degreesMinutes({ lat: 60.2941, lon: 24.5567 }), 'N 60° 17.65′, E 24° 33.40′');
  // Minutes never read 60, and single digits keep their zero.
  assert.equal(degreesMinutes({ lat: 59.99999, lon: -0.05 }), 'N 60° 00.00′, W 0° 03.00′');
  const message = helpMessage({ lat: 60.2941, lon: 24.5567, accuracy: 12, time: 0 }, () => '19:05');
  assert.match(message, /60\.29410, 24\.55670 \(within 12 m\), 19:05\. Map: https:\/\/www\.openstreetmap\.org\/\?mlat=60\.29410&mlon=24\.55670#map=16\/60\.29410\/24\.55670$/);
  assert.match(helpMessage({ lat: 60.2941, lon: 24.5567, time: 0 }, () => '19:05', 'Torikatu 12, Oulu'), /19:05\. Address: Torikatu 12, Oulu\. Map:/);
});

test('each number dials what it shows', () => {
  for (const { number, call } of EMERGENCY_NUMBERS) assert.equal(call.replace('+358', '0'), number.replaceAll(' ', ''));
});

test('rescue points from either server', () => {
  const points = normalizeRescue([
    { type: 'N', id: 1, lat: '60.1', lon: '24.1', tags: { emergency: 'defibrillator', 'defibrillator:location': 'Lobby', access: 'private' } },
    { type: 'way', id: 2, center: { lat: 60.2, lon: 24.2 }, tags: { amenity: 'hospital', emergency: 'yes', name: 'Big', website: 'javascript:alert(1)' } },
    { type: 'node', id: 3, lat: 60, lon: 24, tags: { amenity: 'hospital', emergency: 'no', name: 'Skin' } },
    { type: 'N', id: 1, lat: 60.1, lon: 24.1, tags: { emergency: 'defibrillator' } },
    { type: 'N', id: 4, lat: 60.1, lon: 24.1, tags: { emergency: 'fire_hydrant' } },
    { type: 'N', id: 5, tags: { emergency: 'phone' } },
  ]);
  assert.deepEqual(points.map((p) => [p.id, p.kind, p.what]), [['node/1', 'aed', 'Defibrillator'], ['way/2', 'urgent', 'Hospital'], ['node/3', 'health', 'Hospital']]);
  assert.equal(points[0].about, 'Lobby, not open to everybody');
  assert.deepEqual(points.map((p) => Boolean(p.closed)), [true, false, false]);
  assert.ok(!points[1].website);
  assert.match(rescueSql(center, 1000), /ST_MakeEnvelope\(24\./);
  assert.match(rescueQuery(center, 1000), /around:1000,60\.29000,24\.56000/);
  assert.match(rescueSql(center, 1000), /PARTITION BY kind ORDER BY away/, 'the nearest of each kind, not any');
  const far = rescueQuery(center, 9000);
  assert.ok(far.indexOf('around:2000') > 0 && far.indexOf('around:2000') < far.indexOf('around:9000'), 'Overpass is asked for what is near first');
});

const coverage = (fields, positions, values) => `${fields.map((f) => `<swe:field name="${f}"/>`).join('')}<gml:Point gml:id="point-7" x="1"><gml:name>Espoo</gml:name><gml:pos>60.29 24.56 </gml:pos></gml:Point><gmlcov:positions>${positions}</gmlcov:positions><gml:doubleOrNilReasonTupleList>${values}</gml:doubleOrNilReasonTupleList>`;
test('lightning and radiation from their XML', () => {
  const strokes = normalizeLightning(coverage(['multiplicity', 'peak_current', 'cloud_indicator', 'ellipse_major'], '60.1 24.1 100\n60.2 24.2 200\n', '1 -5 0 2.4\n1 10 1 0.3\n'));
  assert.deepEqual(strokes, [{ lat: 60.2, lon: 24.2, time: 200000, cloud: true }, { lat: 60.1, lon: 24.1, time: 100000, cloud: false }]);
  assert.deepEqual(normalizeLightning('<wfs:FeatureCollection numberMatched="0"/>'), []);
  const [station, ...rest] = normalizeRadiation(coverage(['DR_PT10M_avg', 'DRS1_PT10M_avg'], '60.29000 24.56000 100\n60.5 24.5 100\n', '0.113 0.010\nNaN NaN\n'));
  assert.equal(rest.length, 0);
  assert.deepEqual([station.name, station.dose, station.time], ['Espoo', 0.113, 100000]);
});

test('hazards: only what crosses a limit, within the next day', () => {
  const now = Date.parse('2026-07-01T12:00:00Z');
  const hour = (h, values) => ({ t: now + h * 3600000, temp: 18, gust: 6, rain: 0, visibility: null, ...values });
  assert.deepEqual(findHazards({ hours: [hour(0), hour(30, { gust: 30 })], center }, now), []);
  assert.deepEqual(findHazards({ center }, now), []);
  const [quake] = normalizeQuakes({ features: [{ id: 'a', geometry: { coordinates: [24.6, 60.3, 5] }, properties: { mag: 2.1, place: 'Espoo', time: now - 1000, url: 'https://x.test/' } }, { id: 'b', geometry: null, properties: {} }] }, center);
  const found = findHazards({ hours: [hour(1, { gust: 21.4, visibility: 210 })], strokes: [{ ...center, time: now }, { lat: 62, lon: 24, time: now }], radiation: [{ ...center, dose: 0.41, name: 'Espoo', time: now - 600000 }], quakes: [quake], center }, now);
  assert.deepEqual(found.map((f) => f.kind), ['wind', 'weather', 'lightning', 'radiation', 'quake']);
  assert.match(found[0].title, /21 m\/s/);
  assert.equal(found[0].until - found[0].from, 3600000);
  assert.match(found[2].text, /^1 stroke /);
  assert.deepEqual(findHazards({ radiation: [{ ...center, dose: 0.9, name: 'Espoo', time: now - 5 * 86400000 }], center }, now), [], 'an old reading says nothing about now');
});

test('the nearest help comes first, and one that everybody can reach right after it', () => {
  const [a, b, c, d] = [{ id: 'a', closed: true }, { id: 'b', closed: true }, { id: 'c' }, { id: 'd' }];
  const order = (points) => { const { list, first } = nearestHelp(points); return [list.map((p) => p.id).join(''), first]; };
  assert.deepEqual(order([a, b, c, d]), ['acbd', 2]);
  assert.deepEqual(order([c, a, d]), ['cad', 1]);
  assert.deepEqual(order([a, b]), ['ab', 1]);
  assert.deepEqual(order([]), ['', 1]);
});

test('a day and the next 24 hours are summed up the same way', () => {
  const hours = Array.from({ length: 30 }, (_, i) => ({ time: `2026-12-${28 + Math.floor((i + 20) / 24)}T${String((i + 20) % 24).padStart(2, '0')}:00`, temp: i, wind: 2, rain: 0.1 }));
  const day = summarizeHours(hours.slice(0, 24), {});
  assert.deepEqual([day.min, day.max, Number(day.rain.toFixed(1)), day.wind], [0, 23, 2.4, 2]);
  assert.deepEqual(summarizeDays(hours, {}).map(({ date, hours: list, min }) => [date, list.length, min]), [['2026-12-28', 4, 0], ['2026-12-29', 24, 4], ['2026-12-30', 2, 28]]);
});

test('a psychiatric clinic is no emergency department for somebody who is hurt', () => {
  const kind = (tags) => normalizeRescue([{ type: 'way', id: 9, lat: 65, lon: 25.5, tags: { amenity: 'hospital', emergency: 'yes', ...tags } }])[0]?.kind;
  assert.notEqual(kind({ name: 'OYS Psychiatry' }), 'urgent');
  assert.notEqual(kind({ name: 'Psykiatrian päivystys' }), 'urgent');
  assert.notEqual(kind({ 'healthcare:speciality': 'psychiatry' }), 'urgent');
  assert.equal(kind({ name: 'OYS', 'healthcare:speciality': 'emergency;psychiatry' }), 'urgent');
});

test('offices of the police where nobody helps a passer-by are left out', () => {
  const kinds = (tags) => normalizeRescue([{ type: 'N', id: 7, lat: 65, lon: 25.5, tags }]).map((p) => p.kind);
  assert.deepEqual(kinds({ amenity: 'police', name: 'Suojelupoliisi', 'name:en': 'Finnish Security Intelligence Service' }), []);
  assert.deepEqual(kinds({ amenity: 'police', name: 'Keskusrikospoliisi, Oulun yksikkö' }), []);
  assert.deepEqual(kinds({ amenity: 'fire_station', name: 'Stora Enso Oulun tehdaspalokunta' }), []);
  assert.deepEqual(kinds({ amenity: 'police', name: 'Oulun pääpoliisiasema' }), ['station']);
  assert.deepEqual(kinds({ amenity: 'fire_station' }), ['station']);
});

test('what could not be read has a page to look at, each only once and only where it knows something', () => {
  const [oulu, paris] = [{ lat: 65.01, lon: 25.47 }, { lat: 48.85, lon: 2.35 }];
  const pages = (keys, center) => officialPages(keys, center).map(([what]) => what);
  assert.deepEqual(pages(['warnings', 'spot', 'lightning', 'radiation', 'kp'], oulu), ['the official warnings', 'lightning on the rain map', 'radiation today']);
  assert.deepEqual(pages(['away', 'warnings', 'radiation'], paris), ['warnings in Europe']);
  assert.deepEqual(pages([], oulu), []);
  assert.ok(officialPages(['warnings', 'lightning', 'radiation', 'away'], oulu).every(([, url]) => url.startsWith('https://')));
});
