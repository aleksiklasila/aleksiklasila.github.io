import assert from 'node:assert/strict';
import { test } from 'node:test';
import { facilitiesText, inSeason, joinTracks, readPoints, trackFacts } from '../js/facilities.js';

const CENTER = { lat: 65, lon: 25.5 };
const piece = (id, coordinates, more) => ({ geometry: { type: 'LineString', coordinates }, properties: { id, nimi_fi: `Latu ${id}`, reitin_pituus_km: '8.8', ...more } });
const point = (p, lon = 25.51) => ({ geometry: { type: 'Point', coordinates: [lon, 65] }, properties: { id: 1, nimi_fi: 'Kenttä', ...p } });

test('what a track is like, in words', () => {
  assert.equal(trackFacts({ reitin_pituus_km: '8.8', valaistua_km_reitti: '8.8', latu_perinteinen: 'true', latu_vapaa: 'true' }), '8.8 km, lit, classic and free style');
  assert.equal(trackFacts({ reitin_pituus_km: '10', valaistua_km_reitti: '2', latu_perinteinen: true }), '10 km, 2 km of it lit, classic');
  assert.equal(trackFacts({ reitin_pituus_km: '6.0', valaistua_km_reitti: '10.0', latu_vapaa: 'true' }), '6 km, lit, free style');
  assert.equal(trackFacts({ reitin_pituus_km: null, valaistua_km_reitti: '0', latu_perinteinen: 'false' }), '');
});

test('the pieces of a track are one, at its nearest point', () => {
  const [one, two, ...rest] = joinTracks([piece(7, [[25.6, 64.99], [25.6, 65.01]]), piece(7, [[25.52, 64.99, 12], [25.52, 65.01, 14]]), piece(8, [[25.7, 65], [25.8, 65]], { www: 'www.ouka.fi/ladut' }), piece(9, [[25.7, 65]]), { geometry: null, properties: { id: 10 } }], CENTER);
  assert.equal(rest.length, 0);
  assert.equal(one.shapes.length, 2);
  assert.ok(Math.abs(one.lat - 65) < 1e-4 && Math.abs(one.lon - 25.52) < 1e-6, 'between two corners');
  assert.ok(one.distance > 900 && one.distance < 960);
  assert.equal(two.url, 'https://www.ouka.fi/ladut');
});

test('points by their own type or by that of their table', () => {
  const read = (p, code) => readPoints([point(p)], CENTER, code)[0];
  assert.deepEqual([read({ valaistus: 'true', pukukopit: 'true' }, 1510).kind, read({ valaistus: 'true', pukukopit: 'true' }, 1510).facts], ['ice', 'artificial ice, lit, changing rooms']);
  assert.equal(read({ tyyppikoodi: 3240 }).facts, 'winter swimming');
  assert.equal(read({ tyyppikoodi: 2520 }), undefined);
  assert.equal(readPoints([{ geometry: null, properties: { id: 1 } }], CENTER, 1520).length, 0);
  assert.ok(!('javascript' in read({ www: 'javascript:alert(1)' }, 1520)) && !/^javascript/.test(read({ www: 'javascript:alert(1)' }, 1520).url));
});

test('winter swimming comes first in winter and last in summer', () => {
  const items = [{ what: 'public beach', distance: 1 }, { what: 'winter swimming', distance: 9 }];
  assert.equal(inSeason(items, Date.parse('2026-12-29'))[0].distance, 9);
  assert.equal(inSeason(items, Date.parse('2026-07-01'))[0].distance, 1);
});

test('the heading counts, and says so when there is nothing', () => {
  assert.equal(facilitiesText([{ kind: 'ski' }, { kind: 'ice' }, { kind: 'ice' }, { kind: 'swim' }]), '1 ski track, 2 rinks');
  assert.equal(facilitiesText([{ kind: 'sled' }]), 'none registered here');
});
