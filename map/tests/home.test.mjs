import assert from 'node:assert/strict';
import test from 'node:test';
import { readBackup, writeBackup } from '../js/backup.js';
import { lastOne, nightEnd, ridesOf, tripEvent } from '../js/home.js';
import { calendarFile } from '../js/trip-plan.js';

const HOUR = 3600000;
const OFFSET = 2 * HOUR;
const T = (text) => Date.parse(`2026-12-${text}+02:00`);
const ride = (more = {}) => ({ ride: true, mode: 'Bus', line: '245', to: 'Espoo', zone: 'Europe/Helsinki', start: T('29T21:25'), end: T('29T21:50'), from: { name: 'Haltia', track: '' }, until: { name: 'Espoo' }, ...more });
const trip = (start, end, legs = [{ ride: false, mode: 'Walk', metres: 200, zone: 'Europe/Helsinki' }, ride()]) => ({ start: T(start), end: T(end), legs });

test('the night ends at four, also after midnight', () => {
  assert.equal(nightEnd(T('29T20:00'), OFFSET), T('30T04:00'));
  assert.equal(nightEnd(T('30T01:30'), OFFSET), T('30T04:00'));
  assert.equal(nightEnd(T('30T04:30'), OFFSET), T('31T04:00'));
});

test('the last one of the night', () => {
  const end = T('30T04:00');
  const trips = [trip('29T20:31', '29T21:26'), trip('29T21:21', '29T22:40'), trip('29T21:21', '29T22:27'), trip('29T23:50', '30T02:00', [{ ride: false, mode: 'Walk', metres: 9000 }]), trip('29T22:00', '29T23:00', [ride({ cancelled: true })])];
  const last = lastOne(trips, T('29T19:00'), end);
  assert.deepEqual([last.trip.start, last.trip.end, last.gone, last.through], [T('29T21:21'), T('29T22:27'), false, false]);
  assert.equal(lastOne(trips, T('29T21:30'), end).gone, true);
  assert.equal(lastOne([trip('30T03:00', '30T03:40')], T('29T21:30'), end).through, true);
  assert.equal(lastOne([], T('29T21:30'), end), null);
});

test('a reminder for the calendar', () => {
  const one = trip('29T21:21', '29T22:27');
  const event = tripEvent(one, 'Home');
  assert.deepEqual([event.at, event.until, event.before], [one.start, one.end, 15]);
  assert.match(event.title, /21:21 Bus 245 to Home$/);
  assert.match(event.text, /Walk 200 m\nBus 245 to Espoo, .*from Haltia, off at Espoo/);
  const file = calendarFile([event]).replaceAll('\r\n ', '');
  assert.ok(file.includes('DTSTART:20261229T192100Z') && file.includes('DTEND:20261229T202700Z') && file.includes('TRIGGER:-PT15M'), file);
  assert.equal(ridesOf(one), 'Bus 245');
});

test('home is kept in the backup file, and a broken one is not read', () => {
  const file = (home) => writeBackup({ saved: [], notes: [], route: { points: [] }, home });
  assert.deepEqual(readBackup(file({ lat: 60.2, lon: 24.6, name: 'Home' })).home, { lat: 60.2, lon: 24.6, name: 'Home' });
  assert.equal(readBackup(file({ lat: 'x' })).home, null);
  assert.equal(readBackup(file(null)).home, null);
});
