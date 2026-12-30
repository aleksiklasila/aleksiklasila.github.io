import assert from 'node:assert/strict';
import test from 'node:test';
import { createGuide, problemWith, refreshLeg, stepText } from '../js/ride.js';

const at = (north, east = 0) => ({ lat: 60 + north / 111195, lon: 24 + east / 55597 });
const T = Date.parse('2026-12-29T06:00:00Z');
const min = (n) => T + n * 60000;
const stop = (name, north, minutes, track = '') => ({ id: name, name, ...at(north), time: min(minutes), track });
const zone = 'Europe/Helsinki';
/** 300 m on foot, a bus with three stops, 100 m on foot, a train, 200 m on foot. */
const trip = () => [
  { ride: false, mode: 'Walk', metres: 300, points: [at(-300), at(0)], turns: [], start: min(0), end: min(5), until: { name: 'Haltia' } },
  { ride: true, id: 'b', mode: 'Bus', line: '245', to: 'Espoo', zone, metres: 6000, points: [at(0), at(2000), at(4000), at(6000)], turns: [], start: min(6), end: min(15), late: null, from: { name: 'Haltia', track: '' }, until: { name: 'Espoo', track: '' }, stops: [stop('Haltia', 0, 6), stop('Mylly', 2000, 9), stop('Kauppa', 5400, 13), stop('Espoo', 6000, 15)] },
  { ride: false, mode: 'Walk', metres: 100, points: [at(6000), at(6000, 100)], turns: [], start: min(15), end: min(17), until: { name: 'Espoo' } },
  { ride: true, id: 't', mode: 'Train', line: 'U', to: 'Helsinki', zone, metres: 10000, points: [at(6000, 100), at(6000, 10100)], turns: [], start: min(20), end: min(30), late: 0, from: { name: 'Espoo', track: '2' }, until: { name: 'Helsinki', track: '' }, stops: [{ ...stop('Espoo', 6000, 20, '2'), ...at(6000, 100) }, { ...stop('Kera', 6000, 25), ...at(6000, 5100) }, { ...stop('Helsinki', 6000, 30), ...at(6000, 10100) }] },
  { ride: false, mode: 'Walk', metres: 200, points: [at(6000, 10100), at(6000, 10300)], turns: [], start: min(30), end: min(33), until: { name: 'END' } },
];
const here = (point, now, accuracy = 10) => ({ ...point, accuracy, seen: now });

test('a trip from door to door, by position', () => {
  const legs = trip();
  const guide = createGuide(legs);
  const see = (point, minutes) => { const now = min(minutes); return guide.update(here(point, now), now); };
  let step = see(at(-200), 1);
  assert.deepEqual([step.phase, Math.round(step.metres)], ['walk', 200]);
  assert.deepEqual(stepText(step, 'Home', min(1)), { title: 'Walk 200 m to Haltia', facts: 'Bus 245 to Espoo: 08:06 (timetable), in 5 min' });
  step = see(at(-20), 4);
  assert.equal(step.phase, 'wait');
  assert.match(stepText(step, 'Home', min(4)).title, /^Wait for Bus 245 to Espoo$/);
  assert.equal(see(at(150), 6).phase, 'wait');
  step = see(at(800), 7);
  assert.deepEqual([step.phase, step.stopsLeft, step.stop.name, step.off], ['ride', 3, 'Mylly', false]);
  step = see(at(5000), 13);
  assert.deepEqual([step.stopsLeft, step.off], [2, false]);
  step = see(at(5500), 14);
  assert.deepEqual([step.stopsLeft, step.off], [1, true]);
  assert.equal(stepText(step, 'Home', min(14)).title, 'Get off at the next stop: Espoo');
  step = see(at(5990), 15);
  assert.equal(step.phase, 'walk');
  assert.match(stepText(step, 'Home', min(15)).facts, /^Train U to Helsinki: track 2, 08:20 \(on time\), in 5 min$/);
  assert.equal(see(at(6000, 90), 17).phase, 'wait');
  step = see(at(6000, 7000), 26);
  assert.deepEqual([step.phase, step.stopsLeft, step.off], ['ride', 1, false]); // one stop left, but still minutes away
  assert.equal(see(at(6000, 8500), 28).off, true);
  assert.equal(see(at(6000, 10090), 30).phase, 'walk');
  assert.equal(stepText(guide.update(here(at(6000, 10290), min(33)), min(33)), 'Home', min(33)).title, 'You are there');
});

test('without a position it goes by the timetable', () => {
  const guide = createGuide(trip());
  assert.equal(guide.update(null, min(3)).phase, 'walk');
  const step = guide.update(null, min(9.5));
  assert.deepEqual([step.phase, step.guessed, step.stop.name], ['ride', true, 'Kauppa']);
  assert.equal(guide.update(null, min(14)).off, true);
  assert.equal(problemWith(trip(), guide.update(null, min(19)), min(19)), '');
  // Out in the open again: the real place counts.
  const now = min(24);
  assert.deepEqual([guide.update(here(at(6000, 5500), now), now).phase, guide.index], ['ride', 3]);
});

test('a late bus is waited for, and a wrong one is noticed', () => {
  const guide = createGuide(trip());
  const now = min(10);
  const step = guide.update(here(at(5), now), now);
  assert.deepEqual([step.phase, step.late], ['wait', true]);
  assert.equal(guide.update(here(at(1000), min(12)), min(12)).phase, 'ride');
  assert.equal(guide.update(here(at(1500, 3000), min(14)), min(14)).astray, true);
});

test('what goes wrong with the trip is told', () => {
  const legs = trip();
  const guide = createGuide(legs);
  const now = min(8);
  const riding = guide.update(here(at(1000), now), now);
  assert.equal(problemWith(legs, riding, now), '');
  assert.equal(problemWith(legs.with(1, { ...legs[1], end: min(22) }), riding, now), 'You may miss Train U at 08:20.');
  assert.equal(problemWith(legs.with(3, { ...legs[3], cancelled: true }), riding, now), 'Train U at 08:20 is cancelled.');
  const slow = createGuide(legs).update(here(at(-300), min(4)), min(4));
  assert.equal(problemWith(legs, slow, min(4)), 'You may miss Bus 245 at 08:06.');
  assert.equal(problemWith(legs, createGuide(legs).update(here(at(-300), min(1)), min(1)), min(1)), '');
});

test('newer times are put into the ride', () => {
  const [, bus] = trip();
  const one = (id, planned, now, more) => ({ stopId: id, scheduledDeparture: new Date(min(planned)).toISOString(), departure: new Date(min(now)).toISOString(), arrival: new Date(min(now)).toISOString(), ...more });
  const data = { legs: [{ realTime: true, from: one('First', 0, 3), intermediateStops: [one('Haltia', 6, 9), one('Mylly', 9, 12, { track: '4' })], to: one('Espoo', 15, 18) }] };
  const leg = refreshLeg(bus, data);
  assert.deepEqual([leg.start, leg.end, leg.late, leg.cancelled, leg.stops[1].track, leg.stops[2].time], [min(9), min(18), 3, false, '4', min(13)]);
  assert.equal(refreshLeg(bus, { legs: [{ ...data.legs[0], to: one('Espoo', 15, 18, { cancelled: true }) }] }).cancelled, true);
  assert.equal(refreshLeg(bus, {}), bus);
});
