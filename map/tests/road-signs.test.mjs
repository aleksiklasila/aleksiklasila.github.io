import assert from 'node:assert/strict';
import { test } from 'node:test';
import { airOn, groupSigns, limitsOn, normalizeSigns, readScreen, signBadge, signsText } from '../js/road-signs.js';

test('what a screen says', () => {
  assert.deepEqual(readScreen(['HUONO AJOKELI']), { words: 'Poor driving conditions', level: 1 });
  assert.deepEqual(readScreen(['ERITTÄIN HUONO AJOKELI']), { words: 'Very poor driving conditions', level: 2 });
  assert.deepEqual(readScreen(['TUNNELI SULJETTU', 'TUNNELN STÄNGD', 'KIERTOTIE OMVÄG']), { words: 'Tunnel closed, detour', level: 2 });
  assert.deepEqual(readScreen(['ILMA +1 Â°C', 'TIE -0 Â°C']), { air: 1, road: 0 });
  assert.deepEqual(readScreen(['ILMA -6 °C LUFT AIR', 'TIE -5 °C VÄG ROAD']), { air: -6, road: -5 });
  assert.deepEqual(readScreen(['4 m/s', 'VIND', 'TUULI']), { wind: 4 });
  assert.deepEqual(readScreen([]), {});
  // Nothing is lost: an unknown text stays as it is, and so does what comes with a known one.
  assert.deepEqual(readScreen(['LAUTTA EI KULJE']), { words: 'LAUTTA EI KULJE', level: 1, foreign: true });
  assert.equal(readScreen(['TIETYÖ', 'KLO 21-06']).more, 'TIETYÖ KLO 21-06');
});

test('extra time matters only when it is long', () => {
  const said = readScreen(['VIIVYTYS FÖRDRÖJNING', '[tie_3] +0 min  [tie_7] +1 min', 'KEHÄ I RING via [tie_45] +0 min']);
  assert.deepEqual(said, { words: 'Extra time: road 7 1 min; none: road 3, Ring I via road 45', level: 0 });
  assert.equal(readScreen(['VIIVYTYS FÖRDRÖJNING', '[tie_1] +12 min']).level, 1);
  assert.equal(readScreen(['VIIVYTYS', '[tie_1] +0 min']).words, 'No extra time: road 1');
});

const sign = (id, more = {}, lon = 25.5) => ({ geometry: { type: 'Point', coordinates: [lon, 65] }, properties: { id, type: 'INFORMATION', reliability: 'NORMAL', roadAddress: '4 367 1251', effectDate: '2026-12-29T11:35:31Z', textRows: [], ...more } });
const says = (...rows) => ({ textRows: rows.map((text, i) => ({ screen: 1, rowNumber: i + 1, text })) });

test('dark and faulty signs are left out, and a sign that changes is a new pin', () => {
  const read = (...features) => normalizeSigns({ features });
  assert.equal(read(sign('a'), sign('b', { type: 'WARNING' }), sign('c', { ...says('TIETYÖ'), reliability: 'MALFUNCTION' }), sign('d', { type: 'SPEEDLIMIT' }), { geometry: null, properties: {} }).length, 0);
  const [limit, symbol, both] = read(sign('a', { type: 'SPEEDLIMIT', displayValue: '80' }), sign('b', { type: 'WARNING', displayValue: '142' }), sign('c', { displayValue: '144', ...says('PAIKOIN LIUKASTA') }));
  assert.deepEqual([limit.kind, limit.limit, limit.road, signBadge(limit)], ['limit', 80, '4', '80']);
  assert.deepEqual([symbol.words, symbol.level], ['Roadworks', 1]);
  assert.equal(both.words, 'Slippery in places');
  assert.notEqual(read(sign('a', { type: 'SPEEDLIMIT', displayValue: '100' }))[0].id, limit.id);
});

test('an area in short', () => {
  const list = normalizeSigns({ features: [sign('1', says('HUONO AJOKELI')), sign('2', says('HUONO AJOKELI')), sign('3', says('TIE SULJETTU')), sign('4', { type: 'SPEEDLIMIT', displayValue: '100' }), sign('5', { type: 'SPEEDLIMIT', displayValue: '80' }), sign('6', { type: 'SPEEDLIMIT', displayValue: '100' }), sign('7', says('ILMA -1 °C', 'TIE +0 °C')), sign('8', says('ILMA +2 °C'))] }).map((one, i) => ({ ...one, distance: i * 1000 }));
  assert.deepEqual(groupSigns(list).map(({ words, signs }) => [words, signs.length]), [['Road closed', 1], ['Poor driving conditions', 2]]);
  assert.deepEqual(signsText(list, (m) => `${m} m`), { level: 2, text: 'Road closed, 2000 m away, and 1 other message' });
  assert.deepEqual(limitsOn(list), [[80, 1], [100, 2]]);
  assert.equal(airOn(list), 'Air -1 to 2 °C, road 0 °C on 2 signs');
  assert.deepEqual(signsText(list.slice(3), String), { level: 0, quiet: true, text: 'Nothing special on 5 signs' });
  assert.equal(signsText([], String), null);
  assert.equal(airOn([]), '');
});
