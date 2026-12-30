import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasOulu, normalizeCityCameras, normalizeGarages, spacesText, withSpaces } from '../js/oulu.js';
import { cameraImage } from '../js/sources.js';
import { readShare } from '../js/share.js';

const NOW = Date.parse('2026-12-29T09:00:00Z');
const spot = { lat: 65.0121, lon: 25.4651 };
const north = (metres) => ({ lat: spot.lat + metres / 111195, lon: spot.lon });

test('views that have stood still for years are left out', () => {
  const view = (presetId, presentationName, measuredTime) => ({ presetId, presentationName, measuredTime });
  const cameras = normalizeCityCameras({ trafficCameras: [
    { cameraId: 'CT1234', name: 'Silta', ...spot, presets: [view('P1', 'Keskusta', '2026-12-29T08:50:00Z'), view('P2', 'Keskusta', '2026-12-29T08:51:00Z'), view('P3', 'Tori', '2019-05-09T09:52:06Z')] },
    { cameraId: 'CT5', name: 'Vanha', ...spot, presets: [view('P9', 'Tori', '2023-11-07T05:39:17Z')] }] }, NOW);
  assert.equal(cameras.length, 1);
  assert.deepEqual(cameras[0].presets, ['CT1234/P1', 'CT1234/P2']);
  assert.deepEqual(Object.values(cameras[0].views).map((one) => one.name), ['Keskusta', 'Keskusta 2']);
  assert.match(cameraImage('CT1234/P1', true), /cloudfront\.net\/images\/cameras\/CT1234\/P1\.jpg$/);
  assert.match(cameraImage('C0150301', true), /weathercam\.digitraffic\.fi\/C0150301\.jpg\?thumbnail=true$/);
});

test('a link can open a view of the city, and nothing else with a slash', () => {
  assert.equal(readShare('#c=65,25.4&r=5&cam=CT4202797551%2FP1845844691').camera.preset, 'CT4202797551/P1845844691');
  assert.ok(!readShare('#c=65,25.4&r=5&cam=CT4202797551%2F..%2Fx').camera);
});

test('garages that count their cars, each once', () => {
  const one = (name, spacesAvailable, more) => ({ carParkId: name, name, ...spot, maxCapacity: 100, spacesAvailable, realtime: true, ...more });
  const list = normalizeGarages({ carParks: [one('A', 40), one('A', 40), one('B', null), one('C', 130), one('D', 0), one('E', 5, { realtime: false }), one('F', 5, { maxCapacity: null })] });
  assert.deepEqual(list.map(({ name, free }) => [name, free]), [['A', 40], ['C', 100], ['D', 0]]);
  assert.deepEqual(list.map(spacesText), ['40 of 100 spaces free', '100 of 100 spaces free', 'full now']);
  assert.deepEqual([hasOulu(spot), hasOulu({ lat: 60.17, lon: 24.94 })], [true, false]);
});

test('free spaces go to the same garage on the map, not to the yard beside it', () => {
  const place = (id, metres, more) => ({ id, ...north(metres), distance: metres, facts: [], ...more });
  const places = [place('yard', 10), place('valkea', 60, { name: 'P-Valkea' }), place('house', 500, { facts: ['Parking house', 'Free'] })];
  const garage = (name, metres, free) => ({ id: `oulu/${name}`, name, ...north(metres), free, spaces: 100 });
  const list = withSpaces(places, [garage('Valkea', 12, 20), garage('Pekuri', 520, 30), garage('Uusi', 900, 0), garage('Kaukana', 5000, 9)], spot, 3000);
  assert.deepEqual(list.map(({ id, free }) => [id, free]), [['yard', undefined], ['valkea', 20], ['house', 30], ['oulu/Uusi', 0]]);
});
