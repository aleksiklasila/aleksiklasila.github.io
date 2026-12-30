import assert from 'node:assert/strict';
import test from 'node:test';
import { compactSites, compactTariffs, forTrip, inBoxes, liveText, noteStatuses, priceOf, toPlace, viewSite } from '../js/charging.js';

const NOW = Date.parse('2026-12-29T10:00:00Z'); // Tuesday noon in Finland
const evse = (id, standard, kw, tariffIds = []) => ({ id, connectors: [{ standard, maxElectricPower: kw * 1000, tariffIds }] });
const site = (id, evses, more = {}) => ({ geometry: { type: 'Point', coordinates: [25, 60] }, properties: { id, name: id, operator: { details: { name: 'Op' } }, address: { street: 'Tie 1', city: 'Espoo' }, evses, ...more } });
const energy = (price, more = {}, rules) => ({ id: 't', currency: 'EUR', taxIncluded: 'YES', elements: [{ priceComponents: [{ type: 'ENERGY', price, vat: 25.5 }], ...(rules && { restrictions: rules }) }], ...more });
const read = (tariff) => compactTariffs([tariff])[tariff.id];

test('points of a kind are counted together, the fastest first', () => {
  const [one] = compactSites([site('a', [evse('1', 'IEC_62196_T2', 22), evse('2', 'IEC_62196_T2_COMBO', 150, ['t']), evse('3', 'IEC_62196_T2_COMBO', 150, ['t'])])]);
  assert.deepEqual(one.groups.map(({ plugs, kw, ids }) => [plugs, kw, ids]), [['CCS', 150, ['2', '3']], ['Type 2', 22, ['1']]]);
  assert.equal(one.street, 'Tie 1, Espoo');
  assert.deepEqual(compactSites(['Sales Demo Unit', 'Eve Mini Virta Stock', 'Testamentti', 'Lohja, Finland'].map((name, i) => site(String(i), [evse('1', 'MCS', 1)], { name }))).map((s) => s.name), ['', 'Testamentti', 'Op Lohja']);
  assert.deepEqual(compactSites([site('empty', []), { ...site('nowhere', [evse('1', 'MCS', 1)]), geometry: null }]), []);
});

test('hours are written the way the rest of the page reads them', () => {
  const hours = (more) => compactSites([site('a', [evse('1', 'CHADEMO', 50)], more)])[0].hours;
  assert.equal(hours({ openingTimes: { twentyFourSeven: true } }), '24/7');
  assert.equal(hours({ openingTimes: { regularHours: ['MONDAY', 'TUESDAY'].map((weekday) => ({ weekday, periodBegin: '07:00', periodEnd: '18:00' })) } }), 'Mo,Tu 07:00-18:00');
  assert.equal(hours({}), '');
});

test('prices are with tax, for now, and tell of fees that come later', () => {
  assert.equal(priceOf(read(energy(0.45)), NOW).text, '0.45 €/kWh');
  assert.equal(priceOf(read(energy(0.2, { taxIncluded: 'NO' })), NOW).text, '0.25 €/kWh');
  assert.equal(priceOf(read(energy(0)), NOW), null, 'zero is no promise');
  const night = energy(0.1, {}, { startTime: '22:00', endTime: '07:00' });
  night.elements.push({ priceComponents: [{ type: 'ENERGY', price: 0.3 }], restrictions: { startTime: '07:00', endTime: '22:00' } }, { priceComponents: [{ type: 'PARKING_TIME', price: 6 }], restrictions: { minDuration: 7200 } });
  assert.equal(priceOf(read(night), NOW).text, '0.30 €/kWh, 6.00 €/h more after 2 h');
  assert.equal(priceOf(read(night), NOW + 12 * 3600000).energy, 0.1);
  assert.equal(priceOf(read(energy(0.5, {}, { dayOfWeek: ['MONDAY'] })), NOW), null);
});

test('what is free: out of order and unknown points are not counted as either', () => {
  assert.deepEqual(['FFB', 'BB', 'B', 'X', '??', 'FX?'].map((states) => [liveText(states).open, liveText(states).text]), [
    [true, '2 of 3 free now'], [false, 'All 2 in use now'], [false, 'In use now'], [false, 'Out of order'], [null, 'Not known whether it is free'], [true, '1 of 1 free now, 1 out of order, 1 not known']]);
});

test('a state that nobody has confirmed for a month is unknown, and changes replace what was there', () => {
  const [compact] = compactSites([site('a', ['1', '2', '3'].map((id) => evse(id, 'IEC_62196_T2', 22)))]);
  const known = new Map();
  noteStatuses(known, [{ evseId: '1', status: 'AVAILABLE', lastUpdatedAt: '2026-12-29T09:00:00Z' }, { evseId: '2', status: 'AVAILABLE', lastUpdatedAt: '2026-10-01T09:00:00Z' }]);
  assert.equal(viewSite(compact, known, {}, NOW).groups[0].states, 'F??');
  noteStatuses(known, [{ evseId: '1', status: 'CHARGING', lastUpdatedAt: '2026-12-29T09:59:00Z' }]);
  assert.equal(viewSite(compact, known, {}, NOW).groups[0].states, 'B??');
});

test('a place counts only the points that are fast enough', () => {
  const view = { id: 'a', name: 'A', operator: 'Op', groups: [{ plugs: 'CCS', kw: 150, price: { energy: 0.5, text: '0.50 €/kWh' }, states: 'BB' }, { plugs: 'Type 2', kw: 22, price: null, states: 'FF' }] };
  assert.equal(toPlace(view).live.text, '2 of 4 free now');
  const fast = toPlace(view, 50);
  assert.deepEqual([fast.live.text, fast.offer, fast.points], ['All 2 in use now', '150 kW, 0.50 €/kWh', ['2 × CCS, 150 kW, 0.50 €/kWh']]);
  assert.equal(toPlace(view, 200), null);
});

test('a trip gets fast stations when there are some, and never those out of order', () => {
  const make = (id, kw, states = 'F') => ({ id, name: id, groups: [{ plugs: 'CCS', kw, price: null, states }] });
  assert.deepEqual(forTrip([make('slow', 11), make('a', 50), make('b', 150), make('c', 300), make('dead', 300, 'X')]).map((place) => place.name), ['a', 'b', 'c']);
  assert.deepEqual(forTrip([make('slow', 11), make('a', 50)]).map((place) => place.name), ['slow', 'a']);
  assert.equal(inBoxes([{ south: 1, north: 2, west: 1, east: 2 }], { lat: 1.5, lon: 3 }), false);
});
