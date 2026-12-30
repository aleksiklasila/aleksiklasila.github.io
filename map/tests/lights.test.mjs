import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { lineOf } from '../js/drive.js';
import { lightsOnWay, lightsText, normalizeLights, sortLights, waitsText, waitText } from '../js/lights.js';

const NOW = Date.parse('2026-12-29T12:50:00Z');
const props = (id, more = {}) => ({ properties: { id, type: 'TpmKpi', name: 'OULU51', measuredTime: '2026-12-29T12:49:45.000Z', trafficFlow: 'TRAFFIC_FLOW_NORMAL', giveWayDelay: 12.4, maxWaitCycles: 0, ...more } });
// To the light from the south, and to the same light from the west.
const LIGHT = { lat: 65.01, lon: 25.47 };
const NORTHWARDS = [{ lat: 65.006, lon: 25.47 }, { lat: 65.008, lon: 25.47 }, LIGHT];
const EASTWARDS = [{ lat: 65.01, lon: 25.46 }, LIGHT];

test('a light tells its streets, where one comes from and the wait', () => {
  const shapes = new Map([['a', NORTHWARDS], ['b', EASTWARDS], ['c', EASTWARDS]]);
  const [a, b, c] = normalizeLights([props('a'), props('b', { trafficFlow: 'TRAFFIC_HEAVIER_THAN_NORMAL', giveWayDelay: 83, maxWaitCycles: 1 }), props('c')], shapes, { a: ['Kajaanintie', 'Oulunsuuntie'], b: [null, 'Kajaanintie'] }, NOW);
  assert.deepEqual([a.name, a.from, a.wait, a.level], ['Kajaanintie at Oulunsuuntie', 'south', 12, 0]);
  assert.deepEqual([b.name, b.from, waitText(b)], ['Lights on Kajaanintie', 'west', 'wait about 83 s, some for more than one green']);
  assert.equal(c.name, 'Traffic lights');
  assert.deepEqual(sortLights([a, c, b]).map(({ id }) => id), ['b', 'a', 'c']);
  assert.equal(lightsText([a, b]).text, 'Heavier than normal on 1 way to traffic lights, the most on Kajaanintie');
  assert.equal(lightsText([a]).level, 0);
  assert.equal(lightsText([]), null);
});

test('silent lights, impossible waits and unknown flows are left out', () => {
  const shapes = new Map(['old', 'odd', 'none', 'road', 'dim'].map((id) => [id, NORTHWARDS]));
  assert.deepEqual(normalizeLights([props('old', { measuredTime: '2023-06-21T16:09:45Z' }), props('odd', { giveWayDelay: 28542 }), props('none', { measuredTime: null }), props('road', { type: 'TmsStation' }), props('dim', { trafficFlow: 'TRAFFIC_FLOW_UNKNOWN' }), props('shapeless')], shapes, {}, NOW), []);
});

test('only the lights that a way goes through, in its own direction, one for each crossing', () => {
  const shapes = new Map([['a', NORTHWARDS], ['a2', NORTHWARDS], ['b', EASTWARDS]]);
  const lights = normalizeLights([props('a'), props('a2', { giveWayDelay: 30 }), props('b')], shapes, {}, NOW);
  const way = [{ lat: 65, lon: 25.47 }, { lat: 65.02, lon: 25.47 }];
  const passed = lightsOnWay(lineOf(way), lights);
  assert.deepEqual(passed.map(({ id }) => id), ['a2']);
  assert.ok(Math.abs(passed[0].at - 1112) < 5);
  assert.equal(waitsText(passed), 'One traffic light on the way in Oulu, now up to about 30 s of waiting.');
  assert.equal(waitsText([{ wait: 90 }, { wait: 40 }]), '2 traffic lights on the way in Oulu, now up to about 2 min of waiting in all.');
  assert.deepEqual(lightsOnWay(lineOf([...way].reverse()), lights), []);
});

test('the saved names are one or two streets', () => {
  const { lights } = JSON.parse(readFileSync(new URL('../data/oulu-lights.json', import.meta.url)));
  assert.ok(Object.keys(lights).length > 300);
  for (const names of Object.values(lights)) assert.ok(names.length <= 2 && names.some(Boolean) && names[0] !== names[1]);
});

test('a long wait is told in minutes', () => assert.deepEqual([89, 104, 120, 179].map((wait) => waitText({ wait })), ['wait about 89 s', 'wait about 1 min 40 s', 'wait about 2 min', 'wait about 3 min']));
