import assert from 'node:assert/strict';
import test from 'node:test';
import { LOW, TABS, isFlick, nearest, putDown, thrown } from '../js/sheet.js';

const at = ({ state, height }) => `${state} ${Math.round(height)}`;

test('a sheet that is put down stays exactly there', () => {
  assert.deepEqual([130, 214, 333, 420, 611].map((height) => at(putDown(height, 700))), ['half 130', 'half 214', 'half 333', 'half 420', 'half 611']);
});
test('only at the very ends it goes all the way', () => {
  assert.deepEqual([690, 60, 95].map((height) => at(putDown(height, 700))), ['full 700', `map ${LOW}`, `half ${TABS}`]);
});
test('letting go while still moving a little is not a flick', () => {
  assert.deepEqual([[0.3, 200], [0.3, 1500], [0.7, 1500], [-0.9, 900], [0.6, 150], [-1.4, 900]].map((one) => isFlick(...one)), [false, false, false, false, true, true]);
});
test('a flick takes it to the next resting place that way', () => {
  const go = (height, up, from = 'half') => at(thrown(height, up, 700, 200, from));
  assert.deepEqual([go(385, true), go(385, false), go(600, false), go(200, true), go(200, false), go(700, false, 'full')], ['full 700', 'map 48', 'half 385', 'half 385', 'map 48', 'half 385']);
  assert.equal(go(80, true, 'map'), 'half 200', 'back up from the strip: where it was last put');
});
test('set to snap, it goes to the nearest of three heights', () => {
  assert.deepEqual([60, 300, 480, 640].map((height) => at(nearest(height, 700))), ['map 48', 'half 385', 'half 385', 'full 700']);
});
