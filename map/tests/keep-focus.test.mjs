import assert from 'node:assert/strict';
import test from 'node:test';
import { sameOne } from '../js/keep-focus.js';

const node = (text, { id = '', tagName = 'BUTTON', label = null } = {}) => ({ id, tagName, textContent: text, getAttribute: () => label });

test('finds the button that stands for the one that was used', () => {
  const before = [node('Save'), node('Delete', { label: 'Delete A' }), node('Delete', { label: 'Delete B' }), node('', { id: 'name', tagName: 'INPUT' })];
  const after = [node('More'), ...before.map((old) => node(old.textContent, { id: old.id, tagName: old.tagName, label: old.getAttribute() }))];
  assert.equal(sameOne(before[2], before, after), after[3]);
  assert.equal(sameOne(before[3], before, after), after[4]);
  assert.equal(sameOne(before[3], before, after.slice(0, 4)), null);
  // Its name changed, but nothing else did: the one in its place.
  assert.equal(sameOne(before[0], before, [node('Saved'), ...after.slice(2)]).textContent, 'Saved');
  assert.equal(sameOne(before[0], before, [node('Undo')]), null);
  // Two of the same name are told apart by their order.
  const twins = [node('Open'), node('Open')];
  assert.equal(sameOne(twins[1], twins, [node('x'), node('Open'), node('Open')]).textContent, 'Open');
});
