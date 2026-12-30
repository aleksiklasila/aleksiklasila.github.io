import test from 'node:test';
import assert from 'node:assert/strict';
import { readBackup, writeBackup } from '../js/backup.js';
import { changeTo, cleanSets, isShown, readySets, withSet } from '../js/layer-sets.js';
import { OVERLAYS } from '../js/switches.js';

const OULU = { lat: 65.012, lon: 25.468 };
const PARIS = { lat: 48.86, lon: 2.35 };

test('the ready sets hold what is known in the area', () => {
  const [driving, weather, outdoors] = readySets(OULU, 10000);
  assert.deepEqual(driving, { name: 'Driving', layers: ['cameras', 'stations', 'traffic', 'flow', 'roadcond'] });
  assert.ok(weather.layers.includes('radar') && outdoors.layers.includes('trails'));
  const away = readySets(PARIS, 10000);
  assert.ok(!away.some(({ name }) => name === 'Driving'), 'one layer is no set');
  assert.ok(away.find(({ name }) => name === 'Weather').layers.includes('rainWorld'));
  for (const { layers } of [...readySets(OULU, 1000), ...away]) assert.ok(layers.every((key) => OVERLAYS[key]));
});

test('choosing one turns off the rest, but not one’s own things', () => {
  const on = new Set(['cameras', 'places', 'notes', 'team']);
  assert.deepEqual(changeTo({ layers: ['cameras', 'radar'] }, on), { off: ['places'], on: ['radar'] });
  assert.ok(isShown({ layers: ['places', 'cameras'] }, on, 'osm'));
  assert.ok(!isShown({ layers: ['places', 'cameras'], base: 'satellite' }, on, 'osm'));
  assert.ok(!isShown({ layers: ['cameras'] }, on, 'osm'));
});

test('own sets are cleaned, replaced by name, limited, and in the backup file', () => {
  assert.deepEqual(cleanSets([{ name: ' Walk ', layers: ['places', 'places', 'gone', 'notes'], base: 'gone' }, { name: '' }, null, 'x']), [{ name: 'Walk', layers: ['places'] }]);
  assert.deepEqual(cleanSets('x'), []);
  const one = withSet([], { name: 'Walk', layers: ['places'], base: 'osm' });
  assert.deepEqual(withSet(one, { name: 'walk', layers: ['radar'] }), [{ name: 'walk', layers: ['radar'] }]);
  const full = Array.from({ length: 12 }, (_, i) => ({ name: `${i}`, layers: ['places'] }));
  assert.equal(withSet(full, { name: 'more', layers: ['places'] }), null);
  assert.equal(withSet([], { name: '  ', layers: ['places'] }), null);
  assert.deepEqual(readBackup(writeBackup({ saved: [], notes: [], route: { points: [] }, layerSets: one })).layerSets, one);
});
