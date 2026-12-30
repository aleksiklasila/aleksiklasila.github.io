import assert from 'node:assert/strict';
import test from 'node:test';
import { dragZoom, isSecond } from '../js/gestures.js';
import { SETTINGS, cleanSettings, createSettings } from '../js/settings.js';

test('the usual settings are the first ones, and only what differs is kept', () => {
  const settings = createSettings(() => {});
  assert.deepEqual(Object.keys(SETTINGS).map(settings.get), ['usual', 'dark', 'fi', 'free', 'stay', 'panel', 'text', 'panel', 'hold', 'exact', 'on', 'off', 'right']);
  assert.deepEqual(cleanSettings({ sheet: 'snap', pins: 'panel', hand: 'up', other: 'x', zoom: 3 }), { sheet: 'snap' });
  assert.deepEqual([cleanSettings(null), cleanSettings('x')], [{}, {}]);
});
test('a setting that is changed tells so, and goes back', () => {
  let times = 0;
  const settings = createSettings(() => { times += 1; });
  settings.set('sheet', 'snap');
  assert.deepEqual([settings.get('sheet'), settings.own], ['snap', { sheet: 'snap' }]);
  settings.take({ sheet: 'still', hand: 'left' });
  assert.deepEqual(settings.own, { sheet: 'snap', hand: 'left' }, 'what is set here stays');
  settings.reset();
  assert.deepEqual([settings.get('sheet'), times], ['free', 3]);
});
test('dragging after a second tap zooms by the distance, within the limits', () => {
  assert.deepEqual([dragZoom(12, 90, 0, 20), dragZoom(12, -45, 0, 20), dragZoom(19, 900, 0, 20)], [13, 11.5, 20]);
});
test('a second tap comes soon and at the same place', () => {
  const tap = { time: 1000, x: 100, y: 100 };
  assert.deepEqual([isSecond(tap, 1200, 110, 95), isSecond(tap, 1400, 100, 100), isSecond(tap, 1100, 180, 100), isSecond(null, 1100, 100, 100)], [true, false, false, false]);
});
