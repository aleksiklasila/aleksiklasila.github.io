import test from 'node:test';
import assert from 'node:assert/strict';
import { firstGood, lightText, rainText, wetWord } from '../js/brief.js';

const HOUR = 3600000;
const clock = (ms) => new Date(ms).toISOString().slice(11, 16);
const hours = (rain, temp = 5) => rain.map((mm, i) => ({ t: i * HOUR, rain: mm, temp }));

test('when it rains, in a few words', () => {
  const say = (rain, temp) => rainText(hours(rain, temp), clock);
  assert.equal(say([0, 0, 0.05]), 'dry for the next 3 hours');
  assert.equal(say([0, 0, 1, 2, 0, 0]), 'rain from 02:00 to 04:00');
  assert.equal(say([0, 1, 0, 1, 0, 0]), 'rain from 01:00 to 04:00', 'one dry hour is no break');
  assert.equal(say([1, 1, 0, 0], -3), 'snow until 02:00');
  assert.equal(say([1, 1, 1], 1), 'rain or snow for the next 3 hours');
  assert.equal(say([0, 0, 1]), 'rain from 02:00');
  assert.equal(say([0, null, 1]), null);
  assert.equal(say([]), null);
  assert.equal(wetWord([{ temp: null }]), 'rain or snow');
});

test('the light right now', () => {
  const at = (time, lat = 60.29) => lightText(Date.parse(time), { lat, lon: 24.56 }, 2 * HOUR, (ms) => clock(ms + 2 * HOUR), (h) => `${h.toFixed(1)} h`);
  assert.match(at('2026-12-29T03:00Z'), /^Dark until 08:3\d, sun up 09:2\d$/);
  assert.match(at('2026-12-29T07:00Z'), /^Light enough to see, sun up 09:2\d$/);
  assert.match(at('2026-12-29T10:20Z'), /^3\.0 h of sun left, sets 15:2\d$/);
  assert.match(at('2026-12-29T13:40Z'), /^Light enough to see until 16:\d\d$/);
  assert.match(at('2026-12-29T18:00Z'), /^Dark until 08:3\d tomorrow$/);
  assert.match(at('2026-12-28T22:30Z'), /^Dark until 08:3\d, sun up/, 'half past midnight there is already the next day');
  assert.match(at('2026-12-29T03:00Z', 69.9), /^Dark until \d\d:\d\d, and the sun stays down$/);
  assert.equal(at('2026-06-21T20:59Z', 69.9), 'The sun does not set');
  assert.equal(at('2026-12-21T10:00Z', 85), 'Dark all day');
  assert.equal(at('2026-06-21T21:30Z', 63), 'The sun is down, but it does not get dark');
});

test('the first good hours in a row', () => {
  assert.deepEqual(firstGood([1, 0, 1, 0, 0, 0, 2]), [3, 5]);
  assert.deepEqual(firstGood([1, 1, 0, 0]), [2, 3]);
  assert.deepEqual([firstGood([0, 1, 0]), firstGood([]), firstGood([1, 0, 1], 1)], [null, null, [1, 1]]);
});
