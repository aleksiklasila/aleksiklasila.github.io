import assert from 'node:assert/strict';
import test from 'node:test';
import { factorRules, factorTurn, flightFactors, hasAloft, isIcing, nextFlight, normalizeAloft, whyNot, withAloft } from '../js/aloft.js';
import { assessHour } from '../js/conditions.js';
import { ACTIVITIES } from '../js/config.js';

const { limits } = ACTIVITIES.drone;
const T = Date.parse('2026-12-29T10:00:00Z');
const HOUR = 3600000;
const coverage = (fields, rows) => `<gmlcov:positions>${rows.map((_, i) => `60.2 24.5 ${(T + i * HOUR) / 1000}`).join('\n')}</gmlcov:positions>
<gml:doubleOrNilReasonTupleList>${rows.map((row) => row.join(' ')).join('\n')}</gml:doubleOrNilReasonTupleList>${fields.map((name) => `<swe:field name="${name}"/>`).join('')}`;
const high = (rows) => coverage(['WindSpeedMS', 'WindDirection', 'Temperature', 'Humidity'], rows);
const calm = { temp: 5, wind: 2, gust: 4, wind120: 5, rain: 0, rainChance: 0, visibility: 9000, isDay: 1 };

test('air higher up: heights, sight and clouds by hour, and nothing past the end of the model', () => {
  const aloft = normalizeAloft([[30, high([[5, 158, -1, 90], ['NaN', 'NaN', 'NaN', 'NaN']])], [120, high([[8, 160, -2, 99], ['NaN', 'NaN', 'NaN', 'NaN']])]],
    coverage(['Visibility', 'CloudBase'], [[4425.9, 'NaN'], ['NaN', 'NaN']]));
  assert.deepEqual(aloft, [{ t: T, visibility: 4425.9, cloudBase: null, levels: [{ height: 30, wind: 5, from: 158, temp: -1, humidity: 90 }, { height: 120, wind: 8, from: 160, temp: -2, humidity: 99 }] }]);
  const [first, second] = withAloft([{ t: T, wind120: null, visibility: null }, { t: T + HOUR, wind120: null }], aloft);
  assert.deepEqual([first.wind120, first.visibility, first.icing, second.wind120], [8, 4425.9, 120, null]);
  assert.equal(withAloft([{ t: T, wind120: 3, visibility: 100 }], aloft)[0].wind120, 3);
});

test('air higher up: freezing moisture and low clouds are reasons to doubt', () => {
  assert.deepEqual([[-2, 99], [0.4, 99], [-2, 80], [null, 99], [-2, null]].map(([temp, humidity]) => isIcing({ temp, humidity })), [true, false, false, false, false]);
  assert.deepEqual(assessHour({ ...calm, icing: 60, cloudBase: 84 }, limits), { level: 1, reasons: ['icing possible at 60 m', 'clouds from 80 m up'], causes: ['risk of icing', 'low clouds'] });
  assert.equal(assessHour({ ...calm, icing: null, cloudBase: 300 }, limits).level, 0);
});

test('air higher up: the longest good time, else a marginal one, else none', () => {
  const day = (...winds) => winds.map((wind120, i) => ({ ...calm, t: T + i * HOUR, wind120 }));
  assert.deepEqual(nextFlight(day(20, 5, 5, 20, 5), limits), { level: 0, from: T + HOUR, to: T + 3 * HOUR });
  assert.equal(nextFlight(day(20, null, 20), limits).level, 1);
  assert.equal(nextFlight(day(20, 30), limits), null);
  assert.deepEqual([[60.2, 24.5], [48.8, 2.3], [65, 40]].map(([lat, lon]) => hasAloft({ lat, lon })), [true, false, false]);
});

test('why an hour is less than good, in words', () => {
  assert.equal(whyNot([]), '');
  assert.equal(whyNot(['dark', 'visibility 2.6 km']), 'Dark, visibility 2.6 km');
  assert.equal(whyNot(['no gusts data', 'dark', 'no visibility data']), 'Dark, not known: gusts, visibility');
  assert.equal(whyNot(['no gusts data']), 'Not known: gusts');
});

test('each thing that decides about flying, and the worst of them is the level of the hour', () => {
  const { limits } = ACTIVITIES.drone;
  const fine = { isDay: 1, isLight: true, rain: 0, rainChance: 10, visibility: 20000, wind: 3, gust: 5, wind120: 6, temp: 12, cloudBase: 800, icing: null, levels: [], kp: 2 };
  const of = (hour) => Object.fromEntries(flightFactors(hour, limits).map(({ name, value, level }) => [name, [value, level]]));
  assert.ok(flightFactors(fine, limits).every(({ level }) => level === 0));
  assert.deepEqual(of({ ...fine, isDay: 0, isLight: false }).Light, ['Dark', 2]);
  assert.deepEqual(of({ ...fine, icing: 120 })['Clouds, ice'], ['Ice at 120 m', 1]);
  assert.deepEqual(of({ ...fine, gust: null }).Gusts, ['Not known', null]);
  assert.deepEqual(of({ ...fine, kp: 6 }).GPS, ['Kp 6', 2]);
  assert.equal(of({ ...fine, kp: 4.67 }).GPS[0], 'Kp 4.7', 'not rounded up to the 5 of a storm');
  for (const change of [{}, { isDay: 0 }, { isDay: 0, isLight: false }, { rain: 0.4 }, { rainChance: 80 }, { visibility: 900 }, { wind: 7 }, { gust: 12 }, { wind120: 9 }, { temp: -20 }, { temp: 38 }, { cloudBase: 60 }, { icing: 60 }, { kp: 7 }]) {
    const hour = { ...fine, ...change };
    assert.equal(Math.max(...flightFactors(hour, limits).map(({ level }) => level)), assessHour(hour, limits).level, JSON.stringify(change));
  }
});

test('each box says what its limit is, and when it turns', () => {
  const fine = { isDay: 1, isLight: true, rain: 0, rainChance: 10, visibility: 20000, wind: 3, gust: 5, wind120: 6, temp: 12, cloudBase: 800, icing: null, levels: [], kp: 2 };
  assert.deepEqual(Object.keys(factorRules(limits)), flightFactors(fine, limits).map(({ name }) => name), 'one for every box');
  assert.equal(factorRules(limits).Gusts, 'Too much over 10 m/s, marginal over 8.');
  const hours = [{ gust: 12 }, { gust: 9 }, { gust: 7 }, { gust: 9 }].map((change, i) => ({ ...fine, ...change, t: T + i * HOUR }));
  assert.deepEqual(factorTurn(hours, hours[0], limits, 'Gusts'), { from: T + 2 * HOUR, level: 0 });
  assert.deepEqual(factorTurn(hours, hours[2], limits, 'Gusts'), { from: T + 3 * HOUR, level: 1 });
  assert.deepEqual(factorTurn(hours, hours[0], limits, 'Light'), { until: T + 4 * HOUR });
  assert.deepEqual(factorTurn([hours[0], { ...hours[1], kp: null }], hours[0], limits, 'GPS'), { until: T + HOUR }, 'nothing is said past what is known');
});
