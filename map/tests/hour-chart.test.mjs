import test from 'node:test';
import assert from 'node:assert/strict';
import { describeHour, range, runs, summary } from '../js/hour-chart.js';
import { compassPoint } from '../js/util.js';

const hour = (h, more) => ({ time: `2026-12-29T${String(h).padStart(2, '0')}:00`, temp: 1, wind: 3, gust: 7, from: 225, rain: 0, rainChance: 10, cloud: 80, isDay: h > 9 && h < 15, ...more });

test('hours in a row become one stretch', () => {
  const hours = [8, 9, 10, 11, 14, 15, 16].map((h) => hour(h));
  assert.deepEqual(runs(hours, (h) => !h.isDay), [[0, 1], [5, 6]]);
  assert.deepEqual(runs(hours, () => false), []);
});

test('an axis holds all values, and small changes do not look large', () => {
  assert.deepEqual(range([1.2, 1.9, null], 6), [-1, 5]);
  assert.deepEqual(range([-12.5, 3.1], 6), [-13, 4]);
  assert.deepEqual(range([0, 0.2], 2, 0), [0, 2]);
  assert.deepEqual(range([4, 11.2], 8, 0), [0, 12]);
  assert.equal(range([null, undefined], 6), null);
});

test('the period in one sentence', () => {
  const hours = [hour(1, { temp: -2.4 }), hour(2, { temp: 3.6, gust: 14.2 }), hour(3, { rain: 1.25 })];
  assert.equal(summary(hours), '-2 °C at 01:00 to 4 °C at 02:00, strongest gust 14 m/s at 02:00, 1.3 mm of rain or snow');
  assert.equal(summary([hour(1, { gust: null, rain: 0 }), hour(2, { gust: null, wind: 5 })]), '1 °C all through, strongest wind 5 m/s at 02:00, no rain or snow');
  assert.equal(summary([hour(1, { temp: -0.3 }), hour(2, { temp: 1.6 })]).split(',')[0], '0 °C at 01:00 to 2 °C at 02:00');
  assert.equal(summary([{ time: '2026-12-29T01:00' }]), '');
});

test('one hour in words leaves out what the forecast does not have', () => {
  assert.equal(describeHour(hour(10)), '1.0 °C, wind 3 m/s from the south-west, gusts 7, 0.0 mm (10 %), cloud 80 %');
  assert.equal(describeHour({ time: 'x', temp: 2, wind: null }), '2.0 °C');
  assert.deepEqual([0, 22, 23, 338, 360, 202.4].map(compassPoint), ['north', 'north', 'north-east', 'north', 'north', 'south']);
});
