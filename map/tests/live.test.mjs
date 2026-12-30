import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeFlow, normalizeMaintenance, normalizeRoads, normalizeShips, normalizeTrains, nameTrains, portName, speedsText } from '../js/live.js';
import { normalizeArticles, normalizeNature, normalizeNews, normalizeScenes } from '../js/media.js';
import { finnishRadio, normalizeRadio, yleFor } from '../js/radio.js';
import { fromNow, mergePlaces, normalizeLipas, normalizeMetForecast, normalizeNominatim, normalizePhoton } from '../js/sources.js';
import { heightOf, pixelOf, planTiles } from '../js/terrain.js';
import { boxAround, distance } from '../js/util.js';

const now = Date.parse('2026-12-28T14:50:00Z');
const point = (lon, lat) => ({ type: 'Point', coordinates: [lon, lat, 0] });
const center = { lat: 60.29, lon: 24.56 };

test('traffic speed: the slower direction counts, old readings do not', () => {
  const sensor = (name, value, measuredTime = '2026-12-28T14:45:00Z') => ({ name, value, measuredTime });
  const list = { features: [1, 2].map((id) => ({ geometry: point(24.8, 60.2), properties: { id, name: 'vt1_Espoo' } })) };
  const speeds = (time) => [sensor('KESKINOPEUS_5MIN_LIUKUVA_SUUNTA1', 90, time), sensor('KESKINOPEUS_5MIN_LIUKUVA_SUUNTA1_VVAPAAS1', 98, time), sensor('KESKINOPEUS_5MIN_LIUKUVA_SUUNTA2', 40, time), sensor('KESKINOPEUS_5MIN_LIUKUVA_SUUNTA2_VVAPAAS2', 45, time), sensor('OHITUKSET_5MIN_LIUKUVA_SUUNTA1', 600, time)];
  const [one, ...rest] = normalizeFlow(list, { stations: [{ id: 1, sensorValues: speeds() }, { id: 2, sensorValues: speeds('2026-12-28T09:00:00Z') }] }, now);
  assert.equal(rest.length, 0);
  assert.deepEqual([one.name, one.speed, one.free, one.speeds, one.cars], ['Road 1, Espoo', 40, 45, [90, 40], 600]);
});

test('road conditions need a line and known conditions', () => {
  const shape = (id) => ({ id, geometry: { type: 'LineString', coordinates: [[24.9, 60.1, 0], [24.8, 60.2, 0]] }, properties: { description: 'Vt 1' } });
  const step = (overallRoadCondition) => ({ time: '2026-12-28T16:00:00Z', type: 'FORECAST', overallRoadCondition, roadTemperature: -1, roadCondition: 'PARTLY_ICY' });
  const roads = normalizeRoads({ features: [shape('a'), shape('b')] }, { forecastSections: [{ id: 'a', forecasts: [step('POOR_CONDITION'), step('toString')] }, { id: 'b', forecasts: [step('NOT_AVAILABLE')] }] });
  assert.equal(roads.length, 1);
  assert.deepEqual([roads[0].steps.length, roads[0].steps[0].surface, roads[0].line[0]], [1, 'partly icy', { lat: 60.1, lon: 24.9 }]);
});

test('trains, ships and maintenance', () => {
  const train = (trainNumber, timestamp) => ({ trainNumber, departureDate: '2026-12-28', timestamp, speed: 80, location: point(24.9, 60.2) });
  assert.deepEqual(normalizeTrains([train(1, '2026-12-28T14:49:00Z'), train(2, '2026-12-28T12:00:00Z')], now).map((t) => t.id), ['2026-12-28/1']);
  const ship = (mmsi, sog, lat) => ({ mmsi, geometry: point(24.9, lat), properties: { sog, timestampExternal: now } });
  const ships = normalizeShips({ features: [ship(1, 0, 60.28), ship(2, 12, 60.1), ship(3, 102.3, 60.1)] }, [{ mmsi: 2, name: 'SILJA', destination: 'SESTO' }], center);
  assert.deepEqual(ships.map((s) => [s.name, s.knots]), [['SILJA', 12], ['Ship 1', 0], ['Ship 3', null]]);
  const [plough] = normalizeMaintenance({ features: [{ geometry: { type: 'LineString', coordinates: [[24, 60], [24.1, 60.1]] }, properties: { id: 5, tasks: ['PLOUGHING_AND_SLUSH_REMOVAL', 'SALTING'], time: '2026-12-28T14:40:00Z' } }] });
  assert.deepEqual([plough.lat, plough.tasks], [60.1, 'Ploughing and slush removal, Salting']);
});

test('news: no repeats, no unsafe links, newest first', () => {
  const item = (title, url, seendate) => ({ title, url, seendate, domain: 'yle.fi', language: 'Finnish' });
  const news = normalizeNews({ articles: [item('Vanha , uutinen', 'https://a.fi/1', '20261227T100000Z'), item('Uusi', 'https://a.fi/2', '20261228T100000Z'), item('Uusi', 'https://b.fi/2', '20261228T110000Z'), item('Paha', 'javascript:alert(1)', '20261228T120000Z')] });
  assert.deepEqual(news.map((n) => n.title), ['Uusi', 'Vanha, uutinen']);
  assert.equal(news[1].time, Date.parse('2026-12-27T10:00:00Z'));
  assert.deepEqual(normalizeNews({}), []);
});

test('radio: secure streams only, playlists only where they play', () => {
  const list = [{ stationuuid: 'a', name: ' YleX ', url_resolved: 'https://x.fi/a', hls: 0, tags: 'pop,rock' }, { stationuuid: 'b', name: 'ylex', url_resolved: 'https://x.fi/b', hls: 0 }, { stationuuid: 'c', name: 'Pop', url_resolved: 'https://x.fi/c.m3u8', hls: 1 }, { stationuuid: 'd', name: 'Old', url_resolved: 'http://x.fi/d', hls: 0 }];
  assert.deepEqual(normalizeRadio(list, false).map((s) => s.name), ['YleX']);
  assert.deepEqual(normalizeRadio(list, true).map((s) => s.name), ['YleX', 'Pop']);
});

test('radio in Finland: Yle for the region first, local stations by their real place, the national ones apart', () => {
  const station = (name, extra = {}) => ({ stationuuid: name, name, url_resolved: `https://x.fi/${encodeURIComponent(name)}`, hls: 0, countrycode: 'FI', ...extra });
  const list = normalizeRadio([station('Radio Kempele', { geo_lat: 61.9241, geo_long: 25.7482 }), station('Radio Mega'), station('Radio Nova', { geo_lat: 65.01, geo_long: 25.47 }), station('Somewhere', { geo_lat: 61.9241, geo_long: 25.7482 }), station('No place'), station('Radio Vaasa'),
    station('Yle Radio Suomi, Oulu Radio', { url_resolved: 'http://icecast.live.yle.fi/radio/YleOulu/icecast.audio' }), station('YLE X3M', { url_resolved: 'http://icecast.live.yle.fi/radio/YleX3M/icecast.audio' })], false);
  const oulu = finnishRadio(list, { lat: 65.012, lon: 25.468 });
  assert.deepEqual(oulu.map((s) => s.name), ['Yle Radio Suomi Oulu', 'Radio Mega', 'Radio Kempele', 'Yle Radio Suomi Kemi', 'Radio Nova', 'YLE X3M']);
  assert.deepEqual(oulu.filter((s) => s.national).map((s) => s.url), ['https://x.fi/Radio%20Nova', 'https://icecast.live.yle.fi/radio/YleX3M/icecast.audio']);
  // Far from every town there is still Yle for the region, and with no directory at all as well.
  assert.deepEqual(finnishRadio([], { lat: 68.9, lon: 27 }).map((s) => s.name), ['Yle Radio Suomi Rovaniemi']);
  // On the other side of the gulf the local ones come first.
  const tallinn = finnishRadio(normalizeRadio([station('Raadio Elmar', { countrycode: 'EE', geo_lat: 59.43, geo_long: 24.74 }), station('Kiss', { countrycode: 'EE', geo_lat: 59.4, geo_long: 24.7 })], false), { lat: 59.437, lon: 24.745 });
  assert.deepEqual(tallinn.map((s) => [s.name, Boolean(s.national)]), [['Raadio Elmar', false], ['Kiss', false], ['Yle Radio Suomi Helsinki', false]]);
  assert.equal(yleFor({ lat: 65.01, lon: 25.47 }).name, 'Yle Radio Suomi Oulu');
  for (const place of [{ lat: 48.8, lon: 2.3 }, { lat: 59.437, lon: 24.745 }]) assert.equal(yleFor(place), null);
  assert.equal(yleFor({ lat: 59.82, lon: 22.97 }).name, 'Yle Radio Suomi Turku');
});

test('satellite scenes: one per day, the best placed picture', () => {
  const scene = (id, datetime, lat, empty = 0) => ({ id, properties: { datetime, 'eo:cloud_cover': 10.4, 'proj:centroid': { lat, lon: 24.5 }, 's2:nodata_pixel_percentage': empty }, assets: { thumbnail: { href: `https://s.com/${id}.jpg` } } });
  const scenes = normalizeScenes({ features: [scene('far', '2026-12-09T09:53:00Z', 59.9), scene('near', '2026-12-09T09:43:00Z', 60.3), scene('cut', '2026-12-10T09:43:00Z', 60.3, 80), scene('old', '2026-12-06T09:43:00Z', 60.3)] }, center);
  assert.deepEqual(scenes.map((s) => [s.id, s.cloud]), [['near', 10], ['old', 10]]);
});

test('nature sightings and articles', () => {
  const [seen, ...none] = normalizeNature({ results: [{ id: 1, location: '60.3,24.5', observed_on: '2026-12-20', obscured: true, taxon: { name: 'Lynx lynx' }, photos: [{ url: 'https://i.org/1/square.jpg', attribution: '(c) A' }] }, { id: 2, location: null, photos: [{ url: 'https://i.org/2/square.jpg' }] }] });
  assert.deepEqual([none.length, seen.picture, seen.name, seen.vague], [0, 'https://i.org/1/small.jpg', 'Lynx lynx', true]);
  const [article] = normalizeArticles({ query: { pages: { 7: { pageid: 7, title: 'Nuuksio', coordinates: [{ lat: 60.3, lon: 24.5 }] }, 8: { pageid: 8, title: 'No place' } } } }, 'en');
  assert.equal(article.url, 'https://en.wikipedia.org/?curid=7');
  assert.deepEqual(normalizeArticles({}, 'fi'), []);
});

test('places from two sources become one list', () => {
  const lipas = normalizeLipas({ features: [[301, 'Laavu', 60.3], [301, 'Toinen', 60.4], [2120, 'Kuntosali', 60.3]].map(([tyyppikoodi, nimi_fi, lat], i) => ({ geometry: point(24.5, lat), properties: { id: i, tyyppikoodi, nimi_fi, tyyppi_nimi_en: 'Lean-to', www: 'javascript:1' } })) });
  assert.deepEqual(lipas.map((p) => [p.category, p.website]), [['shelter', null], ['shelter', null]]);
  const osm = [{ id: 'node/1', category: 'shelter', lat: 60.3003, lon: 24.5, name: '' }, { id: 'node/2', category: 'fire', lat: 60.3, lon: 24.5, name: 'Tulipaikka' }];
  const merged = mergePlaces(osm, lipas);
  assert.deepEqual(merged.map((p) => [p.id, p.name]), [['node/1', 'Laavu'], ['node/2', 'Tulipaikka'], ['lipas/1', 'Toinen']]);
  assert.equal(osm[0].name, '');
});

test('MET Norway forecast, and a saved forecast without its past', () => {
  const step = (time, temp, hourly = true) => ({ time, data: { instant: { details: { air_temperature: temp, wind_speed: 3 } }, ...(hourly && { next_1_hours: { details: { precipitation_amount: 0.2, probability_of_precipitation: 43.6 } } }) } });
  const forecast = normalizeMetForecast({ properties: { timeseries: [step('2026-12-28T14:00:00Z', 3), step('2026-12-28T15:00:00Z', 2), step('2026-12-31T00:00:00Z', 0, false)] } }, center);
  assert.deepEqual(forecast.hours.map((h) => [h.time, h.temp, h.rain, h.rainChance]), [['2026-12-28T16:00', 3, 0.2, 44], ['2026-12-28T17:00', 2, 0.2, 44]]);
  const later = fromNow(forecast, Date.parse('2026-12-28T15:20:00Z'));
  assert.deepEqual([later.hours.length, later.now.temp], [1, 2]);
  assert.throws(() => fromNow(forecast, Date.parse('2026-12-29T15:20:00Z')));
});

test('backup search', () => {
  assert.deepEqual(normalizePhoton({ features: [{ geometry: point(24.5, 60.3), properties: { name: 'Nuuksio', city: 'Espoo', country: 'Finland' } }] }), [{ lat: 60.3, lon: 24.5, name: 'Nuuksio, Espoo', title: 'Nuuksio', about: 'Espoo, Finland' }]);
});

test('terrain pictures: tiles, pixels and heights', () => {
  assert.deepEqual(pixelOf({ lat: 0, lon: 0 }, 1), { x: 1, y: 1, px: 0, py: 0 });
  assert.equal(heightOf(128, 67, 128), 67.5);
  const far = planTiles([{ lat: 60, lon: 20 }, { lat: 70, lon: 30 }, ...Array.from({ length: 30 }, (_, i) => ({ lat: 60 + i / 3, lon: 20 + i / 3 }))]);
  assert.ok(far.tiles.length <= 16 && far.z < 13);
  assert.equal(planTiles([center]).z, 10);
});

test('the box holds the circle', () => {
  const { west, north } = boxAround(center, 10000);
  assert.ok(Math.abs(distance(center, { lat: north, lon: center.lon }) - 10000) < 60);
  assert.ok(Math.abs(distance(center, { lat: center.lat, lon: west }) - 10000) < 60);
});

test('trains are named by what they are and where they go', () => {
  const train = (trainNumber, name, category, station, commuterLineid = '') => ({ departureDate: '2026-12-29', trainNumber, commuterLineid, trainType: { name, trainCategory: { name: category } }, timeTableRows: station ? [{ station: { name: station } }] : [] });
  assert.deepEqual([...nameTrains([train(28, 'IC', 'Long-distance', 'Helsinki asema'), train(8170, 'HL', 'Commuter', 'Kerava', 'K'), train(5627, 'T', 'Cargo'), train(9, 'XYZ', 'Shunting', 'Pori')])],
    [['2026-12-29/28', 'IC 28 to Helsinki'], ['2026-12-29/8170', 'Commuter train K to Kerava'], ['2026-12-29/5627', 'Freight train 5627'], ['2026-12-29/9', 'Shunting engine 9 to Pori']]);
});
test('ports in capitals become words, codes stay', () => assert.deepEqual(['OLKILUOTO', 'SUOMENLINNA FERRY', 'FIOUL', 'FI HEL>EE TLL', 'Oulu', 'TURKU', 'HÄMEENSAARI', ''].map(portName), ['Olkiluoto', 'Suomenlinna Ferry', 'FIOUL', 'FI HEL>EE TLL', 'Oulu', 'Turku', 'Hämeensaari', '']));
test('speeds of both directions', () => assert.deepEqual([[44, 44], [40, 90], [63]].map(speedsText), ['44 km/h both ways', '40 and 90 km/h', '63 km/h']));

test('place names: what and where, without twins, and the country only where it says something', () => {
  const oulu = { lat: 65.01, lon: 25.47 };
  const row = (name, type, lat, address, more) => ({ name, type, category: 'place', lat: String(lat), lon: '25.4', display_name: `${name || '5'}, X`, address: { country: 'Finland', ...address }, ...more });
  const found = normalizeNominatim([
    row('Kauppatori', 'bus_stop', 65.013, { city: 'Oulu' }), row('Kauppatori', 'bus_stop', 65.0131, { city: 'Oulu' }),
    row('', 'house', 65.02, { road: 'Kauppakatu', house_number: '5', town: 'Liminka' }),
    row('Haltia', 'village', 61.3, { village: 'Haltia', town: 'Pälkäne' }),
    row('Paris', 'administrative', 48.86, { city: 'Paris', country: 'France' }, { addresstype: 'suburb' }),
    row('Paris', 'administrative', 48.85, { city: 'Paris', country: 'France', country_code: 'fr' }, { addresstype: 'city' }),
    row('Tehtaankatu', 'tertiary', 60.1, { city: 'Helsinki', country: 'Suomi / Finland', country_code: 'fi' }, { category: 'highway' }),
    row('F-Musiikki', 'musical_instrument', 60.2, { city: 'Vantaa' }, { category: 'shop' }),
  ], oulu);
  assert.deepEqual(found.map(({ title, about, name }) => [title, about, name]), [
    ['Kauppatori', 'bus stop, Oulu', 'Kauppatori, Oulu'], ['Kauppakatu 5', 'Liminka', 'Kauppakatu 5, Liminka'], ['Haltia', 'village, Pälkäne', 'Haltia, Pälkäne'], ['Paris', 'city, France', 'Paris'],
    ['Tehtaankatu', 'street, Helsinki', 'Tehtaankatu, Helsinki'], ['F-Musiikki', 'musical instrument shop, Vantaa', 'F-Musiikki, Vantaa'],
  ]);
  assert.equal(normalizeNominatim([row('Oulu', 'administrative', 65, { city: 'Oulu' }, { addresstype: 'city' })], { lat: 48.8, lon: 2.3 })[0].about, 'city, Finland');
});
