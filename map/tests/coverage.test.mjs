import assert from 'node:assert/strict';
import { test } from 'node:test';
import { REGIONS, extrasHere, hasLayer, hasSection, hasSource, missingText, whereSection } from '../js/coverage.js';
import { hasOulu } from '../js/oulu.js';
import { hasSports } from '../js/sports.js';
import { hasEvents } from '../js/media.js';
import { seesLightning } from '../js/safety.js';

const at = (lat, lon) => ({ lat, lon });
const PARIS = at(48.85, 2.35);
const HELSINKI = at(60.17, 24.94);
const OULU = at(65.012, 25.465);
const ROADS = [['roadsnow', 'Now'], ['traffic', 'Traffic notices'], ['cameras', 'Road cameras'], ['garages', 'Free parking spaces'], ['rentals', 'Shared bikes and scooters']];

test('the edges of Finland are in, the neighbours are out', () => {
  for (const [lat, lon] of [[59.82, 22.97], [60.1, 19.94], [59.78, 21.37], [69.05, 20.79], [70.08, 27.88], [60.55, 27.7], [62.67, 30.93], [65.85, 24.15], [63.1, 21.6], [65.97, 29.2], [68.48, 28.3]]) assert.ok(hasSection('cameras', at(lat, lon)), `${lat}, ${lon}`);
  for (const [lat, lon] of [[59.437, 24.75], [67.86, 20.2], [59.93, 30.3], [59.33, 18.07], [48.85, 2.35]]) assert.ok(!hasSection('cameras', at(lat, lon), 5000), `${lat}, ${lon}`);
});

test('an area that reaches over the border counts, and stations are looked for further away', () => {
  const tallinn = at(59.437, 24.75);
  assert.ok(hasSection('cameras', tallinn, 100000));
  assert.ok(hasSection('measured', tallinn, 5000));
  assert.ok(!hasSection('measured', PARIS, 100000));
});

test('what is missing is named by region, and nothing when all is there', () => {
  assert.equal(missingText(ROADS, PARIS, 5000), 'Known only in Finland: traffic notices, road cameras. Only around Oulu: free parking spaces.');
  assert.equal(missingText(ROADS, HELSINKI, 5000), 'Known only around Oulu: free parking spaces.');
  assert.equal(missingText(ROADS, OULU, 5000), '');
});

test('sections, layers and sources with names of their own', () => {
  assert.equal(whereSection('sports'), 'in Finland');
  assert.deepEqual([hasLayer('places', PARIS), hasLayer('trails', PARIS), hasLayer('rentals', PARIS), hasLayer('ships', HELSINKI)], [true, false, true, true]);
  assert.deepEqual([hasSource('news', PARIS), hasSource('flow', PARIS), hasSource('paths', HELSINKI), hasSource('paths', OULU)], [true, false, false, true]);
});

test('local extras are told where they are', () => {
  assert.deepEqual(extrasHere(OULU).map(([, key]) => key), ['garages', 'cameras', 'maintenance', 'traffic', 'measured']);
  assert.deepEqual(extrasHere(HELSINKI).map(([, key]) => key), ['sports', 'events']);
  assert.deepEqual(extrasHere(at(61.5, 23.76)), []);
});

test('the regions agree with what each source asks for', () => {
  for (let lat = 53; lat < 73; lat += 0.13) {
    for (let lon = 2; lon < 38; lon += 0.27) {
      const point = at(lat, lon);
      assert.deepEqual([hasSection('garages', point), REGIONS.sports.covers(point), hasSource('events', point), hasSection('lightning', point)], [hasOulu(point), hasSports(point), hasEvents(point), seesLightning(point)], `${lat}, ${lon}`);
    }
  }
});

test('titles that say little by themselves get plainer words', () => {
  assert.equal(missingText([['now', 'Now'], ['measured', 'Measured nearby'], ['sea', 'Sea']], PARIS, 5000), 'Known only in Finland: weather stations. Only on the Nordic coasts: sea level, waves and water temperature.');
});
