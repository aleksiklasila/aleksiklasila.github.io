import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { LAYOUT } from '../js/panel.js';
import { howFar } from '../js/reveal.js';

const view = { top: 500, bottom: 800 };
test('what opens below the edge comes into sight', () => {
  assert.equal(howFar({ top: 756, from: 796 }, 60, view), 62);
});
test('nothing moves when it is in sight already, or when nothing was added', () => {
  assert.equal(howFar({ top: 520, from: 560 }, 100, view), 0);
  assert.equal(howFar({ top: 756, from: 796 }, 0, view), 0);
});
test('of something long a part is shown, and what was pressed stays in sight', () => {
  assert.equal(howFar({ top: 756, from: 796 }, 2000, view), 176);
  assert.equal(howFar({ top: 510, from: 790 }, 2000, view), 4);
});

test('every list that opens belongs to a section, which it draws again', () => {
  const folder = new URL('../js/', import.meta.url);
  const sections = new Set(Object.values(LAYOUT).flat().map(([key]) => key));
  for (const file of readdirSync(folder)) {
    for (const [, key] of readFileSync(new URL(file, folder), 'utf8').matchAll(/\b(?:shortL|l)ist\('(\w+)',/g)) assert.ok(sections.has(key), `${file}: ${key}`);
  }
});
