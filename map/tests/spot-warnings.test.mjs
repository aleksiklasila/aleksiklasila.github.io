import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { atPlaces, headline, placeAlerts } from '../js/alerts.js';
import { asksSpot, fetchAway, fetchSpotWarnings, joinSpot, plansAway, readAllGermany, readAustria, readGermany } from '../js/spot-warnings.js';

const now = Date.parse('2026-12-29T10:00:00Z');
const BERLIN = { lat: 52.52, lon: 13.4 };
const MUNICH = { lat: 48.14, lon: 11.57 };
const NUUKSIO = { lat: 60.29, lon: 24.55 };
const location = { name: 'Stadt Wernigerode' };
const german = (more) => ({ alert_id: '1', effective: '2026-12-28T10:19:00+00:00', onset: '2026-12-28T23:00:00+00:00', expires: '2026-12-29T23:00:00+00:00', response_type: 'prepare', severity: 'moderate', event_code: 53, event_en: 'storm-force gusts',
  description_en: 'There is a risk of storm-force gusts (level 2 of 4).\nMax. gusts: ~ 85 km/h', instruction_en: 'Hazard(s) caused by: falling branches. \nRecommendations for what to do: \nSecure free-standing objects.', status: 'actual', ...more });
const austrian = (more) => ({ type: 'Feature', properties: { warnid: 7, verlaufid: 2, warntypid: 1, warnstufeid: 2, create: '2026-12-29 06:00:00+00', text: 'Storm on the ridges.', auswirkungen: 'Trees can fall.', empfehlungen: 'Avoid forests.', rawinfo: { start: '1798531200', end: '1798570800' }, ...more } });
const austria = (...warnings) => ({ properties: { location: { properties: { name: 'Innsbruck' } }, warnings } });
const real = globalThis.fetch;
afterEach(() => { globalThis.fetch = real; });
/** answers: {host: [status, body]} */
const serve = (answers) => { const asked = []; globalThis.fetch = async (url) => { const { host } = new URL(url); asked.push(host); const [status, body] = answers[host]; return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }); }; return asked; };

test('German warnings get the level their limits have in Finland, and official advice', () => {
  const { place, alerts } = readGermany({ alerts: [german()], location });
  assert.equal(place, 'Stadt Wernigerode');
  assert.deepEqual([alerts[0].kind, alerts[0].level, alerts[0].title, alerts[0].advice, alerts[0].gradeWords], ['wind', 1, 'Wind warning', undefined, 'level 2 of 4, storm-force gusts']);
  assert.match(alerts[0].text, /^There is a risk.*85 km\/h Secure free-standing objects\.$/);
  const level = (severity, event_code = 53) => readGermany({ alerts: [german({ severity, event_code })], location }).alerts[0].level;
  assert.deepEqual(['minor', 'moderate', 'severe', 'extreme', 'unheard of'].map((name) => level(name)), [0, 1, 3, 4, 3]);
  assert.deepEqual([level('minor', 22), level('moderate', 247), level('severe', 248)], [0, 0, 2]);
});

test('kinds by code, other ones by their own name, and no tests or all-clears', () => {
  const kind = (event_code, more) => readGermany({ alerts: [german({ event_code, ...more })], location }).alerts[0];
  assert.deepEqual([11, 22, 24, 31, 49, 56, 61, 66, 70, 78, 82, 87, 88, 95, 246, 248].map((code) => kind(code).kind), ['sea-wind', 'cold', 'traffic', 'thunder', 'thunder', 'wind', 'rain', 'rain', 'snow', 'snow', 'cold', 'traffic', 'flood', 'thunder', 'uv', 'heat']);
  assert.deepEqual([kind(59, { event_en: 'fog' }).title, kind(59).advice], ['Fog', 'Secure free-standing objects.']);
  assert.deepEqual(readGermany({ alerts: [german({ status: 'test' }), german({ response_type: 'allclear' })], location }).alerts, []);
});

test('Austrian warnings', () => {
  const [a] = readAustria(austria(austrian())).alerts;
  assert.deepEqual([a.kind, a.grade, a.level, a.text], ['wind', 2, 2, 'Storm on the ridges. Trees can fall. Avoid forests.']);
  assert.deepEqual([a.from, a.until, a.sent], [1798531200000, 1798570800000, Date.parse('2026-12-29T06:00:00Z')]);
});

test('an answer that is not understood is an error, never "no warnings"', () => {
  assert.throws(() => readGermany({}));
  assert.throws(() => readAustria({}));
  assert.throws(() => readAustria(austria({ properties: { stufe: 3 } })));
  assert.throws(() => readAustria(austria(austrian({ rawinfo: null }))));
});

test('only those are asked whose country can be there, and they say whether it is', async () => {
  const none = [404, { detail: 'not covered' }];
  let asked = serve({});
  assert.equal(asksSpot(NUUKSIO), false);
  assert.equal((await fetchSpotWarnings(NUUKSIO)).country, null);
  assert.deepEqual(asked, []);
  asked = serve({ 'api.brightsky.dev': [200, { alerts: [german()], location }], 'warnungen.zamg.at': none });
  const munich = await fetchSpotWarnings(MUNICH);
  assert.equal(asked.length, 2);
  assert.deepEqual([munich.country, munich.alerts[0].here, munich.alerts[0].area], ['Germany', true, 'Stadt Wernigerode, Germany']);
  serve({ 'api.brightsky.dev': none, 'warnungen.zamg.at': none });
  assert.equal((await fetchSpotWarnings(MUNICH)).country, null);
  // One of them says no, and the one that knows does not answer.
  serve({ 'api.brightsky.dev': [503, {}], 'warnungen.zamg.at': none });
  await assert.rejects(fetchSpotWarnings(MUNICH));
});

test('what the bar says', () => {
  const bar = (spot, alerts = []) => headline({ alerts: placeAlerts(alerts, BERLIN, 5000, new Map(), now), warnings: { parts: {} }, state: 'ready', center: BERLIN, known: new Map(), spot }, now);
  assert.match(bar({ asked: true, country: null }).text, /^This page has no official warnings for this country/);
  assert.equal(bar({ asked: true, loading: true }).text, 'Checking warnings…');
  assert.deepEqual([bar({ asked: true, error: true }).text, bar({ asked: true, error: true }).failed], ['Official warnings did not load', true]);
  assert.equal(bar({ asked: true, country: 'Germany' }).text, 'No official warnings here');
  const alerts = (severity) => readGermany({ alerts: [german({ severity })], location }).alerts.map((a) => ({ ...a, here: true, official: true, regions: [] }));
  assert.deepEqual([bar({ asked: true, country: 'Germany' }, alerts('severe')).level, bar({ asked: true, country: 'Germany' }, alerts('minor')).text], [3, 'Nothing serious here (wind warning)']);
});

const square = (lat, lon, size = 0.2) => ({ type: 'Polygon', coordinates: [[[lon - size, lat - size], [lon + size, lat - size], [lon + size, lat + size], [lon - size, lat + size], [lon - size, lat - size]]] });
const outlined = (geometry, more) => ({ geometry, properties: { STATUS: 'Actual', RESPONSETYPE: 'Prepare', SEVERITY: 'Moderate', EC_II: '53', EVENT: 'SCHWERE STURMBÖEN', DESCRIPTION: 'Es treten schwere  Sturmböen auf.', INSTRUCTION: 'Objekte sichern', ONSET: '2026-12-28T23:00:00Z', EFFECTIVE: '2026-12-28T10:19:00Z', EXPIRES: '2026-12-29T23:00:00Z', ...more } });
const inEnglish = german({ alert_id: 3104471, description_de: 'Es treten schwere Sturmböen auf.' });

test('all of Germany: rows of one warning are joined, and the English text is found by what it says', () => {
  const all = readAllGermany({ features: [outlined(square(52.5, 13.4)), outlined(square(51.8, 10.6)), outlined(square(48, 11), { DESCRIPTION: 'Etwas anderes.' }), outlined(square(50, 10), { STATUS: 'Test' })] }, [inEnglish]);
  assert.equal(all.length, 2);
  assert.equal(all[0].outline.coordinates.length, 2);
  assert.match(all[0].text, /^There is a risk/);
  assert.match(all[1].text, /^Etwas anderes\./);
  assert.deepEqual([all[1].gradeWords, all[1].country, all[1].level], ['level 2 of 4, schwere sturmböen', 'Germany', 1]);
  assert.throws(() => readAllGermany({}, []));
});

test('a warning read twice is one alert, here for certain and with its outline', () => {
  const here = readGermany({ alerts: [inEnglish], location }).alerts.map((a) => ({ ...a, here: true }));
  const away = readAllGermany({ features: [outlined(square(52.5, 13.4)), outlined(square(48, 11), { EC_II: '61' })] }, []);
  const joined = joinSpot(here, away);
  assert.equal(joined.length, 2);
  assert.deepEqual([joined[0].here, Boolean(joined[0].outline), joined[1].here], [true, true, undefined]);
  assert.equal(joinSpot(undefined, undefined).length, 0);
});

test('nobody is asked about a trip in Finland, and Austria about a few places of a long one', () => {
  assert.deepEqual(plansAway(NUUKSIO, [{ lat: 65, lon: 25.5, radius: 5000 }]), { germany: false, austria: [], key: 'false|' });
  const spots = Array.from({ length: 40 }, (_, i) => ({ lat: 47.3, lon: 9.6 + i * 0.15 }));
  const plan = plansAway(NUUKSIO, [{ ...spots[0], spots, radius: 5000, route: true }]);
  assert.deepEqual([plan.germany, plan.austria.length, plan.austria[0].lon, plan.austria.at(-1).lon], [true, 10, spots[0].lon, spots[39].lon]);
});

test('a warning in Germany on the way is named, and a country that fails is told', async () => {
  const place = { name: 'your trip', lat: 52.5, lon: 13.4, spots: [{ lat: 53.9, lon: 10.7 }, { lat: 52.5, lon: 13.4 }], radius: 20000, route: true };
  serve({ 'maps.dwd.de': [200, { features: [outlined(square(52.5, 13.4))] }], 'api.brightsky.dev': [503, {}], 'warnungen.zamg.at': [503, {}] });
  const away = await fetchAway(plansAway(NUUKSIO, [place]));
  const [alert] = placeAlerts(atPlaces(away.alerts, [place], new Map()), NUUKSIO, 5000, new Map(), now);
  assert.deepEqual([alert.places, alert.onRoute, alert.here, away.failed], [['your trip'], true, false, []]);
  serve({ 'maps.dwd.de': [503, {}], 'api.brightsky.dev': [200, { alerts: [] }], 'warnungen.zamg.at': [200, austria(austrian())] });
  const tyrol = { name: 'Hut', lat: 47.27, lon: 11.39, radius: 5000 };
  const second = await fetchAway(plansAway(BERLIN, [tyrol]));
  assert.deepEqual([second.failed, second.germany, second.alerts.length], [['Germany'], false, 1]);
  assert.deepEqual(placeAlerts(atPlaces(second.alerts, [tyrol], new Map()), BERLIN, 5000, new Map(), now)[0].places, ['Hut']);
});

test('a warning for the mountains says so, in both lists', () => {
  const title = (description_en) => readGermany({ alerts: [german({ description_en })], location }).alerts[0].title;
  assert.deepEqual([title('Gusts. Height range: > 1000 m; Max. gusts: 95 km/h'), title('Frost. Height range: < 400 m')], ['Wind warning above 1000 m', 'Wind warning below 400 m']);
  const row = (more) => readAllGermany({ features: [outlined(square(51, 10), more)] }, [])[0].title;
  assert.deepEqual([row({ ALTITUDE: 1968.50394, CEILING: 9842.5197 }), row({ ALTITUDE: 0, CEILING: 9842.5197 }), row({ ALTITUDE: 0, CEILING: 1312.336 })], ['Wind warning above 600 m', 'Wind warning', 'Wind warning below 400 m']);
});
