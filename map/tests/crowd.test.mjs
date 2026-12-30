import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KINDS, describe, stepAside } from '../js/crowd.js';

test('a counter says what it holds, and its ring shows every kind', () => {
  const mixed = describe({ stop: 1, place: 199 });
  assert.equal(mixed.total, 200);
  assert.equal(mixed.text, '199 places, 1 stop');
  const [place, stop] = mixed.ring.split(', ');
  assert.ok(place.startsWith('#a7e08a 0deg') && stop.startsWith('#ffffff') && stop.endsWith('360deg'));
  const [, from] = stop.match(/ (\d+)deg/);
  assert.ok(360 - from >= 30, 'one stop among many can still be seen');
  assert.equal(describe({ camera: 2 }).ring, '#8bb8ff 0deg 360deg');
  assert.equal(describe({ rental: 2, event: 1 }).text, '1 event, 2 bikes and scooters');
});

test('every kind that is made has a name and a colour', () => {
  const source = readFileSync(new URL('../js/layers.js', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const kinds = [...source.matchAll(/createCrowd\('(\w+)'\)/g), ...app.matchAll(/createMovingLayer\('(\w+)',.*, true\);/g)].map(([, kind]) => kind);
  assert.ok(kinds.length > 8);
  assert.deepEqual(kinds.filter((kind) => !KINDS[kind]), []);
});

test('labels step aside for pins and for each other, and stay where nothing is in the way', () => {
  const label = { x: 100, y: 100, w: 40, h: 18 };
  const pin = { x: 100, y: 100, w: 28, h: 28 };
  assert.deepEqual(stepAside([label], []), [[0, 0]]);
  assert.deepEqual(stepAside([label], [{ ...pin, x: 300 }]), [[0, 0]]);
  assert.deepEqual(stepAside([label], [pin]), [[0, -26]]);
  const [first, second] = stepAside([label, { ...label }], [pin]);
  assert.notDeepEqual(first, second);
  // Pins on all sides: the least covered place, never far away.
  const crowd = [-40, 0, 40].flatMap((x) => [-26, 0, 26].map((y) => ({ ...pin, x: 100 + x, y: 100 + y })));
  assert.ok(stepAside([label], crowd)[0].every((step) => Math.abs(step) < 40));
});
