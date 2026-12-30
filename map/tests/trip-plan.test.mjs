import assert from 'node:assert/strict';
import test from 'node:test';
import { readShare, writeShare } from '../js/share.js';
import { calendarFile, cleanPlan, guessBack, planState, planText } from '../js/trip-plan.js';

const HOUR = 3600000;
const start = Date.UTC(2026, 11, 29, 8);
const plan = { who: 'Aino & Väinö', car: 'ABC-123', other: 'Kota 🏕', start, back: start + 5 * HOUR, wait: 2 };

test('a trip plan comes back from a link the same, and broken ones do not', () => {
  assert.deepEqual(readShare(`#c=60.3,24.5${writeShare({ tab: 'plan', section: 'tripplan', plan })}`).plan, plan);
  assert.equal(readShare('#c=60.3,24.5').plan, null);
  assert.equal(readShare('#t=%%%').plan, null);
  for (const change of [{ back: start }, { back: start - 1 }, { wait: 5 }, { start: NaN }, { back: start + 90 * 24 * HOUR }]) assert.equal(cleanPlan({ ...plan, ...change }), null, JSON.stringify(change));
  assert.equal(cleanPlan({ ...plan, who: `a\n\n112 ${'x'.repeat(500)}` }).who.length, 80);
});

test('what the contact should do follows the clock', () => {
  assert.deepEqual([-1, 1, 5, 6.9, 7].map((hours) => planState(plan, start + hours * HOUR)), ['before', 'out', 'late', 'late', 'call']);
  assert.equal(guessBack(start, 2), start + 2.5 * HOUR);
  assert.equal(guessBack(start, 2.1), start + 3 * HOUR);
});

test('the message says who, where, when and what to do, in two languages', () => {
  const trip = { name: 'Nuuksio', metres: 6800, start: { lat: 60.29413, lon: 24.55679 }, end: null };
  const text = planText(plan, trip);
  for (const part of ['Aino & Väinö', 'Nuuksio', '6.8 km', '60.29413, 24.55679', 'ABC-123', 'call me first', 'call 112 and']) assert.ok(text.includes(part), part);
  assert.ok(!text.includes('Ends at'));
  const finnish = planText({ ...plan, car: '' }, { ...trip, end: { lat: 60.3, lon: 24.5 } }, 'fi');
  for (const part of ['6,8 km', 'Päätepaikka: 60.30000', 'soita 112 ja']) assert.ok(finnish.includes(part), part);
  assert.ok(!finnish.includes('Kulkupeli'));
  assert.ok(planText(plan, { ...trip, start: { lat: 46, lon: 8 } }).includes('112 in Europe'));
});

test('the calendar file is well formed', () => {
  const file = calendarFile([{ at: start, title: 'Back, or not; ä', text: `${'ä'.repeat(100)}\nnext` }], start);
  assert.ok(file.includes('DTSTART:20261229T080000Z\r\n') && file.includes('SUMMARY:Back\\, or not\\; ä\r\n') && file.endsWith('END:VCALENDAR\r\n'));
  for (const line of file.split('\r\n')) assert.ok(new TextEncoder().encode(line).length <= 75, line);
  assert.ok(file.replaceAll('\r\n ', '').includes(`${'ä'.repeat(100)}\\nnext`));
});
