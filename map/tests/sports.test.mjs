import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasSports, isOn, normalizeSports, readTrackName, sportWords, sportsText } from '../js/sports.js';

const NOW = Date.parse('2026-12-29T08:00:00+02:00');
const told = (property, value, days, more) => ({ property, value, time: new Date(NOW - days * 86400000).toISOString(), ...more });
const unit = (id, services, observations, fi = `Paikka ${id}`) => ({ id, name: { fi }, services, location: { coordinates: [24.6, 60.2] }, distance: id * 1000, observations });
const good = { quality: 'good', name: { en: 'Good' } };

test('track names tell the length, the style and the light', () => {
  assert.deepEqual(readTrackName('Oittaa - Pirttimäki (5km/p/ei valaistu)'), { name: 'Oittaa - Pirttimäki', facts: '5 km, classic, not lit' });
  assert.deepEqual(readTrackName('Solvallan urheiluopiston latu (3km/p+v/valaistu'), { name: 'Solvallan urheiluopiston latu', facts: '3 km, classic and free style, lit' });
  assert.deepEqual(readTrackName('Hermanni-Viikki latu 3,3 km'), { name: 'Hermanni-Viikki latu 3,3 km', facts: '' });
  assert.deepEqual(readTrackName('Latu (vanha)'), { name: 'Latu (vanha)', facts: '' });
});

test('what is open now, and what nobody has told lately', () => {
  const items = normalizeSports({ results: [
    unit(4, [406], [told('ice_skating_field_condition', 'plowed', 1, { quality: 'good', name: { en: 'Cleared of snow' } })]),
    unit(1, [191], [told('ski_trail_condition', 'good', 0.5, good), told('ski_trail_condition', 'closed', 9, { quality: 'unusable' }), told('ski_trail_maintenance', 'maintenance_finished', 0.2)]),
    unit(2, [191], [told('ski_trail_condition', 'good', 40, good)]),
    unit(3, [191], [told('ski_trail_condition', 'snowless', 2, { quality: 'unusable', name: { en: 'Lack of snow' } })]),
    unit(5, [406], [told('ice_skating_field_condition', 'freezing_started', 2, { quality: 'unusable', name: { en: 'The icing has begun' } })]),
    unit(6, [731], [told('measured_swimming_water_temperature', 2.62, 0.1), told('swimming_water_temperature', '15-17', 120), told('notice', { fi: ' ' }, 1)]),
    unit(7, [731], [told('swimming_water_temperature', '17-19', 3)]), unit(8, [731], [told('measured_swimming_water_temperature', 20, 5)]),
    unit(9, [999], []), { id: 10, services: [191], name: { fi: 'x' } }] }, NOW);
  assert.deepEqual(items.map(({ id, kind }) => [id, kind]), [[1, 'ski'], [2, 'ski'], [3, 'ski'], [4, 'ice'], [5, 'ice'], [6, 'swim'], [7, 'swim'], [8, 'swim']]);
  assert.deepEqual(items.map(isOn), [true, false, false, true, true, true, true, false]);
  assert.deepEqual([items[5].water.text, items[6].water.text, items[5].notice], ['2.6 °C', '17 to 19 °C', '']);
  assert.equal(sportWords(items[0], () => 'today'), 'good, reported today, groomed today');
  assert.equal(sportsText(items), '1 ski track, 1 ice rink open');
  assert.deepEqual([sportsText(items.slice(5)), sportsText(items.slice(1, 3))], ['water 2.6 °C', 'none open']);
  assert.deepEqual([[60.29, 24.55], [60.45, 22.27]].map(([lat, lon]) => hasSports({ lat, lon })), [true, false]);
});
