import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextInDirection } from '../js/pins.js';

const spots = [{ x: 0, y: 0 }, { x: 50, y: 5 }, { x: 30, y: 40 }, { x: -20, y: 0 }, { x: 0, y: -90 }];
const go = (direction, from = spots[0]) => nextInDirection(from, spots, direction);

test('an arrow key goes to the nearest pin in that direction', () => {
  assert.equal(go([1, 0]), 1);
  assert.equal(go([-1, 0]), 3);
  assert.equal(go([0, 1]), 2);
  assert.equal(go([0, -1]), 4);
});

test('nothing in that direction, and pins straight to the side do not count', () => {
  assert.equal(go([-1, 0], spots[3]), -1);
  assert.equal(nextInDirection({ x: 0, y: 0 }, [{ x: 2, y: 80 }], [1, 0]), -1);
  assert.equal(nextInDirection({ x: 0, y: 0 }, [{ x: 0, y: 0 }], [1, 0]), -1);
});
