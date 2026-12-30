import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { nearestOn, parseZones, readOfficial, zoneHeights, zoneVerdict, zonesInArea } from '../js/zones.js';

const km = (m) => `${m} m`;
const zone = (name, kind, start, distance = 0) => ({ name, kind, start, distance });
const say = (...zones) => { const { level, title, detail } = zoneVerdict(zones, km); return [level, title, detail]; };

test('may one fly here', () => {
  assert.deepEqual(say(), [0, 'No drone zone here up to 120 m', '']);
  assert.deepEqual(say(zone('A', 'permit', 0)), [2, 'Permission needed here', 'A']);
  assert.deepEqual(say(zone('A', 'permit', 0), zone('Prison', 'forbidden', 0)), [2, 'Drones are forbidden here', 'Prison, and 1 more'], 'the strictest first');
  assert.deepEqual(say(zone('C', 'permit', 50)), [1, 'Stay below 50 m here', 'higher up needs permission: C']);
  assert.equal(say(zone('D', 'permit', 120))[0], 0, 'an ordinary flight does not get that high');
  assert.equal(say(zone('Club', 'free', 0))[0], 0);
  assert.deepEqual(say(zone('A', 'permit', 0, 400)), [1, 'A drone zone begins 400 m away', 'only with permission: A']);
  assert.equal(say(zone('A', 'permit', 0, 1400))[0], 0);
  assert.equal(say(zone('X', 'other', 0))[0], 2, 'what is not understood is no yes');
});

test('codes and heights of a zone file', () => {
  const shape = { type: 'Polygon', coordinates: [[[24, 60], [25, 60], [25, 61], [24, 60]]] };
  const read = (restriction, part) => parseZones({ features: [{ name: 'Z', restriction, geometry: [{ horizontalProjection: shape, ...part }] }] })[0].properties;
  assert.deepEqual(['PROHIBITED', 'REQ_AUTHORISATION', 'REQ_AUTHORIZATION', 'NO_RESTRICTION', 'CONDITIONAL', 'U'].map((code) => read(code).kind), ['forbidden', 'permit', 'permit', 'free', 'conditions', 'other']);
  assert.equal(Math.round(read('PROHIBITED', { lowerLimit: 400, uomDimensions: 'FT', lowerVerticalReference: 'AGL' }).start), 122);
  assert.equal(read('PROHIBITED', { lowerLimit: 400, uomDimensions: 'FT', lowerVerticalReference: 'AMSL' }).start, 0, 'above the sea says nothing about the ground');
  assert.deepEqual([{}, { upper: '50 m' }, { lower: '50 m' }, { lower: '50 m', upper: '120 m' }].map(zoneHeights), ['At any height', 'From the ground to 50 m', 'From 50 m up', 'From 50 m to 120 m']);
  assert.deepEqual(nearestOn({ lat: 60.1, lon: 25.2 }, shape), { lat: 60, lon: 25 });
});

test('the saved zones of Finland', async () => {
  const file = JSON.parse(await readFile(new URL('../data/zones.json', import.meta.url), 'utf8'));
  const zones = readOfficial(file, file.edition);
  assert.ok(zones.length > 400);
  const at = (lat, lon) => zoneVerdict(zonesInArea(zones, { lat, lon }, 2000), km);
  assert.equal(at(64.93, 25.36).level, 2, 'beside the airport of Oulu');
  assert.equal(at(65.0125, 25.472).zone?.name.includes('Oulu, zone') ?? false, false, 'in the centre of Oulu the zone of the airport begins at 120 m');
  assert.ok(!file.texts.some((text) => /\(at\)|@|\d{6}/.test(text)), 'no addresses or numbers of people');
  const old = { ...file, zones: [{ ...file.zones[0], until: '2020-01-01' }, { ...file.zones[1], from: '2999-01-01' }] };
  assert.equal(readOfficial(old, file.edition).length, 0, 'neither over nor to come');
});
