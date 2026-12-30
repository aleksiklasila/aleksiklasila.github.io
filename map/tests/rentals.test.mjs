import assert from 'node:assert/strict';
import test from 'node:test';
import { byName, normalizeRentals, stationText, takeable, realHires, checkHires } from '../js/rentals.js';

const HERE = { lat: 60, lon: 24 };
const north = (metres) => ({ lat: 60 + metres / 111195, lon: 24 });
const scooter = (id, metres, more = {}) => ({ id, providerId: 'fi', providerGroupId: 'db', typeId: 'dott_scooter', formFactor: 'SCOOTER_STANDING', ...north(metres), rentalUriAndroid: 'https://go.ridedott.com/vehicles/1', rentalUriWeb: '', ...more });
const station = (id, metres, more = {}) => ({ id, name: id, providerId: 'city', formFactors: ['BICYCLE'], isRenting: true, isReturning: true, numVehiclesAvailable: 3, vehicleDocksAvailable: {}, ...north(metres), ...more });
const read = (vehicles, stations = []) => normalizeRentals({ providerGroups: [{ id: 'db', name: 'Fintraffic Mobility Database' }, { id: 'oslo', name: 'Oslo Bysykkel' }], vehicles, stations }, HERE);

test('free scooters, nearest first, with the name on them and not that of the database', () => {
  const { vehicles } = read([scooter('far', 900), scooter('near', 100), scooter('taken', 10, { isReserved: true }), scooter('broken', 10, { isDisabled: true }), scooter('car', 5, { formFactor: 'CAR' })]);
  assert.deepEqual(vehicles.map((one) => [one.id, one.name]), [['near', 'Dott scooter'], ['far', 'Dott scooter']]);
  assert.equal(vehicles[0].links.web, null);
  assert.deepEqual(byName(vehicles).map(({ name, count, nearest }) => [name, count, nearest.id]), [['Dott scooter', 2, 'near']]);
});

test('names of others: the group where it says something, otherwise only the kind', () => {
  const plainOne = { typeId: 'x', rentalUriAndroid: '' };
  assert.deepEqual(read([scooter('a', 1, { ...plainOne, providerGroupId: 'oslo' }), scooter('b', 2, plainOne), scooter('c', 3, { ...plainOne, providerId: 'fr-voi-velos-paris' }), scooter('d', 4, { ...plainOne, typeId: 'convoitise' })]).vehicles.map((one) => one.name),
    ['Oslo Bysykkel scooter', 'Scooter', 'Voi scooter', 'Scooter']);
});

test('places to park a scooter are no stations, nor those of bikes that are listed one by one', () => {
  const bike = scooter('bike', 50, { providerId: 'lime', formFactor: 'BICYCLE' });
  const { stations } = read([bike], [station('park', 1, { formFactors: ['SCOOTER_STANDING'] }), station('lime stand', 2, { providerId: 'lime' }), station('city', 3)]);
  assert.deepEqual(stations.map((one) => one.id), ['city']);
});

test('a station counts when a bike can be taken or given back', () => {
  const all = read([], [station('winter', 1, { numVehiclesAvailable: 0 }), station('full', 2, { vehicleDocksAvailable: { a: 0 } }), station('empty', 3, { numVehiclesAvailable: 0, vehicleDocksAvailable: { a: 4, b: 1 } }), station('closed', 4, { isRenting: false, isReturning: false, vehicleDocksAvailable: { a: 9 } })]);
  assert.deepEqual(takeable([]), [], 'an emptied map');
  assert.deepEqual(takeable(all).map((one) => [one.id, stationText(one)]), [['full', '3 bikes, 0 free places'], ['empty', 'no bikes, 5 free places']]);
});

test('an operator with its bikes in a yard for the winter has none to take, scooters in front of a station are', () => {
  const heap = (n, more) => Array.from({ length: n }, (_, i) => scooter(`${more.providerId}${i}`, 20, more));
  const found = read([...heap(40, { providerId: 'kuopio' }), scooter('left', 900, { providerId: 'kuopio' }), ...heap(40, { providerId: 'dott' }), ...Array.from({ length: 50 }, (_, i) => scooter(`d${i}`, 200 * (i + 2), { providerId: 'dott' }))]);
  assert.deepEqual([found.stored, found.vehicles.length, found.vehicles.some((one) => one.id === 'left')], [41, 90, false]);
});

test('a trip is only offered with a vehicle that is really there', () => {
  const at = { lat: 60.17, lon: 24.94 };
  const trip = (kind, station, spot = at) => ({ mode: 'hire', legs: [{ mode: 'Walk' }, { mode: `Shared ${kind}`, hire: { kind, station, name: `Shared ${kind}`, ...spot } }] });
  const dott = { kind: 'scooter', name: 'Dott scooter', ...at };
  const found = { vehicles: [dott], stations: [{ kind: 'station', name: 'Kiosk', bikes: 2, lat: 60.18, lon: 24.94 }, { kind: 'station', name: 'Empty', bikes: 0, lat: 60.19, lon: 24.94 }] };
  assert.deepEqual(realHires([trip('scooter', ''), trip('scooter', '')], found).map((one) => one.legs[1].mode), ['Dott scooter']);
  assert.equal(realHires([trip('scooter', '')], found)[0].legs[1].hire.one, dott);
  assert.equal(realHires([trip('scooter', 'Zone 1')], found)[0].legs[1].hire.station, '');
  assert.equal(realHires([trip('scooter', 'Zone 1')], null).length, 0);
  assert.equal(realHires([trip('bike', '')], found).length, 0);
  assert.equal(realHires([trip('bike', 'Kiosk', { lat: 60.18, lon: 24.94 })], found)[0].legs[1].mode, 'Shared bike');
  assert.equal(realHires([trip('bike', 'Empty', { lat: 60.19, lon: 24.94 })], found).length, 0);
  assert.equal(realHires([{ mode: 'hire', legs: [{ mode: 'Walk' }] }], found).length, 0);
  assert.equal(realHires([trip('scooter', '')], null)[0].legs[1].mode, 'Shared scooter');
});

test('on the way to a stop every vehicle has to be there, and trips without one stay', () => {
  const found = { vehicles: [{ kind: 'scooter', name: 'Dott scooter', lat: 60.17, lon: 24.94 }], stations: [] };
  const hire = (lat) => ({ mode: 'Shared scooter', hire: { kind: 'scooter', station: '', name: 'Shared scooter', lat, lon: 24.94 } });
  const bus = { ride: true, mode: 'Bus' };
  const trips = [{ legs: [bus] }, { legs: [hire(60.17), bus] }, { legs: [hire(60.17), bus, hire(60.2)] }];
  assert.deepEqual(checkHires(trips, found).map((trip) => trip.legs.map((leg) => leg.mode)), [['Bus'], ['Dott scooter', 'Bus']]);
  assert.equal(checkHires(trips, null).length, 3);
});
