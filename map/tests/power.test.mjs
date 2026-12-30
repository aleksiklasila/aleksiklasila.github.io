import assert from 'node:assert/strict';
import test from 'node:test';
import { ahead, cents, cheapest, span, toHours } from '../js/power.js';

const quarter = (at, euros) => ({ DateTime: at, PriceWithTax: euros });
const hour = (n, price) => ({ time: n * 3600000, day: n < 24 ? '2026-12-29' : '2026-12-30', clock: `${String(n % 24).padStart(2, '0')}:00`, price });

test('quarters become hours in cents, also when the clocks are turned back', () => {
  const hours = toHours([0, 15, 30, 45].map((minute, i) => quarter(`2026-12-29T17:${String(minute).padStart(2, '0')}:00+02:00`, 0.1 + i * 0.02)));
  assert.deepEqual(hours.map((one) => [new Date(one.time).toISOString(), one.day, one.clock, +one.price.toFixed(3)]), [['2026-12-29T15:00:00.000Z', '2026-12-29', '17:00', 13]]);
  assert.equal(toHours([quarter('2026-10-25T03:00:00+03:00', 0.1), quarter('2026-10-25T03:00:00+02:00', 0.2)]).length, 2);
  assert.equal(toHours([quarter('2026-12-29T17:00:00+02:00', null)]).length, 0);
});

test('the present hour comes first, and old prices are not taken for new ones', () => {
  const hours = [hour(1, 1), hour(2, 2), hour(3, 3)];
  assert.deepEqual(ahead(hours, 2.5 * 3600000).map((one) => one.price), [2, 3]);
  assert.deepEqual(ahead(hours, 9 * 3600000), []);
});

test('the cheapest hours are in a row, over midnight and below zero too', () => {
  const hours = [5, 4, 3, -1, -2, 0, 6].map((price, i) => hour(21 + i, price));
  const best = cheapest(hours);
  assert.deepEqual([best.price, span(best.from, best.to, '2026-12-29')], [-1, '00:00–03:00 tomorrow']);
  assert.equal(cheapest([hour(1, 1), hour(2, 1), hour(4, 1)]), null, 'a gap is no row');
  assert.equal(span(hour(23, 1), hour(23, 1), '2026-12-29'), '23:00–00:00');
  assert.deepEqual([cents(5.38), cents(-0.01), cents(-1.2)], ['5.4 c', '0.0 c', '-1.2 c']);
});
