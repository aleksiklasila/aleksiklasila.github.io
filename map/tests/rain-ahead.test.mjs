import assert from 'node:assert/strict';
import test from 'node:test';
import { createRainWatch, firstWet, outdoors, rainAlong, rainWords, spotsAhead } from '../js/rain-ahead.js';

const NOW = Date.UTC(2026, 11, 29, 4);
const MIN = 60000;
const clock = (ms) => new Date(ms).toISOString().slice(11, 16);
const cast = (wetFrom, wetTo, time = NOW) => ({ time, temp: 5, steps: Array.from({ length: 22 }, (_, i) => ({ t: NOW + i * 5 * MIN, rate: i * 5 >= wetFrom && i * 5 < wetTo ? 0.5 : 0 })) });

test('where one will be', () => {
  const spots = spotsAhead(NOW, 1000, { metres: 4000, hours: 0.8 }, (metres) => ({ lat: metres, lon: 0 }));
  assert.deepEqual(spots.map((spot) => [spot.lat, (spot.t - NOW) / MIN]), [[1000, 0], [3500, 30]]);
  assert.equal(spotsAhead(NOW, 5000, { metres: 0, hours: 0 }, (metres) => ({ lat: metres, lon: 0 })).length, 1);
});

test('rain is read where one is at that time, not where one is now', () => {
  const [here, there] = [cast(0, 0), cast(30, 60)];
  const steps = rainAlong([{ t: NOW, nowcast: here }, { t: NOW + 30 * MIN, nowcast: there }], NOW);
  assert.equal(rainWords(steps, 5, clock, NOW).text, 'light rain from about 04:30 to 05:00');
  // It rains here later, but by then one is gone.
  assert.equal(rainWords(rainAlong([{ t: NOW, nowcast: cast(40, 80) }, { t: NOW + 30 * MIN, nowcast: here }], NOW), 5, clock, NOW).wet, false);
  assert.deepEqual([rainWords(steps, 5, clock, NOW).soon, rainWords(steps, 5, clock, NOW + 10 * MIN).soon], [false, true]);
});

test('no radar further on is not called dry', () => {
  const steps = rainAlong([{ t: NOW, nowcast: cast(0, 0) }, { t: NOW + 60 * MIN, nowcast: null }], NOW);
  assert.match(rainWords(steps, 5, clock, NOW).text, /^dry until at least 04:(25|30)$/);
  assert.equal(rainWords(rainAlong([{ t: NOW, nowcast: null }], NOW), 5, clock, NOW).text, null);
});

const at = (lat) => ({ lat, lon: 24 });
const legs = [
  { ride: false, mode: 'Walk', from: { name: 'START' }, until: { name: 'Haltia' }, points: [at(60), at(60.01)], start: NOW, end: NOW + 5 * MIN },
  { ride: true, mode: 'Bus', from: { name: 'Haltia' }, until: { name: 'Espoo' }, points: [at(60.01), at(60.2)], start: NOW + 10 * MIN, end: NOW + 40 * MIN },
  { ride: true, mode: 'Train', from: { name: 'Espoo' }, until: { name: 'Helsinki' }, points: [at(60.2), at(60.3)], start: NOW + 50 * MIN, end: NOW + 70 * MIN },
  { ride: false, mode: 'Walk', from: { name: 'Helsinki' }, until: { name: 'END' }, points: [at(60.3), at(60.31)], start: NOW + 70 * MIN, end: NOW + 80 * MIN },
];

test('on a bus trip only the time outdoors counts', () => {
  const out = outdoors(legs);
  assert.deepEqual(out.map((one) => [one.name, (one.t - NOW) / MIN, (one.end - NOW) / MIN]), [['Haltia', 0, 10], ['Espoo', 40, 50], ['Helsinki', 70, 80]]);
  assert.equal(outdoors(legs, 3).length, 1);
  const wet = (from, to) => firstWet(out.map((one) => ({ ...one, nowcast: cast(from, to) })), NOW);
  assert.equal(wet(15, 35), null, 'on the bus then');
  assert.deepEqual([wet(35, 90).place.name, clock(wet(35, 90).start)], ['Espoo', '04:40']);
});

test('the radars are asked seldom, and once for places that are close', async () => {
  let asked = 0;
  let fail = false;
  const watch = createRainWatch({ plan: (now) => [{ ...at(60), t: now }, { ...at(60.005), t: now }, { ...at(60.2), t: now }], changed() {}, read: async () => { asked++; if (fail) throw new Error('no'); return cast(0, 0); } });
  await watch.tick(NOW);
  assert.equal(asked, 2);
  await watch.tick(NOW + MIN);
  assert.equal(asked, 2);
  assert.ok(watch.at(at(60.21), NOW) && !watch.at(at(61), NOW));
  assert.equal(watch.at(at(60.2), NOW + 50 * MIN), null, 'too old');
  fail = true;
  await watch.tick(NOW + 6 * MIN);
  assert.deepEqual([asked, watch.state], [4, 'error']);
  assert.ok(watch.at(at(60.2), NOW + 6 * MIN), 'the earlier answer stays');
});
