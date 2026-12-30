import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanStrengths, isPicture, usualStrength } from '../js/strengths.js';

test('only pictures over the map have a strength', () => {
  assert.deepEqual(['radar', 'clouds', 'scene', 'cameras', 'places'].map(isPicture), [true, true, true, false, false]);
  assert.deepEqual(['radar', 'clouds', 'hiking', 'scene'].map(usualStrength), [0.6, 0.65, 1, 1]);
});

test('kept strengths are cleaned, and the usual one is not kept', () => {
  assert.deepEqual(cleanStrengths({ radar: 0.3, clouds: 0.65, steep: 0, hiking: '1', gone: 0.5, scene: 0.5, fires: 2 }), { radar: 0.3, scene: 0.5 });
  assert.deepEqual([cleanStrengths(null), cleanStrengths('x')], [{}, {}]);
});
