import test from 'node:test';
import assert from 'node:assert/strict';
import { bestParking, parkingQuery, parkingSql, readParking } from '../js/parking.js';

const target = { lat: 60.17, lon: 24.94 };
const row = (id, metres, tags, type = 'W') => ({ type, id, tags: { amenity: 'parking', ...tags }, lat: target.lat + metres / 111195, lon: target.lon });

test('private parking is left out, and the nearest comes first', () => {
  const list = readParking([row(1, 400, { fee: 'no' }), row(2, 50, { access: 'private' }), row(3, 200, { fee: 'yes', name: 'P-Eliel', maxheight: '2.4', parking: 'underground' }), row(4, 90, { access: 'residents' })], target);
  assert.deepEqual(list.map((place) => place.id), ['way/3', 'way/1']);
  assert.deepEqual(list.map((place) => place.cost), ['paid', 'free']);
  assert.ok(list[0].facts.includes('Height limit 2.4 m') && list[0].facts.includes('Underground'), JSON.stringify(list[0].facts));
});

test('rows of cars along one street count as one, unless the rules differ', () => {
  const lane = { parking: 'lane', fee: 'yes', maxstay: '2 hours', opening_hours: 'Mo-Fr 08:00-20:00' };
  const list = readParking([row(1, 100, lane), row(2, 140, lane), row(3, 150, { ...lane, maxstay: '4 hours' }), row(4, 600, lane)], target);
  assert.deepEqual(list.map((place) => place.id), ['way/1', 'way/3', 'way/4']);
  assert.equal(list[0].hours, '');
  assert.ok(list[0].facts.includes('At most 2 hours'));
});

test('the nearest free parking is always among the first', () => {
  const paid = Array.from({ length: 8 }, (_, i) => ({ id: i, cost: 'paid' }));
  const free = { id: 'free', cost: 'free' };
  assert.equal(bestParking([...paid, free]).at(-1), free);
  assert.equal(bestParking([...paid, free]).length, 6);
  assert.deepEqual(bestParking([free, ...paid]).map((place) => place.id), ['free', 0, 1, 2, 3, 4]);
  assert.deepEqual(bestParking([]), []);
});

test('both servers are asked about the destination without private parking', () => {
  assert.match(parkingSql(target), /amenity' = 'parking'.*'private'/s);
  assert.match(parkingQuery(target), /around:3000,60\.17000,24\.94000/);
});
