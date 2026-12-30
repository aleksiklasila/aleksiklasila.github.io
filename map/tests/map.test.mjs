// Run with: node --test map/tests/*.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { when } from '../js/alerts.js';
import { addKp, assessHour, whyNot, groundNote, windChill, bestWindow, goodFor, kpNeeded, summarizeDays, needsLamp, summarizeHours, windowText } from '../js/conditions.js';
import { ACTIVITIES } from '../js/config.js';
import { normalizeCameras, normalizeFmiForecast, normalizeFmiTemperatures, normalizeForecast, normalizeImagery, normalizeKp, normalizeObservations, normalizePlaces, normalizeStations, normalizeTraffic, placesQuery } from '../js/sources.js';
import { alongRoute, climb, decodeRoute, encodeRoute, formatHours, routeCircle, routeLength, sampleRoute, toGpx, travelHours } from '../js/route.js';
import { radarTimes } from '../js/radar.js';
import { sunTimes } from '../js/sun.js';
import { distance, parseCoordinates, within, formatTime, formatComing, formatMoment } from '../js/util.js';
import { distanceToOutline, insideZone, parseZones, zonesInArea } from '../js/zones.js';

const point = (lon, lat) => ({ type: 'Point', coordinates: [lon, lat, 0] });

test('distance and area filter', () => {
  const helsinki = { lat: 60.1699, lon: 24.9384 };
  const tampere = { lat: 61.4978, lon: 23.761 };
  assert.ok(Math.abs(distance(helsinki, tampere) - 160500) < 1500);
  assert.equal(within([tampere], helsinki, 100000).length, 0);
  assert.equal(within([tampere, helsinki], helsinki, 200000)[0].distance, 0);
});

test('coordinates are parsed, place names are not', () => {
  assert.deepEqual(parseCoordinates('60.17, 24.94'), { lat: 60.17, lon: 24.94 });
  assert.deepEqual(parseCoordinates('-33.9 18.4'), { lat: -33.9, lon: 18.4 });
  assert.equal(parseCoordinates('Nuuksio'), null);
  assert.equal(parseCoordinates('95, 10'), null);
  assert.equal(parseCoordinates('6017'), null);
});

test('cameras: views and stations out of use are dropped', () => {
  const cameras = normalizeCameras({ features: [
    { geometry: point(24, 60), properties: { id: 'C1', name: 'kt51_Inkoo', collectionStatus: 'GATHERING', presets: [{ id: 'C101', inCollection: true }, { id: 'C102', inCollection: false }] } },
    { geometry: point(25, 60), properties: { id: 'C2', name: 'x', collectionStatus: 'REMOVED_TEMPORARILY', presets: [{ id: 'C201', inCollection: true }] } },
  ] });
  assert.deepEqual(cameras, [{ lat: 60, lon: 24, id: 'C1', name: 'Road 51, Inkoo', presets: ['C101'] }]);
});

test('stations: old readings are dropped, zero is kept', () => {
  const now = Date.parse('2026-01-01T12:00:00Z');
  const list = { features: [{ geometry: point(24, 60), properties: { id: 1, name: 'a_b' } }, { geometry: point(25, 60), properties: { id: 2, name: 'c' } }] };
  const data = { stations: [
    { id: 1, sensorValues: [{ name: 'ILMA', value: 0, measuredTime: '2026-01-01T11:50:00Z' }, { name: 'TIE_1', value: -3, measuredTime: '2025-06-01T00:00:00Z' }] },
    { id: 2, sensorValues: [{ name: 'ILMA', value: 5, measuredTime: '2025-06-01T00:00:00Z' }] },
  ] };
  assert.deepEqual(normalizeStations(list, data, now), [{ lat: 60, lon: 24, id: '1', name: 'a b', air: 0, time: '2026-01-01T11:50:00Z' }]);
});

test('traffic notices use the first point of any geometry', () => {
  const properties = { situationId: 'G1', situationType: 'ROAD_WORK', announcements: [{ title: 'Works', location: { description: 'Road 1' }, timeAndDuration: {} }] };
  const notices = normalizeTraffic({ features: [{ geometry: { type: 'MultiLineString', coordinates: [[[24, 60], [25, 61]]] }, properties }, { geometry: null, properties }] });
  assert.equal(notices.length, 1);
  assert.equal(notices[0].lat, 60);
  assert.equal(notices[0].type, 'Road work');
});

const espoo = { lat: 60.2941, lon: 24.5567 };

test('forecast starts at the current hour and knows day from night', () => {
  const time = Array.from({ length: 48 }, (_, i) => `2026-01-0${1 + Math.floor(i / 24)}T${String(i % 24).padStart(2, '0')}:00`);
  const forecast = normalizeForecast({ utc_offset_seconds: 7200, current: { time: '2026-01-01T13:45' }, hourly: { time, temperature_2m: time.map((_, i) => i) } }, espoo);
  assert.equal(forecast.hours.length, 35);
  assert.equal(forecast.hours[0].temp, 13);
  assert.equal(forecast.hours[0].t, Date.parse('2026-01-01T11:00Z'));
  assert.equal(forecast.hours[0].wind, null);
  assert.equal(forecast.hours[0].isDay, true);
  assert.equal(forecast.hours[8].isDay, false);
});

const coverage = (fields, positions, values, extra = '') => `${extra}<gmlcov:positions>\n ${positions.join('\n ')}\n </gmlcov:positions>
<gml:doubleOrNilReasonTupleList>\n ${values.join('\n ')}\n </gml:doubleOrNilReasonTupleList>${fields.map((f) => `<swe:field name="${f}"  xlink:href="x"/>`).join('')}`;

test('FMI forecast: local time, missing values stay missing', () => {
  const xml = coverage(['Temperature', 'Precipitation1h', 'PoP', 'Visibility'], ['60.29 24.55 1798470000', '60.29 24.55 1798473600'], ['2.9 0.15 98.3 NaN', 'NaN NaN NaN NaN']);
  const { hours, offset } = normalizeFmiForecast(xml, espoo);
  assert.equal(offset, 7200000);
  assert.equal(hours.length, 1);
  assert.deepEqual([hours[0].time, hours[0].temp, hours[0].rainChance, hours[0].visibility], ['2026-12-28T17:00', 2.9, 98, null]);
  assert.throws(() => normalizeFmiForecast('<empty/>', espoo), /no forecast/);
});

test('FMI stations: newest value of each quantity, bare ground is 0 cm', () => {
  const place = '<gml:Point gml:id="point-100683" srsName="x"><gml:name>Porvoo</gml:name><gml:pos>60.30373 25.54916 </gml:pos></gml:Point>';
  const xml = coverage(['t2m', 'snow_aws'], ['60.30373 25.54916  1000', '60.30373 25.54916  1600', '61.0 25.0 1000'], ['4.5 -1.0', '4.6 NaN', 'NaN NaN'], place);
  assert.deepEqual(normalizeObservations(xml), [{ lat: 60.30373, lon: 25.54916, id: 'fmi-100683', name: 'Porvoo', fmi: true, air: 4.6, snow: 0, time: 1600000 }]);
});

test('sun: known times, polar night and midnight sun', () => {
  const minutes = (ms) => new Date(ms).getUTCHours() * 60 + new Date(ms).getUTCMinutes();
  const equator = sunTimes(Date.parse('2026-03-20T12:00Z'), { lat: 0, lon: 0 });
  assert.ok(Math.abs(minutes(equator.rise) - 364) < 4 && Math.abs(minutes(equator.set) - 1091) < 4);
  const utsjoki = { lat: 69.9, lon: 27 };
  assert.deepEqual(sunTimes(Date.parse('2026-12-28T12:00Z'), utsjoki), { always: 'down' });
  assert.deepEqual(sunTimes(Date.parse('2026-06-20T12:00Z'), utsjoki), { always: 'up' });
});

test('days are summarised with their good hours', () => {
  const hour = (time, temp) => ({ time, temp, wind: 1, gust: 2, rain: 0.1, isDay: true });
  const days = summarizeDays([hour('2026-01-01T23:00', -30), hour('2026-01-02T00:00', 1), hour('2026-01-02T01:00', 3)], ACTIVITIES.general.limits);
  assert.deepEqual(days.map((d) => [d.date, d.min, d.max, d.good]), [['2026-01-01', -30, -30, 0], ['2026-01-02', 1, 3, 2]]);
  assert.ok(Math.abs(days[1].rain - 0.2) < 1e-9);
});

test('route: length, even samples, climb, time and GPX', () => {
  const points = [{ lat: 60, lon: 24 }, { lat: 60.01, lon: 24 }, { lat: 60.04, lon: 24 }];
  const total = routeLength(points);
  assert.ok(Math.abs(total - 4448) < 5);
  const samples = sampleRoute(points, 5);
  assert.deepEqual(samples.map((s) => s.lat.toFixed(3)), ['60.000', '60.010', '60.020', '60.030', '60.040']);
  assert.deepEqual(sampleRoute([points[0], points[0]], 5), []);
  assert.deepEqual(climb([10, 12, 9, 30, 28, 10]), { up: 20, down: 20 });
  assert.equal(travelHours(8000, 600, 4), 3);
  assert.equal(formatHours(1.999), '2 h 0 min');
  const gpx = toGpx(points, 'A & <b>');
  assert.match(gpx, /<name>A &#38; &#60;b&#62;<\/name>/);
  assert.equal(gpx.match(/<trkpt /g).length, 3);
});

test('places are sorted into categories and airfields', () => {
  const { places, airfields } = normalizePlaces({ elements: [
    { type: 'node', id: 1, lat: 60, lon: 24, tags: { amenity: 'shelter', shelter_type: 'lean_to', website: 'javascript:alert(1)' } },
    { type: 'way', id: 2, center: { lat: 60, lon: 24 }, tags: { aeroway: 'aerodrome', icao: 'EFHK', name: 'Helsinki-Vantaa' } },
    { type: 'node', id: 3, lat: 60, lon: 24, tags: { amenity: 'shelter', shelter_type: 'public_transport' } },
    { type: 'node', id: 1, lat: 60, lon: 24, tags: { amenity: 'shelter', shelter_type: 'lean_to' } },
  ] });
  assert.deepEqual(places.map((p) => [p.category, p.website]), [['shelter', null]]);
  assert.deepEqual(airfields.map((a) => [a.kind, a.code]), [['Airfield', 'EFHK']]);
  assert.throws(() => normalizePlaces({ elements: [], remark: 'runtime error: Query timed out' }), /smaller radius/);
});

test('airfields are searched further out than a small area', () => {
  const query = placesQuery({ lat: 60, lon: 24 }, 2000);
  assert.match(query, /aeroway.*around:15000,60\.00000,24\.00000/);
  assert.match(query, /"tower:type"="observation"\]\(around:2000/);
});

test('imagery: drone images first, only usable tile addresses, both outline types', () => {
  const ring = [[24, 60], [25, 60], [25, 61], [24, 60]];
  const { images } = normalizeImagery({ results: [
    { _id: 'a', title: 'Plane', platform: 'aircraft', acquisition_end: '2026-01-01T00:00:00Z', geojson: { type: 'Polygon', coordinates: [ring] }, properties: { tms: 'http://t.example/{z}/{x}/{y}' } },
    { _id: 'b', title: 'Uav', platform: 'uav', acquisition_end: '2020-01-01T00:00:00Z', geojson: { type: 'MultiPolygon', coordinates: [[ring]] }, properties: { tms: 'javascript:{z}{x}{y}' } },
    { _id: 'c', title: 'No outline' },
  ] });
  assert.deepEqual(images.map((i) => [i.id, i.tiles]), [['b', null], ['a', 'https://t.example/{z}/{x}/{y}']]);
  assert.equal(distanceToOutline({ lat: 60.2, lon: 24.8 }, images[0].outline), 0);
  assert.ok(distanceToOutline({ lat: 59.9, lon: 24.5 }, images[0].outline) > 11000);
});

test('conditions: limits, near-limits and missing data', () => {
  const { limits } = ACTIVITIES.drone;
  const calm = { temp: 10, wind: 2, gust: 4, wind120: 5, rain: 0, rainChance: 0, visibility: 20000, isDay: 1 };
  assert.deepEqual(assessHour(calm, limits), { level: 0, reasons: [], causes: [] });
  assert.equal(assessHour({ ...calm, gust: 9 }, limits).level, 1);
  assert.equal(assessHour({ ...calm, gust: 12 }, limits).level, 2);
  assert.deepEqual(assessHour({ ...calm, isDay: false }, limits), { level: 2, reasons: ['dark'], causes: ['darkness'] });
  assert.deepEqual(assessHour({ ...calm, isDay: false }, ACTIVITIES.hiking.limits), { level: 1, reasons: ['dark'], causes: ['darkness'] });
  assert.deepEqual(assessHour({ ...calm, wind120: null }, limits), { level: 1, reasons: ['no wind at 120 m data'], causes: ['missing data'] });
});

test('conditions: cold with the wind, a middle step, and dry snow', () => {
  const day = { temp: -1, wind: 3, gust: 5, rain: 0, rainChance: 0, visibility: 20000, isDay: 1 };
  const [bike, walk, ski, drone] = ['cycling', 'general', 'skiing', 'drone'].map((name) => (more) => assessHour({ ...day, wind120: 5, ...more }, ACTIVITIES[name].limits));
  assert.equal(Math.round(windChill(-10, 15 / 3.6)), -17);
  assert.deepEqual([windChill(-10, 1), windChill(12, 10)], [-10, 12]);
  assert.equal(bike({}).level, 0);
  assert.deepEqual(bike({ temp: -8, wind: 4 }), { level: 1, reasons: ['feels like -14 °C'], causes: ['cold'] });
  assert.equal(bike({ temp: -16, wind: 4 }).level, 2);
  assert.deepEqual([walk({ temp: -8 }).level, walk({ temp: -14 }).level, walk({ temp: -20 }).level], [0, 1, 2]);
  assert.deepEqual(walk({ temp: -16, wind: 1 }).reasons, ['-16 °C is cold']);
  assert.deepEqual([28, 31].map((temp) => walk({ temp }).level), [1, 2]);
  assert.deepEqual(ski({ temp: 3 }), { level: 1, reasons: ['3 °C is mild'], causes: ['mild weather'] });
  assert.deepEqual(ski({ temp: -5, rain: 0.7, rainChance: 100 }), { level: 0, reasons: [], causes: [] });
  assert.deepEqual(walk({ temp: -5, rain: 0.7, rainChance: 100 }), { level: 1, reasons: ['0.7 mm/h snow'], causes: ['snow'] });
  assert.deepEqual(walk({ temp: 5, rain: 0.7 }), { level: 1, reasons: ['0.7 mm/h rain'], causes: ['rain'] });
  assert.deepEqual([0.2, 0.4, 0.6].map((rain) => bike({ temp: 5, rain }).level), [0, 1, 2]);
  assert.equal(drone({ temp: 5, rain: 0.04 }).level, 2);
  assert.deepEqual(drone({ temp: -5 }), { level: 1, reasons: ['-5 °C, cold for batteries'], causes: ['cold'] });
  assert.equal(drone({ temp: -12 }).level, 2);
});

test('why there is no good time', () => {
  const limits = { cloud: 40, wind: 8, dark: true };
  const at = (cloud, wind, isDark = true) => ({ cloud, wind, isDark });
  assert.equal(whyNot([at(90, 2), at(100, 2), at(90, 12)], limits), 'clouds');
  assert.equal(whyNot([at(90, 12), at(100, 12)], limits), 'wind and clouds');
  assert.equal(whyNot([at(90, 2), at(10, 2, false), at(10, 2, false)], limits), 'clouds', 'daylight goes by itself');
  assert.equal(whyNot([at(10, 2, false)], limits), 'daylight');
  assert.equal(whyNot([at(10, 2)], limits), null);
  assert.deepEqual([at(90, null), at(10, null)].map((hour) => whyNot([hour], limits)), ['clouds', 'missing data']);
});

test('the ground: snow to ski on, and ice to slip on', () => {
  assert.match(groundNote('snow', [], { snow: 0, name: 'Nuuksio' }), /^No snow on the ground at Nuuksio/);
  assert.match(groundNote('snow', [], { snow: 4, name: 'Nuuksio' }), /^Only 4 cm/);
  assert.deepEqual([groundNote('snow', [], { snow: 30 }), groundNote('snow', [], null), groundNote(undefined, [{ temp: 0 }]), groundNote('grip', [{ temp: null }])], [null, null, null, null]);
  assert.deepEqual([[3, 6], [-9, -4], [-3, 2], [0, 0]].map((temps) => Boolean(groundNote('grip', temps.map((temp) => ({ temp }))))), [false, false, true, true]);
});

test('activities: who can slip, and who needs to know how far one sees', () => {
  assert.deepEqual(Object.entries(ACTIVITIES).filter(([, { ground }]) => ground).map(([key, { ground }]) => `${key} ${ground}`), ['general grip', 'hiking grip', 'cycling grip', 'skiing snow']);
  const hour = { temp: 5, wind: 2, gust: 4, wind120: 5, rain: 0, rainChance: 0, visibility: null, isDay: 1 };
  assert.deepEqual(['photography', 'drone'].map((name) => assessHour(hour, ACTIVITIES[name].limits).level), [0, 1]);
});

test('darkness: twilight is light, and a lamp helps some', () => {
  const night = { temp: 5, wind: 2, gust: 4, wind120: 5, rain: 0, rainChance: 0, visibility: 20000, cloudBase: null, icing: null, isDay: false, isLight: false };
  const { hiking, swimming, drone } = ACTIVITIES;
  assert.deepEqual([{ ...night, isLight: true }, night].map((hour) => assessHour(hour, drone.limits).level), [0, 2]);
  assert.equal(assessHour(night, hiking.limits).level, 1);
  assert.deepEqual([needsLamp(night, hiking.limits), needsLamp({ ...night, isLight: true }, hiking.limits), needsLamp({ ...night, wind: 11 }, hiking.limits), needsLamp({ ...night, temp: 25 }, swimming.limits)], [true, false, false, false]);
  const { good, lamp } = summarizeHours([night, night, { ...night, isLight: true }, { ...night, wind: 20 }], hiking.limits);
  assert.deepEqual([good, lamp], [1, 2]);
  assert.equal(normalizeForecast({ utc_offset_seconds: 0, current: { time: '2026-12-29T07:00' }, hourly: { time: ['2026-12-29T07:00', '2026-12-29T03:00'] } }, { lat: 60.3, lon: 24.5 }).hours[0].isLight, true);
});

test('best window is the longest good run', () => {
  assert.deepEqual(bestWindow([0, 1, 0, 0, 2, 0]), { start: 2, end: 3 });
  assert.deepEqual(bestWindow([1, 0, 0]), { start: 1, end: 2 });
  assert.equal(bestWindow([1, 2]), null);
});

test('drone zones: ED-269 circles and polygons, GeoJSON', () => {
  const zones = parseZones({ features: [{
    identifier: 'EFR1', name: 'Test', restriction: 'PROHIBITED',
    geometry: [
      { uomDimensions: 'M', lowerLimit: 0, upperLimit: 120, upperVerticalReference: 'AGL', horizontalProjection: { type: 'Circle', center: [24, 60], radius: 1000 } },
      { horizontalProjection: { type: 'Polygon', coordinates: [[[25, 60], [25.1, 60], [25.1, 60.1], [25, 60]]] } },
    ],
  }] });
  assert.equal(zones.length, 2);
  assert.equal(zones[0].properties.upper, '120 m AGL');
  assert.equal(zones[0].properties.lower, '0 m');
  assert.ok(insideZone({ lat: 60, lon: 24 }, zones[0].geometry));
  assert.ok(!insideZone({ lat: 60.02, lon: 24 }, zones[0].geometry));

  const near = zonesInArea(zones, { lat: 60.018, lon: 24 }, 5000);
  assert.equal(near.length, 1);
  assert.ok(Math.abs(near[0].distance - 1000) < 20);
  assert.equal(zonesInArea(zones, { lat: 60, lon: 24 }, 5000)[0].distance, 0);

  assert.equal(parseZones({ type: 'FeatureCollection', features: [{ id: 'EFHK', geometry: zones[0].geometry, properties: { type: 'R' } }] })[0].properties.name, 'EFHK');
  assert.throws(() => parseZones({ hello: 1 }), /not a GeoJSON or ED-269/);
  assert.throws(() => parseZones({ features: [{ geometry: point(24, 60) }] }), /no zones/);
  assert.throws(() => parseZones({ features: [{ geometry: { type: 'Polygon', coordinates: [[['x', 1], [2, 3], [4, 5], [6, 7]]] } }] }), /no zones/);
});

test('things along a route come in walking order', () => {
  const line = [{ lat: 60, lon: 24 }, { lat: 60.1, lon: 24 }];
  const found = alongRoute(line, [{ id: 'late', lat: 60.09, lon: 24.001 }, { id: 'far', lat: 60.05, lon: 24.1 }, { id: 'early', lat: 60.01, lon: 24 }], 500);
  assert.deepEqual(found.map((f) => f.id), ['early', 'late']);
  assert.ok(Math.abs(found[0].at - 1112) < 5);
  const { center, radius } = routeCircle(line);
  assert.ok(Math.abs(center.lat - 60.05) < 1e-9 && Math.abs(radius - 5560) < 10);
});

test('routes survive a link, nonsense does not', () => {
  // The example from the format's own documentation.
  assert.equal(encodeRoute([{ lat: 38.5, lon: -120.2 }, { lat: 40.7, lon: -120.95 }, { lat: 43.252, lon: -126.453 }]), '_p~iF~ps|U_ulLnnqC_mqNvxq`@');
  const points = [{ lat: 60.29411, lon: 24.5567 }, { lat: 60.3, lon: 24.6 }, { lat: -33.9, lon: 179.99999 }];
  assert.deepEqual(decodeRoute(encodeRoute(points)), points);
  assert.deepEqual(decodeRoute('not a route!'), []);
  assert.deepEqual(decodeRoute(''), []);
});

test('northern lights: Kp by latitude, darkness and cloud', () => {
  const helsinki = kpNeeded({ lat: 60.2, lon: 24.9 });
  const utsjoki = kpNeeded({ lat: 69.9, lon: 27 });
  assert.ok(helsinki > 3 && helsinki < 5.5 && utsjoki < 1, `${helsinki} ${utsjoki}`);

  const steps = normalizeKp([{ time_tag: '2026-12-28T18:00:00', kp: 6 }, { time_tag: '2026-12-28T21:00:00', kp: '1.33' }]);
  const t = Date.parse('2026-12-28T20:00Z');
  const base = { cloud: 10, isDark: true };
  const hours = addKp([{ ...base, t }, { ...base, t: t + 3600000 }, { ...base, t: t + 9 * 3600000 }, { ...base, t, isDark: false }, { ...base, t, cloud: 90 }], steps, { lat: 60.2, lon: 24.9 });
  assert.deepEqual(hours.map((h) => h.kp), [6, 1.33, null, 6, 6]);
  assert.deepEqual(hours.map((h) => assessHour(h, ACTIVITIES.aurora.limits).level), [0, 2, 1, 2, 2]);
});

test('radar times are past five-minute marks, ten minutes apart', () => {
  const times = radarTimes(Date.parse('2026-12-28T14:23:10Z')).map((t) => new Date(t).toISOString().slice(11, 16));
  assert.equal(times.length, 13);
  assert.deepEqual([times[0], times[11], times[12]], ['12:15', '14:05', '14:15']);
});

test('times: one clock, words for the days close by, and the whole date in what is kept', () => {
  const now = new Date(2026, 11, 31, 12).getTime();
  const at = (...parts) => new Date(...parts).getTime();
  assert.deepEqual([at(2026, 11, 31, 5, 2), at(2026, 11, 30, 23, 59), at(2027, 0, 1, 0, 5), at(2026, 11, 28, 14, 5), at(2027, 0, 5, 9), 'x'].map((ms) => formatTime(ms, now)),
    ['05:02', 'yesterday 23:59', 'tomorrow 00:05', '28 Dec 14:05', '5 Jan 2027 09:00', 'unknown time']);
  assert.deepEqual([at(2026, 11, 31, 18), at(2026, 11, 28, 22)].map((ms) => formatComing(ms, now)), ['today 18:00', 'Mon 28 Dec 22:00']);
  assert.deepEqual([at(2027, 0, 5, 9), at(2027, 5, 1, 9)].map((ms) => formatComing(ms, now)), ['Tue 5 Jan 09:00', 'Tue 1 Jun 2027 09:00']);
  const alert = (from, until) => when({ from, until }, now);
  assert.deepEqual([alert(at(2027, 0, 1), at(2027, 0, 2, 23, 59)), alert(at(2026, 11, 31), at(2027, 0, 1)), alert(at(2027, 0, 3), null), alert(at(2026, 11, 31, 18), at(2027, 0, 1, 6))],
    ['tomorrow to the end of Sat 2 Jan', 'now until the end of today', 'from Sun 3 Jan', 'today 18:00 to tomorrow 06:00']);
  assert.equal(formatMoment(at(2026, 11, 9, 5, 2)), '9 Dec 2026 05:02');
});

test('the cameras before and after one, and what was measured beside it', async () => {
  const { around, besides, measuredAt, shortReading } = await import('../js/camera.js');
  const many = Array.from({ length: 10 }, (_, i) => i);
  assert.deepEqual([around(many, 0, 2), around(many, 5, 2), around(many, 9, 2), around([1, 2], 1, 2)], [[0, 1, 2, 3, 4], [3, 4, 5, 6, 7], [5, 6, 7, 8, 9], [1, 2]]);
  assert.deepEqual([shortReading({ lat: 65, lon: 25 }, [{ lat: 65, lon: 25, air: 1, road: -0.6 }]), shortReading({ lat: 65, lon: 25 }, [{ lat: 65, lon: 25, air: 1 }]), shortReading({ lat: 65, lon: 25 }, [])], ['road -0.6 °C', 'air 1.0 °C', '']);
  const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.deepEqual(besides({ id: 'a' }, list), { before: undefined, after: { id: 'b' }, place: 1, of: 3 });
  assert.deepEqual(besides({ id: 'b' }, list), { before: { id: 'a' }, after: { id: 'c' }, place: 2, of: 3 });
  assert.deepEqual(besides({ id: 'x' }, list), { of: 0 });
  const camera = { lat: 65, lon: 25 };
  assert.equal(measuredAt(camera, [{ lat: 65.01, lon: 25, air: 1, road: -0.6 }, { lat: 65.0001, lon: 25, air: null, road: 0.4 }]), 'Road 0.4 °C, measured here');
  assert.equal(measuredAt(camera, [{ lat: 65.01, lon: 25, air: 1, road: -0.6 }]), 'Air 1.0 °C, road -0.6 °C, measured 1.1 km away');
  assert.equal(measuredAt(camera, [{ lat: 65.1, lon: 25, air: 1, road: 0 }]), '');
});

test('a good time that lasts into the next day names that day', () => {
  const [morning, night, midnight] = [{ day: 'Today', clock: '04:00' }, { day: 'Tomorrow', clock: '02:00' }, { day: 'Tomorrow', clock: '00:00' }];
  assert.deepEqual([[0, 0, 2, 0], [1, 0], [0, 0], []].map(goodFor), [2, 0, 2, 0]);
  assert.equal(windowText(morning, { day: 'Today', clock: '16:00' }, 12), 'Today 04:00–16:00');
  assert.equal(windowText(morning, night, 22), 'Today 04:00 to tomorrow 02:00');
  assert.equal(windowText(morning, midnight, 20), 'Today 04:00–00:00');
  assert.equal(windowText({ day: 'Today', clock: '22:00' }, night, 4), 'Today 22:00–02:00');
  assert.equal(windowText({ day: 'Fri 1 Jan', clock: '04:00' }, { day: 'Sat 2 Jan', clock: '02:00' }, 22), 'Fri 1 Jan 04:00 to Sat 2 Jan 02:00');
});

test('a helipad that is drawn twice counts once, and one with a name is kept', () => {
  const pad = (id, lat, name) => ({ type: 'way', id, center: { lat, lon: 24.896 }, tags: { aeroway: 'helipad', ...(name && { name }) } });
  const ids = (elements) => normalizePlaces({ elements }).airfields.map((a) => a.id);
  assert.deepEqual(ids([pad(1, 60.184), pad(2, 60.1841), pad(3, 60.19)]), ['way/1', 'way/3']);
  assert.deepEqual(ids([pad(1, 60.184), pad(2, 60.1841, 'Hospital')]), ['way/2']);
});

test('the weather grid from the second source: only the points it knows', () => {
  const xml = `<gmlcov:positions>\n65.01000 25.47000 1798621200\n48.85000 2.35000 1798621200\n</gmlcov:positions><gml:doubleOrNilReasonTupleList>\n0.55 1.5 154.0 3.2\nNaN NaN NaN NaN\n</gml:doubleOrNilReasonTupleList>${['Temperature', 'WindSpeedMS', 'WindDirection', 'HourlyMaximumGust'].map((name) => `<swe:field name="${name}"/>`).join('')}`;
  assert.deepEqual(normalizeFmiTemperatures(xml, [{ lat: 65.01, lon: 25.47 }, { lat: 48.85, lon: 2.35 }]), [{ lat: 65.01, lon: 25.47, temp: 0.55, wind: 1.5, from: 154, gust: 3.2 }]);
  assert.throws(() => normalizeFmiTemperatures(xml, [{ lat: 48.85, lon: 2.35 }]), /no forecast/);
});
