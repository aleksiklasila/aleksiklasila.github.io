import assert from 'node:assert/strict';
import { test } from 'node:test';
import { accidentsOnRoute, harmText, normalizeAccidents, ofAccidents, repeatedPlaces, routeRiskText } from '../js/accidents.js';
import { boxAround, countPeople, peopleText, readPostalArea, thousands } from '../js/people.js';

const HERE = { lat: 60.17, lon: 24.94 };
const square = (lat, vaesto, ages = {}) => ({ geometry: { type: 'Point', coordinates: [24.94, lat] }, properties: { vaesto, ika_0_14: -1, ika_65_: -1, ...ages } });

test('residents within the circle, and their ages where enough people live', () => {
  const people = countPeople({ features: [square(60.17, 900, { ika_0_14: 90, ika_65_: 270 }), square(60.175, 4), square(60.3, 5000)] }, HERE, 2000);
  assert.deepEqual([people.residents, Math.round(people.perKm2), people.children, people.old], [904, 72, 10, 30]);
  const few = countPeople({ features: [square(60.17, 4)] }, HERE, 2000);
  assert.deepEqual([few.residents, few.children, few.old], [4, null, null]);
  assert.throws(() => countPeople({}, HERE, 2000));
});

test('no more digits than a rough circle allows', () => {
  assert.equal(peopleText({ residents: 12345, perKm2: 157.2 }), 'About 12,300 people live here, 157 per km²');
  assert.equal(peopleText({ residents: 14, perKm2: 0.2 }), 'About 14 people live here, less than one per km²');
  assert.equal(peopleText({ residents: 1, perKm2: 0.1 }), 'About 1 person lives here, less than one per km²');
  assert.equal(peopleText({ residents: 0, perKm2: 0 }), 'Nobody lives here all year');
  assert.deepEqual([thousands(999), thousands(1234567)], ['999', '1,234,567']);
  assert.match(boxAround(HERE, 1110), /^24\.9199,60\.1600,24\.9601,60\.1800,EPSG:4326$/);
});

test('a postal code area, without what is protected', () => {
  const area = readPostalArea({ features: [{ properties: { postinumeroalue: '99800', nimi: 'Ivalo', he_vakiy: 4611, he_kika: 49, hr_mtu: -1, te_taly: 200, te_takk: 1.9, te_laps: 50, te_omis_as: 120, te_vuok_as: 60, ra_asunn: 100, ra_kt_as: 10, ra_pt_as: 85, ra_as_kpa: 79.8, ra_ke: 1154, tp_tyopy: 100, tp_q_terv: 30, tp_g_kaup: 12, tp_o_julk: 15, tp_c_teol: 2 } }] });
  assert.deepEqual([area.income, area.families, area.owned, area.houses, area.cottages], [null, 25, 60, 85, 1154]);
  assert.deepEqual(area.trades.map((one) => one.name), ['health and social care', 'public administration']);
  assert.equal(readPostalArea({ features: [] }), null);
});

const accident = (id, lat, more = {}) => ({ id: `t.${id}`, geometry: { type: 'Point', coordinates: [24.94, lat] }, properties: { vvonn: '2024', kkonn: 11, kello: '17.00-17.59', vakav: '2', lkmhapa: 1, lkmjk: 0, lkmpp: 0, ...more } });
test('accidents, and the places where they repeat', () => {
  const list = [accident(1, 60.17), accident(2, 60.1701, { vakav: '1', lkmjk: 2 }), accident(3, 60.1702, { vakav: '3', lkmpp: 1 }), accident(4, 60.18), accident(5, 60.1801), accident(6, 61), accident(7, 60.17, { vakav: null }), { id: 'x', geometry: null, properties: {} }];
  const all = normalizeAccidents([{ features: list }], HERE, 5000);
  assert.equal(all.length, 5);
  const [, second] = all;
  assert.deepEqual([second.harm, second.who, second.when, second.hour], ['death', '2 pedestrians, car or van', 'November 2024', 17]);
  assert.deepEqual([ofAccidents(all, 'walk').length, ofAccidents(all, 'bike').length, ofAccidents(all, 'bad').length, ofAccidents(all, '').length], [1, 1, 2, 5]);
  assert.deepEqual(repeatedPlaces(all).map(({ count, bad, walk, bike, list: here }) => [count, bad, walk, bike, here.length]), [[3, 2, 1, 1, 3]]);
});

test('no two tabs have a section of the same name', async () => {
  const { readFile } = await import('node:fs/promises');
  const layout = /const LAYOUT = \{([\s\S]*?)\n\};/.exec(await readFile(new URL('../js/panel.js', import.meta.url), 'utf8'))[1];
  const names = [...layout.matchAll(/\['(\w+)'(?:, '|\])/g)].map(([, name]) => name);
  assert.ok(names.length > 40);
  assert.deepEqual(names.filter((name, i) => names.indexOf(name) !== i), []);
});

test('accidents on a route, in the order they are passed, however long the route is', () => {
  // West to east for 55 km along 60.17, with a long straight first piece, and back a little to the south.
  const route = [{ lat: 60.17, lon: 24 }, { lat: 60.17, lon: 24.5 }, ...Array.from({ length: 900 }, (_, i) => ({ lat: 60.17 + (i % 2) * 0.0002, lon: 24.5 + i / 1800 })), { lat: 60.16, lon: 25 }];
  const at = (id, lat, lon, more = {}) => ({ id, lat, lon, harm: 'injury', walk: false, bike: false, moped: false, ...more });
  const found = accidentsOnRoute(route, [at('late', 60.1701, 24.9, { bike: true }), at('early', 60.1702, 24.25), at('off', 60.171, 24.3), at('far', 61, 24.3)]);
  assert.deepEqual(found.map((one) => one.id), ['early', 'late']);
  assert.ok(Math.abs(found[0].at - 13830) < 60 && found[0].distance > 15 && found[0].distance < 30, JSON.stringify(found[0]));
  assert.equal(routeRiskText(found, 'bike'), '1 with cyclists, 2 in all');
  assert.equal(routeRiskText(found, 'foot'), '2 accidents');
  assert.equal(routeRiskText([], 'bike'), 'no accidents known');
  assert.equal(harmText([{ harm: 'death' }, { harm: 'injury' }]), 'Somebody died in 1 of them, and nobody was seriously injured.');
  assert.equal(harmText([{ harm: 'serious' }, { harm: 'injury' }]), 'Nobody died, and somebody was seriously injured in 1 of them.');
  assert.equal(harmText([{ harm: 'injury' }]), 'Nobody died or was seriously injured.');
});
