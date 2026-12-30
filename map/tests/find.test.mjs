import assert from 'node:assert/strict';
import test from 'node:test';
import { ACTIVITIES, DATA_OVERLAYS, FEATURE_WORDS, PLACE_CATEGORIES, PLACE_WORDS, SHORTCUTS, TILE_OVERLAYS } from '../js/config.js';
import { exactFirst, findFeatures, findThings, isNamed } from '../js/find.js';
import { coordinates } from '../js/report.js';
import { LAYOUT } from '../js/panel.js';
import { direction } from '../js/util.js';

const items = [{ label: 'Road cameras', words: FEATURE_WORDS.cameras }, { label: 'Road conditions', words: FEATURE_WORDS.roadcond }, { label: 'Radio', words: FEATURE_WORDS.radio }, { label: 'Lakes and rivers', words: FEATURE_WORDS.lakes }, { label: 'Broad view' }];
const find = (text) => findFeatures(text, items).map((item) => item.label);

test('features are found by name, keyword and in Finnish', () => {
  assert.deepEqual(find('road'), ['Road cameras', 'Road conditions', 'Broad view']);
  assert.deepEqual(find('kelikam'), ['Road cameras']);
  assert.deepEqual(find('JÄÄ'), ['Lakes and rivers']);
  assert.deepEqual(find('rivers'), ['Lakes and rivers']);
  assert.deepEqual([find('r'), find('  '), find('zzz')], [[], [], []]);
});

test('directions, and coordinates as paper maps have them', () => {
  const center = { lat: 60.29, lon: 24.56 };
  assert.deepEqual([[60.4, 24.56], [60.29, 24.7], [60.2, 24.56], [60.29, 24.4], [60.34, 24.66]].map(([lat, lon]) => direction(center, { lat, lon })), ['north', 'east', 'south', 'west', 'north-east']);
  assert.match(coordinates(center), /^60\.29000, 24\.56000 \(ETRS-TM35FIN N 66\d{5}, E 36\d{4}\)$/);
  assert.equal(coordinates({ lat: 52.5, lon: 13.4 }), '52.50000, 13.40000');
});

test('things in the area: by name, by kind, also in Finnish, nearest first', () => {
  const place = (name, category, distance) => ({ name, kind: PLACE_CATEGORIES[category].one, words: PLACE_WORDS[category], distance });
  const things = [place('Holma-Saarijärven laavu', 'shelter', 3400), place('', 'shelter', 900), place('Barbecue Hut', 'shelter', 670), place('Haukkalampi', 'swim', 2800), place('Haukkalammen pysäköinti', 'parking', 2900), place('', 'toilet', 60)];
  const found = (text) => findThings(text, things).map((thing) => thing.distance);
  assert.deepEqual(found('laavu'), [670, 900, 3400]);
  assert.deepEqual(found('saarijarven'), [3400]);
  assert.deepEqual(found('haukka pysäk'), [2900]);
  assert.deepEqual(found('haukkalampi'), [2800]);
  assert.deepEqual([found('nearest toilet'), found('Lähin vessa'), found('wc')], [[60], [60], []]);
  assert.deepEqual([found('nearest'), found('zzz')], [[], []]);
  assert.equal(findThings('laavu', things, 2).length, 2);
  const beaches = [place('Epävirallinen uimaranta', 'swim', 100), place('Rallikeskus', 'shelter', 900)];
  assert.deepEqual(findThings('ralli', beaches).map((thing) => [thing.distance, thing.inside]), [[900, false], [100, true]]);
});

test('every shortcut leads somewhere, and every kind of place has other words', () => {
  const sections = Object.entries(LAYOUT).flatMap(([tab, list]) => list.map(([key]) => `${tab}/${key}`));
  const layers = Object.keys({ ...DATA_OVERLAYS, ...TILE_OVERLAYS }).map((key) => `layer/${key}`);
  for (const id of Object.values(SHORTCUTS).flat()) assert.ok(id.startsWith('do/') || sections.includes(id) || layers.includes(id), id);
  assert.deepEqual(Object.keys(ACTIVITIES).filter((key) => !SHORTCUTS[key]), []);
  assert.deepEqual(Object.keys(PLACE_CATEGORIES).filter((key) => !PLACE_WORDS[key]), []);
});

test('a phrase at the start of the search words is found too', () => {
  const items = [{ label: 'Back to the car', words: 'missa auto on parkissa' }];
  assert.equal(findFeatures('missä auto on', items).length, 1);
  assert.equal(findFeatures('auto on', items).length, 1);
  assert.equal(findFeatures('uto on', items).length, 0);
});

test('another name for a feature counts as its name', () => {
  const [first] = findFeatures('Koti', [{ label: 'Kotipizza' }, { label: 'Take me home', aka: ['koti'] }]);
  assert.deepEqual([first.label, first.rank], ['Take me home', 0]);
});

test('no search words are lost to a second entry with the same key', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../js/config.js', import.meta.url), 'utf8');
  for (const name of ['FEATURE_WORDS', 'LAYER_WORDS', 'PLACE_WORDS']) {
    const start = source.indexOf(`export const ${name} = {`);
    const keys = [...source.slice(start, source.indexOf('};', start)).replace(/'(?:[^'\\]|\\.)*'/g, "''").matchAll(/(\w+):/g)].map(([, key]) => key);
    assert.ok(keys.length > 1, name);
    assert.deepEqual(keys.filter((key, i) => keys.indexOf(key) !== i), [], name);
  }
  assert.match(FEATURE_WORDS.saved, /vertaa alueita/);
  assert.match(FEATURE_WORDS.daily, /koulu/);
});

test('what has exactly the name that was typed comes first, bus stops after places', () => {
  const list = [['Nallikari Camping', 'Camp site'], ['Nallikarin kuntoilupaikka', 'Gym'], ['Nallikari', 'Bus stop, 3.3 km'], ['Nallikari', 'Beach']];
  assert.deepEqual(exactFirst('nallikari ', list, ([name, kind]) => ({ name, kind })).map(([name, kind]) => `${name} ${kind.split(' ')[0]}`),
    ['Nallikari Beach', 'Nallikari Bus', 'Nallikari Camping Camp', 'Nallikarin kuntoilupaikka Gym']);
  assert.ok(isNamed('Ähtäri', 'ähtäri') && !isNamed('raatti', 'Raatti E'));
});
