import assert from 'node:assert/strict';
import { test } from 'node:test';
import { departureTime, groupRides, inReach, laterOf, lateness, leavesIn, linesOf, nextRide, nextRides, normalizeDepartures, normalizeRun, normalizeStops, walkMinutes } from '../js/transit.js';

const place = { name: 'Haltia', stopId: 'fi-hsl_1', lat: 60.294, lon: 24.557, tz: 'Europe/Helsinki', scheduledDeparture: '2026-12-28T16:46:00Z', departure: '2026-12-28T16:49:00Z', pickupType: 'NORMAL' };
const trip = { place, mode: 'BUS', routeShortName: '245', headsign: 'Espoon keskus', realTime: true, cancelled: false };

test('departures: live times, copies, trips that end here', () => {
  const list = normalizeDepartures({ stopTimes: [trip, trip, { ...trip, place: { ...place, pickupType: 'NOT_ALLOWED' }, routeShortName: '9' }, { ...trip, routeShortName: '12', realTime: false, cancelled: true }] }, { lat: 60.294, lon: 24.557 });
  assert.deepEqual(list.map((d) => d.line), ['245', '12']);
  assert.equal(list[0].mode, 'Bus');
  assert.equal(list[0].distance, 0);
  assert.equal(lateness(list[0]), '3 min late');
  assert.equal(lateness(list[1]), 'cancelled');
  assert.equal(lateness({ late: null }), 'timetable');
  assert.equal(lateness({ late: -1 }), '1 min early');
  assert.deepEqual(normalizeDepartures({}), []);
});

test('departure times are local to the stop and name the day when it is not today', () => {
  const time = Date.parse('2026-12-28T16:49:00Z');
  assert.equal(departureTime({ time, zone: 'Europe/Helsinki' }, time - 60000), '18:49');
  assert.equal(departureTime({ time, zone: 'Europe/Helsinki' }, time - 86400000), 'Mon 18:49');
});

test('stops get a word and a letter for what stops there', () => {
  const stop = (modes, name = modes[0]) => ({ stopId: 'x', name, lat: 1, lon: 2, vertexType: 'TRANSIT', modes });
  assert.deepEqual(normalizeStops([stop(['TRAM']), stop(['LONG_DISTANCE', 'SUBURBAN']), stop([])]).map((s) => s.mode), [['Tram', 'Tr'], ['Train', 'R']]);
  assert.equal(normalizeStops([stop(['BUS'], 'A'), stop(['BUS'], 'A'), stop(['BUS'], 'B')]).length, 2);
});

test('where a departure goes from its stop on', () => {
  const at = (id, minute, more = {}) => ({ name: id, stopId: id, lat: 60 + minute / 100, lon: 24, tz: 'Europe/Helsinki', arrival: `2026-12-28T16:${minute}:00Z`, scheduledArrival: `2026-12-28T16:${minute}:00Z`, ...more });
  const leg = { from: at('A', 10), intermediateStops: [at('B', 20), at('C', 30, { cancelled: true }), at('B', 40)], to: at('D', 50), wheelchairAccessible: 'ACCESSIBLE', alerts: [{ headerText: 'Detour' }, { headerText: 'Detour' }, {}] };
  const run = normalizeRun({ legs: [leg] }, { stopId: 'B', time: Date.parse('2026-12-28T16:21:00Z') });
  assert.deepEqual(run.stops.map((stop) => stop.name), ['B', 'C', 'B', 'D']);
  assert.equal(run.stops[1].cancelled, true);
  assert.deepEqual([run.notices.length, run.wheelchair, run.bikes, run.line.length], [1, true, false, 5]);
  assert.equal(normalizeRun({ legs: [leg] }, { stopId: 'B', time: Date.parse('2026-12-28T16:39:00Z') }).stops.length, 2, 'the second time it comes by');
  // The same bus turns round at D and goes on as another line.
  const chain = { legs: [{ ...leg, routeShortName: '21' }, { ...leg, routeShortName: '8', headsign: 'Centre', from: at('D', 50), intermediateStops: [], to: at('E', 55) }] };
  const names = (stopId, minute) => normalizeRun(chain, { stopId, time: Date.parse(`2026-12-28T16:${minute}:00Z`) }).stops.map((stop) => stop.name);
  assert.deepEqual([names('C', 30), names('D', 50)], [['C', 'B', 'D'], ['D', 'E']]);
  assert.equal(normalizeRun(chain, { stopId: 'C', time: 0 }).onward, '8 to Centre');
  assert.equal(normalizeRun(chain, { stopId: 'D', time: Date.parse('2026-12-28T16:50:00Z') }).onward, '');
  assert.deepEqual(normalizeRun({}, { stopId: 'B', time: 0 }).stops, []);
});

test('one row for each line and direction, from its nearest stop', () => {
  const now = Date.parse('2026-12-29T17:00:00Z');
  const at = (line, minutes, more) => ({ mode: 'Bus', line, to: 'Keskusta', time: now + minutes * 60000, distance: 200, zone: 'Europe/Helsinki', cancelled: false, ...more });
  const rides = groupRides([at('3', 2, { distance: 500 }), at('8', 5), at('3', 4), at('3', 19), at('3', 9, { to: 'Hiukkavaara' }), at('5', -3), at('9', 1, { cancelled: true }), at('9', 31), at('7', 6, { cancelled: true })], now);
  assert.deepEqual(rides.map((d) => [d.line, d.to, leavesIn(d, now), d.later.length, d.dropped.length]), [['3', 'Keskusta', '4 min', 1, 0], ['8', 'Keskusta', '5 min', 0, 0], ['7', 'Keskusta', '6 min', 0, 0], ['3', 'Hiukkavaara', '9 min', 0, 0], ['9', 'Keskusta', '31 min', 0, 1]]);
  assert.equal(nextRide([{ ...at('1', 1), later: [at('1', 6)] }, { ...at('2', 4), later: [] }], now).line, '2', 'the one in a minute is gone before one has walked there');
  assert.equal(nextRide([], now), undefined);
  assert.equal(rides[2].cancelled, true, 'a line with only cancelled ones is still told');
  assert.deepEqual([0.5, 59.9, 60].map((minutes) => leavesIn(at('1', minutes), now)), ['now', '59 min', '20:00']);
});

test('the next departures are those one can still walk to, one for each line', () => {
  const now = 1e12;
  const at = (line, minutes, distance = 300) => ({ line, to: 'x', time: now + minutes * 60000, distance, later: [] });
  const list = nextRides([{ ...at('1', 1), later: [at('1', 9)] }, at('2', 5), { ...at('3', 6), cancelled: true }, at('4', 2, 3000)], now);
  assert.deepEqual(list.map((d) => [d.line, (d.time - now) / 60000]), [['2', 5], ['1', 9]]);
  assert.equal(nextRides([at('1', 9), at('2', 10)], now, 1).length, 1);
});

test('each line shows the next departure within reach on foot; what leaves too soon comes last', () => {
  const now = 1e12;
  const at = (line, minutes, more) => ({ mode: 'Bus', line, to: 'x', time: now + minutes * 60000, distance: 300, later: [], dropped: [], ...more });
  const list = inReach([at('1', 1, { later: [at('1', 3), at('1', 9), at('1', 20)] }), at('2', 2), at('3', 5), at('4', 0, { distance: 0 })], now);
  assert.deepEqual(list.map((d) => [d.line, (d.time - now) / 60000, d.later.length, Boolean(d.tooSoon)]), [['4', 0, 0, false], ['3', 5, 0, false], ['1', 9, 1, false], ['2', 2, 0, true]]);
  assert.deepEqual(list.map((d) => d.before && (d.before.time - now) / 60000), [undefined, undefined, 3, undefined]);
  assert.equal(walkMinutes(at('2', 2)), 4);
  assert.deepEqual(linesOf([at('10', 1), at('2', 1), at('2', 5), at('', 1), at('1T', 1, { mode: 'Tram' })]).map(({ key }) => key), ['Bus|2', 'Bus|10', 'Tram|1T']);
});

test('what leaves after one is of the same line, way and stop', () => {
  const one = (time, more) => ({ mode: 'Bus', line: '2', to: 'Ritaharju', stop: 'Kaupungintalo', track: 'P', distance: 200, time, ...more });
  const list = [one(5), one(4, { cancelled: true }), one(3), one(3, { to: 'Hiironen' }), one(3, { track: 'E' }), one(1), one(2), one(9)];
  assert.deepEqual(laterOf(list[5], list).map((d) => d.time), [2, 3, 5]);
  assert.deepEqual(laterOf(list[7], list), []);
});
