import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeStationTrains, stationsNear, trainsQuery } from '../js/trains.js';
import { fetchRun, rideName, trackOf } from '../js/transit.js';
import { ridesFor } from '../js/answers.js';

const stations = new Map([['OL', 'Oulu', 65.01, 25.48, true], ['KML', 'Kempele', 64.91, 25.5, true], ['TPE', 'Tampere', 61.5, 23.77, true], ['HKI', 'Helsinki', 60.17, 24.94, true], ['ORI', 'Oritkari', 65, 25.45, false], ['LEN', 'Airport (Lentoasema)', 60.32, 24.97, true]]
  .map(([code, name, lat, lon, passengers]) => [code, { code, name, lat, lon, passengers }]));
const near = stationsNear(stations, { lat: 65.012, lon: 25.468 });
const row = (type, shortCode, time, more) => ({ type, scheduledTime: `2026-12-29T${time}:00.000Z`, liveEstimateTime: null, cancelled: false, commercialTrack: '3', station: { shortCode }, ...more });
const train = (trainNumber, name, timeTableRows, more) => ({ trainNumber, departureDate: '2026-12-29', cancelled: false, commuterLineid: '', trainType: { name, trainCategory: { name: 'Long-distance' } }, timeTableRows, ...more });

test('passenger stations around, nearest first', () => assert.deepEqual(near.map(({ code }) => code), ['OL', 'KML']));
test('one question for all of them', () => {
  const query = trainsQuery(near);
  assert.deepEqual(query.match(/\w+(?=:trainsByStationAndQuantity)/g), ['C0', 'C1', 'L0', 'L1']);
  assert.equal(query.split('{').length, query.split('}').length);
});

const list = normalizeStationTrains({
  L0: [
    train(266, 'PYO', [row('ARRIVAL', 'HKI', '23:00'), row('ARRIVAL', 'TPE', '21:00'), row('DEPARTURE', 'OL', '18:00', { liveEstimateTime: '2026-12-29T18:05:00.000Z' }), row('ARRIVAL', 'OL', '17:50')]),
    train(407, 'IC', [row('DEPARTURE', 'OL', '19:00'), row('ARRIVAL', 'KML', '19:10')]),
    train(1, 'IC', [row('ARRIVAL', 'OL', '19:00')]),
  ],
  C0: null, L1: [train(266, 'PYO', [row('DEPARTURE', 'KML', '18:20'), row('ARRIVAL', 'TPE', '21:00'), row('ARRIVAL', 'HKI', '23:00')])],
}, near, stations);
const NOW = Date.parse('2026-12-29T17:30:00Z');
const find = (question) => ridesFor(list, { mode: 'Train', line: null, to: null, ...question }, NOW);

test('trains from a station with the stops that are still ahead', () => {
  const [first] = list;
  assert.deepEqual([first.name, first.to, first.late, first.stop, first.calls.map(({ name }) => name)], ['Night train 266', 'Helsinki', 5, 'Oulu', ['Tampere', 'Helsinki']]);
  assert.equal(list.length, 3); // a train that ends here is none to get on
  assert.equal(rideName(first), 'Night train 266 to Helsinki');
  assert.equal(trackOf(first), ', track 3');
  assert.equal(trackOf({ mode: 'Bus', track: 'E' }), ' E');
});
test('a train is found by any stop on its way, by number and with Finnish endings', () => {
  for (const to of ['tampere', 'tampereelle', 'helsinkiin', 'helsinki']) assert.deepEqual(find({ to }).map(({ number, stop }) => [number, stop]), [['266', 'Oulu']], to);
  assert.deepEqual(find({ line: '407' }).map(({ to }) => to), ['Kempele']);
  assert.equal(find({ to: 'oulu' }).length, 0); // that is where it leaves from
  assert.equal(find({ to: 'kuopio' }).length, 0);
});
test('the airport by its names', () => {
  const [flight] = normalizeStationTrains({ C0: [train(9, 'HL', [row('DEPARTURE', 'OL', '18:00'), row('ARRIVAL', 'LEN', '19:00')], { commuterLineid: 'I' })] }, near, stations);
  for (const to of ['airport', 'lentoasemalle', 'lentokentalle']) assert.equal(ridesFor([flight], { mode: 'Train', to }, NOW).length, 1, to);
});
test('its stops need no second question', async () => {
  const run = await fetchRun(list[0]);
  assert.deepEqual([run.stops.map(({ name }) => name), run.straight], [['Oulu', 'Tampere', 'Helsinki'], true]);
});

test('a train that leaves before one could be there is left out', () => {
  const far = { mode: 'Train', line: 'K', to: 'Kerava', distance: 26000 };
  assert.deepEqual(ridesFor([{ ...far, time: NOW + 600000 }, { ...far, time: NOW + 1800000 }], { mode: 'Train' }, NOW).map(({ time }) => time - NOW), [1800000]);
});
