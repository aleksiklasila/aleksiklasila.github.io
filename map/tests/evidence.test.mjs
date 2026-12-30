import assert from 'node:assert/strict';
import test from 'node:test';
import { evidence, neededFor, unmeasured } from '../js/evidence.js';

const NOW = Date.parse('2026-12-30T12:00:00Z');
const gauge = (name, change, distance) => ({ name, change, distance, days: 7, time: Date.parse('2026-12-28T12:00Z') });

test('a flood warning tells how the water near here has changed', () => {
  const levels = [gauge('Dam', 0, 1100), gauge('Brook', 42, 11700), gauge('River', 6, 20300), gauge('Lake', -4, 33000), gauge('Far', 72, 39000), gauge('Too far', 200, 60000)];
  const said = evidence({ kind: 'flood', here: true }, { levels }, NOW);
  assert.match(said.title, /week to 28 December/);
  assert.deepEqual(said.rows, [['Dam', 'unchanged', '1.1 km'], ['Brook', '42 cm up', '12 km'], ['Far', '72 cm up', '39 km']]);
  assert.deepEqual(evidence({ kind: 'flood', here: true }, { levels: [gauge('Only', -3, 500)] }, NOW).rows, [['Only', '3 cm down', '500 m']]);
  assert.match(evidence({ kind: 'flood', here: true }, { levels: [] }, NOW).title, /^No water level gauges/);
  assert.equal(evidence({ kind: 'flood', here: true }, { levels: null }, NOW), null, 'not read yet');
  assert.equal(evidence({ kind: 'flood', here: false }, { levels }, NOW), null, 'only for what is here');
});
test('wind and cold tell the strongest fresh reading', () => {
  const at = (name, km, values, minutes = 10) => ({ name, lat: 65 + km / 111.2, lon: 25, time: new Date(NOW - minutes * 60000).toISOString(), ...values });
  const seen = { center: { lat: 65, lon: 25 }, stations: [at('Near', 2, { gust: 9, air: -21 }), at('Hill', 20, { gust: 17.4, air: -25 }), at('Old', 1, { gust: 30, air: -40 }, 300), at('Away', 90, { gust: 28, air: -38 })] };
  assert.deepEqual(evidence({ kind: 'wind', here: true }, seen, NOW), { title: 'Strongest gust measured near here now: 17 m/s', detail: 'Hill, 20 km' });
  assert.match(evidence({ kind: 'cold', here: true }, seen, NOW).title, /-25 °C/);
  assert.equal(evidence({ kind: 'uv', here: true }, seen, NOW), null);
});
test('bad driving conditions tell how many roads are bad now', () => {
  const road = (...conditions) => ({ steps: conditions.map((condition, i) => ({ time: new Date(NOW + i * 7200000).toISOString(), condition })) });
  const [good, poor, worst] = ['NORMAL_CONDITION', 'POOR_CONDITION', 'EXTREMELY_POOR_CONDITION'];
  const say = (...roads) => evidence({ kind: 'traffic', here: true }, { roads }, NOW)?.title;
  assert.equal(say(road(good, poor), road(good, good)), 'Now normal on all 2 main roads in this area');
  assert.equal(say(road(poor, good), road(good, good), road(poor, good)), 'Now poor on 2 of 3 main roads in this area');
  assert.equal(say(road(poor, good), road(worst, good)), 'Now very poor on 1 of 2 main roads in this area');
  assert.equal(say(), undefined);
});
test('only what the alerts here need is read', () => {
  assert.deepEqual([...neededFor([{ kind: 'flood', here: true }, { kind: 'traffic', here: false }, { kind: 'wind', here: true }])], ['levels']);
  assert.match(unmeasured({ kind: 'flood', here: true }, (key) => key === 'levels').title, /did not load/);
  assert.equal(unmeasured({ kind: 'wind', here: true }, () => true), null);
});
