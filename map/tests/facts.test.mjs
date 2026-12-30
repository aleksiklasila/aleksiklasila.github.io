import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DAY_PARTS, chosenDay, comingWeekday, hoursWords, isKnown, nearestOfKinds, openState, passes, payNow, payThen, readFacts, readSeasons, stateOn, stateThen, switchFilter, sortKey, sortsOf, usefulFilters, kindFromTags, apartPlaces } from '../js/facts.js';
import { isHoliday, eveOf } from '../js/holidays.js';
import { placeKind, placeName } from '../js/config.js';
import { isTrial, roadName } from '../js/util.js';

const at = (text) => Date.parse(`${text}Z`); // 2026-12-28 is a Monday

test('tags become facts, and what matters most becomes a warning', () => {
  assert.deepEqual(readFacts({ amenity: 'toilets', fee: 'no', access: 'yes', wheelchair: 'limited', 'toilets:disposal': 'pitlatrine', check_date: '2026-10-01' }, 'toilet'),
    { facts: ['Free', 'Dry toilet', 'Limited wheelchair access'], checked: '2026-10' });
  assert.equal(readFacts({ access: 'private' }, 'shelter').warn, 'Private');
  assert.deepEqual(readFacts({}, 'peak'), {});
  assert.deepEqual(readFacts({ ele: '718.5' }, 'peak').facts, ['719 m above sea level']);
  assert.deepEqual(readFacts({ fee: 'yes', charge: '5 EUR', wood_provided: 'no' }, 'fire').facts, ['Costs 5 EUR', 'Bring your own firewood']);
});

test('water is only called safe to drink when somebody says so', () => {
  assert.match(readFacts({ natural: 'spring' }, 'water').warn, /Not known/);
  assert.deepEqual(readFacts({ natural: 'spring', drinking_water: 'yes' }, 'water'), { facts: ['Drinking water'] });
  assert.equal(readFacts({ amenity: 'drinking_water', operational_status: 'broken' }, 'water').warn, 'Reported out of order');
  assert.equal(readFacts({ natural: 'spring', drinking_water: 'no' }, 'water').warn, 'Not drinking water');
});

test('seasons', () => {
  assert.deepEqual(readSeasons('spring;summer;autumn', 12), { text: 'Out of season: only in spring, summer and autumn', off: true });
  assert.deepEqual(readSeasons('winter', 1), { text: 'Only in winter', off: false });
  assert.equal(readSeasons('yes', 1).text, 'Only part of the year');
  assert.equal(readSeasons(undefined, 1), null);
});

test('open or closed now, and until when', () => {
  const now = at('2026-12-28T12:00');
  assert.deepEqual(openState('24/7', now), { open: true, text: 'Open all the time' });
  assert.deepEqual(openState('Mo-Fr 07:30-15:45', now), { open: true, text: 'Open now, closes 15:45' });
  assert.deepEqual(openState('Mo-Fr 07:30-10:00,13:00-15:45', now), { open: false, text: 'Closed now, opens 13:00' });
  assert.deepEqual(openState('Mo-Fr 07:30-15:45', at('2026-12-26T12:00')), { open: false, text: 'Closed now, opens Mon 07:30' });
  assert.deepEqual(openState('Mo-Su 06:00-23:00', at('2026-12-28T23:30')), { open: false, text: 'Closed now, opens tomorrow 06:00' });
  assert.deepEqual(openState('07:00-18:00', now), { open: true, text: 'Open now, closes 18:00' });
  assert.deepEqual(openState('Mo-Su 10:00-20:00; Mo off; PH off', now), { open: false, text: 'Closed now, opens tomorrow 10:00' });
});

test('hours over midnight and parts of the year', () => {
  assert.deepEqual(openState('Su 20:00-02:00', at('2026-12-28T01:00')), { open: true, text: 'Open now, closes 02:00' });
  assert.deepEqual(openState('Apr-Oct 08:00-20:00', at('2026-12-28T12:00')), { open: false, text: 'Closed now' });
  assert.equal(openState('Nov 15-Mar 31: 08:00-20:00', at('2026-12-28T12:00')).open, true);
  assert.equal(openState('May 1-Sep 15 Mo-Fr 09:00-17:00', at('2026-06-01T12:00')).open, true);
});

test('nothing is claimed about hours that are not understood', () => {
  for (const hours of ['"by appointment only"', 'sunrise-sunset', 'Mo[1] 10:00-12:00', 'week 10-20 Mo 10:00-12:00', 'Mo-Fr 10:00+', 'PH off', '', undefined, 'whenever', '99:99-10']) assert.equal(openState(hours, at('2026-12-28T12:00')), null, String(hours));
});

test('filters take away what is known to be closed, and keep only what says free or accessible', () => {
  const now = at('2026-12-28T12:00');
  const place = (tags, category = 'toilet') => ({ hours: tags.opening_hours, ...readFacts(tags, category) });
  const keeps = (key, tags) => passes(place(tags), new Set([key]), now);
  assert.equal(keeps('usable', {}), true);
  assert.equal(keeps('usable', { opening_hours: 'something odd' }), true);
  for (const tags of [{ access: 'private' }, { operational_status: 'broken' }, { seasonal: 'summer' }, { opening_hours: 'Tu 10:00-12:00' }]) assert.equal(keeps('usable', tags), false, JSON.stringify(tags));
  assert.equal(keeps('usable', { access: 'customers' }), true);
  assert.deepEqual([keeps('free', {}), keeps('free', { fee: 'no' }), keeps('free', { fee: 'yes' })], [false, true, false]);
  assert.deepEqual([keeps('wheelchair', { wheelchair: 'yes' }), keeps('wheelchair', { wheelchair: 'limited' })], [true, false]);
  assert.deepEqual([isKnown(place({}), 'free'), isKnown(place({ fee: 'yes' }), 'free'), isKnown(place({ wheelchair: 'no' }), 'wheelchair')], [false, true, true]);
  assert.equal(passes(place({ fee: 'no', access: 'private' }), new Set(['usable', 'free']), now), false);
});

test('public holidays in Finland', () => {
  const holidays = (year) => Array.from({ length: 366 }, (_, i) => new Date(Date.UTC(year, 0, 1 + i))).filter((day) => day.getUTCFullYear() === year && isHoliday(day)).map((day) => day.toISOString().slice(5, 10));
  assert.deepEqual(holidays(2026), ['01-01', '01-06', '04-03', '04-05', '04-06', '05-01', '05-14', '05-24', '06-20', '10-31', '12-06', '12-25', '12-26']);
  assert.deepEqual(holidays(2027), ['01-01', '01-06', '03-26', '03-28', '03-29', '05-01', '05-06', '05-16', '06-26', '11-06', '12-06', '12-25', '12-26']);
});

test('on a public holiday the usual hours are not taken for granted', () => {
  const now = at('2027-01-01T12:00'); // a Friday
  assert.deepEqual(openState('Mo-Fr 10:00-20:00', now, isHoliday), { open: null, text: 'Public holiday today: check the hours' });
  assert.deepEqual(openState('Mo-Fr 10:00-20:00; PH off', now, isHoliday), { open: false, text: 'Closed now, opens Mon 10:00' });
  assert.deepEqual(openState('Mo-Fr 10:00-20:00; PH 12:00-18:00', now, isHoliday), { open: true, text: 'Open now, closes 18:00' });
  assert.equal(openState('24/7', now, isHoliday).open, true);
  assert.equal(openState('Mo-Fr 10:00-20:00; PH off', now).open, true);
});

test('the nearest usable place of each kind', () => {
  const noon = Date.UTC(2026, 11, 29, 12);
  const place = (category, distance, more = {}) => ({ category, distance, ...more });
  const list = [place('toilet', 10, { shut: true }), place('toilet', 20), place('fire', 30), place('toilet', 40), place('hut', 50, { shut: true }), place('hut', 60, { shut: true })];
  assert.deepEqual(nearestOfKinds(list, noon).map(({ place: p, count, nearer }) => [p.category, p.distance, count, nearer]), [['toilet', 20, 3, 1], ['fire', 30, 1, 0], ['hut', 50, 2, 0]]);
  assert.deepEqual(nearestOfKinds([], noon), []);
});

test('the hours on a coming weekday', () => {
  const tuesday = Date.parse('2026-12-29T15:00Z');
  const oulu = { lat: 65.01, lon: 25.47 };
  const place = (hours, more) => ({ ...oulu, hours, ...more });
  assert.deepEqual([1, 2, 5, 0].map((day) => [comingWeekday(day, tuesday).name, comingWeekday(day, tuesday).ahead]), [['today', 0], ['tomorrow', 1], ['Saturday', 4], ['Monday', 6]]);
  const flea = place('Mo-Fr 11:00-19:00; Sa-Su 10:00-19:00');
  assert.deepEqual(stateOn(flea, 5, tuesday), { open: true, text: 'Saturday 10:00–19:00' });
  assert.deepEqual(stateOn(flea, 1, tuesday), { open: true, text: 'Today 11:00–19:00' });
  assert.deepEqual(stateOn(flea, 4, tuesday), { open: null, text: 'Friday is New Year’s Day: check the hours, usually 11:00–19:00' }, 'New Year');
  assert.deepEqual(stateOn(place('Mo-Fr 10:00-12:00,13:00-17:00'), 5, tuesday), { open: false, text: 'Saturday closed' });
  assert.equal(stateOn(place('Mo-Fr 10:00-12:00,13:00-17:00'), 2, tuesday).text, 'Tomorrow 10:00–12:00, 13:00–17:00');
  assert.equal(stateOn(place('24/7'), 5, tuesday).text, 'Saturday all day');
  assert.equal(stateOn(place(''), 5, tuesday), null);
  assert.deepEqual(['Mo-Fr 10:00-18:15', 'Mo-Fr 10:00-20:00', '24/7'].map((hours) => stateOn(place(hours), 2, tuesday, DAY_PARTS.evening).open), [false, true, true]);
  assert.deepEqual(['Mo-Su 08:00-24:00', '24/7', 'Mo-Su 18:00-04:00'].map((hours) => stateOn(place(hours), 2, tuesday, [23, 30, 3]).open), [false, true, true], 'at night');
  assert.equal(stateOn(place('', { seasons: 'summer' }), 5, tuesday).open, false);
});

test('a day filter hides what is closed then, and goes with no other about time', () => {
  const filters = new Set(['usable', 'free']);
  switchFilter(filters, 'sat');
  assert.deepEqual([...filters], ['free', 'sat']);
  assert.equal(chosenDay(filters), 5);
  switchFilter(filters, 'sun');
  assert.deepEqual([...filters], ['free', 'sun']);
  switchFilter(filters, 'sun');
  switchFilter(filters, 'usable');
  assert.deepEqual([...filters], ['free', 'usable']);
  assert.equal(chosenDay(filters), null);
  const at = Date.parse('2026-12-29T15:00Z');
  const shops = [{ hours: 'Mo-Fr 10:00-18:00' }, { hours: 'Sa 10:00-15:00' }, { hours: '' }, { hours: 'Sa 10:00-15:00', shut: true }].map((one) => ({ lat: 65, lon: 25, ...one }));
  assert.deepEqual(shops.map((one) => passes(one, new Set(['sat']), at)), [false, true, true, false]);
});

test('a place without a name is called what it is', () => {
  const kind = kindFromTags({ man_made: 'tower', 'tower:type': 'observation' }, 'view');
  assert.deepEqual([kind, placeName({ category: 'view', kind }), placeName({ category: 'peak', kind: kindFromTags({ natural: 'peak' }, 'peak') }), placeName({ category: 'swim', name: 'Kiikeli', kind: 'Beach' })], ['Observation tower', 'Observation tower', 'Peak', 'Kiikeli']);
});
test('roads are called the same everywhere, trial stations are known', () => {
  assert.deepEqual(['vt4_Oulu_Intiö', 'Vt 4: Oulu - Muhos', 'kt51', 'Tie 815, Oulunsalo', 'Hki_Vartiokylä', null].map(roadName), ['Road 4, Oulu Intiö', 'Road 4, Oulu – Muhos', 'Road 51', 'Road 815, Oulunsalo', 'Hki Vartiokylä', '']);
  assert.deepEqual(['TEST_vt4_Oulu_ICR', 'vt4_Oulu_Testi', 'vt4_Oulu'].map(isTrial), [true, true, false]);
});

test('a place that closes soon says so', () => {
  const at = (clock) => Date.parse(`2026-12-28T${clock}Z`);
  assert.deepEqual(openState('07:00-18:00', at('17:20')), { open: true, soon: true, text: 'Closes in 40 min, 18:00' });
  assert.equal(openState('07:00-18:00', at('17:10')).soon, undefined);
  assert.equal(stateThen({ hours: '07:00-18:00', lat: 48.8, lon: 2.3 }, at('17:20')).text, 'Closes 40 min after you get there, 18:00');
});

test('toilets of one building count as one, named places never do', () => {
  const at = (lat, more = {}) => ({ lat, lon: 25.47, category: 'toilet', kind: 'Toilet', ...more });
  const places = [at(65.012), at(65.0121), at(65.0122), at(65.02), at(65.012, { name: 'WC Tori' }), at(65.012, { category: 'water', kind: 'Drinking water' })];
  assert.deepEqual(apartPlaces(places).map(({ place, beside }) => [places.indexOf(place), beside]), [[0, 2], [3, 0], [4, 0], [5, 0]]);
});

test('parking that costs money at some hours only, and how long one may stay', () => {
  const street = readFacts({ amenity: 'parking', parking: 'lane', fee: 'Mo-Fr 08:00-18:00; Sa 08:00-16:00', 'maxstay:conditional': '2 hours @ (Mo-Fr 08:00-18:00;Sa 08:00-14:00)' }, 'parking');
  assert.deepEqual(street.facts, ['Costs money Mon–Fri 08:00–18:00, Sat 08:00–16:00', 'Along the street', 'At most 2 hours, Mon–Fri 08:00–18:00, Sat 08:00–14:00']);
  const oulu = { ...street, lat: 65.01, lon: 25.47 };
  const at = (...time) => Date.UTC(2026, ...time);
  assert.deepEqual(payNow(oulu, at(11, 30, 7, 0)), { open: true, text: 'Free now, costs money from 08:00' });
  assert.deepEqual(payNow(oulu, at(11, 30, 12, 0)), { open: null, text: 'Costs money now, free from 18:00' });
  assert.equal(payNow(oulu, at(11, 19, 17, 0)).text, 'Free now, costs money from Mon 08:00');
  assert.match(payNow(oulu, at(11, 25, 12, 0)).text, /^Public holiday today/);
  assert.equal(payThen(oulu, at(11, 30, 19, 0)).text, 'Free when you get there, costs money from tomorrow 08:00');
  assert.deepEqual([passes(oulu, new Set(['free']), at(11, 30, 19, 0)), passes(oulu, new Set(['free']), at(11, 30, 12, 0))], [true, false]);
  assert.equal(readFacts({ fee: 'no', 'fee:conditional': 'yes @ (Mo-Fr 08:00-18:00; Sa 08:00-16:00)' }, 'parking').paid, 'Mo-Fr 08:00-18:00; Sa 08:00-16:00');
  assert.deepEqual(readFacts({ fee: 'yes', 'fee:conditional': 'no @ (Su)' }, 'parking'), { facts: ['Costs money'] });
  assert.deepEqual(readFacts({ fee: 'by the machine' }, 'parking'), { facts: ['Costs money'] });
  assert.equal(payNow({ facts: ['Costs money'] }, at(11, 30)), null);
  assert.deepEqual(readFacts({ 'parking:condition': 'disc', 'parking:condition:maxstay': '30 min', 'parking:condition:time_interval': 'Mo-Fr 08:00-18:00' }, 'parking').facts, ['At most 30 min with a parking disc, Mon–Fri 08:00–18:00']);
  assert.deepEqual(readFacts({ maxstay: '2 hours', 'maxstay:conditional': 'none @ (Su); 1 h @ (Mo)' }, 'parking').facts, ['At most 2 hours']);
});

test('hours in words', () => {
  assert.equal(hoursWords('Mo-Fr 08:00-17:00; Sa,Su 10:00-15:00; PH off'), 'Mon–Fri 08:00–17:00, Sat,Sun 10:00–15:00, public holidays closed');
  assert.equal(hoursWords('Mo-Su,PH 08:00-21:00'), 'every day 08:00–21:00');
  assert.equal(hoursWords('Jun 1-Aug 15: Mo-Su 10:00-18:00'), 'Jun 1–Aug 15: every day 10:00–18:00');
  assert.equal(hoursWords('24/7'), '24/7');
});

test('hours with commas between the days', () => {
  const at = (day, hour) => Date.UTC(2026, 10, day, hour, 0); // 2 November 2026 is a Monday
  const pizza = 'Mo-Th 10:30-22:00, Fr,Sa 10:30-05:00, Su 11:00-22:00';
  assert.deepEqual([openState(pizza, at(3, 23)).text, openState(pizza, at(6, 23)).text, openState(pizza, at(8, 4)).text], ['Closed now, opens tomorrow 10:30', 'Open now, closes tomorrow 05:00', 'Open now, closes 05:00']);
  assert.equal(openState('Mo-Fr 10:00-18:00,Sa 10:00-14:00', at(7, 12)).text, 'Open now, closes 14:00');
  // The second adds to the first, on the same day.
  assert.equal(openState('Mo-Fr 08:00-12:00, Mo 14:00-18:00', at(2, 13)).text, 'Closed now, opens 14:00');
  assert.equal(openState('Mo-Fr 08:00-12:00, Mo 14:00-18:00', at(2, 9)).text, 'Open now, closes 12:00');
  assert.equal(openState('Mo-Fr 08:00-12:00; Mo 14:00-18:00', at(2, 9)).text, 'Closed now, opens 14:00');
  assert.equal(openState('Mo,Tu off, We,Th 11:00-02:00', at(2, 12)).open, false);
  assert.equal(openState('Mo,We 09:00-12:00', at(4, 10)).open, true);
  assert.equal(hoursWords('Mo-Fr 10:00-18:00,Sa 10:00-14:00'), 'Mon–Fri 10:00–18:00, Sat 10:00–14:00');
});

test('what services say about themselves', () => {
  assert.deepEqual(readFacts({ cuisine: 'pizza;kebab', 'diet:vegetarian': 'yes', 'diet:vegan': 'yes', 'diet:gluten_free': 'yes', takeaway: 'yes', delivery: 'no', 'payment:cash': 'no', outdoor_seating: 'patio', reservation: 'recommended' }, 'food').facts,
    ['Pizza, kebab', 'Has vegan, gluten-free food', 'Takeaway', 'Tables outside', 'Better to book', 'No cash']);
  assert.deepEqual(readFacts({ 'fuel:e10': 'yes', 'fuel:diesel': 'yes', 'fuel:e85': 'no', compressed_air: 'yes' }, 'fuel').facts, ['Sells 95 E10, diesel', 'Air for tyres']);
  assert.deepEqual(readFacts({ 'payment:credit_cards': 'no', 'payment:debit_cards': 'no' }, 'food').facts, ['Cash only']);
  assert.deepEqual(readFacts({ outdoor_seating: 'no', takeaway: 'no' }, 'food'), {});
});

test('only the filters that make a difference are offered for a kind of places', () => {
  const now = Date.UTC(2026, 11, 30, 12, 0); // a Wednesday
  const place = (tags) => ({ hours: tags.opening_hours, ...readFacts(tags, 'food') });
  const places = [place({ cuisine: 'pizza', opening_hours: 'Mo-Fr 10:00-20:00' }), place({ cuisine: 'pizza;kebab', 'diet:vegan': 'yes' }), place({ cuisine: 'sushi', wheelchair: 'yes' })];
  assert.deepEqual(usefulFilters(places, 'food', new Set(), now), ['open', 'wheelchair', 'has-pizza']);
  assert.deepEqual(usefulFilters(places, 'food', new Set(['has-sushi']), now), ['open', 'wheelchair', 'has-pizza', 'has-sushi']); // can be turned off again
  assert.deepEqual(usefulFilters([place({}), place({})], 'food', new Set(), now), []);
  assert.deepEqual(usefulFilters([place({ cuisine: 'pizza' }), place({ cuisine: 'pizza' })], 'food', new Set(), now), []); // all of them
  assert.deepEqual(places.map((one) => passes(one, new Set(['open']), now)), [true, false, false]);
  assert.deepEqual(places.map((one) => isKnown(one, 'open')), [true, false, false]);
  const filters = new Set(['open', 'has-pizza']);
  switchFilter(filters, 'sun');
  assert.deepEqual([...filters], ['has-pizza', 'sun']);
});

test('on the eve of a holiday the usual hours may not hold', () => {
  const day = (iso) => new Date(`${iso}T00:00Z`);
  assert.deepEqual(['2026-12-24', '2026-12-31', '2026-06-19', '2027-06-25', '2026-12-30', '2026-06-26'].map((iso) => eveOf(day(iso))), ['Christmas Eve', 'New Year’s Eve', 'Midsummer Eve', 'Midsummer Eve', null, null]);
  const shop = { lat: 65, lon: 25.5, hours: 'Mo-Fr 09:00-21:00' };
  const wednesday = Date.UTC(2026, 11, 30, 12);
  assert.deepEqual(stateOn(shop, 3, wednesday), { open: true, text: 'Tomorrow 09:00–21:00, may close earlier: New Year’s Eve' });
  assert.equal(stateOn({ ...shop, hours: '24/7' }, 3, wednesday).text, 'Tomorrow all day');
  assert.equal(stateOn({ ...shop, hours: 'Mo-Su 18:00-02:00' }, 3, wednesday).text, 'Tomorrow 18:00–02:00');
  assert.equal(stateOn({ ...shop, lat: 48.8, lon: 2.3 }, 3, wednesday).text, 'Tomorrow 09:00–21:00');
  assert.equal(openState('Mo-Fr 09:00-21:00', wednesday + 86400000, isHoliday).text, 'Open now, closes 21:00. May close earlier: New Year’s Eve');
});

test('a recycling point says what it takes', () => {
  assert.deepEqual(readFacts({ amenity: 'recycling', 'recycling:glass_bottles': 'yes', 'recycling:cans': 'yes', 'recycling:paper': 'no' }, 'recycling').facts, ['Takes glass, metal']);
});

test('what closes last is known for a part of the day', () => {
  const at = (hours) => stateOn({ lat: 65, lon: 25.5, hours, seasons: '', facts: [] }, 2, Date.UTC(2026, 11, 8, 12), DAY_PARTS.night);
  assert.deepEqual([at('Mo-Su 08:00-19:00').until, at('Mo-Su 08:00-23:00').until], [19 * 60, 23 * 60]);
  assert.equal(at('Mo-Su 08:00-19:00').open, false);
});

test('the sorts within one kind of places', () => {
  const places = ['Pharmacy', 'Dentist', 'Pharmacy', 'Café', undefined].map((kind) => ({ kind, category: 'health' }));
  assert.deepEqual(sortsOf(places, placeKind).map(({ key, name, count }) => [key, name, count]), [['pharmacy', 'Pharmacy', 2], ['cafe', 'Café', 1], ['dentist', 'Dentist', 1], ['health-care-or-pharmacy', 'Health care or pharmacy', 1]]);
  assert.equal(sortKey('Shelter (lean-to)'), 'shelter-lean-to');
});
