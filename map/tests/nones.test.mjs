import test from 'node:test';
import assert from 'node:assert/strict';
import { createNones } from '../js/nones.js';

const KEYS = ['cameras', 'traffic', 'boating'];
const make = (saved = []) => { const kept = []; return { nones: createNones(saved, (keys) => kept.push(keys)), kept }; };

test('empty sections leave their place together, not one by one', () => {
  const { nones, kept } = make();
  nones.tell('cameras', 'none');
  assert.equal(nones.isAway('cameras'), false);
  nones.tell('traffic', 'none');
  nones.tell('boating', 'something');
  nones.gather(KEYS, () => false);
  assert.deepEqual([nones.named(KEYS), kept], [['cameras', 'traffic'], [['cameras', 'traffic']]]);
});

test('a section with something to tell is back at once', () => {
  const { nones } = make(['cameras']);
  nones.tell('cameras', 'something');
  assert.equal(nones.isAway('cameras'), false);
});

test('one that has not answered yet is never named as empty, and does not stay out', () => {
  const { nones } = make(['cameras']);
  nones.tell('cameras', 'waiting');
  assert.deepEqual([nones.isAway('cameras'), nones.named(KEYS)], [true, []]);
  nones.gather(KEYS, () => false);
  assert.equal(nones.isAway('cameras'), false);
});

test('a section somebody has opened keeps its place', () => {
  const { nones } = make();
  nones.tell('cameras', 'none');
  nones.gather(KEYS, (key) => key === 'cameras');
  assert.equal(nones.isAway('cameras'), false);
});
