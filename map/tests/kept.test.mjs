import assert from 'node:assert/strict';
import test from 'node:test';
import { canKeep, cleanRides, myRides, rideKey, ridesHere, toggleRide } from '../js/kept.js';

const T = Date.UTC(2026, 11, 30, 5);
const at = (minutes, more = {}) => ({ mode: 'Bus', line: '20', to: 'Martinniemi', stop: 'Pekuri P', stopId: 's1', lat: 65.01, lon: 25.47, time: T + minutes * 60000, late: null, cancelled: false, distance: 130, ...more });

test('a line is kept with its stop and its direction, whichever way it goes', () => {
  assert.equal(rideKey(at(1, { to: 'Martinniemi via Toppila' })), rideKey(at(9)));
  assert.notEqual(rideKey(at(1)), rideKey(at(1, { stopId: 's2' })));
  const [one] = toggleRide([], at(1));
  assert.deepEqual(one, { mode: 'Bus', line: '20', to: 'Martinniemi', stop: 'Pekuri P', stopId: 's1', lat: 65.01, lon: 25.47 });
  assert.deepEqual(toggleRide([one], at(30)), []);
  assert.deepEqual([canKeep(at(1)), canKeep(at(1, { name: 'IC 28' })), canKeep(at(1, { stopId: undefined }))], [true, false, false]);
});

test('the next departure of a kept line, and none is said too', () => {
  const kept = toggleRide([], at(0));
  const [next] = myRides(kept, [at(-5), at(12, { cancelled: true }), at(42, { late: 3 }), at(72), at(2, { line: '4' })], T);
  assert.deepEqual([next.time, next.late, next.later.length, next.dropped.length], [T + 42 * 60000, 3, 1, 1]);
  assert.equal(myRides(kept, [at(2, { line: '4' })], T)[0].time, null);
  assert.equal(ridesHere(kept, { lat: 60.17, lon: 24.94 }).length, 0, 'a bus of another town');
});

test('only rides come out of a file', () => {
  assert.deepEqual(cleanRides([null, 5, { line: '20' }, { ...at(1), lat: 'x' }, { ...at(1), extra: 1 }]), toggleRide([], at(1)));
  assert.deepEqual(cleanRides('x'), []);
});
