import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { EXTREME, LEVELS, atPlaces, dayLevels, extreme, groupAlerts, headline, isNow, joinAlerts, levelOf, named, normalizeDisasters, normalizeFloods, normalizeWeather, ownAlerts, placeAlerts, placeText, quietChecks, readRegions, regionLevels, routePlace, smokeText, sortAlerts, tellsWhatToDo, weight, when } from '../js/alerts.js';
import { isCovered, normalizeNorway as readNorway, normalizeSweden as readSweden, outlineOf, partsFor } from '../js/nordic.js';
import { normalizeMilitary, normalizeSecurity, topicOf } from '../js/security.js';
import { newAlerts, quietSound, remember, alarmFrom, upFront } from '../js/watch.js';
import { distance } from '../js/util.js';

const HOUR = 3600000;
const normalizeNorway = (data) => named(readNorway(data));
const normalizeSweden = (data) => named(readSweden(data));
const now = Date.parse('2026-12-28T20:00:00Z');
const known = readRegions(JSON.parse(readFileSync(new URL('../data/regions.json', import.meta.url))));
const nuuksio = { lat: 60.294, lon: 24.557 };
const kalajoki = { lat: 64.26, lon: 23.95 };
const warning = (more = {}) => ({ properties: {
  warning_context: 'wind', severity: 'level-2', effective_from: '2026-12-28T18:00:00Z', effective_until: '2026-12-29T22:00:00Z', publication_time: '2026-12-28T17:00:00Z',
  info_en: 'Traffic weather warning: Bad road conditions because of snow or sleet.', reference: 'http://gml.fmi.fi/static/2025/FI/county.xml#county.1', coverage_references: null, actualization_probability: 40, ...more,
} });
const flood = (more = {}) => ({ properties: {
  identifier: 'a1', language: 'en-US', severity: 'SEVERE', event: 'Flood', onset: '2026-12-27T22:00:00Z', expires: '2026-12-29T21:59:59Z', sent: '2026-12-28T13:32:34Z',
  description: '[%22Flood Center/Syke: Ice dams can raise water, 50 % more.%22]', area_desc: '[%22Kalajoki area%22,%22Kalajoki area%22]', reference: 'x.xml#municipality.208', ...more,
} });
const read = (weather, floods = []) => [...normalizeWeather({ features: weather }), ...normalizeFloods({ features: floods })];
const here = (alerts, center = nuuksio) => placeAlerts(alerts, center, 10000, known, now);

test('one warning for many regions is one alert', () => {
  const [alert, ...rest] = read([warning(), warning({ reference: 'x.xml#county.2', coverage_references: 'x.xml#municipality.92' })]);
  assert.equal(rest.length, 0);
  assert.deepEqual(alert.regions, ['county.1', 'county.2', 'municipality.92']);
  assert.deepEqual([alert.kind, alert.level, alert.text, alert.chance], ['wind', 1, 'Bad road conditions because of snow or sleet.', 40]);
  assert.equal(read([warning({ severity: 'level-1' })]).length, 0);
  assert.deepEqual(['level-3', 'level-4'].map((severity) => read([warning({ severity })])[0].level), [2, 3]);
});

test('kinds of warnings are told apart, and entities in Finnish texts are read', () => {
  const kinds = ['sea-wind', 'wind', 'thunder-storm', 'sea-thunder-storm', 'forest-fire-weather', 'grass-fire-weather', 'hot-weather', 'cold-weather', 'rain', 'uv-note', 'sea-water-height-high-water', 'sea-wave-height', 'sea-icing', 'pedestrian-safety', 'news'];
  assert.deepEqual(kinds.map((warning_context) => read([warning({ warning_context })])[0].kind), ['sea-wind', 'wind', 'thunder', 'thunder', 'fire', 'fire', 'heat', 'cold', 'rain', 'uv', 'sealevel', 'waves', 'icing', 'pavement', 'other']);
  assert.equal(read([warning({ info_en: null, info_fi: 'Kovan tuulen varoitus: It&auml;tuulta 14 m/s.' })])[0].text, 'Kovan tuulen varoitus: Itätuulta 14 m/s.');
});

test('floods: levels, broken escapes, and warnings that were called off', () => {
  const [alert] = read([], [flood(), flood({ language: 'fi-FI' }), flood({ reference: 'x.xml#municipality.9' })]);
  assert.deepEqual([alert.level, alert.text, alert.area, alert.regions.length], [2, 'Ice dams can raise water, 50 % more.', 'Kalajoki area', 2]);
  assert.equal(read([], [flood({ severity: 'MINOR', description: '[%22The flood warning has been removed.%22]' })]).length, 0);
});

test('an alert is here only when its region reaches the area', () => {
  const alerts = read([warning()], [flood()]);
  assert.deepEqual(here(alerts).map((a) => [a.kind, a.here]), [['wind', true], ['flood', false]]);
  assert.deepEqual(here(alerts, kalajoki).map((a) => a.here), [false, true]);
  assert.equal(placeText(here(alerts)[1], known), 'Kalajoki area');
  const lost = placeAlerts(alerts, nuuksio, 10000, null, now);
  assert.deepEqual(lost.map((a) => [a.here, a.unsure]), [[false, true], [false, true]]);
  assert.equal(here(read([warning({ effective_until: '2026-12-28T19:00:00Z' })])).length, 0, 'over');
});

test('the most serious comes first, then what is here, then what is now', () => {
  const list = here(read([
    warning(), warning({ warning_context: 'thunder-storm', effective_from: '2026-12-31T00:00:00Z', effective_until: '2026-12-31T12:00:00Z' }),
    warning({ warning_context: 'rain', reference: 'x.xml#county.19' }), warning({ warning_context: 'wind', severity: 'level-4', reference: 'x.xml#county.19' }),
  ]));
  assert.deepEqual(sortAlerts(list).map((a) => [a.kind, a.level]), [['wind', 3], ['wind', 1], ['thunder', 1], ['rain', 1]]);
  assert.ok(weight({ level: 2, here: true, from: null, until: null }, now) > weight({ level: 3, here: false, where: 'abroad', distance: 3e6, from: null, until: null }, now));
});

test('the same warning on several days is one alert here', () => {
  const list = sortAlerts(here(read([warning(), warning({ effective_from: '2026-12-30T00:00:00Z', effective_until: '2026-12-30T12:00:00Z' }), warning({ severity: 'level-3' })], [flood(), flood({ identifier: 'a2' })])));
  assert.equal(joinAlerts(list).length, 4);
  assert.equal(joinAlerts(list).find((a) => a.kind === 'wind' && a.level === 1).also.length, 1);
});

test('town names are towns', () => {
  const names = [...known].filter(([id]) => id.startsWith('municipality.')).map(([, { name }]) => name);
  assert.ok(names.length > 300 && names.every((name) => !/seutukunta|\d/.test(name)));
});

test('disasters: near ones, and far ones only when they are grave', () => {
  const at = (coordinates, alertlevel, eventtype = 'WF') => ({ geometry: { coordinates }, properties: { eventtype, eventid: `${coordinates}`, alertlevel, country: 'X', fromdate: '2026-12-27T00:00:00', todate: '2026-12-29T00:00:00', severitydata: {}, url: { report: 'javascript:alert(1)' } } });
  const list = placeAlerts(normalizeDisasters({ features: [at([26, 61], 'Green'), at([140, 35], 'Orange', 'EQ'), at([140, 35], 'Red', 'EQ')] }), nuuksio, 10000, known, now);
  assert.deepEqual(list.map((a) => [a.kind, a.level, a.where]), [['fire', 0, 'finland'], ['quake', 1, 'abroad']]);
  assert.equal(list[0].url, null);
});

test('the bar never says that all is well when the warnings did not load', () => {
  const bar = (alerts, parts, more = {}) => headline({ alerts, warnings: parts && { alerts, parts }, state: 'ready', center: nuuksio, known, ...more }, now);
  const fine = { weather: {}, floods: {} };
  assert.deepEqual(bar([], { ...fine, floods: { error: 'x' } }), { level: null, text: 'Official warnings did not load', failed: true, saved: null });
  assert.equal(bar([], null, { state: 'error' }).failed, true);
  assert.match(bar([], fine).text, /^No official warnings here or elsewhere/);
  assert.match(bar(here(read([], [flood()])), fine).text, /Elsewhere in Finland: 1 moderate/);
  assert.match(bar([], fine, { center: { lat: 59.437, lon: 24.753 } }).text, /no official warnings for this country/);
  assert.match(bar(here(read([], [flood()])), fine, { center: { lat: 52.52, lon: 13.4 } }).text, /^This page has no official warnings for this country\. Elsewhere: moderate, /);
  const worst = bar(here(read([warning(), warning({ warning_context: 'rain', severity: 'level-3' })])), { ...fine, weather: { error: 'x' } });
  assert.deepEqual([worst.level, worst.more, worst.failed], [2, 1, true]);
});

test('own readings: solar storms and accidents in the area', () => {
  const accident = { id: 'G1', accident: true, title: 'Tie 1, Espoo', start: '2026-12-28T19:30:00Z', ...nuuksio };
  const list = ownAlerts({ kp: [{ t: now, kp: 7.3 }], traffic: [accident, { ...accident, accident: false }, { ...accident, lat: 62 }, { ...accident, end: '2026-12-28T19:40:00Z' }] }, nuuksio, 10000, now);
  assert.deepEqual(list.map((a) => a.kind), ['solar', 'accident']);
});

test('the map shows the worst level of the next day', () => {
  const levels = regionLevels(here(read([warning(), warning({ warning_context: 'wind', severity: 'level-3' }), warning({ warning_context: 'rain', severity: 'level-4', effective_from: '2026-12-30T21:00:00Z', effective_until: '2026-12-31T00:00:00Z' })])), now);
  assert.deepEqual([levels.get('county.1').level, levels.get('county.1').alerts.length], [2, 2]);
});

test('times are said in words', () => {
  assert.match(when({ from: now - HOUR, until: now + HOUR }, now), /^now until /);
  assert.equal(when({ from: null, until: null }, now), 'now');
  assert.match(when({ from: now + HOUR, until: null }, now), /^from /);
});

test('an alarm is given once, again when it gets worse, and not for new words', () => {
  const first = here(read([warning()]));
  const seen = remember([], first, now);
  const reworded = here(read([warning({ info_en: 'Traffic weather warning: Still bad.', effective_from: '2026-12-28T19:30:00Z' })]));
  const worse = here(read([warning({ severity: 'level-3' })]));
  const later = here(read([warning({ effective_from: '2026-12-31T00:00:00Z', effective_until: '2026-12-31T12:00:00Z' })]));
  assert.equal(newAlerts(first, []).length, 1);
  assert.equal(newAlerts(first, seen).length, 0);
  assert.equal(newAlerts(reworded, seen).length, 0);
  assert.equal(newAlerts(worse, seen).length, 1);
  assert.equal(newAlerts(later, seen).length, 1);
  assert.equal(newAlerts(first, [], { from: 2 }).length, 0);
  const elsewhere = here(read([], [flood()]));
  assert.equal(newAlerts(elsewhere, []).length, 0);
  assert.equal(newAlerts(elsewhere, [], { scope: 'finland' }).length, 1);
  assert.equal(remember(seen, [], now + 2 * HOUR).length, 0, 'forgotten when long gone');
});

test('the quiet sound is a sound file and not silence', () => {
  const sound = new DataView(quietSound(1, 8000));
  assert.equal(sound.byteLength, 44 + 16000);
  assert.ok(Array.from({ length: 200 }, (_, i) => sound.getInt16(44 + i * 2, true)).some((v) => v !== 0));
});

test('security news: by topic and place, each story once', () => {
  const article = (title, hoursAgo = 1) => ({ title, url: `https://x.fi/${encodeURIComponent(title)}`, domain: 'x.fi', language: 'English', seendate: new Date(now - hoursAgo * HOUR).toISOString().replace(/[-:]|\.\d+/g, '') });
  const list = normalizeSecurity({ articles: [article('NATO exercise in Spain'), article('Drones closed the airspace in Finland - Yle', 5), article('Drones closed the airspace in Finland | Reuters'), article('Best pancakes in Helsinki')] }, now);
  assert.deepEqual(list.map((a) => a.topic), ['air', 'military']);
  assert.equal(topicOf('Itämeren kaapeli poikki'), 'sea');
});

test('military areas: bad shapes and doubles are left out', () => {
  const shape = '{"type":"Polygon","coordinates":[[[24.8,60.13],[24.9,60.13],[24.9,60.14],[24.8,60.13]]]}';
  const row = { id: 1, name: 'Miessaari', military: null, km2: 0.6, lat: 60.1326, lon: 24.7827, shape };
  assert.deepEqual(normalizeMilitary([row, { ...row, id: 2 }, { ...row, id: 3, lat: 60, shape: '{"type":"Point","coordinates":[1,2]}' }], nuuksio).map((a) => a.name), ['Miessaari']);
});

test('saved areas: warnings there are marked, ranked and shown by day', () => {
  const all = here(read([warning()], [flood()]));
  const far = all.find((a) => !a.here);
  const [lon, lat] = known.get(far.regions[0]).geometry.coordinates.flat(2).reduce(([x, y], [a, b], _, l) => [x + a / l.length, y + b / l.length], [0, 0]);
  const marked = atPlaces(all, [{ name: 'Cottage', lat, lon, radius: 10000 }], known);
  const there = marked.find((a) => a.id === far.id);
  assert.deepEqual(there.places, ['Cottage']);
  assert.equal(placeText(there, known), 'Cottage');
  assert.ok(weight(there, now) > weight(far, now));
  assert.equal(marked.find((a) => a.here).places, undefined);
  assert.equal(headline({ alerts: marked, warnings: { parts: {} }, state: 'ready', center: nuuksio, known }, now).saved.name, 'Cottage');
  const days = dayLevels(marked, 'Cottage', 5, now);
  assert.equal(days.length, 5);
  assert.equal(Math.max(...days.map((d) => d.level)), far.level);
  assert.equal(newAlerts(marked.filter((a) => !a.here), [], { scope: 'saved' }, now).length, 1);
  assert.equal(newAlerts(marked.filter((a) => !a.here), [], { scope: 'here' }, now).length, 0);
});

test('coming into a warned area gives an alarm, and stepping back over the border does not', () => {
  const inside = here(read([warning()]));
  const outside = inside.map((a) => ({ ...a, here: false, where: 'finland' }));
  let seen = remember([], outside, now);
  assert.equal(newAlerts(inside, seen, {}, now).length, 1);
  seen = remember(seen, inside, now);
  seen = remember(seen, outside, now + HOUR / 4);
  assert.equal(newAlerts(inside, seen, {}, now + HOUR / 2).length, 0);
  assert.equal(newAlerts(inside, remember([], outside.map((a) => ({ ...a, unsure: true })), now), {}, now).length, 0, 'the outlines had only not loaded yet');
});

const square = (lon, lat, size = 0.5) => ({ type: 'Polygon', coordinates: [[[lon, lat], [lon + size, lat], [lon + size, lat + size], [lon, lat + size], [lon, lat]]] });
const norwegian = (more = {}, geometry = square(25, 69.8)) => ({ geometry, when: { interval: ['2026-12-28T12:00:00+00:00', '2026-12-29T12:00:00+00:00'] }, properties: {
  id: 'n1', event: 'blowingSnow', riskMatrixColor: 'Orange', status: 'Actual', type: 'Alert', area: 'Finnmark', description: 'Snow.', consequences: 'Roads can close.', web: 'https://www.met.no/x', ...more } });
const swedish = (level, geometry, code = 'WIND') => ({ event: { code, en: 'Wind' }, warningAreas: [{ id: 7, approximateStart: '2026-12-28T12:00:00.000Z', warningLevel: { code: level }, areaName: { sv: 'Norrbottens län' },
  affectedAreas: [{ sv: 'Norrbottens län' }], descriptions: [{ text: { sv: 'Blåst', en: 'Gusts' } }], area: { type: 'Feature', geometry } }] });

test('Norway and Sweden: levels, kinds and places', () => {
  const [snow] = normalizeNorway({ features: [norwegian(), norwegian({ type: 'Cancel' }), norwegian({ status: 'Test' }), norwegian({ riskMatrixColor: 'Green' })] });
  assert.deepEqual([snow.kind, snow.level, snow.area, snow.text], ['snow', 2, 'Finnmark, Norway', 'Snow. Roads can close.']);
  assert.equal(normalizeNorway({ features: [norwegian({ type: 'Cancel' }), norwegian({ status: 'Test' })] }).length, 0);
  const [wind] = normalizeSweden([swedish('RED', square(22, 65.5))]);
  assert.deepEqual([wind.kind, wind.level, wind.until, wind.text, wind.area], ['wind', 3, null, 'Gusts', 'Norrbottens län, Sweden']);
  assert.equal(normalizeSweden([swedish('MESSAGE', square(22, 65.5), 'WATER_SHORTAGE')])[0].level, 0);
  assert.equal(normalizeSweden([swedish('RED', null)]).length, 0);
});

test('a warned stretch of coast is near when the coast is near', () => {
  const [coast] = normalizeSweden([swedish('YELLOW', { type: 'LineString', coordinates: [[17, 60.6], [18, 60.6]] }, 'HIGH_SEALEVEL')]);
  assert.equal(placeAlerts([coast], { lat: 60.62, lon: 17.5 }, 5000, known, now)[0].here, true);
  assert.equal(placeAlerts([coast], { lat: 60.8, lon: 17.5 }, 5000, known, now)[0].here, false);
  assert.equal(outlineOf({ type: 'Point', coordinates: [1, 2] }), null);
});

test('neighbours: near ones show, far ones only when serious or when an area is saved there', () => {
  const [snow] = normalizeNorway({ features: [norwegian({ riskMatrixColor: 'Yellow' })] });
  const utsjoki = { lat: 69.9, lon: 27.03 };
  assert.equal(placeAlerts([snow], utsjoki, 10000, known, now)[0].where, 'abroad');
  assert.equal(placeAlerts([snow], nuuksio, 10000, known, now).length, 0);
  assert.equal(placeAlerts([{ ...snow, grade: 3 }], nuuksio, 10000, known, now).length, 1);
  assert.equal(placeAlerts(atPlaces([snow], [{ name: 'Cabin', lat: 70, lon: 25.2, radius: 5000 }], known), nuuksio, 10000, known, now)[0].places[0], 'Cabin');
});

test('"no warnings" is only said where warnings are read', () => {
  const missing = [...known.entries()].filter(([id]) => id.startsWith('municipality')).filter(([, { geometry }]) => {
    const points = geometry.coordinates.flat(2);
    return points.some(([lon, lat]) => !isCovered({ lat, lon }));
  }).map(([, { name }]) => name);
  assert.deepEqual(missing, []);
  for (const [lat, lon] of [[59.44, 24.75], [59.38, 28.19], [60.71, 28.75], [61.7, 30.69], [64.59, 30.6], [55.68, 12.57], [56.95, 24.1]]) assert.equal(isCovered({ lat, lon }), false, `${lat}, ${lon}`);
  for (const [lat, lon] of [[59.33, 18.07], [65.58, 22.15], [55.6, 13], [59.91, 10.75], [69.73, 30.05], [71.17, 25.78]]) assert.equal(isCovered({ lat, lon }), true, `${lat}, ${lon}`);
  const lulea = { lat: 65.58, lon: 22.15 };
  assert.ok(partsFor(lulea).includes('sweden'));
  assert.ok(!partsFor(nuuksio).includes('sweden'));
  const parts = { weather: {}, floods: {}, sweden: { error: 'x' } };
  assert.equal(headline({ alerts: [], warnings: { parts }, state: 'ready', center: lulea, known }, now).failed, true);
  assert.equal(headline({ alerts: [], warnings: { parts }, state: 'ready', center: nuuksio, known }, now).failed, false);
  assert.match(headline({ alerts: [], warnings: { parts: {} }, state: 'ready', center: lulea, known }, now).text, /^No official warnings here or nearby/);
});

test('alerts without a known end are shown', () => {
  const own = ownAlerts({ strokes: [{ lat: 60.3, lon: 24.6, time: now - 60000 }], kp: [{ kp: 8, t: now }], traffic: [{ id: 1, accident: true, lat: 60.3, lon: 24.6, title: 'x', start: '2026-12-28T19:00:00Z' }] }, nuuksio, 10000, now);
  assert.deepEqual(here(own).map((a) => a.kind).sort(), ['accident', 'lightning', 'solar']);
  assert.ok(here(own).every((a) => isNow(a, now)));
  assert.equal(headline({ alerts: here(own), warnings: { parts: {} }, state: 'ready', center: nuuksio, known }, now).level, 2);
});

test('a part that is still being read does not count as no warnings', () => {
  const bar = (time) => headline({ alerts: [], warnings: { parts: { weather: { time, pending: true }, floods: { time: now } } }, state: 'ready', center: nuuksio, known }, now).text;
  assert.match(bar(null), /^Checking/);
  assert.match(bar(now - 5 * HOUR), /^Checking/);
  assert.match(bar(now - HOUR / 10), /^No official/);
});

test('from abroad, what is near comes before a warning on the other side of Finland', () => {
  const malmo = { lat: 55.6, lon: 13 };
  const near = normalizeSweden([swedish('YELLOW', square(13.5, 55.4))])[0];
  const list = sortAlerts(placeAlerts([...read([], [flood()]), near], malmo, 10000, known, now));
  assert.equal(list[0].source, 'SMHI, Sweden');
});

test('an alert that gets worse gives an alarm again, also under the same id', () => {
  const stroke = (minutes) => ownAlerts({ strokes: [{ lat: 60.3, lon: 24.6, time: now - minutes * 60000 }] }, nuuksio, 10000, now);
  const [old, close] = [here(stroke(200)), here(stroke(3))];
  assert.deepEqual([old[0].id === close[0].id, old[0].level, close[0].level], [true, 0, 2]);
  assert.equal(newAlerts(close, remember([], old, now), {}, now).length, 1);
  assert.equal(newAlerts(close, remember([], close, now), {}, now).length, 0);
});

test('the bar on a day without any warnings, and when the outlines did not load', () => {
  const bar = (alerts, regions, placing) => headline({ alerts: placeAlerts(alerts, nuuksio, 10000, regions, now), warnings: { parts: {} }, state: 'ready', center: nuuksio, known: regions, placing }, now);
  assert.equal(bar([], null).text, 'No official warnings here or elsewhere in Finland');
  assert.equal(bar(read([warning()]), null).failed, true);
  assert.deepEqual([bar(read([warning()]), null, true).text, bar(read([warning()]), null, true).failed], ['Checking warnings…', false], 'on their way is not missing');
});

test('a page that slept over night does not say that all is calm', () => {
  const at = (hours, alerts = []) => headline({ alerts, warnings: { parts: { weather: { time: now - hours * 3600000 }, floods: { time: now } } }, state: 'ready', center: nuuksio, known }, now);
  assert.match(at(0.2).text, /^No official warnings here/);
  assert.match(at(10).text, /^Checking warnings… Last read /);
  assert.equal(at(10).failed, false);
  assert.equal(at(10, [{ here: true, level: 2, title: 'Wind warning', from: now - 1, until: now + 3600000 }]).level, 2, 'a warning that still holds stays');
});

test('the scale: by what it does to people, not by the colour alone', () => {
  assert.deepEqual(['wind', 'pavement', 'traffic', 'uv', 'fire', 'waves'].map((kind) => [1, 2, 3].map((grade) => levelOf(kind, grade))), [[1, 2, 3], [0, 1, 2], [0, 1, 2], [0, 0, 1], [0, 1, 1], [0, 1, 2]]);
  assert.equal(levelOf('waves', 3, true), 3);
  const red = here(read(['wind', 'thunder-storm', 'rain'].map((warning_context) => warning({ warning_context, severity: 'level-4' }))));
  assert.deepEqual(red.map((a) => LEVELS[a.level].name), ['Severe', 'Severe', 'Severe']);
  assert.equal(extreme(red, now).length, 0, 'no weather warning pops up');
});

test('own readings: radiation in the steps of the authority, one station is not believed alone', () => {
  const dose = (...values) => ownAlerts({ radiation: values.map((value, i) => ({ ...nuuksio, name: `S${i}`, dose: value, time: now - HOUR / 4 })) }, nuuksio, 10000, now).map((a) => a.level);
  assert.deepEqual([dose(0.2, 0.2), dose(0.5, 0.1), dose(0.5, 0.6), dose(15, 0.2), dose(150, 0.2), dose(150, 120)], [[], [0], [1], [3], [3], [4]]);
  assert.equal(extreme(here(ownAlerts({ radiation: [150, 120].map((value, i) => ({ ...nuuksio, name: `S${i}`, dose: value, time: now })) }, nuuksio, 10000, now)), now).length, 1);
});

test('own readings: earthquakes and solar storms', () => {
  const quake = (magnitude, away = 40000, hours = 1) => ownAlerts({ quakes: [{ id: 'q', magnitude, distance: away, place: 'X', time: now - hours * HOUR }] }, nuuksio, 10000, now)[0]?.level;
  assert.deepEqual([quake(2.5), quake(4.4), quake(5.4), quake(6.3), quake(6.3, 400000), quake(7, 400000), quake(6.3, 40000, 48), quake(5, 400000)], [0, 1, 3, 4, 0, 1, 0, undefined]);
  assert.deepEqual([7, 8.3, 9].map((kp) => ownAlerts({ kp: [{ t: now, kp }] }, nuuksio, 10000, now)[0]).map((a) => [a.title, a.level]), [['Solar storm, G3 of 5', 0], ['Solar storm, G4 of 5', 0], ['Solar storm, G5 of 5', 2]]);
});

test('a disaster is an emergency close by and news far away', () => {
  const at = (coordinates, alertlevel) => placeAlerts(normalizeDisasters({ features: [{ geometry: { coordinates }, properties: { eventtype: 'WF', eventid: 1, alertlevel, country: 'X', fromdate: '2026-12-27T00:00:00', todate: '2026-12-29T00:00:00', severitydata: {}, url: {} } }] }), nuuksio, 10000, known, now);
  assert.equal(at([24.9, 60.4], 'Red')[0].level, 4);
  assert.equal(extreme(at([24.9, 60.4], 'Red'), now).length, 1);
  assert.equal(at([24.9, 60.4], 'Orange')[0].level, 2);
  assert.equal(at([140, 35], 'Red')[0].level, 1);
});

test('small warnings stay out of the bar, but it does not say that there are none', () => {
  const bar = (alerts) => headline({ alerts: here(alerts), warnings: { parts: {} }, state: 'ready', center: nuuksio, known }, now);
  const { level, text } = bar(read([warning({ warning_context: 'pedestrian-safety' })]));
  assert.deepEqual([level, text], [null, 'Nothing serious here (slippery pavements)']);
});

test('the list in parts: here, on the way, saved areas, the rest', () => {
  const alert = (id, more) => ({ id, kind: 'wind', level: 1, official: true, where: 'finland', distance: 0, regions: [], from: null, until: null, ...more });
  const list = [
    alert('far', { level: 3, distance: 3e5 }), alert('here', { here: true, where: 'here' }), alert('abroad', { where: 'abroad', distance: 2e6 }),
    alert('road', { places: ['your route'], onRoute: true }), alert('home', { places: ['Home'] }), alert('fire', { level: EXTREME, distance: 60000 }), alert('worse', { level: 2, here: true, where: 'here' }),
  ];
  assert.deepEqual(groupAlerts(list).map(({ key, list: part }) => [key, ...part.map((a) => a.id)]), [['danger', 'fire'], ['here', 'worse', 'here'], ['route', 'road'], ['saved', 'home'], ['finland', 'far'], ['abroad', 'abroad']]);
  // Seen from Sweden, everything else is simply elsewhere, and what is unsure is never told as being somewhere else.
  assert.deepEqual(groupAlerts([list[0], list[2]], false).map(({ title }) => title), ['Elsewhere']);
  assert.match(groupAlerts([alert('x', { unsure: true })])[0].title, /maybe here/);
});

test('a route is a place too, as far as it leaves the area', () => {
  const [start, end] = [{ lat: 60.17, lon: 24.94 }, { lat: 61.5, lon: 23.77 }];
  const line = [start, { lat: 60.99, lon: 24.46 }, end];
  assert.equal(routePlace('your route', [start, { lat: 60.18, lon: 24.95 }], start, 10000), null);
  const place = routePlace('your route', line, start, 10000);
  assert.ok(place.spots.length <= 40 && place.spots.every((spot) => distance(spot, start) > 10000));
  assert.ok(place.radius < 3000);
  // Every region that the line crosses is found, and one far from it is not.
  const square = (lat, lon) => ({ geometry: { type: 'Polygon', coordinates: [[[lon - 0.05, lat - 0.03], [lon + 0.05, lat - 0.03], [lon + 0.05, lat + 0.03], [lon - 0.05, lat + 0.03], [lon - 0.05, lat - 0.03]]] } });
  const regions = new Map([['on', square(60.99, 24.46)], ['off', square(60.99, 27)]]);
  const marked = atPlaces([{ official: true, regions: ['on'] }, { official: true, regions: ['off'] }, { official: false, regions: ['on'] }], [place], regions);
  assert.deepEqual(marked.map((a) => [a.places?.[0], a.onRoute]), [['your route', true], [undefined, undefined], [undefined, undefined]]);
  // While it is being followed, watch mode counts it like the area.
  const alert = { id: 'a', kind: 'wind', level: 2, official: true, regions: ['on'], where: 'finland' };
  assert.equal(newAlerts(atPlaces([alert], [place], regions), []).length, 0);
  assert.equal(newAlerts(atPlaces([alert], [{ ...place, underway: true }], regions), []).length, 1);
});

test('another level can hold for the alarm while the screen is dimmed, but never a lower one', () => {
  assert.equal(alarmFrom({ from: 2, night: false, nightFrom: 4 }), 2);
  assert.equal(alarmFrom({ from: 2, night: true, nightFrom: 4 }), 4);
  assert.equal(alarmFrom({ from: 4, night: true, nightFrom: 3 }), 4);
  assert.equal(alarmFrom({ from: 2, night: true }), 2);
});

test('the watch keeps in sight what is here, in saved places or severe', () => {
  assert.equal(upFront({ level: 1, here: true }, 'here'), true);
  assert.equal(upFront({ level: 1, places: ['Cottage'] }, 'here'), true);
  assert.equal(upFront({ level: 1, places: [] }, 'here'), false);
  assert.equal(upFront({ level: 1 }, 'finland'), true);
  assert.equal(upFront({ level: 3 }, 'here'), true);
});

test('a quiet page names only what was read for this place', () => {
  const ready = { forecast: 'ready', lightning: 'ready', radiation: 'ready', quakes: 'ready', kp: 'ready', traffic: 'ready' };
  const oulu = { center: { lat: 65.01, lon: 25.47 }, station: true, alerts: [], states: ready };
  assert.deepEqual(quietChecks(oulu), { quiet: ['forecast', 'lightning', 'radiation', 'quakes', 'kp', 'traffic'], waiting: [] });
  assert.deepEqual(quietChecks({ ...oulu, center: { lat: 48.86, lon: 2.35 } }).quiet, ['forecast', 'quakes', 'kp'], 'not read abroad');
  assert.ok(!quietChecks({ ...oulu, station: false }).quiet.includes('radiation'), 'no station near');
  const half = quietChecks({ ...oulu, station: false, states: { ...ready, lightning: 'failed', radiation: 'waiting', forecast: 'waiting' } });
  assert.deepEqual(half, { quiet: ['quakes', 'kp', 'traffic'], waiting: ['forecast', 'radiation'] });
});
test('what has something serious here is not called quiet', () => {
  const states = { forecast: 'ready', lightning: 'ready', radiation: 'ready', quakes: 'ready', kp: 'ready', traffic: 'ready' };
  const of = (...alerts) => quietChecks({ states, center: { lat: 65.01, lon: 25.47 }, station: true, alerts }).quiet;
  assert.ok(!of({ kind: 'lightning', level: 1, here: true }).includes('lightning'));
  assert.ok(!of({ kind: 'closed', level: 2, here: true }).includes('traffic'));
  assert.ok(!of({ kind: 'wind', level: 1, here: true }).includes('forecast'));
  assert.ok(of({ kind: 'lightning', level: 0, here: true }, { kind: 'quake', level: 3, here: false }, { kind: 'wind', level: 2, here: true, official: true }).length === 6);
});

test('a danger at one spot says how far and which way it is, and where its smoke goes', () => {
  const at = (lat, lon, more) => placeAlerts([{ id: 'x', kind: 'fire', level: 4, regions: [], point: { lat, lon }, from: null, until: null, ...more }], nuuksio, 10000, known, now)[0];
  const near = at(nuuksio.lat + 0.027, nuuksio.lon);
  assert.equal(placeText(near), '3.0 km north of here');
  assert.equal(placeText(at(nuuksio.lat + 0.001, nuuksio.lon)), 'Here');
  assert.deepEqual([tellsWhatToDo(near), tellsWhatToDo({ ...near, level: 1 }), tellsWhatToDo({ ...near, here: false })], [true, false, false]);
  const hours = [{ t: now - 1800000, wind: 5.2, from: 180 }, { t: now + 1800000, wind: 9, from: 90 }];
  assert.equal(smokeText(hours, now), 'Wind from the south, 5 m/s: smoke moves north.');
  assert.deepEqual([smokeText([{ t: now, wind: 0.4, from: 180 }], now), smokeText([{ t: now, wind: 4, from: null }], now), smokeText(hours, now + 9 * 3600000), smokeText(undefined, now)], ['', '', '', ''], 'calm, unknown or old');
});
