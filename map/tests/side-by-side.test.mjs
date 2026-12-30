import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NEEDS, needTags } from '../js/daily.js';
import { nearestSql, readNearest, sideTables } from '../js/side-by-side.js';

const AREAS = [{ lat: 60.17, lon: 24.94 }, { lat: 48.85, lon: 2.35 }];
const people = (perKm2, more) => ({ people: { residents: 1, perKm2, children: 12, old: null }, postal: { income: 24512, rented: 40, flats: null, ...more }, failed: [] });

test('one question for all areas, and each need asks for its own tags', () => {
  const sql = nearestSql(AREAS);
  assert.ok(sql.includes("(0,24.94000,60.17000,0.362),(1,2.35000,48.85000,0.274)"), sql);
  assert.deepEqual([...new Set(needTags().map(([need]) => need))], NEEDS.map((_, i) => i));
  for (const [, key, values] of needTags()) for (const value of values) assert.ok(sql.includes(`tags->>'${key}'`) && sql.includes(`'${value}'`));
  // No value belongs to two needs.
  const all = needTags().flatMap(([, key, values]) => values.map((value) => `${key}=${value}`));
  assert.equal(new Set(all).size, all.length);
  assert.ok(all.includes('shop=supermarket') && !all.includes('shop=kiosk') && !all.includes('amenity=dentist'));
});

test('the nearest is highlighted, and what is not known is said', () => {
  const nearest = readNearest([{ area: 0, need: 0, away: 30, near: 36 }, { area: '1', need: '0', away: '900', near: '1' }, { area: 1, need: 1, away: 1500, near: 0 }], AREAS);
  const [places, homes, roads] = sideTables({ nearest, people: [people(3365.4), 'far'], accidents: [{ accidents: [{ walk: true, harm: 'injury' }, { bike: true, harm: 'death' }], missing: [2024] }, null] });
  assert.deepEqual([places.rows[0].cells, places.rows[0].best], [['30 m (36)', '900 m'], [0]]);
  assert.deepEqual([places.rows[1].cells, places.rows[1].best], [['none mapped', '1.5 km'], [1]]);
  assert.deepEqual(places.rows[2].best, []);
  // What reads the same is equally near.
  const same = readNearest([{ area: 0, need: 0, away: 21, near: 1200 }, { area: 1, need: 0, away: 18, near: 1 }], AREAS);
  const [{ rows: [row] }] = sideTables({ nearest: same, people: ['far', 'far'], accidents: ['far', 'far'] });
  assert.deepEqual([row.cells, row.best], [['20 m (1,200)', '20 m'], [0, 1]]);
  assert.deepEqual(homes.rows.map(({ cells }) => cells), [['3,365', 'not known'], ['12 %', 'not known'], ['–', 'not known'], ['24,512 €', 'not known'], ['40 %', 'not known'], ['–', 'not known']]);
  assert.deepEqual(roads.rows.map(({ cells }) => cells), [['2+', 'did not load'], ['1+', 'did not load'], ['1+', 'did not load'], ['1+', 'did not load']]);
});

test('no table about what is known for none of the areas', () => {
  const tables = sideTables({ nearest: [null, null], people: ['far', 'far'], accidents: ['far', 'far'] });
  assert.deepEqual(tables.map(({ title }) => title), ['Nearest']);
  assert.deepEqual(tables[0].rows[0].cells, ['did not load', 'did not load']);
});
