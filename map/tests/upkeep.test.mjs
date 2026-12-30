import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { hasOulu } from '../js/oulu.js';
import { normalizePaths, pathAge, sumPaths } from '../js/upkeep.js';

const NOW = Date.parse('2026-12-29T09:00:00Z');
const OULU = { lat: 65.0121, lon: 25.4651 };
const at = (hours) => new Date(NOW - hours * 3600000).toISOString();

test('the last work on each path, and paths without any', () => {
  const shapes = { a: [65.012, 25.46, 65.012, 25.47], b: [65.02, 25.46, 65.02, 25.48], c: [65.03, 25.46, 65.03, 25.47], far: [64.7, 25.4, 64.7, 25.5] };
  const events = [['a', 30], ['a', 2], ['a', 50], ['b', 40], ['far', 1], ['unknown', 1]].map(([geometryId, hours]) => ({ geometryId, measuredTime: at(hours) }));
  const paths = normalizePaths(events, shapes, OULU, 5000);
  assert.deepEqual(paths.map(({ id, time }) => [id, time && (NOW - time) / 3600000]), [['a', 2], ['b', 40], ['c', null]]);
  assert.ok(paths[0].distance < 20 && Math.abs(paths[0].metres - 470) < 10);
  assert.deepEqual(paths.map((path) => pathAge(path, NOW)[2]), ['under 6 h', 'under 3 days', 'none in 3 days']);
  const sum = sumPaths(paths, NOW);
  assert.deepEqual([sum.share, sum.latest], [25, NOW - 2 * 3600000]);
  assert.deepEqual(sumPaths([], NOW), { km: 0, share: 0, latest: null });
});

test('the saved shapes are in the region', () => {
  const shapes = JSON.parse(readFileSync(new URL('../data/oulu-paths.json', import.meta.url)));
  assert.ok(Object.keys(shapes).length > 1000);
  for (const flat of Object.values(shapes)) {
    assert.ok(flat.length >= 4 && flat.length % 2 === 0);
    for (let i = 0; i < flat.length; i += 2) assert.ok(hasOulu({ lat: flat[i], lon: flat[i + 1] }));
  }
  assert.deepEqual([OULU, { lat: 60.2, lon: 24.9 }].map(hasOulu), [true, false]);
});
