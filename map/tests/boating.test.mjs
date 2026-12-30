import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { calmText, normalizeFaults, normalizeWarnings } from '../js/boating.js';
import { readSheets, tileBox } from '../js/charts.js';

const HELSINKI = { lat: 60.15, lon: 24.95 };
const warning = (more = {}, geometry = { type: 'MultiPoint', coordinates: [[24.97, 60.17]] }) => ({ geometry, properties: {
  ID: 47, WARNINGINFORMATIONNAVWARNTYPEDETAILS_EN: 'light unlit', NAVWARNTYPEGENERAL_EN: 'Aids to navigation changes', WARNINGINFORMATION_EN: 'BOOM NEAR KORKEASAARI AT 60-05.39N 020-45.57E. A 10 M WIDE PASSAGE.\nCONTACT SAIMAA VTS.', LOCALITYLOCATIONNAME_EN: 'KORKEASAARI FAIRWAY',
  GENERALAREALOCATIONNAME_EN: 'Gulf of Finland', MESSAGESERIESIDENTIFIERWARNINGNUMBER: 1, MESSAGESERIESIDENTIFIERYEAR: 2026, PUBLICATIONTIME: '2026-01-09T13:09:53Z', ...more } });

test('capitals become plain text, with names, places and units as they should be', () => {
  assert.equal(calmText('BOOM NEAR KORKEASAARI AT 60-05.39N 020-45.57E. A 10 M WIDE PASSAGE.\nRACON OF SAIMAA VTS IS OUT OF ORDER', 'KORKEASAARI FAIRWAY'), 'Boom near Korkeasaari at 60-05.39N 020-45.57E. A 10 m wide passage. RACON of Saimaa VTS is out of order');
  assert.equal(calmText('BOOM BETWEEN KORKEASAARI AND SOMPASAARI, WITH ORANGE BUOYS\nBOATERS ARE ADVISED TO TAKE CARE'), 'Boom between Korkeasaari and Sompasaari, with orange buoys. Boaters are advised to take care');
  assert.equal(calmText('SECTORLIGHT SOTTUNGA RÖDGRUND NR 6284\nIN POSITION 60-05.39N'), 'Sectorlight Sottunga Rödgrund nr 6284 in position 60-05.39N');
  assert.equal(calmText('Already written well by ABC'), 'Already written well by ABC');
  assert.equal(calmText(null), '');
});

test('a warning, with the nearest of its points', () => {
  const [one] = normalizeWarnings([{ features: [warning()] }, { features: [] }], HELSINKI);
  assert.deepEqual([one.title, one.place, one.number, one.area], ['Light unlit', 'Korkeasaari fairway', '1/2026', 'Gulf of Finland']);
  const area = { type: 'MultiPolygon', coordinates: [[[[20, 60], [24.96, 60.15], [21, 60], [20, 60]]]] };
  const [wide] = normalizeWarnings([{ features: [warning({ WARNINGINFORMATIONNAVWARNTYPEDETAILS_EN: null }, area)] }], HELSINKI);
  assert.deepEqual([wide.lat, wide.lon, wide.title], [60.15, 24.96, 'Aids to navigation changes']);
  assert.deepEqual(normalizeWarnings([{ features: [warning({}, null)] }], HELSINKI), []);
  assert.throws(() => normalizeWarnings([{}], HELSINKI));
});

test('only sea marks that are still faulty', () => {
  const mark = (more) => ({ geometry: { type: 'Point', coordinates: [25, 60.1] }, properties: { id: 5, type: 'Off station', state: 'Open', fixed: false, aton_name_fi: 'Merikari', aton_type: 'Spar buoy', fairway_name_fi: 'Väylä', entry_timestamp: '2026-12-28T06:57:35.000Z', ...more } });
  const faults = normalizeFaults({ features: [mark(), mark({ fixed: true }), mark({ state: 'False alarm' }), mark({ id: 6, type: 'Something New' })] }, HELSINKI);
  assert.deepEqual(faults.map(({ title, text }) => [title, text]), [['Spar buoy Merikari', 'out of its place'], ['Spar buoy Merikari', 'something new']]);
});

test('which squares of the map the charts cover', async () => {
  const square = readSheets([[[10, 60], [11, 60], [11, 61], [10, 61], [10, 60]]]);
  const at = (lat, lon, z) => { const n = 2 ** z; return { z, x: Math.floor(((lon + 180) / 360) * n), y: Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n) }; };
  assert.deepEqual([[60.5, 10.5, 13], [60.5, 10.5, 3], [60.0, 10.5, 12], [60.5, 9.5, 13], [62, 10.5, 9]].map((tile) => square.covers(at(...tile))), [true, true, true, false, false]);
  const box = tileBox(at(60.5, 10.5, 12));
  assert.ok(box.south < 60.5 && box.north > 60.5 && box.west < 10.5 && box.east > 10.5);
  const { sheets } = JSON.parse(await readFile(new URL('../data/charts.json', import.meta.url)));
  const charts = readSheets(sheets);
  // The harbour, lake Saimaa, a forest in Nuuksio, inland Lapland, Paris.
  assert.deepEqual([[60.145, 24.93], [61.2, 28.3], [60.32, 24.5], [66.5, 26.5], [48.85, 2.35]].map(([lat, lon]) => [charts.covers(at(lat, lon, 14)), charts.has({ lat, lon })]), [[true, true], [true, true], [false, false], [false, false], [false, false]]);
});
