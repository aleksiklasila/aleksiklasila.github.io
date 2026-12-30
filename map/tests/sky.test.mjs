import assert from 'node:assert/strict';
import test from 'node:test';
import { dayLabel } from '../js/conditions.js';
import { skyOf, skyNow, skyOfDay, withRadar } from '../js/sky.js';

const T = Date.UTC(2026, 11, 29, 16);
const HOUR = 3600000;

test('the sky of an hour, by what falls and by the clouds', () => {
  assert.deepEqual([[0, 10], [0, 50], [0, 100]].map(([rain, cloud]) => skyOf({ rain, cloud, temp: 1 }).name), ['sunny', 'partly cloudy', 'cloudy']);
  assert.deepEqual(skyOf({ rain: 0, cloud: 0, isDay: false }), { kind: 'clear', night: true, plenty: false, name: 'clear' });
  assert.deepEqual([5, 1, -4].map((temp) => skyOf({ rain: 0.4, cloud: 10, temp }).kind), ['rain', 'mixed', 'snow']);
  assert.equal(skyOf({ rain: 2, temp: 5 }).plenty, true);
  assert.equal(skyOf({ rain: 0, cloud: null }), null, 'not known is not the same as clear');
  assert.equal(skyOf({ rain: null, cloud: undefined }), null);
});

test('the sky of a day', () => {
  const day = (more) => Array.from({ length: 24 }, (_, i) => ({ time: `2026-12-30T${String(i).padStart(2, '0')}:00`, rain: 0, cloud: i < 7 ? 100 : 10, temp: -3, ...more(i) }));
  assert.equal(skyOfDay(day(() => ({}))).kind, 'clear', 'clouds of the night do not count');
  assert.equal(skyOfDay(day((i) => ({ rain: i === 9 ? 0.4 : 0 }))).kind, 'clear', 'a few flakes do not make a snowy day');
  assert.equal(skyOfDay(day((i) => ({ rain: i > 8 && i < 14 ? 0.4 : 0 }))).name, 'snow');
  assert.equal(skyOfDay(day((i) => ({ rain: i > 8 && i < 14 ? 0.4 : 0, temp: i < 11 ? -1 : 4 }))).name, 'rain or snow');
  assert.equal(skyOfDay(day(() => ({ cloud: null }))), null);
});

test('the radars decide for the hours that they cover to the end', () => {
  const hours = [0, 1, 2].map((i) => ({ t: T + i * HOUR, rain: 0.5 }));
  const steps = Array.from({ length: 20 }, (_, i) => ({ t: T + 20 * 60000 + i * 300000, rate: i < 8 ? 0 : 1.2 }));
  assert.deepEqual(withRadar(hours, steps).map((hour) => hour.rain.toFixed(1)), ['0.0', '1.2', '0.5'], 'the third hour is only begun');
  const pour = [{ t: hours[0].t, rate: 6 }, { t: hours[0].t + 300000, rate: 6 }];
  assert.equal(withRadar([{ ...hours[0], rain: 0 }], pour)[0].rain, 1, 'what falls in the part that is seen');
  assert.equal(withRadar(hours, []), hours);
});

test('late in the evening the forecast begins with tomorrow, and the days keep their names', () => {
  assert.deepEqual(['2026-12-29', '2026-12-30', '2026-12-31'].map((date) => dayLabel(date, '2026-12-29')), ['Today', 'Tomorrow', 'Thu 31 Dec']);
  assert.equal(dayLabel('2027-01-01', '2026-12-31'), 'Tomorrow');
});

test('the picture for now comes from the radars when the forecast begins later', () => {
  const [now, minute] = [Date.parse('2026-12-29T21:05Z'), 60000];
  const hours = [{ t: Date.parse('2026-12-29T22:00Z'), temp: 1, rain: 0.4, cloud: 100, isDay: false }];
  const steps = Array.from({ length: 18 }, (_, i) => ({ t: now + i * 5 * minute, rate: 0 }));
  assert.equal(skyNow(hours, steps, now).kind, 'cloudy');
  assert.notEqual(skyNow(hours, [], now).kind, 'cloudy');
});

test('the picture for now shows what falls this minute, not the mean of the hour', () => {
  const now = Date.parse('2026-12-29T23:50Z');
  const hours = [{ t: Date.parse('2026-12-30T00:00Z'), temp: 0.7, rain: 0, cloud: 100, isDay: false }];
  const steps = Array.from({ length: 18 }, (_, i) => ({ t: now + i * 300000, rate: i < 3 ? 0.2 : 0 }));
  assert.equal(skyNow(hours, steps, now).kind, 'mixed');
  assert.equal(skyNow(hours, steps.map((step, i) => ({ ...step, rate: i < 3 ? 0 : 3 })), now).kind, 'cloudy', 'rain that is still to come');
});
