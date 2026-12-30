import assert from 'node:assert/strict';
import { test } from 'node:test';
import { unlikeDate } from '../js/compare.js';
import { clearestPerMonth } from '../js/media.js';
import { readShare, writeShare } from '../js/share.js';

const scene = (id, time, cloud = 5) => ({ id, time, cloud });

test('the other date comes from the opposite time of year, over New Year too', () => {
  const first = scene('jan', '2026-01-10');
  const list = [first, scene('dec', '2025-12-20'), scene('apr', '2026-04-02'), scene('jul', '2026-07-05', 8), scene('jul2', '2025-07-05', 2)];
  assert.equal(unlikeDate(list, first).id, 'jul2');
  assert.equal(unlikeDate([first, list[1]], first).id, 'dec');
  assert.equal(unlikeDate([first], first), null);
});

test('one clear picture per month, without the months of the newest', () => {
  const past = [scene('a', '2026-11-27', 1), scene('b', '2026-10-21', 0), scene('c', '2026-10-07', 2), scene('d', '2026-06-29', 3)];
  assert.deepEqual(clearestPerMonth(past, [scene('n', '2026-11-26')]).map((s) => s.id), ['b', 'd']);
});

test('a link carries the comparison', () => {
  assert.deepEqual(readShare(`#${writeShare({ compare: '35.S2A_34VFM_20260629_0_L2A' })}`).compare, { right: 'S2A_34VFM_20260629_0_L2A', at: 0.35 });
  assert.equal(readShare('#x=abc').compare, null);
  assert.equal(readShare('#x=20.<b>').compare, null);
  assert.equal(writeShare({ compare: null }), '');
});
