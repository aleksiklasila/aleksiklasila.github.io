import assert from 'node:assert/strict';
import test from 'node:test';
import { calm, createFolds } from '../js/folds.js';
import { LAYOUT } from '../js/panel.js';

const make = (saved = { closed: [], opened: [] }) => { const kept = []; return { folds: createFolds(saved, (now) => kept.push(now)), kept }; };

test('every tab starts with something open, and the rest is one line each', () => {
  const { folds } = make();
  for (const [tab, sections] of Object.entries(LAYOUT)) {
    assert.equal(folds.isFolded(sections[0][0]), false, tab);
    const open = sections.filter(([key]) => !folds.isFolded(key));
    assert.ok(tab === 'team' || open.length <= 2, `${tab}: ${open.map(([key]) => key)}`);
  }
});

test('a folded line says what its section says', () => {
  const { folds } = make();
  assert.equal(folds.say('lightning', '', false), 'loading…');
  assert.equal(folds.say('lightning', calm('none within 100 km'), false), 'none within 100 km');
  assert.equal(folds.say('lightning', '12', false), '12');
  assert.equal(folds.say('about', '', false), '');
});

test('what could not be read never looks quiet', () => {
  const { folds } = make();
  assert.equal(folds.say('radiation', '', true), 'did not load');
  assert.equal(folds.say('radiation', calm('usual'), true), 'did not load');
  assert.equal(folds.say('posts', '', true), 'did not load');
});

test('a heading stands out when something is up, and not for a mere count', () => {
  const { folds } = make();
  assert.equal(folds.isLoud('lightning', calm('none within 100 km'), false), false);
  assert.equal(folds.isLoud('lightning', '', false), false, 'still loading');
  assert.equal(folds.isLoud('lightning', '12', false), true);
  assert.equal(folds.isLoud('radiation', '', true), true);
  assert.equal(folds.isLoud('cameras', '38', false), false);
});

test('a choice is kept, but folding a section again is none', () => {
  const { folds, kept } = make();
  folds.turn('lightning');
  assert.deepEqual([folds.isFolded('lightning'), kept.at(-1)], [false, { closed: [], opened: ['lightning'] }]);
  folds.turn('lightning');
  assert.deepEqual([folds.isFolded('lightning'), kept.at(-1)], [true, { closed: [], opened: [] }]);
  folds.turn('hazards');
  assert.deepEqual([folds.isFolded('hazards'), kept.at(-1)], [true, { closed: ['hazards'], opened: [] }]);
});

test('a link opens a folded section for this visit only', () => {
  const { folds, kept } = make({ closed: ['route'], opened: [] });
  folds.open('route');
  folds.open('about');
  assert.deepEqual([folds.isFolded('route'), folds.isFolded('about'), kept.length], [false, false, 0]);
  folds.turn('about');
  assert.equal(folds.isFolded('about'), true);
});

test('a lead can rest while its tab is for something else, and still opens when asked for', () => {
  const { folds } = make();
  folds.rest('directions', true);
  assert.equal(folds.isFolded('directions'), true);
  folds.open('directions');
  assert.equal(folds.isFolded('directions'), false);
  const other = make().folds;
  other.rest('directions', true);
  other.rest('directions', false);
  assert.equal(other.isFolded('directions'), false);
});
