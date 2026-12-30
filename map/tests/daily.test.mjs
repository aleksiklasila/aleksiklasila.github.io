import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PLACE_CATEGORIES } from '../js/config.js';
import { DAILY_CATEGORIES, dailyNeeds, dailyText, walkText } from '../js/daily.js';

const place = (category, kind, distance, more) => ({ category, kind, distance, ...more });

test('the nearest of each need, and how many are within a walk', () => {
  const needs = dailyNeeds([place('grocery', 'Kiosk', 50), place('grocery', 'Supermarket', 900), place('grocery', 'Small food shop', 300), place('school', 'School', 1500), place('health', 'Pharmacy', 100, { shut: true }), place('play', 'Playground', 1000)],
    [place('library', 'Library', 7000), place('health', 'Dentist', 6000)]);
  const by = Object.fromEntries(needs.map((need) => [need.label, need]));
  assert.deepEqual([by['Food shop'].place.distance, by['Food shop'].count], [300, 2]);
  assert.deepEqual([by.School.place.distance, by.School.count, by.School.outside], [1500, 0, false]);
  assert.deepEqual([by.Daycare.place, by.Pharmacy.place, by['Health care'].place], [null, null, null]);
  assert.deepEqual([by.Library.place.distance, by.Library.outside], [7000, true]);
  assert.equal(dailyText(needs), '2 of 8 within 1 km');
});

test('every kind that is looked for exists', () => {
  const known = (category) => Object.values(PLACE_CATEGORIES[category].service).flatMap(Object.values);
  for (const category of DAILY_CATEGORIES) assert.ok(known(category).length);
  // One place of every kind there is fills every need.
  const all = DAILY_CATEGORIES.flatMap((category) => known(category).map((kind) => place(category, kind, 10)));
  assert.equal(dailyText(dailyNeeds(all)), '8 of 8 within 1 km');
});

test('walking times', () => {
  assert.deepEqual([walkText(10), walkText(500), walkText(3100)], ['about 1 min on foot', 'about 8 min on foot', '']);
});
