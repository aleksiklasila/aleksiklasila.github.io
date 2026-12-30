import assert from 'node:assert/strict';
import test from 'node:test';
import { airStep, normalizeAir, normalizeAirStations, normalizeSea, normalizeSeaForecast, seaAhead } from '../js/air.js';
import { hasEvents, normalizeEvents, normalizeStreet, normalizeWikidata } from '../js/media.js';
import { fromPostpass, normalizePlaces, placesSql } from '../js/sources.js';

const now = Date.parse('2026-12-28T15:10:00Z');
const center = { lat: 60.29, lon: 24.56 };
const point = (lon, lat) => ({ type: 'Point', coordinates: [lon, lat] });
const coverage = (fields, positions, values, stations) => `${stations.map(([id, name, lat, lon]) => `<gml:Point gml:id="point-${id}" srsName="x"><gml:name>${name}</gml:name><gml:pos>${lat} ${lon} </gml:pos></gml:Point>`).join('')}
<gmlcov:positions>${positions.map((p) => p.join(' ')).join('\n')}</gmlcov:positions><gml:doubleOrNilReasonTupleList>${values.map((v) => v.join(' ')).join('\n')}</gml:doubleOrNilReasonTupleList>${fields.map((f) => `<swe:field name="${f}">`).join('')}`;

test('Postpass answers read like Overpass ones, inside the circle only', () => {
  const place = (id, lon, lat, tags) => ({ geometry: point(lon, lat), properties: { osm_type: 'N', osm_id: id, tags } });
  const data = { features: [
    place(1, 24.56, 60.3, { leisure: 'firepit', name: 'Tuli' }), place(2, 24.65, 60.334, { leisure: 'firepit' }),
    place(3, 24.65, 60.34, { aeroway: 'helipad' }), { ...place(4, 24.56, 60.3, { natural: 'peak' }), geometry: null },
  ] };
  const { places, airfields } = normalizePlaces(fromPostpass(data, center, 5000));
  assert.deepEqual(places.map((p) => [p.id, p.name, p.category]), [['node/1', 'Tuli', 'fire']]);
  assert.deepEqual(airfields.map((a) => a.id), ['node/3']);
});

test('the SQL asks for the same kinds of places, with airfields farther out', () => {
  const sql = placesSql(center, 5000);
  assert.match(sql, /tags->>'amenity'='shelter' AND tags->>'shelter_type'='lean_to'/);
  assert.equal(sql.split(' UNION ALL ').length, 2);
  assert.match(sql, /NOT \(COALESCE\(tags->>'amenity',''\)='parking'/, 'without COALESCE, a private fire pit would go too');
  assert.match(sql, /PARTITION BY kind ORDER BY away/, 'the nearest of each kind, not any');
  const boxes = [...sql.matchAll(/ST_MakeEnvelope\(([\d.]+)/g)].map((m) => Number(m[1]));
  assert.ok(boxes.length === 2 && boxes[0] < boxes[1]);
});

test('air quality: now, the worst hour ahead, pollen in the air', () => {
  const air = normalizeAir({
    utc_offset_seconds: 7200, current: { european_aqi: 18, pm2_5: 1.7, pm10: null, birch_pollen: 12, grass_pollen: 0 },
    hourly: { time: ['2026-12-28T09:00', '2026-12-28T17:00', '2026-12-28T20:00', '2026-12-30T00:00'], european_aqi: [90, 18, 45, 99] },
  }, now);
  assert.deepEqual([air.index, air.pm25, air.pm10, air.worst.time, air.worst.index], [18, 1.7, null, '2026-12-28T20:00', 45]);
  assert.deepEqual(air.pollen, [{ name: 'birch', amount: 12 }]);
  assert.deepEqual([20, 21, 250].map((i) => airStep(i).label), ['Good', 'Fair', 'Extremely poor']);
  assert.throws(() => normalizeAir({ current: {}, hourly: { time: [] } }), /no air quality model/);
});

test('stations keep the newest reading of each quantity', () => {
  const air = normalizeAirStations(coverage(['AQINDEX_PT1H_avg', 'PM25_PT1H_avg'], [[60.18739, 24.9506, 100], [60.18739, 24.9506, 200], [61, 25, 200]], [['2.0', '1.7'], ['1.0', 'NaN'], ['NaN', '3']], [[1, 'Kallio', 60.18739, 24.9506]]));
  assert.deepEqual(air.map((s) => [s.name, s.index, s.pm25, s.time]), [['Kallio', 1, 1.7, 200000]]);
  const [gauge] = normalizeSea(coverage(['WATLEV', 'TW_PT1H_AVG', 'WLEVN2K_PT1S_INSTANT'], [[60.15, 24.95, 100]], [['325.0', '-0.1', '396']], [[2, 'Kaivopuisto', 60.15, 24.95]]), 'Tide gauge');
  assert.deepEqual([gauge.name, gauge.level, gauge.water], ['Kaivopuisto', 33, -0.1]);
});

test('events: no past, cancelled, repeated or placeless ones', () => {
  const event = (more) => ({ id: 'a', name: { fi: 'Kisa', en: '' }, start_time: '2026-12-28T16:00:00Z', end_time: '2026-12-28T18:00:00Z', event_status: 'EventScheduled', location: { id: 'p', name: { fi: 'Puisto' }, position: point(24.9, 60.2) }, offers: [{ is_free: true }], info_url: { fi: 'javascript:alert(1)' }, ...more });
  const found = normalizeEvents({ data: [event(), event(), event({ name: { en: 'Old' }, end_time: '2026-12-28T12:00:00Z' }), event({ name: { en: 'Off' }, event_status: 'EventCancelled' }), event({ name: { en: 'Online' }, location: { position: null } })] }, now);
  assert.deepEqual(found.map((e) => [e.name, e.place, e.free, e.url]), [['Kisa', 'Puisto', true, null]]);
  assert.ok(hasEvents({ lat: 60.17, lon: 24.94 }) && !hasEvents({ lat: 61.5, lon: 23.8 }));
});

test('street photos are spread out, newest first; Wikidata rows become articles', () => {
  const photo = (id, lon, day) => ({ id, geometry: point(lon, 60.2), properties: { datetime: `${day}T10:00:00Z`, license: 'CC-BY-SA-4.0' }, providers: [{ name: 'A' }], assets: { thumb: { href: `https://x.example/${id}.jpg` } } });
  const spots = normalizeStreet([{ features: [photo('old', 24.9, '2025-01-01'), photo('new', 24.9001, '2026-01-01')] }, { features: [photo('far', 24.95, '2024-01-01')] }]);
  assert.deepEqual(spots.map((s) => [s.id, s.credit]), [['new', 'A, CC-BY-SA-4.0'], ['far', 'A, CC-BY-SA-4.0']]);
  const value = (v) => ({ value: v });
  const row = { item: value('http://www.wikidata.org/entity/Q1'), itemLabel: value('Järvi'), loc: value('Point(24.5599 60.2886)'), fi: value('https://fi.wikipedia.org/wiki/J') };
  assert.deepEqual(normalizeWikidata({ results: { bindings: [row, row] } }).map((a) => [a.name, a.lat, a.lon, a.language]), [['Järvi', 60.2886, 24.5599, 'fi']]);
});

test('a kind there is more of than was asked for is named', () => {
  const node = (id, tags) => ({ type: 'node', id, lat: 60, lon: 24, tags });
  const data = normalizePlaces({ elements: [...Array.from({ length: 150 }, (_, i) => node(i, { amenity: 'toilets' })), node(999, { amenity: 'bbq' })] });
  assert.deepEqual([data.capped, data.truncated], [['toilet'], true]);
  assert.deepEqual(normalizePlaces({ elements: [node(1, { amenity: 'bbq' })] }).capped, []);
});

test('the sea forecast: what it is like now and the highest waves of each day; nothing far from the sea', () => {
  const step = (time, waves, water) => ({ time, data: { instant: { details: { sea_surface_wave_height: waves, sea_surface_wave_from_direction: 218, sea_water_temperature: water } } } });
  const answer = (timeseries) => ({ geometry: point(24.95, 60.09), properties: { timeseries } });
  const forecast = normalizeSeaForecast(answer([step('2026-12-30T04:00:00Z', 3, 5), step('2026-12-30T10:00:00Z', 1.1, 4.8), step('2026-12-30T20:00:00Z', 1.6, 4.8), step('2026-12-31T06:00:00Z', 0.4, 4.7), step('2026-12-31T07:00:00Z')]));
  assert.deepEqual([forecast.lat, forecast.lon, forecast.hours.length], [60.09, 24.95, 4]);
  const dateOf = (t) => new Date(t).toISOString().slice(0, 10);
  const said = seaAhead(forecast, dateOf, Date.parse('2026-12-30T10:20:00Z'));
  assert.deepEqual([said.now.waves, said.now.water, said.now.from], [1.1, 4.8, 218]);
  assert.deepEqual(said.days, [{ date: '2026-12-30', waves: 1.6 }, { date: '2026-12-31', waves: 0.4 }]);
  assert.equal(seaAhead(forecast, dateOf, Date.parse('2027-01-02T00:00:00Z')), null);
  assert.equal(normalizeSeaForecast(answer([])), null);
  assert.equal(seaAhead(null, dateOf), null);
});
