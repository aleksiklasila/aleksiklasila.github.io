import assert from 'node:assert/strict';
import { test } from 'node:test';
import { curveStep, sampleGrid, traceCurves } from '../js/contours.js';
import { searchContent } from '../js/packs.js';

const trace = (heightAt, step = 5) => { const lines = []; traceCurves(sampleGrid(heightAt, 0, 0, 4), step, (...line) => lines.push(line)); return lines; };

test('a slope gives straight, evenly spaced curves', () => {
  // Rises 0.1 m per terrain pixel to the east: 4 terrain pixels per cell, 2 screen pixels per cell.
  const lines = trace((x) => 1 + (x + 0.5) * 0.1);
  assert.deepEqual([...new Set(lines.map(([level]) => level))], [5, 10, 15, 20, 25, 30, 35, 40, 45, 50]);
  for (const [level, x1, , x2, , gap] of lines) {
    for (const x of [x1, x2]) assert.ok(Math.abs(x - (level + 0.05 - 1) / 0.1 / 2) < 0.05, `${level}: ${x}`);
    assert.ok(Math.abs(gap - 25) < 0.1);
  }
  // Each curve runs the whole way down.
  assert.equal(lines.filter(([level]) => level === 20).length, 128);
});

test('flat water has no curves, not even at a round height, and missing heights leave a gap', () => {
  assert.equal(trace(() => 25).length, 0);
  assert.equal(trace(() => 0).length, 0);
  const lines = trace((x) => (x < 256 ? 1 + x * 0.1 : NaN));
  assert.ok(lines.length > 0 && lines.every(([, x1, , x2]) => Math.max(x1, x2) <= 128));
});

test('a hill gives a closed ring', () => {
  const lines = trace((x, y) => 12 - Math.hypot(x - 256, y - 256) / 40, 10);
  const ends = lines.flatMap(([, x1, y1, x2, y2]) => [[x1, y1], [x2, y2]]);
  assert.ok(lines.length > 40);
  // Every end of a piece touches exactly one other.
  for (const end of ends) assert.equal(ends.filter((other) => Math.hypot(other[0] - end[0], other[1] - end[1]) < 0.01).length, 2);
});

test('curves get closer as the map does', () => {
  assert.deepEqual([9, 10, 12, 13, 14, 17].map(curveStep), [null, 50, 20, 10, 5, 5]);
});

test('names in a saved area: whole names first, accents do not matter', () => {
  const content = { names: [{ name: 'Mustalampi', kind: 'locality', lat: 1, lon: 2 }], water: [{ name: 'Iso Mustajärvi', box: { south: 1, north: 3, west: 4, east: 6 } }], places: { places: [{ name: 'Mustajärven laavu', category: 'shelter', lat: 5, lon: 6 }, { name: '', category: 'shelter' }] }, lipas: null };
  assert.deepEqual(searchContent(content, 'mustaja').map(({ title }) => title), ['Mustajärven laavu', 'Iso Mustajärvi']);
  assert.deepEqual([searchContent(content, 'iso mustajarvi')[0].lat, searchContent(content, 'iso mustajarvi')[0].name], [2, 'Iso Mustajärvi, water']);
  assert.deepEqual(searchContent(content, 'x'), []);
});
