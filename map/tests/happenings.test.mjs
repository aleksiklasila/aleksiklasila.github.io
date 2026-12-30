import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { addDays, addMonths, chosenOnes, cityCalendars, cityKind, comingNear, countByDay, fromCity, geohash, isLong, monthWeeks, normalizeTickets, onDay, weekendFrom, readCalendarFile, readHappenings, ticketUrl } from '../js/happenings.js';
import { whenParts, whenText } from '../js/happenings-panel.js';
import { calendarFile } from '../js/trip-plan.js';

const OULU = { lat: 65.012, lon: 25.468 };
const now = new Date(2026, 11, 29, 12).getTime();
const list = (events) => readHappenings({ updated: '2026-12-29', events: events.map((e) => ({ kind: 'festival', town: 'Oulu', ...OULU, ...e })) }).items;

test('the saved list is whole: known kinds, real days, places in or near Finland, Oulu among them', () => {
  const saved = JSON.parse(readFileSync(new URL('../data/happenings.json', import.meta.url)));
  const { items } = readHappenings(saved);
  assert.equal(items.length, saved.events.length);
  assert.equal(new Set(items.map(({ id }) => id)).size, items.length);
  assert.ok(items.every((item) => item.kind !== 'other' && item.url && !/&#?\w+;/.test(item.name) && item.lat > 58 && item.lat < 70.2 && item.lon > 19 && item.lon < 32));
  assert.ok(items.every((item) => item.end - item.start < 200 * 86400000));
  assert.ok(comingNear(items, OULU, 50000, now).length >= 5);
});

test('coming ones by day: over, too far and repeated ones are left out, long ones do not fill the month', () => {
  const items = list([{ name: 'Over', start: '2026-12-28' }, { name: 'Tonight', start: '2026-12-29' }, { name: 'Weekend', start: '2027-01-02', end: '2027-01-03' }, { name: 'Exhibition', start: '2026-12-01', end: '2027-02-01' }, { name: 'Far', start: '2027-01-02', lat: 60, lon: 25 }, { name: 'Off', start: '2027-01-02', cancelled: true }]);
  const near = comingNear([...items, { ...items[2], id: 'ticket/1', name: 'Weekend!' }], OULU, 100000, now);
  assert.deepEqual(near.map(({ name }) => name), ['Tonight', 'Weekend', 'Off', 'Exhibition']);
  assert.deepEqual([...countByDay(near)], [['2026-12-29', 1], ['2027-01-02', 1], ['2027-01-03', 1]]);
  assert.deepEqual(onDay(near, '2027-01-03').map(({ name }) => name), ['Weekend', 'Exhibition']);
  assert.ok(isLong(near[3]));
  assert.deepEqual(near.map((item) => whenText(item, now)), ['today', 'Sat 2 Jan to Sun 3 Jan', 'Sat 2 Jan', 'until Mon 1 Feb']);
});

test('months are whole weeks from Monday', () => {
  const weeks = monthWeeks('2027-01', '2026-12-29');
  assert.deepEqual([weeks.length, weeks[0][0], weeks.at(-1)[6]], [5, '2026-12-28', '2027-01-31']);
  const rolling = monthWeeks('2026-12', '2026-12-29');
  assert.deepEqual([rolling.length, rolling[0][0], rolling.at(-1)[6]], [5, '2026-12-28', '2027-01-31']);
  assert.deepEqual([addDays('2027-03-27', 2), addMonths('2026-12', 1), addMonths('2027-01', -1)], ['2027-03-29', '2027-01', '2026-12']);
  assert.equal(monthWeeks('2027-02', '2026-12-29').flat().length, 28);
});

test('a night out belongs to the evening it began', () => {
  const at = (d, h) => new Date(2027, 0, d, h).getTime();
  const item = fromCity({ id: 'a', name: 'Joulutori', lat: 60, lon: 25, place: 'P', start: at(1, 21), end: at(2, 2), free: true, url: null });
  assert.deepEqual([item.first, item.last, item.kind], ['2027-01-01', '2027-01-01', 'market']);
});

test('calendar files: folded lines, whole days, repeating and finished ones', () => {
  const text = ['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'UID:1', 'SUMMARY:Kärpät\\, home', '  game', 'DTSTART:20270102T160000Z', 'DTEND:20270102T183000Z', 'GEO:65.01;25.49', 'LOCATION:Oulun Energia', ' Areena', 'BEGIN:VALARM', 'DESCRIPTION:x', 'SUMMARY:Alarm', 'END:VALARM', 'END:VEVENT',
    'BEGIN:VEVENT', 'SUMMARY:Fair', 'DTSTART;VALUE=DATE:20270109', 'DTEND;VALUE=DATE:20270111', 'RRULE:FREQ=YEARLY', 'URL:javascript:alert(1)', 'END:VEVENT', 'BEGIN:VEVENT', 'SUMMARY:Old', 'DTSTART:20200101T100000', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const { items, repeating } = readCalendarFile(text, now);
  assert.deepEqual(items.map((i) => [i.name, i.place, i.lat, i.first, i.last, i.url]), [['Kärpät, home game', 'Oulun EnergiaAreena', 65.01, '2027-01-02', '2027-01-02', null], ['Fair', '', undefined, '2027-01-09', '2027-01-10', null]]);
  assert.equal(repeating, 1);
  assert.deepEqual(comingNear(items, { lat: 0, lon: 0 }, 1000, now).map(({ name }) => name), ['Fair']);
  assert.throws(() => readCalendarFile('<html>'), /not a calendar file/);
});

test('what is kept in a calendar comes back the same', () => {
  const [item] = list([{ name: 'Qstock, Oulu', start: '2027-07-30', end: '2027-07-31' }]);
  const text = calendarFile([{ at: item.start, title: item.name, text: '', place: item.place, until: item.end, days: [item.first, addDays(item.last, 1)] }], now);
  assert.ok(!text.includes('VALARM'));
  const [back] = readCalendarFile(text, now).items;
  assert.deepEqual([back.name, back.first, back.last, back.place], ['Qstock, Oulu', '2027-07-30', '2027-07-31', 'Oulu']);
});

test('Ticketmaster: the question and the answer', () => {
  assert.equal(geohash(57.64911, 10.40744, 11), 'u4pruydqqvj');
  const url = new URL(ticketUrl('KEY', OULU, 50000, now, now + 1000));
  assert.deepEqual([url.searchParams.get('radius'), url.searchParams.get('unit'), url.searchParams.get('countryCode')], ['50', 'km', null]);
  assert.equal(new URL(ticketUrl('KEY', OULU, Infinity, now, now)).searchParams.get('countryCode'), 'FI');
  const event = (more, dates) => ({ id: 'x', name: 'Gig', url: 'https://t.example/', classifications: [{ segment: { name: 'Music' } }], dates: { start: { localDate: '2027-01-02', dateTime: '2027-01-02T17:00:00Z' }, status: { code: 'onsale' }, ...dates }, _embedded: { venues: [{ name: 'Teatria', city: { name: 'Oulu' }, location: { latitude: '65.0', longitude: '25.5' } }] }, ...more });
  const { items, total } = normalizeTickets({ _embedded: { events: [event(), event({ id: 'day' }, { start: { localDate: '2027-01-03', noSpecificTime: true } }), event({ id: 'off' }, { status: { code: 'cancelled' } }), event({ _embedded: {} }), event({}, { start: { dateTBD: true } })] }, page: { totalElements: 300 } });
  assert.deepEqual(items.map((i) => [i.kind, i.place, i.allDay, i.cancelled]), [['music', 'Teatria, Oulu', false, false], ['music', 'Teatria, Oulu', true, false], ['music', 'Teatria, Oulu', false, true]]);
  assert.deepEqual([total, normalizeTickets({ page: { totalElements: 0 } }).items], [300, []]);
});

test('city calendars near an area', () => {
  assert.deepEqual(cityCalendars(OULU).map(({ name }) => name), ['Oulu']);
  assert.deepEqual(cityCalendars({ lat: 60.17, lon: 24.94 }).map(({ name }) => name), ['Helsinki', 'Kerava']);
});

test('the coming weekend, or what is left of it', () => {
  assert.deepEqual(weekendFrom('2026-12-29'), { day: '2027-01-02', until: '2027-01-03' });
  assert.deepEqual(weekendFrom('2027-01-02'), { day: '2027-01-02', until: '2027-01-03' });
  assert.deepEqual(weekendFrom('2027-01-03'), { day: '2027-01-03', until: '2027-01-03' });
  const items = [['A', '2027-01-01', '2027-01-02'], ['B', '2027-01-03', '2027-01-03'], ['C', '2027-01-04', '2027-01-04']].map(([name, first, last]) => ({ name, first, last, start: 0 }));
  assert.deepEqual(onDay(items, '2027-01-02', '2027-01-03').map(({ name }) => name), ['A', 'B']);
  assert.deepEqual(onDay(items, '2027-01-02', null).map(({ name }) => name), ['A']);
});

test('in a list the day or the time stands in front', () => {
  const at = (day, clock) => new Date(`${day}T${clock}`).getTime();
  const time = at('2026-12-29', '18:30');
  const timed = (first, from, to) => ({ first, last: first, start: at(first, from), end: to && at(first, to), allDay: false });
  assert.deepEqual(whenParts(timed('2026-12-29', '19:30', '22:00'), time), { top: 'Today', big: '19:30', rest: 'Until 22:00' });
  assert.deepEqual(whenParts(timed('2026-12-29', '18:00', '20:00'), time), { top: '', big: 'Now', rest: 'Until 20:00' });
  assert.deepEqual(whenParts(timed('2026-12-31', '18:00', null), time), { top: 'Thu', big: '31 Dec', rest: '18:00' });
  const days = (first, last) => ({ first, last, start: at(first, '00:00'), allDay: true });
  assert.deepEqual(whenParts(days('2027-01-15', '2027-01-16'), time), { top: 'Fri', big: '15 Jan', rest: 'Until 16 Jan' });
  assert.deepEqual(whenParts(days('2027-01-15', '2027-01-17'), time, '2027-01-16'), { top: 'Since', big: '15 Jan', rest: 'Until 17 Jan' });
  assert.deepEqual(whenParts(days('2026-12-29', '2026-12-29'), time), { top: 'Today', big: '29 Dec', rest: '' });
  assert.deepEqual(whenParts(days('2026-12-28', '2026-12-30'), time), { top: '', big: 'Now', rest: 'Until 30 Dec' });
});

test('city events are sorted by what their tags say, and an evening is what goes on after six', () => {
  const kind = (name, topics, audience = []) => cityKind(name, [topics.map((id) => `yso:${id}`), audience.map((id) => `yso:${id}`)]);
  assert.equal(kind('HIFK - Ässät', ['p12697', 'p965']), 'sport');
  assert.equal(kind('Orchestra', ['p11185', 'p1808', 'p2433', 'p5590']), 'music');
  assert.equal(kind('Premiere', ['p2625']), 'stage');
  assert.equal(kind('Baby group', ['p316', 'p1808'], ['p20513']), 'kids');
  assert.equal(kind('Family film', ['p1235', 'p13050']), 'kids');
  assert.equal(kind('Exhibition', ['p5121'], ['p13050']), 'stage');
  assert.equal(kind('Table tennis for older people', ['p916'], ['p2433']), 'city');
  assert.equal(kind('Club with every tag', ['p1808', 'a', 'b', 'c', 'd', 'e', 'f']), 'city');
  assert.equal(cityKind('Joulutori'), 'market');
  assert.equal(cityKind('Something'), 'city'); // saved by an earlier version, without tags
  const at = (from, to) => fromCity({ id: `${from}`, name: `From ${from}`, lat: 60, lon: 25, place: '', start: new Date(2027, 0, 5, from).getTime(), end: to && new Date(2027, 0, 5, to).getTime() });
  const items = [at(9, 16), at(10, 18), at(17, 19), at(17), at(12, 21), ...list([{ name: 'All day', start: '2027-01-05' }])];
  const chosen = (more) => chosenOnes(items, { day: '2027-01-05', until: null, kind: '', ...more }).map(({ name }) => name);
  assert.deepEqual(chosen({ evening: true }), ['All day', 'From 12', 'From 17', 'From 17']);
  assert.equal(chosen({}).length, 6);
  assert.deepEqual(chosen({ kind: 'festival', evening: true }), ['All day']);
});
