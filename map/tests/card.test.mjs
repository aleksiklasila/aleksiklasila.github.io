import test from 'node:test';
import assert from 'node:assert/strict';
import { moveFor } from '../js/card.js';

const size = { x: 390, y: 700 };
test('the map stays where it is when the spot is in sight above the card', () => assert.deepEqual(moveFor({ x: 200, y: 300 }, size, 200), [0, 0]));
test('a spot under the card moves up, one at the edges moves in', () => {
  assert.deepEqual(moveFor({ x: 200, y: 600 }, size, 200), [0, 134]);
  assert.deepEqual(moveFor({ x: 10, y: 10 }, size, 200), [-26, -30]);
  assert.deepEqual(moveFor({ x: 380, y: 300 }, size, 200), [54, 0]);
});
test('a card that leaves almost no room keeps the spot at the top', () => assert.deepEqual(moveFor({ x: 200, y: 60 }, { x: 390, y: 200 }, 180), [0, 20]));
