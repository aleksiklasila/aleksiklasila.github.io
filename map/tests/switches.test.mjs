import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTIVITIES, BASEMAPS, DEFAULT_LAYERS } from '../js/config.js';
import { OVERLAYS, factOf, lackOf, offered, keepUsed, shortName } from '../js/switches.js';

const OULU = { lat: 65.012, lon: 25.468 };
const PARIS = { lat: 48.86, lon: 2.35 };

test('cameras and temperature come first, and outside Finland what is known there', () => {
  const here = offered(new Set(DEFAULT_LAYERS), [], OULU, 10000);
  assert.deepEqual(here.slice(0, 4), ['cameras', 'stations', 'radar', 'places']);
  assert.ok(!DEFAULT_LAYERS.includes('places'), 'a map full of pins is for whoever asks for it');
  assert.ok(!here.includes('team') && !here.includes('grid'), 'the quiet ones are not offered for being on');
  const paris = offered(new Set(DEFAULT_LAYERS), [], PARIS, 10000);
  assert.ok(paris.includes('grid') && paris.includes('rainWorld') && !paris.includes('radar'));
  assert.ok(!paris.includes('cameras') && !paris.includes('stations'), 'on, but there is nothing to turn off here');
});

test('what is on gets a switch, and one that was used stays', () => {
  assert.ok(offered(new Set(['ships']), [], OULU, 10000).includes('ships'));
  const used = keepUsed([], 'ships');
  assert.ok(offered(new Set(), used, OULU, 10000).includes('ships'));
  assert.ok(!offered(new Set(), used, PARIS, 10000).includes('ships'));
  assert.deepEqual(keepUsed(used, 'cameras'), used, 'the usual ones need no remembering');
  assert.deepEqual(['a', 'b', 'c', 'd', 'e', 'f'].reduce(keepUsed, []), ['b', 'c', 'd', 'e', 'f']);
  assert.ok(offered(new Set(), ['gone'], OULU, 10000).every((key) => OVERLAYS[key]), 'a layer of an older version');
});

test('every name fits a switch, and no two are the same', () => {
  const names = Object.keys(OVERLAYS).map((key) => shortName(key));
  assert.ok(names.every((name) => name && name.length <= 24 && !name.includes('(')), names.join());
  assert.equal(new Set(names).size, names.length);
  assert.equal(shortName('stations', 'snow'), 'Snow depth');
});

test('each activity turns on layers that exist', () => {
  for (const { overlays } of Object.values(ACTIVITIES)) assert.ok(overlays.every((key) => OVERLAYS[key]));
  assert.ok(Object.keys(BASEMAPS).length > 4);
});

test('a switch tells what is there, and nothing when nobody has looked', () => {
  const at = Date.parse('2026-12-29T17:00:00Z');
  const near = (more) => ({ lat: 65.02, lon: 25.47, ...more });
  const ready = (data) => ({ state: 'ready', data });
  const sources = { cameras: ready([near(), near(), { ...PARIS }]), traffic: ready([]), stops: { state: 'loading', data: [near()] }, stations: ready([near({ air: null, wind: 3.6 }), near({ lat: 65.03, air: -0.4, wind: 1 })]) };
  const fact = (key, more) => factOf(key, sources, { center: OULU, radius: 10000, at, ...more });
  assert.deepEqual(['cameras', 'traffic', 'stops', 'stations', 'radar', 'winds', 'places', 'warnings', 'ice'].map((key) => fact(key)), ['2', '0', '', '0°', '', '', '', '', '']);
  assert.equal(fact('stations', { metric: 'wind' }), '4 m/s');
  assert.equal(fact('stations', { metric: 'snow' }), '');
  assert.deepEqual([fact('winds', { now: { wind: 4.2 } }), fact('grid', { now: { temp: -7.6 } }), fact('places', { places: 144 }), fact('warnings', { warnings: 0 })], ['4 m/s', '-8°', '144', '0']);
});

test('a layer that is on and draws nothing says why', () => {
  const ready = (data) => ({ state: 'ready', data });
  const far = { lat: 65.5, lon: 25.47 };
  const sources = { ice: ready([far]), stops: ready([]), articles: { state: 'error' }, trains: { state: 'loading' }, cameras: ready([OULU]), rescue: ready({ points: [] }), boating: ready({ warnings: [], faults: [far] }), places: ready({ places: [], airfields: [] }), military: ready([{ name: 'no point' }]) };
  const lack = (key) => lackOf(key, sources, { center: OULU, radius: 10000 });
  assert.deepEqual(['ice', 'stops', 'articles', 'trains', 'cameras', 'rescue', 'boating', 'airfields', 'military', 'radar'].map(lack), ['nearest 54 km', 'none here', 'did not load', '', '', 'none here', 'nearest 54 km', 'none here', '', '']);
});
